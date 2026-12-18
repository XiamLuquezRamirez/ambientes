/**
 * PedniaTallerDiseno — arte del diseñador para «El objeto musical ruidoso» (3-4 años): tambor, maraca,
 * guacharaca, claves y piedras. Los SVG viven en img/diseno/ (todos 500×500). Si una pieza no carga no se
 * muestra (no hay dibujo de reemplazo). El escenario (patio, banco, tarima) sigue siendo el de taller-arte.js.
 *
 *   D.cargar(scene)               encola los SVG (llamar en precargar)
 *   D.hay(scene, nombre)          ¿cargó la pieza?
 *   D.img(scene, nombre, k, ancla)  imagen a `k` px por unidad del dibujo. ancla: 'centro' | 'base' | 'arriba' | { x, y }
 *                                 ({x,y} = punto en unidades del viewBox 500×500 de ese SVG; es el origen de la imagen)
 *   D.pintura(scene, nombre, ancla, k)  capa de pintura recortada a la silueta de la pieza: { img, pintar(fn), borrar() }
 *   D.guacharaca(scene, k, lado)  caña «sin tallar»: { img, surcos:[fracción y], revelar(hechos[]) } (ver abajo)
 *
 * Medidas (unidades del dibujo): bb = caja real de lo dibujado [x0, y0, x1, y1], medida sobre el SVG rasterizado.
 */
(function (global) {
    'use strict';

    var F = 1.6;   // píxeles de textura por unidad del dibujo (500 → 800)
    var PIEZAS = {
        tambor_completo: { bb: [158.5, 57, 408.5, 453.5] },
        tambor_abierto: { bb: [144.5, 70, 391.5, 464.5] },
        tambor_parche: { bb: [158.5, 243.5, 408.5, 282] },
        maraca_abierta: { bb: [162.5, 160.5, 308, 339.5] },
        maraca_palo: { bb: [237, 135.5, 291.5, 440] },
        guacharaca: { bb: [207, 38, 289.5, 450] },
        guacharaca_palo: { bb: [134.5, 121, 393, 354] },
        clave1: { bb: [212.5, 34.5, 250, 471] },
        clave2: { bb: [231, 34.5, 269, 471] },
        piedras: { bb: [128, 193, 364.5, 312.5] },
        recipiente_piedras: { bb: [82, 121, 386, 473], boca: [234, 148, 112, 21] }   // boca = centro x, y y semiejes (rx, ry) del montón de piedras
    };
    var D = { PIEZAS: PIEZAS, F: F };

    function clave(n) { return 'tl:' + n; }

    D.cargar = function (scene) {
        D.cargarFondo(scene);
        Object.keys(PIEZAS).forEach(function (n) {
            if (scene.textures.exists(clave(n))) return;
            scene.load.svg(clave(n), 'img/diseno/' + n + '.svg', { width: 500 * F, height: 500 * F });
        });
    };

    /** Fondo del diseñador (1280×720). Se rasteriza a 1920×1080: sobra para pantallas grandes sin pesar demasiado. */
    D.cargarFondo = function (scene) {
        if (scene.textures.exists('tl:fondo')) return;
        scene.load.svg('tl:fondo', 'img/diseno/fondo.svg', { width: 1920, height: 1080 });
    };
    D.hayFondo = function (scene) { return scene.textures.exists('tl:fondo'); };
    D.fondoImg = function (scene) { return D.hayFondo(scene) ? scene.textures.get('tl:fondo').getSourceImage() : null; };

    D.hay = function (scene, n) { return !!PIEZAS[n] && scene.textures.exists(clave(n)); };

    /** Punto de anclaje en unidades del viewBox. */
    function punto(n, ancla) {
        var b = PIEZAS[n].bb;
        if (ancla && typeof ancla === 'object') return { x: ancla.x, y: ancla.y };
        var cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
        if (ancla === 'base') return { x: cx, y: b[3] };
        if (ancla === 'arriba') return { x: cx, y: b[1] };
        return { x: cx, y: cy };
    }

    /** Imagen con el origen en `ancla` y escala `k` (px por unidad del dibujo). Sin textura: invisible. */
    D.img = function (scene, n, k, ancla) {
        if (!D.hay(scene, n)) return scene.add.image(0, 0, '__DEFAULT').setVisible(false);
        var p = punto(n, ancla), img = scene.add.image(0, 0, clave(n));
        img.setOrigin(p.x * F / img.width, p.y * F / img.height).setScale(k / F);
        return img;
    };

    /** Copia recortada a la caja visible de la pieza en un lienzo (null si no cargó o el navegador no deja leerla). */
    function recorte(scene, n) {
        if (!D.hay(scene, n)) return null;
        var b = PIEZAS[n].bb, w = Math.ceil((b[2] - b[0]) * F), h = Math.ceil((b[3] - b[1]) * F);
        var cv = global.document.createElement('canvas'); cv.width = w; cv.height = h;
        try { cv.getContext('2d').drawImage(scene.textures.get(clave(n)).getSourceImage(), b[0] * F, b[1] * F, w, h, 0, 0, w, h); } catch (e) { return null; }
        return cv;
    }

    /**
     * Capa de pintura sobre una pieza: un lienzo del tamaño de la caja de la pieza, alineado con ella, donde
     * `pintar(fn)` ejecuta fn(ctx, F, b) (coordenadas en píxeles de textura desde la esquina de la caja) y deja
     * solo lo que cae sobre la silueta de la pieza. Se pinta encima de la misma imagen: la madera sigue a la vista.
     */
    D.pintura = function (scene, n, ancla, k) {
        var sil = recorte(scene, n), b = PIEZAS[n] && PIEZAS[n].bb;
        if (!sil) return { img: scene.add.image(0, 0, '__DEFAULT').setVisible(false), pintar: function () {}, borrar: function () {} };
        var key = 'tl:pint:' + n + ':' + Math.random().toString(36).slice(2, 7);
        var tex = scene.textures.createCanvas(key, sil.width, sil.height), cx = tex.getContext();
        var p = punto(n, ancla);
        var img = scene.add.image(0, 0, key).setOrigin((p.x - b[0]) * F / sil.width, (p.y - b[1]) * F / sil.height).setScale(k / F);
        function volcar() { tex.refresh(); }
        var o = {
            img: img,
            pintar: function (fn) {
                cx.clearRect(0, 0, sil.width, sil.height);
                fn(cx, F, b);
                cx.globalCompositeOperation = 'destination-in'; cx.drawImage(sil, 0, 0); cx.globalCompositeOperation = 'source-over';
                volcar();
            },
            borrar: function () { cx.clearRect(0, 0, sil.width, sil.height); volcar(); }
        };
        img.once('destroy', function () { if (scene.textures && scene.textures.exists(key)) scene.textures.remove(key); });
        return o;
    };

    /**
     * Guacharaca «sin tallar»: la misma caña del diseñador, pero con las rayitas de la izquierda tapadas con el color
     * del cuerpo; `revelar(hechos)` las vuelve a mostrar (las del dibujo original) en las que estén en true.
     * `surcos` = altura de cada rayita como fracción 0..1 de la caña. Si el navegador no deja leer los píxeles,
     * se ve la caña completa y los surcos quedan repartidos a lo largo.
     * El origen de la imagen es el centro de abajo (como D.img(..., 'base')); `lado` = -1 la voltea (escala X negativa).
     */
    D.guacharaca = function (scene, k, lado) {
        var n = 'guacharaca', orig = recorte(scene, n);
        var vacio = { img: D.img(scene, n, k, 'base'), surcos: [], revelar: function () {} };
        if (lado === -1) vacio.img.scaleX *= -1;
        if (!orig) return vacio;
        var w = orig.width, h = orig.height, ox = orig.getContext('2d'), id;
        try { id = ox.getImageData(0, 0, w, h); } catch (e) { return vacio; }
        var d = id.data, franja = Math.round(w * 0.36), y0 = Math.round((100 - PIEZAS[n].bb[1]) * F);
        function px(x, y) { return (y * w + x) * 4; }
        // 1 · filas con trazo oscuro en la franja izquierda → una rayita por tanda de filas seguidas.
        var tandas = [], en = null;
        for (var y = y0; y < h; y++) {
            var oscuro = false;
            for (var x = 0; x < franja && !oscuro; x++) { var i = px(x, y); if (d[i + 3] > 128 && d[i] < 110) oscuro = true; }
            if (oscuro) { if (!en) { en = { a: y, b: y }; tandas.push(en); } else en.b = y; } else if (en && y - en.b > 2) en = null;
        }
        tandas = tandas.filter(function (t) { return t.b - t.a >= 2; });
        if (tandas.length < 4) return vacio;
        // 2 · copia lisa: lo oscuro de la franja se pinta con el color del cuerpo de esa misma fila.
        var lisa = global.document.createElement('canvas'); lisa.width = w; lisa.height = h;
        var lx = lisa.getContext('2d'), li = lx.createImageData(w, h), ld = li.data, hasta = tandas[tandas.length - 1].b + 4;
        ld.set(d);
        for (y = tandas[0].a - 4; y <= hasta && y < h; y++) {
            var m = px(Math.round(w * 0.42), y), r = d[m], g = d[m + 1], b = d[m + 2];
            if (d[m + 3] < 200 || r < 110) { m = px(Math.round(w * 0.46), y); r = d[m]; g = d[m + 1]; b = d[m + 2]; }
            for (x = 0; x < franja; x++) {
                var j = px(x, y);
                if (d[j + 3] > 128 && d[j] < 150) { ld[j] = r; ld[j + 1] = g; ld[j + 2] = b; }
            }
        }
        lx.putImageData(li, 0, 0);
        var key = 'tl:cana:' + Math.random().toString(36).slice(2, 7);
        var tex = scene.textures.createCanvas(key, w, h), cx = tex.getContext();
        function revelar(hechos) {
            cx.clearRect(0, 0, w, h); cx.drawImage(lisa, 0, 0);
            tandas.forEach(function (t, i) {
                if (!hechos || !hechos[i]) return;
                var a = Math.max(0, t.a - 3), bb = Math.min(h, t.b + 4);
                cx.drawImage(orig, 0, a, franja + 4, bb - a, 0, a, franja + 4, bb - a);
            });
            tex.refresh();
        }
        revelar(null);
        var b0 = PIEZAS[n].bb, p = punto(n, 'base');
        var img = scene.add.image(0, 0, key).setOrigin((p.x - b0[0]) * F / w, (p.y - b0[1]) * F / h).setScale(k / F);
        if (lado === -1) img.scaleX *= -1;
        img.once('destroy', function () { if (scene.textures && scene.textures.exists(key)) scene.textures.remove(key); });
        return { img: img, surcos: tandas.map(function (t) { return (t.a + t.b) / 2 / h; }), revelar: revelar };
    };

    global.PedniaTallerDiseno = D;
})(typeof window !== 'undefined' ? window : this);
