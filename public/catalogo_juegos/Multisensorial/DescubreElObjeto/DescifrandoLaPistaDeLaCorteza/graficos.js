/**
 * GraficosCorteza — dibujos de «Descifrando la Pista de la Corteza» (window.GraficosCorteza).
 * Todo se hornea UNA vez antes de montar la escena: los objetos salen de img/<id>.svg (SVG → canvas) y el bosque, el radar,
 * las proyecciones y las partículas se pintan en canvas 2D. Phaser los recoge con textures.addCanvas.
 *
 *   preparar(cfg) → Promise<true>.   lienzo(clave) → canvas (con __escala).   claves().   TRONCOS (posición de los árboles).
 */
(function (global) {
    "use strict";

    var cache = {};
    var listo = null;
    var TAU = Math.PI * 2;
    var TRONCOS = [{ x: 110, w: 150 }, { x: 395, w: 108 }, { x: 612, w: 66 }, { x: 1000, w: 70 }, { x: 1212, w: 118 }, { x: 1500, w: 158 }];

    // ------------------------------------------------------------------ utilidades
    function cv(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
    function rn(s) { return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
    function put(k, c, esc) { c.__escala = esc || 1; cache[k] = c; return c; }
    function lin(x, x0, y0, x1, y1, st) { var g = x.createLinearGradient(x0, y0, x1, y1); st.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g; }
    function rad(x, cx, cy, r0, r1, st, fx, fy) { var g = x.createRadialGradient(fx == null ? cx : fx, fy == null ? cy : fy, r0, cx, cy, r1); st.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g; }
    function elip(x, cx, cy, rx, ry, fill, rot) { x.save(); x.translate(cx, cy); x.rotate(rot || 0); x.beginPath(); x.ellipse(0, 0, rx, ry, 0, 0, TAU); x.fillStyle = fill; x.fill(); x.restore(); }
    function disco(x, cx, cy, r, fill) { x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fillStyle = fill; x.fill(); }
    function redondo(x, X, Y, w, h, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }

    // ------------------------------------------------------------------ partículas y luces (blancas: se tiñen)
    function particulas() {
        var c, x;
        c = cv(64, 64); x = c.getContext("2d"); x.fillStyle = rad(x, 32, 32, 0, 30, [[0, "rgba(255,255,255,1)"], [0.5, "rgba(255,255,255,0.45)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(0, 0, 64, 64); put("punto", c);
        c = cv(48, 48); x = c.getContext("2d"); x.fillStyle = "#fff"; x.beginPath(); x.moveTo(24, 0); x.quadraticCurveTo(26, 22, 48, 24); x.quadraticCurveTo(26, 26, 24, 48); x.quadraticCurveTo(22, 26, 0, 24); x.quadraticCurveTo(22, 22, 24, 0); x.fill(); put("chispa", c);
        c = cv(200, 200); x = c.getContext("2d"); x.fillStyle = rad(x, 100, 100, 0, 100, [[0, "rgba(255,255,255,1)"], [0.4, "rgba(255,255,255,0.4)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(0, 0, 200, 200); put("resplandor", c);
        c = cv(48, 30); x = c.getContext("2d"); x.fillStyle = "#fff"; x.beginPath(); x.moveTo(2, 15); x.bezierCurveTo(12, -2, 34, 0, 46, 15); x.bezierCurveTo(34, 30, 12, 32, 2, 15); x.fill();
        x.strokeStyle = "rgba(0,0,0,0.28)"; x.lineWidth = 1.6; x.beginPath(); x.moveTo(4, 15); x.lineTo(44, 15); x.stroke(); put("hoja", c);
        c = cv(256, 256); x = c.getContext("2d"); x.strokeStyle = rad(x, 128, 128, 90, 126, [[0, "rgba(255,255,255,0)"], [0.75, "rgba(255,255,255,0.9)"], [1, "rgba(255,255,255,0)"]]); x.lineWidth = 36; x.beginPath(); x.arc(128, 128, 108, 0, TAU); x.stroke(); put("aro", c);
        c = cv(256, 16); x = c.getContext("2d"); x.fillStyle = lin(x, 0, 0, 0, 16, [[0, "rgba(255,255,255,0)"], [0.5, "rgba(255,255,255,1)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(0, 0, 256, 16); put("linea", c);
        // haz del visor: cono que ensancha hacia arriba
        c = cv(256, 512); x = c.getContext("2d"); x.beginPath(); x.moveTo(110, 512); x.lineTo(146, 512); x.lineTo(256, 0); x.lineTo(0, 0); x.closePath();
        x.fillStyle = lin(x, 0, 512, 0, 0, [[0, "rgba(255,246,190,1)"], [0.6, "rgba(255,246,190,0.6)"], [1, "rgba(255,246,190,0.35)"]]); x.fill();
        x.globalCompositeOperation = "destination-in"; x.fillStyle = lin(x, 0, 0, 256, 0, [[0, "rgba(0,0,0,0)"], [0.3, "rgba(0,0,0,1)"], [0.7, "rgba(0,0,0,1)"], [1, "rgba(0,0,0,0)"]]); x.fillRect(0, 0, 256, 512); put("haz", c);
        // rayo de luz vertical
        c = cv(180, 900); x = c.getContext("2d"); x.fillStyle = lin(x, 0, 0, 180, 0, [[0, "rgba(255,248,200,0)"], [0.5, "rgba(255,248,200,0.55)"], [1, "rgba(255,248,200,0)"]]); x.fillRect(0, 0, 180, 900);
        x.globalCompositeOperation = "destination-in"; x.fillStyle = lin(x, 0, 0, 0, 900, [[0, "rgba(0,0,0,0.9)"], [0.6, "rgba(0,0,0,0.4)"], [1, "rgba(0,0,0,0)"]]); x.fillRect(0, 0, 180, 900); put("rayo", c);
        c = cv(4, 4); x = c.getContext("2d"); x.fillStyle = "#000"; x.fillRect(0, 0, 4, 4); put("negro", c);
        c = cv(40, 40); x = c.getContext("2d"); x.fillStyle = rad(x, 20, 20, 0, 18, [[0, "#fff"], [0.4, "#ffffff"], [1, "rgba(255,255,255,0)"]]); x.fillRect(0, 0, 40, 40); put("luci", c);
        // brillo que barre el objeto
        c = cv(90, 400); x = c.getContext("2d"); x.fillStyle = lin(x, 0, 0, 90, 0, [[0, "rgba(255,255,255,0)"], [0.5, "rgba(255,255,255,0.8)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(0, 0, 90, 400); put("brillo", c);
    }

    // ------------------------------------------------------------------ bosque
    function cielo() {
        var c = cv(1600, 900), x = c.getContext("2d");
        x.fillStyle = lin(x, 0, 0, 0, 900, [[0, "#12404a"], [0.3, "#2a7d78"], [0.62, "#79c4a0"], [1, "#d3eaa6"]]); x.fillRect(0, 0, 1600, 900);
        x.fillStyle = rad(x, 880, 150, 0, 760, [[0, "rgba(255,246,196,0.85)"], [0.4, "rgba(255,240,170,0.3)"], [1, "rgba(255,240,170,0)"]]); x.fillRect(0, 0, 1600, 900);
        x.fillStyle = rad(x, 800, 520, 0, 520, [[0, "rgba(255,255,230,0.22)"], [1, "rgba(255,255,230,0)"]]); x.fillRect(0, 0, 1600, 900);
        put("cielo", c);
    }
    /** Un tronco con corteza: degradado de luz, estrías, grietas, musgo y raíces. */
    function tronco(x, cx, top, bot, w, seed, pal, alfa) {
        var r = rn(seed), h = bot - top, flare = w * 0.28;
        x.save(); x.globalAlpha = alfa == null ? 1 : alfa;
        var path = function () {
            x.beginPath(); x.moveTo(cx - w / 2 - flare, bot);
            for (var y = bot, i = 0; y >= top; y -= 22, i++) { var ff = Math.max(0, 1 - (bot - y) / 120); x.lineTo(cx - w / 2 - flare * ff * ff + Math.sin(i * 1.7 + seed) * 3, y); }
            for (var y2 = top, j = 0; y2 <= bot; y2 += 22, j++) { var f2 = Math.max(0, 1 - (bot - y2) / 120); x.lineTo(cx + w / 2 + flare * f2 * f2 + Math.sin(j * 1.3 + seed) * 3, y2); }
            x.closePath();
        };
        path(); x.fillStyle = lin(x, cx - w / 2, 0, cx + w / 2, 0, [[0, pal[0]], [0.4, pal[1]], [1, pal[2]]]); x.fill();
        x.save(); path(); x.clip();
        var n = Math.round(w / 12);
        for (var i = 0; i < n; i++) {
            var bx = cx - w / 2 + (i + 0.5) * (w / n) + (r() - 0.5) * 6;
            x.strokeStyle = pal[3]; x.lineWidth = 2 + r() * 2.4; x.beginPath(); x.moveTo(bx, top);
            for (var y3 = top; y3 < bot; y3 += 30) x.lineTo(bx + Math.sin(y3 * 0.02 + i) * 5 + (r() - 0.5) * 4, y3 + 30);
            x.stroke();
            x.strokeStyle = pal[4]; x.lineWidth = 1.4; x.globalAlpha = (alfa == null ? 1 : alfa) * 0.55; x.beginPath(); x.moveTo(bx - 3, top);
            for (var y4 = top; y4 < bot; y4 += 30) x.lineTo(bx - 3 + Math.sin(y4 * 0.02 + i) * 5, y4 + 30);
            x.stroke(); x.globalAlpha = alfa == null ? 1 : alfa;
        }
        for (var k = 0; k < h / 26; k++) { var px = cx + (r() - 0.5) * w * 0.9, py = top + r() * h; x.strokeStyle = pal[3]; x.lineWidth = 1.6; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + 9, py + 3, px + 16 + r() * 8, py - 1); x.stroke(); }
        for (var m = 0; m < 5; m++) { var my = bot - 30 - r() * h * 0.6; elip(x, cx - w * 0.35 + r() * 20, my, 18 + r() * 14, 9 + r() * 6, pal[5], r() - 0.5); }
        x.fillStyle = lin(x, cx - w / 2, 0, cx + w / 2, 0, [[0, "rgba(255,240,190,0.18)"], [0.3, "rgba(255,240,190,0)"], [1, "rgba(0,0,0,0.3)"]]); x.fillRect(cx - w, top, w * 2, h);
        x.restore();
        x.restore();
    }
    function lejanos() {
        var c = cv(1600, 900), x = c.getContext("2d"), r = rn(31);
        for (var capa = 0; capa < 2; capa++) {
            var pal = capa ? ["#6fb0b4", "#4f8e98", "#2f666f", "#2f666f", "#9ad0d0", "rgba(90,160,130,0.5)"] : ["#8cc4c0", "#6ba8ae", "#4d8890", "#4d8890", "#b5dcd8", "rgba(110,175,140,0.4)"];
            for (var i = 0; i < 12; i++) { var cx = (i + 0.5) * 133 + (r() - 0.5) * 70 + capa * 50; tronco(x, cx, -20, 610 - capa * 20, 20 + r() * 26, 40 + i + capa * 20, pal, capa ? 0.55 : 0.38); }
        }
        x.fillStyle = lin(x, 0, 380, 0, 640, [[0, "rgba(190,235,210,0)"], [1, "rgba(200,240,210,0.7)"]]); x.fillRect(0, 380, 1600, 270);
        put("lejanos", c);
    }
    function medios() {
        var c = cv(1600, 900), x = c.getContext("2d");
        var pal = ["#9a7650", "#5f4430", "#2b1f15", "#1e140c", "#d3a874", "rgba(90,170,60,0.85)"];
        TRONCOS.forEach(function (t, i) { tronco(x, t.x, -30, 680, t.w, 70 + i * 9, pal, 1); });
        put("medios", c);
        // hojas de copa y lianas
        var d = cv(1600, 240), y = d.getContext("2d"), r = rn(77);
        for (var i = 0; i < 150; i++) {
            var px = r() * 1600, py = -10 + r() * 150 * (0.4 + 0.6 * Math.abs(Math.sin(px / 210))), rr = 34 + r() * 56, tone = r();
            y.fillStyle = tone > 0.7 ? "#2f7d3a" : tone > 0.35 ? "#1f5f31" : "#144a2a"; y.globalAlpha = 0.95; y.beginPath(); y.arc(px, py, rr, 0, TAU); y.fill();
            if (r() > 0.55) { y.fillStyle = "rgba(190,240,120,0.35)"; y.beginPath(); y.arc(px - rr * 0.25, py - rr * 0.3, rr * 0.55, 0, TAU); y.fill(); }
        }
        y.globalAlpha = 1;
        for (var v = 0; v < 12; v++) { var vx = 60 + r() * 1480, vl = 60 + r() * 110; y.strokeStyle = "#2c6b30"; y.lineWidth = 3; y.beginPath(); y.moveTo(vx, 80); y.quadraticCurveTo(vx + 8, 80 + vl * 0.5, vx - 4, 80 + vl); y.stroke(); for (var q = 1; q < 5; q++) elip(y, vx + (q % 2 ? 5 : -5), 80 + q * vl / 5, 8, 4, "#3f9a46", 0.6); }
        y.fillStyle = lin(y, 0, 0, 0, 240, [[0, "rgba(5,30,20,0.45)"], [1, "rgba(5,30,20,0)"]]); y.fillRect(0, 0, 1600, 240);
        put("copa", d);
    }
    function hojaSeca(x, cx, cy, s, rot, col) {
        x.save(); x.translate(cx, cy); x.rotate(rot); x.scale(s, s);
        x.beginPath(); x.moveTo(-18, 0); x.bezierCurveTo(-8, -12, 10, -12, 20, 0); x.bezierCurveTo(10, 12, -8, 12, -18, 0); x.fillStyle = col; x.fill();
        x.strokeStyle = "rgba(60,25,5,0.6)"; x.lineWidth = 1.3; x.beginPath(); x.moveTo(-18, 0); x.lineTo(18, 0); x.moveTo(-4, 0); x.lineTo(4, -6); x.moveTo(-4, 0); x.lineTo(4, 6); x.stroke();
        x.restore();
    }
    function suelo() {
        var c = cv(1600, 900), x = c.getContext("2d"), r = rn(5), top = function (px) { return 590 + Math.sin(px / 190) * 14 + Math.sin(px / 61) * 4; };
        x.beginPath(); x.moveTo(0, 900); for (var px = 0; px <= 1600; px += 20) x.lineTo(px, top(px)); x.lineTo(1600, 900); x.closePath();
        x.fillStyle = lin(x, 0, 570, 0, 900, [[0, "#4e8a3a"], [0.25, "#386b2c"], [1, "#1c3a1c"]]); x.fill();
        x.save(); x.clip();
        // manchas de luz que se cuela por la copa
        [[420, 700, 260, 60], [1180, 690, 280, 70], [800, 640, 360, 40], [160, 800, 220, 50], [1450, 820, 200, 50]].forEach(function (m) { x.save(); x.translate(m[0], m[1]); x.scale(1, m[3] / m[2]); x.fillStyle = rad(x, 0, 0, 0, m[2], [[0, "rgba(255,244,170,0.32)"], [1, "rgba(255,244,170,0)"]]); x.beginPath(); x.arc(0, 0, m[2], 0, TAU); x.fill(); x.restore(); });
        for (var i = 0; i < 40; i++) { elip(x, r() * 1600, 600 + r() * 300, 30 + r() * 60, 8 + r() * 14, "rgba(90,180,60," + (0.2 + r() * 0.25) + ")", 0); }
        for (var g = 0; g < 380; g++) {
            var gx = r() * 1600, gy = top(gx) + r() * 20 + r() * (g % 3 ? 300 : 40), h = 8 + r() * 18;
            x.strokeStyle = ["#5fa346", "#3e7a30", "#79c050"][g % 3]; x.lineWidth = 2; x.beginPath(); x.moveTo(gx, gy); x.quadraticCurveTo(gx + (r() - 0.5) * 8, gy - h * 0.6, gx + (r() - 0.5) * 14, gy - h); x.stroke();
        }
        var cols = ["#d8782b", "#b9531a", "#e8a23a", "#8a4a1c", "#c9892f"];
        for (var l = 0; l < 160; l++) hojaSeca(x, r() * 1600, 620 + r() * 280, 0.5 + r() * 0.7, r() * TAU, cols[l % 5]);
        // rocas
        [[70, 700, 54], [1530, 650, 46], [760, 608, 34], [1380, 860, 52], [220, 860, 40]].forEach(function (k) {
            elip(x, k[0] + 6, k[1] + k[2] * 0.5, k[2] * 1.05, k[2] * 0.26, "rgba(0,0,0,0.35)");
            x.save(); x.translate(k[0], k[1]); x.beginPath(); x.ellipse(0, 0, k[2], k[2] * 0.66, 0, 0, TAU); x.fillStyle = rad(x, 0, 0, 0, k[2], [[0, "#b6bcb0"], [0.6, "#7a8076"], [1, "#44493f"]], -k[2] * 0.3, -k[2] * 0.3); x.fill();
            elip(x, -k[2] * 0.2, -k[2] * 0.4, k[2] * 0.4, k[2] * 0.14, "rgba(255,255,255,0.3)", -0.3);
            elip(x, k[2] * 0.2, -k[2] * 0.55, k[2] * 0.6, k[2] * 0.2, "#4d9a2a"); elip(x, k[2] * 0.1, -k[2] * 0.6, k[2] * 0.4, k[2] * 0.12, "#8ed05a");
            x.restore();
        });
        // flores
        for (var f = 0; f < 34; f++) {
            var fx = r() < 0.5 ? r() * 340 : 1260 + r() * 340, fy = 640 + r() * 250, pc = ["#ffd54a", "#ff8fb4", "#fff6e0", "#b9a2ff", "#ff9a5a"][f % 5];
            x.strokeStyle = "#3f8a35"; x.lineWidth = 2.2; x.beginPath(); x.moveTo(fx, fy + 16); x.quadraticCurveTo(fx + 3, fy + 8, fx, fy); x.stroke();
            for (var p = 0; p < 5; p++) elip(x, fx + Math.cos(p * 1.256) * 5.5, fy + Math.sin(p * 1.256) * 5.5, 4.4, 2.6, pc, p * 1.256);
            disco(x, fx, fy, 2.6, "#ffb300");
        }
        x.restore();
        put("suelo", c);
    }
    function planta(clave, w, h, tipo, seed) {
        var c = cv(w, h), x = c.getContext("2d"), r = rn(seed), bx = w / 2, by = h - 6;
        var hojas = tipo === 0 ? 9 : 7;
        for (var i = 0; i < hojas; i++) {
            var a = -1.25 + i * (2.5 / (hojas - 1)) + (r() - 0.5) * 0.12, L = (h - 30) * (0.62 + r() * 0.38);
            x.save(); x.translate(bx, by); x.rotate(a);
            if (tipo === 0) {
                x.strokeStyle = "#2d6a2a"; x.lineWidth = 4; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(14, -L * 0.5, 0, -L); x.stroke();
                for (var k = 1; k < 16; k++) {
                    var t = k / 16, ll = (1 - t * 0.85) * 34, y = -L * t, xx = Math.sin(t * Math.PI) * 9;
                    [-1, 1].forEach(function (s) { x.save(); x.translate(xx, y); x.rotate(s * 1.05); x.beginPath(); x.ellipse(s * ll / 2, 0, ll / 2, 4.4, 0, 0, TAU); x.fillStyle = (k + i) % 2 ? "#3f9a3c" : "#55b34a"; x.fill(); x.restore(); });
                }
            } else {
                x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(-26, -L * 0.3, -22, -L * 0.8, 0, -L); x.bezierCurveTo(22, -L * 0.8, 26, -L * 0.3, 0, 0); x.fillStyle = lin(x, -26, 0, 26, 0, [[0, "#2d7a34"], [0.5, "#58b84a"], [1, "#2a6e2e"]]); x.fill();
                x.strokeStyle = "rgba(220,255,180,0.55)"; x.lineWidth = 2; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -L * 0.92); x.stroke();
            }
            x.restore();
        }
        if (tipo === 1) for (var f = 0; f < 3; f++) { var fx = bx + (f - 1) * 38, fy = by - 150 - f % 2 * 36; x.strokeStyle = "#2d6a2a"; x.lineWidth = 3; x.beginPath(); x.moveTo(bx + (f - 1) * 8, by); x.quadraticCurveTo(fx, by - 80, fx, fy); x.stroke(); for (var p = 0; p < 6; p++) elip(x, fx + Math.cos(p * 1.047) * 11, fy + Math.sin(p * 1.047) * 11, 9, 5.5, ["#ff8fb4", "#ffd54a", "#b9a2ff"][f], p * 1.047); disco(x, fx, fy, 5, "#ffb300"); }
        x.fillStyle = lin(x, 0, 0, 0, h, [[0, "rgba(0,0,0,0)"], [1, "rgba(0,10,0,0.45)"]]); x.globalCompositeOperation = "source-atop"; x.fillRect(0, 0, w, h);
        put(clave, c);
    }

    // ------------------------------------------------------------------ radar
    function engranaje(clave, R, dientes, hueco, tono) {
        var s = Math.ceil(R * 2 + 8), c = cv(s, s), x = c.getContext("2d"), m = s / 2, ri = R * 0.78;
        x.beginPath();
        for (var i = 0; i < dientes; i++) {
            var a = i / dientes * TAU, w = TAU / dientes;
            [[-0.34, ri], [-0.2, R], [0.2, R], [0.34, ri]].forEach(function (p) { x.lineTo(m + Math.cos(a + p[0] * w * 2) * p[1], m + Math.sin(a + p[0] * w * 2) * p[1]); });
        }
        x.closePath();
        x.fillStyle = lin(x, 0, 0, s, s, tono); x.fill(); x.lineWidth = 3; x.strokeStyle = "#3a2a14"; x.stroke();
        disco(x, m, m, ri * 0.72, "rgba(0,0,0,0.25)"); disco(x, m, m, ri * 0.66, lin(x, 0, 0, s, s, tono));
        for (var k = 0; k < 5; k++) { var a2 = k / 5 * TAU; x.beginPath(); x.arc(m + Math.cos(a2) * ri * 0.38, m + Math.sin(a2) * ri * 0.38, ri * 0.17, 0, TAU); x.fillStyle = "#2a1c0c"; x.fill(); }
        disco(x, m, m, hueco, "#2a1c0c"); disco(x, m, m, hueco * 0.5, "#c9a14a");
        x.strokeStyle = "rgba(255,255,230,0.5)"; x.lineWidth = 2; x.beginPath(); x.arc(m, m, ri * 0.66, 3.6, 4.6); x.stroke();
        put(clave, c);
    }
    function radarBase() {
        var c = cv(640, 240), x = c.getContext("2d"), cx = 320, cy = 112;
        // sombra y costado de metal
        elip(x, cx, cy + 82, 310, 40, "rgba(0,0,0,0.35)");
        x.beginPath(); x.ellipse(cx, cy + 30, 304, 74, 0, 0, Math.PI); x.lineTo(cx - 304, cy); x.ellipse(cx, cy, 304, 74, 0, Math.PI, 0, true); x.closePath();
        x.fillStyle = lin(x, 16, 0, 624, 0, [[0, "#3a3d44"], [0.25, "#a6adb8"], [0.5, "#5b616c"], [0.8, "#2c2f36"], [1, "#4a4e58"]]); x.fill();
        x.beginPath(); x.ellipse(cx, cy + 30, 304, 74, 0, 0, Math.PI); x.strokeStyle = "#1d1f24"; x.lineWidth = 3; x.stroke();
        // tapa de madera
        elip(x, cx, cy, 304, 74, lin(x, 0, 40, 0, 190, [[0, "#c8905a"], [1, "#8a5a30"]]));
        x.save(); x.beginPath(); x.ellipse(cx, cy, 300, 70, 0, 0, TAU); x.clip();
        for (var i = 0; i < 9; i++) { x.strokeStyle = i % 2 ? "rgba(90,50,20,0.35)" : "rgba(255,225,170,0.25)"; x.lineWidth = 2; x.beginPath(); x.ellipse(cx, cy, 300 - i * 30, 70 - i * 7.5, 0, 0, TAU); x.stroke(); }
        x.restore();
        x.strokeStyle = "#e0b27a"; x.lineWidth = 2.5; x.beginPath(); x.ellipse(cx, cy, 300, 70, 0, Math.PI * 1.05, Math.PI * 1.95); x.stroke();
        x.strokeStyle = "#2a1c0c"; x.lineWidth = 4; x.beginPath(); x.ellipse(cx, cy, 304, 74, 0, 0, TAU); x.stroke();
        // anillo de metal interior y remaches
        x.lineWidth = 9; x.strokeStyle = lin(x, 60, 0, 580, 0, [[0, "#6a707c"], [0.5, "#d6dbe3"], [1, "#6a707c"]]); x.beginPath(); x.ellipse(cx, cy, 250, 54, 0, 0, TAU); x.stroke();
        x.lineWidth = 2; x.strokeStyle = "#2a2d34"; x.beginPath(); x.ellipse(cx, cy, 255, 58, 0, 0, TAU); x.stroke();
        for (var k = 0; k < 16; k++) { var a = k / 16 * TAU; disco(x, cx + Math.cos(a) * 276, cy + Math.sin(a) * 63, 4.5, "#c9ced6"); disco(x, cx + Math.cos(a) * 276 - 1, cy + Math.sin(a) * 63 - 1, 1.8, "#fff"); }
        // tres casquillos para las luces (en el borde delantero)
        [[210, 138], [320, 146], [430, 138]].forEach(function (p) { disco(x, p[0], p[1] + 3, 28, "rgba(0,0,0,0.35)"); disco(x, p[0], p[1], 27, lin(x, 0, p[1] - 27, 0, p[1] + 27, [[0, "#d6dbe3"], [1, "#4b505a"]])); disco(x, p[0], p[1], 21, "#15171b"); disco(x, p[0], p[1], 19, rad(x, p[0], p[1], 0, 19, [[0, "#2a2d34"], [1, "#0c0d10"]])); });
        put("radarBase", c);
    }
    function radarBisel() {
        var c = cv(300, 300), x = c.getContext("2d"), m = 150;
        disco(x, m, m, 144, lin(x, 0, 0, 300, 300, [[0, "#e8ecf2"], [0.35, "#8b919c"], [0.7, "#454a54"], [1, "#9aa1ad"]]));
        disco(x, m, m, 112, "#23262c");
        x.lineWidth = 3; x.strokeStyle = "#1a1c20"; x.beginPath(); x.arc(m, m, 144, 0, TAU); x.stroke(); x.beginPath(); x.arc(m, m, 112, 0, TAU); x.stroke();
        for (var i = 0; i < 36; i++) { var a = i / 36 * TAU, big = i % 3 === 0; x.strokeStyle = big ? "#ffd66b" : "#232830"; x.lineWidth = big ? 4 : 2; x.beginPath(); x.moveTo(m + Math.cos(a) * (big ? 118 : 124), m + Math.sin(a) * (big ? 118 : 124)); x.lineTo(m + Math.cos(a) * 136, m + Math.sin(a) * 136); x.stroke(); }
        for (var k = 0; k < 6; k++) { var b = k / 6 * TAU + 0.26; disco(x, m + Math.cos(b) * 128, m + Math.sin(b) * 128, 6.5, "#2c3037"); disco(x, m + Math.cos(b) * 128 - 1, m + Math.sin(b) * 128 - 1, 3.4, "#c9ced6"); }
        x.strokeStyle = "rgba(255,255,255,0.7)"; x.lineWidth = 3; x.beginPath(); x.arc(m, m, 140, 3.4, 4.6); x.stroke();
        put("radarBisel", c);
    }
    function radarAro() {
        var c = cv(380, 380), x = c.getContext("2d"), m = 190;
        [[0, 1.5, 12], [2.2, 3.4, 9], [4.1, 5.5, 14]].forEach(function (s, i) {
            x.lineCap = "round"; x.strokeStyle = i === 1 ? "rgba(255,226,140,0.95)" : "rgba(130,255,240,0.95)"; x.lineWidth = s[2]; x.shadowColor = i === 1 ? "#ffd66b" : "#7ff5e8"; x.shadowBlur = 16;
            x.beginPath(); x.arc(m, m, 168, s[0], s[1]); x.stroke();
        });
        x.shadowBlur = 0; x.strokeStyle = "rgba(190,255,250,0.35)"; x.lineWidth = 2; x.setLineDash([3, 12]); x.beginPath(); x.arc(m, m, 156, 0, TAU); x.stroke(); x.setLineDash([]);
        put("radarAro", c);
    }
    function radarVidrio() {
        var c = cv(230, 230), x = c.getContext("2d"), m = 115;
        x.fillStyle = rad(x, m, m, 0, 108, [[0, "rgba(120,255,240,0.05)"], [0.8, "rgba(60,200,200,0.1)"], [1, "rgba(0,80,90,0.4)"]]); x.beginPath(); x.arc(m, m, 108, 0, TAU); x.fill();
        x.strokeStyle = "rgba(255,255,255,0.75)"; x.lineWidth = 6; x.lineCap = "round"; x.beginPath(); x.arc(m, m, 94, 3.5, 4.55); x.stroke();
        x.lineWidth = 3; x.beginPath(); x.arc(m, m, 94, 5.4, 5.8); x.stroke();
        elip(x, 70, 64, 26, 12, "rgba(255,255,255,0.35)", -0.7);
        put("radarVidrio", c);
    }
    function orbe() {
        var c = cv(96, 96), x = c.getContext("2d");
        disco(x, 48, 48, 40, rad(x, 48, 48, 0, 40, [[0, "#ffffff"], [0.55, "#e8e8e8"], [1, "#9a9a9a"]], 34, 32));
        x.strokeStyle = "rgba(255,255,255,0.8)"; x.lineWidth = 3; x.beginPath(); x.arc(48, 48, 36, 3.4, 4.7); x.stroke();
        elip(x, 34, 30, 11, 6, "rgba(255,255,255,0.95)", -0.7);
        put("orbe", c);
    }

    // ------------------------------------------------------------------ proyecciones (pantalla del radar, 180 × 180)
    function glow(x, col, b) { x.shadowColor = col; x.shadowBlur = b || 10; }
    function hojaPict(x, cx, cy, s, rot, col) { x.save(); x.translate(cx, cy); x.rotate(rot); x.scale(s, s); x.beginPath(); x.moveTo(-20, 0); x.bezierCurveTo(-10, -18, 12, -16, 22, 0); x.bezierCurveTo(12, 16, -10, 18, -20, 0); x.fillStyle = col; x.fill(); x.strokeStyle = "rgba(0,40,20,0.55)"; x.lineWidth = 1.6; x.beginPath(); x.moveTo(-20, 0); x.lineTo(20, 0); x.stroke(); x.restore(); }
    function troncoDib(x, cx, cy, w, h, fuerte) {
        var r = rn(9), L = cx - w / 2, Rr = cx + w / 2, T = cy - h / 2, B = cy + h / 2;
        x.beginPath(); x.moveTo(L - w * 0.18, B); for (var y = B; y >= T; y -= h / 12) x.lineTo(L + (y === B ? 0 : Math.sin(y * 0.2) * w * 0.04) + (y > B - h * 0.12 ? -w * 0.08 : 0), y);
        for (var y2 = T; y2 <= B; y2 += h / 12) x.lineTo(Rr + Math.sin(y2 * 0.23) * w * 0.04 + (y2 > B - h * 0.12 ? w * 0.08 : 0), y2); x.closePath();
        x.fillStyle = lin(x, L, 0, Rr, 0, [[0, "#9a6a3c"], [0.5, "#6a4426"], [1, "#3a2414"]]); x.fill();
        // capa exterior rugosa: borde grueso con grietas resaltadas
        x.save(); x.strokeStyle = fuerte ? "#ffc27a" : "#ffb066"; x.lineWidth = fuerte ? 7 : 5; x.lineJoin = "round"; glow(x, "#ff9a3c", fuerte ? 18 : 10); x.stroke(); x.restore();
        x.strokeStyle = "rgba(30,15,5,0.8)"; x.lineWidth = 2; for (var i = 0; i < 9; i++) { var bx = L + w * (0.12 + i * 0.1) + (r() - 0.5) * 6; x.beginPath(); x.moveTo(bx, T + 6); for (var yy = T + 6; yy < B; yy += h / 9) x.lineTo(bx + (r() - 0.5) * 9, yy + h / 9); x.stroke(); }
        x.strokeStyle = "rgba(255,210,150,0.55)"; x.lineWidth = 1.6; for (var j = 0; j < 7; j++) { var bx2 = L + w * (0.08 + j * 0.13); x.beginPath(); x.moveTo(bx2 - 3, T + 10); x.lineTo(bx2 - 1 + (r() - 0.5) * 8, B - 8); x.stroke(); }
    }
    var PROY = {
        rugosa: function (x) { var r = rn(2); glow(x, "#ff9a3c", 12); x.strokeStyle = "#ffb066"; x.lineWidth = 5; x.lineJoin = "round"; for (var f = 0; f < 3; f++) { x.beginPath(); x.moveTo(30, 66 + f * 26); for (var p = 36; p <= 150; p += 7) x.lineTo(p, 66 + f * 26 + (r() - 0.5) * 18 * (f === 1 ? 1.3 : 1)); x.stroke(); } x.lineWidth = 3; x.strokeStyle = "#fff0d0"; x.beginPath(); x.moveTo(46, 52); x.lineTo(66, 76); x.lineTo(58, 100); x.lineTo(80, 128); x.moveTo(120, 50); x.lineTo(108, 80); x.lineTo(128, 114); x.stroke(); },
        lisa: function (x) { glow(x, "#bfe9ff", 12); x.fillStyle = lin(x, 30, 60, 150, 120, [[0, "rgba(220,245,255,0.95)"], [1, "rgba(120,190,230,0.9)"]]); redondo(x, 30, 62, 120, 58, 16); x.fill(); x.shadowBlur = 0; x.strokeStyle = "rgba(255,255,255,0.9)"; x.lineWidth = 4; x.lineCap = "round"; [[44, 78, 100, 74], [44, 92, 120, 88], [60, 106, 136, 104]].forEach(function (l) { x.beginPath(); x.moveTo(l[0], l[1]); x.lineTo(l[2], l[3]); x.stroke(); }); },
        suave: function (x) { glow(x, "#ffd1e6", 12); x.strokeStyle = "#ffd1e6"; x.lineWidth = 4.5; x.lineCap = "round"; for (var f = 0; f < 4; f++) { x.beginPath(); x.moveTo(28, 62 + f * 18); for (var p = 0; p < 6; p++) x.quadraticCurveTo(28 + p * 20 + 10, 62 + f * 18 - 14 * (p % 2 ? -1 : 1), 28 + (p + 1) * 20, 62 + f * 18); x.stroke(); } x.fillStyle = "#fff"; [[58, 52], [110, 50], [140, 78], [44, 128]].forEach(function (p) { x.beginPath(); x.arc(p[0], p[1], 3.4, 0, TAU); x.fill(); }); },
        crujiente: function (x) { glow(x, "#ffc680", 12); hojaPict(x, 90, 90, 2.1, -0.5, "#ff9f3d"); x.shadowBlur = 0; x.strokeStyle = "#fff0c8"; x.lineWidth = 4; x.lineJoin = "round"; x.beginPath(); x.moveTo(72, 52); x.lineTo(86, 78); x.lineTo(76, 92); x.lineTo(98, 110); x.lineTo(92, 132); x.stroke(); [[116, 62], [126, 104], [58, 126]].forEach(function (p) { x.fillStyle = "#ffc680"; x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(p[0] + 9, p[1] + 3); x.lineTo(p[0] + 3, p[1] + 10); x.fill(); }); },
        dura: function (x) { glow(x, "#cfd6ff", 12); var p = function (a, c) { x.beginPath(); x.moveTo(a[0], a[1]); for (var i = 2; i < a.length; i += 2) x.lineTo(a[i], a[i + 1]); x.closePath(); x.fillStyle = c; x.fill(); x.strokeStyle = "#fff"; x.lineWidth = 3; x.stroke(); }; p([90, 44, 138, 68, 90, 92, 42, 68], "#dfe4ff"); p([42, 68, 90, 92, 90, 142, 42, 118], "#9aa5e8"); p([138, 68, 90, 92, 90, 142, 138, 118], "#6a76c4"); },
        natural: function (x) { glow(x, "#8dff9a", 12); hojaPict(x, 64, 96, 1.6, -0.9, "#52d96a"); hojaPict(x, 116, 92, 1.5, 0.8, "#7cf08a"); hojaPict(x, 90, 62, 1.3, -1.57, "#3fc45a"); x.shadowBlur = 0; x.strokeStyle = "#bfffc8"; x.lineWidth = 4; x.lineCap = "round"; x.beginPath(); x.moveTo(90, 132); x.quadraticCurveTo(88, 116, 90, 96); x.stroke(); var r = rn(4); for (var i = 0; i < 14; i++) { x.fillStyle = "rgba(190,255,200," + (0.4 + r() * 0.5) + ")"; x.beginPath(); x.arc(40 + r() * 100, 40 + r() * 100, 1.6 + r() * 2.4, 0, TAU); x.fill(); } },
        fabricado: function (x) { glow(x, "#b5c7ff", 12); var m = 90; x.fillStyle = "#b5c7ff"; x.beginPath(); for (var i = 0; i < 10; i++) { var a = i / 10 * TAU; [[-0.25, 38], [-0.15, 52], [0.15, 52], [0.25, 38]].forEach(function (p) { x.lineTo(m + Math.cos(a + p[0] * 1.2) * p[1], m + Math.sin(a + p[0] * 1.2) * p[1]); }); } x.closePath(); x.fill(); x.globalCompositeOperation = "destination-out"; x.beginPath(); x.arc(m, m, 18, 0, TAU); x.fill(); x.globalCompositeOperation = "source-over"; x.shadowBlur = 0; x.strokeStyle = "#fff"; x.lineWidth = 3; x.beginPath(); x.arc(m, m, 28, 0.4, 2.2); x.stroke(); },
        tronco: function (x) { troncoDib(x, 90, 90, 56, 112, false); },
        semilla: function (x) { glow(x, "#e8d28a", 12); x.fillStyle = lin(x, 60, 70, 120, 140, [[0, "#f2e2a0"], [1, "#b8923a"]]); x.beginPath(); x.moveTo(90, 56); x.bezierCurveTo(130, 70, 128, 130, 90, 142); x.bezierCurveTo(54, 130, 52, 70, 90, 56); x.fill(); x.shadowBlur = 0; x.strokeStyle = "#7a5a14"; x.lineWidth = 3; x.stroke(); x.strokeStyle = "#7de08a"; x.lineWidth = 5; x.lineCap = "round"; x.beginPath(); x.moveTo(90, 56); x.quadraticCurveTo(90, 40, 100, 32); x.stroke(); hojaPict(x, 108, 30, 0.8, -0.5, "#7de08a"); hojaPict(x, 82, 40, 0.7, 2.6, "#7de08a"); },
        piedra_musgo: function (x) { glow(x, "#a8e6a0", 10); x.fillStyle = lin(x, 40, 70, 140, 140, [[0, "#c9d0c8"], [1, "#6a736c"]]); x.beginPath(); x.moveTo(36, 128); x.bezierCurveTo(30, 80, 66, 56, 100, 62); x.bezierCurveTo(142, 70, 152, 110, 144, 128); x.closePath(); x.fill(); x.shadowBlur = 0; var r = rn(6); for (var i = 0; i < 22; i++) { x.fillStyle = ["#7de050", "#58b83a", "#a8f070"][i % 3]; x.beginPath(); x.arc(50 + r() * 80, 64 + r() * 24 + Math.abs(i % 5 - 2) * 3, 4 + r() * 6, 0, TAU); x.fill(); } },
        otono: function (x) { glow(x, "#ff9a4a", 12); hojaPict(x, 98, 78, 2.2, 0.7, "#ff8a30"); x.shadowBlur = 0; x.strokeStyle = "rgba(255,200,140,0.8)"; x.lineWidth = 3; x.setLineDash([2, 8]); x.lineCap = "round"; x.beginPath(); x.moveTo(50, 36); x.bezierCurveTo(30, 70, 80, 90, 60, 140); x.stroke(); x.setLineDash([]); },
        pajaro: function (x) { glow(x, "#9fe0ff", 12); x.fillStyle = "#bfeaff"; x.beginPath(); x.ellipse(88, 96, 34, 24, -0.2, 0, TAU); x.fill(); x.beginPath(); x.arc(122, 76, 15, 0, TAU); x.fill(); x.fillStyle = "#ffb347"; x.beginPath(); x.moveTo(135, 72); x.lineTo(154, 78); x.lineTo(135, 84); x.fill(); x.fillStyle = "#8ad0f0"; x.beginPath(); x.moveTo(60, 100); x.lineTo(24, 86); x.lineTo(30, 112); x.fill(); x.fillStyle = "#6bbce6"; x.beginPath(); x.ellipse(86, 94, 20, 12, -0.5, 0, TAU); x.fill(); x.shadowBlur = 0; disco(x, 126, 74, 3.4, "#102a3a"); x.strokeStyle = "#ffb347"; x.lineWidth = 3; x.beginPath(); x.moveTo(84, 120); x.lineTo(84, 138); x.moveTo(98, 120); x.lineTo(98, 138); x.stroke(); },
        rio: function (x) { glow(x, "#6fc3ff", 12); x.strokeStyle = "#7fd0ff"; x.lineWidth = 5; x.lineCap = "round"; for (var f = 0; f < 4; f++) { x.beginPath(); x.moveTo(26, 56 + f * 24); for (var p = 0; p < 4; p++) x.quadraticCurveTo(26 + p * 32 + 16, 56 + f * 24 + (p % 2 ? 12 : -12), 26 + (p + 1) * 32, 56 + f * 24); x.stroke(); } x.shadowBlur = 0; [[50, 128], [110, 130], [136, 120]].forEach(function (p) { elip(x, p[0], p[1], 12, 7, "#c9d6df"); }); },
        caracol: function (x) { glow(x, "#ffd27a", 12); x.strokeStyle = "#ffd27a"; x.lineWidth = 6; x.lineCap = "round"; x.beginPath(); for (var t = 0; t < 14; t += 0.2) { var rr = 4 + t * 3.4; x.lineTo(104 + Math.cos(t) * rr, 82 + Math.sin(t) * rr); } x.stroke(); x.shadowBlur = 0; x.strokeStyle = "#fff3cf"; x.lineWidth = 5; x.beginPath(); x.moveTo(28, 134); x.quadraticCurveTo(64, 142, 120, 134); x.stroke(); x.beginPath(); x.moveTo(40, 134); x.quadraticCurveTo(30, 112, 40, 96); x.stroke(); x.lineWidth = 2.5; x.beginPath(); x.moveTo(40, 98); x.lineTo(34, 84); x.moveTo(44, 98); x.lineTo(50, 84); x.stroke(); },
        oveja: function (x) { glow(x, "#ffffff", 10); x.fillStyle = "#f4f4f4"; [[70, 84], [92, 74], [114, 84], [80, 100], [104, 100], [92, 94]].forEach(function (p) { x.beginPath(); x.arc(p[0], p[1], 19, 0, TAU); x.fill(); }); x.shadowBlur = 0; x.fillStyle = "#3a3f4a"; x.beginPath(); x.ellipse(136, 92, 15, 18, 0.2, 0, TAU); x.fill(); disco(x, 140, 88, 2.8, "#fff"); x.fillRect(80, 112, 7, 22); x.fillRect(110, 112, 7, 22); },
        idle: function (x) { glow(x, "#7ff5e8", 8); x.strokeStyle = "rgba(127,245,232,0.7)"; x.lineWidth = 2; [22, 42, 62].forEach(function (r) { x.beginPath(); x.arc(90, 90, r, 0, TAU); x.stroke(); }); x.beginPath(); x.moveTo(90, 26); x.lineTo(90, 154); x.moveTo(26, 90); x.lineTo(154, 90); x.stroke(); x.shadowBlur = 0; x.fillStyle = lin(x, 90, 90, 150, 50, [[0, "rgba(127,245,232,0.55)"], [1, "rgba(127,245,232,0)"]]); x.beginPath(); x.moveTo(90, 90); x.arc(90, 90, 64, -1.1, -0.2); x.closePath(); x.fill(); [[112, 64], [60, 110], [120, 118]].forEach(function (p) { disco(x, p[0], p[1], 3.4, "#d6fff9"); }); }
    };
    function proyecciones() {
        Object.keys(PROY).forEach(function (k) {
            var c = cv(180, 180), x = c.getContext("2d");
            x.fillStyle = rad(x, 90, 90, 0, 88, [[0, "#0f5558"], [0.7, "#06302f"], [1, "#03181a"]]); x.beginPath(); x.arc(90, 90, 88, 0, TAU); x.fill();
            x.save(); x.beginPath(); x.arc(90, 90, 86, 0, TAU); x.clip(); x.strokeStyle = "rgba(120,255,240,0.12)"; x.lineWidth = 1; for (var i = 10; i < 180; i += 18) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 180); x.moveTo(0, i); x.lineTo(180, i); x.stroke(); } x.restore();
            x.save(); PROY[k](x); x.restore();
            x.strokeStyle = "rgba(127,245,232,0.9)"; x.lineWidth = 3; x.beginPath(); x.arc(90, 90, 86, 0, TAU); x.stroke();
            put("proy_" + k, c);
        });
        var t = cv(300, 500), x2 = t.getContext("2d"); troncoDib(x2, 150, 260, 120, 420, true); put("troncoSil", t);
    }

    // ------------------------------------------------------------------ escenarios de cada nivel
    function bandeja() {
        var c = cv(1240, 200), x = c.getContext("2d"), r = rn(13);
        elip(x, 620, 176, 610, 24, "rgba(0,0,0,0.35)");
        redondo(x, 6, 24, 1228, 156, 26); x.fillStyle = lin(x, 0, 24, 0, 180, [[0, "#c8905a"], [1, "#7a4a24"]]); x.fill(); x.strokeStyle = "#2a1c0c"; x.lineWidth = 4; x.stroke();
        redondo(x, 34, 48, 1172, 104, 18); x.fillStyle = lin(x, 0, 48, 0, 152, [[0, "#8a5a30"], [1, "#b57c46"]]); x.fill(); x.stroke();
        x.save(); redondo(x, 34, 48, 1172, 104, 18); x.clip();
        for (var i = 0; i < 6; i++) { x.strokeStyle = "rgba(60,30,10,0.4)"; x.lineWidth = 2; x.beginPath(); x.moveTo(34 + i * 196, 48); x.lineTo(34 + i * 196, 152); x.stroke(); }
        for (var k = 0; k < 40; k++) { var y = 54 + r() * 94; x.strokeStyle = "rgba(255,225,170," + (0.12 + r() * 0.15) + ")"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(40 + r() * 1100, y); x.quadraticCurveTo(100 + r() * 1100, y + (r() - 0.5) * 8, 160 + r() * 1100, y); x.stroke(); }
        x.fillStyle = lin(x, 0, 48, 0, 82, [[0, "rgba(0,0,0,0.4)"], [1, "rgba(0,0,0,0)"]]); x.fillRect(34, 48, 1172, 34); x.restore();
        x.strokeStyle = "rgba(255,230,180,0.6)"; x.lineWidth = 3; x.beginPath(); x.moveTo(40, 30); x.lineTo(1200, 30); x.stroke();
        [[30, 34], [1210, 34], [30, 170], [1210, 170]].forEach(function (p) { disco(x, p[0], p[1], 14, lin(x, 0, p[1] - 14, 0, p[1] + 14, [[0, "#e6eaf0"], [1, "#4b505a"]])); disco(x, p[0], p[1], 5, "#23262c"); });
        put("bandeja", c);
    }
    function hojaSuelta(clave, tipo, cols) {
        var c = cv(110, 80), x = c.getContext("2d"); x.translate(55, 40);
        x.beginPath();
        if (tipo === 0) { x.moveTo(-46, 0); x.bezierCurveTo(-30, -34, 20, -34, 46, 0); x.bezierCurveTo(20, 34, -30, 34, -46, 0); }
        else if (tipo === 1) { x.moveTo(-44, 0); x.lineTo(-24, -14); x.lineTo(-20, -30); x.lineTo(-4, -18); x.lineTo(10, -34); x.lineTo(18, -14); x.lineTo(44, -4); x.lineTo(22, 6); x.lineTo(30, 28); x.lineTo(6, 18); x.lineTo(-8, 32); x.lineTo(-14, 12); x.lineTo(-30, 18); x.closePath(); }
        else { x.moveTo(-48, 0); x.bezierCurveTo(-20, -20, 10, -22, 48, 0); x.bezierCurveTo(10, 22, -20, 20, -48, 0); }
        x.fillStyle = lin(x, -40, -30, 40, 30, cols); x.fill(); x.strokeStyle = "rgba(50,20,5,0.7)"; x.lineWidth = 2.4; x.stroke();
        x.strokeStyle = "rgba(255,225,170,0.7)"; x.lineWidth = 2; x.beginPath(); x.moveTo(-46, 0); x.lineTo(40, 0); x.moveTo(-10, 0); x.lineTo(10, -14); x.moveTo(-10, 0); x.lineTo(10, 14); x.moveTo(-26, 0); x.lineTo(-14, -10); x.moveTo(-26, 0); x.lineTo(-14, 10); x.stroke();
        for (var i = 0; i < 5; i++) { x.fillStyle = "rgba(60,25,5,0.35)"; x.beginPath(); x.arc(-20 + i * 13, (i % 2 ? 8 : -8), 2.6, 0, TAU); x.fill(); }
        put(clave, c);
    }
    function plataformas() {
        var c = cv(240, 150), x = c.getContext("2d");
        // hongo grande de repisa
        elip(x, 120, 128, 100, 14, "rgba(0,0,0,0.35)");
        x.fillStyle = lin(x, 80, 0, 160, 0, [[0, "#d9c6a0"], [0.5, "#f4e8cc"], [1, "#a89570"]]); x.beginPath(); x.moveTo(92, 52); x.quadraticCurveTo(98, 100, 84, 126); x.lineTo(156, 126); x.quadraticCurveTo(142, 100, 148, 52); x.closePath(); x.fill();
        x.strokeStyle = "#7a6a48"; x.lineWidth = 2.5; x.stroke();
        x.beginPath(); x.moveTo(14, 54); x.bezierCurveTo(14, 26, 70, 18, 120, 18); x.bezierCurveTo(170, 18, 226, 26, 226, 54); x.bezierCurveTo(226, 66, 170, 72, 120, 72); x.bezierCurveTo(70, 72, 14, 66, 14, 54); x.closePath();
        x.fillStyle = lin(x, 0, 18, 0, 72, [[0, "#e0623a"], [1, "#a8321f"]]); x.fill(); x.strokeStyle = "#5f1a0e"; x.lineWidth = 3.5; x.stroke();
        elip(x, 120, 34, 84, 12, "rgba(255,200,170,0.5)");
        [[52, 42, 8], [92, 30, 6], [150, 32, 9], [192, 44, 7], [122, 48, 6], [74, 56, 5]].forEach(function (p) { elip(x, p[0], p[1], p[2], p[2] * 0.6, "#fff3e0"); });
        put("hongo", c);
        var d = cv(240, 150), y = d.getContext("2d");
        elip(y, 120, 128, 104, 16, "rgba(0,0,0,0.38)");
        y.beginPath(); y.moveTo(16, 70); y.quadraticCurveTo(22, 40, 70, 34); y.quadraticCurveTo(120, 26, 172, 36); y.quadraticCurveTo(222, 44, 226, 72); y.quadraticCurveTo(232, 112, 206, 126); y.quadraticCurveTo(120, 140, 36, 126); y.quadraticCurveTo(10, 110, 16, 70); y.closePath();
        y.fillStyle = lin(y, 0, 30, 0, 140, [[0, "#b9beb4"], [0.5, "#80867b"], [1, "#4a4f45"]]); y.fill(); y.strokeStyle = "#33372f"; y.lineWidth = 3.5; y.stroke();
        elip(y, 120, 52, 92, 15, "rgba(255,255,255,0.28)");
        elip(y, 80, 44, 56, 12, "#58b04a"); elip(y, 70, 40, 38, 7, "#9be66a"); elip(y, 176, 50, 36, 9, "#4d9a3a");
        y.strokeStyle = "rgba(30,34,26,0.5)"; y.lineWidth = 2; y.beginPath(); y.moveTo(60, 90); y.lineTo(96, 104); y.lineTo(120, 96); y.moveTo(160, 84); y.lineTo(188, 108); y.stroke();
        put("piedraBase", d);
    }
    function nido() {
        var a = cv(250, 130), x = a.getContext("2d"), r = rn(3);
        elip(x, 125, 66, 108, 38, "#3a2410");
        for (var i = 0; i < 40; i++) { var an = r() * Math.PI, rx = 100 + r() * 12; x.strokeStyle = i % 2 ? "#6b4524" : "#8a5c32"; x.lineWidth = 2.6; x.beginPath(); x.ellipse(125, 66, rx, 34, 0, Math.PI + an - 0.3, Math.PI + an + 0.6); x.stroke(); }
        put("nidoAtras", a);
        var b = cv(250, 130), y = b.getContext("2d"), q = rn(8);
        y.beginPath(); y.moveTo(14, 64); y.bezierCurveTo(14, 118, 236, 118, 236, 64); y.bezierCurveTo(230, 80, 20, 80, 14, 64); y.closePath(); y.fillStyle = lin(y, 0, 60, 0, 112, [[0, "#9a6a3a"], [1, "#4a2c14"]]); y.fill();
        y.save(); y.clip(); for (var i2 = 0; i2 < 70; i2++) { var xx = 10 + q() * 230, yy = 66 + q() * 46; y.strokeStyle = i2 % 3 ? "#5a3a1c" : "#c9955a"; y.lineWidth = 2.4; y.beginPath(); y.moveTo(xx, yy); y.lineTo(xx + 20 + q() * 24, yy + (q() - 0.5) * 14); y.stroke(); } y.restore();
        y.strokeStyle = "#2a1c0c"; y.lineWidth = 3; y.beginPath(); y.moveTo(14, 64); y.bezierCurveTo(14, 118, 236, 118, 236, 64); y.stroke();
        for (var l = 0; l < 4; l++) hojaSeca(y, 40 + l * 56, 80 + (l % 2) * 8, 0.9, l, "#3f9a46");
        put("nidoFrente", b);
    }
    function ramaTelescopio() {
        var c = cv(1600, 320), x = c.getContext("2d"), r = rn(21);
        var pts = [[-20, 250], [230, 195], [470, 150], [800, 118], [1130, 150], [1370, 195], [1620, 250]];
        var trazo = function (w, col) { x.strokeStyle = col; x.lineWidth = w; x.lineCap = "round"; x.lineJoin = "round"; x.beginPath(); x.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length - 1; i++) x.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2); x.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]); x.stroke(); };
        trazo(46, "#2a1a0c"); trazo(38, "#6b4524"); trazo(24, "#8a5c32"); x.save(); x.translate(0, -8); trazo(7, "rgba(255,225,170,0.55)"); x.restore();
        for (var k = 0; k < 40; k++) { var px = r() * 1600, py = 150 + r() * 90; hojaSeca(x, px, py, 0.7 + r() * 0.5, r() * TAU, ["#3f9a46", "#2f7d3a", "#5cb84a"][k % 3]); }
        put("rama", c);
        var d = cv(1240, 50), y = d.getContext("2d");
        redondo(y, 4, 8, 1232, 34, 14); y.fillStyle = lin(y, 0, 8, 0, 42, [[0, "#9a6a3a"], [0.5, "#6b4524"], [1, "#3a2410"]]); y.fill(); y.strokeStyle = "#1e130a"; y.lineWidth = 3; y.stroke();
        redondo(y, 12, 12, 1216, 9, 4); y.fillStyle = "rgba(255,225,170,0.5)"; y.fill();
        for (var i = 0; i < 14; i++) { disco(y, 40 + i * 90, 30, 5.5, "#c9ced6"); disco(y, 39 + i * 90, 29, 2, "#fff"); }
        put("riel", d);
        var e = cv(150, 190), z = e.getContext("2d");
        elip(z, 75, 176, 56, 10, "rgba(0,0,0,0.35)");
        redondo(z, 30, 128, 90, 44, 12); z.fillStyle = lin(z, 0, 128, 0, 172, [[0, "#a87038"], [1, "#5a3818"]]); z.fill(); z.strokeStyle = "#2a1c0c"; z.lineWidth = 3.5; z.stroke();
        [[44, 176], [106, 176]].forEach(function (p) { disco(z, p[0], p[1], 10, "#2a2d34"); disco(z, p[0], p[1], 5, "#c9ced6"); });
        z.beginPath(); z.moveTo(50, 132); z.lineTo(58, 70); z.lineTo(92, 70); z.lineTo(100, 132); z.closePath(); z.fillStyle = lin(z, 40, 0, 110, 0, [[0, "#f0d27a"], [0.5, "#b8862a"], [1, "#6a4a10"]]); z.fill(); z.strokeStyle = "#4a3208"; z.stroke();
        z.beginPath(); z.ellipse(75, 66, 44, 14, 0, 0, TAU); z.fillStyle = lin(z, 30, 0, 120, 0, [[0, "#f6dc90"], [1, "#8a5e14"]]); z.fill(); z.stroke();
        z.beginPath(); z.ellipse(75, 64, 33, 9, 0, 0, TAU); z.fillStyle = rad(z, 75, 64, 0, 33, [[0, "#ffffee"], [0.6, "#fff3a8"], [1, "#e8c24a"]]); z.fill();
        z.strokeStyle = "rgba(255,255,255,0.9)"; z.lineWidth = 3; z.beginPath(); z.moveTo(56, 66); z.quadraticCurveTo(64, 58, 78, 58); z.stroke();
        put("visor", e);
        var f = cv(14, 64), w = f.getContext("2d");
        w.strokeStyle = "#8a6a3a"; w.lineWidth = 5; w.beginPath(); w.moveTo(7, 0); w.lineTo(7, 64); w.stroke(); w.strokeStyle = "#4a3416"; w.lineWidth = 1.6; for (var s = 0; s < 8; s++) { w.beginPath(); w.moveTo(3, s * 8); w.lineTo(11, s * 8 + 6); w.stroke(); }
        put("cuerda", f);
    }
    function raiz() {
        var c = cv(44, 44), x = c.getContext("2d");
        disco(x, 22, 22, 19, rad(x, 22, 22, 0, 19, [[0, "#c9955a"], [0.6, "#7a4a24"], [1, "#3a2410"]], 16, 14));
        x.strokeStyle = "rgba(30,15,5,0.55)"; x.lineWidth = 2; x.beginPath(); x.moveTo(8, 18); x.lineTo(34, 20); x.moveTo(10, 28); x.lineTo(32, 30); x.stroke();
        put("raizSeg", c);
        var d = cv(60, 60), y = d.getContext("2d");
        y.fillStyle = rad(y, 30, 30, 0, 28, [[0, "rgba(220,255,160,1)"], [0.4, "rgba(150,240,90,0.7)"], [1, "rgba(150,240,90,0)"]]); y.fillRect(0, 0, 60, 60); put("raizPunta", d);
    }
    function chapaEtiqueta() {
        var c = cv(150, 40), x = c.getContext("2d");
        redondo(x, 3, 3, 144, 34, 14); x.fillStyle = "rgba(10,25,22,0.72)"; x.fill(); x.strokeStyle = "rgba(255,255,255,0.6)"; x.lineWidth = 2; x.stroke(); put("chapa", c);
    }

    // ------------------------------------------------------------------ objetos (SVG → canvas)
    function rasterizar(clave, url, k) {
        return new Promise(function (resolve) {
            var img = new Image();
            img.onload = function () {
                var c = cv(Math.max(1, Math.round((img.width || 200) * k)), Math.max(1, Math.round((img.height || 200) * k)));
                c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
                put(clave, c, k); resolve(true);
            };
            img.onerror = function () { console.warn("[GraficosCorteza] no se pudo dibujar", url); resolve(false); };
            img.src = url;
        });
    }
    function preparar(cfg) {
        if (listo) return listo;
        particulas(); cielo(); lejanos(); medios(); suelo();
        planta("planta0", 330, 330, 0, 4); planta("planta1", 300, 380, 1, 9); planta("planta2", 260, 260, 0, 15);
        engranaje("engr1", 100, 14, 14, [[0, "#f0d27a"], [0.5, "#b8862a"], [1, "#5a3a0c"]]);
        engranaje("engr2", 56, 9, 9, [[0, "#e6eaf0"], [0.5, "#8b919c"], [1, "#3a3d44"]]);
        radarBase(); radarBisel(); radarAro(); radarVidrio(); orbe(); proyecciones();
        bandeja(); plataformas(); nido(); ramaTelescopio(); raiz(); chapaEtiqueta();
        hojaSuelta("hojaS0", 0, [[0, "#f0a53a"], [0.5, "#d2692a"], [1, "#8f3a14"]]);
        hojaSuelta("hojaS1", 1, [[0, "#e8c24a"], [0.5, "#c98a2a"], [1, "#7a4a14"]]);
        hojaSuelta("hojaS2", 2, [[0, "#c9852f"], [0.5, "#a85a1f"], [1, "#5e2e0c"]]);
        hojaSuelta("hojaS3", 0, [[0, "#9a6a30"], [0.5, "#7a4a22"], [1, "#43260f"]]);
        var objs = (cfg && cfg.objetos) || {}, tareas = [];
        Object.keys(objs).forEach(function (id) { tareas.push(rasterizar("obj-" + id, objs[id].img || "img/" + id + ".svg", 2)); });
        listo = Promise.all(tareas).then(function () { return true; });
        return listo;
    }

    global.GraficosCorteza = {
        preparar: preparar,
        lienzo: function (clave) { return cache[clave] || null; },
        claves: function () { return Object.keys(cache); },
        TRONCOS: TRONCOS
    };
})(typeof window !== "undefined" ? window : globalThis);
