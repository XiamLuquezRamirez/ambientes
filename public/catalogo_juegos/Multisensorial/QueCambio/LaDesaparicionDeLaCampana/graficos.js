/**
 * GraficosFotografo — arte de «La Desaparición de la Campana» (El fotógrafo mágico) dibujado con canvas 2D y horneado UNA vez en texturas.
 *
 * Estudio fotográfico (3 paletas de config.juego.estudios): papel de fondo continuo que baja a la tarima, riel de focos, decorado lateral
 * distinto por estudio, podios, softbox y trípode, visor de la cámara, polaroids, hueco con «?», estrellas, humo, rayos del flash y flecha.
 * Los objetos (SVG de img/) los rasteriza escena.js. El lienzo del estudio es más grande que el mundo de 1600 × 900 (sobrepasa OX, OY).
 *
 *   GraficosFotografo.claves()                       → claves de textura que no dependen del estudio
 *   GraficosFotografo.clavesEstudio()                → claves que sí dependen del estudio (se hornean con el sufijo del índice)
 *   GraficosFotografo.lienzo(clave, { cfg, estudio }) → canvas listo para textures.addCanvas
 */
(function (global) {
    "use strict";

    var OX = -300, OY = -250, OW = 2200, OH = 1400;       // el lienzo del estudio cubre más que el mundo
    var SUELO_Y = 640;                                     // donde el papel de fondo se curva hacia la tarima
    var VISOR = 128;                                       // medio lado del marco del visor (px de la textura)
    var FOTO_A = { w: 300, h: 170 }, FOTO_C = { w: 188, h: 188 };   // ventanas de las polaroids (ancha y cuadrada)

    function mk(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
    function lin(ctx, x0, y0, x1, y1, stops) { var g = ctx.createLinearGradient(x0, y0, x1, y1); stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g; }
    function rad(ctx, x, y, r0, r1, stops) { var g = ctx.createRadialGradient(x, y, r0, x, y, r1); stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g; }
    function rr(ctx, x, y, w, h, r) {
        ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    }
    function rgb(c) {
        var m = /rgb\((\d+),\s*(\d+),\s*(\d+)\)/.exec(c);
        if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
        var n = parseInt(String(c).slice(1), 16);
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    function mezcla(a, b, t) {
        var pa = rgb(a), pb = rgb(b);
        return "rgb(" + pa.map(function (v, i) { return Math.round(v * (1 - t) + pb[i] * t); }).join(",") + ")";
    }
    function semilla(n) { var s = n || 1; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
    function estrellaPath(x, cx, cy, R, r, n) {
        x.beginPath();
        for (var i = 0; i < n * 2; i++) {
            var a = -Math.PI / 2 + i * Math.PI / n, d = i % 2 ? r : R;
            if (i) x.lineTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d); else x.moveTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d);
        }
        x.closePath();
    }

    // ------------------------------------------------------------------ cámara de juguete (visor, trípode)

    function camaraDib(x, cx, cy, w, cuerpo) {
        var h = w * 0.68, x0 = cx - w / 2, y0 = cy - h / 2;
        x.fillStyle = "rgba(0,0,0,0.28)"; rr(x, x0 + 3, y0 + 6, w, h, w * 0.1); x.fill();
        x.fillStyle = lin(x, 0, y0, 0, y0 + h, [[0, mezcla(cuerpo, "#ffffff", 0.25)], [1, mezcla(cuerpo, "#000000", 0.25)]]); rr(x, x0, y0, w, h, w * 0.1); x.fill();
        x.fillStyle = mezcla(cuerpo, "#000000", 0.35); rr(x, cx - w * 0.2, y0 - h * 0.14, w * 0.4, h * 0.2, 5); x.fill();           // cuerpo del visor
        x.fillStyle = "#ffe27a"; rr(x, x0 + w * 0.08, y0 - h * 0.1, w * 0.18, h * 0.14, 3); x.fill();                                    // flash
        x.fillStyle = "#fff6d8"; rr(x, x0 + w * 0.7, y0 + h * 0.1, w * 0.18, h * 0.12, 3); x.fill();                                      // ventanita
        x.fillStyle = "#23233a"; x.beginPath(); x.arc(cx, cy + h * 0.06, h * 0.34, 0, 7); x.fill();                                       // lente
        x.fillStyle = rad(x, cx - h * 0.08, cy - h * 0.02, 1, h * 0.28, [[0, "#9fd8ff"], [0.5, "#2a5d9c"], [1, "#12122a"]]); x.beginPath(); x.arc(cx, cy + h * 0.06, h * 0.26, 0, 7); x.fill();
        x.fillStyle = "rgba(255,255,255,0.8)"; x.beginPath(); x.arc(cx - h * 0.1, cy - h * 0.04, h * 0.06, 0, 7); x.fill();
    }

    // ------------------------------------------------------------------ estudio

    function lampara(x, px, py, ang) {
        x.save(); x.translate(px, py); x.rotate(ang);
        x.fillStyle = "#15151c"; x.fillRect(-4, -28, 8, 28);
        x.fillStyle = lin(x, -30, 0, 30, 0, [[0, "#3a3a46"], [0.5, "#5b5b6a"], [1, "#2a2a34"]]);
        x.beginPath(); x.moveTo(-22, 0); x.lineTo(22, 0); x.lineTo(34, 46); x.lineTo(-34, 46); x.closePath(); x.fill();
        x.fillStyle = "#fff4c4"; x.beginPath(); x.ellipse(0, 46, 34, 9, 0, 0, 7); x.fill();
        x.restore();
    }

    function lateral(x, p, idx, r) {
        // dos bandas laterales (a cada lado del papel de fondo), con adornos que cambian en cada estudio
        var bandas = [[OX, 160], [1440, OX + OW]];
        bandas.forEach(function (b) {
            var xa = b[0], xb = b[1];
            x.fillStyle = "rgba(0,0,0,0.08)"; x.fillRect(xa, OY, xb - xa, SUELO_Y - OY);
            if (idx === 0) {            // rosa: lunares y marcos con retratos
                x.fillStyle = "rgba(255,255,255,0.22)";
                for (var q = 0; q < 70; q++) { var px = xa + r() * (xb - xa), py = 90 + r() * 520; x.beginPath(); x.arc(px, py, 7 + r() * 11, 0, 7); x.fill(); }
            } else if (idx === 1) {     // celeste: franjas verticales y luna
                x.fillStyle = "rgba(255,255,255,0.12)";
                for (var s = xa; s < xb; s += 84) x.fillRect(s, 60, 38, SUELO_Y - 60);
            } else {                    // menta: hojas grandes
                x.fillStyle = "rgba(20,70,30,0.14)";
                for (var h = 0; h < 22; h++) { var hx = xa + r() * (xb - xa), hy = 160 + r() * 440; x.beginPath(); x.ellipse(hx, hy, 14 + r() * 16, 44 + r() * 30, r() * 6, 0, 7); x.fill(); }
            }
            // marcos colgados
            for (var m = xa + 24; m < xb - 110; m += 250) {
                var my = 150 + ((m * 7) % 90), mw = 96, mh = 120, k = Math.abs(Math.round(m / 250)) % 3;
                x.fillStyle = "rgba(0,0,0,0.3)"; rr(x, m + 5, my + 8, mw + 12, mh + 12, 5); x.fill();
                x.fillStyle = lin(x, m, my, m, my + mh, [[0, "#f4d37a"], [0.5, "#b58a22"], [1, "#7a5710"]]); rr(x, m - 6, my - 6, mw + 12, mh + 12, 5); x.fill();
                x.save(); rr(x, m, my, mw, mh, 2); x.clip();
                x.fillStyle = lin(x, m, my, m, my + mh, k === 1 ? [[0, "#3a2a50"], [1, "#7a5a90"]] : [[0, "#bfe8ff"], [1, "#f6f2d4"]]); x.fillRect(m, my, mw, mh);
                if (k === 0) { x.fillStyle = "#6bb255"; x.beginPath(); x.ellipse(m + 30, my + mh + 4, 70, 36, 0, 0, 7); x.fill(); x.fillStyle = "#ffd75e"; x.beginPath(); x.arc(m + 66, my + 30, 14, 0, 7); x.fill(); }
                else if (k === 1) { x.fillStyle = "#ffe27a"; estrellaPath(x, m + 48, my + 52, 26, 11, 5); x.fill(); x.fillStyle = "#fff"; x.beginPath(); x.arc(m + 22, my + 90, 4, 0, 7); x.arc(m + 80, my + 28, 3, 0, 7); x.fill(); }
                else { x.fillStyle = "#ff8fa3"; x.beginPath(); x.arc(m + 48, my + 60, 26, 0, 7); x.fill(); x.fillStyle = "#e84a6f"; x.beginPath(); x.arc(m + 48, my + 60, 12, 0, 7); x.fill(); x.strokeStyle = "#4f8a3a"; x.lineWidth = 5; x.beginPath(); x.moveTo(m + 48, my + 86); x.lineTo(m + 48, my + 116); x.stroke(); }
                x.restore();
            }
            if (idx === 2) {   // maceta con planta en el suelo
                for (var pl = xa + 70; pl < xb - 60; pl += 330) {
                    x.fillStyle = "#b9663a"; x.beginPath(); x.moveTo(pl - 36, SUELO_Y - 70); x.lineTo(pl + 36, SUELO_Y - 70); x.lineTo(pl + 26, SUELO_Y + 14); x.lineTo(pl - 26, SUELO_Y + 14); x.closePath(); x.fill();
                    x.fillStyle = "#3f9a52";
                    for (var hh = 0; hh < 7; hh++) { x.save(); x.translate(pl, SUELO_Y - 70); x.rotate(-1.3 + hh * 0.43); x.beginPath(); x.ellipse(0, -70, 20, 76, 0, 0, 7); x.fill(); x.restore(); }
                }
            }
        });
        // guirnalda de banderines colgada del techo (a todo lo ancho)
        var col = [p.acento, "#ffd43b", "#ffffff", mezcla(p.acento, "#ffffff", 0.5), "#7bd88f"];
        x.strokeStyle = "rgba(0,0,0,0.45)"; x.lineWidth = 3;
        for (var sgm = 0; sgm < 3; sgm++) {
            var xa2 = OX + sgm * 900, xb2 = xa2 + 900;
            x.beginPath(); x.moveTo(xa2, 76); x.quadraticCurveTo((xa2 + xb2) / 2, 128, xb2, 76); x.stroke();
            for (var b = 1; b < 22; b++) {
                var u = b / 22, bx = xa2 + (xb2 - xa2) * u, by = (1 - u) * (1 - u) * 76 + 2 * u * (1 - u) * 128 + u * u * 76;
                if (bx > 190 && bx < 1410) continue;
                x.fillStyle = col[(b + sgm) % col.length]; x.beginPath(); x.moveTo(bx - 15, by); x.lineTo(bx + 15, by + 2); x.lineTo(bx, by + 38); x.closePath(); x.fill();
            }
        }
    }

    function pintarEstudio(x, p, idx) {
        var r = semilla(31 + idx * 17);
        x.translate(-OX, -OY);
        // pared y tarima
        x.fillStyle = lin(x, 0, OY, 0, SUELO_Y, [[0, mezcla(p.pared[1], "#000000", 0.32)], [0.28, p.pared[1]], [1, p.pared[0]]]); x.fillRect(OX, OY, OW, SUELO_Y - OY + 4);
        lateral(x, p, idx, r);
        // suelo de tablas en perspectiva
        x.fillStyle = lin(x, 0, SUELO_Y, 0, OY + OH, [[0, p.piso[0]], [1, mezcla(p.piso[1], "#000000", 0.25)]]); x.fillRect(OX, SUELO_Y, OW, OY + OH - SUELO_Y);
        for (var i = -26; i < 26; i++) {
            var xa = 800 + i * 40, xb = 800 + i * 150, xa2 = 800 + (i + 1) * 40, xb2 = 800 + (i + 1) * 150;
            x.fillStyle = i % 2 ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.08)";
            x.beginPath(); x.moveTo(xa, SUELO_Y); x.lineTo(xa2, SUELO_Y); x.lineTo(xb2, OY + OH); x.lineTo(xb, OY + OH); x.closePath(); x.fill();
            x.strokeStyle = "rgba(0,0,0,0.16)"; x.lineWidth = 2; x.beginPath(); x.moveTo(xa, SUELO_Y); x.lineTo(xb, OY + OH); x.stroke();
        }
        x.fillStyle = lin(x, 0, SUELO_Y - 6, 0, SUELO_Y + 70, [[0, "rgba(0,0,0,0.32)"], [1, "rgba(0,0,0,0)"]]); x.fillRect(OX, SUELO_Y - 6, OW, 76);
        // papel de fondo continuo (cuelga del rodillo y se curva sobre la tarima)
        var papelA = mezcla(p.pared[0], p.luz, 0.5), papelB = mezcla(p.pared[1], p.luz, 0.3), papelP = mezcla(papelA, p.piso[1], 0.22);
        x.fillStyle = "rgba(0,0,0,0.3)"; x.fillRect(214, 92, 1190, SUELO_Y - 80);
        x.fillStyle = lin(x, 0, 90, 0, SUELO_Y, [[0, papelB], [0.55, papelA], [1, mezcla(papelA, "#000000", 0.08)]]); x.fillRect(200, 90, 1200, SUELO_Y - 90);
        x.fillStyle = lin(x, 0, SUELO_Y - 40, 0, SUELO_Y + 30, [[0, "rgba(0,0,0,0)"], [0.6, "rgba(0,0,0,0.14)"], [1, "rgba(0,0,0,0)"]]); x.fillRect(200, SUELO_Y - 40, 1200, 70);
        x.fillStyle = lin(x, 0, SUELO_Y, 0, OY + OH, [[0, mezcla(papelP, "#000000", 0.05)], [1, papelP]]);
        x.beginPath(); x.moveTo(200, SUELO_Y); x.lineTo(1400, SUELO_Y); x.lineTo(1780, OY + OH); x.lineTo(-180, OY + OH); x.closePath(); x.fill();
        x.strokeStyle = "rgba(0,0,0,0.18)"; x.lineWidth = 3; x.beginPath(); x.moveTo(200, SUELO_Y); x.lineTo(-180, OY + OH); x.moveTo(1400, SUELO_Y); x.lineTo(1780, OY + OH); x.stroke();
        // mancha de luz del foco sobre el papel y la tarima
        x.fillStyle = rad(x, 800, 470, 40, 640, [[0, "rgba(255,255,255,0.42)"], [0.5, "rgba(255,255,255,0.14)"], [1, "rgba(255,255,255,0)"]]);
        x.save(); x.beginPath(); x.rect(200, 90, 1200, OY + OH - 90); x.clip(); x.fillRect(200, 90, 1200, OY + OH - 90); x.restore();
        // rodillo del papel
        x.fillStyle = "rgba(0,0,0,0.35)"; x.fillRect(182, 88, 1236, 14);
        x.fillStyle = lin(x, 0, 66, 0, 96, [[0, "#d9d9e4"], [0.35, "#ffffff"], [1, "#8b8b9c"]]); rr(x, 180, 66, 1240, 30, 15); x.fill();
        x.fillStyle = "#3a3a48"; x.fillRect(170, 60, 14, 42); x.fillRect(1416, 60, 14, 42);
        // riel de techo con tres focos
        x.fillStyle = "#1a1a22"; x.fillRect(OX, 8, OW, 22);
        x.fillStyle = "rgba(255,255,255,0.18)"; x.fillRect(OX, 8, OW, 3);
        [470, 800, 1130].forEach(function (fx, q) {
            lampara(x, fx, 30, (q - 1) * 0.16);
            x.fillStyle = lin(x, fx, 80, fx + (q - 1) * 160, 600, [[0, "rgba(255,244,196,0.22)"], [1, "rgba(255,244,196,0)"]]);
            x.beginPath(); x.moveTo(fx - 28 + (q - 1) * 6, 76); x.lineTo(fx + 28 + (q - 1) * 6, 76); x.lineTo(fx + 170 + (q - 1) * 160, 620); x.lineTo(fx - 170 + (q - 1) * 160, 620); x.closePath(); x.fill();
        });
        // viñeta general
        x.fillStyle = rad(x, 800, 440, 420, 1250, [[0, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0.45)"]]); x.fillRect(OX, OY, OW, OH);
    }

    // ------------------------------------------------------------------ piezas que dependen del estudio

    /** Podio redondo donde descansa cada objeto: la tapa elíptica queda en (115, 40). */
    function podio(p) {
        var c = mk(240, 120), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.3)"; x.beginPath(); x.ellipse(120, 92, 104, 22, 0, 0, 7); x.fill();
        x.fillStyle = lin(x, 15, 0, 225, 0, [[0, mezcla(p.acento, "#000000", 0.4)], [0.35, mezcla(p.acento, "#ffffff", 0.1)], [1, mezcla(p.acento, "#000000", 0.5)]]);
        x.beginPath(); x.moveTo(20, 42); x.lineTo(220, 42); x.lineTo(220, 76); x.ellipse(120, 76, 100, 24, 0, 0, Math.PI, false); x.lineTo(20, 42); x.closePath(); x.fill();
        x.fillStyle = mezcla(p.luz, p.acento, 0.2); x.beginPath(); x.ellipse(120, 42, 100, 26, 0, 0, 7); x.fill();
        x.fillStyle = lin(x, 0, 24, 0, 60, [[0, "rgba(255,255,255,0.7)"], [1, "rgba(255,255,255,0)"]]); x.beginPath(); x.ellipse(120, 40, 82, 18, 0, 0, 7); x.fill();
        x.strokeStyle = mezcla(p.acento, "#ffffff", 0.55); x.lineWidth = 3; x.beginPath(); x.ellipse(120, 42, 100, 26, 0, 0, 7); x.stroke();
        return c;
    }

    /** Softbox con trípode, mirando a la derecha (la escena lo voltea según el lado de la luz). Pies en (150, 556). */
    function softbox(p) {
        var c = mk(300, 560), x = c.getContext("2d");
        x.lineCap = "round";
        [-70, 0, 70].forEach(function (dx) { x.strokeStyle = "#2b2b36"; x.lineWidth = 9; x.beginPath(); x.moveTo(150, 430); x.lineTo(150 + dx, 548); x.stroke(); });
        x.fillStyle = "#3b3b48"; x.fillRect(143, 330, 14, 110);
        x.save(); x.translate(150, 330);
        x.fillStyle = "rgba(0,0,0,0.3)"; rr(x, -92, -258, 190, 270, 14); x.fill();
        x.fillStyle = lin(x, -90, 0, 100, 0, [[0, "#1d1d27"], [1, "#3b3b4a"]]); rr(x, -96, -262, 192, 270, 14); x.fill();
        x.fillStyle = lin(x, 0, -250, 0, -10, [[0, "#ffffff"], [1, mezcla(p.luz, "#fff6c8", 0.5)]]); rr(x, -80, -246, 160, 238, 8); x.fill();
        x.strokeStyle = "rgba(0,0,0,0.12)"; x.lineWidth = 2; for (var i = -64; i <= 64; i += 32) { x.beginPath(); x.moveTo(i, -246); x.lineTo(i, -8); x.stroke(); }
        x.strokeStyle = mezcla(p.acento, "#ffffff", 0.2); x.lineWidth = 6; rr(x, -96, -262, 192, 270, 14); x.stroke();
        x.restore();
        return c;
    }

    // ------------------------------------------------------------------ piezas sueltas

    function trip() {
        var c = mk(300, 560), x = c.getContext("2d");
        x.lineCap = "round"; x.strokeStyle = "#2b2b36"; x.lineWidth = 12;
        [[-1, -86], [0, 0], [1, 86]].forEach(function (a) { x.beginPath(); x.moveTo(150, 360); x.lineTo(150 + a[1], 548); x.stroke(); });
        x.fillStyle = "#3b3b48"; x.fillRect(138, 300, 24, 70);
        camaraDib(x, 150, 236, 190, "#ff6f91");
        return c;
    }
    function visor() {
        var c = mk(300, 360), x = c.getContext("2d"), cx = 150, cy = 150, s = VISOR;
        x.lineCap = "round"; x.lineJoin = "round";
        x.fillStyle = "rgba(255,255,255,0.1)"; rr(x, cx - s, cy - s, s * 2, s * 2, 22); x.fill();
        x.setLineDash([10, 12]); x.strokeStyle = "rgba(255,255,255,0.4)"; x.lineWidth = 3; rr(x, cx - s, cy - s, s * 2, s * 2, 22); x.stroke(); x.setLineDash([]);
        var L = 56;
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) {
            var px = cx + q[0] * s, py = cy + q[1] * s;
            [["rgba(20,20,40,0.55)", 24], ["#ffffff", 13]].forEach(function (st) {
                x.strokeStyle = st[0]; x.lineWidth = st[1];
                x.beginPath(); x.moveTo(px - q[0] * L, py); x.lineTo(px, py); x.lineTo(px, py - q[1] * L); x.stroke();
            });
        });
        [["rgba(20,20,40,0.55)", 12], ["#ffffff", 5]].forEach(function (st) {
            x.strokeStyle = st[0]; x.lineWidth = st[1];
            x.beginPath(); x.moveTo(cx - 34, cy); x.lineTo(cx - 12, cy); x.moveTo(cx + 12, cy); x.lineTo(cx + 34, cy); x.moveTo(cx, cy - 34); x.lineTo(cx, cy - 12); x.moveTo(cx, cy + 12); x.lineTo(cx, cy + 34); x.stroke();
        });
        x.fillStyle = "#ff3b5c"; x.beginPath(); x.arc(cx, cy, 6, 0, 7); x.fill();
        x.fillStyle = "#ff3b5c"; x.beginPath(); x.arc(cx - s + 30, cy - s + 30, 9, 0, 7); x.fill();
        camaraDib(x, cx, cy + s + 38, 104, "#ff6f91");
        return c;
    }
    function hueco() {
        var c = mk(240, 240), x = c.getContext("2d");
        x.fillStyle = rad(x, 120, 120, 6, 108, [[0, "rgba(255,255,255,0.4)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(0, 0, 240, 240);
        x.setLineDash([16, 13]); x.lineCap = "round"; x.strokeStyle = "rgba(20,20,50,0.55)"; x.lineWidth = 13; x.beginPath(); x.arc(120, 120, 88, 0, 7); x.stroke();
        x.strokeStyle = "#ffffff"; x.lineWidth = 7; x.beginPath(); x.arc(120, 120, 88, 0, 7); x.stroke(); x.setLineDash([]);
        x.font = "800 108px Fredoka, Arial Rounded MT Bold, Arial"; x.textAlign = "center"; x.textBaseline = "middle";
        x.lineWidth = 14; x.strokeStyle = "rgba(20,20,50,0.6)"; x.strokeText("?", 120, 128);
        x.fillStyle = "#ffffff"; x.fillText("?", 120, 128);
        return c;
    }
    function glow() { var c = mk(128, 128), x = c.getContext("2d"); x.fillStyle = rad(x, 64, 64, 0, 64, [[0, "rgba(255,255,255,1)"], [0.35, "rgba(255,255,255,0.55)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(0, 0, 128, 128); return c; }
    function aro() { var c = mk(128, 128), x = c.getContext("2d"); x.strokeStyle = "#fff"; x.lineWidth = 8; x.beginPath(); x.arc(64, 64, 54, 0, 7); x.stroke(); x.strokeStyle = "rgba(255,255,255,0.4)"; x.lineWidth = 16; x.beginPath(); x.arc(64, 64, 54, 0, 7); x.stroke(); return c; }
    function sparkle() {
        var c = mk(64, 64), x = c.getContext("2d");
        x.fillStyle = rad(x, 32, 32, 0, 32, [[0, "rgba(255,255,255,1)"], [0.3, "rgba(255,255,255,0.35)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(0, 0, 64, 64);
        x.fillStyle = "#fff"; x.beginPath(); x.moveTo(32, 2); x.lineTo(37, 27); x.lineTo(62, 32); x.lineTo(37, 37); x.lineTo(32, 62); x.lineTo(27, 37); x.lineTo(2, 32); x.lineTo(27, 27); x.closePath(); x.fill();
        return c;
    }
    function estrella() {
        var c = mk(80, 80), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.25)"; estrellaPath(x, 41, 44, 34, 15, 5); x.fill();
        x.fillStyle = lin(x, 0, 6, 0, 76, [[0, "#fff3a0"], [1, "#f0a91b"]]); estrellaPath(x, 40, 42, 34, 15, 5); x.fill();
        x.strokeStyle = "#fff7c9"; x.lineWidth = 3; x.lineJoin = "round"; x.stroke();
        return c;
    }
    function mota() { var c = mk(16, 16), x = c.getContext("2d"); x.fillStyle = rad(x, 8, 8, 0, 8, [[0, "rgba(255,255,255,1)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(0, 0, 16, 16); return c; }
    function punto() { var c = mk(4, 4), x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, 4, 4); return c; }
    function humoPuf() {
        var c = mk(256, 256), x = c.getContext("2d");
        [[128, 130, 100], [76, 150, 70], [182, 150, 72], [110, 90, 66], [156, 94, 64], [128, 176, 62]].forEach(function (b) {
            x.fillStyle = rad(x, b[0], b[1], 0, b[2], [[0, "rgba(255,255,255,0.95)"], [0.6, "rgba(255,255,255,0.6)"], [1, "rgba(255,255,255,0)"]]);
            x.beginPath(); x.arc(b[0], b[1], b[2], 0, 7); x.fill();
        });
        return c;
    }
    function rayos() {
        var c = mk(512, 512), x = c.getContext("2d");
        x.translate(256, 256);
        for (var i = 0; i < 16; i++) {
            x.save(); x.rotate(i * Math.PI / 8);
            x.fillStyle = lin(x, 0, 0, 250, 0, [[0, "rgba(255,255,255,0.95)"], [1, "rgba(255,255,255,0)"]]);
            x.beginPath(); x.moveTo(0, -12); x.lineTo(250, -3); x.lineTo(250, 3); x.lineTo(0, 12); x.closePath(); x.fill();
            x.restore();
        }
        x.fillStyle = rad(x, 0, 0, 0, 120, [[0, "rgba(255,255,255,1)"], [1, "rgba(255,255,255,0)"]]); x.beginPath(); x.arc(0, 0, 120, 0, 7); x.fill();
        return c;
    }
    function cono() {
        var c = mk(800, 500), x = c.getContext("2d");
        x.fillStyle = lin(x, 0, 0, 800, 0, [[0, "rgba(255,248,210,0.6)"], [1, "rgba(255,248,210,0)"]]);
        x.beginPath(); x.moveTo(0, 200); x.lineTo(800, 0); x.lineTo(800, 500); x.lineTo(0, 300); x.closePath(); x.fill();
        return c;
    }
    function flecha() {
        var c = mk(130, 160), x = c.getContext("2d");
        x.lineJoin = "round";
        x.beginPath(); x.moveTo(65, 154); x.lineTo(8, 78); x.lineTo(44, 78); x.lineTo(44, 8); x.lineTo(86, 8); x.lineTo(86, 78); x.lineTo(122, 78); x.closePath();
        x.fillStyle = "#ffd43b"; x.fill(); x.lineWidth = 9; x.strokeStyle = "#7a4a00"; x.stroke();
        x.fillStyle = "rgba(255,255,255,0.55)"; rr(x, 52, 14, 10, 54, 4); x.fill();
        return c;
    }
    function pinza() {
        var c = mk(34, 70), x = c.getContext("2d");
        x.fillStyle = lin(x, 0, 0, 34, 0, [[0, "#d9a867"], [0.5, "#f0c98a"], [1, "#b07a3c"]]); rr(x, 6, 2, 22, 64, 6); x.fill();
        x.fillStyle = "rgba(0,0,0,0.3)"; x.fillRect(15, 24, 4, 42); x.fillStyle = "#8a6030"; x.fillRect(6, 24, 22, 4);
        return c;
    }

    /** Marco de polaroid con la ventana hueca (la foto va detrás). tipo "a" = ancha, "c" = cuadrada. */
    function polaroid(tipo) {
        var ancha = tipo === "a", V = ancha ? FOTO_A : FOTO_C, pad = 20, top = 18, W = V.w + pad * 2, Hh = V.h + top + (ancha ? 46 : 44);
        var c = mk(W + 12, Hh + 14), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.3)"; rr(x, 8, 10, W, Hh, 10); x.fill();
        x.fillStyle = lin(x, 0, 0, 0, Hh, [[0, "#ffffff"], [1, "#f3eddc"]]); rr(x, 2, 2, W, Hh, 10); x.fill();
        x.globalCompositeOperation = "destination-out"; x.fillStyle = "#000"; rr(x, 2 + pad, 2 + top, V.w, V.h, 3); x.fill();
        x.globalCompositeOperation = "source-over";
        x.strokeStyle = "rgba(0,0,0,0.22)"; x.lineWidth = 2; rr(x, 2 + pad, 2 + top, V.w, V.h, 3); x.stroke();
        return c;
    }
    /** Ventana vacía con «?» (marcador del álbum antes de tomar la foto). */
    function ventana(tipo) {
        var V = tipo === "a" ? FOTO_A : FOTO_C, c = mk(V.w, V.h), x = c.getContext("2d");
        x.fillStyle = lin(x, 0, 0, V.w, V.h, [[0, "#3a2f5c"], [1, "#241c3d"]]); x.fillRect(0, 0, V.w, V.h);
        x.fillStyle = "rgba(255,255,255,0.06)"; for (var i = -V.h; i < V.w; i += 28) { x.beginPath(); x.moveTo(i, V.h); x.lineTo(i + 14, V.h); x.lineTo(i + 14 + V.h, 0); x.lineTo(i + V.h, 0); x.closePath(); x.fill(); }
        x.fillStyle = "rgba(255,212,59,0.92)"; x.font = "800 " + Math.round(V.h * 0.6) + "px Fredoka, Arial Rounded MT Bold, Arial"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("?", V.w / 2, V.h / 2 + 6);
        return c;
    }

    // ------------------------------------------------------------------ interfaz del lienzo

    var HACE = {
        visor: visor, hueco: hueco, glow: glow, aro: aro, sparkle: sparkle, estrella: estrella, mota: mota, punto: punto, humo_puf: humoPuf,
        rayos: rayos, cono: cono, flecha: flecha, pinza: pinza, tripode: trip,
        polaroid_a: function () { return polaroid("a"); }, polaroid_c: function () { return polaroid("c"); },
        ventana_a: function () { return ventana("a"); }, ventana_c: function () { return ventana("c"); }
    };
    var PALETA = {
        estudio: function (p, i) { var c = mk(OW, OH); pintarEstudio(c.getContext("2d"), p, i); return c; },
        podio: podio, softbox: softbox
    };

    global.GraficosFotografo = {
        OX: OX, OY: OY, OW: OW, OH: OH, SUELO_Y: SUELO_Y, VISOR: VISOR, FOTO_A: FOTO_A, FOTO_C: FOTO_C,
        claves: function () { return Object.keys(HACE); },
        clavesEstudio: function () { return Object.keys(PALETA); },
        lienzo: function (clave, o) {
            if (PALETA[clave]) { var i = o.estudio || 0; return PALETA[clave](((o.cfg.juego || {}).estudios || [])[i], i); }
            return HACE[clave]();
        }
    };
})(window);
