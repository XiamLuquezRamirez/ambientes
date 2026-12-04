/**
 * EscenaPareja — «¡Buscando la Pareja Delicada de la Seda!» (Phaser 4, mundo fijo de 1280 × 720). Cuatro actividades,
 * cada una con su escenario y su gesto (config.actividades[].mecanica), y 4 retos por actividad:
 *
 *   hilo     El Espejo de los Hilos de Luz: con el dedo se traza un hilo de luz entre la seda del marco y una opción
 *            (en cualquier sentido). Si es la pareja, el hilo se tensa, las dos viajan al espejo y se trenzan; si no, el
 *            hilo se afloja y se recoge. Tocar una opción sin trazar solo la hace «susurrar» su textura. Retos de 4, 3, 4, 4.
 *   vuelo    El Jardín de las Telas Susurrantes: las opciones vuelan en ocho; el primer toque detiene una (4 s, susurra y
 *            aparta a sus vecinas) y el segundo toque, o arrastrarla hasta la tela modelo, la elige. La pareja forma un
 *            banderín que se cuelga del cordel de la guirnalda.
 *   ovillos  Los Ovillos Misteriosos: girar el dedo en círculos sobre un ovillo lo desenrolla y deja ver lo que guarda;
 *            después se desliza (o se empuja de un golpe) el objeto hasta la cesta de la seda. La pareja se envuelve en
 *            el hilo y sube a la repisa; lo distinto rebota en la cesta y vuelve sobre su hilo.
 *   telar    El Telar Giratorio de los Hilos Gemelos: se gira la rueda de bobinas (o se toca una bobina para traerla)
 *            hasta dejar una bajo la aguja y se mantiene pisado el pedal. La pareja teje una franja nueva en la tela; con
 *            un error el hilo se afloja y la rueda se desliza a otra posición.
 *
 * La brisa es la pista de los retos 1 y 2: solo lo delicado ondula. En los retos 3 y 4 ondula todo lo que es tela (el
 * gemelo también) y hay que mirar la textura. Cada reto se sortea al empezar (ReglasPareja.sortearReto). No decide
 * (ReglasPareja) ni habla (script.js): dibuja, lee el dedo y avisa con eventos (correcto, incorrecto, ayuda).
 * Sedita (la gusanita de seda) usa la textura «mota».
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
        vuelo: { modelo: { x: 200, y: 345 }, cordel: [{ x: 300, y: 96 }, { x: 1170, y: 96 }, { x: 735, y: 150 }], ganchos: [0.2, 0.4, 0.6, 0.8],
            centros: { 3: [{ x: 590, y: 330 }, { x: 830, y: 470 }, { x: 1060, y: 330 }], 4: [{ x: 510, y: 340 }, { x: 730, y: 480 }, { x: 950, y: 340 }, { x: 1140, y: 480 }] },
            ax: 60, ay: 36, mota: { x: 120, y: 662 },
            flores: [{ x: 330, y: 640, c: 0xff8787 }, { x: 470, y: 684, c: 0xda77f2 }, { x: 790, y: 672, c: 0xffd43b }, { x: 910, y: 692, c: 0xf783ac }, { x: 1160, y: 652, c: 0x74c0fc }] },
        ovillos: { cesta: { x: 200, y: 500 }, r: 80, mota: { x: 90, y: 660 },
            pos: { 3: [{ x: 580, y: 330 }, { x: 820, y: 450 }, { x: 1060, y: 330 }], 4: [{ x: 520, y: 320 }, { x: 740, y: 450 }, { x: 960, y: 320 }, { x: 1150, y: 450 }] },
            repisa: [{ x: 470, y: 140 }, { x: 630, y: 140 }, { x: 790, y: 140 }, { x: 950, y: 140 }] },
        telar: { centro: { x: 790, y: 380 }, radio: 205, aguja: { x: 790, y: 118 }, modelo: { x: 250, y: 290 }, pedal: { x: 250, y: 640, w: 190, h: 56 },
            tela: { x: 140, y: 380, w: 220, h: 180 }, mota: { x: 1170, y: 640 } }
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
    /** Animación con que se mueve un objeto: suave (delicado), rasposo, liso (duro) o poroso (blando). */
    function gVis(id) { return ficha(id).anim || grupo(id).anim || "liso"; }
    function esDelicado(id) { var f = ficha(id); return f.grupo === "delicado" || f.grupoVis === "delicado"; }
    /** La brisa: en los retos 1 y 2 solo ondula lo delicado (pista evidente); en los 3 y 4, todo lo que es tela. */
    function ondula(id) { return S.i < 2 ? esDelicado(id) : !!ficha(id).tela; }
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

    /** El Espejo Mágico de las Texturas: taller de telas con muro violeta, vigas, estanterías, rollos de tela, telas que cuelgan y banco. */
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
        // perchero con rollos de tela de colores (seda, terciopelo, algodón, gasa)
        x.strokeStyle = "#8a5a2b"; x.lineWidth = 8; x.beginPath(); x.moveTo(300, 70); x.lineTo(520, 70); x.stroke();
        [[330, "#e5dbff"], [380, "#c084fc"], [430, "#ffc9de"], [480, "#a5d8ff"]].forEach(function (m, k) {
            var alto = 58 + (k % 2) * 14;
            redondo(x, m[0] - 18, 74, 36, alto, 6); x.fillStyle = degradado(x, m[0] - 18, 0, m[0] + 18, 0, [[0, m[1]], [0.45, "#ffffff"], [1, m[1]]]); x.fill();
            x.strokeStyle = "rgba(0,0,0,0.25)"; x.lineWidth = 2; x.stroke();
            x.strokeStyle = "rgba(255,255,255,0.7)"; x.lineWidth = 2; x.beginPath(); x.moveTo(m[0] - 10, 80); x.quadraticCurveTo(m[0] - 4, 74 + alto / 2, m[0] - 10, 70 + alto); x.stroke();
        });
        // telas largas que cuelgan del techo
        [[60, "#ffc9de"], [140, "#d0bfff"], [1210, "#c5f6fa"]].forEach(function (t2, k) {
            x.fillStyle = t2[1]; x.globalAlpha = 0.75; x.beginPath(); x.moveTo(t2[0] - 26, 34); x.quadraticCurveTo(t2[0] - 40, 200, t2[0] - 18, 380); x.lineTo(t2[0] + 22, 370); x.quadraticCurveTo(t2[0] + 40, 200, t2[0] + 26, 34); x.closePath(); x.fill(); x.globalAlpha = 1;
            x.strokeStyle = "rgba(255,255,255,0.6)"; x.lineWidth = 3; x.beginPath(); x.moveTo(t2[0] - 6, 40); x.quadraticCurveTo(t2[0] - 18, 200, t2[0] - 2, 360); x.stroke();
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
        // ovillos e hilos sueltos en primer plano
        var r = azar(21);
        for (i = 0; i < 18; i++) { x.strokeStyle = ["#ffc9de", "#d0bfff", "#fff3bf"][i % 3]; x.lineWidth = 3; x.beginPath(); var hx = 40 + r() * 1200, hy = 650 + r() * 60; x.moveTo(hx, hy); x.bezierCurveTo(hx + 20, hy - 14, hx + 40, hy + 14, hx + 60, hy - 4); x.stroke(); }
        [[90, 690, "#f783ac"], [1180, 682, "#b197fc"]].forEach(function (ov) { x.fillStyle = ov[2]; x.beginPath(); x.arc(ov[0], ov[1], 18, 0, 6.3); x.fill(); x.strokeStyle = "rgba(255,255,255,0.6)"; x.lineWidth = 2; x.beginPath(); x.arc(ov[0], ov[1], 12, 0.4, 2.6); x.stroke(); x.beginPath(); x.arc(ov[0], ov[1], 7, 3.4, 5.6); x.stroke(); });
        vineta(x, 0.45);
        return c;
    }

    /** El jardín mágico de las telas: cielo rosado, colinas, dos árboles grandes, arco de flores, rocas y troncos (decorado). */
    function fondoJardin() {
        var c = lienzo(W, H), x = c.getContext("2d"), i, r = azar(57);
        x.fillStyle = degradado(x, 0, 0, 0, 420, [[0, "#ffc9de"], [0.45, "#ffe3ec"], [1, "#fff4e6"]]); x.fillRect(0, 0, W, 420);
        // nubes lentas (la escena las desplaza)
        // colinas suaves
        x.fillStyle = "#b2f2bb"; x.beginPath(); x.moveTo(0, 330); x.quadraticCurveTo(300, 240, 640, 320); x.quadraticCurveTo(980, 240, W, 320); x.lineTo(W, 440); x.lineTo(0, 440); x.closePath(); x.fill();
        x.fillStyle = "#8ce99a"; x.beginPath(); x.moveTo(0, 390); x.quadraticCurveTo(420, 320, 760, 380); x.quadraticCurveTo(1040, 330, W, 380); x.lineTo(W, 470); x.lineTo(0, 470); x.closePath(); x.fill();
        // arco de flores a lo lejos
        x.lineCap = "round";
        x.strokeStyle = "#69db7c"; x.lineWidth = 12; x.beginPath(); x.arc(700, 360, 80, Math.PI, 0); x.stroke();
        for (i = 0; i <= 12; i++) { var a = Math.PI + i * Math.PI / 12; x.fillStyle = ["#ff8787", "#ffd43b", "#da77f2", "#ffffff"][i % 4]; x.beginPath(); x.arc(700 + Math.cos(a) * 80, 360 + Math.sin(a) * 80, 9, 0, 6.3); x.fill(); }
        // suelo del jardín
        x.fillStyle = degradado(x, 0, 440, 0, H, [[0, "#94d82d"], [1, "#5c940d"]]); x.fillRect(0, 450, W, H - 450);
        x.fillStyle = "rgba(255,244,214,0.55)"; x.beginPath(); x.moveTo(250, H); x.quadraticCurveTo(420, 560, 700, 470); x.lineTo(760, 470); x.quadraticCurveTo(560, 600, 520, H); x.closePath(); x.fill();
        // rocas y troncos con corteza (contraste de texturas, solo decorado)
        [[1010, 610, 46, 30], [1070, 640, 30, 20], [330, 560, 34, 22]].forEach(function (p) {
            x.fillStyle = "#868e96"; x.beginPath(); x.ellipse(p[0], p[1], p[2], p[3], 0, 0, 6.3); x.fill();
            x.fillStyle = "rgba(255,255,255,0.3)"; x.beginPath(); x.ellipse(p[0] - p[2] * 0.3, p[1] - p[3] * 0.4, p[2] * 0.35, p[3] * 0.25, 0, 0, 6.3); x.fill();
            granitos(x, p[0] - p[2] * 0.7, p[1] - p[3] * 0.6, p[2] * 1.4, p[3] * 1.1, 40, ["rgba(40,40,40,0.5)"], p[0]);
        });
        x.fillStyle = "#8d6340"; redondo(x, 820, 600, 110, 34, 16); x.fill();
        x.strokeStyle = "#5c3a1a"; x.lineWidth = 3; for (i = 0; i < 5; i++) { x.beginPath(); x.moveTo(832 + i * 20, 604); x.lineTo(838 + i * 20, 630); x.stroke(); }
        x.fillStyle = "#e8b27a"; x.beginPath(); x.ellipse(930, 617, 10, 17, 0, 0, 6.3); x.fill();
        // dos árboles grandes (las cintas de tela las mueve la escena)
        [[60, 1], [1222, -1]].forEach(function (a) {
            var tx = a[0];
            x.fillStyle = degradado(x, tx - 40, 0, tx + 40, 0, [[0, "#5c3a1a"], [0.5, "#8d6340"], [1, "#4a2a10"]]); x.fillRect(tx - 38, 150, 76, 450);
            x.strokeStyle = "#3b2208"; x.lineWidth = 3;
            for (var k = 0; k < 6; k++) { var gx = tx - 28 + k * 11; x.beginPath(); x.moveTo(gx, 160); for (var gy = 160; gy < 590; gy += 20) x.lineTo(gx + (r() - 0.5) * 7, gy); x.stroke(); }
            [[0, 90, 120], [a[1] * 80, 120, 80], [-a[1] * 40, 150, 70]].forEach(function (b) { x.fillStyle = "#2f9e44"; x.beginPath(); x.arc(tx + b[0], b[1], b[2], 0, 6.3); x.fill(); x.fillStyle = "rgba(255,255,255,0.12)"; x.beginPath(); x.arc(tx + b[0] - 20, b[1] - 20, b[2] * 0.5, 0, 6.3); x.fill(); });
            for (k = 0; k < 9; k++) { x.fillStyle = ["#ffc9de", "#ffffff", "#ffd8a8"][k % 3]; x.beginPath(); x.arc(tx + (r() - 0.5) * 180, 50 + r() * 140, 6, 0, 6.3); x.fill(); }
        });
        // rama baja del árbol izquierdo, de la que cuelga la tela modelo
        x.strokeStyle = "#5c3a1a"; x.lineWidth = 16; x.beginPath(); x.moveTo(80, 270); x.quadraticCurveTo(170, 236, 290, 246); x.stroke();
        x.fillStyle = "#40c057"; [[240, 236], [284, 240], [200, 246]].forEach(function (h) { x.beginPath(); x.ellipse(h[0], h[1] - 10, 16, 9, -0.4, 0, 6.3); x.fill(); });
        // rama del árbol derecho (allí vive el pajarito)
        x.strokeStyle = "#5c3a1a"; x.lineWidth = 12; x.beginPath(); x.moveTo(1190, 230); x.quadraticCurveTo(1130, 214, 1090, 222); x.stroke();
        // flores pequeñas en la hierba
        for (i = 0; i < 40; i++) { var fx = r() * W, fy = 470 + r() * 240; x.fillStyle = ["#ff8787", "#ffd43b", "#b197fc", "#ffffff", "#f783ac"][i % 5]; x.beginPath(); x.arc(fx, fy, 3 + r() * 2, 0, 6.3); x.fill(); }
        vineta(x, 0.25);
        return c;
    }

    /** El cuarto de las hilanderas: pared de madera cálida, ventana redonda, repisa de parejas, rueca y estantes de ovillos. */
    function fondoOvillos() {
        var c = lienzo(W, H), x = c.getContext("2d"), i, r = azar(77);
        x.fillStyle = degradado(x, 0, 0, 0, H, [[0, "#6b2f4a"], [0.6, "#a8486a"], [1, "#7a3350"]]); x.fillRect(0, 0, W, H);
        // papel tapiz con florecitas
        for (var j = 0; j < 8; j++) for (i = 0; i < 18; i++) { var px = i * 76 + (j % 2) * 38, py = 30 + j * 64; x.fillStyle = "rgba(255,222,235,0.12)"; x.beginPath(); for (var p = 0; p < 5; p++) { var a = p * 1.2566; x.moveTo(px, py); x.arc(px + Math.cos(a) * 6, py + Math.sin(a) * 6, 5, 0, 6.3); } x.fill(); }
        // ventana redonda con cortinas de gasa
        x.fillStyle = "#4a1f33"; x.beginPath(); x.arc(1150, 150, 84, 0, 6.3); x.fill();
        x.fillStyle = degradado(x, 0, 70, 0, 230, [[0, "#ffe3ec"], [1, "#ffd8a8"]]); x.beginPath(); x.arc(1150, 150, 70, 0, 6.3); x.fill();
        x.strokeStyle = "#6b3e1a"; x.lineWidth = 6; x.beginPath(); x.moveTo(1150, 80); x.lineTo(1150, 220); x.moveTo(1080, 150); x.lineTo(1220, 150); x.stroke();
        x.fillStyle = "rgba(255,255,255,0.4)"; x.beginPath(); x.moveTo(1060, 64); x.quadraticCurveTo(1100, 150, 1066, 250); x.lineTo(1050, 250); x.lineTo(1050, 64); x.closePath(); x.fill();
        // repisa de las parejas (arriba)
        x.fillStyle = "#5c2e0a"; x.fillRect(390, 168, 640, 14); x.fillStyle = "rgba(0,0,0,0.3)"; x.fillRect(390, 182, 640, 6);
        [430, 990].forEach(function (sx) { x.fillStyle = "#5c2e0a"; x.beginPath(); x.moveTo(sx - 10, 182); x.lineTo(sx + 10, 182); x.lineTo(sx, 210); x.closePath(); x.fill(); });
        // estante izquierdo con ovillos de colores
        x.fillStyle = "#5c2e0a"; x.fillRect(40, 150, 280, 12); x.fillRect(40, 250, 280, 12);
        for (i = 0; i < 10; i++) {
            var ox = 66 + (i % 5) * 56, oy = i < 5 ? 128 : 228, col = ["#f783ac", "#b197fc", "#74c0fc", "#ffd43b", "#8ce99a", "#ffa8a8", "#e599f7"][i % 7];
            x.fillStyle = col; x.beginPath(); x.arc(ox, oy, 20, 0, 6.3); x.fill();
            x.strokeStyle = "rgba(255,255,255,0.45)"; x.lineWidth = 2; for (var k = 0; k < 3; k++) { x.beginPath(); x.arc(ox, oy, 20 - k * 5, 0.4 + k, 2.4 + k); x.stroke(); }
        }
        // suelo de tablones y alfombra trenzada
        x.fillStyle = degradado(x, 0, 540, 0, H, [[0, "#7a4b28"], [1, "#4a2a10"]]); x.fillRect(0, 540, W, H - 540);
        for (i = 0; i < 8; i++) { x.fillStyle = "rgba(0,0,0,0.15)"; x.fillRect(0, 560 + i * 22, W, 2); }
        for (var a2 = 0; a2 < 5; a2++) { x.strokeStyle = ["#f783ac", "#ffd43b", "#b197fc", "#74c0fc", "#ffffff"][a2]; x.lineWidth = 9; x.beginPath(); x.ellipse(760, 620, 470 - a2 * 22, 70 - a2 * 6, 0, 0, 6.3); x.stroke(); }
        // la cesta del modelo: base tejida (el borde y la tapa los dibuja la escena)
        var ce = L.ovillos.cesta;
        sombraSuelo(x, ce.x, ce.y + 62, 120, 18, 0.5);
        x.fillStyle = degradado(x, 0, ce.y, 0, ce.y + 70, [[0, "#d9a066"], [1, "#9c6230"]]);
        x.beginPath(); x.moveTo(ce.x - 96, ce.y); x.lineTo(ce.x + 96, ce.y); x.lineTo(ce.x + 76, ce.y + 66); x.lineTo(ce.x - 76, ce.y + 66); x.closePath(); x.fill();
        x.strokeStyle = "#7a4b1e"; x.lineWidth = 3;
        for (i = 0; i < 4; i++) { x.beginPath(); x.moveTo(ce.x - 92 + i * 5, ce.y + 14 + i * 16); x.lineTo(ce.x + 92 - i * 5, ce.y + 14 + i * 16); x.stroke(); }
        for (i = -4; i <= 4; i++) { x.beginPath(); x.moveTo(ce.x + i * 21, ce.y); x.lineTo(ce.x + i * 17, ce.y + 66); x.stroke(); }
        // hilos sueltos en el suelo
        for (i = 0; i < 10; i++) { x.strokeStyle = ["#ffc9de", "#d0bfff", "#fff3bf"][i % 3]; x.lineWidth = 2.5; var hx = 360 + r() * 880, hy = 640 + r() * 60; x.beginPath(); x.moveTo(hx, hy); x.bezierCurveTo(hx + 20, hy - 12, hx + 36, hy + 12, hx + 54, hy - 3); x.stroke(); }
        vineta(x, 0.35);
        return c;
    }

    /** El taller del telar mágico: muro de piedra clara, vigas, madejas colgadas, el telar de la izquierda y el pedal. */
    function fondoTelar() {
        var c = lienzo(W, H), x = c.getContext("2d"), i, j;
        x.fillStyle = degradado(x, 0, 0, 0, H, [[0, "#1f3a5f"], [0.6, "#2f5b8a"], [1, "#1f3a5f"]]); x.fillRect(0, 0, W, H);
        for (j = 0; j < 12; j++) for (i = -1; i < 16; i++) { var bx = i * 92 + (j % 2) * 46, by = 20 + j * 46; x.fillStyle = ["rgba(255,255,255,0.05)", "rgba(0,0,0,0.08)", "rgba(255,255,255,0.03)"][(i * 5 + j * 3 + 9) % 3]; redondo(x, bx + 3, by + 3, 86, 40, 10); x.fill(); }
        x.fillStyle = "#4a2a10"; x.fillRect(0, 0, W, 30); x.fillStyle = "#6b3e1a"; x.fillRect(0, 24, W, 8);
        // madejas colgadas de la viga
        [[480, "#f783ac"], [560, "#ffd43b"], [1040, "#8ce99a"], [1120, "#b197fc"], [1200, "#74c0fc"]].forEach(function (m) {
            x.strokeStyle = "#8a5a2b"; x.lineWidth = 3; x.beginPath(); x.moveTo(m[0], 30); x.lineTo(m[0], 50); x.stroke();
            x.strokeStyle = m[1]; x.lineWidth = 6; for (var k = -2; k <= 2; k++) { x.beginPath(); x.moveTo(m[0], 50); x.quadraticCurveTo(m[0] + k * 8, 100, m[0] + k * 4, 140); x.stroke(); }
        });
        // suelo
        x.fillStyle = degradado(x, 0, 560, 0, H, [[0, "#5c3a1a"], [1, "#3b2208"]]); x.fillRect(0, 560, W, H - 560);
        for (i = 0; i < 6; i++) { x.fillStyle = "rgba(0,0,0,0.18)"; x.fillRect(0, 580 + i * 24, W, 2); }
        // el telar: dos postes, travesaños y la urdimbre (la tela tejida y la lanzadera los dibuja la escena)
        var T = L.telar.tela;
        x.fillStyle = "#8a5a2b"; x.fillRect(T.x - 30, 150, 22, 440); x.fillRect(T.x + T.w + 8, 150, 22, 440);
        x.fillStyle = "#a0662c"; x.fillRect(T.x - 40, 150, T.w + 80, 20); x.fillRect(T.x - 40, T.y + T.h, T.w + 80, 20);
        x.strokeStyle = "rgba(255,255,255,0.55)"; x.lineWidth = 1.5;
        for (i = 0; i <= 24; i++) { var ux = T.x + i * T.w / 24; x.beginPath(); x.moveTo(ux, 170); x.lineTo(ux, T.y + T.h); x.stroke(); }
        sombraSuelo(x, T.x + T.w / 2, 600, 190, 22, 0.5);
        // el eje de la rueda
        var C = L.telar.centro;
        x.fillStyle = "#4a2a10"; x.fillRect(C.x - 14, C.y, 28, 600 - C.y); sombraSuelo(x, C.x, 606, 120, 16, 0.5);
        vineta(x, 0.35);
        return c;
    }


    // ------------------------------------------------------------------ la escena

    function Escena() { Phaser.Scene.call(this, { key: "pareja-seda" }); }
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

        this.lienzoTex("fondo-hilo", fondoEspejo());
        this.lienzoTex("fondo-vuelo", fondoJardin());
        this.lienzoTex("fondo-ovillos", fondoOvillos());
        this.lienzoTex("fondo-telar", fondoTelar());
        this.cameras.main.setBounds(0, 0, W, H);
        this.fondo = this.add.image(0, 0, "fondo-hilo").setOrigin(0, 0).setDepth(0);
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
        // Sedita teje un corazoncito de hilo dorado en el aire
        for (var k = 0; k < 10; k++) { var a = k / 10 * Math.PI * 2, hx = 16 * Math.pow(Math.sin(a), 3), hy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)); this.chispas(this.mota.x + hx * 1.6, y0 - 110 + hy * 1.6, 1, "punto", [DORADO, 0xffc9de], { vel: 6, g: 0, vida: 1.3, s: 0.28, add: true }); }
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
        if (!p) { this.hover = ((this.mec === "hilo" || this.mec === "telar") && this.entradaOn && !this.ocupado && !this.pausado) ? this.objEn(x, y, 85) : null; return; }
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

    // ================================================================== ACTIVIDAD 1: el Espejo de los Hilos de Luz (trazar = elegir)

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
    function cercaModeloPortal(x, y) { var m = L.portal.modelo; return dist(x, y, m.x, m.y) < 120; }
    /** El Espejo de los Hilos de Luz: el dedo tiende un hilo entre la seda del marco y una opción (en cualquier sentido).
     *  Tocar una opción sin trazar solo la hace «susurrar» su textura; nunca elige. */
    GESTOS.hilo = {
        bajar: function (x, y, p) {
            var M = this.M;
            if (cercaModeloPortal(x, y)) { p.desde = "modelo"; }
            else { var o = this.objEn(x, y, 85); if (!o) return; p.desde = o; }
            var a = p.desde === "modelo" ? M.modelo.cont : p.desde.cont;
            M.hilo = { pts: [{ x: a.x, y: a.y }, { x: x, y: y }], estado: "traza", sobre: null };
            this.hover = null;
            this.motaMira(x);
            sonar("hiloTenso", 0);
        },
        mover: function (x, y, p) {
            var M = this.M, h = M.hilo;
            if (!h || h.estado !== "traza") return;
            var ult = h.pts[h.pts.length - 1];
            if (dist(x, y, ult.x, ult.y) > 10) h.pts.push({ x: x, y: y }); else { ult.x = x; ult.y = y; }
            if (h.pts.length > 80) h.pts.splice(1, 1);
            h.sobre = p.desde === "modelo" ? this.objEn(x, y, Number(S.act.trazoPx) || 120) : (cercaModeloPortal(x, y) ? "modelo" : null);
            M.cerca = h.sobre ? 1 : 0;
            if (Math.random() < 0.3) this.chispas(x, y, 1, "punto", [DORADO, 0xfff3bf], { vel: 30, g: 0, vida: 0.5, s: 0.25, add: true });
        },
        subir: function (x, y, p) {
            var M = this.M, h = M.hilo;
            M.cerca = 0;
            if (!h || h.estado !== "traza") return;
            var o = null;
            if (p.desde === "modelo") o = this.objEn(x, y, Number(S.act.trazoPx) || 120);
            else if (cercaModeloPortal(x, y)) o = p.desde;
            if (o && p.mov > 40) return this.jugadaPortal(o);
            if (p.desde !== "modelo" && p.mov < 14) { M.hilo = null; return this.explorar(p.desde); }
            return this.recogerHilo();
        }
    };
    /** El hilo se tensa en línea recta entre la seda y la opción. */
    P.tensarHilo = function (o) {
        var M = this.M, mod = M.modelo, h = M.hilo || { pts: [] };
        var a = { x: mod.cont.x + 60, y: mod.cont.y }, b = { x: o.cont.x, y: o.cont.y };
        var ini = h.pts.length > 1 ? h.pts.map(function (q) { return { x: q.x, y: q.y }; }) : [a, b];
        if (dist(ini[0].x, ini[0].y, a.x, a.y) > dist(ini[0].x, ini[0].y, b.x, b.y)) ini.reverse();
        M.hilo = { pts: ini.map(function (q) { return { x: q.x, y: q.y }; }), estado: "tenso" };
        sonar("hiloTenso", 2);
        return this.anim(280, function (t) {
            var n = ini.length - 1;
            M.hilo.pts.forEach(function (q, i) { var u = n ? i / n : 0; q.x = lerp(ini[i].x, lerp(a.x, b.x, u), t); q.y = lerp(ini[i].y, lerp(a.y, b.y, u), t); });
        });
    };
    /** El hilo se afloja y se enrolla de vuelta hacia su punta de partida. */
    P.recogerHilo = function () {
        var M = this.M, h = M.hilo;
        if (!h) return Promise.resolve();
        h.estado = "recoge";
        sonar("regreso");
        var ini = h.pts.map(function (q) { return { x: q.x, y: q.y }; }), o0 = ini[0];
        return this.anim(420, function (t) {
            h.pts.forEach(function (q, i) { var w = Math.sin(i * 0.9 + t * 8) * 10 * (1 - t); q.x = lerp(ini[i].x, o0.x, t) + w; q.y = lerp(ini[i].y, o0.y, t) + Math.abs(w); });
        }).then(function () { if (M.hilo === h) M.hilo = null; });
    };
    /** Un hilo trazado hasta una opción la elige: el hilo se tensa, la opción hace su gesto y después se evalúa. */
    P.jugadaPortal = function (o, demo) {
        var self = this;
        this.ocupado = true;
        return this.tensarHilo(o).then(function () { return self.seleccionar(o); }).then(function () {
            var ok = demo ? true : o.id === self.reto.pareja;
            if (ok) {
                o.hecho = true;
                self.M.hilo = null;
                var anim = self.fusionPortal(self.M.modelo, o, demo);
                if (!demo) self.jugo(o.id, anim);
                return anim;
            }
            self.jugo(o.id);
            return Promise.all([self.recogerHilo(), self.errorPortal(o)]);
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
        // pista amable: la seda del marco ondula y suelta su brillo, sin señalar ninguna opción
        if (mod) setTimeout(function () { if (escena && mod.vivo) { self.explorar(mod, true); self.puff(mod); } }, 500);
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
        // el hilo de luz que traza el dedo (dorado y con brillo; se ilumina si llega a una opción)
        var h = M.hilo;
        if (h && h.pts.length > 1) {
            var flojo = h.estado === "recoge";
            g.lineStyle(14, DORADO, flojo ? 0.12 : 0.22); g.strokePoints(h.pts, false);
            g.lineStyle(5, flojo ? 0xffe8cc : 0xfff9db, 0.95); g.strokePoints(h.pts, false);
            var u = h.pts[h.pts.length - 1];
            g.fillStyle(0xffffff, 0.95); g.fillCircle(u.x, u.y, 7); g.fillStyle(DORADO, 0.35); g.fillCircle(u.x, u.y, 16 + Math.sin(t * 12) * 4);
            var so = h.sobre === "modelo" ? M.modelo : h.sobre;
            if (so && so.cont) { g.lineStyle(6, DORADO, 0.6 + Math.sin(t * 10) * 0.3); g.strokeCircle(so.cont.x, so.cont.y, 82); }
        } else if (this.entradaOn && !this.ocupado && M.modelo && M.modelo.vivo) {
            // la seda del marco late suave: de ahí sale el hilo
            g.lineStyle(4, 0xfff3bf, 0.25 + Math.sin(t * 3) * 0.2); g.strokeCircle(M.modelo.cont.x, M.modelo.cont.y, 92 + Math.sin(t * 3) * 6);
        }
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

    // ================================================================== ACTIVIDAD 2: el Jardín de las Telas Susurrantes (opciones en vuelo)

    /** Posición de una opción en su trayectoria en forma de ocho (todas con la misma fase base y su desfase). */
    function posVuelo(M, o) {
        var V = L.vuelo, ph = M.ph + o.fase;
        return { x: o.cx + V.ax * Math.sin(ph), y: o.cy + V.ay * Math.sin(2 * ph) };
    }
    function cercaModelo(x, y) { var m = L.vuelo.modelo; return dist(x, y, m.x, m.y) < (Number(S.act.imanPx) || 140); }
    /** Punto del cordel de la guirnalda (curva cuadrática de izquierda a derecha). */
    function cordel(q) {
        var V = L.vuelo.cordel, a = V[0], b = V[1], m = V[2];
        return { x: (1 - q) * (1 - q) * a.x + 2 * (1 - q) * q * m.x + q * q * b.x, y: (1 - q) * (1 - q) * a.y + 2 * (1 - q) * q * m.y + q * q * b.y };
    }
    var PASTEL = [0xffc9de, 0xd0bfff, 0xb2f2bb, 0xffe066];
    P.montarVuelo = function () {
        this.M = { ph: 0, sel: null, flores: 0, cadena: 0, conejo: 0, mariposa: 0, baile: 0, cerca: 0, banderines: [], nube: 0 };
        this.ponerMota(L.vuelo.mota, 0.4);
    };
    P.ponerVuelo = function (r) {
        var self = this, M = this.M, V = L.vuelo, n = r.opciones.length, cs = V.centros[n] || V.centros[3];
        var mod = this.crearObj(r.modelo, V.modelo.x, V.modelo.y, 0.46); mod.modelo = true;
        M.modelo = mod; M.sel = null;
        mod.cont.setAlpha(0).setScale(0.1);
        var lista = r.opciones.map(function (id, k) {
            var o = self.crearObj(id, cs[k].x, cs[k].y, 0.42);
            o.vuela = true; o.k = k; o.cx = cs[k].x; o.cy = cs[k].y; o.fase = k * 1.7; o.det = 0; o.detT = 1;
            var p = posVuelo(M, o);
            o.dx = (o.cx > 640 ? W + 140 : -140) - p.x; o.dy = -180 - k * 40;
            o.cont.setPosition(p.x + o.dx, p.y + o.dy);
            return o;
        });
        // la brisa sopla fuerte: las cintas ondean, las flores se abren y las opciones entran volando
        sonar("fiuuu");
        M.flores = 1; M.nube = 1;
        return Promise.all([
            sleep(200).then(function () { sonar("fsss"); return self.tw({ targets: mod.cont, alpha: 1, scale: 0.46, duration: 700, ease: "Back.easeOut" }); }),
            Promise.all(lista.map(function (o, k) {
                return sleep(300 + k * 260).then(function () { sonar("aparece"); o.entra = true; return self.tw({ targets: o, dx: 0, dy: 0, duration: 1300, ease: "Sine.easeOut" }); }).then(function () { o.entra = false; });
            }))
        ]);
    };
    GESTOS.vuelo = {
        bajar: function (x, y, p) {
            var o = this.objEn(x, y, 95, function (k) { return k.vuela && !k.jugando; });
            if (!o) return;
            p.o = o; o.mano = true; o.cont.setDepth(40);
            this.motaMira(x);
            this.M.mira = o;
        },
        mover: function (x, y, p) {
            var o = p.o;
            if (!o || p.mov < 16) return;
            p.arrastra = true;
            o.det = 0;
            o.cont.x = x; o.cont.y = y;
            this.M.cerca = cercaModelo(x, y) ? 1 : 0;
        },
        subir: function (x, y, p) {
            var o = p.o;
            this.M.cerca = 0;
            if (!o) return;
            o.mano = false; o.cont.setDepth(30);
            if (p.arrastra) {
                if (cercaModelo(x, y)) return this.jugadaVuelo(o);
                sonar("regreso");
                return this.retomarVuelo(o);
            }
            if (o.det > 0 && o.listo) return this.jugadaVuelo(o);
            if (o.det > 0) return;
            return this.detener(o);
        }
    };
    /** Primer toque: la opción se detiene, «susurra» su textura y sus vecinas se apartan. Nunca elige. */
    P.detener = function (o) {
        var self = this, M = this.M, pausa = (Number(S.act.pausaMs) || 4000) / 1000;
        if (M.sel && M.sel !== o && M.sel.vivo) this.retomarVuelo(M.sel);
        M.sel = o;
        o.det = pausa; o.detT = pausa; o.listo = false;
        sonar("fsss");
        this.onda(o.cont.x, o.cont.y, 0xffffff, 1.2);
        this.objs.forEach(function (v) {
            if (v === o || !v.vuela || !v.vivo || v.hecho || v.jugando || v.det > 0) return;
            var dx = v.cont.x - o.cont.x, dy = v.cont.y - o.cont.y, d = Math.max(1, Math.sqrt(dx * dx + dy * dy));
            if (d > 330) return;
            self.tw({ targets: v, dx: v.dx + dx / d * 70, dy: v.dy + dy / d * 40, duration: 320, ease: "Sine.easeOut" });
        });
        return this.explorar(o).then(function () { if (o.det > 0) o.listo = true; });
    };
    /** La opción vuelve a su trayectoria desde donde está (el desfase se va apagando). */
    P.retomarVuelo = function (o) {
        var p = posVuelo(this.M, o);
        o.dx = o.cont.x - p.x; o.dy = o.cont.y - p.y;
        o.det = 0; o.listo = false; o.cont.setAngle(0);
        if (this.M.sel === o) this.M.sel = null;
    };
    P.jugadaVuelo = function (o, demo) {
        var self = this, M = this.M;
        this.ocupado = true;
        o.jugando = true; o.det = 0; o.listo = false;
        if (M.sel === o) M.sel = null;
        var ok = demo ? true : o.id === this.reto.pareja;
        if (ok) {
            o.hecho = true;
            var anim = this.aciertoVuelo(M.modelo, o, demo);
            if (!demo) this.jugo(o.id, anim);
            return anim;
        }
        this.jugo(o.id);
        return this.errorVuelo(o);
    };
    /** Las dos telas flotan juntas, giran, se entrelazan y forman un banderín que se cuelga en su ganchito del cordel. */
    P.aciertoVuelo = function (mod, o, demo) {
        var self = this, M = this.M, V = L.vuelo, cx = mod.cont.x + 70, cy = mod.cont.y - 10;
        sonar("entrelazar");
        this.onda(o.cont.x, o.cont.y, DORADO, 1.3);
        o.vuela = false;
        return this.tw({ targets: o.cont, x: mod.cont.x + 130, y: mod.cont.y, scale: 0.42, angle: 0, duration: 650, ease: "Sine.easeInOut" }).then(function () {
            var xm = mod.cont.x, ym = mod.cont.y, xo = o.cont.x, yo = o.cont.y;
            M.flores = 2; M.cadena = 1; M.mariposa = 1; M.conejo = 1;
            self.chispas(cx, cy, 18, "chispa", [0xfff3bf, 0xffc9de, 0xffffff], { vel: 120, g: -40, vida: 1.2, s: 0.4, add: true });
            return self.anim(1200, function (t) {
                var a = t * Math.PI * 4, r = lerp(Math.abs(xo - xm) / 2, 26, t);
                mod.cont.x = cx - Math.cos(a) * r; mod.cont.y = lerp(ym, cy, t) - Math.sin(t * Math.PI) * 40 + Math.sin(a) * 14;
                o.cont.x = cx + Math.cos(a) * r; o.cont.y = lerp(yo, cy, t) - Math.sin(t * Math.PI) * 40 - Math.sin(a) * 14;
            });
        }).then(function () {
            sonar("guirnalda");
            var k = demo ? 0 : M.banderines.length, col = PASTEL[k % 4];
            var ban = self.img("banderin", 0, 0, 0.95).setTint(col);
            var m1 = self.img(self.textures.exists("obj-" + mod.id) ? "obj-" + mod.id : "punto", -16, -8, 0.15);
            var m2 = self.img(self.textures.exists("obj-" + o.id) ? "obj-" + o.id : "punto", 16, -8, 0.15);
            var cont = self.cosa(self.add.container(cx, cy, [ban, m1, m2]).setDepth(36).setScale(0.2));
            cont.k = k;
            self.tw({ targets: [mod.cont, o.cont], scale: 0.05, alpha: 0, duration: 380 });
            self.destello(0xffc9de, 0.25);
            var g = demo ? { x: cx, y: cy - 120 } : cordel(V.ganchos[Math.min(3, k)]);
            return self.tw({ targets: cont, scale: 1, duration: 420, ease: "Back.easeOut" }).then(function () {
                return self.tw({ targets: cont, x: g.x, y: g.y + 46, duration: 900, ease: "Sine.easeInOut" });
            }).then(function () {
                if (demo) return self.tw({ targets: cont, alpha: 0, duration: 400, onComplete: function () { cont.destroy(); } });
                M.banderines.push(cont);
                self.chispas(g.x, g.y + 40, 14, "estrellita", [DORADO, col, 0xffffff], { vel: 150, g: 80, vida: 0.9, s: 0.35, add: true });
            });
        }).then(function () {
            self.motaSalta(2);
            return demo ? sleep(300) : self.insignia(cx, cy - 60);
        }).then(function () { M.cadena = 0; });
    };
    /** Error: la opción se balancea diciendo «no», hace la animación de su grupo y retoma su vuelo; la tela modelo ondula. */
    P.errorVuelo = function (o) {
        var self = this, M = this.M, mod = M.modelo;
        sonar("ups");
        this.motaDuda();
        M.duda = 1;
        if (mod) setTimeout(function () { if (escena && mod.vivo) { self.explorar(mod, true); self.puff(mod); } }, 500);
        return this.tw({ targets: o.cont, angle: 12, duration: 160, yoyo: true, repeat: 2, ease: "Sine.easeInOut" }).then(function () {
            o.cont.setAngle(0);
            return self.errorAnim(o);
        }).then(function () {
            o.jugando = false;
            self.retomarVuelo(o);
            self.ocupado = false;
        });
    };
    P.salidaVuelo = function () {
        var self = this, M = this.M;
        sonar("fiuuu");
        M.sel = null;
        var ps = this.objs.filter(function (o) { return o.vivo && !o.hecho && !o.modelo; }).map(function (o, k) {
            o.vuela = false;
            return self.tw({ targets: o.cont, x: o.cont.x + 120, y: -160, angle: 30, duration: 900 + k * 120, ease: "Sine.easeIn" });
        });
        if (M.modelo && M.modelo.vivo) ps.push(this.tw({ targets: M.modelo.cont, alpha: 0, duration: 400 }));
        return Promise.all(ps);
    };
    P.dibujarVuelo = function (dt) {
        var M = this.M, V = L.vuelo, b = this.gBase, o2 = this.gObj, g = this.gFx, t = this.t, self = this, k;
        b.clear(); o2.clear(); g.clear();
        M.flores = Math.max(0, M.flores - dt * 0.5);
        M.conejo = Math.max(0, M.conejo - dt * 0.4);
        M.mariposa = Math.max(0, M.mariposa - dt * 0.3);
        M.duda = Math.max(0, (M.duda || 0) - dt);
        M.nube += dt;
        var w = Number(S.act.vueloRadS) || 0.45;
        if (!this.pausado) M.ph += w * dt;
        // nubes lentas
        [[200, 70, 1], [700, 50, 0.7], [1050, 90, 0.85]].forEach(function (n, i) {
            var nx = ((n[0] + M.nube * 8 * n[2]) % (W + 300)) - 150;
            b.fillStyle(0xffffff, 0.75); b.fillCircle(nx, n[1], 26 * n[2]); b.fillCircle(nx + 30 * n[2], n[1] - 10, 32 * n[2]); b.fillCircle(nx + 64 * n[2], n[1], 24 * n[2]); b.fillRect(nx, n[1], 64 * n[2], 22 * n[2]);
        });
        // cintas de tela que cuelgan de los árboles y ondean con la brisa
        [[30, 210, 0xf783ac], [92, 200, 0xb197fc], [1190, 220, 0x74c0fc], [1252, 210, 0xffd43b], [130, 160, 0x8ce99a], [1160, 170, 0xff8787]].forEach(function (c, i) {
            var pts = [], fuerza = 1 + M.flores + M.baile * 2;
            for (var s = 0; s <= 8; s++) pts.push({ x: c[0] + Math.sin(t * 2.2 + s * 0.6 + i) * s * 2.2 * fuerza, y: c[1] + s * 14 });
            b.lineStyle(9, c[2], 0.95); b.strokePoints(pts, false);
        });
        // cordel de la guirnalda con sus 4 ganchitos
        var pts = [];
        for (k = 0; k <= 30; k++) pts.push(cordel(k / 30));
        b.lineStyle(4, 0xfff3bf, 1); b.strokePoints(pts, false);
        V.ganchos.forEach(function (q, i) { var p = cordel(q); b.lineStyle(3, 0xb07b00, 1); b.beginPath(); b.arc(p.x, p.y + 8, 6, -0.5, Math.PI + 0.5); b.strokePath(); });
        if (M.cadena) for (k = 0; k < 8; k++) { var cp = cordel(((t * 0.5) + k / 8) % 1); g.fillStyle(DORADO, 0.8); g.fillCircle(cp.x, cp.y, 4); g.fillStyle(0xfff3bf, 0.25); g.fillCircle(cp.x, cp.y, 10); }
        // banderines colgados que se mecen
        M.banderines.forEach(function (ban, i) { if (ban.active) ban.angle = Math.sin(t * 2 + i) * (5 + M.baile * 12); });
        // cuerda de la tela modelo y su halo
        var mo = M.modelo;
        if (mo && mo.vivo && !mo.hecho) {
            b.lineStyle(3, 0xfff3bf, 1); b.lineBetween(V.modelo.x, 244, mo.cont.x, mo.cont.y - 54 * mo.cont.scale * 2);
            g.fillStyle(0xfff3bf, 0.12 + Math.sin(t * 2) * 0.05 + M.cerca * 0.25); g.fillCircle(mo.cont.x, mo.cont.y, 92);
            if (M.cerca) { g.lineStyle(5, DORADO, 0.6 + Math.sin(t * 10) * 0.3); g.strokeCircle(mo.cont.x, mo.cont.y, 100); }
        }
        // las opciones vuelan en ocho; la detenida espera con un anillo que se va llenando y luego retoma el vuelo
        this.objs.forEach(function (o) {
            if (!o.vivo || !o.vuela || o.hecho || o.jugando || o.mano) return;
            if (o.det > 0) {
                if (!self.pausado && !self.ocupado) o.det -= dt;
                var frac = clamp(1 - o.det / o.detT, 0, 1);
                g.lineStyle(5, 0xffffff, 0.35); g.strokeCircle(o.cont.x, o.cont.y, 78);
                g.lineStyle(6, 0xffffff, 0.9); g.beginPath(); g.arc(o.cont.x, o.cont.y, 78, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2); g.strokePath();
                if (o.det <= 0) self.retomarVuelo(o);
                return;
            }
            if (!o.entra) { var f = Math.exp(-2.2 * dt); o.dx *= f; o.dy *= f; }
            var p = posVuelo(M, o);
            o.cont.setPosition(p.x + o.dx, p.y + o.dy);
        });
        // flores grandes que se abren y se cierran (se abren del todo con los aciertos)
        V.flores.forEach(function (fl, i) {
            var ab = clamp(0.45 + Math.sin(t * 0.8 + i * 1.3) * 0.25 + M.flores * 0.4, 0.2, 1);
            o2.fillStyle(0x2f9e44, 1); o2.fillRect(fl.x - 3, fl.y, 6, 60);
            for (var p2 = 0; p2 < 6; p2++) { var a = p2 * Math.PI / 3 + t * 0.2; o2.fillStyle(fl.c, 0.95); o2.fillEllipse(fl.x + Math.cos(a) * 16 * ab, fl.y + Math.sin(a) * 16 * ab, 22 * ab + 8, 14 * ab + 6); }
            o2.fillStyle(0xffd43b, 1); o2.fillCircle(fl.x, fl.y, 9);
        });
        // conejito que asoma entre las flores
        var cj = 700 - M.conejo * 60 - Math.max(0, Math.sin(t * 0.5)) * 14;
        o2.fillStyle(0xffffff, 1); o2.fillEllipse(615, cj - 34, 12, 34); o2.fillEllipse(635, cj - 34, 12, 34); o2.fillCircle(625, cj, 24);
        o2.fillStyle(0xffc9de, 1); o2.fillEllipse(615, cj - 34, 5, 22); o2.fillEllipse(635, cj - 34, 5, 22);
        o2.fillStyle(0x212529, 1); o2.fillCircle(617, cj - 4, 3); o2.fillCircle(633, cj - 4, 3); o2.fillStyle(0xf783ac, 1); o2.fillCircle(625, cj + 4, 3);
        // pajarito en la rama del árbol derecho: gira la cabeza hacia lo que el niño toca
        var mira = M.mira && M.mira.vivo ? M.mira.cont : this.mirar || { x: 640, y: 400 };
        var px = 1110, py = 204, ang = Math.atan2(mira.y - py, mira.x - px), lad = M.duda ? Math.sin(t * 8) * 0.4 : 0;
        o2.fillStyle(0x4dabf7, 1); o2.fillEllipse(px, py, 34, 26);
        var hx = px + Math.cos(ang) * 10, hy = py - 14 + Math.sin(ang) * 4;
        o2.fillStyle(0x74c0fc, 1); o2.fillCircle(hx, hy, 11);
        o2.fillStyle(0xffd43b, 1); o2.fillTriangle(hx + Math.cos(ang + lad) * 9, hy + Math.sin(ang + lad) * 9 - 2, hx + Math.cos(ang + lad) * 9, hy + Math.sin(ang + lad) * 9 + 4, hx + Math.cos(ang + lad) * 18, hy + Math.sin(ang + lad) * 18 + 1);
        o2.fillStyle(0x212529, 1); o2.fillCircle(hx + Math.cos(ang) * 4, hy - 3, 2.5);
        // mariposas luminosas (vuelan en círculo con los aciertos)
        [0, 1].forEach(function (i) {
            var bx, by;
            if (M.mariposa > 0 || M.baile) { bx = 640 + Math.cos(t * 2.4 + i * Math.PI) * 160; by = 260 + Math.sin(t * 2.4 + i * Math.PI) * 70; }
            else { bx = 640 + Math.sin(t * 0.37 + i * 2) * 420; by = 200 + Math.sin(t * 0.74 + i) * 60; }
            var ala = Math.abs(Math.sin(t * 12 + i)) * 14 + 3;
            g.fillStyle(0xfff3bf, 0.25); g.fillCircle(bx, by, 18);
            o2.fillStyle(i ? 0xf783ac : 0xb197fc, 0.95); o2.fillEllipse(bx - ala / 2 - 2, by - 4, ala, 16); o2.fillEllipse(bx + ala / 2 + 2, by - 4, ala, 16);
            o2.fillStyle(0x343a40, 1); o2.fillRect(bx - 1.5, by - 9, 3, 18);
        });
        // polen y semillas de diente de león con la brisa
        if (Math.random() < 0.05 + M.flores * 0.1) this.chispas(Math.random() * W, 700, 1, "punto", [0xfff3bf, 0xffffff, DORADO], { vel: 30, g: -40, vida: 4, s: 0.3, ang: -Math.PI / 2, abre: 1, add: true });
    };
    P.celebrarVuelo = function () {
        var self = this, M = this.M;
        sonar("fanfarria"); sonar("guirnalda");
        this.destello(0xffc9de, 0.45);
        M.flores = 4; M.baile = 1; M.cadena = 1; M.mariposa = 4; M.conejo = 3;
        M.banderines.forEach(function (ban, k) { self.tw({ targets: ban, y: ban.y - 16, duration: 240, yoyo: true, repeat: 3, delay: k * 140 }); });
        var lluvia = setInterval(function () { if (escena) self.chispas(Math.random() * W, -20, 4, "confeti", [0xffc9de, 0xffffff, 0xf783ac, 0xd0bfff], { vel: 60, g: 90, vida: 5, s: 0.8, confeti: true, ang: Math.PI / 2, abre: 1 }); }, 110);
        this.motaGira();
        return sleep(3200).then(function () { clearInterval(lluvia); M.baile = 0; M.cadena = 0; });
    };


    // ================================================================== ACTIVIDAD 3: los Ovillos Misteriosos (girar para desenrollar, deslizar a la cesta)

    var COL_OVILLO = [0xf783ac, 0xb197fc, 0x74c0fc, 0xffd43b, 0x8ce99a, 0xffa8a8];
    function cercaCesta(x, y) { var c = L.ovillos.cesta; return dist(x, y, c.x, c.y - 30) < (Number(S.act.imanPx) || 150); }
    function ovilloEn(M, x, y) { return (M.ovillos || []).filter(function (v) { return !v.abierto && dist(x, y, v.x, v.y) < v.r * 1.25; })[0] || null; }
    P.montarOvillos = function () {
        this.M = { ovillos: [], repisa: [], cerca: 0, cestaNo: 0, tAsoma: 0, gato: { x: 700, salto: 0, duda: 0, dir: 1 }, baile: 0, envoltura: null };
        this.ponerMota(L.ovillos.mota, 0.4);
    };
    function crearOvillos(ids, pos) {
        var cols = COL_OVILLO.slice().sort(function () { return Math.random() - 0.5; });
        return ids.map(function (id, k) { return { id: id, x: pos[k].x, y: pos[k].y, r: L.ovillos.r, rot: Math.random() * 6, gira: 0, abre: 0, abierto: false, o: null, col: cols[k % cols.length], k: k, tiembla: 0, entra: 0 }; });
    }
    P.ponerOvillos = function (r) {
        var self = this, M = this.M, V = L.ovillos, n = r.opciones.length, pos = V.pos[n] || V.pos[3];
        var mod = this.crearObj(r.modelo, V.cesta.x, V.cesta.y - 56, 0.42); mod.modelo = true;
        M.modelo = mod;
        mod.cont.setAlpha(0).setScale(0.1);
        M.ovillos = crearOvillos(r.opciones, pos);
        sonar("rodar");
        // los ovillos llegan rodando desde la derecha; la seda sale de la cesta
        return Promise.all([
            this.tw({ targets: mod.cont, alpha: 1, scale: 0.42, duration: 700, ease: "Back.easeOut" }),
            Promise.all(M.ovillos.map(function (v, k) { var x0 = v.x; v.x = W + 120 + k * 140; return sleep(k * 160).then(function () { return self.anim(900, function (t) { var e = 1 - Math.pow(1 - t, 3); v.x = lerp(W + 120 + k * 140, x0, e); v.rot -= 0.25; }); }).then(function () { v.x = x0; sonar("cojin"); }); }))
        ]);
    };
    GESTOS.ovillos = {
        bajar: function (x, y, p) {
            var M = this.M;
            var o = this.objEn(x, y, 80, function (k) { return k.listo && !k.hecho; });
            if (o) { p.o = o; o.cont.setDepth(40); p.t = performance.now(); p.vx = 0; p.vy = 0; this.motaMira(x); return; }
            var v = ovilloEn(M, x, y);
            if (!v) return;
            p.ov = v; p.ang = Math.atan2(y - v.y, x - v.x);
            this.motaMira(v.x);
        },
        mover: function (x, y, p) {
            var M = this.M;
            if (p.ov) {
                var v = p.ov;
                if (v.abierto || dist(x, y, v.x, v.y) > v.r * 2.4) return;
                var a = Math.atan2(y - v.y, x - v.x), d = a - p.ang;
                if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
                p.ang = a;
                if (Math.abs(d) > 1.2) return;
                v.rot += d * 1.4; v.gira += Math.abs(d);
                var meta = (Number(S.act.vueltas) || 1.5) * Math.PI * 2;
                v.abre = clamp(v.gira / meta, 0, 1) * 0.35;
                if (Math.random() < 0.25) this.chispas(v.x + Math.cos(a) * v.r, v.y + Math.sin(a) * v.r, 1, "punto", [v.col, 0xffffff], { vel: 40, g: 40, vida: 0.6, s: 0.25 });
                if (Math.random() < 0.2) sonar("frote");
                if (v.gira >= meta && !v.abriendo) this.abrirOvillo(v);
                return;
            }
            var o = p.o;
            if (!o) return;
            var ahora = performance.now(), dtm = Math.max(8, ahora - p.t);
            p.vx = lerp(p.vx, (x - o.cont.x) / dtm * 1000, 0.5); p.vy = lerp(p.vy, (y - o.cont.y) / dtm * 1000, 0.5); p.t = ahora;
            o.cont.x = x; o.cont.y = y;
            M.cerca = cercaCesta(x, y) ? 1 : 0;
        },
        subir: function (x, y, p) {
            var M = this.M, o = p.o;
            M.cerca = 0;
            if (!o) return;
            o.cont.setDepth(30);
            if (p.mov < 12) { o.cont.setPosition(o.x0, o.y0); return this.explorar(o); }
            // deslizar: soltar sobre la cesta, o un empujón rápido en dirección a la cesta
            var ce = L.ovillos.cesta, hx = ce.x - x, hy = ce.y - 30 - y, hd = Math.max(1, Math.sqrt(hx * hx + hy * hy));
            var vel = Math.sqrt(p.vx * p.vx + p.vy * p.vy), cosA = vel > 0 ? (p.vx * hx + p.vy * hy) / (vel * hd) : 0;
            if (cercaCesta(x, y) || (vel > 700 && cosA > 0.8)) return this.jugadaOvillo(o);
            sonar("regreso");
            return this.tw({ targets: o.cont, x: o.x0, y: o.y0, duration: 420, ease: "Back.easeOut" });
        }
    };
    /** El ovillo se desenrolla del todo: el hilo queda en el suelo y el objeto aparece y hace su textura. */
    P.abrirOvillo = function (v, demo) {
        var self = this, M = this.M;
        v.abriendo = true;
        sonar("fiuuu");
        return this.anim(700, function (t) { v.abre = lerp(0.35, 1, t); v.rot += 0.3; }).then(function () {
            v.abierto = true;
            if (!v.o) { v.o = self.crearObj(v.id, v.x, v.y, 0.1); v.o.ovillo = v; if (demo) v.o.demo = true; }
            var o = v.o;
            o.listo = false;
            self.chispas(v.x, v.y, 14, "estrellita", [v.col, 0xffffff, DORADO], { vel: 160, g: 60, vida: 0.9, s: 0.35, add: true });
            return self.tw({ targets: o.cont, scale: 0.4, duration: 480, ease: "Back.easeOut" });
        }).then(function () {
            var o = v.o; o.x0 = v.x; o.y0 = v.y; o.s = 0.4;
            return self.explorar(o).then(function () { o.listo = true; return o; });
        });
    };
    P.jugadaOvillo = function (o, demo) {
        var self = this, V = L.ovillos;
        this.ocupado = true;
        o.listo = false;
        sonar("deslizar");
        return this.tw({ targets: o.cont, x: V.cesta.x + 120, y: V.cesta.y - 50, scale: 0.4, angle: 0, duration: 420, ease: "Sine.easeOut" }).then(function () {
            var ok = demo ? true : o.id === self.reto.pareja;
            if (ok) {
                o.hecho = true;
                var anim = self.aciertoOvillo(self.M.modelo, o, demo);
                if (!demo) self.jugo(o.id, anim);
                return anim;
            }
            self.jugo(o.id);
            return self.errorOvillo(o);
        });
    };
    /** Acierto: el hilo de su ovillo los envuelve juntos, se trenzan y la pareja sube a la repisa. */
    P.aciertoOvillo = function (mod, o, demo) {
        var self = this, M = this.M, V = L.ovillos, cx = V.cesta.x + 60, cy = V.cesta.y - 70, col = o.ovillo ? o.ovillo.col : 0xffc9de;
        sonar("entrelazar");
        M.gato.salto = 1;
        this.motaSalta(2);
        return Promise.all([
            this.tw({ targets: mod.cont, x: cx - 40, y: cy, duration: 500, ease: "Sine.easeInOut" }),
            this.tw({ targets: o.cont, x: cx + 40, y: cy, duration: 500, ease: "Sine.easeInOut" })
        ]).then(function () {
            M.envoltura = { x: cx, y: cy, col: col, t: 0 };
            return self.anim(1000, function (t) { M.envoltura.t = t; if (Math.random() < 0.3) self.chispas(cx + (Math.random() - 0.5) * 120, cy, 1, "estrellita", [col, DORADO], { vel: 40, g: 0, vida: 0.6, s: 0.3, add: true }); });
        }).then(function () {
            sonar("guirnalda");
            self.chispas(cx, cy, 20, "estrellita", [col, 0xffffff, DORADO], { vel: 200, g: 60, vida: 1, s: 0.4, add: true });
            M.envoltura = null;
            if (demo) return sleep(400);
            var k = M.repisa.length, dst = V.repisa[Math.min(3, k)];
            M.repisa.push([mod, o]);
            mod.repisa = true; o.repisa = true;
            mod.cont.setDepth(33); o.cont.setDepth(33);
            var xm = mod.cont.x, ym = mod.cont.y, xo = o.cont.x, yo = o.cont.y;
            return self.insignia(cx, cy - 60).then(function () {
                return self.anim(1000, function (t) {
                    var s = lerp(0.42, 0.22, t), arco = Math.sin(t * Math.PI) * 120;
                    mod.cont.setPosition(lerp(xm, dst.x - 24, t), lerp(ym, dst.y, t) - arco).setScale(s);
                    o.cont.setPosition(lerp(xo, dst.x + 24, t), lerp(yo, dst.y, t) - arco).setScale(s);
                }, "Sine.easeInOut");
            });
        });
    };
    /** Error: el objeto rebota en el borde de la cesta (que dice «no») y vuelve sobre su hilo; la seda ondula. */
    P.errorOvillo = function (o) {
        var self = this, M = this.M, mod = M.modelo;
        sonar("ups");
        this.motaDuda();
        M.gato.duda = 1.2;
        if (mod) setTimeout(function () { if (escena && mod.vivo) { self.explorar(mod, true); self.puff(mod); } }, 500);
        return Promise.all([this.anim(700, function (t) { M.cestaNo = Math.sin(t * Math.PI); }), this.errorAnim(o)]).then(function () {
            M.cestaNo = 0;
            sonar("regreso");
            return self.tw({ targets: o.cont, x: o.x0, y: o.y0, scale: o.s, angle: 0, duration: 650, ease: "Sine.easeInOut" });
        }).then(function () { o.listo = true; self.ocupado = false; });
    };
    P.salidaOvillos = function () {
        var self = this, M = this.M;
        sonar("rodar");
        var ps = this.objs.filter(function (o) { return o.vivo && !o.repisa; }).map(function (o) { return self.tw({ targets: o.cont, x: o.cont.x + W, alpha: 0, duration: 800, ease: "Sine.easeIn" }); });
        ps.push(this.anim(800, function (t) { M.ovillos.forEach(function (v) { v.x += 18 * t; v.rot += 0.2; v.sale = t; }); }));
        return Promise.all(ps).then(function () { M.ovillos = []; });
    };
    /** Ovillo dibujado en vivo: bola con vueltas de hilo que giran; al desenrollarse se achica y deja el hilo en el suelo. */
    function dibujarOvillo(g, v, t) {
        var rr = v.r * (1 - v.abre * 0.92), x = v.x + (v.tiembla ? Math.sin(t * 40) * 3 * v.tiembla : 0), y = v.y;
        // hilo desenrollado en el suelo, en ondas, hacia abajo
        if (v.abre > 0.02) {
            var pts = [], largo = v.abre * 200;
            for (var s = 0; s <= 16; s++) { var q = s / 16; pts.push({ x: x + Math.sin(q * 9 + v.k) * 26 * q, y: y + rr + q * largo * 0.6 }); }
            g.lineStyle(4, v.col, 0.9); g.strokePoints(pts, false);
        }
        if (v.abierto || rr < 4) return;
        g.fillStyle(0x000000, 0.25); g.fillEllipse(x, y + rr + 8, rr * 1.6, rr * 0.35);
        g.fillStyle(v.col, 1); g.fillCircle(x, y, rr);
        for (var k = 0; k < 6; k++) {
            var a0 = v.rot + k * 0.55;
            g.lineStyle(3, 0xffffff, 0.45); g.beginPath(); g.arc(x + Math.cos(a0) * rr * 0.2, y + Math.sin(a0) * rr * 0.2, rr * (0.92 - k * 0.12), a0, a0 + 2.2); g.strokePath();
            g.lineStyle(2, 0x000000, 0.12); g.beginPath(); g.arc(x - Math.cos(a0) * rr * 0.15, y - Math.sin(a0) * rr * 0.15, rr * (0.8 - k * 0.1), a0 + 3, a0 + 4.6); g.strokePath();
        }
        g.fillStyle(0xffffff, 0.35); g.fillEllipse(x - rr * 0.35, y - rr * 0.4, rr * 0.5, rr * 0.28);
        // la punta del hilo suelto se mece (pista de que se puede tirar)
        var pa = v.rot * 0.5, ex = x + Math.cos(pa) * rr, ey = y + Math.sin(pa) * rr;
        g.lineStyle(3, v.col, 1); g.beginPath(); g.moveTo(ex, ey); g.lineTo(ex + 18 + Math.sin(t * 3 + v.k) * 6, ey + 14); g.strokePath();
    }
    P.dibujarOvillos = function (dt) {
        var M = this.M, V = L.ovillos, b = this.gBase, g = this.gObj, f = this.gFx, t = this.t, self = this;
        b.clear(); g.clear(); f.clear();
        M.gato.salto = Math.max(0, M.gato.salto - dt * 0.8);
        M.gato.duda = Math.max(0, M.gato.duda - dt);
        // rueca que gira en el rincón
        var rx = 1170, ry = 430, ra = t * (M.baile ? 6 : 0.8);
        b.lineStyle(6, 0x8a5a2b, 1); b.lineBetween(rx - 40, ry + 110, rx, ry); b.lineBetween(rx + 40, ry + 110, rx, ry); b.lineBetween(rx, ry, rx - 70, ry - 20);
        b.lineStyle(6, 0xa0662c, 1); b.strokeCircle(rx, ry, 52);
        for (var k = 0; k < 6; k++) { var a = ra + k * Math.PI / 3; b.lineStyle(3, 0xa0662c, 1); b.lineBetween(rx, ry, rx + Math.cos(a) * 50, ry + Math.sin(a) * 50); }
        b.fillStyle(0xfff3bf, 1); b.fillCircle(rx - 70, ry - 20, 10);
        // la cesta: borde y asas (vibra diciendo «no» con los errores)
        var ce = V.cesta, cx = ce.x + Math.sin(t * 30) * 5 * M.cestaNo;
        b.fillStyle(0xb07040, 1); b.fillRoundedRect(cx - 102, ce.y - 8, 204, 16, 8);
        b.lineStyle(6, 0x9c6230, 1); b.beginPath(); b.arc(cx, ce.y - 6, 86, Math.PI * 1.08, Math.PI * 1.92); b.strokePath();
        if (M.cerca) { f.lineStyle(6, DORADO, 0.6 + Math.sin(t * 10) * 0.3); f.strokeEllipse(cx, ce.y - 20, 240, 120); }
        // la seda reposa en la cesta: halo suave
        if (M.modelo && M.modelo.vivo && !M.modelo.repisa) { f.fillStyle(0xfff3bf, 0.1 + Math.sin(t * 2) * 0.05); f.fillCircle(M.modelo.cont.x, M.modelo.cont.y, 80); }
        // ovillos (los cerrados tiemblan de vez en cuando: algo se mueve dentro)
        (M.ovillos || []).forEach(function (v) { v.tiembla = Math.max(0, v.tiembla - dt * 2); dibujarOvillo(g, v, t); });
        M.tAsoma += dt;
        if (M.tAsoma > 3.2 && this.entradaOn && !this.ocupado) {
            M.tAsoma = 0;
            var cerr = (M.ovillos || []).filter(function (v) { return !v.abierto && !v.abriendo; });
            if (cerr.length) { var v = cerr[Math.floor(Math.random() * cerr.length)]; v.tiembla = 1; sonar("asomar"); }
        }
        // hilo que envuelve a la pareja
        if (M.envoltura) {
            var e = M.envoltura, n = Math.floor(e.t * 7) + 1;
            for (var i = 0; i < n; i++) { var w = 120 - i * 4, h2 = 70 - i * 3; g.lineStyle(4, e.col, 0.85); g.strokeEllipse(e.x, e.y + (i - 3) * 6, w, h2 * 0.5); }
        }
        // gatito que juega con un ovillito y reacciona
        var gt = M.gato;
        gt.x += gt.dir * 22 * dt; if (gt.x > 1000) gt.dir = -1; if (gt.x < 420) gt.dir = 1;
        var gx = gt.x, gy = 662 - Math.abs(Math.sin(t * 6)) * 3 - gt.salto * 50 * Math.abs(Math.sin(t * 8));
        g.fillStyle(0xffa94d, 1); g.fillEllipse(gx, gy, 46, 26); g.fillCircle(gx + gt.dir * 22, gy - 14, 15);
        g.fillTriangle(gx + gt.dir * 14, gy - 24, gx + gt.dir * 18, gy - 40, gx + gt.dir * 24, gy - 26); g.fillTriangle(gx + gt.dir * 26, gy - 26, gx + gt.dir * 32, gy - 40, gx + gt.dir * 34, gy - 22);
        g.lineStyle(5, 0xffa94d, 1); g.beginPath(); g.moveTo(gx - gt.dir * 22, gy); g.lineTo(gx - gt.dir * 34, gy - 20 + Math.sin(t * 4) * 6); g.strokePath();
        g.fillStyle(0x212529, 1); g.fillCircle(gx + gt.dir * 27, gy - 16, 2.5);
        if (gt.duda > 0) { g.fillStyle(0xfff3bf, 1); g.fillCircle(gx + gt.dir * 22, gy - 52, 8); }
        var bx = gx + gt.dir * 50; g.fillStyle(0xf783ac, 1); g.fillCircle(bx, 668, 9); g.lineStyle(2, 0xffffff, 0.6); g.beginPath(); g.arc(bx, 668, 6, t * 6, t * 6 + 3); g.strokePath();
        // parejas de la repisa
        (M.repisa || []).forEach(function (par, n2) { par.forEach(function (ob) { if (ob.vivo) ob.cont.angle = Math.sin(t * 2 + n2) * (M.baile ? 14 : 2); }); });
        // pelusitas que flotan
        if (Math.random() < 0.03) this.chispas(Math.random() * W, 560, 1, "pelusa", [0xffffff, 0xffdeeb], { vel: 20, g: -30, vida: 3, s: 0.4, ang: -Math.PI / 2, abre: 1 });
    };
    P.celebrarOvillos = function () {
        var self = this, M = this.M;
        sonar("fanfarria"); sonar("melodiaCofre");
        this.destello(0xffdeeb, 0.45);
        M.baile = 1; M.gato.salto = 4;
        // los ovillos que quedaron (y lo que no era pareja) se van rodando; la repisa queda sola
        this.objs.filter(function (o) { return o.vivo && !o.repisa; }).forEach(function (o) { self.tw({ targets: o.cont, x: o.cont.x + W, alpha: 0, duration: 900, ease: "Sine.easeIn" }); });
        this.anim(1100, function (t) { (M.ovillos || []).forEach(function (v) { v.x += 22 * t; v.rot += 0.3; }); }).then(function () { M.ovillos = []; });
        (M.repisa || []).forEach(function (par, k) { par.forEach(function (ob) { if (ob.vivo) self.tw({ targets: ob.cont, y: ob.cont.y - 18, duration: 240, yoyo: true, repeat: 4, delay: k * 120 }); }); });
        var lluvia = setInterval(function () { if (escena) self.chispas(Math.random() * W, -20, 3, "burbuja", COL_OVILLO, { vel: 60, g: 140, vida: 4, s: 0.7, confeti: true, ang: Math.PI / 2, abre: 1 }); }, 110);
        this.motaGira();
        return sleep(3200).then(function () { clearInterval(lluvia); M.baile = 0; });
    };


    // ================================================================== ACTIVIDAD 4: el Telar Giratorio (girar la rueda y pisar el pedal)

    var COL_FRANJA = [0xf783ac, 0xb197fc, 0x74c0fc, 0xffd43b];
    function enPedal(x, y) { var p = L.telar.pedal; return Math.abs(x - p.x) < p.w / 2 + 10 && Math.abs(y - p.y) < p.h / 2 + 16; }
    function enRueda(x, y) { var c = L.telar.centro, d = dist(x, y, c.x, c.y); return d > 40 && d < L.telar.radio + 80; }
    P.montarTelar = function () {
        this.M = { rot: 0, vel: 0, paso: Math.PI * 2 / 3, rueda: [], aguja: 0, enAguja: -1, ultima: -1, pisando: false, pedalT: 0, disparo: false, hiloLuz: -1, flojo: 0, franjas: [], lanz: 0, lanzVel: 0.25, baile: 0, quieta: false };
        this.ponerMota(L.telar.mota, 0.4);
    };
    function anguloSlot(M, k) { return M.rot + k * M.paso - Math.PI / 2; }
    function posSlot(M, k) { var C = L.telar.centro, a = anguloSlot(M, k); return { x: C.x + Math.cos(a) * L.telar.radio, y: C.y + Math.sin(a) * L.telar.radio }; }
    /** Índice de la bobina que está bajo la aguja (arriba). */
    function slotArriba(M) { var n = M.rueda.length; return ((Math.round(-M.rot / M.paso) % n) + n) % n; }
    P.ponerTelar = function (r) {
        var self = this, M = this.M, T = L.telar, n = r.opciones.length;
        var mod = this.crearObj(r.modelo, T.modelo.x, -120, 0.44); mod.modelo = true;
        M.modelo = mod;
        M.paso = Math.PI * 2 / n;
        M.rot = Math.PI / n; M.vel = 0; M.enAguja = -1; M.ultima = -1; M.pedalT = 0; M.disparo = false;
        M.rueda = r.opciones.map(function (id, k) { var o = self.crearObj(id, T.centro.x, T.centro.y, 0.05); o.rueda = true; o.k = k; return o; });
        sonar("motor");
        // la rueda entra girando y las bobinas aparecen una a una; la seda baja del travesaño
        return Promise.all([
            this.tw({ targets: mod.cont, y: T.modelo.y, duration: 900, ease: "Bounce.easeOut" }),
            this.anim(1200, function (t) { M.rot = Math.PI / n + (1 - t) * 3; M.rueda.forEach(function (o) { o.cont.setScale(lerp(0.05, 0.34, clamp(t * 1.5 - o.k * 0.15, 0, 1))); }); }, "Sine.easeOut")
        ]).then(function () { M.rueda.forEach(function (o) { o.s = 0.34; o.cont.setScale(0.34); }); M.vel = 0; });
    };
    GESTOS.telar = {
        bajar: function (x, y, p) {
            var M = this.M;
            if (enPedal(x, y)) { p.pedal = true; M.pisando = true; M.pedalT = 0; M.disparo = false; sonar("agarrar"); return; }
            if (!enRueda(x, y)) return;
            var C = L.telar.centro;
            p.rueda = true; p.ang = Math.atan2(y - C.y, x - C.x); p.t = performance.now();
            M.vel = 0; M.girando = true;
            this.motaMira(x);
        },
        mover: function (x, y, p) {
            var M = this.M;
            if (!p.rueda) return;
            var C = L.telar.centro, a = Math.atan2(y - C.y, x - C.x), d = a - p.ang;
            if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
            p.ang = a;
            var ahora = performance.now(), dts = Math.max(0.008, (ahora - p.t) / 1000); p.t = ahora;
            M.rot += d; M.vel = lerp(M.vel, d / dts, 0.5);
            if (Math.random() < 0.2) sonar("engranaje");
        },
        subir: function (x, y, p) {
            var M = this.M;
            if (p.pedal) { M.pisando = false; return; }
            if (!p.rueda) return;
            M.girando = false;
            // un toque (sin girar) sobre una bobina la lleva hasta la aguja
            if (p.mov < 12) {
                var o = this.objEn(x, y, 80, function (k) { return k.rueda && !k.hecho; });
                if (o) { var objetivo = -o.k * M.paso, d = objetivo - M.rot; d = ((d % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI; M.vel = d * 2.6; }
            }
            M.vel = clamp(M.vel, -9, 9);
        }
    };
    /** Pedal mantenido el tiempo justo: la aguja baja, un hilo de luz une la bobina con la seda y el telar decide. */
    P.jugadaTelar = function (o, demo) {
        var self = this, M = this.M;
        this.ocupado = true;
        o.jugando = true;
        sonar("palanca");
        return this.anim(260, function (t) { M.aguja = t; }).then(function () {
            sonar("escaneo");
            return self.anim(Number(S.act.escaneoMs) || 1000, function (t) { M.hiloLuz = t; });
        }).then(function () {
            M.hiloLuz = -1;
            var ok = demo ? true : o.id === self.reto.pareja;
            if (ok) {
                o.hecho = true;
                var anim = self.aciertoTelar(M.modelo, o, demo);
                if (!demo) self.jugo(o.id, anim);
                return anim;
            }
            self.jugo(o.id);
            return self.errorTelar(o);
        });
    };
    /** Acierto: la bobina viaja al telar junto a la seda, se trenzan, la lanzadera teje una franja nueva y la pareja queda en la tela. */
    P.aciertoTelar = function (mod, o, demo) {
        var self = this, M = this.M, T = L.telar, tela = T.tela, k = demo ? -1 : M.franjas.length, col = COL_FRANJA[Math.max(0, k) % 4];
        sonar("ensamble");
        this.destello(0xd0ebff, 0.3);
        o.rueda = false;
        var x0 = o.cont.x, y0 = o.cont.y;
        return Promise.all([
            this.anim(300, function (t) { M.aguja = 1 - t; }),
            this.anim(900, function (t) { o.cont.x = lerp(x0, T.modelo.x + 90, t); o.cont.y = lerp(y0, T.modelo.y, t) - Math.sin(t * Math.PI) * 150; o.cont.setScale(lerp(0.34, 0.4, t)); }),
            this.tw({ targets: mod.cont, x: T.modelo.x - 50, duration: 600 })
        ]).then(function () {
            sonar("entrelazar");
            self.chispas(T.modelo.x + 20, T.modelo.y, 18, "estrellita", [col, DORADO, 0xffffff], { vel: 180, g: 60, vida: 1, s: 0.4, add: true });
            self.motaSalta(2);
            // la lanzadera cruza el telar y teje una franja del color de la pareja
            var fr = { col: col, a: 0, ids: [mod.id, o.id] };
            if (!demo) M.franjas.push(fr);
            M.lanzVel = 3;
            sonar("tela");
            return Promise.all([
                self.anim(1100, function (t) { fr.a = t; }),
                self.tw({ targets: [mod.cont, o.cont], alpha: 0, scale: 0.1, y: tela.y + tela.h - 20 - Math.max(0, k) * 34, duration: 900, delay: 200, ease: "Sine.easeIn" })
            ]).then(function () { M.lanzVel = 0.25; if (!demo) fr.listo = true; });
        }).then(function () {
            return demo ? sleep(300) : self.insignia(T.modelo.x + 20, T.modelo.y - 80);
        });
    };
    /** Error: la aguja rebota, el hilo se afloja, la bobina tiembla y la rueda se desliza a otra posición. */
    P.errorTelar = function (o) {
        var self = this, M = this.M, mod = M.modelo;
        sonar("desacuerdo");
        this.motaDuda();
        M.flojo = 1;
        if (mod) setTimeout(function () { if (escena && mod.vivo) { self.explorar(mod, true); self.puff(mod); } }, 500);
        return Promise.all([
            this.anim(500, function (t) { M.aguja = (1 - t) * (1 + Math.sin(t * Math.PI * 3) * 0.3); }),
            this.errorAnim(o)
        ]).then(function () {
            M.aguja = 0; o.jugando = false;
            M.vel = M.paso * 2.6 * (Math.random() < 0.5 ? 1 : -1);
            self.ocupado = false;
        });
    };
    P.salidaTelar = function () {
        var self = this, M = this.M, C = L.telar.centro;
        sonar("motor");
        var quedan = M.rueda.filter(function (o) { return o.vivo && !o.hecho; });
        quedan.forEach(function (o) { o.rueda = false; });
        return Promise.all(quedan.map(function (o) { return self.tw({ targets: o.cont, x: C.x, y: C.y, scale: 0.05, alpha: 0, duration: 600, ease: "Sine.easeIn" }); })).then(function () { M.rueda = []; });
    };
    P.dibujarTelar = function (dt) {
        var M = this.M, T = L.telar, C = T.centro, R0 = T.radio, b = this.gBase, g = this.gObj, f = this.gFx, t = this.t, self = this, k;
        b.clear(); g.clear(); f.clear();
        M.flojo = Math.max(0, M.flojo - dt * 0.7);
        // inercia de la rueda y encaje suave de la bobina más cercana bajo la aguja
        if (!M.girando && M.rueda.length) {
            if (Math.abs(M.vel) > 0.25) { M.rot += M.vel * dt; M.vel *= Math.exp(-2.2 * dt); M.quieta = false; }
            else {
                M.vel = 0;
                var meta = Math.round(M.rot / M.paso) * M.paso;
                M.rot = lerp(M.rot, meta, 1 - Math.exp(-10 * dt));
                if (Math.abs(M.rot - meta) < 0.01 && !M.quieta) {
                    M.quieta = true;
                    var idx = slotArriba(M), ob = M.rueda[idx];
                    M.enAguja = idx;
                    if (ob && !ob.hecho && idx !== M.ultima) { M.ultima = idx; sonar("hiloTenso", idx); this.explorar(ob); }
                }
            }
        } else M.quieta = false;
        if (!M.quieta) M.enAguja = -1;
        // la rueda: aro de madera, rayos y bobinas
        var gir = M.rot;
        b.fillStyle(0x000000, 0.22); b.fillCircle(C.x + 8, C.y + 10, R0 + 20);
        b.lineStyle(22, 0x8a5a2b, 1); b.strokeCircle(C.x, C.y, R0);
        b.lineStyle(6, 0xc08a50, 1); b.strokeCircle(C.x, C.y, R0 + 8);
        for (k = 0; k < 8; k++) { var a = gir + k * Math.PI / 4; b.lineStyle(10, 0xa0662c, 1); b.lineBetween(C.x, C.y, C.x + Math.cos(a) * (R0 - 10), C.y + Math.sin(a) * (R0 - 10)); }
        b.fillStyle(0xfcc419, 1); b.fillCircle(C.x, C.y, 30); b.lineStyle(4, 0xa66a00, 1); b.strokeCircle(C.x, C.y, 30);
        M.rueda.forEach(function (o) {
            if (!o.vivo || !o.rueda) return;
            var p = posSlot(M, o.k);
            b.fillStyle(COL_FRANJA[o.k % 4], 0.85); b.fillCircle(p.x, p.y, 58); b.lineStyle(4, 0xffffff, 0.7); b.strokeCircle(p.x, p.y, 58);
            if (!o.jugando && !o.hecho) o.cont.setPosition(p.x, p.y);
        });
        // la aguja arriba (baja al pisar el pedal) y el marcador de la bobina elegida
        var ag = T.aguja, ya = ag.y + M.aguja * 50;
        b.fillStyle(0x495057, 1); b.fillRoundedRect(ag.x - 40, ag.y - 56, 80, 24, 8);
        b.lineStyle(6, 0xced4da, 1); b.lineBetween(ag.x, ag.y - 32, ag.x, ya); b.fillStyle(0xced4da, 1); b.fillTriangle(ag.x - 5, ya, ag.x + 5, ya, ag.x, ya + 18);
        if (M.enAguja >= 0 && M.rueda[M.enAguja] && !M.rueda[M.enAguja].hecho) { f.lineStyle(6, DORADO, 0.55 + Math.sin(t * 6) * 0.3); f.strokeCircle(C.x, C.y - R0, 70); }
        // hilo que va de la aguja a la seda del telar (flojo tras un error; de luz mientras el telar compara)
        var mo = M.modelo;
        if (mo && mo.vivo && mo.cont.alpha > 0.5) {
            var pts = [], x1 = ag.x, y1 = ag.y - 40, x2 = mo.cont.x + 40, y2 = mo.cont.y - 50, comba = 40 + M.flojo * 80;
            for (k = 0; k <= 16; k++) { var q = k / 16; pts.push({ x: lerp(x1, x2, q), y: lerp(y1, y2, q) + Math.sin(q * Math.PI) * comba + (M.flojo ? Math.sin(q * 20 + t * 12) * 8 * M.flojo : 0) }); }
            b.lineStyle(3, 0xfff3bf, 0.9); b.strokePoints(pts, false);
            if (M.hiloLuz >= 0) { var pl = pts[Math.min(16, Math.floor(M.hiloLuz * 16))]; f.fillStyle(0xffffff, 0.9); f.fillCircle(pl.x, pl.y, 8); f.fillStyle(DORADO, 0.35); f.fillCircle(pl.x, pl.y, 20); f.lineStyle(6, 0x99e9f2, 0.5); f.strokePoints(pts.slice(0, Math.floor(M.hiloLuz * 16) + 1), false); }
        }
        // la tela tejida: franjas que crecen de abajo hacia arriba, con las parejas bordadas
        var tela = T.tela;
        M.franjas.forEach(function (fr, i) {
            var yb = tela.y + tela.h - (i + 1) * 34, w = tela.w * fr.a;
            g.fillStyle(fr.col, 1); g.fillRect(tela.x, yb, w, 32);
            g.lineStyle(1.5, 0xffffff, 0.45); for (var s = 0; s < w; s += 8) g.lineBetween(tela.x + s, yb, tela.x + s + 4, yb + 32);
            if (fr.listo && !fr.ims) {
                fr.ims = fr.ids.map(function (id, j) { var key = self.textures.exists("obj-" + id) ? "obj-" + id : "punto"; return self.cosa(self.img(key, tela.x + tela.w / 2 + (j ? 26 : -26), yb + 16, 0.12).setDepth(28)); });
            }
            if (fr.ims) fr.ims.forEach(function (im, j) { im.y = yb + 16 - (M.baile ? Math.abs(Math.sin(t * 8 + i + j)) * 8 : 0); });
        });
        // la lanzadera cruza el telar
        M.lanz += M.lanzVel * dt;
        var lx = tela.x + (0.5 + 0.5 * Math.sin(M.lanz * Math.PI)) * tela.w, ly = tela.y + tela.h - M.franjas.length * 34 - 14;
        g.fillStyle(0xc08a50, 1); g.fillEllipse(lx, ly, 46, 14); g.fillStyle(0xfff3bf, 1); g.fillCircle(lx, ly, 4);
        // el pedal: se hunde al pisarlo y se llena mientras se mantiene
        var pd = T.pedal, puede = M.enAguja >= 0 && !this.ocupado && M.rueda[M.enAguja] && !M.rueda[M.enAguja].hecho;
        if (M.pisando && puede && !M.disparo) { M.pedalT += dt * 1000; if (M.pedalT >= (Number(S.act.pedalMs) || 700)) { M.disparo = true; this.jugadaTelar(M.rueda[M.enAguja]); } }
        else if (!M.pisando) M.pedalT = Math.max(0, M.pedalT - dt * 2000);
        var hund = M.pisando ? 8 : 0, prog = clamp(M.pedalT / (Number(S.act.pedalMs) || 700), 0, 1);
        b.fillStyle(0x3b2208, 1); b.fillRoundedRect(pd.x - pd.w / 2 + 6, pd.y - pd.h / 2 + 14, pd.w, pd.h, 14);
        b.fillStyle(puede ? 0xa0662c : 0x6b4423, 1); b.fillRoundedRect(pd.x - pd.w / 2, pd.y - pd.h / 2 + hund, pd.w, pd.h, 14);
        b.lineStyle(4, puede ? 0xfcc419 : 0x495057, 1); b.strokeRoundedRect(pd.x - pd.w / 2, pd.y - pd.h / 2 + hund, pd.w, pd.h, 14);
        if (prog > 0) { b.fillStyle(DORADO, 0.85); b.fillRoundedRect(pd.x - pd.w / 2 + 6, pd.y - pd.h / 2 + hund + pd.h - 14, (pd.w - 12) * prog, 8, 4); }
        // huellita de pie sobre el pedal
        b.fillStyle(0xfff3bf, puede ? 0.9 : 0.4); b.fillEllipse(pd.x, pd.y + hund, 30, 40);
        [[-12, -26], [-4, -30], [4, -30], [12, -26]].forEach(function (d) { b.fillCircle(pd.x + d[0], pd.y + hund + d[1], 5); });
        if (puede && !M.pisando) { f.lineStyle(5, 0xffffff, 0.25 + Math.sin(t * 4) * 0.2); f.strokeRoundedRect(pd.x - pd.w / 2 - 6, pd.y - pd.h / 2 - 6, pd.w + 12, pd.h + 12, 18); }
        // chispas de hilo cuando la rueda gira rápido
        if (Math.abs(M.vel) > 2 && Math.random() < 0.3) { var pa = Math.random() * Math.PI * 2; this.chispas(C.x + Math.cos(pa) * R0, C.y + Math.sin(pa) * R0, 1, "punto", [0xfff3bf, 0xffffff], { vel: 60, g: 80, vida: 0.5, s: 0.25 }); }
    };
    P.celebrarTelar = function () {
        var self = this, M = this.M;
        sonar("fanfarria"); sonar("motor");
        this.destello(0xd0ebff, 0.5);
        M.baile = 1; M.vel = 9; M.lanzVel = 2;
        var lluvia = setInterval(function () { if (escena) self.chispas(Math.random() * W, -20, 5, "confeti", CONFETI, { vel: 80, g: 160, vida: 4, s: 0.8, confeti: true, ang: Math.PI / 2, abre: 1 }); }, 100);
        this.motaGira();
        return sleep(3200).then(function () { clearInterval(lluvia); M.baile = 0; M.lanzVel = 0.25; });
    };


    // ------------------------------------------------------------------ ciclo de actividades y retos

    var MONTAR = { hilo: "montarPortal", vuelo: "montarVuelo", ovillos: "montarOvillos", telar: "montarTelar" };
    var PONER = { hilo: "ponerPortal", vuelo: "ponerVuelo", ovillos: "ponerOvillos", telar: "ponerTelar" };
    var DIBUJAR = { hilo: "dibujarPortal", vuelo: "dibujarVuelo", ovillos: "dibujarOvillos", telar: "dibujarTelar" };
    var CELEBRAR = { hilo: "celebrarPortal", vuelo: "celebrarVuelo", ovillos: "celebrarOvillos", telar: "celebrarTelar" };
    var SALIDA = { hilo: "salidaPortal", vuelo: "salidaVuelo", ovillos: "salidaOvillos", telar: "salidaTelar" };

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
        var self = this, act = S.acts[a] || {}, mec = act.mecanica || "hilo";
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
        var mec = (S.acts[a] || {}).mecanica || "hilo";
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
            if (mec === "hilo" && self.M.fus) self.M.fus = null;
            self.hover = null;
            var c = S.ctxAct, clave = "pednia-pareja-seda-" + act.id + "-" + i, anterior = null;
            try { anterior = global.sessionStorage.getItem(clave); } catch (e) { /* sin almacenamiento */ }
            var r = R.sortearReto(act, i, S.fichas, S.grupos, Math.random, {
                objsUsados: c.objsUsados, modelosPartida: S.partida.modelos, posAnterior: c.posAnterior, posCuentas: c.posCuentas,
                primeraVez: S.primeraVez && act.mecanica === "hilo" && i === 0, firmaAnterior: anterior, conjuntoAnterior: S.conjuntoAnterior
            });
            if (r.respaldo) console.warn("[Pareja] reto de respaldo en " + act.id + " " + (i + 1), r.avisos);
            try { global.sessionStorage.setItem(clave, r.firma); } catch (e) { /* nada */ }
            if (act.mecanica === "hilo" && i === 0) S.primeraVez = false;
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
        if (mec === "hilo") pts = que === "opciones" ? opciones : [L.portal.modelo, L.portal.centro];
        else if (mec === "vuelo") pts = que === "opciones" ? opciones : [L.vuelo.modelo];
        else if (mec === "ovillos") pts = que === "opciones" ? (M.ovillos || []).map(function (v) { return v; }) : [{ x: L.ovillos.cesta.x, y: L.ovillos.cesta.y - 40 }];
        else pts = que === "opciones" ? opciones : [L.telar.modelo, L.telar.pedal];
        pts.forEach(function (p, i) { setTimeout(function () { if (escena) { self.onda(p.x, p.y, 0xffe066, 1.6); sonar("chispa"); } }, i * 240); });
        return sleep(380 + pts.length * 240);
    };

    P.ayudaVisual = function () {
        var self = this, M = this.M, mec = this.mec;
        if (mec === "hilo") {
            // un hilito de luz sale de la seda, recorre el aire hacia las opciones y vuelve (no señala ninguna)
            var m = L.portal.modelo;
            this.onda(m.x, m.y, 0xffe066, 1.8);
            this.objs.forEach(function (o, i) { if (o.flota && !o.hecho) setTimeout(function () { if (escena && o.vivo) self.tw({ targets: o.cont, y: o.y0 - 16, duration: 180, yoyo: true }); }, 300 + i * 120); });
        }
        else if (mec === "vuelo") { if (M.modelo && M.modelo.vivo) { this.onda(M.modelo.cont.x, M.modelo.cont.y, 0xffe066, 1.8); this.explorar(M.modelo, true); } this.objs.forEach(function (o, i) { if (o.vuela && !o.hecho && o.vivo) setTimeout(function () { if (escena && o.vivo) self.onda(o.cont.x, o.cont.y, 0xffffff, 1.2); }, 300 + i * 200); }); }
        else if (mec === "ovillos") (M.ovillos || []).forEach(function (v, i) { if (!v.abierto) setTimeout(function () { if (escena) { v.tiembla = 1; self.onda(v.x, v.y, 0xffe066, 1.3); } }, i * 200); });
        else if (mec === "telar") { var C = L.telar.centro; this.onda(C.x, C.y, 0xffe066, 3); setTimeout(function () { if (escena) self.onda(L.telar.pedal.x, L.telar.pedal.y, 0xffe066, 1.4); }, 500); }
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
    /** La mano dibuja círculos sobre un punto (para desenrollar un ovillo). */
    P.circulosDemo = function (mano, cx, cy, r, vueltas, alPaso) {
        var self = this, n = Math.round(vueltas * 18), paso = Promise.resolve();
        for (var i = 0; i <= n; i++) (function (k) {
            paso = paso.then(function () {
                if (self.demoCancel) return;
                var a = k / 18 * Math.PI * 2, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
                mano(x, y, "presiona"); if (alPaso) alPaso(x, y);
                return sleep(45);
            });
        })(i);
        return paso;
    };
    P.demo = function (mano) {
        var self = this, mec = this.mec, d = (S.cfg.demo || {}), idM = d.modelo || "mantaSeda", idP = d.pareja || "retazoSeda";
        var ops = (d.opciones && d.opciones.length ? d.opciones : [idP]).slice();
        var otros = ops.filter(function (id) { return id !== idP; });
        this.demoCancel = false;
        var limpiar = function () { self.objs.filter(function (o) { return o.demo; }).forEach(function (o) { self.quitarObj(o); }); };
        var hecho = function () { return sleep(500).then(limpiar, limpiar); };
        if (mec === "hilo") {
            // la seda en el marco; opciones de práctica; la mano tiende un hilo de luz desde la seda hasta el retazo
            var m = L.portal, pos = m.ops[ops.length] || m.ops[3], mod = this.crearObj(idM, m.modelo.x, m.modelo.y, 0.6); mod.demo = true; mod.modelo = true;
            this.M.modelo = mod;
            var lista = ops.map(function (id, k) { var o = self.crearObj(id, pos[k].x, pos[k].y, 0.48); o.demo = true; o.flota = true; o.k = k; return o; });
            var o = lista.filter(function (k) { return k.id === idP; })[0] || lista[0];
            return this.entranObjs([mod].concat(lista)).then(function () { mano(m.modelo.x, m.modelo.y, "aparece"); return sleep(800); })
                .then(function () {
                    if (self.demoCancel) return;
                    mano(m.modelo.x, m.modelo.y, "presiona"); sonar("hiloTenso", 0);
                    self.M.hilo = { pts: [{ x: m.modelo.x, y: m.modelo.y }], estado: "traza" };
                    return self.manoA(mano, m.modelo.x, m.modelo.y, o.cont.x, o.cont.y, 1500, "presiona", function (x, y, q) { self.M.hilo.pts.push({ x: x, y: y + Math.sin(q * Math.PI) * -60 }); });
                })
                .then(function () { if (self.demoCancel) return; mano(o.cont.x, o.cont.y + 40, "viaja"); emitir("demoAcierto"); return self.jugadaPortal(o, true); })
                .then(function () { var f = self.M.fus; self.M.fus = null; self.M.modelo = null; self.M.hilo = null; self.ocupado = false; if (f) return self.tw({ targets: [f.im, f.halo], alpha: 0, scale: 0.01, duration: 500 }); })
                .then(hecho, hecho);
        }
        if (mec === "vuelo") {
            // las telas de práctica entran volando; la mano detiene el cepillo, luego el retazo, lo toca otra vez y se forma el banderín
            var V = L.vuelo, cs = V.centros[3], mv = this.crearObj(idM, V.modelo.x, V.modelo.y, 0.46); mv.demo = true; mv.modelo = true;
            this.M.modelo = mv;
            var vuelan = [otros[0] || idP, idP, otros[1] || idP].map(function (id, k) {
                var ob = self.crearObj(id, cs[k].x, cs[k].y, 0.42); ob.demo = true; ob.vuela = true; ob.k = k; ob.cx = cs[k].x; ob.cy = cs[k].y; ob.fase = k * 1.7; ob.det = 0; ob.detT = 1; ob.dx = 0; ob.dy = 0; return ob;
            });
            var v1 = vuelan[0], v2 = vuelan[1];
            var finV = function () { vuelan.forEach(function (ob) { ob.vuela = false; }); self.M.modelo = null; self.M.sel = null; self.ocupado = false; return hecho(); };
            return this.entranObjs([mv]).then(function () { return sleep(900); })
                .then(function () { if (self.demoCancel) return; mano(v1.cont.x, v1.cont.y, "aparece"); return sleep(300); })
                .then(function () { if (self.demoCancel) return; return self.tocarDemo(mano, v1.cont.x, v1.cont.y).then(function () { return self.detener(v1); }); })
                .then(function () { if (self.demoCancel) return; return self.manoA(mano, v1.cont.x, v1.cont.y, v2.cont.x, v2.cont.y, 500); })
                .then(function () { if (self.demoCancel) return; return self.tocarDemo(mano, v2.cont.x, v2.cont.y).then(function () { return self.detener(v2); }); })
                .then(function () { if (self.demoCancel) return; return sleep(400).then(function () { return self.tocarDemo(mano, v2.cont.x, v2.cont.y); }); })
                .then(function () { if (self.demoCancel) return; emitir("demoAcierto"); return self.jugadaVuelo(v2, true); })
                .then(finV, finV);
        }
        if (mec === "ovillos") {
            // dos ovillos de práctica: la mano gira sobre uno (cepillo), luego sobre el otro (retazo) y desliza el retazo a la cesta
            var O = L.ovillos, mc = this.crearObj(idM, O.cesta.x, O.cesta.y - 56, 0.42); mc.demo = true; mc.modelo = true;
            this.M.modelo = mc;
            this.M.ovillos = crearOvillos([otros[0] || idP, idP], [{ x: 620, y: 380 }, { x: 900, y: 380 }]);
            var w1 = this.M.ovillos[0], w2 = this.M.ovillos[1];
            var girar = function (v) { return self.circulosDemo(mano, v.x, v.y, 50, 2, function () { v.rot += 0.35; v.abre = Math.min(0.35, v.abre + 0.01); }).then(function () { if (!self.demoCancel) return self.abrirOvillo(v, true); }); };
            var finO = function () { self.M.ovillos = []; self.M.modelo = null; self.M.envoltura = null; self.ocupado = false; return hecho(); };
            return this.entranObjs([mc]).then(function () { mano(w1.x + 50, w1.y, "aparece"); return sleep(500); })
                .then(function () { if (!self.demoCancel) return girar(w1); })
                .then(function () { if (!self.demoCancel) return girar(w2); })
                .then(function (ob) {
                    if (!ob || self.demoCancel) return;
                    mano(ob.cont.x, ob.cont.y, "presiona"); sonar("agarrar");
                    return self.manoA(mano, ob.cont.x, ob.cont.y, O.cesta.x + 120, O.cesta.y - 50, 900, "presiona", function (x, y) { ob.cont.x = x; ob.cont.y = y; })
                        .then(function () { mano(O.cesta.x + 160, O.cesta.y + 40, "viaja"); emitir("demoAcierto"); return self.jugadaOvillo(ob, true); });
                })
                .then(function () { return sleep(400); })
                .then(finO, finO);
        }
        if (mec === "telar") {
            // la rueda trae cepillo, retazo y cuchara; la mano la gira hasta el retazo y mantiene pisado el pedal
            var T = L.telar, M = this.M, mt = this.crearObj(idM, T.modelo.x, T.modelo.y, 0.44); mt.demo = true; mt.modelo = true;
            M.modelo = mt; M.paso = Math.PI * 2 / 3; M.rot = 0; M.vel = 0; M.ultima = -1;
            M.rueda = [otros[0] || idP, idP, otros[1] || idP].map(function (id, k) { var ob = self.crearObj(id, T.centro.x, T.centro.y, 0.34); ob.demo = true; ob.rueda = true; ob.k = k; return ob; });
            var C = T.centro, R0 = T.radio, ot = M.rueda[1], pd = T.pedal;
            var finT = function () { M.rueda = []; M.modelo = null; M.pisando = false; M.pedalT = 0; M.aguja = 0; M.rot = 0; M.girando = false; self.ocupado = false; return hecho(); };
            return this.entranObjs([mt]).then(function () { var a = -Math.PI / 2 + M.paso; mano(C.x + Math.cos(a) * R0, C.y + Math.sin(a) * R0, "aparece"); return sleep(600); })
                .then(function () {
                    if (self.demoCancel) return;
                    // girar: la mano arrastra por el aro y la rueda la sigue hasta dejar el retazo bajo la aguja
                    M.girando = true; sonar("engranaje");
                    var a0 = -Math.PI / 2 + M.paso, r0 = M.rot, n = 24, paso = Promise.resolve();
                    for (var i = 1; i <= n; i++) (function (k) { paso = paso.then(function () { if (self.demoCancel) return; var a = a0 - M.paso * k / n; M.rot = r0 - M.paso * k / n; mano(C.x + Math.cos(a) * R0, C.y + Math.sin(a) * R0, "presiona"); return sleep(55); }); })(i);
                    return paso.then(function () { M.girando = false; return sleep(700); });
                })
                .then(function () { if (self.demoCancel) return; return self.manoA(mano, C.x, C.y - R0, pd.x, pd.y, 700); })
                .then(function () { if (self.demoCancel) return; mano(pd.x, pd.y, "presiona"); M.pisando = true; M.disparo = true; sonar("agarrar"); return self.anim(Number(S.act.pedalMs) || 700, function (t) { M.pedalT = t * (Number(S.act.pedalMs) || 700); }); })
                .then(function () { M.pisando = false; if (self.demoCancel) return; mano(pd.x + 60, pd.y + 30, "viaja"); emitir("demoAcierto"); return self.jugadaTelar(ot, true); })
                .then(finT, finT);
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
        // en el centro, la manta de seda que ondula y Sedita
        var lija = this.cosa(this.img(this.textures.exists("obj-mantaSeda") ? "obj-mantaSeda" : "punto", W / 2 - 34, 372, 0.3).setDepth(85).setAlpha(0));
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
                var e = escena, P2 = global.EscenaPareja.probar, M = e.M;
                await P2.libre();
                if (e.mec === "hilo") {
                    var o = e.objs.filter(function (k) { return k.id === id && !k.modelo; })[0]; if (!o) return;
                    var m0 = M.modelo.cont, ax = m0.x, ay = m0.y, bx = o.cont.x, by = o.cont.y;
                    e.bajar(ax, ay, 91, false);
                    for (var s1 = 1; s1 <= 10; s1++) { e.mover(lerp(ax, bx, s1 / 10), lerp(ay, by, s1 / 10) - Math.sin(s1 / 10 * Math.PI) * 50, 91); await sleep(30); }
                    await e.subir(bx, by, 91);
                }
                if (e.mec === "vuelo") {
                    var v = e.objs.filter(function (k) { return k.id === id && k.vuela && !k.modelo; })[0]; if (!v) return;
                    if (!(v.det > 0)) { await P2.tocar(v.cont.x, v.cont.y); }
                    for (var w = 0; w < 40 && !v.listo; w++) await sleep(100);
                    await P2.tocar(v.cont.x, v.cont.y);
                }
                if (e.mec === "ovillos") {
                    var ov = (M.ovillos || []).filter(function (k) { return k.id === id; })[0]; if (!ov) return;
                    if (!ov.abierto) {
                        e.bajar(ov.x + 50, ov.y, 91, false);
                        for (var q = 1; q <= 60 && !ov.abriendo; q++) { var an = q * 0.5; e.mover(ov.x + Math.cos(an) * 50, ov.y + Math.sin(an) * 50, 91); await sleep(16); }
                        await e.subir(ov.x + 50, ov.y, 91);
                        for (var w2 = 0; w2 < 60 && !(ov.o && ov.o.listo); w2++) await sleep(100);
                    }
                    var ob = ov.o, ce = L.ovillos.cesta, x0 = ob.cont.x, y0 = ob.cont.y;
                    e.bajar(x0, y0, 91, false);
                    for (var s2 = 1; s2 <= 10; s2++) { e.mover(lerp(x0, ce.x, s2 / 10), lerp(y0, ce.y - 30, s2 / 10), 91); await sleep(40); }
                    await e.subir(ce.x, ce.y - 30, 91);
                }
                if (e.mec === "telar") {
                    var bo = M.rueda.filter(function (k) { return k.id === id; })[0]; if (!bo) return;
                    var obj = -bo.k * M.paso, d = obj - M.rot; d = ((d % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI; M.rot += d; M.vel = 0; M.quieta = false;
                    for (var w3 = 0; w3 < 40 && !(M.quieta && M.enAguja === bo.k); w3++) await sleep(50);
                    var pd = L.telar.pedal;
                    e.bajar(pd.x, pd.y, 91, false);
                    for (var w4 = 0; w4 < 40 && !e.ocupado; w4++) await sleep(50);
                    await e.subir(pd.x, pd.y, 91);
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