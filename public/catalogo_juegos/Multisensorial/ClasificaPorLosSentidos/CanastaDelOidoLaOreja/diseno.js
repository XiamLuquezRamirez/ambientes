/**
 * Arte del diseñador para «Canasta del Oído (La Oreja)»: fondo del lago con colinas, canasto de mimbre y oreja.
 * Los SVG están en img/diseno/. Si una pieza no carga, simplemente no se muestra (no hay dibujo de reemplazo).
 *
 *   D.cargar(scene)                  encola los SVG (llamar en preload)
 *   D.hay(scene, nombre)             ¿cargó la pieza?
 *   D.marco(scene)                   encuadre «cubrir» del fondo 1280×720: { k, ox, oy, sx(x), sy(y) } (unidades del dibujo → píxeles)
 *   D.imagen(scene, nombre, ancho, ancla)        imagen cuyo cuerpo visible mide `ancho` px; ancla 'centro' | 'base' | 'arriba'
 *   D.imagenAlto(scene, nombre, alto, ancla)     igual, medido por la altura del cuerpo visible
 */
(function (global) {
    'use strict';

    /** vb = viewBox del SVG; px = tamaño al que se rasteriza; bb = caja real de lo dibujado (en unidades del viewBox). */
    var PIEZAS = {
        fondo: { src: 'img/diseno/fondo.svg', px: [1600, 900] },
        canasto: { src: 'img/diseno/canasto.svg', vb: [500, 363.75], px: [750, 546], bb: [25, 40, 474, 323] },
        oreja: { src: 'img/diseno/oreja.svg', vb: [317.72, 500], px: [476, 750], bb: [22, 25, 295, 474] }
    };

    var D = { PIEZAS: PIEZAS };

    function clave(n) { return 'oi:' + n; }

    D.cargar = function (scene) {
        Object.keys(PIEZAS).forEach(function (n) {
            if (scene.textures.exists(clave(n))) return;
            scene.load.svg(clave(n), PIEZAS[n].src, { width: PIEZAS[n].px[0], height: PIEZAS[n].px[1] });
        });
    };

    D.hay = function (scene, n) { return scene.textures.exists(clave(n)); };

    /** Cubre la pantalla con el fondo (lados centrados); si sobra alto, lo que se recorta es sobre todo el cielo. */
    D.marco = function (scene) {
        var W = scene.scale.width, H = scene.scale.height;
        var k = Math.max(W / 1280, H / 720);
        var sobra = 720 * k - H;
        var abajo = Math.min(sobra, 30 * k);
        var ox = (W - 1280 * k) / 2;
        var oy = -(sobra - abajo);
        return { k: k, ox: ox, oy: oy, W: W, H: H, sx: function (x) { return ox + x * k; }, sy: function (y) { return oy + y * k; } };
    };

    function crear(scene, n, medida, ancla, porAlto) {
        var p = PIEZAS[n];
        if (!D.hay(scene, n) || !p || !p.bb) return scene.add.image(0, 0, '__DEFAULT').setVisible(false);
        var img = scene.add.image(0, 0, clave(n));
        var f = p.px[0] / p.vb[0];
        var b = p.bb;
        var ancho = (b[2] - b[0]) * f, alto = (b[3] - b[1]) * f;
        var esc = porAlto ? medida / alto : medida / ancho;
        var cx = (b[0] + b[2]) / 2 * f;
        var cy = ancla === 'base' ? b[3] * f : (ancla === 'arriba' ? b[1] * f : (b[1] + b[3]) / 2 * f);
        img.setOrigin(cx / img.width, cy / img.height).setScale(esc * (p.px[0] / img.width));
        return img;
    }

    D.imagen = function (scene, n, ancho, ancla) { return crear(scene, n, ancho, ancla, false); };
    D.imagenAlto = function (scene, n, alto, ancla) { return crear(scene, n, alto, ancla, true); };

    global.PedniaCanastaOidoDiseno = D;
})(typeof window !== 'undefined' ? window : this);
