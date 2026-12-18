/**
 * PedniaSelvaArte — dibujos de «La banda de la selva» (El instrumento de percusión, 5-6 años).
 * Escenario, tambor (completo / abierto / piel / aros), baquetas e instrumentos son los SVG del diseñador (img/diseno/).
 * Lo dibujado en código: tornillos, llave, mano, animales, escáner, pizarra, cartas sin arte (pelota, perfume, helado, pandereta, platillos)
 * y todo el arte procedural anterior, que sirve de respaldo si algún SVG no carga.
 */
(function (global) {
    'use strict';

    var PALETAS = [
        { id: 'selva', cielo: ['#c5f3bd', '#8fd88f'], hoja: ['#2f9e5b', '#46b86f'], madera: ['#c98a4a', '#a86d34'], foco: 'rgba(255,248,200,0.30)' },
        { id: 'atardecer', cielo: ['#ffe0b5', '#ffb98a'], hoja: ['#2f8f5a', '#4aa86a'], madera: ['#b9804a', '#9a6433'], foco: 'rgba(255,230,180,0.30)' },
        { id: 'noche', cielo: ['#b4c3ff', '#7c8be0'], hoja: ['#236b56', '#35906f'], madera: ['#a97a4d', '#8a5f35'], foco: 'rgba(255,255,230,0.32)' }
    ];

    var ANIMALES = ['elefante', 'leon', 'pajaro', 'rana'];
    var GOLPE = ['tambor', 'pandereta', 'platillos', 'xilofono', 'triangulo'];
    var SOPLO = ['trompeta', 'flauta', 'silbato'];
    var CARTAS = ['tambor', 'pelota', 'perfume', 'helado', 'trompeta'];

    // ── Piezas del diseño (SVG en img/diseno) ──
    var DIS = 'img/diseno/', VER = '?v=20261216a';
    // [clave, archivo, ancho, alto de la textura]. 12 archivos (Phaser se cuelga con >32).
    var ARCHIVOS = [
        ['sel_fondo', 'fondo.svg', 1920, 1080],
        ['sel_tambor', 'tambor_completo.svg', 640, 640], ['sel_abierto', 'tambor_abierto.svg', 640, 640],
        ['sel_piel', 'piel.svg', 512, 512], ['sel_aros', 'aros.svg', 512, 512],
        ['sel_palillo1', 'palillo1.svg', 384, 384], ['sel_palillo2', 'palillo2.svg', 384, 384],
        ['sel_xilofono', 'xilofono.svg', 384, 384], ['sel_triangulo', 'triangulo.svg', 384, 384],
        ['sel_flauta', 'flauta.svg', 384, 384], ['sel_trompeta', 'trompeta.svg', 384, 384], ['sel_silbato', 'silbato.svg', 384, 384],
        ['sel_pandereta', 'pandereta.svg', 384, 384], ['sel_platillos', 'platillos.svg', 384, 384]
    ];
    function cargar(scene) { AN_ARCHIVOS.forEach(function (a) { if (!scene.textures.exists(a[0])) scene.load.svg(a[0], DIS + a[1] + VER, { width: a[2], height: a[3] }); }); ARCHIVOS.forEach(function (a) { if (!scene.textures.exists(a[0])) scene.load.svg(a[0], DIS + a[1] + VER, { width: a[2], height: a[3] }); }); }
    /** true si el escenario y el tambor del diseño cargaron; si no, todo el juego usa el arte procedural. */
    function listo(scene) { return ['sel_fondo', 'sel_tambor', 'sel_abierto', 'sel_piel', 'sel_aros'].every(function (k) { return scene.textures.exists(k); }); }

    // Caja visible [x0, y0, x1, y1] de cada dibujo dentro de su lienzo de 500×500.
    var CAJA = {
        tambor: [34, 112, 465, 410], xilofono: [47, 73, 452, 426], triangulo: [95, 60, 403, 438],
        flauta: [221, 28, 274, 457], trompeta: [71, 49, 428, 446], silbato: [40, 70, 440, 408],
        piel: [59, 222, 474, 297], aros: [34, 175, 465, 276]
    };
    // Dónde queda cada pieza del tambor abierto respecto de tambor_completo (calculado comparando píxeles):
    // abierto (-1,+36), piel (-18,-93), aros (0,-63). El origen del tambor es el centro de su base: (250,410) del lienzo.
    var TAM = { ox: 250, oy: 410, abierto: [-1, 36], piel: [-18, -93], aros: [0, -63], boca: [0, -254.5], ancho: 431 };
    // Tornillos sobre la banda frontal del aro (coordenadas del tambor: lienzo − (250,410)).
    var TORNILLOS_DIS = [[-140, -228], [140, -215], [-65, -218], [65, -211]];
    var CABEZA = { sel_palillo1: [257, 100], sel_palillo2: [247.5, 91] };   // centro de la bola de cada baqueta
    var ICONO = {
        tambor: { k: 'sel_tambor', fit: 86 }, pandereta: { k: 'sel_pandereta', fit: 84 }, platillos: { k: 'sel_platillos', fit: 84 }, xilofono: { k: 'sel_xilofono', fit: 88 }, triangulo: { k: 'sel_triangulo', fit: 80 },
        flauta: { k: 'sel_flauta', fit: 108, rot: -45 }, trompeta: { k: 'sel_trompeta', fit: 90 }, silbato: { k: 'sel_silbato', fit: 78 }
    };

    function geometria(w, h) {
        var u = h / 768, k = Math.max(w / 1280, h / 720), ox = (w - 1280 * k) / 2, oy = (h - 720 * k) / 2;
        return { w: w, h: h, u: u, k: k, ox: ox, oy: oy, escenaY: h * 0.74, suelo: h * 0.92, mesaY: oy + 460 * k };
    }

    /** Imagen del escenario del diseño (1280×720, «cover»); no se refleja ni se tiñe. */
    function fondoDis(scene, w, h) {
        var G = geometria(w, h);
        return scene.add.image(G.ox + 640 * G.k, G.oy + 360 * G.k, 'sel_fondo').setDepth(0).setDisplaySize(1280 * G.k, 720 * G.k);
    }
    function ubicarFondoDis(im, w, h) {
        var G = geometria(w, h);
        im.setPosition(G.ox + 640 * G.k, G.oy + 360 * G.k).setDisplaySize(1280 * G.k, 720 * G.k);
    }

    /* ── Fondo procedural (respaldo si el SVG no carga) ───────── */

    function hoja(c, x, y, len, ang, col) {
        c.save(); c.translate(x, y); c.rotate(ang); c.fillStyle = col;
        c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(len * 0.5, -len * 0.32, len, 0); c.quadraticCurveTo(len * 0.5, len * 0.32, 0, 0); c.fill();
        c.strokeStyle = 'rgba(0,0,0,0.15)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(len * 0.92, 0); c.stroke();
        c.restore();
    }

    function fondo(scene, w, h, v) {
        var clave = 'pn_selva_fondo_' + v.pal.id + '_' + w + 'x' + h;
        if (scene.textures.exists(clave)) return clave;
        var t = scene.textures.createCanvas(clave, w, h), c = t.getContext(), G = geometria(w, h), u = G.u, pal = v.pal;
        var g = c.createLinearGradient(0, 0, 0, G.escenaY); g.addColorStop(0, pal.cielo[0]); g.addColorStop(1, pal.cielo[1]);
        c.fillStyle = g; c.fillRect(0, 0, w, h);
        // Follaje de fondo.
        var seed = 7;
        function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
        for (var i = 0; i < 22; i++) hoja(c, rnd() * w, G.escenaY * (0.25 + rnd() * 0.6), (90 + rnd() * 120) * u, -Math.PI / 2 + (rnd() - 0.5) * 1.6, pal.hoja[i % 2] + '88');
        // Rayos de foco.
        c.fillStyle = pal.foco;
        [0.22, 0.5, 0.78].forEach(function (f) { c.beginPath(); c.moveTo(w * f - 14 * u, 0); c.lineTo(w * f + 14 * u, 0); c.lineTo(w * f + 150 * u, G.escenaY); c.lineTo(w * f - 150 * u, G.escenaY); c.fill(); });
        // Hojas grandes en las esquinas y lianas.
        [[0, 0, 1], [w, 0, -1]].forEach(function (q) { for (var k = 0; k < 5; k++) hoja(c, q[0], q[1] - 10 * u, (260 + k * 40) * u, q[2] > 0 ? 0.25 + k * 0.28 : Math.PI - 0.25 - k * 0.28, pal.hoja[k % 2]); });
        c.strokeStyle = '#2b7a46'; c.lineWidth = 5 * u;
        [0.18, 0.34, 0.66, 0.82].forEach(function (f, i) { c.beginPath(); c.moveTo(w * f, 0); c.bezierCurveTo(w * f + 30 * u, 60 * u, w * f - 30 * u, 110 * u, w * f + 8 * u, (150 + i * 14) * u); c.stroke(); c.fillStyle = '#ff8fab'; c.beginPath(); c.arc(w * f + 8 * u, (150 + i * 14) * u, 9 * u, 0, 7); c.fill(); });
        // Escenario de madera.
        var m = c.createLinearGradient(0, G.escenaY, 0, G.suelo); m.addColorStop(0, pal.madera[0]); m.addColorStop(1, pal.madera[1]);
        c.fillStyle = m; c.fillRect(0, G.escenaY, w, G.suelo - G.escenaY);
        c.strokeStyle = 'rgba(0,0,0,0.18)'; c.lineWidth = 3 * u;
        for (var p = 0; p < w; p += 110 * u) { c.beginPath(); c.moveTo(p, G.escenaY); c.lineTo(p - 30 * u, G.suelo); c.stroke(); }
        c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(0, G.escenaY, w, 8 * u);
        c.fillStyle = '#6b4a2b'; c.fillRect(0, G.suelo, w, h - G.suelo);
        c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(0, G.suelo, w, 8 * u);
        t.refresh();
        return clave;
    }

    function glow(scene, clave, color) {
        if (scene.textures.exists(clave)) return clave;
        var t = scene.textures.createCanvas(clave, 128, 128), c = t.getContext();
        var g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
        g.addColorStop(0, color.replace('A', '0.95')); g.addColorStop(0.45, color.replace('A', '0.35')); g.addColorStop(1, color.replace('A', '0'));
        c.fillStyle = g; c.fillRect(0, 0, 128, 128); t.refresh();
        return clave;
    }

    function pieza(scene, fn, depth) {
        var cont = scene.add.container(0, 0).setDepth(depth || 10), g = scene.add.graphics();
        cont.add(g); fn(g, cont); cont.g = g;
        return cont;
    }

    /* ── Tambor ───────────────────────────────────────────────── */

    /** Posiciones (unidades del dibujo) de los 4 tornillos del aro. */
    var TORNILLOS = [[-92, -42], [92, -42], [-52, -6], [52, -6]];

    /** Tambor: o = { piel:bool, aro:bool, tension:0..1 }. La boca (elipse) está en (0,-30), 200×60. */
    function tambor(g, o) {
        o = o || { piel: true, aro: true, tension: 1 };
        g.fillStyle(0x000000, 0.16); g.fillEllipse(0, 114, 230, 16);
        g.fillStyle(0x6b4a2b, 1); g.fillRoundedRect(-88, 64, 14, 50, 5); g.fillRoundedRect(74, 64, 14, 50, 5); g.fillRoundedRect(-7, 70, 14, 44, 5);
        g.fillStyle(0xc4572b, 1); g.fillRoundedRect(-100, -30, 200, 100, 20);
        g.fillStyle(0xffd43b, 1); g.fillRect(-100, 14, 200, 14);
        g.fillStyle(0xc4572b, 1); for (var i = 0; i < 10; i++) g.fillTriangle(-100 + i * 20, 14, -90 + i * 20, 28, -80 + i * 20, 14);
        g.fillStyle(0xffffff, 0.16); g.fillRoundedRect(-92, -24, 26, 88, 10);
        g.fillStyle(0x3a2412, 1); g.fillEllipse(0, -30, 200, 60);
        if (o.piel) {
            var t = o.tension == null ? 1 : o.tension;
            g.fillStyle(t < 1 ? 0xe0cf9f : 0xf6e8c4, 1); g.fillEllipse(0, -32 + (1 - t) * 4, 190, 54 - (1 - t) * 8);
            if (t < 1) {
                g.lineStyle(2.5, 0xa88b52, 0.85 * (1 - t));
                for (var k = 0; k < 9; k++) { var a = k * Math.PI * 2 / 9 + 0.3; g.lineBetween(Math.cos(a) * 88, -32 + Math.sin(a) * 24, Math.cos(a + 0.5) * 26, -32 + Math.sin(a + 0.5) * 8); }
            } else { g.fillStyle(0xffffff, 0.45); g.fillEllipse(-34, -42, 60, 12); }
        }
        if (o.aro) {
            g.lineStyle(8, 0xadb5bd, 1); g.strokeEllipse(0, -30, 200, 60); g.lineStyle(3, 0xe9ecef, 0.9); g.strokeEllipse(0, -32, 196, 56);
            TORNILLOS.forEach(function (p) { g.fillStyle(0x868e96, 1); g.fillCircle(p[0], p[1], 8); g.fillStyle(0xf1f3f5, 1); g.fillCircle(p[0], p[1], 5); g.lineStyle(2, 0x495057, 1); g.lineBetween(p[0] - 4, p[1], p[0] + 4, p[1]); });
        }
    }

    function piel(g) {
        g.fillStyle(0x000000, 0.14); g.fillEllipse(0, 20, 150, 18);
        g.fillStyle(0xd9b878, 1); g.fillEllipse(0, 0, 150, 56);
        g.fillStyle(0xf6e8c4, 1); g.fillEllipse(0, -2, 138, 46);
        g.lineStyle(2, 0xa88b52, 0.8); g.strokeEllipse(0, -2, 120, 36);
    }
    function aro(g) {
        g.fillStyle(0x000000, 0.14); g.fillEllipse(0, 24, 160, 14);
        g.lineStyle(9, 0xadb5bd, 1); g.strokeEllipse(0, 0, 150, 52); g.lineStyle(3, 0xe9ecef, 0.9); g.strokeEllipse(0, -2, 146, 48);
    }
    function baqueta(g) {
        g.fillStyle(0x000000, 0.14); g.fillEllipse(0, 52, 30, 8);
        g.fillStyle(0xd9a05a, 1); g.fillRoundedRect(-4, -34, 8, 86, 4);
        g.fillStyle(0xf3d9a8, 1); g.fillCircle(0, -40, 11); g.fillStyle(0xffffff, 0.6); g.fillCircle(-3, -44, 3);
    }
    function mano(g) {
        g.fillStyle(0xffcf9e, 1); g.fillEllipse(0, 14, 44, 42);
        [[-17, -12, -0.2], [-6, -20, 0], [6, -20, 0], [17, -12, 0.2]].forEach(function (f) { g.fillRoundedRect(f[0] - 5, f[1] - 14, 10, 34, 5); });
        g.fillEllipse(-26, 10, 14, 26);
        g.fillStyle(0xffffff, 0.35); g.fillEllipse(-4, 8, 14, 20);
    }
    function llave(g) {
        g.fillStyle(0x868e96, 1); g.fillCircle(0, 0, 18); g.fillStyle(0xced4da, 1); g.fillCircle(0, 0, 11);
        g.fillStyle(0xe03131, 1); g.fillRoundedRect(-6, -52, 12, 52, 5); g.fillCircle(0, -56, 15); g.fillStyle(0xffa8a8, 1); g.fillCircle(-4, -60, 5);
    }
    function marca(g) {
        g.lineStyle(4, 0xffd43b, 0.9); g.strokeCircle(0, 0, 30); g.lineStyle(2, 0xffffff, 0.8); g.strokeCircle(0, 0, 38);
        g.fillStyle(0xffd43b, 0.25); g.fillCircle(0, 0, 30);
    }
    function escaner(g) {
        g.fillStyle(0x000000, 0.14); g.fillEllipse(0, 6, 220, 36);
        g.fillStyle(0x5d4a36, 1); g.fillEllipse(0, 0, 210, 46);
        g.fillStyle(0xffe9a8, 0.9); g.fillEllipse(0, -3, 182, 34);
        g.lineStyle(3, 0xffffff, 0.8); g.strokeEllipse(0, -3, 182, 34); g.strokeEllipse(0, -3, 120, 22);
    }

    /* ── Tambor del diseño ────────────────────────────────────── */

    /** Monta las imágenes del tambor en `cont` (origen = centro de la base; 1 unidad = 1 px del lienzo de 500). */
    function tamborDis(scene, cont) {
        function img(clave, d) { return scene.add.image(d[0], d[1] - 160, clave).setDisplaySize(500, 500); }
        var cuerpo = scene.add.container(0, 0), im = {
            abierto: img('sel_abierto', TAM.abierto), piel: img('sel_piel', TAM.piel), aros: img('sel_aros', TAM.aros), completo: img('sel_tambor', [0, 0])
        };
        var gt = scene.add.graphics();
        cuerpo.add([im.abierto, im.piel, im.aros, im.completo, gt]);
        cont.add(cuerpo); cont.cuerpo = cuerpo; cont.im = im; cont.gTop = gt;
    }

    /** Muestra el tambor según T = { piel, aro, tension, tornillos }. Con piel+aro se ve tambor_completo tal cual. */
    function tamborDibujar(cont, T) {
        var im = cont.im, gt = cont.gTop, t = T.tension == null ? 1 : T.tension, comp = !!(T.piel && T.aro);
        im.completo.setVisible(comp); im.abierto.setVisible(!comp); im.piel.setVisible(!comp && !!T.piel); im.aros.setVisible(!comp && !!T.aro);
        gt.clear();
        if (T.piel && t < 1) {
            var cy = TAM.boca[1];
            gt.fillStyle(0x8a5a2b, 0.3 * (1 - t)); gt.fillEllipse(0, cy, 370, 44);
            gt.lineStyle(3, 0x8a5a2b, 0.7 * (1 - t));
            for (var k = 0; k < 9; k++) { var a = k * Math.PI * 2 / 9 + 0.3; gt.lineBetween(Math.cos(a) * 170, cy + Math.sin(a) * 20, Math.cos(a + 0.5) * 50, cy + Math.sin(a + 0.5) * 6); }
        }
        if (T.aro && T.tornillos) {
            TORNILLOS_DIS.forEach(function (p) {
                gt.fillStyle(0x495057, 1); gt.fillCircle(p[0], p[1], 10); gt.fillStyle(0x868e96, 1); gt.fillCircle(p[0], p[1], 8);
                gt.fillStyle(0xf1f3f5, 1); gt.fillCircle(p[0], p[1], 5); gt.lineStyle(2, 0x495057, 1); gt.lineBetween(p[0] - 4, p[1], p[0] + 4, p[1]);
            });
        }
    }

    /** Piel o aros sueltos (centro de su dibujo en (0,0)); `c` es el contenedor de la pieza. */
    function piezaDis(c, clave, id) {
        var b = CAJA[id], im = c.scene.add.image(0, 0, clave).setOrigin((b[0] + b[2]) / 1000, (b[1] + b[3]) / 1000).setDisplaySize(500, 500);
        c.add(im); c.im = im;
        return { x: (b[0] + b[2]) / 2 + TAM[id][0] - TAM.ox, y: (b[1] + b[3]) / 2 + TAM[id][1] - TAM.oy };   // dónde queda sobre el tambor
    }

    /** Baqueta del diseño con el origen en la bola (el golpe cae donde está el contenedor). */
    function baquetaDis(c, clave) {
        var h = CABEZA[clave];
        c.add(c.scene.add.image(0, 0, clave).setOrigin(h[0] / 500, h[1] / 500).setDisplaySize(500, 500).setAngle(180));   // girada: la bola abajo, lista para golpear
    }

    /* ── Animales de la banda ─────────────────────────────────── */


    /* â”€â”€ Animalitos del proyecto (SVG ya diseÃ±ados, los mismos de los otros juegos de Multisensorial) â”€â”€â”€â”€â”€ */

    var AN_IDS = ['elefante', 'leon', 'pajaro', 'rana'];
    var AN_ARCHIVOS = AN_IDS.map(function (id) { return ['an_' + id, 'an_' + id + '.svg', 256, 256]; });
    function animalListo(scene, id) { return scene.textures.exists('an_' + id); }
    /** Imagen del animalito (o la carita dibujada si el SVG no cargÃ³). `clear()` no hace nada: asÃ­ los juegos lo tratan igual que un Graphics. */
    function animalImagen(scene, id) {
        if (!animalListo(scene, id)) { var g = scene.add.graphics(); animal(g, id, false); return g; }
        var im = scene.add.image(0, -2, 'an_' + id).setDisplaySize(190, 190);
        im.clear = function () { return im; };
        return im;
    }
    function animalBoca(im) {   // Â«Ã±amÂ»: la imagen se estira y se encoge un par de veces
        if (im._bocaT) im._bocaT.stop();
        var sx = im._sx || (im._sx = im.scaleX), sy = im._sy || (im._sy = im.scaleY);
        im.setScale(sx, sy);
        im._bocaT = im.scene.tweens.add({ targets: im, scaleX: sx * 1.1, scaleY: sy * 0.9, duration: 110, yoyo: true, repeat: 3, onComplete: function () { im.setScale(sx, sy); } });
    }

    function animal(g, id, boca) {
        if (g && g.setTexture) { animalBoca(g); return; }
        if (id === 'mono' || id === 'leon' || id === 'rana') {
            g.fillStyle(0x8a5a33, 1); g.fillCircle(-46, -4, 18); g.fillCircle(46, -4, 18); g.fillStyle(0xe8c49a, 1); g.fillCircle(-46, -4, 10); g.fillCircle(46, -4, 10);
            g.fillCircle(0, 0, 0); g.fillStyle(0x8a5a33, 1); g.fillCircle(0, 0, 44);
            g.fillStyle(0xe8c49a, 1); g.fillEllipse(0, 6, 62, 52); g.fillCircle(-12, -14, 14); g.fillCircle(12, -14, 14);
            g.fillStyle(0x2b2b2b, 1); g.fillCircle(-12, -14, 4.5); g.fillCircle(12, -14, 4.5); g.fillCircle(-4, 6, 2); g.fillCircle(4, 6, 2);
        } else if (id === 'tigre' || id === 'pajaro') {
            g.fillStyle(0xffa94d, 1); g.fillCircle(-32, -34, 14); g.fillCircle(32, -34, 14); g.fillStyle(0xfff0d9, 1); g.fillCircle(-32, -34, 7); g.fillCircle(32, -34, 7);
            g.fillStyle(0xffa94d, 1); g.fillCircle(0, 0, 44);
            g.fillStyle(0x2b2b2b, 1); [[-30, -26], [-36, -14], [30, -26], [36, -14], [0, -40]].forEach(function (p) { g.fillRoundedRect(p[0] - 9, p[1] - 3, 18, 6, 3); });
            g.fillStyle(0xfff0d9, 1); g.fillEllipse(0, 12, 56, 34);
            g.fillStyle(0x2b2b2b, 1); g.fillCircle(-15, -6, 5); g.fillCircle(15, -6, 5); g.fillStyle(0xf06595, 1); g.fillEllipse(0, 6, 14, 10);
        } else if (id === 'elefante') {
            g.fillStyle(0xadb5bd, 1); g.fillEllipse(-50, 0, 40, 62); g.fillEllipse(50, 0, 40, 62); g.fillStyle(0xffc9d7, 1); g.fillEllipse(-50, 2, 22, 40); g.fillEllipse(50, 2, 22, 40);
            g.fillStyle(0xced4da, 1); g.fillCircle(0, -4, 42);
            g.fillStyle(0xadb5bd, 1); g.fillRoundedRect(-13, 10, 26, 46, 12); g.fillEllipse(0, 56, 30, 16);
            g.fillStyle(0x2b2b2b, 1); g.fillCircle(-16, -12, 5); g.fillCircle(16, -12, 5);
        } else {   // loro
            g.fillStyle(0xe03131, 1); g.fillTriangle(-8, -40, 0, -64, 8, -40); g.fillTriangle(-22, -34, -16, -56, -6, -38); g.fillTriangle(22, -34, 16, -56, 6, -38);
            g.fillStyle(0x40c057, 1); g.fillCircle(0, 0, 44);
            g.fillStyle(0xfff3bf, 1); g.fillCircle(-17, -6, 13); g.fillCircle(17, -6, 13);
            g.fillStyle(0x2b2b2b, 1); g.fillCircle(-17, -6, 5); g.fillCircle(17, -6, 5);
            g.fillStyle(0xffa94d, 1); g.fillTriangle(-10, 4, 10, 4, 0, 30); g.fillStyle(0xf08c00, 1); g.fillTriangle(-10, 4, 10, 4, 0, 14);
        }
        g.fillStyle(0xff8fab, 0.5); g.fillCircle(-32, 12, 6); g.fillCircle(32, 12, 6);
        if (boca && id !== 'loro' && id !== 'elefante' && id !== 'pajaro') { g.fillStyle(0x7a1f2b, 1); g.fillEllipse(0, 24, 18, 14); }
    }

    /* ── Instrumentos y tarjetas ──────────────────────────────── */

    function icono(g, id) {
        if (id === 'tambor') {
            g.fillStyle(0xc4572b, 1); g.fillRoundedRect(-34, -8, 68, 40, 8); g.fillStyle(0xffd43b, 1); g.fillRect(-34, 8, 68, 7);
            g.fillStyle(0x3a2412, 1); g.fillEllipse(0, -8, 68, 22); g.fillStyle(0xf6e8c4, 1); g.fillEllipse(0, -9, 62, 18);
            g.lineStyle(3, 0xadb5bd, 1); g.strokeEllipse(0, -8, 68, 22);
        } else if (id === 'pandereta') {
            g.fillStyle(0xd9a05a, 1); g.fillCircle(0, 0, 34); g.fillStyle(0xf6e8c4, 1); g.fillCircle(0, 0, 27);
            [0, 1, 2, 3, 4, 5, 6, 7].forEach(function (k) { var a = k * Math.PI / 4; g.fillStyle(0xffd43b, 1); g.fillCircle(Math.cos(a) * 34, Math.sin(a) * 34, 6); g.fillStyle(0xf59f00, 1); g.fillCircle(Math.cos(a) * 34, Math.sin(a) * 34, 2.5); });
        } else if (id === 'platillos') {
            g.fillStyle(0xf59f00, 1); g.fillEllipse(-14, 8, 62, 16); g.fillStyle(0xffd43b, 1); g.fillEllipse(14, -8, 62, 16);
            g.fillStyle(0xfff3b0, 1); g.fillEllipse(14, -10, 20, 6); g.fillEllipse(-14, 6, 20, 6);
            g.fillStyle(0x6b4a2b, 1); g.fillCircle(-14, 8, 4); g.fillCircle(14, -8, 4);
        } else if (id === 'xilofono') {
            [0xe03131, 0xff922b, 0xffd43b, 0x51cf66, 0x339af0].forEach(function (c, i) { g.fillStyle(c, 1); g.fillRoundedRect(-36 + i * 15, -26 + i * 4, 12, 56 - i * 7, 4); });
            g.fillStyle(0x6b4a2b, 1); g.fillRect(-40, 18, 80, 5); g.fillStyle(0xd9a05a, 1); g.fillRoundedRect(20, -44, 4, 34, 2); g.fillCircle(22, -46, 6);
        } else if (id === 'triangulo') {
            g.lineStyle(7, 0xadb5bd, 1); g.strokeTriangle(-30, 24, 30, 24, 0, -30); g.lineStyle(2, 0xffffff, 0.8); g.lineBetween(-4, -20, -22, 18);
            g.fillStyle(0xd9a05a, 1); g.fillRoundedRect(26, -22, 5, 40, 2);
        } else if (id === 'trompeta') {
            g.fillStyle(0xf59f00, 1); g.fillRoundedRect(-40, -6, 54, 12, 6); g.fillTriangle(10, -6, 44, -26, 44, 26); g.fillTriangle(10, 6, 10, -6, 44, 26);
            g.fillStyle(0xffd43b, 1); g.fillRoundedRect(-30, -4, 36, 4, 2); g.fillStyle(0x868e96, 1); [-12, -2, 8].forEach(function (x) { g.fillRoundedRect(x - 3, -18, 6, 14, 3); });
            g.fillStyle(0xfff3b0, 1); g.fillEllipse(42, 0, 8, 38);
        } else if (id === 'flauta') {
            g.fillStyle(0xced4da, 1); g.fillRoundedRect(-44, -7, 88, 14, 7); g.fillStyle(0xf1f3f5, 1); g.fillRoundedRect(-44, -5, 88, 4, 2);
            g.fillStyle(0x495057, 1); [-14, -2, 10, 22, 34].forEach(function (x) { g.fillCircle(x, 2, 3.5); });
        } else if (id === 'silbato') {
            g.fillStyle(0xe03131, 1); g.fillRoundedRect(-30, -14, 52, 28, 10); g.fillCircle(-6, 0, 20); g.fillStyle(0xffffff, 0.4); g.fillEllipse(-14, -8, 14, 7);
            g.fillStyle(0x2b2b2b, 1); g.fillRect(-28, -12, 14, 7); g.lineStyle(4, 0x868e96, 1); g.strokeCircle(24, -2, 8);
        } else if (id === 'pelota') {
            g.fillStyle(0xff6b6b, 1); g.fillCircle(0, 0, 34); g.fillStyle(0xffffff, 1); g.fillTriangle(-34, 0, 34, 0, 0, -34); g.fillStyle(0x339af0, 1); g.fillTriangle(-30, 14, 30, 14, 0, 34);
            g.lineStyle(3, 0x2b2b2b, 0.5); g.strokeCircle(0, 0, 34); g.fillStyle(0xffffff, 0.45); g.fillEllipse(-12, -14, 12, 8);
        } else if (id === 'perfume') {
            g.fillStyle(0xf783ac, 1); g.fillRoundedRect(-22, -8, 44, 42, 10); g.fillStyle(0xffd6e7, 0.9); g.fillRoundedRect(-14, 0, 28, 26, 6);
            g.fillStyle(0xadb5bd, 1); g.fillRoundedRect(-8, -24, 16, 16, 3); g.fillStyle(0xf1f3f5, 1); g.fillRoundedRect(-6, -34, 12, 10, 3);
        } else {   // helado
            g.fillStyle(0xe0a15a, 1); g.fillTriangle(-22, -4, 22, -4, 0, 40); g.fillStyle(0xff7aa2, 1); g.fillCircle(0, -14, 22); g.fillStyle(0xfff0b8, 1); g.fillCircle(0, -32, 16);
            g.fillStyle(0xc2255c, 1); g.fillCircle(0, -46, 6);
        }
    }

    /** Icono del diseño centrado en la tarjeta; devuelve false si no hay arte (se usa el procedural). */
    function iconoDis(c, id) {
        var d = ICONO[id], b = CAJA[id];
        if (!c || !d || !c.scene.textures.exists(d.k)) return false;
        var sc = d.fit / Math.max(b[2] - b[0], b[3] - b[1]);
        var im = c.scene.add.image(-((b[0] + b[2]) / 2 - 250) * sc, -((b[1] + b[3]) / 2 - 250) * sc, d.k).setDisplaySize(500 * sc, 500 * sc);
        var ic = c.scene.add.container(0, 0, [im]); if (d.rot) ic.setAngle(d.rot);
        c.add(ic); c.ic = ic; c.im = im;
        return true;
    }

    function tarjeta(g, id, c) {
        g.fillStyle(0x000000, 0.16); g.fillRoundedRect(-52, -44, 108, 108, 18);
        g.fillStyle(0xffffff, 1); g.fillRoundedRect(-54, -54, 108, 108, 18);
        g.lineStyle(4, 0xffd43b, 1); g.strokeRoundedRect(-54, -54, 108, 108, 18);
        if (!iconoDis(c, id)) icono(g, id);
    }

    /** Caja de clasificación: tipo 'golpe' (baquetas) o 'soplo' (aire). */
    function caja(g, tipo) {
        g.fillStyle(0x000000, 0.16); g.fillRoundedRect(-72, -44, 152, 104, 16);
        g.fillStyle(0x8a5326, 1); g.fillRoundedRect(-76, -50, 152, 104, 16);
        g.fillStyle(0xffe9a8, 1); g.fillRoundedRect(-66, -40, 132, 84, 12);
        if (tipo === 'golpe') {
            g.lineStyle(6, 0xd9a05a, 1); g.lineBetween(-30, 30, 14, -24); g.lineBetween(30, 30, -14, -24);
            g.fillStyle(0xf3d9a8, 1); g.fillCircle(14, -26, 9); g.fillCircle(-14, -26, 9);
            g.lineStyle(3, 0xe03131, 0.9); g.beginPath(); g.arc(0, 36, 18, Math.PI, 0, false); g.strokePath();
        } else {
            g.lineStyle(5, 0x74c0fc, 1);
            [[-34, -16], [-34, 2], [-34, 20]].forEach(function (p, i) { g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0] + 40 + i * 6, p[1]); g.strokePath(); g.beginPath(); g.arc(p[0] + 44 + i * 6, p[1] - 5, 5, Math.PI / 2, Math.PI * 2.2, false); g.strokePath(); });
        }
    }

    function pistaParche(g) {
        g.fillStyle(0xffffff, 1); g.fillRoundedRect(-60, -45, 120, 90, 14); g.lineStyle(4, 0xffd43b, 1); g.strokeRoundedRect(-60, -45, 120, 90, 14);
        g.fillStyle(0xc4572b, 1); g.fillRoundedRect(-34, -4, 68, 36, 8); g.fillStyle(0x3a2412, 1); g.fillEllipse(0, -4, 68, 22); g.fillStyle(0xf6e8c4, 1); g.fillEllipse(0, -5, 62, 18);
        g.lineStyle(3, 0xadb5bd, 1); g.strokeEllipse(0, -4, 68, 22);
    }
    function pistaGolpe(g) {
        g.fillStyle(0xffffff, 1); g.fillRoundedRect(-60, -45, 120, 90, 14); g.lineStyle(4, 0xff922b, 1); g.strokeRoundedRect(-60, -45, 120, 90, 14);
        g.lineStyle(5, 0xd9a05a, 1); g.lineBetween(-34, 26, -6, -14); g.lineBetween(34, 26, 6, -14);
        g.fillStyle(0xf3d9a8, 1); g.fillCircle(-5, -17, 7); g.fillCircle(5, -17, 7);
        g.lineStyle(3, 0xe03131, 0.9); [14, 24, 34].forEach(function (r) { g.beginPath(); g.arc(0, 30, r, Math.PI * 1.15, Math.PI * 1.85, false); g.strokePath(); });
    }

    function medalla(g, clave) {
        if (clave === 'parche') { g.fillStyle(0xf6e8c4, 1); g.fillEllipse(0, 0, 80, 34); g.lineStyle(6, 0xadb5bd, 1); g.strokeEllipse(0, 0, 80, 34); g.fillStyle(0xc4572b, 1); g.fillRoundedRect(-38, 4, 76, 34, 8); g.fillStyle(0xf6e8c4, 1); g.fillEllipse(0, 4, 72, 26); g.lineStyle(5, 0xadb5bd, 1); g.strokeEllipse(0, 4, 72, 26); }
        else if (clave === 'vibra') { g.lineStyle(7, 0xe03131, 1); [14, 28, 42].forEach(function (r) { g.beginPath(); g.arc(0, 18, r, Math.PI * 1.15, Math.PI * 1.85, false); g.strokePath(); }); g.fillStyle(0xf6e8c4, 1); g.fillEllipse(0, 24, 36, 14); }
        else if (clave === 'banda') { g.lineStyle(7, 0xd9a05a, 1); g.lineBetween(-30, 36, 0, -20); g.lineBetween(30, 36, 0, -20); g.fillStyle(0xf3d9a8, 1); g.fillCircle(-1, -26, 10); g.fillCircle(7, -22, 10); }
        else icono(g, 'tambor');
    }

    global.PedniaSelvaArte = {
        PALETAS: PALETAS, ARCHIVOS: ARCHIVOS, CAJA: CAJA, TAM: TAM, TORNILLOS_DIS: TORNILLOS_DIS, ANIMALES: ANIMALES, GOLPE: GOLPE, SOPLO: SOPLO, CARTAS: CARTAS, TORNILLOS: TORNILLOS,
        cargar: cargar, listo: listo, fondoDis: fondoDis, ubicarFondoDis: ubicarFondoDis, tamborDis: tamborDis, tamborDibujar: tamborDibujar, piezaDis: piezaDis, baquetaDis: baquetaDis,
        geometria: geometria, fondo: fondo, glow: glow, pieza: pieza,
        tambor: tambor, piel: piel, aro: aro, baqueta: baqueta, mano: mano, llave: llave, marca: marca, escaner: escaner,
        animal: animal, animalImagen: animalImagen, animalListo: animalListo, icono: icono, tarjeta: tarjeta, caja: caja, pistaParche: pistaParche, pistaGolpe: pistaGolpe, medalla: medalla
    };
})(typeof window !== 'undefined' ? window : this);
