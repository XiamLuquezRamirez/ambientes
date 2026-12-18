/**
 * GraficosCazador — arte de «¿Cuál Objeto Es el Intruso Que No Estaba Antes?» dibujado con canvas 2D y horneado UNA vez en texturas.
 *
 * Tres cuartos (desván con baúl, sótano del museo, cueva del pirata), la repisa de capturados, el frasco, la linterna, la tapa del baúl,
 * la cortina de telarañas y los brillos. Solo se hornea el escenario sorteado. Los objetos (SVG de img/) los rasteriza escena.js.
 * El lienzo del cuarto es más grande que el mundo de 1600 × 900 (sobrepasa OX, OY) para verse en cualquier pantalla horizontal.
 *
 *   GraficosCazador.claves(escenarioIdx)          → lista de claves de textura
 *   GraficosCazador.lienzo(clave, { cfg, escenario }) → canvas listo para textures.addCanvas
 *   GraficosCazador.puntos[tema]                  → posiciones de lo que la escena anima (goteras, antorchas, bombilla…)
 */
(function (global) {
    "use strict";

    var OX = -300, OY = -250, OW = 2200, OH = 1400;
    var SUELO = 560;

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

    var PUNTOS = {
        desvan: { bombilla: { x: 640, y: -20 }, luna: { x: 1190, y: 190 }, telas: [{ x: 0, y: 0, lado: 1 }, { x: 1600, y: 0, lado: -1 }] },
        museo: { gotas: [{ x: 372, y0: 78, y1: 640 }, { x: 1212, y0: 78, y1: 660 }], vitrinas: [{ x: 300, y: 300, w: 150, h: 270 }, { x: 800, y: 300, w: 150, h: 270 }, { x: 1300, y: 300, w: 150, h: 270 }] },
        cueva: { antorchas: [{ x: 500, y: 262 }, { x: 1100, y: 262 }], monedas: { x: 1380, y: 590, w: 140 }, gotas: [{ x: 330, y0: 70, y1: 735 }, { x: 960, y0: 90, y1: 770 }, { x: 1230, y0: 60, y1: 740 }] }
    };

    // ------------------------------------------------------------------ piezas sueltas de decorado

    function tela(ctx, x, y, dir, r, op) {
        // telaraña en una esquina: hilos radiales y arcos colgantes
        ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
        ctx.strokeStyle = "rgba(235,238,245," + (op || 0.5) + ")"; ctx.lineWidth = 1.6; ctx.lineCap = "round";
        var n = 7;
        for (var i = 0; i <= n; i++) { var a = i / n * Math.PI / 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); ctx.stroke(); }
        for (var k = 1; k <= 6; k++) {
            var rk = r * k / 6.4;
            ctx.beginPath();
            for (var j = 0; j <= n; j++) {
                var aj = j / n * Math.PI / 2, rj = rk * (1 - 0.1 * Math.sin(j * 1.7 + k));
                var px = Math.cos(aj) * rj, py = Math.sin(aj) * rj;
                if (j === 0) ctx.moveTo(px, py); else ctx.quadraticCurveTo(Math.cos(aj - Math.PI / 14) * rk * 0.86, Math.sin(aj - Math.PI / 14) * rk * 0.86, px, py);
            }
            ctx.stroke();
        }
        ctx.restore();
    }
    function baulAnt(ctx, x, y, w, h) {
        // baúl antiguo con tapa curva, flejes y cerradura
        ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.beginPath(); ctx.ellipse(x + w / 2, y + h + 4, w * 0.58, 12, 0, 0, 7); ctx.fill();
        ctx.fillStyle = lin(ctx, 0, y, 0, y + h, [[0, "#9a6a3a"], [1, "#5e3a1a"]]); rr(ctx, x, y + h * 0.32, w, h * 0.68, 8); ctx.fill();
        ctx.fillStyle = lin(ctx, 0, y, 0, y + h * 0.4, [[0, "#b07a44"], [1, "#74481f"]]);
        ctx.beginPath(); ctx.moveTo(x, y + h * 0.36); ctx.quadraticCurveTo(x + w / 2, y - h * 0.26, x + w, y + h * 0.36); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "#2b1a0c"; ctx.lineWidth = 3; ctx.stroke(); rr(ctx, x, y + h * 0.32, w, h * 0.68, 8); ctx.stroke();
        ctx.fillStyle = "#c9a13a";
        [0.14, 0.82].forEach(function (f) { ctx.fillRect(x + w * f, y + h * 0.02, w * 0.06, h * 0.98); });
        ctx.fillRect(x, y + h * 0.34, w, 7);
        ctx.fillStyle = "#f3d46a"; rr(ctx, x + w / 2 - 14, y + h * 0.3, 28, 34, 5); ctx.fill();
        ctx.fillStyle = "#2b1a0c"; ctx.beginPath(); ctx.arc(x + w / 2, y + h * 0.3 + 12, 4, 0, 7); ctx.fill(); ctx.fillRect(x + w / 2 - 2, y + h * 0.3 + 14, 4, 12);
    }
    function caja(ctx, x, y, w, h, col) {
        ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.fillRect(x + 6, y + h - 2, w, 8);
        ctx.fillStyle = lin(ctx, x, y, x + w, y + h, [[0, mezcla(col, "#ffffff", 0.12)], [1, mezcla(col, "#000000", 0.25)]]); rr(ctx, x, y, w, h, 4); ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,0.4)"; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = "rgba(240,220,170,0.7)"; ctx.fillRect(x + w / 2 - 9, y, 18, h);
    }
    function barril(ctx, x, y, w, h) {
        ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.beginPath(); ctx.ellipse(x, y + h / 2 + 4, w * 0.62, 11, 0, 0, 7); ctx.fill();
        ctx.fillStyle = lin(ctx, x - w / 2, 0, x + w / 2, 0, [[0, "#4a2a12"], [0.4, "#9a6034"], [1, "#4a2a12"]]);
        ctx.beginPath(); ctx.moveTo(x - w * 0.42, y - h / 2); ctx.quadraticCurveTo(x - w * 0.62, y, x - w * 0.42, y + h / 2); ctx.lineTo(x + w * 0.42, y + h / 2); ctx.quadraticCurveTo(x + w * 0.62, y, x + w * 0.42, y - h / 2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#2b2b30";
        [-0.32, 0.32].forEach(function (f) { rr(ctx, x - w * 0.58, y + h * f - 5, w * 1.16, 10, 3); ctx.fill(); });
        ctx.fillStyle = "#6b4222"; ctx.beginPath(); ctx.ellipse(x, y - h / 2, w * 0.42, 9, 0, 0, 7); ctx.fill();
    }
    function vigneta(ctx, op) {
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = rad(ctx, OW / 2, OH / 2 - 60, OH * 0.28, OW * 0.58, [[0, "rgba(0,0,0,0)"], [1, "rgba(0,0,0," + op + ")"]]);
        ctx.fillRect(0, 0, OW, OH); ctx.restore();
    }

    // ------------------------------------------------------------------ cuartos

    function pintarDesvan(ctx, p) {
        ctx.translate(-OX, -OY);
        var r = semilla(5);
        ctx.fillStyle = lin(ctx, 0, OY, 0, SUELO, [[0, mezcla(p.fondo[1], "#000000", 0.3)], [0.5, p.fondo[0]], [1, p.fondo[1]]]); ctx.fillRect(OX, OY, OW, SUELO - OY + 4);
        for (var x = OX; x < OX + OW; x += 74) {
            ctx.fillStyle = (Math.round((x - OX) / 74) % 2) ? "rgba(0,0,0,0.12)" : "rgba(255,230,190,0.05)"; ctx.fillRect(x, OY, 74, SUELO - OY);
            ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.fillRect(x, OY, 3, SUELO - OY);
            for (var g = 0; g < 4; g++) { ctx.strokeStyle = "rgba(0,0,0,0.12)"; ctx.lineWidth = 1.5; var gx = x + 8 + r() * 56, gy = OY + r() * (SUELO - OY - 200); ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + (r() - 0.5) * 6, gy + 90 + r() * 110); ctx.stroke(); }
        }
        // techo a dos aguas: cabrios en diagonal
        ctx.lineCap = "butt";
        [-1, 1].forEach(function (s) {
            [0, 1, 2].forEach(function (k) {
                var x0 = 800 + s * (40 + k * 330), x1 = 800 + s * 1500;
                ctx.strokeStyle = "#241408"; ctx.lineWidth = 40; ctx.beginPath(); ctx.moveTo(x0, -260); ctx.lineTo(x1, 420); ctx.stroke();
                ctx.strokeStyle = "rgba(255,210,150,0.16)"; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x0 - s * 11, -260); ctx.lineTo(x1 - s * 11, 420); ctx.stroke();
            });
        });
        ctx.fillStyle = "#2c1a0c"; ctx.fillRect(OX, 44, OW, 32); ctx.fillStyle = "rgba(255,210,150,0.2)"; ctx.fillRect(OX, 46, OW, 5);
        [150, 1450].forEach(function (px) { ctx.fillStyle = "#2c1a0c"; ctx.fillRect(px - 20, 44, 40, SUELO - 40); ctx.fillStyle = "rgba(255,210,150,0.14)"; ctx.fillRect(px - 20, 44, 6, SUELO - 40); });
        // ventana redonda con luna
        var wx = PUNTOS.desvan.luna.x, wy = PUNTOS.desvan.luna.y;
        ctx.fillStyle = "#1c1109"; ctx.beginPath(); ctx.arc(wx, wy, 92, 0, 7); ctx.fill();
        ctx.fillStyle = lin(ctx, 0, wy - 80, 0, wy + 80, [[0, "#1c2d63"], [1, "#6d93d9"]]); ctx.beginPath(); ctx.arc(wx, wy, 78, 0, 7); ctx.fill();
        ctx.fillStyle = "#f8f3d0"; ctx.beginPath(); ctx.arc(wx + 18, wy - 14, 22, 0, 7); ctx.fill(); ctx.fillStyle = "#3f5aa0"; ctx.beginPath(); ctx.arc(wx + 29, wy - 20, 20, 0, 7); ctx.fill();
        ctx.fillStyle = "#fff"; [[-30, 22, 3], [-8, -44, 2], [40, 30, 2.5], [-46, -10, 2]].forEach(function (s) { ctx.beginPath(); ctx.arc(wx + s[0], wy + s[1], s[2], 0, 7); ctx.fill(); });
        ctx.strokeStyle = "#1c1109"; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(wx - 78, wy); ctx.lineTo(wx + 78, wy); ctx.moveTo(wx, wy - 78); ctx.lineTo(wx, wy + 78); ctx.stroke();
        ctx.fillStyle = lin(ctx, wx, wy, wx - 120, SUELO + 140, [[0, "rgba(170,200,255,0.26)"], [1, "rgba(170,200,255,0)"]]);
        ctx.beginPath(); ctx.moveTo(wx - 70, wy + 40); ctx.lineTo(wx + 70, wy + 40); ctx.lineTo(wx + 40, SUELO + 160); ctx.lineTo(wx - 380, SUELO + 160); ctx.closePath(); ctx.fill();
        // cuadro
        ctx.fillStyle = "#3a2410"; rr(ctx, 400, 150, 150, 190, 6); ctx.fill(); ctx.fillStyle = "#c8b48a"; rr(ctx, 412, 162, 126, 166, 3); ctx.fill();
        ctx.fillStyle = "#6a8a5a"; ctx.beginPath(); ctx.ellipse(475, 300, 50, 22, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = "#e8c36a"; ctx.beginPath(); ctx.arc(500, 210, 18, 0, 7); ctx.fill();
        // suelo de tablones
        ctx.fillStyle = lin(ctx, 0, SUELO, 0, OY + OH, [[0, p.suelo[0]], [1, p.suelo[1]]]); ctx.fillRect(OX, SUELO, OW, OH);
        ctx.fillStyle = "rgba(0,0,0,0.38)"; ctx.fillRect(OX, SUELO, OW, 8);
        for (var i = 1; i < 12; i++) { var yy = SUELO + Math.pow(i, 1.55) * 9; ctx.fillStyle = "rgba(0,0,0,0.28)"; ctx.fillRect(OX, yy, OW, 2 + i * 0.25); }
        for (var j = -14; j < 16; j++) { ctx.strokeStyle = "rgba(0,0,0,0.2)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(800 + j * 70, SUELO); ctx.lineTo(800 + j * 190, OY + OH); ctx.stroke(); }
        ctx.fillStyle = "rgba(120,50,50,0.5)"; ctx.beginPath(); ctx.ellipse(800, 780, 520, 90, 0, 0, 7); ctx.fill(); ctx.strokeStyle = "rgba(240,200,120,0.5)"; ctx.lineWidth = 6; ctx.stroke();
        baulAnt(ctx, 70, 458, 250, 140);
        caja(ctx, 1380, 540, 120, 80, "#a98250"); caja(ctx, 1408, 468, 90, 74, "#8e6b3c"); caja(ctx, 1280, 560, 96, 60, "#b08a58");
        tela(ctx, 0, 0, 1, 230, 0.5); tela(ctx, 1600, 0, -1, 230, 0.5);
        ctx.setTransform(1, 0, 0, 1, 0, 0); vigneta(ctx, 0.5);
    }

    function pintarMuseo(ctx, p) {
        ctx.translate(-OX, -OY);
        var r = semilla(9);
        ctx.fillStyle = lin(ctx, 0, OY, 0, SUELO, [[0, mezcla(p.fondo[1], "#000000", 0.2)], [1, p.fondo[0]]]); ctx.fillRect(OX, OY, OW, SUELO - OY + 4);
        for (var fila = 0, y = OY; y < SUELO; fila++, y += 62) {
            for (var x = OX - (fila % 2) * 70; x < OX + OW; x += 140) {
                var t = r();
                ctx.fillStyle = mezcla(p.fondo[0], t > 0.5 ? "#ffffff" : "#000000", 0.05 + t * 0.14); rr(ctx, x + 2, y + 2, 136, 58, 5); ctx.fill();
                ctx.fillStyle = "rgba(255,255,255,0.05)"; ctx.fillRect(x + 6, y + 5, 128, 4);
            }
        }
        // cañerías del techo
        ctx.fillStyle = lin(ctx, 0, 28, 0, 76, [[0, "#9fb2c7"], [0.4, "#e4eef6"], [1, "#56677a"]]); ctx.fillRect(OX, 34, OW, 40);
        for (var f = -2; f < 8; f++) { ctx.fillStyle = "#3f5063"; ctx.fillRect(OX + 300 + f * 330 + 60, 26, 30, 56); ctx.fillStyle = p.acento; ctx.beginPath(); ctx.arc(OX + 300 + f * 330 + 75, 54, 6, 0, 7); ctx.fill(); }
        ctx.fillStyle = lin(ctx, 60, 0, 124, 0, [[0, "#56677a"], [0.4, "#e4eef6"], [1, "#56677a"]]); ctx.fillRect(60, 74, 60, SUELO - 74);
        ctx.fillStyle = "#3f5063"; [200, 400].forEach(function (yy) { ctx.fillRect(52, yy, 76, 18); });
        // vitrinas con siluetas
        PUNTOS.museo.vitrinas.forEach(function (v, i) {
            var x0 = v.x - v.w / 2 - 36, ancho = v.w + 72, y0 = v.y - v.h / 2 - 30;
            ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.beginPath(); ctx.moveTo(x0, SUELO - 60); ctx.lineTo(x0, y0 + 60); ctx.arc(x0 + ancho / 2, y0 + 60, ancho / 2, Math.PI, 0); ctx.lineTo(x0 + ancho, SUELO - 60); ctx.closePath(); ctx.fill();
            ctx.strokeStyle = "#7d8da3"; ctx.lineWidth = 6; ctx.stroke();
            ctx.fillStyle = lin(ctx, 0, y0, 0, y0 + v.h, [[0, "rgba(120,190,255,0.35)"], [1, "rgba(60,110,200,0.18)"]]); rr(ctx, v.x - v.w / 2, v.y - v.h / 2, v.w, v.h, 8); ctx.fill();
            ctx.strokeStyle = "rgba(200,230,255,0.7)"; ctx.lineWidth = 3; ctx.stroke();
            ctx.fillStyle = "#222e44"; var bx = v.x, by = v.y + v.h / 2 - 20; rr(ctx, v.x - v.w / 2 + 14, by, v.w - 28, 18, 4); ctx.fill();
            ctx.fillStyle = "rgba(20,30,50,0.85)";
            if (i === 0) { ctx.beginPath(); ctx.ellipse(bx, by - 40, 36, 44, 0, 0, 7); ctx.fill(); ctx.fillRect(bx - 12, by - 98, 24, 30); ctx.beginPath(); ctx.ellipse(bx, by - 98, 22, 6, 0, 0, 7); ctx.fill(); }
            else if (i === 1) { ctx.beginPath(); ctx.arc(bx, by - 76, 26, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(bx - 50, by); ctx.quadraticCurveTo(bx - 50, by - 46, bx, by - 48); ctx.quadraticCurveTo(bx + 50, by - 46, bx + 50, by); ctx.closePath(); ctx.fill(); }
            else { ctx.fillRect(bx - 5, by - 128, 10, 120); ctx.fillRect(bx - 30, by - 100, 60, 8); ctx.beginPath(); ctx.moveTo(bx - 5, by - 128); ctx.lineTo(bx, by - 150); ctx.lineTo(bx + 5, by - 128); ctx.fill(); }
            ctx.fillStyle = "rgba(255,255,255,0.18)"; ctx.fillRect(v.x - v.w / 2 + 8, v.y - v.h / 2 + 8, 10, v.h - 16);
        });
        // suelo de losas
        ctx.fillStyle = lin(ctx, 0, SUELO, 0, OY + OH, [[0, p.suelo[0]], [1, p.suelo[1]]]); ctx.fillRect(OX, SUELO, OW, OH);
        ctx.fillStyle = "rgba(0,0,0,0.4)"; ctx.fillRect(OX, SUELO, OW, 8);
        for (var i = 1; i < 12; i++) { ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.fillRect(OX, SUELO + Math.pow(i, 1.55) * 9, OW, 2 + i * 0.2); }
        for (var j = -16; j < 18; j++) { ctx.strokeStyle = "rgba(0,0,0,0.22)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(800 + j * 80, SUELO); ctx.lineTo(800 + j * 210, OY + OH); ctx.stroke(); }
        for (var m = 0; m < 30; m++) { ctx.fillStyle = "rgba(255,255,255," + (0.02 + r() * 0.05) + ")"; ctx.fillRect(OX + r() * OW, SUELO + 10 + r() * 400, 60 + r() * 90, 18); }
        caja(ctx, 60, 520, 120, 90, "#8a6a40"); caja(ctx, 96, 440, 90, 82, "#7b5c36"); caja(ctx, 1420, 530, 130, 84, "#8a6a40");
        ctx.setTransform(1, 0, 0, 1, 0, 0); vigneta(ctx, 0.55);
    }

    function pintarCueva(ctx, p) {
        ctx.translate(-OX, -OY);
        var r = semilla(13);
        ctx.fillStyle = lin(ctx, 0, OY, 0, SUELO, [[0, mezcla(p.fondo[1], "#000000", 0.35)], [0.6, p.fondo[1]], [1, p.fondo[0]]]); ctx.fillRect(OX, OY, OW, SUELO - OY + 4);
        for (var i = 0; i < 90; i++) {
            var x = OX + r() * OW, y = OY + r() * (SUELO - OY), rx = 60 + r() * 170, ry = 40 + r() * 110, t = r();
            ctx.fillStyle = mezcla(p.fondo[0], t > 0.5 ? "#ffffff" : "#000000", 0.06 + t * 0.14); ctx.globalAlpha = 0.55; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, r() * 3, 0, 7); ctx.fill();
        }
        ctx.globalAlpha = 1;
        // estalactitas
        for (var s = 0; s < 40; s++) {
            var sx = OX + s * 56 + r() * 30, ancho = 28 + r() * 52, largo = 60 + r() * 190 + (s % 5 === 0 ? 70 : 0);
            ctx.fillStyle = lin(ctx, sx, OY, sx + ancho, OY, [[0, mezcla(p.fondo[1], "#000000", 0.4)], [0.5, mezcla(p.fondo[0], "#ffffff", 0.08)], [1, mezcla(p.fondo[1], "#000000", 0.5)]]);
            ctx.beginPath(); ctx.moveTo(sx - 6, OY - 10); ctx.lineTo(sx + ancho + 6, OY - 10); ctx.lineTo(sx + ancho, OY + 260 + largo - 60); ctx.lineTo(sx + ancho / 2, OY + 260 + largo); ctx.lineTo(sx, OY + 260 + largo - 60); ctx.closePath(); ctx.fill();
        }
        // timón, bandera y cuerdas
        ctx.strokeStyle = "#6b4222"; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(330, 250, 70, 0, 7); ctx.stroke();
        for (var k = 0; k < 8; k++) { var a = k * Math.PI / 4; ctx.beginPath(); ctx.moveTo(330 + Math.cos(a) * 18, 250 + Math.sin(a) * 18); ctx.lineTo(330 + Math.cos(a) * 100, 250 + Math.sin(a) * 100); ctx.stroke(); ctx.fillStyle = "#c9a13a"; ctx.beginPath(); ctx.arc(330 + Math.cos(a) * 100, 250 + Math.sin(a) * 100, 8, 0, 7); ctx.fill(); }
        ctx.fillStyle = "#c9a13a"; ctx.beginPath(); ctx.arc(330, 250, 16, 0, 7); ctx.fill();
        ctx.strokeStyle = "#c7a76a"; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(760, -10); ctx.quadraticCurveTo(820, 120, 900, 20); ctx.stroke();
        // antorchas (la llama la anima la escena)
        PUNTOS.cueva.antorchas.forEach(function (a) {
            ctx.fillStyle = "#2b2b30"; rr(ctx, a.x - 12, a.y + 10, 24, 14, 4); ctx.fill();
            ctx.fillStyle = lin(ctx, a.x - 8, 0, a.x + 8, 0, [[0, "#3e2410"], [0.5, "#8a5a2c"], [1, "#3e2410"]]); ctx.fillRect(a.x - 8, a.y + 14, 16, 120);
            ctx.fillStyle = "#2b2b30"; ctx.beginPath(); ctx.moveTo(a.x - 18, a.y - 10); ctx.lineTo(a.x + 18, a.y - 10); ctx.lineTo(a.x + 10, a.y + 14); ctx.lineTo(a.x - 10, a.y + 14); ctx.closePath(); ctx.fill();
        });
        // arena y charco
        ctx.fillStyle = lin(ctx, 0, SUELO, 0, OY + OH, [[0, p.suelo[0]], [1, p.suelo[1]]]); ctx.fillRect(OX, SUELO, OW, OH);
        ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.fillRect(OX, SUELO, OW, 10);
        for (var m = 0; m < 220; m++) { ctx.fillStyle = "rgba(255,240,200," + (0.04 + r() * 0.08) + ")"; ctx.beginPath(); ctx.arc(OX + r() * OW, SUELO + 12 + r() * 560, 1.5 + r() * 3, 0, 7); ctx.fill(); }
        ctx.fillStyle = lin(ctx, 0, 690, 0, 860, [[0, "#1b6f86"], [1, "#0b3342"]]); ctx.beginPath(); ctx.ellipse(720, 770, 640, 105, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = "rgba(150,230,255,0.4)"; ctx.lineWidth = 3; for (var w = 0; w < 7; w++) { ctx.beginPath(); ctx.ellipse(720 + (w - 3) * 12, 770 + (w - 3) * 6, 560 - w * 70, 90 - w * 10, 0, 0.1, Math.PI - 0.1); ctx.stroke(); }
        ctx.strokeStyle = "rgba(0,0,0,0.4)"; ctx.lineWidth = 8; ctx.beginPath(); ctx.ellipse(720, 770, 640, 105, 0, 0, 7); ctx.stroke();
        barril(ctx, 160, 600, 100, 130); barril(ctx, 250, 620, 90, 110);
        // cofre abierto con monedas
        var cx = PUNTOS.cueva.monedas.x, cy = PUNTOS.cueva.monedas.y;
        ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.beginPath(); ctx.ellipse(cx, cy + 40, 150, 14, 0, 0, 7); ctx.fill();
        ctx.fillStyle = "#6a3f1b"; ctx.beginPath(); ctx.moveTo(cx - 105, cy - 78); ctx.quadraticCurveTo(cx, cy - 150, cx + 105, cy - 78); ctx.lineTo(cx + 95, cy - 30); ctx.lineTo(cx - 95, cy - 30); ctx.closePath(); ctx.fill();
        ctx.fillStyle = lin(ctx, 0, cy - 40, 0, cy + 44, [[0, "#9a6a3a"], [1, "#5e3a1a"]]); rr(ctx, cx - 112, cy - 40, 224, 84, 8); ctx.fill();
        ctx.strokeStyle = "#2b1a0c"; ctx.lineWidth = 3; ctx.stroke();
        for (var q = 0; q < 70; q++) { var qa = r() * Math.PI, qx = cx + Math.cos(qa) * 100 * r() * (r() > 0.5 ? 1 : -1), qy = cy - 50 - r() * 46 + Math.abs(qx - cx) * 0.2; ctx.fillStyle = r() > 0.2 ? "#f2c234" : "#ffe28a"; ctx.beginPath(); ctx.ellipse(qx, qy, 9, 6, r() * 2, 0, 7); ctx.fill(); ctx.strokeStyle = "#a87a0e"; ctx.lineWidth = 1.5; ctx.stroke(); }
        ctx.fillStyle = "#e5484d"; ctx.beginPath(); ctx.moveTo(cx - 44, cy - 66); ctx.lineTo(cx - 32, cy - 78); ctx.lineTo(cx - 20, cy - 66); ctx.lineTo(cx - 32, cy - 54); ctx.fill();
        ctx.fillStyle = "#4dabf7"; ctx.beginPath(); ctx.moveTo(cx + 40, cy - 70); ctx.lineTo(cx + 52, cy - 82); ctx.lineTo(cx + 64, cy - 70); ctx.lineTo(cx + 52, cy - 58); ctx.fill();
        ctx.fillStyle = "#c9a13a"; ctx.fillRect(cx - 112, cy - 12, 224, 10); [-70, 70].forEach(function (d) { ctx.fillRect(cx + d - 6, cy - 40, 12, 84); });
        ctx.setTransform(1, 0, 0, 1, 0, 0); vigneta(ctx, 0.5);
    }

    // ------------------------------------------------------------------ texturas sueltas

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
    function negro() { var c = mk(4, 4), x = c.getContext("2d"); x.fillStyle = "#000"; x.fillRect(0, 0, 4, 4); return c; }
    function hueco() {
        var c = mk(512, 512), x = c.getContext("2d");
        x.fillStyle = rad(x, 256, 256, 0, 256, [[0, "rgba(0,0,0,0)"], [0.5, "rgba(0,0,0,0)"], [0.7, "rgba(0,0,0,0.3)"], [0.86, "rgba(0,0,0,0.82)"], [1, "rgba(0,0,0,1)"]]);
        x.fillRect(0, 0, 512, 512);
        return c;
    }
    function cono() {
        var c = mk(300, 440), x = c.getContext("2d");
        x.fillStyle = lin(x, 0, 0, 0, 440, [[0, "rgba(255,246,210,0.75)"], [0.6, "rgba(255,246,210,0.3)"], [1, "rgba(255,246,210,0.08)"]]);
        x.beginPath(); x.moveTo(140, 0); x.lineTo(160, 0); x.lineTo(296, 440); x.lineTo(4, 440); x.closePath(); x.fill();
        return c;
    }
    function linterna() {
        var c = mk(90, 230), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.35)"; rr(x, 30, 80, 38, 146, 10); x.fill();
        x.fillStyle = lin(x, 24, 0, 66, 0, [[0, "#3c4756"], [0.35, "#98a6b8"], [1, "#39424f"]]); rr(x, 26, 76, 38, 150, 10); x.fill();
        x.strokeStyle = "rgba(20,26,34,0.5)"; x.lineWidth = 3; for (var i = 0; i < 6; i++) { x.beginPath(); x.moveTo(26, 150 + i * 12); x.lineTo(64, 150 + i * 12); x.stroke(); }
        x.fillStyle = "#e5484d"; rr(x, 38, 100, 14, 24, 6); x.fill();
        x.fillStyle = lin(x, 4, 0, 86, 0, [[0, "#556070"], [0.4, "#c2cddb"], [1, "#4a5564"]]);
        x.beginPath(); x.moveTo(6, 10); x.lineTo(84, 10); x.lineTo(66, 82); x.lineTo(24, 82); x.closePath(); x.fill();
        x.fillStyle = rad(x, 45, 12, 2, 38, [[0, "#ffffff"], [0.5, "#fff2a8"], [1, "#ffd84a"]]); x.beginPath(); x.ellipse(45, 11, 39, 9, 0, 0, 7); x.fill();
        x.strokeStyle = "#2b3440"; x.lineWidth = 3; x.beginPath(); x.ellipse(45, 11, 39, 9, 0, 0, 7); x.stroke();
        return c;
    }
    function frasco() {
        var c = mk(170, 230), x = c.getContext("2d");
        x.fillStyle = "rgba(255,255,255,0.12)"; rr(x, 22, 52, 126, 168, 44); x.fill();
        x.fillStyle = lin(x, 22, 0, 148, 0, [[0, "rgba(190,230,255,0.38)"], [0.5, "rgba(190,230,255,0.07)"], [1, "rgba(190,230,255,0.3)"]]); rr(x, 22, 52, 126, 168, 44); x.fill();
        rr(x, 50, 20, 70, 44, 8); x.fill();
        x.strokeStyle = "rgba(235,248,255,0.9)"; x.lineWidth = 5; rr(x, 22, 52, 126, 168, 44); x.stroke(); rr(x, 50, 20, 70, 44, 8); x.stroke();
        x.fillStyle = lin(x, 0, 0, 0, 24, [[0, "#c28a4e"], [1, "#7a4c24"]]); rr(x, 42, 2, 86, 26, 8); x.fill(); x.strokeStyle = "#4e2d12"; x.lineWidth = 3; x.stroke();
        x.fillStyle = "rgba(255,255,255,0.65)"; rr(x, 34, 84, 12, 96, 6); x.fill(); x.fillStyle = "rgba(255,255,255,0.3)"; rr(x, 52, 70, 6, 24, 3); x.fill();
        return c;
    }
    function tabla() {
        var c = mk(230, 54), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.4)"; x.beginPath(); x.ellipse(115, 46, 104, 6, 0, 0, 7); x.fill();
        x.fillStyle = lin(x, 0, 6, 0, 38, [[0, "#c58a52"], [0.4, "#9a6334"], [1, "#5a3414"]]); rr(x, 6, 6, 218, 32, 8); x.fill();
        x.fillStyle = "rgba(255,230,190,0.45)"; rr(x, 12, 9, 206, 5, 3); x.fill();
        x.strokeStyle = "#3a200c"; x.lineWidth = 3; rr(x, 6, 6, 218, 32, 8); x.stroke();
        return c;
    }
    function estante() {
        var c = mk(250, 700), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.4)"; rr(x, 14, 14, 226, 676, 20); x.fill();
        x.fillStyle = lin(x, 0, 0, 250, 0, [[0, "#4e2e16"], [0.5, "#74481f"], [1, "#4e2e16"]]); rr(x, 6, 6, 234, 676, 20); x.fill();
        x.fillStyle = "rgba(10,6,4,0.55)"; rr(x, 28, 26, 190, 636, 12); x.fill();
        x.strokeStyle = "rgba(255,220,160,0.14)"; x.lineWidth = 2; for (var i = 0; i < 9; i++) { x.beginPath(); x.moveTo(36 + i * 21, 34); x.lineTo(36 + i * 21, 654); x.stroke(); }
        x.strokeStyle = "#2a170a"; x.lineWidth = 4; rr(x, 6, 6, 234, 676, 20); x.stroke();
        return c;
    }
    function estanteria() {
        var c = mk(1000, 640), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.4)"; rr(x, 14, 14, 976, 620, 18); x.fill();
        x.fillStyle = lin(x, 0, 0, 1000, 0, [[0, "#4e2e16"], [0.5, "#6a4120"], [1, "#4e2e16"]]); rr(x, 4, 4, 992, 620, 18); x.fill();
        x.fillStyle = "rgba(10,6,4,0.62)"; rr(x, 34, 40, 932, 548, 10); x.fill();
        x.strokeStyle = "rgba(255,220,160,0.1)"; x.lineWidth = 2; for (var i = 0; i < 24; i++) { x.beginPath(); x.moveTo(44 + i * 38, 46); x.lineTo(44 + i * 38, 580); x.stroke(); }
        [300, 590].forEach(function (y) {
            x.fillStyle = lin(x, 0, y - 20, 0, y + 20, [[0, "#c58a52"], [0.5, "#9a6334"], [1, "#5a3414"]]); rr(x, 20, y - 16, 960, 36, 8); x.fill();
            x.fillStyle = "rgba(255,230,190,0.45)"; rr(x, 30, y - 13, 940, 5, 3); x.fill(); x.strokeStyle = "#3a200c"; x.lineWidth = 3; rr(x, 20, y - 16, 960, 36, 8); x.stroke();
        });
        x.fillStyle = lin(x, 0, 0, 0, 40, [[0, "#c58a52"], [1, "#6a4120"]]); rr(x, -4, -4, 1008, 46, 12); x.fill(); x.strokeStyle = "#3a200c"; x.lineWidth = 3; x.stroke();
        return c;
    }
    function tapa() {
        var w = 2000, h = 1300, c = mk(w, h), x = c.getContext("2d");
        x.fillStyle = lin(x, 0, 0, 0, h, [[0, "#6a4220"], [1, "#2f1a0a"]]); x.fillRect(0, 0, w, h);
        var n = 10, bw = w / n;
        for (var i = 0; i < n; i++) {
            x.fillStyle = (i % 2) ? "rgba(0,0,0,0.12)" : "rgba(255,210,150,0.07)"; x.fillRect(i * bw, 0, bw, h);
            x.fillStyle = "rgba(0,0,0,0.5)"; x.fillRect(i * bw, 0, 5, h);
            x.strokeStyle = "rgba(0,0,0,0.15)"; x.lineWidth = 2;
            for (var g = 0; g < 7; g++) { var gx = i * bw + 16 + g * (bw / 7.5); x.beginPath(); x.moveTo(gx, 0); x.bezierCurveTo(gx + 8, h * 0.3, gx - 8, h * 0.6, gx + 4, h); x.stroke(); }
        }
        [300, w - 300].forEach(function (px) {
            x.fillStyle = lin(x, px - 60, 0, px + 60, 0, [[0, "#1f232b"], [0.5, "#5c6573"], [1, "#1f232b"]]); x.fillRect(px - 60, 0, 120, h);
            x.fillStyle = "#9aa5b4"; for (var k = 0; k < 11; k++) { x.beginPath(); x.arc(px, 80 + k * 110, 10, 0, 7); x.fill(); }
        });
        x.fillStyle = lin(x, 0, h - 120, 0, h, [[0, "#8a6a22"], [1, "#2b200a"]]); x.fillRect(0, h - 120, w, 120);
        x.fillStyle = "rgba(255,230,160,0.4)"; x.fillRect(0, h - 120, w, 8);
        x.fillStyle = "#e9c24a"; rr(x, w / 2 - 70, h - 280, 140, 190, 18); x.fill(); x.strokeStyle = "#6e4e0e"; x.lineWidth = 6; x.stroke();
        x.fillStyle = "#2b1a0c"; x.beginPath(); x.arc(w / 2, h - 210, 20, 0, 7); x.fill(); x.fillRect(w / 2 - 8, h - 210, 16, 60);
        return c;
    }
    function telaPanel(lado) {
        var w = 1100, h = 1150, c = mk(w, h), x = c.getContext("2d");
        x.fillStyle = "rgba(30,26,44,0.94)"; x.fillRect(0, 0, w, h);
        x.fillStyle = lin(x, 0, 0, w, 0, [[0, "rgba(255,255,255,0.08)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(0, 0, w, h);
        x.strokeStyle = "rgba(238,240,250,0.85)"; x.lineCap = "round";
        var n = 17;
        x.lineWidth = 2.6;
        for (var i = 0; i <= n; i++) { var a = i / n * Math.PI / 2; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * 1700, Math.sin(a) * 1700); x.stroke(); }
        x.lineWidth = 1.8;
        for (var k = 1; k <= 26; k++) {
            var rk = 30 + k * k * 1.9 + k * 22; x.beginPath();
            for (var j = 0; j <= n; j++) {
                var aj = j / n * Math.PI / 2, px = Math.cos(aj) * rk, py = Math.sin(aj) * rk;
                if (j === 0) x.moveTo(px, py);
                else { var am = (j - 0.5) / n * Math.PI / 2, rm = rk * 0.955; x.quadraticCurveTo(Math.cos(am) * rm, Math.sin(am) * rm, px, py); }
            }
            x.stroke();
        }
        x.lineWidth = 2;
        [[0.55, 0.78], [0.72, 0.6], [0.86, 0.82], [0.95, 0.5]].forEach(function (d) {
            var fx = w * d[0], fl = h * d[1]; x.beginPath(); x.moveTo(fx, 0); x.lineTo(fx, fl); x.stroke();
            x.fillStyle = "rgba(20,18,30,0.95)"; x.beginPath(); x.arc(fx, fl + 12, 11, 0, 7); x.fill();
            x.fillStyle = "#fff"; x.beginPath(); x.arc(fx - 4, fl + 9, 3, 0, 7); x.arc(fx + 4, fl + 9, 3, 0, 7); x.fill();
            x.fillStyle = "#111"; x.beginPath(); x.arc(fx - 4, fl + 10, 1.4, 0, 7); x.arc(fx + 4, fl + 10, 1.4, 0, 7); x.fill();
        });
        if (lado === "der") { var c2 = mk(w, h), x2 = c2.getContext("2d"); x2.translate(w, 0); x2.scale(-1, 1); x2.drawImage(c, 0, 0); return c2; }
        return c;
    }
    function telaEsq() { var c = mk(360, 360), x = c.getContext("2d"); tela(x, 0, 0, 1, 340, 0.75); return c; }
    function bombilla() {
        var c = mk(80, 190), x = c.getContext("2d");
        x.strokeStyle = "#111"; x.lineWidth = 4; x.beginPath(); x.moveTo(40, 0); x.lineTo(40, 90); x.stroke();
        x.fillStyle = "#3b3b40"; rr(x, 27, 86, 26, 30, 4); x.fill(); x.fillStyle = "#222"; x.fillRect(27, 96, 26, 4);
        x.fillStyle = rad(x, 40, 146, 2, 34, [[0, "#ffffff"], [0.45, "#ffeaa0"], [1, "#e8b84a"]]); x.beginPath(); x.arc(40, 146, 32, 0, 7); x.fill();
        x.strokeStyle = "rgba(120,80,20,0.7)"; x.lineWidth = 2; x.beginPath(); x.moveTo(30, 140); x.lineTo(34, 150); x.lineTo(40, 138); x.lineTo(46, 150); x.lineTo(50, 140); x.stroke();
        return c;
    }
    function llama() {
        var c = mk(64, 110), x = c.getContext("2d");
        x.fillStyle = lin(x, 0, 0, 0, 110, [[0, "rgba(255,240,150,0)"], [0.25, "rgba(255,200,60,0.95)"], [0.7, "rgba(255,110,30,0.95)"], [1, "rgba(200,40,10,0.7)"]]);
        x.beginPath(); x.moveTo(32, 2); x.bezierCurveTo(70, 50, 62, 100, 32, 108); x.bezierCurveTo(2, 100, -6, 50, 32, 2); x.fill();
        x.fillStyle = "rgba(255,255,230,0.9)"; x.beginPath(); x.ellipse(32, 84, 10, 18, 0, 0, 7); x.fill();
        return c;
    }
    function gota() { var c = mk(22, 34), x = c.getContext("2d"); x.fillStyle = "rgba(170,225,255,0.95)"; x.beginPath(); x.moveTo(11, 1); x.bezierCurveTo(24, 18, 22, 32, 11, 32); x.bezierCurveTo(0, 32, -2, 18, 11, 1); x.fill(); x.fillStyle = "rgba(255,255,255,0.8)"; x.beginPath(); x.ellipse(7, 22, 2.5, 5, 0, 0, 7); x.fill(); return c; }

    var HACE = {
        glow: glow, aro: aro, sparkle: sparkle, mota: mota, punto: punto, negro: negro, hueco: hueco, cono: cono, linterna: linterna, frasco: frasco, tabla: tabla,
        estante: estante, estanteria: estanteria, tapa: tapa, tela_izq: function () { return telaPanel("izq"); }, tela_der: function () { return telaPanel("der"); },
        tela_esq: telaEsq, bombilla: bombilla, llama: llama, gota: gota
    };
    var TEMAS = ["desvan", "museo", "cueva"], PINTORES = { desvan: pintarDesvan, museo: pintarMuseo, cueva: pintarCueva };

    function paleta(cfg, idx) { var e = ((cfg.juego || {}).escenarios || [])[idx || 0]; return e || ((cfg.juego || {}).escenarios || [])[0]; }

    global.GraficosCazador = {
        OX: OX, OY: OY, OW: OW, OH: OH, SUELO: SUELO, puntos: PUNTOS,
        claves: function () { return Object.keys(HACE).concat(["fondo"]); },
        lienzo: function (clave, o) {
            if (clave === "fondo") {
                var c = mk(OW, OH), p = paleta(o.cfg, o.escenario), tema = TEMAS.indexOf(p.tema) >= 0 ? p.tema : TEMAS[o.escenario || 0];
                PINTORES[tema](c.getContext("2d"), p);
                return c;
            }
            return HACE[clave]();
        }
    };
})(window);
