/**
 * EscenarioFondo "habitacion" — «La habitación de los sueños» para "¡Buscando la textura suave como el algodón!".
 *
 * Un cuarto infantil acogedor: papel tapiz con estrellas, ventana con cortinas que ondean, cama con almohadas, cómoda
 * con un perrito que duerme en su cojín, estante con juguetes que saltan, móvil de estrellas colgado del techo,
 * alfombra de arcoíris, mesita de juegos con colchoneta acolchada, cajas de regalo misteriosas y cesta de mimbre en
 * dos capas. Reacciona: lo suave alegra al perrito y mece el móvil; lo áspero lo despierta gruñón; lo duro hace saltar
 * los juguetes; acertar enciende las estrellas del móvil; equivocarse hace que el perrito se tape los ojos.
 * Cada nivel cambia la luz: mañana, mediodía, tarde y noche con lucecita.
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
    function estrellaPath(cx, cy, r, ri) {
        var d = "";
        for (var i = 0; i < 10; i++) {
            var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? ri : r;
            d += (i ? " L" : "M") + f1(cx + Math.cos(a) * rr) + " " + f1(cy + Math.sin(a) * rr);
        }
        return d + " Z";
    }

    // ================================================================== dibujos

    function fondoHabitacion() {
        var r = azar(61);
        var defs = lin("pa", "#efe7ff", "#d9ccff") + lin("pi", "#f3c99a", "#d39b62") + lin("ve", "#9ad8ff", "#e9f8ff") +
            lin("ma", "#ffffff", "#e6e0f5") + lin("co", "#ffd6e7", "#f4a3c4") + lin("ca", "#b5e3ff", "#74c0fc") +
            '<radialGradient id="rin" cx="0.5" cy="0.4" r="0.75"><stop offset="0.6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#3b1a5a" stop-opacity="0.35"/></radialGradient>';
        var c = '<rect width="1600" height="900" fill="url(#pa)"/>';
        // papel tapiz: estrellitas y lunas en rombo
        for (var y = 30; y < 700; y += 70) for (var x = 20 + ((y / 70) % 2) * 50; x < 1600; x += 100) {
            if ((y + x) % 3 === 0) c += '<path d="M' + (x + 6) + ' ' + (y - 8) + ' a 10 10 0 1 0 6 16 a 8 8 0 1 1 -6 -16 Z" fill="#ffffff" opacity="0.55"/>';
            else c += '<path d="' + estrellaPath(x, y, 8, 3.5) + '" fill="' + (x % 3 ? "#fff3bf" : "#ffffff") + '" opacity="0.7"/>';
        }
        // moldura y zócalo
        c += '<rect x="0" y="0" width="1600" height="26" fill="#c5b3f2"/><rect x="0" y="22" width="1600" height="6" fill="#ffffff" opacity="0.7"/>';
        c += '<rect x="0" y="672" width="1600" height="22" fill="#ffffff"/><rect x="0" y="690" width="1600" height="5" fill="#b9a6e8"/>';
        // ventana
        c += '<rect x="112" y="84" width="376" height="312" rx="18" fill="#b9a6e8" opacity="0.5"/>';
        c += '<rect x="118" y="90" width="364" height="300" rx="16" fill="url(#ma)" stroke="#a593d6" stroke-width="5"/>';
        c += '<rect x="138" y="110" width="324" height="260" rx="8" fill="url(#ve)"/>';
        c += '<g fill="#ffffff"><ellipse cx="210" cy="170" rx="46" ry="16"/><circle cx="194" cy="158" r="18"/><circle cx="222" cy="152" r="22"/><ellipse cx="380" cy="230" rx="40" ry="14"/><circle cx="392" cy="220" r="18"/></g>';
        c += '<path d="M138 320 Q 230 270 320 300 T 462 290 L462 370 L138 370 Z" fill="#a9e34b"/><path d="M138 345 Q 300 315 462 345 L462 370 L138 370 Z" fill="#74b816"/>';
        c += '<rect x="292" y="110" width="14" height="260" fill="url(#ma)"/><rect x="138" y="234" width="324" height="14" fill="url(#ma)"/>';
        c += '<rect x="104" y="384" width="392" height="24" rx="10" fill="#ffffff" stroke="#a593d6" stroke-width="4"/>';
        c += '<rect x="100" y="66" width="400" height="16" rx="8" fill="#e599f7"/><circle cx="100" cy="74" r="12" fill="#cc5de8"/><circle cx="500" cy="74" r="12" fill="#cc5de8"/>';
        // cama a la izquierda
        c += '<rect x="-20" y="430" width="250" height="44" rx="18" fill="#ffc9de" stroke="#e64980" stroke-width="5"/>';
        c += '<path d="M-20 474 L240 474 L240 640 L-20 640 Z" fill="url(#co)" stroke="#e64980" stroke-width="5"/>';
        for (var q = 0; q < 4; q++) c += '<path d="M' + (q * 64 - 20) + ' 474 L' + (q * 64 - 20) + ' 640" stroke="#ffffff" stroke-width="3" stroke-dasharray="6 8" opacity="0.8"/>';
        c += '<ellipse cx="120" cy="476" rx="96" ry="30" fill="#ffffff" stroke="#e599b8" stroke-width="4"/>';
        c += '<rect x="0" y="640" width="30" height="50" fill="#e64980"/><rect x="200" y="640" width="30" height="50" fill="#e64980"/>';
        // cómoda a la derecha (el perrito duerme encima, en su cojín) y estante con juguetes
        c += '<rect x="1090" y="430" width="330" height="260" rx="14" fill="url(#ca)" stroke="#1c7ed6" stroke-width="5"/>';
        [470, 550, 630].forEach(function (yy) {
            c += '<rect x="1110" y="' + (yy - 26) + '" width="290" height="64" rx="10" fill="#d0ebff" stroke="#1c7ed6" stroke-width="3"/>';
            c += '<circle cx="1255" cy="' + (yy + 6) + '" r="9" fill="#ffd43b" stroke="#e67700" stroke-width="3"/>';
        });
        c += '<rect x="1236" y="370" width="38" height="60" rx="6" fill="#ffd43b" stroke="#e67700" stroke-width="4"/><path d="M1196 380 L1314 380 L1290 320 L1220 320 Z" fill="#ffc9de" stroke="#e64980" stroke-width="4"/>';
        c += '<rect x="1060" y="226" width="440" height="20" rx="6" fill="#ffffff" stroke="#a593d6" stroke-width="4"/>';
        c += '<path d="M1090 246 L1106 246 L1106 280 Z" fill="#a593d6"/><path d="M1470 246 L1454 246 L1454 280 Z" fill="#a593d6"/>';
        [["#ff8787", 1080], ["#ffd43b", 1098], ["#69db7c", 1116]].forEach(function (b) { c += '<rect x="' + b[1] + '" y="170" width="16" height="56" rx="3" fill="' + b[0] + '" stroke="#5f3dc4" stroke-width="2"/>'; });
        c += '<path d="M1450 226 L1490 226 L1484 190 L1456 190 Z" fill="#ff922b" stroke="#d9480f" stroke-width="3"/><circle cx="1470" cy="176" r="18" fill="#51cf66"/><circle cx="1458" cy="166" r="12" fill="#8ce99a"/>';
        // cuadro con un arcoíris
        c += '<rect x="560" y="110" width="200" height="140" rx="10" fill="#ffffff" stroke="#fab005" stroke-width="8"/>';
        ["#ff6b6b", "#ffa94d", "#ffd43b", "#69db7c", "#4dabf7"].forEach(function (col, i) {
            c += '<path d="M' + (600 + i * 9) + ' 230 A ' + (60 - i * 9) + ' ' + (60 - i * 9) + ' 0 0 1 ' + (720 - i * 9) + ' 230" fill="none" stroke="' + col + '" stroke-width="9"/>';
        });
        // piso de madera clarita y alfombra de arcoíris
        c += '<rect x="0" y="695" width="1600" height="205" fill="url(#pi)"/>';
        for (var p = 726; p < 900; p += 34) c += '<line x1="0" y1="' + p + '" x2="1600" y2="' + p + '" stroke="#b9824a" stroke-width="2.5" opacity="0.5"/>';
        c += '<ellipse cx="800" cy="820" rx="640" ry="80" fill="#ffc9de"/><ellipse cx="800" cy="820" rx="560" ry="66" fill="#d0bfff"/><ellipse cx="800" cy="820" rx="470" ry="52" fill="#a5d8ff"/><ellipse cx="800" cy="820" rx="380" ry="38" fill="#b2f2bb"/><ellipse cx="800" cy="820" rx="290" ry="24" fill="#fff3bf"/>';
        for (var k = 0; k < 30; k++) c += '<circle cx="' + f1(r() * 1600) + '" cy="' + f1(30 + r() * 640) + '" r="' + f1(1 + r() * 1.5) + '" fill="#ffffff" opacity="0.6"/>';
        c += '<rect width="1600" height="900" fill="url(#rin)"/>';
        return svg(1600, 900, c, defs);
    }

    function cortina(lado) {
        var defs = lin("ct", "#ffc9de", "#f783ac", false);
        var esp = lado === "d" ? ' transform="translate(150 0) scale(-1 1)"' : "";
        var c = "<g" + esp + ">";
        c += '<path d="M10 0 L140 0 Q 120 120 100 200 Q 84 270 120 340 L20 340 Q 6 170 10 0 Z" fill="url(#ct)" stroke="#d6336c" stroke-width="4"/>';
        c += '<g fill="#ffffff" opacity="0.8">';
        [[40, 40], [90, 60], [50, 120], [100, 150], [40, 200], [80, 250], [50, 300]].forEach(function (p) { c += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="7"/>'; });
        c += '</g><path d="M30 0 Q 40 170 34 340 M70 0 Q 70 170 66 340" fill="none" stroke="#d6336c" stroke-width="2" opacity="0.4"/>';
        c += '<rect x="14" y="200" width="110" height="18" rx="9" fill="#fab005" stroke="#e67700" stroke-width="3"/>';
        c += "</g>";
        return svg(150, 340, c, defs);
    }

    function movilBarra() {
        var c = '<line x1="160" y1="0" x2="160" y2="50" stroke="#868e96" stroke-width="4"/>';
        c += '<path d="M20 60 Q 160 30 300 60" fill="none" stroke="#e599f7" stroke-width="10" stroke-linecap="round"/>';
        c += '<circle cx="160" cy="48" r="12" fill="#ffd43b" stroke="#e67700" stroke-width="3"/>';
        return svg(320, 70, c);
    }
    function colgante(tipo) {
        var c = '<line x1="50" y1="0" x2="50" y2="60" stroke="#adb5bd" stroke-width="2.5"/>';
        if (tipo === 0) c += '<path d="' + estrellaPath(50, 96, 38, 17) + '" fill="#ffd43b" stroke="#e67700" stroke-width="4"/>';
        else if (tipo === 1) c += '<path d="M62 60 a 38 38 0 1 0 22 66 a 30 30 0 1 1 -22 -66 Z" fill="#fff3bf" stroke="#fab005" stroke-width="4"/>';
        else if (tipo === 2) c += '<g fill="#ffffff" stroke="#74c0fc" stroke-width="4"><ellipse cx="50" cy="104" rx="42" ry="20"/><circle cx="34" cy="92" r="18"/><circle cx="60" cy="86" r="22"/></g>';
        else c += '<path d="M50 132 C 14 108 10 84 26 72 C 40 62 50 72 50 82 C 50 72 60 62 74 72 C 90 84 86 108 50 132 Z" fill="#ff8fab" stroke="#d6336c" stroke-width="4"/>';
        return svg(100, 140, c);
    }

    /** El perrito del cuarto (220 × 180), echado en su cojín. cara: dormido, despierto, feliz, uy. */
    function perro(cara) {
        var defs = rad("pe", "#fff4e6", "#e0b07a", 0.4, 0.3) + rad("oj", "#a0522d", "#6b3a14", 0.4, 0.3);
        var c = '<path d="M186 140 Q 214 118 206 96" fill="none" stroke="#c48a52" stroke-width="12" stroke-linecap="round"/>';
        c += '<ellipse cx="120" cy="140" rx="84" ry="34" fill="url(#pe)" stroke="#a0522d" stroke-width="4"/>';
        c += '<circle cx="146" cy="136" r="16" fill="#c48a52" opacity="0.6"/>';
        c += '<ellipse cx="64" cy="164" rx="22" ry="10" fill="url(#pe)" stroke="#a0522d" stroke-width="3"/><ellipse cx="104" cy="168" rx="22" ry="10" fill="url(#pe)" stroke="#a0522d" stroke-width="3"/>';
        var hx = 70, hy = 96;
        c += '<ellipse cx="' + (hx - 34) + '" cy="' + (hy + 8) + '" rx="16" ry="32" fill="url(#oj)" stroke="#5a3014" stroke-width="3" transform="rotate(20 ' + (hx - 34) + ' ' + (hy + 8) + ')"/>';
        c += '<ellipse cx="' + (hx + 34) + '" cy="' + (hy + 8) + '" rx="16" ry="32" fill="url(#oj)" stroke="#5a3014" stroke-width="3" transform="rotate(-20 ' + (hx + 34) + ' ' + (hy + 8) + ')"/>';
        c += '<circle cx="' + hx + '" cy="' + hy + '" r="40" fill="url(#pe)" stroke="#a0522d" stroke-width="4"/>';
        c += '<ellipse cx="' + hx + '" cy="' + (hy + 18) + '" rx="22" ry="15" fill="#fff8f0"/>';
        c += '<ellipse cx="' + hx + '" cy="' + (hy + 10) + '" rx="9" ry="7" fill="#3b2414"/>';
        if (cara === "dormido") {
            c += '<path d="M' + (hx - 22) + ' ' + (hy - 6) + ' q 7 6 14 0 M' + (hx + 8) + ' ' + (hy - 6) + ' q 7 6 14 0" fill="none" stroke="#3b2414" stroke-width="4" stroke-linecap="round"/>';
            c += '<text x="130" y="44" font-family="Arial Rounded MT Bold, Arial" font-weight="bold" font-size="28" fill="#ffffff" stroke="#5f3dc4" stroke-width="3">z</text><text x="150" y="24" font-family="Arial Rounded MT Bold, Arial" font-weight="bold" font-size="20" fill="#ffffff" stroke="#5f3dc4" stroke-width="3">z</text>';
        } else if (cara === "feliz") {
            c += '<path d="M' + (hx - 22) + ' ' + (hy - 4) + ' q 7 -9 14 0 M' + (hx + 8) + ' ' + (hy - 4) + ' q 7 -9 14 0" fill="none" stroke="#3b2414" stroke-width="4" stroke-linecap="round"/>';
            c += '<path d="M' + (hx - 8) + ' ' + (hy + 22) + ' q 8 16 16 0" fill="#ff6b9d" stroke="#3b2414" stroke-width="3"/>';
            c += '<circle cx="' + (hx - 28) + '" cy="' + (hy + 12) + '" r="7" fill="#ffa8c5" opacity="0.8"/><circle cx="' + (hx + 28) + '" cy="' + (hy + 12) + '" r="7" fill="#ffa8c5" opacity="0.8"/>';
        } else if (cara === "uy") {
            c += '<ellipse cx="' + (hx - 15) + '" cy="' + (hy - 6) + '" rx="18" ry="12" fill="url(#oj)" stroke="#5a3014" stroke-width="3"/><ellipse cx="' + (hx + 15) + '" cy="' + (hy - 6) + '" rx="18" ry="12" fill="url(#oj)" stroke="#5a3014" stroke-width="3"/>';
            c += '<ellipse cx="' + hx + '" cy="' + (hy + 26) + '" rx="5" ry="6" fill="#3b2414"/>';
        } else {
            c += '<circle cx="' + (hx - 14) + '" cy="' + (hy - 6) + '" r="7" fill="#3b2414"/><circle cx="' + (hx + 14) + '" cy="' + (hy - 6) + '" r="7" fill="#3b2414"/>';
            c += '<circle cx="' + (hx - 12) + '" cy="' + (hy - 8) + '" r="2.4" fill="#fff"/><circle cx="' + (hx + 16) + '" cy="' + (hy - 8) + '" r="2.4" fill="#fff"/>';
            c += '<path d="M' + (hx - 6) + ' ' + (hy + 22) + ' q 6 6 12 0" fill="none" stroke="#3b2414" stroke-width="3" stroke-linecap="round"/>';
        }
        return svg(220, 180, c, defs);
    }

    /** Juguetes del estante que saltan: robot, pelota y cohete. */
    function juguete(i) {
        var c;
        if (i === 0) {
            c = '<line x1="50" y1="6" x2="50" y2="20" stroke="#495057" stroke-width="3"/><circle cx="50" cy="6" r="5" fill="#ff6b6b"/>';
            c += '<rect x="26" y="20" width="48" height="36" rx="8" fill="#74c0fc" stroke="#1864ab" stroke-width="3"/><circle cx="40" cy="36" r="6" fill="#fff"/><circle cx="60" cy="36" r="6" fill="#fff"/><circle cx="40" cy="36" r="3" fill="#212529"/><circle cx="60" cy="36" r="3" fill="#212529"/>';
            c += '<rect x="20" y="58" width="60" height="44" rx="8" fill="#4dabf7" stroke="#1864ab" stroke-width="3"/><rect x="38" y="68" width="24" height="16" rx="3" fill="#ffd43b"/>';
            c += '<rect x="28" y="102" width="14" height="16" rx="3" fill="#1864ab"/><rect x="58" y="102" width="14" height="16" rx="3" fill="#1864ab"/>';
        } else if (i === 1) {
            c = '<circle cx="50" cy="72" r="44" fill="#ff8787" stroke="#c92a2a" stroke-width="4"/><path d="M8 72 Q 50 44 92 72" fill="none" stroke="#ffffff" stroke-width="10"/><path d="M8 72 Q 50 100 92 72" fill="none" stroke="#ffd43b" stroke-width="10"/><ellipse cx="34" cy="50" rx="10" ry="6" fill="#ffffff" opacity="0.7"/>';
        } else {
            c = '<path d="M50 4 Q 78 34 74 92 L26 92 Q 22 34 50 4 Z" fill="#f8f9fa" stroke="#495057" stroke-width="3"/><circle cx="50" cy="48" r="12" fill="#74c0fc" stroke="#1864ab" stroke-width="3"/>';
            c += '<path d="M26 70 L10 104 L28 96 Z" fill="#ff6b6b" stroke="#c92a2a" stroke-width="3"/><path d="M74 70 L90 104 L72 96 Z" fill="#ff6b6b" stroke="#c92a2a" stroke-width="3"/>';
            c += '<path d="M36 92 L50 116 L64 92 Z" fill="#ffd43b" stroke="#f08c00" stroke-width="3"/>';
        }
        return svg(100, 120, c);
    }

    /** Mesita de juegos (1300 × 330) con patas redondas; la superficie ocupa y 0…60. */
    function mesita() {
        var defs = lin("mt", "#ffffff", "#e5dbff") + lin("mf", "#b197fc", "#7950f2");
        var c = '<ellipse cx="650" cy="318" rx="600" ry="14" fill="#2b1a40" opacity="0.18"/>';
        [110, 1150].forEach(function (x) { c += '<rect x="' + x + '" y="60" width="44" height="250" rx="20" fill="url(#mf)" stroke="#5f3dc4" stroke-width="4"/><circle cx="' + (x + 22) + '" cy="312" r="22" fill="#ffd43b" stroke="#e67700" stroke-width="4"/>'; });
        c += '<rect x="40" y="52" width="1220" height="70" rx="20" fill="url(#mf)" stroke="#5f3dc4" stroke-width="5"/>';
        [["#ff8787", 190], ["#ffd43b", 400], ["#69db7c", 610], ["#74c0fc", 820], ["#f783ac", 1030]].forEach(function (p) { c += '<circle cx="' + p[1] + '" cy="88" r="18" fill="' + p[0] + '" stroke="#ffffff" stroke-width="4"/>'; });
        c += '<rect x="8" y="0" width="1284" height="64" rx="24" fill="url(#mt)" stroke="#7950f2" stroke-width="5"/>';
        c += '<rect x="30" y="8" width="1240" height="8" rx="4" fill="#ffffff" opacity="0.9"/>';
        return svg(1300, 330, c, defs);
    }

    /** Colchoneta acolchada (980 × 300): la almohadilla táctil del cuarto. */
    function colchoneta() {
        var defs = lin("cl", "#e7f5ff", "#a5d8ff") + lin("clm", "#ffd8e8", "#f783ac");
        var c = '<rect x="10" y="10" width="960" height="280" rx="50" fill="url(#clm)" stroke="#d6336c" stroke-width="6"/>';
        c += '<rect x="34" y="34" width="912" height="232" rx="36" fill="url(#cl)" stroke="#4dabf7" stroke-width="4"/>';
        for (var x = 112; x < 920; x += 112) c += '<line x1="' + x + '" y1="40" x2="' + x + '" y2="260" stroke="#74c0fc" stroke-width="3" stroke-dasharray="8 8"/>';
        c += '<line x1="40" y1="150" x2="940" y2="150" stroke="#74c0fc" stroke-width="3" stroke-dasharray="8 8"/>';
        for (var px = 112; px < 920; px += 112) c += '<circle cx="' + px + '" cy="150" r="6" fill="#ffffff" stroke="#4dabf7" stroke-width="2"/>';
        [210, 490, 770].forEach(function (x) { c += '<ellipse cx="' + x + '" cy="232" rx="110" ry="20" fill="#4dabf7" opacity="0.3"/>'; });
        return svg(980, 300, c, defs);
    }

    /** Caja de regalo (240 × 240): tapa la muestra en el nivel misterioso. */
    function regalo(c0, c1, cinta) {
        var defs = lin("rg", c0, c1);
        var c = '<ellipse cx="120" cy="220" rx="92" ry="12" fill="#2b1a40" opacity="0.28"/>';
        c += '<rect x="36" y="96" width="168" height="118" rx="10" fill="url(#rg)" stroke="#5f3dc4" stroke-width="5"/>';
        c += '<rect x="26" y="74" width="188" height="34" rx="10" fill="' + c1 + '" stroke="#5f3dc4" stroke-width="5"/>';
        c += '<rect x="108" y="74" width="24" height="140" fill="' + cinta + '" stroke="#5f3dc4" stroke-width="3"/>';
        c += '<path d="M120 74 Q 80 30 70 56 Q 66 76 120 74 Z" fill="' + cinta + '" stroke="#5f3dc4" stroke-width="4"/><path d="M120 74 Q 160 30 170 56 Q 174 76 120 74 Z" fill="' + cinta + '" stroke="#5f3dc4" stroke-width="4"/>';
        c += '<text x="74" y="180" text-anchor="middle" font-family="Arial Rounded MT Bold, Arial" font-weight="bold" font-size="50" fill="#ffffff" stroke="#5f3dc4" stroke-width="3">?</text>';
        c += '<g fill="#ffffff" opacity="0.8"><path d="M170 150 l3 8 l8 3 l-8 3 l-3 8 l-3 -8 l-8 -3 l8 -3 z"/></g>';
        return svg(240, 240, c, defs);
    }

    /** Cesta de mimbre con mantita (380 × 260) y su pared delantera. */
    function cestaMimbre() {
        var defs = lin("cm", "#e8b04a", "#a26b12");
        var c = '<ellipse cx="190" cy="250" rx="170" ry="12" fill="#2b1a0e" opacity="0.25"/>';
        c += '<path d="M50 120 Q 190 -10 330 120" fill="none" stroke="#a26b12" stroke-width="16" stroke-linecap="round"/>';
        c += '<path d="M40 110 L340 110 L320 244 L60 244 Z" fill="url(#cm)" stroke="#6b4123" stroke-width="6" stroke-linejoin="round"/>';
        c += '<path d="M48 110 L332 110 L318 134 L62 134 Z" fill="#5a3014"/>';
        c += '<path d="M60 110 Q 120 86 190 104 Q 260 84 320 110 L300 130 L80 130 Z" fill="#ffc9de" stroke="#e64980" stroke-width="3"/>';
        return svg(380, 260, c, defs);
    }
    function cestaMimbreFrente() {
        var defs = lin("cmf", "#f1c058", "#a26b12");
        var c = '<path d="M42 130 L338 130 L320 244 L60 244 Z" fill="url(#cmf)" stroke="#6b4123" stroke-width="6" stroke-linejoin="round"/>';
        c += '<g stroke="#8a5a1c" stroke-width="5" opacity="0.7">';
        for (var y = 154; y < 240; y += 22) c += '<line x1="' + (46 + (y - 130) * 0.16) + '" y1="' + y + '" x2="' + (334 - (y - 130) * 0.16) + '" y2="' + y + '"/>';
        for (var x = 70; x < 330; x += 34) c += '<line x1="' + x + '" y1="134" x2="' + (x + (190 - x) * 0.08) + '" y2="242"/>';
        c += '</g><rect x="34" y="122" width="312" height="22" rx="11" fill="#d9a35e" stroke="#6b4123" stroke-width="5"/>';
        c += '<g transform="translate(300 146)"><path d="M0 0 q -22 -20 -32 -2 q 10 12 32 2 q 22 -20 32 -2 q -10 12 -32 2" fill="#f783ac" stroke="#c2255c" stroke-width="3"/></g>';
        return svg(380, 260, c, defs);
    }

    // ================================================================== reacciones

    var Phaser = global.Phaser;
    var W = 1600, H = 900;
    function U() { return global.EscenarioTexturaUtil; }
    function img() { return U().img.apply(null, arguments); }
    function ponerEscala(i, k) { return U().ponerEscala(i, k); }
    function lerp(a, b, u) { return a + (b - a) * u; }
    function azarEn(a, b) { return a + Math.random() * (b - a); }
    function sonar(n) { return U().sonar(n); }
    function visibleMundo() { return U().visibleMundo(); }

    var metodos = {
        crearFondo: function () {
            var self = this;
            this.cielo = img(this, W / 2, H / 2, "fondoHabitacion").setDepth(0);
            this.noche = this.add.graphics().setDepth(0.3);
            this.cortinas = [["cortinaI", 120, 1], ["cortinaD", 480, -1]].map(function (p) {
                var c = img(self, p[1], 78, p[0], 1).setOrigin(p[2] > 0 ? 0.15 : 0.85, 0).setDepth(0.6);
                c.lado = p[2]; c.vel = 0; c.ang = 0; c.fase = Math.random() * 6;
                return c;
            });
            this.movil = img(this, 920, 26, "movilBarra", 1).setOrigin(0.5, 0).setDepth(1.4);
            this.cuerdas = this.add.graphics().setDepth(1.39);
            this.colgantes = [0, 1, 2, 3].map(function (i) {
                var g = img(self, 800 + i * 80, 86, "colg" + i, 0.8).setOrigin(0.5, 0).setDepth(1.4);
                g.ang = 0; g.vel = 0; g.fase = i * 1.3; g.base0 = g.base;
                g.brillo = img(self, g.x, g.y + 80, "halo", 0.55).setDepth(1.38).setTint(0xfff3bf).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
                return g;
            });
            this.juguetes = [0, 1, 2].map(function (i) {
                var j = img(self, 1200 + i * 90, 226, "jug" + i, 0.75).setOrigin(0.5, 1).setDepth(1.2);
                j.salto = 0; j.fase = Math.random() * 6;
                return j;
            });
            this.perro = img(this, 210, 480, "perro_dormido", 0.8).setOrigin(0.5, 1).setDepth(1.2);
            this.perro.hasta = 0; this.perro.salto = 0; this.perro.cola = 0;
            this.lucecita = img(this, 1255, 380, "halo", 2.2).setDepth(1.1).setTint(0xffe066).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
            this.nocheOn = false;
        },

        luzFondo: function (i) {
            var n = Math.max(0, Math.min(3, i | 0));
            this.cielo.setTint([0xffffff, 0xffffff, 0xfff0dc, 0xb8a8e6][n]);
            this.noche.clear();
            if (n === 3) {
                this.noche.fillStyle(0x1c1450, 0.55);
                this.noche.fillRect(138, 110, 324, 260);
                this.noche.fillStyle(0xffffff, 1);
                for (var k = 0; k < 14; k++) this.noche.fillCircle(150 + ((k * 97) % 300), 120 + ((k * 53) % 120), 2);
                this.noche.fillStyle(0xfff3bf, 1);
                this.noche.fillCircle(400, 150, 22);
            } else if (n === 2) {
                this.noche.fillStyle(0xff922b, 0.18);
                this.noche.fillRect(138, 110, 324, 260);
            }
            this.nocheOn = n === 3;
        },

        caraPerro: function (cara, ms) {
            this.perro.setTexture("perro_" + cara);
            this.perro.hasta = this.t + (ms || 1800);
        },

        ambienteFondo: function (tipo) {
            var self = this;
            var empujar = function (fuerza) { self.colgantes.forEach(function (g, i) { g.vel += (i % 2 ? 1 : -1) * fuerza * (0.6 + Math.random() * 0.6); }); };
            if (tipo === "suave" || tipo === "blando") {
                this.caraPerro("feliz", 2200);
                this.perro.cola = 1;
                empujar(0.6);
                this.cortinas.forEach(function (c) { c.vel += 0.25; });
                this.partFondo.emitir(this.perro.x - 40, this.perro.y - 110, { tipo: "corazon", n: 3, tintes: [0xff8fab, 0xffc9de], vel: [30, 80], ang: [-Math.PI * 0.8, -Math.PI * 0.2], grav: -20, vida: [1300, 1800], escala: [0.28, 0.45], flota: 20, prof: 1.5 });
            } else if (tipo === "aspero") {
                this.caraPerro("despierto", 1500);
                empujar(1.4);
                this.partFondo.emitir(this.perro.x - 40, this.perro.y - 120, { tipo: "chispa", n: 3, tintes: [0x5f3dc4], vel: [30, 60], ang: [-Math.PI * 0.7, -Math.PI * 0.3], vida: [600, 900], escala: [0.2, 0.3], prof: 1.5 });
            } else if (tipo === "duro") {
                this.juguetes.forEach(function (j, i) { setTimeout(function () { j.salto = 1; }, i * 90); });
                this.cameras.main.shake(140, 0.0025);
                empujar(1);
            } else if (tipo === "liso") {
                this.partFondo.emitir(300, 220, { tipo: "chispa", n: 5, tintes: [0xffffff, 0xfff3bf], vel: [60, 180], vida: [600, 1000], escala: [0.25, 0.45], add: true, giro: 4, prof: 1.5 });
                this.colgantes.forEach(function (g) { g.luz = Math.max(g.luz || 0, 0.6); });
            } else if (tipo === "acierto" || tipo === "fiesta") {
                this.caraPerro("feliz", tipo === "fiesta" ? 6000 : 2600);
                this.perro.salto = 1;
                this.perro.cola = 1;
                empujar(2.4);
                this.colgantes.forEach(function (g) { g.luz = 1; });
                this.juguetes.forEach(function (j, i) { setTimeout(function () { j.salto = 1; }, i * 120); });
                this.cortinas.forEach(function (c) { c.vel += 0.6; });
                var vis = visibleMundo();
                for (var v = 0; v < 2; v++) this.part.emitir(azarEn(vis.x0 + 100, vis.x1 - 100), vis.y0 - 20, { tipo: Math.random() < 0.5 ? "chispa" : "corazon", n: 5, tintes: [0xffd43b, 0xff8fab, 0x74c0fc, 0xb197fc], vel: [40, 140], ang: [Math.PI * 0.3, Math.PI * 0.7], grav: 160, vida: [1800, 2600], escala: [0.35, 0.6], giro: 4, prof: 58 });
                sonar("pio");
            } else if (tipo === "error") {
                this.caraPerro("uy", 1800);
                this.cortinas.forEach(function (c) { c.vel -= 0.4; });
            }
        },

        actualizarFondo: function (dt, t) {
            var s = dt / 1000;
            var self = this;
            var pendulo = function (o, k, amort) { o.vel += (-k * o.ang - amort * o.vel) * s; o.ang += o.vel * s; };
            // cortinas que ondean con la brisa
            this.cortinas.forEach(function (c) {
                pendulo(c, 6, 1.2);
                c.setRotation((c.ang + Math.sin(t / 1300 + c.fase) * 0.02) * c.lado);
                c.setScale(c.base * (1 + Math.sin(t / 900 + c.fase) * 0.02), c.base);
            });
            // móvil: la barra se mece y los colgantes giran como péndulos; brillan al acertar
            this.movil.setRotation(Math.sin(t / 2200) * 0.04);
            var g = this.cuerdas;
            g.clear();
            this.colgantes.forEach(function (o, i) {
                pendulo(o, 10, 1.1);
                var bx = 920 + (i - 1.5) * 92 * Math.cos(self.movil.rotation), by = 86 + (i - 1.5) * 92 * Math.sin(self.movil.rotation);
                o.setPosition(bx, by);
                o.setRotation(o.ang + Math.sin(t / 1100 + o.fase) * 0.06);
                var giro = Math.sin(t / 700 + o.fase + o.ang * 3);
                o.setScale(o.base * 0.8 * Math.max(0.25, Math.abs(giro)), o.base * 0.8);
                o.luz = Math.max(0, (o.luz || 0) - s * 0.6);
                var brilla = Math.max(o.luz, self.nocheOn ? 0.5 + Math.sin(t / 400 + i) * 0.2 : 0);
                o.brillo.setPosition(bx - Math.sin(o.rotation) * 80, by + Math.cos(o.rotation) * 80);
                o.brillo.setAlpha(brilla * 0.8);
            });
            // juguetes del estante que saltan
            this.juguetes.forEach(function (j) {
                j.salto = Math.max(0, j.salto - s * 1.8);
                j.y = 226 - Math.abs(Math.sin(j.salto * Math.PI * 2)) * 30 * j.salto;
                j.setRotation(Math.sin(j.salto * Math.PI * 4) * 0.2 * j.salto);
            });
            // perrito: duerme, respira y mueve la cola cuando está contento
            var p = this.perro;
            if (p.hasta && t > p.hasta) { p.setTexture("perro_dormido"); p.hasta = 0; }
            p.salto = Math.max(0, p.salto - s * 1.6);
            p.cola = Math.max(0, p.cola - s * 0.8);
            p.y = 480 - Math.abs(Math.sin(p.salto * Math.PI * 2)) * 36 * p.salto;
            p.setRotation(Math.sin(t / 120) * 0.05 * p.cola);
            p.setScale(p.base * 0.8 * (1 + Math.sin(t / 1000) * 0.015), p.base * 0.8 * (1 - Math.sin(t / 1000) * 0.015));
            this.lucecita.setAlpha(this.nocheOn ? 0.35 + Math.sin(t / 600) * 0.08 : 0);
        }
    };

    global.EscenarioFondo = {
        nombre: "habitacion",
        mesa: "mesita",
        mesaY: 640,
        mesaK: 1.02,
        bandeja: "colchoneta",
        luzMarco: 0xffc9f0,
        tapa: "regalo",
        contenedor: "cestaMimbre",
        fiesta: ["chispa", "corazon"],
        metodos: metodos,
        lista: function () {
            return [
                ["fondoHabitacion", fondoHabitacion(), 1],
                ["cortinaI", cortina("i"), 1.2],
                ["cortinaD", cortina("d"), 1.2],
                ["movilBarra", movilBarra(), 1.3],
                ["colg0", colgante(0), 1.3],
                ["colg1", colgante(1), 1.3],
                ["colg2", colgante(2), 1.3],
                ["colg3", colgante(3), 1.3],
                ["perro_dormido", perro("dormido"), 1.3],
                ["perro_despierto", perro("despierto"), 1.3],
                ["perro_feliz", perro("feliz"), 1.3],
                ["perro_uy", perro("uy"), 1.3],
                ["jug0", juguete(0), 1.3],
                ["jug1", juguete(1), 1.3],
                ["jug2", juguete(2), 1.3],
                ["mesita", mesita(), 1],
                ["colchoneta", colchoneta(), 1],
                ["regalo0", regalo("#b197fc", "#7048e8", "#ffd43b"), 1.6],
                ["regalo1", regalo("#8ce99a", "#2f9e44", "#ff6b6b"), 1.6],
                ["regalo2", regalo("#ffa8a8", "#f03e3e", "#74c0fc"), 1.6],
                ["cestaMimbre", cestaMimbre(), 1.3],
                ["cestaMimbreFrente", cestaMimbreFrente(), 1.3]
            ];
        }
    };
})(typeof window !== "undefined" ? window : global);
