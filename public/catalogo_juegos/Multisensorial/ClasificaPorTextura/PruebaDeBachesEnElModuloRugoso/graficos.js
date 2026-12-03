/**
 * GraficosRugoso — dibujos propios de «¡Prueba de Baches en el Módulo Rugoso!» (window.GraficosRugoso): SVG rasterizado
 * una vez antes de montar la escena. Los objetos vienen del inventario común (../../SuaveOAspero/comun/inventario-texturas.js);
 * aquí van los que no están en él (vidrio, madera sin pulir, madera pulida, cartón corrugado), Pipo el ratoncito
 * explorador, los robots Bip y Bop, el Detector de Relieves, el martillo explorador, las insignias Piedrita y Gota,
 * la estrella, el cofre, tuercas y partículas.
 *
 *   preparar(ids) → Promise.   lienzo(clave) → canvas (con __escala).   claves().
 */
(function (global) {
    "use strict";

    var cache = {};
    var listo = null;

    function svg(w, h, cuerpo, defs) {
        return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + " " + h + '" width="' + w + '" height="' + h + '">' +
            (defs ? "<defs>" + defs + "</defs>" : "") + cuerpo + "</svg>";
    }
    function lin(id, c0, c1, horizontal) {
        return '<linearGradient id="' + id + '" x1="0" y1="0" x2="' + (horizontal ? 1 : 0) + '" y2="' + (horizontal ? 0 : 1) + '">' +
            '<stop offset="0" stop-color="' + c0 + '"/><stop offset="1" stop-color="' + c1 + '"/></linearGradient>';
    }
    function rad(id, c0, c1, cx, cy) {
        return '<radialGradient id="' + id + '" cx="' + (cx || 0.38) + '" cy="' + (cy || 0.32) + '" r="0.75"><stop offset="0" stop-color="' + c0 + '"/><stop offset="1" stop-color="' + c1 + '"/></radialGradient>';
    }
    /** Números pseudoaleatorios fijos (los dibujos salen siempre iguales). */
    function azar(s) { return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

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
    /** Tuerca (partícula mecánica). */
    function tuerca() {
        var p = "";
        for (var i = 0; i < 6; i++) { var a = i * Math.PI / 3; p += (i ? " L" : "M") + (16 + Math.cos(a) * 14).toFixed(1) + " " + (16 + Math.sin(a) * 14).toFixed(1); }
        return svg(32, 32, '<path d="' + p + ' Z" fill="#fff"/><circle cx="16" cy="16" r="5.5" fill="#000" opacity="0.45"/>');
    }
    function resorte() { return svg(20, 32, '<path d="M4 2 L16 7 L4 12 L16 17 L4 22 L16 27 L8 30" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'); }
    function gota() { return svg(20, 28, '<path d="M10 1 C 10 1 2 13 2 18 C 2 23 6 27 10 27 C 14 27 18 23 18 18 C 18 13 10 1 10 1 Z" fill="#fff"/>'); }

    // ------------------------------------------------------------------ objetos que no están en el inventario

    /** Vidrio: una lámina de cristal transparente con su canto azulado y reflejos. */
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
    /** Tabla de madera sin pulir: vetas en relieve, nudos, grietas y astillas en los bordes. */
    function maderaSinPulir() {
        var r = azar(11), c = '<ellipse cx="120" cy="206" rx="96" ry="13" fill="#000" opacity="0.18"/>';
        // canto (grosor) y cara
        c += '<path d="M30 70 L206 54 L214 170 L38 188 Z" fill="url(#msA)" stroke="#5c3a1a" stroke-width="5" stroke-linejoin="round"/>';
        c += '<path d="M38 188 L214 170 L214 186 L40 204 Z" fill="#7a4b1e" stroke="#4a2c10" stroke-width="4" stroke-linejoin="round"/>';
        for (var i = 0; i < 7; i++) {
            var y = 82 + i * 15;
            c += '<path d="M36 ' + (y + 4) + ' C 80 ' + (y - 6) + ' 120 ' + (y + 12) + ' 208 ' + (y - 10) + '" stroke="#6b3f17" stroke-width="' + (3 + r() * 3).toFixed(1) + '" fill="none" opacity="0.75"/>';
            c += '<path d="M36 ' + (y + 7) + ' C 80 ' + (y - 3) + ' 120 ' + (y + 15) + ' 208 ' + (y - 7) + '" stroke="#f0c890" stroke-width="1.6" fill="none" opacity="0.6"/>';
        }
        c += '<ellipse cx="96" cy="118" rx="16" ry="10" fill="#5c3a1a"/><ellipse cx="96" cy="118" rx="8" ry="5" fill="#3b2208"/>';
        c += '<ellipse cx="168" cy="140" rx="11" ry="7" fill="#5c3a1a"/>';
        c += '<path d="M120 98 L132 110 L126 124 L138 136" stroke="#2b1600" stroke-width="4" fill="none" stroke-linecap="round"/>';
        // astillas que sobresalen
        c += '<path d="M206 54 L226 46 L210 66 Z M30 70 L14 66 L32 82 Z M60 186 L54 204 L70 184 Z M160 176 L168 196 L172 172 Z" fill="#c08a50" stroke="#5c3a1a" stroke-width="3" stroke-linejoin="round"/>';
        return svg(240, 230, c, lin("msA", "#d9a066", "#a0703c"));
    }
    /** Tabla de madera pulida y barnizada: vetas suaves y un reflejo grande. */
    function maderaPulida() {
        var c = '<ellipse cx="120" cy="206" rx="96" ry="13" fill="#000" opacity="0.16"/>' +
            '<rect x="28" y="60" width="184" height="118" rx="18" fill="url(#mpA)" stroke="#a0522d" stroke-width="5"/>' +
            '<rect x="28" y="170" width="184" height="20" rx="8" fill="#b0652c" stroke="#7a3e12" stroke-width="4"/>';
        for (var i = 0; i < 5; i++) { var y = 78 + i * 20; c += '<path d="M34 ' + y + ' C 90 ' + (y - 8) + ' 150 ' + (y + 8) + ' 206 ' + (y - 4) + '" stroke="#c2703a" stroke-width="2.5" fill="none" opacity="0.5"/>'; }
        c += '<path d="M48 72 L110 72 L70 166 L40 166 Z" fill="#ffffff" opacity="0.35"/><path d="M124 72 L140 72 L102 166 L88 166 Z" fill="#ffffff" opacity="0.25"/>';
        return svg(240, 230, c, lin("mpA", "#ffd8a8", "#e8590c"));
    }
    /** Cartón corrugado: una lámina con el canto ondulado a la vista y ondas marcadas en la cara. */
    function cartonCorrugado() {
        var c = '<ellipse cx="120" cy="206" rx="96" ry="12" fill="#000" opacity="0.16"/>' +
            '<path d="M30 60 L210 60 L210 168 L30 168 Z" fill="url(#ccA)" stroke="#8a5a2b" stroke-width="5" stroke-linejoin="round"/>';
        for (var x = 44; x < 210; x += 18) c += '<path d="M' + x + ' 64 L' + x + ' 164" stroke="#a0703c" stroke-width="7" opacity="0.55"/><path d="M' + (x + 4) + ' 64 L' + (x + 4) + ' 164" stroke="#fff4e6" stroke-width="2" opacity="0.5"/>';
        // canto: dos tapas y la onda de dentro
        c += '<rect x="30" y="168" width="180" height="26" fill="#e0b872" stroke="#8a5a2b" stroke-width="4"/>';
        var onda = "M30 181";
        for (var k = 0; k < 10; k++) onda += " Q " + (39 + k * 18) + " " + (k % 2 ? 196 : 166) + " " + (48 + k * 18) + " 181";
        c += '<path d="' + onda + '" stroke="#8a5a2b" stroke-width="4" fill="none"/>';
        c += '<rect x="96" y="96" width="50" height="26" rx="4" fill="#fff4e6" opacity="0.55"/><path d="M104 104 h34 M104 112 h24" stroke="#8a5a2b" stroke-width="3"/>';
        return svg(240, 230, c, lin("ccA", "#e8c08a", "#c08a50"));
    }

    // ------------------------------------------------------------------ personajes y herramientas propios

    /** Pipo, el ratoncito explorador: casco con linterna, mochila y cola enroscada (sin pies: se balancea entero). */
    function pipo() {
        var c = '<path d="M30 118 C 6 120 4 96 18 92 C 28 89 30 100 22 104" stroke="#e599a7" stroke-width="5" fill="none" stroke-linecap="round"/>' +
            '<rect x="22" y="70" width="30" height="44" rx="10" fill="#e8590c" stroke="#a63e00" stroke-width="4"/>' +
            '<rect x="26" y="76" width="22" height="10" rx="3" fill="#ffa94d"/>' +
            '<ellipse cx="70" cy="100" rx="34" ry="32" fill="url(#ppA)" stroke="#495057" stroke-width="4"/>' +
            '<ellipse cx="72" cy="108" rx="18" ry="16" fill="#f1f3f5"/>' +
            '<ellipse cx="58" cy="138" rx="12" ry="6" fill="#868e96"/><ellipse cx="84" cy="138" rx="12" ry="6" fill="#868e96"/>' +
            '<circle cx="52" cy="34" r="18" fill="#adb5bd" stroke="#495057" stroke-width="4"/><circle cx="52" cy="34" r="10" fill="#f8a5c2"/>' +
            '<circle cx="104" cy="34" r="18" fill="#adb5bd" stroke="#495057" stroke-width="4"/><circle cx="104" cy="34" r="10" fill="#f8a5c2"/>' +
            '<ellipse cx="80" cy="58" rx="34" ry="28" fill="url(#ppA)" stroke="#495057" stroke-width="4"/>' +
            '<path d="M46 46 Q 80 6 114 46 Z" fill="#fcc419" stroke="#e67700" stroke-width="4" stroke-linejoin="round"/>' +
            '<rect x="44" y="42" width="72" height="9" rx="4" fill="#f59f00" stroke="#e67700" stroke-width="3"/>' +
            '<circle cx="80" cy="28" r="8" fill="#fff9db" stroke="#e67700" stroke-width="3"/>' +
            '<circle cx="70" cy="62" r="6" fill="#212529"/><circle cx="92" cy="62" r="6" fill="#212529"/>' +
            '<circle cx="72" cy="60" r="2.2" fill="#fff"/><circle cx="94" cy="60" r="2.2" fill="#fff"/>' +
            '<ellipse cx="110" cy="72" rx="7" ry="6" fill="#f06595"/>' +
            '<path d="M96 78 Q 102 82 108 78" stroke="#212529" stroke-width="3" fill="none" stroke-linecap="round"/>' +
            '<path d="M106 74 L124 70 M106 78 L124 80" stroke="#495057" stroke-width="2" stroke-linecap="round"/>' +
            '<ellipse cx="62" cy="74" rx="6" ry="3.5" fill="#f783ac" opacity="0.7"/>';
        return svg(140, 150, c, rad("ppA", "#dee2e6", "#868e96", 0.4, 0.3));
    }
    /** Robot explorador (Bip y Bop se tiñen distinto): cuerpo redondo con ruedas y antena. */
    function robot() {
        var c = '<ellipse cx="50" cy="106" rx="34" ry="6" fill="#000" opacity="0.25"/>' +
            '<circle cx="28" cy="96" r="10" fill="#343a40"/><circle cx="72" cy="96" r="10" fill="#343a40"/>' +
            '<circle cx="28" cy="96" r="4" fill="#adb5bd"/><circle cx="72" cy="96" r="4" fill="#adb5bd"/>' +
            '<rect x="14" y="34" width="72" height="58" rx="20" fill="url(#rbA)" stroke="#495057" stroke-width="4"/>' +
            '<rect x="24" y="44" width="52" height="28" rx="12" fill="#0b2545"/>' +
            '<circle cx="40" cy="58" r="6" fill="#66d9e8"/><circle cx="60" cy="58" r="6" fill="#66d9e8"/>' +
            '<path d="M42 80 h16" stroke="#495057" stroke-width="3" stroke-linecap="round"/>' +
            '<path d="M50 34 L50 16" stroke="#495057" stroke-width="4"/><circle cx="50" cy="12" r="7" fill="#ff6b6b" stroke="#c92a2a" stroke-width="2"/>';
        return svg(100, 116, c, lin("rbA", "#ffffff", "#ced4da"));
    }
    /** Detector de Relieves: lupa tecnológica con aro de LEDs, cristal y mango. */
    function detector() {
        var leds = "";
        for (var i = 0; i < 12; i++) { var a = i * Math.PI / 6; leds += '<circle cx="' + (80 + Math.cos(a) * 62).toFixed(1) + '" cy="' + (80 + Math.sin(a) * 62).toFixed(1) + '" r="5" fill="#99e9f2"/>'; }
        var c = '<path d="M128 128 L186 186" stroke="#343a40" stroke-width="30" stroke-linecap="round"/>' +
            '<path d="M128 128 L186 186" stroke="#f59f00" stroke-width="20" stroke-linecap="round"/>' +
            '<path d="M140 136 L180 176" stroke="#ffe066" stroke-width="5" stroke-linecap="round"/>' +
            '<circle cx="80" cy="80" r="70" fill="#1098ad" stroke="#0b7285" stroke-width="6"/>' + leds +
            '<circle cx="80" cy="80" r="52" fill="url(#dtA)" stroke="#e3fafc" stroke-width="5"/>' +
            '<path d="M50 62 Q 62 42 86 40" stroke="#ffffff" stroke-width="8" fill="none" stroke-linecap="round" opacity="0.8"/>' +
            '<path d="M44 92 h72 M44 72 h72" stroke="#ffffff" stroke-width="2" opacity="0.35"/>';
        return svg(200, 200, c, rad("dtA", "#e3fafc", "#66d9e8", 0.4, 0.35) + "");
    }
    /** Martillo explorador: cabeza de goma naranja con estrella y mango de madera. */
    function martillo() {
        var c = '<rect x="64" y="58" width="18" height="120" rx="8" fill="url(#mtA)" stroke="#5c3a1a" stroke-width="4"/>' +
            '<rect x="16" y="14" width="116" height="52" rx="18" fill="url(#mtB)" stroke="#a63e00" stroke-width="5"/>' +
            '<rect x="8" y="20" width="14" height="40" rx="6" fill="#fab005" stroke="#a63e00" stroke-width="4"/>' +
            '<rect x="126" y="20" width="14" height="40" rx="6" fill="#fab005" stroke="#a63e00" stroke-width="4"/>' +
            '<path d="M74 26 L78 36 L89 37 L81 44 L83 55 L74 49 L65 55 L67 44 L59 37 L70 36 Z" fill="#fff9db"/>' +
            '<rect x="26" y="20" width="96" height="8" rx="4" fill="#ffffff" opacity="0.35"/>';
        return svg(148, 186, c, lin("mtA", "#e8b77a", "#a0522d", true) + lin("mtB", "#ffa94d", "#e8590c"));
    }
    /** Insignia Gota (liso): gota de cristal brillante. */
    function insigniaGota() {
        var c = '<circle cx="80" cy="80" r="74" fill="url(#sgA)" stroke="#1971c2" stroke-width="6"/>' +
            '<circle cx="80" cy="80" r="60" fill="none" stroke="#ffffff" stroke-width="3" stroke-dasharray="7 6" opacity="0.8"/>' +
            '<path d="M80 30 C 80 30 52 66 52 88 C 52 106 64 118 80 118 C 96 118 108 106 108 88 C 108 66 80 30 80 30 Z" fill="url(#sgB)" stroke="#ffffff" stroke-width="4"/>' +
            '<path d="M68 62 C 63 72 61 80 61 88" stroke="#ffffff" stroke-width="6" stroke-linecap="round" fill="none" opacity="0.9"/>';
        return svg(160, 160, c, rad("sgA", "#d0ebff", "#339af0", 0.4, 0.3) + rad("sgB", "#ffffff", "#74c0fc", 0.4, 0.3));
    }
    /** Insignia Piedrita (rugoso): piedra con bultos sobre fondo naranja tierra. */
    function insigniaPiedra() {
        var c = '<circle cx="80" cy="80" r="74" fill="url(#spA)" stroke="#d9480f" stroke-width="6"/>' +
            '<circle cx="80" cy="80" r="60" fill="none" stroke="#fff4e6" stroke-width="3" stroke-dasharray="7 6" opacity="0.8"/>' +
            '<path d="M44 96 L52 60 L76 46 L104 52 L118 78 L110 110 L80 120 L54 114 Z" fill="url(#spB)" stroke="#495057" stroke-width="5" stroke-linejoin="round"/>' +
            '<g fill="#495057">' + [[66, 70, 6], [92, 66, 5], [80, 92, 7], [100, 96, 5], [60, 100, 4], [86, 112, 3]].map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + p[2] + '"/>'; }).join("") + "</g>" +
            '<g fill="#dee2e6">' + [[70, 66, 2], [96, 62, 2], [84, 88, 2.4]].map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + p[2] + '"/>'; }).join("") + "</g>";
        return svg(160, 160, c, rad("spA", "#ffe8cc", "#fd7e14", 0.4, 0.3) + lin("spB", "#ced4da", "#868e96"));
    }
    function estrella() {
        return svg(220, 220, '<path d="M110 8 L136 78 L212 80 L152 126 L174 200 L110 156 L46 200 L68 126 L8 80 L84 78 Z" fill="url(#esA)" stroke="#f08c00" stroke-width="8" stroke-linejoin="round"/>' +
            '<circle cx="88" cy="104" r="9" fill="#5c3a1a"/><circle cx="132" cy="104" r="9" fill="#5c3a1a"/><circle cx="91" cy="101" r="3" fill="#fff"/><circle cx="135" cy="101" r="3" fill="#fff"/>' +
            '<path d="M94 128 Q 110 142 126 128" stroke="#5c3a1a" stroke-width="6" fill="none" stroke-linecap="round"/>', rad("esA", "#fff9db", "#fcc419", 0.4, 0.35));
    }
    /** Cofre del tesoro (abierto se dibuja con la tapa aparte). */
    function cofre() {
        return svg(160, 110, '<rect x="10" y="40" width="140" height="64" rx="10" fill="url(#cfA)" stroke="#5c3a1a" stroke-width="5"/>' +
            '<rect x="10" y="40" width="140" height="12" fill="#7a4b1e"/><rect x="70" y="40" width="20" height="64" fill="#fcc419" stroke="#e67700" stroke-width="3"/>' +
            '<rect x="66" y="56" width="28" height="22" rx="4" fill="#ffe066" stroke="#e67700" stroke-width="3"/><circle cx="80" cy="66" r="4" fill="#5c3a1a"/>', lin("cfA", "#c08a50", "#7a4b1e"));
    }
    function tapa() {
        return svg(160, 60, '<path d="M10 54 Q 80 -10 150 54 Z" fill="url(#tpA)" stroke="#5c3a1a" stroke-width="5" stroke-linejoin="round"/><rect x="70" y="16" width="20" height="38" fill="#fcc419" stroke="#e67700" stroke-width="3"/>', lin("tpA", "#d9a066", "#8a5a2b"));
    }
    function diploma() {
        var c = '<rect x="10" y="10" width="480" height="320" rx="22" fill="url(#dpA)" stroke="#e67700" stroke-width="10"/>' +
            '<rect x="34" y="34" width="432" height="272" rx="14" fill="none" stroke="#ffd43b" stroke-width="4" stroke-dasharray="12 8"/>' +
            '<circle cx="250" cy="248" r="42" fill="url(#dpB)" stroke="#e67700" stroke-width="6"/>' +
            '<path d="M250 216 l9 18 l20 3 l-14 14 l3 20 l-18 -9 l-18 9 l3 -20 l-14 -14 l20 -3 Z" fill="#fff9db"/>' +
            '<path d="M218 280 l-14 46 l20 -10 l10 18 l12 -44 Z M282 280 l14 46 l-20 -10 l-10 18 l-12 -44 Z" fill="#ff922b" stroke="#a63e00" stroke-width="3"/>';
        return svg(500, 340, c, lin("dpA", "#fffdf5", "#fff3bf") + rad("dpB", "#ffe066", "#f59f00"));
    }

    // ------------------------------------------------------------------ lista y rasterizado

    function lista() {
        return [
            ["punto", punto(), 1], ["chispa", chispa(), 1], ["estrellita", estrellita(), 1], ["aro", aro(), 1],
            ["resplandor", resplandor(), 1], ["sombra", sombra(), 1], ["brillo", brillo(), 1], ["confeti", confeti(), 1],
            ["grano", grano(), 1], ["tuerca", tuerca(), 1], ["resorte", resorte(), 1], ["gota", gota(), 1],
            ["obj-vidrio", vidrio(), 2], ["obj-maderaSinPulir", maderaSinPulir(), 2], ["obj-maderaPulida", maderaPulida(), 2],
            ["obj-cartonCorrugado", cartonCorrugado(), 2],
            ["pipo", pipo(), 1.6], ["robot", robot(), 1.4], ["detector", detector(), 1.4], ["martillo", martillo(), 1.4],
            ["insignia-liso", insigniaGota(), 1.4], ["insignia-rugoso", insigniaPiedra(), 1.4],
            ["estrella", estrella(), 1.6], ["cofre", cofre(), 1.4], ["tapa", tapa(), 1.4], ["diploma", diploma(), 1.4]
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
            img.onerror = function () { console.warn("[GraficosRugoso] no se pudo dibujar", clave); resolve(false); };
            img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(fuente);
        });
    }
    function preparar(ids) {
        if (!listo) listo = Promise.all(listaCompleta(ids).map(function (p) { return rasterizar(p[0], p[1], p[2]); }));
        return listo;
    }

    global.GraficosRugoso = {
        preparar: preparar,
        lienzo: function (clave) { return cache[clave] || null; },
        claves: function () { return Object.keys(cache); }
    };
})(typeof window !== "undefined" ? window : globalThis);
