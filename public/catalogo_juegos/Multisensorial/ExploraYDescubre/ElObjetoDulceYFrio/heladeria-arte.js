/**
 * PedniaHeladeriaArte — dibujos de «La heladería» (El objeto dulce y frío).
 * Arte del diseñador (img/diseno: fondo, cono, 3 bolas, sirope, decoración, cereza) más piezas sencillas
 * en Phaser Graphics (hielo, copos, cuchara, manivela, animalitos). Cada «pieza» se dibuja centrada en (0,0),
 * mide ≈100 unidades y se escala con el contenedor.
 */
(function (global) {
    'use strict';

    /** Las tres bolas del diseñador: n = número del archivo bola<n>.svg. */
    var SABORES = [
        { id: 'fresa', color: 0xf74670, nombre: 'fresa', n: 1 },
        { id: 'limon', color: 0xf3e45c, nombre: 'limón', n: 2 },
        { id: 'chocolate', color: 0x8c5337, nombre: 'chocolate', n: 3 }
    ];

    var ANIMALES = [
        { id: 'pollito', cara: 0xffe066, orejas: 0xffe066, hocico: 0xff922b, nariz: 0xff922b, pico: true },
        { id: 'pato', cara: 0xffe066, orejas: 0xffe066, hocico: 0xff922b, nariz: 0xff922b, pico: true },
        { id: 'gallo', cara: 0xf4f1ee, orejas: 0xf4f1ee, hocico: 0xff922b, nariz: 0xff922b, pico: true },
        { id: 'rana', cara: 0x69db7c, orejas: 0x69db7c, hocico: 0xb2f2bb, nariz: 0x2f9e44 },
        { id: 'vaca', cara: 0xf8f9fa, orejas: 0x343a40, hocico: 0xffc9d7, nariz: 0xf06595 },
        { id: 'caballo', cara: 0xc98a4a, orejas: 0xc98a4a, hocico: 0xf5d9b0, nariz: 0x3a2412 }
    ];

    var NO_COMESTIBLES = ['lija', 'tambor', 'libro'];
    var SIROPES = [{ id: 'chocolate', color: 0x5a3320 }];

    function sombra(c, k) {
        var r = Math.max(0, Math.min(255, Math.round(((c >> 16) & 255) * (1 + k)))), g = Math.max(0, Math.min(255, Math.round(((c >> 8) & 255) * (1 + k)))), b = Math.max(0, Math.min(255, Math.round((c & 255) * (1 + k))));
        return (r << 16) | (g << 8) | b;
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

    /* ── Helado ───────────────────────────────────────────────── */

    /** Textura de la bola de ese color (las tres del diseñador). */
    function claveBola(col) {
        var s = SABORES.filter(function (x) { return x.color === col; })[0] || SABORES[0];
        return 'dh:bola' + s.n;
    }

    function estrellitaFria(g, x, y, s, a) {
        g.fillStyle(0xffffff, a); g.fillTriangle(x - s, y, x, y - s * 0.28, x, y + s * 0.28); g.fillTriangle(x + s, y, x, y - s * 0.28, x, y + s * 0.28);
        g.fillTriangle(x, y - s, x - s * 0.28, y, x + s * 0.28, y); g.fillTriangle(x, y + s, x - s * 0.28, y, x + s * 0.28, y);
    }

    var CHISPAS = [[-14, -10, 0xff6b6b], [10, -16, 0xffd43b], [20, 2, 0x4dabf7], [-22, 6, 0x69db7c], [2, 4, 0xcc5de8], [-4, -24, 0xff8787], [26, -12, 0xffd43b]];

    /** Helado entero: cono y bolas del diseñador (imágenes dentro de `cont`) + sirope, chispas, cereza, goteo y frío en `g`.
     *  H = { bolas:[colores], sirope:color|null, chispas:bool, cereza:bool, tibio:bool, frio:0..1 }. */
    function helado(g, H, cont, scene) {
        var n = H.bolas.length, ty = -59 - Math.max(0, n - 1) * 38;
        if (cont && scene) {
            (cont.capas || []).forEach(function (d) { if (d && d.destroy) d.destroy(); });
            var capas = cont.capas = [];
            capas.push(scene.add.ellipse(0, 50, 92, 12, 0x000000, 0.16));
            capas.push(scene.add.image(0, -42, 'dh:cono').setOrigin(0.5, 0).setDisplaySize(78, 88));
            H.bolas.forEach(function (col, i) {
                capas.push(scene.add.image(0, -30 - i * 38, claveBola(col)).setOrigin(0.5, 1).setDisplaySize(70, 58));
                if (H.frio > 0) capas.push(scene.add.image(0, -30 - i * 38, claveBola(col)).setOrigin(0.5, 1).setDisplaySize(70, 58).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.1 + 0.22 * H.frio));
            });
            capas.forEach(function (d) { cont.add(d); });
            cont.bringToTop(g);
        }
        if (n && H.sirope) {
            g.fillStyle(H.sirope, 0.96); g.fillEllipse(0, ty - 14, 54, 22);
            [[-20, 0, 24], [-4, 4, 34], [14, 0, 20], [24, 6, 28]].forEach(function (d) { g.fillRoundedRect(d[0] - 4, ty - 12 + d[1], 8, d[2], 4); g.fillCircle(d[0], ty - 12 + d[1] + d[2], 5); });
        }
        if (n && H.chispas) CHISPAS.forEach(function (p) { g.fillStyle(p[2], 1); g.fillRoundedRect(p[0] - 4, ty + p[1] - 2, 8, 3.5, 2); });
        if (n && H.cereza) {
            g.lineStyle(3, 0x2b8a3e, 1); g.lineBetween(0, ty - 30, 12, ty - 50);
            g.fillStyle(0xc2255c, 1); g.fillCircle(0, ty - 20, 12); g.fillStyle(0xffffff, 0.6); g.fillCircle(-4, ty - 24, 3);
        }
        if (n && H.tibio) {
            g.fillStyle(sombra(H.bolas[0], 0), 1);
            g.fillEllipse(-26, -22, 9, 24); g.fillCircle(-26, -8, 5); g.fillEllipse(25, -26, 8, 20); g.fillCircle(25, -14, 4.5);
            g.fillStyle(sombra(H.bolas[0], 0), 0.8); g.fillEllipse(0, 46, 70, 10);
        }
        if (n && H.frio > 0) {
            var f = H.frio;
            estrellitaFria(g, -24, ty - 8, 9, f); estrellitaFria(g, 22, ty + 8, 7, f); estrellitaFria(g, -4, ty - 30, 6, f * 0.9);
            if (n > 1) estrellitaFria(g, 26, -59, 8, f);
        }
    }

    /** Si el SVG del diseñador (hd_copo / hd_cuchara) ya cargó, lo pone en el contenedor de la pieza en lugar del dibujo por código. */
    function imagenDis(g, clave, w, h, oy) {
        if (!g || !g.scene || !g.parentContainer || !g.scene.textures.exists(clave)) return false;
        g.parentContainer.add(g.scene.add.image(0, oy || 0, clave).setDisplaySize(w, h));
        return true;
    }

    function copo(g, s) {
        s = s || 1;
        if (imagenDis(g, 'hd_copo', 68 * s, 68 * s)) return;
        g.lineStyle(5 * s, 0xffffff, 1);
        for (var k = 0; k < 3; k++) {
            var a = k * Math.PI / 3, dx = Math.cos(a) * 30 * s, dy = Math.sin(a) * 30 * s;
            g.lineBetween(-dx, -dy, dx, dy);
            [0.55].forEach(function (t) { var px = dx * t, py = dy * t, nx = -Math.sin(a) * 9 * s, ny = Math.cos(a) * 9 * s; g.lineBetween(px - nx, py - ny, px + nx, py + ny); g.lineBetween(-px - nx, -py - ny, -px + nx, -py + ny); });
        }
        g.fillStyle(0xbfe6ff, 1); g.fillCircle(0, 0, 7 * s);
    }

    function hielo(g) {
        g.fillStyle(0x000000, 0.12); g.fillEllipse(0, 34, 70, 10);
        g.fillStyle(0xbfe6ff, 0.95); g.fillRoundedRect(-30, -30, 60, 60, 12);
        g.fillStyle(0xeaf7ff, 0.9); g.fillRoundedRect(-24, -24, 30, 22, 8);
        g.lineStyle(3, 0xffffff, 0.9); g.strokeRoundedRect(-30, -30, 60, 60, 12);
        g.fillStyle(0xffffff, 0.8); g.fillTriangle(10, 6, 24, 6, 24, 20);
    }

    function cuchara(g) {
        if (imagenDis(g, 'hd_cuchara', 130, 130, 18)) return;
        g.fillStyle(0xadb5bd, 1); g.fillRoundedRect(-5, -4, 10, 78, 5);
        g.fillStyle(0xced4da, 1); g.fillEllipse(0, -18, 40, 50);
        g.fillStyle(0xf1f3f5, 1); g.fillEllipse(-3, -22, 22, 32);
    }

    function manivela(g) {
        g.fillStyle(0x868e96, 1); g.fillCircle(0, 0, 18); g.fillStyle(0xced4da, 1); g.fillCircle(0, 0, 11);
        g.fillStyle(0xe03131, 1); g.fillRoundedRect(-6, -52, 12, 52, 5); g.fillCircle(0, -56, 15); g.fillStyle(0xffa8a8, 1); g.fillCircle(-4, -60, 5);
    }

    /** Puerta del congelador (sobre el del diseñador): cristal que se abre; `ab` 0..1 la abre. Rect. de 108×132 centrado en (0,24). */
    function puertaCong(g, ab, brillo) {
        g.clear();
        var ancho = 108 * (1 - ab * 0.85);
        if (ab > 0.05) { g.fillStyle(0x0d2a44, 0.5 * ab); g.fillRoundedRect(-54, -42, 108, 132, 8); g.fillStyle(0xcfeeff, 0.18 + 0.3 * brillo); g.fillRoundedRect(-54, -42, 108, 132, 8); }
        if (ab > 0.02) {
            g.fillStyle(0xeaf7ff, 0.42); g.fillRoundedRect(-54, -42, ancho, 132, 8);
            g.lineStyle(3, 0xffffff, 0.8); g.strokeRoundedRect(-54, -42, ancho, 132, 8);
        }
    }

    function noComestible(g, tipo) {
        if (tipo === 'lija') {
            g.fillStyle(0x000000, 0.12); g.fillEllipse(0, 30, 80, 10);
            g.fillStyle(0xc9a26b, 1); g.fillRoundedRect(-36, -26, 72, 52, 6);
            g.fillStyle(0xa67c45, 1); for (var i = 0; i < 18; i++) g.fillCircle(-28 + (i % 6) * 11, -16 + Math.floor(i / 6) * 16, 2);
            g.fillStyle(0xe8d3ad, 1); g.fillRect(-36, 14, 72, 8);
        } else if (tipo === 'tambor') {
            g.fillStyle(0x000000, 0.12); g.fillEllipse(0, 34, 80, 10);
            g.fillStyle(0xe03131, 1); g.fillRoundedRect(-34, -14, 68, 46, 8);
            g.fillStyle(0xffe3e3, 1); g.fillEllipse(0, -14, 68, 22);
            g.lineStyle(2.5, 0xffffff, 0.9); g.lineBetween(-24, -8, -10, 30); g.lineBetween(-10, -8, 4, 30); g.lineBetween(4, -8, 18, 30); g.lineBetween(18, -8, 30, 24);
            g.fillStyle(0xc98a4a, 1); g.fillRoundedRect(-40, -44, 5, 36, 2); g.fillRoundedRect(36, -44, 5, 36, 2);
        } else {
            g.fillStyle(0x000000, 0.12); g.fillEllipse(0, 32, 80, 10);
            g.fillStyle(0x1c7ed6, 1); g.fillRoundedRect(-30, -30, 60, 62, 5);
            g.fillStyle(0xf8f9fa, 1); g.fillRect(-26, -26, 52, 54);
            g.fillStyle(0xffd43b, 1); g.fillRect(-26, -26, 8, 54);
            g.lineStyle(2.5, 0x868e96, 1); [-14, -2, 10, 22].forEach(function (y) { g.lineBetween(-12, y, 22, y); });
        }
    }


    /* ── Animalitos del proyecto (SVG ya diseñados, los mismos de los otros juegos de Multisensorial) ───── */

    var AN_IDS = ['pollito', 'pato', 'gallo', 'rana', 'vaca', 'caballo'];
    var AN_ARCHIVOS = AN_IDS.map(function (id) { return ['an_' + id, 'an_' + id + '.svg', 256, 256]; }).concat([['hd_copo', 'copo.svg', 256, 256], ['hd_cuchara', 'cuchara.svg', 256, 256]]);
    function animalListo(scene, id) { return scene.textures.exists('an_' + id); }
    /** Imagen del animalito (o la carita dibujada si el SVG no cargó). `clear()` no hace nada: así los juegos lo tratan igual que un Graphics. */
    function animalImagen(scene, id) {
        if (!animalListo(scene, id)) { var g = scene.add.graphics(); animal(g, id, false); return g; }
        var im = scene.add.image(0, -2, 'an_' + id).setDisplaySize(150, 150);
        im.clear = function () { return im; };
        return im;
    }
    function animalBoca(im) {   // «ñam»: la imagen se estira y se encoge un par de veces
        if (im._bocaT) im._bocaT.stop();
        var sx = im._sx || (im._sx = im.scaleX), sy = im._sy || (im._sy = im.scaleY);
        im.setScale(sx, sy);
        im._bocaT = im.scene.tweens.add({ targets: im, scaleX: sx * 1.1, scaleY: sy * 0.9, duration: 110, yoyo: true, repeat: 3, onComplete: function () { im.setScale(sx, sy); } });
    }

    function animal(g, tipo, boca) {
        if (g && g.setTexture) { animalBoca(g); return; }
        var A = ANIMALES.filter(function (a) { return a.id === tipo; })[0] || ANIMALES[0];
        if (A.largas) { g.fillStyle(A.orejas, 1); g.fillEllipse(-22, -54, 20, 64); g.fillEllipse(22, -54, 20, 64); g.fillStyle(0xffc9d7, 1); g.fillEllipse(-22, -52, 9, 44); g.fillEllipse(22, -52, 9, 44); }
        else if (A.puntas) { g.fillStyle(A.orejas, 1); g.fillTriangle(-40, -22, -14, -48, -6, -30); g.fillTriangle(40, -22, 14, -48, 6, -30); g.fillStyle(0xffc9d7, 1); g.fillTriangle(-34, -28, -18, -42, -14, -32); g.fillTriangle(34, -28, 18, -42, 14, -32); }
        else if (A.caidas) { g.fillStyle(A.orejas, 1); g.fillEllipse(-44, -6, 22, 46); g.fillEllipse(44, -6, 22, 46); }
        else if (!A.pico) { g.fillStyle(A.orejas, 1); g.fillCircle(-34, -36, 15); g.fillCircle(34, -36, 15); g.fillStyle(A.hocico, 1); g.fillCircle(-34, -36, 8); g.fillCircle(34, -36, 8); }
        else { g.fillStyle(0xff922b, 1); g.fillTriangle(-6, -52, 6, -52, 0, -70); }
        g.fillStyle(A.cara, 1); g.fillCircle(0, 0, 44);
        g.fillStyle(A.hocico, 1); if (!A.pico) g.fillEllipse(0, 14, 46, 32);
        g.fillStyle(0x2b2b2b, 1); g.fillCircle(-16, -6, 5.5); g.fillCircle(16, -6, 5.5);
        g.fillStyle(0xffffff, 1); g.fillCircle(-14, -8, 2); g.fillCircle(18, -8, 2);
        g.fillStyle(0xff8fab, 0.55); g.fillCircle(-30, 10, 7); g.fillCircle(30, 10, 7);
        if (A.pico) { g.fillStyle(A.nariz, 1); g.fillTriangle(-9, 6, 9, 6, 0, 20); }
        else { g.fillStyle(A.nariz, 1); g.fillEllipse(0, 8, 14, 10); }
        if (boca) { g.fillStyle(0x7a1f2b, 1); g.fillEllipse(0, 24, 18, 14); g.fillStyle(0xff8787, 1); g.fillEllipse(0, 28, 10, 6); }
        else { g.lineStyle(2.5, 0x3a2412, 1); g.beginPath(); g.arc(0, 18, 8, 0.2, Math.PI - 0.2, false); g.strokePath(); }
    }

    global.PedniaHeladeriaArte = {
        SABORES: SABORES, ANIMALES: ANIMALES, NO_COMESTIBLES: NO_COMESTIBLES, SIROPES: SIROPES,
        glow: glow, pieza: pieza, sombra: sombra, claveBola: claveBola,
        helado: helado, copo: copo, hielo: hielo, cuchara: cuchara, manivela: manivela, puertaCong: puertaCong,
        noComestible: noComestible, animal: animal, animalImagen: animalImagen, animalListo: animalListo, AN_ARCHIVOS: AN_ARCHIVOS
    };
})(typeof window !== 'undefined' ? window : this);
