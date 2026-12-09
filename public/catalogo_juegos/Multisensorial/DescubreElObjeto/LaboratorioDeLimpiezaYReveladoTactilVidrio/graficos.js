/**
 * GraficosLimpieza — todo lo que se pinta del «Laboratorio de Limpieza y Revelado Táctil» (canvas 2D, horneado una vez).
 * La escena (escena.js) solo convierte estos lienzos en texturas de Phaser y los mueve; nunca redibuja por cuadro.
 *
 * Mundo de 1600 × 900. La ventana del laboratorio ocupa VENTANA (x, y, w, h) en el mundo: la pared tiene ese hueco y,
 * detrás, se ve el paisaje. Encima del paisaje va la suciedad (un CanvasTexture que la escena borra con el dedo) y,
 * encima de todo, el marco.
 *
 *   G.claves()               nombres de las texturas fijas.
 *   G.lienzo(k)              el lienzo de la textura k (pintado al pedirlo la primera vez).
 *   G.pintarSuciedad(ctx, tipo, w, h)   polvo | lluvia | escarcha | barro, sobre el lienzo de la suciedad.
 *   G.pincel()               lienzo del pincel suave con el que se borra.
 *   G.VENTANA, G.PAISAJES, G.MATERIALES
 */
(function (global) {
    "use strict";

    var V = { x: 450, y: 80, w: 700, h: 440 };
    var PAISAJES = ["montana", "mar", "nieve", "pradera", "desierto", "noche"];
    var MATERIALES = ["vidrio", "piedra", "madera", "ladrillo", "metal", "carton"];
    var cache = {};
    var semilla = 1;

    function azar() { semilla = (semilla * 16807) % 2147483647; return (semilla - 1) / 2147483646; }
    function sembrar(n) { semilla = n || 1; }
    function entre(a, b) { return a + azar() * (b - a); }
    function lienzo(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
    function lin(c, x0, y0, x1, y1, paradas) { var g = c.createLinearGradient(x0, y0, x1, y1); paradas.forEach(function (p) { g.addColorStop(p[0], p[1]); }); return g; }
    function rad(c, x, y, r0, r1, paradas) { var g = c.createRadialGradient(x, y, r0, x, y, r1); paradas.forEach(function (p) { g.addColorStop(p[0], p[1]); }); return g; }
    function redondo(c, x, y, w, h, r) {
        c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r); c.lineTo(x + w, y + h - r);
        c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
    }
    function poli(c, pts) { c.beginPath(); c.moveTo(pts[0], pts[1]); for (var i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); }
    function estrella(c, x, y, r, puntas, rin) {
        c.beginPath();
        for (var i = 0; i < puntas * 2; i++) { var a = -Math.PI / 2 + i * Math.PI / puntas, rr = i % 2 ? r * (rin || 0.4) : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
        c.closePath();
    }

    // ------------------------------------------------------------------ piezas genéricas

    function pPunto() { var c = lienzo(64, 64), x = c.getContext("2d"); x.fillStyle = rad(x, 32, 32, 0, 32, [[0, "rgba(255,255,255,1)"], [0.45, "rgba(255,255,255,0.55)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(0, 0, 64, 64); return c; }
    function pResplandor() { var c = lienzo(256, 256), x = c.getContext("2d"); x.fillStyle = rad(x, 128, 128, 0, 128, [[0, "rgba(255,255,255,0.9)"], [0.3, "rgba(255,255,255,0.35)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(0, 0, 256, 256); return c; }
    function pChispa() {
        var c = lienzo(48, 48), x = c.getContext("2d");
        x.fillStyle = rad(x, 24, 24, 0, 24, [[0, "rgba(255,255,255,1)"], [0.25, "rgba(255,255,255,0.5)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(0, 0, 48, 48);
        x.fillStyle = "#fff"; estrella(x, 24, 24, 23, 4, 0.16); x.fill(); return c;
    }
    function pAro() { var c = lienzo(128, 128), x = c.getContext("2d"); x.strokeStyle = "#fff"; x.lineWidth = 7; x.shadowColor = "#fff"; x.shadowBlur = 10; x.beginPath(); x.arc(64, 64, 52, 0, Math.PI * 2); x.stroke(); return c; }
    function pBlanco() { var c = lienzo(4, 4), x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, 4, 4); return c; }
    function pRayo() { var c = lienzo(140, 512), x = c.getContext("2d"); x.fillStyle = lin(x, 0, 0, 140, 0, [[0, "rgba(255,255,255,0)"], [0.5, "rgba(255,255,255,0.8)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(0, 0, 140, 512); x.globalCompositeOperation = "destination-in"; x.fillStyle = lin(x, 0, 0, 0, 512, [[0, "rgba(0,0,0,1)"], [1, "rgba(0,0,0,0)"]]); x.fillRect(0, 0, 140, 512); return c; }
    function pMota() { var c = lienzo(20, 20), x = c.getContext("2d"); x.fillStyle = rad(x, 10, 10, 0, 10, [[0, "rgba(255,255,255,0.95)"], [0.6, "rgba(255,255,255,0.6)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(0, 0, 20, 20); return c; }
    function pBurbuja() {
        var c = lienzo(48, 48), x = c.getContext("2d");
        x.fillStyle = rad(x, 24, 24, 10, 22, [[0, "rgba(255,255,255,0.05)"], [0.8, "rgba(200,240,255,0.35)"], [1, "rgba(255,255,255,0.9)"]]); x.beginPath(); x.arc(24, 24, 21, 0, Math.PI * 2); x.fill();
        x.fillStyle = "rgba(255,255,255,0.95)"; x.beginPath(); x.ellipse(16, 15, 6, 3.5, -0.7, 0, Math.PI * 2); x.fill(); return c;
    }
    function pGota() {
        var c = lienzo(24, 34), x = c.getContext("2d");
        x.fillStyle = lin(x, 0, 0, 24, 34, [[0, "rgba(230,250,255,0.95)"], [1, "rgba(120,190,230,0.85)"]]);
        x.beginPath(); x.moveTo(12, 1); x.quadraticCurveTo(23, 18, 20, 25); x.arc(12, 24, 8.5, 0.2, Math.PI - 0.2); x.quadraticCurveTo(1, 18, 12, 1); x.fill();
        x.fillStyle = "#fff"; x.beginPath(); x.ellipse(9, 21, 2.5, 4, 0.3, 0, Math.PI * 2); x.fill(); return c;
    }
    function pArcoiris() {
        var c = lienzo(V.w, 160), x = c.getContext("2d"), cols = ["#ff6b6b", "#ffa94d", "#ffe066", "#8ce99a", "#74c0fc", "#b197fc"];
        cols.forEach(function (col, i) { x.fillStyle = col; x.globalAlpha = 0.75; x.fillRect(0, 20 + i * 20, V.w, 20); });
        x.globalAlpha = 1; x.globalCompositeOperation = "destination-in";
        x.fillStyle = lin(x, 0, 0, V.w, 0, [[0, "rgba(0,0,0,0)"], [0.5, "rgba(0,0,0,1)"], [1, "rgba(0,0,0,0)"]]); x.fillRect(0, 0, V.w, 160);
        x.fillStyle = lin(x, 0, 0, 0, 160, [[0, "rgba(0,0,0,0)"], [0.25, "rgba(0,0,0,1)"], [0.75, "rgba(0,0,0,1)"], [1, "rgba(0,0,0,0)"]]); x.fillRect(0, 0, V.w, 160);
        return c;
    }
    function pReflejo() {
        var c = lienzo(V.w, V.h), x = c.getContext("2d");
        x.save(); x.translate(V.w * 0.3, 0); x.rotate(0.5);
        [[0, 70, 0.55], [100, 26, 0.4], [150, 12, 0.5], [420, 90, 0.3], [540, 20, 0.35]].forEach(function (b) {
            x.fillStyle = lin(x, b[0], 0, b[0] + b[1], 0, [[0, "rgba(255,255,255,0)"], [0.5, "rgba(255,255,255," + b[2] + ")"], [1, "rgba(255,255,255,0)"]]);
            x.fillRect(b[0], -400, b[1], 1400);
        });
        x.restore();
        x.fillStyle = lin(x, 0, 0, 0, V.h, [[0, "rgba(255,255,255,0.22)"], [0.3, "rgba(255,255,255,0)"], [1, "rgba(255,255,255,0.08)"]]); x.fillRect(0, 0, V.w, V.h);
        return c;
    }
    function pNube() {
        var c = lienzo(240, 110), x = c.getContext("2d");
        [[60, 70, 38], [105, 52, 48], [155, 62, 40], [190, 76, 28], [40, 82, 24]].forEach(function (b) {
            x.fillStyle = rad(x, b[0], b[1] - b[2] * 0.3, 2, b[2], [[0, "rgba(255,255,255,1)"], [0.75, "rgba(246,250,255,0.95)"], [1, "rgba(220,232,250,0.9)"]]);
            x.beginPath(); x.arc(b[0], b[1], b[2], 0, Math.PI * 2); x.fill();
        });
        x.fillStyle = "rgba(190,205,235,0.45)"; x.fillRect(20, 86, 200, 0);
        x.globalCompositeOperation = "source-atop"; x.fillStyle = lin(x, 0, 40, 0, 110, [[0, "rgba(255,255,255,0)"], [1, "rgba(170,190,225,0.55)"]]); x.fillRect(0, 0, 240, 110);
        return c;
    }
    function pAve() {
        var c = lienzo(48, 24), x = c.getContext("2d");
        x.strokeStyle = "#2b2d42"; x.lineWidth = 3.4; x.lineCap = "round";
        x.beginPath(); x.moveTo(3, 8); x.quadraticCurveTo(13, 2, 24, 14); x.quadraticCurveTo(35, 2, 45, 8); x.stroke();
        return c;
    }
    function pFoco() { var c = lienzo(320, 320), x = c.getContext("2d"); x.fillStyle = rad(x, 160, 160, 0, 160, [[0, "rgba(255,248,220,0.85)"], [0.35, "rgba(255,236,170,0.35)"], [1, "rgba(255,230,150,0)"]]); x.fillRect(0, 0, 320, 320); return c; }
    function pCono() {
        var c = lienzo(300, 512), x = c.getContext("2d");
        x.fillStyle = lin(x, 0, 0, 0, 512, [[0, "rgba(255,246,210,0.75)"], [1, "rgba(255,240,190,0)"]]);
        x.beginPath(); x.moveTo(130, 0); x.lineTo(170, 0); x.lineTo(300, 512); x.lineTo(0, 512); x.closePath(); x.fill();
        x.globalCompositeOperation = "destination-in"; x.fillStyle = lin(x, 0, 0, 300, 0, [[0, "rgba(0,0,0,0)"], [0.5, "rgba(0,0,0,1)"], [1, "rgba(0,0,0,0)"]]); x.fillRect(0, 0, 300, 512);
        return c;
    }

    // ------------------------------------------------------------------ el laboratorio

    /** Pared del fondo, techo y paredes laterales en perspectiva, con el hueco de la ventana. */
    function pPared() {
        var c = lienzo(1600, 900), x = c.getContext("2d");
        sembrar(7);
        // pared del fondo
        x.fillStyle = lin(x, 0, 50, 0, 660, [[0, "#3a2f6e"], [0.6, "#4a3c86"], [1, "#2d2456"]]); x.fillRect(0, 0, 1600, 900);
        for (var px = 210; px < 1400; px += 64) { x.fillStyle = "rgba(255,255,255,0.035)"; x.fillRect(px, 52, 3, 600); x.fillStyle = "rgba(0,0,0,0.12)"; x.fillRect(px + 3, 52, 2, 600); }
        // zócalo
        x.fillStyle = lin(x, 0, 560, 0, 640, [[0, "#2a2150"], [1, "#1c1638"]]); x.fillRect(200, 560, 1200, 90);
        x.fillStyle = "#6b58b8"; x.fillRect(200, 556, 1200, 6);
        // techo
        x.fillStyle = lin(x, 0, 0, 0, 52, [[0, "#151030"], [1, "#2a2254"]]); poli(x, [0, 0, 1600, 0, 1400, 52, 200, 52]); x.fill();
        for (var i = 0; i <= 8; i++) { var tx = 200 + i * 150, bx = i * 200; x.strokeStyle = "rgba(140,120,220,0.25)"; x.lineWidth = 3; x.beginPath(); x.moveTo(tx, 52); x.lineTo(bx, 0); x.stroke(); }
        x.fillStyle = "#7d6bd0"; x.fillRect(200, 50, 1200, 4);
        // paredes laterales
        [[0, 200, 1], [1600, 1400, -1]].forEach(function (s) {
            x.fillStyle = lin(x, s[0], 0, s[1], 0, [[0, "#1e1840"], [1, "#30285e"]]);
            poli(x, [s[0], 0, s[1], 52, s[1], 650, s[0], 780]); x.fill();
            x.strokeStyle = "rgba(0,0,0,0.35)"; x.lineWidth = 4; x.beginPath(); x.moveTo(s[1], 52); x.lineTo(s[1], 650); x.stroke();
        });
        // estantes de la pared izquierda (perspectiva) con frascos
        [[150, 250], [280, 360]].forEach(function (e) {
            var y0 = e[0], y1 = e[1];
            x.fillStyle = "#7a4c25"; poli(x, [10, y0 + 70, 190, y0 + 14, 190, y0 + 24, 10, y0 + 84]); x.fill();
            x.fillStyle = "#4b2b12"; poli(x, [10, y0 + 84, 190, y0 + 24, 190, y0 + 30, 10, y0 + 92]); x.fill();
            void y1;
        });
        // pizarra con un prisma dibujado (pared del fondo, izquierda)
        x.fillStyle = "#6b4a2b"; redondo(x, 226, 130, 196, 150, 10); x.fill();
        x.fillStyle = "#1f3b36"; redondo(x, 236, 140, 176, 130, 6); x.fill();
        x.strokeStyle = "rgba(255,255,255,0.8)"; x.lineWidth = 3; poli(x, [324, 165, 290, 235, 358, 235]); x.stroke();
        x.beginPath(); x.moveTo(250, 205); x.lineTo(306, 200); x.stroke();
        ["#ff8787", "#ffd43b", "#69db7c", "#74c0fc"].forEach(function (col, i) { x.strokeStyle = col; x.beginPath(); x.moveTo(340, 205 + i * 4); x.lineTo(398, 190 + i * 14); x.stroke(); });
        x.fillStyle = "rgba(255,255,255,0.7)"; x.font = "bold 18px Arial"; x.fillText("luz", 252, 196);
        // tubos de latón en la pared derecha
        x.lineCap = "round";
        [[1210, 54, 1210, 520, 16], [1380, 54, 1380, 600, 14], [1210, 520, 1380, 520, 14]].forEach(function (t) {
            x.strokeStyle = "#6b5222"; x.lineWidth = t[4] + 4; x.beginPath(); x.moveTo(t[0], t[1]); x.lineTo(t[2], t[3]); x.stroke();
            x.strokeStyle = "#d9a441"; x.lineWidth = t[4]; x.beginPath(); x.moveTo(t[0], t[1]); x.lineTo(t[2], t[3]); x.stroke();
            x.strokeStyle = "rgba(255,240,190,0.6)"; x.lineWidth = 3; x.beginPath(); x.moveTo(t[0] - 3, t[1]); x.lineTo(t[2] - 3, t[3]); x.stroke();
        });
        [[1210, 140], [1210, 420], [1380, 320]].forEach(function (u) { x.fillStyle = "#8a6a2a"; x.beginPath(); x.arc(u[0], u[1], 13, 0, Math.PI * 2); x.fill(); x.fillStyle = "#f0c36d"; x.beginPath(); x.arc(u[0] - 2, u[1] - 2, 7, 0, Math.PI * 2); x.fill(); });
        // caja del medidor de transparencia (la aguja y la luz las pone la escena)
        x.fillStyle = "rgba(0,0,0,0.3)"; redondo(x, 1222, 158, 160, 176, 20); x.fill();
        x.fillStyle = lin(x, 0, 150, 0, 330, [[0, "#c9a24b"], [1, "#6f5318"]]); redondo(x, 1215, 150, 160, 176, 20); x.fill();
        x.fillStyle = "#fff9e6"; x.beginPath(); x.arc(1295, 236, 62, 0, Math.PI * 2); x.fill();
        x.strokeStyle = "#7a5b16"; x.lineWidth = 6; x.stroke();
        for (var k = 0; k <= 10; k++) { var a = Math.PI * (0.8 + k * 0.14); x.strokeStyle = k > 6 ? "#1098ad" : "#868e96"; x.lineWidth = k % 5 ? 3 : 5; x.beginPath(); x.moveTo(1295 + Math.cos(a) * 46, 236 + Math.sin(a) * 46); x.lineTo(1295 + Math.cos(a) * 56, 236 + Math.sin(a) * 56); x.stroke(); }
        x.fillStyle = "#1098ad"; x.beginPath(); x.arc(1295, 236, 54, Math.PI * 1.78, Math.PI * 2.2); x.arc(1295, 236, 46, Math.PI * 2.2, Math.PI * 1.78, true); x.fill();
        x.fillStyle = "#3b2a5c"; x.font = "bold 15px Arial"; x.textAlign = "center"; x.fillText("TRANSPARENCIA", 1295, 316);
        // apliques de luz en la pared
        [[300, 380], [1300, 400]].forEach(function (l) {
            x.fillStyle = rad(x, l[0], l[1], 0, 110, [[0, "rgba(255,226,150,0.35)"], [1, "rgba(255,226,150,0)"]]); x.fillRect(l[0] - 110, l[1] - 110, 220, 220);
            x.fillStyle = "#c9a24b"; redondo(x, l[0] - 16, l[1] - 6, 32, 40, 8); x.fill();
            x.fillStyle = "#fff3bf"; x.beginPath(); x.ellipse(l[0], l[1] - 8, 20, 12, 0, 0, Math.PI * 2); x.fill();
        });
        // sombra de la ventana sobre la pared (profundidad)
        x.fillStyle = "rgba(10,6,30,0.45)"; redondo(x, V.x - 34, V.y - 24, V.w + 84, V.h + 74, 30); x.fill();
        // el hueco de la ventana
        x.clearRect(V.x, V.y, V.w, V.h);
        return c;
    }

    /** Marco volumétrico: madera por fuera, banda de latón con remaches, alféizar en perspectiva y biseles hacia dentro. */
    var MARCO = { x: 400, y: 36, w: 800, h: 560 };
    function pMarco() {
        var c = lienzo(MARCO.w, MARCO.h), x = c.getContext("2d");
        var ox = V.x - MARCO.x, oy = V.y - MARCO.y, b = 42;
        sembrar(11);
        // madera exterior
        x.fillStyle = lin(x, 0, 0, MARCO.w, MARCO.h, [[0, "#b07a43"], [0.5, "#8a5a2b"], [1, "#5e3a18"]]);
        redondo(x, ox - b, oy - b, V.w + b * 2, V.h + b * 2, 16); x.fill();
        x.save(); redondo(x, ox - b, oy - b, V.w + b * 2, V.h + b * 2, 16); x.clip();
        for (var i = 0; i < 70; i++) { x.strokeStyle = "rgba(60,30,8," + entre(0.08, 0.22) + ")"; x.lineWidth = entre(1, 2.5); var yy = entre(0, MARCO.h); x.beginPath(); x.moveTo(0, yy); x.bezierCurveTo(200, yy + entre(-8, 8), 500, yy + entre(-8, 8), MARCO.w, yy + entre(-6, 6)); x.stroke(); }
        x.restore();
        // luz arriba-izquierda, sombra abajo-derecha (volumen)
        x.strokeStyle = "rgba(255,230,190,0.55)"; x.lineWidth = 4; x.beginPath(); x.moveTo(ox - b + 8, oy + V.h + b - 10); x.lineTo(ox - b + 8, oy - b + 8); x.lineTo(ox + V.w + b - 10, oy - b + 8); x.stroke();
        x.strokeStyle = "rgba(40,18,4,0.6)"; x.lineWidth = 5; x.beginPath(); x.moveTo(ox + V.w + b - 4, oy - b + 10); x.lineTo(ox + V.w + b - 4, oy + V.h + b - 4); x.lineTo(ox - b + 10, oy + V.h + b - 4); x.stroke();
        // banda de latón
        x.strokeStyle = lin(x, 0, oy - 14, 0, oy + V.h + 14, [[0, "#ffe08a"], [0.5, "#c9962e"], [1, "#8a6316"]]); x.lineWidth = 12;
        redondo(x, ox - 12, oy - 12, V.w + 24, V.h + 24, 8); x.stroke();
        for (var r = 0; r < 4; r++) {
            var pts = r === 0 ? [[ox - 12, oy - 12]] : r === 1 ? [[ox + V.w + 12, oy - 12]] : r === 2 ? [[ox - 12, oy + V.h + 12]] : [[ox + V.w + 12, oy + V.h + 12]];
            pts.forEach(function (p) {
                x.fillStyle = "#6b4c10"; x.beginPath(); x.arc(p[0], p[1], 17, 0, Math.PI * 2); x.fill();
                x.fillStyle = lin(x, p[0] - 14, p[1] - 14, p[0] + 14, p[1] + 14, [[0, "#ffe9a8"], [1, "#a77a22"]]); estrella(x, p[0], p[1], 15, 8, 0.75); x.fill();
                x.fillStyle = "#5c400c"; x.beginPath(); x.arc(p[0], p[1], 5, 0, Math.PI * 2); x.fill();
            });
        }
        for (var k = 1; k < 9; k++) {
            [[ox - 12 + k * (V.w + 24) / 9, oy - 12], [ox - 12 + k * (V.w + 24) / 9, oy + V.h + 12]].forEach(function (p) { x.fillStyle = "#fff2c4"; x.beginPath(); x.arc(p[0] - 1, p[1] - 1, 3.5, 0, Math.PI * 2); x.fill(); x.fillStyle = "#7a5512"; x.beginPath(); x.arc(p[0] + 1, p[1] + 1, 2, 0, Math.PI * 2); x.fill(); });
        }
        for (var m = 1; m < 6; m++) {
            [[ox - 12, oy - 12 + m * (V.h + 24) / 6], [ox + V.w + 12, oy - 12 + m * (V.h + 24) / 6]].forEach(function (p) { x.fillStyle = "#fff2c4"; x.beginPath(); x.arc(p[0] - 1, p[1] - 1, 3.5, 0, Math.PI * 2); x.fill(); x.fillStyle = "#7a5512"; x.beginPath(); x.arc(p[0] + 1, p[1] + 1, 2, 0, Math.PI * 2); x.fill(); });
        }
        // biseles hacia dentro (el grosor del muro): arriba e izquierda en sombra, abajo con luz
        x.clearRect(ox, oy, V.w, V.h);
        x.fillStyle = lin(x, 0, oy, 0, oy + 22, [[0, "rgba(20,10,4,0.75)"], [1, "rgba(20,10,4,0)"]]); poli(x, [ox, oy, ox + V.w, oy, ox + V.w - 16, oy + 22, ox + 16, oy + 22]); x.fill();
        x.fillStyle = lin(x, ox, 0, ox + 18, 0, [[0, "rgba(20,10,4,0.6)"], [1, "rgba(20,10,4,0)"]]); poli(x, [ox, oy, ox + 16, oy + 22, ox + 16, oy + V.h - 12, ox, oy + V.h]); x.fill();
        x.fillStyle = lin(x, ox + V.w, 0, ox + V.w - 18, 0, [[0, "rgba(20,10,4,0.45)"], [1, "rgba(20,10,4,0)"]]); poli(x, [ox + V.w, oy, ox + V.w - 16, oy + 22, ox + V.w - 16, oy + V.h - 12, ox + V.w, oy + V.h]); x.fill();
        x.fillStyle = lin(x, 0, oy + V.h - 12, 0, oy + V.h, [[0, "rgba(255,230,190,0)"], [1, "rgba(255,230,190,0.45)"]]); poli(x, [ox + 16, oy + V.h - 12, ox + V.w - 16, oy + V.h - 12, ox + V.w, oy + V.h, ox, oy + V.h]); x.fill();
        // alféizar en perspectiva
        var sy = oy + V.h + b - 6;
        x.fillStyle = lin(x, 0, sy, 0, sy + 30, [[0, "#d39b5c"], [1, "#9c6630"]]); poli(x, [ox - b - 6, sy, ox + V.w + b + 6, sy, ox + V.w + b + 26, sy + 26, ox - b - 26, sy + 26]); x.fill();
        x.fillStyle = "#5e3a18"; x.fillRect(ox - b - 26, sy + 26, V.w + b * 2 + 52, 14);
        x.fillStyle = "rgba(255,240,210,0.5)"; x.fillRect(ox - b - 6, sy, V.w + b * 2 + 12, 3);
        return c;
    }

    /** Mesa de exploración en primer plano con instrumentos a los lados (el centro queda libre para la bandeja). */
    var MESA_Y = 600;
    function pMesa() {
        var c = lienzo(1600, 300), x = c.getContext("2d");
        sembrar(23);
        // tapa en perspectiva
        x.fillStyle = lin(x, 0, 0, 0, 92, [[0, "#6f4a8f"], [1, "#4e3270"]]); poli(x, [150, 0, 1450, 0, 1600, 92, 0, 92]); x.fill();
        x.fillStyle = "rgba(255,255,255,0.06)"; for (var i = 0; i < 12; i++) { var tx = 150 + i * 118; x.beginPath(); x.moveTo(tx, 0); x.lineTo(tx * 1.115 - 167 * (i / 11), 92); x.lineTo(tx * 1.115 - 167 * (i / 11) + 3, 92); x.lineTo(tx + 3, 0); x.fill(); }
        x.fillStyle = "rgba(200,180,255,0.35)"; x.fillRect(150, 0, 1300, 3);
        // canto metálico
        x.fillStyle = lin(x, 0, 92, 0, 112, [[0, "#e0c36d"], [1, "#8a6a22"]]); x.fillRect(0, 92, 1600, 20);
        // frente con paneles y tiradores
        x.fillStyle = lin(x, 0, 112, 0, 300, [[0, "#3c2860"], [1, "#1d1236"]]); x.fillRect(0, 112, 1600, 188);
        [[40, 330], [380, 840], [1220, 1560]].forEach(function (p) {
            x.fillStyle = "rgba(0,0,0,0.25)"; redondo(x, p[0], 130, p[1] - p[0], 140, 12); x.fill();
            x.strokeStyle = "rgba(160,130,230,0.35)"; x.lineWidth = 3; redondo(x, p[0] + 6, 136, p[1] - p[0] - 12, 128, 10); x.stroke();
            x.fillStyle = "#d9a441"; redondo(x, (p[0] + p[1]) / 2 - 40, 190, 80, 14, 7); x.fill();
        });
        x.fillStyle = lin(x, 840, 0, 1220, 0, [[0, "#2a1c46"], [0.5, "#3a2a62"], [1, "#2a1c46"]]); x.fillRect(840, 112, 380, 188);
        // instrumentos sobre la tapa: microscopio (izq.) y gradilla con tubos (der.)
        // microscopio
        x.fillStyle = "rgba(0,0,0,0.3)"; x.beginPath(); x.ellipse(420, 64, 60, 12, 0, 0, Math.PI * 2); x.fill();
        x.fillStyle = "#e9ecef"; redondo(x, 372, 46, 96, 18, 8); x.fill();
        x.strokeStyle = "#ced4da"; x.lineWidth = 16; x.lineCap = "round"; x.beginPath(); x.moveTo(440, 50); x.quadraticCurveTo(470, -10, 430, -60); x.stroke();
        x.strokeStyle = "#495057"; x.lineWidth = 14; x.beginPath(); x.moveTo(410, -70); x.lineTo(392, -10); x.stroke();
        x.fillStyle = "#adb5bd"; redondo(x, 380, 12, 70, 8, 3); x.fill();
        // gradilla con tubos de colores
        x.fillStyle = "rgba(0,0,0,0.3)"; x.beginPath(); x.ellipse(1180, 66, 70, 11, 0, 0, Math.PI * 2); x.fill();
        ["#ff8787", "#69db7c", "#74c0fc", "#ffd43b"].forEach(function (col, j) {
            var tx = 1135 + j * 30;
            x.fillStyle = "rgba(230,245,255,0.55)"; redondo(x, tx - 9, -40, 18, 96, 9); x.fill();
            x.fillStyle = col; redondo(x, tx - 7, 10, 14, 44, 7); x.fill();
            x.fillStyle = "rgba(255,255,255,0.7)"; x.fillRect(tx - 5, -34, 3, 80);
        });
        x.fillStyle = "#8a5a2b"; x.fillRect(1110, 20, 140, 12); x.fillRect(1110, 52, 140, 10);
        return c;
    }
    /** Cabeza de la lámpara de exploración (gira hacia el dedo); el origen es la articulación. */
    function pLampara() {
        var c = lienzo(140, 120), x = c.getContext("2d");
        x.fillStyle = lin(x, 0, 0, 140, 0, [[0, "#d9a441"], [0.5, "#ffe08a"], [1, "#a77a22"]]);
        x.beginPath(); x.moveTo(40, 10); x.lineTo(100, 10); x.lineTo(130, 96); x.lineTo(10, 96); x.closePath(); x.fill();
        x.fillStyle = "#fff9db"; x.beginPath(); x.ellipse(70, 98, 60, 14, 0, 0, Math.PI * 2); x.fill();
        x.fillStyle = "#7a5512"; x.beginPath(); x.arc(70, 10, 10, 0, Math.PI * 2); x.fill();
        return c;
    }
    function pBrazoLampara() {
        var c = lienzo(260, 200), x = c.getContext("2d");
        x.strokeStyle = "#7a5512"; x.lineWidth = 12; x.lineCap = "round";
        x.beginPath(); x.moveTo(30, 0); x.lineTo(30, 60); x.lineTo(150, 110); x.lineTo(210, 150); x.stroke();
        x.strokeStyle = "#e0b75a"; x.lineWidth = 6; x.beginPath(); x.moveTo(30, 0); x.lineTo(30, 60); x.lineTo(150, 110); x.lineTo(210, 150); x.stroke();
        [[30, 60], [150, 110]].forEach(function (p) { x.fillStyle = "#5c400c"; x.beginPath(); x.arc(p[0], p[1], 10, 0, Math.PI * 2); x.fill(); x.fillStyle = "#ffe08a"; x.beginPath(); x.arc(p[0] - 2, p[1] - 2, 5, 0, Math.PI * 2); x.fill(); });
        return c;
    }
    /** Frasco mágico con líquido (la escena le pone burbujas y brillo). */
    function pFrasco(col) {
        return function () {
            var c = lienzo(90, 130), x = c.getContext("2d");
            x.fillStyle = "rgba(0,0,0,0.25)"; x.beginPath(); x.ellipse(45, 124, 34, 6, 0, 0, Math.PI * 2); x.fill();
            x.fillStyle = col; x.beginPath(); x.moveTo(33, 40); x.lineTo(33, 54); x.quadraticCurveTo(6, 70, 8, 100); x.quadraticCurveTo(10, 122, 45, 122); x.quadraticCurveTo(80, 122, 82, 100); x.quadraticCurveTo(84, 70, 57, 54); x.lineTo(57, 40); x.closePath(); x.globalAlpha = 0.85; x.fill(); x.globalAlpha = 1;
            x.strokeStyle = "rgba(235,250,255,0.9)"; x.lineWidth = 4;
            x.beginPath(); x.moveTo(33, 12); x.lineTo(33, 54); x.quadraticCurveTo(4, 70, 6, 100); x.quadraticCurveTo(8, 124, 45, 124); x.quadraticCurveTo(82, 124, 84, 100); x.quadraticCurveTo(86, 70, 57, 54); x.lineTo(57, 12); x.stroke();
            x.fillStyle = "#8a5a2b"; redondo(x, 29, 2, 32, 16, 5); x.fill();
            x.fillStyle = "rgba(255,255,255,0.75)"; x.beginPath(); x.ellipse(24, 88, 5, 16, 0.3, 0, Math.PI * 2); x.fill();
            return c;
        };
    }
    function pAguja() { var c = lienzo(16, 64), x = c.getContext("2d"); x.fillStyle = "#c92a2a"; poli(x, [8, 0, 14, 52, 8, 60, 2, 52]); x.fill(); x.fillStyle = "#3b2a5c"; x.beginPath(); x.arc(8, 54, 7, 0, Math.PI * 2); x.fill(); return c; }
    function pEngranaje() {
        var c = lienzo(120, 120), x = c.getContext("2d");
        x.fillStyle = lin(x, 0, 0, 120, 120, [[0, "#ffe08a"], [1, "#8a6316"]]);
        x.beginPath(); for (var i = 0; i < 24; i++) { var a = i * Math.PI / 12, r = i % 2 ? 46 : 58; x.lineTo(60 + Math.cos(a) * r, 60 + Math.sin(a) * r); } x.closePath(); x.fill();
        x.fillStyle = "#5c400c"; x.beginPath(); x.arc(60, 60, 18, 0, Math.PI * 2); x.fill();
        x.fillStyle = "#c9962e"; x.beginPath(); x.arc(60, 60, 30, 0, Math.PI * 2); x.arc(60, 60, 20, 0, Math.PI * 2, true); x.fill();
        return c;
    }

    // ------------------------------------------------------------------ herramientas de limpieza

    function pPano() {
        var c = lienzo(160, 120), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.25)"; x.beginPath(); x.ellipse(84, 96, 66, 16, 0, 0, Math.PI * 2); x.fill();
        x.fillStyle = lin(x, 0, 10, 0, 100, [[0, "#ffd8a8"], [1, "#f08c00"]]);
        x.beginPath(); x.moveTo(20, 40); x.quadraticCurveTo(40, 6, 90, 14); x.quadraticCurveTo(146, 20, 144, 60); x.quadraticCurveTo(140, 96, 90, 96); x.quadraticCurveTo(30, 100, 16, 76); x.quadraticCurveTo(8, 58, 20, 40); x.fill();
        x.strokeStyle = "rgba(255,255,255,0.55)"; x.lineWidth = 3; for (var i = 0; i < 6; i++) { x.beginPath(); x.moveTo(30 + i * 18, 24); x.quadraticCurveTo(36 + i * 18, 56, 28 + i * 18, 90); x.stroke(); }
        x.strokeStyle = "#d9480f"; x.lineWidth = 4; x.beginPath(); x.moveTo(24, 44); x.quadraticCurveTo(40, 14, 90, 20); x.stroke();
        return c;
    }
    /** Brazo del limpiaparabrisas: varilla de latón con la escobilla de goma; el pivote está en el borde de abajo. */
    function pBrazo() {
        var c = lienzo(80, 500), x = c.getContext("2d");
        x.fillStyle = lin(x, 0, 0, 80, 0, [[0, "#8a6316"], [0.5, "#ffe08a"], [1, "#8a6316"]]); redondo(x, 32, 40, 16, 440, 8); x.fill();
        x.fillStyle = "#212529"; redondo(x, 20, 20, 40, 380, 14); x.fill();
        x.fillStyle = "#495057"; redondo(x, 24, 24, 10, 372, 5); x.fill();
        x.fillStyle = "rgba(255,255,255,0.35)"; x.fillRect(44, 30, 4, 360);
        x.fillStyle = "#5c400c"; x.beginPath(); x.arc(40, 470, 26, 0, Math.PI * 2); x.fill();
        x.fillStyle = lin(x, 14, 444, 66, 496, [[0, "#ffe9a8"], [1, "#a77a22"]]); x.beginPath(); x.arc(40, 470, 20, 0, Math.PI * 2); x.fill();
        x.fillStyle = "#5c400c"; x.beginPath(); x.arc(40, 470, 6, 0, Math.PI * 2); x.fill();
        return c;
    }
    function pPomo() { var c = lienzo(90, 90), x = c.getContext("2d"); x.fillStyle = rad(x, 38, 36, 4, 40, [[0, "#fff5f5"], [0.4, "#ff6b6b"], [1, "#a61e4d"]]); x.beginPath(); x.arc(45, 45, 38, 0, Math.PI * 2); x.fill(); x.strokeStyle = "#fff"; x.lineWidth = 4; x.stroke(); return c; }
    function pRasqueta() {
        var c = lienzo(180, 150), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.25)"; x.beginPath(); x.ellipse(92, 140, 64, 8, 0, 0, Math.PI * 2); x.fill();
        x.fillStyle = lin(x, 0, 0, 0, 90, [[0, "#4dabf7"], [1, "#1864ab"]]); redondo(x, 60, 0, 60, 92, 26); x.fill();
        x.fillStyle = "rgba(255,255,255,0.45)"; redondo(x, 70, 8, 12, 70, 6); x.fill();
        x.fillStyle = lin(x, 0, 84, 0, 134, [[0, "#74c0fc"], [1, "#1971c2"]]); poli(x, [56, 84, 124, 84, 170, 134, 10, 134]); x.fill();
        x.fillStyle = "#e7f5ff"; x.fillRect(10, 128, 160, 8);
        x.fillStyle = "rgba(255,255,255,0.5)"; poli(x, [60, 90, 120, 90, 132, 104, 48, 104]); x.fill();
        return c;
    }
    function pEsponja(seca) {
        return function () {
            var c = lienzo(170, 120), x = c.getContext("2d");
            x.fillStyle = "rgba(0,0,0,0.25)"; x.beginPath(); x.ellipse(88, 106, 70, 12, 0, 0, Math.PI * 2); x.fill();
            x.fillStyle = seca ? "#d9c27a" : "#ffd43b"; redondo(x, 14, 30, 146, 70, 18); x.fill();
            x.fillStyle = seca ? "#b59a4a" : "#f08c00"; redondo(x, 14, 72, 146, 28, 12); x.fill();
            x.fillStyle = seca ? "#4f6a3a" : "#40c057"; redondo(x, 14, 20, 146, 24, 10); x.fill();
            sembrar(seca ? 5 : 3);
            x.fillStyle = seca ? "rgba(120,90,30,0.45)" : "rgba(200,120,0,0.4)"; for (var i = 0; i < 26; i++) { x.beginPath(); x.arc(entre(26, 150), entre(48, 92), entre(2, 5), 0, Math.PI * 2); x.fill(); }
            if (!seca) { x.fillStyle = "rgba(255,255,255,0.8)"; [[40, 22, 12], [70, 16, 9], [120, 20, 14], [140, 30, 8]].forEach(function (b) { x.beginPath(); x.arc(b[0], b[1], b[2], 0, Math.PI * 2); x.fill(); }); }
            return c;
        };
    }
    function pCubeta() {
        var c = lienzo(240, 190), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.3)"; x.beginPath(); x.ellipse(120, 178, 100, 12, 0, 0, Math.PI * 2); x.fill();
        x.fillStyle = lin(x, 20, 0, 220, 0, [[0, "#1c7ed6"], [0.45, "#74c0fc"], [1, "#1864ab"]]); poli(x, [20, 50, 220, 50, 196, 176, 44, 176]); x.fill();
        x.fillStyle = "#a5d8ff"; x.beginPath(); x.ellipse(120, 50, 100, 22, 0, 0, Math.PI * 2); x.fill();
        x.fillStyle = lin(x, 0, 40, 0, 66, [[0, "#d0ebff"], [1, "#4dabf7"]]); x.beginPath(); x.ellipse(120, 54, 88, 16, 0, 0, Math.PI * 2); x.fill();
        x.fillStyle = "rgba(255,255,255,0.85)"; [[80, 48, 9], [100, 44, 6], [150, 50, 10], [170, 46, 6], [130, 42, 5]].forEach(function (b) { x.beginPath(); x.arc(b[0], b[1], b[2], 0, Math.PI * 2); x.fill(); });
        x.strokeStyle = "#868e96"; x.lineWidth = 6; x.beginPath(); x.arc(120, 60, 110, Math.PI * 1.12, Math.PI * 1.88); x.stroke();
        x.fillStyle = "rgba(255,255,255,0.3)"; poli(x, [40, 70, 60, 70, 70, 168, 54, 168]); x.fill();
        return c;
    }
    function pBandeja() {
        var c = lienzo(820, 170), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.35)"; x.beginPath(); x.ellipse(410, 150, 400, 18, 0, 0, Math.PI * 2); x.fill();
        x.fillStyle = lin(x, 0, 30, 0, 140, [[0, "#e9ecef"], [1, "#868e96"]]); poli(x, [70, 30, 750, 30, 810, 128, 10, 128]); x.fill();
        x.fillStyle = lin(x, 0, 40, 0, 120, [[0, "#3b2a5c"], [1, "#24193c"]]); poli(x, [92, 42, 728, 42, 778, 118, 42, 118]); x.fill();
        x.fillStyle = lin(x, 0, 128, 0, 152, [[0, "#adb5bd"], [1, "#495057"]]); x.fillRect(10, 128, 800, 22);
        x.fillStyle = "rgba(255,255,255,0.55)"; x.fillRect(70, 30, 680, 3);
        [205, 410, 615].forEach(function (cx) { x.fillStyle = "rgba(116,192,252,0.18)"; x.beginPath(); x.ellipse(cx, 84, 92, 26, 0, 0, Math.PI * 2); x.fill(); x.strokeStyle = "rgba(153,233,242,0.5)"; x.lineWidth = 3; x.stroke(); });
        [[40, 139], [780, 139]].forEach(function (p) { x.fillStyle = "#ffd43b"; x.beginPath(); x.arc(p[0], p[1], 6, 0, Math.PI * 2); x.fill(); });
        return c;
    }

    // ------------------------------------------------------------------ materiales (fichas 3D y láminas opacas)

    /** Rellena el rectángulo con la textura del material (sirve para la ficha y para la lámina gigante). */
    function textura(x, mat, w, h, sem) {
        sembrar(sem || 31);
        var i;
        if (mat === "piedra") {
            x.fillStyle = lin(x, 0, 0, w, h, [[0, "#adb5bd"], [0.5, "#868e96"], [1, "#495057"]]); x.fillRect(0, 0, w, h);
            for (i = 0; i < w * h / 160; i++) { x.fillStyle = "rgba(" + (azar() < 0.5 ? "255,255,255," : "30,30,30,") + entre(0.05, 0.2) + ")"; x.beginPath(); x.arc(entre(0, w), entre(0, h), entre(1, 4), 0, Math.PI * 2); x.fill(); }
            for (i = 0; i < w * h / 9000 + 3; i++) { x.strokeStyle = "rgba(40,40,40,0.35)"; x.lineWidth = entre(1, 2.5); x.beginPath(); var sx = entre(0, w), sy = entre(0, h); x.moveTo(sx, sy); for (var k = 0; k < 4; k++) { sx += entre(-30, 30); sy += entre(-20, 30); x.lineTo(sx, sy); } x.stroke(); }
        } else if (mat === "madera") {
            x.fillStyle = lin(x, 0, 0, 0, h, [[0, "#d9a066"], [1, "#a0622d"]]); x.fillRect(0, 0, w, h);
            for (i = 0; i < h / 6; i++) { x.strokeStyle = "rgba(100,50,15," + entre(0.12, 0.35) + ")"; x.lineWidth = entre(1, 3); var yy = i * 6 + entre(-2, 2); x.beginPath(); x.moveTo(0, yy); x.bezierCurveTo(w * 0.3, yy + entre(-10, 10), w * 0.7, yy + entre(-10, 10), w, yy + entre(-6, 6)); x.stroke(); }
            for (i = 0; i < w * h / 40000 + 1; i++) { var nx = entre(20, w - 20), ny = entre(20, h - 20); for (var r = 4; r < 22; r += 5) { x.strokeStyle = "rgba(90,40,10,0.35)"; x.lineWidth = 2; x.beginPath(); x.ellipse(nx, ny, r * 1.8, r * 0.7, 0, 0, Math.PI * 2); x.stroke(); } }
        } else if (mat === "ladrillo") {
            x.fillStyle = "#d9d2c5"; x.fillRect(0, 0, w, h);
            var bw = Math.max(46, w / 5), bh = bw * 0.42;
            for (var fy = 0, row = 0; fy < h; fy += bh, row++) for (var fx = row % 2 ? -bw / 2 : 0; fx < w; fx += bw) {
                x.fillStyle = "hsl(" + entre(8, 18) + "," + entre(55, 70) + "%," + entre(38, 48) + "%)"; x.fillRect(fx + 3, fy + 3, bw - 6, bh - 6);
                x.fillStyle = "rgba(255,255,255,0.12)"; x.fillRect(fx + 3, fy + 3, bw - 6, 4);
            }
        } else if (mat === "metal") {
            x.fillStyle = lin(x, 0, 0, w, h, [[0, "#dee2e6"], [0.35, "#868e96"], [0.6, "#ced4da"], [1, "#495057"]]); x.fillRect(0, 0, w, h);
            for (i = 0; i < h; i += 3) { x.fillStyle = "rgba(255,255,255," + entre(0.02, 0.09) + ")"; x.fillRect(0, i, w, 1); }
            var paso = Math.max(60, w / 6);
            for (var rx = paso / 2; rx < w; rx += paso) for (var ry = paso / 2; ry < h; ry += paso) { x.fillStyle = "#495057"; x.beginPath(); x.arc(rx + 1, ry + 1, 4, 0, Math.PI * 2); x.fill(); x.fillStyle = "#f8f9fa"; x.beginPath(); x.arc(rx - 1, ry - 1, 3, 0, Math.PI * 2); x.fill(); }
        } else if (mat === "carton") {
            x.fillStyle = lin(x, 0, 0, 0, h, [[0, "#d8b07a"], [1, "#b88a4e"]]); x.fillRect(0, 0, w, h);
            for (i = 0; i < w; i += 9) { x.fillStyle = "rgba(120,80,30,0.16)"; x.fillRect(i, 0, 3, h); }
            for (i = 0; i < w * h / 500; i++) { x.fillStyle = "rgba(90,60,20," + entre(0.05, 0.15) + ")"; x.fillRect(entre(0, w), entre(0, h), entre(1, 3), entre(1, 3)); }
            x.strokeStyle = "rgba(120,80,30,0.5)"; x.setLineDash([10, 8]); x.lineWidth = 3; x.beginPath(); x.moveTo(0, h * 0.5); x.lineTo(w, h * 0.5); x.stroke(); x.setLineDash([]);
        }
    }
    /** Ficha 3D: bloque con cara frontal, canto inferior y lateral, sombra; el vidrio deja ver lo que tiene detrás. */
    function pFicha(mat) {
        return function () {
            var S = 200, c = lienzo(S, S), x = c.getContext("2d"), fx = 26, fy = 30, fw = 136, fh = 116, d = 18;
            x.fillStyle = "rgba(0,0,0,0.35)"; x.beginPath(); x.ellipse(S / 2 + 8, 182, 84, 12, 0, 0, Math.PI * 2); x.fill();
            if (mat === "vidrio") {
                // cara frontal casi transparente con borde brillante, cantos verdes-agua, reflejos y prisma
                x.fillStyle = "rgba(160,230,240,0.32)"; poli(x, [fx + fw, fy, fx + fw + d, fy + d, fx + fw + d, fy + fh + d, fx + fw, fy + fh]); x.fill();
                x.fillStyle = "rgba(120,210,220,0.42)"; poli(x, [fx, fy + fh, fx + fw, fy + fh, fx + fw + d, fy + fh + d, fx + d, fy + fh + d]); x.fill();
                x.fillStyle = lin(x, fx, fy, fx + fw, fy + fh, [[0, "rgba(230,252,255,0.38)"], [0.5, "rgba(200,245,250,0.12)"], [1, "rgba(180,235,245,0.3)"]]); redondo(x, fx, fy, fw, fh, 10); x.fill();
                x.strokeStyle = "rgba(255,255,255,0.95)"; x.lineWidth = 4; redondo(x, fx, fy, fw, fh, 10); x.stroke();
                x.strokeStyle = "rgba(102,217,232,0.95)"; x.lineWidth = 2; redondo(x, fx + 5, fy + 5, fw - 10, fh - 10, 7); x.stroke();
                x.save(); redondo(x, fx, fy, fw, fh, 10); x.clip();
                x.fillStyle = "rgba(255,255,255,0.75)"; poli(x, [fx + 20, fy - 10, fx + 46, fy - 10, fx - 6, fy + fh + 10, fx - 32, fy + fh + 10]); x.fill();
                x.fillStyle = "rgba(255,255,255,0.45)"; poli(x, [fx + 60, fy - 10, fx + 70, fy - 10, fx + 18, fy + fh + 10, fx + 8, fy + fh + 10]); x.fill();
                ["rgba(255,107,107,0.45)", "rgba(255,212,59,0.45)", "rgba(105,219,124,0.45)", "rgba(116,192,252,0.5)", "rgba(177,151,252,0.45)"].forEach(function (col, i) { x.fillStyle = col; poli(x, [fx + fw - 30 + i * 6, fy + fh + 4, fx + fw - 24 + i * 6, fy + fh + 4, fx + fw + 10 + i * 6, fy + 50, fx + fw + 4 + i * 6, fy + 50]); x.fill(); });
                x.restore();
                x.fillStyle = "#fff"; estrella(x, fx + fw - 18, fy + 18, 12, 4, 0.18); x.fill();
                estrella(x, fx + 22, fy + fh - 16, 7, 4, 0.2); x.fill();
                return c;
            }
            // material opaco: cantos más oscuros (volumen) y cara frontal texturizada
            var tmp = lienzo(fw + d, fh + d), tx = tmp.getContext("2d"); textura(tx, mat, fw + d, fh + d, 40 + MATERIALES.indexOf(mat));
            x.save(); poli(x, [fx + fw, fy, fx + fw + d, fy + d, fx + fw + d, fy + fh + d, fx + fw, fy + fh]); x.clip(); x.drawImage(tmp, fx, fy); x.fillStyle = "rgba(0,0,0,0.42)"; x.fillRect(0, 0, S, S); x.restore();
            x.save(); poli(x, [fx, fy + fh, fx + fw, fy + fh, fx + fw + d, fy + fh + d, fx + d, fy + fh + d]); x.clip(); x.drawImage(tmp, fx, fy); x.fillStyle = "rgba(0,0,0,0.3)"; x.fillRect(0, 0, S, S); x.restore();
            x.save();
            if (mat === "piedra") { x.beginPath(); x.moveTo(fx + 10, fy + 14); x.quadraticCurveTo(fx + 60, fy - 8, fx + fw - 6, fy + 8); x.quadraticCurveTo(fx + fw + 6, fy + 60, fx + fw - 4, fy + fh - 6); x.quadraticCurveTo(fx + 70, fy + fh + 8, fx + 8, fy + fh - 10); x.quadraticCurveTo(fx - 8, fy + 60, fx + 10, fy + 14); x.closePath(); }
            else redondo(x, fx, fy, fw, fh, mat === "metal" ? 12 : 6);
            x.clip(); x.drawImage(tmp, fx, fy);
            x.fillStyle = lin(x, fx, fy, fx + fw, fy + fh, [[0, "rgba(255,255,255,0.28)"], [0.5, "rgba(255,255,255,0)"], [1, "rgba(0,0,0,0.25)"]]); x.fillRect(fx - 10, fy - 10, fw + 20, fh + 20);
            x.restore();
            x.strokeStyle = "rgba(0,0,0,0.35)"; x.lineWidth = 2; if (mat !== "piedra") { redondo(x, fx, fy, fw, fh, mat === "metal" ? 12 : 6); x.stroke(); }
            return c;
        };
    }
    function pLamina(mat) {
        return function () {
            var c = lienzo(V.w, V.h), x = c.getContext("2d");
            textura(x, mat, V.w, V.h, 90 + MATERIALES.indexOf(mat));
            x.fillStyle = lin(x, 0, 0, V.w, V.h, [[0, "rgba(255,255,255,0.15)"], [0.5, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0.3)"]]); x.fillRect(0, 0, V.w, V.h);
            return c;
        };
    }

    // ------------------------------------------------------------------ paisajes (lo que se ve por la ventana)

    function cielo(x, w, h, arriba, abajo) { x.fillStyle = lin(x, 0, 0, 0, h, [[0, arriba], [1, abajo]]); x.fillRect(0, 0, w, h); }
    function sol(x, sx, sy, r, col) {
        x.fillStyle = rad(x, sx, sy, r * 0.5, r * 3.2, [[0, "rgba(255,250,210,0.85)"], [1, "rgba(255,250,210,0)"]]); x.fillRect(sx - r * 3.2, sy - r * 3.2, r * 6.4, r * 6.4);
        x.fillStyle = col || "#fff3a8"; x.beginPath(); x.arc(sx, sy, r, 0, Math.PI * 2); x.fill();
    }
    /** Cordillera con cara iluminada y nieve en las cimas. */
    function cordillera(x, w, base, picos, col, luz, nieve) {
        x.fillStyle = col; x.beginPath(); x.moveTo(0, base);
        picos.forEach(function (p) { x.lineTo(p[0], p[1]); });
        x.lineTo(w, base); x.lineTo(w, 600); x.lineTo(0, 600); x.closePath(); x.fill();
        for (var i = 1; i < picos.length - 1; i++) {
            var p = picos[i], a = picos[i - 1], b = picos[i + 1];
            if (p[1] > a[1] || p[1] > b[1]) continue;
            x.fillStyle = luz; poli(x, [p[0], p[1], a[0] + (p[0] - a[0]) * 0.1, base, p[0] + (b[0] - p[0]) * 0.25, base]); x.fill();
            if (nieve) { x.fillStyle = nieve; var t = 0.28; poli(x, [p[0], p[1], p[0] + (a[0] - p[0]) * t, p[1] + (a[1] - p[1]) * t, p[0] - 4, p[1] + (base - p[1]) * 0.16, p[0] + 8, p[1] + (base - p[1]) * 0.2, p[0] + (b[0] - p[0]) * t, p[1] + (b[1] - p[1]) * t]); x.fill(); }
        }
    }
    function pino(x, px, py, s, col, nieve) {
        x.fillStyle = "#5c3a1e"; x.fillRect(px - 3 * s, py - 8 * s, 6 * s, 10 * s);
        for (var k = 0; k < 3; k++) { x.fillStyle = col; poli(x, [px, py - 44 * s + k * 10 * s, px + (18 - k * 2) * s, py - 6 * s - (2 - k) * 9 * s, px - (18 - k * 2) * s, py - 6 * s - (2 - k) * 9 * s]); x.fill(); if (nieve) { x.fillStyle = nieve; poli(x, [px, py - 44 * s + k * 10 * s, px + 7 * s, py - 32 * s + k * 10 * s, px - 7 * s, py - 32 * s + k * 10 * s]); x.fill(); } }
    }
    function arbol(x, px, py, s, col) {
        x.fillStyle = "#6b4423"; x.fillRect(px - 4 * s, py - 18 * s, 8 * s, 20 * s);
        x.fillStyle = col; [[0, -34, 18], [-12, -26, 13], [12, -26, 13]].forEach(function (b) { x.beginPath(); x.arc(px + b[0] * s, py + b[1] * s, b[2] * s, 0, Math.PI * 2); x.fill(); });
        x.fillStyle = "rgba(255,255,255,0.18)"; x.beginPath(); x.arc(px - 5 * s, py - 40 * s, 7 * s, 0, Math.PI * 2); x.fill();
    }
    function colinas(x, w, h, y, amp, col, fase) {
        x.fillStyle = col; x.beginPath(); x.moveTo(0, h);
        for (var i = 0; i <= w; i += 10) x.lineTo(i, y + Math.sin(i / w * Math.PI * 2 * 1.3 + fase) * amp + Math.sin(i / 70 + fase * 2) * amp * 0.25);
        x.lineTo(w, h); x.closePath(); x.fill();
    }
    function flores(x, w, y0, y1, n) {
        var cols = ["#ff6b6b", "#ffd43b", "#f783ac", "#ffffff", "#da77f2"];
        for (var i = 0; i < n; i++) { var fx = entre(0, w), fy = entre(y0, y1), s = 2 + (fy - y0) / (y1 - y0) * 4; x.fillStyle = cols[i % cols.length]; x.beginPath(); x.arc(fx, fy, s, 0, Math.PI * 2); x.fill(); }
    }

    function pPaisaje(id) {
        return function () {
            var w = V.w, h = V.h, c = lienzo(w, h), x = c.getContext("2d"), i;
            sembrar(100 + PAISAJES.indexOf(id) * 17);
            if (id === "montana") {
                cielo(x, w, h, "#3aa0ff", "#d7f1ff"); sol(x, 560, 90, 34);
                cordillera(x, w, 330, [[0, 250], [80, 200], [170, 150], [260, 215], [330, 180], [420, 230], [520, 160], [620, 210], [700, 190]], "#9bb6d6", "rgba(255,255,255,0.18)", "#f8fbff");
                cordillera(x, w, 360, [[0, 300], [120, 190], [250, 70], [360, 170], [440, 150], [560, 260], [700, 230]], "#5d7fa8", "rgba(255,255,255,0.22)", "#ffffff");
                colinas(x, w, h, 330, 18, "#7cc46a", 0.4); colinas(x, w, h, 370, 14, "#5aa84c", 1.6);
                for (i = 0; i < 16; i++) pino(x, entre(0, w), entre(345, 380), entre(0.6, 0.9), "#2f7d3a");
                colinas(x, w, h, 410, 10, "#4f9a3f", 2.6);
                for (i = 0; i < 9; i++) pino(x, entre(0, w), entre(415, 450), entre(1.0, 1.4), "#256b30");
                flores(x, w, 412, 440, 40);
            } else if (id === "mar") {
                cielo(x, w, h, "#ff9a62", "#ffe3a8"); sol(x, 350, 215, 46, "#fff0b3");
                cordillera(x, w, 240, [[0, 230], [90, 196], [180, 226], [520, 236], [600, 200], [700, 222]], "#c07a8a", "rgba(255,255,255,0.12)", null);
                x.fillStyle = lin(x, 0, 240, 0, h, [[0, "#3d8ec9"], [1, "#0b4f8a"]]); x.fillRect(0, 240, w, h - 240);
                x.fillStyle = "rgba(255,236,170,0.6)"; for (i = 0; i < 26; i++) { var ry = 246 + i * 7, rw = 60 - i * 1.6 + entre(-10, 10); x.fillRect(350 - rw / 2 + entre(-8, 8), ry, rw, 2.5); }
                x.strokeStyle = "rgba(255,255,255,0.35)"; x.lineWidth = 2; for (i = 0; i < 40; i++) { var wx = entre(0, w), wy = entre(262, 400); x.beginPath(); x.arc(wx, wy, 8 + (wy - 260) / 20, Math.PI * 1.15, Math.PI * 1.85); x.stroke(); }
                // velero
                x.fillStyle = "#5c3a1e"; poli(x, [480, 300, 560, 300, 548, 314, 492, 314]); x.fill();
                x.fillStyle = "#fff"; poli(x, [520, 220, 520, 296, 560, 296]); x.fill(); x.fillStyle = "#ffe3e3"; poli(x, [516, 232, 516, 296, 486, 296]); x.fill();
                // arena y palmera
                x.fillStyle = "#f3d9a4"; x.beginPath(); x.moveTo(0, h); x.lineTo(0, 390); x.quadraticCurveTo(160, 372, 300, 410); x.quadraticCurveTo(420, 440, 460, h); x.closePath(); x.fill();
                x.strokeStyle = "#8a5a2b"; x.lineWidth = 12; x.lineCap = "round"; x.beginPath(); x.moveTo(110, 420); x.quadraticCurveTo(100, 320, 140, 260); x.stroke();
                x.fillStyle = "#2b8a3e"; [[-1.2, 90], [-0.3, 80], [0.5, 90], [1.4, 70], [2.6, 80]].forEach(function (f) { x.save(); x.translate(140, 258); x.rotate(f[0]); x.beginPath(); x.ellipse(f[1] / 2, 0, f[1] / 2, 12, 0, 0, Math.PI * 2); x.fill(); x.restore(); });
            } else if (id === "nieve") {
                cielo(x, w, h, "#7fb2e5", "#e8f3ff"); sol(x, 140, 80, 26, "#fffbe6");
                cordillera(x, w, 300, [[0, 210], [140, 110], [280, 200], [400, 120], [540, 190], [700, 140]], "#b8cbe6", "rgba(255,255,255,0.3)", "#ffffff");
                colinas(x, w, h, 300, 14, "#f1f6ff", 0.9);
                for (i = 0; i < 14; i++) pino(x, entre(0, w), entre(310, 340), entre(0.6, 0.9), "#2b6b4a", "#ffffff");
                x.fillStyle = lin(x, 0, 345, 0, 380, [[0, "#9fd0f5"], [1, "#d6ecff"]]); x.beginPath(); x.ellipse(430, 370, 190, 24, 0, 0, Math.PI * 2); x.fill();
                x.strokeStyle = "rgba(255,255,255,0.8)"; x.lineWidth = 2; x.beginPath(); x.moveTo(330, 368); x.lineTo(400, 362); x.stroke();
                colinas(x, w, h, 395, 10, "#ffffff", 2.2);
                for (i = 0; i < 7; i++) pino(x, entre(0, w), entre(405, 440), entre(1.1, 1.5), "#1f5c3d", "#ffffff");
                // muñeco de nieve
                [[600, 410, 26], [600, 376, 18], [600, 350, 12]].forEach(function (b) { x.fillStyle = "#fff"; x.beginPath(); x.arc(b[0], b[1], b[2], 0, Math.PI * 2); x.fill(); x.strokeStyle = "#c5d8ee"; x.lineWidth = 2; x.stroke(); });
                x.fillStyle = "#f76707"; poli(x, [600, 350, 616, 353, 600, 355]); x.fill();
                x.fillStyle = "#212529"; x.fillRect(588, 332, 24, 6); x.fillRect(592, 316, 16, 18);
            } else if (id === "pradera") {
                cielo(x, w, h, "#4dabf7", "#e3f6ff"); sol(x, 610, 70, 30);
                // arcoíris
                ["#ff6b6b", "#ffa94d", "#ffe066", "#69db7c", "#4dabf7", "#9775fa"].forEach(function (col, k) { x.strokeStyle = col; x.globalAlpha = 0.75; x.lineWidth = 12; x.beginPath(); x.arc(300, 360, 230 - k * 12, Math.PI * 1.02, Math.PI * 1.98); x.stroke(); });
                x.globalAlpha = 1;
                colinas(x, w, h, 300, 22, "#8ce99a", 0.2); colinas(x, w, h, 340, 18, "#51cf66", 1.4);
                for (i = 0; i < 7; i++) arbol(x, entre(0, w), entre(320, 350), entre(0.7, 1.0), "#2f9e44");
                // molino
                x.fillStyle = "#f1f3f5"; poli(x, [560, 360, 600, 360, 592, 270, 568, 270]); x.fill();
                x.fillStyle = "#e03131"; poli(x, [560, 272, 600, 272, 580, 248]); x.fill();
                x.strokeStyle = "#ffffff"; x.lineWidth = 8; [0.3, 1.87, 3.44, 5.01].forEach(function (a) { x.beginPath(); x.moveTo(580, 280); x.lineTo(580 + Math.cos(a) * 52, 280 + Math.sin(a) * 52); x.stroke(); });
                colinas(x, w, h, 395, 12, "#40c057", 2.4);
                flores(x, w, 398, 440, 90);
            } else if (id === "desierto") {
                cielo(x, w, h, "#ffb347", "#fff1c9"); sol(x, 520, 120, 40, "#fff6c4");
                cordillera(x, w, 300, [[0, 280], [100, 230], [150, 230], [190, 280], [420, 280], [470, 210], [560, 210], [600, 280], [700, 270]], "#d9825b", "rgba(255,255,255,0.15)", null);
                colinas(x, w, h, 310, 16, "#f2c27b", 0.7); colinas(x, w, h, 360, 20, "#e8a85a", 2.1);
                // cactus
                [[160, 400, 1.2], [520, 380, 0.9], [640, 420, 1.3]].forEach(function (k) {
                    var s = k[2]; x.fillStyle = "#2f9e44"; redondo(x, k[0] - 10 * s, k[1] - 80 * s, 20 * s, 84 * s, 10 * s); x.fill();
                    redondo(x, k[0] - 34 * s, k[1] - 56 * s, 14 * s, 34 * s, 7 * s); x.fill(); redondo(x, k[0] - 34 * s, k[1] - 30 * s, 30 * s, 12 * s, 6 * s); x.fill();
                    redondo(x, k[0] + 18 * s, k[1] - 66 * s, 14 * s, 30 * s, 7 * s); x.fill(); redondo(x, k[0] + 6 * s, k[1] - 44 * s, 26 * s, 12 * s, 6 * s); x.fill();
                    x.fillStyle = "rgba(255,255,255,0.25)"; x.fillRect(k[0] - 5 * s, k[1] - 74 * s, 3 * s, 70 * s);
                });
                colinas(x, w, h, 415, 8, "#d99a4e", 3.1);
            } else if (id === "noche") {
                cielo(x, w, h, "#10164a", "#3b4bb0");
                for (i = 0; i < 90; i++) { x.fillStyle = "rgba(255,255,255," + entre(0.4, 1) + ")"; x.beginPath(); x.arc(entre(0, w), entre(0, 260), entre(0.8, 2.2), 0, Math.PI * 2); x.fill(); }
                x.fillStyle = "#fff9db"; estrella(x, 120, 70, 9, 4, 0.25); x.fill(); estrella(x, 470, 150, 7, 4, 0.25); x.fill();
                sol(x, 560, 100, 38, "#fff3bf"); x.fillStyle = "rgba(220,210,170,0.6)"; [[548, 92, 7], [572, 112, 5], [560, 120, 4]].forEach(function (b) { x.beginPath(); x.arc(b[0], b[1], b[2], 0, Math.PI * 2); x.fill(); });
                cordillera(x, w, 330, [[0, 260], [150, 160], [300, 250], [430, 170], [580, 240], [700, 200]], "#2b3480", "rgba(180,190,255,0.15)", "#dfe6ff");
                colinas(x, w, h, 340, 16, "#1f5c4a", 1.1);
                for (i = 0; i < 12; i++) pino(x, entre(0, w), entre(350, 380), entre(0.7, 1.0), "#163f33");
                // casita con ventana encendida
                x.fillStyle = "#5c3a1e"; x.fillRect(180, 360, 70, 50); x.fillStyle = "#862e2e"; poli(x, [170, 362, 215, 326, 260, 362]); x.fill();
                x.fillStyle = "#ffd43b"; x.fillRect(196, 376, 18, 16); x.fillStyle = rad(x, 205, 384, 2, 60, [[0, "rgba(255,212,59,0.5)"], [1, "rgba(255,212,59,0)"]]); x.fillRect(145, 324, 120, 120);
                colinas(x, w, h, 410, 10, "#173f36", 2.7);
            }
            // bruma suave en el horizonte (profundidad)
            x.fillStyle = lin(x, 0, h * 0.45, 0, h * 0.8, [[0, "rgba(255,255,255,0)"], [0.5, "rgba(255,255,255,0.08)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(0, 0, w, h);
            return c;
        };
    }

    // ------------------------------------------------------------------ suciedad (lo que el niño borra)

    function pintarSuciedad(x, tipo, w, h) {
        var i;
        x.globalCompositeOperation = "source-over";
        x.clearRect(0, 0, w, h);
        sembrar(Math.floor(Math.random() * 100000) + 1);
        if (tipo === "lluvia") {
            x.fillStyle = lin(x, 0, 0, 0, h, [[0, "rgba(128,112,92,0.97)"], [1, "rgba(98,82,62,0.99)"]]); x.fillRect(0, 0, w, h);
            for (i = 0; i < 60; i++) { x.fillStyle = "rgba(60,46,30," + entre(0.15, 0.4) + ")"; var gx = entre(0, w), gy = entre(-20, h * 0.7), gl = entre(40, 160); redondo(x, gx, gy, entre(4, 10), gl, 4); x.fill(); x.beginPath(); x.arc(gx + 4, gy + gl, entre(5, 9), 0, Math.PI * 2); x.fill(); }
            for (i = 0; i < 120; i++) { x.fillStyle = "rgba(200,220,235," + entre(0.15, 0.4) + ")"; x.beginPath(); x.ellipse(entre(0, w), entre(0, h), entre(2, 6), entre(3, 8), 0, 0, Math.PI * 2); x.fill(); }
        } else if (tipo === "escarcha") {
            x.fillStyle = lin(x, 0, 0, w, h, [[0, "rgba(236,246,255,0.98)"], [0.5, "rgba(206,228,250,0.98)"], [1, "rgba(226,240,255,0.99)"]]); x.fillRect(0, 0, w, h);
            // helechos de hielo
            for (i = 0; i < 22; i++) {
                var hx = entre(0, w), hy = entre(0, h), ang = entre(0, Math.PI * 2), lar = entre(60, 150);
                x.strokeStyle = "rgba(255,255,255,0.85)"; x.lineWidth = entre(1.5, 3);
                x.beginPath(); x.moveTo(hx, hy); var ex = hx + Math.cos(ang) * lar, ey = hy + Math.sin(ang) * lar; x.lineTo(ex, ey); x.stroke();
                for (var k = 1; k < 7; k++) { var t = k / 7, bx = hx + (ex - hx) * t, by = hy + (ey - hy) * t, bl = lar * 0.32 * (1 - t * 0.6); [0.7, -0.7].forEach(function (d) { x.lineWidth = 1.4; x.beginPath(); x.moveTo(bx, by); x.lineTo(bx + Math.cos(ang + d) * bl, by + Math.sin(ang + d) * bl); x.stroke(); }); }
            }
            for (i = 0; i < 260; i++) { x.fillStyle = "rgba(255,255,255," + entre(0.4, 0.95) + ")"; x.beginPath(); x.arc(entre(0, w), entre(0, h), entre(0.8, 2.6), 0, Math.PI * 2); x.fill(); }
            x.fillStyle = "rgba(150,190,230,0.25)"; for (i = 0; i < 14; i++) { x.beginPath(); x.ellipse(entre(0, w), entre(0, h), entre(30, 80), entre(20, 50), entre(0, 3), 0, Math.PI * 2); x.fill(); }
        } else if (tipo === "barro") {
            x.fillStyle = lin(x, 0, 0, 0, h, [[0, "rgba(120,78,40,0.98)"], [1, "rgba(92,58,28,1)"]]); x.fillRect(0, 0, w, h);
            for (i = 0; i < 70; i++) { x.fillStyle = "rgba(" + (azar() < 0.5 ? "70,42,18," : "150,104,58,") + entre(0.3, 0.7) + ")"; var mx = entre(0, w), my = entre(0, h), mr = entre(12, 46); x.beginPath(); x.arc(mx, my, mr, 0, Math.PI * 2); x.fill(); for (var s = 0; s < 5; s++) { x.beginPath(); x.arc(mx + Math.cos(s * 1.3) * mr * 1.25, my + Math.sin(s * 1.3) * mr * 1.25, mr * 0.22, 0, Math.PI * 2); x.fill(); } }
            for (i = 0; i < 30; i++) { x.fillStyle = "rgba(60,36,14,0.5)"; redondo(x, entre(0, w), entre(0, h * 0.6), entre(6, 12), entre(30, 110), 6); x.fill(); }
            x.fillStyle = "rgba(255,255,255,0.08)"; for (i = 0; i < 40; i++) { x.beginPath(); x.ellipse(entre(0, w), entre(0, h), entre(4, 12), entre(2, 5), 0, 0, Math.PI * 2); x.fill(); }
        } else {
            // polvo: capa gris-beige con grados de opacidad, manchas, zonas empañadas, huellas y partículas
            x.fillStyle = lin(x, 0, 0, w, h, [[0, "rgba(184,170,146,0.97)"], [0.5, "rgba(164,150,126,0.98)"], [1, "rgba(146,132,108,0.99)"]]); x.fillRect(0, 0, w, h);
            for (i = 0; i < 26; i++) { x.fillStyle = rad(x, 0, 0, 0, 1, [[0, "rgba(0,0,0,0)"]]); var nx = entre(0, w), ny = entre(0, h), nr = entre(40, 120); x.fillStyle = rad(x, nx, ny, 0, nr, [[0, azar() < 0.5 ? "rgba(120,104,82,0.35)" : "rgba(214,204,186,0.4)"], [1, "rgba(0,0,0,0)"]]); x.fillRect(nx - nr, ny - nr, nr * 2, nr * 2); }
            for (i = 0; i < 6; i++) { var vx = entre(40, w - 40), vy = entre(40, h - 40), vr = entre(50, 90); x.fillStyle = rad(x, vx, vy, 0, vr, [[0, "rgba(235,232,225,0.55)"], [1, "rgba(235,232,225,0)"]]); x.fillRect(vx - vr, vy - vr, vr * 2, vr * 2); }
            for (i = 0; i < 7; i++) {
                var fx = entre(30, w - 30), fy = entre(30, h - 30), rot = entre(-0.6, 0.6);
                x.save(); x.translate(fx, fy); x.rotate(rot); x.strokeStyle = "rgba(96,82,62,0.45)"; x.lineWidth = 2;
                for (var r = 4; r < 24; r += 3.4) { x.beginPath(); x.ellipse(0, 0, r * 0.75, r, 0, Math.PI * 0.05, Math.PI * 1.95); x.stroke(); }
                x.restore();
            }
            for (i = 0; i < 380; i++) { x.fillStyle = "rgba(" + (azar() < 0.6 ? "90,76,58," : "230,222,205,") + entre(0.25, 0.7) + ")"; x.beginPath(); x.arc(entre(0, w), entre(0, h), entre(0.8, 3.2), 0, Math.PI * 2); x.fill(); }
            for (i = 0; i < 10; i++) { x.strokeStyle = "rgba(110,94,72,0.3)"; x.lineWidth = entre(6, 14); x.lineCap = "round"; x.beginPath(); var sx = entre(0, w), sy = entre(0, h); x.moveTo(sx, sy); x.quadraticCurveTo(sx + entre(-80, 80), sy + entre(-40, 40), sx + entre(-120, 120), sy + entre(-60, 60)); x.stroke(); }
        }
        // borde más sucio (rincones)
        x.globalCompositeOperation = "source-atop";
        x.fillStyle = rad(x, w / 2, h / 2, Math.min(w, h) * 0.35, Math.max(w, h) * 0.7, [[0, "rgba(0,0,0,0)"], [1, tipo === "escarcha" ? "rgba(255,255,255,0.3)" : "rgba(40,28,14,0.3)"]]); x.fillRect(0, 0, w, h);
        x.globalCompositeOperation = "source-over";
    }
    var pincelC = null;
    function pincel() {
        if (pincelC) return pincelC;
        pincelC = lienzo(128, 128); var x = pincelC.getContext("2d");
        x.fillStyle = rad(x, 64, 64, 0, 64, [[0, "rgba(0,0,0,1)"], [0.55, "rgba(0,0,0,0.95)"], [0.8, "rgba(0,0,0,0.5)"], [1, "rgba(0,0,0,0)"]]); x.fillRect(0, 0, 128, 128);
        return pincelC;
    }

    // ------------------------------------------------------------------ registro

    var P = {
        punto: pPunto, resplandor: pResplandor, chispa: pChispa, aro: pAro, blanco: pBlanco, rayo: pRayo, mota: pMota, burbuja: pBurbuja, gota: pGota,
        arcoiris: pArcoiris, reflejo: pReflejo, nube: pNube, ave: pAve, foco: pFoco, cono: pCono,
        pared: pPared, marco: pMarco, mesa: pMesa, lampara: pLampara, brazoLampara: pBrazoLampara, aguja: pAguja, engranaje: pEngranaje,
        frascoA: pFrasco("#9775fa"), frascoB: pFrasco("#3bc9db"), frascoC: pFrasco("#ff8787"),
        pano: pPano, brazo: pBrazo, pomo: pPomo, rasqueta: pRasqueta, esponja: pEsponja(false), esponjaSeca: pEsponja(true), cubeta: pCubeta, bandeja: pBandeja
    };
    PAISAJES.forEach(function (id) { P["pais_" + id] = pPaisaje(id); });
    MATERIALES.forEach(function (id) { P["ficha_" + id] = pFicha(id); if (id !== "vidrio") P["lamina_" + id] = pLamina(id); });

    global.GraficosLimpieza = {
        VENTANA: V, MARCO: MARCO, MESA_Y: MESA_Y, PAISAJES: PAISAJES, MATERIALES: MATERIALES,
        claves: function () { return Object.keys(P); },
        lienzo: function (k) { if (!cache[k]) cache[k] = P[k](); return cache[k]; },
        preparar: function () { return Promise.resolve(); },
        pintarSuciedad: pintarSuciedad,
        pincel: pincel
    };
})(typeof window !== "undefined" ? window : globalThis);
