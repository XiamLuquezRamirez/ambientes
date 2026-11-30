/**
 * DibujosTextura — dibujos propios de "Encuentra la textura" (window.DibujosTextura).
 *
 * Todo es SVG propio rasterizado UNA vez a <canvas> por preparar(); la escena los convierte en texturas.
 * Las piezas de luz y partículas (chispa, mota, polvo, brillo) se dibujan en blanco o en su color y Phaser las tiñe.
 * Las muestras (algodón, piedra, lija, peluche, piedra lisa, esponja) miden 240 × 240 de diseño.
 */
(function (global) {
    "use strict";

    var cache = {};
    var resoluciones = {};
    var listo = null;

    function svg(w, h, cuerpo, defs) {
        return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + " " + h + '" width="' + w + '" height="' + h + '">' +
            (defs ? "<defs>" + defs + "</defs>" : "") + cuerpo + "</svg>";
    }

    function semilla(s) {
        return function () {
            s = (s * 9301 + 49297) % 233280;
            return s / 233280;
        };
    }
    function f1(n) { return (Math.round(n * 10) / 10).toString(); }

    // ------------------------------------------------------------------ fondo: jardín sensorial al aire libre

    function fondo() {
        var r = semilla(7);
        var defs =
            '<linearGradient id="cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fd3ff"/><stop offset="0.55" stop-color="#c4ecff"/><stop offset="1" stop-color="#fff4d6"/></linearGradient>' +
            '<linearGradient id="loma1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9be36d"/><stop offset="1" stop-color="#5fbf45"/></linearGradient>' +
            '<linearGradient id="loma2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7ed957"/><stop offset="1" stop-color="#3fa33a"/></linearGradient>' +
            '<linearGradient id="piso" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9c48f"/><stop offset="1" stop-color="#c99a62"/></linearGradient>' +
            '<radialGradient id="sol" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff9c4"/><stop offset="0.5" stop-color="#ffe066"/><stop offset="1" stop-color="#ffe066" stop-opacity="0"/></radialGradient>';
        // el sol, las nubes, los árboles, las flores grandes y los banderines son objetos de la escena (reaccionan)
        var c = '<rect width="1600" height="900" fill="url(#cielo)"/>';
        // lomas
        c += '<path d="M0 430 C 220 330 420 360 640 410 C 860 460 1040 330 1300 360 C 1440 376 1540 400 1600 420 L1600 900 L0 900 Z" fill="url(#loma1)"/>';
        c += '<path d="M0 520 C 260 450 520 500 760 520 C 1020 545 1280 450 1600 500 L1600 900 L0 900 Z" fill="url(#loma2)"/>';
        // flores en el pasto
        for (var i = 0; i < 46; i++) {
            var fx = r() * 1600, fy = 540 + r() * 120;
            var col = ["#ff8fab", "#ffd43b", "#ffffff", "#b197fc", "#ff922b"][i % 5];
            c += '<g transform="translate(' + f1(fx) + " " + f1(fy) + ')"><circle r="5" fill="' + col + '"/><circle r="2.2" fill="#fff3bf"/></g>';
        }
        // piso de madera del rincón sensorial
        c += '<path d="M0 640 L1600 640 L1600 900 L0 900 Z" fill="url(#piso)"/>';
        for (var t = 0; t < 9; t++) {
            var y0 = 650 + t * 30;
            c += '<line x1="0" y1="' + y0 + '" x2="1600" y2="' + y0 + '" stroke="#b9874f" stroke-width="2" opacity="0.45"/>';
        }
        return svg(1600, 900, c, defs);
    }

    // ------------------------------------------------------------------ capas vivas del fondo

    /** Sol con cara (260 × 260): normal, feliz u "uy". */
    function sol(cara) {
        var defs = '<radialGradient id="sg" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff9c4"/><stop offset="0.45" stop-color="#ffe066" stop-opacity="0.9"/><stop offset="1" stop-color="#ffe066" stop-opacity="0"/></radialGradient>';
        var c = '<circle cx="130" cy="130" r="130" fill="url(#sg)"/>';
        for (var i = 0; i < 12; i++) {
            var a = i * Math.PI / 6;
            c += '<line x1="' + f1(130 + Math.cos(a) * 66) + '" y1="' + f1(130 + Math.sin(a) * 66) + '" x2="' + f1(130 + Math.cos(a) * 92) + '" y2="' + f1(130 + Math.sin(a) * 92) + '" stroke="#ffd43b" stroke-width="10" stroke-linecap="round"/>';
        }
        c += '<circle cx="130" cy="130" r="58" fill="#ffe066" stroke="#fab005" stroke-width="5"/>';
        if (cara === "feliz") {
            c += '<path d="M104 120 q10 -12 20 0 M136 120 q10 -12 20 0" fill="none" stroke="#8a5a00" stroke-width="6" stroke-linecap="round"/>';
            c += '<path d="M108 140 q22 26 44 0 z" fill="#e8590c" stroke="#8a5a00" stroke-width="4"/>';
        } else if (cara === "uy") {
            c += '<circle cx="114" cy="122" r="7" fill="#8a5a00"/><circle cx="146" cy="122" r="7" fill="#8a5a00"/>';
            c += '<ellipse cx="130" cy="150" rx="10" ry="12" fill="#e8590c" stroke="#8a5a00" stroke-width="4"/>';
        } else {
            c += '<circle cx="114" cy="122" r="6" fill="#8a5a00"/><circle cx="146" cy="122" r="6" fill="#8a5a00"/>';
            c += '<path d="M112 144 q18 14 36 0" fill="none" stroke="#8a5a00" stroke-width="5" stroke-linecap="round"/>';
        }
        c += '<circle cx="100" cy="140" r="9" fill="#ff922b" opacity="0.5"/><circle cx="160" cy="140" r="9" fill="#ff922b" opacity="0.5"/>';
        return svg(260, 260, c, defs);
    }

    /** Nube del cielo (220 × 120). */
    function nubeCielo() {
        return svg(220, 120, '<g fill="#ffffff"><ellipse cx="110" cy="80" rx="96" ry="34"/><circle cx="72" cy="64" r="36"/><circle cx="128" cy="50" r="46"/><circle cx="170" cy="72" r="28"/></g>');
    }

    /** Árbol redondo (240 × 300), el tronco abajo al centro. */
    function arbol() {
        var c = '<rect x="104" y="170" width="32" height="130" rx="10" fill="#9c6b3e"/>';
        c += '<g fill="#3fae4f"><circle cx="120" cy="104" r="88"/><circle cx="56" cy="156" r="58"/><circle cx="184" cy="156" r="60"/></g>';
        c += '<g fill="#5fd06b" opacity="0.75"><circle cx="94" cy="66" r="32"/><circle cx="154" cy="112" r="22"/><circle cx="60" cy="140" r="18"/></g>';
        c += '<g fill="#ff6b6b"><circle cx="150" cy="70" r="8"/><circle cx="76" cy="120" r="8"/><circle cx="182" cy="150" r="8"/></g>';
        return svg(240, 300, c);
    }

    function flor() {
        var c = '<rect x="29" y="40" width="6" height="36" rx="3" fill="#2b8a3e"/><ellipse cx="42" cy="60" rx="10" ry="5" fill="#40c057" transform="rotate(-30 42 60)"/>';
        c += '<g fill="#ffffff">';
        for (var i = 0; i < 6; i++) {
            var a = i * Math.PI / 3;
            c += '<circle cx="' + f1(32 + Math.cos(a) * 13) + '" cy="' + f1(30 + Math.sin(a) * 13) + '" r="10"/>';
        }
        c += '</g><circle cx="32" cy="30" r="9" fill="#ffd43b"/>';
        return svg(64, 80, c);
    }

    function hoja() {
        return svg(40, 40, '<path d="M4 36 C 4 12 18 4 36 4 C 36 24 26 36 4 36 Z" fill="#ffffff"/><path d="M6 34 L 32 8" stroke="#000" stroke-opacity="0.15" stroke-width="2"/>');
    }

    function pajaro() {
        return svg(80, 50, '<path d="M4 20 Q 22 0 40 22 Q 58 0 76 20 Q 58 12 40 30 Q 22 12 4 20 Z" fill="#3b2a6b"/>');
    }

    function mariposa() {
        var c = '<g fill="#ffffff"><ellipse cx="18" cy="20" rx="16" ry="14"/><ellipse cx="46" cy="20" rx="16" ry="14"/><ellipse cx="22" cy="40" rx="11" ry="10"/><ellipse cx="42" cy="40" rx="11" ry="10"/></g>';
        c += '<rect x="29" y="12" width="6" height="36" rx="3" fill="#3b2a6b"/>';
        return svg(64, 56, c);
    }

    // ------------------------------------------------------------------ piezas de los niveles

    /** Bolsa misteriosa (240 × 240): tapa la muestra; solo el dedo dice qué hay dentro. */
    function bolsa(color) {
        var defs = '<linearGradient id="bo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + color[0] + '"/><stop offset="1" stop-color="' + color[1] + '"/></linearGradient>';
        var c = '<ellipse cx="120" cy="216" rx="90" ry="13" fill="#2b1a40" opacity="0.25"/>';
        c += '<path d="M54 88 Q 40 210 120 212 Q 200 210 186 88 Z" fill="url(#bo)" stroke="' + color[2] + '" stroke-width="5"/>';
        c += '<path d="M66 92 Q 120 60 174 92 L 160 54 Q 120 70 80 54 Z" fill="url(#bo)" stroke="' + color[2] + '" stroke-width="5" stroke-linejoin="round"/>';
        c += '<path d="M70 86 Q 120 100 170 86" fill="none" stroke="#ffd43b" stroke-width="9" stroke-linecap="round"/>';
        c += '<text x="120" y="176" text-anchor="middle" font-family="Arial Rounded MT Bold, Arial" font-weight="bold" font-size="76" fill="#ffffff" stroke="' + color[2] + '" stroke-width="4">?</text>';
        c += '<g fill="#ffffff" opacity="0.6"><circle cx="78" cy="120" r="5"/><circle cx="164" cy="150" r="4"/><circle cx="90" cy="186" r="3"/></g>';
        return svg(240, 240, c, defs);
    }

    /** Canasta-nube para lo suave (360 × 240). */
    function nubeCesta() {
        var defs = '<linearGradient id="nc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#dbe4ff"/></linearGradient>';
        var c = '<g fill="url(#nc)" stroke="#bac8ff" stroke-width="6"><circle cx="90" cy="120" r="70"/><circle cx="180" cy="90" r="86"/><circle cx="270" cy="120" r="70"/><ellipse cx="180" cy="166" rx="160" ry="60"/></g>';
        c += '<g fill="url(#nc)"><circle cx="90" cy="120" r="64"/><circle cx="180" cy="90" r="80"/><circle cx="270" cy="120" r="64"/><ellipse cx="180" cy="166" rx="154" ry="54"/></g>';
        c += '<ellipse cx="180" cy="118" rx="110" ry="30" fill="#c5d4ff" opacity="0.7"/>';
        c += '<path d="M150 170 q30 22 60 0" fill="none" stroke="#5c7cfa" stroke-width="7" stroke-linecap="round"/>';
        c += '<circle cx="146" cy="150" r="7" fill="#5c7cfa"/><circle cx="214" cy="150" r="7" fill="#5c7cfa"/>';
        return svg(360, 240, c, defs);
    }

    /** Caja de herramientas de madera para lo rugoso (360 × 240). */
    function cajaHerramientas() {
        var c = '<rect x="30" y="90" width="300" height="140" rx="18" fill="#c97a3a" stroke="#7a4b22" stroke-width="7"/>';
        c += '<rect x="30" y="90" width="300" height="36" rx="12" fill="#e8590c" stroke="#7a4b22" stroke-width="7"/>';
        c += '<path d="M130 90 L130 40 Q 130 26 144 26 L216 26 Q 230 26 230 40 L230 90" fill="none" stroke="#495057" stroke-width="14" stroke-linecap="round"/>';
        c += '<g stroke="#7a4b22" stroke-width="4" opacity="0.5"><line x1="40" y1="160" x2="320" y2="160"/><line x1="40" y1="196" x2="320" y2="196"/></g>';
        c += '<circle cx="180" cy="176" r="14" fill="#ffd43b" stroke="#7a4b22" stroke-width="4"/>';
        return svg(360, 240, c);
    }

    /** Cubeta del río para lo liso (360 × 240). */
    function cubeta() {
        var defs = '<linearGradient id="cb" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4dabf7"/><stop offset="0.5" stop-color="#74c0fc"/><stop offset="1" stop-color="#339af0"/></linearGradient>';
        var c = '<path d="M50 80 L80 230 L280 230 L310 80 Z" fill="url(#cb)" stroke="#1864ab" stroke-width="7" stroke-linejoin="round"/>';
        c += '<ellipse cx="180" cy="80" rx="130" ry="26" fill="#a5d8ff" stroke="#1864ab" stroke-width="7"/>';
        c += '<ellipse cx="180" cy="84" rx="110" ry="16" fill="#d0ebff"/>';
        c += '<path d="M90 82 Q 180 -20 270 82" fill="none" stroke="#495057" stroke-width="8" stroke-linecap="round"/>';
        c += '<g fill="#ffffff" opacity="0.8"><path d="M110 150 q12 -12 24 0 q12 12 24 0" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/></g>';
        return svg(360, 240, c, defs);
    }

    /** Canica de vidrio: lisa y dura (240 × 240). */
    function canica() {
        var defs = '<radialGradient id="ca" cx="0.38" cy="0.32" r="0.75"><stop offset="0" stop-color="#e7f5ff"/><stop offset="0.5" stop-color="#4dabf7"/><stop offset="1" stop-color="#1864ab"/></radialGradient>';
        var c = '<ellipse cx="120" cy="206" rx="70" ry="12" fill="#1c2b3a" opacity="0.28"/>';
        c += '<circle cx="120" cy="128" r="76" fill="url(#ca)" stroke="#1864ab" stroke-width="4"/>';
        c += '<path d="M82 150 q 30 30 80 -10" fill="none" stroke="#ffd43b" stroke-width="10" stroke-linecap="round" opacity="0.85"/>';
        c += '<ellipse cx="94" cy="96" rx="20" ry="12" fill="#ffffff" opacity="0.9"/>';
        return svg(240, 240, c, defs);
    }

    /** Mesa de exploración (1240 × 300), vista de frente; el tablero ocupa y 0…120. */
    function mesa() {
        var defs =
            '<linearGradient id="tab" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9a066"/><stop offset="1" stop-color="#b07a43"/></linearGradient>' +
            '<linearGradient id="canto" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a6434"/><stop offset="1" stop-color="#7a4b22"/></linearGradient>';
        var c = '<ellipse cx="620" cy="286" rx="600" ry="14" fill="#000" opacity="0.18"/>';
        c += '<rect x="90" y="120" width="54" height="170" rx="12" fill="#8a5a2e"/><rect x="1096" y="120" width="54" height="170" rx="12" fill="#8a5a2e"/>';
        c += '<path d="M40 30 Q 40 0 80 0 L1160 0 Q 1200 0 1200 30 L1220 96 Q 1224 120 1196 120 L44 120 Q 16 120 20 96 Z" fill="url(#tab)"/>';
        c += '<path d="M20 96 L1220 96 Q 1224 120 1196 120 L44 120 Q 16 120 20 96 Z" fill="url(#canto)"/>';
        for (var i = 0; i < 6; i++) {
            c += '<path d="M' + (90 + i * 200) + ' 14 q 60 10 120 0" fill="none" stroke="#c48a52" stroke-width="3" opacity="0.6"/>';
        }
        return svg(1240, 300, c, defs);
    }

    /** Marco luminoso: la almohadilla táctil (980 × 300). */
    function marco() {
        var defs =
            '<linearGradient id="pad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9e3ff"/><stop offset="1" stop-color="#7cc4f5"/></linearGradient>' +
            '<linearGradient id="borde" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#66d9e8"/><stop offset="0.5" stop-color="#b197fc"/><stop offset="1" stop-color="#f783ac"/></linearGradient>';
        var c = '<rect x="10" y="10" width="960" height="280" rx="56" fill="url(#pad)" stroke="url(#borde)" stroke-width="16"/>';
        c += '<rect x="40" y="40" width="900" height="220" rx="40" fill="none" stroke="#ffffff" stroke-width="5" stroke-dasharray="2 16" stroke-linecap="round" opacity="0.9"/>';
        // tres huellas suaves donde van las muestras
        [210, 490, 770].forEach(function (x) {
            c += '<ellipse cx="' + x + '" cy="232" rx="110" ry="22" fill="#4dabf7" opacity="0.4"/>';
        });
        return svg(980, 300, c, defs);
    }

    /** Halo blanco del marco (se tiñe y late). */
    function marcoLuz() {
        var defs = '<filter id="b" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="18"/></filter>';
        return svg(1080, 400, '<rect x="50" y="50" width="980" height="300" rx="70" fill="none" stroke="#ffffff" stroke-width="40" filter="url(#b)"/>', defs);
    }

    // ------------------------------------------------------------------ muestras (240 × 240)

    function algodon() {
        var defs = '<radialGradient id="al" cx="0.4" cy="0.35" r="0.7"><stop offset="0" stop-color="#ffffff"/><stop offset="0.8" stop-color="#f4f6fb"/><stop offset="1" stop-color="#dfe5f0"/></radialGradient>';
        var c = '<ellipse cx="120" cy="214" rx="86" ry="14" fill="#5a7090" opacity="0.22"/>';
        c += '<g fill="url(#al)">' +
            '<circle cx="80" cy="140" r="48"/><circle cx="158" cy="140" r="50"/><circle cx="120" cy="100" r="54"/>' +
            '<circle cx="120" cy="164" r="46"/><circle cx="64" cy="108" r="30"/><circle cx="178" cy="104" r="32"/></g>';
        // fibras finas sueltas
        var r = semilla(3);
        c += '<g stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" fill="none" opacity="0.95">';
        for (var i = 0; i < 16; i++) {
            var a = r() * Math.PI * 2, rr = 70 + r() * 22;
            var x = 120 + Math.cos(a) * rr, y = 128 + Math.sin(a) * rr * 0.8;
            c += '<path d="M' + f1(x) + " " + f1(y) + " q " + f1(Math.cos(a) * 10 + 4) + " " + f1(Math.sin(a) * 8 - 6) + " " + f1(Math.cos(a) * 18) + " " + f1(Math.sin(a) * 14) + '"/>';
        }
        c += "</g>";
        c += '<g fill="none" stroke="#e3e8f2" stroke-width="3" stroke-linecap="round"><path d="M88 120 q12 -10 24 0"/><path d="M130 92 q12 -10 24 0"/><path d="M108 156 q12 -8 24 0"/></g>';
        return svg(240, 240, c, defs);
    }

    /** Piedra rugosa: dura, firme, con poros y grietas. */
    function piedra() {
        var defs = '<radialGradient id="pi" cx="0.38" cy="0.32" r="0.75"><stop offset="0" stop-color="#b8bec7"/><stop offset="0.7" stop-color="#868e96"/><stop offset="1" stop-color="#5c636a"/></radialGradient>';
        var c = '<ellipse cx="120" cy="212" rx="90" ry="14" fill="#30343a" opacity="0.28"/>';
        c += '<path d="M40 170 L30 120 L58 72 L104 46 L156 52 L196 84 L212 134 L196 180 L150 204 L84 204 Z" fill="url(#pi)" stroke="#4a5056" stroke-width="5" stroke-linejoin="round"/>';
        var r = semilla(11);
        c += '<g fill="#5c636a" opacity="0.75">';
        for (var i = 0; i < 26; i++) c += '<circle cx="' + f1(60 + r() * 130) + '" cy="' + f1(70 + r() * 120) + '" r="' + f1(2 + r() * 4) + '"/>';
        c += "</g>";
        c += '<g fill="none" stroke="#495057" stroke-width="3" stroke-linecap="round"><path d="M92 82 l14 22 l-8 18"/><path d="M150 140 l20 10 l6 20"/></g>';
        c += '<path d="M70 80 q20 -18 46 -20" fill="none" stroke="#dee2e6" stroke-width="6" stroke-linecap="round" opacity="0.55"/>';
        return svg(240, 240, c, defs);
    }

    /** Hoja de lija: papel café con granos marcados. */
    function lija() {
        var c = '<ellipse cx="120" cy="214" rx="92" ry="13" fill="#3b2a1a" opacity="0.25"/>';
        c += '<g transform="rotate(-6 120 124)">';
        c += '<rect x="30" y="40" width="180" height="168" rx="12" fill="#f3e1c0"/>';
        c += '<rect x="38" y="48" width="164" height="152" rx="8" fill="#b9763c"/>';
        var r = semilla(5);
        c += '<g>';
        for (var i = 0; i < 240; i++) {
            var x = 42 + r() * 156, y = 52 + r() * 144, s = 1.2 + r() * 2.6;
            var col = ["#8a4f1d", "#d79a5b", "#6e3d14", "#e6b27a"][i % 4];
            c += '<circle cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + f1(s) + '" fill="' + col + '"/>';
        }
        c += '</g><path d="M30 186 L54 208 L30 208 Z" fill="#e8d2aa"/>';
        c += "</g>";
        return svg(240, 240, c);
    }

    /** Oso de peluche (cara normal o riendo). El pelo largo de la panza lo dibuja la escena. */
    function peluche(cara) {
        var defs = '<radialGradient id="pe" cx="0.45" cy="0.35" r="0.7"><stop offset="0" stop-color="#e8b981"/><stop offset="1" stop-color="#b9824a"/></radialGradient>';
        var c = '<ellipse cx="120" cy="222" rx="80" ry="12" fill="#3b2a1a" opacity="0.25"/>';
        c += '<g fill="url(#pe)" stroke="#9a6838" stroke-width="4">';
        c += '<circle cx="62" cy="40" r="24"/><circle cx="178" cy="40" r="24"/>';
        c += '<ellipse cx="120" cy="164" rx="70" ry="58"/>';
        c += '<ellipse cx="60" cy="200" rx="26" ry="20"/><ellipse cx="180" cy="200" rx="26" ry="20"/>';
        c += '<ellipse cx="48" cy="146" rx="18" ry="30" transform="rotate(25 48 146)"/><ellipse cx="192" cy="146" rx="18" ry="30" transform="rotate(-25 192 146)"/>';
        c += '<circle cx="120" cy="78" r="56"/></g>';
        c += '<circle cx="62" cy="40" r="11" fill="#f7c9a4"/><circle cx="178" cy="40" r="11" fill="#f7c9a4"/>';
        c += '<ellipse cx="120" cy="170" rx="42" ry="36" fill="#f3d2ad"/>';
        c += '<ellipse cx="120" cy="96" rx="26" ry="20" fill="#f7dcc0"/>';
        c += '<ellipse cx="120" cy="88" rx="10" ry="7" fill="#4a2c17"/>';
        if (cara === "rie") {
            c += '<path d="M90 70 q10 -10 20 0" fill="none" stroke="#3b2414" stroke-width="5" stroke-linecap="round"/>';
            c += '<path d="M130 70 q10 -10 20 0" fill="none" stroke="#3b2414" stroke-width="5" stroke-linecap="round"/>';
            c += '<path d="M104 100 q16 20 32 0 z" fill="#c2255c" stroke="#3b2414" stroke-width="3"/>';
            c += '<circle cx="84" cy="96" r="9" fill="#ff8fab" opacity="0.7"/><circle cx="156" cy="96" r="9" fill="#ff8fab" opacity="0.7"/>';
        } else {
            c += '<circle cx="100" cy="68" r="7" fill="#2b1a0e"/><circle cx="140" cy="68" r="7" fill="#2b1a0e"/>';
            c += '<circle cx="102" cy="66" r="2.4" fill="#fff"/><circle cx="142" cy="66" r="2.4" fill="#fff"/>';
            c += '<path d="M110 100 q10 9 20 0" fill="none" stroke="#3b2414" stroke-width="4" stroke-linecap="round"/>';
        }
        return svg(240, 240, c, defs);
    }

    /** Piedra del río: canto rodado pulido y brillante. */
    function piedraLisa() {
        var defs = '<radialGradient id="pl" cx="0.36" cy="0.3" r="0.8"><stop offset="0" stop-color="#e3edf5"/><stop offset="0.45" stop-color="#8aa4b8"/><stop offset="1" stop-color="#4b6378"/></radialGradient>';
        var c = '<ellipse cx="120" cy="196" rx="94" ry="14" fill="#22303c" opacity="0.28"/>';
        c += '<ellipse cx="120" cy="134" rx="98" ry="64" fill="url(#pl)" stroke="#3f5566" stroke-width="4"/>';
        c += '<path d="M48 120 q 30 -46 92 -44" fill="none" stroke="#ffffff" stroke-width="10" stroke-linecap="round" opacity="0.8"/>';
        c += '<ellipse cx="78" cy="104" rx="12" ry="7" fill="#ffffff" opacity="0.95"/>';
        c += '<path d="M60 160 q 60 26 124 -6" fill="none" stroke="#ffffff" stroke-width="3" opacity="0.25"/>';
        return svg(240, 240, c, defs);
    }

    /** Esponja amarilla porosa con huequitos. */
    function esponja() {
        var defs = '<linearGradient id="es" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe066"/><stop offset="1" stop-color="#fab005"/></linearGradient>';
        var c = '<ellipse cx="120" cy="212" rx="96" ry="13" fill="#5c4400" opacity="0.25"/>';
        c += '<rect x="28" y="62" width="184" height="140" rx="28" fill="url(#es)" stroke="#e8a200" stroke-width="5"/>';
        c += '<rect x="28" y="62" width="184" height="34" rx="18" fill="#69db7c" stroke="#37b24d" stroke-width="5"/>';
        var r = semilla(9);
        c += '<g fill="#e8a200" opacity="0.85">';
        for (var i = 0; i < 34; i++) {
            var x = 44 + r() * 152, y = 108 + r() * 82, rr = 3 + r() * 6;
            c += '<ellipse cx="' + f1(x) + '" cy="' + f1(y) + '" rx="' + f1(rr) + '" ry="' + f1(rr * 0.8) + '"/>';
        }
        c += "</g>";
        return svg(240, 240, c, defs);
    }

    // ------------------------------------------------------------------ celebraciones

    /** Nube feliz gigante (620 × 380). */
    function nubeFeliz() {
        var defs = '<radialGradient id="nf" cx="0.45" cy="0.35" r="0.75"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e7eefb"/></radialGradient>';
        var c = '<g fill="url(#nf)" stroke="#d6e2f5" stroke-width="6">' +
            '<circle cx="170" cy="220" r="120"/><circle cx="450" cy="220" r="124"/><circle cx="310" cy="160" r="150"/>' +
            '<circle cx="310" cy="260" r="110"/><circle cx="90" cy="270" r="74"/><circle cx="530" cy="272" r="74"/></g>';
        c += '<g fill="url(#nf)"><circle cx="170" cy="220" r="114"/><circle cx="450" cy="220" r="118"/><circle cx="310" cy="160" r="144"/><circle cx="310" cy="260" r="104"/><circle cx="90" cy="270" r="68"/><circle cx="530" cy="272" r="68"/></g>';
        c += '<path d="M240 180 q20 -24 40 0" fill="none" stroke="#3b3b6d" stroke-width="10" stroke-linecap="round"/>';
        c += '<path d="M340 180 q20 -24 40 0" fill="none" stroke="#3b3b6d" stroke-width="10" stroke-linecap="round"/>';
        c += '<path d="M270 228 q40 46 80 0 z" fill="#ff6b9d" stroke="#3b3b6d" stroke-width="7" stroke-linejoin="round"/>';
        c += '<circle cx="222" cy="226" r="20" fill="#ffa8c5" opacity="0.8"/><circle cx="398" cy="226" r="20" fill="#ffa8c5" opacity="0.8"/>';
        return svg(620, 380, c, defs);
    }

    /** Almohada gigante de algodón (560 × 300). */
    function almohada() {
        var defs = '<radialGradient id="am" cx="0.45" cy="0.35" r="0.8"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e6ecf8"/></radialGradient>';
        var c = '<ellipse cx="280" cy="284" rx="230" ry="14" fill="#5a7090" opacity="0.2"/>';
        c += '<path d="M40 70 Q 280 10 520 70 Q 560 150 520 230 Q 280 290 40 230 Q 0 150 40 70 Z" fill="url(#am)" stroke="#cfdaf0" stroke-width="7"/>';
        c += '<g fill="#ffffff" stroke="#dbe4f5" stroke-width="4"><circle cx="40" cy="70" r="22"/><circle cx="520" cy="70" r="22"/><circle cx="40" cy="230" r="22"/><circle cx="520" cy="230" r="22"/></g>';
        c += '<path d="M140 150 q140 40 280 0" fill="none" stroke="#dbe4f5" stroke-width="6" stroke-linecap="round"/>';
        c += '<g fill="#ffb3cf"><path d="M280 118 c -10 -16 -34 -8 -26 10 c 6 12 26 22 26 22 c 0 0 20 -10 26 -22 c 8 -18 -16 -26 -26 -10 z"/></g>';
        return svg(560, 300, c, defs);
    }

    /** Carrito de madera de juguete (300 × 210): rugoso (sin pulir) o pulido y brillante. */
    function madera(pulida) {
        var defs = pulida
            ? '<linearGradient id="md" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6c27a"/><stop offset="0.5" stop-color="#e09a48"/><stop offset="1" stop-color="#b86b25"/></linearGradient>'
            : '<linearGradient id="md" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b38b5d"/><stop offset="1" stop-color="#8a6640"/></linearGradient>';
        var c = '<ellipse cx="150" cy="200" rx="120" ry="10" fill="#3b2a1a" opacity="0.25"/>';
        c += '<path d="M40 150 L40 104 Q 40 92 54 92 L104 92 L130 46 Q 136 36 148 36 L206 36 Q 220 36 226 48 L248 92 L262 92 Q 276 92 276 106 L276 150 Z" fill="url(#md)" stroke="' + (pulida ? "#9a5a1c" : "#6b4c2c") + '" stroke-width="5" stroke-linejoin="round"/>';
        c += '<path d="M142 52 L200 52 L224 92 L120 92 Z" fill="' + (pulida ? "#ffe3b0" : "#9d7a52") + '" stroke="' + (pulida ? "#9a5a1c" : "#6b4c2c") + '" stroke-width="4"/>';
        [[92, 160], [228, 160]].forEach(function (w) {
            c += '<circle cx="' + w[0] + '" cy="' + w[1] + '" r="30" fill="' + (pulida ? "#d9822b" : "#7d5c3a") + '" stroke="' + (pulida ? "#8f4f15" : "#5a3f22") + '" stroke-width="5"/>';
            c += '<circle cx="' + w[0] + '" cy="' + w[1] + '" r="9" fill="' + (pulida ? "#ffe3b0" : "#a3825c") + '"/>';
        });
        if (pulida) {
            c += '<path d="M60 104 L126 104" stroke="#fff6e0" stroke-width="8" stroke-linecap="round" opacity="0.85"/>';
            c += '<path d="M150 46 L176 46" stroke="#ffffff" stroke-width="6" stroke-linecap="round" opacity="0.9"/>';
        } else {
            var r = semilla(13);
            c += '<g stroke="#5a3f22" stroke-width="3" stroke-linecap="round" fill="none">';
            for (var i = 0; i < 16; i++) {
                var x = 54 + r() * 210, y = 98 + r() * 46;
                c += '<path d="M' + f1(x) + " " + f1(y) + " l " + f1(6 + r() * 10) + " " + f1(-3 + r() * 6) + '"/>';
            }
            c += '</g><g fill="#6b4c2c"><path d="M44 120 l-14 -6 l14 -4 z"/><path d="M272 128 l14 -4 l-14 -6 z"/><path d="M180 36 l4 -14 l6 14 z"/></g>';
        }
        return svg(300, 210, c, defs);
    }

    /** Coco entero (220 × 220) y sus dos mitades. */
    function coco(grieta) {
        var defs = '<radialGradient id="co" cx="0.38" cy="0.32" r="0.75"><stop offset="0" stop-color="#a5714a"/><stop offset="1" stop-color="#5e3a1e"/></radialGradient>';
        var c = '<ellipse cx="110" cy="204" rx="78" ry="11" fill="#2b1a0e" opacity="0.28"/>';
        c += '<ellipse cx="110" cy="116" rx="86" ry="82" fill="url(#co)" stroke="#43280f" stroke-width="5"/>';
        var r = semilla(17);
        c += '<g stroke="#7d5232" stroke-width="2.4" stroke-linecap="round" opacity="0.9">';
        for (var i = 0; i < 40; i++) {
            var a = r() * Math.PI * 2, rr = r() * 74;
            var x = 110 + Math.cos(a) * rr, y = 116 + Math.sin(a) * rr;
            c += '<line x1="' + f1(x) + '" y1="' + f1(y) + '" x2="' + f1(x + 6 + r() * 8) + '" y2="' + f1(y + 3 - r() * 6) + '"/>';
        }
        c += "</g>";
        c += '<g fill="#3a220d"><ellipse cx="92" cy="66" rx="8" ry="10"/><ellipse cx="128" cy="66" rx="8" ry="10"/><ellipse cx="110" cy="92" rx="8" ry="10"/></g>';
        if (grieta >= 1) c += '<path d="M64 96 L84 112 L74 130 L98 146" fill="none" stroke="#fff3d6" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>';
        if (grieta >= 2) c += '<path d="M98 146 L126 132 L140 152 L166 138" fill="none" stroke="#fff3d6" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>';
        return svg(220, 220, c, defs);
    }

    function cocoMitad(lado) {
        var defs = '<radialGradient id="cm" cx="0.4" cy="0.3" r="0.8"><stop offset="0" stop-color="#a5714a"/><stop offset="1" stop-color="#5e3a1e"/></radialGradient>';
        var espejo = lado === "d" ? ' transform="translate(200 0) scale(-1 1)"' : "";
        var c = "<g" + espejo + ">";
        c += '<path d="M20 60 Q 30 170 100 176 Q 170 170 180 60 Z" fill="url(#cm)" stroke="#43280f" stroke-width="5" stroke-linejoin="round"/>';
        c += '<ellipse cx="100" cy="60" rx="80" ry="26" fill="#ffffff" stroke="#43280f" stroke-width="5"/>';
        c += '<ellipse cx="100" cy="62" rx="62" ry="17" fill="#e3f6ff"/>';
        c += '<ellipse cx="84" cy="58" rx="16" ry="4" fill="#ffffff"/>';
        c += "</g>";
        return svg(200, 200, c, defs);
    }

    // ------------------------------------------------------------------ partículas y luces

    function chispa() {
        return svg(64, 64, '<path d="M32 2 L38 26 L62 32 L38 38 L32 62 L26 38 L2 32 L26 26 Z" fill="#ffffff"/>');
    }
    function mota() {
        return svg(64, 64, '<g fill="#ffffff"><circle cx="24" cy="36" r="14"/><circle cx="40" cy="34" r="16"/><circle cx="32" cy="24" r="14"/></g>');
    }
    function polvo() {
        return svg(32, 32, '<circle cx="16" cy="16" r="12" fill="#ffffff"/>');
    }
    function burbuja() {
        return svg(64, 64, '<circle cx="32" cy="32" r="26" fill="#ffffff" fill-opacity="0.25" stroke="#ffffff" stroke-width="4"/><ellipse cx="23" cy="22" rx="7" ry="4" fill="#ffffff"/>');
    }
    function gota() {
        return svg(40, 56, '<path d="M20 2 C 30 20 38 30 38 38 A 18 18 0 0 1 2 38 C 2 30 10 20 20 2 Z" fill="#ffffff"/>');
    }
    function brillo() {
        var defs = '<linearGradient id="br" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>';
        return svg(80, 240, '<rect x="0" y="0" width="80" height="240" fill="url(#br)"/>', defs);
    }
    function halo() {
        var defs = '<radialGradient id="ha" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff" stop-opacity="0.9"/><stop offset="0.6" stop-color="#fff" stop-opacity="0.35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>';
        return svg(256, 256, '<circle cx="128" cy="128" r="128" fill="url(#ha)"/>', defs);
    }
    function sombra() {
        var defs = '<radialGradient id="so" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#000" stop-opacity="0.35"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>';
        return svg(200, 60, '<ellipse cx="100" cy="30" rx="100" ry="30" fill="url(#so)"/>', defs);
    }
    function corazon() {
        return svg(64, 64, '<path d="M32 56 C 8 40 2 26 10 16 C 18 6 30 10 32 20 C 34 10 46 6 54 16 C 62 26 56 40 32 56 Z" fill="#ffffff"/>');
    }

    function lista() {
        return [
            ["fondo", fondo(), 1],
            ["sol", sol("normal"), 1],
            ["sol_feliz", sol("feliz"), 1],
            ["sol_uy", sol("uy"), 1],
            ["nubeCielo", nubeCielo(), 1],
            ["arbol", arbol(), 1],
            ["flor", flor(), 1],
            ["hoja", hoja(), 1],
            ["pajaro", pajaro(), 1],
            ["mariposa", mariposa(), 1],
            ["bolsa0", bolsa(["#b197fc", "#7048e8", "#5f3dc4"]), 1.6],
            ["bolsa1", bolsa(["#ffa8a8", "#f03e3e", "#c92a2a"]), 1.6],
            ["bolsa2", bolsa(["#8ce99a", "#2f9e44", "#2b8a3e"]), 1.6],
            ["nubeCesta", nubeCesta(), 1.3],
            ["cajaHerramientas", cajaHerramientas(), 1.3],
            ["cubeta", cubeta(), 1.3],
            ["canica", canica(), 1.6],
            ["mesa", mesa(), 1],
            ["marco", marco(), 1],
            ["marcoLuz", marcoLuz(), 0.6],
            ["algodon", algodon(), 1.6],
            ["piedra", piedra(), 1.6],
            ["lija", lija(), 1.6],
            ["peluche", peluche("normal"), 1.6],
            ["peluche_rie", peluche("rie"), 1.6],
            ["piedraLisa", piedraLisa(), 1.6],
            ["esponja", esponja(), 1.6],
            ["nubeFeliz", nubeFeliz(), 1.4],
            ["almohada", almohada(), 1.3],
            ["madera", madera(false), 1.4],
            ["maderaPulida", madera(true), 1.4],
            ["coco", coco(0), 1.4],
            ["coco1", coco(1), 1.4],
            ["coco2", coco(2), 1.4],
            ["cocoMitadI", cocoMitad("i"), 1.4],
            ["cocoMitadD", cocoMitad("d"), 1.4],
            ["chispa", chispa(), 1],
            ["mota", mota(), 1],
            ["polvo", polvo(), 1],
            ["burbuja", burbuja(), 1],
            ["gota", gota(), 1],
            ["brillo", brillo(), 1],
            ["halo", halo(), 1],
            ["sombra", sombra(), 1],
            ["corazon", corazon(), 1]
        ];
    }

    /** Los dibujos propios del escenario (objetos.js) reemplazan a los de igual nombre. */
    function listaCompleta() {
        var extra = (global.ObjetosTextura && global.ObjetosTextura.lista ? global.ObjetosTextura.lista() : [])
            .concat(global.EscenarioFondo && global.EscenarioFondo.lista ? global.EscenarioFondo.lista() : []);
        var tiene = {};
        extra.forEach(function (p) { tiene[p[0]] = true; });
        return lista().filter(function (p) { return !tiene[p[0]]; }).concat(extra);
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
                    cache[clave] = c;
                    resoluciones[clave] = k;
                }
                resolve(ok);
            };
            img.onload = function () { hecho(true); };
            img.onerror = function () {
                console.warn("[DibujosTextura] no se pudo dibujar", clave);
                hecho(false);
            };
            img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s);
        });
    }

    function preparar() {
        if (!listo) listo = Promise.all(listaCompleta().map(function (p) { return rasterizar(p[0], p[1], p[2]); }));
        return listo;
    }

    global.DibujosTextura = {
        preparar: preparar,
        lienzo: function (clave) { return cache[clave] || null; },
        res: function (clave) { return resoluciones[clave] || 1; },
        claves: function () { return Object.keys(cache); },
        svg: { algodon: algodon, piedra: piedra, lija: lija, peluche: peluche, piedraLisa: piedraLisa, esponja: esponja }
    };
})(typeof window !== "undefined" ? window : global);
