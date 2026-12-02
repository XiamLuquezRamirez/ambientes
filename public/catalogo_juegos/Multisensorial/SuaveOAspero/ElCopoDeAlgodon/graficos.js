/**
 * GraficosCopo — los dibujos de «¡El Copo de Algodón!» (window.GraficosCopo): todo SVG propio rasterizado a lienzos
 * antes de montar la escena. El copo de algodón, la esponja, la toalla, el vaso medidor, la linterna, el disco
 * deslizador, las gotas, las motas de nube, la medalla y los cinco íconos de los módulos clasificadores. Las demás
 * muestras vienen de objetos.js (ObjetosTextura).
 *
 *   preparar()       → Promise: rasteriza todo una sola vez.
 *   lienzo(clave)    → canvas (con __escala) o null.   claves() → lista de claves.
 *   relieve(clase)   → canvas 256 × 256 repetible: el micro-relieve que muestra la lupa.
 */
(function (global) {
    "use strict";

    var cache = {};
    var listo = null;

    // ------------------------------------------------------------------ ayudantes SVG

    function svg(w, h, cuerpo, defs) {
        return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + " " + h + '" width="' + w + '" height="' + h + '">' +
            (defs ? "<defs>" + defs + "</defs>" : "") + cuerpo + "</svg>";
    }
    function azar(s) {
        s = (s * 2654435761) >>> 0;
        return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
    }
    function f1(n) { return (Math.round(n * 10) / 10).toString(); }
    function lin(id, c0, c1, horizontal) {
        return '<linearGradient id="' + id + '" x1="0" y1="0" x2="' + (horizontal ? 1 : 0) + '" y2="' + (horizontal ? 0 : 1) + '">' +
            '<stop offset="0" stop-color="' + c0 + '"/><stop offset="1" stop-color="' + c1 + '"/></linearGradient>';
    }
    function rad(id, c0, c1, cx, cy) {
        return '<radialGradient id="' + id + '" cx="' + (cx || 0.38) + '" cy="' + (cy || 0.32) + '" r="0.75"><stop offset="0" stop-color="' + c0 + '"/><stop offset="1" stop-color="' + c1 + '"/></radialGradient>';
    }

    // ------------------------------------------------------------------ partículas (blancas: la escena las tiñe)

    function punto() { return svg(16, 16, '<circle cx="8" cy="8" r="7" fill="#fff"/>'); }
    function chispa() {
        return svg(40, 40, '<path d="M20 0 L23 17 L40 20 L23 23 L20 40 L17 23 L0 20 L17 17 Z" fill="#fff"/>');
    }
    function estrella() {
        var p = "", i;
        for (i = 0; i < 10; i++) {
            var a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 9 : 22;
            p += (i ? "L" : "M") + f1(24 + Math.cos(a) * r) + " " + f1(24 + Math.sin(a) * r);
        }
        return svg(48, 48, '<path d="' + p + 'Z" fill="#fff" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>');
    }
    /** Grano de aserrín: astillita irregular. */
    function aserrin() {
        return svg(24, 18, '<path d="M2 9 L7 2 L17 3 L22 8 L18 15 L8 16 Z" fill="#fff"/><path d="M6 6 L15 6" stroke="#000" stroke-opacity="0.18" stroke-width="2"/>');
    }
    function hebra() {
        return svg(36, 36, '<path d="M4 30 C10 18 18 26 22 14 S30 8 32 4" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>');
    }
    function pompa() {
        return svg(40, 40, '<circle cx="20" cy="20" r="17" fill="#fff" fill-opacity="0.25" stroke="#fff" stroke-width="3"/><circle cx="14" cy="13" r="4" fill="#fff"/>');
    }
    function papelito() { return svg(12, 18, '<rect x="1" y="1" width="10" height="16" rx="2" fill="#fff"/>'); }
    function aro() { return svg(120, 120, '<circle cx="60" cy="60" r="52" fill="none" stroke="#fff" stroke-width="7"/>'); }
    function resplandor() {
        return svg(200, 200, '<circle cx="100" cy="100" r="100" fill="url(#rs)"/>',
            '<radialGradient id="rs"><stop offset="0" stop-color="#fff" stop-opacity="0.95"/><stop offset="0.45" stop-color="#fff" stop-opacity="0.35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>');
    }
    function sombraSuelo() {
        return svg(220, 60, '<ellipse cx="110" cy="30" rx="108" ry="28" fill="url(#ss)"/>',
            '<radialGradient id="ss"><stop offset="0" stop-color="#000" stop-opacity="0.45"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>');
    }

    // ------------------------------------------------------------------ taller: lupa de latón, tornillo, foco

    function lupaLaton() {
        var defs = rad("lv", "#fffdf5", "#bde0fe", 0.35, 0.3) + lin("lm", "#8b4a1e", "#5a2c0d") + lin("la", "#ffe08a", "#b7791f");
        return svg(200, 270,
            '<rect x="118" y="150" width="36" height="112" rx="16" transform="rotate(-30 136 206)" fill="url(#lm)" stroke="#3b1d08" stroke-width="5"/>' +
            '<rect x="124" y="170" width="24" height="10" rx="5" transform="rotate(-30 136 206)" fill="#ffd43b"/>' +
            '<rect x="124" y="200" width="24" height="10" rx="5" transform="rotate(-30 136 206)" fill="#ffd43b"/>' +
            '<circle cx="92" cy="92" r="84" fill="url(#la)" stroke="#7c4a03" stroke-width="6"/>' +
            '<circle cx="92" cy="92" r="66" fill="url(#lv)" fill-opacity="0.25" stroke="#7c4a03" stroke-width="4"/>' +
            '<circle cx="92" cy="92" r="76" fill="none" stroke="#fff3bf" stroke-width="3" stroke-dasharray="6 10"/>' +
            [0, 1, 2, 3].map(function (i) { var a = i * Math.PI / 2 + 0.78; return '<circle cx="' + f1(92 + Math.cos(a) * 76) + '" cy="' + f1(92 + Math.sin(a) * 76) + '" r="5" fill="#7c4a03"/>'; }).join(""),
            defs);
    }
    function tornillo() {
        return svg(30, 30, '<circle cx="15" cy="15" r="12" fill="#ced4da" stroke="#495057" stroke-width="3"/><path d="M8 15 H22" stroke="#495057" stroke-width="3" stroke-linecap="round"/>');
    }
    function foco() {
        var defs = lin("fc", "#495057", "#212529");
        return svg(120, 90, '<path d="M20 10 H100 L88 60 H32 Z" fill="url(#fc)" stroke="#111" stroke-width="4"/>' +
            '<rect x="50" y="0" width="20" height="14" rx="4" fill="#343a40"/><ellipse cx="60" cy="62" rx="30" ry="10" fill="#fff9db"/>', defs);
    }

    // ------------------------------------------------------------------ íconos de los cajones clasificadores

    function icoSuave() {
        // nube-almohadón con plumita
        return svg(120, 100,
            '<path d="M22 70 C6 70 6 46 24 44 C24 24 50 18 60 32 C70 16 98 22 96 44 C114 46 112 70 96 70 Z" fill="#fff0f6" stroke="#c2255c" stroke-width="5" stroke-linejoin="round"/>' +
            '<path d="M40 60 C54 40 74 38 86 30" fill="none" stroke="#f783ac" stroke-width="5" stroke-linecap="round"/>' +
            '<path d="M52 52 l-6 -8 M62 46 l-5 -9 M72 41 l-3 -9" stroke="#f783ac" stroke-width="3" stroke-linecap="round"/>');
    }
    function icoAspero() {
        // hoja de lija con granos y dientes de sierra
        var r = azar(7), g = "";
        for (var i = 0; i < 46; i++) g += '<circle cx="' + f1(24 + r() * 72) + '" cy="' + f1(24 + r() * 46) + '" r="' + f1(1.6 + r() * 2.2) + '" fill="' + (r() < 0.5 ? "#7c2d12" : "#fff4e6") + '"/>';
        return svg(120, 100, '<path d="M16 16 L104 16 L104 78 L96 86 L88 78 L80 86 L72 78 L64 86 L56 78 L48 86 L40 78 L32 86 L24 78 L16 86 Z" fill="#f59f00" stroke="#c2410c" stroke-width="5" stroke-linejoin="round"/>' + g);
    }
    function icoLiso() {
        // gota que resbala sobre una superficie brillante
        return svg(120, 100,
            '<rect x="10" y="62" width="100" height="22" rx="11" fill="#d0ebff" stroke="#1864ab" stroke-width="5"/>' +
            '<path d="M24 68 H96" stroke="#fff" stroke-width="5" stroke-linecap="round"/>' +
            '<path d="M60 10 C76 32 82 42 82 50 A22 22 0 0 1 38 50 C38 42 44 32 60 10 Z" fill="#74c0fc" stroke="#1864ab" stroke-width="5"/>' +
            '<path d="M50 46 C50 40 54 34 58 30" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none"/>');
    }
    function icoRugoso() {
        // montañitas con bultos
        return svg(120, 100,
            '<path d="M8 84 L28 44 L40 60 L58 22 L76 56 L88 40 L112 84 Z" fill="#c69c72" stroke="#5c3d1e" stroke-width="5" stroke-linejoin="round"/>' +
            '<circle cx="38" cy="72" r="7" fill="#8b5e34"/><circle cx="62" cy="60" r="8" fill="#8b5e34"/><circle cx="86" cy="72" r="6" fill="#8b5e34"/><circle cx="56" cy="40" r="5" fill="#8b5e34"/>');
    }
    function icoEsponjoso() {
        // cubo blando con poros, aplastado
        return svg(120, 100,
            '<path d="M14 40 Q60 26 106 40 L102 82 Q60 92 18 82 Z" fill="#ffe066" stroke="#e67700" stroke-width="5" stroke-linejoin="round"/>' +
            '<circle cx="36" cy="56" r="6" fill="#f08c00"/><circle cx="60" cy="66" r="8" fill="#f08c00"/><circle cx="84" cy="54" r="6" fill="#f08c00"/><circle cx="48" cy="76" r="4" fill="#f08c00"/><circle cx="78" cy="76" r="5" fill="#f08c00"/>' +
            '<path d="M44 18 L60 30 L76 18" fill="none" stroke="#e67700" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>');
    }

    // ------------------------------------------------------------------ muestras propias (las que no trae objetos.js)

    function esponja() {
        var r = azar(19), poros = "";
        for (var i = 0; i < 26; i++) poros += '<ellipse cx="' + f1(52 + r() * 136) + '" cy="' + f1(82 + r() * 86) + '" rx="' + f1(4 + r() * 7) + '" ry="' + f1(3 + r() * 5) + '" fill="#e67700" fill-opacity="0.75"/>';
        return svg(240, 240,
            '<path d="M40 70 Q120 52 200 70 L196 180 Q120 196 44 180 Z" fill="url(#es)" stroke="#d9480f" stroke-width="6" stroke-linejoin="round"/>' +
            '<path d="M40 70 Q120 52 200 70 L200 92 Q120 76 40 92 Z" fill="#40c057" stroke="#2b8a3e" stroke-width="5"/>' + poros,
            lin("es", "#ffe066", "#fab005"));
    }
    function almohada() {
        return svg(240, 240,
            '<path d="M30 80 Q24 56 50 58 Q120 44 190 58 Q216 56 210 80 Q222 130 210 176 Q216 200 190 194 Q120 206 50 194 Q24 200 30 176 Q18 130 30 80 Z" fill="url(#al)" stroke="#5f3dc4" stroke-width="6"/>' +
            '<path d="M70 120 Q120 104 170 120" fill="none" stroke="#b197fc" stroke-width="5" stroke-linecap="round"/>' +
            '<path d="M80 150 Q120 140 160 150" fill="none" stroke="#b197fc" stroke-width="4" stroke-linecap="round"/>',
            rad("al", "#ffffff", "#d0bfff", 0.4, 0.35));
    }

    // ------------------------------------------------------------------ propios del laboratorio de las nubes

    /** Copo de algodón: bolitas esponjadas con fibras sueltas y sombra azulada (240 × 240). */
    function copo() {
        var r = azar(5), fibras = "";
        for (var i = 0; i < 34; i++) {
            var a = r() * Math.PI * 2, d = 78 + r() * 26, x = 120 + Math.cos(a) * d, y = 124 + Math.sin(a) * d * 0.8;
            fibras += '<path d="M' + f1(x) + " " + f1(y) + " q" + f1(Math.cos(a) * 8 + 4) + " " + f1(Math.sin(a) * 8 - 4) + " " + f1(Math.cos(a) * 16) + " " + f1(Math.sin(a) * 14) + '" stroke="#e9ecef" stroke-width="2.2" fill="none" stroke-linecap="round"/>';
        }
        var bolas = [[84, 128, 50], [156, 128, 50], [120, 92, 56], [120, 152, 48], [70, 100, 34], [170, 100, 34]];
        var sombra = bolas.map(function (b) { return '<circle cx="' + b[0] + '" cy="' + (b[1] + 6) + '" r="' + b[2] + '" fill="#a5b4d6"/>'; }).join("");
        var cuerpo = bolas.map(function (b) { return '<circle cx="' + b[0] + '" cy="' + b[1] + '" r="' + b[2] + '" fill="url(#cp)"/>'; }).join("");
        var brillos = '<g fill="#fff" opacity="0.9"><circle cx="100" cy="74" r="14"/><circle cx="64" cy="92" r="8"/><circle cx="146" cy="112" r="10"/></g>';
        var pliegues = '<g stroke="#dbe4f0" stroke-width="3" fill="none" stroke-linecap="round"><path d="M70 136 q14 -10 28 0"/><path d="M128 140 q14 -10 28 0"/><path d="M104 108 q14 -10 28 0"/></g>';
        return svg(240, 240, fibras + sombra + cuerpo + pliegues + brillos, rad("cp", "#ffffff", "#e3eaf5", 0.4, 0.3));
    }
    function toalla() {
        var rayas = "";
        for (var i = 0; i < 7; i++) rayas += '<path d="M' + (46 + i * 24) + ' 66 V178" stroke="#fff" stroke-opacity="0.35" stroke-width="3"/>';
        return svg(240, 240,
            '<path d="M36 62 Q120 50 204 62 L208 184 Q120 196 32 184 Z" fill="url(#tl)" stroke="#1971c2" stroke-width="6" stroke-linejoin="round"/>' + rayas +
            '<path d="M34 156 Q120 146 206 156" stroke="#fff" stroke-width="10" fill="none"/>' +
            '<g stroke="#a5d8ff" stroke-width="3" stroke-linecap="round">' + [40, 64, 88, 112, 136, 160, 184, 200].map(function (x) { return '<path d="M' + x + ' 186 v12"/>'; }).join("") + "</g>",
            lin("tl", "#74c0fc", "#339af0"));
    }
    function gota() {
        return svg(40, 56, '<path d="M20 2 C30 18 36 28 36 36 A16 16 0 0 1 4 36 C4 28 10 18 20 2 Z" fill="#fff"/><path d="M12 34 C12 28 15 23 18 20" stroke="#000" stroke-opacity="0.15" stroke-width="3" fill="none" stroke-linecap="round"/>');
    }
    function mota() {
        return svg(48, 40, '<g fill="#fff"><circle cx="16" cy="24" r="12"/><circle cx="30" cy="22" r="13"/><circle cx="24" cy="13" r="11"/></g>');
    }
    /** Vaso medidor de vidrio con rayitas (180 × 220); el agua la dibuja la escena. */
    function vaso() {
        var marcas = "";
        for (var i = 1; i <= 5; i++) marcas += '<path d="M40 ' + (200 - i * 32) + ' h' + (i % 2 ? 26 : 16) + '" stroke="#1c7ed6" stroke-width="4" stroke-linecap="round"/>';
        return svg(180, 220,
            '<path d="M22 14 L158 14 L146 206 Q90 216 34 206 Z" fill="#e7f5ff" fill-opacity="0.35" stroke="#1971c2" stroke-width="6" stroke-linejoin="round"/>' +
            '<path d="M150 30 q22 6 18 40" stroke="#1971c2" stroke-width="6" fill="none" stroke-linecap="round"/>' +
            marcas + '<path d="M132 30 L124 190" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity="0.6"/>');
    }
    /** Linterna de laboratorio con la boca hacia arriba (140 × 200). */
    function linterna() {
        return svg(140, 200,
            '<path d="M38 18 H102 L92 70 H48 Z" fill="url(#lnc)" stroke="#212529" stroke-width="5" stroke-linejoin="round"/>' +
            '<ellipse cx="70" cy="18" rx="34" ry="10" fill="#fff9db" stroke="#212529" stroke-width="4"/>' +
            '<rect x="48" y="68" width="44" height="112" rx="14" fill="url(#lnm)" stroke="#212529" stroke-width="5"/>' +
            '<rect x="60" y="96" width="20" height="30" rx="6" fill="#fa5252" stroke="#212529" stroke-width="3"/>' +
            '<g stroke="#212529" stroke-opacity="0.35" stroke-width="3">' + [140, 152, 164].map(function (y) { return '<path d="M54 ' + y + ' h32"/>'; }).join("") + "</g>",
            lin("lnc", "#ffd43b", "#f08c00") + lin("lnm", "#4dabf7", "#1864ab", false));
    }
    /** Disco deslizador de madera con estrella (120 × 120). */
    function disco() {
        return svg(120, 120,
            '<ellipse cx="60" cy="72" rx="52" ry="30" fill="#5c3a1c"/>' +
            '<ellipse cx="60" cy="58" rx="52" ry="30" fill="url(#dc)" stroke="#5c3a1c" stroke-width="5"/>' +
            '<path d="M60 40 L65 52 L78 53 L68 61 L72 74 L60 67 L48 74 L52 61 L42 53 L55 52 Z" fill="#ffd43b" stroke="#e67700" stroke-width="3" stroke-linejoin="round"/>',
            rad("dc", "#ffd8a8", "#d9480f", 0.4, 0.3));
    }
    /** Medalla de nube dorada (240 × 240). */
    function medallaNube() {
        var p = "";
        for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 24 : 54; p += (i ? " L" : "M") + f1(120 + Math.cos(a) * rr) + " " + f1(104 + Math.sin(a) * rr); }
        return svg(240, 240,
            '<circle cx="120" cy="124" r="104" fill="#1b2a4a" opacity="0.35"/>' +
            '<circle cx="120" cy="118" r="104" fill="url(#mn)" stroke="#b35900" stroke-width="8"/>' +
            '<g fill="#fff" opacity="0.95"><circle cx="78" cy="166" r="22"/><circle cx="104" cy="160" r="26"/><circle cx="136" cy="162" r="24"/><circle cx="162" cy="168" r="20"/></g>' +
            '<path d="' + p + ' Z" fill="#fff3bf" stroke="#e67700" stroke-width="6" stroke-linejoin="round"/>' +
            '<path d="M58 74 Q 90 40 140 38" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" opacity="0.7"/>',
            rad("mn", "#ffe8b0", "#f59f00"));
    }

    // ------------------------------------------------------------------ hoja de lija, bandeja, bloque, medalla y herramientas

    function lijaHoja() {
        var r = azar(41);
        var defs = lin("lh", "#d08f4f", "#8c5220") + lin("lhr", "#fff4de", "#e2c79c") + rad("lhl", "#ffd9a8", "#d08f4f", 0.3, 0.25);
        // borde ondulado: recorre el rectángulo con pequeñas ondas
        var p = "";
        var borde = function (x0, y0, x1, y1, n, amp, fase) {
            for (var i = 0; i <= n; i++) {
                var u = i / n, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u;
                var nx = -(y1 - y0), ny = x1 - x0, l = Math.sqrt(nx * nx + ny * ny) || 1;
                var o = Math.sin(u * Math.PI * n * 0.5 + fase) * amp;
                p += (p ? " L" : "M") + f1(x + nx / l * o) + " " + f1(y + ny / l * o);
            }
        };
        borde(26, 30, 274, 24, 14, 2.6, 0);
        borde(274, 24, 280, 160, 8, 2.4, 1);
        borde(280, 160, 236, 208, 4, 1.6, 2);
        borde(236, 208, 22, 204, 14, 2.6, 0.5);
        borde(22, 204, 26, 30, 10, 2.4, 1.5);
        var c = '<ellipse cx="152" cy="216" rx="128" ry="12" fill="#2b1a0e" opacity="0.3"/>';
        c += '<path d="' + p + ' Z" fill="#5a300e" transform="translate(3 5)" opacity="0.55"/>';
        c += '<path d="' + p + ' Z" fill="url(#lh)" stroke="#5a300e" stroke-width="4" stroke-linejoin="round"/>';
        c += '<path d="' + p + ' Z" fill="url(#lhl)" opacity="0.45"/>';
        // granos: sombra abajo-derecha, cuerpo y brillo arriba-izquierda
        var tonos = ["#6e3d14", "#a7652b", "#8a4f1d", "#c7874a", "#5a300e", "#e2a868"];
        for (var i = 0; i < 760; i++) {
            var x = 32 + r() * 240, y = 34 + r() * 166;
            if (x > 236 && y > 158) continue;
            var s = 0.8 + Math.pow(r(), 2.2) * 3.6;
            c += '<circle cx="' + f1(x + s * 0.45) + '" cy="' + f1(y + s * 0.5) + '" r="' + f1(s) + '" fill="#3d1f08" opacity="0.45"/>';
            c += '<circle cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + f1(s) + '" fill="' + tonos[i % tonos.length] + '"/>';
            if (s > 1.6 || i % 4 === 0) c += '<circle cx="' + f1(x - s * 0.35) + '" cy="' + f1(y - s * 0.4) + '" r="' + f1(Math.max(0.5, s * 0.38)) + '" fill="#fff3dc" opacity="0.85"/>';
        }
        // destellos de mineral (granos que brillan)
        for (var k = 0; k < 26; k++) c += '<circle cx="' + f1(40 + r() * 220) + '" cy="' + f1(40 + r() * 150) + '" r="1.4" fill="#fffbe6"/>';
        // esquina doblada: revés de papel
        c += '<path d="M236 208 L280 160 Q 250 168 244 180 Q 238 192 236 208 Z" fill="url(#lhr)" stroke="#a8864e" stroke-width="3"/>';
        c += '<path d="M244 196 L268 170" stroke="#c9a56b" stroke-width="2" opacity="0.7"/>';
        c += '<text x="70" y="196" font-family="Arial" font-weight="bold" font-size="13" fill="#fff4de" opacity="0.55">GRANO 80</text>';
        return svg(300, 230, c, defs);
    }

    /** Bandeja metálica de fricción que va sobre la plataforma (380 × 90). */
    function bandejaMetal() {
        var defs = lin("bm", "#f1f3f5", "#868e96") + lin("bm2", "#ced4da", "#495057");
        var c = '<ellipse cx="190" cy="70" rx="186" ry="18" fill="#1b1650" opacity="0.4"/>';
        c += '<path d="M14 40 L366 40 L352 70 L28 70 Z" fill="url(#bm2)" stroke="#343a40" stroke-width="4" stroke-linejoin="round"/>';
        c += '<rect x="8" y="22" width="364" height="22" rx="10" fill="url(#bm)" stroke="#343a40" stroke-width="4"/>';
        c += '<path d="M24 29 L356 29" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.8"/>';
        [40, 120, 260, 340].forEach(function (x) { c += '<circle cx="' + x + '" cy="56" r="5" fill="#adb5bd" stroke="#343a40" stroke-width="2"/>'; });
        c += '<rect x="150" y="48" width="80" height="14" rx="5" fill="#212529"/><rect x="156" y="51" width="68" height="8" rx="3" fill="#69db7c"/>';
        return svg(380, 90, c, defs);
    }

    /** Bloque de madera para pulir (280 × 150): áspero (astillas, fibras levantadas) o pulido (brillo, vetas limpias). */
    function bloque(pulido) {
        var r = azar(pulido ? 3 : 3);
        var defs = lin("bq" + (pulido ? "p" : "a"), pulido ? "#f6c789" : "#c48a52", pulido ? "#d08a3e" : "#8a5a2b") + lin("bqc", "#a8692d", "#6b3f16");
        var c = '<ellipse cx="140" cy="140" rx="132" ry="10" fill="#2b1a0e" opacity="0.3"/>';
        c += '<path d="M16 40 L44 16 L270 16 L270 108 L242 134 L16 134 Z" fill="url(#bqc)" stroke="#4a2a0c" stroke-width="4" stroke-linejoin="round"/>';
        c += '<path d="M16 40 L44 16 L270 16 L242 40 Z" fill="' + (pulido ? "#ffe1b3" : "#d9a46c") + '" stroke="#4a2a0c" stroke-width="4" stroke-linejoin="round"/>';
        c += '<rect x="16" y="40" width="226" height="94" fill="url(#bq' + (pulido ? "p" : "a") + ')" stroke="#4a2a0c" stroke-width="4"/>';
        // vetas
        c += '<g fill="none" stroke="' + (pulido ? "#b06a26" : "#6b3f16") + '" stroke-width="' + (pulido ? 2.5 : 3) + '" opacity="' + (pulido ? 0.55 : 0.6) + '" stroke-linecap="round">';
        for (var i = 0; i < 6; i++) {
            var y = 52 + i * 14;
            c += '<path d="M22 ' + y + ' Q 80 ' + f1(y - 6 + r() * 12) + " 130 " + y + " T 238 " + f1(y + (r() - 0.5) * 8) + '"/>';
        }
        c += "</g>";
        if (pulido) {
            c += '<path d="M30 54 L230 54" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity="0.55"/>';
            c += '<path d="M40 70 L150 70" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.45"/>';
            c += '<ellipse cx="190" cy="98" rx="30" ry="8" fill="#fff" opacity="0.25"/>';
        } else {
            // astillas y fibras levantadas
            c += '<g stroke="#4a2a0c" stroke-width="2.4" stroke-linecap="round" fill="#e8b47a">';
            for (var k = 0; k < 26; k++) {
                var x = 24 + r() * 210, yy = 46 + r() * 82, l = 6 + r() * 10, a = -0.6 + (r() - 0.5) * 0.8;
                c += '<path d="M' + f1(x) + " " + f1(yy) + " L" + f1(x + Math.cos(a) * l) + " " + f1(yy + Math.sin(a) * l) + " L" + f1(x + 3) + " " + f1(yy + 2) + ' Z"/>';
            }
            c += "</g>";
            c += '<g fill="#5a300e" opacity="0.55">';
            for (var j = 0; j < 70; j++) c += '<circle cx="' + f1(22 + r() * 216) + '" cy="' + f1(44 + r() * 86) + '" r="' + f1(0.8 + r() * 1.6) + '"/>';
            c += "</g>";
        }
        return svg(280, 150, c, defs);
    }

    /** Medalla de madera para la cinemática (240 × 240): sin pulir o pulida con su estrella dorada. */
    function medalla(pulida) {
        var r = azar(19);
        var defs = rad("md" + (pulida ? "p" : "a"), pulida ? "#ffe8b0" : "#c99560", pulida ? "#d9893a" : "#7d4f24");
        var c = '<circle cx="120" cy="124" r="104" fill="#3b1f08" opacity="0.35"/>';
        c += '<circle cx="120" cy="118" r="104" fill="url(#md' + (pulida ? "p" : "a") + ')" stroke="#4a2a0c" stroke-width="8"/>';
        c += '<circle cx="120" cy="118" r="80" fill="none" stroke="' + (pulida ? "#fff3bf" : "#6b3f16") + '" stroke-width="5" stroke-dasharray="' + (pulida ? "0" : "6 8") + '" opacity="0.8"/>';
        var p = "";
        for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 26 : 58; p += (i ? " L" : "M") + f1(120 + Math.cos(a) * rr) + " " + f1(118 + Math.sin(a) * rr); }
        if (pulida) {
            c += '<path d="' + p + ' Z" fill="#ffd43b" stroke="#e67700" stroke-width="6" stroke-linejoin="round"/>';
            c += '<path d="M60 74 Q 90 40 140 38" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" opacity="0.7"/>';
        } else {
            c += '<path d="' + p + ' Z" fill="#8a5a2b" stroke="#5a300e" stroke-width="5" stroke-linejoin="round" opacity="0.7"/>';
            c += '<g stroke="#4a2a0c" stroke-width="2.4" stroke-linecap="round" fill="#e0a868">';
            for (var k = 0; k < 30; k++) {
                var ang = r() * Math.PI * 2, rad0 = 20 + r() * 76, x = 120 + Math.cos(ang) * rad0, y = 118 + Math.sin(ang) * rad0;
                c += '<path d="M' + f1(x) + " " + f1(y) + " l" + f1(6 + r() * 6) + " " + f1(-4 - r() * 5) + ' l-3 6 Z"/>';
            }
            c += "</g>";
        }
        return svg(240, 240, c, defs);
    }

    /** Cinta de la medalla (160 × 120). */
    function cintaMedalla() {
        return svg(160, 120, '<path d="M20 0 L70 0 L96 110 L72 96 L52 118 Z" fill="#e64980" stroke="#a61e4d" stroke-width="4" stroke-linejoin="round"/><path d="M140 0 L90 0 L64 110 L88 96 L108 118 Z" fill="#4dabf7" stroke="#1864ab" stroke-width="4" stroke-linejoin="round"/>');
    }

    /** Palanca de la rampa: perilla roja con brillo (120 × 120). */
    function palanca() {
        var defs = rad("pl", "#ffa8a8", "#e03131");
        return svg(120, 120, '<circle cx="60" cy="64" r="44" fill="#7a1212" opacity="0.35"/><circle cx="60" cy="58" r="44" fill="url(#pl)" stroke="#a61e1e" stroke-width="7"/><ellipse cx="46" cy="42" rx="16" ry="10" fill="#fff" opacity="0.7"/><path d="M60 34 L60 82 M46 68 L60 82 L74 68" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>', defs);
    }

    /** Rueda de fricción con manivela (260 × 260, centro 130,130; la perilla de la manivela la dibuja aparte). */
    function rueda() {
        var defs = rad("ru", "#dee2e6", "#868e96", 0.4, 0.35) + rad("rb", "#c9a27e", "#8a5228", 0.45, 0.4);
        var c = '<circle cx="130" cy="130" r="118" fill="#212529"/>';
        c += '<circle cx="130" cy="130" r="110" fill="url(#rb)" stroke="#5c3d1e" stroke-width="5"/>';
        var r = azar(23);
        c += '<g fill="#5c3d1e" opacity="0.7">';
        for (var i = 0; i < 160; i++) { var a = r() * Math.PI * 2, d = 84 + r() * 24; c += '<circle cx="' + f1(130 + Math.cos(a) * d) + '" cy="' + f1(130 + Math.sin(a) * d) + '" r="' + f1(1 + r() * 2) + '"/>'; }
        c += "</g>";
        c += '<circle cx="130" cy="130" r="80" fill="url(#ru)" stroke="#495057" stroke-width="6"/>';
        for (var k = 0; k < 6; k++) { var b = k * Math.PI / 3; c += '<path d="M' + f1(130 + Math.cos(b) * 22) + " " + f1(130 + Math.sin(b) * 22) + " L" + f1(130 + Math.cos(b) * 74) + " " + f1(130 + Math.sin(b) * 74) + '" stroke="#495057" stroke-width="12" stroke-linecap="round"/>'; }
        c += '<circle cx="130" cy="130" r="24" fill="#7048e8" stroke="#3b2a8a" stroke-width="6"/><circle cx="122" cy="122" r="7" fill="#fff" opacity="0.7"/>';
        c += '<path d="M60 60 Q 90 34 130 30" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity="0.45"/>';
        return svg(260, 260, c, defs);
    }

    /** Perilla amarilla de la manivela (90 × 90). */
    function manivela() {
        var defs = rad("mv", "#fff3bf", "#f59f00");
        return svg(90, 90, '<circle cx="45" cy="48" r="34" fill="#7a4b00" opacity="0.35"/><circle cx="45" cy="44" r="34" fill="url(#mv)" stroke="#b35c00" stroke-width="6"/><ellipse cx="36" cy="32" rx="11" ry="7" fill="#fff" opacity="0.8"/>', defs);
    }

    /** Caja misteriosa (300 × 260): cuerpo con signos de pregunta, agujero con flecos y ventanita redonda. */
    function caja() {
        var defs = lin("cj", "#9775fa", "#5f3dc4") + lin("cjt", "#b197fc", "#7048e8");
        var c = '<ellipse cx="150" cy="246" rx="136" ry="12" fill="#1b1650" opacity="0.4"/>';
        c += '<rect x="20" y="56" width="260" height="186" rx="22" fill="url(#cj)" stroke="#2b1f6e" stroke-width="6"/>';
        c += '<path d="M20 56 L52 22 L248 22 L280 56 Z" fill="url(#cjt)" stroke="#2b1f6e" stroke-width="6" stroke-linejoin="round"/>';
        c += '<path d="M40 80 L40 220" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity="0.25"/>';
        // agujero con flecos de tela
        c += '<ellipse cx="150" cy="136" rx="64" ry="46" fill="#120c33" stroke="#ffd43b" stroke-width="7"/>';
        c += '<g fill="#f783ac" stroke="#a61e4d" stroke-width="2">';
        for (var i = 0; i < 9; i++) { var x = 96 + i * 13.5; c += '<path d="M' + f1(x) + " 100 L" + f1(x + 12) + " 100 L" + f1(x + 6) + ' 128 Z"/>'; }
        c += "</g>";
        // signos de pregunta y ventanita
        c += '<text x="44" y="226" font-family="Arial" font-weight="bold" font-size="40" fill="#ffd43b" stroke="#2b1f6e" stroke-width="3">?</text>';
        c += '<text x="236" y="112" font-family="Arial" font-weight="bold" font-size="34" fill="#ffd43b" stroke="#2b1f6e" stroke-width="3">?</text>';
        c += '<circle cx="230" cy="196" r="26" fill="#0b1033" stroke="#66d9e8" stroke-width="6"/><path d="M216 186 Q 224 178 234 180" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.6"/>';
        return svg(300, 260, c, defs);
    }

    /** Tapa de la caja (300 × 70) que sale volando al acertar. */
    function tapaCaja() {
        var defs = lin("tc", "#d0bfff", "#7048e8");
        return svg(300, 70, '<path d="M14 60 L48 10 L252 10 L286 60 Z" fill="url(#tc)" stroke="#2b1f6e" stroke-width="6" stroke-linejoin="round"/><rect x="128" y="0" width="44" height="16" rx="6" fill="#ffd43b" stroke="#2b1f6e" stroke-width="4"/>', defs);
    }

    /** Guante sensor robótico (160 × 180): mano abierta con luces en la punta de los dedos. */
    function guante() {
        var defs = lin("gt", "#e7f5ff", "#74c0fc") + lin("gp", "#748ffc", "#3b5bdb");
        var c = '<rect x="46" y="118" width="68" height="56" rx="16" fill="url(#gp)" stroke="#1c2f8a" stroke-width="5"/>';
        c += '<rect x="30" y="62" width="100" height="72" rx="30" fill="url(#gt)" stroke="#1864ab" stroke-width="5"/>';
        [[38, 18, 40], [62, 6, 44], [86, 8, 42], [108, 22, 36]].forEach(function (d) {
            c += '<rect x="' + d[0] + '" y="' + d[1] + '" width="20" height="' + (d[2] + 30) + '" rx="10" fill="url(#gt)" stroke="#1864ab" stroke-width="5"/>';
            c += '<circle cx="' + (d[0] + 10) + '" cy="' + (d[1] + 10) + '" r="5" fill="#69db7c"/>';
        });
        c += '<rect x="6" y="84" width="40" height="22" rx="11" fill="url(#gt)" stroke="#1864ab" stroke-width="5" transform="rotate(-30 26 95)"/>';
        c += '<circle cx="80" cy="146" r="9" fill="#ffd43b" stroke="#1c2f8a" stroke-width="3"/>';
        return svg(160, 180, c, defs);
    }


    // ------------------------------------------------------------------ micro-relieve (lo que amplía la lupa)

    var relieves = {};
    function relieve(clase) {
        if (relieves[clase]) return relieves[clase];
        if (typeof document === "undefined") return null;
        var cv = document.createElement("canvas");
        cv.width = cv.height = 256;
        var g = cv.getContext("2d"), r = azar(clase.charCodeAt(0) * 31 + clase.length), i;
        g.lineCap = "round";
        if (clase === "aspero") {
            // granos abrasivos con su sombra y su brillo: picos que raspan
            for (i = 0; i < 520; i++) {
                var x = r() * 256, y = r() * 256, s = 1.5 + r() * 3.5;
                g.fillStyle = "rgba(60,30,8,0.55)"; g.beginPath(); g.arc(x + s * 0.5, y + s * 0.6, s, 0, Math.PI * 2); g.fill();
                g.fillStyle = r() < 0.6 ? "rgba(214,150,80,0.95)" : "rgba(255,240,210,0.95)"; g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s, y + s * 0.6); g.lineTo(x - s, y + s * 0.7); g.closePath(); g.fill();
            }
        } else if (clase === "suave") {
            for (i = 0; i < 140; i++) {
                var hx = r() * 256, hy = r() * 256, l = 14 + r() * 24, a = r() * Math.PI * 2;
                g.strokeStyle = "rgba(255," + Math.round(200 + r() * 55) + ",235," + (0.45 + r() * 0.5) + ")"; g.lineWidth = 1 + r() * 2;
                g.beginPath(); g.moveTo(hx, hy); g.bezierCurveTo(hx + Math.cos(a) * l * 0.3 + 5, hy + Math.sin(a) * l * 0.3 - 5, hx + Math.cos(a) * l * 0.7 - 5, hy + Math.sin(a) * l * 0.7 + 5, hx + Math.cos(a) * l, hy + Math.sin(a) * l); g.stroke();
            }
        } else if (clase === "liso") {
            var gr = g.createLinearGradient(0, 0, 256, 256);
            gr.addColorStop(0, "rgba(208,235,255,0.3)"); gr.addColorStop(0.5, "rgba(255,255,255,0.7)"); gr.addColorStop(1, "rgba(165,216,255,0.3)");
            g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
            g.strokeStyle = "rgba(255,255,255,0.9)"; g.lineWidth = 10;
            g.beginPath(); g.moveTo(30, 256); g.lineTo(256, 30); g.stroke();
            g.lineWidth = 4; g.beginPath(); g.moveTo(-10, 150); g.lineTo(150, -10); g.stroke();
        } else if (clase === "rugoso") {
            for (i = 0; i < 26; i++) {
                var bx = r() * 256, by = r() * 256, br = 12 + r() * 22;
                var gb = g.createRadialGradient(bx - br * 0.35, by - br * 0.35, 1, bx, by, br);
                gb.addColorStop(0, "rgba(240,215,180,0.95)"); gb.addColorStop(0.7, "rgba(140,95,55,0.7)"); gb.addColorStop(1, "rgba(70,45,20,0)");
                g.fillStyle = gb; g.beginPath(); g.arc(bx, by, br, 0, Math.PI * 2); g.fill();
            }
            g.strokeStyle = "rgba(60,35,12,0.7)"; g.lineWidth = 3;
            for (i = 0; i < 16; i++) { var gx = r() * 256, gy = r() * 256; g.beginPath(); g.moveTo(gx, gy); g.quadraticCurveTo(gx + 20, gy + (r() - 0.5) * 40, gx + 46, gy + (r() - 0.5) * 20); g.stroke(); }
        } else {
            for (i = 0; i < 55; i++) {
                var px = r() * 256, py = r() * 256, pr = 5 + r() * 12;
                g.fillStyle = "rgba(230,119,0,0.6)"; g.beginPath(); g.ellipse(px, py, pr, pr * (0.55 + r() * 0.4), r() * 3, 0, Math.PI * 2); g.fill();
                g.strokeStyle = "rgba(255,249,219,0.85)"; g.lineWidth = 2; g.stroke();
            }
        }
        relieves[clase] = cv;
        return cv;
    }

    // ------------------------------------------------------------------ lista y rasterizado

    function lista() {
        return [
            ["punto", punto(), 1], ["chispa", chispa(), 1], ["estrella", estrella(), 1], ["hebra", hebra(), 1],
            ["pompa", pompa(), 1], ["papelito", papelito(), 1], ["aro", aro(), 1], ["aserrin", aserrin(), 1],
            ["resplandor", resplandor(), 1], ["sombraSuelo", sombraSuelo(), 1], ["gota", gota(), 1], ["mota", mota(), 1],
            ["icoSuave", icoSuave(), 1.4], ["icoAspero", icoAspero(), 1.4], ["icoLiso", icoLiso(), 1.4],
            ["icoRugoso", icoRugoso(), 1.4], ["icoEsponjoso", icoEsponjoso(), 1.4],
            ["obj-algodon", copo(), 1.4], ["obj-esponja", esponja(), 1.4], ["obj-almohada", almohada(), 1.4], ["obj-toalla", toalla(), 1.4],
            ["vaso", vaso(), 1.3], ["linterna", linterna(), 1.3], ["disco", disco(), 1.3],
            ["medallaNube", medallaNube(), 1.5], ["cintaMedalla", cintaMedalla(), 1.4]
        ];
    }

    /** Muestras que trae objetos.js (las mismas de «Encuentra la textura»). */
    var DE_OBJETOS = ["pluma", "pompon", "conejo", "lana", "malvavisco", "corteza", "estropajo", "pina", "rallador", "seda", "nuez", "cantoBlanco", "cuchara", "globo", "manzana", "piedraPomez", "lija"];

    function listaCompleta() {
        var otros = (global.ObjetosTextura && global.ObjetosTextura.lista ? global.ObjetosTextura.lista() : [])
            .filter(function (p) { return DE_OBJETOS.indexOf(p[0]) >= 0; })
            .map(function (p) { return ["obj-" + p[0], p[1], 1.4]; });
        return lista().concat(otros);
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
            img.onerror = function () { console.warn("[GraficosCopo] no se pudo dibujar", clave); resolve(false); };
            img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(fuente);
        });
    }

    function preparar() {
        if (!listo) listo = Promise.all(listaCompleta().map(function (p) { return rasterizar(p[0], p[1], p[2]); }));
        return listo;
    }

    var api = {
        preparar: preparar,
        lienzo: function (clave) { return cache[clave] || null; },
        claves: function () { return Object.keys(cache); },
        relieve: relieve,
        fuentes: lista
    };
    global.GraficosCopo = api;
})(typeof window !== "undefined" ? window : globalThis);
