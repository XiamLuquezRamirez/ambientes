/**
 * EscenarioFondo "rio" — «La orilla del río» para "¡Buscando la textura lisa de la piedra del río!".
 *
 * Un río que corre entre montañas, con puente, juncos que se mecen, nenúfares con una rana, peces que saltan, patos que
 * nadan y una libélula; en primer plano, un muelle de madera con una manta de picnic (la almohadilla táctil), baldes de
 * arena que esconden las muestras y una cubeta con agua en dos capas (lo que se deja ahí se hunde y asoma).
 * Reacciona: lo liso hace saltar un pez y brillar el agua; lo duro hace saltar a la rana; lo suave hace que los patos
 * aleteen; lo áspero sacude los juncos y espanta a la libélula; acertar trae un arcoíris; equivocarse hace que la rana
 * se tape los ojos. Cada nivel cambia la luz: mañana, mediodía, tarde dorada y anochecer con luciérnagas.
 * La escena instala estos métodos: crearFondo, luzFondo(nivel), ambienteFondo(tipo) y actualizarFondo(dt, t).
 */
(function (global) {
    "use strict";

    function svg(w, h, cuerpo, defs) {
        return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + " " + h + '" width="' + w + '" height="' + h + '">' +
            (defs ? "<defs>" + defs + "</defs>" : "") + cuerpo + "</svg>";
    }
    function azar(s) { s = s >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
    function f1(n) { return (Math.round(n * 10) / 10).toString(); }
    function lin(id, c0, c1, vertical) {
        return '<linearGradient id="' + id + '" x1="0" y1="0" x2="' + (vertical === false ? 1 : 0) + '" y2="' + (vertical === false ? 0 : 1) + '">' +
            '<stop offset="0" stop-color="' + c0 + '"/><stop offset="1" stop-color="' + c1 + '"/></linearGradient>';
    }
    function rad(id, c0, c1, cx, cy) {
        return '<radialGradient id="' + id + '" cx="' + (cx || 0.38) + '" cy="' + (cy || 0.32) + '" r="0.75"><stop offset="0" stop-color="' + c0 + '"/><stop offset="1" stop-color="' + c1 + '"/></radialGradient>';
    }

    var RIO_Y0 = 232, RIO_Y1 = 420;

    // ================================================================== dibujos

    function fondoRio() {
        var r = azar(71);
        var defs = lin("ci", "#74c0fc", "#e7f5ff") + lin("mo1", "#9775fa", "#748ffc") + lin("mo2", "#748ffc", "#91a7ff") +
            lin("ag", "#4dabf7", "#1971c2") + lin("or", "#94d82d", "#5c940d") + lin("or2", "#a9e34b", "#66a80f") + lin("ar", "#ffe8a3", "#e9c46a");
        var c = '<rect width="1600" height="900" fill="url(#ci)"/>';
        c += '<g fill="#ffffff" opacity="0.92"><ellipse cx="300" cy="90" rx="90" ry="26"/><circle cx="270" cy="72" r="28"/><circle cx="320" cy="64" r="34"/><ellipse cx="1080" cy="70" rx="80" ry="22"/><circle cx="1060" cy="56" r="26"/><circle cx="1100" cy="50" r="30"/></g>';
        // montañas lejanas con nieve
        c += '<path d="M0 230 L160 110 L300 200 L470 80 L640 210 L820 120 L1000 220 L1180 100 L1360 200 L1600 120 L1600 260 L0 260 Z" fill="url(#mo1)" opacity="0.85"/>';
        c += '<path d="M440 104 L470 80 L500 104 L486 100 L470 112 L456 100 Z M1150 124 L1180 100 L1210 124 L1194 120 L1180 132 L1166 120 Z" fill="#ffffff"/>';
        c += '<path d="M0 250 L220 170 L420 240 L640 160 L860 240 L1080 170 L1320 240 L1600 180 L1600 280 L0 280 Z" fill="url(#mo2)"/>';
        // orilla de enfrente con árboles
        c += '<path d="M0 240 Q 400 200 800 230 Q 1200 260 1600 226 L1600 246 L0 262 Z" fill="url(#or2)"/>';
        for (var a = 0; a < 26; a++) {
            var ax = a * 64 + r() * 30, ay = 238 - r() * 6, k = 0.6 + r() * 0.5;
            c += '<rect x="' + f1(ax - 4 * k) + '" y="' + f1(ay - 30 * k) + '" width="' + f1(8 * k) + '" height="' + f1(30 * k) + '" fill="#6b4123"/>';
            c += '<ellipse cx="' + f1(ax) + '" cy="' + f1(ay - 44 * k) + '" rx="' + f1(24 * k) + '" ry="' + f1(30 * k) + '" fill="' + (a % 3 ? "#2f9e44" : "#37b24d") + '"/>';
        }
        // el río
        c += '<path d="M0 ' + RIO_Y0 + ' Q 400 222 800 238 Q 1200 250 1600 230 L1600 ' + RIO_Y1 + ' Q 1200 430 800 414 Q 400 400 0 420 Z" fill="url(#ag)"/>';
        for (var w = 0; w < 40; w++) {
            var wx = r() * 1600, wy = RIO_Y0 + 20 + r() * (RIO_Y1 - RIO_Y0 - 40);
            c += '<path d="M' + f1(wx) + " " + f1(wy) + ' q 14 -6 28 0" fill="none" stroke="#a5d8ff" stroke-width="3" stroke-linecap="round" opacity="0.7"/>';
        }
        // puente de madera a la derecha
        c += '<path d="M1180 262 Q 1340 150 1500 262" fill="none" stroke="#8a5228" stroke-width="18"/>';
        c += '<path d="M1180 250 Q 1340 140 1500 250" fill="none" stroke="#c48a52" stroke-width="8"/>';
        for (var b = 0; b < 9; b++) { var bx = 1200 + b * 36, by = 262 - Math.sin((bx - 1180) / 320 * Math.PI) * 112; c += '<line x1="' + bx + '" y1="' + f1(by - 30) + '" x2="' + bx + '" y2="' + f1(by + 2) + '" stroke="#8a5228" stroke-width="5"/>'; }
        c += '<rect x="1172" y="250" width="16" height="90" fill="#6b4123"/><rect x="1492" y="250" width="16" height="90" fill="#6b4123"/>';
        // orilla de acá: pasto, arena, piedritas y flores
        c += '<path d="M0 410 Q 400 396 800 410 Q 1200 424 1600 404 L1600 900 L0 900 Z" fill="url(#or)"/>';
        c += '<path d="M0 420 Q 400 404 800 420 Q 1200 434 1600 414 L1600 450 Q 1200 470 800 456 Q 400 446 0 462 Z" fill="url(#ar)"/>';
        for (var p = 0; p < 26; p++) {
            var px = r() * 1600, py = 430 + r() * 30, pr = 6 + r() * 12;
            c += '<ellipse cx="' + f1(px) + '" cy="' + f1(py) + '" rx="' + f1(pr) + '" ry="' + f1(pr * 0.6) + '" fill="' + ["#adb5bd", "#868e96", "#ced4da", "#e9ecef"][p % 4] + '" stroke="#6c757d" stroke-width="2"/>';
            c += '<ellipse cx="' + f1(px - pr * 0.3) + '" cy="' + f1(py - pr * 0.25) + '" rx="' + f1(pr * 0.35) + '" ry="' + f1(pr * 0.15) + '" fill="#ffffff" opacity="0.7"/>';
        }
        for (var f = 0; f < 50; f++) c += '<g transform="translate(' + f1(r() * 1600) + " " + f1(480 + r() * 200) + ')"><circle r="5" fill="' + ["#ffffff", "#ffd43b", "#ff8fab", "#b197fc"][f % 4] + '"/><circle r="2" fill="#fff3bf"/></g>';
        for (var h = 0; h < 120; h++) { var hx = r() * 1600, hy = 470 + r() * 230; c += '<path d="M' + f1(hx) + " " + f1(hy) + ' l 3 -12 l 3 12" fill="none" stroke="#2b8a3e" stroke-width="2"/>'; }
        // nenúfares sobre el agua
        [[220, 380, 1], [380, 340, 0.7], [1320, 370, 0.8], [1460, 330, 0.6]].forEach(function (n) {
            c += '<path d="M' + n[0] + ' ' + n[1] + ' m -' + (46 * n[2]) + ' 0 a ' + (46 * n[2]) + ' ' + (16 * n[2]) + ' 0 1 0 ' + (92 * n[2]) + ' 0 L' + n[0] + ' ' + n[1] + ' Z" fill="#40c057" stroke="#2b8a3e" stroke-width="3"/>';
        });
        c += '<g transform="translate(1340 362)"><ellipse rx="12" ry="7" fill="#ffc9de"/><ellipse rx="6" ry="9" fill="#faa2c1" cy="-4"/></g>';
        return svg(1600, 900, c, defs);
    }

    function junco() {
        var c = '';
        [[30, 0.0, "#2b8a3e"], [50, -0.15, "#37b24d"], [70, 0.12, "#2f9e44"], [90, -0.05, "#40c057"]].forEach(function (j) {
            c += '<path d="M' + j[0] + ' 300 Q ' + (j[0] + j[1] * 200) + ' 160 ' + (j[0] + j[1] * 300) + ' 40" fill="none" stroke="' + j[2] + '" stroke-width="7" stroke-linecap="round"/>';
        });
        c += '<rect x="44" y="40" width="14" height="52" rx="7" fill="#8a5228" transform="rotate(-8 51 66)"/><rect x="82" y="60" width="13" height="46" rx="6" fill="#a0622d" transform="rotate(6 88 83)"/>';
        c += '<path d="M10 300 Q 30 240 20 200 M110 300 Q 96 230 118 190" fill="none" stroke="#69db7c" stroke-width="10" stroke-linecap="round"/>';
        return svg(130, 300, c);
    }

    /** Rana sobre su hoja (200 × 160). cara: normal, feliz, uy. */
    function rana(cara) {
        var defs = rad("rn", "#b2f2bb", "#2f9e44", 0.4, 0.3);
        var c = '<ellipse cx="100" cy="140" rx="94" ry="20" fill="#40c057" stroke="#2b8a3e" stroke-width="4"/>';
        c += '<ellipse cx="60" cy="128" rx="26" ry="12" fill="url(#rn)" stroke="#1b5e2a" stroke-width="3"/><ellipse cx="140" cy="128" rx="26" ry="12" fill="url(#rn)" stroke="#1b5e2a" stroke-width="3"/>';
        c += '<ellipse cx="100" cy="100" rx="56" ry="36" fill="url(#rn)" stroke="#1b5e2a" stroke-width="4"/>';
        c += '<ellipse cx="100" cy="112" rx="34" ry="18" fill="#d3f9d8"/>';
        [70, 130].forEach(function (x) {
            c += '<circle cx="' + x + '" cy="62" r="20" fill="url(#rn)" stroke="#1b5e2a" stroke-width="4"/>';
            if (cara === "uy") c += '<ellipse cx="' + x + '" cy="64" rx="22" ry="12" fill="#2f9e44" stroke="#1b5e2a" stroke-width="3"/>';
            else if (cara === "feliz") c += '<path d="M' + (x - 9) + ' 64 q 9 -10 18 0" fill="none" stroke="#1b2a12" stroke-width="4" stroke-linecap="round"/>';
            else c += '<circle cx="' + x + '" cy="62" r="11" fill="#ffffff"/><circle cx="' + (x + 2) + '" cy="63" r="6" fill="#111"/>';
        });
        c += cara === "feliz" ? '<path d="M76 98 Q 100 122 124 98 Z" fill="#ff8787" stroke="#1b2a12" stroke-width="3"/>' : '<path d="M80 100 Q 100 112 120 100" fill="none" stroke="#1b2a12" stroke-width="3.5" stroke-linecap="round"/>';
        c += '<circle cx="66" cy="96" r="7" fill="#ffa8a8" opacity="0.6"/><circle cx="134" cy="96" r="7" fill="#ffa8a8" opacity="0.6"/>';
        return svg(200, 160, c, defs);
    }

    /** Ranita sola (150 × 130), para el nivel de cruzar el río. */
    function ranita() {
        var defs = rad("rt", "#b2f2bb", "#2f9e44", 0.4, 0.3);
        var c = '<ellipse cx="44" cy="112" rx="26" ry="12" fill="url(#rt)" stroke="#1b5e2a" stroke-width="3"/><ellipse cx="106" cy="112" rx="26" ry="12" fill="url(#rt)" stroke="#1b5e2a" stroke-width="3"/>';
        c += '<ellipse cx="75" cy="84" rx="50" ry="34" fill="url(#rt)" stroke="#1b5e2a" stroke-width="4"/><ellipse cx="75" cy="96" rx="30" ry="16" fill="#d3f9d8"/>';
        [50, 100].forEach(function (x) { c += '<circle cx="' + x + '" cy="46" r="18" fill="url(#rt)" stroke="#1b5e2a" stroke-width="4"/><circle cx="' + x + '" cy="46" r="10" fill="#ffffff"/><circle cx="' + (x + 2) + '" cy="47" r="5.5" fill="#111"/>'; });
        c += '<path d="M56 86 Q 75 100 94 86" fill="none" stroke="#1b2a12" stroke-width="3.5" stroke-linecap="round"/>';
        c += '<circle cx="42" cy="80" r="6" fill="#ffa8a8" opacity="0.6"/><circle cx="108" cy="80" r="6" fill="#ffa8a8" opacity="0.6"/>';
        return svg(150, 130, c, defs);
    }

    function pez() {
        var defs = lin("pz", "#ffa94d", "#e8590c");
        var c = '<path d="M150 50 L196 20 L190 50 L196 80 Z" fill="#ff922b" stroke="#c2410c" stroke-width="3"/>';
        c += '<ellipse cx="90" cy="50" rx="72" ry="36" fill="url(#pz)" stroke="#c2410c" stroke-width="4"/>';
        c += '<path d="M80 18 Q 100 0 120 20" fill="#ff922b" stroke="#c2410c" stroke-width="3"/>';
        c += '<path d="M104 36 q 12 14 0 28 M120 36 q 12 14 0 28" fill="none" stroke="#ffd8a8" stroke-width="3"/>';
        c += '<circle cx="48" cy="42" r="9" fill="#ffffff"/><circle cx="46" cy="42" r="5" fill="#111"/>';
        c += '<path d="M22 56 q 8 6 16 0" fill="none" stroke="#7a2e00" stroke-width="3" stroke-linecap="round"/>';
        return svg(200, 100, c, defs);
    }

    function pato(cuac) {
        var defs = rad("pt", "#ffffff", "#dee2e6", 0.4, 0.3);
        var c = '<ellipse cx="100" cy="100" rx="70" ry="34" fill="url(#pt)" stroke="#868e96" stroke-width="4"/>';
        c += '<path d="M150 90 Q 180 70 172 104" fill="url(#pt)" stroke="#868e96" stroke-width="4"/>';
        c += '<path d="M70 92 Q 100 70 130 92 Q 104 112 70 92 Z" fill="#e9ecef" stroke="#868e96" stroke-width="3"/>';
        c += '<circle cx="54" cy="58" r="28" fill="url(#pt)" stroke="#868e96" stroke-width="4"/>';
        c += cuac ? '<path d="M28 56 L2 48 L24 64 L2 74 L28 70 Z" fill="#ff922b" stroke="#c2410c" stroke-width="3"/>' : '<path d="M28 58 L4 62 L28 70 Z" fill="#ff922b" stroke="#c2410c" stroke-width="3"/>';
        c += '<circle cx="48" cy="50" r="5" fill="#111"/><circle cx="49" cy="48" r="1.6" fill="#fff"/>';
        c += '<path d="M30 130 Q 100 140 170 130" fill="none" stroke="#a5d8ff" stroke-width="4" stroke-linecap="round"/>';
        return svg(200, 150, c, defs);
    }

    function libelula() {
        var c = '<g fill="#d0ebff" stroke="#4dabf7" stroke-width="2" opacity="0.85"><ellipse cx="40" cy="28" rx="34" ry="10" transform="rotate(-12 40 28)"/><ellipse cx="100" cy="28" rx="34" ry="10" transform="rotate(12 100 28)"/><ellipse cx="42" cy="44" rx="28" ry="8" transform="rotate(10 42 44)"/><ellipse cx="98" cy="44" rx="28" ry="8" transform="rotate(-10 98 44)"/></g>';
        c += '<rect x="64" y="24" width="12" height="64" rx="6" fill="#12b886" stroke="#087f5b" stroke-width="2"/><circle cx="70" cy="22" r="9" fill="#20c997" stroke="#087f5b" stroke-width="2"/>';
        return svg(140, 92, c);
    }

    /** Muelle de madera (1300 × 330), con postes que bajan al agua; la superficie ocupa y 0…64. */
    function muelle() {
        var r = azar(73);
        var defs = lin("mu", "#d9a066", "#9c6236") + lin("mp", "#7a4a20", "#4a2a12");
        var c = '<ellipse cx="650" cy="318" rx="620" ry="14" fill="#1c3a5a" opacity="0.25"/>';
        [90, 400, 880, 1190].forEach(function (x) { c += '<rect x="' + x + '" y="40" width="40" height="280" rx="10" fill="url(#mp)" stroke="#2b1405" stroke-width="4"/>'; });
        c += '<rect x="30" y="56" width="1240" height="40" fill="url(#mp)" stroke="#2b1405" stroke-width="4"/>';
        c += '<path d="M20 4 Q 20 -2 30 -2 L1270 -2 Q 1282 -2 1282 8 L1286 58 L14 58 Z" fill="url(#mu)" stroke="#5a3014" stroke-width="4"/>';
        for (var x = 120; x < 1280; x += 120) c += '<line x1="' + x + '" y1="0" x2="' + x + '" y2="58" stroke="#6b4123" stroke-width="4"/>';
        for (var k = 0; k < 18; k++) { var vx = 30 + r() * 1220; c += '<path d="M' + f1(vx) + ' ' + f1(14 + r() * 34) + ' q 30 -6 60 0" fill="none" stroke="#8a5228" stroke-width="2" opacity="0.6"/>'; }
        for (var n = 60; n < 1280; n += 120) c += '<circle cx="' + n + '" cy="10" r="3.5" fill="#495057"/><circle cx="' + n + '" cy="48" r="3.5" fill="#495057"/>';
        c += '<path d="M1240 60 Q 1290 90 1260 140 Q 1230 180 1270 210" fill="none" stroke="#e9c46a" stroke-width="9" stroke-linecap="round"/>';
        return svg(1300, 330, c, defs);
    }

    /** Manta de picnic a cuadros (980 × 300): la almohadilla táctil del río. */
    function manta() {
        var c = '<rect x="10" y="10" width="960" height="280" rx="34" fill="#ffffff" stroke="#c92a2a" stroke-width="6"/>';
        for (var x = 10; x < 970; x += 60) c += '<rect x="' + x + '" y="10" width="30" height="280" fill="#ff6b6b" opacity="0.55"/>';
        for (var y = 10; y < 290; y += 60) c += '<rect x="10" y="' + y + '" width="960" height="30" fill="#ff6b6b" opacity="0.45"/>';
        c += '<rect x="10" y="10" width="960" height="280" rx="34" fill="none" stroke="#c92a2a" stroke-width="6"/>';
        c += '<rect x="30" y="30" width="920" height="240" rx="24" fill="none" stroke="#ffffff" stroke-width="4" stroke-dasharray="10 10"/>';
        [210, 490, 770].forEach(function (x) { c += '<ellipse cx="' + x + '" cy="232" rx="110" ry="20" fill="#7a1414" opacity="0.22"/>'; });
        return svg(980, 300, c);
    }

    /** Balde de arena boca abajo (240 × 240): esconde la muestra. */
    function balde(c0, c1, borde) {
        var defs = lin("bd", c0, c1);
        var c = '<ellipse cx="120" cy="220" rx="96" ry="13" fill="#3b2a1a" opacity="0.28"/>';
        c += '<path d="M60 52 L180 52 L206 208 L34 208 Z" fill="url(#bd)" stroke="' + borde + '" stroke-width="6" stroke-linejoin="round"/>';
        c += '<rect x="26" y="196" width="188" height="20" rx="8" fill="' + c1 + '" stroke="' + borde + '" stroke-width="5"/>';
        c += '<rect x="52" y="40" width="136" height="16" rx="6" fill="' + c1 + '" stroke="' + borde + '" stroke-width="5"/>';
        c += '<path d="M46 196 Q 120 260 194 196" fill="none" stroke="#495057" stroke-width="5"/>';
        c += '<g fill="#ffe8a3" stroke="#e9c46a" stroke-width="2"><circle cx="120" cy="130" r="30"/></g>';
        c += '<text x="120" y="146" text-anchor="middle" font-family="Arial Rounded MT Bold, Arial" font-weight="bold" font-size="44" fill="' + borde + '">?</text>';
        c += '<path d="M76 70 L66 184" stroke="#ffffff" stroke-width="7" stroke-linecap="round" opacity="0.45"/>';
        return svg(240, 240, c, defs);
    }

    /** Cubeta de metal con agua (380 × 260) y su pared delantera (lo que entra se "hunde"). */
    function cubetaRio() {
        var defs = lin("cr", "#ced4da", "#868e96", false);
        var c = '<ellipse cx="190" cy="250" rx="160" ry="12" fill="#1c3a5a" opacity="0.25"/>';
        c += '<path d="M90 112 Q 190 -10 290 112" fill="none" stroke="#495057" stroke-width="10" stroke-linecap="round"/>';
        c += '<path d="M40 110 L340 110 L316 244 L64 244 Z" fill="url(#cr)" stroke="#343a40" stroke-width="6" stroke-linejoin="round"/>';
        c += '<ellipse cx="190" cy="112" rx="150" ry="22" fill="#495057" stroke="#343a40" stroke-width="5"/>';
        c += '<ellipse cx="190" cy="118" rx="136" ry="16" fill="#4dabf7"/><path d="M110 118 q 16 -6 32 0 M220 120 q 16 -6 32 0" fill="none" stroke="#d0ebff" stroke-width="3"/>';
        return svg(380, 260, c, defs);
    }
    function cubetaRioFrente() {
        var defs = lin("crf", "#e9ecef", "#868e96", false) + lin("agf", "#74c0fc", "#1971c2");
        var c = '<path d="M44 130 L336 130 L316 244 L64 244 Z" fill="url(#crf)" stroke="#343a40" stroke-width="6" stroke-linejoin="round"/>';
        c += '<path d="M44 130 L336 130" stroke="#4dabf7" stroke-width="8" opacity="0.8"/>';
        c += '<path d="M70 132 L336 132 L330 160 L60 160 Z" fill="url(#agf)" opacity="0.55"/>';
        c += '<rect x="60" y="170" width="260" height="12" rx="6" fill="#adb5bd"/><rect x="66" y="208" width="248" height="10" rx="5" fill="#adb5bd"/>';
        c += '<path d="M80 140 L72 236" stroke="#ffffff" stroke-width="8" stroke-linecap="round" opacity="0.55"/>';
        c += '<g transform="translate(250 200)"><path d="M-14 0 a 14 14 0 1 0 28 0 a 14 14 0 1 0 -28 0" fill="#ffd43b" stroke="#e67700" stroke-width="3"/><path d="M-6 0 l 4 4 l 8 -8" fill="none" stroke="#e67700" stroke-width="3"/></g>';
        return svg(380, 260, c, defs);
    }

    // ================================================================== reacciones

    var Phaser = global.Phaser;
    var W = 1600, H = 900;
    function U() { return global.EscenarioTexturaUtil; }
    function img() { return U().img.apply(null, arguments); }
    function lerp(a, b, u) { return a + (b - a) * u; }
    function azarEn(a, b) { return a + Math.random() * (b - a); }
    function sonar(n) { return U().sonar(n); }
    function visibleMundo() { return U().visibleMundo(); }

    var metodos = {
        crearFondo: function () {
            var self = this;
            this.cielo = img(this, W / 2, H / 2, "fondoRio").setDepth(0);
            this.olas = this.add.graphics().setDepth(0.2);
            this.tinteRio = this.add.graphics().setDepth(0.25);
            this.arcoiris = this.add.graphics().setDepth(0.3);
            this.arcoiris.alfa = 0;
            this.patos = [0, 1].map(function (i) {
                var p = img(self, 200 + i * 700, 300 + i * 20, "pato", 0.55).setOrigin(0.5, 0.85).setDepth(2.05);
                p.vx = 26 + i * 8; p.fase = i * 2; p.cuac = 0; p.aleteo = 0;
                p.setFlipX(p.vx > 0);
                return p;
            });
            this.pez = img(this, -200, 400, "pez", 0.55).setDepth(2.04).setVisible(false);
            this.pez.t = -1;
            this.rana = img(this, 220, 392, "rana", 0.62).setOrigin(0.5, 0.92).setDepth(2.05);
            this.rana.hasta = 0; this.rana.salto = 0;
            this.libelula = img(this, 900, 160, "libelula", 0.5).setDepth(1.6);
            this.libelula.cx = 900; this.libelula.cy = 160; this.libelula.susto = 0;
            this.juncos = [[60, 1.1], [190, 0.85], [1430, 0.95], [1560, 1.15]].map(function (j) {
                var s = img(self, j[0], 720, "junco", j[1]).setOrigin(0.5, 1).setDepth(1.3);
                s.temblor = 0; s.fase = Math.random() * 6;
                return s;
            });
            this.luciernagas = false;
            this.tLuc = 0;
        },

        luzFondo: function (i) {
            var n = Math.max(0, Math.min(3, i | 0));
            this.cielo.setTint([0xffffff, 0xffffff, 0xffe8cc, 0xc9bdf2][n]);
            this.juncos.forEach(function (j) { j.setTint([0xffffff, 0xffffff, 0xffe8cc, 0xbfb3ea][n]); });
            this.tinteRio.clear();
            if (n >= 2) {
                this.tinteRio.fillStyle(n === 3 ? 0x5f3dc4 : 0xff922b, n === 3 ? 0.22 : 0.12);
                this.tinteRio.fillRect(0, 0, W, RIO_Y1);
            }
            this.luciernagas = n === 3;
        },

        caraRana: function (cara, ms) {
            this.rana.setTexture(cara === "feliz" ? "rana_feliz" : (cara === "uy" ? "rana_uy" : "rana"));
            this.rana.hasta = this.t + (ms || 1800);
        },

        saltarPez: function () {
            if (this.pez.t >= 0 || this.modo === "cruzar") return;
            var vis = visibleMundo();
            this.pez.x0 = azarEn(Math.max(vis.x0 + 80, 380), Math.min(vis.x1 - 80, 1220));
            this.pez.dir = Math.random() < 0.5 ? 1 : -1;
            this.pez.t = 0;
            this.pez.setVisible(true);
            this.pez.setFlipX(this.pez.dir > 0);
            this.partFondo.emitir(this.pez.x0, 330, { tipo: "gota", n: 8, tintes: [0xd0ebff, 0xffffff], vel: [80, 200], ang: [-Math.PI * 0.85, -Math.PI * 0.15], grav: 500, vida: [500, 800], escala: [0.25, 0.4], prof: 0.36 });
        },

        ambienteFondo: function (tipo) {
            var self = this;
            if (tipo === "liso") {
                this.saltarPez();
                this.partFondo.emitir(azarEn(400, 1200), 300, { tipo: "chispa", n: 5, tintes: [0xffffff, 0xd0ebff], vel: [40, 120], vida: [500, 900], escala: [0.2, 0.4], add: true, prof: 0.36 });
            } else if (tipo === "duro") {
                this.rana.salto = 1;
                this.caraRana("normal", 900);
                this.cameras.main.shake(120, 0.002);
            } else if (tipo === "suave" || tipo === "blando") {
                this.patos.forEach(function (p) { p.cuac = 1; p.aleteo = 1; });
                sonar("cuac");
                if (tipo === "blando") for (var b = 0; b < 4; b++) this.partFondo.emitir(azarEn(300, 1300), 400, { tipo: "burbuja", n: 1, tinte: 0xffffff, vel: [30, 70], ang: [-Math.PI * 0.6, -Math.PI * 0.4], grav: -20, vida: [1200, 1800], escala: [0.3, 0.5], alfa: 0.8, prof: 0.36 });
            } else if (tipo === "aspero") {
                this.juncos.forEach(function (j) { j.temblor = 1; });
                this.libelula.susto = 1;
            } else if (tipo === "acierto" || tipo === "fiesta") {
                this.caraRana("feliz", tipo === "fiesta" ? 6000 : 2600);
                this.rana.salto = 1;
                this.saltarPez();
                this.arcoiris.alfa = 1;
                this.patos.forEach(function (p) { p.cuac = 1; p.aleteo = 1; });
                var vis = visibleMundo();
                for (var v = 0; v < 2; v++) this.part.emitir(azarEn(vis.x0 + 100, vis.x1 - 100), vis.y0 - 20, { tipo: Math.random() < 0.5 ? "chispa" : "gota", n: 5, tintes: [0xffd43b, 0x74c0fc, 0x8ce99a, 0xffffff], vel: [40, 140], ang: [Math.PI * 0.3, Math.PI * 0.7], grav: 160, vida: [1800, 2600], escala: [0.3, 0.55], giro: 4, prof: 58 });
                sonar("pio");
            } else if (tipo === "error") {
                this.caraRana("uy", 1800);
                this.partFondo.emitir(this.rana.x, this.rana.y - 10, { tipo: "gota", n: 6, tintes: [0xd0ebff], vel: [40, 120], ang: [-Math.PI * 0.9, -Math.PI * 0.1], grav: 400, vida: [400, 700], escala: [0.2, 0.35], prof: 0.55 });
            }
        },

        actualizarFondo: function (dt, t) {
            var s = dt / 1000;
            var self = this;
            // el agua corre: rayitas claras que avanzan
            var g = this.olas;
            g.clear();
            g.lineStyle(3, 0xe7f5ff, 0.55);
            for (var i = 0; i < 26; i++) {
                var y = RIO_Y0 + 24 + (i * 37) % (RIO_Y1 - RIO_Y0 - 40);
                var x = ((i * 211 + t * (0.03 + (i % 3) * 0.01)) % (W + 120)) - 60;
                g.beginPath(); g.moveTo(x, y); g.lineTo(x + 26, y - 4); g.lineTo(x + 52, y); g.strokePath();
            }
            // patos que nadan y hacen cuac
            var enOrilla = this.modo === "cruzar";   // en "cruzar" el río del fondo queda tapado por la orilla
            this.patos.forEach(function (p) {
                p.setVisible(!enOrilla);
                p.x += p.vx * s;
                if (p.x > W + 120) p.x = -120;
                p.cuac = Math.max(0, p.cuac - s * 1.5);
                p.aleteo = Math.max(0, p.aleteo - s * 1.5);
                p.setTexture(p.cuac > 0.3 && Math.floor(t / 150) % 2 ? "pato_cuac" : "pato");
                p.y = (p === self.patos[0] ? 300 : 322) + Math.sin(t / 600 + p.fase) * 3 - Math.abs(Math.sin(p.aleteo * Math.PI * 3)) * 10;
                p.setRotation(Math.sin(t / 800 + p.fase) * 0.04);
            });
            // pez que salta en arco
            var pz = this.pez;
            if (pz.t >= 0) {
                pz.t += dt;
                var u = pz.t / 1100;
                pz.x = pz.x0 + pz.dir * u * 160;
                pz.y = 340 - Math.sin(u * Math.PI) * 170;
                pz.setRotation(pz.dir * (-0.9 + u * 1.8));
                if (u >= 1) {
                    pz.t = -1;
                    pz.setVisible(false);
                    this.partFondo.emitir(pz.x, 336, { tipo: "gota", n: 8, tintes: [0xd0ebff, 0xffffff], vel: [60, 180], ang: [-Math.PI * 0.85, -Math.PI * 0.15], grav: 500, vida: [400, 700], escala: [0.2, 0.35], prof: 0.36 });
                    sonar("chapoteo");
                }
            }
            // rana: salta y vuelve a su hoja
            var rn = this.rana;
            rn.setVisible(this.modo !== "cruzar");
            if (rn.hasta && t > rn.hasta) { rn.setTexture("rana"); rn.hasta = 0; }
            rn.salto = Math.max(0, rn.salto - s * 1.4);
            rn.y = 392 - Math.abs(Math.sin(rn.salto * Math.PI)) * 90 * (rn.salto > 0 ? 1 : 0);
            rn.setScale(rn.base * 0.62 * (1 + Math.sin(t / 700) * 0.02), rn.base * 0.62 * (1 - Math.sin(t / 700) * 0.02));
            // libélula que revolotea (y huye si algo raspa)
            var lb = this.libelula;
            lb.susto = Math.max(0, lb.susto - s * 0.7);
            lb.x = lb.cx + Math.sin(t / 900) * 220 + Math.sin(t / 130) * 30 * lb.susto;
            lb.y = lb.cy + Math.sin(t / 600) * 50 - lb.susto * 60;
            lb.setScale(lb.base * 0.5 * (0.85 + Math.abs(Math.sin(t / 40)) * 0.15), lb.base * 0.5);
            // juncos que se mecen
            this.juncos.forEach(function (j) {
                j.temblor = Math.max(0, j.temblor - s * 1.3);
                j.setRotation(Math.sin(t / 1300 + j.fase) * 0.03 + Math.sin(t / 50) * 0.07 * j.temblor);
            });
            // arcoíris al acertar
            this.arcoiris.alfa = Math.max(0, this.arcoiris.alfa - s * 0.3);
            var ar = this.arcoiris;
            ar.clear();
            if (ar.alfa > 0.01) {
                ["#ff6b6b", "#ffa94d", "#ffd43b", "#69db7c", "#4dabf7", "#9775fa"].forEach(function (col, k) {
                    ar.lineStyle(16, parseInt(col.slice(1), 16), ar.alfa * 0.55);
                    ar.beginPath();
                    ar.arc(800, 420, 520 - k * 16, Math.PI, 0, false);
                    ar.strokePath();
                });
            }
            // luciérnagas al anochecer
            if (this.luciernagas) {
                this.tLuc += dt;
                if (this.tLuc > 250) {
                    this.tLuc = 0;
                    var vis = visibleMundo();
                    this.partFondo.emitir(azarEn(vis.x0, vis.x1), azarEn(260, 640), { tipo: "halo", n: 1, tinte: 0xfff3a0, vel: [10, 30], grav: -4, vida: [2200, 3200], escala: [0.08, 0.14], alfa: 0.9, flota: 30, roce: 1, add: true, prof: 1.5 });
                }
            }
        }
    };

    global.EscenarioFondo = {
        nombre: "rio",
        mesa: "muelle",
        mesaY: 644,
        mesaK: 1.02,
        bandeja: "manta",
        luzMarco: 0xffe3a3,
        tapa: "balde",
        contenedor: "cubetaRio",
        fiesta: ["chispa", "gota"],
        metodos: metodos,
        lista: function () {
            return [
                ["fondoRio", fondoRio(), 1],
                ["junco", junco(), 1.2],
                ["rana", rana("normal"), 1.3],
                ["rana_feliz", rana("feliz"), 1.3],
                ["rana_uy", rana("uy"), 1.3],
                ["pez", pez(), 1.3],
                ["ranita", ranita(), 1.4],
                ["pato", pato(false), 1.3],
                ["pato_cuac", pato(true), 1.3],
                ["libelula", libelula(), 1.3],
                ["muelle", muelle(), 1],
                ["manta", manta(), 1],
                ["balde0", balde("#ffd43b", "#f08c00", "#a65e00"), 1.6],
                ["balde1", balde("#74c0fc", "#1c7ed6", "#0b4a8a"), 1.6],
                ["balde2", balde("#ff8787", "#e03131", "#8a1c1c"), 1.6],
                ["cubetaRio", cubetaRio(), 1.3],
                ["cubetaRioFrente", cubetaRioFrente(), 1.3]
            ];
        }
    };
})(typeof window !== "undefined" ? window : global);
