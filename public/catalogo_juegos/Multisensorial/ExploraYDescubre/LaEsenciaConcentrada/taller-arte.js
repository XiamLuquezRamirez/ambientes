/**
 * PedniaTallerArte — arte de «El taller del perfumista» (La esencia concentrada, 5-6 años).
 * Las piezas son los SVG del diseñador (img/diseno/): fondo, tazón, pétalos, frasco de vidrio, frasco abierto y frasco completo.
 * Aquí solo se cargan, se anclan por su base y se derivan piezas sueltas (cada pétalo, la tapa del frasco).
 * Lo único dibujado en código: las tarjetas de distractores (campana, carro, algodón, jabón), el escáner, la marca, el líquido y la pizarra
 * (el diseño no trae arte para ellos).
 */
(function (global) {
    'use strict';

    var BASE = 'img/diseno/', VER = '?v=20261216a';

    // clave → [archivo, ancho, alto de la textura]
    var LISTA = {
        fondo: ['fondo', 1920, 1080],
        vidrio: ['frasco_vidrio', 500, 500], abierto: ['frasco_abierto', 500, 500], completo: ['frasco_completo', 500, 500],
        petalos: ['petalos', 500, 500], tazon: ['tazon', 500, 500]
    };
    // Caja visible de cada dibujo dentro de su lienzo de 500×500: [x0, y0, x1, y1].
    var CAJA = {
        vidrio: [119, 35, 380, 464], abierto: [136, 165, 392, 441], completo: [117, 29, 373, 449],
        petalos: [39, 192, 460, 290], tazon: [53, 160, 434, 398]
    };
    // El frasco abierto es el completo corrido (+19, −8); la tapa son las filas 0..CORTE del completo.
    var CORTE = 180;
    // Interior del tazón (elipse oscura), en px del dibujo.
    var TZ = { cx: 243, cy: 222, rx: 168, ry: 50 };
    // Contorno del frasco de vidrio: [y, x izquierda, x derecha].
    var VID = [[55, 195, 304], [135, 196, 302], [155, 177, 322], [175, 160, 339], [195, 145, 353], [215, 133, 366], [235, 124, 375], [255, 119, 380], [275, 120, 379], [295, 124, 375], [315, 129, 370], [335, 135, 364], [355, 141, 358], [375, 148, 350], [395, 156, 342], [415, 165, 333], [435, 176, 323], [455, 189, 310], [464, 205, 295]];

    var PAL = { id: 'rosa', petalo: 0xf06595, esencia: 0xf783ac };
    var CARTAS = ['perfume', 'campana', 'carro', 'algodon', 'jabon'];
    var TIPOS_FRASCO = ['frasco', 'tazon'];
    var NPET = 3;

    function cargar(scene) {
        Object.keys(LISTA).forEach(function (k) {
            var d = LISTA[k], clave = 'pn_' + k;
            if (!scene.textures.exists(clave)) scene.load.svg(clave, BASE + d[0] + '.svg' + VER, { width: d[1], height: d[2] });
        });
    }

    /** Deriva del dibujo: cada grupo de pétalos (pn_pet0..2) y la tapa del frasco (pn_tapa). Hay que llamarlo en create. */
    function derivar(scene) {
        if (scene.textures.exists('pn_tapa')) return;
        var src = scene.textures.get('pn_petalos').getSourceImage(), c = document.createElement('canvas');
        c.width = c.height = 500; var x = c.getContext('2d'); x.drawImage(src, 0, 0, 500, 500);
        var d = x.getImageData(0, 0, 500, 500), D = d.data, lab = new Int16Array(250000).fill(-1), cajas = [], n = 0, s, q;
        for (s = 0; s < 250000; s++) {
            if (lab[s] >= 0 || D[s * 4 + 3] <= 20) continue;
            var pila = [s], b = [999, 999, -1, -1, 0]; lab[s] = n;
            while (pila.length) {
                var p = pila.pop(), px = p % 500, py = (p / 500) | 0;
                b[4] += 1; if (px < b[0]) b[0] = px; if (py < b[1]) b[1] = py; if (px > b[2]) b[2] = px; if (py > b[3]) b[3] = py;
                [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (dd) {
                    var X = px + dd[0], Y = py + dd[1]; if (X < 0 || Y < 0 || X >= 500 || Y >= 500) return;
                    var qq = Y * 500 + X; if (lab[qq] < 0 && D[qq * 4 + 3] > 20) { lab[qq] = n; pila.push(qq); }
                });
            }
            cajas.push({ id: n, b: b }); n += 1;
        }
        cajas = cajas.filter(function (o) { return o.b[4] > 400; }).sort(function (a, b2) { return a.b[0] - b2.b[0]; }).slice(0, NPET);
        cajas.forEach(function (o, i) {
            var w = o.b[2] - o.b[0] + 1, h = o.b[3] - o.b[1] + 1, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
            var cx = cv.getContext('2d'), od = cx.createImageData(w, h);
            for (var yy = 0; yy < h; yy++) for (var xx = 0; xx < w; xx++) {
                var si = ((o.b[1] + yy) * 500 + o.b[0] + xx), a = D[si * 4 + 3];
                if (a > 0 && (lab[si] === o.id || a <= 20)) { var di = (yy * w + xx) * 4; od.data[di] = D[si * 4]; od.data[di + 1] = D[si * 4 + 1]; od.data[di + 2] = D[si * 4 + 2]; od.data[di + 3] = a; }
            }
            cx.putImageData(od, 0, 0); scene.textures.addCanvas('pn_pet' + i, cv);
        });
        var cs = scene.textures.get('pn_completo').getSourceImage(), tv = document.createElement('canvas'); tv.width = 500; tv.height = CORTE;
        tv.getContext('2d').drawImage(cs, 0, 0, 500, CORTE, 0, 0, 500, CORTE); scene.textures.addCanvas('pn_tapa', tv);
        q = cajas.length; while (q < NPET) { scene.textures.addCanvas('pn_pet' + q, document.createElement('canvas')); q += 1; }
    }

    function tiene(scene, k) { return scene.textures.exists('pn_' + k); }

    function geometria(w, h) { var k = Math.max(w / 1280, h / 720); return { w: w, h: h, k: k, u: k * 0.9375 }; }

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

    /** Imagen anclada por el centro de la base de su caja visible. */
    function imagen(scene, k, tex) {
        var c = CAJA[k];
        return scene.add.image(0, 0, tex || 'pn_' + k).setOrigin((c[0] + c[2]) / 1000, c[3] / 500);
    }

    /* ── Pétalos ─────────────────────────────────────────────── */

    /** Un grupo de pétalos (i = 0..2) centrado en (0,0); la escala se pone en el contenedor (px del dibujo → pantalla). */
    function petalo(scene, i) {
        var c = scene.add.container(0, 0), im = scene.add.image(0, 0, 'pn_pet' + (i % NPET)).setOrigin(0.5);
        c.add(im); c.im = im; c.g = null; return c;
    }

    /* ── Tazón (estación de trabajo y copa) ──────────────────── */

    var SITIOS = [[-0.6, 0.1, 0], [0.1, -0.5, 1], [0.55, 0.2, 2], [-0.2, 0.55, 0], [-0.75, -0.3, 1], [0.35, 0.75, 2], [0.8, -0.2, 0], [-0.4, -0.55, 2], [0.05, 0.15, 1], [0.68, 0.55, 1], [-0.65, 0.6, 2], [0.3, -0.25, 0], [-0.1, -0.85, 1], [0.0, 0.85, 0]];

    /** Contenedor con el origen en el centro del interior del tazón. o.petalos: crea el montón de pétalos. */
    function tazon(scene, o) {
        var c = scene.add.container(0, 0), im = scene.add.image(-TZ.cx, -TZ.cy, 'pn_tazon').setOrigin(0, 0);
        c.add(im); c.im = im; c.pet = [];
        if (o && o.petalos) SITIOS.forEach(function (s, i) {
            var p = scene.add.image(s[0] * TZ.rx * 0.7, s[1] * TZ.ry * 0.62, 'pn_pet' + s[2]).setScale(0.34).setAngle(-50 + ((i * 47) % 100)).setVisible(false);
            c.add(p); c.pet.push(p);
        });
        c.liq = scene.add.graphics(); c.add(c.liq);
        return c;
    }

    /** p = pétalos (0..1), n = líquido (0..1). */
    function llenarTazon(c, p, n, color) {
        if (!c || !c.active) return;
        var cuantos = Math.round(Math.max(0, Math.min(1, p)) * 14 * (1 - Math.max(0, Math.min(1, n)) * 0.9));
        c.pet.forEach(function (im, i) { im.setVisible(i < cuantos); });
        var g = c.liq; g.clear(); n = Math.max(0, Math.min(1, n));
        if (n > 0.02) {
            var cy = 24 - 22 * n, rx = 60 + 108 * n, ry = 10 + 38 * n;
            g.fillStyle(color, 0.88); g.fillEllipse(0, cy, rx * 2, ry * 2);
            g.fillStyle(0xffffff, 0.3); g.fillEllipse(-rx * 0.25, cy - ry * 0.25, rx * 0.8, ry * 0.7);
        }
    }

    /** Mantiene el líquido horizontal aunque el tazón gire. */
    function contraGiro(c) { if (c && c.active && c.liq) { c.liq.setRotation(-c.rotation); } }

    /* ── Frasco de vidrio con líquido ────────────────────────── */

    function ancho(y) {
        for (var i = 1; i < VID.length; i++) if (y <= VID[i][0]) {
            var a = VID[i - 1], b = VID[i], t = (y - a[0]) / (b[0] - a[0]);
            return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
        }
        var z = VID[VID.length - 1]; return [z[1], z[2]];
    }

    /** Frasco anclado por la base (el origen es el centro de su base). tipo: vidrio | abierto | completo. */
    function frasco(scene, tipo) {
        var c = scene.add.container(0, 0), g = scene.add.graphics(), im = imagen(scene, tipo || 'vidrio');
        c.add(g); c.add(im); c.g = g; c.im = im; c.tipo = tipo || 'vidrio'; return c;
    }

    /** Nivel (0..1) de líquido dentro del frasco de vidrio. */
    function nivelFrasco(c, n, color) {
        var g = c.g; g.clear(); if (!(n > 0.01)) return;
        var cx = (CAJA.vidrio[0] + CAJA.vidrio[2]) / 2, base = CAJA.vidrio[3], top = 462 - n * 290, pts = [], izq = [], der = [], y;
        for (y = top; y <= 460; y += 8) { var a = ancho(y); izq.push({ x: a[0] + 12 - cx, y: y - base }); der.push({ x: a[1] - 12 - cx, y: y - base }); }
        var a2 = ancho(460); izq.push({ x: a2[0] + 12 - cx, y: 460 - base }); der.push({ x: a2[1] - 12 - cx, y: 460 - base });
        pts = izq.concat(der.reverse());
        g.fillStyle(color || PAL.esencia, 0.92); g.fillPoints(pts, true);
        var s = ancho(top); g.fillStyle(0xffffff, 0.4); g.fillEllipse(0, top - base, (s[1] - s[0]) - 26, 9);
    }

    /** La tapa (corazón y cuello) del frasco completo, con el origen en el punto donde se apoya sobre el frasco abierto. */
    function tapa(scene) {
        var c = scene.add.container(0, 0), im = scene.add.image(-245, -CORTE, 'pn_tapa').setOrigin(0, 0);
        c.add(im); c.im = im; return c;
    }
    // Altura de la unión de la tapa sobre la base del frasco abierto/completo (px del dibujo).
    var ALTO_TAPA = CAJA.completo[3] - CORTE;

    /* ── Piezas dibujadas en código ───────────────────────────── */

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

    /** Dibuja una imagen del diseño dentro de un contenedor de ≈100 unidades: alto máximo `alto`, centrada en (dx,dy). */
    function ponerImagen(scene, cont, tex, k, alto, dx, dy) {
        var c = CAJA[k], h = c[3] - c[1], im = scene.add.image(dx || 0, dy || 0, tex || 'pn_' + k).setOrigin((c[0] + c[2]) / 1000, (c[1] + c[3]) / 1000).setScale(alto / h);
        cont.add(im); return im;
    }

    /* ── Tarjetas ─────────────────────────────────────────────── */

    // Distractores: el diseño no trae arte para ellos.
    function icono(g, id) {
        if (id === 'campana') {
            g.fillStyle(0xffd43b, 1); g.fillTriangle(-30, 24, 30, 24, 0, -26); g.fillEllipse(0, -10, 44, 52); g.fillRoundedRect(-34, 18, 68, 12, 6);
            g.fillStyle(0xf59f00, 1); g.fillCircle(0, 36, 7); g.fillStyle(0xfff3b0, 0.8); g.fillEllipse(-9, -8, 8, 28);
        } else if (id === 'carro') {
            g.fillStyle(0xe03131, 1); g.fillRoundedRect(-38, -2, 76, 26, 8); g.fillRoundedRect(-22, -22, 44, 24, 8);
            g.fillStyle(0xbfe6ff, 1); g.fillRoundedRect(-17, -17, 15, 14, 3); g.fillRoundedRect(2, -17, 15, 14, 3);
            g.fillStyle(0x343a40, 1); g.fillCircle(-22, 26, 10); g.fillCircle(22, 26, 10); g.fillStyle(0xced4da, 1); g.fillCircle(-22, 26, 4); g.fillCircle(22, 26, 4);
        } else if (id === 'algodon') {
            g.fillStyle(0xffffff, 1); [[-16, 4, 18], [4, -8, 20], [18, 6, 17], [-2, 12, 18], [-20, -8, 14]].forEach(function (c) { g.fillCircle(c[0], c[1], c[2]); });
            g.lineStyle(3, 0xced4da, 0.8); g.strokeCircle(4, -8, 20); g.strokeCircle(-16, 4, 18); g.fillStyle(0xe7f5ff, 0.8); g.fillCircle(0, 4, 10);
        } else if (id === 'jabon') {
            g.fillStyle(0x74c0fc, 1); g.fillRoundedRect(-30, -10, 60, 38, 12); g.fillStyle(0xa5d8ff, 1); g.fillRoundedRect(-30, -10, 60, 12, 8);
            g.fillStyle(0xffffff, 0.9); g.fillCircle(-20, -22, 8); g.fillCircle(-6, -30, 6); g.fillCircle(14, -24, 9); g.lineStyle(2, 0x74c0fc, 0.8); g.strokeCircle(14, -24, 9); g.strokeCircle(-20, -22, 8);
        }
    }

    function tarjeta(scene, g, cont, id) {
        g.fillStyle(0x000000, 0.16); g.fillRoundedRect(-52, -44, 108, 108, 18);
        g.fillStyle(0xffffff, 1); g.fillRoundedRect(-54, -54, 108, 108, 18);
        g.lineStyle(4, 0xffd43b, 1); g.strokeRoundedRect(-54, -54, 108, 108, 18);
        if (id === 'perfume') ponerImagen(scene, cont, null, 'completo', 92, 0, 0); else icono(g, id);
    }

    function pistaFrasco(scene, g, cont) {
        g.fillStyle(0xffffff, 1); g.fillRoundedRect(-60, -45, 120, 90, 14); g.lineStyle(4, 0x74c0fc, 1); g.strokeRoundedRect(-60, -45, 120, 90, 14);
        ponerImagen(scene, cont, null, 'vidrio', 74, 0, 0);
    }

    function pistaAroma(scene, g, cont) {
        g.fillStyle(0xffffff, 1); g.fillRoundedRect(-60, -45, 120, 90, 14); g.lineStyle(4, 0xf06595, 1); g.strokeRoundedRect(-60, -45, 120, 90, 14);
        g.lineStyle(4, 0xf783ac, 0.9);
        [-34, -14, 6].forEach(function (x) { g.beginPath(); g.moveTo(x, 30); g.lineTo(x - 8, 14); g.lineTo(x + 8, -2); g.lineTo(x - 4, -18); g.strokePath(); });
        var im = scene.add.image(34, 4, 'pn_pet2').setScale(0.33).setAngle(-25); cont.add(im);
        var im2 = scene.add.image(36, -26, 'pn_pet1').setScale(0.2).setAngle(20); cont.add(im2);
    }

    /** Medalla del álbum: el dibujo del paso, dentro de ≈100 unidades. */
    function medalla(scene, g, cont, clave) {
        if (clave === 'petalos') { var im = scene.add.image(0, 0, 'pn_pet0').setScale(0.5).setAngle(-12); cont.add(im); }
        else if (clave === 'esencia') { ponerImagen(scene, cont, null, 'tazon', 78, 0, 0); g.fillStyle(PAL.esencia, 0.9); g.fillEllipse(0, -6, 62, 18); g.fillStyle(0xffffff, 0.35); g.fillEllipse(-10, -9, 26, 7); }
        else if (clave === 'frasco') ponerImagen(scene, cont, null, 'vidrio', 92, 0, 0);
        else ponerImagen(scene, cont, null, 'completo', 96, 0, 0);
    }

    global.PedniaTallerArte = {
        PAL: PAL, CARTAS: CARTAS, TIPOS_FRASCO: TIPOS_FRASCO, CAJA: CAJA, TZ: TZ, ALTO_TAPA: ALTO_TAPA, NPET: NPET,
        cargar: cargar, derivar: derivar, tiene: tiene, geometria: geometria, glow: glow, pieza: pieza, imagen: imagen,
        petalo: petalo, tazon: tazon, llenarTazon: llenarTazon, contraGiro: contraGiro, frasco: frasco, nivelFrasco: nivelFrasco, tapa: tapa,
        marca: marca, escaner: escaner, icono: icono, tarjeta: tarjeta, pistaFrasco: pistaFrasco, pistaAroma: pistaAroma, medalla: medalla, ponerImagen: ponerImagen
    };
})(typeof window !== 'undefined' ? window : this);
