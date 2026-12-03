/**
 * EscenaEstacion — «La Estación de Clasificación de Materiales», Tolva Áspera (Phaser 4, mundo fijo de 1280 × 720).
 * Motor copiado de «¡Clasificación en el Módulo Suave!» y adaptado: el cojín de aire es aquí la TOLVA ÁSPERA.
 *
 *   arriba:  la CINTA MECÁNICA DE SELECCIÓN (banda que se mueve, compartimentos iluminados, etiquetas M-01…) y la
 *            LUPA TECNOLÓGICA en su base, al extremo izquierdo de la cinta.
 *   centro:  el BRAZO ROBÓTICO: carro en el riel del techo, tubo telescópico y PINZA ELECTROMAGNÉTICA. Acompaña al
 *            dedo (nunca lo frena): se acerca al objeto, enciende el imán y vibra según la textura.
 *   abajo:   la TOLVA ÁSPERA (boca con relieves abrasivos, dos rodillos de fricción, luces, medidor de fricción y
 *            tres zócalos de progreso), engranajes que giran con los rodillos y, apagados a los lados, los módulos
 *            Suave, Liso y Rugoso de la estación.
 *
 * Cuatro mecánicas (config.retos[].mecanica):
 *   arrastrar  explorar tocando (lupa + reacción de la textura) y arrastrar lo áspero a la tolva (nivel 1, el enunciado).
 *   prensa     el brazo deja cada material en la prensa; se aprieta con el dedo quieto: lo áspero raspa y saca chispas,
 *              lo suave se hunde; después se arrastra a la tolva o a la bandeja de revisión.
 *   cinta      la cinta corre; se toca lo áspero cuando pasa y el brazo lo lleva a la tolva; lo suave sigue su camino.
 *   capsulas   cápsulas cerradas: se arrastra la lupa encima para ver la superficie y se lleva la cápsula a la tolva.
 *
 * Acierto: la tolva se ilumina, el material baja entre los rodillos, se «tritura» en granitos (simbólico: no se rompe
 * nada), destellos verdes, chispitas y «¡Croc-clack!». Rechazo: entra a medias, la tolva se sacude un poquito, luz
 * roja y el material sale deslizándose y vuelve a la cinta. Nada se pierde.
 *
 * No decide (ReglasCestas) ni habla (script.js): dibuja, lee el dedo y avisa con eventos
 * (toca, correcto, incorrecto, vuelve, ayuda y los propios de cada mecánica).
 */
(function (global) {
    "use strict";

    var R = global.ReglasCestas;
    var G = global.GraficosCestas;
    var Phaser = global.Phaser;
    var W = 1280, H = 720;
    var FUENTE = "Fredoka, 'Arial Rounded MT Bold', Arial, sans-serif";
    var TAM = 112; // lado del dibujo de un objeto en la cinta

    /** Cómo responde cada textura: deformación al tocarla, sonido, partículas y vibración de la pinza. */
    var REAC = {
        algodon: { golpe: "aplasta", sonido: "algodon", parti: "motas", vib: "suave" },
        esponja: { golpe: "esponja", sonido: "esponja", parti: "burbujas", vib: "suave" },
        peluche: { golpe: "pelitos", sonido: "peluche", parti: "destellos", vib: "suave" },
        seda: { golpe: "onda", sonido: "seda", parti: "brillos", vib: "suave" },
        tela: { golpe: "onda", sonido: "tela", parti: "motas", vib: "suave" },
        pluma: { golpe: "onda", sonido: "pluma", parti: "motas", vib: "suave" },
        carton: { golpe: "toc", sonido: "carton", parti: "polvo", vib: "suave" },
        lija: { golpe: "raspa", sonido: "lija", parti: "granos", vib: "raspa" },
        corteza: { golpe: "grieta", sonido: "corteza", parti: "astillas", vib: "golpe" },
        piedra: { golpe: "roca", sonido: "piedra", parti: "relieve", vib: "golpe" }
    };
    var COLOR_IMAN = { suave: 0x74c0fc, raspa: 0xff922b, golpe: 0xffd43b };
    var CONFETI = [0xff6b6b, 0xffd43b, 0x69db7c, 0x4dabf7, 0xb197fc, 0xf783ac, 0x3bc9db];

    var L = {
        rail: { y: 38, x0: 30, x1: 1250 },
        cinta: { x0: 96, x1: 1184, y0: 92, y1: 212 },
        banda: { x: 640, y: 148, w: 1040, h: 84 },
        yObj: 142,
        dock: { x: 60, y: 150 },
        reposo: { x: 1210, y: 262 },
        // Tolva Áspera: la imagen se apoya con su borde superior en y (boca); los rodillos van en la garganta
        tolva: { x: 640, y: 448, w: 500 },
        boca: { x: 640, y: 470, rx: 270, ry: 135 },
        bocaVis: { x: 640, y: 474, rx: 222, ry: 30 },
        garganta: { y: 556 },
        rodillos: [{ x: 598, y: 568, r: 40 }, { x: 682, y: 568, r: 40 }],
        engranajes: [{ x: 388, y: 540, r: 46, d: 12 }, { x: 352, y: 470, r: 28, d: 8 }, { x: 892, y: 540, r: 46, d: 12 }, { x: 928, y: 470, r: 28, d: 8 }],
        yZocalo: 680, yLed: 650, sepZocalo: 84,
        medidor: { x: 806, y: 686 },
        luces: { x: 470, y: 676 },
        prensa: { x: 330, y: 380, plato: 432 },
        revision: { x: 935, y: 410, w: 190, h: 118 },
        monitores: [{ x: 165, y: 372 }, { x: 1115, y: 372 }]
    };
    function xsZocalos(n) { var out = []; for (var i = 0; i < n; i++) out.push(L.tolva.x + (i - (n - 1) / 2) * L.sepZocalo); return out; }

    var cb = {};
    var S = { cfg: null, objetos: {}, retos: [], nivel: 0, reto: {}, juego: {}, pats: {} };
    var juego = null, escena = null, el = null, espera = null;

    // ------------------------------------------------------------------ utilidades

    function emitir(n, d) { if (cb[n]) { try { cb[n](d); } catch (e) { console.error("[Estación] evento " + n, e); } } }
    function sonar(n, a) { var s = global.SonidosCestas; if (s && typeof s[n] === "function") { try { s[n](a); } catch (e) { /* sin audio */ } } }
    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    function lerp(a, b, t) { return a + (b - a) * t; }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function dist(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
    function kz(key) { var c = G.lienzo(key); return c && c.__escala ? c.__escala : 1; }
    function colorNum(hex) { var n = parseInt(String(hex || "#ffffff").replace("#", ""), 16); return isFinite(n) ? n : 0xffffff; }
    function barajar(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    function azar(s) { s = (s * 2654435761) >>> 0 || 7; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
    function rgb(n) { return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
    function mezcla(a, b, t) {
        var x = rgb(typeof a === "number" ? a : colorNum(a)), y = rgb(typeof b === "number" ? b : colorNum(b));
        return "rgb(" + Math.round(lerp(x[0], y[0], t)) + "," + Math.round(lerp(x[1], y[1], t)) + "," + Math.round(lerp(x[2], y[2], t)) + ")";
    }
    function mezclaNum(a, b, t) { var x = rgb(a), y = rgb(b); return (Math.round(lerp(x[0], y[0], t)) << 16) | (Math.round(lerp(x[1], y[1], t)) << 8) | Math.round(lerp(x[2], y[2], t)); }
    function info(o, extra) {
        var d = { id: o.id, clase: o.clase, nombre: o.nombre, reaccion: o.reaccion, frase: o.frase };
        Object.keys(extra || {}).forEach(function (k) { d[k] = extra[k]; });
        return d;
    }
    function lienzo(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
    function redondo(x, X, Y, w, h, r) {
        x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r);
        x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath();
    }
    function degradado(x, x0, y0, x1, y1, paradas) { var g = x.createLinearGradient(x0, y0, x1, y1); paradas.forEach(function (p) { g.addColorStop(p[0], p[1]); }); return g; }
    function xsPuestos(n) {
        var esp = n <= 5 ? 190 : n === 6 ? 168 : 140, out = [];
        for (var i = 0; i < n; i++) out.push(640 + (i - (n - 1) / 2) * esp);
        return out;
    }

    // ------------------------------------------------------------------ superficies para la lupa (Canvas 2D)

    /** Superficie ampliada de un material (400 × 400), según su textura y su color. */
    function patron(tipo, color, semilla) {
        var c = lienzo(400, 400), x = c.getContext("2d"), r = azar(semilla || 3), i;
        var base = colorNum(color);
        var claro = mezcla(base, 0xffffff, 0.55), medio = mezcla(base, 0xffffff, 0.15), oscuro = mezcla(base, 0x000000, 0.35);
        x.lineCap = "round";
        if (tipo === "algodon") {
            // nube mullida: bolas difuminadas con su sombrita y fibras largas y finas casi transparentes
            x.fillStyle = mezcla(base, 0xffffff, 0.7); x.fillRect(0, 0, 400, 400);
            x.filter = "blur(12px)";
            for (i = 0; i < 46; i++) {
                var gx = r() * 440 - 20, gy = r() * 440 - 20, rr = 34 + r() * 46;
                x.fillStyle = mezcla(base, 0x8496c4, 0.6); x.globalAlpha = 0.75;
                x.beginPath(); x.arc(gx + 6, gy + 12, rr, 0, 6.3); x.fill();
                x.fillStyle = "#ffffff"; x.globalAlpha = 0.95;
                x.beginPath(); x.arc(gx, gy, rr * 0.92, 0, 6.3); x.fill();
            }
            x.globalAlpha = 1; x.filter = "blur(1px)";
            for (i = 0; i < 240; i++) {
                var fx = r() * 400, fy = r() * 400, a = -0.4 + (r() - 0.5) * 1.2, l = 50 + r() * 70;
                x.strokeStyle = "rgba(255,255,255," + (0.25 + r() * 0.35) + ")"; x.lineWidth = 0.7 + r() * 0.8;
                x.beginPath(); x.moveTo(fx, fy);
                x.quadraticCurveTo(fx + Math.cos(a + 0.5) * l * 0.5, fy + Math.sin(a + 0.5) * l * 0.5, fx + Math.cos(a) * l, fy + Math.sin(a) * l);
                x.stroke();
            }
            x.filter = "none";
        } else if (tipo === "peluche") {
            // pelaje peinado: sombras suaves de los mechones y miles de pelitos en la misma dirección
            x.fillStyle = medio; x.fillRect(0, 0, 400, 400);
            x.filter = "blur(14px)";
            for (i = 0; i < 40; i++) {
                x.fillStyle = r() < 0.5 ? oscuro : claro; x.globalAlpha = 0.45;
                x.beginPath(); x.ellipse(r() * 400, r() * 400, 30 + r() * 40, 18 + r() * 24, -1.2, 0, 6.3); x.fill();
            }
            x.globalAlpha = 1; x.filter = "blur(0.5px)";
            for (i = 0; i < 9000; i++) {
                var px = r() * 430 - 15, py = r() * 440 - 10;
                var ang = -1.35 + Math.sin(px / 80 + py / 110) * 0.3 + (r() - 0.5) * 0.18, ln = 16 + r() * 10;
                var ex2 = px + Math.cos(ang) * ln, ey2 = py + Math.sin(ang) * ln;
                x.strokeStyle = mezcla(base, 0x000000, 0.15 + r() * 0.25); x.globalAlpha = 0.5; x.lineWidth = 1.3;
                x.beginPath(); x.moveTo(px, py); x.lineTo(ex2, ey2); x.stroke();
                x.strokeStyle = r() < 0.5 ? claro : mezcla(base, 0xffffff, 0.75); x.globalAlpha = 0.6; x.lineWidth = 1;
                x.beginPath(); x.moveTo(lerp(px, ex2, 0.55), lerp(py, ey2, 0.55)); x.lineTo(ex2, ey2); x.stroke();
            }
            x.globalAlpha = 1; x.filter = "blur(20px)";
            x.fillStyle = "rgba(255,255,255,0.18)"; x.beginPath(); x.ellipse(150, 140, 150, 80, -0.5, 0, 6.3); x.fill();
            x.filter = "none";
        } else if (tipo === "seda") {
            x.fillStyle = medio; x.fillRect(0, 0, 400, 400);
            x.filter = "blur(7px)";
            for (i = 0; i < 9; i++) {
                var y0 = -40 + i * 54;
                var gr = x.createLinearGradient(0, y0, 0, y0 + 60);
                gr.addColorStop(0, mezcla(base, 0x000000, 0.25)); gr.addColorStop(0.45, mezcla(base, 0xffffff, 0.7)); gr.addColorStop(1, mezcla(base, 0x000000, 0.2));
                x.fillStyle = gr; x.beginPath(); x.moveTo(0, y0);
                for (var k = 0; k <= 20; k++) x.lineTo(k * 20, y0 + Math.sin(k * 0.55 + i) * 18);
                for (k = 20; k >= 0; k--) x.lineTo(k * 20, y0 + 62 + Math.sin(k * 0.55 + i + 0.6) * 18);
                x.closePath(); x.fill();
            }
            x.filter = "blur(4px)";
            x.strokeStyle = "rgba(255,255,255,0.4)"; x.lineWidth = 8;
            for (i = 0; i < 5; i++) { x.beginPath(); for (k = 0; k <= 20; k++) { var yy = 30 + i * 80 + Math.sin(k * 0.5 + i) * 16; if (k) x.lineTo(k * 20, yy); else x.moveTo(0, yy); } x.stroke(); }
            x.filter = "none";
        } else if (tipo === "esponja") {
            // espuma blandita: muchos poros pequeños y apretados, con sombra suave y sin bordes duros
            x.fillStyle = degradado(x, 0, 0, 400, 400, [[0, claro], [1, medio]]); x.fillRect(0, 0, 400, 400);
            // red de espuma: huecos irregulares que se tocan entre sí (no puntos sueltos)
            x.filter = "blur(1.2px)";
            for (i = 0; i < 1500; i++) {
                var ex = r() * 410 - 5, ey = r() * 410 - 5, er = 4 + r() * 7, np = 7, ph = r() * 6.3;
                x.fillStyle = mezcla(base, 0x000000, 0.12 + r() * 0.16);
                x.beginPath();
                for (var q = 0; q <= np; q++) { var qa = ph + q / np * 6.283, qr = er * (0.7 + r() * 0.45); if (q) x.lineTo(ex + Math.cos(qa) * qr, ey + Math.sin(qa) * qr * 0.8); else x.moveTo(ex + Math.cos(qa) * qr, ey + Math.sin(qa) * qr * 0.8); }
                x.closePath(); x.fill();
                x.strokeStyle = mezcla(base, 0xffffff, 0.35); x.lineWidth = 1.2;
                x.beginPath(); x.arc(ex, ey + er * 0.15, er * 0.9, 0.4, 2.7); x.stroke();
            }
            x.filter = "blur(10px)";
            for (i = 0; i < 12; i++) { x.fillStyle = "rgba(255,255,255,0.18)"; x.beginPath(); x.arc(r() * 400, r() * 400, 30 + r() * 40, 0, 6.3); x.fill(); }
            x.filter = "none";
        } else if (tipo === "tela") {
            x.fillStyle = medio; x.fillRect(0, 0, 400, 400);
            x.filter = "blur(1.2px)";
            for (i = 0; i < 40; i++) {
                for (var j = 0; j < 40; j++) {
                    var arriba = (i + j) % 2 === 0;
                    x.fillStyle = arriba ? claro : mezcla(base, 0x000000, 0.15);
                    if (arriba) { redondo(x, i * 10 + 1, j * 10 + 2, 9, 6, 3); x.fill(); }
                    else { redondo(x, i * 10 + 2, j * 10 + 1, 6, 9, 3); x.fill(); }
                }
            }
            // pelusita suave por encima del tejido
            x.filter = "blur(0.8px)";
            for (i = 0; i < 1400; i++) {
                var tx = r() * 400, ty = r() * 400, ta = -1.4 + (r() - 0.5) * 0.6, tl = 5 + r() * 7;
                x.strokeStyle = "rgba(255,255,255," + (0.15 + r() * 0.25) + ")"; x.lineWidth = 1;
                x.beginPath(); x.moveTo(tx, ty); x.lineTo(tx + Math.cos(ta) * tl, ty + Math.sin(ta) * tl); x.stroke();
            }
            x.filter = "blur(16px)"; x.fillStyle = "rgba(255,255,255,0.14)";
            for (i = 0; i < 8; i++) { x.beginPath(); x.arc(r() * 400, r() * 400, 40 + r() * 40, 0, 6.3); x.fill(); }
            x.filter = "none";
        } else if (tipo === "pluma") {
            x.fillStyle = mezcla(base, 0xffffff, 0.35); x.fillRect(0, 0, 400, 400);
            for (var row = -1; row < 3; row++) {
                var cx = 60 + row * 150;
                x.strokeStyle = mezcla(base, 0xffffff, 0.85); x.lineWidth = 6;
                x.beginPath(); x.moveTo(cx - 60, 420); x.quadraticCurveTo(cx, 200, cx + 60, -20); x.stroke();
                for (i = 0; i < 70; i++) {
                    var t = i / 70, bx = lerp(cx - 60, cx + 60, t) + Math.sin(t * 3) * 10, by = lerp(420, -20, t);
                    x.strokeStyle = r() < 0.5 ? claro : "rgba(255,255,255,0.85)"; x.lineWidth = 1.5;
                    x.beginPath(); x.moveTo(bx, by); x.quadraticCurveTo(bx - 30, by + 8, bx - 60, by + 30); x.stroke();
                    x.beginPath(); x.moveTo(bx, by); x.quadraticCurveTo(bx + 34, by + 4, bx + 64, by + 24); x.stroke();
                }
            }
        } else if (tipo === "lija") {
            x.fillStyle = mezcla(base, 0x000000, 0.2); x.fillRect(0, 0, 400, 400);
            for (i = 0; i < 6200; i++) {
                var sx = r() * 400, sy = r() * 400, sr = 1 + r() * 3.6, sh = r();
                x.fillStyle = sh < 0.35 ? "rgba(40,25,10,0.85)" : sh < 0.75 ? mezcla(base, 0x000000, 0.1 + r() * 0.3) : mezcla(base, 0xffffff, 0.3 + r() * 0.4);
                x.beginPath(); x.moveTo(sx, sy - sr); x.lineTo(sx + sr, sy + sr * 0.4); x.lineTo(sx - sr * 0.8, sy + sr); x.closePath(); x.fill();
            }
            for (i = 0; i < 260; i++) { x.fillStyle = "rgba(255,255,240,0.9)"; x.fillRect(r() * 400, r() * 400, 1.6, 1.6); }
        } else if (tipo === "corteza") {
            x.fillStyle = degradado(x, 0, 0, 400, 0, [[0, oscuro], [0.5, medio], [1, oscuro]]); x.fillRect(0, 0, 400, 400);
            for (i = 0; i < 16; i++) {
                var cx2 = i * 27 + r() * 12;
                x.strokeStyle = "rgba(30,15,5,0.9)"; x.lineWidth = 4 + r() * 7;
                x.beginPath(); x.moveTo(cx2, -10);
                for (k = 1; k <= 12; k++) x.lineTo(cx2 + (r() - 0.5) * 22, k * 36);
                x.stroke();
                x.strokeStyle = mezcla(base, 0xffffff, 0.35); x.lineWidth = 2;
                x.beginPath(); x.moveTo(cx2 + 7, -10); for (k = 1; k <= 12; k++) x.lineTo(cx2 + 7 + (r() - 0.5) * 16, k * 36); x.stroke();
            }
            for (i = 0; i < 40; i++) { x.strokeStyle = "rgba(30,15,5,0.6)"; x.lineWidth = 2; var hx = r() * 400, hy = r() * 400; x.beginPath(); x.moveTo(hx, hy); x.lineTo(hx + 10 + r() * 20, hy + (r() - 0.5) * 6); x.stroke(); }
        } else if (tipo === "carton") {
            // cartón: superficie plana y pareja, fibritas finas casi invisibles, un borde recto con su onda interior
            x.fillStyle = degradado(x, 0, 0, 400, 400, [[0, mezcla(base, 0xffffff, 0.25)], [1, mezcla(base, 0x000000, 0.06)]]);
            x.fillRect(0, 0, 400, 400);
            x.filter = "blur(0.6px)";
            for (i = 0; i < 900; i++) {
                var kx = r() * 400, ky = r() * 400, kl = 6 + r() * 14;
                x.strokeStyle = r() < 0.5 ? "rgba(120,72,30,0.16)" : "rgba(255,240,215,0.2)"; x.lineWidth = 1;
                x.beginPath(); x.moveTo(kx, ky); x.lineTo(kx + kl, ky + (r() - 0.5) * 2); x.stroke();
            }
            x.filter = "none";
            // borde recortado: capa lisa, la onda del cartón corrugado y la capa de abajo
            x.fillStyle = mezcla(base, 0x000000, 0.28); x.fillRect(0, 318, 400, 82);
            x.fillStyle = mezcla(base, 0xffffff, 0.15); x.fillRect(0, 318, 400, 12); x.fillRect(0, 388, 400, 12);
            x.strokeStyle = mezcla(base, 0xffffff, 0.1); x.lineWidth = 7;
            x.beginPath(); for (k = 0; k <= 40; k++) { var wy = 359 + Math.sin(k * Math.PI / 2) * 22; if (k) x.lineTo(k * 10, wy); else x.moveTo(0, wy); } x.stroke();
            x.strokeStyle = "rgba(60,30,10,0.55)"; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 318); x.lineTo(400, 318); x.stroke();
            // brillo plano y parejo
            x.filter = "blur(18px)"; x.fillStyle = "rgba(255,255,255,0.16)"; x.beginPath(); x.ellipse(170, 130, 170, 70, -0.2, 0, 6.3); x.fill();
            x.filter = "none";
        } else { // piedra y relieves
            // piedra: granos angulosos con cara iluminada y sombra dura, y grietas
            x.fillStyle = mezcla(base, 0x000000, 0.25); x.fillRect(0, 0, 400, 400);
            for (i = 0; i < 520; i++) {
                var bx2 = r() * 420 - 10, by2 = r() * 420 - 10, br = 5 + r() * 14, nv = 4 + Math.floor(r() * 3), ph2 = r() * 6.3, pts = [];
                for (var v = 0; v < nv; v++) { var va = ph2 + v / nv * 6.283 + (r() - 0.5) * 0.6, vr = br * (0.6 + r() * 0.5); pts.push([bx2 + Math.cos(va) * vr, by2 + Math.sin(va) * vr]); }
                x.fillStyle = mezcla(base, 0x000000, 0.45 + r() * 0.2);
                x.beginPath(); pts.forEach(function (p, n) { if (n) x.lineTo(p[0] + 3, p[1] + 3); else x.moveTo(p[0] + 3, p[1] + 3); }); x.closePath(); x.fill();
                x.fillStyle = mezcla(base, r() < 0.5 ? 0xffffff : 0x000000, r() * 0.35);
                x.beginPath(); pts.forEach(function (p, n) { if (n) x.lineTo(p[0], p[1]); else x.moveTo(p[0], p[1]); }); x.closePath(); x.fill();
                x.fillStyle = "rgba(255,255,255,0.28)";
                x.beginPath(); x.moveTo(pts[0][0], pts[0][1]); x.lineTo(pts[1][0], pts[1][1]); x.lineTo(bx2, by2); x.closePath(); x.fill();
            }
            x.strokeStyle = "rgba(20,20,20,0.55)"; x.lineWidth = 2;
            for (i = 0; i < 10; i++) { var cx3 = r() * 400, cy3 = r() * 400; x.beginPath(); x.moveTo(cx3, cy3); for (k = 0; k < 6; k++) { cx3 += (r() - 0.5) * 50; cy3 += (r() - 0.5) * 50; x.lineTo(cx3, cy3); } x.stroke(); }
            for (i = 0; i < 1500; i++) { x.fillStyle = r() < 0.5 ? "rgba(0,0,0,0.35)" : "rgba(255,255,255,0.35)"; x.fillRect(r() * 400, r() * 400, 2, 2); }
        }
        return c;
    }

    // ------------------------------------------------------------------ dibujos fijos de la estación (Canvas 2D)

    function pintarFondo() {
        var c = lienzo(W, H), x = c.getContext("2d"), r = azar(41), i, j;
        // pared de la estación
        x.fillStyle = degradado(x, 0, 0, 0, 600, [[0, "#0b1c3d"], [0.55, "#163a6b"], [1, "#1d4a80"]]);
        x.fillRect(0, 0, W, 600);
        // paneles con remaches
        for (i = 0; i < 9; i++) {
            for (j = 0; j < 5; j++) {
                var px = i * 160 - 20, py = 60 + j * 116;
                x.fillStyle = (i + j) % 2 ? "rgba(255,255,255,0.025)" : "rgba(0,0,0,0.06)";
                redondo(x, px + 4, py + 4, 152, 108, 10); x.fill();
                x.strokeStyle = "rgba(140,200,255,0.13)"; x.lineWidth = 2; redondo(x, px + 4, py + 4, 152, 108, 10); x.stroke();
                x.fillStyle = "rgba(170,210,255,0.28)";
                [[14, 14], [142, 14], [14, 98], [142, 98]].forEach(function (q) { x.beginPath(); x.arc(px + q[0], py + q[1], 3, 0, 6.3); x.fill(); });
            }
        }
        // panal hexagonal tenue en el centro (zona del brazo)
        x.strokeStyle = "rgba(110,200,255,0.08)"; x.lineWidth = 2;
        for (i = 0; i < 16; i++) {
            for (j = 0; j < 6; j++) {
                var hx = 300 + i * 46 + (j % 2) * 23, hy = 240 + j * 40;
                x.beginPath();
                for (var k = 0; k < 6; k++) { var a = k * Math.PI / 3; x.lineTo(hx + Math.cos(a) * 24, hy + Math.sin(a) * 24); }
                x.closePath(); x.stroke();
            }
        }
        // tuberías laterales
        [[18, "#4a6fa5"], [44, "#3b5b8a"], [1236, "#3b5b8a"], [1262, "#4a6fa5"]].forEach(function (t) {
            x.fillStyle = degradado(x, t[0] - 9, 0, t[0] + 9, 0, [[0, "#1b2a44"], [0.45, t[1]], [1, "#162238"]]);
            x.fillRect(t[0] - 9, 60, 18, 560);
            for (var q = 0; q < 6; q++) { x.fillStyle = "#8fa9cf"; x.fillRect(t[0] - 12, 110 + q * 92, 24, 9); }
        });
        // piso con rejilla en perspectiva
        x.fillStyle = degradado(x, 0, 600, 0, H, [[0, "#0d1a33"], [1, "#060d1d"]]);
        x.fillRect(0, 600, W, 120);
        x.strokeStyle = "rgba(90,200,255,0.16)"; x.lineWidth = 1.5;
        for (i = -12; i <= 12; i++) { x.beginPath(); x.moveTo(640 + i * 40, 600); x.lineTo(640 + i * 120, H); x.stroke(); }
        for (i = 0; i < 5; i++) { var fy = 600 + Math.pow(i / 5, 1.6) * 120; x.beginPath(); x.moveTo(0, fy); x.lineTo(W, fy); x.stroke(); }
        x.fillStyle = "rgba(120,220,255,0.35)"; x.fillRect(0, 598, W, 3);
        // marcos de los monitores
        L.monitores.forEach(function (m) {
            x.fillStyle = "#24344f"; redondo(x, m.x - 82, m.y - 56, 164, 112, 14); x.fill();
            x.strokeStyle = "#7aa2d6"; x.lineWidth = 3; redondo(x, m.x - 82, m.y - 56, 164, 112, 14); x.stroke();
            x.fillStyle = "#06121f"; redondo(x, m.x - 70, m.y - 44, 140, 88, 8); x.fill();
            x.fillStyle = "#3b5b8a"; x.fillRect(m.x - 6, m.y + 56, 12, 40);
        });
        // muestrario de superficies en la pared: lija, piedra y corteza a un lado; seda, cartón y vidrio al otro
        var muestras = [[262, "lija"], [318, "piedra"], [374, "corteza"], [906, "seda"], [962, "carton"], [1018, "vidrio"]];
        muestras.forEach(function (m, k) {
            var mx = m[0], my = 262, rr = azar(13 + k);
            x.fillStyle = "#24344f"; redondo(x, mx - 25, my - 25, 50, 50, 9); x.fill();
            x.strokeStyle = "#7aa2d6"; x.lineWidth = 2; redondo(x, mx - 25, my - 25, 50, 50, 9); x.stroke();
            x.save(); redondo(x, mx - 20, my - 20, 40, 40, 6); x.clip();
            if (m[1] === "lija") { x.fillStyle = "#b07a42"; x.fillRect(mx - 20, my - 20, 40, 40); for (var q = 0; q < 140; q++) { x.fillStyle = rr() < 0.5 ? "#5c3a1a" : "#f1c48f"; x.fillRect(mx - 20 + rr() * 40, my - 20 + rr() * 40, 2, 2); } }
            else if (m[1] === "piedra") { x.fillStyle = "#868e96"; x.fillRect(mx - 20, my - 20, 40, 40); for (q = 0; q < 16; q++) { x.fillStyle = rr() < 0.5 ? "#495057" : "#ced4da"; x.beginPath(); x.arc(mx - 20 + rr() * 40, my - 20 + rr() * 40, 2 + rr() * 4, 0, 6.3); x.fill(); } }
            else if (m[1] === "corteza") { x.fillStyle = "#8d6340"; x.fillRect(mx - 20, my - 20, 40, 40); x.strokeStyle = "#3b2414"; x.lineWidth = 3; for (q = 0; q < 5; q++) { x.beginPath(); x.moveTo(mx - 16 + q * 8, my - 20); x.lineTo(mx - 18 + q * 8 + rr() * 5, my); x.lineTo(mx - 16 + q * 8, my + 20); x.stroke(); } }
            else if (m[1] === "seda") { x.fillStyle = "#e599f7"; x.fillRect(mx - 20, my - 20, 40, 40); x.strokeStyle = "rgba(255,255,255,0.7)"; x.lineWidth = 3; for (q = 0; q < 3; q++) { x.beginPath(); x.moveTo(mx - 20, my - 10 + q * 10); x.quadraticCurveTo(mx, my - 18 + q * 10, mx + 20, my - 8 + q * 10); x.stroke(); } }
            else if (m[1] === "carton") { x.fillStyle = "#d8a066"; x.fillRect(mx - 20, my - 20, 40, 40); x.strokeStyle = "#a0693a"; x.lineWidth = 2; x.strokeRect(mx - 12, my - 6, 22, 12); }
            else { x.fillStyle = degradado(x, mx - 20, my - 20, mx + 20, my + 20, [[0, "#e7f5ff"], [0.5, "#a5d8ff"], [1, "#74c0fc"]]); x.fillRect(mx - 20, my - 20, 40, 40); x.fillStyle = "rgba(255,255,255,0.8)"; x.fillRect(mx - 12, my - 16, 5, 30); }
            x.restore();
        });
        // pila de rocas y retazos junto al piso
        [[70, 598, 26, "#6c757d"], [104, 600, 18, "#868e96"], [44, 602, 14, "#495057"], [1210, 598, 24, "#8d6340"], [1240, 602, 16, "#6c757d"]].forEach(function (rk) {
            x.fillStyle = "rgba(0,0,0,0.35)"; x.beginPath(); x.ellipse(rk[0] + 3, rk[1] + 4, rk[2], rk[2] * 0.55, 0, 0, 6.3); x.fill();
            x.fillStyle = rk[3]; x.beginPath(); x.ellipse(rk[0], rk[1], rk[2], rk[2] * 0.6, 0, Math.PI, 0); x.lineTo(rk[0] + rk[2], rk[1] + 4); x.lineTo(rk[0] - rk[2], rk[1] + 4); x.closePath(); x.fill();
            x.fillStyle = "rgba(255,255,255,0.2)"; x.beginPath(); x.ellipse(rk[0] - rk[2] * 0.3, rk[1] - rk[2] * 0.25, rk[2] * 0.3, rk[2] * 0.12, -0.3, 0, 6.3); x.fill();
        });
        // riel del techo
        x.fillStyle = degradado(x, 0, L.rail.y - 14, 0, L.rail.y + 14, [[0, "#9fb4d6"], [0.5, "#5d7299"], [1, "#2f3f5e"]]);
        redondo(x, L.rail.x0, L.rail.y - 13, L.rail.x1 - L.rail.x0, 26, 8); x.fill();
        x.fillStyle = "#1f2b42"; x.fillRect(L.rail.x0 + 10, L.rail.y + 6, L.rail.x1 - L.rail.x0 - 20, 5);
        for (i = 0; i < 24; i++) { x.fillStyle = "#c5d3ea"; x.beginPath(); x.arc(L.rail.x0 + 24 + i * 51, L.rail.y - 4, 2.6, 0, 6.3); x.fill(); }
        [[L.rail.x0 + 30, 0], [640, 0], [L.rail.x1 - 30, 0]].forEach(function (s) { x.fillStyle = "#2f3f5e"; x.fillRect(s[0] - 7, 0, 14, L.rail.y - 10); });
        // carcasa de la cinta
        var C = L.cinta;
        x.fillStyle = "rgba(0,0,0,0.35)"; redondo(x, C.x0 + 6, C.y0 + 10, C.x1 - C.x0, C.y1 - C.y0, 22); x.fill();
        x.fillStyle = degradado(x, 0, C.y0, 0, C.y1, [[0, "#7f93b8"], [0.12, "#3d4f72"], [0.85, "#26334d"], [1, "#55698f"]]);
        redondo(x, C.x0, C.y0, C.x1 - C.x0, C.y1 - C.y0, 22); x.fill();
        x.strokeStyle = "#a9bde0"; x.lineWidth = 3; redondo(x, C.x0, C.y0, C.x1 - C.x0, C.y1 - C.y0, 22); x.stroke();
        // rodillos de los extremos
        [C.x0 + 26, C.x1 - 26].forEach(function (rx) {
            x.fillStyle = degradado(x, rx - 26, 0, rx + 26, 0, [[0, "#2b3852"], [0.5, "#b8c7e0"], [1, "#2b3852"]]);
            x.beginPath(); x.ellipse(rx, 148, 22, 44, 0, 0, 6.3); x.fill();
        });
        // patas de la cinta
        [200, 640, 1080].forEach(function (lx) { x.fillStyle = "#26334d"; x.fillRect(lx - 10, C.y1, 20, 22); });
        // pedestal de la lupa
        x.fillStyle = degradado(x, 20, 0, 100, 0, [[0, "#26334d"], [0.5, "#6d84ad"], [1, "#26334d"]]);
        redondo(x, 22, 196, 76, 40, 10); x.fill();
        x.fillStyle = "#3bc9db"; x.fillRect(34, 206, 52, 5);
        return c;
    }

    /*
     * La Tolva Áspera en dos capas (lienzo de 520 × 270; se coloca con su borde de arriba en L.tolva.y, centrada):
     * atrás (aro trasero y la boca oscura con granitos) y frente (cara delantera del embudo con tachones de relieve,
     * aro delantero y el cuerpo con la ventana de los rodillos). El material que entra queda entre las dos.
     */
    var TV = { w: 520, h: 270, cx: 260, by: 26, rx: 236, ry: 38, hx: 222, hy: 30 };

    function pintarTolvaAtras() {
        var c = lienzo(TV.w, TV.h), x = c.getContext("2d"), r = azar(77), i;
        // aro completo (la parte de atrás queda visible sobre la boca)
        x.fillStyle = degradado(x, 0, TV.by - TV.ry, 0, TV.by + TV.ry, [[0, "#b2f2bb"], [0.5, "#5c7f67"], [1, "#2f4a37"]]);
        x.beginPath(); x.ellipse(TV.cx, TV.by, TV.rx, TV.ry, 0, 0, 6.3); x.fill();
        // boca: hueco oscuro con su pared interior llena de granitos abrasivos
        var gb = x.createRadialGradient(TV.cx, TV.by + 10, 10, TV.cx, TV.by, TV.hx);
        gb.addColorStop(0, "#0b1a10"); gb.addColorStop(0.7, "#1e3626"); gb.addColorStop(1, "#3d5c46");
        x.fillStyle = gb; x.beginPath(); x.ellipse(TV.cx, TV.by, TV.hx, TV.hy, 0, 0, 6.3); x.fill();
        x.save(); x.beginPath(); x.ellipse(TV.cx, TV.by, TV.hx, TV.hy, 0, 0, 6.3); x.clip();
        for (i = 0; i < 520; i++) {
            var gx = TV.cx + (r() - 0.5) * TV.hx * 2, gy = TV.by - TV.hy + r() * TV.hy * 1.2;
            x.fillStyle = r() < 0.5 ? "rgba(178,242,187,0.35)" : "rgba(0,0,0,0.45)";
            x.fillRect(gx, gy, 2 + r() * 2, 2 + r() * 2);
        }
        x.restore();
        x.strokeStyle = "rgba(255,255,255,0.35)"; x.lineWidth = 3;
        x.beginPath(); x.ellipse(TV.cx, TV.by, TV.rx - 5, TV.ry - 4, 0, Math.PI * 1.08, Math.PI * 1.92); x.stroke();
        return c;
    }

    function pintarTolvaFrente() {
        var c = lienzo(TV.w, TV.h), x = c.getContext("2d"), r = azar(91), i, j;
        // cara delantera del embudo: del aro delantero a la garganta
        var cara = function () {
            x.beginPath();
            x.moveTo(TV.cx - TV.rx, TV.by);
            x.ellipse(TV.cx, TV.by, TV.rx, TV.ry, 0, Math.PI, 0, true);
            x.lineTo(TV.cx + 104, 104); x.lineTo(TV.cx - 104, 104); x.closePath();
        };
        x.save(); x.translate(0, 6); x.fillStyle = "rgba(0,0,0,0.3)"; cara(); x.fill(); x.restore();
        x.fillStyle = degradado(x, 0, TV.by, 0, 104, [[0, "#6e9a78"], [0.55, "#3f6b4b"], [1, "#2b4a34"]]);
        cara(); x.fill();
        // placas abrasivas: tachones de relieve con su luz y su sombra (superficie industrial con relieves)
        x.save(); cara(); x.clip();
        for (j = 0; j < 4; j++) {
            for (i = 0; i < 16; i++) {
                var tx = TV.cx + (i - 7.5) * (30 - j * 4) + (j % 2) * 8, ty = TV.by + 34 + j * 17;
                if (Math.abs(tx - TV.cx) > TV.rx - 30 - j * 30) continue;
                x.fillStyle = "rgba(0,0,0,0.35)"; x.beginPath(); x.arc(tx + 1.5, ty + 2, 5, 0, 6.3); x.fill();
                x.fillStyle = "#8fbf98"; x.beginPath(); x.arc(tx, ty, 5, 0, 6.3); x.fill();
                x.fillStyle = "rgba(255,255,255,0.6)"; x.beginPath(); x.arc(tx - 1.5, ty - 1.5, 1.8, 0, 6.3); x.fill();
            }
        }
        for (i = 0; i < 380; i++) { x.fillStyle = r() < 0.5 ? "rgba(0,0,0,0.3)" : "rgba(210,255,215,0.25)"; x.fillRect(TV.cx - TV.rx + r() * TV.rx * 2, TV.by + 10 + r() * 94, 1.8, 1.8); }
        x.restore();
        // aro delantero con tornillos
        x.lineWidth = 14; x.strokeStyle = degradado(x, 0, TV.by, 0, TV.by + TV.ry + 8, [[0, "#d3f9d8"], [0.5, "#69db7c"], [1, "#2b8a3e"]]);
        x.beginPath(); x.ellipse(TV.cx, TV.by, TV.rx - 4, TV.ry - 4, 0, 0, Math.PI); x.stroke();
        for (i = 0; i < 9; i++) {
            var a = Math.PI * (0.06 + i * 0.11);
            x.fillStyle = "#1b4d2a"; x.beginPath(); x.arc(TV.cx + Math.cos(a) * (TV.rx - 4), TV.by + Math.sin(a) * (TV.ry - 4), 3.2, 0, 6.3); x.fill();
        }
        // cuerpo de la máquina
        x.fillStyle = "rgba(0,0,0,0.35)"; redondo(x, 56, 102, 420, 166, 26); x.fill();
        x.fillStyle = degradado(x, 0, 96, 0, 262, [[0, "#4b628c"], [0.18, "#33476b"], [1, "#1c2840"]]);
        redondo(x, 50, 96, 420, 166, 26); x.fill();
        x.strokeStyle = "#69db7c"; x.lineWidth = 4; redondo(x, 50, 96, 420, 166, 26); x.stroke();
        [[66, 112], [454, 112], [66, 246], [454, 246]].forEach(function (q) { x.fillStyle = "#9fb4d6"; x.beginPath(); x.arc(q[0], q[1], 4, 0, 6.3); x.fill(); });
        // ventana de los rodillos (garganta)
        x.fillStyle = "#0a1220"; redondo(x, 150, 84, 220, 76, 18); x.fill();
        x.strokeStyle = "#8fa9cf"; x.lineWidth = 5; redondo(x, 150, 84, 220, 76, 18); x.stroke();
        // placa del nombre
        x.fillStyle = "#2b8a3e"; redondo(x, TV.cx - 104, 164, 208, 28, 14); x.fill();
        x.strokeStyle = "#b2f2bb"; x.lineWidth = 2; redondo(x, TV.cx - 104, 164, 208, 28, 14); x.stroke();
        // marco del medidor de fricción (la aguja es dinámica)
        x.fillStyle = "#0f1a2e"; redondo(x, 392, 196, 68, 58, 12); x.fill();
        x.strokeStyle = "#7aa2d6"; x.lineWidth = 2; redondo(x, 392, 196, 68, 58, 12); x.stroke();
        // marco de las luces de funcionamiento (izquierda)
        x.fillStyle = "#0f1a2e"; redondo(x, 64, 196, 52, 58, 12); x.fill();
        x.strokeStyle = "#7aa2d6"; x.lineWidth = 2; redondo(x, 64, 196, 52, 58, 12); x.stroke();
        return c;
    }

    /** Un engranaje decorativo (gira con los rodillos). */
    function pintarEngranaje(rad, dientes, col) {
        var w = Math.ceil(rad * 2 + 20), c = lienzo(w, w), x = c.getContext("2d"), m = w / 2, i;
        x.beginPath();
        for (i = 0; i < dientes * 2; i++) {
            var a0 = i * Math.PI / dientes, rr = i % 2 ? rad - 2 : rad + 8;
            x.lineTo(m + Math.cos(a0 - 0.12) * rr, m + Math.sin(a0 - 0.12) * rr);
            x.lineTo(m + Math.cos(a0 + 0.12) * rr, m + Math.sin(a0 + 0.12) * rr);
        }
        x.closePath();
        x.fillStyle = degradado(x, 0, 0, w, w, [[0, mezcla(col, 0xffffff, 0.35)], [1, mezcla(col, 0x000000, 0.35)]]); x.fill();
        x.strokeStyle = mezcla(col, 0x000000, 0.5); x.lineWidth = 3; x.stroke();
        x.fillStyle = mezcla(col, 0x000000, 0.45); x.beginPath(); x.arc(m, m, rad * 0.55, 0, 6.3); x.fill();
        x.fillStyle = mezcla(col, 0xffffff, 0.2); x.beginPath(); x.arc(m, m, rad * 0.32, 0, 6.3); x.fill();
        for (i = 0; i < 4; i++) { var a = i * Math.PI / 2 + 0.4; x.fillStyle = "#0b1c3d"; x.beginPath(); x.arc(m + Math.cos(a) * rad * 0.44, m + Math.sin(a) * rad * 0.44, rad * 0.08, 0, 6.3); x.fill(); }
        x.fillStyle = "#0b1c3d"; x.beginPath(); x.arc(m, m, rad * 0.1, 0, 6.3); x.fill();
        return c;
    }

    /** Un módulo apagado de la estación (áspero, liso o rugoso). */
    function pintarModuloMini(tipo) {
        var w = 180, h = 180, c = lienzo(w, h), x = c.getContext("2d"), r = azar(tipo.length * 31), i;
        var col = { aspero: ["#94d3a2", "#2b8a3e"], suave: ["#d0ebff", "#3bc9db"], liso: ["#d0ebff", "#4dabf7"], rugoso: ["#e9c79a", "#a0652d"] }[tipo];
        // base
        x.fillStyle = degradado(x, 0, 100, 0, 180, [[0, "#3d4f72"], [1, "#1c2840"]]);
        redondo(x, 12, 100, 156, 80, 16); x.fill();
        x.strokeStyle = col[1]; x.lineWidth = 3; redondo(x, 12, 100, 156, 80, 16); x.stroke();
        if (tipo === "aspero") { // tolva abrasiva
            x.fillStyle = degradado(x, 0, 20, 0, 100, [[0, "#6c8f74"], [1, "#2f4a37"]]);
            x.beginPath(); x.moveTo(14, 24); x.lineTo(166, 24); x.lineTo(118, 100); x.lineTo(62, 100); x.closePath(); x.fill();
            for (i = 0; i < 160; i++) { x.fillStyle = r() < 0.5 ? "rgba(0,0,0,0.4)" : "rgba(200,255,210,0.35)"; var gx = 30 + r() * 120, gy = 30 + r() * 66; if (Math.abs(gx - 90) < 76 - (gy - 24) * 0.33) x.fillRect(gx, gy, 2.4, 2.4); }
            x.strokeStyle = "#b2f2bb"; x.lineWidth = 3; x.beginPath(); x.moveTo(14, 24); x.lineTo(166, 24); x.stroke();
        } else if (tipo === "suave") { // cojín de aire
            x.fillStyle = "rgba(102,217,232,0.25)"; x.beginPath(); x.ellipse(90, 92, 70, 12, 0, 0, 6.3); x.fill();
            x.fillStyle = degradado(x, 0, 36, 0, 84, [[0, "#ffffff"], [0.6, "#a5d8ff"], [1, "#96f2d7"]]);
            x.beginPath(); x.ellipse(90, 60, 70, 26, 0, 0, 6.3); x.fill();
            x.strokeStyle = "#74c0fc"; x.lineWidth = 3; x.beginPath(); x.ellipse(90, 60, 70, 26, 0, 0, 6.3); x.stroke();
            x.setLineDash([6, 5]); x.strokeStyle = "#91a7ff"; x.lineWidth = 2; x.beginPath(); x.ellipse(90, 60, 50, 14, 0, 0, 6.3); x.stroke(); x.setLineDash([]);
        } else if (tipo === "liso") { // rampas de cristal
            x.fillStyle = "rgba(165,216,255,0.55)";
            x.beginPath(); x.moveTo(20, 30); x.lineTo(160, 76); x.lineTo(160, 96); x.lineTo(20, 52); x.closePath(); x.fill();
            x.beginPath(); x.moveTo(160, 62); x.lineTo(30, 92); x.lineTo(30, 100); x.lineTo(160, 76); x.closePath(); x.fill();
            x.strokeStyle = "rgba(255,255,255,0.85)"; x.lineWidth = 3;
            x.beginPath(); x.moveTo(24, 34); x.lineTo(156, 78); x.stroke();
        } else { // trituradora de relieves (rodillos)
            [56, 124].forEach(function (rx) {
                x.fillStyle = degradado(x, rx - 30, 0, rx + 30, 0, [[0, "#6b4423"], [0.5, "#d9a066"], [1, "#6b4423"]]);
                redondo(x, rx - 30, 34, 60, 66, 14); x.fill();
                x.strokeStyle = "rgba(60,30,10,0.8)"; x.lineWidth = 4;
                for (var q = 0; q < 5; q++) { x.beginPath(); x.moveTo(rx - 26, 42 + q * 12); x.lineTo(rx + 26, 46 + q * 12); x.stroke(); }
            });
        }
        // placa
        x.fillStyle = col[1]; redondo(x, 40, 116, 100, 22, 11); x.fill();
        // tres luces pequeñas
        for (i = 0; i < 3; i++) { x.fillStyle = "#0b1c3d"; x.beginPath(); x.arc(64 + i * 26, 160, 7, 0, 6.3); x.fill(); }
        return c;
    }

    function pintarAroLupa() {
        var c = lienzo(300, 300), x = c.getContext("2d"), cx = 110, cy = 110;
        // mango
        x.save(); x.translate(cx, cy); x.rotate(Math.PI / 4);
        x.fillStyle = degradado(x, 0, -16, 0, 16, [[0, "#ff922b"], [0.5, "#ffd8a8"], [1, "#d9480f"]]);
        redondo(x, 100, -16, 92, 32, 14); x.fill();
        x.fillStyle = "#495057"; x.fillRect(96, -12, 18, 24);
        x.fillStyle = "#3bc9db"; x.beginPath(); x.arc(176, 0, 6, 0, 6.3); x.fill();
        x.restore();
        // aro metálico
        x.lineWidth = 16; x.strokeStyle = degradado(x, 0, 0, 220, 220, [[0, "#e7f5ff"], [0.5, "#5c7cfa"], [1, "#364fc7"]]);
        x.beginPath(); x.arc(cx, cy, 100, 0, 6.3); x.stroke();
        x.lineWidth = 3; x.strokeStyle = "rgba(255,255,255,0.8)"; x.beginPath(); x.arc(cx, cy, 107, 3.6, 5.4); x.stroke();
        for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4 + 0.3; x.fillStyle = i % 2 ? "#3bc9db" : "#ffe066"; x.beginPath(); x.arc(cx + Math.cos(a) * 100, cy + Math.sin(a) * 100, 3.2, 0, 6.3); x.fill(); }
        return c;
    }

    function pintarCapsula(color) {
        var c = lienzo(150, 160), x = c.getContext("2d");
        var col = colorNum(color);
        // base
        x.fillStyle = degradado(x, 0, 120, 0, 156, [[0, "#5c6f94"], [1, "#2a3654"]]);
        redondo(x, 14, 118, 122, 38, 14); x.fill();
        x.fillStyle = mezcla(col, 0x000000, 0.1); x.fillRect(26, 132, 98, 6);
        // cúpula esmerilada
        x.fillStyle = degradado(x, 0, 6, 0, 124, [[0, "rgba(255,255,255,0.97)"], [0.6, mezcla(col, 0xffffff, 0.6)], [1, mezcla(col, 0xffffff, 0.25)]]);
        x.beginPath(); x.moveTo(20, 124); x.lineTo(20, 70); x.arc(75, 70, 55, Math.PI, 0); x.lineTo(130, 124); x.closePath(); x.fill();
        x.strokeStyle = mezcla(col, 0x000000, 0.25); x.lineWidth = 4; x.stroke();
        // escarcha
        var r = azar(9);
        for (var i = 0; i < 90; i++) { x.fillStyle = "rgba(255,255,255," + (0.3 + r() * 0.5) + ")"; x.beginPath(); x.arc(28 + r() * 94, 22 + r() * 98, 1 + r() * 3, 0, 6.3); x.fill(); }
        x.fillStyle = "rgba(255,255,255,0.8)"; x.beginPath(); x.ellipse(52, 52, 10, 24, 0.3, 0, 6.3); x.fill();
        // signo de pregunta
        x.font = "bold 64px Fredoka, Arial Rounded MT Bold, Arial"; x.textAlign = "center"; x.textBaseline = "middle";
        x.lineWidth = 8; x.strokeStyle = "#ffffff"; x.strokeText("?", 78, 82);
        x.fillStyle = mezcla(col, 0x000000, 0.35); x.fillText("?", 78, 82);
        return c;
    }

    function pintarTunel() {
        var c = lienzo(110, 170), x = c.getContext("2d");
        x.fillStyle = degradado(x, 0, 0, 110, 0, [[0, "#1c2840"], [0.5, "#4b628c"], [1, "#1c2840"]]);
        redondo(x, 0, 0, 110, 170, 24); x.fill();
        x.fillStyle = "#050b17"; redondo(x, 16, 36, 78, 116, 18); x.fill();
        x.fillStyle = "#ffd43b";
        for (var i = 0; i < 5; i++) { x.beginPath(); x.moveTo(8 + i * 22, 8); x.lineTo(20 + i * 22, 8); x.lineTo(12 + i * 22, 26); x.lineTo(0 + i * 22, 26); x.closePath(); x.fill(); }
        return c;
    }

    function pintarBanda() {
        var c = lienzo(96, 84), x = c.getContext("2d");
        x.fillStyle = degradado(x, 0, 0, 0, 84, [[0, "#3a4253"], [0.5, "#272d3a"], [1, "#1b202b"]]);
        x.fillRect(0, 0, 96, 84);
        x.fillStyle = "rgba(255,255,255,0.08)"; x.fillRect(0, 0, 96, 3);
        x.strokeStyle = "#4a5468"; x.lineWidth = 5;
        x.beginPath(); x.moveTo(30, 8); x.lineTo(14, 42); x.lineTo(30, 76); x.stroke();
        x.strokeStyle = "rgba(0,0,0,0.5)"; x.lineWidth = 2; x.beginPath(); x.moveTo(78, 0); x.lineTo(78, 84); x.stroke();
        return c;
    }

    // ------------------------------------------------------------------ escena

    function Escena() { Phaser.Scene.call(this, { key: "estacion-tolva" }); }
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
            var terminar = function () { if (hecho) return; hecho = true; if (fin) { try { fin(); } catch (e) { console.error("[Estación] tween", e); } } resolve(); };
            c.onComplete = terminar;
            var t = self.tweens.add(c);
            var plazo = (Number(c.duration) || 0) * (c.yoyo ? 2 : 1) * ((c.repeat || 0) + 1) + (Number(c.delay) || 0) + (Number(c.hold) || 0) + 600;
            setTimeout(function () {
                if (hecho) return;
                try { t.remove(); } catch (e) { /* ya terminó */ }
                obj.forEach(function (o, i) {
                    if (!o) return;
                    Object.keys(c).forEach(function (p) { if (NO_PROPS[p]) return; if (c.yoyo) o[p] = ini[i][p]; else if (typeof c[p] === "number") o[p] = c[p]; });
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

    P.create = function () {
        escena = this;
        var self = this;
        G.claves().forEach(function (k) { if (!self.textures.exists(k)) self.textures.addCanvas(k, G.lienzo(k)); });
        this.t = 0;
        this.estado = "inicio";
        this.entradaOn = false;
        this.demoActiva = false;
        this.demoCancel = false;
        this.ayudaAuto = true;
        this.pausado = false;
        this.tQuieto = 0;
        this.parts = [];
        this.objs = [];
        this.props = [];
        this.etiquetas = [];
        this.puntero = null;
        this.estadoReto = null;
        this.mec = "arrastrar";
        this.mecS = {};
        this.coleccion = [];
        this.colorNivel = 0x3bc9db;
        this.amb = { ilum: 0, flash: null, fiesta: 0, velBanda: 18, modLuz: { suave: 0, liso: 0, rugoso: 0 } };
        this.barrera = null;
        this.pulso = null;
        this.zocalos = [];

        // fondo y piezas fijas
        this.lienzoTex("est-fondo", pintarFondo());
        this.lienzoTex("est-tolva-atras", pintarTolvaAtras());
        this.lienzoTex("est-tolva-frente", pintarTolvaFrente());
        L.engranajes.forEach(function (e, i) { self.lienzoTex("est-engr-" + i, pintarEngranaje(e.r, e.d, i % 2 ? 0xffd43b : 0x8fa9cf)); });
        this.lienzoTex("est-aro", pintarAroLupa());
        this.lienzoTex("est-tunel", pintarTunel());
        this.lienzoTex("est-banda", pintarBanda());
        ["suave", "liso", "rugoso"].forEach(function (t) { self.lienzoTex("est-mod-" + t, pintarModuloMini(t)); });

        this.add.image(0, 0, "est-fondo").setOrigin(0, 0).setDepth(0);
        this.gMon = this.add.graphics().setDepth(2);
        this.gLuces = this.add.graphics().setDepth(3);
        // motas del aire
        this.motas = [];
        for (var i = 0; i < 14; i++) this.motas.push({ im: this.img("punto", Math.random() * W, 240 + Math.random() * 340, 0.35 + Math.random() * 0.4).setDepth(4).setAlpha(0.25).setTint(0x99e9f2), v: 6 + Math.random() * 12, f: Math.random() * 6 });

        // módulos apagados de la estación
        this.minis = {
            rugoso: this.add.image(110, 640, "est-mod-rugoso").setDepth(6).setScale(0.86),
            suave: this.add.image(278, 636, "est-mod-suave").setDepth(6).setScale(0.86),
            liso: this.add.image(1004, 636, "est-mod-liso").setDepth(6).setScale(0.86)
        };
        this.textoMini = {
            rugoso: this.texto(110, 659, "RUGOSO", 13, "#ffffff", "#5c3a1a").setDepth(7),
            suave: this.texto(278, 659, "SUAVE", 13, "#ffffff", "#0b3d6e").setDepth(7),
            liso: this.texto(1004, 659, "LISO", 13, "#ffffff", "#1c4f80").setDepth(7)
        };
        this.gMinis = this.add.graphics().setDepth(7);
        // consola de estado a la derecha
        this.gConsola = this.add.graphics().setDepth(6);

        // Tolva Áspera: engranajes detrás, aro y boca, el material que entra, la cara delantera, rodillos y luces
        this.gAire = this.add.graphics().setDepth(18);
        this.engranajes = L.engranajes.map(function (e, i) { return self.add.image(e.x, e.y, "est-engr-" + i).setDepth(17).setAlpha(0); });
        this.tolva = {
            atras: this.add.image(L.tolva.x, 720, "est-tolva-atras").setOrigin(0.5, 0).setDepth(20).setAlpha(0),
            frente: this.add.image(L.tolva.x, 720, "est-tolva-frente").setOrigin(0.5, 0).setDepth(24).setAlpha(0),
            y: 720, a: 0, golpe: -9, sacude: -9, verde: -9, rojo: -9, fiesta: 0, activo: false, hover: 0, hoverObj: 0,
            giro: 0, vel: 0.6, velObj: 0.6, friccion: 0, friccionObj: 0
        };
        this.tolva.im = this.tolva.atras;
        this.tolvaNombre = this.texto(L.tolva.x, 720, "TOLVA ÁSPERA", 18, "#ffffff", "#1b4d2a").setDepth(25).setAlpha(0);
        this.tolvaFric = this.texto(L.tolva.x, 720, "FRICCIÓN", 10, "#d0ebff", "#0f1a2e").setDepth(25).setAlpha(0);
        this.gMod = this.add.graphics().setDepth(26);
        this.nZoc = 3;

        // cinta mecánica
        this.banda = this.add.tileSprite(L.banda.x, L.banda.y, L.banda.w, L.banda.h, "est-banda").setDepth(10);
        this.gCinta = this.add.graphics().setDepth(11);
        this.tuneles = [this.add.image(L.cinta.x0 + 40, 150, "est-tunel").setDepth(55).setVisible(false), this.add.image(L.cinta.x1 - 40, 150, "est-tunel").setDepth(55).setVisible(false).setFlipX(true)];
        this.persiana = { a: 0, g: this.add.graphics().setDepth(56) };

        // brazo robótico
        this.gBrazo = this.add.graphics().setDepth(38);
        this.gPinza = this.add.graphics().setDepth(62);
        this.B = { cx: L.reposo.x, px: L.reposo.x, py: L.reposo.y, modo: "reposo", obj: null, iman: 0, imanObj: 0, vib: null, vibHasta: 0, jx: 0, jy: 0, garra: 0, prensa: false };

        // lupa térmica/táctil
        this.crearLupa();

        // efectos
        this.gFx = this.add.graphics().setDepth(75);
        this.gAyuda = this.add.graphics().setDepth(76);

        this.input.on("pointerdown", function (p) { self.bajar(p.worldX, p.worldY, p.id, false); });
        this.input.on("pointermove", function (p) { self.mover(p.worldX, p.worldY, p.id); });
        this.input.on("pointerup", function (p) { self.subir(p.worldX, p.worldY, p.id); });
        // soltar fuera del lienzo (franjas de la tableta 4:3) también suelta el material
        this.input.on("pointerupoutside", function (p) { self.subir(p.worldX, p.worldY, p.id); });
        this.input.on("gameout", function () { if (self.puntero && !self.puntero.demo) self.subir(self.puntero.ux || 640, self.puntero.uy || 360, self.puntero.id); });
        // si la pestaña pierde el foco con el dedo puesto, no queda un agarre colgado
        var soltarTodo = function () { if (self.puntero && !self.puntero.demo) self.subir(self.puntero.ux || self.puntero.x0, self.puntero.uy || self.puntero.y0, self.puntero.id); };
        window.addEventListener("blur", soltarTodo);
        document.addEventListener("visibilitychange", function () { if (document.hidden) soltarTodo(); });

        if (espera) { var r = espera; espera = null; r(true); }
    };

    // ------------------------------------------------------------------ lupa

    P.crearLupa = function () {
        var ct = this.textures.createCanvas("est-lente-viva", 240, 240);
        this.LU = {
            x: L.dock.x, y: L.dock.y, s: 0.42, tex: ct, ctx: ct.getContext ? ct.getContext() : ct.context,
            pat: null, tipo: null, t0: 0, hasta: 0, activa: false, sobre: null,
            cont: this.add.container(L.dock.x, L.dock.y).setDepth(70)
        };
        var vidrio = this.add.image(0, 0, "est-lente-viva");
        vidrio.setDisplaySize(204, 204);
        var aro = this.add.image(0, 0, "est-aro").setOrigin(110 / 300, 110 / 300);
        this.LU.brillo = this.img("resplandor", 0, 0, 0.95).setTint(0x66d9e8).setAlpha(0);
        this.LU.cont.add([this.LU.brillo, vidrio, aro]);
    };

    /** La lupa vuela desde su base hasta el material y muestra su superficie ampliada. */
    P.lupaMostrar = function (o, x, y) {
        var LU = this.LU;
        LU.pat = this.patronDe(o);
        LU.tipo = o.reaccion;
        LU.t0 = this.t;
        LU.activa = true;
        LU.hasta = this.t + 2.8;
        this.lupaIr(x, y, 1, 280, "Back.easeOut");
        sonar("escaneo");
    };
    P.lupaAlDock = function () {
        var LU = this.LU;
        if (!LU || (!LU.activa && LU.x === L.dock.x && LU.y === L.dock.y)) return;
        LU.activa = false;
        LU.pat = null;
        LU.sobre = null;
        this.lupaIr(L.dock.x, L.dock.y, 0.42, 360);
    };
    /** Mueve la lupa; un movimiento nuevo (o el dedo) anula el anterior. */
    P.lupaIr = function (x, y, s, ms, ease) {
        var LU = this.LU, self = this, tk = this.lupaTk = (this.lupaTk || 0) + 1, x0 = LU.x, y0 = LU.y, s0 = LU.s;
        return this.anim(ms, function (p) { if (tk !== self.lupaTk) return; LU.x = lerp(x0, x, p); LU.y = lerp(y0, y, p); LU.s = lerp(s0, s, p); }, ease);
    };
    P.patronDe = function (o) {
        if (!S.pats[o.id]) S.pats[o.id] = patron(o.reaccion, o.color, o.id.length * 97 + o.id.charCodeAt(0));
        return S.pats[o.id];
    };

    /** Pinta el vidrio de la lupa en cada cuadro: superficie ampliada que se mueve según su textura y la línea térmica. */
    P.pintarLente = function () {
        var LU = this.LU, x = LU.ctx;
        if (!x) return;
        var t = this.t, c = 120, rad = 112;
        x.setTransform(1, 0, 0, 1, 0, 0);
        x.clearRect(0, 0, 240, 240);
        x.save();
        x.beginPath(); x.arc(c, c, rad, 0, Math.PI * 2); x.clip();
        if (!LU.pat) {
            x.fillStyle = "#0a2340"; x.fillRect(0, 0, 240, 240);
            x.strokeStyle = "rgba(102,217,232,0.35)"; x.lineWidth = 1.5;
            var off = (t * 20) % 24;
            for (var g = -24; g < 264; g += 24) { x.beginPath(); x.moveTo(g + off, 0); x.lineTo(g + off, 240); x.stroke(); x.beginPath(); x.moveTo(0, g + off); x.lineTo(240, g + off); x.stroke(); }
        } else {
            var e = t - LU.t0, sx = 1, sy = 1, ox = 0, oy = 0, rot = 0, z = 1.2, tipo = LU.tipo;
            if (tipo === "algodon") { var k = Math.max(0, Math.sin(e * 2.6)); sy = 1 - 0.14 * k; sx = 1 + 0.06 * k; ox = Math.sin(e * 0.7) * 14; }
            else if (tipo === "esponja") { var k2 = (Math.sin(e * 1.6) + 1) / 2; sy = 1 - 0.2 * k2; sx = 1 + 0.08 * k2; }
            else if (tipo === "peluche") { ox = Math.sin(e * 2.2) * 10; rot = Math.sin(e * 1.8) * 0.05; }
            else if (tipo === "seda" || tipo === "tela" || tipo === "pluma") { ox = Math.sin(e * 1.2) * 26; oy = Math.cos(e * 0.9) * 10; rot = Math.sin(e) * 0.04; }
            else if (tipo === "lija") { ox = (Math.random() - 0.5) * 5; oy = (Math.random() - 0.5) * 5; }
            else if (tipo === "carton") { ox = Math.sin(e * 0.6) * 10; oy = -20; z = 1.1; }
            else { ox = Math.sin(e * 22) * 2; z = 1.25 + Math.sin(e * 1.5) * 0.05; }
            x.translate(c + ox, c + oy); x.rotate(rot); x.scale(sx * z, sy * z);
            x.drawImage(LU.pat, -200, -200);
            x.setTransform(1, 0, 0, 1, 0, 0);
            // microdetalles por textura
            var r = azar(Math.floor(t * 9) + 1), i;
            if (tipo === "lija" || tipo === "piedra" || tipo === "corteza") {
                for (i = 0; i < 16; i++) { var gx = 20 + r() * 200, gy = 20 + r() * 200, gs = 2 + r() * 4; x.fillStyle = "rgba(255,255,230," + (0.5 + r() * 0.5) + ")"; x.fillRect(gx - gs, gy - 0.8, gs * 2, 1.6); x.fillRect(gx - 0.8, gy - gs, 1.6, gs * 2); }
            } else if (tipo === "carton") {
                // reflejo plano que pasa despacio: nada que raspe
                var cxr = ((e * 60) % 360) - 60;
                x.fillStyle = "rgba(255,255,255,0.12)"; x.fillRect(cxr, 0, 50, 240);
            } else if (tipo === "seda" || tipo === "tela") {
                var bx = ((e * 110) % 400) - 80;
                var gr = x.createLinearGradient(bx, 0, bx + 80, 240); gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.5, "rgba(255,255,255,0.45)"); gr.addColorStop(1, "rgba(255,255,255,0)");
                x.fillStyle = gr; x.fillRect(0, 0, 240, 240);
            } else {
                // motitas de pelusa que flotan despacio (puntos difusos, no trazos)
                for (i = 0; i < 8; i++) {
                    var fy = 240 - ((e * 18 + i * 33) % 260), fx = 30 + ((i * 53) % 180) + Math.sin(e * 1.2 + i) * 12, fr = 4 + (i % 3) * 2;
                    var mg = x.createRadialGradient(fx, fy, 0, fx, fy, fr);
                    mg.addColorStop(0, "rgba(255,255,255,0.7)"); mg.addColorStop(1, "rgba(255,255,255,0)");
                    x.fillStyle = mg; x.beginPath(); x.arc(fx, fy, fr, 0, 6.3); x.fill();
                }
            }
        }
        // línea térmica que recorre la superficie
        var ly = ((t * 80) % 260) - 10;
        var gl = x.createLinearGradient(0, ly - 14, 0, ly + 14);
        gl.addColorStop(0, "rgba(255,146,43,0)"); gl.addColorStop(0.5, "rgba(255,212,59,0.5)"); gl.addColorStop(1, "rgba(59,201,219,0)");
        x.fillStyle = gl; x.fillRect(0, ly - 14, 240, 28);
        // viñeta del vidrio
        var vg = x.createRadialGradient(c - 30, c - 30, 20, c, c, rad);
        vg.addColorStop(0, "rgba(255,255,255,0.12)"); vg.addColorStop(0.75, "rgba(255,255,255,0)"); vg.addColorStop(1, "rgba(10,30,60,0.55)");
        x.fillStyle = vg; x.fillRect(0, 0, 240, 240);
        x.restore();
        if (LU.tex.refresh) LU.tex.refresh();
    };

    // ------------------------------------------------------------------ objetos

    P.crearObjeto = function (id, x, y) {
        var inf = S.objetos[id] || {};
        var key = "obj-" + id;
        if (!this.textures.exists(key)) { console.warn("[Estación] sin dibujo para", id); return null; }
        var reac = REAC[inf.reaccion] ? inf.reaccion : (inf.clase === "aspero" ? "lija" : "algodon");
        var o = {
            id: id, clase: inf.clase, nombre: inf.nombre || id, frase: inf.frase || "", reaccion: reac, color: inf.color || "#ffffff",
            x: x, y: y, home: { x: x, y: y }, estado: "cinta", golpe: null, lift: 0, vivo: true, s: 1, a: 1, rot: 0,
            esx: 1, esy: 1, jx: 0, jy: 0, oculto: false, visto: false, mirar: 0
        };
        o.cont = this.add.container(x, y).setDepth(40);
        o.sombra = this.img("sombra", 0, 54, 0.6).setAlpha(0.5);
        o.img = this.add.image(0, 0, key);
        o.img.setDisplaySize(TAM, TAM);
        o.base = o.img.scaleX;
        o.cont.add([o.sombra, o.img]);
        this.objs.push(o);
        return o;
    };
    P.quitarObjeto = function (o) { o.vivo = false; if (o.cont) o.cont.destroy(); var i = this.objs.indexOf(o); if (i >= 0) this.objs.splice(i, 1); };
    P.limpiarObjs = function () { var self = this; this.objs.slice().forEach(function (o) { self.quitarObjeto(o); }); this.etiquetas.forEach(function (t) { t.destroy(); }); this.etiquetas = []; };
    P.objPorId = function (id) { for (var i = 0; i < this.objs.length; i++) if (this.objs[i].id === id && this.objs[i].vivo) return this.objs[i]; return null; };
    P.objCerca = function (x, y, r, estados) {
        var mejor = null, md = r;
        this.objs.forEach(function (o) {
            if (!o.vivo || (estados && estados.indexOf(o.estado) < 0)) return;
            var d = dist(x, y, o.x, o.y);
            if (d < md) { md = d; mejor = o; }
        });
        return mejor;
    };
    P.golpe = function (o) { o.golpe = { tipo: REAC[o.reaccion].golpe, t0: this.t }; };

    /** Deformación por textura después de tocar. */
    function deformar(g, e) {
        var k;
        if (!g || e > 2.4) return null;
        switch (g.tipo) {
            case "aplasta": k = Math.exp(-e * 3); return { sx: 1 + 0.12 * k * Math.abs(Math.cos(e * 8)), sy: 1 - 0.26 * k * Math.abs(Math.cos(e * 8)), rot: 0, jx: 0 };
            case "esponja": k = e < 0.25 ? e / 0.25 : Math.exp(-(e - 0.25) * 1.5); return { sx: 1 + 0.16 * k, sy: 1 - 0.34 * k, rot: 0, jx: 0 };
            case "pelitos": k = Math.exp(-e * 2.2); return { sx: 1, sy: 1 + 0.05 * k * Math.sin(e * 22), rot: 0.1 * k * Math.sin(e * 16), jx: 0 };
            case "onda": k = Math.exp(-e * 2); return { sx: 1 + 0.06 * k * Math.sin(e * 12 + 1), sy: 1, rot: 0.14 * k * Math.sin(e * 9), jx: 0 };
            case "raspa": k = e < 0.7 ? 1 : 0; return { sx: 1, sy: 1, rot: 0, jx: (Math.random() - 0.5) * 8 * k, jy: (Math.random() - 0.5) * 4 * k };
            default: k = Math.exp(-e * 6); return { sx: 1, sy: 1 - 0.05 * k, rot: 0, jx: Math.sin(e * 60) * 4 * k };
        }
    }

    P.pintarObjetos = function () {
        var self = this, t = this.t;
        this.objs.forEach(function (o) {
            if (!o.vivo) return;
            var d = deformar(o.golpe, t - (o.golpe ? o.golpe.t0 : 0)) || { sx: 1, sy: 1, rot: 0, jx: 0 };
            if (!d.jy) d.jy = 0;
            var vx = 0, vy = 0;
            if (self.B.obj === o) { vx = self.B.jx; vy = self.B.jy; }
            o.cont.x = o.x + d.jx + vx + o.jx;
            o.cont.y = o.y - o.lift + d.jy + vy + o.jy;
            o.cont.setAlpha(o.a);
            if (self.mec === "cinta" && (o.estado === "cinta" || o.estado === "tocado")) o.cont.setVisible(o.x > L.cinta.x0 + 34 && o.x < L.cinta.x1 - 34); else o.cont.setVisible(true);
            var sx = d.sx * o.esx * o.s, sy = d.sy * o.esy * o.s;
            o.img.setScale(o.base * sx, o.base * sy);
            // lo aplastado se apoya en su base
            o.img.y = (1 - sy) * TAM * 0.45;
            o.img.rotation = d.rot + o.rot;
            o.sombra.setAlpha(0.5 * clamp(1 - o.lift / 160, 0.2, 1));
            o.sombra.y = 54 + o.lift;
            if (o.capsula) { o.capsula.setAlpha(o.capA); o.capsula.y = -8 - o.capLift; o.img.setAlpha(1 - o.capA * 0.98); }
            if (o.ojo) o.ojo.setAlpha(o.visto && !o.revelado ? 0.85 + Math.sin(t * 4) * 0.15 : 0);
        });
    };

    /** Explorar: reacción de la textura, sonido, partículas, la lupa y la pinza que se acerca. */
    P.explorar = function (o, demo, lupa) {
        this.golpe(o);
        var R2 = REAC[o.reaccion];
        sonar(R2.sonido, 0.8);
        this.partTextura(o, 7);
        if (lupa !== false) this.lupaMostrar(o, clamp(o.x, 170, 1110), 338);
        this.B.vib = R2.vib;
        this.B.vibHasta = this.t + 1.4;
        if (!demo) emitir("toca", info(o));
    };
    P.partTextura = function (o, n) {
        var p = REAC[o.reaccion].parti, col = colorNum(o.color);
        if (p === "motas") this.chispas(o.x, o.y, n, "mota", [0xffffff, 0xe7f5ff, col], { vel: 90, g: -40, vida: 1.1, s: 0.3 });
        else if (p === "burbujas") this.chispas(o.x, o.y, n, "burbuja", [0xffffff, 0xfff3bf], { vel: 100, g: -60, vida: 1.2, s: 0.45 });
        else if (p === "destellos" || p === "brillos") this.chispas(o.x, o.y, n, "chispa", [0xffffff, 0xffe066, col], { vel: 120, g: 0, vida: 0.9, s: 0.32, giro: 4 });
        else if (p === "polvo") this.chispas(o.x, o.y + 20, n, "mota", [0xe8c39e, 0xffe8cc, col], { vel: 60, g: 60, vida: 0.9, s: 0.18 });
        else if (p === "granos") this.chispas(o.x, o.y, n + 4, "grano", [0xc98548, 0x7c4a1e, 0xffe8cc], { vel: 200, g: 500, vida: 0.8, s: 1 });
        else this.chispas(o.x, o.y, n, "piedrita", [0x868e96, 0xadb5bd, col], { vel: 180, g: 520, vida: 0.9, s: 0.5 });
    };

    // ------------------------------------------------------------------ brazo robótico

    P.brazoSigue = function (o, explorando) {
        var B = this.B;
        this.brazoTk = (this.brazoTk || 0) + 1;
        B.modo = "sigue"; B.obj = o; B.imanObj = 1; B.vib = REAC[o.reaccion].vib; B.vibHasta = explorando ? this.t + 1.4 : 1e9;
        sonar("iman");
    };
    P.brazoSuelta = function () { var B = this.B; this.brazoTk = (this.brazoTk || 0) + 1; B.modo = "reposo"; B.obj = null; B.imanObj = 0; B.vib = null; B.prensa = false; };
    /** Lleva la pinza a x, y en ms (modo automático). */
    P.brazoA = function (x, y, ms) {
        var B = this.B;
        var self = this, tk = this.brazoTk = (this.brazoTk || 0) + 1, x0 = B.px, y0 = B.py;
        B.modo = "auto";
        sonar("servo");
        return this.anim(ms || 400, function (p) { if (tk !== self.brazoTk) return; B.px = lerp(x0, x, p); B.py = lerp(y0, y, p); });
    };

    P.actualizarBrazo = function (dt) {
        var B = this.B, t = this.t;
        if (B.modo === "sigue" && B.obj) {
            var tx = B.obj.x, ty = B.obj.y - B.obj.lift - 66 + (1 - B.obj.esy * B.obj.s) * TAM * 0.9;
            var k = 1 - Math.exp(-dt * 24);
            B.px = lerp(B.px, tx, k); B.py = lerp(B.py, ty, k);
        } else if (B.modo === "reposo") {
            var k2 = 1 - Math.exp(-dt * 3.5);
            B.px = lerp(B.px, L.reposo.x, k2); B.py = lerp(B.py, L.reposo.y + Math.sin(t * 1.3) * 6, k2);
        }
        B.cx = lerp(B.cx, B.px, 1 - Math.exp(-dt * 6));
        B.iman = lerp(B.iman, B.imanObj, 1 - Math.exp(-dt * 10));
        B.garra = lerp(B.garra, B.obj ? 1 : 0, 1 - Math.exp(-dt * 12));
        var activa = B.vib && t < B.vibHasta, fuerte = B.vibHasta < 1e8 ? 1 : 0.55;
        if (activa && B.vib === "raspa") { B.jx = (Math.random() - 0.5) * 7 * fuerte; B.jy = (Math.random() - 0.5) * 3 * fuerte; }
        else if (activa && B.vib === "golpe") { var q = Math.floor(t * 12) % 2 ? 1 : -1; B.jx = q * 2.5 * fuerte; B.jy = 0; }
        else if (activa && B.vib === "suave") { B.jx = Math.sin(t * 5) * 1.5; B.jy = Math.sin(t * 3.4) * 2.5; }
        else { B.jx = 0; B.jy = 0; }
    };

    P.pintarBrazo = function () {
        var g = this.gBrazo, gp = this.gPinza, B = this.B, t = this.t, ry = L.rail.y;
        g.clear(); gp.clear();
        var hx = B.px + B.jx, hy = B.py + B.jy;
        // tubo telescópico (tres tramos) del carro a la muñeca
        var x0 = B.cx, y0 = ry + 22, x1 = hx, y1 = hy - 34;
        var largo = Math.max(1, dist(x0, y0, x1, y1));
        var anchos = [26, 20, 14], cols = [0x4a5f86, 0x7d93bd, 0xc5d3ea];
        for (var s = 0; s < 3; s++) {
            var a = s / 3 - (s ? 0.05 : 0), b = Math.min(1, (s + 1) / 3 + 0.04);
            var ax = lerp(x0, x1, a), ay = lerp(y0, y1, a), bx = lerp(x0, x1, b), by = lerp(y0, y1, b);
            g.lineStyle(anchos[s] + 4, 0x16213a, 1); g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.strokePath();
            g.lineStyle(anchos[s], cols[s], 1); g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.strokePath();
            g.lineStyle(3, 0xffffff, 0.35); g.beginPath(); g.moveTo(ax - 4, ay); g.lineTo(bx - 4, by); g.strokePath();
            g.fillStyle(0x16213a, 1); g.fillCircle(bx, by, anchos[s] / 2 + 3);
            g.fillStyle(0xffd43b, 1); g.fillCircle(bx, by, 3);
        }
        // cable en espiral al costado
        g.lineStyle(3, 0xff922b, 0.9); g.beginPath();
        for (var i = 0; i <= 24; i++) {
            var p = i / 24, cxl = lerp(x0, x1, p) + 16 + Math.sin(p * largo / 9) * 5, cyl = lerp(y0, y1, p);
            if (i) g.lineTo(cxl, cyl); else g.moveTo(cxl, cyl);
        }
        g.strokePath();
        // carro en el riel
        var luz = this.colorNivel;
        g.fillStyle(0x0d1730, 0.5); g.fillRoundedRect(B.cx - 50, ry - 14, 100, 46, 12);
        g.fillStyle(0x2b3a55, 1); g.fillRoundedRect(B.cx - 48, ry - 16, 96, 42, 12);
        g.fillStyle(0x4a6fa5, 1); g.fillRoundedRect(B.cx - 40, ry - 10, 80, 14, 7);
        for (var l = 0; l < 3; l++) { var on = (Math.floor(t * 4) + l) % 3 === 0; g.fillStyle(on ? luz : 0x1b2a44, 1); g.fillCircle(B.cx - 22 + l * 22, ry + 14, 5); }
        // muñeca y pinza electromagnética
        var ci = B.obj ? COLOR_IMAN[REAC[B.obj.reaccion].vib] : COLOR_IMAN.suave;
        if (B.vib && this.t < B.vibHasta && !B.obj) ci = COLOR_IMAN[B.vib];
        gp.fillStyle(0x495057, 1); gp.fillRoundedRect(hx - 18, hy - 46, 36, 18, 6);
        gp.fillStyle(0xd9480f, 1); for (var k = 0; k < 4; k++) gp.fillRect(hx - 22, hy - 32 + k * 4, 44, 2.5);
        gp.fillStyle(0x343a40, 1); gp.fillEllipse(hx, hy - 12, 72, 22);
        gp.fillStyle(0x868e96, 1); gp.fillEllipse(hx, hy - 16, 60, 10);
        if (B.iman > 0.03) {
            gp.fillStyle(ci, 0.55 * B.iman); gp.fillEllipse(hx, hy - 8, 66, 14);
            for (var q = 0; q < 3; q++) {
                var f = (t * 1.6 + q / 3) % 1, rr = 34 + f * 46;
                gp.lineStyle(3, ci, B.iman * (1 - f) * 0.7);
                gp.strokeEllipse(hx, hy + 4 + f * 10, rr * 2, rr * 0.6);
            }
        }
        // garras: se cierran al sujetar
        var gc = B.garra;
        [-1, 1].forEach(function (sd) {
            gp.lineStyle(8, 0x212529, 1); gp.beginPath();
            gp.moveTo(hx + sd * 30, hy - 14); gp.lineTo(hx + sd * (44 - 10 * gc), hy + 8); gp.lineTo(hx + sd * (34 - 14 * gc), hy + 26);
            gp.strokePath();
            gp.fillStyle(ci, 0.9); gp.fillCircle(hx + sd * (34 - 14 * gc), hy + 26, 4);
        });
    };

    // ------------------------------------------------------------------ cinta, módulo y fondo vivos

    P.ponerColor = function (hex) { this.colorNivel = colorNum(hex || "#3bc9db"); };

    P.pintarCinta = function (dt) {
        var g = this.gCinta, t = this.t, col = this.colorNivel;
        this.banda.tilePositionX += this.amb.velBanda * dt;
        g.clear();
        // tira de luz bajo la banda y compartimentos iluminados
        g.fillStyle(col, 0.35 + 0.15 * Math.sin(t * 2)); g.fillRect(L.cinta.x0 + 30, 194, L.cinta.x1 - L.cinta.x0 - 60, 5);
        if (this.mec !== "cinta") {
            (this.puestos || []).forEach(function (x, i) {
                g.fillStyle(col, 0.16 + 0.06 * Math.sin(t * 3 + i)); g.fillEllipse(x, 184, 130, 26);
                g.lineStyle(2, col, 0.5); g.strokeEllipse(x, 184, 130, 26);
            });
        } else {
            // flechas de avance
            for (var i = 0; i < 9; i++) {
                var ax = L.cinta.x1 - 90 - ((i * 120 + t * this.amb.velBanda) % 1000);
                g.fillStyle(col, 0.35); g.fillTriangle(ax, 188, ax + 14, 181, ax + 14, 195);
            }
        }
        // luces del riel del techo
        for (var k = 0; k < 20; k++) {
            var on = (Math.floor(t * 6) - k + 40) % 10 === 0;
            g.fillStyle(on ? col : 0x2c3e66, on ? 1 : 0.8); g.fillCircle(70 + k * 60, L.rail.y + 2, 3.5);
        }
        // persianas que cierran la cinta al cambiar de nivel
        var pa = this.persiana.a, pg = this.persiana.g;
        pg.clear();
        if (pa > 0.01) {
            var ancho = (L.cinta.x1 - L.cinta.x0) / 2 * pa;
            [[L.cinta.x0, 1], [L.cinta.x1, -1]].forEach(function (lado) {
                var x0 = lado[1] > 0 ? lado[0] : lado[0] - ancho;
                pg.fillStyle(0x3d4f72, 1); pg.fillRect(x0, L.cinta.y0 + 6, ancho, L.cinta.y1 - L.cinta.y0 - 12);
                pg.lineStyle(2, 0x9fb4d6, 0.7);
                for (var s = 0; s < ancho; s += 22) { pg.beginPath(); pg.moveTo(x0 + s, L.cinta.y0 + 8); pg.lineTo(x0 + s, L.cinta.y1 - 8); pg.strokePath(); }
            });
            pg.fillStyle(0xffd43b, pa); pg.fillRect(640 - 4, L.cinta.y0 + 6, 8, L.cinta.y1 - L.cinta.y0 - 12);
        }
    };

    /** La Tolva Áspera viva: sube al entrar, rebota al recibir, se sacude al rechazar; rodillos, luces, medidor y zócalos. */
    P.pintarModulo = function (dt) {
        var g = this.gMod, ga = this.gAire, t = this.t, c = this.tolva, self = this;
        var e = t - c.golpe, hund = e < 1 ? Math.exp(-e * 4) * Math.sin(e * 14) : 0;
        var es = t - c.sacude, sx = es < 0.6 ? Math.sin(es * 46) * 6 * (1 - es / 0.6) : 0;
        var ev = t - c.verde, kv = ev < 1.3 ? 1 - ev / 1.3 : 0;
        var er = t - c.rojo, kr = er < 1.3 ? 1 - er / 1.3 : 0;
        var fiesta = this.amb.fiesta > 0 || c.fiesta > 0;
        var dy = c.y - L.tolva.y + hund * 5, X = L.tolva.x + sx;
        c.atras.x = X; c.frente.x = X;
        c.atras.y = c.y + hund * 5; c.frente.y = c.atras.y;
        c.atras.setAlpha(c.a); c.frente.setAlpha(c.a);
        this.tolvaNombre.setPosition(X, c.atras.y + 178).setAlpha(c.a);
        this.tolvaFric.setPosition(X + 166, c.atras.y + 204).setAlpha(c.a);
        c.hover = lerp(c.hover, c.hoverObj || 0, 1 - Math.exp(-dt * 10));
        // rodillos: giran despacio, rápido al triturar, se frenan al rechazar
        var velObj = c.velObj;
        if (c.hover > 0.2) velObj = Math.max(velObj, 1.6);
        if (fiesta) velObj = 5 * (Math.floor(t * 1.5) % 2 ? 1 : -1);
        c.vel = lerp(c.vel, velObj, 1 - Math.exp(-dt * 5));
        c.giro += c.vel * dt * 2.4;
        // medidor de fricción: solo responde después de clasificar (no adelanta la respuesta)
        c.friccion = lerp(c.friccion, c.friccionObj + Math.sin(t * 3) * 0.02, 1 - Math.exp(-dt * 4));
        this.engranajes.forEach(function (im, i) {
            var ge = L.engranajes[i];
            im.setAlpha(c.a * (self.mec === "prensa" ? 0.3 : 1)); im.y = ge.y + dy; im.x = ge.x + sx * 0.5;
            im.rotation += (i % 2 ? -1 : 1) * c.vel * dt * (46 / ge.r) * (i < 2 ? 1 : -1);
        });
        ga.clear();
        g.clear();
        if (c.a < 0.02) return;
        // halo detrás de la tolva (verde al aceptar o celebrar, rojo suave al rechazar)
        var halo = Math.max(kv, fiesta ? 0.6 + 0.3 * Math.sin(t * 6) : 0);
        if (halo > 0.01) { ga.fillStyle(0x69db7c, 0.22 * halo * c.a); ga.fillEllipse(X, 560 + dy, 640, 300); }
        if (kr > 0.01) { ga.fillStyle(0xff6b6b, 0.16 * kr * c.a); ga.fillEllipse(X, 560 + dy, 600, 280); }
        // boca: brillo de recepción
        var bv = L.bocaVis, by = bv.y + dy;
        if (c.hover > 0.02) { g.lineStyle(6, 0x69db7c, 0.65 * c.hover); g.strokeEllipse(X, by, bv.rx * 2 + 30 + Math.sin(t * 8) * 10, bv.ry * 2 + 26); g.fillStyle(0x69db7c, 0.12 * c.hover); g.fillEllipse(X, by, bv.rx * 2, bv.ry * 2); }
        if (kv > 0.01 || fiesta) { var kk = Math.max(kv, fiesta ? 0.7 : 0); g.fillStyle(0x8ce99a, 0.4 * kk); g.fillEllipse(X, by, bv.rx * 2, bv.ry * 2); g.lineStyle(5, 0xd3f9d8, 0.8 * kk); g.strokeEllipse(X, by, bv.rx * 2 + 12, bv.ry * 2 + 10); }
        if (kr > 0.01) { g.fillStyle(0xff8787, 0.3 * kr); g.fillEllipse(X, by, bv.rx * 2, bv.ry * 2); }
        // luces del aro delantero
        for (var i = 0; i < 8; i++) {
            var ang = Math.PI * (0.115 + i * 0.11), lx = X + Math.cos(ang) * (TV.rx - 4), ly = L.tolva.y + dy + TV.by + Math.sin(ang) * (TV.ry - 4);
            var col = (Math.floor(t * 5) + i) % 8 < 2 ? 0x69db7c : 0x2b5135;
            if (kv > 0 || fiesta) col = fiesta ? ((Math.floor(t * 8) + i) % 2 ? 0x69db7c : 0xd3f9d8) : 0x69db7c;
            if (kr > 0) col = Math.floor(t * 10) % 2 ? 0xff6b6b : 0x5c1a1a;
            g.fillStyle(col, 1); g.fillCircle(lx, ly, 4.5);
            if (col !== 0x2b5135) { g.fillStyle(col, 0.3); g.fillCircle(lx, ly, 10); }
        }
        // rodillos de fricción con estrías que giran en sentidos contrarios
        L.rodillos.forEach(function (ro, k) {
            var rx = ro.x + sx, ry = ro.y + dy, rr = ro.r, gir = c.giro * (k ? -1 : 1);
            g.fillStyle(0x16213a, 1); g.fillCircle(rx, ry, rr + 4);
            g.fillStyle(0x5c6f94, 1); g.fillCircle(rx, ry, rr);
            g.fillStyle(0x8fa9cf, 1); g.fillCircle(rx - 6, ry - 6, rr * 0.72);
            g.fillStyle(0x495a7c, 1); g.fillCircle(rx, ry, rr * 0.5);
            for (var q = 0; q < 10; q++) {
                var aq = gir + q * Math.PI / 5;
                g.lineStyle(5, 0x2b3852, 1); g.beginPath(); g.moveTo(rx + Math.cos(aq) * rr * 0.55, ry + Math.sin(aq) * rr * 0.55); g.lineTo(rx + Math.cos(aq) * (rr + 3), ry + Math.sin(aq) * (rr + 3)); g.strokePath();
            }
            g.fillStyle(kv > 0 || fiesta ? 0x69db7c : 0xffd43b, 1); g.fillCircle(rx, ry, 7);
            g.lineStyle(3, 0xffffff, 0.35); g.beginPath(); g.arc(rx, ry, rr - 5, 3.6, 4.8); g.strokePath();
            if (kv > 0.2) { g.lineStyle(4, 0x69db7c, kv); g.strokeCircle(rx, ry, rr + 6); }
        });
        // luces de funcionamiento (izquierda): encendido, actividad y rechazo
        var lz = L.luces;
        [[0x51cf66, 1], [0xffd43b, Math.floor(t * 3) % 2 ? 1 : 0.25], [0xff6b6b, kr > 0 ? (Math.floor(t * 10) % 2 ? 1 : 0.3) : 0.15]].forEach(function (lu, k) {
            g.fillStyle(lu[0], lu[1]); g.fillCircle(lz.x, lz.y - 18 + k * 18 + dy, 5.5);
            if (lu[1] > 0.5) { g.fillStyle(lu[0], 0.25); g.fillCircle(lz.x, lz.y - 18 + k * 18 + dy, 11); }
        });
        // medidor de fricción: arco verde→amarillo→naranja y aguja
        var md = L.medidor, mx = md.x + sx, my = md.y + dy;
        [[0x74c0fc, 1.0, 1.33], [0xffd43b, 1.33, 1.66], [0xff922b, 1.66, 2.0]].forEach(function (ar) { g.lineStyle(6, ar[0], 1); g.beginPath(); g.arc(mx, my, 20, Math.PI * ar[1], Math.PI * ar[2]); g.strokePath(); });
        var an = Math.PI * (1 + clamp(c.friccion, 0, 1));
        g.lineStyle(3, 0xffffff, 1); g.beginPath(); g.moveTo(mx, my); g.lineTo(mx + Math.cos(an) * 22, my + Math.sin(an) * 22); g.strokePath();
        g.fillStyle(0xffffff, 1); g.fillCircle(mx, my, 3.5);
        // zócalos de progreso (uno por material áspero del nivel) y su LED
        xsZocalos(this.nZoc).forEach(function (zx, i) {
            var lleno = !!self.zocalos[i], zy = L.yZocalo + dy;
            g.fillStyle(lleno ? 0x69db7c : 0x4a6fa5, 1); g.fillCircle(zx + sx, zy, 26);
            g.fillStyle(0x0f2a47, 1); g.fillCircle(zx + sx, zy, 21);
            if (lleno) { g.fillStyle(0x51cf66, 0.25 + 0.1 * Math.sin(t * 4 + i)); g.fillCircle(zx + sx, zy, 21); }
            var colL = lleno ? 0x51cf66 : 0x5c1a1a;
            if (fiesta) colL = (Math.floor(t * 8) + i) % 2 ? 0x51cf66 : 0xd3f9d8;
            g.fillStyle(0x0b1c3d, 1); g.fillCircle(zx + sx, L.yLed + dy, 7);
            g.fillStyle(colL, 1); g.fillCircle(zx + sx, L.yLed + dy, 5);
            if (lleno || fiesta) { g.fillStyle(colL, 0.35); g.fillCircle(zx + sx, L.yLed + dy, 11); }
        });
        if (c.fiesta > 0) c.fiesta = Math.max(0, c.fiesta - dt);
    };

    P.pintarFondoVivo = function (dt) {
        var g = this.gMon, gl = this.gLuces, t = this.t, col = this.colorNivel, il = this.amb.ilum;
        var fl = this.amb.flash, fe = fl ? t - fl.t0 : 9, fk = fe < 0.9 ? 1 - fe / 0.9 : 0;
        g.clear();
        // monitores: onda que responde a lo que pasa
        var self = this;
        L.monitores.forEach(function (m, k) {
            var colOnda = fk > 0 ? fl.color : col;
            g.fillStyle(colOnda, 0.08 + 0.2 * fk); g.fillRect(m.x - 70, m.y - 44, 140, 88);
            g.lineStyle(2.5, colOnda, 0.4 + 0.6 * il);
            g.beginPath();
            for (var i = 0; i <= 40; i++) {
                var px = m.x - 66 + i * 3.3, amp = 8 + 24 * fk + (self.puntero ? 8 : 0);
                var py = m.y - 6 + Math.sin(i * 0.45 + t * (4 + k)) * amp * Math.sin(i / 40 * Math.PI) + (fl && fl.color === 0xff6b6b && fk > 0 ? (Math.random() - 0.5) * 16 * fk : 0);
                if (i) g.lineTo(px, py); else g.moveTo(px, py);
            }
            g.strokePath();
            // barras de nivel
            for (var b = 0; b < 6; b++) { var hb = 6 + Math.abs(Math.sin(t * 3 + b + k)) * 16; g.fillStyle(col, 0.6 * il); g.fillRect(m.x - 60 + b * 22, m.y + 38 - hb, 14, hb); }
        });
        // luces de la pared (y destello verde o rojo al clasificar)
        gl.clear();
        for (var i = 0; i < 8; i++) {
            var lx = 100 + i * 154, ly = 236, on = (Math.floor(t * 2) + i) % 4 === 0;
            var cc = fk > 0 ? fl.color : on ? col : 0x2c3e66;
            gl.fillStyle(cc, (fk > 0 ? 0.9 : on ? 0.8 : 0.5) * (0.4 + 0.6 * il)); gl.fillCircle(lx, ly, 6);
            if (on || fk > 0) { gl.fillStyle(cc, 0.18 * il); gl.fillCircle(lx, ly, 16); }
        }
        if (fk > 0) { gl.fillStyle(fl.color, 0.1 * fk); gl.fillRect(0, 0, W, 600); }
        if (this.amb.fiesta > 0) { gl.fillStyle(CONFETI[Math.floor(t * 6) % CONFETI.length], 0.06); gl.fillRect(0, 0, W, 600); }
        // motas del aire, se apartan del dedo
        this.motas.forEach(function (m) {
            m.im.y -= m.v * dt; m.im.x += Math.sin(t + m.f) * 0.3;
            if (m.im.y < 230) { m.im.y = 590; m.im.x = Math.random() * W; }
        });
        // módulos apagados (se encienden en el final)
        var gm = this.gMinis; gm.clear();
        var luces = { rugoso: [110, 0xd9a066], suave: [278, 0x66d9e8], liso: [1004, 0x74c0fc] };
        Object.keys(luces).forEach(function (k) {
            var a = self.amb.modLuz[k], x = luces[k][0], c = luces[k][1];
            self.minis[k].setAlpha(0.55 + 0.45 * a);
            for (var j = 0; j < 3; j++) {
                var lit = a > 0.5 || (j === 0 && Math.floor(t * 1.5 + x) % 2 === 0);
                gm.fillStyle(lit ? c : 0x2c3e66, lit ? 1 : 0.6); gm.fillCircle(x - 26 + j * 26 + (k === "rugoso" ? 0 : 0), 692, 5);
            }
            if (a > 0.02) { gm.fillStyle(c, 0.25 * a); gm.fillEllipse(x, 600, 200 * a, 90 * a); }
        });
        // consola de estado (derecha abajo): pantallita con la textura del nivel
        var gc = this.gConsola; gc.clear();
        gc.fillStyle(0x24344f, 1); gc.fillRoundedRect(1092, 600, 150, 100, 14);
        gc.lineStyle(3, 0x7aa2d6, 1); gc.strokeRoundedRect(1092, 600, 150, 100, 14);
        gc.fillStyle(0x06121f, 1); gc.fillRoundedRect(1104, 612, 126, 60, 8);
        var pr = this.estadoReto ? R.progreso(this.estadoReto) : { n: 0, total: 4 };
        for (var s = 0; s < pr.total; s++) { gc.fillStyle(s < pr.n ? 0x51cf66 : 0x1b2a44, 1); gc.fillRoundedRect(1112 + s * 28, 630, 22, 24, 5); }
        gc.fillStyle(col, 0.8); gc.fillRect(1112, 618, 110 * ((t * 0.4) % 1), 4);
        gc.fillStyle(0xffd43b, 1); gc.fillCircle(1110 + (Math.floor(t * 3) % 4) * 38, 688, 5);
    };

    /** Barrera de luz roja (en el módulo o en un punto de la cinta) y pulsos de ayuda. */
    P.pintarFx = function () {
        var g = this.gFx, t = this.t;
        g.clear();
        var b = this.barrera;
        if (b) {
            var e = t - b.t0;
            if (e > 1.2) this.barrera = null;
            else {
                var a = e < 0.15 ? e / 0.15 : 1 - (e - 0.15) / 1.05;
                var x0 = b.x - b.w / 2, y0 = b.y - b.h / 2;
                g.fillStyle(0xff3b3b, 0.16 * a); g.fillRect(x0, y0, b.w, b.h);
                for (var i = 0; i <= 14; i++) {
                    var lx = x0 + i * b.w / 14;
                    g.lineStyle(4, 0xff6b6b, a * (0.55 + 0.45 * Math.sin(t * 40 + i)));
                    g.beginPath(); g.moveTo(lx, y0); g.lineTo(lx, y0 + b.h); g.strokePath();
                }
                g.fillStyle(0xc92a2a, a); g.fillRoundedRect(x0 - 8, y0 - 10, b.w + 16, 12, 6); g.fillRoundedRect(x0 - 8, y0 + b.h - 2, b.w + 16, 12, 6);
            }
        }
        var p = this.pulso;
        if (p) {
            var ep = t - p.t0;
            if (ep > p.dur) this.pulso = null;
            else for (var k = 0; k < 3; k++) {
                var f = ((ep * 1.2) + k / 3) % 1;
                g.lineStyle(6, p.color, (1 - f) * 0.8);
                g.strokeEllipse(p.x, p.y, p.rx * (0.8 + f * 0.6), p.ry * (0.8 + f * 0.6));
            }
        }
    };
    P.pulsar = function (x, y, rx, ry, color, dur) { this.pulso = { x: x, y: y, rx: rx, ry: ry, color: color || 0xffd43b, t0: this.t, dur: dur || 1.6 }; };

    // ------------------------------------------------------------------ partículas y textos

    P.chispas = function (x, y, n, key, colores, op) {
        op = op || {};
        for (var i = 0; i < n; i++) {
            var a = op.ang != null ? op.ang + (Math.random() - 0.5) * (op.abre || 1) : Math.random() * Math.PI * 2;
            var v = (op.vel || 150) * (0.4 + Math.random() * 0.8);
            var im = this.img(key, x + (Math.random() - 0.5) * (op.esp || 30), y + (Math.random() - 0.5) * (op.esp || 30), (op.s || 0.5) * (0.6 + Math.random() * 0.7));
            im.setDepth(op.prof || 78).setTint(colores[i % colores.length]);
            this.parts.push({ im: im, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (op.sube || 0), g: op.g == null ? 300 : op.g, vida: (op.vida || 1) * (0.7 + Math.random() * 0.5), t: 0, giro: (Math.random() - 0.5) * (op.giro || 0), confeti: !!op.confeti });
        }
    };
    P.onomato = function (txt, x, y, color, borde) {
        if (!txt) return;
        var t = this.texto(x, y, txt, 40, color || "#ffffff", borde || "#0b7285").setDepth(90).setScale(0.3);
        this.tw({ targets: t, scale: 1, duration: 300, ease: "Back.easeOut" });
        this.tw({ targets: t, y: y - 60, alpha: 0, delay: 800, duration: 700, onComplete: function () { t.destroy(); } });
    };

    // ------------------------------------------------------------------ zócalos del módulo (progreso)

    P.zocaloLlenar = function (id) {
        var i = this.zocalos.length, xs = xsZocalos(this.nZoc);
        if (i >= xs.length) return;
        var im = this.img("obj-" + id, xs[i], L.yZocalo, 0.01).setDepth(27);
        im.setDisplaySize(38, 38);
        var sx = im.scaleX;
        im.setScale(0.01);
        this.tw({ targets: im, scaleX: sx, scaleY: sx, duration: 380, ease: "Back.easeOut" });
        this.zocalos.push(im);
        this.chispas(xs[i], L.yZocalo, 10, "chispa", [0x51cf66, 0xd3f9d8, 0xffffff], { vel: 120, g: 0, vida: 0.7, s: 0.3, prof: 80 });
        sonar("led");
    };
    P.zocalosVaciar = function (animar) {
        var self = this, ims = this.zocalos;
        this.zocalos = [];
        if (!animar) { ims.forEach(function (im) { im.destroy(); }); return Promise.resolve(); }
        return Promise.all(ims.map(function (im, i) {
            return self.tw({ targets: im, y: im.y + 30, alpha: 0, scaleX: 0.01, scaleY: 0.01, delay: i * 90, duration: 520, ease: "Sine.easeIn", onComplete: function () { im.destroy(); } });
        }));
    };

    // ------------------------------------------------------------------ clasificar en la Tolva Áspera

    P.enBoca = function (x, y) { var b = L.boca; var dx = (x - b.x) / b.rx, dy = (y - b.y) / b.ry; return dx * dx + dy * dy <= 1; };

    /** El objeto llega al módulo: decide ReglasCestas. Devuelve la animación. */
    P.soltarEnModulo = function (o, demo) {
        var r = R.evaluar(this.estadoReto, o.id);
        if (r.tipo === "acierto") {
            var anim = this.absorber(o, demo);
            if (!demo) emitir("correcto", info(o, { n: r.n, total: r.total, completo: r.completo, anim: anim }));
            return anim;
        }
        if (r.tipo === "rechazo") {
            var anim2 = this.rechazar(o);
            if (!demo) emitir("incorrecto", info(o, { rechazos: r.rechazos, veces: r.veces }));
            else if (this.alRechazoDemo) this.alRechazoDemo();
            return anim2;
        }
        return this.volverACasa(o);
    };

    /**
     * Acierto: la tolva se ilumina y recibe el material, baja entre los rodillos, que giran rápido y lo convierten en
     * granitos (simbólico y amable: el dibujo se encoge y salen granitos de su color), destellos verdes, chispitas
     * y «¡Croc-clack!». El material queda en su zócalo del panel de clasificados.
     */
    P.absorber = function (o, demo) {
        var self = this, ac = S.reto.acierto || {}, c = this.tolva, bv = L.bocaVis;
        o.estado = "absorbiendo";
        this.abrirCapsula(o);
        this.brazoSuelta();
        this.lupaAlDock();
        c.verde = this.t; c.golpe = this.t; c.velObj = 0.6;
        this.amb.flash = { color: 0x69db7c, t0: this.t };
        o.cont.setDepth(21);
        var x0 = o.x, y0 = o.y, col = colorNum(o.color);
        sonar("recibe");
        return this.anim(380, function (p) {
            o.x = lerp(x0, bv.x, p); o.y = lerp(y0, bv.y - 34, p) - Math.sin(p * Math.PI) * 30; o.s = lerp(o.s, 0.9, p); o.lift = lerp(o.lift, 0, p); o.rot = 0;
        }, "Sine.easeOut").then(function () {
            // baja por el embudo hasta los rodillos
            c.velObj = 9;
            sonar(ac.sonido || "crocClack");
            self.onomato(ac.onomatopeya || "¡Croc-clack!", 640, 392, "#ebfbee", "#2b8a3e");
            return self.anim(620, function (p) {
                o.y = lerp(bv.y - 34, bv.y + 70, p); o.s = 0.9 - 0.55 * p;
                o.jx = (Math.random() - 0.5) * 8 * p; o.esy = 1 - 0.3 * p; o.esx = 1 + 0.12 * p;
                if (Math.random() < 0.5) self.chispas(640 + (Math.random() - 0.5) * 120, bv.y + 10, 1, "grano", [col, mezclaNum(col, 0xffffff, 0.4), 0xd3f9d8], { vel: 160, g: 380, vida: 0.6, s: 0.9, prof: 23, ang: -Math.PI / 2, abre: 1.6 });
            }, "Sine.easeIn");
        }).then(function () {
            o.a = 0;
            // granitos que salen bajo los rodillos, destellos verdes y chispitas sonoras
            var ry = L.rodillos[0].y + 30;
            self.chispas(640, ry, 22, "grano", [col, mezclaNum(col, 0x000000, 0.3), mezclaNum(col, 0xffffff, 0.4)], { vel: 120, g: 520, vida: 0.9, s: 1.1, prof: 27, ang: Math.PI / 2, abre: 1.4 });
            self.chispas(640, bv.y, 14, "chispa", [0x51cf66, 0x8ce99a, 0xd3f9d8, 0xffffff], { vel: 260, g: 60, vida: 1, s: 0.34, giro: 5, prof: 80 });
            self.chispas(640, bv.y - 20, 8, "estrella", [0x51cf66, 0xffffff, 0xb2f2bb], { vel: 200, g: 120, vida: 1.1, s: 0.3, giro: 4, prof: 80 });
            sonar("chispitas");
            c.verde = self.t; c.friccionObj = 0.95;
            self.quitarObjeto(o);
            self.zocaloLlenar(o.id);
            if (!demo) self.coleccion.push(o.id);
            return sleep(260);
        }).then(function () {
            c.velObj = 0.6;
            setTimeout(function () { if (self.tolva.friccionObj > 0.5) self.tolva.friccionObj = 0.05; }, 1800);
        });
    };

    /**
     * Rechazo amable: el material entra a medias, la tolva se sacude un poquito con luz roja, los rodillos se frenan
     * y el material sale deslizándose por el borde y vuelve a su lugar de la cinta. No se pierde nada.
     */
    P.rechazar = function (o) {
        var self = this, re = S.reto.rechazo || {}, c = this.tolva, bv = L.bocaVis;
        o.estado = "rebote";
        this.abrirCapsula(o);
        this.brazoSuelta();
        this.lupaAlDock();
        o.cont.setDepth(21);
        var x0 = o.x, y0 = o.y;
        sonar("recibe");
        return this.anim(340, function (p) {
            o.x = lerp(x0, bv.x, p); o.y = lerp(y0, bv.y - 34, p); o.lift = lerp(o.lift, 0, p); o.s = lerp(o.s, 0.95, p);
        }, "Sine.easeOut").then(function () {
            // entra un poquito… y la tolva lo nota
            return self.anim(300, function (p) { o.y = bv.y - 34 + 26 * p; }, "Sine.easeIn");
        }).then(function () {
            c.rojo = self.t; c.sacude = self.t; c.velObj = -1.2; c.friccionObj = 0.15;
            self.amb.flash = { color: 0xff8787, t0: self.t };
            sonar("rechazo");
            self.partTextura(o, 6);
            return sleep(380);
        }).then(function () {
            // sale deslizándose por el borde de la boca hacia el lado más cercano a su lugar
            sonar(re.sonido || "deslizar");
            self.onomato(re.onomatopeya || "¡Fiuuu!", 640, 400, "#fff5f5", "#c92a2a");
            o.cont.setDepth(60);
            var lado = o.home.x < 640 ? -1 : 1, ya = o.y;
            return self.anim(560, function (p) {
                o.x = bv.x + lado * (bv.rx + 70) * p;
                o.y = ya - Math.sin(p * Math.PI) * 70 - 20 * p;
                o.rot = lado * 0.5 * Math.sin(p * Math.PI);
            }, "Sine.easeInOut");
        }).then(function () {
            c.velObj = 0.6;
            setTimeout(function () { if (self.tolva.friccionObj < 0.5) self.tolva.friccionObj = 0.05; }, 1200);
            return self.volverACasa(o, 560);
        });
    };

    P.volverACasa = function (o, ms) {
        var self = this, x0 = o.x, y0 = o.y, h = o.home, s0 = o.s, l0 = o.lift;
        o.estado = "volviendo";
        sonar("regreso");
        return this.anim(ms || 420, function (p) {
            o.x = lerp(x0, h.x, p); o.y = lerp(y0, h.y, p) - Math.sin(p * Math.PI) * 60; o.rot = (1 - p) * o.rot;
            o.s = lerp(s0, 1, p); o.lift = lerp(l0, 0, p);
        }, "Sine.easeInOut").then(function () {
            o.estado = o.enPrensa ? "prensa" : "cinta"; o.rot = 0; o.lift = 0; o.s = 1; o.esx = 1; o.esy = 1; o.jx = 0; o.cont.setDepth(40);
            if (self.B.obj === o) self.brazoSuelta();
        });
    };

    // ------------------------------------------------------------------ entrada del dedo

    P.bajar = function (x, y, id, demo) {
        if (this.pausado) return;
        if (this.puntero) {
            // un agarre viejo cuyo dedo ya no está apoyado (se soltó sin aviso): se libera en vez de bloquear el juego
            if (demo || this.puntero.demo || (this.puntero.id !== id && this.punteroApoyado(this.puntero.id))) return;
            var viejo = this.puntero;
            this.subir(viejo.ux || viejo.x0, viejo.uy || viejo.y0, viejo.id);
            if (this.puntero) return;
        }
        if (!demo && (!this.entradaOn || this.demoActiva)) return;
        this.tQuieto = 0;
        this.gAyuda.clear();
        var m = this.mec;
        if (m === "prensa") return this.bajarPrensa(x, y, id, demo);
        if (m === "cinta") return this.tocarCinta(x, y, id, demo);
        if (m === "capsulas") return this.bajarCapsulas(x, y, id, demo);
        return this.bajarArrastre(x, y, id, demo);
    };

    P.punteroApoyado = function (id) {
        var ps = (this.input && this.input.manager && this.input.manager.pointers) || [];
        for (var i = 0; i < ps.length; i++) if (ps[i] && ps[i].id === id && ps[i].isDown) return true;
        return false;
    };

    P.mover = function (x, y, id) {
        var p = this.puntero;
        if (!p || p.id !== id) return;
        p.ux = x; p.uy = y;
        if (p.tipo === "lupa") return this.moverLupa(x, y, p);
        if (p.tipo === "prensa") {
            if (!p.movido && dist(x, y, p.x0, p.y0) > 24) {
                p.movido = true;
                if (!this.mecS.probado) {
                    p.bloqueado = true;
                    this.golpe(p.o);
                    if (!p.demo && this.t - (this.mecS.avisoT || -9) > 3) { this.mecS.avisoT = this.t; emitir("aprieta"); }
                } else {
                    this.mecS.apretando = false;
                    p.tipo = "arrastre";
                    p.o.estado = "arrastre"; p.o.cont.setDepth(60);
                    this.tw({ targets: p.o, lift: 16, s: 1.1, duration: 160, ease: "Back.easeOut" });
                    p.dx = p.o.x - x; p.dy = p.o.y - y;
                    this.brazoSigue(p.o, false);
                    sonar("agarrar");
                }
            }
            if (p.tipo !== "arrastre") return;
        }
        if (p.tipo !== "arrastre") return;
        var o = p.o;
        if (!p.movido && dist(x, y, p.x0, p.y0) > 22) { p.movido = true; this.lupaAlDock(); this.B.vibHasta = 1e9; }
        if (!p.movido) return;
        o.x = clamp(x + p.dx, 60, W - 60);
        o.y = clamp(y + p.dy, 70, H - 50);
        // la tolva reacciona al acercarse: brillo de la boca y rodillos que se animan
        var b = L.boca, ddx = (o.x - b.x) / b.rx, ddy = (o.y - b.y) / b.ry, dd = ddx * ddx + ddy * ddy;
        var antes = this.tolva.hoverObj;
        this.tolva.hoverObj = dd <= 1 ? 1 : dd <= 2.6 ? 0.35 : 0;
        if (this.tolva.hoverObj === 1 && antes !== 1) sonar("abrir");
        // efecto de fricción mientras se arrastra
        if (this.t - (p.tRastro || 0) > 0.07) {
            p.tRastro = this.t;
            var v = REAC[o.reaccion].vib;
            if (v === "raspa" || v === "golpe") { this.chispas(o.x, o.y + 40, 2, "chispa", [0xffa94d, 0xffe066], { vel: 120, g: 400, vida: 0.4, s: 0.22, prof: 59 }); sonar(REAC[o.reaccion].sonido, 0.4); }
            else this.chispas(o.x, o.y + 30, 1, "mota", [0xffffff, 0xe7f5ff], { vel: 30, g: -30, vida: 0.8, s: 0.22, prof: 59 });
        }
    };

    P.subir = function (x, y, id) {
        var p = this.puntero;
        if (!p || p.id !== id) return null;
        this.puntero = null;
        this.tolva.hoverObj = 0;
        if (p.tipo === "lupa") return this.soltarLupa(p);
        if (p.tipo === "prensa") { this.mecS.apretando = false; return null; }
        if (p.tipo !== "arrastre") return null;
        var o = p.o;
        if (!p.movido) {
            // solo se tocó: el brazo se acerca y la pinza se queda sintiendo la textura mientras la lupa mira
            o.estado = o.enPrensa ? "prensa" : "cinta"; o.x = o.home.x; o.y = o.home.y; o.cont.setDepth(40);
            this.tw({ targets: o, lift: 0, s: 1, duration: 220, ease: "Sine.easeOut" });
            var B = this.B, self2 = this, marca = this.t;
            B.obj = null; B.imanObj = 1; B.vibHasta = this.t + 1.6;
            this.brazoA(o.x, o.y - 70, 320);
            this.exploraT = marca;
            setTimeout(function () { if (self2.exploraT === marca && !self2.puntero && self2.B.modo === "auto" && !self2.B.prensa) self2.brazoSuelta(); }, 1700);
            return null;
        }
        if (this.mec === "prensa" && this.enRevision(o.x, o.y)) return this.aRevision(o, p.demo);
        if (this.enBoca(o.x, o.y)) {
            var self = this;
            var anim = this.soltarEnModulo(o, p.demo);
            if (this.mec === "prensa" && o.clase === S.objetivo) Promise.resolve(anim).then(function () { if (self.estadoReto && !R.completo(self.estadoReto)) { self.mecS.actual = null; self.prensaSiguiente(); } });
            return anim;
        }
        this.brazoSuelta();
        if (!p.demo) emitir("vuelve");
        return this.volverACasa(o);
    };

    // ---- nivel 1: explorar y arrastrar

    P.bajarArrastre = function (x, y, id, demo) {
        var o = this.objCerca(x, y, 84, ["cinta"]);
        if (!o) return;
        if (o.capsula && !o.revelado && !o.visto) return this.capsulaSinMirar(o, demo);
        this.puntero = { tipo: "arrastre", id: id, o: o, x0: x, y0: y, dx: o.x - x, dy: o.y - y, movido: false, demo: !!demo };
        o.estado = "arrastre";
        o.cont.setDepth(60);
        this.tw({ targets: o, lift: 16, s: 1.14, duration: 160, ease: "Back.easeOut" });
        this.brazoSigue(o, true);
        sonar("agarrar");
        if (!o.capsula || o.revelado) this.explorar(o, demo);
        else { this.golpe(o); sonar(REAC[o.reaccion].sonido, 0.6); }
    };

    // ---- nivel 2: la prensa de aire

    P.crearPrensa = function () {
        var c = this.add.container(0, 0).setDepth(34), p = L.prensa;
        var g = this.add.graphics();
        // plato flotante
        g.fillStyle(0x66d9e8, 0.2); g.fillEllipse(p.x, p.plato + 34, 220, 40);
        g.fillStyle(0x2b3a55, 1); g.fillRoundedRect(p.x - 100, p.plato, 200, 26, 12);
        g.fillStyle(0x7d93bd, 1); g.fillRoundedRect(p.x - 104, p.plato - 8, 208, 14, 7);
        g.fillStyle(0xffd43b, 1); for (var i = 0; i < 6; i++) g.fillRect(p.x - 90 + i * 32, p.plato + 10, 16, 6);
        // bandeja de revisión
        var r = L.revision;
        g.fillStyle(0x000000, 0.25); g.fillRoundedRect(r.x - r.w / 2 + 6, r.y - r.h / 2 + 8, r.w, r.h, 16);
        g.fillStyle(0x3d4f72, 1); g.fillRoundedRect(r.x - r.w / 2, r.y - r.h / 2, r.w, r.h, 16);
        g.lineStyle(4, 0xff922b, 1); g.strokeRoundedRect(r.x - r.w / 2, r.y - r.h / 2, r.w, r.h, 16);
        g.lineStyle(2, 0x1c2840, 1);
        for (var k = 0; k < 7; k++) { g.beginPath(); g.moveTo(r.x - r.w / 2 + 16 + k * 26, r.y - r.h / 2 + 30); g.lineTo(r.x - r.w / 2 + 16 + k * 26, r.y + r.h / 2 - 10); g.strokePath(); }
        g.fillStyle(0xff922b, 1); g.fillRoundedRect(r.x - 64, r.y - r.h / 2 - 14, 128, 28, 14);
        c.add(g);
        c.add(this.texto(r.x, r.y - r.h / 2, "REVISIÓN", 16, "#ffffff", "#7a3b00"));
        this.props.push(c);
        // manómetro
        this.gPrensa = this.add.graphics().setDepth(36);
        this.props.push(this.gPrensa);
    };
    P.enRevision = function (x, y) { var r = L.revision; return Math.abs(x - r.x) < r.w / 2 + 30 && Math.abs(y - r.y) < r.h / 2 + 40; };

    P.pintarPrensa = function (dt) {
        var m = this.mecS, g = this.gPrensa;
        if (!g || this.mec !== "prensa") return;
        var o = m.actual;
        if (o && o.vivo && o.estado === "prensa") {
            var suave = o.clase !== S.objetivo; // lo que no raspa se hunde en la prensa
            if (m.apretando) m.presion = Math.min(1, m.presion + dt / 0.9);
            else m.presion = Math.max(0, m.presion - dt / (suave ? 1.4 : 0.35));
            var p = m.presion;
            o.esy = 1 - (suave ? 0.48 : 0.06) * p;
            o.esx = 1 + (suave ? 0.22 : 0.02) * p;
            o.jx = !suave && p > 0.4 ? (Math.random() - 0.5) * 5 * p : 0;
            if (!suave && p > 0.6 && Math.random() < 0.35) this.chispas(o.x + (Math.random() - 0.5) * 80, o.y + 40, 1, "chispa", [0xffa94d, 0xffe066], { vel: 160, g: 300, vida: 0.4, s: 0.22 });
            if (suave && m.apretando && Math.random() < 0.2) this.chispas(o.x, o.y + 30, 1, "mota", [0xffffff, 0xe7f5ff], { vel: 70, g: -20, vida: 0.8, s: 0.25 });
            // la pinza baja como cabezal de la prensa
            var top = o.y + TAM / 2 - TAM * o.esy;
            this.B.modo = "auto"; this.B.prensa = true;
            this.B.px = lerp(this.B.px, o.x, 0.3);
            this.B.py = lerp(this.B.py, top - 34 - (1 - p) * 46, 0.35);
            this.B.imanObj = 0.4 + 0.6 * p;
            this.B.vib = suave ? "suave" : "raspa"; this.B.vibHasta = p > 0.3 ? this.t + 0.1 : 0;
            if (m.apretando && p >= 1 && !m.probado) {
                m.probado = true;
                sonar(REAC[o.reaccion].sonido);
                if (suave) sonar("cojin");
                this.partTextura(o, 8);
                this.pulsar(o.x, o.y + 10, 170, 150, suave ? 0x74c0fc : 0xff922b, 1.2);
                emitir("probado", info(o));
            }
            m.aguja = lerp(m.aguja || 0, (suave ? 0.22 : 0.95) * p, 0.2);
        } else { m.aguja = lerp(m.aguja || 0, 0, 0.2); }
        // manómetro de resistencia
        var gx = L.prensa.x, gy = L.prensa.plato + 86;
        g.clear();
        g.fillStyle(0x24344f, 1); g.fillCircle(gx, gy, 36);
        g.lineStyle(4, 0x9fb4d6, 1); g.strokeCircle(gx, gy, 36);
        g.lineStyle(7, 0x51cf66, 1); g.beginPath(); g.arc(gx, gy, 26, Math.PI * 1.0, Math.PI * 1.45); g.strokePath();
        g.lineStyle(7, 0xffd43b, 1); g.beginPath(); g.arc(gx, gy, 26, Math.PI * 1.45, Math.PI * 1.7); g.strokePath();
        g.lineStyle(7, 0xff6b6b, 1); g.beginPath(); g.arc(gx, gy, 26, Math.PI * 1.7, Math.PI * 2.0); g.strokePath();
        var ang = Math.PI * (1 + (m.aguja || 0));
        g.lineStyle(4, 0xffffff, 1); g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx + Math.cos(ang) * 30, gy + Math.sin(ang) * 30); g.strokePath();
        g.fillStyle(0xffffff, 1); g.fillCircle(gx, gy, 5);
        // flechas hacia los dos destinos cuando el material ya se probó
        if (m.probado && o && o.estado === "prensa") {
            var a = 0.5 + 0.4 * Math.sin(this.t * 5);
            g.fillStyle(0x69db7c, a); g.fillTriangle(470, 470, 500, 452, 492, 486);
            g.fillStyle(0xff922b, a); g.fillTriangle(800, 400, 830, 410, 800, 424);
        }
    };

    P.prensaSiguiente = async function () {
        var m = this.mecS;
        if (m.actual || m.cargando || this.mec !== "prensa") return;
        var o = null;
        for (var i = 0; i < m.cola.length && !o; i++) { var c = this.objPorId(m.cola[i]); if (c && c.estado === "cinta") o = c; }
        if (!o) return;
        m.cargando = true;
        await this.brazoA(o.x, o.y - 66, 450);
        if (!o.vivo || this.mec !== "prensa") { m.cargando = false; return; }
        this.brazoSigue(o, false);
        o.estado = "volando";
        o.cont.setDepth(58);
        var x0 = o.x, y0 = o.y, p = L.prensa;
        await this.anim(800, function (k) { o.x = lerp(x0, p.x, k); o.y = lerp(y0, p.y, k) - Math.sin(k * Math.PI) * 30; });
        o.home = { x: p.x, y: p.y };
        o.enPrensa = true;
        o.estado = "prensa";
        o.cont.setDepth(40);
        sonar("soltar");
        this.brazoSuelta();
        this.B.modo = "auto";
        await this.brazoA(p.x, p.y - 112, 300);
        m.actual = o; m.probado = false; m.presion = 0; m.cargando = false;
    };

    P.bajarPrensa = function (x, y, id, demo) {
        var m = this.mecS, o = m.actual;
        if (!o || !o.vivo || o.estado !== "prensa") return;
        if (dist(x, y, o.x, o.y) > 100 && dist(x, y, L.prensa.x, L.prensa.plato) > 110) return;
        this.puntero = { tipo: "prensa", id: id, o: o, x0: x, y0: y, movido: false, demo: !!demo };
        m.apretando = true;
        sonar("prensa");
    };

    P.aRevision = function (o, demo) {
        var self = this, r = L.revision;
        this.brazoSuelta();
        if (o.clase !== S.objetivo) {
            o.estado = "revisado";
            sonar("revision");
            this.onomato("¡Clonc!", r.x, r.y - 90, "#fff4e6", "#7a3b00");
            var x0 = o.x, y0 = o.y, n = this.mecS.revisados = (this.mecS.revisados || 0) + 1;
            if (!demo) emitir("revision", info(o));
            return this.anim(420, function (p) { o.x = lerp(x0, r.x - 40 + (n - 1) * 70, p); o.y = lerp(y0, r.y + 10, p); o.s = 1 - 0.45 * p; }).then(function () {
                o.estado = "fuera"; o.cont.setDepth(35);
                self.mecS.actual = null;
                self.prensaSiguiente();
            });
        }
        // lo áspero no va a revisión: rebota a la prensa
        this.barrera = { t0: this.t, x: r.x, y: r.y, w: r.w + 20, h: r.h + 20 };
        sonar("boingRasc");
        if (!demo) emitir("revisionNo", info(o));
        return this.volverACasa(o, 520);
    };

    // ---- nivel 3: la cinta veloz

    P.crearTuneles = function () { this.tuneles.forEach(function (t) { t.setVisible(true); }); };

    P.moverCinta = function (dt) {
        var m = this.mecS, self = this;
        if (this.mec !== "cinta" || this.estado !== "jugando" && this.estado !== "guia") return;
        var v = m.vel;
        var maxX = -1e9;
        this.objs.forEach(function (o) { if (o.vivo && (o.estado === "cinta" || o.estado === "tocado")) { o.x -= v * dt; o.home.x = o.x; } if (o.vivo && o.x > maxX) maxX = o.x; });
        this.objs.forEach(function (o) {
            if (!o.vivo || (o.estado !== "cinta" && o.estado !== "tocado") || o.x > L.cinta.x0 + 20) return;
            if (o.clase === S.objetivo) { if (self.t - (m.tEscapa || -9) > 6) { m.tEscapa = self.t; emitir("escapa", info(o)); } }
            else if (self.t - (m.tPasa || -9) > 9) { m.tPasa = self.t; emitir("dejaPasar", info(o)); }
            o.x = Math.max(maxX + m.esp, L.cinta.x1 + 60);
            o.home.x = o.x;
            maxX = o.x;
            o.estado = "cinta";
        });
    };

    P.tocarCinta = function (x, y, id, demo) {
        var m = this.mecS;
        if (m.ocupado) return;
        var o = this.objCerca(x, y, 86, ["cinta"]);
        if (!o || o.x < L.cinta.x0 + 70 || o.x > L.cinta.x1 - 70) return;
        m.ocupado = true;
        if (o.clase === S.objetivo) this.capturarCinta(o, demo);
        else this.rechazarCinta(o, demo);
    };
    P.capturarCinta = async function (o, demo) {
        var m = this.mecS, self = this;
        o.estado = "tocado";
        this.golpe(o);
        sonar(REAC[o.reaccion].sonido);
        this.partTextura(o, 5);
        await this.brazoA(o.x - m.vel * 0.3, o.y - 66, 300);
        if (!o.vivo) { m.ocupado = false; return; }
        this.brazoSigue(o, false);
        o.estado = "volando";
        o.cont.setDepth(58);
        sonar("agarrar");
        var x0 = o.x, y0 = o.y;
        await this.anim(760, function (p) { o.x = lerp(x0, 640, p); o.y = lerp(y0, 440, p) - Math.sin(p * Math.PI) * 70; }, "Sine.easeInOut");
        await this.soltarEnModulo(o, demo);
        m.ocupado = false;
        void self;
    };
    P.rechazarCinta = async function (o, demo) {
        var m = this.mecS, re = S.reto.rechazo || {};
        o.estado = "tocado";
        await this.brazoA(o.x - m.vel * 0.25, o.y - 70, 260);
        this.B.vib = "raspa"; this.B.vibHasta = this.t + 0.8; this.B.imanObj = 1;
        this.golpe(o);
        this.barrera = { t0: this.t, x: o.x, y: o.y, w: 150, h: 130 };
        sonar(re.sonido || "rascBoing");
        this.onomato(re.onomatopeya || "¡Rasc-boing!", o.x, o.y + 100, "#ffe3e3", "#a61e1e");
        this.amb.flash = { color: 0xff6b6b, t0: this.t };
        this.partTextura(o, 6);
        var r = R.evaluar(this.estadoReto, o.id);
        if (!demo) emitir("incorrecto", info(o, { rechazos: r.rechazos, veces: r.veces }));
        await sleep(450);
        if (o.estado === "tocado") o.estado = "cinta";
        this.brazoSuelta();
        m.ocupado = false;
    };

    // ---- nivel 4: las cápsulas misteriosas

    P.ponerCapsula = function (o) {
        this.lienzoTex("est-capsula", pintarCapsula(S.reto.color || "#b197fc"));
        o.capsula = this.add.image(0, -8, "est-capsula");
        o.capsula.setDisplaySize(132, 141);
        o.capA = 1; o.capLift = 0;
        o.ojo = this.img("chispa", 46, -54, 0.5).setTint(0x66d9e8).setAlpha(0);
        o.cont.add([o.capsula, o.ojo]);
        o.img.setAlpha(0);
    };
    P.abrirCapsula = function (o) {
        if (!o.capsula || o.revelado) return Promise.resolve();
        o.revelado = true;
        sonar("capsula");
        this.chispas(o.x, o.y - 30, 10, "chispa", [0xffffff, 0xd0bfff, 0x66d9e8], { vel: 150, g: 0, vida: 0.7, s: 0.3 });
        return this.tw({ targets: o, capA: 0, capLift: 60, duration: 380, ease: "Sine.easeOut" });
    };
    P.capsulaSinMirar = function (o, demo) {
        o.golpe = { tipo: "roca", t0: this.t };
        sonar("regreso");
        this.pulsar(this.LU.x, this.LU.y, 120, 120, 0x66d9e8, 1.4);
        if (!demo && this.t - (this.mecS.tSinLupa || -9) > 3) { this.mecS.tSinLupa = this.t; emitir("sinLupa", info(o)); }
    };

    P.bajarCapsulas = function (x, y, id, demo) {
        var LU = this.LU;
        // si la lupa todavía vuelve volando a su base y el dedo está sobre una cápsula, gana la cápsula
        var bajoDedo = this.objCerca(x, y, 84, ["cinta"]), enBase = dist(LU.x, LU.y, L.dock.x, L.dock.y) < 10;
        if ((enBase || !bajoDedo) && (dist(x, y, LU.x, LU.y) < 70 || dist(x, y, LU.x + 60 * LU.s, LU.y + 60 * LU.s) < 50)) {
            this.puntero = { tipo: "lupa", id: id, x0: x, y0: y, demo: !!demo };
            LU.activa = true; LU.pat = null; LU.t0 = this.t;
            this.lupaTk = (this.lupaTk || 0) + 1;
            this.moverLupa(x, y, this.puntero);
            sonar("agarrar");
            return;
        }
        var self = this;
        var o = this.objCerca(x, y, 84, ["cinta"]);
        if (!o) return;
        if (!o.visto && !o.revelado) return this.capsulaSinMirar(o, demo);
        this.bajarArrastre(x, y, id, demo);
        void self;
    };
    P.moverLupa = function (x, y, p) {
        var LU = this.LU;
        LU.x = clamp(x - 52, 60, W - 60); LU.y = clamp(y - 52, 60, H - 60); LU.s = 0.85;
        var o = this.objCerca(LU.x, LU.y, 80, ["cinta"]);
        if (o !== LU.sobre) {
            LU.sobre = o;
            if (o) { LU.pat = this.patronDe(o); LU.tipo = o.reaccion; LU.t0 = this.t; o.mirar = 0; sonar(REAC[o.reaccion].sonido, 0.7); sonar("escaneo"); this.golpe(o); }
            else LU.pat = null;
        }
    };
    P.actualizarLupaCapsulas = function (dt) {
        var LU = this.LU, p = this.puntero;
        if (!p || p.tipo !== "lupa" || !LU.sobre) return;
        var o = LU.sobre;
        o.mirar += dt;
        if (o.mirar > 0.35 && !o.visto && !p.demo) {
            o.visto = true;
            this.chispas(o.x, o.y - 40, 6, "chispa", [0x66d9e8, 0xffffff], { vel: 100, g: 0, vida: 0.6, s: 0.28 });
            if (!this.mecS.miro) { this.mecS.miro = true; emitir("mira", info(o)); }
        }
    };
    P.soltarLupa = function () { this.lupaAlDock(); return null; };

    // ------------------------------------------------------------------ niveles

    P.quitarProps = function () {
        this.props.forEach(function (p) { p.destroy(); });
        this.props = [];
        this.gPrensa = null;
        this.tuneles.forEach(function (t) { t.setVisible(false); });
    };

    P.persianas = function (cerrar) {
        var self = this;
        sonar("transforma");
        return this.tw({ targets: this.persiana, a: cerrar ? 1 : 0, duration: 520, ease: cerrar ? "Cubic.easeIn" : "Cubic.easeOut" }).then(function () {
            if (cerrar) { self.chispas(640, 150, 14, "chispa", [0xffd43b, 0xffffff, self.colorNivel], { vel: 220, g: 300, vida: 0.7, s: 0.3 }); self.cameras.main.shake(140, 0.003); }
        });
    };

    P.cargarReto = async function (n) {
        S.nivel = n;
        S.reto = S.retos[n] || {};
        this.estado = "cargando";
        this.entradaOn = false;
        this.estadoReto = null;
        this.lupaAlDock();
        this.brazoSuelta();
        await this.persianas(true);
        this.limpiarObjs();
        this.quitarProps();
        this.zocalosVaciar(false);
        this.mec = S.reto.mecanica || "arrastrar";
        this.ponerColor(S.reto.color);
        this.amb.velBanda = this.mec === "cinta" ? 0 : 18;
        if (this.mec === "prensa") this.crearPrensa();
        if (this.mec === "cinta") this.crearTuneles();
        await sleep(240);
        if (!this.tolva.activo) { this.tolva.activo = true; this.tw({ targets: this.tolva, y: L.tolva.y, a: 1, duration: 700, ease: "Back.easeOut" }); }
        if (this.amb.ilum < 1) this.tw({ targets: this.amb, ilum: 1, duration: 600 });
        await this.persianas(false);
    };

    /** Los materiales llegan por la cinta a sus compartimentos y el nivel queda listo. */
    P.iniciarReto = async function () {
        var self = this, r = S.reto, ids = (r.objetos || []).slice();
        this.estadoReto = R.nuevoReto(r);
        this.nZoc = Math.max(1, R.progreso(this.estadoReto).total);
        this.mecS = { cola: barajar(ids), vel: 92, esp: 236, presion: 0 };
        if (this.mec === "cinta") {
            this.puestos = [];
            ids.forEach(function (id, i) { self.crearObjeto(id, L.cinta.x1 - 160 + i * self.mecS.esp, L.yObj); });
            this.amb.velBanda = this.mecS.vel;
            sonar("cinta");
            this.estado = "jugando";
            return;
        }
        if (this.mec === "capsulas") ids = barajar(ids);
        var xs = xsPuestos(ids.length);
        this.puestos = xs;
        var objs = ids.map(function (id, i) { var o = self.crearObjeto(id, xs[i] + 900, L.yObj); if (o) o.home = { x: xs[i], y: L.yObj }; return o; }).filter(Boolean);
        if (this.mec === "capsulas") objs.forEach(function (o) { self.ponerCapsula(o); });
        this.etiquetar(xs);
        await this.llegada(objs);
        if (this.mec === "prensa") await this.prensaSiguiente();
        this.estado = "jugando";
    };
    P.etiquetar = function (xs) {
        var self = this;
        xs.forEach(function (x, i) {
            var t = self.texto(x, 226, "M-0" + (i + 1), 13, "#e7f5ff", "#1c2840").setDepth(12);
            self.etiquetas.push(t);
        });
    };
    P.llegada = function (objs) {
        var self = this;
        this.amb.velBanda = 260;
        sonar("cinta");
        return Promise.all(objs.map(function (o, i) {
            var x0 = o.x;
            return self.anim(900 + i * 90, function (p) { o.x = lerp(x0, o.home.x, p); }, "Cubic.easeOut").then(function () { sonar("aparece"); self.golpe(o); });
        })).then(function () { self.amb.velBanda = 18; });
    };

    /**
     * Reto completo: la tolva se ilumina entera, destellos verdes, los rodillos bailan, el brazo señala el panel de
     * clasificados (los materiales siguen a la vista en sus zócalos) y aparece «¡Reto completado!».
     */
    P.celebrarReto = async function () {
        var self = this, c = this.tolva, txt = (S.cfg && S.cfg.textos) || {};
        this.estado = "celebrando";
        this.entradaOn = false;
        this.lupaAlDock();
        this.brazoSuelta();
        sonar("completo"); sonar("chispitas");
        c.fiesta = 3; c.verde = this.t; c.golpe = this.t; c.friccionObj = 1;
        this.amb.flash = { color: 0x69db7c, t0: this.t };
        this.chispas(640, 470, 26, "chispa", [0x51cf66, 0x8ce99a, 0xffffff, 0xd3f9d8], { vel: 330, g: 120, vida: 1.4, s: 0.35, giro: 5, prof: 80 });
        this.chispas(640, 470, 10, "estrella", [0x51cf66, 0xffffff], { vel: 260, g: 160, vida: 1.3, s: 0.32, giro: 4, prof: 80 });
        var cartel = this.texto(640, 330, txt.retoCompletado || "¡Reto completado!", 46, "#ebfbee", "#2b8a3e").setDepth(92).setScale(0.2);
        this.tw({ targets: cartel, scale: 1, duration: 420, ease: "Back.easeOut" });
        // el brazo baja a señalar el panel de materiales clasificados y saluda
        var xs = xsZocalos(this.nZoc);
        // (desde la derecha, para no tapar los rodillos que bailan)
        var xd = xs[xs.length - 1] + 112;
        await this.brazoA(xd, L.yZocalo - 74, 600);
        this.B.imanObj = 1; this.B.vib = "suave"; this.B.vibHasta = this.t + 1.6;
        for (var k = 0; k < 4; k++) {
            await this.brazoA(xd + (k % 2 ? 26 : -8), L.yZocalo - 74 - (k % 2 ? 22 : 0), 300);
            this.chispas(xs[k % xs.length], L.yZocalo, 6, "chispa", [0x51cf66, 0xffffff], { vel: 120, g: 0, vida: 0.6, s: 0.26, prof: 80 });
        }
        c.golpe = this.t;
        this.chispas(640, 470, 14, "chispa", [0x51cf66, 0xffffff, 0xb2f2bb], { vel: 240, g: 80, vida: 1.2, s: 0.3, giro: 4, prof: 80 });
        await sleep(700);
        this.tw({ targets: cartel, alpha: 0, duration: 400, onComplete: function () { cartel.destroy(); } });
        this.brazoSuelta();
        void self;
    };
    P.guardarCesta = function () { sonar("led"); this.tolva.friccionObj = 0.05; return this.zocalosVaciar(true); };

    P.senalar = async function (que) {
        if (que === "cesta") {
            this.pulsar(640, L.bocaVis.y, 300, 110, 0x69db7c, 1.6);
            sonar("aparece");
            this.tolva.golpe = this.t;
            await sleep(1300);
            return;
        }
        var self = this;
        this.objs.forEach(function (o, i) {
            if (!o.vivo) return;
            setTimeout(function () { if (!o.vivo) return; self.tw({ targets: o, lift: 26, duration: 180, yoyo: true, ease: "Sine.easeOut" }); sonar("aparece"); }, i * 160);
        });
        await sleep(Math.max(600, this.objs.length * 160 + 400));
    };

    /** Guía corta de los niveles 2 a 4: la mano enseña el gesto, nunca la respuesta. */
    P.guiaMec = async function (mano) {
        var m = this.mec;
        if (m === "prensa") {
            var o = this.mecS.actual, x = o ? o.x : L.prensa.x, y = o ? o.y : L.prensa.y;
            mano(x + 10, y + 10, "aparece"); await sleep(450);
            mano(x + 10, y + 16, "presiona"); await sleep(1500);
            mano(x + 10, y + 10, "viaja"); await sleep(300);
            mano(L.revision.x, L.revision.y, "viaja"); await sleep(600);
            mano(640, 460, "viaja"); await sleep(600);
        } else if (m === "cinta") {
            this.estado = "guia";
            mano(820, 170, "aparece"); await sleep(500);
            for (var k = 0; k < 2; k++) { mano(820, 176, "presiona"); await sleep(260); mano(820, 170, "viaja"); await sleep(520); }
            this.estado = "jugando";
        } else if (m === "capsulas") {
            var LU = this.LU, c = this.objs[2] || this.objs[0];
            mano(LU.x + 26, LU.y + 26, "aparece"); await sleep(450);
            mano(LU.x + 26, LU.y + 26, "presiona");
            this.bajar(LU.x, LU.y, 79, true);
            var x0 = LU.x + 52, y0 = LU.y + 52, x1 = c.x + 52, y1 = c.y + 52;
            for (var i = 1; i <= 20; i++) { var px = lerp(x0, x1, i / 20), py = lerp(y0, y1, i / 20) + Math.sin(i / 20 * Math.PI) * 60; this.mover(px, py, 79); mano(px - 26, py - 26, "presiona"); await sleep(45); }
            await sleep(1400);
            this.subir(x1, y1, 79);
            mano(x1, y1, "viaja"); await sleep(400);
        }
    };

    /** Demo: la mano explora un cepillo con la lupa y lo lleva a la tolva; el pompón entra a medias y sale deslizándose. */
    P.demo = async function (mano, op) {
        var self = this, d = S.cfg.demo || {}, ids = d.objetos || [];
        this.demoActiva = true; this.demoCancel = false;
        this.mec = "arrastrar";
        this.ponerColor("#69db7c");
        this.alRechazoDemo = op && op.alRechazo;
        this.limpiarObjs();
        var xs = xsPuestos(5);
        this.puestos = [xs[1], xs[3]];
        var objs = ids.map(function (id, i) { var o = self.crearObjeto(id, xs[i ? 3 : 1] + 900, L.yObj); if (o) o.home = { x: xs[i ? 3 : 1], y: L.yObj }; return o; }).filter(Boolean);
        this.estadoReto = R.nuevoReto({ cesta: S.objetivo, objetos: ids, correctos: d.correctos || [] });
        this.nZoc = Math.max(1, (d.correctos || []).length);
        await this.llegada(objs);
        var paso = async function (o) {
            if (self.demoCancel || !o || !o.vivo) return;
            mano(o.x, o.y + 24, "aparece"); await sleep(500);
            if (self.demoCancel) return;
            mano(o.x, o.y + 24, "presiona");
            self.bajar(o.x, o.y, 77, true);
            await sleep(1700);
            var x0 = o.x, y0 = o.y, x1 = 640, y1 = 450;
            for (var k = 1; k <= 26; k++) {
                if (self.demoCancel) break;
                var px = lerp(x0, x1, k / 26), py = lerp(y0, y1, k / 26) - Math.sin(k / 26 * Math.PI) * 40;
                self.mover(px, py, 77); mano(px, py + 24, "presiona");
                await sleep(42);
            }
            var anim = self.subir(o.x, o.y, 77);
            mano(o.x, o.y + 24, "viaja");
            await anim;
            await sleep(900);
        };
        try {
            await paso(objs[0]);
            await paso(objs[1]);
            await sleep(1200);
        } finally {
            if (this.puntero) this.subir(640, 360, this.puntero.id);
            this.limpiarObjs();
            this.zocalosVaciar(false);
            this.lupaAlDock();
            this.brazoSuelta();
            this.puestos = [];
            this.estadoReto = null;
            this.alRechazoDemo = null;
            this.demoActiva = false;
        }
    };

    /** Final del juego: los módulos se encienden y los materiales clasificados giran alrededor de la tolva. */
    P.cinematica = async function (t) {
        var self = this;
        t = t || {};
        this.estado = "final";
        this.entradaOn = false;
        this.lupaAlDock();
        this.brazoSuelta();
        this.limpiarObjs();
        this.zocalosVaciar(false);
        this.amb.velBanda = 120;
        // los cuatro módulos se iluminan uno tras otro
        var orden = ["rugoso", "suave", "liso"];
        for (var i = 0; i < orden.length; i++) {
            (function (k, d) { setTimeout(function () { var prop = { targets: self.amb.modLuz, duration: 500 }; prop[k] = 1; self.tw(prop); sonar("led"); var x = { rugoso: 110, suave: 278, liso: 1004 }[k]; self.chispas(x, 600, 12, "chispa", [0xffffff, 0xffd43b, 0x69db7c], { vel: 200, g: 100, vida: 1, s: 0.3 }); }, d); })(orden[i], 300 + i * 450);
        }
        await sleep(1700);
        sonar("fanfarria");
        this.amb.fiesta = 6;
        this.tolva.fiesta = 6;
        // materiales clasificados en órbita
        var ids = this.coleccion.length ? this.coleccion.slice() : ((S.retos[0] || {}).correctos || []);
        var orbita = ids.map(function (id) { var im = self.img("obj-" + id, 640, 470, 0.01).setDepth(30); im.setDisplaySize(64, 64); im.__s = im.scaleX; im.setScale(0.01); return im; });
        orbita.forEach(function (im, i) { self.tw({ targets: im, scaleX: im.__s, scaleY: im.__s, delay: i * 70, duration: 400, ease: "Back.easeOut" }); });
        this.orbita = orbita;
        // letrero y medalla
        var cartel = this.texto(640, 262, t.completada || "¡Tolva Áspera completa!", 54, "#ffffff", "#2b8a3e").setDepth(92).setScale(0.2);
        this.tw({ targets: cartel, scale: 1, duration: 500, ease: "Back.easeOut" });
        var med = this.img("medalla", 640, 390, 0.01).setDepth(91);
        var sMed = 0.62 / kz("medalla");
        this.tw({ targets: med, scaleX: sMed, scaleY: sMed, duration: 600, delay: 300, ease: "Back.easeOut" });
        var nombre = t.medalla ? this.texto(640, 478, t.medalla, 26, "#fff3bf", "#7a3b00").setDepth(92).setAlpha(0) : null;
        if (nombre) this.tw({ targets: nombre, alpha: 1, duration: 400, delay: 700 });
        for (var c = 0; c < 6; c++) {
            (function (d) { setTimeout(function () { self.chispas(200 + Math.random() * 880, -10, 18, "confeti", CONFETI, { vel: 120, g: 260, vida: 3.2, s: 0.9, giro: 8, confeti: true, ang: Math.PI / 2, abre: 1.4, esp: 200 }); }, d); })(c * 500);
        }
        await sleep(4800);
        this.tw({ targets: [cartel, med].concat(nombre ? [nombre] : []), alpha: 0, duration: 500 });
    };

    // ------------------------------------------------------------------ ayuda automática

    P.ayudaVisual = function () {
        var m = this.mec;
        this.pulsar(640, L.bocaVis.y, 300, 110, 0x69db7c, 1.6);
        if (m === "prensa" && this.mecS.actual) this.pulsar(this.mecS.actual.x, this.mecS.actual.y + 10, 180, 160, 0xffd43b, 1.6);
        else if (m === "capsulas") this.pulsar(this.LU.x, this.LU.y, 110, 110, 0x66d9e8, 1.6);
        else if (m === "cinta") this.amb.flash = { color: this.colorNivel, t0: this.t };
        else { var self = this; this.objs.forEach(function (o, i) { if (o.vivo && o.estado === "cinta") setTimeout(function () { if (o.vivo && o.estado === "cinta") self.tw({ targets: o, lift: 20, duration: 160, yoyo: true }); }, i * 120); }); }
    };

    // ------------------------------------------------------------------ bucle

    P.update = function (time, delta) {
        if (this.pausado) return;
        var dt = Math.min(0.05, (delta || 16) / 1000);
        this.t += dt;
        if (this.amb.fiesta > 0) this.amb.fiesta = Math.max(0, this.amb.fiesta - dt);
        // la lupa del nivel 1 vuelve sola a su base
        if (this.LU.activa && this.mec !== "capsulas" && this.t > this.LU.hasta && !(this.puntero && this.puntero.tipo === "lupa")) this.lupaAlDock();
        // el brazo vuelve a descansar tras explorar
        if (this.B.modo === "sigue" && this.B.obj && this.B.obj.estado === "cinta" && !this.puntero) this.brazoSuelta();
        this.moverCinta(dt);
        this.actualizarLupaCapsulas(dt);
        this.pintarPrensa(dt);
        this.actualizarBrazo(dt);
        this.pintarFondoVivo(dt);
        this.pintarCinta(dt);
        this.pintarModulo(dt);
        this.pintarObjetos();
        this.pintarBrazo();
        this.pintarFx();
        var LU = this.LU;
        LU.cont.x = LU.x; LU.cont.y = LU.y; LU.cont.setScale(LU.s);
        LU.brillo.setAlpha(LU.activa ? 0.35 + 0.15 * Math.sin(this.t * 5) : 0.15);
        this.pintarLente();
        // órbita del final
        if (this.orbita) {
            var self = this, n = this.orbita.length;
            this.orbita.forEach(function (im, i) { var a = self.t * 0.8 + i * Math.PI * 2 / n; im.x = 640 + Math.cos(a) * 330; im.y = 452 + Math.sin(a) * 60; im.setDepth(Math.sin(a) > 0 ? 31 : 19); });
        }
        // ayuda automática si el niño se queda quieto
        if (this.estado === "jugando" && this.entradaOn && !this.puntero && this.ayudaAuto && !this.demoActiva) {
            this.tQuieto += dt;
            if (this.tQuieto > (Number(S.juego.ayudaMs) || 9000) / 1000) { this.tQuieto = 0; this.ayudaVisual(); emitir("ayuda"); }
        }
        // partículas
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

    global.EscenaEstacion = {
        montar: function (contenedor, config) {
            el = contenedor;
            S.cfg = config;
            // objetos: ficha del inventario común + lo que cambie el config.json (ver SuaveOAspero/comun/inventario-texturas.js)
            S.objetos = global.InventarioTexturas ? global.InventarioTexturas.combinar(config, { binario: true, edad: 5 }) : (config.objetos || {});
            config.objetos = S.objetos;
            S.retos = config.retos || [];
            S.juego = config.juego || {};
            S.reto = S.retos[0] || {};
            // lo que la tolva acepta: la textura de su «cesta» (aquí, áspero)
            S.objetivo = ((config.cestas || {})[S.reto.cesta] || {}).textura || "aspero";
            S.retos.forEach(function (r) { var av = R.revisarReto(r, S.objetos, config.cestas || {}); if (av.length) console.warn("[Estación] avisos del reto " + (r.id || ""), av); });
            if (!Phaser || !el || !G) return Promise.resolve(false);
            return Promise.all([fuentesListas(), G.preparar(Object.keys(S.objetos))]).then(function () {
                return new Promise(function (resolve) {
                    espera = resolve;
                    juego = new Phaser.Game({
                        type: Phaser.AUTO, parent: el, backgroundColor: "#0b1c3d", banner: false,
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
            if (!on && escena.puntero && !escena.puntero.demo) escena.subir(escena.puntero.ux || escena.puntero.x0, escena.puntero.uy || escena.puntero.y0, escena.puntero.id);
        },
        ayudaAutomatica: function (on) { if (escena) escena.ayudaAuto = !!on; },
        encender: conEscena(function () { sonar("encender"); return escena.tw({ targets: escena.amb, ilum: 1, duration: 900 }); }),
        ponerCesta: conEscena(function () {
            var c = escena.tolva;
            if (c.activo) { c.golpe = escena.t; return sleep(300); }
            c.activo = true;
            sonar("tolvaSube");
            setTimeout(function () { if (escena) { escena.onomato("¡Clack!", 640, 400, "#ebfbee", "#2b8a3e"); escena.chispas(640, 470, 12, "chispa", [0x69db7c, 0xffffff, 0xffd43b], { vel: 200, g: 120, vida: 1, s: 0.3 }); c.velObj = 4; setTimeout(function () { c.velObj = 0.6; }, 900); } }, 700);
            return escena.tw({ targets: c, y: L.tolva.y, a: 1, duration: 900, ease: "Back.easeOut" });
        }),
        cargarReto: conEscena(function (n) { return escena.cargarReto(n); }),
        iniciarReto: conEscena(function () { return escena.iniciarReto(); }),
        senalar: conEscena(function (que) { return escena.senalar(que); }),
        celebrarReto: conEscena(function () { return escena.celebrarReto(); }),
        guardarCesta: conEscena(function () { return escena.guardarCesta(); }),
        demo: conEscena(function (mano, op) { return escena.demo(mano, op); }),
        cancelarDemo: function () { if (escena) escena.demoCancel = true; },
        cinematica: conEscena(function (t) { return escena.cinematica(t); }),
        guia: conEscena(function (mano) { return escena.guiaMec(mano); }),
        mecanica: function () { return escena ? escena.mec : null; },
        fiesta: function (on) { if (escena) escena.amb.fiesta = on ? 3 : 0; },
        pausar: function (on) { if (!escena) return; escena.pausado = !!on; if (on) escena.tweens.pauseAll(); else escena.tweens.resumeAll(); },
        nivel: function () { return { nivel: S.nivel, total: S.retos.length, reto: S.reto }; },
        progreso: function () { return escena && escena.estadoReto ? R.progreso(escena.estadoReto) : { n: 0, total: 3, faltan: 3 }; },
        cestaActiva: function () { return escena && escena.tolva.activo ? S.objetivo : null; },
        aPantalla: aPantalla,
        /** Pruebas: gestos sin dedo. */
        probar: {
            escena: function () { return escena; },
            objetos: function () { return escena.objs.filter(function (o) { return o.vivo; }).map(function (o) { return { id: o.id, clase: o.clase, estado: o.estado, x: Math.round(o.x), y: Math.round(o.y), visto: !!o.visto }; }); },
            tocar: function (id) { var o = escena.objPorId(id); if (!o) return null; escena.bajar(o.x, o.y, 91, false); return escena.subir(o.x, o.y, 91); },
            toque: function (x, y) { escena.bajar(x, y, 93, false); return escena.subir(x, y, 93); },
            /** Arrastra el objeto `id` hasta la boca de la tolva (o a x, y) con un dedo simulado. */
            arrastrar: function (id, x, y) {
                var o = escena.objPorId(id); if (!o) return null;
                var x1 = x == null ? 640 : x, y1 = y == null ? 450 : y, x0 = o.x, y0 = o.y;
                escena.bajar(x0, y0, 92, false);
                for (var k = 1; k <= 10; k++) escena.mover(lerp(x0, x1, k / 10), lerp(y0, y1, k / 10), 92);
                return escena.subir(x1, y1, 92);
            },
            /** Aprieta la prensa ms milisegundos (nivel 2). */
            apretar: function (ms) {
                var o = escena.mecS.actual; if (!o) return Promise.resolve(null);
                escena.bajar(o.x, o.y, 94, false);
                return sleep(ms || 1200).then(function () { escena.subir(o.x, o.y, 94); return escena.mecS.probado; });
            },
            /** Pasa la lupa sobre la cápsula `id` (nivel 4). */
            mirar: function (id) {
                var o = escena.objPorId(id); if (!o) return Promise.resolve(null);
                var LU = escena.LU;
                escena.bajar(LU.x, LU.y, 95, false);
                escena.mover(o.x + 52, o.y + 52, 95);
                return sleep(600).then(function () { escena.subir(o.x + 52, o.y + 52, 95); return o.visto; });
            },
            mec: function () { return escena.mecS; }
        }
    };
})(typeof window !== "undefined" ? window : globalThis);
