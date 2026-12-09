/**
 * GraficosPicnic — todo lo que se pinta de «El Picnic de los Recuerdos» (canvas 2D, horneado una sola vez).
 * La escena (escena.js) convierte estos lienzos en texturas de Phaser y solo los mueve: nunca redibuja por cuadro.
 *
 * Mundo de 1600 × 900. Capas del parque (cielo, colinas lejanas y cercanas, césped con sendero, árboles con copa aparte
 * para que se mezan, arbustos, flores sueltas, primer plano), el mantel en perspectiva, la cesta, la mochila por piezas
 * (cuerpo, boca, tapa, forro, correas y tirador de la cremallera: así se abre y se cierra de verdad), los cuatro juguetes
 * con volumen (manzana, pelota, carro y oso de peluche), el globo del oso, la guirnalda con los cuatro espacios de
 * insignia y la medalla.
 *
 *   G.claves()        nombres de las texturas.
 *   G.lienzo(k)       lienzo de la textura k (se pinta la primera vez que se pide).
 *   G.RANURAS         centros (en el mundo) de los cuatro espacios de la guirnalda.
 *   G.GUIRNALDA       dónde va la guirnalda (esquina superior izquierda en el mundo).
 *   G.BOCA            geometría de la boca de la mochila en su lienzo (para que la escena alinee las piezas).
 */
(function (global) {
    "use strict";

    var cache = {};
    var semilla = 1;

    function azar() { semilla = (semilla * 16807) % 2147483647; return (semilla - 1) / 2147483646; }
    function sembrar(n) { semilla = n || 1; }
    function entre(a, b) { return a + azar() * (b - a); }
    function lienzo(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
    function lin(c, x0, y0, x1, y1, paradas) { var g = c.createLinearGradient(x0, y0, x1, y1); paradas.forEach(function (p) { g.addColorStop(p[0], p[1]); }); return g; }
    function rad(c, x, y, r0, r1, paradas, x1, y1) { var g = c.createRadialGradient(x, y, r0, x1 == null ? x : x1, y1 == null ? y : y1, r1); paradas.forEach(function (p) { g.addColorStop(p[0], p[1]); }); return g; }
    function redondo(c, x, y, w, h, r) {
        c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r); c.lineTo(x + w, y + h - r);
        c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
    }
    function poli(c, pts) { c.beginPath(); c.moveTo(pts[0], pts[1]); for (var i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); }
    function estrella(c, x, y, r, puntas, rin) {
        c.beginPath();
        for (var i = 0; i < puntas * 2; i++) { var a = -Math.PI / 2 + i * Math.PI / puntas, rr = i % 2 ? r * (rin || 0.45) : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
        c.closePath();
    }
    function circulo(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); }
    function elipse(c, x, y, rx, ry, rot) { c.beginPath(); c.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2); }
    /** Brillo suave (reflejo) en forma de elipse. */
    function brillo(c, x, y, rx, ry, rot, a) { c.save(); c.fillStyle = "rgba(255,255,255," + (a || 0.55) + ")"; c.filter = "blur(3px)"; elipse(c, x, y, rx, ry, rot); c.fill(); c.restore(); }
    /** Puntitos de textura (tela, peluche, césped) dentro del trazado actual de recorte. */
    function grano(c, x0, y0, w, h, n, colores, r0, r1) {
        for (var i = 0; i < n; i++) { c.fillStyle = colores[i % colores.length]; circulo(c, x0 + azar() * w, y0 + azar() * h, entre(r0 || 0.6, r1 || 1.6)); c.fill(); }
    }

    // ================================================================== piezas genéricas (partículas, luces)

    function pPunto() { var c = lienzo(64, 64), x = c.getContext("2d"); x.fillStyle = rad(x, 32, 32, 0, 32, [[0, "rgba(255,255,255,1)"], [0.45, "rgba(255,255,255,0.55)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(0, 0, 64, 64); return c; }
    function pResplandor() { var c = lienzo(256, 256), x = c.getContext("2d"); x.fillStyle = rad(x, 128, 128, 0, 128, [[0, "rgba(255,255,255,0.9)"], [0.3, "rgba(255,255,255,0.35)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(0, 0, 256, 256); return c; }
    function pChispa() {
        var c = lienzo(48, 48), x = c.getContext("2d");
        x.fillStyle = rad(x, 24, 24, 0, 24, [[0, "rgba(255,255,255,1)"], [0.25, "rgba(255,255,255,0.5)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(0, 0, 48, 48);
        x.fillStyle = "#fff"; estrella(x, 24, 24, 23, 4, 0.16); x.fill(); return c;
    }
    function pAro() { var c = lienzo(128, 128), x = c.getContext("2d"); x.strokeStyle = "#fff"; x.lineWidth = 7; x.shadowColor = "#fff"; x.shadowBlur = 10; circulo(x, 64, 64, 52); x.stroke(); return c; }
    function pHalo() { var c = lienzo(256, 256), x = c.getContext("2d"); x.fillStyle = rad(x, 128, 128, 70, 128, [[0, "rgba(255,255,255,0)"], [0.35, "rgba(255,255,255,0.75)"], [0.6, "rgba(255,255,255,0.3)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(0, 0, 256, 256); return c; }
    function pBlanco() { var c = lienzo(4, 4), x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, 4, 4); return c; }
    function pMota() { var c = lienzo(20, 20), x = c.getContext("2d"); x.fillStyle = rad(x, 10, 10, 0, 10, [[0, "rgba(255,255,255,0.95)"], [0.6, "rgba(255,255,255,0.55)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(0, 0, 20, 20); return c; }
    function pConfeti() { var c = lienzo(14, 22), x = c.getContext("2d"); x.fillStyle = "#fff"; redondo(x, 1, 1, 12, 20, 3); x.fill(); x.fillStyle = "rgba(0,0,0,0.12)"; x.fillRect(1, 12, 12, 9); return c; }
    function pPetalo() {
        var c = lienzo(26, 20), x = c.getContext("2d");
        x.fillStyle = "#fff"; x.beginPath(); x.moveTo(2, 10); x.bezierCurveTo(6, 0, 20, 0, 24, 10); x.bezierCurveTo(20, 20, 6, 20, 2, 10); x.fill();
        x.fillStyle = "rgba(0,0,0,0.1)"; x.beginPath(); x.moveTo(2, 10); x.bezierCurveTo(8, 14, 18, 16, 24, 10); x.bezierCurveTo(20, 20, 6, 20, 2, 10); x.fill(); return c;
    }
    function pEstrella() {
        var c = lienzo(56, 56), x = c.getContext("2d");
        x.fillStyle = rad(x, 28, 28, 0, 28, [[0, "rgba(255,255,255,0.7)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(0, 0, 56, 56);
        x.fillStyle = "#fff"; estrella(x, 28, 28, 20, 5, 0.48); x.fill(); return c;
    }
    function pSombra() { var c = lienzo(220, 64), x = c.getContext("2d"); x.fillStyle = rad(x, 110, 32, 0, 110, [[0, "rgba(20,40,10,0.55)"], [0.6, "rgba(20,40,10,0.25)"], [1, "rgba(20,40,10,0)"]]); x.setTransform(1, 0, 0, 0.29, 0, 22.7); circulo(x, 110, 32, 110); x.fill(); return c; }

    // ================================================================== el parque

    var HORIZONTE = 540;

    function pCielo() {
        var c = lienzo(1600, 900), x = c.getContext("2d");
        x.fillStyle = lin(x, 0, 0, 0, 640, [[0, "#57b8f5"], [0.45, "#93d6ff"], [0.8, "#d6f1ff"], [1, "#fff4d8"]]); x.fillRect(0, 0, 1600, 900);
        x.fillStyle = rad(x, 1300, 170, 0, 620, [[0, "rgba(255,244,190,0.75)"], [0.35, "rgba(255,240,190,0.25)"], [1, "rgba(255,240,190,0)"]]); x.fillRect(0, 0, 1600, 900);
        return c;
    }
    function pSol() {
        var c = lienzo(240, 240), x = c.getContext("2d");
        x.fillStyle = rad(x, 120, 120, 0, 120, [[0, "rgba(255,236,150,0.8)"], [0.6, "rgba(255,220,120,0.2)"], [1, "rgba(255,220,120,0)"]]); x.fillRect(0, 0, 240, 240);
        x.fillStyle = rad(x, 100, 96, 8, 78, [[0, "#fff6b8"], [0.55, "#ffd43b"], [1, "#fab005"]], 120, 120); circulo(x, 120, 120, 74); x.fill();
        x.lineWidth = 5; x.strokeStyle = "#f08c00"; x.stroke();
        // cara sonriente
        x.fillStyle = "#5c3a10";
        elipse(x, 96, 110, 8, 11); x.fill(); elipse(x, 144, 110, 8, 11); x.fill();
        x.fillStyle = "#fff"; circulo(x, 99, 105, 3); x.fill(); circulo(x, 147, 105, 3); x.fill();
        x.fillStyle = "rgba(255,120,90,0.55)"; elipse(x, 82, 132, 12, 7); x.fill(); elipse(x, 158, 132, 12, 7); x.fill();
        x.strokeStyle = "#5c3a10"; x.lineWidth = 6; x.lineCap = "round"; x.beginPath(); x.arc(120, 124, 24, 0.2 * Math.PI, 0.8 * Math.PI); x.stroke();
        brillo(x, 92, 76, 22, 10, -0.5, 0.5);
        return c;
    }
    function pRayos() {
        var c = lienzo(420, 420), x = c.getContext("2d");
        x.translate(210, 210);
        for (var i = 0; i < 14; i++) {
            x.rotate(Math.PI * 2 / 14);
            x.fillStyle = i % 2 ? "rgba(255,226,120,0.75)" : "rgba(255,240,170,0.6)";
            x.beginPath(); x.moveTo(86, -16); x.quadraticCurveTo(170, 0, 86, 16); x.closePath(); x.fill();
        }
        return c;
    }
    function pNube() {
        var c = lienzo(280, 130), x = c.getContext("2d");
        var b = [[70, 82, 42], [120, 60, 52], [176, 70, 44], [218, 88, 30], [44, 96, 26], [140, 96, 40]];
        x.fillStyle = "rgba(120,160,200,0.25)"; b.forEach(function (p) { circulo(x, p[0] + 4, p[1] + 8, p[2]); x.fill(); });
        b.forEach(function (p) { x.fillStyle = rad(x, p[0] - p[2] * 0.3, p[1] - p[2] * 0.4, 2, p[2] * 1.2, [[0, "#ffffff"], [0.7, "#f3f9ff"], [1, "#d7e9f7"]]); circulo(x, p[0], p[1], p[2]); x.fill(); });
        return c;
    }
    /** Silueta ondulada que rellena hasta abajo. */
    function colina(x, w, h, base, amp, frec, fase, relleno) {
        x.beginPath(); x.moveTo(0, h);
        for (var i = 0; i <= w; i += 10) x.lineTo(i, base - amp * (0.6 * Math.sin(i * frec + fase) + 0.4 * Math.sin(i * frec * 2.3 + fase * 1.7)));
        x.lineTo(w, h); x.closePath(); x.fillStyle = relleno; x.fill();
    }
    function pColinasLejos() {
        var c = lienzo(1600, 360), x = c.getContext("2d");
        sembrar(11);
        colina(x, 1600, 360, 170, 70, 0.004, 1.2, lin(x, 0, 60, 0, 360, [[0, "#a9dcc4"], [1, "#8ccfb0"]]));
        // arbolitos lejanos (bolitas con algo de sombra)
        for (var i = 0; i < 26; i++) {
            var px = entre(0, 1600), py = 200 + entre(-30, 60), r = entre(14, 26);
            x.fillStyle = "rgba(70,140,110,0.55)"; circulo(x, px + 3, py + 4, r); x.fill();
            x.fillStyle = lin(x, 0, py - r, 0, py + r, [[0, "#9fd9b6"], [1, "#6fbf94"]]); circulo(x, px, py, r); x.fill();
        }
        colina(x, 1600, 360, 250, 40, 0.006, 3.1, lin(x, 0, 150, 0, 360, [[0, "#97d6a3"], [1, "#7ac98c"]]));
        return c;
    }
    function pColinasCerca() {
        var c = lienzo(1600, 300), x = c.getContext("2d");
        sembrar(23);
        colina(x, 1600, 300, 150, 60, 0.0035, 0.3, lin(x, 0, 60, 0, 300, [[0, "#86d27a"], [1, "#5fb85a"]]));
        // cerca de madera a la derecha (profundidad)
        x.strokeStyle = "#b07a45"; x.lineWidth = 6; x.lineCap = "round";
        for (var i = 0; i < 9; i++) { var fx = 1180 + i * 46, fy = 150 + i * 4; x.beginPath(); x.moveTo(fx, fy); x.lineTo(fx, fy - 42); x.stroke(); }
        x.lineWidth = 5; x.beginPath(); x.moveTo(1176, 128); x.lineTo(1600, 156); x.stroke(); x.beginPath(); x.moveTo(1176, 146); x.lineTo(1600, 174); x.stroke();
        // florecitas lejanas
        var cols = ["#fff", "#ffe066", "#ffa8a8", "#d0bfff"];
        for (var k = 0; k < 120; k++) { x.fillStyle = cols[k % 4]; circulo(x, entre(0, 1600), entre(170, 300), entre(1.5, 3)); x.fill(); }
        return c;
    }
    function pCesped() {
        var c = lienzo(1600, 420), x = c.getContext("2d");
        sembrar(37);
        x.fillStyle = lin(x, 0, 0, 0, 420, [[0, "#7fd46d"], [0.5, "#5cbb4f"], [1, "#3f9b3d"]]); x.fillRect(0, 0, 1600, 420);
        // franjas de césped cortado en perspectiva (fuga hacia el centro)
        for (var i = -12; i <= 12; i++) {
            if (i % 2) continue;
            x.fillStyle = "rgba(255,255,255,0.06)";
            x.beginPath(); x.moveTo(800 + i * 40, 0); x.lineTo(800 + (i + 1) * 40, 0); x.lineTo(800 + (i + 1) * 260, 420); x.lineTo(800 + i * 260, 420); x.closePath(); x.fill();
        }
        // sendero serpenteante (de atrás a la izquierda hacia adelante a la derecha)
        x.save();
        x.beginPath();
        x.moveTo(250, 0); x.bezierCurveTo(330, 120, 80, 220, 420, 420); x.lineTo(700, 420); x.bezierCurveTo(330, 220, 420, 120, 290, 0); x.closePath();
        x.fillStyle = lin(x, 0, 0, 0, 420, [[0, "#ead7a4"], [1, "#d8b877"]]); x.fill();
        x.clip();
        for (var p = 0; p < 140; p++) { x.fillStyle = p % 3 ? "rgba(160,120,60,0.25)" : "rgba(255,255,255,0.35)"; elipse(x, entre(80, 700), entre(0, 420), entre(2, 6), entre(1, 3)); x.fill(); }
        x.restore();
        x.strokeStyle = "rgba(120,90,40,0.35)"; x.lineWidth = 3;
        x.beginPath(); x.moveTo(250, 0); x.bezierCurveTo(330, 120, 80, 220, 420, 420); x.stroke();
        x.beginPath(); x.moveTo(290, 0); x.bezierCurveTo(420, 120, 330, 220, 700, 420); x.stroke();
        // matitas de pasto
        for (var t = 0; t < 520; t++) {
            var gx = entre(0, 1600), gy = entre(10, 420), k = 0.4 + gy / 420;
            x.strokeStyle = t % 3 ? "rgba(40,110,40,0.45)" : "rgba(180,240,140,0.55)"; x.lineWidth = 1.5 * k; x.lineCap = "round";
            x.beginPath(); x.moveTo(gx, gy); x.quadraticCurveTo(gx + 3 * k, gy - 6 * k, gx + entre(-4, 6) * k, gy - 12 * k); x.stroke();
        }
        return c;
    }
    function pPiedra() {
        var c = lienzo(110, 64), x = c.getContext("2d");
        x.fillStyle = "rgba(20,50,20,0.3)"; elipse(x, 58, 52, 48, 10); x.fill();
        x.fillStyle = rad(x, 40, 22, 4, 60, [[0, "#e9ecef"], [0.6, "#adb5bd"], [1, "#6c757d"]]);
        x.beginPath(); x.moveTo(12, 50); x.bezierCurveTo(6, 22, 34, 6, 60, 10); x.bezierCurveTo(90, 12, 104, 32, 100, 50); x.closePath(); x.fill();
        x.strokeStyle = "rgba(60,60,70,0.35)"; x.lineWidth = 2; x.stroke();
        x.fillStyle = "rgba(120,190,90,0.55)"; elipse(x, 70, 14, 14, 4, -0.2); x.fill();
        brillo(x, 40, 20, 14, 5, -0.3, 0.5);
        return c;
    }
    function pTronco() {
        var c = lienzo(180, 440), x = c.getContext("2d");
        sembrar(5);
        x.fillStyle = lin(x, 40, 0, 140, 0, [[0, "#5c3a1e"], [0.35, "#8b5a2b"], [0.7, "#a9713a"], [1, "#5c3a1e"]]);
        x.beginPath(); x.moveTo(62, 0); x.lineTo(118, 0); x.bezierCurveTo(112, 200, 120, 360, 170, 436); x.lineTo(10, 436); x.bezierCurveTo(60, 360, 68, 200, 62, 0); x.closePath(); x.fill();
        x.strokeStyle = "rgba(50,28,10,0.45)"; x.lineWidth = 3; x.lineCap = "round";
        for (var i = 0; i < 16; i++) { var bx = entre(70, 112), by = entre(20, 400); x.beginPath(); x.moveTo(bx, by); x.quadraticCurveTo(bx + entre(-6, 6), by + 20, bx + entre(-4, 4), by + entre(30, 50)); x.stroke(); }
        // hueco con ardillita dormida no: solo un nudo
        x.fillStyle = "#4a2c14"; elipse(x, 96, 250, 12, 18); x.fill(); x.strokeStyle = "#b07a45"; x.lineWidth = 4; x.stroke();
        x.fillStyle = "rgba(255,230,180,0.15)"; x.fillRect(80, 0, 14, 436);
        return c;
    }
    function pCopa(tono) {
        var c = lienzo(460, 380), x = c.getContext("2d");
        sembrar(tono ? 61 : 43);
        var cl = tono ? ["#3f9b46", "#5cbf5a", "#8fdc78"] : ["#2f8f4a", "#4fb35c", "#86d47a"];
        var b = [[230, 250, 130], [120, 230, 100], [340, 230, 100], [170, 140, 110], [300, 140, 110], [230, 90, 100], [80, 300, 70], [390, 300, 70]];
        x.fillStyle = "rgba(20,60,20,0.35)"; b.forEach(function (p) { circulo(x, p[0] + 8, p[1] + 14, p[2]); x.fill(); });
        b.forEach(function (p) { x.fillStyle = rad(x, p[0] - p[2] * 0.35, p[1] - p[2] * 0.45, 4, p[2] * 1.15, [[0, cl[2]], [0.55, cl[1]], [1, cl[0]]]); circulo(x, p[0], p[1], p[2]); x.fill(); });
        // hojitas y brillos
        for (var i = 0; i < 70; i++) {
            var hx = entre(40, 420), hy = entre(40, 330);
            x.fillStyle = i % 2 ? "rgba(200,255,170,0.35)" : "rgba(20,80,30,0.25)";
            elipse(x, hx, hy, entre(5, 10), entre(3, 5), entre(0, 3)); x.fill();
        }
        // flores blancas en la copa (no son frutas: no se confunden con los juguetes)
        for (var f = 0; f < 10; f++) { var fx = entre(80, 380), fy = entre(60, 300); x.fillStyle = "#fff"; for (var k = 0; k < 5; k++) { circulo(x, fx + Math.cos(k * 1.256) * 5, fy + Math.sin(k * 1.256) * 5, 4); x.fill(); } x.fillStyle = "#ffd43b"; circulo(x, fx, fy, 3); x.fill(); }
        return c;
    }
    function pArbusto() {
        var c = lienzo(300, 170), x = c.getContext("2d");
        sembrar(71);
        var b = [[90, 110, 60], [160, 90, 72], [230, 112, 56], [130, 130, 50], [200, 135, 48]];
        x.fillStyle = "rgba(20,60,20,0.35)"; elipse(x, 155, 160, 130, 12); x.fill();
        b.forEach(function (p) { x.fillStyle = rad(x, p[0] - 20, p[1] - 30, 4, p[2] * 1.1, [[0, "#9be38a"], [0.6, "#4fb35c"], [1, "#2b8a3e"]]); circulo(x, p[0], p[1], p[2]); x.fill(); });
        for (var i = 0; i < 14; i++) { var fx = entre(50, 260), fy = entre(50, 140); x.fillStyle = i % 2 ? "#ff8fab" : "#ffd6e7"; for (var k = 0; k < 5; k++) { circulo(x, fx + Math.cos(k * 1.256) * 4.5, fy + Math.sin(k * 1.256) * 4.5, 3.8); x.fill(); } x.fillStyle = "#fff3bf"; circulo(x, fx, fy, 2.6); x.fill(); }
        return c;
    }
    function pFlor(color, centro) {
        var c = lienzo(50, 90), x = c.getContext("2d");
        x.strokeStyle = "#2f9e44"; x.lineWidth = 4; x.lineCap = "round"; x.beginPath(); x.moveTo(25, 88); x.quadraticCurveTo(20, 60, 25, 30); x.stroke();
        x.fillStyle = "#40c057"; x.beginPath(); x.moveTo(23, 66); x.quadraticCurveTo(6, 56, 8, 70); x.quadraticCurveTo(16, 74, 23, 66); x.fill();
        x.beginPath(); x.moveTo(26, 56); x.quadraticCurveTo(44, 46, 42, 60); x.quadraticCurveTo(34, 64, 26, 56); x.fill();
        for (var k = 0; k < 6; k++) {
            var a = k * Math.PI / 3, px = 25 + Math.cos(a) * 11, py = 24 + Math.sin(a) * 11;
            x.fillStyle = rad(x, px - 2, py - 2, 1, 10, [[0, "#ffffff"], [0.4, color], [1, color]]); circulo(x, px, py, 9); x.fill();
        }
        x.fillStyle = rad(x, 23, 22, 1, 8, [[0, "#fff3bf"], [1, centro || "#fab005"]]); circulo(x, 25, 24, 7); x.fill();
        return c;
    }
    function pMariposa(a, b) {
        var c = lienzo(68, 56), x = c.getContext("2d");
        [[1, 1], [-1, 1]].forEach(function (s) {
            x.save(); x.translate(34, 28); x.scale(s[0], 1);
            x.fillStyle = rad(x, 14, -10, 2, 22, [[0, b], [1, a]]); x.beginPath(); x.moveTo(2, -2); x.bezierCurveTo(8, -26, 34, -26, 30, -6); x.bezierCurveTo(28, 2, 12, 2, 2, -2); x.fill();
            x.fillStyle = rad(x, 12, 12, 2, 16, [[0, b], [1, a]]); x.beginPath(); x.moveTo(2, 0); x.bezierCurveTo(22, 2, 26, 20, 14, 22); x.bezierCurveTo(6, 22, 2, 10, 2, 0); x.fill();
            x.fillStyle = "rgba(255,255,255,0.85)"; circulo(x, 18, -12, 4); x.fill(); circulo(x, 13, 11, 3); x.fill();
            x.strokeStyle = "rgba(60,30,20,0.6)"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(2, -2); x.bezierCurveTo(8, -26, 34, -26, 30, -6); x.stroke();
            x.restore();
        });
        x.fillStyle = "#4a2c14"; elipse(x, 34, 30, 3.5, 14); x.fill();
        x.strokeStyle = "#4a2c14"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(33, 17); x.quadraticCurveTo(28, 6, 24, 4); x.moveTo(35, 17); x.quadraticCurveTo(40, 6, 44, 4); x.stroke();
        return c;
    }
    function pPajaro() {
        var c = lienzo(60, 40), x = c.getContext("2d");
        x.fillStyle = rad(x, 26, 18, 2, 20, [[0, "#ffd8a8"], [1, "#e8590c"]]); elipse(x, 28, 22, 16, 11); x.fill();
        x.fillStyle = "#ffa94d"; circulo(x, 42, 16, 9); x.fill();
        x.fillStyle = "#fab005"; poli(x, [50, 15, 58, 18, 50, 20]); x.fill();
        x.fillStyle = "#222"; circulo(x, 44, 14, 2); x.fill();
        x.fillStyle = "#c2410c"; x.beginPath(); x.moveTo(22, 18); x.quadraticCurveTo(18, 2, 34, 6); x.quadraticCurveTo(30, 16, 22, 18); x.fill();
        x.fillStyle = "#d9480f"; poli(x, [12, 20, 2, 14, 4, 26]); x.fill();
        return c;
    }
    function pHoja() {
        var c = lienzo(34, 24), x = c.getContext("2d");
        x.fillStyle = lin(x, 0, 0, 34, 24, [[0, "#b2f2bb"], [1, "#37b24d"]]); x.beginPath(); x.moveTo(2, 12); x.bezierCurveTo(8, 0, 26, 0, 32, 12); x.bezierCurveTo(26, 24, 8, 24, 2, 12); x.fill();
        x.strokeStyle = "rgba(20,80,30,0.6)"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(3, 12); x.lineTo(31, 12); x.stroke();
        return c;
    }
    function pPrimerPlano() {
        var c = lienzo(1600, 150), x = c.getContext("2d");
        sembrar(91);
        // hojas de pasto altas solo a los lados; en el centro, bajas (no tapan la fila de juguetes)
        for (var i = 0; i < 260; i++) {
            var gx = entre(0, 1600), lado = Math.abs(gx - 800) / 800, alto = 18 + lado * lado * 110 * entre(0.5, 1);
            x.strokeStyle = i % 3 ? "#2f8a34" : "#58b847"; x.lineWidth = 3 + lado * 3; x.lineCap = "round";
            x.beginPath(); x.moveTo(gx, 150); x.quadraticCurveTo(gx + entre(-10, 10), 150 - alto * 0.6, gx + entre(-22, 22), 150 - alto); x.stroke();
        }
        // hongos y flores de primer plano en las esquinas
        [[60, 118, 1.2], [1540, 112, 1.1], [1480, 126, 0.8]].forEach(function (h) {
            x.save(); x.translate(h[0], h[1]); x.scale(h[2], h[2]);
            x.fillStyle = "#fff4e6"; redondo(x, -9, -6, 18, 30, 8); x.fill();
            x.fillStyle = rad(x, -8, -18, 2, 30, [[0, "#ff8787"], [1, "#c92a2a"]]); x.beginPath(); x.moveTo(-28, -4); x.quadraticCurveTo(0, -46, 28, -4); x.closePath(); x.fill();
            x.fillStyle = "#fff"; circulo(x, -10, -16, 4); x.fill(); circulo(x, 8, -22, 3.5); x.fill(); circulo(x, 14, -10, 3); x.fill();
            x.restore();
        });
        x.fillStyle = lin(x, 0, 120, 0, 150, [[0, "rgba(30,90,30,0)"], [1, "rgba(30,90,30,0.65)"]]); x.fillRect(0, 120, 1600, 30);
        return c;
    }

    // ================================================================== mantel y cesta

    var MANTEL = { w: 1060, h: 300, lejos: [230, 830], cerca: [20, 1040], y0: 18, y1: 262, grosor: 22 };
    function pMantel() {
        var c = lienzo(MANTEL.w, MANTEL.h), x = c.getContext("2d"), M = MANTEL;
        var NX = 10, NY = 6;
        function P(u, v) {
            var vv = Math.pow(v, 1.25);
            var xl = M.lejos[0] + (M.cerca[0] - M.lejos[0]) * vv, xr = M.lejos[1] + (M.cerca[1] - M.lejos[1]) * vv;
            return [xl + (xr - xl) * u, M.y0 + (M.y1 - M.y0) * vv];
        }
        // canto del mantel (grosor delante: la tela cae un poco por el borde)
        x.fillStyle = lin(x, 0, M.y1, 0, M.y1 + M.grosor, [[0, "#c92a2a"], [1, "#8f1d1d"]]);
        x.beginPath(); x.moveTo(M.cerca[0], M.y1);
        for (var k = 0; k <= 20; k++) { var px = M.cerca[0] + (M.cerca[1] - M.cerca[0]) * k / 20; x.lineTo(px, M.y1 + M.grosor + Math.sin(k * 1.4) * 4); }
        x.lineTo(M.cerca[1], M.y1); x.closePath(); x.fill();
        // cuadros en perspectiva
        for (var i = 0; i < NX; i++) for (var j = 0; j < NY; j++) {
            var a = P(i / NX, j / NY), b = P((i + 1) / NX, j / NY), d = P((i + 1) / NX, (j + 1) / NY), e = P(i / NX, (j + 1) / NY);
            var par = (i + j) % 2 === 0;
            x.fillStyle = par ? "#f03e3e" : ((i % 2) ? "#fff5f5" : "#ffe3e3");
            poli(x, [a[0], a[1], b[0], b[1], d[0], d[1], e[0], e[1]]); x.fill();
        }
        // líneas finas de tejido
        x.strokeStyle = "rgba(255,255,255,0.18)"; x.lineWidth = 1;
        for (var t = 0; t <= NX * 3; t++) { var p0 = P(t / (NX * 3), 0), p1 = P(t / (NX * 3), 1); x.beginPath(); x.moveTo(p0[0], p0[1]); x.lineTo(p1[0], p1[1]); x.stroke(); }
        // ribete blanco
        var esq = [P(0, 0), P(1, 0), P(1, 1), P(0, 1)];
        x.strokeStyle = "#fff"; x.lineWidth = 7; x.lineJoin = "round";
        poli(x, [esq[0][0], esq[0][1], esq[1][0], esq[1][1], esq[2][0], esq[2][1], esq[3][0], esq[3][1]]); x.stroke();
        x.strokeStyle = "rgba(150,20,20,0.35)"; x.lineWidth = 2; x.setLineDash([6, 6]);
        var ins = [P(0.012, 0.03), P(0.988, 0.03), P(0.988, 0.97), P(0.012, 0.97)];
        poli(x, [ins[0][0], ins[0][1], ins[1][0], ins[1][1], ins[2][0], ins[2][1], ins[3][0], ins[3][1]]); x.stroke(); x.setLineDash([]);
        // pliegues suaves (luz y sombra)
        [[0.22, 0.05, 0.3, 1], [0.58, 0, 0.5, 1], [0.8, 0.1, 0.86, 1]].forEach(function (f) {
            var a = P(f[0], f[1]), b = P(f[2], f[3]);
            x.strokeStyle = "rgba(90,0,0,0.12)"; x.lineWidth = 16; x.beginPath(); x.moveTo(a[0], a[1]); x.quadraticCurveTo((a[0] + b[0]) / 2 + 20, (a[1] + b[1]) / 2, b[0], b[1]); x.stroke();
            x.strokeStyle = "rgba(255,255,255,0.16)"; x.lineWidth = 6; x.beginPath(); x.moveTo(a[0] - 9, a[1]); x.quadraticCurveTo((a[0] + b[0]) / 2 + 10, (a[1] + b[1]) / 2, b[0] - 10, b[1]); x.stroke();
        });
        // oscurece hacia el fondo (profundidad)
        x.globalCompositeOperation = "source-atop";
        x.fillStyle = lin(x, 0, M.y0, 0, M.y1, [[0, "rgba(60,0,30,0.22)"], [1, "rgba(255,255,255,0.05)"]]); x.fillRect(0, 0, M.w, M.h);
        x.globalCompositeOperation = "source-over";
        return c;
    }
    function pMantelLuz() {
        var c = lienzo(MANTEL.w, MANTEL.h), x = c.getContext("2d");
        x.fillStyle = lin(x, 0, 0, MANTEL.w, 0, [[0, "rgba(255,255,255,0)"], [0.45, "rgba(255,255,255,0)"], [0.5, "rgba(255,255,255,0.22)"], [0.55, "rgba(255,255,255,0)"], [1, "rgba(255,255,255,0)"]]);
        var M = MANTEL; poli(x, [M.lejos[0], M.y0, M.lejos[1], M.y0, M.cerca[1], M.y1, M.cerca[0], M.y1]); x.fill();
        return c;
    }
    function pMantelSombra() {
        var c = lienzo(1140, 340), x = c.getContext("2d"), M = MANTEL;
        x.filter = "blur(14px)"; x.fillStyle = "rgba(20,60,20,0.4)";
        poli(x, [M.lejos[0] + 40, M.y0 + 40, M.lejos[1] + 60, M.y0 + 40, M.cerca[1] + 60, M.y1 + 50, M.cerca[0] + 40, M.y1 + 50]); x.fill();
        return c;
    }
    function pCesta() {
        var c = lienzo(240, 200), x = c.getContext("2d");
        // asa
        x.strokeStyle = "#8b5a2b"; x.lineWidth = 12; x.lineCap = "round"; x.beginPath(); x.moveTo(50, 92); x.bezierCurveTo(52, -8, 188, -8, 190, 92); x.stroke();
        x.strokeStyle = "#d9a066"; x.lineWidth = 5; x.beginPath(); x.moveTo(50, 90); x.bezierCurveTo(52, -6, 188, -6, 190, 90); x.stroke();
        // servilleta a cuadros que asoma
        x.save(); x.beginPath(); x.moveTo(40, 96); x.quadraticCurveTo(70, 50, 120, 70); x.quadraticCurveTo(170, 44, 204, 96); x.closePath(); x.clip();
        for (var i = 0; i < 12; i++) for (var j = 0; j < 6; j++) { x.fillStyle = (i + j) % 2 ? "#4dabf7" : "#e7f5ff"; x.fillRect(36 + i * 15, 40 + j * 10, 15, 10); }
        x.restore();
        // cuerpo de mimbre
        x.fillStyle = lin(x, 0, 90, 0, 196, [[0, "#e0a96d"], [1, "#a0632e"]]);
        x.beginPath(); x.moveTo(22, 94); x.lineTo(218, 94); x.lineTo(198, 190); x.quadraticCurveTo(120, 200, 42, 190); x.closePath(); x.fill();
        x.save(); x.clip();
        x.strokeStyle = "rgba(110,60,20,0.55)"; x.lineWidth = 2;
        for (var r = 0; r < 6; r++) for (var k = 0; k < 11; k++) { var wx = 26 + k * 18 + (r % 2) * 9, wy = 102 + r * 16; x.beginPath(); x.ellipse(wx, wy, 9, 6, 0, 0, Math.PI); x.stroke(); }
        x.fillStyle = lin(x, 20, 0, 220, 0, [[0, "rgba(60,30,10,0.35)"], [0.3, "rgba(255,255,255,0)"], [0.75, "rgba(255,255,255,0)"], [1, "rgba(60,30,10,0.4)"]]); x.fillRect(0, 90, 240, 110);
        x.restore();
        // borde
        x.fillStyle = lin(x, 0, 86, 0, 104, [[0, "#f0c38a"], [1, "#9c5f2a"]]); redondo(x, 14, 86, 212, 18, 9); x.fill();
        return c;
    }

    // ================================================================== la mochila (por piezas)

    /* Lienzo del cuerpo 300 × 320; la boca es una elipse de centro (150, 60), radios 112 × 30. La escena pone el origen del
       cuerpo abajo al centro, así que el centro de la boca queda 260 px por encima de la base. */
    var BOCA = { cx: 150, cy: 60, rx: 112, ry: 30, alto: 320, sobreBase: 260 };
    var TURQ = { cla: "#66d9e8", base: "#15aabf", osc: "#0b7285", muy: "#08515e" };

    function trazoCuerpo(x) {
        var B = BOCA;
        x.beginPath();
        x.moveTo(B.cx + B.rx, B.cy);
        x.ellipse(B.cx, B.cy, B.rx, B.ry, 0, 0, Math.PI, false);
        x.bezierCurveTo(24, 140, 18, 250, 40, 296);
        x.quadraticCurveTo(52, 314, 92, 314);
        x.lineTo(208, 314);
        x.quadraticCurveTo(248, 314, 260, 296);
        x.bezierCurveTo(282, 250, 276, 140, B.cx + B.rx, B.cy);
        x.closePath();
    }
    function pMochilaCuerpo() {
        var c = lienzo(300, 320), x = c.getContext("2d"), B = BOCA;
        sembrar(101);
        // bolsillos laterales (detrás del cuerpo)
        [[30, -1], [270, 1]].forEach(function (s) {
            x.fillStyle = lin(x, s[0] - 20, 0, s[0] + 20, 0, s[1] < 0 ? [[0, "#e8590c"], [1, "#ff922b"]] : [[0, "#ff922b"], [1, "#d9480f"]]);
            redondo(x, s[0] - 22, 200, 44, 100, 16); x.fill();
            x.strokeStyle = "rgba(255,255,255,0.4)"; x.lineWidth = 2; x.setLineDash([4, 4]); redondo(x, s[0] - 17, 206, 34, 88, 12); x.stroke(); x.setLineDash([]);
        });
        // cuerpo con volumen (luz de la izquierda)
        trazoCuerpo(x);
        x.fillStyle = lin(x, 20, 0, 280, 0, [[0, TURQ.osc], [0.2, TURQ.base], [0.42, TURQ.cla], [0.7, TURQ.base], [1, TURQ.muy]]); x.fill();
        x.save(); trazoCuerpo(x); x.clip();
        x.fillStyle = lin(x, 0, 60, 0, 320, [[0, "rgba(255,255,255,0.12)"], [0.6, "rgba(0,0,0,0)"], [1, "rgba(0,30,40,0.35)"]]); x.fillRect(0, 0, 300, 320);
        // textura de tela
        grano(x, 20, 60, 260, 260, 900, ["rgba(255,255,255,0.07)", "rgba(0,40,50,0.08)"], 0.6, 1.4);
        // tiras de compresión con hebilla
        [70, 230].forEach(function (sx) {
            x.fillStyle = lin(x, sx - 9, 0, sx + 9, 0, [[0, "#0b5d6b"], [0.5, "#127a8a"], [1, "#0b5d6b"]]); x.fillRect(sx - 9, 76, 18, 236);
            x.strokeStyle = "rgba(255,255,255,0.35)"; x.lineWidth = 1.5; x.setLineDash([3, 3]); x.beginPath(); x.moveTo(sx - 6, 80); x.lineTo(sx - 6, 310); x.moveTo(sx + 6, 80); x.lineTo(sx + 6, 310); x.stroke(); x.setLineDash([]);
            x.fillStyle = lin(x, 0, 120, 0, 140, [[0, "#ffe066"], [1, "#f08c00"]]); redondo(x, sx - 13, 118, 26, 22, 5); x.fill();
            x.fillStyle = "#0b5d6b"; x.fillRect(sx - 7, 124, 14, 10);
        });
        // brillo de la tela
        brillo(x, 104, 130, 34, 70, 0.15, 0.18);
        x.restore();
        // ribete de la boca (borde acolchado delantero)
        x.lineCap = "round";
        x.strokeStyle = TURQ.muy; x.lineWidth = 12; x.beginPath(); x.ellipse(B.cx, B.cy + 2, B.rx, B.ry, 0, 0.05, Math.PI - 0.05); x.stroke();
        x.strokeStyle = TURQ.cla; x.lineWidth = 6; x.beginPath(); x.ellipse(B.cx, B.cy, B.rx, B.ry, 0, 0.15, Math.PI - 0.15); x.stroke();
        // dientes de la cremallera en la boca
        x.fillStyle = "#ffd43b";
        for (var a = 0.12; a < Math.PI - 0.1; a += 0.07) { var zx = B.cx + Math.cos(a) * B.rx, zy = B.cy + Math.sin(a) * B.ry + 7; x.fillRect(zx - 2, zy - 2, 4, 4); }
        // bolsillo delantero (coral) con cremallera y estrella
        x.fillStyle = "rgba(0,40,50,0.35)"; redondo(x, 70, 176, 164, 128, 36); x.fill();
        x.fillStyle = lin(x, 0, 168, 0, 300, [[0, "#ffa8a8"], [0.5, "#ff6b6b"], [1, "#e03131"]]); redondo(x, 68, 168, 164, 128, 36); x.fill();
        x.save(); redondo(x, 68, 168, 164, 128, 36); x.clip(); grano(x, 68, 168, 164, 128, 260, ["rgba(255,255,255,0.08)", "rgba(120,0,0,0.08)"], 0.6, 1.3); x.restore();
        x.strokeStyle = "rgba(255,255,255,0.75)"; x.lineWidth = 2; x.setLineDash([5, 4]); redondo(x, 76, 176, 148, 112, 28); x.stroke(); x.setLineDash([]);
        x.strokeStyle = "#c92a2a"; x.lineWidth = 6; x.beginPath(); x.moveTo(88, 196); x.quadraticCurveTo(150, 184, 212, 196); x.stroke();
        x.fillStyle = "#ffd43b"; for (var z = 0; z <= 20; z++) { var qx = 88 + z * 6.2, qy = 196 - Math.sin(z / 20 * Math.PI) * 6; x.fillRect(qx - 1.5, qy - 2, 3, 4); }
        x.fillStyle = "#adb5bd"; redondo(x, 196, 192, 12, 22, 4); x.fill(); x.fillStyle = "#ffd43b"; circulo(x, 202, 216, 5); x.fill();
        x.fillStyle = lin(x, 0, 214, 0, 270, [[0, "#fff3bf"], [1, "#fcc419"]]); estrella(x, 150, 244, 30, 5, 0.48); x.fill();
        x.strokeStyle = "#f08c00"; x.lineWidth = 3; x.stroke();
        brillo(x, 112, 196, 22, 8, -0.2, 0.35);
        // contorno
        trazoCuerpo(x); x.strokeStyle = "rgba(4,50,60,0.75)"; x.lineWidth = 3; x.stroke();
        return c;
    }
    function pMochilaInterior() {
        var c = lienzo(250, 90), x = c.getContext("2d"), cx = 125, cy = 45;
        x.fillStyle = rad(x, cx, cy + 20, 4, 120, [[0, "#06303a"], [0.7, "#0b4b57"], [1, "#0e6170"]]); elipse(x, cx, cy, 112, 30); x.fill();
        // pared trasera de dentro (forro claro arriba)
        x.save(); elipse(x, cx, cy, 112, 30); x.clip();
        x.fillStyle = lin(x, 0, cy - 30, 0, cy + 10, [[0, "#3bc9db"], [1, "rgba(59,201,219,0)"]]); elipse(x, cx, cy - 26, 112, 30); x.fill();
        x.restore();
        x.strokeStyle = TURQ.base; x.lineWidth = 6; x.beginPath(); x.ellipse(cx, cy, 112, 30, 0, Math.PI, Math.PI * 2); x.stroke();
        x.strokeStyle = TURQ.cla; x.lineWidth = 2; x.beginPath(); x.ellipse(cx, cy - 2, 112, 30, 0, Math.PI + 0.2, Math.PI * 2 - 0.2); x.stroke();
        return c;
    }
    /* Tapa 260 × 150: la base de la cúpula es la elipse de la boca con centro (130, 110). */
    function trazoTapa(x) {
        x.beginPath();
        x.moveTo(18, 110);
        x.bezierCurveTo(16, 50, 70, 22, 130, 22);
        x.bezierCurveTo(190, 22, 244, 50, 242, 110);
        x.ellipse(130, 110, 112, 30, 0, 0, Math.PI, false);
        x.closePath();
    }
    function pMochilaTapa(forro) {
        var c = lienzo(260, 150), x = c.getContext("2d");
        sembrar(forro ? 131 : 121);
        if (!forro) {
            // asa de arriba
            x.strokeStyle = TURQ.muy; x.lineWidth = 11; x.lineCap = "round"; x.beginPath(); x.moveTo(104, 30); x.bezierCurveTo(106, -6, 154, -6, 156, 30); x.stroke();
            x.strokeStyle = TURQ.base; x.lineWidth = 5; x.beginPath(); x.moveTo(105, 28); x.bezierCurveTo(107, -3, 153, -3, 155, 28); x.stroke();
        }
        trazoTapa(x);
        x.fillStyle = forro ? lin(x, 0, 20, 0, 140, [[0, "#99e9f2"], [1, "#3bc9db"]]) : rad(x, 96, 46, 6, 170, [[0, TURQ.cla], [0.5, TURQ.base], [1, TURQ.osc]]);
        x.fill();
        x.save(); trazoTapa(x); x.clip();
        if (forro) {
            // forro con estampado de estrellitas
            for (var i = 0; i < 14; i++) { x.fillStyle = "rgba(255,255,255,0.45)"; estrella(x, entre(30, 230), entre(36, 120), entre(4, 7), 5, 0.45); x.fill(); }
            x.strokeStyle = "rgba(11,114,133,0.5)"; x.lineWidth = 2; x.setLineDash([5, 4]); x.beginPath(); x.moveTo(30, 104); x.bezierCurveTo(30, 56, 76, 34, 130, 34); x.bezierCurveTo(184, 34, 230, 56, 230, 104); x.stroke(); x.setLineDash([]);
        } else {
            grano(x, 10, 20, 240, 130, 380, ["rgba(255,255,255,0.08)", "rgba(0,40,50,0.08)"], 0.6, 1.3);
            x.strokeStyle = "rgba(255,255,255,0.55)"; x.lineWidth = 2; x.setLineDash([5, 4]); x.beginPath(); x.moveTo(30, 104); x.bezierCurveTo(30, 56, 76, 34, 130, 34); x.bezierCurveTo(184, 34, 230, 56, 230, 104); x.stroke(); x.setLineDash([]);
            brillo(x, 92, 52, 40, 14, -0.25, 0.35);
        }
        x.restore();
        // cremallera a lo largo de la base
        x.strokeStyle = forro ? "#0b7285" : TURQ.muy; x.lineWidth = 9; x.beginPath(); x.ellipse(130, 110, 112, 30, 0, 0.04, Math.PI - 0.04); x.stroke();
        x.fillStyle = "#ffd43b";
        for (var a = 0.08; a < Math.PI - 0.06; a += 0.065) { var zx = 130 + Math.cos(a) * 112, zy = 110 + Math.sin(a) * 30; x.fillRect(zx - 2, zy - 2.5, 4, 5); }
        trazoTapa(x); x.strokeStyle = "rgba(4,50,60,0.75)"; x.lineWidth = 3; x.stroke();
        return c;
    }
    function pCorrea() {
        var c = lienzo(60, 220), x = c.getContext("2d");
        x.fillStyle = lin(x, 0, 0, 60, 0, [[0, "#08515e"], [0.5, "#0f8193"], [1, "#08515e"]]);
        x.beginPath(); x.moveTo(14, 4); x.quadraticCurveTo(56, 70, 40, 210); x.lineTo(22, 212); x.quadraticCurveTo(36, 80, 2, 14); x.closePath(); x.fill();
        x.strokeStyle = "rgba(255,255,255,0.45)"; x.lineWidth = 1.5; x.setLineDash([4, 4]); x.beginPath(); x.moveTo(12, 14); x.quadraticCurveTo(44, 80, 31, 204); x.stroke(); x.setLineDash([]);
        x.fillStyle = lin(x, 0, 150, 0, 172, [[0, "#ffe066"], [1, "#f08c00"]]); redondo(x, 20, 150, 26, 20, 5); x.fill();
        return c;
    }
    function pCierre() {
        var c = lienzo(40, 60), x = c.getContext("2d");
        x.strokeStyle = "#868e96"; x.lineWidth = 3; circulo(x, 20, 7, 5); x.stroke();
        x.fillStyle = lin(x, 8, 0, 32, 0, [[0, "#f59f00"], [0.5, "#ffe066"], [1, "#e67700"]]); redondo(x, 11, 10, 18, 26, 6); x.fill();
        x.fillStyle = "#fff9db"; redondo(x, 15, 14, 4, 16, 2); x.fill();
        // borla de colores
        ["#ff6b6b", "#fcc419", "#845ef7"].forEach(function (col, i) { x.strokeStyle = col; x.lineWidth = 4; x.lineCap = "round"; x.beginPath(); x.moveTo(20, 36); x.lineTo(14 + i * 6, 56); x.stroke(); });
        return c;
    }

    // ================================================================== los juguetes (220 × 220, centro en 110, 110)

    function pManzana() {
        var c = lienzo(220, 220), x = c.getContext("2d");
        function forma() { x.beginPath(); x.moveTo(110, 58); x.bezierCurveTo(140, 36, 196, 48, 196, 112); x.bezierCurveTo(196, 166, 156, 200, 132, 196); x.quadraticCurveTo(110, 190, 88, 196); x.bezierCurveTo(64, 200, 24, 166, 24, 112); x.bezierCurveTo(24, 48, 80, 36, 110, 58); x.closePath(); }
        forma(); x.fillStyle = rad(x, 82, 92, 6, 130, [[0, "#ff8787"], [0.35, "#f03e3e"], [0.8, "#c92a2a"], [1, "#7a1010"]], 110, 120); x.fill();
        x.save(); forma(); x.clip();
        x.fillStyle = rad(x, 150, 160, 10, 90, [[0, "rgba(80,0,0,0.4)"], [1, "rgba(80,0,0,0)"]]); x.fillRect(0, 0, 220, 220);
        x.strokeStyle = "rgba(255,210,120,0.25)"; x.lineWidth = 3; for (var i = 0; i < 6; i++) { x.beginPath(); x.moveTo(60 + i * 18, 70); x.quadraticCurveTo(54 + i * 20, 130, 66 + i * 16, 190); x.stroke(); }
        x.restore();
        forma(); x.strokeStyle = "#8f1d1d"; x.lineWidth = 4; x.stroke();
        // hoyito, rabito y hoja
        x.fillStyle = "rgba(90,10,10,0.5)"; elipse(x, 110, 62, 14, 6); x.fill();
        x.strokeStyle = "#6b3e1c"; x.lineWidth = 8; x.lineCap = "round"; x.beginPath(); x.moveTo(110, 62); x.quadraticCurveTo(108, 38, 118, 22); x.stroke();
        x.fillStyle = lin(x, 120, 20, 176, 56, [[0, "#8ce99a"], [1, "#2b8a3e"]]); x.beginPath(); x.moveTo(118, 36); x.bezierCurveTo(132, 8, 172, 14, 180, 30); x.bezierCurveTo(164, 52, 132, 54, 118, 36); x.fill();
        x.strokeStyle = "#1e6b2e"; x.lineWidth = 2.5; x.stroke(); x.beginPath(); x.moveTo(122, 36); x.quadraticCurveTo(150, 30, 174, 30); x.stroke();
        brillo(x, 70, 92, 16, 30, 0.35, 0.75); brillo(x, 86, 156, 6, 10, 0.3, 0.35);
        return c;
    }
    function pPelota() {
        var c = lienzo(220, 220), x = c.getContext("2d"), cx = 110, cy = 110, r = 88;
        x.save(); circulo(x, cx, cy, r); x.clip();
        var cols = ["#fa5252", "#ffffff", "#fcc419", "#ffffff", "#339af0", "#ffffff", "#51cf66", "#ffffff"];
        // gajos de pelota de playa (desde el polo de arriba)
        for (var i = 0; i < 8; i++) {
            var a0 = -Math.PI / 2 + (i - 0.5) * Math.PI / 4, a1 = a0 + Math.PI / 4;
            x.fillStyle = cols[i];
            x.beginPath(); x.moveTo(cx, cy - r * 0.42);
            x.quadraticCurveTo(cx + Math.cos(a0) * r * 1.6, cy + Math.sin(a0) * r * 0.6 + r * 0.6, cx + Math.cos(a0) * r * 1.1, cy + r * 1.1);
            x.lineTo(cx + Math.cos(a1) * r * 1.1, cy + r * 1.1);
            x.quadraticCurveTo(cx + Math.cos(a1) * r * 1.6, cy + Math.sin(a1) * r * 0.6 + r * 0.6, cx, cy - r * 0.42);
            x.fill();
        }
        // sombreado esférico
        x.fillStyle = rad(x, 78, 70, 10, 140, [[0, "rgba(255,255,255,0.25)"], [0.5, "rgba(0,0,0,0)"], [1, "rgba(0,20,60,0.55)"]], 120, 124); x.fillRect(0, 0, 220, 220);
        x.restore();
        // tapita del polo
        x.fillStyle = rad(x, cx - 4, cy - r * 0.46, 1, 16, [[0, "#fff"], [1, "#dee2e6"]]); elipse(x, cx, cy - r * 0.42, 16, 9); x.fill(); x.strokeStyle = "#adb5bd"; x.lineWidth = 2; x.stroke();
        circulo(x, cx, cy, r); x.strokeStyle = "#1c3d5a"; x.lineWidth = 4; x.stroke();
        brillo(x, 76, 66, 24, 13, -0.6, 0.85); brillo(x, 150, 150, 8, 4, -0.6, 0.3);
        return c;
    }
    function pCarro() {
        var c = lienzo(220, 220), x = c.getContext("2d");
        function rueda(px, py, r, lejos) {
            x.fillStyle = lejos ? "#1a1a1a" : rad(x, px - 4, py - 4, 2, r, [[0, "#495057"], [1, "#111"]]); circulo(x, px, py, r); x.fill();
            x.fillStyle = lejos ? "#5c5f66" : rad(x, px - 3, py - 3, 1, r * 0.5, [[0, "#f8f9fa"], [1, "#adb5bd"]]); circulo(x, px, py, r * 0.48); x.fill();
            if (!lejos) { x.fillStyle = "#868e96"; for (var k = 0; k < 5; k++) { circulo(x, px + Math.cos(k * 1.256) * r * 0.26, py + Math.sin(k * 1.256) * r * 0.26, 2.5); x.fill(); } }
        }
        // ruedas del otro lado (se ven un poco: son cuatro)
        rueda(80, 150, 22, true); rueda(178, 150, 22, true);
        // carrocería de abajo
        x.beginPath(); x.moveTo(22, 150); x.lineTo(22, 120); x.quadraticCurveTo(24, 98, 52, 96); x.lineTo(176, 92); x.quadraticCurveTo(204, 94, 206, 118); x.lineTo(206, 150); x.quadraticCurveTo(206, 166, 190, 166); x.lineTo(36, 166); x.quadraticCurveTo(22, 166, 22, 150); x.closePath();
        x.fillStyle = lin(x, 0, 92, 0, 168, [[0, "#74c0fc"], [0.45, "#1c7ed6"], [1, "#0b4f9c"]]); x.fill(); x.strokeStyle = "#08306b"; x.lineWidth = 4; x.stroke();
        // cabina
        x.beginPath(); x.moveTo(56, 98); x.lineTo(76, 54); x.quadraticCurveTo(82, 44, 96, 44); x.lineTo(146, 44); x.quadraticCurveTo(160, 44, 168, 56); x.lineTo(188, 96); x.closePath();
        x.fillStyle = lin(x, 0, 44, 0, 100, [[0, "#a5d8ff"], [1, "#228be6"]]); x.fill(); x.stroke();
        // ventanas
        x.fillStyle = lin(x, 0, 54, 0, 94, [[0, "#e7f5ff"], [1, "#74c0fc"]]);
        poli(x, [70, 92, 86, 58, 116, 58, 116, 92]); x.fill(); poli(x, [124, 92, 124, 58, 150, 58, 172, 92]); x.fill();
        x.strokeStyle = "#0b4f9c"; x.lineWidth = 3; poli(x, [70, 92, 86, 58, 116, 58, 116, 92]); x.stroke(); poli(x, [124, 92, 124, 58, 150, 58, 172, 92]); x.stroke();
        x.fillStyle = "rgba(255,255,255,0.7)"; poli(x, [90, 60, 100, 60, 84, 90, 76, 90]); x.fill();
        // puerta, manija, faros y defensa
        x.strokeStyle = "rgba(8,48,107,0.6)"; x.lineWidth = 2.5; x.beginPath(); x.moveTo(120, 98); x.lineTo(120, 160); x.stroke();
        x.fillStyle = "#e7f5ff"; redondo(x, 128, 112, 16, 6, 3); x.fill();
        x.fillStyle = rad(x, 200, 116, 1, 10, [[0, "#fff9db"], [1, "#fcc419"]]); elipse(x, 200, 118, 7, 9); x.fill();
        x.fillStyle = "#ff6b6b"; redondo(x, 22, 110, 8, 14, 3); x.fill();
        x.fillStyle = lin(x, 0, 150, 0, 170, [[0, "#f1f3f5"], [1, "#868e96"]]); redondo(x, 16, 152, 26, 12, 5); x.fill(); redondo(x, 186, 152, 26, 12, 5); x.fill();
        // franja de carreras
        x.fillStyle = "#ffd43b"; x.beginPath(); x.moveTo(30, 126); x.lineTo(204, 122); x.lineTo(204, 132); x.lineTo(30, 136); x.closePath(); x.fill();
        brillo(x, 80, 108, 30, 5, -0.05, 0.6); brillo(x, 112, 50, 22, 3, 0, 0.6);
        // ruedas de este lado
        rueda(62, 164, 26); rueda(162, 164, 26);
        return c;
    }
    function pOso() {
        var c = lienzo(220, 220), x = c.getContext("2d");
        sembrar(141);
        var piel = function (px, py, r) { return rad(x, px - r * 0.35, py - r * 0.4, 2, r * 1.15, [[0, "#e0a96d"], [0.55, "#b97a3d"], [1, "#7a4a1e"]]); };
        var pelo = function (px, py, w, h) { grano(x, px - w, py - h, w * 2, h * 2, Math.round(w * h * 0.35), ["rgba(255,230,190,0.35)", "rgba(80,40,10,0.28)"], 0.7, 1.6); };
        function trozo(fn, px, py, w, h) { x.save(); fn(); x.clip(); pelo(px, py, w, h); x.restore(); fn(); x.strokeStyle = "#5c3310"; x.lineWidth = 3; x.stroke(); }
        // piernas
        [[78, 184], [142, 184]].forEach(function (p) {
            var f = function () { elipse(x, p[0], p[1], 26, 22); };
            f(); x.fillStyle = piel(p[0], p[1], 26); x.fill(); trozo(f, p[0], p[1], 26, 22);
            x.fillStyle = "#ffe8cc"; elipse(x, p[0], p[1] + 4, 14, 12); x.fill();
        });
        // cuerpo
        var cuerpo = function () { elipse(x, 110, 148, 50, 52); };
        cuerpo(); x.fillStyle = piel(110, 148, 52); x.fill(); trozo(cuerpo, 110, 148, 50, 52);
        x.fillStyle = rad(x, 104, 150, 2, 32, [[0, "#fff4e6"], [1, "#f3c99a"]]); elipse(x, 110, 158, 28, 30); x.fill();
        // brazos
        [[64, 140, -0.5], [156, 140, 0.5]].forEach(function (p) {
            var f = function () { elipse(x, p[0], p[1], 16, 30, p[2]); };
            f(); x.fillStyle = piel(p[0], p[1], 30); x.fill(); trozo(f, p[0], p[1], 16, 30);
            x.fillStyle = "#ffe8cc"; elipse(x, p[0] + (p[2] < 0 ? -6 : 6), p[1] + 18, 9, 8); x.fill();
        });
        // orejas
        [[64, 40], [156, 40]].forEach(function (p) {
            var f = function () { circulo(x, p[0], p[1], 22); };
            f(); x.fillStyle = piel(p[0], p[1], 22); x.fill(); trozo(f, p[0], p[1], 22, 22);
            x.fillStyle = rad(x, p[0], p[1], 2, 13, [[0, "#ffc9c9"], [1, "#f783ac"]]); circulo(x, p[0], p[1] + 2, 12); x.fill();
        });
        // cabeza
        var cabeza = function () { elipse(x, 110, 76, 56, 50); };
        cabeza(); x.fillStyle = piel(110, 76, 56); x.fill(); trozo(cabeza, 110, 76, 56, 50);
        // hocico, nariz y sonrisa
        x.fillStyle = rad(x, 106, 92, 2, 26, [[0, "#fff4e6"], [1, "#f3c99a"]]); elipse(x, 110, 96, 24, 18); x.fill();
        x.fillStyle = "#3b1f0b"; elipse(x, 110, 88, 9, 6.5); x.fill(); x.fillStyle = "rgba(255,255,255,0.7)"; elipse(x, 107, 86, 3, 1.6); x.fill();
        x.strokeStyle = "#3b1f0b"; x.lineWidth = 3; x.lineCap = "round"; x.beginPath(); x.moveTo(110, 94); x.lineTo(110, 101); x.moveTo(98, 100); x.quadraticCurveTo(110, 112, 122, 100); x.stroke();
        // ojos grandes con brillo
        [[88, 66], [132, 66]].forEach(function (p) {
            x.fillStyle = "#fff"; elipse(x, p[0], p[1], 11, 13); x.fill();
            x.fillStyle = "#2b1606"; elipse(x, p[0] + 1, p[1] + 2, 8, 10); x.fill();
            x.fillStyle = "#fff"; circulo(x, p[0] + 4, p[1] - 2, 3.5); x.fill(); circulo(x, p[0] - 2, p[1] + 6, 1.6); x.fill();
        });
        x.fillStyle = "rgba(255,120,140,0.45)"; elipse(x, 76, 90, 9, 5); x.fill(); elipse(x, 144, 90, 9, 5); x.fill();
        // moño rojo (lo hace inconfundible)
        x.fillStyle = lin(x, 0, 112, 0, 138, [[0, "#ff8787"], [1, "#c92a2a"]]);
        x.beginPath(); x.moveTo(110, 124); x.lineTo(82, 110); x.quadraticCurveTo(76, 124, 82, 138); x.closePath(); x.fill();
        x.beginPath(); x.moveTo(110, 124); x.lineTo(138, 110); x.quadraticCurveTo(144, 124, 138, 138); x.closePath(); x.fill();
        x.fillStyle = "#e03131"; circulo(x, 110, 124, 8); x.fill(); x.strokeStyle = "#8f1d1d"; x.lineWidth = 2; x.stroke();
        brillo(x, 86, 44, 18, 7, -0.4, 0.3);
        return c;
    }
    function pGlobo() {
        var c = lienzo(120, 240), x = c.getContext("2d");
        x.strokeStyle = "#868e96"; x.lineWidth = 2.5; x.beginPath(); x.moveTo(60, 128); x.bezierCurveTo(40, 160, 80, 190, 58, 238); x.stroke();
        x.fillStyle = rad(x, 44, 46, 4, 80, [[0, "#ffc9e1"], [0.45, "#f06595"], [1, "#a61e4d"]], 60, 66); elipse(x, 60, 64, 50, 60); x.fill();
        x.fillStyle = "#a61e4d"; poli(x, [52, 126, 68, 126, 60, 116]); x.fill();
        brillo(x, 40, 40, 12, 22, 0.5, 0.7);
        return c;
    }

    // ================================================================== juguetes nuevos (mismo lienzo 220 × 220)

    function contorno(x, col, w) { x.strokeStyle = col; x.lineWidth = w || 4; x.lineJoin = "round"; x.lineCap = "round"; x.stroke(); }
    function pPlatano() {
        var c = lienzo(220, 220), x = c.getContext("2d");
        function forma() { x.beginPath(); x.moveTo(40, 70); x.bezierCurveTo(40, 160, 120, 196, 190, 150); x.bezierCurveTo(196, 144, 192, 134, 184, 136); x.bezierCurveTo(124, 160, 72, 128, 62, 66); x.closePath(); }
        forma(); x.fillStyle = lin(x, 40, 60, 160, 190, [[0, "#fff3a3"], [0.45, "#ffd43b"], [1, "#e09b00"]]); x.fill();
        x.save(); forma(); x.clip(); x.strokeStyle = "rgba(180,120,0,0.35)"; x.lineWidth = 3; x.beginPath(); x.moveTo(52, 70); x.bezierCurveTo(56, 140, 120, 172, 186, 142); x.stroke(); x.restore();
        forma(); contorno(x, "#9c6500", 4);
        x.fillStyle = "#6b4a14"; redondo(x, 40, 52, 22, 22, 6); x.fill(); circulo(x, 188, 143, 6); x.fill();
        brillo(x, 70, 118, 8, 26, -0.5, 0.7);
        return c;
    }
    function pMuneca() {
        var c = lienzo(220, 220), x = c.getContext("2d");
        // coletas
        [[56, 74], [164, 74]].forEach(function (p) { x.fillStyle = rad(x, p[0] - 4, p[1] - 6, 2, 26, [[0, "#c9773b"], [1, "#7a3e12"]]); elipse(x, p[0], p[1], 18, 26); x.fill(); x.fillStyle = "#f06595"; circulo(x, p[0] + (p[0] < 110 ? 12 : -12), p[1] - 18, 8); x.fill(); });
        // vestido
        x.beginPath(); x.moveTo(110, 112); x.lineTo(162, 198); x.quadraticCurveTo(110, 212, 58, 198); x.closePath();
        x.fillStyle = lin(x, 0, 112, 0, 205, [[0, "#ffa8c5"], [1, "#d6336c"]]); x.fill(); contorno(x, "#a61e4d", 3.5);
        x.fillStyle = "rgba(255,255,255,0.8)"; [[96, 160], [124, 176], [108, 188], [132, 150]].forEach(function (p) { circulo(x, p[0], p[1], 4); x.fill(); });
        // brazos
        x.strokeStyle = "#f4c7a1"; x.lineWidth = 11; x.lineCap = "round"; x.beginPath(); x.moveTo(94, 128); x.lineTo(66, 160); x.moveTo(126, 128); x.lineTo(154, 160); x.stroke();
        // cabeza
        x.fillStyle = rad(x, 100, 64, 4, 44, [[0, "#ffe8d6"], [1, "#f0b48a"]]); circulo(x, 110, 74, 40); x.fill(); contorno(x, "#b0703f", 3);
        x.fillStyle = "#8a4513"; x.beginPath(); x.arc(110, 72, 42, Math.PI * 1.05, Math.PI * 1.95); x.quadraticCurveTo(110, 52, 70, 64); x.closePath(); x.fill();
        [[96, 78], [124, 78]].forEach(function (p) { x.fillStyle = "#2b1606"; elipse(x, p[0], p[1], 5, 7); x.fill(); x.fillStyle = "#fff"; circulo(x, p[0] + 2, p[1] - 2, 2); x.fill(); });
        x.fillStyle = "rgba(255,120,150,0.5)"; elipse(x, 88, 92, 7, 4); x.fill(); elipse(x, 132, 92, 7, 4); x.fill();
        x.strokeStyle = "#c2255c"; x.lineWidth = 3; x.beginPath(); x.moveTo(102, 96); x.quadraticCurveTo(110, 104, 118, 96); x.stroke();
        brillo(x, 92, 52, 12, 6, -0.4, 0.45);
        return c;
    }
    function pPato() {
        var c = lienzo(220, 220), x = c.getContext("2d");
        x.fillStyle = "rgba(30,80,140,0.18)"; elipse(x, 112, 190, 84, 14); x.fill();
        function cuerpo() { x.beginPath(); x.moveTo(36, 130); x.bezierCurveTo(30, 196, 180, 204, 196, 140); x.bezierCurveTo(200, 118, 180, 108, 160, 118); x.bezierCurveTo(140, 128, 120, 120, 100, 120); x.bezierCurveTo(70, 120, 40, 104, 36, 130); x.closePath(); }
        cuerpo(); x.fillStyle = rad(x, 90, 130, 6, 120, [[0, "#fff9c4"], [0.5, "#ffd43b"], [1, "#f08c00"]]); x.fill(); contorno(x, "#c77700", 4);
        x.fillStyle = "rgba(240,140,0,0.45)"; x.beginPath(); x.moveTo(90, 146); x.quadraticCurveTo(124, 132, 150, 150); x.quadraticCurveTo(122, 172, 90, 146); x.fill();
        x.fillStyle = rad(x, 130, 56, 4, 56, [[0, "#fff9c4"], [0.55, "#ffd43b"], [1, "#f08c00"]]); circulo(x, 140, 74, 44); x.fill(); contorno(x, "#c77700", 4);
        x.fillStyle = lin(x, 170, 70, 210, 96, [[0, "#ffa94d"], [1, "#e8590c"]]); x.beginPath(); x.moveTo(172, 74); x.quadraticCurveTo(214, 74, 210, 90); x.quadraticCurveTo(196, 104, 174, 96); x.closePath(); x.fill(); contorno(x, "#b33d00", 3);
        x.fillStyle = "#1b1b1b"; elipse(x, 152, 62, 7, 9); x.fill(); x.fillStyle = "#fff"; circulo(x, 155, 58, 3); x.fill();
        brillo(x, 124, 50, 14, 8, -0.5, 0.7); brillo(x, 70, 136, 18, 8, -0.3, 0.5);
        return c;
    }
    function pGalleta() {
        var c = lienzo(220, 220), x = c.getContext("2d");
        sembrar(301);
        x.fillStyle = "rgba(80,40,10,0.25)"; elipse(x, 114, 186, 80, 14); x.fill();
        x.fillStyle = lin(x, 0, 120, 0, 186, [[0, "#d08a40"], [1, "#8a5220"]]); elipse(x, 110, 124, 88, 64); x.fill();
        x.fillStyle = rad(x, 90, 96, 6, 96, [[0, "#ffe0a8"], [0.6, "#f0b563"], [1, "#c98232"]]); elipse(x, 110, 110, 88, 62); x.fill(); contorno(x, "#8a5220", 3.5);
        x.save(); elipse(x, 110, 110, 86, 60); x.clip(); grano(x, 26, 52, 170, 120, 90, ["rgba(255,240,200,0.5)", "rgba(140,80,30,0.35)"], 0.8, 2); x.restore();
        [[74, 92], [118, 80], [150, 104], [96, 128], [136, 138], [64, 122], [110, 108], [166, 128]].forEach(function (p) { x.fillStyle = rad(x, p[0] - 2, p[1] - 2, 1, 9, [[0, "#8b5a3c"], [1, "#3b1f0b"]]); elipse(x, p[0], p[1], 9, 7, 0.4); x.fill(); });
        brillo(x, 80, 74, 22, 8, -0.2, 0.45);
        return c;
    }
    function pFlorObj() {
        var c = lienzo(220, 220), x = c.getContext("2d");
        x.strokeStyle = "#2b8a3e"; x.lineWidth = 9; x.lineCap = "round"; x.beginPath(); x.moveTo(110, 120); x.quadraticCurveTo(104, 170, 112, 210); x.stroke();
        [[86, 176, -0.6], [134, 160, 0.6]].forEach(function (h) { x.fillStyle = lin(x, h[0] - 24, h[1], h[0] + 24, h[1], [[0, "#8ce99a"], [1, "#2b8a3e"]]); elipse(x, h[0], h[1], 26, 11, h[2]); x.fill(); });
        for (var i = 0; i < 6; i++) {
            var a = i * Math.PI / 3, px = 110 + Math.cos(a) * 44, py = 84 + Math.sin(a) * 44;
            x.fillStyle = rad(x, px, py, 4, 40, [[0, "#e5dbff"], [0.6, "#9775fa"], [1, "#6741d9"]]); elipse(x, px, py, 32, 22, a); x.fill(); contorno(x, "#5f3dc4", 3);
        }
        x.fillStyle = rad(x, 102, 76, 2, 30, [[0, "#fff3bf"], [0.6, "#fcc419"], [1, "#e67700"]]); circulo(x, 110, 84, 26); x.fill(); contorno(x, "#b35c00", 3);
        x.fillStyle = "#3b1f0b"; circulo(x, 101, 80, 3.5); x.fill(); circulo(x, 119, 80, 3.5); x.fill();
        x.strokeStyle = "#3b1f0b"; x.lineWidth = 2.5; x.beginPath(); x.arc(110, 88, 8, 0.2, Math.PI - 0.2); x.stroke();
        return c;
    }
    function pTaza() {
        var c = lienzo(220, 220), x = c.getContext("2d");
        x.fillStyle = lin(x, 0, 170, 0, 200, [[0, "#e7f5ff"], [1, "#74c0fc"]]); elipse(x, 108, 182, 92, 22); x.fill(); contorno(x, "#1971c2", 3);
        x.strokeStyle = "#a5d8ff"; x.lineWidth = 16; x.beginPath(); x.arc(166, 112, 28, -1.2, 1.3); x.stroke(); x.strokeStyle = "#1971c2"; x.lineWidth = 3; x.beginPath(); x.arc(166, 112, 36, -1.2, 1.3); x.stroke();
        x.beginPath(); x.moveTo(44, 72); x.lineTo(172, 72); x.quadraticCurveTo(170, 172, 108, 176); x.quadraticCurveTo(46, 172, 44, 72); x.closePath();
        x.fillStyle = lin(x, 44, 0, 172, 0, [[0, "#dbe4ff"], [0.35, "#ffffff"], [1, "#a5d8ff"]]); x.fill(); contorno(x, "#1971c2", 4);
        x.fillStyle = "#4dabf7"; [[80, 118], [108, 132], [136, 116]].forEach(function (p) { circulo(x, p[0], p[1], 9); x.fill(); });
        x.fillStyle = lin(x, 0, 64, 0, 82, [[0, "#8a5220"], [1, "#5c3310"]]); elipse(x, 108, 72, 64, 12); x.fill(); contorno(x, "#1971c2", 3.5);
        x.strokeStyle = "rgba(255,255,255,0.8)"; x.lineWidth = 5; [[92, 56], [118, 50]].forEach(function (p) { x.beginPath(); x.moveTo(p[0], p[1]); x.bezierCurveTo(p[0] - 10, p[1] - 14, p[0] + 10, p[1] - 22, p[0], p[1] - 36); x.stroke(); });
        brillo(x, 62, 110, 7, 26, 0, 0.7);
        return c;
    }
    function pBloque() {
        var c = lienzo(220, 220), x = c.getContext("2d");
        var A = [40, 76], B = [150, 76], C = [150, 190], D = [40, 190], A2 = [80, 40], B2 = [190, 40], C2 = [190, 152];
        poli(x, [A[0], A[1], A2[0], A2[1], B2[0], B2[1], B[0], B[1]]); x.fillStyle = lin(x, 0, 40, 0, 76, [[0, "#b2f2bb"], [1, "#69db7c"]]); x.fill(); contorno(x, "#1e6b2e", 4);
        poli(x, [B[0], B[1], B2[0], B2[1], C2[0], C2[1], C[0], C[1]]); x.fillStyle = lin(x, 150, 0, 190, 0, [[0, "#2f9e44"], [1, "#1e6b2e"]]); x.fill(); contorno(x, "#1e6b2e", 4);
        poli(x, [A[0], A[1], B[0], B[1], C[0], C[1], D[0], D[1]]); x.fillStyle = lin(x, 40, 76, 150, 190, [[0, "#8ce99a"], [1, "#40c057"]]); x.fill(); contorno(x, "#1e6b2e", 4);
        x.fillStyle = lin(x, 0, 100, 0, 170, [[0, "#fff3bf"], [1, "#fcc419"]]); estrella(x, 95, 134, 36, 5, 0.47); x.fill(); contorno(x, "#e67700", 3);
        brillo(x, 64, 96, 16, 6, 0, 0.6);
        return c;
    }
    function pCometa() {
        var c = lienzo(220, 220), x = c.getContext("2d");
        x.strokeStyle = "#868e96"; x.lineWidth = 3; x.beginPath(); x.moveTo(112, 150); x.bezierCurveTo(90, 180, 140, 190, 120, 214); x.stroke();
        [[104, 172, "#ff6b6b"], [126, 192, "#4dabf7"], [116, 208, "#51cf66"]].forEach(function (m) { x.fillStyle = m[2]; poli(x, [m[0] - 12, m[1] - 7, m[0], m[1], m[0] - 12, m[1] + 7]); x.fill(); poli(x, [m[0] + 12, m[1] - 7, m[0], m[1], m[0] + 12, m[1] + 7]); x.fill(); });
        var P = [[112, 10], [180, 76], [112, 150], [44, 76]];
        [["#ffa94d", 0, 1], ["#ff922b", 1, 2], ["#e8590c", 2, 3], ["#fcc419", 3, 0]].forEach(function (t) { x.fillStyle = t[0]; poli(x, [112, 78, P[t[1]][0], P[t[1]][1], P[t[2]][0], P[t[2]][1]]); x.fill(); });
        poli(x, [P[0][0], P[0][1], P[1][0], P[1][1], P[2][0], P[2][1], P[3][0], P[3][1]]); contorno(x, "#a33a00", 4);
        x.strokeStyle = "rgba(120,50,0,0.6)"; x.lineWidth = 3; x.beginPath(); x.moveTo(112, 10); x.lineTo(112, 150); x.moveTo(44, 76); x.lineTo(180, 76); x.stroke();
        brillo(x, 92, 46, 10, 18, 0.7, 0.55);
        return c;
    }
    function pTambor() {
        var c = lienzo(220, 220), x = c.getContext("2d");
        x.beginPath(); x.moveTo(36, 76); x.lineTo(36, 168); x.quadraticCurveTo(110, 206, 184, 168); x.lineTo(184, 76); x.closePath();
        x.fillStyle = lin(x, 36, 0, 184, 0, [[0, "#a51111"], [0.4, "#ff6b6b"], [1, "#a51111"]]); x.fill(); contorno(x, "#6b0d0d", 4);
        x.strokeStyle = "#ffe066"; x.lineWidth = 4; x.beginPath(); for (var i = 0; i <= 8; i++) { var px = 40 + i * 17.5, py = i % 2 ? 160 + Math.sin(i / 8 * Math.PI) * 14 : 88; if (i) x.lineTo(px, py); else x.moveTo(px, py); } x.stroke();
        x.fillStyle = lin(x, 0, 160, 0, 190, [[0, "#ffe066"], [1, "#e67700"]]); x.beginPath(); x.moveTo(36, 160); x.quadraticCurveTo(110, 198, 184, 160); x.lineTo(184, 170); x.quadraticCurveTo(110, 210, 36, 170); x.closePath(); x.fill();
        x.fillStyle = rad(x, 96, 70, 4, 90, [[0, "#ffffff"], [1, "#dee2e6"]]); elipse(x, 110, 76, 74, 22); x.fill(); contorno(x, "#e67700", 6);
        [[60, 20, 104, 72], [168, 24, 120, 70]].forEach(function (b) { x.strokeStyle = "#b07a45"; x.lineWidth = 7; x.beginPath(); x.moveTo(b[0], b[1]); x.lineTo(b[2], b[3]); x.stroke(); x.fillStyle = "#fa5252"; circulo(x, b[2], b[3], 9); x.fill(); });
        brillo(x, 60, 120, 6, 28, 0, 0.5);
        return c;
    }
    // objetos de práctica (solo la demo)
    function pGorra() {
        var c = lienzo(220, 220), x = c.getContext("2d");
        x.fillStyle = lin(x, 0, 130, 0, 160, [[0, "#1c7ed6"], [1, "#0b4f9c"]]); elipse(x, 150, 146, 64, 16, 0.08); x.fill(); contorno(x, "#08306b", 3);
        x.beginPath(); x.moveTo(30, 146); x.bezierCurveTo(26, 52, 170, 44, 172, 146); x.closePath(); x.fillStyle = rad(x, 80, 80, 6, 110, [[0, "#74c0fc"], [1, "#1864ab"]]); x.fill(); contorno(x, "#08306b", 4);
        x.strokeStyle = "rgba(255,255,255,0.45)"; x.lineWidth = 3; x.beginPath(); x.moveTo(100, 62); x.quadraticCurveTo(90, 100, 96, 146); x.stroke();
        x.fillStyle = "#ffd43b"; circulo(x, 100, 60, 8); x.fill(); x.fillStyle = "#fff"; estrella(x, 70, 112, 16, 5, 0.47); x.fill();
        return c;
    }
    function pCuchara() {
        var c = lienzo(220, 220), x = c.getContext("2d");
        x.save(); x.translate(110, 110); x.rotate(-0.7);
        x.fillStyle = lin(x, -10, 0, 10, 0, [[0, "#868e96"], [0.5, "#f8f9fa"], [1, "#868e96"]]); redondo(x, -9, -6, 18, 100, 8); x.fill(); contorno(x, "#495057", 3);
        x.fillStyle = rad(x, -8, -46, 3, 40, [[0, "#ffffff"], [0.6, "#ced4da"], [1, "#868e96"]]); elipse(x, 0, -40, 30, 42); x.fill(); contorno(x, "#495057", 3.5);
        brillo(x, -10, -52, 6, 14, 0, 0.8);
        x.restore();
        return c;
    }
    function pZapato() {
        var c = lienzo(220, 220), x = c.getContext("2d");
        x.fillStyle = "#f8f9fa"; redondo(x, 24, 150, 180, 26, 12); x.fill(); contorno(x, "#868e96", 3);
        x.beginPath(); x.moveTo(30, 152); x.lineTo(40, 76); x.quadraticCurveTo(80, 70, 96, 96); x.quadraticCurveTo(150, 104, 196, 130); x.quadraticCurveTo(206, 150, 196, 152); x.closePath();
        x.fillStyle = lin(x, 0, 76, 0, 152, [[0, "#ff8787"], [1, "#c92a2a"]]); x.fill(); contorno(x, "#8f1d1d", 4);
        x.strokeStyle = "#fff"; x.lineWidth = 4; [[96, 102, 112, 124], [112, 106, 128, 130], [128, 110, 144, 134]].forEach(function (l) { x.beginPath(); x.moveTo(l[0], l[1]); x.lineTo(l[2], l[3]); x.stroke(); });
        x.fillStyle = "#fff"; estrella(x, 66, 120, 14, 5, 0.47); x.fill();
        return c;
    }

    // ================================================================== piezas de las actividades 2 a 4

    /** Mesa baja (actividad 2): tablero en perspectiva con mantel morado a cuadros y patas cortas. */
    function pMesa() {
        var c = lienzo(1000, 330), x = c.getContext("2d");
        x.fillStyle = "#6b3e1c"; [[120, 230], [880, 230], [210, 200], [790, 200]].forEach(function (p) { redondo(x, p[0] - 16, p[1], 32, 96, 8); x.fill(); });
        x.fillStyle = lin(x, 0, 200, 0, 240, [[0, "#b07a45"], [1, "#6b3e1c"]]); poli(x, [40, 212, 960, 212, 950, 244, 50, 244]); x.fill();
        function P(u, v) { var xl = 170 + (40 - 170) * v, xr = 830 + (960 - 830) * v; return [xl + (xr - xl) * u, 20 + 192 * v]; }
        for (var i = 0; i < 10; i++) for (var j = 0; j < 5; j++) {
            var a = P(i / 10, j / 5), b = P((i + 1) / 10, j / 5), d = P((i + 1) / 10, (j + 1) / 5), e = P(i / 10, (j + 1) / 5);
            x.fillStyle = (i + j) % 2 ? "#f3f0ff" : "#9775fa"; poli(x, [a[0], a[1], b[0], b[1], d[0], d[1], e[0], e[1]]); x.fill();
        }
        x.strokeStyle = "#fff"; x.lineWidth = 6; poli(x, [170, 20, 830, 20, 960, 212, 40, 212]); x.stroke();
        x.fillStyle = "#7048e8"; x.beginPath(); x.moveTo(40, 212); for (var k = 0; k <= 30; k++) x.lineTo(40 + k * 30.6, 226 + Math.sin(k * 1.3) * 5); x.lineTo(960, 212); x.closePath(); x.fill();
        x.globalCompositeOperation = "source-atop"; x.fillStyle = lin(x, 0, 20, 0, 212, [[0, "rgba(40,0,60,0.22)"], [1, "rgba(255,255,255,0.05)"]]); x.fillRect(0, 0, 1000, 212); x.globalCompositeOperation = "source-over";
        return c;
    }
    function pPlato() {
        var c = lienzo(240, 90), x = c.getContext("2d");
        x.fillStyle = "rgba(40,0,60,0.25)"; elipse(x, 124, 52, 110, 32); x.fill();
        x.fillStyle = lin(x, 0, 10, 0, 80, [[0, "#ffffff"], [1, "#dee2e6"]]); elipse(x, 120, 44, 110, 34); x.fill(); contorno(x, "#adb5bd", 3);
        x.fillStyle = lin(x, 0, 20, 0, 70, [[0, "#e9ecef"], [1, "#ffffff"]]); elipse(x, 120, 44, 74, 22); x.fill();
        x.strokeStyle = "#ffa8a8"; x.lineWidth = 4; elipse(x, 120, 44, 96, 29); x.stroke();
        return c;
    }
    /** Servilleta mágica: un paño grande a cuadros rosados con flecos, un poco ondulado. */
    function pServilleta() {
        var c = lienzo(900, 380), x = c.getContext("2d");
        x.save(); x.beginPath(); x.moveTo(30, 40);
        for (var k = 0; k <= 12; k++) x.lineTo(30 + k * 70, 40 + Math.sin(k * 1.1) * 12);
        x.lineTo(870, 340); for (var j = 12; j >= 0; j--) x.lineTo(30 + j * 70, 340 + Math.sin(j * 1.4) * 14); x.closePath(); x.clip();
        for (var i = 0; i < 18; i++) for (var r = 0; r < 8; r++) { x.fillStyle = (i + r) % 2 ? "#ffdeeb" : "#f783ac"; x.fillRect(i * 50, r * 50, 50, 50); }
        x.fillStyle = lin(x, 0, 0, 900, 380, [[0, "rgba(255,255,255,0.25)"], [0.5, "rgba(0,0,0,0.05)"], [1, "rgba(120,0,60,0.25)"]]); x.fillRect(0, 0, 900, 380);
        [[220, 0.25], [470, 0.2], [700, 0.22]].forEach(function (p) { x.fillStyle = "rgba(120,0,60," + p[1] + ")"; elipse(x, p[0], 190, 30, 170, 0.08); x.fill(); x.fillStyle = "rgba(255,255,255,0.18)"; elipse(x, p[0] - 30, 190, 10, 160, 0.08); x.fill(); });
        x.restore();
        x.strokeStyle = "#fff"; x.lineWidth = 5; x.setLineDash([2, 10]); x.beginPath(); x.moveTo(40, 352); x.lineTo(860, 352); x.stroke(); x.setLineDash([]);
        x.fillStyle = "#ffd43b"; [[120, 120], [460, 90], [760, 140], [300, 250], [640, 270]].forEach(function (p) { estrella(x, p[0], p[1], 14, 5, 0.47); x.fill(); });
        return c;
    }
    function pLupa() {
        var c = lienzo(200, 240), x = c.getContext("2d");
        x.save(); x.translate(100, 96);
        x.strokeStyle = "#6b3e1c"; x.lineWidth = 22; x.lineCap = "round"; x.beginPath(); x.moveTo(40, 52); x.lineTo(84, 128); x.stroke();
        x.strokeStyle = "#b07a45"; x.lineWidth = 10; x.beginPath(); x.moveTo(42, 54); x.lineTo(82, 124); x.stroke();
        x.fillStyle = rad(x, -20, -24, 4, 80, [[0, "rgba(255,255,255,0.75)"], [0.6, "rgba(200,240,255,0.35)"], [1, "rgba(120,200,255,0.25)"]]); circulo(x, 0, 0, 66); x.fill();
        x.strokeStyle = lin(x, -70, -70, 70, 70, [[0, "#fff3bf"], [0.5, "#fcc419"], [1, "#e67700"]]); x.lineWidth = 14; circulo(x, 0, 0, 66); x.stroke();
        x.fillStyle = "#fff"; estrella(x, 52, -52, 14, 5, 0.47); x.fill();
        brillo(x, -26, -30, 14, 24, 0.6, 0.6);
        x.restore();
        return c;
    }
    /** Tarjeta de madera para las opciones de la actividad 2. */
    function pTarjeta() {
        var c = lienzo(210, 210), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.25)"; redondo(x, 10, 14, 194, 194, 30); x.fill();
        x.fillStyle = lin(x, 0, 0, 210, 210, [[0, "#f0c38a"], [0.5, "#c98a4b"], [1, "#8b5a2b"]]); redondo(x, 4, 4, 194, 194, 30); x.fill();
        x.fillStyle = rad(x, 100, 90, 10, 110, [[0, "#fffaf0"], [1, "#ffe8cc"]]); redondo(x, 18, 18, 166, 166, 22); x.fill();
        x.strokeStyle = "rgba(139,90,43,0.5)"; x.lineWidth = 3; x.setLineDash([8, 6]); redondo(x, 26, 26, 150, 150, 18); x.stroke(); x.setLineDash([]);
        return c;
    }
    /** Manta del jardín de lugares (actividad 3): verde clara, con costuras y florecitas bordadas. */
    function pManta() {
        var c = lienzo(MANTEL.w, MANTEL.h), x = c.getContext("2d"), M = MANTEL;
        sembrar(77);
        x.fillStyle = lin(x, 0, M.y1, 0, M.y1 + M.grosor, [[0, "#2f9e44"], [1, "#1e6b2e"]]); poli(x, [M.cerca[0], M.y1, M.cerca[1], M.y1, M.cerca[1] - 6, M.y1 + M.grosor, M.cerca[0] + 6, M.y1 + M.grosor]); x.fill();
        poli(x, [M.lejos[0], M.y0, M.lejos[1], M.y0, M.cerca[1], M.y1, M.cerca[0], M.y1]);
        x.fillStyle = lin(x, 0, M.y0, 0, M.y1, [[0, "#b2f2bb"], [1, "#d3f9d8"]]); x.fill();
        x.save(); x.clip(); grano(x, 0, 0, M.w, M.h, 900, ["rgba(255,255,255,0.35)", "rgba(43,138,62,0.18)"], 0.8, 2);
        for (var k = 0; k < 26; k++) { var fx = entre(80, 980), fy = entre(30, 250); x.fillStyle = ["#ff8fab", "#ffd43b", "#b197fc", "#fff"][k % 4]; for (var p = 0; p < 5; p++) { circulo(x, fx + Math.cos(p * 1.256) * 5, fy + Math.sin(p * 1.256) * 3, 3.2); x.fill(); } x.fillStyle = "#fab005"; circulo(x, fx, fy, 2); x.fill(); }
        x.restore();
        x.strokeStyle = "#fff"; x.lineWidth = 6; poli(x, [M.lejos[0], M.y0, M.lejos[1], M.y0, M.cerca[1], M.y1, M.cerca[0], M.y1]); x.stroke();
        x.strokeStyle = "rgba(30,107,46,0.45)"; x.lineWidth = 2; x.setLineDash([7, 6]); poli(x, [M.lejos[0] + 14, M.y0 + 8, M.lejos[1] - 14, M.y0 + 8, M.cerca[1] - 18, M.y1 - 8, M.cerca[0] + 18, M.y1 - 8]); x.stroke(); x.setLineDash([]);
        return c;
    }
    /** Círculo de lugar (blanco para teñir): aro en perspectiva con su interior suave. */
    function pCirculo() {
        var c = lienzo(240, 110), x = c.getContext("2d");
        x.fillStyle = "rgba(255,255,255,0.35)"; elipse(x, 120, 55, 104, 44); x.fill();
        x.strokeStyle = "#fff"; x.lineWidth = 10; elipse(x, 120, 55, 104, 44); x.stroke();
        x.strokeStyle = "rgba(255,255,255,0.6)"; x.lineWidth = 3; x.setLineDash([10, 8]); elipse(x, 120, 55, 84, 34); x.stroke();
        return c;
    }
    function pBurbuja() {
        var c = lienzo(240, 240), x = c.getContext("2d");
        x.fillStyle = rad(x, 120, 120, 70, 116, [[0, "rgba(255,255,255,0)"], [0.75, "rgba(200,235,255,0.18)"], [1, "rgba(180,220,255,0.55)"]]); circulo(x, 120, 120, 114); x.fill();
        x.strokeStyle = lin(x, 0, 0, 240, 240, [[0, "rgba(255,150,220,0.8)"], [0.5, "rgba(150,230,255,0.8)"], [1, "rgba(255,240,150,0.8)"]]); x.lineWidth = 4; circulo(x, 120, 120, 112); x.stroke();
        brillo(x, 76, 70, 26, 12, -0.7, 0.8); brillo(x, 164, 172, 8, 4, -0.7, 0.5);
        return c;
    }
    /** Mapa mágico de Zeus (actividad 3): pergamino; los puntos de lugar los pinta la escena encima. */
    function pMapa() {
        var c = lienzo(280, 220), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.2)"; redondo(x, 16, 22, 252, 186, 16); x.fill();
        x.fillStyle = lin(x, 0, 0, 280, 220, [[0, "#fff3d6"], [1, "#e8c98a"]]); redondo(x, 10, 14, 252, 186, 16); x.fill(); contorno(x, "#a0632e", 4);
        [[10, 14], [10, 200]].forEach(function (p) { x.fillStyle = lin(x, 0, p[1] - 12, 0, p[1] + 12, [[0, "#c98a4b"], [1, "#8b5a2b"]]); redondo(x, p[0] - 6, p[1] - 12, 264, 24, 12); x.fill(); });
        x.strokeStyle = "rgba(160,99,46,0.45)"; x.lineWidth = 2; x.setLineDash([6, 6]); x.beginPath(); x.moveTo(40, 160); x.bezierCurveTo(90, 60, 180, 190, 240, 70); x.stroke(); x.setLineDash([]);
        x.strokeStyle = "#a0632e"; x.lineWidth = 2; x.beginPath(); x.moveTo(236, 44); x.lineTo(236, 64); x.moveTo(226, 54); x.lineTo(246, 54); x.stroke();
        return c;
    }
    /** Ranura de la secuencia (actividad 4): marco grande de madera con luz por dentro. */
    function pRanura() {
        var c = lienzo(230, 230), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.22)"; redondo(x, 12, 16, 210, 210, 36); x.fill();
        x.fillStyle = lin(x, 0, 0, 230, 230, [[0, "#ffe8cc"], [0.5, "#f0b563"], [1, "#a0632e"]]); redondo(x, 6, 6, 210, 210, 36); x.fill();
        x.fillStyle = rad(x, 111, 111, 10, 110, [[0, "rgba(255,255,255,0.95)"], [1, "rgba(255,244,214,0.9)"]]); redondo(x, 24, 24, 174, 174, 26); x.fill();
        x.strokeStyle = "rgba(160,99,46,0.55)"; x.lineWidth = 4; x.setLineDash([12, 9]); redondo(x, 34, 34, 154, 154, 20); x.stroke(); x.setLineDash([]);
        return c;
    }
    /** Repisa de madera donde esperan los objetos de la actividad 4. */
    function pRepisa() {
        var c = lienzo(900, 90), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.2)"; redondo(x, 14, 40, 880, 40, 14); x.fill();
        x.fillStyle = lin(x, 0, 20, 0, 70, [[0, "#f0c38a"], [0.4, "#c98a4b"], [1, "#6b3e1c"]]); redondo(x, 6, 24, 880, 44, 14); x.fill();
        x.strokeStyle = "rgba(90,50,20,0.35)"; x.lineWidth = 2; for (var k = 0; k < 6; k++) { x.beginPath(); x.moveTo(20, 34 + k * 6); x.bezierCurveTo(300, 30 + k * 7, 600, 40 + k * 5, 870, 34 + k * 6); x.stroke(); }
        [[80], [820]].forEach(function (p) { x.fillStyle = "#6b3e1c"; poli(x, [p[0] - 18, 66, p[0] + 18, 66, p[0] + 6, 90, p[0] - 6, 90]); x.fill(); });
        return c;
    }
    function pTapaCesta() {
        var c = lienzo(240, 70), x = c.getContext("2d");
        x.fillStyle = lin(x, 0, 6, 0, 60, [[0, "#f0c38a"], [1, "#9c5f2a"]]); x.beginPath(); x.moveTo(14, 54); x.quadraticCurveTo(120, -6, 226, 54); x.closePath(); x.fill(); contorno(x, "#6b3e1c", 3);
        x.save(); x.clip(); x.strokeStyle = "rgba(110,60,20,0.5)"; x.lineWidth = 2; for (var k = 0; k < 12; k++) { x.beginPath(); x.ellipse(24 + k * 18, 40, 9, 6, 0, 0, Math.PI); x.stroke(); } x.restore();
        x.fillStyle = "#ffd43b"; estrella(x, 120, 30, 13, 5, 0.47); x.fill(); contorno(x, "#e67700", 2);
        return c;
    }
    /** Mano de la demo (señala con el índice; la punta está en 0.3, 0.06 del lienzo). */
    function pMano() {
        var c = lienzo(140, 170), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.2)"; redondo(x, 40, 64, 90, 100, 34); x.fill();
        function piel() { return lin(x, 20, 0, 130, 0, [[0, "#ffe3c4"], [1, "#f1b27e"]]); }
        x.fillStyle = piel(); redondo(x, 30, 6, 28, 92, 14); x.fill(); contorno(x, "#b0703f", 3);
        x.fillStyle = piel(); redondo(x, 30, 62, 92, 96, 32); x.fill(); contorno(x, "#b0703f", 3.5);
        x.strokeStyle = "rgba(176,112,63,0.6)"; x.lineWidth = 3; [[62, 78], [84, 80], [106, 84]].forEach(function (p) { x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(p[0], p[1] + 26); x.stroke(); });
        x.fillStyle = piel(); elipse(x, 26, 112, 16, 28, -0.5); x.fill(); contorno(x, "#b0703f", 3);
        x.fillStyle = "#fff"; elipse(x, 44, 18, 8, 5); x.fill();
        x.fillStyle = "#4dabf7"; redondo(x, 34, 150, 84, 18, 8); x.fill();
        return c;
    }
    function pAlbum() {
        var c = lienzo(520, 300), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.25)"; redondo(x, 20, 30, 490, 260, 20); x.fill();
        x.fillStyle = lin(x, 0, 0, 0, 280, [[0, "#e64980"], [1, "#a61e4d"]]); redondo(x, 10, 18, 500, 262, 20); x.fill();
        [[24, 30, 236], [264, 30, 236]].forEach(function (p) { x.fillStyle = lin(x, p[0], 0, p[0] + p[2], 0, [[0, "#fff9db"], [1, "#fff3bf"]]); redondo(x, p[0], p[1], p[2], 234, 12); x.fill(); });
        x.fillStyle = "rgba(0,0,0,0.12)"; x.fillRect(254, 30, 14, 234);
        x.strokeStyle = "#fab005"; x.lineWidth = 3; x.setLineDash([6, 6]); [[70, 147], [190, 147], [330, 147], [450, 147]].forEach(function (p) { circulo(x, p[0], p[1], 50); x.stroke(); }); x.setLineDash([]);
        return c;
    }

    // ================================================================== guirnalda del progreso y medalla

    var GUIRNALDA = { x: 360, y: 2, w: 880, h: 176 };
    var RANURA_X = [150, 343, 537, 730];
    function cuerdaY(px) { var u = (px - 440) / 410; return 34 + 34 * (1 - u * u); }
    var RANURAS = RANURA_X.map(function (rx) { return { x: GUIRNALDA.x + rx, y: GUIRNALDA.y + cuerdaY(rx) + 58 }; });

    function pGuirnalda() {
        var c = lienzo(GUIRNALDA.w, GUIRNALDA.h), x = c.getContext("2d");
        sembrar(151);
        // postes de madera con hojas y flores
        [[24, 1], [856, -1]].forEach(function (p) {
            x.fillStyle = lin(x, p[0] - 10, 0, p[0] + 10, 0, [[0, "#6b3e1c"], [0.5, "#b07a45"], [1, "#6b3e1c"]]); redondo(x, p[0] - 10, 14, 20, 90, 6); x.fill();
            x.fillStyle = "#4a2c14"; circulo(x, p[0], 30, 4); x.fill();
            for (var i = 0; i < 6; i++) { x.fillStyle = i % 2 ? "#40c057" : "#69db7c"; elipse(x, p[0] + entre(-22, 22), 20 + entre(-10, 14), 14, 7, entre(0, 3)); x.fill(); }
            [["#ff8fab", -10], ["#ffd43b", 12]].forEach(function (f) { for (var k = 0; k < 5; k++) { x.fillStyle = f[0]; circulo(x, p[0] + f[1] + Math.cos(k * 1.256) * 5, 12 + Math.sin(k * 1.256) * 5, 4.2); x.fill(); } x.fillStyle = "#fff"; circulo(x, p[0] + f[1], 12, 2.6); x.fill(); });
        });
        // cuerda trenzada
        x.lineCap = "round";
        x.strokeStyle = "#8b5a2b"; x.lineWidth = 7; x.beginPath(); for (var t = 24; t <= 856; t += 4) { var y = cuerdaY(t); if (t === 24) x.moveTo(t, y); else x.lineTo(t, y); } x.stroke();
        x.strokeStyle = "#e0b07a"; x.lineWidth = 2; for (var s = 28; s < 852; s += 12) { var yy = cuerdaY(s); x.beginPath(); x.moveTo(s - 3, yy - 3); x.lineTo(s + 3, yy + 3); x.stroke(); }
        // banderitas entre los espacios
        var cols = ["#ff6b6b", "#fcc419", "#51cf66", "#339af0", "#cc5de8", "#ff922b"];
        var k = 0;
        for (var f = 52; f < 840; f += 38) {
            if (RANURA_X.some(function (rx) { return Math.abs(rx - f) < 58; })) continue;
            var fy = cuerdaY(f), col = cols[k++ % cols.length];
            x.fillStyle = "rgba(0,0,0,0.15)"; poli(x, [f - 14, fy + 2, f + 16, fy + 3, f + 2, fy + 36]); x.fill();
            x.fillStyle = lin(x, f - 14, fy, f + 14, fy + 30, [[0, col], [1, "rgba(0,0,0,0.12)"]]); poli(x, [f - 15, fy, f + 15, fy + 1, f, fy + 32]); x.fill();
            x.fillStyle = col; poli(x, [f - 15, fy, f + 15, fy + 1, f, fy + 30]); x.globalAlpha = 0.85; x.fill(); x.globalAlpha = 1;
            x.fillStyle = "rgba(255,255,255,0.6)"; circulo(x, f, fy + 10, 3); x.fill();
        }
        // los cuatro espacios: aros de madera con una estrella apagada (vacíos)
        RANURA_X.forEach(function (rx, i) {
            var ry = cuerdaY(rx) + 58;
            x.strokeStyle = "#8b5a2b"; x.lineWidth = 4; x.beginPath(); x.moveTo(rx, cuerdaY(rx)); x.lineTo(rx, ry - 46); x.stroke();
            x.fillStyle = "rgba(0,0,0,0.22)"; circulo(x, rx + 3, ry + 5, 48); x.fill();
            x.fillStyle = lin(x, rx - 48, ry - 48, rx + 48, ry + 48, [[0, "#e8b77c"], [0.5, "#b07a45"], [1, "#6b3e1c"]]); circulo(x, rx, ry, 48); x.fill();
            x.strokeStyle = "rgba(60,30,10,0.35)"; x.lineWidth = 1.5; for (var v = 0; v < 3; v++) { x.beginPath(); x.arc(rx, ry, 40 - v * 3, 0, Math.PI * 2); x.stroke(); }
            x.fillStyle = rad(x, rx, ry + 6, 4, 36, [[0, "#6b4a2a"], [1, "#3f2810"]]); circulo(x, rx, ry, 34); x.fill();
            x.fillStyle = "rgba(255,236,180,0.16)"; estrella(x, rx, ry + 2, 22, 5, 0.47); x.fill();
            x.strokeStyle = "rgba(255,236,180,0.35)"; x.lineWidth = 2; x.setLineDash([4, 4]); x.stroke(); x.setLineDash([]);
            // ramita
            x.fillStyle = "#40c057"; elipse(x, rx - 34, ry - 34, 12, 6, -0.7); x.fill(); x.fillStyle = "#69db7c"; elipse(x, rx - 22, ry - 44, 10, 5, -0.2); x.fill();
            x.fillStyle = "#ffd43b"; circulo(x, rx + 38, ry - 30, 5); x.fill();
            void i;
        });
        return c;
    }
    /** Medalla de una actividad: disco dorado con el ícono de la actividad (mochila, lupa, flor o cesta). */
    function pMedalla(icono) {
        var c = lienzo(130, 170), x = c.getContext("2d"), cx = 65, cy = 104;
        // cintas
        x.fillStyle = lin(x, 30, 0, 60, 70, [[0, "#4dabf7"], [1, "#1864ab"]]); poli(x, [30, 0, 56, 0, 74, 70, 52, 80]); x.fill();
        x.fillStyle = lin(x, 70, 0, 100, 70, [[0, "#ff8787"], [1, "#c92a2a"]]); poli(x, [74, 0, 100, 0, 78, 80, 56, 70]); x.fill();
        x.fillStyle = "rgba(255,255,255,0.35)"; poli(x, [36, 0, 42, 0, 58, 66, 54, 70]); x.fill();
        // disco dorado
        x.fillStyle = "rgba(0,0,0,0.25)"; circulo(x, cx + 3, cy + 4, 50); x.fill();
        x.fillStyle = rad(x, cx - 16, cy - 18, 4, 60, [[0, "#fff3bf"], [0.45, "#fcc419"], [1, "#e67700"]]); circulo(x, cx, cy, 50); x.fill();
        x.strokeStyle = "#b35c00"; x.lineWidth = 3; x.stroke();
        x.strokeStyle = "rgba(255,255,255,0.6)"; x.lineWidth = 2; circulo(x, cx, cy, 41); x.stroke();
        iconoMedalla(x, icono, cx, cy);
        brillo(x, cx - 20, cy - 22, 14, 6, -0.6, 0.75);
        return c;
    }

    // ================================================================== catálogo

    function iconoMedalla(x, icono, cx, cy) {
        x.save(); x.translate(cx, cy);
        x.strokeStyle = "#b35c00"; x.lineWidth = 2.5; x.lineJoin = "round"; x.lineCap = "round";
        var oro = lin(x, 0, -28, 0, 28, [[0, "#fff9db"], [1, "#f59f00"]]);
        if (icono === "mochila") {
            x.fillStyle = oro; redondo(x, -22, -18, 44, 44, 12); x.fill(); x.stroke();
            x.beginPath(); x.arc(0, -18, 12, Math.PI, 0); x.stroke();
            x.fillStyle = "#e67700"; redondo(x, -14, 4, 28, 12, 4); x.fill();
        } else if (icono === "lupa") {
            x.lineWidth = 7; x.strokeStyle = "#b35c00"; x.beginPath(); x.moveTo(10, 10); x.lineTo(24, 26); x.stroke();
            x.fillStyle = "rgba(255,255,255,0.7)"; circulo(x, -4, -4, 18); x.fill(); x.lineWidth = 6; x.strokeStyle = oro; x.stroke();
            x.fillStyle = "#fff"; estrella(x, -4, -4, 8, 5, 0.47); x.fill();
        } else if (icono === "flor") {
            for (var i = 0; i < 6; i++) { var a = i * Math.PI / 3; x.fillStyle = oro; elipse(x, Math.cos(a) * 15, Math.sin(a) * 15, 12, 8, a); x.fill(); x.stroke(); }
            x.fillStyle = "#e67700"; circulo(x, 0, 0, 9); x.fill();
        } else if (icono === "cesta") {
            x.beginPath(); x.arc(0, -4, 16, Math.PI, 0); x.lineWidth = 4; x.stroke(); x.lineWidth = 2.5;
            x.fillStyle = oro; x.beginPath(); x.moveTo(-24, -4); x.lineTo(24, -4); x.lineTo(18, 22); x.lineTo(-18, 22); x.closePath(); x.fill(); x.stroke();
            x.fillStyle = "#fff"; estrella(x, 0, 8, 9, 5, 0.47); x.fill();
        } else {
            x.fillStyle = oro; estrella(x, 0, 2, 28, 5, 0.47); x.fill(); x.stroke();
        }
        x.restore();
    }

    var PINTORES = {
        punto: pPunto, resplandor: pResplandor, chispa: pChispa, aro: pAro, halo: pHalo, blanco: pBlanco, mota: pMota,
        confeti: pConfeti, petalo: pPetalo, estrella: pEstrella, sombra: pSombra,
        cielo: pCielo, sol: pSol, rayos: pRayos, nube: pNube, colinas_lejos: pColinasLejos, colinas_cerca: pColinasCerca,
        cesped: pCesped, piedra: pPiedra, tronco: pTronco, copa: function () { return pCopa(0); }, copa2: function () { return pCopa(1); },
        arbusto: pArbusto, flor_roja: function () { return pFlor("#ff6b6b", "#fab005"); }, flor_amarilla: function () { return pFlor("#ffd43b", "#e67700"); },
        flor_morada: function () { return pFlor("#b197fc", "#fab005"); }, flor_blanca: function () { return pFlor("#f8f9fa", "#fab005"); },
        mariposa_a: function () { return pMariposa("#f76707", "#ffd43b"); }, mariposa_b: function () { return pMariposa("#5f3dc4", "#91a7ff"); },
        pajaro: pPajaro, hoja: pHoja, primer_plano: pPrimerPlano,
        mantel: pMantel, mantel_luz: pMantelLuz, mantel_sombra: pMantelSombra, cesta: pCesta,
        mochila_cuerpo: pMochilaCuerpo, mochila_interior: pMochilaInterior, mochila_tapa: function () { return pMochilaTapa(false); },
        mochila_forro: function () { return pMochilaTapa(true); }, correa: pCorrea, cierre: pCierre,
        obj_manzana: pManzana, obj_pelota: pPelota, obj_carro: pCarro, obj_oso: pOso, globo: pGlobo,
        guirnalda: pGuirnalda, medalla: pMedalla,
        medalla_mochila: function () { return pMedalla("mochila"); }, medalla_lupa: function () { return pMedalla("lupa"); },
        medalla_flor: function () { return pMedalla("flor"); }, medalla_cesta: function () { return pMedalla("cesta"); },
        obj_platano: pPlatano, obj_muneca: pMuneca, obj_pato: pPato, obj_galleta: pGalleta, obj_flor: pFlorObj, obj_taza: pTaza,
        obj_bloque: pBloque, obj_cometa: pCometa, obj_tambor: pTambor, obj_gorra: pGorra, obj_cuchara: pCuchara, obj_zapato: pZapato,
        mesa: pMesa, plato: pPlato, servilleta: pServilleta, lupa: pLupa, tarjeta: pTarjeta, manta: pManta, circulo: pCirculo,
        burbuja: pBurbuja, mapa: pMapa, ranura: pRanura, repisa: pRepisa, tapa_cesta: pTapaCesta, mano: pMano, album: pAlbum
    };

    global.GraficosPicnic = {
        claves: function () { return Object.keys(PINTORES); },
        lienzo: function (k) { if (!cache[k] && PINTORES[k]) cache[k] = PINTORES[k](); return cache[k]; },
        MANTEL: MANTEL,
        BOCA: BOCA,
        GUIRNALDA: GUIRNALDA,
        RANURAS: RANURAS,
        HORIZONTE: HORIZONTE
    };
})(typeof window !== "undefined" ? window : globalThis);
