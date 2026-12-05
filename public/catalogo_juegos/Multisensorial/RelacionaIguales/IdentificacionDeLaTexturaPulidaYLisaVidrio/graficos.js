/**
 * GraficosPareja — dibujos propios de «Identificación de la Textura Pulida y Lisa (vidrio)» (window.GraficosPareja,
 * § 17): SVG rasterizado una vez antes de montar la escena. Los objetos vienen del inventario común
 * (../../SuaveOAspero/comun/inventario-texturas.js); aquí van los que no están en él, copiados de los hermanos: el panel
 * de vidrio, la piedra lisa, la piedra pulida, el bloque de vidrio y la gelatina (Pareja Pulida del Vidrio), la bola de
 * nieve, el cubito y la paleta de hielo y el muñeco de nieve (Muelle), la hoja seca (Pareja Suave del Algodón) y el
 * papel periódico (Seda). Nuevos: Prismita la ayudante (clave «mota»), la insignia-prisma y las partículas.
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

    // ------------------------------------------------------------------ objetos copiados de los hermanos (§ 17.4)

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
    /** Piedra pulida: canto negro brillante con vetas blancas y un reflejo duro. */
    function piedraPulida() {
        return de160('<ellipse cx="80" cy="132" rx="56" ry="9" fill="#000" opacity="0.18"/>' +
            '<path d="M22 94 C 18 64 46 42 80 42 C 118 42 144 62 140 94 C 138 120 112 130 80 130 C 46 130 24 120 22 94 Z" fill="url(#pp)" stroke="#212529" stroke-width="4"/>' +
            '<path d="M36 100 C 58 86 80 104 104 88 C 116 80 126 84 134 78" stroke="#f1f3f5" stroke-width="3.5" fill="none" opacity="0.85"/>' +
            '<path d="M52 118 C 70 110 90 118 112 108" stroke="#dee2e6" stroke-width="2.5" fill="none" opacity="0.6"/>' +
            '<path d="M44 62 C 60 50 84 48 104 54" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round" opacity="0.85"/>' +
            '<ellipse cx="118" cy="66" rx="7" ry="4" fill="#fff" opacity="0.9"/>',
            rad("pp", "#6c757d", "#212529", 0.38, 0.3));
    }
    function bloqueVidrio() {
        return de160('<ellipse cx="80" cy="136" rx="58" ry="8" fill="#0b7285" opacity="0.18"/>' +
            '<path d="M26 54 Q 26 48 32 46 L 92 32 Q 98 31 103 34 L 134 50 Q 138 53 132 56 L 72 70 Q 66 71 61 68 Z" fill="#e3fafc" fill-opacity="0.55" stroke="#22b8cf" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M26 54 L 61 68 Q 66 71 66 76 L 66 124 Q 66 130 60 128 L 30 114 Q 26 112 26 107 Z" fill="#99e9f2" fill-opacity="0.38" stroke="#15aabf" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M66 76 Q 66 71 72 70 L 132 56 Q 138 55 138 61 L 138 106 Q 138 111 133 113 L 72 128 Q 66 130 66 124 Z" fill="#c5f6fa" fill-opacity="0.32" stroke="#15aabf" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M64 74 L 64 126" stroke="#0c8599" stroke-width="3" opacity="0.55"/>' +
            '<path d="M42 52 L 88 41" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity="0.9"/>' +
            '<path d="M98 44 L 118 53" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.75"/>' +
            '<path d="M80 80 L 96 76 L 82 122 L 72 124 Z" fill="#fff" opacity="0.45"/>' +
            '<path d="M106 72 L 114 70 L 102 116 L 96 117 Z" fill="#fff" opacity="0.3"/>' +
            '<path d="M34 64 L 34 104" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.6"/>' +
            '<g opacity="0.9"><circle cx="134" cy="62" r="3" fill="#ff8787"/><circle cx="136" cy="70" r="3" fill="#ffd43b"/><circle cx="137" cy="78" r="3" fill="#69db7c"/><circle cx="137" cy="86" r="3" fill="#4dabf7"/>' +
            '<circle cx="30" cy="100" r="2.6" fill="#b197fc"/><circle cx="29" cy="92" r="2.6" fill="#4dabf7"/><circle cx="28" cy="84" r="2.6" fill="#69db7c"/></g>' +
            '<path d="M120 40 l 3 -8 l 3 8 l 8 3 l -8 3 l -3 8 l -3 -8 l -8 -3 Z" fill="#fff"/>');
    }
    /** Gelatina: cubo transparente verde limón que tiembla sobre un platito (gemelo del cristal: brilla, pero se hunde). */
    function gelatina() {
        return de160('<ellipse cx="80" cy="134" rx="58" ry="8" fill="#000" opacity="0.14"/>' +
            '<ellipse cx="80" cy="122" rx="60" ry="12" fill="#f8f9fa" stroke="#adb5bd" stroke-width="3"/>' +
            '<path d="M36 64 C 36 50 48 44 80 44 C 112 44 124 50 124 64 L 128 112 C 128 122 108 126 80 126 C 52 126 32 122 32 112 Z" fill="#a9e34b" fill-opacity="0.55" stroke="#5c940d" stroke-width="4"/>' +
            '<ellipse cx="80" cy="58" rx="40" ry="11" fill="#d8f5a2" fill-opacity="0.7" stroke="#74b816" stroke-width="3"/>' +
            '<path d="M32 96 C 44 102 56 92 68 100 C 80 108 94 94 108 102 C 116 106 124 100 128 98" stroke="#74b816" stroke-width="3" fill="none" opacity="0.7"/>' +
            '<path d="M46 70 C 46 84 44 98 48 110" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" opacity="0.75"/>' +
            '<ellipse cx="62" cy="54" rx="12" ry="3.5" fill="#fff" opacity="0.85"/>' +
            '<circle cx="98" cy="82" r="4" fill="#fff" opacity="0.6"/><circle cx="88" cy="100" r="3" fill="#fff" opacity="0.5"/><circle cx="108" cy="92" r="2.5" fill="#fff" opacity="0.5"/>');
    }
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

    // ------------------------------------------------------------------ Prismita, insignia y piezas del taller

    /** Prismita: una gema de cristal facetada, celeste, con gafas de laboratorio, mejillas y un arcoíris en una cara. */
    function mota() {
        return svg(160, 160, '<ellipse cx="80" cy="150" rx="44" ry="7" fill="#000" opacity="0.16"/>' +
            '<path d="M80 14 L126 46 L112 136 L48 136 L34 46 Z" fill="url(#pmA)" stroke="#1c7ed6" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M34 46 L80 62 L126 46 M80 62 L80 136 M80 14 L80 62" stroke="#74c0fc" stroke-width="2.5" fill="none" opacity="0.8"/>' +
            '<path d="M86 66 L108 58 L100 128 L86 132 Z" fill="#fff" opacity="0.35"/>' +
            '<g opacity="0.85"><path d="M40 52 L52 56 L48 130 L44 130 Z" fill="#ff8787"/><path d="M52 56 L60 59 L56 132 L48 130 Z" fill="#ffd43b"/><path d="M60 59 L68 61 L64 134 L56 132 Z" fill="#69db7c"/></g>' +
            '<path d="M46 84 C 60 78 100 78 114 84" stroke="#495057" stroke-width="4" fill="none"/>' +
            '<circle cx="64" cy="88" r="12" fill="#e7f5ff" stroke="#0b7285" stroke-width="4"/><circle cx="96" cy="88" r="12" fill="#e7f5ff" stroke="#0b7285" stroke-width="4"/>' +
            '<path d="M76 88 L84 88" stroke="#0b7285" stroke-width="4"/>' +
            '<ellipse cx="65" cy="90" rx="4.5" ry="5.5" fill="#212529"/><ellipse cx="97" cy="90" rx="4.5" ry="5.5" fill="#212529"/>' +
            '<circle cx="67" cy="87" r="1.8" fill="#fff"/><circle cx="99" cy="87" r="1.8" fill="#fff"/>' +
            '<path d="M70 110 C 75 116 85 116 90 110" stroke="#1864ab" stroke-width="3.5" fill="none" stroke-linecap="round"/>' +
            '<ellipse cx="54" cy="106" rx="6" ry="3.5" fill="#ff8787" opacity="0.6"/><ellipse cx="106" cy="106" rx="6" ry="3.5" fill="#ff8787" opacity="0.6"/>' +
            '<path d="M60 28 L72 22" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.9"/>' +
            '<path d="M128 22 l3 -8 l3 8 l8 3 l-8 3 l-3 8 l-3 -8 l-8 -3 Z" fill="#fff"/>',
            '<linearGradient id="pmA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e7f5ff"/><stop offset="0.45" stop-color="#a5d8ff"/><stop offset="0.6" stop-color="#ffffff"/><stop offset="1" stop-color="#4dabf7"/></linearGradient>');
    }
    /** Insignia: un prisma triangular de cristal que abre un arcoíris. */
    function insignia() {
        return svg(120, 120, '<circle cx="60" cy="60" r="56" fill="url(#ig)" stroke="#1c7ed6" stroke-width="5"/>' +
            '<path d="M14 64 L50 60" stroke="#fff" stroke-width="5" stroke-linecap="round"/>' +
            '<g stroke-width="5" stroke-linecap="round"><path d="M66 58 L106 40" stroke="#ff6b6b"/><path d="M67 61 L108 52" stroke="#ffd43b"/><path d="M67 64 L108 64" stroke="#69db7c"/><path d="M67 67 L108 76" stroke="#4dabf7"/><path d="M66 70 L106 88" stroke="#b197fc"/></g>' +
            '<path d="M60 26 L86 86 L34 86 Z" fill="#e3fafc" fill-opacity="0.9" stroke="#1098ad" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M60 34 L48 78" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.9"/>' +
            '<path d="M86 22 l2 -6 l2 6 l6 2 l-6 2 l-2 6 l-2 -6 l-6 -2 Z" fill="#fff"/>', rad("ig", "#ffffff", "#a5d8ff"));
    }
    /** Astilla: trocito irregular (lo crujiente que se quiebra). */
    function astilla() { return svg(22, 14, '<path d="M1 7 L8 1 L21 4 L14 13 L4 12 Z" fill="#fff"/>'); }
    /** Rombo de luz (destellos del prisma). */
    function rombo() { return svg(24, 40, '<path d="M12 0 L24 20 L12 40 L0 20 Z" fill="#fff"/>'); }

    // ------------------------------------------------------------------ lista y rasterizado

    function lista() {
        return [
            ["punto", punto(), 1], ["chispa", chispa(), 1], ["estrellita", estrellita(), 1], ["aro", aro(), 1], ["burbuja", burbuja(), 1],
            ["resplandor", resplandor(), 1], ["sombra", sombra(), 1], ["brillo", brillo(), 1], ["confeti", confeti(), 1],
            ["grano", grano(), 1], ["pelusa", pelusa(), 1], ["gota", gota(), 1.4], ["copo", copo(), 1], ["astilla", astilla(), 1], ["rombo", rombo(), 1],
            ["obj-panelVidrio", cristal(), 2], ["obj-piedraLisa", piedraLisa(), 2], ["obj-piedraPulida", piedraPulida(), 2], ["obj-bloqueVidrio", bloqueVidrio(), 2],
            ["obj-gelatina", gelatina(), 2], ["obj-bolaNieve", bolaNieve(), 2], ["obj-hielo", hielo(), 2], ["obj-paletaHielo", paletaHielo(), 2],
            ["obj-munecoNieve", munecoNieve(), 2], ["obj-hojaSeca", hojaSeca(), 2], ["obj-papelPeriodico", papelPeriodico(), 2],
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
