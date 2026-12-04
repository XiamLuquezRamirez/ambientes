/**
 * EscenaPareja — «¡Buscando la Pareja Rasposa de la Lija!» (Phaser 4, mundo fijo de 1280 × 720). Cuatro actividades,
 * cada una con su escenario y su gesto (config.actividades[].mecanica), y 4 retos por actividad (3, 3, 4 y 4 opciones):
 *
 *   portal   El Espejo Mágico de las Texturas: tocar una opción ES la elección (hace su gesto 0,4 s y se evalúa);
 *            llevarla al espejo también vale (imán). La pareja viaja al espejo y se une; lo distinto hace la
 *            animación de error de su grupo y vuelve a su pedestal.
 *   baul     El Baúl Mágico: tocar un compartimento para descubrir su objeto y tocar el objeto otra vez para
 *            elegirlo; se compara con el modelo de la burbuja de Zeus. La pareja baja al pedestal mágico.
 *   huellas  La Huella Secreta (jardín): tocar una placa para explorarla y otra vez para elegirla. La correcta es la
 *            huella de la pareja (otro objeto). El modelo se proyecta sobre la placa y queda una huella dorada.
 *   fabrica  La Fábrica de Parejas: arrastrar un objeto de la cinta (que se detiene al tocarla) hasta la boca de la
 *            máquina; el escáner decide. La pareja viaja por el tubo al estante; lo distinto vuelve a la cinta.
 *
 * Cada reto se sortea al empezar (ReglasPareja.sortearReto). No decide (ReglasPareja) ni habla (script.js): dibuja,
 * lee el dedo y avisa con eventos (correcto, incorrecto, ayuda). Rasqui (la ardillita del taller) usa la textura «mota».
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
            mota: { x: 420, y: 618 } },
        baul: { burbuja: { x: 190, y: 190 }, pedestal: { x: 1110, y: 420 }, yCajon: 478, wCajon: 118, hCajon: 108, ySale: 372, gap: { 3: 170, 4: 140 }, mota: { x: 800, y: 300 } },
        huellas: { modelo: { x: 640, y: 250 }, yPlaca: 590, xs: { 3: [330, 640, 950], 4: [250, 510, 770, 1030] }, wPlaca: 190, hPlaca: 134, mota: { x: 110, y: 410 },
            mural: [{ x: 1170, y: 175 }, { x: 1170, y: 235 }, { x: 1170, y: 295 }, { x: 1170, y: 355 }], lupas: [{ x: 420, y: 420 }, { x: 860, y: 420 }] },
        fabrica: { maquina: { x: 650, y: 330 }, plataforma: { x: 430, y: 372 }, boca: { x: 900, y: 300 }, yCinta: 622,
            tubo: [{ x: 650, y: 205 }, { x: 650, y: 100 }, { x: 330, y: 100 }, { x: 330, y: 205 }, { x: 285, y: 205 }],
            estante: [{ x: 95, y: 255 }, { x: 205, y: 255 }, { x: 95, y: 385 }, { x: 205, y: 385 }], mota: { x: 1115, y: 250 } }
    };

    var cb = {};
    var S = { cfg: null, fichas: {}, grupos: {}, acts: [], a: 0, act: {}, i: 0, juego: {}, partida: { modelos: [] }, ctxAct: null, parejas: [[], [], [], []], primeraVez: true, contraste: null, conjuntoAnterior: null };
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
    var PATRON_GRUPO = { granos: "rasposo", grietas: "rasposo", bultos: "rasposo", "maraña": "rasposo", escamas: "rasposo", fibras: "suave", nube: "suave", rizos: "suave", tejido: "suave", huecos: "poroso", ondas: "liso", liso: "liso" };
    /** Grupo con que se anima un objeto: el suyo, o (objetos de práctica de la demo) el de su huella. */
    function gVis(id) { var f = ficha(id); if (S.grupos[f.grupo]) return f.grupo; return PATRON_GRUPO[(f.huella || {}).patron] || "liso"; }
    function grupo(id) { return S.grupos[gVis(id)] || {}; }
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
    /** Huella de las placas: la base del grupo (`grupos.<g>.huella`), una sola por grupo para que dos grupos nunca se
     *  parezcan; los patrones propios de cada objeto quedan para la fábrica. */
    function patronPlaca(id) { var g = S.grupos[gVis(id)] || {}; return g.huella || (ficha(id).huella || {}).patron || "liso"; }
    /** Losa de arcilla mágica (todas del mismo color crema) con la huella impresa. */
    function lienzoPlaca(id, semilla, w, h, k) {
        var c = lienzo(w + 12, h + 16), x = c.getContext("2d");
        redondo(x, 6, 12, w, h, 18); x.fillStyle = "#8a6a3c"; x.fill();
        redondo(x, 6, 4, w, h, 18); x.fillStyle = degradado(x, 0, 4, 0, h, [[0, "#fbeed4"], [1, "#e2c99c"]]); x.fill();
        x.strokeStyle = "#a07a42"; x.lineWidth = 4; x.stroke();
        x.save(); redondo(x, 18, 16, w - 24, h - 24, 12); x.clip();
        x.fillStyle = "#ecd8b2"; x.fillRect(18, 16, w - 24, h - 24);
        x.translate(18, 16);
        pintarPatron(x, patronPlaca(id), w - 24, h - 24, semilla, "#b8996a", k || 1);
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

    function frasco(x, fx, y, col) {
        x.fillStyle = "rgba(255,255,255,0.22)"; redondo(x, fx, y - 52, 34, 52, 8); x.fill();
        x.strokeStyle = "rgba(255,255,255,0.4)"; x.lineWidth = 2; x.stroke();
        x.fillStyle = col; redondo(x, fx + 3, y - 30, 28, 28, 6); x.fill();
        x.fillStyle = "#8a5a2b"; x.fillRect(fx + 6, y - 60, 22, 9);
        x.fillStyle = "rgba(255,255,255,0.6)"; x.fillRect(fx + 6, y - 48, 4, 30);
    }
    function granitos(x, X, Y, w, h, n, cols, semilla) {
        var r = azar(semilla || 3);
        for (var i = 0; i < n; i++) { x.fillStyle = cols[i % cols.length]; var px = X + r() * w, py = Y + r() * h, a = 1 + r() * 1.8; x.fillRect(px - a, py - a, a * 2, a * 2); }
    }

    /** El Espejo Mágico de las Texturas: taller de materiales con muro violeta, vigas, estanterías, perchero de lijas y banco. */
    function fondoEspejo() {
        var c = lienzo(W, H), x = c.getContext("2d"), i;
        x.fillStyle = degradado(x, 0, 0, 0, H, [[0, "#22124a"], [0.55, "#3d2a80"], [1, "#2a1d5c"]]); x.fillRect(0, 0, W, H);
        // muro de piedra violeta
        for (var j = 0; j < 9; j++) for (i = -1; i < 16; i++) {
            var bx = i * 92 + (j % 2) * 46, by = 60 + j * 46;
            x.fillStyle = ["rgba(255,255,255,0.04)", "rgba(0,0,0,0.08)", "rgba(255,255,255,0.02)"][(i * 5 + j * 3 + 9) % 3]; redondo(x, bx + 3, by + 3, 86, 40, 10); x.fill();
        }
        // vigas de madera
        x.fillStyle = "#4a2a10"; x.fillRect(0, 0, W, 34); x.fillStyle = "#6b3e1a"; x.fillRect(0, 26, W, 10);
        [180, 640, 1100].forEach(function (vx) { x.fillStyle = "#4a2a10"; x.fillRect(vx - 14, 0, 28, 470); x.fillStyle = "rgba(255,200,140,0.12)"; x.fillRect(vx - 14, 0, 6, 470); });
        // ventana redonda con hojas afuera
        x.fillStyle = "#2a1640"; x.beginPath(); x.arc(940, 130, 70, 0, 6.3); x.fill();
        x.fillStyle = degradado(x, 0, 60, 0, 200, [[0, "#9bd4ff"], [1, "#d3f9d8"]]); x.beginPath(); x.arc(940, 130, 58, 0, 6.3); x.fill();
        x.strokeStyle = "#ffd43b"; x.lineWidth = 5; x.beginPath(); x.arc(940, 130, 60, 0, 6.3); x.stroke();
        x.strokeStyle = "#6b3e1a"; x.lineWidth = 6; x.beginPath(); x.moveTo(940, 72); x.lineTo(940, 188); x.moveTo(882, 130); x.lineTo(998, 130); x.stroke();
        // estanterías con frascos de muestras (arena, granitos, plumas, burbujas, cristales)
        [[1030, 122, 230]].forEach(function (e, f) {
            x.fillStyle = "#5c3a1a"; x.fillRect(e[0], e[1], e[2], 10); x.fillStyle = "rgba(0,0,0,0.3)"; x.fillRect(e[0], e[1] + 10, e[2], 6);
            for (var k = 0; k < 4; k++) frasco(x, e[0] + 18 + k * 54, e[1], ["#ffd8a8", "#d0bfff", "#a5d8ff", "#ffdeeb", "#c3fae8"][(k + f * 2) % 5]);
        });
        // perchero con rollos de lija de colores
        x.strokeStyle = "#8a5a2b"; x.lineWidth = 8; x.beginPath(); x.moveTo(300, 70); x.lineTo(520, 70); x.stroke();
        [[330, "#f0c48a"], [380, "#c98548"], [430, "#ffa8a8"], [480, "#b197fc"]].forEach(function (m, k) {
            redondo(x, m[0] - 18, 74, 36, 58 + (k % 2) * 14, 6); x.fillStyle = m[1]; x.fill(); x.strokeStyle = "rgba(0,0,0,0.35)"; x.lineWidth = 2; x.stroke();
            granitos(x, m[0] - 14, 80, 28, 46 + (k % 2) * 14, 40, ["rgba(90,50,20,0.6)", "rgba(255,255,255,0.6)"], 10 + k);
        });
        // suelo de baldosas en perspectiva
        x.fillStyle = degradado(x, 0, 470, 0, H, [[0, "#4b3a8f"], [1, "#2b1f5e"]]); x.fillRect(0, 470, W, H - 470);
        x.strokeStyle = "rgba(255,255,255,0.08)"; x.lineWidth = 2;
        for (i = -10; i <= 20; i++) { x.beginPath(); x.moveTo(640 + i * 60, 470); x.lineTo(640 + i * 150, H); x.stroke(); }
        for (var yy = 490; yy < H; yy += 30 + (yy - 470) * 0.25) { x.beginPath(); x.moveTo(0, yy); x.lineTo(W, yy); x.stroke(); }
        // banco de carpintero mágico a la izquierda, al fondo
        x.fillStyle = "#6b3e1a"; x.fillRect(20, 420, 120, 16); x.fillStyle = "#4a2a10"; x.fillRect(28, 436, 12, 40); x.fillRect(120, 436, 12, 40);
        // camino de luz del marco al espejo
        x.fillStyle = degradado(x, 250, 0, 640, 0, [[0, "rgba(255,212,59,0.25)"], [1, "rgba(177,151,252,0.35)"]]);
        x.beginPath(); x.moveTo(250, 470); x.lineTo(640, 470); x.lineTo(690, 560); x.lineTo(200, 560); x.closePath(); x.fill();
        // peana del espejo
        sombraSuelo(x, 640, 486, 170, 26, 0.5);
        cilindro(x, 640, 446, 150, 26, 26, "#8a5a2b", "#4a2a10", "#b07b4a");
        // marco dorado con volutas
        var m = L.portal.marco;
        sombraSuelo(x, m.x, 486, 140, 20, 0.5);
        cilindro(x, m.x, 438, 108, 18, 34, "#ffe066", "#b07b00", "#fff3bf");
        x.save(); x.shadowColor = "#ffe066"; x.shadowBlur = 30;
        redondo(x, m.x - 128, m.y - 168, 256, 290, 40); x.fillStyle = degradado(x, m.x - 128, 0, m.x + 128, 0, [[0, "#b07b00"], [0.35, "#ffe066"], [0.6, "#fff3bf"], [1, "#b07b00"]]); x.fill();
        x.restore();
        redondo(x, m.x - 104, m.y - 144, 208, 242, 28); x.fillStyle = degradado(x, 0, m.y - 144, 0, m.y + 98, [[0, "#cbb8ff"], [0.5, "#6f5bd1"], [1, "#3b2a7a"]]); x.fill();
        x.strokeStyle = "#8a5a00"; x.lineWidth = 4; x.stroke();
        x.strokeStyle = "#fff3bf"; x.lineWidth = 5;
        [[-128, -168], [128, -168], [-128, 122], [128, 122]].forEach(function (p) { x.beginPath(); x.arc(m.x + p[0], m.y + p[1], 16, 0, 5); x.stroke(); });
        x.fillStyle = "#ffe066"; x.beginPath(); x.arc(m.x, m.y - 178, 16, 0, 6.3); x.fill(); x.fillStyle = "#e8590c"; x.beginPath(); x.arc(m.x, m.y - 178, 7, 0, 6.3); x.fill();
        // virutas de madera en primer plano
        var r = azar(21);
        for (i = 0; i < 26; i++) { x.strokeStyle = ["#e8b27a", "#c98548", "#f0c48a"][i % 3]; x.lineWidth = 3; x.beginPath(); x.arc(40 + r() * 1200, 650 + r() * 60, 6 + r() * 6, r() * 6, r() * 6 + 3.5); x.stroke(); }
                vineta(x, 0.45);
        return c;
    }

    /** El desván del taller: tablones cálidos, ventana de buhardilla, cajitas transparentes, telarañas suaves y el baúl. */
    function fondoBaul() {
        var c = lienzo(W, H), x = c.getContext("2d"), i;
        x.fillStyle = degradado(x, 0, 0, 0, H, [[0, "#4a230d"], [0.6, "#8a4b20"], [1, "#6b3615"]]); x.fillRect(0, 0, W, H);
        for (i = 0; i < W; i += 64) { x.fillStyle = i % 128 ? "rgba(0,0,0,0.12)" : "rgba(255,200,140,0.06)"; x.fillRect(i, 0, 62, 520); x.fillStyle = "rgba(0,0,0,0.3)"; x.fillRect(i + 62, 0, 2, 520); }
        // techo inclinado del desván
        x.fillStyle = "#3b1d06"; x.beginPath(); x.moveTo(0, 0); x.lineTo(W, 0); x.lineTo(W, 40); x.lineTo(640, 0); x.lineTo(0, 40); x.closePath(); x.fill();
        x.fillStyle = "#2a1404"; x.fillRect(0, 0, 50, 520); x.fillRect(W - 50, 0, 50, 520);
        // ventana de buhardilla con atardecer
        x.fillStyle = "#3b1d06"; redondo(x, 860, 60, 150, 150, 14); x.fill();
        x.fillStyle = degradado(x, 0, 70, 0, 200, [[0, "#ffb3c6"], [0.55, "#ffd8a8"], [1, "#ffa94d"]]); redondo(x, 872, 72, 126, 126, 8); x.fill();
        x.fillStyle = "#fff3bf"; x.beginPath(); x.arc(950, 160, 22, 0, 6.3); x.fill();
        x.strokeStyle = "#5c2e0a"; x.lineWidth = 7; x.beginPath(); x.moveTo(935, 72); x.lineTo(935, 198); x.moveTo(872, 135); x.lineTo(998, 135); x.stroke();
        x.fillStyle = "rgba(255,230,180,0.08)"; x.beginPath(); x.moveTo(880, 140); x.lineTo(990, 140); x.lineTo(760, 640); x.lineTo(470, 640); x.closePath(); x.fill();
        // estanterías con cajitas transparentes de muestras
        [[60, 300, 230], [1000, 300, 230]].forEach(function (e, n) {
            x.fillStyle = "#3b1d06"; x.fillRect(e[0], e[1], e[2], 12); x.fillStyle = "rgba(0,0,0,0.35)"; x.fillRect(e[0], e[1] + 12, e[2], 6);
            for (var j = 0; j < 4; j++) {
                var bx = e[0] + 10 + j * 54, col = ["#ffc9c9", "#d0bfff", "#a5d8ff", "#b2f2bb", "#ffec99"][(j + n) % 5];
                redondo(x, bx, e[1] - 42, 46, 42, 6); x.fillStyle = "rgba(255,255,255,0.22)"; x.fill(); x.strokeStyle = "rgba(255,255,255,0.6)"; x.lineWidth = 2; x.stroke();
                redondo(x, bx + 8, e[1] - 26, 30, 22, 4); x.fillStyle = col; x.fill();
                if (j % 2) granitos(x, bx + 8, e[1] - 26, 30, 22, 20, ["rgba(90,50,20,0.6)"], 30 + j);
            }
        });
        // hojas, piedras y ramitas en la repisa
        [[90, 420], [140, 428], [1150, 430]].forEach(function (p, k) { x.fillStyle = ["#e8590c", "#868e96", "#a47148"][k]; x.beginPath(); x.ellipse(p[0], p[1], 20, 11, k * 0.6, 0, 6.3); x.fill(); });
        // telarañas decorativas suaves (plateadas) en las esquinas
        [[50, 40, 1], [W - 50, 40, -1]].forEach(function (t) {
            x.strokeStyle = "rgba(230,235,255,0.55)"; x.lineWidth = 1.6;
            for (var a = 0; a <= 4; a++) { var ang = a * Math.PI / 8; x.beginPath(); x.moveTo(t[0], t[1]); x.lineTo(t[0] + t[2] * Math.cos(ang) * 110, t[1] + Math.sin(ang) * 110); x.stroke(); }
            for (var rr = 24; rr <= 100; rr += 24) { x.beginPath(); for (a = 0; a <= 4; a++) { var g2 = a * Math.PI / 8, px = t[0] + t[2] * Math.cos(g2) * rr, py = t[1] + Math.sin(g2) * rr; if (a) x.quadraticCurveTo((px + t[0] + t[2] * Math.cos(g2 - 0.2) * rr * 0.9) / 2, (py + t[1] + Math.sin(g2 - 0.2) * rr * 0.9) / 2, px, py); else x.moveTo(px, py); } x.stroke(); }
        });
        // suelo y alfombra
        x.fillStyle = degradado(x, 0, 520, 0, H, [[0, "#4a250c"], [1, "#2e1606"]]); x.fillRect(0, 520, W, H - 520);
        x.fillStyle = "#9c2c4d"; x.beginPath(); x.ellipse(640, 640, 520, 70, 0, 0, 6.3); x.fill();
        x.strokeStyle = "#ffd43b"; x.lineWidth = 5; x.setLineDash([16, 10]); x.beginPath(); x.ellipse(640, 640, 480, 58, 0, 0, 6.3); x.stroke(); x.setLineDash([]);
        // el Baúl Mágico: cuerpo (los cajones los dibuja la escena)
        sombraSuelo(x, 640, 612, 360, 40, 0.6);
        redondo(x, 330, 330, 620, 278, 22); x.fillStyle = degradado(x, 0, 330, 0, 608, [[0, "#b5682a"], [1, "#6b3615"]]); x.fill();
        x.strokeStyle = "#3b1d06"; x.lineWidth = 6; x.stroke();
        for (i = 0; i < 5; i++) { x.strokeStyle = "rgba(60,25,5,0.35)"; x.lineWidth = 2; x.beginPath(); x.moveTo(340, 380 + i * 48); x.bezierCurveTo(500, 370 + i * 48, 780, 395 + i * 48, 940, 378 + i * 48); x.stroke(); }
        x.fillStyle = "#fcc419"; x.strokeStyle = "#a66a00"; x.lineWidth = 3;
        [[330, 330], [904, 330], [330, 562], [904, 562]].forEach(function (p) { redondo(x, p[0], p[1], 46, 46, 8); x.fill(); x.stroke(); });
        x.fillRect(330, 404, 620, 10); x.fillRect(330, 560, 620, 8);
        x.beginPath(); x.moveTo(316, 344); x.bezierCurveTo(330, 236, 950, 236, 964, 344); x.closePath();
        x.fillStyle = degradado(x, 0, 250, 0, 344, [[0, "#d08040"], [1, "#8a4b20"]]); x.fill(); x.strokeStyle = "#3b1d06"; x.lineWidth = 6; x.stroke();
        x.fillStyle = "#fcc419"; x.fillRect(620, 262, 40, 82); x.strokeStyle = "#a66a00"; x.strokeRect(620, 262, 40, 82);
        // pedestal mágico (columna corta de piedra con runas) junto al baúl
        var pd = L.baul.pedestal;
        sombraSuelo(x, pd.x, pd.y + 96, 110, 18, 0.55);
        cilindro(x, pd.x, pd.y + 20, 84, 16, 70, "#adb5bd", "#495057", "#dee2e6");
        x.fillStyle = "#ffe066"; x.font = "bold 22px Arial"; x.textAlign = "center"; ["✦", "◆", "✧"].forEach(function (s, k) { x.fillText(s, pd.x - 40 + k * 40, pd.y + 70); });
        // lupa y pinzas de juguete sobre la alfombra
        x.strokeStyle = "#fcc419"; x.lineWidth = 6; x.beginPath(); x.arc(250, 660, 18, 0, 6.3); x.stroke(); x.beginPath(); x.moveTo(264, 674); x.lineTo(282, 690); x.stroke();
        x.strokeStyle = "#ced4da"; x.lineWidth = 5; x.beginPath(); x.moveTo(320, 690); x.lineTo(360, 664); x.moveTo(320, 690); x.lineTo(364, 676); x.stroke();
        vineta(x, 0.4);
        return c;
    }

    /** El jardín de las huellas: árboles con corteza, invernadero lejano, zonas de arena, piedra, hojas y corteza, senderos. */
    function fondoHuellas() {
        var c = lienzo(W, H), x = c.getContext("2d"), i, r = azar(41);
        x.fillStyle = degradado(x, 0, 0, 0, 360, [[0, "#ffd8a8"], [0.5, "#ffe8cc"], [1, "#d3f9d8"]]); x.fillRect(0, 0, W, 360);
        // invernadero de cristal a lo lejos
        x.fillStyle = "rgba(255,255,255,0.45)"; x.beginPath(); x.moveTo(520, 250); x.lineTo(520, 200); x.arc(640, 200, 120, Math.PI, 0); x.lineTo(760, 250); x.closePath(); x.fill();
        x.strokeStyle = "rgba(255,255,255,0.8)"; x.lineWidth = 3; x.stroke();
        for (i = -2; i <= 2; i++) { x.beginPath(); x.moveTo(640 + i * 48, 250); x.lineTo(640 + i * 40, 92 + Math.abs(i) * 18); x.stroke(); }
        // colinas
        x.fillStyle = "#8ce99a"; x.beginPath(); x.moveTo(0, 300); x.quadraticCurveTo(320, 200, 640, 290); x.quadraticCurveTo(960, 210, W, 300); x.lineTo(W, 380); x.lineTo(0, 380); x.closePath(); x.fill();
        // árboles grandes con corteza agrietada
        [[110, 1], [1170, -1]].forEach(function (a) {
            var tx = a[0];
            x.fillStyle = degradado(x, tx - 44, 0, tx + 44, 0, [[0, "#5c3a1a"], [0.5, "#8d6340"], [1, "#4a2a10"]]); x.fillRect(tx - 44, 120, 88, 300);
            x.strokeStyle = "#3b2208"; x.lineWidth = 3;
            for (var k = 0; k < 7; k++) { var gx = tx - 34 + k * 11; x.beginPath(); x.moveTo(gx, 130); for (var gy = 130; gy < 420; gy += 18) x.lineTo(gx + (r() - 0.5) * 8, gy); x.stroke(); }
            [[0, 80, 110], [-60, 120, 80], [60, 110, 80]].forEach(function (b) { x.fillStyle = "#2f9e44"; x.beginPath(); x.arc(tx + b[0], b[1], b[2], 0, 6.3); x.fill(); x.fillStyle = "rgba(255,255,255,0.12)"; x.beginPath(); x.arc(tx + b[0] - 20, b[1] - 20, b[2] * 0.5, 0, 6.3); x.fill(); });
        });
        // suelo en perspectiva con zonas de arena, piedra, hojas y corteza
        x.fillStyle = degradado(x, 0, 380, 0, H, [[0, "#94d82d"], [1, "#5c940d"]]); x.fillRect(0, 380, W, H - 380);
        [[300, 430, "#f1d9a8", "arena"], [980, 430, "#adb5bd", "piedra"], [160, 640, "#e8590c", "hojas"], [1120, 640, "#8d6340", "corteza"]].forEach(function (z) {
            x.fillStyle = z[2]; x.globalAlpha = 0.55; x.beginPath(); x.ellipse(z[0], z[1], 150, 40, 0, 0, 6.3); x.fill(); x.globalAlpha = 1;
            for (var k = 0; k < 30; k++) {
                var px = z[0] + (r() - 0.5) * 260, py = z[1] + (r() - 0.5) * 60;
                if (z[3] === "arena") { x.fillStyle = "rgba(160,110,50,0.5)"; x.fillRect(px, py, 2, 2); }
                else if (z[3] === "piedra") { x.fillStyle = "#868e96"; x.beginPath(); x.ellipse(px, py, 8, 5, 0, 0, 6.3); x.fill(); }
                else if (z[3] === "hojas") { x.fillStyle = ["#e8590c", "#fab005", "#c92a2a"][k % 3]; x.beginPath(); x.ellipse(px, py, 9, 4, r() * 3, 0, 6.3); x.fill(); }
                else if (k < 6) { x.fillStyle = "#6b4423"; x.beginPath(); x.ellipse(px, py, 22, 9, 0, 0, 6.3); x.fill(); x.strokeStyle = "#3b2208"; x.lineWidth = 2; x.beginPath(); x.ellipse(px, py, 12, 5, 0, 0, 6.3); x.stroke(); }
            }
        });
        // tronco-pedestal del modelo (rodaja de árbol)
        var mo = L.huellas.modelo;
        sombraSuelo(x, mo.x, mo.y + 112, 130, 22, 0.5);
        cilindro(x, mo.x, mo.y + 60, 104, 22, 50, "#a0662c", "#5c3a1a", "#e8b27a");
        x.strokeStyle = "#8d6340"; x.lineWidth = 3; [30, 60, 86].forEach(function (rr) { x.beginPath(); x.ellipse(mo.x, mo.y + 60, rr, rr * 0.21, 0, 0, 6.3); x.stroke(); });
        // senderos de losas desde el tronco hacia las placas (la escena los ilumina)
        x.fillStyle = "rgba(255,255,255,0.18)";
        for (i = 0; i < 18; i++) { x.beginPath(); x.ellipse(200 + i * 52, 474 + Math.sin(i) * 6, 18, 7, 0, 0, 6.3); x.fill(); }
        // flores
        for (i = 0; i < 30; i++) { var fx = r() * W, fy = 400 + r() * 310; if (Math.abs(fx - 640) < 300 && fy > 470) continue; x.fillStyle = ["#ff8787", "#ffd43b", "#b197fc", "#ffffff"][i % 4]; x.beginPath(); x.arc(fx, fy, 4, 0, 6.3); x.fill(); }
        vineta(x, 0.3);
        return c;
    }

    /** La fábrica mágica: ladrillo, ventanas con materiales, tubos transparentes, estante de parejas y suelo (la máquina la dibuja la escena). */
    function fondoFabrica() {
        var c = lienzo(W, H), x = c.getContext("2d"), i, j;
        x.fillStyle = "#6b3420"; x.fillRect(0, 0, W, H);
        for (j = 0; j < 22; j++) for (i = -1; i < 22; i++) {
            var bx = i * 64 + (j % 2) * 32, by = j * 26;
            x.fillStyle = ["#8a4026", "#7a3b24", "#96492d"][(i * 7 + j * 3) % 3]; x.fillRect(bx + 2, by + 2, 60, 22);
        }
        // ventanas altas con materiales apilados
        [[480, 50], [1080, 50]].forEach(function (v, k) {
            redondo(x, v[0] - 80, v[1], 160, 130, 12); x.fillStyle = degradado(x, 0, v[1], 0, v[1] + 130, [[0, "#a5d8ff"], [1, "#e7f5ff"]]); x.fill();
            if (k === 0) { [["#f783ac", 0], ["#74c0fc", 1], ["#ffd43b", 2]].forEach(function (t) { x.fillStyle = t[0]; x.beginPath(); x.ellipse(v[0] - 46 + t[1] * 44, v[1] + 106, 20, 14, 0, 0, 6.3); x.fill(); }); }
            else { x.fillStyle = "#8d6340"; x.fillRect(v[0] - 60, v[1] + 96, 120, 18); x.fillStyle = "#868e96"; x.beginPath(); x.ellipse(v[0] - 30, v[1] + 88, 22, 12, 0, 0, 6.3); x.fill(); x.fillStyle = "#ffe066"; x.fillRect(v[0] + 14, v[1] + 76, 34, 22); }
            x.strokeStyle = "#343a40"; x.lineWidth = 8; redondo(x, v[0] - 80, v[1], 160, 130, 12); x.stroke(); x.beginPath(); x.moveTo(v[0], v[1]); x.lineTo(v[0], v[1] + 130); x.stroke();
        });
        // estante de parejas (izquierda)
        x.fillStyle = "#5c3a1a"; redondo(x, 30, 150, 250, 290, 12); x.fill(); x.fillStyle = "#3b2208"; redondo(x, 42, 162, 226, 266, 8); x.fill();
        x.fillStyle = "#8a5a2b"; x.fillRect(42, 288, 226, 10); x.fillRect(42, 420, 226, 10);
        cartel(x, 155, 140, 200, "Parejas", "#fff3bf", "#ffd43b", "#b07b00", "#5c3a00");
        // tubo transparente de la máquina al estante (por la pared)
        x.lineCap = "round"; x.lineJoin = "round";
        var tubo = L.fabrica.tubo;
        x.strokeStyle = "rgba(0,0,0,0.25)"; x.lineWidth = 46; x.beginPath(); tubo.forEach(function (p, k) { if (k) x.lineTo(p.x + 4, p.y + 6); else x.moveTo(p.x + 4, p.y + 6); }); x.stroke();
        x.strokeStyle = "rgba(220,240,255,0.35)"; x.lineWidth = 40; x.beginPath(); tubo.forEach(function (p, k) { if (k) x.lineTo(p.x, p.y); else x.moveTo(p.x, p.y); }); x.stroke();
        x.strokeStyle = "rgba(255,255,255,0.6)"; x.lineWidth = 4; x.stroke();
        // paneles de colores que reaccionan al toque (la escena los enciende)
        x.fillStyle = "#343a40"; redondo(x, 1000, 250, 230, 150, 14); x.fill(); x.strokeStyle = "#868e96"; x.lineWidth = 4; x.stroke();
        // suelo y base de la cinta transportadora (los rodillos los mueve la escena)
        x.fillStyle = degradado(x, 0, 540, 0, H, [[0, "#495057"], [1, "#212529"]]); x.fillRect(0, 540, W, H - 540);
        var yc = L.fabrica.yCinta;
        x.fillStyle = "#212529"; x.fillRect(0, yc + 40, W, 26);
        for (i = 0; i < W; i += 90) { x.fillStyle = "#343a40"; x.fillRect(i + 30, yc + 60, 14, 60); }
        // tablero de herramientas
        [[1040, 460, "#fab005"], [1100, 450, "#868e96"], [1160, 462, "#e03131"]].forEach(function (h) { x.fillStyle = h[2]; x.fillRect(h[0], h[1], 12, 50); x.fillRect(h[0] - 10, h[1], 32, 12); });
        vineta(x, 0.4);
        return c;
    }

    // ------------------------------------------------------------------ la escena

    function Escena() { Phaser.Scene.call(this, { key: "pareja-lija" }); }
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
        this.hover = null;
        this.mirar = { x: 640, y: 600 };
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
        // polvo dorado, polen y estrellitas que flotan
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

    /** Explorar: el objeto hace el gesto de su grupo (granitos que vibran, plumitas, huequitos que se aprietan, brillo) y suena.
     *  No mueve la posición del objeto (se puede explorar mientras se arrastra). */
    P.explorar = function (o, mudo) {
        var self = this, c = o.cont, x = c.x, y = c.y, g = gVis(o.id), f = ficha(o.id), s = c.scale;
        if (!mudo) sonar(f.sonido || grupo(o.id).sonido || "aparece");
        if (g === "suave") {
            this.chispas(x, y - 20, 7, "pelusa", [0xffffff, 0xfff0f6], { vel: 90, g: -60, vida: 1.1, s: 0.5 });
            return this.tw({ targets: c, angle: 10, duration: 160, yoyo: true, repeat: 1, ease: "Sine.easeInOut" }).then(function () { c.setAngle(0); return self; });
        }
        if (g === "poroso") {
            this.chispas(x, y - 20, 6, "burbuja", [0xffffff, 0xfff3bf], { vel: 80, g: -80, vida: 1.2, s: 0.5 });
            return this.tw({ targets: c, scaleY: s * 0.72, scaleX: s * 1.18, duration: 180, yoyo: true, ease: "Sine.easeOut" }).then(function () { c.setScale(s); return self; });
        }
        if (g === "liso") {
            var b = this.img("brillo", x - 60 * s * 2, y, 0.8 * s * 2).setDepth(32).setAlpha(0.9).setBlendMode(Phaser.BlendModes.ADD);
            this.tw({ targets: b, x: x + 60 * s * 2, alpha: 0, duration: 460, onComplete: function () { b.destroy(); } });
            return this.tw({ targets: c, scale: s * 1.1, duration: 120, yoyo: true }).then(function () { c.setScale(s); return self; });
        }
        // rasposo: vibra rápido y suelta polvillo
        this.chispas(x, y + 10, 10, "grano", [0xffc078, 0xffffff, 0xc08552], { vel: 150, g: 280, vida: 0.6, s: 0.6 });
        return this.tw({ targets: c, angle: 4, duration: 45, yoyo: true, repeat: 4 }).then(function () { c.setAngle(0); return self; });
    };
    /** Animación de selección (≈0,4 s): la opción se eleva, hace su gesto y vuelve a su sitio. */
    P.seleccionar = function (o) {
        var self = this, c = o.cont, y0 = c.y;
        this.onda(c.x, c.y, 0xffffff, 1.1);
        return this.tw({ targets: c, y: y0 - 24, duration: 140, ease: "Sine.easeOut" })
            .then(function () { return self.explorar(o); })
            .then(function () { return self.tw({ targets: c, y: y0, duration: 140, ease: "Sine.easeIn" }); });
    };
    /** Animación de error del grupo del objeto elegido (nunca desaparece de golpe; quien llama lo devuelve a su sitio). */
    P.errorAnim = function (o) {
        var self = this, c = o.cont, x0 = c.x, y0 = c.y, s = c.scale, g = gVis(o.id);
        if (g === "suave") {
            sonar("pluma");
            this.chispas(x0, y0, 8, "pelusa", [0xfff3bf, 0xffffff, 0xffe8cc], { vel: 70, g: -30, vida: 1.4, s: 0.5 });
            return this.anim(1100, function (t) {
                c.x = x0 + Math.sin(t * Math.PI * 2) * 46; c.y = y0 - Math.sin(t * Math.PI) * 50 + Math.sin(t * Math.PI * 4) * 6;
                c.angle = Math.sin(t * Math.PI * 2) * 16;
            }).then(function () { c.setPosition(x0, y0).setAngle(0); });
        }
        if (g === "poroso") {
            sonar("esponja");
            this.chispas(x0, y0 - 10, 8, "burbuja", [0xffffff, 0xfff3bf], { vel: 90, g: -90, vida: 1.3, s: 0.5 });
            return this.tw({ targets: c, scaleY: s * 0.6, scaleX: s * 1.2, duration: 220, ease: "Sine.easeOut" })
                .then(function () { return self.tw({ targets: c, scaleY: s, scaleX: s, duration: 700, ease: "Elastic.easeOut" }); })
                .then(function () { c.setScale(s); });
        }
        if (g === "liso") {
            sonar("ting");
            var b = this.img("brillo", x0 - 50, y0, 0.8).setDepth(32).setAlpha(0.9).setBlendMode(Phaser.BlendModes.ADD);
            this.tw({ targets: b, x: x0 + 80, alpha: 0, duration: 600, onComplete: function () { b.destroy(); } });
            return this.tw({ targets: c, x: x0 + 44, angle: 6, duration: 320, ease: "Sine.easeOut" })
                .then(function () { return self.tw({ targets: c, x: x0, angle: 0, duration: 420, ease: "Back.easeOut" }); });
        }
        sonar("lija");
        this.chispas(x0, y0 + 10, 12, "grano", [0xffc078, 0xc08552, 0xffffff], { vel: 140, g: 300, vida: 0.7, s: 0.6 });
        return this.sacudir(c, 420, 4);
    };
    /** Pista amable: el modelo suelta su puff de textura (granitos, plumitas, burbujas o brillo) sin señalar nada. */
    P.puff = function (o) {
        var c = o.cont, g = gVis(o.id);
        if (g === "rasposo") return this.chispas(c.x, c.y + 20, 12, "grano", [0xffc078, 0xc08552, 0xffffff], { vel: 120, g: 260, vida: 0.8, s: 0.5 });
        if (g === "suave") return this.chispas(c.x, c.y, 8, "pelusa", [0xffffff, 0xfff0f6], { vel: 70, g: -40, vida: 1.2, s: 0.5 });
        if (g === "poroso") return this.chispas(c.x, c.y, 7, "burbuja", [0xffffff, 0xfff3bf], { vel: 70, g: -70, vida: 1.2, s: 0.5 });
        this.chispas(c.x, c.y, 8, "chispa", [0xffffff, 0x74c0fc], { vel: 120, g: 0, vida: 0.6, s: 0.4, add: true });
    };
    /** Insignia de pareja encontrada que vuela hacia el contador (arriba a la izquierda). */
    P.insignia = function (x, y) {
        var im = this.img("insignia", x, y, 0.2).setDepth(88), self = this;
        sonar("medalla");
        return this.tw({ targets: im, scale: 0.8 / kz("insignia"), duration: 300, ease: "Back.easeOut" })
            .then(function () { return self.tw({ targets: im, x: 210, y: 46, scale: 0.3 / kz("insignia"), alpha: 0.2, duration: 650, delay: 350, ease: "Sine.easeIn" }); })
            .then(function () { im.destroy(); });
    };
    /** El elemento común en que se convierte una pareja (remolino de granitos, nube, pompa de burbujas, cristal). */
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
        this.mirar = { x: x, y: y };
        if ((!this.entradaOn && !demo) || this.pausado || (this.ocupado && !demo)) return;
        if (this.puntero) return;
        this.tQuieto = 0;
        this.puntero = { id: id, x0: x, y0: y, x: x, y: y, demo: !!demo, mov: 0 };
        var h = GESTOS[this.mec];
        if (h && h.bajar) h.bajar.call(this, x, y, this.puntero);
    };
    P.mover = function (x, y, id) {
        var p = this.puntero;
        this.mirar = { x: x, y: y };
        if (!p) { this.hover = (this.mec === "portal" && this.entradaOn && !this.ocupado && !this.pausado) ? this.objEn(x, y, 85) : null; return; }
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

    // ================================================================== ACTIVIDAD 1: el Espejo Mágico (tocar = elegir)

    P.montarPortal = function () {
        this.M = { giro: 0, vel: 0.6, cerca: 0, vibra: 0, abre: 0 };
        this.ponerMota(L.portal.mota, 0.46);
    };
    P.ponerPortal = function (r) {
        var self = this, m = L.portal, n = r.opciones.length, pos = m.ops[n] || m.ops[3];
        var mod = this.crearObj(r.modelo, m.modelo.x, m.modelo.y, 0.6); mod.modelo = true;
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
    function cercaPortal(x, y) { var c = L.portal.centro; return dist(x, y, c.x, c.y) < (Number(S.act.imanPx) || 140); }
    GESTOS.portal = {
        bajar: function (x, y, p) {
            var o = this.objEn(x, y, 85);
            if (!o) return;
            p.o = o; o.cont.setDepth(40);
            this.hover = null;
            this.motaMira(x);
        },
        mover: function (x, y, p) {
            var o = p.o;
            if (!o || p.mov < 14) return;
            p.arrastra = true;
            o.cont.x = x; o.cont.y = y;
            this.M.cerca = cercaPortal(x, y) ? 1 : 0;
        },
        subir: function (x, y, p) {
            var o = p.o;
            this.M.cerca = 0;
            if (!o) return;
            o.cont.setDepth(30);
            if (p.arrastra) {
                if (cercaPortal(x, y)) return this.jugadaPortal(o, false, true);
                sonar("regreso");
                return this.tw({ targets: o.cont, x: o.x0, y: o.y0, scale: o.s, duration: 420, ease: "Back.easeOut" });
            }
            return this.jugadaPortal(o);
        }
    };
    /** Tocar una opción la elige: primero su animación de selección (se eleva y hace su gesto), después la evaluación. */
    P.jugadaPortal = function (o, demo, arrastrada) {
        var self = this;
        this.ocupado = true;
        var sel = arrastrada ? Promise.resolve() : this.seleccionar(o);
        return sel.then(function () {
            var ok = demo ? true : o.id === self.reto.pareja;
            if (ok) {
                o.hecho = true;
                var anim = self.fusionPortal(self.M.modelo, o, demo);
                if (!demo) self.jugo(o.id, anim);
                return anim;
            }
            self.jugo(o.id);
            return self.errorPortal(o);
        });
    };
    P.fusionPortal = function (mod, o, demo) {
        var self = this, c = L.portal.centro, col = acento(o.id);
        o.dorado = true;
        this.onda(o.cont.x, o.cont.y, DORADO, 1.3);
        sonar("portal");
        this.M.cerca = 1;
        // corriente mágica: cinta de partículas doradas que ondula entre los dos
        var corriente = setInterval(function () {
            if (!escena || !mod.vivo || !o.vivo) return;
            for (var k = 0; k < 2; k++) {
                var t = Math.random();
                self.chispas(lerp(mod.cont.x, o.cont.x, t), lerp(mod.cont.y, o.cont.y, t) + Math.sin(t * 9 + self.t * 6) * 20, 1, "estrellita", [DORADO, 0xfff3bf], { vel: 20, g: 0, vida: 0.6, s: 0.3, add: true });
            }
        }, 35);
        var parar = function () { clearInterval(corriente); };
        return sleep(450).then(function () {
            return Promise.all([
                self.tw({ targets: mod.cont, x: c.x - 62, y: c.y, scale: 0.5, duration: 760, ease: "Sine.easeInOut" }),
                self.tw({ targets: o.cont, x: c.x + 62, y: c.y, scale: 0.5, duration: 760, ease: "Sine.easeInOut" })
            ]);
        }).then(function () {
            parar();
            o.dorado = false;
            self.M.abre = 1;
            sonar("armonia");
            self.destello(col, 0.4);
            self.onda(c.x, c.y, DORADO, 7);
            self.chispas(c.x, c.y, 28, "grano", [DORADO, 0xffc078, 0xffffff], { vel: 320, g: 180, vida: 1.2, s: 0.55, add: true });
            return self.anim(1100, function (t) {
                var a = t * Math.PI * 2, r = 62 * (1 - t * 0.85);
                mod.cont.x = c.x + Math.cos(a + Math.PI) * r; mod.cont.y = c.y - 30 * Math.sin(t * Math.PI) + Math.sin(a + Math.PI) * r * 0.4;
                o.cont.x = c.x + Math.cos(a) * r; o.cont.y = c.y - 30 * Math.sin(t * Math.PI) + Math.sin(a) * r * 0.4;
            });
        }, function (e) { parar(); throw e; }).then(function () {
            return Promise.all([
                self.tw({ targets: [mod.cont, o.cont], scale: 0.05, alpha: 0, duration: 300 }),
                self.fusion(o.id, c.x, c.y)
            ]);
        }).then(function (res) {
            self.M.fus = res[1];
            self.motaSalta(2);
            return demo ? sleep(500) : self.insignia(c.x, c.y - 90);
        }).then(function () { self.M.abre = 0; self.M.cerca = 0; });
    };
    P.errorPortal = function (o) {
        var self = this, mod = this.M.modelo;
        this.M.vibra = 1;
        sonar("ups");
        this.motaDuda();
        setTimeout(function () { if (escena) self.M.vibra = 0; }, 450);
        // pista amable: el modelo del marco suelta su puff (la lija suelta granitos), sin señalar ninguna opción
        if (mod) setTimeout(function () { if (escena && mod.vivo) self.puff(mod); }, 500);
        return this.errorAnim(o).then(function () {
            sonar("regreso");
            return self.tw({ targets: o.cont, x: o.x0, y: o.y0, scale: o.s, angle: 0, duration: 650, ease: "Sine.easeInOut" });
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
        var M = this.M, c = L.portal.centro, g = this.gFx, b = this.gBase, t = this.t, self = this;
        M.vel = lerp(M.vel, M.abre ? 5 : M.cerca ? 2.6 : 0.6, 0.06);
        M.giro += M.vel * dt;
        g.clear(); b.clear();
        // pedestales de cristal flotantes debajo de cada opción
        this.objs.forEach(function (o) {
            if (!o.flota || !o.vivo) return;
            var y = o.y0 + 62 + Math.sin(t * 2 + o.k * 1.7) * 4;
            b.fillStyle(0x000000, 0.25); b.fillEllipse(o.x0, y + 40, 120, 22);
            b.fillStyle(0xb197fc, 0.55); b.fillEllipse(o.x0, y, 124, 30);
            b.lineStyle(3, 0xe5dbff, 0.9); b.strokeEllipse(o.x0, y, 124, 30);
            b.fillStyle(0xffffff, 0.35); b.fillEllipse(o.x0 - 20, y - 5, 50, 8);
        });
        // halo suave del marco
        var mm = L.portal.marco;
        b.lineStyle(10, DORADO, 0.12 + Math.sin(t * 2) * 0.06); b.strokeRoundedRect(mm.x - 134, mm.y - 174, 268, 302, 44);
        // frascos que destellan por turno
        var turno = Math.floor(t * 1.2) % 4, fx = 1048 + (turno % 4) * 54 + 17, fy = 96;
        g.fillStyle(0xffffff, 0.25 * (0.5 + Math.sin(t * 7.5) * 0.5) + (M.abre ? 0.3 : 0)); g.fillCircle(fx, fy, 22);
        // el espejo-portal: marco de madera tallada, azogue que ondula y anillos de runas
        var vib = M.vibra ? Math.sin(t * 60) * 6 : 0, cx = c.x + vib, R0 = L.portal.rPortal * (M.abre ? 1.1 : 1);
        var lat = 0.5 + Math.sin(t * 3) * 0.15 + M.cerca * 0.25 + M.abre * 0.3;
        var ew = R0 * 1.7, eh = R0 * 2.2;
        b.fillStyle(0x4a2a10, 1); b.fillEllipse(cx, c.y, ew + 34, eh + 34);
        b.lineStyle(6, 0xc98548, 1); b.strokeEllipse(cx, c.y, ew + 30, eh + 30);
        b.lineStyle(3, 0xe8b27a, 0.8); b.strokeEllipse(cx, c.y, ew + 14, eh + 14);
        b.fillStyle(0xbac8ff, 1); b.fillEllipse(cx, c.y, ew, eh);
        b.fillStyle(0xe5dbff, 0.55 + lat * 0.2); b.fillEllipse(cx - ew * 0.12, c.y - eh * 0.1, ew * 0.7, eh * 0.7);
        for (var k = 0; k < 7; k++) {
            var yy = c.y - eh * 0.4 + k * eh * 0.13, ancho = ew * 0.5 * Math.sqrt(Math.max(0, 1 - Math.pow((yy - c.y) / (eh / 2), 2)));
            var pts = [];
            for (var s = -1; s <= 1.001; s += 0.125) pts.push({ x: cx + s * ancho, y: yy + Math.sin(s * 5 + t * 2.4 + k) * (3 + M.cerca * 3 + M.abre * 5) });
            b.lineStyle(2, 0xffffff, 0.35); b.strokePoints(pts, false);
        }
        g.fillStyle(0xffffff, 0.18 + lat * 0.3); g.fillEllipse(cx, c.y, ew * 0.32, eh * 0.32);
        [[R0 * 1.22, 1, 0xffd43b, 5], [R0 * 1.36, -1.3, 0xb197fc, 4]].forEach(function (a) {
            for (var q = 0; q < 6; q++) {
                var a0 = M.giro * a[1] + q * Math.PI / 3;
                g.lineStyle(a[3], a[2], 0.8); g.beginPath(); g.arc(cx, c.y, a[0], a0, a0 + 0.62); g.strokePath();
                g.fillStyle(a[2], 0.9); g.fillCircle(cx + Math.cos(a0 + 0.8) * a[0], c.y + Math.sin(a0 + 0.8) * a[0], 4);
            }
        });
        // camino de luz entre el marco y el espejo (más vivo si algo se acerca)
        g.lineStyle(4, 0xfff3bf, 0.12 + M.cerca * 0.4); g.lineBetween(mm.x + 110, mm.y, cx - ew / 2 - 16, c.y);
        // contorno dorado de la correcta y blanco del puntero encima (PC)
        this.objs.forEach(function (o) {
            if (!o.vivo) return;
            if (o.dorado) { g.lineStyle(6, DORADO, 0.6 + Math.sin(t * 10) * 0.35); g.strokeCircle(o.cont.x, o.cont.y, 84 * o.cont.scale * 2); }
            else if (self.hover === o && !self.ocupado) { g.lineStyle(5, 0xffffff, 0.75); g.strokeCircle(o.cont.x, o.cont.y - 10, 80); }
        });
        if (this.hover && !this.ocupado && this.hover.vivo && !this.puntero) this.hover.cont.y = this.hover.y0 - 10;
    };
    P.celebrarPortal = function () {
        var self = this, c = L.portal.centro;
        this.M.abre = 1;
        sonar("fanfarria");
        this.destello(0xffe066, 0.45);
        // las uniones de la actividad giran como una constelación en el techo
        var lista = S.parejas[S.a] || [], ims = [];
        lista.forEach(function (pr, k) {
            var g = grupo(pr[1]), key = "fus-" + (g.fusion || "nube");
            var im = self.cosa(self.img(key, c.x, c.y, 0.05).setDepth(57).setTint(acento(pr[1])));
            ims.push(im);
            setTimeout(function () { if (escena) { self.tw({ targets: im, x: 340 + k * 200, y: 120, scale: 0.5 / kz(key), duration: 800, ease: "Back.easeOut" }); sonar("chispa"); } }, k * 220);
        });
        var lluvia = setInterval(function () { if (escena) self.chispas(Math.random() * W, -20, 4, Math.random() < 0.6 ? "grano" : "estrellita", [DORADO, 0xffc078, 0xffffff], { vel: 60, g: 120, vida: 3.5, s: 0.6, confeti: true, ang: Math.PI / 2, abre: 1 }); }, 110);
        this.motaGira();
        return sleep(2600).then(function () { clearInterval(lluvia); return self.anim(600, function (t) { ims.forEach(function (im, k) { im.y = 120 + Math.sin(t * Math.PI * 2 + k) * 10; }); }); });
    };

    // ================================================================== ACTIVIDAD 2: el Baúl Mágico (burbuja de Zeus y pedestal)

    var CERRADURAS = ["granito", "plumita", "burbuja", "cristal"];
    P.montarBaul = function () {
        this.M = { cajones: [], brillo: 0, burbuja: { on: 0, r: 88 }, tAsoma: 0, arana: 0, duende: 0, luces: 0, lazo: null };
        this.ponerMota(L.baul.mota, 0.42);
    };
    P.ponerBaul = function (r) {
        var self = this, B = L.baul, Bb = B.burbuja, n = r.opciones.length, gap = B.gap[n] || 150;
        var mod = this.crearObj(r.modelo, Bb.x, Bb.y, 0.36); mod.modelo = true; mod.gira = true; mod.som.setVisible(false);
        this.M.modelo = mod;
        mod.cont.setAlpha(0).setScale(0.05);
        var cerr = CERRADURAS.slice().sort(function () { return Math.random() - 0.5; });
        this.M.cajones = r.opciones.map(function (id, k) {
            return { id: id, x: 640 + (k - (n - 1) / 2) * gap, y: B.yCajon, abre: 0, o: null, visto: false, brilla: 0, k: k, cerr: cerr[k % 4], asoma: 0 };
        });
        this.M.lazo = null;
        sonar("baulAbre");
        this.M.luces = 1;
        this.chispas(640, 300, 14, "estrellita", [DORADO, 0xffffff], { vel: 160, g: 80, vida: 1, s: 0.35, add: true });
        // Zeus sopla la burbuja con el modelo dentro
        return Promise.all([
            this.sacudir(this.fondo, 300, 3),
            this.anim(700, function (t) { self.M.burbuja.on = t; }, "Back.easeOut"),
            sleep(200).then(function () { sonar("fusion"); return self.tw({ targets: mod.cont, alpha: 1, scale: 0.36, duration: 700, ease: "Back.easeOut" }); })
        ]).then(function () {
            self.M.luces = 0;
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
            var M = this.M;
            // ¿tocó un objeto ya descubierto que terminó su animación?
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
    /** Descubrir: la cerradura gira, el cajón se desliza, puff, y el objeto sube sobre un rayo de luz y hace su gesto. */
    P.abrirCajon = function (c, demo) {
        var self = this, B = L.baul, M = this.M;
        sonar("baulAbre");
        this.chispas(c.x, c.y, 14, "estrellita", [DORADO, 0xfff3bf, 0xffffff], { vel: 160, g: 60, vida: 0.9, s: 0.35, add: true });
        M.brillo = 1; M.duende = 1; M.arana = 0.7;
        return this.anim(380, function (t) { c.abre = t; }, "Back.easeOut").then(function () {
            if (!c.o) { c.o = self.crearObj(c.id, c.x, c.y, 0.1); c.o.cajon = c; if (demo) c.o.demo = true; }
            var o = c.o;
            o.cont.setPosition(c.x, c.y).setScale(0.1).setAlpha(1).setAngle(0);
            o.listo = false;
            return self.tw({ targets: o.cont, y: B.ySale, scale: 0.4, duration: 520, ease: "Back.easeOut" }).then(function () {
                o.x0 = c.x; o.y0 = B.ySale; o.s = 0.4;
                return self.explorar(o);
            }).then(function () { o.listo = true; c.visto = true; return o; });
        });
    };
    /** Elegir: anillo de selección y el objeto vuela junto a la burbuja de Zeus para compararse. */
    P.jugadaBaul = function (o, demo) {
        var self = this, Bb = L.baul.burbuja, mod = this.M.modelo, c = o.cajon;
        this.ocupado = true;
        o.listo = false;
        sonar("agarrar");
        this.onda(o.cont.x, o.cont.y, 0xffffff, 1.2);
        return this.tw({ targets: o.cont, x: Bb.x + 150, y: Bb.y + 20, scale: 0.36, duration: 650, ease: "Sine.easeInOut" }).then(function () {
            var ok = demo ? true : o.id === self.reto.pareja;
            if (ok) {
                o.hecho = true;
                var anim = self.aciertoBaul(mod, o, demo);
                if (!demo) self.jugo(o.id, anim);
                return anim;
            }
            self.jugo(o.id);
            return self.errorBaul(o, c);
        });
    };
    P.aciertoBaul = function (mod, o, demo) {
        var self = this, M = this.M, B = L.baul, pd = B.pedestal, Bb = B.burbuja, col = acento(o.id);
        sonar("melodiaBaul");
        this.destello(0xffd8a8, 0.3);
        M.brillo = 1; M.luces = 2; M.duende = 1.5; M.arana = 1;
        // el baúl se ilumina y se abren todos los compartimentos a la vez (se ve qué había en los demás)
        (M.cajones || []).forEach(function (c) {
            c.brilla = 2;
            if (c.o) c.o.listo = false;
            if (c.abre < 0.5) {
                self.anim(380, function (t) { c.abre = t; }, "Back.easeOut");
                if (!c.o) { c.o = self.crearObj(c.id, c.x, c.y, 0.1); c.o.cajon = c; if (demo) c.o.demo = true; }
                c.o.listo = false; c.visto = true;
                c.o.cont.setPosition(c.x, c.y);
                self.tw({ targets: c.o.cont, y: B.ySale, scale: 0.3, alpha: 1, duration: 520, ease: "Back.easeOut" });
            }
            self.chispas(c.x, c.y, 10, "estrellita", [DORADO, 0xffffff, 0xfff3bf], { vel: 180, g: 60, vida: 1, s: 0.35, add: true });
        });
        // la burbuja revienta en chispas; los dos se elevan, giran juntos y bajan al pedestal
        sonar("fusion");
        this.chispas(Bb.x, Bb.y, 22, "estrellita", [0xb197fc, 0x74c0fc, 0xffb3d1, 0xffffff], { vel: 240, g: 60, vida: 1, s: 0.4, add: true });
        mod.gira = false;
        this.anim(300, function (t) { M.burbuja.on = 1 - t; });
        this.motaSalta(2);
        return Promise.all([
            this.tw({ targets: mod.cont, y: Bb.y - 40, angle: 0, duration: 400, ease: "Sine.easeOut" }),
            this.tw({ targets: o.cont, y: o.cont.y - 40, duration: 400, ease: "Sine.easeOut" })
        ]).then(function () {
            var xm = mod.cont.x, ym = mod.cont.y, xo = o.cont.x, yo = o.cont.y;
            return self.anim(1400, function (t) {
                var e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2, a = t * Math.PI * 4;
                var cx = lerp((xm + xo) / 2, pd.x, e), cy = lerp((ym + yo) / 2, pd.y - 25, e) - Math.sin(t * Math.PI) * 120;
                var sep = lerp(Math.abs(xo - xm) / 2, 42, e);
                mod.cont.x = cx - Math.cos(a) * sep; mod.cont.y = cy + Math.sin(a) * 12;
                o.cont.x = cx + Math.cos(a) * sep; o.cont.y = cy - Math.sin(a) * 12;
                mod.cont.setScale(lerp(0.36, 0.34, e)); o.cont.setScale(lerp(0.36, 0.34, e));
            });
        }).then(function () {
            mod.cont.setPosition(pd.x - 42, pd.y - 25); o.cont.setPosition(pd.x + 42, pd.y - 25);
            M.lazo = { a: mod, b: o, col: col };
            self.chispas(pd.x, pd.y - 30, 18, "estrellita", [col, DORADO, 0xffffff], { vel: 200, g: 80, vida: 1, s: 0.4, add: true });
            return demo ? sleep(500) : self.insignia(pd.x, pd.y - 110);
        }).then(function () { M.luces = 0; });
    };
    P.errorBaul = function (o, c) {
        var self = this;
        sonar("duda");
        this.motaDuda();
        return this.errorAnim(o).then(function () {
            return self.tw({ targets: o.cont, x: c.x, y: c.y, scale: 0.1, duration: 550, ease: "Sine.easeIn" });
        }).then(function () {
            o.cont.setAlpha(0);
            sonar("baulCierra");
            return self.anim(320, function (t) { c.abre = 1 - t; });
        }).then(function () {
            // duda del cajón: se inclina a un lado y al otro; queda la ventanita con el objeto visible
            return self.anim(600, function (t) { c.inclina = Math.sin(t * Math.PI * 3) * 8 * (1 - t); });
        }).then(function () { c.inclina = 0; self.ocupado = false; });
    };
    P.olvidarCajones = function () {
        (this.M.cajones || []).forEach(function (c) {
            c.sinMini = true;
            if (c.o && c.o.mini) { c.o.mini.destroy(); c.o.mini = null; }
            if (c.peek) { c.peek.destroy(); c.peek = null; }
        });
    };
    P.salidaBaul = function () {
        var self = this, M = this.M;
        M.lazo = null;
        this.olvidarCajones();
        sonar("baulCierra");
        // la pareja baja a un estante dorado dentro del baúl, la tapa se cierra y el baúl da un salto
        var ps = this.objs.filter(function (o) { return o.vivo; }).map(function (o) { return self.tw({ targets: o.cont, x: 640, y: 470, scale: 0.08, alpha: 0, duration: 550, ease: "Sine.easeIn" }); });
        ps.push(this.anim(450, function (t) { M.cajones.forEach(function (c) { c.abre = c.abre * (1 - t); c.brilla = Math.min(1, c.brilla) * (1 - t); }); }));
        return Promise.all(ps).then(function () { return self.sacudir(self.fondo, 280, 4); });
    };
    P.asomar = function () {
        var self = this, B = L.baul;
        var cerr = (this.M.cajones || []).filter(function (c) { return c.abre < 0.05 && !c.visto && !c.asomando; });
        if (!cerr.length) return;
        var c = cerr[Math.floor(Math.random() * cerr.length)];
        c.asomando = true;
        sonar("asomar");
        if (!c.peek) {
            var key = this.textures.exists("obj-" + c.id) ? "obj-" + c.id : "punto";
            c.peek = this.cosa(this.img(key, c.x, c.y - B.hCajon / 2 + 18, 0.16).setDepth(25).setAlpha(0).setTint(0x6b4a2a));
        }
        return this.anim(1300, function (t) { c.asoma = Math.sin(t * Math.PI); }).then(function () { c.asoma = 0; c.asomando = false; });
    };
    function cerradura(g, tipo, x, y) {
        g.fillStyle(0xfcc419, 1); g.lineStyle(2, 0xa66a00, 1);
        if (tipo === "granito") { [[-7, -4], [5, -6], [0, 3], [-5, 8], [7, 6]].forEach(function (p) { g.fillRect(x + p[0] - 3, y + p[1] - 3, 6, 6); }); }
        else if (tipo === "plumita") { g.fillTriangle(x - 4, y + 12, x + 4, y + 12, x + 7, y - 12); g.fillEllipse(x + 2, y - 2, 12, 22); g.lineBetween(x - 4, y + 14, x + 6, y - 12); }
        else if (tipo === "burbuja") { g.lineStyle(4, 0xfcc419, 1); g.strokeCircle(x, y, 10); g.fillStyle(0xfff3bf, 1); g.fillCircle(x - 4, y - 4, 3); }
        else { g.fillPoints([{ x: x, y: y - 13 }, { x: x + 10, y: y }, { x: x, y: y + 13 }, { x: x - 10, y: y }], true); g.strokePoints([{ x: x, y: y - 13 }, { x: x + 10, y: y }, { x: x, y: y + 13 }, { x: x - 10, y: y }], true); }
    }
    P.dibujarBaul = function (dt) {
        var M = this.M, B = L.baul, b = this.gBase, g = this.gObj, f = this.gFx, t = this.t, self = this, k;
        b.clear(); g.clear(); f.clear();
        M.brillo = Math.max(0, M.brillo - dt * 1.2);
        M.duende = Math.max(0, (M.duende || 0) - dt * 0.5);
        M.arana = Math.max(0, (M.arana || 0) - dt * 0.4);
        // guirnalda de luces cálidas
        for (k = 0; k < 18; k++) {
            var lx = 360 + k * 32, ly = 96 + Math.sin(k * 0.5) * 10 + Math.sin((k / 17) * Math.PI) * 30;
            var on = 0.5 + Math.sin(t * 3 + k) * 0.3 + M.brillo * 0.5;
            f.fillStyle([0xffd43b, 0xff8787, 0x74c0fc, 0x8ce99a][k % 4], clamp(on, 0.2, 1)); f.fillCircle(lx, ly, 6);
            f.fillStyle(0xffffff, clamp(on, 0, 1) * 0.15); f.fillCircle(lx, ly, 14);
        }
        // luces que recorren el borde del baúl
        var per = 2 * (620 + 278), vel = 90 * (1 + (M.luces || 0));
        for (k = 0; k < 22; k++) {
            var s = (t * vel + k * per / 22) % per, px, py;
            if (s < 620) { px = 330 + s; py = 330; } else if (s < 898) { px = 950; py = 330 + s - 620; } else if (s < 1518) { px = 950 - (s - 898); py = 608; } else { px = 330; py = 608 - (s - 1518); }
            f.fillStyle(0xffe066, 0.45 + (M.luces ? 0.4 : 0)); f.fillCircle(px, py, 4);
        }
        // arañita sonriente con gorro, colgada de su hilo
        var ax = W - 92, ay = 170 + Math.sin(t * 0.9) * 40 - M.arana * 70 + (M.baile ? Math.sin(t * 9) * 20 : 0);
        b.lineStyle(1.5, 0xe9ecef, 0.7); b.lineBetween(ax, 40, ax, ay - 10);
        for (var sd = -1; sd <= 1; sd += 2) for (var j = 0; j < 3; j++) { b.lineStyle(2.5, 0x5f3dc4, 1); b.lineBetween(ax + sd * 8, ay - 4 + j * 5, ax + sd * 20, ay - 10 + j * 9 + Math.sin(t * 5 + j) * 2); }
        b.fillStyle(0x7048e8, 1); b.fillCircle(ax, ay, 12);
        b.fillStyle(0xffffff, 1); b.fillCircle(ax - 4, ay - 3, 3.4); b.fillCircle(ax + 4, ay - 3, 3.4);
        b.fillStyle(0x212529, 1); b.fillCircle(ax - 4, ay - 2.5, 1.6); b.fillCircle(ax + 4, ay - 2.5, 1.6);
        b.lineStyle(2, 0xffffff, 1); b.beginPath(); b.arc(ax, ay + 2, 5, 0.3, Math.PI - 0.3); b.strokePath();
        b.fillStyle(0xff6b6b, 1); b.fillTriangle(ax - 8, ay - 9, ax + 8, ay - 9, ax + 3, ay - 26); b.fillStyle(0xffffff, 1); b.fillCircle(ax + 3, ay - 26, 3);
        // luciérnagas
        for (k = 0; k < 6; k++) {
            var lx2 = 200 + k * 170 + Math.sin(t * 0.7 + k) * 40, ly2 = 230 + Math.sin(t * 1.1 + k * 2) * 50, al = 0.4 + 0.4 * Math.sin(t * 3 + k);
            f.fillStyle(0xfff3bf, al); f.fillCircle(lx2, ly2, 3); f.fillStyle(0xffe066, al * 0.25); f.fillCircle(lx2, ly2, 9);
        }
        // duendecillo que se asoma por el costado del baúl
        if (M.duende > 0.01) {
            var d = Math.min(1, M.duende * 2), dx2 = 948 + d * 34, dy2 = 392;
            b.fillStyle(0xffd8a8, d); b.fillCircle(dx2, dy2, 18);
            b.fillStyle(0x2f9e44, d); b.fillTriangle(dx2 - 20, dy2 - 8, dx2 + 18, dy2 - 8, dx2 + 10, dy2 - 44);
            b.fillStyle(0xffe066, d); b.fillCircle(dx2 + 10, dy2 - 44, 4);
            b.fillStyle(0x212529, d); b.fillCircle(dx2 - 5, dy2 - 1, 2.5); b.fillCircle(dx2 + 6, dy2 - 1, 2.5);
            b.lineStyle(2, 0xc92a2a, d); b.beginPath(); b.arc(dx2, dy2 + 5, 5, 0.2, Math.PI - 0.2); b.strokePath();
        }
        // burbuja mágica irisada de Zeus con el modelo dentro
        var Bb = B.burbuja, on = M.burbuja ? M.burbuja.on : 0, by = Bb.y + Math.sin(t * 1.5) * 6;
        if (on > 0.01) {
            var rr = M.burbuja.r * on * (1 + Math.sin(t * 2) * 0.02);
            f.fillStyle(0xe7f5ff, 0.1); f.fillCircle(Bb.x, by, rr);
            [[0xb197fc, 0], [0x74c0fc, 2.1], [0xffb3d1, 4.2]].forEach(function (c2) { f.lineStyle(4, c2[0], 0.55); f.beginPath(); f.arc(Bb.x, by, rr - 3, t + c2[1], t + c2[1] + 1.9); f.strokePath(); });
            f.lineStyle(2, 0xffffff, 0.6); f.strokeCircle(Bb.x, by, rr);
            f.fillStyle(0xffffff, 0.5); f.fillEllipse(Bb.x - rr * 0.4, by - rr * 0.5, rr * 0.45, rr * 0.2);
        }
        if (M.modelo && M.modelo.gira && M.modelo.vivo) { M.modelo.cont.y = by; M.modelo.cont.angle = Math.sin(t * 0.8) * 14; }
        // pedestal: brillo tenue y lazo de luz que une la pareja
        var pd = B.pedestal;
        f.fillStyle(0xffe066, 0.1 + Math.sin(t * 2) * 0.05 + (M.lazo ? 0.15 : 0)); f.fillEllipse(pd.x, pd.y + 20, 180, 36);
        if (M.lazo && M.lazo.a.vivo && M.lazo.b.vivo) {
            var A1 = M.lazo.a.cont, A2 = M.lazo.b.cont, lz = [];
            for (k = 0; k <= 12; k++) { var q = k / 12; lz.push({ x: lerp(A1.x, A2.x, q), y: lerp(A1.y, A2.y, q) + 40 + Math.sin(q * Math.PI) * 22 + Math.sin(t * 4 + q * 6) * 3 }); }
            f.lineStyle(6, M.lazo.col, 0.65 + Math.sin(t * 4) * 0.2); f.strokePoints(lz, false);
        }
        // compartimentos (frente con cerradura decorativa; abiertos muestran el hueco con luz)
        (M.cajones || []).forEach(function (c) {
            var w = B.wCajon, h = B.hCajon, ab = c.abre, yy = c.y + ab * 24 + (c.asoma || 0) * 16, inc = (c.inclina || 0) * Math.PI / 180;
            b.fillStyle(0x1a0c02, 1); b.fillRoundedRect(c.x - w / 2, c.y - h / 2, w, h, 10);
            if (ab > 0.05) {
                b.fillStyle(0xffe066, 0.25 * ab + (c.brilla > 1 ? 0.4 : 0)); b.fillRoundedRect(c.x - w / 2 + 6, c.y - h / 2 + 6, w - 12, h - 12, 8);
                f.fillStyle(0xfff3bf, 0.18 * ab); f.fillTriangle(c.x - w * 0.4, c.y - h / 2, c.x + w * 0.4, c.y - h / 2, c.x, B.ySale - 70);
            }
            if (c.peek) c.peek.setVisible(ab < 0.05).setAlpha((c.asoma || 0) * 0.85);
            var fw = w * (1 + ab * 0.1), fh = (h - 8) * (1 - ab * 0.55), fy = yy + (ab ? h * 0.32 : 0) - fh / 2;
            var dx = Math.sin(inc) * 10;
            g.fillStyle(0x000000, 0.35); g.fillRoundedRect(c.x - fw / 2 + 4 + dx, fy + 6, fw, fh, 10);
            g.fillStyle(ab > 0.05 ? 0xc77d3b : 0xb5682a, 1); g.fillRoundedRect(c.x - fw / 2 + dx, fy, fw, fh, 10);
            g.lineStyle(4, c.brilla > 1 ? 0xffe066 : 0x5c2e0a, 1); g.strokeRoundedRect(c.x - fw / 2 + dx, fy, fw, fh, 10);
            if (c.brilla > 0 && c.brilla <= 1) { g.lineStyle(3, 0xffe066, 0.4 * c.brilla * (0.6 + Math.sin(t * 4 + c.k) * 0.4)); g.strokeRoundedRect(c.x - fw / 2 - 4 + dx, fy - 4, fw + 8, fh + 8, 12); }
            if (ab < 0.3) {
                cerradura(g, c.cerr, c.x + dx, fy + fh * 0.7);
                g.fillStyle(c.visto ? 0xe7f5ff : 0xd0bfff, c.visto ? 0.85 : 0.5); g.fillRoundedRect(c.x - 30 + dx, fy + 8, 60, fh * 0.42, 8);
                g.lineStyle(2, 0x5c2e0a, 1); g.strokeRoundedRect(c.x - 30 + dx, fy + 8, 60, fh * 0.42, 8);
            }
            if (c.o && !c.sinMini) {
                if (!c.o.mini) { var key = self.textures.exists("obj-" + c.id) ? "obj-" + c.id : "punto"; c.o.mini = self.img(key, c.x, c.y, 0.17).setDepth(27).setVisible(false); self.cosa(c.o.mini); }
                c.o.mini.setVisible(ab < 0.3 && c.visto && !c.o.hecho).setPosition(c.x + dx, fy + 8 + fh * 0.21).setAlpha(0.9);
            }
        });
        // en reposo, cada pocos segundos un compartimento cerrado se entreabre y su objeto se asoma
        M.tAsoma += dt;
        if (M.tAsoma > (Number(S.act.asomarMs) || 3500) / 1000) { M.tAsoma = 0; if (this.entradaOn && !this.ocupado) this.asomar(); }
    };
    P.celebrarBaul = function () {
        var self = this, M = this.M;
        sonar("campanadas");
        sonar("fanfarria");
        this.destello(0xffd8a8, 0.5);
        M.lazo = null; M.baile = 1; M.luces = 2;
        this.olvidarCajones();
        M.cajones.forEach(function (c) { c.brilla = 2; });
        this.anim(500, function (t) { M.cajones.forEach(function (c) { c.abre = t; }); });
        this.objs.forEach(function (o) { if (o.vivo) self.tw({ targets: o.cont, alpha: 0, scale: 0.1, y: 300, x: 640, duration: 400 }); });
        // las 4 parejas salen del baúl y se exhiben en escalera, dando saltitos
        var lista = S.parejas[S.a] || [], ims = [];
        lista.forEach(function (pr, k) {
            var x = 640 + (k - (lista.length - 1) / 2) * 190, y = 170 + Math.abs(k - (lista.length - 1) / 2) * 16;
            [pr[0], pr[1]].forEach(function (id, j) {
                var key = self.textures.exists("obj-" + id) ? "obj-" + id : "punto";
                var im = self.cosa(self.img(key, 640, 320, 0.05).setDepth(60));
                ims.push({ im: im, y: y });
                setTimeout(function () { if (escena) self.tw({ targets: im, x: x + (j ? 40 : -40), y: y, scale: 0.34 / kz(key), duration: 700, ease: "Back.easeOut" }); }, 200 + k * 200);
            });
        });
        var lluvia = setInterval(function () { if (escena) self.chispas(640 + (Math.random() - 0.5) * 600, 330, 4, "estrellita", [DORADO, 0xffffff, 0xffc078], { vel: 260, g: 260, vida: 1.4, s: 0.4, ang: -Math.PI / 2, abre: 1.4, add: true }); }, 110);
        this.motaGira();
        return sleep(1500).then(function () {
            return self.anim(1400, function (t) { ims.forEach(function (o, k) { o.im.y = o.y - Math.abs(Math.sin(t * Math.PI * 3 + Math.floor(k / 2))) * 22; }); });
        }).then(function () { clearInterval(lluvia); M.baile = 0; M.luces = 0; });
    };

    // ================================================================== ACTIVIDAD 3: la Huella Secreta (jardín)

    P.montarHuellas = function () {
        var A = L.huellas;
        this.M = { placas: [], obs: null, sendero: null, senderoT: 0, mural: [], marca: null, sil: null, haz: null, cadena: 0, esconde: 0, mariposa: 0 };
        this.ponerMota(A.mota, 0.4);
        this.M.lupaIm = this.cosa(this.img("lupa", A.modelo.x, A.modelo.y - 200, 0.55).setDepth(41));
    };
    P.texHuella = function (id, semilla, w, h, k) {
        var key = "hue-" + id + "-" + semilla + "-" + w;
        this.lienzoTex(key, lienzoPlaca(id, semilla, w, h, k));
        return key;
    };
    P.ponerHuellas = function (r) {
        var self = this, M = this.M, A = L.huellas, n = r.opciones.length, xs = A.xs[n] || A.xs[3];
        var mod = this.crearObj(r.modelo, A.modelo.x, A.modelo.y, 0.5); mod.modelo = true;
        M.modelo = mod;
        mod.cont.setAlpha(0).setScale(0.2);
        // todas las placas del mismo color y tamaño; la correcta es la huella de la pareja (otro objeto)
        M.placas = r.opciones.map(function (id, k) {
            var sem = 100 + Math.floor(Math.random() * 900);
            var key = self.texHuella(id, sem, A.wPlaca, A.hPlaca, 0.9 + Math.random() * 0.25);
            var im = self.cosa(self.add.image(xs[k], A.yPlaca + 200, key).setDepth(30).setAlpha(0));
            var ang = (Math.random() - 0.5) * 8;
            im.setAngle(ang);
            return { id: id, im: im, x: xs[k], y: A.yPlaca, ang: ang, hecho: false, k: k };
        });
        M.obs = null; M.obsListo = false; M.sendero = null;
        sonar("proyeccion");
        this.sacudir(this.fondo, 400, 2);
        return Promise.all([
            this.tw({ targets: M.lupaIm, x: A.modelo.x, y: A.modelo.y - 95, duration: 600, ease: "Sine.easeOut" }),
            this.tw({ targets: mod.cont, alpha: 1, scale: 0.5, duration: 600, ease: "Back.easeOut" }),
            Promise.all(M.placas.map(function (p, k) { return sleep(k * 130).then(function () { sonar("aparece"); return self.tw({ targets: p.im, y: p.y, alpha: 1, duration: 600, ease: "Back.easeOut" }); }); }))
        ]).then(function () { M.cadena = 1; return sleep(600); }).then(function () { M.cadena = 0; });
    };
    function placaEn(M, x, y) {
        var A = L.huellas;
        return (M.placas || []).filter(function (p) { return !p.hecho && Math.abs(x - p.im.x) < A.wPlaca / 2 + 8 && Math.abs(y - p.im.y) < A.hPlaca / 2 + 14; })[0] || null;
    }
    GESTOS.huellas = {
        subir: function (x, y, p) {
            if (p.mov > 30) return;
            var M = this.M, pl = placaEn(M, x, y);
            if (!pl) return;
            this.motaMira(pl.x);
            if (M.obs === pl && M.obsListo) return this.jugadaHuella(pl);
            if (M.obs === pl) return;
            return this.observar(pl);
        }
    };
    /** Explorar una placa: sendero iluminado, la placa se eleva, la lupa viaja encima y la placa hace su textura; el modelo hace la suya. */
    P.observar = function (pl) {
        var self = this, M = this.M, ant = M.obs;
        M.obs = pl; M.obsListo = false;
        if (ant && ant !== pl && !ant.hecho) this.tw({ targets: ant.im, y: ant.y, scale: 1, angle: ant.ang, duration: 260 });
        M.sendero = pl; M.senderoT = 0;
        sonar("pisada");
        return Promise.all([
            this.tw({ targets: pl.im, y: pl.y - 18, scale: 1.06, angle: 0, duration: 260, ease: "Back.easeOut" }),
            this.tw({ targets: M.lupaIm, x: pl.x, y: pl.y - 110, duration: 420, ease: "Sine.easeInOut" })
        ]).then(function () {
            return Promise.all([self.animPlaca(pl), M.modelo ? self.explorar(M.modelo, true) : null]);
        }).then(function () { if (M.obs === pl) M.obsListo = true; });
    };
    /** La placa «se siente»: vibra con granitos, se mece con plumitas, respira con huequitos o brilla. */
    P.animPlaca = function (pl) {
        var im = pl.im, g = gVis(pl.id), x = im.x, y = im.y, f = ficha(pl.id), ms = Number(S.act.escaneoMs) || 1100;
        sonar(f.sonido || grupo(pl.id).sonido || "aparece");
        if (g === "rasposo") {
            this.chispas(x, y - 10, 14, "grano", [0xffc078, 0xc08552, 0xffffff], { vel: 170, g: 320, vida: 0.7, s: 0.55, ang: -Math.PI / 2, abre: 2 });
            return this.sacudir(im, ms * 0.55, 4);
        }
        if (g === "suave") {
            this.chispas(x, y - 20, 9, "pelusa", [0xffffff, 0xfff0f6], { vel: 70, g: -40, vida: 1.3, s: 0.5 });
            return this.tw({ targets: im, angle: 5, duration: ms / 6, yoyo: true, repeat: 2, ease: "Sine.easeInOut" }).then(function () { im.setAngle(0); });
        }
        if (g === "poroso") {
            this.chispas(x, y - 20, 8, "burbuja", [0xffffff, 0xfff3bf], { vel: 80, g: -80, vida: 1.3, s: 0.5 });
            return this.tw({ targets: im, scaleX: 1.12, scaleY: 0.94, duration: ms / 6, yoyo: true, repeat: 2, ease: "Sine.easeInOut" }).then(function () { im.setScale(1.06); });
        }
        var b = this.img("brillo", x - 90, y, 0.9).setDepth(31).setAlpha(0.95).setBlendMode(Phaser.BlendModes.ADD);
        return this.tw({ targets: b, x: x + 90, alpha: 0.1, duration: ms * 0.5, ease: "Sine.easeInOut", onComplete: function () { b.destroy(); } });
    };
    P.jugadaHuella = function (pl, demo) {
        this.ocupado = true;
        this.M.obsListo = false;
        var ok = demo ? true : pl.id === this.reto.pareja;
        if (ok) {
            pl.hecho = true;
            var anim = this.aciertoHuella(pl, this.M.modelo, demo);
            if (!demo) this.jugo(pl.id, anim);
            return anim;
        }
        this.jugo(pl.id);
        return this.errorHuella(pl);
    };
    /** El modelo se proyecta sobre la placa desde la lupa y queda una huella dorada. */
    P.aciertoHuella = function (pl, mod, demo) {
        var self = this, M = this.M, A = L.huellas, lupa = M.lupaIm, col = acento(this.reto ? this.reto.modelo : pl.id);
        pl.im.setTint(0xfff3bf);
        this.onda(pl.im.x, pl.im.y, DORADO, 1.6);
        sonar("proyeccion");
        M.haz = { a: 0, pl: pl };
        var key = mod && this.textures.exists("obj-" + mod.id) ? "obj-" + mod.id : "punto";
        var sil = this.cosa(this.img(key, lupa.x, lupa.y + 20, 0.25).setDepth(40).setAlpha(0).setTint(0xfff3bf));
        M.sil = sil;
        return this.anim(300, function (t) { M.haz.a = t; }).then(function () {
            return self.tw({ targets: sil, x: pl.im.x, y: pl.im.y - 4, scale: 0.42 / kz(key), alpha: 0.75, duration: 700, ease: "Sine.easeInOut" });
        }).then(function () {
            sonar("huellaDorada");
            M.haz = null;
            self.tw({ targets: sil, alpha: 0.25, duration: 500 });
            var mk = self.cosa(self.img("marcaHuella", pl.im.x, pl.im.y, 0.05).setDepth(35).setTint(DORADO));
            M.marca = mk;
            self.chispas(pl.im.x, pl.im.y, 26, "estrellita", [DORADO, 0xfff3bf, col], { vel: 220, g: 60, vida: 1.2, s: 0.4, add: true });
            M.cadena = 1; M.mariposa = 1;
            self.motaSalta(2);
            return self.tw({ targets: mk, scale: 0.55 / kz("marcaHuella"), duration: 500, ease: "Back.easeOut" });
        }).then(function () { return demo ? sleep(500) : self.insignia(pl.im.x, pl.im.y - 120); });
    };
    P.errorHuella = function (pl) {
        var self = this, M = this.M, A = L.huellas;
        sonar("desacuerdo");
        this.motaDuda();
        M.esconde = 1;
        pl.im.setTint(0xe9ecef);
        // la placa repite su textura (distinta) y la lupa vuelve a comparar con el modelo
        return this.animPlaca(pl).then(function () {
            pl.im.clearTint();
            M.obs = null; M.sendero = null;
            return Promise.all([
                self.tw({ targets: pl.im, y: pl.y, scale: 1, angle: pl.ang, duration: 300 }),
                self.tw({ targets: M.lupaIm, x: A.modelo.x, y: A.modelo.y - 95, duration: 500, ease: "Sine.easeInOut" })
            ]);
        }).then(function () { if (M.modelo) self.explorar(M.modelo, true); self.ocupado = false; });
    };
    P.salidaHuellas = function (demo) {
        var self = this, M = this.M, A = L.huellas, ps = [];
        sonar("barrido");
        M.cadena = 0; M.haz = null; M.sendero = null;
        // la huella dorada se despega y vuela al mural de corteza
        if (M.marca) {
            var mk = M.marca; M.marca = null;
            if (demo) ps.push(this.tw({ targets: mk, alpha: 0, duration: 400, onComplete: function () { mk.destroy(); } }));
            else { var slot = A.mural[Math.min(3, M.mural.length)]; M.mural.push(mk); ps.push(this.tw({ targets: mk, x: slot.x, y: slot.y, scale: 0.2 / kz("marcaHuella"), duration: 800, ease: "Sine.easeInOut" })); }
        }
        if (M.sil) { var si = M.sil; M.sil = null; ps.push(this.tw({ targets: si, alpha: 0, duration: 300, onComplete: function () { si.destroy(); } })); }
        (M.placas || []).forEach(function (p, k) { ps.push(sleep(k * 80).then(function () { return self.tw({ targets: p.im, y: p.y + 220, alpha: 0, duration: 500, ease: "Sine.easeIn" }); })); });
        if (M.modelo) ps.push(this.tw({ targets: M.modelo.cont, alpha: 0, y: M.modelo.cont.y - 60, duration: 400 }));
        ps.push(this.tw({ targets: M.lupaIm, x: A.modelo.x, y: A.modelo.y - 220, duration: 500 }));
        return Promise.all(ps).then(function () {
            (M.placas || []).forEach(function (p) { p.im.destroy(); });
            M.placas = []; M.obs = null; M.obsListo = false;
        });
    };
    P.dibujarHuellas = function (dt) {
        var M = this.M, A = L.huellas, g = this.gFx, b = this.gBase, o = this.gObj, t = this.t, k;
        g.clear(); b.clear(); o.clear();
        M.senderoT += dt;
        M.esconde = Math.max(0, M.esconde - dt * 0.5);
        M.mariposa = Math.max(0, M.mariposa - dt * 0.25);
        // copas que se mecen: hojitas que caen
        if (Math.random() < 0.02 + (M.cadena ? 0.1 : 0)) this.chispas(Math.random() < 0.5 ? 110 + (Math.random() - 0.5) * 200 : 1170 + (Math.random() - 0.5) * 200, 120, 1, "confeti", M.cadena ? [DORADO, 0xffe066] : [0x2f9e44, 0x8ce99a, 0xfab005], { vel: 20, g: 25, vida: 5, s: 0.6, confeti: true, ang: Math.PI / 2, abre: 1 });
        // lupas mágicas clavadas en el suelo como faroles que giran despacio
        A.lupas.forEach(function (lp, n) {
            b.fillStyle(0x6b4423, 1); b.fillRect(lp.x - 4, lp.y, 8, 66);
            var w = Math.abs(Math.cos(t * 0.6 + n * 1.5)) * 26 + 5;
            b.fillStyle(0xe7f5ff, 0.55 + (M.cadena ? 0.35 : 0)); b.fillEllipse(lp.x, lp.y - 16, w * 2, 54);
            b.lineStyle(5, 0xfcc419, 1); b.strokeEllipse(lp.x, lp.y - 16, w * 2, 54);
            if (M.cadena) { g.fillStyle(0xfff3bf, 0.25); g.fillCircle(lp.x, lp.y - 16, 46); }
        });
        // tablillas del mural de corteza (tronco derecho)
        A.mural.forEach(function (s) { o.fillStyle(0x3b2208, 0.55); o.fillRoundedRect(s.x - 26, s.y - 26, 52, 52, 10); o.lineStyle(2, 0xe8b27a, 0.6); o.strokeRoundedRect(s.x - 26, s.y - 26, 52, 52, 10); });
        // senderos de losas: se encienden hacia la placa explorada (o todos en cadena)
        var desde = { x: A.modelo.x, y: A.modelo.y + 118 };
        (M.placas || []).forEach(function (p) {
            for (var s = 1; s <= 6; s++) {
                var q = s / 7, x = lerp(desde.x, p.x, q), y = lerp(desde.y, p.y - A.hPlaca / 2 - 8, q);
                b.fillStyle(0xffffff, 0.16); b.fillEllipse(x, y, 30, 11);
                var lit = M.cadena ? 0.5 + 0.5 * Math.sin(t * 7 - s - p.k) : (M.sendero === p ? clamp(M.senderoT * 8 - s, 0, 1) : 0);
                if (lit > 0.02) { g.fillStyle(0xfff3bf, 0.6 * lit); g.fillEllipse(x, y, 34, 13); }
            }
        });
        // insectos amistosos: mariquita en el tronco, mariposa y caracol
        if (M.esconde < 0.4) {
            var mx = 110 + Math.sin(t * 0.4) * 22, my = 250 + Math.sin(t * 0.25) * 80;
            o.fillStyle(0xe03131, 1); o.fillCircle(mx, my, 9);
            o.fillStyle(0x212529, 1); o.fillCircle(mx, my - 8, 5); o.fillCircle(mx - 3, my + 1, 2); o.fillCircle(mx + 4, my - 1, 2); o.fillCircle(mx + 1, my + 5, 2);
            o.lineStyle(1.5, 0x212529, 1); o.lineBetween(mx, my - 5, mx, my + 9);
        }
        var bx, by2;
        if (M.mariposa > 0) { bx = A.modelo.x + Math.cos(t * 3) * 110; by2 = A.modelo.y - 30 + Math.sin(t * 3) * 50; }
        else { bx = 640 + Math.sin(t * 0.37) * 400; by2 = 150 + Math.sin(t * 0.74) * 50; }
        var ala = Math.abs(Math.sin(t * 12)) * 14 + 3;
        o.fillStyle(0xb197fc, 0.9); o.fillEllipse(bx - ala / 2 - 2, by2 - 4, ala, 16); o.fillEllipse(bx + ala / 2 + 2, by2 - 4, ala, 16);
        o.fillStyle(0xffa8a8, 0.9); o.fillEllipse(bx - ala / 2, by2 + 6, ala * 0.8, 10); o.fillEllipse(bx + ala / 2, by2 + 6, ala * 0.8, 10);
        o.fillStyle(0x343a40, 1); o.fillRect(bx - 1.5, by2 - 9, 3, 18);
        var cx = 460 + (t * 5) % 360, cy = 494;
        o.fillStyle(0xadb5bd, 1); o.fillEllipse(cx + 4, cy + 7, 42, 10);
        o.fillStyle(0xe8590c, 1); o.fillCircle(cx - 4, cy - 4, 11);
        o.lineStyle(2, 0xfff3bf, 0.8 + Math.sin(t * 3) * 0.2); o.beginPath(); o.arc(cx - 4, cy - 4, 7, 0, 4.6); o.strokePath(); o.beginPath(); o.arc(cx - 4, cy - 4, 3, 0, 4.6); o.strokePath();
        o.lineStyle(2, 0xadb5bd, 1); o.lineBetween(cx + 20, cy + 4, cx + 24, cy - 8); o.lineBetween(cx + 22, cy + 4, cx + 30, cy - 6);
        // placa observada: aro de luz; acertada: dorado; sombra bajo cada placa
        (M.placas || []).forEach(function (p) {
            b.fillStyle(0x000000, 0.25); b.fillEllipse(p.x, p.y + A.hPlaca / 2 + 8, A.wPlaca * 0.9, 18);
            if (p.hecho) { g.lineStyle(6, DORADO, 0.9); g.strokeRoundedRect(p.im.x - A.wPlaca / 2 - 6, p.im.y - A.hPlaca / 2 - 4, A.wPlaca + 12, A.hPlaca + 12, 20); }
            else if (M.obs === p) { g.lineStyle(5, 0xffffff, 0.55 + Math.sin(t * 5) * 0.3); g.strokeRoundedRect(p.im.x - A.wPlaca / 2 - 6, p.im.y - A.hPlaca / 2 - 4, A.wPlaca + 12, A.hPlaca + 12, 20); }
        });
        // haz de luz desde la lupa
        if (M.haz && M.lupaIm) {
            var lu = M.lupaIm, ph = M.haz.pl.im;
            g.fillStyle(0xfff3bf, 0.3 * M.haz.a);
            g.fillPoints([{ x: lu.x - 24, y: lu.y + 20 }, { x: lu.x + 24, y: lu.y + 20 }, { x: ph.x + A.wPlaca / 2, y: ph.y }, { x: ph.x - A.wPlaca / 2, y: ph.y }], true);
        }
        if (M.lupaIm) M.lupaIm.setAngle(Math.sin(t * 0.8) * 10);
    };
    P.celebrarHuellas = function () {
        var self = this, M = this.M, A = L.huellas;
        sonar("fanfarria"); sonar("huellaDorada");
        this.destello(0xfff3bf, 0.45);
        M.cadena = 1; M.mariposa = 3;
        // las huellas doradas del mural se encienden y forman una flor
        var n = M.mural.length;
        M.mural.forEach(function (mk, k) {
            var a = -Math.PI / 2 + k * Math.PI * 2 / Math.max(1, n);
            setTimeout(function () { if (escena && mk.active) { sonar("aparece"); self.tw({ targets: mk, x: 640 + Math.cos(a) * 110, y: 300 + Math.sin(a) * 110, angle: a * 180 / Math.PI + 90, scale: 0.7 / kz("marcaHuella"), duration: 700, ease: "Back.easeOut" }); } }, k * 220);
        });
        var centro = this.cosa(this.img("resplandor", 640, 300, 0.1).setDepth(34).setTint(DORADO).setBlendMode(Phaser.BlendModes.ADD));
        this.tw({ targets: centro, scale: 1.2 / kz("resplandor"), duration: 900, delay: 900 });
        var lluvia = setInterval(function () { if (escena) self.chispas(Math.random() * W, -20, 4, "confeti", [DORADO, 0xffe066, 0xfab005], { vel: 60, g: 90, vida: 5, s: 0.8, confeti: true, ang: Math.PI / 2, abre: 1 }); }, 120);
        this.motaGira();
        return sleep(1500).then(function () {
            return self.anim(1700, function (t) { M.mural.forEach(function (mk, k) { if (mk.active) mk.setAlpha(0.75 + Math.sin(t * Math.PI * 6 + k) * 0.25); }); });
        }).then(function () { clearInterval(lluvia); M.cadena = 0; });
    };

    // ================================================================== ACTIVIDAD 4: la Fábrica de Parejas (arrastrar a la máquina)

    function puntoEn(pts, s) {
        var seg = [], total = 0, i;
        for (i = 1; i < pts.length; i++) { var d = dist(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y); seg.push(d); total += d; }
        var resto = clamp(s, 0, 1) * total;
        for (i = 0; i < seg.length; i++) {
            if (resto <= seg[i] || i === seg.length - 1) { var q = seg[i] ? clamp(resto / seg[i], 0, 1) : 1; return { x: lerp(pts[i].x, pts[i + 1].x, q), y: lerp(pts[i].y, pts[i + 1].y, q) }; }
            resto -= seg[i];
        }
        return pts[pts.length - 1];
    }
    function cercaBoca(x, y) { var bo = L.fabrica.boca; return dist(x, y, bo.x, bo.y) < (Number(S.act.imanPx) || 140) || (x > 770 && x < 975 && Math.abs(y - bo.y) < 100); }
    function botonEn(x, y) {
        for (var k = 0; k < 6; k++) { var bx = 1050 + (k % 3) * 65, by = 300 + Math.floor(k / 3) * 55; if (dist(x, y, bx, by) < 24) return k; }
        return null;
    }
    P.montarFabrica = function () {
        this.M = { cinta: { off: 0, parada: 0, vel: Number(S.act.cintaPxS) || 50 }, giro: 0, velGiro: 0.6, tubos: 0, estante: [], humo: 0, boca: 0, bocaA: 0, escaneo: -1, aguja: 0, no: 0, campana: 0, btn: [0, 0, 0, 0, 0, 0], luces: 0, baile: 0, etq: null };
        this.ponerMota(L.fabrica.mota, 0.4);
    };
    P.ponerFabrica = function (r) {
        var self = this, M = this.M, F = L.fabrica, Pl = F.plataforma, n = r.opciones.length;
        // un brazo coloca el modelo en la plataforma y baja la campana
        var mod = this.crearObj(r.modelo, Pl.x, Pl.y - 240, 0.48); mod.modelo = true;
        M.modelo = mod;
        M.campana = 0;
        // la cinta trae los objetos nuevos por la izquierda
        var paso = (W - 260) / n, xs = [];
        for (var k = 0; k < n; k++) xs.push(150 + paso * (k + 0.5) + (Math.random() - 0.5) * 30);
        var lista = r.opciones.map(function (id, j) { var o = self.crearObj(id, -120 - (n - 1 - j) * 170, F.yCinta - 62, 0.5); o.estado = "entra"; o.k = j; o.xMeta = xs[j]; return o; });
        sonar("brazo"); sonar("cinta");
        M.cinta.parada = 99;
        return Promise.all([
            this.tw({ targets: mod.cont, y: Pl.y, duration: 700, ease: "Bounce.easeOut" }).then(function () { sonar("soltar"); return self.anim(400, function (t) { M.campana = t; }); }),
            Promise.all(lista.map(function (o) { return self.tw({ targets: o.cont, x: o.xMeta, duration: 1300, ease: "Sine.easeOut" }); }))
        ]).then(function () {
            lista.forEach(function (o) { o.estado = "cinta"; o.base = o.cont.x + 80 - M.cinta.off; });
            M.cinta.parada = 0;
        });
    };
    GESTOS.fabrica = {
        bajar: function (x, y, p) {
            var M = this.M, F = L.fabrica;
            if (y > F.yCinta - 150) M.cinta.parada = 1e9;      // la cinta se detiene en cuanto el dedo la toca
            var o = this.objEn(x, y, 90, function (k) { return k.estado === "cinta"; });
            if (!o) { var bt = botonEn(x, y); if (bt != null) { M.btn[bt] = 1; sonar("bip"); } return; }
            p.o = o; o.estado = "mano"; o.cont.setDepth(40).setScale(o.s * 1.12);
            this.motaMira(x);
            sonar("agarrar");
            this.explorar(o);
        },
        mover: function (x, y, p) {
            var o = p.o;
            if (!o) return;
            o.cont.x = x; o.cont.y = y;
            this.M.boca = cercaBoca(x, y) ? 1 : 0;
        },
        subir: function (x, y, p) {
            var M = this.M, o = p.o;
            M.cinta.parada = (Number(S.act.reanudarMs) || 1500) / 1000;
            M.boca = 0;
            if (!o) return;
            o.cont.setDepth(30);
            if (p.mov > 20 && cercaBoca(x, y)) return this.jugadaFabrica(o);
            return this.devolverCinta(o);
        }
    };
    P.devolverCinta = function (o, x) {
        var M = this.M, F = L.fabrica, xx = x != null ? x : clamp(o.cont.x, 110, W - 110);
        sonar("regreso");
        o.estado = "vuelve";
        return this.tw({ targets: o.cont, x: xx, y: F.yCinta - 62, scale: o.s, angle: 0, duration: 500, ease: "Sine.easeInOut" }).then(function () { o.estado = "cinta"; o.base = o.cont.x + 80 - M.cinta.off; });
    };
    /** Soltar en la boca: el imán lo atrae y el escáner baja por el objeto y por el modelo a la vez. */
    P.jugadaFabrica = function (o, demo) {
        var self = this, M = this.M, F = L.fabrica;
        this.ocupado = true;
        o.estado = "maquina";
        M.boca = 1;
        sonar("escaneo");
        return this.tw({ targets: o.cont, x: F.boca.x, y: F.boca.y, scale: 0.46, duration: 320, ease: "Sine.easeOut" }).then(function () {
            return self.anim(Number(S.act.escaneoMs) || 1200, function (t) { M.escaneo = t; M.aguja = Math.sin(t * Math.PI * 5) * 0.45 * (1 - t); });
        }).then(function () {
            M.escaneo = -1; M.boca = 0;
            var ok = demo ? true : o.id === self.reto.pareja;
            if (ok) {
                o.hecho = true;
                var anim = self.aciertoFabrica(o, demo);
                if (!demo) self.jugo(o.id, anim);
                return anim;
            }
            self.jugo(o.id);
            return self.errorFabrica(o);
        });
    };
    P.aciertoFabrica = function (o, demo) {
        var self = this, M = this.M, F = L.fabrica, Pl = F.plataforma, mod = M.modelo, col = acento(o.id);
        sonar("ensamble"); sonar("engranaje");
        M.velGiro = 6; M.tubos = 1; M.luces = 1; M.btn = M.btn.map(function () { return 1; });
        this.destello(0xd3f9d8, 0.35);
        return this.anim(300, function (t) { M.aguja = t; }).then(function () {
            self.chispas(F.boca.x, F.boca.y, 16, "estrellita", [DORADO, 0xffffff, col], { vel: 200, g: 60, vida: 1, s: 0.4, add: true });
            return self.anim(350, function (t) { M.campana = 1 - t; });
        }).then(function () {
            // los dos juntos sobre la plataforma; un brazo les pone la etiqueta dorada de pareja
            var x0 = o.cont.x, y0 = o.cont.y;
            return Promise.all([
                self.tw({ targets: mod.cont, x: Pl.x - 44, scale: 0.42, duration: 400 }),
                self.anim(800, function (t) { o.cont.x = lerp(x0, Pl.x + 44, t); o.cont.y = lerp(y0, Pl.y, t) - Math.sin(t * Math.PI) * 170; o.cont.setScale(lerp(0.46, 0.42, t)); })
            ]);
        }).then(function () {
            M.etq = { x: Pl.x, y: Pl.y - 56 };
            sonar("soltar");
            self.chispas(Pl.x, Pl.y - 56, 12, "estrellita", [DORADO, 0xffffff], { vel: 140, g: 60, vida: 0.8, s: 0.35, add: true });
            return sleep(600);
        }).then(function () {
            M.etq = null;
            sonar("tubo");
            var k = M.estante.length, dst = F.estante[k % 4];
            var ruta = [{ x: Pl.x, y: Pl.y - 30 }].concat(F.tubo, [{ x: dst.x, y: dst.y }]);
            M.estante.push([mod, o]);
            mod.estante = true; o.estante = true;
            mod.cont.setDepth(33); o.cont.setDepth(33);
            return self.anim(1900, function (t) {
                var p = puntoEn(ruta, t), q = puntoEn(ruta, Math.max(0, t - 0.04)), s = lerp(0.42, 0.26, t);
                mod.cont.setPosition(q.x, q.y).setScale(s); o.cont.setPosition(p.x, p.y).setScale(s);
                if (Math.random() < 0.5) self.chispas(p.x, p.y, 1, "estrellita", [DORADO, 0xffffff], { vel: 40, g: 0, vida: 0.5, s: 0.3, add: true });
            }, "Sine.easeInOut").then(function () {
                mod.cont.setPosition(dst.x - 28, dst.y); o.cont.setPosition(dst.x + 28, dst.y);
                self.chispas(dst.x, dst.y, 14, "estrellita", [DORADO, col, 0xffffff], { vel: 140, g: 60, vida: 0.9, s: 0.35, add: true });
            });
        }).then(function () {
            M.velGiro = 0.6; M.tubos = 0; M.aguja = 0; M.luces = 0;
            self.motaSalta(2);
            var dst = F.estante[(M.estante.length - 1) % 4];
            return demo ? sleep(300) : self.insignia(dst.x, dst.y - 70);
        });
    };
    /** Rechazo suave: la máquina se balancea diciendo «no», la aguja vuelve al centro y el objeto regresa a la cinta. */
    P.errorFabrica = function (o) {
        var self = this, M = this.M;
        sonar("desacuerdo");
        this.motaDuda();
        this.chispas(650, 200, 10, "pelusa", [0xffc9c9, 0xd0bfff, 0xa5d8ff, 0xb2f2bb], { vel: 60, g: -50, vida: 1.6, s: 0.8, ang: -Math.PI / 2, abre: 1 });
        var a0 = M.aguja;
        return Promise.all([
            this.anim(900, function (t) { M.no = Math.sin(t * Math.PI); M.aguja = a0 * (1 - t); }),
            this.errorAnim(o)
        ]).then(function () { M.no = 0; return self.devolverCinta(o, self.huecoCinta()); })
          .then(function () { self.ocupado = false; });
    };
    /** Un lugar visible y libre de la cinta para devolver un objeto. */
    P.huecoCinta = function () {
        var xs = this.objs.filter(function (o) { return o.vivo && o.estado === "cinta"; }).map(function (o) { return o.cont.x; });
        for (var x = 160; x < 1120; x += 40) if (xs.every(function (q) { return Math.abs(q - x) > 170; })) return x;
        return 640;
    };
    P.salidaFabrica = function () {
        var self = this, M = this.M;
        sonar("cinta");
        var quedan = this.objs.filter(function (o) { return o.vivo && !o.estante && !o.hecho && !o.modelo; });
        quedan.forEach(function (o) { o.estado = "sale"; });
        M.cinta.parada = 99;
        return Promise.all(quedan.map(function (o) { return self.tw({ targets: o.cont, x: o.cont.x + W, duration: 900, ease: "Sine.easeIn" }); }))
            .then(function () { quedan.forEach(function (o) { self.quitarObj(o); }); M.cinta.parada = 0; });
    };
    P.dibujarFabrica = function (dt) {
        var M = this.M, F = L.fabrica, Pl = F.plataforma, g = this.gFx, b = this.gBase, o = this.gObj, t = this.t, self = this, k, x;
        g.clear(); b.clear(); o.clear();
        // cinta: avanza en bucle salvo mientras el niño la toca (y un rato después)
        var ci = M.cinta;
        if (ci.parada > 0) ci.parada -= dt; else ci.off += ci.vel * dt;
        this.objs.forEach(function (ob) {
            if (!ob.vivo || ob.estado !== "cinta") return;
            ob.cont.x = ((ob.base + ci.off) % (W + 160) + W + 160) % (W + 160) - 80;
            ob.cont.y = F.yCinta - 62 + Math.sin(t * 8 + (ob.k || 0)) * 1;
        });
        var yc = F.yCinta;
        b.fillStyle(0x343a40, 1); b.fillRoundedRect(-10, yc + 30, W + 20, 24, 12);
        b.fillStyle(0x495057, 1); b.fillRect(0, yc + 34, W, 6);
        for (x = -(ci.off % 40); x < W; x += 40) { b.fillStyle(0x212529, 1); b.fillRect(x, yc + 30, 4, 24); }
        for (x = 20; x < W; x += 80) { b.fillStyle(0x868e96, 1); b.fillCircle(x, yc + 42, 9); b.lineStyle(2, 0x212529, 1); b.lineBetween(x, yc + 42, x + Math.cos(-ci.off / 9) * 8, yc + 42 + Math.sin(-ci.off / 9) * 8); }
        // engranajes de colores en la pared
        M.giro += M.velGiro * dt;
        [[840, 120, 44, 1, 12, 0xffa94d], [915, 168, 28, -1, 8, 0x74c0fc], [1240, 190, 38, 1, 10, 0x8ce99a], [575, 140, 30, -1, 9, 0xf783ac]].forEach(function (e) {
            var a0 = M.giro * e[3] * (60 / e[2]), pts = [];
            for (var i = 0; i < e[4] * 2; i++) { var a = a0 + i * Math.PI / e[4], rr = i % 2 ? e[2] * 0.8 : e[2]; pts.push({ x: e[0] + Math.cos(a) * rr, y: e[1] + Math.sin(a) * rr }); }
            b.fillStyle(e[5], 1); b.fillPoints(pts, true); b.lineStyle(3, 0x495057, 1); b.strokePoints(pts, true);
            b.fillStyle(0x495057, 1); b.fillCircle(e[0], e[1], e[2] * 0.3);
        });
        // guirnalda industrial de luces
        for (k = 0; k < 22; k++) { var lx = 300 + k * 44, on = M.luces ? 0.5 + 0.5 * Math.sin(t * 10 - k * 0.6) : 0.35 + Math.sin(t * 2 + k) * 0.15; g.fillStyle([0xffd43b, 0xff8787, 0x74c0fc, 0x8ce99a][k % 4], clamp(on, 0.1, 1)); g.fillCircle(lx, 26 + Math.sin(k * 0.9) * 5, 5); }
        // partículas que viajan por los tubos
        for (k = 0; k < 10; k++) { var pp = puntoEn(F.tubo, (t * (0.12 + M.tubos * 0.4) + k / 10) % 1); g.fillStyle([0xffd43b, 0xf783ac, 0x74c0fc, 0x8ce99a][k % 4], 0.45 + M.tubos * 0.45); g.fillCircle(pp.x, pp.y, 4 + M.tubos * 2); }
        // la Máquina de Parejas (se balancea diciendo «no» si algo no encaja)
        var mq = F.maquina, dx = M.no ? Math.sin(t * 16) * 12 * M.no : 0, mx = mq.x + dx, my = mq.y;
        M.bocaA = lerp(M.bocaA, M.boca ? 1 : 0, 0.15);
        [-75, 0, 75].forEach(function (wx) {
            b.fillStyle(0x343a40, 1); b.fillCircle(mx + wx, my + 140, 22);
            b.lineStyle(3, 0xadb5bd, 1); for (var s = 0; s < 3; s++) { var a = M.giro * 2 + s * 2.1; b.lineBetween(mx + wx, my + 140, mx + wx + Math.cos(a) * 18, my + 140 + Math.sin(a) * 18); }
        });
        // brazos mecánicos amigables con pinza y ojitos
        var mira = this.mirar || { x: 640, y: 600 };
        [[-1, mx - 95], [1, mx + 95]].forEach(function (br) {
            var sx = br[1], sy = my - 85, ex = sx + br[0] * 40 + Math.sin(t * 1.3 + br[0]) * 10, ey = sy - 60 + Math.cos(t * 1.1) * 6;
            b.lineStyle(14, 0xadb5bd, 1); b.lineBetween(sx, sy, ex, ey); b.lineStyle(10, 0x868e96, 1); b.lineBetween(ex, ey, ex + br[0] * 30, ey - 26);
            var cx2 = ex + br[0] * 30, cy2 = ey - 26;
            b.lineStyle(6, 0x495057, 1); b.lineBetween(cx2, cy2, cx2 + br[0] * 12 - 8, cy2 - 18); b.lineBetween(cx2, cy2, cx2 + br[0] * 12 + 8, cy2 - 18);
            var ang = Math.atan2(mira.y - ey, mira.x - ex);
            [-7, 7].forEach(function (oj) { b.fillStyle(0xffffff, 1); b.fillCircle(ex + oj, ey - 4, 7); b.fillStyle(0x212529, 1); b.fillCircle(ex + oj + Math.cos(ang) * 3, ey - 4 + Math.sin(ang) * 3, 3.5); });
        });
        b.fillStyle(0x3b2a7a, 1); b.fillCircle(mx + 4, my + 6, 130);
        b.fillStyle(0x7048e8, 1); b.fillCircle(mx, my, 128);
        b.fillStyle(0x845ef7, 1); b.fillCircle(mx - 16, my - 14, 104);
        b.lineStyle(6, 0x3b2a7a, 1); b.strokeCircle(mx, my, 128);
        for (k = 0; k < 14; k++) { var ra = k * Math.PI * 2 / 14; b.fillStyle(0xfcc419, 1); b.fillCircle(mx + Math.cos(ra) * 116, my + Math.sin(ra) * 116, 5); }
        // boca de entrada con forma de embudo
        var ab = M.bocaA * 14;
        b.fillStyle(0xfcc419, 1); b.fillPoints([{ x: mx + 110, y: my - 40 }, { x: mx + 318, y: my - 102 - ab }, { x: mx + 318, y: my + 102 + ab }, { x: mx + 110, y: my + 40 }], true);
        b.lineStyle(4, 0xa66a00, 1); b.strokePoints([{ x: mx + 110, y: my - 40 }, { x: mx + 318, y: my - 102 - ab }, { x: mx + 318, y: my + 102 + ab }, { x: mx + 110, y: my + 40 }], true);
        b.fillStyle(0x2b1d5e, 1); b.fillEllipse(mx + 314, my, 40 + ab, 196 + ab * 2);
        // indicador de aguja (azul, amarillo, verde; sin zona roja)
        var gx = mx - 6, gy = my + 18;
        b.fillStyle(0xf8f9fa, 1); b.fillCircle(gx, gy, 58);
        [[0x74c0fc, 1, 1.333], [0xffe066, 1.333, 1.667], [0x69db7c, 1.667, 2]].forEach(function (z) { b.lineStyle(12, z[0], 1); b.beginPath(); b.arc(gx, gy, 44, Math.PI * z[1], Math.PI * z[2]); b.strokePath(); });
        var an = Math.PI * 1.5 + clamp(M.aguja + Math.sin(t * 1.7) * 0.03, -1, 1) * Math.PI * 0.42;
        b.lineStyle(5, 0x343a40, 1); b.lineBetween(gx, gy, gx + Math.cos(an) * 40, gy + Math.sin(an) * 40);
        b.fillStyle(0x343a40, 1); b.fillCircle(gx, gy, 7);
        // escáner (arco de luz) sobre la boca: se enciende al acercar algo y barre al escanear
        if (M.bocaA > 0.05 || M.escaneo >= 0) {
            g.lineStyle(8, 0x99e9f2, (0.35 + 0.35 * Math.sin(t * 10)) * Math.max(M.bocaA, M.escaneo >= 0 ? 1 : 0));
            g.beginPath(); g.arc(F.boca.x + dx, F.boca.y, 122, Math.PI * 1.15, Math.PI * 1.85); g.strokePath();
        }
        if (M.escaneo >= 0) {
            var ys = F.boca.y - 64 + M.escaneo * 128, ym = Pl.y - 54 + M.escaneo * 108;
            g.lineStyle(5, 0x99e9f2, 0.9); g.lineBetween(F.boca.x - 64, ys, F.boca.x + 64, ys); g.lineBetween(Pl.x - 58, ym, Pl.x + 58, ym);
            g.fillStyle(0x99e9f2, 0.15); g.fillRect(F.boca.x - 64, ys - 18, 128, 18); g.fillRect(Pl.x - 58, ym - 18, 116, 18);
        }
        // plataforma del modelo y campana de cristal
        b.fillStyle(0x495057, 1); b.fillRect(Pl.x - 10, Pl.y + 50, 20, 70);
        b.fillStyle(0x868e96, 1); b.fillEllipse(Pl.x, Pl.y + 46, 160, 36);
        b.fillStyle(0xced4da, 1); b.fillEllipse(Pl.x, Pl.y + 40, 156, 30);
        if (M.campana > 0.01) {
            var cy = Pl.y - (1 - M.campana) * 170;
            g.fillStyle(0xe7f5ff, 0.16); g.beginPath(); g.arc(Pl.x, cy + 36, 74, Math.PI, 0); g.closePath(); g.fillPath();
            g.lineStyle(3, 0xffffff, 0.65); g.beginPath(); g.arc(Pl.x, cy + 36, 74, Math.PI, 0); g.strokePath();
            g.lineStyle(5, 0xffffff, 0.4); g.beginPath(); g.arc(Pl.x, cy + 36, 60, Math.PI * 1.15, Math.PI * 1.4); g.strokePath();
            g.fillStyle(0xfcc419, 1); g.fillCircle(Pl.x, cy - 40, 8);
        }
        // etiqueta dorada de pareja
        if (M.etq) {
            var e = M.etq, pts2 = [];
            for (var i = 0; i < 10; i++) { var a2 = -Math.PI / 2 + i * Math.PI / 5, r2 = i % 2 ? 9 : 20; pts2.push({ x: e.x + Math.cos(a2) * r2, y: e.y + Math.sin(a2) * r2 }); }
            g.fillStyle(DORADO, 1); g.fillPoints(pts2, true); g.lineStyle(2, 0xa66a00, 1); g.strokePoints(pts2, true);
        }
        // paneles de colores que reaccionan al toque
        for (k = 0; k < 6; k++) {
            var bx = 1050 + (k % 3) * 65, by = 300 + Math.floor(k / 3) * 55;
            M.btn[k] = Math.max(0, M.btn[k] - dt * 1.4);
            var lit = Math.max(M.btn[k], M.luces ? 0.5 + 0.5 * Math.sin(t * 8 + k) : 0);
            b.fillStyle([0xff6b6b, 0xffd43b, 0x69db7c, 0x4dabf7, 0xb197fc, 0xf783ac][k], 0.35 + 0.65 * lit); b.fillCircle(bx, by, 18);
            b.lineStyle(3, 0x212529, 1); b.strokeCircle(bx, by, 18);
            if (lit > 0.1) { g.fillStyle(0xffffff, 0.25 * lit); g.fillCircle(bx, by, 26); }
        }
        if (Math.random() < 0.01) M.btn[Math.floor(Math.random() * 6)] = 0.6;
        // humo de colores de la máquina
        if (M.humo > 0) M.humo -= dt * 0.5;
        if (Math.random() < 0.03 + (M.tubos ? 0.15 : 0)) this.chispas(mx + (Math.random() - 0.5) * 40, my - 130, 1, "pelusa", [0xffc9c9, 0xd0bfff, 0xa5d8ff, 0xb2f2bb], { vel: 30, g: -40, vida: 2, s: 0.8, ang: -Math.PI / 2, abre: 0.6 });
        // las parejas del estante se mecen
        (M.estante || []).forEach(function (par, n) { par.forEach(function (ob) { if (ob.vivo) ob.cont.angle = Math.sin(t * 2 + n) * (M.baile ? 14 : 3); }); });
    };
    P.celebrarFabrica = function () {
        var self = this, M = this.M;
        sonar("fanfarria"); sonar("motor");
        M.velGiro = 8; M.tubos = 1; M.baile = 1; M.luces = 1; M.cinta.vel = 260; M.cinta.parada = 0;
        this.destello(0xd3f9d8, 0.5);
        var claves = ["grano", "pelusa", "burbuja", "confeti"], n = 0;
        var lluvia = setInterval(function () { if (escena) self.chispas(Math.random() * W, -20, 5, claves[n++ % 4], CONFETI, { vel: 80, g: 160, vida: 4, s: 0.8, confeti: true, ang: Math.PI / 2, abre: 1 }); }, 100);
        (M.estante || []).forEach(function (par, k) { par.forEach(function (ob) { if (ob.vivo) self.tw({ targets: ob.cont, y: ob.cont.y - 22, duration: 260, yoyo: true, repeat: 4, delay: k * 120 }); }); });
        this.motaGira();
        return sleep(3200).then(function () { clearInterval(lluvia); M.velGiro = 0.6; M.tubos = 0; M.baile = 0; M.luces = 0; M.cinta.vel = Number(S.act.cintaPxS) || 50; });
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
        S.ctxAct = { objsUsados: [], posAnterior: -1, posCuentas: {} };
        // al empezar la partida se reparte el grupo de contraste del reto 4 de cada actividad (salen los tres)
        if (a === 0 || !S.contraste) { S.contraste = R.repartirContraste(S.cfg, Math.random); S.partida.modelos = []; S.conjuntoAnterior = null; }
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
            self.hover = null;
            var c = S.ctxAct, clave = "pednia-pareja-" + act.id + "-" + i, anterior = null;
            try { anterior = global.sessionStorage.getItem(clave); } catch (e) { /* sin almacenamiento */ }
            var r = R.sortearReto(act, i, S.fichas, S.grupos, Math.random, {
                objsUsados: c.objsUsados, modelosPartida: S.partida.modelos, posAnterior: c.posAnterior, posCuentas: c.posCuentas,
                primeraVez: S.primeraVez && act.mecanica === "portal" && i === 0, firmaAnterior: anterior,
                contraste: S.contraste[S.a] || "suave", conjuntoAnterior: S.conjuntoAnterior
            });
            if (r.respaldo) console.warn("[Pareja] reto de respaldo en " + act.id + " " + (i + 1), r.avisos);
            try { global.sessionStorage.setItem(clave, r.firma); } catch (e) { /* nada */ }
            if (act.mecanica === "portal" && i === 0) S.primeraVez = false;
            S.conjuntoAnterior = R.conjunto(r);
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
        else if (mec === "baul") pts = que === "opciones" ? (this.M.cajones || []).map(function (c) { return c; }) : [L.baul.burbuja];
        else if (mec === "huellas") pts = que === "opciones" ? (this.M.placas || []).map(function (p) { return { x: p.x, y: p.y }; }) : [L.huellas.modelo];
        else pts = que === "opciones" ? this.objs.filter(function (o) { return o.vivo && o.estado === "cinta"; }).map(function (o) { return { x: o.cont.x, y: o.cont.y }; }) : [L.fabrica.plataforma, L.fabrica.boca];
        pts.forEach(function (p, i) { setTimeout(function () { if (escena) { self.onda(p.x, p.y, 0xffe066, 1.6); sonar("chispa"); } }, i * 240); });
        return sleep(380 + pts.length * 240);
    };

    P.ayudaVisual = function () {
        var self = this, M = this.M, mec = this.mec;
        if (mec === "portal") { this.onda(L.portal.centro.x, L.portal.centro.y, 0xffe066, 2.4); this.objs.forEach(function (o, i) { if (o.flota && !o.hecho) setTimeout(function () { if (escena && o.vivo) self.tw({ targets: o.cont, y: o.y0 - 16, duration: 180, yoyo: true }); }, i * 120); }); }
        else if (mec === "baul") (M.cajones || []).forEach(function (c, i) { setTimeout(function () { if (escena) self.onda(c.x, c.y, 0xffe066, 1.3); }, i * 200); });
        else if (mec === "huellas") (M.placas || []).forEach(function (p, i) { if (!p.hecho) setTimeout(function () { if (escena) self.onda(p.im.x, p.im.y, 0xffe066, 1.4); }, i * 200); });
        else if (mec === "fabrica") { this.onda(L.fabrica.boca.x, L.fabrica.boca.y, 0xffe066, 1.8); this.objs.forEach(function (o, i) { if (o.vivo && o.estado === "cinta") setTimeout(function () { if (escena && o.vivo) self.onda(o.cont.x, o.cont.y, 0xffe066, 1.2); }, 300 + i * 200); }); }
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
                if (alPaso) alPaso(x, y);
                return sleep(50);
            });
        })(i);
        return paso;
    };
    P.tocarDemo = function (mano, x, y) { var self = this; mano(x, y, "presiona"); sonar("agarrar"); return sleep(300).then(function () { mano(x, y + 30, "viaja"); return sleep(250); }); };
    P.demo = function (mano) {
        var self = this, mec = this.mec, d = (S.cfg.demo || {}), idM = d.modelo || "lija", idP = d.pareja || "retazoLija";
        var ops = (d.opciones && d.opciones.length ? d.opciones : [idP]).slice();
        var otros = ops.filter(function (id) { return id !== idP; });
        this.demoCancel = false;
        var limpiar = function () { self.objs.filter(function (o) { return o.demo; }).forEach(function (o) { self.quitarObj(o); }); };
        var hecho = function () { return sleep(500).then(limpiar, limpiar); };
        if (mec === "portal") {
            // la lija en el marco; tres opciones de práctica; la mano toca el retazo y se hace la asociación completa
            var m = L.portal, mod = this.crearObj(idM, m.modelo.x, m.modelo.y, 0.6); mod.demo = true; mod.modelo = true;
            this.M.modelo = mod;
            var lista = ops.map(function (id, k) { var o = self.crearObj(id, m.ops[3][k].x, m.ops[3][k].y, 0.48); o.demo = true; o.flota = true; o.k = k; return o; });
            var o = lista.filter(function (k) { return k.id === idP; })[0] || lista[0];
            return this.entranObjs([mod].concat(lista)).then(function () { mano(o.cont.x, o.cont.y, "aparece"); return sleep(900); })
                .then(function () { if (!self.demoCancel) return self.tocarDemo(mano, o.cont.x, o.cont.y); })
                .then(function () { if (self.demoCancel) return; emitir("demoAcierto"); return self.jugadaPortal(o, true); })
                .then(function () { var f = self.M.fus; self.M.fus = null; self.M.modelo = null; self.ocupado = false; if (f) return self.tw({ targets: [f.im, f.halo], alpha: 0, scale: 0.01, duration: 500 }); })
                .then(hecho, hecho);
        }
        if (mec === "baul") {
            // Zeus sopla la burbuja con la lija; se abre un cajón (plumero), otro (retazo) y el retazo va al pedestal
            var B = L.baul, mb = this.crearObj(idM, B.burbuja.x, B.burbuja.y, 0.36); mb.demo = true; mb.modelo = true; mb.gira = true; mb.som.setVisible(false);
            this.M.modelo = mb;
            this.M.cajones = [otros[otros.length - 1] || idP, idP].map(function (id, k) { return { id: id, x: 640 + (k - 0.5) * 170, y: B.yCajon, abre: 0, o: null, visto: false, brilla: 1, k: k, cerr: CERRADURAS[k * 2], asoma: 0 }; });
            var c1 = this.M.cajones[0], c2 = this.M.cajones[1];
            var fin = function () { self.olvidarCajones(); self.M.cajones = []; self.M.lazo = null; self.M.burbuja.on = 0; self.M.modelo = null; self.ocupado = false; return hecho(); };
            return Promise.all([this.entranObjs([mb]), this.anim(500, function (t) { self.M.burbuja.on = t; })])
                .then(function () { mano(c1.x, c1.y, "aparece"); return sleep(500); })
                .then(function () { if (!self.demoCancel) return self.tocarDemo(mano, c1.x, c1.y); })
                .then(function () { if (!self.demoCancel) return self.abrirCajon(c1, true); })
                .then(function () { if (self.demoCancel) return; return self.manoA(mano, c1.x, c1.y + 30, c2.x, c2.y, 500).then(function () { return self.tocarDemo(mano, c2.x, c2.y); }).then(function () { return self.abrirCajon(c2, true); }); })
                .then(function (ob) {
                    if (!ob || self.demoCancel) return;
                    return self.manoA(mano, c2.x, c2.y + 30, ob.cont.x, ob.cont.y, 500).then(function () { return self.tocarDemo(mano, ob.cont.x, ob.cont.y); })
                        .then(function () { emitir("demoAcierto"); return self.jugadaBaul(ob, true); });
                })
                .then(function () { return sleep(600); })
                .then(fin, fin);
        }
        if (mec === "huellas") {
            // la mano toca la placa del globo (brillo), luego la del retazo (granitos), la toca otra vez y la lija se proyecta
            var A = L.huellas, mh = this.crearObj(idM, A.modelo.x, A.modelo.y, 0.5); mh.demo = true; mh.modelo = true;
            this.M.modelo = mh;
            this.M.lupaIm.setPosition(A.modelo.x, A.modelo.y - 95);
            this.M.placas = [otros[0] || idP, idP].map(function (id, k) {
                var x = 640 + (k - 0.5) * 320, key = self.texHuella(id, 40 + k, A.wPlaca, A.hPlaca, 1);
                return { id: id, im: self.cosa(self.add.image(x, A.yPlaca, key).setDepth(30)), x: x, y: A.yPlaca, ang: 0, k: k, hecho: false };
            });
            var p1 = this.M.placas[0], p2 = this.M.placas[1];
            var finH = function () { return self.salidaHuellas(true).then(function () { self.M.modelo = null; self.ocupado = false; }); };
            return this.entranObjs([mh]).then(function () { mano(p1.x, p1.y, "aparece"); return sleep(500); })
                .then(function () { if (!self.demoCancel) return self.tocarDemo(mano, p1.x, p1.y).then(function () { return self.observar(p1); }); })
                .then(function () { if (!self.demoCancel) return self.manoA(mano, p1.x, p1.y, p2.x, p2.y, 500).then(function () { return self.tocarDemo(mano, p2.x, p2.y); }).then(function () { return self.observar(p2); }); })
                .then(function () { if (!self.demoCancel) return self.tocarDemo(mano, p2.x, p2.y - 18).then(function () { emitir("demoAcierto"); return self.jugadaHuella(p2, true); }); })
                .then(finH, finH)
                .then(hecho, hecho);
        }
        if (mec === "fabrica") {
            // la cinta trae globo, plumero y retazo; la mano arrastra el retazo a la boca, escaneo y pareja por el tubo
            var F = L.fabrica, Pl = F.plataforma, mf = this.crearObj(idM, Pl.x, Pl.y, 0.48); mf.demo = true; mf.modelo = true;
            this.M.modelo = mf; this.M.campana = 1;
            var cinta = ops.map(function (id, k) { var ob = self.crearObj(id, 300 + k * 300, F.yCinta - 62, 0.5); ob.demo = true; ob.estado = "cinta"; ob.k = k; ob.base = ob.cont.x + 80 - self.M.cinta.off; return ob; });
            var od = cinta.filter(function (k) { return k.id === idP; })[0] || cinta[0];
            var finF = function () {
                (self.M.estante || []).forEach(function (par) { par.forEach(function (ob) { self.quitarObj(ob); }); });
                self.M.estante = []; self.M.modelo = null; self.M.campana = 0; self.M.boca = 0; self.M.cinta.parada = 0; self.ocupado = false;
                return hecho();
            };
            this.M.cinta.parada = 0;
            return sleep(1000).then(function () { self.M.cinta.parada = 99; mano(od.cont.x, od.cont.y, "aparece"); return sleep(500); })
                .then(function () { if (self.demoCancel) return; mano(od.cont.x, od.cont.y, "presiona"); sonar("agarrar"); od.estado = "mano"; od.cont.setDepth(40); return self.explorar(od); })
                .then(function () { if (self.demoCancel) return; self.M.boca = 1; return self.manoA(mano, od.cont.x, od.cont.y, F.boca.x, F.boca.y, 1300, "presiona", function (x, y) { od.cont.x = x; od.cont.y = y; }); })
                .then(function () { if (self.demoCancel) return; mano(F.boca.x + 80, F.boca.y + 140, "viaja"); emitir("demoAcierto"); return self.jugadaFabrica(od, true); })
                .then(finF, finF);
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
        // en el centro, la lija con su banderín y Rasqui
        var lija = this.cosa(this.img(this.textures.exists("obj-lija") ? "obj-lija" : "punto", W / 2 - 34, 372, 0.3).setDepth(85).setAlpha(0));
        var rasqui = this.cosa(this.img("mota", W / 2 + 40, 400, 0.42).setOrigin(0.5, 0.9).setDepth(85).setAlpha(0));
        this.tw({ targets: [lija, rasqui], alpha: 1, duration: 600, delay: 400 });
        var med = this.cosa(this.img("medalla", W / 2, -200, 0.9).setDepth(86));
        var nom = this.cosa(this.texto(W / 2, -200, t.medalla || "", 26, "#fff3bf", "#5c3a00").setDepth(87));
        var lluvia = setInterval(function () { if (escena) self.chispas(Math.random() * W, -20, 5, "confeti", CONFETI, { vel: 80, g: 160, vida: 4.5, s: 0.9, confeti: true, ang: Math.PI / 2, abre: 1, depth: 88 }); }, 120);
        return this.anim(4200, function (p) {
            // baile coordinado de las parejas: saltitos alternados
            bailarines.forEach(function (b) { b.im.y = b.y0 - Math.abs(Math.sin(p * Math.PI * 8 + b.f + b.j * Math.PI / 2)) * 18; b.im.angle = Math.sin(p * Math.PI * 8 + b.f) * 8; });
            lija.angle = Math.sin(p * Math.PI * 10) * 12; rasqui.y = 400 - Math.abs(Math.sin(p * Math.PI * 9)) * 22;
        }, "Linear").then(function () {
            sonar("medalla");
            return Promise.all([
                self.tw({ targets: med, y: 340, duration: 900, ease: "Back.easeOut" }),
                self.tw({ targets: nom, y: 470, duration: 900, ease: "Back.easeOut" }),
                self.tw({ targets: g, alpha: 0.35, duration: 600 }),
                self.tw({ targets: [lija, rasqui], alpha: 0, duration: 500 })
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
                if (e.mec === "portal") { var o = e.objs.filter(function (k) { return k.id === id && !k.modelo; })[0]; if (!o) return; await P2.tocar(o.cont.x, o.cont.y); }
                if (e.mec === "baul") { var c = M.cajones.filter(function (k) { return k.id === id; })[0]; if (!c) return; if (!(c.o && c.o.listo)) { await P2.tocar(c.x, c.y); for (var i = 0; i < 40 && !(c.o && c.o.listo); i++) await sleep(100); } await P2.tocar(c.o.cont.x, c.o.cont.y); }
                if (e.mec === "huellas") { var pl = M.placas.filter(function (k) { return k.id === id; })[0]; if (!pl) return; await P2.tocar(pl.x, pl.y); for (var j = 0; j < 40 && !M.obsListo; j++) await sleep(100); await P2.tocar(pl.im.x, pl.im.y); }
                if (e.mec === "fabrica") {
                    var ob = e.objs.filter(function (k) { return k.id === id && k.estado === "cinta"; })[0]; if (!ob) return;
                    var bo = L.fabrica.boca, x0 = ob.cont.x, y0 = ob.cont.y;
                    e.bajar(x0, y0, 91, false);
                    for (var s = 1; s <= 8; s++) { e.mover(lerp(x0, bo.x, s / 8), lerp(y0, bo.y, s / 8), 91); await sleep(30); }
                    await e.subir(bo.x, bo.y, 91);
                }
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
