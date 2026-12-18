/**
 * GraficosCambio — arte de «¿Qué Cambió en la Escena?» (La casita del duende travieso), dibujado con canvas 2D y horneado en texturas.
 *
 * Tres escenarios (el cuarto de juegos, el jardín, la playa), doce objetos que se pueden dibujar en CUALQUIER color, el duende travieso,
 * los íconos de los seis gestos, el hueco con «?», el baúl del duende, el telón de teatro, las nubes y los brillos.
 * El lienzo del fondo es más grande que el mundo de 1600 × 900 (sobrepasa OX, OY) para verse en cualquier pantalla horizontal.
 *
 *   GraficosCambio.claves(tema)                 → claves de textura fijas del escenario
 *   GraficosCambio.lienzo(clave, { tema })      → canvas listo para textures.addCanvas
 *   GraficosCambio.objeto(id, hex)              → canvas 256 × 256 del objeto en ese color
 *   GraficosCambio.HORIZONTE                    → y del horizonte de cada escenario (donde empieza el suelo)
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


    var HORIZONTE = { cuarto: 250, jardin: 262, playa: 300 };

    // ------------------------------------------------------------------ fondos

    /** Tablones de madera en perspectiva: líneas que se separan hacia abajo y juntas escalonadas. */
    function tablones(ctx, y0, c0, c1, raya) {
        var X0 = OX, X1 = OX + OW, Y1 = OY + OH;
        ctx.fillStyle = lin(ctx, 0, y0, 0, Y1, [[0, c0], [1, c1]]); ctx.fillRect(X0, y0, OW, Y1 - y0);
        ctx.strokeStyle = raya; ctx.lineWidth = 3;
        var y = y0, paso = 22, k = 0;
        while (y < Y1) {
            ctx.beginPath(); ctx.moveTo(X0, y); ctx.lineTo(X1, y); ctx.stroke();
            var sep = 150 + (y - y0) * 0.55, off = (k % 2) * sep / 2 + (k * 37) % 90;
            for (var x = X0 - sep + off; x < X1; x += sep) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (x - 800) * 0.03, y + paso); ctx.stroke(); }
            paso *= 1.18; y += paso; k++;
        }
    }

    function fondoCuarto(ctx) {
        var X0 = OX, X1 = OX + OW, H0 = HORIZONTE.cuarto;
        ctx.fillStyle = lin(ctx, 0, OY, 0, H0, [[0, "#9fd8ff"], [1, "#d9f1ff"]]); ctx.fillRect(X0, OY, OW, H0 - OY);
        for (var x = X0; x < X1; x += 130) for (var y = OY + 30; y < H0 - 60; y += 130) {
            var off = ((Math.floor((x - X0) / 130) % 2) * 65);
            ctx.fillStyle = "rgba(255,255,255,0.5)"; ctx.beginPath(); ctx.arc(x + 40, y + off, 11, 0, 7); ctx.fill();
            if (Math.abs(Math.round(x + y)) % 3 === 0) { ctx.fillStyle = "rgba(255,213,74,0.55)"; estrella5(ctx, x + 85, y + 34 + off, 13, 6); ctx.fill(); }
        }
        ctx.fillStyle = lin(ctx, 0, 176, 0, H0, [[0, "#f2c98b"], [1, "#d9a168"]]); ctx.fillRect(X0, 176, OW, H0 - 176);
        ctx.fillStyle = "#fff2d2"; ctx.fillRect(X0, 170, OW, 12); ctx.fillStyle = "rgba(0,0,0,0.12)"; ctx.fillRect(X0, 182, OW, 6);
        for (var q = X0; q < X1; q += 90) { ctx.fillStyle = "rgba(120,70,30,0.18)"; ctx.fillRect(q, 188, 3, H0 - 188); }
        // guirnalda de banderines
        ctx.strokeStyle = "rgba(60,40,70,0.6)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X0, 6); ctx.bezierCurveTo(300, 70, 560, 70, 800, 6); ctx.bezierCurveTo(1040, 70, 1300, 70, X1, 6); ctx.stroke();
        var cols = ["#ff6b6b", "#ffd43b", "#51cf66", "#4dabf7", "#cc5de8", "#ff922b"];
        for (var b = 0; b < 26; b++) {
            var t = (b + 0.5) / 26, bx = X0 + t * OW, seg = (t * 2) % 1, by = 6 + Math.sin(seg * Math.PI) * 38;
            ctx.fillStyle = cols[b % 6]; ctx.beginPath(); ctx.moveTo(bx - 22, by); ctx.lineTo(bx + 22, by); ctx.lineTo(bx, by + 52); ctx.closePath(); ctx.fill(); contorno(ctx, 3, "rgba(45,28,36,0.45)");
        }
        // ventana con cortinas
        ctx.fillStyle = "rgba(0,0,0,0.2)"; rr(ctx, 1246, 68, 290, 188, 14); ctx.fill();
        ctx.fillStyle = "#fff6e0"; rr(ctx, 1234, 56, 290, 188, 14); ctx.fill(); contorno(ctx, 4, "rgba(100,70,50,0.6)");
        ctx.fillStyle = lin(ctx, 0, 70, 0, 232, [[0, "#6cc7ff"], [1, "#d8f4ff"]]); rr(ctx, 1250, 72, 258, 156, 8); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.85)"; ctx.beginPath(); ctx.ellipse(1320, 130, 44, 16, 0, 0, 7); ctx.ellipse(1352, 120, 30, 14, 0, 0, 7); ctx.ellipse(1440, 168, 40, 14, 0, 0, 7); ctx.fill();
        ctx.fillStyle = "#ffd54a"; ctx.beginPath(); ctx.arc(1470, 108, 20, 0, 7); ctx.fill();
        ctx.strokeStyle = "#fff6e0"; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(1379, 72); ctx.lineTo(1379, 228); ctx.moveTo(1250, 150); ctx.lineTo(1508, 150); ctx.stroke();
        [[1226, 1], [1532, -1]].forEach(function (c) {
            ctx.fillStyle = lin(ctx, c[0], 0, c[0] + c[1] * 90, 0, [[0, "#ff8fb1"], [1, "#ffc2d6"]]);
            ctx.beginPath(); ctx.moveTo(c[0], 48); ctx.lineTo(c[0] + c[1] * 96, 48); ctx.quadraticCurveTo(c[0] + c[1] * 60, 150, c[0] + c[1] * 100, 250); ctx.lineTo(c[0], 250); ctx.closePath(); ctx.fill(); contorno(ctx, 3, "rgba(120,40,70,0.45)");
        });
        // repisa con libros y un cuadro
        ctx.fillStyle = "#b9803f"; rr(ctx, 70, 120, 400, 18, 6); ctx.fill(); contorno(ctx, 3, "rgba(70,40,20,0.6)");
        var libros = [["#e5303b", 40], ["#4dabf7", 30], ["#ffd43b", 36], ["#51cf66", 28], ["#cc5de8", 34], ["#ff922b", 26]], bxx = 96;
        libros.forEach(function (b, i) {
            ctx.fillStyle = b[0]; rr(ctx, bxx, 120 - 74 - (i % 2) * 8, b[1], 74 + (i % 2) * 8, 4); ctx.fill(); contorno(ctx, 3, "rgba(45,28,36,0.55)");
            ctx.fillStyle = "rgba(255,255,255,0.45)"; ctx.fillRect(bxx + 5, 120 - 56 - (i % 2) * 8, b[1] - 10, 5); bxx += b[1] + 5;
        });
        ctx.fillStyle = "#fffdf6"; rr(ctx, 590, 34, 190, 122, 8); ctx.fill(); contorno(ctx, 5, "rgba(120,80,40,0.8)");
        ctx.fillStyle = lin(ctx, 0, 46, 0, 144, [[0, "#9fe0ff"], [1, "#ffe9b0"]]); ctx.fillRect(604, 48, 162, 94);
        ctx.fillStyle = "#ffd43b"; ctx.beginPath(); ctx.arc(720, 84, 20, 0, 7); ctx.fill(); ctx.fillStyle = "#6fcf6f"; ctx.beginPath(); ctx.moveTo(604, 142); ctx.quadraticCurveTo(660, 90, 766, 120); ctx.lineTo(766, 142); ctx.closePath(); ctx.fill();
        // zócalo y suelo de tablones
        ctx.fillStyle = "#fff2d2"; ctx.fillRect(X0, H0 - 14, OW, 14); ctx.fillStyle = "rgba(0,0,0,0.18)"; ctx.fillRect(X0, H0, OW, 10);
        tablones(ctx, H0, "#e0a468", "#b57a42", "rgba(90,50,20,0.22)");
        // alfombra redonda con anillos
        ctx.fillStyle = "rgba(0,0,0,0.18)"; ctx.beginPath(); ctx.ellipse(800, 494, 696, 226, 0, 0, 7); ctx.fill();
        [[690, 222, "#7a4aa8"], [650, 200, "#ff9fb7"], [560, 168, "#fff1c9"], [470, 138, "#8fd3f4"], [360, 104, "#ffd54a"], [240, 70, "#ff7eb8"]].forEach(function (a, k) {
            ctx.fillStyle = a[2]; ctx.beginPath(); ctx.ellipse(800, 480, a[0], a[1], 0, 0, 7); ctx.fill();
            if (k) { ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 3; ctx.setLineDash([14, 12]); ctx.beginPath(); ctx.ellipse(800, 480, a[0] - 12, a[1] - 8, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
        });
        // cubos de letras en la esquina
        [[110, 700, "#ff6b6b", "A", -0.08], [206, 716, "#4dabf7", "B", 0.06], [150, 628, "#ffd43b", "C", 0.1]].forEach(function (c) {
            ctx.save(); ctx.translate(c[0], c[1]); ctx.rotate(c[4]);
            ctx.fillStyle = "rgba(0,0,0,0.2)"; ctx.fillRect(-52, 56, 110, 12);
            ctx.fillStyle = c[2]; rr(ctx, -52, -52, 104, 104, 12); ctx.fill(); contorno(ctx, 5);
            ctx.fillStyle = "rgba(255,255,255,0.92)"; ctx.font = "800 70px Arial Rounded MT Bold, Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(c[3], 0, 5); ctx.restore();
        });
    }

    function fondoJardin(ctx) {
        var X0 = OX, X1 = OX + OW, H0 = HORIZONTE.jardin, r = semilla(33), i;
        ctx.fillStyle = lin(ctx, 0, OY, 0, H0, [[0, "#5fc4ff"], [1, "#e8f8ff"]]); ctx.fillRect(X0, OY, OW, H0 - OY);
        ctx.fillStyle = rad(ctx, 190, 96, 10, 220, [[0, "rgba(255,247,190,1)"], [0.3, "rgba(255,228,120,0.5)"], [1, "rgba(255,228,120,0)"]]); ctx.fillRect(-60, -130, 500, 450);
        ctx.fillStyle = "#ffd54a"; ctx.beginPath(); ctx.arc(190, 96, 46, 0, 7); ctx.fill(); contorno(ctx, 4, "rgba(190,120,10,0.55)");
        [["#9be39a", 205, 60, 0.004], ["#74cf7a", 232, 40, 0.0065]].forEach(function (h) {
            ctx.fillStyle = h[0]; ctx.beginPath(); ctx.moveTo(X0, H0 + 20);
            for (var x = X0; x <= X1; x += 20) ctx.lineTo(x, h[1] - Math.sin(x * h[3] + h[2]) * 28 - Math.sin(x * h[3] * 2.3) * 12);
            ctx.lineTo(X1, H0 + 20); ctx.closePath(); ctx.fill();
        });
        ctx.fillStyle = lin(ctx, 0, H0, 0, OY + OH, [[0, "#86dd5e"], [1, "#3f9d3a"]]); ctx.fillRect(X0, H0 - 6, OW, OY + OH - H0 + 6);
        var yy = H0, grosor = 24, k = 0;
        while (yy < OY + OH) { if (k % 2) { ctx.fillStyle = "rgba(255,255,255,0.09)"; ctx.fillRect(X0, yy, OW, grosor); } yy += grosor; grosor *= 1.2; k++; }
        // cerca de madera blanca
        ctx.fillStyle = "rgba(0,0,0,0.18)"; ctx.fillRect(X0, H0 - 4, OW, 14);
        for (var p = X0 + 10; p < X1; p += 52) {
            ctx.fillStyle = "#fffdf4"; ctx.beginPath(); ctx.moveTo(p, H0 + 6); ctx.lineTo(p, H0 - 66); ctx.lineTo(p + 18, H0 - 84); ctx.lineTo(p + 36, H0 - 66); ctx.lineTo(p + 36, H0 + 6); ctx.closePath(); ctx.fill(); contorno(ctx, 3, "rgba(90,70,60,0.5)");
            ctx.fillStyle = "rgba(150,170,200,0.25)"; ctx.fillRect(p + 24, H0 - 64, 10, 70);
        }
        ctx.fillStyle = "#fffdf4"; ctx.fillRect(X0, H0 - 52, OW, 11); ctx.fillRect(X0, H0 - 22, OW, 11);
        ctx.fillStyle = "rgba(150,170,200,0.3)"; ctx.fillRect(X0, H0 - 44, OW, 3); ctx.fillRect(X0, H0 - 14, OW, 3);
        // árbol a la izquierda
        ctx.fillStyle = lin(ctx, 60, 0, 170, 0, [[0, "#7a4a2a"], [1, "#a8683a"]]); ctx.beginPath(); ctx.moveTo(60, H0 + 30); ctx.quadraticCurveTo(84, 130, 74, -40); ctx.lineTo(150, -40); ctx.quadraticCurveTo(140, 130, 170, H0 + 30); ctx.closePath(); ctx.fill(); contorno(ctx, 5);
        [[110, -40, 150], [30, 10, 110], [200, 14, 112], [110, -120, 120], [-30, -50, 90], [250, -60, 86]].forEach(function (c, q) {
            ctx.fillStyle = rad(ctx, c[0] - c[2] * 0.3, c[1] - c[2] * 0.3, 8, c[2] * 1.2, [[0, "#7ede6a"], [0.6, "#3fae47"], [1, "#2c8a3c"]]);
            ctx.beginPath(); ctx.arc(c[0], c[1], c[2], 0, 7); ctx.fill(); contorno(ctx, 4, "rgba(20,70,30,0.5)");
            if (q === 0) { ctx.fillStyle = "#ff5a5a"; [[70, -70], [150, -10], [110, -110], [40, 20]].forEach(function (m) { ctx.beginPath(); ctx.arc(m[0], m[1], 12, 0, 7); ctx.fill(); contorno(ctx, 3, "rgba(90,20,20,0.5)"); }); }
        });
        [[1500, H0 - 8, 74], [1570, H0 - 24, 62], [1436, H0 - 4, 58]].forEach(function (c) { ctx.fillStyle = rad(ctx, c[0] - 20, c[1] - 24, 6, c[2] * 1.3, [[0, "#6fd069"], [1, "#2f8a3d"]]); ctx.beginPath(); ctx.arc(c[0], c[1], c[2], 0, 7); ctx.fill(); contorno(ctx, 4, "rgba(20,70,30,0.5)"); });
        var petalos = ["#ffffff", "#ffd54a", "#ff8fb1", "#c9a6ff"];
        for (i = 0; i < 70; i++) {
            var fx = X0 + r() * OW, fy = H0 + 24 + r() * 560, esc = 0.7 + (fy - H0) / 560 * 0.8;
            ctx.strokeStyle = "rgba(40,110,40,0.75)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy + 16 * esc); ctx.stroke();
            ctx.fillStyle = petalos[i % 4]; for (var a = 0; a < 5; a++) { ctx.beginPath(); ctx.arc(fx + Math.cos(a * 1.257) * 7 * esc, fy + Math.sin(a * 1.257) * 7 * esc, 5 * esc, 0, 7); ctx.fill(); }
            ctx.fillStyle = "#ffb703"; ctx.beginPath(); ctx.arc(fx, fy, 3.4 * esc, 0, 7); ctx.fill();
        }
        for (i = 0; i < 7; i++) { ctx.fillStyle = "rgba(235,225,200,0.9)"; ctx.beginPath(); ctx.ellipse(250 + i * 190 + (i % 2) * 20, 800 + (i % 3) * 16, 74, 30, 0, 0, 7); ctx.fill(); contorno(ctx, 3, "rgba(90,80,60,0.45)"); }
    }

    function fondoPlaya(ctx) {
        var X0 = OX, X1 = OX + OW, H0 = HORIZONTE.playa, i, r = semilla(55), x;
        ctx.fillStyle = lin(ctx, 0, OY, 0, 200, [[0, "#6fd0ff"], [1, "#fff0d0"]]); ctx.fillRect(X0, OY, OW, 200 - OY);
        ctx.fillStyle = rad(ctx, 1380, 96, 6, 260, [[0, "rgba(255,248,200,1)"], [0.3, "rgba(255,226,120,0.55)"], [1, "rgba(255,226,120,0)"]]); ctx.fillRect(1100, -150, 600, 500);
        ctx.fillStyle = "#ffd54a"; ctx.beginPath(); ctx.arc(1380, 96, 50, 0, 7); ctx.fill(); contorno(ctx, 4, "rgba(190,120,10,0.55)");
        ctx.fillStyle = lin(ctx, 0, 196, 0, H0 + 10, [[0, "#1fa8dc"], [0.5, "#38c3e8"], [1, "#8fe4f4"]]); ctx.fillRect(X0, 196, OW, H0 - 186);
        ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = 4; ctx.lineCap = "round";
        for (i = 0; i < 70; i++) { var wy = 214 + r() * 72, wx = X0 + r() * OW, wl = 26 + (wy - 196) * 0.7; ctx.beginPath(); ctx.moveTo(wx, wy); ctx.quadraticCurveTo(wx + wl / 2, wy - 7, wx + wl, wy); ctx.stroke(); }
        ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.moveTo(640, 212); ctx.lineTo(640, 160); ctx.lineTo(676, 206); ctx.closePath(); ctx.fill(); contorno(ctx, 2.5, "rgba(40,60,90,0.5)");
        ctx.fillStyle = "#ff6b6b"; ctx.beginPath(); ctx.moveTo(628, 212); ctx.lineTo(690, 212); ctx.lineTo(676, 222); ctx.lineTo(640, 222); ctx.closePath(); ctx.fill(); contorno(ctx, 2.5, "rgba(40,60,90,0.5)");
        ctx.fillStyle = lin(ctx, 0, H0 - 6, 0, OY + OH, [[0, "#d9b374"], [0.12, "#f3d89a"], [1, "#e9c283"]]); ctx.fillRect(X0, H0 - 6, OW, OY + OH - H0 + 6);
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 12; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(X0, H0 - 4);
        for (x = X0; x <= X1; x += 40) ctx.lineTo(x, H0 - 4 + Math.sin(x * 0.03) * 7);
        ctx.stroke(); ctx.strokeStyle = "rgba(255,255,255,0.45)"; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(X0, H0 + 12); for (x = X0; x <= X1; x += 40) ctx.lineTo(x, H0 + 12 + Math.sin(x * 0.03 + 1.4) * 8); ctx.stroke();
        for (i = 0; i < 160; i++) { ctx.fillStyle = "rgba(150,110,50," + (0.1 + r() * 0.16) + ")"; ctx.beginPath(); ctx.arc(X0 + r() * OW, H0 + 40 + r() * 800, 1.6 + r() * 2.6, 0, 7); ctx.fill(); }
        for (i = 0; i < 14; i++) {
            var cx = 120 + r() * 1360, cy = 700 + r() * 150, tipo = i % 3;
            if (tipo === 0) { ctx.fillStyle = "#fff3ea"; ctx.beginPath(); ctx.ellipse(cx, cy, 20, 15, 0, 0, Math.PI, true); ctx.closePath(); ctx.fill(); contorno(ctx, 3, "rgba(150,90,70,0.6)"); ctx.strokeStyle = "rgba(190,120,100,0.6)"; ctx.lineWidth = 2; for (var s = -2; s <= 2; s++) { ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + s * 7, cy - 14); ctx.stroke(); } }
            else if (tipo === 1) { ctx.fillStyle = "#ff8a5c"; estrella5(ctx, cx, cy, 22, 9); ctx.fill(); contorno(ctx, 3, "rgba(120,50,20,0.6)"); }
            else { ctx.fillStyle = "#c9b690"; ctx.beginPath(); ctx.ellipse(cx, cy, 24, 14, 0.2, 0, 7); ctx.fill(); contorno(ctx, 3, "rgba(80,60,30,0.5)"); }
        }
        ctx.strokeStyle = "#8a5a2e"; ctx.lineCap = "round"; ctx.lineWidth = 34; ctx.beginPath(); ctx.moveTo(98, H0 + 40); ctx.bezierCurveTo(60, 200, 150, 60, 118, -40); ctx.stroke();
        ctx.strokeStyle = "rgba(60,30,10,0.4)"; ctx.lineWidth = 3; for (i = 0; i < 9; i++) { ctx.beginPath(); ctx.moveTo(86 + i * 3, H0 - i * 30); ctx.lineTo(112 + i * 2, H0 - 12 - i * 30); ctx.stroke(); }
        for (i = 0; i < 7; i++) {
            var an = -2.9 + i * 0.52; ctx.save(); ctx.translate(118, -44); ctx.rotate(an);
            ctx.fillStyle = lin(ctx, 0, 0, 220, 0, [[0, "#3f9d47"], [1, "#7ede6a"]]); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(110, -52, 230, 8); ctx.quadraticCurveTo(110, 20, 0, 0); ctx.fill(); contorno(ctx, 4, "rgba(20,70,30,0.55)"); ctx.restore();
        }
        ctx.fillStyle = "#7a4a2a"; [[100, -34], [132, -30]].forEach(function (c) { ctx.beginPath(); ctx.arc(c[0], c[1], 15, 0, 7); ctx.fill(); contorno(ctx, 3); });
        ctx.strokeStyle = "#f4efe6"; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(1500, 140); ctx.lineTo(1470, H0 + 130); ctx.stroke();
        for (i = 0; i < 6; i++) {
            var a0 = Math.PI + i * Math.PI / 6, a1 = Math.PI + (i + 1) * Math.PI / 6;
            ctx.fillStyle = i % 2 ? "#ffffff" : "#ff5a5a"; ctx.beginPath(); ctx.moveTo(1500, 150); ctx.arc(1500, 150, 150, a0, a1); ctx.closePath(); ctx.fill(); contorno(ctx, 3, "rgba(80,30,30,0.45)");
        }
    }

    // ------------------------------------------------------------------ el duende travieso

    function duende() {
        var c = mk(256, 320), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.22)"; x.beginPath(); x.ellipse(128, 306, 78, 11, 0, 0, 7); x.fill();
        [[88, -1], [168, 1]].forEach(function (b) { x.fillStyle = "#7a4a2a"; x.beginPath(); x.moveTo(b[0] - 26, 270); x.lineTo(b[0] + 26, 270); x.quadraticCurveTo(b[0] + 48 * b[1], 298, b[0] + 40 * b[1], 290); x.quadraticCurveTo(b[0] + 44 * b[1], 312, b[0], 308); x.quadraticCurveTo(b[0] - 30, 304, b[0] - 26, 270); x.closePath(); x.fill(); contorno(x, 4); });
        x.beginPath(); x.moveTo(78, 176); x.quadraticCurveTo(128, 160, 178, 176); x.lineTo(196, 276); x.quadraticCurveTo(128, 292, 60, 276); x.closePath();
        x.fillStyle = lin(x, 60, 0, 196, 0, [[0, "#2f9a4a"], [0.5, "#51cf66"], [1, "#2f9a4a"]]); x.fill(); contorno(x, 5);
        x.fillStyle = "#5a3318"; x.fillRect(66, 222, 124, 20); x.fillStyle = "#ffd43b"; rr(x, 112, 218, 32, 28, 5); x.fill(); contorno(x, 3);
        [[64, -1], [192, 1]].forEach(function (b) { x.fillStyle = "#2f9a4a"; x.beginPath(); x.ellipse(b[0] + b[1] * 6, 214, 17, 38, b[1] * 0.35, 0, 7); x.fill(); contorno(x, 4); x.fillStyle = "#ffd2a8"; x.beginPath(); x.arc(b[0] + b[1] * 22, 248, 15, 0, 7); x.fill(); contorno(x, 4); });
        x.fillStyle = "#ffffff"; x.beginPath(); x.moveTo(78, 150); x.bezierCurveTo(70, 214, 110, 232, 128, 236); x.bezierCurveTo(146, 232, 186, 214, 178, 150); x.closePath(); x.fill(); contorno(x, 4);
        [[-1], [1]].forEach(function (s) { x.fillStyle = "#ffd2a8"; x.beginPath(); x.moveTo(128 + s[0] * 46, 122); x.lineTo(128 + s[0] * 82, 100); x.lineTo(128 + s[0] * 50, 148); x.closePath(); x.fill(); contorno(x, 4); });
        x.fillStyle = "#ffd2a8"; x.beginPath(); x.ellipse(128, 130, 50, 46, 0, 0, 7); x.fill(); contorno(x, 5);
        x.fillStyle = "rgba(255,120,140,0.45)"; x.beginPath(); x.arc(98, 148, 11, 0, 7); x.arc(158, 148, 11, 0, 7); x.fill();
        x.fillStyle = "#2b1a24"; x.beginPath(); x.ellipse(110, 126, 6, 9, 0, 0, 7); x.ellipse(146, 126, 6, 9, 0, 0, 7); x.fill();
        x.fillStyle = "#fff"; x.beginPath(); x.arc(112, 122, 2.4, 0, 7); x.arc(148, 122, 2.4, 0, 7); x.fill();
        x.fillStyle = "#ff9a8a"; x.beginPath(); x.ellipse(128, 142, 11, 9, 0, 0, 7); x.fill(); contorno(x, 3);
        x.strokeStyle = "#2b1a24"; x.lineWidth = 4; x.lineCap = "round"; x.beginPath(); x.moveTo(106, 160); x.quadraticCurveTo(128, 182, 150, 160); x.stroke();
        x.beginPath(); x.moveTo(70, 108); x.quadraticCurveTo(100, 24, 168, 14); x.quadraticCurveTo(212, 8, 214, 52); x.quadraticCurveTo(190, 36, 172, 52); x.quadraticCurveTo(150, 76, 186, 108); x.closePath();
        x.fillStyle = lin(x, 60, 0, 190, 0, [[0, "#e5303b"], [0.5, "#ff6b6b"], [1, "#c4202c"]]); x.fill(); contorno(x, 5);
        x.fillStyle = "#ffd43b"; rr(x, 66, 98, 124, 22, 10); x.fill(); contorno(x, 4);
        x.fillStyle = "#fff"; x.beginPath(); x.arc(214, 54, 14, 0, 7); x.fill(); contorno(x, 4);
        x.fillStyle = "rgba(255,255,255,0.5)"; x.beginPath(); x.ellipse(110, 58, 10, 26, 0.7, 0, 7); x.fill();
        return c;
    }
    function ojos() {
        var c = mk(220, 100), x = c.getContext("2d");
        [62, 158].forEach(function (e) {
            x.fillStyle = rad(x, e, 50, 4, 44, [[0, "rgba(255,240,120,1)"], [0.5, "rgba(255,200,40,0.55)"], [1, "rgba(255,200,40,0)"]]); x.fillRect(e - 46, 4, 92, 92);
            x.fillStyle = "#fff6b0"; x.beginPath(); x.ellipse(e, 50, 20, 26, 0, 0, 7); x.fill();
            x.fillStyle = "#2b1a24"; x.beginPath(); x.ellipse(e + 2, 52, 8, 16, 0, 0, 7); x.fill();
        });
        return c;
    }

    // ------------------------------------------------------------------ íconos de los gestos y marcas

    function insignia(color, glifo) {
        var c = mk(112, 112), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.28)"; x.beginPath(); x.arc(58, 62, 46, 0, 7); x.fill();
        x.fillStyle = lin(x, 0, 8, 0, 100, [[0, mezcla(color, "#ffffff", 0.3)], [1, color]]); x.beginPath(); x.arc(56, 56, 46, 0, 7); x.fill();
        x.lineWidth = 6; x.strokeStyle = "#ffffff"; x.stroke();
        x.strokeStyle = "#ffffff"; x.fillStyle = "#ffffff"; x.lineWidth = 8; x.lineCap = "round"; x.lineJoin = "round";
        glifo(x);
        return c;
    }
    function flecha(x, x0, y0, x1, y1, h) {
        var a = Math.atan2(y1 - y0, x1 - x0);
        x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke();
        x.beginPath(); x.moveTo(x1, y1); x.lineTo(x1 - Math.cos(a - 0.5) * h, y1 - Math.sin(a - 0.5) * h); x.lineTo(x1 - Math.cos(a + 0.5) * h, y1 - Math.sin(a + 0.5) * h); x.closePath(); x.fill();
    }
    var ICONOS = {
        icoColor: ["#ff6b6b", function (x) { x.beginPath(); x.moveTo(56, 22); x.bezierCurveTo(84, 54, 84, 78, 56, 84); x.bezierCurveTo(28, 78, 28, 54, 56, 22); x.fill(); }],
        icoTamano: ["#4dabf7", function (x) { x.lineWidth = 7; flecha(x, 52, 60, 28, 84, 14); flecha(x, 60, 52, 84, 28, 14); }],
        icoGiro: ["#51cf66", function (x) { x.lineWidth = 8; x.beginPath(); x.arc(56, 58, 24, -2.6, 1.9); x.stroke(); flecha(x, 70, 36, 80, 34, 16); }],
        icoLugar: ["#cc5de8", function (x) { x.lineWidth = 7; flecha(x, 28, 44, 84, 44, 14); flecha(x, 84, 70, 28, 70, 14); }],
        icoNuevo: ["#ff922b", function (x) { x.lineWidth = 7; x.beginPath(); x.moveTo(60, 30); x.lineTo(30, 30); x.lineTo(30, 82); x.lineTo(60, 82); x.stroke(); flecha(x, 44, 56, 86, 56, 16); }],
        icoFalta: ["#868e96", function (x) { x.font = "800 64px Arial Rounded MT Bold, Arial"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("?", 56, 60); }]
    };
    function igual() {
        var c = mk(96, 96), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.25)"; x.beginPath(); x.arc(50, 54, 38, 0, 7); x.fill();
        x.fillStyle = "#51cf66"; x.beginPath(); x.arc(48, 48, 38, 0, 7); x.fill(); x.lineWidth = 6; x.strokeStyle = "#fff"; x.stroke();
        x.lineWidth = 9; x.lineCap = "round"; x.lineJoin = "round"; x.beginPath(); x.moveTo(30, 50); x.lineTo(43, 63); x.lineTo(68, 34); x.stroke();
        return c;
    }
    function hueco() {
        var c = mk(220, 220), x = c.getContext("2d");
        x.fillStyle = "rgba(20,10,40,0.34)"; x.beginPath(); x.ellipse(110, 124, 84, 78, 0, 0, 7); x.fill();
        x.strokeStyle = "rgba(255,255,255,0.9)"; x.lineWidth = 7; x.setLineDash([16, 12]); x.beginPath(); x.ellipse(110, 124, 84, 78, 0, 0, 7); x.stroke(); x.setLineDash([]);
        x.fillStyle = "#fff"; x.font = "800 110px Arial Rounded MT Bold, Arial"; x.textAlign = "center"; x.textBaseline = "middle"; x.lineWidth = 8; x.strokeStyle = "rgba(60,30,100,0.6)"; x.strokeText("?", 110, 128); x.fillText("?", 110, 128);
        return c;
    }

    // ------------------------------------------------------------------ telón, baúl, nubes

    function cortina() {
        var W = 1100, H = 1500, c = mk(W, H), x = c.getContext("2d");
        x.fillStyle = lin(x, 0, 0, W, 0, [[0, "#8a1020"], [1, "#b0182c"]]); x.fillRect(0, 0, W, H);
        for (var i = 0; i < 11; i++) { var px = i * 100; x.fillStyle = lin(x, px, 0, px + 100, 0, [[0, "rgba(0,0,0,0.28)"], [0.45, "rgba(255,120,130,0.22)"], [1, "rgba(0,0,0,0.28)"]]); x.fillRect(px, 0, 100, H); }
        x.fillStyle = "#e6b84a"; x.fillRect(W - 40, 0, 40, H); x.fillStyle = "rgba(255,255,255,0.35)"; x.fillRect(W - 34, 0, 8, H);
        for (var f = 0; f < 36; f++) { x.fillStyle = "#e6b84a"; x.beginPath(); x.moveTo(W - 40, f * 42 + 4); x.lineTo(W - 4, f * 42 + 22); x.lineTo(W - 40, f * 42 + 40); x.fill(); }
        x.fillStyle = lin(x, 0, 0, 0, 150, [[0, "rgba(0,0,0,0.5)"], [1, "rgba(0,0,0,0)"]]); x.fillRect(0, 0, W, 150);
        return c;
    }
    function baul() {
        var c = mk(1040, 230), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.3)"; rr(x, 20, 44, 1004, 176, 28); x.fill();
        x.fillStyle = lin(x, 0, 30, 0, 214, [[0, "#c98a4c"], [1, "#7a4a24"]]); rr(x, 8, 24, 1024, 184, 28); x.fill(); contorno(x, 6, "rgba(50,28,12,0.75)");
        x.fillStyle = "#3b2414"; rr(x, 30, 40, 980, 62, 22); x.fill();
        x.fillStyle = "rgba(255,255,255,0.1)"; x.fillRect(48, 48, 940, 8);
        x.strokeStyle = "rgba(60,30,10,0.4)"; x.lineWidth = 3; for (var i = 1; i < 4; i++) { x.beginPath(); x.moveTo(20, 102 + i * 26); x.lineTo(1020, 102 + i * 26); x.stroke(); }
        x.fillStyle = "#e6b84a"; [90, 950].forEach(function (b) { x.fillRect(b - 16, 30, 32, 170); });
        x.fillStyle = "#ffd43b"; rr(x, 488, 126, 64, 54, 10); x.fill(); contorno(x, 4, "rgba(90,60,10,0.7)"); x.fillStyle = "#3b2414"; x.beginPath(); x.arc(520, 150, 8, 0, 7); x.fill(); x.fillRect(516, 150, 8, 18);
        return c;
    }
    function nube() {
        var c = mk(380, 170), x = c.getContext("2d");
        [[90, 108, 54], [160, 80, 66], [236, 96, 58], [296, 116, 46], [200, 120, 62], [120, 128, 44]].forEach(function (p) { x.fillStyle = "rgba(255,255,255,0.96)"; x.beginPath(); x.arc(p[0], p[1], p[2], 0, 7); x.fill(); });
        x.fillStyle = "rgba(150,190,230,0.35)"; x.beginPath(); x.ellipse(190, 150, 140, 14, 0, 0, 7); x.fill();
        return c;
    }
    function espuma() {
        var c = mk(640, 50), x = c.getContext("2d");
        x.strokeStyle = "rgba(255,255,255,0.9)"; x.lineWidth = 8; x.lineCap = "round"; x.beginPath(); x.moveTo(6, 30); for (var i = 0; i <= 64; i++) x.lineTo(6 + i * 9.8, 26 + Math.sin(i * 0.9) * 8); x.stroke();
        return c;
    }
    function humo() { var c = mk(256, 256), x = c.getContext("2d"); x.fillStyle = rad(x, 128, 128, 8, 126, [[0, "rgba(255,255,255,0.95)"], [0.55, "rgba(255,255,255,0.6)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(0, 0, 256, 256); return c; }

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
    function mancha() {
        var c = mk(200, 200), x = c.getContext("2d"), r = semilla(5);
        x.fillStyle = "#fff"; x.beginPath(); x.arc(100, 100, 56, 0, 7); x.fill();
        for (var i = 0; i < 9; i++) { var a = i / 9 * Math.PI * 2 + r() * 0.3, d = 64 + r() * 14, s = 9 + r() * 14; x.beginPath(); x.arc(100 + Math.cos(a) * d, 100 + Math.sin(a) * d, s, 0, 7); x.fill(); x.beginPath(); x.ellipse(100 + Math.cos(a) * 40, 100 + Math.sin(a) * 40, 24, 12, a, 0, 7); x.fill(); }
        return c;
    }
    function estrellaDorada() { var c = mk(80, 80), x = c.getContext("2d"); x.fillStyle = lin(x, 0, 10, 0, 70, [[0, "#ffe27a"], [1, "#f2a516"]]); estrella5(x, 40, 42, 34, 15); x.fill(); contorno(x, 4, "rgba(120,60,10,0.75)"); return c; }
    function estrellaVacia() { var c = mk(80, 80), x = c.getContext("2d"); x.fillStyle = "rgba(40,30,60,0.55)"; estrella5(x, 40, 42, 34, 15); x.fill(); contorno(x, 4, "rgba(255,255,255,0.4)"); return c; }

    // ------------------------------------------------------------------ catálogo de texturas

    var COMUNES = {
        glow: glow, sparkle: sparkle, mota: mota, punto: punto, negro: negro, gota: gota, mancha: mancha,
        estrellaDorada: estrellaDorada, estrellaVacia: estrellaVacia,
        duende: duende, ojos: ojos, igual: igual, hueco: hueco, cortina: cortina, baul: baul, nube: nube, espuma: espuma, humo: humo
    };
    Object.keys(ICONOS).forEach(function (k) { COMUNES[k] = function () { return insignia(ICONOS[k][0], ICONOS[k][1]); }; });
    var TEMAS = { cuarto: fondoCuarto, jardin: fondoJardin, playa: fondoPlaya };
    var VIG = { cuarto: 0.3, jardin: 0.2, playa: 0.18 };

    function claves(tema) { void tema; return Object.keys(COMUNES).concat(["fondo"]); }

    function lienzo(clave, o) {
        o = o || {};
        var tema = o.tema || "cuarto";
        if (clave === "fondo") { var c = mk(OW, OH), x = c.getContext("2d"); hacerFondo(TEMAS[tema] || fondoCuarto, VIG[tema] || 0.25)(x); return c; }
        if (COMUNES[clave]) return COMUNES[clave]();
        return mk(4, 4);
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

    global.GraficosCambio = { OX: OX, OY: OY, OW: OW, OH: OH, HEX: HEX, HORIZONTE: HORIZONTE, claves: claves, lienzo: lienzo, objeto: objeto, OBJETOS: Object.keys(OBJ) };
})(window);
