/**
 * EscenaCaja — «¡Descubre el Objeto Escondido! (oso de peluche)», La Caja Misteriosa de Texturas (Multisensorial, 3-4 años,
 * § 19 de docs/juegos/polimotor/estructura.md). Phaser 4, mundo de 1280 × 720. Cuatro niveles, cada uno con su escenario
 * pintado, su fondo vivo y su gesto; 4 retos sorteados por nivel y 4 opciones por reto:
 *   arrastrar  El Cofre Mágico (sala del tesoro): arrastrar la tarjeta hasta la cerradura (imán de 130 px).
 *   inflar     Los Globos Mensajeros (pradera y cielo): mantener el dedo sobre un objeto (juego.inflarMs) infla su globo y lo sube a la nube.
 *   empujar    La Isla del Tesoro (playa): empujar el objeto hacia el mar (≥ juego.empujarMin px); una ola lo lleva surfeando a la isla.
 *   rodear     La Noche de las Estrellas (azotea): dibujar un círculo alrededor del objeto (≥ juego.rodearGrados); el trazo es un aro de estrellas.
 * Cómo está organizada la mecánica por nivel: cada nivel tiene su entrada en las tablas FONDO (fondo pintado), AMB (capa
 * viva), NIV (posición del cofre y de la fila de objetos, y los ganchos crear / tick / fx / alAcierto / regreso), GESTOS (el
 * dedo: bajar / mover / subir) y GESTO_DEMO (puntos con los que la mano de la demo y las pruebas hacen el gesto). MEC_GESTO dice
 * qué gesto usa cada nivel. Todos terminan en saltoAlCofre → resultado (gemas una por una, acierto / casi / lejano).
 * Comprobación común: las 3 gemas de pista se revisan una por una (tic; verde si el objeto cumple, gris y tiembla si no) y
 * luego el resultado: acierto (el cofre se abre y el objeto sale de un salto con «¡Tadaa-ding!»), casi (luz amarilla y la
 * reacción propia del objeto) o lejano (¡Toc-toc!, luz naranja). Decide ReglasCaja (reglas.js); dibuja GraficosCaja.
 */
(function (global) {
    "use strict";

    var R = global.ReglasCaja;
    var G = global.GraficosCaja;
    var Phaser = global.Phaser;
    var W = 1280, H = 720;
    var FUENTE = "Fredoka, 'Arial Rounded MT Bold', Arial, sans-serif";
    var DORADO = 0xffd43b, VERDE = 0x40c057, AMARILLO = 0xfcc419, NARANJA = 0xff922b, AZUL = 0x339af0;
    var CONFETI = [0xff6b6b, 0xffd43b, 0x69db7c, 0x4dabf7, 0xb197fc, 0xf783ac, 0xffa94d];
    var ORO = [0xffd43b, 0xfff3bf, 0xffe066, 0xfab005];
    var PELUSAS = [0xfff3bf, 0xffe8cc, 0xf8f0fc, 0xffffff];
    var GRANOS = [0xc9a26b, 0x8c6a35, 0xe2c08d, 0x6e4f22];
    /** Cofre de un nivel: `y` es la base; con escala `s` (el del nivel 1 es de tamaño completo). lock = cerradura, boca = salida del tesoro. */
    function cofreEn(x, y, s, altavoz, llavin) {
        return {
            x: x, y: y, s: s, tapaY: -182, lock: { x: x, y: y + (290 - 422) * s }, boca: { x: x, y: y + (236 - 422) * s },
            gemas: [[-80, -46], [0, -46], [80, -46]], altavoz: altavoz, llavin: llavin, escalaLlavin: 0.55,
            cae: y - 62 * s, insignia: y + (236 - 422) * s + 54, aviso: y + (236 - 422) * s - 86
        };
    }
    /** Diseño de cada nivel (cofre y fila de objetos). Los ganchos de cada nivel (montar objetos, tick, fx, regreso) se agregan abajo. */
    var NIV = {
        arrastrar: { cofre: cofreEn(640, 422, 1, { x: 884, y: 248 }, { x: 392, y: 334 }), tarjetas: { xs: [295, 525, 755, 985], y: 590, escalaObj: 0.56, mitad: 90 } },
        inflar: { cofre: cofreEn(640, 345, 0.8, { x: 850, y: 214 }, { x: 436, y: 292 }), tarjetas: { xs: [295, 525, 755, 985], y: 585, escalaObj: 0.5, mitad: 92 } },
        empujar: { cofre: cofreEn(640, 345, 0.8, { x: 850, y: 214 }, { x: 436, y: 292 }), tarjetas: { xs: [295, 525, 755, 985], y: 592, escalaObj: 0.5, mitad: 92 } },
        rodear: { cofre: cofreEn(640, 345, 0.8, { x: 850, y: 214 }, { x: 436, y: 292 }), tarjetas: { xs: [295, 525, 755, 985], y: 575, escalaObj: 0.5, mitad: 92 } }
    };
    NIV.inflar.cofre.llega = { x: 640, y: 397 };
    NIV.empujar.cofre.llega = { x: 640, y: 400 };
    NIV.rodear.cofre.llega = { x: 640, y: 450 };
    var L = {
        cofre: NIV.arrastrar.cofre,
        tarjetas: NIV.arrastrar.tarjetas,
        iman: 130,
        marcador: { x: 210, y: 46 }
    };

    var cb = {};
    var S = { cfg: null, fichas: {}, acts: [], a: 0, act: {}, i: 0, juego: {}, partida: { escondidos: [] }, ctxAct: null, conjuntoAnterior: null, hallados: [[], [], [], []] };
    var juego = null, escena = null, el = null, espera = null;

    // ------------------------------------------------------------------ utilidades

    function emitir(n, d) { if (cb[n]) { try { cb[n](d); } catch (e) { console.error("[Caja] evento " + n, e); } } }
    function sonar(n, a) { var s = global.SonidosCaja; if (s && typeof s[n] === "function") { try { s[n](a); } catch (e) { /* sin audio */ } } }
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
    /** Podio de piedra de dos escalones bajo el cofre (cofre apoyado en y = 424). */
    function podio(x, tono) {
        tono = tono || ["#6a6384", "#554e6f", "#3e3855"];
        sombraSuelo(x, 640, 494, 300, 22, 0.5);
        x.fillStyle = tono[2]; redondo(x, 396, 458, 488, 34, 8); x.fill();
        x.fillStyle = tono[0]; redondo(x, 396, 452, 488, 12, 6); x.fill();
        x.fillStyle = tono[1]; redondo(x, 440, 424, 400, 38, 8); x.fill();
        x.fillStyle = tono[0]; redondo(x, 440, 418, 400, 12, 6); x.fill();
        x.strokeStyle = "rgba(0,0,0,0.25)"; x.lineWidth = 2;
        [520, 640, 760].forEach(function (px) { x.beginPath(); x.moveTo(px, 430); x.lineTo(px, 460); x.stroke(); });
    }

    // ------------------------------------------------------------------ fondos pintados (Canvas 2D, una vez)

    var BEAM = [[300, 300], [412, 300], [820, 720], [560, 720]];   // haz del vitral hasta el piso (la capa viva mueve el polvo por él)
    var ANTORCHAS = [[236, 214], [1022, 214]];
    var BRILLOS = [[1060, 452], [1102, 438], [1138, 462], [1086, 470], [322, 470], [300, 478], [1036, 474]];

    function monedaPintada(x, cx, cy, s, r) {
        var t = r();
        x.fillStyle = t < 0.33 ? "#ffd43b" : t < 0.66 ? "#fab005" : "#ffe066"; x.strokeStyle = "#a35c00"; x.lineWidth = 1.6;
        x.beginPath(); x.ellipse(cx, cy, 11 * s, 6 * s, (r() - 0.5) * 0.6, 0, Math.PI * 2); x.fill(); x.stroke();
        x.strokeStyle = "rgba(163,92,0,0.55)"; x.beginPath(); x.ellipse(cx, cy, 6 * s, 3 * s, 0, 0, Math.PI * 2); x.stroke();
    }
    function montonMonedas(x, cx, base, ancho, alto, r) {
        sombraSuelo(x, cx, base + 4, ancho * 0.62, 12, 0.5);
        for (var k = 0; k < 150; k++) {
            var u = r(), h = Math.pow(r(), 0.7), px = cx + (u - 0.5) * ancho * (1 - h * 0.85), py = base - h * alto + (r() - 0.5) * 6;
            monedaPintada(x, px, py, 0.9 + r() * 0.5, r);
        }
        [["#fa5252", -30], ["#4dabf7", 18], ["#69db7c", 4]].forEach(function (g, k) {
            x.fillStyle = g[0]; x.strokeStyle = "#fff"; x.lineWidth = 2;
            x.beginPath(); x.arc(cx + g[1], base - alto * (0.35 + k * 0.12), 6, 0, 6.3); x.fill(); x.stroke();
        });
    }
    function armadura(x, cx, base) {
        sombraSuelo(x, cx, base + 2, 62, 10, 0.55);
        var acero = degradado(x, cx - 40, 0, cx + 40, 0, [[0, "#6c757d"], [0.4, "#dee2e6"], [1, "#868e96"]]);
        x.strokeStyle = "#343a40"; x.lineWidth = 3;
        // alabarda
        x.fillStyle = "#8a5a2b"; x.fillRect(cx + 56, base - 270, 7, 270);
        x.fillStyle = acero; x.beginPath(); x.moveTo(cx + 59, base - 292); x.lineTo(cx + 84, base - 252); x.lineTo(cx + 59, base - 238); x.lineTo(cx + 40, base - 262); x.closePath(); x.fill(); x.stroke();
        // peana, piernas, torso, brazos, casco
        x.fillStyle = "#495057"; redondo(x, cx - 44, base - 14, 88, 14, 5); x.fill();
        x.fillStyle = acero; [-30, 6].forEach(function (d) { redondo(x, cx + d, base - 108, 24, 96, 7); x.fill(); x.stroke(); });
        redondo(x, cx - 38, base - 200, 76, 100, 16); x.fill(); x.stroke();
        redondo(x, cx - 56, base - 196, 22, 80, 10); x.fill(); x.stroke(); redondo(x, cx + 34, base - 196, 22, 80, 10); x.fill(); x.stroke();
        x.fillStyle = "rgba(255,255,255,0.4)"; x.fillRect(cx - 14, base - 190, 8, 70);
        x.fillStyle = "#c92a2a"; x.fillRect(cx - 38, base - 128, 76, 8);
        x.fillStyle = acero; x.beginPath(); x.arc(cx, base - 226, 27, Math.PI, 0); x.lineTo(cx + 27, base - 204); x.lineTo(cx - 27, base - 204); x.closePath(); x.fill(); x.stroke();
        x.fillStyle = "#212529"; x.fillRect(cx - 18, base - 228, 36, 7);
        x.fillStyle = "#fa5252"; x.beginPath(); x.moveTo(cx - 6, base - 252); x.quadraticCurveTo(cx + 4, base - 290, cx + 32, base - 270); x.quadraticCurveTo(cx + 14, base - 266, cx + 8, base - 252); x.closePath(); x.fill();
    }
    function vitral(x, cx, y0, y1) {
        var w = 134;
        x.fillStyle = "#2a2540"; x.beginPath(); x.moveTo(cx - w / 2 - 12, y1 + 10); x.lineTo(cx - w / 2 - 12, y0 + w / 2); x.arc(cx, y0 + w / 2, w / 2 + 12, Math.PI, 0); x.lineTo(cx + w / 2 + 12, y1 + 10); x.closePath(); x.fill();
        x.save(); x.beginPath(); x.moveTo(cx - w / 2, y1); x.lineTo(cx - w / 2, y0 + w / 2); x.arc(cx, y0 + w / 2, w / 2, Math.PI, 0); x.lineTo(cx + w / 2, y1); x.closePath(); x.clip();
        var vidrios = ["#e03131", "#1c7ed6", "#f59f00", "#2f9e44", "#7048e8", "#f76707"], rr = azar(5);
        for (var j = 0; j < 7; j++) for (var i = 0; i < 4; i++) {
            x.fillStyle = vidrios[Math.floor(rr() * vidrios.length)];
            x.fillRect(cx - w / 2 + i * w / 4, y0 + j * (y1 - y0) / 7, w / 4 + 1, (y1 - y0) / 7 + 1);
        }
        var g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, "rgba(255,255,255,0.55)"); g.addColorStop(1, "rgba(255,255,255,0.1)");
        x.fillStyle = g; x.fillRect(cx - w / 2, y0, w, y1 - y0);
        x.strokeStyle = "#1e1a30"; x.lineWidth = 5;
        for (var a = 1; a < 4; a++) { x.beginPath(); x.moveTo(cx - w / 2 + a * w / 4, y0); x.lineTo(cx - w / 2 + a * w / 4, y1); x.stroke(); }
        for (var b = 1; b < 7; b++) { x.beginPath(); x.moveTo(cx - w / 2, y0 + b * (y1 - y0) / 7); x.lineTo(cx + w / 2, y0 + b * (y1 - y0) / 7); x.stroke(); }
        x.restore();
        x.strokeStyle = "#1e1a30"; x.lineWidth = 6; x.beginPath(); x.moveTo(cx - w / 2, y1); x.lineTo(cx - w / 2, y0 + w / 2); x.arc(cx, y0 + w / 2, w / 2, Math.PI, 0); x.lineTo(cx + w / 2, y1); x.stroke();
        x.fillStyle = "#4a4466"; redondo(x, cx - w / 2 - 18, y1, w + 36, 14, 4); x.fill();
    }
    function estandarte(x, cx, y0) {
        x.fillStyle = "#5c3a1a"; redondo(x, cx - 44, y0 - 8, 88, 10, 5); x.fill();
        x.fillStyle = "#e8a317"; x.beginPath(); x.arc(cx - 46, y0 - 3, 6, 0, 6.3); x.arc(cx + 46, y0 - 3, 6, 0, 6.3); x.fill();
        x.fillStyle = degradado(x, 0, y0, 0, y0 + 230, [[0, "#c2255c"], [1, "#7a1236"]]);
        x.beginPath(); x.moveTo(cx - 36, y0); x.lineTo(cx + 36, y0); x.lineTo(cx + 36, y0 + 220); x.lineTo(cx, y0 + 190); x.lineTo(cx - 36, y0 + 220); x.closePath(); x.fill();
        x.strokeStyle = "#ffd43b"; x.lineWidth = 4; x.stroke();
        // emblema: estrella con llave
        x.fillStyle = "#ffd43b"; x.beginPath();
        for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rd = i % 2 ? 11 : 26; x.lineTo(cx + Math.cos(a) * rd, y0 + 70 + Math.sin(a) * rd); }
        x.closePath(); x.fill();
        x.strokeStyle = "#7a1236"; x.lineWidth = 4; x.beginPath(); x.arc(cx, y0 + 66, 5, 0, 6.3); x.moveTo(cx, y0 + 71); x.lineTo(cx, y0 + 88); x.moveTo(cx, y0 + 82); x.lineTo(cx + 7, y0 + 82); x.stroke();
        x.strokeStyle = "#ffd43b"; x.lineWidth = 3; x.beginPath(); x.moveTo(cx - 24, y0 + 150); x.lineTo(cx + 24, y0 + 150); x.moveTo(cx - 24, y0 + 160); x.lineTo(cx + 24, y0 + 160); x.stroke();
    }
    function escudo(x, cx, cy) {
        x.strokeStyle = "#868e96"; x.lineWidth = 7; x.lineCap = "round";
        x.beginPath(); x.moveTo(cx - 50, cy - 56); x.lineTo(cx + 50, cy + 56); x.moveTo(cx + 50, cy - 56); x.lineTo(cx - 50, cy + 56); x.stroke();
        x.strokeStyle = "#dee2e6"; x.lineWidth = 3; x.beginPath(); x.moveTo(cx - 50, cy - 56); x.lineTo(cx + 50, cy + 56); x.moveTo(cx + 50, cy - 56); x.lineTo(cx - 50, cy + 56); x.stroke();
        x.fillStyle = "#1c7ed6"; x.strokeStyle = "#ffd43b"; x.lineWidth = 5;
        x.beginPath(); x.moveTo(cx - 28, cy - 34); x.lineTo(cx + 28, cy - 34); x.lineTo(cx + 28, cy + 6); x.quadraticCurveTo(cx + 26, cy + 34, cx, cy + 46); x.quadraticCurveTo(cx - 26, cy + 34, cx - 28, cy + 6); x.closePath(); x.fill(); x.stroke();
        x.fillStyle = "#ffd43b"; x.fillRect(cx - 4, cy - 28, 8, 62); x.fillRect(cx - 22, cy - 6, 44, 8);
    }
    function antorcha(x, cx, cy) {
        var g = x.createRadialGradient(cx, cy - 20, 4, cx, cy - 20, 170); g.addColorStop(0, "rgba(255,160,40,0.5)"); g.addColorStop(1, "rgba(255,120,20,0)");
        x.fillStyle = g; x.fillRect(cx - 180, cy - 190, 360, 380);
        x.fillStyle = "#3b2a1a"; redondo(x, cx - 6, cy - 10, 12, 62, 4); x.fill();
        x.strokeStyle = "#495057"; x.lineWidth = 6; x.lineCap = "round";
        x.beginPath(); x.moveTo(cx - 20, cy + 12); x.lineTo(cx - 20, cy + 24); x.lineTo(cx + 20, cy + 24); x.lineTo(cx + 20, cy + 12); x.moveTo(cx, cy + 24); x.lineTo(cx, cy + 58); x.stroke();
        x.fillStyle = "#6c757d"; x.beginPath(); x.moveTo(cx - 14, cy - 8); x.lineTo(cx + 14, cy - 8); x.lineTo(cx + 9, cy + 8); x.lineTo(cx - 9, cy + 8); x.closePath(); x.fill();
    }
    function fondoTesoro() {
        var c = lienzo(W, H), x = c.getContext("2d"), r = azar(11);
        // muro de piedra (bloques)
        x.fillStyle = degradado(x, 0, 0, 0, 490, [[0, "#2f2a45"], [1, "#4e4768"]]); x.fillRect(0, 0, W, 490);
        for (var j = 0; j < 9; j++) for (var i = -1; i < 10; i++) {
            var bx = i * 140 + (j % 2) * 70, by = j * 56, v = Math.round(66 + r() * 34);
            x.fillStyle = "rgb(" + v + "," + (v - 6) + "," + (v + 22) + ")"; redondo(x, bx + 3, by + 3, 134, 50, 7); x.fill();
            x.fillStyle = "rgba(255,255,255,0.05)"; x.fillRect(bx + 10, by + 6, 118, 4);
            x.fillStyle = "rgba(0,0,0,0.16)"; x.fillRect(bx + 10, by + 46, 118, 5);
        }
        // vigas del techo
        x.fillStyle = "#2a1a10"; x.fillRect(0, 0, W, 22); x.fillStyle = "#4a2d18"; x.fillRect(0, 22, W, 6);
        [180, 640, 1100].forEach(function (px) { x.fillStyle = "#3a2314"; x.fillRect(px - 14, 0, 28, 52); x.fillStyle = "rgba(0,0,0,0.3)"; x.fillRect(px - 14, 52, 28, 8); });
        // haz del vitral
        var hz = x.createLinearGradient(360, 300, 700, 720); hz.addColorStop(0, "rgba(255,236,160,0.26)"); hz.addColorStop(1, "rgba(255,236,160,0.04)");
        vitral(x, 356, 96, 312);
        x.fillStyle = hz; x.beginPath(); BEAM.forEach(function (p, k) { if (k) x.lineTo(p[0], p[1]); else x.moveTo(p[0], p[1]); }); x.closePath(); x.fill();
        estandarte(x, 72, 96); estandarte(x, 1210, 96);
        antorcha(x, ANTORCHAS[0][0], ANTORCHAS[0][1]); antorcha(x, ANTORCHAS[1][0], ANTORCHAS[1][1]);
        escudo(x, 1126, 232);
        // piso de losas con perspectiva y alfombra
        x.fillStyle = degradado(x, 0, 482, 0, H, [[0, "#2c2638"], [1, "#150f20"]]); x.fillRect(0, 482, W, H - 482);
        x.strokeStyle = "rgba(255,255,255,0.07)"; x.lineWidth = 2;
        for (var k = -10; k <= 10; k++) { x.beginPath(); x.moveTo(640 + k * 70, 482); x.lineTo(640 + k * 200, H); x.stroke(); }
        for (var m = 1; m < 5; m++) { var yy = 482 + (H - 482) * Math.pow(m / 5, 1.5); x.beginPath(); x.moveTo(0, yy); x.lineTo(W, yy); x.stroke(); }
        x.fillStyle = "rgba(0,0,0,0.35)"; x.fillRect(0, 482, W, 8);
        var al = [[330, 484], [950, 484], [1170, H], [110, H]];
        x.fillStyle = degradado(x, 0, 484, 0, H, [[0, "#8e1534"], [1, "#a61e4d"]]); x.beginPath(); al.forEach(function (p, k) { if (k) x.lineTo(p[0], p[1]); else x.moveTo(p[0], p[1]); }); x.closePath(); x.fill();
        x.strokeStyle = "#ffd43b"; x.lineWidth = 6; x.stroke();
        x.strokeStyle = "rgba(255,212,59,0.6)"; x.lineWidth = 3; x.beginPath(); x.moveTo(352, 492); x.lineTo(928, 492); x.lineTo(1124, H - 6); x.lineTo(136, H - 6); x.closePath(); x.stroke();
        for (var d = 0; d < 6; d++) {
            var f = d / 6, ww = lerp(40, 130, f), cy = lerp(520, 700, f), cx = 640;
            x.fillStyle = "rgba(255,212,59,0.22)"; x.beginPath(); x.moveTo(cx, cy - ww * 0.3); x.lineTo(cx + ww, cy); x.lineTo(cx, cy + ww * 0.3); x.lineTo(cx - ww, cy); x.closePath(); x.fill();
        }
        // podio, armadura y montones de monedas
        podio(x);
        armadura(x, 160, 482);
        montonMonedas(x, 1090, 482, 190, 64, r);
        montonMonedas(x, 310, 486, 90, 28, r);
        vineta(x, 0.55);
        return c;
    }

    // ------------------------------------------------------------------ fondos de los niveles 2, 3 y 4 (utilería con sombras de contacto)

    var MOLINO = { x: 195, base: 398, hub: { x: 195, y: 230 } };
    var FARO = { x: 250, base: 334, lamp: { x: 250, y: 176 } };
    var BUHO = { x: 1186, y: 544 };
    var ESTRELLAS = (function () { var r = azar(77), l = []; for (var i = 0; i < 30; i++) l.push({ x: 30 + r() * 1220, y: 20 + r() * 400, f: r() * 6, g: 1.2 + r() * 1.6, s: 1.4 + r() * 1.6 }); return l; })();
    var FAROLITOS = (function () {
        var l = [];
        [[1290, 236, 1000, 318, 34], [-10, 230, 290, 312, 34]].forEach(function (g) {
            for (var k = 0; k < 5; k++) { var u = (k + 0.7) / 5.4, px = lerp(g[0], g[2], u), py = lerp(g[1], g[3], u) + Math.sin(u * Math.PI) * g[4]; l.push({ x: px, y: py, f: k * 1.3 + g[0] }); }
        });
        return l;
    })();

    function nubePintada(x, cx, cy, s, a) {
        x.fillStyle = "rgba(255,255,255," + (a == null ? 0.96 : a) + ")";
        [[0, 0, 62, 26], [-48, 8, 44, 21], [50, 8, 48, 21], [-14, -16, 40, 26], [24, -12, 36, 22]].forEach(function (e) { x.beginPath(); x.ellipse(cx + e[0] * s, cy + e[1] * s, e[2] * s, e[3] * s, 0, 0, 6.3); x.fill(); });
    }
    function molino(x, cx, base) {
        sombraSuelo(x, cx + 26, base + 3, 86, 11, 0.4);
        x.fillStyle = degradado(x, cx - 40, 0, cx + 40, 0, [[0, "#f0dfb8"], [1, "#c9b283"]]);
        x.beginPath(); x.moveTo(cx - 38, base); x.lineTo(cx - 22, base - 150); x.lineTo(cx + 22, base - 150); x.lineTo(cx + 38, base); x.closePath(); x.fill();
        x.strokeStyle = "#8a6d3b"; x.lineWidth = 3; x.stroke();
        x.strokeStyle = "rgba(138,109,59,0.35)"; x.lineWidth = 2;
        for (var j = 1; j < 6; j++) { var yy = base - j * 25, a = lerp(38, 22, j / 6); x.beginPath(); x.moveTo(cx - a, yy); x.lineTo(cx + a, yy); x.stroke(); }
        x.fillStyle = "#c92a2a"; x.beginPath(); x.moveTo(cx - 30, base - 148); x.lineTo(cx, base - 192); x.lineTo(cx + 30, base - 148); x.closePath(); x.fill(); x.strokeStyle = "#7d1717"; x.lineWidth = 3; x.stroke();
        x.fillStyle = "#7a4a1c"; redondo(x, cx - 11, base - 50, 22, 50, 10); x.fill();
        x.fillStyle = "#a5d8ff"; x.beginPath(); x.arc(cx, base - 98, 9, 0, 6.3); x.fill(); x.strokeStyle = "#7a4a1c"; x.lineWidth = 3; x.stroke();
    }
    function casita(x, cx, base) {
        sombraSuelo(x, cx + 12, base + 3, 96, 11, 0.4);
        x.fillStyle = "#fff3d6"; redondo(x, cx - 52, base - 62, 104, 62, 4); x.fill(); x.strokeStyle = "#b08a5a"; x.lineWidth = 3; x.stroke();
        x.fillStyle = "#8a5a2b"; x.fillRect(cx + 24, base - 112, 15, 36);
        x.fillStyle = "#e03131"; x.beginPath(); x.moveTo(cx - 68, base - 58); x.lineTo(cx, base - 114); x.lineTo(cx + 68, base - 58); x.closePath(); x.fill(); x.strokeStyle = "#8c1d1d"; x.lineWidth = 3; x.stroke();
        x.fillStyle = "#74c0fc"; redondo(x, cx - 38, base - 44, 24, 24, 4); x.fill(); x.strokeStyle = "#8a5a2b"; x.lineWidth = 3; x.stroke();
        x.fillStyle = "#8a5a2b"; redondo(x, cx + 8, base - 42, 26, 42, 5); x.fill();
        x.fillStyle = "#ffd43b"; x.beginPath(); x.arc(cx + 27, base - 22, 2.5, 0, 6.3); x.fill();
    }
    function arbolito(x, cx, base, s, tono) {
        sombraSuelo(x, cx + 14 * s, base + 3, 62 * s, 9 * s, 0.38);
        x.fillStyle = "#8a5a2b"; redondo(x, cx - 8 * s, base - 62 * s, 16 * s, 64 * s, 5); x.fill();
        [[0, -96, 46, 0], [-30, -72, 34, 1], [30, -74, 34, 1], [0, -122, 32, 2]].forEach(function (c) {
            x.fillStyle = tono[c[3]]; x.beginPath(); x.arc(cx + c[0] * s, base + c[1] * s, c[2] * s, 0, 6.3); x.fill();
        });
        x.fillStyle = "rgba(255,255,255,0.14)"; x.beginPath(); x.arc(cx - 14 * s, base - 108 * s, 20 * s, 0, 6.3); x.fill();
    }
    function valla(x, x0, x1, y) {
        sombraSuelo(x, (x0 + x1) / 2, y + 4, (x1 - x0) / 2 + 10, 7, 0.3);
        x.fillStyle = "#f8f0dc"; x.strokeStyle = "#b9a47c"; x.lineWidth = 2;
        for (var px = x0; px <= x1; px += 26) { redondo(x, px - 5, y - 40, 10, 42, 3); x.fill(); x.stroke(); }
        x.fillRect(x0 - 6, y - 30, x1 - x0 + 12, 7); x.fillRect(x0 - 6, y - 14, x1 - x0 + 12, 7);
    }
    function florcita(x, cx, cy, col) {
        x.strokeStyle = "#2f9e44"; x.lineWidth = 2; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx, cy + 11); x.stroke();
        x.fillStyle = col; for (var k = 0; k < 5; k++) { var a = k * 1.2566; x.beginPath(); x.arc(cx + Math.cos(a) * 4, cy + Math.sin(a) * 4, 3, 0, 6.3); x.fill(); }
        x.fillStyle = "#ffd43b"; x.beginPath(); x.arc(cx, cy, 2.4, 0, 6.3); x.fill();
    }

    function fondoPradera() {
        var c = lienzo(W, H), x = c.getContext("2d"), r = azar(23);
        x.fillStyle = degradado(x, 0, 0, 0, 500, [[0, "#3c9df0"], [0.55, "#a5d8ff"], [1, "#e7f5ff"]]); x.fillRect(0, 0, W, 500);
        var sol = x.createRadialGradient(1030, 96, 10, 1030, 96, 150); sol.addColorStop(0, "rgba(255,244,180,0.9)"); sol.addColorStop(1, "rgba(255,244,180,0)");
        x.fillStyle = sol; x.fillRect(880, 0, 300, 250);
        x.fillStyle = "#fff3bf"; x.beginPath(); x.arc(1030, 96, 36, 0, 6.3); x.fill();
        ["#fa5252", "#ff922b", "#ffd43b", "#69db7c", "#4dabf7", "#845ef7"].forEach(function (col, k) {
            x.strokeStyle = col; x.globalAlpha = 0.5; x.lineWidth = 11; x.beginPath(); x.arc(1010, 520, 218 - k * 10.5, Math.PI, 0); x.stroke();
        });
        x.globalAlpha = 1;
        nubePintada(x, 330, 150, 0.8, 0.9); nubePintada(x, 880, 120, 0.6, 0.85);
        // colinas lejanas
        x.fillStyle = "#8ce99a"; x.beginPath(); x.moveTo(0, 430); x.quadraticCurveTo(220, 350, 460, 430); x.quadraticCurveTo(700, 384, 900, 436); x.quadraticCurveTo(1100, 380, 1280, 430); x.lineTo(1280, 520); x.lineTo(0, 520); x.fill();
        x.fillStyle = "rgba(255,255,255,0.18)"; x.beginPath(); x.moveTo(0, 438); x.quadraticCurveTo(220, 360, 460, 438); x.lineTo(460, 450); x.lineTo(0, 450); x.fill();
        molino(x, MOLINO.x, MOLINO.base);
        casita(x, 1092, 410);
        x.fillStyle = "#69db7c"; x.beginPath(); x.moveTo(0, 474); x.quadraticCurveTo(300, 420, 600, 480); x.quadraticCurveTo(900, 432, 1280, 474); x.lineTo(1280, 540); x.lineTo(0, 540); x.fill();
        arbolito(x, 388, 456, 1, ["#2f9e44", "#37b24d", "#51cf66"]);
        arbolito(x, 930, 458, 0.86, ["#2b8a3e", "#40c057", "#69db7c"]);
        // pradera con franjas
        x.fillStyle = degradado(x, 0, 482, 0, H, [[0, "#8fd14f"], [1, "#4a9a2a"]]); x.fillRect(0, 482, W, H - 482);
        x.fillStyle = "rgba(255,255,255,0.05)"; for (var s = -4; s < 14; s++) { x.beginPath(); x.moveTo(s * 120, 482); x.lineTo(s * 120 + 60, 482); x.lineTo(s * 120 - 60 + 180, H); x.lineTo(s * 120 - 60 + 120, H); x.closePath(); x.fill(); }
        x.fillStyle = "rgba(0,0,0,0.12)"; x.fillRect(0, 482, W, 5);
        valla(x, 18, 150, 484); valla(x, 1130, 1262, 484);
        for (var f = 0; f < 34; f++) { var fx = r() < 0.5 ? 10 + r() * 180 : 1090 + r() * 180, fy = 510 + r() * 190; florcita(x, fx, fy, ["#ff8787", "#ffd43b", "#fff", "#da77f2", "#74c0fc"][f % 5]); }
        for (var g = 0; g < 28; g++) { var gx = r() * W, gy = 500 + r() * 210; x.strokeStyle = "rgba(34,110,20,0.5)"; x.lineWidth = 2; x.beginPath(); x.moveTo(gx, gy); x.lineTo(gx - 3, gy - 9); x.moveTo(gx + 3, gy); x.lineTo(gx + 5, gy - 8); x.stroke(); }
        vineta(x, 0.22, "0,40,80");
        return c;
    }

    function sombrilla(x, cx, base) {
        sombraSuelo(x, cx + 46, base + 6, 80, 11, 0.32);
        x.strokeStyle = "#8a5a2b"; x.lineWidth = 6; x.lineCap = "round"; x.beginPath(); x.moveTo(cx + 6, base); x.lineTo(cx - 6, base - 112); x.stroke();
        var cy = base - 106;
        for (var k = 0; k < 6; k++) {
            x.fillStyle = k % 2 ? "#ffffff" : "#e03131"; x.beginPath(); x.moveTo(cx - 6, cy - 16);
            x.arc(cx - 6, cy, 70, Math.PI + k * Math.PI / 6, Math.PI + (k + 1) * Math.PI / 6); x.closePath(); x.fill();
        }
        x.strokeStyle = "rgba(0,0,0,0.2)"; x.lineWidth = 2; x.beginPath(); x.arc(cx - 6, cy, 70, Math.PI, 0); x.stroke();
    }
    function castillo(x, cx, base) {
        sombraSuelo(x, cx, base + 4, 84, 11, 0.32);
        x.fillStyle = "#e3b673"; x.strokeStyle = "#b9894a"; x.lineWidth = 2;
        [[-46, 44, 50], [-14, 34, 62], [18, 36, 50], [46, 34, 40]].forEach(function (t) {
            redondo(x, cx + t[0] - 18, base - t[2], 36, t[2] + 2, 5); x.fill(); x.stroke();
            for (var m = 0; m < 3; m++) { x.fillRect(cx + t[0] - 18 + m * 13, base - t[2] - 8, 9, 9); }
        });
        x.fillStyle = "#c99a55"; redondo(x, cx - 12, base - 24, 24, 26, 10); x.fill();
        x.strokeStyle = "#8a5a2b"; x.lineWidth = 3; x.beginPath(); x.moveTo(cx - 14, base - 72); x.lineTo(cx - 14, base - 100); x.stroke();
        x.fillStyle = "#e03131"; x.beginPath(); x.moveTo(cx - 14, base - 100); x.lineTo(cx + 10, base - 93); x.lineTo(cx - 14, base - 86); x.closePath(); x.fill();
    }
    function concha(x, cx, cy, col, s) {
        x.fillStyle = col; x.strokeStyle = "rgba(120,70,40,0.55)"; x.lineWidth = 1.5;
        x.beginPath(); x.moveTo(cx, cy + 9 * s); x.quadraticCurveTo(cx - 14 * s, cy - 2 * s, cx - 8 * s, cy - 10 * s); x.quadraticCurveTo(cx, cy - 14 * s, cx + 8 * s, cy - 10 * s); x.quadraticCurveTo(cx + 14 * s, cy - 2 * s, cx, cy + 9 * s); x.fill(); x.stroke();
        for (var k = -2; k <= 2; k++) { x.beginPath(); x.moveTo(cx, cy + 8 * s); x.lineTo(cx + k * 3.4 * s, cy - 10 * s); x.stroke(); }
    }
    function palmera(x, bx, by, tx, ty) {
        sombraSuelo(x, bx + 40, by + 4, 90, 10, 0.3);
        x.lineCap = "round";
        x.strokeStyle = "#7a4a1c"; x.lineWidth = 17; x.beginPath(); x.moveTo(bx, by); x.quadraticCurveTo(bx + 4, (by + ty) / 2, tx, ty); x.stroke();
        x.strokeStyle = "#a0692f"; x.lineWidth = 11; x.beginPath(); x.moveTo(bx, by); x.quadraticCurveTo(bx + 4, (by + ty) / 2, tx, ty); x.stroke();
        x.strokeStyle = "rgba(60,30,8,0.35)"; x.lineWidth = 2;
        for (var k = 1; k < 9; k++) { var u = k / 9, px = (1 - u) * (1 - u) * bx + 2 * u * (1 - u) * (bx + 4) + u * u * tx, py = (1 - u) * (1 - u) * by + 2 * u * (1 - u) * ((by + ty) / 2) + u * u * ty; x.beginPath(); x.moveTo(px - 8, py); x.lineTo(px + 8, py + 2); x.stroke(); }
        [[-150, -10], [-120, -62], [-60, -92], [10, -98], [70, -80], [125, -44], [150, 2]].forEach(function (h, k) {
            x.fillStyle = k % 2 ? "#2f9e44" : "#37b24d"; x.strokeStyle = "#1b6b2a"; x.lineWidth = 2;
            x.beginPath(); x.moveTo(tx, ty); x.quadraticCurveTo(tx + h[0] * 0.5, ty + h[1] - 22, tx + h[0], ty + h[1] + 40); x.quadraticCurveTo(tx + h[0] * 0.5, ty + h[1] + 6, tx, ty + 4); x.fill(); x.stroke();
        });
        x.fillStyle = "#6b4423"; [[-8, 12], [8, 14], [0, 24]].forEach(function (c) { x.beginPath(); x.arc(tx + c[0], ty + c[1], 8, 0, 6.3); x.fill(); });
    }
    function faro(x, cx, base) {
        x.fillStyle = "#6c757d"; x.beginPath(); x.ellipse(cx, base + 4, 96, 24, 0, 0, 6.3); x.fill();
        x.fillStyle = "#868e96"; x.beginPath(); x.ellipse(cx - 20, base - 2, 56, 17, 0, 0, 6.3); x.fill();
        sombraSuelo(x, cx + 20, base + 22, 110, 9, 0.3);
        var top = base - 138;
        for (var k = 0; k < 4; k++) {
            var y0 = base - k * 34, y1 = y0 - 34, w0 = lerp(27, 19, k / 4), w1 = lerp(27, 19, (k + 1) / 4);
            x.fillStyle = k % 2 ? "#ffffff" : "#e03131"; x.beginPath(); x.moveTo(cx - w0, y0); x.lineTo(cx - w1, y1); x.lineTo(cx + w1, y1); x.lineTo(cx + w0, y0); x.closePath(); x.fill();
        }
        x.strokeStyle = "rgba(0,0,0,0.25)"; x.lineWidth = 2; x.beginPath(); x.moveTo(cx - 27, base); x.lineTo(cx - 19, top); x.lineTo(cx + 19, top); x.lineTo(cx + 27, base); x.stroke();
        x.fillStyle = "#495057"; redondo(x, cx - 30, top - 6, 60, 10, 3); x.fill();
        x.fillStyle = "#ffe066"; redondo(x, cx - 15, top - 30, 30, 26, 6); x.fill(); x.strokeStyle = "#495057"; x.lineWidth = 3; x.stroke();
        x.fillStyle = "#c92a2a"; x.beginPath(); x.moveTo(cx - 20, top - 30); x.lineTo(cx, top - 50); x.lineTo(cx + 20, top - 30); x.closePath(); x.fill();
    }

    function fondoPlaya() {
        var c = lienzo(W, H), x = c.getContext("2d"), r = azar(31);
        x.fillStyle = degradado(x, 0, 0, 0, 300, [[0, "#4aa8f0"], [1, "#d5f0ff"]]); x.fillRect(0, 0, W, 300);
        var sol = x.createRadialGradient(1040, 96, 10, 1040, 96, 140); sol.addColorStop(0, "rgba(255,244,180,0.95)"); sol.addColorStop(1, "rgba(255,244,180,0)");
        x.fillStyle = sol; x.fillRect(900, 0, 280, 240); x.fillStyle = "#fff3bf"; x.beginPath(); x.arc(1040, 96, 34, 0, 6.3); x.fill();
        nubePintada(x, 470, 120, 0.8, 0.9); nubePintada(x, 800, 84, 0.55, 0.85); nubePintada(x, 120, 90, 0.6, 0.85);
        x.fillStyle = degradado(x, 0, 292, 0, 512, [[0, "#7fdbea"], [0.35, "#22b8cf"], [1, "#0b7285"]]); x.fillRect(0, 292, W, 220);
        x.fillStyle = "rgba(255,255,255,0.35)"; x.fillRect(0, 291, W, 3);
        for (var k = 0; k < 40; k++) { var wy = 300 + Math.pow(r(), 1.4) * 200; x.fillStyle = "rgba(255,255,255," + (0.08 + r() * 0.14) + ")"; x.beginPath(); x.ellipse(r() * W, wy, 18 + (wy - 290) * 0.18, 2 + (wy - 290) * 0.012, 0, 0, 6.3); x.fill(); }
        faro(x, FARO.x, FARO.base);
        // la isla del cofre
        x.fillStyle = "rgba(8,60,80,0.35)"; x.beginPath(); x.ellipse(668, 396, 360, 17, 0, 0, 6.3); x.fill();
        x.fillStyle = "rgba(255,255,255,0.55)"; x.beginPath(); x.ellipse(660, 384, 352, 26, 0, 0, 6.3); x.fill();
        x.fillStyle = "#e3c389"; x.beginPath(); x.ellipse(660, 378, 346, 33, 0, 0, 6.3); x.fill();
        x.fillStyle = degradado(x, 0, 338, 0, 410, [[0, "#f8e4b0"], [1, "#e2bf82"]]); x.beginPath(); x.ellipse(660, 372, 340, 32, 0, 0, 6.3); x.fill();
        x.fillStyle = "#51cf66"; x.beginPath(); x.ellipse(406, 352, 46, 12, 0, 0, 6.3); x.fill(); x.fillStyle = "#2f9e44"; x.beginPath(); x.ellipse(420, 346, 26, 10, 0, 0, 6.3); x.fill();
        x.fillStyle = "#868e96"; x.beginPath(); x.ellipse(920, 372, 22, 12, 0, 0, 6.3); x.fill(); x.fillStyle = "#adb5bd"; x.beginPath(); x.ellipse(914, 368, 14, 8, 0, 0, 6.3); x.fill();
        sombraSuelo(x, 640, 352, 150, 13, 0.4);
        palmera(x, 962, 370, 1018, 214);
        // orilla de arena con espuma
        x.fillStyle = "rgba(255,255,255,0.8)"; x.beginPath(); x.moveTo(0, 494); for (var u = 0; u <= 32; u++) x.lineTo(u * 40, 498 + Math.sin(u * 0.9) * 4); x.lineTo(W, 560); x.lineTo(0, 560); x.fill();
        x.fillStyle = degradado(x, 0, 506, 0, H, [[0, "#dcb878"], [0.12, "#f3dba6"], [1, "#e6c58c"]]);
        x.beginPath(); x.moveTo(0, 506); for (var v = 0; v <= 32; v++) x.lineTo(v * 40, 510 + Math.sin(v * 0.9 + 1) * 5); x.lineTo(W, H); x.lineTo(0, H); x.fill();
        x.fillStyle = "rgba(120,80,30,0.1)"; for (var q = 0; q < 70; q++) { x.beginPath(); x.arc(r() * W, 530 + r() * 190, 1 + r() * 1.5, 0, 6.3); x.fill(); }
        x.strokeStyle = "rgba(150,110,50,0.18)"; x.lineWidth = 2; for (var m = 0; m < 6; m++) { x.beginPath(); x.moveTo(0, 560 + m * 30); for (var w = 0; w <= 16; w++) x.lineTo(w * 80, 560 + m * 30 + Math.sin(w + m) * 5); x.stroke(); }
        sombrilla(x, 78, 604);
        castillo(x, 1196, 612);
        [[1020, 528, "#ffc9de", 1], [208, 548, "#ffe3a3", 0.9], [560, 696, "#ffd8a8", 1], [925, 700, "#fcc2d7", 1], [165, 694, "#e7f5ff", 0.9], [1095, 566, "#fff0b3", 0.9]].forEach(function (s) { concha(x, s[0], s[1], s[2], s[3]); });
        x.fillStyle = "#ff8787"; x.beginPath(); for (var e = 0; e < 10; e++) { var an = -Math.PI / 2 + e * Math.PI / 5, rd = e % 2 ? 6 : 15; x.lineTo(700 + Math.cos(an) * rd, 702 + Math.sin(an) * rd); } x.closePath(); x.fill();
        vineta(x, 0.2, "0,50,70");
        return c;
    }

    function fondoNoche() {
        var c = lienzo(W, H), x = c.getContext("2d"), r = azar(19);
        x.fillStyle = degradado(x, 0, 0, 0, 600, [[0, "#03051c"], [0.55, "#16184f"], [1, "#3b2f7a"]]); x.fillRect(0, 0, W, 600);
        // vía láctea
        for (var k = 0; k < 26; k++) { x.fillStyle = "rgba(190,170,255,0.035)"; x.beginPath(); x.ellipse(120 + k * 44, 360 - k * 11, 190, 34, -0.35, 0, 6.3); x.fill(); }
        for (var s = 0; s < 190; s++) { x.fillStyle = "rgba(255,255,255," + (0.25 + r() * 0.6) + ")"; x.beginPath(); x.arc(r() * W, r() * 540, 0.5 + r() * 1.3, 0, 6.3); x.fill(); }
        ESTRELLAS.forEach(function (e) { x.fillStyle = "rgba(255,249,219,0.5)"; x.beginPath(); x.arc(e.x, e.y, e.s * 0.7, 0, 6.3); x.fill(); });
        // luna grande
        var halo = x.createRadialGradient(640, 530, 180, 640, 530, 420); halo.addColorStop(0, "rgba(255,249,219,0.28)"); halo.addColorStop(1, "rgba(255,249,219,0)");
        x.fillStyle = halo; x.fillRect(200, 100, 880, 620);
        x.fillStyle = degradado(x, 440, 330, 840, 730, [[0, "#fffbe6"], [1, "#e9dfae"]]); x.beginPath(); x.arc(640, 530, 200, 0, 6.3); x.fill();
        [[560, 450, 30], [730, 480, 22], [690, 400, 14], [590, 540, 18], [770, 560, 26], [520, 500, 12]].forEach(function (cr) { x.fillStyle = "rgba(160,140,90,0.22)"; x.beginPath(); x.arc(cr[0], cr[1], cr[2], 0, 6.3); x.fill(); x.fillStyle = "rgba(255,255,255,0.18)"; x.beginPath(); x.arc(cr[0] - 3, cr[1] - 3, cr[2] * 0.7, 0, 6.3); x.fill(); });
        sombraSuelo(x, 640, 350, 150, 13, 0.35);
        // edificios lejanos con ventanas encendidas
        x.fillStyle = "#1d1b57"; x.beginPath(); x.moveTo(0, 640); for (var b = 0; b < 21; b++) { var bh = 560 + (b * 37) % 56; x.lineTo(b * 64, bh); x.lineTo(b * 64 + 52, bh); } x.lineTo(W, 640); x.fill();
        for (var w = 0; w < 70; w++) { x.fillStyle = r() < 0.5 ? "rgba(255,224,102,0.8)" : "rgba(255,169,77,0.7)"; x.fillRect(8 + r() * 1250, 590 + r() * 44, 4, 5); }
        // tejados con chimeneas
        function tejado(x0, x1, cumbre, cx) {
            x.fillStyle = "#1a1850"; x.beginPath(); x.moveTo(x0, 640); x.lineTo(cx, cumbre); x.lineTo(x1, 640); x.closePath(); x.fill();
            x.strokeStyle = "#7f7bd6"; x.lineWidth = 4; x.beginPath(); x.moveTo(x0, 640); x.lineTo(cx, cumbre); x.lineTo(x1, 640); x.stroke();
            x.strokeStyle = "rgba(120,110,200,0.14)"; x.lineWidth = 2; for (var t = 1; t < 5; t++) { var yy = lerp(cumbre, 640, t / 5); x.beginPath(); x.moveTo(lerp(cx, x0, t / 5), yy); x.lineTo(lerp(cx, x1, t / 5), yy); x.stroke(); }
        }
        function chimenea(cx, base, h) {
            x.fillStyle = "#26235f"; x.fillRect(cx - 24, base - h, 48, h); x.fillStyle = "#3a3786"; x.fillRect(cx - 30, base - h - 8, 60, 12);
            x.strokeStyle = "rgba(120,110,200,0.25)"; x.lineWidth = 2; for (var j = 1; j < 4; j++) { x.beginPath(); x.moveTo(cx - 24, base - h + j * h / 4); x.lineTo(cx + 24, base - h + j * h / 4); x.stroke(); }
        }
        tejado(-40, 340, 556, 150); chimenea(262, 606, 52);
        tejado(930, 1330, 548, 1130); chimenea(1186, 600, 50); chimenea(1030, 612, 36);
        // parapet y terraza
        x.fillStyle = "#2a2860"; x.fillRect(0, 640, W, 28); x.fillStyle = "#4a47a0"; x.fillRect(0, 636, W, 8);
        x.strokeStyle = "rgba(0,0,0,0.3)"; x.lineWidth = 2; for (var p = 0; p < 22; p++) { x.beginPath(); x.moveTo(p * 60, 644); x.lineTo(p * 60, 666); x.stroke(); }
        x.fillStyle = degradado(x, 0, 668, 0, H, [[0, "#1c1a4a"], [1, "#0c0b28"]]); x.fillRect(0, 668, W, H - 668);
        x.strokeStyle = "rgba(255,255,255,0.05)"; x.lineWidth = 2; for (var g = -10; g <= 10; g++) { x.beginPath(); x.moveTo(640 + g * 60, 668); x.lineTo(640 + g * 170, H); x.stroke(); }
        // telescopio en la terraza
        sombraSuelo(x, 118, 706, 74, 9, 0.5);
        x.strokeStyle = "#7c6a52"; x.lineWidth = 7; x.lineCap = "round"; [[70, 706], [118, 710], [166, 706]].forEach(function (p) { x.beginPath(); x.moveTo(118, 612); x.lineTo(p[0], p[1]); x.stroke(); });
        x.save(); x.translate(118, 606); x.rotate(-0.62);
        x.fillStyle = degradado(x, 0, -17, 0, 17, [[0, "#f1e9d2"], [1, "#a79a78"]]); redondo(x, -12, -17, 124, 34, 8); x.fill(); x.strokeStyle = "#5c5030"; x.lineWidth = 3; x.stroke();
        x.fillStyle = "#c9a227"; x.fillRect(80, -19, 8, 38); x.fillStyle = "#74c0fc"; x.beginPath(); x.ellipse(116, 0, 5, 14, 0, 0, 6.3); x.fill();
        x.restore();
        x.fillStyle = "#5c5030"; x.beginPath(); x.arc(118, 610, 9, 0, 6.3); x.fill();
        // cuerdas de los farolitos
        x.strokeStyle = "rgba(255,255,255,0.4)"; x.lineWidth = 2;
        [[1290, 236, 1000, 318, 34], [-10, 230, 290, 312, 34]].forEach(function (g2) { x.beginPath(); for (var u = 0; u <= 24; u++) { var t2 = u / 24, px = lerp(g2[0], g2[2], t2), py = lerp(g2[1], g2[3], t2) + Math.sin(t2 * Math.PI) * g2[4]; if (u) x.lineTo(px, py); else x.moveTo(px, py); } x.stroke(); });
        FAROLITOS.forEach(function (f) { x.strokeStyle = "rgba(255,255,255,0.4)"; x.beginPath(); x.moveTo(f.x, f.y); x.lineTo(f.x, f.y + 6); x.stroke(); });
        vineta(x, 0.35, "4,2,24");
        return c;
    }
    var FONDO = { arrastrar: fondoTesoro, inflar: fondoPradera, empujar: fondoPlaya, rodear: fondoNoche };

    // ------------------------------------------------------------------ la escena

    function Escena() { Phaser.Scene.call(this, { key: "caja-misteriosa" }); }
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
            var terminar = function () { if (hecho) return; hecho = true; if (fin) { try { fin(); } catch (e) { console.error("[Caja] tween", e); } } resolve(); };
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
        Object.keys(FONDO).forEach(function (k) { self.lienzoTex("fondo-" + k, FONDO[k]()); });
        this.cameras.main.setBounds(0, 0, W, H);
        this.fondo = this.add.image(0, 0, "fondo-arrastrar").setOrigin(0, 0).setDepth(0);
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
    };

    /** Pictogramas de las 3 pistas en las gemas. */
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
    /** Las 3 gemas laten una tras otra mientras dura `hasta` (la voz de Zoe): mínimo tres latidos. */
    P.latir = function (hasta) {
        var self = this, tk = ++this.latidoTk, fin = false;
        if (!this.cof) return;
        Promise.resolve(hasta).then(function () { fin = true; }, function () { fin = true; });
        sonar("altavoz");
        (function paso(n) {
            if (tk !== self.latidoTk || !self.cof || n > 14 || (fin && n >= 3)) return;
            if (self.cof.gemas[n % 3].estado === "neutra") { sonar("tic"); self.pulsarGema(n % 3); }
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
        if (c.abre > 0.05) {
            for (var r = 0; r < 9; r++) {
                var a = -Math.PI / 2 + (r - 4) * 0.28 + Math.sin(t * 1.4 + r) * 0.05;
                f.fillStyle(0xfff3bf, 0.16 * c.abre);
                f.fillTriangle(K.boca.x, K.boca.y, K.boca.x + Math.cos(a - 0.06) * 520, K.boca.y + Math.sin(a - 0.06) * 520, K.boca.x + Math.cos(a + 0.06) * 520, K.boca.y + Math.sin(a + 0.06) * 520);
            }
        }
        var hv = this.hover;
        if (hv && hv.vivo && !this.ocupado && !this.puntero) { f.lineStyle(6, 0xffe066, 0.8); if (this.mec === "arrastrar") f.strokeRoundedRect(hv.cont.x - 94, hv.cont.y - 94, 188, 188, 30); else f.strokeCircle(hv.cont.x, hv.cont.y + (hv.imY0 || 0), 88); }
    };

    /** Abre la tapa con un brillo; devuelve una promesa. */
    P.abrirTapa = function () {
        var c = this.cof, self = this;
        sonar("cofreAbre");
        var d = { v: 0 };
        return Promise.all([
            this.tw({ targets: c.tapa, y: L.cofre.tapaY - 66, angle: -5, duration: 520, ease: "Back.easeOut" }),
            this.tw({ targets: d, v: 1, duration: 520, onUpdate: function () { c.abre = d.v; } })
        ]).then(function () { self.chispas(L.cofre.boca.x, L.cofre.boca.y, 22, "estrellita", ORO, { vel: 360, g: 260, vida: 1.3, s: 0.5, ang: -Math.PI / 2, abre: 1.6, add: true }); });
    };
    P.cerrarTapa = function () {
        var c = this.cof, d = { v: c.abre };
        sonar("cofreCierra");
        return Promise.all([
            this.tw({ targets: c.tapa, y: L.cofre.tapaY, angle: 0, duration: 420, ease: "Sine.easeIn" }),
            this.tw({ targets: d, v: 0, duration: 420, onUpdate: function () { c.abre = d.v; } })
        ]).then(function () { c.abre = 0; });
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
        var mejor = null, d0 = 1e9, m = L.tarjetas.mitad + 6;
        this.objs.forEach(function (o) {
            if (!o.vivo || o.hecho || o.enCofre) return;
            var dx = Math.abs(x - o.cont.x), dy = Math.abs(y - o.cont.y);
            if (dx < m && dy < m && dx + dy < d0) { d0 = dx + dy; mejor = o; }
        });
        return mejor;
    };
    P.entranObjs = function (lista) {
        var self = this;
        return Promise.all(lista.map(function (o, i) {
            var y0 = o.cont.y; o.cont.y = y0 + 150; o.cont.setAlpha(0);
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
        var self = this, im = o.im, s = o.imS, x = o.cont.x, y = o.cont.y, a = animDe(o.id), f = ficha(o.id);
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
        if (ev.resultado === "casi") sonar("luzAmarilla"); else if (ev.resultado === "lejano") sonar("ups"); else sonar("luzVerde");
    };
    /** Revisa las 3 gemas una por una (tic): verde si cumple, gris y temblando si no. */
    P.comprobarGemas = function (ev) {
        var self = this, p = Promise.resolve();
        [0, 1, 2].forEach(function (k) {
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
            var fin = ev.resultado === "casi" ? self.animCasi(o, vol) : self.animLejano(o, vol);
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
        this.tw({ targets: this.cof.tapa, y: K.tapaY - 10, duration: 90, yoyo: true, repeat: 1 });
        return this.reaccion(o.id, vol).then(function () { return sleep(500); });
    };
    P.animLejano = function (o, vol) {
        var self = this, K = L.cofre;
        sonar("toctoc");
        this.llavinEsconde();
        this.destello(0xff922b, 0.14);
        this.chispas(K.lock.x, K.lock.y, 5, "grano", GRANOS, { vel: 90, g: 280, vida: 0.6, s: 0.6 });
        var g = this.cof.grupo;
        return this.anim(520, function (p) { var k = (1 - p) * 4; g.angle = Math.sin(p * 40) * k; g.x = K.x + Math.sin(p * 46) * k * 1.4; }, "Linear")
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
            sonar("tadaading");
            self.chispas(K.boca.x, K.boca.y, 26, "chispa", CONFETI, { vel: 380, g: 380, vida: 1.6, s: 0.5, ang: -Math.PI / 2, abre: 2, confeti: false });
            self.chispas(K.boca.x, K.boca.y, 12, "moneda", ORO, { vel: 320, g: 520, vida: 1.5, s: 0.5, ang: -Math.PI / 2, abre: 1.4 });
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

    // ------------------------------------------------------------------ entrada del dedo

    // ------------------------------------------------------------------ niveles 2, 3 y 4: objetos, gestos y viaje al cofre

    var GL_COLS = [[0xf783ac, 0xc2255c], [0x4dabf7, 0x1864ab], [0xb197fc, 0x6741d9], [0x3bc9db, 0x0b7285]];
    var TAB_COLS = [[0xff8787, 0xfff3bf], [0x74c0fc, 0xffffff], [0xb197fc, 0xffe066], [0x63e6be, 0xffffff]];
    var MADERA = [0x8a5a2b, 0xc98f4a, 0xe0a95e];

    function claveObj(sc, id) { return sc.textures.exists("obj-" + id) ? "obj-" + id : "punto"; }
    function nuevoObj(sc, id, x, y, hijos, im, imY0, extra) {
        var c = sc.add.container(x, y, hijos).setDepth(30);
        var o = { id: id, cont: c, bg: null, im: im, imS: im.scaleX, imY0: imY0, som: hijos[0], x0: x, y0: y, vivo: true, hecho: false, enCofre: false, k: sc.objs.length };
        Object.keys(extra || {}).forEach(function (k) { o[k] = extra[k]; });
        sc.objs.push(o);
        return o;
    }
    P.quitarVol = function (vol) { var self = this; if (vol && vol.scene) vol.destroy(); this.cosas = this.cosas.filter(function (k) { return k !== vol; }); void self; };

    /** El objeto salta de su transporte (canasta, tabla o aro) a la cerradura del cofre y allí se evalúa. */
    P.saltoAlCofre = function (o, demo) {
        var self = this, K = L.cofre, ev = this.evaluarOpcion(o.id);
        var vol = this.cosa(this.img("obj-" + o.id, o.cont.x, o.cont.y + (o.imY0 || 0), L.tarjetas.escalaObj).setDepth(65));
        o.im.setVisible(false);
        var s0 = vol.scaleX;
        sonar("soltar");
        return this.tw({ targets: vol, x: K.lock.x, y: K.lock.y + 10, scaleX: s0 * 0.62, scaleY: s0 * 0.62, duration: 420, ease: "Sine.easeInOut" })
            .then(function () { sonar("agarrar"); return self.resultado(o, vol, ev, demo); });
    };
    /** Error: el objeto vuelve de un salto a su transporte (que sigue junto al cofre). */
    P.vueltaDeSalto = function (o, vol) {
        var self = this, s1 = L.tarjetas.escalaObj / kz("obj-" + o.id);
        sonar("regreso");
        return this.tw({ targets: vol, x: o.cont.x, y: o.cont.y + (o.imY0 || 0), scaleX: s1, scaleY: s1, duration: 380, ease: "Sine.easeInOut" }).then(function () {
            self.quitarVol(vol);
            if (o.vivo) o.im.setVisible(true);
        });
    };

    // ---- nivel 2: canastita con globo -------------------------------------------------------------------------------------

    function dibujarCesta(g) {
        g.fillStyle(0x000000, 0.18); g.fillEllipse(0, 86, 118, 14);
        g.fillStyle(MADERA[1], 1); g.fillRoundedRect(-50, 24, 100, 58, 14);
        g.lineStyle(2, MADERA[0], 0.65);
        for (var i = -36; i <= 36; i += 18) g.lineBetween(i, 28, i * 0.88, 80);
        for (var j = 40; j <= 70; j += 15) g.lineBetween(-47, j, 47, j);
        g.fillStyle(MADERA[2], 1); g.fillRoundedRect(-58, 18, 116, 14, 7);
        g.lineStyle(3, MADERA[0], 0.9); g.strokeRoundedRect(-58, 18, 116, 14, 7);
    }
    function dibujarGlobo(o, t) {
        var g = o.gg, h = o.hinch, r = lerp(14, 62, h), cx = lerp(60, 0, h) + Math.sin(t * 1.7 + o.k) * 4 * h;
        var yk = lerp(8, -108, h) + Math.sin(t * 2.2 + o.k) * 2 * h, cy = yk - r * lerp(0.75, 1.05, h);
        g.clear();
        g.lineStyle(2.5, 0x6b4a2a, 0.95);
        if (h > 0.05) { g.lineBetween(-52, 24, cx - 3, yk + 6); g.lineBetween(52, 24, cx + 3, yk + 6); } else g.lineBetween(52, 24, cx, yk + 6);
        var an = h < 0.25 ? 1.7 : 2.0, alt = h < 0.25 ? 1.5 : 2.12;
        g.fillStyle(o.col[1], 1); g.fillEllipse(cx + 1, cy + 2, r * an + 3, r * alt + 3);
        g.fillStyle(o.col[0], 1); g.fillEllipse(cx, cy, r * an, r * alt);
        g.fillStyle(0xffffff, 0.45); g.fillEllipse(cx - r * 0.34, cy - r * 0.38, r * 0.5, r * 0.7);
        g.fillStyle(o.col[1], 1); g.fillTriangle(cx - 6, yk + 10, cx + 6, yk + 10, cx, yk + 1);
        if (h < 0.25) { g.lineStyle(2, o.col[1], 0.55); g.lineBetween(cx - r * 0.7, cy, cx + r * 0.5, cy + 3); }
    }
    NIV.inflar.crear = function (id, x, y) {
        var som = this.img("sombra", 0, 88, 0.95).setAlpha(0.45);
        var im = this.img(claveObj(this, id), 0, -26, L.tarjetas.escalaObj);
        var gc = this.add.graphics(), gg = this.add.graphics();
        dibujarCesta(gc);
        var o = nuevoObj(this, id, x, y, [som, im, gc, gg], im, -26, { tipo: "globo", hinch: 0, gg: gg, col: GL_COLS[this.objs.length % 4], holding: false });
        dibujarGlobo(o, 0);
        return o;
    };
    NIV.inflar.tick = function (dt) {
        var self = this, p = this.puntero, t = this.t, dur = Number(S.juego.inflarMs) || 1100, tap = Number(S.juego.tocarMs) || 250;
        this.objs.forEach(function (o) {
            if (!o.vivo || o.tipo !== "globo") return;
            if (!o.enVuelo) {
                if (o.holding && p && p.tarjeta === o && !p.fuera) {
                    var h = clamp((Date.now() - p.t0 - tap) / (dur - tap), 0, 1);
                    if (h > o.hinch) {
                        o.hinch = h;
                        o.tSon = (o.tSon || 0) - dt;
                        if (h > 0.02 && o.tSon <= 0) { o.tSon = 0.13; sonar("inflar", h); }
                    }
                    if (h >= 1 && !o.lanzado) { o.lanzado = true; o.holding = false; self.subirGlobo(o, p.demo); }
                } else if (o.hinch > 0) o.hinch = Math.max(0, o.hinch - dt * 1.7);
            }
            dibujarGlobo(o, t);
        });
    };
    /** Globo inflado: sube con la canasta hasta la nube (se desinfla un poco en el camino), el objeto salta al cofre y se evalúa. */
    P.subirGlobo = function (o, demo) {
        var self = this, K = L.cofre, x0 = o.cont.x, y0 = o.cont.y, d = K.llega;
        this.ocupado = true; o.enCofre = true; o.enVuelo = true; o.cont.setDepth(62);
        sonar("globoSube");
        this.llavinMira(x0, y0, 2200);
        return this.anim(1250, function (p) {
            o.cont.x = lerp(x0, d.x, p) + Math.sin(p * Math.PI * 3) * 16 * (1 - p);
            o.cont.y = lerp(y0, d.y, p);
            o.cont.angle = Math.sin(p * Math.PI * 3) * 4 * (1 - p);
            o.hinch = lerp(1, 0.2, p * p);
        }, "Sine.easeInOut").then(function () { o.cont.angle = 0; return self.saltoAlCofre(o, demo); });
    };
    NIV.inflar.alAcierto = function (o) {
        this.chispas(o.cont.x, o.cont.y - 40, 14, "confeti", CONFETI, { vel: 160, g: 220, vida: 1.2, s: 0.5, ang: -Math.PI / 2, abre: 2.4 });
        this.tw({ targets: o.cont, y: o.cont.y - 70, alpha: 0, duration: 800, delay: 250, ease: "Sine.easeIn" });
    };
    NIV.inflar.regreso = function (o, vol) {
        var self = this, x0 = o.cont.x, y0 = o.cont.y;
        return this.vueltaDeSalto(o, vol).then(function () {
            sonar("desinflar");
            return self.anim(1100, function (p) {
                o.cont.x = lerp(x0, o.x0, p) + Math.sin(p * Math.PI * 2) * 12 * (1 - p); o.cont.y = lerp(y0, o.y0, p);
                o.hinch = lerp(0.65, 0, p);
            }, "Sine.easeInOut");
        }).then(function () { o.enVuelo = false; o.lanzado = false; o.hinch = 0; o.enCofre = false; o.cont.setDepth(30); self.resetGemas(); });
    };

    // ---- nivel 3: tabla de surf ------------------------------------------------------------------------------------------

    function dibujarTabla(g, c) {
        g.fillStyle(0x000000, 0.2); g.fillEllipse(0, 82, 150, 12);
        g.fillStyle(c[0], 1); g.fillEllipse(0, 64, 150, 30);
        g.fillTriangle(-76, 64, -62, 52, -62, 76); g.fillTriangle(76, 64, 62, 52, 62, 76);
        g.fillStyle(c[1], 1); g.fillEllipse(0, 62, 118, 8);
        g.fillStyle(0xffffff, 0.35); g.fillEllipse(-18, 56, 60, 6);
        g.fillStyle(0x495057, 1); g.fillTriangle(-6, 76, 8, 76, 0, 90);
    }
    NIV.empujar.crear = function (id, x, y) {
        var som = this.img("sombra", 0, 84, 0.85).setAlpha(0.35);
        var tabla = this.add.graphics();
        dibujarTabla(tabla, TAB_COLS[this.objs.length % 4]);
        var im = this.img(claveObj(this, id), 0, -4, L.tarjetas.escalaObj);
        return nuevoObj(this, id, x, y, [som, tabla, im], im, -4, { tipo: "tabla" });
    };
    /** Soltado el empujón: una ola levanta la tabla y la lleva surfeando hasta la isla; allí el objeto salta al cofre. */
    P.surfear = function (o, demo) {
        var self = this, K = L.cofre, M = this.M, x0 = o.cont.x, y0 = o.cont.y, d = K.llega;
        this.ocupado = true; o.enCofre = true; o.cont.setDepth(62); o.cont.setScale(1); o.cont.angle = 0;
        sonar("ola");
        this.llavinMira(x0, y0, 2200);
        return this.anim(1600, function (p) {
            var x = lerp(x0, d.x, p) + Math.sin(p * Math.PI * 4) * 22 * (1 - p * 0.6), y = lerp(y0, d.y, p) + Math.sin(p * Math.PI * 6) * 5;
            o.cont.x = x; o.cont.y = y; o.cont.angle = Math.sin(p * Math.PI * 4) * 7;
            M.surf = { x: x, y: y }; M.ola = { x: x, y: y + 56, a: Math.min(1, p * 4), cae: false };
        }, "Sine.easeInOut").then(function () { o.cont.angle = 0; if (M.ola) M.ola.cae = true; return self.saltoAlCofre(o, demo); });
    };
    NIV.empujar.alAcierto = function (o) {
        this.chispas(o.cont.x, o.cont.y + 40, 12, "chispa", [0xffffff, 0xc5f6fa], { vel: 160, g: 280, vida: 0.9, s: 0.4, ang: -Math.PI / 2, abre: 2.6, add: true });
        this.tw({ targets: o.cont, alpha: 0, duration: 700, delay: 200 });
        if (this.M.ola) this.M.ola.cae = true;
        this.M.surf = null;
    };
    NIV.empujar.regreso = function (o, vol) {
        var self = this, M = this.M, x0 = o.cont.x, y0 = o.cont.y;
        return this.vueltaDeSalto(o, vol).then(function () {
            sonar("ola");
            return self.anim(1300, function (p) {
                var x = lerp(x0, o.x0, p) + Math.sin(p * Math.PI * 3) * 16 * (1 - p), y = lerp(y0, o.y0, p);
                o.cont.x = x; o.cont.y = y; o.cont.angle = Math.sin(p * Math.PI * 3) * 6 * (1 - p);
                M.surf = { x: x, y: y }; M.ola = { x: x, y: y + 56, a: 1 - p * 0.5, cae: false };
            }, "Sine.easeInOut");
        }).then(function () { o.cont.angle = 0; M.surf = null; if (M.ola) M.ola.cae = true; o.enCofre = false; o.cont.setDepth(30); self.resetGemas(); });
    };

    // ---- nivel 4: objetos flotando y aros de estrellas -------------------------------------------------------------------

    NIV.rodear.crear = function (id, x, y) {
        var som = this.img("sombra", 0, 96, 0.5).setAlpha(0.18);
        var hal = this.add.graphics();
        hal.fillStyle(0x7c6cf0, 0.14); hal.fillCircle(0, 0, 100);
        hal.fillStyle(0x15174f, 0.62); hal.fillCircle(0, 0, 84);
        hal.lineStyle(4, 0xb7a8ff, 0.7); hal.strokeCircle(0, 0, 84);
        hal.lineStyle(2, 0xffffff, 0.25); hal.strokeCircle(0, 0, 76);
        var im = this.img(claveObj(this, id), 0, 0, L.tarjetas.escalaObj);
        return nuevoObj(this, id, x, y, [som, hal, im], im, 0, { tipo: "flota", aro: null, halo: hal });
    };
    NIV.rodear.tick = function (dt) {
        var t = this.t;
        this.objs.forEach(function (o) {
            if (!o.vivo || o.tipo !== "flota") return;
            if (o.listo && !o.enCofre && !o.hecho) { o.cont.y = o.y0 + Math.sin(t * 1.3 + o.k * 1.7) * 7; o.halo.setAlpha(0.8 + 0.2 * Math.sin(t * 2 + o.k)); }
            if (o.aro) {
                o.aro.ang += dt * 1.6;
                o.aro.estrellas.forEach(function (st, k) {
                    if (!o.aro.fija) return;
                    var a = k / o.aro.estrellas.length * Math.PI * 2 + o.aro.ang;
                    st.x = Math.cos(a) * o.aro.R; st.y = Math.sin(a) * o.aro.R;
                    st.setAlpha(0.75 + 0.25 * Math.sin(t * 6 + k)); st.angle += dt * 80;
                });
            }
        });
    };
    NIV.rodear.fx = function (f) {
        var p = this.puntero;
        if (!p || !p.activo || !p.pts || p.pts.length < 3 || p.mov < 14) return;
        [[11, 0.16, 0xfff3bf], [4, 0.75, 0xffe066]].forEach(function (c) {
            f.lineStyle(c[0], c[2], c[1]); f.beginPath(); f.moveTo(p.pts[0].x, p.pts[0].y);
            for (var i = 1; i < p.pts.length; i++) f.lineTo(p.pts[i].x, p.pts[i].y);
            f.strokePath();
        });
    };
    /** ¿Alrededor de qué objeto dio el trazo una vuelta (≥ rodearGrados) a una distancia razonable? Tolerante con círculos chuecos y abiertos. */
    P.evaluarCirculo = function (pts) {
        var J = S.juego, minG = Number(J.rodearGrados) || 250, rMin = Number(J.rodearMin) || 45, rMax = Number(J.rodearMax) || 190, mejor = null;
        if (!pts || pts.length < 8) return null;
        var largo = 0; for (var i = 1; i < pts.length; i++) largo += dist(pts[i].x, pts[i].y, pts[i - 1].x, pts[i - 1].y);
        if (largo < 150) return null;
        var gx = 0, gy = 0; pts.forEach(function (q) { gx += q.x; gy += q.y; }); gx /= pts.length; gy /= pts.length;
        this.objs.forEach(function (o) {
            if (!o.vivo || o.hecho || o.enCofre) return;
            var cx = o.cont.x, cy = o.cont.y, suma = 0, dentro = 0;
            for (var k = 0; k < pts.length; k++) {
                var d = dist(pts[k].x, pts[k].y, cx, cy);
                if (d >= rMin * 0.8 && d <= rMax * 1.1) dentro++;
                if (k) {
                    var a0 = Math.atan2(pts[k - 1].y - cy, pts[k - 1].x - cx), a1 = Math.atan2(pts[k].y - cy, pts[k].x - cx), da = a1 - a0;
                    while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
                    suma += da;
                }
            }
            var grados = Math.abs(suma) * 180 / Math.PI;
            if (grados < minG || dentro / pts.length < 0.6) return;
            var sesgo = dist(gx, gy, cx, cy);
            if (!mejor || sesgo < mejor.sesgo) mejor = { o: o, grados: grados, sesgo: sesgo };
        });
        return mejor;
    };
    P.estelaApaga = function (p) { sonar("apaga"); void p; };
    /** El trazo se vuelve un aro de estrellas que sube al objeto hasta la luna; allí el objeto salta al cofre y se evalúa. */
    P.subirAro = function (o, p, demo) {
        var self = this, K = L.cofre, n = 14, pts = p.pts, d = K.llega;
        this.ocupado = true; o.enCofre = true; o.cont.setDepth(62);
        var R = 100, estrellas = [], ini = [];
        for (var k = 0; k < n; k++) {
            var q = pts[Math.min(pts.length - 1, Math.round(k / n * (pts.length - 1)))];
            var st = this.img("estrellita", q.x - o.cont.x, q.y - o.cont.y, 0.4).setBlendMode(Phaser.BlendModes.ADD).setTint(ORO[k % ORO.length]);
            o.cont.add(st); estrellas.push(st); ini.push({ x: st.x, y: st.y });
        }
        o.aro = { estrellas: estrellas, R: R, ang: 0, fija: false };
        sonar("aro");
        this.llavinMira(o.cont.x, o.cont.y, 2400);
        var x0 = o.cont.x, y0 = o.cont.y;
        return this.anim(520, function (u) {
            estrellas.forEach(function (st, k) {
                var a = k / n * Math.PI * 2;
                st.x = lerp(ini[k].x, Math.cos(a) * R, u); st.y = lerp(ini[k].y, Math.sin(a) * R, u);
            });
        }, "Sine.easeOut").then(function () {
            o.aro.fija = true;
            sonar("globoSube");
            return self.anim(1250, function (u) {
                o.cont.x = lerp(x0, d.x, u) + Math.sin(u * Math.PI * 3) * 10 * (1 - u); o.cont.y = lerp(y0, d.y, u);
            }, "Sine.easeInOut");
        }).then(function () { return self.saltoAlCofre(o, demo); });
    };
    P.deshacerAro = function (o) {
        var self = this;
        if (!o.aro) return;
        o.aro.estrellas.forEach(function (st) { self.chispas(o.cont.x + st.x, o.cont.y + st.y, 2, "estrellita", ORO, { vel: 130, g: 120, vida: 0.9, s: 0.34, add: true }); st.destroy(); });
        o.aro = null;
        sonar("chispa");
    };
    NIV.rodear.alAcierto = function (o) {
        this.deshacerAro(o);
        this.tw({ targets: o.cont, alpha: 0, duration: 800, delay: 150 });
    };
    NIV.rodear.regreso = function (o, vol) {
        var self = this, x0 = o.cont.x, y0 = o.cont.y;
        return this.vueltaDeSalto(o, vol).then(function () {
            self.deshacerAro(o);
            return self.anim(1000, function (u) { o.cont.x = lerp(x0, o.x0, u); o.cont.y = lerp(y0, o.y0, u); }, "Sine.easeInOut");
        }).then(function () { o.enCofre = false; o.cont.setDepth(30); self.resetGemas(); });
    };

    var GESTOS = {};
    GESTOS.arrastrar = {
        bajar: function (x, y, p) {
            var o = this.objEn(x, y);
            if (!o) return;
            p.tarjeta = o; p.dx = o.cont.x - x; p.dy = o.cont.y - y;
            this.llavinMira(o.cont.x, o.cont.y, 1500);
        },
        mover: function (x, y, p) {
            var o = p.tarjeta;
            if (!o) return;
            if (!p.arr && p.mov > 12) {
                p.arr = true;
                o.cont.setDepth(62); o.cont.setScale(1.08); o.som.setAlpha(0.3);
                sonar("agarrar");
            }
            if (!p.arr) return;
            o.cont.x = clamp(x + p.dx, 90, W - 90); o.cont.y = clamp(y + p.dy, 110, H - 90);
            var cerca = dist(o.cont.x, o.cont.y, L.cofre.lock.x, L.cofre.lock.y) < L.iman;
            if (cerca && !p.cerca) sonar("abrir");
            p.cerca = cerca;
        },
        subir: function (x, y, p) {
            var o = p.tarjeta;
            if (!o || !o.vivo) return;
            if (!p.arr) { if (p.mov < 14) return this.explorar(o); return; }
            if (dist(o.cont.x, o.cont.y, L.cofre.lock.x, L.cofre.lock.y) < L.iman) return this.elegir(o, p.demo);
            return this.devolver(o);
        }
    };
    GESTOS.inflar = {
        bajar: function (x, y, p) {
            var o = this.objEn(x, y);
            if (!o) return;
            p.tarjeta = o; p.activo = true; o.holding = true;
            this.llavinMira(o.cont.x, o.cont.y, 1500);
        },
        mover: function (x, y, p) {
            var o = p.tarjeta;
            if (!o || p.fuera) return;
            if (dist(x, y, o.cont.x, o.cont.y) > 150) { p.fuera = true; o.holding = false; }
        },
        subir: function (x, y, p) {
            var o = p.tarjeta;
            if (!o || !o.vivo) return;
            o.holding = false;
            if (o.enVuelo) return;
            if (!p.fuera && p.mov < 14 && Date.now() - p.t0 < (Number(S.juego.tocarMs) || 250)) return this.explorar(o);
            if (o.hinch > 0.12) sonar("desinflar");
        }
    };
    GESTOS.empujar = {
        bajar: function (x, y, p) {
            var o = this.objEn(x, y);
            if (!o) return;
            p.tarjeta = o; p.activo = true;
            this.llavinMira(o.cont.x, o.cont.y, 1500);
        },
        mover: function (x, y, p) {
            var o = p.tarjeta;
            if (!o) return;
            if (!p.emp && p.mov > 12) { p.emp = true; o.cont.setDepth(62); sonar("agarrar"); }
            if (!p.emp) return;
            var J = S.juego, dx = x - p.x0, dy = y - p.y0, d = Math.sqrt(dx * dx + dy * dy) || 1, tope = Number(J.empujarTope) || 90;
            var m = tope * Math.tanh(d / (tope * 1.2)), f = m / d, st = m / tope;
            o.cont.x = o.x0 + dx * f; o.cont.y = o.y0 + dy * f;
            o.cont.setScale(1 - 0.05 * st, 1 + 0.16 * st);
            o.cont.angle = clamp(dx * 0.05, -8, 8);
            var lleva = d >= (Number(J.empujarMin) || 70) && -dy >= 0.45 * d;
            if (lleva && !p.avisado) sonar("abrir");
            p.avisado = lleva;
        },
        subir: function (x, y, p) {
            var o = p.tarjeta;
            if (!o || !o.vivo) return;
            if (!p.emp) { if (p.mov < 14) return this.explorar(o); return; }
            var dx = x - p.x0, dy = y - p.y0, d = Math.sqrt(dx * dx + dy * dy);
            if (d >= (Number(S.juego.empujarMin) || 70) && -dy >= 0.45 * d) return this.surfear(o, p.demo);
            return this.devolver(o);
        }
    };
    GESTOS.rodear = {
        bajar: function (x, y, p) {
            p.activo = true; p.acum = 0;
            var o = this.objEn(x, y);
            p.tarjeta = o;
            if (o) this.llavinMira(o.cont.x, o.cont.y, 1500);
        },
        mover: function (x, y, p) {
            var u = p.pts[p.pts.length - 1];
            if (dist(x, y, u.x, u.y) < 7) return;
            p.acum += dist(x, y, u.x, u.y);
            p.pts.push({ x: x, y: y });
            if (p.pts.length > 500) p.pts.shift();
            if (p.mov > 14 && p.acum > 22) { p.acum = 0; this.chispas(x, y, 1, "estrellita", ORO, { vel: 24, g: 0, vida: 0.95, s: 0.34, add: true, depth: 61, giro: 3 }); }
        },
        subir: function (x, y, p) {
            if (p.mov < 14 || p.pts.length < 6) { var o = p.tarjeta; if (o && o.vivo) return this.explorar(o); return; }
            var r = this.evaluarCirculo(p.pts);
            if (!r) { this.estelaApaga(p); return; }
            return this.subirAro(r.o, p, p.demo);
        }
    };
    /** Qué gesto del dedo usa cada nivel. */
    var MEC_GESTO = { arrastrar: "arrastrar", inflar: "inflar", empujar: "empujar", rodear: "rodear" };
    function gestoDe(mec) { return GESTOS[MEC_GESTO[mec] || "arrastrar"]; }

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

    // ================================================================== fondo vivo de cada nivel
    // Capa `gAmb` (detrás del cofre): reacciona al dedo (`A.toque`) y al resultado de cada jugada (`M.lamp`): verde = fiesta,
    // amarillo/naranja = el escenario toma ese color. `M.fiesta` (cierres) acelera todo.

    function llama(g, x, y, t, k, exc) {
        var s = 1 + exc * 0.5, f = Math.sin(t * 9 + k * 2), f2 = Math.sin(t * 13 + k);
        g.fillStyle(0xffa94d, 0.12 + exc * 0.06); g.fillCircle(x, y - 14, 62 * s);
        g.fillStyle(0xf76707, 0.95); g.fillEllipse(x, y - 14 * s, 25 * s, 40 * s * (1 + 0.1 * f));
        g.fillTriangle(x - 12 * s, y - 14 * s, x + 12 * s, y - 14 * s, x + f2 * 5, y - (50 + f * 5) * s);
        g.fillStyle(0xffd43b, 1); g.fillEllipse(x, y - 11 * s, 16 * s, 28 * s * (1 + 0.1 * f2));
        g.fillTriangle(x - 7 * s, y - 12 * s, x + 7 * s, y - 12 * s, x + f * 3, y - (36 + f2 * 4) * s);
        g.fillStyle(0xfff9db, 1); g.fillEllipse(x, y - 7 * s, 8 * s, 15 * s);
    }
    function aura(g, M, col, fz, t) {
        var K = L.cofre;
        if (col) { g.fillStyle(col, 0.22 * fz); g.fillCircle(K.x, K.lock.y + 10, 230 + Math.sin(t * 6) * 8); g.fillStyle(col, 0.14 * fz); g.fillCircle(K.x, K.lock.y + 10, 330); }
        void M;
    }

    var AMB = {};
    AMB.arrastrar = function (g, dt, A, exc, col, fz) {
        var t = this.t, M = this.M, p = this.puntero;
        aura(g, M, col, fz, t);
        // antorchas: las llamas crecen con el dedo
        ANTORCHAS.forEach(function (T, k) {
            llama(g, T[0], T[1] - 8, t, k, exc);
            if (Math.random() < dt * (2 + exc * 6)) escena.chispas(T[0] + (Math.random() - 0.5) * 14, T[1] - 30, 1, "punto", [0xffa94d, 0xffe066], { vel: 40, g: -50, vida: 1.2, s: 0.1, depth: 2, giro: 0 });
        });
        // polvo en el haz del vitral
        A.polvo = A.polvo || [];
        while (A.polvo.length < 26) A.polvo.push({ u: Math.random(), v: Math.random(), ph: Math.random() * 6, vel: 0.01 + Math.random() * 0.03 });
        A.polvo.forEach(function (d) {
            d.u += d.vel * dt * (1 + exc * 2); if (d.u > 1) { d.u = 0; d.v = Math.random(); }
            var xa = lerp(BEAM[0][0], BEAM[3][0], d.u), xb = lerp(BEAM[1][0], BEAM[2][0], d.u), y = lerp(BEAM[0][1], BEAM[3][1], d.u);
            var x = lerp(xa, xb, d.v) + Math.sin(t * 0.9 + d.ph) * 10, a = (0.25 + 0.35 * Math.sin(t * 1.7 + d.ph) * Math.sin(t * 1.7 + d.ph)) * Math.min(1, d.u * 6) * (1 - d.u * 0.6);
            g.fillStyle(0xfff4c2, a); g.fillCircle(x, y + Math.sin(t * 0.7 + d.ph) * 8, 1.6 + (d.ph % 2));
        });
        // un haz sigue al dedo mientras se arrastra
        A.hx = lerp(A.hx == null ? 640 : A.hx, p ? p.x : (A.hx == null ? 640 : A.hx), Math.min(1, dt * 8));
        if (A.toque > 0.02 && p) {
            var a2 = 0.12 * A.toque;
            g.fillStyle(0xfff3bf, a2); g.fillTriangle(A.hx - 26, 0, A.hx + 26, 0, p.x + 96, p.y + 70); g.fillTriangle(A.hx - 26, 0, p.x + 96, p.y + 70, p.x - 96, p.y + 70);
            g.fillStyle(0xfff3bf, 0.1 * A.toque); g.fillCircle(p.x, p.y, 110);
        }
        // brillos en las monedas
        BRILLOS.forEach(function (b, k) {
            var a = Math.pow(Math.max(0, Math.sin(t * (2.2 + exc) + k * 1.7)), 6);
            if (a < 0.03) return;
            g.lineStyle(2.5, 0xfff9db, a); g.lineBetween(b[0] - 9, b[1], b[0] + 9, b[1]); g.lineBetween(b[0], b[1] - 9, b[0], b[1] + 9);
            g.fillStyle(0xffffff, a); g.fillCircle(b[0], b[1], 2.4);
        });
        // ratoncito que cruza el pie del muro de vez en cuando
        A.tRata = A.tRata == null ? 3 : A.tRata - dt;
        if (!A.rata && A.tRata < 0) { var dir = Math.random() < 0.5 ? 1 : -1; A.rata = { x: dir > 0 ? -40 : W + 40, dir: dir, t: 0 }; A.tRata = 9 + Math.random() * 6; }
        if (A.rata) {
            var m = A.rata, ve = 110 + exc * 90; m.t += dt; m.x += m.dir * ve * dt;
            var y = 474 + Math.sin(m.t * 18) * 1.5, d = m.dir;
            g.fillStyle(0x7a7490, 1); g.fillEllipse(m.x, y, 30, 15); g.fillEllipse(m.x + d * 15, y - 2, 15, 12);
            g.fillStyle(0xf783ac, 1); g.fillCircle(m.x + d * 13, y - 9, 4.5);
            g.fillStyle(0x212529, 1); g.fillCircle(m.x + d * 19, y - 4, 1.5); g.fillCircle(m.x + d * 25, y - 2, 1.6);
            g.lineStyle(2, 0xf783ac, 1); g.beginPath(); g.moveTo(m.x - d * 15, y); g.lineTo(m.x - d * 26, y - 6 + Math.sin(m.t * 12) * 3); g.lineTo(m.x - d * 34, y + 2); g.strokePath();
            g.fillStyle(0x495057, 1); g.fillRect(m.x - 7 + Math.sin(m.t * 22) * 3, y + 5, 5, 3); g.fillRect(m.x + 6 - Math.sin(m.t * 22) * 3, y + 5, 5, 3);
            if (m.x < -60 || m.x > W + 60) A.rata = null;
        }
        if (col) { g.fillStyle(col, 0.13 * fz); g.fillRect(0, 0, W, 482); }
        if (A.fiestaLocal > 0 && Math.random() < 0.5) this.chispas(200 + Math.random() * 880, -10, 1, Math.random() < 0.5 ? "moneda" : "estrellita", Math.random() < 0.5 ? ORO : CONFETI, { vel: 40, g: 200, vida: 3, s: 0.4, ang: Math.PI / 2, abre: 1, depth: 3 });
    };
    // ---- nivel 2: pradera y cielo ---------------------------------------------------------------------------------------

    function nubeViva(g, x, y, s, a) {
        g.fillStyle(0xffffff, a == null ? 0.93 : a);
        [[0, 0, 124, 52], [-48, 8, 88, 42], [50, 8, 96, 42], [-14, -16, 80, 52], [24, -12, 72, 44]].forEach(function (e) { g.fillEllipse(x + e[0] * s, y + e[1] * s, e[2] * s, e[3] * s); });
    }
    function cometa(g, ax, ay, cx, cy, ang, c1, c2, t) {
        g.lineStyle(2, 0xffffff, 0.8); g.beginPath(); g.moveTo(ax, ay);
        for (var i = 1; i <= 12; i++) { var u = i / 12; g.lineTo(lerp(ax, cx, u) + Math.sin(u * 5 + t * 1.5) * 8 * u * (1 - u), lerp(ay, cy, u) + 40 * u * (1 - u)); }
        g.strokePath();
        var ca = Math.cos(ang), sa = Math.sin(ang);
        function pt(px, py) { return { x: cx + px * ca - py * sa, y: cy + px * sa + py * ca }; }
        var a = pt(0, -26), b = pt(17, 0), c = pt(0, 30), d = pt(-17, 0);
        g.fillStyle(c1, 1); g.fillTriangle(a.x, a.y, b.x, b.y, d.x, d.y);
        g.fillStyle(c2, 1); g.fillTriangle(b.x, b.y, c.x, c.y, d.x, d.y);
        g.lineStyle(2, 0x5f3dc4, 0.8); g.lineBetween(a.x, a.y, c.x, c.y); g.lineBetween(b.x, b.y, d.x, d.y);
        for (var k = 1; k <= 5; k++) { var q = pt(Math.sin(t * 3 + k) * 6 * k * 0.5, 30 + k * 13); g.fillStyle(k % 2 ? 0xff6b6b : 0xffd43b, 1); g.fillTriangle(q.x - 6, q.y - 3, q.x + 6, q.y - 3, q.x, q.y + 6); }
    }
    AMB.inflar = function (g, dt, A, exc, col, fz) {
        var t = this.t, K = L.cofre, inf = 0;
        this.objs.forEach(function (o) { if (o.tipo === "globo" && o.hinch > inf) inf = o.hinch; });
        A.viento = lerp(A.viento || 0, inf, Math.min(1, dt * 3));
        var vi = A.viento, rapido = 1 + vi * 3 + exc;
        if (vi > 0.12) sonar("viento");
        // nubes que pasan
        A.nubes = A.nubes || [{ x: 140, y: 168, s: 0.9, v: 9 }, { x: 560, y: 64, s: 0.8, v: 6 }, { x: 960, y: 230, s: 0.7, v: 12 }, { x: 1230, y: 120, s: 0.85, v: 8 }];
        A.nubes.forEach(function (n) { n.x += (n.v + vi * 70) * dt; if (n.x > W + 140) n.x = -140; nubeViva(g, n.x, n.y, n.s, 0.9); });
        // la nube del cofre
        var by = K.y + 24 + Math.sin(t * 1.2) * 3;
        g.fillStyle(0x8ea4c4, 0.16); g.fillEllipse(K.x, by + 52, 520, 34);
        g.fillStyle(0xdbe9f7, 1); g.fillEllipse(K.x, by + 28, 560, 56);
        [[-200, 12, 190, 76], [-110, -8, 170, 90], [-10, -16, 200, 100], [90, -10, 180, 90], [180, 8, 170, 76], [240, 20, 140, 60], [0, 22, 520, 60]].forEach(function (e) { g.fillStyle(0xffffff, 1); g.fillEllipse(K.x + e[0], by + e[1] + 10, e[2], e[3]); });
        g.fillStyle(0xc5d8ee, 0.45); g.fillEllipse(K.x, by + 44, 440, 22);
        g.fillStyle(0x6f86ab, 0.2); g.fillEllipse(K.x, by - 4, 300, 20);
        // el molino
        A.aspa = (A.aspa || 0) + dt * (0.55 + vi * 5.2 + exc * 1.2);
        var hx = MOLINO.hub.x, hy = MOLINO.hub.y;
        for (var k = 0; k < 4; k++) {
            var an = A.aspa + k * Math.PI / 2, ux = Math.cos(an), uy = Math.sin(an), nx = -uy, ny = ux;
            var q = function (a, b) { return [hx + ux * a + nx * b, hy + uy * a + ny * b]; };
            var p1 = q(14, -3), p2 = q(82, -3), p3 = q(82, 19), p4 = q(14, 19);
            g.fillStyle(0xfff3d6, 0.96); g.fillTriangle(p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]); g.fillTriangle(p1[0], p1[1], p3[0], p3[1], p4[0], p4[1]);
            g.lineStyle(4, 0x8a5a2b, 1); g.lineBetween(hx, hy, hx + ux * 84, hy + uy * 84);
            g.lineStyle(2, 0x8a5a2b, 0.7); g.lineBetween(p1[0], p1[1], p4[0], p4[1]); g.lineBetween(p2[0], p2[1], p3[0], p3[1]); g.lineBetween(p1[0], p1[1], p2[0], p2[1]); g.lineBetween(p4[0], p4[1], p3[0], p3[1]);
        }
        g.fillStyle(0xc92a2a, 1); g.fillCircle(hx, hy, 9); g.fillStyle(0xffffff, 0.4); g.fillCircle(hx - 3, hy - 3, 3);
        // cometas: suben cuando sopla el viento
        cometa(g, 322, 480, 318 + Math.sin(t * 0.7) * 24 + vi * 16, 224 - vi * 64 + Math.sin(t * 1.1) * 9, Math.sin(t * 0.9) * 0.25 - vi * 0.2, 0xf783ac, 0xffd43b, t);
        cometa(g, 998, 480, 1014 + Math.sin(t * 0.6 + 2) * 20 - vi * 16, 204 - vi * 60 + Math.sin(t * 1.3) * 8, Math.sin(t * 0.8 + 1) * 0.25 + vi * 0.2, 0x4dabf7, 0xb197fc, t);
        // pájaros
        A.pajaros = A.pajaros || [{ x: 100, y: 120, v: 46 }, { x: 420, y: 80, v: 38 }, { x: 760, y: 150, v: 52 }, { x: 1000, y: 60, v: 42 }];
        A.pajaros.forEach(function (b, i) {
            b.x += b.v * dt * rapido * 0.7; if (b.x > W + 30) { b.x = -30; b.y = 50 + Math.random() * 160; }
            var yy = b.y + Math.sin(t * 1.6 + i * 2) * 10, ala = Math.sin(t * (9 + i) + i) * 9;
            g.lineStyle(3, 0x364fc7, 1); g.beginPath(); g.moveTo(b.x - 13, yy + ala * 0.6); g.lineTo(b.x - 4, yy - ala * 0.3); g.lineTo(b.x, yy); g.lineTo(b.x + 4, yy - ala * 0.3); g.lineTo(b.x + 13, yy + ala * 0.6); g.strokePath();
        });
        // pasto que se inclina con el viento
        for (var i = 0; i < 64; i++) {
            var px = i * 20 + 6, lean = vi * 15 * (0.6 + 0.4 * Math.sin(i)) + Math.sin(t * 2 + i * 0.7) * 2.5;
            g.lineStyle(3, 0x3f8f23, 0.95); g.lineBetween(px, 488, px + lean, 470); g.lineBetween(px + 5, 488, px + 5 + lean * 0.9 + 2, 473); g.lineBetween(px - 4, 488, px - 4 + lean * 0.8 - 2, 474);
        }
        // rachas de viento
        if (vi > 0.05) for (var s = 0; s < 8; s++) {
            var yy2 = 180 + s * 40, xx = ((t * (320 + 60 * s) + s * 173) % 1500) - 220;
            g.lineStyle(3, 0xffffff, 0.34 * vi); g.beginPath(); g.moveTo(xx, yy2); g.lineTo(xx + 60, yy2 + Math.sin(t * 5 + s) * 6); g.lineTo(xx + 120, yy2 + 2); g.strokePath();
        }
        if (col) { g.fillStyle(col, 0.12 * fz); g.fillRect(0, 0, W, 482); aura(g, this.M, col, fz, t); }
        if (A.fiestaLocal > 0 && Math.random() < 0.5) this.chispas(120 + Math.random() * 1040, H + 10, 1, "confeti", CONFETI, { vel: 120, g: -20, vida: 3, s: 0.6, ang: -Math.PI / 2, abre: 0.6, depth: 3, confeti: false });
    };

    // ---- nivel 3: playa --------------------------------------------------------------------------------------------------

    function enIsla(x, y) { var a = (x - 660) / 345, b = (y - 372) / 42; return a * a + b * b < 1; }
    AMB.empujar = function (g, dt, A, exc, col, fz) {
        var t = this.t, K = L.cofre, M = this.M, p = this.puntero || this.dedoLibre, P = this.puntero;
        A.ola = (A.ola || 0) + dt * (34 + exc * 70);
        // olas del mar: se levantan cerca del dedo
        for (var w = 0; w < 7; w++) {
            var y = 316 + w * 27, paso = 104 + w * 9, off = (A.ola * (0.7 + w * 0.12)) % paso;
            for (var x = -paso + off; x < W + paso; x += paso) {
                if (enIsla(x, y)) continue;
                var cerca = p ? Math.exp(-Math.pow(dist(x, y, p.x, p.y) / (P ? 130 : 90), 2)) : 0, rad = 14 + w * 2.4 + cerca * 7;
                g.lineStyle(2.4 + cerca * 2.5, 0xffffff, 0.3 + w * 0.03 + cerca * 0.4);
                g.beginPath(); g.arc(x, y - cerca * 13 + Math.sin(t * 1.4 + x * 0.02) * 1.5, rad, Math.PI * 1.1, Math.PI * 1.9); g.strokePath();
            }
        }
        // destellos del sol en el agua
        for (var s = 0; s < 8; s++) {
            var sx = 120 + s * 150 + Math.sin(s * 3) * 40, sy = 330 + (s * 53) % 150, a = Math.pow(Math.max(0, Math.sin(t * 2 + s * 1.9)), 5);
            if (a < 0.05 || enIsla(sx, sy)) continue;
            g.lineStyle(2, 0xffffff, a); g.lineBetween(sx - 8, sy, sx + 8, sy); g.lineBetween(sx, sy - 7, sx, sy + 7);
        }
        // la ola que lleva al objeto surfeando
        if (M.ola) {
            var o = M.ola;
            if (o.cae) o.a -= dt * 1.4;
            if (o.a <= 0) M.ola = null;
            else {
                var al = clamp(o.a, 0, 1), ox = o.x, oy = o.y + Math.sin(t * 6) * 2;
                g.fillStyle(0x1098ad, 0.55 * al); g.fillEllipse(ox, oy + 10, 250, 44);
                g.fillStyle(0x66d9e8, 0.85 * al); g.fillEllipse(ox, oy, 230, 36);
                g.fillStyle(0xffffff, 0.9 * al); g.fillEllipse(ox, oy - 8, 190, 14);
                for (var f = -4; f <= 4; f++) { g.fillStyle(0xffffff, 0.8 * al); g.fillCircle(ox + f * 22 + Math.sin(t * 8 + f) * 4, oy - 12 + Math.sin(t * 7 + f * 2) * 3, 6); }
                if (Math.random() < 0.5) this.chispas(ox + (Math.random() - 0.5) * 170, oy - 6, 1, "punto", [0xffffff, 0xc5f6fa], { vel: 70, g: 160, vida: 0.7, s: 0.14, ang: -Math.PI / 2, abre: 1.4, depth: 2 });
            }
        }
        // espuma de la orilla
        for (var e = 0; e < 2; e++) {
            g.lineStyle(5 - e * 2, 0xffffff, 0.55 - e * 0.15); g.beginPath();
            for (var u = 0; u <= 64; u++) { var ux = u * 20, uy = 500 + e * 7 + Math.sin(ux * 0.02 + t * (1.3 + e * 0.4) + e) * 4 + Math.sin(ux * 0.05 - t) * 2; if (u) g.lineTo(ux, uy); else g.moveTo(ux, uy); }
            g.strokePath();
        }
        // el faro: su luz gira y apunta al objeto que surfea
        var lx = FARO.lamp.x, ly = FARO.lamp.y, ang = 0.28 + Math.sin(t * 0.9) * 0.55;
        if (M.surf) { var objetivo = Math.atan2(M.surf.y - ly, M.surf.x - lx); A.angFaro = lerp(A.angFaro == null ? ang : A.angFaro, objetivo, Math.min(1, dt * 4)); ang = A.angFaro; } else A.angFaro = ang;
        var ca = Math.cos(ang), sa = Math.sin(ang), ap = M.surf ? 0.09 : 0.075;
        g.fillStyle(0xfff3bf, M.surf ? 0.3 : 0.17); g.fillTriangle(lx, ly, lx + Math.cos(ang - ap) * 760, ly + Math.sin(ang - ap) * 760, lx + Math.cos(ang + ap) * 760, ly + Math.sin(ang + ap) * 760);
        g.fillStyle(0xfff9db, 0.5 + 0.3 * Math.sin(t * 6)); g.fillCircle(lx, ly, 11); g.fillStyle(0xffe066, 0.18); g.fillCircle(lx, ly, 30 + Math.sin(t * 6) * 3);
        void ca; void sa;
        // el velero lejano y la boya
        var vx = 905 + Math.sin(t * 0.11) * 46, vy = 301 + Math.sin(t * 0.9) * 1.5;
        g.fillStyle(0x7c4a1c, 1); g.fillTriangle(vx - 26, vy, vx + 26, vy, vx + 16, vy + 9); g.fillTriangle(vx - 26, vy, vx - 16, vy + 9, vx + 16, vy + 9);
        g.fillStyle(0xffffff, 1); g.fillTriangle(vx, vy - 2, vx, vy - 44, vx + 22, vy - 2); g.fillStyle(0xfa5252, 1); g.fillTriangle(vx - 4, vy - 2, vx - 4, vy - 34, vx - 22, vy - 2);
        g.fillStyle(0x7c4a1c, 1); g.fillRect(vx - 1, vy - 48, 2, 48);
        var bx = 500, by2 = 446 + Math.sin(t * 1.5) * 3;
        g.fillStyle(0xe03131, 1); g.fillEllipse(bx, by2, 20, 24); g.fillStyle(0xffffff, 1); g.fillRect(bx - 10, by2 - 3, 20, 6); g.fillStyle(0xffe066, 0.5 + 0.5 * Math.sin(t * 4)); g.fillCircle(bx, by2 - 16, 4);
        g.fillStyle(0x0b7285, 0.3); g.fillEllipse(bx, by2 + 14, 34, 8);
        // la gaviota (cruza el cielo; se acerca al dedo)
        A.gav = A.gav == null ? 200 : A.gav; A.gav += dt * (70 + exc * 80); if (A.gav > W + 80) A.gav = -80;
        var gy = 130 + Math.sin(t * 0.8) * 24 + (P ? (P.y - 400) * 0.05 : 0), ala = Math.sin(t * 9) * 10;
        g.lineStyle(4, 0xffffff, 1); g.beginPath(); g.moveTo(A.gav - 22, gy + ala); g.lineTo(A.gav - 8, gy - 6 - ala * 0.4); g.lineTo(A.gav, gy); g.lineTo(A.gav + 8, gy - 6 - ala * 0.4); g.lineTo(A.gav + 22, gy + ala); g.strokePath();
        g.fillStyle(0xffffff, 1); g.fillEllipse(A.gav, gy + 2, 14, 8); g.fillStyle(0xffa94d, 1); g.fillTriangle(A.gav + 6, gy + 1, A.gav + 12, gy + 3, A.gav + 6, gy + 5);
        // el cangrejo camina por la arena y huye del dedo
        A.can = A.can || { x: 70, d: 1 };
        var c = A.can, cerca2 = p && dist(p.x, p.y, c.x, 650) < 170;
        c.x += c.d * dt * (cerca2 ? 120 : 34 + exc * 40); if (c.x > 210) c.d = -1; if (c.x < 30) c.d = 1;
        var cy = 652, pat = Math.sin(t * 14) * 3;
        g.fillStyle(0x000000, 0.2); g.fillEllipse(c.x, cy + 13, 40, 8);
        g.lineStyle(3, 0xc92a2a, 1); for (var l = -1; l <= 1; l += 2) for (var q = 0; q < 3; q++) { g.lineBetween(c.x + l * 10, cy + 2, c.x + l * (20 + q * 3), cy + 9 + (q % 2 ? pat : -pat) * 0.5); }
        g.fillStyle(0xe8590c, 1); g.fillEllipse(c.x, cy, 32, 20);
        g.lineStyle(4, 0xe8590c, 1); g.lineBetween(c.x - 14, cy - 3, c.x - 20, cy - 13 + Math.sin(t * 6) * 3); g.lineBetween(c.x + 14, cy - 3, c.x + 20, cy - 13 - Math.sin(t * 6) * 3);
        g.fillStyle(0xe8590c, 1); g.fillCircle(c.x - 21, cy - 16 + Math.sin(t * 6) * 3, 6); g.fillCircle(c.x + 21, cy - 16 - Math.sin(t * 6) * 3, 6);
        g.fillStyle(0xffffff, 1); g.fillCircle(c.x - 5, cy - 9, 3.4); g.fillCircle(c.x + 5, cy - 9, 3.4); g.fillStyle(0x212529, 1); g.fillCircle(c.x - 5, cy - 9, 1.6); g.fillCircle(c.x + 5, cy - 9, 1.6);
        void K;
        if (col) { g.fillStyle(col, 0.12 * fz); g.fillRect(0, 0, W, 500); aura(g, this.M, col, fz, t); }
        if (A.fiestaLocal > 0 && Math.random() < 0.5) this.chispas(140 + Math.random() * 1000, 500, 1, "estrellita", ORO, { vel: 150, g: 220, vida: 1.2, s: 0.4, ang: -Math.PI / 2, abre: 0.8, depth: 3, add: true });
    };

    // ---- nivel 4: azotea de noche ----------------------------------------------------------------------------------------

    AMB.rodear = function (g, dt, A, exc, col, fz) {
        var t = this.t, P = this.puntero, p = P || this.dedoLibre;
        // la luna respira
        g.fillStyle(0xfff9db, 0.05 + 0.025 * Math.sin(t * 0.9)); g.fillCircle(640, 530, 216 + Math.sin(t * 0.9) * 4);
        // estrellas que titilan; las cercanas al dedo se encienden
        ESTRELLAS.forEach(function (e, i) {
            var br = Math.pow(Math.max(0, Math.sin(t * (e.g + exc * 0.6) + e.f)), 2), cerca = p ? Math.max(0, 1 - dist(e.x, e.y, p.x, p.y) / 190) : 0, a = 0.35 + br * 0.55 + cerca * (P ? 0.9 : 0.35), s = e.s + br * 1.2 + cerca * 3;
            g.fillStyle(0xfff9db, Math.min(1, a)); g.fillCircle(e.x, e.y, s);
            if (br > 0.5 || cerca > 0.25) { var l = s * 3.2 + cerca * 8; g.lineStyle(2, 0xfff9db, Math.min(1, a) * 0.8); g.lineBetween(e.x - l, e.y, e.x + l, e.y); g.lineBetween(e.x, e.y - l, e.x, e.y + l); }
            void i;
        });
        // estrella fugaz
        A.fug = A.fug == null ? 3 : A.fug - dt;
        if (A.fug < 0) { A.fug = 6 + Math.random() * 5; A.fugX = 300 + Math.random() * 800; A.fugY = 30 + Math.random() * 90; A.fugT = 0; }
        if (A.fugT != null && A.fugT < 1) {
            A.fugT += dt * 1.1; var fx = A.fugX - A.fugT * 280, fy = A.fugY + A.fugT * 150;
            for (var k = 0; k < 4; k++) { g.lineStyle(5 - k, 0xffffff, (1 - A.fugT) * (0.9 - k * 0.2)); g.lineBetween(fx, fy, fx + 46 + k * 20, fy - 24 - k * 11); }
            g.fillStyle(0xffffff, 1 - A.fugT); g.fillCircle(fx, fy, 4);
        }
        // luciérnagas
        A.luc = A.luc || (function () { var l = []; for (var i = 0; i < 14; i++) l.push({ x: Math.random() * W, y: 380 + Math.random() * 240, a: Math.random() * 6, f: Math.random() * 6 }); return l; })();
        A.luc.forEach(function (f) {
            f.a += (Math.random() - 0.5) * dt * 5;
            var vx = Math.cos(f.a) * (26 + exc * 30), vy = Math.sin(f.a) * 18;
            if (p && dist(p.x, p.y, f.x, f.y) < 240) { vx += (p.x - f.x) * 0.35; vy += (p.y - f.y) * 0.35; }
            f.x += vx * dt; f.y += vy * dt;
            if (f.x < -20) f.x = W + 20; if (f.x > W + 20) f.x = -20; f.y = clamp(f.y, 330, 630);
            var br = 0.5 + 0.5 * Math.sin(t * 3 + f.f);
            g.fillStyle(0xd8f5a2, 0.12 + 0.2 * br); g.fillCircle(f.x, f.y, 12); g.fillStyle(0xf1ffc4, 0.5 + 0.5 * br); g.fillCircle(f.x, f.y, 2.6);
        });
        // farolitos con su luz
        FAROLITOS.forEach(function (f, i) {
            var fl = 0.85 + 0.15 * Math.sin(t * 5 + f.f * 2), cy = f.y + 17;
            g.fillStyle(0xffa94d, 0.13 * fl); g.fillCircle(f.x, cy, 44);
            g.fillStyle(0xff8c42, 1); g.fillEllipse(f.x, cy, 22, 28); g.fillStyle(0xffd8a8, 0.9 * fl); g.fillEllipse(f.x, cy, 12, 18);
            g.lineStyle(2, 0xc2255c, 0.8); g.lineBetween(f.x - 7, cy - 4, f.x + 7, cy - 4); g.lineBetween(f.x - 7, cy + 5, f.x + 7, cy + 5);
            g.fillStyle(0x7a3b1c, 1); g.fillRect(f.x - 5, cy - 15, 10, 3); g.fillRect(f.x - 4, cy + 13, 8, 3);
            void i;
        });
        // humo de la chimenea
        A.humo = A.humo || [];
        if (Math.random() < dt * 1.6) A.humo.push({ x: 1030 + (Math.random() - 0.5) * 6, y: 566, t: 0 });
        for (var h = A.humo.length - 1; h >= 0; h--) { var m = A.humo[h]; m.t += dt; m.y -= 18 * dt; m.x += Math.sin(m.t * 2) * 8 * dt + 5 * dt; if (m.t > 3.4) { A.humo.splice(h, 1); continue; } g.fillStyle(0xc3c0ec, 0.22 * (1 - m.t / 3.4)); g.fillCircle(m.x, m.y, 9 + m.t * 6); }
        // el búho: parpadea y mira al dedo
        var bx = BUHO.x, by = BUHO.y;
        A.parp = A.parp == null ? 3 : A.parp - dt;
        var cierra = A.parp < 0; if (A.parp < -0.15) A.parp = 2.5 + Math.random() * 3;
        g.fillStyle(0x000000, 0.25); g.fillEllipse(bx, by + 1, 54, 8);
        g.fillStyle(0x8d6e63, 1); g.fillEllipse(bx, by - 26, 50, 60); g.fillStyle(0xd7ccc8, 1); g.fillEllipse(bx, by - 18, 28, 36);
        g.lineStyle(2, 0x8d6e63, 0.7); for (var pl = 0; pl < 3; pl++) g.lineBetween(bx - 8, by - 26 + pl * 8, bx + 8, by - 26 + pl * 8);
        g.fillStyle(0x6d4c41, 1); g.fillTriangle(bx - 22, by - 44, bx - 10, by - 54, bx - 6, by - 46); g.fillTriangle(bx + 22, by - 44, bx + 10, by - 54, bx + 6, by - 46);
        g.fillStyle(0x6d4c41, 1); g.fillEllipse(bx - 25, by - 24, 12, 34); g.fillEllipse(bx + 25, by - 24, 12, 34);
        [-10, 10].forEach(function (dx) {
            g.fillStyle(0xfff3bf, 1); g.fillCircle(bx + dx, by - 38, 9);
            if (cierra) { g.lineStyle(3, 0x4e342e, 1); g.lineBetween(bx + dx - 7, by - 38, bx + dx + 7, by - 38); return; }
            var ox = 0, oy = 0; if (p) { var d = dist(p.x, p.y, bx + dx, by - 38) || 1; ox = (p.x - bx - dx) / d * 3.2; oy = (p.y - by + 38) / d * 3.2; }
            g.fillStyle(0x212529, 1); g.fillCircle(bx + dx + ox, by - 38 + oy, 4.2); g.fillStyle(0xffffff, 1); g.fillCircle(bx + dx + ox - 1.2, by - 39 + oy, 1.4);
        });
        g.fillStyle(0xffa94d, 1); g.fillTriangle(bx - 4, by - 33, bx + 4, by - 33, bx, by - 25);
        g.fillStyle(0xffa94d, 1); g.fillRect(bx - 12, by - 2, 6, 4); g.fillRect(bx + 6, by - 2, 6, 4);
        // brillo en la lente del telescopio
        var lt = Math.pow(Math.max(0, Math.sin(t * 2.1)), 8) + (P ? 0.4 : 0);
        if (lt > 0.05) { g.lineStyle(2.5, 0xffffff, Math.min(1, lt)); g.lineBetween(205, 538, 221, 538); g.lineBetween(213, 530, 213, 546); }
        if (col) { g.fillStyle(col, 0.14 * fz); g.fillRect(0, 0, W, 640); aura(g, this.M, col, fz, t); }
        if (A.fiestaLocal > 0 && Math.random() < 0.6) this.chispas(100 + Math.random() * 1080, -10, 1, "estrellita", ORO, { vel: 40, g: 200, vida: 3, s: 0.4, ang: Math.PI / 2, abre: 1, depth: 3, add: true });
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

    var MONTAR = { arrastrar: "montarCofre", inflar: "montarCofre", empujar: "montarCofre", rodear: "montarCofre" };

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
    };
    P.escenario = function (a, conBarrido) {
        var self = this, act = S.acts[a] || {}, mec = act.mecanica || "arrastrar";
        S.a = a; S.act = act;
        var cambiar = function () { self.limpiar(); self.mec = mec; L.cofre = NIV[mec].cofre; L.tarjetas = NIV[mec].tarjetas; self.fondo.setTexture("fondo-" + mec); self[MONTAR[mec]](); };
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
        var mec = (S.acts[a] || {}).mecanica || "arrastrar";
        return this.escenario(a, this.mec != null && (this.mec !== mec || !!this.reto));
    };
    /** Retira las tarjetas del reto anterior. */
    P.salidaCofre = function () {
        var self = this, lista = this.objs.filter(function (o) { return o.vivo; });
        this.latidoTk++;
        return Promise.all(lista.map(function (o) { return self.tw({ targets: o.cont, y: o.cont.y + 120, alpha: 0, duration: 340, ease: "Sine.easeIn" }); })).then(function () {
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
            var c = S.ctxAct;
            var r = R.sortearReto(act, i, S.cfg, Math.random, {
                objsUsados: c.objsUsados, escondidos: S.partida.escondidos, posAnterior: c.posAnterior, posCuentas: c.posCuentas, conjuntoAnterior: S.conjuntoAnterior
            });
            if (r.respaldo) console.warn("[Caja] reto de respaldo en " + act.id + " " + (i + 1), r.avisos);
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
        r.opciones.forEach(function (id, k) { var o = self.crearTarjeta(id, K.xs[k], K.y); o.k = k; if (demo) o.demo = true; lista.push(o); });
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
        var lluvia = setInterval(function () { if (escena) self.chispas(Math.random() * W, -20, 3, Math.random() < 0.5 ? "moneda" : "confeti", Math.random() < 0.5 ? ORO : CONFETI, { vel: 60, g: 140, vida: 3.5, s: 0.5, confeti: true, ang: Math.PI / 2, abre: 1 }); }, 110);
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

    // ------------------------------------------------------------------ demo con objetos de práctica (no revela respuestas de la partida)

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
    /** Puntos del gesto que elige la tarjeta o en cada nivel (lo usan la demo y las pruebas). */
    var GESTO_DEMO = {
        arrastrar: function (o) { return { trazos: [linea(o.x0, o.y0, L.cofre.lock.x, L.cofre.lock.y + 14, 16)], tiempos: [900] }; },
        // mantener el dedo sobre el objeto hasta que el globo se infla y sube
        inflar: function (o) { return { trazos: [[{ x: o.x0, y: o.y0 - 10 }]], mantener: (Number(S.juego.inflarMs) || 1100) + 350 }; },
        // empujar el objeto hacia el mar (hacia arriba)
        empujar: function (o) { return { trazos: [linea(o.x0, o.y0, o.x0 + 8, o.y0 - 118, 12)], tiempos: [700] }; },
        // un círculo alrededor del objeto (una vuelta y un poco más)
        rodear: function (o) {
            var pts = [], R = 104;
            for (var k = 0; k <= 30; k++) { var a = -Math.PI / 2 + k / 30 * Math.PI * 2.15; pts.push({ x: o.cont.x + Math.cos(a) * R, y: o.cont.y + Math.sin(a) * R }); }
            return { trazos: [pts], tiempos: [1500] };
        }
    };
    P.puntosGesto = function (o) { return GESTO_DEMO[MEC_GESTO[this.mec] || "arrastrar"].call(this, o); };
    P.duracionGesto = function () { return { arrastrar: 900, inflar: 200, empujar: 700, rodear: 1500 }[this.mec] || 900; };

    /** Demo con objetos de práctica (muñeca, rallador, botón y cemento): toca el altavoz y una tarjeta, prueba primero una que
     *  no es (el rallador) y al final lleva la muñeca. Nunca usa objetos de la partida. */
    P.demo = function (mano) {
        var self = this, d = S.cfg.demo || {}, M = this.M;
        this.demoCancel = false;
        M.demoOn = true;
        var pistas = d.pistas || ["suave", "trapo", "juguete"];
        var rd = { escondido: "demo", objeto: d.correcta, pistas: pistas, opciones: d.opciones.slice(), correcta: d.correcta, casi: null, lejanas: [], pos: d.opciones.indexOf(d.correcta), demo: true };
        var previo = this.reto;
        this.reto = rd;
        var limpiar = function () {
            self.objs.filter(function (o) { return o.demo; }).forEach(function (o) { self.quitarObj(o); });
            self.cosas.filter(function (c) { return c && c.texture && /^obj-/.test(c.texture.key); }).forEach(function (c) { c.destroy(); });
            self.ocupado = false; self.puntero = null; self.reto = previo;
            if (self.cof) { self.cof.abre = 0; self.cof.tapa.setPosition(0, L.cofre.tapaY).setAngle(0); self.resetGemas(); }
            if (self.M) { self.M.demoOn = false; self.M.lamp = null; self.M.abierto = false; self.M.ola = null; self.M.surf = null; }
        };
        var hecho = function () { return sleep(500).then(limpiar, limpiar); };
        var no = function () { return self.demoCancel; };
        var esperarLibre = function () { var w = 0; return (function e() { if (no() || !self.ocupado || w++ > 200) return Promise.resolve(); return sleep(100).then(e); })(); };
        var probar = function (o) { if (no() || !o || !o.vivo) return; return self.gestoDemo(mano, self.puntosGesto(o), self.duracionGesto()).then(function () { return sleep(250); }).then(esperarLibre); };
        return this.ponerCaja(rd, true).then(function () {
            var cartas = self.objs.filter(function (o) { return o.demo; });
            var por = function (id) { return cartas.filter(function (o) { return o.id === id; })[0]; };
            var primera = por(d.primera || "rallador"), buena = por(d.correcta);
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

    /** Los cofres de los 4 niveles se abren a la vez, los objetos saltan, llueven estrellas y confeti, Llavín baila y las
     *  insignias brillan. Breve; después vienen las cortinas (script.js). */
    P.cinematica = function () {
        var self = this, M = this.M;
        this.entradaOn = false;
        sonar("fanfarria");
        var capa = this.cosa(this.add.rectangle(W / 2, H / 2, W, H, 0x1b1033).setDepth(80).setAlpha(0));
        this.tw({ targets: capa, alpha: 0.82, duration: 600 });
        var g = this.cosa(this.add.graphics().setDepth(82));
        var xs = [235, 505, 775, 1045], cofres = [], objs = [];
        var defecto = ["peluche", "conejo", "pollito", "gorro"];
        xs.forEach(function (x, k) {
            var caja = self.cosa(self.img("cofre-caja", x, 470, 0.62).setOrigin(0.5, 1).setDepth(83));
            var tapa = self.cosa(self.img("cofre-tapa", x, 470 - 118, 0.62).setOrigin(0.5, 1).setDepth(84));
            var id = (S.hallados[k] || [])[0] || defecto[k];
            var ob = self.cosa(self.img("obj-" + id, x, 440, 0.01).setDepth(86));
            cofres.push({ caja: caja, tapa: tapa, x: x }); objs.push({ im: ob, id: id, x: x });
        });
        var llavin = this.cosa(this.img("llavin", W / 2, 600, 0.9).setDepth(88));
        var ins = [];
        for (var i = 0; i < 4; i++) ins.push(this.cosa(this.img("insignia", 400 + i * 160, 130, 0.01).setDepth(85)));
        ins.forEach(function (im, k) { setTimeout(function () { if (escena) { sonar("medalla"); self.tw({ targets: im, scale: 0.7 / kz("insignia"), duration: 500, ease: "Back.easeOut" }); } }, 700 + k * 300); });
        var lluvia = setInterval(function () {
            if (!escena) return;
            self.chispas(Math.random() * W, -20, 3, "estrellita", ORO, { vel: 90, g: 200, vida: 4.5, s: 0.6, confeti: true, ang: Math.PI / 2, abre: 1, depth: 89, add: true });
            self.chispas(Math.random() * W, -20, 2, "confeti", CONFETI, { vel: 80, g: 160, vida: 4.5, s: 0.7, confeti: true, ang: Math.PI / 2, abre: 1, depth: 89 });
        }, 110);
        M.fiesta = 1;
        sonar("cofreAbre");
        cofres.forEach(function (c, k) {
            self.tw({ targets: c.tapa, y: c.tapa.y - 46, angle: -4, duration: 520, ease: "Back.easeOut" });
            setTimeout(function () { if (escena) { sonar("tadaading"); self.chispas(c.x, 360, 14, "estrellita", ORO, { vel: 300, g: 240, vida: 1.2, s: 0.45, ang: -Math.PI / 2, abre: 1.6, add: true }); } }, 400 + k * 150);
        });
        return this.anim(5200, function (p) {
            g.clear();
            var t = self.t;
            cofres.forEach(function (c, k) {
                g.fillStyle(0xfff3bf, 0.1 + 0.06 * Math.sin(t * 5 + k)); g.fillCircle(c.x, 360, 120 + Math.sin(t * 3 + k) * 8);
                var o = objs[k], u = frac(p * 5 + k * 0.2), sal = Math.sin(u * Math.PI);
                o.im.setScale(0.5 / kz("obj-" + o.id)); o.im.y = 330 - sal * 90; o.im.x = c.x; o.im.angle = Math.sin(p * 20 + k) * 8;
            });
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

    global.EscenaCaja = {
        montar: function (contenedor, config) {
            el = contenedor;
            S.cfg = config;
            S.fichas = config.objetos || {};
            S.acts = config.actividades || [];
            S.juego = config.juego || {};
            S.act = S.acts[0] || {};
            var av = R.validarConfig(config);
            if (av.length) console.warn("[Caja] config", av);
            if (!Phaser || !el || !G) return Promise.resolve(false);
            return Promise.all([fuentesListas(), G.preparar(Object.keys(S.fichas))]).then(function () {
                return new Promise(function (resolve) {
                    espera = resolve;
                    juego = new Phaser.Game({
                        type: Phaser.AUTO, parent: el, backgroundColor: "#1b1033", banner: false,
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
        /** Las 3 gemas laten una tras otra mientras dura la promesa (la voz de Zoe). */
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
                var e = escena, P3 = global.EscenaCaja.probar;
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
                await global.EscenaCaja.probar.elegir(o.id);
            },
            /** Resuelve el reto en curso con la jugada correcta. */
            resolver: function () { return escena && escena.reto ? global.EscenaCaja.probar.elegir(escena.reto.correcta) : Promise.resolve(); },
            /** Prueba un error: «casi» (tipo "casi") o «lejano» (tipo "lejano"). */
            errar: function (tipo) {
                var r = escena.reto, id = tipo === "casi" ? r.casi : r.lejanas[0];
                return global.EscenaCaja.probar.elegir(id);
            }
        }
    };
})(typeof window !== "undefined" ? window : globalThis);
