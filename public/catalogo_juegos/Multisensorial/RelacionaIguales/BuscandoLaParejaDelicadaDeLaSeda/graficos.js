/**
 * GraficosPareja — dibujos propios de «¡Buscando la Pareja Delicada de la Seda!» (window.GraficosPareja): SVG rasterizado
 * una vez antes de montar la escena. Los objetos vienen del inventario común (../../SuaveOAspero/comun/inventario-texturas.js);
 * aquí van los que no están en él o que este juego dibuja distinto (manta de seda, pañuelo, terciopelo, saco de yute,
 * piedra lisa, bloque de madera, retazo de seda, hoja de lija, roca, esponja de baño, azulejo, vidrio, tela suave,
 * bloque de espuma), Sedita la gusanita de seda (clave «mota», como en el motor del Algodón), los íconos de unión
 * (la trenza de las telas), el símbolo de pareja del cofre, el banderín de la guirnalda, la medalla y las partículas.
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
        return svg(240, 240, '<ellipse cx="80" cy="140" rx="54" ry="8" fill="#000" opacity="0.15"/>' + cuerpo, defs, "0 0 160 160");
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
    function nota() { return svg(30, 40, '<ellipse cx="10" cy="32" rx="9" ry="7" fill="#fff"/><rect x="16" y="4" width="4" height="30" fill="#fff"/><path d="M20 4 Q 30 8 28 18 Q 24 10 20 12 Z" fill="#fff"/>'); }

    // ------------------------------------------------------------------ objetos que no están en el inventario

    /** Manta de seda: una tela grande y brillante doblada en ondas, color lila perla, con reflejos largos. */
    function mantaSeda() {
        return de160('<path d="M14 58 C 40 40 60 70 84 52 C 108 34 128 60 148 46 L 146 110 C 126 126 104 98 80 116 C 56 134 36 104 16 120 Z" fill="url(#ms)" stroke="#9c36b5" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M16 120 C 36 104 56 134 80 116 C 104 98 126 126 146 110 L 146 122 C 126 138 104 110 80 128 C 56 146 36 116 16 132 Z" fill="#c084fc" stroke="#9c36b5" stroke-width="3.5" stroke-linejoin="round"/>' +
            '<path d="M26 60 C 46 50 62 74 84 60 C 104 46 122 64 138 56" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" opacity="0.85"/>' +
            '<path d="M30 92 C 50 80 66 104 86 90 C 106 76 122 96 138 86" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.5"/>' +
            '<path d="M50 50 C 48 74 54 98 50 120 M112 46 C 110 70 116 94 112 118" stroke="#e599f7" stroke-width="2.5" fill="none" opacity="0.7"/>' +
            '<g fill="#fff"><path d="M120 34 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3 z"/><circle cx="36" cy="44" r="3"/></g>',
            '<linearGradient id="ms" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f8f0fc"/><stop offset="0.3" stop-color="#e5dbff"/><stop offset="0.55" stop-color="#ffffff"/><stop offset="0.8" stop-color="#d0bfff"/><stop offset="1" stop-color="#b197fc"/></linearGradient>');
    }
    /** Retazo de seda (demo): un trocito de seda rosada atado con un lazo, distinto de la manta del reto. */
    function retazoSeda() {
        return de160('<path d="M30 46 C 56 34 98 52 130 40 C 138 66 126 96 132 124 C 100 134 60 118 28 128 C 34 100 22 72 30 46 Z" fill="url(#rs)" stroke="#d6336c" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M40 58 C 62 50 96 64 120 54" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" opacity="0.85"/>' +
            '<path d="M38 100 C 62 92 96 108 122 98" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round" opacity="0.5"/>' +
            '<path d="M80 40 C 78 70 84 100 80 126" stroke="#f06595" stroke-width="7" fill="none"/>' +
            '<path d="M80 80 C 64 64 54 74 62 86 C 68 94 76 88 80 80 C 84 88 92 94 98 86 C 106 74 96 64 80 80 Z" fill="#f06595" stroke="#c2255c" stroke-width="3" stroke-linejoin="round"/>' +
            '<circle cx="80" cy="80" r="5" fill="#c2255c"/>',
            lin("rs", "#fff0f6", "#fcc2d7"));
    }
    /** Terciopelo: un cojín de terciopelo granate con el brillo mate que cambia de tono y un botón al centro. */
    function terciopelo() {
        return de160('<path d="M26 44 C 56 34 104 34 134 44 C 144 72 144 100 134 126 C 104 136 56 136 26 126 C 16 100 16 72 26 44 Z" fill="url(#tc)" stroke="#862e9c" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M26 44 C 50 64 60 76 80 85 M134 44 C 110 64 100 76 80 85 M26 126 C 50 106 60 94 80 85 M134 126 C 110 106 100 94 80 85" stroke="#9c36b5" stroke-width="3" fill="none" opacity="0.6"/>' +
            '<circle cx="80" cy="85" r="7" fill="#e599f7" stroke="#862e9c" stroke-width="3"/>' +
            '<path d="M38 54 C 54 48 72 48 86 50" stroke="#f3d9fa" stroke-width="7" fill="none" stroke-linecap="round" opacity="0.6"/>' +
            '<g fill="#fcc419" stroke="#e67700" stroke-width="2"><circle cx="26" cy="44" r="6"/><circle cx="134" cy="44" r="6"/><circle cx="26" cy="126" r="6"/><circle cx="134" cy="126" r="6"/></g>',
            rad("tc", "#cc5de8", "#6a1b7a", 0.35, 0.3));
    }
    /** Saco de yute: costal pardo con trama gruesa, cordel atado y fibras sueltas que pican. */
    function sacoYute() {
        var trama = "";
        for (var i = 0; i < 9; i++) trama += '<path d="M' + (34 + i * 11) + ' 52 C ' + (32 + i * 11) + ' 90 ' + (36 + i * 11) + ' 110 ' + (32 + i * 11) + ' 132" stroke="#8a6a3a" stroke-width="2.5" fill="none" opacity="0.55"/>';
        for (var j = 0; j < 8; j++) trama += '<path d="M30 ' + (60 + j * 9) + ' L132 ' + (60 + j * 9) + '" stroke="#b08850" stroke-width="2.5" stroke-dasharray="6 3" opacity="0.6"/>';
        return de160('<path d="M50 30 C 60 38 100 38 110 30 L 104 50 C 134 60 140 100 132 128 C 110 138 50 138 28 128 C 20 100 26 60 56 50 Z" fill="url(#sy)" stroke="#6b4f2a" stroke-width="4" stroke-linejoin="round"/>' + trama +
            '<path d="M52 48 C 70 56 92 56 108 48" stroke="#5c3a1a" stroke-width="5" fill="none" stroke-linecap="round"/>' +
            '<path d="M106 48 C 120 44 124 56 116 60 M106 48 C 118 34 128 40 122 48" stroke="#5c3a1a" stroke-width="4" fill="none" stroke-linecap="round"/>' +
            '<path d="M28 100 l -8 -4 M30 118 l -9 2 M132 96 l 9 -5 M134 116 l 8 3 M70 134 l -2 8 M98 134 l 3 7" stroke="#8a6a3a" stroke-width="2.5" stroke-linecap="round"/>',
            lin("sy", "#d9b98a", "#a98352"));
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
    /** Bloque de madera: cubo de madera clara con vetas y anillos en la cara de arriba. */
    function madera() {
        return de160('<path d="M28 58 L90 42 L136 58 L74 76 Z" fill="#f4c98a" stroke="#8a5320" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M28 58 L74 76 L74 128 L28 110 Z" fill="#d9944a" stroke="#8a5320" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M74 76 L136 58 L136 110 L74 128 Z" fill="#e8a95c" stroke="#8a5320" stroke-width="4" stroke-linejoin="round"/>' +
            '<g fill="none" stroke="#b5702c" stroke-width="2.5" opacity="0.8"><ellipse cx="82" cy="59" rx="22" ry="7"/><ellipse cx="82" cy="59" rx="12" ry="3.8"/></g>' +
            '<path d="M84 90 C 100 86 112 92 128 84 M84 106 C 98 100 116 108 128 100 M36 76 C 46 84 56 82 66 92 M36 96 C 48 100 56 104 66 112" stroke="#a8652a" stroke-width="2.5" fill="none" stroke-linecap="round" opacity="0.7"/>');
    }
    function vidrio() {
        var c = '<ellipse cx="124" cy="214" rx="78" ry="12" fill="#000" opacity="0.15"/>' +
            '<path d="M52 44 L176 26 L196 196 L66 212 Z" fill="url(#vdA)" stroke="#4dabf7" stroke-width="5" stroke-linejoin="round"/>' +
            '<path d="M66 212 L196 196 L196 206 L68 222 Z" fill="#74c0fc" stroke="#339af0" stroke-width="3" stroke-linejoin="round"/>' +
            '<path d="M76 60 L104 56 L84 190 L72 192 Z" fill="#ffffff" opacity="0.75"/>' +
            '<path d="M118 50 L132 48 L116 186 L104 188 Z" fill="#ffffff" opacity="0.45"/>' +
            '<path d="M160 40 L170 38 L182 120" stroke="#ffffff" stroke-width="5" stroke-linecap="round" fill="none" opacity="0.8"/>' +
            '<circle cx="158" cy="172" r="7" fill="#ffffff" opacity="0.9"/>';
        return svg(240, 240, c, lin("vdA", "#e7f5ff", "#a5d8ff", true));
    }
    /** Rollo de tela suave: el cilindro enrollado y un tramo desenrollado con costura y pelusita. */
    function telaSuave() {
        return de160('<path d="M60 92 L140 104 L134 138 L54 126 Z" fill="url(#tejido)" stroke="#4dabf7" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M62 100 L136 111 M58 118 L132 129" stroke="#74c0fc" stroke-width="2" stroke-dasharray="4 4" fill="none"/>' +
            '<path d="M140 104 C 146 112 132 116 138 122 C 144 128 130 132 134 138" fill="none" stroke="#4dabf7" stroke-width="3"/>' +
            '<rect x="22" y="40" width="54" height="86" rx="10" fill="url(#rollo)" stroke="#1c7ed6" stroke-width="4"/>' +
            '<ellipse cx="49" cy="40" rx="27" ry="10" fill="#d0ebff" stroke="#1c7ed6" stroke-width="4"/>' +
            '<g fill="none" stroke="#74c0fc" stroke-width="2.5"><ellipse cx="49" cy="40" rx="18" ry="6.5"/><ellipse cx="49" cy="40" rx="10" ry="3.5"/></g>' +
            '<ellipse cx="49" cy="40" rx="4" ry="1.6" fill="#1c7ed6"/>' +
            '<path d="M32 56 L32 112" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity="0.75"/>' +
            '<path d="M22 70 H76 M22 96 H76" stroke="#a5d8ff" stroke-width="2"/>',
            '<pattern id="tejido" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#d0ebff"/><path d="M0 2.5 H10 M0 7.5 H10" stroke="#a5d8ff" stroke-width="2"/><path d="M2.5 0 V10 M7.5 0 V10" stroke="#e7f5ff" stroke-width="1.6"/></pattern>' +
            '<linearGradient id="rollo" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#74c0fc"/><stop offset="0.35" stop-color="#e7f5ff"/><stop offset="1" stop-color="#4dabf7"/></linearGradient>');
    }
    /** Pañuelo de seda: un cuadro brillante que cuelga de una punta, con pliegues, lunares y flecos. */
    function seda() {
        var flecos = "";
        for (var k = 1; k < 8; k++) {
            var t = k / 8, xi = 24 + 56 * t, yi = 78 + 56 * t, xd = 136 - 56 * t;
            flecos += '<path d="M' + xi.toFixed(1) + " " + (yi + 2).toFixed(1) + ' l -6 8" stroke="#ae3ec9" stroke-width="3" stroke-linecap="round"/>' +
                '<path d="M' + xd.toFixed(1) + " " + (yi + 2).toFixed(1) + ' l 6 8" stroke="#ae3ec9" stroke-width="3" stroke-linecap="round"/>';
        }
        return de160('<circle cx="80" cy="14" r="6" fill="none" stroke="#868e96" stroke-width="3"/><path d="M80 20 L80 26" stroke="#868e96" stroke-width="4" stroke-linecap="round"/>' +
            '<path d="M80 24 C 64 44 44 58 22 78 C 44 98 62 116 80 136 C 98 116 116 98 138 78 C 116 58 96 44 80 24 Z" fill="url(#sdA)" stroke="#9c36b5" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M80 30 C 76 60 84 100 80 130 M60 52 C 58 74 64 96 62 116 M100 52 C 98 74 104 96 102 116" stroke="#cc5de8" stroke-width="2.5" fill="none" opacity="0.6"/>' +
            '<path d="M70 40 C 54 56 46 70 40 80" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" opacity="0.85"/>' +
            '<path d="M92 46 C 98 66 96 90 90 108" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.55"/>' +
            '<path d="M80 40 L 122 78 L 80 120 L 38 78 Z" fill="none" stroke="#fff3bf" stroke-width="2.5" stroke-dasharray="5 4" opacity="0.8"/>' +
            '<g fill="#fff3bf"><circle cx="80" cy="60" r="4"/><circle cx="62" cy="80" r="4"/><circle cx="98" cy="80" r="4"/><circle cx="80" cy="100" r="4"/></g>' +
            flecos,
            '<linearGradient id="sdA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3d9fa"/><stop offset="0.35" stop-color="#da77f2"/><stop offset="0.55" stop-color="#f8f0fc"/><stop offset="1" stop-color="#ae3ec9"/></linearGradient>');
    }
    function espuma() {
        return de160('<path d="M28 60 L88 42 L134 58 L74 78 Z" fill="#8ce99a" stroke="#2b8a3e" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M28 60 L74 78 L74 126 L28 108 Z" fill="#51cf66" stroke="#2b8a3e" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M74 78 L134 58 L134 106 L74 126 Z" fill="#40c057" stroke="#2b8a3e" stroke-width="4" stroke-linejoin="round"/>' +
            '<g fill="#2f9e44" opacity="0.6"><circle cx="70" cy="58" r="3"/><circle cx="92" cy="54" r="2.5"/><circle cx="104" cy="62" r="3.5"/><circle cx="80" cy="66" r="2"/>' +
            '<circle cx="40" cy="78" r="3"/><circle cx="56" cy="88" r="2.5"/><circle cx="44" cy="98" r="3.5"/><circle cx="62" cy="106" r="2.5"/>' +
            '<circle cx="88" cy="96" r="3"/><circle cx="106" cy="86" r="3.5"/><circle cx="120" cy="80" r="2.5"/><circle cx="98" cy="108" r="2.5"/><circle cx="122" cy="98" r="3"/></g>');
    }
    /** Hoja de lija: rectángulo color arena con granitos de dos tonos, brillos puntuales y una esquina doblada. */
    function hoja(colA, colB, borde, granos, semilla) {
        var g = "", r = semilla || 7;
        if (granos) for (var i = 0; i < 230; i++) {
            r = (r * 9301 + 49297) % 233280; var x = 30 + (r / 233280) * 96; r = (r * 9301 + 49297) % 233280; var y = 30 + (r / 233280) * 98;
            if (x > 104 && y < 52 && (x - 104) > (52 - y) * 0.2) continue;
            g += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (1.1 + (i % 3) * 0.55).toFixed(1) + '" fill="' + (i % 5 === 0 ? "#fff8e6" : i % 2 ? "#8a5320" : "#b77a3b") + '"/>';
        }
        return de160('<path d="M26 26 L106 26 L132 52 L132 132 L26 132 Z" fill="url(#hj)" stroke="' + borde + '" stroke-width="4" stroke-linejoin="round" transform="rotate(-6 80 80)"/>' +
            '<g transform="rotate(-6 80 80)">' + g + '<path d="M106 26 L106 52 L132 52 Z" fill="' + colB + '" stroke="' + borde + '" stroke-width="3.5" stroke-linejoin="round"/>' +
            '<path d="M108 30 L108 49 L127 49" fill="none" stroke="#fff" stroke-width="2" opacity="0.6"/>' +
            '<path d="M32 36 L32 120" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.35"/></g>',
            lin("hj", colA, colB));
    }
    function lija() { return hoja("#f0c48a", "#c98548", "#7a4718", true, 7); }
    /** Roca irregular: bloque gris pardo de caras irregulares, aristas redondeadas y vetas. */
    function roca() {
        return de160('<path d="M24 118 L30 76 L58 44 L100 38 L132 62 L140 104 L118 128 L56 132 Z" fill="url(#rc)" stroke="#495057" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M58 44 L66 84 L30 76 M66 84 L118 128 M66 84 L132 62" fill="none" stroke="#5c5248" stroke-width="3" opacity="0.6"/>' +
            '<path d="M80 60 C 92 66 100 64 110 70 M44 100 C 54 98 60 106 72 104 M96 104 C 104 98 116 104 124 100" fill="none" stroke="#3b342e" stroke-width="2.5" stroke-linecap="round" opacity="0.55"/>' +
            '<g fill="#3b342e" opacity="0.45"><circle cx="90" cy="88" r="3"/><circle cx="104" cy="82" r="2.2"/><circle cx="48" cy="86" r="2.6"/><circle cx="76" cy="118" r="2.4"/><circle cx="116" cy="112" r="2.8"/></g>' +
            '<path d="M62 50 C 74 44 88 42 98 44" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.45"/>',
            rad("rc", "#b5a896", "#6c6256", 0.35, 0.3));
    }
    /** Esponja de baño natural: forma redondeada color arena con huecos grandes irregulares. */
    function esponjaBano() {
        var hoyos = [[58, 62, 9, 7], [86, 54, 7, 6], [108, 70, 10, 8], [48, 92, 8, 9], [76, 84, 11, 9], [104, 102, 8, 7], [66, 112, 7, 6], [92, 118, 6, 5], [124, 92, 5, 6], [38, 72, 5, 4]];
        var h = hoyos.map(function (o) { return '<ellipse cx="' + (o[0] + 1.5) + '" cy="' + (o[1] + 2) + '" rx="' + o[2] + '" ry="' + o[3] + '" fill="#fff6e0" opacity="0.7"/><ellipse cx="' + o[0] + '" cy="' + o[1] + '" rx="' + o[2] + '" ry="' + o[3] + '" fill="#a67c3d"/>'; }).join("");
        return de160('<path d="M30 86 C 24 54 54 36 82 38 C 116 36 140 58 136 88 C 140 116 112 134 82 132 C 50 134 26 116 30 86 Z" fill="url(#eb)" stroke="#a67c3d" stroke-width="4"/>' + h +
            '<path d="M50 50 C 62 42 78 42 88 44" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.6"/>',
            rad("eb", "#fbe9c6", "#d9b36f", 0.4, 0.3));
    }
    /** Azulejo: baldosa cuadrada azul brillante, del tamaño del ladrillo. */
    function azulejo() {
        return de160('<path d="M30 58 L104 46 L134 64 L60 78 Z" fill="#a5d8ff" stroke="#1864ab" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M30 58 L60 78 L60 120 L30 100 Z" fill="#1c7ed6" stroke="#1864ab" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M60 78 L134 64 L134 104 L60 120 Z" fill="url(#az)" stroke="#1864ab" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M72 84 L122 74 M70 96 L96 91" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.8"/>' +
            '<path d="M97 71 L97 112" stroke="#d0ebff" stroke-width="2" opacity="0.7"/><path d="M60 99 L134 84" stroke="#d0ebff" stroke-width="2" opacity="0.7"/>',
            lin("az", "#4dabf7", "#a5d8ff", true));
    }

    // ------------------------------------------------------------------ Sedita y piezas propias

    /** Sedita, la gusanita de seda del taller: cuerpo blanco perla de anillos, carita rosada, antenitas y un ovillo. */
    function mota() {
        var c = '<ellipse cx="80" cy="150" rx="58" ry="7" fill="#000" opacity="0.16"/>' +
            '<circle cx="132" cy="132" r="16" fill="#f783ac" stroke="#c2255c" stroke-width="3"/>' +
            '<path d="M120 126 C 130 120 140 126 146 134 M122 138 C 132 132 140 140 144 144 M126 120 C 134 126 136 136 132 146" stroke="#fcc2d7" stroke-width="2.5" fill="none"/>' +
            '<path d="M140 120 C 150 104 140 96 132 100" stroke="#f783ac" stroke-width="3" fill="none" stroke-linecap="round"/>';
        [[110, 132, 18], [88, 128, 21], [64, 118, 24]].forEach(function (s) {
            c += '<ellipse cx="' + s[0] + '" cy="' + s[1] + '" rx="' + s[2] + '" ry="' + (s[2] - 2) + '" fill="url(#sd)" stroke="#adb5bd" stroke-width="3.5"/>' +
                '<path d="M' + (s[0] - s[2] * 0.5) + " " + (s[1] - s[2] * 0.6) + ' q ' + (s[2] * 0.4) + ' -6 ' + (s[2] * 0.9) + ' 0" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>';
        });
        c += '<circle cx="48" cy="74" r="32" fill="url(#sd)" stroke="#adb5bd" stroke-width="4"/>' +
            '<path d="M36 46 C 30 30 24 24 18 22 M60 46 C 64 30 72 24 78 22" stroke="#868e96" stroke-width="3.5" fill="none" stroke-linecap="round"/>' +
            '<circle cx="18" cy="22" r="5" fill="#f783ac"/><circle cx="78" cy="22" r="5" fill="#f783ac"/>' +
            '<ellipse cx="38" cy="70" rx="6" ry="8" fill="#2b2d42"/><ellipse cx="60" cy="70" rx="6" ry="8" fill="#2b2d42"/>' +
            '<circle cx="40" cy="67" r="2.5" fill="#fff"/><circle cx="62" cy="67" r="2.5" fill="#fff"/>' +
            '<path d="M42 86 Q 49 92 56 86" stroke="#c2255c" stroke-width="3" fill="none" stroke-linecap="round"/>' +
            '<ellipse cx="28" cy="84" rx="6" ry="4" fill="#ffa8c5" opacity="0.8"/><ellipse cx="70" cy="84" rx="6" ry="4" fill="#ffa8c5" opacity="0.8"/>' +
            '<path d="M30 50 C 40 44 54 44 62 48" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.9"/>';
        return svg(160, 160, c, rad("sd", "#ffffff", "#e9ecef", 0.4, 0.3));
    }
    function medalla() {
        var c = '<path d="M70 10 L96 90 L120 80 L104 10 Z" fill="#4dabf7" stroke="#1864ab" stroke-width="4"/>' +
            '<path d="M130 10 L104 90 L80 80 L96 10 Z" fill="#f783ac" stroke="#a61e4d" stroke-width="4"/>' +
            '<circle cx="100" cy="140" r="58" fill="url(#md)" stroke="#e67700" stroke-width="7"/>' +
            '<circle cx="100" cy="140" r="44" fill="none" stroke="#fff3bf" stroke-width="4" stroke-dasharray="7 6"/>' +
            '<path d="M76 140 C 66 126 80 112 90 122 C 92 110 110 108 112 122 C 124 114 136 132 122 140 C 132 152 116 164 106 154 C 100 166 82 166 80 154 C 68 160 62 146 76 140 Z" fill="#fff" stroke="#e67700" stroke-width="3"/>';
        return svg(200, 210, c, rad("md", "#ffe066", "#f59f00"));
    }
    /** Medallón de pareja encontrada: dos círculos que se tocan, dentro de un aro dorado. */
    function insignia() {
        return svg(120, 120, '<circle cx="60" cy="60" r="54" fill="url(#ig)" stroke="#e67700" stroke-width="6"/>' +
            '<circle cx="44" cy="60" r="20" fill="#fff" opacity="0.9"/><circle cx="76" cy="60" r="20" fill="#fff" opacity="0.9"/>' +
            '<path d="M52 50 C 56 44 64 44 68 50 C 64 56 56 56 52 50 Z" fill="#f76707"/>', rad("ig", "#fff3bf", "#fcc419"));
    }
    function lupa() {
        return svg(200, 200, '<path d="M126 126 L182 182" stroke="#5c3a1a" stroke-width="22" stroke-linecap="round"/>' +
            '<path d="M126 126 L182 182" stroke="#c08a50" stroke-width="12" stroke-linecap="round"/>' +
            '<circle cx="80" cy="80" r="62" fill="#e7f5ff" fill-opacity="0.35" stroke="#fcc419" stroke-width="12"/>' +
            '<circle cx="80" cy="80" r="62" fill="none" stroke="#e67700" stroke-width="3"/>' +
            '<path d="M44 56 Q 58 36 82 34" stroke="#fff" stroke-width="8" fill="none" stroke-linecap="round" opacity="0.8"/>');
    }

    // ------------------------------------------------------------------ fusiones (blancas con detalle: se tiñen con el acento del grupo)

    function fusNube() { return svg(200, 140, '<path d="M30 110 C 4 108 6 74 34 74 C 30 40 70 26 92 46 C 104 18 152 22 156 56 C 186 54 196 96 170 108 C 168 124 140 128 128 118 C 112 134 80 134 70 120 C 56 130 34 126 30 110 Z" fill="#fff"/><path d="M50 78 C 58 64 74 60 86 66" stroke="#e9ecef" stroke-width="7" stroke-linecap="round" fill="none"/>'); }
    function fusBurbujas() { var c = ""; [[70, 80, 46], [130, 60, 34], [140, 120, 26], [50, 140, 22], [100, 140, 30]].forEach(function (b) { c += '<circle cx="' + b[0] + '" cy="' + b[1] + '" r="' + b[2] + '" fill="#fff" fill-opacity="0.35" stroke="#fff" stroke-width="5"/><path d="M' + (b[0] - b[2] * 0.5) + " " + (b[1] - b[2] * 0.3) + " q " + (b[2] * 0.2) + " " + (-b[2] * 0.4) + " " + (b[2] * 0.6) + " " + (-b[2] * 0.4) + '" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/>'; }); return svg(190, 180, c); }
    function fusCinta() { return svg(220, 120, '<path d="M10 70 C 50 10 80 110 120 50 C 150 10 180 90 210 40 L 210 66 C 180 116 150 36 120 76 C 80 136 50 36 10 96 Z" fill="#fff"/><path d="M20 76 C 50 36 80 116 116 64" stroke="#f1f3f5" stroke-width="5" fill="none"/>'); }
    function fusCristal() { return svg(160, 200, '<path d="M80 6 L140 70 L80 194 L20 70 Z" fill="#fff" fill-opacity="0.85" stroke="#fff" stroke-width="5" stroke-linejoin="round"/><path d="M20 70 L140 70 M80 6 L60 70 L80 194 L100 70 Z" stroke="#e9ecef" stroke-width="4" fill="none" stroke-linejoin="round"/>'); }
    function fusRoca() { return svg(200, 150, '<path d="M20 120 L36 60 L80 30 L136 36 L176 76 L184 124 Z" fill="#fff" stroke="#e9ecef" stroke-width="5" stroke-linejoin="round"/><path d="M60 70 L84 58 M110 60 L128 80 M70 100 L96 92 M136 104 L150 96" stroke="#dee2e6" stroke-width="6" stroke-linecap="round"/><path d="M36 60 C 56 50 70 56 80 30" stroke="#fff" stroke-width="10" fill="none" opacity="0.8"/>'); }
    function fusRemolino() { var c = '<path d="M100 100 m -70 0 a 70 70 0 1 1 70 70 a 52 52 0 1 1 -52 -52 a 34 34 0 1 1 34 34 a 18 18 0 1 1 -18 -18" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round"/>'; for (var i = 0; i < 14; i++) { var a = i * 0.9, r = 20 + i * 5.5; c += '<circle cx="' + (100 + Math.cos(a) * r).toFixed(1) + '" cy="' + (100 + Math.sin(a) * r).toFixed(1) + '" r="4" fill="#fff"/>'; } return svg(200, 200, c); }

    /** Trenza de hilos: dos hilos que se entrelazan y terminan en un lazo (unión de las telas delicadas). */
    function fusTrenza() {
        return svg(220, 140, '<path d="M10 70 C 40 20 60 120 90 70 C 120 20 140 120 170 70" stroke="#fff" stroke-width="12" fill="none" stroke-linecap="round"/>' +
            '<path d="M10 70 C 40 120 60 20 90 70 C 120 120 140 20 170 70" stroke="#f1f3f5" stroke-width="12" fill="none" stroke-linecap="round" opacity="0.85"/>' +
            '<path d="M170 70 C 150 40 196 30 196 58 C 196 76 176 74 170 70 C 176 66 200 70 204 92 C 206 112 168 104 170 70 Z" fill="#fff"/>' +
            '<circle cx="170" cy="70" r="8" fill="#e9ecef"/>');
    }
    /** Símbolo de pareja (espejo del cofre): dos telitas iguales dentro de un corazón. */
    function simboloPareja() {
        return svg(160, 140, '<path d="M80 130 C 20 92 4 60 16 34 C 28 8 64 8 80 34 C 96 8 132 8 144 34 C 156 60 140 92 80 130 Z" fill="#fff0f6" stroke="#f06595" stroke-width="7" stroke-linejoin="round"/>' +
            '<path d="M38 50 C 46 44 56 52 64 46 L 62 86 C 54 92 46 84 38 90 Z" fill="#d0bfff" stroke="#7048e8" stroke-width="3.5" stroke-linejoin="round"/>' +
            '<path d="M96 46 C 104 52 114 44 122 50 L 122 90 C 114 84 106 92 98 86 Z" fill="#d0bfff" stroke="#7048e8" stroke-width="3.5" stroke-linejoin="round"/>' +
            '<path d="M66 66 L94 66" stroke="#f06595" stroke-width="5" stroke-linecap="round" stroke-dasharray="4 5"/>');
    }
    /** Banderín de la guirnalda del jardín (blanco: se tiñe con el color de la tela). */
    function banderin() {
        return svg(80, 100, '<path d="M6 6 L74 6 L40 94 Z" fill="#fff" stroke="#dee2e6" stroke-width="4" stroke-linejoin="round"/><path d="M18 18 L62 18" stroke="#e9ecef" stroke-width="4" stroke-dasharray="5 4"/>');
    }
    /** Carrete de hilo (gema de progreso y adorno de la máquina). */
    function carrete() {
        return svg(80, 100, '<rect x="10" y="6" width="60" height="12" rx="4" fill="#c08a50" stroke="#7a4b1e" stroke-width="3"/><rect x="10" y="82" width="60" height="12" rx="4" fill="#c08a50" stroke="#7a4b1e" stroke-width="3"/>' +
            '<rect x="18" y="18" width="44" height="64" fill="#fff" stroke="#dee2e6" stroke-width="3"/>' +
            '<path d="M18 30 L62 26 M18 42 L62 38 M18 54 L62 50 M18 66 L62 62 M18 78 L62 74" stroke="#e9ecef" stroke-width="3"/>');
    }

    // ------------------------------------------------------------------ lista y rasterizado

    function lista() {
        return [
            ["punto", punto(), 1], ["chispa", chispa(), 1], ["estrellita", estrellita(), 1], ["aro", aro(), 1], ["burbuja", burbuja(), 1],
            ["resplandor", resplandor(), 1], ["sombra", sombra(), 1], ["brillo", brillo(), 1], ["confeti", confeti(), 1],
            ["grano", grano(), 1], ["pelusa", pelusa(), 1], ["nota", nota(), 1],
            ["obj-vidrio", vidrio(), 2], ["obj-telaSuave", telaSuave(), 2], ["obj-espuma", espuma(), 2], ["obj-lija", lija(), 2],
            ["obj-panuelo", seda(), 2], ["obj-mantaSeda", mantaSeda(), 2], ["obj-retazoSeda", retazoSeda(), 2], ["obj-terciopelo", terciopelo(), 2],
            ["obj-sacoYute", sacoYute(), 2], ["obj-piedraLisa", piedraLisa(), 2], ["obj-madera", madera(), 2],
            ["obj-roca", roca(), 2], ["obj-esponjaBano", esponjaBano(), 2], ["obj-azulejo", azulejo(), 2],
            ["mota", mota(), 1.6], ["medalla", medalla(), 1.6], ["insignia", insignia(), 1.4], ["lupa", lupa(), 1.4],
            ["fus-trenza", fusTrenza(), 1.4], ["simboloPareja", simboloPareja(), 1.4], ["banderin", banderin(), 1.4], ["carrete", carrete(), 1.4],
            ["fus-nube", fusNube(), 1.4], ["fus-burbujas", fusBurbujas(), 1.4], ["fus-cinta", fusCinta(), 1.4],
            ["fus-cristal", fusCristal(), 1.4], ["fus-roca", fusRoca(), 1.4], ["fus-remolino", fusRemolino(), 1.4]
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
