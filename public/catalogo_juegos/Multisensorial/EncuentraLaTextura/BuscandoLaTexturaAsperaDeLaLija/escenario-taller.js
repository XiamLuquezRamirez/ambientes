/**
 * EscenarioFondo "taller" — «El taller de Zeus» para "¡Buscando la textura áspera de la lija!".
 *
 * Trae los dibujos del escenario (pared de tablones, ventana con jardín, tablero de herramientas, estante con el gato,
 * lámpara, banco de carpintero, bandeja de fieltro, cajitas misteriosas y caja de herramientas en dos capas) y las
 * reacciones: las herramientas y la lámpara se mecen como péndulos, el gato cambia de cara, el pajarito llega a la
 * ventana y el rayo de sol se llena de polvillo. La escena (escena-textura.js) instala estos métodos en sí misma y los
 * llama: crearFondo, luzFondo(nivel), ambienteFondo(tipo) y actualizarFondo(dt, t).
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

    function fondoTaller() {
        var r = azar(41);
        var defs = lin("pared", "#d79b62", "#a9693a") + lin("piso", "#9a6438", "#6b4123") + lin("viga", "#6b4123", "#4a2a14") +
            lin("cielo", "#7fd0ff", "#e6f7ff") + lin("loma", "#8fd96a", "#4fa83c") + lin("marcoV", "#f4d3a5", "#c89660") +
            lin("tablero", "#e6c79d", "#cfa673") + lin("estante", "#b8804a", "#7d4f28") +
            '<radialGradient id="rincon" cx="0.5" cy="0.4" r="0.75"><stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#2b1405" stop-opacity="0.45"/></radialGradient>';
        var c = '<rect width="1600" height="900" fill="url(#pared)"/>';
        // tablones verticales de la pared, cada uno con su tono, vetas, nudos y clavos
        for (var x = 0; x < 1600; x += 112) {
            var t = r();
            c += '<rect x="' + x + '" y="40" width="112" height="660" fill="' + (t < 0.33 ? "#e0a86d" : (t < 0.66 ? "#c98d55" : "#d49a60")) + '" opacity="0.55"/>';
            c += vetasV(r, x + 8, 40, 96, 650, 5, "#8a5228", 0.35);
            c += '<line x1="' + x + '" y1="40" x2="' + x + '" y2="700" stroke="#7a4520" stroke-width="4" opacity="0.7"/>';
            c += '<line x1="' + (x + 3) + '" y1="40" x2="' + (x + 3) + '" y2="700" stroke="#f0c48e" stroke-width="2" opacity="0.5"/>';
            if (r() < 0.6) {
                var kx = x + 20 + r() * 70, ky = 120 + r() * 520;
                c += '<ellipse cx="' + f1(kx) + '" cy="' + f1(ky) + '" rx="' + f1(6 + r() * 6) + '" ry="' + f1(9 + r() * 8) + '" fill="#7a4520" opacity="0.6"/>';
                c += '<ellipse cx="' + f1(kx) + '" cy="' + f1(ky) + '" rx="3" ry="5" fill="#5a3014" opacity="0.7"/>';
            }
            [70, 670].forEach(function (yy) {
                c += '<circle cx="' + (x + 20) + '" cy="' + yy + '" r="4" fill="#5c5c5c"/><circle cx="' + (x + 19) + '" cy="' + (yy - 1) + '" r="1.6" fill="#cfcfcf"/>';
                c += '<circle cx="' + (x + 92) + '" cy="' + yy + '" r="4" fill="#5c5c5c"/><circle cx="' + (x + 91) + '" cy="' + (yy - 1) + '" r="1.6" fill="#cfcfcf"/>';
            });
        }
        // viga del techo
        c += '<rect x="0" y="0" width="1600" height="48" fill="url(#viga)"/>' + vetas(r, 0, 6, 1600, 36, 6, "#2b1405", 0.4);
        c += '<rect x="0" y="44" width="1600" height="6" fill="#2b1405" opacity="0.35"/>';

        // ventana con el jardín afuera
        c += '<rect x="96" y="86" width="388" height="318" rx="14" fill="#5a3014" opacity="0.35"/>';
        c += '<rect x="104" y="92" width="372" height="300" rx="12" fill="url(#marcoV)" stroke="#8a5228" stroke-width="5"/>';
        c += '<rect x="126" y="112" width="328" height="256" fill="url(#cielo)"/>';
        c += '<circle cx="400" cy="160" r="30" fill="#fff3a8"/><circle cx="400" cy="160" r="46" fill="#fff3a8" opacity="0.35"/>';
        c += '<g fill="#ffffff" opacity="0.95"><ellipse cx="200" cy="160" rx="44" ry="16"/><circle cx="184" cy="150" r="16"/><circle cx="210" cy="144" r="20"/></g>';
        c += '<path d="M126 300 Q 220 250 300 285 T 454 270 L454 368 L126 368 Z" fill="url(#loma)"/>';
        c += '<path d="M126 330 Q 260 300 454 330 L454 368 L126 368 Z" fill="#3f9e3a"/>';
        c += '<rect x="352" y="250" width="12" height="60" fill="#7a4520"/><circle cx="358" cy="238" r="34" fill="#3fae4f"/><circle cx="340" cy="252" r="20" fill="#5fd06b"/>';
        for (var fl = 0; fl < 12; fl++) c += '<circle cx="' + f1(140 + r() * 300) + '" cy="' + f1(338 + r() * 24) + '" r="3.5" fill="' + ["#ff8fab", "#ffd43b", "#ffffff"][fl % 3] + '"/>';
        c += '<rect x="284" y="112" width="12" height="256" fill="url(#marcoV)" stroke="#8a5228" stroke-width="2"/>';
        c += '<rect x="126" y="234" width="328" height="12" fill="url(#marcoV)" stroke="#8a5228" stroke-width="2"/>';
        c += '<path d="M134 120 L180 120 L134 190 Z" fill="#ffffff" opacity="0.35"/><path d="M304 120 L330 120 L304 160 Z" fill="#ffffff" opacity="0.3"/>';
        c += '<rect x="90" y="384" width="400" height="22" rx="8" fill="#c89660" stroke="#8a5228" stroke-width="4"/>';
        // macetita en el alféizar
        c += '<path d="M430 352 L470 352 L464 384 L436 384 Z" fill="#e8590c" stroke="#a63d0a" stroke-width="3"/>';
        c += '<g fill="#40c057"><ellipse cx="440" cy="340" rx="8" ry="16" transform="rotate(-25 440 340)"/><ellipse cx="452" cy="334" rx="8" ry="18"/><ellipse cx="462" cy="342" rx="8" ry="15" transform="rotate(25 462 342)"/></g>';

        // tablero perforado de herramientas (las herramientas son piezas sueltas)
        c += '<rect x="1046" y="74" width="470" height="334" rx="10" fill="#5a3014" opacity="0.3"/>';
        c += '<rect x="1054" y="80" width="454" height="318" rx="10" fill="url(#tablero)" stroke="#8a5228" stroke-width="6"/>';
        for (var hx = 1078; hx < 1500; hx += 28) for (var hy = 104; hy < 390; hy += 28) c += '<circle cx="' + hx + '" cy="' + hy + '" r="3.6" fill="#8a5a30" opacity="0.65"/>';
        [1100, 1180, 1262, 1344, 1432].forEach(function (gx) {
            c += '<path d="M' + gx + ' 110 q 0 -14 10 -14" fill="none" stroke="#6c757d" stroke-width="5" stroke-linecap="round"/>';
            c += '<rect x="' + (gx - 22) + '" y="372" width="44" height="12" rx="4" fill="#fff3bf" stroke="#c99a5e" stroke-width="2"/>';
        });

        // estante con frascos, latas y libros (el gato se sienta en él)
        c += '<path d="M660 262 L680 262 L680 300 Q 680 312 668 312 L660 312 Z" fill="#7d4f28"/><path d="M980 262 L1000 262 L1000 312 L992 312 Q 980 312 980 300 Z" fill="#7d4f28"/>';
        c += '<rect x="640" y="246" width="380" height="20" rx="5" fill="url(#estante)" stroke="#5a3014" stroke-width="3"/>';
        // frascos de vidrio con tornillos
        [[680, "#74c0fc"], [728, "#8ce99a"]].forEach(function (fr, i) {
            var fx = fr[0];
            c += '<rect x="' + (fx - 18) + '" y="186" width="36" height="60" rx="8" fill="' + fr[1] + '" opacity="0.35" stroke="#5c7a8a" stroke-width="3"/>';
            c += '<rect x="' + (fx - 20) + '" y="178" width="40" height="12" rx="4" fill="#e03131"/>';
            for (var tn = 0; tn < 7; tn++) c += '<circle cx="' + f1(fx - 10 + r() * 20) + '" cy="' + f1(206 + r() * 34) + '" r="3.5" fill="#868e96" stroke="#495057" stroke-width="1"/>';
            c += '<rect x="' + (fx - 12) + '" y="192" width="5" height="44" rx="2" fill="#ffffff" opacity="0.6"/>';
        });
        // lata de pintura con chorreado
        c += '<rect x="764" y="198" width="54" height="48" rx="6" fill="#4dabf7" stroke="#1864ab" stroke-width="3"/>';
        c += '<ellipse cx="791" cy="198" rx="27" ry="7" fill="#a5d8ff" stroke="#1864ab" stroke-width="3"/>';
        c += '<path d="M772 200 q4 18 0 26 q-4 6 -6 -2 Z" fill="#ffd43b"/><rect x="774" y="214" width="34" height="14" rx="3" fill="#ffffff" opacity="0.7"/>';
        // libros
        [["#e64980", 834, 58], ["#fab005", 852, 52], ["#12b886", 868, 62]].forEach(function (b) {
            c += '<rect x="' + b[1] + '" y="' + (246 - b[2]) + '" width="16" height="' + b[2] + '" rx="2" fill="' + b[0] + '" stroke="#5a3014" stroke-width="2"/>';
            c += '<rect x="' + (b[1] + 3) + '" y="' + (250 - b[2]) + '" width="10" height="4" fill="#ffffff" opacity="0.7"/>';
        });

        // zócalo y piso de tablas
        c += '<rect x="0" y="690" width="1600" height="22" fill="#6b4123"/><rect x="0" y="690" width="1600" height="4" fill="#3d2410" opacity="0.6"/>';
        c += '<rect x="0" y="712" width="1600" height="188" fill="url(#piso)"/>';
        for (var py = 742; py < 900; py += 36) {
            c += '<line x1="0" y1="' + py + '" x2="1600" y2="' + py + '" stroke="#4a2a14" stroke-width="3" opacity="0.55"/>';
            for (var px = (py / 36 % 2) * 120; px < 1600; px += 240) c += '<line x1="' + px + '" y1="' + (py - 36) + '" x2="' + px + '" y2="' + py + '" stroke="#4a2a14" stroke-width="3" opacity="0.4"/>';
        }
        c += vetas(r, 0, 716, 1600, 180, 22, "#3d2410", 0.25);
        // montoncitos de aserrín y virutas en el piso
        [[260, 820], [560, 862], [1110, 846], [1380, 812]].forEach(function (m) {
            c += '<ellipse cx="' + m[0] + '" cy="' + m[1] + '" rx="70" ry="16" fill="#e8c592" opacity="0.85"/>';
            c += '<ellipse cx="' + (m[0] - 10) + '" cy="' + (m[1] - 5) + '" rx="40" ry="9" fill="#f6dcb0"/>';
            for (var v = 0; v < 5; v++) {
                var vx = m[0] - 60 + r() * 120, vy = m[1] - 10 + r() * 16;
                c += '<path d="M' + f1(vx) + " " + f1(vy) + ' q 8 -12 16 -2 q 6 8 -4 10 q -8 0 -6 -6" fill="none" stroke="#d9a35e" stroke-width="3" stroke-linecap="round"/>';
            }
        });
        // escoba y costal de madera a los lados
        c += '<line x1="1556" y1="300" x2="1520" y2="760" stroke="#b5651d" stroke-width="12" stroke-linecap="round"/>';
        c += '<path d="M1488 740 L1556 740 L1572 850 L1470 850 Z" fill="#e8b04a" stroke="#a26b12" stroke-width="4"/>';
        for (var e = 0; e < 9; e++) c += '<line x1="' + (1480 + e * 11) + '" y1="760" x2="' + (1474 + e * 12) + '" y2="848" stroke="#a26b12" stroke-width="2"/>';
        c += '<path d="M40 840 Q 30 700 90 660 Q 150 700 140 840 Z" fill="#c9a26b" stroke="#7d5a2e" stroke-width="4"/>';
        c += '<rect x="58" y="628" width="22" height="70" rx="6" fill="#b07a43" transform="rotate(-12 69 663)"/><rect x="88" y="620" width="22" height="80" rx="6" fill="#c48a52" transform="rotate(10 99 660)"/>';
        // sombra en los rincones
        c += '<rect width="1600" height="900" fill="url(#rincon)"/>';
        return svg(1600, 900, c, defs);
    }

    /** Rayo de sol que entra por la ventana (se suma con ADD). */
    function rayo() {
        var defs = '<linearGradient id="ry" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6d0" stop-opacity="0.75"/><stop offset="1" stop-color="#fff6d0" stop-opacity="0"/></linearGradient>';
        return svg(900, 700, '<path d="M20 20 L340 20 L900 700 L360 700 Z" fill="url(#ry)"/>', defs);
    }

    /** Lámpara colgante (220 × 330), se cuelga del punto (110, 0). */
    function lampara(encendida) {
        var defs = lin("pant", "#2f9e44", "#1b5e2a") + '<radialGradient id="bom" cx="0.5" cy="0.4" r="0.6"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="' + (encendida ? "#ffd43b" : "#e9ecef") + '"/></radialGradient>';
        var c = '<line x1="110" y1="0" x2="110" y2="190" stroke="#343a40" stroke-width="5"/>';
        c += '<rect x="96" y="180" width="28" height="26" rx="5" fill="#868e96" stroke="#495057" stroke-width="3"/>';
        c += '<path d="M40 290 Q 46 214 110 204 Q 174 214 180 290 Z" fill="url(#pant)" stroke="#14421f" stroke-width="5"/>';
        c += '<path d="M66 270 Q 70 228 106 218" fill="none" stroke="#ffffff" stroke-width="7" stroke-linecap="round" opacity="0.45"/>';
        c += '<ellipse cx="110" cy="292" rx="70" ry="12" fill="#14421f"/>';
        c += '<circle cx="110" cy="300" r="22" fill="url(#bom)" stroke="#adb5bd" stroke-width="2"/>';
        return svg(220, 330, c, defs);
    }

    function martillo() {
        var defs = lin("mg", "#e0a86d", "#9c6b3e", false) + lin("mh", "#ced4da", "#495057");
        var c = '<rect x="36" y="10" width="18" height="160" rx="8" fill="url(#mg)" stroke="#6b4123" stroke-width="3"/>';
        c += '<rect x="36" y="20" width="18" height="40" rx="6" fill="#e03131"/>';
        c += '<path d="M8 168 L82 168 L86 196 L4 196 Z" fill="url(#mh)" stroke="#343a40" stroke-width="3"/>';
        c += '<path d="M4 196 Q -6 186 2 174" fill="none" stroke="#343a40" stroke-width="5"/>';
        c += '<rect x="12" y="172" width="60" height="5" fill="#ffffff" opacity="0.6"/>';
        return svg(90, 210, c, defs);
    }

    function serrucho() {
        var defs = lin("sh", "#f1f3f5", "#adb5bd", false);
        var c = '<path d="M40 70 L100 70 L100 250 L40 210 Z" fill="url(#sh)" stroke="#495057" stroke-width="3"/>';
        var d = "M40 210";
        for (var i = 0; i < 14; i++) d += " L" + f1(40 + i * 4.3 + 2) + " " + f1(210 + i * 2.9 + 6) + " L" + f1(40 + (i + 1) * 4.3) + " " + f1(210 + (i + 1) * 2.9);
        c += '<path d="' + d + '" fill="none" stroke="#495057" stroke-width="2"/>';
        c += '<path d="M24 6 L106 6 Q 118 6 118 20 L118 74 L22 74 Q 12 74 12 62 L12 20 Q 12 6 24 6 Z" fill="#f08c00" stroke="#a65e00" stroke-width="4"/>';
        c += '<rect x="38" y="24" width="54" height="30" rx="14" fill="#5a3014"/>';
        c += '<rect x="56" y="90" width="30" height="5" fill="#ffffff" opacity="0.7"/>';
        return svg(130, 260, c, defs);
    }

    function destornillador() {
        var c = '<path d="M14 10 Q 14 4 20 4 L44 4 Q 50 4 50 10 L48 96 Q 32 104 16 96 Z" fill="#1c7ed6" stroke="#0b4a8a" stroke-width="3"/>';
        c += '<rect x="22" y="14" width="6" height="74" rx="3" fill="#ffffff" opacity="0.45"/>';
        c += '<rect x="27" y="100" width="10" height="100" fill="#ced4da" stroke="#495057" stroke-width="2"/>';
        c += '<path d="M27 200 L37 200 L35 214 L29 214 Z" fill="#868e96"/>';
        return svg(64, 220, c);
    }

    function alicate() {
        var c = '<path d="M22 8 Q 30 4 34 14 L52 130 L44 132 Z" fill="#e03131" stroke="#8a1c1c" stroke-width="3"/>';
        c += '<path d="M82 8 Q 74 4 70 14 L52 130 L60 132 Z" fill="#e03131" stroke="#8a1c1c" stroke-width="3"/>';
        c += '<circle cx="52" cy="140" r="12" fill="#868e96" stroke="#343a40" stroke-width="3"/>';
        c += '<path d="M44 148 L40 206 Q 46 214 50 204 L52 152 Z" fill="#adb5bd" stroke="#343a40" stroke-width="3"/>';
        c += '<path d="M60 148 L64 206 Q 58 214 54 204 L52 152 Z" fill="#adb5bd" stroke="#343a40" stroke-width="3"/>';
        return svg(104, 220, c);
    }

    function llave() {
        var defs = lin("ll", "#e9ecef", "#868e96", false);
        var c = '<rect x="26" y="40" width="22" height="160" rx="10" fill="url(#ll)" stroke="#343a40" stroke-width="3"/>';
        c += '<path d="M8 40 Q 6 6 37 6 Q 68 6 66 40 L52 40 L52 22 L22 22 L22 40 Z" fill="url(#ll)" stroke="#343a40" stroke-width="3"/>';
        c += '<circle cx="37" cy="186" r="8" fill="#343a40"/><rect x="30" y="60" width="5" height="100" fill="#ffffff" opacity="0.5"/>';
        return svg(74, 210, c, defs);
    }

    /** El gato del taller, sentado sobre el estante (220 × 190). cara: dormido, despierto, feliz, uy. */
    function gato(cara) {
        var defs = rad("gp", "#ffc078", "#e8590c", 0.4, 0.3);
        var c = sombraPiso(110, 184, 80, 8, 0.25);
        // cola
        c += '<path d="M168 170 Q 214 160 204 118 Q 200 98 188 108 Q 196 136 162 150 Z" fill="#e8590c" stroke="#a63d0a" stroke-width="4"/>';
        c += '<path d="M200 116 l-6 6 M197 132 l-8 3" stroke="#a63d0a" stroke-width="4" stroke-linecap="round"/>';
        // cuerpo
        c += '<path d="M44 182 Q 30 110 96 98 Q 168 92 176 182 Z" fill="url(#gp)" stroke="#a63d0a" stroke-width="5"/>';
        c += '<path d="M120 112 q 10 22 4 44 M140 116 q 12 22 6 46 M100 112 q 6 18 2 34" fill="none" stroke="#c94a0c" stroke-width="5" stroke-linecap="round" opacity="0.7"/>';
        c += '<ellipse cx="88" cy="160" rx="26" ry="20" fill="#ffe8cc"/>';
        // patitas
        c += '<ellipse cx="70" cy="180" rx="18" ry="10" fill="#ffe8cc" stroke="#a63d0a" stroke-width="3"/><ellipse cx="112" cy="182" rx="18" ry="10" fill="#ffe8cc" stroke="#a63d0a" stroke-width="3"/>';
        // cabeza
        var hx = 80, hy = 78;
        c += '<path d="M' + (hx - 44) + ' ' + (hy - 6) + ' L' + (hx - 40) + ' ' + (hy - 54) + ' L' + (hx - 12) + ' ' + (hy - 34) + ' Z" fill="#e8590c" stroke="#a63d0a" stroke-width="4" stroke-linejoin="round"/>';
        c += '<path d="M' + (hx + 44) + ' ' + (hy - 6) + ' L' + (hx + 40) + ' ' + (hy - 54) + ' L' + (hx + 12) + ' ' + (hy - 34) + ' Z" fill="#e8590c" stroke="#a63d0a" stroke-width="4" stroke-linejoin="round"/>';
        c += '<path d="M' + (hx - 36) + ' ' + (hy - 14) + ' L' + (hx - 34) + ' ' + (hy - 42) + ' L' + (hx - 18) + ' ' + (hy - 30) + ' Z" fill="#ffa8a8"/><path d="M' + (hx + 36) + ' ' + (hy - 14) + ' L' + (hx + 34) + ' ' + (hy - 42) + ' L' + (hx + 18) + ' ' + (hy - 30) + ' Z" fill="#ffa8a8"/>';
        c += '<ellipse cx="' + hx + '" cy="' + hy + '" rx="50" ry="42" fill="url(#gp)" stroke="#a63d0a" stroke-width="5"/>';
        c += '<path d="M' + (hx - 8) + ' ' + (hy - 40) + ' l4 12 M' + hx + ' ' + (hy - 42) + ' l0 13 M' + (hx + 8) + ' ' + (hy - 40) + ' l-4 12" stroke="#c94a0c" stroke-width="4" stroke-linecap="round"/>';
        c += '<ellipse cx="' + hx + '" cy="' + (hy + 16) + '" rx="24" ry="17" fill="#ffe8cc"/>';
        c += '<path d="M' + (hx - 6) + ' ' + (hy + 8) + ' L' + (hx + 6) + ' ' + (hy + 8) + ' L' + hx + ' ' + (hy + 15) + ' Z" fill="#e64980"/>';
        c += '<g stroke="#5a2a0a" stroke-width="2" stroke-linecap="round"><line x1="' + (hx - 18) + '" y1="' + (hy + 16) + '" x2="' + (hx - 48) + '" y2="' + (hy + 10) + '"/><line x1="' + (hx - 18) + '" y1="' + (hy + 21) + '" x2="' + (hx - 48) + '" y2="' + (hy + 24) + '"/><line x1="' + (hx + 18) + '" y1="' + (hy + 16) + '" x2="' + (hx + 48) + '" y2="' + (hy + 10) + '"/><line x1="' + (hx + 18) + '" y1="' + (hy + 21) + '" x2="' + (hx + 48) + '" y2="' + (hy + 24) + '"/></g>';
        if (cara === "dormido") {
            c += '<path d="M' + (hx - 26) + ' ' + (hy - 2) + ' q 9 7 18 0 M' + (hx + 8) + ' ' + (hy - 2) + ' q 9 7 18 0" fill="none" stroke="#3b1a05" stroke-width="5" stroke-linecap="round"/>';
            c += '<text x="150" y="40" font-family="Arial Rounded MT Bold, Arial" font-weight="bold" font-size="30" fill="#ffffff" stroke="#5f3dc4" stroke-width="3">z</text><text x="172" y="20" font-family="Arial Rounded MT Bold, Arial" font-weight="bold" font-size="22" fill="#ffffff" stroke="#5f3dc4" stroke-width="3">z</text>';
        } else if (cara === "feliz") {
            c += '<path d="M' + (hx - 26) + ' ' + (hy + 2) + ' q 9 -12 18 0 M' + (hx + 8) + ' ' + (hy + 2) + ' q 9 -12 18 0" fill="none" stroke="#3b1a05" stroke-width="5" stroke-linecap="round"/>';
            c += '<path d="M' + (hx - 12) + ' ' + (hy + 20) + ' q 12 14 24 0" fill="#c2255c" stroke="#3b1a05" stroke-width="3"/>';
            c += '<circle cx="' + (hx - 32) + '" cy="' + (hy + 12) + '" r="8" fill="#ff8fab" opacity="0.8"/><circle cx="' + (hx + 32) + '" cy="' + (hy + 12) + '" r="8" fill="#ff8fab" opacity="0.8"/>';
        } else if (cara === "uy") {
            c += '<ellipse cx="' + (hx - 17) + '" cy="' + (hy - 2) + '" rx="22" ry="14" fill="#ffe8cc" stroke="#a63d0a" stroke-width="4"/><ellipse cx="' + (hx + 17) + '" cy="' + (hy - 2) + '" rx="22" ry="14" fill="#ffe8cc" stroke="#a63d0a" stroke-width="4"/>';
            c += '<ellipse cx="' + hx + '" cy="' + (hy + 22) + '" rx="6" ry="7" fill="#3b1a05"/>';
        } else {
            c += '<ellipse cx="' + (hx - 17) + '" cy="' + (hy - 2) + '" rx="10" ry="13" fill="#2b8a3e"/><ellipse cx="' + (hx + 17) + '" cy="' + (hy - 2) + '" rx="10" ry="13" fill="#2b8a3e"/>';
            c += '<ellipse cx="' + (hx - 17) + '" cy="' + (hy - 1) + '" rx="4" ry="10" fill="#111"/><ellipse cx="' + (hx + 17) + '" cy="' + (hy - 1) + '" rx="4" ry="10" fill="#111"/>';
            c += '<circle cx="' + (hx - 14) + '" cy="' + (hy - 6) + '" r="3" fill="#fff"/><circle cx="' + (hx + 20) + '" cy="' + (hy - 6) + '" r="3" fill="#fff"/>';
        }
        return svg(220, 190, c, defs);
    }

    /** Pajarito del alféizar (110 × 90), con el pico abierto si canta. */
    function pajarito(canta) {
        var defs = rad("pj", "#a5d8ff", "#1c7ed6", 0.4, 0.3);
        var c = '<path d="M20 50 L4 40 L8 58 Z" fill="#1864ab"/>';
        c += '<ellipse cx="50" cy="54" rx="34" ry="26" fill="url(#pj)" stroke="#0b4a8a" stroke-width="4"/>';
        c += '<path d="M40 52 Q 54 40 66 56 Q 54 64 40 52 Z" fill="#1864ab"/>';
        c += '<circle cx="76" cy="36" r="20" fill="url(#pj)" stroke="#0b4a8a" stroke-width="4"/>';
        c += '<ellipse cx="62" cy="66" rx="14" ry="10" fill="#fff4e6"/>';
        c += '<circle cx="82" cy="32" r="4.5" fill="#111"/><circle cx="83.5" cy="30.5" r="1.5" fill="#fff"/>';
        c += canta ? '<path d="M94 32 L108 26 L96 38 L108 44 L94 42 Z" fill="#fab005" stroke="#a65e00" stroke-width="2"/>' : '<path d="M94 34 L108 38 L94 42 Z" fill="#fab005" stroke="#a65e00" stroke-width="2"/>';
        c += '<g stroke="#e8590c" stroke-width="3" stroke-linecap="round"><line x1="44" y1="78" x2="44" y2="88"/><line x1="58" y1="78" x2="58" y2="88"/></g>';
        return svg(110, 90, c, defs);
    }

    /** Viruta de madera en rizo (partícula, se tiñe un poco). */
    function viruta() {
        return svg(56, 56, '<path d="M8 40 C 8 14 46 10 46 30 C 46 44 24 46 22 34 C 21 26 32 24 34 30" fill="none" stroke="#f1c48a" stroke-width="7" stroke-linecap="round"/><path d="M8 40 C 8 14 46 10 46 30" fill="none" stroke="#fff1d6" stroke-width="2.5" stroke-linecap="round"/>');
    }

    /** Banco de carpintero (1300 × 330); la superficie ocupa y 0…70. */
    function banco() {
        var r = azar(7);
        var defs = lin("bt", "#e2ad73", "#b9783f") + lin("bf", "#a8682f", "#7a4a20") + lin("bm", "#dee2e6", "#868e96");
        var c = sombraPiso(650, 318, 640, 14, 0.25);
        // patas y travesaño de abajo con bloques de madera
        [70, 1190].forEach(function (x) { c += '<rect x="' + x + '" y="60" width="46" height="260" rx="8" fill="url(#bf)" stroke="#5a3014" stroke-width="4"/>'; });
        c += '<rect x="90" y="250" width="1120" height="26" rx="6" fill="url(#bf)" stroke="#5a3014" stroke-width="4"/>';
        [[260, "#d9a35e"], [330, "#c48a52"], [960, "#e2ad73"]].forEach(function (b) { c += '<rect x="' + b[0] + '" y="206" width="60" height="44" rx="4" fill="' + b[1] + '" stroke="#7a4a20" stroke-width="3"/>'; });
        c += '<rect x="1010" y="220" width="90" height="30" rx="4" fill="#b9783f" stroke="#7a4a20" stroke-width="3"/>';
        // delantal con cajones
        c += '<rect x="40" y="56" width="1220" height="84" fill="url(#bf)" stroke="#5a3014" stroke-width="4"/>';
        [200, 520, 840].forEach(function (x) {
            c += '<rect x="' + x + '" y="70" width="260" height="58" rx="6" fill="#c48a52" stroke="#5a3014" stroke-width="3"/>';
            c += '<rect x="' + (x + 110) + '" y="92" width="40" height="12" rx="6" fill="#495057"/><rect x="' + (x + 114) + '" y="93" width="16" height="3" fill="#ced4da"/>';
        });
        // tablero grueso
        c += '<path d="M10 10 Q 10 0 26 0 L1274 0 Q 1290 0 1290 10 L1296 54 Q 1296 64 1284 64 L16 64 Q 4 64 4 54 Z" fill="url(#bt)" stroke="#7a4a20" stroke-width="4"/>';
        c += vetas(r, 20, 6, 1260, 50, 10, "#8a5228", 0.4);
        c += '<rect x="16" y="6" width="1268" height="6" rx="3" fill="#ffe0b2" opacity="0.6"/>';
        // prensa de banco a la derecha
        // prensa de banco en el frente, a la derecha: mordaza de hierro, tornillo y manivela
        c += '<rect x="1150" y="58" width="104" height="70" rx="8" fill="url(#bm)" stroke="#343a40" stroke-width="4"/>';
        c += '<rect x="1158" y="64" width="88" height="6" rx="3" fill="#ffffff" opacity="0.6"/>';
        c += '<line x1="1254" y1="96" x2="1288" y2="96" stroke="#495057" stroke-width="10" stroke-linecap="round"/>';
        c += '<line x1="1288" y1="66" x2="1288" y2="126" stroke="#343a40" stroke-width="8" stroke-linecap="round"/>';
        c += '<circle cx="1288" cy="66" r="7" fill="#e03131"/><circle cx="1288" cy="126" r="7" fill="#e03131"/>';
        c += '<circle cx="1170" cy="114" r="5" fill="#495057"/><circle cx="1234" cy="114" r="5" fill="#495057"/>';
        return svg(1300, 330, '<g transform="translate(0 0)">' + c + "</g>", defs);
    }

    /** Bandeja de fieltro con marco de madera dorada y luz (980 × 300): la almohadilla táctil del taller. */
    function bandeja() {
        var defs = lin("fe", "#3fb08f", "#1f7a62") + lin("mo", "#ffd8a8", "#d08a3c");
        var c = '<rect x="10" y="10" width="960" height="280" rx="46" fill="url(#mo)" stroke="#8a5228" stroke-width="6"/>';
        c += '<rect x="34" y="34" width="912" height="232" rx="32" fill="url(#fe)" stroke="#0f5a46" stroke-width="4"/>';
        var r = azar(3);
        c += '<g fill="#ffffff" opacity="0.07">';
        for (var i = 0; i < 260; i++) c += '<circle cx="' + f1(50 + r() * 880) + '" cy="' + f1(50 + r() * 200) + '" r="' + f1(1 + r() * 1.5) + '"/>';
        c += "</g>";
        c += '<rect x="56" y="54" width="868" height="192" rx="24" fill="none" stroke="#ffe8a3" stroke-width="4" stroke-dasharray="3 16" stroke-linecap="round" opacity="0.8"/>';
        [210, 490, 770].forEach(function (x) { c += '<ellipse cx="' + x + '" cy="232" rx="110" ry="20" fill="#0f5a46" opacity="0.45"/>'; });
        [[30, 30], [950, 30], [30, 270], [950, 270]].forEach(function (p) { c += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="8" fill="#a8682f" stroke="#5a3014" stroke-width="3"/>'; });
        return svg(980, 300, c, defs);
    }

    /** Cajita misteriosa de madera pintada (240 × 240): tapa la muestra, solo el dedo dice qué hay. */
    function cajita(c0, c1, cb) {
        var defs = lin("cj", c0, c1);
        var c = sombraPiso(120, 220, 92, 12, 0.3);
        c += '<path d="M34 92 L206 92 L200 214 L40 214 Z" fill="url(#cj)" stroke="' + cb + '" stroke-width="6" stroke-linejoin="round"/>';
        c += '<path d="M24 74 Q 24 60 40 60 L200 60 Q 216 60 216 74 L216 98 L24 98 Z" fill="' + c1 + '" stroke="' + cb + '" stroke-width="6" stroke-linejoin="round"/>';
        c += '<rect x="104" y="86" width="32" height="22" rx="4" fill="#ffd43b" stroke="#a65e00" stroke-width="4"/>';
        c += '<text x="120" y="190" text-anchor="middle" font-family="Arial Rounded MT Bold, Arial" font-weight="bold" font-size="72" fill="#ffffff" stroke="' + cb + '" stroke-width="5">?</text>';
        c += '<g fill="#ffffff" opacity="0.8"><path d="M58 120 l4 10 l10 4 l-10 4 l-4 10 l-4 -10 l-10 -4 l10 -4 z"/><path d="M176 150 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3 z"/></g>';
        c += '<rect x="44" y="104" width="10" height="96" rx="5" fill="#ffffff" opacity="0.25"/>';
        return svg(240, 240, c, defs);
    }

    /** Caja de herramientas grande y abierta (380 × 260). */
    function cajaTaller() {
        var defs = lin("ct", "#ff6b6b", "#c92a2a") + lin("cti", "#5a3014", "#2b1405");
        var c = sombraPiso(190, 250, 170, 12, 0.3);
        c += '<path d="M40 110 L340 110 L326 244 L54 244 Z" fill="url(#ct)" stroke="#7a1414" stroke-width="7" stroke-linejoin="round"/>';
        c += '<path d="M48 110 L332 110 L320 132 L60 132 Z" fill="url(#cti)"/>';
        c += '<path d="M150 110 L150 56 Q 150 40 166 40 L214 40 Q 230 40 230 56 L230 110" fill="none" stroke="#495057" stroke-width="16" stroke-linecap="round"/>';
        c += '<path d="M156 108 L156 58" stroke="#adb5bd" stroke-width="4" stroke-linecap="round"/>';
        c += '<rect x="70" y="160" width="240" height="10" rx="5" fill="#ffffff" opacity="0.25"/>';
        [[90, 210], [290, 210]].forEach(function (p) { c += '<rect x="' + (p[0] - 18) + '" y="' + (p[1] - 10) + '" width="36" height="20" rx="4" fill="#ced4da" stroke="#495057" stroke-width="3"/>'; });
        c += '<g transform="translate(190 186)"><circle r="20" fill="#ffd43b" stroke="#a65e00" stroke-width="4"/><path d="M-9 -2 l7 7 l12 -13" fill="none" stroke="#a65e00" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>';
        // asoman una regla y un lápiz
        c += '<rect x="86" y="70" width="20" height="60" rx="3" fill="#fab005" stroke="#a65e00" stroke-width="3" transform="rotate(-14 96 100)"/>';
        c += '<rect x="270" y="74" width="14" height="56" rx="3" fill="#4dabf7" stroke="#1864ab" stroke-width="3" transform="rotate(12 277 102)"/>';
        return svg(380, 260, c, defs);
    }

    /** Pared delantera de la caja de herramientas (mismo marco que cajaTaller): tapa lo que cae adentro. */
    function cajaTallerFrente() {
        var defs = lin("ctf", "#ff6b6b", "#c92a2a");
        var c = '<path d="M42 130 L338 130 L326 244 L54 244 Z" fill="url(#ctf)" stroke="#7a1414" stroke-width="7" stroke-linejoin="round"/>';
        c += '<path d="M44 132 L336 132" stroke="#ff8787" stroke-width="5" stroke-linecap="round"/>';
        c += '<rect x="70" y="160" width="240" height="10" rx="5" fill="#ffffff" opacity="0.25"/>';
        [[90, 210], [290, 210]].forEach(function (p) { c += '<rect x="' + (p[0] - 18) + '" y="' + (p[1] - 10) + '" width="36" height="20" rx="4" fill="#ced4da" stroke="#495057" stroke-width="3"/>'; });
        c += '<g transform="translate(190 186)"><circle r="20" fill="#ffd43b" stroke="#a65e00" stroke-width="4"/><path d="M-9 -2 l7 7 l12 -13" fill="none" stroke="#a65e00" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>';
        return svg(380, 260, c, defs);
    }

    // ------------------------------------------------------------------ utilidades de la escena (se leen al usarse)

    var Phaser = global.Phaser;
    var W = 1600, H = 900;
    function U() { return global.EscenarioTexturaUtil; }
    function img() { return U().img.apply(null, arguments); }
    function ponerEscala(i, k) { return U().ponerEscala(i, k); }
    function lerp(a, b, u) { return a + (b - a) * u; }
    function saleSuave(u) { return 1 - Math.pow(1 - u, 3); }
    function azarEn(a, b) { return a + Math.random() * (b - a); }
    function sonar(n) { return U().sonar(n); }
    function visibleMundo() { return U().visibleMundo(); }
    function D() { return global.DibujosTextura; }

    var metodos = {
        crearFondo: function () {
            var self = this;
            this.cielo = img(this, W / 2, H / 2, "fondoTaller").setDepth(0);
            this.ventanaTinte = this.add.graphics().setDepth(0.2);
            this.rayo = img(this, 150, 116, "rayo", 1).setOrigin(0, 0).setDepth(0.4).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.4);
            this.rayo.pulso = 0;
            this.lampara = img(this, 560, 44, "lampara", 0.85).setOrigin(0.5, 0).setDepth(1.5);
            this.lampara.ang = 0; this.lampara.vel = 0; this.lampara.onHasta = 0; this.lampara.parpadeo = 0;
            this.lampLuz = img(this, 560, 300, "halo", 1.6).setDepth(1.45).setTint(0xffe066).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
            this.herramientas = [1100, 1180, 1262, 1344, 1432].map(function (x, i) {
                var h = img(self, x, 100, "herr" + i, 0.62).setOrigin(0.5, 0.02).setDepth(1);
                h.ang = 0; h.vel = 0; h.fase = Math.random() * 6;
                return h;
            });
            this.gato = img(this, 948, 252, "gato_dormido", 0.78).setOrigin(0.5, 1).setDepth(1.2);
            this.gato.hasta = 0; this.gato.salto = 0; this.gato.cola = 0;
            this.pajarito = img(this, -80, 120, "pajarito", 0.62).setOrigin(0.5, 1).setDepth(1.3).setVisible(false);
            this.pajarito.estado = "fuera"; this.pajarito.t = 0;
            this.tPolvo = 0;
            this.luzFijo = false;
        },

        luzFondo: function (i) {
            var n = Math.max(0, Math.min(3, i | 0));
            var tintes = [0xfff3c4, 0xffffff, 0xffc078, 0xff9ecb];
            var alfas = [0.08, 0, 0.2, 0.28];
            this.rayo.setTint(tintes[n]);
            this.ventanaTinte.clear();
            this.ventanaTinte.fillStyle(n === 3 ? 0xff6b9d : 0xff922b, alfas[n]);
            this.ventanaTinte.fillRect(126, 112, 328, 256);
            this.cielo.setTint(n === 3 ? 0xf3e2ff : (n === 2 ? 0xfff0dc : 0xffffff));
            this.luzFijo = n === 3;
        },

        caraGato: function (cara, ms) {
            if (!this.gato) return;
            this.gato.setTexture("gato_" + cara);
            this.gato.hasta = this.t + (ms || 1800);
        },

        llegaPajarito: function () {
            var p = this.pajarito;
            if (!p || p.estado !== "fuera") return;
            p.estado = "llega";
            p.t = 0;
            p.setVisible(true);
        },

        ambienteFondo: function (tipo) {
            var self = this;
            if (tipo === "suave") {
                this.caraGato("feliz", 2200);
                this.gato.cola = 1;
                this.partFondo.emitir(this.gato.x, this.gato.y - 150, { tipo: "corazon", n: 3, tintes: [0xff8fab, 0xffc9de], vel: [30, 80], ang: [-Math.PI * 0.8, -Math.PI * 0.2], grav: -20, vida: [1300, 1800], escala: [0.28, 0.45], flota: 20, prof: 1.5 });
                this.lampara.vel += 0.25;
            } else if (tipo === "aspero") {
                this.herramientas.forEach(function (h, i) { h.vel += (i % 2 ? 1 : -1) * (1.2 + Math.random() * 1.6); });
                this.caraGato("despierto", 1500);
                this.partFondo.emitir(1280, 380, { tipo: "polvo", n: 6, tintes: [0xe8c592, 0xf6dcb0, 0xc99a62], vel: [20, 70], ang: [Math.PI * 0.3, Math.PI * 0.7], grav: 160, vida: [1200, 1800], escala: [0.12, 0.24], prof: 1.5 });
                this.rayo.pulso = Math.min(1, this.rayo.pulso + 0.4);
                for (var k = 0; k < 6; k++) this.emitirPolvoRayo(1);
            } else if (tipo === "duro") {
                this.lampara.vel += 1.4;
                this.cameras.main.shake(140, 0.0025);
                this.herramientas.forEach(function (h) { h.vel += (Math.random() - 0.5) * 1.2; });
            } else if (tipo === "liso") {
                this.rayo.pulso = 1;
                this.partFondo.emitir(300, 200, { tipo: "chispa", n: 5, tintes: [0xffffff, 0xfff3bf], vel: [60, 180], vida: [600, 1000], escala: [0.25, 0.45], add: true, giro: 4, prof: 1.5 });
            } else if (tipo === "blando") {
                this.caraGato("feliz", 1400);
                for (var b = 0; b < 3; b++) this.partFondo.emitir(600 + Math.random() * 400, 690, { tipo: "burbuja", n: 1, tinte: 0xffffff, vel: [40, 90], ang: [-Math.PI * 0.6, -Math.PI * 0.4], grav: -20, vida: [2000, 2800], escala: [0.4, 0.7], alfa: 0.8, flota: 40, prof: 1.5 });
            } else if (tipo === "acierto" || tipo === "fiesta") {
                this.caraGato("feliz", tipo === "fiesta" ? 6000 : 2600);
                this.gato.salto = 1;
                this.gato.cola = 1;
                this.llegaPajarito();
                this.lampara.onHasta = this.t + (tipo === "fiesta" ? 6000 : 2400);
                this.lampara.vel += 0.8;
                this.rayo.pulso = 1;
                this.herramientas.forEach(function (h, i) { h.vel += (i % 2 ? 1 : -1) * 2.2; });
                var vis = visibleMundo();
                for (var v = 0; v < (tipo === "fiesta" ? 3 : 2); v++) {
                    self.part.emitir(azarEn(vis.x0 + 100, vis.x1 - 100), vis.y0 - 20, { tipo: "viruta", n: 5, tintes: [0xffffff, 0xffe0b2, 0xffd8a8], vel: [40, 140], ang: [Math.PI * 0.3, Math.PI * 0.7], grav: 220, vida: [1800, 2600], escala: [0.5, 0.9], giro: 5, flota: 30, prof: 58 });
                }
            } else if (tipo === "error") {
                this.caraGato("uy", 1800);
                this.lampara.parpadeo = 700;
            }
        },

        emitirPolvoRayo: function (n) {
            for (var i = 0; i < (n || 1); i++) {
                var u = Math.random(), v = Math.random();
                var x = lerp(170 + u * 300, 520 + u * 520, v);
                var y = lerp(140, 690, v);
                this.partFondo.emitir(x, y, { tipo: "polvo", n: 1, tintes: [0xfff3d6, 0xffe8a3], vel: [5, 18], grav: 4, vida: [2600, 4200], escala: [0.07, 0.13], alfa: 0.85, flota: 18, roce: 1, add: true, prof: 0.45 });
            }
        },

        actualizarFondo: function (dt, t) {
            var s = dt / 1000;
            var self = this;
            // péndulos: lámpara y herramientas colgadas
            var pendulo = function (o, k, amort, base) {
                o.vel += (-k * o.ang - amort * o.vel) * s;
                o.ang += o.vel * s;
                o.setRotation(o.ang + base);
            };
            pendulo(this.lampara, 9, 1.4, Math.sin(t / 1800) * 0.02);
            this.herramientas.forEach(function (h) { pendulo(h, 16, 2.2, Math.sin(t / 1500 + h.fase) * 0.015); });
            // luz de la lámpara: encendida en el atardecer, al acertar; parpadea al equivocarse
            var tl = this.lampara;
            tl.parpadeo = Math.max(0, tl.parpadeo - dt);
            var on = this.luzFijo || t < tl.onHasta;
            if (tl.parpadeo > 0) on = Math.sin(t / 40) > 0;
            tl.setTexture(on ? "lamparaOn" : "lampara");
            var largo = 300 * tl.base * D().res("lampara");
            this.lampLuz.setPosition(tl.x - Math.sin(tl.rotation) * largo, tl.y + Math.cos(tl.rotation) * largo);
            this.lampLuz.setAlpha(on ? 0.65 + Math.sin(t / 300) * 0.08 : 0);
            // gato: vuelve a dormir; salta y mueve la cola cuando está feliz
            var g = this.gato;
            if (g.hasta && t > g.hasta) { g.setTexture("gato_dormido"); g.hasta = 0; }
            g.salto = Math.max(0, g.salto - s * 1.6);
            g.cola = Math.max(0, g.cola - s * 0.8);
            g.y = 252 - Math.abs(Math.sin(g.salto * Math.PI * 2)) * 40 * g.salto;
            g.setRotation(Math.sin(t / 140) * 0.05 * g.cola);
            g.setScale(g.base * 0.78 * (1 + Math.sin(t / 900) * 0.012), g.base * 0.78 * (1 - Math.sin(t / 900) * 0.012));
            // pajarito: llega a la ventana, canta y se va
            var p = this.pajarito;
            if (p.estado !== "fuera") {
                p.t += dt;
                var perchX = 236, perchY = 386;
                if (p.estado === "llega") {
                    var u = Math.min(1, p.t / 900);
                    p.x = lerp(-60, perchX, saleSuave(u));
                    p.y = lerp(150, perchY, saleSuave(u)) - Math.sin(u * Math.PI) * 60;
                    if (u >= 1) { p.estado = "canta"; p.t = 0; sonar("pio"); }
                } else if (p.estado === "canta") {
                    p.setTexture(Math.floor(p.t / 220) % 2 ? "pajarito_canta" : "pajarito");
                    p.y = perchY - Math.abs(Math.sin(p.t / 160)) * 6;
                    if (p.t > 2600) { p.estado = "se-va"; p.t = 0; p.setTexture("pajarito"); }
                } else if (p.estado === "se-va") {
                    var v = Math.min(1, p.t / 900);
                    p.x = lerp(perchX, -80, v * v);
                    p.y = perchY - v * 260;
                    if (v >= 1) { p.estado = "fuera"; p.setVisible(false); }
                }
            }
            // rayo de sol con polvillo flotando
            this.rayo.pulso = Math.max(0, this.rayo.pulso - s * 0.9);
            this.rayo.setAlpha(0.34 + Math.sin(t / 1700) * 0.05 + this.rayo.pulso * 0.25);
            this.tPolvo += dt;
            if (this.tPolvo > 280) { this.tPolvo = 0; this.emitirPolvoRayo(1); }
        }
    };

    global.EscenarioFondo = {
        nombre: "taller",
        mesa: "banco",
        mesaY: 640,
        mesaK: 1.02,
        bandeja: "bandeja",
        luzMarco: 0xffd27a,
        tapa: "cajita",
        contenedor: "cajaTaller",
        fiesta: ["viruta", "chispa"],
        metodos: metodos,
        lista: function () {
            return [
        ["fondoTaller", fondoTaller(), 1],
        ["rayo", rayo(), 0.8],
        ["lampara", lampara(false), 1],
        ["lamparaOn", lampara(true), 1],
        ["herr0", martillo(), 1.3],
        ["herr1", serrucho(), 1.3],
        ["herr2", destornillador(), 1.3],
        ["herr3", alicate(), 1.3],
        ["herr4", llave(), 1.3],
        ["gato_dormido", gato("dormido"), 1.3],
        ["gato_despierto", gato("despierto"), 1.3],
        ["gato_feliz", gato("feliz"), 1.3],
        ["gato_uy", gato("uy"), 1.3],
        ["pajarito", pajarito(false), 1.3],
        ["pajarito_canta", pajarito(true), 1.3],
        ["viruta", viruta(), 1],
        ["banco", banco(), 1],
        ["bandeja", bandeja(), 1],
        ["cajita0", cajita("#b197fc", "#7048e8", "#4c2c9e"), 1.6],
        ["cajita1", cajita("#ffa8a8", "#f03e3e", "#a51111"), 1.6],
        ["cajita2", cajita("#8ce99a", "#2f9e44", "#1b5e2a"), 1.6],
        ["cajaTaller", cajaTaller(), 1.3],
        ["cajaTallerFrente", cajaTallerFrente(), 1.3]
            ];
        }
    };
})(typeof window !== "undefined" ? window : global);
