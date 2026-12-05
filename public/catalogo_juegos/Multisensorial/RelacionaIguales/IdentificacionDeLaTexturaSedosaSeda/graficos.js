/**
 * GraficosPareja — dibujos propios de «Identificación de la Textura Sedosa (seda)» (window.GraficosPareja): SVG
 * rasterizado una vez antes de montar la escena. Los objetos vienen del inventario común
 * (../../SuaveOAspero/comun/inventario-texturas.js); aquí van los que no están en él (manta de seda, tela suave, cinta
 * de raso, pañuelo, corbata, saco de yute, papel periódico, papel bond y kraft, almohadilla de seda, esponja de alambre,
 * malla metálica y colador), Sedita el ayudante (clave «mota»), la insignia-carrete y las partículas.
 *
 *   preparar(ids) → Promise.   lienzo(clave) → canvas (con __escala).   claves().
 */
(function (global) {
    "use strict";

    var cache = {};
    var listo = null;

    function svg(w, h, cuerpo, defs, vb) {
        return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + (vb || "0 0 " + w + " " + h) + '" width="' + w + '" height="' + h + '">' +
            (defs ? "<defs>" + defs + "</defs>" : "") + cuerpo + "</svg>";
    }
    function lin(id, c0, c1, horizontal) {
        return '<linearGradient id="' + id + '" x1="0" y1="0" x2="' + (horizontal ? 1 : 0) + '" y2="' + (horizontal ? 0 : 1) + '">' +
            '<stop offset="0" stop-color="' + c0 + '"/><stop offset="1" stop-color="' + c1 + '"/></linearGradient>';
    }
    function rad(id, c0, c1, cx, cy) {
        return '<radialGradient id="' + id + '" cx="' + (cx || 0.38) + '" cy="' + (cy || 0.32) + '" r="0.75"><stop offset="0" stop-color="' + c0 + '"/><stop offset="1" stop-color="' + c1 + '"/></radialGradient>';
    }
    /** Un dibujo de 160 × 160 a tamaño de objeto (240 × 240), con sombra en el suelo. */
    function de160(cuerpo, defs) {
        return svg(240, 240, '<ellipse cx="80" cy="142" rx="52" ry="8" fill="#000" opacity="0.15"/>' + cuerpo, defs, "0 0 160 160");
    }

    // ------------------------------------------------------------------ partículas y luces (blancas: se tiñen)

    function punto() { return svg(24, 24, '<circle cx="12" cy="12" r="11" fill="#fff"/>'); }
    function chispa() { return svg(32, 32, '<path d="M16 0 L19 13 L32 16 L19 19 L16 32 L13 19 L0 16 L13 13 Z" fill="#fff"/>'); }
    function estrellita() { return svg(40, 40, '<path d="M20 2 L25 15 L39 15 L28 24 L32 38 L20 30 L8 38 L12 24 L1 15 L15 15 Z" fill="#fff"/>'); }
    function aro() { return svg(120, 120, '<circle cx="60" cy="60" r="54" fill="none" stroke="#fff" stroke-width="8"/>'); }
    function burbuja() { return svg(48, 48, '<circle cx="24" cy="24" r="21" fill="#fff" fill-opacity="0.18" stroke="#fff" stroke-width="3"/><path d="M13 17 Q 16 11 23 10" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>'); }
    function resplandor() {
        return svg(200, 200, '<circle cx="100" cy="100" r="100" fill="url(#rs)"/>',
            '<radialGradient id="rs"><stop offset="0" stop-color="#fff" stop-opacity="1"/><stop offset="0.45" stop-color="#fff" stop-opacity="0.45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>');
    }
    function sombra() {
        return svg(200, 60, '<ellipse cx="100" cy="30" rx="96" ry="26" fill="url(#so)"/>',
            '<radialGradient id="so"><stop offset="0" stop-color="#000" stop-opacity="0.45"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>');
    }
    function brillo() {
        return svg(80, 240, '<rect x="0" y="0" width="80" height="240" fill="url(#br)"/>',
            '<linearGradient id="br" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>');
    }
    function confeti() { return svg(16, 10, '<rect x="0" y="0" width="16" height="10" rx="2" fill="#fff"/>'); }
    function grano() { return svg(14, 14, '<path d="M3 5 L9 1 L13 7 L8 13 L1 10 Z" fill="#fff"/>'); }
    function pelusa() { return svg(30, 30, '<path d="M15 3 C 20 8 24 4 26 10 C 30 16 22 18 24 24 C 18 28 14 22 8 26 C 2 22 8 16 4 11 C 6 4 12 8 15 3 Z" fill="#fff"/>'); }
    /** Hilacha: fibra ondulada (las «hilachas» del escáner). */
    function hilacha() { return svg(60, 24, '<path d="M4 14 C 12 2 20 22 30 12 C 40 2 48 20 56 10" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round"/>'); }
    /** Copo de nieve (escarcha). */
    function copo() {
        var c = "";
        for (var i = 0; i < 6; i++) c += '<g transform="rotate(' + i * 60 + ' 20 20)"><path d="M20 20 L20 3 M20 9 L15 5 M20 9 L25 5" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"/></g>';
        return svg(40, 40, c);
    }
    function gota() {
        return svg(40, 54, '<path d="M20 2 C 30 18 38 28 38 36 C 38 46 30 52 20 52 C 10 52 2 46 2 36 C 2 28 10 18 20 2 Z" fill="#fff" fill-opacity="0.85" stroke="#fff" stroke-width="2"/>' +
            '<path d="M11 34 C 11 28 14 24 17 20" stroke="#e7f5ff" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.9"/>');
    }
    /** Nube esponjosa (la nube-colchón y la fusión muelle). */
    function nube() {
        return svg(260, 150, '<path d="M40 122 C 6 120 8 80 42 78 C 36 38 84 20 110 44 C 124 12 184 16 188 56 C 226 52 240 102 206 118 C 204 140 170 144 156 132 C 136 150 98 150 86 134 C 66 146 40 142 40 122 Z" fill="#fff"/>' +
            '<path d="M60 84 C 68 66 88 60 102 68 M140 60 C 152 48 170 52 178 64" stroke="#f1f3f5" stroke-width="8" stroke-linecap="round" fill="none"/>');
    }

    // ------------------------------------------------------------------ objetos propios (los que no están en el inventario)

    /** Manta de seda: doblada en tres, lila nacarado con reflejos que corren en diagonal y flecos dorados. */
    function mantaSeda() {
        return de160('<path d="M20 62 C 50 52 110 52 140 62 L 142 122 C 110 132 50 132 18 122 Z" fill="url(#msA)" stroke="#7048e8" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M20 82 C 50 74 110 74 141 82 M19 102 C 50 94 110 94 141 102" stroke="#7048e8" stroke-width="3" fill="none" opacity="0.55"/>' +
            '<path d="M18 62 C 8 72 8 112 18 122" fill="#b197fc" stroke="#7048e8" stroke-width="4"/>' +
            '<g stroke="#f59f00" stroke-width="3" stroke-linecap="round"><path d="M142 70 l9 2 M142 82 l9 1 M142 94 l9 0 M142 106 l9 -1 M142 118 l9 -2"/></g>' +
            '<path d="M38 66 C 60 92 70 100 98 124" stroke="#fff" stroke-width="9" stroke-linecap="round" fill="none" opacity="0.6"/>' +
            '<path d="M78 62 C 96 82 106 92 126 112" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity="0.45"/>' +
            '<path d="M30 58 C 52 50 92 50 122 56" stroke="#f3f0ff" stroke-width="4" stroke-linecap="round" fill="none"/>',
            '<linearGradient id="msA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e5dbff"/><stop offset="0.4" stop-color="#9775fa"/><stop offset="0.55" stop-color="#f3f0ff"/><stop offset="1" stop-color="#7950f2"/></linearGradient>');
    }
    /** Tela suave (raso): un paño turquesa que cae en pliegues desde una pinza de madera, con brillo nacarado. */
    function telaSuave() {
        return de160('<rect x="62" y="16" width="36" height="12" rx="4" fill="#d9a066" stroke="#8a5a2b" stroke-width="3"/>' +
            '<path d="M58 26 L102 26 C 118 60 132 96 138 130 C 120 138 104 128 92 136 C 80 128 66 140 52 132 C 40 138 28 132 22 130 C 30 96 44 60 58 26 Z" fill="url(#tsA)" stroke="#0c8599" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M70 30 C 62 70 52 100 46 130 M90 30 C 96 70 102 100 112 132 M80 30 L80 134" stroke="#0b7285" stroke-width="3" fill="none" opacity="0.45"/>' +
            '<path d="M64 34 C 56 70 48 98 40 124" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none" opacity="0.75"/>' +
            '<path d="M98 40 C 104 70 112 96 122 120" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none" opacity="0.55"/>',
            '<linearGradient id="tsA" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3bc9db"/><stop offset="0.35" stop-color="#e3fafc"/><stop offset="0.55" stop-color="#66d9e8"/><stop offset="0.8" stop-color="#c5f6fa"/><stop offset="1" stop-color="#1098ad"/></linearGradient>');
    }
    /** Cinta de raso: un moño rojo brillante con dos puntas largas que ondulan. */
    function cintaRaso() {
        return de160('<path d="M76 84 C 64 104 58 120 44 138 L 58 134 L 62 146 C 74 126 80 108 84 88 Z" fill="url(#crA)" stroke="#a61e1e" stroke-width="3.5" stroke-linejoin="round"/>' +
            '<path d="M84 84 C 96 104 104 118 118 136 L 104 134 L 100 146 C 88 126 82 108 78 88 Z" fill="url(#crA)" stroke="#a61e1e" stroke-width="3.5" stroke-linejoin="round"/>' +
            '<path d="M80 80 C 56 52 24 52 26 80 C 28 106 60 100 80 80 Z" fill="url(#crA)" stroke="#a61e1e" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M80 80 C 104 52 136 52 134 80 C 132 106 100 100 80 80 Z" fill="url(#crA)" stroke="#a61e1e" stroke-width="4" stroke-linejoin="round"/>' +
            '<rect x="70" y="68" width="20" height="24" rx="7" fill="#fa5252" stroke="#a61e1e" stroke-width="4"/>' +
            '<path d="M36 72 C 44 62 58 62 66 70 M96 68 C 106 60 120 62 126 72" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity="0.8"/>' +
            '<path d="M74 74 L74 84" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity="0.8"/>',
            '<linearGradient id="crA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffa8a8"/><stop offset="0.45" stop-color="#f03e3e"/><stop offset="0.6" stop-color="#ffe3e3"/><stop offset="1" stop-color="#c92a2a"/></linearGradient>');
    }
    /** Pañuelo de seda: cuadrado dorado doblado en triángulo, con un nudo y un borde de flores. */
    function panueloSeda() {
        return de160('<path d="M14 44 L146 44 L80 136 Z" fill="url(#psA)" stroke="#e67700" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M24 52 L136 52 L80 126 Z" fill="none" stroke="#f76707" stroke-width="2.5" stroke-dasharray="6 5" opacity="0.7"/>' +
            '<g fill="#e64980">' + [[40, 52], [64, 52], [96, 52], [120, 52], [80, 112]].map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="4.5"/>'; }).join("") + '</g>' +
            '<path d="M14 44 C 6 36 4 26 12 22 C 18 30 22 38 22 44 M146 44 C 154 36 156 26 148 22 C 142 30 138 38 138 44" fill="#ffd43b" stroke="#e67700" stroke-width="3.5" stroke-linejoin="round"/>' +
            '<path d="M36 60 C 60 76 70 92 80 116" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none" opacity="0.7"/>',
            '<linearGradient id="psA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3bf"/><stop offset="0.45" stop-color="#fcc419"/><stop offset="0.6" stop-color="#fff9db"/><stop offset="1" stop-color="#f59f00"/></linearGradient>');
    }
    /** Corbata de seda: azul brillante con rayas diagonales y su nudo. */
    function corbata() {
        return de160('<g transform="rotate(-10 80 80)"><path d="M66 18 L94 18 L88 38 L72 38 Z" fill="#1c7ed6" stroke="#1864ab" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M72 38 L88 38 L104 118 L80 144 L56 118 Z" fill="url(#cbA)" stroke="#1864ab" stroke-width="4" stroke-linejoin="round"/>' +
            '<g stroke="#ffd43b" stroke-width="4" stroke-linecap="round" opacity="0.9"><path d="M70 56 L90 46 M66 76 L95 62 M62 96 L99 80 M60 116 L102 98 M70 132 L100 116"/></g>' +
            '<path d="M76 44 L66 118" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity="0.7"/>' +
            '<path d="M50 20 L66 18 L72 38 M110 20 L94 18 L88 38" stroke="#e9ecef" stroke-width="4" fill="none" stroke-linecap="round"/></g>',
            lin("cbA", "#74c0fc", "#1971c2", true));
    }
    /** Saco de yute: costal amarrado arriba, con el tejido grueso de cruz y hebras sueltas. */
    function sacoYute() {
        var t = "";
        for (var y = 58; y < 132; y += 8) t += '<path d="M' + (32 - (y - 58) * 0.08).toFixed(1) + " " + y + " L" + (128 + (y - 58) * 0.08).toFixed(1) + " " + y + '"/>';
        for (var x = 36; x < 128; x += 8) t += '<path d="M' + x + ' 56 L' + x + ' 134"/>';
        return de160('<path d="M60 26 C 50 30 46 40 56 44 C 64 40 70 34 70 28 M100 26 C 110 30 114 40 104 44 C 96 40 90 34 90 28" fill="#c9a26b" stroke="#7a5a2b" stroke-width="3"/>' +
            '<path d="M58 44 C 34 54 22 90 28 128 C 50 140 110 140 132 128 C 138 90 126 54 102 44 Z" fill="url(#syA)" stroke="#7a5a2b" stroke-width="4" stroke-linejoin="round"/>' +
            '<g stroke="#8c6a35" stroke-width="2" opacity="0.6" clip-path="url(#syC)">' + t + '</g>' +
            '<path d="M56 42 C 70 48 90 48 104 42" stroke="#5c3d14" stroke-width="7" fill="none" stroke-linecap="round"/>' +
            '<g stroke="#a8844a" stroke-width="2" stroke-linecap="round"><path d="M30 104 l-8 4 M130 96 l8 2 M44 134 l-4 7 M118 134 l5 6"/></g>',
            lin("syA", "#e2c08d", "#b08850") + '<clipPath id="syC"><path d="M58 44 C 34 54 22 90 28 128 C 50 140 110 140 132 128 C 138 90 126 54 102 44 Z"/></clipPath>');
    }
    /** Papel periódico: diario doblado con titular, columnas de texto y una foto. */
    function papelPeriodico() {
        var l = "";
        for (var y = 72; y < 128; y += 8) { l += '<path d="M34 ' + y + ' H74"/>'; if (y > 96) l += '<path d="M84 ' + y + ' H124"/>'; }
        return de160('<g transform="rotate(4 80 80)"><path d="M24 30 L136 30 L136 134 L24 134 Z" fill="url(#ppA)" stroke="#868e96" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M80 30 L80 134" stroke="#ced4da" stroke-width="3"/>' +
            '<rect x="34" y="40" width="92" height="12" rx="2" fill="#343a40"/><path d="M34 60 H126" stroke="#495057" stroke-width="3"/>' +
            '<g stroke="#adb5bd" stroke-width="3" stroke-linecap="round">' + l + '</g>' +
            '<rect x="84" y="68" width="40" height="24" fill="#ced4da" stroke="#868e96" stroke-width="2"/><circle cx="96" cy="78" r="5" fill="#868e96"/><path d="M86 92 L102 82 L122 92 Z" fill="#868e96"/>' +
            '<path d="M136 30 C 130 50 132 60 136 70" stroke="#adb5bd" stroke-width="3" fill="none"/></g>',
            lin("ppA", "#f8f9fa", "#dee2e6"));
    }
    /** Hoja de papel bond: plana como la lija, blanca y lisa, con renglones tenues y una esquina doblada. */
    function papelBond() {
        return de160('<g transform="rotate(-6 80 80)">' +
            '<path d="M26 24 L106 24 L132 50 L132 134 L26 134 Z" fill="url(#pbA)" stroke="#868e96" stroke-width="4" stroke-linejoin="round"/>' +
            '<g stroke="#a5d8ff" stroke-width="2.4" stroke-linecap="round"><path d="M38 60 H120 M38 76 H120 M38 92 H120 M38 108 H120 M38 124 H104"/></g>' +
            '<path d="M48 40 V128" stroke="#ffa8a8" stroke-width="2.4"/>' +
            '<path d="M106 24 L106 50 L132 50 Z" fill="#dee2e6" stroke="#868e96" stroke-width="3.5" stroke-linejoin="round"/>' +
            '<path d="M32 32 L32 126" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.9"/></g>',
            lin("pbA", "#ffffff", "#e9ecef"));
    }
    /** Sobre de papel café (kraft): del color de la lija, pero liso, con su solapa y un sello. */
    function papelKraft() {
        return de160('<g transform="rotate(5 80 80)">' +
            '<rect x="20" y="40" width="120" height="84" rx="6" fill="url(#pkA)" stroke="#8a5a2b" stroke-width="4"/>' +
            '<path d="M20 44 L80 88 L140 44" fill="#e0b27a" stroke="#8a5a2b" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M20 120 L66 82 M140 120 L94 82" stroke="#a87442" stroke-width="3" opacity="0.6"/>' +
            '<circle cx="80" cy="88" r="9" fill="#e03131" stroke="#a61e1e" stroke-width="3"/>' +
            '<path d="M28 52 L28 114" stroke="#fff3e0" stroke-width="5" stroke-linecap="round" opacity="0.75"/></g>',
            lin("pkA", "#f0c890", "#cf9a5e"));
    }
    /** Almohadilla de seda: cojincito brillante con cuatro botones en las puntas. */
    function almohadillaSeda() {
        return de160('<path d="M30 46 C50 38 110 38 130 46 C140 70 140 92 130 116 C110 124 50 124 30 116 C20 92 20 70 30 46 Z" fill="url(#as)" stroke="#9c36b5" stroke-width="4" stroke-linejoin="round"/>' +
            '<circle cx="30" cy="46" r="6" fill="#9c36b5"/><circle cx="130" cy="46" r="6" fill="#9c36b5"/><circle cx="30" cy="116" r="6" fill="#9c36b5"/><circle cx="130" cy="116" r="6" fill="#9c36b5"/>' +
            '<path d="M58 80 C 70 74 90 74 102 80" stroke="#ae3ec9" stroke-width="2.5" fill="none" opacity="0.5"/>' +
            '<path d="M46 64 C70 56 96 58 116 66" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity="0.8"/>',
            '<linearGradient id="as" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3d9fa"/><stop offset="0.45" stop-color="#da77f2"/><stop offset="0.6" stop-color="#f8f0fc"/><stop offset="1" stop-color="#be4bdb"/></linearGradient>');
    }
    function mallaMetalica() {
        return de160('<rect x="26" y="34" width="108" height="98" rx="8" fill="#f1f3f5" stroke="url(#mmb)" stroke-width="8"/>' +
            '<rect x="30" y="38" width="100" height="90" fill="url(#mm)"/>' +
            '<path d="M34 44 L80 40" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.8"/>',
            '<pattern id="mm" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0 H14 M0 0 V14" stroke="#868e96" stroke-width="3"/></pattern>' +
            '<linearGradient id="mmb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#dee2e6"/><stop offset="1" stop-color="#868e96"/></linearGradient>');
    }
    function esponjaAlambre() {
        return de160('<ellipse cx="80" cy="88" rx="56" ry="42" fill="url(#ea)" stroke="#495057" stroke-width="4"/>' +
            '<g fill="none" stroke="#868e96" stroke-width="2.5" stroke-linecap="round"><path d="M34 82 q10 -14 20 0 t20 0 t20 0 t20 0 t12 0"/><path d="M36 98 q10 -14 20 0 t20 0 t20 0 t20 0 t10 0"/><path d="M46 68 q10 -12 20 0 t20 0 t20 0 t10 0"/><path d="M48 112 q10 -12 20 0 t20 0 t20 0 t8 0"/></g>' +
            '<g stroke="#ced4da" stroke-width="2" stroke-linecap="round"><path d="M28 72 l-8 -6 M132 74 l9 -5 M40 122 l-7 7 M124 118 l8 6 M80 44 l0 -9"/></g>',
            rad("ea", "#f1f3f5", "#6c757d", 0.4, 0.35));
    }
    function colador() {
        return de160('<path d="M108 74 L146 60" stroke="#868e96" stroke-width="9" stroke-linecap="round"/><circle cx="146" cy="60" r="5" fill="none" stroke="#495057" stroke-width="3"/>' +
            '<path d="M22 72 L110 72 C 110 112 92 130 66 130 C 40 130 22 112 22 72 Z" fill="url(#co)" stroke="#495057" stroke-width="4"/>' +
            '<g fill="#495057" opacity="0.55">' + (function () { var s = ""; for (var y = 84; y < 124; y += 10) for (var x = 34; x < 104; x += 10) { var dx = (x - 66) / 44, dy = (y - 72) / 58; if (dx * dx + dy * dy < 0.95) s += '<circle cx="' + x + '" cy="' + y + '" r="2.2"/>'; } return s; })() + '</g>' +
            '<ellipse cx="66" cy="72" rx="46" ry="9" fill="#dee2e6" stroke="#495057" stroke-width="4"/>' +
            '<path d="M34 90 C 36 104 44 114 54 120" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.7"/>',
            lin("co", "#e9ecef", "#868e96", true));
    }

    // ------------------------------------------------------------------ Sedita, insignia

    /** Sedita: un gusano de seda regordete y blanco, con gafas de laboratorio y un hilo de seda que sale ondulando (≈160 px). */
    function mota() {
        var c = '<ellipse cx="80" cy="150" rx="56" ry="7" fill="#000" opacity="0.16"/>' +
            '<path d="M14 118 C 6 104 18 92 10 80" stroke="#e599f7" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.9"/>';
        var seg = [[30, 126, 17], [50, 124, 20], [72, 118, 24], [96, 104, 28]];
        seg.forEach(function (s) {
            c += '<ellipse cx="' + s[0] + '" cy="' + (s[1] + s[2] - 4) + '" rx="5" ry="4" fill="#d0bfff"/>';
            c += '<circle cx="' + s[0] + '" cy="' + s[1] + '" r="' + s[2] + '" fill="url(#gsA)" stroke="#9775fa" stroke-width="3"/>';
        });
        c += '<circle cx="112" cy="70" r="34" fill="url(#gsA)" stroke="#9775fa" stroke-width="3.5"/>' +
            '<path d="M100 40 C 96 28 92 24 86 22 M124 40 C 130 28 134 24 140 22" stroke="#7048e8" stroke-width="3.5" fill="none" stroke-linecap="round"/>' +
            '<circle cx="86" cy="22" r="5" fill="#f783ac"/><circle cx="140" cy="22" r="5" fill="#f783ac"/>' +
            '<path d="M80 62 C 96 56 128 56 144 62" stroke="#495057" stroke-width="4" fill="none"/>' +
            '<circle cx="100" cy="66" r="12" fill="#e3fafc" stroke="#0b7285" stroke-width="4"/><circle cx="128" cy="66" r="12" fill="#e3fafc" stroke="#0b7285" stroke-width="4"/>' +
            '<path d="M112 66 L116 66" stroke="#0b7285" stroke-width="4"/>' +
            '<ellipse cx="101" cy="68" rx="4.5" ry="5.5" fill="#212529"/><ellipse cx="129" cy="68" rx="4.5" ry="5.5" fill="#212529"/>' +
            '<circle cx="103" cy="65" r="1.8" fill="#fff"/><circle cx="131" cy="65" r="1.8" fill="#fff"/>' +
            '<path d="M104 88 C 109 94 119 94 124 88" stroke="#5f3dc4" stroke-width="3.5" fill="none" stroke-linecap="round"/>' +
            '<ellipse cx="90" cy="84" rx="6" ry="3.5" fill="#ff8787" opacity="0.6"/><ellipse cx="138" cy="84" rx="6" ry="3.5" fill="#ff8787" opacity="0.6"/>' +
            '<path d="M60 108 C 66 102 78 100 84 104" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.8"/>';
        return svg(160, 160, c, rad("gsA", "#ffffff", "#e5dbff", 0.38, 0.3));
    }
    /** Insignia: carrete de madera con hilo de seda lila brillante y una hebra suelta que ondea. */
    function insignia() {
        var h = "";
        for (var y = 44; y <= 78; y += 5) h += '<path d="M42 ' + y + ' Q 60 ' + (y + 3) + ' 78 ' + y + '"/>';
        return svg(120, 120, '<circle cx="60" cy="60" r="56" fill="url(#ig)" stroke="#ae3ec9" stroke-width="5"/>' +
            '<rect x="34" y="30" width="52" height="12" rx="5" fill="#d9a066" stroke="#8a5a2b" stroke-width="3"/>' +
            '<rect x="34" y="80" width="52" height="12" rx="5" fill="#d9a066" stroke="#8a5a2b" stroke-width="3"/>' +
            '<rect x="40" y="42" width="40" height="38" fill="#cc5de8" stroke="#862e9c" stroke-width="3"/>' +
            '<g stroke="#e599f7" stroke-width="2" fill="none">' + h + '</g>' +
            '<path d="M46 46 L46 76" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.8"/>' +
            '<path d="M80 60 C 92 58 92 74 100 72 C 106 70 104 84 98 92" stroke="#cc5de8" stroke-width="3" fill="none" stroke-linecap="round"/>', rad("ig", "#f8f0fc", "#e599f7"));
    }

    // ------------------------------------------------------------------ lista y rasterizado

    function lista() {
        return [
            ["punto", punto(), 1], ["chispa", chispa(), 1], ["estrellita", estrellita(), 1], ["aro", aro(), 1], ["burbuja", burbuja(), 1],
            ["resplandor", resplandor(), 1], ["sombra", sombra(), 1], ["brillo", brillo(), 1], ["confeti", confeti(), 1],
            ["grano", grano(), 1], ["pelusa", pelusa(), 1], ["hilacha", hilacha(), 1], ["gota", gota(), 1.4],
            ["obj-mantaSeda", mantaSeda(), 2], ["obj-telaSuave", telaSuave(), 2], ["obj-cintaRaso", cintaRaso(), 2], ["obj-panueloSeda", panueloSeda(), 2],
            ["obj-corbata", corbata(), 2], ["obj-sacoYute", sacoYute(), 2], ["obj-papelPeriodico", papelPeriodico(), 2],
            ["obj-papelBond", papelBond(), 2], ["obj-papelKraft", papelKraft(), 2], ["obj-almohadillaSeda", almohadillaSeda(), 2],
            ["obj-mallaMetalica", mallaMetalica(), 2], ["obj-esponjaAlambre", esponjaAlambre(), 2], ["obj-colador", colador(), 2],
            ["mota", mota(), 1.6], ["insignia", insignia(), 1.4]
        ];
    }
    function listaCompleta(ids) {
        var propios = lista(), salvo = {};
        propios.forEach(function (p) { salvo[p[0]] = true; });
        var inv = global.InventarioTexturas;
        return propios.concat(inv ? inv.dibujos(ids, 2, salvo) : []);
    }
    function rasterizar(clave, fuente, k) {
        return new Promise(function (resolve) {
            var img = new Image();
            img.onload = function () {
                var c = document.createElement("canvas");
                c.width = Math.max(1, Math.round(img.width * k));
                c.height = Math.max(1, Math.round(img.height * k));
                c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
                c.__escala = k;
                cache[clave] = c;
                resolve(true);
            };
            img.onerror = function () { console.warn("[GraficosPareja] no se pudo dibujar", clave); resolve(false); };
            img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(fuente);
        });
    }
    function preparar(ids) {
        if (!listo) listo = Promise.all(listaCompleta(ids).map(function (p) { return rasterizar(p[0], p[1], p[2]); }));
        return listo;
    }

    global.GraficosPareja = {
        preparar: preparar,
        lienzo: function (clave) { return cache[clave] || null; },
        claves: function () { return Object.keys(cache); }
    };
})(typeof window !== "undefined" ? window : globalThis);
