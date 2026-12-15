/**
 * PedniaHeladeriaDiseno — arte del diseñador para «La heladería retro» (Conectando el helado — Gusto, 5-6 años).
 *
 * Carga los SVG de img/diseno/ y los pone al servicio de heladeria.js SIN tocar la mecánica:
 *   • fondo.svg (1280×800): la heladería (barra naranja, vitrina con los botes y cinco banquetas rojas). Se adapta a cualquier
 *     pantalla en modo «cubrir» (marco: k, ox, oy, sx(), sy()); si sobra altura se recorta cielo (techo), no las banquetas.
 *   • tiquete, plato, cereza, cono, cono_fresa_vainilla, bola_*, cuchara_*: lienzos 500×500 con el dibujo centrado y mucho aire.
 *     BB guarda el recuadro REAL del dibujo (medido por píxeles) para dimensionar y anclar: imagen(scene, nombre, tam).
 *   • Ambiente animado: destellos y un reflejo que recorre el cristal de la vitrina.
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
        tiquete: [91, 15, 407, 483],
        plato: [45, 149, 454, 350],
        cereza: [183, 93, 344, 378],
        cono: [149, 125, 350, 421],
        cono_fresa_vainilla: [168, 19, 331, 484],
        bola_fresa: [93, 123, 406, 423],
        bola_limon: [88, 99, 401, 400],
        bola_choco: [93, 99, 406, 400],
        bola_menta: [93, 123, 406, 423],
        cuchara_fresa: [27, 165, 472, 334],
        cuchara_limon: [27, 165, 472, 334],
        cuchara_choco: [27, 165, 472, 334],
        cuchara_menta: [27, 165, 472, 334]
    };

    /** Lado (px) al que se rasteriza cada lienzo 500×500. */
    var LADO = {
        tiquete: 512, plato: 400, cereza: 256, cono: 400, cono_fresa_vainilla: 512,
        bola_fresa: 400, bola_limon: 400, bola_choco: 400, bola_menta: 400,
        cuchara_fresa: 320, cuchara_limon: 320, cuchara_choco: 320, cuchara_menta: 320
    };

    /** Botes de la vitrina de donde se sacan las bolas (centros medidos en el dibujo 1280×800). */
    var BOTES = { limon: [140, 585], choco: [220, 585], fresa: [298, 585], menta: [375, 585] };
    /** Banquetas: centros x del asiento y y de la tapa. */
    var BANQUETAS = [233, 443, 652, 862, 1071];
    var ASIENTO_Y = 710;
    var BARRA_Y = 471;          // borde superior de la barra naranja (la barra mide 25 de alto)

    var D = { BB: BB, BOTES: BOTES, BANQUETAS: BANQUETAS, ASIENTO_Y: ASIENTO_Y, BARRA_Y: BARRA_Y };

    function quieto() {
        var d = global.document;
        return !!((global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches) ||
            (d && d.body && d.body.classList.contains('sin-animaciones')));
    }
    D.quieto = quieto;

    /* ── Carga ─────────────────────────────────────────────────── */

    /** En preload() de la escena: encola el fondo y las 13 piezas (lejos del tope de ~32 archivos). */
    D.cargar = function (scene) {
        var w = global.innerWidth || 1280;
        var h = global.innerHeight || 800;
        var ts = Math.min(1.75, Math.max(1, w / FW, h / FH));
        function enc(clave, ancho, alto) {
            if (scene.textures.exists(P + clave)) return;
            scene.load.svg(P + clave, PRE + clave + '.svg', { width: Math.round(ancho), height: Math.round(alto) });
        }
        enc('fondo', FW * ts, FH * ts);
        Object.keys(LADO).forEach(function (n) { enc(n, LADO[n], LADO[n]); });
    };

    D.hay = function (scene, nombre) { return scene.textures.exists(P + nombre); };

    /* ── Marco del fondo ───────────────────────────────────────── */

    /**
     * El fondo se escala en modo «cubrir». Si sobra altura se recorta casi todo por arriba (techo y toldo): abajo están
     * las banquetas de los clientes, que no pueden quedar cortadas (como mucho 24 unidades).
     */
    D.marco = function (scene) {
        var w = scene.scale.width;
        var h = scene.scale.height;
        var k = Math.max(w / FW, h / FH);
        var sobra = Math.max(0, FH - h / k);
        var abajo = Math.min(sobra * 0.15, 24);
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
     * ancla: 'centro' (por defecto), 'base' (borde inferior del dibujo) o 'arriba' (borde superior); en x siempre el centro.
     */
    D.imagen = function (scene, nombre, tam, ancla) {
        var bb = BB[nombre];
        var im = scene.add.image(0, 0, P + nombre);
        var oy = ancla === 'base' ? bb[3] : (ancla === 'arriba' ? bb[1] : (bb[1] + bb[3]) / 2);
        im.setOrigin((bb[0] + bb[2]) / 1000, oy / 500);
        D.escalar(im, nombre, tam);
        if (!D.hay(scene, nombre)) im.setVisible(false);
        return im;
    };

    /** Reescala una imagen de D.imagen() a un nuevo `tam`. */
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

    /* ── Ambiente animado ──────────────────────────────────────── */

    /** Crea (una vez) los destellos del cristal y el reflejo que lo recorre. */
    D.montar = function (scene) {
        if (scene.hd) return scene.hd;
        var hd = scene.hd = { brillos: [], reflejo: scene.add.graphics().setDepth(2.5) };
        for (var i = 0; i < 14; i++) {
            var s = scene.add.image(0, 0, global.PedniaArte.textura(scene, 'chispa', 64)).setDepth(2.6).setAlpha(0);
            s.dx = 60 + Math.random() * 1160;
            s.dy = 530 + Math.random() * 84;
            s.per = 2400 + Math.random() * 2800;
            s.fase = Math.random() * 6000;
            s.tam = 9 + Math.random() * 9;
            hd.brillos.push(s);
        }
        return hd;
    };

    D.ubicar = function (scene, F) {
        var hd = scene.hd;
        if (!hd) return;
        hd.F = F;
        hd.brillos.forEach(function (s) { s.setPosition(F.sx(s.dx), F.sy(s.dy)).setDisplaySize(s.tam * F.k, s.tam * F.k); });
    };

    D.actualizar = function (scene, time) {
        var hd = scene.hd;
        if (!hd || !hd.F) return;
        var F = hd.F;
        var q = quieto();
        hd.brillos.forEach(function (s) {
            if (q) { s.setAlpha(0); return; }
            var f = ((time + s.fase) % s.per) / s.per;
            var v = Math.sin(f * Math.PI);
            s.setAlpha(v * v * v * 0.9);
            s.angle = f * 90;
        });
        // Reflejo oblicuo que cruza el cristal de la vitrina cada ~8 s.
        var g = hd.reflejo;
        g.clear();
        if (q) return;
        var ciclo = (time % 8000) / 8000;
        if (ciclo > 0.45) return;
        var x = 40 + (ciclo / 0.45) * 1200;
        var a = Math.sin((ciclo / 0.45) * Math.PI) * 0.22;
        g.fillStyle(0xffffff, a);
        g.beginPath();
        g.moveTo(F.sx(x), F.sy(527));
        g.lineTo(F.sx(x + 46), F.sy(527));
        g.lineTo(F.sx(x + 16), F.sy(614));
        g.lineTo(F.sx(x - 30), F.sy(614));
        g.closePath();
        g.fillPath();
    };

    global.PedniaHeladeriaDiseno = D;
})(typeof window !== 'undefined' ? window : this);
