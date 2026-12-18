/**
 * ArteNuevo — arte propio de «¿Qué Objeto Nuevo Apareció?» (La repisa del detective), dibujado con canvas 2D y horneado en texturas.
 *
 * Tres escenarios con repisa de dos tablas (el despacho del detective, la juguetería de noche y la casa del árbol), la estrella dorada
 * (el visitante especial) y las medidas de la repisa. El lienzo del fondo es más grande que el mundo de 1600 × 900 (sobrepasa OX, OY).
 *
 *   ArteNuevo.fondo(tema)   → canvas 2200 × 1400 del escenario (despacho | jugueteria | arbol)
 *   ArteNuevo.estrella()    → canvas 256 × 256 de la estrella dorada con carita
 *   ArteNuevo.REPISA        → { arriba, abajo, x0, x1, grosor }: y de la superficie de cada tabla y su largo
 *   ArteNuevo.TEMAS         → ids de los escenarios
 */
(function (global) {
    "use strict";

    var OX = -300, OY = -250, OW = 2200, OH = 1400;
    var REPISA = { arriba: 468, abajo: 748, x0: 150, x1: 1450, grosor: 28 };
    var TEMAS = ["despacho", "jugueteria", "arbol"];

    function mk(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
    function lin(ctx, x0, y0, x1, y1, stops) { var g = ctx.createLinearGradient(x0, y0, x1, y1); stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g; }
    function rad(ctx, x, y, r0, r1, stops) { var g = ctx.createRadialGradient(x, y, r0, x, y, r1); stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g; }
    function rr(ctx, x, y, w, h, r) {
        ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    }
    function semilla(n) { var s = n || 1; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
    function estrella5(ctx, x, y, r, r2) {
        ctx.beginPath();
        for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? (r2 || r * 0.45) : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
        ctx.closePath();
    }
    function viñeta(ctx, op) {
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = rad(ctx, OW / 2, OH / 2 - 60, OH * 0.3, OW * 0.62, [[0, "rgba(0,0,0,0)"], [1, "rgba(10,6,24," + op + ")"]]);
        ctx.fillRect(0, 0, OW, OH); ctx.restore();
    }

    /** Una tabla de la repisa con sus soportes; el estilo cambia con el escenario. */
    function tabla(ctx, y, e) {
        var x0 = REPISA.x0, x1 = REPISA.x1, g = REPISA.grosor;
        ctx.save();
        ctx.fillStyle = "rgba(0,0,0,0.28)"; rr(ctx, x0 + 10, y + g + 6, x1 - x0 - 20, 30, 14); ctx.fill();            // sombra sobre la pared
        ctx.fillStyle = lin(ctx, 0, y, 0, y + g, [[0, e.c0], [1, e.c1]]); rr(ctx, x0, y, x1 - x0, g, e.r); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.28)"; rr(ctx, x0 + 6, y + 3, x1 - x0 - 12, 5, 3); ctx.fill();               // brillo del borde
        ctx.strokeStyle = e.raya; ctx.lineWidth = 2; ctx.lineCap = "round";
        for (var i = 0; i < 6; i++) { var yy = y + 8 + (i % 3) * 6, xx = x0 + 60 + i * 210; ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx + 90, yy + (i % 2 ? 1 : -1)); ctx.stroke(); }
        [x0 + 120, x1 - 120].forEach(function (bx) {                                                                  // soportes en escuadra
            ctx.fillStyle = e.soporte; ctx.beginPath(); ctx.moveTo(bx - 14, y + g); ctx.lineTo(bx + 14, y + g); ctx.lineTo(bx + 14, y + g + 70); ctx.quadraticCurveTo(bx + 14, y + g + 30, bx - 40, y + g + 8); ctx.closePath(); ctx.fill();
            ctx.fillStyle = e.tornillo; ctx.beginPath(); ctx.arc(bx, y + g + 12, 4, 0, 7); ctx.fill();
        });
        ctx.restore();
    }

    // ------------------------------------------------------------------ 1. el despacho del detective (noche con lluvia)
    function fondoDespacho(ctx) {
        var X0 = OX, X1 = OX + OW, Y1 = OY + OH, i, r = semilla(7);
        ctx.fillStyle = lin(ctx, 0, OY, 0, 800, [[0, "#1d2c3d"], [1, "#2a3d52"]]); ctx.fillRect(X0, OY, OW, Y1 - OY);
        // empapelado con rombos tenues
        ctx.strokeStyle = "rgba(255,255,255,0.045)"; ctx.lineWidth = 3;
        for (i = -10; i < 40; i++) { ctx.beginPath(); ctx.moveTo(X0 + i * 90, OY); ctx.lineTo(X0 + i * 90 + 900, Y1); ctx.stroke(); ctx.beginPath(); ctx.moveTo(X0 + i * 90 + 900, OY); ctx.lineTo(X0 + i * 90, Y1); ctx.stroke(); }
        // zócalo de madera
        ctx.fillStyle = lin(ctx, 0, 800, 0, 900, [[0, "#4a2f1e"], [1, "#2e1c12"]]); ctx.fillRect(X0, 800, OW, 140);
        ctx.fillStyle = "rgba(255,210,150,0.22)"; ctx.fillRect(X0, 800, OW, 5);
        for (i = 0; i < 24; i++) { ctx.fillStyle = "rgba(0,0,0,0.18)"; ctx.fillRect(X0 + 40 + i * 110, 812, 5, 110); }
        // ventana con luna (derecha)
        var wx = 1180, wy = 48, ww = 290, wh = 250;
        ctx.fillStyle = "#3c2616"; rr(ctx, wx - 16, wy - 16, ww + 32, wh + 32, 12); ctx.fill();
        ctx.fillStyle = lin(ctx, 0, wy, 0, wy + wh, [[0, "#0d1530"], [1, "#27407a"]]); ctx.fillRect(wx, wy, ww, wh);
        ctx.fillStyle = "#fff6c9"; ctx.beginPath(); ctx.arc(wx + 200, wy + 70, 38, 0, 7); ctx.fill();
        ctx.fillStyle = "#27407a"; ctx.beginPath(); ctx.arc(wx + 218, wy + 62, 34, 0, 7); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.8)"; for (i = 0; i < 16; i++) { ctx.fillRect(wx + 12 + r() * 260, wy + 10 + r() * 150, 3, 3); }
        ctx.fillStyle = "#101a38"; for (i = 0; i < 6; i++) { ctx.fillRect(wx + i * 52, wy + wh - 70 - (i % 3) * 22, 40, 90); }       // siluetas de edificios
        ctx.fillStyle = "#3c2616"; ctx.fillRect(wx + ww / 2 - 5, wy, 10, wh); ctx.fillRect(wx, wy + wh / 2 - 5, ww, 10);
        ctx.fillStyle = "#4a3020"; rr(ctx, wx - 26, wy + wh + 14, ww + 52, 16, 6); ctx.fill();
        // cuadros: un mapa de la ciudad con chinchetas y un diploma
        ctx.fillStyle = "#e9dcb4"; rr(ctx, 210, 70, 300, 200, 6); ctx.fill();
        ctx.strokeStyle = "#8a6a3c"; ctx.lineWidth = 8; rr(ctx, 210, 70, 300, 200, 6); ctx.stroke();
        ctx.strokeStyle = "rgba(120,90,50,0.55)"; ctx.lineWidth = 3;
        for (i = 0; i < 7; i++) { ctx.beginPath(); ctx.moveTo(230 + i * 42, 90); ctx.lineTo(240 + i * 40 + (i % 2) * 20, 250); ctx.stroke(); }
        for (i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(228, 112 + i * 38); ctx.lineTo(492, 124 + i * 36); ctx.stroke(); }
        ctx.fillStyle = "#d83a3a"; [[300, 150], [420, 210], [360, 110]].forEach(function (p) { ctx.beginPath(); ctx.arc(p[0], p[1], 9, 0, 7); ctx.fill(); });
        ctx.strokeStyle = "#d83a3a"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(300, 150); ctx.lineTo(360, 110); ctx.lineTo(420, 210); ctx.stroke();
        ctx.fillStyle = "#c9a45a"; rr(ctx, 640, 90, 150, 110, 6); ctx.fill(); ctx.fillStyle = "#f4ecd2"; ctx.fillRect(652, 102, 126, 86);
        ctx.fillStyle = "#b8323a"; ctx.beginPath(); ctx.arc(715, 150, 18, 0, 7); ctx.fill();
        // las dos tablas
        var E = { c0: "#8b5a34", c1: "#5e3a20", raya: "rgba(40,20,10,0.35)", soporte: "#b88a3a", tornillo: "#efd48a", r: 8 };
        tabla(ctx, REPISA.arriba, E); tabla(ctx, REPISA.abajo, E);
        // escritorio al fondo con lupa y lámpara
        ctx.fillStyle = lin(ctx, 0, 870, 0, Y1, [[0, "#6b4226"], [1, "#3e2514"]]); ctx.fillRect(X0, 870, OW, Y1 - 870);
        ctx.fillStyle = "rgba(255,225,170,0.3)"; ctx.fillRect(X0, 870, OW, 4);
        ctx.strokeStyle = "rgba(0,0,0,0.22)"; ctx.lineWidth = 3; for (i = 0; i < 14; i++) { ctx.beginPath(); ctx.moveTo(X0, 900 + i * 40); ctx.lineTo(X1, 900 + i * 40 + (i % 2 ? 4 : -4)); ctx.stroke(); }
        ctx.strokeStyle = "#7a5530"; ctx.lineWidth = 12; ctx.beginPath(); ctx.arc(250, 905, 34, 0, 7); ctx.stroke();                   // lupa
        ctx.fillStyle = "rgba(180,225,255,0.3)"; ctx.beginPath(); ctx.arc(250, 905, 28, 0, 7); ctx.fill();
        ctx.strokeStyle = "#5b3d22"; ctx.lineWidth = 14; ctx.beginPath(); ctx.moveTo(276, 930); ctx.lineTo(330, 985); ctx.stroke();
        ctx.fillStyle = "#e8e0c6"; ctx.save(); ctx.translate(1230, 930); ctx.rotate(-0.08); ctx.fillRect(0, 0, 150, 100); ctx.restore();          // papeles
        ctx.fillStyle = "#cfc6a8"; ctx.save(); ctx.translate(1260, 920); ctx.rotate(0.1); ctx.fillRect(0, 0, 150, 100); ctx.restore();
    }

    // ------------------------------------------------------------------ 2. la juguetería de noche
    function fondoJugueteria(ctx) {
        var X0 = OX, X1 = OX + OW, Y1 = OY + OH, i, j, r = semilla(21);
        ctx.fillStyle = lin(ctx, 0, OY, 0, 860, [[0, "#3a2a6e"], [1, "#6a4a9e"]]); ctx.fillRect(X0, OY, OW, Y1 - OY);
        // papel tapiz de estrellitas y lunas
        for (j = 0; j < 12; j++) for (i = 0; i < 26; i++) {
            var px = X0 + i * 90 + (j % 2) * 45, py = OY + j * 80;
            ctx.fillStyle = (i + j) % 3 ? "rgba(255,230,140,0.12)" : "rgba(255,160,220,0.12)";
            if ((i + j) % 4 === 0) { ctx.beginPath(); ctx.arc(px, py, 11, 0, 7); ctx.fill(); ctx.fillStyle = "#4a3a8a"; ctx.beginPath(); ctx.arc(px + 6, py - 3, 10, 0, 7); ctx.fill(); }
            else { estrella5(ctx, px, py, 11, 5); ctx.fill(); }
        }
        // guirnalda de luces que cruza el techo (las bombillitas parpadean en escena.js)
        ctx.strokeStyle = "#241a40"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(X0, 70);
        for (i = 0; i <= 11; i++) ctx.quadraticCurveTo(X0 + (i + 0.5) * 200, 150, X0 + (i + 1) * 200, 70);
        ctx.stroke();
        // zócalo y piso de tablas pintadas
        ctx.fillStyle = lin(ctx, 0, 800, 0, Y1, [[0, "#f2c9a0"], [1, "#d89a6a"]]); ctx.fillRect(X0, 800, OW, Y1 - 800);
        ctx.strokeStyle = "rgba(120,60,30,0.3)"; ctx.lineWidth = 3;
        for (i = 0; i < 30; i++) { ctx.beginPath(); ctx.moveTo(X0 + i * 80, 800); ctx.lineTo(X0 - 300 + i * 150, Y1); ctx.stroke(); }
        ctx.fillStyle = "#fff4d6"; ctx.fillRect(X0, 792, OW, 14); ctx.fillStyle = "rgba(0,0,0,0.12)"; ctx.fillRect(X0, 806, OW, 10);
        // tabla de la repisa: blanca con festón
        var E = { c0: "#fff6e6", c1: "#e8d6b8", raya: "rgba(150,110,70,0.22)", soporte: "#ff8fb8", tornillo: "#fff", r: 14 };
        tabla(ctx, REPISA.arriba, E); tabla(ctx, REPISA.abajo, E);
        ctx.fillStyle = "#ff8fb8";
        [REPISA.arriba, REPISA.abajo].forEach(function (y) { for (var q = 0; q < 33; q++) { ctx.beginPath(); ctx.arc(REPISA.x0 + 16 + q * 40, y + REPISA.grosor + 4, 12, 0, Math.PI); ctx.fill(); } });
        // cartel de la tienda arriba a la izquierda y un tren de juguete en el piso
        ctx.fillStyle = "#ffcf5c"; rr(ctx, 210, 150, 300, 90, 20); ctx.fill(); ctx.strokeStyle = "#a8641c"; ctx.lineWidth = 7; rr(ctx, 210, 150, 300, 90, 20); ctx.stroke();
        ctx.fillStyle = "#a8641c"; ctx.font = "800 46px Fredoka, Arial Rounded MT Bold, Arial"; ctx.textAlign = "center"; ctx.fillText("JUGUETES", 360, 212);
        ctx.fillStyle = "#e5303b"; rr(ctx, 1180, 840, 120, 56, 10); ctx.fill(); ctx.fillStyle = "#2f6fe0"; rr(ctx, 1310, 850, 96, 46, 10); ctx.fill(); ctx.fillStyle = "#ffd21f"; rr(ctx, 1416, 856, 80, 40, 10); ctx.fill();
        ctx.fillStyle = "#333"; [1210, 1280, 1340, 1390, 1450].forEach(function (cx) { ctx.beginPath(); ctx.arc(cx, 900, 15, 0, 7); ctx.fill(); });
        // bloques con letras
        [["A", 240, "#35b44a"], ["B", 330, "#ff8a1c"], ["C", 285, "#5cc8f5"]].forEach(function (b, k) {
            var y = k === 2 ? 842 : 898; ctx.fillStyle = b[2]; rr(ctx, b[1], y, 78, 78, 8); ctx.fill(); ctx.fillStyle = "#fff"; ctx.font = "800 52px Fredoka, Arial"; ctx.fillText(b[0], b[1] + 39, y + 56);
        });
        void r; void Y1;
    }

    // ------------------------------------------------------------------ 3. la casa del árbol (noche de luciérnagas)
    function fondoArbol(ctx) {
        var X0 = OX, X1 = OX + OW, Y1 = OY + OH, i, r = semilla(41);
        ctx.fillStyle = lin(ctx, 0, OY, 0, Y1, [[0, "#6b4a2a"], [1, "#4a301a"]]); ctx.fillRect(X0, OY, OW, Y1 - OY);
        // tablones verticales con vetas y nudos
        for (i = 0; i < 28; i++) {
            var x = X0 + i * 86, tono = i % 2 ? "rgba(0,0,0,0.1)" : "rgba(255,200,120,0.07)";
            ctx.fillStyle = tono; ctx.fillRect(x, OY, 86, OH);
            ctx.fillStyle = "rgba(20,10,0,0.55)"; ctx.fillRect(x, OY, 4, OH);
            ctx.strokeStyle = "rgba(30,15,5,0.22)"; ctx.lineWidth = 2;
            for (var q = 0; q < 5; q++) { ctx.beginPath(); ctx.moveTo(x + 14 + q * 14, OY); ctx.bezierCurveTo(x + 24 + q * 14, 300, x + 6 + q * 14, 600, x + 18 + q * 14, Y1); ctx.stroke(); }
            if (r() > 0.6) { var ny = 100 + r() * 700; ctx.fillStyle = "rgba(30,15,5,0.4)"; ctx.beginPath(); ctx.ellipse(x + 43, ny, 12, 18, 0, 0, 7); ctx.fill(); ctx.strokeStyle = "rgba(30,15,5,0.4)"; ctx.beginPath(); ctx.ellipse(x + 43, ny, 20, 28, 0, 0, 7); ctx.stroke(); }
        }
        // ventana redonda (ojo de buey) con el bosque nocturno y la luna
        var cx = 1290, cy = 175, R = 118;
        ctx.fillStyle = "#2c1a0c"; ctx.beginPath(); ctx.arc(cx, cy, R + 20, 0, 7); ctx.fill();
        ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.clip();
        ctx.fillStyle = lin(ctx, 0, cy - R, 0, cy + R, [[0, "#102a52"], [1, "#2b5a6a"]]); ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
        ctx.fillStyle = "#fff6c9"; ctx.beginPath(); ctx.arc(cx - 40, cy - 40, 30, 0, 7); ctx.fill();
        ctx.fillStyle = "#0b2a22"; for (i = 0; i < 7; i++) { ctx.beginPath(); ctx.moveTo(cx - R + i * 36, cy + R); ctx.lineTo(cx - R + i * 36 + 20, cy + 10 - (i % 3) * 25); ctx.lineTo(cx - R + i * 36 + 40, cy + R); ctx.fill(); }
        ctx.restore();
        ctx.strokeStyle = "#8a5a2c"; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(cx, cy, R + 6, 0, 7); ctx.stroke();
        ctx.fillStyle = "#8a5a2c"; ctx.fillRect(cx - 5, cy - R, 10, R * 2); ctx.fillRect(cx - R, cy - 5, R * 2, 10);
        // banderines y una linterna colgada
        ctx.strokeStyle = "#2c1a0c"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(190, 90); ctx.quadraticCurveTo(480, 190, 800, 90); ctx.stroke();
        ["#e5303b", "#ffd21f", "#35b44a", "#5cc8f5", "#ff7eb8", "#ff8a1c", "#8d4fd8"].forEach(function (c, k) {
            var t = (k + 0.7) / 7.4, bx = 190 + t * 610, by = 90 + Math.sin(t * Math.PI) * 78 - 4;
            ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(bx - 20, by); ctx.lineTo(bx + 20, by + 2); ctx.lineTo(bx, by + 52); ctx.closePath(); ctx.fill();
        });
        // las tablas con sogas
        var E = { c0: "#a8763e", c1: "#6e4724", raya: "rgba(30,15,5,0.4)", soporte: "#3e2614", tornillo: "#c9a45a", r: 5 };
        tabla(ctx, REPISA.arriba, E); tabla(ctx, REPISA.abajo, E);
        ctx.strokeStyle = "#d8c08a"; ctx.lineWidth = 7; ctx.lineCap = "round";
        [REPISA.x0 + 40, REPISA.x1 - 40].forEach(function (rx) { [REPISA.arriba, REPISA.abajo].forEach(function (y) { ctx.beginPath(); ctx.moveTo(rx, y - 4); ctx.lineTo(rx, y + REPISA.grosor + 8); ctx.stroke(); for (var q = 0; q < 4; q++) { ctx.beginPath(); ctx.moveTo(rx - 7, y + q * 8); ctx.lineTo(rx + 7, y + q * 8 + 5); ctx.stroke(); } }); });
        // piso de tablas, cojín y una brújula
        ctx.fillStyle = lin(ctx, 0, 800, 0, Y1, [[0, "#4e3118"], [1, "#2e1c0e"]]); ctx.fillRect(X0, 800, OW, Y1 - 800);
        ctx.fillStyle = "rgba(255,200,120,0.18)"; ctx.fillRect(X0, 800, OW, 5);
        ctx.strokeStyle = "rgba(0,0,0,0.3)"; ctx.lineWidth = 3; for (i = 0; i < 12; i++) { ctx.beginPath(); ctx.moveTo(X0, 830 + i * 42); ctx.lineTo(X1, 830 + i * 42); ctx.stroke(); }
        ctx.fillStyle = "#c8403a"; rr(ctx, 1150, 850, 210, 70, 30); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,0.25)"; rr(ctx, 1170, 858, 120, 16, 8); ctx.fill();
        ctx.fillStyle = "#d9b24a"; ctx.beginPath(); ctx.arc(260, 900, 46, 0, 7); ctx.fill(); ctx.fillStyle = "#fff6d6"; ctx.beginPath(); ctx.arc(260, 900, 36, 0, 7); ctx.fill();
        ctx.fillStyle = "#e5303b"; ctx.beginPath(); ctx.moveTo(260, 870); ctx.lineTo(270, 900); ctx.lineTo(250, 900); ctx.fill();
    }

    var FONDOS = { despacho: [fondoDespacho, 0.34], jugueteria: [fondoJugueteria, 0.24], arbol: [fondoArbol, 0.34] };
    function fondo(tema) {
        var c = mk(OW, OH), ctx = c.getContext("2d"), f = FONDOS[tema] || FONDOS.despacho;
        ctx.save(); ctx.translate(-OX, -OY); f[0](ctx); ctx.restore();
        viñeta(ctx, f[1]);
        return c;
    }

    /** La estrella dorada con carita (visitante especial): 256 × 256, con el mismo contorno que los otros objetos. */
    function estrella() {
        var c = mk(256, 256), x = c.getContext("2d");
        x.fillStyle = lin(x, 0, 30, 0, 230, [[0, "#fff09a"], [0.55, "#ffcf3a"], [1, "#f09a14"]]);
        estrella5(x, 128, 136, 112, 52); x.fill();
        x.lineJoin = "round"; x.lineWidth = 9; x.strokeStyle = "rgba(120,60,10,0.7)"; x.stroke();
        x.fillStyle = "rgba(255,255,255,0.55)"; x.beginPath(); x.ellipse(98, 92, 22, 11, -0.7, 0, 7); x.fill();
        x.fillStyle = "#3a2210"; x.beginPath(); x.ellipse(104, 138, 8, 12, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(152, 138, 8, 12, 0, 0, 7); x.fill();
        x.strokeStyle = "#3a2210"; x.lineWidth = 6; x.lineCap = "round"; x.beginPath(); x.arc(128, 150, 20, 0.25, Math.PI - 0.25); x.stroke();
        x.fillStyle = "rgba(255,120,120,0.45)"; x.beginPath(); x.ellipse(82, 160, 12, 7, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(174, 160, 12, 7, 0, 0, 7); x.fill();
        return c;
    }

    global.ArteNuevo = { OX: OX, OY: OY, OW: OW, OH: OH, REPISA: REPISA, TEMAS: TEMAS, fondo: fondo, estrella: estrella };
})(typeof window !== "undefined" ? window : this);
