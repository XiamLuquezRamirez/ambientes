/**
 * GraficosPintor — arte de «El Cambio de Color de la Pelota» (El pintor travieso), dibujado con canvas 2D y horneado en texturas.
 *
 * Tres escenarios (el estudio de fotos, el taller del pintor, la habitación del detective), doce objetos que se pueden dibujar en
 * CUALQUIER color (pelota, manzana, flor, carro, globo, sombrero, taza, paraguas, cometa, casita, regalo, barquito), el bote de pintura y el
 * pincel de cada color, la cortina de pintura que cae, el álbum, las fotos instantáneas y los brillos.
 * El lienzo del fondo es más grande que el mundo de 1600 × 900 (sobrepasa OX, OY) para verse en cualquier pantalla horizontal.
 *
 *   GraficosPintor.claves(tema)                 → claves de textura fijas del escenario
 *   GraficosPintor.lienzo(clave, { tema })      → canvas listo para textures.addCanvas
 *   GraficosPintor.objeto(id, hex)              → canvas 256 × 256 del objeto en ese color
 *   GraficosPintor.pote(hex) · pincel(hex)      → canvas del bote (150 × 170) y del pincel (200 × 200, punta en PUNTA_PINCEL)
 */
(function (global) {
    "use strict";

    var OX = -300, OY = -250, OW = 2200, OH = 1400;
    var PUNTA_PINCEL = { x: 0.18, y: 0.88 };
    var HEX = ["#e5303b", "#ff8a1c", "#ffd21f", "#35b44a", "#5cc8f5", "#2f6fe0", "#8d4fd8", "#ff7eb8"];

    function mk(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
    function lin(ctx, x0, y0, x1, y1, stops) { var g = ctx.createLinearGradient(x0, y0, x1, y1); stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g; }
    function rad(ctx, x, y, r0, r1, stops) { var g = ctx.createRadialGradient(x, y, r0, x, y, r1); stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g; }
    function rr(ctx, x, y, w, h, r) {
        ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    }
    function mezcla(a, b, t) {
        var pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16), r = [16, 8, 0].map(function (s) { return Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t); });
        return "rgb(" + r.join(",") + ")";
    }
    function semilla(n) { var s = n || 1; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
    function contorno(ctx, w, col) { ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.lineWidth = w || 4; ctx.strokeStyle = col || "rgba(45,28,36,0.62)"; ctx.stroke(); }
    function estrella5(ctx, x, y, r, r2) {
        ctx.beginPath();
        for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr_ = i % 2 ? (r2 || r * 0.45) : r; ctx.lineTo(x + Math.cos(a) * rr_, y + Math.sin(a) * rr_); }
        ctx.closePath();
    }
    function tonos(hex) { return { c: hex, l: mezcla(hex, "#ffffff", 0.42), ll: mezcla(hex, "#ffffff", 0.72), d: mezcla(hex, "#000000", 0.27), dd: mezcla(hex, "#000000", 0.5) }; }

    // ------------------------------------------------------------------ fondos

    function viñeta(ctx, op) {
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = rad(ctx, OW / 2, OH / 2 - 80, OH * 0.32, OW * 0.6, [[0, "rgba(0,0,0,0)"], [1, "rgba(20,10,30," + op + ")"]]);
        ctx.fillRect(0, 0, OW, OH); ctx.restore();
    }
    function hacerFondo(pintar, vig) { return function (ctx) { ctx.translate(-OX, -OY); pintar(ctx); ctx.setTransform(1, 0, 0, 1, 0, 0); viñeta(ctx, vig); }; }

    /** Mesa de trabajo al pie de la escena (sobre ella van los botes de pintura): borde frontal, brillo y vetas. */
    function mesa(ctx, y, c0, c1, borde, vena) {
        var X0 = OX, X1 = OX + OW, Y1 = OY + OH;
        ctx.fillStyle = "rgba(0,0,0,0.22)"; ctx.fillRect(X0, y - 10, OW, 16);
        ctx.fillStyle = lin(ctx, 0, y, 0, Y1, [[0, c0], [1, c1]]); ctx.fillRect(X0, y, OW, Y1 - y);
        ctx.fillStyle = "rgba(255,255,255,0.22)"; ctx.fillRect(X0, y, OW, 8);
        ctx.fillStyle = borde; ctx.fillRect(X0, y + 150, OW, 22);
        ctx.fillStyle = "rgba(255,255,255,0.18)"; ctx.fillRect(X0, y + 150, OW, 4);
        var r = semilla(77);
        ctx.strokeStyle = vena; ctx.lineWidth = 2;
        for (var i = 0; i < 40; i++) { var vy = y + 20 + r() * 120, vx = X0 + r() * OW; ctx.beginPath(); ctx.moveTo(vx, vy); ctx.quadraticCurveTo(vx + 60, vy + (r() - 0.5) * 8, vx + 120 + r() * 120, vy); ctx.stroke(); }
    }
    function salpicadura(ctx, x, y, r0, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r0, 0, 7); ctx.fill(); for (var i = 0; i < 6; i++) { var a = i * 1.05 + x, d = r0 * (1.3 + (i % 3) * 0.5); ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r0 * (0.16 + 0.1 * (i % 2)), 0, 7); ctx.fill(); } }

    function fondoEstudio(ctx) {
        var r = semilla(31), X0 = OX, X1 = OX + OW;
        // pared violeta con un halo de luz
        ctx.fillStyle = lin(ctx, 0, OY, 0, 640, [[0, "#2a2070"], [1, "#5a43b0"]]); ctx.fillRect(X0, OY, OW, 640 - OY);
        for (var x = X0; x < X1; x += 110) { ctx.fillStyle = "rgba(255,255,255,0.035)"; ctx.fillRect(x, OY, 55, 640 - OY); }
        // tarima de madera clara
        ctx.fillStyle = lin(ctx, 0, 560, 0, 700, [[0, "#d7a870"], [1, "#a8723e"]]); ctx.fillRect(X0, 560, OW, 140);
        for (var p = X0; p < X1; p += 120) { ctx.fillStyle = "rgba(60,30,10,0.22)"; ctx.fillRect(p, 560, 3, 140); }
        // fondo de papel (backdrop) con su rodillo y su curva al suelo
        ctx.fillStyle = "rgba(0,0,0,0.22)"; rr(ctx, 236, -240, 1140, 810, 18); ctx.fill();
        ctx.fillStyle = lin(ctx, 0, -240, 0, 570, [[0, "#d9ccff"], [0.7, "#f1eaff"], [1, "#ffffff"]]); rr(ctx, 224, -250, 1152, 810, 18); ctx.fill();
        ctx.fillStyle = rad(ctx, 800, 300, 40, 520, [[0, "rgba(255,255,255,0.65)"], [1, "rgba(255,255,255,0)"]]); ctx.fillRect(224, -250, 1152, 810);
        ctx.fillStyle = lin(ctx, 0, 0, 0, 56, [[0, "#6d6d7a"], [1, "#2d2d38"]]); rr(ctx, 200, -4, 1200, 44, 22); ctx.fill(); contorno(ctx, 3, "rgba(0,0,0,0.5)");
        ctx.fillStyle = "#3b3b48"; ctx.fillRect(190, -250, 14, 270); ctx.fillRect(1396, -250, 14, 270);
        // focos con su cono de luz
        [[330, 1], [1270, -1]].forEach(function (f) {
            ctx.fillStyle = "rgba(255,248,200,0.16)"; ctx.beginPath(); ctx.moveTo(f[0] - 22, 78); ctx.lineTo(f[0] + 22, 78); ctx.lineTo(f[0] + 330 * f[1] + 160 * f[1], 640); ctx.lineTo(f[0] + 330 * f[1] - 120 * f[1], 640); ctx.closePath(); ctx.fill();
            ctx.fillStyle = "#1f1f29"; rr(ctx, f[0] - 44, 40, 88, 52, 10); ctx.fill(); contorno(ctx, 3, "rgba(255,255,255,0.18)");
            ctx.fillStyle = rad(ctx, f[0], 84, 4, 34, [[0, "#fffbe0"], [1, "rgba(255,230,140,0.1)"]]); ctx.beginPath(); ctx.ellipse(f[0], 86, 34, 12, 0, 0, 7); ctx.fill();
        });
        // cámara en trípode (izquierda)
        ctx.strokeStyle = "#2b2b36"; ctx.lineWidth = 10; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(110, 420); ctx.lineTo(50, 640); ctx.moveTo(110, 420); ctx.lineTo(170, 640); ctx.moveTo(110, 420); ctx.lineTo(112, 650); ctx.stroke();
        ctx.fillStyle = lin(ctx, 0, 330, 0, 430, [[0, "#4a4a58"], [1, "#22222c"]]); rr(ctx, 40, 330, 150, 100, 16); ctx.fill(); contorno(ctx, 4, "rgba(0,0,0,0.6)");
        ctx.fillStyle = rad(ctx, 140, 382, 6, 44, [[0, "#9ad8ff"], [0.45, "#2d5a9a"], [1, "#10182e"]]); ctx.beginPath(); ctx.arc(140, 382, 40, 0, 7); ctx.fill(); contorno(ctx, 5, "#0b0b12");
        ctx.fillStyle = "rgba(255,255,255,0.7)"; ctx.beginPath(); ctx.arc(128, 368, 8, 0, 7); ctx.fill();
        ctx.fillStyle = "#d83a3a"; ctx.beginPath(); ctx.arc(66, 350, 6, 0, 7); ctx.fill();
        // softbox (derecha)
        ctx.strokeStyle = "#2b2b36"; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(1500, 440); ctx.lineTo(1500, 650); ctx.moveTo(1500, 650); ctx.lineTo(1440, 670); ctx.moveTo(1500, 650); ctx.lineTo(1560, 670); ctx.stroke();
        ctx.fillStyle = rad(ctx, 1500, 360, 10, 140, [[0, "rgba(255,255,230,0.5)"], [1, "rgba(255,255,230,0)"]]); ctx.fillRect(1340, 220, 320, 280);
        ctx.fillStyle = "#33333f"; rr(ctx, 1432, 290, 136, 150, 12); ctx.fill(); ctx.fillStyle = lin(ctx, 0, 300, 0, 430, [[0, "#ffffff"], [1, "#e6efff"]]); rr(ctx, 1442, 300, 116, 130, 8); ctx.fill();
        // cuadros con fotos en la pared
        [[20, 70, 120, 150], [1450, 70, 130, 110]].forEach(function (c, k) {
            ctx.fillStyle = "#f4f4f8"; rr(ctx, c[0], c[1], c[2], c[3], 6); ctx.fill(); contorno(ctx, 4, "rgba(0,0,0,0.5)");
            ctx.fillStyle = k ? "#7fd0a8" : "#ffb86b"; ctx.fillRect(c[0] + 10, c[1] + 10, c[2] - 20, c[3] - 36); ctx.fillStyle = "rgba(255,255,255,0.55)"; ctx.beginPath(); ctx.arc(c[0] + c[2] * 0.65, c[1] + 36, 14, 0, 7); ctx.fill();
        });
        // cables en el suelo
        ctx.strokeStyle = "#1c1c24"; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(110, 646); ctx.bezierCurveTo(300, 690, 420, 600, 560, 640); ctx.stroke();
        mesa(ctx, 640, "#f6e4c4", "#d9b784", "#b88a4c", "rgba(120,80,30,0.2)");
        void r;
    }

    function fondoTaller(ctx) {
        var r = semilla(47), X0 = OX, X1 = OX + OW;
        // pared crema con zócalo y salpicaduras de pintura
        ctx.fillStyle = lin(ctx, 0, OY, 0, 560, [[0, "#f3dcae"], [1, "#fbeccb"]]); ctx.fillRect(X0, OY, OW, 560 - OY);
        for (var x = X0; x < X1; x += 100) { ctx.fillStyle = "rgba(180,110,60,0.07)"; ctx.fillRect(x, OY, 50, 560 - OY); }
        for (var s = 0; s < 22; s++) { var sx = X0 + r() * OW, sy = OY + r() * 760; if (sx > 250 && sx < 1350 && sy > 150 && sy < 500) continue; salpicadura(ctx, sx, sy, 8 + r() * 14, HEX[Math.floor(r() * 8)] + "88"); }
        ctx.fillStyle = "#c98e55"; ctx.fillRect(X0, 520, OW, 120);
        for (var q = X0; q < X1; q += 90) { ctx.fillStyle = "rgba(60,30,10,0.2)"; ctx.fillRect(q, 520, 3, 120); }
        ctx.fillStyle = "#8e5a2e"; ctx.fillRect(X0, 512, OW, 14); ctx.fillStyle = "rgba(255,255,255,0.25)"; ctx.fillRect(X0, 512, OW, 3);
        // ventana con cielo y macetas
        var wx = 70, wy = 70;
        ctx.fillStyle = "#7a4a22"; rr(ctx, wx - 12, wy - 12, 224, 284, 12); ctx.fill();
        ctx.fillStyle = lin(ctx, 0, wy, 0, wy + 260, [[0, "#6fc4ff"], [1, "#e4f6ff"]]); ctx.fillRect(wx, wy, 200, 260);
        ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.beginPath(); ctx.ellipse(wx + 70, wy + 80, 46, 16, 0, 0, 7); ctx.ellipse(wx + 112, wy + 70, 34, 13, 0, 0, 7); ctx.fill();
        ctx.fillStyle = "#7a4a22"; ctx.fillRect(wx + 94, wy, 12, 260); ctx.fillRect(wx, wy + 120, 200, 12);
        ctx.fillStyle = "#9bdc7a"; ctx.beginPath(); ctx.ellipse(wx + 100, wy + 262, 130, 36, 0, Math.PI, 0); ctx.fill();
        // cuadros colgados
        [[1340, 70, 190, 140, 0], [1380, 250, 150, 120, 1]].forEach(function (c) {
            ctx.fillStyle = "#6b4423"; rr(ctx, c[0] - 8, c[1] - 8, c[2] + 16, c[3] + 16, 6); ctx.fill();
            ctx.fillStyle = lin(ctx, c[0], c[1], c[0] + c[2], c[1] + c[3], [[0, c[4] ? "#ffd08a" : "#a8e0ff"], [1, c[4] ? "#ff8aa8" : "#8aa8ff"]]); ctx.fillRect(c[0], c[1], c[2], c[3]);
            ctx.fillStyle = c[4] ? "#fff0a0" : "#6fd08a"; ctx.beginPath(); ctx.arc(c[0] + c[2] * 0.3, c[1] + c[3] * 0.4, c[3] * 0.22, 0, 7); ctx.fill();
            ctx.fillStyle = c[4] ? "#7b4fd0" : "#ff7a59"; ctx.beginPath(); ctx.moveTo(c[0] + c[2] * 0.45, c[1] + c[3]); ctx.lineTo(c[0] + c[2] * 0.7, c[1] + c[3] * 0.35); ctx.lineTo(c[0] + c[2] * 0.95, c[1] + c[3]); ctx.closePath(); ctx.fill();
        });
        // caballete con lienzo (derecha, junto a la mesa)
        ctx.strokeStyle = "#7a4a22"; ctx.lineWidth = 12; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(1480, 470); ctx.lineTo(1430, 640); ctx.moveTo(1480, 470); ctx.lineTo(1540, 640); ctx.moveTo(1480, 470); ctx.lineTo(1490, 650); ctx.stroke();
        ctx.fillStyle = "#fffaf0"; rr(ctx, 1410, 330, 140, 150, 6); ctx.fill(); contorno(ctx, 4, "rgba(80,50,20,0.7)");
        ctx.fillStyle = "#ffcf5a"; ctx.beginPath(); ctx.arc(1450, 380, 24, 0, 7); ctx.fill(); ctx.fillStyle = "#4dabf7"; ctx.fillRect(1420, 430, 120, 40); ctx.fillStyle = "#35b44a"; ctx.beginPath(); ctx.moveTo(1480, 430); ctx.lineTo(1510, 380); ctx.lineTo(1540, 430); ctx.closePath(); ctx.fill();
        // estante con frascos de colores (izquierda)
        ctx.fillStyle = "#8e5a2e"; ctx.fillRect(30, 380, 190, 14);
        for (var j = 0; j < 5; j++) { var jx = 44 + j * 36; ctx.fillStyle = "rgba(255,255,255,0.7)"; rr(ctx, jx, 330, 28, 50, 6); ctx.fill(); contorno(ctx, 2, "rgba(60,40,30,0.5)"); ctx.fillStyle = HEX[(j * 3) % 8]; rr(ctx, jx + 3, 344, 22, 32, 4); ctx.fill(); }
        mesa(ctx, 610, "#c88a48", "#8a5a2a", "#6f4420", "rgba(70,36,10,0.25)");
        // manchas de pintura en la mesa
        [[320, 780, 18], [1180, 800, 14], [980, 700, 10]].forEach(function (m, k) { salpicadura(ctx, m[0], m[1], m[2], HEX[(k * 3 + 1) % 8] + "bb"); });
    }

    function fondoDetective(ctx) {
        var r = semilla(59), X0 = OX, X1 = OX + OW;
        // pared azul noche con papel de rayas
        ctx.fillStyle = lin(ctx, 0, OY, 0, 600, [[0, "#141c4a"], [1, "#2a3c82"]]); ctx.fillRect(X0, OY, OW, 600 - OY);
        for (var x = X0; x < X1; x += 90) { ctx.fillStyle = Math.round((x - X0) / 90) % 2 ? "rgba(255,255,255,0.045)" : "rgba(0,0,0,0.07)"; ctx.fillRect(x, OY, 90, 600 - OY); }
        // luz de la lámpara: pozo de luz sobre la pared
        ctx.fillStyle = rad(ctx, 800, 300, 30, 560, [[0, "rgba(255,226,150,0.5)"], [1, "rgba(255,226,150,0)"]]); ctx.fillRect(X0, OY, OW, 900);
        // zócalo y suelo
        ctx.fillStyle = "#5a2f18"; ctx.fillRect(X0, 540, OW, 80); ctx.fillStyle = "#7b4524"; ctx.fillRect(X0, 532, OW, 10);
        for (var q = X0; q < X1; q += 100) { ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.fillRect(q, 540, 3, 80); }
        // ventana en arco con luna y estrellas
        var wx = 60, wy = 90;
        ctx.fillStyle = "#6b3f1f"; ctx.beginPath(); ctx.moveTo(wx - 12, 480); ctx.lineTo(wx - 12, wy + 100); ctx.arc(wx + 110, wy + 100, 122, Math.PI, 0); ctx.lineTo(wx + 232, 480); ctx.closePath(); ctx.fill();
        ctx.fillStyle = lin(ctx, 0, wy - 20, 0, 480, [[0, "#0a1038"], [1, "#2a3c8a"]]); ctx.beginPath(); ctx.moveTo(wx, 470); ctx.lineTo(wx, wy + 100); ctx.arc(wx + 110, wy + 100, 110, Math.PI, 0); ctx.lineTo(wx + 220, 470); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#fff6c8"; ctx.beginPath(); ctx.arc(wx + 140, wy + 130, 38, 0, 7); ctx.fill(); ctx.fillStyle = "#14205a"; ctx.beginPath(); ctx.arc(wx + 156, wy + 120, 34, 0, 7); ctx.fill();
        for (var s = 0; s < 16; s++) { ctx.fillStyle = "rgba(255,255,255," + (0.5 + r() * 0.5) + ")"; ctx.beginPath(); ctx.arc(wx + 20 + r() * 180, wy + 60 + r() * 320, 1 + r() * 2.4, 0, 7); ctx.fill(); }
        ctx.fillStyle = "#6b3f1f"; ctx.fillRect(wx + 104, wy, 12, 380); ctx.fillRect(wx, wy + 230, 220, 12);
        // biblioteca con libros (derecha)
        ctx.fillStyle = "#6b3f1f"; rr(ctx, 1360, 70, 220, 470, 10); ctx.fill();
        for (var b = 0; b < 4; b++) {
            var by = 100 + b * 112; ctx.fillStyle = "#4a2810"; ctx.fillRect(1372, by + 84, 196, 12);
            var bx = 1380;
            for (var k = 0; k < 7; k++) { var bw = 18 + r() * 12, bh = 52 + r() * 28; ctx.fillStyle = HEX[Math.floor(r() * 8)]; ctx.fillRect(bx, by + 84 - bh, bw, bh); ctx.fillStyle = "rgba(255,255,255,0.28)"; ctx.fillRect(bx + 3, by + 84 - bh + 8, 3, bh - 16); bx += bw + 3; if (bx > 1548) break; }
        }
        // lámpara de techo (cono de luz)
        ctx.strokeStyle = "#caa24a"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(800, -250); ctx.lineTo(800, 24); ctx.stroke();
        ctx.fillStyle = "#e6b84a"; ctx.beginPath(); ctx.moveTo(740, 74); ctx.lineTo(860, 74); ctx.lineTo(830, 22); ctx.lineTo(770, 22); ctx.closePath(); ctx.fill(); contorno(ctx, 3, "rgba(80,50,10,0.6)");
        ctx.fillStyle = "rgba(255,240,170,0.9)"; ctx.beginPath(); ctx.ellipse(800, 76, 44, 10, 0, 0, 7); ctx.fill();
        ctx.fillStyle = lin(ctx, 0, 76, 0, 600, [[0, "rgba(255,236,170,0.22)"], [1, "rgba(255,236,170,0)"]]); ctx.beginPath(); ctx.moveTo(756, 80); ctx.lineTo(844, 80); ctx.lineTo(1160, 600); ctx.lineTo(440, 600); ctx.closePath(); ctx.fill();
        // sombrero de detective y lupa en la pared
        ctx.fillStyle = "#8a5a3a"; ctx.beginPath(); ctx.ellipse(310, 90, 80, 14, 0, 0, 7); ctx.fill(); ctx.fillStyle = "#a9724a"; rr(ctx, 262, 30, 96, 66, 22); ctx.fill(); ctx.fillStyle = "#3a2a1c"; ctx.fillRect(262, 70, 96, 12);
        ctx.strokeStyle = "#e6c25a"; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(1230, 120, 36, 0, 7); ctx.stroke(); ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(1256, 146); ctx.lineTo(1296, 188); ctx.stroke(); ctx.fillStyle = "rgba(200,235,255,0.35)"; ctx.beginPath(); ctx.arc(1230, 120, 32, 0, 7); ctx.fill();
        mesa(ctx, 620, "#7b4a28", "#4a2a14", "#3a200e", "rgba(20,8,0,0.35)");
        // tapete verde
        ctx.fillStyle = "rgba(34,110,70,0.85)"; rr(ctx, 260, 640, 1080, 190, 14); ctx.fill(); ctx.strokeStyle = "rgba(255,230,160,0.55)"; ctx.lineWidth = 4; rr(ctx, 272, 652, 1056, 166, 10); ctx.stroke();
    }

    // ------------------------------------------------------------------ objetos recoloreables (lienzo 256 × 256, cualquier color)

    var OBJ = {
        pelota: function (x, K) {
            x.save(); x.beginPath(); x.arc(128, 134, 100, 0, 7); x.clip();
            x.fillStyle = rad(x, 94, 96, 8, 140, [[0, K.l], [0.5, K.c], [1, K.d]]); x.fillRect(0, 0, 256, 256);
            x.translate(128, 134); x.rotate(-0.5); x.fillStyle = "rgba(255,255,255,0.93)"; x.fillRect(-140, -20, 280, 40);
            x.fillStyle = K.dd; x.fillRect(-140, -22, 280, 3); x.fillRect(-140, 19, 280, 3);
            x.fillStyle = K.c; for (var i = -2; i <= 2; i++) { x.beginPath(); x.arc(i * 40, 0, 7, 0, 7); x.fill(); }
            x.restore();
            x.fillStyle = "rgba(255,255,255,0.55)"; x.beginPath(); x.ellipse(88, 82, 30, 17, -0.6, 0, 7); x.fill();
            x.beginPath(); x.arc(128, 134, 100, 0, 7); contorno(x, 5);
        },
        manzana: function (x, K) {
            x.beginPath(); x.moveTo(128, 76); x.bezierCurveTo(76, 36, 12, 84, 26, 152); x.bezierCurveTo(38, 214, 92, 242, 128, 224); x.bezierCurveTo(164, 242, 218, 214, 230, 152); x.bezierCurveTo(244, 84, 180, 36, 128, 76); x.closePath();
            x.fillStyle = rad(x, 92, 110, 10, 140, [[0, K.l], [0.5, K.c], [1, K.d]]); x.fill(); contorno(x, 5);
            x.strokeStyle = "#6b4423"; x.lineWidth = 9; x.lineCap = "round"; x.beginPath(); x.moveTo(128, 78); x.quadraticCurveTo(126, 50, 140, 28); x.stroke();
            x.fillStyle = "#47b050"; x.beginPath(); x.moveTo(138, 52); x.quadraticCurveTo(176, 18, 214, 40); x.quadraticCurveTo(180, 70, 138, 52); x.fill(); contorno(x, 4);
            x.fillStyle = "rgba(255,255,255,0.5)"; x.beginPath(); x.ellipse(70, 120, 14, 28, 0.4, 0, 7); x.fill();
        },
        flor: function (x, K) {
            x.strokeStyle = "#3f9d47"; x.lineWidth = 12; x.lineCap = "round"; x.beginPath(); x.moveTo(128, 150); x.quadraticCurveTo(120, 200, 128, 246); x.stroke();
            x.fillStyle = "#47b050"; [[-1, 200], [1, 218]].forEach(function (l) { x.beginPath(); x.moveTo(126, l[1]); x.quadraticCurveTo(126 + l[0] * 56, l[1] - 40, 126 + l[0] * 74, l[1] - 6); x.quadraticCurveTo(126 + l[0] * 40, l[1] + 12, 126, l[1]); x.fill(); contorno(x, 3); });
            for (var i = 0; i < 6; i++) {
                x.save(); x.translate(128, 98); x.rotate(i * Math.PI / 3);
                x.beginPath(); x.ellipse(0, -48, 27, 44, 0, 0, 7); x.fillStyle = lin(x, 0, -92, 0, -4, [[0, K.l], [0.6, K.c], [1, K.d]]); x.fill(); contorno(x, 4); x.restore();
            }
            x.fillStyle = rad(x, 120, 90, 4, 34, [[0, "#ffe27a"], [1, "#e69a14"]]); x.beginPath(); x.arc(128, 98, 30, 0, 7); x.fill(); contorno(x, 4);
        },
        carro: function (x, K) {
            x.fillStyle = "rgba(0,0,0,0.2)"; x.beginPath(); x.ellipse(128, 226, 104, 10, 0, 0, 7); x.fill();
            x.beginPath(); x.moveTo(64, 126); x.quadraticCurveTo(82, 72, 110, 72); x.lineTo(168, 72); x.quadraticCurveTo(196, 74, 208, 126); x.closePath();
            x.fillStyle = lin(x, 0, 72, 0, 130, [[0, K.l], [1, K.c]]); x.fill(); contorno(x, 5);
            x.fillStyle = "#cdeeff"; x.beginPath(); x.moveTo(80, 120); x.quadraticCurveTo(92, 86, 110, 84); x.lineTo(124, 84); x.lineTo(124, 120); x.closePath(); x.fill(); contorno(x, 3);
            x.beginPath(); x.moveTo(134, 84); x.lineTo(168, 84); x.quadraticCurveTo(186, 88, 194, 120); x.lineTo(134, 120); x.closePath(); x.fill(); contorno(x, 3);
            rr(x, 14, 116, 228, 78, 26); x.fillStyle = lin(x, 0, 116, 0, 194, [[0, K.l], [0.35, K.c], [1, K.d]]); x.fill(); contorno(x, 5);
            x.fillStyle = "#ffe87a"; x.beginPath(); x.ellipse(228, 144, 10, 14, 0, 0, 7); x.fill(); contorno(x, 3);
            x.fillStyle = "#e84a4a"; x.fillRect(16, 134, 8, 18);
            x.fillStyle = "rgba(255,255,255,0.45)"; rr(x, 40, 124, 110, 10, 5); x.fill();
            [76, 184].forEach(function (cx) { x.fillStyle = "#2b2b36"; x.beginPath(); x.arc(cx, 196, 32, 0, 7); x.fill(); contorno(x, 4); x.fillStyle = "#c5ccd8"; x.beginPath(); x.arc(cx, 196, 15, 0, 7); x.fill(); x.fillStyle = "#8d96a6"; x.beginPath(); x.arc(cx, 196, 6, 0, 7); x.fill(); });
        },
        globo: function (x, K) {
            x.strokeStyle = "rgba(90,90,100,0.8)"; x.lineWidth = 4; x.beginPath(); x.moveTo(128, 196); x.bezierCurveTo(110, 214, 146, 230, 126, 250); x.stroke();
            x.fillStyle = K.d; x.beginPath(); x.moveTo(128, 186); x.lineTo(114, 204); x.lineTo(142, 204); x.closePath(); x.fill(); contorno(x, 3);
            x.beginPath(); x.moveTo(128, 190); x.bezierCurveTo(40, 160, 30, 20, 128, 16); x.bezierCurveTo(226, 20, 216, 160, 128, 190); x.closePath();
            x.fillStyle = rad(x, 98, 82, 6, 130, [[0, K.ll], [0.4, K.c], [1, K.d]]); x.fill(); contorno(x, 5);
            x.fillStyle = "rgba(255,255,255,0.6)"; x.beginPath(); x.ellipse(88, 70, 14, 30, 0.45, 0, 7); x.fill();
        },
        sombrero: function (x, K) {
            x.save(); x.beginPath(); x.moveTo(128, 30); x.lineTo(44, 204); x.lineTo(212, 204); x.closePath(); x.clip();
            x.fillStyle = lin(x, 44, 0, 212, 0, [[0, K.l], [0.5, K.c], [1, K.d]]); x.fillRect(0, 0, 256, 256);
            x.fillStyle = "rgba(255,255,255,0.8)"; for (var i = 0; i < 4; i++) { x.save(); x.translate(128, 30); x.rotate(0.45); x.fillRect(-120, 40 + i * 44, 240, 14); x.restore(); }
            x.restore(); x.beginPath(); x.moveTo(128, 30); x.lineTo(44, 204); x.lineTo(212, 204); x.closePath(); contorno(x, 5);
            x.fillStyle = K.d; x.beginPath(); x.ellipse(128, 206, 92, 20, 0, 0, 7); x.fill(); contorno(x, 5);
            x.fillStyle = "#fff"; x.beginPath(); x.arc(128, 30, 22, 0, 7); x.fill(); contorno(x, 4);
            x.fillStyle = "#ffd54a"; estrella5(x, 112, 140, 14, 6); x.fill(); estrella5(x, 150, 104, 10, 4); x.fill();
        },
        taza: function (x, K) {
            x.fillStyle = "rgba(0,0,0,0.2)"; x.beginPath(); x.ellipse(128, 226, 104, 14, 0, 0, 7); x.fill();
            x.fillStyle = "#f4f6fa"; x.beginPath(); x.ellipse(128, 214, 104, 20, 0, 0, 7); x.fill(); contorno(x, 4);
            x.strokeStyle = K.d; x.lineWidth = 20; x.beginPath(); x.arc(204, 130, 30, -1.3, 1.5); x.stroke(); x.strokeStyle = "rgba(45,28,36,0.6)"; x.lineWidth = 3; x.beginPath(); x.arc(204, 130, 40, -1.3, 1.5); x.stroke(); x.beginPath(); x.arc(204, 130, 20, -1.3, 1.5); x.stroke();
            x.beginPath(); x.moveTo(48, 84); x.lineTo(208, 84); x.quadraticCurveTo(210, 200, 168, 208); x.lineTo(88, 208); x.quadraticCurveTo(46, 200, 48, 84); x.closePath();
            x.fillStyle = lin(x, 48, 0, 208, 0, [[0, K.l], [0.35, K.c], [1, K.d]]); x.fill(); contorno(x, 5);
            x.fillStyle = "#5a3318"; x.beginPath(); x.ellipse(128, 84, 80, 18, 0, 0, 7); x.fill(); contorno(x, 4);
            x.fillStyle = "rgba(255,255,255,0.5)"; x.beginPath(); x.ellipse(72, 140, 8, 38, 0.1, 0, 7); x.fill();
            x.strokeStyle = "rgba(255,255,255,0.8)"; x.lineWidth = 7; x.lineCap = "round"; [[104, 0], [138, 8]].forEach(function (s) { x.beginPath(); x.moveTo(s[0], 60); x.bezierCurveTo(s[0] - 18, 44, s[0] + 18, 28, s[0] - 4 + s[1], 10); x.stroke(); });
        },
        paraguas: function (x, K) {
            x.strokeStyle = "#3b2f4a"; x.lineWidth = 11; x.lineCap = "round"; x.beginPath(); x.moveTo(128, 120); x.lineTo(128, 218); x.arc(144, 218, 16, Math.PI, 0.35 * Math.PI, true); x.stroke();
            var n = 6, R0 = 112, cy = 136;
            for (var i = 0; i < n; i++) {
                var a0 = Math.PI + i * Math.PI / n, a1 = Math.PI + (i + 1) * Math.PI / n;
                x.beginPath(); x.moveTo(128, cy); x.arc(128, cy, R0, a0, a1);
                var mx = 128 + Math.cos((a0 + a1) / 2) * (R0 - 22), my = cy + Math.sin((a0 + a1) / 2) * (R0 - 22) + 30;
                x.quadraticCurveTo(mx, my, 128 + Math.cos(a0) * R0, cy + Math.sin(a0) * R0); x.closePath();
                x.fillStyle = i % 2 ? K.l : K.c; x.fill(); contorno(x, 4);
            }
            x.fillStyle = "#3b2f4a"; x.beginPath(); x.arc(128, 26, 8, 0, 7); x.fill();
            x.fillStyle = "rgba(255,255,255,0.4)"; x.beginPath(); x.ellipse(82, 80, 20, 10, -0.7, 0, 7); x.fill();
        },
        cometa: function (x, K) {
            x.strokeStyle = "rgba(255,255,255,0.9)"; x.lineWidth = 4; x.beginPath(); x.moveTo(128, 200); x.bezierCurveTo(90, 214, 170, 230, 118, 250); x.stroke();
            [[104, 224, "#ffd54a"], [148, 226, "#ffffff"]].forEach(function (b) { x.fillStyle = b[2]; x.beginPath(); x.moveTo(b[0], b[1]); x.lineTo(b[0] - 14, b[1] - 10); x.lineTo(b[0] - 14, b[1] + 10); x.closePath(); x.fill(); x.beginPath(); x.moveTo(b[0], b[1]); x.lineTo(b[0] + 14, b[1] - 10); x.lineTo(b[0] + 14, b[1] + 10); x.closePath(); x.fill(); });
            var P = { t: [128, 14], r: [214, 102], b: [128, 202], l: [42, 102], c: [128, 102] };
            [[P.t, P.r, K.l], [P.r, P.b, K.d], [P.b, P.l, K.c], [P.l, P.t, K.ll]].forEach(function (q) {
                x.beginPath(); x.moveTo(P.c[0], P.c[1]); x.lineTo(q[0][0], q[0][1]); x.lineTo(q[1][0], q[1][1]); x.closePath(); x.fillStyle = q[2]; x.fill();
            });
            x.beginPath(); x.moveTo(P.t[0], P.t[1]); x.lineTo(P.r[0], P.r[1]); x.lineTo(P.b[0], P.b[1]); x.lineTo(P.l[0], P.l[1]); x.closePath(); contorno(x, 5);
            x.strokeStyle = "rgba(255,255,255,0.85)"; x.lineWidth = 4; x.beginPath(); x.moveTo(P.t[0], P.t[1]); x.lineTo(P.b[0], P.b[1]); x.moveTo(P.l[0], P.l[1]); x.lineTo(P.r[0], P.r[1]); x.stroke();
        },
        casita: function (x, K) {
            x.fillStyle = "rgba(0,0,0,0.18)"; x.beginPath(); x.ellipse(128, 226, 104, 10, 0, 0, 7); x.fill();
            x.fillStyle = "#7b4a2e"; x.fillRect(166, 46, 28, 56); contorno(x, 3); x.fillStyle = "#946040"; x.fillRect(160, 40, 40, 12);
            rr(x, 38, 106, 180, 118, 8); x.fillStyle = lin(x, 38, 0, 218, 0, [[0, K.l], [0.4, K.c], [1, K.d]]); x.fill(); contorno(x, 5);
            x.beginPath(); x.moveTo(22, 114); x.lineTo(128, 28); x.lineTo(234, 114); x.closePath(); x.fillStyle = lin(x, 0, 28, 0, 114, [[0, "#9a5a3c"], [1, "#6f3a24"]]); x.fill(); contorno(x, 5);
            x.fillStyle = "#5a3318"; rr(x, 108, 158, 40, 66, 8); x.fill(); contorno(x, 3); x.fillStyle = "#ffd54a"; x.beginPath(); x.arc(138, 192, 4, 0, 7); x.fill();
            x.fillStyle = "#cdeeff"; [[58, 134], [158, 134]].forEach(function (w) { rr(x, w[0], w[1], 38, 36, 5); x.fill(); contorno(x, 3); x.strokeStyle = "rgba(60,40,30,0.7)"; x.lineWidth = 3; x.beginPath(); x.moveTo(w[0] + 19, w[1]); x.lineTo(w[0] + 19, w[1] + 36); x.moveTo(w[0], w[1] + 18); x.lineTo(w[0] + 38, w[1] + 18); x.stroke(); });
        },
        regalo: function (x, K) {
            x.fillStyle = "rgba(0,0,0,0.18)"; x.beginPath(); x.ellipse(128, 232, 100, 10, 0, 0, 7); x.fill();
            rr(x, 38, 102, 180, 128, 10); x.fillStyle = lin(x, 38, 0, 218, 0, [[0, K.l], [0.45, K.c], [1, K.d]]); x.fill(); contorno(x, 5);
            rr(x, 26, 74, 204, 42, 10); x.fillStyle = lin(x, 0, 74, 0, 116, [[0, K.l], [1, K.c]]); x.fill(); contorno(x, 5);
            x.fillStyle = "#fff4c8"; x.fillRect(113, 74, 30, 156); x.strokeStyle = "rgba(150,110,20,0.6)"; x.lineWidth = 3; x.strokeRect(113, 74, 30, 156);
            [[-1], [1]].forEach(function (s) { x.save(); x.translate(128, 62); x.rotate(s[0] * 0.5); x.beginPath(); x.ellipse(s[0] * 30, -10, 32, 20, 0, 0, 7); x.fillStyle = "#fff4c8"; x.fill(); contorno(x, 4); x.restore(); });
            x.fillStyle = "#ffe9a0"; x.beginPath(); x.arc(128, 66, 13, 0, 7); x.fill(); contorno(x, 4);
        },
        barquito: function (x, K) {
            x.fillStyle = "#5fbcf0"; x.beginPath(); x.ellipse(128, 226, 112, 22, 0, 0, 7); x.fill(); x.fillStyle = "rgba(255,255,255,0.55)"; x.beginPath(); x.ellipse(70, 220, 36, 5, 0, 0, 7); x.ellipse(190, 226, 30, 5, 0, 0, 7); x.fill();
            x.strokeStyle = "#6b4423"; x.lineWidth = 9; x.lineCap = "round"; x.beginPath(); x.moveTo(130, 160); x.lineTo(130, 28); x.stroke();
            x.fillStyle = "#fff8e4"; x.beginPath(); x.moveTo(138, 34); x.lineTo(206, 142); x.lineTo(138, 142); x.closePath(); x.fill(); contorno(x, 4);
            x.fillStyle = K.l; x.beginPath(); x.moveTo(122, 52); x.lineTo(122, 142); x.lineTo(62, 142); x.closePath(); x.fill(); contorno(x, 4);
            x.fillStyle = K.d; x.beginPath(); x.moveTo(130, 28); x.lineTo(168, 40); x.lineTo(130, 54); x.closePath(); x.fill(); contorno(x, 3);
            x.beginPath(); x.moveTo(24, 150); x.lineTo(232, 150); x.quadraticCurveTo(220, 214, 184, 218); x.lineTo(70, 218); x.quadraticCurveTo(36, 214, 24, 150); x.closePath();
            x.fillStyle = lin(x, 0, 150, 0, 218, [[0, K.l], [0.4, K.c], [1, K.d]]); x.fill(); contorno(x, 5);
            x.fillStyle = "rgba(255,255,255,0.85)"; x.fillRect(32, 164, 192, 10); x.fillStyle = "#cdeeff"; [70, 112, 154, 196].forEach(function (cx) { x.beginPath(); x.arc(cx, 190, 8, 0, 7); x.fill(); contorno(x, 2.5); });
        }
    };

    // Objetos del diseñador (SVG de img/obj_<id>.svg) recoloreados: se conserva la luz y las sombras y se cambia solo el tono.
    // Si el SVG aún no cargó o no existe, se usa el dibujo por código de OBJ.
    var SVG_OBJ = {};
    ["pelota", "manzana", "carro", "paraguas", "flor", "taza"].forEach(function (id) { var im = new Image(); im.onload = function () { SVG_OBJ[id] = im; }; im.src = "img/obj_" + id + ".svg"; });
    function tonoDe(hex) {
        var n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, h = 0;
        if (d) { h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360; }
        return { h: h, s: mx ? d / mx : 0 };
    }
    function hsvARgb(h, s, v) { var c = v * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = v - c, t = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]; return [(t[0] + m) * 255, (t[1] + m) * 255, (t[2] + m) * 255]; }
    var RANGOS = { flor: [335, 50] };
    function objetoSvg(im, hex, id) {
        var c = mk(256, 256), x = c.getContext("2d"), k = Math.min(240 / im.naturalWidth, 240 / im.naturalHeight) || 1, w = (im.naturalWidth || 240) * k, h = (im.naturalHeight || 240) * k;
        x.drawImage(im, (256 - w) / 2, 256 - h - 8, w, h);
        var d = x.getImageData(0, 0, 256, 256), p = d.data, T = tonoDe(hex || "#888888"), RANGO = RANGOS[id];
        for (var i = 0; i < p.length; i += 4) {
            if (!p[i + 3]) continue;
            var r = p[i] / 255, g = p[i + 1] / 255, b = p[i + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), s = mx ? (mx - mn) / mx : 0;
            if (s < 0.28 || mx < 0.12) continue;
            if (RANGO) { var hh = tonoDe("#" + ((1 << 24) | (p[i] << 16) | (p[i + 1] << 8) | p[i + 2]).toString(16).slice(1)).h, dd = Math.abs(hh - RANGO[0]); if (Math.min(dd, 360 - dd) > RANGO[1]) continue; } // grises, blancos y negros se quedan (sombra, brillos, contorno)
            var rgb = hsvARgb(T.h, Math.min(1, Math.max(T.s, 0.35) * Math.min(1, s / 0.75)), mx);
            p[i] = rgb[0]; p[i + 1] = rgb[1]; p[i + 2] = rgb[2];
        }
        x.putImageData(d, 0, 0);
        return c;
    }
    function objeto(id, hex) {
        if (SVG_OBJ[id]) return objetoSvg(SVG_OBJ[id], hex, id);
        var c = mk(256, 256), x = c.getContext("2d");
        (OBJ[id] || OBJ.pelota)(x, tonos(hex || "#888888"));
        return c;
    }

    // ------------------------------------------------------------------ bote de pintura y pincel

    function pote(hex) {
        var K = tonos(hex), c = mk(150, 170), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.25)"; x.beginPath(); x.ellipse(75, 158, 56, 9, 0, 0, 7); x.fill();
        x.strokeStyle = "#5c6678"; x.lineWidth = 6; x.lineCap = "round"; x.beginPath(); x.arc(75, 66, 46, Math.PI * 1.04, Math.PI * 1.96); x.stroke();
        x.beginPath(); x.moveTo(24, 62); x.lineTo(24, 144); x.quadraticCurveTo(75, 162, 126, 144); x.lineTo(126, 62); x.closePath();
        x.fillStyle = lin(x, 24, 0, 126, 0, [[0, "#9aa4b6"], [0.25, "#e9edf4"], [0.6, "#c4ccd9"], [1, "#8792a6"]]); x.fill(); contorno(x, 4);
        x.fillStyle = "#fff8e4"; x.beginPath(); x.moveTo(24, 92); x.lineTo(126, 92); x.lineTo(126, 130); x.quadraticCurveTo(75, 146, 24, 130); x.closePath(); x.fill(); contorno(x, 3);
        x.fillStyle = rad(x, 66, 100, 4, 24, [[0, K.l], [1, K.c]]); x.beginPath(); x.arc(75, 112, 17, 0, 7); x.fill(); contorno(x, 3);
        x.fillStyle = lin(x, 0, 52, 0, 76, [[0, K.l], [1, K.d]]); x.beginPath(); x.ellipse(75, 62, 51, 13, 0, 0, 7); x.fill(); contorno(x, 4);
        x.fillStyle = "rgba(255,255,255,0.55)"; x.beginPath(); x.ellipse(60, 58, 22, 4, -0.1, 0, 7); x.fill();
        x.fillStyle = K.c; [[34, 34], [74, 46], [112, 28]].forEach(function (d) { x.beginPath(); x.moveTo(d[0] - 7, 64); x.lineTo(d[0] - 7, 64 + d[1]); x.arc(d[0], 64 + d[1], 7, Math.PI, 0, true); x.lineTo(d[0] + 7, 64); x.closePath(); x.fill(); contorno(x, 2.5, "rgba(45,28,36,0.5)"); });
        x.fillStyle = K.c; x.beginPath(); x.ellipse(75, 63, 46, 10, 0, 0, 7); x.fill();
        return c;
    }

    function pincel(hex) {
        var K = tonos(hex), c = mk(200, 200), x = c.getContext("2d");
        x.translate(36, 176); x.rotate(-Math.PI / 4);
        x.fillStyle = lin(x, 96, 0, 200, 0, [[0, "#d9a05a"], [1, "#b0763a"]]); x.beginPath(); x.moveTo(96, -9); x.lineTo(196, -5); x.quadraticCurveTo(208, 0, 196, 5); x.lineTo(96, 9); x.closePath(); x.fill(); contorno(x, 3, "rgba(60,34,12,0.7)");
        x.fillStyle = lin(x, 0, -17, 0, 17, [[0, "#f3f5fa"], [0.5, "#aab3c4"], [1, "#78839a"]]); rr(x, 56, -17, 42, 34, 5); x.fill(); contorno(x, 3, "rgba(30,34,50,0.7)");
        x.strokeStyle = "rgba(40,46,70,0.4)"; x.lineWidth = 2; x.beginPath(); x.moveTo(70, -17); x.lineTo(70, 17); x.moveTo(84, -17); x.lineTo(84, 17); x.stroke();
        x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(12, -7, 26, -19, 58, -17); x.lineTo(58, 17); x.bezierCurveTo(26, 19, 12, 7, 0, 0); x.closePath();
        x.fillStyle = lin(x, 0, -18, 0, 18, [[0, K.l], [0.5, K.c], [1, K.d]]); x.fill(); contorno(x, 3, "rgba(45,28,36,0.6)");
        x.fillStyle = "rgba(255,255,255,0.5)"; x.beginPath(); x.ellipse(32, -7, 18, 3.5, -0.1, 0, 7); x.fill();
        return c;
    }

    // ------------------------------------------------------------------ piezas sueltas

    function glow() { var c = mk(128, 128), x = c.getContext("2d"); x.fillStyle = rad(x, 64, 64, 0, 64, [[0, "rgba(255,255,255,1)"], [0.35, "rgba(255,255,255,0.55)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(0, 0, 128, 128); return c; }
    function aro() { var c = mk(160, 160), x = c.getContext("2d"); x.strokeStyle = "rgba(255,255,255,0.35)"; x.lineWidth = 18; x.beginPath(); x.arc(80, 80, 62, 0, 7); x.stroke(); x.strokeStyle = "#fff"; x.lineWidth = 8; x.beginPath(); x.arc(80, 80, 62, 0, 7); x.stroke(); return c; }
    function sparkle() {
        var c = mk(64, 64), x = c.getContext("2d"); x.translate(32, 32); x.fillStyle = "#fff";
        x.beginPath(); for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4, r = i % 2 ? 6 : 30; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.fill();
        x.fillStyle = rad(x, 0, 0, 0, 14, [[0, "rgba(255,255,255,1)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(-16, -16, 32, 32); return c;
    }
    function mota() { var c = mk(16, 16), x = c.getContext("2d"); x.fillStyle = rad(x, 8, 8, 0, 8, [[0, "rgba(255,255,255,1)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(0, 0, 16, 16); return c; }
    function punto() { var c = mk(4, 4), x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, 4, 4); return c; }
    function negro() { var c = mk(4, 4), x = c.getContext("2d"); x.fillStyle = "#000"; x.fillRect(0, 0, 4, 4); return c; }
    function gota() { var c = mk(48, 64), x = c.getContext("2d"); x.fillStyle = "#fff"; x.beginPath(); x.moveTo(24, 4); x.bezierCurveTo(44, 30, 46, 46, 24, 60); x.bezierCurveTo(2, 46, 4, 30, 24, 4); x.fill(); x.fillStyle = "rgba(0,0,0,0.14)"; x.beginPath(); x.ellipse(30, 44, 8, 12, 0, 0, 7); x.fill(); return c; }
    /** Mancha de pintura (se tiñe del color del bote): disco con salpicaduras. */
    function mancha() {
        var c = mk(200, 200), x = c.getContext("2d"), r = semilla(5);
        x.fillStyle = "#fff"; x.beginPath(); x.arc(100, 100, 56, 0, 7); x.fill();
        for (var i = 0; i < 9; i++) { var a = i / 9 * Math.PI * 2 + r() * 0.3, d = 64 + r() * 14, s = 9 + r() * 14; x.beginPath(); x.arc(100 + Math.cos(a) * d, 100 + Math.sin(a) * d, s, 0, 7); x.fill(); x.beginPath(); x.ellipse(100 + Math.cos(a) * 40, 100 + Math.sin(a) * 40, 24, 12, a, 0, 7); x.fill(); }
        return c;
    }
    function peana() {
        var c = mk(220, 90), x = c.getContext("2d");
        x.fillStyle = "rgba(20,10,20,0.3)"; x.beginPath(); x.ellipse(110, 52, 98, 22, 0, 0, 7); x.fill();
        x.fillStyle = lin(x, 0, 30, 0, 66, [[0, "#fffdf3"], [1, "#d6d2c6"]]); x.beginPath(); x.ellipse(110, 44, 88, 20, 0, 0, 7); x.fill(); contorno(x, 3, "rgba(60,50,70,0.45)");
        x.fillStyle = "rgba(255,255,255,0.7)"; x.beginPath(); x.ellipse(96, 38, 50, 7, 0, 0, 7); x.fill();
        return c;
    }
    function estrellaDorada() { var c = mk(80, 80), x = c.getContext("2d"); x.fillStyle = lin(x, 0, 10, 0, 70, [[0, "#ffe27a"], [1, "#f2a516"]]); estrella5(x, 40, 42, 34, 15); x.fill(); contorno(x, 4, "rgba(120,60,10,0.75)"); return c; }
    function estrellaVacia() { var c = mk(80, 80), x = c.getContext("2d"); x.fillStyle = "rgba(40,30,60,0.55)"; estrella5(x, 40, 42, 34, 15); x.fill(); contorno(x, 4, "rgba(255,255,255,0.4)"); return c; }

    /** Cortina de pintura: bandas de colores que caen desde arriba y terminan en goterones. */
    function goteo() {
        var W = 1800, H = 1800, c = mk(W, H), x = c.getContext("2d"), r = semilla(13), n = 18, w = W / n;
        for (var i = 0; i < n; i++) {
            var hex = HEX[(i * 3 + Math.floor(i / 8)) % 8], K = tonos(hex), largo = 1500 + r() * 240;
            x.fillStyle = lin(x, i * w, 0, i * w + w, 0, [[0, K.d], [0.3, K.c], [0.6, K.l], [1, K.c]]);
            x.beginPath(); x.moveTo(i * w - 2, 0); x.lineTo(i * w + w + 2, 0); x.lineTo(i * w + w + 2, largo); x.arc(i * w + w / 2, largo, w / 2 + 2, 0, Math.PI); x.closePath(); x.fill();
            x.fillStyle = "rgba(255,255,255,0.28)"; rr(x, i * w + 12, 0, 12, largo + 6, 6); x.fill();
        }
        return c;
    }
    /** Álbum abierto: dos páginas crema sobre tapa de cuero con esquinas doradas. */
    function album() {
        var c = mk(1180, 660), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.3)"; rr(x, 20, 30, 1150, 620, 34); x.fill();
        x.fillStyle = lin(x, 0, 0, 0, 640, [[0, "#9a4a36"], [1, "#6a2e22"]]); rr(x, 6, 6, 1168, 636, 34); x.fill(); contorno(x, 5, "rgba(40,16,10,0.7)");
        x.fillStyle = "#e6d3a8"; rr(x, 26, 26, 1128, 596, 24); x.fill();
        [[44, 44, 556], [590 + 6, 44, 542]].forEach(function (p, k) {
            x.fillStyle = lin(x, p[0], 0, p[0] + p[2], 0, k ? [[0, "#e8d4a6"], [0.12, "#fff8e6"], [1, "#fff4d8"]] : [[0, "#fff4d8"], [0.88, "#fff8e6"], [1, "#e8d4a6"]]);
            rr(x, p[0], 44, p[2], 560, 14); x.fill(); contorno(x, 2, "rgba(120,80,40,0.35)");
        });
        x.fillStyle = "rgba(90,50,20,0.25)"; x.fillRect(588, 44, 6, 560);
        x.strokeStyle = "rgba(140,100,60,0.22)"; x.lineWidth = 2; for (var i = 0; i < 6; i++) { x.beginPath(); x.moveTo(64, 110 + i * 84); x.lineTo(572, 110 + i * 84); x.moveTo(610, 110 + i * 84); x.lineTo(1136, 110 + i * 84); x.stroke(); }
        x.fillStyle = "#e6b84a"; [[14, 14], [1166, 14], [14, 634], [1166, 634]].forEach(function (q) { x.beginPath(); x.arc(q[0], q[1], 10, 0, 7); x.fill(); });
        return c;
    }
    /** Foto instantánea: marco blanco con el cuadro de la foto vacío (la escena pone el objeto encima). */
    function foto() {
        var c = mk(210, 250), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.25)"; rr(x, 12, 14, 190, 230, 8); x.fill();
        x.fillStyle = "#fffdf6"; rr(x, 6, 6, 190, 232, 8); x.fill(); contorno(x, 3, "rgba(80,60,60,0.35)");
        x.fillStyle = lin(x, 0, 18, 0, 188, [[0, "#d9ccff"], [1, "#fff0d8"]]); x.fillRect(20, 20, 162, 168);
        x.strokeStyle = "rgba(90,70,110,0.35)"; x.lineWidth = 2; x.strokeRect(20, 20, 162, 168);
        x.fillStyle = "rgba(255,255,255,0.4)"; x.fillRect(20, 20, 162, 20);
        return c;
    }
    function cinta() { var c = mk(120, 40), x = c.getContext("2d"); x.fillStyle = "rgba(255,226,140,0.85)"; x.fillRect(0, 4, 120, 32); x.strokeStyle = "rgba(160,120,40,0.4)"; x.lineWidth = 2; x.strokeRect(0, 4, 120, 32); return c; }

    // ------------------------------------------------------------------ catálogo de texturas

    var COMUNES = {
        glow: glow, aro: aro, sparkle: sparkle, mota: mota, punto: punto, negro: negro, gota: gota, mancha: mancha, peana: peana,
        estrellaDorada: estrellaDorada, estrellaVacia: estrellaVacia, goteo: goteo, album: album, foto: foto, cinta: cinta
    };
    var TEMAS = { estudio: fondoEstudio, taller: fondoTaller, detective: fondoDetective };
    var VIG = { estudio: 0.3, taller: 0.22, detective: 0.38 };

    function claves(tema) { void tema; return Object.keys(COMUNES).concat(["fondo"]); }

    function lienzo(clave, o) {
        o = o || {};
        var tema = o.tema || "estudio";
        if (clave === "fondo") { var c = mk(OW, OH), x = c.getContext("2d"); hacerFondo(TEMAS[tema] || fondoEstudio, VIG[tema] || 0.28)(x); return c; }
        if (COMUNES[clave]) return COMUNES[clave]();
        return mk(4, 4);
    }

    global.GraficosPintor = { OX: OX, OY: OY, OW: OW, OH: OH, PUNTA_PINCEL: PUNTA_PINCEL, HEX: HEX, claves: claves, lienzo: lienzo, objeto: objeto, pote: pote, pincel: pincel, OBJETOS: Object.keys(OBJ) };
})(window);
