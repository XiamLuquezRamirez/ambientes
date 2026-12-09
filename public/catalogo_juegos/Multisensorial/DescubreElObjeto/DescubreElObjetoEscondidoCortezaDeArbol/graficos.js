/**
 * GraficosBosque — dibujos propios de «¡Descubre el Objeto Escondido! (corteza de Árbol)», El Cofre del Bosque
 * (window.GraficosBosque, § 20): SVG rasterizado una vez antes de montar la escena. Los objetos vienen del inventario común
 * (../../SuaveOAspero/comun/inventario-texturas.js); aquí van el vidrio (obj-vidrio, copiado del motor de la Esponja), el cofre
 * del bosque (cofre-caja y cofre-tapa: madera con musgo, enredaderas, gran «?» y 2 engastes), las gemas de pista (gema-neutra,
 * gema-verde, gema-gris, gema-ambar), el botón altavoz, la mascota Llavín (llavin, con una hojita de sombrero), la insignia
 * (hoja con llave), la tarjeta de cada opción, las hojas y flores (partículas) y un pictograma por etiqueta de pista
 * (pic-<etiqueta>, sin texto).
 *
 *   preparar(ids) → Promise.   lienzo(clave) → canvas (con __escala).   claves().   etiquetas() → ids de pictogramas.
 */
(function (global) {
    "use strict";

    var cache = {};
    var listo = null;
    var TINTA = "#2d2a1e";

    function svg(w, h, cuerpo, defs, vb) {
        return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + (vb || "0 0 " + w + " " + h) + '" width="' + w + '" height="' + h + '">' +
            (defs ? "<defs>" + defs + "</defs>" : "") + cuerpo + "</svg>";
    }
    function lin(id, c0, c1, horizontal) {
        return '<linearGradient id="' + id + '" x1="0" y1="0" x2="' + (horizontal ? 1 : 0) + '" y2="' + (horizontal ? 0 : 1) + '">' +
            '<stop offset="0" stop-color="' + c0 + '"/><stop offset="1" stop-color="' + c1 + '"/></linearGradient>';
    }
    function de160(cuerpo, defs) {
        return svg(240, 240, '<ellipse cx="80" cy="142" rx="52" ry="8" fill="#000" opacity="0.15"/>' + cuerpo, defs, "0 0 160 160");
    }
    function f1(n) { return Math.round(n * 10) / 10; }

    // ------------------------------------------------------------------ partículas y luces (blancas: se tiñen)

    function punto() { return svg(24, 24, '<circle cx="12" cy="12" r="11" fill="#fff"/>'); }
    function chispa() { return svg(32, 32, '<path d="M16 0 L19 13 L32 16 L19 19 L16 32 L13 19 L0 16 L13 13 Z" fill="#fff"/>'); }
    function estrellita() { return svg(40, 40, '<path d="M20 2 L25 15 L39 15 L28 24 L32 38 L20 30 L8 38 L12 24 L1 15 L15 15 Z" fill="#fff"/>'); }
    function aro() { return svg(120, 120, '<circle cx="60" cy="60" r="54" fill="none" stroke="#fff" stroke-width="8"/>'); }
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
    /** Pelusa: una hebra de fibra rizada (lo suave). */
    function pelusa() { return svg(30, 30, '<path d="M15 3 C 20 8 24 4 26 10 C 30 16 22 18 24 24 C 18 28 14 22 8 26 C 2 22 8 16 4 11 C 6 4 12 8 15 3 Z" fill="#fff"/>'); }
    /** Hoja: una hojita con nervio (brota del cofre, flota alrededor y cae del árbol). */
    function hoja() {
        return svg(32, 44, '<path d="M16 2 C 31 10 33 30 16 42 C -1 30 1 10 16 2 Z" fill="#fff"/><path d="M16 8 L16 40 M16 18 L9 12 M16 26 L23 20 M16 32 L9 27" stroke="#000" stroke-opacity="0.22" stroke-width="2" fill="none" stroke-linecap="round"/>');
    }
    /** Florcita de cinco pétalos. */
    function flor() {
        var p = "";
        for (var k = 0; k < 5; k++) { var a = -Math.PI / 2 + k * Math.PI * 2 / 5; p += '<circle cx="' + f1(20 + Math.cos(a) * 11) + '" cy="' + f1(20 + Math.sin(a) * 11) + '" r="8.5" fill="#fff"/>'; }
        return svg(40, 40, p + '<circle cx="20" cy="20" r="6" fill="#000" fill-opacity="0.3"/>');
    }

    // ------------------------------------------------------------------ el vidrio (copiado del motor de la Esponja)

    /** Lámina de cristal: cuadro transparente de bordes redondeados, de pie sobre una base, con marco de luz. */
    function vidrio() {
        return de160('<ellipse cx="80" cy="136" rx="50" ry="7" fill="#0b7285" opacity="0.16"/>' +
            '<rect x="44" y="120" width="72" height="14" rx="6" fill="#adb5bd" stroke="#495057" stroke-width="3"/>' +
            '<rect x="34" y="24" width="92" height="100" rx="14" fill="#e3fafc" fill-opacity="0.32" stroke="#3bc9db" stroke-width="5"/>' +
            '<rect x="40" y="30" width="80" height="88" rx="10" fill="none" stroke="#fff" stroke-width="2.5" opacity="0.8"/>' +
            '<path d="M50 40 L 72 40 L 48 92 Z" fill="#fff" opacity="0.55"/>' +
            '<path d="M84 38 L 92 38 L 66 108 L 58 108 Z" fill="#fff" opacity="0.35"/>' +
            '<path d="M112 92 L 112 110" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.8"/>' +
            '<g opacity="0.85"><circle cx="122" cy="40" r="2.6" fill="#ff8787"/><circle cx="123" cy="48" r="2.6" fill="#ffd43b"/><circle cx="123" cy="56" r="2.6" fill="#4dabf7"/></g>');
    }

    // ------------------------------------------------------------------ el cofre del bosque

    function hojaSvg(x, y, ang, s, col) {
        return '<g transform="translate(' + x + " " + y + ") rotate(" + ang + ") scale(" + s + ')"><path d="M0 0 C 8 -10 20 -10 28 0 C 20 10 8 10 0 0 Z" fill="' + (col || "#51cf66") + '" stroke="#1b5e20" stroke-width="2.2"/><path d="M2 0 L24 0" stroke="#1b5e20" stroke-width="1.6" opacity="0.7"/></g>';
    }
    function musgoSvg(x, y, w) {
        var c = '<path d="M' + x + " " + y + " c " + (w * 0.08) + " -14 " + (w * 0.2) + " -18 " + (w * 0.3) + " -8 c " + (w * 0.1) + " -14 " + (w * 0.3) + " -14 " + (w * 0.4) + " -2 c " + (w * 0.1) + " -10 " + (w * 0.22) + " -6 " + (w * 0.3) + " 10 l -" + w + ' 0 z" fill="#5c940d" stroke="#2b5d0a" stroke-width="2.5" stroke-linejoin="round"/>';
        c += '<path d="M' + (x + w * 0.12) + " " + (y - 8) + " q 6 -6 12 0 M" + (x + w * 0.55) + " " + (y - 10) + ' q 6 -6 12 0" stroke="#94d82d" stroke-width="3" fill="none" stroke-linecap="round"/>';
        return c;
    }
    /** Caja del cofre (320 × 190): madera con tablas, tiras de madera oscura, musgo, enredaderas y la cerradura al centro (160, 60). */
    function cofreCaja() {
        var c = '<rect x="12" y="8" width="296" height="174" rx="14" fill="url(#cm)" stroke="#3a2410" stroke-width="6"/>';
        c += '<g stroke="#3a2410" stroke-width="2.4" opacity="0.4"><line x1="16" y1="62" x2="304" y2="62"/><line x1="16" y1="118" x2="304" y2="118"/></g>';
        c += '<g fill="none" stroke="#d9a066" stroke-width="2" opacity="0.5"><path d="M60 30 Q 100 24 130 32"/><path d="M190 90 Q 230 84 262 92"/><path d="M60 146 Q 100 140 140 148"/></g>';
        c += '<rect x="16" y="8" width="30" height="174" rx="7" fill="url(#co)" stroke="#2b1a0b" stroke-width="3.5"/>';
        c += '<rect x="274" y="8" width="30" height="174" rx="7" fill="url(#co)" stroke="#2b1a0b" stroke-width="3.5"/>';
        c += '<rect x="8" y="166" width="304" height="20" rx="7" fill="url(#co)" stroke="#2b1a0b" stroke-width="3.5"/>';
        c += '<rect x="8" y="2" width="304" height="16" rx="6" fill="url(#co)" stroke="#2b1a0b" stroke-width="3.5"/>';
        c += '<g fill="#e3b778" stroke="#5a3512" stroke-width="2"><circle cx="31" cy="40" r="5"/><circle cx="31" cy="100" r="5"/><circle cx="31" cy="146" r="5"/><circle cx="289" cy="40" r="5"/><circle cx="289" cy="100" r="5"/><circle cx="289" cy="146" r="5"/></g>';
        // musgo en el borde de arriba y en la base
        c += musgoSvg(22, 20, 104) + musgoSvg(210, 20, 80) + musgoSvg(30, 184, 90) + musgoSvg(214, 184, 78);
        // enredadera que sube por el frente
        c += '<path d="M62 176 C 40 150 80 140 64 112 C 52 92 84 84 70 60" fill="none" stroke="#2f9e44" stroke-width="5.5" stroke-linecap="round"/>';
        c += '<path d="M262 176 C 284 146 248 136 262 108 C 274 88 244 80 256 58" fill="none" stroke="#2f9e44" stroke-width="5.5" stroke-linecap="round"/>';
        c += hojaSvg(64, 112, -30, 0.9) + hojaSvg(70, 62, 20, 0.8, "#69db7c") + hojaSvg(62, 142, 200, 0.8, "#69db7c") + hojaSvg(258, 108, 210, 0.9) + hojaSvg(256, 60, 160, 0.8, "#69db7c") + hojaSvg(262, 140, -20, 0.8, "#69db7c");
        // cerradura
        c += '<rect x="124" y="24" width="72" height="86" rx="16" fill="url(#cl)" stroke="#7a4a00" stroke-width="5"/>';
        c += '<rect x="132" y="32" width="56" height="70" rx="11" fill="none" stroke="#fff3bf" stroke-width="2.5" opacity="0.8"/>';
        c += '<circle cx="160" cy="58" r="13" fill="#2b1406"/><path d="M152 62 L168 62 L164 90 L156 90 Z" fill="#2b1406"/>';
        c += '<path d="M146 36 Q 160 30 174 36" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.7"/>';
        c += hojaSvg(186, 100, -35, 0.7);
        return svg(320, 190, c, lin("cm", "#9a6732", "#6a3f17") + lin("co", "#6f4a22", "#3f2a14") + lin("cl", "#ffe066", "#f08c00"));
    }
    /** Tapa del cofre (340 × 160): arco de madera con musgo y enredaderas, el gran «?» y dos engastes para las gemas (x = 120 y 220, y = 114). */
    function cofreTapa() {
        var arco = "M8 160 L8 76 C8 26 62 6 170 6 C278 6 332 26 332 76 L332 160 Z";
        var c = '<defs><clipPath id="ta"><path d="' + arco + '"/></clipPath></defs>';
        c += '<path d="' + arco + '" fill="url(#tm)" stroke="#3a2410" stroke-width="6" stroke-linejoin="round"/>';
        c += '<g clip-path="url(#ta)">';
        c += '<g stroke="#3a2410" stroke-width="2.4" opacity="0.35"><path d="M10 40 Q 170 -6 330 40"/><path d="M10 70 Q 170 24 330 70"/></g>';
        c += '<rect x="10" y="0" width="30" height="160" fill="url(#to)" stroke="#2b1a0b" stroke-width="3.5"/><rect x="300" y="0" width="30" height="160" fill="url(#to)" stroke="#2b1a0b" stroke-width="3.5"/>';
        c += '<rect x="0" y="144" width="340" height="18" fill="url(#to)" stroke="#2b1a0b" stroke-width="3.5"/>';
        c += '</g>';
        c += '<path d="' + arco + '" fill="none" stroke="#3a2410" stroke-width="6" stroke-linejoin="round"/>';
        // musgo sobre el arco y enredaderas que cuelgan
        c += musgoSvg(58, 36, 90) + musgoSvg(206, 32, 76);
        c += '<path d="M24 60 C 10 84 36 96 22 124" fill="none" stroke="#2f9e44" stroke-width="5" stroke-linecap="round"/><path d="M316 60 C 330 84 304 96 318 124" fill="none" stroke="#2f9e44" stroke-width="5" stroke-linecap="round"/>';
        c += hojaSvg(22, 120, 70, 0.8, "#69db7c") + hojaSvg(318, 120, 110, 0.8, "#69db7c") + hojaSvg(26, 84, -20, 0.8) + hojaSvg(314, 84, 200, 0.8);
        // el gran «?»
        c += '<circle cx="170" cy="50" r="33" fill="#2f7d32" stroke="#ffe066" stroke-width="6"/><circle cx="170" cy="50" r="26" fill="none" stroke="#8ce99a" stroke-width="2.5"/>';
        c += '<path d="M156 40 C156 22 184 22 184 40 C184 52 170 54 170 66" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"/><circle cx="170" cy="78" r="5.5" fill="#fff"/>';
        // engastes de las 2 gemas
        [120, 220].forEach(function (x) { c += '<circle cx="' + x + '" cy="114" r="29" fill="#2b1a0b" stroke="url(#to)" stroke-width="6"/>'; });
        c += '<path d="M40 22 Q 80 8 120 8" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.4"/>';
        return svg(340, 160, c, lin("tm", "#a8723a", "#6e4218") + lin("to", "#6f4a22", "#3f2a14"));
    }
    /** Gema de pista: aro de color y centro claro donde va el pictograma. */
    function gema(rim0, rim1, centro, borde) {
        var id = "g" + rim0.replace("#", "");
        return svg(96, 96, '<circle cx="48" cy="48" r="44" fill="url(#' + id + ')" stroke="' + borde + '" stroke-width="5"/>' +
            '<circle cx="48" cy="48" r="33" fill="' + centro + '" stroke="#ffffff" stroke-opacity="0.7" stroke-width="3"/>' +
            '<path d="M18 30 Q 24 14 42 10" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" opacity="0.85"/>' +
            '<path d="M60 12 L68 8 M74 22 L82 18" stroke="#fff" stroke-width="3.5" stroke-linecap="round" opacity="0.7"/>', lin(id, rim0, rim1));
    }
    /** Botón altavoz: disco ámbar con el parlante y ondas. */
    function altavoz() {
        return svg(96, 96, '<circle cx="48" cy="48" r="44" fill="url(#al)" stroke="#7a4a00" stroke-width="5"/>' +
            '<circle cx="48" cy="48" r="35" fill="none" stroke="#fff3bf" stroke-width="2.5" opacity="0.8"/>' +
            '<path d="M22 40 L34 40 L48 28 L48 68 L34 56 L22 56 Z" fill="#fff" stroke="' + TINTA + '" stroke-width="4.5" stroke-linejoin="round"/>' +
            '<path d="M57 38 Q 64 48 57 58" fill="none" stroke="' + TINTA + '" stroke-width="4.5" stroke-linecap="round"/>' +
            '<path d="M64 30 Q 77 48 64 66" fill="none" stroke="' + TINTA + '" stroke-width="4.5" stroke-linecap="round"/>' +
            '<path d="M20 28 Q 28 16 42 12" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.7"/>', lin("al", "#ffe066", "#f59f00"));
    }
    /** Llavín: una llavecita dorada con ojos y una hojita de sombrero (los ojos son (66,50) y (94,50); las pupilas las pone la escena). */
    function llavin() {
        return svg(160, 160, '<ellipse cx="80" cy="152" rx="30" ry="5" fill="#000" opacity="0.16"/>' +
            '<path d="M88 112 L116 112 L116 124 L102 124 L102 134 L116 134 L116 146 L88 146 Z" fill="url(#lv)" stroke="#a35c00" stroke-width="4" stroke-linejoin="round"/>' +
            '<rect x="68" y="84" width="24" height="64" rx="10" fill="url(#lv)" stroke="#a35c00" stroke-width="4"/>' +
            '<path d="M70 104 Q 50 100 44 82 M90 104 Q 110 100 116 82" fill="none" stroke="#a35c00" stroke-width="6" stroke-linecap="round"/>' +
            '<path d="M70 104 Q 50 100 44 82 M90 104 Q 110 100 116 82" fill="none" stroke="#ffd43b" stroke-width="2.6" stroke-linecap="round"/>' +
            '<circle cx="80" cy="52" r="42" fill="url(#lv)" stroke="#a35c00" stroke-width="5"/>' +
            '<circle cx="80" cy="52" r="34" fill="none" stroke="#fff3bf" stroke-width="2.5" opacity="0.85"/>' +
            '<g fill="#fff" stroke="#a35c00" stroke-width="2.5"><ellipse cx="65" cy="50" rx="11" ry="12.5"/><ellipse cx="95" cy="50" rx="11" ry="12.5"/></g>' +
            '<path d="M64 70 C72 80 88 80 96 70" stroke="#a61e4d" stroke-width="4" fill="#ff8787" stroke-linecap="round" stroke-linejoin="round"/>' +
            '<ellipse cx="50" cy="66" rx="7" ry="4.5" fill="#ff8787" opacity="0.6"/><ellipse cx="110" cy="66" rx="7" ry="4.5" fill="#ff8787" opacity="0.6"/>' +
            // sombrero: una hojita inclinada con su rabito
            '<g transform="rotate(-14 80 14)"><path d="M40 24 C46 -4 104 -6 122 20 C102 32 62 34 40 24 Z" fill="#51cf66" stroke="#1b5e20" stroke-width="3.5" stroke-linejoin="round"/>' +
            '<path d="M48 24 C72 14 98 14 116 20" fill="none" stroke="#1b5e20" stroke-width="2.4" stroke-linecap="round" opacity="0.8"/>' +
            '<path d="M82 6 L84 -2" stroke="#1b5e20" stroke-width="3" stroke-linecap="round"/></g>', lin("lv", "#fff3bf", "#fab005"));
    }
    /** Insignia: una hoja verde con una llave dorada en el centro. */
    function insignia() {
        return svg(120, 120, '<path d="M60 6 C104 12 118 56 100 92 C88 114 62 118 60 118 C58 118 20 110 14 70 C10 32 34 10 60 6 Z" fill="url(#in)" stroke="#1b5e20" stroke-width="5" stroke-linejoin="round"/>' +
            '<path d="M60 12 L60 116" stroke="#1b5e20" stroke-width="3" opacity="0.4"/><path d="M60 40 L34 26 M60 60 L30 50 M60 80 L38 74 M60 40 L86 26 M60 60 L90 50 M60 80 L82 74" stroke="#1b5e20" stroke-width="2.4" opacity="0.3" fill="none"/>' +
            '<circle cx="60" cy="44" r="11" fill="none" stroke="#ffd43b" stroke-width="7"/><circle cx="60" cy="44" r="11" fill="none" stroke="#a35c00" stroke-width="2" opacity="0.6"/>' +
            '<path d="M60 55 L60 88 M60 72 L73 72 M60 83 L71 83" stroke="#ffd43b" stroke-width="7" stroke-linecap="round" fill="none"/>' +
            '<path d="M28 44 Q 34 24 54 14" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.6"/>', lin("in", "#8ce99a", "#2b8a3e"));
    }
    /** Tarjeta de cada opción: cuadro crema con contorno grueso verde (sin texto). */
    function tarjeta() {
        return svg(176, 176, '<rect x="6" y="6" width="164" height="164" rx="28" fill="url(#tj)" stroke="#2b8a3e" stroke-width="10"/>' +
            '<rect x="17" y="17" width="142" height="142" rx="20" fill="none" stroke="#ffffff" stroke-width="3" opacity="0.9"/>' +
            '<path d="M26 40 Q 30 26 48 22" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.8"/>', lin("tj", "#fffdf2", "#f3ecc8"));
    }

    // ------------------------------------------------------------------ pictogramas de las pistas (96 × 96, trazo grueso, sin texto)

    function pic(cuerpo) { return svg(96, 96, '<g stroke="' + TINTA + '" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">' + cuerpo + "</g>"); }
    var PIC = {
        // texturas
        suave: function () {
            return pic('<circle cx="30" cy="54" r="17" fill="#fff"/><circle cx="66" cy="54" r="17" fill="#fff"/><circle cx="48" cy="34" r="19" fill="#fff"/><circle cx="48" cy="62" r="20" fill="#fff"/>' +
                '<circle cx="48" cy="50" r="25" fill="#fff" stroke="none"/><path d="M48 66 C32 56 36 44 44 46 C46 47 48 50 48 50 C48 50 50 47 52 46 C60 44 64 56 48 66 Z" fill="#f783ac" stroke-width="3.5"/>');
        },
        aspero: function () {
            return pic('<path d="M14 68 L9 44 L24 24 L44 31 L60 17 L82 33 L87 60 L66 77 L34 75 Z" fill="#ced4da"/>' +
                '<path d="M30 40 L38 50 L32 58 M60 34 L56 46 L68 52 M52 66 L60 72" fill="none" stroke-width="3.5"/>' +
                '<g fill="' + TINTA + '" stroke="none"><circle cx="24" cy="58" r="3"/><circle cx="46" cy="44" r="3"/><circle cx="74" cy="46" r="3"/><circle cx="42" cy="68" r="2.6"/><circle cx="70" cy="64" r="2.6"/></g>');
        },
        liso: function () {
            return pic('<path d="M10 74 L86 74" stroke-width="4"/><ellipse cx="48" cy="52" rx="32" ry="22" fill="#a5d8ff"/>' +
                '<path d="M28 46 Q 34 36 46 34" stroke="#fff" stroke-width="6" fill="none"/><polygon points="72,22 75,30 83,33 75,36 72,44 69,36 61,33 69,30" fill="#ffe066" stroke-width="3"/>');
        },
        rugoso: function () {
            return pic('<path d="M16 52 C10 36 28 22 40 28 C46 16 68 18 70 32 C86 32 90 52 78 60 C82 76 62 82 52 74 C42 84 20 76 24 64 C14 62 12 56 16 52 Z" fill="#e8c49a"/>' +
                '<g fill="none" stroke-width="3.5"><path d="M30 46 q6 -6 12 0"/><path d="M54 42 q6 -6 12 0"/><path d="M36 64 q6 6 12 0"/><path d="M58 62 q6 6 12 0"/></g>' +
                '<g fill="' + TINTA + '" stroke="none"><circle cx="48" cy="52" r="2.6"/><circle cx="68" cy="50" r="2.4"/><circle cx="28" cy="58" r="2.4"/></g>');
        },
        blandito: function () {
            return pic('<path d="M12 44 C12 32 30 28 48 32 C66 28 84 32 84 44 C89 52 89 60 84 68 C84 78 66 80 48 76 C30 80 12 78 12 68 C7 60 7 52 12 44 Z" fill="#ffd6e7"/>' +
                '<path d="M36 52 Q48 64 60 52" fill="none" stroke-width="4"/><path d="M48 6 L48 22 M41 15 L48 22 L55 15" fill="none" stroke="#e64980"/>');
        },
        // de dónde viene o para qué sirve (pista 2)
        tronco: function () {
            return pic('<path d="M24 32 L24 78 Q 24 86 48 86 Q 72 86 72 78 L72 32 Z" fill="#a47148"/><ellipse cx="48" cy="32" rx="24" ry="11" fill="#f1d9b5"/>' +
                '<ellipse cx="48" cy="32" rx="15" ry="6.5" fill="none" stroke-width="3"/><ellipse cx="48" cy="32" rx="7" ry="3" fill="none" stroke-width="3"/>' +
                '<path d="M34 44 L34 80 M48 46 L48 84 M62 44 L62 80" fill="none" stroke-width="3.5"/>' +
                '<path d="M72 36 Q 88 28 90 14 Q 74 16 72 36 Z" fill="#51cf66" stroke-width="3.5"/>');
        },
        palito: function () {
            return pic('<path d="M12 80 L82 20" fill="none" stroke-width="13"/><path d="M12 80 L82 20" fill="none" stroke="#a47148" stroke-width="7"/>' +
                '<path d="M42 54 L36 32" fill="none" stroke-width="9"/><path d="M42 54 L36 32" fill="none" stroke="#a47148" stroke-width="4"/>' +
                '<path d="M60 38 L78 46" fill="none" stroke-width="9"/><path d="M60 38 L78 46" fill="none" stroke="#a47148" stroke-width="4"/>' +
                '<ellipse cx="34" cy="26" rx="9" ry="5" fill="#8ce99a" stroke-width="3.5" transform="rotate(-60 34 26)"/>');
        },
        camino: function () {
            return pic('<path d="M6 88 L34 30 L62 30 L90 88 Z" fill="#e8c49a"/><path d="M48 36 L48 44 M48 54 L48 64 M48 74 L48 86" fill="none" stroke="#fff" stroke-width="4"/>' +
                '<path d="M12 46 q8 -14 20 -12 M84 46 q-8 -14 -20 -12" fill="none" stroke="#2f9e44" stroke-width="4"/>' +
                '<path d="M26 74 C22 60 34 52 48 54 C64 52 74 62 68 74 C60 82 34 82 26 74 Z" fill="#adb5bd"/><path d="M34 62 Q 40 58 48 58" fill="none" stroke="#fff" stroke-width="4"/>');
        },
        casas: function () {
            return pic('<rect x="20" y="44" width="56" height="42" fill="#ffd8a8"/><path d="M12 48 L48 14 L84 48 Z" fill="#fa5252"/><rect x="40" y="60" width="16" height="26" rx="3" fill="#a47148"/><rect x="24" y="52" width="12" height="12" fill="#a5d8ff" stroke-width="3.5"/><rect x="60" y="52" width="12" height="12" fill="#a5d8ff" stroke-width="3.5"/>');
        },
        lavar: function () {
            return pic('<circle cx="48" cy="58" r="28" fill="#fff"/><circle cx="48" cy="58" r="18" fill="#e7f5ff" stroke-width="3.5"/><path d="M36 52 Q 40 46 46 46" fill="none" stroke="#fff" stroke-width="5"/>' +
                '<circle cx="22" cy="24" r="10" fill="#a5d8ff" fill-opacity="0.8" stroke-width="3.5"/><circle cx="76" cy="28" r="8" fill="#a5d8ff" fill-opacity="0.8" stroke-width="3.5"/><circle cx="58" cy="12" r="6" fill="#a5d8ff" fill-opacity="0.8" stroke-width="3"/>');
        },
        frutaCorona: function () {
            var l = "";
            [-52, -26, 0, 26, 52].forEach(function (a) { l += '<g transform="rotate(' + a + ' 48 70)"><path d="M48 70 C38 52 40 26 48 8 C56 26 58 52 48 70 Z" fill="#51cf66"/></g>'; });
            return pic(l + '<ellipse cx="48" cy="78" rx="18" ry="10" fill="#ffd43b"/>');
        },
        frutoCascara: function () {
            return pic('<path d="M48 22 C74 20 86 40 82 60 C78 80 62 88 48 86 C34 88 18 80 14 60 C10 40 22 20 48 22 Z" fill="#c8975a"/>' +
                '<path d="M48 24 C40 44 42 66 48 84" fill="none" stroke-width="3.5"/><path d="M28 36 q10 8 8 24 M68 36 q-10 8 -8 24" fill="none" stroke-width="3"/>' +
                '<path d="M62 18 Q 80 8 90 20 Q 76 28 62 18 Z" fill="#51cf66" stroke-width="3.5"/>');
        },
        charco: function () {
            return pic('<ellipse cx="46" cy="82" rx="40" ry="8" fill="#a5d8ff" stroke-width="3.5"/><ellipse cx="46" cy="64" rx="24" ry="16" fill="#82c91e"/><circle cx="34" cy="48" r="9" fill="#fff"/><circle cx="58" cy="48" r="9" fill="#fff"/>' +
                '<g fill="' + TINTA + '" stroke="none"><circle cx="35" cy="49" r="3.6"/><circle cx="59" cy="49" r="3.6"/></g><path d="M34 68 Q 46 76 58 68" fill="none" stroke-width="3.5"/>' +
                '<path d="M8 40 Q 20 6 54 10" fill="none" stroke="#339af0" stroke-width="4.5" stroke-dasharray="1 9"/><path d="M52 2 L64 10 L52 16" fill="none" stroke="#339af0"/>');
        },
        casaEncima: function () {
            return pic('<path d="M10 74 C10 24 86 24 86 74 Z" fill="#82c91e"/><path d="M48 32 L48 74 M26 44 L34 74 M70 44 L62 74 M14 62 L82 62" fill="none" stroke-width="3.5"/><rect x="6" y="72" width="84" height="10" rx="5" fill="#a9e34b"/>');
        },
        verdeBosque: function () {
            return pic('<path d="M8 82 C6 56 22 46 30 56 C32 38 52 34 58 50 C64 40 84 44 86 64 C92 72 90 82 82 82 Z" fill="#8ce99a"/>' +
                '<path d="M20 70 q6 -6 12 0 M50 64 q6 -6 12 0 M68 74 q6 -6 12 0" fill="none" stroke-width="3.5"/>' +
                '<path d="M44 40 Q 38 24 24 22 Q 28 38 44 40 Z" fill="#51cf66" stroke-width="3.5"/><path d="M52 40 Q 60 22 76 22 Q 70 40 52 40 Z" fill="#51cf66" stroke-width="3.5"/>');
        },
        pajaro: function () {
            return pic('<path d="M22 56 L6 46 L10 62 Z" fill="#74c0fc"/><ellipse cx="46" cy="56" rx="28" ry="21" fill="#74c0fc"/><circle cx="68" cy="38" r="15" fill="#74c0fc"/><path d="M80 36 L92 41 L80 46 Z" fill="#ffa94d" stroke-width="3.5"/>' +
                '<circle cx="70" cy="35" r="3.4" fill="' + TINTA + '" stroke="none"/><ellipse cx="42" cy="58" rx="14" ry="8" fill="#339af0" transform="rotate(-18 42 58)"/><path d="M40 77 L38 88 M52 77 L52 88" fill="none" stroke="#ffa94d"/>');
        },
        daLana: function () {
            return pic('<circle cx="44" cy="50" r="28" fill="#ffe8cc"/><g fill="none" stroke-width="3.5" stroke="#f08c00"><path d="M22 40 Q 44 28 66 42"/><path d="M18 54 Q 44 40 70 56"/><path d="M24 68 Q 44 56 64 70"/></g>' +
                '<circle cx="44" cy="50" r="28" fill="none"/><path d="M62 72 C80 76 84 90 68 90" fill="none" stroke="#f08c00" stroke-width="5"/>');
        },
        dormirCalientito: function () {
            return pic('<path d="M62 12 C38 16 24 40 32 62 C40 84 66 88 84 76 C54 76 46 40 62 12 Z" fill="#ffe066"/><polygon points="74,24 77,32 85,35 77,38 74,46 71,38 63,35 71,32" fill="#fff3bf" stroke-width="3"/>' +
                '<path d="M10 70 C 20 60 30 80 42 70 S 60 80 70 70" fill="none" stroke="#e64980" stroke-width="5"/><path d="M10 84 C 20 74 30 94 42 84 S 60 94 70 84" fill="none" stroke="#e64980" stroke-width="5"/>');
        },
        gallina: function () {
            return pic('<ellipse cx="38" cy="58" rx="28" ry="22" fill="#fff"/><path d="M14 50 L4 40 L10 58 Z" fill="#fff"/><circle cx="58" cy="36" r="13" fill="#fff"/>' +
                '<path d="M50 24 Q 54 14 58 22 Q 62 12 66 24 Z" fill="#fa5252" stroke-width="3.5"/><path d="M70 34 L82 39 L70 44 Z" fill="#ffa94d" stroke-width="3.5"/>' +
                '<circle cx="62" cy="34" r="3" fill="' + TINTA + '" stroke="none"/><path d="M30 60 Q 40 52 50 62" fill="none" stroke-width="3.5"/>' +
                '<ellipse cx="78" cy="76" rx="10" ry="12" fill="#fff3d9"/>');
        },
        frutaRoja: function () {
            return pic('<path d="M48 30 C30 18 10 32 14 56 C18 78 36 88 48 82 C60 88 78 78 82 56 C86 32 66 18 48 30 Z" fill="#fa5252"/><path d="M48 30 L50 12" fill="none" stroke="#a47148" stroke-width="5"/>' +
                '<path d="M52 18 Q 66 8 78 16 Q 66 28 52 18 Z" fill="#51cf66" stroke-width="3.5"/><path d="M24 50 Q 26 40 34 36" stroke="#fff" stroke-width="5" fill="none" opacity="0.85"/>');
        },
        rio: function () {
            return pic('<ellipse cx="48" cy="34" rx="20" ry="12" fill="#ced4da"/><path d="M36 30 Q 42 26 50 26" fill="none" stroke="#fff" stroke-width="4"/>' +
                '<path d="M6 54 Q 18 44 30 54 T 54 54 T 78 54 T 92 50" fill="none" stroke="#339af0" stroke-width="6"/><path d="M6 70 Q 18 60 30 70 T 54 70 T 78 70 T 92 66" fill="none" stroke="#339af0" stroke-width="6"/><path d="M6 86 Q 18 76 30 86 T 54 86 T 78 86 T 92 82" fill="none" stroke="#339af0" stroke-width="6"/>');
        },
        banera: function () {
            return pic('<path d="M8 50 L88 50 L82 74 Q 80 82 70 82 L26 82 Q 16 82 14 74 Z" fill="#e7f5ff"/><path d="M26 82 L22 90 M70 82 L74 90" fill="none"/>' +
                '<circle cx="24" cy="34" r="9" fill="#fff" fill-opacity="0.9" stroke-width="3.5"/><circle cx="42" cy="22" r="6" fill="#fff" fill-opacity="0.9" stroke-width="3.5"/><circle cx="70" cy="34" r="10" fill="#fff" fill-opacity="0.9" stroke-width="3.5"/>' +
                '<path d="M20 60 L76 60" fill="none" stroke="#74c0fc" stroke-width="4"/>');
        },
        banarse: function () {
            return pic('<path d="M16 16 L56 16 L56 24" fill="none"/><path d="M30 24 L82 24 L90 42 L22 42 Z" fill="#adb5bd"/><path d="M28 54 L24 72 M42 56 L40 78 M56 54 L56 76 M70 56 L72 78 M82 54 L88 72" fill="none" stroke="#339af0" stroke-width="5"/>' +
                '<circle cx="24" cy="84" r="4" fill="#a5d8ff" stroke-width="2.5"/><circle cx="72" cy="86" r="4" fill="#a5d8ff" stroke-width="2.5"/>');
        },
        cabezaDormir: function () {
            return pic('<rect x="8" y="58" width="80" height="28" rx="14" fill="#bac8ff"/><circle cx="48" cy="38" r="24" fill="#ffe0c2"/><path d="M36 38 Q 40 34 44 38 M52 38 Q 56 34 60 38" fill="none" stroke-width="3.5"/><path d="M42 48 Q 48 53 54 48" fill="none" stroke-width="3.5"/>' +
                '<ellipse cx="34" cy="46" rx="5" ry="3" fill="#ff8787" stroke="none" opacity="0.7"/><ellipse cx="62" cy="46" rx="5" ry="3" fill="#ff8787" stroke="none" opacity="0.7"/>');
        },
        cepillar: function () {
            return pic('<rect x="8" y="50" width="56" height="18" rx="9" fill="#e8c49a"/><rect x="58" y="34" width="30" height="44" rx="6" fill="#adb5bd"/>' +
                '<path d="M64 40 L64 72 M72 40 L72 72 M80 40 L80 72" fill="none" stroke-width="3.5"/><path d="M14 59 L40 59" fill="none" stroke="#fff" stroke-width="4" opacity="0.7"/>');
        }
    };

    // ------------------------------------------------------------------ lista y rasterizado

    function lista() {
        var l = [
            ["punto", punto(), 1], ["chispa", chispa(), 1], ["estrellita", estrellita(), 1], ["aro", aro(), 1],
            ["resplandor", resplandor(), 1], ["sombra", sombra(), 1], ["brillo", brillo(), 1], ["confeti", confeti(), 1],
            ["grano", grano(), 1], ["pelusa", pelusa(), 1], ["hoja", hoja(), 1.5], ["flor", flor(), 1.5],
            ["obj-vidrio", vidrio(), 2],
            ["cofre-caja", cofreCaja(), 1.5], ["cofre-tapa", cofreTapa(), 1.5],
            ["gema-neutra", gema("#d9a066", "#8a5a2b", "#fff3d6", "#5a3512"), 1.5], ["gema-verde", gema("#69db7c", "#2b8a3e", "#ebfbee", "#1b5e20"), 1.5],
            ["gema-gris", gema("#adb5bd", "#495057", "#e9ecef", "#343a40"), 1.5], ["gema-ambar", gema("#ffe066", "#f08c00", "#fff9db", "#a35c00"), 1.5],
            ["altavoz", altavoz(), 1.5], ["llavin", llavin(), 1.6], ["insignia", insignia(), 1.4], ["tarjeta", tarjeta(), 1.5]
        ];
        Object.keys(PIC).forEach(function (k) { l.push(["pic-" + k, PIC[k](), 1.5]); });
        return l;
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
            img.onerror = function () { console.warn("[GraficosBosque] no se pudo dibujar", clave); resolve(false); };
            img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(fuente);
        });
    }
    function preparar(ids) {
        if (!listo) listo = Promise.all(listaCompleta(ids).map(function (p) { return rasterizar(p[0], p[1], p[2]); }));
        return listo;
    }

    global.GraficosBosque = {
        preparar: preparar,
        lienzo: function (clave) { return cache[clave] || null; },
        claves: function () { return Object.keys(cache); },
        etiquetas: function () { return Object.keys(PIC); },
        /** SVG crudo de un dibujo propio (para la lámina de comprobación). */
        svgPropio: function (clave) { var r = lista().filter(function (p) { return p[0] === clave; })[0]; return r ? r[1] : null; }
    };
})(typeof window !== "undefined" ? window : globalThis);
