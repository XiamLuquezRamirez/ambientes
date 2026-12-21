/**
 * PedniaHeladeriaDiseno — arte del diseñador para "La heladería del mar" (¿Con qué sentido sentimos el helado?, 3-4 años).
 *
 * Carga los SVG de img/diseno/ y los pone al servicio de heladeria.js SIN tocar la mecánica:
 *   • fondo.svg (1280×800): la playa con el camión de helados, la copa-cono y el mar. Se adapta a cualquier
 *     pantalla en modo "cubrir" (marco: k, ox, oy, sx(), sy()). Las dos palmeras vienen aparte (tronco + hojas) para mecerse.
 *   • sol, cono, cono_helado, bola_*, manzana, galleta, cereza, gota(+sabores): 500×500 con el dibujo centrado y mucho aire.
 *     BB guarda el recuadro REAL del dibujo (medido por píxeles) para dimensionar y anclar: imagen(scene, nombre, tam).
 *   • Ambiente animado (sol que pulsa y gira sus rayos, palmeras, destellos en el mar).
 * Si un SVG no carga, esa pieza simplemente no se muestra (imagen() devuelve una imagen invisible): el juego sigue.
 * Rutas relativas al index.html (el sitio vive en una subcarpeta).
 */
(function (global) {
    'use strict';

    var PRE = 'img/diseno/';
    var P = 'hd:';
    var FW = 1280;
    var FH = 800;

    /** Recuadro real del dibujo dentro del lienzo 500×500: [x0, y0, x1, y1] (medido por alfa). */
    var BB = {
        sol: [129, 129, 370, 370],
        cono: [149, 101, 350, 398],
        cono_helado: [162, 48, 337, 451],
        bola_fresa: [93, 99, 406, 400],
        bola_choco: [93, 99, 406, 400],
        bola_limon: [93, 99, 406, 400],
        bola_menta: [93, 99, 406, 400],
        bola_ron: [93, 99, 406, 400],
        manzana: [126, 106, 373, 393],
        galleta: [116, 116, 383, 383],
        cereza: [169, 107, 330, 392],
        gota_fresa: [175, 84, 324, 416],
        gota_choco: [175, 84, 324, 416],
        gota_limon: [175, 84, 324, 416]
    };

    /** Piezas sueltas: archivo y lado (px) al que se rasteriza el lienzo 500×500. */
    var PIEZAS = {
        sol: ['sol', 320],
        cono: ['cono', 400],
        cono_helado: ['cono_helado', 420],
        bola_fresa: ['bola_fresa', 400],
        bola_choco: ['bola_choco', 400],
        bola_limon: ['bola_limon', 400],
        bola_menta: ['bola_menta', 400],
        bola_ron: ['bola_ron', 400],
        manzana: ['manzana', 320],
        galleta: ['galleta', 320],
        cereza: ['cereza', 256],
        gota_fresa: ['gota', 256],
        gota_choco: ['gota_choco', 256],
        gota_limon: ['gota_limon', 256]
    };

    /** Las palmeras recortan una caja del fondo: [x, y, ancho, alto] en unidades del dibujo; base del tronco y copa. */
    var PALMAS = {
        der: { caja: [1030, 90, 250, 425], base: [1228, 489], copa: [1165, 210] },
        izq: { caja: [60, 150, 270, 440], base: [123, 564], copa: [188, 274] }
    };

    /** Color de cada sabor para charcos y gotas (los del propio dibujo). */
    var COLOR = { fresa: 0xf68e97, choco: 0x6c280b, limon: 0xf6d45b, menta: 0x7fd8a6 };

    var D = { BB: BB, COLOR: COLOR };

    function quieto() {
        var d = global.document;
        return !!((global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches) ||
            (d && d.body && d.body.classList.contains('sin-animaciones')));
    }

    /* ── Carga ─────────────────────────────────────────────────── */

    /** En preload() de la escena: encola todos los SVG (14 piezas + fondo + 4 palmeras: lejos del tope de ~32). */
    D.cargar = function (scene) {
        var w = global.innerWidth || 1280;
        var h = global.innerHeight || 800;
        var ts = Math.min(1.75, Math.max(1, w / FW, h / FH));
        function enc(clave, archivo, ancho, alto) {
            if (scene.textures.exists(P + clave)) return;
            scene.load.svg(P + clave, PRE + archivo + '.svg', { width: Math.round(ancho), height: Math.round(alto) });
        }
        enc('fondo', 'fondo', FW * ts, FH * ts);
        ['der', 'izq'].forEach(function (n) {
            var c = PALMAS[n].caja;
            enc('palma_' + n + '_tronco', 'palma_' + n + '_tronco', c[2] * ts, c[3] * ts);
            enc('palma_' + n + '_hojas', 'palma_' + n + '_hojas', c[2] * ts, c[3] * ts);
        });
        Object.keys(PIEZAS).forEach(function (n) { enc(n, PIEZAS[n][0], PIEZAS[n][1], PIEZAS[n][1]); });
    };

    D.hay = function (scene, nombre) { return scene.textures.exists(P + nombre); };

    /* ── Marco del fondo ───────────────────────────────────────── */

    /**
     * El fondo se escala en modo "cubrir". Si sobra altura, se recorta más cielo que arena (la arena es donde
     * viven las burbujas de los sentidos), pero nunca más de 90 unidades por abajo.
     */
    D.marco = function (scene) {
        var w = scene.scale.width;
        var h = scene.scale.height;
        var k = Math.max(w / FW, h / FH);
        var sobra = Math.max(0, FH - h / k);
        var abajo = Math.min(sobra * 0.5, 90);
        var arriba = sobra - abajo;
        var ox = (w - FW * k) / 2;
        var oy = -arriba * k;
        return {
            k: k, ox: ox, oy: oy,
            sx: function (x) { return ox + x * k; },
            sy: function (y) { return oy + y * k; }
        };
    };

    /* ── Piezas ────────────────────────────────────────────────── */

    /**
     * Imagen del diseñador. `tam` = lado mayor del dibujo REAL en px (no del lienzo 500×500).
     * ancla 'centro' (por defecto): la posición es el centro del dibujo; 'base': el borde inferior del dibujo.
     */
    D.imagen = function (scene, nombre, tam, ancla) {
        var bb = BB[nombre];
        var im = scene.add.image(0, 0, P + nombre);
        var u = tam / Math.max(bb[2] - bb[0], bb[3] - bb[1]);
        im.setOrigin((bb[0] + bb[2]) / 1000, (ancla === 'base' ? bb[3] : (bb[1] + bb[3]) / 2) / 500);
        im.setScale(u * 500 / im.width);
        im.u = u;
        if (!D.hay(scene, nombre)) im.setVisible(false);
        return im;
    };

    /** Reescala una imagen de D.imagen() a un nuevo `tam` (al cambiar el tamaño de la pantalla). */
    D.escalar = function (im, nombre, tam) {
        var bb = BB[nombre];
        im.u = tam / Math.max(bb[2] - bb[0], bb[3] - bb[1]);
        im.setScale(im.u * 500 / im.width);
        return im;
    };

    D.ancho = function (nombre, tam) {
        var bb = BB[nombre];
        return tam * (bb[2] - bb[0]) / Math.max(bb[2] - bb[0], bb[3] - bb[1]);
    };

    D.alto = function (nombre, tam) {
        var bb = BB[nombre];
        return tam * (bb[3] - bb[1]) / Math.max(bb[2] - bb[0], bb[3] - bb[1]);
    };

    /** Rayos del sol (el sol del diseñador es un disco sin rayos): 12 rayos naranja del mismo tono, aro exterior #ffa700. */
    D.rayos = function (scene) {
        var clave = P + 'rayos';
        if (scene.textures.exists(clave)) return clave;
        var t = 320;
        var cv = scene.textures.createCanvas(clave, t, t);
        var c = cv.getContext();
        c.translate(t / 2, t / 2);
        c.fillStyle = '#ffa700';
        for (var i = 0; i < 12; i++) {
            c.save();
            c.rotate(i * Math.PI / 6);
            c.beginPath();
            c.moveTo(-17, -t * 0.29);
            c.lineTo(17, -t * 0.29);
            c.lineTo(8, -t * 0.485);
            c.quadraticCurveTo(0, -t * 0.5, -8, -t * 0.485);
            c.closePath();
            c.fill();
            c.restore();
        }
        cv.refresh();
        return clave;
    };

    /* ── Ambiente animado ──────────────────────────────────────── */

    /**
     * Crea (una vez) el sol, las palmeras y los destellos del mar. Después, D.ubicar() los acomoda y D.actualizar() los anima.
     */
    D.montar = function (scene) {
        if (scene.hd) return scene.hd;
        var hd = scene.hd = { palmas: {}, brillos: [] };

        // Sol en el cielo libre a la derecha del megáfono: halo, rayos que giran lento y disco que late.
        hd.solCont = scene.add.container(0, 0).setDepth(-29);
        hd.halo = scene.add.circle(0, 0, 70, 0xfff3bf, 0.32);
        hd.rayos = scene.add.image(0, 0, D.rayos(scene));
        hd.disco = D.imagen(scene, 'sol', 100);
        hd.solCont.add([hd.halo, hd.rayos, hd.disco]);

        // Palmeras: el tronco se mece desde la base y las hojas, un poco más, desde la copa.
        ['der', 'izq'].forEach(function (n) {
            if (!D.hay(scene, 'palma_' + n + '_tronco') || !D.hay(scene, 'palma_' + n + '_hojas')) return;
            var cont = scene.add.container(0, 0).setDepth(-29);
            var tronco = scene.add.image(0, 0, P + 'palma_' + n + '_tronco').setOrigin(0);
            var copa = scene.add.container(0, 0);
            var hojas = scene.add.image(0, 0, P + 'palma_' + n + '_hojas').setOrigin(0);
            copa.add(hojas);
            cont.add([tronco, copa]);
            hd.palmas[n] = { cont: cont, tronco: tronco, copa: copa, hojas: hojas, fase: n === 'der' ? 0 : 2.1 };
        });

        // Destellos en el mar, a ambos lados del camión (detrás de las palmeras).
        var zonas = [[10, 380, 305, 415], [880, 1270, 305, 415]];
        for (var i = 0; i < 16; i++) {
            var z = zonas[i % 2];
            var s = scene.add.image(0, 0, global.PedniaArte.textura(scene, 'chispa', 64)).setDepth(-30).setAlpha(0);
            s.dx = z[0] + Math.random() * (z[1] - z[0]);
            s.dy = z[2] + Math.random() * (z[3] - z[2]);
            s.per = 2200 + Math.random() * 2600;
            s.fase = Math.random() * 6000;
            s.tam = 7 + Math.random() * 7;
            hd.brillos.push(s);
        }
        return hd;
    };

    D.ubicar = function (scene, F) {
        var hd = scene.hd;
        if (!hd) return;
        var k = F.k;
        hd.solCont.setPosition(F.sx(862), F.sy(160));
        hd.halo.setRadius(66 * k);
        hd.rayos.setDisplaySize(150 * k, 150 * k);
        hd.disco.setScale(100 * k / (BB.sol[2] - BB.sol[0]) * 500 / hd.disco.width);
        Object.keys(hd.palmas).forEach(function (n) {
            var p = hd.palmas[n];
            var def = PALMAS[n];
            var c = def.caja;
            p.cont.setPosition(F.sx(def.base[0]), F.sy(def.base[1]));
            p.tronco.setPosition((c[0] - def.base[0]) * k, (c[1] - def.base[1]) * k).setDisplaySize(c[2] * k, c[3] * k);
            p.copa.setPosition((def.copa[0] - def.base[0]) * k, (def.copa[1] - def.base[1]) * k);
            p.hojas.setPosition((c[0] - def.copa[0]) * k, (c[1] - def.copa[1]) * k).setDisplaySize(c[2] * k, c[3] * k);
        });
        hd.brillos.forEach(function (s) {
            s.setPosition(F.sx(s.dx), F.sy(s.dy)).setDisplaySize(s.tam * k, s.tam * k);
        });
    };

    D.actualizar = function (scene, time) {
        var hd = scene.hd;
        if (!hd) return;
        var q = quieto();
        var t = time / 1000;
        hd.rayos.angle = q ? 0 : t * 5;
        var lat = q ? 0 : Math.sin(t * 1.8);
        hd.solCont.setScale(1 + lat * 0.035);
        hd.halo.setAlpha(0.3 + lat * 0.1);
        Object.keys(hd.palmas).forEach(function (n) {
            var p = hd.palmas[n];
            p.cont.angle = q ? 0 : Math.sin(t * 0.9 + p.fase) * 0.7;
            p.copa.angle = q ? 0 : Math.sin(t * 1.3 + p.fase + 1) * 1.8;
        });
        hd.brillos.forEach(function (s) {
            if (q) { s.setAlpha(0); return; }
            var f = ((time + s.fase) % s.per) / s.per;
            var v = Math.sin(f * Math.PI);
            s.setAlpha(v * v * v * 0.9);
            s.angle = f * 90;
        });
    };

    global.PedniaHeladeriaDiseno = D;
})(typeof window !== 'undefined' ? window : this);
