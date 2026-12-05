/**
 * EscenaPareja — «Identificación de la Textura Pulida y Lisa (vidrio)», El Taller del Cristal (Relaciona iguales,
 * 5-6 años, § 17 de docs/juegos/polimotor/estructura.md). Phaser 4, mundo de 1280 × 720. Cuatro niveles, cada uno con
 * su escenario pintado, su fondo vivo y su gesto; 4 retos sorteados por nivel y 5 opciones por reto:
 *   visto     El Escáner de Prisma: trazar un visto ✓ sobre un objeto de la bandeja (el reto original del vidrio).
 *   grua      La Grúa de Cristal: ◀ ▶ (mantener) llevan el carro; ⬇ baja la ventosa y lleva el objeto a la caja de luz.
 *   carrusel  El Carrusel de Vitrinas: girarlo arrastrando de lado y tocar la campana para comparar la vitrina del frente.
 *   hockey    El Hockey de Cristal: chocar con el mazo el disco de un objeto: se desliza a la portería del modelo.
 * En los cuatro, el monitor de reflejos compara la onda del modelo (arriba) con la del objeto (abajo). Acierto: luz
 * verde y destello de prisma con arcoíris y «¡Chime-glimmer!»; gemelo visual: luz amarilla; otro error: naranja.
 * Decide ReglasPareja (reglas.js); dibuja GraficosPareja (graficos.js) y el Canvas 2D de los fondos.
 */
(function (global) {
    "use strict";

    var R = global.ReglasPareja;
    var G = global.GraficosPareja;
    var Phaser = global.Phaser;
    var W = 1280, H = 720;
    var FUENTE = "Fredoka, 'Arial Rounded MT Bold', Arial, sans-serif";
    var DORADO = 0xffd43b, VERDE = 0x40c057, AMARILLO = 0xfcc419, NARANJA = 0xff922b, CELESTE = 0x74c0fc;
    var CONFETI = [0xff6b6b, 0xffd43b, 0x69db7c, 0x4dabf7, 0xb197fc, 0xf783ac, 0xffa94d];
    var CRISTAL = [0xa5d8ff, 0xffffff, 0x99e9f2, 0xd0bfff, 0xfff3bf];
    var ARCOIRIS = [0xff6b6b, 0xffa94d, 0xffd43b, 0x69db7c, 0x4dabf7, 0x9775fa];
    var NIEVE = [0xffffff, 0xe3fafc, 0xa5d8ff];
    var MIGAS = [0xc98548, 0x8c6a35, 0xe8590c, 0xa0410b];
    var YUTE = [0xc9a26b, 0x8c6a35, 0xe2c08d, 0x6e4f22];
    var PASO = Math.PI * 2 / 5;
    var L = {
        visto: {
            placaA: { x: 540, y: 372 }, placaB: { x: 742, y: 372 }, arco: { x0: 452, x1: 830, y: 262 }, monitor: { x: 420, y: 70, w: 440, h: 150 },
            bandeja: [300, 470, 640, 810, 980], bandejaY: 612, prismas: [{ x: 1092, y: 300 }, { x: 1172, y: 300 }, { x: 1092, y: 430 }, { x: 1172, y: 430 }],
            lampara: { x: 641, y: 246 }, mota: { x: 190, y: 520 }, escala: 0.46, escalaPlaca: 0.5, fantasma: { x: 190, y: 360 }
        },
        grua: {
            riel: { x0: 250, x1: 1060, y: 196 }, pedestales: [330, 480, 630, 780, 930], objY: 540, dejar: { x: 1060, y: 528 }, modelo: { x: 1172, y: 528 },
            monitor: { x: 440, y: 24, w: 400, h: 110 }, lampara: { x: 1116, y: 330 }, mota: { x: 1222, y: 676 }, escala: 0.36,
            botones: { izq: { x: 86, y: 650 }, der: { x: 226, y: 650 }, bajar: { x: 156, y: 530 } }, home: 630, vel: 340
        },
        carrusel: {
            c: { x: 560, y: 450 }, rx: 290, ry: 78, alto: 46, campana: { x: 560, y: 232 }, modelo: { x: 1112, y: 470 }, comparar: { x: 860, y: 420 },
            monitor: { x: 860, y: 30, w: 380, h: 110 }, lampara: { x: 1112, y: 300 }, mota: { x: 150, y: 676 }, escala: 0.4
        },
        hockey: {
            mesa: { x0: 236, y0: 300, x1: 1044, y1: 690 }, discos: [340, 490, 640, 790, 940], discoY: 500, porteria: { x: 640, y: 330 },
            modelo: { x: 640, y: 226 }, mazo: { x: 640, y: 636 }, monitor: { x: 860, y: 30, w: 380, h: 110 }, lampara: { x: 1150, y: 236 },
            mota: { x: 1166, y: 676 }, escala: 0.32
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

    /** Prisma de cristal pintado (triángulo con caras) y, si `arco`, el arcoíris que sale de él hacia la derecha. */
    function prismaPintado(x, cx, cy, s, arco) {
        x.save(); x.translate(cx, cy); x.scale(s, s);
        if (arco) ["#ff6b6b", "#ffa94d", "#ffd43b", "#69db7c", "#4dabf7", "#9775fa"].forEach(function (c, k) {
            x.fillStyle = c; x.globalAlpha = 0.5; x.beginPath(); x.moveTo(8, -8); x.lineTo(150, -40 + k * 14); x.lineTo(150, -28 + k * 14); x.closePath(); x.fill();
        });
        x.globalAlpha = 1;
        x.fillStyle = "rgba(227,250,252,0.85)"; x.strokeStyle = "#1098ad"; x.lineWidth = 3;
        x.beginPath(); x.moveTo(0, -34); x.lineTo(28, 20); x.lineTo(-28, 20); x.closePath(); x.fill(); x.stroke();
        x.strokeStyle = "rgba(255,255,255,0.9)"; x.lineWidth = 4; x.beginPath(); x.moveTo(-2, -24); x.lineTo(-14, 12); x.stroke();
        x.restore();
    }
    /** Lente redonda con marco de bronce colgada de un clavo. */
    function lente(x, cx, cy, r) {
        x.strokeStyle = "#495057"; x.lineWidth = 2; x.beginPath(); x.moveTo(cx, cy - r - 18); x.lineTo(cx, cy - r); x.stroke();
        x.fillStyle = "#495057"; x.beginPath(); x.arc(cx, cy - r - 18, 3, 0, 6.3); x.fill();
        var g = x.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 2, cx, cy, r);
        g.addColorStop(0, "rgba(255,255,255,0.95)"); g.addColorStop(0.5, "rgba(165,216,255,0.55)"); g.addColorStop(1, "rgba(77,171,247,0.45)");
        x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 6.3); x.fill();
        x.strokeStyle = "#c08a3e"; x.lineWidth = 6; x.stroke();
        x.strokeStyle = "rgba(255,255,255,0.8)"; x.lineWidth = 3; x.beginPath(); x.arc(cx, cy, r * 0.65, 3.6, 4.6); x.stroke();
    }
    /** Matraz de laboratorio con líquido de color (las burbujas las dibuja la escena). */
    function matraz(x, cx, by, s, liq) {
        x.save(); x.translate(cx, by); x.scale(s, s);
        sombraSuelo(x, 0, 2, 34, 6, 0.25);
        x.fillStyle = liq; x.beginPath(); x.moveTo(-30, 0); x.lineTo(30, 0); x.lineTo(10, -34); x.lineTo(-10, -34); x.closePath(); x.fill();
        x.strokeStyle = "rgba(255,255,255,0.9)"; x.lineWidth = 3; x.beginPath(); x.moveTo(-8, -70); x.lineTo(-8, -40); x.lineTo(-32, 0); x.lineTo(32, 0); x.lineTo(8, -40); x.lineTo(8, -70); x.stroke();
        x.fillStyle = "rgba(255,255,255,0.25)"; x.beginPath(); x.moveTo(-8, -70); x.lineTo(-8, -40); x.lineTo(-32, 0); x.lineTo(32, 0); x.lineTo(8, -40); x.lineTo(8, -70); x.closePath(); x.fill();
        x.fillStyle = "#e9ecef"; x.fillRect(-11, -76, 22, 7);
        x.restore();
    }
    /** Botella de vidrio de color con brillo (repisas del vidriero). */
    function botella(x, cx, by, s, col) {
        x.save(); x.translate(cx, by); x.scale(s, s);
        x.fillStyle = col; x.globalAlpha = 0.85;
        x.beginPath(); x.moveTo(-16, 0); x.lineTo(-16, -40); x.quadraticCurveTo(-16, -52, -6, -58); x.lineTo(-6, -74); x.lineTo(6, -74); x.lineTo(6, -58); x.quadraticCurveTo(16, -52, 16, -40); x.lineTo(16, 0); x.closePath(); x.fill();
        x.globalAlpha = 1; x.fillStyle = "rgba(255,255,255,0.6)"; x.fillRect(-11, -42, 4, 36);
        x.fillStyle = "#8a5a2b"; x.fillRect(-6, -80, 12, 7);
        x.restore();
    }
    /** Columna de mármol con capitel. */
    function columna(x, cx, y0, y1, w) {
        x.fillStyle = degradado(x, cx - w / 2, 0, cx + w / 2, 0, [[0, "#ced4da"], [0.45, "#ffffff"], [1, "#adb5bd"]]); x.fillRect(cx - w / 2, y0, w, y1 - y0);
        x.strokeStyle = "rgba(0,0,0,0.08)"; x.lineWidth = 2; for (var i = 1; i < 4; i++) { x.beginPath(); x.moveTo(cx - w / 2 + i * w / 4, y0 + 10); x.lineTo(cx - w / 2 + i * w / 4, y1 - 10); x.stroke(); }
        x.fillStyle = "#e9ecef"; redondo(x, cx - w / 2 - 12, y0 - 18, w + 24, 22, 6); x.fill(); redondo(x, cx - w / 2 - 12, y1 - 4, w + 24, 22, 6); x.fill();
    }
    /** Torre de cristal lejana (palacio de cristal). */
    function torreCristal(x, cx, by, w, h, col) {
        x.fillStyle = col; x.beginPath(); x.moveTo(cx - w / 2, by); x.lineTo(cx - w / 2, by - h); x.lineTo(cx, by - h - w * 0.9); x.lineTo(cx + w / 2, by - h); x.lineTo(cx + w / 2, by); x.closePath(); x.fill();
        x.fillStyle = "rgba(255,255,255,0.28)"; x.beginPath(); x.moveTo(cx - w / 2 + 4, by); x.lineTo(cx - w / 2 + 4, by - h); x.lineTo(cx, by - h - w * 0.85); x.lineTo(cx - 2, by); x.closePath(); x.fill();
        x.fillStyle = "rgba(255,243,191,0.85)"; for (var v = by - h + 20; v < by - 20; v += 34) { redondo(x, cx - 6, v, 12, 18, 6); x.fill(); }
    }

    // ------------------------------------------------------------------ fondos (Canvas 2D, una vez)

    /** El laboratorio de óptica: pared azul noche con estrellas pintadas, lentes y espejos colgados, el cartel
     *  «ESPECTRO», la repisa de prismas, el telescopio, los matraces, la mesa del escáner, la bandeja y la repisa de las
     *  insignias. */
    function fondoVisto() {
        var c = lienzo(W, H), x = c.getContext("2d"), E = L.visto;
        x.fillStyle = degradado(x, 0, 0, 0, H, [[0, "#1b2a4a"], [1, "#2f4b7c"]]); x.fillRect(0, 0, W, H);
        var rr = azar(13);
        for (var i = 0; i < 70; i++) { x.fillStyle = "rgba(255,255,255," + (0.15 + rr() * 0.35) + ")"; x.beginPath(); x.arc(rr() * W, rr() * 420, 1 + rr() * 1.5, 0, 6.3); x.fill(); }
        techo(x, 24, "#4dabf7", "#1c7ed6");
        x.fillStyle = degradado(x, 0, 24, 0, 420, [[0, "rgba(165,216,255,0.32)"], [1, "rgba(165,216,255,0)"]]);
        x.beginPath(); x.moveTo(470, 24); x.lineTo(810, 24); x.lineTo(900, 420); x.lineTo(380, 420); x.closePath(); x.fill();
        zocalo(x, 440, 520, "#3b5b92", "#74c0fc");
        // cartel ESPECTRO con su arcoíris
        x.fillStyle = "rgba(0,0,0,0.25)"; redondo(x, 56, 126, 270, 116, 12); x.fill();
        x.fillStyle = "#f8f9fa"; redondo(x, 50, 120, 270, 116, 12); x.fill(); x.strokeStyle = "#1c7ed6"; x.lineWidth = 4; x.stroke();
        x.font = "bold 20px Fredoka, Arial"; x.textAlign = "center"; x.fillStyle = "#1864ab"; x.fillText("ESPECTRO", 185, 150);
        ["#ff6b6b", "#ffa94d", "#ffd43b", "#69db7c", "#4dabf7", "#9775fa"].forEach(function (col, k) { x.fillStyle = col; x.fillRect(74 + k * 38, 164, 34, 56); });
        // repisa de prismas (los haces se mueven en la escena)
        x.fillStyle = "#a87442"; x.fillRect(40, 300, 290, 10); x.fillStyle = "rgba(0,0,0,0.2)"; x.fillRect(40, 310, 290, 5);
        prismaPintado(x, 90, 280, 0.7, false); prismaPintado(x, 170, 284, 0.55, false); prismaPintado(x, 240, 280, 0.7, false);
        // lentes colgadas
        lente(x, 905, 110, 30); lente(x, 980, 150, 22); lente(x, 1050, 100, 26);
        // telescopio en su trípode
        x.save(); x.translate(1222, 520); sombraSuelo(x, 0, 6, 54, 8, 0.3);
        x.strokeStyle = "#495057"; x.lineWidth = 6; x.lineCap = "round"; x.beginPath(); x.moveTo(0, -120); x.lineTo(-34, 0); x.moveTo(0, -120); x.lineTo(34, 0); x.moveTo(0, -120); x.lineTo(0, 0); x.stroke();
        x.rotate(-0.6); x.fillStyle = "#1c7ed6"; redondo(x, -60, -150, 120, 30, 10); x.fill(); x.fillStyle = "#fcc419"; x.fillRect(-60, -150, 14, 30); x.fillRect(46, -150, 14, 30);
        x.restore();
        pisoMadera(x, 520, "#5c7cbf", "#2f4b7c");
        x.fillStyle = "rgba(116,192,252,0.22)"; x.beginPath(); x.ellipse(641, 548, 360, 30, 0, 0, 6.3); x.fill();
        // mesa del escáner
        sombraSuelo(x, 641, 512, 300, 26, 0.35);
        x.fillStyle = "#e7f5ff"; redondo(x, 410, 410, 462, 70, 18); x.fill(); x.strokeStyle = "#339af0"; x.lineWidth = 4; x.stroke();
        x.fillStyle = "#a5d8ff"; x.fillRect(430, 476, 422, 30);
        x.fillStyle = "#1864ab"; [470, 812].forEach(function (p) { x.fillRect(p - 10, 500, 20, 40); });
        [[452, "#ff6b6b"], [476, "#ffd43b"], [500, "#69db7c"]].forEach(function (b) { x.fillStyle = b[1]; x.beginPath(); x.arc(b[0], 492, 7, 0, 6.3); x.fill(); });
        x.fillStyle = "#495057"; redondo(x, E.arco.x0 - 22, 250, 24, 180, 10); x.fill(); redondo(x, E.arco.x1 - 2, 250, 24, 180, 10); x.fill();
        marcoMonitor(x, E.monitor, 26);
        x.strokeStyle = "#495057"; x.lineWidth = 5; x.beginPath(); x.moveTo(420, 200); x.bezierCurveTo(395, 260, 400, 340, 410, 420); x.stroke();
        // matraces sobre la mesita de la izquierda
        x.fillStyle = "#a87442"; x.fillRect(40, 420, 280, 12); x.fillRect(52, 430, 10, 90); x.fillRect(298, 430, 10, 90);
        matraz(x, 120, 420, 0.8, "#4dabf7"); matraz(x, 200, 420, 0.6, "#f783ac"); matraz(x, 268, 420, 0.7, "#69db7c");
        // bandeja de selección
        sombraSuelo(x, 640, 668, 420, 22, 0.3);
        x.fillStyle = "#e7f5ff"; redondo(x, 210, 560, 860, 104, 30); x.fill(); x.strokeStyle = "#4dabf7"; x.lineWidth = 4; x.stroke();
        x.fillStyle = "rgba(255,255,255,0.55)"; redondo(x, 226, 568, 828, 14, 7); x.fill();
        E.bandeja.forEach(function (bx) { x.fillStyle = "#d0ebff"; x.beginPath(); x.ellipse(bx, 640, 62, 16, 0, 0, 6.3); x.fill(); x.strokeStyle = "#1c7ed6"; x.lineWidth = 3; x.stroke(); });
        // repisa de las insignias
        x.fillStyle = "#a87442"; [E.prismas[0].y + 44, E.prismas[2].y + 44].forEach(function (y) { x.fillRect(1040, y, 190, 10); });
        x.font = "bold 20px Fredoka, Arial"; x.textAlign = "center"; x.fillStyle = "#d0ebff"; x.fillText("PRISMAS", 1132, 228);
        vineta(x, 0.25);
        return c;
    }
    /** El taller del vidriero: pared de ladrillo cálido, el horno con su boca de fuego, las cañas de soplar, repisas con
     *  botellas de colores, el vitral de la ventana, el riel de la grúa, los pedestales y la caja de luz del modelo. */
    function fondoGrua() {
        var c = lienzo(W, H), x = c.getContext("2d"), Z = L.grua;
        x.fillStyle = degradado(x, 0, 0, 0, H, [[0, "#7a3b1d"], [1, "#b5651d"]]); x.fillRect(0, 0, W, H);
        // ladrillos
        for (var f = 0; f < 18; f++) for (var q = 0; q < 26; q++) {
            var bx = q * 52 + (f % 2) * 26, by = 30 + f * 26;
            x.fillStyle = (q * 7 + f * 3) % 5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.07)"; x.fillRect(bx + 2, by + 2, 48, 22);
        }
        techo(x, 30, "#5c2a12", "#3d1c0c");
        // vitral de la ventana
        x.fillStyle = "#3d1c0c"; redondo(x, 960, 70, 220, 200, 100); x.fill();
        var vit = [["#4dabf7", 0], ["#ffd43b", 1], ["#ff6b6b", 2], ["#69db7c", 3], ["#9775fa", 4], ["#ffa94d", 5]];
        x.save(); x.beginPath(); redondo(x, 972, 82, 196, 180, 92); x.clip();
        vit.forEach(function (v) { x.fillStyle = v[0]; x.beginPath(); x.moveTo(1070, 260); x.arc(1070, 260, 200, Math.PI + v[1] * Math.PI / 6, Math.PI + (v[1] + 1) * Math.PI / 6); x.closePath(); x.fill(); });
        x.restore();
        x.strokeStyle = "#3d1c0c"; x.lineWidth = 5; for (var k = 0; k <= 6; k++) { var an = Math.PI + k * Math.PI / 6; x.beginPath(); x.moveTo(1070, 260); x.lineTo(1070 + Math.cos(an) * 110, 260 + Math.sin(an) * 110); x.stroke(); }
        // horno de vidrio (la boca de fuego la anima la escena)
        sombraSuelo(x, 130, 560, 120, 14, 0.4);
        x.fillStyle = "#6c757d"; x.beginPath(); x.moveTo(30, 560); x.lineTo(30, 300); x.quadraticCurveTo(130, 200, 230, 300); x.lineTo(230, 560); x.closePath(); x.fill();
        x.fillStyle = "#495057"; for (var h = 0; h < 6; h++) { x.fillRect(30, 320 + h * 40, 200, 4); }
        x.fillStyle = "#212529"; x.beginPath(); x.arc(130, 400, 52, Math.PI, 0); x.lineTo(182, 452); x.lineTo(78, 452); x.closePath(); x.fill();
        x.fillStyle = "#adb5bd"; x.fillRect(110, 190, 40, 60);
        // repisas con botellas
        [[280, 120], [280, 250]].forEach(function (r, n) {
            x.fillStyle = "#8a5a2b"; x.fillRect(r[0], r[1], 300, 10); x.fillStyle = "rgba(0,0,0,0.2)"; x.fillRect(r[0], r[1] + 10, 300, 5);
            (n ? ["#69db7c", "#ffd43b", "#4dabf7", "#f783ac", "#9775fa"] : ["#4dabf7", "#ff6b6b", "#63e6be", "#ffa94d", "#e599f7"]).forEach(function (col, k) { botella(x, r[0] + 30 + k * 58, r[1], 0.8 + (k % 2) * 0.15, col); });
        });
        // cañas de soplar apoyadas
        x.strokeStyle = "#868e96"; x.lineWidth = 6; x.lineCap = "round"; [[600, 300, 640, 540], [620, 300, 670, 540], [640, 300, 700, 540]].forEach(function (cn) { x.beginPath(); x.moveTo(cn[0] + 600, cn[1]); x.lineTo(cn[2] + 600, cn[3]); x.stroke(); });
        // piso de baldosas de barro
        x.fillStyle = degradado(x, 0, 560, 0, H, [[0, "#a0522d"], [1, "#6b3416"]]); x.fillRect(0, 560, W, H - 560);
        x.strokeStyle = "rgba(0,0,0,0.18)"; x.lineWidth = 2;
        for (var i = -10; i <= 20; i++) { x.beginPath(); x.moveTo(640 + i * 80, 560); x.lineTo(640 + i * 200, H); x.stroke(); }
        for (var j = 1; j < 4; j++) { var yy = 560 + (H - 560) * Math.pow(j / 4, 1.4); x.beginPath(); x.moveTo(0, yy); x.lineTo(W, yy); x.stroke(); }
        // riel de la grúa con sus soportes
        x.fillStyle = "#343a40"; x.fillRect(Z.riel.x0 - 30, Z.riel.y - 14, Z.riel.x1 - Z.riel.x0 + 160, 18);
        x.fillStyle = "#868e96"; x.fillRect(Z.riel.x0 - 30, Z.riel.y - 14, Z.riel.x1 - Z.riel.x0 + 160, 5);
        [Z.riel.x0 - 20, Z.riel.x1 + 110].forEach(function (px) { x.fillStyle = "#495057"; x.fillRect(px - 8, 30, 16, Z.riel.y - 30); });
        // pedestales
        Z.pedestales.forEach(function (px) {
            sombraSuelo(x, px, 650, 64, 10, 0.35);
            x.fillStyle = "#e9ecef"; redondo(x, px - 56, Z.objY + 40, 112, 18, 8); x.fill();
            x.fillStyle = "#ced4da"; x.fillRect(px - 40, Z.objY + 56, 80, 82);
            x.fillStyle = "#dee2e6"; redondo(x, px - 52, Z.objY + 134, 104, 14, 6); x.fill();
            x.fillStyle = "rgba(255,255,255,0.5)"; x.fillRect(px - 32, Z.objY + 60, 8, 74);
        });
        // caja de luz del modelo
        sombraSuelo(x, 1116, 660, 140, 14, 0.4);
        x.fillStyle = "#343a40"; redondo(x, 990, Z.objY + 38, 252, 110, 14); x.fill();
        x.fillStyle = "#fff9db"; redondo(x, 1000, Z.objY + 40, 232, 22, 10); x.fill();
        x.fillStyle = "#fcc419"; x.font = "bold 16px Fredoka, Arial"; x.textAlign = "center"; x.fillText("CAJA DE LUZ", 1116, Z.objY + 110);
        // tablero de botones
        x.fillStyle = "rgba(0,0,0,0.3)"; redondo(x, 22, 470, 272, 244, 26); x.fill();
        x.fillStyle = "#495057"; redondo(x, 16, 464, 272, 244, 26); x.fill(); x.strokeStyle = "#fcc419"; x.lineWidth = 4; x.stroke();
        marcoMonitor(x, Z.monitor, 0);
        vineta(x, 0.28);
        return c;
    }
    /** La galería de cristal: pared granate, ventanal de vitral con arco, columnas, cortinas de terciopelo, la alfombra
     *  real, la base del carrusel y el pedestal del modelo. */
    function fondoCarrusel() {
        var c = lienzo(W, H), x = c.getContext("2d"), K = L.carrusel;
        x.fillStyle = degradado(x, 0, 0, 0, H, [[0, "#5f1e3a"], [1, "#862e5c"]]); x.fillRect(0, 0, W, H);
        for (var s = 0; s < W; s += 64) { x.fillStyle = "rgba(255,255,255,0.04)"; x.fillRect(s, 0, 30, 520); }
        techo(x, 26, "#c2255c", "#a61e4d");
        // ventanal de vitral (los haces de color los anima la escena)
        x.fillStyle = "#3b0f24"; x.beginPath(); x.moveTo(380, 330); x.lineTo(380, 130); x.arc(560, 130, 180, Math.PI, 0); x.lineTo(740, 330); x.closePath(); x.fill();
        x.save(); x.beginPath(); x.moveTo(392, 322); x.lineTo(392, 132); x.arc(560, 132, 168, Math.PI, 0); x.lineTo(728, 322); x.closePath(); x.clip();
        var cols = ["#4dabf7", "#ffd43b", "#ff6b6b", "#69db7c", "#9775fa", "#ffa94d", "#3bc9db", "#f783ac"];
        for (var vy = -40; vy < 330; vy += 46) for (var vx = 380; vx < 740; vx += 46) { x.fillStyle = cols[(Math.floor(vx / 46) + Math.floor(vy / 46) * 3) % cols.length]; x.globalAlpha = 0.85; x.fillRect(vx, vy, 44, 44); }
        x.globalAlpha = 1; x.restore();
        x.strokeStyle = "#3b0f24"; x.lineWidth = 6; x.beginPath(); x.arc(560, 132, 168, Math.PI, 0); x.stroke();
        x.beginPath(); x.moveTo(560, -36); x.lineTo(560, 330); x.moveTo(392, 210); x.lineTo(728, 210); x.stroke();
        x.fillStyle = "#3b0f24"; x.beginPath(); x.arc(560, 132, 40, 0, 6.3); x.fill(); x.fillStyle = "#ffd43b"; x.beginPath(); x.arc(560, 132, 30, 0, 6.3); x.fill();
        columna(x, 300, 100, 520, 52); columna(x, 820, 100, 520, 52);
        zocalo(x, 470, 540, "#4a1530", "#c2255c");
        // piso de mármol a cuadros
        x.fillStyle = "#e9ecef"; x.fillRect(0, 540, W, H - 540);
        for (var fy = 0; fy < 6; fy++) for (var fx = -2; fx < 22; fx++) if ((fx + fy) % 2) {
            var y0 = 540 + Math.pow(fy / 6, 1.3) * 180, y1 = 540 + Math.pow((fy + 1) / 6, 1.3) * 180;
            var k0 = 1 + fy * 0.25, k1 = 1 + (fy + 1) * 0.25;
            x.fillStyle = "#adb5bd"; x.beginPath();
            x.moveTo(640 + (fx * 64 - 640) * k0, y0); x.lineTo(640 + ((fx + 1) * 64 - 640) * k0, y0); x.lineTo(640 + ((fx + 1) * 64 - 640) * k1, y1); x.lineTo(640 + (fx * 64 - 640) * k1, y1); x.closePath(); x.fill();
        }
        // alfombra real bajo el carrusel
        x.fillStyle = "#c92a2a"; x.beginPath(); x.ellipse(K.c.x, K.c.y + 30, K.rx + 70, K.ry + 46, 0, 0, 6.3); x.fill();
        x.strokeStyle = "#fcc419"; x.lineWidth = 5; x.beginPath(); x.ellipse(K.c.x, K.c.y + 30, K.rx + 56, K.ry + 36, 0, 0, 6.3); x.stroke();
        // base del carrusel (la plataforma que gira la dibuja la escena)
        sombraSuelo(x, K.c.x, K.c.y + 40, K.rx + 40, K.ry + 20, 0.35);
        // pedestal del modelo
        var md = K.modelo;
        sombraSuelo(x, md.x, md.y + 150, 90, 12, 0.35);
        x.fillStyle = "#f8f9fa"; redondo(x, md.x - 70, md.y + 50, 140, 22, 10); x.fill(); x.strokeStyle = "#c2255c"; x.lineWidth = 3; x.stroke();
        x.fillStyle = "#e9ecef"; x.fillRect(md.x - 46, md.y + 70, 92, 72);
        x.fillStyle = "#dee2e6"; redondo(x, md.x - 60, md.y + 138, 120, 14, 6); x.fill();
        x.fillStyle = "#c2255c"; x.font = "bold 14px Fredoka, Arial"; x.textAlign = "center"; x.fillText("MODELO", md.x, md.y + 112);
        marcoMonitor(x, K.monitor, 0);
        vineta(x, 0.3);
        return c;
    }
    /** El palacio de cristal de noche: cielo profundo, montañas nevadas, torres de cristal, la terraza de hielo azul,
     *  la mesa de hockey de cristal con su marco, sus discos marcados y la portería del modelo. */
    function fondoHockey() {
        var c = lienzo(W, H), x = c.getContext("2d"), K = L.hockey, m = K.mesa;
        x.fillStyle = degradado(x, 0, 0, 0, 420, [[0, "#0b1d3a"], [0.7, "#1b3a6b"], [1, "#2f5d9c"]]); x.fillRect(0, 0, W, H);
        // montañas nevadas lejanas
        x.fillStyle = "#3b5b92"; x.beginPath(); x.moveTo(0, 330); x.lineTo(160, 220); x.lineTo(300, 300); x.lineTo(470, 200); x.lineTo(620, 290); x.lineTo(780, 210); x.lineTo(960, 300); x.lineTo(1120, 230); x.lineTo(1280, 290); x.lineTo(1280, 420); x.lineTo(0, 420); x.closePath(); x.fill();
        x.fillStyle = "rgba(255,255,255,0.7)"; [[160, 220], [470, 200], [780, 210], [1120, 230]].forEach(function (p) { x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(p[0] - 30, p[1] + 26); x.lineTo(p[0] + 30, p[1] + 26); x.closePath(); x.fill(); });
        // torres del palacio de cristal
        torreCristal(x, 110, 330, 56, 150, "rgba(165,216,255,0.75)"); torreCristal(x, 180, 330, 40, 100, "rgba(208,191,255,0.7)");
        torreCristal(x, 1110, 330, 60, 170, "rgba(165,216,255,0.75)"); torreCristal(x, 1190, 330, 44, 110, "rgba(153,233,242,0.7)"); torreCristal(x, 1040, 330, 36, 80, "rgba(208,191,255,0.7)");
        // terraza de hielo
        x.fillStyle = degradado(x, 0, 330, 0, H, [[0, "#d0ebff"], [1, "#74c0fc"]]); x.fillRect(0, 330, W, H - 330);
        x.strokeStyle = "rgba(255,255,255,0.4)"; x.lineWidth = 2; for (var i = -10; i <= 20; i++) { x.beginPath(); x.moveTo(640 + i * 90, 330); x.lineTo(640 + i * 220, H); x.stroke(); }
        // muñequitos de nieve y faroles a los lados
        [[60, 640], [1230, 600]].forEach(function (p) { x.fillStyle = "#fff"; x.beginPath(); x.arc(p[0], p[1], 26, 0, 6.3); x.arc(p[0], p[1] - 34, 18, 0, 6.3); x.fill(); x.fillStyle = "#212529"; x.beginPath(); x.arc(p[0] - 6, p[1] - 38, 3, 0, 6.3); x.arc(p[0] + 6, p[1] - 38, 3, 0, 6.3); x.fill(); x.fillStyle = "#fd7e14"; x.beginPath(); x.moveTo(p[0], p[1] - 33); x.lineTo(p[0] + 14, p[1] - 31); x.lineTo(p[0], p[1] - 29); x.fill(); });
        // la mesa de hockey: marco, vidrio y líneas
        sombraSuelo(x, 640, m.y1 + 6, 440, 24, 0.35);
        x.fillStyle = "#1864ab"; redondo(x, m.x0 - 18, m.y0 - 18, m.x1 - m.x0 + 36, m.y1 - m.y0 + 36, 28); x.fill();
        x.fillStyle = degradado(x, 0, m.y0, 0, m.y1, [[0, "rgba(227,250,252,0.95)"], [1, "rgba(165,216,255,0.95)"]]); redondo(x, m.x0, m.y0, m.x1 - m.x0, m.y1 - m.y0, 18); x.fill();
        x.strokeStyle = "rgba(28,126,214,0.35)"; x.lineWidth = 3; x.beginPath(); x.moveTo(m.x0, (m.y0 + m.y1) / 2); x.lineTo(m.x1, (m.y0 + m.y1) / 2); x.stroke();
        x.beginPath(); x.arc(640, (m.y0 + m.y1) / 2, 60, 0, 6.3); x.stroke();
        x.fillStyle = "rgba(255,255,255,0.5)"; x.beginPath(); x.moveTo(m.x0 + 30, m.y0 + 10); x.lineTo(m.x0 + 160, m.y0 + 10); x.lineTo(m.x0 + 60, m.y1 - 10); x.lineTo(m.x0 + 10, m.y1 - 10); x.closePath(); x.fill();
        // portería
        x.fillStyle = "#212529"; redondo(x, K.porteria.x - 90, m.y0 - 22, 180, 30, 10); x.fill();
        x.strokeStyle = "#fcc419"; x.lineWidth = 5; x.beginPath(); x.arc(K.porteria.x, m.y0, 100, 0, Math.PI); x.stroke();
        // pedestal del modelo detrás de la portería
        x.fillStyle = "#e7f5ff"; redondo(x, K.modelo.x - 70, K.modelo.y + 46, 140, 18, 8); x.fill(); x.strokeStyle = "#1c7ed6"; x.lineWidth = 3; x.stroke();
        marcoMonitor(x, K.monitor, 0);
        vineta(x, 0.3);
        return c;
    }

    // ------------------------------------------------------------------ la escena

    function Escena() { Phaser.Scene.call(this, { key: "textura-pulida" }); }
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

        this.lienzoTex("fondo-visto", fondoVisto());
        this.lienzoTex("fondo-grua", fondoGrua());
        this.lienzoTex("fondo-carrusel", fondoCarrusel());
        this.lienzoTex("fondo-hockey", fondoHockey());
        this.cameras.main.setBounds(0, 0, W, H);
        this.fondo = this.add.image(0, 0, "fondo-visto").setOrigin(0, 0).setDepth(0);
        this.gAmb = this.add.graphics().setDepth(1);
        this.amb = {};
        this.gBase = this.add.graphics().setDepth(4);
        this.gObj = this.add.graphics().setDepth(26);
        this.gFx = this.add.graphics().setDepth(45);
        this.gTop = this.add.graphics().setDepth(70);
        // destellos de cristal que flotan por el taller (el fondo vivo común)
        this.motas = [];
        for (var i = 0; i < 16; i++) this.motas.push({ im: this.img(i % 3 ? "chispa" : "rombo", Math.random() * W, 80 + Math.random() * 520, i % 3 ? 0.25 + Math.random() * 0.2 : 0.3 + Math.random() * 0.2).setDepth(3).setAlpha(0.35).setTint(CRISTAL[i % CRISTAL.length]).setBlendMode(Phaser.BlendModes.ADD), v: 5 + Math.random() * 10, f: Math.random() * 6 });
        this.luz = this.add.rectangle(W / 2, H / 2, W, H, 0xffffff).setDepth(44).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
        this.velo = this.add.rectangle(W / 2, H / 2, W, H, 0xffffff).setDepth(95).setAlpha(0);
        this.barra = this.img("brillo", -200, H / 2, 1).setDepth(96).setAlpha(0);
        this.barra.setDisplaySize(260, 900);
        this.mota = this.img("mota", -200, -200, 0.5).setDepth(50).setOrigin(0.5, 0.9).setVisible(false);

        this.input.on("pointerdown", function (p) { self.bajar(p.worldX, p.worldY, p.id, false); });
        this.input.on("pointermove", function (p) { self.mover(p.worldX, p.worldY, p.id); });
        this.input.on("pointerup", function (p) { self.subir(p.worldX, p.worldY, p.id); });
        this.input.on("pointerupoutside", function (p) { self.subir(p.worldX, p.worldY, p.id); });
        var soltarTodo = function () { if (self.puntero && !self.puntero.demo) self.subir(self.puntero.x, self.puntero.y, self.puntero.id); if (self.M) { self.M.dirTecla = 0; self.M.boton = 0; } };
        window.addEventListener("blur", soltarTodo);
        document.addEventListener("visibilitychange", function () { if (document.hidden) soltarTodo(); });
        // la grúa también se maneja con el teclado: ← → y la barra espaciadora (o ↓)
        window.addEventListener("keydown", function (ev) {
            if (self.mec !== "grua" || !self.entradaOn || self.pausado) return;
            var k = ev.key;
            if (k === "ArrowLeft" || k === "ArrowRight") { ev.preventDefault(); if (!self.ocupado) { self.M.dirTecla = k === "ArrowLeft" ? -1 : 1; self.tQuieto = 0; } }
            else if (k === " " || k === "ArrowDown") { ev.preventDefault(); if (!ev.repeat) self.bajarVentosa(false); }
        });
        window.addEventListener("keyup", function (ev) { if ((ev.key === "ArrowLeft" || ev.key === "ArrowRight") && self.M) self.M.dirTecla = 0; });

        if (espera) { var r = espera; espera = null; r(true); }
    };

    // ------------------------------------------------------------------ Prismita

    P.ponerMota = function (p, s) { this.mota.setPosition(p.x, p.y).setScale((s || 0.5) / kz("mota")).setVisible(true).setAngle(0); this.motaBase = { x: p.x, y: p.y, s: s || 0.5 }; };
    P.motaMira = function (x) { if (this.mota.visible) this.mota.setFlipX(x < this.mota.x); };
    P.motaSalta = function (n) {
        if (!this.mota.visible) return Promise.resolve();
        var y0 = this.motaBase.y;
        sonar("chispa");
        this.chispas(this.mota.x, y0 - 70, 6, "rombo", CRISTAL, { vel: 90, g: 60, vida: 1, s: 0.35 });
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
    /** Las partículas del material de un objeto: destellos (pulido), gotas y escarcha (frío), pelusas (blando),
     *  astillas (crujiente) o granos (áspero). */
    P.particulas = function (id, x, y, n, fuerza) {
        var g = gVis(id), k = fuerza || 1;
        if (g === "pulido") { this.chispas(x, y, Math.ceil(n / 2), "chispa", [0xffffff, 0xe7f5ff, 0xfff3bf], { vel: 110 * k, g: 0, vida: 0.5, s: 0.36, add: true }); this.chispas(x, y, Math.ceil(n / 3), "rombo", ARCOIRIS, { vel: 90 * k, g: 0, vida: 0.6, s: 0.3, add: true }); }
        else if (g === "frio") { this.chispas(x, y, Math.ceil(n * 0.6), "gota", [0xa5d8ff, 0xffffff], { vel: 80 * k, g: 360, vida: 0.8, s: 0.3, ang: Math.PI / 2, abre: 1.4 }); this.chispas(x, y, Math.ceil(n / 3), "copo", NIEVE, { vel: 70 * k, g: 20, vida: 0.9, s: 0.4, giro: 3 }); }
        else if (g === "blando") this.chispas(x, y, n, "pelusa", [0xffffff, 0xffdeeb, 0xfff3bf], { vel: 70 * k, g: -20, vida: 1, s: 0.4, giro: 2 });
        else if (g === "crujiente") this.chispas(x, y, n, "astilla", MIGAS, { vel: 170 * k, g: 360, vida: 0.7, s: 0.7 });
        else this.chispas(x, y, n, "grano", YUTE, { vel: 150 * k, g: 320, vida: 0.7, s: 0.9 });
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
        if (g === "pulido") {
            // firme: un saltito seco y un brillo que lo recorre
            this.barrerBrillo(x, y, 50);
            this.particulas(o.id, x + 20, y - 30, 5);
            return this.tw({ targets: c, y: y - 10, duration: 90, yoyo: true }).then(function () { c.y = y; return self; });
        }
        if (g === "frio") {
            // tirita y gotea: está mojado y se derrite
            if (!mudo) setTimeout(function () { sonar("gota"); }, 160);
            this.particulas(o.id, x, y + 20, 6);
            return this.tw({ targets: c, x: x + 3, duration: 40, yoyo: true, repeat: 5 }).then(function () { c.x = x; return self; });
        }
        if (g === "blando") {
            // se hunde y vuelve
            o.ola = 1.2;
            this.particulas(o.id, x, y - 20, 5);
            return sleep(420).then(function () { return self; });
        }
        if (g === "crujiente") {
            if (!mudo) setTimeout(function () { sonar("crunch"); }, 120);
            this.particulas(o.id, x, y, 7);
            return this.tw({ targets: c, angle: 6, duration: 50, yoyo: true, repeat: 3, ease: "Linear" }).then(function () { c.setAngle(0); return self; });
        }
        // rasposo
        this.particulas(o.id, x, y + 10, 10);
        return this.tw({ targets: c, angle: 4, duration: 45, yoyo: true, repeat: 4 }).then(function () { c.setAngle(0); return self; });
    };
    /** Animación de error del grupo del objeto elegido (quien llama lo devuelve a su sitio). */
    P.errorAnim = function (o) {
        var self = this, c = o.cont, x0 = c.x, y0 = c.y, g = gVis(o.id);
        if (g === "pulido") { sonar("tap"); return this.explorar(o, true); }
        if (g === "frio") {
            sonar("escarcha"); setTimeout(function () { sonar("gota"); }, 200); setTimeout(function () { sonar("gota"); }, 420);
            this.particulas(o.id, x0, y0 + 20, 12, 1.2);
            // se derrite un poco: baja y se achata, y vuelve
            return this.tw({ targets: c, scaleY: c.scaleY * 0.86, y: y0 + 8, duration: 360, yoyo: true, ease: "Sine.easeInOut" }).then(function () { c.y = y0; });
        }
        if (g === "blando") {
            sonar("squish");
            this.particulas(o.id, x0, y0, 10, 1.2);
            o.ola = 2;
            return sleep(600);
        }
        if (g === "crujiente") {
            sonar("crunch"); setTimeout(function () { sonar("crunch"); }, 160);
            this.particulas(o.id, x0, y0, 14, 1.3);
            return this.sacudir(c, 380, 6);
        }
        sonar("rasc");
        this.particulas(o.id, x0, y0 + 10, 12, 1.2);
        return this.sacudir(c, 420, 4);
    };
    /** Pista amable: el modelo brilla, sin señalar ninguna opción. */
    P.puff = function (o) { var c = o.cont; this.barrerBrillo(c.x, c.y, 60); this.particulas(o.id, c.x, c.y - 20, 6); sonar("tap"); };
    /** Insignia (prisma de cristal) que vuela al contador o a (tx, ty). */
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
    /** ¡Chime-glimmer!: destello de prisma reflectante en (x, y): un prisma de luz que abre un abanico de arcoíris,
     *  rombos de colores y un resplandor blanco. */
    P.prismaFlash = function (x, y) {
        var self = this, g = this.cosa(this.add.graphics().setDepth(57).setBlendMode(Phaser.BlendModes.ADD));
        sonar("chimeGlimmer");
        this.destello(0xe7f5ff, 0.32);
        this.chispas(x, y, 16, "rombo", ARCOIRIS, { vel: 280, g: 40, vida: 1.1, s: 0.5, add: true, giro: 4 });
        this.chispas(x, y, 10, "estrellita", [0xffffff, DORADO], { vel: 200, g: 60, vida: 0.9, s: 0.4, add: true });
        return this.anim(1300, function (t) {
            g.clear();
            var largo = 60 + 300 * Math.sin(Math.min(1, t * 1.6) * Math.PI / 2), a = t < 0.7 ? 0.6 : 0.6 * (1 - (t - 0.7) / 0.3);
            for (var i = 0; i < 6; i++) {
                var an = -0.55 + i * 0.22 + Math.sin(self.t * 2) * 0.04;
                g.fillStyle(ARCOIRIS[i], a);
                g.fillTriangle(x, y, x + Math.cos(an - 0.09) * largo, y + Math.sin(an - 0.09) * largo, x + Math.cos(an + 0.09) * largo, y + Math.sin(an + 0.09) * largo);
                g.fillTriangle(x, y, x - Math.cos(an - 0.09) * largo, y + Math.sin(an - 0.09) * largo, x - Math.cos(an + 0.09) * largo, y + Math.sin(an + 0.09) * largo);
            }
            var r = 26 + Math.sin(t * Math.PI) * 10;
            g.fillStyle(0xffffff, 0.7 * (1 - t)); g.fillTriangle(x, y - r, x + r * 0.9, y + r * 0.6, x - r * 0.9, y + r * 0.6);
        }, "Linear").then(function () { g.destroy(); });
    };
    /** La pareja se une: los dos se juntan en (x, y), el prisma lanza su destello de arcoíris y brillan juntos; luego la
     *  insignia. */
    P.unir = function (mod, o, x, y, demo, destino) {
        var self = this;
        this.M.verde = 1;
        sonar("deslizar");
        return Promise.all([
            this.tw({ targets: mod.cont, x: x - 50, y: y, duration: 600, ease: "Sine.easeInOut" }),
            this.tw({ targets: o.cont, x: x + 50, y: y, duration: 600, ease: "Sine.easeInOut" })
        ]).then(function () {
            sonar("luzVerde");
            self.onda(x, y, VERDE, 1.8);
            var rs = self.cosa(self.img("resplandor", x, y, 0.1).setDepth(55).setTint(0xe7f5ff).setAlpha(0.85).setBlendMode(Phaser.BlendModes.ADD));
            return Promise.all([
                self.prismaFlash(x, y - 10),
                self.tw({ targets: rs, scale: 1.6 / kz("resplandor"), duration: 520, ease: "Back.easeOut" }),
                // los dos brillan juntos: firmes, apenas flotan, y el brillo los recorre
                self.anim(1200, function (t) {
                    var k = Math.sin(t * Math.PI * 2) * 6;
                    mod.cont.y = y - k; o.cont.y = y - k;
                    if (Math.random() < 0.08) { self.barrerBrillo(x - 50, y, 40); self.barrerBrillo(x + 50, y, 40); }
                }, "Linear")
            ]).then(function () { return Promise.all([self.tw({ targets: [mod.cont, o.cont], scale: 0.02, alpha: 0, x: x, duration: 380 }), self.tw({ targets: rs, alpha: 0, duration: 500, delay: 200 })]); });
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

    // ------------------------------------------------------------------ monitor de reflejos (los cuatro niveles)

    /** Altura (−1..1) de la onda de un grupo en u (0..1) y tiempo t. */
    function ondaY(tipo, u, t) {
        switch (tipo) {
            case "pulida": { var c = frac(t * 0.35) * 1.4 - 0.2; return 0.02 * Math.sin(u * 30) + Math.exp(-Math.pow(u - c, 2) * 500) * 0.6; }
            case "goteo": { var d = frac(u * 4 - t * 0.5); return 0.12 * Math.sin(u * 9 + t) - (d < 0.3 ? Math.sin(d / 0.3 * Math.PI) * 0.75 : 0); }
            case "hundida": return 0.25 - Math.abs(Math.sin(u * Math.PI * 2.2 + t * 0.8)) * 0.65;
            case "quebrada": { var q = u * 10 + t * 0.5, m = Math.floor(q); return lerp(ruido(m) * 1.3, ruido(m + 1) * 1.3, frac(q)); }
            case "crestas": {
                var v = u * 13 + t * 0.6, n = Math.floor(v), f = frac(v), diente = f < 0.45 ? f / 0.45 : (1 - f) / 0.55;
                return (diente * 2 - 1) * (0.5 + 0.38 * Math.abs(Math.sin(n * 2.3)));
            }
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

    // ================================================================== NIVEL 1: El Escáner de Prisma (trazar un visto; el reto original)

    P.montarVisto = function () {
        this.M = { lamp: null, arco: -1, ondaM: null, ondaO: null, verde: 0, placaB: null, prismas: 0, trazo: null, trazoFin: null, fantasma: 0 };
        this.ponerMota(L.visto.mota, 0.46);
    };
    P.ponerVisto = function (r) {
        var self = this, E = L.visto, M = this.M;
        M.ondaO = null; M.verde = 0; M.placaB = null; M.trazo = null;
        var mod = this.crearObj(r.modelo, E.placaA.x, E.placaA.y, E.escalaPlaca); mod.modelo = true; M.modelo = mod;
        var lista = r.opciones.map(function (id, k) { var o = self.crearObj(id, E.bandeja[k], E.bandejaY, E.escala); o.bandeja = true; o.k = k; return o; });
        return this.entranObjs([mod]).then(function () { return self.escanearModelo(mod, S.i !== 0); }).then(function () { return self.entranObjs(lista); });
    };
    /** El arco baja sobre el modelo: barrido de luz, su onda en el monitor y su brillo. */
    P.escanearModelo = function (mod, corta) {
        var self = this, M = this.M, E = L.visto;
        sonar("escaneo");
        M.ondaM = ondaDe(mod.id);
        return this.anim(corta ? 700 : 1300, function (t) { M.arco = lerp(E.placaA.x - 80, E.placaA.x + 80, t); }, "Sine.easeInOut")
            .then(function () { M.arco = -1; self.puff(mod); });
    };
    /** ¿El trazo es un visto? Baja un poco, toca fondo y sube más alto hacia la derecha. */
    function esVisto(pts) {
        if (!pts || pts.length < 4) return false;
        var iL = 0, minX = 1e9, maxX = -1e9;
        pts.forEach(function (q, k) { if (q.y > pts[iL].y) iL = k; minX = Math.min(minX, q.x); maxX = Math.max(maxX, q.x); });
        var a = pts[0], b = pts[iL], c = pts[pts.length - 1];
        var baja = b.y - a.y, sube = b.y - c.y;
        return iL > 0 && iL < pts.length - 1 && baja >= 12 && sube >= 30 && sube >= baja * 0.8 && c.x - b.x >= 14 && b.x - a.x >= -20 && maxX - minX >= 36;
    }
    function centro(pts) { var sx = 0, sy = 0; pts.forEach(function (q) { sx += q.x; sy += q.y; }); return { x: sx / pts.length, y: sy / pts.length }; }
    GESTOS.visto = {
        bajar: function (x, y, p) { this.M.trazo = p.pts; this.M.fantasma = 0; },
        mover: function (x, y, p) {
            var u = p.pts[p.pts.length - 1];
            if (dist(x, y, u.x, u.y) > 4) { p.pts.push({ x: x, y: y }); if (p.mov > 14 && Math.random() < 0.3) sonar("trazo"); }
        },
        subir: function (x, y, p) {
            var M = this.M, filtro = function (k) { return k.bandeja; };
            M.trazo = null;
            if (p.mov < 14) { var t = this.objEn(x, y, 80, filtro); if (t) return this.explorar(t); return; }
            var cz = centro(p.pts), o = this.objEn(cz.x, cz.y, 120, filtro), ok = esVisto(p.pts);
            M.trazoFin = { pts: p.pts.slice(), t: 0.7, col: o && ok ? VERDE : 0xffffff };
            if (o && ok) { sonar("toque", 2); return this.jugadaVisto(o, p.demo); }
            // no fue un visto (o no cayó sobre un objeto): el visto guía aparece junto a Prismita, sin error
            if (!p.demo) { M.fantasma = 2.2; sonar("duda"); }
        }
    };
    P.aBandeja = function (o) {
        sonar("regreso");
        return this.tw({ targets: o.cont, x: o.x0, y: o.y0, scale: o.s, angle: 0, duration: 380, ease: "Back.easeOut" }).then(function () { o.cont.setDepth(30); o.bandeja = true; });
    };
    P.jugadaVisto = function (o, demo) {
        var self = this, M = this.M, E = L.visto, mod = M.modelo, x0 = o.cont.x, y0 = o.cont.y;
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
                var k = Math.min(3, S.parejas[S.a].length), fr = E.prismas[demo ? 0 : k];
                return self.unir(mod, o, 641, 300, demo, demo ? null : fr).then(function () { if (!demo) M.prismas = k + 1; });
            }, function () {
                return self.errorAnim(o).then(function () { return sleep(500); }).then(function () {
                    M.placaB = null;
                    o.cont.setScale(E.escalaPlaca);
                    return self.aBandeja(o);
                });
            });
        });
    };
    P.salidaVisto = function () {
        var self = this, M = this.M;
        M.ondaM = null; M.ondaO = null; M.verde = 0; M.trazo = null;
        sonar("deslizar");
        return Promise.all(this.objs.filter(function (o) { return o.vivo; }).map(function (o) { return self.tw({ targets: o.cont, y: o.cont.y + 50, alpha: 0, duration: 380 }); }));
    };
    /** Visto de luz (pts) en Graphics. */
    function pintaTrazo(f, pts, col, a) {
        if (!pts || pts.length < 2) return;
        f.lineStyle(16, col, 0.22 * a); f.strokePoints(pts, false);
        f.lineStyle(7, col, a); f.strokePoints(pts, false);
        f.lineStyle(2.5, 0xffffff, 0.9 * a); f.strokePoints(pts, false);
    }
    /** Visto modelo de (x, y), tamaño s, recorrido hasta p (0..1). */
    function vistoGuia(x, y, s, p) {
        var a = { x: x - 34 * s, y: y - 6 * s }, b = { x: x - 8 * s, y: y + 26 * s }, c = { x: x + 40 * s, y: y - 40 * s };
        var pts = [a];
        if (p < 0.35) pts.push({ x: lerp(a.x, b.x, p / 0.35), y: lerp(a.y, b.y, p / 0.35) });
        else { pts.push(b); pts.push({ x: lerp(b.x, c.x, (p - 0.35) / 0.65), y: lerp(b.y, c.y, (p - 0.35) / 0.65) }); }
        return pts;
    }
    P.dibujarVisto = function (dt) {
        var M = this.M, E = L.visto, b = this.gBase, g = this.gObj, f = this.gFx, top = this.gTop, t = this.t;
        b.clear(); g.clear(); f.clear(); top.clear();
        this.decor(dt);
        this.pintarMonitor(E.monitor);
        [E.placaA, E.placaB].forEach(function (pl, k) {
            b.fillStyle(0x000000, 0.14); b.fillEllipse(pl.x, pl.y + 78, 170, 30);
            b.fillStyle(0xe7f5ff, 0.92); b.fillEllipse(pl.x, pl.y + 64, 164, 40);
            b.lineStyle(4, k && M.placaB ? DORADO : 0x1c7ed6, 1); b.strokeEllipse(pl.x, pl.y + 64, 164, 40);
            b.fillStyle(0xffffff, 0.6); b.fillEllipse(pl.x - 30, pl.y + 58, 60, 10);
        });
        if (!M.placaB && !this.ocupado) {
            var pB = E.placaB, lat = 1 + Math.sin(t * 4) * 0.08;
            f.lineStyle(4, 0x4dabf7, 0.6); f.strokeCircle(pB.x, pB.y, 58 * lat);
            if (!this.q) this.q = this.cosa(this.texto(pB.x, pB.y, "?", 54, "#e7f5ff", "#1864ab").setDepth(28));
            this.q.setVisible(true).setScale(lat);
        } else if (this.q) this.q.setVisible(false);
        var ax0 = E.arco.x0, ax1 = E.arco.x1, ay = E.arco.y;
        g.fillStyle(0x495057, 1); g.fillRoundedRect(ax0 - 20, ay - 22, ax1 - ax0 + 40, 26, 12);
        g.fillStyle(0x868e96, 1); g.fillRoundedRect(ax0 - 14, ay - 18, ax1 - ax0 + 28, 8, 4);
        if (M.arco > 0) {
            // barrido del escáner: un haz de luz blanca que se abre en arcoíris abajo
            f.fillStyle(0xa5d8ff, 0.22); f.fillTriangle(M.arco - 10, ay, M.arco - 70, ay + 190, M.arco + 70, ay + 190); f.fillTriangle(M.arco - 10, ay, M.arco + 10, ay, M.arco + 70, ay + 190);
            ARCOIRIS.forEach(function (c, k) { f.lineStyle(4, c, 0.85); f.lineBetween(M.arco - 70 + k * 24, ay + 190, M.arco - 58 + k * 24, ay + 190); });
            f.fillStyle(0xffffff, 1); f.fillCircle(M.arco, ay, 8);
        }
        pintaLampara(g, f, E.lampara.x, E.lampara.y - 10, M, t);
        // prismas de la repisa: se encienden uno por acierto
        E.prismas.forEach(function (pr, k) {
            var lleno = k < (M.prismas || 0);
            g.fillStyle(lleno ? 0xe3fafc : 0x495057, lleno ? 0.95 : 0.5); g.fillTriangle(pr.x, pr.y - 34, pr.x + 30, pr.y + 22, pr.x - 30, pr.y + 22);
            g.lineStyle(3, lleno ? 0x1098ad : 0x868e96, 1); g.strokeTriangle(pr.x, pr.y - 34, pr.x + 30, pr.y + 22, pr.x - 30, pr.y + 22);
            if (lleno) { ARCOIRIS.forEach(function (c, i) { f.fillStyle(c, 0.4); f.fillRect(pr.x + 14 + i * 3, pr.y - 4 + i * 4, 18, 3); }); f.fillStyle(VERDE, 0.12 + 0.06 * Math.sin(t * 3 + k)); f.fillCircle(pr.x, pr.y, 46); }
        });
        // el trazo del dedo y el visto que se desvanece
        if (M.trazo) pintaTrazo(top, M.trazo, 0x74c0fc, 1);
        if (M.trazoFin) { M.trazoFin.t -= dt; if (M.trazoFin.t <= 0) M.trazoFin = null; else pintaTrazo(top, M.trazoFin.pts, M.trazoFin.col, Math.min(1, M.trazoFin.t / 0.5)); }
        // visto guía junto a Prismita (ayuda): se dibuja solo, sin señalar ninguna opción
        if (M.fantasma > 0) { M.fantasma -= dt; var ph = frac(t * 0.8); pintaTrazo(top, vistoGuia(E.fantasma.x, E.fantasma.y, 1.3, Math.min(1, ph * 1.4)), 0xffe066, Math.min(1, M.fantasma)); }
        // sobre el objeto señalado, un visto pequeñito que se dibuja: el gesto es trazar un visto
        var hv = this.hover;
        if (hv && hv.vivo && hv.bandeja && !this.ocupado && !this.puntero) {
            f.lineStyle(5, 0xffffff, 0.8); f.strokeCircle(hv.cont.x, hv.cont.y, 66);
            pintaTrazo(top, vistoGuia(hv.cont.x + 58, hv.cont.y - 76, 0.5, Math.min(1, frac(t * 1.2) * 1.5)), 0xffffff, 0.9);
        }
    };

    // ================================================================== NIVEL 2: La Grúa de Cristal (botones ◀ ▶ ⬇)

    function cuerdaPara(yObj) { var Z = L.grua; return yObj - 56 - Z.riel.y - 30; }
    P.montarGrua = function () {
        this.M = { lamp: null, ondaM: null, ondaO: null, verde: 0, carro: L.grua.home, cuerda: 50, boton: 0, botonP: null, dirTecla: 0, lleva: null, rayo: 0, ayudaBtn: 0, prende: 0 };
        this.ponerMota(L.grua.mota, 0.36);
    };
    P.ponerGrua = function (r) {
        var self = this, Z = L.grua, M = this.M;
        M.ondaO = null; M.verde = 0; M.lleva = null; M.cuerda = 50; M.boton = 0; M.dirTecla = 0;
        var mod = this.crearObj(r.modelo, Z.modelo.x, Z.modelo.y, 0.38); mod.modelo = true; M.modelo = mod;
        M.ondaM = ondaDe(r.modelo);
        var lista = r.opciones.map(function (id, k) { var o = self.crearObj(id, Z.pedestales[k], Z.objY, Z.escala); o.pedestal = true; o.k = k; return o; });
        return this.entranObjs([mod]).then(function () { self.puff(mod); M.rayo = 1; return sleep(S.i === 0 ? 600 : 200); }).then(function () { return self.entranObjs(lista); });
    };
    GESTOS.grua = {
        bajar: function (x, y, p) {
            var B = L.grua.botones, M = this.M;
            if (!p.demo && p.id !== 91) M.meta = null;
            if (dist(x, y, B.izq.x, B.izq.y) < 58) { p.boton = -1; M.boton = -1; M.botonP = "izq"; sonar("agarrar"); return; }
            if (dist(x, y, B.der.x, B.der.y) < 58) { p.boton = 1; M.boton = 1; M.botonP = "der"; sonar("agarrar"); return; }
            if (dist(x, y, B.bajar.x, B.bajar.y) < 58) { M.botonP = "bajar"; p.bajo = true; this.bajarVentosa(p.demo); return; }
            p.toca = this.objEn(x, y, 70, function (k) { return k.pedestal; });
        },
        mover: function (x, y, p) {
            var B = L.grua.botones, M = this.M;
            if (p.boton && dist(x, y, p.boton < 0 ? B.izq.x : B.der.x, p.boton < 0 ? B.izq.y : B.der.y) > 90) { M.boton = 0; p.boton = 0; M.botonP = null; }
        },
        subir: function (x, y, p) {
            var M = this.M;
            M.boton = 0; M.botonP = null;
            if (p.toca && p.mov < 14) return this.explorar(p.toca);
        }
    };
    /** Baja la ventosa: si el carro está sobre un objeto, lo agarra y lo lleva a la caja de luz; si no, sube vacía. */
    P.bajarVentosa = function (demo) {
        var self = this, M = this.M, Z = L.grua;
        if (this.mec !== "grua" || this.ocupado || M.lleva) return Promise.resolve();
        var o = this.objs.filter(function (k) { return k.vivo && k.pedestal && !k.hecho && Math.abs(k.x0 - M.carro) < 46; })[0];
        this.ocupado = true; M.boton = 0; M.dirTecla = 0; M.meta = null;
        sonar("servo");
        var c0 = M.cuerda, fondo = cuerdaPara(Z.objY);
        if (!o) {
            return this.anim(520, function (t) { M.cuerda = lerp(c0, fondo, t); }, "Sine.easeIn")
                .then(function () { sonar("regreso"); return self.anim(480, function (t) { M.cuerda = lerp(fondo, 50, t); }, "Sine.easeOut"); })
                .then(function () { self.ocupado = false; });
        }
        M.carro = o.x0;
        return this.anim(520, function (t) { M.cuerda = lerp(c0, fondo, t); }, "Sine.easeIn").then(function () {
            sonar("ventosa");
            M.lleva = o; o.pedestal = false; o.cont.setDepth(40);
            return self.anim(460, function (t) { M.cuerda = lerp(fondo, 60, t); }, "Sine.easeOut");
        }).then(function () {
            var x0 = M.carro;
            return self.anim(Math.abs(Z.dejar.x - x0) / 0.5, function (t) { M.carro = lerp(x0, Z.dejar.x, t); if (Math.random() < 0.2) sonar("grua"); }, "Sine.easeInOut");
        }).then(function () {
            return self.anim(460, function (t) { M.cuerda = lerp(60, cuerdaPara(Z.dejar.y), t); }, "Sine.easeIn");
        }).then(function () {
            sonar("soltar");
            M.lleva = null;
            self.anim(380, function (t) { M.cuerda = lerp(cuerdaPara(Z.dejar.y), 50, t); });
            return self.enCajaDeLuz(o, demo);
        });
    };
    /** En la caja de luz: el rayo atraviesa el modelo y el objeto; el monitor compara las ondas. */
    P.enCajaDeLuz = function (o, demo) {
        var self = this, M = this.M, Z = L.grua, mod = M.modelo;
        M.rayo = 1.6;
        return Promise.all([this.analizar(o, 1100), this.explorar(o)]).then(function () {
            return self.cerrarJugada(o, demo, function () {
                var k = Math.min(3, S.parejas[S.a].length);
                return self.unir(mod, o, 1116, 420, demo).then(function () { if (!demo) M.prende = k + 1; return self.carroACasa(); });
            }, function () {
                return self.errorAnim(o).then(function () { return sleep(300); }).then(function () {
                    // vuelve volando a su pedestal
                    sonar("regreso");
                    var x0 = o.cont.x, y0 = o.cont.y;
                    return self.anim(700, function (t) { o.cont.x = lerp(x0, o.x0, t); o.cont.y = lerp(y0, o.y0, t) - Math.sin(t * Math.PI) * 140; }, "Sine.easeInOut");
                }).then(function () { o.cont.setPosition(o.x0, o.y0).setDepth(30).setAngle(0); o.pedestal = true; return self.carroACasa(o.x0); });
            });
        });
        void Z;
    };
    P.carroACasa = function (x) {
        var M = this.M, x0 = M.carro, x1 = x == null ? L.grua.home : x;
        return this.anim(Math.max(200, Math.abs(x1 - x0) / 0.7), function (t) { M.carro = lerp(x0, x1, t); }, "Sine.easeInOut");
    };
    P.salidaGrua = function () {
        var self = this, M = this.M;
        M.ondaM = null; M.ondaO = null; M.verde = 0; M.lleva = null;
        sonar("deslizar");
        return Promise.all(this.objs.filter(function (o) { return o.vivo; }).map(function (o) { o.pedestal = false; return self.tw({ targets: o.cont, y: o.cont.y + 60, alpha: 0, duration: 420 }); }));
    };
    /** Botón redondo del tablero (dir −1, 1 o 0 = bajar). */
    function botonGrua(g, f, b, dir, activo, brilla, t) {
        var hund = activo ? 4 : 0;
        g.fillStyle(0x212529, 1); g.fillCircle(b.x, b.y + 6, 50);
        g.fillStyle(dir ? 0x1c7ed6 : 0xe8590c, 1); g.fillCircle(b.x, b.y + hund, 48);
        g.fillStyle(0xffffff, 0.25); g.fillCircle(b.x - 14, b.y - 14 + hund, 16);
        g.fillStyle(0xffffff, 1);
        if (dir < 0) g.fillTriangle(b.x - 22, b.y + hund, b.x + 14, b.y - 22 + hund, b.x + 14, b.y + 22 + hund);
        else if (dir > 0) g.fillTriangle(b.x + 22, b.y + hund, b.x - 14, b.y - 22 + hund, b.x - 14, b.y + 22 + hund);
        else { g.fillRect(b.x - 7, b.y - 24 + hund, 14, 22); g.fillTriangle(b.x - 20, b.y + hund, b.x + 20, b.y + hund, b.x, b.y + 22 + hund); }
        if (brilla > 0) { f.lineStyle(6, 0xffe066, Math.min(1, brilla) * (0.5 + 0.5 * Math.sin(t * 10))); f.strokeCircle(b.x, b.y, 60); }
    }
    P.dibujarGrua = function (dt) {
        var M = this.M, Z = L.grua, b = this.gBase, g = this.gObj, f = this.gFx, top = this.gTop, t = this.t, self = this;
        b.clear(); g.clear(); f.clear(); top.clear();
        this.decor(dt);
        this.pintarMonitor(Z.monitor);
        // el carro avanza mientras se mantiene una flecha; al soltar, se acomoda sobre el pedestal más cercano
        var dir = M.boton || M.dirTecla || 0;
        if (!this.ocupado) {
            if (dir) {
                M.carro = clamp(M.carro + dir * Z.vel * dt, Z.pedestales[0] - 20, Z.pedestales[4] + 20);
                // la demo y las pruebas paran justo sobre su objeto (`M.meta`); el niño acomoda soltando la flecha
                if (M.meta != null && (M.carro - M.meta) * dir >= 0) M.carro = M.meta;
                if (Math.random() < 0.25) sonar("grua"); this.tQuieto = 0;
            }
            else { var cerca = Z.pedestales.reduce(function (a, px) { return Math.abs(px - M.carro) < Math.abs(a - M.carro) ? px : a; }, Z.pedestales[0]); if (Math.abs(cerca - M.carro) < 60) M.carro += (cerca - M.carro) * Math.min(1, dt * 8); }
        }
        // la caja de luz: el rayo atraviesa al modelo y al objeto que llega
        M.rayo = Math.max(0, (M.rayo || 0) - dt * 0.5);
        var lc = M.lamp && M.lamp.t > 0 ? M.lamp.col : 0xfff3bf;
        b.fillStyle(lc, 0.18 + 0.12 * Math.min(1, M.rayo) + 0.04 * Math.sin(t * 3)); b.fillRect(1000, Z.objY - 110, 232, 150);
        if (M.rayo > 0) { b.lineStyle(6, 0xffffff, 0.7 * Math.min(1, M.rayo)); b.lineBetween(1000, Z.objY - 30, 1232, Z.objY - 30); }
        // marcas de aciertos en la caja de luz
        for (var k = 0; k < 4; k++) { g.fillStyle(k < (M.prende || 0) ? VERDE : 0x868e96, 1); g.fillCircle(1050 + k * 44, Z.objY + 82, 8); }
        pintaLampara(g, f, Z.lampara.x, Z.lampara.y, M, t);
        // carro, cable y ventosa
        var cx = M.carro, ry = Z.riel.y, cupY = ry + 30 + M.cuerda;
        g.fillStyle(0xfcc419, 1); g.fillRoundedRect(cx - 44, ry - 26, 88, 40, 10);
        g.fillStyle(0xe67700, 1); g.fillRect(cx - 44, ry + 4, 88, 8);
        g.fillStyle(0x212529, 1); g.fillCircle(cx - 26, ry - 14, 9); g.fillCircle(cx + 26, ry - 14, 9);
        g.fillStyle(0xffffff, 0.4); g.fillRect(cx - 36, ry - 22, 50, 5);
        g.lineStyle(4, 0x343a40, 1); g.lineBetween(cx, ry + 12, cx, cupY - 10);
        g.fillStyle(0x339af0, 1); g.fillRoundedRect(cx - 12, cupY - 16, 24, 14, 4);
        g.fillStyle(0xa5d8ff, 0.9); g.fillEllipse(cx, cupY + 4, 64, 22); g.lineStyle(3, 0x1864ab, 1); g.strokeEllipse(cx, cupY + 4, 64, 22);
        if (M.lleva && M.lleva.vivo) { M.lleva.cont.x = cx; M.lleva.cont.y = cupY + 56; }
        // guía punteada bajo la ventosa: dónde caerá
        if (!this.ocupado) {
            var sobre = this.objs.filter(function (q) { return q.vivo && q.pedestal && Math.abs(q.x0 - cx) < 46; })[0];
            for (var yy = cupY + 20; yy < Z.objY - 40; yy += 18) { b.fillStyle(sobre ? 0xffe066 : 0xffffff, sobre ? 0.8 : 0.35); b.fillCircle(cx, yy, 3); }
            if (sobre) { f.lineStyle(5, 0xffe066, 0.7 + 0.3 * Math.sin(t * 6)); f.strokeCircle(sobre.cont.x, sobre.cont.y, 62); }
        }
        // los tres botones del tablero
        M.ayudaBtn = Math.max(0, (M.ayudaBtn || 0) - dt);
        var B = Z.botones;
        botonGrua(top, f, B.izq, -1, M.botonP === "izq" || M.dirTecla < 0, M.ayudaBtn, t);
        botonGrua(top, f, B.der, 1, M.botonP === "der" || M.dirTecla > 0, M.ayudaBtn, t);
        botonGrua(top, f, B.bajar, 0, M.botonP === "bajar", M.ayudaBtn, t + 0.5);
        var hv = this.hover;
        if (hv && hv.vivo && hv.pedestal && !this.ocupado && !this.puntero) { f.lineStyle(5, 0xffffff, 0.8); f.strokeCircle(hv.cont.x, hv.cont.y, 60); }
        void self;
    };

    // ================================================================== NIVEL 3: El Carrusel de Vitrinas (girar y tocar la campana)

    var SENS = function () { return 1 / (L.carrusel.rx * 0.55); };
    P.montarCarrusel = function () {
        this.M = { lamp: null, ondaM: null, ondaO: null, verde: 0, rot: 0, vel: 0, arrastre: false, campana: 0, frente: -1, ayudaCamp: 0 };
        this.ponerMota(L.carrusel.mota, 0.38);
    };
    /** Ángulo de la vitrina k (el frente es π/2). */
    function angVitrina(M, k) { return M.rot + Math.PI / 2 + k * PASO; }
    function posVitrina(M, k) {
        var K = L.carrusel, a = angVitrina(M, k), s = Math.sin(a);
        return { x: K.c.x + Math.cos(a) * K.rx, y: K.c.y + s * K.ry, s: s, a: a };
    }
    /** Índice de la vitrina más cerca del frente y su distancia angular. */
    P.vitrinaFrente = function () {
        var M = this.M, mejor = -1, d0 = 9;
        for (var k = 0; k < 5; k++) { var d = Math.abs(angNorm(angVitrina(M, k) - Math.PI / 2)); if (d < d0) { d0 = d; mejor = k; } }
        return { k: mejor, d: d0 };
    };
    P.ponerCarrusel = function (r) {
        var self = this, K = L.carrusel, M = this.M;
        M.ondaO = null; M.verde = 0; M.vel = 0; M.campana = 0;
        var mod = this.crearObj(r.modelo, K.modelo.x, K.modelo.y, 0.42); mod.modelo = true; M.modelo = mod;
        M.ondaM = ondaDe(r.modelo);
        var lista = r.opciones.map(function (id, k) { var p = posVitrina(M, k), o = self.crearObj(id, p.x, p.y - K.alto, K.escala); o.vitrina = true; o.k = k; return o; });
        return this.entranObjs([mod]).then(function () { self.puff(mod); return sleep(S.i === 0 ? 500 : 200); })
            .then(function () { lista.forEach(function (o) { o.entrando = true; }); return self.entranObjs(lista); })
            .then(function () { lista.forEach(function (o) { o.entrando = false; }); M.vel = 2.4; sonar("carrusel"); });
    };
    GESTOS.carrusel = {
        bajar: function (x, y, p) {
            var K = L.carrusel, M = this.M, cy = K.campana.y + M.campana * 200;
            if (Math.abs(x - K.campana.x) < 70 && y > cy - 80 && y < cy + 60) { p.campana = true; return; }
            if (Math.abs(x - K.c.x) < K.rx + 90 && y > K.c.y - K.ry - 140 && y < K.c.y + K.ry + 60) {
                p.gira = true; p.rot0 = M.rot; M.arrastre = true; M.vel = 0; p.tAnt = Date.now();
                p.toca = this.objEn(x, y, 70, function (k) { return k.vitrina; });
            }
        },
        mover: function (x, y, p) {
            var M = this.M;
            if (!p.gira || this.ocupado) return;
            var ahora = Date.now(), dtm = Math.max(12, ahora - (p.tAnt || ahora));
            var antes = M.rot;
            M.rot = p.rot0 - (x - p.x0) * SENS();
            M.vel = (M.rot - antes) / (dtm / 1000);
            p.tAnt = ahora;
            this.tQuieto = 0;
        },
        subir: function (x, y, p) {
            var M = this.M;
            if (p.campana) { if (p.mov < 24) return this.tocarCampana(p.demo); return; }
            if (!p.gira) return;
            M.arrastre = false;
            if (Date.now() - (p.tAnt || 0) > 90) M.vel = 0;
            M.vel = clamp(M.vel, -9, 9);
            if (p.toca && p.mov < 14) { M.vel = 0; return this.explorar(p.toca); }
        }
    };
    /** La campana de cristal baja sobre la vitrina del frente y la compara con el modelo. */
    P.tocarCampana = function (demo) {
        var self = this, M = this.M, K = L.carrusel;
        if (this.ocupado) return Promise.resolve();
        var fr = this.vitrinaFrente(), o = this.objs.filter(function (q) { return q.vivo && q.vitrina && !q.hecho && q.k === fr.k; })[0];
        sonar("campana");
        if (!o || Math.abs(M.vel) > 1.2) { M.ayudaCamp = 0.6; return this.tw({ targets: M, campana: 0.12, duration: 140, yoyo: true }); }
        this.ocupado = true; M.vel = 0;
        // encaja la vitrina justo al frente
        var r0 = M.rot, r1 = M.rot - angNorm(angVitrina(M, fr.k) - Math.PI / 2);
        return this.anim(220, function (t) { M.rot = lerp(r0, r1, t); }).then(function () {
            return self.anim(520, function (t) { M.campana = t; }, "Bounce.easeOut");
        }).then(function () {
            o.vitrina = false;
            return Promise.all([self.analizar(o, 1000), self.explorar(o)]);
        }).then(function () {
            return self.cerrarJugada(o, demo, function () {
                self.anim(400, function (t) { M.campana = 1 - t; });
                return self.unir(M.modelo, o, K.comparar.x, K.comparar.y, demo);
            }, function () {
                return self.errorAnim(o).then(function () { return self.anim(420, function (t) { M.campana = 1 - t; }); }).then(function () { o.vitrina = true; });
            });
        });
    };
    P.salidaCarrusel = function () {
        var self = this, M = this.M;
        M.ondaM = null; M.ondaO = null; M.verde = 0; M.vel = 0;
        sonar("deslizar");
        return Promise.all(this.objs.filter(function (o) { return o.vivo; }).map(function (o) { o.vitrina = false; o.entrando = true; return self.tw({ targets: o.cont, y: o.cont.y + 60, alpha: 0, duration: 420 }); }));
    };
    P.dibujarCarrusel = function (dt) {
        var M = this.M, K = L.carrusel, b = this.gBase, g = this.gObj, f = this.gFx, top = this.gTop, t = this.t, self = this;
        b.clear(); g.clear(); f.clear(); top.clear();
        this.decor(dt);
        this.pintarMonitor(K.monitor);
        // inercia, freno y encaje con una vitrina al frente
        if (!M.arrastre && !this.ocupado) {
            M.rot += M.vel * dt;
            M.vel *= Math.exp(-dt * 2.6);
            if (Math.abs(M.vel) < 0.7) { M.vel = 0; var fr0 = this.vitrinaFrente(); M.rot -= angNorm(angVitrina(M, fr0.k) - Math.PI / 2) * Math.min(1, dt * 7); }
        }
        var fr = this.vitrinaFrente();
        if (fr.k !== M.frente) { if (M.frente >= 0) sonar("carrusel"); M.frente = fr.k; }
        // plataforma giratoria: dos discos con borde dorado y rayos que giran
        b.fillStyle(0x495057, 1); b.fillEllipse(K.c.x, K.c.y + 24, (K.rx + 40) * 2, (K.ry + 24) * 2);
        b.fillStyle(0xf8f9fa, 1); b.fillEllipse(K.c.x, K.c.y + 10, (K.rx + 40) * 2, (K.ry + 24) * 2);
        b.lineStyle(5, DORADO, 1); b.strokeEllipse(K.c.x, K.c.y + 10, (K.rx + 40) * 2, (K.ry + 24) * 2);
        for (var r = 0; r < 10; r++) { var an = M.rot + r * Math.PI / 5; b.lineStyle(2, 0xc2255c, 0.35); b.lineBetween(K.c.x, K.c.y + 10, K.c.x + Math.cos(an) * (K.rx + 30), K.c.y + 10 + Math.sin(an) * (K.ry + 18)); }
        b.fillStyle(0xc2255c, 1); b.fillEllipse(K.c.x, K.c.y + 10, 70, 20);
        // vitrinas (pedestal con cúpula de vidrio): las de atrás más chicas y oscuras
        this.objs.forEach(function (o) {
            if (!o.vivo || o.modelo || o.k == null || o.entrando) return;
            var p = posVitrina(M, o.k), prof = (p.s + 1) / 2, sc = 0.72 + 0.28 * prof;
            if (o.vitrina) { o.cont.x = p.x; o.cont.y = p.y - K.alto * sc; o.cont.setScale(K.escala * sc); o.s = K.escala * sc; }
            o.cont.setDepth(20 + prof * 12);
            o.cont.setAlpha(o.hecho ? o.cont.alpha : 0.6 + 0.4 * prof);
            var gg = prof > 0.5 ? g : b;
            gg.fillStyle(0xadb5bd, 1); gg.fillRoundedRect(p.x - 46 * sc, p.y - 6 * sc, 92 * sc, 26 * sc, 6);
            gg.fillStyle(0xe9ecef, 1); gg.fillEllipse(p.x, p.y - 6 * sc, 96 * sc, 22 * sc);
        });
        // la campana de cristal cuelga de su cadena sobre el frente
        var cy = K.campana.y + M.campana * 200, cxx = K.campana.x;
        g.lineStyle(3, 0x868e96, 1); g.lineBetween(cxx, 26, cxx, cy - 60);
        top.fillStyle(0xe3fafc, 0.35); top.fillRoundedRect(cxx - 64, cy - 60, 128, 120, { tl: 60, tr: 60, bl: 6, br: 6 });
        top.lineStyle(4, 0x99e9f2, 1); top.strokeRoundedRect(cxx - 64, cy - 60, 128, 120, { tl: 60, tr: 60, bl: 6, br: 6 });
        top.fillStyle(0xffffff, 0.6); top.fillRect(cxx - 44, cy - 40, 8, 70);
        top.fillStyle(DORADO, 1); top.fillCircle(cxx, cy - 64, 10);
        M.ayudaCamp = Math.max(0, (M.ayudaCamp || 0) - dt);
        if (!this.ocupado && this.entradaOn && Math.abs(M.vel) < 0.5) { top.lineStyle(5, 0xffe066, (0.4 + 0.4 * Math.sin(t * 5)) * (M.ayudaCamp > 0 ? 1.6 : 1)); top.strokeCircle(cxx, cy, 80 + Math.sin(t * 5) * 4); }
        // foco que marca la vitrina del frente
        var pf = posVitrina(M, fr.k);
        f.fillStyle(0xfff3bf, 0.12 + 0.05 * Math.sin(t * 3)); f.fillTriangle(cxx, cy + 50, pf.x - 70, pf.y + 10, pf.x + 70, pf.y + 10);
        pintaLampara(g, f, K.lampara.x, K.lampara.y, M, t);
        // flechas que invitan a girar
        if (!this.ocupado && !M.arrastre && Math.abs(M.vel) < 0.3 && this.entradaOn) {
            var ax = Math.sin(t * 3) * 8;
            [-1, 1].forEach(function (s) { var x0 = K.c.x + s * (K.rx + 70) + s * ax, y0 = K.c.y + 30; top.fillStyle(0xffffff, 0.8); top.fillTriangle(x0 + s * 18, y0, x0 - s * 8, y0 - 16, x0 - s * 8, y0 + 16); });
        }
        var hv = this.hover;
        if (hv && hv.vivo && hv.vitrina && !this.ocupado && !this.puntero) { f.lineStyle(5, 0xffffff, 0.8); f.strokeCircle(hv.cont.x, hv.cont.y, 56); }
    };

    // ================================================================== NIVEL 4: El Hockey de Cristal (golpear con el mazo)

    var GOLPE_V = 380;
    P.montarHockey = function () {
        var K = L.hockey;
        this.M = { lamp: null, ondaM: null, ondaO: null, verde: 0, mazo: { x: K.mazo.x, y: K.mazo.y }, lleva: false, vel: 0, estela: [], ayudaMazo: 0, red: 0 };
        this.ponerMota(K.mota, 0.36);
    };
    P.ponerHockey = function (r) {
        var self = this, K = L.hockey, M = this.M;
        M.ondaO = null; M.verde = 0; M.lleva = false; M.mazo = { x: K.mazo.x, y: K.mazo.y };
        var mod = this.crearObj(r.modelo, K.modelo.x, K.modelo.y, 0.34); mod.modelo = true; M.modelo = mod;
        M.ondaM = ondaDe(r.modelo);
        var lista = r.opciones.map(function (id, k) { var o = self.crearObj(id, K.discos[k], K.discoY, K.escala); o.disco = true; o.k = k; return o; });
        return this.entranObjs([mod]).then(function () { self.puff(mod); return sleep(S.i === 0 ? 500 : 200); }).then(function () { return self.entranObjs(lista); });
    };
    GESTOS.hockey = {
        bajar: function (x, y, p) {
            var M = this.M;
            if (dist(x, y, M.mazo.x, M.mazo.y) < 72) { p.mazo = true; p.ox = M.mazo.x - x; p.oy = M.mazo.y - y; M.lleva = true; p.tAnt = Date.now(); sonar("agarrar"); return; }
            p.toca = this.objEn(x, y, 70, function (k) { return k.disco; });
        },
        mover: function (x, y, p) {
            var M = this.M, m = L.hockey.mesa;
            if (!p.mazo || p.hecho) return;
            var ahora = Date.now(), dtm = Math.max(12, ahora - (p.tAnt || ahora));
            var nx = clamp(x + p.ox, m.x0 + 40, m.x1 - 40), ny = clamp(y + p.oy, m.y0 + 40, m.y1 - 30);
            var v = dist(nx, ny, M.mazo.x, M.mazo.y) / (dtm / 1000);
            M.vel = v; M.mazo.x = nx; M.mazo.y = ny; p.tAnt = ahora;
            M.estela.push({ x: nx, y: ny, t: 0 });
            this.tQuieto = 0;
            var o = this.objEn(nx, ny, 92, function (k) { return k.disco; });
            if (!o) return;
            if (v >= GOLPE_V) { p.hecho = true; M.lleva = false; this.golpear(o, p.demo); }
            else if (!o.empujon) { o.empujon = true; sonar("toc"); this.tw({ targets: o.cont, y: o.y0 - 6, duration: 80, yoyo: true }).then(function () { o.empujon = false; }); }
        },
        subir: function (x, y, p) {
            var M = this.M;
            if (p.mazo) { if (!p.hecho) { M.lleva = false; return this.mazoACasa(); } return; }
            if (p.toca && p.mov < 14) return this.explorar(p.toca);
        }
    };
    P.mazoACasa = function () {
        var M = this.M, K = L.hockey, x0 = M.mazo.x, y0 = M.mazo.y;
        sonar("regreso");
        return this.anim(380, function (t) { M.mazo.x = lerp(x0, K.mazo.x, t); M.mazo.y = lerp(y0, K.mazo.y, t); }, "Sine.easeOut");
    };
    /** El mazo choca el disco: se desliza por el cristal hasta la portería y allí se compara con el modelo. */
    P.golpear = function (o, demo) {
        var self = this, M = this.M, K = L.hockey, mod = M.modelo, c = o.cont, x0 = c.x, y0 = c.y;
        this.ocupado = true; o.disco = false;
        sonar("golpe"); sonar("deslizaDisco");
        this.chispas(x0, y0 + 20, 8, "chispa", [0xffffff, 0xa5d8ff], { vel: 160, g: 0, vida: 0.4, s: 0.3, add: true });
        this.mazoACasa();
        o.cont.setDepth(40);
        var cx = (x0 + K.porteria.x) / 2 + (x0 < K.porteria.x ? -60 : 60);
        return this.anim(760, function (t) {
            var u = 1 - Math.pow(1 - t, 2);
            c.x = (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * cx + u * u * K.porteria.x;
            c.y = (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * ((y0 + K.porteria.y) / 2) + u * u * K.porteria.y;
            c.angle = t * 360;
            M.estela.push({ x: c.x, y: c.y + 20, t: 0, disco: true });
        }, "Linear").then(function () {
            c.setAngle(0); M.red = 1;
            sonar("ting");
            return Promise.all([self.analizar(o, 1000), self.explorar(o)]);
        }).then(function () {
            return self.cerrarJugada(o, demo, function () {
                return self.unir(mod, o, K.modelo.x, K.modelo.y + 40, demo);
            }, function () {
                return self.errorAnim(o).then(function () { return sleep(300); }).then(function () {
                    sonar("deslizaDisco");
                    var x1 = c.x, y1 = c.y;
                    return self.anim(650, function (t) { c.x = lerp(x1, o.x0, t); c.y = lerp(y1, o.y0, t); c.angle = -t * 360; }, "Sine.easeOut");
                }).then(function () { c.setPosition(o.x0, o.y0).setAngle(0).setDepth(30); o.disco = true; });
            });
        });
    };
    P.salidaHockey = function () {
        var self = this, M = this.M;
        M.ondaM = null; M.ondaO = null; M.verde = 0; M.lleva = false;
        sonar("deslizar");
        return Promise.all(this.objs.filter(function (o) { return o.vivo; }).map(function (o) { o.disco = false; return self.tw({ targets: o.cont, y: o.cont.y + 60, alpha: 0, duration: 420 }); }));
    };
    P.dibujarHockey = function (dt) {
        var M = this.M, K = L.hockey, b = this.gBase, g = this.gObj, f = this.gFx, top = this.gTop, t = this.t;
        b.clear(); g.clear(); f.clear(); top.clear();
        this.decor(dt);
        this.pintarMonitor(K.monitor);
        // estela del mazo y del disco sobre el cristal
        for (var e = M.estela.length - 1; e >= 0; e--) { var es = M.estela[e]; es.t += dt; if (es.t > 0.5) { M.estela.splice(e, 1); continue; } b.fillStyle(es.disco ? 0xffffff : 0x74c0fc, 0.35 * (1 - es.t / 0.5)); b.fillCircle(es.x, es.y, (es.disco ? 26 : 18) * (1 - es.t)); }
        // discos bajo cada objeto
        this.objs.forEach(function (o) {
            if (!o.vivo || o.modelo) return;
            var x = o.cont.x, y = o.cont.y + 34 * (o.cont.scale / K.escala || 1);
            b.fillStyle(0x000000, 0.18); b.fillEllipse(x + 4, y + 8, 120, 34);
            b.fillStyle(0x1c7ed6, 1); b.fillEllipse(x, y + 4, 118, 32);
            b.fillStyle(CONFETI[(o.k || 0) % CONFETI.length], 1); b.fillEllipse(x, y, 118, 30);
            b.fillStyle(0xffffff, 0.35); b.fillEllipse(x - 20, y - 6, 50, 8);
        });
        // red de la portería: tiembla al recibir un disco
        M.red = Math.max(0, (M.red || 0) - dt * 1.5);
        var px = K.porteria.x, py = K.mesa.y0;
        for (var i = -4; i <= 4; i++) { var w = Math.sin(t * 20 + i) * 6 * M.red; g.lineStyle(2, 0xffffff, 0.7); g.lineBetween(px + i * 20, py - 20, px + i * 22 + w, py + 18); }
        pintaLampara(g, f, K.lampara.x, K.lampara.y, M, t);
        // el mazo
        var mz = M.mazo, lev = M.lleva ? 6 : 0;
        top.fillStyle(0x000000, 0.2); top.fillEllipse(mz.x + 6, mz.y + 22, 96, 30);
        top.fillStyle(0xc92a2a, 1); top.fillCircle(mz.x, mz.y + 8 - lev, 42);
        top.fillStyle(0xfa5252, 1); top.fillCircle(mz.x, mz.y - lev, 42);
        top.fillStyle(0xff8787, 1); top.fillCircle(mz.x, mz.y - 6 - lev, 22);
        top.fillStyle(0xffffff, 0.5); top.fillCircle(mz.x - 12, mz.y - 16 - lev, 8);
        M.ayudaMazo = Math.max(0, (M.ayudaMazo || 0) - dt);
        if (!M.lleva && !this.ocupado && this.entradaOn) {
            top.lineStyle(5, 0xffe066, (0.4 + 0.4 * Math.sin(t * 5)) * (M.ayudaMazo > 0 ? 1.6 : 1)); top.strokeCircle(mz.x, mz.y, 54 + Math.sin(t * 5) * 4);
            var ay = mz.y - 70 - Math.abs(Math.sin(t * 4)) * 12;
            top.fillStyle(0xffffff, 0.85); top.fillTriangle(mz.x - 14, ay + 8, mz.x + 14, ay + 8, mz.x, ay - 14); top.fillRect(mz.x - 5, ay + 8, 10, 18);
        }
        var hv = this.hover;
        if (hv && hv.vivo && hv.disco && !this.ocupado && !this.puntero) { f.lineStyle(5, 0xffffff, 0.8); f.strokeCircle(hv.cont.x, hv.cont.y + 10, 62); }
    };

    // ================================================================== fondo vivo de cada nivel
    // Capa `gAmb` (detrás del equipo): reacciona al dedo (`A.toque`) y al resultado de cada jugada (`M.lamp`): verde =
    // fiesta, amarillo/naranja = un parpadeo de ese color. `M.fiesta` (cierres) acelera todo.

    var AMB = {};
    AMB.visto = function (g, dt, A, exc, col, fz) {
        var t = this.t, p = this.puntero || this.dedoLibre;
        // arcoíris que barre la pared de lado a lado
        A.barrido = (A.barrido || 0) + dt * (0.08 + exc * 0.3);
        var bx = frac(A.barrido) * (W + 400) - 200;
        ARCOIRIS.forEach(function (c, k) { g.fillStyle(c, 0.08 + exc * 0.05); g.fillTriangle(bx + k * 14, 24, bx + k * 14 + 12, 24, bx - 140 + k * 26, 440); });
        // los haces de los prismas de la repisa siguen al dedo
        [[90, 280], [170, 284], [240, 280]].forEach(function (pr, k) {
            var tx = p ? p.x : 640 + Math.sin(t * 0.5 + k) * 300, ty = p ? p.y : 360;
            var an = Math.atan2(ty - pr[1], tx - pr[0]), largo = 260 + exc * 80;
            ARCOIRIS.forEach(function (c, i) {
                var a2 = an + (i - 2.5) * 0.025;
                g.fillStyle(col || c, 0.1 + exc * 0.08); g.fillTriangle(pr[0], pr[1], pr[0] + Math.cos(a2 - 0.012) * largo, pr[1] + Math.sin(a2 - 0.012) * largo, pr[0] + Math.cos(a2 + 0.012) * largo, pr[1] + Math.sin(a2 + 0.012) * largo);
            });
        });
        // burbujas en los matraces
        A.burb = A.burb || [];
        if (Math.random() < dt * (3 + exc * 8)) { var m = [[120, 400, 0x4dabf7], [200, 404, 0xf783ac], [268, 402, 0x69db7c]][Math.floor(Math.random() * 3)]; A.burb.push({ x: m[0] + (Math.random() - 0.5) * 16, y: m[1], c: m[2], t: 0 }); }
        for (var i = A.burb.length - 1; i >= 0; i--) { var bb = A.burb[i]; bb.t += dt; bb.y -= dt * 40; if (bb.t > 1.4) { A.burb.splice(i, 1); continue; } g.lineStyle(2, 0xffffff, 0.8 * (1 - bb.t / 1.4)); g.strokeCircle(bb.x + Math.sin(t * 6 + i) * 2, bb.y, 3 + bb.t * 2); }
        // destellos de las lentes
        [[905, 110], [980, 150], [1050, 100]].forEach(function (l, k) { var br = Math.max(0, Math.sin(t * 1.5 + k * 2.1)); g.fillStyle(0xffffff, 0.5 * br * br); g.fillCircle(l[0] - 8, l[1] - 8, 4 + br * 4); });
        if (col) { g.fillStyle(col, 0.14 * fz); g.fillEllipse(641, 360, 640, 300); }
        if (A.fiestaLocal > 0 && Math.random() < 0.3) this.chispas(Math.random() * W, 40, 1, "rombo", ARCOIRIS, { vel: 30, g: 60, vida: 2, s: 0.4, ang: Math.PI / 2, add: true });
    };
    AMB.grua = function (g, dt, A, exc, col, fz) {
        var t = this.t, M = this.M, mueve = (M.boton || M.dirTecla) ? 1 : 0, aviva = exc + mueve * 0.8 + (this.ocupado ? 0.5 : 0);
        // fuego del horno
        for (var i = 0; i < 9; i++) {
            var fx = 96 + i * 8, h = 26 + Math.abs(Math.sin(t * (5 + i) + i * 1.7)) * (20 + aviva * 22);
            g.fillStyle([0xff6b6b, 0xffa94d, 0xffd43b][i % 3], 0.9); g.fillTriangle(fx - 8, 452, fx + 8, 452, fx + Math.sin(t * 7 + i) * 4, 452 - h);
        }
        g.fillStyle(0xffa94d, 0.15 + 0.1 * aviva); g.fillCircle(130, 420, 90 + Math.sin(t * 6) * 6);
        // chispas del horno
        if (Math.random() < dt * (2 + aviva * 6)) this.chispas(130 + (Math.random() - 0.5) * 60, 400, 1, "chispa", [0xffd43b, 0xff922b], { vel: 60, g: -60, vida: 1, s: 0.25, add: true, ang: -Math.PI / 2, abre: 0.8 });
        // humo de la chimenea
        for (var s = 0; s < 4; s++) { var u = frac(t * 0.12 + s * 0.25); g.fillStyle(0xdee2e6, 0.25 * (1 - u)); g.fillCircle(130 + Math.sin(t + s) * 10 + u * 30, 190 - u * 160, 14 + u * 26); }
        // las botellas destellan en orden
        var ilum = Math.floor(t * (1.5 + exc * 4)) % 10;
        [[310, 120], [368, 120], [426, 120], [484, 120], [542, 120], [310, 250], [368, 250], [426, 250], [484, 250], [542, 250]].forEach(function (bt, k) { if (k === ilum) { g.fillStyle(0xffffff, 0.6); g.fillCircle(bt[0] - 4, bt[1] - 40, 7); } });
        // la burbuja de vidrio que se infla en la caña
        var inf = 10 + (Math.sin(t * 0.8) * 0.5 + 0.5) * 18 + exc * 6;
        g.fillStyle(0xffa94d, 0.75); g.fillCircle(1300 - 6, 548, inf); g.fillStyle(0xffffff, 0.5); g.fillCircle(1300 - 12, 540, inf * 0.3);
        // rayos de color del vitral sobre el piso
        [0x4dabf7, 0xffd43b, 0xff6b6b, 0x69db7c].forEach(function (c, k) { g.fillStyle(col || c, 0.06 + 0.03 * Math.sin(t + k)); g.fillTriangle(1000 + k * 40, 260, 1030 + k * 40, 260, 900 + k * 70 + Math.sin(t * 0.5) * 20, 700); });
        if (col) { g.fillStyle(col, 0.12 * fz); g.fillRect(0, 0, W, 470); }
        if (A.fiestaLocal > 0 && Math.random() < 0.4) this.chispas(1116 + (Math.random() - 0.5) * 200, 400, 2, "chispa", [0xffd43b, 0xffffff, 0x69db7c], { vel: 160, g: 200, vida: 1, s: 0.35, add: true });
    };
    AMB.carrusel = function (g, dt, A, exc, col, fz) {
        var t = this.t, M = this.M, gira = Math.min(1.5, Math.abs(M.vel || 0) / 3);
        // haces de color del vitral que bajan al piso y se mecen
        var cols = [0x4dabf7, 0xffd43b, 0xff6b6b, 0x69db7c, 0x9775fa];
        cols.forEach(function (c, k) {
            var x0 = 420 + k * 70, sw = Math.sin(t * 0.4 + k) * 40;
            g.fillStyle(col || c, 0.07 + 0.03 * Math.sin(t * 1.3 + k) + exc * 0.03); g.fillTriangle(x0, 200, x0 + 50, 200, x0 + 120 + sw + (k - 2) * 60, 700);
        });
        // lámpara de araña que se mece y destella (más con el carrusel girando)
        var an = Math.sin(t * 0.9) * 0.05 * (1 + exc + gira), lx = 190 + Math.sin(an) * 120, ly = 30 + Math.cos(an) * 110;
        g.lineStyle(3, 0xfcc419, 1); g.lineBetween(190, 26, lx, ly);
        g.fillStyle(0xfcc419, 1); g.fillEllipse(lx, ly + 10, 120, 24);
        for (var k2 = 0; k2 < 7; k2++) {
            var cx = lx - 54 + k2 * 18, cy = ly + 26 + Math.sin(t * 2 + k2) * 2 * (1 + gira);
            g.fillStyle(0xe3fafc, 0.9); g.fillTriangle(cx - 5, cy, cx + 5, cy, cx, cy + 20);
            var br = Math.max(0, Math.sin(t * 3 + k2 * 1.3 + gira * 2));
            if (br > 0.8) { g.fillStyle(ARCOIRIS[k2 % 6], 0.7); g.fillCircle(cx, cy + 10, 4); }
            g.fillStyle(col || 0xfff3bf, 0.9); g.fillCircle(cx, ly + 4, 4);
        }
        g.fillStyle(col || 0xfff3bf, 0.1 + exc * 0.05); g.fillCircle(lx, ly + 20, 90);
        // cortinas de terciopelo a los lados
        [[0, 1], [W, -1]].forEach(function (cr) {
            var pts = [];
            for (var y = 26; y <= 700; y += 24) pts.push({ x: cr[0] + cr[1] * (70 + Math.sin(t * 1.1 + y / 80) * (4 + exc * 6) + (y - 26) * 0.04), y: y });
            pts.push({ x: cr[0], y: 700 }); pts.push({ x: cr[0], y: 26 });
            g.fillStyle(0xa61e4d, 0.95); g.fillPoints(pts, true);
            g.lineStyle(3, 0xf783ac, 0.4); g.strokePoints(pts.slice(0, pts.length - 2), false);
            g.fillStyle(DORADO, 1); g.fillCircle(cr[0] + cr[1] * 60, 360, 8);
        });
        // polvo dorado que flota en la luz y gira con el carrusel
        A.ang = (A.ang || 0) + dt * (0.1 + (M.vel || 0) * 0.3);
        for (var p = 0; p < 22; p++) { var a = A.ang + p * 0.9, r = 120 + (p * 37) % 200; g.fillStyle(0xfff3bf, 0.35 + 0.3 * Math.sin(t * 2 + p)); g.fillCircle(560 + Math.cos(a) * r, 300 + Math.sin(a) * r * 0.4 + Math.sin(t + p) * 10, 1.8); }
        if (col) { g.fillStyle(col, 0.12 * fz); g.fillRect(0, 0, W, H); }
        if (A.fiestaLocal > 0 && Math.random() < 0.3) this.chispas(200 + Math.random() * 880, 40, 1, "confeti", CONFETI, { vel: 40, g: 120, vida: 3, s: 0.6, confeti: true, ang: Math.PI / 2 });
    };
    AMB.hockey = function (g, dt, A, exc, col, fz) {
        var t = this.t, M = this.M, mazoV = Math.min(1.5, (M.lleva ? (M.vel || 0) : 0) / 600);
        // estrellas que titilan
        if (!A.est) { var r = azar(31); A.est = []; for (var i = 0; i < 60; i++) A.est.push({ x: r() * W, y: r() * 220, f: r() * 6, s: 0.8 + r() * 1.6 }); }
        A.est.forEach(function (s) { var br = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.5 + s.f)); g.fillStyle(0xffffff, br); g.fillCircle(s.x, s.y, s.s); });
        // aurora boreal: cintas de luz que ondean
        [[0x63e6be, 70, 0], [0x9775fa, 110, 1.7], [0x74c0fc, 150, 3.1]].forEach(function (au) {
            var pts = [], pts2 = [];
            for (var x = 0; x <= W; x += 32) { var y = au[1] + Math.sin(x / 160 + t * 0.6 + au[2]) * 24 + Math.sin(x / 70 + t * 1.1) * 8; pts.push({ x: x, y: y }); pts2.unshift({ x: x, y: y + 60 + Math.sin(x / 90 + t + au[2]) * 14 }); }
            g.fillStyle(col || au[0], 0.14 + exc * 0.05); g.fillPoints(pts.concat(pts2), true);
        });
        // guirnalda de luces sobre la mesa: corren más rápido al mover el mazo
        A.corre = (A.corre || 0) + dt * (2 + exc * 6 + mazoV * 10);
        for (var k = 0; k < 26; k++) {
            var x = 200 + k * 34, y = 286 + Math.sin(k / 25 * Math.PI) * -18;
            var on = Math.floor(A.corre + k) % 4 === 0;
            g.fillStyle(col || [0xff6b6b, 0xffd43b, 0x69db7c, 0x4dabf7][k % 4], on ? 1 : 0.35); g.fillCircle(x, y, on ? 6 : 4);
            if (on) { g.fillStyle(col || 0xffffff, 0.2); g.fillCircle(x, y, 14); }
        }
        // copitos de nieve que caen
        A.copos = A.copos || [];
        if (Math.random() < dt * (4 + exc * 6)) A.copos.push({ x: Math.random() * W, y: -10, v: 30 + Math.random() * 30, f: Math.random() * 6 });
        for (var c = A.copos.length - 1; c >= 0; c--) { var cp = A.copos[c]; cp.y += cp.v * dt; cp.x += Math.sin(t + cp.f) * 0.4; g.fillStyle(0xffffff, 0.8); g.fillCircle(cp.x, cp.y, 2.5); if (cp.y > 330) A.copos.splice(c, 1); }
        if (col) { g.fillStyle(col, 0.12 * fz); g.fillRect(0, 0, W, H); }
        if (A.fiestaLocal > 0 && Math.random() < 0.4) this.chispas(Math.random() * W, 40, 1, "rombo", ARCOIRIS, { vel: 40, g: 80, vida: 2.5, s: 0.45, ang: Math.PI / 2, add: true });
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

    var MONTAR = { visto: "montarVisto", grua: "montarGrua", carrusel: "montarCarrusel", hockey: "montarHockey" };
    var PONER = { visto: "ponerVisto", grua: "ponerGrua", carrusel: "ponerCarrusel", hockey: "ponerHockey" };
    var DIBUJAR = { visto: "dibujarVisto", grua: "dibujarGrua", carrusel: "dibujarCarrusel", hockey: "dibujarHockey" };
    var SALIDA = { visto: "salidaVisto", grua: "salidaGrua", carrusel: "salidaCarrusel", hockey: "salidaHockey" };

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
        var self = this, act = S.acts[a] || {}, mec = act.mecanica || "visto";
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
        var mec = (S.acts[a] || {}).mecanica || "visto";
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
            var c = S.ctxAct, clave = "pednia-textura-pulida-" + act.id + "-" + i, anterior = null;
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
        this.destello(0xe7f5ff, 0.35);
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
        var lluvia = setInterval(function () { if (escena) self.chispas(Math.random() * W, -20, 3, Math.random() < 0.5 ? "rombo" : "confeti", Math.random() < 0.5 ? ARCOIRIS : CONFETI, { vel: 60, g: 120, vida: 3.5, s: 0.6, confeti: true, ang: Math.PI / 2, abre: 1 }); }, 110);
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
        else if (mec === "visto") pts = [modelo, L.visto.placaB];
        else if (mec === "grua") { pts = [modelo, L.grua.botones.bajar]; M.ayudaBtn = 1.5; }
        else if (mec === "carrusel") { pts = [modelo, L.carrusel.campana]; M.ayudaCamp = 1.5; }
        else { pts = [modelo, L.hockey.porteria, L.hockey.mazo]; M.ayudaMazo = 1.5; }
        pts.forEach(function (p, i) { setTimeout(function () { if (escena) { self.onda(p.x, p.y, 0xffe066, 1.5); sonar("chispa"); } }, i * 200); });
        return sleep(380 + pts.length * 200);
    };

    /** Ayuda tras un rato sin jugar: muestra cómo se usa el equipo sin señalar la respuesta. */
    P.ayudaVisual = function () {
        var M = this.M, mec = this.mec;
        if (mec === "visto") M.fantasma = 3;
        else if (mec === "grua") M.ayudaBtn = 3;
        else if (mec === "carrusel") { M.vel = 3; M.ayudaCamp = 3; }
        else M.ayudaMazo = 3;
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
    /** Ejecuta un gesto (uno o varios trazos) con el dedo `pid`; `mano` (demo) lo dibuja. `gesto.tiempos` da la duración
     *  de cada trazo (la grúa mantiene una flecha el tiempo justo); si no, `ms` se reparte entre todos los puntos. */
    P.ejecutarGesto = function (gesto, ms, pid, demo, mano) {
        var self = this, trazos = gesto.trazos || [gesto], pausa = gesto.pausa || 120, paso = Promise.resolve();
        var n = trazos.reduce(function (s, tz) { return s + tz.length; }, 0);
        trazos.forEach(function (pts, k) {
            var espera = gesto.tiempos ? gesto.tiempos[k] / Math.max(1, pts.length - 1) : (ms || 900) / n;
            paso = paso.then(function () {
                if (demo && self.demoCancel) return;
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
        return paso;
    };
    /** Gesto completo con el «dedo» de la demo (usa los mismos GESTOS que el niño). */
    P.gestoDemo = function (mano, pts, ms) { return this.ejecutarGesto(pts, ms, 77, true, mano); };
    function linea(x0, y0, x1, y1, n) { var l = []; for (var i = 0; i <= n; i++) l.push({ x: lerp(x0, x1, i / n), y: lerp(y0, y1, i / n) }); return l; }
    function quieto(x, y, n) { var l = []; for (var i = 0; i <= n; i++) l.push({ x: x + (i % 2), y: y }); return l; }
    /** Puntos del gesto que elige el objeto o en cada nivel (lo usan la demo y las pruebas). */
    P.puntosGesto = function (o) {
        var mec = this.mec, M = this.M, x = o.cont.x, y = o.cont.y;
        if (mec === "visto") {
            var a = { x: x - 40, y: y - 14 }, b = { x: x - 12, y: y + 24 }, c = { x: x + 44, y: y - 48 };
            return linea(a.x, a.y, b.x, b.y, 5).concat(linea(b.x, b.y, c.x, c.y, 8).slice(1));
        }
        if (mec === "grua") {
            var Z = L.grua, B = Z.botones, dx = o.x0 - M.carro, bt = dx < 0 ? B.izq : B.der, hold = Math.abs(dx) / Z.vel * 1000 + 250;
            M.meta = o.x0;
            if (Math.abs(dx) < 30) return { trazos: [[{ x: B.bajar.x, y: B.bajar.y }]], tiempos: [60] };
            return { trazos: [quieto(bt.x, bt.y, Math.max(3, Math.round(hold / 60))), [{ x: B.bajar.x, y: B.bajar.y }]], tiempos: [hold, 60], pausa: 380 };
        }
        if (mec === "carrusel") {
            var K = L.carrusel, d = angNorm(angVitrina(M, o.k) - Math.PI / 2), arr = d / SENS(), y0 = K.c.y + 40;
            var giro = linea(K.c.x - arr / 2, y0, K.c.x + arr / 2, y0, 12).concat(quieto(K.c.x + arr / 2, y0, 4));
            return { trazos: [giro, [{ x: K.campana.x, y: K.campana.y + M.campana * 200 }]], tiempos: [900, 60], pausa: 700 };
        }
        var mz = M.mazo;
        return { trazos: [linea(mz.x, mz.y, x, y + 130, 8).concat(linea(x, y + 130, x, y, 3).slice(1))], tiempos: [560] };
    };
    P.duracionGesto = function () { return 900; };

    /** Demo con objetos de práctica (cuchara, botón, esponja y cepillo): prueba primero los que no son pareja y al final
     *  el botón. Nunca usa objetos de la partida. */
    P.demo = function (mano) {
        var self = this, mec = this.mec, d = (S.cfg.demo || {}), idM = d.modelo || "cuchara", idP = d.pareja || "boton";
        var ops = (d.opciones && d.opciones.length ? d.opciones : [idP]).slice();
        var otros = ops.filter(function (id) { return id !== idP; }), o1 = otros[0] || idP, o2 = otros[1] || o1;
        var M = this.M;
        this.demoCancel = false;
        var limpiar = function () {
            self.objs.filter(function (o) { return o.demo; }).forEach(function (o) { self.quitarObj(o); });
            self.ocupado = false; self.puntero = null;
            if (self.M) {
                var m = self.M; m.modelo = null; m.lamp = null; m.ondaM = null; m.ondaO = null; m.verde = 0; m.trazo = null; m.lleva = null; m.placaB = null;
                if (m.carro != null) { m.carro = L.grua.home; m.cuerda = 50; m.boton = 0; m.botonP = null; }
                if (m.rot != null) { m.rot = 0; m.vel = 0; m.campana = 0; m.arrastre = false; }
                if (m.mazo) { m.mazo.x = L.hockey.mazo.x; m.mazo.y = L.hockey.mazo.y; m.lleva = false; }
            }
        };
        var hecho = function () { return sleep(500).then(limpiar, limpiar); };
        var no = function () { return self.demoCancel; };
        var esperarLibre = function () { var w = 0; return (function e() { if (no() || !self.ocupado || w++ > 120) return Promise.resolve(); return sleep(100).then(e); })(); };
        var probar = function (o) { if (no() || !o.vivo) return; return self.gestoDemo(mano, self.puntosGesto(o), self.duracionGesto()).then(function () { return sleep(250); }).then(esperarLibre); };
        var mod, lista, ks = [1, 2, 3];

        if (mec === "visto") {
            var E = L.visto;
            mod = this.crearObj(idM, E.placaA.x, E.placaA.y, E.escalaPlaca);
            lista = [o1, o2, idP].map(function (id, k) { var o = self.crearObj(id, E.bandeja[ks[k]], E.bandejaY, E.escala); o.bandeja = true; o.k = ks[k]; return o; });
        } else if (mec === "grua") {
            var Z = L.grua;
            mod = this.crearObj(idM, Z.modelo.x, Z.modelo.y, 0.38);
            lista = [o1, o2, idP].map(function (id, k) { var o = self.crearObj(id, Z.pedestales[ks[k]], Z.objY, Z.escala); o.pedestal = true; o.k = ks[k]; return o; });
        } else if (mec === "carrusel") {
            var K = L.carrusel;
            mod = this.crearObj(idM, K.modelo.x, K.modelo.y, 0.42);
            lista = [o1, o2, idP].map(function (id, k) { var p = posVitrina(M, ks[k]), o = self.crearObj(id, p.x, p.y - K.alto, K.escala); o.vitrina = true; o.k = ks[k]; return o; });
        } else {
            var Kh = L.hockey;
            mod = this.crearObj(idM, Kh.modelo.x, Kh.modelo.y, 0.34);
            lista = [o1, o2, idP].map(function (id, k) { var o = self.crearObj(id, Kh.discos[ks[k]], Kh.discoY, Kh.escala); o.disco = true; o.k = ks[k]; return o; });
        }
        mod.demo = true; mod.modelo = true; M.modelo = mod; M.ondaM = ondaDe(idM);
        lista.forEach(function (o) { o.demo = true; o.entrando = true; });
        return this.entranObjs([mod].concat(lista)).then(function () { lista.forEach(function (o) { o.entrando = false; }); mano(lista[0].cont.x, lista[0].cont.y, "aparece"); return sleep(500); })
            .then(function () { if (!no()) return self.tocarDemo(mano, lista[1].cont.x, lista[1].cont.y).then(function () { if (lista[1].vivo) return self.explorar(lista[1]); }); })
            .then(function () { return probar(lista[0]); })
            .then(function () { return probar(lista[2]); })
            .then(hecho, hecho);
    };

    // ------------------------------------------------------------------ escena de finalización (sin resumen)

    /** El taller celebra: noche con aurora, prismas que giran y lanzan arcoíris de lado a lado, el monitor gigante con
     *  las ondas en verde, Prismita salta, caen destellos y confeti. Breve; después vienen las cortinas (script.js). */
    P.cinematica = function () {
        var self = this, M = this.M;
        this.entradaOn = false;
        sonar("fanfarria");
        var capa = this.cosa(this.add.rectangle(W / 2, H / 2, W, H, 0x0b1d3a).setDepth(80).setAlpha(0));
        this.tw({ targets: capa, alpha: 0.86, duration: 600 });
        var g = this.cosa(this.add.graphics().setDepth(82));
        var prismita = this.cosa(this.img("mota", W / 2, 660, 0.9).setOrigin(0.5, 0.9).setDepth(86));
        var ins = [];
        for (var i = 0; i < 4; i++) ins.push(this.cosa(this.img("insignia", 340 + i * 200, 470, 0.01).setDepth(85)));
        ins.forEach(function (im, k) { setTimeout(function () { if (escena) { sonar("medalla"); self.tw({ targets: im, scale: 0.6 / kz("insignia"), duration: 500, ease: "Back.easeOut" }); } }, 500 + k * 300); });
        var lluvia = setInterval(function () { if (escena) self.chispas(Math.random() * W, -20, 5, Math.random() < 0.5 ? "confeti" : "rombo", Math.random() < 0.5 ? CONFETI : ARCOIRIS, { vel: 80, g: 160, vida: 4.5, s: 0.7, confeti: true, ang: Math.PI / 2, abre: 1, depth: 89 }); }, 110);
        M.fiesta = 1;
        setTimeout(function () { if (escena) sonar("chimeGlimmer"); }, 900);
        return this.anim(5200, function (p) {
            g.clear();
            var t = self.t;
            // aurora
            [[0x63e6be, 40], [0x9775fa, 80]].forEach(function (au, k) {
                var pts = [], pts2 = [];
                for (var x = 0; x <= W; x += 32) { var y = au[1] + Math.sin(x / 150 + t * 0.8 + k * 2) * 26; pts.push({ x: x, y: y }); pts2.unshift({ x: x, y: y + 70 }); }
                g.fillStyle(au[0], 0.22); g.fillPoints(pts.concat(pts2), true);
            });
            // dos prismas que giran y lanzan abanicos de arcoíris
            [[140, 230, 1], [1140, 230, -1]].forEach(function (pr) {
                var rot = t * 1.4 * pr[2];
                ARCOIRIS.forEach(function (c, k) {
                    var an = rot + (k - 2.5) * 0.12 + (pr[2] < 0 ? Math.PI : 0), lg = 520;
                    g.fillStyle(c, 0.28); g.fillTriangle(pr[0], pr[1], pr[0] + Math.cos(an - 0.05) * lg, pr[1] + Math.sin(an - 0.05) * lg, pr[0] + Math.cos(an + 0.05) * lg, pr[1] + Math.sin(an + 0.05) * lg);
                });
                var r = 40, ca = Math.cos(rot), sa = Math.sin(rot), q = function (dx, dy) { return { x: pr[0] + dx * ca - dy * sa, y: pr[1] + dx * sa + dy * ca }; };
                var a = q(0, -r), b = q(r * 0.87, r * 0.5), c2 = q(-r * 0.87, r * 0.5);
                g.fillStyle(0xe3fafc, 0.95); g.fillTriangle(a.x, a.y, b.x, b.y, c2.x, c2.y);
                g.lineStyle(4, 0x1098ad, 1); g.strokeTriangle(a.x, a.y, b.x, b.y, c2.x, c2.y);
            });
            var m = { x: 330, y: 140, w: 620, h: 200 };
            g.fillStyle(0x343a40, 1); g.fillRoundedRect(m.x - 14, m.y - 14, m.w + 28, m.h + 28, 22);
            g.fillStyle(0x0b1d3a, 1); g.fillRoundedRect(m.x, m.y, m.w, m.h, 12);
            [0.38, 0.62].forEach(function (yy) {
                var pts = [];
                for (var i = 0; i <= 120; i++) { var u = i / 120; pts.push({ x: m.x + 18 + u * (m.w - 36), y: m.y + m.h * yy - ondaY("pulida", u, t * 1.5) * 34 }); }
                g.lineStyle(9, VERDE, 0.25); g.strokePoints(pts, false); g.lineStyle(4, VERDE, 1); g.strokePoints(pts, false);
            });
            prismita.y = 660 - Math.abs(Math.sin(p * Math.PI * 10)) * 40;
            prismita.angle = Math.sin(p * Math.PI * 10) * 8;
            ins.forEach(function (im, k) { im.y = 470 - Math.abs(Math.sin(p * Math.PI * 8 + k * 0.8)) * 18; });
            if (Math.random() < 0.02) sonar("ting");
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
                        type: Phaser.AUTO, parent: el, backgroundColor: "#0b1d3a", banner: false,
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
                var o = e.objs.filter(function (k) { return k.id === id && !k.modelo && (k.bandeja || k.pedestal || k.vitrina || k.disco); })[0];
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
