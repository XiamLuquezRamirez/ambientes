/**
 * GraficosPareja — dibujos propios de «¡Buscando la Pareja Pulida del Vidrio!» (window.GraficosPareja): SVG rasterizado
 * una vez antes de montar la escena. Los objetos vienen del inventario común (../../SuaveOAspero/comun/inventario-texturas.js);
 * aquí van los que no están en él o que este juego dibuja distinto (bloque de vidrio, piedra lisa, piedra pulida, lámina
 * de cristal, cubo de plástico liso, gelatina, tela suave, bloque de espuma, hoja de lija, roca y azulejo), Pulín el
 * pingüino patinador (clave «mota», como en el motor del Algodón), las piezas del laboratorio (prisma, llave de luz,
 * emisor, gota), la insignia de cristal, la medalla y las partículas.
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

    /** Piedra lisa: canto rodado gris azulado, ovalado y pulido, con un reflejo grande de brillo. */
    function piedraLisa() {
        return de160('<ellipse cx="80" cy="132" rx="56" ry="9" fill="#000" opacity="0.15"/>' +
            '<path d="M24 92 C 20 62 50 44 82 44 C 116 44 142 62 138 92 C 136 118 110 128 80 128 C 48 128 26 118 24 92 Z" fill="url(#pl)" stroke="#495057" stroke-width="4"/>' +
            '<path d="M44 66 C 58 54 80 52 98 56" stroke="#fff" stroke-width="9" fill="none" stroke-linecap="round" opacity="0.8"/>' +
            '<ellipse cx="112" cy="70" rx="6" ry="4" fill="#fff" opacity="0.7"/>' +
            '<path d="M40 104 C 60 116 100 118 124 104" stroke="#868e96" stroke-width="3" fill="none" opacity="0.5"/>',
            rad("pl", "#dee2e6", "#868e96", 0.4, 0.3));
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
    /** Azulejo: baldosa cuadrada azul brillante, del tamaño del ladrillo. */
    function azulejo() {
        return de160('<path d="M30 58 L104 46 L134 64 L60 78 Z" fill="#a5d8ff" stroke="#1864ab" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M30 58 L60 78 L60 120 L30 100 Z" fill="#1c7ed6" stroke="#1864ab" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M60 78 L134 64 L134 104 L60 120 Z" fill="url(#az)" stroke="#1864ab" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M72 84 L122 74 M70 96 L96 91" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.8"/>' +
            '<path d="M97 71 L97 112" stroke="#d0ebff" stroke-width="2" opacity="0.7"/><path d="M60 99 L134 84" stroke="#d0ebff" stroke-width="2" opacity="0.7"/>',
            lin("az", "#4dabf7", "#a5d8ff", true));
    }


    // ------------------------------------------------------------------ objetos propios del Vidrio (§ 13.9)

    /** Bloque de vidrio transparente (§ 13.4): prisma macizo de aristas redondeadas, caras al 35 %, bordes azul verdoso,
     *  reflejos fijos arriba, un brillo diagonal y chispas de arcoíris en dos aristas. Deja ver el fondo. */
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
    /** Cubo de plástico liso: cubo de juguete azul con esquinas redondas y brillo de plástico. */
    function plasticoLiso() {
        return de160('<ellipse cx="80" cy="134" rx="54" ry="8" fill="#000" opacity="0.15"/>' +
            '<path d="M30 56 Q 30 50 36 48 L 86 36 Q 92 35 97 38 L 128 52 Q 133 55 127 58 L 76 70 Q 70 72 65 69 Z" fill="#74c0fc" stroke="#1864ab" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M30 56 L 65 69 Q 70 72 70 78 L 70 122 Q 70 128 64 126 L 34 114 Q 30 112 30 106 Z" fill="#1c7ed6" stroke="#1864ab" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M70 78 Q 70 72 76 70 L 127 58 Q 133 57 133 63 L 133 104 Q 133 110 128 111 L 76 124 Q 70 126 70 120 Z" fill="url(#pq)" stroke="#1864ab" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M46 52 L 84 43" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity="0.9"/>' +
            '<path d="M80 82 L 122 72" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.7"/>' +
            '<path d="M38 66 L 38 100" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.5"/>' +
            '<circle cx="102" cy="96" r="9" fill="none" stroke="#d0ebff" stroke-width="3" opacity="0.8"/>',
            lin("pq", "#339af0", "#74c0fc", true));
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

    // ------------------------------------------------------------------ Pulín y piezas del laboratorio

    /** Pulín, el pingüino patinador: azul hielo, bufanda dorada, gafas de laboratorio en la frente y patines. */
    function mota() {
        var c = '<ellipse cx="80" cy="150" rx="44" ry="7" fill="#000" opacity="0.16"/>' +
            '<path d="M50 144 L 66 144 M94 144 L 110 144" stroke="#adb5bd" stroke-width="4" stroke-linecap="round"/>' +
            '<ellipse cx="62" cy="138" rx="14" ry="6" fill="#ffa94d" stroke="#d9480f" stroke-width="2.5"/><ellipse cx="98" cy="138" rx="14" ry="6" fill="#ffa94d" stroke="#d9480f" stroke-width="2.5"/>' +
            '<path d="M80 30 C 118 30 128 70 124 104 C 122 128 104 138 80 138 C 56 138 38 128 36 104 C 32 70 42 30 80 30 Z" fill="url(#pg)" stroke="#1971c2" stroke-width="4"/>' +
            '<path d="M80 62 C 104 62 110 86 108 108 C 106 124 96 130 80 130 C 64 130 54 124 52 108 C 50 86 56 62 80 62 Z" fill="#f8f9fa"/>' +
            '<path d="M38 82 C 24 92 22 110 30 118" stroke="#1971c2" stroke-width="12" fill="none" stroke-linecap="round"/>' +
            '<path d="M122 82 C 136 92 138 110 130 118" stroke="#1971c2" stroke-width="12" fill="none" stroke-linecap="round"/>' +
            '<path d="M44 78 C 60 88 100 88 116 78 L 118 90 C 100 100 60 100 42 90 Z" fill="#fcc419" stroke="#e67700" stroke-width="3"/>' +
            '<path d="M100 92 L 108 118 L 96 116 Z" fill="#fcc419" stroke="#e67700" stroke-width="3" stroke-linejoin="round"/>' +
            '<ellipse cx="66" cy="58" rx="7" ry="8" fill="#212529"/><ellipse cx="94" cy="58" rx="7" ry="8" fill="#212529"/>' +
            '<circle cx="68" cy="55" r="2.5" fill="#fff"/><circle cx="96" cy="55" r="2.5" fill="#fff"/>' +
            '<path d="M74 68 L 86 68 L 80 76 Z" fill="#ffa94d" stroke="#d9480f" stroke-width="2.5" stroke-linejoin="round"/>' +
            '<ellipse cx="58" cy="70" rx="6" ry="3.5" fill="#ffa8c5" opacity="0.7"/><ellipse cx="102" cy="70" rx="6" ry="3.5" fill="#ffa8c5" opacity="0.7"/>' +
            '<path d="M46 40 C 60 34 100 34 114 40" stroke="#495057" stroke-width="5" fill="none"/>' +
            '<circle cx="66" cy="38" r="11" fill="#c5f6fa" stroke="#495057" stroke-width="4"/><circle cx="94" cy="38" r="11" fill="#c5f6fa" stroke="#495057" stroke-width="4"/>' +
            '<path d="M60 34 L 66 31 M88 34 L 94 31" stroke="#fff" stroke-width="3" stroke-linecap="round"/>' +
            '<path d="M58 34 C 68 28 88 28 100 34" stroke="#fff" stroke-width="3" fill="none" opacity="0.4"/>';
        return svg(160, 160, c, rad("pg", "#a5d8ff", "#4dabf7", 0.4, 0.25));
    }
    /** Prisma del riel: tetraedro transparente con asa redonda (100 px en pantalla). */
    function prisma() {
        return svg(120, 130, '<ellipse cx="60" cy="122" rx="40" ry="6" fill="#000" opacity="0.2"/>' +
            '<rect x="50" y="4" width="20" height="22" rx="10" fill="#ffd43b" stroke="#e67700" stroke-width="3"/>' +
            '<path d="M60 22 L 108 112 L 12 112 Z" fill="#e3fafc" fill-opacity="0.5" stroke="#15aabf" stroke-width="5" stroke-linejoin="round"/>' +
            '<path d="M60 22 L 70 112" stroke="#22b8cf" stroke-width="3" opacity="0.7"/>' +
            '<path d="M54 40 L 30 98" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.85"/>' +
            '<path d="M76 112 L 108 112" stroke="#ff8787" stroke-width="3"/><path d="M80 106 L 104 106" stroke="#ffd43b" stroke-width="3"/><path d="M84 100 L 100 100" stroke="#4dabf7" stroke-width="3"/>');
    }
    /** Llave de luz: gema-llave de cristal (90 px) con aro dorado; se tiñe al brillar. */
    function llave() {
        return svg(100, 150, '<circle cx="50" cy="42" r="34" fill="#fff3bf" fill-opacity="0.55" stroke="#fcc419" stroke-width="7"/>' +
            '<path d="M50 18 L 68 42 L 50 66 L 32 42 Z" fill="#c5f6fa" stroke="#15aabf" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M50 18 L 50 66 M32 42 L 68 42" stroke="#fff" stroke-width="2.5" opacity="0.8"/>' +
            '<rect x="43" y="74" width="14" height="62" rx="6" fill="#fcc419" stroke="#e67700" stroke-width="3"/>' +
            '<rect x="56" y="104" width="18" height="10" rx="3" fill="#fcc419" stroke="#e67700" stroke-width="3"/>' +
            '<rect x="56" y="122" width="12" height="10" rx="3" fill="#fcc419" stroke="#e67700" stroke-width="3"/>' +
            '<path d="M46 80 L 46 128" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity="0.7"/>');
    }
    /** Gran emisor de luz: cristal facetado sobre su columna (140 px). */
    function emisor() {
        return svg(160, 200, '<path d="M80 6 L 134 60 L 112 150 L 48 150 L 26 60 Z" fill="#e5dbff" fill-opacity="0.6" stroke="#7048e8" stroke-width="5" stroke-linejoin="round"/>' +
            '<path d="M80 6 L 64 60 L 80 150 L 96 60 Z M26 60 L 134 60 M64 60 L 48 150 M96 60 L 112 150" stroke="#b197fc" stroke-width="3" fill="none" stroke-linejoin="round"/>' +
            '<path d="M70 26 L 44 62" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity="0.85"/>' +
            '<path d="M40 150 L 120 150 L 112 196 L 48 196 Z" fill="#adb5bd" stroke="#495057" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M52 166 L 108 166" stroke="#fff" stroke-width="3" opacity="0.5"/>');
    }
    /** Gota de agua (blanca: se tiñe). */
    function gota() {
        return svg(40, 54, '<path d="M20 2 C 30 18 38 28 38 36 C 38 46 30 52 20 52 C 10 52 2 46 2 36 C 2 28 10 18 20 2 Z" fill="#fff" fill-opacity="0.85" stroke="#fff" stroke-width="2"/>' +
            '<path d="M11 34 C 11 28 14 24 17 20" stroke="#e7f5ff" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.9"/>');
    }

    function medalla() {
        var c = '<path d="M70 10 L96 90 L120 80 L104 10 Z" fill="#4dabf7" stroke="#1864ab" stroke-width="4"/>' +
            '<path d="M130 10 L104 90 L80 80 L96 10 Z" fill="#f783ac" stroke="#a61e4d" stroke-width="4"/>' +
            '<circle cx="100" cy="140" r="58" fill="url(#md)" stroke="#e67700" stroke-width="7"/>' +
            '<circle cx="100" cy="140" r="44" fill="none" stroke="#fff3bf" stroke-width="4" stroke-dasharray="7 6"/>' +
            '<path d="M76 140 C 66 126 80 112 90 122 C 92 110 110 108 112 122 C 124 114 136 132 122 140 C 132 152 116 164 106 154 C 100 166 82 166 80 154 C 68 160 62 146 76 140 Z" fill="#fff" stroke="#e67700" stroke-width="3"/>';
        return svg(200, 210, c, rad("md", "#ffe066", "#f59f00"));
    }
    /** Insignia de pareja encontrada: medallón de cristal con dos piedritas brillantes dentro y aro dorado. */
    function insignia() {
        return svg(120, 120, '<circle cx="60" cy="60" r="54" fill="url(#ig)" stroke="#e67700" stroke-width="6"/>' +
            '<circle cx="60" cy="60" r="42" fill="#e3fafc" fill-opacity="0.55" stroke="#fff" stroke-width="3"/>' +
            '<path d="M30 62 L 42 46 L 54 62 L 42 76 Z" fill="#c5f6fa" stroke="#15aabf" stroke-width="3" stroke-linejoin="round"/>' +
            '<ellipse cx="78" cy="62" rx="14" ry="10" fill="#ced4da" stroke="#495057" stroke-width="3"/>' +
            '<path d="M72 57 C 76 54 82 54 86 56" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>' +
            '<path d="M54 62 L 64 62" stroke="#fcc419" stroke-width="4" stroke-linecap="round"/>', rad("ig", "#fff3bf", "#fcc419"));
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
            ["grano", grano(), 1], ["pelusa", pelusa(), 1], ["nota", nota(), 1], ["gota", gota(), 1.4],
            ["obj-bloqueVidrio", bloqueVidrio(), 2], ["obj-piedraLisa", piedraLisa(), 2], ["obj-piedraPulida", piedraPulida(), 2],
            ["obj-cristal", cristal(), 2], ["obj-plasticoLiso", plasticoLiso(), 2], ["obj-gelatina", gelatina(), 2],
            ["obj-telaSuave", telaSuave(), 2], ["obj-espuma", espuma(), 2], ["obj-lija", lija(), 2], ["obj-roca", roca(), 2], ["obj-azulejo", azulejo(), 2],
            ["mota", mota(), 1.6], ["medalla", medalla(), 1.6], ["insignia", insignia(), 1.4],
            ["prisma", prisma(), 1.4], ["llave", llave(), 1.4], ["emisor", emisor(), 1.4],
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
