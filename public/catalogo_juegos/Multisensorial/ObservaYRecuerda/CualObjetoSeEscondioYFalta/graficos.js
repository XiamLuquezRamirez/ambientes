/**
 * GraficosEscondite — arte de «¿Cuál Objeto se Escondió y Falta?» dibujado con canvas 2D y horneado UNA vez en texturas.
 *
 * Tres escenarios (el jardín, el desván de los juguetes, la playa), doce escondites (4 por escenario, cada uno con su
 * «cuerpo» y su «tapa» separados para poder abrirlos), el estante, la cortina de terciopelo, el humo mágico, la niebla,
 * el signo de interrogación y los brillos. Solo se hornea el escenario sorteado. Los objetos (SVG de img/) los rasteriza escena.js.
 * El lienzo del fondo es más grande que el mundo de 1600 × 900 (sobrepasa OX, OY) para verse en cualquier pantalla horizontal.
 *
 *   GraficosEscondite.claves(tema)                      → claves de textura del escenario
 *   GraficosEscondite.lienzo(clave, { tema, cfg })      → canvas listo para textures.addCanvas
 *   GraficosEscondite.ESCONDITES[tipo]                  → { gesto, w, h, bisagra, … } lo que la escena necesita para abrirlo
 *   GraficosEscondite.PALETAS[tema]                     → colores del estante y del panel
 */
(function (global) {
    "use strict";

    var OX = -300, OY = -250, OW = 2200, OH = 1400;
    var S = 260;   // lado de cada textura de escondite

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
    function sombraSuelo(ctx, cx, y, rx, ry, op) { ctx.fillStyle = "rgba(20,12,20," + (op || 0.3) + ")"; ctx.beginPath(); ctx.ellipse(cx, y, rx, ry, 0, 0, 7); ctx.fill(); }
    function estrella5(ctx, x, y, r, r2) {
        ctx.beginPath();
        for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr_ = i % 2 ? (r2 || r * 0.45) : r; ctx.lineTo(x + Math.cos(a) * rr_, y + Math.sin(a) * rr_); }
        ctx.closePath();
    }

    // ------------------------------------------------------------------ paletas por escenario

    var PALETAS = {
        jardin: { madera: ["#d9a066", "#9a6130"], vena: "rgba(90,50,20,0.22)", panel: "#fff6dc", panelBorde: "#b98147", luz: "#fff3b0", acento: "#ffd43b", cielo: "#8fd3ff" },
        desvan: { madera: ["#b5764a", "#6e4024"], vena: "rgba(40,20,8,0.28)", panel: "#fff0cf", panelBorde: "#8a5632", luz: "#ffe7a8", acento: "#ffb347", cielo: "#f7e0b8" },
        playa: { madera: ["#e6d3aa", "#b59a68"], vena: "rgba(100,80,40,0.22)", panel: "#fffaf0", panelBorde: "#c7a76b", luz: "#fff8c8", acento: "#ff8a5c", cielo: "#6fd0ff" }
    };

    // ------------------------------------------------------------------ fondos

    function hacerFondo(pintar) { return function (ctx) { ctx.translate(-OX, -OY); pintar(ctx); ctx.setTransform(1, 0, 0, 1, 0, 0); viñeta(ctx, 0.28); }; }
    function viñeta(ctx, op) {
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = rad(ctx, OW / 2, OH / 2 - 80, OH * 0.32, OW * 0.6, [[0, "rgba(0,0,0,0)"], [1, "rgba(20,10,30," + op + ")"]]);
        ctx.fillRect(0, 0, OW, OH); ctx.restore();
    }

    function fondoJardin(ctx) {
        var r = semilla(11), X0 = OX, X1 = OX + OW;
        ctx.fillStyle = lin(ctx, 0, OY, 0, 470, [[0, "#6fc4ff"], [0.65, "#bfeaff"], [1, "#eefbff"]]); ctx.fillRect(X0, OY, OW, 470 - OY);
        // sol
        ctx.fillStyle = rad(ctx, 1330, 120, 20, 260, [[0, "rgba(255,246,170,0.95)"], [1, "rgba(255,246,170,0)"]]); ctx.fillRect(1000, -150, 660, 560);
        ctx.fillStyle = "#fff3a6"; ctx.beginPath(); ctx.arc(1330, 120, 58, 0, 7); ctx.fill(); ctx.fillStyle = "#ffe066"; ctx.beginPath(); ctx.arc(1330, 120, 46, 0, 7); ctx.fill();
        // colinas lejanas
        [["#b4e49c", 410, 0.0016, 38], ["#8fd47c", 440, 0.0023, 30]].forEach(function (c, k) {
            ctx.fillStyle = c[0]; ctx.beginPath(); ctx.moveTo(X0, 500);
            for (var x = X0; x <= X1; x += 20) ctx.lineTo(x, c[1] - 30 * Math.sin(x * c[2] + k * 2) - c[3] * 0.4 * Math.sin(x * 0.0061 + k));
            ctx.lineTo(X1, 500); ctx.closePath(); ctx.fill();
        });
        // árboles lejanos
        for (var t = 0; t < 9; t++) { var tx = X0 + 120 + t * 260 + r() * 80, ty = 372 + r() * 18, tr = 34 + r() * 22;
            ctx.fillStyle = "#6a4a2c"; ctx.fillRect(tx - 5, ty, 10, 46); ctx.fillStyle = r() < 0.5 ? "#5fb866" : "#4aa65a"; ctx.beginPath(); ctx.arc(tx, ty - 6, tr, 0, 7); ctx.arc(tx - tr * 0.6, ty + 10, tr * 0.7, 0, 7); ctx.arc(tx + tr * 0.6, ty + 10, tr * 0.7, 0, 7); ctx.fill(); }
        // pasto
        ctx.fillStyle = lin(ctx, 0, 440, 0, OY + OH, [[0, "#86d95c"], [0.3, "#57b54a"], [1, "#2f8a3a"]]); ctx.fillRect(X0, 440, OW, OY + OH - 440);
        for (var b = 0; b < 14; b++) { ctx.fillStyle = b % 2 ? "rgba(255,255,200,0.07)" : "rgba(0,60,0,0.06)"; var y0 = 460 + Math.pow(b, 1.45) * 22; ctx.fillRect(X0, y0, OW, 14 + b * 5); }
        // cerca de madera
        var CY = 350, CH = 130;
        ctx.fillStyle = "rgba(0,0,0,0.18)"; ctx.fillRect(X0, CY + CH - 6, OW, 12);
        for (var px = X0 + 10; px < X1; px += 74) {
            var g = lin(ctx, px, 0, px + 60, 0, [[0, "#fff4d6"], [1, "#e6cf9f"]]);
            ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(px, CY + CH); ctx.lineTo(px, CY + 14); ctx.lineTo(px + 30, CY - 8); ctx.lineTo(px + 60, CY + 14); ctx.lineTo(px + 60, CY + CH); ctx.closePath(); ctx.fill(); contorno(ctx, 3, "rgba(120,80,40,0.55)");
            ctx.fillStyle = "rgba(140,90,40,0.15)"; ctx.fillRect(px + 12, CY + 20, 3, CH - 26);
        }
        ctx.fillStyle = "#e0c590"; ctx.fillRect(X0, CY + 28, OW, 16); ctx.fillRect(X0, CY + 84, OW, 16);
        ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.fillRect(X0, CY + 28, OW, 4); ctx.fillRect(X0, CY + 84, OW, 4);
        // flores y matas
        for (var f = 0; f < 90; f++) {
            var fx = X0 + r() * OW, fy = 500 + r() * (OY + OH - 520), esc = 0.55 + (fy - 500) / 600;
            var col = ["#ff6b8b", "#ffd43b", "#ffffff", "#ff9f43", "#c77dff"][Math.floor(r() * 5)];
            ctx.strokeStyle = "#2f8a3a"; ctx.lineWidth = 2 * esc; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy + 16 * esc); ctx.stroke();
            ctx.fillStyle = col; for (var q = 0; q < 5; q++) { var a = q * 1.2566; ctx.beginPath(); ctx.arc(fx + Math.cos(a) * 5 * esc, fy + Math.sin(a) * 5 * esc, 4 * esc, 0, 7); ctx.fill(); }
            ctx.fillStyle = "#ffdf5d"; ctx.beginPath(); ctx.arc(fx, fy, 3 * esc, 0, 7); ctx.fill();
        }
        // girasoles a los lados
        [[70, 560, 1], [1530, 575, -1], [20, 780, 1.2], [1580, 800, -1.2]].forEach(function (g2) {
            var x = g2[0], y = g2[1], s = g2[2] < 0 ? -g2[2] : g2[2];
            ctx.strokeStyle = "#2f8a3a"; ctx.lineWidth = 9 * s; ctx.beginPath(); ctx.moveTo(x, y + 170 * s); ctx.quadraticCurveTo(x - 10 * s, y + 80 * s, x, y); ctx.stroke();
            ctx.fillStyle = "#4aa65a"; ctx.beginPath(); ctx.ellipse(x - 28 * s, y + 110 * s, 30 * s, 13 * s, -0.5, 0, 7); ctx.fill();
            for (var p = 0; p < 14; p++) { var a2 = p / 14 * 6.2832; ctx.fillStyle = p % 2 ? "#ffcf2e" : "#ffb703"; ctx.beginPath(); ctx.ellipse(x + Math.cos(a2) * 40 * s, y + Math.sin(a2) * 40 * s, 22 * s, 11 * s, a2, 0, 7); ctx.fill(); }
            ctx.fillStyle = "#6b3f1d"; ctx.beginPath(); ctx.arc(x, y, 27 * s, 0, 7); ctx.fill(); ctx.fillStyle = "#8a5a2b"; ctx.beginPath(); ctx.arc(x - 6 * s, y - 6 * s, 14 * s, 0, 7); ctx.fill();
        });
    }

    function fondoDesvan(ctx) {
        var r = semilla(23), X0 = OX, X1 = OX + OW;
        // pared con papel rayado
        ctx.fillStyle = lin(ctx, 0, OY, 0, 520, [[0, "#f6d9a6"], [1, "#fbe9c6"]]); ctx.fillRect(X0, OY, OW, 520 - OY);
        for (var x = X0; x < X1; x += 90) { ctx.fillStyle = (Math.round((x - X0) / 90) % 2) ? "rgba(233,150,90,0.13)" : "rgba(255,255,255,0.1)"; ctx.fillRect(x, OY, 90, 520 - OY); }
        for (var p = 0; p < 70; p++) { ctx.fillStyle = "rgba(220,120,70,0.17)"; var bx = X0 + r() * OW, by = OY + r() * 760; ctx.beginPath(); ctx.arc(bx, by, 5, 0, 7); ctx.fill(); }
        // media pared de madera
        ctx.fillStyle = lin(ctx, 0, 400, 0, 530, [[0, "#b06f3f"], [1, "#8a5230"]]); ctx.fillRect(X0, 400, OW, 130);
        for (var q = X0; q < X1; q += 80) { ctx.fillStyle = "rgba(0,0,0,0.16)"; ctx.fillRect(q, 400, 3, 130); ctx.fillStyle = "rgba(255,220,170,0.12)"; ctx.fillRect(q + 3, 400, 2, 130); }
        ctx.fillStyle = "#6e4024"; ctx.fillRect(X0, 392, OW, 14); ctx.fillStyle = "rgba(255,230,190,0.3)"; ctx.fillRect(X0, 392, OW, 3);
        // ventana arqueada con rayos de sol
        var wx = 170, wy = 110;
        ctx.fillStyle = "#5a331a"; ctx.beginPath(); ctx.moveTo(wx, 380); ctx.lineTo(wx, wy + 100); ctx.arc(wx + 110, wy + 100, 110, Math.PI, 0); ctx.lineTo(wx + 220, 380); ctx.closePath(); ctx.fill();
        ctx.fillStyle = lin(ctx, 0, wy, 0, 380, [[0, "#6fc4ff"], [1, "#d8f3ff"]]); ctx.beginPath(); ctx.moveTo(wx + 14, 366); ctx.lineTo(wx + 14, wy + 100); ctx.arc(wx + 110, wy + 100, 96, Math.PI, 0); ctx.lineTo(wx + 206, 366); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.beginPath(); ctx.ellipse(wx + 80, wy + 150, 48, 16, 0, 0, 7); ctx.ellipse(wx + 120, wy + 138, 36, 14, 0, 0, 7); ctx.fill();
        ctx.fillStyle = "#5a331a"; ctx.fillRect(wx + 104, wy + 4, 12, 372 - wy); ctx.fillRect(wx + 14, wy + 160, 192, 10);
        ctx.fillStyle = lin(ctx, wx + 110, wy + 120, wx + 520, 800, [[0, "rgba(255,240,170,0.32)"], [1, "rgba(255,240,170,0)"]]);
        ctx.beginPath(); ctx.moveTo(wx + 20, wy + 160); ctx.lineTo(wx + 210, wy + 160); ctx.lineTo(wx + 780, 900); ctx.lineTo(wx + 300, 900); ctx.closePath(); ctx.fill();
        // cuadro y reloj
        ctx.fillStyle = "#6e4024"; rr(ctx, 1230, 120, 170, 130, 8); ctx.fill(); ctx.fillStyle = "#cfe9ff"; rr(ctx, 1244, 134, 142, 102, 4); ctx.fill();
        ctx.fillStyle = "#7ed08a"; ctx.beginPath(); ctx.ellipse(1315, 236, 76, 36, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = "#ffd43b"; ctx.beginPath(); ctx.arc(1356, 168, 15, 0, 7); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(1470, 160, 40, 0, 7); ctx.fill(); ctx.strokeStyle = "#6e4024"; ctx.lineWidth = 8; ctx.stroke();
        ctx.strokeStyle = "#3a2312"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(1470, 160); ctx.lineTo(1470, 136); ctx.moveTo(1470, 160); ctx.lineTo(1488, 168); ctx.stroke();
        // banderines
        var cols = ["#ff6b6b", "#ffd43b", "#51cf66", "#4dabf7", "#cc5de8", "#ff922b"];
        ctx.strokeStyle = "#8a5632"; ctx.lineWidth = 3; ctx.beginPath(); for (var bx2 = X0; bx2 <= X1; bx2 += 40) { var yy = 34 + 70 * Math.pow(Math.sin(((bx2 - X0) % 800) / 800 * Math.PI), 1); if (bx2 === X0) ctx.moveTo(bx2, yy); else ctx.lineTo(bx2, yy); } ctx.stroke();
        for (var b2 = X0 + 20, k = 0; b2 < X1 - 20; b2 += 40, k++) { var y2 = 34 + 70 * Math.sin(((b2 - X0) % 800) / 800 * Math.PI); ctx.fillStyle = cols[k % cols.length]; ctx.beginPath(); ctx.moveTo(b2 - 14, y2); ctx.lineTo(b2 + 14, y2); ctx.lineTo(b2, y2 + 38); ctx.closePath(); ctx.fill(); contorno(ctx, 2, "rgba(60,30,30,0.4)"); }
        // piso de tablones
        ctx.fillStyle = lin(ctx, 0, 520, 0, OY + OH, [[0, "#d29a62"], [1, "#8d5a33"]]); ctx.fillRect(X0, 520, OW, OY + OH - 520);
        ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.fillRect(X0, 520, OW, 7);
        for (var i = 1; i < 12; i++) { var yp = 520 + Math.pow(i, 1.5) * 8; ctx.fillStyle = "rgba(60,30,10,0.3)"; ctx.fillRect(X0, yp, OW, 2 + i * 0.25); }
        for (var j = -16; j < 18; j++) { ctx.strokeStyle = "rgba(60,30,10,0.22)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(800 + j * 70, 520); ctx.lineTo(800 + j * 200, OY + OH); ctx.stroke(); }
        // alfombra redonda de rayas
        [[700, 112, "#e5645a"], [610, 96, "#f6c453"], [520, 80, "#3ba3a8"], [430, 64, "#fff0d0"], [340, 48, "#e5645a"]].forEach(function (c) { ctx.fillStyle = c[2]; ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.ellipse(800, 760, c[0], c[1], 0, 0, 7); ctx.fill(); });
        ctx.globalAlpha = 1;
        // juguetes del suelo: bloques con letras
        [[110, 640, "#ff6b6b", "A"], [200, 676, "#4dabf7", "B"], [1480, 650, "#51cf66", "C"], [1390, 690, "#ffd43b", "D"]].forEach(function (b3) {
            ctx.fillStyle = b3[2]; rr(ctx, b3[0], b3[1], 62, 62, 8); ctx.fill(); contorno(ctx, 3, "rgba(60,30,30,0.5)");
            ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.font = "800 40px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(b3[3], b3[0] + 31, b3[1] + 34);
        });
    }

    function fondoPlaya(ctx) {
        var r = semilla(31), X0 = OX, X1 = OX + OW;
        ctx.fillStyle = lin(ctx, 0, OY, 0, 330, [[0, "#4cc3ff"], [0.7, "#a8e6ff"], [1, "#e8fbff"]]); ctx.fillRect(X0, OY, OW, 330 - OY);
        ctx.fillStyle = rad(ctx, 260, 110, 20, 300, [[0, "rgba(255,250,200,0.95)"], [1, "rgba(255,250,200,0)"]]); ctx.fillRect(-100, -250, 720, 700);
        ctx.fillStyle = "#fff6b3"; ctx.beginPath(); ctx.arc(260, 110, 60, 0, 7); ctx.fill(); ctx.fillStyle = "#ffe066"; ctx.beginPath(); ctx.arc(260, 110, 48, 0, 7); ctx.fill();
        // mar
        ctx.fillStyle = lin(ctx, 0, 300, 0, 470, [[0, "#1ea7d6"], [0.6, "#3fd0e0"], [1, "#9cf0ea"]]); ctx.fillRect(X0, 300, OW, 170);
        ctx.fillStyle = "rgba(255,255,255,0.28)"; ctx.fillRect(X0, 300, OW, 3);
        for (var w = 0; w < 38; w++) { var wx = X0 + r() * OW, wy = 318 + r() * 130; ctx.strokeStyle = "rgba(255,255,255," + (0.25 + r() * 0.3) + ")"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(wx, wy); ctx.quadraticCurveTo(wx + 22, wy - 8, wx + 44, wy); ctx.stroke(); }
        // velero lejano
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(1010, 296); ctx.lineTo(1010, 250); ctx.lineTo(1044, 296); ctx.closePath(); ctx.fill(); ctx.fillStyle = "#ff6b6b"; ctx.beginPath(); ctx.moveTo(1004, 296); ctx.lineTo(1004, 262); ctx.lineTo(980, 296); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#6e4024"; ctx.beginPath(); ctx.moveTo(972, 298); ctx.lineTo(1052, 298); ctx.lineTo(1038, 312); ctx.lineTo(988, 312); ctx.closePath(); ctx.fill();
        // arena
        ctx.fillStyle = lin(ctx, 0, 440, 0, OY + OH, [[0, "#fbe7ac"], [0.4, "#f3d38a"], [1, "#e0b869"]]); ctx.fillRect(X0, 456, OW, OY + OH - 456);
        ctx.fillStyle = "#e9f9f7"; ctx.beginPath(); ctx.moveTo(X0, 470); for (var x = X0; x <= X1; x += 20) ctx.lineTo(x, 462 + 9 * Math.sin(x * 0.012)); ctx.lineTo(X1, 490); ctx.lineTo(X0, 490); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "rgba(160,120,60,0.18)"; ctx.beginPath(); ctx.moveTo(X0, 488); for (var x2 = X0; x2 <= X1; x2 += 20) ctx.lineTo(x2, 482 + 8 * Math.sin(x2 * 0.012 + 1)); ctx.lineTo(X1, 520); ctx.lineTo(X0, 520); ctx.closePath(); ctx.fill();
        for (var s = 0; s < 120; s++) { ctx.fillStyle = "rgba(150,110,50," + (0.08 + r() * 0.1) + ")"; ctx.beginPath(); ctx.ellipse(X0 + r() * OW, 540 + r() * 760, 10 + r() * 24, 2 + r() * 3, 0, 0, 7); ctx.fill(); }
        // palmera a la derecha y rocas
        ctx.strokeStyle = "#8a5a2b"; ctx.lineWidth = 34; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(1490, 700); ctx.quadraticCurveTo(1450, 460, 1530, 250); ctx.stroke();
        ctx.strokeStyle = "rgba(60,30,10,0.25)"; ctx.lineWidth = 3; for (var rg = 0; rg < 8; rg++) { ctx.beginPath(); ctx.moveTo(1475 + rg * 0.5, 690 - rg * 52); ctx.lineTo(1503, 690 - rg * 52 + 14); ctx.stroke(); }
        for (var h = 0; h < 7; h++) { var a = -2.6 + h * 0.62; ctx.fillStyle = h % 2 ? "#2f9e44" : "#40c057"; ctx.beginPath(); ctx.moveTo(1530, 250); ctx.quadraticCurveTo(1530 + Math.cos(a) * 110, 250 + Math.sin(a) * 90 - 40, 1530 + Math.cos(a) * 190, 250 + Math.sin(a) * 160 + 40); ctx.quadraticCurveTo(1530 + Math.cos(a) * 110, 250 + Math.sin(a) * 90 + 10, 1530, 250); ctx.fill(); }
        ctx.fillStyle = "#7a5230"; ctx.beginPath(); ctx.arc(1520, 268, 14, 0, 7); ctx.arc(1546, 276, 13, 0, 7); ctx.fill();
        [[70, 520, 70], [150, 546, 46], [1400, 560, 52]].forEach(function (rc) { ctx.fillStyle = "#8d96a6"; ctx.beginPath(); ctx.ellipse(rc[0], rc[1], rc[2], rc[2] * 0.62, 0, 0, 7); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,0.22)"; ctx.beginPath(); ctx.ellipse(rc[0] - rc[2] * 0.25, rc[1] - rc[2] * 0.25, rc[2] * 0.4, rc[2] * 0.22, -0.4, 0, 7); ctx.fill(); });
        // estrellas de mar y conchitas
        [[330, 840, "#ff8a5c"], [1240, 860, "#ff6b8b"]].forEach(function (e) { ctx.fillStyle = e[2]; estrella5(ctx, e[0], e[1], 30, 13); ctx.fill(); contorno(ctx, 2, "rgba(100,40,20,0.4)"); });
    }

    // ------------------------------------------------------------------ escondites (cuerpo «_a» y tapa «_f»; 260 × 260, base en y = 246)

    var BASE = 246;
    function madera(ctx, x, y, w, h, c0, c1, tablas, vert) {
        ctx.fillStyle = lin(ctx, x, y, vert ? x + w : x, vert ? y : y + h, [[0, c0], [1, c1]]); ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = "rgba(60,30,10,0.34)"; ctx.lineWidth = 2;
        for (var i = 1; i < tablas; i++) { ctx.beginPath(); if (vert) { ctx.moveTo(x + w * i / tablas, y); ctx.lineTo(x + w * i / tablas, y + h); } else { ctx.moveTo(x, y + h * i / tablas); ctx.lineTo(x + w, y + h * i / tablas); } ctx.stroke(); }
    }

    var DIB = {
        // ---- jardín
        arbusto_a: function (c) { sombraSuelo(c, 130, BASE, 104, 14); c.fillStyle = rad(c, 130, 170, 10, 90, [[0, "#0e2e14"], [1, "#1f4a26"]]); c.beginPath(); c.ellipse(130, 168, 92, 70, 0, 0, 7); c.fill(); },
        arbusto_f: function (c) {
            var r = semilla(5), hojas = [];
            for (var i = 0; i < 46; i++) { var a = r() * 6.28, d = Math.sqrt(r()); hojas.push({ x: 130 + Math.cos(a) * 92 * d, y: 170 + Math.sin(a) * 70 * d + 12, r: 26 + r() * 20 }); }
            hojas.sort(function (p, q) { return p.y - q.y; });
            hojas.forEach(function (h) {
                c.fillStyle = lin(c, h.x - h.r, h.y - h.r, h.x + h.r, h.y + h.r, [[0, "#6fd35a"], [0.5, "#3fae48"], [1, "#237a33"]]); c.beginPath(); c.arc(h.x, h.y, h.r, 0, 7); c.fill();
                c.strokeStyle = "rgba(15,60,25,0.5)"; c.lineWidth = 2.5; c.stroke();
                c.fillStyle = "rgba(220,255,170,0.3)"; c.beginPath(); c.arc(h.x - h.r * 0.3, h.y - h.r * 0.35, h.r * 0.4, 0, 7); c.fill();
            });
            [[78, 140], [172, 118], [136, 190], [100, 205], [188, 176]].forEach(function (b, i) {
                c.fillStyle = i % 2 ? "#ff5d73" : "#ffd43b"; for (var q = 0; q < 5; q++) { var a2 = q * 1.2566; c.beginPath(); c.arc(b[0] + Math.cos(a2) * 6, b[1] + Math.sin(a2) * 6, 5, 0, 7); c.fill(); }
                c.fillStyle = "#fff4b0"; c.beginPath(); c.arc(b[0], b[1], 3.5, 0, 7); c.fill();
            });
        },
        maceta_a: function (c) { sombraSuelo(c, 130, BASE, 100, 13); c.fillStyle = rad(c, 130, 236, 5, 90, [[0, "#2a170c"], [1, "#4a2c18"]]); c.beginPath(); c.ellipse(130, 232, 86, 17, 0, 0, 7); c.fill(); },
        maceta_f: function (c) {
            c.fillStyle = lin(c, 40, 0, 220, 0, [[0, "#f08a5a"], [0.35, "#d9693a"], [1, "#a8472a"]]);
            c.beginPath(); c.moveTo(70, 72); c.lineTo(190, 72); c.lineTo(212, 196); c.lineTo(48, 196); c.closePath(); c.fill(); contorno(c, 4);
            c.fillStyle = lin(c, 28, 0, 232, 0, [[0, "#f59a68"], [0.4, "#e0703f"], [1, "#a8472a"]]); rr(c, 28, 190, 204, 54, 12); c.fill(); contorno(c, 4);
            c.fillStyle = "rgba(255,230,200,0.35)"; c.fillRect(46, 78, 10, 112); c.fillRect(44, 200, 9, 38);
            c.fillStyle = "#4a2414"; c.beginPath(); c.ellipse(130, 74, 30, 9, 0, 0, 7); c.fill();
            c.fillStyle = "#6fd35a"; c.beginPath(); c.ellipse(130, 60, 10, 20, 0, 0, 7); c.fill(); c.fillStyle = "#3fae48"; c.beginPath(); c.ellipse(150, 64, 9, 17, 0.6, 0, 7); c.fill();
        },
        caseta_a: function (c) {
            sombraSuelo(c, 130, BASE, 112, 14);
            madera(c, 40, 118, 180, 128, "#c99458", "#9a6a36", 6, true); c.strokeStyle = "rgba(45,28,36,0.62)"; c.lineWidth = 4; c.strokeRect(40, 118, 180, 128);
            c.fillStyle = "#2a1608"; c.beginPath(); c.moveTo(86, BASE); c.lineTo(86, 150); c.arc(130, 150, 44, Math.PI, 0); c.lineTo(174, BASE); c.closePath(); c.fill();
            c.fillStyle = lin(c, 0, 120, 0, BASE, [[0, "#3b2412"], [1, "#150b04"]]); c.beginPath(); c.moveTo(90, BASE); c.lineTo(90, 150); c.arc(130, 150, 40, Math.PI, 0); c.lineTo(170, BASE); c.closePath(); c.fill();
            c.fillStyle = "#d8453b"; c.beginPath(); c.moveTo(18, 124); c.lineTo(130, 28); c.lineTo(242, 124); c.closePath(); c.fill(); contorno(c, 4);
            c.fillStyle = "rgba(0,0,0,0.12)"; for (var i = 0; i < 5; i++) { c.beginPath(); c.moveTo(34 + i * 4, 112 - i * 18); c.lineTo(226 - i * 4, 112 - i * 18); c.lineTo(226 - i * 4, 106 - i * 18); c.lineTo(34 + i * 4, 106 - i * 18); c.fill(); }
            c.fillStyle = "#ffd43b"; c.beginPath(); c.arc(130, 78, 14, 0, 7); c.fill(); contorno(c, 3);
        },
        caseta_f: function (c) {
            c.fillStyle = lin(c, 86, 0, 174, 0, [[0, "#d8a266"], [1, "#a8723c"]]); c.beginPath(); c.moveTo(88, BASE); c.lineTo(88, 150); c.arc(130, 150, 42, Math.PI, 0); c.lineTo(172, BASE); c.closePath(); c.fill(); contorno(c, 4);
            c.strokeStyle = "rgba(60,30,10,0.35)"; c.lineWidth = 2; [110, 130, 150].forEach(function (x) { c.beginPath(); c.moveTo(x, 112); c.lineTo(x, BASE - 4); c.stroke(); });
            c.fillStyle = "#ffd43b"; c.beginPath(); c.arc(158, 198, 7, 0, 7); c.fill(); contorno(c, 2);
        },
        canasta_a: function (c) {
            sombraSuelo(c, 130, BASE, 100, 13);
            c.fillStyle = lin(c, 40, 0, 220, 0, [[0, "#d9a95a"], [1, "#9c6e30"]]); c.beginPath(); c.moveTo(48, 128); c.lineTo(212, 128); c.lineTo(194, BASE); c.lineTo(66, BASE); c.closePath(); c.fill(); contorno(c, 4);
            c.strokeStyle = "rgba(70,40,10,0.3)"; c.lineWidth = 2; for (var i = 0; i < 9; i++) { c.beginPath(); c.moveTo(56 + i * 18, 132); c.lineTo(72 + i * 15, BASE - 2); c.stroke(); } for (var j = 0; j < 6; j++) { c.beginPath(); c.moveTo(52 + j * 3, 146 + j * 18); c.lineTo(208 - j * 3, 146 + j * 18); c.stroke(); }
            c.fillStyle = "#2a1608"; c.beginPath(); c.ellipse(130, 128, 82, 16, 0, 0, 7); c.fill(); c.fillStyle = "#c98a3c"; c.beginPath(); c.ellipse(130, 124, 84, 15, 0, Math.PI, 0); c.fill(); contorno(c, 3);
        },
        canasta_f: function (c) {
            c.fillStyle = lin(c, 40, 60, 220, 120, [[0, "#e5b968"], [1, "#a97a38"]]); c.beginPath(); c.moveTo(46, 128); c.quadraticCurveTo(130, 30, 214, 128); c.quadraticCurveTo(130, 148, 46, 128); c.closePath(); c.fill(); contorno(c, 4);
            c.strokeStyle = "rgba(70,40,10,0.3)"; c.lineWidth = 2; for (var i = 0; i < 6; i++) { c.beginPath(); c.moveTo(70 + i * 24, 124); c.quadraticCurveTo(130, 60 + i * 2, 70 + i * 24, 124); c.stroke(); }
            c.strokeStyle = "#8a5a2b"; c.lineWidth = 9; c.beginPath(); c.moveTo(100, 66); c.quadraticCurveTo(130, 18, 160, 66); c.stroke(); c.strokeStyle = "#d9a95a"; c.lineWidth = 5; c.stroke();
            c.fillStyle = "#e5483b"; c.fillRect(76, 112, 108, 12); c.fillStyle = "#fff"; for (var k = 0; k < 6; k++) c.fillRect(82 + k * 18, 112, 9, 12);
        },
        // ---- desván
        baul_a: function (c) {
            sombraSuelo(c, 130, BASE, 108, 14);
            madera(c, 34, 120, 192, 126, "#b8763e", "#7a4724", 5, false); c.strokeStyle = "rgba(45,28,36,0.65)"; c.lineWidth = 4; c.strokeRect(34, 120, 192, 126);
            c.fillStyle = "#e2b53f"; [50, 196].forEach(function (x) { c.fillRect(x, 120, 16, 126); }); c.fillStyle = "#c99a2a"; c.fillRect(34, 232, 192, 14);
            c.fillStyle = rad(c, 130, 122, 5, 95, [[0, "#1a0d05"], [1, "#3a2010"]]); c.beginPath(); c.ellipse(130, 122, 96, 17, 0, 0, 7); c.fill();
        },
        baul_f: function (c) {
            c.fillStyle = lin(c, 30, 40, 30, 130, [[0, "#c9854a"], [1, "#8a5430"]]); c.beginPath(); c.moveTo(34, 124); c.quadraticCurveTo(34, 38, 130, 38); c.quadraticCurveTo(226, 38, 226, 124); c.closePath(); c.fill(); contorno(c, 4);
            c.fillStyle = "#e2b53f"; [50, 196].forEach(function (x) { c.beginPath(); c.moveTo(x, 124); c.quadraticCurveTo(x, 50, x + 8, 40); c.lineTo(x + 16, 42); c.quadraticCurveTo(x + 16, 90, x + 16, 124); c.closePath(); c.fill(); });
            c.fillStyle = "#f3d46a"; rr(c, 114, 104, 32, 36, 6); c.fill(); contorno(c, 3); c.fillStyle = "#3a2010"; c.beginPath(); c.arc(130, 120, 5, 0, 7); c.fill(); c.fillRect(128, 122, 4, 12);
            c.fillStyle = "rgba(255,230,190,0.3)"; c.beginPath(); c.ellipse(86, 70, 30, 8, -0.3, 0, 7); c.fill();
        },
        caja_a: function (c) { sombraSuelo(c, 130, BASE, 100, 13); c.fillStyle = "rgba(40,20,8,0.5)"; c.beginPath(); c.ellipse(130, 236, 88, 15, 0, 0, 7); c.fill(); },
        caja_f: function (c) {
            c.fillStyle = lin(c, 40, 0, 220, 0, [[0, "#d8a46a"], [1, "#b07a42"]]); rr(c, 40, 76, 180, 168, 6); c.fill(); contorno(c, 4);
            c.fillStyle = "#e9bd82"; c.beginPath(); c.moveTo(40, 80); c.lineTo(70, 52); c.lineTo(250, 52); c.lineTo(220, 80); c.closePath(); c.fill(); contorno(c, 3);
            c.fillStyle = "rgba(255,240,190,0.85)"; c.fillRect(118, 52, 26, 192); c.fillStyle = "rgba(150,110,60,0.35)"; c.fillRect(118, 52, 4, 192);
            c.fillStyle = "#fff"; rr(c, 58, 150, 52, 40, 4); c.fill(); contorno(c, 2); c.fillStyle = "#e5483b"; estrella5(c, 84, 171, 15, 6.5); c.fill();
            c.fillStyle = "rgba(255,255,255,0.28)"; c.fillRect(48, 92, 8, 140);
        },
        biombo_a: function (c) { sombraSuelo(c, 130, BASE, 112, 14); },
        biombo_f: function (c) {
            var cols = ["#7a5ac9", "#9b7be0", "#7a5ac9"];
            for (var i = 0; i < 3; i++) {
                var x = 30 + i * 67, y0 = 36 + (i === 1 ? 0 : 10);
                c.fillStyle = lin(c, x, 0, x + 70, 0, [[0, cols[i]], [1, mezcla(cols[i].length === 7 ? cols[i] : "#7a5ac9", "#1b1030", 0.25)]]); c.fillRect(x, y0, 70, BASE - y0); contorno(c, 4);
                c.fillStyle = "#5a331a"; c.fillRect(x, y0, 70, 10); c.fillRect(x, BASE - 10, 70, 10);
                c.fillStyle = "#ffe066"; estrella5(c, x + 35, y0 + 62, 16, 7); c.fill(); c.beginPath(); c.arc(x + 35, y0 + 128, 20, 0, 7); c.fill(); c.fillStyle = cols[i]; c.beginPath(); c.arc(x + 43, y0 + 122, 18, 0, 7); c.fill();
            }
            c.fillStyle = "rgba(255,255,255,0.14)"; c.fillRect(30, 46, 5, 190);
        },
        sombrero_a: function (c) { sombraSuelo(c, 130, BASE, 106, 14); c.fillStyle = "rgba(20,8,30,0.55)"; c.beginPath(); c.ellipse(130, 228, 94, 19, 0, 0, 7); c.fill(); },
        sombrero_f: function (c) {
            c.fillStyle = lin(c, 80, 0, 180, 0, [[0, "#8a5ee0"], [1, "#4a2c96"]]); c.beginPath(); c.moveTo(130, 6); c.quadraticCurveTo(150, 90, 184, 206); c.lineTo(76, 206); c.quadraticCurveTo(110, 90, 130, 6); c.fill(); contorno(c, 4);
            c.fillStyle = "#ffd43b"; c.fillRect(80, 172, 100, 20); c.fillStyle = "#e5a817"; rr(c, 118, 168, 24, 28, 3); c.fill(); contorno(c, 2); c.fillStyle = "#5a331a"; c.fillRect(124, 174, 12, 16);
            c.fillStyle = lin(c, 0, 196, 0, 240, [[0, "#9a6ee8"], [1, "#4a2c96"]]); c.beginPath(); c.ellipse(130, 212, 116, 28, 0, 0, 7); c.fill(); contorno(c, 4);
            c.fillStyle = "#ffe066"; [[118, 100, 9], [144, 138, 7], [120, 150, 6]].forEach(function (s) { estrella5(c, s[0], s[1], s[2], s[2] * 0.45); c.fill(); });
        },
        // ---- playa
        cubo_a: function (c) { sombraSuelo(c, 130, BASE, 98, 13, 0.25); c.fillStyle = "rgba(150,110,50,0.55)"; c.beginPath(); c.ellipse(130, 232, 84, 15, 0, 0, 7); c.fill(); },
        cubo_f: function (c) {
            c.strokeStyle = "#c9a227"; c.lineWidth = 9; c.beginPath(); c.moveTo(70, 84); c.bezierCurveTo(70, 8, 190, 8, 190, 84); c.stroke(); contorno(c, 2);
            c.fillStyle = lin(c, 40, 0, 220, 0, [[0, "#ff7a6a"], [0.4, "#e8453c"], [1, "#b02a2a"]]); c.beginPath(); c.moveTo(82, 74); c.lineTo(178, 74); c.lineTo(214, 236); c.lineTo(46, 236); c.closePath(); c.fill(); contorno(c, 4);
            c.fillStyle = "#ffd43b"; c.beginPath(); c.moveTo(70, 120); c.lineTo(190, 120); c.lineTo(196, 158); c.lineTo(64, 158); c.closePath(); c.fill();
            c.fillStyle = "#ff7a6a"; rr(c, 76, 66, 108, 16, 6); c.fill(); contorno(c, 3); c.fillStyle = "rgba(255,255,255,0.35)"; c.beginPath(); c.moveTo(94, 88); c.lineTo(104, 88); c.lineTo(86, 228); c.lineTo(66, 228); c.fill();
        },
        concha_a: function (c) {
            sombraSuelo(c, 130, BASE, 108, 14, 0.25);
            c.fillStyle = lin(c, 0, 120, 0, BASE, [[0, "#ffd9e6"], [1, "#f09ab8"]]); c.beginPath(); c.moveTo(24, 150); c.quadraticCurveTo(130, 118, 236, 150); c.quadraticCurveTo(200, BASE, 130, BASE); c.quadraticCurveTo(60, BASE, 24, 150); c.fill(); contorno(c, 4);
            c.strokeStyle = "rgba(190,80,120,0.35)"; c.lineWidth = 3; for (var i = 0; i < 7; i++) { c.beginPath(); c.moveTo(130, BASE - 6); c.lineTo(40 + i * 30, 160); c.stroke(); }
            c.fillStyle = rad(c, 130, 144, 4, 90, [[0, "#fff3f8"], [1, "#e7a2bd"]]); c.beginPath(); c.ellipse(130, 148, 96, 22, 0, 0, 7); c.fill(); contorno(c, 3);
        },
        concha_f: function (c) {
            c.fillStyle = lin(c, 0, 40, 0, 150, [[0, "#ffe6ef"], [1, "#f2a6c0"]]); c.beginPath(); c.moveTo(24, 150); c.quadraticCurveTo(24, 40, 130, 34); c.quadraticCurveTo(236, 40, 236, 150); c.quadraticCurveTo(130, 126, 24, 150); c.fill(); contorno(c, 4);
            c.strokeStyle = "rgba(190,80,120,0.38)"; c.lineWidth = 3.5; for (var i = 0; i < 7; i++) { c.beginPath(); c.moveTo(130, 140); c.quadraticCurveTo(40 + i * 30, 90, 36 + i * 31, 50 + Math.abs(i - 3) * 10); c.stroke(); }
            c.fillStyle = "rgba(255,255,255,0.45)"; c.beginPath(); c.ellipse(86, 78, 24, 10, -0.5, 0, 7); c.fill();
        },
        toalla_a: function (c) { sombraSuelo(c, 130, BASE, 104, 13, 0.25); c.fillStyle = "rgba(170,120,50,0.5)"; c.beginPath(); c.ellipse(130, 234, 90, 14, 0, 0, 7); c.fill(); },
        toalla_f: function (c) {
            c.save(); c.beginPath(); c.moveTo(24, BASE); c.quadraticCurveTo(24, 70, 130, 64); c.quadraticCurveTo(236, 70, 236, BASE); c.closePath(); c.clip();
            for (var i = 0; i < 9; i++) { c.fillStyle = i % 2 ? "#ffffff" : "#ff6b8b"; c.fillRect(0, 60 + i * 24, 260, 24); }
            c.fillStyle = rad(c, 90, 110, 5, 150, [[0, "rgba(255,255,255,0.35)"], [1, "rgba(0,0,0,0.18)"]]); c.fillRect(0, 0, 260, 260);
            c.restore();
            c.beginPath(); c.moveTo(24, BASE); c.quadraticCurveTo(24, 70, 130, 64); c.quadraticCurveTo(236, 70, 236, BASE); contorno(c, 4);
            c.strokeStyle = "#ffd9e0"; c.lineWidth = 5; for (var f = 0; f < 17; f++) { c.beginPath(); c.moveTo(28 + f * 12.5, BASE); c.lineTo(28 + f * 12.5, BASE + 6); c.stroke(); }
        },
        barca_a: function (c) { sombraSuelo(c, 130, BASE, 112, 14, 0.25); c.fillStyle = "rgba(150,110,50,0.5)"; c.beginPath(); c.ellipse(130, 234, 96, 14, 0, 0, 7); c.fill(); },
        barca_f: function (c) {
            c.fillStyle = lin(c, 0, 60, 0, 240, [[0, "#d9a066"], [1, "#9a6130"]]); c.beginPath(); c.moveTo(14, 232); c.quadraticCurveTo(24, 80, 130, 74); c.quadraticCurveTo(236, 80, 246, 232); c.closePath(); c.fill(); contorno(c, 4);
            c.strokeStyle = "rgba(60,30,10,0.35)"; c.lineWidth = 2.5; for (var i = 1; i < 5; i++) { c.beginPath(); c.moveTo(14 + i * 3, 232 - i * 30); c.quadraticCurveTo(130, 70 + i * 8 + 2, 246 - i * 3, 232 - i * 30); c.stroke(); }
            c.fillStyle = "#3a8ee0"; c.beginPath(); c.moveTo(12, 214); c.lineTo(248, 214); c.lineTo(246, 236); c.lineTo(14, 236); c.closePath(); c.fill(); contorno(c, 3);
            c.fillStyle = "#6e4024"; rr(c, 118, 66, 24, 14, 5); c.fill(); contorno(c, 2); c.fillStyle = "rgba(255,255,255,0.28)"; c.beginPath(); c.ellipse(80, 130, 26, 8, -0.6, 0, 7); c.fill();
        }
    };

    /** Cómo se abre cada escondite. hx/hy = bisagra en la textura (para puerta y tapa), dx/dy = cuánto sube lo de dentro. */
    var ESCONDITES = {
        arbusto: { gesto: "partir", ancho: 190, alto: 150, sube: 150 },
        maceta: { gesto: "levantar", ancho: 190, alto: 190, sube: 130 },
        caseta: { gesto: "puerta", ancho: 180, alto: 190, sube: 120, hx: 86, hy: 190 },
        canasta: { gesto: "tapa", ancho: 170, alto: 130, sube: 120, hx: 50, hy: 128 },
        baul: { gesto: "tapa", ancho: 192, alto: 150, sube: 130, hx: 36, hy: 124 },
        caja: { gesto: "levantar", ancho: 180, alto: 190, sube: 130 },
        biombo: { gesto: "deslizar", ancho: 200, alto: 210, sube: 120 },
        sombrero: { gesto: "levantar", ancho: 180, alto: 220, sube: 130 },
        cubo: { gesto: "levantar", ancho: 170, alto: 190, sube: 130 },
        concha: { gesto: "tapa", ancho: 200, alto: 140, sube: 120, hx: 26, hy: 148 },
        toalla: { gesto: "deslizar", ancho: 200, alto: 180, sube: 120 },
        barca: { gesto: "levantar", ancho: 220, alto: 170, sube: 120 }
    };

    function textura(tipo, parte) {
        var c = mk(S, S), x = c.getContext("2d");
        DIB[tipo + "_" + parte](x);
        return c;
    }
    /** Mitad izquierda o derecha de la tapa del arbusto (queda el resto transparente). */
    function mitad(tipo, lado) {
        var base = textura(tipo, "f"), c = mk(S, S), x = c.getContext("2d");
        x.save(); x.beginPath();
        if (lado === "izq") { x.moveTo(0, 0); x.lineTo(138, 0); x.lineTo(122, 260); x.lineTo(0, 260); }
        else { x.moveTo(138, 0); x.lineTo(260, 0); x.lineTo(260, 260); x.lineTo(122, 260); }
        x.closePath(); x.clip(); x.drawImage(base, 0, 0); x.restore();
        return c;
    }

    // ------------------------------------------------------------------ piezas compartidas

    function glow() { var c = mk(128, 128), x = c.getContext("2d"); x.fillStyle = rad(x, 64, 64, 0, 64, [[0, "rgba(255,255,255,1)"], [0.35, "rgba(255,255,255,0.55)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(0, 0, 128, 128); return c; }
    function aro() { var c = mk(128, 128), x = c.getContext("2d"); x.strokeStyle = "#fff"; x.lineWidth = 8; x.beginPath(); x.arc(64, 64, 54, 0, 7); x.stroke(); x.strokeStyle = "rgba(255,255,255,0.4)"; x.lineWidth = 16; x.beginPath(); x.arc(64, 64, 54, 0, 7); x.stroke(); return c; }
    function sparkle() {
        var c = mk(64, 64), x = c.getContext("2d"); x.translate(32, 32); x.fillStyle = "#fff";
        x.beginPath(); for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4, r = i % 2 ? 6 : 30; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.fill();
        x.fillStyle = rad(x, 0, 0, 0, 14, [[0, "rgba(255,255,255,1)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(-16, -16, 32, 32); return c;
    }
    function mota() { var c = mk(16, 16), x = c.getContext("2d"); x.fillStyle = rad(x, 8, 8, 0, 8, [[0, "rgba(255,255,255,1)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(0, 0, 16, 16); return c; }
    function punto() { var c = mk(4, 4), x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, 4, 4); return c; }
    function negro() { var c = mk(4, 4), x = c.getContext("2d"); x.fillStyle = "#000"; x.fillRect(0, 0, 4, 4); return c; }
    function nube() {
        var c = mk(300, 130), x = c.getContext("2d");
        x.fillStyle = "rgba(255,255,255,0.96)"; x.beginPath(); x.arc(90, 78, 42, 0, 7); x.arc(140, 56, 56, 0, 7); x.arc(200, 74, 46, 0, 7); x.arc(244, 88, 32, 0, 7); x.arc(60, 96, 30, 0, 7); x.fill();
        x.fillStyle = "rgba(190,215,240,0.45)"; x.beginPath(); x.ellipse(150, 108, 110, 16, 0, 0, 7); x.fill(); return c;
    }
    function humo() {
        var c = mk(256, 256), x = c.getContext("2d");
        x.fillStyle = rad(x, 128, 128, 10, 124, [[0, "rgba(226,205,255,1)"], [0.55, "rgba(196,168,248,0.85)"], [1, "rgba(180,150,240,0)"]]); x.fillRect(0, 0, 256, 256); return c;
    }
    function niebla() {
        var c = mk(300, 300), x = c.getContext("2d");
        x.fillStyle = rad(x, 150, 150, 10, 148, [[0, "rgba(170,190,235,0.95)"], [0.5, "rgba(130,150,210,0.7)"], [1, "rgba(100,120,190,0)"]]); x.fillRect(0, 0, 300, 300); return c;
    }
    /** Signo de interrogación dorado dentro de un disco: marca el hueco del objeto que se escapó. */
    function signo() {
        var c = mk(160, 160), x = c.getContext("2d");
        x.fillStyle = rad(x, 80, 80, 8, 78, [[0, "rgba(255,240,150,0.55)"], [1, "rgba(255,240,150,0)"]]); x.fillRect(0, 0, 160, 160);
        x.fillStyle = lin(x, 0, 30, 0, 130, [[0, "#ffe27a"], [1, "#f2a516"]]); x.beginPath(); x.arc(80, 80, 50, 0, 7); x.fill(); contorno(x, 5, "rgba(120,60,10,0.7)");
        x.fillStyle = "#fffbe0"; x.font = "800 74px Fredoka, Arial Rounded MT Bold, Arial"; x.textAlign = "center"; x.textBaseline = "middle"; x.lineWidth = 6; x.strokeStyle = "rgba(120,60,10,0.8)"; x.strokeText("?", 80, 86); x.fillText("?", 80, 86);
        return c;
    }
    function peana() {
        var c = mk(220, 90), x = c.getContext("2d");
        x.fillStyle = "rgba(20,10,20,0.3)"; x.beginPath(); x.ellipse(110, 52, 98, 22, 0, 0, 7); x.fill();
        x.fillStyle = lin(x, 0, 30, 0, 66, [[0, "#fff6d8"], [1, "#d9b878"]]); x.beginPath(); x.ellipse(110, 44, 88, 20, 0, 0, 7); x.fill(); contorno(x, 3, "rgba(100,60,20,0.5)");
        x.fillStyle = "rgba(255,255,255,0.6)"; x.beginPath(); x.ellipse(96, 38, 50, 7, 0, 0, 7); x.fill();
        return c;
    }
    /** Marca «ya miré aquí»: un ojito azul sobre el escondite revisado. */
    function ojo() {
        var c = mk(72, 72), x = c.getContext("2d");
        x.fillStyle = "#4dabf7"; x.beginPath(); x.arc(36, 36, 30, 0, 7); x.fill(); contorno(x, 4, "rgba(20,50,100,0.7)");
        x.fillStyle = "#fff"; x.beginPath(); x.moveTo(12, 36); x.quadraticCurveTo(36, 12, 60, 36); x.quadraticCurveTo(36, 60, 12, 36); x.fill();
        x.fillStyle = "#1b4f9c"; x.beginPath(); x.arc(36, 36, 9, 0, 7); x.fill(); x.fillStyle = "#fff"; x.beginPath(); x.arc(39, 33, 3, 0, 7); x.fill();
        return c;
    }
    function estrellaDorada() { var c = mk(80, 80), x = c.getContext("2d"); x.fillStyle = lin(x, 0, 10, 0, 70, [[0, "#ffe27a"], [1, "#f2a516"]]); estrella5(x, 40, 42, 34, 15); x.fill(); contorno(x, 4, "rgba(120,60,10,0.75)"); return c; }
    function estrellaVacia() { var c = mk(80, 80), x = c.getContext("2d"); x.fillStyle = "rgba(40,30,60,0.55)"; estrella5(x, 40, 42, 34, 15); x.fill(); contorno(x, 4, "rgba(255,255,255,0.4)"); return c; }

    /** Cortina de terciopelo: panel alto con pliegues y galón dorado. Lados: izquierdo y derecho; telón: de lado a lado. */
    function pliegues(ctx, x0, y0, w, h, n) {
        for (var i = 0; i < n; i++) {
            var xi = x0 + w * i / n, wi = w / n;
            ctx.fillStyle = lin(ctx, xi, 0, xi + wi, 0, [[0, "#7a0f26"], [0.35, "#c8283f"], [0.6, "#a31a31"], [1, "#5e0a1c"]]); ctx.fillRect(xi, y0, wi + 1, h);
        }
        ctx.fillStyle = lin(ctx, 0, y0, 0, y0 + h, [[0, "rgba(0,0,0,0.35)"], [0.25, "rgba(0,0,0,0)"], [0.8, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0.3)"]]); ctx.fillRect(x0, y0, w, h);
    }
    function cortinaLado(lado) {
        var W = 1000, H = 1500, c = mk(W, H), x = c.getContext("2d");
        pliegues(x, 0, 0, W, H, 9);
        x.fillStyle = "#e2b53f"; x.fillRect(lado === "izq" ? W - 22 : 0, 0, 22, H); x.fillStyle = "rgba(255,255,255,0.35)"; x.fillRect(lado === "izq" ? W - 22 : 0, 0, 5, H);
        x.fillStyle = "#e2b53f"; x.fillRect(0, H - 34, W, 34);
        for (var i = 0; i < 12; i++) { x.fillStyle = "#f3d46a"; x.beginPath(); x.arc(40 + i * 82, H - 17, 11, 0, 7); x.fill(); }
        return c;
    }
    function telon() {
        var W = 2000, H = 1500, c = mk(W, H), x = c.getContext("2d");
        pliegues(x, 0, 0, W, H, 22);
        x.fillStyle = "#e2b53f"; x.fillRect(0, H - 40, W, 40);
        for (var i = 0; i < 26; i++) { x.fillStyle = "#f3d46a"; x.beginPath(); x.arc(40 + i * 78, H - 20, 12, 0, 7); x.fill(); }
        x.fillStyle = "#7a0f26"; x.beginPath(); x.moveTo(0, 0); for (var k = 0; k <= 20; k++) x.quadraticCurveTo(k * 100 + 50, 90, (k + 1) * 100, 0); x.lineTo(W, 0); x.fill();
        return c;
    }
    function ola() {
        var c = mk(512, 64), x = c.getContext("2d");
        x.fillStyle = "rgba(255,255,255,0.0)"; x.fillRect(0, 0, 512, 64);
        x.strokeStyle = "rgba(255,255,255,0.8)"; x.lineWidth = 6; x.lineCap = "round"; x.beginPath(); for (var i = 0; i <= 512; i += 8) { var y = 32 + 10 * Math.sin(i / 512 * Math.PI * 4); if (i === 0) x.moveTo(i, y); else x.lineTo(i, y); } x.stroke();
        x.strokeStyle = "rgba(255,255,255,0.35)"; x.lineWidth = 12; x.stroke();
        return c;
    }
    function gaviota() {
        var c = mk(110, 60), x = c.getContext("2d");
        x.strokeStyle = "#fff"; x.lineWidth = 7; x.lineCap = "round"; x.beginPath(); x.moveTo(8, 38); x.quadraticCurveTo(30, 6, 55, 34); x.quadraticCurveTo(80, 6, 102, 38); x.stroke();
        x.strokeStyle = "rgba(90,110,140,0.7)"; x.lineWidth = 3; x.stroke(); return c;
    }
    function mariposa() {
        var c = mk(80, 70), x = c.getContext("2d");
        x.fillStyle = "#ff8fb1"; x.beginPath(); x.ellipse(24, 28, 22, 26, -0.4, 0, 7); x.ellipse(56, 28, 22, 26, 0.4, 0, 7); x.fill(); x.fillStyle = "#ffd43b"; x.beginPath(); x.ellipse(28, 50, 14, 14, 0, 0, 7); x.ellipse(52, 50, 14, 14, 0, 0, 7); x.fill();
        x.fillStyle = "#3a2030"; rr(x, 37, 14, 6, 44, 3); x.fill(); contorno(x, 2, "rgba(60,20,40,0.5)"); return c;
    }
    /** Estantería dorada del final: dos baldas con arcos y focos. */
    function galeria() {
        var W = 1300, H = 620, c = mk(W, H), x = c.getContext("2d");
        x.fillStyle = lin(x, 0, 0, 0, H, [[0, "rgba(60,30,90,0.92)"], [1, "rgba(30,14,60,0.95)"]]); rr(x, 0, 0, W, H, 34); x.fill(); contorno(x, 8, "#e2b53f");
        [0, 1].forEach(function (f) {
            var y = 190 + f * 290;
            x.fillStyle = lin(x, 0, y, 0, y + 40, [[0, "#f3d46a"], [1, "#b8861f"]]); rr(x, 40, y, W - 80, 36, 10); x.fill(); contorno(x, 4, "rgba(90,50,10,0.6)");
            x.fillStyle = "rgba(255,240,170,0.3)"; x.beginPath(); x.moveTo(120, y - 190); x.lineTo(W - 120, y - 190); x.lineTo(W - 40, y); x.lineTo(40, y); x.closePath(); x.fill();
        });
        return c;
    }

    // ------------------------------------------------------------------ catálogo de texturas

    var COMUNES = {
        glow: glow, aro: aro, sparkle: sparkle, mota: mota, punto: punto, negro: negro, nube: nube, humo: humo, niebla: niebla, signo: signo,
        peana: peana, ojo: ojo, estrellaDorada: estrellaDorada, estrellaVacia: estrellaVacia, cortina_izq: function () { return cortinaLado("izq"); },
        cortina_der: function () { return cortinaLado("der"); }, telon: telon, galeria: galeria, mariposa: mariposa
    };
    var TEMAS = {
        jardin: { fondo: fondoJardin, extra: { mariposa: mariposa } },
        desvan: { fondo: fondoDesvan, extra: {} },
        playa: { fondo: fondoPlaya, extra: { ola: ola, gaviota: gaviota } }
    };
    var ESC_TEMA = { jardin: ["arbusto", "maceta", "caseta", "canasta"], desvan: ["baul", "caja", "biombo", "sombrero"], playa: ["cubo", "concha", "toalla", "barca"] };

    function claves(tema) {
        var k = Object.keys(COMUNES).concat(["fondo"]), t = TEMAS[tema] || TEMAS.jardin;
        Object.keys(t.extra).forEach(function (n) { if (k.indexOf(n) < 0) k.push(n); });
        (ESC_TEMA[tema] || ESC_TEMA.jardin).forEach(function (e) {
            k.push("h_" + e + "_a", "h_" + e + "_f");
            if (ESCONDITES[e].gesto === "partir") k.push("h_" + e + "_fl", "h_" + e + "_fr");
        });
        return k;
    }

    function lienzo(clave, o) {
        o = o || {};
        var tema = o.tema || "jardin", t = TEMAS[tema] || TEMAS.jardin;
        if (clave === "fondo") { var c = mk(OW, OH), x = c.getContext("2d"); hacerFondo(t.fondo)(x); return c; }
        if (COMUNES[clave]) return COMUNES[clave]();
        if (t.extra[clave]) return t.extra[clave]();
        var m = /^h_(\w+)_(a|f|fl|fr)$/.exec(clave);
        if (m) { if (m[2] === "fl") return mitad(m[1], "izq"); if (m[2] === "fr") return mitad(m[1], "der"); return textura(m[1], m[2]); }
        return mk(4, 4);
    }

    global.GraficosEscondite = { OX: OX, OY: OY, OW: OW, OH: OH, S: S, BASE: BASE, claves: claves, lienzo: lienzo, ESCONDITES: ESCONDITES, PALETAS: PALETAS, ESC_TEMA: ESC_TEMA };
})(window);
