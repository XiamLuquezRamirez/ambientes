/**
 * GraficosParque — todo lo que se pinta de «¿Quién se Escondió?» (canvas 2D, horneado una sola vez).
 * La escena (escena.js) convierte estos lienzos en texturas de Phaser y solo los mueve: nunca redibuja por cuadro.
 *
 * Mundo de 1600 × 900. Capas del parque (cielo, colinas lejanas y cercanas, césped con sendero, árboles con copa aparte
 * para que se mezan, arbustos, flores sueltas, primer plano), los juguetes con volumen (pato, dinosaurio, tambor, pelota,
 * carro, oso, conejo, guitarra, tren, avión, tortuga, muñeca, manzana, flor) y los de práctica de la demo (cometa, gorra,
 * cuchara, zapato), y las piezas de cada rincón: hoja gigante (4 colores × 3 formas), manta de rombos, arbusto mágico y
 * arbustitos, casitas con techo propio y puerta aparte, plaza con fuente, cortina, tarimas y flores de espera. Arriba, la
 * guirnalda con los cuatro espacios de insignia y sus medallas (hoja, flor, casita, nota).
 *
 *   G.claves()        nombres de las texturas.
 *   G.lienzo(k)       lienzo de la textura k (se pinta la primera vez que se pide).
 *   G.RANURAS         centros (en el mundo) de los cuatro espacios de la guirnalda.
 *   G.GUIRNALDA       dónde va la guirnalda (esquina superior izquierda en el mundo).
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

    // ================================================================== el parque mágico (estilo propio)

    /*
     * Paleta del Parque de los Objetos Mágicos: atardecer lila y durazno, prados menta, árboles redondos rosados y turquesa,
     * lucecitas doradas. Cada rincón tiene su fondo completo (cielo, lejanía y suelo) en un lienzo de 1600 × 900; encima la
     * escena pone lo que se mueve (astro, nubes, árboles que se mecen, flores, mariposas, luciérnagas y primer plano).
     */
    var HORIZONTE = 480;
    var PAL = { lila: "#b197fc", lilaClaro: "#e5dbff", durazno: "#ffd8cc", oro: "#ffe066", menta: "#96f2d7", turq: "#38d9a9", turqOsc: "#0b7b6b", rosa: "#f783ac", rosaClaro: "#ffdeeb", violeta: "#7048e8", noche: "#2b2163" };

    function cieloDe(x, paradas, alto) { x.fillStyle = lin(x, 0, 0, 0, alto || 560, paradas); x.fillRect(0, 0, 1600, 900); }
    function estrellasCielo(x, n, hasta) { for (var i = 0; i < n; i++) { var sx = entre(0, 1600), sy = entre(0, hasta), r = entre(0.8, 2.4); x.fillStyle = "rgba(255,250,230," + entre(0.4, 0.95).toFixed(2) + ")"; if (r > 2) { estrella(x, sx, sy, r * 2.2, 4, 0.3); x.fill(); } else { circulo(x, sx, sy, r); x.fill(); } } }
    /** Banda ondulada que rellena hasta abajo. */
    function colina(x, w, h, base, amp, frec, fase, relleno) {
        x.beginPath(); x.moveTo(0, h);
        for (var i = 0; i <= w; i += 10) x.lineTo(i, base - amp * (0.6 * Math.sin(i * frec + fase) + 0.4 * Math.sin(i * frec * 2.3 + fase * 1.7)));
        x.lineTo(w, h); x.closePath(); x.fillStyle = relleno; x.fill();
    }
    /** Arbolito lejano en forma de piruleta (copa redonda sobre tronco fino). */
    function piruleta(x, px, py, r, col, osc) {
        x.strokeStyle = osc; x.lineWidth = Math.max(2, r * 0.16); x.lineCap = "round"; x.beginPath(); x.moveTo(px, py); x.lineTo(px, py + r * 1.5); x.stroke();
        x.fillStyle = rad(x, px - r * 0.35, py - r * 0.4, 1, r * 1.2, [[0, "rgba(255,255,255,0.55)"], [0.35, col], [1, osc]]); circulo(x, px, py, r); x.fill();
    }
    /** Prado con florecitas y matitas desde `top` hasta abajo. */
    function prado(x, top, cols, flores, semilla) {
        sembrar(semilla);
        x.fillStyle = lin(x, 0, top, 0, 900, [[0, cols[0]], [0.45, cols[1]], [1, cols[2]]]); x.fillRect(0, top, 1600, 900 - top);
        for (var b = 0; b < 7; b++) { x.fillStyle = "rgba(255,255,255,0.07)"; elipse(x, entre(0, 1600), entre(top + 40, 880), entre(160, 360), entre(26, 60)); x.fill(); }
        for (var t = 0; t < 560; t++) {
            var gx = entre(0, 1600), gy = entre(top + 6, 900), k = 0.4 + (gy - top) / (900 - top);
            x.strokeStyle = t % 3 ? "rgba(10,80,70,0.32)" : "rgba(220,255,240,0.5)"; x.lineWidth = 1.6 * k; x.lineCap = "round";
            x.beginPath(); x.moveTo(gx, gy); x.quadraticCurveTo(gx + 3 * k, gy - 6 * k, gx + entre(-4, 6) * k, gy - 12 * k); x.stroke();
        }
        for (var f = 0; f < 220; f++) { var fy = entre(top + 4, 900), s = 0.5 + (fy - top) / (900 - top); x.fillStyle = flores[f % flores.length]; circulo(x, entre(0, 1600), fy, entre(1.4, 3) * s); x.fill(); }
    }
    function velo(x, y0, y1, col) { x.fillStyle = lin(x, 0, y0, 0, y1, [[0, "rgba(255,255,255,0)"], [1, col]]); x.fillRect(0, y0, 1600, y1 - y0); }

    /** 1) El claro del gran árbol: atardecer lila, bosquecillo de piruletas y un claro de musgo con hojas caídas. */
    function pFondoHoja() {
        var c = lienzo(1600, 900), x = c.getContext("2d");
        sembrar(301);
        cieloDe(x, [[0, "#9775fa"], [0.4, "#d0bfff"], [0.75, "#ffd8cc"], [1, "#fff3bf"]], 520);
        x.fillStyle = rad(x, 1240, 210, 0, 700, [[0, "rgba(255,240,200,0.7)"], [0.4, "rgba(255,220,210,0.22)"], [1, "rgba(255,220,210,0)"]]); x.fillRect(0, 0, 1600, 900);
        estrellasCielo(x, 26, 220);
        colina(x, 1600, 900, 380, 70, 0.0032, 0.8, lin(x, 0, 290, 0, 480, [[0, "#cdbdf7"], [1, "#b8a6f0"]]));
        colina(x, 1600, 900, 430, 46, 0.005, 2.2, lin(x, 0, 360, 0, 500, [[0, "#a5d8ff"], [1, "#91c9f0"]]));
        for (var i = 0; i < 30; i++) { var px = entre(0, 1600); piruleta(x, px, 410 + entre(0, 50), entre(16, 30), i % 2 ? "#faa2c1" : "#63e6be", i % 2 ? "#c2255c" : "#0ca678"); }
        prado(x, HORIZONTE, ["#b2f2e0", "#63d6b4", "#2f9e83"], ["#fff", "#ffe066", "#fcc2d7", "#d0bfff"], 311);
        // claro de musgo alrededor del gran árbol
        x.fillStyle = rad(x, 800, 640, 20, 420, [[0, "rgba(230,255,200,0.75)"], [0.6, "rgba(190,240,190,0.35)"], [1, "rgba(190,240,190,0)"]]); elipse(x, 800, 650, 520, 180); x.fill();
        // anillo de piedritas lilas
        for (var k = 0; k < 26; k++) { var a = Math.PI * 0.05 + k * Math.PI * 0.9 / 25 + Math.PI, r = 1; var sx = 800 + Math.cos(a) * 480 * r, sy = 690 - Math.sin(a + Math.PI) * 150; x.fillStyle = "rgba(60,40,100,0.25)"; elipse(x, sx + 3, sy + 4, 18, 8); x.fill(); x.fillStyle = lin(x, 0, sy - 8, 0, sy + 8, [[0, "#e5dbff"], [1, "#9775fa"]]); elipse(x, sx, sy, 17, 8); x.fill(); }
        // hojas caídas
        var hc = ["#ff922b", "#f783ac", "#ffd43b", "#e64980"];
        for (var h = 0; h < 70; h++) { var hx = entre(80, 1520), hy = entre(560, 890); x.save(); x.translate(hx, hy); x.rotate(entre(0, 6)); x.fillStyle = hc[h % 4]; x.globalAlpha = 0.85; x.beginPath(); x.moveTo(-9, 0); x.quadraticCurveTo(0, -8, 9, 0); x.quadraticCurveTo(0, 8, -9, 0); x.fill(); x.restore(); }
        x.globalAlpha = 1;
        // caminito de baldosas redondas desde abajo a la izquierda
        for (var p = 0; p < 9; p++) { var u = p / 8, bx = 200 + 360 * u + Math.sin(u * 3) * 40, by = 890 - 200 * u, s = 1 - u * 0.5; x.fillStyle = "rgba(40,30,80,0.25)"; elipse(x, bx + 3, by + 5, 34 * s, 13 * s); x.fill(); x.fillStyle = lin(x, 0, by - 12, 0, by + 12, [[0, "#fff4e6"], [1, "#e0c3a6"]]); elipse(x, bx, by, 32 * s, 12 * s); x.fill(); }
        velo(x, HORIZONTE - 30, HORIZONTE + 30, "rgba(255,240,250,0.35)");
        return c;
    }
    /** 2) El jardín de los arbustos: mañana menta, muro de seto con arcos y topiarios, gravilla clara en el centro. */
    function pFondoArbusto() {
        var c = lienzo(1600, 900), x = c.getContext("2d");
        sembrar(302);
        cieloDe(x, [[0, "#66d9e8"], [0.5, "#c3fae8"], [1, "#fff9db"]], 480);
        x.fillStyle = rad(x, 1240, 200, 0, 600, [[0, "rgba(255,250,210,0.8)"], [1, "rgba(255,250,210,0)"]]); x.fillRect(0, 0, 1600, 900);
        colina(x, 1600, 900, 360, 50, 0.004, 1.5, lin(x, 0, 300, 0, 440, [[0, "#b2f2bb"], [1, "#8ce99a"]]));
        // muro de seto con arcos (topiario)
        var setoY = 300, setoAlto = 190;
        x.fillStyle = lin(x, 0, setoY, 0, setoY + setoAlto, [[0, "#20c997"], [1, "#087f5b"]]);
        redondo(x, -20, setoY, 1640, setoAlto, 40); x.fill();
        x.globalCompositeOperation = "destination-out";
        [220, 560, 1040, 1380].forEach(function (ax) { x.beginPath(); x.moveTo(ax - 60, setoY + setoAlto + 2); x.lineTo(ax - 60, setoY + 90); x.arc(ax, setoY + 90, 60, Math.PI, 0); x.lineTo(ax + 60, setoY + setoAlto + 2); x.closePath(); x.fill(); });
        x.globalCompositeOperation = "source-over";
        [220, 560, 1040, 1380].forEach(function (ax) { x.fillStyle = lin(x, 0, setoY + 40, 0, setoY + setoAlto, [[0, "rgba(255,249,219,0.9)"], [1, "rgba(195,250,232,0.9)"]]); x.beginPath(); x.moveTo(ax - 58, setoY + setoAlto); x.lineTo(ax - 58, setoY + 92); x.arc(ax, setoY + 92, 58, Math.PI, 0); x.lineTo(ax + 58, setoY + setoAlto); x.closePath(); x.fill(); });
        for (var i = 0; i < 260; i++) { x.fillStyle = i % 2 ? "rgba(200,255,230,0.3)" : "rgba(0,60,40,0.22)"; elipse(x, entre(0, 1600), entre(setoY + 6, setoY + setoAlto - 6), entre(5, 10), entre(3, 6), entre(0, 3)); x.fill(); }
        // topiarios sobre el muro: bolas y conos en espiral
        [[90, "bola"], [390, "cono"], [800, "bola"], [1210, "cono"], [1510, "bola"]].forEach(function (t) {
            var tx = t[0];
            if (t[1] === "bola") { x.fillStyle = rad(x, tx - 14, setoY - 46, 2, 54, [[0, "#96f2d7"], [0.6, "#20c997"], [1, "#087f5b"]]); circulo(x, tx, setoY - 30, 44); x.fill(); x.fillStyle = "#f783ac"; [[-14, -50], [18, -36], [-4, -14]].forEach(function (q) { circulo(x, tx + q[0], setoY + q[1], 5); x.fill(); }); }
            else { for (var s = 0; s < 3; s++) { var ry = setoY - 20 - s * 34, rr = 40 - s * 11; x.fillStyle = rad(x, tx - rr * 0.3, ry - rr * 0.4, 2, rr * 1.2, [[0, "#96f2d7"], [0.6, "#20c997"], [1, "#087f5b"]]); circulo(x, tx, ry, rr); x.fill(); } x.fillStyle = "#ffd43b"; estrella(x, tx, setoY - 128, 12, 5, 0.45); x.fill(); }
        });
        prado(x, HORIZONTE, ["#c3fae8", "#63e6be", "#12b886"], ["#fff", "#ffe066", "#ffc9de"], 312);
        // gravilla clara: un óvalo grande donde va la manta
        x.fillStyle = "rgba(60,90,70,0.2)"; elipse(x, 806, 640, 640, 190); x.fill();
        x.fillStyle = lin(x, 0, 460, 0, 830, [[0, "#fff4e6"], [1, "#ead2b3"]]); elipse(x, 800, 632, 630, 182); x.fill();
        for (var g = 0; g < 420; g++) { var a = entre(0, Math.PI * 2), r = Math.sqrt(azar()) * 0.96; x.fillStyle = g % 3 ? "rgba(170,140,110,0.35)" : "rgba(255,255,255,0.6)"; circulo(x, 800 + Math.cos(a) * 630 * r, 632 + Math.sin(a) * 182 * r, entre(1.2, 3)); x.fill(); }
        x.strokeStyle = "#e9ecef"; x.lineWidth = 10; elipse(x, 800, 632, 630, 182); x.stroke();
        // canteros de flores a los lados
        [[90, 820], [1510, 820]].forEach(function (b) { for (var k = 0; k < 18; k++) { x.fillStyle = ["#f783ac", "#ffd43b", "#b197fc"][k % 3]; circulo(x, b[0] + entre(-80, 80), b[1] + entre(-40, 50), entre(5, 9)); x.fill(); } });
        return c;
    }
    /** 3) La villa del arcoíris: cielo rosado con arcoíris, colinas con casitas lejanas y prado amarillo menta. */
    function pFondoCasitas() {
        var c = lienzo(1600, 900), x = c.getContext("2d");
        sembrar(303);
        cieloDe(x, [[0, "#91a7ff"], [0.45, "#d0ebff"], [0.8, "#ffdeeb"], [1, "#fff3bf"]], 500);
        // arcoíris
        var arco = ["#ff8787", "#ffc078", "#ffe066", "#8ce99a", "#74c0fc", "#b197fc"];
        x.lineWidth = 22; arco.forEach(function (col, i) { x.strokeStyle = col; x.globalAlpha = 0.55; x.beginPath(); x.arc(800, 560, 620 - i * 22, Math.PI * 1.05, Math.PI * 1.95); x.stroke(); });
        x.globalAlpha = 1;
        colina(x, 1600, 900, 380, 60, 0.0045, 0.4, lin(x, 0, 300, 0, 460, [[0, "#d3f9d8"], [1, "#b2f2bb"]]));
        // casitas lejanas en las colinas
        for (var i = 0; i < 14; i++) {
            var hx = 60 + i * 115 + entre(-20, 20), hy = 360 + entre(-10, 30), col = ["#ffa8a8", "#a5d8ff", "#ffe066", "#d0bfff"][i % 4];
            x.fillStyle = "#fff"; x.fillRect(hx - 12, hy - 14, 24, 18); x.fillStyle = col; poli(x, [hx - 16, hy - 12, hx, hy - 28, hx + 16, hy - 12]); x.fill();
            x.fillStyle = "#ffd43b"; x.fillRect(hx - 4, hy - 8, 6, 6);
        }
        colina(x, 1600, 900, 450, 40, 0.006, 2.4, lin(x, 0, 380, 0, 520, [[0, "#b2f2bb"], [1, "#8ce99a"]]));
        for (var t = 0; t < 22; t++) piruleta(x, entre(0, 1600), 440 + entre(0, 30), entre(14, 22), t % 2 ? "#ffc9c9" : "#96f2d7", t % 2 ? "#e03131" : "#0ca678");
        prado(x, HORIZONTE, ["#e9fac8", "#a9e34b", "#5c940d"], ["#fff", "#ff8787", "#74c0fc", "#ffd43b", "#d0bfff"], 313);
        x.fillStyle = "rgba(255,255,255,0.18)"; elipse(x, 800, 760, 560, 120); x.fill();
        // farolitos de la villa
        [[250, 780], [1350, 780]].forEach(function (f) {
            x.fillStyle = "#495057"; x.fillRect(f[0] - 4, f[1] - 120, 8, 120);
            x.fillStyle = rad(x, f[0], f[1] - 134, 2, 40, [[0, "rgba(255,243,191,0.95)"], [1, "rgba(255,243,191,0)"]]); circulo(x, f[0], f[1] - 134, 40); x.fill();
            x.fillStyle = "#ffe066"; redondo(x, f[0] - 12, f[1] - 150, 24, 30, 6); x.fill(); x.strokeStyle = "#495057"; x.lineWidth = 3; x.stroke();
        });
        return c;
    }
    /** 4) El teatro del bosque: anochecer violeta con luna y estrellas, bosque oscuro con guirnaldas de luces y piso de tablas. */
    function pFondoDanza() {
        var c = lienzo(1600, 900), x = c.getContext("2d");
        sembrar(304);
        cieloDe(x, [[0, "#2b2163"], [0.4, "#5f3dc4"], [0.75, "#da77f2"], [1, "#ffc078"]], 520);
        estrellasCielo(x, 120, 360);
        // luna
        x.fillStyle = rad(x, 1280, 150, 0, 140, [[0, "rgba(255,249,219,0.6)"], [1, "rgba(255,249,219,0)"]]); circulo(x, 1280, 150, 140); x.fill();
        x.fillStyle = rad(x, 1266, 138, 4, 54, [[0, "#fffdf2"], [1, "#ffe8a3"]]); circulo(x, 1280, 150, 50); x.fill();
        x.fillStyle = "rgba(230,200,140,0.4)"; circulo(x, 1296, 140, 9); x.fill(); circulo(x, 1268, 168, 6); x.fill();
        colina(x, 1600, 900, 400, 60, 0.004, 1.2, lin(x, 0, 320, 0, 480, [[0, "#5f3dc4"], [1, "#4527a0"]]));
        // bosque oscuro
        for (var i = 0; i < 26; i++) piruleta(x, -30 + i * 66 + entre(-10, 10), 410 + entre(-20, 30), entre(30, 48), "#7048e8", "#2b2163");
        // guirnaldas de luces entre los árboles
        for (var g = 0; g < 4; g++) {
            var x0 = 60 + g * 380, x1 = x0 + 360;
            for (var b = 0; b <= 14; b++) { var u = b / 14, lx = x0 + (x1 - x0) * u, ly = 330 + Math.sin(u * Math.PI) * 60; x.fillStyle = rad(x, lx, ly, 0, 14, [[0, "rgba(255,243,191,0.95)"], [1, "rgba(255,243,191,0)"]]); circulo(x, lx, ly, 14); x.fill(); x.fillStyle = ["#ffe066", "#ff8fab", "#74c0fc", "#8ce99a"][b % 4]; circulo(x, lx, ly, 4); x.fill(); }
        }
        prado(x, HORIZONTE, ["#3bc9db", "#1098ad", "#0b5d6b"], ["#e5dbff", "#ffe066", "#ffc9de"], 314);
        // piso del escenario: tablas en perspectiva
        x.save();
        poli(x, [420, 520, 1180, 520, 1560, 900, 40, 900]); x.clip();
        x.fillStyle = lin(x, 0, 520, 0, 900, [[0, "#c98a4b"], [1, "#8b5a2b"]]); x.fillRect(0, 520, 1600, 380);
        x.strokeStyle = "rgba(60,30,10,0.35)"; x.lineWidth = 3;
        for (var k = -8; k <= 8; k++) { x.beginPath(); x.moveTo(800 + k * 48, 520); x.lineTo(800 + k * 100, 900); x.stroke(); }
        for (var r = 0; r < 6; r++) { var ry = 540 + r * r * 12; x.globalAlpha = 0.25; x.beginPath(); x.moveTo(0, ry); x.lineTo(1600, ry); x.stroke(); x.globalAlpha = 1; }
        x.fillStyle = rad(x, 800, 620, 10, 520, [[0, "rgba(255,240,200,0.45)"], [1, "rgba(255,240,200,0)"]]); x.fillRect(0, 520, 1600, 380);
        x.restore();
        x.strokeStyle = "#5c3a1e"; x.lineWidth = 8; poli(x, [420, 520, 1180, 520, 1560, 900, 40, 900]); x.stroke();
        return c;
    }

    /** Astro del día: esfera dorada sin cara, con anillo de cristal. */
    function pSol() {
        var c = lienzo(240, 240), x = c.getContext("2d");
        x.fillStyle = rad(x, 120, 120, 0, 120, [[0, "rgba(255,240,190,0.85)"], [0.55, "rgba(255,210,200,0.25)"], [1, "rgba(255,210,200,0)"]]); x.fillRect(0, 0, 240, 240);
        x.fillStyle = rad(x, 102, 100, 6, 70, [[0, "#fffdf2"], [0.5, "#ffe8a3"], [1, "#ffc078"]]); circulo(x, 120, 120, 60); x.fill();
        x.strokeStyle = "rgba(255,255,255,0.8)"; x.lineWidth = 4; x.beginPath(); x.ellipse(120, 120, 92, 24, -0.35, 0, Math.PI * 2); x.stroke();
        x.strokeStyle = "rgba(247,131,172,0.6)"; x.lineWidth = 2; x.beginPath(); x.ellipse(120, 120, 102, 30, -0.35, 0, Math.PI * 2); x.stroke();
        brillo(x, 100, 96, 20, 9, -0.5, 0.6);
        return c;
    }
    /** Destellos que giran alrededor del astro. */
    function pRayos() {
        var c = lienzo(420, 420), x = c.getContext("2d");
        x.translate(210, 210);
        for (var i = 0; i < 8; i++) {
            x.rotate(Math.PI / 4);
            x.fillStyle = "rgba(255,250,220,0.8)"; estrella(x, 150, 0, i % 2 ? 9 : 14, 4, 0.25); x.fill();
            x.fillStyle = "rgba(255,230,240,0.35)"; elipse(x, 110, 0, 30, 4); x.fill();
        }
        return c;
    }
    function pNube() {
        var c = lienzo(280, 130), x = c.getContext("2d");
        var b = [[70, 82, 42], [120, 60, 52], [176, 70, 44], [218, 88, 30], [44, 96, 26], [140, 96, 40]];
        x.fillStyle = "rgba(112,72,232,0.18)"; b.forEach(function (p) { circulo(x, p[0] + 4, p[1] + 10, p[2]); x.fill(); });
        b.forEach(function (p) { x.fillStyle = rad(x, p[0] - p[2] * 0.3, p[1] - p[2] * 0.5, 2, p[2] * 1.2, [[0, "#fffdf5"], [0.55, "#ffe3ec"], [1, "#d6c8f7"]]); circulo(x, p[0], p[1], p[2]); x.fill(); });
        x.strokeStyle = "rgba(255,224,102,0.55)"; x.lineWidth = 3; x.beginPath(); x.arc(120, 60, 50, Math.PI * 1.1, Math.PI * 1.6); x.stroke();
        return c;
    }
    function pPiedra() {
        var c = lienzo(110, 64), x = c.getContext("2d");
        x.fillStyle = "rgba(40,20,80,0.25)"; elipse(x, 58, 52, 48, 10); x.fill();
        x.fillStyle = rad(x, 40, 22, 4, 60, [[0, "#f3f0ff"], [0.6, "#b197fc"], [1, "#6741d9"]]);
        x.beginPath(); x.moveTo(12, 50); x.bezierCurveTo(6, 22, 34, 6, 60, 10); x.bezierCurveTo(90, 12, 104, 32, 100, 50); x.closePath(); x.fill();
        brillo(x, 40, 20, 14, 5, -0.3, 0.6);
        return c;
    }
    /** Tronco retorcido violeta con vetas en espiral. */
    function pTronco() {
        var c = lienzo(180, 440), x = c.getContext("2d");
        sembrar(5);
        x.fillStyle = lin(x, 40, 0, 140, 0, [[0, "#4a2c5e"], [0.35, "#7a4e8c"], [0.7, "#9c6fae"], [1, "#4a2c5e"]]);
        x.beginPath(); x.moveTo(64, 0); x.lineTo(116, 0); x.bezierCurveTo(100, 160, 132, 340, 172, 436); x.lineTo(8, 436); x.bezierCurveTo(50, 340, 80, 160, 64, 0); x.closePath(); x.fill();
        x.save(); x.clip();
        x.strokeStyle = "rgba(255,220,255,0.25)"; x.lineWidth = 6;
        for (var i = -4; i < 14; i++) { x.beginPath(); x.moveTo(0, i * 40); x.quadraticCurveTo(90, i * 40 + 30, 180, i * 40 - 10); x.stroke(); }
        x.restore();
        x.fillStyle = "#2b1838"; elipse(x, 94, 260, 13, 19); x.fill(); x.strokeStyle = "#ffd43b"; x.lineWidth = 3; x.stroke();
        x.fillStyle = "rgba(255,224,102,0.9)"; circulo(x, 90, 254, 2.5); x.fill(); circulo(x, 99, 254, 2.5); x.fill();
        return c;
    }
    /** Copa redonda de piruleta (0 = rosada, 1 = turquesa) con lucecitas doradas. */
    function pCopa(tono) {
        var c = lienzo(460, 380), x = c.getContext("2d");
        sembrar(tono ? 61 : 43);
        var cl = tono ? ["#0b7b6b", "#20c997", "#c3fae8"] : ["#a61e4d", "#f06595", "#ffdeeb"];
        var b = [[230, 240, 140], [120, 236, 96], [340, 236, 96], [170, 140, 104], [300, 140, 104], [230, 86, 96]];
        x.fillStyle = "rgba(40,10,60,0.3)"; b.forEach(function (p) { circulo(x, p[0] + 8, p[1] + 14, p[2]); x.fill(); });
        b.forEach(function (p) { x.fillStyle = rad(x, p[0] - p[2] * 0.35, p[1] - p[2] * 0.45, 4, p[2] * 1.15, [[0, cl[2]], [0.5, cl[1]], [1, cl[0]]]); circulo(x, p[0], p[1], p[2]); x.fill(); });
        // rizos de luz (dan forma de caramelo)
        x.strokeStyle = "rgba(255,255,255,0.35)"; x.lineWidth = 5; x.lineCap = "round";
        b.forEach(function (p) { x.beginPath(); x.arc(p[0], p[1], p[2] * 0.6, Math.PI * 1.1, Math.PI * 1.7); x.stroke(); });
        // lucecitas
        for (var i = 0; i < 18; i++) { var hx = entre(70, 390), hy = entre(50, 320); x.fillStyle = rad(x, hx, hy, 0, 12, [[0, "rgba(255,249,219,1)"], [0.4, "rgba(255,224,102,0.6)"], [1, "rgba(255,224,102,0)"]]); circulo(x, hx, hy, 12); x.fill(); }
        return c;
    }
    function pArbusto() {
        var c = lienzo(300, 170), x = c.getContext("2d");
        sembrar(71);
        var b = [[90, 110, 60], [160, 90, 72], [230, 112, 56], [130, 130, 50], [200, 135, 48]];
        x.fillStyle = "rgba(20,40,60,0.3)"; elipse(x, 155, 160, 130, 12); x.fill();
        b.forEach(function (p) { x.fillStyle = rad(x, p[0] - 20, p[1] - 30, 4, p[2] * 1.1, [[0, "#c3fae8"], [0.55, "#38d9a9"], [1, "#0b7b6b"]]); circulo(x, p[0], p[1], p[2]); x.fill(); });
        for (var i = 0; i < 12; i++) { var fx = entre(50, 260), fy = entre(50, 140); x.fillStyle = i % 2 ? "#f783ac" : "#ffe066"; estrella(x, fx, fy, 7, 5, 0.5); x.fill(); }
        return c;
    }
    /** Flor campanilla (tulipán) con brillo. */
    function pFlor(color, centro) {
        var c = lienzo(50, 90), x = c.getContext("2d");
        x.strokeStyle = "#0ca678"; x.lineWidth = 4; x.lineCap = "round"; x.beginPath(); x.moveTo(25, 88); x.quadraticCurveTo(20, 60, 25, 34); x.stroke();
        x.fillStyle = "#20c997"; x.beginPath(); x.moveTo(23, 70); x.quadraticCurveTo(2, 58, 6, 76); x.quadraticCurveTo(16, 80, 23, 70); x.fill();
        x.beginPath(); x.moveTo(26, 60); x.quadraticCurveTo(46, 48, 44, 64); x.quadraticCurveTo(34, 68, 26, 60); x.fill();
        x.fillStyle = rad(x, 20, 18, 1, 22, [[0, "#ffffff"], [0.35, color], [1, centro || color]]);
        x.beginPath(); x.moveTo(10, 14); x.lineTo(17, 22); x.lineTo(25, 8); x.lineTo(33, 22); x.lineTo(40, 14); x.quadraticCurveTo(42, 40, 25, 40); x.quadraticCurveTo(8, 40, 10, 14); x.closePath(); x.fill();
        x.fillStyle = "rgba(255,255,255,0.7)"; elipse(x, 19, 24, 3, 7, 0.2); x.fill();
        return c;
    }
    function pMariposa(a, b) {
        var c = lienzo(68, 56), x = c.getContext("2d");
        [[1, 1], [-1, 1]].forEach(function (s) {
            x.save(); x.translate(34, 28); x.scale(s[0], 1);
            x.fillStyle = rad(x, 14, -10, 2, 22, [[0, "#ffffff"], [0.3, b], [1, a]]); x.beginPath(); x.moveTo(2, -2); x.bezierCurveTo(8, -28, 36, -24, 30, -4); x.bezierCurveTo(26, 4, 12, 2, 2, -2); x.fill();
            x.fillStyle = rad(x, 12, 12, 2, 16, [[0, "#ffffff"], [0.3, b], [1, a]]); x.beginPath(); x.moveTo(2, 0); x.bezierCurveTo(24, 4, 24, 24, 12, 22); x.bezierCurveTo(4, 20, 2, 10, 2, 0); x.fill();
            x.fillStyle = "rgba(255,255,255,0.9)"; estrella(x, 18, -12, 5, 4, 0.4); x.fill();
            x.restore();
        });
        x.fillStyle = "#3b2c85"; elipse(x, 34, 30, 3.5, 14); x.fill();
        x.strokeStyle = "#3b2c85"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(33, 17); x.quadraticCurveTo(28, 6, 24, 4); x.moveTo(35, 17); x.quadraticCurveTo(40, 6, 44, 4); x.stroke();
        x.fillStyle = "#ffe066"; circulo(x, 24, 4, 2.5); x.fill(); circulo(x, 44, 4, 2.5); x.fill();
        return c;
    }
    /** Pajarito azul. */
    function pPajaro() {
        var c = lienzo(60, 40), x = c.getContext("2d");
        x.fillStyle = rad(x, 26, 18, 2, 20, [[0, "#d0ebff"], [1, "#4263eb"]]); elipse(x, 28, 22, 16, 11); x.fill();
        x.fillStyle = "#5c7cfa"; circulo(x, 42, 16, 9); x.fill();
        x.fillStyle = "#fcc419"; poli(x, [50, 15, 58, 18, 50, 20]); x.fill();
        x.fillStyle = "#1b1b3a"; circulo(x, 44, 14, 2); x.fill();
        x.fillStyle = "#364fc7"; x.beginPath(); x.moveTo(22, 18); x.quadraticCurveTo(18, 2, 34, 6); x.quadraticCurveTo(30, 16, 22, 18); x.fill();
        x.fillStyle = "#f783ac"; elipse(x, 30, 27, 8, 4); x.fill();
        x.fillStyle = "#364fc7"; poli(x, [12, 20, 2, 14, 4, 26]); x.fill();
        return c;
    }
    /** Hojita que cae: corazón rosado dorado. */
    function pHoja() {
        var c = lienzo(34, 26), x = c.getContext("2d");
        x.fillStyle = lin(x, 0, 0, 34, 26, [[0, "#ffe066"], [1, "#f06595"]]);
        x.beginPath(); x.moveTo(17, 24); x.bezierCurveTo(2, 14, 2, 2, 11, 3); x.bezierCurveTo(15, 3, 17, 7, 17, 8); x.bezierCurveTo(17, 7, 19, 3, 23, 3); x.bezierCurveTo(32, 2, 32, 14, 17, 24); x.fill();
        x.strokeStyle = "rgba(166,30,77,0.5)"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(17, 8); x.lineTo(17, 22); x.stroke();
        return c;
    }
    /** Primer plano: helechos rizados y hongos que brillan en las esquinas; en el centro solo pasto bajo. */
    function pPrimerPlano() {
        var c = lienzo(1600, 150), x = c.getContext("2d");
        sembrar(91);
        for (var i = 0; i < 220; i++) {
            var gx = entre(0, 1600), lado = Math.abs(gx - 800) / 800, alto = 14 + lado * lado * 90 * entre(0.5, 1);
            x.strokeStyle = i % 3 ? "#0b7b6b" : "#38d9a9"; x.lineWidth = 3 + lado * 3; x.lineCap = "round";
            x.beginPath(); x.moveTo(gx, 150); x.quadraticCurveTo(gx + entre(-10, 10), 150 - alto * 0.6, gx + entre(-22, 22), 150 - alto); x.stroke();
        }
        // helechos en espiral
        [[40, 1], [130, -1], [1480, 1], [1570, -1]].forEach(function (h) {
            x.strokeStyle = "#12b886"; x.lineWidth = 7; x.beginPath(); x.moveTo(h[0], 150);
            for (var t = 0; t <= 1.0001; t += 0.05) { var a = t * Math.PI * 2.2, r = 70 * (1 - t * 0.85); x.lineTo(h[0] + h[1] * (Math.sin(a) * r * 0.5 + t * 30), 150 - t * 120 - Math.cos(a) * r * 0.3); }
            x.stroke();
        });
        // hongos que brillan
        [[80, 124, 1.2, "#b197fc"], [1530, 118, 1.1, "#f783ac"], [1450, 130, 0.8, "#66d9e8"]].forEach(function (h) {
            x.save(); x.translate(h[0], h[1]); x.scale(h[2], h[2]);
            x.fillStyle = rad(x, 0, -14, 0, 50, [[0, "rgba(255,255,255,0.45)"], [1, "rgba(255,255,255,0)"]]); circulo(x, 0, -14, 50); x.fill();
            x.fillStyle = "#fff9f0"; redondo(x, -9, -6, 18, 30, 8); x.fill();
            x.fillStyle = rad(x, -8, -18, 2, 30, [[0, "#ffffff"], [0.4, h[3]], [1, h[3]]]); x.beginPath(); x.moveTo(-28, -4); x.quadraticCurveTo(0, -46, 28, -4); x.closePath(); x.fill();
            x.fillStyle = "#fff9db"; circulo(x, -10, -16, 4); x.fill(); circulo(x, 8, -22, 3.5); x.fill(); circulo(x, 14, -10, 3); x.fill();
            x.restore();
        });
        x.fillStyle = lin(x, 0, 120, 0, 150, [[0, "rgba(11,123,107,0)"], [1, "rgba(11,90,80,0.6)"]]); x.fillRect(0, 120, 1600, 30);
        return c;
    }

    // ================================================================== cesta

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

    /** Tarjeta de madera para las opciones de la actividad 2. */
    /** Tarjeta de opción: marco lila con estrellitas en las esquinas y fondo de nube clara. */
    function pTarjeta() {
        var c = lienzo(210, 210), x = c.getContext("2d");
        x.fillStyle = "rgba(40,20,80,0.25)"; redondo(x, 10, 14, 194, 194, 34); x.fill();
        x.fillStyle = lin(x, 0, 0, 210, 210, [[0, "#d0bfff"], [0.5, "#9775fa"], [1, "#6741d9"]]); redondo(x, 4, 4, 194, 194, 34); x.fill();
        x.fillStyle = rad(x, 90, 80, 10, 120, [[0, "#ffffff"], [1, "#f3f0ff"]]); redondo(x, 16, 16, 170, 170, 26); x.fill();
        x.fillStyle = "#ffe066"; [[24, 24], [178, 24], [24, 178], [178, 178]].forEach(function (p) { estrella(x, p[0], p[1], 11, 5, 0.45); x.fill(); });
        x.strokeStyle = "rgba(151,117,250,0.4)"; x.lineWidth = 3; x.setLineDash([6, 7]); redondo(x, 28, 28, 146, 146, 20); x.stroke(); x.setLineDash([]);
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

    // ================================================================== ¿Quién se Escondió?: juguetes nuevos

    function pDinosaurio() {
        var c = lienzo(220, 220), x = c.getContext("2d");
        x.fillStyle = "rgba(30,60,20,0.2)"; elipse(x, 110, 196, 86, 12); x.fill();
        // crestas naranjas por el lomo
        x.fillStyle = lin(x, 0, 40, 0, 120, [[0, "#ffc078"], [1, "#e8590c"]]);
        [[66, 102, 16], [88, 90, 18], [112, 86, 18], [136, 92, 16], [156, 68, 13], [168, 50, 11]].forEach(function (p) { poli(x, [p[0] - p[2], p[1] + 8, p[0], p[1] - p[2] * 1.4, p[0] + p[2], p[1] + 8]); x.fill(); contorno(x, "#b33d00", 2.5); });
        function cuerpo() {
            x.beginPath();
            x.moveTo(14, 150);                                       // punta de la cola
            x.bezierCurveTo(40, 136, 52, 112, 82, 104);
            x.bezierCurveTo(118, 94, 144, 98, 152, 86);              // lomo
            x.bezierCurveTo(156, 64, 160, 46, 178, 38);              // cuello
            x.bezierCurveTo(206, 28, 214, 58, 196, 66);              // cabeza
            x.bezierCurveTo(184, 72, 176, 82, 176, 102);             // mandíbula y cuello por delante
            x.bezierCurveTo(178, 140, 160, 172, 120, 172);           // panza
            x.bezierCurveTo(84, 172, 60, 166, 14, 150);
            x.closePath();
        }
        // patas de atrás (más oscuras)
        x.fillStyle = "#2f9e44"; redondo(x, 70, 150, 26, 42, 10); x.fill(); contorno(x, "#1b5e20", 3); redondo(x, 136, 152, 24, 40, 10); x.fill(); contorno(x, "#1b5e20", 3);
        cuerpo(); x.fillStyle = rad(x, 120, 100, 8, 120, [[0, "#b2f2bb"], [0.45, "#51cf66"], [1, "#2b8a3e"]]); x.fill(); contorno(x, "#1b5e20", 4);
        x.save(); cuerpo(); x.clip();
        x.fillStyle = "rgba(255,250,200,0.75)"; elipse(x, 132, 160, 44, 20, -0.1); x.fill();            // panza clara
        x.fillStyle = "rgba(27,94,32,0.25)"; [[96, 120, 9], [120, 112, 7], [80, 134, 6], [146, 118, 6]].forEach(function (p) { circulo(x, p[0], p[1], p[2]); x.fill(); });
        x.restore();
        // patas de adelante
        x.fillStyle = lin(x, 0, 150, 0, 196, [[0, "#69db7c"], [1, "#2f9e44"]]); redondo(x, 92, 154, 26, 42, 10); x.fill(); contorno(x, "#1b5e20", 3); redondo(x, 152, 152, 24, 42, 10); x.fill(); contorno(x, "#1b5e20", 3);
        x.fillStyle = "#fff"; [[96, 192], [104, 194], [156, 190], [164, 192]].forEach(function (p) { elipse(x, p[0], p[1], 3, 2.4); x.fill(); });
        // bracito
        x.strokeStyle = "#2f9e44"; x.lineWidth = 9; x.lineCap = "round"; x.beginPath(); x.moveTo(176, 104); x.quadraticCurveTo(190, 112, 192, 122); x.stroke();
        // cara
        x.fillStyle = "#fff"; circulo(x, 188, 46, 9); x.fill(); x.fillStyle = "#1b1b1b"; circulo(x, 190, 47, 5); x.fill(); x.fillStyle = "#fff"; circulo(x, 192, 45, 2); x.fill();
        x.strokeStyle = "#1b5e20"; x.lineWidth = 3; x.beginPath(); x.moveTo(184, 60); x.quadraticCurveTo(196, 68, 206, 58); x.stroke();
        x.fillStyle = "rgba(255,120,150,0.5)"; elipse(x, 178, 58, 6, 3.5); x.fill();
        x.fillStyle = "#1b5e20"; circulo(x, 204, 44, 2); x.fill();
        brillo(x, 118, 104, 26, 8, -0.15, 0.6); brillo(x, 182, 36, 8, 4, -0.4, 0.6);
        return c;
    }
    function pConejo() {
        var c = lienzo(220, 220), x = c.getContext("2d");
        x.fillStyle = "rgba(30,60,20,0.2)"; elipse(x, 110, 198, 70, 11); x.fill();
        // orejas largas
        [[86, -0.18], [130, 0.18]].forEach(function (o) {
            x.save(); x.translate(o[0], 70); x.rotate(o[1]);
            x.fillStyle = rad(x, -4, -40, 2, 50, [[0, "#ffffff"], [1, "#dee2e6"]]); elipse(x, 0, -42, 16, 46); x.fill(); contorno(x, "#868e96", 3);
            x.fillStyle = lin(x, 0, -80, 0, -10, [[0, "#ffc9de"], [1, "#f783ac"]]); elipse(x, 0, -40, 8, 34); x.fill();
            x.restore();
        });
        // cuerpo sentado
        x.fillStyle = rad(x, 96, 140, 6, 80, [[0, "#ffffff"], [0.7, "#f1f3f5"], [1, "#ced4da"]]); elipse(x, 108, 152, 58, 46); x.fill(); contorno(x, "#868e96", 3.5);
        x.fillStyle = "#fff"; circulo(x, 162, 164, 14); x.fill(); contorno(x, "#adb5bd", 2.5);           // colita
        x.fillStyle = "#f8f9fa"; elipse(x, 76, 192, 22, 10); x.fill(); contorno(x, "#868e96", 3); elipse(x, 132, 194, 22, 10); x.fill(); contorno(x, "#868e96", 3);
        // cabeza
        x.fillStyle = rad(x, 98, 86, 4, 52, [[0, "#ffffff"], [0.75, "#f1f3f5"], [1, "#ced4da"]]); elipse(x, 108, 98, 46, 40); x.fill(); contorno(x, "#868e96", 3.5);
        [[90, 92], [126, 92]].forEach(function (p) { x.fillStyle = "#1b1b1b"; elipse(x, p[0], p[1], 6, 8); x.fill(); x.fillStyle = "#fff"; circulo(x, p[0] + 2, p[1] - 3, 2.4); x.fill(); });
        x.fillStyle = "#f06595"; poli(x, [102, 106, 114, 106, 108, 113]); x.fill();
        x.strokeStyle = "#868e96"; x.lineWidth = 2.5; x.beginPath(); x.moveTo(108, 113); x.quadraticCurveTo(100, 122, 94, 116); x.moveTo(108, 113); x.quadraticCurveTo(116, 122, 122, 116); x.stroke();
        x.lineWidth = 1.5; [[-1, 108], [-1, 114], [1, 108], [1, 114]].forEach(function (b) { x.beginPath(); x.moveTo(108 + b[0] * 14, b[1]); x.lineTo(108 + b[0] * 40, b[1] + (b[1] - 111) * 1.6); x.stroke(); });
        x.fillStyle = "rgba(255,140,170,0.45)"; elipse(x, 82, 108, 7, 4); x.fill(); elipse(x, 134, 108, 7, 4); x.fill();
        brillo(x, 92, 74, 12, 6, -0.4, 0.8);
        return c;
    }
    function pGuitarra() {
        var c = lienzo(220, 220), x = c.getContext("2d");
        x.save(); x.translate(110, 116); x.rotate(-0.62);
        // mástil y clavijero
        x.fillStyle = lin(x, -8, 0, 8, 0, [[0, "#5c3a1e"], [0.5, "#a9713a"], [1, "#5c3a1e"]]); x.fillRect(-8, -112, 16, 80); x.strokeStyle = "#3b2410"; x.lineWidth = 2.5; x.strokeRect(-8, -112, 16, 80);
        x.fillStyle = "#3b2410"; redondo(x, -13, -136, 26, 30, 7); x.fill();
        x.fillStyle = "#f8f9fa"; [[-17, -128], [-17, -116], [17, -128], [17, -116]].forEach(function (p) { circulo(x, p[0], p[1], 4); x.fill(); });
        x.strokeStyle = "rgba(255,236,180,0.7)"; x.lineWidth = 1.5; for (var t = 0; t < 5; t++) { x.beginPath(); x.moveTo(-8, -100 + t * 14); x.lineTo(8, -100 + t * 14); x.stroke(); }
        // cuerpo en forma de ocho
        function caja() { x.beginPath(); x.moveTo(0, -40); x.bezierCurveTo(38, -42, 40, -8, 26, 2); x.bezierCurveTo(56, 12, 58, 70, 0, 74); x.bezierCurveTo(-58, 70, -56, 12, -26, 2); x.bezierCurveTo(-40, -8, -38, -42, 0, -40); x.closePath(); }
        caja(); x.fillStyle = rad(x, -14, 10, 6, 80, [[0, "#ffd8a8"], [0.45, "#ff922b"], [1, "#c2410c"]]); x.fill(); contorno(x, "#7a2a05", 4);
        x.fillStyle = "#3b2410"; circulo(x, 0, 12, 14); x.fill(); x.strokeStyle = "#ffe8cc"; x.lineWidth = 3; circulo(x, 0, 12, 18); x.stroke();
        x.fillStyle = "#3b2410"; redondo(x, -18, 44, 36, 8, 3); x.fill();
        x.strokeStyle = "rgba(255,255,255,0.85)"; x.lineWidth = 1.3; for (var s = -1; s <= 1; s += 0.66) { x.beginPath(); x.moveTo(s * 5, -112); x.lineTo(s * 5, 48); x.stroke(); }
        x.restore();
        brillo(x, 76, 150, 8, 18, 0.6, 0.6);
        return c;
    }
    function pTren() {
        var c = lienzo(220, 220), x = c.getContext("2d");
        x.fillStyle = "rgba(20,40,80,0.2)"; elipse(x, 112, 192, 92, 10); x.fill();
        // humo
        [[146, 34, 14], [162, 22, 11], [176, 14, 8]].forEach(function (p) { x.fillStyle = "rgba(233,236,239,0.95)"; circulo(x, p[0], p[1], p[2]); x.fill(); x.strokeStyle = "#ced4da"; x.lineWidth = 2; x.stroke(); });
        // caldera (cilindro) y chimenea
        x.fillStyle = lin(x, 0, 92, 0, 152, [[0, "#74c0fc"], [0.5, "#1c7ed6"], [1, "#0b4f9c"]]); redondo(x, 86, 92, 108, 62, 26); x.fill(); contorno(x, "#08306b", 4);
        x.fillStyle = lin(x, 120, 0, 152, 0, [[0, "#495057"], [0.5, "#868e96"], [1, "#343a40"]]); poli(x, [124, 92, 148, 92, 154, 54, 118, 54]); x.fill(); contorno(x, "#212529", 3);
        x.fillStyle = "#ffd43b"; redondo(x, 180, 106, 18, 30, 8); x.fill(); contorno(x, "#c77700", 2.5);       // farol
        x.fillStyle = "#fcc419"; [104, 132, 160].forEach(function (bx) { x.fillRect(bx, 94, 6, 58); });
        // cabina
        x.fillStyle = lin(x, 0, 56, 0, 156, [[0, "#ff8787"], [1, "#c92a2a"]]); redondo(x, 22, 66, 72, 90, 8); x.fill(); contorno(x, "#8f1d1d", 4);
        x.fillStyle = "#8f1d1d"; redondo(x, 14, 56, 88, 16, 6); x.fill();
        x.fillStyle = rad(x, 50, 90, 2, 26, [[0, "#e7f5ff"], [1, "#74c0fc"]]); redondo(x, 36, 80, 44, 34, 8); x.fill(); contorno(x, "#8f1d1d", 3);
        // ruedas
        [[48, 160, 22], [118, 164, 18], [166, 164, 18]].forEach(function (w) {
            x.fillStyle = "#212529"; circulo(x, w[0], w[1], w[2]); x.fill();
            x.fillStyle = "#fa5252"; circulo(x, w[0], w[1], w[2] * 0.6); x.fill();
            x.fillStyle = "#ffe066"; circulo(x, w[0], w[1], 4); x.fill();
        });
        x.strokeStyle = "#adb5bd"; x.lineWidth = 5; x.beginPath(); x.moveTo(48, 160); x.lineTo(166, 164); x.stroke();
        x.fillStyle = "#495057"; poli(x, [194, 150, 212, 178, 194, 178]); x.fill();                              // barredor
        brillo(x, 140, 104, 34, 6, 0, 0.6); brillo(x, 46, 84, 6, 10, 0, 0.7);
        return c;
    }
    function pAvion() {
        var c = lienzo(220, 220), x = c.getContext("2d");
        x.fillStyle = "rgba(20,40,80,0.15)"; elipse(x, 110, 196, 80, 9); x.fill();
        // ala de atrás (más oscura)
        x.fillStyle = "#adb5bd"; poli(x, [100, 104, 132, 104, 112, 40, 96, 40]); x.fill(); contorno(x, "#495057", 3);
        // fuselaje
        function fus() { x.beginPath(); x.moveTo(22, 118); x.bezierCurveTo(28, 90, 70, 92, 150, 94); x.bezierCurveTo(196, 96, 206, 112, 204, 122); x.bezierCurveTo(200, 138, 170, 140, 120, 140); x.bezierCurveTo(70, 140, 30, 138, 22, 118); x.closePath(); }
        fus(); x.fillStyle = lin(x, 0, 92, 0, 140, [[0, "#ffffff"], [0.6, "#e9ecef"], [1, "#adb5bd"]]); x.fill(); contorno(x, "#495057", 4);
        x.save(); fus(); x.clip(); x.fillStyle = "#f03e3e"; x.fillRect(0, 120, 220, 9); x.restore();
        // cola
        x.fillStyle = lin(x, 20, 50, 50, 110, [[0, "#ff8787"], [1, "#c92a2a"]]); poli(x, [30, 110, 22, 56, 42, 56, 66, 100]); x.fill(); contorno(x, "#8f1d1d", 3);
        // ventanas y cabina
        x.fillStyle = "#4dabf7"; [70, 92, 114, 136].forEach(function (wx) { circulo(x, wx, 110, 6); x.fill(); });
        x.fillStyle = rad(x, 184, 104, 2, 16, [[0, "#e7f5ff"], [1, "#339af0"]]); x.beginPath(); x.moveTo(166, 100); x.quadraticCurveTo(190, 96, 198, 112); x.lineTo(168, 112); x.closePath(); x.fill(); contorno(x, "#1864ab", 2.5);
        // ala de adelante
        x.fillStyle = lin(x, 0, 120, 0, 186, [[0, "#ffffff"], [1, "#ced4da"]]); poli(x, [92, 124, 132, 124, 112, 188, 80, 188]); x.fill(); contorno(x, "#495057", 3.5);
        x.fillStyle = "#f03e3e"; poli(x, [84, 178, 114, 178, 112, 188, 80, 188]); x.fill();
        // hélice
        x.fillStyle = "#495057"; circulo(x, 206, 118, 6); x.fill();
        x.fillStyle = "rgba(73,80,87,0.8)"; elipse(x, 210, 100, 4, 18); x.fill(); elipse(x, 210, 136, 4, 18); x.fill();
        brillo(x, 110, 100, 40, 5, 0, 0.8);
        return c;
    }
    function pTortuga() {
        var c = lienzo(220, 220), x = c.getContext("2d");
        x.fillStyle = "rgba(30,60,20,0.22)"; elipse(x, 108, 186, 92, 13); x.fill();
        // patas y cabeza (detrás del caparazón)
        x.fillStyle = lin(x, 0, 140, 0, 190, [[0, "#b2f2bb"], [1, "#40c057"]]);
        [[50, 168], [82, 176], [136, 176], [166, 168]].forEach(function (p) { elipse(x, p[0], p[1], 16, 14); x.fill(); contorno(x, "#2b8a3e", 3); });
        x.fillStyle = "#40c057"; poli(x, [24, 138, 6, 152, 30, 150]); x.fill();
        x.fillStyle = rad(x, 180, 120, 4, 34, [[0, "#d3f9d8"], [0.6, "#8ce99a"], [1, "#40c057"]]); elipse(x, 184, 128, 30, 26); x.fill(); contorno(x, "#2b8a3e", 3.5);
        x.fillStyle = "#1b1b1b"; circulo(x, 192, 120, 5); x.fill(); x.fillStyle = "#fff"; circulo(x, 194, 118, 2); x.fill();
        x.strokeStyle = "#2b8a3e"; x.lineWidth = 2.5; x.beginPath(); x.moveTo(188, 136); x.quadraticCurveTo(198, 142, 206, 134); x.stroke();
        x.fillStyle = "rgba(255,140,170,0.45)"; elipse(x, 182, 136, 5, 3); x.fill();
        // caparazón: cúpula con hexágonos
        function domo() { x.beginPath(); x.moveTo(26, 150); x.bezierCurveTo(26, 60, 186, 60, 186, 150); x.quadraticCurveTo(106, 164, 26, 150); x.closePath(); }
        domo(); x.fillStyle = rad(x, 90, 86, 6, 110, [[0, "#69db7c"], [0.5, "#2f9e44"], [1, "#1b5e20"]]); x.fill(); contorno(x, "#123d17", 4);
        x.save(); domo(); x.clip();
        x.strokeStyle = "#d8f5a2"; x.lineWidth = 4; x.lineJoin = "round";
        function hexa(cx, cy, r) { x.beginPath(); for (var k = 0; k < 6; k++) { var a = Math.PI / 6 + k * Math.PI / 3; x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8); } x.closePath(); }
        [[106, 104, 26], [62, 120, 22], [150, 120, 22], [84, 82, 16], [128, 82, 16], [106, 140, 18], [40, 146, 14], [172, 146, 14]].forEach(function (h) { hexa(h[0], h[1], h[2]); x.fillStyle = "rgba(169,227,75,0.35)"; x.fill(); x.stroke(); });
        x.restore();
        x.fillStyle = lin(x, 0, 144, 0, 160, [[0, "#d8f5a2"], [1, "#94d82d"]]); x.beginPath(); x.moveTo(22, 150); x.quadraticCurveTo(106, 166, 190, 150); x.lineTo(188, 158); x.quadraticCurveTo(106, 174, 24, 158); x.closePath(); x.fill(); contorno(x, "#5c940d", 2.5);
        brillo(x, 80, 84, 22, 8, -0.4, 0.55);
        return c;
    }

    // ================================================================== ¿Quién se Escondió?: piezas de los rincones

    var COL_HOJA = { verde: ["#b2f2bb", "#40c057", "#1b5e20"], lima: ["#e9fac8", "#94d82d", "#5c940d"], naranja: ["#ffe8cc", "#fd7e14", "#a63a0b"], roja: ["#ffc9c9", "#e03131", "#7a1010"] };
    /** Hoja gigante (actividad 1): con volumen, nervaduras y borde; tapa del todo a un juguete. Lienzo 440 × 400, centro de la lámina en (220, 210). */
    function pHojaGigante(color, forma) {
        var c = lienzo(440, 400), x = c.getContext("2d"), cl = COL_HOJA[color] || COL_HOJA.verde;
        function contornoHoja() {
            x.beginPath();
            if (forma === "arce") {
                var pts = [[220, 18], [262, 98], [350, 62], [322, 160], [420, 178], [338, 242], [374, 330], [262, 300], [220, 388], [178, 300], [66, 330], [102, 242], [20, 178], [118, 160], [90, 62], [178, 98]];
                x.moveTo(pts[0][0], pts[0][1]);
                for (var i = 1; i <= pts.length; i++) { var a = pts[i - 1], b = pts[i % pts.length]; x.quadraticCurveTo((a[0] + b[0]) / 2 + (b[1] - a[1]) * 0.12, (a[1] + b[1]) / 2 - (b[0] - a[0]) * 0.12, b[0], b[1]); }
            } else if (forma === "larga") {
                x.moveTo(220, 12); x.bezierCurveTo(372, 60, 424, 220, 220, 390); x.bezierCurveTo(16, 220, 68, 60, 220, 12);
            } else {
                // roble: lóbulos redondeados a los lados
                x.moveTo(220, 14);
                var L = [[300, 50], [352, 92], [384, 150], [404, 214], [376, 278], [318, 334], [220, 390]];
                var prev = [220, 14];
                L.forEach(function (p, k) { var mx = (prev[0] + p[0]) / 2, my = (prev[1] + p[1]) / 2; x.quadraticCurveTo(mx + 40, my - 18 + (k % 2) * 10, p[0], p[1]); prev = p; });
                var R = [[122, 334], [64, 278], [36, 214], [56, 150], [88, 92], [140, 50], [220, 14]];
                R.forEach(function (p, k) { var mx = (prev[0] + p[0]) / 2, my = (prev[1] + p[1]) / 2; x.quadraticCurveTo(mx - 40, my - 18 + (k % 2) * 10, p[0], p[1]); prev = p; });
            }
            x.closePath();
        }
        x.save(); x.translate(10, 14); contornoHoja(); x.fillStyle = "rgba(20,50,10,0.3)"; x.filter = "blur(6px)"; x.fill(); x.restore();
        contornoHoja(); x.fillStyle = rad(x, 170, 140, 10, 260, [[0, cl[0]], [0.45, cl[1]], [1, cl[2]]]); x.fill();
        x.save(); contornoHoja(); x.clip();
        // nervaduras
        x.strokeStyle = "rgba(255,255,230,0.55)"; x.lineCap = "round";
        x.lineWidth = 9; x.beginPath(); x.moveTo(220, 380); x.quadraticCurveTo(214, 210, 220, 30); x.stroke();
        x.lineWidth = 4;
        for (var n = 0; n < 6; n++) {
            var y0 = 320 - n * 46;
            x.beginPath(); x.moveTo(218, y0); x.quadraticCurveTo(280, y0 - 30, 360 - n * 10, y0 - 70); x.stroke();
            x.beginPath(); x.moveTo(218, y0); x.quadraticCurveTo(156, y0 - 30, 80 + n * 10, y0 - 70); x.stroke();
        }
        x.fillStyle = "rgba(0,0,0,0.14)"; x.fillRect(220, 0, 220, 400);                                   // mitad en sombra (volumen)
        for (var g = 0; g < 40; g++) { x.fillStyle = g % 2 ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)"; circulo(x, entre(40, 400), entre(30, 380), entre(2, 6)); x.fill(); }
        x.restore();
        contornoHoja(); x.strokeStyle = cl[2]; x.lineWidth = 6; x.lineJoin = "round"; x.stroke();
        // rabito
        x.strokeStyle = cl[2]; x.lineWidth = 12; x.lineCap = "round"; x.beginPath(); x.moveTo(220, 380); x.quadraticCurveTo(226, 394, 240, 398); x.stroke();
        brillo(x, 150, 120, 50, 18, -0.6, 0.4);
        return c;
    }
    /** Manta de rombos de colores (actividad 2) en perspectiva. Lienzo 1040 × 250. */
    function pMantaRombos() {
        var c = lienzo(1040, 250), x = c.getContext("2d");
        function forma() { poli(x, [130, 10, 910, 10, 1030, 240, 10, 240]); }
        x.save(); x.translate(10, 10); forma(); x.fillStyle = "rgba(20,50,10,0.3)"; x.filter = "blur(8px)"; x.fill(); x.restore();
        forma(); x.fillStyle = "#fff4e6"; x.fill();
        x.save(); forma(); x.clip();
        var cols = ["#ff8787", "#ffd43b", "#69db7c", "#74c0fc", "#b197fc"];
        for (var f = 0; f < 4; f++) {
            for (var k = 0; k < 14; k++) {
                var y0 = 10 + f * 57.5, y1 = y0 + 57.5, t0 = (y0 - 10) / 230, t1 = (y1 - 10) / 230;
                var xa0 = 130 - 120 * t0, xb0 = 910 + 120 * t0, xa1 = 130 - 120 * t1, xb1 = 910 + 120 * t1;
                var cx0 = xa0 + (xb0 - xa0) * (k + 0.5) / 14, cx1 = xa1 + (xb1 - xa1) * (k + 0.5) / 14, w0 = (xb0 - xa0) / 28, w1 = (xb1 - xa1) / 28;
                x.fillStyle = cols[(k + f * 2) % cols.length];
                poli(x, [(cx0 + cx1) / 2, y0 + 3, (cx0 + cx1) / 2 + (w0 + w1) / 2 - 2, (y0 + y1) / 2, (cx0 + cx1) / 2, y1 - 3, (cx0 + cx1) / 2 - (w0 + w1) / 2 + 2, (y0 + y1) / 2]); x.fill();
            }
        }
        x.fillStyle = lin(x, 0, 0, 0, 250, [[0, "rgba(255,255,255,0.15)"], [1, "rgba(0,0,0,0.08)"]]); x.fillRect(0, 0, 1040, 250);
        x.restore();
        forma(); x.strokeStyle = "#e8590c"; x.lineWidth = 8; x.stroke();
        x.strokeStyle = "#fff"; x.lineWidth = 2; x.setLineDash([10, 8]); poli(x, [140, 20, 900, 20, 1014, 232, 26, 232]); x.stroke(); x.setLineDash([]);
        return c;
    }
    /** Arbusto mágico grande del fondo (actividad 2), con flores que brillan. Lienzo 420 × 260. */
    function pArbustoMagico() {
        var c = lienzo(420, 260), x = c.getContext("2d");
        sembrar(171);
        var b = [[110, 170, 80], [210, 130, 104], [310, 170, 82], [160, 200, 66], [260, 205, 66], [210, 70, 60]];
        x.fillStyle = "rgba(20,60,20,0.35)"; elipse(x, 210, 248, 190, 14); x.fill();
        b.forEach(function (p) { x.fillStyle = rad(x, p[0] - 26, p[1] - 36, 4, p[2] * 1.1, [[0, "#c0eb75"], [0.55, "#40c057"], [1, "#1b5e20"]]); circulo(x, p[0], p[1], p[2]); x.fill(); });
        for (var i = 0; i < 26; i++) { x.fillStyle = i % 2 ? "rgba(220,255,190,0.35)" : "rgba(10,60,20,0.25)"; elipse(x, entre(40, 380), entre(30, 240), entre(6, 11), entre(3, 6), entre(0, 3)); x.fill(); }
        for (var f = 0; f < 12; f++) { var fx = entre(60, 360), fy = entre(50, 220), col = ["#da77f2", "#ffd43b", "#ff8fab"][f % 3]; for (var k = 0; k < 5; k++) { x.fillStyle = col; circulo(x, fx + Math.cos(k * 1.256) * 6, fy + Math.sin(k * 1.256) * 6, 5); x.fill(); } x.fillStyle = "#fff"; circulo(x, fx, fy, 3.4); x.fill(); }
        for (var s = 0; s < 10; s++) { x.fillStyle = "rgba(255,255,255,0.9)"; estrella(x, entre(60, 360), entre(40, 220), entre(4, 7), 4, 0.3); x.fill(); }
        return c;
    }
    /** Arbustito de opción (actividad 2): bajo y redondo, el objeto asoma por arriba. Lienzo 260 × 150. */
    function pArbustito() {
        var c = lienzo(260, 150), x = c.getContext("2d");
        sembrar(181);
        var b = [[70, 92, 58], [130, 76, 66], [190, 92, 58], [100, 112, 46], [160, 112, 46]];
        x.fillStyle = "rgba(20,60,20,0.35)"; elipse(x, 130, 140, 118, 10); x.fill();
        b.forEach(function (p) { x.fillStyle = rad(x, p[0] - 18, p[1] - 26, 4, p[2] * 1.1, [[0, "#a9e34b"], [0.55, "#40c057"], [1, "#1b5e20"]]); circulo(x, p[0], p[1], p[2]); x.fill(); });
        for (var i = 0; i < 16; i++) { x.fillStyle = i % 2 ? "rgba(220,255,190,0.4)" : "rgba(10,60,20,0.25)"; elipse(x, entre(30, 230), entre(30, 130), entre(5, 9), entre(3, 5), entre(0, 3)); x.fill(); }
        for (var f = 0; f < 5; f++) { var fx = entre(40, 220), fy = entre(50, 120); for (var k = 0; k < 5; k++) { x.fillStyle = "#ffc9de"; circulo(x, fx + Math.cos(k * 1.256) * 4.5, fy + Math.sin(k * 1.256) * 4.5, 3.8); x.fill(); } x.fillStyle = "#fff3bf"; circulo(x, fx, fy, 2.6); x.fill(); }
        return c;
    }
    /** Flor grande que abre el arbusto al acertar. Lienzo 200 × 200. */
    function pFlorGrande() {
        var c = lienzo(200, 200), x = c.getContext("2d");
        for (var k = 0; k < 8; k++) {
            var a = k * Math.PI / 4;
            x.save(); x.translate(100, 100); x.rotate(a);
            x.fillStyle = lin(x, 0, -20, 0, -90, [[0, "#ffdeeb"], [1, "#e64980"]]); elipse(x, 0, -56, 26, 44); x.fill(); x.strokeStyle = "#a61e4d"; x.lineWidth = 2.5; x.stroke();
            x.restore();
        }
        x.fillStyle = rad(x, 92, 92, 2, 34, [[0, "#fff9db"], [1, "#fab005"]]); circulo(x, 100, 100, 30); x.fill(); contorno(x, "#e67700", 3);
        for (var p = 0; p < 10; p++) { x.fillStyle = "#e67700"; circulo(x, 100 + Math.cos(p * 0.63) * 16, 100 + Math.sin(p * 0.63) * 16, 2.5); x.fill(); }
        return c;
    }
    var TECHO = { roja: "redondo", azul: "pico", amarilla: "hongo", morada: "flor" };
    var COL_CASA = { roja: ["#ffc9c9", "#fa5252", "#a51111"], azul: ["#d0ebff", "#339af0", "#0b4f9c"], amarilla: ["#fff3bf", "#fcc419", "#a85d00"], morada: ["#e5dbff", "#9775fa", "#5f3dc4"] };
    /**
     * Casita de la villa (actividad 3): pared de su color, techo con forma propia, ventanas con luz, chimenea y el hueco
     * de la puerta (la puerta va aparte para abrirse). Lienzo 300 × 340; base abajo al centro; puerta centrada en (150, 268).
     */
    function pCasita(col) {
        var c = lienzo(300, 340), x = c.getContext("2d"), cl = COL_CASA[col], techo = TECHO[col];
        x.fillStyle = "rgba(20,50,10,0.3)"; elipse(x, 150, 330, 140, 12); x.fill();
        // chimenea
        x.fillStyle = lin(x, 196, 0, 232, 0, [[0, "#c2410c"], [0.5, "#ff8787"], [1, "#a51111"]]); x.fillRect(200, 66, 30, 70); x.strokeStyle = "#5c1a00"; x.lineWidth = 3; x.strokeRect(200, 66, 30, 70);
        x.fillStyle = "#5c1a00"; x.fillRect(194, 60, 42, 12);
        // pared
        x.fillStyle = lin(x, 40, 0, 260, 0, [[0, cl[0]], [0.55, "#ffffff"], [1, cl[0]]]); redondo(x, 44, 150, 212, 182, 12); x.fill();
        x.fillStyle = cl[1]; x.globalAlpha = 0.45; redondo(x, 44, 150, 212, 182, 12); x.fill(); x.globalAlpha = 1;
        x.strokeStyle = cl[2]; x.lineWidth = 5; redondo(x, 44, 150, 212, 182, 12); x.stroke();
        x.fillStyle = "rgba(0,0,0,0.1)"; x.fillRect(180, 152, 74, 178);
        // zócalo de piedras
        for (var s = 0; s < 7; s++) { x.fillStyle = s % 2 ? "#adb5bd" : "#ced4da"; elipse(x, 62 + s * 30, 324, 16, 8); x.fill(); }
        // ventanas con luz cálida
        [[64, 180], [196, 180]].forEach(function (w) {
            x.fillStyle = rad(x, w[0] + 20, w[1] + 20, 2, 34, [[0, "#fff9db"], [0.6, "#ffe066"], [1, "#f59f00"]]); redondo(x, w[0], w[1], 40, 44, 8); x.fill();
            x.strokeStyle = cl[2]; x.lineWidth = 4; x.stroke(); x.beginPath(); x.moveTo(w[0] + 20, w[1]); x.lineTo(w[0] + 20, w[1] + 44); x.moveTo(w[0], w[1] + 22); x.lineTo(w[0] + 40, w[1] + 22); x.lineWidth = 3; x.stroke();
            x.fillStyle = "#69db7c"; redondo(x, w[0] - 4, w[1] + 44, 48, 10, 4); x.fill();
            x.fillStyle = "#ff6b6b"; [8, 22, 36].forEach(function (fx) { circulo(x, w[0] + fx, w[1] + 44, 4); x.fill(); });
        });
        // hueco de la puerta (se ve cuando la puerta se abre)
        x.fillStyle = rad(x, 150, 290, 4, 70, [[0, "#ffe8a3"], [0.5, "#b07a45"], [1, "#3b2410"]]); x.beginPath(); x.moveTo(110, 330); x.lineTo(110, 250); x.arc(150, 250, 40, Math.PI, 0); x.lineTo(190, 330); x.closePath(); x.fill();
        x.strokeStyle = cl[2]; x.lineWidth = 5; x.stroke();
        // techo
        var g = lin(x, 0, 30, 0, 160, [[0, cl[1]], [1, cl[2]]]);
        x.fillStyle = g; x.strokeStyle = cl[2]; x.lineWidth = 5; x.lineJoin = "round";
        if (techo === "pico") { poli(x, [20, 162, 150, 34, 280, 162]); x.fill(); x.stroke(); x.fillStyle = "rgba(255,255,255,0.25)"; poli(x, [40, 158, 150, 50, 150, 158]); x.fill(); }
        else if (techo === "hongo") {
            x.beginPath(); x.moveTo(16, 166); x.bezierCurveTo(16, 30, 284, 30, 284, 166); x.quadraticCurveTo(150, 186, 16, 166); x.closePath(); x.fill(); x.stroke();
            x.fillStyle = "#fff"; [[80, 110, 16], [150, 78, 20], [220, 110, 16], [116, 140, 10], [190, 142, 10]].forEach(function (p) { circulo(x, p[0], p[1], p[2]); x.fill(); });
        } else if (techo === "flor") {
            for (var k = 0; k < 7; k++) { var a = Math.PI + k * Math.PI / 6; x.fillStyle = g; elipse(x, 150 + Math.cos(a) * 92, 158 + Math.sin(a) * 92, 46, 30, a); x.fill(); x.stroke(); }
            x.fillStyle = rad(x, 150, 120, 2, 50, [[0, "#fff9db"], [1, "#fcc419"]]); x.beginPath(); x.arc(150, 160, 70, Math.PI, 0); x.closePath(); x.fill(); x.stroke();
        } else {
            x.beginPath(); x.moveTo(18, 166); x.arc(150, 166, 132, Math.PI, 0); x.closePath(); x.fill(); x.stroke();
            x.strokeStyle = "rgba(255,255,255,0.35)"; x.lineWidth = 3; for (var r = 0; r < 4; r++) { x.beginPath(); x.arc(150, 166, 40 + r * 26, Math.PI * 1.05, Math.PI * 1.95); x.stroke(); }
        }
        brillo(x, 92, 96, 30, 10, -0.5, 0.35);
        return c;
    }
    /** Puerta en arco (se abre aplastándola de lado). Lienzo 84 × 124, bisagra a la izquierda. */
    function pPuerta() {
        var c = lienzo(84, 124), x = c.getContext("2d");
        x.beginPath(); x.moveTo(2, 122); x.lineTo(2, 42); x.arc(42, 42, 40, Math.PI, 0); x.lineTo(82, 122); x.closePath();
        x.fillStyle = lin(x, 0, 0, 84, 0, [[0, "#8b5a2b"], [0.5, "#c98a4b"], [1, "#6b3e1c"]]); x.fill(); x.strokeStyle = "#3b2410"; x.lineWidth = 4; x.stroke();
        x.strokeStyle = "rgba(59,36,16,0.5)"; x.lineWidth = 2.5; [24, 42, 60].forEach(function (px) { x.beginPath(); x.moveTo(px, 10); x.lineTo(px, 120); x.stroke(); });
        x.fillStyle = "#ffd43b"; circulo(x, 66, 76, 6); x.fill(); x.strokeStyle = "#a85d00"; x.lineWidth = 2; x.stroke();
        x.fillStyle = "#fff9db"; estrella(x, 42, 36, 10, 5, 0.45); x.fill();
        return c;
    }
    /** Plaza de piedra con fuente (actividad 3). Lienzo 460 × 200. */
    function pPlaza() {
        var c = lienzo(460, 200), x = c.getContext("2d");
        sembrar(211);
        x.fillStyle = "rgba(20,50,10,0.25)"; elipse(x, 236, 110, 224, 86); x.fill();
        x.fillStyle = lin(x, 0, 20, 0, 190, [[0, "#e9ecef"], [1, "#adb5bd"]]); elipse(x, 230, 102, 222, 84); x.fill(); x.strokeStyle = "#868e96"; x.lineWidth = 4; x.stroke();
        for (var i = 0; i < 46; i++) { var a = entre(0, Math.PI * 2), r = Math.sqrt(azar()) * 0.92; x.fillStyle = i % 2 ? "rgba(134,142,150,0.4)" : "rgba(255,255,255,0.45)"; elipse(x, 230 + Math.cos(a) * 210 * r, 102 + Math.sin(a) * 78 * r, entre(10, 18), entre(5, 9), entre(0, 3)); x.fill(); }
        return c;
    }
    function pFuente() {
        var c = lienzo(160, 160), x = c.getContext("2d");
        x.fillStyle = lin(x, 0, 90, 0, 150, [[0, "#dee2e6"], [1, "#868e96"]]); elipse(x, 80, 126, 70, 24); x.fill(); x.strokeStyle = "#495057"; x.lineWidth = 3; x.stroke();
        x.fillStyle = rad(x, 70, 118, 2, 60, [[0, "#d0ebff"], [1, "#4dabf7"]]); elipse(x, 80, 120, 58, 16); x.fill();
        x.fillStyle = lin(x, 70, 0, 90, 0, [[0, "#868e96"], [0.5, "#f1f3f5"], [1, "#868e96"]]); x.fillRect(72, 60, 16, 62);
        x.fillStyle = "#ced4da"; elipse(x, 80, 60, 30, 9); x.fill(); x.stroke();
        x.strokeStyle = "rgba(116,192,252,0.9)"; x.lineWidth = 4; x.lineCap = "round"; [[-1, 0.8], [1, 0.8], [0, 0]].forEach(function (d) { x.beginPath(); x.moveTo(80, 46); x.quadraticCurveTo(80 + d[0] * 26, 10, 80 + d[0] * 44, 60 + d[1] * 30); x.stroke(); });
        x.fillStyle = "#e7f5ff"; circulo(x, 80, 40, 7); x.fill();
        return c;
    }
    function pBuzon() {
        var c = lienzo(110, 190), x = c.getContext("2d");
        x.fillStyle = lin(x, 46, 0, 64, 0, [[0, "#6b3e1c"], [0.5, "#b07a45"], [1, "#6b3e1c"]]); x.fillRect(48, 70, 14, 116);
        x.fillStyle = lin(x, 0, 20, 0, 84, [[0, "#ff8787"], [1, "#c92a2a"]]); x.beginPath(); x.moveTo(12, 84); x.lineTo(12, 44); x.arc(48, 44, 36, Math.PI, 0); x.lineTo(84, 84); x.closePath(); x.fill(); x.strokeStyle = "#8f1d1d"; x.lineWidth = 4; x.stroke();
        x.fillStyle = "#3b0a0a"; redondo(x, 26, 52, 44, 8, 4); x.fill();
        x.fillStyle = "#ffd43b"; x.fillRect(84, 26, 6, 40); poli(x, [90, 26, 108, 32, 90, 40]); x.fill();
        x.fillStyle = "#fff"; estrella(x, 48, 70, 8, 5, 0.45); x.fill();
        return c;
    }
    function pBanca() {
        var c = lienzo(320, 150), x = c.getContext("2d");
        x.fillStyle = "rgba(20,50,10,0.25)"; elipse(x, 160, 140, 150, 10); x.fill();
        x.fillStyle = "#495057"; [40, 270].forEach(function (px) { x.fillRect(px, 70, 12, 72); });
        [[18, 20], [18, 44]].forEach(function (p) { x.fillStyle = lin(x, 0, p[1], 0, p[1] + 18, [[0, "#e8b77c"], [1, "#8b5a2b"]]); redondo(x, p[0], p[1], 284, 18, 6); x.fill(); x.strokeStyle = "#5c3a1e"; x.lineWidth = 2.5; x.stroke(); });
        x.fillStyle = lin(x, 0, 74, 0, 96, [[0, "#e8b77c"], [1, "#8b5a2b"]]); redondo(x, 10, 74, 300, 20, 6); x.fill(); x.stroke();
        return c;
    }
    function pHongo() {
        var c = lienzo(70, 70), x = c.getContext("2d");
        x.fillStyle = "#fff4e6"; redondo(x, 26, 34, 18, 32, 6); x.fill(); x.strokeStyle = "#b07a45"; x.lineWidth = 2; x.stroke();
        x.fillStyle = rad(x, 28, 20, 2, 34, [[0, "#ff8787"], [1, "#c92a2a"]]); x.beginPath(); x.moveTo(4, 38); x.bezierCurveTo(4, 2, 66, 2, 66, 38); x.closePath(); x.fill(); x.strokeStyle = "#8f1d1d"; x.stroke();
        x.fillStyle = "#fff"; [[20, 24, 5], [40, 16, 6], [52, 30, 4]].forEach(function (p) { circulo(x, p[0], p[1], p[2]); x.fill(); });
        return c;
    }
    /** Mitad de la cortina mágica (actividad 4), terciopelo violeta con estrellas. Lienzo 420 × 600. */
    function pCortina() {
        var c = lienzo(420, 600), x = c.getContext("2d");
        x.fillStyle = lin(x, 0, 0, 420, 0, [[0, "#5f3dc4"], [0.12, "#9775fa"], [0.25, "#5f3dc4"], [0.4, "#845ef7"], [0.55, "#4c2ba3"], [0.72, "#9775fa"], [0.86, "#5f3dc4"], [1, "#7048e8"]]);
        x.beginPath(); x.moveTo(0, 0); x.lineTo(420, 0); x.lineTo(420, 560); for (var k = 0; k < 6; k++) x.quadraticCurveTo(420 - k * 70 - 35, 600, 420 - (k + 1) * 70, 560); x.closePath(); x.fill();
        x.fillStyle = lin(x, 0, 0, 0, 40, [[0, "#ffd43b"], [1, "#e67700"]]); x.fillRect(0, 0, 420, 34);
        for (var s = 0; s < 18; s++) { x.fillStyle = "rgba(255,243,191," + (0.5 + (s % 3) * 0.15) + ")"; estrella(x, 30 + (s * 97) % 380, 80 + (s * 131) % 440, 7 + (s % 3) * 3, 5, 0.45); x.fill(); }
        x.fillStyle = "#fcc419"; for (var b = 0; b < 14; b++) { circulo(x, 15 + b * 30, 572 + (b % 2) * 4, 7); x.fill(); }
        return c;
    }
    /** Tarima redonda de la danza con 1, 2 o 3 puntitos (turno). Lienzo 240 × 130. */
    function pTarima() {
        var c = lienzo(240, 130), x = c.getContext("2d");
        x.fillStyle = "rgba(0,0,0,0.25)"; elipse(x, 124, 96, 112, 30); x.fill();
        x.fillStyle = lin(x, 0, 60, 0, 110, [[0, "#e64980"], [1, "#a61e4d"]]); elipse(x, 120, 84, 112, 34); x.fill();
        x.fillRect(8, 60, 224, 24);
        x.fillStyle = rad(x, 100, 52, 4, 120, [[0, "#fff0f6"], [0.6, "#fcc2d7"], [1, "#f06595"]]); elipse(x, 120, 60, 112, 34); x.fill(); x.strokeStyle = "#a61e4d"; x.lineWidth = 4; x.stroke();
        x.strokeStyle = "rgba(255,255,255,0.7)"; x.lineWidth = 3; x.setLineDash([8, 7]); elipse(x, 120, 60, 92, 26); x.stroke(); x.setLineDash([]);
        x.fillStyle = "#ffd43b"; for (var b = 0; b < 9; b++) { circulo(x, 18 + b * 25.5, 80 + Math.sin(b / 8 * Math.PI) * 18, 4); x.fill(); }
        return c;
    }
    /** Flor grande vista desde arriba donde espera cada juguete en la danza. Lienzo 240 × 120. */
    function pFlorPad() {
        var c = lienzo(240, 120), x = c.getContext("2d");
        x.fillStyle = "rgba(20,50,10,0.25)"; elipse(x, 124, 70, 110, 40); x.fill();
        for (var k = 0; k < 10; k++) { var a = k * Math.PI / 5; x.fillStyle = k % 2 ? "#ffd43b" : "#ffe066"; elipse(x, 120 + Math.cos(a) * 70, 60 + Math.sin(a) * 26, 44, 18, a * 0.25); x.fill(); x.strokeStyle = "#e67700"; x.lineWidth = 2; x.stroke(); }
        x.fillStyle = rad(x, 110, 54, 4, 60, [[0, "#fff9db"], [1, "#f59f00"]]); elipse(x, 120, 60, 62, 24); x.fill();
        return c;
    }
    /** Puntito de orden de una tarima (1, 2 o 3): moneda dorada con borde blanco. Lienzo 48 × 48. */
    function pFicha() {
        var c = lienzo(48, 48), x = c.getContext("2d");
        x.fillStyle = "rgba(43,33,99,0.35)"; circulo(x, 25, 27, 20); x.fill();
        x.fillStyle = rad(x, 18, 16, 2, 22, [[0, "#fff9db"], [0.5, "#ffd43b"], [1, "#f08c00"]]); circulo(x, 24, 24, 19); x.fill();
        x.strokeStyle = "#ffffff"; x.lineWidth = 4; x.stroke();
        return c;
    }
    /** Flecha dorada que rebota sobre la tarima que toca llenar. Lienzo 110 × 120. */
    function pFlecha() {
        var c = lienzo(110, 120), x = c.getContext("2d");
        var forma = function () { x.beginPath(); x.moveTo(36, 8); x.lineTo(74, 8); x.lineTo(74, 56); x.lineTo(100, 56); x.lineTo(55, 112); x.lineTo(10, 56); x.lineTo(36, 56); x.closePath(); };
        forma(); x.fillStyle = lin(x, 0, 8, 0, 112, [[0, "#fff3bf"], [0.45, "#ffd43b"], [1, "#f08c00"]]); x.fill();
        x.lineJoin = "round"; x.strokeStyle = "#ffffff"; x.lineWidth = 7; x.stroke();
        x.strokeStyle = "#b35c00"; x.lineWidth = 2.5; x.stroke();
        x.fillStyle = "rgba(255,255,255,0.6)"; x.fillRect(42, 14, 10, 36);
        return c;
    }
    function pNota() {
        var c = lienzo(80, 100), x = c.getContext("2d");
        x.fillStyle = "#fff"; x.strokeStyle = "#5f3dc4"; x.lineWidth = 3;
        elipse(x, 26, 80, 18, 13, -0.4); x.fill(); x.stroke();
        x.fillRect(40, 12, 7, 70); x.strokeRect(40, 12, 7, 70);
        x.beginPath(); x.moveTo(47, 12); x.quadraticCurveTo(76, 26, 64, 54); x.quadraticCurveTo(66, 34, 47, 30); x.closePath(); x.fill(); x.stroke();
        return c;
    }

    // ================================================================== rama de las insignias y medalla

    var GUIRNALDA = { x: 360, y: 2, w: 880, h: 176 };
    var RANURA_X = [150, 343, 537, 730];
    var ICONOS = ["hoja", "flor", "casa", "nota"];
    var GEMA = { hoja: ["#d3f9d8", "#40c057", "#2b8a3e"], flor: ["#ffdeeb", "#f06595", "#a61e4d"], casa: ["#d0ebff", "#339af0", "#1864ab"], nota: ["#e5dbff", "#845ef7", "#5f3dc4"] };
    function cuerdaY(px) { var u = (px - 440) / 410; return 30 + 30 * (1 - u * u); }
    var RANURAS = RANURA_X.map(function (rx) { return { x: GUIRNALDA.x + rx, y: GUIRNALDA.y + cuerdaY(rx) + 62 }; });

    /** Rama mágica que cruza arriba con cuatro esferas de cristal colgadas (vacías: dejan ver la silueta de su insignia). */
    function pGuirnalda() {
        var c = lienzo(GUIRNALDA.w, GUIRNALDA.h), x = c.getContext("2d");
        sembrar(151);
        x.lineCap = "round";
        // rama: dos hebras que se trenzan
        x.strokeStyle = "#4a2c5e"; x.lineWidth = 12; x.beginPath(); for (var t = 8; t <= 872; t += 4) { var y = cuerdaY(t); if (t === 8) x.moveTo(t, y); else x.lineTo(t, y); } x.stroke();
        x.strokeStyle = "#9c6fae"; x.lineWidth = 5; x.beginPath(); for (var s = 8; s <= 872; s += 4) { var y2 = cuerdaY(s) + Math.sin(s / 18) * 4; if (s === 8) x.moveTo(s, y2); else x.lineTo(s, y2); } x.stroke();
        // hojas y lucecitas a lo largo de la rama
        for (var h = 20; h < 870; h += 26) {
            if (RANURA_X.some(function (rx) { return Math.abs(rx - h) < 22; })) continue;
            var hy = cuerdaY(h), arriba = (h / 26) % 2 < 1;
            x.save(); x.translate(h, hy); x.rotate(arriba ? -0.6 : 0.7);
            x.fillStyle = lin(x, 0, -10, 0, 10, [[0, arriba ? "#96f2d7" : "#ffdeeb"], [1, arriba ? "#12b886" : "#e64980"]]);
            x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(12, arriba ? -14 : 14, 26, 0); x.quadraticCurveTo(12, arriba ? 6 : -6, 0, 0); x.fill();
            x.restore();
            if (h % 3 === 0) { x.fillStyle = rad(x, h + 8, hy + 12, 0, 10, [[0, "rgba(255,249,219,1)"], [1, "rgba(255,224,102,0)"]]); circulo(x, h + 8, hy + 12, 10); x.fill(); }
        }
        // cuatro esferas de cristal
        RANURA_X.forEach(function (rx, i) {
            var ry = cuerdaY(rx) + 62, cl = GEMA[ICONOS[i]];
            x.strokeStyle = "#12b886"; x.lineWidth = 4; x.beginPath(); x.moveTo(rx, cuerdaY(rx)); x.quadraticCurveTo(rx + 8, ry - 40, rx, ry - 48); x.stroke();
            x.fillStyle = "rgba(40,20,80,0.22)"; circulo(x, rx + 3, ry + 6, 48); x.fill();
            x.fillStyle = rad(x, rx - 14, ry - 16, 4, 52, [[0, "rgba(255,255,255,0.9)"], [0.35, "rgba(240,235,255,0.55)"], [1, "rgba(177,151,252,0.55)"]]); circulo(x, rx, ry, 46); x.fill();
            x.strokeStyle = cl[1]; x.lineWidth = 4; x.stroke();
            x.strokeStyle = "rgba(255,255,255,0.7)"; x.lineWidth = 2; circulo(x, rx, ry, 40); x.stroke();
            x.save(); x.globalAlpha = 0.28; iconoMedalla(x, ICONOS[i], rx, ry); x.restore();
            // tapita dorada
            x.fillStyle = lin(x, rx - 14, 0, rx + 14, 0, [[0, "#e67700"], [0.5, "#ffe066"], [1, "#e67700"]]); redondo(x, rx - 14, ry - 54, 28, 12, 4); x.fill();
            brillo(x, rx - 18, ry - 20, 14, 6, -0.6, 0.85);
        });
        return c;
    }
    /** Insignia: flor de cristal con pétalos dorados y una gema del color de la actividad con su ícono. Lienzo 130 × 130. */
    function pMedalla(icono) {
        var c = lienzo(130, 130), x = c.getContext("2d"), cx = 65, cy = 65, cl = GEMA[icono] || ["#fff3bf", "#fcc419", "#e67700"];
        x.fillStyle = "rgba(40,20,80,0.25)"; circulo(x, cx + 3, cy + 5, 52); x.fill();
        for (var k = 0; k < 8; k++) {
            var a = k * Math.PI / 4;
            x.save(); x.translate(cx, cy); x.rotate(a);
            x.fillStyle = lin(x, 0, -60, 0, -20, [[0, "#fff3bf"], [1, "#f59f00"]]); elipse(x, 0, -40, 16, 22); x.fill();
            x.strokeStyle = "#b35c00"; x.lineWidth = 2; x.stroke();
            x.restore();
        }
        x.fillStyle = rad(x, cx - 12, cy - 14, 3, 44, [[0, cl[0]], [0.55, cl[1]], [1, cl[2]]]); circulo(x, cx, cy, 36); x.fill();
        x.strokeStyle = "#fff9db"; x.lineWidth = 4; x.stroke();
        x.save(); x.scale(0.82, 0.82); iconoMedalla(x, icono, cx / 0.82, cy / 0.82); x.restore();
        brillo(x, cx - 14, cy - 18, 12, 5, -0.6, 0.85);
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
        } else if (icono === "hoja") {
            x.fillStyle = oro; x.beginPath(); x.moveTo(0, -28); x.bezierCurveTo(30, -14, 26, 18, 0, 28); x.bezierCurveTo(-26, 18, -30, -14, 0, -28); x.closePath(); x.fill(); x.stroke();
            x.beginPath(); x.moveTo(0, -22); x.lineTo(0, 26); x.moveTo(0, 0); x.lineTo(12, -10); x.moveTo(0, 0); x.lineTo(-12, -10); x.moveTo(0, 12); x.lineTo(12, 2); x.moveTo(0, 12); x.lineTo(-12, 2); x.stroke();
        } else if (icono === "casa") {
            x.fillStyle = oro; poli(x, [-24, -2, 0, -26, 24, -2]); x.fill(); x.stroke();
            redondo(x, -18, -4, 36, 30, 4); x.fill(); x.stroke();
            x.fillStyle = "#b35c00"; x.beginPath(); x.moveTo(-7, 26); x.lineTo(-7, 12); x.arc(0, 12, 7, Math.PI, 0); x.lineTo(7, 26); x.closePath(); x.fill();
        } else if (icono === "nota") {
            x.fillStyle = oro; elipse(x, -8, 16, 12, 9, -0.4); x.fill(); x.stroke();
            x.fillRect(2, -24, 6, 42); x.strokeRect(2, -24, 6, 42);
            x.beginPath(); x.moveTo(8, -24); x.quadraticCurveTo(28, -14, 20, 4); x.quadraticCurveTo(20, -8, 8, -10); x.closePath(); x.fill(); x.stroke();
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
        fondo_hoja: pFondoHoja, fondo_arbusto: pFondoArbusto, fondo_casitas: pFondoCasitas, fondo_danza: pFondoDanza,
        sol: pSol, rayos: pRayos, nube: pNube, piedra: pPiedra, tronco: pTronco, copa: function () { return pCopa(0); }, copa2: function () { return pCopa(1); },
        arbusto: pArbusto, flor_roja: function () { return pFlor("#ff8fab", "#c2255c"); }, flor_amarilla: function () { return pFlor("#ffe066", "#f08c00"); },
        flor_morada: function () { return pFlor("#b197fc", "#6741d9"); }, flor_blanca: function () { return pFlor("#c5f6fa", "#15aabf"); },
        mariposa_a: function () { return pMariposa("#e64980", "#ffc9de"); }, mariposa_b: function () { return pMariposa("#1098ad", "#99e9f2"); },
        pajaro: pPajaro, hoja: pHoja, primer_plano: pPrimerPlano,
        cesta: pCesta,
        obj_manzana: pManzana, obj_pelota: pPelota, obj_carro: pCarro, obj_oso: pOso, globo: pGlobo,
        guirnalda: pGuirnalda, medalla: pMedalla,
        medalla_flor: function () { return pMedalla("flor"); },
        obj_muneca: pMuneca, obj_pato: pPato, obj_flor: pFlorObj, obj_cometa: pCometa, obj_tambor: pTambor, obj_gorra: pGorra, obj_cuchara: pCuchara, obj_zapato: pZapato,
        obj_dinosaurio: pDinosaurio, obj_conejo: pConejo, obj_guitarra: pGuitarra, obj_tren: pTren, obj_avion: pAvion, obj_tortuga: pTortuga,
        hoja_verde_roble: function () { return pHojaGigante("verde", "roble"); }, hoja_verde_arce: function () { return pHojaGigante("verde", "arce"); }, hoja_verde_larga: function () { return pHojaGigante("verde", "larga"); },
        hoja_lima_roble: function () { return pHojaGigante("lima", "roble"); }, hoja_lima_arce: function () { return pHojaGigante("lima", "arce"); }, hoja_lima_larga: function () { return pHojaGigante("lima", "larga"); },
        hoja_naranja_roble: function () { return pHojaGigante("naranja", "roble"); }, hoja_naranja_arce: function () { return pHojaGigante("naranja", "arce"); }, hoja_naranja_larga: function () { return pHojaGigante("naranja", "larga"); },
        hoja_roja_roble: function () { return pHojaGigante("roja", "roble"); }, hoja_roja_arce: function () { return pHojaGigante("roja", "arce"); }, hoja_roja_larga: function () { return pHojaGigante("roja", "larga"); },
        manta_rombos: pMantaRombos, arbusto_magico: pArbustoMagico, arbustito: pArbustito, flor_grande: pFlorGrande,
        casa_roja: function () { return pCasita("roja"); }, casa_azul: function () { return pCasita("azul"); }, casa_amarilla: function () { return pCasita("amarilla"); }, casa_morada: function () { return pCasita("morada"); },
        puerta: pPuerta, plaza: pPlaza, fuente: pFuente, buzon: pBuzon, banca: pBanca, hongo: pHongo,
        cortina: pCortina, tarima: pTarima, ficha: pFicha, flecha: pFlecha, flor_pad: pFlorPad, nota: pNota,
        medalla_hoja: function () { return pMedalla("hoja"); }, medalla_casa: function () { return pMedalla("casa"); }, medalla_nota: function () { return pMedalla("nota"); },
        tarjeta: pTarjeta, mano: pMano
    };

    global.GraficosParque = {
        claves: function () { return Object.keys(PINTORES); },
        lienzo: function (k) { if (!cache[k] && PINTORES[k]) cache[k] = PINTORES[k](); return cache[k]; },
        GUIRNALDA: GUIRNALDA,
        RANURAS: RANURAS,
        HORIZONTE: HORIZONTE
    };
})(typeof window !== "undefined" ? window : globalThis);
