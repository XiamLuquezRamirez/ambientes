/**
 * EscenaRugoso — «¡Prueba de Baches en el Módulo Rugoso!» (Phaser 4, mundo fijo de 1280 × 720). Cuatro actividades,
 * cada una con su escenario y su gesto (config.retos[].mecanica). Copia el armazón de EscenaLiso (Módulo Liso).
 *
 *   modulo    ¡Prueba de Baches en el Módulo Rugoso!: arrastrar al Módulo Rugoso. Al acercarse, los sensores escanean
 *             el objeto; lo rugoso encaja en una ranura («¡Clack-croc-ding!»), lo liso rebota y vuelve a la mesa.
 *   detector  El Detector de Relieves y Grietas: tocar un objeto, arrastrar la lupa encima (escanea sola), mirar la
 *             pantalla holográfica y tocar la Insignia Piedrita (rugoso) o la Insignia Gota (liso).
 *   montana   La Montaña de las Texturas Irregulares: tocar el tramo que late, mirar cómo lo pisa Pipo y tocar la
 *             Señal Escalón (rugoso) o la Señal Brillo (liso). El tramo se vuelve escalones o puente de cristal.
 *   taller    El Taller de Reparación: tocar una pieza (va a la prensa), tocarla tres veces (martillazos) y bajar la
 *             Palanca Piedrita o la Palanca Gota. La pieza repara una rueda (rugosa) o una ventana (lisa) de la Rodadora.
 *
 * Los 4 elementos se sortean al empezar cada actividad (ReglasRugoso.sortear). No decide (ReglasRugoso) ni habla
 * (script.js): dibuja, lee el dedo y avisa con eventos (correcto, incorrecto, ayuda, aviso).
 */
(function (global) {
    "use strict";

    var R = global.ReglasRugoso;
    var G = global.GraficosRugoso;
    var Phaser = global.Phaser;
    var W = 1280, H = 720;
    var FUENTE = "Fredoka, 'Arial Rounded MT Bold', Arial, sans-serif";
    var AZUL = 0x4dabf7, NARANJA = 0xff922b, DORADO = 0xffd43b, CIAN = 0x3bc9db, VERDE = 0x69db7c;
    var CONFETI = [0xff6b6b, 0xffd43b, 0x69db7c, 0x4dabf7, 0xb197fc, 0xf783ac, 0x3bc9db];
    var PIEDRAS = [0xffa94d, 0xffd8a8, 0xe8590c, 0xadb5bd, 0xffe066];

    var L = {
        modulo: { placa: { x: 640, y: 338 }, mesa: [230, 430, 850, 1040], yMesa: 650,
            sensores: [{ x: 548, y: 182 }, { x: 640, y: 156 }, { x: 732, y: 182 }], dial: { x: 520, y: 440, r: 34 }, yRanura: 494,
            engranes: [{ x: 392, y: 300, r: 58, d: 1, n: 12 }, { x: 890, y: 330, r: 46, d: -1, n: 10 }, { x: 880, y: 232, r: 26, d: 1, n: 8 }],
            tubos: [{ x: 336, y0: 140, y1: 520 }, { x: 944, y0: 140, y1: 520 }], vapor: { x: 1196, y: 108 } },
        detector: { pantalla: { x: 640, y: 198, r: 100 }, pedestales: [300, 510, 770, 980], yObj: 520, base: { x: 1150, y: 596 },
            insignias: { rugoso: { x: 528, y: 372 }, liso: { x: 752, y: 372 } }, rIns: 64,
            minis: [{ x: 110, y: 168 }, { x: 236, y: 168 }, { x: 110, y: 276 }, { x: 236, y: 276 }], paneles: [394, 886], cupula: { x: 1150, y: 196 } },
        montana: {
            tramos: [
                { a: { x: 110, y: 646 }, b: { x: 400, y: 596 }, s: [{ x: 168, y: 520 }, { x: 300, y: 500 }] },
                { a: { x: 400, y: 596 }, b: { x: 640, y: 500 }, s: [{ x: 404, y: 448 }, { x: 534, y: 418 }] },
                { a: { x: 640, y: 500 }, b: { x: 830, y: 384 }, s: [{ x: 618, y: 338 }, { x: 748, y: 306 }] },
                { a: { x: 830, y: 384 }, b: { x: 990, y: 262 }, s: [{ x: 806, y: 226 }, { x: 936, y: 186 }] }
            ], ancho: 66, cima: { x: 1076, y: 214 } },
        taller: { prensa: { x: 640, y: 548 }, piezas: [190, 370, 910, 1050], yPiezas: 650, martillo: { x: 806, y: 566 },
            vibro: { x: 486, y: 470, r: 40 }, palancas: { rugoso: { x: 1000, y: 300 }, liso: { x: 1110, y: 300 } },
            maq: { x: 640, y: 286 }, ruedas: [{ x: -110, y: 104 }, { x: 110, y: 104 }], ventanas: [{ x: -64, y: -26 }, { x: 64, y: -26 }], rRueda: 50 }
    };

    var cb = {};
    var S = { cfg: null, fichas: {}, retos: [], n: 0, reto: {}, juego: {}, previos: [] };
    var juego = null, escena = null, el = null, espera = null;

    // ------------------------------------------------------------------ utilidades

    function emitir(n, d) { if (cb[n]) { try { cb[n](d); } catch (e) { console.error("[Rugoso] evento " + n, e); } } }
    function sonar(n, a) { var s = global.SonidosCestas; if (s && typeof s[n] === "function") { try { s[n](a); } catch (e) { /* sin audio */ } } }
    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    function lerp(a, b, t) { return a + (b - a) * t; }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function dist(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
    function kz(key) { var c = G.lienzo(key); return c && c.__escala ? c.__escala : 1; }
    function azar(s) { s = (s * 2654435761) >>> 0 || 7; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
    function hash(t) { var h = 7; for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0; return h; }
    function lienzo(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
    function redondo(x, X, Y, w, h, r) {
        x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r);
        x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath();
    }
    function degradado(x, x0, y0, x1, y1, paradas) { var g = x.createLinearGradient(x0, y0, x1, y1); paradas.forEach(function (p) { g.addColorStop(p[0], p[1]); }); return g; }
    function poli(x, pts) { x.beginPath(); pts.forEach(function (p, i) { if (i) x.lineTo(p.x, p.y); else x.moveTo(p.x, p.y); }); x.closePath(); }
    function voz(o) { return o && o.texto ? { texto: o.texto, quien: o.voz === "zeus" ? "zeus" : "zoe" } : null; }
    function vozAcierto(clase) { return voz(S.reto[clase === "rugoso" ? "aciertoRugoso" : "aciertoLiso"] || S.reto.acierto); }
    function enSeg(t, A, B) { return { x: lerp(A.x, B.x, t), y: lerp(A.y, B.y, t) }; }

    // ------------------------------------------------------------------ pintura de fondos (Canvas 2D, una vez)

    function sombraSuelo(x, cx, cy, rx, ry, a) {
        a = a == null ? 0.4 : a;
        x.save(); x.translate(cx, cy); x.scale(1, ry / rx);
        var g = x.createRadialGradient(0, 0, 0, 0, 0, rx);
        g.addColorStop(0, "rgba(10,12,8," + a + ")"); g.addColorStop(0.6, "rgba(10,12,8," + a * 0.5 + ")"); g.addColorStop(1, "rgba(10,12,8,0)");
        x.fillStyle = g; x.beginPath(); x.arc(0, 0, rx, 0, Math.PI * 2); x.fill(); x.restore();
    }
    function cilindro(x, cx, yTop, rx, ry, alto, claro, oscuro, tapa) {
        x.beginPath(); x.moveTo(cx - rx, yTop); x.lineTo(cx - rx, yTop + alto);
        x.ellipse(cx, yTop + alto, rx, ry, 0, Math.PI, 0, true);
        x.lineTo(cx + rx, yTop); x.closePath();
        x.fillStyle = degradado(x, cx - rx, 0, cx + rx, 0, [[0, oscuro], [0.32, claro], [0.5, claro], [1, oscuro]]); x.fill();
        x.beginPath(); x.ellipse(cx, yTop, rx, ry, 0, 0, Math.PI * 2);
        x.fillStyle = tapa || claro; x.fill();
        x.strokeStyle = "rgba(255,255,255,0.5)"; x.lineWidth = 2; x.stroke();
    }
    function tubo(x, pts, ancho, oscuro, claro) {
        x.lineCap = "round"; x.lineJoin = "round";
        [[ancho, oscuro, 0], [ancho * 0.6, claro, ancho * 0.08], [Math.max(1.5, ancho * 0.2), "rgba(255,255,255,0.7)", ancho * 0.18]].forEach(function (c) {
            x.strokeStyle = c[1]; x.lineWidth = c[0]; x.beginPath();
            pts.forEach(function (p, j) { if (j) x.lineTo(p.x, p.y - c[2]); else x.moveTo(p.x, p.y - c[2]); });
            x.stroke();
        });
    }
    function vineta(x) {
        var g = x.createRadialGradient(640, 360, 380, 640, 360, 860);
        g.addColorStop(0, "rgba(5,10,8,0)"); g.addColorStop(1, "rgba(5,10,8,0.5)");
        x.fillStyle = g; x.fillRect(0, 0, 1280, 720);
    }
    function letrero(x, cx, cy, txt) {
        var w = 300;
        redondo(x, cx - w / 2 + 4, cy - 17, w, 50, 25); x.fillStyle = "#5c2200"; x.fill();
        x.save(); x.shadowColor = "#ffa94d"; x.shadowBlur = 24;
        redondo(x, cx - w / 2, cy - 25, w, 50, 25);
        x.fillStyle = degradado(x, 0, cy - 25, 0, cy + 25, [[0, "#fff4e6"], [0.5, "#ffc078"], [1, "#fd7e14"]]); x.fill();
        x.restore();
        redondo(x, cx - w / 2, cy - 25, w, 50, 25); x.strokeStyle = "#a63e00"; x.lineWidth = 4; x.stroke();
        // remaches en relieve (es el módulo rugoso)
        x.fillStyle = "#a63e00"; [-w / 2 + 18, w / 2 - 18].forEach(function (d) { x.beginPath(); x.arc(cx + d, cy, 5, 0, 6.3); x.fill(); });
        x.font = "bold 26px Fredoka, Arial"; x.textAlign = "center"; x.textBaseline = "middle";
        x.fillStyle = "rgba(92,34,0,0.35)"; x.fillText(txt, cx + 2, cy + 3);
        x.fillStyle = "#7a2e00"; x.fillText(txt, cx, cy);
    }
    /** Laboratorio de texturas del Módulo Rugoso: pared verde petróleo con paneles de cobre, techo con lámparas cálidas,
     *  tubería de cobre y suelo de baldosas. */
    function pintarLab(x, tono) {
        var i, k, y;
        x.fillStyle = degradado(x, 0, 0, 0, 720, [[0, "#0b2624"], [0.55, tono || "#1d4f4a"], [1, "#24605a"]]);
        x.fillRect(0, 0, 1280, 720);
        for (var px = 0; px <= 1280; px += 160) {
            x.fillStyle = "rgba(0,0,0,0.22)"; x.fillRect(px - 2, 72, 3, 480);
            x.fillStyle = "rgba(255,200,140,0.08)"; x.fillRect(px + 1, 72, 2, 480);
            // remaches
            for (y = 100; y < 540; y += 110) { x.fillStyle = "rgba(255,190,120,0.25)"; x.beginPath(); x.arc(px + 10, y, 3, 0, 6.3); x.fill(); }
        }
        x.fillStyle = degradado(x, 0, 372, 0, 392, [[0, "rgba(255,190,120,0.22)"], [0.4, "rgba(255,190,120,0.06)"], [1, "rgba(0,0,0,0.3)"]]);
        x.fillRect(0, 372, 1280, 20);
        x.fillStyle = degradado(x, 0, 0, 0, 72, [[0, "#06140f"], [1, "#12302b"]]); x.fillRect(0, 0, 1280, 72);
        x.fillStyle = "rgba(0,0,0,0.35)"; x.fillRect(0, 72, 1280, 6);
        x.save(); x.shadowColor = "#ffd8a8"; x.shadowBlur = 24;
        [[60, 280], [1000, 1220]].forEach(function (f) { redondo(x, f[0], 22, f[1] - f[0], 14, 7); x.fillStyle = "#fff4e6"; x.fill(); });
        x.restore();
        tubo(x, [{ x: -10, y: 86 }, { x: 1290, y: 86 }], 14, "#8a4b16", "#e8a15a");
        for (var b = 80; b < 1280; b += 240) { x.fillStyle = "#5c2e0a"; redondo(x, b - 7, 76, 14, 22, 4); x.fill(); x.fillStyle = "rgba(255,255,255,0.3)"; x.fillRect(b - 5, 78, 3, 18); }
        // zócalo y suelo de baldosas
        x.fillStyle = degradado(x, 0, 548, 0, 572, [[0, "#b8692a"], [1, "#5c2e0a"]]); x.fillRect(0, 548, 1280, 22);
        x.fillStyle = "rgba(255,230,200,0.35)"; x.fillRect(0, 548, 1280, 3);
        x.fillStyle = degradado(x, 0, 570, 0, 720, [[0, "#3c5c52"], [0.5, "#2a453e"], [1, "#16271f"]]); x.fillRect(0, 570, 1280, 150);
        x.strokeStyle = "rgba(255,255,255,0.09)"; x.lineWidth = 2;
        for (k = 1; k < 7; k++) { y = 570 + k * k * 3.2 + k * 8; x.beginPath(); x.moveTo(0, y); x.lineTo(1280, y); x.stroke(); }
        for (i = -14; i <= 14; i++) { x.beginPath(); x.moveTo(640 + i * 64, 570); x.lineTo(640 + i * 170, 720); x.stroke(); }
    }
    function pintarMesa(x, x0, x1, y) {
        var ins = 26, fondo = 32, canto = 18;
        sombraSuelo(x, (x0 + x1) / 2, y + canto + 18, (x1 - x0) / 2 + 30, 22, 0.5);
        [x0 + 44, x1 - 44].forEach(function (px) { cilindro(x, px, y + canto - 6, 11, 4, 740 - y, "#c98a4b", "#5c2e0a"); });
        poli(x, [{ x: x0 + ins, y: y - fondo }, { x: x1 - ins, y: y - fondo }, { x: x1, y: y }, { x: x0, y: y }]);
        x.fillStyle = degradado(x, 0, y - fondo, 0, y, [[0, "#c9a27a"], [1, "#f1dcc0"]]); x.fill();
        x.save(); x.clip();
        x.strokeStyle = "rgba(120,70,30,0.25)"; x.lineWidth = 2;
        for (var k = 0; k < 5; k++) { x.beginPath(); x.moveTo(x0, y - fondo + 6 + k * 6); x.bezierCurveTo(x0 + 200, y - fondo + k * 6, x1 - 200, y - fondo + 12 + k * 6, x1, y - fondo + 4 + k * 6); x.stroke(); }
        x.restore();
        x.fillStyle = degradado(x, 0, y, 0, y + canto, [[0, "#a0632b"], [1, "#5c2e0a"]]); x.fillRect(x0, y, x1 - x0, canto);
        x.fillStyle = "rgba(255,255,255,0.6)"; x.fillRect(x0, y, x1 - x0, 3);
        x.fillStyle = "rgba(0,0,0,0.3)"; x.fillRect(x0, y + canto - 3, x1 - x0, 3);
    }
    /** Repisa con frascos de muestras (arena, piedritas, corteza, cristal). */
    function repisa(x, x0, x1, y, r) {
        x.fillStyle = degradado(x, 0, y, 0, y + 16, [[0, "#c98a4b"], [1, "#5c2e0a"]]); x.fillRect(x0, y, x1 - x0, 16);
        x.fillStyle = "rgba(255,240,220,0.5)"; x.fillRect(x0, y, x1 - x0, 2);
        sombraSuelo(x, (x0 + x1) / 2, y + 24, (x1 - x0) / 2, 8, 0.35);
        for (var fx = x0 + 34; fx < x1 - 20; fx += 58) {
            var h = 46 + r() * 30, w = 38, top = y - h, tipo = Math.floor(r() * 4);
            redondo(x, fx - w / 2, top, w, h, 8);
            x.fillStyle = "rgba(200,240,235,0.25)"; x.fill();
            x.save(); redondo(x, fx - w / 2, top, w, h, 8); x.clip();
            var lleno = top + h * (0.35 + r() * 0.3);
            x.fillStyle = ["#e0b872", "#868e96", "#8a5a2b", "#a5d8ff"][tipo]; x.fillRect(fx - w / 2, lleno, w, y - lleno);
            for (var k = 0; k < 14; k++) { x.fillStyle = tipo === 3 ? "rgba(255,255,255,0.6)" : "rgba(0,0,0,0.3)"; x.beginPath(); x.arc(fx - w / 2 + r() * w, lleno + r() * (y - lleno), 1.5 + r() * 3, 0, 6.3); x.fill(); }
            x.fillStyle = "rgba(255,255,255,0.35)"; x.fillRect(fx - w / 2 + 6, top + 6, 5, h - 12);
            x.restore();
            redondo(x, fx - w / 2, top, w, h, 8); x.strokeStyle = "rgba(220,255,250,0.6)"; x.lineWidth = 2; x.stroke();
            x.fillStyle = ["#e8590c", "#fab005", "#20c997", "#7048e8"][tipo]; redondo(x, fx - w / 2 - 2, top - 8, w + 4, 10, 3); x.fill();
        }
    }
    function ojoDeBuey(x, cx, cy) {
        x.fillStyle = "#5c2e0a"; x.beginPath(); x.arc(cx, cy, 56, 0, 6.3); x.fill();
        x.fillStyle = degradado(x, 0, cy - 48, 0, cy + 48, [[0, "#4dabf7"], [1, "#d0ebff"]]); x.beginPath(); x.arc(cx, cy, 46, 0, 6.3); x.fill();
        x.fillStyle = "rgba(255,255,255,0.8)"; [[-14, 4, 14], [4, -4, 18], [20, 6, 12]].forEach(function (n) { x.beginPath(); x.arc(cx + n[0], cy + n[1], n[2], 0, 6.3); x.fill(); });
        x.strokeStyle = "#e8a15a"; x.lineWidth = 8; x.beginPath(); x.arc(cx, cy, 50, 0, 6.3); x.stroke();
        for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4; x.fillStyle = "#ffd8a8"; x.beginPath(); x.arc(cx + Math.cos(a) * 50, cy + Math.sin(a) * 50, 3, 0, 6.3); x.fill(); }
    }

    // ---------------- actividad 1: el Módulo Rugoso

    function fondoModulo() {
        var c = lienzo(W, H), x = c.getContext("2d"), r = azar(3), m = L.modulo, i;
        pintarLab(x);
        ojoDeBuey(x, 180, 150); ojoDeBuey(x, 1100, 150);
        repisa(x, 30, 300, 330, r); repisa(x, 980, 1250, 330, r);
        repisa(x, 60, 280, 470, r); repisa(x, 1000, 1220, 470, r);
        // tubo de vapor (sale arriba a la derecha)
        tubo(x, [{ x: 1196, y: 560 }, { x: 1196, y: 120 }], 22, "#5c2e0a", "#c98a4b");
        // tubos transparentes del módulo (las burbujas las dibuja la escena)
        m.tubos.forEach(function (t) {
            redondo(x, t.x - 16, t.y0, 32, t.y1 - t.y0, 16);
            x.fillStyle = "rgba(150,242,215,0.18)"; x.fill();
            x.strokeStyle = "rgba(220,255,245,0.75)"; x.lineWidth = 3; x.stroke();
            x.fillStyle = "rgba(255,255,255,0.35)"; x.fillRect(t.x - 9, t.y0 + 14, 4, t.y1 - t.y0 - 28);
            cilindro(x, t.x, t.y1 - 4, 22, 7, 16, "#c98a4b", "#5c2e0a");
            cilindro(x, t.x, t.y0 - 10, 22, 7, 14, "#c98a4b", "#5c2e0a");
        });
        // cuerpo del módulo: caja en perspectiva
        var x0 = 440, x1 = 840, yt = 360, yb = 548, dx = 34, dy = -26;
        sombraSuelo(x, 660, 570, 270, 26, 0.55);
        poli(x, [{ x: x1, y: yt }, { x: x1 + dx, y: yt + dy }, { x: x1 + dx, y: yb + dy }, { x: x1, y: yb }]);
        x.fillStyle = degradado(x, x1, 0, x1 + dx, 0, [[0, "#7a3e12"], [1, "#3b1d06"]]); x.fill();
        redondo(x, x0, yt, x1 - x0, yb - yt, 16);
        x.fillStyle = degradado(x, 0, yt, 0, yb, [[0, "#e8a15a"], [0.5, "#c06a2b"], [1, "#7a3e12"]]); x.fill();
        x.strokeStyle = "#5c2e0a"; x.lineWidth = 5; x.stroke();
        // relieve de placas remachadas en el frente
        x.strokeStyle = "rgba(92,46,10,0.45)"; x.lineWidth = 2;
        [[x0 + 14, yt + 14, 170, 56], [x0 + 200, yt + 14, 186, 56]].forEach(function (p) { redondo(x, p[0], p[1], p[2], p[3], 8); x.stroke(); });
        for (i = 0; i < 14; i++) { x.fillStyle = "rgba(255,230,200,0.55)"; x.beginPath(); x.arc(x0 + 20 + i * 28, yb - 12, 3, 0, 6.3); x.fill(); }
        // esfera del dial (la aguja la dibuja la escena)
        var d = m.dial;
        x.fillStyle = "#3b1d06"; x.beginPath(); x.arc(d.x, d.y, d.r + 7, 0, 6.3); x.fill();
        x.fillStyle = degradado(x, 0, d.y - d.r, 0, d.y + d.r, [[0, "#fffaf0"], [1, "#e9dcc6"]]); x.beginPath(); x.arc(d.x, d.y, d.r, 0, 6.3); x.fill();
        x.lineWidth = 7; x.strokeStyle = "#74c0fc"; x.beginPath(); x.arc(d.x, d.y, d.r - 8, Math.PI, Math.PI * 1.45); x.stroke();
        x.strokeStyle = "#ff922b"; x.beginPath(); x.arc(d.x, d.y, d.r - 8, Math.PI * 1.55, Math.PI * 2); x.stroke();
        x.fillStyle = "#1971c2"; x.beginPath(); x.arc(d.x - d.r + 14, d.y + 10, 5, 0, 6.3); x.fill();
        x.fillStyle = "#a63e00"; x.fillRect(d.x + d.r - 19, d.y + 6, 9, 8);
        // tablero de indicadores (los LED los enciende la escena)
        redondo(x, 600, 408, 200, 50, 10); x.fillStyle = "#16271f"; x.fill(); x.strokeStyle = "#e8a15a"; x.lineWidth = 3; x.stroke();
        // cara de arriba: placa de inspección con relieve de hexágonos
        var top = [{ x: x0, y: yt }, { x: x0 + dx, y: yt + dy - 4 }, { x: x1 + dx, y: yt + dy - 4 }, { x: x1, y: yt }];
        poli(x, [{ x: x0 + 6, y: yt + 2 }, { x: x0 + 40, y: yt - 40 }, { x: x1 + 28, y: yt - 40 }, { x: x1 - 6, y: yt + 2 }]);
        x.fillStyle = degradado(x, 0, yt - 40, 0, yt, [[0, "#ffd8a8"], [1, "#e8a15a"]]); x.fill();
        x.strokeStyle = "#7a3e12"; x.lineWidth = 3; x.stroke();
        x.save(); poli(x, [{ x: x0 + 6, y: yt + 2 }, { x: x0 + 40, y: yt - 40 }, { x: x1 + 28, y: yt - 40 }, { x: x1 - 6, y: yt + 2 }]); x.clip();
        for (var hy = yt - 38, fila = 0; hy < yt + 6; hy += 11, fila++) {
            for (var hx = x0 + 10 + (fila % 2) * 12; hx < x1 + 40; hx += 24) {
                x.beginPath(); for (var k = 0; k < 6; k++) { var a = k * Math.PI / 3; var px = hx + Math.cos(a) * 9, py = hy + Math.sin(a) * 4.5; if (k) x.lineTo(px, py); else x.moveTo(px, py); } x.closePath();
                x.fillStyle = "rgba(122,62,18,0.35)"; x.fill(); x.strokeStyle = "rgba(255,244,230,0.55)"; x.lineWidth = 1; x.stroke();
            }
        }
        x.restore();
        void top;
        // arco de los sensores
        x.lineCap = "round";
        x.strokeStyle = "#5c2e0a"; x.lineWidth = 34; x.beginPath(); x.ellipse(640, 330, 200, 190, 0, Math.PI * 1.04, Math.PI * 1.96); x.stroke();
        x.strokeStyle = degradado(x, 440, 0, 840, 0, [[0, "#b8692a"], [0.5, "#ffd8a8"], [1, "#b8692a"]]); x.lineWidth = 24; x.beginPath(); x.ellipse(640, 330, 200, 190, 0, Math.PI * 1.04, Math.PI * 1.96); x.stroke();
        x.strokeStyle = "rgba(255,255,255,0.5)"; x.lineWidth = 4; x.beginPath(); x.ellipse(640, 326, 200, 190, 0, Math.PI * 1.2, Math.PI * 1.6); x.stroke();
        m.sensores.forEach(function (s) { x.fillStyle = "#16271f"; x.beginPath(); x.arc(s.x, s.y, 22, 0, 6.3); x.fill(); x.strokeStyle = "#ffd8a8"; x.lineWidth = 4; x.stroke(); });
        // ejes de los engranajes
        m.engranes.forEach(function (e) { sombraSuelo(x, e.x + 8, e.y + 10, e.r + 6, e.r * 0.9, 0.35); });
        letrero(x, 640, 44, "MÓDULO RUGOSO");
        pintarMesa(x, 130, 1150, 676);
        vineta(x);
        return c;
    }

    // ---------------- actividad 2: el laboratorio del detector

    function fondoDetector() {
        var c = lienzo(W, H), x = c.getContext("2d"), d = L.detector, p = d.pantalla, i;
        pintarLab(x, "#1b4556");
        // estantería de los robots (derecha) con la cúpula
        x.fillStyle = degradado(x, 0, 300, 0, 318, [[0, "#c98a4b"], [1, "#5c2e0a"]]); x.fillRect(960, 300, 300, 18);
        sombraSuelo(x, 1110, 326, 150, 10, 0.35);
        var cu = d.cupula;
        cilindro(x, cu.x, cu.y + 30, 70, 18, 70, "#c98a4b", "#5c2e0a");
        x.save(); x.shadowColor = "#66d9e8"; x.shadowBlur = 30;
        x.beginPath(); x.ellipse(cu.x, cu.y + 30, 64, 70, 0, Math.PI, 0); x.fillStyle = "rgba(153,233,242,0.45)"; x.fill(); x.restore();
        x.strokeStyle = "rgba(255,255,255,0.75)"; x.lineWidth = 3; x.beginPath(); x.ellipse(cu.x, cu.y + 30, 64, 70, 0, Math.PI, 0); x.stroke();
        x.strokeStyle = "#5c2e0a"; x.lineWidth = 4; x.beginPath(); x.moveTo(cu.x, cu.y - 40); x.lineTo(cu.x, cu.y - 70); x.stroke();
        // marcos de las mini pantallas (galería de texturas)
        d.minis.forEach(function (m) {
            redondo(x, m.x - 52, m.y - 44, 104, 88, 12); x.fillStyle = "#06222a"; x.fill();
            x.strokeStyle = "#3bc9db"; x.lineWidth = 3; x.stroke();
            x.strokeStyle = "rgba(59,201,219,0.18)"; x.lineWidth = 1;
            for (i = -36; i <= 36; i += 12) { x.beginPath(); x.moveTo(m.x - 48, m.y + i); x.lineTo(m.x + 48, m.y + i); x.stroke(); }
        });
        x.font = "bold 16px Fredoka, Arial"; x.textAlign = "center"; x.fillStyle = "#99e9f2"; x.fillText("TEXTURAS DESCUBIERTAS", 173, 112);
        // pantalla holográfica grande
        redondo(x, p.x - 196, p.y - 124, 392, 248, 22); x.fillStyle = "#3b1d06"; x.fill();
        redondo(x, p.x - 186, p.y - 114, 372, 228, 18); x.fillStyle = degradado(x, 0, p.y - 114, 0, p.y + 114, [[0, "#06262e"], [1, "#0b3c48"]]); x.fill();
        x.strokeStyle = "#66d9e8"; x.lineWidth = 4; x.stroke();
        x.strokeStyle = "rgba(102,217,232,0.15)"; x.lineWidth = 1;
        for (i = -170; i <= 170; i += 20) { x.beginPath(); x.moveTo(p.x + i, p.y - 110); x.lineTo(p.x + i, p.y + 110); x.stroke(); }
        for (i = -100; i <= 100; i += 20) { x.beginPath(); x.moveTo(p.x - 182, p.y + i); x.lineTo(p.x + 182, p.y + i); x.stroke(); }
        x.strokeStyle = "rgba(153,233,242,0.6)"; x.lineWidth = 3; x.beginPath(); x.arc(p.x, p.y, p.r + 6, 0, 6.3); x.stroke();
        // soportes de la pantalla
        [p.x - 140, p.x + 140].forEach(function (sx) { tubo(x, [{ x: sx, y: p.y + 124 }, { x: sx, y: p.y + 160 }], 10, "#5c2e0a", "#c98a4b"); });
        // paneles de profundidad
        d.paneles.forEach(function (px) {
            redondo(x, px - 26, 86, 52, 230, 10); x.fillStyle = "#06222a"; x.fill(); x.strokeStyle = "#e8a15a"; x.lineWidth = 3; x.stroke();
        });
        // conos de luz de los focos sobre cada pedestal
        d.pedestales.forEach(function (px) {
            x.fillStyle = degradado(x, 0, 330, 0, 560, [[0, "rgba(255,244,214,0)"], [1, "rgba(255,244,214,0.22)"]]);
            poli(x, [{ x: px - 22, y: 330 }, { x: px + 22, y: 330 }, { x: px + 90, y: 566 }, { x: px - 90, y: 566 }]); x.fill();
            x.fillStyle = "#16271f"; redondo(x, px - 20, 318, 40, 16, 6); x.fill();
            x.fillStyle = "#fff4d6"; x.beginPath(); x.ellipse(px, 334, 16, 4, 0, 0, 6.3); x.fill();
        });
        // mesa de análisis en perspectiva con 4 pedestales
        pintarMesa(x, 170, 1110, 640);
        d.pedestales.forEach(function (px) {
            sombraSuelo(x, px, 604, 70, 12, 0.45);
            cilindro(x, px, 566, 62, 16, 30, "#5c7f78", "#1d3b35", degradado(x, 0, 550, 0, 582, [[0, "#c3fae8"], [1, "#63e6be"]]));
        });
        // base del detector
        var b = d.base;
        sombraSuelo(x, b.x, b.y + 46, 80, 14, 0.45);
        cilindro(x, b.x, b.y + 18, 64, 16, 26, "#c98a4b", "#5c2e0a", "#ffd8a8");
        x.strokeStyle = "rgba(59,201,219,0.7)"; x.lineWidth = 3; x.beginPath(); x.ellipse(b.x, b.y + 18, 48, 11, 0, 0, 6.3); x.stroke();
        letrero(x, 640, 44, "DETECTOR DE RELIEVES");
        vineta(x);
        return c;
    }

    // ---------------- actividad 3: la montaña

    function nube(x, cx, cy, s, a) {
        [[-40, 8, 26], [-12, -6, 34], [24, 0, 30], [50, 10, 20], [0, 14, 30]].forEach(function (b) {
            var bx = cx + b[0] * s, by = cy + b[1] * s, br = b[2] * s;
            var g = x.createRadialGradient(bx - br * 0.3, by - br * 0.4, br * 0.1, bx, by, br);
            g.addColorStop(0, "rgba(255,255,255," + a + ")"); g.addColorStop(1, "rgba(220,235,255," + a + ")");
            x.fillStyle = g; x.beginPath(); x.arc(bx, by, br, 0, 6.3); x.fill();
        });
    }
    function lienzoNube() { var c = lienzo(240, 110), x = c.getContext("2d"); nube(x, 116, 52, 1.25, 0.95); return c; }
    function pino(x, ax, ay, s) {
        sombraSuelo(x, ax + 6 * s, ay + 2, 30 * s, 7 * s, 0.35);
        x.fillStyle = "#5c3a1a"; x.fillRect(ax - 5 * s, ay - 20 * s, 10 * s, 22 * s);
        [[0, 70, 40], [-12, 52, 34], [-24, 36, 26]].forEach(function (n, i) {
            x.fillStyle = ["#2b8a3e", "#37b24d", "#51cf66"][i];
            poli(x, [{ x: ax, y: ay - (n[1] + 30) * s }, { x: ax + n[2] * s, y: ay + (n[0] - 14) * s }, { x: ax - n[2] * s, y: ay + (n[0] - 14) * s }]); x.fill();
        });
    }
    function roca(x, cx, cy, s, r) {
        var pts = [];
        for (var i = 0; i < 9; i++) { var a = Math.PI + i * Math.PI / 8, rr = (0.8 + r() * 0.3) * s; pts.push({ x: cx + Math.cos(a) * rr * 1.3, y: cy + Math.sin(a) * rr }); }
        sombraSuelo(x, cx + 6, cy + 2, s * 1.4, s * 0.25, 0.35);
        poli(x, pts); x.fillStyle = degradado(x, cx - s, cy - s, cx + s, cy, [[0, "#ced4da"], [1, "#5c636a"]]); x.fill();
        x.strokeStyle = "rgba(40,40,40,0.4)"; x.lineWidth = 2; x.stroke();
        x.strokeStyle = "rgba(255,255,255,0.35)"; x.lineWidth = 3; x.beginPath(); x.moveTo(cx - s * 0.8, cy - s * 0.4); x.lineTo(cx - s * 0.2, cy - s * 0.85); x.stroke();
    }
    function cristal(x, cx, cy, s, col) {
        x.save(); x.shadowColor = col; x.shadowBlur = 14;
        [[-0.5, 0.8], [0, 1.2], [0.5, 0.7]].forEach(function (k) {
            var bx = cx + k[0] * s * 0.8, h = k[1] * s;
            poli(x, [{ x: bx, y: cy - h }, { x: bx + s * 0.22, y: cy - h * 0.7 }, { x: bx + s * 0.22, y: cy }, { x: bx - s * 0.22, y: cy }, { x: bx - s * 0.22, y: cy - h * 0.7 }]);
            x.fillStyle = col; x.fill();
            x.fillStyle = "rgba(255,255,255,0.5)"; poli(x, [{ x: bx, y: cy - h }, { x: bx + s * 0.22, y: cy - h * 0.7 }, { x: bx, y: cy - h * 0.5 }]); x.fill();
        });
        x.restore();
    }
    function fondoMontana() {
        var c = lienzo(W, H), x = c.getContext("2d"), r = azar(9), m = L.montana, k, i;
        x.fillStyle = degradado(x, 0, 0, 0, 720, [[0, "#4c8fd8"], [0.55, "#a5d8ff"], [1, "#e3fafc"]]); x.fillRect(0, 0, 1280, 720);
        var sg = x.createRadialGradient(1180, 90, 30, 1180, 90, 180); sg.addColorStop(0, "rgba(255,236,153,0.6)"); sg.addColorStop(1, "rgba(255,236,153,0)");
        x.fillStyle = sg; x.fillRect(980, 0, 300, 300);
        x.save(); x.shadowColor = "#ffe066"; x.shadowBlur = 40; x.fillStyle = "#fff3bf"; x.beginPath(); x.arc(1180, 90, 38, 0, 6.3); x.fill(); x.restore();
        // montañas lejanas
        x.fillStyle = "rgba(116,143,252,0.45)"; x.beginPath(); x.moveTo(0, 520);
        [[0, 360], [160, 250], [300, 340], [470, 220], [640, 330], [760, 260], [900, 350], [1040, 280], [1280, 380], [1280, 520]].forEach(function (p) { x.lineTo(p[0], p[1]); }); x.fill();
        x.fillStyle = "rgba(255,255,255,0.7)"; [[160, 250], [470, 220], [760, 260]].forEach(function (p) { poli(x, [{ x: p[0], y: p[1] }, { x: p[0] + 34, y: p[1] + 30 }, { x: p[0] + 12, y: p[1] + 24 }, { x: p[0] - 6, y: p[1] + 36 }, { x: p[0] - 30, y: p[1] + 28 }]); x.fill(); });
        // montaña principal: ladera que sube hasta la cima (derecha)
        x.fillStyle = degradado(x, 0, 160, 0, 720, [[0, "#8ce99a"], [0.4, "#51cf66"], [1, "#2b8a3e"]]);
        x.beginPath(); x.moveTo(-10, 720); x.lineTo(-10, 600); x.bezierCurveTo(300, 560, 560, 520, 760, 380); x.bezierCurveTo(900, 280, 980, 210, 1080, 190);
        x.bezierCurveTo(1160, 176, 1220, 230, 1290, 300); x.lineTo(1290, 720); x.fill();
        // roca de la cima y estratos
        x.fillStyle = degradado(x, 0, 170, 0, 360, [[0, "#ced4da"], [1, "#868e96"]]);
        x.beginPath(); x.moveTo(980, 300); x.bezierCurveTo(1010, 220, 1060, 190, 1100, 196); x.bezierCurveTo(1150, 200, 1200, 240, 1230, 330); x.lineTo(1100, 360); x.fill();
        x.strokeStyle = "rgba(73,80,87,0.35)"; x.lineWidth = 3;
        for (k = 0; k < 4; k++) { x.beginPath(); x.moveTo(1000 + k * 10, 290 - k * 18); x.quadraticCurveTo(1100, 280 - k * 22, 1210 - k * 8, 320 - k * 18); x.stroke(); }
        // camino de tierra debajo de los tramos
        x.lineCap = "round"; x.lineJoin = "round";
        var cam = [m.tramos[0].a].concat(m.tramos.map(function (t) { return t.b; })).concat([m.cima]);
        [[m.ancho + 30, "rgba(92,58,26,0.55)", 8], [m.ancho + 18, "#b08050", 0], [m.ancho + 6, "#d9a066", -2]].forEach(function (cpa) {
            x.strokeStyle = cpa[1]; x.lineWidth = cpa[0]; x.beginPath(); cam.forEach(function (p, j) { if (j) x.lineTo(p.x, p.y + cpa[2]); else x.moveTo(p.x, p.y + cpa[2]); }); x.stroke();
        });
        // cascadas
        [[300, 330, 120], [1220, 340, 150]].forEach(function (cs) {
            roca(x, cs[0], cs[1], 40, r);
            x.fillStyle = degradado(x, cs[0] - 16, 0, cs[0] + 16, 0, [[0, "rgba(165,216,255,0.6)"], [0.5, "rgba(231,245,255,0.95)"], [1, "rgba(116,192,252,0.7)"]]);
            x.fillRect(cs[0] - 16, cs[1] - 6, 32, cs[2]);
            x.strokeStyle = "rgba(255,255,255,0.7)"; x.lineWidth = 2;
            for (k = -10; k <= 10; k += 7) { x.beginPath(); x.moveTo(cs[0] + k, cs[1]); x.lineTo(cs[0] + k, cs[1] + cs[2]); x.stroke(); }
            x.fillStyle = "rgba(231,245,255,0.8)"; x.beginPath(); x.ellipse(cs[0], cs[1] + cs[2], 46, 12, 0, 0, 6.3); x.fill();
        });
        // puente colgante decorativo
        var pa = { x: 140, y: 420 }, pb = { x: 280, y: 410 };
        roca(x, pa.x - 20, pa.y + 26, 34, r); roca(x, pb.x + 24, pb.y + 26, 30, r);
        for (k = 0; k <= 10; k++) { var t = k / 10, bx = lerp(pa.x, pb.x, t), by = lerp(pa.y, pb.y, t) + Math.sin(t * Math.PI) * 22; x.fillStyle = k % 2 ? "#a0703c" : "#c08a50"; redondo(x, bx - 6, by - 4, 12, 9, 2); x.fill(); }
        x.strokeStyle = "#5c3a1a"; x.lineWidth = 2; x.beginPath(); x.moveTo(pa.x, pa.y - 26); x.quadraticCurveTo((pa.x + pb.x) / 2, pa.y + 6, pb.x, pb.y - 26); x.stroke();
        [pa, pb].forEach(function (p) { x.fillStyle = "#5c3a1a"; x.fillRect(p.x - 3, p.y - 30, 6, 30); });
        // pinos y rocas
        [[60, 560, 1], [520, 450, 0.8], [700, 610, 1.1], [1000, 640, 1], [1150, 520, 0.9], [880, 470, 0.7], [1240, 650, 1]].forEach(function (p) { pino(x, p[0], p[1], p[2]); });
        [[260, 690, 24], [560, 680, 30], [1080, 420, 26], [760, 560, 20]].forEach(function (p) { roca(x, p[0], p[1], p[2], r); });
        // cristales brillantes (la escena los hace titilar)
        [[480, 640, 18, "#b197fc"], [930, 560, 20, "#66d9e8"], [720, 300, 16, "#f783ac"], [1170, 430, 18, "#ffd43b"]].forEach(function (p) { cristal(x, p[0], p[1], p[2], p[3]); });
        // hierba
        x.strokeStyle = "rgba(43,138,62,0.6)"; x.lineWidth = 2;
        for (i = 0; i < 120; i++) { var gx = r() * 1280, gy = 600 + r() * 120; x.beginPath(); x.moveTo(gx, gy); x.lineTo(gx + (r() - 0.5) * 8, gy - 6 - r() * 8); x.stroke(); }
        // meseta de la cima
        x.fillStyle = "#d9a066"; x.beginPath(); x.ellipse(m.cima.x, m.cima.y + 16, 70, 16, 0, 0, 6.3); x.fill();
        return c;
    }
    /** Textura de un tramo (300 × 66): lo liso con reflejos largos; lo rugoso con relieve según su tipo. */
    function pintarTramo(id, f) {
        var w = 300, h = L.montana.ancho, c = lienzo(w, h), x = c.getContext("2d"), r = azar(hash(id));
        var c0 = (f.colores || [])[0] || "#e9ecef", c1 = (f.colores || [])[1] || "#868e96", i;
        redondo(x, 2, 2, w - 4, h - 4, 14);
        x.save(); x.clip();
        x.fillStyle = degradado(x, 0, 0, 0, h, [[0, c0], [1, c1]]); x.fillRect(0, 0, w, h);
        if (f.clase === "liso") {
            x.strokeStyle = "rgba(255,255,255,0.75)"; x.lineWidth = 10;
            for (i = 0; i < 4; i++) { x.beginPath(); x.moveTo(20 + i * 76, h); x.lineTo(60 + i * 76, 0); x.stroke(); }
            x.lineWidth = 3; for (i = 0; i < 4; i++) { x.beginPath(); x.moveTo(42 + i * 76, h); x.lineTo(82 + i * 76, 0); x.stroke(); }
            if (id === "maderaPulidaTramo") { x.strokeStyle = "rgba(92,40,0,0.3)"; x.lineWidth = 2; for (i = 0; i < 5; i++) { x.beginPath(); x.moveTo(0, 12 + i * 12); x.bezierCurveTo(100, 6 + i * 12, 200, 20 + i * 12, 300, 10 + i * 12); x.stroke(); } }
            if (id === "sedaTramo") { x.strokeStyle = "rgba(255,255,255,0.4)"; x.lineWidth = 6; for (i = 0; i < 4; i++) { x.beginPath(); x.moveTo(0, 10 + i * 18); x.quadraticCurveTo(150, i * 18 - 6, 300, 14 + i * 18); x.stroke(); } }
        } else if (id === "empedrado" || id === "grava" || id === "piedraIrregular") {
            var n = id === "grava" ? 90 : id === "empedrado" ? 26 : 16;
            for (i = 0; i < n; i++) {
                var rr = id === "grava" ? 4 + r() * 5 : id === "empedrado" ? 13 + r() * 9 : 16 + r() * 14, px = r() * w, py = r() * h;
                x.fillStyle = "rgba(0,0,0,0.35)"; x.beginPath(); x.arc(px + 2, py + 3, rr, 0, 6.3); x.fill();
                x.fillStyle = r() < 0.5 ? c0 : "#868e96"; x.beginPath(); x.arc(px, py, rr, 0, 6.3); x.fill();
                x.fillStyle = "rgba(255,255,255,0.35)"; x.beginPath(); x.arc(px - rr * 0.3, py - rr * 0.3, rr * 0.35, 0, 6.3); x.fill();
            }
            if (id === "piedraIrregular") { x.strokeStyle = "rgba(30,30,30,0.6)"; x.lineWidth = 3; for (i = 0; i < 4; i++) { x.beginPath(); var yy = r() * h, xx = r() * w; x.moveTo(xx, yy); for (var k = 0; k < 4; k++) { xx += 14 + r() * 16; yy += (r() - 0.5) * 22; x.lineTo(xx, yy); } x.stroke(); } }
        } else if (id === "cortezaTramo") {
            x.strokeStyle = "rgba(40,20,5,0.75)"; x.lineWidth = 5;
            for (i = 0; i < 10; i++) { x.beginPath(); var y2 = r() * h; x.moveTo(0, y2); for (var k2 = 0; k2 <= w; k2 += 20) x.lineTo(k2, y2 + (r() - 0.5) * 16); x.stroke(); }
            x.fillStyle = "rgba(255,216,168,0.25)"; for (i = 0; i < 40; i++) x.fillRect(r() * w, r() * h, 10 + r() * 20, 3);
        } else if (id === "cementoTramo") {
            for (i = 0; i < 60; i++) { var cx = r() * w, cy = r() * h, cr = 2 + r() * 5; x.fillStyle = "rgba(0,0,0,0.35)"; x.beginPath(); x.arc(cx, cy, cr, 0, 6.3); x.fill(); x.fillStyle = "rgba(255,255,255,0.3)"; x.beginPath(); x.arc(cx - 1, cy - 1, cr * 0.5, 0, 6.3); x.fill(); }
            for (i = 0; i < 300; i++) { x.fillStyle = r() < 0.5 ? "rgba(0,0,0,0.25)" : "rgba(255,255,255,0.3)"; x.fillRect(r() * w, r() * h, 2, 2); }
        } else {
            for (i = 0; i < 700; i++) { x.fillStyle = r() < 0.5 ? "rgba(0,0,0,0.35)" : "rgba(255,255,255,0.45)"; x.fillRect(r() * w, r() * h, 2 + r() * 2.5, 2 + r() * 2.5); }
        }
        x.restore();
        redondo(x, 2, 2, w - 4, h - 4, 14);
        x.strokeStyle = f.clase === "liso" ? "rgba(255,255,255,0.9)" : "rgba(0,0,0,0.45)"; x.lineWidth = 4; x.stroke();
        return c;
    }

    // ---------------- actividad 4: el taller

    function fondoTaller() {
        var c = lienzo(W, H), x = c.getContext("2d"), r = azar(21), t = L.taller, i, k;
        // pared de tablas
        for (i = 0; i < 12; i++) {
            x.fillStyle = degradado(x, 0, 0, 0, 600, [[0, i % 2 ? "#5c3a1a" : "#6b4423"], [1, i % 2 ? "#3b2208" : "#4a2c10"]]);
            x.fillRect(i * 110, 0, 110, 600);
            x.fillStyle = "rgba(0,0,0,0.3)"; x.fillRect(i * 110, 0, 3, 600);
            x.strokeStyle = "rgba(255,200,140,0.12)"; x.lineWidth = 2;
            for (k = 0; k < 5; k++) { x.beginPath(); x.moveTo(i * 110 + 10 + r() * 80, 0); x.bezierCurveTo(i * 110 + r() * 110, 200, i * 110 + r() * 110, 400, i * 110 + 10 + r() * 80, 600); x.stroke(); }
        }
        // lámparas colgantes cálidas
        [300, 980].forEach(function (lx) {
            x.fillStyle = degradado(x, 0, 90, 0, 520, [[0, "rgba(255,236,170,0.28)"], [1, "rgba(255,236,170,0)"]]);
            poli(x, [{ x: lx - 40, y: 90 }, { x: lx + 40, y: 90 }, { x: lx + 220, y: 520 }, { x: lx - 220, y: 520 }]); x.fill();
            x.strokeStyle = "#212529"; x.lineWidth = 3; x.beginPath(); x.moveTo(lx, 0); x.lineTo(lx, 64); x.stroke();
            poli(x, [{ x: lx - 16, y: 64 }, { x: lx + 16, y: 64 }, { x: lx + 44, y: 92 }, { x: lx - 44, y: 92 }]); x.fillStyle = "#2f9e44"; x.fill();
            x.save(); x.shadowColor = "#ffe066"; x.shadowBlur = 24; x.fillStyle = "#fff9db"; x.beginPath(); x.ellipse(lx, 92, 30, 6, 0, 0, 6.3); x.fill(); x.restore();
        });
        // tablero de herramientas (perforado); las herramientas que se mecen las dibuja la escena
        redondo(x, 40, 110, 300, 230, 12); x.fillStyle = "#c9a27a"; x.fill(); x.strokeStyle = "#7a4b1e"; x.lineWidth = 6; x.stroke();
        x.fillStyle = "rgba(92,58,26,0.45)";
        for (i = 60; i < 330; i += 20) for (k = 130; k < 330; k += 20) { x.beginPath(); x.arc(i, k, 2.5, 0, 6.3); x.fill(); }
        // tubos luminosos (el líquido lo dibuja la escena)
        [1170, 1220].forEach(function (tx) {
            redondo(x, tx - 15, 120, 30, 300, 15); x.fillStyle = "rgba(200,255,240,0.2)"; x.fill(); x.strokeStyle = "rgba(220,255,245,0.8)"; x.lineWidth = 3; x.stroke();
            cilindro(x, tx, 410, 20, 6, 14, "#c98a4b", "#5c2e0a"); cilindro(x, tx, 110, 20, 6, 12, "#c98a4b", "#5c2e0a");
        });
        // tubo de transporte desde la prensa hasta la máquina (por detrás)
        tubo(x, [{ x: 640, y: 520 }, { x: 640, y: 470 }, { x: 860, y: 470 }, { x: 860, y: 200 }, { x: 760, y: 150 }], 26, "rgba(102,217,232,0.35)", "rgba(220,255,250,0.35)");
        // poste de las palancas
        var pl = t.palancas;
        sombraSuelo(x, 1055, 592, 120, 14, 0.45);
        redondo(x, 950, 300, 210, 260, 16); x.fillStyle = degradado(x, 950, 0, 1160, 0, [[0, "#495057"], [0.5, "#868e96"], [1, "#343a40"]]); x.fill();
        x.strokeStyle = "#212529"; x.lineWidth = 4; x.stroke();
        ["rugoso", "liso"].forEach(function (k2) { var p = pl[k2]; redondo(x, p.x - 18, p.y - 8, 36, 150, 14); x.fillStyle = "#212529"; x.fill(); });
        x.font = "bold 18px Fredoka, Arial"; x.textAlign = "center"; x.fillStyle = "#fff4e6";
        x.fillText("RUGOSA", pl.rugoso.x, 520); x.fillStyle = "#d0ebff"; x.fillText("LISA", pl.liso.x, 520);
        // suelo y banco de trabajo
        x.fillStyle = degradado(x, 0, 590, 0, 720, [[0, "#495057"], [1, "#212529"]]); x.fillRect(0, 590, 1280, 130);
        var by = 596;
        x.fillStyle = degradado(x, 0, by - 40, 0, by, [[0, "#a0703c"], [1, "#d9a066"]]);
        poli(x, [{ x: 40, y: by }, { x: 1240, y: by }, { x: 1210, y: by - 40 }, { x: 70, y: by - 40 }]); x.fill();
        x.fillStyle = degradado(x, 0, by, 0, 720, [[0, "#8a5a2b"], [1, "#4a2c10"]]); x.fillRect(40, by, 1200, 124);
        x.strokeStyle = "rgba(60,30,5,0.35)"; x.lineWidth = 2;
        for (k = 0; k < 8; k++) { x.beginPath(); x.moveTo(40, by + 10 + k * 15); x.bezierCurveTo(400, by + k * 15, 800, by + 20 + k * 15, 1240, by + 8 + k * 15); x.stroke(); }
        x.fillStyle = "rgba(255,230,200,0.5)"; x.fillRect(40, by, 1200, 3);
        // prensa de inspección (tornillo de banco)
        var pr = t.prensa;
        x.fillStyle = "#343a40"; redondo(x, pr.x - 120, pr.y + 16, 240, 30, 8); x.fill();
        [-1, 1].forEach(function (s) {
            redondo(x, pr.x + s * 104 - 16, pr.y - 54, 32, 74, 8);
            x.fillStyle = degradado(x, pr.x + s * 104 - 16, 0, pr.x + s * 104 + 16, 0, [[0, "#495057"], [0.5, "#adb5bd"], [1, "#343a40"]]); x.fill();
        });
        x.strokeStyle = "#868e96"; x.lineWidth = 8; x.beginPath(); x.moveTo(pr.x + 120, pr.y - 16); x.lineTo(pr.x + 176, pr.y - 16); x.stroke();
        x.fillStyle = "#e03131"; x.beginPath(); x.arc(pr.x + 180, pr.y - 16, 10, 0, 6.3); x.fill();
        // vibrómetro
        var v = t.vibro;
        x.fillStyle = "#212529"; x.beginPath(); x.arc(v.x, v.y, v.r + 8, 0, 6.3); x.fill();
        x.fillStyle = "#f8f9fa"; x.beginPath(); x.arc(v.x, v.y, v.r, 0, 6.3); x.fill();
        x.strokeStyle = "#ff922b"; x.lineWidth = 6; x.beginPath(); x.arc(v.x, v.y, v.r - 9, Math.PI * 1.1, Math.PI * 1.9); x.stroke();
        x.font = "bold 12px Fredoka, Arial"; x.fillStyle = "#495057"; x.fillText("VIBRA", v.x, v.y + 24);
        vineta(x);
        return c;
    }
    /** Cuerpo de la Rodadora (sin ruedas ni ventanas): las dos se dibujan aparte y cambian. */
    function lienzoRodadora() {
        var c = lienzo(420, 260), x = c.getContext("2d"), cx = 210, cy = 120;
        sombraSuelo(x, cx, 236, 190, 18, 0.45);
        // chasis
        redondo(x, 20, 60, 380, 130, 30); x.fillStyle = degradado(x, 0, 60, 0, 190, [[0, "#ffe066"], [0.5, "#fab005"], [1, "#e67700"]]); x.fill();
        x.strokeStyle = "#a35b00"; x.lineWidth = 6; x.stroke();
        // cabina
        redondo(x, 90, 14, 240, 70, 24); x.fillStyle = degradado(x, 0, 14, 0, 84, [[0, "#ffd8a8"], [1, "#fd7e14"]]); x.fill(); x.strokeStyle = "#a63e00"; x.lineWidth = 5; x.stroke();
        // huecos de las ventanas
        [cx - 64, cx + 64].forEach(function (wx) { redondo(x, wx - 40, cy - 66, 80, 64, 12); x.fillStyle = "#212529"; x.fill(); x.strokeStyle = "#a63e00"; x.lineWidth = 4; x.stroke(); });
        // franjas y remaches
        x.fillStyle = "rgba(255,255,255,0.35)"; x.fillRect(30, 70, 360, 6);
        for (var i = 0; i < 12; i++) { x.fillStyle = "#a35b00"; x.beginPath(); x.arc(40 + i * 31, 176, 4, 0, 6.3); x.fill(); }
        // tubo de escape y antena
        x.fillStyle = "#495057"; redondo(x, 360, 30, 22, 40, 6); x.fill();
        x.strokeStyle = "#495057"; x.lineWidth = 4; x.beginPath(); x.moveTo(120, 14); x.lineTo(110, -10); x.stroke();
        // pasos de rueda
        [cx - 110, cx + 110].forEach(function (wx) { x.fillStyle = "#3b2208"; x.beginPath(); x.arc(wx, 190, 58, Math.PI, 0); x.fill(); });
        return c;
    }
    /** Placa atornillada donde va la textura de una pieza del taller. */
    function lienzoPlaca() {
        var c = lienzo(200, 160), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.3)"; redondo(x, 10, 14, 184, 140, 18); x.fill();
        redondo(x, 6, 6, 184, 140, 18); x.fillStyle = degradado(x, 0, 6, 0, 146, [[0, "#dee2e6"], [1, "#868e96"]]); x.fill();
        x.strokeStyle = "#495057"; x.lineWidth = 5; x.stroke();
        redondo(x, 24, 22, 148, 108, 10); x.fillStyle = "rgba(33,37,41,0.18)"; x.fill();
        return c;
    }
    function lienzoBoton(c0, c1, c2, R0) {
        var s = R0 * 2 + 20, c = lienzo(s, s + 10), x = c.getContext("2d"), cx = s / 2, cy = s / 2;
        x.fillStyle = "rgba(0,0,0,0.35)"; x.beginPath(); x.ellipse(cx, cy + 12, R0, R0 * 0.92, 0, 0, 6.3); x.fill();
        x.fillStyle = c2; x.beginPath(); x.arc(cx, cy + 6, R0, 0, 6.3); x.fill();
        var gg = x.createRadialGradient(cx - R0 * 0.35, cy - R0 * 0.45, 4, cx, cy, R0);
        gg.addColorStop(0, c0); gg.addColorStop(0.55, c1); gg.addColorStop(1, c2);
        x.fillStyle = gg; x.beginPath(); x.arc(cx, cy, R0, 0, 6.3); x.fill();
        x.strokeStyle = "#ffffff"; x.lineWidth = 5; x.stroke();
        return c;
    }

    // ------------------------------------------------------------------ dibujo dinámico común (Graphics)

    function engrane(g, cx, cy, r, n, ang, color, alfa) {
        var pts = [], paso = Math.PI * 2 / (n * 4);
        for (var i = 0; i < n * 4; i++) { var rr = i % 4 < 2 ? r : r * 0.78, a = ang + i * paso; pts.push({ x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr }); }
        g.fillStyle(0x3b1d06, (alfa || 1) * 0.5); g.fillPoints(pts.map(function (p) { return { x: p.x + 4, y: p.y + 5 }; }), true);
        g.fillStyle(color, alfa || 1); g.fillPoints(pts, true);
        g.lineStyle(2, 0xffffff, 0.35 * (alfa || 1)); g.strokePoints(pts, true);
        g.fillStyle(0x5c2e0a, alfa || 1); g.fillCircle(cx, cy, r * 0.42);
        g.fillStyle(0xffd8a8, alfa || 1); g.fillCircle(cx, cy, r * 0.18);
    }
    /**
     * Relieve de una superficie sobre (x, y) dentro de un radio: lo rugoso con bultos (luz arriba a la izquierda y sombra)
     * y grietas que brillan en naranja; lo liso con una banda de reflejo que lo cruza. a = fuerza (0..1).
     */
    function relieve(g, x, y, radio, id, clase, a, fase, comp) {
        if (a <= 0) return;
        comp = comp || {};
        var r = azar(hash(id) + 3), i;
        if (clase === "rugoso") {
            var nb = Math.round(10 + (comp.relieve == null ? 0.7 : comp.relieve) * 14);
            for (i = 0; i < nb; i++) {
                var an = r() * Math.PI * 2, d = Math.sqrt(r()) * radio * 0.85, bx = x + Math.cos(an) * d, by = y + Math.sin(an) * d * 0.8, br = 3 + r() * radio * 0.06;
                g.fillStyle(0x1a0d00, 0.45 * a); g.fillCircle(bx + br * 0.4, by + br * 0.5, br);
                g.fillStyle(0xffe8cc, 0.7 * a); g.fillCircle(bx - br * 0.3, by - br * 0.35, br * 0.6);
            }
            var ng = Math.round(2 + (comp.grietas == null ? 0.5 : comp.grietas) * 4);
            for (i = 0; i < ng; i++) {
                var px = x + (r() - 0.5) * radio * 1.3, py = y + (r() - 0.5) * radio, pts = [{ x: px, y: py }];
                for (var k = 0; k < 4; k++) { px += (r() - 0.3) * radio * 0.28; py += (r() - 0.5) * radio * 0.3; pts.push({ x: px, y: py }); }
                g.lineStyle(5, 0x1a0d00, 0.55 * a); g.strokePoints(pts, false);
                g.lineStyle(2, NARANJA, (0.5 + 0.5 * Math.sin(fase * 6 + i)) * a); g.strokePoints(pts, false);
            }
        } else {
            var s = ((fase * 0.7) % 1) * 2 - 0.5, bxx = x - radio + s * radio * 2;
            g.fillStyle(0xffffff, 0.45 * a);
            g.fillPoints([{ x: bxx - 20, y: y + radio * 0.8 }, { x: bxx + 10, y: y + radio * 0.8 }, { x: bxx + 50, y: y - radio * 0.8 }, { x: bxx + 20, y: y - radio * 0.8 }], true);
            g.fillStyle(0xd0ebff, 0.25 * a); g.fillEllipse(x, y, radio * 1.6, radio * 1.2);
        }
    }

    // ------------------------------------------------------------------ escena Phaser

    function Escena() { Phaser.Scene.call(this, { key: "modulo-rugoso" }); }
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
            var terminar = function () { if (hecho) return; hecho = true; if (fin) { try { fin(); } catch (e) { console.error("[Rugoso] tween", e); } } resolve(); };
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
            stroke: borde || "#3b1d06", strokeThickness: Math.max(3, Math.round(tam / 6))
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
        this.amb = { luz: 0, fiesta: 0 };

        this.lienzoTex("fondo-modulo", fondoModulo());
        this.lienzoTex("fondo-detector", fondoDetector());
        this.lienzoTex("fondo-montana", fondoMontana());
        this.lienzoTex("fondo-taller", fondoTaller());
        this.lienzoTex("nube", lienzoNube());
        this.lienzoTex("rodadora", lienzoRodadora());
        this.lienzoTex("placa", lienzoPlaca());
        this.lienzoTex("palanca-rugoso", lienzoBoton("#ffd8a8", "#f76707", "#a63e00", 34));
        this.lienzoTex("palanca-liso", lienzoBoton("#d0ebff", "#339af0", "#1864ab", 34));
        Object.keys(S.fichas).forEach(function (id) { var f = S.fichas[id]; if (f.colores) self.lienzoTex("tramo-" + id, pintarTramo(id, f)); });
        // con zoom (la montaña) la cámara no se sale del mundo: sin franjas oscuras
        this.cameras.main.setBounds(0, 0, W, H);
        this.fondo = this.add.image(0, 0, "fondo-modulo").setOrigin(0, 0).setDepth(0);
        this.gBase = this.add.graphics().setDepth(4);
        this.gFx = this.add.graphics().setDepth(45);
        this.gTop = this.add.graphics().setDepth(70);
        // motas de polvo dorado que flotan (se agitan cuando algo rugoso vibra)
        this.motas = [];
        for (var i = 0; i < 16; i++) this.motas.push({ im: this.img("punto", Math.random() * W, 120 + Math.random() * 440, 0.25 + Math.random() * 0.35).setDepth(3).setAlpha(0.3).setTint(0xffd8a8), v: 5 + Math.random() * 10, f: Math.random() * 6 });
        this.velo = this.add.rectangle(W / 2, H / 2, W, H, 0xffffff).setDepth(95).setAlpha(0);
        this.barra = this.img("brillo", -200, H / 2, 1).setDepth(96).setAlpha(0);
        this.barra.setDisplaySize(260, 900);
        // Pipo: protagonista de la montaña y mascota de las demás actividades
        this.pipo = this.img("pipo", -200, -200, 0.55).setDepth(50).setOrigin(0.5, 0.95).setVisible(false);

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

    /** Pipo como mascota: se asoma en una esquina y aplaude en los cierres. */
    P.mascota = function (x, y, s) { this.pipo.setPosition(x, y).setScale((s || 0.5) / kz("pipo")).setVisible(true).setFlipX(false); this.pipoBase = { x: x, y: y }; };
    P.aplaudePipo = function () {
        if (!this.pipo.visible) return Promise.resolve();
        var y0 = this.pipo.y;
        sonar("chispa");
        return this.tw({ targets: this.pipo, y: y0 - 26, duration: 180, yoyo: true, repeat: 2, ease: "Sine.easeOut" });
    };

    /** Un objeto del inventario: sombra + dibujo dentro de un contenedor. */
    P.crearObj = function (id, x, y, s) {
        var f = S.fichas[id] || {};
        var key = this.textures.exists("obj-" + id) ? "obj-" + id : "punto";
        var som = this.img("sombra", 0, 56, 0.6).setAlpha(0.8);
        var im = this.img(key, 0, 0, 1);
        var c = this.add.container(x, y, [som, im]).setDepth(30).setScale(s);
        var o = { id: id, clase: R.claseDe(S.fichas, id), nombre: f.nombre || id, comp: f.comportamiento || {}, sonido: f.sonido, cont: c, im: im, som: som, x0: x, y0: y, s: s, hecho: false, vivo: true };
        this.objs.push(o);
        return o;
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
        var t = this.texto(x, y, txt, 38, color || "#ffffff", borde || "#a63e00").setDepth(80).setScale(0.4).setAlpha(0);
        var self = this;
        return this.tw({ targets: t, scale: 1, alpha: 1, y: y - 30, duration: 320, ease: "Back.easeOut" })
            .then(function () { return self.tw({ targets: t, alpha: 0, y: y - 70, duration: 600, delay: 500, onComplete: function () { t.destroy(); } }); });
    };
    P.sacudir = function (obj, ms, fuerza) {
        var x0 = obj.x, y0 = obj.y, self = this;
        return this.anim(ms || 450, function (p) { var k = (1 - p) * (fuerza || 7); obj.x = x0 + (Math.random() - 0.5) * 2 * k; obj.y = y0 + (Math.random() - 0.5) * k; }, "Linear")
            .then(function () { obj.x = x0; obj.y = y0; return self; });
    };
    /** Rebote amigable: el objeto se aplasta, se estira y queda donde estaba. */
    P.rebote = function (cont) {
        var sx = cont.scaleX, sy = cont.scaleY, self = this;
        return this.tw({ targets: cont, scaleX: sx * 1.25, scaleY: sy * 0.75, duration: 120 })
            .then(function () { return self.tw({ targets: cont, scaleX: sx * 0.85, scaleY: sy * 1.2, y: cont.y - 50, duration: 220, ease: "Sine.easeOut" }); })
            .then(function () { return self.tw({ targets: cont, scaleX: sx, scaleY: sy, y: cont.y + 50, duration: 260, ease: "Bounce.easeOut" }); });
    };
    P.duda = function (x, y) {
        var q = this.texto(x, y - 80, "?", 46, "#fff3bf", "#e67700").setDepth(80).setAlpha(0);
        return this.tw({ targets: q, alpha: 1, y: q.y - 20, duration: 300, ease: "Back.easeOut" }).then(function () { setTimeout(function () { q.destroy(); }, 700); });
    };
    /** Explorar con un toque: el objeto suena con su textura; lo liso brilla y lo rugoso suelta granitos. */
    P.explorar = function (o) {
        var self = this, x = o.cont.x, y = o.cont.y;
        sonar(o.sonido || (o.clase === "liso" ? "ting" : "pulsoRugoso"));
        if (o.clase === "liso") {
            var b = this.img("brillo", x - 50, y, 0.7).setDepth(32).setAlpha(0.9).setBlendMode(Phaser.BlendModes.ADD);
            this.tw({ targets: b, x: x + 50, alpha: 0, duration: 420, onComplete: function () { b.destroy(); } });
        } else this.chispas(x, y, 8, "grano", [0xffd8a8, 0xffffff, 0xadb5bd], { vel: 140, g: 260, vida: 0.6, s: 0.6 });
        return this.tw({ targets: o.cont, scale: o.s * 1.12, duration: 120, yoyo: true }).then(function () { return self; });
    };
    P.aviso = function (clave) { var t = S.reto[clave]; if (t) emitir("aviso", { voz: { texto: t, quien: "zoe" } }); };

    // ------------------------------------------------------------------ entrada del dedo

    var GESTOS = {};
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

    // ================================================================== ACTIVIDAD 1: el Módulo Rugoso

    P.montarModulo = function () {
        this.M = { ranuras: [], giro: 0, vel: 0.4, sensor: 0, azul: 0, aguja: 0, agujaObj: 0, niega: 0, barrido: -1, burb: [], cerca: null, escaneo: 0, capas: [] };
        for (var i = 0; i < 12; i++) this.M.burb.push({ t: Math.random(), k: i % 2, x: (Math.random() - 0.5) * 14, r: 3 + Math.random() * 4 });
        this.mascota(1120, 470, 0.42);
    };
    P.ponerModulo = function (ids) {
        var self = this, m = L.modulo;
        var lista = ids.map(function (id, i) { return self.crearObj(id, m.mesa[i], m.yMesa, 0.5); });
        var n = this.estadoReto.meta.length;
        for (var i = 0; i < n; i++) this.M.ranuras.push({ x: 640 + (i - (n - 1) / 2) * 92, y: m.yRanura, lleno: false, o: null });
        return this.entranObjs(lista);
    };
    function cercaPlaca(x, y) { var p = L.modulo.placa; return dist(x, y, p.x, p.y) < (Number(S.reto.imanPx) || 120) || (y < 380 && y > 150 && x > 440 && x < 860); }
    GESTOS.modulo = {
        bajar: function (x, y, p) {
            var o = this.objEn(x, y, 80);
            if (!o) return;
            p.o = o; p.dx = o.cont.x - x; p.dy = o.cont.y - y;
            o.cont.setDepth(55);
            sonar("agarrar");
            this.tw({ targets: o.cont, scale: o.s * 1.12, duration: 140 });
        },
        mover: function (x, y, p) {
            if (!p.o) return;
            p.o.cont.x = clamp(x + p.dx, 40, W - 40); p.o.cont.y = clamp(y + p.dy, 40, H - 30);
            var cerca = cercaPlaca(p.o.cont.x, p.o.cont.y);
            if (cerca && this.M.cerca !== p.o) { this.M.cerca = p.o; this.M.escaneo = 0; sonar("sensor"); }
            if (!cerca && this.M.cerca === p.o) { this.M.cerca = null; p.o.cont.angle = 0; }
        },
        subir: function (x, y, p) {
            var o = p.o;
            if (!o) return;
            var cerca = cercaPlaca(o.cont.x, o.cont.y);
            this.M.cerca = null; o.cont.angle = 0;
            if (p.mov < 14) { this.explorar(o); return this.volver(o, 300); }
            if (!cerca) { sonar("soltar"); return this.volver(o); }
            return this.probarModulo(o);
        }
    };
    P.probarModulo = function (o) {
        var self = this, m = L.modulo, pl = m.placa, M = this.M;
        o.ocupado = true;
        sonar("soltar");
        var res = R.evaluar(this.estadoReto, o.id, "rugoso");
        var llegar = this.tw({ targets: o.cont, x: pl.x, y: pl.y - 30, scale: o.s * 1.15, angle: 0, duration: 260, ease: "Sine.easeOut" });
        M.sensor = 1;
        if (res.tipo === "acierto") {
            o.hecho = true;
            var z = M.ranuras.filter(function (k) { return !k.lleno; })[0] || { x: 640, y: m.yRanura };
            z.lleno = true; z.o = o;
            var anim = llegar.then(function () {
                // escaneo 3D: el objeto se divide en tres capas que se separan y vuelven
                sonar("escaneo");
                M.escaneo = 1; M.foco = o;
                var capas = [-1, 1].map(function (k) { var c = self.add.image(o.cont.x, o.cont.y, o.im.texture.key).setScale(o.im.scaleX * o.cont.scale).setDepth(54).setAlpha(0.55).setTint(k < 0 ? 0x5c2e0a : 0xffd8a8); return { im: c, k: k }; });
                return self.anim(900, function (t) {
                    var sep = Math.sin(t * Math.PI) * 26;
                    capas.forEach(function (c) { c.im.x = o.cont.x + c.k * sep; c.im.y = o.cont.y - c.k * sep * 0.6; });
                }).then(function () { capas.forEach(function (c) { c.im.destroy(); }); });
            }).then(function () {
                M.agujaObj = 1; M.vel = 3.5; M.relieveOn = 1;
                sonar("clackCrocDing"); sonar("engranaje");
                self.onomato((S.reto.acierto || {}).onomatopeya || "¡Clack-croc-ding!", 640, 270, "#fff4e6", "#a63e00");
                self.chispas(pl.x, pl.y - 30, 12, "tuerca", [0xffd8a8, 0xadb5bd, 0xffe066], { vel: 260, g: 420, vida: 1, s: 0.5 });
                self.chispas(pl.x, pl.y - 30, 6, "resorte", [0xced4da, 0xffd8a8], { vel: 220, g: 420, vida: 1, s: 0.6 });
                self.chispas(pl.x, pl.y - 40, 14, "chispa", [0xffffff, 0xffe066, NARANJA], { vel: 200, g: 0, vida: 0.7, s: 0.4, add: true });
                M.frascos = 1; M.vapor = 1; sonar("vapor");
                return self.tw({ targets: o.cont, x: z.x, y: z.y, scale: 0.24, angle: 0, duration: 520, ease: "Back.easeOut" });
            }).then(function () { M.foco = null; M.escaneo = 0; self.onda(z.x, z.y, NARANJA, 0.9); sonar("led"); o.cont.setDepth(31); self.aplaudePipo(); });
            emitir("correcto", { id: o.id, completo: res.completo, n: res.n, total: res.total, anim: anim, voz: voz(S.reto.acierto) });
            return anim;
        }
        // liso: luz uniforme, aguja quieta, los sensores «niegan», rebote amigable y vuelta a la mesa
        var vuelta = llegar.then(function () {
            M.azul = 1; M.niega = 1; M.foco = o; M.escaneo = 1;
            sonar("ting");
            return sleep(650);
        }).then(function () {
            M.foco = null; M.escaneo = 0;
            sonar("boing");
            self.onomato((S.reto.rechazo || {}).onomatopeya || "¡Boing!", o.cont.x, o.cont.y - 70, "#e7f5ff", "#1864ab");
            self.onda(o.cont.x, o.cont.y, AZUL, 1.2);
            return self.rebote(o.cont);
        }).then(function () { return self.volver(o, 560); });
        emitir("incorrecto", { id: o.id, rechazos: res.rechazos, veces: res.veces, voz: voz(S.reto.rechazo) });
        return vuelta;
    };
    P.dibujarModulo = function (dt) {
        var m = L.modulo, g = this.gBase, f = this.gFx, M = this.M, t = this.t, self = this;
        M.sensor = Math.max(0, M.sensor - dt * 0.7); M.azul = Math.max(0, M.azul - dt * 0.8); M.niega = Math.max(0, M.niega - dt * 0.9);
        M.vel = lerp(M.vel, M.fiesta ? 4 : 0.4, dt * 0.8);
        M.giro += dt * M.vel;
        M.aguja = lerp(M.aguja, M.agujaObj, dt * 5);
        if (M.agujaObj > 0 && !M.fiesta) M.agujaObj = Math.max(0, M.agujaObj - dt * 0.35);
        M.frascos = Math.max(0, (M.frascos || 0) - dt * 1.2);
        g.clear(); f.clear();
        // engranajes
        m.engranes.forEach(function (e) { engrane(g, e.x, e.y, e.r, e.n, M.giro * e.d * (60 / e.r) * 0.4, 0xe8a15a, 1); });
        // burbujas en los tubos
        m.tubos.forEach(function (tb, k) {
            M.burb.forEach(function (b) {
                if (b.k !== k) return;
                b.t = (b.t + dt * (0.12 + M.vel * 0.08)) % 1;
                var y = lerp(tb.y1 - 14, tb.y0 + 14, b.t);
                g.fillStyle(0xe6fcf5, 0.55); g.fillCircle(tb.x + b.x * 0.6, y, b.r); g.fillStyle(0xffffff, 0.8); g.fillCircle(tb.x + b.x * 0.6 - 1, y - 1, b.r * 0.4);
            });
        });
        // sensores: se abren al acercar un objeto; parpadean «no» en el rechazo; en la fiesta, todos a la vez
        var cerca = !!M.cerca;
        m.sensores.forEach(function (s, i) {
            var on = Math.max(M.sensor, cerca ? 1 : 0, M.fiesta ? 0.6 + 0.4 * Math.sin(t * 8 + i) : 0);
            if (M.niega > 0) on = Math.sin(t * 22) > 0 ? M.niega : 0;
            var col = M.azul > 0 ? AZUL : NARANJA;
            g.fillStyle(0x16271f, 1); g.fillCircle(s.x, s.y, 18);
            g.fillStyle(col, 0.25 + on * 0.75); g.fillCircle(s.x, s.y, 14);
            if (on > 0.2) { g.fillStyle(col, on * 0.25); g.fillCircle(s.x, s.y, 30); g.fillStyle(0xffffff, on); g.fillCircle(s.x - 4, s.y - 4, 4); }
        });
        // haces de los sensores hacia la placa
        if (cerca || M.escaneo) {
            var foco = M.foco || M.cerca;
            if (foco && foco.vivo) {
                m.sensores.forEach(function (s) { f.fillStyle(M.azul > 0 ? AZUL : NARANJA, 0.12); f.fillTriangle(s.x, s.y, foco.cont.x - 60, foco.cont.y + 40, foco.cont.x + 60, foco.cont.y + 40); });
                // línea de escaneo que recorre el objeto de arriba abajo
                var fy = foco.cont.y - 60 + ((t * 1.6) % 1) * 120;
                f.lineStyle(4, M.azul > 0 ? 0xffffff : NARANJA, 0.9); f.lineBetween(foco.cont.x - 70, fy, foco.cont.x + 70, fy);
                // el objeto gira lento y se ve su textura
                if (!foco.hecho) foco.cont.angle = Math.sin(t * 2.2) * 15;
                relieve(f, foco.cont.x, foco.cont.y, 60 * foco.cont.scale / 0.5, foco.id, M.azul > 0 ? "liso" : foco.clase, 0.9, t, foco.comp);
            }
        }
        // placa iluminada (azul uniforme en el rechazo)
        if (M.azul > 0) { g.fillStyle(AZUL, M.azul * 0.45); g.fillPoints([{ x: 446, y: 362 }, { x: 480, y: 320 }, { x: 868, y: 320 }, { x: 834, y: 362 }], true); }
        // aguja del dial: de la gota (izquierda) a la piedrita (derecha)
        var d = m.dial, a = Math.PI * (1.05 + 0.9 * M.aguja) + (M.niega > 0 ? Math.sin(t * 30) * 0.05 : 0);
        g.lineStyle(4, 0x212529, 1); g.lineBetween(d.x, d.y, d.x + Math.cos(a) * (d.r - 6), d.y + Math.sin(a) * (d.r - 6));
        g.fillStyle(0x212529, 1); g.fillCircle(d.x, d.y, 5);
        // LED del tablero
        for (var i = 0; i < 6; i++) { var on2 = Math.sin(t * (1.4 + i * 0.6) + i) > 0.2 || M.fiesta; g.fillStyle([VERDE, DORADO, NARANJA, CIAN, 0xff6b6b, VERDE][i], on2 ? 0.95 : 0.2); g.fillCircle(624 + i * 30, 433, 7); }
        // ranuras de recepción
        M.ranuras.forEach(function (z) {
            g.fillStyle(0x16271f, 1); g.fillRoundedRect(z.x - 36, z.y - 26, 72, 52, 10);
            g.lineStyle(3, z.lleno ? NARANJA : 0xffd8a8, z.lleno ? 1 : 0.6); g.strokeRoundedRect(z.x - 36, z.y - 26, 72, 52, 10);
            if (z.lleno) { g.fillStyle(NARANJA, 0.2 + (M.fiesta ? 0.3 * Math.sin(t * 6) : 0)); g.fillRoundedRect(z.x - 36, z.y - 26, 72, 52, 10); }
        });
        // la placa late cuando se puede jugar
        if (this.entradaOn && !cerca) { var pul = 0.5 + 0.5 * Math.sin(t * 4); g.lineStyle(4, 0xffe066, 0.25 + pul * 0.35); g.strokeEllipse(660, 340, 380 + pul * 10, 60); }
        if (cerca) { g.lineStyle(7, 0xffffff, 0.9); g.strokeEllipse(660, 340, 400, 66); }
        // frascos que tintinean y vapor
        if (M.frascos > 0) for (var k2 = 0; k2 < 6; k2++) { var fx = [70, 160, 250, 1020, 1110, 1200][k2]; f.fillStyle(0xffffff, M.frascos * 0.8); f.fillCircle(fx + Math.sin(t * 40 + k2) * 3, 290, 4); }
        if (M.vapor > 0) { M.vapor = Math.max(0, M.vapor - dt); if (Math.random() < 0.5) this.chispas(m.vapor.x, m.vapor.y, 1, "resplandor", [0xffffff], { vel: 40, g: -40, vida: 1.4, s: 0.3, ang: -Math.PI / 2, abre: 0.6 }); }
        else if (Math.random() < 0.004) { M.vapor = 0.6; sonar("vapor"); }
        // barrido de luz de abajo arriba (cierre)
        if (M.barrido >= 0) {
            var yb = lerp(560, 120, M.barrido);
            f.fillStyle(0xffe066, 0.35); f.fillRect(430, yb - 12, 430, 24);
            f.fillStyle(0xffffff, 0.5); f.fillRect(430, yb - 3, 430, 6);
        }
        void self;
    };
    P.celebrarModulo = function () {
        var self = this, M = this.M, m = L.modulo;
        M.fiesta = 1; M.agujaObj = 1;
        sonar("completo"); sonar("motor");
        this.aplaudePipo();
        M.ranuras.forEach(function (z, i) { setTimeout(function () { if (escena && z.o && z.o.vivo) { self.tw({ targets: z.o.cont, y: z.y - 16, duration: 200, yoyo: true }); self.onda(z.x, z.y, NARANJA, 0.9); sonar("led"); } }, 300 + i * 220); });
        var lluvia = setInterval(function () { if (escena) self.chispas(440 + Math.random() * 400, 140, 3, "grano", PIEDRAS, { vel: 120, g: 380, vida: 1.4, s: 0.7, ang: -Math.PI / 2, abre: 2.4 }); }, 90);
        return this.anim(1600, function (t) { M.barrido = t; }, "Sine.easeInOut").then(function () {
            M.barrido = -1;
            self.chispas(640, 260, 40, "estrellita", CONFETI, { vel: 360, g: 220, vida: 1.3, s: 0.5 });
            self.chispas(m.placa.x, m.placa.y, 24, "chispa", [0xffffff, 0xffe066], { vel: 260, g: 0, vida: 0.9, s: 0.4, add: true });
            return sleep(1200);
        }).then(function () { clearInterval(lluvia); });
    };

    // ================================================================== ACTIVIDAD 2: el detector

    P.montarDetector = function () {
        var d = L.detector, self = this;
        this.M = { sel: null, escaneado: null, ver: null, verA: 0, verT: 0, onda: 0, paneles: [0, 0], panelObj: [0, 0], cupula: 0, minis: [], insignias: {}, robots: [], fase: 0, marcados: [] };
        this.M.det = this.cosa(this.img("detector", d.base.x, d.base.y - 40, 0.62).setDepth(56));
        ["rugoso", "liso"].forEach(function (k) {
            var p = d.insignias[k];
            var im = self.cosa(self.img("insignia-" + k, p.x, p.y, 0.8).setDepth(60).setAlpha(0).setScale(0.1));
            var et = self.cosa(self.texto(p.x, p.y + 62, k === "liso" ? "LISO" : "RUGOSO", 22, "#ffffff", k === "liso" ? "#1864ab" : "#a63e00").setDepth(61).setAlpha(0));
            self.M.insignias[k] = { im: im, et: et, x: p.x, y: p.y, on: false };
        });
        [{ x: 990, tinte: 0x99e9f2 }, { x: 1240, tinte: 0xffc078 }].forEach(function (r, i) {
            var im = self.cosa(self.img("robot", r.x, 300, 0.5).setOrigin(0.5, 0.92).setDepth(8).setTint(r.tinte));
            self.M.robots.push({ im: im, x0: 980 + i * 150, f: i * 2, asoma: 0 });
        });
        this.pipo.setVisible(false);
    };
    P.ponerDetector = function (ids) {
        var self = this, d = L.detector;
        var lista = ids.map(function (id, i) { var o = self.crearObj(id, d.pedestales[i], d.yObj, 0.46); o.insignia = null; return o; });
        this.tw({ targets: this.M.det, y: d.base.y - 60, duration: 600, yoyo: true, ease: "Sine.easeInOut" });
        return this.entranObjs(lista);
    };
    P.insigniasVisibles = function (on) {
        var self = this;
        ["rugoso", "liso"].forEach(function (k, i) {
            var s = self.M.insignias[k];
            if (s.on === on) return;
            s.on = on;
            // tweens directos (no P.tw): al ocultar se cancelan los de aparecer y su plazo no los vuelve a mostrar
            self.tweens.killTweensOf([s.im, s.et]);
            if (on) { sonar("aparece"); self.tweens.add({ targets: s.im, alpha: 1, scale: 0.8 / kz("insignia-" + k), duration: 380, delay: i * 120, ease: "Back.easeOut" }); self.tweens.add({ targets: s.et, alpha: 1, duration: 300, delay: i * 120 }); }
            else { self.tweens.add({ targets: s.im, alpha: 0, scale: 0.1, duration: 220 }); self.tweens.add({ targets: s.et, alpha: 0, duration: 200 }); }
        });
    };
    P.elegirObjDet = function (o) {
        var M = this.M, d = L.detector;
        if (M.sel === o) return;
        if (M.sel && !M.sel.hecho) this.tw({ targets: M.sel.cont, y: M.sel.y0, scale: M.sel.s, duration: 220 });
        M.sel = o; M.escaneado = null; M.ver = null;
        this.insigniasVisibles(false);
        sonar("agarrar");
        this.tw({ targets: o.cont, y: d.yObj - 26, scale: o.s * 1.12, duration: 260, ease: "Back.easeOut" });
    };
    P.insigniaEn = function (x, y) {
        var d = L.detector, que = null, M = this.M;
        ["rugoso", "liso"].forEach(function (k) { if (M.insignias[k].on && dist(x, y, d.insignias[k].x, d.insignias[k].y) < d.rIns + 10) que = k; });
        return que;
    };
    GESTOS.detector = {
        bajar: function (x, y, p) {
            var M = this.M, det = M.det;
            if (M.ocupado) return;
            var ins = this.insigniaEn(x, y);
            if (ins) { p.ins = ins; return; }
            if (dist(x, y, det.x, det.y) < 90) { p.det = true; p.dx = det.x - x; p.dy = det.y - y; sonar("agarrar"); return; }
            var o = this.objEn(x, y, 90);
            if (o) p.o = o;
        },
        mover: function (x, y, p) {
            if (!p.det) return;
            var M = this.M, det = M.det;
            det.x = clamp(x + p.dx, 60, W - 60); det.y = clamp(y + p.dy, 80, H - 60);
            // imán suave: si pasa cerca de un objeto lo escanea
            var lente = { x: det.x - 18, y: det.y - 18 };
            // si ya hay un objeto elegido, solo ese se escanea (la lupa puede pasar por encima de otros)
            var o = M.sel && !M.sel.hecho ? M.sel : this.objEn(lente.x, lente.y + 20, (Number(S.reto.imanPx) || 100) / 0.9);
            if (o && dist(lente.x, lente.y, o.cont.x, o.cont.y) < (Number(S.reto.imanPx) || 100)) { this.puntero = null; this.escanear(o); }
        },
        subir: function (x, y, p) {
            var M = this.M;
            if (p.ins) {
                if (p.mov > 30 || this.insigniaEn(x, y) !== p.ins) return;
                return this.marcar(p.ins);
            }
            if (p.det) { this.detABase(); return; }
            if (p.o && p.mov < 30) { this.elegirObjDet(p.o); this.explorar(p.o); }
            void M;
        }
    };
    P.detABase = function () {
        var b = L.detector.base;
        sonar("regreso");
        return this.tw({ targets: this.M.det, x: b.x, y: b.y - 40, angle: 0, duration: 520, ease: "Back.easeOut" });
    };
    /** El detector se engancha sobre el objeto y lo recorre; luego la pantalla muestra la textura ampliada. */
    P.escanear = function (o) {
        var self = this, M = this.M, ms = Number(S.reto.escaneoMs) || 1600;
        if (M.ocupado) return Promise.resolve();
        M.ocupado = true;
        this.elegirObjDet(o);
        sonar("escaneo");
        var det = M.det;
        return this.tw({ targets: det, x: o.cont.x + 18, y: o.cont.y - 10, duration: 220, ease: "Sine.easeOut" }).then(function () {
            M.escaneando = o; M.escT = 0;
            return self.anim(ms, function (t) { M.escT = t; det.angle = Math.sin(t * Math.PI * 4) * 8; det.y = o.cont.y - 10 + Math.sin(t * Math.PI * 2) * 12; });
        }).then(function () {
            M.escaneando = null;
            M.escaneado = o; M.ver = o; M.verA = 0; M.verT = 0;
            self.mostrarZoom(o);
            if (o.clase === "rugoso") { sonar("descubrimiento"); M.panelObj = [1, 1]; M.robots.forEach(function (r) { r.asoma = 1.6; }); }
            else { sonar("ting"); M.panelObj = [0.08, 0.08]; }
            return self.detABase();
        }).then(function () { M.ocupado = false; self.insigniasVisibles(true); });
    };
    /** Vista ampliada en la pantalla holográfica: tres capas (profundidad) que se separan si es rugoso. */
    P.mostrarZoom = function (o) {
        var self = this, p = L.detector.pantalla, M = this.M;
        if (M.zoom) M.zoom.forEach(function (z) { z.destroy(); });
        var key = o.im.texture.key, s = 0.78;
        var capas = [this.img(key, p.x, p.y, s).setDepth(40).setTint(0x2b1600).setAlpha(o.clase === "rugoso" ? 0.5 : 0),
            this.img(key, p.x, p.y, s).setDepth(41),
            this.img(key, p.x, p.y, s).setDepth(42).setTint(0xffe8cc).setAlpha(o.clase === "rugoso" ? 0.35 : 0)];
        capas.forEach(function (c) { c.setScale(0.1); self.tw({ targets: c, scale: s / kz(key), duration: 360, ease: "Back.easeOut" }); });
        M.zoom = capas;
        if (o.clase === "rugoso") {
            this.anim(1400, function (t) { var sep = Math.sin(t * Math.PI) * 18; capas[0].x = p.x + sep; capas[0].y = p.y + sep * 0.7; capas[2].x = p.x - sep; capas[2].y = p.y - sep * 0.7; });
        }
    };
    P.marcar = function (clase) {
        var self = this, M = this.M, o = M.escaneado, d = L.detector;
        if (!o) { this.aviso("escaneaPrimero"); return; }
        var res = R.evaluar(this.estadoReto, o.id, clase);
        var s = M.insignias[clase];
        if (res.tipo === "acierto") {
            o.hecho = true;
            M.escaneado = null; M.ocupado = true;
            sonar("sello");
            var ins = this.cosa(this.img("insignia-" + clase, s.x, s.y, 0.8).setDepth(62));
            this.insigniasVisibles(false);
            var mini = d.minis[M.marcados.length] || d.minis[0];
            M.marcados.push({ o: o, clase: clase });
            M.cupula = 1;
            var anim = this.tw({ targets: ins, x: o.cont.x + 44, y: o.y0 - 40, scale: 0.32 / kz("insignia-" + clase), duration: 520, ease: "Back.easeOut" }).then(function () {
                self.onda(o.cont.x, o.cont.y, clase === "liso" ? AZUL : NARANJA, 1.1);
                self.tw({ targets: o.cont, y: o.y0, scale: o.s, duration: 260 });
                self.chispas(o.cont.x, o.cont.y, 14, clase === "liso" ? "chispa" : "grano", clase === "liso" ? [0xffffff, 0xa5d8ff] : PIEDRAS, { vel: 200, g: clase === "liso" ? 0 : 300, vida: 0.8, s: 0.45, add: clase === "liso" });
                // la mini pantalla guarda la textura
                var m = self.cosa(self.img(o.im.texture.key, mini.x, mini.y, 0.3).setDepth(12).setAlpha(0));
                self.tw({ targets: m, alpha: 1, duration: 400 });
                M.minis.push({ x: mini.x, y: mini.y, clase: clase, id: o.id, comp: o.comp });
                if (M.zoom) { var z = M.zoom; M.zoom = null; z.forEach(function (c) { self.tw({ targets: c, alpha: 0, scale: 0.05, duration: 260, onComplete: function () { c.destroy(); } }); }); }
                M.ver = null; M.sel = null; M.panelObj = [0, 0]; M.ocupado = false;
            });
            emitir("correcto", { id: o.id, completo: res.completo, n: res.n, total: res.total, anim: anim, voz: vozAcierto(clase) });
            return anim;
        }
        sonar("selloRebota");
        this.tw({ targets: s.im, y: s.y - 30, duration: 160, yoyo: true, ease: "Sine.easeOut" });
        this.duda(o.cont.x, o.cont.y);
        if (o.clase === "rugoso") M.panelObj = [1, 1]; else M.panelObj = [0.08, 0.08];
        this.mostrarZoom(o); M.verT = 0;
        emitir("incorrecto", { id: o.id, rechazos: res.rechazos, veces: res.veces, voz: voz(S.reto.rechazo) });
        return Promise.resolve();
    };
    P.dibujarDetector = function (dt) {
        var d = L.detector, g = this.gBase, f = this.gFx, M = this.M, t = this.t, p = d.pantalla;
        g.clear(); f.clear();
        M.cupula = Math.max(0, M.cupula - dt * 0.8);
        M.paneles[0] = lerp(M.paneles[0], M.panelObj[0], dt * 3); M.paneles[1] = lerp(M.paneles[1], M.panelObj[1], dt * 3);
        // líneas de escaneo de la pantalla (suben en bucle)
        for (var i = 0; i < 3; i++) { var yy = p.y + 110 - ((t * 0.4 + i / 3) % 1) * 220; g.lineStyle(2, 0x66d9e8, 0.25); g.lineBetween(p.x - 180, yy, p.x + 180, yy); }
        // aro de la pantalla
        g.lineStyle(4, M.ver ? (M.ver.clase === "rugoso" ? NARANJA : 0xffffff) : 0x66d9e8, M.ver ? 0.9 : 0.4 + 0.2 * Math.sin(t * 2)); g.strokeCircle(p.x, p.y, p.r + 6);
        // relieve ampliado en la pantalla
        if (M.ver && M.ver.vivo) { M.verT += dt; relieve(f, p.x, p.y, p.r * 0.85, M.ver.id + "z", M.ver.clase, Math.min(1, M.verT * 1.5), t, M.ver.comp); }
        // paneles de profundidad: zigzag (rugoso) o línea plana (liso)
        d.paneles.forEach(function (px, k) {
            for (var b = 0; b < 8; b++) {
                var alto = M.ver ? (M.ver.clase === "rugoso" ? (0.25 + 0.75 * Math.abs(Math.sin(t * 5 + b * 1.7 + k))) * M.paneles[k] : 0.06) : 0.05 + 0.05 * Math.sin(t * 2 + b);
                var by = 300 - b * 26;
                g.fillStyle(M.ver && M.ver.clase === "rugoso" ? NARANJA : CIAN, 0.2 + alto * 0.8); g.fillRoundedRect(px - 18, by - 20, 36 * Math.max(0.1, alto), 18, 4);
            }
        });
        // cúpula que late (pulso fuerte al marcar)
        var cu = d.cupula, pl = 0.4 + 0.2 * Math.sin(t * 3) + M.cupula;
        g.fillStyle(0x99e9f2, 0.15 * pl); g.fillEllipse(cu.x, cu.y + 10, 150 + M.cupula * 60, 150 + M.cupula * 60);
        g.fillStyle(0xff6b6b, 0.6 + 0.4 * Math.sin(t * 6)); g.fillCircle(cu.x, cu.y - 74, 7);
        // robots que ruedan por la estantería y se asoman cuando hay un descubrimiento
        M.robots.forEach(function (r, i) {
            r.asoma = Math.max(0, r.asoma - dt);
            r.im.x = r.x0 + Math.sin(t * 0.5 + r.f) * 50;
            r.im.y = 300 - (r.asoma > 0 ? Math.abs(Math.sin(r.asoma * 8)) * 18 : 0);
            r.im.setFlipX(Math.cos(t * 0.5 + r.f) < 0);
            r.im.angle = r.asoma > 0 ? Math.sin(t * 20 + i) * 6 : 0;
        });
        // focos: el del objeto elegido brilla más
        this.objs.forEach(function (o) {
            var sel = o === M.sel, pl2 = sel ? 0.5 + 0.2 * Math.sin(t * 5) : 0.15;
            g.fillStyle(0xfff4d6, pl2 * 0.35); g.fillEllipse(o.x0, d.yObj + 50, 150, 34);
            if (o.hecho) { g.fillStyle(o.clase === "liso" ? AZUL : NARANJA, 0.25 + 0.1 * Math.sin(t * 3)); g.fillEllipse(o.x0, d.yObj + 46, 130, 30); }
        });
        // escaneo: línea que baja por el objeto
        if (M.escaneando) {
            var o2 = M.escaneando, ly = o2.cont.y - 60 + M.escT * 120;
            f.lineStyle(5, 0x99e9f2, 0.9); f.lineBetween(o2.cont.x - 70, ly, o2.cont.x + 70, ly);
            f.fillStyle(0x99e9f2, 0.12); f.fillRect(o2.cont.x - 70, o2.cont.y - 60, 140, ly - o2.cont.y + 60);
        }
        // mini pantallas: relieve chiquito de lo guardado
        M.minis.forEach(function (m) { relieve(f, m.x, m.y, 34, m.id + "m", m.clase, 0.7, t, m.comp); });
        // gran onda del cierre
        if (M.onda > 0) { g.lineStyle(10, 0x99e9f2, Math.max(0, 1 - M.onda) * 0.8); g.strokeCircle(d.base.x, d.base.y - 40, M.onda * 1400); }
        // el detector late cuando se puede usar
        if (this.entradaOn && M.sel && !M.escaneado && !M.ocupado) { var pul = 0.5 + 0.5 * Math.sin(t * 5); g.lineStyle(4, 0xffe066, 0.4 + pul * 0.5); g.strokeCircle(M.det.x - 18, M.det.y - 18, 56 + pul * 6); }
        if (this.entradaOn && M.escaneado) ["rugoso", "liso"].forEach(function (k) { var s = M.insignias[k]; g.lineStyle(4, 0xffe066, 0.35 + 0.35 * Math.sin(t * 5)); g.strokeCircle(s.x, s.y, d.rIns + 6); });
    };
    P.celebrarDetector = function () {
        var self = this, M = this.M, d = L.detector;
        sonar("completo"); sonar("descubrimiento");
        this.insigniasVisibles(false);
        M.robots.forEach(function (r) { r.asoma = 3; });
        // las 4 texturas en mosaico en la pantalla grande: rugosas a la izquierda, lisas a la derecha
        var p = d.pantalla, iz = 0, de = 0;
        M.marcados.forEach(function (mk) {
            var lado = mk.clase === "rugoso" ? -1 : 1, k = lado < 0 ? iz++ : de++;
            var im = self.cosa(self.img(mk.o.im.texture.key, p.x + lado * 90, p.y - 50 + k * 100, 0.01).setDepth(43));
            self.tw({ targets: im, scale: 0.34 / kz(mk.o.im.texture.key), duration: 420, delay: 200 + (iz + de) * 140, ease: "Back.easeOut" });
        });
        return this.anim(1800, function (t) { M.onda = t; }, "Sine.easeOut").then(function () {
            M.onda = 0;
            self.chispas(p.x, p.y, 36, "estrellita", CONFETI, { vel: 340, g: 200, vida: 1.3, s: 0.5 });
            return sleep(1200);
        });
    };

    // ================================================================== ACTIVIDAD 3: la montaña

    P.montarMontana = function () {
        var self = this;
        this.M = { tramos: [], actual: 0, fase: "espera", estrella: 0, estrellaObj: 0, senales: {}, nubes: [], camara: null, cascada: 0, cristales: 0, polvo: 0 };
        [[120, 120, 0.9, 12], [540, 80, 0.7, 8], [900, 150, 0.8, 10]].forEach(function (n) { self.M.nubes.push({ im: self.cosa(self.img("nube", n[0], n[1], n[2]).setDepth(1).setAlpha(0.9)), v: n[3] }); });
        var c = L.montana.cima;
        this.M.cofre = this.cosa(this.img("cofre", c.x, c.y + 6, 0.5).setDepth(20));
        this.M.tapa = this.cosa(this.img("tapa", c.x, c.y - 22, 0.5).setDepth(21));
        this.M.estrellaIm = this.cosa(this.img("estrella", c.x, c.y - 40, 0.36).setDepth(19).setTint(0x868e96).setAlpha(0.6));
        ["rugoso", "liso"].forEach(function (k) {
            var im = self.cosa(self.img("insignia-" + k, 0, -100, 0.6).setDepth(62).setAlpha(0));
            var poste = self.cosa(self.add.rectangle(0, -100, 10, 60, 0x7a4b1e).setDepth(61).setAlpha(0));
            self.M.senales[k] = { im: im, poste: poste, x: 0, y: -100, on: false };
        });
        this.pipo.setVisible(true).setFlipX(false).setScale(0.55 / kz("pipo"));
        var t0 = L.montana.tramos[0].a;
        this.pipo.setPosition(t0.x, t0.y + 8);
        this.pipoBase = null;
    };
    P.ponerMontana = function (ids) {
        var self = this, m = L.montana;
        this.M.tramos = ids.map(function (id, i) {
            var T = m.tramos[i], f = S.fichas[id] || {}, mid = enSeg(0.5, T.a, T.b);
            var len = dist(T.a.x, T.a.y, T.b.x, T.b.y), ang = Math.atan2(T.b.y - T.a.y, T.b.x - T.a.x);
            var im = self.cosa(self.add.image(mid.x, mid.y, "tramo-" + id).setDepth(6).setRotation(ang).setAlpha(0));
            im.setDisplaySize(len + 8, m.ancho);
            var ic = self.cosa(self.img(self.textures.exists("obj-" + f.icono) ? "obj-" + f.icono : "punto", mid.x - Math.sin(ang) * 0 + 0, mid.y + 54, 0.26).setDepth(7).setAlpha(0));
            return { id: id, clase: R.claseDe(S.fichas, id), nombre: f.nombre, im: im, ic: ic, T: T, mid: mid, ang: ang, len: len, hecho: false, i: i };
        });
        return Promise.all(this.M.tramos.map(function (tr, i) {
            return sleep(i * 220).then(function () { sonar("aparece"); self.tw({ targets: tr.ic, alpha: 1, duration: 400 }); return self.tw({ targets: tr.im, alpha: 1, duration: 500 }); });
        }));
    };
    P.tramoEn = function (x, y) {
        var M = this.M, tr = M.tramos[M.actual];
        if (!tr) return null;
        var A = tr.T.a, B = tr.T.b, dx = B.x - A.x, dy = B.y - A.y, k = clamp(((x - A.x) * dx + (y - A.y) * dy) / (dx * dx + dy * dy), 0, 1);
        return dist(x, y, A.x + dx * k, A.y + dy * k) < 70 ? tr : null;
    };
    P.senalEn = function (x, y) {
        var M = this.M, que = null;
        ["rugoso", "liso"].forEach(function (k) { var s = M.senales[k]; if (s.on && dist(x, y, s.x, s.y) < 62) que = k; });
        return que;
    };
    P.senalesVisibles = function (on) {
        var M = this.M, self = this, tr = M.tramos[M.actual];
        ["rugoso", "liso"].forEach(function (k, i) {
            var s = M.senales[k];
            if (on && tr) {
                var pos = tr.T.s[i];
                s.x = pos.x; s.y = pos.y;
                s.im.setPosition(pos.x, pos.y - 260).setScale(0.6 / kz("insignia-" + k));
                s.poste.setPosition(pos.x, pos.y + 70 - 260);
                s.on = true;
                sonar("aparece");
                self.tweens.killTweensOf([s.im, s.poste]);
                self.tweens.add({ targets: s.im, y: pos.y, alpha: 1, duration: 520, delay: i * 140, ease: "Bounce.easeOut" });
                self.tweens.add({ targets: s.poste, y: pos.y + 70, alpha: 1, duration: 520, delay: i * 140, ease: "Bounce.easeOut" });
            } else if (s.on) {
                s.on = false;
                self.tweens.killTweensOf([s.im, s.poste]);
                self.tweens.add({ targets: [s.im, s.poste], alpha: 0, duration: 260 });
            }
        });
    };
    GESTOS.montana = {
        bajar: function (x, y, p) {
            var M = this.M;
            if (M.fase === "probando" || M.fase === "avanza") return;
            var s = this.senalEn(x, y);
            if (s) { p.senal = s; return; }
            if (this.tramoEn(x, y)) { p.tramo = true; return; }
            if (M.fase === "espera") p.fuera = true;
        },
        subir: function (x, y, p) {
            if (p.senal && this.senalEn(x, y) === p.senal) return this.elegirSenal(p.senal);
            if (p.tramo && this.tramoEn(x, y)) return this.probarTramo();
        }
    };
    /** Pipo pisa el tramo: lo rugoso lo frena (zoom, grietas, vibración, polvo); lo liso lo hace deslizar con estela. */
    P.probarTramo = function () {
        var self = this, M = this.M, tr = M.tramos[M.actual], cam = this.cameras.main;
        if (!tr) return;
        M.fase = "probando";
        M.probado = true;
        this.senalesVisibles(false);
        var A = tr.T.a, B = tr.T.b, pipo = this.pipo;
        pipo.setFlipX(B.x < A.x);
        var ida;
        if (tr.clase === "rugoso") {
            ida = this.anim(1300, function (t) {
                var k = t * 0.45, q = enSeg(k, A, B), salto = Math.abs(Math.sin(t * Math.PI * 6)) * 7;
                pipo.setPosition(q.x, q.y + 8 - salto);
                if (Math.random() < 0.15) { sonar("crunch"); self.chispas(q.x, q.y + 6, 3, "grano", PIEDRAS, { vel: 90, g: 260, vida: 0.6, s: 0.5 }); }
            }, "Linear").then(function () {
                M.zoomTr = tr; M.relA = 0;
                var mid = enSeg(0.45, A, B);
                return self.anim(600, function (t) { cam.setZoom(1 + 0.4 * t); cam.centerOn(lerp(640, mid.x, t), lerp(360, mid.y - 20, t)); });
            }).then(function () {
                sonar("friccion");
                M.polvo = 1;
                var q = enSeg(0.45, A, B);
                self.chispas(q.x, q.y, 16, "grano", PIEDRAS, { vel: 160, g: 300, vida: 0.8, s: 0.6 });
                return Promise.all([self.sacudir(tr.im, 600, 4), self.sacudir(pipo, 600, 3)]);
            }).then(function () { return sleep(900); })
              .then(function () { return self.anim(600, function (t) { cam.setZoom(1.4 - 0.4 * t); var mid = enSeg(0.45, A, B); cam.centerOn(lerp(mid.x, 640, t), lerp(mid.y - 20, 360, t)); }); })
              .then(function () { M.zoomTr = null; });
        } else {
            sonar("fiuuu");
            ida = this.anim(1100, function (t) {
                var q = enSeg(t * 0.55, A, B);
                pipo.setPosition(q.x, q.y + 8); pipo.angle = Math.sin(t * Math.PI) * -8;
                M.estela = { tr: tr, k: t * 0.55 };
                if (Math.random() < 0.5) self.chispas(q.x, q.y, 1, "chispa", [0xffffff, 0xa5d8ff], { vel: 40, g: 0, vida: 0.7, s: 0.35, add: true });
            }, "Sine.easeOut").then(function () { M.reflejo = 1; return sleep(900); }).then(function () { pipo.angle = 0; });
        }
        return ida.then(function () {
            var q0 = pipo.x, y0 = pipo.y;
            pipo.setFlipX(B.x > A.x);
            return self.anim(600, function (t) { pipo.setPosition(lerp(q0, A.x, t), lerp(y0, A.y + 8, t) - Math.abs(Math.sin(t * Math.PI * 3)) * 6); });
        }).then(function () {
            pipo.setFlipX(B.x < A.x);
            M.estela = null;
            M.fase = "elige";
            self.senalesVisibles(true);
        });
    };
    P.elegirSenal = function (clase) {
        var self = this, M = this.M, tr = M.tramos[M.actual];
        if (!tr || M.fase !== "elige") { if (!M.probado) this.aviso("pruebaPrimero"); return; }
        var res = R.evaluar(this.estadoReto, tr.id, clase);
        if (res.tipo === "acierto") {
            tr.hecho = true; tr.trans = 0;
            M.fase = "avanza";
            sonar("sello");
            this.senalesVisibles(false);
            var A = tr.T.a, B = tr.T.b, pipo = this.pipo;
            var anim = this.anim(700, function (t) { tr.trans = t; }).then(function () {
                M.cristales = 1;
                if (clase === "rugoso") {
                    return self.anim(1300, function (t) {
                        var q = enSeg(t, A, B); pipo.setPosition(q.x, q.y + 8 - Math.abs(Math.sin(t * Math.PI * 5)) * 10);
                        if (Math.random() < 0.12) sonar("pasoFirme");
                    }, "Linear");
                }
                sonar("fiuuu");
                return self.anim(1000, function (t) { var q = enSeg(t, A, B); pipo.setPosition(q.x, q.y + 8); M.estela = { tr: tr, k: t }; if (Math.random() < 0.6) self.chispas(q.x, q.y, 1, "chispa", [0xffffff, 0xa5d8ff], { vel: 40, g: 0, vida: 0.8, s: 0.35, add: true }); }, "Sine.easeInOut");
            }).then(function () {
                M.estela = null;
                M.estrellaObj = (M.actual + 1) / M.tramos.length;
                M.cascada = 1;
                sonar("estrella");
                self.chispas(M.estrellaIm.x, M.estrellaIm.y, 10, "estrellita", [0xffe066, 0xffffff], { vel: 160, g: 60, vida: 0.9, s: 0.4 });
                M.actual++;
                M.probado = false;
                M.fase = "espera";
                var sig = M.tramos[M.actual];
                if (sig) pipo.setFlipX(sig.T.b.x < sig.T.a.x);
            });
            emitir("correcto", { id: tr.id, completo: res.completo, n: res.n, total: res.total, anim: anim, voz: vozAcierto(clase) });
            return anim;
        }
        if (res.tipo !== "rechazo") return;
        var s = M.senales[clase];
        sonar("selloRebota");
        this.tw({ targets: s.im, y: s.y + 30, angle: 20, duration: 200, yoyo: true, ease: "Bounce.easeOut" });
        this.duda(this.pipo.x, this.pipo.y - 30);
        this.tw({ targets: this.pipo, angle: 10, duration: 150, yoyo: true, repeat: 1 });
        emitir("incorrecto", { id: tr.id, rechazos: res.rechazos, veces: res.veces, voz: voz(S.reto.rechazo) });
    };
    P.dibujarMontana = function (dt) {
        var g = this.gBase, f = this.gFx, M = this.M, t = this.t, m = L.montana, self = this;
        g.clear(); f.clear();
        M.nubes.forEach(function (n) { n.im.x += n.v * dt; if (n.im.x > W + 160) n.im.x = -160; });
        M.estrella = lerp(M.estrella, M.estrellaObj, dt * 3);
        var es = M.estrellaIm;
        if (M.estrella > 0.02) { es.clearTint(); es.setAlpha(0.45 + 0.55 * M.estrella); g.fillStyle(0xffe066, 0.25 * M.estrella); g.fillCircle(es.x, es.y, 40 + 40 * M.estrella); }
        // cascadas: gotitas que caen (más en el acierto)
        M.cascada = Math.max(0, M.cascada - dt * 0.6);
        [[300, 330, 120], [1220, 340, 150]].forEach(function (cs) {
            for (var i = 0; i < 6; i++) { var k = (t * 0.9 + i / 6) % 1; g.fillStyle(0xffffff, 0.7); g.fillCircle(cs[0] + Math.sin(i * 7) * 10, cs[1] + k * cs[2], 3); }
            if (M.cascada > 0 && Math.random() < 0.4) self.chispas(cs[0], cs[1] + cs[2], 2, "gota", CONFETI, { vel: 120, g: 300, vida: 0.8, s: 0.4, ang: -Math.PI / 2, abre: 1.6 });
        });
        // cristales que titilan (y se encienden con cada acierto)
        M.cristales = Math.max(0, M.cristales - dt * 0.7);
        [[480, 640, 0xb197fc], [930, 560, 0x66d9e8], [720, 300, 0xf783ac], [1170, 430, 0xffd43b]].forEach(function (c, i) {
            var a = 0.15 + 0.15 * Math.sin(t * 3 + i * 2) + M.cristales * 0.5 + (M.fiesta ? 0.4 : 0);
            g.fillStyle(c[2], a); g.fillCircle(c[0], c[1] - 14, 22 + M.cristales * 12);
        });
        // tramos: el siguiente late; los resueltos se transforman
        M.tramos.forEach(function (tr, i) {
            var A = tr.T.a, B = tr.T.b, nx = -Math.sin(tr.ang), ny = Math.cos(tr.ang), w = m.ancho / 2;
            if (i === M.actual && self.entradaOn && M.fase !== "probando") {
                var pul = 0.5 + 0.5 * Math.sin(t * 5);
                g.lineStyle(6, 0xffe066, 0.3 + pul * 0.5);
                g.strokePoints([{ x: A.x + nx * (w + 6), y: A.y + ny * (w + 6) }, { x: B.x + nx * (w + 6), y: B.y + ny * (w + 6) }, { x: B.x - nx * (w + 6), y: B.y - ny * (w + 6) }, { x: A.x - nx * (w + 6), y: A.y - ny * (w + 6) }], true);
            }
            if (tr.hecho) {
                var k = tr.trans == null ? 1 : tr.trans;
                if (tr.clase === "rugoso") {
                    // escalones con agarres
                    var n = 6;
                    for (var e = 0; e < n * k; e++) {
                        var q = enSeg((e + 0.5) / n, A, B);
                        f.lineStyle(6, 0x5c3a1a, 0.9); f.lineBetween(q.x + nx * w, q.y + ny * w, q.x - nx * w, q.y - ny * w);
                        f.lineStyle(2, 0xffd8a8, 0.9); f.lineBetween(q.x + nx * w - 3, q.y + ny * w - 3, q.x - nx * w - 3, q.y - ny * w - 3);
                        f.fillStyle(NARANJA, 1); f.fillCircle(q.x - nx * (w - 6), q.y - ny * (w - 6), 5);
                    }
                } else {
                    // puente de cristal con barandas de luz
                    var B2 = enSeg(k, A, B);
                    f.fillStyle(0xd0ebff, 0.45); f.fillPoints([{ x: A.x + nx * w, y: A.y + ny * w }, { x: B2.x + nx * w, y: B2.y + ny * w }, { x: B2.x - nx * w, y: B2.y - ny * w }, { x: A.x - nx * w, y: A.y - ny * w }], true);
                    [w + 4, -(w + 4)].forEach(function (o2) {
                        f.lineStyle(5, 0xffffff, 0.6 + 0.3 * Math.sin(t * 4)); f.lineBetween(A.x + nx * o2, A.y + ny * o2 - 16, B2.x + nx * o2, B2.y + ny * o2 - 16);
                        for (var pp = 0; pp <= 4 * k; pp++) { var q2 = enSeg(pp / 4, A, B); f.lineStyle(3, 0xa5d8ff, 0.8); f.lineBetween(q2.x + nx * o2, q2.y + ny * o2, q2.x + nx * o2, q2.y + ny * o2 - 16); }
                    });
                }
            }
        });
        // relieve iluminado en el zoom (rugoso)
        if (M.zoomTr) { M.relA = Math.min(1, (M.relA || 0) + dt * 2); var z = M.zoomTr, q3 = enSeg(0.45, z.T.a, z.T.b); relieve(f, q3.x, q3.y, 46, z.id, "rugoso", M.relA, t, { relieve: 0.9, grietas: 0.8 }); }
        // estela luminosa y reflejo (liso)
        if (M.estela) { var e2 = M.estela, A2 = e2.tr.T.a, Q = enSeg(e2.k, A2, e2.tr.T.b); f.lineStyle(14, 0xffffff, 0.45); f.lineBetween(A2.x, A2.y - 6, Q.x, Q.y - 6); f.lineStyle(5, 0xa5d8ff, 0.9); f.lineBetween(A2.x, A2.y - 6, Q.x, Q.y - 6); }
        if (M.reflejo > 0) {
            M.reflejo = Math.max(0, M.reflejo - dt * 1.1);
            var tr2 = M.tramos[M.actual];
            if (tr2) { var q4 = enSeg(1 - M.reflejo, tr2.T.a, tr2.T.b); f.fillStyle(0xffffff, 0.6 * M.reflejo); f.fillCircle(q4.x, q4.y, 26); }
        }
        // las señales se mecen un poco
        ["rugoso", "liso"].forEach(function (k2, i) { var s = M.senales[k2]; if (s.on) { s.im.angle = Math.sin(t * 2 + i) * 4; g.lineStyle(4, 0xffe066, 0.3 + 0.3 * Math.sin(t * 5)); g.strokeCircle(s.x, s.y, 58); } });
        // Pipo respira
        if (M.fase === "espera") this.pipo.setScale((0.55 / kz("pipo")) * (1 + Math.sin(t * 3) * 0.02), 0.55 / kz("pipo"));
    };
    P.celebrarMontana = function () {
        var self = this, M = this.M, c = L.montana.cima, pipo = this.pipo;
        sonar("fanfarria");
        M.fiesta = 1;
        var x0 = pipo.x, y0 = pipo.y;
        pipo.setFlipX(false);
        return this.anim(900, function (t) { pipo.setPosition(lerp(x0, c.x - 50, t), lerp(y0, c.y + 16, t) - Math.sin(t * Math.PI) * 60); }).then(function () {
            sonar("estrella");
            self.tw({ targets: M.tapa, y: M.tapa.y - 40, angle: -30, alpha: 0.9, duration: 400 });
            M.estrellaObj = 1;
            M.cascada = 3; M.cristales = 1;
            return self.tw({ targets: M.estrellaIm, y: c.y - 110, scale: 0.6 / kz("estrella"), duration: 900, ease: "Back.easeOut" });
        }).then(function () {
            self.chispas(M.estrellaIm.x, M.estrellaIm.y, 50, "estrellita", CONFETI, { vel: 380, g: 120, vida: 1.4, s: 0.5 });
            self.chispas(M.estrellaIm.x, M.estrellaIm.y, 30, "punto", [0xffffff, 0xffe066], { vel: 260, g: 0, vida: 1, s: 0.4, add: true });
            M.nubes.forEach(function (n) { n.im.setTint(0xffe8a1); });
            return self.tw({ targets: pipo, y: pipo.y - 30, duration: 200, yoyo: true, repeat: 3 });
        }).then(function () { return sleep(900); });
    };

    // ================================================================== ACTIVIDAD 4: el taller

    P.montarTaller = function () {
        var self = this, t = L.taller;
        this.M = { prensa: null, golpes: 0, listo: false, ocupado: false, palancas: {}, ruedas: [null, null], ventanas: [null, null], bombillas: 0, nivel: 0.2, herr: 0, vibro: 0, vibroObj: 0, giro: 0, maqDx: 0, fiesta: 0 };
        var mq = t.maq;
        this.M.cuerpo = this.add.image(0, 0, "rodadora");
        this.M.gMaq = this.add.graphics();
        this.M.maq = this.cosa(this.add.container(mq.x, mq.y, [this.M.cuerpo, this.M.gMaq]).setDepth(10));
        ["rugoso", "liso"].forEach(function (k) {
            var p = t.palancas[k];
            var bola = self.cosa(self.img("palanca-" + k, p.x, p.y, 1).setDepth(36));
            self.M.palancas[k] = { bola: bola, x: p.x, y: p.y, baja: 0 };
        });
        this.M.martillo = this.cosa(this.img("martillo", t.martillo.x, t.martillo.y, 0.8).setDepth(57).setOrigin(0.5, 0.9));
        this.mascota(80, 590, 0.42);
    };
    P.crearPieza = function (id, x, y) {
        var f = S.fichas[id] || {}, ic = f.icono, key = this.textures.exists("obj-" + ic) ? "obj-" + ic : "punto";
        var som = this.img("sombra", 0, 60, 0.7).setAlpha(0.8);
        var placa = this.img("placa", 0, 0, 1);
        var im = this.img(key, 0, -2, 0.62);
        var tor = [[-76, -56], [76, -56], [-76, 56], [76, 56]].map(function (p) { return this.img("punto", p[0], p[1], 0.5).setTint(0x868e96); }, this);
        var c = this.add.container(x, y, [som, placa, im].concat(tor)).setDepth(30).setScale(0.66);
        var o = { id: id, clase: R.claseDe(S.fichas, id), nombre: f.nombre || id, comp: {}, cont: c, im: im, som: som, tor: tor, x0: x, y0: y, s: 0.66, hecho: false, vivo: true, pieza: true };
        this.objs.push(o);
        return o;
    };
    P.ponerTaller = function (ids) {
        var self = this, t = L.taller;
        var lista = ids.map(function (id, i) { return self.crearPieza(id, t.piezas[i], t.yPiezas); });
        return this.entranObjs(lista);
    };
    P.palancaEn = function (x, y) {
        var M = this.M, que = null;
        ["rugoso", "liso"].forEach(function (k) { var p = M.palancas[k]; if (dist(x, y, p.x, p.y + p.baja * 110) < 60 || (Math.abs(x - p.x) < 40 && y > p.y - 40 && y < p.y + 160)) que = k; });
        return que;
    };
    GESTOS.taller = {
        bajar: function (x, y, p) {
            var M = this.M, t = L.taller;
            if (M.ocupado) return;
            var pl = this.palancaEn(x, y);
            if (pl) { p.pal = pl; return; }
            if (M.prensa && dist(x, y, t.prensa.x, t.prensa.y - 10) < 110) { p.golpe = true; return; }
            var o = this.objEn(x, y, 90);
            if (o) p.o = o;
        },
        subir: function (x, y, p) {
            if (p.pal) return this.bajarPalanca(p.pal);
            if (p.golpe) return this.martillazo();
            if (p.o && p.mov < 40) return this.aPrensa(p.o);
        }
    };
    P.aPrensa = function (o) {
        var self = this, M = this.M, t = L.taller;
        if (M.prensa === o) return;
        if (M.prensa) { var v = M.prensa; v.ocupado = false; this.volver(v); v.tor.forEach(function (s) { s.setTint(0x868e96); }); }
        M.prensa = o; o.ocupado = true; M.golpes = 0; M.listo = false;
        sonar("prensa");
        o.cont.setDepth(40);
        return this.tw({ targets: o.cont, x: t.prensa.x, y: t.prensa.y - 14, scale: 0.86, duration: 420, ease: "Back.easeOut" }).then(function () { sonar("servo"); self.sacudir(o.cont, 200, 3); });
    };
    /** Un golpe del martillo explorador: lo rugoso vibra y suena «toc-trrr»; lo liso suena «ting» y refleja la luz. */
    P.martillazo = function () {
        var self = this, M = this.M, o = M.prensa, t = L.taller, mt = M.martillo;
        if (!o || M.golpeando) return;
        if (M.listo) { this.tw({ targets: o.cont, scale: 0.9, duration: 100, yoyo: true }); return; }
        M.golpeando = true;
        var x0 = t.martillo.x, y0 = t.martillo.y;
        return this.tw({ targets: mt, x: o.cont.x + 70, y: o.cont.y - 40, angle: 40, duration: 160, ease: "Sine.easeIn" }).then(function () {
            return self.tw({ targets: mt, angle: -10, x: o.cont.x + 40, y: o.cont.y - 10, duration: 90, ease: "Quad.easeIn" });
        }).then(function () {
            M.golpes++;
            M.herr = 1;
            o.tor.forEach(function (s, i) { if (i < M.golpes + 1) s.setTint(0xffd43b); self.tw({ targets: s, angle: s.angle + 120, duration: 200 }); });
            if (o.clase === "rugoso") {
                sonar("martilloRugoso");
                M.vibroObj = 1; M.relT = 1;
                self.sacudir(o.cont, 420, 7);
                self.chispas(o.cont.x, o.cont.y, 10, "grano", PIEDRAS, { vel: 200, g: 420, vida: 0.7, s: 0.6 });
                M.engrane = 1;
            } else {
                sonar("martilloLiso");
                M.vibroObj = 0.04; M.brilloT = 1;
                self.onda(o.cont.x, o.cont.y, 0xffffff, 1.2);
                var b = self.img("brillo", o.cont.x - 70, o.cont.y, 0.8).setDepth(46).setAlpha(0.9).setBlendMode(Phaser.BlendModes.ADD);
                self.tw({ targets: b, x: o.cont.x + 70, alpha: 0, duration: 420, onComplete: function () { b.destroy(); } });
                self.tw({ targets: mt, x: o.cont.x + 90, duration: 160 });
            }
            return self.tw({ targets: mt, x: x0, y: y0, angle: 0, duration: 280, ease: "Back.easeOut" });
        }).then(function () {
            M.golpeando = false;
            if (M.golpes >= (Number(S.reto.golpes) || 3)) { M.listo = true; sonar("led"); }
        });
    };
    P.bajarPalanca = function (clase) {
        var self = this, M = this.M, o = M.prensa, pl = M.palancas[clase], t = L.taller;
        if (!o || !M.listo) { this.tw({ targets: pl.bola, y: pl.y + 20, duration: 120, yoyo: true }); this.aviso("golpeaPrimero"); return; }
        M.ocupado = true;
        sonar("palanca");
        var res = R.evaluar(this.estadoReto, o.id, clase);
        var baja = this.anim(240, function (k) { pl.baja = k; pl.bola.y = pl.y + k * 110; });
        if (res.tipo === "acierto") {
            o.hecho = true;
            var huecos = clase === "rugoso" ? M.ruedas : M.ventanas, i = huecos[0] ? 1 : 0;
            huecos[i] = o;
            var maq = M.maq, rel = clase === "rugoso" ? t.ruedas[i] : t.ventanas[i];
            var anim = baja.then(function () {
                sonar("cinta");
                // viaja por el tubo hasta la máquina
                var ruta = [{ x: 640, y: 470 }, { x: 860, y: 470 }, { x: 860, y: 200 }, { x: maq.x + rel.x, y: maq.y + rel.y }];
                var paso = self.tw({ targets: o.cont, scale: 0.3, duration: 200 });
                ruta.forEach(function (q) { paso = paso.then(function () { return self.tw({ targets: o.cont, x: q.x, y: q.y, duration: 300, ease: "Sine.easeInOut" }); }); });
                return paso;
            }).then(function () {
                o.cont.setVisible(false);
                o.montada = { clase: clase, i: i };
                M.colocadas = (M.colocadas || 0) + 1;
                M.bombillas = Math.min(3, M.bombillas + 1);
                M.nivel = Math.min(1, M.nivel + 0.2);
                M.herr = 1.4;
                sonar("clackCrocDing");
                var q = { x: maq.x + rel.x, y: maq.y + rel.y };
                self.onda(q.x, q.y, clase === "liso" ? AZUL : NARANJA, 1.3);
                self.chispas(q.x, q.y, 14, clase === "liso" ? "chispa" : "tuerca", clase === "liso" ? [0xffffff, 0xa5d8ff] : [0xffd8a8, 0xffe066], { vel: 220, g: clase === "liso" ? 0 : 380, vida: 0.9, s: 0.45, add: clase === "liso" });
                return self.anim(260, function (k) { pl.baja = 1 - k; pl.bola.y = pl.y + (1 - k) * 110; });
            }).then(function () { M.prensa = null; M.golpes = 0; M.listo = false; M.ocupado = false; self.aplaudePipo(); });
            emitir("correcto", { id: o.id, completo: res.completo, n: res.n, total: res.total, anim: anim, voz: vozAcierto(clase) });
            return anim;
        }
        baja.then(function () {
            sonar("boing");
            return self.anim(420, function (k) { var e = 1 - k; pl.baja = e; pl.bola.y = pl.y + e * 110 - Math.sin(k * Math.PI) * 20; }, "Bounce.easeOut");
        }).then(function () { M.ocupado = false; M.pulsaMartillo = 2; });
        this.duda(o.cont.x, o.cont.y - 20);
        emitir("incorrecto", { id: o.id, rechazos: res.rechazos, veces: res.veces, voz: voz(S.reto.rechazo) });
        return Promise.resolve();
    };
    P.dibujarTaller = function (dt) {
        var g = this.gBase, f = this.gFx, M = this.M, t = this.t, T = L.taller, self = this;
        g.clear(); f.clear();
        M.herr = Math.max(0, M.herr - dt * 0.7);
        M.vibro = lerp(M.vibro, M.vibroObj, dt * 8); M.vibroObj = Math.max(0, M.vibroObj - dt * 1.2);
        M.giro += dt * (M.fiesta ? 6 : 0.3 + M.herr);
        // herramientas colgadas que se mecen
        [[90, "martillo"], [150, "rodillo"], [210, "llave"], [270, "martillo"], [320, "rodillo"]].forEach(function (h, i) {
            var a = Math.sin(t * 3 + i) * 0.12 * (M.herr + (M.fiesta ? 1 : 0.1)), px = h[0], py = 140, L2 = 120;
            var ex = px + Math.sin(a) * L2, ey = py + Math.cos(a) * L2;
            g.fillStyle(0x495057, 1); g.fillCircle(px, py, 5);
            if (h[1] === "martillo") { g.lineStyle(8, 0xa0522d, 1); g.lineBetween(px, py, ex, ey); g.fillStyle(i % 2 ? 0xe64980 : 0x7048e8, 1); g.fillRoundedRect(ex - 22, ey - 12, 44, 24, 8); }
            else if (h[1] === "rodillo") { g.lineStyle(5, 0x868e96, 1); g.lineBetween(px, py, ex, ey - 20); g.fillStyle(0x20c997, 1); g.fillRoundedRect(ex - 26, ey - 24, 52, 30, 12); g.lineStyle(2, 0xffffff, 0.5); g.lineBetween(ex - 20, ey - 16, ex + 20, ey - 16); }
            else { g.lineStyle(9, 0xadb5bd, 1); g.lineBetween(px, py, ex, ey); g.lineStyle(4, 0xadb5bd, 1); g.strokeCircle(ex, ey + 8, 12); }
        });
        // engranajes de pared
        engrane(g, 420, 140, 40, 10, M.giro, 0xc98a4b, 1);
        engrane(g, 482, 190, 26, 8, -M.giro * 1.5, 0xe8a15a, 1);
        engrane(g, 860, 120, 30, 9, -M.giro, 0xc98a4b, 1);
        // tubos luminosos: el líquido sube con cada pieza
        [1170, 1220].forEach(function (tx, k) {
            var nivel = clamp(M.nivel + Math.sin(t * 1.5 + k) * 0.04 + (M.fiesta ? 0.3 : 0), 0, 1), alto = 280 * nivel;
            g.fillStyle(k ? 0x63e6be : 0xffd43b, 0.75); g.fillRoundedRect(tx - 11, 410 - alto, 22, alto, 10);
            for (var b = 0; b < 3; b++) { var by = 410 - ((t * 0.4 + b / 3) % 1) * alto; g.fillStyle(0xffffff, 0.7); g.fillCircle(tx + Math.sin(b * 5) * 4, by, 3); }
        });
        // vibrómetro
        var v = T.vibro, a = Math.PI * 1.5 + Math.sin(t * 30) * 0.9 * M.vibro;
        g.lineStyle(4, 0xc92a2a, 1); g.lineBetween(v.x, v.y, v.x + Math.cos(a) * (v.r - 6), v.y + Math.sin(a) * (v.r - 6));
        g.fillStyle(0x212529, 1); g.fillCircle(v.x, v.y, 5);
        // luces del medidor de golpes junto a la prensa
        var n = Number(S.reto.golpes) || 3;
        for (var i = 0; i < n; i++) { var on = i < M.golpes; g.fillStyle(on ? VERDE : 0x343a40, 1); g.fillCircle(T.prensa.x - 30 + i * 30, T.prensa.y + 58, 9); if (on) { g.fillStyle(VERDE, 0.3); g.fillCircle(T.prensa.x - 30 + i * 30, T.prensa.y + 58, 15); } }
        // relieve sobre la pieza que se golpea
        var o = M.prensa;
        if (o && o.vivo && !o.hecho) {
            M.relT = Math.max(0, (M.relT || 0) - dt * 0.8); M.brilloT = Math.max(0, (M.brilloT || 0) - dt * 1.2);
            if (o.clase === "rugoso" && M.relT > 0) relieve(f, o.cont.x, o.cont.y, 64, o.id, "rugoso", M.relT, t, { relieve: 0.8, grietas: 0.6 });
            if (o.clase === "liso" && M.brilloT > 0) relieve(f, o.cont.x, o.cont.y, 64, o.id, "liso", M.brilloT, t);
            if (this.entradaOn && !M.listo && !M.golpeando) { var pul = 0.5 + 0.5 * Math.sin(t * 5); g.lineStyle(4, 0xffe066, 0.3 + pul * 0.5); g.strokeCircle(o.cont.x, o.cont.y, 92 + pul * 6); }
        }
        M.pulsaMartillo = Math.max(0, (M.pulsaMartillo || 0) - dt);
        if (M.pulsaMartillo > 0) M.martillo.setScale((0.8 / kz("martillo")) * (1 + 0.1 * Math.sin(t * 14)));
        // engranaje del banco que brinca con lo rugoso
        M.engrane = Math.max(0, (M.engrane || 0) - dt * 2);
        engrane(g, 760, 560 - M.engrane * 16, 18, 8, M.giro * 2, 0xadb5bd, 1);
        // palancas: varilla + bola; brillan cuando ya se puede elegir
        ["rugoso", "liso"].forEach(function (k) {
            var p = M.palancas[k], by = p.y + p.baja * 110;
            g.lineStyle(12, 0x868e96, 1); g.lineBetween(p.x, p.y + 140, p.x, by);
            g.lineStyle(4, 0xffffff, 0.4); g.lineBetween(p.x - 3, p.y + 140, p.x - 3, by);
            if (M.listo && !M.ocupado) { var pl2 = 0.5 + 0.5 * Math.sin(t * 6); g.fillStyle(k === "liso" ? AZUL : NARANJA, 0.2 + pl2 * 0.3); g.fillCircle(p.x, by, 50 + pl2 * 8); }
        });
        // la Rodadora: ruedas, bandas de agarre (rugosas), ventanas (lisas) y bombillas
        var gm = M.gMaq, mq = M.maq;
        gm.clear();
        mq.x = T.maq.x + M.maqDx; mq.y = T.maq.y + (M.fiesta ? Math.abs(Math.sin(t * 10)) * -4 : 0);
        T.ruedas.forEach(function (r, i) {
            var rr = T.rRueda, banda = M.ruedas[i], ang = M.giro * (M.fiesta ? 2 : 0.5);
            gm.fillStyle(0x212529, 1); gm.fillCircle(r.x, r.y, rr);
            if (banda) {
                // banda de agarre con tacos (rugosa)
                for (var k = 0; k < 14; k++) { var aa = ang + k * Math.PI / 7; gm.fillStyle(0xe8590c, 1); gm.fillCircle(r.x + Math.cos(aa) * rr, r.y + Math.sin(aa) * rr, 8); gm.fillStyle(0xffd8a8, 1); gm.fillCircle(r.x + Math.cos(aa) * rr - 2, r.y + Math.sin(aa) * rr - 2, 3); }
            } else { gm.lineStyle(4, 0xff6b6b, 0.5 + 0.4 * Math.sin(t * 5)); gm.strokeCircle(r.x, r.y, rr + 6); }
            gm.fillStyle(0x868e96, 1); gm.fillCircle(r.x, r.y, rr * 0.5);
            for (var s = 0; s < 4; s++) { var a2 = ang + s * Math.PI / 2; gm.lineStyle(4, 0x495057, 1); gm.lineBetween(r.x, r.y, r.x + Math.cos(a2) * rr * 0.48, r.y + Math.sin(a2) * rr * 0.48); }
            gm.fillStyle(0xffd43b, 1); gm.fillCircle(r.x, r.y, 7);
        });
        T.ventanas.forEach(function (w, i) {
            var vid = M.ventanas[i];
            if (vid) {
                gm.fillStyle(0xd0ebff, 0.85); gm.fillRoundedRect(w.x - 36, w.y - 28, 72, 56, 10);
                var s = ((t * 0.5 + i * 0.4) % 1.4) - 0.2; gm.fillStyle(0xffffff, 0.8); gm.fillPoints([{ x: w.x - 36 + s * 72, y: w.y + 28 }, { x: w.x - 24 + s * 72, y: w.y + 28 }, { x: w.x - 4 + s * 72, y: w.y - 28 }, { x: w.x - 16 + s * 72, y: w.y - 28 }], true);
                gm.lineStyle(3, 0xffffff, 1); gm.strokeRoundedRect(w.x - 36, w.y - 28, 72, 56, 10);
            } else { gm.lineStyle(4, 0x74c0fc, 0.4 + 0.4 * Math.sin(t * 5)); gm.strokeRoundedRect(w.x - 40, w.y - 32, 80, 64, 12); }
        });
        for (var b2 = 0; b2 < 3; b2++) { var on2 = b2 < M.bombillas || (M.fiesta && Math.sin(t * 8 + b2) > 0); gm.fillStyle(on2 ? 0xffe066 : 0x495057, 1); gm.fillCircle(-40 + b2 * 40, -106, 9); if (on2) { gm.fillStyle(0xffe066, 0.3); gm.fillCircle(-40 + b2 * 40, -106, 16); } }
        // luz del taller en la fiesta
        if (M.fiesta) { f.fillStyle(0xffe066, 0.08 + 0.05 * Math.sin(t * 6)); f.fillRect(0, 0, W, H); }
        void self;
    };
    P.celebrarTaller = function () {
        var self = this, M = this.M, mq = L.taller.maq;
        sonar("motor"); sonar("completo");
        M.fiesta = 1; M.bombillas = 3; M.nivel = 1;
        this.aplaudePipo();
        var chis = setInterval(function () { if (escena) self.chispas(M.maq.x + (Math.random() - 0.5) * 300, M.maq.y + 130, 3, "tuerca", [0xffe066, 0xffd8a8, 0xffffff], { vel: 160, g: 380, vida: 1, s: 0.4, ang: -Math.PI / 2, abre: 1.6 }); }, 120);
        return this.anim(2600, function (t) { M.maqDx = Math.sin(t * Math.PI * 2) * 220; }, "Sine.easeInOut").then(function () {
            M.maqDx = 0;
            self.chispas(mq.x, mq.y, 40, "estrellita", CONFETI, { vel: 360, g: 200, vida: 1.3, s: 0.5 });
            return sleep(900);
        }).then(function () { clearInterval(chis); });
    };

    // ------------------------------------------------------------------ ciclo de cada actividad

    var MONTAR = { modulo: "montarModulo", detector: "montarDetector", montana: "montarMontana", taller: "montarTaller" };
    var PONER = { modulo: "ponerModulo", detector: "ponerDetector", montana: "ponerMontana", taller: "ponerTaller" };
    var DIBUJAR = { modulo: "dibujarModulo", detector: "dibujarDetector", montana: "dibujarMontana", taller: "dibujarTaller" };
    var CELEBRAR = { modulo: "celebrarModulo", detector: "celebrarDetector", montana: "celebrarMontana", taller: "celebrarTaller" };

    P.limpiar = function () {
        var self = this;
        this.objs.slice().forEach(function (o) { self.quitarObj(o); });
        if (this.M && this.M.zoom) this.M.zoom.forEach(function (z) { z.destroy(); });
        this.cosas.forEach(function (c) { try { c.destroy(); } catch (e) { /* ya */ } });
        this.cosas = [];
        this.parts.forEach(function (p) { p.im.destroy(); });
        this.parts = [];
        this.gBase.clear(); this.gFx.clear(); this.gTop.clear();
        this.pipo.setVisible(false).setAngle(0);
        this.cameras.main.setZoom(1); this.cameras.main.centerOn(W / 2, H / 2);
        this.M = {};
    };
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
        var mec = S.reto.mecanica || "modulo";
        this.entradaOn = false;
        var paso = this.mec === mec ? Promise.resolve() : this.escenario(mec, this.mec != null);
        return paso.then(function () {
            if (soloEscenario) return;
            if (self.objs.length || (self.M.tramos && self.M.tramos.length)) self.escenario(mec, false);
            // sorteo al empezar la actividad: 4 elementos, sin repetir la combinación de la vez anterior
            var clave = "pednia-rugoso-" + (S.reto.id || n), anterior = null;
            try { anterior = global.sessionStorage.getItem(clave); } catch (e) { /* sin almacenamiento */ }
            var s = R.sortear(S.reto, S.fichas, Math.random, { previos: S.previos, firmaAnterior: anterior });
            if (s.respaldo) console.warn("[Rugoso] sorteo de respaldo en " + S.reto.id, s.avisos);
            try { global.sessionStorage.setItem(clave, s.firma); } catch (e) { /* nada */ }
            if (mec === "modulo" || mec === "detector") S.previos = s.ids.slice();
            self.sorteo = s;
            self.estadoReto = R.nuevoEstado(S.reto, s.ids, S.fichas);
            self.estado = "presentando";
            return self[PONER[mec]](s.ids);
        });
    };
    P.celebrarReto = function () { this.entradaOn = false; this.estado = "celebrando"; return this[CELEBRAR[this.mec]](); };

    P.senalar = function (que) {
        var self = this, mec = this.mec, pts = [];
        if (que === "objetos") {
            this.objs.forEach(function (o, i) { setTimeout(function () { if (escena && o.vivo) self.tw({ targets: o.cont, y: o.y0 - 22, duration: 200, yoyo: true, ease: "Sine.easeOut" }); }, i * 120); });
            return sleep(900);
        }
        if (mec === "modulo") pts = [L.modulo.placa].concat(this.M.ranuras || []);
        else if (mec === "detector") pts = [L.detector.base, L.detector.pantalla];
        else if (mec === "montana") pts = (this.M.tramos || []).map(function (t) { return t.mid; }).concat([L.montana.cima]);
        else pts = [L.taller.prensa, { x: L.taller.martillo.x, y: L.taller.martillo.y - 50 }, L.taller.palancas.rugoso, L.taller.palancas.liso];
        pts.forEach(function (p, i) { setTimeout(function () { if (escena) { self.onda(p.x, p.y, 0xffe066, 1.6); sonar("chispa"); } }, i * 260); });
        return sleep(400 + pts.length * 260);
    };

    P.ayudaVisual = function () {
        var self = this, M = this.M;
        if (this.mec === "montana") { var tr = M.tramos[M.actual]; if (!tr) return; if (M.fase === "elige") ["rugoso", "liso"].forEach(function (k, i) { var s = M.senales[k]; setTimeout(function () { if (escena) self.onda(s.x, s.y, 0xffe066, 1.3); }, i * 300); }); else this.onda(tr.mid.x, tr.mid.y, 0xffe066, 2); return; }
        if (this.mec === "detector") {
            if (M.escaneado) { ["rugoso", "liso"].forEach(function (k, i) { var s = M.insignias[k]; setTimeout(function () { if (escena) self.onda(s.x, s.y, 0xffe066, 1.3); }, i * 300); }); return; }
            if (M.sel) { this.onda(M.det.x, M.det.y, 0xffe066, 1.6); return; }
        }
        if (this.mec === "taller") {
            if (M.listo) { ["rugoso", "liso"].forEach(function (k, i) { var p = M.palancas[k]; setTimeout(function () { if (escena) self.onda(p.x, p.y, 0xffe066, 1.3); }, i * 300); }); return; }
            if (M.prensa) { this.onda(M.prensa.cont.x, M.prensa.cont.y, 0xffe066, 1.8); return; }
        }
        if (this.mec === "modulo") this.onda(L.modulo.placa.x, L.modulo.placa.y, 0xffe066, 2.2);
        this.objs.forEach(function (o, i) { if (!o.hecho && !o.ocupado) setTimeout(function () { if (escena && o.vivo) self.tw({ targets: o.cont, y: o.y0 - 16, duration: 180, yoyo: true }); }, i * 120); });
    };

    // ------------------------------------------------------------------ demo y guías con la mano (no revelan respuestas)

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
    /** Demo del módulo: la mano lleva una pluma a la placa; los sensores la revisan y la pluma flota de vuelta. */
    P.demo = function (mano) {
        var self = this, m = L.modulo, pl = m.placa, id = (S.cfg.demo || {}).objeto || "pluma";
        this.demoCancel = false;
        var o = this.crearObj(id, 640, m.yMesa, 0.5);
        o.clase = "demo";
        return this.entranObjs([o]).then(function () { mano(o.cont.x, o.cont.y, "aparece"); return sleep(600); })
            .then(function () { if (self.demoCancel) return; mano(o.cont.x, o.cont.y, "presiona"); sonar("agarrar"); return sleep(300); })
            .then(function () { return self.manoA(mano, o.cont.x, o.cont.y, pl.x, pl.y - 30, 1300, "presiona", function (x, y) { o.cont.x = x; o.cont.y = y; }); })
            .then(function () {
                if (self.demoCancel) return;
                self.M.sensor = 1; sonar("sensor");
                mano(pl.x + 80, pl.y - 120, "viaja");
                // la pluma no es lisa ni rugosa: la luz la recorre y la pluma flota de vuelta (no enseña la respuesta)
                return self.anim(1600, function (t) { o.cont.y = pl.y - 30 - Math.sin(t * Math.PI) * 50; o.cont.angle = Math.sin(t * 10) * 10; self.gTop.clear(); var ly = o.cont.y - 50 + t * 100; self.gTop.lineStyle(4, 0xffffff, 0.8); self.gTop.lineBetween(o.cont.x - 60, ly, o.cont.x + 60, ly); });
            })
            .then(function () { self.gTop.clear(); return self.tw({ targets: o.cont, alpha: 0, y: o.cont.y - 60, duration: 500 }); })
            .then(function () { self.quitarObj(o); }, function () { self.gTop.clear(); self.quitarObj(o); });
    };
    P.guiaMec = function (mano) {
        var self = this, mec = this.mec, id = (S.cfg.guia || {}).objeto || "pompon";
        this.demoCancel = false;
        if (mec === "detector") {
            var d = L.detector, x0 = 640, y0 = 470, det = this.M.det;
            var o = this.crearObj(id, x0, y0, 0.4); o.clase = "demo"; o.cont.setAlpha(0);
            return this.tw({ targets: o.cont, alpha: 1, duration: 300 }).then(function () { mano(x0, y0, "aparece"); return sleep(500); })
                .then(function () { mano(x0, y0, "presiona"); sonar("agarrar"); return sleep(300); })
                .then(function () { return self.manoA(mano, x0, y0, det.x, det.y, 800); })
                .then(function () { mano(det.x, det.y, "presiona"); return self.manoA(mano, det.x, det.y, x0 + 18, y0 - 10, 1100, "presiona", function (x, y) { det.x = x; det.y = y; }); })
                .then(function () {
                    sonar("escaneo");
                    return self.anim(1200, function (t) { self.gTop.clear(); var ly = y0 - 50 + t * 100; self.gTop.lineStyle(5, 0x99e9f2, 0.9); self.gTop.lineBetween(x0 - 60, ly, x0 + 60, ly); det.angle = Math.sin(t * 12) * 8; });
                })
                .then(function () { self.gTop.clear(); det.angle = 0; self.detABase(); return self.manoA(mano, x0, y0, d.insignias.rugoso.x, d.insignias.rugoso.y + 20, 700); })
                .then(function () { return self.manoA(mano, d.insignias.rugoso.x, d.insignias.rugoso.y + 20, d.insignias.liso.x, d.insignias.liso.y + 20, 700); })
                .then(function () { return sleep(400); })
                .then(function () { return self.tw({ targets: o.cont, alpha: 0, duration: 300 }); })
                .then(function () { self.gTop.clear(); self.quitarObj(o); }, function () { self.gTop.clear(); self.quitarObj(o); self.detABase(); });
        }
        if (mec === "montana") {
            var tr = this.M.tramos[0], pipo = this.pipo, A = tr.T.a, B = tr.T.b, mid = tr.mid;
            mano(mid.x, mid.y, "aparece");
            return sleep(600).then(function () { mano(mid.x, mid.y, "presiona"); sonar("agarrar"); return sleep(300); })
                .then(function () { mano(mid.x + 40, mid.y + 60, "viaja"); return self.anim(900, function (t) { var q = enSeg(t * 0.3, A, B); pipo.setPosition(q.x, q.y + 8 - Math.abs(Math.sin(t * Math.PI * 4)) * 5); }); })
                .then(function () { return self.anim(500, function (t) { var q = enSeg(0.3 * (1 - t), A, B); pipo.setPosition(q.x, q.y + 8); }); })
                .then(function () { return self.manoA(mano, mid.x, mid.y, tr.T.s[0].x, tr.T.s[0].y + 20, 600); })
                .then(function () { return self.manoA(mano, tr.T.s[0].x, tr.T.s[0].y + 20, tr.T.s[1].x, tr.T.s[1].y + 20, 600); })
                .then(function () { return sleep(500); });
        }
        if (mec === "taller") {
            var T = L.taller, pr = T.prensa, mt = this.M.martillo;
            var q = this.crearObj(id, pr.x, pr.y - 14, 0.5); q.clase = "demo"; q.cont.setAlpha(0);
            var golpe = function () {
                mano(pr.x, pr.y - 14, "presiona");
                return self.tw({ targets: mt, x: pr.x + 40, y: pr.y - 24, angle: -10, duration: 160 }).then(function () { sonar("revision"); self.chispas(pr.x, pr.y - 14, 5, "punto", [0xced4da], { vel: 80, g: 0, vida: 0.5, s: 0.3 }); return self.tw({ targets: mt, x: T.martillo.x, y: T.martillo.y, angle: 0, duration: 200 }); }).then(function () { mano(pr.x + 30, pr.y + 40, "viaja"); return sleep(250); });
            };
            return this.tw({ targets: q.cont, alpha: 1, duration: 300 }).then(function () { mano(pr.x, pr.y + 40, "aparece"); return sleep(500); })
                .then(golpe).then(golpe).then(golpe)
                .then(function () { return self.manoA(mano, pr.x, pr.y, T.palancas.rugoso.x, T.palancas.rugoso.y + 20, 800); })
                .then(function () { return self.manoA(mano, T.palancas.rugoso.x, T.palancas.rugoso.y + 20, T.palancas.liso.x, T.palancas.liso.y + 20, 600); })
                .then(function () { return sleep(400); })
                .then(function () { return self.tw({ targets: q.cont, alpha: 0, duration: 300 }); })
                .then(function () { self.quitarObj(q); }, function () { self.quitarObj(q); });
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
            var quieto = !o.hecho && !o.ocupado && !(pt && pt.o === o) && !(self.M.sel === o);
            var y = quieto ? Math.sin(self.t * 2.4 + i * 1.3) * 5 : 0;
            o.im.y = (o.pieza ? -2 : 0) + y;
            o.som.setScale(((o.pieza ? 0.7 : 0.6) / kz("sombra")) * (1 + y * 0.02));
        });
        this.motas.forEach(function (m) { m.im.y -= m.v * dt; m.im.x += Math.sin(self.t + m.f) * 0.2; if (m.im.y < 90) { m.im.y = 580; m.im.x = Math.random() * W; } });
        if (this.pipo.visible && this.pipoBase && this.mec !== "montana") this.pipo.y = this.pipoBase.y + Math.sin(this.t * 2) * 2;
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
        Object.keys(S.fichas).forEach(function (id) { ids[id] = true; var ic = S.fichas[id].icono; if (ic) ids[ic] = true; });
        [(config.demo || {}).objeto, (config.guia || {}).objeto].forEach(function (id) { if (id) ids[id] = true; });
        return Object.keys(ids);
    }

    global.EscenaRugoso = {
        montar: function (contenedor, config) {
            el = contenedor;
            S.cfg = config;
            // fichas: inventario común (cualidad liso / áspero / rugoso) + lo que cambie el config; áspero cuenta como rugoso
            var inv = global.InventarioTexturas ? global.InventarioTexturas.combinar(config, {}) : (config.objetos || {});
            S.fichas = {};
            Object.keys(inv).forEach(function (id) { var f = inv[id]; if (f.clase === "aspero") f.clase = "rugoso"; S.fichas[id] = f; });
            Object.keys(config.superficies || {}).forEach(function (id) { S.fichas[id] = config.superficies[id]; });
            Object.keys(config.piezas || {}).forEach(function (id) { S.fichas[id] = config.piezas[id]; });
            S.retos = config.retos || [];
            S.juego = config.juego || {};
            S.reto = S.retos[0] || {};
            S.retos.forEach(function (r) { var av = R.validarSorteo(r.respaldo, r, S.fichas); if (av.length) console.warn("[Rugoso] respaldo de «" + r.id + "»", av); });
            if (!Phaser || !el || !G) return Promise.resolve(false);
            return Promise.all([fuentesListas(), G.preparar(idsADibujar(config))]).then(function () {
                return new Promise(function (resolve) {
                    espera = resolve;
                    juego = new Phaser.Game({
                        type: Phaser.AUTO, parent: el, backgroundColor: "#0b2624", banner: false,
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
        encender: conEscena(function () { sonar("encender"); if (escena.M) { escena.M.sensor = 1; escena.M.vel = 3; } return sleep(700); }),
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
            /** Espera a que la escena deje de estar ocupada (animación de un acierto o rechazo). */
            libre: async function () { for (var i = 0; i < 80 && escena.M && (escena.M.ocupado || escena.M.golpeando || escena.M.fase === "probando" || escena.M.fase === "avanza"); i++) await sleep(100); },
            escena: function () { return escena; },
            objetos: function () { return escena.objs.map(function (o) { return { id: o.id, clase: o.clase, hecho: o.hecho, x: Math.round(o.cont.x), y: Math.round(o.cont.y) }; }); },
            tocar: function (x, y) { escena.bajar(x, y, 91, false); return escena.subir(x, y, 91); },
            /** Módulo: arrastra `id` hasta (x, y). */
            arrastrar: function (id, x, y) {
                var o = escena.objs.filter(function (k) { return k.id === id; })[0]; if (!o) return null;
                var x0 = o.cont.x, y0 = o.cont.y;
                escena.bajar(x0, y0, 92, false);
                for (var k = 1; k <= 12; k++) escena.mover(lerp(x0, x, k / 12), lerp(y0, y, k / 12), 92);
                return escena.subir(x, y, 92);
            },
            /** Detector: elige `id`, le pasa el detector y toca la insignia de `clase`. */
            insignia: function (id, clase) {
                var o = escena.objs.filter(function (k) { return k.id === id; })[0]; if (!o) return null;
                var P2 = global.EscenaRugoso.probar, det = escena.M.det;
                return P2.libre().then(function () { P2.tocar(o.cont.x, o.cont.y); return sleep(300); }).then(function () {
                    escena.bajar(det.x, det.y, 93, false);
                    for (var k = 1; k <= 12; k++) escena.mover(lerp(det.x, o.cont.x, k / 12), lerp(det.y, o.cont.y, k / 12), 93);
                    escena.subir(o.cont.x, o.cont.y, 93);
                    return (async function () { for (var i = 0; i < 100 && (escena.M.escaneado !== o || escena.M.ocupado); i++) await sleep(100); })();
                }).then(function () { var s = L.detector.insignias[clase]; return P2.tocar(s.x, s.y); }).then(function () { return sleep(900); });
            },
            /** Montaña: prueba el tramo actual y toca la señal de `clase`. */
            senal: function (clase) {
                var M = escena.M, tr = M.tramos[M.actual], P2 = global.EscenaRugoso.probar;
                return P2.libre().then(function () { return P2.tocar(tr.mid.x, tr.mid.y); }).then(function () { var s = M.senales[clase]; return sleep(200).then(P2.libre).then(function () { return P2.tocar(s.x, s.y); }); }).then(function () { return sleep(400); });
            },
            /** Taller: lleva `id` a la prensa, da los martillazos y baja la palanca de `clase`. */
            palanca: function (id, clase) {
                var o = escena.objs.filter(function (k) { return k.id === id; })[0], T = L.taller, P2 = global.EscenaRugoso.probar;
                if (!o) return null;
                return P2.libre().then(function () { return P2.tocar(o.cont.x, o.cont.y); }).then(function () { return sleep(500); })
                    .then(function () { return P2.tocar(T.prensa.x, T.prensa.y - 10); }).then(function () { return sleep(150); }).then(P2.libre)
                    .then(function () { return P2.tocar(T.prensa.x, T.prensa.y - 10); }).then(function () { return sleep(150); }).then(P2.libre)
                    .then(function () { return P2.tocar(T.prensa.x, T.prensa.y - 10); }).then(function () { return sleep(150); }).then(P2.libre)
                    .then(function () { var p = T.palancas[clase]; return P2.tocar(p.x, p.y); });
            },
            /** Resuelve la actividad en curso con jugadas correctas (para recorrer el juego en pruebas). */
            resolver: async function () {
                var e = escena, mec = e.mec, P2 = global.EscenaRugoso.probar;
                if (mec === "modulo") { for (var o of e.objs.filter(function (k) { return k.clase === "rugoso" && !k.hecho; })) await P2.arrastrar(o.id, L.modulo.placa.x, L.modulo.placa.y); }
                if (mec === "detector") { for (var g of e.objs.filter(function (k) { return !k.hecho; })) await P2.insignia(g.id, g.clase); }
                if (mec === "montana") { while (e.M.actual < e.M.tramos.length) { var t = e.M.tramos[e.M.actual]; await P2.senal(t.clase); } }
                if (mec === "taller") { for (var q of e.objs.filter(function (k) { return !k.hecho; })) await P2.palanca(q.id, q.clase); }
            }
        }
    };
})(typeof window !== "undefined" ? window : globalThis);
