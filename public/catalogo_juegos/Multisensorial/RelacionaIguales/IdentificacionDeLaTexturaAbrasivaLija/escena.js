/**
 * EscenaPareja — «Identificación de la Textura Abrasiva (lija)», El Laboratorio de Texturas (Phaser 4, mundo fijo de
 * 1280 × 720). Cuatro niveles, cada uno con su escenario y su gesto (config.actividades[].mecanica), 4 retos por nivel
 * y 5 opciones por reto (§ 15 de docs/juegos/polimotor/estructura.md):
 *
 *   frotar    El Escáner de Crestas (el reto original): frotar de un lado a otro un objeto de la bandeja hasta llenar su
 *             anillo; el objeto pasa a la placa junto a la lija y el monitor dibuja las crestas de los dos. Tocar explora.
 *   pinza     La Pinza de Muestras: mantener presionado un objeto; la pinza baja mientras el dedo sigue y, con el anillo
 *             lleno, lo lleva a la mesa junto al modelo, donde pasa la lijadora. Soltar antes: la pinza sube vacía.
 *   cortar    Las Muestras Colgantes: cortar con un trazo rápido el hilo de un objeto; cae en la rampa de lija y se frena
 *             (áspero) o resbala, rebota o se hunde según su textura. Tocar: se balancea y hace su gesto.
 *   lanzador  El Lanzador de Granos: jalar el lanzador hacia atrás, apuntar a un objeto y soltar; los granitos se pegan
 *             (áspero), resbalan (liso, pulido), se hunden (suave) o rebotan (blando). Tocar un objeto explora.
 *
 * En los cuatro, el monitor de crestas compara la onda del modelo con la del objeto. La conducta visible sale del grupo
 * del objeto (aspero, liso, suave, blando, pulido) y nunca de si es la respuesta. Cada reto se sortea al empezar
 * (ReglasPareja.sortearReto). No decide (ReglasPareja) ni habla (script.js): dibuja, lee el dedo y avisa con eventos
 * (correcto, incorrecto, ayuda, demoAcierto). Granito, el cuadrito de lija ayudante, usa la textura «mota».
 */
(function (global) {
    "use strict";

    var R = global.ReglasPareja;
    var G = global.GraficosPareja;
    var Phaser = global.Phaser;
    var W = 1280, H = 720;
    var FUENTE = "Fredoka, 'Arial Rounded MT Bold', Arial, sans-serif";
    var DORADO = 0xffd43b, VERDE = 0x40c057, AMARILLO = 0xfcc419, NARANJA = 0xff922b, AZUL = 0x4dabf7, ARENA = 0xc98548;
    var CONFETI = [0xff6b6b, 0xffd43b, 0x69db7c, 0x4dabf7, 0xb197fc, 0xf783ac, 0xffa94d];
    var GRANOS = [0xc98548, 0x8a4f1d, 0xf0c48a, 0xfff3db];

    var L = {
        frotar: {
            placaA: { x: 540, y: 372 }, placaB: { x: 742, y: 372 }, arco: { x0: 452, x1: 830, y: 262 }, monitor: { x: 420, y: 70, w: 440, h: 150 },
            bandeja: [300, 470, 640, 810, 980], bandejaY: 612, frascos: [{ x: 1092, y: 300 }, { x: 1172, y: 300 }, { x: 1092, y: 430 }, { x: 1172, y: 430 }],
            lampara: { x: 641, y: 246 }, mota: { x: 190, y: 520 }, escala: 0.46, escalaPlaca: 0.5
        },
        pinza: {
            monitor: { x: 440, y: 46, w: 400, h: 120 }, riel: { x0: 200, x1: 1080, y: 214 }, modelo: { x: 560, y: 386 }, hueco: { x: 720, y: 386 },
            ped: [260, 450, 640, 830, 1020], pedY: 604, lampara: { x: 640, y: 300 }, mota: { x: 118, y: 470 }, escala: 0.42, escalaMesa: 0.44
        },
        cortar: {
            barraY: 72, cuelga: [480, 630, 780, 930, 1080], colgY: 250, rampa: { x0: 300, y0: 404, x1: 1180, y1: 568 }, modelo: { x: 360, y: 362 },
            monitor: { x: 176, y: 586, w: 360, h: 112 }, lampara: { x: 120, y: 470 }, mota: { x: 620, y: 700 }, escala: 0.4
        },
        lanzador: {
            blancos: [{ x: 260, y: 300 }, { x: 450, y: 232 }, { x: 640, y: 204 }, { x: 830, y: 232 }, { x: 1020, y: 300 }],
            honda: { x: 640, y: 600 }, modelo: { x: 990, y: 560 }, monitor: { x: 176, y: 586, w: 360, h: 112 },
            lampara: { x: 990, y: 456 }, mota: { x: 1106, y: 640 }, escala: 0.42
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
    /** Animación con que se mueve un objeto: rasposo (áspero), papel (liso), suave, blando, pulido. */
    function gVis(id) { return ficha(id).anim || grupo(id).anim || "pulido"; }
    function ondaDe(id) { return grupo(id).onda || "plana"; }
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
    /** Marco del monitor de crestas (la pantalla y las ondas las dibuja la escena). */
    function marcoMonitor(x, m, pie) {
        x.fillStyle = "#343a40"; redondo(x, m.x - 12, m.y - 12, m.w + 24, m.h + 24, 18); x.fill();
        x.fillStyle = "#e8590c"; x.beginPath(); x.arc(m.x + m.w - 4, m.y - 4, 6, 0, 6.3); x.fill();
        if (pie) { x.fillStyle = "#495057"; x.fillRect(m.x + m.w / 2 - 12, m.y + m.h + 12, 24, pie); }
    }
    /** Granitos de lija pintados en una superficie (rampa, mesa). */
    function granos(x, pts, n, semilla) {
        var r = azar(semilla || 5), cols = ["#6e3d14", "#e6b27a", "#8a4f1d", "#f7d29b", "#5a300e"];
        for (var i = 0; i < n; i++) { var p = pts(r()); x.fillStyle = cols[i % 5]; x.beginPath(); x.arc(p.x, p.y, 0.9 + r() * 2.1, 0, 6.3); x.fill(); }
    }

    // ------------------------------------------------------------------ fondos (Canvas 2D, una vez)

    /** Granitos con tamaño a elegir (la escala de granos del cartel: grueso → fino). */
    function granosR(x, pts, n, semilla, r0, r1) {
        var r = azar(semilla || 5), cols = ["#6e3d14", "#e6b27a", "#8a4f1d", "#f7d29b", "#5a300e"];
        for (var i = 0; i < n; i++) { var p = pts(r()); x.fillStyle = cols[i % 5]; x.beginPath(); x.arc(p.x, p.y, r0 + r() * (r1 - r0), 0, 6.3); x.fill(); }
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
    /** Rollo de lija tumbado (cilindro con su cara redonda a la derecha). */
    function rolloLija(x, cx, cy, r, w, semilla) {
        x.fillStyle = "#b8743a"; redondo(x, cx - w / 2, cy - r, w, 2 * r, r * 0.6); x.fill();
        granosR(x, function (u) { return { x: cx - w / 2 + 6 + ((u * 977) % 1) * (w - 14), y: cy - r + 4 + u * (2 * r - 8) }; }, Math.round(w * r * 0.1), semilla || 3, 0.7, 1.8);
        x.fillStyle = "rgba(255,255,255,0.25)"; x.fillRect(cx - w / 2 + 6, cy - r + 4, w - 18, 3);
        x.fillStyle = "#f1e3c8"; x.beginPath(); x.ellipse(cx + w / 2 - 4, cy, r * 0.42, r, 0, 0, 6.3); x.fill();
        x.strokeStyle = "#c9a77a"; x.lineWidth = 1.5; [0.75, 0.5].forEach(function (k) { x.beginPath(); x.ellipse(cx + w / 2 - 4, cy, r * 0.42 * k, r * k, 0, 0, 6.3); x.stroke(); });
        x.fillStyle = "#7a4a1e"; x.beginPath(); x.ellipse(cx + w / 2 - 4, cy, r * 0.14, r * 0.32, 0, 0, 6.3); x.fill();
    }
    /** Hoja de lija suelta, girada. */
    function hojaLija(x, X, Y, w, h, ang, semilla, r0, r1) {
        x.save(); x.translate(X, Y); x.rotate(ang);
        x.fillStyle = "rgba(0,0,0,0.18)"; x.fillRect(-w / 2 + 4, -h / 2 + 5, w, h);
        x.fillStyle = "#c98548"; x.fillRect(-w / 2, -h / 2, w, h);
        granosR(x, function (u) { return { x: -w / 2 + 3 + ((u * 733) % 1) * (w - 6), y: -h / 2 + 3 + u * (h - 6) }; }, Math.round(w * h / (r1 * r1 * 3)), semilla || 7, r0 || 0.8, r1 || 2.2);
        x.strokeStyle = "#8a4f1d"; x.lineWidth = 2; x.strokeRect(-w / 2, -h / 2, w, h);
        x.restore();
    }
    function planta(x, cx, by, s) {
        s = s || 1;
        x.save(); x.translate(cx, by); x.scale(s, s);
        sombraSuelo(x, 0, 2, 50, 10, 0.3);
        [[-0.9, "#2b8a3e"], [-0.45, "#37b24d"], [0, "#2f9e44"], [0.45, "#40c057"], [0.9, "#2b8a3e"], [-0.2, "#51cf66"], [0.25, "#37b24d"]].forEach(function (h) {
            x.save(); x.translate(0, -62); x.rotate(h[0]); x.fillStyle = h[1]; x.beginPath(); x.ellipse(0, -46, 15, 48, 0, 0, 6.3); x.fill();
            x.strokeStyle = "rgba(255,255,255,0.35)"; x.lineWidth = 2; x.beginPath(); x.moveTo(0, -4); x.lineTo(0, -84); x.stroke(); x.restore();
        });
        x.fillStyle = "#e8590c"; x.beginPath(); x.moveTo(-36, -66); x.lineTo(36, -66); x.lineTo(26, 0); x.lineTo(-26, 0); x.closePath(); x.fill();
        x.fillStyle = "#d9480f"; x.fillRect(-40, -72, 80, 14);
        x.fillStyle = "rgba(255,255,255,0.22)"; x.fillRect(-22, -54, 8, 46);
        x.restore();
    }
    /** Manómetro: la aguja la dibuja la escena. */
    function caraManometro(x, cx, cy, r) {
        x.fillStyle = "#495057"; x.beginPath(); x.arc(cx, cy, r + 7, 0, 6.3); x.fill();
        x.fillStyle = "#f8f9fa"; x.beginPath(); x.arc(cx, cy, r, 0, 6.3); x.fill();
        var a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
        [["#69db7c", 0, 0.55], ["#ffd43b", 0.55, 0.8], ["#ff8787", 0.8, 1]].forEach(function (z) {
            x.strokeStyle = z[0]; x.lineWidth = 6; x.beginPath(); x.arc(cx, cy, r - 6, lerp(a0, a1, z[1]), lerp(a0, a1, z[2])); x.stroke();
        });
        x.strokeStyle = "#495057"; x.lineWidth = 2;
        for (var i = 0; i <= 8; i++) { var a = lerp(a0, a1, i / 8); x.beginPath(); x.moveTo(cx + Math.cos(a) * (r - 12), cy + Math.sin(a) * (r - 12)); x.lineTo(cx + Math.cos(a) * (r - 18), cy + Math.sin(a) * (r - 18)); x.stroke(); }
    }
    /** Carrito con rollos de lija. */
    function carrito(x, X, Y) {
        sombraSuelo(x, X + 80, Y + 92, 100, 12, 0.3);
        x.fillStyle = "#868e96"; x.fillRect(X + 6, Y + 6, 8, 70); x.fillRect(X + 146, Y + 6, 8, 70);
        x.fillStyle = "#4dabf7"; redondo(x, X, Y, 160, 16, 6); x.fill(); redondo(x, X, Y + 56, 160, 16, 6); x.fill();
        [X + 22, X + 138].forEach(function (wx) { x.fillStyle = "#343a40"; x.beginPath(); x.arc(wx, Y + 84, 9, 0, 6.3); x.fill(); x.fillStyle = "#adb5bd"; x.beginPath(); x.arc(wx, Y + 84, 3, 0, 6.3); x.fill(); });
        rolloLija(x, X + 46, Y - 16, 16, 70, 11); rolloLija(x, X + 114, Y - 16, 16, 70, 12); rolloLija(x, X + 80, Y - 46, 16, 70, 13);
        rolloLija(x, X + 80, Y + 40, 14, 120, 14);
    }

    /** El Panel de Análisis: laboratorio menta con techo, zócalo, estanterías, extractor, manómetros, el cartel de la
     *  escala de granos, la mesa del panel, la bandeja, la repisa de muestras, una planta y el carrito de rollos. */
    function fondoFrotar() {
        var c = lienzo(W, H), x = c.getContext("2d"), E = L.frotar;
        paredLab(x, "#d3f9d8", "#e6fcf5");
        techo(x, 24, "#38d9a9", "#20c997");
        // luz cálida que entra por arriba
        x.fillStyle = degradado(x, 0, 24, 0, 420, [[0, "rgba(255,255,255,0.35)"], [1, "rgba(255,255,255,0)"]]);
        x.beginPath(); x.moveTo(470, 24); x.lineTo(810, 24); x.lineTo(900, 420); x.lineTo(380, 420); x.closePath(); x.fill();
        zocalo(x, 440, 520, "#b2f2bb", "#38d9a9");
        estanteFrascos(x, 30, 210, 300, ["#ffd8a8", "#ffc9de", "#b2f2bb", "#ffe066"]);
        estanteFrascos(x, 30, 330, 300, ["#d0bfff", "#99e9f2", "#ffd8a8"]);
        tuboPared(x, 380, 20, 300); tuboPared(x, 900, 210, 430);
        // extractor (las aspas giran en la escena)
        x.fillStyle = "#ced4da"; redondo(x, 912, 58, 106, 106, 18); x.fill(); x.strokeStyle = "#868e96"; x.lineWidth = 4; x.stroke();
        x.fillStyle = "#343a40"; x.beginPath(); x.arc(965, 111, 44, 0, 6.3); x.fill();
        [[920, 66], [1010, 66], [920, 156], [1010, 156]].forEach(function (p) { x.fillStyle = "#868e96"; x.beginPath(); x.arc(p[0], p[1], 4, 0, 6.3); x.fill(); });
        // cartel: escala de granos (de grueso a fino)
        x.fillStyle = "rgba(0,0,0,0.15)"; redondo(x, 1050, 42, 210, 150, 10); x.fill();
        x.fillStyle = "#fff9db"; redondo(x, 1044, 36, 210, 150, 10); x.fill(); x.strokeStyle = "#f59f00"; x.lineWidth = 3; x.stroke();
        x.fillStyle = "#e03131"; x.beginPath(); x.arc(1149, 44, 6, 0, 6.3); x.fill();
        x.font = "bold 16px Fredoka, Arial"; x.textAlign = "center"; x.fillStyle = "#7a4a1e"; x.fillText("ESCALA DE GRANOS", 1149, 70);
        [[40, 2.4, 3.6], [80, 1.6, 2.6], [120, 1.0, 1.8], [240, 0.6, 1.1]].forEach(function (s, k) {
            var sx = 1066 + k * 48;
            x.fillStyle = "#c98548"; x.fillRect(sx, 82, 38, 62);
            granosR(x, function (u) { return { x: sx + 3 + ((u * 977) % 1) * 32, y: 85 + u * 56 }; }, Math.round(240 / (s[2] * s[2])), 20 + k, s[1], s[2]);
            x.strokeStyle = "#8a4f1d"; x.lineWidth = 2; x.strokeRect(sx, 82, 38, 62);
            x.fillStyle = "#7a4a1e"; x.font = "bold 14px Fredoka, Arial"; x.fillText(String(s[0]), sx + 19, 164);
        });
        // tablero de manómetros (las agujas se mueven en la escena)
        x.fillStyle = "#adb5bd"; redondo(x, 906, 252, 92, 190, 14); x.fill(); x.strokeStyle = "#868e96"; x.lineWidth = 3; x.stroke();
        caraManometro(x, 952, 300, 30); caraManometro(x, 952, 386, 30);
        pisoLab(x, 520, "#96f2d7", "#63e6be");
        // alfombra bajo el panel
        x.fillStyle = "rgba(12,166,120,0.25)"; x.beginPath(); x.ellipse(641, 548, 360, 30, 0, 0, 6.3); x.fill();
        sombraSuelo(x, 641, 512, 300, 26, 0.3);
        x.fillStyle = "#e9ecef"; redondo(x, 410, 410, 462, 70, 18); x.fill(); x.strokeStyle = "#adb5bd"; x.lineWidth = 4; x.stroke();
        x.fillStyle = "#ced4da"; x.fillRect(430, 476, 422, 30);
        x.fillStyle = "#868e96"; [470, 812].forEach(function (p) { x.fillRect(p - 10, 500, 20, 40); });
        // botones y perillas del panel
        [[452, "#ff6b6b"], [476, "#ffd43b"], [500, "#69db7c"]].forEach(function (b) { x.fillStyle = b[1]; x.beginPath(); x.arc(b[0], 492, 7, 0, 6.3); x.fill(); });
        [800, 828].forEach(function (px) { x.fillStyle = "#495057"; x.beginPath(); x.arc(px, 492, 9, 0, 6.3); x.fill(); x.fillStyle = "#f8f9fa"; x.fillRect(px - 1, 484, 2, 8); });
        x.fillStyle = "#495057"; redondo(x, E.arco.x0 - 22, 250, 24, 180, 10); x.fill(); redondo(x, E.arco.x1 - 2, 250, 24, 180, 10); x.fill();
        marcoMonitor(x, E.monitor, 26);
        // cables del monitor a la pared
        x.strokeStyle = "#495057"; x.lineWidth = 5; x.beginPath(); x.moveTo(420, 200); x.bezierCurveTo(395, 260, 400, 340, 410, 420); x.stroke();
        x.strokeStyle = "#e8590c"; x.lineWidth = 4; x.beginPath(); x.moveTo(860, 200); x.bezierCurveTo(885, 240, 880, 260, 906, 280); x.stroke();
        sombraSuelo(x, 640, 668, 420, 22, 0.28);
        x.fillStyle = "#dee2e6"; redondo(x, 210, 560, 860, 104, 30); x.fill(); x.strokeStyle = "#868e96"; x.lineWidth = 4; x.stroke();
        x.fillStyle = "rgba(255,255,255,0.5)"; redondo(x, 226, 568, 828, 14, 7); x.fill();
        E.bandeja.forEach(function (bx) { x.fillStyle = "#ffe8cc"; x.beginPath(); x.ellipse(bx, 640, 62, 16, 0, 0, 6.3); x.fill(); x.strokeStyle = "#e8590c"; x.lineWidth = 3; x.stroke(); });
        x.fillStyle = "#adb5bd"; [E.frascos[0].y + 44, E.frascos[2].y + 44].forEach(function (y) { x.fillRect(1040, y, 190, 10); });
        x.font = "bold 20px Fredoka, Arial"; x.textAlign = "center"; x.fillStyle = "#087f5b"; x.fillText("MUESTRAS", 1132, 228);
        planta(x, 70, 712, 0.9);
        carrito(x, 1098, 604);
        hojaLija(x, 160, 690, 56, 40, -0.3, 31, 1, 2.4);
        vineta(x, 0.18);
        return c;
    }
    /** El taller de la lijadora: techo, zócalo, tablero de herramientas, reloj, la lijadora de banda en la pared
     *  (la banda corre en la escena), el riel de la pinza con su baliza, la mesa de prueba, los pedestales, la caja de
     *  herramientas, aserrín y la franja de seguridad. */
    function fondoPinza() {
        var c = lienzo(W, H), x = c.getContext("2d"), P2 = L.pinza;
        paredLab(x, "#d0ebff", "#e7f5ff");
        techo(x, 22, "#4dabf7", "#339af0");
        zocalo(x, 440, 520, "#a5d8ff", "#339af0");
        // tablero de herramientas
        x.fillStyle = "#e9c891"; redondo(x, 40, 200, 230, 170, 12); x.fill(); x.strokeStyle = "#a87442"; x.lineWidth = 4; x.stroke();
        x.fillStyle = "rgba(122,74,30,0.35)"; for (var i = 0; i < 6; i++) for (var j = 0; j < 4; j++) { x.beginPath(); x.arc(64 + i * 36, 224 + j * 40, 3, 0, 6.3); x.fill(); }
        x.strokeStyle = "#495057"; x.lineWidth = 8; x.lineCap = "round"; x.beginPath(); x.moveTo(90, 230); x.lineTo(90, 320); x.moveTo(150, 236); x.lineTo(150, 300); x.stroke();
        x.fillStyle = "#e8590c"; redondo(x, 70, 310, 40, 24, 6); x.fill(); x.fillStyle = "#c98548"; redondo(x, 186, 240, 60, 40, 6); x.fill();
        granos(x, function (u) { return { x: 190 + (u * 977 % 1) * 52, y: 244 + u * 32 }; }, 60, 3);
        x.strokeStyle = "#1c7ed6"; x.lineWidth = 6; x.beginPath(); x.arc(216, 330, 18, Math.PI, 0); x.stroke(); x.fillStyle = "#495057"; x.fillRect(196, 328, 40, 8);
        hojaLija(x, 120, 345, 46, 30, 0.1, 41, 1, 2.2);
        // reloj de pared (las agujas giran en la escena)
        x.fillStyle = "#1c7ed6"; x.beginPath(); x.arc(355, 305, 44, 0, 6.3); x.fill();
        x.fillStyle = "#fff"; x.beginPath(); x.arc(355, 305, 37, 0, 6.3); x.fill();
        x.fillStyle = "#495057"; for (var h = 0; h < 12; h++) { var a = h / 12 * Math.PI * 2; x.beginPath(); x.arc(355 + Math.cos(a) * 30, 305 + Math.sin(a) * 30, h % 3 ? 2 : 3.5, 0, 6.3); x.fill(); }
        estanteFrascos(x, 1010, 220, 240, ["#ffd8a8", "#a5d8ff", "#b2f2bb"]);
        // lijadora de banda en la pared
        x.fillStyle = "rgba(0,0,0,0.15)"; redondo(x, 946, 300, 290, 186, 18); x.fill();
        x.fillStyle = "#495057"; redondo(x, 940, 392, 290, 88, 14); x.fill();
        x.fillStyle = "#f76707"; redondo(x, 940, 392, 290, 20, 8); x.fill();
        x.fillStyle = "#343a40"; x.fillRect(1062, 378, 46, 18);
        x.fillStyle = "#8a4f1d"; redondo(x, 949, 322, 257, 56, 28); x.fill();
        x.fillStyle = "#dee2e6"; redondo(x, 975, 331, 205, 38, 12); x.fill();
        [975, 1180].forEach(function (rx) { x.fillStyle = "#868e96"; x.beginPath(); x.arc(rx, 350, 24, 0, 6.3); x.fill(); x.fillStyle = "#495057"; x.beginPath(); x.arc(rx, 350, 8, 0, 6.3); x.fill(); });
        x.fillStyle = "#ffd43b"; x.beginPath(); x.moveTo(1006, 420); x.lineTo(1030, 462); x.lineTo(982, 462); x.closePath(); x.fill();
        x.fillStyle = "#343a40"; x.font = "bold 26px Fredoka, Arial"; x.textAlign = "center"; x.fillText("!", 1006, 458);
        [[1150, "#ff6b6b"], [1180, "#69db7c"]].forEach(function (b) { x.fillStyle = b[1]; x.beginPath(); x.arc(b[0], 440, 9, 0, 6.3); x.fill(); });
        pisoLab(x, 520, "#a5d8ff", "#74c0fc");
        // aserrín en el piso
        [[70, 690, 70], [1210, 700, 80], [905, 556, 40]].forEach(function (p, k) {
            x.fillStyle = "rgba(201,133,72,0.45)"; x.beginPath(); x.ellipse(p[0], p[1], p[2], p[2] * 0.22, 0, 0, 6.3); x.fill();
            granos(x, function (u) { var a = u * 40; return { x: p[0] + Math.cos(a) * p[2] * ((u * 7) % 1), y: p[1] + Math.sin(a) * p[2] * 0.2 * ((u * 7) % 1) }; }, 50, 50 + k);
        });
        // caja de herramientas
        sombraSuelo(x, 1190, 534, 80, 10, 0.3);
        x.fillStyle = "#e03131"; redondo(x, 1120, 478, 140, 54, 8); x.fill();
        x.fillStyle = "#c92a2a"; x.fillRect(1120, 496, 140, 6);
        x.strokeStyle = "#495057"; x.lineWidth = 6; x.beginPath(); x.moveTo(1166, 478); x.lineTo(1166, 464); x.lineTo(1214, 464); x.lineTo(1214, 478); x.stroke();
        x.fillStyle = "#ced4da"; x.fillRect(1184, 504, 12, 10);
        // riel de la pinza
        var r = P2.riel;
        [r.x0 - 20, r.x1 + 20].forEach(function (px) { x.fillStyle = "#343a40"; x.fillRect(px - 8, 0, 16, r.y); x.fillStyle = "#495057"; x.fillRect(px - 3, 0, 4, r.y); });
        x.fillStyle = "#495057"; redondo(x, r.x0 - 30, r.y - 12, r.x1 - r.x0 + 60, 24, 10); x.fill();
        x.fillStyle = "#868e96"; redondo(x, r.x0 - 24, r.y - 8, r.x1 - r.x0 + 48, 7, 3); x.fill();
        for (var k = 0; k < 18; k++) { x.fillStyle = k % 2 ? "#ffd43b" : "#343a40"; x.fillRect(r.x0 - 24 + k * ((r.x1 - r.x0 + 48) / 18), r.y + 4, (r.x1 - r.x0 + 48) / 18, 5); }
        x.fillStyle = "#343a40"; x.fillRect(218, r.y - 22, 28, 12);
        marcoMonitor(x, P2.monitor, 0);
        // mesa de prueba con su tira de lija
        sombraSuelo(x, 640, 470, 250, 22, 0.3);
        x.fillStyle = "#e9ecef"; redondo(x, 430, 420, 420, 44, 16); x.fill(); x.strokeStyle = "#868e96"; x.lineWidth = 4; x.stroke();
        x.fillStyle = "#c98548"; redondo(x, 450, 412, 380, 14, 5); x.fill();
        granos(x, function (u) { return { x: 452 + (u * 733 % 1) * 376, y: 414 + u * 10 }; }, 160, 9);
        x.fillStyle = "#868e96"; [470, 810].forEach(function (p) { x.fillRect(p - 10, 460, 20, 70); });
        // pedestales
        P2.ped.forEach(function (px) {
            sombraSuelo(x, px, P2.pedY + 70, 76, 14, 0.32);
            x.fillStyle = "#f1f3f5"; redondo(x, px - 64, P2.pedY + 44, 128, 26, 10); x.fill(); x.strokeStyle = "#4dabf7"; x.lineWidth = 3; x.stroke();
            x.fillStyle = "#d0ebff"; x.beginPath(); x.ellipse(px, P2.pedY + 46, 60, 12, 0, 0, 6.3); x.fill();
        });
        // franja de seguridad del piso
        for (var s = 0; s < 34; s++) { x.fillStyle = s % 2 ? "#ffd43b" : "#343a40"; x.beginPath(); x.moveTo(s * 40, 704); x.lineTo(s * 40 + 40, 704); x.lineTo(s * 40 + 26, 720); x.lineTo(s * 40 - 14, 720); x.closePath(); x.fill(); }
        vineta(x, 0.16);
        return c;
    }
    /** La rampa de lija en el desierto de noche: cielo violeta con luna y nebulosa, dunas en tres planos, la torre del
     *  observatorio, la barra con sus farolitos, la gran rampa cubierta de granos y arena en el suelo. */
    function fondoCortar() {
        var c = lienzo(W, H), x = c.getContext("2d"), C = L.cortar, rp = C.rampa;
        x.fillStyle = degradado(x, 0, 0, 0, H, [[0, "#2b1d5c"], [0.55, "#4b2f84"], [1, "#6b3f8f"]]); x.fillRect(0, 0, W, H);
        // nebulosa
        [[760, 230, 300, "rgba(177,151,252,0.16)"], [1050, 330, 260, "rgba(247,131,172,0.12)"], [330, 330, 220, "rgba(116,192,252,0.10)"]].forEach(function (n) {
            var g = x.createRadialGradient(n[0], n[1], 0, n[0], n[1], n[2]); g.addColorStop(0, n[3]); g.addColorStop(1, "rgba(0,0,0,0)");
            x.fillStyle = g; x.fillRect(0, 0, W, H);
        });
        for (var i = 0; i < 90; i++) { var r = azar(i + 3); x.fillStyle = "rgba(255,255,255," + (0.08 + r() * 0.25) + ")"; x.beginPath(); x.arc(r() * W, r() * 460, 0.8 + r() * 1.6, 0, 6.3); x.fill(); }
        // luna
        var gl = x.createRadialGradient(220, 210, 40, 220, 210, 150); gl.addColorStop(0, "rgba(255,243,191,0.35)"); gl.addColorStop(1, "rgba(255,243,191,0)");
        x.fillStyle = gl; x.fillRect(60, 50, 320, 320);
        x.fillStyle = "#fff3bf"; x.beginPath(); x.arc(220, 210, 52, 0, 6.3); x.fill();
        [[200, 190, 10], [240, 230, 14], [236, 186, 6], [196, 236, 7]].forEach(function (k) { x.fillStyle = "rgba(201,160,90,0.35)"; x.beginPath(); x.arc(k[0], k[1], k[2], 0, 6.3); x.fill(); });
        // dunas lejanas, medias y cercanas
        var duna = function (y0, amp, fase, col, borde) {
            x.beginPath(); x.moveTo(0, H);
            for (var px = 0; px <= W; px += 20) x.lineTo(px, y0 + Math.sin(px / 210 + fase) * amp + Math.sin(px / 83 + fase * 2) * amp * 0.25);
            x.lineTo(W, H); x.closePath(); x.fillStyle = col; x.fill();
            if (borde) { x.strokeStyle = borde; x.lineWidth = 3; x.beginPath(); for (var q = 0; q <= W; q += 20) { var yy = y0 + Math.sin(q / 210 + fase) * amp + Math.sin(q / 83 + fase * 2) * amp * 0.25; if (q) x.lineTo(q, yy); else x.moveTo(q, yy); } x.stroke(); }
        };
        duna(430, 26, 0.4, "#3a2470", "rgba(255,214,165,0.18)");
        // torre del observatorio (su luz parpadea en la escena)
        x.save(); x.translate(925, 0);
        x.fillStyle = "#24164d"; x.beginPath(); x.moveTo(52, 470); x.lineTo(70, 330); x.lineTo(104, 330); x.lineTo(122, 470); x.closePath(); x.fill();
        x.beginPath(); x.arc(87, 330, 26, Math.PI, 0); x.fill(); x.fillRect(84, 290, 6, 20);
        x.fillStyle = "rgba(255,212,59,0.75)"; x.fillRect(80, 372, 14, 18); x.fillRect(80, 410, 14, 18);
        x.restore();
        // cactus lejanos
        [[1235, 470, 1], [1120, 452, 0.7]].forEach(function (k) {
            x.save(); x.translate(k[0], k[1]); x.scale(k[2], k[2]); x.fillStyle = "#24164d";
            redondo(x, -9, -70, 18, 70, 9); x.fill(); redondo(x, -30, -48, 12, 30, 6); x.fill(); redondo(x, 18, -58, 12, 32, 6); x.fill();
            x.fillRect(-24, -24, 20, 10); x.fillRect(4, -32, 20, 10); x.restore();
        });
        duna(520, 34, 2.1, "#4a2d80", "rgba(255,214,165,0.22)");
        duna(640, 20, 4.0, "#5c3a8a", "rgba(255,214,165,0.3)");
        granosR(x, function (u) { return { x: ((u * 977) % 1) * W, y: 650 + u * 70 }; }, 260, 61, 0.6, 1.6);
        // barra de las muestras con farolitos
        [400, 1180].forEach(function (px) { x.fillStyle = "#1c1238"; x.fillRect(px - 8, 0, 16, C.barraY); x.fillStyle = "#3b2a6b"; x.fillRect(px - 3, 0, 4, C.barraY); });
        x.fillStyle = "#5f3dc4"; redondo(x, 400, C.barraY - 16, 780, 26, 12); x.fill();
        x.fillStyle = "#9775fa"; redondo(x, 406, C.barraY - 12, 768, 7, 3); x.fill();
        C.cuelga.forEach(function (hx) { x.fillStyle = "#e5dbff"; x.beginPath(); x.arc(hx, C.barraY + 6, 7, 0, 6.3); x.fill(); });
        for (var f = 0; f < 4; f++) { var fx = (C.cuelga[f] + C.cuelga[f + 1]) / 2; x.strokeStyle = "#9775fa"; x.lineWidth = 2; x.beginPath(); x.moveTo(fx, C.barraY + 8); x.lineTo(fx, C.barraY + 22); x.stroke(); x.fillStyle = "#343a40"; x.fillRect(fx - 7, C.barraY + 20, 14, 6); }
        // rampa: tabla con su lija y sus patas
        var dx = rp.x1 - rp.x0, dy = rp.y1 - rp.y0;
        x.fillStyle = "#1c1238"; [[rp.x0 + 40, rp.y0 + 8], [rp.x1 - 60, rp.y1 - 2]].forEach(function (q) { x.fillRect(q[0] - 9, q[1] + 20, 18, H - q[1]); });
        x.beginPath(); x.moveTo(rp.x0, rp.y0); x.lineTo(rp.x1, rp.y1); x.lineTo(rp.x1, rp.y1 + 30); x.lineTo(rp.x0, rp.y0 + 30); x.closePath();
        x.fillStyle = "#8d6340"; x.fill();
        x.beginPath(); x.moveTo(rp.x0, rp.y0 - 6); x.lineTo(rp.x1, rp.y1 - 6); x.lineTo(rp.x1, rp.y1 + 14); x.lineTo(rp.x0, rp.y0 + 14); x.closePath();
        x.fillStyle = "#c98548"; x.fill();
        granos(x, function (u) { var s = (u * 977) % 1; return { x: rp.x0 + s * dx, y: rp.y0 + s * dy - 5 + u * 18 }; }, 520, 7);
        x.strokeStyle = "rgba(255,243,219,0.5)"; x.lineWidth = 2; x.beginPath(); x.moveTo(rp.x0, rp.y0 - 6); x.lineTo(rp.x1, rp.y1 - 6); x.stroke();
        // montoncito de arena al pie de la rampa
        x.fillStyle = "#c98548"; x.beginPath(); x.ellipse(rp.x1 + 40, 712, 90, 22, 0, Math.PI, 0); x.fill();
        marcoMonitor(x, C.monitor, 0);
        vineta(x, 0.22);
        return c;
    }
    /** La galería de puntería: carpa de feria a rayas con cenefa y focos, telones a los lados, el letrero ¡PUNTERÍA!,
     *  el mostrador de premios, piso de madera con alfombra roja hasta el lanzador y los pedestales. */
    function fondoLanzador() {
        var c = lienzo(W, H), x = c.getContext("2d"), Lz = L.lanzador;
        // carpa a rayas
        for (var i = 0; i < W; i += 64) { x.fillStyle = (i / 64) % 2 ? "#fff5f5" : "#ffc9c9"; x.fillRect(i, 0, 64, 470); }
        x.fillStyle = degradado(x, 0, 0, 0, 470, [[0, "rgba(120,20,40,0.12)"], [1, "rgba(255,255,255,0.1)"]]); x.fillRect(0, 0, W, 470);
        // cenefa con ondas
        x.fillStyle = "#e03131"; x.fillRect(0, 0, W, 22);
        for (var j = 0; j < W; j += 64) { x.beginPath(); x.arc(j + 32, 22, 32, 0, Math.PI); x.fill(); }
        x.strokeStyle = "#fcc419"; x.lineWidth = 4; x.beginPath(); for (var k = 0; k < W; k += 64) { x.moveTo(k, 22); x.arc(k + 32, 22, 32, Math.PI, 0, true); } x.stroke();
        // banderines
        x.strokeStyle = "#868e96"; x.lineWidth = 2; x.beginPath(); x.moveTo(300, 70); x.quadraticCurveTo(640, 140, 980, 70); x.stroke();
        for (var b = 0; b < 12; b++) { var u = (b + 0.5) / 12, bx = lerp(300, 980, u), by = 70 + Math.sin(u * Math.PI) * 35; x.fillStyle = ["#ff6b6b", "#ffd43b", "#4dabf7", "#69db7c"][b % 4]; x.beginPath(); x.moveTo(bx - 14, by); x.lineTo(bx + 14, by); x.lineTo(bx, by + 26); x.closePath(); x.fill(); }
        // letrero ¡PUNTERÍA! (sus focos se encienden en la escena)
        x.fillStyle = "rgba(0,0,0,0.2)"; redondo(x, 1016, 84, 170, 70, 12); x.fill();
        x.fillStyle = "#8d5524"; redondo(x, 1010, 78, 170, 70, 12); x.fill(); x.strokeStyle = "#5c3612"; x.lineWidth = 4; x.stroke();
        x.fillStyle = "#fff3bf"; x.font = "bold 26px Fredoka, Arial"; x.textAlign = "center"; x.fillText("¡PUNTERÍA!", 1095, 123);
        x.strokeStyle = "#5c3612"; x.lineWidth = 3; x.beginPath(); x.moveTo(1040, 78); x.lineTo(1050, 56); x.moveTo(1150, 78); x.lineTo(1140, 56); x.stroke();
        // mostrador de premios
        x.fillStyle = "#b5651d"; x.fillRect(80, 388, 1120, 82);
        for (var p = 0; p < 8; p++) { x.strokeStyle = "rgba(90,48,14,0.35)"; x.lineWidth = 2; x.beginPath(); x.moveTo(80 + p * 140, 388); x.lineTo(80 + p * 140, 470); x.stroke(); }
        x.fillStyle = "#e8590c"; x.fillRect(80, 380, 1120, 12);
        for (var e = 0; e < 14; e++) { x.fillStyle = "#ffd43b"; var ex = 120 + e * 80, ey = 430; x.beginPath(); for (var s = 0; s < 10; s++) { var ra = s % 2 ? 5 : 11, an = s * Math.PI / 5 - Math.PI / 2; x.lineTo(ex + Math.cos(an) * ra, ey + Math.sin(an) * ra); } x.closePath(); x.fill(); }
        // piso de madera y alfombra roja hasta el lanzador
        x.fillStyle = degradado(x, 0, 470, 0, H, [[0, "#d9a066"], [1, "#b97a3c"]]); x.fillRect(0, 470, W, H - 470);
        x.strokeStyle = "rgba(90,48,14,0.25)"; x.lineWidth = 2;
        for (var t = -10; t <= 20; t++) { x.beginPath(); x.moveTo(640 + t * 70, 470); x.lineTo(640 + t * 170, H); x.stroke(); }
        x.fillStyle = "#c92a2a"; x.beginPath(); x.moveTo(570, 470); x.lineTo(710, 470); x.lineTo(780, H); x.lineTo(500, H); x.closePath(); x.fill();
        x.strokeStyle = "#fcc419"; x.lineWidth = 4; x.beginPath(); x.moveTo(570, 470); x.lineTo(500, H); x.moveTo(710, 470); x.lineTo(780, H); x.stroke();
        // telones laterales
        [[0, 1], [W, -1]].forEach(function (lado) {
            x.save(); x.translate(lado[0], 0); x.scale(lado[1], 1);
            x.fillStyle = "#a61e4d"; x.beginPath(); x.moveTo(0, 0); x.lineTo(96, 0); x.quadraticCurveTo(60, 300, 84, 390); x.quadraticCurveTo(40, 520, 70, H); x.lineTo(0, H); x.closePath(); x.fill();
            x.strokeStyle = "rgba(0,0,0,0.18)"; x.lineWidth = 4; [24, 48, 70].forEach(function (fx) { x.beginPath(); x.moveTo(fx, 0); x.quadraticCurveTo(fx * 0.7, 300, fx * 0.85, 390); x.lineTo(fx * 0.7, H); x.stroke(); });
            x.fillStyle = "#fcc419"; redondo(x, 40, 380, 52, 16, 8); x.fill();
            x.restore();
        });
        Lz.blancos.forEach(function (bl) {
            sombraSuelo(x, bl.x, bl.y + 74, 66, 12, 0.3);
            x.fillStyle = "#2b8a3e"; redondo(x, bl.x - 12, bl.y + 50, 24, 26, 4); x.fill();
            x.fillStyle = "#f8f9fa"; x.beginPath(); x.ellipse(bl.x, bl.y + 50, 58, 12, 0, 0, 6.3); x.fill(); x.strokeStyle = "#2f9e44"; x.lineWidth = 3; x.stroke();
        });
        var m = Lz.modelo;
        sombraSuelo(x, m.x, m.y + 70, 80, 14, 0.3);
        x.fillStyle = "#ffe8cc"; redondo(x, m.x - 70, m.y + 44, 140, 28, 10); x.fill(); x.strokeStyle = "#e8590c"; x.lineWidth = 4; x.stroke();
        var h = Lz.honda;
        sombraSuelo(x, h.x, h.y + 90, 90, 14, 0.35);
        x.fillStyle = "#495057"; redondo(x, h.x - 50, h.y + 60, 100, 30, 10); x.fill();
        marcoMonitor(x, Lz.monitor, 0);
        vineta(x, 0.16);
        return c;
    }

    /** Puntos fijos de los focos de la galería: la cenefa y el marco del letrero. */
    var FOCOS = (function () {
        var l = [], i;
        for (i = 0; i < 28; i++) l.push({ x: 32 + i * 44.6, y: 40 });
        for (i = 0; i < 8; i++) { l.push({ x: 1016 + i * 22.5, y: 84 }); l.push({ x: 1016 + i * 22.5, y: 142 }); }
        return l;
    })();

    // ------------------------------------------------------------------ la escena

    function Escena() { Phaser.Scene.call(this, { key: "textura-abrasiva" }); }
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
            stroke: borde || "#7a3e12", strokeThickness: Math.max(3, Math.round(tam / 6))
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

        this.lienzoTex("fondo-frotar", fondoFrotar());
        this.lienzoTex("fondo-pinza", fondoPinza());
        this.lienzoTex("fondo-cortar", fondoCortar());
        this.lienzoTex("fondo-lanzador", fondoLanzador());
        this.cameras.main.setBounds(0, 0, W, H);
        this.fondo = this.add.image(0, 0, "fondo-frotar").setOrigin(0, 0).setDepth(0);
        this.gAmb = this.add.graphics().setDepth(1);
        this.amb = {};
        this.gBase = this.add.graphics().setDepth(4);
        this.gObj = this.add.graphics().setDepth(26);
        this.gFx = this.add.graphics().setDepth(45);
        this.gTop = this.add.graphics().setDepth(70);
        // granitos de arena y burbujitas que flotan por el laboratorio (el fondo vivo)
        this.motas = [];
        for (var i = 0; i < 18; i++) this.motas.push({ im: this.img(i % 3 ? "grano" : "burbuja", Math.random() * W, 80 + Math.random() * 520, i % 3 ? 0.9 + Math.random() * 0.6 : 0.3 + Math.random() * 0.3).setDepth(3).setAlpha(0.4).setTint(i % 3 ? GRANOS[i % 4] : 0xffffff), v: 5 + Math.random() * 10, f: Math.random() * 6 });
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

    // ------------------------------------------------------------------ Granito

    P.ponerMota = function (p, s) { this.mota.setPosition(p.x, p.y).setScale((s || 0.5) / kz("mota")).setVisible(true).setAngle(0); this.motaBase = { x: p.x, y: p.y, s: s || 0.5 }; };
    P.motaMira = function (x) { if (this.mota.visible) this.mota.setFlipX(x < this.mota.x); };
    P.motaSalta = function (n) {
        if (!this.mota.visible) return Promise.resolve();
        var y0 = this.motaBase.y;
        sonar("chispa");
        this.chispas(this.mota.x, y0 - 70, 8, "grano", GRANOS, { vel: 110, g: 300, vida: 0.9, s: 0.9 });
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
        var o = { id: id, grupo: f.grupo, nombre: f.nombre || id, cont: c, im: im, imS: im.scaleX, som: som, x0: x, y0: y, s: s, hecho: false, vivo: true, ola: 0, pegados: null };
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
    /** Las partículas del material de un objeto (granitos, pelusa, burbujas, destellos o un roce blanco). */
    P.particulas = function (id, x, y, n, fuerza) {
        var g = gVis(id), k = fuerza || 1;
        if (g === "rasposo") this.chispas(x, y, n, "grano", GRANOS, { vel: 150 * k, g: 320, vida: 0.7, s: 0.9 });
        else if (g === "suave") this.chispas(x, y, n, "pelusa", [0xffffff, 0xf8f0fc, 0xfff0f6], { vel: 80 * k, g: -50, vida: 1.2, s: 0.45 });
        else if (g === "blando") this.chispas(x, y, n, "burbuja", [0xffffff, 0xd0ebff], { vel: 90 * k, g: -80, vida: 1, s: 0.45 });
        else if (g === "pulido") this.chispas(x, y, n, "chispa", [0xffffff, 0xfff3bf], { vel: 140 * k, g: 0, vida: 0.45, s: 0.4, add: true });
        else this.chispas(x, y, Math.ceil(n / 2), "punto", [0xffffff, 0xf1f3f5], { vel: 60 * k, g: 60, vida: 0.5, s: 0.3 });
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

    /** Explorar: el objeto hace el gesto de su grupo y suena. No mueve la posición del objeto. */
    P.explorar = function (o, mudo) {
        var self = this, c = o.cont, x = c.x, y = c.y, g = gVis(o.id), f = ficha(o.id), s = c.scale;
        if (!mudo) sonar(f.sonido || grupo(o.id).sonido || "aparece");
        if (g === "suave") {
            o.ola = 1;
            this.particulas(o.id, x, y - 20, 8);
            return this.tw({ targets: c, scaleY: s * 0.88, scaleX: s * 1.06, duration: 220, yoyo: true, ease: "Sine.easeInOut" }).then(function () { c.setScale(s); return self; });
        }
        if (g === "blando") {
            if (!mudo) setTimeout(function () { sonar("pop"); }, 160);
            this.particulas(o.id, x, y - 10, 6);
            return this.tw({ targets: c, scaleY: s * 0.78, scaleX: s * 1.14, duration: 150, yoyo: true, ease: "Quad.easeOut" })
                .then(function () { c.setScale(s); return self.tw({ targets: c, y: y - 22, duration: 140, yoyo: true, ease: "Quad.easeOut" }); }).then(function () { c.y = y; return self; });
        }
        if (g === "pulido") {
            this.barrerBrillo(x, y, 50);
            this.particulas(o.id, x + 20, y - 30, 4);
            return this.tw({ targets: c, scale: s * 1.06, duration: 90, yoyo: true }).then(function () { c.setScale(s); return self; });
        }
        if (g === "papel") {
            this.barrerBrillo(x, y, 40);
            return this.tw({ targets: c, angle: 6, duration: 140, yoyo: true, repeat: 1, ease: "Sine.easeInOut" }).then(function () { c.setAngle(0); return self; });
        }
        // rasposo
        this.particulas(o.id, x, y + 10, 10);
        return this.tw({ targets: c, angle: 4, duration: 45, yoyo: true, repeat: 4 }).then(function () { c.setAngle(0); return self; });
    };
    /** Animación de error del grupo del objeto elegido (quien llama lo devuelve a su sitio). */
    P.errorAnim = function (o) {
        var self = this, c = o.cont, x0 = c.x, y0 = c.y, s = c.scale, g = gVis(o.id);
        if (g === "suave") { sonar("fluff"); return this.explorar(o, true); }
        if (g === "blando") {
            sonar("pop"); setTimeout(function () { sonar("pop"); }, 140);
            this.particulas(o.id, x0, y0, 10, 1.4);
            return this.tw({ targets: c, scaleY: s * 0.7, scaleX: s * 1.2, duration: 180, yoyo: true, ease: "Quad.easeOut" }).then(function () { c.setScale(s); });
        }
        if (g === "pulido") {
            sonar("tap");
            this.barrerBrillo(x0, y0, 60);
            return this.tw({ targets: c, y: y0 - 26, duration: 150, ease: "Quad.easeOut" }).then(function () { return self.tw({ targets: c, y: y0, duration: 240, ease: "Bounce.easeOut" }); });
        }
        if (g === "papel") {
            sonar("papel");
            return this.tw({ targets: c, angle: 10, x: x0 + 10, duration: 200, yoyo: true, ease: "Sine.easeInOut" }).then(function () { c.setAngle(0); c.x = x0; });
        }
        sonar("rasc");
        this.particulas(o.id, x0, y0 + 10, 12, 1.2);
        return this.sacudir(c, 420, 4);
    };
    /** Pista amable: el modelo suelta sus granitos, sin señalar ninguna opción. */
    P.puff = function (o) { var c = o.cont; this.particulas(o.id, c.x, c.y + 10, 10); sonar("rasc"); };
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
    /** La pareja se une: ¡crack-zizz!, los dos se juntan en (x, y) raspándose entre granitos y un aro verde; luego la
     *  insignia. */
    P.unir = function (mod, o, x, y, demo, destino) {
        var self = this;
        sonar("crackZizz");
        this.M.verde = 1;
        return Promise.all([
            this.tw({ targets: mod.cont, x: x - 46, y: y, duration: 600, ease: "Sine.easeInOut" }),
            this.tw({ targets: o.cont, x: x + 46, y: y, duration: 600, ease: "Sine.easeInOut" })
        ]).then(function () {
            sonar("luzVerde");
            self.onda(x, y, VERDE, 1.8);
            self.chispas(x, y, 26, "grano", GRANOS, { vel: 240, g: 260, vida: 1.2, s: 1 });
            self.chispas(x, y, 12, "estrellita", [DORADO, 0xffffff, VERDE], { vel: 260, g: 120, vida: 1, s: 0.4, add: true });
            var rs = self.cosa(self.img("resplandor", x, y, 0.1).setDepth(55).setTint(0xffd8a8).setAlpha(0.85).setBlendMode(Phaser.BlendModes.ADD));
            return Promise.all([
                self.tw({ targets: rs, scale: 1.6 / kz("resplandor"), duration: 520, ease: "Back.easeOut" }),
                self.anim(900, function (t) { var k = Math.sin(t * Math.PI * 8) * 6; mod.cont.x = x - 46 + k; o.cont.x = x + 46 - k; if (Math.random() < 0.3) self.chispas(x, y + 20, 2, "grano", GRANOS, { vel: 120, g: 300, vida: 0.6, s: 0.8 }); }, "Linear")
            ]).then(function () { return Promise.all([self.tw({ targets: [mod.cont, o.cont], scale: 0.02, alpha: 0, x: x, duration: 380 }), self.tw({ targets: rs, alpha: 0, duration: 500, delay: 200 })]); });
        }).then(function () {
            if (demo) return self.insigniaPractica(x, y - 60);
            return self.insignia(x, y - 60, destino && destino.x, destino && destino.y);
        });
    };

    // ------------------------------------------------------------------ resultado y lámpara

    function demoOk(o) { var d = S.cfg.demo || {}; return grupoVis(o.id) === grupoVis(d.modelo || "cemento"); }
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
        if (!p) { this.hover = this.entradaOn && !this.ocupado && !this.pausado ? this.objEn(x, y, 80) : null; return; }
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

    // ------------------------------------------------------------------ monitor de crestas (los cuatro niveles)

    /** Altura (−1..1) de la onda de un grupo en u (0..1) y tiempo t. */
    function ondaY(tipo, u, t) {
        switch (tipo) {
            case "crestas": {
                var v = u * 13 + t * 0.6, n = Math.floor(v), f = frac(v), diente = f < 0.45 ? f / 0.45 : (1 - f) / 0.55;
                return (diente * 2 - 1) * (0.5 + 0.38 * Math.abs(Math.sin(n * 2.3)));
            }
            case "plana": return 0.03 * Math.sin(u * 40 + t * 3);
            case "suave": return Math.sin(u * Math.PI * 3 + t * 1.6) * 0.3;
            case "burbujas": return Math.abs(Math.sin(u * Math.PI * 7 + t * 1.2)) * 0.62 - 0.25;
            case "pulida": { var c = frac(t * 0.35) * 1.4 - 0.2; return 0.02 * Math.sin(u * 30) + Math.exp(-Math.pow(u - c, 2) * 500) * 0.6; }
            default: return 0;
        }
    }
    /** Pantalla del monitor: modelo arriba, objeto abajo; con el acierto las dos crestas se igualan en verde. */
    P.pintarMonitor = function (m) {
        var M = this.M, b = this.gBase, f = this.gFx, t = this.t, ver = M.verde || 0;
        b.fillStyle(0x2b1608, 1); b.fillRoundedRect(m.x, m.y, m.w, m.h, 10);
        b.lineStyle(1, 0xffa94d, 0.22);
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
        if (M.ondaM) canal(M.ondaM, y1 + (ver ? m.h * 0.08 : 0), ver ? VERDE : 0xffd8a8, 1);
        if (M.ondaO) canal(ver ? M.ondaM : M.ondaO, y2 - (ver ? m.h * 0.08 : 0), ver ? VERDE : (M.lamp && M.lamp.t > 0 ? M.lamp.col : 0x74c0fc), M.ondaOa == null ? 1 : M.ondaOa);
        if (ver) { f.fillStyle(VERDE, 0.1 + 0.06 * Math.sin(t * 8)); f.fillRoundedRect(m.x, m.y, m.w, m.h, 10); }
    };
    /** El monitor dibuja la onda del objeto poco a poco mientras suena el escaneo. */
    P.analizar = function (o, ms) {
        var M = this.M, self = this;
        sonar("escaneo");
        M.ondaO = ondaDe(o.id); M.ondaOa = 0;
        return this.anim(ms || 900, function (t) { M.ondaOa = t; if (Math.random() < 0.2) self.particulas(o.id, o.cont.x, o.cont.y, 1); });
    };

    // ================================================================== NIVEL 1: El Escáner de Crestas (frotar; el reto original)

    P.montarFrotar = function () {
        this.M = { lamp: null, arco: -1, ondaM: null, ondaO: null, verde: 0, placaB: null, frascos: 0, carga: [0, 0, 0, 0, 0] };
        this.ponerMota(L.frotar.mota, 0.46);
    };
    P.ponerFrotar = function (r) {
        var self = this, E = L.frotar, M = this.M;
        M.ondaO = null; M.verde = 0; M.placaB = null; M.carga = [0, 0, 0, 0, 0];
        var mod = this.crearObj(r.modelo, E.placaA.x, E.placaA.y, E.escalaPlaca); mod.modelo = true; M.modelo = mod;
        var lista = r.opciones.map(function (id, k) { var o = self.crearObj(id, E.bandeja[k], E.bandejaY, E.escala); o.bandeja = true; o.k = k; return o; });
        return this.entranObjs([mod]).then(function () { return self.escanearModelo(mod, S.i !== 0); }).then(function () { return self.entranObjs(lista); });
    };
    /** El arco baja sobre el modelo: barrido de luz, sus crestas en el monitor y sus granitos. */
    P.escanearModelo = function (mod, corta) {
        var self = this, M = this.M, E = L.frotar;
        sonar("escaneo");
        M.ondaM = ondaDe(mod.id);
        return this.anim(corta ? 700 : 1300, function (t) { M.arco = lerp(E.placaA.x - 80, E.placaA.x + 80, t); }, "Sine.easeInOut")
            .then(function () { M.arco = -1; self.puff(mod); });
    };
    var VUELTAS = function () { return Number(S.act.vueltasFrote) || 4; };
    GESTOS.frotar = {
        bajar: function (x, y, p) {
            var o = this.objEn(x, y, 80, function (k) { return k.bandeja; });
            if (o) { p.o = o; p.dir = 0; p.ult = x; p.tramo = 0; p.vueltas = 0; o.cont.setDepth(40); sonar("agarrar"); }
        },
        mover: function (x, y, p) {
            var o = p.o, M = this.M;
            if (!o || p.hecho) return;
            var dx = x - p.ult;
            if (Math.abs(dx) < 3) return;
            var sg = dx > 0 ? 1 : -1;
            if (sg !== p.dir) { if (p.tramo >= 16) { p.vueltas++; sonar(ficha(o.id).sonido || "rasc"); this.particulas(o.id, o.cont.x, o.cont.y + 10, 3); } p.dir = sg; p.tramo = 0; }
            p.tramo += Math.abs(dx); p.ult = x;
            o.cont.x = o.x0 + clamp(x - p.x0, -26, 26);
            o.cont.angle = clamp((x - p.x0) / 6, -6, 6);
            M.carga[o.k] = Math.min(1, p.vueltas / VUELTAS());
            if (p.vueltas >= VUELTAS()) { p.hecho = true; o.cont.angle = 0; this.jugadaFrotar(o, p.demo); }
        },
        subir: function (x, y, p) {
            var o = p.o, M = this.M;
            if (!o || p.hecho) return;
            o.cont.setAngle(0);
            if (p.mov < 10) { o.cont.setDepth(30); return this.explorar(o); }
            var k = o.k;
            this.anim(500, function (t) { M.carga[k] = M.carga[k] * (1 - t); });
            return this.aBandeja(o);
        }
    };
    P.aBandeja = function (o) {
        sonar("regreso");
        return this.tw({ targets: o.cont, x: o.x0, y: o.y0, scale: o.s, angle: 0, duration: 380, ease: "Back.easeOut" }).then(function () { o.cont.setDepth(30); o.bandeja = true; });
    };
    P.jugadaFrotar = function (o, demo) {
        var self = this, M = this.M, E = L.frotar, mod = M.modelo, x0 = o.cont.x, y0 = o.cont.y;
        this.ocupado = true; o.bandeja = false; M.placaB = o;
        sonar("crackZizz"); sonar("soltar");
        this.particulas(o.id, x0, y0, 10, 1.3);
        return this.anim(520, function (t) { o.cont.x = lerp(x0, E.placaB.x, t); o.cont.y = lerp(y0, E.placaB.y, t) - Math.sin(t * Math.PI) * 120; o.cont.scale = lerp(E.escala, E.escalaPlaca, t); }, "Sine.easeInOut").then(function () {
            M.carga[o.k] = 0;
            M.ondaO = ondaDe(o.id); M.ondaOa = 0;
            sonar("escaneo");
            return self.anim(1400, function (t) { M.arco = lerp(E.arco.x0 + 30, E.arco.x1 - 30, t); M.ondaOa = Math.min(1, t * 1.6); }, "Sine.easeInOut");
        }).then(function () {
            M.arco = -1;
            return self.explorar(o);
        }).then(function () {
            return self.cerrarJugada(o, demo, function () {
                self.destello(0xffe8cc, 0.3);
                var k = Math.min(3, S.parejas[S.a].length), fr = E.frascos[demo ? 0 : k];
                return self.unir(mod, o, 641, 300, demo, demo ? null : fr).then(function () { if (!demo) M.frascos = k + 1; });
            }, function () {
                return self.errorAnim(o).then(function () { return sleep(500); }).then(function () {
                    M.placaB = null;
                    o.cont.setScale(E.escalaPlaca);
                    return self.aBandeja(o);
                });
            });
        });
    };
    P.salidaFrotar = function () {
        var self = this, M = this.M;
        M.ondaM = null; M.ondaO = null; M.verde = 0;
        sonar("deslizar");
        return Promise.all(this.objs.filter(function (o) { return o.vivo; }).map(function (o) { return self.tw({ targets: o.cont, y: o.cont.y + 50, alpha: 0, duration: 380 }); }));
    };
    P.dibujarFrotar = function (dt) {
        var M = this.M, E = L.frotar, b = this.gBase, g = this.gObj, f = this.gFx, t = this.t, self = this;
        b.clear(); g.clear(); f.clear();
        this.decor(dt, [{ x: 380, y0: 20, y1: 300 }, { x: 900, y0: 20, y1: 240 }]);
        this.pintarMonitor(E.monitor);
        [E.placaA, E.placaB].forEach(function (pl, k) {
            b.fillStyle(0x000000, 0.12); b.fillEllipse(pl.x, pl.y + 78, 170, 30);
            b.fillStyle(0xfff4e6, 0.9); b.fillEllipse(pl.x, pl.y + 64, 164, 40);
            b.lineStyle(4, k && M.placaB ? DORADO : 0xe8590c, 1); b.strokeEllipse(pl.x, pl.y + 64, 164, 40);
            b.fillStyle(0xffffff, 0.5); b.fillEllipse(pl.x - 30, pl.y + 58, 60, 10);
        });
        if (!M.placaB && !this.ocupado) {
            var pB = E.placaB, lat = 1 + Math.sin(t * 4) * 0.08;
            f.lineStyle(4, 0xe8590c, 0.55); f.strokeCircle(pB.x, pB.y, 58 * lat);
            if (!this.q) this.q = this.cosa(this.texto(pB.x, pB.y, "?", 54, "#ffe8cc", "#c2410c").setDepth(28));
            this.q.setVisible(true).setScale(lat);
        } else if (this.q) this.q.setVisible(false);
        var ax0 = E.arco.x0, ax1 = E.arco.x1, ay = E.arco.y;
        g.fillStyle(0x495057, 1); g.fillRoundedRect(ax0 - 20, ay - 22, ax1 - ax0 + 40, 26, 12);
        g.fillStyle(0x868e96, 1); g.fillRoundedRect(ax0 - 14, ay - 18, ax1 - ax0 + 28, 8, 4);
        if (M.arco > 0) {
            f.fillStyle(0xffa94d, 0.22); f.fillTriangle(M.arco - 10, ay, M.arco + 10, ay, M.arco + 70, ay + 190); f.fillTriangle(M.arco - 10, ay, M.arco - 70, ay + 190, M.arco + 70, ay + 190);
            f.lineStyle(5, 0xffd8a8, 0.9); f.lineBetween(M.arco - 70, ay + 190, M.arco + 70, ay + 190);
            f.fillStyle(0xffffff, 1); f.fillCircle(M.arco, ay, 8);
        }
        pintaLampara(g, f, E.lampara.x, E.lampara.y - 10, M, t);
        // anillo de frote: se llena con cada ida y vuelta
        this.objs.forEach(function (o) {
            if (!o.vivo || !o.bandeja) return;
            var cg = (M.carga || [])[o.k] || 0, px = o.cont.x, py = o.cont.y;
            if (cg > 0.01) {
                f.lineStyle(8, 0x000000, 0.25); f.strokeCircle(px, py, 70);
                f.lineStyle(8, cg >= 1 ? VERDE : 0xff922b, 1); f.beginPath(); f.arc(px, py, 70, -Math.PI / 2, -Math.PI / 2 + cg * Math.PI * 2); f.strokePath();
            }
        });
        // frascos de muestras: se llenan de granitos uno por acierto
        E.frascos.forEach(function (fr, k) {
            var lleno = k < (M.frascos || 0);
            g.fillStyle(0xfff4e6, 0.6); g.fillRoundedRect(fr.x - 28, fr.y - 40, 56, 82, 12);
            g.lineStyle(3, 0xa0522d, 1); g.strokeRoundedRect(fr.x - 28, fr.y - 40, 56, 82, 12);
            g.fillStyle(0xfcc419, 1); g.fillRoundedRect(fr.x - 24, fr.y - 50, 48, 12, 4);
            if (lleno) { g.fillStyle(ARENA, 1); g.fillRoundedRect(fr.x - 22, fr.y + 2, 44, 36, 8); for (var i = 0; i < 10; i++) { g.fillStyle(GRANOS[i % 4], 1); g.fillCircle(fr.x - 16 + (i * 7) % 32, fr.y + 8 + (i * 5) % 26, 2.4); } f.fillStyle(VERDE, 0.15 + 0.08 * Math.sin(t * 3 + k)); f.fillCircle(fr.x, fr.y, 50); }
            g.fillStyle(0xffffff, 0.6); g.fillRect(fr.x - 20, fr.y - 32, 5, 60);
        });
        // flechas ↔ sobre el objeto señalado: el gesto es frotar
        var hv = this.hover;
        if (hv && hv.vivo && hv.bandeja && !this.ocupado) {
            f.lineStyle(5, 0xffffff, 0.8); f.strokeCircle(hv.cont.x, hv.cont.y, 66);
            var ay2 = hv.cont.y - 84, os = Math.sin(t * 8) * 8;
            f.fillStyle(0xffffff, 0.9); f.fillTriangle(hv.cont.x - 40 + os, ay2 - 10, hv.cont.x - 40 + os, ay2 + 10, hv.cont.x - 58 + os, ay2); f.fillTriangle(hv.cont.x + 40 + os, ay2 - 10, hv.cont.x + 40 + os, ay2 + 10, hv.cont.x + 58 + os, ay2);
            f.lineStyle(4, 0xffffff, 0.9); f.lineBetween(hv.cont.x - 40 + os, ay2, hv.cont.x + 40 + os, ay2);
        }
        void self;
    };

    // ================================================================== NIVEL 2: La Pinza de Muestras (mantener presionado)

    P.montarPinza = function () {
        this.M = { lamp: null, ondaM: null, ondaO: null, verde: 0, carro: 640, cable: 0, cierra: 0, carga: 0, cargaK: -1, lijadora: -1, lleva: null };
        this.ponerMota(L.pinza.mota, 0.42);
    };
    P.ponerPinza = function (r) {
        var self = this, P2 = L.pinza, M = this.M;
        M.ondaO = null; M.verde = 0; M.carro = 640; M.cable = 0; M.cierra = 0; M.carga = 0; M.cargaK = -1; M.lleva = null;
        var mod = this.crearObj(r.modelo, P2.modelo.x, P2.modelo.y, P2.escalaMesa); mod.modelo = true; mod.yMesa = P2.modelo.y; M.modelo = mod;
        M.ondaM = ondaDe(r.modelo);
        var lista = r.opciones.map(function (id, k) { var o = self.crearObj(id, P2.ped[k], P2.pedY, P2.escala); o.ped = true; o.k = k; return o; });
        return this.entranObjs([mod]).then(function () { return self.pasarLijadora([mod], S.i === 0 ? 1200 : 700); }).then(function () { return self.entranObjs(lista); });
    };
    /** La lijadora pasa sobre los objetos de la mesa: saltan sus partículas (granitos en lo áspero). */
    P.pasarLijadora = function (lista, ms) {
        var self = this, M = this.M, P2 = L.pinza;
        sonar("lijadora");
        return this.anim(ms || 1100, function (t) {
            M.lijadora = lerp(P2.modelo.x - 90, P2.hueco.x + 90, t);
            lista.forEach(function (o) {
                if (Math.abs(o.cont.x - M.lijadora) < 40 && Math.random() < 0.5) {
                    self.particulas(o.id, o.cont.x, o.cont.y - 20, 2);
                    var g = gVis(o.id);
                    o.cont.y = (o.yMesa || o.cont.y) + (g === "blando" || g === "suave" ? 6 : g === "rasposo" ? (Math.random() - 0.5) * 4 : 0);
                }
            });
        }, "Sine.easeInOut").then(function () { M.lijadora = -1; lista.forEach(function (o) { if (o.yMesa) o.cont.y = o.yMesa; }); });
    };
    var SOSTENER = function () { return Number(S.act.sostenerMs) || 1100; };
    GESTOS.pinza = {
        bajar: function (x, y, p) {
            var o = this.objEn(x, y, 80, function (k) { return k.ped; });
            if (!o) return;
            p.o = o; p.carga = 0;
            var M = this.M; M.cargaK = o.k; M.carga = 0;
            sonar("agarrar");
        },
        mover: function (x, y, p) {
            if (!p.o || p.hecho) return;
            if (dist(x, y, p.o.cont.x, p.o.cont.y) > 95) { p.cancelado = true; this.M.cargaK = -1; }
        },
        subir: function (x, y, p) {
            var o = p.o, M = this.M;
            if (!o || p.hecho) return;
            M.cargaK = -1;
            if (Date.now() - p.t0 < 260 && p.mov < 12) { M.carga = 0; return this.explorar(o); }
            sonar("regreso");
        }
    };
    /** Cada cuadro: mientras el dedo sigue sobre el objeto, la pinza viaja hasta él y baja; con el anillo lleno, atrapa. */
    P.cargarPinza = function (dt) {
        var M = this.M, P2 = L.pinza, p = this.puntero;
        var sosteniendo = p && p.o && !p.hecho && !p.cancelado && M.cargaK === p.o.k;
        if (sosteniendo) {
            M.carga = Math.min(1, M.carga + dt * 1000 / SOSTENER());
            M.carro += (p.o.cont.x - M.carro) * Math.min(1, dt * 8);
            M.cable = M.carga;
            if (Math.random() < 0.3) sonar("pinzaBaja", M.carga);
            if (M.carga >= 1) { p.hecho = true; this.atrapar(p.o, p.demo); }
        } else if (!M.lleva && !this.ocupado) {
            M.carga = Math.max(0, M.carga - dt * 2);
            M.cable = Math.max(0, M.cable - dt * 2);
        }
        void P2;
    };
    /** Posición de la punta de la pinza. */
    function puntaPinza(M) { var P2 = L.pinza; return { x: M.carro, y: P2.riel.y + 30 + M.cable * (P2.pedY - 60 - P2.riel.y - 30) }; }
    P.atrapar = function (o, demo) {
        var self = this, M = this.M, P2 = L.pinza, mod = M.modelo;
        this.ocupado = true; o.ped = false; M.cargaK = -1;
        sonar("servo");
        var yTope = P2.riel.y + 120, cab0 = M.cable;
        return this.anim(220, function (t) { M.cierra = t; }).then(function () {
            M.lleva = o;
            // sube con el objeto colgando
            return self.anim(600, function (t) { M.cable = lerp(cab0, 0.18, t); var q = puntaPinza(M); o.cont.x = q.x; o.cont.y = q.y + 54; }, "Sine.easeInOut");
        }).then(function () {
            var x0 = M.carro;
            sonar("servo");
            return self.anim(700, function (t) { M.carro = lerp(x0, P2.hueco.x, t); var q = puntaPinza(M); o.cont.x = q.x; o.cont.y = q.y + 54; o.cont.angle = Math.sin(t * Math.PI * 2) * 6; }, "Sine.easeInOut");
        }).then(function () {
            var c0 = M.cable, cMesa = (P2.hueco.y - 54 - P2.riel.y - 30) / (P2.pedY - 60 - P2.riel.y - 30);
            return self.anim(500, function (t) { M.cable = lerp(c0, cMesa, t); var q = puntaPinza(M); o.cont.x = q.x; o.cont.y = q.y + 54; o.cont.scale = lerp(P2.escala, P2.escalaMesa, t); o.cont.angle = 0; });
        }).then(function () {
            o.cont.setPosition(P2.hueco.x, P2.hueco.y); o.yMesa = P2.hueco.y; mod.yMesa = P2.modelo.y;
            sonar("soltar");
            M.lleva = null;
            return self.anim(200, function (t) { M.cierra = 1 - t; });
        }).then(function () {
            var c1 = M.cable;
            self.anim(500, function (t) { M.cable = c1 * (1 - t); });
            M.ondaO = ondaDe(o.id); M.ondaOa = 0;
            sonar("escaneo");
            return Promise.all([self.pasarLijadora([mod, o], 1300), self.anim(1300, function (t) { M.ondaOa = t; })]);
        }).then(function () { return self.explorar(o); }).then(function () {
            return self.cerrarJugada(o, demo, function () {
                self.destello(0xd0ebff, 0.3);
                return self.unir(mod, o, 640, 330, demo);
            }, function () {
                return self.errorAnim(o).then(function () { return sleep(400); }).then(function () {
                    sonar("regreso");
                    var xa = o.cont.x, ya = o.cont.y;
                    return self.anim(700, function (t) { o.cont.x = lerp(xa, o.x0, t); o.cont.y = lerp(ya, o.y0, t) - Math.sin(t * Math.PI) * 120; o.cont.scale = lerp(P2.escalaMesa, P2.escala, t); }, "Linear");
                }).then(function () { o.cont.setPosition(o.x0, o.y0).setScale(o.s).setAngle(0); o.ped = true; o.yMesa = 0; M.carga = 0; });
            });
        });
    };
    P.salidaPinza = function () {
        var self = this, M = this.M;
        M.ondaM = null; M.ondaO = null; M.verde = 0;
        sonar("deslizar");
        return Promise.all(this.objs.filter(function (o) { return o.vivo; }).map(function (o) { return self.tw({ targets: o.cont, y: o.cont.y + 60, alpha: 0, duration: 400 }); }));
    };
    P.dibujarPinza = function (dt) {
        var M = this.M, P2 = L.pinza, b = this.gBase, g = this.gObj, f = this.gFx, t = this.t, self = this;
        b.clear(); g.clear(); f.clear();
        this.decor(dt, []);
        this.cargarPinza(dt);
        this.pintarMonitor(P2.monitor);
        // hueco de la mesa
        if (!this.ocupado && M.modelo) { var lt = 1 + Math.sin(t * 4) * 0.08; f.lineStyle(4, 0x1c7ed6, 0.5); f.strokeCircle(P2.hueco.x, P2.hueco.y, 50 * lt); }
        // carro, cable y pinza
        var q = puntaPinza(M), cy = P2.riel.y;
        g.fillStyle(0x1c7ed6, 1); g.fillRoundedRect(M.carro - 40, cy - 22, 80, 40, 10);
        g.fillStyle(0xffffff, 0.5); g.fillRoundedRect(M.carro - 32, cy - 16, 30, 8, 4);
        g.lineStyle(5, 0x495057, 1); g.lineBetween(M.carro, cy + 16, q.x, q.y);
        g.fillStyle(0x495057, 1); g.fillRoundedRect(q.x - 24, q.y - 6, 48, 16, 6);
        var ab = 1 - (M.cierra || 0);
        g.lineStyle(7, 0x868e96, 1);
        g.lineBetween(q.x - 20, q.y + 8, q.x - 20 - 16 * ab, q.y + 40); g.lineBetween(q.x - 20 - 16 * ab, q.y + 40, q.x - 8 - 8 * ab, q.y + 58);
        g.lineBetween(q.x + 20, q.y + 8, q.x + 20 + 16 * ab, q.y + 40); g.lineBetween(q.x + 20 + 16 * ab, q.y + 40, q.x + 8 + 8 * ab, q.y + 58);
        // anillo de carga sobre el objeto sostenido
        if (M.cargaK >= 0 && M.carga > 0.01) {
            var o = this.objs.filter(function (k) { return k.vivo && k.k === M.cargaK && k.ped; })[0];
            if (o) {
                f.lineStyle(8, 0x000000, 0.25); f.strokeCircle(o.cont.x, o.cont.y, 66);
                f.lineStyle(8, M.carga >= 1 ? VERDE : 0x339af0, 1); f.beginPath(); f.arc(o.cont.x, o.cont.y, 66, -Math.PI / 2, -Math.PI / 2 + M.carga * Math.PI * 2); f.strokePath();
            }
        }
        // la lijadora: taco con lija que pasa por la mesa
        if (M.lijadora > 0) {
            var lx = M.lijadora, ly = P2.modelo.y - 70 + Math.sin(t * 60) * 2;
            g.fillStyle(0xe8590c, 1); g.fillRoundedRect(lx - 46, ly - 26, 92, 30, 8);
            g.fillStyle(0x343a40, 1); g.fillRoundedRect(lx - 14, ly - 46, 28, 22, 6);
            g.fillStyle(ARENA, 1); g.fillRect(lx - 46, ly + 2, 92, 10);
            f.fillStyle(0xffd8a8, 0.25); f.fillCircle(lx, ly + 20, 46);
        }
        pintaLampara(g, f, P2.lampara.x, P2.lampara.y, M, t);
        var hv = this.hover;
        if (hv && hv.vivo && hv.ped && !this.ocupado && !this.puntero) { f.lineStyle(5, 0xffffff, 0.8); f.strokeCircle(hv.cont.x, hv.cont.y, 62 + Math.sin(t * 6) * 4); }
        void self;
    };

    // ================================================================== NIVEL 3: Las Muestras Colgantes (cortar el hilo)

    function rampaY(x) { var rp = L.cortar.rampa; return rp.y0 + (x - rp.x0) * (rp.y1 - rp.y0) / (rp.x1 - rp.x0); }
    P.montarCortar = function () {
        this.M = { lamp: null, ondaM: null, ondaO: null, verde: 0, filo: [], filoA: 0 };
        this.ponerMota(L.cortar.mota, 0.38);
    };
    P.ponerCortar = function (r) {
        var self = this, C = L.cortar, M = this.M;
        M.ondaO = null; M.verde = 0; M.filo = [];
        var mod = this.crearObj(r.modelo, C.modelo.x, C.modelo.y - 220, C.escala); mod.modelo = true; M.modelo = mod;
        M.ondaM = ondaDe(r.modelo);
        var lista = r.opciones.map(function (id, k) { var o = self.crearObj(id, C.cuelga[k], C.colgY, C.escala); o.cuelga = true; o.k = k; o.fase = k * 1.3; return o; });
        sonar("fiuuu");
        // el modelo cae en la rampa y se queda frenado
        return this.anim(520, function (t) { mod.cont.y = lerp(C.modelo.y - 220, C.modelo.y, t * t); }, "Linear").then(function () {
            sonar("crackZizz"); self.puff(mod); self.sacudir(mod.cont, 300, 3);
            return sleep(S.i === 0 ? 500 : 200);
        }).then(function () { return self.entranObjs(lista); });
    };
    /** Posición colgante (balanceo suave). */
    function colgado(o, t) { var C = L.cortar, a = Math.sin(t * 1.1 + o.fase) * 0.07; return { x: C.cuelga[o.k] + Math.sin(a) * (C.colgY - C.barraY), y: C.barraY + Math.cos(a) * (C.colgY - C.barraY), ang: -a * 57 }; }
    function cruza(ax, ay, bx, by, cx, cy, dx, dy) {
        var d = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
        if (Math.abs(d) < 1e-6) return false;
        var u = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / d, v = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / d;
        return u >= 0 && u <= 1 && v >= 0 && v <= 1;
    }
    GESTOS.cortar = {
        bajar: function (x, y, p) {
            p.toca = this.objEn(x, y, 60, function (k) { return k.cuelga; });
            this.M.filo = [{ x: x, y: y }]; this.M.filoA = 1;
        },
        mover: function (x, y, p) {
            var M = this.M, C = L.cortar, self = this;
            if (p.hecho) return;
            M.filo.push({ x: x, y: y }); if (M.filo.length > 14) M.filo.shift();
            if (p.mov < (Number(S.act.corteMinPx) || 70) * 0.4) return;
            this.objs.forEach(function (o) {
                if (p.hecho || !o.vivo || !o.cuelga) return;
                var top = { x: C.cuelga[o.k], y: C.barraY + 6 }, bot = { x: o.cont.x, y: o.cont.y - 46 };
                if (cruza(p.px, p.py, x, y, top.x, top.y, bot.x, bot.y)) {
                    // trazo rápido: recorrido mínimo y velocidad media suficiente
                    var vel = p.mov / Math.max(1, Date.now() - p.t0);
                    if (p.mov >= (Number(S.act.corteMinPx) || 70) * 0.6 && (vel > 0.25 || p.demo)) { p.hecho = true; self.cortarHilo(o, p.demo, (p.py + y) / 2); }
                }
            });
        },
        subir: function (x, y, p) {
            var M = this.M, self = this;
            var tr = M.filo;
            this.anim(260, function (t) { if (self.M.filo === tr) self.M.filoA = 1 - t; }).then(function () { if (self.M.filo === tr) self.M.filo = []; });
            if (!p.hecho && p.toca && p.mov < 14) return this.mecer(p.toca);
        }
    };
    /** Toque: el objeto se mece en su hilo y hace su gesto (no elige). */
    P.mecer = function (o) { o.empuje = 1; return this.explorar(o); };
    /** El hilo se corta: el objeto cae en la rampa y se comporta según su textura. */
    P.cortarHilo = function (o, demo, yCorte) {
        var self = this, M = this.M, C = L.cortar, mod = M.modelo;
        this.ocupado = true; o.cuelga = false; o.corte = yCorte; o.colgando = 1;
        sonar("corte");
        this.chispas(C.cuelga[o.k], yCorte, 6, "chispa", [0xffffff, 0xe5dbff], { vel: 120, g: 60, vida: 0.4, s: 0.35, add: true });
        var x0 = o.cont.x, y0 = o.cont.y, ys = rampaY(x0) - 40, g = gVis(o.id);
        o.cont.angle = 0;
        return this.anim(Math.sqrt(Math.max(10, ys - y0)) * 26, function (t) { o.cont.y = lerp(y0, ys, t * t); o.cont.x = lerp(x0, C.cuelga[o.k], t); }, "Linear").then(function () {
            o.colgando = 0;
            M.ondaO = ondaDe(o.id); M.ondaOa = 0;
            sonar("escaneo");
            return self.caerEnRampa(o, g);
        }).then(function () { return self.anim(500, function (t) { M.ondaOa = t; }); }).then(function () {
            return self.cerrarJugada(o, demo, function () {
                self.destello(0xe5dbff, 0.3);
                return self.unir(mod, o, 640, 330, demo);
            }, function () {
                // la evidencia fue cómo resbaló, rebotó o se hundió; vuelve a colgar por un hilo nuevo
                return sleep(350).then(function () {
                    sonar("ascensor");
                    o.cont.setAlpha(0); o.cont.setAngle(0);
                    var p2 = colgado(o, self.t);
                    o.cont.setPosition(p2.x, C.barraY);
                    return self.tw({ targets: o.cont, y: p2.y, alpha: 1, duration: 600, ease: "Back.easeOut" });
                }).then(function () { o.cuelga = true; });
            });
        });
    };
    /** Caída en la rampa de lija: lo áspero se frena (crestas con crestas); lo demás resbala, rebota o se hunde. */
    P.caerEnRampa = function (o, g) {
        var self = this, c = o.cont, rp = L.cortar.rampa, pend = (rp.y1 - rp.y0) / (rp.x1 - rp.x0), x0 = c.x;
        var sobre = function (x) { return rampaY(x) - 40; };
        if (g === "rasposo") {
            sonar("rasc"); this.particulas(o.id, c.x, c.y + 30, 12, 1.2);
            return this.anim(260, function (t) { c.x = x0 + t * 8; c.y = sobre(c.x); }, "Quad.easeOut").then(function () { return self.sacudir(c, 300, 3); });
        }
        if (g === "blando") {
            sonar("pop");
            return this.anim(900, function (t) { c.x = x0 + t * 260; c.y = sobre(c.x) - Math.abs(Math.sin(t * Math.PI * 3)) * 60 * (1 - t); c.angle = t * 200; }, "Linear")
                .then(function () { return self.resbalar(o, 0.6); });
        }
        if (g === "suave") {
            sonar("fluff"); this.particulas(o.id, c.x, c.y + 20, 6);
            return this.anim(1100, function (t) { c.x = x0 + t * t * 320; c.y = sobre(c.x); c.angle = Math.atan(pend) * 57; }, "Linear").then(function () { return self.resbalar(o, 0.8); });
        }
        // liso y pulido: resbalan rápido (lo pulido brilla)
        sonar(g === "pulido" ? "tap" : "papel");
        if (g === "pulido") this.barrerBrillo(c.x, c.y, 50);
        return this.anim(700, function (t) { c.x = x0 + t * t * 420; c.y = sobre(c.x); c.angle = Math.atan(pend) * 57; if (Math.random() < 0.2) self.chispas(c.x - 30, c.y + 36, 1, "punto", [0xffffff], { vel: 30, g: 0, vida: 0.4, s: 0.25 }); }, "Linear")
            .then(function () { return self.resbalar(o, 1); });
    };
    /** Sigue resbalando hasta el borde de la rampa y se desvanece. */
    P.resbalar = function (o, vel) {
        var c = o.cont, x0 = c.x, rp = L.cortar.rampa, self = this;
        return this.anim(Math.max(200, (rp.x1 + 60 - x0) / (vel || 1) * 1.4), function (t) { c.x = lerp(x0, rp.x1 + 60, t); c.y = rampaY(Math.min(c.x, rp.x1)) - 40 + Math.max(0, c.x - rp.x1) * 2; c.alpha = 1 - Math.max(0, (c.x - rp.x1 + 20) / 80); }, "Quad.easeIn")
            .then(function () { c.alpha = 0; void self; });
    };
    P.salidaCortar = function () {
        var self = this, M = this.M;
        M.ondaM = null; M.ondaO = null; M.verde = 0;
        sonar("fiuuu");
        return Promise.all(this.objs.filter(function (o) { return o.vivo; }).map(function (o) { o.cuelga = false; return self.tw({ targets: o.cont, y: o.cont.y - 90, alpha: 0, duration: 420 }); }));
    };
    P.dibujarCortar = function (dt) {
        var M = this.M, C = L.cortar, b = this.gBase, g = this.gObj, f = this.gFx, t = this.t, self = this;
        b.clear(); g.clear(); f.clear();
        this.decor(dt, []);
        this.pintarMonitor(C.monitor);
        // hilos y balanceo
        this.objs.forEach(function (o) {
            if (!o.vivo || o.modelo) return;
            if (o.cuelga) {
                o.empuje = Math.max(0, (o.empuje || 0) - dt * 0.8);
                var p = colgado(o, t), ex = Math.sin(t * 6) * 18 * (o.empuje || 0);
                o.cont.x = p.x + ex; o.cont.y = p.y; o.cont.angle = p.ang;
                g.lineStyle(3, 0xf8f0fc, 0.95); g.lineBetween(C.cuelga[o.k], C.barraY + 6, o.cont.x, o.cont.y - 46);
                f.fillStyle(0xffffff, 0.12); f.fillCircle(o.cont.x, o.cont.y - 46, 6);
            } else if (o.colgando && o.corte) {
                // el trozo de hilo que queda en la barra
                g.lineStyle(3, 0xf8f0fc, 0.7); g.lineBetween(C.cuelga[o.k], C.barraY + 6, C.cuelga[o.k], o.corte);
            }
        });
        // el filo del trazo
        var tr = M.filo;
        if (tr && tr.length > 1) {
            var a = M.filoA == null ? 1 : M.filoA;
            f.lineStyle(12, 0xb197fc, 0.25 * a); f.strokePoints(tr, false);
            f.lineStyle(4, 0xffffff, a); f.strokePoints(tr, false);
        }
        pintaLampara(g, f, C.lampara.x, C.lampara.y, M, t);
        var hv = this.hover;
        if (hv && hv.vivo && hv.cuelga && !this.ocupado && !this.puntero) {
            // tijeritas que señalan el hilo
            var hy = (C.barraY + hv.cont.y - 46) / 2, hx = C.cuelga[hv.k] + Math.sin(t * 6) * 26;
            f.lineStyle(4, 0xffffff, 0.85); f.lineBetween(hx - 50, hy, hx + 50, hy);
            f.fillStyle(0xffffff, 0.9); f.fillTriangle(hx + 50, hy - 9, hx + 50, hy + 9, hx + 66, hy);
        }
        void self;
    };

    // ================================================================== NIVEL 4: El Lanzador de Granos (apuntar y soltar)

    P.montarLanzador = function () {
        this.M = { lamp: null, ondaM: null, ondaO: null, verde: 0, tiro: null, bola: null, apunta: null };
        this.ponerMota(L.lanzador.mota, 0.42);
    };
    P.ponerLanzador = function (r) {
        var self = this, Lz = L.lanzador, M = this.M;
        M.ondaO = null; M.verde = 0; M.tiro = null; M.bola = null;
        var mod = this.crearObj(r.modelo, Lz.modelo.x, Lz.modelo.y, 0.42); mod.modelo = true; M.modelo = mod;
        M.ondaM = ondaDe(r.modelo);
        var lista = r.opciones.map(function (id, k) { var b = Lz.blancos[k], o = self.crearObj(id, b.x, b.y, Lz.escala); o.blanco = true; o.k = k; return o; });
        return this.entranObjs([mod]).then(function () {
            // una nube de granitos cae sobre el modelo y se le pega
            sonar("pegar"); self.pegarGranos(mod, 18);
            self.chispas(mod.cont.x, mod.cont.y - 80, 14, "grano", GRANOS, { vel: 60, g: 400, vida: 0.5, s: 0.9 });
            return sleep(S.i === 0 ? 600 : 250);
        }).then(function () { return self.entranObjs(lista); });
    };
    /** Granitos que quedan pegados a un objeto (se dibujan sobre él). */
    P.pegarGranos = function (o, n) {
        o.pegados = o.pegados || [];
        for (var i = 0; i < n; i++) { var a = Math.random() * Math.PI * 2, r = Math.random() * 44; o.pegados.push({ x: Math.cos(a) * r, y: Math.sin(a) * r * 0.85, c: GRANOS[i % 4], s: 2.2 + Math.random() * 2 }); }
    };
    var TIRON = function () { return Number(S.act.tironPx) || 70; };
    /** A qué objeto apunta un disparo desde la honda en la dirección (dx, dy). */
    P.blancoDe = function (dx, dy) {
        var h = L.lanzador.honda, n = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / n, uy = dy / n, mejor = null, tMin = 1e9;
        this.objs.forEach(function (o) {
            if (!o.vivo || !o.blanco) return;
            var ox = o.cont.x - h.x, oy = o.cont.y - h.y, tt = ox * ux + oy * uy;
            if (tt <= 0) return;
            var px = ox - ux * tt, py = oy - uy * tt;
            if (Math.sqrt(px * px + py * py) < 68 && tt < tMin) { tMin = tt; mejor = o; }
        });
        return mejor;
    };
    GESTOS.lanzador = {
        bajar: function (x, y, p) {
            var h = L.lanzador.honda;
            if (dist(x, y, h.x, h.y) < 110) { p.tira = true; sonar("agarrar"); return; }
            p.toca = this.objEn(x, y, 70, function (k) { return k.blanco; });
        },
        mover: function (x, y, p) {
            if (!p.tira) return;
            var h = L.lanzador.honda, dx = x - h.x, dy = y - h.y, d = Math.sqrt(dx * dx + dy * dy), max = 140;
            if (d > max) { dx *= max / d; dy *= max / d; d = max; }
            this.M.tiro = { dx: dx, dy: dy, d: d };
            this.M.apunta = d >= TIRON() * 0.5 ? this.blancoDe(-dx, -dy) : null;
            if (p.mov > 8) sonar("carga", Math.min(1, d / max));
        },
        subir: function (x, y, p) {
            var M = this.M;
            if (p.tira) {
                var tr = M.tiro; M.tiro = null; M.apunta = null;
                if (tr && tr.d >= TIRON() && tr.dy > 10) return this.disparar(-tr.dx, -tr.dy, p.demo);
                if (tr && tr.d > 12) sonar("regreso");
                return;
            }
            if (p.toca && p.mov < 14) return this.explorar(p.toca);
        }
    };
    /** La bola de granos sale de la honda; si da en un objeto, ese es el elegido. Si no da en nada, se pierde sin error. */
    P.disparar = function (dx, dy, demo) {
        var self = this, M = this.M, h = L.lanzador.honda, o = this.blancoDe(dx, dy), n = Math.sqrt(dx * dx + dy * dy), ux = dx / n, uy = dy / n;
        this.ocupado = true;
        sonar("fiuuu");
        var fin = o ? { x: o.cont.x, y: o.cont.y } : { x: h.x + ux * 900, y: h.y + uy * 900 };
        M.bola = { x: h.x, y: h.y };
        return this.anim(o ? 420 : 700, function (t) { M.bola.x = lerp(h.x, fin.x, t); M.bola.y = lerp(h.y, fin.y, t); if (Math.random() < 0.5) self.chispas(M.bola.x, M.bola.y, 1, "grano", GRANOS, { vel: 30, g: 100, vida: 0.4, s: 0.7 }); }, "Linear").then(function () {
            M.bola = null;
            if (!o) { self.ocupado = false; return; }
            o.blanco = false;
            M.ondaO = ondaDe(o.id); M.ondaOa = 0;
            sonar("escaneo");
            return self.impacto(o).then(function () { return self.anim(500, function (t) { M.ondaOa = t; }); }).then(function () {
                return self.cerrarJugada(o, demo, function () {
                    self.destello(0xd3f9d8, 0.3);
                    return self.unir(M.modelo, o, 760, 420, demo);
                }, function () {
                    return self.errorAnim(o).then(function () { o.pegados = null; o.blanco = true; });
                });
            });
        });
    };
    /** Los granitos llegan al objeto: se pegan (áspero), resbalan (liso, pulido), se hunden (suave) o rebotan (blando). */
    P.impacto = function (o) {
        var self = this, c = o.cont, x = c.x, y = c.y, g = gVis(o.id);
        if (g === "rasposo") { sonar("pegar"); this.pegarGranos(o, 22); return this.sacudir(c, 280, 3); }
        if (g === "blando") { sonar("pop"); this.chispas(x, y, 16, "grano", GRANOS, { vel: 260, g: 420, vida: 0.8, s: 0.9 }); return this.tw({ targets: c, scaleY: c.scale * 0.8, duration: 120, yoyo: true }).then(function () { c.setScale(o.s); }); }
        if (g === "suave") { sonar("fluff"); this.particulas(o.id, x, y, 8); this.chispas(x, y, 8, "grano", GRANOS, { vel: 40, g: 30, vida: 0.5, s: 0.7 }); return sleep(500); }
        // liso y pulido: los granitos resbalan hacia abajo y caen
        sonar(g === "pulido" ? "tap" : "papel");
        if (g === "pulido") this.barrerBrillo(x, y, 50);
        for (var i = 0; i < 14; i++) this.chispas(x - 40 + i * 6, y - 30 + (i % 3) * 10, 1, "grano", GRANOS, { vel: 20, g: 500, vida: 0.9, s: 0.9, ang: Math.PI / 2, abre: 0.3 });
        return sleep(600).then(function () { void self; });
    };
    P.salidaLanzador = function () {
        var self = this, M = this.M;
        M.ondaM = null; M.ondaO = null; M.verde = 0;
        sonar("deslizar");
        return Promise.all(this.objs.filter(function (o) { return o.vivo; }).map(function (o) { return self.tw({ targets: o.cont, y: o.cont.y - 60, alpha: 0, duration: 400 }); }));
    };
    P.dibujarLanzador = function (dt) {
        var M = this.M, Lz = L.lanzador, b = this.gBase, g = this.gObj, f = this.gFx, t = this.t, self = this, h = Lz.honda;
        b.clear(); g.clear(); f.clear();
        this.decor(dt, []);
        this.pintarMonitor(Lz.monitor);
        // la honda: horquilla con su liga y la bola de granos
        var tr = M.tiro, bx = h.x + (tr ? tr.dx : 0), by = h.y + (tr ? tr.dy : 0);
        g.lineStyle(14, 0x8d6340, 1); g.lineBetween(h.x, h.y + 70, h.x, h.y + 20); g.lineBetween(h.x, h.y + 20, h.x - 46, h.y - 30); g.lineBetween(h.x, h.y + 20, h.x + 46, h.y - 30);
        g.lineStyle(5, 0xe03131, 1); g.lineBetween(h.x - 46, h.y - 30, bx, by); g.lineBetween(h.x + 46, h.y - 30, bx, by);
        if (!M.bola) { g.fillStyle(ARENA, 1); g.fillCircle(bx, by, 18); for (var i = 0; i < 7; i++) { g.fillStyle(GRANOS[i % 4], 1); g.fillCircle(bx - 9 + (i * 7) % 18, by - 8 + (i * 5) % 16, 2.6); } }
        // trayectoria punteada mientras se jala
        if (tr && tr.d > 12) {
            var ok = tr.d >= TIRON(), n = Math.sqrt(tr.dx * tr.dx + tr.dy * tr.dy) || 1, ux = -tr.dx / n, uy = -tr.dy / n, largo = M.apunta ? dist(h.x, h.y, M.apunta.cont.x, M.apunta.cont.y) : 520;
            for (var s = 40; s < largo; s += 26) { f.fillStyle(ok ? 0xffffff : 0xffd43b, ok ? 0.9 : 0.6); f.fillCircle(h.x + ux * s, h.y + uy * s, 5); }
            if (M.apunta) { f.lineStyle(5, ok ? VERDE : DORADO, 0.9); f.strokeCircle(M.apunta.cont.x, M.apunta.cont.y, 66 + Math.sin(t * 10) * 3); }
            f.fillStyle(0x000000, 0.4); f.fillRoundedRect(h.x - 50, h.y + 96, 100, 12, 6);
            f.fillStyle(ok ? VERDE : 0xffd43b, 1); f.fillRoundedRect(h.x - 48, h.y + 98, 96 * Math.min(1, tr.d / TIRON()), 8, 4);
        } else if (!this.ocupado && this.entradaOn) {
            var lat = Math.abs(Math.sin(t * 3)) * 12;
            f.fillStyle(0xffffff, 0.75); f.fillTriangle(h.x - 14, h.y + 40 + lat, h.x + 14, h.y + 40 + lat, h.x, h.y + 62 + lat);
        }
        if (M.bola) { f.fillStyle(ARENA, 1); f.fillCircle(M.bola.x, M.bola.y, 16); f.fillStyle(0xfff3db, 0.6); f.fillCircle(M.bola.x - 5, M.bola.y - 5, 5); }
        // granitos pegados (al modelo y a lo áspero)
        this.objs.forEach(function (o) {
            if (!o.vivo || !o.pegados || o.cont.alpha < 0.1) return;
            var k = o.cont.scale / 0.42;
            o.pegados.forEach(function (q) { g.fillStyle(q.c, o.cont.alpha); g.fillCircle(o.cont.x + q.x * k, o.cont.y + q.y * k, q.s * k); });
        });
        pintaLampara(g, f, Lz.lampara.x, Lz.lampara.y, M, t);
        var hv = this.hover;
        if (hv && hv.vivo && hv.blanco && !this.ocupado && !this.puntero) { f.lineStyle(5, 0xffffff, 0.8); f.strokeCircle(hv.cont.x, hv.cont.y, 62); }
        void self;
    };

    // ================================================================== fondo vivo de cada nivel
    // Capa `gAmb` (detrás del equipo): reacciona al dedo (`A.toque`) y al resultado de cada jugada (`M.lamp`): verde =
    // fiesta y destellos, amarillo/naranja = un parpadeo de ese color. `M.fiesta` (cierres) acelera todo.

    var AMB = {};
    AMB.frotar = function (g, dt, A, exc, col, fz) {
        var t = this.t, M = this.M;
        // aspas del extractor: giran más rápido mientras el niño frota
        A.ang = (A.ang || 0) + dt * (1.2 + exc * 14);
        var cx = 965, cy = 111;
        g.fillStyle(A.fiestaLocal > 0 ? VERDE : 0xdee2e6, 1);
        for (var k = 0; k < 4; k++) { var a = A.ang + k * Math.PI / 2; g.fillTriangle(cx, cy, cx + Math.cos(a - 0.38) * 38, cy + Math.sin(a - 0.38) * 38, cx + Math.cos(a + 0.12) * 40, cy + Math.sin(a + 0.12) * 40); }
        g.fillStyle(0x868e96, 1); g.fillCircle(cx, cy, 9);
        g.lineStyle(2, 0x868e96, 0.8); g.strokeCircle(cx, cy, 30); g.strokeCircle(cx, cy, 42);
        // agujas de los manómetros: tiemblan en reposo, suben al frotar y saltan con cada resultado
        [[952, 300, 0], [952, 386, 1]].forEach(function (m) {
            var v = clamp(0.18 + Math.sin(t * 2.1 + m[2] * 2) * 0.05 + A.toque * 0.5 + (A.golpe || 0) * 0.35 + Math.sin(t * 23 + m[2]) * 0.02 * (1 + exc * 3), 0, 1);
            var an = lerp(Math.PI * 0.75, Math.PI * 2.25, v);
            g.lineStyle(3, 0xe03131, 1); g.lineBetween(m[0], m[1], m[0] + Math.cos(an) * 22, m[1] + Math.sin(an) * 22);
            g.fillStyle(0x343a40, 1); g.fillCircle(m[0], m[1], 4);
            if (col) { g.lineStyle(4, col, 0.7 * fz); g.strokeCircle(m[0], m[1], 37); }
        });
        // foquitos del tablero
        for (var i = 0; i < 3; i++) { var on = Math.sin(t * (2 + exc * 6) + i * 2.1) > 0.2; g.fillStyle(col || [0x69db7c, 0xffd43b, 0x4dabf7][i], on ? 1 : 0.25); g.fillCircle(930 + i * 22, 430, 5); }
        // resplandor del panel con el color del resultado
        if (col) { g.fillStyle(col, 0.14 * fz); g.fillEllipse(641, 360, 640, 300); }
        void M;
    };
    AMB.pinza = function (g, dt, A, exc, col, fz) {
        var t = this.t, self = this;
        // banda de la lijadora: corre lento y se acelera cuando la pinza trabaja o al acertar
        A.cinta = (A.cinta || 0) + dt * (0.12 + exc * 0.9 + (this.ocupado ? 0.5 : 0));
        for (var i = 0; i < 16; i++) {
            var u = frac(A.cinta + i / 16), xa = lerp(980, 1176, u), xb = lerp(1176, 980, u);
            g.fillStyle(0xf0c48a, 0.85); g.fillRect(xa - 3, 323, 6, 6); g.fillRect(xb - 3, 371, 6, 6);
        }
        [975, 1180].forEach(function (rx) {
            for (var k = 0; k < 3; k++) { var a = A.cinta * 14 + k * 2.09; g.lineStyle(3, 0xdee2e6, 1); g.lineBetween(rx, 350, rx + Math.cos(a) * 18, 350 + Math.sin(a) * 18); }
        });
        if (A.fiestaLocal > 0 && Math.random() < 0.35) this.chispas(1180, 330, 2, "grano", GRANOS, { vel: 120, g: 300, vida: 0.6, s: 0.8 });
        // reloj de pared
        var seg = t * (1 + exc * 8), mn = t * 0.08, hr = t * 0.007;
        g.lineStyle(5, 0x343a40, 1); g.lineBetween(355, 305, 355 + Math.cos(hr - 1.57) * 18, 305 + Math.sin(hr - 1.57) * 18);
        g.lineStyle(3, 0x343a40, 1); g.lineBetween(355, 305, 355 + Math.cos(mn - 1.57) * 27, 305 + Math.sin(mn - 1.57) * 27);
        g.lineStyle(2, 0xe03131, 1); g.lineBetween(355, 305, 355 + Math.cos(seg - 1.57) * 30, 305 + Math.sin(seg - 1.57) * 30);
        g.fillStyle(0x343a40, 1); g.fillCircle(355, 305, 4);
        // baliza sobre el riel: gira mientras se sostiene un objeto o trabaja la pinza; toma el color del resultado
        var activa = !!this.puntero || this.ocupado || A.fiestaLocal > 0;
        var bc = col || (activa ? 0xff922b : 0xffc078), bx = 232, by = 186;
        A.giro = (A.giro || 0) + dt * (activa ? 7 : 0.6);
        if (activa || col) {
            [0, Math.PI].forEach(function (o) {
                var a = A.giro + o;
                g.fillStyle(bc, 0.16); g.fillTriangle(bx, by, bx + Math.cos(a - 0.25) * 260, by + Math.sin(a - 0.25) * 260, bx + Math.cos(a + 0.25) * 260, by + Math.sin(a + 0.25) * 260);
            });
        }
        g.fillStyle(bc, activa || col ? 1 : 0.7); g.fillCircle(bx, by, 13);
        g.fillStyle(0xffffff, 0.6); g.fillCircle(bx - 4, by - 5, 4);
        // la mesa se ilumina con el color del resultado
        if (col) { g.fillStyle(col, 0.18 * fz); g.fillEllipse(640, 400, 520, 120); }
        void self;
    };
    AMB.cortar = function (g, dt, A, exc, col, fz) {
        var t = this.t, self = this;
        if (!A.estrellas) { var r = azar(77); A.estrellas = []; for (var i = 0; i < 46; i++) A.estrellas.push({ x: r() * W, y: 20 + r() * 400, s: 1.2 + r() * 1.8, f: r() * 6, v: 1 + r() * 2 }); }
        A.estrellas.forEach(function (s) { var a = 0.25 + 0.6 * (0.5 + 0.5 * Math.sin(t * s.v + s.f)); g.fillStyle(A.fiestaLocal > 0 ? VERDE : 0xffffff, a); g.fillCircle(s.x, s.y, s.s); });
        // halo de la luna que respira
        g.fillStyle(0xfff3bf, 0.08 + 0.05 * Math.sin(t * 1.3)); g.fillCircle(220, 210, 74 + Math.sin(t * 1.3) * 6);
        // luz de la torre
        g.fillStyle(0xff6b6b, Math.sin(t * 3) > 0 ? 1 : 0.2); g.fillCircle(1012, 286, 5);
        // estrellas fugaces: una de vez en cuando y una con cada acierto
        A.tFugaz = (A.tFugaz || 6) - dt;
        if (!A.fugaz && (A.tFugaz <= 0 || A.lanzarFugaz)) { A.fugaz = { x: 500 + Math.random() * 700, y: 40 + Math.random() * 120, t: 0 }; A.tFugaz = 7 + Math.random() * 6; A.lanzarFugaz = false; }
        if (A.fugaz) {
            var fg = A.fugaz; fg.t += dt; var px = fg.x - fg.t * 520, py = fg.y + fg.t * 220;
            for (var k = 0; k < 10; k++) { g.fillStyle(0xffffff, (1 - k / 10) * (1 - fg.t)); g.fillCircle(px + k * 9, py - k * 3.8, 3 - k * 0.25); }
            if (fg.t > 1) A.fugaz = null;
        }
        // viento de arena sobre las dunas: más rápido al cortar
        if (!A.arena) { A.arena = []; for (var j = 0; j < 34; j++) A.arena.push({ x: Math.random() * W, y: 440 + Math.random() * 270, l: 10 + Math.random() * 22, v: 0.6 + Math.random() }); }
        A.arena.forEach(function (s) { s.x += dt * s.v * (50 + exc * 380); if (s.x > W + 30) { s.x = -30; s.y = 440 + Math.random() * 270; } g.lineStyle(2, 0xf0c48a, 0.35); g.lineBetween(s.x, s.y, s.x + s.l, s.y - 1); });
        // farolitos de la barra
        var C = L.cortar;
        for (var f = 0; f < 4; f++) {
            var fx = (C.cuelga[f] + C.cuelga[f + 1]) / 2, br = 0.8 + 0.2 * Math.sin(t * 2.4 + f * 1.3) + exc * 0.2;
            g.fillStyle(col || 0xffd43b, 0.3 * br); g.fillCircle(fx, C.barraY + 36, 26);
            g.fillStyle(col || 0xffd43b, 0.5 * br); g.fillCircle(fx, C.barraY + 35, 14);
            g.fillStyle(col || 0xffe066, Math.min(1, br)); g.fillCircle(fx, C.barraY + 34, 7);
        }
        // reflector que sigue al dedo mientras corta
        if (this.puntero && !this.puntero.demo) { var p = this.puntero; g.fillStyle(0xfff3bf, 0.1); g.fillTriangle(p.x - 16, C.barraY + 12, p.x - 90, p.y + 40, p.x + 90, p.y + 40); }
        if (col) { g.fillStyle(col, 0.12 * fz); g.fillRect(0, 0, W, H); }
        void self;
    };
    AMB.lanzador = function (g, dt, A, exc, col, fz) {
        var t = this.t, M = this.M;
        // focos de la cenefa y del letrero que corren; con un resultado se encienden todos de su color
        A.paso = (A.paso || 0) + dt * (3 + exc * 9);
        var n = Math.floor(A.paso);
        FOCOS.forEach(function (f, i) {
            var on = col ? (Math.floor(t * 8) % 2 === 0 || col === VERDE) : (i + n) % 3 === 0;
            var c = col || (i % 2 ? 0xffd43b : 0xfff3bf);
            if (on) { g.fillStyle(c, 0.25); g.fillCircle(f.x, f.y, 10); }
            g.fillStyle(c, on ? 1 : 0.35); g.fillCircle(f.x, f.y, 5);
        });
        // mientras se apunta, un foco ilumina el blanco
        if (M.apunta && M.apunta.cont) { var o = M.apunta.cont; g.fillStyle(0xfff3bf, 0.22 + 0.08 * Math.sin(t * 10)); g.fillEllipse(o.x, o.y + 8, 170, 150); }
        // globos: uno de vez en cuando y varios con cada acierto
        A.globos = A.globos || [];
        A.tGlobo = (A.tGlobo || 4) - dt;
        if (A.tGlobo <= 0) { A.tGlobo = 6 + Math.random() * 6; A.soltarGlobos = (A.soltarGlobos || 0) + 1; }
        while (A.soltarGlobos > 0) { A.soltarGlobos--; A.globos.push({ x: 140 + Math.random() * 1000, y: H + 40, v: 60 + Math.random() * 50, f: Math.random() * 6, c: CONFETI[Math.floor(Math.random() * CONFETI.length)] }); }
        for (var k = A.globos.length - 1; k >= 0; k--) {
            var b = A.globos[k]; b.y -= b.v * dt * (1 + exc); var bx = b.x + Math.sin(t * 1.5 + b.f) * 14;
            g.lineStyle(1.5, 0x868e96, 0.8); g.lineBetween(bx, b.y + 28, bx + Math.sin(t * 2 + b.f) * 6, b.y + 70);
            g.fillStyle(b.c, 0.9); g.fillEllipse(bx, b.y, 40, 52); g.fillTriangle(bx, b.y + 24, bx - 5, b.y + 31, bx + 5, b.y + 31);
            g.fillStyle(0xffffff, 0.5); g.fillEllipse(bx - 8, b.y - 10, 9, 14);
            if (b.y < -80) A.globos.splice(k, 1);
        }
        if (col) { g.fillStyle(col, 0.1 * fz); g.fillRect(0, 0, W, 470); }
    };
    P.ambiente = function (dt) {
        var g = this.gAmb, M = this.M || {}, A = this.amb || (this.amb = {});
        g.clear();
        var l = M.lamp, col = l && l.t > 0 ? l.col : null, fz = col ? Math.min(1, l.t / 2) : 0;
        if (l && l !== A.lampVista) {
            A.lampVista = l; A.golpe = 1;
            if (l.col === VERDE) { A.fiestaLocal = 2.4; A.lanzarFugaz = true; A.soltarGlobos = (A.soltarGlobos || 0) + 4; }
        }
        A.golpe = Math.max(0, (A.golpe || 0) - dt * 0.8);
        A.fiestaLocal = Math.max(0, (A.fiestaLocal || 0) - dt);
        A.toque = lerp(A.toque || 0, this.puntero ? 1 : 0, Math.min(1, dt * 4));
        var exc = Math.min(1.5, A.toque * 0.7 + (A.fiestaLocal > 0 ? 1 : 0) + ((M.fiesta || 0) ? 1 : 0));
        if (this.mec && AMB[this.mec]) AMB[this.mec].call(this, g, dt, A, exc, col, fz);
    };

    // ================================================================== decorado común y despacho por mecánica

    /** Burbujas que suben por los tubos de pared; `M.fiesta` acelera el fondo. */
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

    var MONTAR = { frotar: "montarFrotar", pinza: "montarPinza", cortar: "montarCortar", lanzador: "montarLanzador" };
    var PONER = { frotar: "ponerFrotar", pinza: "ponerPinza", cortar: "ponerCortar", lanzador: "ponerLanzador" };
    var DIBUJAR = { frotar: "dibujarFrotar", pinza: "dibujarPinza", cortar: "dibujarCortar", lanzador: "dibujarLanzador" };
    var SALIDA = { frotar: "salidaFrotar", pinza: "salidaPinza", cortar: "salidaCortar", lanzador: "salidaLanzador" };

    P.limpiar = function () {
        var self = this;
        this.objs.slice().forEach(function (o) { self.quitarObj(o); });
        this.cosas.forEach(function (c) { try { c.destroy(); } catch (e) { /* ya */ } });
        this.cosas = [];
        this.q = null;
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
        var self = this, act = S.acts[a] || {}, mec = act.mecanica || "frotar";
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
        var mec = (S.acts[a] || {}).mecanica || "frotar";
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
            var c = S.ctxAct, clave = "pednia-textura-abrasiva-" + act.id + "-" + i, anterior = null;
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

    /** Cierre del nivel: las cuatro parejas desfilan por el centro entre confeti y granitos; la lámpara parpadea verde. */
    P.celebrarActividad = function () {
        var self = this, M = this.M;
        this.entradaOn = false; this.estado = "celebrando";
        sonar("fanfarria");
        M.fiesta = 1;
        this.destello(0xffe8cc, 0.35);
        var ims = [];
        (S.parejas[S.a] || []).forEach(function (pr, k) {
            pr.forEach(function (id, j) {
                var x = 280 + k * 240 + (j ? 46 : -46);
                var im = self.cosa(self.img("obj-" + id, x, H + 120, 0.3).setDepth(84));
                ims.push(im);
                setTimeout(function () { if (!escena) return; sonar("rasc"); self.tw({ targets: im, y: 400, duration: 700, ease: "Back.easeOut" }); }, 300 + k * 260 + j * 90);
            });
        });
        var parpadeo = setInterval(function () { if (escena && self.M) self.M.lamp = { col: VERDE, t: 0.3 }; }, 500);
        var lluvia = setInterval(function () { if (escena) self.chispas(Math.random() * W, -20, 3, Math.random() < 0.5 ? "grano" : "confeti", Math.random() < 0.5 ? GRANOS : CONFETI, { vel: 60, g: 120, vida: 3.5, s: 0.6, confeti: true, ang: Math.PI / 2, abre: 1 }); }, 110);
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
        else if (mec === "frotar") pts = [modelo, L.frotar.placaB];
        else if (mec === "pinza") pts = [modelo, L.pinza.hueco];
        else pts = [modelo];
        pts.forEach(function (p, i) { setTimeout(function () { if (escena) { self.onda(p.x, p.y, 0xffe066, 1.5); sonar("chispa"); } }, i * 200); });
        return sleep(380 + pts.length * 200);
    };

    /** Ayuda tras un rato sin jugar: muestra cómo se usa el equipo sin señalar la respuesta. */
    P.ayudaVisual = function () {
        var self = this, M = this.M, mec = this.mec;
        if (mec === "frotar") {
            this.objs.forEach(function (o, i) { if (o.bandeja && o.vivo) setTimeout(function () { if (escena && o.vivo && o.bandeja && !self.ocupado) self.tw({ targets: o.cont, x: o.x0 + 14, duration: 90, yoyo: true, repeat: 2 }); }, i * 150); });
        } else if (mec === "pinza") {
            this.anim(900, function (t) { if (!self.ocupado && !self.puntero) self.M.cable = Math.sin(t * Math.PI) * 0.4; });
        } else if (mec === "cortar") {
            this.objs.forEach(function (o, i) { if (o.cuelga) setTimeout(function () { if (escena) o.empuje = 1; }, i * 140); });
        } else {
            var h = L.lanzador.honda;
            this.onda(h.x, h.y, 0xffe066, 1.3);
            this.anim(800, function (t) { if (!self.puntero && !self.ocupado) self.M.tiro = t < 0.95 ? { dx: 0, dy: Math.sin(t * Math.PI) * 50, d: Math.sin(t * Math.PI) * 50 } : null; });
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
    /** Vaivén horizontal sobre (x, y): `idas` medias vueltas de ±amp. */
    function vaiven(x, y, amp, idas) { var l = [{ x: x, y: y }]; for (var i = 0; i < idas; i++) for (var k = 1; k <= 4; k++) l.push({ x: x + (i % 2 ? amp - 2 * amp * k / 4 : -amp + 2 * amp * k / 4) * (k === 4 ? 1 : 1), y: y + Math.sin(k) * 3 }); return l; }
    function quieto(x, y, n) { var l = []; for (var i = 0; i <= n; i++) l.push({ x: x + (i % 2), y: y }); return l; }
    /** Puntos del gesto que elige el objeto o en cada nivel (lo usan la demo y las pruebas). */
    P.puntosGesto = function (o) {
        var mec = this.mec, x = o.cont.x, y = o.cont.y;
        if (mec === "frotar") return vaiven(x, y, 34, VUELTAS() + 2);
        if (mec === "pinza") return quieto(x, y, 12);
        if (mec === "cortar") { var hy = (L.cortar.barraY + y - 46) / 2; return linea(x - 90, hy, x + 90, hy + 6, 8); }
        var h = L.lanzador.honda, dx = x - h.x, dy = y - h.y, n = Math.sqrt(dx * dx + dy * dy);
        return linea(h.x, h.y, h.x - dx / n * 120, h.y - dy / n * 120, 10);
    };
    P.duracionGesto = function () { var mec = this.mec; return mec === "pinza" ? SOSTENER() + 500 : mec === "frotar" ? 1600 : mec === "cortar" ? 260 : 800; };

    /** Demo con objetos de práctica (cemento, plumero, lima y cuchara): prueba primero los que no son pareja y al final la
     *  lima. Nunca usa objetos de la partida. */
    P.demo = function (mano) {
        var self = this, mec = this.mec, d = (S.cfg.demo || {}), idM = d.modelo || "cemento", idP = d.pareja || "lima";
        var ops = (d.opciones && d.opciones.length ? d.opciones : [idP]).slice();
        var otros = ops.filter(function (id) { return id !== idP; }), o1 = otros[0] || idP, o2 = otros[1] || o1;
        var M = this.M;
        this.demoCancel = false;
        var limpiar = function () { self.objs.filter(function (o) { return o.demo; }).forEach(function (o) { self.quitarObj(o); }); self.ocupado = false; self.puntero = null; if (self.M) { self.M.modelo = null; self.M.lamp = null; self.M.ondaM = null; self.M.ondaO = null; self.M.verde = 0; self.M.tiro = null; self.M.filo = []; self.M.carga = 0; self.M.cargaK = -1; self.M.cable = 0; } };
        var hecho = function () { return sleep(500).then(limpiar, limpiar); };
        var no = function () { return self.demoCancel; };
        var esperarLibre = function () { var w = 0; return (function e() { if (no() || !self.ocupado || w++ > 90) return Promise.resolve(); return sleep(100).then(e); })(); };
        var probar = function (o) { if (no() || !o.vivo) return; return self.gestoDemo(mano, self.puntosGesto(o), self.duracionGesto()).then(function () { return sleep(150); }).then(esperarLibre); };
        var mod, lista, ks = [1, 2, 3];

        if (mec === "frotar") {
            var E = L.frotar;
            mod = this.crearObj(idM, E.placaA.x, E.placaA.y, E.escalaPlaca);
            lista = [o1, o2, idP].map(function (id, k) { var o = self.crearObj(id, E.bandeja[ks[k]], E.bandejaY, E.escala); o.bandeja = true; o.k = ks[k]; return o; });
        } else if (mec === "pinza") {
            var P2 = L.pinza;
            mod = this.crearObj(idM, P2.modelo.x, P2.modelo.y, P2.escalaMesa); mod.yMesa = P2.modelo.y;
            lista = [o1, o2, idP].map(function (id, k) { var o = self.crearObj(id, P2.ped[ks[k]], P2.pedY, P2.escala); o.ped = true; o.k = ks[k]; return o; });
        } else if (mec === "cortar") {
            var C = L.cortar;
            mod = this.crearObj(idM, C.modelo.x, C.modelo.y, C.escala);
            lista = [o1, o2, idP].map(function (id, k) { var o = self.crearObj(id, C.cuelga[ks[k]], C.colgY, C.escala); o.cuelga = true; o.k = ks[k]; o.fase = k; return o; });
        } else {
            var Lz = L.lanzador;
            mod = this.crearObj(idM, Lz.modelo.x, Lz.modelo.y, 0.42); this.pegarGranos(mod, 16);
            lista = [o1, o2, idP].map(function (id, k) { var b = Lz.blancos[ks[k]], o = self.crearObj(id, b.x, b.y, Lz.escala); o.blanco = true; o.k = ks[k]; return o; });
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

    /** El laboratorio celebra: velo cálido, el monitor gigante con las crestas en verde, Granito salta, lluvia de confeti y
     *  granitos. Breve; después vienen las cortinas (script.js). */
    P.cinematica = function () {
        var self = this, M = this.M;
        this.entradaOn = false;
        sonar("fanfarria");
        var capa = this.cosa(this.add.rectangle(W / 2, H / 2, W, H, 0x5c2a0a).setDepth(80).setAlpha(0));
        this.tw({ targets: capa, alpha: 0.82, duration: 600 });
        var g = this.cosa(this.add.graphics().setDepth(82));
        var granito = this.cosa(this.img("mota", W / 2, 640, 0.9).setOrigin(0.5, 0.9).setDepth(86));
        var ins = [];
        for (var i = 0; i < 4; i++) ins.push(this.cosa(this.img("insignia", 340 + i * 200, 470, 0.01).setDepth(85)));
        ins.forEach(function (im, k) { setTimeout(function () { if (escena) { sonar("medalla"); self.tw({ targets: im, scale: 0.6 / kz("insignia"), duration: 500, ease: "Back.easeOut" }); } }, 500 + k * 300); });
        var lluvia = setInterval(function () { if (escena) self.chispas(Math.random() * W, -20, 5, Math.random() < 0.4 ? "grano" : "confeti", Math.random() < 0.4 ? GRANOS : CONFETI, { vel: 80, g: 160, vida: 4.5, s: 0.8, confeti: true, ang: Math.PI / 2, abre: 1, depth: 89 }); }, 110);
        M.fiesta = 1;
        return this.anim(5200, function (p) {
            g.clear();
            var m = { x: 330, y: 90, w: 620, h: 220 };
            g.fillStyle(0x343a40, 1); g.fillRoundedRect(m.x - 14, m.y - 14, m.w + 28, m.h + 28, 22);
            g.fillStyle(0x2b1608, 1); g.fillRoundedRect(m.x, m.y, m.w, m.h, 12);
            [0.35, 0.65].forEach(function (yy, j) {
                var pts = [];
                for (var i = 0; i <= 120; i++) { var u = i / 120; pts.push({ x: m.x + 18 + u * (m.w - 36), y: m.y + m.h * yy - ondaY("crestas", u, self.t * (1.5 + j * 0)) * 34 }); }
                g.lineStyle(9, VERDE, 0.25); g.strokePoints(pts, false); g.lineStyle(4, VERDE, 1); g.strokePoints(pts, false);
            });
            granito.y = 640 - Math.abs(Math.sin(p * Math.PI * 10)) * 40;
            granito.angle = Math.sin(p * Math.PI * 10) * 8;
            ins.forEach(function (im, k) { im.y = 470 - Math.abs(Math.sin(p * Math.PI * 8 + k * 0.8)) * 18; });
            if (Math.random() < 0.04) sonar("crackZizz");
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
            var ph = self.t * 2 + (o.k || 0) * 1.7;
            o.im.angle = Math.sin(ph) * 3 * o.ola * 2;
            o.im.scaleY = o.imS * (1 + Math.sin(ph * 1.3) * 0.035 * o.ola * 2);
        });
        var vel = 1 + ((this.M && this.M.fiesta) || 0) * 3;
        this.motas.forEach(function (m) { m.im.y -= m.v * dt * vel; m.im.x += Math.sin(self.t + m.f) * 0.2; if (m.im.y < 70) { m.im.y = 600; m.im.x = Math.random() * W; } });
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
                        type: Phaser.AUTO, parent: el, backgroundColor: "#3b1d0a", banner: false,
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
                var o = e.objs.filter(function (k) { return k.id === id && !k.modelo && (k.bandeja || k.ped || k.cuelga || k.blanco); })[0];
                if (!o) return;
                var pts = e.puntosGesto(o), ms = e.duracionGesto();
                e.bajar(pts[0].x, pts[0].y, 91, false);
                for (var k = 1; k < pts.length; k++) { e.mover(pts[k].x, pts[k].y, 91); await sleep(ms / pts.length); }
                var u = pts[pts.length - 1];
                await e.subir(u.x, u.y, 91);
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
