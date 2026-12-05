/**
 * GraficosPareja — dibujos propios de «Identificación de la Textura Porosa y Flexible (esponja)» (window.GraficosPareja,
 * § 18): SVG rasterizado una vez antes de montar la escena. Los objetos vienen del inventario común
 * (../../SuaveOAspero/comun/inventario-texturas.js); aquí van los que no están en él o se dibujan a propósito: la esponja
 * de baño, el bloque de espuma, la esponja de mar, la esponjita de maquillaje y el bloque de madera (nuevos), y el vidrio,
 * la hoja seca y el papel periódico (copiados del Vidrio). También Esponjín el ayudante (clave «mota»), la insignia-pompa
 * y las partículas.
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

    // ------------------------------------------------------------------ objetos copiados del Vidrio

    /** Lámina de cristal: cuadro transparente de bordes redondeados, de pie sobre una base, con marco de luz. */
    function cristal() {
        return de160('<ellipse cx="80" cy="136" rx="50" ry="7" fill="#0b7285" opacity="0.16"/>' +
            '<rect x="44" y="120" width="72" height="14" rx="6" fill="#adb5bd" stroke="#495057" stroke-width="3"/>' +
            '<rect x="34" y="24" width="92" height="100" rx="14" fill="#e3fafc" fill-opacity="0.32" stroke="#3bc9db" stroke-width="5"/>' +
            '<rect x="40" y="30" width="80" height="88" rx="10" fill="none" stroke="#fff" stroke-width="2.5" opacity="0.8"/>' +
            '<path d="M50 40 L 72 40 L 48 92 Z" fill="#fff" opacity="0.55"/>' +
            '<path d="M84 38 L 92 38 L 66 108 L 58 108 Z" fill="#fff" opacity="0.35"/>' +
            '<path d="M112 92 L 112 110" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.8"/>' +
            '<g opacity="0.85"><circle cx="122" cy="40" r="2.6" fill="#ff8787"/><circle cx="123" cy="48" r="2.6" fill="#ffd43b"/><circle cx="123" cy="56" r="2.6" fill="#4dabf7"/></g>');
    }
    /** Piedra lisa: canto rodado gris azulado, ovalado y pulido, con un reflejo grande de brillo. */
    function piedraLisa() {
        return de160('<ellipse cx="80" cy="132" rx="56" ry="9" fill="#000" opacity="0.15"/>' +
            '<path d="M24 92 C 20 62 50 44 82 44 C 116 44 142 62 138 92 C 136 118 110 128 80 128 C 48 128 26 118 24 92 Z" fill="url(#pl)" stroke="#495057" stroke-width="4"/>' +
            '<path d="M44 66 C 58 54 80 52 98 56" stroke="#fff" stroke-width="9" fill="none" stroke-linecap="round" opacity="0.8"/>' +
            '<ellipse cx="112" cy="70" rx="6" ry="4" fill="#fff" opacity="0.7"/>' +
            '<path d="M40 104 C 60 116 100 118 124 104" stroke="#868e96" stroke-width="3" fill="none" opacity="0.5"/>',
            rad("pl", "#dee2e6", "#868e96", 0.4, 0.3));
    }
    function hojaSeca() {
        return de160('<path d="M30 128 C24 84 46 40 104 26 C114 24 126 22 134 24 C132 40 130 58 124 74 L132 78 L118 86 C108 108 84 126 52 130 L44 120 L40 132 Z" fill="url(#hs)" stroke="#843108" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M36 128 C60 96 92 60 128 30" fill="none" stroke="#843108" stroke-width="4" stroke-linecap="round"/>' +
            '<g fill="none" stroke="#843108" stroke-width="2.5" stroke-linecap="round"><path d="M64 96 L52 76 M80 80 L72 58 M96 64 L92 44 M70 90 L92 98 M88 72 L112 76"/></g>',
            '<linearGradient id="hs" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffc078"/><stop offset="0.6" stop-color="#e8590c"/><stop offset="1" stop-color="#a0410b"/></linearGradient>');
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
    /** Astilla: trocito irregular (lo crujiente que se quiebra). */
    function astilla() { return svg(22, 14, '<path d="M1 7 L8 1 L21 4 L14 13 L4 12 Z" fill="#fff"/>'); }

    // ------------------------------------------------------------------ objetos nuevos (§ 18.4)

    /** Esponja de baño: bloque amarillo redondeado, blando, lleno de poros de varios tamaños, con una pompa encima. */
    function esponja() {
        var p = "", r = [[48, 58, 7], [70, 50, 4], [96, 56, 6], [116, 66, 4], [40, 84, 4], [62, 78, 8], [88, 84, 5], [112, 92, 7], [52, 106, 6], [76, 104, 4], [98, 110, 6], [124, 112, 4], [34, 112, 3], [82, 64, 3], [66, 120, 3]];
        r.forEach(function (h) { p += '<ellipse cx="' + h[0] + '" cy="' + h[1] + '" rx="' + h[2] + '" ry="' + (h[2] * 0.8) + '" fill="#e8a400"/><ellipse cx="' + (h[0] - 1) + '" cy="' + (h[1] - 1) + '" rx="' + (h[2] * 0.7) + '" ry="' + (h[2] * 0.5) + '" fill="#b77d00"/>'; });
        return de160('<ellipse cx="80" cy="134" rx="58" ry="8" fill="#000" opacity="0.15"/>' +
            '<path d="M24 52 C 22 36 38 32 80 34 C 122 32 140 38 138 54 L 138 112 C 140 128 122 130 80 130 C 38 130 20 128 22 112 Z" fill="url(#esA)" stroke="#d9a400" stroke-width="4"/>' +
            '<path d="M30 46 C 50 40 110 40 132 46" stroke="#fff3bf" stroke-width="6" fill="none" stroke-linecap="round" opacity="0.8"/>' + p +
            '<circle cx="122" cy="26" r="12" fill="#fff" fill-opacity="0.25" stroke="#fff" stroke-width="2.5"/><path d="M116 22 Q 118 18 123 17" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/>',
            lin("esA", "#ffe066", "#fcc419"));
    }
    /** Bloque de espuma: un cubo de espuma blanco crema en perspectiva, con poros finos en las tres caras. */
    function espuma() {
        var p = "";
        for (var i = 0; i < 26; i++) { var x = 34 + (i * 37) % 70, y = 66 + (i * 23) % 60; p += '<circle cx="' + x + '" cy="' + y + '" r="' + (1.6 + (i % 3)) + '" fill="#d6c99a"/>'; }
        for (var j = 0; j < 10; j++) p += '<circle cx="' + (112 + (j * 7) % 18) + '" cy="' + (56 + (j * 13) % 62) + '" r="1.8" fill="#c2b47e"/>';
        for (var k = 0; k < 8; k++) p += '<circle cx="' + (44 + (k * 17) % 70) + '" cy="' + (44 + (k * 5) % 12) + '" r="1.6" fill="#d6c99a"/>';
        return de160('<ellipse cx="80" cy="136" rx="58" ry="8" fill="#000" opacity="0.15"/>' +
            '<path d="M28 58 L 106 58 L 106 132 L 28 132 Z" fill="#fff8db" stroke="#c2b47e" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M28 58 L 50 36 L 130 36 L 106 58 Z" fill="#fffdf0" stroke="#c2b47e" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M106 58 L 130 36 L 130 108 L 106 132 Z" fill="#f1e5b8" stroke="#c2b47e" stroke-width="4" stroke-linejoin="round"/>' + p +
            '<path d="M36 66 L 36 92" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.8"/>');
    }
    /** Esponja de mar: forma natural, ondulada y anaranjada, con poros grandes y redondos. */
    function esponjaMar() {
        var p = "", r = [[56, 60, 8], [84, 52, 6], [108, 64, 7], [46, 88, 6], [72, 82, 9], [100, 92, 6], [122, 96, 5], [60, 112, 6], [88, 112, 7], [112, 118, 4], [36, 112, 4]];
        r.forEach(function (h) { p += '<circle cx="' + h[0] + '" cy="' + h[1] + '" r="' + h[2] + '" fill="#a04a00"/><circle cx="' + (h[0] - 1.5) + '" cy="' + (h[1] - 1.5) + '" r="' + (h[2] * 0.55) + '" fill="#6b2f00"/>'; });
        return de160('<ellipse cx="80" cy="134" rx="56" ry="8" fill="#000" opacity="0.15"/>' +
            '<path d="M26 104 C 18 80 30 56 44 50 C 46 34 62 30 74 38 C 86 26 106 30 110 44 C 128 44 140 60 134 78 C 144 92 140 118 122 124 C 108 134 86 130 74 128 C 58 134 34 128 26 104 Z" fill="url(#emA)" stroke="#c2410c" stroke-width="4" stroke-linejoin="round"/>' + p +
            '<path d="M48 54 C 56 46 66 44 74 46" stroke="#ffd8a8" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.8"/>',
            rad("emA", "#ffc078", "#f76707"));
    }
    /** Esponja de maquillaje: una cuña rosada, suave y redondeada, con poros finitos. */
    function esponjaMaquillaje() {
        var p = "";
        for (var i = 0; i < 22; i++) p += '<circle cx="' + (40 + (i * 29) % 80) + '" cy="' + (72 + (i * 17) % 50) + '" r="' + (1.4 + (i % 2)) + '" fill="#e64980" opacity="0.55"/>';
        return de160('<ellipse cx="80" cy="134" rx="56" ry="8" fill="#000" opacity="0.15"/>' +
            '<path d="M24 126 L 40 54 C 44 40 60 36 70 44 L 136 112 C 142 120 138 128 128 128 L 34 130 C 26 130 22 128 24 126 Z" fill="url(#mqA)" stroke="#d6336c" stroke-width="4" stroke-linejoin="round"/>' + p +
            '<path d="M44 60 C 48 50 58 46 64 50" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.8"/>',
            lin("mqA", "#ffdeeb", "#f783ac"));
    }
    /** Bloque de madera: un taco de madera clara con vetas y poros oscuros (parece poroso, pero es duro). */
    function bloqueMadera() {
        var p = "";
        for (var i = 0; i < 14; i++) p += '<ellipse cx="' + (34 + (i * 31) % 66) + '" cy="' + (70 + (i * 19) % 54) + '" rx="2.6" ry="1.6" fill="#7a4a1c" opacity="0.8"/>';
        return de160('<ellipse cx="80" cy="136" rx="58" ry="8" fill="#000" opacity="0.15"/>' +
            '<path d="M26 60 L 104 60 L 104 132 L 26 132 Z" fill="url(#bmA)" stroke="#8a5a2b" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M26 60 L 48 38 L 128 38 L 104 60 Z" fill="#e8c08a" stroke="#8a5a2b" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M104 60 L 128 38 L 128 110 L 104 132 Z" fill="#b97a3c" stroke="#8a5a2b" stroke-width="4" stroke-linejoin="round"/>' +
            '<g fill="none" stroke="#a0662b" stroke-width="2.5" opacity="0.75"><path d="M30 76 C 50 70 70 82 100 74"/><path d="M30 96 C 54 90 74 104 100 94"/><path d="M30 116 C 52 110 76 122 100 114"/>' +
            '<ellipse cx="88" cy="49" rx="16" ry="5"/><ellipse cx="88" cy="49" rx="8" ry="2.5"/></g>' + p,
            lin("bmA", "#ddb07a", "#c48a4e"));
    }

    // ------------------------------------------------------------------ Esponjín, insignia y piezas del taller

    /** Esponjín: una esponja amarilla con poros, gafas de nadar celestes, sonrisa y bracitos; una pompa en la cabeza. */
    function mota() {
        return svg(160, 160, '<ellipse cx="80" cy="152" rx="44" ry="7" fill="#000" opacity="0.16"/>' +
            '<path d="M30 132 L 20 142 M130 132 L 140 142" stroke="#e8a400" stroke-width="7" stroke-linecap="round"/>' +
            '<path d="M26 96 L 12 82 M134 96 L 148 82" stroke="#e8a400" stroke-width="7" stroke-linecap="round"/>' +
            '<circle cx="12" cy="80" r="6" fill="#ffe066" stroke="#e8a400" stroke-width="3"/><circle cx="148" cy="80" r="6" fill="#ffe066" stroke="#e8a400" stroke-width="3"/>' +
            '<path d="M28 44 C 26 30 40 28 80 28 C 120 28 134 30 132 44 L 132 128 C 132 140 120 142 80 142 C 40 142 28 140 28 128 Z" fill="url(#mtA)" stroke="#e8a400" stroke-width="4"/>' +
            '<g fill="#e8a400"><ellipse cx="42" cy="48" rx="5" ry="4"/><ellipse cx="118" cy="50" rx="6" ry="5"/><ellipse cx="40" cy="118" rx="6" ry="5"/><ellipse cx="120" cy="120" rx="5" ry="4"/><ellipse cx="62" cy="132" rx="4" ry="3"/><ellipse cx="102" cy="134" rx="5" ry="3.5"/><ellipse cx="84" cy="42" rx="3.5" ry="3"/></g>' +
            '<path d="M32 74 C 50 66 110 66 128 74" stroke="#1098ad" stroke-width="5" fill="none"/>' +
            '<circle cx="62" cy="78" r="15" fill="#e3fafc" stroke="#1098ad" stroke-width="5"/><circle cx="98" cy="78" r="15" fill="#e3fafc" stroke="#1098ad" stroke-width="5"/>' +
            '<ellipse cx="63" cy="80" rx="5" ry="6" fill="#212529"/><ellipse cx="99" cy="80" rx="5" ry="6" fill="#212529"/>' +
            '<circle cx="65" cy="77" r="2" fill="#fff"/><circle cx="101" cy="77" r="2" fill="#fff"/>' +
            '<path d="M62 104 C 70 116 90 116 98 104" stroke="#a61e4d" stroke-width="4" fill="#ff8787" stroke-linecap="round"/>' +
            '<ellipse cx="46" cy="100" rx="7" ry="4" fill="#ff8787" opacity="0.6"/><ellipse cx="114" cy="100" rx="7" ry="4" fill="#ff8787" opacity="0.6"/>' +
            '<circle cx="80" cy="14" r="11" fill="#fff" fill-opacity="0.25" stroke="#74c0fc" stroke-width="2.5"/><path d="M74 10 Q 76 6 81 5" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/>',
            lin("mtA", "#fff3bf", "#ffd43b"));
    }
    /** Insignia: una pompa grande con una esponjita sonriente dentro y pompitas alrededor. */
    function insignia() {
        return svg(120, 120, '<circle cx="60" cy="60" r="56" fill="url(#ig)" stroke="#0ca678" stroke-width="5"/>' +
            '<rect x="34" y="46" width="52" height="36" rx="10" fill="#ffe066" stroke="#e8a400" stroke-width="3.5"/>' +
            '<g fill="#e8a400"><circle cx="44" cy="54" r="3"/><circle cx="76" cy="56" r="3.5"/><circle cx="48" cy="74" r="3"/><circle cx="78" cy="74" r="2.5"/></g>' +
            '<circle cx="54" cy="62" r="2.5" fill="#212529"/><circle cx="68" cy="62" r="2.5" fill="#212529"/><path d="M54 70 C 58 75 64 75 68 70" stroke="#a61e4d" stroke-width="2.5" fill="none" stroke-linecap="round"/>' +
            '<circle cx="90" cy="34" r="8" fill="#fff" fill-opacity="0.35" stroke="#fff" stroke-width="2.5"/><circle cx="28" cy="36" r="5" fill="#fff" fill-opacity="0.35" stroke="#fff" stroke-width="2"/><circle cx="94" cy="88" r="5" fill="#fff" fill-opacity="0.35" stroke="#fff" stroke-width="2"/>' +
            '<path d="M30 28 Q 40 18 54 18" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.8"/>', rad("ig", "#e6fcf5", "#63e6be"));
    }
    /** Nenúfar (hoja redonda con una muesca) para las partículas del estanque. */
    function hojita() { return svg(40, 30, '<path d="M20 15 L 36 8 C 40 14 38 26 20 28 C 4 28 0 18 4 10 C 8 2 20 0 30 4 Z" fill="#fff"/>'); }

    // ------------------------------------------------------------------ lista y rasterizado

    function lista() {
        return [
            ["punto", punto(), 1], ["chispa", chispa(), 1], ["estrellita", estrellita(), 1], ["aro", aro(), 1], ["burbuja", burbuja(), 1.4],
            ["resplandor", resplandor(), 1], ["sombra", sombra(), 1], ["brillo", brillo(), 1], ["confeti", confeti(), 1],
            ["grano", grano(), 1], ["pelusa", pelusa(), 1], ["gota", gota(), 1.4], ["astilla", astilla(), 1], ["hojita", hojita(), 1],
            ["obj-esponja", esponja(), 2], ["obj-espuma", espuma(), 2], ["obj-esponjaMar", esponjaMar(), 2], ["obj-esponjaMaquillaje", esponjaMaquillaje(), 2],
            ["obj-bloqueMadera", bloqueMadera(), 2], ["obj-panelVidrio", cristal(), 2], ["obj-piedraLisa", piedraLisa(), 2], ["obj-hojaSeca", hojaSeca(), 2],
            ["obj-papelPeriodico", papelPeriodico(), 2],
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
