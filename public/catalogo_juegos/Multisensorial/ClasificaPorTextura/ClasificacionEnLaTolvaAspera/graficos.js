/**
 * GraficosCestas — dibujos de la estación (window.GraficosCestas; copia de «Las Cestas Sensoriales»): SVG rasterizado antes
 * de montar la escena. Las cestas van en dos capas (atrás y frente) para que los objetos se vean DENTRO de ellas.
 * Los objetos para tocar vienen del inventario común (../../SuaveOAspero/comun/inventario-texturas.js).
 *
 *   preparar(ids) → Promise: rasteriza todo una sola vez.   lienzo(clave) → canvas (con __escala).   claves().
 *   BOCA          → { nube: {x, y, rx, ry}, roca: {…} } boca de cada cesta en píxeles del dibujo (380 × 260).
 */
(function (global) {
    "use strict";

    var cache = {};
    var listo = null;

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

    // Boca de las cestas (elipse de recepción) en el dibujo de 380 × 260.
    var BOCA = { nube: { x: 190, y: 72, rx: 150, ry: 34 }, roca: { x: 190, y: 76, rx: 146, ry: 32 } };

    // ------------------------------------------------------------------ Cesta Nube Suave

    /** Puntos de un borde de nube: bolitas a lo largo de la curva inferior de la cesta. */
    function bordeNube() {
        var pts = [];
        for (var i = 0; i <= 12; i++) {
            var a = Math.PI * (i / 12);
            pts.push([190 - Math.cos(a) * 160, 96 + Math.sin(a) * 128, 30 + (i % 2) * 8]);
        }
        return pts;
    }
    function cestaNubeAtras() {
        var b = BOCA.nube, c = "";
        // borde trasero esponjoso (detrás de la boca)
        for (var i = 0; i <= 10; i++) {
            var x = 46 + i * 28.8, y = b.y - Math.sin(Math.PI * i / 10) * 26;
            c += '<circle cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + (24 + (i % 2) * 5) + '" fill="url(#nbA)" stroke="#b197fc" stroke-width="3"/>';
        }
        c += '<ellipse cx="' + b.x + '" cy="' + b.y + '" rx="' + b.rx + '" ry="' + (b.ry + 4) + '" fill="url(#nbI)"/>';
        c += '<ellipse cx="' + b.x + '" cy="' + (b.y - 6) + '" rx="' + (b.rx - 20) + '" ry="' + (b.ry - 12) + '" fill="#ffffff" opacity="0.18"/>';
        return svg(380, 260, c, rad("nbA", "#ffffff", "#e5dbff", 0.4, 0.3) + rad("nbI", "#9775fa", "#5f3dc4", 0.5, 0.2));
    }
    function cestaNubeFrente() {
        var r = azar(7), b = BOCA.nube, c = "";
        var pts = bordeNube();
        // sombra suave de la panza
        pts.forEach(function (p) { c += '<circle cx="' + f1(p[0]) + '" cy="' + f1(p[1] + 8) + '" r="' + p[2] + '" fill="#9775fa" opacity="0.35"/>'; });
        // cuerpo: bolitas de nube + relleno central
        c += '<path d="M30 ' + b.y + ' Q 190 ' + (b.y + 70) + ' 350 ' + b.y + ' L350 120 Q 300 236 190 232 Q 80 236 30 120 Z" fill="url(#nbC)"/>';
        pts.forEach(function (p) { c += '<circle cx="' + f1(p[0]) + '" cy="' + f1(p[1]) + '" r="' + p[2] + '" fill="url(#nbC)"/>'; });
        // contorno lila de las bolitas (solo la mitad de afuera)
        pts.forEach(function (p, i) {
            var a = Math.PI * (i / 12);
            var nx = -Math.cos(a), ny = Math.sin(a);
            var a0 = Math.atan2(ny, nx) - 1.2, a1 = Math.atan2(ny, nx) + 1.2;
            c += '<path d="M' + f1(p[0] + Math.cos(a0) * p[2]) + " " + f1(p[1] + Math.sin(a0) * p[2]) + " A" + p[2] + " " + p[2] + " 0 0 1 " + f1(p[0] + Math.cos(a1) * p[2]) + " " + f1(p[1] + Math.sin(a1) * p[2]) + '" fill="none" stroke="#b197fc" stroke-width="4" stroke-linecap="round"/>';
        });
        // textura de algodón: fibras y motitas
        c += '<g stroke="#d0bfff" stroke-width="2" fill="none" stroke-linecap="round" opacity="0.75">';
        for (var i = 0; i < 46; i++) {
            var x = 60 + r() * 260, y = b.y + 40 + r() * 140;
            if (Math.abs(x - 190) / 160 + (y - 96) / 140 > 1.15) continue;
            c += '<path d="M' + f1(x) + " " + f1(y) + " q" + f1(4 + r() * 6) + " " + f1(-4 - r() * 4) + " " + f1(10 + r() * 6) + " " + f1(-1 + r() * 4) + '"/>';
        }
        c += "</g>";
        c += '<g fill="#ffffff" opacity="0.9"><circle cx="96" cy="128" r="11"/><circle cx="118" cy="112" r="7"/><circle cx="262" cy="150" r="8"/></g>';
        // cinta rosada con moño (identifica la cesta suave)
        c += '<path d="M44 150 Q 190 196 336 150 L332 170 Q 190 216 48 170 Z" fill="#faa2c1" stroke="#e64980" stroke-width="3"/>';
        c += '<g fill="#fff0f6" opacity="0.85">' + [80, 130, 190, 250, 300].map(function (x) { return '<circle cx="' + x + '" cy="' + (166 + Math.sin((x - 44) / 292 * Math.PI) * 22) + '" r="4"/>'; }).join("") + "</g>";
        // borde delantero de la boca: bolitas esponjosas que tapan la parte de abajo de los objetos
        for (var k = 0; k <= 12; k++) {
            var xx = 40 + k * 25, yy = b.y + Math.sin(Math.PI * k / 12) * (b.ry + 4);
            c += '<circle cx="' + f1(xx) + '" cy="' + f1(yy) + '" r="' + (18 + (k % 2) * 5) + '" fill="url(#nbR)" stroke="#b197fc" stroke-width="3"/>';
        }
        c += '<g fill="#ffffff" opacity="0.95">' + [70, 150, 240, 310].map(function (x) { return '<circle cx="' + x + '" cy="' + (b.y + Math.sin(Math.PI * (x - 40) / 300) * (b.ry + 4) - 8) + '" r="6"/>'; }).join("") + "</g>";
        return svg(380, 260, c, rad("nbC", "#ffffff", "#e5dbff", 0.42, 0.25) + rad("nbR", "#ffffff", "#f3f0ff", 0.4, 0.3));
    }

    // ------------------------------------------------------------------ Cesta Roca Áspera

    function contornoRoca(r, y0) {
        // cuenco de piedra irregular: puntos del borde con pequeñas melladuras
        var pts = [];
        for (var i = 0; i <= 24; i++) {
            var a = Math.PI * (i / 24);
            var rr = 1 + (r() - 0.5) * 0.06;
            pts.push([190 - Math.cos(a) * 166 * rr, y0 + Math.sin(a) * 150 * rr]);
        }
        return pts;
    }
    function cestaRocaAtras() {
        var b = BOCA.roca, r = azar(11), c = "";
        c += '<path d="M24 ' + b.y + ' Q 30 ' + (b.y - 46) + ' 190 ' + (b.y - 50) + ' Q 350 ' + (b.y - 46) + ' 356 ' + b.y + ' Z" fill="url(#rkA)" stroke="#3b3a36" stroke-width="4"/>';
        for (var i = 0; i < 40; i++) c += '<circle cx="' + f1(40 + r() * 300) + '" cy="' + f1(b.y - 6 - r() * 36) + '" r="' + f1(2 + r() * 4) + '" fill="' + (i % 2 ? "#5c5a52" : "#a8a294") + '" opacity="0.7"/>';
        c += '<ellipse cx="' + b.x + '" cy="' + b.y + '" rx="' + b.rx + '" ry="' + (b.ry + 4) + '" fill="url(#rkI)"/>';
        return svg(380, 260, c, lin("rkA", "#a8a294", "#6c6a62") + rad("rkI", "#5c4a36", "#2b2118", 0.5, 0.2));
    }
    function cestaRocaFrente() {
        var b = BOCA.roca, r = azar(13), c = "";
        var pts = contornoRoca(r, b.y);
        var d = "M" + f1(pts[0][0]) + " " + f1(pts[0][1]);
        pts.forEach(function (p) { d += " L" + f1(p[0]) + " " + f1(p[1]); });
        // la parte de arriba sigue la boca (elipse) para que el objeto quede adentro
        var arriba = "";
        for (var k = 0; k <= 20; k++) { var a = Math.PI * (1 - k / 20); arriba += " L" + f1(b.x + Math.cos(a) * (b.rx + 16)) + " " + f1(b.y + Math.sin(a) * (b.ry + 6)); }
        c += '<path d="' + d + arriba + ' Z" fill="url(#rkC)" stroke="#2f2e2a" stroke-width="5" stroke-linejoin="round" transform="translate(0 4)" opacity="0.4"/>';
        c += '<path d="' + d + arriba + ' Z" fill="url(#rkC)" stroke="#2f2e2a" stroke-width="5" stroke-linejoin="round"/>';
        // relieves: bultos claros y oscuros, granitos y grietas
        for (var i = 0; i < 26; i++) {
            var x = 50 + r() * 280, y = b.y + 50 + r() * 120;
            if (Math.abs(x - 190) / 166 + Math.abs(y - b.y) / 150 > 1.05) continue;
            var rr = 6 + r() * 12;
            c += '<ellipse cx="' + f1(x) + '" cy="' + f1(y) + '" rx="' + f1(rr) + '" ry="' + f1(rr * 0.75) + '" fill="#5c5a52" opacity="0.55"/>';
            c += '<ellipse cx="' + f1(x - rr * 0.25) + '" cy="' + f1(y - rr * 0.3) + '" rx="' + f1(rr * 0.6) + '" ry="' + f1(rr * 0.42) + '" fill="#d6d0c2" opacity="0.6"/>';
        }
        for (var g = 0; g < 160; g++) {
            var gx = 40 + r() * 300, gy = b.y + 30 + r() * 150;
            if (Math.abs(gx - 190) / 166 + Math.abs(gy - b.y) / 150 > 1.05) continue;
            c += '<circle cx="' + f1(gx) + '" cy="' + f1(gy) + '" r="' + f1(0.8 + r() * 1.8) + '" fill="' + (g % 3 ? "#3b3a36" : "#efe9dc") + '" opacity="0.7"/>';
        }
        c += '<path d="M120 140 l14 18 l-6 16 l16 20 M250 120 l-10 22 l12 14 l-6 22 M190 190 l-8 18" stroke="#2f2e2a" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="0.8"/>';
        // banda de tierra con piedritas (identifica la cesta áspera)
        c += '<path d="M40 150 Q 190 190 340 150 L334 172 Q 190 214 46 172 Z" fill="#a47148" stroke="#5c3d1e" stroke-width="3"/>';
        [70, 112, 156, 200, 244, 290].forEach(function (x, i) {
            var y = 164 + Math.sin((x - 40) / 300 * Math.PI) * 20;
            c += '<path d="M' + (x - 9) + " " + y + " l5 -7 l9 -1 l5 6 l-3 8 l-11 1 Z" + '" fill="' + ["#ced4da", "#868e96", "#e9ecef"][i % 3] + '" stroke="#495057" stroke-width="2"/>';
        });
        // borde delantero de la boca, con musgo
        var borde = "";
        for (var q = 0; q <= 24; q++) { var aa = Math.PI * (q / 24); borde += (q ? " L" : "M") + f1(b.x - Math.cos(aa) * (b.rx + 14)) + " " + f1(b.y + Math.sin(aa) * (b.ry + 6) + (r() - 0.5) * 5); }
        c += '<path d="' + borde + '" fill="none" stroke="#8a8578" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>';
        c += '<path d="' + borde + '" fill="none" stroke="#c9c2b2" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity="0.8" transform="translate(0 -4)"/>';
        [[70, 96], [140, 108], [250, 106], [312, 92]].forEach(function (m) {
            c += '<ellipse cx="' + m[0] + '" cy="' + m[1] + '" rx="18" ry="8" fill="#82c91e" stroke="#2b8a3e" stroke-width="2"/><circle cx="' + (m[0] - 6) + '" cy="' + (m[1] - 3) + '" r="4" fill="#c0eb75"/>';
        });
        return svg(380, 260, c, lin("rkC", "#bdb6a6", "#6f6a5e"));
    }

    // ------------------------------------------------------------------ partículas, decorado y medalla

    function punto() { return svg(16, 16, '<circle cx="8" cy="8" r="7" fill="#fff"/>'); }
    function chispa() { return svg(40, 40, '<path d="M20 0 L23 17 L40 20 L23 23 L20 40 L17 23 L0 20 L17 17 Z" fill="#fff"/>'); }
    function estrella() {
        var p = [];
        for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 11 : 26; p.push(f1(28 + Math.cos(a) * rr) + "," + f1(28 + Math.sin(a) * rr)); }
        return svg(56, 56, '<polygon points="' + p.join(" ") + '" fill="#fff" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>');
    }
    function mota() { return svg(48, 40, '<g fill="#fff"><circle cx="16" cy="24" r="12"/><circle cx="30" cy="22" r="13"/><circle cx="24" cy="13" r="11"/></g>'); }
    function nubecita() {
        return svg(120, 70, '<g fill="#fff" stroke="#d0bfff" stroke-width="3"><circle cx="34" cy="42" r="22"/><circle cx="62" cy="30" r="26"/><circle cx="88" cy="42" r="20"/><rect x="30" y="40" width="62" height="24" rx="12" stroke="none"/></g>' +
            '<circle cx="50" cy="44" r="3.5" fill="#5f3dc4"/><circle cx="72" cy="44" r="3.5" fill="#5f3dc4"/><path d="M55 52 q6 5 12 0" stroke="#5f3dc4" stroke-width="2.5" fill="none" stroke-linecap="round"/>');
    }
    function piedrita() { return svg(28, 24, '<path d="M3 14 L8 4 L19 2 L26 10 L22 20 L9 22 Z" fill="#fff" stroke="#000" stroke-opacity="0.25" stroke-width="2"/>'); }
    function grano() { return svg(10, 10, '<path d="M1 5 L4 1 L9 3 L8 8 L3 9 Z" fill="#fff"/>'); }
    function burbuja() { return svg(40, 40, '<circle cx="20" cy="20" r="16" fill="#fff" fill-opacity="0.25" stroke="#fff" stroke-width="3"/><circle cx="14" cy="13" r="4" fill="#fff"/>'); }
    function aro() { return svg(120, 120, '<circle cx="60" cy="60" r="52" fill="none" stroke="#fff" stroke-width="7"/>'); }
    function resplandor() {
        return svg(256, 256, '<circle cx="128" cy="128" r="124" fill="url(#rs)"/>',
            '<radialGradient id="rs"><stop offset="0" stop-color="#fff" stop-opacity="1"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>');
    }
    function sombra() {
        return svg(200, 60, '<ellipse cx="100" cy="30" rx="96" ry="26" fill="url(#sb)"/>',
            '<radialGradient id="sb"><stop offset="0" stop-color="#000" stop-opacity="0.45"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>');
    }
    function brillo() {
        return svg(120, 240, '<rect x="0" y="0" width="120" height="240" fill="url(#br)"/>',
            '<linearGradient id="br" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>');
    }
    function confeti() { return svg(16, 10, '<rect x="0" y="0" width="16" height="10" rx="2" fill="#fff"/>'); }
    /** Hojita (se tiñe de verde): la ambientación rústica de la Cesta Roca y su celebración. */
    function hoja() { return svg(40, 24, '<path d="M2 12 Q 16 -2 38 12 Q 16 26 2 12 Z" fill="#fff"/><path d="M4 12 L34 12" stroke="#000" stroke-opacity="0.25" stroke-width="2" fill="none"/>'); }
    function medalla() {
        var c = '<path d="M70 0 L110 0 L132 96 L100 110 Z" fill="#e64980" stroke="#a61e4d" stroke-width="4"/>' +
            '<path d="M170 0 L130 0 L108 96 L140 110 Z" fill="#4dabf7" stroke="#1864ab" stroke-width="4"/>' +
            '<circle cx="120" cy="170" r="72" fill="url(#md)" stroke="#e67700" stroke-width="7"/>' +
            '<circle cx="120" cy="170" r="56" fill="none" stroke="#fff3bf" stroke-width="4" stroke-dasharray="8 7"/>' +
            // media nube y media roca: las dos cestas en la medalla
            '<g transform="translate(120 170)">' +
            '<path d="M-6 -30 A30 30 0 0 0 -6 30 Z" fill="#ffffff" stroke="#b197fc" stroke-width="3"/>' +
            '<circle cx="-30" cy="-6" r="13" fill="#ffffff" stroke="#b197fc" stroke-width="3"/><circle cx="-22" cy="12" r="12" fill="#ffffff" stroke="#b197fc" stroke-width="3"/>' +
            '<path d="M6 -30 L30 -20 L36 6 L24 28 L6 30 Z" fill="#a8a294" stroke="#495057" stroke-width="3" stroke-linejoin="round"/>' +
            '<g fill="#495057"><circle cx="18" cy="-10" r="3"/><circle cx="26" cy="8" r="3"/><circle cx="14" cy="16" r="2.5"/></g>' +
            "</g>" +
            '<path d="M120 112 l6 12 l13 2 l-9 9 l2 13 l-12 -6 l-12 6 l2 -13 l-9 -9 l13 -2 Z" fill="#fff9db" stroke="#e67700" stroke-width="2"/>';
        return svg(240, 250, c, rad("md", "#ffe066", "#f59f00", 0.4, 0.3));
    }

    /** Cartón (no está en el inventario común): una lámina plana de cartón corrugado con su borde a la vista. */
    function carton() {
        var c = '<path d="M14 54 L118 34 L146 92 L42 114 Z" fill="#000" opacity="0.18" transform="translate(4 6)"/>' +
            '<path d="M14 54 L118 34 L146 92 L42 114 Z" fill="url(#cbA)" stroke="#8a5a2b" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M42 114 L146 92 L146 106 L42 128 Z" fill="#b9804b" stroke="#8a5a2b" stroke-width="3" stroke-linejoin="round"/>' +
            '<path d="M46 121 q4 -6 8 0 q4 -6 8 0 q4 -6 8 0 q4 -6 8 0 q4 -6 8 0 q4 -6 8 0 q4 -6 8 0 q4 -6 8 0 q4 -6 8 0 q4 -6 8 0 q4 -6 8 0 q4 -6 8 0 q4 -6 8 0" transform="rotate(-12 94 110)" fill="none" stroke="#f1c48f" stroke-width="2.5"/>' +
            '<path d="M28 60 L112 44" stroke="#f8dcb4" stroke-width="5" stroke-linecap="round" opacity="0.7"/>' +
            '<g stroke="#c48a52" stroke-width="2" fill="none" opacity="0.6"><path d="M40 78 L128 60"/><path d="M48 96 L136 78"/></g>' +
            '<rect x="70" y="64" width="34" height="18" rx="2" transform="rotate(-11 87 73)" fill="none" stroke="#8a5a2b" stroke-width="2.5"/>' +
            '<path d="M76 72 l20 -4 M78 78 l14 -3" transform="rotate(-11 87 73)" stroke="#8a5a2b" stroke-width="2"/>';
        return svg(160, 160, c, lin("cbA", "#e8b77e", "#c98d52"));
    }

    // ------------------------------------------------------------------ lista y rasterizado

    function lista() {
        return [
            ["punto", punto(), 1], ["chispa", chispa(), 1], ["estrella", estrella(), 1], ["mota", mota(), 1],
            ["nubecita", nubecita(), 1.4], ["piedrita", piedrita(), 1], ["grano", grano(), 1], ["burbuja", burbuja(), 1],
            ["aro", aro(), 1], ["resplandor", resplandor(), 1], ["sombra", sombra(), 1], ["brillo", brillo(), 1],
            ["confeti", confeti(), 1], ["hoja", hoja(), 1.4], ["medalla", medalla(), 1.6], ["obj-carton", carton(), 2]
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
            img.onerror = function () { console.warn("[GraficosCestas] no se pudo dibujar", clave); resolve(false); };
            img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(fuente);
        });
    }
    function preparar(ids) {
        if (!listo) listo = Promise.all(listaCompleta(ids).map(function (p) { return rasterizar(p[0], p[1], p[2]); }));
        return listo;
    }

    global.GraficosCestas = {
        preparar: preparar,
        lienzo: function (clave) { return cache[clave] || null; },
        claves: function () { return Object.keys(cache); },
        BOCA: BOCA
    };
})(typeof window !== "undefined" ? window : globalThis);
