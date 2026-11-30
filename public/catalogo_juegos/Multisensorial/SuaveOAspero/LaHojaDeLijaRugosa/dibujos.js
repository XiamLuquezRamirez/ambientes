/**
 * DibujosLaboratorio — dibujos de «El clasificador mágico: ¿suave o áspero?» (window.DibujosLaboratorio).
 *
 * Todo es SVG propio rasterizado UNA vez a <canvas> por preparar(); la escena los convierte en texturas de Phaser.
 * El laboratorio (escáner, cinta, tobogán de la suavidad, trampilla áspera, partículas) es el mismo dibujo del
 * clasificador del peluche (ElPelucheEsponjoso/dibujos.js); aquí se suman los cuatro retos: la hoja de lija y el
 * bloque de madera, la almohada de nube (hoyo, arrugas, plumas, globo y balancín), el tronco con su versión de
 * detalle para la lupa, la grúa y la placa, la bufanda tejida por tramos, la nieve y la palanca de la apertura.
 * Los demás objetos de cada reto vienen de objetos.js (window.ObjetosTextura) más gorro, pollito, piedra y coco
 * (del peluche) y las cuerdas del reto 4 (cinta de seda, soga y fique).
 */
(function (global) {
    "use strict";

    var cache = {};
    var listo = null;

    function svg(w, h, cuerpo, defs) {
        return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + " " + h + '" width="' + w + '" height="' + h + '">' +
            (defs ? "<defs>" + defs + "</defs>" : "") + cuerpo + "</svg>";
    }
    function azar(s) {
        s = s >>> 0;
        return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    }
    function f1(n) { return (Math.round(n * 10) / 10).toString(); }
    function lin(id, c0, c1, horizontal) {
        return '<linearGradient id="' + id + '" x1="0" y1="0" x2="' + (horizontal ? 1 : 0) + '" y2="' + (horizontal ? 0 : 1) + '">' +
            '<stop offset="0" stop-color="' + c0 + '"/><stop offset="1" stop-color="' + c1 + '"/></linearGradient>';
    }
    function rad(id, c0, c1, cx, cy) {
        return '<radialGradient id="' + id + '" cx="' + (cx || 0.38) + '" cy="' + (cy || 0.32) + '" r="0.75"><stop offset="0" stop-color="' + c0 + '"/><stop offset="1" stop-color="' + c1 + '"/></radialGradient>';
    }
    function nube(cx, cy, s, fill, stroke) {
        var c = '<g fill="' + fill + '"' + (stroke ? ' stroke="' + stroke + '" stroke-width="3"' : "") + ">";
        [[-1.1, 0.25, 0.62], [-0.45, -0.25, 0.78], [0.35, -0.3, 0.72], [1.05, 0.2, 0.6], [0, 0.3, 0.75]].forEach(function (p) {
            c += '<circle cx="' + f1(cx + p[0] * s) + '" cy="' + f1(cy + p[1] * s) + '" r="' + f1(p[2] * s) + '"/>';
        });
        return c + "</g>";
    }

    // ================================================================== partículas (blancas, se tiñen)

    function mota() {
        return svg(32, 32, '<circle cx="16" cy="16" r="15" fill="#fff" opacity="0.3"/><circle cx="16" cy="16" r="10" fill="#fff" opacity="0.65"/><circle cx="16" cy="16" r="6" fill="#fff"/>');
    }
    function chispa() {
        return svg(32, 32, '<path d="M16 0 L19 13 L32 16 L19 19 L16 32 L13 19 L0 16 L13 13 Z" fill="#fff"/>');
    }
    function estrella() {
        var p = "";
        for (var i = 0; i < 10; i++) {
            var a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 7 : 16;
            p += (i ? " L" : "M") + f1(17 + Math.cos(a) * r) + " " + f1(17 + Math.sin(a) * r);
        }
        return svg(34, 34, '<path d="' + p + ' Z" fill="#fff" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>');
    }
    function pelusa() {
        var r = azar(7), c = '<g fill="#fff">';
        for (var i = 0; i < 9; i++) c += '<circle cx="' + f1(20 + (r() - 0.5) * 18) + '" cy="' + f1(20 + (r() - 0.5) * 18) + '" r="' + f1(5 + r() * 5) + '" opacity="0.8"/>';
        return svg(40, 40, c + "</g>");
    }
    function nubecita() { return svg(60, 40, nube(30, 22, 12, "#fff")); }
    function roca() {
        return svg(24, 20, '<path d="M2 12 L6 3 L15 1 L22 7 L21 16 L11 19 L4 17 Z" fill="#fff" stroke="#fff" stroke-width="1"/>');
    }
    function burbuja() {
        return svg(24, 24, '<circle cx="12" cy="12" r="10" fill="#fff" fill-opacity="0.18" stroke="#fff" stroke-width="2.4"/><circle cx="8" cy="8" r="3" fill="#fff"/>');
    }
    function corazon() {
        return svg(32, 30, '<path d="M16 28 C 4 19 0 13 0 8 C 0 3 4 0 8 0 C 12 0 15 3 16 6 C 17 3 20 0 24 0 C 28 0 32 3 32 8 C 32 13 28 19 16 28 Z" fill="#fff"/>');
    }
    function confeti() { return svg(14, 20, '<rect x="1" y="1" width="12" height="18" rx="3" fill="#fff"/>'); }
    function anillo() { return svg(120, 120, '<circle cx="60" cy="60" r="54" fill="none" stroke="#fff" stroke-width="8"/>'); }
    function halo() {
        var defs = '<radialGradient id="h" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff" stop-opacity="0.9"/><stop offset="0.55" stop-color="#fff" stop-opacity="0.35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>';
        return svg(200, 200, '<circle cx="100" cy="100" r="100" fill="url(#h)"/>', defs);
    }
    function sombra() {
        var defs = '<radialGradient id="s" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#2b1a3e" stop-opacity="0.45"/><stop offset="1" stop-color="#2b1a3e" stop-opacity="0"/></radialGradient>';
        return svg(200, 60, '<ellipse cx="100" cy="30" rx="100" ry="30" fill="url(#s)"/>', defs);
    }

    // ================================================================== escáner sensorial

    /** Arco del escáner (520 × 330): marco lila con remaches, ventanas de luz y la base del cristal. */
    function arco() {
        var defs = lin("ar", "#d0bfff", "#7048e8") + lin("ari", "#3b2f7a", "#1f1650") + lin("arb", "#e5dbff", "#9775fa");
        var c = "";
        // interior oscuro con rejilla
        c += '<path d="M70 330 L70 150 Q 70 46 260 46 Q 450 46 450 150 L450 330 Z" fill="url(#ari)" opacity="0.88"/>';
        c += '<g stroke="#5f3dc4" stroke-width="2" opacity="0.5">';
        for (var x = 90; x < 440; x += 30) c += '<line x1="' + x + '" y1="70" x2="' + x + '" y2="330"/>';
        for (var y = 90; y < 330; y += 30) c += '<line x1="72" y1="' + y + '" x2="448" y2="' + y + '"/>';
        c += "</g>";
        // marco grueso
        c += '<path d="M24 330 L24 150 Q 24 6 260 6 Q 496 6 496 150 L496 330 L450 330 L450 150 Q 450 46 260 46 Q 70 46 70 150 L70 330 Z" fill="url(#ar)" stroke="#3b2a8a" stroke-width="5" stroke-linejoin="round"/>';
        c += '<path d="M36 320 L36 152 Q 36 20 260 18" fill="none" stroke="#f3f0ff" stroke-width="5" opacity="0.6" stroke-linecap="round"/>';
        // remaches
        for (var k = 0; k <= 12; k++) {
            var a = Math.PI + k * Math.PI / 12;
            var rx = 260 + Math.cos(a) * 213, ry = 150 + Math.sin(a) * 122;
            if (ry > 150) continue;
            c += '<circle cx="' + f1(rx) + '" cy="' + f1(ry) + '" r="5" fill="url(#arb)" stroke="#3b2a8a" stroke-width="2"/>';
        }
        [190, 250, 310].forEach(function (y) {
            c += '<circle cx="47" cy="' + y + '" r="5" fill="url(#arb)" stroke="#3b2a8a" stroke-width="2"/><circle cx="473" cy="' + y + '" r="5" fill="url(#arb)" stroke="#3b2a8a" stroke-width="2"/>';
        });
        // soporte del cristal arriba
        c += '<path d="M220 10 L300 10 L290 -2 L230 -2 Z" fill="#5f3dc4"/>';
        return svg(520, 330, c, defs);
    }

    /** Plataforma de exploración (360 × 80): base acolchada con anillo de luz. */
    function plataforma() {
        var defs = lin("pl1", "#f3f0ff", "#b197fc") + lin("pl2", "#7950f2", "#4c2fa8");
        var c = '<ellipse cx="180" cy="58" rx="170" ry="20" fill="url(#pl2)" stroke="#2f1d7a" stroke-width="4"/>';
        c += '<rect x="10" y="30" width="340" height="28" fill="url(#pl2)"/>';
        c += '<ellipse cx="180" cy="30" rx="170" ry="22" fill="url(#pl1)" stroke="#2f1d7a" stroke-width="4"/>';
        c += '<ellipse cx="180" cy="30" rx="120" ry="13" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="10 8" opacity="0.8"/>';
        [40, 110, 250, 320].forEach(function (x) { c += '<circle cx="' + x + '" cy="48" r="5" fill="#ffd43b" stroke="#2f1d7a" stroke-width="2"/>'; });
        return svg(360, 80, c, defs);
    }

    /** Cepillo redondo (130 × 130) visto de frente: cerdas radiales rosadas alrededor de un buje. */
    function cepilloRueda() {
        var defs = rad("cb", "#fff", "#adb5bd", 0.4, 0.35);
        var r = azar(31), c = "";
        c += '<circle cx="65" cy="65" r="62" fill="#e599f7" opacity="0.35"/>';
        c += '<g stroke-linecap="round">';
        for (var i = 0; i < 64; i++) {
            var a = i * Math.PI * 2 / 64 + r() * 0.05, l = 54 + r() * 8;
            var col = ["#f783ac", "#e599f7", "#faa2c1", "#da77f2"][i % 4];
            c += '<line x1="' + f1(65 + Math.cos(a) * 22) + '" y1="' + f1(65 + Math.sin(a) * 22) + '" x2="' + f1(65 + Math.cos(a) * l) + '" y2="' + f1(65 + Math.sin(a) * l) + '" stroke="' + col + '" stroke-width="5"/>';
        }
        c += "</g>";
        c += '<circle cx="65" cy="65" r="24" fill="url(#cb)" stroke="#495057" stroke-width="4"/>';
        c += '<path d="M65 45 L65 85 M45 65 L85 65" stroke="#495057" stroke-width="5" stroke-linecap="round"/>';
        c += '<circle cx="65" cy="65" r="7" fill="#fab005" stroke="#495057" stroke-width="3"/>';
        return svg(130, 130, c, defs);
    }

    /** Rodillo suave: rueda esponjosa rosada (100 × 100). */
    function rodilloSuave() {
        var defs = rad("rs", "#ffdeeb", "#f06595", 0.4, 0.35);
        var c = "";
        for (var i = 0; i < 10; i++) {
            var a = i * Math.PI / 5;
            c += '<circle cx="' + f1(50 + Math.cos(a) * 34) + '" cy="' + f1(50 + Math.sin(a) * 34) + '" r="15" fill="url(#rs)" stroke="#c2255c" stroke-width="2.5"/>';
        }
        c += '<circle cx="50" cy="50" r="34" fill="url(#rs)"/>';
        c += '<circle cx="50" cy="50" r="12" fill="#fff0f6" stroke="#c2255c" stroke-width="3"/><circle cx="50" cy="38" r="4" fill="#fff" opacity="0.8"/>';
        return svg(100, 100, c, defs);
    }

    /** Rodillo rugoso: rueda verde con protuberancias (100 × 100). */
    function rodilloRugoso() {
        var defs = rad("rr", "#b2f2bb", "#2b8a3e", 0.4, 0.35);
        var r = azar(17), c = "";
        var p = "";
        for (var i = 0; i < 24; i++) {
            var a = i * Math.PI / 12, rr = i % 2 ? 36 : 46;
            p += (i ? " L" : "M") + f1(50 + Math.cos(a) * rr) + " " + f1(50 + Math.sin(a) * rr);
        }
        c += '<path d="' + p + ' Z" fill="url(#rr)" stroke="#1b5e2a" stroke-width="3" stroke-linejoin="round"/>';
        for (var k = 0; k < 26; k++) {
            var a2 = r() * Math.PI * 2, d = 14 + r() * 18;
            c += '<circle cx="' + f1(50 + Math.cos(a2) * d) + '" cy="' + f1(50 + Math.sin(a2) * d) + '" r="' + f1(2 + r() * 2.5) + '" fill="#1b5e2a" opacity="0.7"/>';
        }
        c += '<circle cx="50" cy="50" r="10" fill="#d3f9d8" stroke="#1b5e2a" stroke-width="3"/>';
        return svg(100, 100, c, defs);
    }

    /** Panel sensorial (300 × 96): ventana suave (nube rosa) y ventana áspera (roca verde) con la escala de la aguja. */
    function panel() {
        var defs = lin("pa", "#495057", "#212529") + lin("pv", "#f8f9fa", "#dee2e6");
        var c = '<rect x="4" y="4" width="292" height="88" rx="22" fill="url(#pa)" stroke="#000" stroke-width="4"/>';
        c += '<rect x="14" y="14" width="80" height="68" rx="14" fill="#5c1a3a" stroke="#f783ac" stroke-width="3"/>';
        c += '<rect x="206" y="14" width="80" height="68" rx="14" fill="#123d1d" stroke="#51cf66" stroke-width="3"/>';
        c += '<path d="M106 78 A 44 44 0 0 1 194 78" fill="none" stroke="url(#pv)" stroke-width="12"/>';
        c += '<path d="M106 78 A 44 44 0 0 1 150 34" fill="none" stroke="#f783ac" stroke-width="6"/>';
        c += '<path d="M150 34 A 44 44 0 0 1 194 78" fill="none" stroke="#51cf66" stroke-width="6"/>';
        return svg(300, 96, c, defs);
    }
    /** Ícono de la ventana suave (nube con carita) y de la áspera (roca con relieves): 70 × 56, se encienden. */
    function iconoSuave() {
        return svg(70, 56, nube(35, 32, 13, "#fff0f6", "#f783ac") + '<path d="M28 32 q3 3 6 0 M38 32 q3 3 6 0" stroke="#d6336c" stroke-width="2.5" fill="none" stroke-linecap="round"/>');
    }
    function iconoAspero() {
        var c = '<path d="M8 46 L14 22 L28 10 L46 12 L60 26 L62 46 Z" fill="#8ce99a" stroke="#2b8a3e" stroke-width="3" stroke-linejoin="round"/>';
        [[22, 30], [34, 22], [46, 32], [30, 40], [50, 42], [18, 40]].forEach(function (p) { c += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3.2" fill="#2b8a3e"/>'; });
        return svg(70, 56, c);
    }

    /** Cristal de la máquina (90 × 110): se ilumina al clasificar bien. */
    function cristal() {
        var defs = lin("cr", "#e5dbff", "#845ef7") + lin("cr2", "#ffffff", "#b197fc");
        var c = '<path d="M45 4 L80 36 L64 100 L26 100 L10 36 Z" fill="url(#cr)" stroke="#5f3dc4" stroke-width="4" stroke-linejoin="round"/>';
        c += '<path d="M45 4 L56 36 L45 100 L34 36 Z" fill="url(#cr2)" opacity="0.7"/><path d="M10 36 L80 36" stroke="#5f3dc4" stroke-width="3"/>';
        return svg(90, 110, c, defs);
    }

    function engranaje(dientes) {
        var defs = rad("en", "#f1f3f5", "#868e96", 0.4, 0.35);
        var n = dientes || 10, p = "";
        for (var i = 0; i < n * 2; i++) {
            var a0 = i * Math.PI / n, r = i % 2 ? 44 : 56;
            p += (i ? " L" : "M") + f1(60 + Math.cos(a0 - 0.12) * r) + " " + f1(60 + Math.sin(a0 - 0.12) * r) + " L" + f1(60 + Math.cos(a0 + 0.12) * r) + " " + f1(60 + Math.sin(a0 + 0.12) * r);
        }
        var c = '<path d="' + p + ' Z" fill="url(#en)" stroke="#495057" stroke-width="4" stroke-linejoin="round"/>';
        c += '<circle cx="60" cy="60" r="18" fill="#dee2e6" stroke="#495057" stroke-width="4"/><circle cx="60" cy="60" r="6" fill="#495057"/>';
        return svg(120, 120, c, defs);
    }

    // ================================================================== cinta transportadora

    /** Tramo de la banda (64 × 40) que se repite y avanza. */
    function banda() {
        var c = '<rect width="64" height="40" fill="#3d3a5c"/>';
        c += '<rect y="0" width="64" height="6" fill="#57537d"/>';
        c += '<path d="M4 8 L28 8 L34 20 L28 32 L4 32 L10 20 Z" fill="#4a4670" stroke="#2b2846" stroke-width="2"/>';
        c += '<path d="M36 8 L60 8 L66 20 L60 32 L36 32 L42 20 Z" fill="#4a4670" stroke="#2b2846" stroke-width="2"/>';
        c += '<rect y="34" width="64" height="6" fill="#26233d"/>';
        return svg(64, 40, c);
    }
    function rodilloCinta() {
        var defs = rad("rc", "#ffe8cc", "#e8590c", 0.4, 0.35);
        var c = '<circle cx="30" cy="30" r="28" fill="url(#rc)" stroke="#7a2e00" stroke-width="4"/>';
        for (var i = 0; i < 6; i++) {
            var a = i * Math.PI / 3;
            c += '<line x1="30" y1="30" x2="' + f1(30 + Math.cos(a) * 22) + '" y2="' + f1(30 + Math.sin(a) * 22) + '" stroke="#7a2e00" stroke-width="4" stroke-linecap="round"/>';
        }
        c += '<circle cx="30" cy="30" r="7" fill="#fff4e6" stroke="#7a2e00" stroke-width="3"/>';
        return svg(60, 60, c, defs);
    }
    /** Pantalla auxiliar (340 × 96) colgada con cables. */
    function pantalla() {
        var defs = lin("pn", "#5c7cfa", "#364fc7") + lin("pv", "#0b1d3a", "#173a6b");
        var c = '<path d="M80 0 L96 18 M260 0 L244 18" stroke="#495057" stroke-width="5"/>';
        c += '<rect x="6" y="16" width="328" height="76" rx="20" fill="url(#pn)" stroke="#1c2a6e" stroke-width="5"/>';
        c += '<rect x="20" y="26" width="300" height="56" rx="12" fill="url(#pv)" stroke="#91a7ff" stroke-width="3"/>';
        c += '<path d="M28 32 L120 32" stroke="#fff" stroke-width="3" opacity="0.18" stroke-linecap="round"/>';
        [16, 324].forEach(function (x) { c += '<circle cx="' + x + '" cy="54" r="5" fill="#ffd43b" stroke="#1c2a6e" stroke-width="2"/>'; });
        return svg(340, 96, c, defs);
    }

    // ================================================================== tobogán de la suavidad (diseño 340 × 260, centro 170,130)

    /**
     * Puntos del tobogán en coordenadas locales (origen en el centro del dibujo): boca del embudo, rampa
     * (curva cúbica), cojín de nube al final y camita esponjosa. La escena anima el objeto por estos puntos.
     */
    var TOBOGAN = {
        w: 340, h: 260,
        boca: { x: 62, y: -86, rx: 82, ry: 26 },
        rampa: [{ x: 50, y: -58 }, { x: 0, y: -20 }, { x: -70, y: 0 }, { x: -122, y: 52 }],
        cojin: { x: -118, y: 80 },
        cama: { x: 58, y: 84 }
    };
    function tl(x, y) { return f1(x + 170) + " " + f1(y + 130); }

    function tobogan() {
        var T = TOBOGAN;
        var defs = lin("tp", "#ffdeeb", "#f06595") + lin("tr", "#fff0f6", "#faa2c1") + rad("tn", "#ffffff", "#ffd6e7", 0.4, 0.3) +
            lin("tc", "#fcc2d7", "#e64980") + rad("tb", "#2b0f1f", "#7a2350", 0.5, 0.5);
        var c = "";
        // piso de nubes
        c += nube(170, 236, 34, "#ffe3ee", "#f8a5c2") + nube(70, 240, 24, "#fff0f6", "#f8a5c2") + nube(276, 240, 26, "#fff0f6", "#f8a5c2");
        // columna acolchada que sostiene el embudo
        c += '<path d="M' + tl(34, -70) + " L" + tl(30, 84) + " Q " + tl(62, 98) + " " + tl(94, 84) + " L" + tl(90, -70) + ' Z" fill="url(#tc)" stroke="#a61e4d" stroke-width="4"/>';
        [-40, -10, 20, 50].forEach(function (y) { c += '<path d="M' + tl(34, y) + " Q " + tl(62, y + 8) + " " + tl(90, y) + '" fill="none" stroke="#a61e4d" stroke-width="2" stroke-dasharray="5 4" opacity="0.6"/>'; });
        // camita esponjosa (nube con almohada)
        c += nube(170 + T.cama.x, 130 + T.cama.y + 6, 30, "url(#tn)", "#f06595");
        c += '<ellipse cx="' + (170 + T.cama.x + 34) + '" cy="' + (130 + T.cama.y - 10) + '" rx="22" ry="12" fill="#fff" stroke="#f06595" stroke-width="3"/>';
        // rampa: tubo rosa con bordes acolchados
        var r = T.rampa;
        var d = "M" + tl(r[0].x, r[0].y) + " C " + tl(r[1].x, r[1].y) + " " + tl(r[2].x, r[2].y) + " " + tl(r[3].x, r[3].y);
        c += '<path d="' + d + '" fill="none" stroke="#a61e4d" stroke-width="50" stroke-linecap="round"/>';
        c += '<path d="' + d + '" fill="none" stroke="url(#tp)" stroke-width="42" stroke-linecap="round"/>';
        c += '<path d="' + d + '" fill="none" stroke="url(#tr)" stroke-width="20" stroke-linecap="round"/>';
        c += '<path d="' + d + '" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="2 14" stroke-linecap="round" opacity="0.9"/>';
        // cojín de nube al final de la rampa
        c += nube(170 + T.cojin.x, 130 + T.cojin.y, 26, "url(#tn)", "#f06595");
        // embudo (mitad de atrás): boca oscura
        var b = T.boca;
        c += '<ellipse cx="' + (170 + b.x) + '" cy="' + (130 + b.y) + '" rx="' + b.rx + '" ry="' + b.ry + '" fill="url(#tb)" stroke="#a61e4d" stroke-width="4"/>';
        c += '<path d="M' + tl(b.x - b.rx, b.y) + " Q " + tl(b.x - b.rx + 30, b.y + 52) + " " + tl(b.x - 22, b.y + 34) + " L" + tl(b.x + 22, b.y + 34) + " Q " + tl(b.x + b.rx - 30, b.y + 52) + " " + tl(b.x + b.rx, b.y) +
            " A " + b.rx + " " + b.ry + " 0 0 1 " + tl(b.x - b.rx, b.y) + ' Z" fill="url(#tp)" stroke="#a61e4d" stroke-width="4"/>';
        return svg(T.w, T.h, c, defs);
    }

    /** Labio delantero del embudo con nubecitas (va encima del objeto que entra). */
    function toboganLabio() {
        var T = TOBOGAN, b = T.boca;
        var defs = lin("tl", "#ffdeeb", "#f783ac");
        var c = '<path d="M' + tl(b.x - b.rx, b.y) + " A " + b.rx + " " + b.ry + " 0 0 0 " + tl(b.x + b.rx, b.y) + " L" + tl(b.x + b.rx - 8, b.y + 14) + " A " + (b.rx - 8) + " " + (b.ry - 2) + " 0 0 1 " + tl(b.x - b.rx + 8, b.y + 14) + ' Z" fill="url(#tl)" stroke="#a61e4d" stroke-width="4" stroke-linejoin="round"/>';
        for (var i = 0; i < 6; i++) {
            var a = Math.PI * (0.12 + i * 0.152);
            c += '<circle cx="' + f1(170 + b.x + Math.cos(a) * b.rx) + '" cy="' + f1(130 + b.y + Math.sin(a) * b.ry + 4) + '" r="12" fill="#fff" stroke="#f783ac" stroke-width="2.5"/>';
        }
        return svg(T.w, T.h, c, defs);
    }

    // ================================================================== trampilla áspera (diseño 300 × 250, centro 150,125)

    var TRAMPILLA = { w: 300, h: 250, boca: { x: 0, y: -64, rx: 112, ry: 22 }, bisagra: { x: -112, y: -70 }, ancho: 228 };

    function trampilla() {
        var defs = lin("tv", "#8ce99a", "#2b8a3e") + lin("tv2", "#69db7c", "#1b5e2a") + lin("tz", "#a9764a", "#5c3a1e") + rad("tbo", "#06210d", "#123d1d", 0.5, 0.5);
        var r = azar(41), c = "";
        c += '<ellipse cx="150" cy="238" rx="140" ry="12" fill="#10301a" opacity="0.3"/>';
        // caja con bordes irregulares
        var top = "M24 66";
        for (var x = 24; x <= 276; x += 18) top += " L" + x + " " + f1(58 + r() * 14);
        c += '<path d="' + top + ' L284 120 L272 232 L28 232 L16 120 Z" fill="url(#tv)" stroke="#1b4d2a" stroke-width="5" stroke-linejoin="round"/>';
        // corteza: vetas verticales
        c += '<g fill="none" stroke="#1b5e2a" stroke-width="4" stroke-linecap="round" opacity="0.55">';
        for (var i = 0; i < 9; i++) {
            var vx = 44 + i * 26 + r() * 8, d = "M" + f1(vx) + " 82";
            for (var k = 1; k <= 4; k++) d += " L" + f1(vx + (r() - 0.5) * 12) + " " + f1(82 + k * 36);
            c += '<path d="' + d + '"/>';
        }
        c += "</g>";
        // piedras incrustadas
        [[60, 196, 22], [126, 210, 16], [210, 200, 24], [250, 150, 14], [44, 140, 13], [174, 160, 12]].forEach(function (p) {
            c += '<path d="M' + (p[0] - p[2]) + " " + p[1] + " L" + f1(p[0] - p[2] * 0.4) + " " + f1(p[1] - p[2] * 0.9) + " L" + f1(p[0] + p[2] * 0.6) + " " + f1(p[1] - p[2] * 0.8) + " L" + (p[0] + p[2]) + " " + f1(p[1] + p[2] * 0.2) + " L" + f1(p[0] + p[2] * 0.3) + " " + f1(p[1] + p[2] * 0.8) + " L" + f1(p[0] - p[2] * 0.7) + " " + f1(p[1] + p[2] * 0.6) + ' Z" fill="#adb5bd" stroke="#495057" stroke-width="3" stroke-linejoin="round"/>';
            for (var j = 0; j < 4; j++) c += '<circle cx="' + f1(p[0] + (r() - 0.5) * p[2]) + '" cy="' + f1(p[1] + (r() - 0.5) * p[2] * 0.8) + '" r="2" fill="#495057"/>';
        });
        // relieves (puntitos) por toda la caja
        c += '<g fill="#1b4d2a" opacity="0.5">';
        for (var q = 0; q < 80; q++) c += '<circle cx="' + f1(30 + r() * 240) + '" cy="' + f1(86 + r() * 140) + '" r="' + f1(1.5 + r() * 2) + '"/>';
        c += "</g>";
        // boca oscura
        c += '<ellipse cx="150" cy="61" rx="112" ry="22" fill="url(#tbo)" stroke="#1b4d2a" stroke-width="4"/>';
        // bisagra
        c += '<rect x="28" y="50" width="20" height="24" rx="5" fill="#495057" stroke="#212529" stroke-width="3"/>';
        return svg(TRAMPILLA.w, TRAMPILLA.h, c, defs);
    }

    /** Tapa de la trampilla (240 × 44): tablón de madera rugosa con pernos; gira desde la izquierda. */
    function tapa() {
        var defs = lin("tz", "#c08552", "#7a4b28");
        var r = azar(53);
        var c = '<path d="M4 10 L236 6 L238 34 L6 38 Z" fill="url(#tz)" stroke="#4e2a12" stroke-width="4" stroke-linejoin="round"/>';
        c += '<g stroke="#4e2a12" stroke-width="2" fill="none" opacity="0.6">';
        for (var i = 0; i < 5; i++) c += '<path d="M10 ' + (14 + i * 5) + " Q 120 " + f1(10 + i * 5 + r() * 6) + " 232 " + (12 + i * 5) + '"/>';
        c += "</g>";
        [20, 120, 220].forEach(function (x) { c += '<circle cx="' + x + '" cy="22" r="5" fill="#868e96" stroke="#212529" stroke-width="2"/>'; });
        c += '<path d="M200 8 L214 2 L222 8" fill="#7a4b28" stroke="#4e2a12" stroke-width="2"/>';
        return svg(240, 44, c, defs);
    }

    function piedrita() {
        var defs = lin("pd", "#ced4da", "#868e96");
        return svg(48, 36, '<path d="M4 26 L10 8 L26 3 L42 10 L45 26 L30 33 L12 32 Z" fill="url(#pd)" stroke="#495057" stroke-width="3" stroke-linejoin="round"/><circle cx="20" cy="18" r="2.5" fill="#495057"/><circle cx="32" cy="22" r="2" fill="#495057"/>', defs);
    }

    // ================================================================== insignia del final (260 × 320)

    function insignia() {
        var defs = rad("me", "#fff3bf", "#f08c00", 0.4, 0.35) + lin("ci1", "#ff8cc6", "#d6336c") + lin("ci2", "#8ce99a", "#2b8a3e");
        var c = '<path d="M70 0 L120 120 L84 150 L40 20 Z" fill="url(#ci1)" stroke="#a61e4d" stroke-width="4"/>';
        c += '<path d="M190 0 L140 120 L176 150 L220 20 Z" fill="url(#ci2)" stroke="#1b5e2a" stroke-width="4"/>';
        var p = "";
        for (var i = 0; i < 32; i++) {
            var a = i * Math.PI / 16, r = i % 2 ? 98 : 110;
            p += (i ? " L" : "M") + f1(130 + Math.cos(a) * r) + " " + f1(200 + Math.sin(a) * r);
        }
        c += '<path d="' + p + ' Z" fill="url(#me)" stroke="#b35900" stroke-width="5" stroke-linejoin="round"/>';
        c += '<circle cx="130" cy="200" r="80" fill="#fff9db" stroke="#e67700" stroke-width="5"/>';
        c += '<clipPath id="izq"><rect x="40" y="110" width="90" height="180"/></clipPath><clipPath id="der"><rect x="130" y="110" width="90" height="180"/></clipPath>';
        c += '<circle cx="130" cy="200" r="72" fill="#ffdeeb" clip-path="url(#izq)"/><circle cx="130" cy="200" r="72" fill="#b2f2bb" clip-path="url(#der)"/>';
        c += nube(102, 204, 15, "#fff", "#f06595");
        c += '<path d="M138 222 L146 186 L168 176 L186 194 L184 222 Z" fill="#8ce99a" stroke="#2b8a3e" stroke-width="3" stroke-linejoin="round"/>';
        [[154, 200], [168, 192], [172, 210], [158, 214]].forEach(function (q) { c += '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="3" fill="#2b8a3e"/>'; });
        c += '<path d="M130 130 L130 270" stroke="#e67700" stroke-width="4"/>';
        c += '<path d="M96 150 q 10 -16 30 -18" stroke="#fff" stroke-width="6" fill="none" opacity="0.7" stroke-linecap="round"/>';
        return svg(260, 320, c, defs);
    }


    // ================================================================== reto 1: la hoja de lija y el bloque de madera

    /** Hoja de lija marrón (300 × 220): granos de varios tonos, borde de papel y una esquina doblada. */
    var LIJA = { w: 300, h: 220, mx: 132, my: 92 };
    function lija() {
        var defs = lin("lj", "#c08a52", "#8a5a2b") + lin("ljb", "#f8ecd4", "#d9c29a");
        var r = azar(301), c = "";
        c += '<path d="M14 18 L250 10 L288 50 L284 206 L16 210 Z" fill="#5c3a1e" opacity="0.25" transform="translate(4 6)"/>';
        c += '<path d="M14 14 L250 8 L288 48 L284 204 L16 208 Z" fill="url(#lj)" stroke="#5c3a1e" stroke-width="5" stroke-linejoin="round"/>';
        var cols = ["#6b4420", "#e8c28f", "#8a5a2b", "#d9a46a", "#4e2f14", "#f3d9ad"];
        c += "<g>";
        for (var i = 0; i < 900; i++) {
            var x = 22 + r() * 258, y = 20 + r() * 182;
            if (x > 240 && y < 52 && (x - 240) > (y - 12)) continue;
            c += '<circle cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + f1(0.9 + r() * 1.9) + '" fill="' + cols[Math.floor(r() * cols.length)] + '"/>';
        }
        c += "</g>";
        // brillo de granos (puntos de luz)
        c += '<g fill="#fff" opacity="0.55">';
        for (var k = 0; k < 60; k++) c += '<circle cx="' + f1(24 + r() * 250) + '" cy="' + f1(24 + r() * 176) + '" r="0.9"/>';
        c += "</g>";
        // esquina doblada (dorso de papel)
        c += '<path d="M250 8 L288 48 L246 50 Z" fill="url(#ljb)" stroke="#5c3a1e" stroke-width="4" stroke-linejoin="round"/>';
        c += '<path d="M252 16 L278 44" stroke="#c9a46a" stroke-width="2"/>';
        // borde con relieve
        c += '<path d="M22 22 L240 16" stroke="#fff" stroke-width="3" opacity="0.25" stroke-linecap="round"/>';
        return svg(LIJA.w, LIJA.h, c, defs);
    }

    /** Bloque de madera rugoso y pulido (220 × 130, mismo contorno): la lija lo pule en el acierto. */
    function bloqueContorno(rugoso, r) {
        if (!rugoso) return "M16 34 Q 16 22 30 22 L190 22 Q 204 22 204 34 L204 108 Q 204 118 192 118 L28 118 Q 16 118 16 108 Z";
        var d = "M16 34";
        for (var x = 16; x <= 204; x += 12) d += " L" + x + " " + f1(18 + r() * 10);
        d += " L206 70 L202 116";
        for (var x2 = 196; x2 >= 16; x2 -= 14) d += " L" + x2 + " " + f1(114 + r() * 7);
        return d + " L12 72 Z";
    }
    function bloque(rugoso) {
        var defs = rugoso ? lin("bq", "#a0693a", "#6b4420") : lin("bq", "#f3c48a", "#c98a4b");
        var r = azar(rugoso ? 811 : 812), c = "";
        c += '<ellipse cx="110" cy="122" rx="104" ry="8" fill="#2b1a0e" opacity="0.25"/>';
        c += '<path d="' + bloqueContorno(rugoso, r) + '" fill="url(#bq)" stroke="#4e2a12" stroke-width="5" stroke-linejoin="round"/>';
        if (rugoso) {
            c += '<g stroke="#3d2210" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.75">';
            for (var i = 0; i < 12; i++) {
                var y = 34 + r() * 74, x = 24 + r() * 150;
                c += '<path d="M' + f1(x) + " " + f1(y) + " l" + f1(10 + r() * 14) + " " + f1((r() - 0.5) * 10) + " l" + f1(8 + r() * 10) + " " + f1((r() - 0.5) * 8) + '"/>';
            }
            c += "</g>";
            c += '<g fill="#3d2210" opacity="0.6">';
            for (var k = 0; k < 120; k++) c += '<circle cx="' + f1(24 + r() * 172) + '" cy="' + f1(30 + r() * 80) + '" r="' + f1(1 + r() * 2.2) + '"/>';
            c += "</g>";
            c += '<g fill="#d9a46a" opacity="0.7">';
            for (var q = 0; q < 50; q++) c += '<circle cx="' + f1(24 + r() * 172) + '" cy="' + f1(30 + r() * 80) + '" r="' + f1(0.8 + r() * 1.4) + '"/>';
            c += "</g>";
            // astillas que sobresalen
            [[40, 22], [96, 18], [160, 21], [204, 60]].forEach(function (p) { c += '<path d="M' + p[0] + " " + p[1] + " l6 -12 l5 12 Z" + '" fill="#8a5a2b" stroke="#4e2a12" stroke-width="2"/>'; });
            c += '<ellipse cx="140" cy="76" rx="14" ry="9" fill="#4e2a12" opacity="0.8"/>';
        } else {
            c += '<g stroke="#a8662e" stroke-width="2.5" fill="none" opacity="0.6">';
            for (var j = 0; j < 6; j++) c += '<path d="M22 ' + (36 + j * 13) + " Q 80 " + f1(30 + j * 13 + r() * 8) + " 120 " + (38 + j * 13) + " T 198 " + (36 + j * 13) + '"/>';
            c += "</g>";
            c += '<ellipse cx="140" cy="76" rx="13" ry="8" fill="none" stroke="#a8662e" stroke-width="3" opacity="0.7"/>';
            c += '<path d="M30 34 L180 30" stroke="#fff" stroke-width="8" opacity="0.55" stroke-linecap="round"/>';
            c += '<path d="M40 50 L120 48" stroke="#fff" stroke-width="4" opacity="0.35" stroke-linecap="round"/>';
        }
        return svg(220, 130, c, defs);
    }

    /** Viruta de madera rizada (blanca: se tiñe). */
    function viruta() {
        return svg(30, 22, '<path d="M3 16 Q 6 3 15 6 Q 24 9 20 15 Q 16 20 12 14 Q 10 10 15 10" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>');
    }

    /** Poste con foco (40 × 90): el foco lo pone la escena (mota teñida). */
    function poste() {
        var defs = lin("ps", "#adb5bd", "#495057", true);
        var c = '<rect x="16" y="26" width="8" height="60" rx="3" fill="url(#ps)" stroke="#212529" stroke-width="2"/>';
        c += '<rect x="6" y="80" width="28" height="9" rx="3" fill="#495057" stroke="#212529" stroke-width="2"/>';
        c += '<path d="M10 28 L30 28 L27 16 L13 16 Z" fill="#868e96" stroke="#212529" stroke-width="2"/>';
        c += '<circle cx="20" cy="10" r="9" fill="#e9ecef" stroke="#495057" stroke-width="2" opacity="0.7"/>';
        return svg(40, 90, c, defs);
    }

    // ================================================================== reto 2: la almohada de nube

    var ALMOHADA = {
        w: 320, h: 220,
        // puntos esponjosos escondidos (locales, origen en el centro)
        puntos: [{ x: -92, y: -36 }, { x: 0, y: -48 }, { x: 96, y: -30 }, { x: -60, y: 42 }, { x: 74, y: 44 }]
    };
    function almohadaGrande() {
        var defs = rad("ag", "#ffffff", "#ffd6e7", 0.42, 0.3) + lin("agb", "#ffdeeb", "#f783ac");
        var c = '<ellipse cx="160" cy="206" rx="126" ry="12" fill="#5c1a3a" opacity="0.18"/>';
        var contorno = "M40 52 Q 26 22 64 30 Q 160 12 256 30 Q 294 22 280 52 Q 300 110 280 168 Q 294 198 256 190 Q 160 208 64 190 Q 26 198 40 168 Q 20 110 40 52 Z";
        c += '<path d="' + contorno + '" fill="url(#ag)" stroke="#e64980" stroke-width="6" stroke-linejoin="round"/>';
        // ribete
        c += '<path d="' + contorno + '" fill="none" stroke="#fcc2d7" stroke-width="3" stroke-dasharray="8 7" transform="translate(160 110) scale(0.9) translate(-160 -110)"/>';
        // acolchado en rombos
        c += '<g stroke="#f8a5c2" stroke-width="2.5" stroke-dasharray="6 6" fill="none" opacity="0.85">';
        for (var i = -3; i <= 4; i++) {
            c += '<path d="M' + (60 + i * 46) + ' 40 L' + (60 + i * 46 + 110) + ' 180"/>';
            c += '<path d="M' + (60 + i * 46 + 110) + ' 40 L' + (60 + i * 46) + ' 180"/>';
        }
        c += "</g>";
        c += '<clipPath id="agc"><path d="' + contorno + '"/></clipPath>';
        // botones del acolchado
        [[106, 76], [214, 76], [160, 112], [106, 148], [214, 148]].forEach(function (p) { c += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="6" fill="#faa2c1" stroke="#e64980" stroke-width="2"/>'; });
        // brillo de la funda
        c += '<path d="M70 50 Q 120 38 168 42" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round" opacity="0.85"/>';
        c += '<path d="M232 168 Q 254 160 266 140" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" opacity="0.6"/>';
        // plumitas en las esquinas
        [[38, 40, -40], [282, 40, 40], [40, 180, -140], [280, 182, 140]].forEach(function (p) {
            c += '<g transform="translate(' + p[0] + " " + p[1] + ") rotate(" + p[2] + ')"><path d="M0 0 Q 6 -16 0 -30 Q -6 -16 0 0 Z" fill="#fff" stroke="#e599f7" stroke-width="2"/><path d="M0 -2 L0 -28" stroke="#e599f7" stroke-width="1.5"/></g>';
        });
        return svg(ALMOHADA.w, ALMOHADA.h, c, defs);
    }
    /** Hoyo que hace el dedo al hundir la almohada (sombra rosada sin borde). */
    function hoyo() {
        var defs = '<radialGradient id="ho" cx="0.5" cy="0.45" r="0.5"><stop offset="0" stop-color="#a61e4d" stop-opacity="0.78"/><stop offset="0.45" stop-color="#d6336c" stop-opacity="0.4"/><stop offset="1" stop-color="#f783ac" stop-opacity="0"/></radialGradient>';
        return svg(140, 100, '<ellipse cx="70" cy="50" rx="70" ry="50" fill="url(#ho)"/>', defs);
    }
    /** Arrugas alrededor del hoyo. */
    function arrugas() {
        var c = '<g fill="none" stroke="#c2255c" stroke-width="3.5" stroke-linecap="round" opacity="0.8">';
        for (var i = 0; i < 10; i++) {
            var a = i * Math.PI / 5, x0 = 90 + Math.cos(a) * 34, y0 = 60 + Math.sin(a) * 24, x1 = 90 + Math.cos(a + 0.15) * 70, y1 = 60 + Math.sin(a + 0.15) * 50;
            c += '<path d="M' + f1(x0) + " " + f1(y0) + " Q " + f1((x0 + x1) / 2 + Math.cos(a + 1.5) * 6) + " " + f1((y0 + y1) / 2 + Math.sin(a + 1.5) * 6) + " " + f1(x1) + " " + f1(y1) + '"/>';
        }
        return svg(180, 120, c + "</g>");
    }
    /** Pluma pequeña (blanca: se tiñe). */
    function plumita() {
        return svg(44, 22, '<path d="M2 11 Q 22 -2 42 11 Q 22 22 2 11 Z" fill="#fff"/><path d="M2 11 L42 11" stroke="#dee2e6" stroke-width="1.5"/>');
    }
    /** Globito con cuerda (para que la almohada baje flotando). */
    function globo() {
        var defs = rad("gl", "#ffdeeb", "#e64980", 0.38, 0.3);
        var c = '<path d="M40 92 Q 34 120 42 150 Q 48 170 40 190" fill="none" stroke="#868e96" stroke-width="2.5"/>';
        c += '<ellipse cx="40" cy="46" rx="34" ry="42" fill="url(#gl)" stroke="#a61e4d" stroke-width="4"/>';
        c += '<path d="M34 88 L46 88 L40 96 Z" fill="#e64980" stroke="#a61e4d" stroke-width="2"/>';
        c += '<ellipse cx="28" cy="30" rx="8" ry="13" fill="#fff" opacity="0.7"/>';
        return svg(80, 192, c, defs);
    }
    /** Botones grandes del balancín: suave (izquierda) y áspero (derecha). */
    function pad(suave) {
        var defs = suave ? rad("pdS", "#fff0f6", "#f06595", 0.4, 0.35) : rad("pdA", "#ebfbee", "#2f9e44", 0.4, 0.35);
        var c = '<circle cx="80" cy="80" r="74" fill="url(#' + (suave ? "pdS" : "pdA") + ')" stroke="' + (suave ? "#a61e4d" : "#1b5e2a") + '" stroke-width="6"/>';
        c += '<circle cx="80" cy="80" r="62" fill="none" stroke="#fff" stroke-width="3" opacity="0.6" stroke-dasharray="6 8"/>';
        if (suave) {
            c += '<path d="M38 80 L70 52 L70 68 L112 68 L112 92 L70 92 L70 108 Z" fill="#fff" stroke="#a61e4d" stroke-width="4" stroke-linejoin="round"/>';
            c += nube(96, 122, 11, "#fff", "#e64980");
        } else {
            c += '<path d="M122 80 L90 52 L90 68 L48 68 L48 92 L90 92 L90 108 Z" fill="#fff" stroke="#1b5e2a" stroke-width="4" stroke-linejoin="round"/>';
            c += '<path d="M52 132 L58 114 L72 108 L86 116 L88 132 Z" fill="#8ce99a" stroke="#1b5e2a" stroke-width="3" stroke-linejoin="round"/>';
        }
        return svg(160, 160, c, defs);
    }
    /** Bandeja del balancín (400 × 50). */
    function bandeja() {
        var defs = lin("bd", "#d0bfff", "#7048e8");
        var c = '<rect x="6" y="10" width="388" height="26" rx="13" fill="url(#bd)" stroke="#3b2a8a" stroke-width="5"/>';
        c += '<rect x="20" y="15" width="360" height="6" rx="3" fill="#fff" opacity="0.5"/>';
        [40, 120, 200, 280, 360].forEach(function (x) { c += '<circle cx="' + x + '" cy="28" r="4" fill="#ffd43b" stroke="#3b2a8a" stroke-width="2"/>'; });
        return svg(400, 46, c, defs);
    }
    function pivote() {
        var c = '<path d="M30 4 L56 58 L4 58 Z" fill="#7950f2" stroke="#3b2a8a" stroke-width="5" stroke-linejoin="round"/><circle cx="30" cy="12" r="8" fill="#ffd43b" stroke="#3b2a8a" stroke-width="3"/>';
        return svg(60, 62, c);
    }

    // ================================================================== reto 3: el tronco, la lupa y la grúa

    /** Tronco de lado (360 × 220, centro 180,110) con zonas escondidas para la lupa (locales). */
    var TRONCO = {
        w: 360, h: 220,
        zonas: [
            { id: "grieta", x: -48, y: -26, r: 62 },
            { id: "nudo", x: 74, y: 22, r: 60 },
            { id: "hormiga", x: -104, y: 40, r: 60 },
            { id: "granos", x: 112, y: -44, r: 58 }
        ]
    };
    function tronco(detalle) {
        var defs = lin("tk", "#9c6b3f", "#4e2f14") + rad("tkc", "#f3d9ad", "#c08a52", 0.5, 0.5);
        var r = azar(detalle ? 433 : 431), c = "";
        c += '<ellipse cx="180" cy="206" rx="160" ry="12" fill="#2b1a0e" opacity="0.25"/>';
        // cuerpo
        c += '<path d="M60 30 L320 30 Q 344 110 320 190 L60 190 Z" fill="url(#tk)" stroke="#2b1708" stroke-width="5" stroke-linejoin="round"/>';
        c += '<clipPath id="tkcl"><path d="M60 30 L320 30 Q 344 110 320 190 L60 190 Z"/></clipPath><g clip-path="url(#tkcl)">';
        // grietas de la corteza (a lo largo)
        var n = detalle ? 16 : 11;
        for (var i = 0; i < n; i++) {
            var y = 38 + i * (150 / n) + r() * 6, d = "M" + f1(60 + r() * 20) + " " + f1(y);
            for (var x = 80; x < 340; x += 22) d += " L" + x + " " + f1(y + (r() - 0.5) * 10);
            c += '<path d="' + d + '" fill="none" stroke="#2b1708" stroke-width="' + (detalle ? 5 : 4) + '" stroke-linecap="round" opacity="0.85"/>';
            if (detalle) c += '<path d="' + d + '" fill="none" stroke="#c08a52" stroke-width="1.6" transform="translate(0 4)" opacity="0.7"/>';
        }
        // placas de corteza en relieve
        for (var p = 0; p < (detalle ? 40 : 22); p++) {
            var px = 74 + r() * 240, py = 40 + r() * 140, w = 14 + r() * 26;
            c += '<path d="M' + f1(px) + " " + f1(py) + " l" + f1(w) + " " + f1((r() - 0.5) * 4) + " l" + f1(-3) + " 9 l" + f1(-w + 2) + ' 1 Z" fill="#7a4b28" stroke="#2b1708" stroke-width="1.5" opacity="0.8"/>';
        }
        // granos
        c += '<g fill="#2b1708">';
        for (var g = 0; g < (detalle ? 260 : 120); g++) c += '<circle cx="' + f1(64 + r() * 260) + '" cy="' + f1(34 + r() * 152) + '" r="' + f1(0.8 + r() * (detalle ? 2.4 : 1.8)) + '"/>';
        c += "</g>";
        if (detalle) {
            c += '<g fill="#e8c28f" opacity="0.8">';
            for (var h = 0; h < 120; h++) c += '<circle cx="' + f1(64 + r() * 260) + '" cy="' + f1(34 + r() * 152) + '" r="' + f1(0.6 + r() * 1.2) + '"/>';
            c += "</g>";
        }
        c += "</g>";
        // grieta grande (zona «grieta»)
        var Z = TRONCO.zonas;
        var gz = Z[0];
        c += '<path d="M' + (180 + gz.x - 50) + " " + (110 + gz.y - 6) + " L" + (180 + gz.x - 20) + " " + (110 + gz.y + 4) + " L" + (180 + gz.x + 6) + " " + (110 + gz.y - 8) + " L" + (180 + gz.x + 34) + " " + (110 + gz.y + 6) + " L" + (180 + gz.x + 52) + " " + (110 + gz.y - 2) +
            '" fill="none" stroke="#1a0d04" stroke-width="' + (detalle ? 11 : 8) + '" stroke-linecap="round" stroke-linejoin="round"/>';
        // nudo
        var nz = Z[1];
        c += '<ellipse cx="' + (180 + nz.x) + '" cy="' + (110 + nz.y) + '" rx="22" ry="15" fill="#4e2a12" stroke="#1a0d04" stroke-width="4"/>';
        c += '<ellipse cx="' + (180 + nz.x) + '" cy="' + (110 + nz.y) + '" rx="12" ry="7" fill="none" stroke="#c08a52" stroke-width="2.5"/>';
        if (detalle) c += '<ellipse cx="' + (180 + nz.x) + '" cy="' + (110 + nz.y) + '" rx="5" ry="3" fill="#1a0d04"/>';
        // granos grandes (zona «granos»)
        var bz = Z[3];
        for (var b = 0; b < (detalle ? 16 : 9); b++) {
            var bx = 180 + bz.x + (r() - 0.5) * 60, by = 110 + bz.y + (r() - 0.5) * 34, br = 3 + r() * (detalle ? 5 : 3);
            c += '<circle cx="' + f1(bx) + '" cy="' + f1(by) + '" r="' + f1(br) + '" fill="#a0693a" stroke="#2b1708" stroke-width="2"/>';
            if (detalle) c += '<circle cx="' + f1(bx - br * 0.3) + '" cy="' + f1(by - br * 0.3) + '" r="' + f1(br * 0.35) + '" fill="#f3d9ad"/>';
        }
        // musgo
        [[110, 172, 26], [262, 40, 22], [300, 168, 16]].forEach(function (m) {
            c += '<g fill="#5c940d" opacity="0.9">';
            for (var k = 0; k < (detalle ? 14 : 8); k++) c += '<circle cx="' + f1(m[0] + (r() - 0.5) * m[2] * 1.6) + '" cy="' + f1(m[1] + (r() - 0.5) * m[2] * 0.6) + '" r="' + f1(4 + r() * 6) + '"/>';
            c += "</g>";
        });
        // corte del tronco (izquierda): anillos
        c += '<ellipse cx="60" cy="110" rx="34" ry="80" fill="url(#tkc)" stroke="#2b1708" stroke-width="5"/>';
        c += '<g fill="none" stroke="#a8662e" stroke-width="2.5">';
        for (var a = 1; a <= 5; a++) c += '<ellipse cx="60" cy="110" rx="' + (34 - a * 6) + '" ry="' + (80 - a * 14) + '"/>';
        c += "</g>";
        c += '<path d="M60 110 L76 60 M60 110 L44 168" stroke="#7a4b28" stroke-width="2"/>';
        return svg(TRONCO.w, TRONCO.h, c, defs);
    }
    function hormiga() {
        var c = '<g fill="#212529"><ellipse cx="8" cy="14" rx="7" ry="5.5"/><ellipse cx="20" cy="14" rx="5" ry="4.5"/><circle cx="30" cy="12" r="5"/></g>';
        c += '<g stroke="#212529" stroke-width="2" stroke-linecap="round"><path d="M14 16 L8 25 M18 17 L18 26 M22 16 L28 25 M14 12 L8 4 M22 12 L28 4"/><path d="M33 8 L38 2 M31 7 L33 0"/></g>';
        c += '<circle cx="31" cy="11" r="1.6" fill="#fff"/>';
        return svg(40, 28, c);
    }
    /** Lupa (240 × 240): aro de radio 82 centrado en (100,100) y mango hacia abajo a la derecha. */
    var LUPA = { w: 240, h: 240, cx: 100, cy: 100, r: 82 };
    function lupa() {
        var defs = lin("lm", "#ffd43b", "#e67700") + lin("la", "#e9ecef", "#868e96");
        var c = '<path d="M160 160 L222 222" stroke="#7a2e00" stroke-width="30" stroke-linecap="round"/>';
        c += '<path d="M160 160 L222 222" stroke="url(#lm)" stroke-width="22" stroke-linecap="round"/>';
        c += '<circle cx="100" cy="100" r="82" fill="none" stroke="#343a40" stroke-width="20"/>';
        c += '<circle cx="100" cy="100" r="82" fill="none" stroke="url(#la)" stroke-width="13"/>';
        c += '<path d="M44 66 A 66 66 0 0 1 86 32" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" opacity="0.8"/>';
        return svg(LUPA.w, LUPA.h, c, defs);
    }
    /** Grúa: carro (140 × 60) y las dos mitades de la pinza (50 × 80). */
    function gruaCarro() {
        var defs = lin("gc", "#ffe066", "#f59f00");
        var c = '<rect x="10" y="8" width="120" height="34" rx="10" fill="url(#gc)" stroke="#7a4a00" stroke-width="5"/>';
        c += '<path d="M24 20 L48 20 M92 20 L116 20" stroke="#212529" stroke-width="5" stroke-linecap="round"/>';
        c += '<circle cx="36" cy="46" r="10" fill="#495057" stroke="#212529" stroke-width="3"/><circle cx="104" cy="46" r="10" fill="#495057" stroke="#212529" stroke-width="3"/>';
        c += '<circle cx="70" cy="25" r="8" fill="#ff6b6b" stroke="#7a4a00" stroke-width="3"/>';
        return svg(140, 60, c, defs);
    }
    function pinza() {
        var defs = lin("pz", "#ced4da", "#495057", true);
        var c = '<path d="M30 4 L40 4 L40 30 Q 44 60 18 76 L10 70 Q 30 52 28 30 Z" fill="url(#pz)" stroke="#212529" stroke-width="4" stroke-linejoin="round"/>';
        return svg(50, 80, c, defs);
    }
    function gancho() {
        var c = '<rect x="18" y="2" width="44" height="22" rx="8" fill="#ffd43b" stroke="#7a4a00" stroke-width="4"/><circle cx="40" cy="13" r="5" fill="#7a4a00"/>';
        return svg(80, 26, c);
    }
    /** Placa de metal con la huella de la corteza (200 × 140). */
    function placa() {
        var defs = lin("pm", "#f1f3f5", "#adb5bd");
        var r = azar(97), c = '<rect x="6" y="6" width="188" height="128" rx="16" fill="url(#pm)" stroke="#495057" stroke-width="5"/>';
        c += '<rect x="20" y="20" width="160" height="100" rx="8" fill="#e9ecef" stroke="#868e96" stroke-width="2"/>';
        c += '<g stroke="#5c3a1e" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.85">';
        for (var i = 0; i < 7; i++) {
            var y = 30 + i * 13, d = "M26 " + y;
            for (var x = 40; x <= 176; x += 16) d += " L" + x + " " + f1(y + (r() - 0.5) * 8);
            c += '<path d="' + d + '"/>';
        }
        c += "</g>";
        c += '<g fill="#5c3a1e" opacity="0.7">';
        for (var k = 0; k < 70; k++) c += '<circle cx="' + f1(26 + r() * 150) + '" cy="' + f1(26 + r() * 90) + '" r="' + f1(1 + r() * 1.6) + '"/>';
        c += "</g>";
        [[16, 16], [184, 16], [16, 124], [184, 124]].forEach(function (p) { c += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="6" fill="#868e96" stroke="#343a40" stroke-width="2"/>'; });
        return svg(200, 140, c, defs);
    }
    function hojita() {
        return svg(28, 24, '<path d="M2 12 Q 12 -2 26 12 Q 12 26 2 12 Z" fill="#fff"/><path d="M2 12 L24 12" stroke="#dee2e6" stroke-width="1.5"/>');
    }

    // ================================================================== reto 4: la bufanda de lana

    /** Tramo de la bufanda tejida (40 × 56): dos colores que se alternan. */
    function bufSeg(a) {
        var base = a ? "#f783ac" : "#b197fc", punto = a ? "#ffdeeb" : "#e5dbff", borde = a ? "#a61e4d" : "#5f3dc4";
        var c = '<rect x="0" y="4" width="40" height="48" fill="' + base + '"/>';
        c += '<path d="M0 4 L40 4 M0 52 L40 52" stroke="' + borde + '" stroke-width="4"/>';
        c += '<g fill="none" stroke="' + punto + '" stroke-width="3" stroke-linecap="round">';
        for (var y = 12; y < 50; y += 12) for (var x = 4; x < 40; x += 12) c += '<path d="M' + x + " " + y + " l4 6 l4 -6" + '"/>';
        c += "</g>";
        return svg(40, 56, c);
    }
    function pompon(a) {
        var r = azar(a ? 5 : 6), c = "";
        var col = a ? ["#f783ac", "#faa2c1", "#e64980"] : ["#b197fc", "#d0bfff", "#845ef7"];
        for (var i = 0; i < 26; i++) {
            var ang = r() * 6.28, d = r() * 18;
            c += '<circle cx="' + f1(30 + Math.cos(ang) * d) + '" cy="' + f1(30 + Math.sin(ang) * d) + '" r="' + f1(7 + r() * 6) + '" fill="' + col[i % 3] + '"/>';
        }
        c += '<circle cx="24" cy="22" r="5" fill="#fff" opacity="0.6"/>';
        return svg(60, 60, c);
    }
    /** La bufanda enrollada como un bollito (para lanzarla). */
    function bufandaRollo() {
        var c = '<ellipse cx="100" cy="128" rx="78" ry="10" fill="#2b1a3e" opacity="0.2"/>';
        c += '<ellipse cx="100" cy="76" rx="84" ry="50" fill="#f783ac" stroke="#a61e4d" stroke-width="5"/>';
        c += '<g fill="none" stroke-width="12" stroke-linecap="round">';
        c += '<path d="M30 70 Q 100 20 170 70" stroke="#b197fc"/><path d="M26 92 Q 100 50 174 92" stroke="#f783ac"/><path d="M40 112 Q 100 84 160 112" stroke="#b197fc"/>';
        c += "</g>";
        c += '<g fill="none" stroke="#ffdeeb" stroke-width="3" stroke-linecap="round">';
        for (var x = 40; x < 170; x += 14) c += '<path d="M' + x + ' 74 l4 6 l4 -6"/>';
        c += "</g>";
        c += '<path d="M168 92 Q 196 110 186 140" stroke="#f783ac" stroke-width="22" fill="none" stroke-linecap="round"/>';
        c += '<path d="M168 92 Q 196 110 186 140" stroke="#a61e4d" stroke-width="3" fill="none" stroke-dasharray="4 8"/>';
        return svg(210, 150, c);
    }
    /** La bufanda puesta en el cuello de Zoe (para el DOM, encima del modelo 3D). */
    function bufandaCuello() {
        var c = '<path d="M14 30 Q 80 62 146 30 L150 48 Q 80 84 10 48 Z" fill="#f783ac" stroke="#a61e4d" stroke-width="4" stroke-linejoin="round"/>';
        c += '<path d="M20 40 Q 80 70 140 40" stroke="#b197fc" stroke-width="8" fill="none"/>';
        c += '<path d="M108 52 L118 120 L96 122 L92 56 Z" fill="#f783ac" stroke="#a61e4d" stroke-width="4" stroke-linejoin="round"/>';
        c += '<path d="M96 80 L114 80 M98 98 L116 98" stroke="#b197fc" stroke-width="7"/>';
        c += '<circle cx="107" cy="126" r="11" fill="#e64980"/><circle cx="102" cy="122" r="4" fill="#fff" opacity="0.6"/>';
        return svg(160, 140, c);
    }
    function cajaRegalo() {
        var defs = lin("cj", "#74c0fc", "#1c7ed6");
        var c = '<rect x="10" y="20" width="160" height="110" rx="10" fill="url(#cj)" stroke="#0b3d91" stroke-width="5"/>';
        c += '<rect x="78" y="20" width="24" height="110" fill="#ffd43b" stroke="#e67700" stroke-width="3"/>';
        c += '<g fill="#fff" opacity="0.6"><circle cx="40" cy="60" r="5"/><circle cx="140" cy="96" r="5"/><circle cx="46" cy="104" r="4"/><circle cx="134" cy="50" r="4"/></g>';
        return svg(180, 140, c, defs);
    }
    function cajaTapa() {
        var defs = lin("ct", "#a5d8ff", "#339af0");
        var c = '<rect x="4" y="22" width="182" height="34" rx="8" fill="url(#ct)" stroke="#0b3d91" stroke-width="5"/>';
        c += '<rect x="83" y="22" width="24" height="34" fill="#ffd43b" stroke="#e67700" stroke-width="3"/>';
        c += '<path d="M95 22 Q 60 -6 66 18 Q 74 26 95 22 Q 130 -6 124 18 Q 116 26 95 22 Z" fill="#ffd43b" stroke="#e67700" stroke-width="3"/>';
        return svg(190, 60, c, defs);
    }
    function copo() {
        var c = '<g stroke="#fff" stroke-width="2.6" stroke-linecap="round">';
        for (var i = 0; i < 3; i++) {
            var a = i * Math.PI / 3;
            c += '<line x1="' + f1(12 - Math.cos(a) * 10) + '" y1="' + f1(12 - Math.sin(a) * 10) + '" x2="' + f1(12 + Math.cos(a) * 10) + '" y2="' + f1(12 + Math.sin(a) * 10) + '"/>';
        }
        return svg(24, 24, c + '</g><circle cx="12" cy="12" r="3" fill="#fff"/>');
    }
    /** Máquina de nieve colgada en la pared (170 × 120). */
    function maquinaNieve() {
        var defs = lin("mn", "#e7f5ff", "#74c0fc");
        var c = '<path d="M40 8 L130 8" stroke="#495057" stroke-width="5"/><path d="M60 8 L60 22 M110 8 L110 22" stroke="#495057" stroke-width="5"/>';
        c += nube(85, 60, 30, "url(#mn)", "#1c7ed6");
        c += '<rect x="64" y="88" width="42" height="22" rx="6" fill="#339af0" stroke="#0b3d91" stroke-width="4"/>';
        c += '<circle cx="72" cy="58" r="5" fill="#0b3d91"/><circle cx="98" cy="58" r="5" fill="#0b3d91"/><path d="M76 72 q9 -6 18 0" stroke="#0b3d91" stroke-width="3" fill="none" stroke-linecap="round"/>';
        return svg(170, 120, c, defs);
    }
    function termometro() {
        var c = '<rect x="14" y="4" width="22" height="112" rx="11" fill="#f8f9fa" stroke="#495057" stroke-width="4"/>';
        c += '<circle cx="25" cy="118" r="18" fill="#f8f9fa" stroke="#495057" stroke-width="4"/>';
        [24, 44, 64, 84].forEach(function (y) { c += '<path d="M36 ' + y + ' L44 ' + y + '" stroke="#495057" stroke-width="3"/>'; });
        return svg(50, 140, c);
    }
    function sol() {
        var defs = rad("so", "#fff9db", "#fab005", 0.45, 0.4);
        var c = '<g stroke="#f59f00" stroke-width="8" stroke-linecap="round">';
        for (var i = 0; i < 12; i++) { var a = i * Math.PI / 6; c += '<line x1="' + f1(70 + Math.cos(a) * 44) + '" y1="' + f1(70 + Math.sin(a) * 44) + '" x2="' + f1(70 + Math.cos(a) * 62) + '" y2="' + f1(70 + Math.sin(a) * 62) + '"/>'; }
        c += '</g><circle cx="70" cy="70" r="38" fill="url(#so)" stroke="#e67700" stroke-width="4"/>';
        c += '<circle cx="58" cy="64" r="4" fill="#7a4a00"/><circle cx="82" cy="64" r="4" fill="#7a4a00"/><path d="M58 80 q12 10 24 0" stroke="#7a4a00" stroke-width="3.5" fill="none" stroke-linecap="round"/>';
        return svg(140, 140, c, defs);
    }

    // ================================================================== laboratorio: palanca y repisa

    function palancaBase() {
        var defs = lin("pb", "#868e96", "#343a40");
        var c = '<rect x="6" y="40" width="68" height="56" rx="10" fill="url(#pb)" stroke="#212529" stroke-width="4"/>';
        c += '<rect x="18" y="52" width="44" height="12" rx="6" fill="#212529"/>';
        c += '<circle cx="24" cy="80" r="5" fill="#51cf66"/><circle cx="40" cy="80" r="5" fill="#ffd43b"/><circle cx="56" cy="80" r="5" fill="#ff6b6b"/>';
        return svg(80, 100, c, defs);
    }
    function palancaMango() {
        var c = '<rect x="12" y="20" width="12" height="80" rx="6" fill="#adb5bd" stroke="#343a40" stroke-width="3"/>';
        c += '<circle cx="18" cy="16" r="14" fill="#ff6b6b" stroke="#a51111" stroke-width="4"/><circle cx="13" cy="11" r="4" fill="#fff" opacity="0.7"/>';
        return svg(36, 104, c);
    }
    /** Repisa de trofeos (230 × 36). */
    function repisa() {
        var defs = lin("rp", "#c08552", "#7a4b28");
        var c = '<rect x="4" y="6" width="222" height="16" rx="5" fill="url(#rp)" stroke="#4e2a12" stroke-width="4"/>';
        c += '<path d="M30 22 L42 34 M200 22 L188 34" stroke="#4e2a12" stroke-width="5" stroke-linecap="round"/>';
        return svg(230, 38, c, defs);
    }
    /** Ícono de visto bueno para la pantalla (blanco: se tiñe). */
    function visto() {
        return svg(80, 80, '<path d="M12 42 L32 62 L68 18" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>');
    }

    // ================================================================== objetos propios (240 × 240)

    function sombraObj() { return '<ellipse cx="120" cy="214" rx="86" ry="13" fill="#2b1a3e" opacity="0.22"/>'; }

    /** Gorro de lana con pompón y tejido acanalado. */
    function gorro() {
        var defs = lin("go", "#ff8787", "#e03131") + rad("gp", "#ffffff", "#ffd8a8", 0.4, 0.35);
        var c = sombraObj();
        c += '<path d="M44 168 Q 40 70 120 58 Q 200 70 196 168 Z" fill="url(#go)" stroke="#a51111" stroke-width="5" stroke-linejoin="round"/>';
        c += '<g stroke="#c92a2a" stroke-width="3" fill="none" opacity="0.7">';
        for (var x = 62; x < 190; x += 16) c += '<path d="M' + x + ' 160 Q ' + (x + 4) + ' 110 ' + (120 + (x - 120) * 0.5) + ' 70"/>';
        c += "</g>";
        c += '<rect x="34" y="156" width="172" height="44" rx="20" fill="#fff4e6" stroke="#a51111" stroke-width="5"/>';
        c += '<g stroke="#ffc078" stroke-width="4">';
        for (var k = 50; k < 200; k += 12) c += '<line x1="' + k + '" y1="164" x2="' + k + '" y2="192"/>';
        c += "</g>";
        var r = azar(61);
        c += '<circle cx="120" cy="50" r="30" fill="url(#gp)" stroke="#e8590c" stroke-width="4"/>';
        for (var i = 0; i < 14; i++) { var a = r() * 6.28; c += '<circle cx="' + f1(120 + Math.cos(a) * 26) + '" cy="' + f1(50 + Math.sin(a) * 26) + '" r="' + f1(5 + r() * 4) + '" fill="#fff"/>'; }
        return svg(240, 240, c, defs);
    }

    /** Pollito de peluche amarillo, redondo y afelpado. */
    function pollito() {
        var defs = rad("po", "#fff3bf", "#fab005", 0.4, 0.3);
        var c = sombraObj();
        c += '<ellipse cx="120" cy="140" rx="80" ry="72" fill="url(#po)" stroke="#e67700" stroke-width="5"/>';
        var r = azar(77);
        c += '<g fill="none" stroke="#f59f00" stroke-width="2.5" stroke-linecap="round" opacity="0.7">';
        for (var i = 0; i < 26; i++) {
            var a = r() * 6.28, d = 30 + r() * 40, x = 120 + Math.cos(a) * d, y = 140 + Math.sin(a) * d * 0.85;
            c += '<path d="M' + f1(x) + " " + f1(y) + " q 4 6 0 12" + '"/>';
        }
        c += "</g>";
        c += '<path d="M106 70 Q 110 46 120 60 Q 128 42 134 70" fill="#ffd43b" stroke="#e67700" stroke-width="4"/>';
        c += '<ellipse cx="56" cy="150" rx="18" ry="30" fill="#ffe066" stroke="#e67700" stroke-width="4" transform="rotate(20 56 150)"/>';
        c += '<ellipse cx="184" cy="150" rx="18" ry="30" fill="#ffe066" stroke="#e67700" stroke-width="4" transform="rotate(-20 184 150)"/>';
        [96, 144].forEach(function (x) { c += '<ellipse cx="' + x + '" cy="118" rx="9" ry="11" fill="#2b1a0e"/><circle cx="' + (x - 3) + '" cy="113" r="3.5" fill="#fff"/>'; });
        c += '<path d="M108 136 L132 136 L120 152 Z" fill="#ff922b" stroke="#d9480f" stroke-width="3" stroke-linejoin="round"/>';
        c += '<ellipse cx="82" cy="140" rx="10" ry="6" fill="#ff8fab" opacity="0.7"/><ellipse cx="158" cy="140" rx="10" ry="6" fill="#ff8fab" opacity="0.7"/>';
        c += '<path d="M96 208 l-8 10 M96 208 l0 12 M96 208 l8 10 M144 208 l-8 10 M144 208 l0 12 M144 208 l8 10" stroke="#e8590c" stroke-width="4" stroke-linecap="round"/>';
        return svg(240, 240, c, defs);
    }

    /** Piedra rugosa llena de bultos y grietas. */
    function piedra() {
        var defs = rad("pi", "#ced4da", "#5c636a", 0.38, 0.3);
        var r = azar(91), c = sombraObj();
        var d = "M40 160";
        for (var i = 0; i <= 16; i++) {
            var a = Math.PI + i * Math.PI * 2 / 16, rr = 78 + (r() - 0.5) * 22;
            d += " L" + f1(120 + Math.cos(a) * rr * 1.05) + " " + f1(136 + Math.sin(a) * rr * 0.82);
        }
        c += '<path d="' + d + ' Z" fill="url(#pi)" stroke="#343a40" stroke-width="5" stroke-linejoin="round"/>';
        for (var k = 0; k < 22; k++) {
            var x = 62 + r() * 116, y = 92 + r() * 90, rad2 = 4 + r() * 8;
            c += '<circle cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + f1(rad2) + '" fill="#868e96" stroke="#343a40" stroke-width="2"/>';
            c += '<circle cx="' + f1(x - rad2 * 0.3) + '" cy="' + f1(y - rad2 * 0.3) + '" r="' + f1(rad2 * 0.35) + '" fill="#dee2e6"/>';
        }
        c += '<path d="M80 120 l18 14 l-6 18 M150 104 l-10 22 l16 12" fill="none" stroke="#212529" stroke-width="3" stroke-linecap="round"/>';
        return svg(240, 240, c, defs);
    }

    /** Coco con su cáscara peluda y fibrosa (rasposa). */
    function coco() {
        var defs = rad("co", "#a87048", "#4a2a12", 0.4, 0.3);
        var r = azar(23), c = sombraObj();
        c += '<ellipse cx="120" cy="130" rx="84" ry="80" fill="url(#co)" stroke="#2b1708" stroke-width="5"/>';
        c += '<g stroke-linecap="round" fill="none">';
        for (var i = 0; i < 90; i++) {
            var a = r() * 6.28, d = r() * 74, x = 120 + Math.cos(a) * d, y = 130 + Math.sin(a) * d * 0.95;
            var ang = r() * 6.28, l = 8 + r() * 12;
            c += '<line x1="' + f1(x) + '" y1="' + f1(y) + '" x2="' + f1(x + Math.cos(ang) * l) + '" y2="' + f1(y + Math.sin(ang) * l) + '" stroke="' + (r() < 0.5 ? "#c08552" : "#2b1708") + '" stroke-width="' + f1(1.5 + r() * 2) + '"/>';
        }
        c += "</g>";
        [[100, 92], [132, 88], [116, 112]].forEach(function (q) { c += '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="9" fill="#2b1708"/>'; });
        return svg(240, 240, c, defs);
    }

    // ================================================================== reto 4: más cosas para estirar

    /** Tramo de cinta de seda (lisa y brillante). */
    function segSeda(a) {
        var base = a ? "#e599f7" : "#d0bfff", borde = a ? "#9c36b5" : "#7048e8";
        var c = '<rect x="0" y="10" width="40" height="36" fill="' + base + '"/>';
        c += '<path d="M0 10 L40 10 M0 46 L40 46" stroke="' + borde + '" stroke-width="3"/>';
        c += '<rect x="0" y="16" width="40" height="7" fill="#fff" opacity="0.55"/><rect x="0" y="34" width="40" height="3" fill="#fff" opacity="0.3"/>';
        return svg(40, 56, c);
    }
    /** Tramo de soga gruesa: hebras torcidas y pelitos que pican. */
    function segSoga(a) {
        var r = azar(a ? 71 : 72);
        var c = '<rect x="0" y="12" width="40" height="32" rx="4" fill="#b08150"/>';
        c += '<g stroke="#6b4420" stroke-width="4" fill="none">';
        for (var x = -16; x < 48; x += 12) c += '<path d="M' + x + ' 12 L' + (x + 16) + ' 44"/>';
        c += '</g><g stroke="#e0c08f" stroke-width="2" fill="none" opacity="0.8">';
        for (var x2 = -12; x2 < 48; x2 += 12) c += '<path d="M' + x2 + ' 14 L' + (x2 + 12) + ' 38"/>';
        c += '</g><g stroke="#8a5a2b" stroke-width="1.6" stroke-linecap="round">';
        for (var i = 0; i < 9; i++) { var px = r() * 40, arriba = r() < 0.5; c += '<path d="M' + f1(px) + ' ' + (arriba ? 13 : 43) + ' l' + f1((r() - 0.5) * 8) + ' ' + (arriba ? -8 : 8) + '"/>'; }
        c += '</g><path d="M0 12 L40 12 M0 44 L40 44" stroke="#4e2a12" stroke-width="3"/>';
        return svg(40, 56, c);
    }
    /** Tramo de cuerda de fique: fibras claras y erizadas. */
    function segFique(a) {
        var r = azar(a ? 81 : 82);
        var c = '<rect x="0" y="16" width="40" height="24" fill="#e9d8a6"/>';
        c += '<g stroke="#a68a4a" stroke-width="2.4" fill="none">';
        for (var y = 18; y < 40; y += 4) c += '<path d="M0 ' + y + ' L40 ' + f1(y + (r() - 0.5) * 3) + '"/>';
        c += '</g><g stroke="#c9a65a" stroke-width="1.6" stroke-linecap="round">';
        for (var i = 0; i < 14; i++) { var px = r() * 40, arriba = r() < 0.5; c += '<path d="M' + f1(px) + ' ' + (arriba ? 17 : 39) + ' l' + f1((r() - 0.5) * 10) + ' ' + f1((arriba ? -1 : 1) * (5 + r() * 8)) + '"/>'; }
        c += '</g><path d="M0 16 L40 16 M0 40 L40 40" stroke="#7a6230" stroke-width="2.5"/>';
        return svg(40, 56, c);
    }
    /** Puntas: moño de seda, nudo de soga y borla de fique. */
    function puntaSeda() {
        var c = '<path d="M30 30 L6 12 Q 2 30 6 48 Z" fill="#e599f7" stroke="#9c36b5" stroke-width="3" stroke-linejoin="round"/>';
        c += '<path d="M30 30 L54 12 Q 58 30 54 48 Z" fill="#e599f7" stroke="#9c36b5" stroke-width="3" stroke-linejoin="round"/>';
        c += '<circle cx="30" cy="30" r="9" fill="#cc5de8" stroke="#9c36b5" stroke-width="3"/><path d="M12 20 L22 26" stroke="#fff" stroke-width="3" opacity="0.6"/>';
        return svg(60, 60, c);
    }
    function nudoSoga() {
        var c = '<circle cx="30" cy="30" r="22" fill="#b08150" stroke="#4e2a12" stroke-width="4"/>';
        c += '<path d="M12 22 Q 30 40 48 22 M12 38 Q 30 20 48 38" stroke="#6b4420" stroke-width="5" fill="none"/>';
        c += '<g stroke="#8a5a2b" stroke-width="2" stroke-linecap="round"><path d="M10 14 l-5 -6 M50 14 l5 -6 M8 46 l-6 4 M52 46 l6 4 M30 6 l0 -6"/></g>';
        return svg(60, 60, c);
    }
    function borlaFique() {
        var c = '<rect x="20" y="6" width="20" height="14" rx="4" fill="#c9a65a" stroke="#7a6230" stroke-width="3"/>';
        c += '<g stroke="#d9bf7a" stroke-width="3" stroke-linecap="round">';
        for (var i = 0; i < 9; i++) c += '<path d="M' + (22 + i * 2) + ' 20 L' + (14 + i * 4) + ' 56"/>';
        c += '</g><g stroke="#a68a4a" stroke-width="1.6" stroke-linecap="round"><path d="M18 30 l-6 2 M42 34 l6 0 M20 46 l-6 4 M40 48 l6 4"/></g>';
        return svg(60, 60, c);
    }
    /** Cuerda enrollada como bollito (para lanzarla), con los colores de cada cuerda. */
    function rolloDe(c1, c2, borde, pelos) {
        var r = azar(5), c = '<ellipse cx="100" cy="128" rx="78" ry="10" fill="#2b1a3e" opacity="0.2"/>';
        c += '<ellipse cx="100" cy="76" rx="84" ry="50" fill="' + c1 + '" stroke="' + borde + '" stroke-width="5"/>';
        c += '<g fill="none" stroke-width="12" stroke-linecap="round">';
        c += '<path d="M30 70 Q 100 20 170 70" stroke="' + c2 + '"/><path d="M26 92 Q 100 50 174 92" stroke="' + c1 + '"/><path d="M40 112 Q 100 84 160 112" stroke="' + c2 + '"/>';
        c += "</g>";
        if (pelos) {
            c += '<g stroke="' + borde + '" stroke-width="2" stroke-linecap="round">';
            for (var i = 0; i < 26; i++) { var a = r() * 6.28, x = 100 + Math.cos(a) * 84, y = 76 + Math.sin(a) * 50; c += '<path d="M' + f1(x) + ' ' + f1(y) + ' l' + f1(Math.cos(a) * 9) + ' ' + f1(Math.sin(a) * 9) + '"/>'; }
            c += "</g>";
        } else c += '<path d="M44 52 Q 90 36 140 46" stroke="#fff" stroke-width="7" fill="none" opacity="0.6" stroke-linecap="round"/>';
        c += '<path d="M168 92 Q 196 110 186 140" stroke="' + c1 + '" stroke-width="22" fill="none" stroke-linecap="round"/>';
        return svg(210, 150, c);
    }

    // ================================================================== lista

    function lista() {
        return [
            ["mota", mota(), 1], ["chispa", chispa(), 1], ["estrella", estrella(), 1], ["pelusa", pelusa(), 1],
            ["nubecita", nubecita(), 1.2], ["roca", roca(), 1], ["burbuja", burbuja(), 1], ["corazon", corazon(), 1],
            ["confeti", confeti(), 1], ["anillo", anillo(), 1], ["halo", halo(), 1], ["sombra", sombra(), 1],
            ["arco", arco(), 1.2], ["plataforma", plataforma(), 1.2],
            ["panel", panel(), 1.4], ["iconoSuave", iconoSuave(), 1.6], ["iconoAspero", iconoAspero(), 1.6],
            ["cristal", cristal(), 1.4], ["engranaje", engranaje(10), 1.2], ["engranajeChico", engranaje(8), 1],
            ["banda", banda(), 1], ["rodilloCinta", rodilloCinta(), 1.4], ["pantalla", pantalla(), 1.4],
            ["tobogan", tobogan(), 1.4], ["toboganLabio", toboganLabio(), 1.4],
            ["trampilla", trampilla(), 1.4], ["tapa", tapa(), 1.4], ["piedrita", piedrita(), 1.4],
            ["insignia", insignia(), 1.4],
            ["lija", lija(), 1.5], ["bloqueRugoso", bloque(true), 1.5], ["bloquePulido", bloque(false), 1.5],
            ["viruta", viruta(), 1.2], ["poste", poste(), 1.4],
            ["almohada", almohadaGrande(), 1.5], ["hoyo", hoyo(), 1.4], ["arrugas", arrugas(), 1.4],
            ["plumita", plumita(), 1.2], ["globo", globo(), 1.4], ["padSuave", pad(true), 1.4], ["padAspero", pad(false), 1.4],
            ["bandeja", bandeja(), 1.4], ["pivote", pivote(), 1.4],
            ["tronco", tronco(false), 1.5], ["troncoDetalle", tronco(true), 3], ["hormiga", hormiga(), 1.6],
            ["lupa", lupa(), 1.4], ["gruaCarro", gruaCarro(), 1.4], ["pinza", pinza(), 1.4], ["gancho", gancho(), 1.4],
            ["placa", placa(), 1.4], ["hojita", hojita(), 1.2],
            ["bufSegA", bufSeg(true), 1.6], ["bufSegB", bufSeg(false), 1.6], ["pomponA", pompon(true), 1.5], ["pomponB", pompon(false), 1.5],
            ["bufandaRollo", bufandaRollo(), 1.5], ["cajaRegalo", cajaRegalo(), 1.4], ["cajaTapa", cajaTapa(), 1.4],
            ["copo", copo(), 1.2], ["maquinaNieve", maquinaNieve(), 1.4], ["termometro", termometro(), 1.4], ["sol", sol(), 1.4],
            ["palancaBase", palancaBase(), 1.4], ["palancaMango", palancaMango(), 1.4], ["repisa", repisa(), 1.4], ["visto", visto(), 1.2],
            ["obj-gorro", gorro(), 2], ["obj-pollito", pollito(), 2], ["obj-piedra", piedra(), 2], ["obj-coco", coco(), 2],
            ["segSedaA", segSeda(true), 1.6], ["segSedaB", segSeda(false), 1.6], ["segSogaA", segSoga(true), 1.6], ["segSogaB", segSoga(false), 1.6],
            ["segFiqueA", segFique(true), 1.6], ["segFiqueB", segFique(false), 1.6],
            ["puntaSeda", puntaSeda(), 1.5], ["nudoSoga", nudoSoga(), 1.5], ["borlaFique", borlaFique(), 1.5],
            ["rolloSeda", rolloDe("#e599f7", "#d0bfff", "#9c36b5", false), 1.5], ["rolloSoga", rolloDe("#b08150", "#8a5a2b", "#4e2a12", true), 1.5],
            ["rolloFique", rolloDe("#e9d8a6", "#c9a65a", "#7a6230", true), 1.5]
        ];
    }

    /** Lo que trae objetos.js (solo los objetos que este juego usa), con más detalle para la lupa. */
    var DE_OBJETOS = ["pluma", "pompon", "toalla", "lana", "conejo", "malvavisco", "corteza", "estropajo", "pina", "cepillo", "ladrillo", "piedraPomez", "seda", "rallador", "nuez"];
    function listaCompleta() {
        var otros = (global.ObjetosTextura && global.ObjetosTextura.lista ? global.ObjetosTextura.lista() : [])
            .filter(function (p) { return DE_OBJETOS.indexOf(p[0]) >= 0; })
            .map(function (p) { return ["obj-" + p[0], p[1], 2]; });
        return lista().concat(otros);
    }

    /** Íconos de los retos para el DOM (barra de progreso y bufanda de Zoe): data-URL SVG, sin lienzo. */
    var ICONOS = null;
    function iconos() {
        if (!ICONOS) {
            var url = function (s) { return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s); };
            ICONOS = { lija: url(lija()), almohada: url(almohadaGrande()), tronco: url(tronco(false)), bufanda: url(bufandaRollo()), bufandaCuello: url(bufandaCuello()) };
        }
        return ICONOS;
    }

    function rasterizar(clave, s, k) {
        return new Promise(function (resolve) {
            var img = new Image();
            var hecho = function (ok) {
                if (ok) {
                    var c = document.createElement("canvas");
                    c.width = Math.max(1, Math.round(img.width * k));
                    c.height = Math.max(1, Math.round(img.height * k));
                    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
                    c.__escala = k;
                    cache[clave] = c;
                }
                resolve(ok);
            };
            img.onload = function () { hecho(true); };
            img.onerror = function () { console.warn("[DibujosLaboratorio] no se pudo dibujar", clave); hecho(false); };
            img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s);
        });
    }

    function preparar() {
        if (!listo) listo = Promise.all(listaCompleta().map(function (p) { return rasterizar(p[0], p[1], p[2]); }));
        return listo;
    }

    global.DibujosLaboratorio = {
        preparar: preparar,
        lienzo: function (clave) { return cache[clave] || null; },
        claves: function () { return Object.keys(cache); },
        iconos: iconos,
        TOBOGAN: TOBOGAN,
        TRAMPILLA: TRAMPILLA,
        LIJA: LIJA,
        ALMOHADA: ALMOHADA,
        TRONCO: TRONCO,
        LUPA: LUPA
    };
})(typeof window !== "undefined" ? window : globalThis);
