/**
 * EscenaLiso — «¡Deslizamiento en el Módulo Liso!» (Phaser 4, mundo fijo de 1280 × 720). Cuatro actividades, cada una
 * con su escenario y su gesto (config.retos[].mecanica):
 *
 *   rampa   ¡Deslizamiento en el Módulo Liso!: arrastrar a la Rampa de Cristal. Lo liso baja a gran velocidad con
 *           reflejos y cae al colector; lo rugoso se frena, vibra («¡Scratch!») y vuelve a la mesa.
 *   guante  El Guante Escáner de Zoe: tocar un objeto (sube al atril, en gris), frotarlo con el dedo (lo liso deja una
 *           cinta de luz continua; lo rugoso, pulsos y saltitos) y tocar el sello Gota o Piedrita.
 *   parque  El Parque del Tobogán y la Pared de Escalar: arrastrar cada pieza a un hueco. Lo liso es un tramo del
 *           tobogán (la canica baja); lo rugoso, un agarre de la pared (Lumi se agarra). Al revés, rebota.
 *   viaje   El Viaje de Lumi hasta la Estrella: en cada tramo, tocar patines o botas; Lumi cruza y la superficie responde.
 *
 * Los 4 objetos (o tramos) se sortean al empezar cada actividad (ReglasLiso.sortear). No decide (ReglasLiso) ni habla
 * (script.js): dibuja, lee el dedo y avisa con eventos (correcto, incorrecto, ayuda, escaneado, frotaPrimero).
 */
(function (global) {
    "use strict";

    var R = global.ReglasLiso;
    var G = global.GraficosLiso;
    var Phaser = global.Phaser;
    var W = 1280, H = 720;
    var FUENTE = "Fredoka, 'Arial Rounded MT Bold', Arial, sans-serif";
    var AZUL = 0x4dabf7, NARANJA = 0xff922b, DORADO = 0xffd43b;
    var CONFETI = [0xff6b6b, 0xffd43b, 0x69db7c, 0x4dabf7, 0xb197fc, 0xf783ac, 0x3bc9db];

    var L = {
        rampa: { A: { x: 330, y: 250 }, B: { x: 1000, y: 548 }, boca: { x: 300, y: 228, r: 150 }, colector: { x: 1110, y: 604 }, mesa: [210, 370, 530, 690], yMesa: 640 },
        guante: { atril: { x: 640, y: 330, r: 170 }, sellos: { liso: { x: 1100, y: 250 }, rugoso: { x: 1100, y: 478 } }, rSello: 80,
            vitrina: { x0: 60, y0: 122, x1: 300, y1: 566 }, repisa: { liso: 300, rugoso: 500 }, xRepisa: [124, 236], mesa: [460, 580, 700, 820], yMesa: 642 },
        parque: { P0: { x: 560, y: 214 }, C: { x: 330, y: 250 }, P2: { x: 172, y: 590 }, pared: { x0: 880, y0: 200, x1: 1040, y1: 632 },
            agarres: [{ x: 936, y: 488 }, { x: 990, y: 334 }], tramosT: [0.33, 0.68], mesa: [360, 500, 640, 780], yMesa: 650,
            casa: { x: 1160, y: 632 }, cojin: { x: 960, y: 672 } },
        viaje: { x0: 150, ancho: 220, y: 492, alto: 74, estrella: { x: 1150, y: 352 }, inicio: { x: 92, y: 470 },
            botones: { patines: { x: 540, y: 662 }, botas: { x: 740, y: 662 } }, rBoton: 52, yIcono: 572 }
    };

    var cb = {};
    var S = { cfg: null, fichas: {}, retos: [], n: 0, reto: {}, juego: {}, previos: [] };
    var juego = null, escena = null, el = null, espera = null;

    // ------------------------------------------------------------------ utilidades

    function emitir(n, d) { if (cb[n]) { try { cb[n](d); } catch (e) { console.error("[Liso] evento " + n, e); } } }
    function sonar(n, a) { var s = global.SonidosCestas; if (s && typeof s[n] === "function") { try { s[n](a); } catch (e) { /* sin audio */ } } }
    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    function lerp(a, b, t) { return a + (b - a) * t; }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function dist(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
    function kz(key) { var c = G.lienzo(key); return c && c.__escala ? c.__escala : 1; }
    function colorNum(hex) { var n = parseInt(String(hex || "#ffffff").replace("#", ""), 16); return isFinite(n) ? n : 0xffffff; }
    function azar(s) { s = (s * 2654435761) >>> 0 || 7; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
    function rgb(n) { return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
    function mezclaNum(a, b, t) { var x = rgb(a), y = rgb(b); return (Math.round(lerp(x[0], y[0], t)) << 16) | (Math.round(lerp(x[1], y[1], t)) << 8) | Math.round(lerp(x[2], y[2], t)); }
    function css(n, a) { var c = rgb(n); return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + (a == null ? 1 : a) + ")"; }
    function lienzo(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
    function redondo(x, X, Y, w, h, r) {
        x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r);
        x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath();
    }
    function degradado(x, x0, y0, x1, y1, paradas) { var g = x.createLinearGradient(x0, y0, x1, y1); paradas.forEach(function (p) { g.addColorStop(p[0], p[1]); }); return g; }
    function bezier(P0, C, P2, t) { var u = 1 - t; return { x: u * u * P0.x + 2 * u * t * C.x + t * t * P2.x, y: u * u * P0.y + 2 * u * t * C.y + t * t * P2.y }; }
    function enTobogan(t) { var p = L.parque; return bezier(p.P0, p.C, p.P2, t); }
    function distSeg(px, py, A, B) {
        var dx = B.x - A.x, dy = B.y - A.y, t = clamp(((px - A.x) * dx + (py - A.y) * dy) / (dx * dx + dy * dy), 0, 1);
        return { d: dist(px, py, A.x + dx * t, A.y + dy * t), t: t };
    }
    function textoReto(clave) { return S.reto[clave] || null; }
    function voz(o) { return o && o.texto ? { texto: o.texto, quien: o.voz === "zeus" ? "zeus" : "zoe" } : null; }

    // ------------------------------------------------------------------ fondos (Canvas 2D, una vez)

    /** Sombra suave en el suelo (elipse difuminada). */
    function sombraSuelo(x, cx, cy, rx, ry, a) {
        a = a == null ? 0.4 : a;
        x.save(); x.translate(cx, cy); x.scale(1, ry / rx);
        var g = x.createRadialGradient(0, 0, 0, 0, 0, rx);
        g.addColorStop(0, "rgba(4,10,35," + a + ")"); g.addColorStop(0.6, "rgba(4,10,35," + a * 0.5 + ")"); g.addColorStop(1, "rgba(4,10,35,0)");
        x.fillStyle = g; x.beginPath(); x.arc(0, 0, rx, 0, Math.PI * 2); x.fill(); x.restore();
    }
    /** Cilindro de pie: cuerpo con luz lateral y tapa elíptica arriba. */
    function cilindro(x, cx, yTop, rx, ry, alto, claro, oscuro, tapa) {
        x.beginPath(); x.moveTo(cx - rx, yTop); x.lineTo(cx - rx, yTop + alto);
        x.ellipse(cx, yTop + alto, rx, ry, 0, Math.PI, 0, true);
        x.lineTo(cx + rx, yTop); x.closePath();
        x.fillStyle = degradado(x, cx - rx, 0, cx + rx, 0, [[0, oscuro], [0.32, claro], [0.5, claro], [1, oscuro]]); x.fill();
        x.beginPath(); x.ellipse(cx, yTop, rx, ry, 0, 0, Math.PI * 2);
        x.fillStyle = tapa || claro; x.fill();
        x.strokeStyle = "rgba(255,255,255,0.55)"; x.lineWidth = 2; x.stroke();
    }
    function poli(x, pts) { x.beginPath(); pts.forEach(function (p, i) { if (i) x.lineTo(p.x, p.y); else x.moveTo(p.x, p.y); }); x.closePath(); }
    /** Oscurece los bordes para que el centro (donde se juega) resalte. */
    function vineta(x) {
        var g = x.createRadialGradient(640, 360, 380, 640, 360, 860);
        g.addColorStop(0, "rgba(3,8,30,0)"); g.addColorStop(1, "rgba(3,8,30,0.5)");
        x.fillStyle = g; x.fillRect(0, 0, 1280, 720);
    }
    /** Tubo con volumen (tuberías y barandas): borde oscuro, cuerpo claro y filo de luz. */
    function tubo(x, pts, ancho, oscuro, claro) {
        x.lineCap = "round"; x.lineJoin = "round";
        [[ancho, oscuro, 0], [ancho * 0.6, claro, ancho * 0.08], [Math.max(1.5, ancho * 0.2), "rgba(255,255,255,0.8)", ancho * 0.18]].forEach(function (c) {
            x.strokeStyle = c[1]; x.lineWidth = c[0]; x.beginPath();
            pts.forEach(function (p, j) { if (j) x.lineTo(p.x, p.y - c[2]); else x.moveTo(p.x, p.y - c[2]); });
            x.stroke();
        });
    }

    /** Laboratorio de texturas: techo con luces, tubería, ventanales hundidos, consolas, suelo brillante y letrero en relieve. */
    function pintarLab(x, tono) {
        var i, j, k, y;
        x.fillStyle = degradado(x, 0, 0, 0, 720, [[0, "#101e44"], [0.55, tono || "#22397a"], [1, "#2b4592"]]);
        x.fillRect(0, 0, 1280, 720);
        // paneles de la pared y moldura a media altura
        for (var px = 0; px <= 1280; px += 160) {
            x.fillStyle = "rgba(0,0,0,0.2)"; x.fillRect(px - 2, 72, 3, 480);
            x.fillStyle = "rgba(255,255,255,0.07)"; x.fillRect(px + 1, 72, 2, 480);
        }
        x.fillStyle = degradado(x, 0, 372, 0, 392, [[0, "rgba(255,255,255,0.18)"], [0.4, "rgba(255,255,255,0.05)"], [1, "rgba(0,0,0,0.28)"]]);
        x.fillRect(0, 372, 1280, 20);
        // techo con franjas de luz
        x.fillStyle = degradado(x, 0, 0, 0, 72, [[0, "#070f2b"], [1, "#16285a"]]); x.fillRect(0, 0, 1280, 72);
        x.fillStyle = "rgba(0,0,0,0.35)"; x.fillRect(0, 72, 1280, 6);
        x.save(); x.shadowColor = "#a5d8ff"; x.shadowBlur = 24;
        [[40, 300], [980, 1240]].forEach(function (f) { redondo(x, f[0], 22, f[1] - f[0], 14, 7); x.fillStyle = "#e7f5ff"; x.fill(); });
        x.restore();
        // tubería con abrazaderas
        tubo(x, [{ x: -10, y: 86 }, { x: 1290, y: 86 }], 14, "#364fc7", "#748ffc");
        for (var b = 80; b < 1280; b += 240) { x.fillStyle = "#1c2f6b"; redondo(x, b - 7, 76, 14, 22, 4); x.fill(); x.fillStyle = "rgba(255,255,255,0.3)"; x.fillRect(b - 5, 78, 3, 18); }
        // ventanales hundidos en la pared, con cielo, parteluz y alféizar
        for (i = 0; i < 4; i++) {
            var X = 120 + i * 290, Y = 96;
            redondo(x, X - 12, Y - 12, 234, 274, 24);
            x.fillStyle = degradado(x, 0, Y - 12, 0, Y + 262, [[0, "#0b1533"], [1, "#3b5bdb"]]); x.fill();
            redondo(x, X - 6, Y - 6, 222, 262, 20);
            x.fillStyle = degradado(x, X, Y, X + 210, Y + 250, [[0, "#14254f"], [1, "#4263eb"]]); x.fill();
            redondo(x, X, Y, 210, 250, 16);
            x.save(); x.clip();
            x.fillStyle = degradado(x, 0, Y, 0, Y + 250, [[0, "#1e3a8a"], [0.6, "#3b82c4"], [1, "#a5d8ff"]]); x.fillRect(X, Y, 210, 250);
            x.fillStyle = "rgba(255,255,255,0.35)";
            [[X + 50, Y + 70, 30], [X + 80, Y + 62, 22], [X + 150, Y + 140, 26], [X + 172, Y + 132, 18]].forEach(function (n) { x.beginPath(); x.arc(n[0], n[1], n[2], 0, 6.3); x.fill(); });
            x.fillStyle = "rgba(43,69,146,0.75)"; x.beginPath(); x.moveTo(X, Y + 250); x.quadraticCurveTo(X + 60, Y + 180, X + 120, Y + 214); x.quadraticCurveTo(X + 170, Y + 186, X + 210, Y + 206); x.lineTo(X + 210, Y + 250); x.fill();
            x.strokeStyle = "rgba(255,255,255,0.16)"; x.lineWidth = 18; x.beginPath(); x.moveTo(X + 30, Y + 260); x.lineTo(X + 150, Y - 10); x.stroke();
            x.lineWidth = 6; x.beginPath(); x.moveTo(X + 84, Y + 260); x.lineTo(X + 200, Y + 10); x.stroke();
            // sombra interior del marco (profundidad)
            x.fillStyle = degradado(x, 0, Y, 0, Y + 22, [[0, "rgba(5,12,40,0.55)"], [1, "rgba(5,12,40,0)"]]); x.fillRect(X, Y, 210, 22);
            x.fillStyle = degradado(x, X, 0, X + 18, 0, [[0, "rgba(5,12,40,0.45)"], [1, "rgba(5,12,40,0)"]]); x.fillRect(X, Y, 18, 250);
            x.restore();
            x.fillStyle = "#2b4592"; x.fillRect(X + 101, Y, 8, 250); x.fillRect(X, Y + 120, 210, 8);
            x.fillStyle = "rgba(255,255,255,0.28)"; x.fillRect(X + 101, Y, 2, 250); x.fillRect(X, Y + 120, 210, 2);
            poli(x, [{ x: X - 18, y: Y + 252 }, { x: X + 228, y: Y + 252 }, { x: X + 240, y: Y + 264 }, { x: X - 30, y: Y + 264 }]);
            x.fillStyle = "#91a7ff"; x.fill();
            x.fillStyle = degradado(x, 0, Y + 264, 0, Y + 276, [[0, "#4c6ef5"], [1, "#1c2f6b"]]); x.fillRect(X - 30, Y + 264, 270, 12);
        }
        // consolas laterales con pantalla (los LED se encienden desde la escena)
        [[0, 64], [1216, 1280]].forEach(function (c, n) {
            var x0 = c[0], w = c[1] - c[0], sx = n ? x0 + 8 : x0 + 6;
            redondo(x, n ? x0 : x0 - 10, 396, w + 10, 172, 10);
            x.fillStyle = degradado(x, x0, 0, x0 + w, 0, n ? [[0, "#33449a"], [1, "#16285a"]] : [[0, "#16285a"], [1, "#33449a"]]); x.fill();
            x.strokeStyle = "rgba(165,216,255,0.4)"; x.lineWidth = 2; x.stroke();
            redondo(x, sx, 410, w - 14, 44, 6); x.fillStyle = "#0b1533"; x.fill();
            x.strokeStyle = "rgba(116,192,252,0.85)"; x.lineWidth = 2; x.beginPath();
            for (var q = 0; q <= w - 22; q += 3) { var yy = 432 + Math.sin(q / 5 + n * 2) * 9; if (q) x.lineTo(sx + 4 + q, yy); else x.moveTo(sx + 4, yy); }
            x.stroke();
            for (var m = 0; m < 4; m++) { x.fillStyle = "#0b1533"; x.beginPath(); x.arc(x0 + w / 2, 478 + m * 22, 7, 0, 6.3); x.fill(); }
        });
        // zócalo y suelo brillante con el reflejo de los ventanales
        x.fillStyle = degradado(x, 0, 548, 0, 572, [[0, "#4263eb"], [1, "#1c2f6b"]]); x.fillRect(0, 548, 1280, 22);
        x.fillStyle = "rgba(255,255,255,0.35)"; x.fillRect(0, 548, 1280, 3);
        x.fillStyle = degradado(x, 0, 570, 0, 720, [[0, "#3654c9"], [0.5, "#263f9a"], [1, "#16285a"]]); x.fillRect(0, 570, 1280, 150);
        for (i = 0; i < 4; i++) {
            var RX = 120 + i * 290, sesgo = (RX + 105 - 640) * 0.25;
            x.fillStyle = degradado(x, 0, 572, 0, 700, [[0, "rgba(165,216,255,0.2)"], [1, "rgba(165,216,255,0)"]]);
            poli(x, [{ x: RX + 20, y: 572 }, { x: RX + 190, y: 572 }, { x: RX + 210 + sesgo, y: 700 }, { x: RX + sesgo, y: 700 }]); x.fill();
        }
        x.strokeStyle = "rgba(255,255,255,0.1)"; x.lineWidth = 2;
        for (k = 1; k < 7; k++) { y = 570 + k * k * 3.2 + k * 8; x.beginPath(); x.moveTo(0, y); x.lineTo(1280, y); x.stroke(); }
        for (j = -14; j <= 14; j++) { x.beginPath(); x.moveTo(640 + j * 64, 570); x.lineTo(640 + j * 170, 720); x.stroke(); }
        // letrero del Módulo Liso, en relieve y con brillo
        redondo(x, 524, 22, 240, 50, 25); x.fillStyle = "#0b2a5c"; x.fill();
        x.save(); x.shadowColor = "#74c0fc"; x.shadowBlur = 26;
        redondo(x, 520, 14, 240, 50, 25);
        x.fillStyle = degradado(x, 0, 14, 0, 64, [[0, "#ffffff"], [0.5, "#d0ebff"], [1, "#74c0fc"]]); x.fill();
        x.restore();
        redondo(x, 520, 14, 240, 50, 25); x.strokeStyle = "#1971c2"; x.lineWidth = 4; x.stroke();
        redondo(x, 544, 19, 192, 9, 4); x.fillStyle = "rgba(255,255,255,0.75)"; x.fill();
        x.font = "bold 26px Fredoka, Arial"; x.textAlign = "center"; x.textBaseline = "middle";
        x.fillStyle = "rgba(11,42,92,0.35)"; x.fillText("MÓDULO LISO", 642, 43);
        x.fillStyle = "#1864ab"; x.fillText("MÓDULO LISO", 640, 40);
    }
    /** Mesa de trabajo en 3D: tablero en perspectiva (y = canto de delante), canto y patas. */
    function pintarMesa(x, x0, x1, y) {
        var ins = 26, fondo = 32, canto = 18;
        sombraSuelo(x, (x0 + x1) / 2, y + canto + 18, (x1 - x0) / 2 + 30, 22, 0.5);
        [x0 + 44, x1 - 44].forEach(function (px) { cilindro(x, px, y + canto - 6, 11, 4, 740 - y, "#b197fc", "#4c2a9e"); });
        poli(x, [{ x: x0 + ins, y: y - fondo }, { x: x1 - ins, y: y - fondo }, { x: x1, y: y }, { x: x0, y: y }]);
        x.fillStyle = degradado(x, 0, y - fondo, 0, y, [[0, "#c5b3fb"], [1, "#f3f0ff"]]); x.fill();
        x.save(); x.clip();
        x.strokeStyle = "rgba(255,255,255,0.6)"; x.lineWidth = 12;
        for (var k = x0 + 60; k < x1; k += 170) { x.beginPath(); x.moveTo(k, y); x.lineTo(k + 40, y - fondo); x.stroke(); }
        x.restore();
        poli(x, [{ x: x0 + ins, y: y - fondo }, { x: x1 - ins, y: y - fondo }, { x: x1, y: y }, { x: x0, y: y }]);
        x.strokeStyle = "rgba(95,61,196,0.7)"; x.lineWidth = 2; x.stroke();
        x.fillStyle = degradado(x, 0, y, 0, y + canto, [[0, "#9775fa"], [1, "#5f3dc4"]]); x.fillRect(x0, y, x1 - x0, canto);
        x.fillStyle = "rgba(255,255,255,0.8)"; x.fillRect(x0, y, x1 - x0, 3);
        x.fillStyle = "rgba(0,0,0,0.3)"; x.fillRect(x0, y + canto - 3, x1 - x0, 3);
    }

    /** La rampa es una losa de cristal: borde de delante (lado -1) y de atrás (lado 1) alrededor de la línea A → B. */
    var RAMPA_FONDO = { x: 22, y: -24 }, RAMPA_GROSOR = 22;
    function rampaPt(t, lado) {
        var r = L.rampa;
        return { x: lerp(r.A.x, r.B.x, t) + RAMPA_FONDO.x * lado, y: lerp(r.A.y, r.B.y, t) + RAMPA_FONDO.y * lado };
    }
    /** Cara de arriba de la rampa entre t0 y t1 (para iluminarla desde la escena). */
    function caraRampa(t0, t1) { return [rampaPt(t0, 1), rampaPt(t1, 1), rampaPt(t1, -1), rampaPt(t0, -1)]; }

    function fondoRampa() {
        var c = lienzo(W, H), x = c.getContext("2d"), r = L.rampa, C = r.colector, t0 = -0.04, t1 = 1.07, i, t, q;
        var ang = Math.atan2(r.B.y - r.A.y, r.B.x - r.A.x), nx = -Math.sin(ang), ny = Math.cos(ang);
        pintarLab(x);
        // sombra de la rampa en el suelo
        for (i = 0; i <= 8; i++) sombraSuelo(x, lerp(r.A.x, r.B.x, i / 8), 598, 80, 14, 0.2);
        // columna de la plataforma de salida
        sombraSuelo(x, 310, 594, 70, 14, 0.45);
        cilindro(x, 310, 270, 24, 8, 320, "#748ffc", "#1c2f6b");
        // soportes: dos patas por soporte (la de atrás más oscura)
        [0.3, 0.62, 0.9].forEach(function (tt) {
            [1, -1].forEach(function (lado) {
                var p = rampaPt(tt, lado * 0.7), pie = 590 - lado * 8;
                sombraSuelo(x, p.x, pie + 2, 26, 7, 0.4);
                cilindro(x, p.x, p.y + RAMPA_GROSOR, 9, 3, pie - p.y - RAMPA_GROSOR, lado > 0 ? "#5c7cfa" : "#91a7ff", lado > 0 ? "#1c2f6b" : "#364fc7");
                x.fillStyle = "#1c2f6b"; x.beginPath(); x.ellipse(p.x, pie, 18, 6, 0, 0, 6.3); x.fill();
            });
        });
        // interior del colector (la rampa desemboca dentro)
        var cx = C.x, top = C.y - 38, rx = 112, ry = 30, alto = 82;
        sombraSuelo(x, cx, top + alto + 14, rx + 26, 22, 0.5);
        x.beginPath(); x.ellipse(cx, top, rx, ry, 0, 0, 6.3);
        x.fillStyle = degradado(x, 0, top - ry, 0, top + ry, [[0, "#0b1c3d"], [1, "#1c4f8f"]]); x.fill();
        // baranda de atrás
        var borde = function (lado, alto) { var pts = []; for (var k = 0; k <= 30; k++) { var p = rampaPt(lerp(0.02, 0.99, k / 30), lado); pts.push({ x: p.x, y: p.y - alto }); } return pts; };
        var postes = function (lado) {
            for (var tt = 0.04; tt <= 0.99; tt += 0.095) {
                var p = rampaPt(tt, lado);
                x.lineCap = "round"; x.strokeStyle = "#364fc7"; x.lineWidth = 5; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x, p.y - 20); x.stroke();
                x.strokeStyle = "rgba(255,255,255,0.6)"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(p.x - 1, p.y - 2); x.lineTo(p.x - 1, p.y - 18); x.stroke();
            }
        };
        postes(1); tubo(x, borde(1, 20), 8, "#364fc7", "#91a7ff");
        // canto de la losa (grosor del cristal)
        var f0 = rampaPt(t0, -1), f1 = rampaPt(t1, -1), m = rampaPt(0.5, -1), kk = RAMPA_GROSOR * ny;
        poli(x, [f0, f1, { x: f1.x, y: f1.y + RAMPA_GROSOR }, { x: f0.x, y: f0.y + RAMPA_GROSOR }]);
        x.fillStyle = degradado(x, m.x, m.y, m.x + nx * kk, m.y + ny * kk, [[0, "rgba(116,192,252,0.97)"], [0.5, "rgba(51,154,240,0.95)"], [1, "rgba(24,100,171,0.97)"]]); x.fill();
        x.strokeStyle = "rgba(11,42,92,0.6)"; x.lineWidth = 2; x.stroke();
        x.strokeStyle = "rgba(165,216,255,0.7)"; x.lineWidth = 2; x.beginPath(); x.moveTo(f0.x, f0.y + 12); x.lineTo(f1.x, f1.y + 12); x.stroke();
        // cara de arriba: cristal con reflejos en diagonal y carriles de luz
        var b0 = rampaPt(t0, 1), b1 = rampaPt(t1, 1), mb = rampaPt(0.5, 1), dd = (f0.x - b0.x) * nx + (f0.y - b0.y) * ny;
        var cara = function () { poli(x, [b0, b1, f1, f0]); };
        cara();
        x.fillStyle = degradado(x, mb.x, mb.y, mb.x + nx * dd, mb.y + ny * dd, [[0, "rgba(190,226,255,0.95)"], [0.45, "rgba(240,249,255,0.98)"], [1, "rgba(165,216,255,0.95)"]]); x.fill();
        x.save(); cara(); x.clip();
        for (i = 0; i < 8; i++) {
            t = 0.04 + i * 0.13; q = rampaPt(t, -1);
            x.strokeStyle = "rgba(255,255,255,0.85)"; x.lineWidth = 12; x.beginPath(); x.moveTo(q.x - 6, q.y + 4); x.lineTo(q.x + 60, q.y - 72); x.stroke();
            x.lineWidth = 4; x.beginPath(); x.moveTo(q.x + 18, q.y + 4); x.lineTo(q.x + 84, q.y - 72); x.stroke();
        }
        [-0.4, 0.4].forEach(function (l) { var a0 = rampaPt(t0, l), a1 = rampaPt(t1, l); x.strokeStyle = "rgba(77,171,247,0.55)"; x.lineWidth = 2; x.beginPath(); x.moveTo(a0.x, a0.y); x.lineTo(a1.x, a1.y); x.stroke(); });
        x.restore();
        cara(); x.strokeStyle = "rgba(255,255,255,0.95)"; x.lineWidth = 2.5; x.stroke();
        x.strokeStyle = "#ffffff"; x.lineWidth = 3; x.beginPath(); x.moveTo(f0.x, f0.y + 1); x.lineTo(f1.x, f1.y + 1); x.stroke();
        // baranda de delante
        postes(-1); tubo(x, borde(-1, 20), 9, "#364fc7", "#a5d8ff");
        // plataforma de salida: disco de cristal sobre la columna
        var tapa = x.createRadialGradient(282, 226, 8, 310, 242, 104);
        tapa.addColorStop(0, "#ffffff"); tapa.addColorStop(0.5, "#d0ebff"); tapa.addColorStop(1, "#4dabf7");
        cilindro(x, 310, 242, 100, 42, 26, "rgba(116,192,252,0.97)", "rgba(28,63,150,0.97)", tapa);
        x.strokeStyle = "rgba(25,113,194,0.55)"; x.lineWidth = 3; x.beginPath(); x.ellipse(310, 242, 76, 31, 0, 0, 6.3); x.stroke();
        x.strokeStyle = "rgba(255,255,255,0.8)"; x.lineWidth = 2; x.beginPath(); x.ellipse(310, 240, 76, 31, 0, Math.PI * 1.05, Math.PI * 1.7); x.stroke();
        // flechitas hacia la rampa
        x.fillStyle = "rgba(25,113,194,0.55)";
        [0, 1, 2].forEach(function (n) { var ax = 300 + n * 22, ay = 236 + n * 9; poli(x, [{ x: ax, y: ay - 8 }, { x: ax + 14, y: ay + 4 }, { x: ax, y: ay + 12 }, { x: ax + 5, y: ay + 3 }]); x.fill(); });
        // pared de delante del colector (cristal) y su borde
        x.beginPath(); x.moveTo(cx - rx, top); x.lineTo(cx - rx, top + alto);
        x.ellipse(cx, top + alto, rx, ry, 0, Math.PI, 0, true); x.lineTo(cx + rx, top);
        x.ellipse(cx, top, rx, ry, 0, 0, Math.PI, false); x.closePath();
        x.fillStyle = degradado(x, cx - rx, 0, cx + rx, 0, [[0, "rgba(24,100,171,0.9)"], [0.28, "rgba(165,216,255,0.82)"], [0.5, "rgba(116,192,252,0.78)"], [1, "rgba(20,80,150,0.92)"]]); x.fill();
        x.fillStyle = "rgba(255,255,255,0.35)"; x.fillRect(cx - rx * 0.62, top + ry + 6, 9, alto - 12); x.fillRect(cx - rx * 0.5, top + ry + 10, 4, alto - 20);
        x.strokeStyle = "#0b2a5c"; x.lineWidth = 3; x.beginPath(); x.ellipse(cx, top + alto, rx, ry, 0, 0, Math.PI); x.stroke();
        x.strokeStyle = "rgba(255,255,255,0.95)"; x.lineWidth = 4; x.beginPath(); x.ellipse(cx, top, rx, ry, 0, 0, 6.3); x.stroke();
        x.font = "bold 20px Fredoka, Arial"; x.textAlign = "center"; x.textBaseline = "middle";
        x.lineWidth = 5; x.strokeStyle = "#0b2a5c"; x.strokeText("LISOS", cx, top + alto + 14);
        x.fillStyle = "#e7f5ff"; x.fillText("LISOS", cx, top + alto + 14);
        pintarMesa(x, 110, 790, 672);
        vineta(x);
        return c;
    }

    function fondoGuante() {
        var c = lienzo(W, H), x = c.getContext("2d"), g = L.guante, v = g.vitrina, a = g.atril, i;
        pintarLab(x, "#3b2a7a");
        // lámpara colgante y su cono de luz
        x.fillStyle = degradado(x, 0, 112, 0, 560, [[0, "rgba(255,249,219,0.3)"], [1, "rgba(255,249,219,0)"]]);
        poli(x, [{ x: 588, y: 112 }, { x: 692, y: 112 }, { x: 880, y: 560 }, { x: 400, y: 560 }]); x.fill();
        x.strokeStyle = "#343a40"; x.lineWidth = 3; x.beginPath(); x.moveTo(600, 64); x.lineTo(640, 80); x.lineTo(680, 64); x.stroke();
        poli(x, [{ x: 620, y: 82 }, { x: 660, y: 82 }, { x: 698, y: 112 }, { x: 582, y: 112 }]);
        x.fillStyle = degradado(x, 582, 0, 698, 0, [[0, "#a35b00"], [0.3, "#ffe066"], [0.55, "#fcc419"], [1, "#7a4300"]]); x.fill();
        x.fillStyle = "#495057"; redondo(x, 630, 76, 20, 8, 3); x.fill();
        x.save(); x.shadowColor = "#ffe066"; x.shadowBlur = 30; x.fillStyle = "#fff9db"; x.beginPath(); x.ellipse(640, 112, 58, 10, 0, 0, 6.3); x.fill(); x.restore();
        // panel de los sellos (vidrio oscuro con canto y techo)
        sombraSuelo(x, 1110, 632, 140, 16, 0.45);
        poli(x, [{ x: 1210, y: 150 }, { x: 1230, y: 134 }, { x: 1230, y: 614 }, { x: 1210, y: 630 }]); x.fillStyle = "#1c1446"; x.fill();
        poli(x, [{ x: 1000, y: 150 }, { x: 1210, y: 150 }, { x: 1230, y: 134 }, { x: 1020, y: 134 }]); x.fillStyle = "#7048e8"; x.fill();
        redondo(x, 992, 150, 218, 480, 14);
        x.fillStyle = degradado(x, 0, 150, 0, 630, [[0, "rgba(54,36,120,0.95)"], [1, "rgba(28,20,70,0.97)"]]); x.fill();
        x.strokeStyle = "rgba(229,219,255,0.6)"; x.lineWidth = 3; x.stroke();
        ["liso", "rugoso"].forEach(function (k) {
            var s = g.sellos[k], cl = k === "liso" ? ["#74c0fc", "#1864ab", "rgba(116,192,252,0.35)"] : ["#ffa94d", "#a63e00", "rgba(255,169,77,0.32)"];
            var hl = x.createRadialGradient(s.x, s.y, 20, s.x, s.y, 110); hl.addColorStop(0, cl[2]); hl.addColorStop(1, "rgba(0,0,0,0)");
            x.fillStyle = hl; x.fillRect(s.x - 110, s.y - 110, 220, 220);
            cilindro(x, s.x, s.y + 70, 70, 12, 12, cl[0], cl[1]);
        });
        // vitrina: mueble con lado, techo, repisas iluminadas y vidrio
        var dx = 20, dy = -16;
        sombraSuelo(x, (v.x0 + v.x1) / 2 + 10, v.y1 + 22, 150, 18, 0.5);
        poli(x, [{ x: v.x1 - 2, y: v.y0 + 10 }, { x: v.x1 + dx, y: v.y0 + 10 + dy }, { x: v.x1 + dx, y: v.y1 + 14 + dy }, { x: v.x1 - 2, y: v.y1 + 14 }]);
        x.fillStyle = degradado(x, v.x1, 0, v.x1 + dx, 0, [[0, "#1c2f6b"], [1, "#0b1533"]]); x.fill();
        poli(x, [{ x: v.x0 + 12, y: v.y0 }, { x: v.x1 - 6, y: v.y0 }, { x: v.x1 + dx, y: v.y0 + dy }, { x: v.x0 + 12 + dx, y: v.y0 + dy }]);
        x.fillStyle = "#4c6ef5"; x.fill();
        redondo(x, v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0, 20);
        x.fillStyle = degradado(x, 0, v.y0, 0, v.y1, [[0, "#1c2f6b"], [1, "#0b1533"]]); x.fill();
        x.fillStyle = "rgba(165,216,255,0.07)"; redondo(x, v.x0 + 22, v.y0 + 18, v.x1 - v.x0 - 44, v.y1 - v.y0 - 36, 12); x.fill();
        redondo(x, v.x0 - 6, v.y1 - 4, v.x1 - v.x0 + 12, 22, 8);
        x.fillStyle = degradado(x, 0, v.y1 - 4, 0, v.y1 + 18, [[0, "#4263eb"], [1, "#1c2f6b"]]); x.fill();
        [["liso", "#a5d8ff", "#1971c2", "#e7f5ff", v.y0 + 12], ["rugoso", "#ffc078", "#d9480f", "#ffe8cc", g.repisa.liso + 60]].forEach(function (p) {
            var y = g.repisa[p[0]], yl = p[4];
            x.fillStyle = degradado(x, 0, yl, 0, y, [[0, css(colorNum(p[1]), 0.22)], [1, css(colorNum(p[1]), 0.02)]]);
            x.fillRect(v.x0 + 14, yl, v.x1 - v.x0 - 28, y - yl);
            x.save(); x.shadowColor = p[1]; x.shadowBlur = 16; x.fillStyle = p[3]; redondo(x, v.x0 + 24, yl, v.x1 - v.x0 - 48, 6, 3); x.fill(); x.restore();
            poli(x, [{ x: v.x0 + 10, y: y }, { x: v.x1 - 10, y: y }, { x: v.x1 - 24, y: y - 12 }, { x: v.x0 + 24, y: y - 12 }]);
            x.fillStyle = p[1]; x.fill();
            redondo(x, v.x0 + 10, y, v.x1 - v.x0 - 20, 18, 6);
            x.fillStyle = degradado(x, 0, y, 0, y + 18, [[0, p[1]], [1, p[2]]]); x.fill();
            x.strokeStyle = p[2]; x.lineWidth = 2; x.stroke();
            x.fillStyle = "rgba(255,255,255,0.7)"; x.fillRect(v.x0 + 16, y + 2, v.x1 - v.x0 - 32, 2);
        });
        redondo(x, v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0, 20);
        x.save(); x.clip();
        x.strokeStyle = "rgba(255,255,255,0.09)"; x.lineWidth = 36; x.beginPath(); x.moveTo(v.x0 + 10, v.y1); x.lineTo(v.x1 - 30, v.y0); x.stroke();
        x.lineWidth = 10; x.beginPath(); x.moveTo(v.x0 + 90, v.y1); x.lineTo(v.x1 + 40, v.y0 + 60); x.stroke();
        x.restore();
        redondo(x, v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0, 20); x.strokeStyle = "#a5d8ff"; x.lineWidth = 6; x.stroke();
        redondo(x, v.x0 + 5, v.y0 + 5, v.x1 - v.x0 - 10, v.y1 - v.y0 - 10, 16); x.strokeStyle = "rgba(255,255,255,0.35)"; x.lineWidth = 2; x.stroke();
        x.font = "bold 18px Fredoka, Arial"; x.textAlign = "center"; x.textBaseline = "alphabetic";
        x.fillStyle = "#e7f5ff"; x.fillText("LISOS", (v.x0 + v.x1) / 2, g.repisa.liso + 44);
        x.fillStyle = "#ffe8cc"; x.fillText("RUGOSOS", (v.x0 + v.x1) / 2, g.repisa.rugoso + 44);
        // atril: pedestal con haz de luz que sostiene el disco de escaneo
        sombraSuelo(x, a.x, 590, 170, 24, 0.45);
        cilindro(x, a.x, 548, 124, 26, 40, "#9775fa", "#3b1d8f", degradado(x, 0, 522, 0, 574, [[0, "#d0bfff"], [1, "#7048e8"]]));
        cilindro(x, a.x, 512, 66, 15, 36, "#b197fc", "#4c2a9e", "#e5dbff");
        x.fillStyle = degradado(x, 0, 400, 0, 512, [[0, "rgba(177,151,252,0)"], [1, "rgba(229,219,255,0.55)"]]);
        poli(x, [{ x: a.x - 150, y: 400 }, { x: a.x + 150, y: 400 }, { x: a.x + 60, y: 512 }, { x: a.x - 60, y: 512 }]); x.fill();
        x.save(); x.shadowColor = "#b197fc"; x.shadowBlur = 42;
        var gr = x.createRadialGradient(a.x - 55, a.y - 65, 10, a.x, a.y, a.r);
        gr.addColorStop(0, "rgba(255,255,255,0.98)"); gr.addColorStop(0.45, "rgba(229,219,255,0.92)"); gr.addColorStop(0.85, "rgba(151,117,250,0.75)"); gr.addColorStop(1, "rgba(95,61,196,0.8)");
        x.fillStyle = gr; x.beginPath(); x.arc(a.x, a.y, a.r, 0, 6.3); x.fill(); x.restore();
        x.save(); x.beginPath(); x.arc(a.x, a.y, a.r - 6, 0, 6.3); x.clip();
        x.strokeStyle = "rgba(112,72,232,0.16)"; x.lineWidth = 1.5;
        for (i = -168; i <= 168; i += 24) { x.beginPath(); x.moveTo(a.x + i, a.y - a.r); x.lineTo(a.x + i, a.y + a.r); x.stroke(); x.beginPath(); x.moveTo(a.x - a.r, a.y + i); x.lineTo(a.x + a.r, a.y + i); x.stroke(); }
        x.restore();
        x.strokeStyle = "#5f3dc4"; x.lineWidth = 10; x.beginPath(); x.arc(a.x, a.y, a.r, 0, 6.3); x.stroke();
        x.strokeStyle = degradado(x, 0, a.y - a.r, 0, a.y + a.r, [[0, "#ffffff"], [1, "#9775fa"]]); x.lineWidth = 4; x.beginPath(); x.arc(a.x, a.y, a.r - 3, 0, 6.3); x.stroke();
        x.strokeStyle = "rgba(255,255,255,0.55)"; x.lineWidth = 3; x.setLineDash([16, 12]); x.beginPath(); x.arc(a.x, a.y, a.r - 22, 0, 6.3); x.stroke(); x.setLineDash([]);
        pintarMesa(x, 380, 900, 674);
        vineta(x);
        return c;
    }

    /** Nube esponjosa (también se usa como textura que flota en el parque). */
    function pintarNube(x, cx, cy, s, a) {
        x.fillStyle = "rgba(150,180,225," + a * 0.45 + ")"; x.beginPath(); x.ellipse(cx + 4 * s, cy + 22 * s, 72 * s, 12 * s, 0, 0, 6.3); x.fill();
        [[-40, 8, 26], [-12, -6, 34], [24, 0, 30], [50, 10, 20], [0, 14, 30]].forEach(function (b) {
            var bx = cx + b[0] * s, by = cy + b[1] * s, br = b[2] * s;
            var g = x.createRadialGradient(bx - br * 0.3, by - br * 0.4, br * 0.1, bx, by, br);
            g.addColorStop(0, "rgba(255,255,255," + a + ")"); g.addColorStop(1, "rgba(220,235,255," + a + ")");
            x.fillStyle = g; x.beginPath(); x.arc(bx, by, br, 0, 6.3); x.fill();
        });
    }
    function lienzoNube() { var c = lienzo(240, 110), x = c.getContext("2d"); pintarNube(x, 116, 52, 1.25, 0.95); return c; }
    function arbol(x, ax, ay, s) {
        sombraSuelo(x, ax + 14 * s, ay + 4, 70 * s, 13 * s, 0.35);
        x.fillStyle = degradado(x, ax - 10 * s, 0, ax + 10 * s, 0, [[0, "#4a2c10"], [0.4, "#a0522d"], [1, "#3b2208"]]);
        x.fillRect(ax - 9 * s, ay - 112 * s, 18 * s, 114 * s);
        [[-36, -122, 46], [32, -130, 42], [0, -172, 54], [-6, -120, 38]].forEach(function (b) {
            var bx = ax + b[0] * s, by = ay + b[1] * s, br = b[2] * s;
            var gg = x.createRadialGradient(bx - br * 0.35, by - br * 0.4, br * 0.1, bx, by, br);
            gg.addColorStop(0, "#b2f2bb"); gg.addColorStop(0.55, "#40c057"); gg.addColorStop(1, "#2b8a3e");
            x.fillStyle = gg; x.beginPath(); x.arc(bx, by, br, 0, 6.3); x.fill();
        });
    }
    function farol(x, fx) {
        sombraSuelo(x, fx, 578, 24, 6, 0.4);
        x.fillStyle = degradado(x, fx - 5, 0, fx + 5, 0, [[0, "#212529"], [0.4, "#adb5bd"], [1, "#212529"]]); x.fillRect(fx - 5, 388, 10, 190);
        x.fillStyle = "#343a40"; redondo(x, fx - 12, 566, 24, 12, 4); x.fill();
        poli(x, [{ x: fx - 8, y: 340 }, { x: fx + 8, y: 340 }, { x: fx + 22, y: 352 }, { x: fx - 22, y: 352 }]); x.fillStyle = "#343a40"; x.fill();
        redondo(x, fx - 16, 352, 32, 34, 6);
        x.fillStyle = degradado(x, fx - 16, 0, fx + 16, 0, [[0, "rgba(255,243,191,0.55)"], [0.4, "rgba(255,249,219,0.9)"], [1, "rgba(255,212,59,0.5)"]]); x.fill();
        x.strokeStyle = "#343a40"; x.lineWidth = 3; x.stroke();
        x.fillStyle = "#495057"; x.fillRect(fx - 18, 384, 36, 6);
        x.beginPath(); x.arc(fx, 336, 5, 0, 6.3); x.fillStyle = "#343a40"; x.fill();
    }

    function fondoParque() {
        var c = lienzo(W, H), x = c.getContext("2d"), p = L.parque, pa = p.pared, r = azar(5), i, k;
        // cielo dentro de la cúpula del laboratorio, con sol
        x.fillStyle = degradado(x, 0, 0, 0, 540, [[0, "#3d8fe0"], [0.6, "#a5d8ff"], [1, "#e7f5ff"]]); x.fillRect(0, 0, 1280, 720);
        var sg = x.createRadialGradient(1180, 96, 40, 1180, 96, 200); sg.addColorStop(0, "rgba(255,236,153,0.55)"); sg.addColorStop(1, "rgba(255,236,153,0)");
        x.fillStyle = sg; x.fillRect(960, 0, 320, 320);
        x.save(); x.shadowColor = "#ffe066"; x.shadowBlur = 50; x.fillStyle = "#fff3bf"; x.beginPath(); x.arc(1180, 96, 44, 0, 6.3); x.fill(); x.restore();
        pintarNube(x, 250, 150, 0.9, 0.7); pintarNube(x, 720, 120, 0.7, 0.6);
        // cúpula de vidrio: nervios y arcos
        x.strokeStyle = "rgba(255,255,255,0.4)"; x.lineWidth = 4;
        for (k = -3; k <= 3; k++) { x.beginPath(); x.moveTo(640 + k * 40, -10); x.quadraticCurveTo(640 + k * 190, 150, 640 + k * 300, 560); x.stroke(); }
        x.lineWidth = 3; x.strokeStyle = "rgba(255,255,255,0.3)";
        x.beginPath(); x.ellipse(640, 620, 900, 520, 0, Math.PI, 2 * Math.PI); x.stroke();
        x.beginPath(); x.ellipse(640, 620, 760, 330, 0, Math.PI, 2 * Math.PI); x.stroke();
        // colinas lejanas y cercanas
        x.fillStyle = "rgba(105,219,124,0.75)"; x.beginPath(); x.moveTo(0, 580);
        for (k = 0; k <= 1280; k += 20) x.lineTo(k, 470 - Math.sin(k / 210 + 1) * 46 - Math.sin(k / 90) * 10);
        x.lineTo(1280, 580); x.fill();
        x.fillStyle = degradado(x, 0, 490, 0, 580, [[0, "#51cf66"], [1, "#2f9e44"]]); x.beginPath(); x.moveTo(0, 590);
        for (k = 0; k <= 1280; k += 20) x.lineTo(k, 528 - Math.sin(k / 160 + 3) * 26);
        x.lineTo(1280, 590); x.fill();
        arbol(x, 700, 572, 1); arbol(x, 1150, 570, 0.9);
        // césped cortado en franjas, hierba y florecitas
        x.fillStyle = degradado(x, 0, 566, 0, 720, [[0, "#51cf66"], [0.4, "#37b24d"], [1, "#1b5e20"]]); x.fillRect(0, 566, 1280, 154);
        for (k = -12; k <= 12; k += 2) { poli(x, [{ x: 640 + k * 70, y: 566 }, { x: 640 + (k + 1) * 70, y: 566 }, { x: 640 + (k + 1) * 190, y: 720 }, { x: 640 + k * 190, y: 720 }]); x.fillStyle = "rgba(255,255,255,0.07)"; x.fill(); }
        x.fillStyle = "rgba(255,255,255,0.3)"; x.fillRect(0, 566, 1280, 3);
        x.strokeStyle = "rgba(140,233,154,0.6)"; x.lineWidth = 2.5;
        for (i = 0; i < 180; i++) { var gx = r() * 1280, gy = 576 + r() * 144; x.beginPath(); x.moveTo(gx, gy); x.lineTo(gx + (r() - 0.5) * 8, gy - 7 - r() * 10); x.stroke(); }
        for (i = 0; i < 26; i++) {
            var fx = r() * 1280, fy = 590 + r() * 120, col = ["#ffffff", "#ffd43b", "#f783ac", "#b197fc"][i % 4];
            x.fillStyle = col; [[-3, 0], [3, 0], [0, -3], [0, 3]].forEach(function (d) { x.beginPath(); x.arc(fx + d[0], fy + d[1], 2.6, 0, 6.3); x.fill(); });
            x.fillStyle = "#fab005"; x.beginPath(); x.arc(fx, fy, 1.8, 0, 6.3); x.fill();
        }
        // arbustos
        [[420, 574, 1], [610, 578, 0.8], [1090, 574, 0.9]].forEach(function (b) {
            sombraSuelo(x, b[0], b[1] + 2, 50 * b[2], 9, 0.3);
            [[-22, -6, 20], [0, -16, 24], [22, -6, 20]].forEach(function (q) {
                var bx = b[0] + q[0] * b[2], by = b[1] + q[1] * b[2], br = q[2] * b[2];
                var gg = x.createRadialGradient(bx - br * 0.3, by - br * 0.4, 2, bx, by, br); gg.addColorStop(0, "#8ce99a"); gg.addColorStop(1, "#2b8a3e");
                x.fillStyle = gg; x.beginPath(); x.arc(bx, by, br, 0, 6.3); x.fill();
            });
        });
        [70, 470, 820, 1240].forEach(function (fx2) { farol(x, fx2); });
        // pared de escalar con canto lateral y relieve de piedra
        var dx = 26, dy = -20;
        sombraSuelo(x, (pa.x0 + pa.x1) / 2 + 24, pa.y1 + 4, 130, 18, 0.5);
        poli(x, [{ x: pa.x1 - 2, y: pa.y0 + 4 }, { x: pa.x1 + dx, y: pa.y0 + dy }, { x: pa.x1 + dx, y: pa.y1 + dy }, { x: pa.x1 - 2, y: pa.y1 }]);
        x.fillStyle = degradado(x, pa.x1, 0, pa.x1 + dx, 0, [[0, "#a63e00"], [1, "#5c2200"]]); x.fill();
        redondo(x, pa.x0, pa.y0, pa.x1 - pa.x0, pa.y1 - pa.y0, 10);
        x.fillStyle = degradado(x, pa.x0, 0, pa.x1, 0, [[0, "#d9480f"], [0.45, "#fd7e14"], [1, "#e8590c"]]); x.fill();
        x.save(); x.clip();
        x.strokeStyle = "rgba(92,40,0,0.35)"; x.lineWidth = 2;
        for (k = pa.y0 + 108; k < pa.y1; k += 108) { x.beginPath(); x.moveTo(pa.x0, k); x.lineTo(pa.x1, k); x.stroke(); }
        x.beginPath(); x.moveTo((pa.x0 + pa.x1) / 2, pa.y0); x.lineTo((pa.x0 + pa.x1) / 2, pa.y1); x.stroke();
        for (i = 0; i < 70; i++) {
            var bx = pa.x0 + 10 + r() * (pa.x1 - pa.x0 - 20), by = pa.y0 + 70 + r() * (pa.y1 - pa.y0 - 80), br = 3 + r() * 6;
            x.fillStyle = "rgba(92,34,0,0.35)"; x.beginPath(); x.arc(bx + 1.5, by + 2, br, 0, 6.3); x.fill();
            var bg = x.createRadialGradient(bx - br * 0.4, by - br * 0.4, 0.5, bx, by, br); bg.addColorStop(0, "#ffd8a8"); bg.addColorStop(1, "#c2410c");
            x.fillStyle = bg; x.beginPath(); x.arc(bx, by, br, 0, 6.3); x.fill();
        }
        x.fillStyle = degradado(x, pa.x0, 0, pa.x0 + 26, 0, [[0, "rgba(255,255,255,0.25)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(pa.x0, pa.y0, 26, pa.y1 - pa.y0);
        x.restore();
        redondo(x, pa.x0, pa.y0, pa.x1 - pa.x0, pa.y1 - pa.y0, 10); x.strokeStyle = "#a63e00"; x.lineWidth = 5; x.stroke();
        x.font = "bold 18px Fredoka, Arial"; x.textAlign = "center"; x.textBaseline = "alphabetic"; x.lineWidth = 4; x.strokeStyle = "#7a2e00";
        x.strokeText("PARED DE", (pa.x0 + pa.x1) / 2, pa.y0 + 30); x.strokeText("ESCALAR", (pa.x0 + pa.x1) / 2, pa.y0 + 52);
        x.fillStyle = "#fff4e6"; x.fillText("PARED DE", (pa.x0 + pa.x1) / 2, pa.y0 + 30); x.fillText("ESCALAR", (pa.x0 + pa.x1) / 2, pa.y0 + 52);
        // plataforma de arriba: patas, tablero en perspectiva y baranda
        var px0 = p.P0.x - 20, px1 = pa.x1 + 4, py = pa.y0 - 22, pdx = 22, pdy = -14;
        [px0 + 34, 836].forEach(function (lx) { sombraSuelo(x, lx, 574, 20, 5, 0.4); cilindro(x, lx, py + 24, 8, 3, 572 - py - 24, "#d4a373", "#5c3a1a"); });
        var baranda = function (y0, ox) {
            x.lineCap = "round";
            for (var bb = px0 + 10; bb <= px1; bb += 40) { x.strokeStyle = "#a0522d"; x.lineWidth = 6; x.beginPath(); x.moveTo(bb + ox, y0); x.lineTo(bb + ox, y0 - 40); x.stroke(); x.strokeStyle = "rgba(255,216,168,0.7)"; x.lineWidth = 2; x.beginPath(); x.moveTo(bb + ox - 1, y0 - 2); x.lineTo(bb + ox - 1, y0 - 38); x.stroke(); }
            tubo(x, [{ x: px0 + ox, y: y0 - 40 }, { x: px1 + ox, y: y0 - 40 }], 9, "#7a4a1a", "#e8b77a");
        };
        baranda(py + pdy, pdx);
        poli(x, [{ x: px0, y: py }, { x: px1, y: py }, { x: px1 + pdx, y: py + pdy }, { x: px0 + pdx, y: py + pdy }]);
        x.fillStyle = degradado(x, 0, py + pdy, 0, py, [[0, "#c08a50"], [1, "#f0c890"]]); x.fill();
        x.strokeStyle = "rgba(92,58,26,0.4)"; x.lineWidth = 1.5;
        for (k = px0 + 40; k < px1; k += 40) { x.beginPath(); x.moveTo(k, py); x.lineTo(k + pdx, py + pdy); x.stroke(); }
        x.fillStyle = degradado(x, 0, py, 0, py + 24, [[0, "#b06a35"], [1, "#5c3a1a"]]); x.fillRect(px0, py, px1 - px0, 24);
        x.fillStyle = "rgba(255,236,204,0.7)"; x.fillRect(px0, py, px1 - px0, 3);
        baranda(py, 0);
        // tobogán en 3D: sombra, patas, canal con grosor y bordes
        var pts = [];
        for (k = 0; k <= 48; k++) pts.push(enTobogan(k / 48));
        var lado = function (off) {
            return pts.map(function (q, j) {
                var a = pts[Math.max(0, j - 1)], b = pts[Math.min(pts.length - 1, j + 1)], tx = b.x - a.x, ty = b.y - a.y, l = Math.sqrt(tx * tx + ty * ty) || 1;
                return { x: q.x - ty / l * off, y: q.y + tx / l * off };
            });
        };
        var linea = function (arr, w, col, desp) { x.lineCap = "round"; x.lineJoin = "round"; x.strokeStyle = col; x.lineWidth = w; x.beginPath(); arr.forEach(function (q, j) { if (j) x.lineTo(q.x, q.y + (desp || 0)); else x.moveTo(q.x, q.y + (desp || 0)); }); x.stroke(); };
        pts.forEach(function (q, j) { if (j % 4 === 0) sombraSuelo(x, q.x + 34, 594, 46, 10, 0.16); });
        [0.22, 0.5, 0.78].forEach(function (t) { var q = enTobogan(t); sombraSuelo(x, q.x, 592, 18, 5, 0.4); cilindro(x, q.x, q.y + 26, 7, 3, 590 - q.y - 26, "#74c0fc", "#1864ab"); });
        linea(pts, 78, "rgba(11,40,90,0.3)", 12);
        linea(pts, 70, "#1864ab", 7);
        linea(pts, 62, "#339af0", 0);
        linea(pts, 46, "#a5d8ff", -3);
        linea(pts, 30, "#d0ebff", -5);
        linea(pts, 12, "rgba(255,255,255,0.75)", -8);
        [30, -30].forEach(function (off) { var ld = lado(off); linea(ld, 9, "#1864ab", -3); linea(ld, 4, "#a5d8ff", -5); linea(ld, 1.5, "#ffffff", -6); });
        x.fillStyle = "#1864ab"; x.beginPath(); x.ellipse(p.P2.x - 6, p.P2.y + 6, 40, 14, 0, 0, 6.3); x.fill();
        // letrero de madera del tobogán y la casita de Lumi
        x.fillStyle = "#5c3a1a"; x.fillRect(92, 640, 8, 40);
        redondo(x, 40, 612, 112, 34, 8); x.fillStyle = degradado(x, 0, 612, 0, 646, [[0, "#e8b77a"], [1, "#a0522d"]]); x.fill();
        x.strokeStyle = "#5c3a1a"; x.lineWidth = 3; x.stroke();
        x.font = "bold 18px Fredoka, Arial"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#4a2c10"; x.fillText("TOBOGÁN", 96, 630);
        sombraSuelo(x, p.casa.x, p.casa.y + 10, 70, 14, 0.4);
        cilindro(x, p.casa.x, p.casa.y - 2, 56, 15, 10, "#74c0fc", "#1864ab", degradado(x, 0, p.casa.y - 17, 0, p.casa.y + 13, [[0, "#e7f5ff"], [1, "#74c0fc"]]));
        pintarMesa(x, 290, 850, 680);
        vineta(x);
        return c;
    }

    function fondoViaje() {
        var c = lienzo(W, H), x = c.getContext("2d"), v = L.viaje, r = azar(9), i, k;
        x.fillStyle = degradado(x, 0, 0, 0, 720, [[0, "#070c33"], [0.6, "#24287a"], [1, "#4c3a9e"]]); x.fillRect(0, 0, 1280, 720);
        // nebulosas
        [[380, 210, 280, "rgba(177,151,252,0.3)"], [860, 260, 320, "rgba(247,131,172,0.18)"], [620, 90, 240, "rgba(59,201,219,0.16)"]].forEach(function (n) {
            var gg = x.createRadialGradient(n[0], n[1], 0, n[0], n[1], n[2]); gg.addColorStop(0, n[3]); gg.addColorStop(1, "rgba(0,0,0,0)");
            x.fillStyle = gg; x.fillRect(n[0] - n[2], n[1] - n[2], n[2] * 2, n[2] * 2);
        });
        for (i = 0; i < 180; i++) {
            var sx = r() * 1280, sy = r() * 560, sr = r() * 1.8 + 0.4;
            x.fillStyle = "rgba(255,255,255," + (0.2 + r() * 0.6) + ")"; x.beginPath(); x.arc(sx, sy, sr, 0, 6.3); x.fill();
            if (sr > 1.9) { x.strokeStyle = "rgba(255,255,255,0.4)"; x.lineWidth = 1; x.beginPath(); x.moveTo(sx - 6, sy); x.lineTo(sx + 6, sy); x.moveTo(sx, sy - 6); x.lineTo(sx, sy + 6); x.stroke(); }
        }
        // luna con cráteres y sombra
        x.save(); x.shadowColor = "#fff3bf"; x.shadowBlur = 50;
        x.fillStyle = degradado(x, 160, 100, 240, 180, [[0, "#fffbe6"], [1, "#ffe8a3"]]); x.beginPath(); x.arc(200, 140, 50, 0, 6.3); x.fill(); x.restore();
        [[184, 124, 10], [220, 152, 13], [210, 114, 6], [176, 160, 7]].forEach(function (q) {
            x.fillStyle = "rgba(204,170,80,0.4)"; x.beginPath(); x.arc(q[0], q[1], q[2], 0, 6.3); x.fill();
            x.strokeStyle = "rgba(255,255,255,0.5)"; x.lineWidth = 1.5; x.beginPath(); x.arc(q[0], q[1], q[2], Math.PI * 0.1, Math.PI * 0.9); x.stroke();
        });
        x.fillStyle = degradado(x, 170, 110, 250, 190, [[0.45, "rgba(40,30,110,0)"], [1, "rgba(40,30,110,0.45)"]]); x.beginPath(); x.arc(200, 140, 50, 0, 6.3); x.fill();
        // planeta con anillo
        var plx = 980, ply = 124;
        x.strokeStyle = "rgba(255,212,59,0.55)"; x.lineWidth = 6; x.beginPath(); x.ellipse(plx, ply, 66, 16, -0.3, Math.PI, 2 * Math.PI); x.stroke();
        var pg = x.createRadialGradient(plx - 12, ply - 12, 4, plx, ply, 34); pg.addColorStop(0, "#ffc9e3"); pg.addColorStop(0.5, "#f783ac"); pg.addColorStop(1, "#862e9c");
        x.fillStyle = pg; x.beginPath(); x.arc(plx, ply, 32, 0, 6.3); x.fill();
        x.strokeStyle = "rgba(255,224,102,0.85)"; x.lineWidth = 6; x.beginPath(); x.ellipse(plx, ply, 66, 16, -0.3, 0, Math.PI); x.stroke();
        // colinas
        x.fillStyle = "#3b2f7a"; x.beginPath(); x.moveTo(0, 600); for (k = 0; k <= 1280; k += 40) x.lineTo(k, 560 + Math.sin(k / 140) * 30); x.lineTo(1280, 720); x.lineTo(0, 720); x.fill();
        x.fillStyle = "#2a215c"; x.beginPath(); x.moveTo(0, 650); for (k = 0; k <= 1280; k += 40) x.lineTo(k, 620 + Math.sin(k / 90 + 2) * 18); x.lineTo(1280, 720); x.lineTo(0, 720); x.fill();
        // islas flotantes bajo el camino, con cristales que brillan
        var isla = function (x0, x1, yTop, prof) {
            x.beginPath(); x.moveTo(x0, yTop);
            for (var n = 0; n <= 10; n++) { var tt = n / 10; x.lineTo(lerp(x0, x1, tt), yTop + Math.sin(tt * Math.PI) * prof * (0.7 + r() * 0.4)); }
            x.closePath();
            x.fillStyle = degradado(x, 0, yTop, 0, yTop + prof, [[0, "#5f3dc4"], [1, "#1e1450"]]); x.fill();
            x.strokeStyle = "rgba(177,151,252,0.35)"; x.lineWidth = 2;
            for (var m = 0; m < 3; m++) { var ax = lerp(x0, x1, 0.2 + m * 0.3); x.beginPath(); x.moveTo(ax, yTop + 6); x.lineTo(ax + 8, yTop + prof * 0.5); x.stroke(); }
            [0.3, 0.55, 0.75].forEach(function (tt) {
                var cx = lerp(x0, x1, tt) + (r() - 0.5) * 20, cy = yTop + Math.sin(tt * Math.PI) * prof * 0.62;
                x.save(); x.shadowColor = "#66d9e8"; x.shadowBlur = 14;
                poli(x, [{ x: cx - 6, y: cy }, { x: cx + 6, y: cy }, { x: cx, y: cy + 18 + r() * 12 }]); x.fillStyle = "#99e9f2"; x.fill(); x.restore();
            });
        };
        var losa = function (x0, x1, yTop, alto) {
            x.fillStyle = degradado(x, 0, yTop, 0, yTop + alto, [[0, "#5b4bb0"], [1, "#2b1d6b"]]); x.fillRect(x0, yTop, x1 - x0, alto);
            x.fillStyle = "rgba(255,255,255,0.3)"; x.fillRect(x0, yTop, x1 - x0, 2);
        };
        var yb = v.y + v.alto / 2;
        isla(40, 150, yb + 14, 70); isla(v.x0 + v.ancho * 4, 1240, yb + 14, 90);
        for (i = 0; i < 4; i++) { var x0 = v.x0 + i * v.ancho; isla(x0 + 10, x0 + v.ancho - 10, yb + 12, 84); losa(x0 + 4, x0 + v.ancho - 4, yb - 4, 18); }
        // pedestales de salida y de la estrella: cara de arriba + canto
        [[40, v.x0], [v.x0 + v.ancho * 4, 1240]].forEach(function (pd) {
            losa(pd[0] + 2, pd[1] - 2, yb - 8, 22);
            redondo(x, pd[0], v.y - v.alto / 2 + 6, pd[1] - pd[0], v.alto - 12, 14);
            x.fillStyle = degradado(x, 0, v.y - v.alto / 2, 0, v.y + v.alto / 2, [[0, "#9775fa"], [1, "#5f3dc4"]]); x.fill();
            x.strokeStyle = "rgba(229,219,255,0.7)"; x.lineWidth = 3; x.stroke();
        });
        // consola de los botones
        redondo(x, 420, 602, 440, 126, 28); x.fillStyle = "rgba(28,20,70,0.85)"; x.fill();
        x.strokeStyle = "rgba(177,151,252,0.6)"; x.lineWidth = 3; x.stroke();
        x.fillStyle = "rgba(255,255,255,0.12)"; redondo(x, 440, 608, 400, 8, 4); x.fill();
        vineta(x);
        return c;
    }
    /** Botón redondo en relieve (calzado del viaje). */
    function lienzoBoton(c0, c1, c2) {
        var R0 = L.viaje.rBoton, s = R0 * 2 + 20, c = lienzo(s, s + 10), x = c.getContext("2d"), cx = s / 2, cy = s / 2;
        x.fillStyle = "rgba(0,0,0,0.35)"; x.beginPath(); x.ellipse(cx, cy + 12, R0, R0 * 0.92, 0, 0, 6.3); x.fill();
        x.fillStyle = c2; x.beginPath(); x.arc(cx, cy + 6, R0, 0, 6.3); x.fill();
        var gg = x.createRadialGradient(cx - R0 * 0.35, cy - R0 * 0.45, 4, cx, cy, R0);
        gg.addColorStop(0, c0); gg.addColorStop(0.55, c1); gg.addColorStop(1, c2);
        x.fillStyle = gg; x.beginPath(); x.arc(cx, cy, R0, 0, 6.3); x.fill();
        x.strokeStyle = "#ffffff"; x.lineWidth = 5; x.stroke();
        x.fillStyle = "rgba(255,255,255,0.3)"; x.beginPath(); x.ellipse(cx, cy - R0 * 0.55, R0 * 0.58, R0 * 0.22, 0, 0, 6.3); x.fill();
        return c;
    }
    /** LED de las consolas laterales del laboratorio (rampa y guante). */
    function ledsLab(g, t) {
        var cols = [0x69db7c, 0xffd43b, 0x4dabf7, 0xff6b6b];
        [32, 1248].forEach(function (lx, k) {
            for (var j = 0; j < 4; j++) {
                var on = Math.sin(t * (1.3 + j * 0.7) + k * 2 + j) > 0.1;
                g.fillStyle(cols[j], on ? 0.95 : 0.2); g.fillCircle(lx, 478 + j * 22, 5);
                if (on) { g.fillStyle(cols[j], 0.25); g.fillCircle(lx, 478 + j * 22, 10); }
            }
        });
    }

    /** Textura de un tramo del viaje (220 × 74): lo liso con reflejos largos; lo rugoso con relieve según su tipo. */
    function pintarTramo(id, f) {
        var v = L.viaje, c = lienzo(v.ancho, v.alto), x = c.getContext("2d"), r = azar(id.length * 31 + 7);
        var c0 = (f.colores || [])[0] || "#e9ecef", c1 = (f.colores || [])[1] || "#868e96";
        redondo(x, 2, 2, v.ancho - 4, v.alto - 4, 12);
        x.save(); x.clip();
        x.fillStyle = degradado(x, 0, 0, 0, v.alto, [[0, c0], [1, c1]]); x.fillRect(0, 0, v.ancho, v.alto);
        var i;
        if (f.clase === "liso") {
            x.strokeStyle = "rgba(255,255,255,0.75)"; x.lineWidth = 10;
            for (i = 0; i < 3; i++) { x.beginPath(); x.moveTo(20 + i * 70, v.alto); x.lineTo(60 + i * 70, 0); x.stroke(); }
            x.lineWidth = 3; for (i = 0; i < 3; i++) { x.beginPath(); x.moveTo(42 + i * 70, v.alto); x.lineTo(82 + i * 70, 0); x.stroke(); }
            if (id === "madera") { x.strokeStyle = "rgba(92,40,0,0.35)"; x.lineWidth = 2; for (i = 0; i < 5; i++) { x.beginPath(); x.moveTo(0, 12 + i * 12); x.bezierCurveTo(70, 6 + i * 12, 150, 20 + i * 12, 220, 10 + i * 12); x.stroke(); } }
            if (id === "sedaTramo") { x.strokeStyle = "rgba(255,255,255,0.4)"; x.lineWidth = 6; for (i = 0; i < 4; i++) { x.beginPath(); x.moveTo(0, 10 + i * 18); x.quadraticCurveTo(110, i * 18 - 6, 220, 14 + i * 18); x.stroke(); } }
        } else if (id === "empedrado" || id === "grava") {
            for (i = 0; i < (id === "grava" ? 70 : 22); i++) {
                var rr = id === "grava" ? 4 + r() * 5 : 12 + r() * 9, px = r() * v.ancho, py = r() * v.alto;
                x.fillStyle = "rgba(0,0,0,0.3)"; x.beginPath(); x.arc(px + 2, py + 3, rr, 0, 6.3); x.fill();
                x.fillStyle = r() < 0.5 ? c0 : "#868e96"; x.beginPath(); x.arc(px, py, rr, 0, 6.3); x.fill();
                x.fillStyle = "rgba(255,255,255,0.35)"; x.beginPath(); x.arc(px - rr * 0.3, py - rr * 0.3, rr * 0.35, 0, 6.3); x.fill();
            }
        } else if (id === "cortezaTramo") {
            x.strokeStyle = "rgba(40,20,5,0.75)"; x.lineWidth = 5;
            for (i = 0; i < 9; i++) { x.beginPath(); var yy = r() * v.alto; x.moveTo(0, yy); for (var k = 0; k <= 220; k += 20) x.lineTo(k, yy + (r() - 0.5) * 16); x.stroke(); }
            x.fillStyle = "rgba(255,216,168,0.25)"; for (i = 0; i < 30; i++) x.fillRect(r() * 220, r() * 74, 10 + r() * 20, 3);
        } else if (id === "felpudoTramo") {
            x.strokeStyle = "rgba(60,30,5,0.6)"; x.lineWidth = 2;
            for (i = 0; i < 260; i++) { var fx = r() * 220, fy = r() * 74; x.beginPath(); x.moveTo(fx, fy); x.lineTo(fx + (r() - 0.5) * 6, fy - 6 - r() * 6); x.stroke(); }
        } else {
            // lija y arena: granitos
            for (i = 0; i < 520; i++) { x.fillStyle = r() < 0.5 ? "rgba(0,0,0,0.35)" : "rgba(255,255,255,0.45)"; x.fillRect(r() * 220, r() * 74, 2 + r() * 2.5, 2 + r() * 2.5); }
        }
        x.restore();
        redondo(x, 2, 2, v.ancho - 4, v.alto - 4, 12);
        x.strokeStyle = f.clase === "liso" ? "rgba(255,255,255,0.9)" : "rgba(0,0,0,0.45)"; x.lineWidth = 4; x.stroke();
        return c;
    }

    // ------------------------------------------------------------------ escena Phaser

    function Escena() { Phaser.Scene.call(this, { key: "modulo-liso" }); }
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
            var terminar = function () { if (hecho) return; hecho = true; if (fin) { try { fin(); } catch (e) { console.error("[Liso] tween", e); } } resolve(); };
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
    /** Avanza p de 0 a 1 (con su curva) y llama paso(p) en cada cuadro. */
    P.anim = function (ms, paso, ease) {
        var d = { p: 0 };
        return this.tw({ targets: d, p: 1, duration: ms, ease: ease || "Sine.easeInOut", onUpdate: function () { paso(d.p); } }).then(function () { paso(1); });
    };
    P.img = function (key, x, y, s) { var im = this.add.image(x, y, key); im.setScale((s == null ? 1 : s) / kz(key)); return im; };
    P.texto = function (x, y, txt, tam, color, borde) {
        return this.add.text(x, y, txt, {
            fontFamily: FUENTE, fontSize: tam + "px", fontStyle: "bold", color: color || "#ffffff", align: "center",
            stroke: borde || "#0b2545", strokeThickness: Math.max(3, Math.round(tam / 6))
        }).setOrigin(0.5);
    };
    P.lienzoTex = function (key, canvas) { if (!this.textures.exists(key)) this.textures.addCanvas(key, canvas); return key; };
    /** Lo que se crea en una actividad: se destruye al pasar a la siguiente. */
    P.cosa = function (o) { this.cosas.push(o); return o; };

    P.create = function () {
        escena = this;
        var self = this;
        G.claves().forEach(function (k) { if (!self.textures.exists(k)) self.textures.addCanvas(k, G.lienzo(k)); });
        this.t = 0;
        this.estado = "inicio";
        this.entradaOn = false;
        this.demoCancel = false;
        this.ayudaAuto = true;
        this.pausado = false;
        this.tQuieto = 0;
        this.parts = [];
        this.objs = [];
        this.cosas = [];
        this.puntero = null;
        this.estadoReto = null;
        this.mec = null;
        this.M = {};
        this.amb = { luz: 0, freno: 0, ventana: 0, fiesta: 0, pulso: 0 };

        this.lienzoTex("fondo-rampa", fondoRampa());
        this.lienzoTex("fondo-guante", fondoGuante());
        this.lienzoTex("fondo-parque", fondoParque());
        this.lienzoTex("fondo-viaje", fondoViaje());
        this.lienzoTex("nube-parque", lienzoNube());
        this.lienzoTex("boton-patines", lienzoBoton("#d0ebff", "#339af0", "#1864ab"));
        this.lienzoTex("boton-botas", lienzoBoton("#ffd8a8", "#f76707", "#a63e00"));
        this.fondo = this.add.image(0, 0, "fondo-rampa").setOrigin(0, 0).setDepth(0);
        this.gBase = this.add.graphics().setDepth(4);
        this.gFx = this.add.graphics().setDepth(45);
        this.gTop = this.add.graphics().setDepth(70);
        // motas de luz que flotan (se aceleran cuando algo se desliza)
        this.motas = [];
        for (var i = 0; i < 16; i++) this.motas.push({ im: this.img("punto", Math.random() * W, 120 + Math.random() * 440, 0.3 + Math.random() * 0.4).setDepth(3).setAlpha(0.3).setTint(0xa5d8ff), v: 6 + Math.random() * 12, f: Math.random() * 6 });
        // velo del barrido entre actividades
        this.velo = this.add.rectangle(W / 2, H / 2, W, H, 0xffffff).setDepth(95).setAlpha(0);
        this.barra = this.img("brillo", -200, H / 2, 1).setDepth(96).setAlpha(0);
        this.barra.setDisplaySize(260, 900);

        this.crearLumi();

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

    P.crearLumi = function () {
        var cuerpo = this.img("lumi", 0, -62, 0.62);
        var pies = this.img("patines", 0, -12, 0.62).setVisible(false);
        this.lumi = this.add.container(-200, -200, [cuerpo, pies]).setDepth(50).setVisible(false);
        this.lumi.cuerpo = cuerpo; this.lumi.pies = pies;
    };
    P.calzar = function (que) {
        var p = this.lumi.pies;
        if (!que) { p.setVisible(false); return; }
        p.setTexture(que); p.setScale(0.62 / kz(que)); p.setVisible(true);
    };

    /** Un objeto del inventario: sombra + dibujo dentro de un contenedor. */
    P.crearObj = function (id, x, y, s) {
        var f = S.fichas[id] || {};
        var key = this.textures.exists("obj-" + id) ? "obj-" + id : "punto";
        var som = this.img("sombra", 0, 56, 0.6).setAlpha(0.8);
        var im = this.img(key, 0, 0, 1);
        var c = this.add.container(x, y, [som, im]).setDepth(30).setScale(s);
        var o = { id: id, clase: R.claseDe(S.fichas, id), nombre: f.nombre || id, cont: c, im: im, som: som, x0: x, y0: y, s: s, hecho: false, vivo: true };
        this.objs.push(o);
        return o;
    };
    /** Copia que se desvanece detrás de lo que se desliza (estela de velocidad). */
    P.fantasma = function (im, x, y, escala, angulo, tinte) {
        var f = this.add.image(x, y, im.texture.key).setScale(escala).setAngle(angulo || 0).setDepth(29).setAlpha(0.4);
        if (tinte) f.setTint(tinte);
        this.parts.push({ im: f, vx: 0, vy: 0, g: 0, t: 0, vida: 0.3, giro: 0, a0: 0.4 });
    };
    P.quitarObj = function (o) { o.vivo = false; if (o.cont) o.cont.destroy(); this.objs = this.objs.filter(function (k) { return k !== o; }); };
    P.objEn = function (x, y, radio) {
        var mejor = null, d0 = radio || 72;
        this.objs.forEach(function (o) {
            if (!o.vivo || o.hecho || o.ocupado) return;
            var d = dist(x, y, o.cont.x, o.cont.y) / Math.max(0.6, o.cont.scale * 2);
            if (d < d0) { d0 = d; mejor = o; }
        });
        return mejor;
    };
    P.volver = function (o, ms) {
        o.ocupado = false;
        sonar("regreso");
        return this.tw({ targets: o.cont, x: o.x0, y: o.y0, scale: o.s, angle: 0, duration: ms || 480, ease: "Back.easeOut" });
    };
    /** Entrada de los objetos a la mesa: caen rebotando uno por uno. */
    P.entranObjs = function (lista) {
        var self = this;
        return Promise.all(lista.map(function (o, i) {
            o.cont.y = -120; o.cont.setAlpha(0);
            return sleep(i * 160).then(function () { sonar("aparece"); return self.tw({ targets: o.cont, y: o.y0, alpha: 1, duration: 620, ease: "Bounce.easeOut" }); });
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
    P.onomato = function (txt, x, y, color, borde) {
        var t = this.texto(x, y, txt, 38, color || "#ffffff", borde || "#1864ab").setDepth(80).setScale(0.4).setAlpha(0);
        var self = this;
        return this.tw({ targets: t, scale: 1, alpha: 1, y: y - 30, duration: 320, ease: "Back.easeOut" })
            .then(function () { return self.tw({ targets: t, alpha: 0, y: y - 70, duration: 600, delay: 500, onComplete: function () { t.destroy(); } }); });
    };
    P.sacudir = function (obj, ms, fuerza) {
        var x0 = obj.x, y0 = obj.y, self = this;
        return this.anim(ms || 450, function (p) { var k = (1 - p) * (fuerza || 7); obj.x = x0 + (Math.random() - 0.5) * 2 * k; obj.y = y0 + (Math.random() - 0.5) * k; }, "Linear")
            .then(function () { obj.x = x0; obj.y = y0; return self; });
    };
    /** Duda: el objeto se inclina y aparece un signo de pregunta de luz. */
    P.duda = function (o) {
        var q = this.texto(o.cont.x, o.cont.y - 80, "?", 46, "#fff3bf", "#e67700").setDepth(80).setAlpha(0);
        this.tw({ targets: o.cont, angle: 12, duration: 160, yoyo: true, repeat: 1 });
        return this.tw({ targets: q, alpha: 1, y: q.y - 20, duration: 300, ease: "Back.easeOut" }).then(function () { setTimeout(function () { q.destroy(); }, 600); });
    };
    /** Explorar con un toque: lo liso brilla y suena fluido; lo rugoso suelta granitos y suena a tac. */
    P.explorar = function (o) {
        var self = this, x = o.cont.x, y = o.cont.y;
        if (o.clase === "liso") {
            sonar("frote");
            var b = this.img("brillo", x - 50, y, 0.7).setDepth(32).setAlpha(0.9).setBlendMode(Phaser.BlendModes.ADD);
            this.tw({ targets: b, x: x + 50, alpha: 0, duration: 420, onComplete: function () { b.destroy(); } });
        } else {
            sonar("pulsoRugoso");
            this.chispas(x, y, 8, "grano", [0xffd8a8, 0xffffff, 0xadb5bd], { vel: 140, g: 260, vida: 0.6, s: 0.6 });
        }
        return this.tw({ targets: o.cont, scale: o.s * 1.12, duration: 120, yoyo: true }).then(function () { return self; });
    };

    // ------------------------------------------------------------------ entrada del dedo

    P.bajar = function (x, y, id, demo) {
        if ((!this.entradaOn && !demo) || this.pausado) return;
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
        var dx = x - p.x, dy = y - p.y;
        p.x = x; p.y = y;
        this.tQuieto = 0;
        var h = GESTOS[this.mec];
        if (h && h.mover) h.mover.call(this, x, y, p, dx, dy);
    };
    P.subir = function (x, y, id) {
        var p = this.puntero;
        if (!p || p.id !== id) return;
        this.puntero = null;
        var h = GESTOS[this.mec];
        if (h && h.subir) return h.subir.call(this, x, y, p);
    };

    /** Arrastre común (rampa y parque): agarrar, seguir al dedo, y al soltar decidir. */
    function agarrar(x, y, p) {
        var o = this.objEn(x, y, 80);
        if (!o) return;
        p.o = o; p.dx = o.cont.x - x; p.dy = o.cont.y - y;
        o.cont.setDepth(55);
        sonar("agarrar");
        this.tw({ targets: o.cont, scale: o.s * 1.12, duration: 140 });
    }
    function arrastrar(x, y, p) {
        if (!p.o) return;
        p.o.cont.x = clamp(x + p.dx, 40, W - 40); p.o.cont.y = clamp(y + p.dy, 40, H - 30);
    }

    // ================================================================== ACTIVIDAD 1: la rampa

    var GESTOS = {};

    P.montarRampa = function () {
        this.M = { zocalos: [], enColector: [] };
    };
    P.ponerRampa = function (ids) {
        var self = this, r = L.rampa;
        var lista = ids.map(function (id, i) { return self.crearObj(id, r.mesa[i], r.yMesa, 0.5); });
        var lisos = this.estadoReto.meta.length, C = r.colector;
        for (var i = 0; i < lisos; i++) this.M.zocalos.push({ x: C.x + (i - (lisos - 1) / 2) * 64, y: C.y - 14, lleno: false });
        return this.entranObjs(lista);
    };
    function enBoca(x, y) {
        var r = L.rampa;
        if (dist(x, y, r.boca.x, r.boca.y) < r.boca.r) return true;
        var s = distSeg(x, y, r.A, r.B);
        return s.d < 80 && s.t < 0.6;
    }
    GESTOS.rampa = {
        bajar: agarrar,
        mover: function (x, y, p) { arrastrar.call(this, x, y, p); this.M.hover = p.o ? enBoca(p.o.cont.x, p.o.cont.y) : false; },
        subir: function (x, y, p) {
            var o = p.o;
            this.M.hover = false;
            if (!o) return;
            if (p.mov < 14) { this.explorar(o); return this.volver(o, 300); }
            if (!enBoca(o.cont.x, o.cont.y)) { sonar("soltar"); return this.volver(o); }
            return this.probarRampa(o);
        }
    };
    P.probarRampa = function (o) {
        var self = this, r = L.rampa, A = r.A, B = r.B;
        o.ocupado = true;
        sonar("soltar");
        var res = R.evaluar(this.estadoReto, o.id, "liso");
        var llegar = this.tw({ targets: o.cont, x: A.x, y: A.y - 34, scale: o.s, duration: 260, ease: "Sine.easeOut" });
        if (res.tipo === "acierto") {
            o.hecho = true;
            var z = this.M.zocalos.filter(function (k) { return !k.lleno; })[0] || { x: r.colector.x, y: r.colector.y };
            z.lleno = true;
            var anim = llegar.then(function () {
                sonar("fiuuDing");
                self.amb.luz = 1; self.amb.ventana = 1;
                self.onomato((S.reto.acierto || {}).onomatopeya || "¡Fiiiiuuu-ding!", 640, 300, "#e7f5ff", "#1864ab");
                return self.anim(820, function (t) {
                    o.cont.x = lerp(A.x, B.x, t); o.cont.y = lerp(A.y, B.y, t) - 34; o.cont.angle = t * 30;
                    if (t > 0.05 && Math.random() < 0.5) self.fantasma(o.im, o.cont.x, o.cont.y, o.im.scaleX * o.cont.scale, o.cont.angle, 0xa5d8ff);
                    if (Math.random() < 0.6) self.chispas(o.cont.x, o.cont.y + 20, 1, "chispa", [0xffffff, 0xa5d8ff], { vel: 60, g: 0, vida: 0.5, s: 0.35, add: true });
                }, "Quad.easeIn");
            }).then(function () {
                self.chispas(B.x, B.y - 20, 14, "estrellita", [0xffffff, 0xa5d8ff, 0x74c0fc], { vel: 220, g: 200, vida: 0.8, s: 0.45 });
                return self.tw({ targets: o.cont, x: z.x, y: z.y, scale: 0.26, angle: 0, duration: 420, ease: "Back.easeOut" });
            }).then(function () { sonar("led"); self.onda(z.x, z.y, AZUL, 0.9); o.cont.setDepth(31); });
            emitir("correcto", { id: o.id, completo: res.completo, n: res.n, total: res.total, anim: anim, voz: null });
            return anim;
        }
        // rugoso: avanza un poco, se frena, vibra y vuelve a la mesa
        var tAlto = 0.16;
        var vuelta = llegar.then(function () {
            sonar("scratch");
            self.amb.freno = 1;
            return self.anim(620, function (t) { var k = t * tAlto; o.cont.x = lerp(A.x, B.x, k); o.cont.y = lerp(A.y, B.y, k) - 34; }, "Cubic.easeOut");
        }).then(function () {
            self.onomato((S.reto.rechazo || {}).onomatopeya || "¡Scratch!", o.cont.x, o.cont.y - 60, "#fff4e6", "#d9480f");
            self.onda(o.cont.x, o.cont.y + 20, NARANJA, 1.2);
            self.chispas(o.cont.x, o.cont.y + 24, 10, "grano", [0xffa94d, 0xffd8a8, 0x868e96], { vel: 160, g: 320, vida: 0.7, s: 0.6 });
            return self.sacudir(o.cont, 520, 9);
        }).then(function () { return self.volver(o, 560); });
        emitir("incorrecto", { id: o.id, rechazos: res.rechazos, veces: res.veces, voz: voz(S.reto.rechazo) });
        return vuelta;
    };
    P.dibujarRampa = function (dt) {
        var r = L.rampa, g = this.gBase, a = this.amb;
        a.luz = Math.max(0, a.luz - dt * 1.3); a.freno = Math.max(0, a.freno - dt * 1.1);
        g.clear();
        ledsLab(g, this.t);
        // brillo que recorre el cristal cada pocos segundos
        var s = (this.t % 3.4) / 1.4;
        if (s < 1) { g.fillStyle(0xffffff, 0.35 * Math.sin(s * Math.PI)); g.fillPoints(caraRampa(Math.max(0, s - 0.07), Math.min(1.05, s + 0.07)), true); }
        if (a.luz > 0) {
            g.fillStyle(0x74c0fc, a.luz * 0.5); g.fillPoints(caraRampa(-0.02, 1.05), true);
            var c0 = rampaPt(0, 0), c1 = rampaPt(1.05, 0); g.lineStyle(10, 0xffffff, a.luz * 0.8); g.lineBetween(c0.x, c0.y, c1.x, c1.y);
        }
        if (a.freno > 0) { g.fillStyle(0xff922b, a.freno * 0.55); g.fillPoints(caraRampa(0, 0.3), true); }
        // luces que bajan por las barandas (más rápido cuando algo se desliza)
        this.M.fase = ((this.M.fase || 0) + dt * (0.18 + a.luz * 0.9)) % 1;
        for (var i = 0; i < 7; i++) {
            var tt = lerp(0.03, 0.98, (this.M.fase + i / 7) % 1);
            [1, -1].forEach(function (lado) { var q = rampaPt(tt, lado); g.fillStyle(0x74c0fc, 0.4); g.fillCircle(q.x, q.y - 20, 8); g.fillStyle(0xffffff, 0.95); g.fillCircle(q.x, q.y - 20, 3.5); });
        }
        var pul = 0.5 + 0.5 * Math.sin(this.t * 4);
        var hov = this.M.hover ? 1 : 0;
        g.lineStyle(5 + hov * 4, hov ? 0xffffff : 0xa5d8ff, (hov ? 0.95 : 0.35 + pul * 0.3) * (this.entradaOn || hov ? 1 : 0.5));
        g.strokeEllipse(r.A.x - 20, r.A.y - 8, 190 + hov * 20, 86 + hov * 10);
        // zócalos del colector
        this.M.zocalos.forEach(function (z) {
            g.fillStyle(z.lleno ? 0x69db7c : 0x1864ab, z.lleno ? 0.9 : 0.6); g.fillCircle(z.x, z.y + 30, 9);
            g.lineStyle(3, 0xffffff, 0.8); g.strokeCircle(z.x, z.y + 30, 9);
        });
        // destello del ventanal
        if (a.ventana > 0) { a.ventana = Math.max(0, a.ventana - dt * 0.9); g.fillStyle(0xffffff, a.ventana * 0.18); for (var i = 0; i < 4; i++) g.fillRoundedRect(120 + i * 290, 96, 210, 250, 18); }
    };
    P.celebrarRampa = function () {
        var self = this, r = L.rampa, A = r.A, B = r.B;
        var hechos = this.objs.filter(function (o) { return o.hecho; });
        sonar("completo");
        this.M.zocalos.forEach(function (z, i) { setTimeout(function () { if (escena) { self.onda(z.x, z.y + 30, 0x69db7c, 0.8); sonar("led"); } }, i * 160); });
        // última pasada juntos por la rampa
        return Promise.all(hechos.map(function (o, i) {
            var z = { x: o.cont.x, y: o.cont.y };
            return sleep(300 + i * 220).then(function () { return self.tw({ targets: o.cont, x: A.x, y: A.y - 34, scale: 0.42, duration: 380, ease: "Sine.easeInOut" }); })
                .then(function () {
                    self.amb.luz = 1; sonar("deslizar");
                    return self.anim(700, function (t) { o.cont.x = lerp(A.x, B.x, t); o.cont.y = lerp(A.y, B.y, t) - 34; if (Math.random() < 0.5) self.fantasma(o.im, o.cont.x, o.cont.y, o.im.scaleX * o.cont.scale, 0, 0xa5d8ff); if (Math.random() < 0.5) self.chispas(o.cont.x, o.cont.y + 20, 1, "chispa", [0xffffff, 0xa5d8ff], { vel: 60, g: 0, vida: 0.5, s: 0.35, add: true }); }, "Quad.easeIn");
                })
                .then(function () { return self.tw({ targets: o.cont, x: z.x, y: z.y, scale: 0.26, duration: 360, ease: "Back.easeOut" }); });
        })).then(function () { self.chispas(r.colector.x, r.colector.y - 30, 30, "estrellita", CONFETI, { vel: 320, g: 260, vida: 1.2, s: 0.5 }); return sleep(800); });
    };

    // ================================================================== ACTIVIDAD 2: el guante escáner

    P.montarGuante = function () {
        var self = this, g = L.guante;
        this.M = { actual: null, estela: [], viaje: 0, vitrina: { liso: 0, rugoso: 0 }, slots: { liso: 0, rugoso: 0 }, pulsoSellos: 0 };
        this.M.sellos = {};
        ["liso", "rugoso"].forEach(function (k) {
            var s = g.sellos[k];
            var im = self.cosa(self.img("sello-" + k, s.x, s.y, 1).setDepth(35));
            var et = self.cosa(self.texto(s.x, s.y + 104, k === "liso" ? "LISO" : "RUGOSO", 22, "#ffffff", k === "liso" ? "#1864ab" : "#a63e00").setDepth(36));
            self.M.sellos[k] = { im: im, et: et, x: s.x, y: s.y };
        });
        this.M.guante = this.cosa(this.img("guante", g.atril.x + 120, g.atril.y + 100, 0.75).setDepth(52).setAlpha(0));
        this.M.guante.setOrigin(0.5, 0.15);
    };
    P.ponerGuante = function (ids) {
        var self = this, g = L.guante;
        var lista = ids.map(function (id, i) { var o = self.crearObj(id, g.mesa[i], g.yMesa, 0.46); o.frotado = 0; o.escaneado = false; self.velar(o); return o; });
        this.tw({ targets: this.M.guante, alpha: 1, duration: 500 });
        return this.entranObjs(lista);
    };
    /** Apariencia neutra: una silueta gris encima del dibujo, que se desvanece al frotar. */
    P.velar = function (o) {
        var v = this.add.image(0, 0, o.im.texture.key).setScale(o.im.scaleX);
        v.setTint(0xa3acbd);
        if (Phaser.TintModes && v.setTintMode) v.setTintMode(Phaser.TintModes.FILL); else if (v.setTintFill) v.setTintFill(0xa3acbd);
        v.setAlpha(0.78);
        o.cont.add(v);
        o.velo = v;
    };
    P.alAtril = function (o) {
        var self = this, g = L.guante, M = this.M;
        if (M.actual && M.actual !== o) { var viejo = M.actual; viejo.ocupado = false; this.volver(viejo); }
        M.actual = o; o.ocupado = true; M.estela = [];
        sonar("escaneo");
        o.cont.setDepth(40);
        return this.tw({ targets: o.cont, x: g.atril.x, y: g.atril.y, scale: 1.05, duration: 420, ease: "Back.easeOut" });
    };
    P.selloEn = function (x, y) {
        var g = L.guante, que = null;
        ["liso", "rugoso"].forEach(function (k) { if (dist(x, y, g.sellos[k].x, g.sellos[k].y) < g.rSello + 10) que = k; });
        return que;
    };
    GESTOS.guante = {
        bajar: function (x, y, p) {
            var g = L.guante, M = this.M;
            var s = this.selloEn(x, y);
            if (s) { p.sello = s; return; }
            if (M.actual && dist(x, y, g.atril.x, g.atril.y) < g.atril.r + 40) { p.frota = true; M.estela = [{ x: x, y: y, t: this.t }]; return; }
            var o = this.objEn(x, y, 80);
            if (o && o !== M.actual) { p.lleva = true; this.alAtril(o); }
        },
        mover: function (x, y, p, dx, dy) {
            if (!p.frota) return;
            var g = L.guante, M = this.M, o = M.actual;
            if (!o || dist(x, y, g.atril.x, g.atril.y) > g.atril.r + 70) return;
            var d = Math.sqrt(dx * dx + dy * dy);
            o.frotado += d;
            M.viaje += d;
            var meta = Number(S.reto.frotarPx) || 350, k = clamp(o.frotado / meta, 0, 1);
            if (o.velo) o.velo.setAlpha(0.78 * (1 - k));
            if (o.clase === "liso") {
                M.estela.push({ x: x, y: y, t: this.t });
                if (M.estela.length > 40) M.estela.shift();
                if (M.viaje > 60) { M.viaje = 0; sonar("frote"); }
                if (Math.random() < 0.15) this.chispas(x, y, 1, "chispa", [0xffffff, 0xa5d8ff], { vel: 40, g: 0, vida: 0.5, s: 0.3, add: true });
            } else if (M.viaje > 32) {
                M.viaje = 0;
                sonar("pulsoRugoso");
                this.chispas(x, y, 3, "punto", [0xffa94d, 0xffffff, 0xffd8a8], { vel: 70, g: 0, vida: 0.45, s: 0.35, add: true });
                this.chispas(x, y + 10, 2, "grano", [0x868e96, 0xffd8a8], { vel: 90, g: 300, vida: 0.5, s: 0.5 });
                o.cont.x = g.atril.x + (Math.random() - 0.5) * 6; o.cont.y = g.atril.y + (Math.random() - 0.5) * 4;
            }
            if (!o.escaneado && k >= 1) {
                o.escaneado = true;
                if (o.velo) o.velo.setAlpha(0);
                sonar("escaneo");
                M.pulsoSellos = 1;
                if (o.clase === "liso") {
                    var b = this.img("brillo", o.cont.x - 110, o.cont.y, 1.1).setDepth(42).setAlpha(0.9).setBlendMode(Phaser.BlendModes.ADD);
                    this.tw({ targets: b, x: o.cont.x + 110, alpha: 0, duration: 650, onComplete: function () { b.destroy(); } });
                } else this.chispas(o.cont.x, o.cont.y, 16, "grano", [0xffa94d, 0x868e96, 0xffd8a8], { vel: 200, g: 260, vida: 0.8, s: 0.6 });
                emitir("escaneado", { id: o.id });
            }
        },
        subir: function (x, y, p) {
            if (p.sello && this.selloEn(x, y) === p.sello) return this.elegirSello(p.sello);
        }
    };
    P.elegirSello = function (clase) {
        var self = this, M = this.M, o = M.actual, s = M.sellos[clase];
        if (!o) { this.tw({ targets: s.im, angle: 10, duration: 90, yoyo: true, repeat: 1 }); this.objs.forEach(function (k) { if (!k.hecho) self.tw({ targets: k.cont, y: k.y0 - 14, duration: 160, yoyo: true }); }); return; }
        if (!o.escaneado) {
            this.tw({ targets: s.im, angle: -10, duration: 90, yoyo: true, repeat: 1 });
            this.tw({ targets: M.guante, scale: 0.9 / kz("guante"), duration: 160, yoyo: true, repeat: 1 });
            emitir("frotaPrimero", { voz: { texto: S.reto.frotaPrimero, quien: "zoe" } });
            return;
        }
        var res = R.evaluar(this.estadoReto, o.id, clase);
        var copia = this.img("sello-" + clase, s.x, s.y, 1).setDepth(60);
        if (res.tipo === "acierto") {
            o.hecho = true; M.actual = null;
            var slot = M.slots[o.clase]++, g = L.guante;
            var anim = this.tw({ targets: copia, x: o.cont.x + 50, y: o.cont.y - 50, scale: 0.55 / kz("sello-" + clase), duration: 360, ease: "Sine.easeIn" }).then(function () {
                sonar("sello");
                self.onomato("¡Pum!", o.cont.x, o.cont.y - 120, "#ffffff", clase === "liso" ? "#1864ab" : "#a63e00");
                self.onda(o.cont.x, o.cont.y, clase === "liso" ? AZUL : NARANJA, 1.6);
                // la marquita del sello se queda pegada al objeto
                copia.destroy();
                var marca = self.img("sello-" + clase, 86, -86, 0.8);
                o.cont.add(marca);
                return sleep(250);
            }).then(function () {
                var destino = { x: g.xRepisa[slot % 2], y: g.repisa[o.clase] - 44 };
                return self.tw({ targets: o.cont, x: destino.x, y: destino.y, scale: 0.4, duration: 600, ease: "Back.easeOut" });
            }).then(function () {
                M.vitrina[o.clase] = 1;
                if (o.clase === "liso") { sonar("chispitas"); self.chispas(o.cont.x, o.cont.y, 12, "chispa", [0xffffff, 0xa5d8ff], { vel: 160, g: 0, vida: 0.7, s: 0.4, add: true }); }
                else { sonar("piedra"); self.chispas(o.cont.x, o.cont.y + 30, 12, "grano", [0xffa94d, 0xffd8a8], { vel: 150, g: 320, vida: 0.7, s: 0.6 }); self.sacudir(o.cont, 300, 4); }
            });
            emitir("correcto", { id: o.id, completo: res.completo, n: res.n, total: res.total, anim: anim, voz: voz(o.clase === "liso" ? S.reto.aciertoLiso : S.reto.aciertoRugoso) });
            return anim;
        }
        // el sello rebota sin marcar; el objeto se queda en el atril para frotarlo otra vez
        sonar("selloRebota");
        var reb = this.tw({ targets: copia, x: o.cont.x + 60, y: o.cont.y - 40, scale: 0.6 / kz("sello-" + clase), duration: 320, ease: "Sine.easeIn" })
            .then(function () { self.onda(o.cont.x + 60, o.cont.y - 40, 0xffd43b, 1); return self.tw({ targets: copia, x: s.x, y: s.y, scale: 1 / kz("sello-" + clase), angle: 360, duration: 520, ease: "Back.easeOut" }); })
            .then(function () { copia.destroy(); });
        this.duda(o);
        this.tw({ targets: M.guante, alpha: 0.3, duration: 150, yoyo: true, repeat: 2 });
        emitir("incorrecto", { id: o.id, rechazos: res.rechazos, veces: res.veces, voz: voz(S.reto.rechazo) });
        return reb;
    };
    P.dibujarGuante = function (dt) {
        var g = this.gBase, f = this.gFx, M = this.M, G2 = L.guante, a = G2.atril, self = this;
        g.clear(); f.clear();
        ledsLab(g, this.t);
        var tit = 0.75 + 0.25 * Math.sin(this.t * 9) * Math.sin(this.t * 2.3);
        g.fillStyle(0xfff3bf, 0.2 * tit); g.fillEllipse(640, 118, 170, 44);
        for (var n = 0; n < 3; n++) {
            var rr = a.r + 20 + n * 12, ini = this.t * (0.8 - n * 0.55) + n * 2;
            g.lineStyle(3.5 - n * 0.8, n === 1 ? 0xffffff : 0xb197fc, 0.6 - n * 0.14);
            g.beginPath(); g.arc(a.x, a.y, rr, ini, ini + 1.6 + n * 0.4); g.strokePath();
            g.beginPath(); g.arc(a.x, a.y, rr, ini + Math.PI, ini + Math.PI + 0.9); g.strokePath();
        }
        var sy = Math.sin(this.t * 1.8) * (a.r - 24), half = Math.sqrt(Math.max(0, a.r * a.r - sy * sy)) - 12;
        g.lineStyle(8, 0xe5dbff, M.actual ? 0.3 : 0.15); g.lineBetween(a.x - half, a.y + sy, a.x + half, a.y + sy);
        g.lineStyle(2.5, 0xffffff, M.actual ? 0.7 : 0.35); g.lineBetween(a.x - half, a.y + sy, a.x + half, a.y + sy);
        // repisas que se encienden
        ["liso", "rugoso"].forEach(function (k) {
            M.vitrina[k] = Math.max(0, (M.vitrina[k] || 0) - dt * 0.8);
            if (M.vitrina[k] > 0) { g.fillStyle(k === "liso" ? 0xa5d8ff : 0xffa94d, M.vitrina[k] * 0.45); g.fillRoundedRect(G2.vitrina.x0 + 6, G2.repisa[k] - 110, G2.vitrina.x1 - G2.vitrina.x0 - 12, 128, 12); }
        });
        // atril que respira (más fuerte si hay objeto)
        var pul = 0.5 + 0.5 * Math.sin(this.t * 3);
        g.lineStyle(6, 0xe5dbff, (M.actual ? 0.6 : 0.25) + pul * 0.2); g.strokeCircle(a.x, a.y, a.r + 8 + pul * 4);
        // sellos que laten cuando el objeto ya se escaneó
        M.pulsoSellos = M.actual && M.actual.escaneado ? 1 : Math.max(0, M.pulsoSellos - dt);
        ["liso", "rugoso"].forEach(function (k) {
            var s = M.sellos[k]; if (!s) return;
            var k2 = 1 + M.pulsoSellos * 0.07 * Math.sin(self.t * 7 + (k === "liso" ? 0 : 1.5));
            s.im.setScale(k2 / kz("sello-" + k));
            if (M.pulsoSellos > 0) { g.lineStyle(6, k === "liso" ? 0x74c0fc : 0xffa94d, 0.5 * M.pulsoSellos); g.strokeCircle(s.x, s.y, G2.rSello + 10 + Math.sin(self.t * 7) * 4); }
        });
        // el guante sigue al dedo (con inercia en lo liso y a saltitos en lo rugoso)
        var gu = M.guante, p = this.puntero;
        if (gu) {
            var tx, ty;
            if (p && p.frota && M.actual) { tx = p.x; ty = p.y; }
            else { tx = a.x + 130 + Math.sin(this.t * 1.5) * 8; ty = a.y + 90 + Math.cos(this.t * 2) * 6; }
            var liso = M.actual && M.actual.clase === "liso";
            var k = p && p.frota ? (liso ? 0.18 : 0.5) : 0.08;
            gu.x += (tx - gu.x) * k; gu.y += (ty - gu.y) * k;
            if (p && p.frota && M.actual && !liso) { gu.x += (Math.random() - 0.5) * 6; gu.y += (Math.random() - 0.5) * 6; }
        }
        // cinta de luz continua (liso): se desvanece sola
        var vivos = M.estela.filter(function (q) { return self.t - q.t < 0.7; });
        M.estela = vivos;
        if (vivos.length > 1 && M.actual && M.actual.clase === "liso") {
            for (var i = 1; i < vivos.length; i++) {
                var e = 1 - (self.t - vivos[i].t) / 0.7;
                f.lineStyle(16 * e + 2, 0xa5d8ff, 0.45 * e); f.lineBetween(vivos[i - 1].x, vivos[i - 1].y, vivos[i].x, vivos[i].y);
                f.lineStyle(5 * e + 1, 0xffffff, 0.9 * e); f.lineBetween(vivos[i - 1].x, vivos[i - 1].y, vivos[i].x, vivos[i].y);
            }
        }
        // barra de escaneo bajo el atril
        if (M.actual) {
            var meta = Number(S.reto.frotarPx) || 350, kk = clamp(M.actual.frotado / meta, 0, 1);
            g.fillStyle(0x1c1446, 0.7); g.fillRoundedRect(a.x - 110, a.y + a.r + 18, 220, 18, 9);
            g.fillStyle(kk >= 1 ? 0x69db7c : 0xb197fc, 1); g.fillRoundedRect(a.x - 108, a.y + a.r + 20, 216 * kk, 14, 7);
        }
    };
    P.celebrarGuante = function () {
        var self = this, G2 = L.guante;
        sonar("completo");
        this.M.vitrina.liso = 1.4; this.M.vitrina.rugoso = 1.4;
        this.objs.forEach(function (o, i) { setTimeout(function () { if (escena) { self.tw({ targets: o.cont, scale: 0.48, duration: 200, yoyo: true }); self.chispas(o.cont.x, o.cont.y, 10, "estrellita", CONFETI, { vel: 180, g: 120, vida: 0.9, s: 0.4 }); } }, i * 200); });
        // la lámpara barre la vitrina de lado a lado
        var haz = this.img("resplandor", G2.vitrina.x0, (G2.vitrina.y0 + G2.vitrina.y1) / 2, 2.4).setDepth(48).setAlpha(0.6).setBlendMode(Phaser.BlendModes.ADD);
        return this.tw({ targets: haz, x: G2.vitrina.x1, duration: 900, yoyo: true, ease: "Sine.easeInOut", onComplete: function () { haz.destroy(); } }).then(function () { return sleep(400); });
    };

    // ================================================================== ACTIVIDAD 3: el parque

    P.montarParque = function () {
        var self = this, p = L.parque;
        this.M = { huecos: [], hover: null, faroles: 0, tramos: [] };
        p.tramosT.forEach(function (t) { var q = enTobogan(t); self.M.huecos.push({ tipo: "liso", x: q.x, y: q.y - 6, t: t, o: null, luz: 0, cierra: 0 }); });
        p.agarres.forEach(function (a) { self.M.huecos.push({ tipo: "rugoso", x: a.x, y: a.y, o: null, luz: 0, cierra: 0 }); });
        this.cosa(this.img("cojin", p.cojin.x, p.cojin.y, 1).setDepth(8));
        this.M.canica = this.cosa(this.img("canica", p.P0.x, p.P0.y - 20, 0.8).setDepth(46).setAlpha(0));
        this.M.nubes = [[120, 44, 0.75, 9], [620, 70, 0.55, 6], [1000, 40, 0.65, 11]].map(function (n) { var im = self.cosa(self.add.image(n[0], n[1], "nube-parque").setDepth(1).setScale(n[2]).setAlpha(0.9)); im.v = n[3]; return im; });
        this.M.mariposas = [{ x: 300, y: 480, f: 0, c: 0xf783ac }, { x: 700, y: 440, f: 2.5, c: 0xffd43b }];
        this.lumi.setPosition(p.casa.x, p.casa.y).setVisible(true).setAlpha(1).setAngle(0).setScale(1);
        this.calzar(null);
    };
    P.ponerParque = function (ids) {
        var self = this, p = L.parque;
        var lista = ids.map(function (id, i) { return self.crearObj(id, p.mesa[i], p.yMesa, 0.46); });
        return this.entranObjs(lista);
    };
    P.huecoCerca = function (x, y) {
        var r = Number(S.reto.imanPx) || 95, mejor = null;
        this.M.huecos.forEach(function (h) { if (h.o) return; var d = dist(x, y, h.x, h.y); if (d < r) { r = d; mejor = h; } });
        return mejor;
    };
    GESTOS.parque = {
        bajar: function (x, y, p) { if (!this.M.ocupado) agarrar.call(this, x, y, p); },
        mover: function (x, y, p) {
            if (!p.o) return;
            var o = p.o;
            o.cont.x = clamp(x + p.dx, 40, W - 40); o.cont.y = clamp(y + p.dy, 40, H - 30);
            var h = this.huecoCerca(o.cont.x, o.cont.y);
            if (h && h !== this.M.hover) sonar("iman");
            this.M.hover = h;
            // imán suave: el objeto se estira hacia el hueco
            if (h) { o.cont.x = lerp(o.cont.x, h.x, 0.3); o.cont.y = lerp(o.cont.y, h.y, 0.3); }
        },
        subir: function (x, y, p) {
            var o = p.o, h = this.M.hover;
            this.M.hover = null;
            if (!o) return;
            if (p.mov < 14) { this.explorar(o); return this.volver(o, 300); }
            if (!h) { sonar("soltar"); return this.volver(o); }
            return this.probarHueco(o, h);
        }
    };
    P.canicaPor = function (hasta, ms) {
        var self = this, c = this.M.canica;
        c.setAlpha(1);
        sonar("rodar");
        return this.anim(ms || 1100, function (t) {
            var q = enTobogan(t * hasta); c.x = q.x; c.y = q.y - 22; c.angle = -t * 720;
            if (Math.random() < 0.5) self.fantasma(c, c.x, c.y, c.scaleX, c.angle);
            if (Math.random() < 0.5) self.chispas(c.x, c.y, 1, "chispa", [0xffffff, 0xa5d8ff], { vel: 40, g: 0, vida: 0.5, s: 0.3, add: true });
        }, hasta >= 1 ? "Quad.easeIn" : "Cubic.easeOut");
    };
    P.lumiSalto = function (x, y, ms, alto) {
        var self = this, lu = this.lumi, x0 = lu.x, y0 = lu.y;
        return this.anim(ms || 500, function (t) { lu.x = lerp(x0, x, t); lu.y = lerp(y0, y, t) - Math.sin(t * Math.PI) * (alto || 60); lu.cuerpo.scaleY = (0.62 / kz("lumi")) * (1 + Math.sin(t * Math.PI) * 0.08); }, "Sine.easeInOut")
            .then(function () { lu.cuerpo.setScale(0.62 / kz("lumi")); return self; });
    };
    P.probarHueco = function (o, h) {
        var self = this, p = L.parque, M = this.M;
        o.ocupado = true;
        M.ocupado = true;
        var libre = function () { M.ocupado = false; };
        var res = R.evaluar(this.estadoReto, o.id, h.tipo);
        var poner = this.tw({ targets: o.cont, x: h.x, y: h.y, scale: 0.36, duration: 260, ease: "Back.easeOut" });
        sonar("soltar");
        if (res.tipo === "acierto") {
            o.hecho = true; h.o = o; h.luz = 1.5;
            o.cont.setDepth(h.tipo === "liso" ? 12 : 30);
            var anim = poner.then(function () {
                sonar("encaje");
                if (h.tipo === "liso") {
                    M.tramos.push(h);
                    self.chispas(h.x, h.y, 14, "chispa", [0xffffff, 0xa5d8ff, 0x74c0fc], { vel: 180, g: 60, vida: 0.8, s: 0.4, add: true });
                    self.onomato("¡Fiiiu!", h.x + 40, h.y - 70, "#e7f5ff", "#1864ab");
                    return self.canicaPor(1, 1200).then(function () { self.chispas(p.P2.x, p.P2.y - 20, 10, "estrellita", [0xffffff, 0xa5d8ff], { vel: 160, g: 200, vida: 0.7, s: 0.4 }); self.M.canica.setAlpha(0); });
                }
                // agarre: Lumi sube, se agarra firme y vuelve a su casa
                return self.lumiSalto(h.x + 10, h.y + 64, 520, 80).then(function () {
                    sonar("agarre");
                    self.onomato("¡Toc, firme!", h.x - 20, h.y - 70, "#fff4e6", "#a63e00");
                    self.chispas(h.x, h.y, 12, "estrellita", [0xffd43b, 0xffe8cc], { vel: 150, g: 200, vida: 0.7, s: 0.4 });
                    return sleep(380);
                }).then(function () { return self.lumiSalto(p.casa.x, p.casa.y, 560, 70); });
            }).then(libre, libre);
            emitir("correcto", { id: o.id, completo: res.completo, n: res.n, total: res.total, anim: anim, voz: voz(h.tipo === "liso" ? S.reto.aciertoLiso : S.reto.aciertoRugoso) });
            return anim;
        }
        h.cierra = 1;
        var vuelta = poner.then(function () {
            if (h.tipo === "rugoso") {
                // liso en la pared: Lumi intenta agarrarse y resbala al cojín
                return self.lumiSalto(h.x + 10, h.y + 64, 520, 80).then(function () {
                    sonar("resbalon");
                    self.onomato("¡Ziuuu!", h.x - 30, h.y - 50, "#e7f5ff", "#1864ab");
                    return self.anim(620, function (t) { self.lumi.y = lerp(h.y + 64, p.cojin.y - 6, t * t); self.lumi.angle = Math.sin(t * 12) * 12; });
                }).then(function () {
                    sonar("cojin"); self.lumi.angle = 0;
                    self.chispas(p.cojin.x, p.cojin.y - 10, 10, "punto", [0xffdeeb, 0xffffff], { vel: 160, g: 120, vida: 0.6, s: 0.4 });
                    return self.lumiSalto(p.casa.x, p.casa.y, 520, 50);
                });
            }
            // rugoso en el tobogán: la canica se traba en ese tramo
            return self.canicaPor(h.t - 0.04, 760).then(function () {
                sonar("friccion");
                self.onomato("¡Trrr!", h.x + 30, h.y - 60, "#fff4e6", "#d9480f");
                self.onda(h.x, h.y, NARANJA, 1.2);
                return Promise.all([self.sacudir(o.cont, 460, 8), self.sacudir(self.M.canica, 460, 6)]);
            }).then(function () { return self.tw({ targets: self.M.canica, alpha: 0, duration: 260 }); });
        }).then(function () {
            self.duda(o);
            return self.volver(o, 600);
        }).then(libre, libre);
        emitir("incorrecto", { id: o.id, rechazos: res.rechazos, veces: res.veces, voz: voz(S.reto.rechazo) });
        return vuelta;
    };
    P.dibujarParque = function (dt) {
        var g = this.gBase, M = this.M, self = this, pul = 0.5 + 0.5 * Math.sin(this.t * 4);
        g.clear();
        (M.nubes || []).forEach(function (n) { n.x += n.v * dt; if (n.x > W + 160) n.x = -160; });
        (M.mariposas || []).forEach(function (m, i) {
            m.f += dt;
            var mx = m.x + Math.sin(m.f * 0.6 + i) * 120, my = m.y + Math.sin(m.f * 1.3) * 40, al = Math.abs(Math.sin(m.f * 14));
            g.fillStyle(m.c, 0.95); g.fillEllipse(mx - 6 * al - 1, my, 12 * al + 3, 15); g.fillEllipse(mx + 6 * al + 1, my, 12 * al + 3, 15);
            g.fillStyle(0xffffff, 0.6); g.fillEllipse(mx - 5 * al - 1, my - 3, 5 * al + 1, 5); g.fillEllipse(mx + 5 * al + 1, my - 3, 5 * al + 1, 5);
            g.fillStyle(0x343a40, 1); g.fillRect(mx - 1, my - 7, 2.5, 14);
        });
        // faroles
        if (M.faroles > 0) [70, 470, 820, 1240].forEach(function (fx) { g.fillStyle(0xffe066, 0.35 * M.faroles); g.fillCircle(fx, 370, 46); g.fillStyle(0xfff3bf, M.faroles); g.fillCircle(fx, 370, 14); });
        // tramos ya puestos: brillan sobre el tobogán
        M.tramos.forEach(function (h) { var a = enTobogan(h.t - 0.08), b = enTobogan(h.t + 0.08); g.lineStyle(40, 0xe7f5ff, 0.45 + 0.2 * pul); g.lineBetween(a.x, a.y, h.x, h.y); g.lineBetween(h.x, h.y, b.x, b.y); });
        M.huecos.forEach(function (h) {
            h.luz = Math.max(0, h.luz - dt); h.cierra = Math.max(0, h.cierra - dt * 1.4);
            var col = h.tipo === "liso" ? 0x74c0fc : 0xffd8a8;
            if (h.o) { if (h.luz > 0) { g.fillStyle(col, 0.5 * h.luz); g.fillCircle(h.x, h.y, 60); } return; }
            var hov = M.hover === h ? 1 : 0;
            g.fillStyle(0x0b1c3d, 0.35); g.fillCircle(h.x, h.y, 44);
            g.lineStyle(5 + hov * 3, h.cierra > 0 ? 0xff6b6b : hov ? 0xffffff : col, h.cierra > 0 ? 0.9 : 0.5 + pul * 0.4);
            g.strokeCircle(h.x, h.y, 44 + hov * 10 + pul * 3 - h.cierra * 12);
            if (hov) { g.fillStyle(col, 0.3); g.fillCircle(h.x, h.y, 56); }
        });
    };
    P.celebrarParque = function () {
        var self = this, p = L.parque, M = this.M;
        var agarres = M.huecos.filter(function (h) { return h.tipo === "rugoso"; }).sort(function (a, b) { return b.y - a.y; });
        sonar("completo");
        this.tw({ targets: M, faroles: 1, duration: 900 });
        var paso = Promise.resolve();
        agarres.forEach(function (h) { paso = paso.then(function () { return self.lumiSalto(h.x + 10, h.y + 64, 480, 70); }).then(function () { sonar("agarre"); return sleep(120); }); });
        return paso.then(function () { return self.lumiSalto(p.pared.x1 - 60, p.pared.y0 - 22, 520, 60); })
            .then(function () { return self.tw({ targets: self.lumi, x: p.P0.x + 6, duration: 900, ease: "Sine.easeInOut" }); })
            .then(function () {
                sonar("fiuuDing");
                return self.anim(1300, function (t) {
                    var q = enTobogan(t); self.lumi.x = q.x; self.lumi.y = q.y - 8; self.lumi.angle = -18;
                    if (Math.random() < 0.5) self.fantasma(self.lumi.cuerpo, q.x, q.y - 60, self.lumi.cuerpo.scaleX, -18, 0xa5d8ff);
                    self.chispas(q.x, q.y - 30, 1, "estrellita", [0xffffff, 0xa5d8ff, 0xffd43b], { vel: 50, g: 0, vida: 0.6, s: 0.3, add: true });
                }, "Quad.easeIn");
            }).then(function () {
                self.lumi.angle = 0;
                self.chispas(p.P2.x, p.P2.y - 30, 30, "estrellita", CONFETI, { vel: 320, g: 260, vida: 1.2, s: 0.5 });
                return self.lumiSalto(p.P2.x + 60, 632, 420, 50);
            }).then(function () { return sleep(500); });
    };

    // ================================================================== ACTIVIDAD 4: el viaje de Lumi

    P.montarViaje = function () {
        var self = this, v = L.viaje;
        this.M = { tramos: [], actual: 0, estelas: [], estrella: 0, estrellaObj: 0, ocupado: false, flores: [] };
        // estrellitas del cielo que parpadean
        this.M.cielo = [];
        for (var i = 0; i < 26; i++) this.M.cielo.push(this.cosa(this.img("estrellita", 40 + Math.random() * 1200, 40 + Math.random() * 300, 0.18 + Math.random() * 0.2).setDepth(2).setTint(0xfff3bf).setAlpha(0.4)));
        this.M.estrellaIm = this.cosa(this.img("estrella", v.estrella.x, v.estrella.y, 0.62).setDepth(20).setTint(0x7d8594));
        this.M.halo = this.cosa(this.img("resplandor", v.estrella.x, v.estrella.y, 1.6).setDepth(19).setTint(0xffe066).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD));
        this.M.botones = {};
        ["patines", "botas"].forEach(function (k) {
            var b = v.botones[k];
            var tx = self.textures.get("boton-" + k).getSourceImage(), fondo = self.cosa(self.add.image(b.x, b.y, "boton-" + k).setOrigin(0.5, (tx.width / 2) / tx.height).setDepth(34));
            var ic = self.cosa(self.img(k, b.x, b.y - 10, 0.58).setDepth(35));
            var et = self.cosa(self.texto(b.x, b.y + 30, k === "patines" ? "PATINES" : "BOTAS", 17, "#ffffff", "#0b2545").setDepth(36));
            self.M.botones[k] = { fondo: fondo, ic: ic, et: et, x: b.x, y: b.y };
        });
        this.lumi.setPosition(v.inicio.x, v.inicio.y).setVisible(true).setAlpha(1).setAngle(0).setScale(1);
        this.calzar(null);
    };
    P.ponerViaje = function (ids) {
        var self = this, v = L.viaje;
        this.M.tramos = ids.map(function (id, i) {
            var f = S.fichas[id] || {}, key = "tramo-" + id;
            self.lienzoTex(key, pintarTramo(id, f));
            var x0 = v.x0 + i * v.ancho, xc = x0 + v.ancho / 2;
            var im = self.cosa(self.add.image(xc, v.y, key).setDepth(10).setAlpha(0));
            var icoKey = "obj-" + f.icono;
            var ic = self.textures.exists(icoKey) ? self.cosa(self.img(icoKey, xc, L.viaje.yIcono, 0.26).setDepth(11).setAlpha(0)) : null;
            return { id: id, clase: R.claseDe(S.fichas, id), x0: x0, x1: x0 + v.ancho, xc: xc, im: im, ic: ic, hecho: false };
        });
        this.estadoReto.orden = ids.slice();
        this.M.actual = 0;
        return Promise.all(this.M.tramos.map(function (t, i) {
            t.im.y = v.y + 60;
            return sleep(i * 180).then(function () { sonar("aparece"); return Promise.all([self.tw({ targets: t.im, y: v.y, alpha: 1, duration: 520, ease: "Back.easeOut" }), t.ic ? self.tw({ targets: t.ic, alpha: 1, duration: 520 }) : null]); });
        }));
    };
    P.botonEn = function (x, y) {
        var v = L.viaje, que = null;
        ["patines", "botas"].forEach(function (k) { if (dist(x, y, v.botones[k].x, v.botones[k].y) < v.rBoton + 12) que = k; });
        return que;
    };
    GESTOS.viaje = {
        bajar: function (x, y, p) { p.boton = this.botonEn(x, y); if (p.boton) { var b = this.M.botones[p.boton]; this.tw({ targets: [b.fondo], scale: 0.9, duration: 90, yoyo: true }); } },
        subir: function (x, y, p) { if (p.boton && this.botonEn(x, y) === p.boton) return this.elegirCalzado(p.boton); }
    };
    P.elegirCalzado = function (que) {
        var self = this, M = this.M, v = L.viaje;
        if (M.ocupado || M.actual >= M.tramos.length) return;
        var tr = M.tramos[M.actual];
        M.ocupado = true;
        this.calzar(que);
        sonar("agarrar");
        var destino = que === "patines" ? "liso" : "rugoso";
        var res = R.evaluar(this.estadoReto, tr.id, destino);
        var lu = this.lumi, y = v.inicio.y;
        if (res.tipo === "acierto") {
            tr.hecho = true;
            var anim;
            if (tr.clase === "liso") {
                sonar("deslizar");
                M.estelas.push({ x0: tr.x0, x1: tr.x0, y: v.y - v.alto / 2 - 4 });
                var est = M.estelas[M.estelas.length - 1];
                var xs = lu.x;
                anim = this.anim(1100, function (t) {
                    lu.x = lerp(xs, tr.x1, t); lu.y = y; lu.angle = -8; est.x1 = lu.x;
                    if (Math.random() < 0.45) self.fantasma(lu.cuerpo, lu.x, lu.y - 62, lu.cuerpo.scaleX, -8, 0xa5d8ff);
                    if (Math.random() < 0.7) self.chispas(lu.x - 20, lu.y - 10, 1, "chispa", [0xffffff, 0xa5d8ff, 0xffd43b], { vel: 50, g: 0, vida: 0.6, s: 0.32, add: true });
                }, "Sine.easeInOut").then(function () { lu.angle = 0; sonar("fiuuDing"); });
            } else {
                var x0 = lu.x, paso = Promise.resolve();
                [0, 1, 2].forEach(function (k) {
                    paso = paso.then(function () {
                        var xa = lerp(x0, tr.x1, k / 3), xb = lerp(x0, tr.x1, (k + 1) / 3);
                        return self.anim(320, function (t) { lu.x = lerp(xa, xb, t); lu.y = y - Math.sin(t * Math.PI) * 22; }, "Sine.easeInOut").then(function () {
                            sonar("pasoFirme");
                            self.chispas(lu.x, y + 4, 4, "grano", [0xffd8a8, 0xadb5bd], { vel: 90, g: 300, vida: 0.4, s: 0.5 });
                            var fl = self.cosa(self.img("flor", lu.x - 8, v.y + v.alto / 2 + 6, 0.1).setDepth(12).setTint(CONFETI[(M.flores.length) % CONFETI.length]));
                            M.flores.push(fl);
                            self.tw({ targets: fl, scale: 0.55 / kz("flor"), duration: 320, ease: "Back.easeOut" });
                        });
                    });
                });
                anim = paso;
            }
            anim = anim.then(function () {
                self.calzar(null);
                M.actual++;
                self.tw({ targets: M, estrella: M.actual / M.tramos.length, duration: 600 });
                sonar("estrella");
                self.chispas(v.estrella.x, v.estrella.y, 10, "estrellita", [0xffe066, 0xffffff], { vel: 160, g: 0, vida: 0.7, s: 0.35, add: true });
                M.ocupado = false;
            });
            emitir("correcto", { id: tr.id, completo: res.completo, n: res.n, total: res.total, anim: anim, voz: voz(tr.clase === "liso" ? S.reto.aciertoLiso : S.reto.aciertoRugoso) });
            return anim;
        }
        // calzado equivocado: Lumi se queda al inicio del mismo tramo
        var xi = lu.x, vuelta;
        if (que === "patines") {
            vuelta = this.anim(480, function (t) { lu.x = xi + t * 40; }, "Cubic.easeOut").then(function () {
                sonar("friccion");
                self.onomato("¡Crrr!", lu.x + 20, lu.y - 110, "#fff4e6", "#d9480f");
                self.chispas(lu.x + 10, y + 4, 12, "grano", [0xffd8a8, 0xadb5bd, 0x868e96], { vel: 150, g: 280, vida: 0.7, s: 0.6 });
                return Promise.all([self.sacudir(tr.im, 450, 6), self.sacudir(lu, 450, 4)]);
            });
        } else {
            vuelta = this.anim(560, function (t) { lu.x = xi + t * 60; lu.angle = t * 360; lu.y = y - Math.sin(t * Math.PI) * 18; }, "Sine.easeIn").then(function () {
                lu.angle = 0;
                sonar("resbalon");
                self.onomato("¡Ziuuu!", lu.x + 20, lu.y - 110, "#e7f5ff", "#1864ab");
                self.onda(lu.x, y, AZUL, 1);
            });
        }
        vuelta = vuelta.then(function () { return self.tw({ targets: lu, x: xi, y: y, duration: 500, ease: "Sine.easeInOut" }); })
            .then(function () { self.calzar(null); M.ocupado = false; });
        emitir("incorrecto", { id: tr.id, rechazos: res.rechazos, veces: res.veces, voz: voz(que === "patines" ? S.reto.rechazoPatines : S.reto.rechazoBotas) });
        return vuelta;
    };
    P.dibujarViaje = function (dt) {
        var g = this.gBase, M = this.M, v = L.viaje, self = this, pul = 0.5 + 0.5 * Math.sin(this.t * 4);
        g.clear();
        // rayos que giran detrás de la estrella (más fuertes cuanto más encendida)
        var e = clamp(M.estrellaObj, 0, 1.3), rot = this.t * 0.4, sx = v.estrella.x, sy = v.estrella.y;
        g.fillStyle(0xffe066, 0.07 + 0.2 * Math.min(1, e));
        for (var n = 0; n < 10; n++) { var an = rot + n * Math.PI / 5, l = 140 + 50 * e; g.fillTriangle(sx, sy, sx + Math.cos(an - 0.09) * l, sy + Math.sin(an - 0.09) * l, sx + Math.cos(an + 0.09) * l, sy + Math.sin(an + 0.09) * l); }
        // estrella fugaz de vez en cuando
        var fz = M.fugaz || (M.fugaz = { t: 0, x: 0, y: 0, vida: 0 });
        fz.t += dt;
        if (fz.vida <= 0 && fz.t > 3.5) { fz.t = 0; fz.vida = 0.9; fz.x = 200 + Math.random() * 600; fz.y = 30 + Math.random() * 110; }
        if (fz.vida > 0) {
            fz.vida -= dt; fz.x += 620 * dt; fz.y += 230 * dt;
            var kf = clamp(fz.vida / 0.9, 0, 1);
            g.lineStyle(8, 0xa5d8ff, 0.3 * kf); g.lineBetween(fz.x, fz.y, fz.x - 70, fz.y - 26);
            g.lineStyle(3, 0xffffff, kf); g.lineBetween(fz.x, fz.y, fz.x - 100, fz.y - 37);
            g.fillStyle(0xffffff, kf); g.fillCircle(fz.x, fz.y, 3);
        }
        M.cielo.forEach(function (s, i) { s.setAlpha(0.25 + 0.35 * (0.5 + 0.5 * Math.sin(self.t * 2 + i)) + M.estrella * 0.3); });
        // estelas que se quedan en el cielo
        M.estelas.forEach(function (e) {
            g.lineStyle(14, 0xa5d8ff, 0.3 + M.estrella * 0.2); g.lineBetween(e.x0, e.y, e.x1, e.y);
            g.lineStyle(4, 0xffffff, 0.85); g.lineBetween(e.x0, e.y, e.x1, e.y);
        });
        // tramo que toca: late
        var tr = M.tramos[M.actual];
        if (tr && !M.ocupado) { g.lineStyle(6, 0xffe066, 0.5 + pul * 0.5); g.strokeRoundedRect(tr.x0 + 2, v.y - v.alto / 2 - 4, v.ancho - 4, v.alto + 8, 14); }
        M.tramos.forEach(function (t) { if (t.hecho) { g.lineStyle(4, 0x69db7c, 0.9); g.strokeRoundedRect(t.x0 + 4, v.y - v.alto / 2 - 2, v.ancho - 8, v.alto + 4, 12); } });
        // botones que respiran cuando se puede elegir
        if (M.botones) ["patines", "botas"].forEach(function (k, i) { var b = M.botones[k]; if (!M.ocupado && tr) b.fondo.setScale(1 + 0.04 * Math.sin(self.t * 5 + i * 1.6)); });
        // la estrella se enciende poco a poco
        M.estrellaObj += (M.estrella - M.estrellaObj) * Math.min(1, dt * 4);
        M.estrellaIm.setTint(mezclaNum(0x7d8594, 0xffffff, clamp(M.estrellaObj, 0, 1)));
        M.halo.setAlpha(0.15 + M.estrellaObj * 0.6 + pul * 0.1 * M.estrellaObj);
        M.estrellaIm.angle = Math.sin(this.t * 1.5) * 6;
    };
    P.celebrarViaje = function () {
        var self = this, v = L.viaje, M = this.M;
        sonar("fanfarria");
        return this.lumiSalto(v.estrella.x - 20, v.estrella.y + 70, 900, 140).then(function () {
            sonar("estrella");
            M.estrella = 1.3;
            self.tw({ targets: M.estrellaIm, scale: 0.85 / kz("estrella"), duration: 400, yoyo: true });
            self.chispas(v.estrella.x, v.estrella.y, 50, "estrellita", CONFETI, { vel: 380, g: 120, vida: 1.4, s: 0.5 });
            self.chispas(v.estrella.x, v.estrella.y, 30, "punto", [0xffffff, 0xffe066], { vel: 260, g: 0, vida: 1, s: 0.4, add: true });
            return sleep(1400);
        });
    };

    // ------------------------------------------------------------------ ciclo de cada actividad

    var MONTAR = { rampa: "montarRampa", guante: "montarGuante", parque: "montarParque", viaje: "montarViaje" };
    var PONER = { rampa: "ponerRampa", guante: "ponerGuante", parque: "ponerParque", viaje: "ponerViaje" };
    var DIBUJAR = { rampa: "dibujarRampa", guante: "dibujarGuante", parque: "dibujarParque", viaje: "dibujarViaje" };
    var CELEBRAR = { rampa: "celebrarRampa", guante: "celebrarGuante", parque: "celebrarParque", viaje: "celebrarViaje" };

    P.limpiar = function () {
        var self = this;
        this.objs.slice().forEach(function (o) { self.quitarObj(o); });
        this.cosas.forEach(function (c) { try { c.destroy(); } catch (e) { /* ya */ } });
        this.cosas = [];
        this.parts.forEach(function (p) { p.im.destroy(); });
        this.parts = [];
        this.gBase.clear(); this.gFx.clear(); this.gTop.clear();
        this.lumi.setVisible(false);
        this.calzar(null);
        this.M = {};
    };
    /** Cambia de escenario con un barrido de luz de izquierda a derecha. */
    P.escenario = function (mec, conBarrido) {
        var self = this;
        var cambiar = function () { self.limpiar(); self.mec = mec; self.fondo.setTexture("fondo-" + mec); self[MONTAR[mec]](); };
        if (!conBarrido) { cambiar(); return Promise.resolve(); }
        sonar("barrido");
        this.barra.setAlpha(1).setX(-200);
        return Promise.all([
            this.tw({ targets: this.barra, x: W + 200, duration: 1100, ease: "Sine.easeInOut" }),
            this.tw({ targets: this.velo, alpha: 0.9, duration: 520, ease: "Sine.easeIn" }).then(function () { cambiar(); return self.tw({ targets: self.velo, alpha: 0, duration: 560, ease: "Sine.easeOut" }); })
        ]).then(function () { self.barra.setAlpha(0); });
    };
    P.cargarReto = function (n, soloEscenario) {
        var self = this;
        S.n = n; S.reto = S.retos[n] || {};
        var mec = S.reto.mecanica || "rampa";
        this.entradaOn = false;
        var paso = this.mec === mec ? Promise.resolve() : this.escenario(mec, this.mec != null);
        return paso.then(function () {
            if (soloEscenario) return;
            if (self.objs.length || (self.M.tramos && self.M.tramos.length)) self.escenario(mec, false);
            // sorteo al empezar la actividad: 4 elementos, sin repetir la combinación de la vez anterior
            var clave = "pednia-liso-" + (S.reto.id || n), anterior = null;
            try { anterior = global.sessionStorage.getItem(clave); } catch (e) { /* sin almacenamiento */ }
            var s = R.sortear(S.reto, S.fichas, Math.random, { previos: S.previos, firmaAnterior: anterior });
            if (s.respaldo) console.warn("[Liso] sorteo de respaldo en " + S.reto.id, s.avisos);
            try { global.sessionStorage.setItem(clave, s.firma); } catch (e) { /* nada */ }
            if (mec !== "viaje") S.previos = s.ids.slice();
            self.sorteo = s;
            self.estadoReto = R.nuevoEstado(S.reto, s.ids, S.fichas);
            self.estado = "presentando";
            return self[PONER[mec]](s.ids);
        });
    };
    P.celebrarReto = function () { this.entradaOn = false; this.estado = "celebrando"; return this[CELEBRAR[this.mec]](); };

    /** Señala lo importante de la actividad (para la instrucción). */
    P.senalar = function (que) {
        var self = this, mec = this.mec, pts = [];
        if (que === "objetos") {
            this.objs.forEach(function (o, i) { setTimeout(function () { if (escena && o.vivo) self.tw({ targets: o.cont, y: o.y0 - 22, duration: 200, yoyo: true, ease: "Sine.easeOut" }); }, i * 120); });
            return sleep(900);
        }
        if (mec === "rampa") pts = [{ x: L.rampa.A.x - 20, y: L.rampa.A.y - 8 }, { x: L.rampa.colector.x, y: L.rampa.colector.y }];
        else if (mec === "guante") pts = [L.guante.atril, L.guante.sellos.liso, L.guante.sellos.rugoso];
        else if (mec === "parque") pts = this.M.huecos.map(function (h) { return { x: h.x, y: h.y }; });
        else pts = [{ x: L.viaje.x0 + L.viaje.ancho / 2, y: L.viaje.y }, L.viaje.estrella];
        pts.forEach(function (p, i) { setTimeout(function () { if (escena) { self.onda(p.x, p.y, 0xffe066, 1.6); sonar("chispa"); } }, i * 260); });
        return sleep(400 + pts.length * 260);
    };

    /** Ayuda visual tras un rato quieto: señala el gesto sin revelar la respuesta. */
    P.ayudaVisual = function () {
        var self = this;
        if (this.mec === "viaje") { ["patines", "botas"].forEach(function (k, i) { var b = self.M.botones[k]; setTimeout(function () { if (escena) self.onda(b.x, b.y, 0xffe066, 1.3); }, i * 300); }); return; }
        if (this.mec === "guante" && this.M.actual) { this.onda(L.guante.atril.x, L.guante.atril.y, 0xffe066, 2.2); return; }
        if (this.mec === "parque") { this.M.huecos.forEach(function (h) { if (!h.o) self.onda(h.x, h.y, 0xffe066, 1.1); }); }
        if (this.mec === "rampa") this.onda(L.rampa.A.x - 20, L.rampa.A.y - 8, 0xffe066, 2);
        this.objs.forEach(function (o, i) { if (!o.hecho && !o.ocupado) setTimeout(function () { if (escena && o.vivo) self.tw({ targets: o.cont, y: o.y0 - 16, duration: 180, yoyo: true }); }, i * 120); });
    };

    // ------------------------------------------------------------------ demo y guías con la mano (no revelan respuestas)

    /** Mueve la mano (y, si se le pasa, un objeto) de un punto a otro en pasos cortos. */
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
    P.demo = function (mano) {
        var self = this, r = L.rampa, id = (S.cfg.demo || {}).objeto || "pluma";
        this.demoCancel = false;
        var o = this.crearObj(id, 450, r.yMesa, 0.5);
        o.clase = "demo";
        var A = r.A;
        return this.entranObjs([o]).then(function () { mano(o.cont.x, o.cont.y, "aparece"); return sleep(600); })
            .then(function () { if (self.demoCancel) return; mano(o.cont.x, o.cont.y, "presiona"); sonar("agarrar"); return sleep(300); })
            .then(function () { return self.manoA(mano, o.cont.x, o.cont.y, A.x, A.y - 34, 1300, "presiona", function (x, y) { o.cont.x = x; o.cont.y = y; }); })
            .then(function () {
                if (self.demoCancel) return;
                mano(A.x + 60, A.y - 120, "viaja");
                sonar("soltar");
                // la pluma ni baja ni se frena: flota despacito sobre la rampa (no enseña la respuesta)
                return self.anim(1600, function (t) { o.cont.x = lerp(A.x, A.x + 70, t); o.cont.y = A.y - 34 - Math.sin(t * Math.PI) * 40; o.cont.angle = Math.sin(t * 10) * 10; });
            })
            .then(function () { return self.tw({ targets: o.cont, alpha: 0, y: o.cont.y - 60, duration: 500 }); })
            .then(function () { self.quitarObj(o); }, function () { self.quitarObj(o); });
    };
    /** Guía corta de las actividades 2 a 4: la mano enseña el gesto con un pompón ajeno a la partida. */
    P.guiaMec = function (mano) {
        var self = this, mec = this.mec, id = (S.cfg.guia || {}).objeto || "pompon";
        this.demoCancel = false;
        if (mec === "guante") {
            var a = L.guante.atril;
            var o = this.crearObj(id, a.x, a.y, 0.9); this.velar(o); o.cont.setAlpha(0);
            var g = this.M.guante;
            return this.tw({ targets: o.cont, alpha: 1, duration: 300 }).then(function () { mano(a.x - 80, a.y, "aparece"); return sleep(400); })
                .then(function () {
                    var paso = Promise.resolve();
                    [[a.x + 80, a.y - 20], [a.x - 80, a.y + 10], [a.x + 80, a.y + 30], [a.x - 60, a.y - 30]].forEach(function (q, i, arr) {
                        paso = paso.then(function () { var prev = i ? arr[i - 1] : [a.x - 80, a.y]; return self.manoA(mano, prev[0], prev[1], q[0], q[1], 400, "presiona", function (x, y) { g.x = x; g.y = y; self.chispas(x, y, 1, "punto", [0xced4da], { vel: 30, g: 0, vida: 0.4, s: 0.3 }); }); });
                    });
                    return paso;
                })
                .then(function () { var s = L.guante.sellos; return self.manoA(mano, a.x - 60, a.y - 30, s.liso.x - 40, s.liso.y + 20, 600); })
                .then(function () { var s = L.guante.sellos; return self.manoA(mano, s.liso.x - 40, s.liso.y + 20, s.rugoso.x - 40, s.rugoso.y + 20, 600); })
                .then(function () { return sleep(400); })
                .then(function () { return self.tw({ targets: o.cont, alpha: 0, duration: 300 }); })
                .then(function () { self.quitarObj(o); }, function () { self.quitarObj(o); });
        }
        if (mec === "parque") {
            var h = this.M.huecos[0], x0 = 640, y0 = 540;
            var q = this.crearObj(id, x0, y0, 0.42); q.clase = "demo"; q.cont.setAlpha(0);
            return this.tw({ targets: q.cont, alpha: 1, duration: 300 }).then(function () { mano(x0, y0, "aparece"); return sleep(400); })
                .then(function () { return self.manoA(mano, x0, y0, h.x + 20, h.y + 10, 1300, "presiona", function (x, y) { q.cont.x = x; q.cont.y = y; self.M.hover = dist(x, y, h.x, h.y) < 110 ? h : null; }); })
                .then(function () { self.M.hover = null; mano(h.x + 60, h.y - 60, "viaja"); return self.tw({ targets: q.cont, x: x0, y: y0, alpha: 0, duration: 700, ease: "Sine.easeInOut" }); })
                .then(function () { self.quitarObj(q); }, function () { self.quitarObj(q); });
        }
        if (mec === "viaje") {
            var v = L.viaje, b = v.botones;
            mano(v.x0 + v.ancho / 2, v.y, "aparece");
            return sleep(700).then(function () { return self.manoA(mano, v.x0 + v.ancho / 2, v.y, b.patines.x, b.patines.y, 700); })
                .then(function () { return sleep(500); })
                .then(function () { return self.manoA(mano, b.patines.x, b.patines.y, b.botas.x, b.botas.y, 600); })
                .then(function () { return sleep(600); });
        }
        return Promise.resolve();
    };

    // ------------------------------------------------------------------ cinemática final del juego

    P.cinematica = function (t) {
        var self = this;
        t = t || {};
        this.entradaOn = false;
        sonar("fanfarria");
        var lluvia = setInterval(function () { if (escena) self.chispas(Math.random() * W, -20, 6, "confeti", CONFETI, { vel: 80, g: 160, vida: 4.5, s: 0.9, confeti: true, ang: Math.PI / 2, abre: 1 }); }, 120);
        var dip = this.img("diploma", W / 2, -260, 0.9).setDepth(85);
        var tit = this.texto(W / 2, -260, t.medalla || "", 24, "#5c3a1a", "#fff9db").setDepth(86);
        tit.setWordWrapWidth(380);
        return this.tw({ targets: [dip, tit], y: function (o) { return o === dip ? 340 : 296; }, duration: 900, ease: "Back.easeOut" })
            .then(function () { tit.y = 296; dip.y = 340; sonar("medalla"); self.chispas(W / 2, 340, 40, "estrellita", CONFETI, { vel: 360, g: 160, vida: 1.4, s: 0.5 }); return sleep(4200); })
            .then(function () { clearInterval(lluvia); });
    };

    // ------------------------------------------------------------------ cuadro a cuadro

    P.update = function (time, delta) {
        if (this.pausado) return;
        var dt = Math.min(0.05, delta / 1000);
        this.t += dt;
        var self = this;
        var pt = this.puntero;
        this.objs.forEach(function (o, i) {
            var quieto = !o.hecho && !o.ocupado && !(pt && pt.o === o);
            var y = quieto ? Math.sin(self.t * 2.4 + i * 1.3) * 5 : 0;
            o.im.y = y; if (o.velo) o.velo.y = y;
            o.som.setScale((0.6 / kz("sombra")) * (1 + y * 0.02));
        });
        if (this.lumi.visible) this.lumi.cuerpo.y = -62 + Math.sin(this.t * 3.2) * 3;
        this.motas.forEach(function (m) { m.im.y -= m.v * dt * (1 + self.amb.luz * 4); m.im.x += Math.sin(self.t + m.f) * 0.2; if (m.im.y < 90) { m.im.y = 580; m.im.x = Math.random() * W; } });
        if (this.mec && DIBUJAR[this.mec]) this[DIBUJAR[this.mec]](dt);
        if (this.entradaOn && this.ayudaAuto && !this.puntero) {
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
            if (!p.confeti) p.im.setAlpha((p.a0 == null ? 1 : p.a0) * (1 - p.t / p.vida));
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
    function idsADibujar(config) {
        var ids = {};
        Object.keys(S.fichas).forEach(function (id) { ids[id] = true; });
        Object.keys(config.superficies || {}).forEach(function (id) { var ic = config.superficies[id].icono; if (ic) ids[ic] = true; });
        [(config.demo || {}).objeto, (config.guia || {}).objeto].forEach(function (id) { if (id) ids[id] = true; });
        return Object.keys(ids);
    }

    global.EscenaLiso = {
        montar: function (contenedor, config) {
            el = contenedor;
            S.cfg = config;
            // fichas: inventario común (cualidad liso / áspero / rugoso) + lo que cambie el config; áspero cuenta como rugoso
            var inv = global.InventarioTexturas ? global.InventarioTexturas.combinar(config, {}) : (config.objetos || {});
            S.fichas = {};
            Object.keys(inv).forEach(function (id) { var f = inv[id]; if (f.clase === "aspero") f.clase = "rugoso"; S.fichas[id] = f; });
            Object.keys(config.superficies || {}).forEach(function (id) { S.fichas[id] = config.superficies[id]; });
            S.retos = config.retos || [];
            S.juego = config.juego || {};
            S.reto = S.retos[0] || {};
            S.retos.forEach(function (r) { var av = R.validarSorteo(r.respaldo, r, S.fichas); if (av.length) console.warn("[Liso] respaldo de «" + r.id + "»", av); });
            if (!Phaser || !el || !G) return Promise.resolve(false);
            return Promise.all([fuentesListas(), G.preparar(idsADibujar(config))]).then(function () {
                return new Promise(function (resolve) {
                    espera = resolve;
                    juego = new Phaser.Game({
                        type: Phaser.AUTO, parent: el, backgroundColor: "#14254f", banner: false,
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
        encender: conEscena(function () { sonar("encender"); escena.amb.luz = 1; return sleep(700); }),
        escenario: conEscena(function (n) { return escena.cargarReto(n, true); }),
        cargarReto: conEscena(function (n) { return escena.cargarReto(n); }),
        iniciarReto: conEscena(function () { return Promise.resolve(); }),
        senalar: conEscena(function (que) { return escena.senalar(que); }),
        celebrarReto: conEscena(function () { return escena.celebrarReto(); }),
        demo: conEscena(function (mano) { return escena.demo(mano); }),
        cancelarDemo: function () { if (escena) escena.demoCancel = true; },
        guia: conEscena(function (mano) { return escena.guiaMec(mano); }),
        cinematica: conEscena(function (t) { return escena.cinematica(t); }),
        mecanica: function () { return escena ? escena.mec : null; },
        pausar: function (on) { if (!escena) return; escena.pausado = !!on; if (on) escena.tweens.pauseAll(); else escena.tweens.resumeAll(); },
        nivel: function () { return { nivel: S.n, total: S.retos.length, reto: S.reto }; },
        progreso: function () { return escena && escena.estadoReto ? R.progreso(escena.estadoReto) : { n: 0, total: 4, faltan: 4 }; },
        sorteo: function () { return escena && escena.sorteo ? escena.sorteo.ids.slice() : []; },
        aPantalla: aPantalla,
        /** Pruebas: gestos sin dedo. */
        probar: {
            escena: function () { return escena; },
            objetos: function () { return escena.objs.map(function (o) { return { id: o.id, clase: o.clase, hecho: o.hecho, x: Math.round(o.cont.x), y: Math.round(o.cont.y) }; }); },
            /** Rampa y parque: arrastra `id` hasta (x, y). */
            arrastrar: function (id, x, y) {
                var o = escena.objs.filter(function (k) { return k.id === id; })[0]; if (!o) return null;
                var x0 = o.cont.x, y0 = o.cont.y;
                escena.bajar(x0, y0, 92, false);
                for (var k = 1; k <= 12; k++) escena.mover(lerp(x0, x, k / 12), lerp(y0, y, k / 12), 92);
                return escena.subir(x, y, 92);
            },
            /** Guante: lleva `id` al atril, lo frota y toca el sello de `clase`. */
            sellar: function (id, clase) {
                var o = escena.objs.filter(function (k) { return k.id === id; })[0]; if (!o) return null;
                var a = L.guante.atril;
                if (escena.M.actual !== o) { escena.bajar(o.cont.x, o.cont.y, 93, false); escena.subir(o.cont.x, o.cont.y, 93); }
                return sleep(500).then(function () {
                    escena.bajar(a.x - 100, a.y, 94, false);
                    for (var k = 0; k < 30; k++) escena.mover(a.x + (k % 2 ? 100 : -100), a.y + (k % 3) * 10, 94);
                    escena.subir(a.x, a.y, 94);
                    var s = L.guante.sellos[clase];
                    escena.bajar(s.x, s.y, 95, false);
                    return escena.subir(s.x, s.y, 95);
                });
            },
            /** Viaje: toca patines o botas. */
            calzado: function (que) { var b = L.viaje.botones[que]; escena.bajar(b.x, b.y, 96, false); return escena.subir(b.x, b.y, 96); },
            /** Resuelve la actividad en curso con jugadas correctas (para recorrer el juego en pruebas). */
            resolver: async function () {
                var e = escena, mec = e.mec, P2 = global.EscenaLiso.probar;
                if (mec === "rampa") { for (var o of e.objs.filter(function (k) { return k.clase === "liso" && !k.hecho; })) await P2.arrastrar(o.id, L.rampa.A.x, L.rampa.A.y); }
                if (mec === "guante") { for (var g of e.objs.filter(function (k) { return !k.hecho; })) await P2.sellar(g.id, g.clase); }
                if (mec === "parque") {
                    for (var q of e.objs.filter(function (k) { return !k.hecho; })) { var h = e.M.huecos.filter(function (x) { return !x.o && x.tipo === q.clase; })[0]; await P2.arrastrar(q.id, h.x, h.y); }
                }
                if (mec === "viaje") { while (e.M.actual < e.M.tramos.length) { var t = e.M.tramos[e.M.actual]; await P2.calzado(t.clase === "liso" ? "patines" : "botas"); } }
            }
        }
    };
})(typeof window !== "undefined" ? window : globalThis);
