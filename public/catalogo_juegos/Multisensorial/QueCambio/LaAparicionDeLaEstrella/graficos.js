/**
 * GraficosEstrella — arte de «La Aparición de la Estrella» dibujado con canvas 2D y horneado UNA vez en texturas.
 *
 * Tres escenarios (el estudio de fotos, el estudio del cielo, la habitación del detective), cuatro marcos (polaroid, dorado, madera, tira
 * de película), el papel de la foto, la cámara con trípode, el sello «¡NUEVO!» en tres colores con su tintero, las cuatro nieblas del
 * revelado (vapor, escarcha, papel de estraza, purpurina), el pincel con el que se borran y los brillos. Los objetos (SVG de img/) los rasteriza escena.js.
 * El lienzo del fondo es más grande que el mundo de 1600 × 900 (sobrepasa OX, OY) para verse en cualquier pantalla horizontal.
 *
 *   GraficosEstrella.claves(tema)                      → claves de textura base del escenario (marcos y nieblas se piden aparte)
 *   GraficosEstrella.lienzo(clave, { tema })           → canvas listo para textures.addCanvas
 *   GraficosEstrella.niebla(tipo, w, h)                → canvas de la niebla del revelado (opaco)
 *   GraficosEstrella.pincel()                          → canvas del pincel suave con el que se borra la niebla
 *   GraficosEstrella.VENTANA                           → { w, h, fx, fy, FW, FH } medidas de la foto y del marco
 */
(function (global) {
    "use strict";

    var OX = -300, OY = -250, OW = 2200, OH = 1400;
    var VENTANA = { w: 1000, h: 520, fx: 60, fy: 60, FW: 1120, FH: 680 };

    function mk(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
    function lin(ctx, x0, y0, x1, y1, stops) { var g = ctx.createLinearGradient(x0, y0, x1, y1); stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g; }
    function rad(ctx, x, y, r0, r1, stops) { var g = ctx.createRadialGradient(x, y, r0, x, y, r1); stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g; }
    function rrp(ctx, x, y, w, h, r) {
        ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    }
    function rr(ctx, x, y, w, h, r) { ctx.beginPath(); rrp(ctx, x, y, w, h, r); }
    function semilla(n) { var s = n || 1; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
    function contorno(ctx, w, col) { ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.lineWidth = w || 4; ctx.strokeStyle = col || "rgba(45,28,36,0.62)"; ctx.stroke(); }
    function estrella5(ctx, x, y, r, r2) {
        ctx.beginPath();
        for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? (r2 || r * 0.45) : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
        ctx.closePath();
    }
    var FUENTE = "800 %px Fredoka, Arial Rounded MT Bold, Arial";
    function fuente(px) { return FUENTE.replace("%", px); }

    // ------------------------------------------------------------------ paletas por escenario

    var PALETAS = {
        estudio: { papel: ["#fff3e8", "#ffd7c4"], luz: "#fff3b0", acento: "#ff7a8a", mesa: "#d89a62" },
        cielo: { papel: ["#e4f6ff", "#b9e3fb"], luz: "#ffffff", acento: "#4dabf7", mesa: "#8fd07a" },
        detective: { papel: ["#efe6cc", "#cdbf98"], luz: "#ffe7a8", acento: "#ffb347", mesa: "#8a5a34" }
    };

    // ------------------------------------------------------------------ fondos

    function hacerFondo(pintar) {
        return function (ctx) {
            ctx.translate(-OX, -OY); pintar(ctx); ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.fillStyle = rad(ctx, OW / 2, OH / 2 - 60, OH * 0.32, OW * 0.6, [[0, "rgba(0,0,0,0)"], [1, "rgba(20,10,30,0.3)"]]); ctx.fillRect(0, 0, OW, OH);
        };
    }
    function suelo(ctx, y, c0, c1, raya) {
        var X0 = OX;
        ctx.fillStyle = lin(ctx, 0, y, 0, OY + OH, [[0, c0], [1, c1]]); ctx.fillRect(X0, y, OW, OY + OH - y);
        ctx.strokeStyle = raya || "rgba(60,30,10,0.2)"; ctx.lineWidth = 2;
        for (var j = -18; j < 20; j++) { ctx.beginPath(); ctx.moveTo(800 + j * 70, y); ctx.lineTo(800 + j * 190, OY + OH); ctx.stroke(); }
        ctx.fillStyle = "rgba(255,255,255,0.18)"; ctx.fillRect(X0, y, OW, 6);
    }
    function banderines(ctx, y, cols, paso) {
        ctx.strokeStyle = "rgba(60,40,50,0.55)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(OX, y); for (var x = OX; x <= OX + OW; x += paso) ctx.quadraticCurveTo(x + paso / 2, y + 36, x + paso, y); ctx.stroke();
        for (var x2 = OX, i = 0; x2 < OX + OW; x2 += paso, i++) {
            ctx.fillStyle = cols[i % cols.length]; ctx.beginPath(); ctx.moveTo(x2 + 6, y + 8); ctx.lineTo(x2 + paso - 6, y + 8); ctx.lineTo(x2 + paso / 2, y + 62); ctx.closePath(); ctx.fill(); contorno(ctx, 2, "rgba(60,30,40,0.35)");
        }
    }

    function fondoEstudio(ctx) {
        var r = semilla(5), X0 = OX;
        ctx.fillStyle = lin(ctx, 0, OY, 0, 800, [[0, "#ff8fa3"], [0.55, "#ffb7b0"], [1, "#ffd9c4"]]); ctx.fillRect(X0, OY, OW, 800 - OY);
        for (var i = 0; i < 110; i++) { ctx.fillStyle = "rgba(255,255,255," + (0.1 + r() * 0.14) + ")"; ctx.beginPath(); ctx.arc(X0 + r() * OW, OY + r() * (800 - OY), 6 + r() * 18, 0, 7); ctx.fill(); }
        for (var k = 0; k < 7; k++) { ctx.fillStyle = "rgba(255,255,255," + (0.05 + k * 0.01) + ")"; ctx.beginPath(); ctx.moveTo(300 + k * 150, OY); ctx.lineTo(380 + k * 190, OY); ctx.lineTo(180 + k * 300, 800); ctx.lineTo(60 + k * 290, 800); ctx.closePath(); ctx.fill(); }
        banderines(ctx, 18, ["#ffd43b", "#4dabf7", "#51cf66", "#ff6b6b", "#cc5de8"], 120);
        suelo(ctx, 800, "#e0a56c", "#a8683a");
        ctx.fillStyle = "rgba(0,0,0,0.12)"; ctx.beginPath(); ctx.ellipse(800, 800, 900, 26, 0, 0, 7); ctx.fill();
    }

    function fondoCielo(ctx) {
        var r = semilla(9), X0 = OX;
        ctx.fillStyle = lin(ctx, 0, OY, 0, 800, [[0, "#52b6ff"], [0.6, "#a9e2ff"], [1, "#e9f9ff"]]); ctx.fillRect(X0, OY, OW, 800 - OY);
        var cols = ["#ff6b6b", "#ff922b", "#ffd43b", "#51cf66", "#4dabf7", "#9775fa"];
        cols.forEach(function (c, q) { ctx.strokeStyle = c; ctx.globalAlpha = 0.5; ctx.lineWidth = 26; ctx.beginPath(); ctx.arc(800, 1150, 980 - q * 25, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke(); });
        ctx.globalAlpha = 1;
        for (var i = 0; i < 38; i++) { ctx.fillStyle = "rgba(255,255,255," + (0.5 + r() * 0.4) + ")"; estrella5(ctx, X0 + r() * OW, OY + r() * 500, 5 + r() * 9, 2.4); ctx.fill(); }
        for (var n = 0; n < 9; n++) {
            var cx = X0 + r() * OW, cy = 60 + r() * 520, e = 0.8 + r() * 1.2;
            ctx.fillStyle = "rgba(255,255,255,0.92)"; ctx.beginPath(); [[0, 0, 60], [55, -22, 52], [110, 0, 58], [55, 14, 62]].forEach(function (p) { ctx.moveTo(cx + p[0] * e + p[2] * e, cy + p[1] * e); ctx.arc(cx + p[0] * e, cy + p[1] * e, p[2] * e, 0, 7); }); ctx.fill();
        }
        suelo(ctx, 800, "#8fd57b", "#4a9a4a", "rgba(20,70,20,0.18)");
        for (var f = 0; f < 60; f++) { var fx = X0 + r() * OW, fy = 810 + r() * 500; ctx.fillStyle = ["#fff", "#ffd43b", "#ff8fb1"][f % 3]; ctx.beginPath(); ctx.arc(fx, fy, 6 + r() * 6, 0, 7); ctx.fill(); }
    }

    function fondoDetective(ctx) {
        var r = semilla(13), X0 = OX;
        ctx.fillStyle = lin(ctx, 0, OY, 0, 780, [[0, "#2f5d56"], [1, "#3f7a6c"]]); ctx.fillRect(X0, OY, OW, 780 - OY);
        for (var x = X0; x < X0 + OW; x += 70) { ctx.fillStyle = (Math.round((x - X0) / 70) % 2) ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.08)"; ctx.fillRect(x, OY, 70, 780 - OY); }
        // ventana con luna (arriba, centro-derecha para que no tape las columnas)
        ctx.fillStyle = "#1c2447"; rr(ctx, 1010, -40, 300, 300, 24); ctx.fill(); contorno(ctx, 12, "#6b4a2e");
        ctx.fillStyle = lin(ctx, 0, -40, 0, 260, [[0, "#1c2447"], [1, "#3e4c8a"]]); rr(ctx, 1022, -28, 276, 276, 18); ctx.fill();
        ctx.fillStyle = "#fff6c8"; ctx.beginPath(); ctx.arc(1190, 60, 46, 0, 7); ctx.fill(); ctx.fillStyle = "#1c2447"; ctx.beginPath(); ctx.arc(1210, 48, 40, 0, 7); ctx.fill();
        ctx.fillStyle = "#fff"; for (var s = 0; s < 14; s++) { ctx.beginPath(); ctx.arc(1040 + r() * 240, -10 + r() * 230, 2 + r() * 2, 0, 7); ctx.fill(); }
        ctx.strokeStyle = "#6b4a2e"; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(1160, -28); ctx.lineTo(1160, 248); ctx.moveTo(1022, 110); ctx.lineTo(1298, 110); ctx.stroke();
        // repisa con libros (izquierda alta)
        ctx.fillStyle = "#6b4a2e"; ctx.fillRect(180, 190, 520, 20); ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.fillRect(180, 210, 520, 8);
        var lib = ["#c0392b", "#f1c40f", "#2980b9", "#8e44ad", "#27ae60", "#e67e22"];
        for (var b = 0; b < 12; b++) { var bw = 26 + r() * 20, bh = 60 + r() * 50; ctx.fillStyle = lib[b % lib.length]; ctx.fillRect(196 + b * 42, 190 - bh, bw, bh); ctx.fillStyle = "rgba(255,255,255,0.3)"; ctx.fillRect(196 + b * 42 + 4, 190 - bh + 8, 4, bh - 16); }
        // lupa en la pared
        ctx.strokeStyle = "#d9a441"; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(1440, 150, 52, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.moveTo(1478, 188); ctx.lineTo(1520, 236); ctx.stroke();
        ctx.fillStyle = "rgba(190,230,255,0.35)"; ctx.beginPath(); ctx.arc(1440, 150, 46, 0, 7); ctx.fill();
        suelo(ctx, 780, "#8a5a34", "#4a2c18", "rgba(20,8,0,0.3)");
        ctx.fillStyle = rad(ctx, 800, 600, 50, 700, [[0, "rgba(255,220,140,0.28)"], [1, "rgba(255,220,140,0)"]]); ctx.fillRect(X0, OY, OW, OH);
    }

    // ------------------------------------------------------------------ marcos y papel de la foto

    function marco(v) {
        var V = VENTANA, c = mk(V.FW, V.FH), x = c.getContext("2d"), fx = V.fx, fy = V.fy;
        x.shadowColor = "rgba(0,0,0,0.38)"; x.shadowBlur = 28; x.shadowOffsetY = 14;
        function hueco() { x.beginPath(); rrp(x, 6, 6, V.FW - 12, V.FH - 12, 30); rrp(x, fx, fy, V.w, V.h, 10); }
        if (v === "dorado") {
            x.fillStyle = lin(x, 0, 0, V.FW, V.FH, [[0, "#fbe38a"], [0.35, "#d9a22b"], [0.65, "#f6d36a"], [1, "#b57a14"]]); hueco(); x.fill("evenodd");
            x.shadowColor = "transparent";
            contorno(x, 5, "rgba(110,60,5,0.7)");
            x.strokeStyle = "rgba(255,248,200,0.8)"; x.lineWidth = 4; x.beginPath(); rrp(x, 22, 22, V.FW - 44, V.FH - 44, 22); x.stroke();
            x.strokeStyle = "rgba(110,60,5,0.5)"; x.lineWidth = 3; x.beginPath(); rrp(x, fx - 14, fy - 14, V.w + 28, V.h + 28, 14); x.stroke();
            [[40, 40], [V.FW - 40, 40], [40, V.FH - 40], [V.FW - 40, V.FH - 40]].forEach(function (p) { x.fillStyle = "#fff0a8"; x.beginPath(); x.arc(p[0], p[1], 18, 0, 7); x.fill(); contorno(x, 3, "rgba(110,60,5,0.7)"); x.fillStyle = "#c0392b"; x.beginPath(); x.arc(p[0], p[1], 7, 0, 7); x.fill(); });
        } else if (v === "madera") {
            x.fillStyle = lin(x, 0, 0, 0, V.FH, [[0, "#b9814f"], [1, "#7a4a28"]]); hueco(); x.fill("evenodd");
            x.shadowColor = "transparent";
            x.save(); hueco(); x.clip("evenodd");
            for (var g = 0; g < 70; g++) { x.strokeStyle = "rgba(60,30,10," + (0.1 + (g % 5) * 0.04) + ")"; x.lineWidth = 2; x.beginPath(); var yy = g * 10; x.moveTo(0, yy); x.bezierCurveTo(300, yy + 10, 700, yy - 10, V.FW, yy + 4); x.stroke(); }
            x.restore();
            contorno(x, 5, "rgba(50,24,8,0.75)");
            [[34, 34], [V.FW - 34, 34], [34, V.FH - 34], [V.FW - 34, V.FH - 34]].forEach(function (p) { x.fillStyle = "#d8d8d8"; x.beginPath(); x.arc(p[0], p[1], 11, 0, 7); x.fill(); contorno(x, 3, "rgba(40,40,40,0.6)"); x.strokeStyle = "rgba(60,60,60,0.7)"; x.lineWidth = 3; x.beginPath(); x.moveTo(p[0] - 6, p[1]); x.lineTo(p[0] + 6, p[1]); x.stroke(); });
        } else if (v === "pelicula") {
            x.fillStyle = "#191720"; hueco(); x.fill("evenodd");
            x.shadowColor = "transparent";
            x.fillStyle = "#f5f1e6";
            for (var i = 0; i < 17; i++) { rr(x, 36 + i * 64, 14, 36, 28, 7); x.fill(); rr(x, 36 + i * 64, V.FH - 42, 36, 28, 7); x.fill(); }
            x.fillStyle = "#ffbf3c"; x.font = fuente(28); x.textAlign = "left"; x.fillText("FOTO  ▶  24", 66, V.FH - 56);
            x.strokeStyle = "rgba(255,255,255,0.18)"; x.lineWidth = 3; x.beginPath(); rrp(x, fx - 8, fy - 8, V.w + 16, V.h + 16, 12); x.stroke();
        } else {   // polaroid
            x.fillStyle = lin(x, 0, 0, 0, V.FH, [[0, "#ffffff"], [1, "#f3eee0"]]); hueco(); x.fill("evenodd");
            x.shadowColor = "transparent";
            contorno(x, 3, "rgba(120,100,80,0.45)");
            x.strokeStyle = "rgba(120,100,80,0.25)"; x.lineWidth = 3; x.beginPath(); rrp(x, fx - 4, fy - 4, V.w + 8, V.h + 8, 12); x.stroke();
            x.strokeStyle = "rgba(90,70,60,0.5)"; x.lineWidth = 5; x.lineCap = "round"; x.beginPath(); x.moveTo(110, V.FH - 52); x.bezierCurveTo(220, V.FH - 78, 280, V.FH - 30, 400, V.FH - 52); x.stroke();
            x.fillStyle = "#ffc933"; estrella5(x, V.FW - 120, V.FH - 52, 22, 10); x.fill(); contorno(x, 3, "rgba(150,90,10,0.7)");
        }
        return c;
    }

    function papel(tema) {
        var V = VENTANA, c = mk(V.w, V.h), x = c.getContext("2d"), P = PALETAS[tema] || PALETAS.estudio, r = semilla(21);
        x.fillStyle = lin(x, 0, 0, 0, V.h, [[0, P.papel[0]], [1, P.papel[1]]]); x.fillRect(0, 0, V.w, V.h);
        for (var i = 0; i < 40; i++) { x.fillStyle = "rgba(255,255,255," + (0.08 + r() * 0.12) + ")"; x.beginPath(); x.arc(r() * V.w, r() * V.h, 8 + r() * 26, 0, 7); x.fill(); }
        x.fillStyle = lin(x, 0, V.h * 0.8, 0, V.h, [[0, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0.12)"]]); x.fillRect(0, V.h * 0.8, V.w, V.h * 0.2);
        x.fillStyle = rad(x, V.w / 2, V.h / 2, V.h * 0.3, V.w * 0.62, [[0, "rgba(0,0,0,0)"], [1, "rgba(40,20,20,0.2)"]]); x.fillRect(0, 0, V.w, V.h);
        return c;
    }

    /** El puesto donde se coloca un objeto: sombra clara con borde de rayitas (se ve también cuando está libre). */
    function puesto() {
        var c = mk(220, 110), x = c.getContext("2d");
        x.fillStyle = "rgba(255,255,255,0.35)"; x.beginPath(); x.ellipse(110, 55, 96, 38, 0, 0, 7); x.fill();
        x.fillStyle = "rgba(60,30,40,0.14)"; x.beginPath(); x.ellipse(110, 58, 86, 30, 0, 0, 7); x.fill();
        x.setLineDash([10, 9]); x.strokeStyle = "rgba(255,255,255,0.8)"; x.lineWidth = 5; x.beginPath(); x.ellipse(110, 55, 96, 38, 0, 0, 7); x.stroke();
        return c;
    }

    // ------------------------------------------------------------------ cámara y sello

    function camara() {
        var c = mk(340, 600), x = c.getContext("2d");
        x.fillStyle = "rgba(20,12,20,0.28)"; x.beginPath(); x.ellipse(170, 584, 150, 18, 0, 0, 7); x.fill();
        x.strokeStyle = "#3b3b48"; x.lineWidth = 16; x.lineCap = "round";
        x.beginPath(); x.moveTo(170, 330); x.lineTo(50, 580); x.moveTo(170, 330); x.lineTo(290, 580); x.moveTo(170, 330); x.lineTo(170, 560); x.stroke();
        x.strokeStyle = "#62627a"; x.lineWidth = 6; x.beginPath(); x.moveTo(166, 330); x.lineTo(46, 580); x.moveTo(166, 330); x.lineTo(286, 580); x.stroke();
        x.fillStyle = "#4b4b5a"; rr(x, 140, 300, 60, 40, 8); x.fill(); contorno(x, 3);
        // cuerpo
        x.fillStyle = lin(x, 0, 120, 0, 310, [[0, "#6b6f86"], [1, "#3a3d52"]]); rr(x, 30, 130, 280, 180, 28); x.fill(); contorno(x, 5, "rgba(20,20,30,0.8)");
        x.fillStyle = "#e0c15a"; rr(x, 30, 150, 280, 26, 4); x.fill();
        x.fillStyle = "#c0392b"; x.beginPath(); x.arc(270, 118, 18, 0, 7); x.fill(); contorno(x, 3); x.fillStyle = "rgba(255,255,255,0.4)"; x.beginPath(); x.arc(264, 112, 6, 0, 7); x.fill();
        // flash
        x.fillStyle = "#fff9c4"; rr(x, 52, 98, 76, 40, 8); x.fill(); contorno(x, 3, "rgba(120,100,30,0.7)");
        // lente
        x.fillStyle = "#1c1c28"; x.beginPath(); x.arc(170, 232, 76, 0, 7); x.fill(); contorno(x, 5, "rgba(10,10,20,0.9)");
        x.fillStyle = rad(x, 170, 232, 8, 62, [[0, "#9fd8ff"], [0.5, "#2a6fb8"], [1, "#12254a"]]); x.beginPath(); x.arc(170, 232, 62, 0, 7); x.fill();
        x.fillStyle = "rgba(255,255,255,0.55)"; x.beginPath(); x.ellipse(148, 208, 18, 11, -0.6, 0, 7); x.fill();
        return c;
    }

    var SELLOS = { rojo: ["#ff6b6b", "#c92a2a"], azul: ["#4dabf7", "#1864ab"], verde: ["#69db7c", "#2b8a3e"] };
    function sello(col) {
        var P = SELLOS[col] || SELLOS.rojo, c = mk(220, 320), x = c.getContext("2d");
        x.fillStyle = "rgba(20,12,20,0.22)"; x.beginPath(); x.ellipse(110, 304, 80, 12, 0, 0, 7); x.fill();
        // base de goma
        x.fillStyle = lin(x, 0, 220, 0, 300, [[0, P[0]], [1, P[1]]]); rr(x, 20, 218, 180, 80, 20); x.fill(); contorno(x, 5, "rgba(40,20,20,0.7)");
        x.fillStyle = "rgba(255,255,255,0.4)"; rr(x, 32, 226, 156, 14, 7); x.fill();
        x.fillStyle = "#fff"; estrella5(x, 110, 268, 22, 10); x.fill(); contorno(x, 3, "rgba(40,20,20,0.5)");
        // cuello y mango
        x.fillStyle = lin(x, 0, 150, 0, 224, [[0, "#d7d7e0"], [1, "#8d8da0"]]); rr(x, 78, 150, 64, 76, 10); x.fill(); contorno(x, 4, "rgba(40,40,60,0.7)");
        x.fillStyle = lin(x, 0, 14, 0, 160, [[0, "#c88b52"], [1, "#8a5528"]]); rr(x, 50, 14, 120, 150, 54); x.fill(); contorno(x, 5, "rgba(50,24,8,0.75)");
        x.fillStyle = "rgba(255,255,255,0.3)"; rr(x, 64, 28, 28, 90, 14); x.fill();
        return c;
    }
    function tintero(col) {
        var P = SELLOS[col] || SELLOS.rojo, c = mk(300, 120), x = c.getContext("2d");
        x.fillStyle = "rgba(20,12,20,0.25)"; x.beginPath(); x.ellipse(150, 100, 130, 14, 0, 0, 7); x.fill();
        x.fillStyle = lin(x, 0, 24, 0, 100, [[0, "#b9814f"], [1, "#7a4a28"]]); rr(x, 10, 24, 280, 74, 22); x.fill(); contorno(x, 4, "rgba(50,24,8,0.75)");
        x.fillStyle = lin(x, 0, 34, 0, 80, [[0, P[0]], [1, P[1]]]); rr(x, 28, 34, 244, 44, 14); x.fill(); contorno(x, 3, "rgba(40,20,20,0.5)");
        x.fillStyle = "rgba(255,255,255,0.4)"; rr(x, 44, 40, 150, 10, 5); x.fill();
        return c;
    }
    function marca(col) {
        var P = SELLOS[col] || SELLOS.rojo, c = mk(320, 320), x = c.getContext("2d");
        x.translate(160, 160);
        x.beginPath();
        for (var i = 0; i < 28; i++) { var a = i / 28 * Math.PI * 2, rd = i % 2 ? 128 : 150; x.lineTo(Math.cos(a) * rd, Math.sin(a) * rd); }
        x.closePath(); x.fillStyle = "rgba(255,255,255,0.16)"; x.fill(); x.lineWidth = 9; x.strokeStyle = P[1]; x.lineJoin = "round"; x.stroke();
        x.beginPath(); x.arc(0, 0, 108, 0, 7); x.lineWidth = 5; x.stroke();
        x.fillStyle = P[1]; x.textAlign = "center"; x.textBaseline = "middle"; x.font = fuente(58); x.fillText("¡NUEVO!", 0, 6);
        x.fillStyle = P[0]; estrella5(x, 0, -62, 20, 9); x.fill(); estrella5(x, -50, 64, 13, 6); x.fill(); estrella5(x, 50, 64, 13, 6); x.fill();
        return c;
    }
    function visto() {
        var c = mk(96, 96), x = c.getContext("2d");
        x.fillStyle = "#fff"; x.beginPath(); x.arc(48, 48, 40, 0, 7); x.fill(); contorno(x, 5, "rgba(30,100,50,0.9)");
        x.fillStyle = "#51cf66"; x.beginPath(); x.arc(48, 48, 32, 0, 7); x.fill();
        x.strokeStyle = "#fff"; x.lineWidth = 10; x.lineCap = "round"; x.lineJoin = "round"; x.beginPath(); x.moveTo(30, 50); x.lineTo(43, 63); x.lineTo(68, 34); x.stroke();
        return c;
    }

    // ------------------------------------------------------------------ brillos

    function glow() { var c = mk(128, 128), x = c.getContext("2d"); x.fillStyle = rad(x, 64, 64, 0, 64, [[0, "rgba(255,255,255,1)"], [0.35, "rgba(255,255,255,0.55)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(0, 0, 128, 128); return c; }
    function aro() { var c = mk(128, 128), x = c.getContext("2d"); x.strokeStyle = "#fff"; x.lineWidth = 8; x.beginPath(); x.arc(64, 64, 54, 0, 7); x.stroke(); x.strokeStyle = "rgba(255,255,255,0.4)"; x.lineWidth = 16; x.beginPath(); x.arc(64, 64, 54, 0, 7); x.stroke(); return c; }
    function sparkle() {
        var c = mk(64, 64), x = c.getContext("2d");
        x.fillStyle = rad(x, 32, 32, 0, 32, [[0, "rgba(255,255,255,1)"], [0.3, "rgba(255,255,255,0.5)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(0, 0, 64, 64);
        x.fillStyle = "#fff"; x.beginPath(); x.moveTo(32, 2); x.quadraticCurveTo(34, 30, 62, 32); x.quadraticCurveTo(34, 34, 32, 62); x.quadraticCurveTo(30, 34, 2, 32); x.quadraticCurveTo(30, 30, 32, 2); x.fill();
        return c;
    }
    function mota() { var c = mk(16, 16), x = c.getContext("2d"); x.fillStyle = rad(x, 8, 8, 0, 8, [[0, "rgba(255,255,255,1)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(0, 0, 16, 16); return c; }
    function punto() { var c = mk(4, 4), x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, 4, 4); return c; }
    function negro() { var c = mk(4, 4), x = c.getContext("2d"); x.fillStyle = "#000"; x.fillRect(0, 0, 4, 4); return c; }
    function nube() {
        var c = mk(260, 120), x = c.getContext("2d");
        x.fillStyle = "rgba(255,255,255,0.95)"; x.beginPath(); [[60, 70, 44], [110, 50, 50], [165, 66, 46], [205, 80, 34], [110, 84, 52]].forEach(function (p) { x.moveTo(p[0] + p[2], p[1]); x.arc(p[0], p[1], p[2], 0, 7); }); x.fill();
        return c;
    }
    function estrellaDorada() { var c = mk(80, 80), x = c.getContext("2d"); x.fillStyle = lin(x, 0, 10, 0, 70, [[0, "#ffe27a"], [1, "#f2a516"]]); estrella5(x, 40, 42, 34, 15); x.fill(); contorno(x, 4, "rgba(120,60,10,0.75)"); return c; }
    function estrellaVacia() { var c = mk(80, 80), x = c.getContext("2d"); x.fillStyle = "rgba(40,30,60,0.55)"; estrella5(x, 40, 42, 34, 15); x.fill(); contorno(x, 4, "rgba(255,255,255,0.4)"); return c; }

    /** Tarjeta polaroid del álbum final: papel blanco con ventana gris donde se coloca el visitante. */
    function tarjeta() {
        var c = mk(260, 310), x = c.getContext("2d");
        x.shadowColor = "rgba(0,0,0,0.4)"; x.shadowBlur = 16; x.shadowOffsetY = 8;
        x.fillStyle = "#fffdf5"; rr(x, 12, 8, 236, 286, 10); x.fill(); x.shadowColor = "transparent"; contorno(x, 3, "rgba(120,100,80,0.45)");
        x.fillStyle = lin(x, 0, 28, 0, 238, [[0, "#fff1c9"], [1, "#ffd9a0"]]); rr(x, 30, 28, 200, 200, 6); x.fill();
        x.fillStyle = "#ffc933"; estrella5(x, 130, 266, 14, 6); x.fill();
        return c;
    }
    /** Página del álbum mágico: panel morado con listón dorado. */
    function album() {
        var W = 1300, H = 640, c = mk(W, H), x = c.getContext("2d");
        x.fillStyle = lin(x, 0, 0, 0, H, [[0, "rgba(70,36,100,0.94)"], [1, "rgba(34,16,64,0.96)"]]); rr(x, 0, 0, W, H, 34); x.fill(); contorno(x, 8, "#e2b53f");
        x.fillStyle = "rgba(255,255,255,0.07)"; for (var i = 0; i < 30; i++) { estrella5(x, 40 + (i * 163) % (W - 80), 60 + (i * 97) % (H - 120), 7, 3); x.fill(); }
        x.fillStyle = lin(x, 0, 0, 0, 70, [[0, "#f3d46a"], [1, "#b8861f"]]); rr(x, 360, -14, 580, 78, 16); x.fill(); contorno(x, 4, "rgba(90,50,10,0.6)");
        x.fillStyle = "#5a2d0c"; x.textAlign = "center"; x.textBaseline = "middle"; x.font = fuente(40); x.fillText("MI ÁLBUM MÁGICO", 650, 28);
        return c;
    }

    // ------------------------------------------------------------------ nieblas del revelado (opacas) y pincel

    function niebla(tipo, w, h) {
        var c = mk(w, h), x = c.getContext("2d"), r = semilla(tipo === "vapor" ? 3 : tipo === "escarcha" ? 7 : tipo === "papel" ? 11 : 17), i;
        if (tipo === "escarcha") {
            x.fillStyle = lin(x, 0, 0, w, h, [[0, "#e3f6ff"], [0.5, "#c3e6f8"], [1, "#a9d5ee"]]); x.fillRect(0, 0, w, h);
            x.strokeStyle = "rgba(255,255,255,0.8)"; x.lineCap = "round";
            for (i = 0; i < 70; i++) {
                var cx = r() * w, cy = r() * h, rd = 10 + r() * 26;
                x.lineWidth = 1.5 + r() * 1.5;
                for (var k = 0; k < 6; k++) { var a = k * Math.PI / 3 + r() * 0.2; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * rd, cy + Math.sin(a) * rd); x.stroke(); x.beginPath(); x.moveTo(cx + Math.cos(a) * rd * 0.6, cy + Math.sin(a) * rd * 0.6); x.lineTo(cx + Math.cos(a + 0.6) * rd * 0.85, cy + Math.sin(a + 0.6) * rd * 0.85); x.stroke(); }
            }
            for (i = 0; i < 160; i++) { x.fillStyle = "rgba(255,255,255," + (0.3 + r() * 0.5) + ")"; x.beginPath(); x.arc(r() * w, r() * h, 1 + r() * 2.4, 0, 7); x.fill(); }
        } else if (tipo === "papel") {
            x.fillStyle = lin(x, 0, 0, w, h, [[0, "#d4aa72"], [1, "#b98a50"]]); x.fillRect(0, 0, w, h);
            for (i = 0; i < 300; i++) { x.strokeStyle = "rgba(90,55,20," + (0.08 + r() * 0.16) + ")"; x.lineWidth = 1 + r() * 1.5; var px = r() * w, py = r() * h; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (r() - 0.5) * 36, py + (r() - 0.5) * 8); x.stroke(); }
            x.fillStyle = "rgba(255,255,255,0.12)"; for (i = 0; i < 14; i++) { x.fillRect(r() * w, r() * h, 40 + r() * 80, 4); }
            x.fillStyle = "rgba(90,50,20,0.38)"; x.textAlign = "center"; x.textBaseline = "middle"; x.font = fuente(Math.round(h * 0.2)); x.fillText("¡FROTA!", w / 2, h / 2);
            x.fillStyle = "rgba(240,220,160,0.85)"; [[0, 0], [w, 0], [0, h], [w, h]].forEach(function (p) { x.save(); x.translate(p[0], p[1]); x.rotate(p[0] ? (p[1] ? -0.75 : 0.75) : (p[1] ? 0.75 : -0.75)); x.fillRect(-34, -9, 68, 18); x.restore(); });
        } else if (tipo === "purpurina") {
            x.fillStyle = lin(x, 0, 0, w, h, [[0, "#3c2a78"], [0.5, "#5a3ca8"], [1, "#2e2060"]]); x.fillRect(0, 0, w, h);
            for (i = 0; i < 18; i++) { x.fillStyle = rad(x, r() * w, r() * h, 0, 60, [[0, "rgba(180,140,255,0.4)"], [1, "rgba(180,140,255,0)"]]); x.fillRect(0, 0, w, h); }
            var cols = ["#ffd43b", "#ff8fb1", "#74c0fc", "#b197fc", "#fff"];
            for (i = 0; i < 700; i++) { x.fillStyle = cols[i % cols.length]; x.globalAlpha = 0.4 + r() * 0.6; x.fillRect(r() * w, r() * h, 2 + r() * 3, 2 + r() * 3); }
            x.globalAlpha = 1;
            for (i = 0; i < 22; i++) { x.fillStyle = "rgba(255,255,255," + (0.5 + r() * 0.4) + ")"; estrella5(x, r() * w, r() * h, 5 + r() * 8, 2); x.fill(); }
        } else {   // vapor
            x.fillStyle = lin(x, 0, 0, 0, h, [[0, "#eef6ff"], [1, "#cfe3f6"]]); x.fillRect(0, 0, w, h);
            for (i = 0; i < 70; i++) { var rx = r() * w, ry = r() * h, rd2 = 40 + r() * 90; x.fillStyle = rad(x, rx, ry, 0, rd2, [[0, "rgba(255,255,255," + (0.35 + r() * 0.3) + ")"], [1, "rgba(255,255,255,0)"]]); x.fillRect(rx - rd2, ry - rd2, rd2 * 2, rd2 * 2); }
            for (i = 0; i < 46; i++) {
                var gx = r() * w, gy = r() * h, gr = 2 + r() * 5;
                x.fillStyle = "rgba(120,170,215,0.45)"; x.beginPath(); x.ellipse(gx, gy, gr, gr * 1.3, 0, 0, 7); x.fill();
                x.fillStyle = "rgba(255,255,255,0.8)"; x.beginPath(); x.arc(gx - gr * 0.3, gy - gr * 0.4, gr * 0.35, 0, 7); x.fill();
            }
        }
        return c;
    }
    function pincel() {
        var c = mk(96, 96), x = c.getContext("2d");
        x.fillStyle = rad(x, 48, 48, 0, 48, [[0, "rgba(0,0,0,1)"], [0.6, "rgba(0,0,0,0.95)"], [1, "rgba(0,0,0,0)"]]); x.fillRect(0, 0, 96, 96);
        return c;
    }

    // ------------------------------------------------------------------ catálogo de texturas

    var COMUNES = {
        glow: glow, aro: aro, sparkle: sparkle, mota: mota, punto: punto, negro: negro, nube: nube, puesto: puesto, camara: camara, visto: visto,
        estrellaDorada: estrellaDorada, estrellaVacia: estrellaVacia, tarjeta: tarjeta, album: album,
        sello_rojo: function () { return sello("rojo"); }, sello_azul: function () { return sello("azul"); }, sello_verde: function () { return sello("verde"); },
        tintero_rojo: function () { return tintero("rojo"); }, tintero_azul: function () { return tintero("azul"); }, tintero_verde: function () { return tintero("verde"); },
        marca_rojo: function () { return marca("rojo"); }, marca_azul: function () { return marca("azul"); }, marca_verde: function () { return marca("verde"); },
        pincel: pincel
    };
    var TEMAS = { estudio: fondoEstudio, cielo: fondoCielo, detective: fondoDetective };

    function claves(tema) { return Object.keys(COMUNES).concat(["fondo", "papel"]); }

    function lienzo(clave, o) {
        o = o || {};
        var tema = o.tema || "estudio";
        if (clave === "fondo") { var c = mk(OW, OH), x = c.getContext("2d"); hacerFondo(TEMAS[tema] || fondoEstudio)(x); return c; }
        if (clave === "papel") return papel(tema);
        if (COMUNES[clave]) return COMUNES[clave]();
        var m = /^marco_(\w+)$/.exec(clave);
        if (m) return marco(m[1]);
        return mk(4, 4);
    }

    global.GraficosEstrella = { OX: OX, OY: OY, OW: OW, OH: OH, VENTANA: VENTANA, PALETAS: PALETAS, claves: claves, lienzo: lienzo, niebla: niebla, pincel: pincel };
})(window);
