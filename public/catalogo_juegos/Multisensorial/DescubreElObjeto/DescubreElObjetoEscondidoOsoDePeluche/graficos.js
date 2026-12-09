/**
 * GraficosCaja — dibujos propios de «¡Descubre el Objeto Escondido! (oso de peluche)», La Caja Misteriosa de Texturas
 * (window.GraficosCaja, § 19): SVG rasterizado una vez antes de montar la escena. Los objetos vienen del inventario común
 * (../../SuaveOAspero/comun/inventario-texturas.js); aquí van el gato (obj-gato), el cofre mágico (cofre-caja y cofre-tapa),
 * las gemas de pista (gema-neutra, gema-verde, gema-gris, gema-ambar), el botón altavoz, la mascota Llavín (llavin), la
 * insignia (estrella con llave), la tarjeta de cada opción y un pictograma por etiqueta de pista (pic-<etiqueta>, sin texto).
 *
 *   preparar(ids) → Promise.   lienzo(clave) → canvas (con __escala).   claves().   etiquetas() → ids de pictogramas.
 */
(function (global) {
    "use strict";

    var cache = {};
    var listo = null;
    var TINTA = "#3b2a6b";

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
    /** Moneda (brillos y lluvia de monedas). */
    function moneda() { return svg(32, 32, '<circle cx="16" cy="16" r="14" fill="#fff"/><circle cx="16" cy="16" r="9" fill="none" stroke="#000" stroke-opacity="0.25" stroke-width="3"/>'); }
    /** Nube esponjosa. */
    function nube() {
        return svg(260, 150, '<path d="M40 122 C 6 120 8 80 42 78 C 36 38 84 20 110 44 C 124 12 184 16 188 56 C 226 52 240 102 206 118 C 204 140 170 144 156 132 C 136 150 98 150 86 134 C 66 146 40 142 40 122 Z" fill="#fff"/>' +
            '<path d="M60 84 C 68 66 88 60 102 68 M140 60 C 152 48 170 52 178 64" stroke="#f1f3f5" stroke-width="8" stroke-linecap="round" fill="none"/>');
    }

    // ------------------------------------------------------------------ el gato

    /** Gato naranja: orejas con interior rosa, rayas, bigotes, patitas, cola enroscada y un collar con cascabel. */
    function gato() {
        return de160(
            '<path d="M114 130 C146 128 152 98 136 84 C130 80 124 86 130 92 C138 102 134 116 112 118" fill="none" stroke="#c2410c" stroke-width="11" stroke-linecap="round"/>' +
            '<path d="M114 130 C146 128 152 98 136 84 C130 80 124 86 130 92 C138 102 134 116 112 118" fill="none" stroke="#ff922b" stroke-width="6" stroke-linecap="round"/>' +
            '<g fill="#ff922b" stroke="#c2410c" stroke-width="3.5" stroke-linejoin="round">' +
            '<ellipse cx="80" cy="118" rx="38" ry="29"/><path d="M42 36 L50 76 L72 58 Z"/><path d="M118 36 L110 76 L88 58 Z"/><circle cx="80" cy="74" r="33"/></g>' +
            '<g fill="#ffb86b"><ellipse cx="80" cy="124" rx="20" ry="17"/></g>' +
            '<g fill="#f783ac"><path d="M48 46 L53 67 L64 59 Z"/><path d="M112 46 L107 67 L96 59 Z"/></g>' +
            '<g fill="none" stroke="#c2410c" stroke-width="3.5" stroke-linecap="round"><path d="M70 45 L72 55"/><path d="M80 43 L80 54"/><path d="M90 45 L88 55"/>' +
            '<path d="M48 108 L58 112 M46 122 L57 122 M112 108 L102 112 M114 122 L103 122"/></g>' +
            '<g fill="#fff"><ellipse cx="67" cy="73" rx="8" ry="9.5"/><ellipse cx="93" cy="73" rx="8" ry="9.5"/></g>' +
            '<g fill="#2b8a3e"><ellipse cx="67" cy="74" rx="5.5" ry="7.5"/><ellipse cx="93" cy="74" rx="5.5" ry="7.5"/></g>' +
            '<g fill="#212529"><ellipse cx="67" cy="74" rx="2.2" ry="6"/><ellipse cx="93" cy="74" rx="2.2" ry="6"/></g>' +
            '<g fill="#fff"><circle cx="65" cy="70" r="1.8"/><circle cx="91" cy="70" r="1.8"/></g>' +
            '<path d="M75 85 L85 85 L80 91 Z" fill="#f783ac" stroke="#c2410c" stroke-width="1.5" stroke-linejoin="round"/>' +
            '<path d="M80 91 Q73 99 67 94 M80 91 Q87 99 93 94" fill="none" stroke="#212529" stroke-width="2.6" stroke-linecap="round"/>' +
            '<g stroke="#495057" stroke-width="1.8" stroke-linecap="round"><line x1="60" y1="87" x2="34" y2="82"/><line x1="60" y1="92" x2="34" y2="95"/><line x1="100" y1="87" x2="126" y2="82"/><line x1="100" y1="92" x2="126" y2="95"/></g>' +
            '<path d="M56 98 Q80 112 104 98" fill="none" stroke="#e03131" stroke-width="5" stroke-linecap="round"/>' +
            '<circle cx="80" cy="109" r="6" fill="#ffd43b" stroke="#e67700" stroke-width="2.5"/><path d="M77 109 L83 109" stroke="#e67700" stroke-width="2"/>' +
            '<g fill="#ffd8a8" stroke="#c2410c" stroke-width="3"><ellipse cx="62" cy="142" rx="12" ry="6.5"/><ellipse cx="98" cy="142" rx="12" ry="6.5"/></g>');
    }

    // ------------------------------------------------------------------ el cofre mágico

    /** Caja del cofre (320 × 190): madera con tablas, tiras doradas, borde dorado y la cerradura al centro (160, 60). */
    function cofreCaja() {
        var c = '<rect x="12" y="8" width="296" height="174" rx="14" fill="url(#cm)" stroke="#4a2208" stroke-width="6"/>';
        c += '<g stroke="#4a2208" stroke-width="2.4" opacity="0.4"><line x1="16" y1="62" x2="304" y2="62"/><line x1="16" y1="118" x2="304" y2="118"/></g>';
        c += '<g fill="none" stroke="#e8a46a" stroke-width="2" opacity="0.5"><path d="M60 30 Q 100 24 130 32"/><path d="M190 90 Q 230 84 262 92"/><path d="M60 146 Q 100 140 140 148"/></g>';
        c += '<rect x="16" y="8" width="30" height="174" rx="7" fill="url(#co)" stroke="#a35c00" stroke-width="3.5"/>';
        c += '<rect x="274" y="8" width="30" height="174" rx="7" fill="url(#co)" stroke="#a35c00" stroke-width="3.5"/>';
        c += '<rect x="8" y="166" width="304" height="20" rx="7" fill="url(#co)" stroke="#a35c00" stroke-width="3.5"/>';
        c += '<rect x="8" y="2" width="304" height="16" rx="6" fill="url(#co)" stroke="#a35c00" stroke-width="3.5"/>';
        c += '<g fill="#fff3bf" stroke="#a35c00" stroke-width="2"><circle cx="31" cy="40" r="5"/><circle cx="31" cy="100" r="5"/><circle cx="31" cy="146" r="5"/><circle cx="289" cy="40" r="5"/><circle cx="289" cy="100" r="5"/><circle cx="289" cy="146" r="5"/></g>';
        // cerradura
        c += '<rect x="124" y="24" width="72" height="86" rx="16" fill="url(#co)" stroke="#a35c00" stroke-width="5"/>';
        c += '<rect x="132" y="32" width="56" height="70" rx="11" fill="none" stroke="#fff3bf" stroke-width="2.5" opacity="0.8"/>';
        c += '<circle cx="160" cy="58" r="13" fill="#2b1406"/><path d="M152 62 L168 62 L164 90 L156 90 Z" fill="#2b1406"/>';
        c += '<path d="M146 36 Q 160 30 174 36" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.7"/>';
        return svg(320, 190, c, lin("cm", "#b5651d", "#7a3e12") + lin("co", "#fff3bf", "#f08c00"));
    }
    /** Tapa del cofre (340 × 160): arco de madera con tiras doradas, el gran «?» y tres engastes para las gemas (y = 114). */
    function cofreTapa() {
        var arco = "M8 160 L8 76 C8 26 62 6 170 6 C278 6 332 26 332 76 L332 160 Z";
        var c = '<defs><clipPath id="ta"><path d="' + arco + '"/></clipPath></defs>';
        c += '<path d="' + arco + '" fill="url(#tm)" stroke="#4a2208" stroke-width="6" stroke-linejoin="round"/>';
        c += '<g clip-path="url(#ta)">';
        c += '<g stroke="#4a2208" stroke-width="2.4" opacity="0.35"><path d="M10 40 Q 170 -6 330 40"/><path d="M10 70 Q 170 24 330 70"/></g>';
        c += '<rect x="10" y="0" width="30" height="160" fill="url(#to)" stroke="#a35c00" stroke-width="3.5"/><rect x="300" y="0" width="30" height="160" fill="url(#to)" stroke="#a35c00" stroke-width="3.5"/>';
        c += '<rect x="0" y="144" width="340" height="18" fill="url(#to)" stroke="#a35c00" stroke-width="3.5"/>';
        c += '</g>';
        c += '<path d="' + arco + '" fill="none" stroke="#4a2208" stroke-width="6" stroke-linejoin="round"/>';
        // el gran «?»
        c += '<circle cx="170" cy="50" r="33" fill="#6741d9" stroke="#ffe066" stroke-width="6"/><circle cx="170" cy="50" r="26" fill="none" stroke="#9775fa" stroke-width="2.5"/>';
        c += '<path d="M156 40 C156 22 184 22 184 40 C184 52 170 54 170 66" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"/><circle cx="170" cy="78" r="5.5" fill="#fff"/>';
        // engastes de las gemas
        [90, 170, 250].forEach(function (x) { c += '<circle cx="' + x + '" cy="114" r="29" fill="#3a1d05" stroke="url(#to)" stroke-width="6"/>'; });
        c += '<path d="M40 22 Q 80 8 120 8" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.45"/>';
        return svg(340, 160, c, lin("tm", "#d9822b", "#8a4310") + lin("to", "#fff3bf", "#f08c00"));
    }
    /** Gema de pista: aro de color y centro claro donde va el pictograma. */
    function gema(rim0, rim1, centro, borde) {
        var id = "g" + rim0.replace("#", "");
        return svg(96, 96, '<circle cx="48" cy="48" r="44" fill="url(#' + id + ')" stroke="' + borde + '" stroke-width="5"/>' +
            '<circle cx="48" cy="48" r="33" fill="' + centro + '" stroke="#ffffff" stroke-opacity="0.7" stroke-width="3"/>' +
            '<path d="M18 30 Q 24 14 42 10" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" opacity="0.85"/>' +
            '<path d="M60 12 L68 8 M74 22 L82 18" stroke="#fff" stroke-width="3.5" stroke-linecap="round" opacity="0.7"/>', lin(id, rim0, rim1));
    }
    /** Botón altavoz: disco dorado con el parlante y ondas. */
    function altavoz() {
        return svg(96, 96, '<circle cx="48" cy="48" r="44" fill="url(#al)" stroke="#a35c00" stroke-width="5"/>' +
            '<circle cx="48" cy="48" r="35" fill="none" stroke="#fff3bf" stroke-width="2.5" opacity="0.8"/>' +
            '<path d="M22 40 L34 40 L48 28 L48 68 L34 56 L22 56 Z" fill="#fff" stroke="' + TINTA + '" stroke-width="4.5" stroke-linejoin="round"/>' +
            '<path d="M57 38 Q 64 48 57 58" fill="none" stroke="' + TINTA + '" stroke-width="4.5" stroke-linecap="round"/>' +
            '<path d="M64 30 Q 77 48 64 66" fill="none" stroke="' + TINTA + '" stroke-width="4.5" stroke-linecap="round"/>' +
            '<path d="M20 28 Q 28 16 42 12" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.7"/>', lin("al", "#ffe066", "#f59f00"));
    }
    /** Llavín: una llavecita dorada con ojos (los ojos son (66,50) y (94,50); las pupilas las pone la escena). */
    function llavin() {
        return svg(160, 160, '<ellipse cx="80" cy="152" rx="30" ry="5" fill="#000" opacity="0.16"/>' +
            // dientes y varilla
            '<path d="M88 112 L116 112 L116 124 L102 124 L102 134 L116 134 L116 146 L88 146 Z" fill="url(#lv)" stroke="#a35c00" stroke-width="4" stroke-linejoin="round"/>' +
            '<rect x="68" y="84" width="24" height="64" rx="10" fill="url(#lv)" stroke="#a35c00" stroke-width="4"/>' +
            // bracitos
            '<path d="M70 104 Q 50 100 44 82 M90 104 Q 110 100 116 82" fill="none" stroke="#a35c00" stroke-width="6" stroke-linecap="round"/>' +
            '<path d="M70 104 Q 50 100 44 82 M90 104 Q 110 100 116 82" fill="none" stroke="#ffd43b" stroke-width="2.6" stroke-linecap="round"/>' +
            // la argolla-cabeza
            '<circle cx="80" cy="52" r="42" fill="url(#lv)" stroke="#a35c00" stroke-width="5"/>' +
            '<circle cx="80" cy="52" r="34" fill="none" stroke="#fff3bf" stroke-width="2.5" opacity="0.85"/>' +
            '<g fill="#fff" stroke="#a35c00" stroke-width="2.5"><ellipse cx="65" cy="50" rx="11" ry="12.5"/><ellipse cx="95" cy="50" rx="11" ry="12.5"/></g>' +
            '<path d="M64 70 C72 80 88 80 96 70" stroke="#a61e4d" stroke-width="4" fill="#ff8787" stroke-linecap="round" stroke-linejoin="round"/>' +
            '<ellipse cx="50" cy="66" rx="7" ry="4.5" fill="#ff8787" opacity="0.6"/><ellipse cx="110" cy="66" rx="7" ry="4.5" fill="#ff8787" opacity="0.6"/>' +
            '<path d="M52 28 Q 62 16 78 14" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" opacity="0.75"/>', lin("lv", "#fff3bf", "#fab005"));
    }
    /** Insignia: una estrella dorada con una llave morada en el centro. */
    function insignia() {
        var puntos = [];
        for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 30 : 58; puntos.push(f1(60 + Math.cos(a) * r) + "," + f1(62 + Math.sin(a) * r)); }
        return svg(120, 120, '<polygon points="' + puntos.join(" ") + '" fill="url(#in)" stroke="#e67700" stroke-width="5" stroke-linejoin="round"/>' +
            '<circle cx="60" cy="48" r="11" fill="none" stroke="#6741d9" stroke-width="7"/>' +
            '<path d="M60 59 L60 88 M60 74 L72 74 M60 84 L70 84" stroke="#6741d9" stroke-width="7" stroke-linecap="round" fill="none"/>' +
            '<path d="M30 40 Q 38 22 56 14" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.8"/>', lin("in", "#fff3bf", "#ffc107"));
    }
    /** Tarjeta de cada opción: cuadro crema con contorno grueso (sin texto). */
    function tarjeta() {
        return svg(176, 176, '<rect x="6" y="6" width="164" height="164" rx="28" fill="url(#tj)" stroke="#5f3dc4" stroke-width="10"/>' +
            '<rect x="17" y="17" width="142" height="142" rx="20" fill="none" stroke="#ffffff" stroke-width="3" opacity="0.9"/>' +
            '<path d="M26 40 Q 30 26 48 22" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.8"/>', lin("tj", "#fffdf2", "#ffe9b8"));
    }

    // ------------------------------------------------------------------ pictogramas de las pistas (96 × 96, trazo grueso, sin texto)

    function pic(cuerpo) { return svg(96, 96, '<g stroke="' + TINTA + '" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">' + cuerpo + "</g>"); }
    function estrellaPunto(cx, cy, r) {
        var p = [];
        for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; p.push(f1(cx + Math.cos(a) * rr) + "," + f1(cy + Math.sin(a) * rr)); }
        return p.join(" ");
    }
    var PIC = {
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
        pelusitas: function () {
            var h = "";
            for (var k = 0; k < 12; k++) {
                var a = k * Math.PI / 6, x0 = 48 + Math.cos(a) * 15, y0 = 50 + Math.sin(a) * 15, x1 = 48 + Math.cos(a + 0.25) * 36, y1 = 50 + Math.sin(a + 0.25) * 36;
                h += '<path d="M' + f1(x0) + " " + f1(y0) + " Q " + f1(48 + Math.cos(a - 0.2) * 30) + " " + f1(50 + Math.sin(a - 0.2) * 30) + " " + f1(x1) + " " + f1(y1) + '" fill="none" stroke="#a47148" stroke-width="4.5"/>';
            }
            return pic(h + '<circle cx="48" cy="50" r="17" fill="#f1d9b5"/>');
        },
        orejas: function () {
            return pic('<ellipse cx="48" cy="80" rx="28" ry="12" fill="#fff"/><g transform="rotate(-12 36 44)"><ellipse cx="36" cy="40" rx="12" ry="32" fill="#fff"/><ellipse cx="36" cy="42" rx="5.5" ry="22" fill="#fcc2d7" stroke="none"/></g>' +
                '<g transform="rotate(12 60 44)"><ellipse cx="60" cy="40" rx="12" ry="32" fill="#fff"/><ellipse cx="60" cy="42" rx="5.5" ry="22" fill="#fcc2d7" stroke="none"/></g>');
        },
        amarillo: function () { return gotaPic("#ffd43b"); },
        rojo: function () { return gotaPic("#fa5252"); },
        anaranjado: function () { return gotaPic("#ff922b"); },
        cabeza: function () {
            return pic('<circle cx="48" cy="60" r="26" fill="#ffe0c2"/><path d="M20 54 C20 20 76 20 76 54 Z" fill="#fa5252"/><rect x="17" y="49" width="62" height="13" rx="6.5" fill="#ffa8a8"/><circle cx="48" cy="17" r="8" fill="#fff"/>' +
                '<g fill="' + TINTA + '" stroke="none"><circle cx="39" cy="70" r="3"/><circle cx="57" cy="70" r="3"/></g><path d="M42 80 Q 48 85 54 80" fill="none" stroke-width="3.5"/>');
        },
        pies: function () {
            var pie = function (x, y, r) {
                return '<g transform="rotate(' + r + " " + x + " " + y + ')"><ellipse cx="' + x + '" cy="' + (y + 12) + '" rx="13" ry="21" fill="#ffd6a5"/>' +
                    [-9, -4.5, 0, 4.5, 9].map(function (d, i) { return '<circle cx="' + (x + d * 1.15) + '" cy="' + (y - 14 + Math.abs(d) * 0.45) + '" r="' + (4.6 - i % 2 * 0.0 - Math.abs(d) * 0.1) + '" fill="#ffd6a5" stroke-width="3.5"/>'; }).join("") + "</g>";
            };
            return pic(pie(32, 40, -8) + pie(64, 34, 8));
        },
        abriga: function () {
            return pic('<path d="M48 82 C20 62 14 42 28 34 C38 28 46 34 48 40 C50 34 58 28 68 34 C82 42 76 62 48 82 Z" fill="#ff8787"/>' +
                '<path d="M30 24 Q 35 16 30 8 M48 24 Q 53 16 48 8 M66 24 Q 71 16 66 8" fill="none" stroke="#fd7e14" stroke-width="5"/>');
        },
        vuela: function () {
            return pic('<path d="M8 36 Q 28 24 48 36 T 78 34" fill="none"/><path d="M8 56 Q 30 44 52 56 T 82 54" fill="none"/><path d="M8 76 Q 26 66 44 76" fill="none"/>' +
                '<g transform="rotate(-30 76 24)"><ellipse cx="76" cy="24" rx="14" ry="7" fill="#8ce99a"/><path d="M64 24 L88 24" stroke-width="3"/></g>');
        },
        lana: function () {
            return pic('<circle cx="44" cy="50" r="28" fill="#ff922b"/><g fill="none" stroke-width="3.5" stroke="#fff3bf"><path d="M22 40 Q 44 28 66 42"/><path d="M18 54 Q 44 40 70 56"/><path d="M24 68 Q 44 56 64 70"/></g>' +
                '<circle cx="44" cy="50" r="28" fill="none"/><path d="M62 72 C80 76 84 90 68 90" fill="none" stroke="#ff922b" stroke-width="5"/>');
        },
        flota: function () {
            return pic('<ellipse cx="48" cy="36" rx="23" ry="27" fill="#fa5252"/><path d="M42 62 L54 62 L48 70 Z" fill="#c92a2a" stroke-width="3.5"/><path d="M48 70 Q 40 78 48 84 Q 56 90 48 94" fill="none" stroke-width="3.5"/>' +
                '<path d="M34 24 Q 36 16 44 14" stroke="#fff" stroke-width="5" fill="none"/><path d="M10 58 L16 50 L22 58 M74 58 L80 50 L86 58" fill="none" stroke="#339af0"/>');
        },
        cocina: function () {
            return pic('<path d="M18 56 L78 56 L74 82 C74 86 70 88 66 88 L30 88 C26 88 22 86 22 82 Z" fill="#adb5bd"/><path d="M14 52 L82 52 L82 60 L14 60 Z" fill="#dee2e6"/><path d="M42 46 Q 48 38 54 46" fill="#868e96"/>' +
                '<path d="M30 36 Q 35 28 30 20 M48 32 Q 53 24 48 16 M66 36 Q 71 28 66 20" fill="none" stroke="#868e96" stroke-width="4.5"/>');
        },
        corona: function () {
            var l = "";
            [-52, -26, 0, 26, 52].forEach(function (a) { l += '<g transform="rotate(' + a + ' 48 70)"><path d="M48 70 C38 52 40 26 48 8 C56 26 58 52 48 70 Z" fill="#51cf66"/></g>'; });
            return pic(l + '<ellipse cx="48" cy="78" rx="18" ry="10" fill="#ffd43b"/>');
        },
        salta: function () {
            return pic('<ellipse cx="46" cy="70" rx="24" ry="16" fill="#82c91e"/><circle cx="34" cy="52" r="9" fill="#fff"/><circle cx="58" cy="52" r="9" fill="#fff"/>' +
                '<g fill="' + TINTA + '" stroke="none"><circle cx="35" cy="53" r="3.6"/><circle cx="59" cy="53" r="3.6"/></g><path d="M34 74 Q 46 82 58 74" fill="none" stroke-width="3.5"/>' +
                '<path d="M10 40 Q 24 8 54 12" fill="none" stroke="#339af0" stroke-width="4.5" stroke-dasharray="1 9"/><path d="M52 4 L64 12 L52 18" fill="none" stroke="#339af0"/>');
        },
        caparazon: function () {
            return pic('<path d="M10 74 C10 24 86 24 86 74 Z" fill="#82c91e"/><path d="M48 32 L48 74 M26 44 L34 74 M70 44 L62 74 M14 62 L82 62" fill="none" stroke-width="3.5"/><rect x="6" y="72" width="84" height="10" rx="5" fill="#a9e34b"/>');
        },
        arbolito: function () {
            return pic('<rect x="41" y="58" width="14" height="30" rx="3" fill="#a47148"/><circle cx="30" cy="54" r="18" fill="#51cf66"/><circle cx="66" cy="54" r="18" fill="#51cf66"/><circle cx="48" cy="34" r="22" fill="#51cf66"/>' +
                '<circle cx="48" cy="50" r="26" fill="#51cf66" stroke="none"/>');
        },
        cabezaPones: function () {
            return pic('<rect x="8" y="58" width="80" height="28" rx="14" fill="#bac8ff"/><circle cx="48" cy="38" r="24" fill="#ffe0c2"/><path d="M36 38 Q 40 34 44 38 M52 38 Q 56 34 60 38" fill="none" stroke-width="3.5"/><path d="M42 48 Q 48 53 54 48" fill="none" stroke-width="3.5"/>' +
                '<ellipse cx="34" cy="46" rx="5" ry="3" fill="#ff8787" stroke="none" opacity="0.7"/><ellipse cx="62" cy="46" rx="5" ry="3" fill="#ff8787" stroke="none" opacity="0.7"/>');
        },
        casas: function () {
            return pic('<rect x="20" y="44" width="56" height="42" fill="#ffd8a8"/><path d="M12 48 L48 14 L84 48 Z" fill="#fa5252"/><rect x="40" y="60" width="16" height="26" rx="3" fill="#a47148"/><rect x="24" y="52" width="12" height="12" fill="#a5d8ff" stroke-width="3.5"/><rect x="60" y="52" width="12" height="12" fill="#a5d8ff" stroke-width="3.5"/>');
        },
        trapo: function () {
            return pic('<rect x="14" y="14" width="68" height="68" rx="8" fill="#ffe066"/><rect x="14" y="14" width="34" height="34" rx="8" fill="#f783ac"/><rect x="48" y="48" width="34" height="34" rx="8" fill="#74c0fc"/>' +
                '<g stroke="#fff" stroke-width="3" stroke-dasharray="5 6" fill="none"><path d="M48 18 L48 78 M18 48 L78 48"/></g>');
        },
        juguete: function () {
            return pic('<path d="M48 10 L84 28 L48 46 L12 28 Z" fill="#ffd43b"/><path d="M12 28 L48 46 L48 88 L12 70 Z" fill="#4dabf7"/><path d="M84 28 L48 46 L48 88 L84 70 Z" fill="#fa5252"/>' +
                '<polygon points="' + estrellaPunto(30, 62, 11) + '" fill="#fff" stroke-width="3"/>');
        },
        animal: function () {
            return pic('<ellipse cx="48" cy="64" rx="22" ry="18" fill="#a47148"/><ellipse cx="22" cy="42" rx="8" ry="11" fill="#a47148" transform="rotate(-20 22 42)"/><ellipse cx="40" cy="28" rx="8" ry="11" fill="#a47148"/>' +
                '<ellipse cx="58" cy="28" rx="8" ry="11" fill="#a47148"/><ellipse cx="76" cy="42" rx="8" ry="11" fill="#a47148" transform="rotate(20 76 42)"/>');
        },
        comida: function () {
            return pic('<circle cx="48" cy="50" r="27" fill="#fff"/><circle cx="48" cy="50" r="17" fill="#fff3bf" stroke-width="3.5"/><path d="M10 20 L10 84 M4 20 L4 36 Q4 42 10 42 Q16 42 16 36 L16 20" fill="none"/><path d="M86 20 Q 78 24 80 40 Q 82 48 86 48 L86 84" fill="none"/>');
        },
        ropa: function () {
            return pic('<path d="M28 14 L8 32 L20 46 L30 38 L30 84 L66 84 L66 38 L76 46 L88 32 L68 14 C64 24 32 24 28 14 Z" fill="#4dabf7"/><path d="M34 16 C40 28 56 28 62 16" fill="none" stroke-width="3.5"/>');
        },
        pajaro: function () {
            return pic('<path d="M22 56 L6 46 L10 62 Z" fill="#74c0fc"/><ellipse cx="46" cy="56" rx="28" ry="21" fill="#74c0fc"/><circle cx="68" cy="38" r="15" fill="#74c0fc"/><path d="M80 36 L92 41 L80 46 Z" fill="#ffa94d" stroke-width="3.5"/>' +
                '<circle cx="70" cy="35" r="3.4" fill="' + TINTA + '" stroke="none"/><ellipse cx="42" cy="58" rx="14" ry="8" fill="#339af0" transform="rotate(-18 42 58)"/><path d="M40 77 L38 88 M52 77 L52 88" fill="none" stroke="#ffa94d"/>');
        },
        dormir: function () {
            return pic('<path d="M62 12 C38 16 24 40 32 62 C40 84 66 88 84 76 C54 76 46 40 62 12 Z" fill="#ffe066"/><polygon points="' + estrellaPunto(74, 30, 9) + '" fill="#fff3bf" stroke-width="3"/>' +
                '<polygon points="' + estrellaPunto(20, 22, 6) + '" fill="#fff3bf" stroke-width="3"/><polygon points="' + estrellaPunto(82, 56, 5) + '" fill="#fff3bf" stroke-width="3"/>');
        },
        beber: function () {
            return pic('<path d="M54 8 L46 48" stroke="#fa5252" stroke-width="7"/><path d="M26 20 L70 20 L64 86 L32 86 Z" fill="#e7f5ff"/><path d="M29 44 L67 44 L64 86 L32 86 Z" fill="#74c0fc"/>' +
                '<g fill="#fff" stroke="none"><circle cx="42" cy="62" r="3.5"/><circle cx="54" cy="70" r="2.5"/><circle cx="48" cy="54" r="2.5"/></g>');
        }
    };
    function gotaPic(color) {
        return pic('<path d="M48 8 C60 28 74 42 74 58 C74 74 62 88 48 88 C34 88 22 74 22 58 C22 42 36 28 48 8 Z" fill="' + color + '"/><path d="M34 60 C34 52 38 46 43 42" stroke="#fff" stroke-width="6" fill="none" opacity="0.85"/>');
    }

    // ------------------------------------------------------------------ lista y rasterizado

    function lista() {
        var l = [
            ["punto", punto(), 1], ["chispa", chispa(), 1], ["estrellita", estrellita(), 1], ["aro", aro(), 1],
            ["resplandor", resplandor(), 1], ["sombra", sombra(), 1], ["brillo", brillo(), 1], ["confeti", confeti(), 1],
            ["grano", grano(), 1], ["pelusa", pelusa(), 1], ["moneda", moneda(), 1], ["nube", nube(), 1],
            ["obj-gato", gato(), 2],
            ["cofre-caja", cofreCaja(), 1.5], ["cofre-tapa", cofreTapa(), 1.5],
            ["gema-neutra", gema("#9775fa", "#5f3dc4", "#f3f0ff", "#4c2a85"), 1.5], ["gema-verde", gema("#69db7c", "#2b8a3e", "#ebfbee", "#1b5e20"), 1.5],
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
            img.onerror = function () { console.warn("[GraficosCaja] no se pudo dibujar", clave); resolve(false); };
            img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(fuente);
        });
    }
    function preparar(ids) {
        if (!listo) listo = Promise.all(listaCompleta(ids).map(function (p) { return rasterizar(p[0], p[1], p[2]); }));
        return listo;
    }

    global.GraficosCaja = {
        preparar: preparar,
        lienzo: function (clave) { return cache[clave] || null; },
        claves: function () { return Object.keys(cache); },
        etiquetas: function () { return Object.keys(PIC); },
        /** SVG crudo de un dibujo propio (para la lámina de comprobación). */
        svgPropio: function (clave) { var r = lista().filter(function (p) { return p[0] === clave; })[0]; return r ? r[1] : null; }
    };
})(typeof window !== "undefined" ? window : globalThis);
