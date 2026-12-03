/**
 * GraficosPareja — dibujos propios de «¡Buscando la Pareja Suave del Algodón!» (window.GraficosPareja): SVG rasterizado
 * una vez antes de montar la escena. Los objetos vienen del inventario común (../../SuaveOAspero/comun/inventario-texturas.js);
 * aquí van los que no están en él (vidrio, tela suave, almohadilla y cinta de seda, bloque de espuma, hoja seca, saco de
 * yute), Mota la nubecita de algodón, los íconos de fusión de cada grupo, la medalla, la lupa y las partículas.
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
    function almohadillaSeda() {
        return de160('<path d="M30 46 C50 38 110 38 130 46 C140 70 140 92 130 116 C110 124 50 124 30 116 C20 92 20 70 30 46 Z" fill="url(#as)" stroke="#9c36b5" stroke-width="4" stroke-linejoin="round"/>' +
            '<circle cx="30" cy="46" r="6" fill="#9c36b5"/><circle cx="130" cy="46" r="6" fill="#9c36b5"/><circle cx="30" cy="116" r="6" fill="#9c36b5"/><circle cx="130" cy="116" r="6" fill="#9c36b5"/>' +
            '<path d="M46 64 C70 56 96 58 116 66" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity="0.8"/>',
            '<linearGradient id="as" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3d9fa"/><stop offset="0.45" stop-color="#da77f2"/><stop offset="0.6" stop-color="#f8f0fc"/><stop offset="1" stop-color="#be4bdb"/></linearGradient>');
    }
    /** Moño de cinta de satín: dos lazos brillantes, el nudo y dos puntas cortadas en V. */
    function cintaSatin() {
        return de160('<path d="M74 84 C 66 104 58 120 46 138 L 58 132 L 64 144 C 74 124 80 104 82 88 Z" fill="url(#csB)" stroke="#a61e4d" stroke-width="3.5" stroke-linejoin="round"/>' +
            '<path d="M86 84 C 94 104 102 120 114 138 L 102 132 L 96 144 C 86 124 80 104 78 88 Z" fill="url(#csB)" stroke="#a61e4d" stroke-width="3.5" stroke-linejoin="round"/>' +
            '<path d="M76 74 C 54 42 18 40 16 66 C 14 92 50 98 76 84 Z" fill="url(#csA)" stroke="#a61e4d" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M84 74 C 106 42 142 40 144 66 C 146 92 110 98 84 84 Z" fill="url(#csA)" stroke="#a61e4d" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M70 76 C 58 66 44 64 36 70 M90 76 C 102 66 116 64 124 70" stroke="#c2255c" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.7"/>' +
            '<path d="M26 60 C 34 50 48 50 58 58" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.9"/>' +
            '<path d="M102 58 C 112 50 126 50 134 60" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.9"/>' +
            '<rect x="68" y="66" width="24" height="26" rx="8" fill="url(#csN)" stroke="#a61e4d" stroke-width="4"/>' +
            '<path d="M74 72 L 74 86" stroke="#fff" stroke-width="3.5" stroke-linecap="round" opacity="0.85"/>',
            '<linearGradient id="csA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffdeeb"/><stop offset="0.35" stop-color="#f783ac"/><stop offset="0.55" stop-color="#fff0f6"/><stop offset="1" stop-color="#e64980"/></linearGradient>' +
            '<linearGradient id="csB" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e64980"/><stop offset="0.45" stop-color="#ffdeeb"/><stop offset="1" stop-color="#d6336c"/></linearGradient>' +
            rad("csN", "#fcc2d7", "#d6336c"));
    }
    /** Taco de lijar: bloque de madera con agarradera y la lija granulada por debajo, con aserrín. */
    function lija() {
        var granos = "", r = 7;
        for (var i = 0; i < 70; i++) { r = (r * 9301 + 49297) % 233280; var x = 26 + (r / 233280) * 108; r = (r * 9301 + 49297) % 233280; var y = 100 + (r / 233280) * 18; granos += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (1 + (i % 3) * 0.6).toFixed(1) + '" fill="' + (i % 3 ? "#7a3e12" : "#ffe8cc") + '"/>'; }
        return de160('<path d="M46 66 C 46 34 114 34 114 66" fill="none" stroke="#5c3a1a" stroke-width="18" stroke-linecap="round"/>' +
            '<path d="M46 66 C 46 34 114 34 114 66" fill="none" stroke="#d9a066" stroke-width="10" stroke-linecap="round"/>' +
            '<path d="M54 52 C 66 40 92 40 104 50" fill="none" stroke="#fff3bf" stroke-width="3" stroke-linecap="round" opacity="0.8"/>' +
            '<rect x="20" y="62" width="120" height="40" rx="8" fill="url(#ljM)" stroke="#5c3a1a" stroke-width="4"/>' +
            '<path d="M30 74 C 60 70 100 78 130 72 M30 88 C 64 84 98 92 130 86" stroke="#a0662c" stroke-width="2.5" fill="none" opacity="0.7"/>' +
            '<path d="M18 98 L142 98 L138 120 L22 120 Z" fill="url(#ljL)" stroke="#7a3e12" stroke-width="4" stroke-linejoin="round"/>' + granos +
            '<g fill="#e8b27a"><circle cx="30" cy="132" r="3"/><circle cx="40" cy="136" r="2.2"/><circle cx="122" cy="134" r="3"/><circle cx="132" cy="130" r="2"/><circle cx="112" cy="138" r="2.4"/></g>',
            lin("ljM", "#f0c08a", "#b5763a") + lin("ljL", "#e08a3c", "#9c4a12"));
    }
    function espuma() {
        return de160('<path d="M28 60 L88 42 L134 58 L74 78 Z" fill="#8ce99a" stroke="#2b8a3e" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M28 60 L74 78 L74 126 L28 108 Z" fill="#51cf66" stroke="#2b8a3e" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M74 78 L134 58 L134 106 L74 126 Z" fill="#40c057" stroke="#2b8a3e" stroke-width="4" stroke-linejoin="round"/>' +
            '<g fill="#2f9e44" opacity="0.6"><circle cx="70" cy="58" r="3"/><circle cx="92" cy="54" r="2.5"/><circle cx="104" cy="62" r="3.5"/><circle cx="80" cy="66" r="2"/>' +
            '<circle cx="40" cy="78" r="3"/><circle cx="56" cy="88" r="2.5"/><circle cx="44" cy="98" r="3.5"/><circle cx="62" cy="106" r="2.5"/>' +
            '<circle cx="88" cy="96" r="3"/><circle cx="106" cy="86" r="3.5"/><circle cx="120" cy="80" r="2.5"/><circle cx="98" cy="108" r="2.5"/><circle cx="122" cy="98" r="3"/></g>');
    }
    function hojaSeca() {
        return de160('<path d="M30 128 C24 84 46 40 104 26 C114 24 126 22 134 24 C132 40 130 58 124 74 L132 78 L118 86 C108 108 84 126 52 130 L44 120 L40 132 Z" fill="url(#hs)" stroke="#843108" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M36 128 C60 96 92 60 128 30" fill="none" stroke="#843108" stroke-width="4" stroke-linecap="round"/>' +
            '<g fill="none" stroke="#843108" stroke-width="2.5" stroke-linecap="round"><path d="M64 96 L52 76 M80 80 L72 58 M96 64 L92 44 M70 90 L92 98 M88 72 L112 76"/></g>',
            '<linearGradient id="hs" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffc078"/><stop offset="0.6" stop-color="#e8590c"/><stop offset="1" stop-color="#a0410b"/></linearGradient>');
    }
    function sacoYute() {
        return de160('<path d="M50 30 C46 44 30 60 30 92 C30 124 50 136 80 136 C110 136 130 124 130 92 C130 60 114 44 110 30 Z" fill="url(#yt)" stroke="#7a5527" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M46 34 C64 42 96 42 114 34" fill="none" stroke="#7a5527" stroke-width="7" stroke-linecap="round"/>' +
            '<path d="M60 24 L52 14 M100 24 L108 14 M80 26 L80 14" stroke="#a87b3e" stroke-width="4" stroke-linecap="round"/>',
            '<pattern id="yt" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#c99a5b"/><path d="M0 2 H8 M0 6 H8" stroke="#a87b3e" stroke-width="2"/><path d="M2 0 V8 M6 0 V8" stroke="#ddb47a" stroke-width="1.5"/></pattern>');
    }

    // ------------------------------------------------------------------ Mota y piezas propias

    /** Mota, la nubecita de algodón: copo con ojos grandes, mejillas rosadas y dos bracitos de fibra. */
    function mota() {
        var c = '<ellipse cx="80" cy="150" rx="46" ry="8" fill="#000" opacity="0.18"/>' +
            '<path d="M22 96 C 6 92 10 70 26 70 C 22 48 46 36 60 48 C 66 26 98 24 106 46 C 122 36 144 52 134 70 C 152 72 152 98 136 100 C 140 122 116 132 104 120 C 96 138 64 138 56 122 C 40 132 18 118 22 96 Z" fill="url(#mo)" stroke="#bac8ff" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M38 72 C 46 62 58 60 66 66" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none"/>' +
            '<path d="M22 100 C 10 108 6 116 10 122 M138 98 C 150 104 156 112 150 120" stroke="#dbe4ff" stroke-width="7" stroke-linecap="round" fill="none"/>' +
            '<ellipse cx="62" cy="88" rx="11" ry="14" fill="#2b2d42"/><ellipse cx="98" cy="88" rx="11" ry="14" fill="#2b2d42"/>' +
            '<circle cx="66" cy="82" r="4.5" fill="#fff"/><circle cx="102" cy="82" r="4.5" fill="#fff"/>' +
            '<ellipse cx="46" cy="104" rx="9" ry="6" fill="#ffa8c5" opacity="0.8"/><ellipse cx="114" cy="104" rx="9" ry="6" fill="#ffa8c5" opacity="0.8"/>' +
            '<path d="M70 106 Q 80 116 90 106" stroke="#2b2d42" stroke-width="4" fill="none" stroke-linecap="round"/>';
        return svg(160, 160, c, rad("mo", "#ffffff", "#e7ecff", 0.4, 0.3));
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
    function palanca() {
        return svg(120, 240, '<rect x="20" y="196" width="80" height="36" rx="10" fill="url(#pb)" stroke="#343a40" stroke-width="4"/>' +
            '<rect x="52" y="40" width="16" height="164" rx="8" fill="url(#pp)" stroke="#495057" stroke-width="3"/>' +
            '<circle cx="60" cy="38" r="30" fill="url(#pr)" stroke="#a51111" stroke-width="5"/><circle cx="50" cy="28" r="9" fill="#fff" opacity="0.7"/>',
            lin("pb", "#868e96", "#495057") + lin("pp", "#dee2e6", "#868e96", true) + rad("pr", "#ff8787", "#e03131"));
    }

    // ------------------------------------------------------------------ fusiones (blancas con detalle: se tiñen con el acento del grupo)

    function fusNube() { return svg(200, 140, '<path d="M30 110 C 4 108 6 74 34 74 C 30 40 70 26 92 46 C 104 18 152 22 156 56 C 186 54 196 96 170 108 C 168 124 140 128 128 118 C 112 134 80 134 70 120 C 56 130 34 126 30 110 Z" fill="#fff"/><path d="M50 78 C 58 64 74 60 86 66" stroke="#e9ecef" stroke-width="7" stroke-linecap="round" fill="none"/>'); }
    function fusBurbujas() { var c = ""; [[70, 80, 46], [130, 60, 34], [140, 120, 26], [50, 140, 22], [100, 140, 30]].forEach(function (b) { c += '<circle cx="' + b[0] + '" cy="' + b[1] + '" r="' + b[2] + '" fill="#fff" fill-opacity="0.35" stroke="#fff" stroke-width="5"/><path d="M' + (b[0] - b[2] * 0.5) + " " + (b[1] - b[2] * 0.3) + " q " + (b[2] * 0.2) + " " + (-b[2] * 0.4) + " " + (b[2] * 0.6) + " " + (-b[2] * 0.4) + '" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/>'; }); return svg(190, 180, c); }
    function fusCinta() { return svg(220, 120, '<path d="M10 70 C 50 10 80 110 120 50 C 150 10 180 90 210 40 L 210 66 C 180 116 150 36 120 76 C 80 136 50 36 10 96 Z" fill="#fff"/><path d="M20 76 C 50 36 80 116 116 64" stroke="#f1f3f5" stroke-width="5" fill="none"/>'); }
    function fusCristal() { return svg(160, 200, '<path d="M80 6 L140 70 L80 194 L20 70 Z" fill="#fff" fill-opacity="0.85" stroke="#fff" stroke-width="5" stroke-linejoin="round"/><path d="M20 70 L140 70 M80 6 L60 70 L80 194 L100 70 Z" stroke="#e9ecef" stroke-width="4" fill="none" stroke-linejoin="round"/>'); }
    function fusRoca() { return svg(200, 150, '<path d="M20 120 L36 60 L80 30 L136 36 L176 76 L184 124 Z" fill="#fff" stroke="#e9ecef" stroke-width="5" stroke-linejoin="round"/><path d="M60 70 L84 58 M110 60 L128 80 M70 100 L96 92 M136 104 L150 96" stroke="#dee2e6" stroke-width="6" stroke-linecap="round"/><path d="M36 60 C 56 50 70 56 80 30" stroke="#fff" stroke-width="10" fill="none" opacity="0.8"/>'); }
    function fusRemolino() { var c = '<path d="M100 100 m -70 0 a 70 70 0 1 1 70 70 a 52 52 0 1 1 -52 -52 a 34 34 0 1 1 34 34 a 18 18 0 1 1 -18 -18" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round"/>'; for (var i = 0; i < 14; i++) { var a = i * 0.9, r = 20 + i * 5.5; c += '<circle cx="' + (100 + Math.cos(a) * r).toFixed(1) + '" cy="' + (100 + Math.sin(a) * r).toFixed(1) + '" r="4" fill="#fff"/>'; } return svg(200, 200, c); }

    // ------------------------------------------------------------------ lista y rasterizado

    function lista() {
        return [
            ["punto", punto(), 1], ["chispa", chispa(), 1], ["estrellita", estrellita(), 1], ["aro", aro(), 1], ["burbuja", burbuja(), 1],
            ["resplandor", resplandor(), 1], ["sombra", sombra(), 1], ["brillo", brillo(), 1], ["confeti", confeti(), 1],
            ["grano", grano(), 1], ["pelusa", pelusa(), 1], ["nota", nota(), 1],
            ["obj-vidrio", vidrio(), 2], ["obj-telaSuave", telaSuave(), 2], ["obj-almohadillaSeda", almohadillaSeda(), 2],
            ["obj-cintaSatin", cintaSatin(), 2], ["obj-espuma", espuma(), 2], ["obj-hojaSeca", hojaSeca(), 2], ["obj-sacoYute", sacoYute(), 2], ["obj-lija", lija(), 2], ["obj-seda", seda(), 2],
            ["mota", mota(), 1.6], ["medalla", medalla(), 1.6], ["insignia", insignia(), 1.4], ["lupa", lupa(), 1.4], ["palanca", palanca(), 1.4],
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
