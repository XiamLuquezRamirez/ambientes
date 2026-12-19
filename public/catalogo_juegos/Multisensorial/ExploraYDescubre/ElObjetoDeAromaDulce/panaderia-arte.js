/**
 * PedniaPanaderiaArte — arte de «La panadería del aroma».
 * Las piezas son los SVG del diseñador (img/diseno/); aquí solo se cargan, se anclan por su base y se arma el pastel por etapas.
 * Lo único dibujado en código son los animalitos clientes, las velas y la rebanada (no hay arte del diseñador para ellos).
 */
(function (global) {
    'use strict';

    var BASE = 'img/diseno/', VER = '?v=20261216a';

    // clave → [archivo, ancho, alto de la textura]
    var LISTA = {
        fondo: ['fondo', 1920, 1080],
        harina: ['bolsa_harina', 500, 500], huevo: ['huevo', 500, 500], leche: ['leche', 500, 500],
        tazon: ['tazon_cuerpo', 500, 500], monton: ['monton', 500, 500], cuchara: ['cuchara', 500, 500],
        fosforo: ['fosforo', 500, 500], fosforoOn: ['fosforo_encendido', 500, 500], nariz: ['nariz', 500, 500],
        liso: ['pastel_liso', 500, 500], fresas: ['pastel_fresas', 500, 500], arandanos: ['pastel_fresas_arandanos', 500, 500], todo: ['pastel_todo', 500, 500],
        adFresa: ['fresa_crema', 500, 500], adArandano: ['arandanos', 500, 500], adCoco: ['coco', 500, 500],
        tapPastel: ['pastel_tapado', 500, 500], tapPan: ['pan_tapado', 500, 500], tapSanduche: ['sanduches_tapados', 500, 500]
    };

    // Caja visible de cada dibujo dentro de su lienzo de 500×500: [x0, y0, x1, y1].
    var CAJA = {
        harina: [141, 64, 358, 435], huevo: [40, 57, 456, 442], leche: [97, 63, 402, 436],
        tazon: [70, 179, 450, 416], monton: [89, 143, 420, 293], cuchara: [212, 52, 288, 466],
        fosforo: [204, 38, 249, 464], fosforoOn: [28, 68, 481, 434], nariz: [128, 53, 380, 438],
        liso: [4, 165, 496, 386], fresas: [2, 196, 494, 440], arandanos: [4, 127, 495, 372], todo: [4, 127, 495, 372],
        adFresa: [51, 235, 453, 377], adArandano: [57, 244, 459, 382], adCoco: [51, 221, 453, 359],
        tapPastel: [4, 54, 495, 413], tapPan: [6, 60, 498, 419], tapSanduche: [18, 73, 489, 409]
    };

    var ETAPAS = ['liso', 'fresas', 'arandanos', 'todo'];   // el pastel crece con cada adorno
    var ADORNOS = [
        { id: 'adFresa', nombre: 'las fresas con crema' },
        { id: 'adArandano', nombre: 'los arándanos' },
        { id: 'adCoco', nombre: 'el coco' }
    ];
    var INGREDIENTES = ['harina', 'huevo', 'leche'];
    var NOMBRES = { harina: 'la harina', huevo: 'el huevo', leche: 'la leche' };
    var NO_DULCES = ['tapPan', 'tapSanduche'];
    var AROMA = 0xff6b8a;

    var ANIMALES = [
        { id: 'pollito', cara: 0xffe066, orejas: 0xffe066, hocico: 0xff922b, nariz: 0xff922b, pico: true },
        { id: 'pato', cara: 0xffe066, orejas: 0xffe066, hocico: 0xff922b, nariz: 0xff922b, pico: true },
        { id: 'gallo', cara: 0xf4f1ee, orejas: 0xf4f1ee, hocico: 0xff922b, nariz: 0xff922b, pico: true },
        { id: 'rana', cara: 0x69db7c, orejas: 0x69db7c, hocico: 0xb2f2bb, nariz: 0x2f9e44 },
        { id: 'vaca', cara: 0xf8f9fa, orejas: 0x343a40, hocico: 0xffc9d7, nariz: 0xf06595 },
        { id: 'caballo', cara: 0xc98a4a, orejas: 0xc98a4a, hocico: 0xf5d9b0, nariz: 0x3a2412 }
    ];


    /* ── Animalitos del proyecto (SVG ya diseñados, los mismos de los otros juegos de Multisensorial) ───── */

    var AN_IDS = ['pollito', 'pato', 'gallo', 'rana', 'vaca', 'caballo'];
    var AN_ARCHIVOS = AN_IDS.map(function (id) { return ['an_' + id, 'an_' + id + '.svg', 256, 256]; });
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

    /* ── Carga ────────────────────────────────────────────────── */

    function cargar(scene) {
        Object.keys(LISTA).forEach(function (k) {
            var d = LISTA[k], clave = 'pn_' + k;
            if (!scene.textures.exists(clave)) scene.load.svg(clave, BASE + d[0] + '.svg' + VER, { width: d[1], height: d[2] });
        });
        AN_ARCHIVOS.forEach(function (a) { if (!scene.textures.exists(a[0])) scene.load.svg(a[0], BASE + a[1] + VER, { width: a[2], height: a[3] }); });
    }

    function tiene(scene, k) { return scene.textures.exists('pn_' + k); }

    /** Origen que deja el pie (base) o el centro de la caja visible sobre la posición del objeto. */
    function origen(k, modo) {
        var c = CAJA[k];
        return { x: (c[0] + c[2]) / 2 / 500, y: modo === 'centro' ? (c[1] + c[3]) / 2 / 500 : c[3] / 500 };
    }

    /** Imagen anclada por su base (o centro) y escalada para que la caja visible mida `tam` px de alto (o de ancho si `ancho`). `.e` guarda la escala final. */
    function imagen(scene, k, x, y, tam, prof, modo, ancho) {
        var c = CAJA[k], o = origen(k, modo), e = ancho ? tam / (c[2] - c[0]) : tam / (c[3] - c[1]);
        var im = scene.add.image(x, y, 'pn_' + k).setOrigin(o.x, o.y).setScale(e).setDepth(prof || 12);
        im.e = e; im.clave = k;
        return im;
    }

    /** Sombra de contacto sobre el mostrador: sigue al objeto en x, se queda en la línea de apoyo y se desvanece si el objeto se levanta. Se borra sola con el objeto. */
    function sombra(scene, obj) {
        var e = scene.add.ellipse(0, 0, 10, 10, 0x3a1810, 1).setAlpha(0);
        var f = function () {
            if (!obj.active || !e.active) { scene.events.off('update', f); if (e.active) e.destroy(); return; }
            var b = obj.getBounds(), base = scene.m().mesaY, w = Math.max(10, b.width * 0.92);
            var k = Math.max(0, Math.min(1, 1 - Math.abs(base - b.bottom) / (w * 0.7)));
            e.setPosition(b.centerX, base).setSize(w, w * 0.14).setDisplaySize(w, w * 0.14).setDepth((obj.depth || 12) - 0.5).setVisible(obj.visible).setAlpha(0.3 * k * (obj.alpha === undefined ? 1 : obj.alpha));
        };
        scene.events.on('update', f);
        return obj;
    }

    /** Escala (para una imagen de 500×500) que da `alto` px a la caja visible de `k`. */
    function escalaAlto(k, alto) { var c = CAJA[k]; return alto / (c[3] - c[1]); }
    function escalaAncho(k, ancho) { var c = CAJA[k]; return ancho / (c[2] - c[0]); }

    /** Pastel armado por etapas, centrado sobre la base del plato. Su escala convierte el lienzo de 500 en px (ancho del plato = `ancho`). */
    function pastel(scene, x, y, ancho, prof) {
        var c = scene.add.container(x, y).setDepth(prof || 12), o = origen('liso');
        var im = scene.add.image(0, 0, 'pn_liso').setOrigin(o.x, o.y);
        c.add(im); c.img = im; c.etapa = 0;
        c.setScale(ancho / (CAJA.liso[2] - CAJA.liso[0]));
        c.poner = function (n) {
            c.etapa = Math.max(0, Math.min(ETAPAS.length - 1, n));
            var k = ETAPAS[c.etapa], q = origen(k);
            im.setTexture('pn_' + k).setOrigin(q.x, q.y);
        };
        return c;
    }

    /* ── Brillo y piezas de apoyo ─────────────────────────────── */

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

    /** Rebanada de pastel (con los colores del pastel del diseño). */
    function rebanada(g) {
        g.fillStyle(0xe58f8f, 1); g.fillTriangle(-26, 18, 26, 18, 0, -26);
        g.fillStyle(0xfcd1be, 1); g.fillTriangle(-20, 10, 20, 10, 0, -20);
        g.fillStyle(0xe58f8f, 1); g.fillTriangle(-20, 2, 20, 2, 10, -4);
        g.fillStyle(0xbc354c, 1); g.fillTriangle(-20, -2, 20, -2, 0, -20);
        g.fillStyle(0xff4d6d, 1); g.fillCircle(0, -16, 5);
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

    global.PedniaPanaderiaArte = {
        LISTA: LISTA, CAJA: CAJA, ETAPAS: ETAPAS, ADORNOS: ADORNOS, ANIMALES: ANIMALES, INGREDIENTES: INGREDIENTES, NOMBRES: NOMBRES,
        NO_DULCES: NO_DULCES, AROMA: AROMA,
        cargar: cargar, tiene: tiene, origen: origen, imagen: imagen, sombra: sombra, escalaAlto: escalaAlto, escalaAncho: escalaAncho,
        pastel: pastel, glow: glow, pieza: pieza, rebanada: rebanada, animal: animal, animalImagen: animalImagen, animalListo: animalListo
    };
})(typeof window !== 'undefined' ? window : this);
