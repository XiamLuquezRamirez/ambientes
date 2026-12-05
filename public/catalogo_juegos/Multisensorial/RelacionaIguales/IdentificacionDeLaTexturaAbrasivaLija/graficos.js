/**
 * GraficosPareja — dibujos propios de «Identificación de la Textura Abrasiva (lija)» (window.GraficosPareja): SVG
 * rasterizado una vez antes de montar la escena. Los objetos vienen del inventario común
 * (../../SuaveOAspero/comun/inventario-texturas.js); aquí van los que no están en él (papel bond, sobre de papel café,
 * almohadilla de seda y plástico de burbujas), Granito el ayudante (clave «mota»), la insignia-frasco y las partículas.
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

    /** Hoja de papel bond: plana como la lija, blanca y lisa, con renglones tenues y una esquina doblada. */
    function papelBond() {
        return de160('<g transform="rotate(-6 80 80)">' +
            '<path d="M26 24 L106 24 L132 50 L132 134 L26 134 Z" fill="url(#pbA)" stroke="#868e96" stroke-width="4" stroke-linejoin="round"/>' +
            '<g stroke="#a5d8ff" stroke-width="2.4" stroke-linecap="round"><path d="M38 60 H120 M38 76 H120 M38 92 H120 M38 108 H120 M38 124 H104"/></g>' +
            '<path d="M48 40 V128" stroke="#ffa8a8" stroke-width="2.4"/>' +
            '<path d="M106 24 L106 50 L132 50 Z" fill="#dee2e6" stroke="#868e96" stroke-width="3.5" stroke-linejoin="round"/>' +
            '<path d="M32 32 L32 126" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.9"/></g>',
            lin("pbA", "#ffffff", "#e9ecef"));
    }
    /** Sobre de papel café (kraft): del color de la lija, pero liso, con su solapa y un sello. */
    function papelKraft() {
        return de160('<g transform="rotate(5 80 80)">' +
            '<rect x="20" y="40" width="120" height="84" rx="6" fill="url(#pkA)" stroke="#8a5a2b" stroke-width="4"/>' +
            '<path d="M20 44 L80 88 L140 44" fill="#e0b27a" stroke="#8a5a2b" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M20 120 L66 82 M140 120 L94 82" stroke="#a87442" stroke-width="3" opacity="0.6"/>' +
            '<circle cx="80" cy="88" r="9" fill="#e03131" stroke="#a61e1e" stroke-width="3"/>' +
            '<path d="M28 52 L28 114" stroke="#fff3e0" stroke-width="5" stroke-linecap="round" opacity="0.75"/></g>',
            lin("pkA", "#f0c890", "#cf9a5e"));
    }
    /** Almohadilla de seda: cojincito brillante con cuatro botones en las puntas. */
    function almohadillaSeda() {
        return de160('<path d="M30 46 C50 38 110 38 130 46 C140 70 140 92 130 116 C110 124 50 124 30 116 C20 92 20 70 30 46 Z" fill="url(#as)" stroke="#9c36b5" stroke-width="4" stroke-linejoin="round"/>' +
            '<circle cx="30" cy="46" r="6" fill="#9c36b5"/><circle cx="130" cy="46" r="6" fill="#9c36b5"/><circle cx="30" cy="116" r="6" fill="#9c36b5"/><circle cx="130" cy="116" r="6" fill="#9c36b5"/>' +
            '<path d="M58 80 C 70 74 90 74 102 80" stroke="#ae3ec9" stroke-width="2.5" fill="none" opacity="0.5"/>' +
            '<path d="M46 64 C70 56 96 58 116 66" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity="0.8"/>',
            '<linearGradient id="as" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3d9fa"/><stop offset="0.45" stop-color="#da77f2"/><stop offset="0.6" stop-color="#f8f0fc"/><stop offset="1" stop-color="#be4bdb"/></linearGradient>');
    }
    /** Plástico de burbujas: lámina transparente azulada con filas de burbujitas redondas y brillos. */
    function plasticoBurbujas() {
        var b = "";
        for (var f = 0; f < 5; f++) for (var c = 0; c < 6; c++) {
            var x = 36 + c * 18 + (f % 2) * 9, y = 50 + f * 17;
            if (x > 128) continue;
            b += '<circle cx="' + x + '" cy="' + y + '" r="7.4" fill="#e7f5ff" fill-opacity="0.75" stroke="#74c0fc" stroke-width="2"/>' +
                '<path d="M' + (x - 3.5) + " " + (y - 2) + ' q 1.5 -3.5 5 -3.5" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round"/>';
        }
        return de160('<g transform="rotate(-5 80 80)"><path d="M24 38 L136 34 L138 132 L26 136 Z" fill="#d0ebff" fill-opacity="0.55" stroke="#4dabf7" stroke-width="4" stroke-linejoin="round"/>' + b +
            '<path d="M120 36 C 126 46 132 48 137 46" stroke="#4dabf7" stroke-width="3" fill="none"/></g>');
    }

    // ------------------------------------------------------------------ Granito, insignia

    /** Granito: un cuadrito de lija con gafas de laboratorio, bata y botas (≈160 px). */
    function mota() {
        var g = "", r = 3;
        for (var i = 0; i < 90; i++) { r = (r * 9301 + 49297) % 233280; var x = 38 + (r / 233280) * 84; r = (r * 9301 + 49297) % 233280; var y = 22 + (r / 233280) * 66; g += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (1 + (i % 3) * 0.5).toFixed(1) + '" fill="' + (i % 4 === 0 ? "#fff3db" : i % 2 ? "#8a4f1d" : "#b5763a") + '"/>'; }
        var c = '<ellipse cx="80" cy="152" rx="40" ry="6" fill="#000" opacity="0.16"/>' +
            '<path d="M60 128 L 60 146 M100 128 L 100 146" stroke="#868e96" stroke-width="7" stroke-linecap="round"/>' +
            '<ellipse cx="58" cy="148" rx="11" ry="5" fill="#e8590c"/><ellipse cx="102" cy="148" rx="11" ry="5" fill="#e8590c"/>' +
            '<path d="M50 96 L 110 96 L 116 132 L 44 132 Z" fill="#f8f9fa" stroke="#adb5bd" stroke-width="3" stroke-linejoin="round"/>' +
            '<path d="M80 98 L80 130" stroke="#ced4da" stroke-width="2"/><circle cx="72" cy="110" r="2.4" fill="#e8590c"/><circle cx="72" cy="122" r="2.4" fill="#e8590c"/>' +
            '<path d="M44 104 L 30 118 M116 104 L 130 118" stroke="#c98548" stroke-width="7" stroke-linecap="round"/>' +
            '<rect x="34" y="16" width="92" height="80" rx="12" fill="url(#gr)" stroke="#7a4718" stroke-width="4"/>' + g +
            '<path d="M38 40 C 56 34 104 34 122 40" stroke="#495057" stroke-width="4" fill="none"/>' +
            '<circle cx="64" cy="52" r="13" fill="#e3fafc" stroke="#0b7285" stroke-width="4"/><circle cx="96" cy="52" r="13" fill="#e3fafc" stroke="#0b7285" stroke-width="4"/>' +
            '<path d="M77 52 L 83 52" stroke="#0b7285" stroke-width="4"/>' +
            '<ellipse cx="64" cy="54" rx="5" ry="6" fill="#212529"/><ellipse cx="96" cy="54" rx="5" ry="6" fill="#212529"/>' +
            '<circle cx="66" cy="51" r="2" fill="#fff"/><circle cx="98" cy="51" r="2" fill="#fff"/>' +
            '<path d="M70 76 C 75 82 85 82 90 76" stroke="#5a300e" stroke-width="3.5" fill="none" stroke-linecap="round"/>' +
            '<ellipse cx="50" cy="72" rx="6" ry="3.5" fill="#ff8787" opacity="0.6"/><ellipse cx="110" cy="72" rx="6" ry="3.5" fill="#ff8787" opacity="0.6"/>';
        return svg(160, 160, c, lin("gr", "#f0c48a", "#c98548"));
    }
    /** Insignia: frasquito de muestras con granitos de lija dentro y tapa dorada. */
    function insignia() {
        var g = "";
        [[48, 78], [56, 84], [64, 76], [72, 82], [52, 70], [68, 88], [60, 90], [74, 72], [46, 86]].forEach(function (p, i) { g += '<path d="M' + p[0] + " " + p[1] + ' l4 -3 l4 3 l-2 4 l-5 0 z" fill="' + (i % 2 ? "#8a4f1d" : "#c98548") + '"/>'; });
        return svg(120, 120, '<circle cx="60" cy="60" r="56" fill="url(#ig)" stroke="#e67700" stroke-width="5"/>' +
            '<rect x="38" y="36" width="44" height="58" rx="10" fill="#fff4e6" fill-opacity="0.8" stroke="#a0522d" stroke-width="3"/>' +
            '<rect x="40" y="26" width="40" height="12" rx="4" fill="#fcc419" stroke="#e67700" stroke-width="3"/>' + g +
            '<path d="M44 44 L 44 84" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.8"/>', rad("ig", "#fff4e6", "#ffa94d"));
    }

    // ------------------------------------------------------------------ lista y rasterizado

    function lista() {
        return [
            ["punto", punto(), 1], ["chispa", chispa(), 1], ["estrellita", estrellita(), 1], ["aro", aro(), 1], ["burbuja", burbuja(), 1],
            ["resplandor", resplandor(), 1], ["sombra", sombra(), 1], ["brillo", brillo(), 1], ["confeti", confeti(), 1],
            ["grano", grano(), 1], ["pelusa", pelusa(), 1], ["hilacha", hilacha(), 1], ["gota", gota(), 1.4],
            ["obj-papelBond", papelBond(), 2], ["obj-papelKraft", papelKraft(), 2], ["obj-almohadillaSeda", almohadillaSeda(), 2],
            ["obj-plasticoBurbujas", plasticoBurbujas(), 2],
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
