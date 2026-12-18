/**
 * GraficosMago — arte de «¿Qué Objeto Desapareció?» (El gran truco del mago), dibujado con canvas 2D y horneado en texturas.
 *
 * Tres escenarios (el gran teatro, la carpa del circo, la azotea de la noche mágica), diez objetos que se pueden dibujar en CUALQUIER color,
 * la chistera, el pedestal, el hueco con «?», la capa del mago, globos y paracaídas, reflectores y confeti.
 * El lienzo del fondo es más grande que el mundo de 1600 × 900 (sobrepasa OX, OY) para verse en cualquier pantalla horizontal.
 *
 *   GraficosMago.claves()                   → claves de textura fijas
 *   GraficosMago.lienzo(clave, { tema })    → canvas listo para textures.addCanvas (tema: teatro | carpa | noche)
 *   GraficosMago.objeto(id, hex)            → canvas 256 × 256 del objeto en ese color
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

    // ------------------------------------------------------------------ escenarios (se pintan en coordenadas del mundo; el lienzo sobrepasa 1600 × 900)

    var SUELO = 430;   // y donde empieza el suelo del escenario

    function ondas(ctx, x0, x1, y, alto, n, f) { ctx.beginPath(); ctx.moveTo(x0, y); for (var i = 0; i <= n; i++) ctx.lineTo(x0 + (x1 - x0) * i / n, y + f(i / n) * alto); }

    /** Cortina de terciopelo con pliegues: de y0 a y1, ancho entre xa (arriba) y xb. */
    function cortinaLado(ctx, x0, x1, y0, y1, lado, c0, c1) {
        var g = lin(ctx, x0, 0, x1, 0, lado < 0 ? [[0, c0], [1, c1]] : [[0, c1], [1, c0]]);
        ctx.fillStyle = g; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
        var n = Math.max(3, Math.round((x1 - x0) / 46));
        for (var i = 0; i < n; i++) {
            var px = x0 + (x1 - x0) * (i + 0.5) / n;
            ctx.fillStyle = "rgba(0,0,0,0.20)"; ctx.fillRect(px - 5, y0, 10, y1 - y0);
            ctx.fillStyle = "rgba(255,255,255,0.09)"; ctx.fillRect(px + 8, y0, 8, y1 - y0);
        }
    }
    function borla(ctx, x, y) {
        ctx.strokeStyle = "#c79a2b"; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x, y - 50); ctx.lineTo(x, y); ctx.stroke();
        ctx.fillStyle = "#f2c94c"; ctx.beginPath(); ctx.arc(x, y + 6, 14, 0, 7); ctx.fill(); contorno(ctx, 3, "rgba(110,70,10,0.6)");
        ctx.fillStyle = "#e0a92a"; ctx.beginPath(); ctx.moveTo(x - 12, y + 14); ctx.lineTo(x + 12, y + 14); ctx.lineTo(x + 18, y + 54); ctx.lineTo(x - 18, y + 54); ctx.closePath(); ctx.fill(); contorno(ctx, 3, "rgba(110,70,10,0.6)");
    }

    function fondoTeatro(ctx) {
        var X0 = OX, X1 = OX + OW, Y0 = OY, Y1 = OY + OH, i, r = semilla(7);
        // pared de terciopelo con damasco
        ctx.fillStyle = lin(ctx, 0, Y0, 0, SUELO, [[0, "#3b0f2e"], [0.6, "#5a1a3c"], [1, "#6d2447"]]); ctx.fillRect(X0, Y0, OW, SUELO - Y0);
        ctx.fillStyle = "rgba(255,214,120,0.10)";
        for (i = 0; i < 160; i++) { var dx = X0 + (i % 20) * 112 + (Math.floor(i / 20) % 2) * 56, dy = 60 + Math.floor(i / 20) * 70 - 280; ctx.beginPath(); ctx.moveTo(dx, dy - 18); ctx.lineTo(dx + 12, dy); ctx.lineTo(dx, dy + 18); ctx.lineTo(dx - 12, dy); ctx.closePath(); ctx.fill(); }
        // telón de fondo azul noche con estrellas doradas
        ctx.fillStyle = lin(ctx, 0, -40, 0, SUELO, [[0, "#1d1450"], [1, "#2f2480"]]); ctx.fillRect(210, -40, 1180, SUELO + 40);
        for (i = 0; i < 46; i++) { ctx.fillStyle = i % 5 ? "rgba(255,226,140,0.85)" : "#fff"; estrella5(ctx, 230 + r() * 1140, -20 + r() * 480, 4 + r() * 8, 2); ctx.fill(); }
        ctx.fillStyle = "rgba(0,0,0,0.25)"; for (i = 0; i < 26; i++) ctx.fillRect(210 + i * 46, -40, 4, SUELO + 40);
        // cortinas de los lados y cenefa
        cortinaLado(ctx, X0, 210, Y0, SUELO + 20, -1, "#a1162a", "#6a0d1e"); cortinaLado(ctx, 1390, X1, Y0, SUELO + 20, 1, "#a1162a", "#6a0d1e");
        ctx.fillStyle = lin(ctx, 0, Y0, 0, 150, [[0, "#7d0f22"], [1, "#b01c33"]]); ctx.fillRect(X0, Y0, OW, 400);
        ctx.fillStyle = "#b01c33"; for (i = -9; i <= 22; i++) { ctx.beginPath(); ctx.arc(i * 100 + 50, 150, 52, 0, Math.PI); ctx.fill(); }
        ctx.strokeStyle = "#f2c94c"; ctx.lineWidth = 7; ctx.beginPath(); for (i = -9; i <= 22; i++) { ctx.moveTo(i * 100 - 2, 150); ctx.arc(i * 100 + 50, 150, 52, Math.PI, 0, true); } ctx.stroke();
        ctx.fillStyle = "#f2c94c"; ctx.fillRect(X0, 142, OW, 10);
        borla(ctx, 60, 150); borla(ctx, 1540, 150);
        // suelo de madera con brillo
        ctx.fillStyle = lin(ctx, 0, SUELO, 0, Y1, [[0, "#9a5b2c"], [1, "#6a3a1a"]]); ctx.fillRect(X0, SUELO, OW, Y1 - SUELO);
        for (i = -22; i <= 22; i++) { ctx.strokeStyle = "rgba(40,18,6,0.35)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(800 + i * 56, SUELO); ctx.lineTo(800 + i * 150, Y1); ctx.stroke(); }
        for (i = 0; i < 7; i++) { var yy = SUELO + 40 * Math.pow(1.5, i); ctx.strokeStyle = "rgba(40,18,6,0.28)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X0, yy); ctx.lineTo(X1, yy); ctx.stroke(); }
        ctx.fillStyle = rad(ctx, 800, 700, 40, 760, [[0, "rgba(255,226,160,0.30)"], [1, "rgba(255,226,160,0)"]]); ctx.fillRect(X0, SUELO, OW, Y1 - SUELO);
        ctx.fillStyle = "#3a1a08"; ctx.fillRect(X0, SUELO - 6, OW, 10);
    }

    function fondoCarpa(ctx) {
        var X0 = OX, X1 = OX + OW, Y0 = OY, Y1 = OY + OH, i, cx = 800, cy = -330;
        // lona a rayas que converge arriba
        for (i = 0; i < 28; i++) {
            var a0 = Math.PI * 0.02 + i * (Math.PI * 0.96 / 28), a1 = a0 + Math.PI * 0.96 / 28;
            ctx.fillStyle = i % 2 ? "#f6ecd0" : "#d8283a";
            ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a0) * 2600, cy + Math.sin(a0) * 2600); ctx.lineTo(cx + Math.cos(a1) * 2600, cy + Math.sin(a1) * 2600); ctx.closePath(); ctx.fill();
        }
        ctx.fillStyle = lin(ctx, 0, Y0, 0, SUELO, [[0, "rgba(40,10,50,0.62)"], [0.6, "rgba(40,10,50,0.10)"], [1, "rgba(255,200,120,0.18)"]]); ctx.fillRect(X0, Y0, OW, SUELO - Y0);
        // faldón de la lona y guirnalda de banderines
        ctx.fillStyle = "#c21f31"; ctx.fillRect(X0, SUELO - 90, OW, 94);
        ctx.fillStyle = "#f6ecd0"; for (i = -8; i < 24; i++) { ctx.beginPath(); ctx.moveTo(i * 100, SUELO - 90); ctx.lineTo(i * 100 + 100, SUELO - 90); ctx.lineTo(i * 100 + 50, SUELO - 20); ctx.closePath(); ctx.fill(); }
        var cols = ["#ffd54a", "#4dabf7", "#ff7eb8", "#51cf66", "#ff922b", "#cc5de8"];
        ctx.strokeStyle = "#5b3a22"; ctx.lineWidth = 4; ctx.beginPath(); for (i = 0; i <= 40; i++) { var gx = X0 + i * 55, gy = 130 + Math.sin(i * 0.55) * 34 + 40 * Math.sin(i / 40 * Math.PI); i ? ctx.lineTo(gx, gy) : ctx.moveTo(gx, gy); } ctx.stroke();
        for (i = 0; i < 40; i++) { var bx = X0 + i * 55 + 27, by = 130 + Math.sin((i + 0.5) * 0.55) * 34 + 40 * Math.sin((i + 0.5) / 40 * Math.PI); ctx.fillStyle = cols[i % 6]; ctx.beginPath(); ctx.moveTo(bx - 20, by); ctx.lineTo(bx + 20, by); ctx.lineTo(bx, by + 46); ctx.closePath(); ctx.fill(); contorno(ctx, 2.5, "rgba(60,30,20,0.45)"); }
        // pista de aserrín con borde rojo
        ctx.fillStyle = lin(ctx, 0, SUELO, 0, Y1, [[0, "#e6c48a"], [1, "#c99a5a"]]); ctx.fillRect(X0, SUELO, OW, Y1 - SUELO);
        var r = semilla(11); ctx.fillStyle = "rgba(120,80,40,0.22)"; for (i = 0; i < 260; i++) { ctx.beginPath(); ctx.arc(X0 + r() * OW, SUELO + 20 + r() * (Y1 - SUELO), 2 + r() * 3, 0, 7); ctx.fill(); }
        ctx.strokeStyle = "#d8283a"; ctx.lineWidth = 22; ctx.beginPath(); ctx.ellipse(800, 1000, 1020, 440, 0, Math.PI, 2 * Math.PI); ctx.stroke();
        ctx.strokeStyle = "#f6ecd0"; ctx.lineWidth = 6; ctx.setLineDash([26, 26]); ctx.beginPath(); ctx.ellipse(800, 1000, 1020, 440, 0, Math.PI, 2 * Math.PI); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = rad(ctx, 800, 640, 40, 700, [[0, "rgba(255,240,190,0.34)"], [1, "rgba(255,240,190,0)"]]); ctx.fillRect(X0, SUELO, OW, Y1 - SUELO);
        ctx.fillStyle = "#6a3a1a"; ctx.fillRect(X0, SUELO - 4, OW, 8);
    }

    function fondoNoche(ctx) {
        var X0 = OX, X1 = OX + OW, Y0 = OY, Y1 = OY + OH, i, r = semilla(23);
        ctx.fillStyle = lin(ctx, 0, Y0, 0, SUELO, [[0, "#070a2a"], [0.55, "#1a1f5e"], [1, "#3b2a7a"]]); ctx.fillRect(X0, Y0, OW, SUELO - Y0 + 4);
        for (i = 0; i < 190; i++) { var sx = X0 + r() * OW, sy = Y0 + r() * (SUELO - Y0 - 60), sr = 1 + r() * 3; ctx.fillStyle = "rgba(255,255,255," + (0.4 + r() * 0.6) + ")"; ctx.beginPath(); ctx.arc(sx, sy, sr, 0, 7); ctx.fill(); }
        for (i = 0; i < 14; i++) { ctx.fillStyle = "#ffe9a0"; estrella5(ctx, X0 + r() * OW, Y0 + r() * 600, 9 + r() * 9, 3.5); ctx.fill(); }
        // luna grande
        ctx.fillStyle = rad(ctx, 1290, 160, 40, 300, [[0, "rgba(255,240,190,0.55)"], [1, "rgba(255,240,190,0)"]]); ctx.fillRect(900, -200, 800, 700);
        ctx.fillStyle = lin(ctx, 1210, 80, 1370, 250, [[0, "#fff8dc"], [1, "#f3dc9a"]]); ctx.beginPath(); ctx.arc(1290, 160, 92, 0, 7); ctx.fill(); contorno(ctx, 4, "rgba(150,110,40,0.5)");
        ctx.fillStyle = "rgba(190,150,70,0.30)"; [[1255, 130, 20], [1320, 190, 15], [1300, 110, 10]].forEach(function (c) { ctx.beginPath(); ctx.arc(c[0], c[1], c[2], 0, 7); ctx.fill(); });
        // nubes de noche
        [[260, 130, 1], [700, 70, 0.7], [1040, 230, 0.8]].forEach(function (n) { ctx.fillStyle = "rgba(120,110,190,0.28)"; [[0, 0, 46], [52, -22, 56], [112, 0, 44], [60, 14, 54]].forEach(function (p) { ctx.beginPath(); ctx.arc(n[0] + p[0] * n[2], n[1] + p[1] * n[2], p[2] * n[2], 0, 7); ctx.fill(); }); });
        // tejados lejanos con ventanas
        ctx.fillStyle = "#171a4a"; ctx.beginPath(); ctx.moveTo(X0, SUELO); var xx = X0; while (xx < X1) { var w = 90 + r() * 120, h = 60 + r() * 150; ctx.lineTo(xx, SUELO - h); ctx.lineTo(xx + w * 0.5, SUELO - h - 36); ctx.lineTo(xx + w, SUELO - h); xx += w; } ctx.lineTo(X1, SUELO); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#ffd96a"; for (i = 0; i < 70; i++) ctx.fillRect(X0 + r() * OW, SUELO - 190 + r() * 150, 12, 16);
        // terraza de baldosas azul verdoso
        ctx.fillStyle = lin(ctx, 0, SUELO, 0, Y1, [[0, "#2f6f86"], [1, "#1d4a62"]]); ctx.fillRect(X0, SUELO, OW, Y1 - SUELO);
        for (i = -22; i <= 22; i++) { ctx.strokeStyle = "rgba(10,30,50,0.45)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(800 + i * 56, SUELO); ctx.lineTo(800 + i * 150, Y1); ctx.stroke(); }
        for (i = 0; i < 7; i++) { var yy = SUELO + 40 * Math.pow(1.5, i); ctx.strokeStyle = "rgba(10,30,50,0.4)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X0, yy); ctx.lineTo(X1, yy); ctx.stroke(); }
        ctx.fillStyle = rad(ctx, 800, 680, 40, 760, [[0, "rgba(190,230,255,0.28)"], [1, "rgba(190,230,255,0)"]]); ctx.fillRect(X0, SUELO, OW, Y1 - SUELO);
        // barandilla con luces
        ctx.fillStyle = "#0e1236"; ctx.fillRect(X0, SUELO - 26, OW, 30);
        for (i = 0; i < 34; i++) { var lx = X0 + i * 66 + 20; ctx.fillStyle = rad(ctx, lx, SUELO - 40, 2, 26, [[0, "rgba(255,230,140,1)"], [1, "rgba(255,230,140,0)"]]); ctx.fillRect(lx - 28, SUELO - 70, 56, 56); }
    }

    // ------------------------------------------------------------------ utilería del mago

    /** La chistera (220 × 260): ala ancha, copa alta con cinta y estrella; la boca oscura se ve desde arriba. */
    function chistera() {
        var c = mk(240, 270), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.25)"; x.beginPath(); x.ellipse(120, 248, 104, 16, 0, 0, 7); x.fill();
        x.fillStyle = "#1c1630"; x.beginPath(); x.ellipse(120, 224, 106, 26, 0, 0, 7); x.fill(); contorno(x, 5, "rgba(10,5,25,0.9)");
        x.fillStyle = lin(x, 52, 0, 188, 0, [[0, "#3a2f5e"], [0.35, "#2a2146"], [1, "#150f28"]]); rr(x, 52, 48, 136, 178, 18); x.fill(); contorno(x, 5, "rgba(10,5,25,0.9)");
        x.fillStyle = "#1c1630"; x.beginPath(); x.ellipse(120, 52, 68, 22, 0, 0, 7); x.fill(); contorno(x, 5, "rgba(10,5,25,0.9)");
        x.fillStyle = "#07040f"; x.beginPath(); x.ellipse(120, 52, 54, 14, 0, 0, 7); x.fill();
        x.fillStyle = lin(x, 0, 168, 0, 206, [[0, "#9b4fe0"], [1, "#6a2fb0"]]); x.fillRect(52, 164, 136, 40); x.strokeStyle = "rgba(20,5,40,0.7)"; x.lineWidth = 4; x.strokeRect(52, 164, 136, 40);
        x.fillStyle = "#ffd54a"; estrella5(x, 120, 184, 15, 6.5); x.fill(); contorno(x, 3, "rgba(120,70,10,0.8)");
        x.fillStyle = "rgba(255,255,255,0.20)"; x.fillRect(62, 64, 14, 96);
        return c;
    }
    /** La mitad delantera de la chistera: tapa la entrada para que lo que sale parezca salir de adentro. */
    function chisteraFrente() {
        var c = mk(240, 270), x = c.getContext("2d");
        x.fillStyle = lin(x, 52, 0, 188, 0, [[0, "#3a2f5e"], [0.35, "#2a2146"], [1, "#150f28"]]); x.beginPath(); x.moveTo(52, 52); x.quadraticCurveTo(120, 76, 188, 52); x.lineTo(188, 226); x.lineTo(52, 226); x.closePath(); x.fill();
        x.fillStyle = lin(x, 0, 168, 0, 206, [[0, "#9b4fe0"], [1, "#6a2fb0"]]); x.fillRect(52, 164, 136, 40);
        x.fillStyle = "#ffd54a"; estrella5(x, 120, 184, 15, 6.5); x.fill(); contorno(x, 3, "rgba(120,70,10,0.8)");
        x.fillStyle = "#1c1630"; x.beginPath(); x.ellipse(120, 226, 106, 26, 0, 0, Math.PI); x.fill(); contorno(x, 5, "rgba(10,5,25,0.9)");
        x.fillStyle = "rgba(255,255,255,0.20)"; x.fillRect(62, 74, 14, 86);
        return c;
    }
    function pedestal() {
        var c = mk(220, 110), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.28)"; x.beginPath(); x.ellipse(110, 94, 92, 12, 0, 0, 7); x.fill();
        x.fillStyle = lin(x, 24, 0, 196, 0, [[0, "#8d56d8"], [0.45, "#6a35b8"], [1, "#43207f"]]); x.beginPath(); x.moveTo(24, 40); x.lineTo(196, 40); x.lineTo(184, 88); x.quadraticCurveTo(110, 100, 36, 88); x.closePath(); x.fill(); contorno(x, 4, "rgba(25,10,60,0.8)");
        x.fillStyle = lin(x, 0, 18, 0, 50, [[0, "#ffe27a"], [1, "#e0a92a"]]); x.beginPath(); x.ellipse(110, 34, 94, 20, 0, 0, 7); x.fill(); contorno(x, 4, "rgba(110,70,10,0.8)");
        x.fillStyle = "rgba(255,255,255,0.35)"; x.beginPath(); x.ellipse(96, 28, 46, 7, 0, 0, 7); x.fill();
        x.fillStyle = "#ffe27a"; estrella5(x, 110, 66, 11, 5); x.fill(); contorno(x, 2.5, "rgba(110,70,10,0.8)");
        return c;
    }
    /** El hueco que deja lo que desapareció: sombra con borde punteado y un «?». */
    function hueco() {
        var c = mk(230, 230), x = c.getContext("2d");
        x.fillStyle = "rgba(10,4,30,0.50)"; rr(x, 22, 22, 186, 186, 56); x.fill();
        x.setLineDash([16, 12]); x.strokeStyle = "rgba(255,230,140,0.95)"; x.lineWidth = 8; rr(x, 22, 22, 186, 186, 56); x.stroke(); x.setLineDash([]);
        x.fillStyle = "#fff3bf"; x.font = "800 128px Arial Rounded MT Bold, Arial, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.strokeStyle = "rgba(50,20,100,0.85)"; x.lineWidth = 12; x.strokeText("?", 115, 122); x.fillText("?", 115, 122);
        return c;
    }
    /** La capa del mago: satén violeta con estrellas doradas y ribete; el borde de abajo es ondulado. */
    function capa() {
        var c = mk(1024, 768), x = c.getContext("2d"), i, r = semilla(3);
        x.fillStyle = lin(x, 0, 0, 0, 768, [[0, "#4b1d8f"], [1, "#2a0f5e"]]); x.beginPath(); x.moveTo(0, 0); x.lineTo(1024, 0); x.lineTo(1024, 700); for (i = 0; i <= 16; i++) x.lineTo(1024 - i * 64, 700 + (i % 2 ? 54 : 16)); x.closePath(); x.fill();
        for (i = 0; i < 12; i++) { x.fillStyle = "rgba(255,255,255," + (i % 2 ? 0.05 : 0.09) + ")"; x.fillRect(i * 90 + 20, 0, 36, 740); }
        for (i = 0; i < 34; i++) { x.fillStyle = "#ffd96a"; estrella5(x, 30 + r() * 960, 30 + r() * 640, 10 + r() * 16, 4); x.fill(); }
        x.strokeStyle = "#f2c94c"; x.lineWidth = 12; x.beginPath(); for (i = 0; i <= 16; i++) { var qx = 1024 - i * 64, qy = 700 + (i % 2 ? 54 : 16); i ? x.lineTo(qx, qy) : x.moveTo(qx, qy); } x.stroke();
        return c;
    }
    function globoTex() {
        var c = mk(120, 170), x = c.getContext("2d");
        x.fillStyle = "#fff"; x.beginPath(); x.moveTo(60, 8); x.bezierCurveTo(112, 8, 120, 74, 90, 118); x.bezierCurveTo(78, 134, 66, 140, 60, 142); x.bezierCurveTo(54, 140, 42, 134, 30, 118); x.bezierCurveTo(0, 74, 8, 8, 60, 8); x.closePath(); x.fill(); contorno(x, 4, "rgba(40,20,60,0.45)");
        x.beginPath(); x.moveTo(60, 142); x.lineTo(48, 160); x.lineTo(72, 160); x.closePath(); x.fill(); contorno(x, 3, "rgba(40,20,60,0.45)");
        x.fillStyle = "rgba(255,255,255,0.0)";
        return c;
    }
    function brilloGlobo() {
        var c = mk(120, 170), x = c.getContext("2d");
        x.fillStyle = "rgba(255,255,255,0.55)"; x.beginPath(); x.ellipse(40, 44, 12, 26, 0.5, 0, 7); x.fill();
        return c;
    }
    function paracaidas() {
        var c = mk(220, 130), x = c.getContext("2d"), i;
        x.save(); x.beginPath(); x.moveTo(8, 112); x.bezierCurveTo(8, 8, 212, 8, 212, 112); x.quadraticCurveTo(190, 96, 165, 112); x.quadraticCurveTo(137, 96, 110, 112); x.quadraticCurveTo(83, 96, 55, 112); x.quadraticCurveTo(30, 96, 8, 112); x.closePath(); x.clip();
        for (i = 0; i < 6; i++) { x.fillStyle = i % 2 ? "#fff" : "#fff"; x.fillRect(8 + i * 34, 0, 34, 130); }
        x.fillStyle = "rgba(0,0,0,0.12)"; for (i = 0; i < 6; i += 2) x.fillRect(8 + i * 34, 0, 34, 130);
        x.fillStyle = "rgba(255,255,255,0.35)"; x.beginPath(); x.ellipse(70, 40, 30, 14, -0.4, 0, 7); x.fill();
        x.restore();
        x.beginPath(); x.moveTo(8, 112); x.bezierCurveTo(8, 8, 212, 8, 212, 112); x.quadraticCurveTo(190, 96, 165, 112); x.quadraticCurveTo(137, 96, 110, 112); x.quadraticCurveTo(83, 96, 55, 112); x.quadraticCurveTo(30, 96, 8, 112); x.closePath(); contorno(x, 4, "rgba(40,20,60,0.5)");
        return c;
    }
    /** Haz de reflector: cono de luz que se pinta aditivo. */
    function haz() {
        var c = mk(300, 800), x = c.getContext("2d");
        x.fillStyle = lin(x, 0, 0, 0, 800, [[0, "rgba(255,244,200,0.55)"], [1, "rgba(255,244,200,0.0)"]]); x.beginPath(); x.moveTo(130, 0); x.lineTo(170, 0); x.lineTo(300, 800); x.lineTo(0, 800); x.closePath(); x.fill();
        return c;
    }
    function confeti() { var c = mk(18, 12), x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, 18, 12); return c; }
    function palomita() {
        var c = mk(90, 90), x = c.getContext("2d");
        x.fillStyle = "#40c057"; x.beginPath(); x.arc(45, 45, 38, 0, 7); x.fill(); contorno(x, 5, "rgba(255,255,255,0.95)");
        x.strokeStyle = "#fff"; x.lineWidth = 11; x.lineCap = "round"; x.lineJoin = "round"; x.beginPath(); x.moveTo(26, 46); x.lineTo(40, 60); x.lineTo(66, 30); x.stroke();
        return c;
    }
    function luciernaga() { var c = mk(24, 24), x = c.getContext("2d"); x.fillStyle = rad(x, 12, 12, 0, 12, [[0, "rgba(220,255,160,1)"], [0.4, "rgba(190,255,120,0.55)"], [1, "rgba(190,255,120,0)"]]); x.fillRect(0, 0, 24, 24); return c; }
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


    // ------------------------------------------------------------------ catálogo de texturas

    var COMUNES = {
        glow: glow, sparkle: sparkle, mota: mota, punto: punto, negro: negro, gota: gota, mancha: mancha, humo: humo, aro: aro,
        estrellaDorada: estrellaDorada, estrellaVacia: estrellaVacia,
        chistera: chistera, chisteraFrente: chisteraFrente, pedestal: pedestal, hueco: hueco, capa: capa, globoTex: globoTex, brilloGlobo: brilloGlobo,
        paracaidas: paracaidas, haz: haz, confeti: confeti, palomita: palomita, luciernaga: luciernaga
    };
    var TEATROS = { teatro: fondoTeatro, carpa: fondoCarpa, noche: fondoNoche };
    var VIG = { teatro: 0.34, carpa: 0.28, noche: 0.36 };

    function claves(tema) { void tema; return Object.keys(COMUNES).concat(["fondo"]); }

    function lienzo(clave, o) {
        o = o || {};
        var tema = o.tema || "teatro";
        if (clave === "fondo") { var c = mk(OW, OH), x = c.getContext("2d"); hacerFondo(TEATROS[tema] || fondoTeatro, VIG[tema] || 0.3)(x); return c; }
        if (COMUNES[clave]) return COMUNES[clave]();
        return mk(4, 4);
    }

    global.GraficosMago = { OX: OX, OY: OY, OW: OW, OH: OH, HEX: HEX, SUELO: SUELO, claves: claves, lienzo: lienzo, objeto: objeto, OBJETOS: Object.keys(OBJ) };
})(window);
