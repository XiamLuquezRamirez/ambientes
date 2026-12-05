/**
 * EscenaPareja — «¡Buscando la Pareja Pulida del Vidrio!» (Phaser 4, mundo fijo de 1280 × 720). Cuatro actividades,
 * cada una con su escenario y su gesto (config.actividades[].mecanica), y 4 retos por actividad (§ 13):
 *
 *   tobogan  El Tobogán de las Superficies Pulidas: tocar un objeto lo sube en el ascensor de burbuja al carril de prueba;
 *            bajar la palanca suelta la carrera gemela (el modelo por el carril testigo). Lo pulido llega a la par; lo
 *            blando se frena o se aplasta; lo áspero avanza a saltitos o se traba. La prueba es la elección.
 *   rayo     El Rayo de Luz Revelador: el primer toque enciende el emisor; el prisma se desliza por el riel (solo cuenta x)
 *            y encaja bajo un pedestal: el rayo suave muestra cómo responde la superficie. Tocar el emisor lanza el rayo
 *            fuerte al objeto apuntado: lo pulido lo rebota limpio hasta el modelo.
 *   pulido   El Taller de Pulido Mágico: cada golpecito al disco (o al objeto) es una pasada (hasta 3 en cola): reflejo,
 *            compresión o marcas. Arrastrar el objeto a la bandeja gemela lo elige; el brazo pone la pareja en la repisa.
 *   galeria  La Galería de los Cristales Gemelos: subir la persiana deslizando hacia arriba (o con un toque largo) descubre
 *            el objeto y le cae una gota (resbala, se absorbe o se atasca). Llevar la llave de luz a una vitrina abierta
 *            la elige; el modelo viaja por un haz de luz hasta ella y el portal se enciende un cuarto.
 *
 * La conducta visible sale del grupo del objeto (pulido, blando, aspero) y nunca de si es la respuesta. Cada reto se sortea
 * al empezar (ReglasPareja.sortearReto). No decide (ReglasPareja) ni habla (script.js): dibuja, lee el dedo y avisa con
 * eventos (correcto, incorrecto, ayuda). Pulín, el pingüino patinador, usa la textura «mota».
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
        tobogan: {
            testigo: [{ x: 250, y: 205 }, { x: 620, y: 235 }, { x: 985, y: 455 }],
            prueba: [{ x: 266, y: 292 }, { x: 640, y: 332 }, { x: 1000, y: 562 }],
            palanca: { x: 54, y0: 196, y1: 376 }, ascensor: { x: 152, y0: 300, y1: 610 },
            espera: { 3: [{ x: 300, y: 604 }, { x: 452, y: 622 }, { x: 604, y: 604 }], 4: [{ x: 272, y: 604 }, { x: 402, y: 626 }, { x: 532, y: 626 }, { x: 662, y: 604 }] },
            medidor: { x0: 736, x1: 1006, y: 690 }, portal: { x: 1152, y: 470, r: 64 }, mota: { x: 1064, y: 706 }, escala: 0.34
        },
        rayo: {
            emisor: { x: 158, y: 452 }, modelo: { x: 158, y: 196 }, riel: { x0: 470, x1: 1200, y: 586 },
            ped: { 3: [640, 850, 1060], 4: [570, 750, 930, 1110] }, objY: 352, pared: 128, mota: { x: 300, y: 690 }
        },
        pulido: {
            modelo: { x: 150, y: 330 }, bandeja: { x: 330, y: 372 }, maquina: { x: 900, y: 128 },
            discos: { 3: [640, 850, 1060], 4: [580, 760, 940, 1120] }, objY: 430, discoY: 500, botonY: 618,
            repisa: [{ x: 110, y: 150 }, { x: 210, y: 150 }, { x: 310, y: 150 }, { x: 410, y: 150 }], mota: { x: 430, y: 700 }
        },
        galeria: {
            modelo: { x: 190, y: 392 }, llave: { x: 330, y: 520 }, vit: { 3: [620, 840, 1060], 4: [570, 750, 930, 1110] }, vitY: 392,
            ancho: 160, alto: 214, portal: { x: 640, y: 120 }, mota: { x: 640, y: 704 }
        }
    };

    var cb = {};
    var S = { cfg: null, fichas: {}, grupos: {}, acts: [], a: 0, act: {}, i: 0, juego: {}, partida: { modelos: [] }, ctxAct: null, parejas: [[], [], [], []], primeraVez: true, conjuntoAnterior: null };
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
    /** Grupo del objeto: el suyo, o (objetos de práctica de la demo) el de `grupoVis`. */
    function grupo(id) { var f = ficha(id); return S.grupos[f.grupo] || S.grupos[f.grupoVis] || {}; }
    /** Animación con que se mueve un objeto: liso (pulido), poroso o suave (blando), rasposo (áspero). */
    function gVis(id) { return ficha(id).anim || grupo(id).anim || "liso"; }
    /** En el laboratorio de vidrio no hay brisa: nada ondula solo (el motor lo conserva para la animación «suave»). */
    function ondula() { return false; }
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

    // ------------------------------------------------------------------ fondos (Canvas 2D, una vez): el Laboratorio Mágico de las Superficies

    /** Punto de una curva cuadrática (los carriles del tobogán). */
    function bez(c, s) {
        var u = 1 - s;
        return { x: u * u * c[0].x + 2 * u * s * c[1].x + s * s * c[2].x, y: u * u * c[0].y + 2 * u * s * c[1].y + s * s * c[2].y };
    }
    /** Ventana de laboratorio: marco de metal claro, cielo de mañana y reflejos diagonales. */
    function ventana(x, X, Y, w, h, cielo) {
        redondo(x, X - 8, Y - 8, w + 16, h + 16, 14); x.fillStyle = "#ced4da"; x.fill();
        redondo(x, X, Y, w, h, 8); x.fillStyle = degradado(x, 0, Y, 0, Y + h, cielo || [[0, "#a5d8ff"], [1, "#e7f5ff"]]); x.fill();
        x.save(); redondo(x, X, Y, w, h, 8); x.clip();
        x.fillStyle = "rgba(255,255,255,0.35)";
        [0.15, 0.55].forEach(function (k) { x.beginPath(); x.moveTo(X + w * k, Y + h); x.lineTo(X + w * k + 40, Y + h); x.lineTo(X + w * k + 110, Y); x.lineTo(X + w * k + 70, Y); x.closePath(); x.fill(); });
        x.restore();
        x.strokeStyle = "#adb5bd"; x.lineWidth = 6; x.beginPath(); x.moveTo(X + w / 2, Y); x.lineTo(X + w / 2, Y + h); x.moveTo(X, Y + h * 0.45); x.lineTo(X + w, Y + h * 0.45); x.stroke();
    }
    /** Estante con materiales de texturas (decorado: nunca son opciones): ovillo, piedra rugosa, esponja y lija enrollada. */
    function estante(x, X, Y, w) {
        x.fillStyle = "#adb5bd"; x.fillRect(X, Y, w, 9); x.fillStyle = "rgba(0,0,0,0.18)"; x.fillRect(X, Y + 9, w, 5);
        var p = X + 24;
        x.fillStyle = "#f783ac"; x.beginPath(); x.arc(p, Y - 16, 15, 0, 6.3); x.fill(); x.strokeStyle = "rgba(255,255,255,0.5)"; x.lineWidth = 2; x.beginPath(); x.arc(p, Y - 16, 9, 0.4, 2.8); x.stroke();
        p += 52; x.fillStyle = "#868e96"; x.beginPath(); x.ellipse(p, Y - 12, 20, 12, 0, 0, 6.3); x.fill(); granitos(x, p - 16, Y - 20, 32, 16, 26, ["rgba(30,30,30,0.5)"], p);
        p += 50; x.fillStyle = "#ffe066"; redondo(x, p - 18, Y - 26, 36, 26, 6); x.fill(); x.fillStyle = "#e0b100"; [[-8, -16], [4, -12], [10, -20], [-2, -7]].forEach(function (h) { x.beginPath(); x.arc(p + h[0], Y + h[1], 3, 0, 6.3); x.fill(); });
        p += 46; x.fillStyle = "#e8b27a"; redondo(x, p - 10, Y - 40, 20, 40, 8); x.fill(); granitos(x, p - 9, Y - 38, 18, 36, 40, ["#8a5320", "#b77a3b"], p);
        p += 40; frasco(x, p - 17, Y, "#a5d8ff");
    }
    /** Tubo de vidrio mágico (las burbujas las mueve la escena). */
    function tuboPared(x, X, Y0, Y1) {
        x.fillStyle = "rgba(255,255,255,0.28)"; redondo(x, X - 14, Y0, 28, Y1 - Y0, 14); x.fill();
        x.strokeStyle = "rgba(255,255,255,0.7)"; x.lineWidth = 3; x.stroke();
        x.fillStyle = "rgba(255,255,255,0.5)"; x.fillRect(X - 8, Y0 + 12, 4, Y1 - Y0 - 24);
        [Y0 + 6, Y1 - 6].forEach(function (y) { x.fillStyle = "#adb5bd"; redondo(x, X - 18, y - 6, 36, 12, 5); x.fill(); });
    }
    /** Piso pulido: degradado con líneas de reflejo. */
    function pisoPulido(x, Y, c0, c1) {
        x.fillStyle = degradado(x, 0, Y, 0, H, [[0, c0], [1, c1]]); x.fillRect(0, Y, W, H - Y);
        x.strokeStyle = "rgba(255,255,255,0.12)"; x.lineWidth = 2;
        for (var i = -10; i <= 20; i++) { x.beginPath(); x.moveTo(640 + i * 70, Y); x.lineTo(640 + i * 170, H); x.stroke(); }
        x.fillStyle = "rgba(255,255,255,0.1)"; x.fillRect(0, Y, W, 4);
    }

    /** La pista de pruebas de superficies: pared alta, dos ventanas, estantes, tubos, el tobogán de cristal de dos carriles,
     *  la plataforma de lanzamiento, la plataforma de espera, el riel de la palanca, el ascensor, el medidor y la meta. */
    function fondoTobogan() {
        var c = lienzo(W, H), x = c.getContext("2d"), T = L.tobogan, i;
        x.fillStyle = degradado(x, 0, 0, 0, H, [[0, "#d0ebff"], [0.6, "#e7f5ff"], [1, "#c5e3f6"]]); x.fillRect(0, 0, W, H);
        for (var j = 0; j < 7; j++) { x.fillStyle = "rgba(255,255,255," + (j % 2 ? 0.08 : 0.16) + ")"; x.fillRect(0, j * 86, W, 43); }
        ventana(x, 470, 30, 170, 150); ventana(x, 690, 30, 170, 150);
        estante(x, 1000, 150, 250); estante(x, 1000, 250, 250);
        tuboPared(x, 420, 20, 200); tuboPared(x, 940, 20, 330);
        pisoPulido(x, 640, "#a5d8ff", "#74c0fc");
        // el tobogán: losa transparente con grosor, barandas y la baranda baja entre carriles
        var arriba = [], abajo = [], mitad = [], s;
        for (s = 0; s <= 1.0001; s += 0.05) { var a = bez(T.testigo, s), b = bez(T.prueba, s); arriba.push({ x: a.x, y: a.y - 46 }); abajo.push({ x: b.x, y: b.y + 40 }); mitad.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + 2 }); }
        x.beginPath(); arriba.forEach(function (p, k) { if (k) x.lineTo(p.x, p.y); else x.moveTo(p.x, p.y); }); abajo.slice().reverse().forEach(function (p) { x.lineTo(p.x, p.y); }); x.closePath();
        x.fillStyle = "rgba(197,246,250,0.42)"; x.fill(); x.strokeStyle = "rgba(21,170,191,0.8)"; x.lineWidth = 4; x.stroke();
        // cara lateral (grosor)
        x.beginPath(); abajo.forEach(function (p, k) { if (k) x.lineTo(p.x, p.y); else x.moveTo(p.x, p.y); }); abajo.slice().reverse().forEach(function (p) { x.lineTo(p.x, p.y + 22); }); x.closePath();
        x.fillStyle = "rgba(102,217,232,0.55)"; x.fill(); x.strokeStyle = "rgba(12,133,153,0.7)"; x.lineWidth = 2; x.stroke();
        [arriba, mitad].forEach(function (l, k) { x.strokeStyle = k ? "rgba(255,255,255,0.75)" : "rgba(255,255,255,0.9)"; x.lineWidth = k ? 4 : 7; x.beginPath(); l.forEach(function (p, q) { if (q) x.lineTo(p.x, p.y); else x.moveTo(p.x, p.y); }); x.stroke(); });
        x.strokeStyle = "rgba(255,255,255,0.5)"; x.lineWidth = 3;
        for (s = 0.1; s < 1; s += 0.18) { var q1 = bez(T.testigo, s), q2 = bez(T.prueba, s); x.beginPath(); x.moveTo(q1.x + 30, q1.y - 40); x.lineTo(q2.x - 10, q2.y + 34); x.stroke(); }
        // patas del tobogán
        [0.35, 0.7].forEach(function (k) { var p = bez(T.prueba, k); x.fillStyle = "rgba(173,181,189,0.85)"; x.fillRect(p.x - 7, p.y + 60, 14, 640 - p.y - 50); });
        // plataforma de lanzamiento (arriba a la izquierda) y su compuerta
        x.fillStyle = "#dee2e6"; redondo(x, 186, 236, 130, 92, 14); x.fill(); x.strokeStyle = "#868e96"; x.lineWidth = 4; x.stroke();
        x.fillStyle = "#ced4da"; x.fillRect(196, 328, 110, 300); x.fillStyle = "rgba(0,0,0,0.08)"; x.fillRect(196, 328, 24, 300);
        // riel de la palanca
        var pl = T.palanca;
        redondo(x, pl.x - 14, pl.y0 - 10, 28, pl.y1 - pl.y0 + 20, 14); x.fillStyle = "#495057"; x.fill();
        x.fillStyle = "#343a40"; x.fillRect(pl.x - 4, pl.y0, 8, pl.y1 - pl.y0);
        x.fillStyle = "#adb5bd"; redondo(x, pl.x - 34, pl.y1 + 6, 68, 22, 8); x.fill();
        // tubo del ascensor
        var as = T.ascensor;
        x.fillStyle = "rgba(255,255,255,0.3)"; redondo(x, as.x - 42, as.y0 - 20, 84, as.y1 - as.y0 + 50, 40); x.fill();
        x.strokeStyle = "rgba(255,255,255,0.85)"; x.lineWidth = 4; x.stroke();
        x.fillStyle = "#adb5bd"; redondo(x, as.x - 50, as.y1 + 22, 100, 22, 8); x.fill();
        // plataforma de espera
        x.fillStyle = "#e9ecef"; redondo(x, 208, 650, 520, 40, 18); x.fill(); x.strokeStyle = "#adb5bd"; x.lineWidth = 3; x.stroke();
        // medidor de deslizamiento: tubo horizontal con 5 marcas
        var md = T.medidor;
        redondo(x, md.x0 - 10, md.y - 18, md.x1 - md.x0 + 20, 36, 18); x.fillStyle = "rgba(255,255,255,0.55)"; x.fill(); x.strokeStyle = "#868e96"; x.lineWidth = 3; x.stroke();
        for (i = 1; i <= 5; i++) { var mx = md.x0 + (md.x1 - md.x0) * i / 5; x.strokeStyle = "#495057"; x.lineWidth = 3; x.beginPath(); x.moveTo(mx, md.y - 20); x.lineTo(mx, md.y - 10); x.stroke(); }
        // meta: dos cuencos de cristal
        [bez(T.testigo, 1), bez(T.prueba, 1)].forEach(function (p) { sombraSuelo(x, p.x + 30, p.y + 52, 66, 12, 0.3); x.fillStyle = "rgba(197,246,250,0.6)"; x.beginPath(); x.ellipse(p.x + 30, p.y + 34, 62, 18, 0, 0, Math.PI); x.fill(); x.strokeStyle = "#22b8cf"; x.lineWidth = 3; x.beginPath(); x.ellipse(p.x + 30, p.y + 30, 62, 16, 0, 0, 6.3); x.stroke(); });
        // primer plano: borde de mesa con matraces y un reloj de arena de juguete
        x.fillStyle = "#868e96"; redondo(x, 1100, 664, 200, 70, 10); x.fill();
        frasco(x, 1120, 664, "#ffc9de"); frasco(x, 1170, 664, "#b2f2bb");
        x.fillStyle = "#e67700"; x.fillRect(1226, 606, 30, 6); x.fillRect(1226, 656, 30, 6); x.fillStyle = "rgba(255,255,255,0.6)"; x.beginPath(); x.moveTo(1230, 612); x.lineTo(1252, 612); x.lineTo(1241, 634); x.lineTo(1252, 656); x.lineTo(1230, 656); x.lineTo(1241, 634); x.closePath(); x.fill();
        vineta(x, 0.18);
        return c;
    }

    /** La sala óptica: penumbra azulada, ventanas emplomadas, paneles reflectantes, espejos de marco plateado y estantes
     *  con lentes. Los haces, los prismas flotantes y los pedestales los dibuja la escena. */
    function fondoRayo() {
        var c = lienzo(W, H), x = c.getContext("2d"), R0 = L.rayo, i;
        x.fillStyle = degradado(x, 0, 0, 0, H, [[0, "#0b1d3a"], [0.6, "#13294b"], [1, "#0b1d3a"]]); x.fillRect(0, 0, W, H);
        // ventanas emplomadas
        [[420, 40], [1000, 40]].forEach(function (v) {
            x.save(); x.beginPath(); x.moveTo(v[0], v[1] + 150); x.lineTo(v[0], v[1] + 50); x.arc(v[0] + 70, v[1] + 50, 70, Math.PI, 0); x.lineTo(v[0] + 140, v[1] + 150); x.closePath(); x.clip();
            var cols = ["#4dabf7", "#b197fc", "#63e6be", "#ffd43b", "#ff8787"];
            for (var k = 0; k < 18; k++) { x.fillStyle = cols[k % 5]; x.globalAlpha = 0.35; x.fillRect(v[0] + (k % 6) * 24, v[1] + Math.floor(k / 6) * 52, 24, 52); }
            x.globalAlpha = 1; x.restore();
            x.strokeStyle = "#495057"; x.lineWidth = 6; x.beginPath(); x.moveTo(v[0], v[1] + 150); x.lineTo(v[0], v[1] + 50); x.arc(v[0] + 70, v[1] + 50, 70, Math.PI, 0); x.lineTo(v[0] + 140, v[1] + 150); x.closePath(); x.stroke();
            x.lineWidth = 3; for (k = 1; k < 6; k++) { x.beginPath(); x.moveTo(v[0] + k * 24, v[1] + 10); x.lineTo(v[0] + k * 24, v[1] + 150); x.stroke(); }
        });
        // paneles reflectantes de la pared del fondo (la escena los enciende)
        for (i = 0; i < 6; i++) { redondo(x, 330 + i * 150, R0.pared - 26 + 90, 110, 70, 8); x.fillStyle = "rgba(173,181,189,0.16)"; x.fill(); x.strokeStyle = "rgba(206,212,218,0.35)"; x.lineWidth = 2; x.stroke(); }
        // espejos mágicos de marco plateado
        [[640, 120], [1220, 300]].forEach(function (e) { x.fillStyle = "#adb5bd"; x.beginPath(); x.ellipse(e[0], e[1], 44, 58, 0, 0, 6.3); x.fill(); x.fillStyle = degradado(x, 0, e[1] - 50, 0, e[1] + 50, [[0, "#d0ebff"], [1, "#4c6ef5"]]); x.beginPath(); x.ellipse(e[0], e[1], 36, 50, 0, 0, 6.3); x.fill(); x.fillStyle = "rgba(255,255,255,0.4)"; x.beginPath(); x.ellipse(e[0] - 10, e[1] - 16, 8, 22, -0.4, 0, 6.3); x.fill(); });
        // estantes con lentes y lupas
        x.fillStyle = "#495057"; x.fillRect(20, 300, 90, 8); x.fillRect(20, 380, 90, 8);
        [[44, 286], [84, 286], [44, 366], [84, 366]].forEach(function (l, k) { x.strokeStyle = k % 2 ? "#fcc419" : "#adb5bd"; x.lineWidth = 4; x.beginPath(); x.arc(l[0], l[1] - 6, 12, 0, 6.3); x.stroke(); x.fillStyle = "rgba(165,216,255,0.35)"; x.fill(); });
        // piso oscuro pulido
        pisoPulido(x, 620, "#1c3a5e", "#0b1d3a");
        // columna del pedestal alto del modelo y columna del emisor
        var m = R0.modelo, em = R0.emisor;
        x.fillStyle = degradado(x, m.x - 40, 0, m.x + 40, 0, [[0, "#495057"], [0.5, "#adb5bd"], [1, "#495057"]]); x.fillRect(m.x - 30, m.y + 66, 60, 120);
        x.fillStyle = "#ced4da"; redondo(x, m.x - 60, m.y + 58, 120, 18, 8); x.fill();
        sombraSuelo(x, em.x, 640, 110, 16, 0.5);
        x.fillStyle = degradado(x, em.x - 40, 0, em.x + 40, 0, [[0, "#343a40"], [0.5, "#868e96"], [1, "#343a40"]]); x.fillRect(em.x - 34, em.y + 90, 68, 640 - em.y - 90);
        // el riel de luz
        var rl = R0.riel;
        redondo(x, rl.x0 - 20, rl.y - 12, rl.x1 - rl.x0 + 40, 24, 12); x.fillStyle = "#343a40"; x.fill(); x.strokeStyle = "#868e96"; x.lineWidth = 3; x.stroke();
        vineta(x, 0.5);
        return c;
    }

    /** El taller de la gran máquina pulidora: ladrillo claro, ventanas redondas de observación, tubos de brillo, estantes y
     *  luces azules y doradas. La máquina, la cinta, los discos y la repisa los dibuja la escena. */
    function fondoPulido() {
        var c = lienzo(W, H), x = c.getContext("2d"), i, j;
        x.fillStyle = degradado(x, 0, 0, 0, H, [[0, "#f1e3d3"], [1, "#e3cdb6"]]); x.fillRect(0, 0, W, H);
        for (j = 0; j < 16; j++) for (i = -1; i < 22; i++) { var bx = i * 64 + (j % 2) * 32, by = j * 34; x.fillStyle = ["rgba(201,120,80,0.10)", "rgba(201,120,80,0.16)", "rgba(255,255,255,0.10)"][(i * 7 + j * 3 + 21) % 3]; redondo(x, bx + 2, by + 2, 60, 30, 5); x.fill(); }
        // ventanas redondas de observación (máquinas girando al otro lado)
        [[560, 300], [1230, 300]].forEach(function (v) { x.fillStyle = "#868e96"; x.beginPath(); x.arc(v[0], v[1], 46, 0, 6.3); x.fill(); x.fillStyle = degradado(x, 0, v[1] - 40, 0, v[1] + 40, [[0, "#a5d8ff"], [1, "#4dabf7"]]); x.beginPath(); x.arc(v[0], v[1], 36, 0, 6.3); x.fill(); x.fillStyle = "rgba(255,255,255,0.4)"; x.beginPath(); x.arc(v[0] - 10, v[1] - 12, 9, 0, 6.3); x.fill(); });
        tuboPared(x, 40, 230, 560); tuboPared(x, 500, 20, 230);
        // repisa de las parejas pulidas (arriba a la izquierda)
        x.fillStyle = "#adb5bd"; x.fillRect(60, 186, 410, 12); x.fillStyle = "rgba(0,0,0,0.2)"; x.fillRect(60, 198, 410, 6);
        // piso
        pisoPulido(x, 650, "#ced4da", "#adb5bd");
        // pedestal del modelo y bandeja gemela
        var P2 = L.pulido, m = P2.modelo, b = P2.bandeja;
        sombraSuelo(x, m.x, 470, 80, 12, 0.35);
        x.fillStyle = degradado(x, m.x - 50, 0, m.x + 50, 0, [[0, "#ced4da"], [0.5, "#f8f9fa"], [1, "#adb5bd"]]); x.fillRect(m.x - 44, m.y + 64, 88, 400 - m.y + 60);
        x.fillStyle = "#e9ecef"; redondo(x, m.x - 62, m.y + 56, 124, 18, 8); x.fill();
        x.fillStyle = degradado(x, b.x - 50, 0, b.x + 50, 0, [[0, "#ced4da"], [0.5, "#f8f9fa"], [1, "#adb5bd"]]); x.fillRect(b.x - 40, b.y + 70, 80, 640 - b.y - 70);
        // caja de herramientas de Pulín
        x.fillStyle = "#e03131"; redondo(x, 380, 690, 110, 30, 6); x.fill(); x.fillStyle = "#c92a2a"; x.fillRect(380, 700, 110, 4);
        vineta(x, 0.18);
        return c;
    }

    /** La galería de cristal: columnas de cristal, arcos, vitrinas decorativas en las paredes, claraboya y piso pulido. */
    function fondoGaleria() {
        var c = lienzo(W, H), x = c.getContext("2d"), i;
        x.fillStyle = degradado(x, 0, 0, 0, H, [[0, "#e5dbff"], [0.55, "#f3f0ff"], [1, "#d0bfff"]]); x.fillRect(0, 0, W, H);
        // claraboya
        x.fillStyle = degradado(x, 0, 0, 0, 60, [[0, "#a5d8ff"], [1, "#e7f5ff"]]); x.beginPath(); x.ellipse(640, 0, 300, 60, 0, 0, Math.PI); x.fill();
        x.strokeStyle = "#adb5bd"; x.lineWidth = 5; x.beginPath(); x.ellipse(640, 0, 300, 60, 0, 0, Math.PI); x.stroke();
        for (i = -2; i <= 2; i++) { x.beginPath(); x.moveTo(640 + i * 110, 0); x.lineTo(640 + i * 96, 48 - Math.abs(i) * 8); x.stroke(); }
        // arcos y columnas de cristal (el brillo lo pone la escena)
        [40, 470, 810, 1240].forEach(function (cx) {
            x.fillStyle = "rgba(255,255,255,0.45)"; redondo(x, cx - 22, 120, 44, 520, 20); x.fill();
            x.strokeStyle = "rgba(151,117,250,0.6)"; x.lineWidth = 3; x.stroke();
            x.fillStyle = "rgba(255,255,255,0.7)"; x.fillRect(cx - 12, 132, 5, 490);
            x.fillStyle = "#ced4da"; redondo(x, cx - 32, 110, 64, 16, 6); x.fill(); redondo(x, cx - 32, 630, 64, 16, 6); x.fill();
        });
        x.strokeStyle = "rgba(151,117,250,0.35)"; x.lineWidth = 10;
        [[40, 470], [470, 810], [810, 1240]].forEach(function (a) { x.beginPath(); x.moveTo(a[0], 120); x.quadraticCurveTo((a[0] + a[1]) / 2, 40, a[1], 120); x.stroke(); });
        // vitrinas decorativas en las paredes (una corteza, un ovillo y una concha)
        [[255, 150, "corteza"], [640, 186, "ovillo"], [1025, 150, "concha"]].forEach(function (v) {
            redondo(x, v[0] - 40, v[1] - 40, 80, 70, 8); x.fillStyle = "rgba(255,255,255,0.5)"; x.fill(); x.strokeStyle = "#b197fc"; x.lineWidth = 3; x.stroke();
            if (v[2] === "corteza") { x.fillStyle = "#8d6340"; redondo(x, v[0] - 18, v[1] - 22, 36, 40, 6); x.fill(); x.strokeStyle = "#5c3a1a"; x.lineWidth = 2; for (var k = 0; k < 3; k++) { x.beginPath(); x.moveTo(v[0] - 10 + k * 10, v[1] - 20); x.lineTo(v[0] - 8 + k * 10, v[1] + 16); x.stroke(); } }
            else if (v[2] === "ovillo") { x.fillStyle = "#f783ac"; x.beginPath(); x.arc(v[0], v[1] - 2, 18, 0, 6.3); x.fill(); x.strokeStyle = "rgba(255,255,255,0.5)"; x.lineWidth = 2; x.beginPath(); x.arc(v[0], v[1] - 2, 11, 0.4, 2.8); x.stroke(); }
            else { x.fillStyle = "#ffd8a8"; x.beginPath(); x.moveTo(v[0], v[1] + 16); x.lineTo(v[0] - 22, v[1] - 10); x.quadraticCurveTo(v[0], v[1] - 30, v[0] + 22, v[1] - 10); x.closePath(); x.fill(); x.strokeStyle = "#e8590c"; x.lineWidth = 2; for (k = -2; k <= 2; k++) { x.beginPath(); x.moveTo(v[0], v[1] + 14); x.lineTo(v[0] + k * 9, v[1] - 16); x.stroke(); } }
        });
        pisoPulido(x, 600, "#d0bfff", "#9775fa");
        // la vitrina del modelo (abierta, a la izquierda): base y techo
        var G2 = L.galeria, m = G2.modelo, w = G2.ancho, h = G2.alto;
        sombraSuelo(x, m.x, m.y + h / 2 + 22, w * 0.6, 12, 0.35);
        x.fillStyle = "#ced4da"; redondo(x, m.x - w / 2 - 10, m.y + h / 2 - 6, w + 20, 24, 8); x.fill();
        x.fillStyle = "#adb5bd"; redondo(x, m.x - w / 2 - 10, m.y - h / 2 - 16, w + 20, 18, 8); x.fill();
        vineta(x, 0.15);
        return c;
    }


    // ------------------------------------------------------------------ la escena

    function Escena() { Phaser.Scene.call(this, { key: "pareja-vidrio" }); }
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

        this.lienzoTex("fondo-tobogan", fondoTobogan());
        this.lienzoTex("fondo-rayo", fondoRayo());
        this.lienzoTex("fondo-pulido", fondoPulido());
        this.lienzoTex("fondo-galeria", fondoGaleria());
        this.cameras.main.setBounds(0, 0, W, H);
        this.fondo = this.add.image(0, 0, "fondo-tobogan").setOrigin(0, 0).setDepth(0);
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
        // Pulín da una vuelta de patinaje y deja una estela de estrellitas
        for (var k = 0; k < 10; k++) { var a = k / 10 * Math.PI * 2; this.chispas(this.mota.x + Math.cos(a) * 34, y0 - 96 + Math.sin(a) * 12, 1, "estrellita", [DORADO, 0x74c0fc, 0xffffff], { vel: 6, g: 0, vida: 1.1, s: 0.26, add: true }); }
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
        var o = { id: id, grupo: f.grupo, nombre: f.nombre || id, cont: c, im: im, imS: im.scaleX, som: som, x0: x, y0: y, s: s, hecho: false, vivo: true, flota: false, ondula: ondula(id), ola: 0 };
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
            o.ola = 1;      // la tela ondula con fuerza un momento (la brisa la toma en update)
            this.chispas(x, y - 20, 7, f.tela ? "chispa" : "pelusa", [0xffffff, 0xfff0f6, 0xffc9de], { vel: 90, g: -60, vida: 1.1, s: 0.45, add: !!f.tela });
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
        if (!p) { this.hover = ((this.mec === "tobogan" || this.mec === "pulido") && this.entradaOn && !this.ocupado && !this.pausado) ? this.objEn(x, y, 85) : null; return; }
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

    // ================================================================== piezas del laboratorio comunes a las cuatro salas

    /** Decorado vivo de cada sala: cristales flotantes, burbujas en los tubos, prismas colgados con arcoíris en el piso y
     *  gotas que resbalan por las ventanas. Lento y con poco contraste en reposo; `M.fiesta` lo acelera. */
    var DECOR = {
        tobogan: { tubos: [{ x: 420, y0: 20, y1: 200 }, { x: 940, y0: 20, y1: 330 }], cris: [{ x: 340, y: 110 }, { x: 1110, y: 360 }, { x: 880, y: 420 }],
            prismas: [{ x: 560, y: 200, piso: 660 }, { x: 1180, y: 60, piso: 690 }], ventanas: [{ x0: 470, x1: 640, y0: 30, y1: 180 }, { x0: 690, x1: 860, y0: 30, y1: 180 }] },
        rayo: { tubos: [], cris: [{ x: 420, y: 250 }, { x: 1230, y: 160 }, { x: 760, y: 220 }], prismas: [{ x: 300, y: 40, piso: 660 }, { x: 880, y: 30, piso: 680 }], ventanas: [] },
        pulido: { tubos: [{ x: 40, y0: 230, y1: 560 }, { x: 500, y0: 20, y1: 230 }], cris: [{ x: 540, y: 330 }], prismas: [], ventanas: [] },
        galeria: { tubos: [], cris: [{ x: 300, y: 236 }, { x: 1190, y: 230 }], prismas: [{ x: 470, y: 60, piso: 660 }, { x: 810, y: 60, piso: 690 }], ventanas: [] }
    };
    var ARCOIRIS = [0xff8787, 0xffd43b, 0x69db7c, 0x4dabf7, 0xb197fc];

    P.decor = function (dt) {
        var D = DECOR[this.mec] || {}, g = this.gBase, top = this.gTop, t = this.t, M = this.M, self = this;
        var fiesta = M.fiesta || 0, vel = 1 + (M.tuboVel || 0) * 2.5 + fiesta * 3;
        top.clear();
        M.tTubo = (M.tTubo || 0) + dt * vel;
        (D.tubos || []).forEach(function (tb, k) {
            for (var i = 0; i < 5; i++) {
                var u = (M.tTubo * 0.12 + i / 5 + k * 0.37) % 1, y = tb.y1 - 14 - u * (tb.y1 - tb.y0 - 28);
                g.fillStyle(0xffffff, 0.55); g.fillCircle(tb.x + Math.sin(t * 3 + i) * 4, y, 3 + (i % 3));
            }
        });
        (D.cris || []).forEach(function (c, k) {
            var a = t * (0.6 + fiesta * 6) + k * 1.3, r = 22, w = Math.abs(Math.cos(a)) * r * 0.75 + 3, y = c.y + Math.sin(t * 1.2 + k) * 8;
            g.fillStyle(0x000000, 0.07); g.fillEllipse(c.x, c.y + 80, 40 - (y - c.y), 8);
            g.fillStyle(0xe3fafc, 0.75); g.fillTriangle(c.x, y - r, c.x - w, y, c.x + w, y);
            g.fillStyle(0x99e9f2, 0.75); g.fillTriangle(c.x, y + r, c.x - w, y, c.x + w, y);
            g.lineStyle(2, 0xffffff, 0.9); g.strokeTriangle(c.x, y - r, c.x - w, y, c.x + w, y); g.strokeTriangle(c.x, y + r, c.x - w, y, c.x + w, y);
            if (fiesta && Math.random() < 0.15) self.chispas(c.x, y, 1, "estrellita", [0xffffff, DORADO, 0x74c0fc], { vel: 80, g: 0, vida: 0.5, s: 0.25, add: true });
        });
        (D.prismas || []).forEach(function (pr, k) {
            g.lineStyle(2, 0xadb5bd, 0.8); g.lineBetween(pr.x, 0, pr.x, pr.y - 16);
            var a = t * 0.5 + k, w = 12 + Math.cos(a) * 6;
            g.fillStyle(0xffffff, 0.6); g.fillTriangle(pr.x, pr.y - 16, pr.x - w, pr.y + 12, pr.x + w, pr.y + 12);
            ARCOIRIS.forEach(function (cc, i) { g.fillStyle(cc, 0.06 + fiesta * 0.12); g.fillEllipse(pr.x + Math.sin(t * 0.3 + k) * 60 + i * 16 - 32, pr.piso, 34, 10); });
        });
        (D.ventanas || []).forEach(function (v, k) {
            for (var i = 0; i < 2; i++) {
                var u = ((t * 0.07 + i * 0.5 + k * 0.3) % 1), x = lerp(v.x0 + 20, v.x1 - 20, (i * 0.6 + k * 0.3) % 1), y = lerp(v.y0, v.y1, u);
                g.lineStyle(2, 0xffffff, 0.35); g.lineBetween(x, Math.max(v.y0, y - 30), x, y); g.fillStyle(0xffffff, 0.8); g.fillCircle(x, y, 3);
            }
        });
        // el rayo que atraviesa al modelo en su presentación (§ 13.4, paso 4) y su abanico de colores en el piso
        var rp = M.rayoPres;
        if (rp && rp.t > 0) {
            var x0 = rp.x - 260, y0 = rp.y - 220, k2 = rp.t;
            top.lineStyle(10, 0xffffff, 0.25 * k2); top.lineBetween(x0, y0, rp.x, rp.y); top.lineStyle(3, 0xffffff, 0.9 * k2); top.lineBetween(x0, y0, rp.x, rp.y);
            ARCOIRIS.forEach(function (cc, i) { top.lineStyle(4, cc, 0.7 * k2); top.lineBetween(rp.x, rp.y, rp.x + 150 + i * 10, rp.y + 120 + i * 14); });
        }
    };

    /** Presentación del bloque de vidrio (§ 13.4): sube flotando, gira (tres caras que cambian de ancho), un rayo lo
     *  atraviesa y se abre en colores, y una gota resbala por su cara sin dejar rastro. `corta` la abrevia. */
    P.presentarVidrio = function (mod, corta) {
        var self = this, c = mod.cont, y0 = c.y, s = c.scale, M = this.M;
        sonar("portal");
        return this.tw({ targets: c, y: y0 - 34, duration: 480, ease: "Sine.easeOut" })
            .then(function () { return self.anim(corta ? 700 : 1300, function (t) { c.scaleX = s * (0.38 + 0.62 * Math.abs(Math.cos(t * Math.PI * (corta ? 1 : 2)))); }); })
            .then(function () {
                c.scaleX = s;
                M.rayoPres = { x: c.x, y: c.y, t: 0 };
                sonar("rayo");
                return self.anim(corta ? 500 : 900, function (t) { M.rayoPres.t = Math.sin(t * Math.PI); });
            })
            .then(function () { M.rayoPres = null; return self.gotaSobre(c.x, c.y, "resbala", 0.9); })
            .then(function () { self.motaSalta(1); return self.tw({ targets: c, y: y0, duration: 360, ease: "Sine.easeIn" }); });
    };

    /** Prueba de la gota: cae sobre (x, y) y resbala (pulido), se absorbe (blando) o se atasca en los granitos (aspero). */
    P.gotaSobre = function (x, y, tipo, s) {
        var self = this, k = s || 1, top = y - 56 * k;
        var gt = this.cosa(this.img("gota", x, top - 150, 0.5 * k).setDepth(48).setTint(0x74c0fc).setAlpha(0.95));
        return this.tw({ targets: gt, y: top, duration: 340, ease: "Quad.easeIn" }).then(function () {
            sonar("gota");
            if (tipo === "resbala") {
                return self.anim(700, function (t) { gt.x = x + 34 * k * t; gt.y = top + 120 * k * t * t; gt.scaleY = (0.5 * k / kz("gota")) * (1 + t * 0.4); })
                    .then(function () {
                        var b = self.img("brillo", x - 30, y, 0.5 * k).setDepth(47).setAlpha(0.8).setBlendMode(Phaser.BlendModes.ADD);
                        self.tw({ targets: b, x: x + 40, alpha: 0, duration: 500, onComplete: function () { b.destroy(); } });
                        sonar("gota");
                        return self.tw({ targets: gt, y: gt.y + 40, alpha: 0, duration: 300 });
                    }).then(function () { gt.destroy(); });
            }
            if (tipo === "absorbe") {
                var mancha = self.cosa(self.img("punto", x, top + 14 * k, 0.4 * k).setDepth(47).setTint(0x343a40).setAlpha(0));
                return Promise.all([
                    self.tw({ targets: gt, scale: 0.05, alpha: 0, y: top + 12 * k, duration: 600, ease: "Sine.easeIn" }),
                    self.tw({ targets: mancha, alpha: 0.35, scale: 2.4 * k / kz("punto"), duration: 600 })
                ]).then(function () { gt.destroy(); return self.tw({ targets: mancha, alpha: 0, duration: 1800 }); }).then(function () { mancha.destroy(); });
            }
            // atasca: se reparte en gotitas que se quedan entre los granitos
            gt.destroy();
            var gotitas = [[-24, 6], [-8, 14], [10, 4], [24, 16], [0, -4]].map(function (d) { return self.cosa(self.img("gota", x, top, 0.22 * k).setDepth(48).setTint(0x74c0fc)); });
            return Promise.all(gotitas.map(function (gg, i) { var d = [[-24, 6], [-8, 14], [10, 4], [24, 16], [0, -4]][i]; return self.tw({ targets: gg, x: x + d[0] * k, y: top + d[1] * k + 10, duration: 260, ease: "Back.easeOut" }); }))
                .then(function () { return sleep(1300); })
                .then(function () { return self.tw({ targets: gotitas, alpha: 0, duration: 500 }); })
                .then(function () { gotitas.forEach(function (gg) { gg.destroy(); }); });
        });
    };
    /** Tipo de gota según el grupo del objeto (la conducta sale del grupo, no de si es la respuesta). */
    function tipoGota(id) { var g = grupoVis(id); return g === "pulido" ? "resbala" : g === "blando" ? "absorbe" : "atasca"; }
    function grupoVis(id) { var f = ficha(id); return f.grupo === "demo" ? f.grupoVis : f.grupo; }
    /** En la demo, lo «correcto» es el objeto de práctica del grupo del modelo (la cuchara). */
    function demoOk(o) { var d = S.cfg.demo || {}; return grupoVis(o.id) === grupoVis(d.modelo || "bloqueVidrio"); }

    /** Portal de vidrio: aro de cristal tallado con un velo de luz que ondula; `cuartos` lo enciende por partes. */
    function portalV(g, f, x, y, r, t, o) {
        o = o || {};
        var abre = o.abre || 0, giro = t * (0.6 + abre * 4);
        g.fillStyle(0xc5f6fa, 0.25 + abre * 0.3); g.fillEllipse(x, y, r * 1.5, r * 2);
        for (var k = 0; k < 5; k++) {
            var yy = y - r * 0.7 + k * r * 0.35, an = r * 0.7 * Math.sqrt(Math.max(0, 1 - Math.pow((yy - y) / r, 2))), pts = [];
            for (var s = -1; s <= 1.001; s += 0.25) pts.push({ x: x + s * an, y: yy + Math.sin(s * 5 + t * 2.4 + k) * (3 + abre * 6) });
            g.lineStyle(2, 0xffffff, 0.4); g.strokePoints(pts, false);
        }
        g.lineStyle(8, 0x99e9f2, 0.9); g.strokeEllipse(x, y, r * 1.5 + 8, r * 2 + 8);
        g.lineStyle(3, 0xffffff, 0.9); g.strokeEllipse(x, y, r * 1.5 - 4, r * 2 - 4);
        var q = o.cuartos;
        if (q != null) for (var c = 0; c < 4; c++) {
            var a0 = -Math.PI / 2 + c * Math.PI / 2;
            f.lineStyle(9, c < q ? DORADO : 0xffffff, c < q ? 0.95 : 0.2); f.beginPath(); f.arc(x, y, r * 1.12, a0 + 0.08, a0 + Math.PI / 2 - 0.08); f.strokePath();
        }
        for (var i = 0; i < 6; i++) { var a = giro + i * Math.PI / 3; f.fillStyle(i % 2 ? DORADO : 0xffffff, 0.85); f.fillCircle(x + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 1.12, 3 + abre * 3); }
        if (o.no) { f.lineStyle(5, 0xffffff, 0.7 * o.no); f.beginPath(); f.arc(x, y, r * (0.5 + (1 - o.no) * 0.4), 0.3, Math.PI * 1.6); f.strokePath(); }
        if (abre) { f.fillStyle(0xffffff, 0.15 * abre); f.fillEllipse(x, y, r * 1.3, r * 1.8); }
    }
    /** Pulín patina un trecho por el piso pulido y deja una estela brillante. */
    P.motaPatina = function (x, ms) {
        if (!this.mota.visible) return Promise.resolve();
        var self = this, b = this.motaBase, x0 = this.mota.x;
        this.mota.setFlipX(x < x0);
        this.mota.__tw = true;
        return this.anim(ms || 900, function (t) {
            self.mota.x = lerp(x0, x, t); self.mota.angle = Math.sin(t * Math.PI * 4) * 6;
            if (Math.random() < 0.3) self.chispas(self.mota.x, b.y, 1, "estrellita", [0xffffff, 0x74c0fc], { vel: 20, g: 0, vida: 0.5, s: 0.2, add: true });
        }).then(function () { self.mota.__tw = false; self.mota.angle = 0; b.x = x; });
    };

    /** Medallón de práctica (demo): aparece y se desvanece sin ir al contador. */
    P.insigniaPractica = function (x, y) {
        var im = this.cosa(this.img("insignia", x, y, 0.2).setDepth(88).setAlpha(0.9)), self = this;
        return this.tw({ targets: im, scale: 0.7 / kz("insignia"), duration: 300, ease: "Back.easeOut" }).then(function () { return self.tw({ targets: im, alpha: 0, y: y - 40, duration: 700, delay: 300 }); });
    };

    // ================================================================== ACTIVIDAD 1: el Tobogán de las Superficies Pulidas (la prueba es la elección)

    /** Cómo baja un objeto por el carril de prueba: del grupo (lo pulido siempre llega), afinado por `ficha.deslizar`. */
    function estiloDe(id) {
        var f = ficha(id), d = f.deslizar || {}, g = grupoVis(id);
        var est = g === "pulido" ? (d.estilo === "rueda" ? "rueda" : "resbala") : (d.estilo || (g === "blando" ? "frena" : "saltitos"));
        if (g !== "pulido" && (est === "resbala" || est === "rueda")) est = g === "blando" ? "frena" : "saltitos";
        return { estilo: est, tramos: g === "pulido" ? 5 : clamp(Number(d.tramos) || 2, 1, 4) };
    }
    function palY(M) { var pl = L.tobogan.palanca; return pl.y0 + 20 + (M.pal || 0) * 150; }
    P.montarTobogan = function () {
        this.M = { pal: 0, sel: null, modelo: null, luces: { m: 0, p: 0 }, med: { m: 0, p: 0 }, abre: 0, oro: 0, portal: 0, no: 0, tGota: 0, gotaPista: null, burbuja: null, carrera: false, cojines: L.tobogan.espera[3] };
        this.ponerMota(L.tobogan.mota, 0.36);
    };
    P.ponerTobogan = function (r) {
        var self = this, M = this.M, T = L.tobogan, n = r.opciones.length, pos = T.espera[n] || T.espera[3], p0 = bez(T.testigo, 0);
        M.cojines = pos; M.sel = null; M.pal = 0; M.luces = { m: 0, p: 0 }; M.med = { m: 0, p: 0 }; M.carrera = false;
        var mod = this.crearObj(r.modelo, p0.x, p0.y - 6, T.escala); mod.modelo = true;
        M.modelo = mod;
        mod.cont.setAlpha(0).setScale(0.05);
        sonar("ascensor");
        var lista = r.opciones.map(function (id, k) { var o = self.crearObj(id, pos[k].x, pos[k].y, 0.46); o.espera = true; o.k = k; return o; });
        lista.forEach(function (o) { o.cont.setAlpha(0); });
        return this.tw({ targets: mod.cont, alpha: 1, scale: T.escala, duration: 520, ease: "Back.easeOut" }).then(function () {
            if (S.i !== 0) return;
            // el bloque de vidrio se presenta y baja solo por su carril (la demostración del vidrio, § 13.5)
            return self.presentarVidrio(mod, S.a !== 0 || !!self.yaPresentado).then(function () { self.yaPresentado = true; return self.carreraSola(mod); });
        }).then(function () { lista.forEach(function (o) { o.cont.setAlpha(1); }); return self.entranObjs(lista); });
    };
    /** El modelo baja solo por su carril, enciende las luces, llena la línea dorada del medidor y el ascensor lo sube. */
    P.carreraSola = function (mod) {
        var self = this, M = this.M, T = L.tobogan, ms = Number(S.act.carreraMs) || 2200;
        M.abre = 1; M.tuboVel = 1; sonar("deslizar");
        return this.anim(ms, function (t) { var s = Math.pow(t, 1.5), p = bez(T.testigo, s); mod.cont.setPosition(p.x, p.y - 6); M.luces.m = s; M.med.m = s; if (Math.random() < 0.3) self.chispas(p.x, p.y, 1, "estrellita", [0xffffff, 0x74c0fc], { vel: 30, g: 0, vida: 0.5, s: 0.22, add: true }); }, "Linear")
            .then(function () { M.abre = 0; M.tuboVel = 0; return sleep(400); })
            .then(function () { return self.volverModelo(mod); })
            .then(function () { M.luces.m = 0; });
    };
    /** La burbuja del ascensor devuelve el modelo a la plataforma de lanzamiento. */
    P.volverModelo = function (mod) {
        var self = this, T = L.tobogan, p0 = bez(T.testigo, 0), x0 = mod.cont.x, y0 = mod.cont.y;
        this.M.burbujaM = mod;
        sonar("ascensor");
        return this.anim(900, function (t) { mod.cont.x = lerp(x0, p0.x, t); mod.cont.y = lerp(y0, p0.y - 6, t) - Math.sin(t * Math.PI) * 140; }, "Sine.easeInOut")
            .then(function () { self.M.burbujaM = null; mod.cont.setAngle(0).setScale(T.escala); });
    };
    GESTOS.tobogan = {
        bajar: function (x, y, p) {
            var M = this.M, pl = L.tobogan.palanca;
            if (dist(x, y, pl.x, palY(M)) < 72 || (Math.abs(x - pl.x) < 60 && y > pl.y0 - 30 && y < pl.y1 + 30)) {
                if (!M.sel || M.carrera) { this.duda(pl.x + 60, pl.y0 + 40); sonar("bip"); return; }
                p.palanca = true; p.pal0 = M.pal; sonar("agarrar");
                return;
            }
            var o = this.objEn(x, y, 95, function (k) { return k.espera; });
            if (o) { p.o = o; this.motaMira(x); }
        },
        mover: function (x, y, p) {
            var M = this.M;
            if (!p.palanca) return;
            M.pal = clamp(p.pal0 + (y - p.y0) / 150, 0, 1);
            // pasada la mitad del recorrido (90 px) encaja sola hasta abajo
            if (M.pal >= (Number(S.act.palancaPx) || 90) / 150) { p.palanca = false; this.soltarPalanca(); }
        },
        subir: function (x, y, p) {
            var M = this.M;
            if (p.palanca) {
                p.palanca = false;
                if (M.pal >= 0.5) return this.soltarPalanca();
                var a = M.pal; sonar("regreso");
                return this.anim(220, function (t) { M.pal = lerp(a, 0, t); });
            }
            if (p.o && p.mov < 40 && p.o.espera) return this.subirObjeto(p.o);
        }
    };
    /** Tocar un objeto: la burbuja del ascensor lo envuelve, lo sube y lo deja en el carril de prueba (si ya había otro,
     *  ese baja a su cojín). */
    P.subirObjeto = function (o) {
        var self = this, M = this.M, T = L.tobogan, as = T.ascensor, dst = bez(T.prueba, 0);
        this.ocupado = true;
        var previo = M.sel; M.sel = null;
        o.espera = false; o.cont.setDepth(36);
        M.burbuja = o;
        sonar("ascensor");
        return Promise.all([
            previo ? this.bajarObjeto(previo) : Promise.resolve(),
            this.tw({ targets: o.cont, x: as.x, y: as.y1 - 20, scale: 0.4, duration: 420, ease: "Sine.easeInOut" })
                .then(function () { return self.tw({ targets: o.cont, y: as.y0, duration: 700, ease: "Sine.easeInOut" }); })
                .then(function () { sonar("ascensor"); return self.tw({ targets: o.cont, x: dst.x, y: dst.y - 6, scale: T.escala, duration: 360, ease: "Back.easeOut" }); })
        ]).then(function () { M.burbuja = null; M.sel = o; return self.seleccionar(o); }).then(function () { self.ocupado = false; });
    };
    /** La burbuja devuelve un objeto a su cojín de la plataforma de espera. */
    P.bajarObjeto = function (o) {
        var self = this, M = this.M, as = L.tobogan.ascensor;
        M.burbuja2 = o;
        return this.tw({ targets: o.cont, x: as.x, y: as.y0, scale: 0.4, angle: 0, duration: 380, ease: "Sine.easeInOut" })
            .then(function () { return self.tw({ targets: o.cont, y: as.y1 - 20, duration: 600, ease: "Sine.easeInOut" }); })
            .then(function () { return self.tw({ targets: o.cont, x: o.x0, y: o.y0, scale: o.s, duration: 420, ease: "Back.easeOut" }); })
            .then(function () { if (M.burbuja2 === o) M.burbuja2 = null; o.espera = true; o.cont.setDepth(30); sonar("cojin"); });
    };
    /** La palanca encaja abajo: se abre la compuerta y empieza la carrera gemela. */
    P.soltarPalanca = function (demo) {
        var self = this, M = this.M, o = M.sel;
        if (!o || M.carrera) return Promise.resolve();
        this.ocupado = true; M.carrera = true;
        sonar("palanca");
        var a = M.pal;
        return this.anim(160, function (t) { M.pal = lerp(a, 1, t); }).then(function () { return self.jugadaTobogan(o, demo); });
    };
    P.jugadaTobogan = function (o, demo) {
        var self = this, M = this.M;
        return this.carrera(M.modelo, o).then(function () {
            M.sel = null;
            var ok = demo ? demoOk(o) : o.id === self.reto.pareja;
            if (ok) {
                o.hecho = true;
                var anim = self.aciertoTobogan(M.modelo, o, demo);
                if (!demo) self.jugo(o.id, anim);
                return anim;
            }
            if (!demo) self.jugo(o.id);
            return self.errorTobogan(o);
        });
    };
    /** Carrera gemela: el modelo baja por el carril testigo (≈2,2 s) y el objeto por el de prueba según su grupo. */
    P.carrera = function (mod, o) {
        var self = this, M = this.M, T = L.tobogan, ms = Number(S.act.carreraMs) || 2200, e = estiloDe(o.id), meta = e.tramos / 5, esc = T.escala;
        var dur = e.estilo === "aplasta" ? ms * 1.25 : ms, salto = -1, tic = 0;
        M.abre = 1; M.tuboVel = 1; M.luces = { m: 0, p: 0 }; M.med = { m: 0, p: 0 };
        sonar("deslizar");
        return this.anim(dur, function (t) {
            var tm = Math.min(1, t * dur / ms), sm = Math.pow(tm, 1.5), pm = bez(T.testigo, sm);
            mod.cont.setPosition(pm.x, pm.y - 6); M.luces.m = sm; M.med.m = sm;
            var sp = 0, dy = 0;
            if (e.estilo === "resbala" || e.estilo === "rueda") { sp = sm; if (e.estilo === "rueda") o.cont.angle = sm * 900; }
            else if (e.estilo === "frena") {
                var k1 = Math.min(1, t / 0.55); sp = meta * (1 - Math.pow(1 - k1, 2));
                if (t > 0.55) { var c1 = Math.sin(Math.min(1, (t - 0.55) * 3) * Math.PI / 2); o.cont.scaleY = esc * (1 - 0.18 * c1); o.cont.scaleX = esc * (1 + 0.1 * c1); }
            } else if (e.estilo === "aplasta") {
                sp = meta * Math.pow(Math.min(1, t / 0.85), 0.8);
                o.cont.scaleY = esc * (0.8 + 0.06 * Math.sin(t * 22)); o.cont.scaleX = esc * (1.18 - 0.05 * Math.sin(t * 22));
                if (Math.random() < 0.12) self.chispas(o.cont.x, o.cont.y, 1, "pelusa", [0xffffff, 0xfff0f6], { vel: 40, g: -30, vida: 1, s: 0.35 });
            } else if (e.estilo === "saltitos") {
                var nS = Math.max(2, Math.round(meta * 10)), u = Math.min(nS, t * nS * 1.25), kk = Math.floor(u), fr = u - kk;
                sp = meta * Math.min(1, (kk + (kk < nS ? fr * fr : 0)) / nS);
                if (kk < nS) dy = -Math.sin(fr * Math.PI) * 14;
                if (kk !== salto && kk < nS) { salto = kk; sonar("rasc"); self.chispas(o.cont.x, o.cont.y + 20, 4, "grano", [DORADO, 0xffc078, 0xffffff], { vel: 90, g: 260, vida: 0.5, s: 0.45 }); }
            } else {
                // traba: rueda torpe con golpecitos y se queda trabada, ladeada
                sp = meta * Math.min(1, Math.pow(t / 0.7, 0.9));
                o.cont.angle = t < 0.7 ? Math.sin(t * 30) * 12 : 12;
                tic += 1; if (tic % 14 === 0 && t < 0.7) { sonar("croc"); self.chispas(o.cont.x, o.cont.y + 20, 3, "grano", [0xadb5bd, 0xffffff], { vel: 80, g: 260, vida: 0.5, s: 0.4 }); }
            }
            var pp = bez(T.prueba, sp);
            o.cont.x = pp.x; o.cont.y = pp.y - 6 + dy;
            M.luces.p = sp; M.med.p = sp;
            if ((e.estilo === "resbala" || e.estilo === "rueda") && Math.random() < 0.35) self.chispas(pp.x, pp.y, 1, "estrellita", [0xffffff, 0x74c0fc, DORADO], { vel: 30, g: 0, vida: 0.5, s: 0.22, add: true });
        }, "Linear").then(function () { M.abre = 0; M.tuboVel = 0; });
    };
    /** Acierto: carril luminoso, llegan juntos, flotan al portal, una onda de luz los recorre, destellos e insignia. */
    P.aciertoTobogan = function (mod, o, demo) {
        var self = this, M = this.M, T = L.tobogan, pc = T.portal;
        M.oro = 1;
        sonar("ting");
        this.onda(mod.cont.x, mod.cont.y, 0xffffff, 1.2);
        var b = this.img("brillo", o.cont.x - 40, o.cont.y, 0.6).setDepth(47).setAlpha(0.9).setBlendMode(Phaser.BlendModes.ADD);
        this.tw({ targets: b, x: o.cont.x + 50, alpha: 0, duration: 520, onComplete: function () { b.destroy(); } });
        return sleep(450).then(function () {
            sonar("portal");
            return Promise.all([
                self.tw({ targets: mod.cont, x: pc.x - 44, y: pc.y - 14, scale: 0.3, angle: 0, duration: 900, ease: "Sine.easeInOut" }),
                self.tw({ targets: o.cont, x: pc.x + 44, y: pc.y - 14, scale: 0.3, angle: 0, duration: 900, ease: "Sine.easeInOut" })
            ]);
        }).then(function () {
            M.portal = 1;
            sonar("armonia");
            var ola = self.img("brillo", pc.x - 110, pc.y - 14, 0.7).setDepth(47).setAlpha(0.95).setBlendMode(Phaser.BlendModes.ADD);
            self.tw({ targets: ola, x: pc.x + 110, alpha: 0, duration: 700, onComplete: function () { ola.destroy(); } });
            self.chispas(pc.x, pc.y - 14, 26, "estrellita", [0xffffff, 0x74c0fc, DORADO], { vel: 260, g: 80, vida: 1.1, s: 0.42, add: true });
            self.destello(0xe3fafc, 0.3);
            return self.anim(800, function (t) { mod.cont.y = pc.y - 14 - Math.sin(t * Math.PI) * 18; o.cont.y = pc.y - 14 - Math.sin(t * Math.PI) * 18; });
        }).then(function () {
            return Promise.all([self.tw({ targets: [mod.cont, o.cont], scale: 0.02, alpha: 0, x: pc.x, duration: 380 }), demo ? self.insigniaPractica(pc.x, pc.y - 90) : self.insignia(pc.x, pc.y - 90)]);
        }).then(function () {
            M.fiesta = 1; self.motaGira(); sonar("deslizar");
            return sleep(900);
        }).then(function () { M.fiesta = 0; M.oro = 0; M.portal = 0; M.luces = { m: 0, p: 0 }; M.med = { m: 0, p: 0 }; var a = M.pal; M.carrera = false; return self.anim(260, function (t) { M.pal = lerp(a, 0, t); }); });
    };
    /** Error: el objeto hace lo de su grupo, el portal no se cierra, el modelo deja escapar su brillo y una gota resbala por
     *  su cara (pista visual), y la burbuja devuelve todo a su sitio. */
    P.errorTobogan = function (o) {
        var self = this, M = this.M, mod = M.modelo;
        sonar("ups");
        this.motaDuda();
        M.no = 1;
        this.anim(900, function (t) { M.no = 1 - t; });
        setTimeout(function () { if (escena && mod && mod.vivo) { self.explorar(mod, true); self.gotaSobre(mod.cont.x, mod.cont.y, "resbala", 0.7); } }, 350);
        return this.errorAnim(o).then(function () { return sleep(500); }).then(function () {
            o.cont.setScale(L.tobogan.escala).setAngle(0);
            M.burbuja = o;
            return Promise.all([self.bajarObjeto(o), self.volverModelo(mod)]);
        }).then(function () {
            M.burbuja = null;
            var a = M.pal, lm = M.med.p;
            return self.anim(300, function (t) { M.pal = lerp(a, 0, t); M.med.p = lerp(lm, 0, t); M.med.m = lerp(1, 0, t); M.luces = { m: 0, p: lerp(lm, 0, t) }; });
        }).then(function () { M.carrera = false; self.ocupado = false; });
    };
    P.salidaTobogan = function () {
        var self = this;
        sonar("ascensor");
        return Promise.all(this.objs.filter(function (o) { return o.vivo; }).map(function (o) { return self.tw({ targets: o.cont, y: o.cont.y + 60, alpha: 0, duration: 420 }); }));
    };
    P.dibujarTobogan = function (dt) {
        var M = this.M, T = L.tobogan, b = this.gBase, g = this.gObj, f = this.gFx, t = this.t, self = this;
        b.clear(); g.clear(); f.clear();
        this.decor(dt);
        // luces bajo el cristal: se encienden al paso de cada objeto (doradas en el carril de prueba con el acierto)
        ["testigo", "prueba"].forEach(function (lane) {
            var lv = lane === "testigo" ? M.luces.m : M.luces.p, col = M.oro && lane === "prueba" ? DORADO : 0x74c0fc;
            for (var i = 0; i < 12; i++) {
                var s = (i + 0.5) / 12, p = bez(T[lane], s), on = s <= lv + 0.001 || (M.fiesta && Math.sin(t * 10 - i) > 0);
                b.fillStyle(on ? col : 0xffffff, on ? 0.95 : 0.3); b.fillCircle(p.x, p.y + 28, on ? 6 : 4);
                if (on) { f.fillStyle(col, 0.18); f.fillCircle(p.x, p.y + 28, 14); }
            }
        });
        // en reposo, cada ≈4 s baja una gota por la pista y muestra cómo resbala lo liso
        M.tGota += dt;
        if (M.tGota > 4 && !M.carrera) { M.tGota = 0; M.gotaPista = { s: 0 }; }
        if (M.gotaPista) {
            M.gotaPista.s += dt * 0.42;
            var gp = bez(T.prueba, Math.min(1, M.gotaPista.s)), ga = bez(T.prueba, Math.max(0, M.gotaPista.s - 0.08));
            f.lineStyle(3, 0xffffff, 0.4); f.lineBetween(ga.x, ga.y + 10, gp.x, gp.y + 10);
            f.fillStyle(0xd0ebff, 0.95); f.fillCircle(gp.x, gp.y + 10, 5);
            if (M.gotaPista.s >= 1) M.gotaPista = null;
        }
        // compuerta de cristal de la plataforma de lanzamiento (sube al abrir)
        var cx = 318, ab = M.abre ? 1 : 0;
        M.comp = lerp(M.comp || 0, ab, 0.2);
        g.fillStyle(0xc5f6fa, 0.7); g.fillRoundedRect(cx - 8, 168 - M.comp * 90, 16, 150, 6);
        g.lineStyle(3, 0x15aabf, 0.9); g.strokeRoundedRect(cx - 8, 168 - M.comp * 90, 16, 150, 6);
        // la palanca: mango rojo y dorado de 90 px; una flecha late hacia abajo cuando hay un objeto listo
        var pl = T.palanca, hy = palY(M);
        g.lineStyle(12, 0xced4da, 1); g.lineBetween(pl.x, pl.y0 + 4, pl.x, hy);
        g.fillStyle(0x000000, 0.2); g.fillCircle(pl.x + 4, hy + 5, 45);
        g.fillStyle(0xe03131, 1); g.fillCircle(pl.x, hy, 45);
        g.lineStyle(7, DORADO, 1); g.strokeCircle(pl.x, hy, 41);
        g.fillStyle(0xffffff, 0.45); g.fillEllipse(pl.x - 14, hy - 16, 28, 14);
        if (M.sel && !M.carrera && !this.ocupado) {
            var fy = hy + 70 + Math.abs(Math.sin(t * 4)) * 14;
            f.fillStyle(DORADO, 0.95); f.fillTriangle(pl.x - 20, fy, pl.x + 20, fy, pl.x, fy + 24);
            f.lineStyle(3, 0xffffff, 0.9); f.strokeTriangle(pl.x - 20, fy, pl.x + 20, fy, pl.x, fy + 24);
        }
        // el ascensor de burbuja (respira en reposo; envuelve al objeto que sube o baja)
        var as = T.ascensor;
        [M.burbuja, M.burbuja2, M.burbujaM].forEach(function (bo) {
            if (!bo || !bo.vivo) return;
            f.fillStyle(0xe7f5ff, 0.22); f.fillCircle(bo.cont.x, bo.cont.y, 60); f.lineStyle(4, 0xffffff, 0.85); f.strokeCircle(bo.cont.x, bo.cont.y, 60);
            f.lineStyle(4, 0xffffff, 0.9); f.beginPath(); f.arc(bo.cont.x, bo.cont.y, 46, 3.6, 4.4); f.strokePath();
        });
        if (!M.burbuja && !M.burbuja2) { var rb = 30 + Math.sin(t * 2) * 3; f.lineStyle(3, 0xffffff, 0.7); f.strokeCircle(as.x, as.y1 - 8, rb); }
        // cojines de cristal esmerilado de la plataforma de espera
        (M.cojines || []).forEach(function (c) { b.fillStyle(0xf8f9fa, 0.95); b.fillEllipse(c.x, c.y + 58, 124, 30); b.lineStyle(3, 0xced4da, 1); b.strokeEllipse(c.x, c.y + 58, 124, 30); b.fillStyle(0xffffff, 0.6); b.fillEllipse(c.x - 24, c.y + 52, 44, 8); });
        // medidor de deslizamiento: luz azul del objeto de prueba y línea dorada del modelo
        var md = T.medidor, w = md.x1 - md.x0;
        if (M.med.p > 0.01) { f.fillStyle(0x4dabf7, 0.85); f.fillRoundedRect(md.x0 - 6, md.y - 11, Math.max(12, w * M.med.p + 6), 22, 11); }
        if (M.med.m > 0.01) { var gx = md.x0 + w * M.med.m; f.lineStyle(5, DORADO, 0.95); f.lineBetween(gx, md.y - 20, gx, md.y + 20); }
        // el portal de vidrio de la meta
        portalV(b, f, T.portal.x, T.portal.y, T.portal.r, t, { abre: M.portal || M.fiesta, no: M.no });
        // contorno blanco del objeto bajo el puntero (PC)
        if (this.hover && this.hover.vivo && this.hover.espera && !this.ocupado) { f.lineStyle(5, 0xffffff, 0.75); f.strokeCircle(this.hover.cont.x, this.hover.cont.y - 6, 70); }
    };
    P.celebrarTobogan = function () {
        var self = this, M = this.M, T = L.tobogan;
        sonar("fanfarria");
        M.fiesta = 1; M.portal = 1;
        this.destello(0xe3fafc, 0.4);
        // las cuatro parejas bajan juntas por la pista, en fila, con una ola de luz
        var ims = [];
        (S.parejas[S.a] || []).forEach(function (pr, k) {
            pr.forEach(function (id, j) {
                var im = self.cosa(self.img("obj-" + id, -100, -100, 0.28).setDepth(34));
                ims.push(im);
                var lane = j ? T.prueba : T.testigo;
                setTimeout(function () { if (!escena) return; sonar("deslizar"); self.anim(1600, function (t) { var p = bez(lane, Math.pow(t, 1.4)); im.setPosition(p.x, p.y - 6); }, "Linear").then(function () { self.tw({ targets: im, x: T.portal.x, y: T.portal.y, scale: 0.01, duration: 300 }); }); }, k * 420);
            });
        });
        var lluvia = setInterval(function () { if (escena) self.chispas(Math.random() * W, -20, 3, "estrellita", [0xffffff, 0x99e9f2, DORADO], { vel: 60, g: 120, vida: 3.5, s: 0.45, confeti: true, ang: Math.PI / 2, abre: 1 }); }, 110);
        this.motaGira();
        return sleep(3400).then(function () { clearInterval(lluvia); M.fiesta = 0; M.portal = 0; ims.forEach(function (im) { im.destroy(); }); });
    };

    // ================================================================== ACTIVIDAD 2: el Rayo de Luz Revelador (apuntar el prisma = elegir)

    function pedX(M, k) { return M.peds[k]; }
    /** Pedestal más cercano a x (o -1 si queda lejos). */
    function pedCerca(M, x, px) { var mejor = -1, d0 = px || 9999; M.peds.forEach(function (p, k) { var d = Math.abs(x - p); if (d < d0) { d0 = d; mejor = k; } }); return mejor; }
    P.montarRayo = function () {
        var R0 = L.rayo;
        this.M = { on: false, luz: 0, px: R0.riel.x0 + 30, enc: -1, peds: [], rayo: null, paneles: 0, puente: 0, fuerte: 0, apaga: 0, gira: 0 };
        this.prisma = this.cosa(this.img("prisma", this.M.px, R0.riel.y - 40, 0.8).setDepth(36));
        this.emisor = this.cosa(this.img("emisor", R0.emisor.x, R0.emisor.y, 0.9).setDepth(28));
        this.ponerMota(R0.mota, 0.34);
    };
    P.ponerRayo = function (r) {
        var self = this, M = this.M, R0 = L.rayo, n = r.opciones.length, xs = R0.ped[n] || R0.ped[3];
        M.peds = xs.slice(); M.enc = -1; M.rayo = null; M.paneles = 0; M.puente = 0; M.fuerte = 0;
        var mod = this.crearObj(r.modelo, R0.modelo.x, R0.modelo.y, 0.42); mod.modelo = true; M.modelo = mod;
        var lista = r.opciones.map(function (id, k) { var o = self.crearObj(id, xs[k], R0.objY, 0.4); o.k = k; o.ped = true; o.flota = true; return o; });
        // el prisma vuelve al principio del riel
        var p0 = R0.riel.x0 + 30;
        return this.anim(400, function (t) { M.px = lerp(M.px, p0, t); }).then(function () {
            return self.entranObjs([mod]);
        }).then(function () {
            if (S.i !== 0) return;
            return self.presentarVidrio(mod, S.a !== 0 || !!self.yaPresentado).then(function () { self.yaPresentado = true; });
        }).then(function () { return self.entranObjs(lista); });
    };
    function enEmisor(x, y) { var e = L.rayo.emisor; return dist(x, y, e.x, e.y) < 110; }
    function enPrisma(M, x, y) { return dist(x, y, M.px, L.rayo.riel.y - 40) < 90; }
    GESTOS.rayo = {
        bajar: function (x, y, p) {
            var M = this.M;
            if (enEmisor(x, y)) { p.emisor = true; return; }
            if (!M.on) { p.encender = true; return; }
            if (enPrisma(M, x, y) || (Math.abs(y - L.rayo.riel.y) < 60 && Math.abs(x - M.px) < 120)) { p.prisma = true; p.dx = M.px - x; M.enc = -1; sonar("agarrar"); return; }
            // tocar un pedestal (o el objeto) lleva el prisma hasta ahí
            var k = -1;
            M.peds.forEach(function (px, i) { if (Math.abs(x - px) < 80 && y > L.rayo.objY - 110) k = i; });
            if (k >= 0) p.ped = k;
        },
        mover: function (x, y, p) {
            var M = this.M, rl = L.rayo.riel;
            if (!p.prisma) return;
            // solo cuenta el movimiento horizontal
            M.px = clamp(x + p.dx, rl.x0 + 20, rl.x1 - 20);
            var k = pedCerca(M, M.px, 26);
            if (k >= 0 && M.enc !== k) { M.enc = k; M.px = M.peds[k]; this.apuntar(k); }
            else if (k < 0 && M.enc >= 0 && Math.abs(M.px - M.peds[M.enc]) > 40) M.enc = -1;
        },
        subir: function (x, y, p) {
            var M = this.M;
            if (p.emisor || p.encender) {
                if (!M.on) return this.encender();
                if (p.emisor && M.enc >= 0) return this.disparar();
                if (p.emisor) { sonar("bip"); this.duda(L.rayo.emisor.x + 60, L.rayo.emisor.y - 60); return this.senalarRiel(); }
                return;
            }
            if (p.prisma) {
                var k = pedCerca(M, M.px, Number(S.act.rielEncajePx) || 80);
                if (k >= 0) return this.llevarPrisma(k);
                return;
            }
            if (p.ped != null && p.mov < 40) return this.llevarPrisma(p.ped);
        }
    };
    /** Primer toque: el emisor se enciende con un zumbido suave y el rayo suave sale hacia el riel. */
    P.encender = function () {
        var M = this.M, self = this;
        if (M.on) return Promise.resolve();
        M.on = true; sonar("encender");
        this.onda(L.rayo.emisor.x, L.rayo.emisor.y - 40, 0xffe066, 1.4);
        return this.anim(500, function (t) { M.luz = t; }).then(function () { if (M.enc < 0) self.senalarRiel(); });
    };
    P.senalarRiel = function () { var self = this, M = this.M, y = L.rayo.riel.y - 40; this.onda(M.px, y, 0xffe066, 1.2); return sleep(250).then(function () { return self.tw({ targets: self.prisma, angle: 12, duration: 140, yoyo: true, repeat: 1 }); }); };
    /** El prisma se desliza hasta el pedestal k y encaja con un clic. */
    P.llevarPrisma = function (k) {
        var self = this, M = this.M, a = M.px, b = M.peds[k];
        if (!M.on) this.encender();
        return this.anim(Math.max(160, Math.abs(b - a) * 0.6), function (t) { M.px = lerp(a, b, t); }).then(function () { if (M.enc !== k) { M.enc = k; self.apuntar(k); } });
    };
    /** Prisma encajado bajo el pedestal k: clic, el rayo suave sube por el objeto y muestra cómo responde su superficie. */
    P.apuntar = function (k) {
        var M = this.M, o = this.objs.filter(function (q) { return q.vivo && q.ped && q.k === k && !q.hecho; })[0];
        sonar("led");
        this.tw({ targets: this.prisma, scaleY: this.prisma.scaleY * 0.9, duration: 80, yoyo: true });
        if (!o) return;
        M.rayo = { k: k, o: o, g: grupoVis(o.id), t: 0 };
        this.motaMira(o.cont.x);
        if (M.rayo.g === "pulido") sonar("ting"); else if (M.rayo.g === "blando") sonar("fluff"); else sonar("rasc");
        if (M.rayo.g === "aspero") this.chispas(o.cont.x, o.cont.y - 40, 6, "estrellita", [0xfff3bf, 0xffffff], { vel: 120, g: 60, vida: 0.4, s: 0.2, add: true });
    };
    /** Tocar el emisor con el prisma encajado: rayo fuerte al objeto apuntado. */
    P.disparar = function () {
        var M = this.M, self = this, k = M.enc, o = this.objs.filter(function (q) { return q.vivo && q.ped && q.k === k && !q.hecho; })[0];
        if (!o || this.ocupado) return Promise.resolve();
        return this.jugadaRayo(o, false);
    };
    P.jugadaRayo = function (o, demo) {
        var self = this, M = this.M;
        this.ocupado = true;
        sonar("rayo");
        M.fuerte = 0;
        return this.anim(420, function (t) { M.fuerte = t; }).then(function () {
            var ok = demo ? demoOk(o) : o.id === self.reto.pareja;
            if (ok) {
                o.hecho = true;
                var anim = self.aciertoRayo(M.modelo, o, demo);
                if (!demo) self.jugo(o.id, anim);
                return anim;
            }
            if (!demo) self.jugo(o.id);
            return self.errorRayo(o);
        });
    };
    /** Acierto: el rayo rebota limpio hasta el modelo, que baja flotando al lado; un puente de destellos los une y los
     *  paneles reflectantes se encienden en ola. */
    P.aciertoRayo = function (mod, o, demo) {
        var self = this, M = this.M;
        M.rebote = 1;
        sonar("prisma");
        this.chispas(o.cont.x, o.cont.y - 60, 16, "estrellita", [0xffffff, 0x74c0fc, DORADO], { vel: 200, g: 40, vida: 0.9, s: 0.35, add: true });
        return sleep(600).then(function () {
            M.rebote = 0;
            return self.tw({ targets: mod.cont, x: o.cont.x - 74, y: o.cont.y - 10, scale: 0.34, duration: 900, ease: "Sine.easeInOut" });
        }).then(function () {
            sonar("armonia");
            self.tw({ targets: o.cont, x: o.cont.x + 30, scale: 0.34, duration: 300 });
            return self.anim(900, function (t) { M.puente = t; M.paneles = t; });
        }).then(function () {
            self.destello(0xe7f5ff, 0.25);
            M.fiesta = 1; self.motaSalta(2);
            var x = (mod.cont.x + o.cont.x) / 2, y = o.cont.y - 80;
            return demo ? self.insigniaPractica(x, y) : self.insignia(x, y);
        }).then(function () { return sleep(500); }).then(function () {
            M.fiesta = 0; M.puente = 0; M.fuerte = 0; M.rayo = null; M.enc = -1;
            return Promise.all([self.tw({ targets: [mod.cont, o.cont], alpha: 0, scale: 0.05, y: 140, duration: 500 })]);
        }).then(function () { return self.anim(500, function (t) { M.paneles = 1 - t; }); });
    };
    /** Error: dos manchas de luz distintas lado a lado; el emisor baja su brillo un momento y vuelve. */
    P.errorRayo = function (o) {
        var self = this, M = this.M, mod = M.modelo;
        sonar("ups"); this.motaDuda(); sonar("duda");
        M.dosManchas = { x1: mod.cont.x, x2: o.cont.x, t: 0, gm: grupoVis(mod.id), go: grupoVis(o.id) };
        this.explorar(mod, true);
        return Promise.all([this.errorAnim(o), this.anim(1400, function (t) { M.dosManchas.t = Math.sin(t * Math.PI); M.apaga = Math.sin(t * Math.PI) * 0.7; })])
            .then(function () { M.dosManchas = null; M.apaga = 0; M.fuerte = 0; self.ocupado = false; });
    };
    P.salidaRayo = function () {
        var self = this;
        return Promise.all(this.objs.filter(function (o) { return o.vivo; }).map(function (o) { return self.tw({ targets: o.cont, y: o.cont.y - 40, alpha: 0, duration: 380 }); }));
    };
    /** Mancha de luz en el piso según el grupo (blanca y nítida en lo pulido, apagada en lo blando, rota en lo áspero). */
    function manchaLuz(f, x, y, g, a, t) {
        if (g === "pulido") { f.fillStyle(0xffffff, 0.75 * a); f.fillEllipse(x, y, 70, 18); ARCOIRIS.forEach(function (c, i) { f.fillStyle(c, 0.4 * a); f.fillEllipse(x + 60 + i * 14, y + 2, 16, 10); }); return; }
        if (g === "blando") { f.fillStyle(0xfff3bf, 0.18 * a); f.fillEllipse(x, y, 90, 24); return; }
        for (var i = 0; i < 9; i++) { f.fillStyle(0xfff3bf, 0.55 * a); f.fillCircle(x - 40 + (i * 37 % 80) + Math.sin(t * 9 + i) * 2, y - 8 + (i * 13 % 16), 3 + (i % 3)); }
    }
    P.dibujarRayo = function (dt) {
        var M = this.M, R0 = L.rayo, b = this.gBase, g = this.gObj, f = this.gFx, t = this.t, self = this, rl = R0.riel, em = R0.emisor;
        b.clear(); g.clear(); f.clear();
        this.decor(dt);
        var py = rl.y - 40;
        if (this.prisma) this.prisma.setPosition(M.px, py).setAngle(this.prisma.angle);
        // paneles reflectantes: se encienden en ola con el acierto
        for (var i = 0; i < 6; i++) { var on = M.paneles > i / 6 ? 1 : 0, cx = 385 + i * 150, cy = R0.pared + 99; if (on || M.fiesta) { f.fillStyle(i % 2 ? 0x74c0fc : DORADO, 0.35 + Math.sin(t * 6 + i) * 0.1); f.fillRoundedRect(cx - 55, cy - 35, 110, 70, 8); } }
        // pedestales de cristal (con la marca del encaje en el riel)
        M.peds.forEach(function (px, k) {
            b.fillStyle(0xffffff, 0.22); b.fillRoundedRect(px - 46, R0.objY + 60, 92, rl.y - R0.objY - 70, 10);
            b.lineStyle(3, 0x99e9f2, 0.8); b.strokeRoundedRect(px - 46, R0.objY + 60, 92, rl.y - R0.objY - 70, 10);
            b.fillStyle(0xe3fafc, 0.9); b.fillRoundedRect(px - 60, R0.objY + 52, 120, 16, 8);
            b.fillStyle(M.enc === k ? DORADO : 0x868e96, 1); b.fillCircle(px, rl.y, M.enc === k ? 9 : 6);
        });
        // el emisor: luz del frente
        var ef = M.on ? (1 - (M.apaga || 0)) : 0, ex = em.x + 40, ey = em.y - 46;
        f.fillStyle(0xfff3bf, 0.25 * ef + (M.on ? 0 : 0.08 * (0.5 + 0.5 * Math.sin(t * 3)))); f.fillCircle(ex, ey, 46);
        if (!M.on) { var pu = 0.6 + 0.4 * Math.sin(t * 4); f.lineStyle(4, DORADO, pu); f.strokeCircle(em.x, em.y, 90 + pu * 6); }
        // rayo suave: emisor → prisma (por el riel); prisma → arriba por el objeto apuntado
        if (M.on) {
            f.lineStyle(10, 0xfff3bf, 0.18 * ef); f.lineBetween(ex, ey, M.px, py); f.lineStyle(3, 0xffffff, 0.75 * ef); f.lineBetween(ex, ey, M.px, py);
            if (M.enc >= 0 && M.rayo) {
                var o = M.rayo.o, ox = o.cont.x, oy = o.cont.y, gr = M.rayo.g, fu = M.fuerte || 0;
                f.lineStyle(10 + fu * 16, 0xfff3bf, (0.2 + fu * 0.3) * ef); f.lineBetween(M.px, py, ox, oy + 40); f.lineStyle(3 + fu * 4, 0xffffff, 0.8 * ef); f.lineBetween(M.px, py, ox, oy + 40);
                if (gr === "pulido") {
                    // la luz atraviesa y sale limpia hacia arriba, con un abanico de colores
                    f.lineStyle(3, 0xffffff, 0.8 * ef); f.lineBetween(ox, oy - 40, ox - 20, oy - 170);
                    ARCOIRIS.forEach(function (c, i) { f.lineStyle(3, c, 0.6 * ef); f.lineBetween(ox, oy - 40, ox - 60 + i * 26, oy - 150); });
                    f.fillStyle(0xffffff, 0.35); f.fillCircle(ox, oy - 10, 40 + Math.sin(t * 8) * 4);
                } else if (gr === "blando") {
                    f.fillStyle(0xfff3bf, 0.12); f.fillCircle(ox, oy + 10, 50);
                } else {
                    for (var q = 0; q < 8; q++) { var a = q * 0.8 + t * 2; f.fillStyle(0xfff3bf, 0.7); f.fillCircle(ox + Math.cos(a) * (36 + q % 3 * 10), oy - 10 + Math.sin(a) * 30, 3); }
                }
                manchaLuz(f, ox, rl.y + 50, gr, ef, t);
            }
        }
        // rebote del acierto: el rayo vuelve limpio hasta el modelo
        if (M.rebote && M.rayo && M.modelo) { var mo = M.modelo.cont, oo = M.rayo.o.cont; f.lineStyle(14, 0xffffff, 0.3); f.lineBetween(oo.x, oo.y - 30, mo.x, mo.y); f.lineStyle(5, 0xffffff, 0.95); f.lineBetween(oo.x, oo.y - 30, mo.x, mo.y); }
        // puente de destellos entre la pareja
        if (M.puente && M.modelo && M.rayo) {
            var A = M.modelo.cont, B = M.rayo.o.cont;
            for (var s = 0; s <= 1.001; s += 0.1) { if (s > M.puente) break; var xx = lerp(A.x, B.x, s), yy = lerp(A.y, B.y, s) - 70 - Math.sin(s * Math.PI) * 50; f.fillStyle(s * 10 % 2 < 1 ? DORADO : 0xffffff, 0.95); f.fillCircle(xx, yy, 5 + Math.sin(t * 10 + s * 20) * 2); }
        }
        // error: dos manchas distintas lado a lado en el piso
        var dm = M.dosManchas;
        if (dm && dm.t > 0) { manchaLuz(f, 560, rl.y + 60, dm.gm, dm.t, t); manchaLuz(f, 760, rl.y + 60, dm.go, dm.t, t); }
        // el modelo también recibe un hilo de luz desde arriba
        if (M.modelo && M.modelo.vivo && M.on && !M.rebote) { f.fillStyle(0xffffff, 0.1 + 0.05 * Math.sin(t * 2)); f.fillEllipse(M.modelo.cont.x, M.modelo.cont.y, 140, 170); }
    };
    P.celebrarRayo = function () {
        var self = this, M = this.M;
        sonar("fanfarria");
        M.fiesta = 1; M.on = true; M.luz = 1;
        // el arcoíris recorre los paneles y las parejas aparecen en fila sobre los pedestales
        var ims = [];
        (S.parejas[S.a] || []).forEach(function (pr, k) {
            pr.forEach(function (id, j) { var im = self.cosa(self.img("obj-" + id, 470 + k * 210 + (j ? 40 : -40), 330, 0.01).setDepth(34)); ims.push(im); setTimeout(function () { if (escena) self.tw({ targets: im, scale: 0.28 / kz("obj-" + id), duration: 500, ease: "Back.easeOut" }); }, k * 300 + j * 120); });
        });
        var lluvia = setInterval(function () { if (escena) self.chispas(Math.random() * W, -20, 3, "estrellita", ARCOIRIS, { vel: 60, g: 120, vida: 3.5, s: 0.45, confeti: true, ang: Math.PI / 2, abre: 1 }); }, 110);
        this.anim(3200, function (t) { M.paneles = 0.5 + 0.5 * Math.sin(t * Math.PI * 6); ims.forEach(function (im, i) { im.y = 330 - Math.abs(Math.sin(t * Math.PI * 6 + i)) * 16; }); }, "Linear");
        this.motaGira();
        return sleep(3400).then(function () { clearInterval(lluvia); M.fiesta = 0; M.paneles = 0; ims.forEach(function (im) { im.destroy(); }); });
    };

    // ================================================================== ACTIVIDAD 3: el Taller de Pulido Mágico (golpecitos al disco = probar; arrastrar a la bandeja = elegir)

    function cercaBandeja(x, y) { var b = L.pulido.bandeja; return dist(x, y, b.x, b.y) < (Number(S.act.imanPx) || 150); }
    function discoEn(M, x, y) { var k = -1; (M.discos || []).forEach(function (d, i) { if (Math.abs(x - d.x) < 70 && Math.abs(y - L.pulido.discoY) < 50) k = i; }); return k; }
    function botonEn(M, x, y) { var k = -1; (M.discos || []).forEach(function (d, i) { if (Math.abs(x - d.x) < 60 && Math.abs(y - L.pulido.botonY) < 60) k = i; }); return k; }
    P.montarPulido = function () {
        this.M = { discos: [], repisaN: 0, brazo: { x: 900, y: 240, pinza: 0 }, cara: 0, inclina: 0, cinta: 0, giro: 0 };
        this.ponerMota(L.pulido.mota, 0.34);
    };
    P.ponerPulido = function (r) {
        var self = this, M = this.M, P2 = L.pulido, n = r.opciones.length, xs = P2.discos[n] || P2.discos[3];
        M.discos = xs.map(function (x) { return { x: x, cola: 0, pasadas: 0, giro: 0, vel: 0, efecto: null, marcas: [], brillo: 0, compr: 0 }; });
        var mod = this.crearObj(r.modelo, P2.modelo.x, P2.modelo.y, 0.42); mod.modelo = true; M.modelo = mod;
        var lista = r.opciones.map(function (id, k) { var o = self.crearObj(id, xs[k], P2.objY, 0.36); o.k = k; o.disco = true; return o; });
        M.cinta = 1;
        sonar("engranaje");
        return this.entranObjs([mod]).then(function () {
            if (S.i !== 0) return;
            return self.presentarVidrio(mod, S.a !== 0 || !!self.yaPresentado).then(function () { self.yaPresentado = true; });
        }).then(function () {
            // las opciones llegan por la cinta, desde la derecha
            lista.forEach(function (o) { o.cont.x = W + 120; });
            return Promise.all(lista.map(function (o, i) { return sleep(i * 160).then(function () { return self.tw({ targets: o.cont, x: o.x0, duration: 800, ease: "Sine.easeOut" }); }); }));
        }).then(function () { M.cinta = 0; });
    };
    GESTOS.pulido = {
        bajar: function (x, y, p) {
            var M = this.M;
            var o = this.objEn(x, y, 80, function (k) { return k.disco; });
            if (o) { p.o = o; p.dx = o.cont.x - x; p.dy = o.cont.y - y; return; }
            var k = discoEn(M, x, y); if (k < 0) k = botonEn(M, x, y);
            if (k >= 0) p.disco = k;
        },
        mover: function (x, y, p) {
            if (!p.o) return;
            if (p.mov > 20 && !p.arrastra) { p.arrastra = true; p.o.cont.setDepth(40); sonar("agarrar"); this.motaMira(x); }
            if (p.arrastra) { p.o.cont.x = x + p.dx; p.o.cont.y = y + p.dy; }
        },
        subir: function (x, y, p) {
            var o = p.o;
            if (p.disco != null) return this.pasada(p.disco);
            if (!o) return;
            if (!p.arrastra) return this.pasada(o.k);
            o.cont.setDepth(30);
            if (cercaBandeja(o.cont.x, o.cont.y)) return this.jugadaPulido(o, false);
            sonar("regreso");
            return this.tw({ targets: o.cont, x: o.x0, y: o.y0, duration: 380, ease: "Back.easeOut" });
        }
    };
    /** Un golpecito: una pasada más en la cola del disco (hasta 3 en espera). */
    P.pasada = function (k) {
        var d = this.M.discos[k];
        if (!d) return;
        if (d.cola >= 3 || d.pasadas >= 3) { sonar("bip"); this.onda(d.x, L.pulido.discoY, 0xffffff, 0.8); return; }
        d.cola++;
        sonar("pulir");
        if (!d.corriendo) this.correrDisco(k);
    };
    /** Consume la cola de pasadas del disco k, una por una (~0,7 s cada una). */
    P.correrDisco = function (k) {
        var self = this, M = this.M, d = M.discos[k], o = this.objs.filter(function (q) { return q.vivo && q.disco && q.k === k; })[0];
        if (!d || d.cola <= 0 || !o) { if (d) d.corriendo = false; return Promise.resolve(); }
        d.corriendo = true; d.cola--; d.pasadas++;
        var g = grupoVis(o.id), y0 = o.cont.y, s = o.s;
        d.vel = 1;
        var ef;
        if (g === "pulido") {
            // el reflejo crece con cada pasada; a la tercera aparece el de Pulín
            ef = this.anim(700, function (t) { d.brillo = (d.pasadas - 1 + t) / 3; o.cont.y = y0 - Math.sin(t * Math.PI) * 10; }).then(function () { sonar("ting"); self.chispas(o.cont.x, o.cont.y - 20, 6, "estrellita", [0xffffff, 0x74c0fc], { vel: 120, g: 0, vida: 0.6, s: 0.3, add: true }); });
        } else if (g === "blando") {
            sonar("squish");
            ef = this.anim(700, function (t) { var c = Math.sin(t * Math.PI); o.cont.scaleY = s * (1 - 0.3 * c); o.cont.scaleX = s * (1 + 0.15 * c); d.compr = Math.max(d.compr, c); })
                .then(function () { o.cont.setScale(s); self.chispas(o.cont.x, o.cont.y, 4, "burbuja", [0xffffff, 0xfff0f6], { vel: 60, g: -60, vida: 1, s: 0.4 }); });
        } else {
            sonar("rasc");
            ef = this.anim(700, function (t) { o.cont.angle = Math.sin(t * 40) * 4; if (Math.random() < 0.2) self.chispas(o.cont.x, o.cont.y + 30, 2, "grano", [0xadb5bd, DORADO, 0xffffff], { vel: 110, g: 280, vida: 0.5, s: 0.4 }); })
                .then(function () { o.cont.angle = 0; d.marcas.push({ a: Math.random() * 6.28, l: 14 + Math.random() * 14 }); });
        }
        return ef.then(function () { d.vel = 0; if (d.cola > 0) return self.correrDisco(k); d.corriendo = false; });
    };
    P.jugadaPulido = function (o, demo) {
        var self = this, M = this.M, b = L.pulido.bandeja;
        this.ocupado = true;
        sonar("iman");
        return this.tw({ targets: o.cont, x: b.x, y: b.y, duration: 260, ease: "Back.easeOut" }).then(function () {
            var ok = demo ? demoOk(o) : o.id === self.reto.pareja;
            if (ok) {
                o.hecho = true;
                var anim = self.aciertoPulido(M.modelo, o, demo);
                if (!demo) self.jugo(o.id, anim);
                return anim;
            }
            if (!demo) self.jugo(o.id);
            return self.errorPulido(o);
        });
    };
    /** Acierto: todos los discos giran a la vez, el modelo y el objeto brillan juntos y el brazo los lleva a la repisa. */
    P.aciertoPulido = function (mod, o, demo) {
        var self = this, M = this.M, P2 = L.pulido, slot = P2.repisa[Math.min(3, M.repisaN)];
        sonar("pulirAcierto");
        M.discos.forEach(function (d) { d.vel = 2; });
        M.cara = 1;
        this.onda(mod.cont.x, mod.cont.y, 0xffffff, 1.3); this.onda(o.cont.x, o.cont.y, 0xffffff, 1.3);
        var b1 = this.img("brillo", mod.cont.x - 50, mod.cont.y, 0.6).setDepth(47).setBlendMode(Phaser.BlendModes.ADD), b2 = this.img("brillo", o.cont.x - 50, o.cont.y, 0.6).setDepth(47).setBlendMode(Phaser.BlendModes.ADD);
        this.tw({ targets: b1, x: mod.cont.x + 50, alpha: 0, duration: 600, onComplete: function () { b1.destroy(); } });
        this.tw({ targets: b2, x: o.cont.x + 50, alpha: 0, duration: 600, onComplete: function () { b2.destroy(); } });
        return sleep(700).then(function () {
            // el brazo baja, toma la pareja y la deja en la repisa
            sonar("palanca");
            return self.anim(500, function (t) { M.brazo.x = lerp(900, (mod.cont.x + o.cont.x) / 2, t); M.brazo.y = lerp(240, o.cont.y - 60, t); });
        }).then(function () {
            M.brazo.pinza = 1;
            var x0 = M.brazo.x, y0 = M.brazo.y, mx = mod.cont.x, my = mod.cont.y, ox = o.cont.x, oy = o.cont.y;
            return self.anim(900, function (t) {
                M.brazo.x = lerp(x0, slot.x, t); M.brazo.y = lerp(y0, slot.y - 30, t) - Math.sin(t * Math.PI) * 60;
                mod.cont.x = lerp(mx, slot.x - 22, t); mod.cont.y = lerp(my, slot.y, t) - Math.sin(t * Math.PI) * 60; mod.cont.setScale(lerp(0.42, 0.2, t));
                o.cont.x = lerp(ox, slot.x + 22, t); o.cont.y = lerp(oy, slot.y, t) - Math.sin(t * Math.PI) * 60; o.cont.setScale(lerp(o.s, 0.2, t));
            });
        }).then(function () {
            M.brazo.pinza = 0;
            sonar("ting");
            if (!demo) { mod.repisa = true; o.repisa = true; M.repisaN++; }
            self.chispas(slot.x, slot.y, 14, "estrellita", [0xffffff, DORADO, 0x74c0fc], { vel: 160, g: 80, vida: 0.9, s: 0.35, add: true });
            M.fiesta = 1; self.motaSalta(2);
            return demo ? self.insigniaPractica(slot.x, slot.y - 60) : self.insignia(slot.x, slot.y - 60);
        }).then(function () {
            M.fiesta = 0; M.cara = 0;
            M.discos.forEach(function (d) { d.vel = 0; });
            if (demo) { self.quitarObj(mod); self.quitarObj(o); }
            return self.anim(500, function (t) { M.brazo.x = lerp(slot.x, 900, t); M.brazo.y = lerp(slot.y - 30, 240, t); });
        });
    };
    /** Error: la máquina repasa al modelo (brilla), ladea la carita y el brazo devuelve el objeto a su disco. */
    P.errorPulido = function (o) {
        var self = this, M = this.M, mod = M.modelo;
        sonar("desacuerdo"); this.motaDuda();
        M.cara = -1;
        this.anim(900, function (t) { M.inclina = Math.sin(t * Math.PI) * 0.25; });
        this.explorar(mod, true);
        return this.errorAnim(o).then(function () {
            sonar("palanca");
            var x0 = o.cont.x, y0 = o.cont.y;
            return self.anim(700, function (t) { M.brazo.x = lerp(x0, o.x0, t); M.brazo.y = lerp(y0, o.y0, t) - 60 - Math.sin(t * Math.PI) * 40; M.brazo.pinza = 1; o.cont.x = lerp(x0, o.x0, t); o.cont.y = lerp(y0, o.y0, t) - Math.sin(t * Math.PI) * 40; });
        }).then(function () { M.brazo.pinza = 0; M.cara = 0; return self.anim(400, function (t) { M.brazo.x = lerp(M.brazo.x, 900, t); M.brazo.y = lerp(M.brazo.y, 240, t); }); })
          .then(function () { self.ocupado = false; });
    };
    P.salidaPulido = function () {
        var self = this, M = this.M;
        M.cinta = 1; sonar("engranaje");
        return Promise.all(this.objs.filter(function (o) { return o.vivo && !o.repisa; }).map(function (o) { return self.tw({ targets: o.cont, x: -140, duration: 700, ease: "Sine.easeIn" }); })).then(function () { M.cinta = 0; });
    };
    P.dibujarPulido = function (dt) {
        var M = this.M, P2 = L.pulido, b = this.gBase, g = this.gObj, f = this.gFx, t = this.t, self = this, mq = P2.maquina;
        b.clear(); g.clear(); f.clear();
        this.decor(dt);
        M.giro += dt * (1 + (M.cinta ? 3 : 0) + (M.fiesta ? 4 : 0));
        // la gran máquina: cuerpo, engranajes, carita y chimeneas de brillo
        var inc = M.inclina || 0;
        b.fillStyle(0x000000, 0.12); b.fillRoundedRect(mq.x - 330, mq.y - 76, 680, 210, 30);
        b.fillStyle(0x4dabf7, 1); b.fillRoundedRect(mq.x - 340, mq.y - 90, 680, 200, 30);
        b.lineStyle(6, 0x1971c2, 1); b.strokeRoundedRect(mq.x - 340, mq.y - 90, 680, 200, 30);
        [[-260, 0, 46], [250, -10, 40], [-180, 60, 28]].forEach(function (e, i) {
            var ex = mq.x + e[0], ey = mq.y + e[1], r = e[2], a = M.giro * (i % 2 ? -1.2 : 1);
            b.fillStyle(DORADO, 1); b.fillCircle(ex, ey, r);
            for (var k = 0; k < 8; k++) { var aa = a + k * Math.PI / 4; b.fillRect(ex + Math.cos(aa) * r - 7, ey + Math.sin(aa) * r - 7, 14, 14); }
            b.fillStyle(0xe67700, 1); b.fillCircle(ex, ey, r * 0.35);
        });
        // carita (sonríe con el acierto; ladeada y con boca recta en el error)
        var fx = mq.x, fy = mq.y + 10;
        g.fillStyle(0xe7f5ff, 1); g.fillRoundedRect(fx - 110, fy - 60, 220, 120, 26);
        g.lineStyle(4, 0x1971c2, 1); g.strokeRoundedRect(fx - 110, fy - 60, 220, 120, 26);
        var parp = (Math.sin(t * 1.7) > 0.97) ? 0.2 : 1, ojo = 13;
        [-44, 44].forEach(function (dx, i) { var yy = fy - 14 + (i ? inc * 40 : -inc * 40); g.fillStyle(0x1c3a5e, 1); g.fillEllipse(fx + dx, yy, ojo * 2, ojo * 2 * parp); g.fillStyle(0xffffff, 1); g.fillCircle(fx + dx + 4, yy - 4, 4); });
        g.lineStyle(6, 0x1c3a5e, 1);
        if (M.cara > 0) { g.beginPath(); g.arc(fx, fy + 10, 30, 0.2, Math.PI - 0.2); g.strokePath(); }
        else if (M.cara < 0) g.lineBetween(fx - 26, fy + 28 + inc * 20, fx + 26, fy + 28 - inc * 20);
        else { g.beginPath(); g.arc(fx, fy + 16, 18, 0.4, Math.PI - 0.4); g.strokePath(); }
        // la cinta transportadora bajo los discos
        var cy = P2.discoY + 40;
        b.fillStyle(0x495057, 1); b.fillRoundedRect(560, cy - 14, 700, 28, 14);
        for (var i = 0; i < 18; i++) { var xx = 570 + ((i * 40 - M.giro * 60) % 700 + 700) % 700; b.fillStyle(0x868e96, 1); b.fillRect(xx, cy - 10, 18, 20); }
        // los discos pulidores (con su botón de 120 px) y lo que muestra cada uno
        (M.discos || []).forEach(function (d, k) {
            d.giro += dt * (2 + d.vel * 12);
            var x = d.x, y = P2.discoY;
            b.fillStyle(0x000000, 0.15); b.fillEllipse(x, y + 10, 140, 34);
            b.fillStyle(0xdee2e6, 1); b.fillEllipse(x, y, 140, 34);
            for (var r = 0; r < 6; r++) { var a = d.giro + r * Math.PI / 3; b.lineStyle(3, 0xadb5bd, 1); b.lineBetween(x, y, x + Math.cos(a) * 66, y + Math.sin(a) * 15); }
            b.lineStyle(4, 0x868e96, 1); b.strokeEllipse(x, y, 140, 34);
            // brazo pulidor que sube y baja sobre el disco al pulir
            var ab = d.vel ? Math.abs(Math.sin(t * 14)) * 12 : 0;
            g.fillStyle(0x868e96, 1); g.fillRect(x - 8, mq.y + 110, 16, P2.objY - mq.y - 190 + ab);
            g.fillStyle(0xf8f9fa, 1); g.fillRoundedRect(x - 34, P2.objY - 84 + ab, 68, 22, 10); g.lineStyle(3, 0xadb5bd, 1); g.strokeRoundedRect(x - 34, P2.objY - 84 + ab, 68, 22, 10);
            // botón grande (120 px) con los puntitos de las pasadas
            var by = P2.botonY, pres = d.vel ? 4 : 0;
            b.fillStyle(0x1971c2, 1); b.fillCircle(x, by + 6, 58);
            g.fillStyle(0x4dabf7, 1); g.fillCircle(x, by + pres, 56); g.lineStyle(5, 0xffffff, 0.9); g.strokeCircle(x, by + pres, 56);
            for (var q = 0; q < 3; q++) { g.fillStyle(q < d.pasadas ? DORADO : 0xffffff, q < d.pasadas ? 1 : 0.5); g.fillCircle(x - 26 + q * 26, by + pres + 16, 8); }
            // ícono de golpecito (mano estilizada: círculo con onda)
            g.lineStyle(4, 0xffffff, 1); g.strokeCircle(x, by + pres - 14, 12); g.beginPath(); g.arc(x, by + pres - 14, 22, 3.6, 5.8); g.strokePath();
            var o = self.objs.filter(function (q2) { return q2.vivo && q2.disco && q2.k === k && !q2.hecho; })[0];
            if (!o) return;
            if (d.brillo > 0) {
                // reflejo que crece: la superficie devuelve la luz y, a la tercera pasada, la cara de Pulín
                f.fillStyle(0xffffff, 0.25 * d.brillo); f.fillEllipse(o.cont.x, o.cont.y, 90 + d.brillo * 40, 100 + d.brillo * 40);
                f.lineStyle(3, 0xffffff, 0.8 * d.brillo); f.lineBetween(o.cont.x - 30, o.cont.y - 30, o.cont.x - 4, o.cont.y - 50);
                if (d.pasadas >= 3) { f.fillStyle(0x1c3a5e, 0.55); f.fillCircle(o.cont.x + 10, o.cont.y - 6, 12); f.fillStyle(0xffffff, 0.8); f.fillCircle(o.cont.x + 6, o.cont.y - 8, 3); f.fillCircle(o.cont.x + 14, o.cont.y - 8, 3); f.fillStyle(0xfd7e14, 0.8); f.fillTriangle(o.cont.x + 6, o.cont.y - 1, o.cont.x + 14, o.cont.y - 1, o.cont.x + 10, o.cont.y + 5); }
            }
            if (d.compr > 0) { d.compr = Math.max(0, d.compr - dt * 0.4); f.fillStyle(0xffc9de, 0.25 * d.compr); f.fillEllipse(o.cont.x, o.cont.y + 46, 110, 20); }
            d.marcas.forEach(function (m) { f.lineStyle(3, 0x495057, 0.65); f.lineBetween(o.cont.x + Math.cos(m.a) * 10, o.cont.y + Math.sin(m.a) * 10, o.cont.x + Math.cos(m.a) * (10 + m.l), o.cont.y + Math.sin(m.a) * (10 + m.l)); });
        });
        // bandeja gemela (el imán se enciende cuando un objeto se acerca)
        var bd = P2.bandeja, pt = this.puntero, cerca = pt && pt.arrastra && pt.o && cercaBandeja(pt.o.cont.x, pt.o.cont.y);
        b.fillStyle(0xe9ecef, 1); b.fillEllipse(bd.x, bd.y + 66, 150, 34); b.lineStyle(4, cerca ? DORADO : 0xadb5bd, 1); b.strokeEllipse(bd.x, bd.y + 66, 150, 34);
        f.lineStyle(4, cerca ? DORADO : 0xffffff, cerca ? 0.9 : 0.35 + 0.2 * Math.sin(t * 3)); f.strokeCircle(bd.x, bd.y, 74 + (cerca ? Math.sin(t * 10) * 4 : 0));
        // el brazo mecánico que reparte las parejas
        var br = M.brazo;
        g.lineStyle(14, 0x868e96, 1); g.lineBetween(mq.x - 100, mq.y + 110, br.x, br.y);
        g.fillStyle(0x495057, 1); g.fillCircle(br.x, br.y, 16);
        var ap = br.pinza ? 12 : 26;
        g.lineStyle(8, 0x495057, 1); g.lineBetween(br.x, br.y, br.x - ap, br.y + 30); g.lineBetween(br.x, br.y, br.x + ap, br.y + 30);
        // repisa: huecos marcados
        P2.repisa.forEach(function (s, k) { if (k >= M.repisaN) { b.lineStyle(3, 0xffffff, 0.6); b.strokeCircle(s.x, s.y + 8, 26); } });
        // contorno del objeto bajo el puntero (PC)
        if (this.hover && this.hover.vivo && this.hover.disco && !this.ocupado) { f.lineStyle(5, 0xffffff, 0.75); f.strokeCircle(this.hover.cont.x, this.hover.cont.y, 66); }
    };
    P.celebrarPulido = function () {
        var self = this, M = this.M;
        sonar("fanfarria");
        M.fiesta = 1; M.cara = 1;
        (M.discos || []).forEach(function (d) { d.vel = 2; });
        // las parejas de la repisa saltan por turno y brillan
        var rep = this.objs.filter(function (o) { return o.vivo && o.repisa; });
        rep.forEach(function (o, i) { setTimeout(function () { if (escena && o.vivo) { self.tw({ targets: o.cont, y: o.cont.y - 26, duration: 220, yoyo: true, repeat: 2 }); self.chispas(o.cont.x, o.cont.y, 6, "estrellita", [0xffffff, DORADO], { vel: 120, g: 60, vida: 0.7, s: 0.3, add: true }); } }, i * 180); });
        var lluvia = setInterval(function () { if (escena) self.chispas(Math.random() * W, -20, 3, "estrellita", [0xffffff, 0x74c0fc, DORADO], { vel: 60, g: 120, vida: 3.5, s: 0.45, confeti: true, ang: Math.PI / 2, abre: 1 }); }, 110);
        this.motaGira();
        return sleep(3400).then(function () { clearInterval(lluvia); M.fiesta = 0; M.cara = 0; (M.discos || []).forEach(function (d) { d.vel = 0; }); });
    };

    // ================================================================== ACTIVIDAD 4: la Galería de los Cristales Gemelos (abrir persianas = probar; llave de luz = elegir)

    function vitEn(M, x, y) { var G2 = L.galeria, k = -1; (M.vits || []).forEach(function (v, i) { if (Math.abs(x - v.x) < G2.ancho / 2 + 6 && Math.abs(y - G2.vitY) < G2.alto / 2 + 10) k = i; }); return k; }
    function enLlave(M, x, y) { return dist(x, y, M.llave.x, M.llave.y) < 80; }
    P.montarGaleria = function () {
        var G2 = L.galeria;
        this.M = { vits: [], cuartos: 0, llave: { x: G2.llave.x, y: G2.llave.y, lleva: false }, columnas: 0, haz: 0 };
        this.llaveIm = this.cosa(this.img("llave", G2.llave.x, G2.llave.y, 0.6).setDepth(42));
        this.ponerMota(G2.mota, 0.32);
    };
    P.ponerGaleria = function (r) {
        var self = this, M = this.M, G2 = L.galeria, n = r.opciones.length, xs = G2.vit[n] || G2.vit[3];
        M.vits = xs.map(function (x, k) { return { x: x, k: k, persiana: 1, abierta: false, brillo: 0, calido: 0 }; });
        M.llave.x = G2.llave.x; M.llave.y = G2.llave.y; M.llave.lleva = false;
        var mod = this.crearObj(r.modelo, G2.modelo.x, G2.vitY + 10, 0.42); mod.modelo = true; M.modelo = mod;
        r.opciones.forEach(function (id, k) { var o = self.crearObj(id, xs[k], G2.vitY + 16, 0.38); o.k = k; o.vit = true; o.cont.setDepth(29); });
        return this.entranObjs([mod]).then(function () {
            if (S.i !== 0) return;
            return self.presentarVidrio(mod, S.a !== 0 || !!self.yaPresentado).then(function () { self.yaPresentado = true; });
        }).then(function () { sonar("persiana"); return sleep(200); });
    };
    GESTOS.galeria = {
        bajar: function (x, y, p) {
            var M = this.M;
            if (enLlave(M, x, y)) { p.llave = true; p.dx = M.llave.x - x; p.dy = M.llave.y - y; M.llave.lleva = true; sonar("agarrar"); this.motaMira(x); return; }
            var k = vitEn(M, x, y);
            if (k < 0) return;
            p.vit = k; p.t0 = this.t;
            var v = M.vits[k];
            if (!v.abierta) p.largo = true;
        },
        mover: function (x, y, p) {
            var M = this.M;
            if (p.llave) { M.llave.x = x + p.dx; M.llave.y = y + p.dy; return; }
            if (p.vit == null) return;
            var v = M.vits[p.vit];
            if (v.abierta || v.abriendo) return;
            // deslizar hacia arriba sube la persiana; pasados 60 px se abre sola
            var sube = p.y0 - y;
            v.persiana = clamp(1 - sube / 214, 0.05, 1);
            if (sube > (Number(S.act.persianaPx) || 60)) { p.vit = null; this.abrirVitrina(v); }
        },
        subir: function (x, y, p) {
            var M = this.M;
            if (p.llave) {
                M.llave.lleva = false;
                var k = vitEn(M, M.llave.x, M.llave.y), v = k >= 0 ? M.vits[k] : null;
                if (k < 0) { M.vits.forEach(function (w, i) { if (w.abierta && dist(M.llave.x, M.llave.y, w.x, L.galeria.vitY) < (Number(S.act.imanPx) || 140)) { k = i; v = w; } }); }
                if (v && v.abierta) return this.jugadaGaleria(v, false);
                if (v && !v.abierta) { sonar("bip"); this.onda(v.x, L.galeria.vitY, 0xffffff, 1); }
                return this.volverLlave();
            }
            if (p.vit == null) return;
            var w2 = M.vits[p.vit];
            if (w2.abierta) { if (p.mov < 30) return this.gotear(w2); return; }
            if (!w2.abriendo && w2.persiana < 1) { var a = w2.persiana; this.anim(220, function (t) { w2.persiana = lerp(a, 1, t); }); }
        }
    };
    /** La persiana sube, el objeto queda a la vista y le cae una gota (resbala, se absorbe o se atasca). */
    P.abrirVitrina = function (v) {
        var self = this, a = v.persiana;
        if (v.abierta || v.abriendo) return Promise.resolve();
        v.abriendo = true;
        sonar("persiana");
        return this.anim(380, function (t) { v.persiana = lerp(a, 0, t); }).then(function () { v.abierta = true; v.abriendo = false; return self.gotear(v); });
    };
    P.gotear = function (v) {
        var o = this.objs.filter(function (q) { return q.vivo && q.vit && q.k === v.k; })[0];
        if (!o || v.goteando) return Promise.resolve();
        v.goteando = true;
        this.motaMira(o.cont.x);
        return this.gotaSobre(o.cont.x, o.cont.y, tipoGota(o.id), 0.7).then(function () { v.goteando = false; });
    };
    P.volverLlave = function () {
        var M = this.M, G2 = L.galeria, x0 = M.llave.x, y0 = M.llave.y;
        sonar("regreso");
        return this.anim(380, function (t) { M.llave.x = lerp(x0, G2.llave.x, t); M.llave.y = lerp(y0, G2.llave.y, t) - Math.sin(t * Math.PI) * 30; }, "Back.easeOut");
    };
    P.jugadaGaleria = function (v, demo) {
        var self = this, M = this.M, o = this.objs.filter(function (q) { return q.vivo && q.vit && q.k === v.k; })[0];
        if (!o) return this.volverLlave();
        this.ocupado = true;
        sonar("iman");
        var x0 = M.llave.x, y0 = M.llave.y;
        return this.anim(220, function (t) { M.llave.x = lerp(x0, v.x, t); M.llave.y = lerp(y0, L.galeria.vitY - 130, t); }).then(function () {
            var ok = demo ? demoOk(o) : o.id === self.reto.pareja;
            if (ok) {
                o.hecho = true;
                var anim = self.aciertoGaleria(M.modelo, o, v, demo);
                if (!demo) self.jugo(o.id, anim);
                return anim;
            }
            if (!demo) self.jugo(o.id);
            return self.errorGaleria(o, v);
        });
    };
    /** Acierto: las dos vitrinas brillan, un haz de luz las une y el modelo viaja por él hasta la vitrina elegida (quedan
     *  juntos); las columnas se encienden en cadena y el portal gana un cuarto. */
    P.aciertoGaleria = function (mod, o, v, demo) {
        var self = this, M = this.M, G2 = L.galeria;
        sonar("cristalGemelo");
        v.brillo = 1; M.brilloMod = 1;
        this.onda(o.cont.x, o.cont.y, 0xffffff, 1.4); this.onda(mod.cont.x, mod.cont.y, 0xffffff, 1.4);
        M.haz = 0;
        return this.anim(700, function (t) { M.haz = t; }).then(function () {
            var mx = mod.cont.x, my = mod.cont.y, ox = o.cont.x, ms = mod.cont.scale, os = o.cont.scale;
            sonar("deslizar");
            return self.anim(900, function (t) {
                mod.cont.x = lerp(mx, v.x - 36, t); mod.cont.y = lerp(my, G2.vitY + 16, t) - Math.sin(t * Math.PI) * 70; mod.cont.setScale(lerp(ms, 0.3, t));
                o.cont.x = lerp(ox, v.x + 36, t); o.cont.setScale(lerp(os, 0.3, t));
                if (Math.random() < 0.4) self.chispas(mod.cont.x, mod.cont.y, 1, "estrellita", [0xffffff, DORADO], { vel: 30, g: 0, vida: 0.5, s: 0.22, add: true });
            }, "Sine.easeInOut");
        }).then(function () {
            sonar("armonia");
            self.anim(900, function (t) { M.columnas = t; });
            if (!demo) M.cuartos = Math.min(4, M.cuartos + 1);
            self.chispas(G2.portal.x, G2.portal.y, 18, "estrellita", [0xffffff, DORADO, 0xb197fc], { vel: 220, g: 60, vida: 1, s: 0.38, add: true });
            self.destello(0xf3f0ff, 0.25);
            M.fiesta = 1;
            return Promise.all([self.motaPatina(W - 200, 900), demo ? self.insigniaPractica(G2.portal.x, G2.portal.y + 90) : self.insignia(G2.portal.x, G2.portal.y + 90)]);
        }).then(function () {
            M.fiesta = 0; M.haz = 0; M.brilloMod = 0;
            return Promise.all([self.motaPatina(L.galeria.mota.x, 700), self.volverLlave(), self.anim(500, function (t) { M.columnas = 1 - t; })]);
        });
    };
    /** Error: brillo cálido, gotas sobre los dos (el modelo la deja resbalar) y la llave vuelve a su sitio. */
    P.errorGaleria = function (o, v) {
        var self = this, M = this.M, mod = M.modelo;
        sonar("ups"); this.motaDuda();
        v.calido = 1;
        this.anim(1200, function (t) { v.calido = 1 - t; });
        return Promise.all([this.errorAnim(o), this.gotaSobre(mod.cont.x, mod.cont.y, "resbala", 0.7), sleep(300).then(function () { return self.gotaSobre(o.cont.x, o.cont.y, tipoGota(o.id), 0.7); })])
            .then(function () { return self.volverLlave(); }).then(function () { self.ocupado = false; });
    };
    P.salidaGaleria = function () {
        var self = this, M = this.M;
        sonar("persiana");
        (M.vits || []).forEach(function (v) { v.abierta = false; var a = v.persiana; self.anim(380, function (t) { v.persiana = lerp(a, 1, t); }); });
        return Promise.all(this.objs.filter(function (o) { return o.vivo; }).map(function (o) { return self.tw({ targets: o.cont, alpha: 0, duration: 380 }); }));
    };
    function vitrina(b, g, f, x, y, w, h, v, t) {
        var per = v ? v.persiana : 0;
        // caja de cristal
        b.fillStyle(0xffffff, 0.35); b.fillRoundedRect(x - w / 2, y - h / 2, w, h, 12);
        b.fillStyle(0xced4da, 1); b.fillRoundedRect(x - w / 2 - 10, y + h / 2 - 6, w + 20, 24, 8); b.fillStyle(0xadb5bd, 1); b.fillRoundedRect(x - w / 2 - 10, y - h / 2 - 16, w + 20, 18, 8);
        // persiana de lamas plateadas (de arriba hacia abajo según «per»)
        if (per > 0.01) {
            var alto = h * per;
            for (var i = 0; i * 18 < alto; i++) { var yy = y - h / 2 + i * 18; g.fillStyle(i % 2 ? 0xdee2e6 : 0xf1f3f5, 1); g.fillRect(x - w / 2 + 4, yy, w - 8, Math.min(16, alto - i * 18)); }
            g.lineStyle(2, 0xadb5bd, 1); g.strokeRect(x - w / 2 + 4, y - h / 2, w - 8, alto);
            // tirador y flecha hacia arriba que invita a deslizar
            g.fillStyle(0x7048e8, 1); g.fillRoundedRect(x - 26, y - h / 2 + alto - 14, 52, 14, 7);
            if (per > 0.9) { var fy = y + 20 - Math.abs(Math.sin(t * 3 + x)) * 14; f.fillStyle(0x7048e8, 0.75); f.fillTriangle(x - 16, fy, x + 16, fy, x, fy - 22); }
        }
        g.lineStyle(4, 0xb197fc, 0.9); g.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 12);
        g.lineStyle(3, 0xffffff, 0.6); g.lineBetween(x - w / 2 + 14, y - h / 2 + 14, x - w / 2 + 14, y + h / 2 - 20);
    }
    P.dibujarGaleria = function (dt) {
        var M = this.M, G2 = L.galeria, b = this.gBase, g = this.gObj, f = this.gFx, t = this.t, self = this, w = G2.ancho, h = G2.alto;
        b.clear(); g.clear(); f.clear();
        this.decor(dt);
        // brillo de las columnas (en cadena con el acierto)
        [40, 470, 810, 1240].forEach(function (cx, i) { var on = M.columnas > i / 4 ? 1 : 0; if (on || M.fiesta) { f.fillStyle(i % 2 ? DORADO : 0xb197fc, 0.25); f.fillRoundedRect(cx - 22, 120, 44, 520, 20); } });
        // vitrina del modelo (siempre abierta) con su resplandor
        vitrina(b, g, f, G2.modelo.x, G2.vitY, w, h, null, t);
        if (M.brilloMod) { f.fillStyle(0xffffff, 0.3); f.fillRoundedRect(G2.modelo.x - w / 2, G2.vitY - h / 2, w, h, 12); }
        (M.vits || []).forEach(function (v) {
            var x = v.x;
            vitrina(b, g, f, x, G2.vitY, w, h, v, t);
            if (v.brillo) { f.fillStyle(0xffffff, 0.3); f.fillRoundedRect(x - w / 2, G2.vitY - h / 2, w, h, 12); }
            if (v.calido > 0) { f.fillStyle(0xffa94d, 0.3 * v.calido); f.fillRoundedRect(x - w / 2, G2.vitY - h / 2, w, h, 12); }
            // la persiana tapa al objeto: se lo oculta mientras esté cerrada
            var o = self.objs.filter(function (q) { return q.vivo && q.vit && q.k === v.k; })[0];
            if (o) { o.cont.setAlpha(v.persiana > 0.6 ? 0 : 1 - v.persiana / 0.6); o.cont.setDepth(v.persiana > 0.05 ? 24 : 29); }
        });
        // haz de luz entre las vitrinas gemelas
        if (M.haz && M.modelo) {
            var hv = (M.vits || []).filter(function (v) { return v.brillo; })[0];
            if (hv) { var xe = lerp(G2.modelo.x, hv.x, M.haz); f.lineStyle(16, 0xffffff, 0.3); f.lineBetween(G2.modelo.x, G2.vitY - 40, xe, G2.vitY - 40); f.lineStyle(5, DORADO, 0.95); f.lineBetween(G2.modelo.x, G2.vitY - 40, xe, G2.vitY - 40); }
        }
        // portal de cristal en cuartos
        portalV(b, f, G2.portal.x, G2.portal.y, 52, t, { abre: M.fiesta, cuartos: M.cuartos });
        // la llave de luz
        if (this.llaveIm) {
            var lv = M.llave, lib = !this.ocupado && (M.vits || []).some(function (v) { return v.abierta; });
            this.llaveIm.setPosition(lv.x, lv.y + (lv.lleva ? 0 : Math.sin(t * 2.4) * 5)).setAngle(lv.lleva ? 0 : Math.sin(t * 1.5) * 6);
            f.fillStyle(DORADO, lib ? 0.25 + 0.1 * Math.sin(t * 5) : 0.12); f.fillCircle(lv.x, lv.y - 30, 52);
        }
    };
    P.celebrarGaleria = function () {
        var self = this, M = this.M, G2 = L.galeria;
        sonar("fanfarria");
        M.fiesta = 1; M.cuartos = 4;
        // las vitrinas suben sus persianas a la vez y las parejas desfilan bajo el portal encendido
        (M.vits || []).forEach(function (v) { v.persiana = 0; });
        var ims = [];
        (S.parejas[S.a] || []).forEach(function (pr, k) {
            pr.forEach(function (id, j) { var im = self.cosa(self.img("obj-" + id, 380 + k * 170 + (j ? 34 : -34), 560, 0.01).setDepth(52)); ims.push(im); setTimeout(function () { if (escena) self.tw({ targets: im, scale: 0.26 / kz("obj-" + id), duration: 500, ease: "Back.easeOut" }); }, k * 260 + j * 120); });
        });
        var lluvia = setInterval(function () { if (escena) self.chispas(Math.random() * W, -20, 3, "estrellita", [0xffffff, 0xb197fc, DORADO], { vel: 60, g: 120, vida: 3.5, s: 0.45, confeti: true, ang: Math.PI / 2, abre: 1 }); }, 110);
        this.anim(3200, function (t) { M.columnas = 0.5 + 0.5 * Math.sin(t * Math.PI * 6); ims.forEach(function (im, i) { im.y = 560 - Math.abs(Math.sin(t * Math.PI * 6 + i)) * 16; }); }, "Linear");
        this.motaPatina(W - 200, 1400).then(function () { return self.motaPatina(G2.mota.x, 1200); });
        return sleep(3400).then(function () { clearInterval(lluvia); M.fiesta = 0; ims.forEach(function (im) { im.destroy(); }); });
    };

    var MONTAR = { tobogan: "montarTobogan", rayo: "montarRayo", pulido: "montarPulido", galeria: "montarGaleria" };
    var PONER = { tobogan: "ponerTobogan", rayo: "ponerRayo", pulido: "ponerPulido", galeria: "ponerGaleria" };
    var DIBUJAR = { tobogan: "dibujarTobogan", rayo: "dibujarRayo", pulido: "dibujarPulido", galeria: "dibujarGaleria" };
    var CELEBRAR = { tobogan: "celebrarTobogan", rayo: "celebrarRayo", pulido: "celebrarPulido", galeria: "celebrarGaleria" };
    var SALIDA = { tobogan: "salidaTobogan", rayo: "salidaRayo", pulido: "salidaPulido", galeria: "salidaGaleria" };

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
        var self = this, act = S.acts[a] || {}, mec = act.mecanica || "tobogan";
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
        if (a === 0) { S.partida.modelos = []; S.conjuntoAnterior = null; }
        var mec = (S.acts[a] || {}).mecanica || "tobogan";
        return this.escenario(a, this.mec != null && (this.mec !== mec || !!this.reto));
    };
    /** Empieza el reto i: retira lo del reto anterior, sortea y coloca lo nuevo. */
    P.cargarReto = function (i) {
        var self = this, act = S.act, mec = this.mec;
        this.entradaOn = false;
        var salida = this.reto ? this[SALIDA[mec]]() : Promise.resolve();
        return salida.then(function () {
            S.i = i;
            self.objs.slice().forEach(function (o) { if (!o.repisa) self.quitarObj(o); });
            self.hover = null;
            var c = S.ctxAct, clave = "pednia-pareja-vidrio-" + act.id + "-" + i, anterior = null;
            try { anterior = global.sessionStorage.getItem(clave); } catch (e) { /* sin almacenamiento */ }
            var r = R.sortearReto(act, i, S.fichas, S.grupos, Math.random, {
                objsUsados: c.objsUsados, modelosPartida: S.partida.modelos, posAnterior: c.posAnterior, posCuentas: c.posCuentas,
                primeraVez: S.primeraVez && act.mecanica === "tobogan" && i === 0, firmaAnterior: anterior, conjuntoAnterior: S.conjuntoAnterior
            });
            if (r.respaldo) console.warn("[Pareja] reto de respaldo en " + act.id + " " + (i + 1), r.avisos);
            try { global.sessionStorage.setItem(clave, r.firma); } catch (e) { /* nada */ }
            if (act.mecanica === "tobogan" && i === 0) S.primeraVez = false;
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
        var self = this, mec = this.mec, pts = [], M = this.M;
        var opciones = this.objs.filter(function (o) { return o.vivo && !o.modelo && !o.hecho && !o.repisa; }).map(function (o) { return { x: o.cont.x, y: o.cont.y }; });
        var modelo = M.modelo && M.modelo.vivo ? { x: M.modelo.cont.x, y: M.modelo.cont.y } : { x: 200, y: 300 };
        if (mec === "tobogan") pts = que === "opciones" ? opciones : [modelo, { x: L.tobogan.palanca.x, y: palY(M) }];
        else if (mec === "rayo") pts = que === "opciones" ? opciones : [modelo, L.rayo.emisor, { x: M.px, y: L.rayo.riel.y - 40 }];
        else if (mec === "pulido") pts = que === "opciones" ? opciones : [modelo, L.pulido.bandeja];
        else pts = que === "opciones" ? (M.vits || []).map(function (v) { return { x: v.x, y: L.galeria.vitY }; }) : [modelo, M.llave];
        pts.forEach(function (p, i) { setTimeout(function () { if (escena) { self.onda(p.x, p.y, 0xffe066, 1.6); sonar("chispa"); } }, i * 240); });
        return sleep(380 + pts.length * 240);
    };

    /** Ayuda tras un rato sin jugar: muestra cómo se usa la sala sin señalar la respuesta. */
    P.ayudaVisual = function () {
        var self = this, M = this.M, mec = this.mec;
        if (mec === "tobogan") {
            // los cojines se mecen y, si ya hay un objeto arriba, la palanca vibra
            this.objs.forEach(function (o, i) { if (o.espera && o.vivo) setTimeout(function () { if (escena && o.vivo) self.tw({ targets: o.cont, y: o.y0 - 16, duration: 180, yoyo: true }); }, i * 150); });
            if (M.sel) this.onda(L.tobogan.palanca.x, palY(M), 0xffe066, 1.4);
        } else if (mec === "rayo") {
            if (!M.on) this.onda(L.rayo.emisor.x, L.rayo.emisor.y, 0xffe066, 1.8);
            else if (M.enc < 0) this.senalarRiel();
            else this.onda(L.rayo.emisor.x, L.rayo.emisor.y, 0xffe066, 1.6);
        } else if (mec === "pulido") {
            (M.discos || []).forEach(function (d, i) { setTimeout(function () { if (escena) self.onda(d.x, L.pulido.botonY, 0xffe066, 1.1); }, i * 200); });
            setTimeout(function () { if (escena) self.onda(L.pulido.bandeja.x, L.pulido.bandeja.y, 0xffe066, 1.4); }, 900);
        } else {
            var cerr = (M.vits || []).filter(function (v) { return !v.abierta; });
            if (cerr.length) cerr.forEach(function (v, i) { setTimeout(function () { if (escena) self.onda(v.x, L.galeria.vitY - 60, 0xffe066, 1.2); }, i * 200); });
            else this.onda(M.llave.x, M.llave.y, 0xffe066, 1.4);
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
    /** Demo con objetos de práctica (bloque de vidrio, cuchara, pluma y cemento): primero prueba objetos que no son
     *  pareja y muestra lo que hacen; al final elige la cuchara. Nunca usa objetos de la partida. */
    P.demo = function (mano) {
        var self = this, mec = this.mec, d = (S.cfg.demo || {}), idM = d.modelo || "bloqueVidrio", idP = d.pareja || "cuchara";
        var ops = (d.opciones && d.opciones.length ? d.opciones : [idP]).slice();
        var otros = ops.filter(function (id) { return id !== idP; }), o1 = otros[0] || idP, o2 = otros[1] || o1;
        var M = this.M;
        this.demoCancel = false;
        var limpiar = function () { self.objs.filter(function (o) { return o.demo; }).forEach(function (o) { self.quitarObj(o); }); self.ocupado = false; };
        var hecho = function () { return sleep(500).then(limpiar, limpiar); };
        var no = function () { return self.demoCancel; };
        var arrastrar = function (x0, y0, x1, y1, ms, alPaso) { mano(x0, y0, "presiona"); sonar("agarrar"); return self.manoA(mano, x0, y0, x1, y1, ms, "presiona", alPaso); };

        if (mec === "tobogan") {
            // pluma arriba → palanca (se frena) ; cuchara arriba → palanca (llega a la par) → portal
            var T = L.tobogan, pos = T.espera[3], p0 = bez(T.testigo, 0), pl = T.palanca;
            var mod = this.crearObj(idM, p0.x, p0.y - 6, T.escala); mod.demo = true; mod.modelo = true; M.modelo = mod; M.cojines = pos;
            var lista = [o1, idP, o2].map(function (id, k) { var o = self.crearObj(id, pos[k].x, pos[k].y, 0.46); o.demo = true; o.espera = true; o.k = k; return o; });
            var probar = function (o, acierto) {
                if (no()) return;
                return self.tocarDemo(mano, o.cont.x, o.cont.y).then(function () { return self.subirObjeto(o); })
                    .then(function () { if (no()) return; return self.manoA(mano, o.cont.x, o.cont.y, pl.x, palY(M), 700); })
                    .then(function () { if (no()) return; return arrastrar(pl.x, palY(M), pl.x, pl.y1, 600, function (x, y, q) { M.pal = q * 0.7; }); })
                    .then(function () { if (no()) return; mano(pl.x + 60, pl.y1 + 40, "viaja"); if (acierto) emitir("demoAcierto"); return self.soltarPalanca(true); });
            };
            return this.entranObjs([mod].concat(lista)).then(function () { mano(lista[0].cont.x, lista[0].cont.y, "aparece"); return sleep(600); })
                .then(function () { return probar(lista[0], false); })
                .then(function () { return probar(lista[1], true); })
                .then(function () { M.modelo = null; M.sel = null; M.pal = 0; M.carrera = false; return hecho(); }, hecho);
        }
        if (mec === "rayo") {
            // encender el emisor, apuntar el prisma bajo la pluma, el cemento y la cuchara, y lanzar el rayo fuerte
            var R0 = L.rayo, xs = R0.ped[3], py = R0.riel.y - 40;
            var mr = this.crearObj(idM, R0.modelo.x, R0.modelo.y, 0.42); mr.demo = true; mr.modelo = true; M.modelo = mr; M.peds = xs.slice();
            var lr = [o1, o2, idP].map(function (id, k) { var o = self.crearObj(id, xs[k], R0.objY, 0.4); o.demo = true; o.k = k; o.ped = true; return o; });
            var apuntarA = function (k) {
                if (no()) return;
                return self.manoA(mano, M.px, py + 30, M.px, py, 250).then(function () {
                    if (no()) return;
                    var a = M.px;
                    return arrastrar(a, py, xs[k], py, 700, function (x) { M.px = x; }).then(function () { M.enc = k; M.px = xs[k]; self.apuntar(k); return sleep(1200); });
                });
            };
            var finR = function () { M.on = false; M.luz = 0; M.enc = -1; M.rayo = null; M.px = R0.riel.x0 + 30; M.modelo = null; M.peds = []; M.paneles = 0; return hecho(); };
            return this.entranObjs([mr].concat(lr)).then(function () { mano(R0.emisor.x, R0.emisor.y, "aparece"); return sleep(600); })
                .then(function () { if (no()) return; return self.tocarDemo(mano, R0.emisor.x, R0.emisor.y).then(function () { return self.encender(); }); })
                .then(function () { return apuntarA(0); })
                .then(function () { return apuntarA(1); })
                .then(function () { return apuntarA(2); })
                .then(function () { if (no()) return; return self.manoA(mano, M.px, py, R0.emisor.x, R0.emisor.y, 800); })
                .then(function () { if (no()) return; return self.tocarDemo(mano, R0.emisor.x, R0.emisor.y); })
                .then(function () { if (no()) return; emitir("demoAcierto"); return self.jugadaRayo(lr[2], true); })
                .then(finR, finR);
        }
        if (mec === "pulido") {
            // tres golpecitos al cemento, uno a la pluma, tres a la cuchara, y la cuchara a la bandeja gemela
            var P2 = L.pulido, xp = P2.discos[3];
            var mp = this.crearObj(idM, P2.modelo.x, P2.modelo.y, 0.42); mp.demo = true; mp.modelo = true; M.modelo = mp;
            M.discos = xp.map(function (x) { return { x: x, cola: 0, pasadas: 0, giro: 0, vel: 0, efecto: null, marcas: [], brillo: 0, compr: 0 }; });
            var lp = [o2, o1, idP].map(function (id, k) { var o = self.crearObj(id, xp[k], P2.objY, 0.36); o.demo = true; o.k = k; o.disco = true; return o; });
            var golpes = function (k, n) {
                var x = xp[k], y = P2.botonY, paso = self.manoA(mano, x, y - 80, x, y, 300);
                for (var i = 0; i < n; i++) paso = paso.then(function () { if (no()) return; return self.tocarDemo(mano, x, y).then(function () { self.pasada(k); }); });
                return paso.then(function () { var w = 0; return (function esperar() { if (no() || !M.discos[k].corriendo || w++ > 60) return sleep(300); return sleep(100).then(esperar); })(); });
            };
            var finP = function () { M.discos = []; M.modelo = null; M.repisaN = 0; return hecho(); };
            return this.entranObjs([mp].concat(lp)).then(function () { mano(xp[0], P2.botonY, "aparece"); return sleep(500); })
                .then(function () { if (!no()) return golpes(0, 3); })
                .then(function () { if (!no()) return golpes(1, 1); })
                .then(function () { if (!no()) return golpes(2, 3); })
                .then(function () {
                    if (no()) return;
                    var o = lp[2];
                    return arrastrar(o.cont.x, o.cont.y, P2.bandeja.x, P2.bandeja.y, 1000, function (x, y) { o.cont.x = x; o.cont.y = y; })
                        .then(function () { mano(P2.bandeja.x + 60, P2.bandeja.y + 60, "viaja"); emitir("demoAcierto"); return self.jugadaPulido(o, true); });
                })
                .then(finP, finP);
        }
        if (mec === "galeria") {
            // subir la persiana de la pluma (se absorbe), la de la cuchara (resbala) y llevar la llave a la cuchara
            var G2 = L.galeria, xg = G2.vit[3];
            var mg = this.crearObj(idM, G2.modelo.x, G2.vitY + 10, 0.42); mg.demo = true; mg.modelo = true; M.modelo = mg;
            M.vits = xg.map(function (x, k) { return { x: x, k: k, persiana: 1, abierta: false, brillo: 0, calido: 0 }; });
            var lg = [o1, idP, o2].map(function (id, k) { var o = self.crearObj(id, xg[k], G2.vitY + 16, 0.38); o.demo = true; o.k = k; o.vit = true; return o; });
            var abrir = function (k) {
                if (no()) return;
                var v = M.vits[k], x = v.x, y0 = G2.vitY + 50;
                return self.manoA(mano, x, y0 + 40, x, y0, 300)
                    .then(function () { if (no()) return; return arrastrar(x, y0, x, y0 - 90, 600, function (xx, yy, q) { v.persiana = clamp(1 - q * 90 / 214, 0.05, 1); }); })
                    .then(function () { if (no()) return; return self.abrirVitrina(v); })
                    .then(function () { return sleep(500); });
            };
            var finG = function () { M.vits = []; M.modelo = null; M.cuartos = 0; M.llave.x = G2.llave.x; M.llave.y = G2.llave.y; M.llave.lleva = false; return hecho(); };
            return this.entranObjs([mg]).then(function () { mano(xg[0], G2.vitY + 90, "aparece"); return sleep(500); })
                .then(function () { return abrir(0); })
                .then(function () { return abrir(1); })
                .then(function () {
                    if (no()) return;
                    var lv = M.llave, v = M.vits[1];
                    return self.manoA(mano, xg[1], G2.vitY, lv.x, lv.y, 600)
                        .then(function () { if (no()) return; lv.lleva = true; return arrastrar(lv.x, lv.y, v.x, G2.vitY, 900, function (x, y) { lv.x = x; lv.y = y; }); })
                        .then(function () { if (no()) return; lv.lleva = false; mano(v.x + 60, G2.vitY + 120, "viaja"); emitir("demoAcierto"); return self.jugadaGaleria(v, true); });
                })
                .then(finG, finG);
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
        // en el centro, el bloque de vidrio que gira y Pulín
        var lija = this.cosa(this.img(this.textures.exists("obj-bloqueVidrio") ? "obj-bloqueVidrio" : "punto", W / 2 - 34, 372, 0.3).setDepth(85).setAlpha(0));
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
        // la brisa: lo que ondula se mece y se estira un poco (solo el dibujo, nunca la posición)
        this.objs.forEach(function (o) {
            if (!o.vivo || !o.im) return;
            o.ola = Math.max(0, (o.ola || 0) - dt * 0.9);
            if (!o.ondula && o.ola <= 0) { if (o.im.angle) o.im.setAngle(0); o.im.setScale(o.imS); return; }
            var amp = (o.ondula ? 1 : 0) + o.ola * 2.2, ph = self.t * 2.4 + (o.k || 0) * 1.7;
            o.im.angle = Math.sin(ph) * 4 * amp;
            o.im.scaleY = o.imS * (1 + Math.sin(ph * 1.3) * 0.04 * amp);
            o.im.scaleX = o.imS * (1 - Math.sin(ph * 1.3) * 0.025 * amp);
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
                var e = escena, P2 = global.EscenaPareja.probar, M = e.M, k2, s1;
                await P2.libre();
                if (e.mec === "tobogan") {
                    var o = e.objs.filter(function (k) { return k.id === id && k.espera; })[0]; if (!o) return;
                    await P2.tocar(o.cont.x, o.cont.y);
                    await P2.libre();
                    var pl = L.tobogan.palanca, y0 = palY(M);
                    e.bajar(pl.x, y0, 91, false);
                    for (s1 = 1; s1 <= 10; s1++) { e.mover(pl.x, y0 + s1 * 14, 91); await sleep(30); }
                    await e.subir(pl.x, y0 + 140, 91);
                }
                if (e.mec === "rayo") {
                    var ob = e.objs.filter(function (k) { return k.id === id && k.ped; })[0]; if (!ob) return;
                    var em = L.rayo.emisor, py = L.rayo.riel.y - 40;
                    if (!M.on) { await P2.tocar(em.x, em.y); await sleep(700); }
                    var a = M.px; e.bajar(a, py, 91, false);
                    for (s1 = 1; s1 <= 10; s1++) { e.mover(lerp(a, M.peds[ob.k], s1 / 10), py, 91); await sleep(30); }
                    await e.subir(M.peds[ob.k], py, 91);
                    await sleep(500);
                    await P2.tocar(em.x, em.y);
                }
                if (e.mec === "pulido") {
                    var od = e.objs.filter(function (k) { return k.id === id && k.disco && !k.hecho; })[0]; if (!od) return;
                    var bd = L.pulido.bandeja, x0 = od.cont.x, yy0 = od.cont.y;
                    e.bajar(x0, yy0, 91, false);
                    for (s1 = 1; s1 <= 10; s1++) { e.mover(lerp(x0, bd.x, s1 / 10), lerp(yy0, bd.y, s1 / 10), 91); await sleep(30); }
                    await e.subir(bd.x, bd.y, 91);
                }
                if (e.mec === "galeria") {
                    var ov = e.objs.filter(function (k) { return k.id === id && k.vit; })[0]; if (!ov) return;
                    var v = M.vits[ov.k], vy = L.galeria.vitY;
                    if (!v.abierta) {
                        e.bajar(v.x, vy + 50, 91, false);
                        for (s1 = 1; s1 <= 8; s1++) { e.mover(v.x, vy + 50 - s1 * 12, 91); await sleep(30); }
                        await e.subir(v.x, vy - 46, 91);
                        for (k2 = 0; k2 < 60 && (!v.abierta || v.goteando); k2++) await sleep(100);
                    }
                    var lv = M.llave, lx = lv.x, ly = lv.y;
                    e.bajar(lx, ly, 91, false);
                    for (s1 = 1; s1 <= 10; s1++) { e.mover(lerp(lx, v.x, s1 / 10), lerp(ly, vy, s1 / 10), 91); await sleep(30); }
                    await e.subir(v.x, vy, 91);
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