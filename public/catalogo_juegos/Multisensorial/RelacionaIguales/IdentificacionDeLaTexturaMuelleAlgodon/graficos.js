/**
 * GraficosPareja — dibujos propios de «Identificación de la Textura Muelle (algodón)» (window.GraficosPareja): SVG
 * rasterizado una vez antes de montar la escena. Los objetos vienen del inventario común
 * (../../SuaveOAspero/comun/inventario-texturas.js); aquí van los que no están en él (los fríos, la piedra blanca, la
 * madera, los de alambre y las masas, portados de los SVG del paquete viejo y ampliados), Copito el ayudante (clave
 * «mota»), la insignia-frasco, el diploma y las partículas.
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

    function bolaNieve() {
        return de160('<circle cx="80" cy="84" r="54" fill="url(#bn)" stroke="#a5c4dc" stroke-width="4"/>' +
            '<g fill="#e3ecf4"><circle cx="58" cy="94" r="5"/><circle cx="96" cy="106" r="6"/><circle cx="104" cy="72" r="4"/><circle cx="74" cy="118" r="4"/><circle cx="118" cy="96" r="3.5"/></g>' +
            '<g stroke="#a5d8ff" stroke-width="2.4" stroke-linecap="round"><path d="M68 66 l10 0 M73 61 l0 10 M69.5 62.5 l7 7 M76.5 62.5 l-7 7"/><path d="M106 110 l7 0 M109.5 106.5 l0 7"/></g>' +
            '<path d="M44 76 C 48 56 64 44 82 42" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/>' +
            '<g fill="#74c0fc" opacity="0.75"><path d="M82 146 q4 -9 8 0 q-4 6 -8 0 z"/><path d="M56 142 q3 -7 6 0 q-3 5 -6 0 z"/></g>',
            rad("bn", "#ffffff", "#c9d8e6", 0.38, 0.32));
    }
    function hielo() {
        return de160('<path d="M46 48 L104 36 L128 60 L118 118 L58 128 L34 104 Z" fill="url(#hi)" fill-opacity="0.92" stroke="#3bc9db" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M46 48 L72 72 L128 60 M72 72 L58 128" fill="none" stroke="#99e9f2" stroke-width="3"/>' +
            '<path d="M54 54 L92 46" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity="0.9"/>' +
            '<g fill="#74c0fc" opacity="0.8"><path d="M62 142 q4 -9 8 0 q-4 6 -8 0 z"/><path d="M96 140 q3 -7 6 0 q-3 5 -6 0 z"/></g>',
            '<linearGradient id="hi" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f8fdff"/><stop offset="0.5" stop-color="#c5f6fa"/><stop offset="1" stop-color="#66d9e8"/></linearGradient>');
    }
    function paletaHielo() {
        return de160('<rect x="72" y="104" width="16" height="40" rx="6" fill="#e9c891" stroke="#a87b3c" stroke-width="3"/>' +
            '<path d="M48 40 C 48 22 112 22 112 40 L 112 106 C 112 114 48 114 48 106 Z" fill="url(#ph)" stroke="#e64980" stroke-width="4"/>' +
            '<path d="M48 64 L112 64 M48 86 L112 86" stroke="#fff" stroke-width="3" opacity="0.6"/>' +
            '<path d="M60 36 L60 98" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity="0.7"/>' +
            '<g stroke="#fff" stroke-width="2" stroke-linecap="round" opacity="0.9"><path d="M94 44 l8 0 M98 40 l0 8"/></g>' +
            '<path d="M104 112 q3 9 0 12 q-3 -3 0 -12 z" fill="#ffa8c5"/>',
            lin("ph", "#ffc9de", "#f06595"));
    }
    function munecoNieve() {
        return de160('<circle cx="80" cy="108" r="34" fill="url(#mn)" stroke="#a5c4dc" stroke-width="4"/>' +
            '<circle cx="80" cy="56" r="25" fill="url(#mn)" stroke="#a5c4dc" stroke-width="4"/>' +
            '<circle cx="72" cy="52" r="3.4" fill="#343a40"/><circle cx="88" cy="52" r="3.4" fill="#343a40"/>' +
            '<path d="M80 58 L100 62 L80 64 Z" fill="#fd7e14"/>' +
            '<path d="M56 76 C 70 86 92 86 104 76 L 106 84 C 92 94 68 94 54 84 Z" fill="#e03131"/><path d="M96 84 L104 104 L94 102 Z" fill="#e03131"/>' +
            '<g fill="#343a40"><circle cx="80" cy="100" r="3"/><circle cx="80" cy="114" r="3"/></g>' +
            '<path d="M48 98 L28 86 M112 98 L132 86" stroke="#8d5a3b" stroke-width="4" stroke-linecap="round"/>' +
            '<path d="M62 42 C 64 34 72 30 78 30" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/>',
            rad("mn", "#ffffff", "#cfdeea", 0.36, 0.3));
    }
    function piedraBlanca() {
        return de160('<path d="M24 100 C22 72 44 50 76 48 C108 46 136 62 138 90 C140 116 116 130 82 130 C48 130 26 122 24 100 Z" fill="url(#pb)" stroke="#adb5bd" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M60 80 L72 86 L68 98 M100 76 L110 90 M48 108 L58 112" fill="none" stroke="#ced4da" stroke-width="3" stroke-linecap="round"/>' +
            '<ellipse cx="66" cy="66" rx="18" ry="6" fill="#fff" opacity="0.9" transform="rotate(-12 66 66)"/>',
            rad("pb", "#ffffff", "#c8ced4", 0.38, 0.3));
    }
    function madera() {
        return de160('<path d="M30 58 L90 38 L134 56 L74 78 Z" fill="#e8b67a" stroke="#7a4f32" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M30 58 L74 78 L74 128 L30 108 Z" fill="#c98b4e" stroke="#7a4f32" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M74 78 L134 56 L134 106 L74 128 Z" fill="#b5763c" stroke="#7a4f32" stroke-width="4" stroke-linejoin="round"/>' +
            '<g fill="none" stroke="#7a4f32" stroke-width="2" opacity="0.7"><ellipse cx="82" cy="58" rx="16" ry="6"/><ellipse cx="82" cy="58" rx="8" ry="3"/><path d="M84 92 C100 86 116 82 130 76 M84 108 C100 102 116 98 130 92"/><path d="M36 74 C48 80 60 86 70 92 M36 92 C48 98 60 104 70 110"/></g>');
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
    function resorte() {
        var c = "";
        for (var i = 0; i < 7; i++) { var y = 40 + i * 13; c += '<ellipse cx="80" cy="' + y + '" rx="38" ry="9" fill="none" stroke="#868e96" stroke-width="7"/><path d="M44 ' + (y - 2) + ' C 60 ' + (y - 10) + ' 100 ' + (y - 10) + ' 116 ' + (y - 2) + '" stroke="#f1f3f5" stroke-width="3" fill="none" opacity="0.85"/>'; }
        return de160('<rect x="40" y="122" width="80" height="12" rx="5" fill="#495057"/><rect x="40" y="26" width="80" height="10" rx="5" fill="#495057"/>' + c);
    }
    /** Bola de masa blanca: blanca como el algodón, pero lisa, densa y con huellas de dedos. */
    function masaBlanca() {
        return de160('<path d="M28 106 C 24 74 50 50 82 50 C 116 50 138 74 134 104 C 132 124 108 132 80 132 C 50 132 30 124 28 106 Z" fill="url(#mb)" stroke="#d6cfc2" stroke-width="4"/>' +
            '<ellipse cx="66" cy="84" rx="10" ry="6" fill="#ece6da" transform="rotate(-20 66 84)"/><ellipse cx="94" cy="96" rx="11" ry="6" fill="#ece6da" transform="rotate(15 94 96)"/>' +
            '<path d="M48 70 C 56 60 68 56 80 56" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" opacity="0.9"/>' +
            '<g fill="#e9e2d3"><circle cx="110" cy="112" r="2"/><circle cx="54" cy="114" r="1.6"/></g>',
            rad("mb", "#fffdf8", "#e9e1cf", 0.4, 0.3));
    }
    /** Plastilina: la barra rosada de siempre (con sus divisiones y una punta ya amasada) y una bolita hecha con ella. */
    function plastilina() {
        return de160(
            // barra de plastilina en perspectiva: cara de arriba, frente y punta
            '<path d="M20 70 L108 44 L132 56 L44 84 Z" fill="#ffa8c5" stroke="#a61e4d" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M20 70 L44 84 L44 108 L20 94 Z" fill="#d6336c" stroke="#a61e4d" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M44 84 L132 56 L132 80 L44 108 Z" fill="url(#pt)" stroke="#a61e4d" stroke-width="4" stroke-linejoin="round"/>' +
            // divisiones de la barra
            '<g stroke="#a61e4d" stroke-width="3" stroke-linecap="round" opacity="0.75"><path d="M66 77 L66 101 M88 70 L88 94 M110 63 L110 87"/><path d="M42 64 L66 77 M64 57 L88 70 M86 51 L110 63"/></g>' +
            // huella de dedo hundida en la barra
            '<g fill="none" stroke="#c2255c" stroke-width="2" opacity="0.8"><ellipse cx="98" cy="58" rx="9" ry="4.5" transform="rotate(-16 98 58)"/><ellipse cx="98" cy="58" rx="5" ry="2.4" transform="rotate(-16 98 58)"/></g>' +
            '<path d="M30 70 L96 51" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.6"/>' +
            // bolita amasada con la misma plastilina
            '<ellipse cx="88" cy="140" rx="34" ry="6" fill="#000" opacity="0.12"/>' +
            '<path d="M58 124 C 56 106 72 96 88 96 C 106 96 120 108 118 124 C 117 136 104 142 88 142 C 72 142 59 136 58 124 Z" fill="url(#pt2)" stroke="#a61e4d" stroke-width="4"/>' +
            '<g fill="none" stroke="#c2255c" stroke-width="2" opacity="0.75"><ellipse cx="96" cy="122" rx="8" ry="5"/><ellipse cx="96" cy="122" rx="4" ry="2.4"/></g>' +
            '<path d="M68 112 C 72 104 80 101 88 101" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.75"/>',
            lin("pt", "#f783ac", "#d6336c") + rad("pt2", "#ffc9de", "#e64980", 0.4, 0.3));
    }
    function arcilla() {
        return de160('<path d="M30 108 C 26 78 52 56 82 56 C 114 56 136 78 132 106 C 130 126 108 134 80 134 C 50 134 32 126 30 108 Z" fill="url(#ar)" stroke="#8c4a1c" stroke-width="4"/>' +
            '<path d="M52 92 C 64 84 74 92 86 86 M70 112 C 84 106 98 112 110 104" stroke="#a0522d" stroke-width="3" fill="none" opacity="0.6"/>' +
            '<ellipse cx="98" cy="84" rx="9" ry="5" fill="#b0643a"/>' +
            '<path d="M50 74 C 58 64 70 62 80 62" stroke="#f4c9a6" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.8"/>',
            rad("ar", "#e8a87c", "#a0522d", 0.4, 0.3));
    }

    // ------------------------------------------------------------------ Copito, insignia y diploma

    /** Copito: nubecita de algodón con gafas de laboratorio y bata (≈160 px). */
    function mota() {
        var c = '<ellipse cx="80" cy="152" rx="40" ry="6" fill="#000" opacity="0.16"/>' +
            '<path d="M58 132 L 58 146 M102 132 L 102 146" stroke="#868e96" stroke-width="7" stroke-linecap="round"/>' +
            '<ellipse cx="56" cy="148" rx="11" ry="5" fill="#495057"/><ellipse cx="104" cy="148" rx="11" ry="5" fill="#495057"/>' +
            '<path d="M48 96 L 112 96 L 118 136 L 42 136 Z" fill="#f8f9fa" stroke="#adb5bd" stroke-width="3" stroke-linejoin="round"/>' +
            '<path d="M80 98 L 80 134" stroke="#ced4da" stroke-width="2"/><circle cx="72" cy="112" r="2.4" fill="#0ca678"/><circle cx="72" cy="124" r="2.4" fill="#0ca678"/>' +
            '<rect x="90" y="104" width="12" height="10" rx="2" fill="#c3fae8" stroke="#0ca678" stroke-width="2"/>' +
            '<path d="M34 78 C 18 72 20 48 40 48 C 38 24 66 14 80 28 C 94 12 124 22 120 46 C 142 46 144 74 126 80 C 128 100 104 106 92 98 C 84 108 64 108 58 98 C 42 104 28 94 34 78 Z" fill="url(#cp)" stroke="#dee2e6" stroke-width="3"/>' +
            '<g fill="#fff" opacity="0.9"><circle cx="46" cy="50" r="6"/><circle cx="84" cy="30" r="5"/></g>' +
            '<path d="M44 58 C 56 52 104 52 116 58" stroke="#495057" stroke-width="4" fill="none"/>' +
            '<circle cx="64" cy="66" r="13" fill="#e3fafc" stroke="#0b7285" stroke-width="4"/><circle cx="96" cy="66" r="13" fill="#e3fafc" stroke="#0b7285" stroke-width="4"/>' +
            '<path d="M77 66 L 83 66" stroke="#0b7285" stroke-width="4"/>' +
            '<ellipse cx="64" cy="68" rx="5" ry="6" fill="#212529"/><ellipse cx="96" cy="68" rx="5" ry="6" fill="#212529"/>' +
            '<circle cx="66" cy="65" r="2" fill="#fff"/><circle cx="98" cy="65" r="2" fill="#fff"/>' +
            '<path d="M56 60 L 62 57 M88 60 L 94 57" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>' +
            '<path d="M72 86 C 76 91 84 91 88 86" stroke="#495057" stroke-width="3" fill="none" stroke-linecap="round"/>' +
            '<ellipse cx="52" cy="84" rx="6" ry="3.5" fill="#ffa8c5" opacity="0.75"/><ellipse cx="108" cy="84" rx="6" ry="3.5" fill="#ffa8c5" opacity="0.75"/>';
        return svg(160, 160, c, rad("cp", "#ffffff", "#e9ecef", 0.4, 0.3));
    }
    /** Insignia: frasquito de muestras con un copo de algodón dentro y tapa dorada. */
    function insignia() {
        return svg(120, 120, '<circle cx="60" cy="60" r="56" fill="url(#ig)" stroke="#e67700" stroke-width="5"/>' +
            '<rect x="38" y="36" width="44" height="58" rx="10" fill="#e3fafc" fill-opacity="0.7" stroke="#0b7285" stroke-width="3"/>' +
            '<rect x="40" y="26" width="40" height="12" rx="4" fill="#fcc419" stroke="#e67700" stroke-width="3"/>' +
            '<path d="M44 78 C 40 70 48 62 54 66 C 56 58 66 58 68 66 C 76 62 82 72 76 78 C 78 86 68 90 62 86 C 56 90 46 86 44 78 Z" fill="#fff" stroke="#ced4da" stroke-width="2"/>' +
            '<path d="M44 44 L 44 84" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.8"/>', rad("ig", "#e6fcf5", "#63e6be"));
    }
    /** Diploma enrollado con cinta y sello (clave «medalla»: la usa la cinemática final). */
    function medalla() {
        return svg(240, 200, '<rect x="24" y="30" width="192" height="130" rx="10" fill="#fff9db" stroke="#e67700" stroke-width="6"/>' +
            '<rect x="38" y="44" width="164" height="102" rx="6" fill="none" stroke="#fcc419" stroke-width="3" stroke-dasharray="8 5"/>' +
            '<ellipse cx="24" cy="95" rx="14" ry="68" fill="#ffe8a3" stroke="#e67700" stroke-width="5"/><ellipse cx="216" cy="95" rx="14" ry="68" fill="#ffe8a3" stroke="#e67700" stroke-width="5"/>' +
            '<path d="M70 72 H170 M70 92 H170 M90 112 H150" stroke="#adb5bd" stroke-width="6" stroke-linecap="round"/>' +
            '<path d="M150 140 L 140 190 L 156 178 L 168 192 L 172 142 Z" fill="#0ca678" stroke="#087f5b" stroke-width="3"/>' +
            '<circle cx="160" cy="138" r="22" fill="url(#ds)" stroke="#c92a2a" stroke-width="4"/>' +
            '<path d="M150 138 C 146 130 154 124 158 130 C 160 124 170 126 168 134 C 174 136 172 146 164 144 C 162 150 152 150 150 144 Z" fill="#fff"/>',
            rad("ds", "#ff8787", "#e03131"));
    }

    // ------------------------------------------------------------------ lista y rasterizado

    function lista() {
        return [
            ["punto", punto(), 1], ["chispa", chispa(), 1], ["estrellita", estrellita(), 1], ["aro", aro(), 1], ["burbuja", burbuja(), 1],
            ["resplandor", resplandor(), 1], ["sombra", sombra(), 1], ["brillo", brillo(), 1], ["confeti", confeti(), 1],
            ["grano", grano(), 1], ["pelusa", pelusa(), 1], ["hilacha", hilacha(), 1], ["copo", copo(), 1], ["gota", gota(), 1.4], ["nube", nube(), 1.6],
            ["obj-bolaNieve", bolaNieve(), 2], ["obj-hielo", hielo(), 2], ["obj-paletaHielo", paletaHielo(), 2], ["obj-munecoNieve", munecoNieve(), 2],
            ["obj-piedraBlanca", piedraBlanca(), 2], ["obj-madera", madera(), 2], ["obj-mallaMetalica", mallaMetalica(), 2],
            ["obj-esponjaAlambre", esponjaAlambre(), 2], ["obj-colador", colador(), 2], ["obj-resorte", resorte(), 2],
            ["obj-masaBlanca", masaBlanca(), 2], ["obj-plastilina", plastilina(), 2], ["obj-arcilla", arcilla(), 2],
            ["mota", mota(), 1.6], ["medalla", medalla(), 1.6], ["insignia", insignia(), 1.4]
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
