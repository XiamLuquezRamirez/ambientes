/**
 * GraficosLiso — dibujos propios de «¡Deslizamiento en el Módulo Liso!» (window.GraficosLiso): SVG rasterizado una vez
 * antes de montar la escena. Los objetos vienen del inventario común (../../SuaveOAspero/comun/inventario-texturas.js);
 * aquí van el vidrio (no está en el inventario), Lumi la gota patinadora, su calzado, los sellos, el guante escáner,
 * la canica de prueba, la estrella y las partículas.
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
    function flor() {
        var p = "";
        for (var i = 0; i < 5; i++) { var a = i * 72 * Math.PI / 180; p += '<circle cx="' + (20 + Math.cos(a) * 9).toFixed(1) + '" cy="' + (20 + Math.sin(a) * 9).toFixed(1) + '" r="7" fill="#fff"/>'; }
        return svg(40, 40, p + '<circle cx="20" cy="20" r="6" fill="#ffd43b"/>');
    }

    // ------------------------------------------------------------------ objetos y personajes propios

    /** Vidrio: una lámina de cristal transparente con su canto azulado y reflejos (no está en el inventario). */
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

    /** Lumi, la gota patinadora: gota de agua con brillo, ojos grandes y mejillas. Los pies van aparte (calzado). */
    function lumi() {
        var c = '<path d="M60 6 C 60 6 18 60 18 92 C 18 118 36 136 60 136 C 84 136 102 118 102 92 C 102 60 60 6 60 6 Z" fill="url(#lmA)" stroke="#1971c2" stroke-width="4"/>' +
            '<path d="M42 50 C 34 64 30 76 30 88" stroke="#ffffff" stroke-width="7" stroke-linecap="round" fill="none" opacity="0.8"/>' +
            '<circle cx="36" cy="102" r="4" fill="#ffffff" opacity="0.8"/>' +
            '<ellipse cx="46" cy="90" rx="9" ry="11" fill="#ffffff"/><ellipse cx="74" cy="90" rx="9" ry="11" fill="#ffffff"/>' +
            '<circle cx="48" cy="92" r="6" fill="#1c3a5e"/><circle cx="76" cy="92" r="6" fill="#1c3a5e"/>' +
            '<circle cx="50" cy="89" r="2.4" fill="#fff"/><circle cx="78" cy="89" r="2.4" fill="#fff"/>' +
            '<ellipse cx="36" cy="110" rx="7" ry="4" fill="#f783ac" opacity="0.7"/><ellipse cx="84" cy="110" rx="7" ry="4" fill="#f783ac" opacity="0.7"/>' +
            '<path d="M50 112 Q 60 122 70 112" stroke="#1c3a5e" stroke-width="4" stroke-linecap="round" fill="none"/>';
        return svg(120, 140, c, rad("lmA", "#e7f5ff", "#4dabf7", 0.4, 0.35));
    }
    function patines() {
        var uno = function (x) {
            return '<path d="M' + x + ' 6 h26 v14 h10 a6 6 0 0 1 6 6 v4 h-42 Z" fill="#e64980" stroke="#a61e4d" stroke-width="3" stroke-linejoin="round"/>' +
                '<path d="M' + (x - 2) + ' 34 h48" stroke="#ced4da" stroke-width="5" stroke-linecap="round"/>' +
                '<path d="M' + (x + 4) + ' 38 h36" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity="0.8"/>';
        };
        return svg(110, 44, uno(4) + uno(58));
    }
    function botas() {
        var una = function (x) {
            return '<path d="M' + x + ' 2 h22 v18 h12 a8 8 0 0 1 8 8 v6 h-42 Z" fill="#8a5a2b" stroke="#5c3a1a" stroke-width="3" stroke-linejoin="round"/>' +
                '<g fill="#343a40">' + [0, 10, 20, 30].map(function (k) { return '<rect x="' + (x + 2 + k) + '" y="34" width="6" height="7" rx="1"/>'; }).join("") + "</g>" +
                '<path d="M' + (x + 4) + ' 10 h14 M' + (x + 4) + ' 16 h14" stroke="#ffd8a8" stroke-width="2.5"/>';
        };
        return svg(110, 44, una(4) + una(58));
    }
    /** Sello Gota (liso): gota de cristal brillante sobre un mango azul. */
    function selloGota() {
        var c = '<circle cx="80" cy="80" r="74" fill="url(#sgA)" stroke="#1971c2" stroke-width="6"/>' +
            '<circle cx="80" cy="80" r="60" fill="none" stroke="#ffffff" stroke-width="3" stroke-dasharray="7 6" opacity="0.8"/>' +
            '<path d="M80 30 C 80 30 52 66 52 88 C 52 106 64 118 80 118 C 96 118 108 106 108 88 C 108 66 80 30 80 30 Z" fill="url(#sgB)" stroke="#ffffff" stroke-width="4"/>' +
            '<path d="M68 62 C 63 72 61 80 61 88" stroke="#ffffff" stroke-width="6" stroke-linecap="round" fill="none" opacity="0.9"/>';
        return svg(160, 160, c, rad("sgA", "#d0ebff", "#339af0", 0.4, 0.3) + rad("sgB", "#ffffff", "#74c0fc", 0.4, 0.3));
    }
    /** Sello Piedrita (rugoso): piedra con bultos sobre fondo naranja tierra. */
    function selloPiedra() {
        var c = '<circle cx="80" cy="80" r="74" fill="url(#spA)" stroke="#d9480f" stroke-width="6"/>' +
            '<circle cx="80" cy="80" r="60" fill="none" stroke="#fff4e6" stroke-width="3" stroke-dasharray="7 6" opacity="0.8"/>' +
            '<path d="M44 96 L52 60 L76 46 L104 52 L118 78 L110 110 L80 120 L54 114 Z" fill="url(#spB)" stroke="#495057" stroke-width="5" stroke-linejoin="round"/>' +
            '<g fill="#495057">' + [[66, 70, 6], [92, 66, 5], [80, 92, 7], [100, 96, 5], [60, 100, 4], [86, 112, 3]].map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + p[2] + '"/>'; }).join("") + "</g>" +
            '<g fill="#dee2e6">' + [[70, 66, 2], [96, 62, 2], [84, 88, 2.4]].map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + p[2] + '"/>'; }).join("") + "</g>";
        return svg(160, 160, c, rad("spA", "#ffe8cc", "#fd7e14", 0.4, 0.3) + lin("spB", "#ced4da", "#868e96"));
    }
    /** Guante escáner de Zoe: guante de luz con un cristal en la palma. */
    function guante() {
        var c = '<path d="M30 116 L30 60 Q30 50 39 50 Q48 50 48 60 L48 30 Q48 20 57 20 Q66 20 66 30 L66 24 Q66 14 75 14 Q84 14 84 24 L84 34 Q84 24 93 24 Q102 24 102 34 L102 92 Q102 128 70 134 L48 134 Q34 132 30 116 Z" fill="url(#gtA)" stroke="#7048e8" stroke-width="5" stroke-linejoin="round"/>' +
            '<rect x="30" y="118" width="70" height="20" rx="8" fill="#b197fc" stroke="#7048e8" stroke-width="4"/>' +
            '<circle cx="68" cy="88" r="15" fill="url(#gtB)" stroke="#ffffff" stroke-width="3"/>' +
            '<path d="M42 64 L42 96" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.7"/>';
        return svg(132, 150, c, lin("gtA", "#ffffff", "#e5dbff") + rad("gtB", "#ffffff", "#4dabf7", 0.4, 0.3));
    }
    function canica() {
        return svg(60, 60, '<circle cx="30" cy="30" r="27" fill="url(#cnA)" stroke="#1864ab" stroke-width="3"/>' +
            '<path d="M14 30 Q 30 18 46 30" stroke="#ffd43b" stroke-width="5" fill="none" stroke-linecap="round"/>' +
            '<circle cx="21" cy="19" r="7" fill="#ffffff" opacity="0.85"/>', rad("cnA", "#a5d8ff", "#1c7ed6", 0.35, 0.3));
    }
    function estrella() {
        return svg(220, 220, '<path d="M110 8 L136 78 L212 80 L152 126 L174 200 L110 156 L46 200 L68 126 L8 80 L84 78 Z" fill="url(#esA)" stroke="#f08c00" stroke-width="8" stroke-linejoin="round"/>' +
            '<circle cx="88" cy="104" r="9" fill="#5c3a1a"/><circle cx="132" cy="104" r="9" fill="#5c3a1a"/><circle cx="91" cy="101" r="3" fill="#fff"/><circle cx="135" cy="101" r="3" fill="#fff"/>' +
            '<path d="M94 128 Q 110 142 126 128" stroke="#5c3a1a" stroke-width="6" fill="none" stroke-linecap="round"/>', rad("esA", "#fff9db", "#fcc419", 0.4, 0.35));
    }
    /** Cojín de aire para cuando Lumi resbala de la pared. */
    function cojin() {
        return svg(200, 70, '<rect x="6" y="14" width="188" height="50" rx="24" fill="url(#cjA)" stroke="#e64980" stroke-width="5"/>' +
            '<path d="M30 30 h140" stroke="#ffffff" stroke-width="6" stroke-linecap="round" opacity="0.7"/>', lin("cjA", "#ffdeeb", "#f783ac"));
    }
    function diploma() {
        var c = '<rect x="10" y="10" width="480" height="320" rx="22" fill="url(#dpA)" stroke="#e67700" stroke-width="10"/>' +
            '<rect x="34" y="34" width="432" height="272" rx="14" fill="none" stroke="#ffd43b" stroke-width="4" stroke-dasharray="12 8"/>' +
            '<circle cx="250" cy="248" r="42" fill="url(#dpB)" stroke="#e67700" stroke-width="6"/>' +
            '<path d="M250 216 l9 18 l20 3 l-14 14 l3 20 l-18 -9 l-18 9 l3 -20 l-14 -14 l20 -3 Z" fill="#fff9db"/>' +
            '<path d="M218 280 l-14 46 l20 -10 l10 18 l12 -44 Z M282 280 l14 46 l-20 -10 l-10 18 l-12 -44 Z" fill="#4dabf7" stroke="#1864ab" stroke-width="3"/>';
        return svg(500, 340, c, lin("dpA", "#fffdf5", "#fff3bf") + rad("dpB", "#ffe066", "#f59f00"));
    }

    // ------------------------------------------------------------------ lista y rasterizado

    function lista() {
        return [
            ["punto", punto(), 1], ["chispa", chispa(), 1], ["estrellita", estrellita(), 1], ["aro", aro(), 1],
            ["resplandor", resplandor(), 1], ["sombra", sombra(), 1], ["brillo", brillo(), 1], ["confeti", confeti(), 1],
            ["grano", grano(), 1], ["flor", flor(), 1.4], ["obj-vidrio", vidrio(), 2], ["lumi", lumi(), 1.6],
            ["patines", patines(), 1.6], ["botas", botas(), 1.6], ["sello-liso", selloGota(), 1.6], ["sello-rugoso", selloPiedra(), 1.6],
            ["guante", guante(), 1.4], ["canica", canica(), 1.6], ["estrella", estrella(), 1.6], ["cojin", cojin(), 1.4], ["diploma", diploma(), 1.4]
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
            img.onerror = function () { console.warn("[GraficosLiso] no se pudo dibujar", clave); resolve(false); };
            img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(fuente);
        });
    }
    function preparar(ids) {
        if (!listo) listo = Promise.all(listaCompleta(ids).map(function (p) { return rasterizar(p[0], p[1], p[2]); }));
        return listo;
    }

    global.GraficosLiso = {
        preparar: preparar,
        lienzo: function (clave) { return cache[clave] || null; },
        claves: function () { return Object.keys(cache); }
    };
})(typeof window !== "undefined" ? window : globalThis);
