/**
 * GraficosMuseo — arte de «Detección del Objeto Intruso» dibujado con canvas 2D y horneado UNA vez en texturas.
 *
 * La sala del museo (pared con molduras, friso, pilastras, parquet), los pedestales, la cinta de la bodega, la pinza, el dron,
 * la cortina de terciopelo, la niebla y los marcos del marcador. Las obras (SVG de img/) las rasteriza escena.js.
 * El lienzo de la sala es más grande que el mundo de 1600 × 900 (sobrepasa OX, OY) para que se vea en cualquier pantalla horizontal.
 *
 *   GraficosMuseo.claves()                 → lista de claves de textura
 *   GraficosMuseo.lienzo(clave, { cfg, sala })  → canvas listo para textures.addCanvas
 */
(function (global) {
    "use strict";

    var OX = -300, OY = -250, OW = 2200, OH = 1400;       // el lienzo de la sala cubre más que el mundo
    var PARED_Y = 470, CINTA_Y = 584;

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

    // ------------------------------------------------------------------ sala

    function friso(ctx, p, tema) {
        var y0 = 98, y1 = 188, r = semilla(7);
        if (tema === "clasica") {
            for (var i = 0; i < 9; i++) {
                var x = 100 + i * 175, w = 86, h = 66, y = 114 + (i % 2) * 6;
                ctx.fillStyle = "rgba(0,0,0,0.28)"; rr(ctx, x - w / 2 + 4, y + 6, w + 10, h + 10, 4); ctx.fill();
                ctx.fillStyle = lin(ctx, x, y - 4, x, y + h + 8, [[0, "#f4d37a"], [0.5, "#b58a22"], [1, "#7a5710"]]); rr(ctx, x - w / 2 - 6, y - 6, w + 12, h + 12, 5); ctx.fill();
                ctx.save(); rr(ctx, x - w / 2, y, w, h, 2); ctx.clip();
                var k = i % 3;
                ctx.fillStyle = lin(ctx, x, y, x, y + h, k === 1 ? [[0, "#3a2a40"], [1, "#6b4a60"]] : [[0, "#8fc6e8"], [1, "#e9f1d6"]]); ctx.fillRect(x - w / 2, y, w, h);
                if (k === 0) { ctx.fillStyle = "#5b8f4a"; ctx.beginPath(); ctx.ellipse(x - 14, y + h + 6, 50, 26, 0, 0, 7); ctx.fill(); ctx.fillStyle = "#3f7236"; ctx.beginPath(); ctx.ellipse(x + 26, y + h + 10, 44, 30, 0, 0, 7); ctx.fill(); ctx.fillStyle = "#ffd75e"; ctx.beginPath(); ctx.arc(x + 22, y + 20, 9, 0, 7); ctx.fill(); }
                else if (k === 1) { ctx.fillStyle = "#e8c9a0"; ctx.beginPath(); ctx.ellipse(x, y + 30, 16, 20, 0, 0, 7); ctx.fill(); ctx.fillStyle = "#2b1a1a"; ctx.beginPath(); ctx.ellipse(x, y + 18, 18, 12, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = "#8a2e48"; ctx.fillRect(x - 24, y + 48, 48, 30); }
                else { ctx.fillStyle = "#c26a3a"; ctx.beginPath(); ctx.moveTo(x - 14, y + h - 4); ctx.quadraticCurveTo(x - 24, y + 30, x - 8, y + 24); ctx.lineTo(x + 8, y + 24); ctx.quadraticCurveTo(x + 24, y + 30, x + 14, y + h - 4); ctx.fill(); ctx.strokeStyle = "#4f8a3a"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y + 26); ctx.lineTo(x - 12, y + 6); ctx.moveTo(x, y + 26); ctx.lineTo(x + 14, y + 8); ctx.stroke(); ctx.fillStyle = "#e5484d"; ctx.beginPath(); ctx.arc(x - 12, y + 8, 6, 0, 7); ctx.arc(x + 14, y + 10, 6, 0, 7); ctx.fill(); }
                ctx.restore();
            }
        } else if (tema === "ciencias") {
            for (var j = 0; j < 9; j++) {
                var cx = 100 + j * 175, cy = 142;
                ctx.fillStyle = "rgba(0,0,0,0.3)"; rr(ctx, cx - 44, cy - 38, 92, 84, 12); ctx.fill();
                ctx.fillStyle = "#0e3347"; rr(ctx, cx - 46, cy - 42, 92, 84, 12); ctx.fill();
                ctx.strokeStyle = p.acento; ctx.lineWidth = 3; ctx.stroke();
                ctx.strokeStyle = p.acento; ctx.fillStyle = p.acento; ctx.lineWidth = 3;
                var t = j % 4;
                if (t === 0) { ctx.beginPath(); ctx.arc(cx, cy, 16, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.ellipse(cx, cy, 30, 8, -0.4, 0, 7); ctx.stroke(); }
                else if (t === 1) { ctx.beginPath(); ctx.arc(cx, cy, 5, 0, 7); ctx.fill(); [0, 1, 2].forEach(function (q) { ctx.beginPath(); ctx.ellipse(cx, cy, 30, 11, q * Math.PI / 3, 0, 7); ctx.stroke(); }); }
                else if (t === 2) { ctx.beginPath(); ctx.moveTo(cx - 8, cy - 26); ctx.lineTo(cx - 8, cy - 6); ctx.lineTo(cx - 24, cy + 24); ctx.lineTo(cx + 24, cy + 24); ctx.lineTo(cx + 8, cy - 6); ctx.lineTo(cx + 8, cy - 26); ctx.stroke(); ctx.globalAlpha = 0.55; ctx.fillRect(cx - 20, cy + 10, 40, 14); ctx.globalAlpha = 1; }
                else { ctx.beginPath(); for (var q = -28; q <= 28; q += 2) { var yy = cy + q, xx = cx + Math.sin(q / 6) * 14; if (q === -28) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy); } ctx.stroke(); ctx.beginPath(); for (var q2 = -28; q2 <= 28; q2 += 2) { var y2 = cy + q2, x2 = cx - Math.sin(q2 / 6) * 14; if (q2 === -28) ctx.moveTo(x2, y2); else ctx.lineTo(x2, y2); } ctx.stroke(); for (var q3 = -24; q3 <= 24; q3 += 12) { ctx.beginPath(); ctx.moveTo(cx - Math.sin(q3 / 6) * 14, cy + q3); ctx.lineTo(cx + Math.sin(q3 / 6) * 14, cy + q3); ctx.stroke(); } }
            }
        } else {
            // juguetes: guirnalda de banderines y letras
            var col = ["#ff6b6b", "#4dabf7", "#51cf66", "#ffffff", "#9775fa", "#ff922b"];
            ctx.strokeStyle = "#7a4a1a"; ctx.lineWidth = 3;
            for (var s = 0; s < 3; s++) {
                var xa = -300 + s * 1000, xb = xa + 1000;
                ctx.beginPath(); ctx.moveTo(xa, 100); ctx.quadraticCurveTo((xa + xb) / 2, 170, xb, 100); ctx.stroke();
                for (var b = 1; b < 24; b++) {
                    var u = b / 24, bx = xa + (xb - xa) * u, by = (1 - u) * (1 - u) * 100 + 2 * u * (1 - u) * 170 + u * u * 100;
                    ctx.fillStyle = col[(b + s) % col.length]; ctx.beginPath(); ctx.moveTo(bx - 16, by); ctx.lineTo(bx + 16, by + 2); ctx.lineTo(bx, by + 40); ctx.closePath(); ctx.fill();
                    ctx.strokeStyle = "rgba(0,0,0,0.18)"; ctx.lineWidth = 1.5; ctx.stroke(); ctx.strokeStyle = "#7a4a1a"; ctx.lineWidth = 3;
                }
            }
        }
        void y0; void y1; void r;
    }

    function pilastra(ctx, p, x, tema) {
        var y0 = 80, y1 = PARED_Y;
        ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.fillRect(x - 30, y0 + 10, 90, y1 - y0);
        if (tema === "ciencias") {
            // tubería con válvulas
            ctx.fillStyle = lin(ctx, x - 28, 0, x + 28, 0, [[0, "#6c8798"], [0.35, "#dbeaf1"], [1, "#4f6677"]]); ctx.fillRect(x - 26, y0, 52, y1 - y0);
            [150, 300, 420].forEach(function (yy) { ctx.fillStyle = "#3d5262"; ctx.fillRect(x - 34, yy - 8, 68, 16); ctx.fillStyle = p.acento; ctx.beginPath(); ctx.arc(x, yy, 7, 0, 7); ctx.fill(); });
        } else if (tema === "juguetes") {
            var cs = ["#ff6b6b", "#4dabf7", "#ffd43b", "#51cf66", "#9775fa", "#ff922b", "#ff6b6b"], ls = ["A", "B", "C", "1", "2", "3", "★"];
            for (var q = 0; q < 6; q++) {
                var by = y1 - 64 - q * 64;
                ctx.fillStyle = cs[(q + (x > 800 ? 3 : 0)) % cs.length]; rr(ctx, x - 32, by, 64, 62, 8); ctx.fill();
                ctx.fillStyle = "rgba(255,255,255,0.3)"; rr(ctx, x - 28, by + 4, 56, 12, 6); ctx.fill();
                ctx.fillStyle = "#fff"; ctx.font = "800 36px Fredoka, Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(ls[(q + (x > 800 ? 2 : 0)) % ls.length], x, by + 36);
            }
        } else {
            ctx.fillStyle = lin(ctx, x - 30, 0, x + 30, 0, [[0, mezcla(p.moldura, "#000000", 0.35)], [0.4, p.moldura], [1, mezcla(p.moldura, "#000000", 0.45)]]); ctx.fillRect(x - 28, y0 + 24, 56, y1 - y0 - 40);
            ctx.strokeStyle = "rgba(0,0,0,0.18)"; ctx.lineWidth = 2;
            for (var f = -18; f <= 18; f += 9) { ctx.beginPath(); ctx.moveTo(x + f, y0 + 30); ctx.lineTo(x + f, y1 - 24); ctx.stroke(); }
            ctx.fillStyle = p.moldura; rr(ctx, x - 40, y0, 80, 26, 5); ctx.fill(); rr(ctx, x - 38, y1 - 22, 76, 22, 4); ctx.fill();
            ctx.fillStyle = p.acento; ctx.fillRect(x - 40, y0 + 22, 80, 5);
        }
    }

    function pintarSala(ctx, p) {
        ctx.translate(-OX, -OY);
        var tema = p.tema;
        // pared
        ctx.fillStyle = lin(ctx, 0, -250, 0, PARED_Y, [[0, p.pared[1]], [0.3, p.pared[0]], [1, p.pared[1]]]); ctx.fillRect(OX, OY, OW, PARED_Y - OY + 4);
        var r = semilla(11);
        if (tema === "clasica") {
            ctx.fillStyle = "rgba(255,255,255,0.05)"; for (var x = OX; x < OX + OW; x += 84) ctx.fillRect(x, 60, 36, PARED_Y - 60);
            ctx.fillStyle = "rgba(0,0,0,0.07)"; for (var x2 = OX + 42; x2 < OX + OW; x2 += 84) ctx.fillRect(x2, 60, 6, PARED_Y - 60);
        } else if (tema === "ciencias") {
            ctx.strokeStyle = "rgba(255,255,255,0.07)"; ctx.lineWidth = 2;
            for (var gx = OX; gx < OX + OW; gx += 120) { ctx.beginPath(); ctx.moveTo(gx, 60); ctx.lineTo(gx, PARED_Y); ctx.stroke(); }
            for (var gy = 60; gy < PARED_Y; gy += 120) { ctx.beginPath(); ctx.moveTo(OX, gy); ctx.lineTo(OX + OW, gy); ctx.stroke(); }
        } else {
            for (var i = 0; i < 200; i++) { ctx.fillStyle = "rgba(255,255,255," + (0.08 + r() * 0.12) + ")"; ctx.beginPath(); ctx.arc(OX + r() * OW, 70 + r() * (PARED_Y - 70), 6 + r() * 12, 0, 7); ctx.fill(); }
        }
        // techo
        ctx.fillStyle = lin(ctx, 0, OY, 0, 60, [[0, mezcla(p.pared[1], "#000000", 0.55)], [1, mezcla(p.pared[1], "#000000", 0.25)]]); ctx.fillRect(OX, OY, OW, 310);
        if (tema === "clasica") { ctx.strokeStyle = "rgba(255,255,255,0.08)"; ctx.lineWidth = 3; for (var cxx = OX + 40; cxx < OX + OW; cxx += 240) { rr(ctx, cxx, -130, 200, 170, 6); ctx.stroke(); } }
        else if (tema === "ciencias") { ctx.fillStyle = "#4f6677"; for (var py = -200; py < 20; py += 70) ctx.fillRect(OX, py, OW, 16); }
        else { ctx.fillStyle = "rgba(255,255,255,0.18)"; for (var sx = OX + 60; sx < OX + OW; sx += 180) { ctx.beginPath(); ctx.arc(sx, -60 + (sx % 3) * 18, 22, 0, 7); ctx.fill(); } }
        // moldura de corona
        ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.fillRect(OX, 86, OW, 16);
        ctx.fillStyle = lin(ctx, 0, 60, 0, 90, [[0, p.moldura], [1, mezcla(p.moldura, "#000000", 0.35)]]); ctx.fillRect(OX, 60, OW, 28);
        ctx.fillStyle = p.acento; ctx.fillRect(OX, 86, OW, 4);
        // friso y pilastras
        friso(ctx, p, tema);
        pilastra(ctx, p, 56, tema); pilastra(ctx, p, 1544, tema);
        // dado (zócalo de la pared)
        ctx.fillStyle = lin(ctx, 0, 392, 0, PARED_Y, [[0, mezcla(p.pared[1], "#000000", 0.2)], [1, mezcla(p.pared[1], "#000000", 0.45)]]); ctx.fillRect(OX, 396, OW, PARED_Y - 396);
        ctx.fillStyle = p.moldura; ctx.fillRect(OX, 390, OW, 8); ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.fillRect(OX, 398, OW, 5);
        ctx.strokeStyle = "rgba(255,255,255,0.12)"; ctx.lineWidth = 2;
        for (var dx = OX + 30; dx < OX + OW; dx += 150) { rr(ctx, dx, 410, 110, 46, 5); ctx.stroke(); }
        ctx.fillStyle = p.moldura; ctx.fillRect(OX, PARED_Y - 10, OW, 12);
        // piso (parquet)
        var yy = PARED_Y + 2, fila = 0, r2 = semilla(3);
        while (yy < OY + OH) {
            var h = 16 + (yy - PARED_Y) * 0.1, lenP = 170 + (yy - PARED_Y) * 0.25, off = (fila * 97) % lenP;
            for (var px = OX - lenP + off; px < OX + OW; px += lenP) {
                ctx.fillStyle = mezcla(p.piso[fila % 2 ? 0 : 1], "#000000", r2() * 0.14);
                ctx.fillRect(px, yy, lenP - 1.5, h - 1.5);
            }
            yy += h; fila++;
        }
        ctx.fillStyle = lin(ctx, 0, PARED_Y, 0, OY + OH, [[0, "rgba(0,0,0,0.38)"], [0.08, "rgba(0,0,0,0)"], [0.7, "rgba(255,255,255,0.05)"], [1, "rgba(0,0,0,0.3)"]]); ctx.fillRect(OX, PARED_Y, OW, OH);
        // viñeta
        ctx.fillStyle = rad(ctx, 800, 420, 360, 1250, [[0, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0.55)"]]); ctx.fillRect(OX, OY, OW, OH);
        // riel de las luces del techo
        ctx.fillStyle = "#1a1a1f"; ctx.fillRect(OX, 40, OW, 14);
        ctx.fillStyle = "rgba(255,255,255,0.18)"; ctx.fillRect(OX, 40, OW, 3);
        for (var rx = OX + 80; rx < OX + OW; rx += 220) { ctx.fillStyle = "#2c2c33"; ctx.fillRect(rx, 20, 8, 24); }
    }

    // ------------------------------------------------------------------ piezas sueltas

    function pedestal() {
        var c = mk(180, 170), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.38)"; x.beginPath(); x.ellipse(90, 158, 78, 11, 0, 0, 7); x.fill();
        x.fillStyle = lin(x, 0, 128, 0, 158, [[0, "#c9c2b8"], [1, "#8c857a"]]); rr(x, 24, 128, 132, 30, 5); x.fill();
        x.fillStyle = "rgba(255,255,255,0.35)"; x.fillRect(28, 130, 124, 3);
        x.fillStyle = lin(x, 38, 0, 142, 0, [[0, "#9d968c"], [0.28, "#f4efe6"], [0.62, "#e4ded3"], [1, "#948d83"]]); x.fillRect(40, 28, 100, 102);
        x.strokeStyle = "rgba(90,80,70,0.22)"; x.lineWidth = 2; x.beginPath(); x.moveTo(58, 34); x.quadraticCurveTo(80, 70, 66, 110); x.moveTo(110, 30); x.quadraticCurveTo(96, 80, 116, 120); x.stroke();
        x.fillStyle = lin(x, 0, 14, 0, 30, [[0, "#fff8e6"], [1, "#cfc6b4"]]); rr(x, 28, 14, 124, 18, 5); x.fill();
        x.fillStyle = "#d8a93a"; x.fillRect(30, 29, 120, 4);
        x.fillStyle = "#fff7d0"; x.fillRect(32, 15, 116, 2);
        return c;
    }
    function tarima() {
        var c = mk(150, 34), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.3)"; x.beginPath(); x.ellipse(75, 26, 62, 6, 0, 0, 7); x.fill();
        x.fillStyle = lin(x, 0, 4, 0, 24, [[0, "#d9a566"], [1, "#8a5a2b"]]); rr(x, 12, 4, 126, 20, 4); x.fill();
        x.strokeStyle = "rgba(60,30,10,0.45)"; x.lineWidth = 2; x.beginPath(); x.moveTo(52, 4); x.lineTo(52, 24); x.moveTo(98, 4); x.lineTo(98, 24); x.stroke();
        x.fillStyle = "rgba(255,255,255,0.3)"; x.fillRect(14, 5, 122, 2);
        return c;
    }
    function cintaMarco() {
        var w = OW, c = mk(w, 220), x = c.getContext("2d");
        // labio de atrás
        x.fillStyle = lin(x, 0, 0, 0, 14, [[0, "#cfd6dc"], [1, "#6c7882"]]); x.fillRect(0, 0, w, 14);
        // franja de peligro y panel frontal
        var y0 = 84;
        x.fillStyle = lin(x, 0, y0, 0, y0 + 56, [[0, "#9aa5ae"], [0.2, "#e5eaee"], [0.6, "#7d8993"], [1, "#4a545d"]]); x.fillRect(0, y0, w, 56);
        for (var i = -2; i < w / 28; i++) { x.fillStyle = i % 2 ? "#ffd43b" : "#2b2b2b"; x.beginPath(); x.moveTo(i * 28, y0); x.lineTo(i * 28 + 28, y0); x.lineTo(i * 28 + 14, y0 + 14); x.lineTo(i * 28 - 14, y0 + 14); x.fill(); }
        x.fillStyle = "#2a3138"; x.fillRect(0, y0 + 18, w, 34);
        x.fillStyle = "rgba(255,255,255,0.18)"; x.fillRect(0, y0 + 15, w, 3);
        x.fillStyle = "#c3ccd3"; for (var rx = 20; rx < w; rx += 60) { x.beginPath(); x.arc(rx, y0 + 6, 2.6, 0, 7); x.fill(); }
        // patas
        for (var lx = 100; lx < w; lx += 420) { x.fillStyle = lin(x, lx, 0, lx + 30, 0, [[0, "#4a545d"], [1, "#2a3138"]]); x.fillRect(lx, y0 + 52, 30, 78); x.fillStyle = "#1c2126"; x.fillRect(lx - 12, y0 + 128, 54, 10); }
        x.fillStyle = "rgba(0,0,0,0.3)"; x.beginPath(); x.ellipse(w / 2, 216, w / 2, 8, 0, 0, 7); x.fill();
        return c;
    }
    function cintaTile() {
        var c = mk(160, 74), x = c.getContext("2d");
        x.fillStyle = lin(x, 0, 0, 0, 74, [[0, "#3a3f46"], [0.5, "#2b3036"], [1, "#1d2126"]]); x.fillRect(0, 0, 160, 74);
        x.fillStyle = "rgba(255,255,255,0.06)";
        for (var i = 0; i < 2; i++) { x.beginPath(); x.moveTo(i * 80, 0); x.lineTo(i * 80 + 22, 0); x.lineTo(i * 80 + 58, 37); x.lineTo(i * 80 + 22, 74); x.lineTo(i * 80, 74); x.lineTo(i * 80 + 36, 37); x.closePath(); x.fill(); }
        x.fillStyle = "rgba(255,212,59,0.55)"; x.fillRect(0, 0, 3, 74);
        x.fillStyle = "rgba(255,255,255,0.1)"; x.fillRect(0, 0, 160, 3); x.fillStyle = "rgba(0,0,0,0.25)"; x.fillRect(0, 70, 160, 4);
        return c;
    }
    function rodillo() {
        var c = mk(72, 72), x = c.getContext("2d");
        x.fillStyle = rad(x, 36, 36, 4, 34, [[0, "#cfd6dc"], [1, "#59636c"]]); x.beginPath(); x.arc(36, 36, 33, 0, 7); x.fill();
        x.strokeStyle = "#2b3238"; x.lineWidth = 4; for (var i = 0; i < 4; i++) { var a = i * Math.PI / 2 + 0.4; x.beginPath(); x.moveTo(36 + Math.cos(a) * 8, 36 + Math.sin(a) * 8); x.lineTo(36 + Math.cos(a) * 28, 36 + Math.sin(a) * 28); x.stroke(); }
        x.fillStyle = "#ffd43b"; x.beginPath(); x.arc(36, 36, 7, 0, 7); x.fill(); x.lineWidth = 3; x.strokeStyle = "#2b3238"; x.beginPath(); x.arc(36, 36, 33, 0, 7); x.stroke();
        return c;
    }
    function riel() {
        var c = mk(OW, 36), x = c.getContext("2d");
        x.fillStyle = lin(x, 0, 0, 0, 36, [[0, "#d9dee3"], [0.25, "#8d98a2"], [1, "#39424a"]]); rr(x, 0, 6, OW, 22, 4); x.fill();
        x.fillStyle = "#ffd43b"; for (var i = 0; i < OW / 90; i++) x.fillRect(i * 90 + 30, 15, 36, 4);
        x.fillStyle = "rgba(0,0,0,0.35)"; x.fillRect(0, 28, OW, 5);
        return c;
    }
    function carro() {
        var c = mk(150, 74), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.3)"; x.beginPath(); x.ellipse(75, 66, 56, 5, 0, 0, 7); x.fill();
        x.fillStyle = "#39424a"; rr(x, 14, 0, 122, 14, 3); x.fill();
        [32, 118].forEach(function (cx) { x.fillStyle = "#cfd6dc"; x.beginPath(); x.arc(cx, 8, 11, 0, 7); x.fill(); x.fillStyle = "#59636c"; x.beginPath(); x.arc(cx, 8, 4, 0, 7); x.fill(); });
        x.fillStyle = lin(x, 0, 14, 0, 60, [[0, "#ffe27a"], [1, "#e09b00"]]); rr(x, 22, 14, 106, 46, 9); x.fill();
        x.strokeStyle = "#8a5a00"; x.lineWidth = 3; x.stroke();
        x.fillStyle = "#2b2b2b"; for (var i = 0; i < 4; i++) { x.beginPath(); x.moveTo(34 + i * 24, 58); x.lineTo(46 + i * 24, 58); x.lineTo(56 + i * 24, 40); x.lineTo(44 + i * 24, 40); x.fill(); }
        x.fillStyle = "#ff6b6b"; x.beginPath(); x.arc(75, 28, 7, 0, 7); x.fill(); x.fillStyle = "#fff"; x.beginPath(); x.arc(73, 26, 2.4, 0, 7); x.fill();
        return c;
    }
    function garra() {
        var c = mk(80, 70), x = c.getContext("2d");
        x.fillStyle = lin(x, 0, 0, 0, 70, [[0, "#e5eaee"], [1, "#59636c"]]); rr(x, 14, 14, 52, 46, 12); x.fill();
        x.strokeStyle = "#2b3238"; x.lineWidth = 3; x.stroke();
        x.fillStyle = "#ffd43b"; rr(x, 28, 2, 24, 16, 5); x.fill(); x.strokeStyle = "#8a5a00"; x.stroke();
        x.fillStyle = "#e5484d"; x.beginPath(); x.arc(40, 38, 8, 0, 7); x.fill(); x.fillStyle = "rgba(255,255,255,0.7)"; x.beginPath(); x.arc(37, 35, 2.6, 0, 7); x.fill();
        return c;
    }
    function mandibula() {
        var c = mk(36, 112), x = c.getContext("2d");
        x.fillStyle = lin(x, 0, 0, 36, 0, [[0, "#9aa5ae"], [0.45, "#f1f4f6"], [1, "#6a7580"]]);
        x.beginPath(); x.moveTo(8, 2); x.lineTo(28, 2); x.quadraticCurveTo(32, 60, 20, 92); x.quadraticCurveTo(18, 108, 8, 108); x.quadraticCurveTo(12, 70, 8, 2); x.closePath(); x.fill();
        x.strokeStyle = "#2b3238"; x.lineWidth = 3; x.stroke();
        x.fillStyle = "#e5484d"; x.beginPath(); x.ellipse(14, 100, 7, 7, 0, 0, 7); x.fill();
        return c;
    }
    function cable() { var c = mk(8, 16), x = c.getContext("2d"); x.fillStyle = lin(x, 0, 0, 8, 0, [[0, "#2b3238"], [0.5, "#8d98a2"], [1, "#2b3238"]]); x.fillRect(0, 0, 8, 16); x.fillStyle = "rgba(0,0,0,0.35)"; x.fillRect(0, 12, 8, 4); return c; }
    function foco() {
        var c = mk(60, 76), x = c.getContext("2d");
        x.fillStyle = "#1d1d22"; x.fillRect(26, 0, 8, 14);
        x.fillStyle = lin(x, 0, 14, 60, 14, [[0, "#3a3a44"], [0.5, "#8a8a98"], [1, "#2b2b33"]]); x.beginPath(); x.moveTo(14, 16); x.lineTo(46, 16); x.lineTo(54, 56); x.lineTo(6, 56); x.closePath(); x.fill();
        x.fillStyle = "#fff6c8"; x.beginPath(); x.ellipse(30, 58, 22, 8, 0, 0, 7); x.fill();
        x.fillStyle = rad(x, 30, 62, 2, 18, [[0, "rgba(255,246,200,0.9)"], [1, "rgba(255,246,200,0)"]]); x.beginPath(); x.arc(30, 62, 18, 0, 7); x.fill();
        return c;
    }
    function cono() {
        var c = mk(300, 440), x = c.getContext("2d");
        x.fillStyle = lin(x, 0, 0, 0, 440, [[0, "rgba(255,246,210,0.55)"], [0.6, "rgba(255,246,210,0.16)"], [1, "rgba(255,246,210,0)"]]);
        x.beginPath(); x.moveTo(138, 0); x.lineTo(162, 0); x.lineTo(296, 440); x.lineTo(4, 440); x.closePath(); x.fill();
        return c;
    }
    function glow() { var c = mk(128, 128), x = c.getContext("2d"); x.fillStyle = rad(x, 64, 64, 0, 64, [[0, "rgba(255,255,255,1)"], [0.35, "rgba(255,255,255,0.55)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(0, 0, 128, 128); return c; }
    function aro() { var c = mk(128, 128), x = c.getContext("2d"); x.strokeStyle = "#fff"; x.lineWidth = 8; x.beginPath(); x.arc(64, 64, 54, 0, 7); x.stroke(); x.strokeStyle = "rgba(255,255,255,0.4)"; x.lineWidth = 16; x.beginPath(); x.arc(64, 64, 54, 0, 7); x.stroke(); return c; }
    function sparkle() {
        var c = mk(64, 64), x = c.getContext("2d");
        x.fillStyle = "#fff"; x.beginPath();
        for (var i = 0; i < 8; i++) { var r = i % 2 ? 7 : 30, a = i * Math.PI / 4 - Math.PI / 2; x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); }
        x.closePath(); x.fill();
        x.fillStyle = rad(x, 32, 32, 0, 20, [[0, "rgba(255,255,255,0.8)"], [1, "rgba(255,255,255,0)"]]); x.beginPath(); x.arc(32, 32, 20, 0, 7); x.fill();
        return c;
    }
    function mota() { var c = mk(16, 16), x = c.getContext("2d"); x.fillStyle = rad(x, 8, 8, 0, 8, [[0, "rgba(255,255,255,1)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(0, 0, 16, 16); return c; }
    function punto() { var c = mk(4, 4), x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, 4, 4); return c; }
    function estrellaDura() {
        var c = mk(96, 96), x = c.getContext("2d");
        x.fillStyle = "#ffd43b"; x.strokeStyle = "#a86a00"; x.lineWidth = 5; x.lineJoin = "round"; x.beginPath();
        for (var i = 0; i < 10; i++) { var r = i % 2 ? 20 : 44, a = i * Math.PI / 5 - Math.PI / 2; x.lineTo(48 + Math.cos(a) * r, 50 + Math.sin(a) * r); }
        x.closePath(); x.fill(); x.stroke();
        return c;
    }

    function cortina(lado) {
        var w = 900, h = 470, c = mk(w, h), x = c.getContext("2d");
        x.fillStyle = "#6b0f26"; x.fillRect(0, 0, w, h);
        var n = 9, ancho = w / n;
        for (var i = 0; i < n; i++) {
            var gx = i * ancho;
            x.fillStyle = lin(x, gx, 0, gx + ancho, 0, [[0, "#3d0716"], [0.28, "#b01a42"], [0.55, "#8d1234"], [1, "#3a0714"]]); x.fillRect(gx, 0, ancho, h);
        }
        x.fillStyle = lin(x, 0, 0, 0, h, [[0, "rgba(0,0,0,0.5)"], [0.16, "rgba(0,0,0,0)"], [0.85, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0.35)"]]); x.fillRect(0, 0, w, h);
        // flecos dorados
        x.fillStyle = "#e9b949"; x.fillRect(0, h - 22, w, 8);
        for (var f = 0; f < w; f += 10) { x.fillRect(f + 3, h - 14, 3, 14); }
        x.fillStyle = "#e9b949"; x.fillRect(0, 0, w, 14); x.fillStyle = "rgba(255,255,255,0.3)"; x.fillRect(0, 2, w, 3);
        return c;
    }
    function nieblaPuf() {
        var c = mk(440, 280), x = c.getContext("2d");
        [[150, 150, 120], [250, 120, 120], [300, 170, 100], [200, 190, 110], [120, 190, 80]].forEach(function (b) {
            x.fillStyle = rad(x, b[0], b[1], 0, b[2], [[0, "rgba(205,220,240,0.95)"], [0.6, "rgba(180,200,225,0.55)"], [1, "rgba(170,190,220,0)"]]); x.beginPath(); x.arc(b[0], b[1], b[2], 0, 7); x.fill();
        });
        return c;
    }
    function repisa() {
        var c = mk(1160, 90), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.35)"; x.beginPath(); x.ellipse(580, 80, 560, 8, 0, 0, 7); x.fill();
        x.fillStyle = lin(x, 0, 16, 0, 70, [[0, "#fff1b8"], [0.25, "#e9b949"], [0.7, "#a87b1c"], [1, "#6e4e0e"]]); rr(x, 10, 16, 1140, 52, 12); x.fill();
        x.fillStyle = "rgba(255,255,255,0.55)"; rr(x, 22, 20, 1116, 8, 4); x.fill();
        x.strokeStyle = "#6e4e0e"; x.lineWidth = 3; rr(x, 10, 16, 1140, 52, 12); x.stroke();
        return c;
    }
    function dron() {
        var c = mk(240, 130), x = c.getContext("2d");
        x.fillStyle = "#39424a"; x.fillRect(30, 40, 180, 8);
        [30, 210].forEach(function (cx) { x.fillStyle = "#59636c"; x.fillRect(cx - 3, 30, 6, 22); });
        x.fillStyle = lin(x, 0, 36, 0, 92, [[0, "#ffffff"], [0.5, "#dfe6ea"], [1, "#8a97a1"]]); rr(x, 66, 34, 108, 56, 26); x.fill();
        x.strokeStyle = "#2b3238"; x.lineWidth = 4; x.stroke();
        x.fillStyle = "#12313f"; x.beginPath(); x.ellipse(120, 62, 24, 17, 0, 0, 7); x.fill();
        x.fillStyle = rad(x, 114, 56, 1, 14, [[0, "#9be7ff"], [1, "#1a8fb0"]]); x.beginPath(); x.ellipse(120, 62, 18, 12, 0, 0, 7); x.fill();
        x.fillStyle = "#ff6b6b"; x.beginPath(); x.arc(84, 52, 4, 0, 7); x.fill(); x.fillStyle = "#51cf66"; x.beginPath(); x.arc(156, 52, 4, 0, 7); x.fill();
        x.strokeStyle = "#39424a"; x.lineWidth = 5; x.lineCap = "round"; x.beginPath(); x.moveTo(104, 90); x.lineTo(104, 106); x.moveTo(136, 90); x.lineTo(136, 106); x.moveTo(98, 106); x.lineTo(142, 106); x.stroke();
        return c;
    }
    function helice() { var c = mk(90, 18), x = c.getContext("2d"); x.fillStyle = rad(x, 45, 9, 0, 45, [[0, "rgba(255,255,255,0.8)"], [0.6, "rgba(190,210,225,0.5)"], [1, "rgba(190,210,225,0)"]]); x.beginPath(); x.ellipse(45, 9, 44, 8, 0, 0, 7); x.fill(); x.fillStyle = "#39424a"; x.fillRect(42, 4, 6, 10); return c; }
    function marcoHud(lleno) {
        var c = mk(92, 112), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.3)"; rr(x, 8, 10, 80, 98, 8); x.fill();
        x.fillStyle = lin(x, 0, 0, 0, 112, [[0, "#fff1b8"], [0.5, "#e9b949"], [1, "#8a5f10"]]); rr(x, 4, 4, 80, 98, 8); x.fill();
        x.fillStyle = lleno ? "#fff9e0" : "#2a1d33"; rr(x, 13, 13, 62, 80, 4); x.fill();
        if (!lleno) { x.fillStyle = "rgba(255,212,59,0.9)"; x.font = "800 56px Fredoka, Arial"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("?", 44, 56); }
        return c;
    }

    // ------------------------------------------------------------------ interfaz del lienzo

    var HACE = {
        pedestal: pedestal, tarima: tarima, cinta_marco: cintaMarco, cinta_tile: cintaTile, rodillo: rodillo, riel: riel, carro: carro, garra: garra,
        mandibula: mandibula, cable: cable, foco: foco, cono: cono, glow: glow, aro: aro, sparkle: sparkle, mota: mota, punto: punto, estrella_dura: estrellaDura,
        cortina_izq: function () { return cortina("izq"); }, cortina_der: function () { return cortina("der"); }, niebla_puf: nieblaPuf, repisa: repisa, dron: dron, helice: helice,
        marco_vacio: function () { return marcoHud(false); }, marco_lleno: function () { return marcoHud(true); }
    };

    global.GraficosMuseo = {
        OX: OX, OY: OY, OW: OW, OH: OH, PARED_Y: PARED_Y, CINTA_Y: CINTA_Y,
        claves: function () { return Object.keys(HACE).concat(["sala"]); },
        lienzo: function (clave, o) {
            if (clave === "sala") {
                var c = mk(OW, OH), p = ((o.cfg.juego || {}).salas || [])[o.sala || 0];
                pintarSala(c.getContext("2d"), p);
                return c;
            }
            return HACE[clave]();
        }
    };
})(window);
