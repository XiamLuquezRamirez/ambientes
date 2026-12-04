/**
 * InventarioTexturas — inventario común de objetos para tocar de los juegos «Suave o áspero» (Multisensorial).
 *
 * Un solo lugar con el dibujo (SVG propio de 240 × 240), el nombre, la cualidad, el color y la frase de cada objeto.
 * Todos los juegos de la carpeta cargan este archivo (../comun/inventario-texturas.js) y de aquí sacan:
 *   - InventarioTexturas.combinar(config, { binario, edad }): los objetos del juego (ficha + lo que cambie su config.json).
 *   - InventarioTexturas.dibujos(ids, escala, salvo): los SVG para rasterizar como "obj-<id>".
 *   - InventarioTexturas.dataUri(id): el dibujo como imagen (para juegos en DOM).
 * Para sumar un objeto: dibujarlo aquí, darle su ficha en FICHAS y nombrarlo en el banco/pools de los retos.
 * Solo entran objetos de textura clara para un niño de 3 a 6 años (ver docs/juegos/multisensorial/inventario-texturas.md).
 * window.ObjetosTextura.lista() sigue existiendo por compatibilidad.
 */
(function (global) {
    "use strict";

    function svg(w, h, cuerpo, defs) {
        return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + " " + h + '" width="' + w + '" height="' + h + '">' +
            (defs ? "<defs>" + defs + "</defs>" : "") + cuerpo + "</svg>";
    }
    function azar(s) {
        s = s >>> 0;
        return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    }
    function f1(n) { return (Math.round(n * 10) / 10).toString(); }
    function lin(id, c0, c1, vertical) {
        return '<linearGradient id="' + id + '" x1="0" y1="0" x2="' + (vertical === false ? 1 : 0) + '" y2="' + (vertical === false ? 0 : 1) + '">' +
            '<stop offset="0" stop-color="' + c0 + '"/><stop offset="1" stop-color="' + c1 + '"/></linearGradient>';
    }
    function rad(id, c0, c1, cx, cy) {
        return '<radialGradient id="' + id + '" cx="' + (cx || 0.38) + '" cy="' + (cy || 0.32) + '" r="0.75"><stop offset="0" stop-color="' + c0 + '"/><stop offset="1" stop-color="' + c1 + '"/></radialGradient>';
    }
    function sombraPiso(cx, cy, rx, ry, op) {
        return '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="#2b1a0e" opacity="' + (op || 0.28) + '"/>';
    }
    /** Vetas de madera: curvas suaves dentro de un rectángulo. */
    function vetas(r, x, y, w, h, n, color, op) {
        var c = '<g fill="none" stroke="' + color + '" stroke-linecap="round" opacity="' + (op || 0.45) + '">';
        for (var i = 0; i < n; i++) {
            var yy = y + r() * h;
            var amp = 2 + r() * 5;
            var d = "M" + f1(x) + " " + f1(yy);
            for (var k = 1; k <= 4; k++) d += " Q" + f1(x + w * (k - 0.5) / 4) + " " + f1(yy + (k % 2 ? amp : -amp)) + " " + f1(x + w * k / 4) + " " + f1(yy);
            c += '<path d="' + d + '" stroke-width="' + f1(1.2 + r() * 2) + '"/>';
        }
        return c + "</g>";
    }
    function vetasV(r, x, y, w, h, n, color, op) {
        var c = '<g fill="none" stroke="' + color + '" stroke-linecap="round" opacity="' + (op || 0.4) + '">';
        for (var i = 0; i < n; i++) {
            var xx = x + r() * w;
            var amp = 2 + r() * 4;
            var d = "M" + f1(xx) + " " + f1(y);
            for (var k = 1; k <= 5; k++) d += " Q" + f1(xx + (k % 2 ? amp : -amp)) + " " + f1(y + h * (k - 0.5) / 5) + " " + f1(xx) + " " + f1(y + h * k / 5);
            c += '<path d="' + d + '" stroke-width="' + f1(1 + r() * 2) + '"/>';
        }
        return c + "</g>";
    }

    // ================================================================== el taller (1600 × 900)












    // ================================================================== objetos para tocar (240 × 240)

    function lija() {
        var r = azar(5);
        var defs = lin("lj", "#c98548", "#8f5524") + lin("ljr", "#fbf0dc", "#e3cba3");
        var c = sombraPiso(124, 214, 92, 13);
        c += '<g transform="rotate(-6 120 124)">';
        c += '<path d="M32 44 Q 32 36 40 36 L206 36 Q 214 36 214 44 L214 172 Q 196 172 180 196 L40 210 Q 32 210 32 202 Z" fill="url(#lj)" stroke="#6b3a14" stroke-width="4"/>';
        for (var i = 0; i < 520; i++) {
            var x = 38 + r() * 170, y = 42 + r() * 160;
            if (x > 176 && y > 168) continue;
            var s = 0.9 + r() * 2.2;
            c += '<circle cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + f1(s) + '" fill="' + ["#6e3d14", "#e6b27a", "#8a4f1d", "#f7d29b", "#5a300e"][i % 5] + '"/>';
            if (i % 9 === 0) c += '<circle cx="' + f1(x - 0.6) + '" cy="' + f1(y - 0.6) + '" r="0.8" fill="#fff6e0"/>';
        }
        // esquina doblada que muestra el revés de papel
        c += '<path d="M214 172 Q 196 172 180 196 Q 206 200 214 172 Z" fill="url(#ljr)" stroke="#6b3a14" stroke-width="3"/>';
        c += '<rect x="44" y="46" width="150" height="10" rx="4" fill="#ffffff" opacity="0.12"/>';
        c += "</g>";
        return svg(240, 240, c, defs);
    }

    function corteza() {
        var r = azar(19);
        var defs = lin("co", "#8d6340", "#4e3220") + rad("mu", "#a9e34b", "#5c940d");
        var c = sombraPiso(120, 214, 88, 13);
        c += '<path d="M44 40 Q 60 26 96 32 Q 140 22 182 34 Q 204 54 198 110 Q 206 170 186 200 Q 140 214 90 206 Q 48 204 40 170 Q 30 110 44 40 Z" fill="url(#co)" stroke="#3b2414" stroke-width="5"/>';
        // grietas verticales profundas con luz en el borde
        for (var i = 0; i < 9; i++) {
            var x = 56 + i * 16 + r() * 6;
            var d = "M" + f1(x) + " " + f1(40 + r() * 16);
            for (var k = 1; k <= 5; k++) d += " L" + f1(x + (r() - 0.5) * 14) + " " + f1(40 + k * 32);
            c += '<path d="' + d + '" fill="none" stroke="#2b1a0e" stroke-width="' + f1(4 + r() * 3) + '" stroke-linecap="round"/>';
            c += '<path d="' + d + '" fill="none" stroke="#c49a6c" stroke-width="1.5" transform="translate(3 0)" opacity="0.6"/>';
        }
        // musgo
        [[70, 70, 16], [160, 172, 14], [84, 186, 10]].forEach(function (m) {
            c += '<g fill="url(#mu)"><circle cx="' + m[0] + '" cy="' + m[1] + '" r="' + m[2] + '"/><circle cx="' + (m[0] + m[2] * 0.8) + '" cy="' + (m[1] + 4) + '" r="' + (m[2] * 0.7) + '"/><circle cx="' + (m[0] - m[2] * 0.7) + '" cy="' + (m[1] + 5) + '" r="' + (m[2] * 0.6) + '"/></g>';
        });
        c += '<path d="M50 60 Q 54 120 48 170" fill="none" stroke="#c49a6c" stroke-width="5" stroke-linecap="round" opacity="0.5"/>';
        return svg(240, 240, c, defs);
    }

    function pina() {
        // cuerpo ovalado; las escamas van recortadas dentro del cuerpo (no se salen)
        var CX = 120, CY = 156, RX = 60, RY = 68;
        var defs = rad("pn", "#ffe066", "#d9480f", 0.36, 0.3) + lin("ho", "#8ce99a", "#2b8a3e") + lin("ho2", "#51cf66", "#1b5e2a") +
            '<radialGradient id="es" cx="0.4" cy="0.3" r="0.8"><stop offset="0" stop-color="#ffe8a3"/><stop offset="0.6" stop-color="#f59f00"/><stop offset="1" stop-color="#b85c00"/></radialGradient>' +
            '<clipPath id="cuerpoPina"><ellipse cx="' + CX + '" cy="' + CY + '" rx="' + (RX - 2) + '" ry="' + (RY - 2) + '"/></clipPath>' +
            '<radialGradient id="pnSom" cx="0.7" cy="0.75" r="0.7"><stop offset="0" stop-color="#7a2e00" stop-opacity="0.45"/><stop offset="1" stop-color="#7a2e00" stop-opacity="0"/></radialGradient>';
        var c = sombraPiso(120, 226, 64, 10);
        // corona: hojas puntiagudas en dos capas (atrás oscuras, adelante claras)
        var hoja = function (ang, largo, ancho, fill) {
            var a = ang * Math.PI / 180;
            var bx = CX, by = CY - RY + 10;
            var tx = bx + Math.sin(a) * largo, ty = by - Math.cos(a) * largo;
            var nx = Math.cos(a) * ancho, ny = Math.sin(a) * ancho;
            return '<path d="M' + f1(bx - nx) + " " + f1(by - ny) + " Q " + f1((bx + tx) / 2 - nx * 1.2) + " " + f1((by + ty) / 2 - ny * 1.2) + " " + f1(tx) + " " + f1(ty) +
                " Q " + f1((bx + tx) / 2 + nx * 1.2) + " " + f1((by + ty) / 2 + ny * 1.2) + " " + f1(bx + nx) + " " + f1(by + ny) + ' Z" fill="' + fill + '" stroke="#1b5e2a" stroke-width="2.5" stroke-linejoin="round"/>';
        };
        [-48, -26, 26, 48].forEach(function (g) { c += hoja(g, 62, 9, "url(#ho2)"); });
        [-36, -12, 12, 36].forEach(function (g) { c += hoja(g, 72, 9, "url(#ho)"); });
        c += hoja(0, 84, 10, "url(#ho)");
        // cuerpo
        c += '<ellipse cx="' + CX + '" cy="' + CY + '" rx="' + RX + '" ry="' + RY + '" fill="url(#pn)"/>';
        // escamas: rombos redondeados en filas alternadas, cada uno con su luz y su espinita
        c += '<g clip-path="url(#cuerpoPina)">';
        var paso = 22, alto = 20;
        for (var fila = -1; fila <= 8; fila++) {
            var y = CY - RY + fila * alto;
            for (var col = -1; col <= 6; col++) {
                var x = CX - RX + col * paso + (fila % 2 ? paso / 2 : 0);
                c += '<path d="M' + f1(x) + " " + f1(y - alto * 0.62) + " Q " + f1(x + paso * 0.6) + " " + f1(y) + " " + f1(x) + " " + f1(y + alto * 0.62) +
                    " Q " + f1(x - paso * 0.6) + " " + f1(y) + " " + f1(x) + " " + f1(y - alto * 0.62) + ' Z" fill="url(#es)" stroke="#9c4a00" stroke-width="2.2"/>';
                c += '<path d="M' + f1(x - 2.5) + " " + f1(y + 1) + " L" + f1(x) + " " + f1(y - 5) + " L" + f1(x + 2.5) + " " + f1(y + 1) + ' Z" fill="#5c2a00"/>';
            }
        }
        // sombra del lado derecho y brillo arriba a la izquierda
        c += '<ellipse cx="' + CX + '" cy="' + CY + '" rx="' + RX + '" ry="' + RY + '" fill="url(#pnSom)"/>';
        c += '<ellipse cx="98" cy="128" rx="14" ry="30" fill="#fff9db" opacity="0.4" transform="rotate(18 98 128)"/>';
        c += "</g>";
        c += '<ellipse cx="' + CX + '" cy="' + CY + '" rx="' + RX + '" ry="' + RY + '" fill="none" stroke="#9c4a00" stroke-width="4.5"/>';
        return svg(240, 240, c, defs);
    }

    function estropajo() {
        var r = azar(23);
        var defs = lin("es1", "#ffe066", "#f59f00") + lin("es2", "#51cf66", "#2b8a3e");
        var c = sombraPiso(120, 212, 92, 12);
        // estropajo de fibra verde, grueso y enredado (sin capa de esponja: no se confunde con ella)
        c += '<path d="M34 92 Q 30 70 56 66 L188 62 Q 212 64 210 92 L214 176 Q 214 204 186 204 L58 206 Q 30 204 30 178 Z" fill="url(#es2)" stroke="#1b5e2a" stroke-width="5"/>';
        // fibras ásperas enredadas
        c += '<g fill="none" stroke="#1b5e2a" stroke-width="2" stroke-linecap="round" opacity="0.9">';
        for (var k = 0; k < 150; k++) {
            var x = 40 + r() * 166, y = 74 + r() * 124;
            c += '<path d="M' + f1(x) + " " + f1(y) + " q " + f1(-6 + r() * 12) + " " + f1(-6 + r() * 12) + " " + f1(-8 + r() * 16) + " " + f1(-4 + r() * 8) + '"/>';
        }
        c += '</g><g fill="none" stroke="#b2f2bb" stroke-width="1.5" stroke-linecap="round" opacity="0.8">';
        for (var j = 0; j < 60; j++) {
            var x2 = 40 + r() * 166, y2 = 74 + r() * 120;
            c += '<path d="M' + f1(x2) + " " + f1(y2) + " q 4 -5 9 -1" + '"/>';
        }
        c += "</g>";
        return svg(240, 240, c, defs);
    }

    function cepillo() {
        var defs = lin("cm", "#e2ad73", "#a8682f");
        var c = sombraPiso(120, 214, 96, 12);
        // cerdas duras
        c += '<g stroke-linecap="round">';
        for (var i = 0; i < 34; i++) {
            var x = 42 + i * 4.8;
            c += '<line x1="' + f1(x) + '" y1="150" x2="' + f1(x + (i % 3 - 1) * 2) + '" y2="204" stroke="' + (i % 2 ? "#343a40" : "#495057") + '" stroke-width="4"/>';
        }
        c += '</g><line x1="40" y1="204" x2="206" y2="204" stroke="#212529" stroke-width="3" opacity="0.5"/>';
        // cuerpo de madera con agarradera
        c += '<path d="M30 112 Q 30 96 48 96 L192 96 Q 210 96 210 112 L210 140 Q 210 156 192 156 L48 156 Q 30 156 30 140 Z" fill="url(#cm)" stroke="#6b3a14" stroke-width="5"/>';
        c += '<path d="M70 96 Q 70 56 120 56 Q 170 56 170 96 L148 96 Q 148 76 120 76 Q 92 76 92 96 Z" fill="url(#cm)" stroke="#6b3a14" stroke-width="5"/>';
        c += '<rect x="44" y="104" width="150" height="8" rx="4" fill="#ffe0b2" opacity="0.6"/>';
        c += '<circle cx="60" cy="128" r="5" fill="#6b3a14"/><circle cx="180" cy="128" r="5" fill="#6b3a14"/>';
        return svg(240, 240, c, defs);
    }

    function pluma() {
        var defs = lin("pl", "#ff8fab", "#7048e8", false);
        var c = sombraPiso(120, 214, 80, 10, 0.2);
        c += '<g transform="rotate(-30 120 120)">';
        c += '<path d="M120 20 Q 172 70 150 160 Q 138 196 120 214 Q 102 196 90 160 Q 68 70 120 20 Z" fill="url(#pl)" stroke="#5f3dc4" stroke-width="3"/>';
        c += '<g stroke="#ffffff" stroke-width="2" opacity="0.6" fill="none">';
        for (var i = 0; i < 14; i++) {
            var y = 40 + i * 11;
            c += '<path d="M120 ' + y + ' Q ' + (140 + i) + ' ' + (y + 6) + ' ' + (150 - i * 0.6) + ' ' + (y + 16) + '"/>';
            c += '<path d="M120 ' + y + ' Q ' + (100 - i) + ' ' + (y + 6) + ' ' + (90 + i * 0.6) + ' ' + (y + 16) + '"/>';
        }
        c += '</g><path d="M120 24 L120 228" stroke="#f8f0fc" stroke-width="4" stroke-linecap="round"/>';
        c += '<path d="M96 176 q -10 6 -14 16 M146 170 q 10 8 12 18" stroke="#b197fc" stroke-width="5" stroke-linecap="round" fill="none"/>';
        c += "</g>";
        return svg(240, 240, c, defs);
    }

    function seda() {
        var defs = '<linearGradient id="sd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffc9de"/><stop offset="0.45" stop-color="#ffffff"/><stop offset="0.6" stop-color="#f783ac"/><stop offset="1" stop-color="#c2255c"/></linearGradient>';
        var c = sombraPiso(120, 212, 92, 12, 0.22);
        c += '<path d="M30 120 Q 60 70 120 76 Q 180 60 212 110 Q 196 150 206 190 Q 150 210 112 200 Q 60 214 34 186 Q 46 150 30 120 Z" fill="url(#sd)" stroke="#a61e4d" stroke-width="4"/>';
        c += '<path d="M60 110 Q 110 140 100 196 M140 92 Q 130 150 168 196 M40 150 Q 120 150 200 140" fill="none" stroke="#a61e4d" stroke-width="3" opacity="0.4"/>';
        c += '<path d="M70 96 Q 120 84 170 92" fill="none" stroke="#ffffff" stroke-width="8" stroke-linecap="round" opacity="0.8"/>';
        c += '<g fill="#ffd43b"><circle cx="58" cy="176" r="5"/><circle cx="182" cy="176" r="5"/><circle cx="120" cy="184" r="5"/></g>';
        return svg(240, 240, c, defs);
    }

    // ------------------------------------------------------------------ más objetos rugosos

    function ladrillo() {
        var r = azar(31);
        var defs = lin("lf", "#e8590c", "#a83c0a") + lin("lt", "#ff8a4c", "#e8590c") + lin("ll2", "#b5420c", "#7a2a06", false);
        var c = sombraPiso(124, 210, 96, 12);
        c += '<path d="M40 96 L72 64 L212 64 L180 96 Z" fill="url(#lt)" stroke="#6b2205" stroke-width="4" stroke-linejoin="round"/>';
        c += '<path d="M180 96 L212 64 L212 166 L180 198 Z" fill="url(#ll2)" stroke="#6b2205" stroke-width="4" stroke-linejoin="round"/>';
        c += '<rect x="40" y="96" width="140" height="102" fill="url(#lf)" stroke="#6b2205" stroke-width="4"/>';
        // poros y granitos ásperos
        for (var i = 0; i < 90; i++) {
            var x = 46 + r() * 128, y = 102 + r() * 90;
            c += '<circle cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + f1(1 + r() * 2.6) + '" fill="' + (i % 3 ? "#8a2c06" : "#ffb38a") + '" opacity="' + (0.5 + r() * 0.5).toFixed(2) + '"/>';
        }
        for (var j = 0; j < 30; j++) c += '<circle cx="' + f1(80 + r() * 120) + '" cy="' + f1(68 + r() * 24) + '" r="' + f1(1 + r() * 2) + '" fill="#c2410c" opacity="0.7"/>';
        // restos de cemento en el borde
        c += '<path d="M40 190 q 20 -8 40 0 q 20 6 40 -2 q 30 -6 60 2 L180 198 L40 198 Z" fill="#dee2e6" opacity="0.9"/>';
        c += '<path d="M60 112 L150 112" stroke="#ffd8a8" stroke-width="5" stroke-linecap="round" opacity="0.5"/>';
        return svg(240, 240, c, defs);
    }

    function rallador() {
        var defs = lin("ra", "#f8f9fa", "#868e96", false) + lin("ra2", "#ced4da", "#495057", false);
        var c = sombraPiso(120, 216, 80, 11);
        c += '<path d="M76 30 Q 76 14 92 14 L148 14 Q 164 14 164 30 L164 44 L76 44 Z" fill="#212529" stroke="#000" stroke-width="3"/>';
        c += '<rect x="96" y="20" width="48" height="14" rx="7" fill="#495057"/>';
        c += '<path d="M78 44 L162 44 L188 208 L52 208 Z" fill="url(#ra)" stroke="#495057" stroke-width="4" stroke-linejoin="round"/>';
        c += '<path d="M162 44 L176 52 L198 202 L188 208 Z" fill="url(#ra2)" stroke="#495057" stroke-width="3" stroke-linejoin="round"/>';
        // agujeros con su filito (lo que raspa)
        for (var fila = 0; fila < 8; fila++) {
            var y = 60 + fila * 18;
            var ancho = 86 + fila * 6;
            var n = 4 + (fila % 2);
            for (var k = 0; k < n; k++) {
                var x = 120 - ancho / 2 + 14 + k * ((ancho - 28) / (n - 1));
                c += '<path d="M' + f1(x - 6) + " " + f1(y + 4) + " Q " + f1(x) + " " + f1(y - 6) + " " + f1(x + 6) + " " + f1(y + 4) + ' Z" fill="#343a40"/>';
                c += '<path d="M' + f1(x - 6) + " " + f1(y + 4) + " Q " + f1(x) + " " + f1(y - 6) + " " + f1(x + 6) + " " + f1(y + 4) + '" fill="none" stroke="#ffffff" stroke-width="1.6"/>';
            }
        }
        c += '<path d="M90 52 L70 200" stroke="#ffffff" stroke-width="6" stroke-linecap="round" opacity="0.5"/>';
        return svg(240, 240, c, defs);
    }

    function piedraPomez() {
        var r = azar(37);
        var defs = rad("pp", "#f1f3f5", "#a9a39a", 0.36, 0.3);
        var c = sombraPiso(120, 206, 88, 12);
        c += '<path d="M36 128 Q 40 76 96 66 Q 162 56 196 96 Q 214 140 188 176 Q 140 204 82 196 Q 34 180 36 128 Z" fill="url(#pp)" stroke="#6c665d" stroke-width="5"/>';
        for (var i = 0; i < 70; i++) {
            var x = 52 + r() * 136, y = 78 + r() * 110;
            var dx = (x - 118) / 80, dy = (y - 132) / 60;
            if (dx * dx + dy * dy > 0.95) continue;
            var rr = 1.6 + r() * 5;
            c += '<ellipse cx="' + f1(x) + '" cy="' + f1(y) + '" rx="' + f1(rr) + '" ry="' + f1(rr * 0.75) + '" fill="#6c665d" opacity="0.85"/>';
            c += '<ellipse cx="' + f1(x + 0.8) + '" cy="' + f1(y + rr * 0.5) + '" rx="' + f1(rr * 0.7) + '" ry="' + f1(rr * 0.3) + '" fill="#ffffff" opacity="0.5"/>';
        }
        c += '<path d="M64 104 Q 90 80 130 78" fill="none" stroke="#ffffff" stroke-width="7" stroke-linecap="round" opacity="0.55"/>';
        return svg(240, 240, c, defs);
    }

    // ------------------------------------------------------------------ más objetos de otras texturas

    function lana() {
        var defs = rad("la", "#ffc9de", "#d6336c", 0.38, 0.32);
        var c = sombraPiso(120, 212, 78, 11);
        c += '<line x1="40" y1="60" x2="190" y2="200" stroke="#ced4da" stroke-width="7" stroke-linecap="round"/><circle cx="40" cy="60" r="8" fill="#fab005"/>';
        c += '<line x1="200" y1="56" x2="60" y2="204" stroke="#ced4da" stroke-width="7" stroke-linecap="round"/><circle cx="200" cy="56" r="8" fill="#4dabf7"/>';
        c += '<circle cx="120" cy="130" r="72" fill="url(#la)" stroke="#a61e4d" stroke-width="4"/>';
        c += '<g fill="none" stroke="#a61e4d" stroke-width="3.2" opacity="0.75" stroke-linecap="round">';
        for (var i = 0; i < 6; i++) c += '<path d="M' + (66 + i * 6) + ' ' + (90 + i * 16) + ' Q 120 ' + (60 + i * 26) + ' ' + (176 - i * 4) + ' ' + (84 + i * 18) + '"/>';
        for (var k = 0; k < 5; k++) c += '<path d="M' + (90 + k * 14) + ' 66 Q ' + (70 + k * 22) + ' 130 ' + (92 + k * 12) + ' 196"/>';
        c += '</g><g fill="none" stroke="#ffe3ee" stroke-width="2" opacity="0.8">';
        for (var j = 0; j < 4; j++) c += '<path d="M' + (76 + j * 8) + ' ' + (100 + j * 14) + ' Q 112 ' + (78 + j * 22) + ' 150 ' + (92 + j * 16) + '"/>';
        c += '</g><path d="M180 172 Q 210 196 196 214 Q 186 226 206 230" fill="none" stroke="#e64980" stroke-width="5" stroke-linecap="round"/>';
        return svg(240, 240, c, defs);
    }

    function globo() {
        var defs = rad("gl", "#ff8787", "#c92a2a", 0.36, 0.3);
        var c = sombraPiso(120, 222, 44, 8, 0.18);
        c += '<path d="M120 176 Q 108 196 124 206 Q 140 216 118 230" fill="none" stroke="#495057" stroke-width="3" stroke-linecap="round"/>';
        c += '<path d="M120 22 Q 186 22 186 96 Q 186 150 128 172 L120 176 L112 172 Q 54 150 54 96 Q 54 22 120 22 Z" fill="url(#gl)" stroke="#a51111" stroke-width="4"/>';
        c += '<path d="M112 172 L128 172 L124 184 L116 184 Z" fill="#c92a2a" stroke="#a51111" stroke-width="3"/>';
        c += '<ellipse cx="92" cy="66" rx="14" ry="26" fill="#ffffff" opacity="0.7" transform="rotate(24 92 66)"/><circle cx="104" cy="104" r="5" fill="#ffffff" opacity="0.5"/>';
        return svg(240, 240, c, defs);
    }

    function manzana() {
        var defs = rad("mz", "#ff8787", "#c92a2a", 0.34, 0.3) + lin("hj", "#8ce99a", "#2b8a3e");
        var c = sombraPiso(120, 214, 74, 11);
        c += '<path d="M120 70 Q 96 50 70 64 Q 34 84 44 140 Q 56 196 98 204 Q 112 206 120 198 Q 128 206 142 204 Q 184 196 196 140 Q 206 84 170 64 Q 144 50 120 70 Z" fill="url(#mz)" stroke="#8a1c1c" stroke-width="4"/>';
        c += '<path d="M120 72 Q 118 46 128 32" fill="none" stroke="#6b3a14" stroke-width="7" stroke-linecap="round"/>';
        c += '<path d="M128 46 Q 160 24 184 42 Q 158 66 128 46 Z" fill="url(#hj)" stroke="#1b5e2a" stroke-width="3"/>';
        c += '<ellipse cx="80" cy="104" rx="12" ry="26" fill="#ffffff" opacity="0.6" transform="rotate(16 80 104)"/>';
        return svg(240, 240, c, defs);
    }

    function patito() {
        var defs = rad("pt", "#fff3bf", "#fab005", 0.36, 0.3);
        var c = sombraPiso(120, 212, 88, 11);
        c += '<path d="M40 150 Q 30 110 70 112 Q 110 116 150 120 Q 204 118 206 156 Q 206 202 130 204 Q 54 204 40 150 Z" fill="url(#pt)" stroke="#d9480f" stroke-width="4"/>';
        c += '<path d="M178 132 Q 214 104 210 140" fill="url(#pt)" stroke="#d9480f" stroke-width="4"/>';
        c += '<path d="M90 160 Q 120 140 150 160 Q 124 182 90 160 Z" fill="#fcc419" stroke="#d9480f" stroke-width="3"/>';
        c += '<circle cx="92" cy="86" r="40" fill="url(#pt)" stroke="#d9480f" stroke-width="4"/>';
        c += '<path d="M54 92 Q 30 86 36 102 Q 44 112 60 104 Z" fill="#ff922b" stroke="#c2410c" stroke-width="3"/>';
        c += '<circle cx="84" cy="78" r="7" fill="#212529"/><circle cx="82" cy="75" r="2.5" fill="#fff"/>';
        c += '<ellipse cx="104" cy="66" rx="10" ry="6" fill="#ffffff" opacity="0.7"/><ellipse cx="80" cy="140" rx="10" ry="18" fill="#ffffff" opacity="0.45" transform="rotate(-30 80 140)"/>';
        return svg(240, 240, c, defs);
    }


    // ------------------------------------------------------------------ objetos suaves del cuarto de los sueños

    function pompon() {
        var r = azar(43);
        var defs = rad("po", "#d0bfff", "#7048e8", 0.38, 0.32);
        var c = sombraPiso(120, 210, 70, 10);
        c += '<circle cx="120" cy="130" r="74" fill="url(#po)"/>';
        // hebras esponjosas alrededor y por encima
        c += '<g stroke-linecap="round" fill="none">';
        for (var i = 0; i < 180; i++) {
            var a = r() * Math.PI * 2, d = r() * 70;
            var x = 120 + Math.cos(a) * d, y = 130 + Math.sin(a) * d;
            var l = 8 + r() * 10, b = a + (r() - 0.5);
            var col = d < 40 && y < 130 ? (i % 2 ? "#e5dbff" : "#b197fc") : (i % 3 ? "#9775fa" : "#5f3dc4");
            c += '<path d="M' + f1(x) + " " + f1(y) + " l " + f1(Math.cos(b) * l) + " " + f1(Math.sin(b) * l) + '" stroke="' + col + '" stroke-width="' + f1(2 + r() * 2) + '" opacity="0.9"/>';
        }
        c += "</g>";
        c += '<ellipse cx="96" cy="100" rx="22" ry="14" fill="#ffffff" opacity="0.35" transform="rotate(-25 96 100)"/>';
        return svg(240, 240, c, defs);
    }

    function toalla() {
        var defs = lin("to", "#99e9f2", "#22b8cf");
        var c = sombraPiso(120, 206, 96, 12);
        // toalla doblada en tres capas, con rizos y franja
        [[150, 26], [120, 20], [92, 14]].forEach(function (p, i) {
            var y = p[0], ex = p[1];
            c += '<path d="M' + (24 - ex / 4) + ' ' + y + ' Q 120 ' + (y - 16) + ' ' + (216 + ex / 4) + ' ' + y + ' L' + (214 + ex / 4) + ' ' + (y + 46) + ' Q 120 ' + (y + 30) + ' ' + (26 - ex / 4) + ' ' + (y + 46) + ' Z" fill="url(#to)" stroke="#0c8599" stroke-width="4"/>';
            c += '<path d="M' + (30 - ex / 4) + ' ' + (y + 32) + ' Q 120 ' + (y + 18) + ' ' + (210 + ex / 4) + ' ' + (y + 32) + '" fill="none" stroke="#ffffff" stroke-width="6" opacity="' + (0.7 - i * 0.1) + '"/>';
        });
        var r = azar(47);
        c += '<g fill="#e3fafc" opacity="0.6">';
        for (var k = 0; k < 120; k++) c += '<circle cx="' + f1(30 + r() * 180) + '" cy="' + f1(84 + r() * 110) + '" r="' + f1(1.2 + r() * 1.6) + '"/>';
        c += "</g>";
        return svg(240, 240, c, defs);
    }

    function conejo() {
        var defs = rad("cn", "#ffffff", "#e9ecef", 0.4, 0.3) + rad("cnr", "#ffdeeb", "#faa2c1", 0.5, 0.4);
        var c = sombraPiso(120, 218, 76, 11);
        c += '<ellipse cx="88" cy="58" rx="18" ry="48" fill="url(#cn)" stroke="#adb5bd" stroke-width="4" transform="rotate(-12 88 58)"/>';
        c += '<ellipse cx="150" cy="58" rx="18" ry="48" fill="url(#cn)" stroke="#adb5bd" stroke-width="4" transform="rotate(14 150 58)"/>';
        c += '<ellipse cx="88" cy="62" rx="8" ry="32" fill="url(#cnr)" transform="rotate(-12 88 62)"/><ellipse cx="150" cy="62" rx="8" ry="32" fill="url(#cnr)" transform="rotate(14 150 62)"/>';
        c += '<ellipse cx="120" cy="176" rx="62" ry="44" fill="url(#cn)" stroke="#adb5bd" stroke-width="4"/>';
        c += '<circle cx="120" cy="120" r="48" fill="url(#cn)" stroke="#adb5bd" stroke-width="4"/>';
        c += '<ellipse cx="84" cy="208" rx="20" ry="11" fill="url(#cn)" stroke="#adb5bd" stroke-width="3"/><ellipse cx="156" cy="208" rx="20" ry="11" fill="url(#cn)" stroke="#adb5bd" stroke-width="3"/>';
        c += '<circle cx="102" cy="116" r="6" fill="#343a40"/><circle cx="138" cy="116" r="6" fill="#343a40"/><circle cx="104" cy="114" r="2" fill="#fff"/><circle cx="140" cy="114" r="2" fill="#fff"/>';
        c += '<path d="M114 130 L126 130 L120 137 Z" fill="#f06595"/><path d="M120 137 q -8 8 -14 2 M120 137 q 8 8 14 2" fill="none" stroke="#868e96" stroke-width="2.5" stroke-linecap="round"/>';
        c += '<circle cx="90" cy="132" r="8" fill="#ffc9de" opacity="0.8"/><circle cx="150" cy="132" r="8" fill="#ffc9de" opacity="0.8"/>';
        c += '<path d="M96 168 q 24 18 48 0" fill="none" stroke="#f783ac" stroke-width="6" stroke-linecap="round"/>';
        return svg(240, 240, c, defs);
    }

    function malvavisco() {
        var defs = lin("mv", "#ffffff", "#ffd6e7") + lin("mv2", "#fff0f6", "#fcc2d7");
        var c = sombraPiso(124, 214, 92, 12);
        [[78, 128, "url(#mv)"], [160, 142, "url(#mv2)"], [116, 92, "url(#mv2)"]].forEach(function (p) {
            c += '<path d="M' + (p[0] - 44) + ' ' + (p[1] - 26) + ' Q ' + p[0] + ' ' + (p[1] - 44) + ' ' + (p[0] + 44) + ' ' + (p[1] - 26) + ' L' + (p[0] + 44) + ' ' + (p[1] + 34) + ' Q ' + p[0] + ' ' + (p[1] + 52) + ' ' + (p[0] - 44) + ' ' + (p[1] + 34) + ' Z" fill="' + p[2] + '" stroke="#e599b8" stroke-width="4"/>';
            c += '<ellipse cx="' + p[0] + '" cy="' + (p[1] - 26) + '" rx="44" ry="15" fill="#ffffff" stroke="#e599b8" stroke-width="3"/>';
            c += '<ellipse cx="' + (p[0] - 18) + '" cy="' + (p[1] + 4) + '" rx="8" ry="20" fill="#ffffff" opacity="0.7"/>';
        });
        return svg(240, 240, c, defs);
    }

    function bloque() {
        var defs = lin("bq", "#ffd8a8", "#e8a15a") + lin("bql", "#d9883a", "#a8682f", false) + lin("bqt", "#fff0d6", "#ffd8a8");
        var c = sombraPiso(122, 210, 92, 12);
        c += '<path d="M44 92 L80 60 L206 60 L170 92 Z" fill="url(#bqt)" stroke="#8a5228" stroke-width="4" stroke-linejoin="round"/>';
        c += '<path d="M170 92 L206 60 L206 172 L170 204 Z" fill="url(#bql)" stroke="#8a5228" stroke-width="4" stroke-linejoin="round"/>';
        c += '<rect x="44" y="92" width="126" height="112" fill="url(#bq)" stroke="#8a5228" stroke-width="4"/>';
        c += '<rect x="56" y="104" width="102" height="88" rx="8" fill="none" stroke="#e03131" stroke-width="5"/>';
        c += '<text x="107" y="174" text-anchor="middle" font-family="Arial Rounded MT Bold, Arial" font-weight="bold" font-size="64" fill="#1c7ed6" stroke="#0b4a8a" stroke-width="2">A</text>';
        c += '<text x="188" y="148" text-anchor="middle" font-family="Arial Rounded MT Bold, Arial" font-weight="bold" font-size="40" fill="#2f9e44" transform="skewY(-40) translate(0 160)">B</text>';
        return svg(240, 240, c, defs);
    }

    // ------------------------------------------------------------------ objetos lisos de la orilla del río

    function canto(c0, c1, borde, semilla) {
        var defs = rad("ct" + semilla, c0, c1, 0.34, 0.28);
        var c = sombraPiso(120, 200, 92, 13);
        c += '<path d="M28 140 Q 30 84 98 74 Q 178 66 208 116 Q 222 166 160 186 Q 96 200 52 184 Q 26 170 28 140 Z" fill="url(#ct' + semilla + ')" stroke="' + borde + '" stroke-width="4"/>';
        c += '<path d="M54 118 Q 84 88 136 86" fill="none" stroke="#ffffff" stroke-width="10" stroke-linecap="round" opacity="0.75"/>';
        c += '<ellipse cx="70" cy="108" rx="12" ry="7" fill="#ffffff" opacity="0.95"/>';
        c += '<path d="M60 168 Q 120 186 190 156" fill="none" stroke="#ffffff" stroke-width="3" opacity="0.25"/>';
        return svg(240, 240, c, defs);
    }

    function concha() {
        var defs = '<radialGradient id="cc" cx="0.5" cy="0.9" r="0.95"><stop offset="0" stop-color="#fff0f6"/><stop offset="0.6" stop-color="#ffc9de"/><stop offset="1" stop-color="#f783ac"/></radialGradient>';
        var c = sombraPiso(120, 206, 88, 12);
        c += '<path d="M120 196 Q 30 190 26 122 Q 30 52 120 40 Q 210 52 214 122 Q 210 190 120 196 Z" fill="url(#cc)" stroke="#c2255c" stroke-width="4"/>';
        c += '<g fill="none" stroke="#e64980" stroke-width="3" opacity="0.6">';
        for (var i = -4; i <= 4; i++) c += '<path d="M120 192 Q ' + (120 + i * 16) + ' 120 ' + (120 + i * 22) + ' ' + (48 + Math.abs(i) * 8) + '"/>';
        c += '</g><path d="M96 196 L82 214 L158 214 L144 196 Z" fill="#faa2c1" stroke="#c2255c" stroke-width="3"/>';
        c += '<path d="M70 80 Q 100 56 140 56" fill="none" stroke="#ffffff" stroke-width="9" stroke-linecap="round" opacity="0.8"/>';
        return svg(240, 240, c, defs);
    }

    function cuchara() {
        var defs = lin("cu", "#f8f9fa", "#adb5bd", false);
        var c = sombraPiso(120, 210, 92, 9);
        c += '<g transform="rotate(-28 120 120)">';
        c += '<rect x="112" y="96" width="16" height="132" rx="8" fill="url(#cu)" stroke="#495057" stroke-width="3"/>';
        c += '<ellipse cx="120" cy="62" rx="38" ry="50" fill="url(#cu)" stroke="#495057" stroke-width="4"/>';
        c += '<ellipse cx="120" cy="64" rx="26" ry="38" fill="#dee2e6"/>';
        c += '<ellipse cx="108" cy="50" rx="8" ry="18" fill="#ffffff" opacity="0.95"/><rect x="115" y="120" width="5" height="90" rx="2" fill="#ffffff" opacity="0.8"/>';
        c += "</g>";
        return svg(240, 240, c, defs);
    }

    // ------------------------------------------------------------------ frutos para partir (220 × 220) y sus mitades (200 × 200)

    function nuez() {
        var defs = rad("nz", "#e0b07a", "#8a5228", 0.36, 0.3);
        var c = sombraPiso(110, 204, 74, 11);
        c += '<path d="M110 30 Q 186 40 186 116 Q 184 186 110 194 Q 36 186 34 116 Q 34 40 110 30 Z" fill="url(#nz)" stroke="#5a3014" stroke-width="5"/>';
        c += '<path d="M110 32 L110 192" stroke="#5a3014" stroke-width="5"/>';
        c += '<g fill="none" stroke="#6b3a14" stroke-width="3.5" stroke-linecap="round" opacity="0.8">';
        [[70, 70], [62, 112], [72, 156], [150, 70], [158, 112], [148, 156]].forEach(function (p) {
            c += '<path d="M' + p[0] + ' ' + (p[1] - 14) + ' q 12 6 2 14 q -12 8 2 16"/>';
        });
        c += '</g><ellipse cx="74" cy="76" rx="12" ry="24" fill="#ffe8cc" opacity="0.4" transform="rotate(16 74 76)"/>';
        return svg(220, 220, c, defs);
    }
    function nuezMitad(lado) {
        var defs = rad("nm", "#e0b07a", "#8a5228", 0.4, 0.3);
        var esp = lado === "d" ? ' transform="translate(200 0) scale(-1 1)"' : "";
        var c = "<g" + esp + ">";
        c += '<path d="M24 70 Q 30 172 100 178 Q 170 172 176 70 Z" fill="url(#nm)" stroke="#5a3014" stroke-width="5" stroke-linejoin="round"/>';
        c += '<ellipse cx="100" cy="70" rx="76" ry="26" fill="#f1d3a7" stroke="#5a3014" stroke-width="5"/>';
        c += '<g fill="#c48a52" stroke="#8a5228" stroke-width="2"><path d="M60 66 q 10 -14 22 -4 q 12 -12 20 2 q 10 -12 20 0 q 12 -10 18 6 q -8 10 -18 4 q -10 10 -20 0 q -10 10 -20 0 q -12 8 -22 -8 z"/></g>';
        c += "</g>";
        return svg(200, 200, c, defs);
    }

    function almendra() {
        var r = azar(53);
        var defs = rad("al", "#f4c48a", "#b5651d", 0.36, 0.3);
        var c = sombraPiso(110, 204, 64, 10);
        c += '<path d="M110 22 Q 170 80 168 140 Q 164 196 110 198 Q 56 196 52 140 Q 50 80 110 22 Z" fill="url(#al)" stroke="#7a3d12" stroke-width="5"/>';
        c += '<g fill="#7a3d12" opacity="0.7">';
        for (var i = 0; i < 70; i++) {
            var y = 40 + r() * 150, w = 48 * Math.sin(Math.min(1, (y - 22) / 120) * Math.PI / 2);
            c += '<ellipse cx="' + f1(110 + (r() - 0.5) * 2 * w) + '" cy="' + f1(y) + '" rx="' + f1(1.5 + r() * 2.5) + '" ry="' + f1(1 + r() * 1.5) + '"/>';
        }
        c += '</g><ellipse cx="88" cy="96" rx="10" ry="30" fill="#fff0d6" opacity="0.45" transform="rotate(14 88 96)"/>';
        return svg(220, 220, c, defs);
    }
    function almendraMitad(lado) {
        var defs = rad("am2", "#f4c48a", "#b5651d", 0.4, 0.3);
        var esp = lado === "d" ? ' transform="translate(200 0) scale(-1 1)"' : "";
        var c = "<g" + esp + ">";
        c += '<path d="M30 70 Q 40 170 100 176 Q 160 170 170 70 Z" fill="url(#am2)" stroke="#7a3d12" stroke-width="5" stroke-linejoin="round"/>';
        c += '<ellipse cx="100" cy="70" rx="70" ry="22" fill="#fff0d6" stroke="#7a3d12" stroke-width="5"/>';
        c += '<ellipse cx="100" cy="68" rx="34" ry="12" fill="#e8b67a" stroke="#a0522d" stroke-width="3"/>';
        c += "</g>";
        return svg(200, 200, c, defs);
    }

    // ------------------------------------------------------------------ receptores del nivel de atrapar (560 × 300)

    function nido() {
        var r = azar(59);
        var defs = rad("ni", "#c48a52", "#6b3a14", 0.5, 0.3);
        var c = '<ellipse cx="280" cy="284" rx="220" ry="14" fill="#2b1a0e" opacity="0.2"/>';
        c += '<path d="M60 120 Q 60 270 280 276 Q 500 270 500 120 Z" fill="url(#ni)" stroke="#4a2a12" stroke-width="6"/>';
        c += '<ellipse cx="280" cy="120" rx="222" ry="56" fill="#5a3014" stroke="#4a2a12" stroke-width="6"/>';
        c += '<ellipse cx="280" cy="124" rx="180" ry="38" fill="#fff4e6" opacity="0.85"/>';
        c += '<g fill="none" stroke-linecap="round">';
        for (var i = 0; i < 90; i++) {
            var a = r() * Math.PI, x = 280 + Math.cos(a) * (150 + r() * 70), y = 120 + Math.sin(a) * (40 + r() * 130);
            c += '<path d="M' + f1(x - 30) + " " + f1(y) + " q 30 " + f1(-10 + r() * 20) + " 60 " + f1(-6 + r() * 12) + '" stroke="' + (i % 3 ? "#8a5a30" : "#d9a35e") + '" stroke-width="' + f1(2.5 + r() * 2.5) + '"/>';
        }
        c += "</g>";
        return svg(560, 300, c, defs);
    }

    function cestaPompon() {
        var defs = lin("cp", "#e8b04a", "#a26b12");
        var c = '<ellipse cx="280" cy="284" rx="220" ry="14" fill="#2b1a0e" opacity="0.2"/>';
        c += '<path d="M70 110 L490 110 L450 276 L110 276 Z" fill="url(#cp)" stroke="#6b4123" stroke-width="6" stroke-linejoin="round"/>';
        c += '<g stroke="#8a5a1c" stroke-width="5" opacity="0.7">';
        for (var y = 138; y < 270; y += 26) c += '<line x1="' + (80 + (y - 110) * 0.24) + '" y1="' + y + '" x2="' + (480 - (y - 110) * 0.24) + '" y2="' + y + '"/>';
        for (var x = 110; x < 470; x += 40) c += '<line x1="' + x + '" y1="114" x2="' + (x + (280 - x) * 0.12) + '" y2="272"/>';
        c += "</g>";
        c += '<rect x="60" y="96" width="440" height="28" rx="14" fill="#d9a35e" stroke="#6b4123" stroke-width="5"/>';
        c += '<path d="M120 100 Q 280 -20 440 100" fill="none" stroke="#a26b12" stroke-width="14" stroke-linecap="round"/>';
        c += '<g transform="translate(400 112)"><path d="M0 0 q -28 -26 -40 -2 q 12 16 40 2 q 28 -26 40 -2 q -12 16 -40 2" fill="#f783ac" stroke="#c2255c" stroke-width="3"/></g>';
        return svg(560, 300, c, defs);
    }

    // ================================================================== juguetes de madera para pulir (300 × 210)

    function tonos(pulido) {
        return pulido
            ? { a: "#f6c27a", b: "#e09a48", c: "#b86b25", borde: "#9a5a1c", claro: "#ffe3b0", rueda: "#d9822b", eje: "#ffe3b0" }
            : { a: "#b38b5d", b: "#9d7a52", c: "#8a6640", borde: "#6b4c2c", claro: "#9d7a52", rueda: "#7d5c3a", eje: "#a3825c" };
    }
    function astillas(r, x, y, w, h, n) {
        var c = '<g stroke="#4a2f15" stroke-width="3" stroke-linecap="round" fill="none">';
        for (var i = 0; i < n; i++) {
            var px = x + r() * w, py = y + r() * h;
            c += '<path d="M' + f1(px) + " " + f1(py) + " l " + f1(6 + r() * 10) + " " + f1(-3 + r() * 6) + '"/>';
        }
        return c + "</g>";
    }
    function brillos() {
        return '<path d="M60 104 L126 104" stroke="#fff6e0" stroke-width="8" stroke-linecap="round" opacity="0.85"/>';
    }

    function carrito(pulido) {
        var t = tonos(pulido);
        var defs = lin("md", t.a, t.c);
        var c = sombraPiso(150, 200, 120, 10, 0.25);
        c += '<path d="M40 150 L40 104 Q 40 92 54 92 L104 92 L130 46 Q 136 36 148 36 L206 36 Q 220 36 226 48 L248 92 L262 92 Q 276 92 276 106 L276 150 Z" fill="url(#md)" stroke="' + t.borde + '" stroke-width="5" stroke-linejoin="round"/>';
        c += '<path d="M142 52 L200 52 L224 92 L120 92 Z" fill="' + t.claro + '" stroke="' + t.borde + '" stroke-width="4"/>';
        c += '<rect x="256" y="104" width="14" height="14" rx="4" fill="' + (pulido ? "#ffd43b" : "#8a6640") + '"/>';
        [[92, 160], [228, 160]].forEach(function (w) {
            c += '<circle cx="' + w[0] + '" cy="' + w[1] + '" r="30" fill="' + t.rueda + '" stroke="' + t.borde + '" stroke-width="5"/><circle cx="' + w[0] + '" cy="' + w[1] + '" r="9" fill="' + t.eje + '"/>';
        });
        if (pulido) c += brillos() + '<path d="M150 46 L176 46" stroke="#ffffff" stroke-width="6" stroke-linecap="round" opacity="0.9"/>';
        else c += astillas(azar(13), 54, 98, 210, 46, 16);
        return svg(300, 210, c, defs);
    }

    function barco(pulido) {
        var t = tonos(pulido);
        var defs = lin("bd", t.a, t.c);
        var c = sombraPiso(150, 200, 120, 10, 0.25);
        c += '<rect x="144" y="20" width="10" height="120" rx="4" fill="' + t.c + '" stroke="' + t.borde + '" stroke-width="3"/>';
        c += '<path d="M156 28 L238 112 L156 112 Z" fill="' + (pulido ? "#fff4e6" : "#cdbba0") + '" stroke="' + t.borde + '" stroke-width="4" stroke-linejoin="round"/>';
        c += '<path d="M140 40 L80 112 L140 112 Z" fill="' + (pulido ? "#ffe8cc" : "#bba98d") + '" stroke="' + t.borde + '" stroke-width="4" stroke-linejoin="round"/>';
        c += '<path d="M28 124 L272 124 L240 182 Q 150 196 60 182 Z" fill="url(#bd)" stroke="' + t.borde + '" stroke-width="5" stroke-linejoin="round"/>';
        [100, 150, 200].forEach(function (x) { c += '<circle cx="' + x + '" cy="150" r="10" fill="' + t.claro + '" stroke="' + t.borde + '" stroke-width="3"/>'; });
        c += '<path d="M154 20 L182 28 L154 36 Z" fill="' + (pulido ? "#ff6b6b" : "#9d7a52") + '"/>';
        if (pulido) c += '<path d="M50 134 L120 134" stroke="#fff6e0" stroke-width="7" stroke-linecap="round" opacity="0.85"/>';
        else c += astillas(azar(17), 48, 130, 200, 44, 16);
        return svg(300, 210, c, defs);
    }

    function avion(pulido) {
        var t = tonos(pulido);
        var defs = lin("av", t.a, t.c);
        var c = sombraPiso(150, 200, 120, 10, 0.25);
        c += '<path d="M120 86 L80 26 L104 26 L160 86 Z" fill="' + t.b + '" stroke="' + t.borde + '" stroke-width="4" stroke-linejoin="round"/>';
        c += '<path d="M30 110 Q 30 80 70 80 L230 80 Q 274 84 284 112 Q 274 140 230 142 L70 142 Q 30 140 30 110 Z" fill="url(#av)" stroke="' + t.borde + '" stroke-width="5"/>';
        c += '<path d="M120 136 L80 194 L104 194 L162 136 Z" fill="' + t.b + '" stroke="' + t.borde + '" stroke-width="4" stroke-linejoin="round"/>';
        c += '<path d="M42 92 L20 62 L36 62 L64 92 Z" fill="' + t.b + '" stroke="' + t.borde + '" stroke-width="4"/>';
        [180, 210, 240].forEach(function (x) { c += '<circle cx="' + x + '" cy="104" r="9" fill="' + (pulido ? "#a5d8ff" : "#9d7a52") + '" stroke="' + t.borde + '" stroke-width="3"/>'; });
        c += '<ellipse cx="288" cy="112" rx="6" ry="26" fill="' + t.c + '" stroke="' + t.borde + '" stroke-width="3"/>';
        if (pulido) c += '<path d="M60 92 L160 92" stroke="#fff6e0" stroke-width="7" stroke-linecap="round" opacity="0.85"/>';
        else c += astillas(azar(29), 50, 88, 200, 46, 16);
        return svg(300, 210, c, defs);
    }


    // ================================================================== dibujos traídos de los juegos (antes eran propios)



    function sombraObj() { return '<ellipse cx="120" cy="214" rx="86" ry="13" fill="#2b1a3e" opacity="0.22"/>'; }

    function almohada() {
        var defs = rad("alm", "#ffffff", "#c5d8ff", 0.4, 0.3);
        var c = sombraObj();
        c += '<path d="M30 70 Q 22 40 52 46 Q 120 30 188 46 Q 218 40 210 70 Q 222 130 210 180 Q 218 210 188 200 Q 120 214 52 200 Q 22 210 30 180 Q 18 130 30 70 Z" fill="url(#alm)" stroke="#4c6ef5" stroke-width="5" stroke-linejoin="round"/>';
        c += '<path d="M44 66 Q 120 54 196 66 M44 186 Q 120 196 196 186" fill="none" stroke="#748ffc" stroke-width="3" stroke-dasharray="7 6"/>';
        [[78, 96], [150, 88], [114, 132], [70, 158], [170, 150], [130, 178]].forEach(function (q) { c += '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="8" fill="#bac8ff"/>'; });
        c += '<path d="M60 76 Q 90 66 118 72" stroke="#fff" stroke-width="8" fill="none" stroke-linecap="round" opacity="0.8"/>';
        return svg(240, 240, c, defs);
    }

    function gorro() {
        var defs = lin("go", "#ff8787", "#e03131") + rad("gp", "#ffffff", "#ffd8a8", 0.4, 0.35);
        var c = sombraObj();
        c += '<path d="M44 168 Q 40 70 120 58 Q 200 70 196 168 Z" fill="url(#go)" stroke="#a51111" stroke-width="5" stroke-linejoin="round"/>';
        c += '<g stroke="#c92a2a" stroke-width="3" fill="none" opacity="0.7">';
        for (var x = 62; x < 190; x += 16) c += '<path d="M' + x + ' 160 Q ' + (x + 4) + ' 110 ' + (120 + (x - 120) * 0.5) + ' 70"/>';
        c += "</g>";
        c += '<rect x="34" y="156" width="172" height="44" rx="20" fill="#fff4e6" stroke="#a51111" stroke-width="5"/>';
        c += '<g stroke="#ffc078" stroke-width="4">';
        for (var k = 50; k < 200; k += 12) c += '<line x1="' + k + '" y1="164" x2="' + k + '" y2="192"/>';
        c += "</g>";
        var r = azar(61);
        c += '<circle cx="120" cy="50" r="30" fill="url(#gp)" stroke="#e8590c" stroke-width="4"/>';
        for (var i = 0; i < 14; i++) { var a = r() * 6.28; c += '<circle cx="' + f1(120 + Math.cos(a) * 26) + '" cy="' + f1(50 + Math.sin(a) * 26) + '" r="' + f1(5 + r() * 4) + '" fill="#fff"/>'; }
        return svg(240, 240, c, defs);
    }

    function pollito() {
        var defs = rad("po", "#fff3bf", "#fab005", 0.4, 0.3);
        var c = sombraObj();
        c += '<ellipse cx="120" cy="140" rx="80" ry="72" fill="url(#po)" stroke="#e67700" stroke-width="5"/>';
        var r = azar(77);
        c += '<g fill="none" stroke="#f59f00" stroke-width="2.5" stroke-linecap="round" opacity="0.7">';
        for (var i = 0; i < 26; i++) {
            var a = r() * 6.28, d = 30 + r() * 40, x = 120 + Math.cos(a) * d, y = 140 + Math.sin(a) * d * 0.85;
            c += '<path d="M' + f1(x) + " " + f1(y) + " q 4 6 0 12" + '"/>';
        }
        c += "</g>";
        c += '<path d="M106 70 Q 110 46 120 60 Q 128 42 134 70" fill="#ffd43b" stroke="#e67700" stroke-width="4"/>';
        c += '<ellipse cx="56" cy="150" rx="18" ry="30" fill="#ffe066" stroke="#e67700" stroke-width="4" transform="rotate(20 56 150)"/>';
        c += '<ellipse cx="184" cy="150" rx="18" ry="30" fill="#ffe066" stroke="#e67700" stroke-width="4" transform="rotate(-20 184 150)"/>';
        [96, 144].forEach(function (x) { c += '<ellipse cx="' + x + '" cy="118" rx="9" ry="11" fill="#2b1a0e"/><circle cx="' + (x - 3) + '" cy="113" r="3.5" fill="#fff"/>'; });
        c += '<path d="M108 136 L132 136 L120 152 Z" fill="#ff922b" stroke="#d9480f" stroke-width="3" stroke-linejoin="round"/>';
        c += '<ellipse cx="82" cy="140" rx="10" ry="6" fill="#ff8fab" opacity="0.7"/><ellipse cx="158" cy="140" rx="10" ry="6" fill="#ff8fab" opacity="0.7"/>';
        c += '<path d="M96 208 l-8 10 M96 208 l0 12 M96 208 l8 10 M144 208 l-8 10 M144 208 l0 12 M144 208 l8 10" stroke="#e8590c" stroke-width="4" stroke-linecap="round"/>';
        return svg(240, 240, c, defs);
    }

    function piedra() {
        var defs = rad("pi", "#ced4da", "#5c636a", 0.38, 0.3);
        var r = azar(91), c = sombraObj();
        var d = "M40 160";
        for (var i = 0; i <= 16; i++) {
            var a = Math.PI + i * Math.PI * 2 / 16, rr = 78 + (r() - 0.5) * 22;
            d += " L" + f1(120 + Math.cos(a) * rr * 1.05) + " " + f1(136 + Math.sin(a) * rr * 0.82);
        }
        c += '<path d="' + d + ' Z" fill="url(#pi)" stroke="#343a40" stroke-width="5" stroke-linejoin="round"/>';
        for (var k = 0; k < 22; k++) {
            var x = 62 + r() * 116, y = 92 + r() * 90, rad2 = 4 + r() * 8;
            c += '<circle cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + f1(rad2) + '" fill="#868e96" stroke="#343a40" stroke-width="2"/>';
            c += '<circle cx="' + f1(x - rad2 * 0.3) + '" cy="' + f1(y - rad2 * 0.3) + '" r="' + f1(rad2 * 0.35) + '" fill="#dee2e6"/>';
        }
        c += '<path d="M80 120 l18 14 l-6 18 M150 104 l-10 22 l16 12" fill="none" stroke="#212529" stroke-width="3" stroke-linecap="round"/>';
        return svg(240, 240, c, defs);
    }

    function coco() {
        var defs = rad("co", "#a87048", "#4a2a12", 0.4, 0.3);
        var r = azar(23), c = sombraObj();
        c += '<ellipse cx="120" cy="130" rx="84" ry="80" fill="url(#co)" stroke="#2b1708" stroke-width="5"/>';
        c += '<g stroke-linecap="round" fill="none">';
        for (var i = 0; i < 90; i++) {
            var a = r() * 6.28, d = r() * 74, x = 120 + Math.cos(a) * d, y = 130 + Math.sin(a) * d * 0.95;
            var ang = r() * 6.28, l = 8 + r() * 12;
            c += '<line x1="' + f1(x) + '" y1="' + f1(y) + '" x2="' + f1(x + Math.cos(ang) * l) + '" y2="' + f1(y + Math.sin(ang) * l) + '" stroke="' + (r() < 0.5 ? "#c08552" : "#2b1708") + '" stroke-width="' + f1(1.5 + r() * 2) + '"/>';
        }
        c += "</g>";
        [[100, 92], [132, 88], [116, 112]].forEach(function (q) { c += '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="9" fill="#2b1708"/>'; });
        return svg(240, 240, c, defs);
    }

    function algodon() {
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

    function esponja() {
        var r = azar(19), poros = "";
        for (var i = 0; i < 26; i++) poros += '<ellipse cx="' + f1(52 + r() * 136) + '" cy="' + f1(82 + r() * 86) + '" rx="' + f1(4 + r() * 7) + '" ry="' + f1(3 + r() * 5) + '" fill="#e67700" fill-opacity="0.75"/>';
        return svg(240, 240,
            '<path d="M40 70 Q120 52 200 70 L196 180 Q120 196 44 180 Z" fill="url(#es)" stroke="#d9480f" stroke-width="6" stroke-linejoin="round"/>' +
            '<path d="M40 70 Q120 52 200 70 L200 92 Q120 76 40 92 Z" fill="#40c057" stroke="#2b8a3e" stroke-width="5"/>' + poros,
            lin("es", "#ffe066", "#fab005"));
    }

    function musgo() {
        var r = azar(23), c = '<ellipse cx="120" cy="206" rx="92" ry="14" fill="#2b1a0e" opacity="0.25"/>';
        c += '<path d="M28 170 Q24 112 70 92 Q110 60 160 82 Q214 100 212 170 Q120 196 28 170 Z" fill="url(#mg)" stroke="#2b8a3e" stroke-width="5"/>';
        for (var i = 0; i < 70; i++) {
            var x = 40 + r() * 160, y = 92 + r() * 80;
            if (y < 90 + Math.abs(x - 120) * 0.35) continue;
            c += '<path d="M' + f1(x) + " " + f1(y) + " q" + f1((r() - 0.5) * 6) + " -8 " + f1((r() - 0.5) * 4) + ' -14" stroke="' + (r() < 0.5 ? "#d8f5a2" : "#8ce99a") + '" stroke-width="3" fill="none" stroke-linecap="round"/>';
        }
        c += '<g fill="#fff" opacity="0.35"><circle cx="92" cy="104" r="12"/><circle cx="140" cy="96" r="9"/></g>';
        return svg(240, 240, c, rad("mg", "#b2f2bb", "#2f9e44", 0.4, 0.3));
    }

    // ================================================================== dibujos nuevos del inventario (240 × 240)
    // Cada uno exagera su textura para que el niño la reconozca a simple vista: pelos y flecos en lo suave,
    // granos y fibras tiesas en lo áspero, brillo limpio en lo liso, bultos y surcos en lo rugoso, poros en lo esponjoso.

    /** Pelusa alrededor de un contorno: rayitas cortas hacia afuera (señal de «suave»). */
    function pelusaBorde(r, pts, color, n, largo) {
        var c = '<g stroke="' + color + '" stroke-width="2.6" stroke-linecap="round" fill="none">';
        for (var i = 0; i < n; i++) {
            var p = pts[Math.floor(r() * pts.length)];
            var a = p[2] + (r() - 0.5) * 0.9, l = largo * (0.6 + r() * 0.6);
            c += '<path d="M' + f1(p[0]) + " " + f1(p[1]) + " q" + f1(Math.cos(a) * l * 0.5 + (r() - 0.5) * 4) + " " + f1(Math.sin(a) * l * 0.5 + (r() - 0.5) * 4) + " " + f1(Math.cos(a) * l) + " " + f1(Math.sin(a) * l) + '"/>';
        }
        return c + "</g>";
    }
    /** Puntos de un rectángulo redondeado con su normal (para la pelusa). */
    function bordeRect(x, y, w, h, paso) {
        var pts = [];
        for (var k = 0; k <= w; k += paso) { pts.push([x + k, y, -Math.PI / 2]); pts.push([x + k, y + h, Math.PI / 2]); }
        for (k = 0; k <= h; k += paso) { pts.push([x, y + k, Math.PI]); pts.push([x + w, y + k, 0]); }
        return pts;
    }

    // ---------------------------------------------------------------- suaves

    /** Cobija doblada en tres capas, de cuadros, con flecos de lana. */
    function cobija() {
        var r = azar(301);
        var defs = lin("cb1", "#ffa8a8", "#f06595") + lin("cb2", "#ffc9c9", "#faa2c1") + lin("cb3", "#fff0f6", "#ffdeeb");
        var c = sombraPiso(120, 212, 96, 13);
        var capas = [[34, 128, 172, 70, "url(#cb1)"], [30, 96, 180, 52, "url(#cb2)"], [38, 62, 164, 50, "url(#cb3)"]];
        capas.forEach(function (k, i) {
            c += '<rect x="' + k[0] + '" y="' + k[1] + '" width="' + k[2] + '" height="' + k[3] + '" rx="24" fill="' + k[4] + '" stroke="#c2255c" stroke-width="5"/>';
            // cuadros
            c += '<g stroke="#ffffff" stroke-width="6" opacity="0.55">';
            for (var x = k[0] + 28; x < k[0] + k[2] - 10; x += 34) c += '<line x1="' + x + '" y1="' + (k[1] + 6) + '" x2="' + x + '" y2="' + (k[1] + k[3] - 6) + '"/>';
            c += '<line x1="' + (k[0] + 8) + '" y1="' + (k[1] + k[3] / 2) + '" x2="' + (k[0] + k[2] - 8) + '" y2="' + (k[1] + k[3] / 2) + '"/>';
            c += "</g>";
            c += pelusaBorde(r, bordeRect(k[0] + 10, k[1], k[2] - 20, k[3], 6), i === 0 ? "#f783ac" : "#ffc2d6", 40, 7);
        });
        // flecos colgando de la capa de abajo
        c += '<g stroke="#e64980" stroke-width="5" stroke-linecap="round">';
        for (var f = 46; f <= 194; f += 12) c += '<path d="M' + f + ' 196 q' + f1((r() - 0.5) * 6) + ' 8 ' + f1((r() - 0.5) * 4) + ' 16"/>';
        c += "</g>";
        c += '<path d="M56 74 Q 100 66 140 72" stroke="#fff" stroke-width="8" fill="none" stroke-linecap="round" opacity="0.8"/>';
        return svg(240, 240, c, defs);
    }

    /** Cojín cuadrado y mullido, con botón al centro y borlas en las esquinas. */
    function cojin() {
        var r = azar(313);
        var defs = rad("cj", "#e5dbff", "#9775fa", 0.4, 0.32);
        var c = sombraPiso(120, 214, 92, 13);
        c += '<path d="M40 48 Q 120 70 200 48 Q 180 124 200 200 Q 120 178 40 200 Q 60 124 40 48 Z" fill="url(#cj)" stroke="#5f3dc4" stroke-width="5" stroke-linejoin="round"/>';
        // pliegues que van hacia el botón (se ve hundido y blandito)
        c += '<g stroke="#7950f2" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.75">';
        [[60, 66], [180, 66], [60, 182], [180, 182], [120, 70], [120, 180], [58, 124], [182, 124]].forEach(function (p) {
            c += '<path d="M' + p[0] + " " + p[1] + " Q " + f1((p[0] + 120) / 2 + 6) + " " + f1((p[1] + 124) / 2 - 6) + ' 120 124"/>';
        });
        c += "</g>";
        c += '<circle cx="120" cy="124" r="13" fill="#ffd43b" stroke="#e67700" stroke-width="4"/><circle cx="116" cy="120" r="4" fill="#fff"/>';
        // borlas
        [[40, 48], [200, 48], [40, 200], [200, 200]].forEach(function (p) {
            var g = '<g fill="#ffe066" stroke="#f08c00" stroke-width="2">';
            for (var i = 0; i < 7; i++) g += '<circle cx="' + f1(p[0] + (r() - 0.5) * 16) + '" cy="' + f1(p[1] + (r() - 0.5) * 16) + '" r="' + f1(6 + r() * 3) + '"/>';
            c += g + "</g>";
        });
        c += '<path d="M66 64 Q 94 72 118 70" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" opacity="0.75"/>';
        return svg(240, 240, c, defs);
    }

    /** Ovejita: cuerpo de lana hecho de rizos, carita oscura y patas. */
    function oveja() {
        var r = azar(317);
        var defs = rad("ov", "#ffffff", "#dee2e6", 0.4, 0.3) + rad("ovc", "#868e96", "#343a40", 0.4, 0.3);
        var c = sombraPiso(120, 214, 86, 12);
        [[82, 172], [104, 178], [140, 178], [162, 172]].forEach(function (p) { c += '<rect x="' + (p[0] - 7) + '" y="' + (p[1] - 26) + '" width="14" height="40" rx="7" fill="#495057" stroke="#212529" stroke-width="3"/>'; });
        // lana: muchos círculos (rizos) con contorno
        var rizos = "";
        for (var i = 0; i < 26; i++) {
            var a = r() * Math.PI * 2, d = Math.sqrt(r()) * 1, x = 124 + Math.cos(a) * d * 62, y = 128 + Math.sin(a) * d * 40;
            rizos += '<circle cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + f1(20 + r() * 8) + '"/>';
        }
        c += '<g fill="url(#ov)" stroke="#adb5bd" stroke-width="3">' + rizos + "</g>";
        c += '<g fill="none" stroke="#ced4da" stroke-width="2.5" stroke-linecap="round">';
        for (i = 0; i < 22; i++) { var x2 = 74 + r() * 104, y2 = 100 + r() * 60; c += '<path d="M' + f1(x2) + " " + f1(y2) + ' q5 -6 10 0 q5 6 10 0"/>'; }
        c += "</g>";
        // cabeza
        c += '<ellipse cx="52" cy="104" rx="30" ry="34" fill="url(#ovc)" stroke="#212529" stroke-width="4"/>';
        c += '<ellipse cx="30" cy="84" rx="14" ry="8" fill="#495057" stroke="#212529" stroke-width="3" transform="rotate(-25 30 84)"/>';
        c += '<g fill="url(#ov)" stroke="#adb5bd" stroke-width="2"><circle cx="46" cy="72" r="11"/><circle cx="60" cy="70" r="10"/><circle cx="70" cy="80" r="9"/></g>';
        c += '<circle cx="44" cy="102" r="7" fill="#fff"/><circle cx="45" cy="103" r="3.5" fill="#212529"/><circle cx="62" cy="102" r="7" fill="#fff"/><circle cx="63" cy="103" r="3.5" fill="#212529"/>';
        c += '<path d="M46 122 Q 54 128 62 122" stroke="#f8f9fa" stroke-width="3" fill="none" stroke-linecap="round"/>';
        c += '<ellipse cx="40" cy="116" rx="6" ry="4" fill="#ff8fab" opacity="0.7"/><ellipse cx="66" cy="116" rx="6" ry="4" fill="#ff8fab" opacity="0.7"/>';
        return svg(240, 240, c, defs);
    }

    /** Muñeca de trapo: pelo de lana, vestido con parche y costuras. */
    function muneca() {
        var r = azar(331);
        var defs = rad("mc", "#ffe8cc", "#f4b183", 0.4, 0.3) + lin("mv", "#74c0fc", "#1c7ed6");
        var c = sombraPiso(120, 216, 70, 11);
        // piernas y brazos de tela
        c += '<rect x="92" y="176" width="20" height="36" rx="10" fill="url(#mc)" stroke="#a0522d" stroke-width="3"/><rect x="128" y="176" width="20" height="36" rx="10" fill="url(#mc)" stroke="#a0522d" stroke-width="3"/>';
        c += '<rect x="54" y="120" width="40" height="18" rx="9" fill="url(#mc)" stroke="#a0522d" stroke-width="3" transform="rotate(30 74 129)"/><rect x="146" y="120" width="40" height="18" rx="9" fill="url(#mc)" stroke="#a0522d" stroke-width="3" transform="rotate(-30 166 129)"/>';
        // vestido
        c += '<path d="M88 112 L152 112 L178 188 Q 120 200 62 188 Z" fill="url(#mv)" stroke="#1864ab" stroke-width="5" stroke-linejoin="round"/>';
        c += '<path d="M72 178 Q 120 188 168 178" stroke="#fff" stroke-width="3" fill="none" stroke-dasharray="6 5"/>';
        c += '<rect x="126" y="140" width="28" height="26" rx="4" fill="#ffd43b" stroke="#e67700" stroke-width="3" transform="rotate(8 140 153)"/>';
        c += '<path d="M128 142 l24 4 M128 164 l22 3" stroke="#e67700" stroke-width="2" stroke-dasharray="4 3"/>';
        [[104, 132], [104, 152]].forEach(function (p) { c += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="5" fill="#fff" stroke="#1864ab" stroke-width="2"/>'; });
        // cabeza
        c += '<circle cx="120" cy="76" r="40" fill="url(#mc)" stroke="#a0522d" stroke-width="4"/>';
        // pelo de lana: rizos
        var pelo = '<g fill="none" stroke="#e8590c" stroke-width="7" stroke-linecap="round">';
        for (var i = 0; i < 16; i++) {
            var a = Math.PI * (1.05 + i * 0.9 / 15), x = 120 + Math.cos(a) * 42, y = 76 + Math.sin(a) * 42;
            pelo += '<path d="M' + f1(x) + " " + f1(y) + " q" + f1(Math.cos(a) * 8 + (r() - 0.5) * 6) + " " + f1(Math.sin(a) * 8 - 6) + " " + f1(Math.cos(a) * 14) + " " + f1(Math.sin(a) * 14 + 4) + '"/>';
        }
        pelo += '<path d="M80 80 q-10 20 -4 40 M160 80 q10 20 4 40" stroke-width="9"/>';
        c += pelo + "</g>";
        // carita con botones de ojos y boca cosida
        c += '<circle cx="104" cy="78" r="7" fill="#343a40"/><circle cx="136" cy="78" r="7" fill="#343a40"/><circle cx="102" cy="76" r="2" fill="#fff"/><circle cx="134" cy="76" r="2" fill="#fff"/>';
        c += '<path d="M106 96 Q 120 106 134 96" stroke="#c92a2a" stroke-width="3" fill="none" stroke-dasharray="4 3" stroke-linecap="round"/>';
        c += '<circle cx="96" cy="92" r="6" fill="#ff8fab" opacity="0.7"/><circle cx="144" cy="92" r="6" fill="#ff8fab" opacity="0.7"/>';
        return svg(240, 240, c, defs);
    }

    /** Par de pantuflas peludas con orejitas. */
    function pantuflas() {
        var r = azar(337);
        var defs = rad("pf", "#fff0f6", "#fcc2d7", 0.4, 0.3);
        var c = sombraPiso(120, 212, 98, 12);
        [[78, -8], [164, 8]].forEach(function (p, j) {
            var cx = p[0], g = '<g transform="rotate(' + p[1] + " " + cx + ' 130)">';
            // suela
            g += '<ellipse cx="' + cx + '" cy="136" rx="40" ry="74" fill="#e599f7" stroke="#9c36b5" stroke-width="4"/>';
            // empeine peludo
            g += '<ellipse cx="' + cx + '" cy="104" rx="38" ry="42" fill="url(#pf)" stroke="#d6336c" stroke-width="4"/>';
            var pts = [];
            for (var k = 0; k < 28; k++) { var a = k / 28 * Math.PI * 2; pts.push([cx + Math.cos(a) * 38, 104 + Math.sin(a) * 42, a]); }
            g += pelusaBorde(r, pts, "#f783ac", 46, 10);
            // orejitas y carita
            g += '<ellipse cx="' + (cx - 18) + '" cy="62" rx="9" ry="20" fill="url(#pf)" stroke="#d6336c" stroke-width="3"/><ellipse cx="' + (cx + 18) + '" cy="62" rx="9" ry="20" fill="url(#pf)" stroke="#d6336c" stroke-width="3"/>';
            g += '<circle cx="' + (cx - 12) + '" cy="98" r="4.5" fill="#343a40"/><circle cx="' + (cx + 12) + '" cy="98" r="4.5" fill="#343a40"/>';
            g += '<ellipse cx="' + cx + '" cy="110" rx="5" ry="3.5" fill="#f06595"/>';
            g += '<path d="M' + (cx - 18) + " 160 Q " + cx + " 170 " + (cx + 18) + ' 160" stroke="#9c36b5" stroke-width="3" fill="none" opacity="0.5"/>';
            c += g + "</g>";
        });
        return svg(240, 240, c, defs);
    }

    /** Guante (mitón) de lana tejida con puño de rayas. */
    function guante() {
        var defs = lin("gu", "#8ce99a", "#2f9e44");
        var c = sombraPiso(120, 216, 78, 12);
        var silueta = "M76 196 L76 110 Q 70 50 120 40 Q 172 40 168 104 L176 96 Q 200 88 204 110 Q 206 130 176 150 L168 160 L168 196 Z";
        c += '<path d="' + silueta + '" fill="url(#gu)" stroke="#1b5e20" stroke-width="5" stroke-linejoin="round"/>';
        // punto de media: «v» en columnas
        c += '<clipPath id="guc"><path d="' + silueta + '"/></clipPath><g clip-path="url(#guc)" stroke="#d3f9d8" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.8">';
        for (var x = 72; x < 210; x += 14) for (var y = 44; y < 170; y += 12) c += '<path d="M' + x + " " + y + " l5 7 l5 -7" + '"/>';
        c += "</g>";
        // copo de nieve tejido
        c += '<g stroke="#fff" stroke-width="4" stroke-linecap="round"><line x1="120" y1="92" x2="120" y2="132"/><line x1="102" y1="102" x2="138" y2="122"/><line x1="102" y1="122" x2="138" y2="102"/></g>';
        // puño con rayas (elástico)
        c += '<rect x="66" y="160" width="112" height="44" rx="12" fill="#fff5f5" stroke="#1b5e20" stroke-width="5"/>';
        c += '<g stroke="#ff8787" stroke-width="5">';
        for (var k = 78; k < 172; k += 12) c += '<line x1="' + k + '" y1="166" x2="' + k + '" y2="198"/>';
        c += "</g>";
        return svg(240, 240, c, defs);
    }

    /** Plumero: mango de madera y un ramo de plumas de colores. */
    function plumero() {
        var r = azar(347);
        var defs = lin("pm", "#e2ad73", "#8a5a2b", false);
        var c = sombraPiso(130, 216, 70, 10);
        c += '<rect x="112" y="128" width="20" height="88" rx="9" fill="url(#pm)" stroke="#5c3a17" stroke-width="4" transform="rotate(12 122 172)"/>';
        c += '<rect x="106" y="124" width="32" height="16" rx="6" fill="#ced4da" stroke="#495057" stroke-width="3" transform="rotate(12 122 132)"/>';
        var colores = [["#ff8787", "#c92a2a"], ["#ffd43b", "#e67700"], ["#74c0fc", "#1864ab"], ["#b197fc", "#5f3dc4"], ["#8ce99a", "#2b8a3e"]];
        for (var i = 0; i < 13; i++) {
            var a = -Math.PI / 2 + (i / 12 - 0.5) * 2.2, l = 84 + r() * 22, bx = 118, by = 128;
            var tx = bx + Math.cos(a) * l, ty = by + Math.sin(a) * l;
            var col = colores[i % colores.length], nx = -Math.sin(a) * 26, ny = Math.cos(a) * 26;
            c += '<path d="M' + bx + " " + by + " Q " + f1((bx + tx) / 2 + nx) + " " + f1((by + ty) / 2 + ny) + " " + f1(tx) + " " + f1(ty) + " Q " + f1((bx + tx) / 2 - nx) + " " + f1((by + ty) / 2 - ny) + " " + bx + " " + by + ' Z" fill="' + col[0] + '" stroke="' + col[1] + '" stroke-width="2.5"/>';
            // barbas de la pluma
            c += '<g stroke="' + col[1] + '" stroke-width="1.5" opacity="0.6">';
            for (var t = 0.3; t < 0.95; t += 0.13) {
                var px = bx + (tx - bx) * t, py = by + (ty - by) * t;
                c += '<line x1="' + f1(px) + '" y1="' + f1(py) + '" x2="' + f1(px + nx * 0.55) + '" y2="' + f1(py + ny * 0.55) + '"/><line x1="' + f1(px) + '" y1="' + f1(py) + '" x2="' + f1(px - nx * 0.55) + '" y2="' + f1(py - ny * 0.55) + '"/>';
            }
            c += "</g>";
        }
        return svg(240, 240, c, defs);
    }

    // ---------------------------------------------------------------- ásperos

    /** Felpudo de la entrada: fibras de coco tiesas y apretadas. */
    function felpudo() {
        var r = azar(353);
        var defs = lin("fp", "#d9a066", "#9c6428");
        var c = sombraPiso(120, 200, 104, 12);
        c += '<rect x="20" y="58" width="200" height="132" rx="14" fill="url(#fp)" stroke="#5c3a17" stroke-width="6"/>';
        // fibras: rayitas cortas tiesas, muy juntas
        c += '<g stroke-linecap="round">';
        for (var i = 0; i < 900; i++) {
            var x = 30 + r() * 180, y = 68 + r() * 112, a = -Math.PI / 2 + (r() - 0.5) * 0.9, l = 5 + r() * 6;
            c += '<line x1="' + f1(x) + '" y1="' + f1(y) + '" x2="' + f1(x + Math.cos(a) * l) + '" y2="' + f1(y + Math.sin(a) * l) + '" stroke="' + ["#6e4316", "#c48a4a", "#8a5a2b", "#e3b77c"][i % 4] + '" stroke-width="1.8"/>';
        }
        c += "</g>";
        // borde de caucho y un sol pintado
        c += '<rect x="20" y="58" width="200" height="132" rx="14" fill="none" stroke="#343a40" stroke-width="9"/>';
        c += '<circle cx="120" cy="124" r="22" fill="none" stroke="#5c3a17" stroke-width="7" opacity="0.8"/>';
        c += '<g stroke="#5c3a17" stroke-width="6" stroke-linecap="round" opacity="0.8">';
        for (var k = 0; k < 8; k++) { var b = k * Math.PI / 4; c += '<line x1="' + f1(120 + Math.cos(b) * 32) + '" y1="' + f1(124 + Math.sin(b) * 32) + '" x2="' + f1(120 + Math.cos(b) * 44) + '" y2="' + f1(124 + Math.sin(b) * 44) + '"/>'; }
        c += "</g>";
        return svg(240, 240, c, defs);
    }

    /** Bloque de cemento gris con dos huecos y la superficie llena de poros y granitos. */
    function cemento() {
        var r = azar(359);
        var defs = lin("cmf", "#adb5bd", "#6c757d") + lin("cmt", "#dee2e6", "#adb5bd") + lin("cml", "#868e96", "#495057", false);
        var c = sombraPiso(124, 210, 100, 12);
        c += '<path d="M28 96 L66 62 L212 62 L212 170 L174 204 L28 204 Z" fill="url(#cmf)"/>';
        c += '<path d="M28 96 L66 62 L212 62 L174 96 Z" fill="url(#cmt)" stroke="#343a40" stroke-width="5" stroke-linejoin="round"/>';
        c += '<path d="M174 96 L212 62 L212 170 L174 204 Z" fill="url(#cml)" stroke="#343a40" stroke-width="5" stroke-linejoin="round"/>';
        c += '<rect x="28" y="96" width="146" height="108" fill="url(#cmf)" stroke="#343a40" stroke-width="5" stroke-linejoin="round"/>';
        // huecos arriba
        c += '<path d="M62 86 L80 70 L112 70 L94 86 Z" fill="#343a40"/><path d="M118 86 L136 70 L168 70 L150 86 Z" fill="#343a40"/>';
        // granos y poros
        for (var i = 0; i < 260; i++) {
            var x = 32 + r() * 138, y = 100 + r() * 100, s = 0.8 + r() * 2.4;
            c += '<circle cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + f1(s) + '" fill="' + ["#495057", "#e9ecef", "#343a40", "#ced4da"][i % 4] + '"/>';
        }
        for (i = 0; i < 70; i++) c += '<circle cx="' + f1(178 + r() * 30) + '" cy="' + f1(96 + r() * 100 - (r() * 30)) + '" r="' + f1(0.8 + r() * 1.8) + '" fill="' + (i % 2 ? "#343a40" : "#ced4da") + '"/>';
        return svg(240, 240, c, defs);
    }

    /** Ramita seca con corteza agrietada, nudos y una hoja seca. */
    function ramita() {
        var r = azar(367);
        var defs = lin("rm", "#a47148", "#5c3a17");
        var c = sombraPiso(120, 206, 96, 10);
        var tallo = "M24 172 Q 80 150 120 132 Q 170 110 216 72";
        c += '<path d="' + tallo + '" stroke="#3b2414" stroke-width="34" fill="none" stroke-linecap="round"/>';
        c += '<path d="' + tallo + '" stroke="url(#rm)" stroke-width="25" fill="none" stroke-linecap="round"/>';
        [["M92 144 Q 84 110 96 78", 17], ["M150 120 Q 168 150 196 160", 15], ["M120 132 Q 132 108 128 84", 12]].forEach(function (b) {
            c += '<path d="' + b[0] + '" stroke="#3b2414" stroke-width="' + (b[1] + 7) + '" fill="none" stroke-linecap="round"/>';
            c += '<path d="' + b[0] + '" stroke="url(#rm)" stroke-width="' + b[1] + '" fill="none" stroke-linecap="round"/>';
        });
        // grietas de la corteza
        c += '<g stroke="#2b1a0e" stroke-width="2" stroke-linecap="round">';
        for (var i = 0; i < 26; i++) {
            var t = r(), x = 24 + t * 192, y = 172 - t * 100 + (r() - 0.5) * 8;
            c += '<line x1="' + f1(x) + '" y1="' + f1(y - 5) + '" x2="' + f1(x + 6) + '" y2="' + f1(y - 2) + '"/>';
        }
        c += "</g>";
        c += '<ellipse cx="66" cy="157" rx="7" ry="5" fill="#3b2414"/><ellipse cx="172" cy="103" rx="6" ry="4" fill="#3b2414"/>';
        c += '<path d="M128 84 Q 146 62 166 70 Q 150 92 128 84 Z" fill="#e8a33d" stroke="#8a5a2b" stroke-width="3"/><path d="M130 83 L160 70" stroke="#8a5a2b" stroke-width="2"/>';
        return svg(240, 240, c, defs);
    }

    /** Lima de uñas: tabla con grano grueso y mango rosado. */
    function lima() {
        var r = azar(373);
        var defs = lin("li", "#ffa8a8", "#e64980") + lin("lg", "#ced4da", "#868e96");
        var c = sombraPiso(120, 196, 100, 10);
        c += '<g transform="rotate(-24 120 120)">';
        c += '<rect x="14" y="98" width="212" height="44" rx="22" fill="url(#lg)" stroke="#343a40" stroke-width="5"/>';
        for (var i = 0; i < 330; i++) {
            var x = 26 + r() * 130, y = 104 + r() * 32;
            c += '<circle cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + f1(0.9 + r() * 1.8) + '" fill="' + ["#495057", "#f1f3f5", "#212529"][i % 3] + '"/>';
        }
        c += '<rect x="160" y="98" width="66" height="44" rx="20" fill="url(#li)" stroke="#a61e4d" stroke-width="5"/>';
        c += '<g fill="#fff" opacity="0.7"><circle cx="186" cy="114" r="4"/><circle cx="200" cy="126" r="4"/><circle cx="212" cy="112" r="3"/></g>';
        c += "</g>";
        return svg(240, 240, c, defs);
    }

    // ---------------------------------------------------------------- lisos

    /** Botón grande y brillante de cuatro agujeros. */
    function boton() {
        var defs = rad("bt", "#99e9f2", "#1098ad", 0.36, 0.3);
        var c = sombraPiso(120, 210, 80, 12);
        c += '<circle cx="120" cy="118" r="88" fill="url(#bt)" stroke="#0b7285" stroke-width="6"/>';
        c += '<circle cx="120" cy="118" r="66" fill="none" stroke="#0c8599" stroke-width="5" opacity="0.7"/>';
        [[100, 98], [140, 98], [100, 138], [140, 138]].forEach(function (p) { c += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="11" fill="#0b4f5c"/><circle cx="' + (p[0] + 2) + '" cy="' + (p[1] + 3) + '" r="7" fill="#063540"/>'; });
        c += '<path d="M54 92 Q 66 54 110 40" stroke="#fff" stroke-width="12" fill="none" stroke-linecap="round" opacity="0.75"/>';
        c += '<circle cx="152" cy="62" r="6" fill="#fff" opacity="0.8"/>';
        return svg(240, 240, c, defs);
    }

    /** Canica de vidrio con remolino de color y brillo. */
    function canica() {
        var defs = '<radialGradient id="cn" cx="0.38" cy="0.32" r="0.8"><stop offset="0" stop-color="#ffffff" stop-opacity="0.95"/><stop offset="0.35" stop-color="#d0ebff" stop-opacity="0.85"/><stop offset="1" stop-color="#4dabf7" stop-opacity="0.9"/></radialGradient>' +
            '<clipPath id="cnc"><circle cx="120" cy="116" r="82"/></clipPath>';
        var c = sombraPiso(120, 212, 70, 11);
        c += '<circle cx="120" cy="116" r="82" fill="url(#cn)" stroke="#1971c2" stroke-width="5"/>';
        c += '<g clip-path="url(#cnc)">';
        c += '<path d="M40 140 Q 90 60 130 110 Q 170 160 210 80" stroke="#f03e3e" stroke-width="22" fill="none" stroke-linecap="round" opacity="0.85"/>';
        c += '<path d="M40 170 Q 100 110 140 150 Q 170 180 206 130" stroke="#fab005" stroke-width="14" fill="none" stroke-linecap="round" opacity="0.85"/>';
        c += "</g>";
        c += '<ellipse cx="88" cy="76" rx="26" ry="16" fill="#fff" opacity="0.9" transform="rotate(-30 88 76)"/><circle cx="152" cy="160" r="7" fill="#fff" opacity="0.6"/>';
        return svg(240, 240, c, defs);
    }

    /** Taza de cerámica esmaltada, brillante. */
    function taza() {
        var defs = lin("tz", "#ffe066", "#f59f00", false) + lin("tzi", "#e8590c", "#b35000");
        var c = sombraPiso(116, 210, 86, 12);
        c += '<path d="M168 92 Q 220 90 214 138 Q 208 176 164 170" stroke="#d9480f" stroke-width="22" fill="none" stroke-linecap="round"/>';
        c += '<path d="M168 92 Q 220 90 214 138 Q 208 176 164 170" stroke="#ffd43b" stroke-width="12" fill="none" stroke-linecap="round"/>';
        c += '<path d="M36 70 L180 70 L170 186 Q 168 204 148 204 L68 204 Q 48 204 46 186 Z" fill="url(#tz)" stroke="#d9480f" stroke-width="5" stroke-linejoin="round"/>';
        c += '<ellipse cx="108" cy="70" rx="72" ry="16" fill="url(#tzi)" stroke="#d9480f" stroke-width="5"/>';
        c += '<path d="M58 92 Q 56 150 68 186" stroke="#fff" stroke-width="12" fill="none" stroke-linecap="round" opacity="0.75"/>';
        c += '<path d="M86 132 Q 108 152 130 132" stroke="#e8590c" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="92" cy="116" r="5" fill="#e8590c"/><circle cx="124" cy="116" r="5" fill="#e8590c"/>';
        return svg(240, 240, c, defs);
    }

    // ---------------------------------------------------------------- rugosos

    /** Tortuga: caparazón de placas abultadas con surcos. */
    function tortuga() {
        var defs = rad("tc", "#a9e34b", "#2b8a3e", 0.4, 0.3) + rad("tp", "#d8f5a2", "#74b816", 0.4, 0.3) + rad("tk", "#c0eb75", "#5c940d", 0.4, 0.3);
        var c = sombraPiso(120, 206, 100, 12);
        // patas y cabeza
        [[56, 178], [184, 178], [64, 110], [176, 110]].forEach(function (p) { c += '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="20" ry="14" fill="url(#tk)" stroke="#2b8a3e" stroke-width="4"/>'; });
        c += '<ellipse cx="208" cy="146" rx="26" ry="22" fill="url(#tk)" stroke="#2b8a3e" stroke-width="4"/><circle cx="216" cy="140" r="5" fill="#212529"/><path d="M212 154 q8 4 14 -2" stroke="#2b8a3e" stroke-width="3" fill="none" stroke-linecap="round"/>';
        // caparazón
        c += '<path d="M30 168 Q 30 64 120 60 Q 210 64 210 168 Z" fill="url(#tc)" stroke="#1b5e20" stroke-width="6" stroke-linejoin="round"/>';
        // placas abultadas (cada una con su luz) y surcos
        [[120, 108, 26], [76, 130, 22], [164, 130, 22], [100, 150, 18], [140, 150, 18], [80, 94, 16], [160, 94, 16]].forEach(function (p) {
            var d = "";
            for (var k = 0; k < 6; k++) { var a = k * Math.PI / 3 + Math.PI / 6; d += (k ? " L" : "M") + f1(p[0] + Math.cos(a) * p[2]) + " " + f1(p[1] + Math.sin(a) * p[2] * 0.85); }
            c += '<path d="' + d + ' Z" fill="url(#tp)" stroke="#2b8a3e" stroke-width="4" stroke-linejoin="round"/>';
            c += '<circle cx="' + (p[0] - p[2] * 0.3) + '" cy="' + (p[1] - p[2] * 0.3) + '" r="' + f1(p[2] * 0.25) + '" fill="#fff" opacity="0.6"/>';
            c += '<g stroke="#5c940d" stroke-width="2" fill="none" opacity="0.8"><path d="M' + f1(p[0] - p[2] * 0.5) + " " + f1(p[1] + p[2] * 0.2) + " l" + f1(p[2]) + ' 0"/></g>';
        });
        c += '<path d="M30 168 L210 168" stroke="#1b5e20" stroke-width="6"/>';
        c += '<path d="M40 168 Q 120 182 200 168" stroke="#94d82d" stroke-width="10" fill="none" opacity="0.8"/>';
        return svg(240, 240, c, defs);
    }

    /** Maní en su cáscara: dos bultos con red de surcos. */
    function mani() {
        var r = azar(379);
        var defs = rad("mn", "#f3d9a4", "#c08a3e", 0.38, 0.3);
        var c = sombraPiso(120, 206, 90, 12);
        var cuerpo = "M40 120 Q 34 66 84 62 Q 112 62 120 92 Q 128 62 156 62 Q 206 66 200 120 Q 206 176 156 178 Q 128 178 120 148 Q 112 178 84 178 Q 34 176 40 120 Z";
        c += '<g transform="rotate(-14 120 120)">';
        c += '<path d="' + cuerpo + '" fill="url(#mn)" stroke="#7a5418" stroke-width="5" stroke-linejoin="round"/>';
        c += '<clipPath id="mnc"><path d="' + cuerpo + '"/></clipPath><g clip-path="url(#mnc)" stroke="#9c6b24" stroke-width="3" fill="none" stroke-linecap="round">';
        for (var x = 44; x < 200; x += 14) c += '<path d="M' + x + ' 60 Q ' + (x + (r() - 0.5) * 10) + ' 120 ' + x + ' 180"/>';
        for (var i = 0; i < 70; i++) { var px = 44 + r() * 152, py = 66 + r() * 108; c += '<path d="M' + f1(px) + " " + f1(py) + " l" + f1(10 + r() * 6) + " " + f1((r() - 0.5) * 6) + '"/>'; }
        c += "</g>";
        c += '<path d="M60 84 Q 72 72 90 72" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" opacity="0.6"/>';
        c += "</g>";
        return svg(240, 240, c, defs);
    }

    // ---------------------------------------------------------------- esponjosos

    /** Tajada de pan: corteza dorada y miga llena de huequitos. */
    function pan() {
        var r = azar(383);
        var defs = rad("pa", "#fff9db", "#ffe8a3", 0.4, 0.35) + lin("pac", "#e8a33d", "#a8621c");
        var c = sombraPiso(120, 212, 92, 12);
        var forma = "M50 210 L50 104 Q 22 96 26 64 Q 34 26 84 30 Q 120 18 156 30 Q 206 26 214 64 Q 218 96 190 104 L190 210 Z";
        c += '<path d="' + forma + '" fill="url(#pac)" stroke="#7a4310" stroke-width="5" stroke-linejoin="round"/>';
        var miga = "M62 198 L62 96 Q 38 88 42 66 Q 48 42 88 44 Q 120 34 152 44 Q 192 42 198 66 Q 202 88 178 96 L178 198 Z";
        c += '<path d="' + miga + '" fill="url(#pa)"/>';
        c += '<clipPath id="pam"><path d="' + miga + '"/></clipPath><g clip-path="url(#pam)">';
        for (var i = 0; i < 60; i++) {
            var x = 50 + r() * 140, y = 50 + r() * 148, rx = 2.5 + r() * 5;
            c += '<ellipse cx="' + f1(x) + '" cy="' + f1(y) + '" rx="' + f1(rx) + '" ry="' + f1(rx * (0.5 + r() * 0.4)) + '" fill="#e9c46a" stroke="#d4a24c" stroke-width="1"/>';
        }
        c += "</g>";
        c += '<path d="M70 64 Q 96 52 124 56" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" opacity="0.7"/>';
        return svg(240, 240, c, defs);
    }

    // ---------------------------------------------------------------- segunda tanda (2026-12-02): más lisos, rugosos y esponjosos

    /** Huevo en su huevera: cáscara lisa con un gran brillo. */
    function huevo() {
        var defs = rad("hv", "#ffffff", "#f1dcc0", 0.38, 0.28) + lin("hvc", "#74c0fc", "#1c7ed6");
        var c = sombraPiso(120, 214, 70, 11);
        c += '<path d="M74 150 L166 150 Q 166 186 136 192 L136 204 L160 210 L80 210 L104 204 L104 192 Q 74 186 74 150 Z" fill="url(#hvc)" stroke="#1864ab" stroke-width="5" stroke-linejoin="round"/>';
        c += '<path d="M120 26 Q 176 30 180 108 Q 180 168 120 170 Q 60 168 60 108 Q 64 30 120 26 Z" fill="url(#hv)" stroke="#b08968" stroke-width="5"/>';
        c += '<path d="M74 150 L166 150 Q 160 160 120 162 Q 80 160 74 150 Z" fill="#4dabf7" stroke="#1864ab" stroke-width="4"/>';
        c += '<ellipse cx="96" cy="72" rx="14" ry="28" fill="#fff" opacity="0.95" transform="rotate(20 96 72)"/><circle cx="104" cy="112" r="6" fill="#fff" opacity="0.8"/>';
        c += '<path d="M86 166 Q 88 184 100 188" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.6"/>';
        return svg(240, 240, c, defs);
    }

    /** Plato de loza visto en diagonal, con borde azul y reflejo. */
    function plato() {
        var defs = rad("pl", "#ffffff", "#e9ecef", 0.4, 0.35);
        var c = sombraPiso(120, 186, 106, 14);
        c += '<ellipse cx="120" cy="128" rx="106" ry="60" fill="url(#pl)" stroke="#1864ab" stroke-width="5"/>';
        c += '<ellipse cx="120" cy="128" rx="90" ry="49" fill="none" stroke="#4dabf7" stroke-width="7"/>';
        c += '<ellipse cx="120" cy="132" rx="60" ry="30" fill="#f8f9fa" stroke="#ced4da" stroke-width="3"/>';
        c += '<path d="M44 112 Q 70 82 128 78" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round" opacity="0.95"/>';
        c += '<path d="M150 150 Q 172 146 184 132" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" opacity="0.8"/>';
        return svg(240, 240, c, defs);
    }

    /** Espejo de mano: marco rosado y vidrio con reflejos. */
    function espejo() {
        var defs = lin("ev", "#e7f5ff", "#a5d8ff") + lin("em", "#f783ac", "#c2255c");
        var c = sombraPiso(124, 216, 70, 10);
        c += '<rect x="108" y="138" width="28" height="76" rx="13" fill="url(#em)" stroke="#a61e4d" stroke-width="5" transform="rotate(14 122 176)"/>';
        c += '<circle cx="112" cy="92" r="74" fill="url(#em)" stroke="#a61e4d" stroke-width="5"/>';
        c += '<circle cx="112" cy="92" r="58" fill="url(#ev)" stroke="#a61e4d" stroke-width="4"/>';
        c += '<path d="M70 80 L104 46 M78 104 L124 58" stroke="#fff" stroke-width="10" stroke-linecap="round" opacity="0.9"/>';
        c += '<path d="M128 132 L150 110" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity="0.7"/>';
        [[112, 20], [176, 72], [48, 72], [150, 150], [74, 150]].forEach(function (p) { c += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="6" fill="#ffd43b" stroke="#e67700" stroke-width="2"/>'; });
        return svg(240, 240, c, defs);
    }

    /** Banano: cáscara lisa y brillante con las puntas cafés. */
    function banano() {
        var defs = lin("bn", "#fff3bf", "#fab005");
        var c = sombraPiso(120, 196, 96, 12);
        var cuerpo = "M30 92 Q 52 184 140 178 Q 196 172 214 112 Q 214 104 206 106 Q 184 150 134 152 Q 72 154 48 86 Q 42 76 30 92 Z";
        c += '<path d="' + cuerpo + '" fill="url(#bn)" stroke="#c77700" stroke-width="5" stroke-linejoin="round"/>';
        c += '<path d="M44 96 Q 70 164 138 166 Q 186 164 206 116" stroke="#f59f00" stroke-width="3" fill="none" opacity="0.8"/>';
        c += '<path d="M60 112 Q 84 150 126 156" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" opacity="0.85"/>';
        c += '<path d="M30 92 Q 26 76 36 66 L46 70 Q 44 82 48 86 Z" fill="#8a5a2b" stroke="#5c3a17" stroke-width="3"/>';
        c += '<path d="M206 106 L214 112 Q 218 118 212 122 Z" fill="#5c3a17"/>';
        return svg(240, 240, c, defs);
    }

    /** Aguacate entero: piel verde oscura llena de granitos. */
    function aguacate() {
        var r = azar(401);
        var defs = rad("ag", "#74b816", "#2b4a10", 0.38, 0.3);
        var c = sombraPiso(120, 214, 70, 11);
        var forma = "M120 30 Q 150 30 158 70 Q 196 110 192 156 Q 186 206 120 208 Q 54 206 48 156 Q 44 110 82 70 Q 90 30 120 30 Z";
        c += '<path d="' + forma + '" fill="url(#ag)" stroke="#1d3008" stroke-width="5"/>';
        c += '<clipPath id="agc"><path d="' + forma + '"/></clipPath><g clip-path="url(#agc)">';
        for (var i = 0; i < 150; i++) {
            var x = 50 + r() * 140, y = 34 + r() * 172, s = 2.5 + r() * 3.5;
            c += '<circle cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + f1(s) + '" fill="' + (i % 3 ? "#1d3008" : "#94d82d") + '" opacity="' + (i % 3 ? 0.55 : 0.75) + '"/>';
        }
        c += "</g>";
        c += '<path d="M116 30 Q 112 14 122 8" stroke="#5c3a17" stroke-width="7" fill="none" stroke-linecap="round"/>';
        c += '<path d="M122 14 Q 150 0 168 14 Q 146 30 122 14 Z" fill="#51cf66" stroke="#2b8a3e" stroke-width="3"/>';
        c += '<path d="M78 100 Q 70 130 78 160" stroke="#c0eb75" stroke-width="7" fill="none" stroke-linecap="round" opacity="0.5"/>';
        return svg(240, 240, c, defs);
    }

    /** Brócoli: el arbolito con su copa llena de bolitas (rugoso). */
    function brocoli() {
        var r = azar(457);
        var defs = lin("brt", "#b2f2bb", "#69db7c") + rad("brc", "#8ce99a", "#2b8a3e", 0.38, 0.3);
        var c = sombraPiso(120, 214, 70, 11);
        c += '<path d="M100 214 Q 96 170 82 140 L104 132 Q 116 164 120 150 Q 126 166 138 132 L160 140 Q 144 170 140 214 Z" fill="url(#brt)" stroke="#2b8a3e" stroke-width="5" stroke-linejoin="round"/>';
        c += '<path d="M112 206 Q 110 180 106 160" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.6"/>';
        var copa = [[64, 104, 40], [120, 78, 48], [176, 104, 40], [92, 128, 34], [150, 128, 34], [120, 112, 36]];
        copa.forEach(function (b) { c += '<circle cx="' + b[0] + '" cy="' + b[1] + '" r="' + b[2] + '" fill="url(#brc)" stroke="#1b5e20" stroke-width="5"/>'; });
        for (var i = 0; i < 110; i++) {
            var b = copa[i % copa.length], a = r() * Math.PI * 2, d = Math.sqrt(r()) * (b[2] - 6), x = b[0] + Math.cos(a) * d, y = b[1] + Math.sin(a) * d, s = 4 + r() * 3.5;
            c += '<circle cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + f1(s) + '" fill="' + (i % 3 ? "#2f9e44" : "#51cf66") + '" stroke="#1b5e20" stroke-width="1.5"/>';
            if (i % 4 === 0) c += '<circle cx="' + f1(x - s * 0.3) + '" cy="' + f1(y - s * 0.3) + '" r="' + f1(s * 0.35) + '" fill="#d3f9d8" opacity="0.8"/>';
        }
        return svg(240, 240, c, defs);
    }

    /** Sapito: piel con verrugas (bultos) y ojos saltones. */
    function sapo() {
        var r = azar(419);
        var defs = rad("sp", "#a9e34b", "#5c7f1a", 0.4, 0.3) + rad("spv", "#d8f5a2", "#82a81f", 0.35, 0.3);
        var c = sombraPiso(120, 212, 96, 12);
        // patas
        c += '<ellipse cx="50" cy="190" rx="34" ry="16" fill="url(#sp)" stroke="#3d5a0e" stroke-width="4"/><ellipse cx="190" cy="190" rx="34" ry="16" fill="url(#sp)" stroke="#3d5a0e" stroke-width="4"/>';
        // cuerpo
        c += '<ellipse cx="120" cy="140" rx="92" ry="64" fill="url(#sp)" stroke="#3d5a0e" stroke-width="5"/>';
        c += '<ellipse cx="120" cy="170" rx="56" ry="28" fill="#f4fce3" stroke="#82a81f" stroke-width="3"/>';
        // verrugas
        for (var i = 0; i < 30; i++) {
            var a = r() * Math.PI * 2, d = 0.35 + r() * 0.55, x = 120 + Math.cos(a) * 84 * d, y = 128 + Math.sin(a) * 50 * d;
            if (y > 150 && Math.abs(x - 120) < 60) continue;
            var s = 4 + r() * 6;
            c += '<circle cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + f1(s) + '" fill="url(#spv)" stroke="#5c7f1a" stroke-width="2"/>';
        }
        // ojos
        [80, 160].forEach(function (x) {
            c += '<circle cx="' + x + '" cy="80" r="24" fill="url(#sp)" stroke="#3d5a0e" stroke-width="4"/><circle cx="' + x + '" cy="80" r="15" fill="#fff"/><circle cx="' + (x + 2) + '" cy="82" r="8" fill="#212529"/><circle cx="' + (x - 2) + '" cy="77" r="3" fill="#fff"/>';
        });
        c += '<path d="M92 128 Q 120 146 148 128" stroke="#3d5a0e" stroke-width="4" fill="none" stroke-linecap="round"/>';
        return svg(240, 240, c, defs);
    }

    /** Tajada de ponqué: miga llena de huequitos, crema arriba y una cereza. */
    function ponque() {
        var r = azar(431);
        var defs = lin("pqf", "#ffe8a3", "#f4c56a") + lin("pql", "#f0b84e", "#c98a2e", false);
        var c = sombraPiso(118, 210, 100, 12);
        c += '<path d="M26 120 L196 70 L214 172 L44 204 Z" fill="url(#pqf)" stroke="#9c6b24" stroke-width="5" stroke-linejoin="round"/>';
        c += '<path d="M196 70 L214 172 L226 158 L210 64 Z" fill="url(#pql)" stroke="#9c6b24" stroke-width="4" stroke-linejoin="round"/>';
        c += '<clipPath id="pqc"><path d="M26 120 L196 70 L214 172 L44 204 Z"/></clipPath><g clip-path="url(#pqc)">';
        for (var i = 0; i < 70; i++) {
            var x = 30 + r() * 184, y = 80 + r() * 124, s = 2.5 + r() * 4.5;
            c += '<ellipse cx="' + f1(x) + '" cy="' + f1(y) + '" rx="' + f1(s) + '" ry="' + f1(s * 0.7) + '" fill="#e0a340" stroke="#c98a2e" stroke-width="1"/>';
        }
        c += "</g>";
        c += '<path d="M18 118 Q 40 100 60 112 Q 80 92 104 104 Q 126 84 148 94 Q 170 72 202 68 L196 80 L30 128 Z" fill="#fff0f6" stroke="#e64980" stroke-width="4" stroke-linejoin="round"/>';
        c += '<circle cx="118" cy="78" r="15" fill="#e03131" stroke="#a51111" stroke-width="3"/><circle cx="113" cy="73" r="4" fill="#fff" opacity="0.8"/><path d="M120 64 Q 126 46 140 40" stroke="#2b8a3e" stroke-width="4" fill="none" stroke-linecap="round"/>';
        return svg(240, 240, c, defs);
    }

    /** Colchón gordito con una almohada encima: tela acolchada con botones y bordes inflados. */
    function colchon() {
        var defs = lin("cct", "#ffffff", "#dbe4ff") + lin("ccf", "#bac8ff", "#91a7ff") + rad("cca", "#ffffff", "#ffe3e3", 0.4, 0.3);
        var c = sombraPiso(120, 200, 108, 13);
        var arriba = "M18 118 Q 14 104 30 98 L74 70 Q 82 64 96 64 L212 64 Q 228 66 222 80 L184 116 Q 176 122 162 122 L34 122 Q 20 122 18 118 Z";
        c += '<path d="M18 118 L18 164 Q 18 178 34 178 L162 178 Q 176 178 184 170 L222 128 L222 80 L184 116 Q 176 122 162 122 L34 122 Q 20 122 18 118 Z" fill="url(#ccf)" stroke="#3b5bdb" stroke-width="5" stroke-linejoin="round"/>';
        c += '<path d="' + arriba + '" fill="url(#cct)" stroke="#3b5bdb" stroke-width="5" stroke-linejoin="round"/>';
        c += '<path d="M34 112 L80 78 L206 76" stroke="#748ffc" stroke-width="3" fill="none" stroke-dasharray="6 5"/>';
        [[62, 102], [100, 102], [138, 102], [176, 98], [92, 82], [130, 82], [168, 82], [204, 78]].forEach(function (p) {
            c += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="4" fill="#4c6ef5"/>';
            c += '<path d="M' + (p[0] - 12) + " " + (p[1] - 4) + " Q " + p[0] + " " + (p[1] + 4) + " " + (p[0] + 12) + " " + (p[1] - 4) + '" stroke="#bac8ff" stroke-width="2.5" fill="none"/>';
        });
        for (var x = 26; x < 170; x += 36) c += '<path d="M' + x + ' 130 Q ' + (x + 18) + ' 150 ' + (x + 36) + ' 130 M' + x + ' 170 Q ' + (x + 18) + ' 150 ' + (x + 36) + ' 170" stroke="#5c7cfa" stroke-width="3" fill="none"/>';
        [44, 80, 116, 152].forEach(function (x) { c += '<circle cx="' + x + '" cy="150" r="4.5" fill="#3b5bdb"/>'; });
        c += '<path d="M140 56 Q 132 40 150 36 Q 184 30 212 40 Q 226 44 220 58 Q 214 70 180 72 Q 148 74 140 56 Z" fill="url(#cca)" stroke="#e03131" stroke-width="4" stroke-linejoin="round"/>';
        c += '<path d="M152 48 Q 180 40 206 46" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.9"/>';
        return svg(240, 240, c, defs);
    }

    /** Mantecada (muffin) en su capacillo, con la copa abombada y porosa. */
    function mantecada() {
        var r = azar(439);
        var defs = rad("mt", "#ffd8a8", "#d9822b", 0.4, 0.3) + lin("mtp", "#ff8787", "#e03131");
        var c = sombraPiso(120, 214, 76, 11);
        c += '<path d="M58 124 L182 124 L166 206 L74 206 Z" fill="url(#mtp)" stroke="#a51111" stroke-width="5" stroke-linejoin="round"/>';
        c += '<g stroke="#ffc9c9" stroke-width="4">';
        for (var x = 70; x <= 172; x += 14) c += '<line x1="' + x + '" y1="128" x2="' + (120 + (x - 120) * 0.76) + '" y2="202"/>';
        c += "</g>";
        var copa = "M46 130 Q 30 108 52 90 Q 60 44 120 40 Q 180 44 188 90 Q 210 108 194 130 Q 120 146 46 130 Z";
        c += '<path d="' + copa + '" fill="url(#mt)" stroke="#9c4a00" stroke-width="5" stroke-linejoin="round"/>';
        c += '<clipPath id="mtc"><path d="' + copa + '"/></clipPath><g clip-path="url(#mtc)">';
        for (var i = 0; i < 55; i++) {
            var px = 46 + r() * 148, py = 46 + r() * 90, s = 2.5 + r() * 4;
            c += '<ellipse cx="' + f1(px) + '" cy="' + f1(py) + '" rx="' + f1(s) + '" ry="' + f1(s * 0.7) + '" fill="#b8651d" opacity="0.6"/>';
        }
        c += "</g>";
        [[96, 70], [140, 66], [120, 96], [82, 104], [160, 100]].forEach(function (p) { c += '<rect x="' + (p[0] - 4) + '" y="' + (p[1] - 7) + '" width="8" height="14" rx="3" fill="#5c2a00" transform="rotate(30 ' + p[0] + " " + p[1] + ')"/>'; });
        c += '<path d="M70 82 Q 86 58 116 52" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" opacity="0.6"/>';
        return svg(240, 240, c, defs);
    }

    /** Pelota de espuma: un poco aplastada, llena de poros. */
    function pelotaEspuma() {
        var r = azar(443);
        var defs = rad("pe", "#fff3bf", "#fd7e14", 0.38, 0.3);
        var c = sombraPiso(120, 206, 90, 13);
        c += '<ellipse cx="120" cy="128" rx="90" ry="78" fill="url(#pe)" stroke="#c2410c" stroke-width="5"/>';
        c += '<clipPath id="pec"><ellipse cx="120" cy="128" rx="88" ry="76"/></clipPath><g clip-path="url(#pec)">';
        for (var i = 0; i < 90; i++) {
            var a = r() * Math.PI * 2, d = Math.sqrt(r()), x = 120 + Math.cos(a) * d * 86, y = 128 + Math.sin(a) * d * 74, s = 2 + r() * 4;
            c += '<ellipse cx="' + f1(x) + '" cy="' + f1(y) + '" rx="' + f1(s) + '" ry="' + f1(s * 0.75) + '" fill="#e8590c" opacity="0.55"/>';
        }
        c += '<path d="M30 128 Q 120 168 210 128" stroke="#fff" stroke-width="10" fill="none" opacity="0.5"/>';
        c += "</g>";
        c += '<ellipse cx="88" cy="88" rx="24" ry="14" fill="#fff" opacity="0.8" transform="rotate(-30 88 88)"/>';
        // dedo que la aprieta: marca hundida
        c += '<ellipse cx="150" cy="110" rx="18" ry="12" fill="#d9480f" opacity="0.35"/>';
        return svg(240, 240, c, defs);
    }

    // ------------------------------------------------------------------ las Cestas Sensoriales (ClasificaPorTextura)

    /** Osito de peluche color caramelo: pelaje con pelusa en todo el borde, orejas y hocico claros. */
    function peluche() {
        var r = azar(41);
        var defs = rad("pl", "#e7b27a", "#a8652c", 0.4, 0.3) + rad("plc", "#fff1dc", "#f0c99a", 0.45, 0.35);
        var c = sombraPiso(120, 218, 80, 11);
        var contorno = [];
        [[72, 62, 26], [168, 62, 26], [120, 104, 54], [120, 176, 60], [66, 166, 22], [174, 166, 22], [86, 212, 22], [154, 212, 22]].forEach(function (b) {
            for (var k = 0; k < 18; k++) { var a = k / 18 * Math.PI * 2; contorno.push([b[0] + Math.cos(a) * b[2], b[1] + Math.sin(a) * b[2], a]); }
        });
        c += pelusaBorde(r, contorno, "#b9733a", 150, 11);
        c += '<circle cx="72" cy="62" r="26" fill="url(#pl)" stroke="#7a4517" stroke-width="4"/><circle cx="168" cy="62" r="26" fill="url(#pl)" stroke="#7a4517" stroke-width="4"/>';
        c += '<circle cx="72" cy="64" r="13" fill="url(#plc)"/><circle cx="168" cy="64" r="13" fill="url(#plc)"/>';
        c += '<ellipse cx="66" cy="166" rx="22" ry="28" fill="url(#pl)" stroke="#7a4517" stroke-width="4" transform="rotate(20 66 166)"/><ellipse cx="174" cy="166" rx="22" ry="28" fill="url(#pl)" stroke="#7a4517" stroke-width="4" transform="rotate(-20 174 166)"/>';
        c += '<ellipse cx="120" cy="176" rx="58" ry="52" fill="url(#pl)" stroke="#7a4517" stroke-width="4"/>';
        c += '<ellipse cx="120" cy="184" rx="32" ry="30" fill="url(#plc)"/>';
        c += '<ellipse cx="86" cy="214" rx="24" ry="16" fill="url(#pl)" stroke="#7a4517" stroke-width="4"/><ellipse cx="154" cy="214" rx="24" ry="16" fill="url(#pl)" stroke="#7a4517" stroke-width="4"/>';
        c += '<ellipse cx="86" cy="216" rx="12" ry="8" fill="url(#plc)"/><ellipse cx="154" cy="216" rx="12" ry="8" fill="url(#plc)"/>';
        c += '<circle cx="120" cy="104" r="54" fill="url(#pl)" stroke="#7a4517" stroke-width="4"/>';
        c += '<ellipse cx="120" cy="124" rx="26" ry="20" fill="url(#plc)"/>';
        c += '<ellipse cx="120" cy="116" rx="10" ry="7" fill="#4a2c14"/><path d="M120 123 v8 M120 131 q -9 8 -16 2 M120 131 q 9 8 16 2" stroke="#4a2c14" stroke-width="3.5" fill="none" stroke-linecap="round"/>';
        c += '<circle cx="98" cy="96" r="7" fill="#2b1a0e"/><circle cx="142" cy="96" r="7" fill="#2b1a0e"/><circle cx="100" cy="93" r="2.5" fill="#fff"/><circle cx="144" cy="93" r="2.5" fill="#fff"/>';
        c += '<circle cx="84" cy="116" r="8" fill="#ff8fab" opacity="0.55"/><circle cx="156" cy="116" r="8" fill="#ff8fab" opacity="0.55"/>';
        // pelitos dentro del cuerpo (se ve peludito)
        c += '<g stroke="#8a4d1d" stroke-width="2" stroke-linecap="round" opacity="0.45" fill="none">';
        for (var i = 0; i < 60; i++) {
            var x = 70 + r() * 100, y = 60 + r() * 150;
            if (Math.abs(x - 120) < 30 && y > 110 && y < 140) continue;
            c += '<path d="M' + f1(x) + " " + f1(y) + " q" + f1(2 + r() * 2) + " " + f1(-3 - r() * 3) + " " + f1(4 + r() * 3) + " " + f1(-2 - r() * 4) + '"/>';
        }
        c += "</g>";
        // moño
        c += '<path d="M120 150 L96 138 L98 164 Z M120 150 L144 138 L142 164 Z" fill="#e64980" stroke="#a61e4d" stroke-width="3" stroke-linejoin="round"/><circle cx="120" cy="151" r="7" fill="#f783ac" stroke="#a61e4d" stroke-width="3"/>';
        return svg(240, 240, c, defs);
    }

    /** Retazo de tela de algodón doblado: trama de hilos, flecos blanditos y un pliegue. */
    function telaAlgodon() {
        var r = azar(43);
        var defs = lin("ta", "#a5d8ff", "#5c9ce6") + lin("ta2", "#d0ebff", "#8fc1f5");
        var c = sombraPiso(120, 212, 96, 12, 0.22);
        c += '<path d="M24 92 Q 70 76 120 86 Q 172 74 218 92 L214 186 Q 166 200 120 190 Q 70 202 26 188 Z" fill="url(#ta)" stroke="#1c5fa8" stroke-width="4"/>';
        // trama: hilos cruzados
        c += '<g stroke="#ffffff" stroke-width="2" opacity="0.38">';
        for (var x = 36; x < 212; x += 12) c += '<path d="M' + x + ' 90 Q ' + (x + 3) + ' 140 ' + x + ' 190"/>';
        for (var y = 100; y < 190; y += 12) c += '<path d="M28 ' + y + ' Q 120 ' + (y - 6) + ' 214 ' + y + '"/>';
        c += "</g>";
        // cuadritos de color (tela estampada)
        c += '<g fill="#ffffff" opacity="0.55">';
        for (var i = 0; i < 9; i++) c += '<circle cx="' + (52 + (i % 3) * 66) + '" cy="' + (112 + Math.floor(i / 3) * 28) + '" r="6"/>';
        c += "</g>";
        // pliegue superior doblado
        c += '<path d="M24 92 Q 70 76 120 86 Q 172 74 218 92 Q 196 116 160 112 Q 120 104 80 116 Q 46 120 24 92 Z" fill="url(#ta2)" stroke="#1c5fa8" stroke-width="3.5"/>';
        c += '<path d="M54 98 Q 110 88 176 96" stroke="#ffffff" stroke-width="6" stroke-linecap="round" fill="none" opacity="0.8"/>';
        // flecos blanditos abajo
        var flecos = [];
        for (var k = 0; k < 32; k++) flecos.push([30 + k * 6, 189 + Math.sin(k) * 3, Math.PI / 2]);
        c += pelusaBorde(r, flecos, "#4d8fd6", 60, 12);
        return svg(240, 240, c, defs);
    }

    // ================================================================== fichas del inventario
    //
    // cualidad: la textura principal entre las cinco (suave, aspero, liso, rugoso, esponjoso).
    // En los juegos de solo dos categorías se agrupan: rugoso → áspero, esponjoso → suave; los lisos no entran.
    // edad: edad mínima (años) para que el objeto salga solo (lo que un niño menor quizá no conoce).
    // Un objeto entra al inventario solo si su textura es clara para un niño de 3 a 6 años.

    var FICHAS = {
        // suaves
        pluma: { nombre: "Pluma", cualidad: "suave", color: "#b197fc", frase: "¡La pluma es suavecita!", dibujo: pluma },
        seda: { nombre: "Pañuelo de seda", cualidad: "suave", color: "#e599f7", frase: "¡La seda es suave y resbalosa!", dibujo: seda },
        pompon: { nombre: "Pompón", cualidad: "suave", color: "#ff8fab", frase: "¡El pompón es suavecito!", dibujo: pompon },
        conejo: { nombre: "Conejito de peluche", cualidad: "suave", color: "#dee2e6", frase: "¡El conejito es muy suave!", dibujo: conejo },
        lana: { nombre: "Ovillo de lana", cualidad: "suave", color: "#ff922b", frase: "¡La lana es suave y calientita!", dibujo: lana },
        toalla: { nombre: "Toalla", cualidad: "suave", color: "#74c0fc", frase: "¡La toalla es suave y peludita!", dibujo: toalla },
        algodon: { nombre: "Copo de algodón", cualidad: "suave", color: "#f1f3f5", frase: "¡El algodón es súper suave!", dibujo: algodon },
        gorro: { nombre: "Gorro de lana", cualidad: "suave", color: "#ff8787", frase: "¡El gorro es suave y calientito!", dibujo: gorro },
        pollito: { nombre: "Pollito de peluche", cualidad: "suave", color: "#ffd43b", frase: "¡El pollito es suavecito!", dibujo: pollito },
        musgo: { nombre: "Musgo del bosque", cualidad: "suave", color: "#8ce99a", frase: "¡El musgo es suave como una alfombra!", dibujo: musgo },
        cobija: { nombre: "Cobija", cualidad: "suave", color: "#faa2c1", frase: "¡La cobija es suavecita y calientita!", dibujo: cobija },
        cojin: { nombre: "Cojín", cualidad: "suave", color: "#b197fc", frase: "¡El cojín es blandito y suave!", dibujo: cojin },
        oveja: { nombre: "Ovejita de lana", cualidad: "suave", color: "#f8f9fa", frase: "¡La lana de la ovejita es muy suave!", dibujo: oveja },
        muneca: { nombre: "Muñeca de trapo", cualidad: "suave", color: "#74c0fc", frase: "¡La muñeca de trapo es suavecita!", dibujo: muneca },
        pantuflas: { nombre: "Pantuflas peludas", cualidad: "suave", color: "#fcc2d7", frase: "¡Las pantuflas son suaves y peludas!", dibujo: pantuflas },
        guante: { nombre: "Guante de lana", cualidad: "suave", color: "#8ce99a", frase: "¡El guante de lana es suave!", dibujo: guante },
        plumero: { nombre: "Plumero", cualidad: "suave", color: "#ffd43b", frase: "¡Las plumas del plumero hacen cosquillas!", dibujo: plumero },
        // soloNombrado: solo entran en el juego que los nombra (no en las rondas armadas con todo el inventario)
        peluche: { nombre: "Osito de peluche", cualidad: "suave", color: "#c98a4f", frase: "¡El peluche es suavecito y peludito!", dibujo: peluche, soloNombrado: true },
        telaAlgodon: { nombre: "Tela de algodón", cualidad: "suave", color: "#74c0fc", frase: "¡La tela de algodón es suave!", dibujo: telaAlgodon, soloNombrado: true },
        // ásperos
        lija: { nombre: "Hoja de lija", cualidad: "aspero", color: "#c98548", frase: "¡La lija raspa!", dibujo: lija },
        estropajo: { nombre: "Estropajo", cualidad: "aspero", color: "#69db7c", frase: "¡El estropajo raspa!", dibujo: estropajo },
        rallador: { nombre: "Rallador", cualidad: "aspero", color: "#adb5bd", frase: "¡El rallador tiene puntitas que raspan!", dibujo: rallador },
        piedraPomez: { nombre: "Piedra pómez", cualidad: "aspero", color: "#ced4da", frase: "¡La piedra pómez es áspera!", dibujo: piedraPomez },
        ladrillo: { nombre: "Ladrillo", cualidad: "aspero", color: "#e8590c", frase: "¡El ladrillo es áspero!", dibujo: ladrillo },
        cepillo: { nombre: "Cepillo", cualidad: "aspero", color: "#e2ad73", frase: "¡Las cerdas del cepillo pican!", dibujo: cepillo },
        piedra: { nombre: "Piedra rugosa", cualidad: "aspero", color: "#868e96", frase: "¡La piedra es áspera!", dibujo: piedra },
        felpudo: { nombre: "Felpudo", cualidad: "aspero", color: "#c48a4a", frase: "¡El felpudo raspa los pies!", dibujo: felpudo },
        cemento: { nombre: "Bloque de cemento", cualidad: "aspero", color: "#adb5bd", frase: "¡El cemento es áspero!", dibujo: cemento },
        ramita: { nombre: "Ramita seca", cualidad: "aspero", color: "#a47148", frase: "¡La ramita seca es áspera!", dibujo: ramita },
        lima: { nombre: "Lima de uñas", cualidad: "aspero", color: "#f06595", frase: "¡La lima raspa!", dibujo: lima, edad: 5 },
        // lisos
        cantoBlanco: { nombre: "Piedra de río", cualidad: "liso", color: "#f8f9fa", frase: "¡La piedra de río es lisita!", dibujo: function () { return canto("#ffffff", "#adb5bd", "#6c757d", 1); } },
        cuchara: { nombre: "Cuchara", cualidad: "liso", color: "#ced4da", frase: "¡La cuchara es lisa!", dibujo: cuchara },
        globo: { nombre: "Globo", cualidad: "liso", color: "#ff6b6b", frase: "¡El globo es liso!", dibujo: globo },
        manzana: { nombre: "Manzana", cualidad: "liso", color: "#fa5252", frase: "¡La manzana es lisita!", dibujo: manzana },
        boton: { nombre: "Botón", cualidad: "liso", color: "#3bc9db", frase: "¡El botón es liso y brillante!", dibujo: boton },
        canica: { nombre: "Canica", cualidad: "liso", color: "#4dabf7", frase: "¡La canica es lisita!", dibujo: canica },
        taza: { nombre: "Taza", cualidad: "liso", color: "#ffd43b", frase: "¡La taza es lisa!", dibujo: taza },
        patito: { nombre: "Patito de hule", cualidad: "liso", color: "#ffd43b", frase: "¡El patito de hule es lisito!", dibujo: patito },
        huevo: { nombre: "Huevo", cualidad: "liso", color: "#f1dcc0", frase: "¡El huevo es liso y redondito!", dibujo: huevo },
        plato: { nombre: "Plato", cualidad: "liso", color: "#4dabf7", frase: "¡El plato es lisito!", dibujo: plato },
        espejo: { nombre: "Espejo", cualidad: "liso", color: "#a5d8ff", frase: "¡El espejo es liso y brilla!", dibujo: espejo },
        banano: { nombre: "Banano", cualidad: "liso", color: "#fab005", frase: "¡La cáscara del banano es lisita!", dibujo: banano },
        // rugosos
        corteza: { nombre: "Corteza de árbol", cualidad: "rugoso", color: "#8d6340", frase: "¡La corteza tiene grietas!", dibujo: corteza },
        pina: { nombre: "Piña", cualidad: "rugoso", color: "#fab005", frase: "¡La piña tiene escamas!", dibujo: pina },
        nuez: { nombre: "Nuez", cualidad: "rugoso", color: "#c08552", frase: "¡La nuez está llena de arruguitas!", dibujo: nuez },
        coco: { nombre: "Coco", cualidad: "rugoso", color: "#8a5a2b", frase: "¡El coco tiene pelitos duros!", dibujo: coco },
        tortuga: { nombre: "Caparazón de tortuga", cualidad: "rugoso", color: "#82c91e", frase: "¡El caparazón tiene bultitos!", dibujo: tortuga },
        mani: { nombre: "Maní", cualidad: "rugoso", color: "#e3b77c", frase: "¡La cáscara del maní tiene surcos!", dibujo: mani },
        almendra: { nombre: "Almendra", cualidad: "rugoso", color: "#d9883a", frase: "¡La almendra tiene huequitos!", dibujo: almendra },
        aguacate: { nombre: "Aguacate", cualidad: "rugoso", color: "#5c7f1a", frase: "¡La piel del aguacate tiene granitos!", dibujo: aguacate },
        brocoli: { nombre: "Brócoli", cualidad: "rugoso", color: "#2f9e44", frase: "¡El brócoli tiene muchas bolitas!", dibujo: brocoli },
        sapo: { nombre: "Sapito", cualidad: "rugoso", color: "#82c91e", frase: "¡El sapito tiene bolitas en la piel!", dibujo: sapo },
        // esponjosos
        esponja: { nombre: "Esponja", cualidad: "esponjoso", color: "#ffe066", frase: "¡La esponja se aplasta y vuelve!", dibujo: esponja },
        malvavisco: { nombre: "Malvavisco", cualidad: "esponjoso", color: "#ffdeeb", frase: "¡El malvavisco es blandito!", dibujo: malvavisco },
        almohada: { nombre: "Almohada", cualidad: "esponjoso", color: "#bac8ff", frase: "¡La almohada es blandita!", dibujo: almohada },
        pan: { nombre: "Tajada de pan", cualidad: "esponjoso", color: "#ffe8a3", frase: "¡El pan es blandito y esponjoso!", dibujo: pan },
        ponque: { nombre: "Ponqué", cualidad: "esponjoso", color: "#ffd8a8", frase: "¡El ponqué es esponjosito!", dibujo: ponque },
        colchon: { nombre: "Colchón", cualidad: "esponjoso", color: "#a5d8ff", frase: "¡El colchón se hunde y vuelve a subir!", dibujo: colchon },
        mantecada: { nombre: "Mantecada", cualidad: "esponjoso", color: "#ffa94d", frase: "¡La mantecada es blandita!", dibujo: mantecada },
        pelotaEspuma: { nombre: "Pelota de espuma", cualidad: "esponjoso", color: "#fd7e14", frase: "¡La pelota de espuma se aplasta!", dibujo: pelotaEspuma }
    };

    var CUALIDADES = ["suave", "aspero", "liso", "rugoso", "esponjoso"];
    var BINARIA = { suave: "suave", esponjoso: "suave", aspero: "aspero", rugoso: "aspero", liso: null };

    // ------------------------------------------------------------------ API

    /** Todos los dibujos como [clave, svg, escala] (lo mismo que daba ObjetosTextura.lista()). */
    function lista() {
        var fuera = [];
        Object.keys(FICHAS).forEach(function (id) { fuera.push([id, FICHAS[id].dibujo(), 1.6]); });
        return fuera.concat([
            ["bloque", bloque(), 1.6],
            ["piedraNegra", canto("#868e96", "#212529", "#000000", 2), 1.6], ["concha", concha(), 1.6],
            ["nuezMitadI", nuezMitad("i"), 1.4], ["nuezMitadD", nuezMitad("d"), 1.4],
            ["almendraMitadI", almendraMitad("i"), 1.4], ["almendraMitadD", almendraMitad("d"), 1.4],
            ["nido", nido(), 1.3], ["cestaPompon", cestaPompon(), 1.3],
            ["carrito", carrito(false), 1.4], ["carritoPulido", carrito(true), 1.4],
            ["barco", barco(false), 1.4], ["barcoPulido", barco(true), 1.4],
            ["avion", avion(false), 1.4], ["avionPulido", avion(true), 1.4]
        ]);
    }

    /** SVG del dibujo de un objeto del inventario (o null). */
    function svgDe(id) { var f = FICHAS[id]; return f ? f.dibujo() : null; }

    /**
     * Dibujos de objetos del inventario listos para rasterizar: [["obj-<id>", svg, escala], …].
     * `ids`: solo esos (los demás se omiten); `salvo`: claves que el juego ya dibuja a su manera.
     */
    function dibujos(ids, escala, salvo) {
        var quiero = ids && ids.length ? ids : Object.keys(FICHAS);
        var fuera = [], vistos = {};
        quiero.forEach(function (id) {
            var f = FICHAS[id], clave = "obj-" + id;
            if (!f || vistos[clave] || (salvo && salvo[clave])) return;
            vistos[clave] = true;
            fuera.push([clave, f.dibujo(), escala || 1.4]);
        });
        return fuera;
    }

    /** Ids que un juego nombra en su config: objetos y bancos/pools/protagonistas de cada reto. */
    function idsNombrados(config) {
        var ids = {};
        Object.keys((config && config.objetos) || {}).forEach(function (id) { ids[id] = true; });
        ((config && config.retos) || []).forEach(function (r) {
            [r.primero, r.objeto].forEach(function (id) { if (typeof id === "string") ids[id] = true; });
            [r.banco, r.suaves, r.asperos, r.objetos].forEach(function (l) { (Array.isArray(l) ? l : []).forEach(function (id) { ids[id] = true; }); });
        });
        return ids;
    }

    /**
     * Objetos de un juego: la ficha del inventario + lo que el config del juego le cambie (nombre, frase, dibujo…).
     * opciones.binario: true en los juegos de solo suave/áspero (la clase se agrupa y los lisos no entran).
     * opciones.edad: edad del jugador; los objetos con edad mínima mayor no entran solos.
     * opciones.todos: true en los juegos que arman sus rondas con todos los objetos (sin banco por reto): entra todo el
     * inventario que les sirve. Si no, entran solo los objetos que el config nombra (objetos, bancos, pools).
     */
    function combinar(config, opciones) {
        opciones = opciones || {};
        var propios = (config && config.objetos) || {};
        var nombrados = idsNombrados(config);
        var todos = !!opciones.todos;
        var fuera = {};
        var poner = function (id) {
            var f = FICHAS[id], p = propios[id];
            if (!f && !p) return;
            var clase = f ? (opciones.binario ? BINARIA[f.cualidad] : f.cualidad) : null;
            var o = {};
            if (f) { o.nombre = f.nombre; o.clase = clase; o.cualidad = f.cualidad; o.color = f.color; o.frase = f.frase; }
            if (p) Object.keys(p).forEach(function (k) { o[k] = p[k]; });
            if (!o.clase) return;
            fuera[id] = o;
        };
        Object.keys(nombrados).forEach(poner);
        if (todos) Object.keys(FICHAS).forEach(function (id) {
            if (fuera[id]) return;
            var f = FICHAS[id];
            if (f.soloNombrado) return;
            if (opciones.edad && f.edad && Number(opciones.edad) < f.edad) return;
            poner(id);
        });
        return fuera;
    }

    /** Ids del inventario con esa cualidad (o clase binaria si binario). */
    function ids(filtro) {
        filtro = filtro || {};
        return Object.keys(FICHAS).filter(function (id) {
            var f = FICHAS[id];
            if (filtro.edad && f.edad && Number(filtro.edad) < f.edad) return false;
            if (!filtro.cualidad) return true;
            return (filtro.binario ? BINARIA[f.cualidad] : f.cualidad) === filtro.cualidad;
        });
    }

    function ficha(id) {
        var f = FICHAS[id];
        return f ? { id: id, nombre: f.nombre, cualidad: f.cualidad, clase2: BINARIA[f.cualidad], color: f.color, frase: f.frase, edad: f.edad || 3 } : null;
    }

    var api = {
        CUALIDADES: CUALIDADES.slice(),
        lista: lista,
        svgDe: svgDe,
        dataUri: function (id) { var s = svgDe(id); return s ? "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s) : null; },
        dibujos: dibujos,
        combinar: combinar,
        ids: ids,
        ficha: ficha
    };
    global.InventarioTexturas = api;
    // compatibilidad: lo que antes daba objetos.js
    global.ObjetosTextura = { lista: lista };
})(typeof window !== "undefined" ? window : globalThis);
