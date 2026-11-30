/**
 * ObjetosTextura — los objetos que se tocan en "Encuentra la textura" (window.ObjetosTextura.lista()), comunes a los
 * tres juegos: muestras de 240 × 240 y juguetes de madera para pulir. Cada escenario (escenario-*.js) trae sus propios
 * dibujos de fondo, mesa, bandeja, cajitas y contenedor. Todo es SVG propio con degradados, luces y sombras.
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

    function lista() {
        return [
            ["ladrillo", ladrillo(), 1.6],
            ["rallador", rallador(), 1.6],
            ["piedraPomez", piedraPomez(), 1.6],
            ["lana", lana(), 1.6],
            ["globo", globo(), 1.6],
            ["manzana", manzana(), 1.6],
            ["patito", patito(), 1.6],
            ["pompon", pompon(), 1.6],
            ["toalla", toalla(), 1.6],
            ["conejo", conejo(), 1.6],
            ["malvavisco", malvavisco(), 1.6],
            ["bloque", bloque(), 1.6],
            ["cantoBlanco", canto("#ffffff", "#adb5bd", "#6c757d", 1), 1.6],
            ["piedraNegra", canto("#868e96", "#212529", "#000000", 2), 1.6],
            ["concha", concha(), 1.6],
            ["cuchara", cuchara(), 1.6],
            ["nuez", nuez(), 1.4],
            ["nuezMitadI", nuezMitad("i"), 1.4],
            ["nuezMitadD", nuezMitad("d"), 1.4],
            ["almendra", almendra(), 1.4],
            ["almendraMitadI", almendraMitad("i"), 1.4],
            ["almendraMitadD", almendraMitad("d"), 1.4],
            ["nido", nido(), 1.3],
            ["cestaPompon", cestaPompon(), 1.3],
            ["lija", lija(), 1.6],
            ["corteza", corteza(), 1.6],
            ["pina", pina(), 1.6],
            ["estropajo", estropajo(), 1.6],
            ["cepillo", cepillo(), 1.6],
            ["pluma", pluma(), 1.6],
            ["seda", seda(), 1.6],
            ["carrito", carrito(false), 1.4],
            ["carritoPulido", carrito(true), 1.4],
            ["barco", barco(false), 1.4],
            ["barcoPulido", barco(true), 1.4],
            ["avion", avion(false), 1.4],
            ["avionPulido", avion(true), 1.4]
        ];
    }

    global.ObjetosTextura = { lista: lista };
})(typeof window !== "undefined" ? window : global);
