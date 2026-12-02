/**
 * DibujosAnalisis — dibujos del «Laboratorio de Análisis y Discriminación Táctil» (window.DibujosAnalisis).
 *
 * Copia de los dibujos de «El clasificador mágico» (el oso de peluche por piezas con su mechón de pelo, partículas,
 * almohada, gorro, pollito, piedra, coco) más lo propio del laboratorio: la esponja, los cinco íconos de los módulos
 * (suave, áspero, liso, rugoso, esponjoso), la lupa de micro-relieve, el rodillo de plastilina, la prensa con su botón,
 * la cápsula empañada, el diploma y la campana de la cámara. Todo es SVG propio rasterizado UNA vez a <canvas> por
 * preparar(); además, patron(clase) da un lienzo 2D con el micro-relieve de cada cualidad (fibras, granos, brillo,
 * bultos o poros) para la lupa y las huellas del rodillo.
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

    // ================================================================== el oso de peluche por piezas (diseño 240 × 300, centro 120,160)

    var OSO = { w: 240, h: 300, cx: 120, cy: 160 };

    function osoCuerpo() {
        var defs = rad("ob", "#e9b27a", "#a8662e", 0.4, 0.3) + rad("ob2", "#f3c897", "#b8743a", 0.42, 0.34) + rad("pz", "#fff1dc", "#f0c99a", 0.45, 0.35) +
            lin("moño", "#ff8cc6", "#d6336c");
        var c = "";
        // piernas
        [[78, 262], [162, 262]].forEach(function (p) {
            c += '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="34" ry="28" fill="url(#ob)" stroke="#7a4519" stroke-width="4"/>';
            c += '<ellipse cx="' + p[0] + '" cy="' + (p[1] + 4) + '" rx="20" ry="15" fill="url(#pz)"/>';
            [[-9, -3], [0, -8], [9, -3]].forEach(function (d) { c += '<circle cx="' + (p[0] + d[0]) + '" cy="' + (p[1] + d[1] - 6) + '" r="4" fill="#e7a8a0"/>'; });
        });
        // cuerpo y barriga
        c += '<ellipse cx="120" cy="196" rx="74" ry="78" fill="url(#ob)" stroke="#7a4519" stroke-width="4"/>';
        c += '<ellipse cx="120" cy="208" rx="44" ry="50" fill="url(#pz)"/>';
        // brazos
        c += '<ellipse cx="44" cy="186" rx="26" ry="44" fill="url(#ob2)" stroke="#7a4519" stroke-width="4" transform="rotate(22 44 186)"/>';
        c += '<ellipse cx="196" cy="186" rx="26" ry="44" fill="url(#ob2)" stroke="#7a4519" stroke-width="4" transform="rotate(-22 196 186)"/>';
        c += '<ellipse cx="34" cy="218" rx="13" ry="11" fill="url(#pz)"/><ellipse cx="206" cy="218" rx="13" ry="11" fill="url(#pz)"/>';
        // cabeza
        c += '<circle cx="120" cy="88" r="66" fill="url(#ob2)" stroke="#7a4519" stroke-width="4"/>';
        c += '<ellipse cx="120" cy="112" rx="34" ry="26" fill="url(#pz)" stroke="#d9a06a" stroke-width="2"/>';
        // costura y moño
        c += '<path d="M120 150 L120 260" stroke="#8a5223" stroke-width="2" stroke-dasharray="5 5" opacity="0.5"/>';
        c += '<path d="M120 152 L88 136 Q 80 152 88 168 Z" fill="url(#moño)" stroke="#a61e4d" stroke-width="3" stroke-linejoin="round"/>';
        c += '<path d="M120 152 L152 136 Q 160 152 152 168 Z" fill="url(#moño)" stroke="#a61e4d" stroke-width="3" stroke-linejoin="round"/>';
        c += '<circle cx="120" cy="152" r="9" fill="#f06595" stroke="#a61e4d" stroke-width="3"/>';
        return svg(OSO.w, OSO.h, c, defs);
    }

    /** Cara: ojos, nariz, boca y cachetes. `feliz` = ojitos cerrados de risa. */
    function osoCara(feliz) {
        var c = "";
        if (feliz) {
            c += '<path d="M84 80 q 12 -14 24 0 M132 80 q 12 -14 24 0" fill="none" stroke="#2b1a0e" stroke-width="6" stroke-linecap="round"/>';
        } else {
            [96, 144].forEach(function (x) {
                c += '<ellipse cx="' + x + '" cy="78" rx="11" ry="13" fill="#2b1a0e"/><circle cx="' + (x - 4) + '" cy="72" r="4.5" fill="#fff"/><circle cx="' + (x + 4) + '" cy="83" r="2" fill="#fff"/>';
            });
        }
        c += '<ellipse cx="120" cy="102" rx="13" ry="9" fill="#3b2314"/><ellipse cx="116" cy="99" rx="4" ry="2.5" fill="#fff" opacity="0.7"/>';
        c += '<path d="M120 111 L120 118 M106 118 Q 120 ' + (feliz ? 134 : 128) + ' 134 118" fill="' + (feliz ? "#e8590c" : "none") + '" stroke="#3b2314" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>';
        c += '<ellipse cx="78" cy="104" rx="12" ry="8" fill="#ff8fab" opacity="0.65"/><ellipse cx="162" cy="104" rx="12" ry="8" fill="#ff8fab" opacity="0.65"/>';
        return svg(OSO.w, OSO.h, c);
    }

    function osoOreja() {
        var defs = rad("oo", "#e9b27a", "#a8662e", 0.4, 0.35) + rad("ooi", "#ffc9de", "#f783ac", 0.5, 0.45);
        return svg(70, 70, '<circle cx="35" cy="35" r="30" fill="url(#oo)" stroke="#7a4519" stroke-width="4"/><circle cx="35" cy="37" r="16" fill="url(#ooi)"/>', defs);
    }

    /** Mechón de pelo: tres hebras que salen de la base (abajo al centro) y se afinan; se tiñe en la escena. */
    function mechon() {
        var c = '<g fill="#fff" stroke="none">';
        c += '<path d="M6 40 Q 4 22 9 3 Q 12 22 12 40 Z" opacity="0.95"/>';
        c += '<path d="M11 40 Q 14 18 22 2 Q 20 22 17 40 Z"/>';
        c += '<path d="M2 40 Q 0 26 1 12 Q 6 24 8 40 Z" opacity="0.85"/>';
        return svg(24, 42, c + "</g>");
    }

    // ================================================================== bolsa misteriosa (240 × 240)

    function bolsa() {
        var defs = rad("bo", "#9be7ff", "#1c7ed6", 0.4, 0.35) + lin("ci", "#ff6b6b", "#c92a2a");
        var c = '<ellipse cx="120" cy="222" rx="80" ry="12" fill="#1b2a4a" opacity="0.25"/>';
        c += '<path d="M54 92 Q 30 150 44 196 Q 60 226 120 226 Q 180 226 196 196 Q 210 150 186 92 Q 160 72 120 74 Q 80 72 54 92 Z" fill="url(#bo)" stroke="#1864ab" stroke-width="5"/>';
        // cuello fruncido
        c += '<path d="M78 82 Q 92 50 84 26 Q 120 40 156 26 Q 148 50 162 82 Q 120 92 78 82 Z" fill="#74c0fc" stroke="#1864ab" stroke-width="4" stroke-linejoin="round"/>';
        c += '<path d="M96 38 L102 78 M120 42 L120 82 M144 38 L138 78" stroke="#1864ab" stroke-width="2.5" opacity="0.5"/>';
        // cinta roja con moño
        c += '<path d="M72 80 Q 120 98 168 80" fill="none" stroke="url(#ci)" stroke-width="12" stroke-linecap="round"/>';
        c += '<path d="M120 86 Q 92 62 86 92 Q 98 104 120 86 Z M120 86 Q 148 62 154 92 Q 142 104 120 86 Z" fill="#fa5252" stroke="#a51111" stroke-width="3"/>';
        c += '<circle cx="120" cy="86" r="7" fill="#e03131" stroke="#a51111" stroke-width="2.5"/>';
        // lunares de estrellas
        var r = azar(13);
        for (var i = 0; i < 9; i++) {
            var x = 64 + r() * 112, y = 116 + r() * 92;
            c += '<circle cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + f1(3 + r() * 3) + '" fill="#fff" opacity="0.55"/>';
        }
        // signo de pregunta en una etiqueta
        c += '<circle cx="120" cy="156" r="34" fill="#fff3bf" stroke="#f08c00" stroke-width="5"/>';
        c += '<text x="120" y="174" text-anchor="middle" font-family="Arial Rounded MT Bold, Arial" font-weight="bold" font-size="52" fill="#e8590c">?</text>';
        c += '<ellipse cx="84" cy="130" rx="10" ry="26" fill="#fff" opacity="0.35" transform="rotate(20 84 130)"/>';
        return svg(240, 240, c, defs);
    }

    // ================================================================== algodón (240 × 240; igual que en «Encuentra la textura»)

    function algodon() {
        var defs = '<radialGradient id="al" cx="0.4" cy="0.35" r="0.7"><stop offset="0" stop-color="#ffffff"/><stop offset="0.8" stop-color="#f4f6fb"/><stop offset="1" stop-color="#dfe5f0"/></radialGradient>';
        var c = '<ellipse cx="120" cy="214" rx="86" ry="14" fill="#5a7090" opacity="0.22"/>';
        c += '<g fill="url(#al)" stroke="#c5cfe0" stroke-width="2">' +
            '<circle cx="80" cy="140" r="48"/><circle cx="158" cy="140" r="50"/><circle cx="120" cy="100" r="54"/>' +
            '<circle cx="120" cy="164" r="46"/><circle cx="64" cy="108" r="30"/><circle cx="178" cy="104" r="32"/></g>';
        c += '<g fill="url(#al)"><circle cx="80" cy="140" r="45"/><circle cx="158" cy="140" r="47"/><circle cx="120" cy="100" r="51"/><circle cx="120" cy="164" r="43"/></g>';
        var r = azar(3);
        c += '<g stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" fill="none" opacity="0.95">';
        for (var i = 0; i < 16; i++) {
            var a = r() * Math.PI * 2, rr = 70 + r() * 22;
            var x = 120 + Math.cos(a) * rr, y = 128 + Math.sin(a) * rr * 0.8;
            c += '<path d="M' + f1(x) + " " + f1(y) + " q " + f1(Math.cos(a) * 10 + 4) + " " + f1(Math.sin(a) * 8 - 6) + " " + f1(Math.cos(a) * 18) + " " + f1(Math.sin(a) * 14) + '"/>';
        }
        c += "</g>";
        c += '<g fill="none" stroke="#dbe2ee" stroke-width="3" stroke-linecap="round"><path d="M88 120 q12 -10 24 0"/><path d="M130 92 q12 -10 24 0"/><path d="M108 156 q12 -8 24 0"/></g>';
        return svg(240, 240, c, defs);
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


    // ================================================================== objetos propios (240 × 240)

    function sombraObj() { return '<ellipse cx="120" cy="214" rx="86" ry="13" fill="#2b1a3e" opacity="0.22"/>'; }

    /** Almohada esponjosa con funda de lunares y costura. */
    function almohada() {
        var defs = rad("alm", "#ffffff", "#c5d8ff", 0.4, 0.3);
        var c = sombraObj();
        c += '<path d="M30 70 Q 22 40 52 46 Q 120 30 188 46 Q 218 40 210 70 Q 222 130 210 180 Q 218 210 188 200 Q 120 214 52 200 Q 22 210 30 180 Q 18 130 30 70 Z" fill="url(#alm)" stroke="#4c6ef5" stroke-width="5" stroke-linejoin="round"/>';
        c += '<path d="M44 66 Q 120 54 196 66 M44 186 Q 120 196 196 186" fill="none" stroke="#748ffc" stroke-width="3" stroke-dasharray="7 6"/>';
        [[78, 96], [150, 88], [114, 132], [70, 158], [170, 150], [130, 178]].forEach(function (q) { c += '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="8" fill="#bac8ff"/>'; });
        c += '<path d="M60 76 Q 90 66 118 72" stroke="#fff" stroke-width="8" fill="none" stroke-linecap="round" opacity="0.8"/>';
        return svg(240, 240, c, defs);
    }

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


    // ================================================================== laboratorio de análisis (propio de este juego)

    /** Esponja amarilla de cocina con poros (240 × 240). */
    function esponja() {
        var defs = lin("ej", "#fff3a3", "#fcc419") + lin("ejl", "#f8c22e", "#e0a100", true) + lin("ejv", "#8ce99a", "#2f9e44");
        var c = '<ellipse cx="120" cy="206" rx="92" ry="12" fill="#2b1a0e" opacity="0.25"/>';
        c += '<path d="M40 96 L70 70 L212 70 L182 96 Z" fill="#ffe066" stroke="#b07d00" stroke-width="4" stroke-linejoin="round"/>';
        c += '<path d="M182 96 L212 70 L212 160 L182 190 Z" fill="url(#ejl)" stroke="#b07d00" stroke-width="4" stroke-linejoin="round"/>';
        c += '<rect x="40" y="96" width="142" height="94" rx="10" fill="url(#ej)" stroke="#b07d00" stroke-width="4"/>';
        c += '<rect x="40" y="168" width="142" height="22" rx="6" fill="url(#ejv)" stroke="#2b8a3e" stroke-width="3"/>';
        var r = azar(41);
        c += '<g fill="#e8a400" opacity="0.75">';
        for (var i = 0; i < 26; i++) c += '<ellipse cx="' + f1(52 + r() * 118) + '" cy="' + f1(104 + r() * 58) + '" rx="' + f1(3 + r() * 6) + '" ry="' + f1(2 + r() * 4) + '"/>';
        c += "</g>";
        c += '<path d="M56 108 Q 100 98 150 104" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity="0.7"/>';
        return svg(240, 240, c, defs);
    }

    /** Íconos de los cinco módulos (120 × 120, en color). */
    function icoSuave() {
        return svg(120, 120, nube(60, 66, 26, "#ffffff", "#f06595") + '<path d="M40 60 q 6 -6 12 0 M68 60 q 6 -6 12 0" fill="none" stroke="#d6336c" stroke-width="4" stroke-linecap="round"/><path d="M52 72 q 8 7 16 0" fill="none" stroke="#d6336c" stroke-width="4" stroke-linecap="round"/>');
    }
    function icoAspero() {
        var r = azar(5), c = '<rect x="18" y="26" width="84" height="68" rx="10" fill="#e8a15a" stroke="#8a5228" stroke-width="5"/>';
        c += '<g fill="#7a4519">';
        for (var i = 0; i < 46; i++) c += '<circle cx="' + f1(26 + r() * 68) + '" cy="' + f1(34 + r() * 52) + '" r="' + f1(1.5 + r() * 2.2) + '"/>';
        return svg(120, 120, c + "</g>");
    }
    function icoLiso() {
        var defs = lin("il", "#e7f5ff", "#74c0fc");
        return svg(120, 120, '<ellipse cx="60" cy="64" rx="46" ry="34" fill="url(#il)" stroke="#1971c2" stroke-width="5"/><path d="M34 54 Q 52 38 80 40" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/><circle cx="84" cy="74" r="5" fill="#fff"/>', defs);
    }
    function icoRugoso() {
        var defs = lin("ir", "#c0a47e", "#7a5531");
        return svg(120, 120, '<path d="M14 92 L22 58 L34 66 L44 36 L58 54 L70 28 L82 50 L94 40 L106 92 Z" fill="url(#ir)" stroke="#5c3d1e" stroke-width="5" stroke-linejoin="round"/><path d="M30 80 l8 -8 M56 74 l10 -10 M80 82 l8 -10 M46 62 l6 -6" stroke="#4a2f14" stroke-width="4" stroke-linecap="round"/>', defs);
    }
    function icoEsponjoso() {
        var defs = lin("ie", "#fff3a3", "#fcc419");
        var c = '<rect x="16" y="34" width="88" height="56" rx="18" fill="url(#ie)" stroke="#b07d00" stroke-width="5"/>';
        [[34, 52, 7], [58, 48, 5], [80, 56, 8], [44, 72, 6], [70, 74, 5], [90, 76, 4]].forEach(function (p) { c += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + p[2] + '" fill="#e8a400"/>'; });
        c += '<path d="M30 22 q 4 -8 8 0 M58 16 q 4 -8 8 0 M84 22 q 4 -8 8 0" fill="none" stroke="#f59f00" stroke-width="4" stroke-linecap="round"/>';
        return svg(120, 120, c, defs);
    }

    /** Lupa de micro-relieve: aro grueso con mango (la lente la pinta la escena). 200 × 260, centro de la lente 100,100. */
    function lupaAro() {
        var defs = lin("la", "#ffd43b", "#f08c00") + lin("lm", "#9775fa", "#5f3dc4");
        var c = '<path d="M150 150 L182 230" stroke="#3b2a8a" stroke-width="34" stroke-linecap="round"/>';
        c += '<path d="M150 150 L182 230" stroke="url(#lm)" stroke-width="26" stroke-linecap="round"/>';
        c += '<circle cx="100" cy="100" r="78" fill="none" stroke="#7a4b00" stroke-width="26"/>';
        c += '<circle cx="100" cy="100" r="78" fill="none" stroke="url(#la)" stroke-width="18"/>';
        c += '<path d="M44 66 A 66 66 0 0 1 96 32" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.8"/>';
        return svg(200, 260, c, defs);
    }

    /** Rodillo de plastilina con mango (240 × 140). */
    function rodillo() {
        var defs = lin("rp", "#ffc9de", "#e64980") + lin("rm", "#ffd8a8", "#d9883a", true);
        var c = '<rect x="20" y="30" width="200" height="80" rx="40" fill="url(#rp)" stroke="#a61e4d" stroke-width="5"/>';
        c += '<path d="M44 44 L196 44" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity="0.6"/>';
        c += '<rect x="0" y="62" width="24" height="16" rx="6" fill="url(#rm)" stroke="#8a5228" stroke-width="3"/><rect x="216" y="62" width="24" height="16" rx="6" fill="url(#rm)" stroke="#8a5228" stroke-width="3"/>';
        return svg(240, 140, c, defs);
    }

    /** Prensa: pistón con cabezal acolchado (180 × 300, el cabezal abajo). */
    function prensa() {
        var defs = lin("pm", "#dee2e6", "#868e96", true) + lin("pc", "#b197fc", "#6741d9");
        var c = '<rect x="72" y="0" width="36" height="220" rx="10" fill="url(#pm)" stroke="#495057" stroke-width="4"/>';
        c += '<rect x="80" y="20" width="8" height="190" rx="4" fill="#fff" opacity="0.6"/>';
        c += '<rect x="14" y="214" width="152" height="46" rx="14" fill="url(#pc)" stroke="#3b2a8a" stroke-width="5"/>';
        c += '<rect x="22" y="252" width="136" height="40" rx="18" fill="#ffd43b" stroke="#e67700" stroke-width="5"/>';
        c += '<circle cx="50" cy="237" r="7" fill="#ffd43b"/><circle cx="90" cy="237" r="7" fill="#69db7c"/><circle cx="130" cy="237" r="7" fill="#ff8787"/>';
        return svg(180, 300, c, defs);
    }

    /** Botón grande de la prensa (160 × 120). */
    function botonPrensa() {
        var defs = lin("bp", "#ff8787", "#e03131");
        var c = '<rect x="10" y="64" width="140" height="44" rx="14" fill="#495057" stroke="#212529" stroke-width="4"/>';
        c += '<ellipse cx="80" cy="64" rx="56" ry="20" fill="#a61e1e"/>';
        c += '<path d="M24 60 L24 42 A 56 20 0 0 1 136 42 L136 60 A 56 20 0 0 1 24 60 Z" fill="url(#bp)" stroke="#a61e1e" stroke-width="4"/>';
        c += '<ellipse cx="80" cy="42" rx="56" ry="20" fill="#ffa8a8" stroke="#c92a2a" stroke-width="4"/>';
        c += '<ellipse cx="64" cy="36" rx="18" ry="6" fill="#fff" opacity="0.7"/>';
        return svg(160, 120, c, defs);
    }

    /** Cápsula de muestra (vidrio) para el nivel del detective (220 × 260). */
    function capsula() {
        var defs = lin("cv", "#e7f5ff", "#a5d8ff", true) + lin("cb", "#9775fa", "#5f3dc4");
        var c = '<rect x="30" y="20" width="160" height="200" rx="60" fill="url(#cv)" fill-opacity="0.35" stroke="#4dabf7" stroke-width="6"/>';
        c += '<path d="M56 50 Q 52 120 60 190" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity="0.8"/>';
        c += '<rect x="18" y="206" width="184" height="40" rx="14" fill="url(#cb)" stroke="#3b2a8a" stroke-width="5"/>';
        c += '<circle cx="60" cy="226" r="6" fill="#ffd43b"/><circle cx="110" cy="226" r="6" fill="#ffd43b"/><circle cx="160" cy="226" r="6" fill="#ffd43b"/>';
        return svg(220, 260, c, defs);
    }

    /** Vaho de la cápsula (blanco, se tiñe y se borra al frotar). */
    function vaho() {
        var defs = '<radialGradient id="vh" cx="0.5" cy="0.5" r="0.55"><stop offset="0" stop-color="#fff" stop-opacity="0.97"/><stop offset="0.8" stop-color="#fff" stop-opacity="0.92"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>';
        return svg(200, 220, '<rect x="10" y="6" width="180" height="208" rx="64" fill="url(#vh)"/>', defs);
    }

    /** Diploma del analista táctil (420 × 300). */
    function diploma() {
        var defs = lin("dp", "#fffdf0", "#fff3bf") + lin("dc", "#ff8cc6", "#d6336c");
        var c = '<rect x="10" y="10" width="400" height="280" rx="26" fill="url(#dp)" stroke="#f08c00" stroke-width="8"/>';
        c += '<rect x="30" y="30" width="360" height="240" rx="18" fill="none" stroke="#ffd43b" stroke-width="4" stroke-dasharray="10 8"/>';
        c += '<path d="M210 196 L190 262 L210 248 L230 262 Z" fill="url(#dc)"/><path d="M180 196 L160 256 L182 246 L196 262 Z" fill="#74c0fc"/>';
        c += '<circle cx="210" cy="190" r="34" fill="#ffd43b" stroke="#e67700" stroke-width="6"/>';
        var p = "";
        for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 9 : 21; p += (i ? " L" : "M") + f1(210 + Math.cos(a) * rr) + " " + f1(190 + Math.sin(a) * rr); }
        c += '<path d="' + p + ' Z" fill="#fff"/>';
        c += '<g fill="#adb5bd">' + [80, 104, 128].map(function (y) { return '<rect x="70" y="' + y + '" width="280" height="10" rx="5"/>'; }).join("") + "</g>";
        return svg(420, 300, c, defs);
    }

    /** Campana (lámpara) de la cámara de análisis (360 × 150). */
    function campana() {
        var defs = lin("cm", "#9775fa", "#5f3dc4") + lin("cl", "#fff9db", "#ffd43b");
        var c = '<rect x="168" y="0" width="24" height="40" fill="#495057"/>';
        c += '<path d="M40 130 Q 50 40 180 34 Q 310 40 320 130 Z" fill="url(#cm)" stroke="#3b2a8a" stroke-width="6"/>';
        c += '<ellipse cx="180" cy="130" rx="140" ry="16" fill="url(#cl)" stroke="#f08c00" stroke-width="4"/>';
        c += '<path d="M86 96 Q 110 60 170 54" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity="0.5"/>';
        [110, 150, 210, 250].forEach(function (x, i) { c += '<circle cx="' + x + '" cy="' + (92 - (i % 2) * 6) + '" r="7" fill="' + ["#ff8787", "#69db7c", "#74c0fc", "#ffd43b"][i] + '" stroke="#fff" stroke-width="2"/>'; });
        return svg(360, 150, c, defs);
    }

    // ------------------------------------------------------------------ micro-relieve de cada cualidad (lienzo 2D)

    var patrones = {};
    /** Lienzo de 256 × 256 que se repite: lo que la lupa y las huellas muestran de cada cualidad. */
    function patron(clase) {
        if (patrones[clase]) return patrones[clase];
        if (typeof document === "undefined") return null;
        var cv = document.createElement("canvas");
        cv.width = cv.height = 256;
        var g = cv.getContext("2d"), r = azar(clase.length * 977), i;
        g.lineCap = "round";
        if (clase === "suave") {
            g.fillStyle = "rgba(255,240,246,0.35)"; g.fillRect(0, 0, 256, 256);
            for (i = 0; i < 170; i++) {
                var x = r() * 256, y = r() * 256, l = 18 + r() * 26, a = -1.9 + r() * 0.5;
                g.strokeStyle = "rgba(255," + Math.round(214 + r() * 40) + "," + Math.round(160 + r() * 80) + "," + (0.5 + r() * 0.5) + ")";
                g.lineWidth = 1.2 + r() * 1.8;
                g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 6, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
            }
        } else if (clase === "aspero") {
            g.fillStyle = "rgba(120,72,30,0.18)"; g.fillRect(0, 0, 256, 256);
            for (i = 0; i < 900; i++) {
                g.fillStyle = r() < 0.5 ? "rgba(70,40,15,0.85)" : "rgba(255,236,200,0.8)";
                var s = 1 + r() * 3.2;
                g.fillRect(r() * 256, r() * 256, s, s);
            }
        } else if (clase === "liso") {
            var gr = g.createLinearGradient(0, 0, 256, 256);
            gr.addColorStop(0, "rgba(231,245,255,0.35)"); gr.addColorStop(0.5, "rgba(255,255,255,0.75)"); gr.addColorStop(1, "rgba(165,216,255,0.35)");
            g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
            g.strokeStyle = "rgba(255,255,255,0.95)"; g.lineWidth = 14;
            g.beginPath(); g.moveTo(-20, 120); g.lineTo(120, -20); g.stroke();
            g.lineWidth = 6; g.beginPath(); g.moveTo(60, 270); g.lineTo(270, 60); g.stroke();
        } else if (clase === "rugoso") {
            g.fillStyle = "rgba(122,85,49,0.2)"; g.fillRect(0, 0, 256, 256);
            for (i = 0; i < 34; i++) {
                var bx = r() * 256, by = r() * 256, br = 10 + r() * 20;
                var gb = g.createRadialGradient(bx - br * 0.3, by - br * 0.3, 1, bx, by, br);
                gb.addColorStop(0, "rgba(255,230,190,0.9)"); gb.addColorStop(0.6, "rgba(160,110,60,0.75)"); gb.addColorStop(1, "rgba(80,50,20,0.0)");
                g.fillStyle = gb; g.beginPath(); g.arc(bx, by, br, 0, Math.PI * 2); g.fill();
            }
            g.strokeStyle = "rgba(70,40,15,0.75)"; g.lineWidth = 4;
            for (i = 0; i < 12; i++) { var gx = r() * 256, gy = r() * 256; g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx + 20 + r() * 30, gy + (r() - 0.5) * 30); g.lineTo(gx + 40 + r() * 30, gy + (r() - 0.5) * 40); g.stroke(); }
        } else {
            g.fillStyle = "rgba(255,236,153,0.3)"; g.fillRect(0, 0, 256, 256);
            for (i = 0; i < 60; i++) {
                var px = r() * 256, py = r() * 256, pr = 4 + r() * 12;
                g.fillStyle = "rgba(200,140,0,0.75)"; g.beginPath(); g.ellipse(px, py, pr, pr * (0.6 + r() * 0.4), r() * 3, 0, Math.PI * 2); g.fill();
                g.fillStyle = "rgba(255,250,220,0.8)"; g.beginPath(); g.arc(px - pr * 0.3, py - pr * 0.4, pr * 0.3, 0, Math.PI * 2); g.fill();
            }
        }
        patrones[clase] = cv;
        return cv;
    }

    // ================================================================== lista

    function lista() {
        return [
            ["mota", mota(), 1], ["chispa", chispa(), 1], ["estrella", estrella(), 1], ["pelusa", pelusa(), 1],
            ["nubecita", nubecita(), 1.2], ["roca", roca(), 1], ["burbuja", burbuja(), 1], ["corazon", corazon(), 1],
            ["confeti", confeti(), 1], ["anillo", anillo(), 1], ["halo", halo(), 1], ["sombra", sombra(), 1],
            ["osoCuerpo", osoCuerpo(), 1.5], ["osoCara", osoCara(false), 1.5], ["osoCaraFeliz", osoCara(true), 1.5],
            ["osoOreja", osoOreja(), 1.5], ["mechon", mechon(), 2],
            ["bolsa", bolsa(), 1.4], ["algodon", algodon(), 1.4],
            ["arco", arco(), 1.2], ["plataforma", plataforma(), 1.2], ["cepilloRueda", cepilloRueda(), 1.4],
            ["rodilloSuave", rodilloSuave(), 1.4], ["rodilloRugoso", rodilloRugoso(), 1.4],
            ["panel", panel(), 1.4], ["iconoSuave", iconoSuave(), 1.6], ["iconoAspero", iconoAspero(), 1.6],
            ["cristal", cristal(), 1.4], ["engranaje", engranaje(10), 1.2], ["engranajeChico", engranaje(8), 1],
            ["banda", banda(), 1], ["rodilloCinta", rodilloCinta(), 1.4], ["pantalla", pantalla(), 1.4],
            ["tobogan", tobogan(), 1.4], ["toboganLabio", toboganLabio(), 1.4],
            ["trampilla", trampilla(), 1.4], ["tapa", tapa(), 1.4], ["piedrita", piedrita(), 1.4],
            ["insignia", insignia(), 1.4],
            ["obj-almohada", almohada(), 1.4], ["obj-gorro", gorro(), 1.4], ["obj-pollito", pollito(), 1.4],
            ["obj-piedra", piedra(), 1.4], ["obj-coco", coco(), 1.4],
            ["obj-esponja", esponja(), 1.4],
            ["icoSuave", icoSuave(), 1.4], ["icoAspero", icoAspero(), 1.4], ["icoLiso", icoLiso(), 1.4],
            ["icoRugoso", icoRugoso(), 1.4], ["icoEsponjoso", icoEsponjoso(), 1.4],
            ["lupaAro", lupaAro(), 1.3], ["rodillo", rodillo(), 1.3], ["prensa", prensa(), 1.3], ["botonPrensa", botonPrensa(), 1.3],
            ["capsula", capsula(), 1.3], ["vaho", vaho(), 1.2], ["diploma", diploma(), 1.4], ["campana", campana(), 1.3]
        ];
    }

    /** Lo que trae objetos.js (solo los objetos que este juego usa). */
    var DE_OBJETOS = ["pluma", "pompon", "conejo", "malvavisco", "lija", "corteza", "estropajo", "pina", "rallador", "seda", "nuez", "cantoBlanco", "cuchara", "globo", "manzana", "piedraPomez"];

    function listaCompleta() {
        var propios = lista();
        var otros = (global.ObjetosTextura && global.ObjetosTextura.lista ? global.ObjetosTextura.lista() : [])
            .filter(function (p) { return DE_OBJETOS.indexOf(p[0]) >= 0; })
            .map(function (p) { return ["obj-" + p[0], p[1], 1.4]; });
        return propios.concat(otros);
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
            img.onerror = function () { console.warn("[DibujosAnalisis] no se pudo dibujar", clave); hecho(false); };
            img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s);
        });
    }

    function preparar() {
        if (!listo) listo = Promise.all(listaCompleta().map(function (p) { return rasterizar(p[0], p[1], p[2]); }));
        return listo;
    }

    global.DibujosAnalisis = {
        preparar: preparar,
        lienzo: function (clave) { return cache[clave] || null; },
        claves: function () { return Object.keys(cache); },
        patron: patron,
        OSO: OSO,
        TOBOGAN: TOBOGAN,
        TRAMPILLA: TRAMPILLA
    };
})(typeof window !== "undefined" ? window : globalThis);
