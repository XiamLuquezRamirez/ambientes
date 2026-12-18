/**
 * GraficosCarrusel — arte de «Detección de Cambio de Posición (novedad)» dibujado con canvas 2D y horneado UNA vez en texturas.
 *
 * La sala del museo (3 temas: clásica, ciencias, juguetes) con una alfombra bajo el carrusel, la plataforma giratoria (lado y aro),
 * los pedestales de cada puesto, el eje central, las bombillas del borde, los conos de luz, el telón circular, la niebla, el hueco de
 * linterna del apagón y los marcos del marcador. La cara de la plataforma (cuñas que giran) se dibuja en escena.js cada cuadro.
 * Las obras (SVG de img/) las rasteriza escena.js. El lienzo de la sala es más grande que el mundo de 1600 × 900 (sobrepasa OX, OY).
 *
 *   GraficosCarrusel.claves()                      → lista de claves de textura
 *   GraficosCarrusel.lienzo(clave, { cfg, sala })  → canvas listo para textures.addCanvas
 *   GraficosCarrusel.CX / CY / PRX / PRY / ...     → geometría del carrusel (mundo de diseño)
 */
(function (global) {
    "use strict";

    var OX = -300, OY = -250, OW = 2200, OH = 1400;       // el lienzo de la sala cubre más que el mundo
    var PARED_Y = 470;
    // geometría del carrusel (mundo de 1600 × 900): plataforma elíptica vista en tres cuartos
    var CX = 800, CY = 580, PRX = 520, PRY = 196, ESPESOR = 34, RX = 420, RY = 150;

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
        // alfombra bajo el carrusel
        ctx.fillStyle = "rgba(0,0,0,0.32)"; ctx.beginPath(); ctx.ellipse(CX, CY + 46, 690, 290, 0, 0, 7); ctx.fill();
        ctx.fillStyle = mezcla(p.pared[0], "#000000", 0.2); ctx.beginPath(); ctx.ellipse(CX, CY + 30, 670, 270, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = p.acento; ctx.lineWidth = 7; ctx.beginPath(); ctx.ellipse(CX, CY + 30, 650, 254, 0, 0, 7); ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,0.25)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(CX, CY + 30, 630, 238, 0, 0, 7); ctx.stroke();
        // riel del techo
        ctx.fillStyle = "#1a1a1f"; ctx.fillRect(OX, 40, OW, 14);
        ctx.fillStyle = "rgba(255,255,255,0.18)"; ctx.fillRect(OX, 40, OW, 3);
        for (var rx = OX + 80; rx < OX + OW; rx += 220) { ctx.fillStyle = "#2c2c33"; ctx.fillRect(rx, 20, 8, 24); }
    }

    // ------------------------------------------------------------------ carrusel

    /** Lado y sombra de la plataforma (centrada en CX, CY: origen del lienzo en (600, 250)). */
    function plataformaBase(p) {
        var c = mk(1240, 600), x = c.getContext("2d"), ox = 620, oy = 250, e = ESPESOR;
        x.fillStyle = "rgba(0,0,0,0.38)"; x.beginPath(); x.ellipse(ox, oy + e + 26, PRX + 52, PRY + 34, 0, 0, 7); x.fill();
        var lado = lin(x, ox - PRX, 0, ox + PRX, 0, [[0, mezcla(p.acento, "#000000", 0.55)], [0.3, mezcla(p.acento, "#ffffff", 0.1)], [0.7, mezcla(p.acento, "#000000", 0.2)], [1, mezcla(p.acento, "#000000", 0.6)]]);
        x.fillStyle = lado; x.beginPath(); x.ellipse(ox, oy + e, PRX, PRY, 0, 0, 7); x.fill();
        x.fillRect(ox - PRX, oy, PRX * 2, e);
        x.fillStyle = lado; x.beginPath(); x.ellipse(ox, oy + e, PRX, PRY, 0, 0, Math.PI); x.fill();
        // franja de adorno en el lado
        x.strokeStyle = p.moldura; x.lineWidth = 4; x.beginPath(); x.ellipse(ox, oy + e * 0.5, PRX - 2, PRY - 2, 0, 0.02 * Math.PI, 0.98 * Math.PI); x.stroke();
        x.fillStyle = "rgba(0,0,0,0.3)"; x.beginPath(); x.ellipse(ox, oy, PRX, PRY, 0, 0, 7); x.fill();
        return c;
    }
    /** Aro dorado del borde (el centro queda transparente para ver las cuñas). */
    function plataformaAro(p) {
        var c = mk(1240, 600), x = c.getContext("2d"), ox = 620, oy = 250;
        x.lineWidth = 20; x.strokeStyle = lin(x, ox - PRX, 0, ox + PRX, 0, [[0, mezcla(p.moldura, "#000000", 0.4)], [0.35, p.moldura], [0.7, mezcla(p.moldura, "#000000", 0.2)], [1, mezcla(p.moldura, "#000000", 0.5)]]);
        x.beginPath(); x.ellipse(ox, oy, PRX - 8, PRY - 8, 0, 0, 7); x.stroke();
        x.lineWidth = 3; x.strokeStyle = "rgba(255,255,255,0.7)"; x.beginPath(); x.ellipse(ox, oy, PRX - 16, PRY - 16, 0, 0.1 * Math.PI, 0.9 * Math.PI); x.stroke();
        x.strokeStyle = "rgba(0,0,0,0.45)"; x.lineWidth = 3; x.beginPath(); x.ellipse(ox, oy, PRX - 22, PRY - 22, 0, 0, 7); x.stroke();
        // aro interior fino (donde se apoyan los pedestales)
        x.strokeStyle = "rgba(255,255,255,0.22)"; x.lineWidth = 2; x.setLineDash([10, 12]); x.beginPath(); x.ellipse(ox, oy, RX, RY, 0, 0, 7); x.stroke(); x.setLineDash([]);
        return c;
    }
    /** Pedestal redondo de un puesto: la base toca la plataforma en (80, 80); la cara de arriba está 44 px más arriba. */
    function plinto(p) {
        var c = mk(160, 96), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.38)"; x.beginPath(); x.ellipse(80, 82, 68, 13, 0, 0, 7); x.fill();
        var cuerpo = lin(x, 22, 0, 138, 0, [[0, "#9b9388"], [0.25, "#f6f1e7"], [0.6, "#e2dbcf"], [1, "#8c857a"]]);
        x.fillStyle = cuerpo; x.fillRect(24, 38, 112, 42); x.beginPath(); x.ellipse(80, 80, 56, 13, 0, 0, Math.PI); x.fill();
        x.fillStyle = p.acento; x.fillRect(24, 56, 112, 7);
        x.fillStyle = "rgba(255,255,255,0.4)"; x.fillRect(24, 56, 112, 2);
        x.fillStyle = lin(x, 0, 24, 0, 52, [[0, "#fffdf5"], [1, "#d9d0bf"]]); x.beginPath(); x.ellipse(80, 38, 62, 17, 0, 0, 7); x.fill();
        x.strokeStyle = p.acento; x.lineWidth = 4; x.beginPath(); x.ellipse(80, 38, 62, 17, 0, 0, 7); x.stroke();
        x.strokeStyle = "rgba(255,255,255,0.7)"; x.lineWidth = 2; x.beginPath(); x.ellipse(80, 36, 46, 11, 0, 1.1 * Math.PI, 1.9 * Math.PI); x.stroke();
        return c;
    }
    function hub(p) {
        var c = mk(260, 170), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.35)"; x.beginPath(); x.ellipse(130, 144, 112, 18, 0, 0, 7); x.fill();
        var cu = lin(x, 30, 0, 230, 0, [[0, mezcla(p.acento, "#000000", 0.55)], [0.3, mezcla(p.acento, "#ffffff", 0.15)], [0.7, mezcla(p.acento, "#000000", 0.2)], [1, mezcla(p.acento, "#000000", 0.6)]]);
        x.fillStyle = cu; x.fillRect(30, 60, 200, 80); x.beginPath(); x.ellipse(130, 140, 100, 20, 0, 0, Math.PI); x.fill();
        x.fillStyle = p.moldura; x.fillRect(30, 92, 200, 8);
        for (var i = 0; i < 7; i++) { x.fillStyle = "#fff6c8"; x.beginPath(); x.arc(52 + i * 26, 122, 6, 0, 7); x.fill(); x.fillStyle = "rgba(255,255,255,0.7)"; x.beginPath(); x.arc(50 + i * 26, 120, 2, 0, 7); x.fill(); }
        x.fillStyle = lin(x, 0, 40, 0, 80, [[0, p.moldura], [1, mezcla(p.moldura, "#000000", 0.3)]]); x.beginPath(); x.ellipse(130, 60, 100, 24, 0, 0, 7); x.fill();
        x.fillStyle = p.acento; x.beginPath(); x.ellipse(130, 60, 78, 17, 0, 0, 7); x.fill();
        x.fillStyle = "#fff6c8"; x.beginPath(); x.ellipse(130, 56, 26, 9, 0, 0, 7); x.fill();
        x.fillStyle = rad(x, 130, 54, 0, 34, [[0, "rgba(255,246,200,0.9)"], [1, "rgba(255,246,200,0)"]]); x.beginPath(); x.arc(130, 54, 34, 0, 7); x.fill();
        return c;
    }
    function bombilla() {
        var c = mk(40, 40), x = c.getContext("2d");
        x.fillStyle = rad(x, 20, 20, 0, 20, [[0, "rgba(255,244,190,1)"], [0.4, "rgba(255,226,120,0.6)"], [1, "rgba(255,226,120,0)"]]); x.fillRect(0, 0, 40, 40);
        x.fillStyle = "#fffbe0"; x.beginPath(); x.arc(20, 20, 6, 0, 7); x.fill();
        return c;
    }
    function aroPuesto() {
        var c = mk(170, 70), x = c.getContext("2d");
        x.strokeStyle = "rgba(255,255,255,0.4)"; x.lineWidth = 16; x.beginPath(); x.ellipse(85, 35, 62, 20, 0, 0, 7); x.stroke();
        x.strokeStyle = "#fff"; x.lineWidth = 6; x.beginPath(); x.ellipse(85, 35, 62, 20, 0, 0, 7); x.stroke();
        return c;
    }

    // ------------------------------------------------------------------ luces

    function foco() {
        var c = mk(60, 76), x = c.getContext("2d");
        x.fillStyle = "#1d1d22"; x.fillRect(26, 0, 8, 14);
        x.fillStyle = lin(x, 0, 14, 60, 14, [[0, "#3a3a44"], [0.5, "#8a8a98"], [1, "#2b2b33"]]); x.beginPath(); x.moveTo(14, 16); x.lineTo(46, 16); x.lineTo(54, 56); x.lineTo(6, 56); x.closePath(); x.fill();
        x.fillStyle = "#fff6c8"; x.beginPath(); x.ellipse(30, 58, 22, 8, 0, 0, 7); x.fill();
        x.fillStyle = rad(x, 30, 62, 2, 18, [[0, "rgba(255,246,200,0.9)"], [1, "rgba(255,246,200,0)"]]); x.beginPath(); x.arc(30, 62, 18, 0, 7); x.fill();
        return c;
    }
    /** Cono de luz abierto (se inclina hacia el carrusel): 420 × 620, la punta arriba al centro. */
    function cono() {
        var c = mk(420, 620), x = c.getContext("2d");
        x.fillStyle = lin(x, 0, 0, 0, 620, [[0, "rgba(255,246,210,0.6)"], [0.55, "rgba(255,246,210,0.18)"], [1, "rgba(255,246,210,0)"]]);
        x.beginPath(); x.moveTo(196, 0); x.lineTo(224, 0); x.lineTo(416, 620); x.lineTo(4, 620); x.closePath(); x.fill();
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

    // ------------------------------------------------------------------ ocultamientos

    /** Telón circular: un pabellón de tela (tapa plana arriba, faldón con pliegues abajo y flecos), 1260 × 640. */
    function telon(p) {
        var w = 1260, h = 640, c = mk(w, h), x = c.getContext("2d");
        var T = { clasica: ["#a3173f", "#6b0f26", "#e9b949"], ciencias: ["#2f8fb5", "#16506b", "#b9e6f2"], juguetes: ["#ff6b6b", "#ffffff", "#ffd43b"] }[p.tema] || ["#a3173f", "#6b0f26", "#e9b949"];
        var cx = 630, ty = 118, trx = 440, tr = 104, by = 506, brx = 610, bry = 112, N = 28;
        function pt(a, y0, rx0, ry0) { return [cx + Math.cos(a) * rx0, y0 + Math.sin(a) * ry0]; }
        // los gajos de atrás primero y los de delante encima
        var orden = []; for (var k = 0; k < N; k++) orden.push(k);
        orden.sort(function (a, b) { return Math.sin((a + 0.5) / N * 6.2832) - Math.sin((b + 0.5) / N * 6.2832); });
        orden.forEach(function (k) {
            var a0 = k / N * Math.PI * 2, a1 = (k + 1) / N * Math.PI * 2, am = (a0 + a1) / 2;
            var A = pt(a0, ty, trx, tr), B = pt(a1, ty, trx, tr), C = pt(a1, by, brx, bry), D = pt(a0, by, brx, bry);
            var luz = 0.5 + 0.5 * Math.sin(am + Math.PI / 2);
            x.fillStyle = mezcla(k % 2 ? T[0] : T[1], "#000000", 0.38 * (1 - luz) + 0.04);
            x.beginPath(); x.moveTo(A[0], A[1]); x.lineTo(B[0], B[1]);
            x.quadraticCurveTo((B[0] + C[0]) / 2 + Math.cos(am) * 12, (B[1] + C[1]) / 2, C[0], C[1]);
            x.lineTo(D[0], D[1]);
            x.quadraticCurveTo((A[0] + D[0]) / 2 + Math.cos(am) * 12, (A[1] + D[1]) / 2, A[0], A[1]); x.closePath(); x.fill();
            x.strokeStyle = "rgba(0,0,0,0.22)"; x.lineWidth = 2; x.stroke();
        });
        // tapa de arriba (plana, con botón dorado en el centro)
        x.fillStyle = lin(x, cx - trx, 0, cx + trx, 0, [[0, mezcla(T[0], "#000000", 0.3)], [0.5, mezcla(T[0], "#ffffff", 0.15)], [1, mezcla(T[0], "#000000", 0.35)]]);
        x.beginPath(); x.ellipse(cx, ty, trx, tr, 0, 0, 7); x.fill();
        for (var j = 0; j < N; j++) { var a = j / N * Math.PI * 2, q = pt(a, ty, trx, tr); x.strokeStyle = "rgba(0,0,0,0.18)"; x.lineWidth = 2; x.beginPath(); x.moveTo(cx, ty); x.lineTo(q[0], q[1]); x.stroke(); }
        x.strokeStyle = T[2]; x.lineWidth = 7; x.beginPath(); x.ellipse(cx, ty, trx, tr, 0, 0, 7); x.stroke();
        x.fillStyle = T[2]; x.beginPath(); x.ellipse(cx, ty - 4, 38, 14, 0, 0, 7); x.fill();
        x.fillStyle = rad(x, cx - 8, ty - 12, 1, 30, [[0, "#fff6c8"], [1, T[2]]]); x.beginPath(); x.arc(cx, ty - 14, 24, 0, 7); x.fill();
        // fleco dorado del borde de abajo
        x.strokeStyle = T[2]; x.lineWidth = 9; x.beginPath(); x.ellipse(cx, by, brx, bry, 0, 0, Math.PI); x.stroke();
        for (var f = 0; f <= 150; f++) {
            var af = f / 150 * Math.PI, fx = cx + Math.cos(af) * brx, fy = by + Math.sin(af) * bry;
            x.strokeStyle = f % 2 ? T[2] : mezcla(T[2], "#000000", 0.25); x.lineWidth = 3; x.beginPath(); x.moveTo(fx, fy + 3); x.lineTo(fx + Math.cos(af) * 2, fy + 18); x.stroke();
        }
        return c;
    }
    function nieblaPuf() {
        var c = mk(440, 280), x = c.getContext("2d");
        [[150, 150, 120], [250, 120, 120], [300, 170, 100], [200, 190, 110], [120, 190, 80]].forEach(function (b) {
            x.fillStyle = rad(x, b[0], b[1], 0, b[2], [[0, "rgba(225,232,245,0.96)"], [0.6, "rgba(200,212,235,0.6)"], [1, "rgba(190,204,230,0)"]]); x.beginPath(); x.arc(b[0], b[1], b[2], 0, 7); x.fill();
        });
        return c;
    }
    /** Cuadrado oscuro con un círculo de luz (la linterna del apagón): 720 × 720, el hueco al centro. */
    function hueco() {
        var c = mk(720, 720), x = c.getContext("2d");
        x.fillStyle = "rgba(3,2,12,0.97)"; x.fillRect(0, 0, 720, 720);
        x.globalCompositeOperation = "destination-out";
        x.fillStyle = rad(x, 360, 360, 150, 320, [[0, "rgba(0,0,0,0.92)"], [0.45, "rgba(0,0,0,0.7)"], [1, "rgba(0,0,0,0)"]]); x.fillRect(0, 0, 720, 720);
        x.globalCompositeOperation = "source-over";
        return c;
    }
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
        plataforma_base: plataformaBase, plataforma_aro: plataformaAro, plinto: plinto, hub: hub, bombilla: bombilla, aro_puesto: aroPuesto,
        foco: foco, cono: cono, glow: glow, aro: aro, sparkle: sparkle, mota: mota, punto: punto, telon: telon, niebla_puf: nieblaPuf, hueco: hueco,
        marco_vacio: function () { return marcoHud(false); }, marco_lleno: function () { return marcoHud(true); }
    };

    global.GraficosCarrusel = {
        OX: OX, OY: OY, OW: OW, OH: OH, PARED_Y: PARED_Y, CX: CX, CY: CY, PRX: PRX, PRY: PRY, RX: RX, RY: RY, ESPESOR: ESPESOR,
        /** Colores de las dos tonalidades de la cara de la plataforma de una sala. */
        tonos: function (p) { return [mezcla(p.moldura, "#000000", 0.08), mezcla(p.acento, "#000000", 0.28)]; },
        claves: function () { return Object.keys(HACE).concat(["sala"]); },
        lienzo: function (clave, o) {
            var p = ((o.cfg.juego || {}).salas || [])[o.sala || 0];
            if (clave === "sala") { var c = mk(OW, OH); pintarSala(c.getContext("2d"), p); return c; }
            return HACE[clave](p);
        }
    };
})(window);
