/**
 * PedniaHeladeria — «La heladería retro» (Conectando el helado — Gusto, 5-6 años).
 *
 * Una heladería retro (arte del diseñador, ver diseno.js): barra naranja, vitrina de cristal con los botes de helado y,
 * abajo, cinco banquetas donde se sientan los CLIENTES muy especiales: son los órganos de los sentidos
 * (oído, ojo, nariz, lengua y mano).
 *   1. El helado      (reto del documento): se sirve una bola con el cucharón (se saca del bote y se lleva al
 *                     cono) y se entrega el cono al cliente que lo percibe: la lengua lo prueba.
 *   2. Los pedidos    el montaplatos trae tambor, flor, helado, sol y osito: cada plato se lleva al cliente que
 *                     lo disfruta con su sentido (si no es, el cliente niega con la cabeza).
 *   3. La cata        la lengua prueba tres cucharitas con los ojos tapados: se le da la que sabe a lo que
 *                     pide la tarjeta (dulce, ácido o chocolate).
 *   4. El cono alto   un cono de tres bolas en el orden de colores de la comanda: se sacan las bolas una a una
 *                     (si no es la que toca, se derrite) y se sirve a la lengua.
 *   Cierre: el letrero de neón enciende a la campana, la flor, el helado y el sol con sus clientes y título
 *   de Ingeniero.
 */
(function (global) {
    'use strict';

    var B = global.PedniaParejaBase;
    var U = B.util;
    var L = function () { return global.PedniaLab; };
    var A = function () { return global.PedniaArte; };
    var D = global.PedniaHeladeriaDiseno;   // arte del diseñador (diseno.js); si una pieza no carga, simplemente no se muestra
    var Sfx = function () { return global.EncuentraSonidoSfx; };
    var O = function () { return global.PedniaOrganos; };

    var SENTIDO = { tambor: 'oido', flor: 'nariz', helado: 'lengua', sol: 'ojo', osito: 'mano' };
    var POR_QUE = {
        tambor: 'El tambor produce SONIDO: lo escuchamos con el oído.',
        flor: 'La flor suelta aroma: lo percibimos con la nariz.',
        helado: 'El helado tiene sabor: lo saboreamos con la lengua.',
        sol: 'El sol da luz: la captamos con los ojos.',
        osito: 'El osito es suave: lo sentimos al tocarlo con la mano.'
    };
    var COLOR = { oido: 0xffd43b, ojo: 0x4dabf7, nariz: 0xf783ac, lengua: 0xff6b6b, mano: 0x69db7c };
    var ORDEN = ['oido', 'ojo', 'nariz', 'lengua', 'mano'];
    var SABORES = [
        { id: 'fresa', col: 0xff7ba8, osc: 0xd9457a, nombre: 'fresa', cata: 'dulce' },
        { id: 'limon', col: 0xffe45e, osc: 0xd9b400, nombre: 'limón', cata: 'ácido' },
        { id: 'choco', col: 0x8a5a36, osc: 0x4e2f18, nombre: 'chocolate', cata: 'choco' },
        { id: 'menta', col: 0x8de3c4, osc: 0x3fb08a, nombre: 'menta', cata: 'fresco' }
    ];

    /**
     * Sorteo de cada partida (para que el niño no se aprenda el juego). Se puede forzar por la URL:
     *   ?c1=fresa|limon|choco|menta   sabor que pide el cliente en la ronda 1
     *   ?pedidos=a,b,c,d,e            orden de los 5 platos de la ronda 2 (tambor, flor, helado, sol, osito)
     *   ?cata=a,b,c                   los 3 sabores que pide la tarjeta en la ronda 3 (fresa, limon, choco, menta)
     *   ?n=3|4                        bolas del cono de la ronda 4
     *   ?seq=a,b,c[,d]                sabores de la comanda de la ronda 4, de arriba abajo (sin repetir)
     *   ?cli=a,b,c,d,e               orden fijo de los clientes en las banquetas (oido, ojo, nariz, lengua, mano)
     * Gesto (verbo físico) de cada ronda, sorteado al empezar la partida (sin repetir el de la ronda anterior si se puede):
     *   ?g1=arrastrar|lanzar          ronda 1: arrastrar bola y cono / empujarlos con un deslizamiento rápido hacia su destino
     *   ?g2=arrastrar|tocar2          ronda 2: arrastrar el plato / tocar el plato y luego tocar al cliente
     *   ?g3=arrastrar|mantener        ronda 3: arrastrar la cucharita a la lengua / mantener el dedo sobre ella hasta que se llena el anillo
     *   ?g4=arrastrar|lanzar|tocar2   ronda 4: igual que las anteriores (bolas y cono)
     */
    function sorteo() {
        var Q = new URLSearchParams((global.location && global.location.search) || '');
        var ids = SABORES.map(function (q) { return q.id; });
        var lista = function (k, validos, n) {
            var v = (Q.get(k) || '').split(',').filter(function (x, i, a) { return validos.indexOf(x) >= 0 && a.indexOf(x) === i; });
            return n && v.length === n ? v : (n ? null : v);
        };
        var o = {};
        o.c1 = ids.indexOf(Q.get('c1')) >= 0 ? Q.get('c1') : U.mezclar(ids)[0];
        o.pedidos = lista('pedidos', ['tambor', 'flor', 'helado', 'sol', 'osito'], 5) || U.mezclar(['tambor', 'flor', 'helado', 'sol', 'osito']);
        o.cata = lista('cata', ids, 3) || U.mezclar(ids).slice(0, 3);
        o.n = Q.get('n') === '3' ? 3 : (Q.get('n') === '4' ? 4 : (Math.random() < 0.5 ? 3 : 4));
        var sq = lista('seq', ids);
        o.seq = sq && sq.length >= 3 && sq.length <= 4 ? sq : U.mezclar(ids).slice(0, o.n);
        o.n = o.seq.length;
        o.cli = lista('cli', ORDEN, 5);
        var GS = { 1: ['arrastrar', 'lanzar'], 2: ['arrastrar', 'tocar2'], 3: ['arrastrar', 'mantener'], 4: ['arrastrar', 'lanzar', 'tocar2'] };
        o.g = {};
        for (var n = 1; n <= 4; n++) {
            var f = Q.get('g' + n);
            var opc = GS[n].filter(function (x) { return x !== o.g[n - 1]; });
            o.g[n] = GS[n].indexOf(f) >= 0 ? f : U.mezclar(opc)[0];
        }
        return o;
    }

    function rg(i) { var x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); }

    var escena = {
        preload: function () {
            if (D) D.cargar(this);
        },

        create: function () {
            var scene = this;
            this.modo = '';
            this.sorteo = sorteo();
            this.polvo = [];
            this.cono = null;
            this.destello = null;
            for (var i = 0; i < 24; i++) this.polvo.push({ x: rg(i), y: rg(i + 9), r: 1 + rg(i + 3) * 1.6, v: 0.01 + rg(i + 5) * 0.02, f: rg(i + 7) * 6 });
            this.dibujarFondo();
            this.crearClientes();
            this.bandejaG = this.add.graphics().setDepth(10);
            this.fxG = this.add.graphics().setDepth(36);
            this.polvoG = this.add.graphics().setDepth(4);
            this.scale.on('resize', function () { scene.dibujarFondo(); scene.ubicar(); });
        },

        /** Todo se mide sobre el dibujo del diseñador (1280×800) con el factor `k` del marco «cubrir». */
        m: function () {
            var w = this.scale.width, h = this.scale.height;
            var F = D.marco(this), k = F.k;
            var botes = Object.keys(D.BOTES).map(function (id) { return { id: id, x: F.sx(D.BOTES[id][0]), y: F.sy(D.BOTES[id][1]) }; });
            return {
                w: w, h: h, F: F, k: k,
                barra: F.sy(D.BARRA_Y),                        // borde de la barra: donde se apoyan las cucharitas
                clienteY: F.sy(D.ASIENTO_Y) - 56 * k * 0.9,    // el cliente se sienta sobre la banqueta
                rc: 56 * k,
                botes: botes,
                vitrina: { x0: F.sx(40), x1: F.sx(1240), y0: F.sy(527), y1: F.sy(614) },
                cono: { x: F.sx(640), y: F.sy(480) },
                bandeja: { x: F.sx(640), y: F.sy(320), w: 256 * k },   // tiquetes (tarjeta de la cata y comanda)
                plato: { x: F.sx(640), y: F.sy(403) }                   // los platos del montaplatos llegan a la barra
            };
        },
        clienteX: function (i) { return this.m().F.sx(D.BANQUETAS[i]); },

        /* ── Escenario: la heladería del diseñador (fondo.svg) ─── */

        dibujarFondo: function () {
            var m = this.m();
            if (!this.fondoImg && D.hay(this, 'fondo')) this.fondoImg = this.add.image(0, 0, 'hd:fondo').setOrigin(0, 0).setDepth(1);
            if (this.fondoImg) this.fondoImg.setPosition(m.F.ox, m.F.oy).setDisplaySize(1280 * m.F.k, 800 * m.F.k);
            this.crearBotes(m);
            D.montar(this);
            D.ubicar(this, m.F);
        },

        /** Una bola de muestra sobre cada bote de la vitrina que se usa (limón, chocolate, fresa y menta). */
        crearBotes: function (m) {
            var scene = this;
            if (!this.botesImg) {
                this.botesImg = {};
                m.botes.forEach(function (b, i) {
                    var im = D.imagen(scene, 'bola_' + b.id, 64).setDepth(5);
                    scene.botesImg[b.id] = im;
                    if (!U.reducido()) scene.tweens.add({ targets: im, angle: { from: -3, to: 3 }, duration: 1300 + i * 190, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
                });
            }
            m.botes.forEach(function (b) {
                var im = scene.botesImg[b.id];
                D.escalar(im, 'bola_' + b.id, 64 * m.k);
                im.setPosition(b.x, b.y - 8 * m.k);
            });
        },

        /** Los cinco clientes de la barra: los órganos de los sentidos sentados en sus banquetas. */
        crearClientes: function () {
            var scene = this, m = this.m();
            this.cli = {};
            this.ordenClientes = this.nuevoOrden();
            this.ordenClientes.forEach(function (id, i) {
                var o = O().crear(scene, id === 'oido' ? 'oreja' : id, scene.clienteX(i), m.clienteY, m.rc, { id: id, burbuja: false, flotar: false });
                o.cont.setDepth(20);
                scene.cli[id] = o;
            });
        },

        /** Los clientes cambian de banqueta (para que no se memorice el sitio). */
        /** Orden de banquetas: el forzado por URL o uno al azar que cambie de sitio al cliente de la lengua. */
        nuevoOrden: function () {
            if (this.sorteo.cli) return this.sorteo.cli.slice();
            var antes = this.ordenClientes ? this.ordenClientes.indexOf('lengua') : -1;
            var o;
            do { o = U.mezclar(ORDEN.slice()); } while (antes >= 0 && o.indexOf('lengua') === antes);
            return o;
        },

        barajarClientes: async function () {
            var scene = this, m = this.m();
            this.ordenClientes = this.nuevoOrden();
            await Promise.all(this.ordenClientes.map(function (id, i) { var o = scene.cli[id]; o.base.x = scene.clienteX(i); o.base.y = m.clienteY; return U.tween(scene, { targets: o.cont, x: scene.clienteX(i), y: m.clienteY - 30, duration: 260, ease: 'Sine.easeInOut' }).then(function () { return U.tween(scene, { targets: o.cont, y: m.clienteY, duration: 200, ease: 'Bounce.easeOut' }); }); }));
        },

        ubicar: function () {
            var m = this.m(), scene = this;
            this.ordenClientes.forEach(function (id, i) { var o = scene.cli[id]; o.base.x = scene.clienteX(i); o.base.y = m.clienteY; o.cont.setPosition(scene.clienteX(i), m.clienteY); });
            if (this.cono && this.cono.active) this.cono.setPosition(m.cono.x, m.cono.y);
        },

        clienteBajo: function (x, y) {
            var hit = null, kmin = 1.5, scene = this;
            ORDEN.forEach(function (id) { var o = scene.cli[id]; var k = Phaser.Math.Distance.Between(x, y, o.cont.x, o.cont.y) / o.radio; if (k < kmin) { kmin = k; hit = id; } });
            return hit;
        },

        /* ── Bolas, cono y platos ──────────────────────────────── */

        crearBola: function (sab, r) {
            var c = this.add.container(0, 0).setDepth(32);
            c.add(D.imagen(this, 'bola_' + sab.id, r * 2));
            c.sab = sab; c.r = r;
            return c;
        },

        crearCono: function () {
            var m = this.m(), r = 49 * m.k;
            if (this.cono && this.cono.active) this.cono.destroy();
            var c = this.add.container(m.cono.x, m.cono.y).setDepth(22);
            c.add(D.imagen(this, 'cono', r * 2.55, 'arriba').setY(-r * 0.08));
            c.r = r; c.capas = []; c.sabores = [];
            c.setScale(1);
            this.cono = c;
            return c;
        },

        ponerBola: function (cono, sab) {
            var r = cono.r, bola = this.crearBola(sab, r * 0.98);
            bola.setDepth(23);
            bola.x = cono.x; bola.y = cono.y - r * 0.2 - cono.capas.length * r * 1.35;
            cono.capas.push(bola); cono.sabores.push(sab.id);
            this.add.existing(bola);
            // Cae con squash y stretch: se aplasta al llegar y rebota.
            this.tweens.add({ targets: bola, scaleX: { from: 1.18, to: 1 }, scaleY: { from: 0.78, to: 1 }, duration: 320, ease: 'Back.easeOut' });
            return bola;
        },

        /** La cereza cae sobre la última bola del cono y rebota (su posición la sigue update). */
        ponerCereza: function (cono) {
            var im = D.imagen(this, 'cereza', cono.r * 1.15, 'base').setDepth(24 + cono.capas.length);
            im.dy = -cono.r * 4;
            cono.cereza = im;
            this.tweens.add({ targets: im, dy: 0, duration: 700, ease: 'Bounce.easeOut' });
        },

        /** Gesto sorteado de la ronda en curso. */
        gesto: function () { return this.sorteo.g[this.rn] || 'arrastrar'; },

        /** Frase corta con el gesto; se dice si cambia respecto a la ronda anterior. Literales para pre-generar la voz. */
        decirGesto: async function () {
            var g = this.gesto();
            if (this.rn > 1 && this.sorteo.g[this.rn - 1] === g) return;
            var T = {
                arrastrar: { voz: 'zoe', texto: 'Arrastra con el dedo, sin soltarlo, hasta donde va.' },
                lanzar: { voz: 'zoe', texto: 'Dale un empujón rápido con el dedo hacia donde va.' },
                tocar2: { voz: 'zoe', texto: 'Toca lo que quieres mover y luego toca el sitio donde va.' },
                mantener: { voz: 'zoe', texto: 'Mantén el dedo apretado sobre la cucharita un momento.' }
            };
            if (T[g]) await this.ctx.decir(T[g]);
        },

        /** Dirección de un deslizamiento: devuelve la clave del candidato {x,y} más alineado con el empujón, o null. */
        haciaDonde: function (traza, desde, candidatos) {
            if (!traza || traza.length < 2) return null;
            var a = traza[0], b = traza[traza.length - 1];
            if (Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y) < 40) return null;
            var dir = Math.atan2(b.y - a.y, b.x - a.x), mejor = null, amin = 0.7;
            Object.keys(candidatos).forEach(function (k) {
                var c = candidatos[k];
                var ang = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(c.y - desde.y, c.x - desde.x) - dir));
                if (ang < amin) { amin = ang; mejor = k; }
            });
            return mejor;
        },

        /** Arrastra una cosa (cono, plato, cucharita) hasta un cliente. Resuelve con el id del cliente al soltarla sobre uno.
         *  Según el gesto: arrastrar, lanzar (empujón hacia el cliente) o tocar2 (tocar la cosa y luego al cliente). */
        llevarACliente: function (obj, casa, correcto, radio) {
            var scene = this, g = this.gesto();
            return new Promise(function (resolver) {
                var arr = false, dx = 0, dy = 0, traza = null, sel = false, halo = null;
                var pista = U.crearPista(scene, 9000, function (cancelado) {
                    var o = scene.cli[correcto];
                    if (g === 'tocar2') {
                        return scene.ctx.mano({ punto: { x: obj.x, y: obj.y }, holdMs: 400, cancelado: cancelado }).then(function () {
                            return scene.ctx.mano({ punto: { x: o.cont.x, y: o.cont.y }, holdMs: 400, cancelado: cancelado });
                        });
                    }
                    return scene.ctx.mano({ punto: { x: obj.x, y: obj.y }, holdMs: 300, cancelado: cancelado, arrastre: { dx: o.cont.x - obj.x, dy: (o.cont.y - o.radio * 0.8) - obj.y, durMs: g === 'lanzar' ? 500 : 1200 } });
                });
                pista.reiniciar();
                function fin(id) {
                    scene.input.off('pointerdown', abajo); scene.input.off('pointermove', mover); scene.input.off('pointerup', arriba);
                    if (halo) { halo.destroy(); halo = null; }
                    obj.setAngle(0);
                    pista.parar(); resolver(id);
                }
                function abajo(p) {
                    if (g === 'tocar2') {
                        var cerca = Phaser.Math.Distance.Between(p.x, p.y, obj.x, obj.y) <= (radio || 70);
                        if (cerca) {
                            sel = !sel;
                            pista.reiniciar(); scene.ctx.quitarMano(); U.sfx('pop');
                            if (halo) { halo.destroy(); halo = null; }
                            if (sel) { halo = scene.add.graphics().setDepth(41); halo.lineStyle(7, 0xffd43b, 1); halo.strokeCircle(obj.x, obj.y, (radio || 70) * 0.95); scene.tweens.add({ targets: halo, alpha: { from: 1, to: 0.45 }, duration: 500, yoyo: true, repeat: -1 }); }
                            return;
                        }
                        if (!sel) return;
                        var idc = scene.clienteBajo(p.x, p.y);
                        if (idc) fin(idc);
                        else { sel = false; if (halo) { halo.destroy(); halo = null; } }
                        return;
                    }
                    if (Phaser.Math.Distance.Between(p.x, p.y, obj.x, obj.y) > (radio || 70)) return;
                    if (g === 'lanzar') { arr = true; traza = [{ x: p.x, y: p.y }]; pista.reiniciar(); scene.ctx.quitarMano(); U.sfx('pop'); return; }
                    arr = true; dx = obj.x - p.x; dy = obj.y - p.y;
                    scene.tweens.killTweensOf(obj);
                    obj.setDepth(40); pista.reiniciar(); scene.ctx.quitarMano(); U.sfx('pop');
                }
                function mover(p) {
                    if (!arr) return;
                    if (g === 'lanzar') {
                        traza.push({ x: p.x, y: p.y }); if (traza.length > 8) traza.shift();
                        obj.setAngle(Phaser.Math.Clamp((p.x - traza[0].x) * 0.25, -18, 18));
                        return;
                    }
                    obj.setPosition(p.x + dx, p.y + dy);
                    var sobre = scene.clienteBajo(obj.x, obj.y);
                    ORDEN.forEach(function (k) { scene.cli[k].cont.setScale(k === sobre ? 1.12 : 1); });
                }
                function arriba() {
                    if (!arr) return;
                    arr = false;
                    if (g === 'lanzar') {
                        var cands = {};
                        ORDEN.forEach(function (k) { cands[k] = { x: scene.cli[k].cont.x, y: scene.cli[k].cont.y }; });
                        var dest = scene.haciaDonde(traza, obj, cands);
                        if (dest) { fin(dest); return; }
                        scene.tweens.add({ targets: obj, angle: 0, scaleX: { from: 1.1, to: 1 }, duration: 250 });
                        return;
                    }
                    ORDEN.forEach(function (k) { scene.cli[k].cont.setScale(1); });
                    var id = scene.clienteBajo(obj.x, obj.y);
                    obj.setDepth(30);
                    if (!id) { scene.tweens.add({ targets: obj, x: casa.x, y: casa.y, duration: 450, ease: 'Back.easeOut' }); return; }
                    fin(id);
                }
                scene.input.on('pointerdown', abajo); scene.input.on('pointermove', mover); scene.input.on('pointerup', arriba);
            });
        },

        /** Saca una bola del bote (arrastrando desde la vitrina) y la suelta sobre el cono. Resuelve {sab} si cayó en el cono. */
        sacarBola: function (cono, esperado) {
            var scene = this, m = this.m(), g = this.gesto();
            return new Promise(function (resolver) {
                var bola = null, dx = 0, dy = 0, traza = null, ini = null, selB = null, anillo = null;
                var botes = m.botes.map(function (b) { return { sab: SABORES.find(function (s) { return s.id === b.id; }), x: b.x, y: b.y }; });
                var capaY = function () { return cono.y - cono.r * (0.2 + cono.capas.length * 1.35); };
                var pista = U.crearPista(scene, 9000, function (cancelado) {
                    var b = botes.find(function (q) { return q.sab.id === esperado; }) || botes[0];
                    if (g === 'tocar2') {
                        return scene.ctx.mano({ punto: { x: b.x, y: b.y }, holdMs: 400, cancelado: cancelado }).then(function () {
                            return scene.ctx.mano({ punto: { x: cono.x, y: capaY() }, holdMs: 400, cancelado: cancelado });
                        });
                    }
                    return scene.ctx.mano({ punto: { x: b.x, y: b.y }, holdMs: 300, cancelado: cancelado, arrastre: { dx: cono.x - b.x, dy: (cono.y - cono.r * (0.3 + cono.capas.length * 1.35)) - b.y, durMs: g === 'lanzar' ? 500 : 1200 } });
                });
                pista.reiniciar();
                function bajoBote(p) { return botes.find(function (q) { return Phaser.Math.Distance.Between(p.x, p.y, q.x, q.y) < 44 * m.k; }); }
                /** La bola sale del bote y vuela hasta el cono (gestos lanzar y tocar2). */
                function volarAlCono(b) {
                    scene.input.off('pointerdown', abajo); scene.input.off('pointermove', mover); scene.input.off('pointerup', arriba);
                    if (anillo) { anillo.destroy(); anillo = null; }
                    pista.parar(); scene.ctx.quitarMano(); U.sfx('pop');
                    var bl = scene.crearBola(b.sab, cono.r * 0.98);
                    bl.setPosition(b.x, b.y);
                    var vista = scene.botesImg && scene.botesImg[b.sab.id];
                    if (vista) scene.tweens.add({ targets: vista, scaleX: vista.scaleX * 0.82, scaleY: vista.scaleY * 0.82, duration: 130, yoyo: true, ease: 'Back.easeOut' });
                    scene.tweens.add({ targets: bl, x: cono.x, y: capaY(), duration: 380, ease: 'Quad.easeIn', onComplete: function () { bl.destroy(); resolver(b.sab); } });
                }
                function abajo(p) {
                    if (g === 'tocar2') {
                        var bt = bajoBote(p);
                        if (bt) {
                            selB = bt; pista.reiniciar(); scene.ctx.quitarMano(); U.sfx('pop');
                            if (anillo) anillo.destroy();
                            anillo = scene.add.graphics().setDepth(41); anillo.lineStyle(7, 0xffd43b, 1); anillo.strokeCircle(bt.x, bt.y, 42 * m.k);
                            scene.tweens.add({ targets: anillo, alpha: { from: 1, to: 0.45 }, duration: 500, yoyo: true, repeat: -1 });
                            return;
                        }
                        if (selB && Phaser.Math.Distance.Between(p.x, p.y, cono.x, cono.y - cono.r * 1.2) < cono.r * 2.6) { volarAlCono(selB); return; }
                        selB = null; if (anillo) { anillo.destroy(); anillo = null; }
                        return;
                    }
                    if (g === 'lanzar') {
                        var bz = bajoBote(p);
                        if (!bz) return;
                        ini = bz; traza = [{ x: p.x, y: p.y }];
                        pista.reiniciar(); scene.ctx.quitarMano();
                        return;
                    }
                    var b = bajoBote(p);
                    if (!b || bola) return;
                    bola = scene.crearBola(b.sab, cono.r * 0.98);
                    bola.setPosition(p.x, p.y); dx = 0; dy = 0;
                    pista.reiniciar(); scene.ctx.quitarMano(); U.sfx('pop');
                    scene.tweens.add({ targets: bola, scale: { from: 0.4, to: 1 }, duration: 160 });
                    var vista = scene.botesImg && scene.botesImg[b.sab.id];
                    if (vista) scene.tweens.add({ targets: vista, scaleX: vista.scaleX * 0.82, scaleY: vista.scaleY * 0.82, duration: 130, yoyo: true, ease: 'Back.easeOut' });
                }
                function mover(p) {
                    if (traza) { traza.push({ x: p.x, y: p.y }); if (traza.length > 8) traza.shift(); return; }
                    if (bola) bola.setPosition(p.x + dx, p.y + dy);
                }
                function arriba() {
                    if (traza) {
                        // Lanzar: el empujón debe ir hacia el cono.
                        var bz = ini; var tr = traza; traza = null; ini = null;
                        var dest = scene.haciaDonde(tr, bz, { cono: { x: cono.x, y: capaY() } });
                        if (dest) volarAlCono(bz);
                        else {
                            var vi = scene.botesImg && scene.botesImg[bz.sab.id];
                            if (vi) scene.tweens.add({ targets: vi, scaleX: vi.scaleX * 1.18, scaleY: vi.scaleY * 0.86, duration: 110, yoyo: true, repeat: 1 });
                        }
                        return;
                    }
                    if (!bola) return;
                    var b = bola; bola = null;
                    var capa = cono.y - cono.r * (0.2 + cono.capas.length * 1.35);
                    if (Phaser.Math.Distance.Between(b.x, b.y, cono.x, capa) < cono.r * 1.6) {
                        scene.input.off('pointerdown', abajo); scene.input.off('pointermove', mover); scene.input.off('pointerup', arriba);
                        pista.parar();
                        var sab = b.sab;
                        scene.tweens.add({ targets: b, x: cono.x, y: capa, duration: 160, ease: 'Quad.easeIn', onComplete: function () { b.destroy(); resolver(sab); } });
                    } else {
                        scene.tweens.add({ targets: b, y: b.y + 80, alpha: 0, scale: 0.6, duration: 320, onComplete: function () { b.destroy(); } });
                    }
                }
                scene.input.on('pointerdown', abajo); scene.input.on('pointermove', mover); scene.input.on('pointerup', arriba);
            });
        },

        /** Plato con un estímulo que sale por el montaplatos. */
        crearPlato: function (id) {
            var m = this.m(), t = m.bandeja.w * 0.5, scene = this;
            var c = this.add.container(m.plato.x, m.plato.y - 50 * m.k).setDepth(30);
            c.add(D.imagen(this, 'plato', t * 1.72).setY(t * 0.46));
            // Lo que se sirve va en un contenedor aparte: así respira sin chocar con los arrastres del plato.
            var ci = this.add.container(0, 0);
            c.add(ci); c.in = ci;
            if (id === 'tambor') { var d = B.tambor(this, 0, -t * 0.15, t * 1.0); ci.add(d.cont); c.tambor = d; }
            else if (id === 'helado') { ci.add(D.imagen(this, 'cono_fresa_vainilla', t * 1.3).setY(-t * 0.3)); }
            else {
                if (id === 'sol') { var rayos = this.add.image(0, -t * 0.1, A().textura(this, 'sol_rayos', 160)).setDisplaySize(t * 1.15, t * 1.15); ci.add(rayos); c.rayos = rayos; }
                ci.add(this.add.image(0, -t * 0.1, A().textura(this, id, 160)).setDisplaySize(t * 0.9, t * 0.9));
            }
            this.vida(c);
            c.id = id; c.t = t;
            c.senal = function () {
                if (id === 'tambor') c.tambor.sonar();
                else if (id === 'flor') U.aroma(scene, c.x, c.y - t * 0.2, { n: 3, alto: 50, depth: 31 });
                else if (id === 'helado') { var gt = scene.add.image(c.x + t * 0.12, c.y, A().textura(scene, 'gota', 64)).setDisplaySize(10, 14).setDepth(31); scene.tweens.add({ targets: gt, y: c.y + t * 0.3, alpha: 0, duration: 800, onComplete: function () { gt.destroy(); } }); }
                else if (id === 'sol') scene.tweens.add({ targets: c.rayos, angle: '+=40', duration: 1200 });
                else if (id === 'osito') scene.tweens.add({ targets: c, scaleX: 1.08, scaleY: 0.94, duration: 300, yoyo: true });
            };
            return c;
        },

        /** El objeto se asienta (squash y stretch) y luego respira y se balancea mientras espera. Solo mueve c.in. */
        vida: function (c, retraso) {
            var inn = c && c.in;
            if (!inn || U.reducido()) return;
            var scene = this, idle = [];
            inn.setScale(1.14, 0.84);
            this.tweens.add({
                targets: inn, scaleX: 1, scaleY: 1, duration: 520, delay: (retraso || 0) + 250, ease: 'Back.easeOut',
                onComplete: function () {
                    if (!c.scene || !inn.scene) return;
                    idle.push(scene.tweens.add({ targets: inn, scaleY: 1.04, scaleX: 0.98, duration: 900 + Math.random() * 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }));
                    idle.push(scene.tweens.add({ targets: inn, angle: { from: -2.5, to: 2.5 }, duration: 1500 + Math.random() * 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }));
                }
            });
            c.once('destroy', function () { idle.forEach(function (t) { t.stop(); }); });
        },

        /** El plato tintinea al recibirlo el cliente. */
        tintinear: function (c) {
            if (U.reducido()) return;
            this.tweens.add({ targets: c, angle: { from: -7, to: 7 }, duration: 70, yoyo: true, repeat: 5, onComplete: function () { if (c.active) c.angle = 0; } });
        },

        desvanecer: function (obj) { this.tweens.add({ targets: obj, alpha: 0, duration: 300, onComplete: function () { if (obj.active) obj.destroy(); } }); },

        /* ── Ronda 1: servir el helado ─────────────────────────── */

        rondaHelado: async function () {
            var scene = this, m = this.m(), r = this.reto;
            this.modo = 'helado';
            this.rn = 1;
            await this.ctx.decir(r.presentacion || { voz: 'zoe', texto: '¡Bienvenido a la heladería! Un cliente quiere un helado. Saca una bola de un bote, ponla en el cono y llévaselo al cliente que lo disfruta.' });
            await this.decirGesto();
            var sab = SABORES.find(function (q) { return q.id === scene.sorteo.c1; });
            var cono = this.crearCono();
            cono.setAlpha(0); cono.y += 40;
            await U.tween(this, { targets: cono, alpha: 1, y: m.cono.y, duration: 450, ease: 'Back.easeOut' });
            var s1 = await this.sacarBola(cono, sab.id);
            var bola = this.ponerBola(cono, s1);
            U.sfx('recompensa');
            await this.ctx.decir({ voz: 'zeus', texto: '¡Qué rico helado de ' + s1.nombre + '! Llévaselo al cliente que lo disfruta con su sentido.' });
            await this.entregarCono(cono, 'lengua', 'helado');
            await this.ctx.decir(r.acierto || { voz: 'zoe', texto: '¡Muy bien! Helado se relaciona con la lengua.' }, { estado: 'acierto' });
            this.desvanecer(cono); this.cono = null;
            cono.capas.forEach(function (b) { scene.desvanecer(b); });
            await U.esperar(this, 400);
        },

        /** Entrega el cono: si es el cliente correcto, lo prueba; si no, niega y el cono vuelve. */
        entregarCono: async function (cono, correcto, clave) {
            var m = this.m(), casa = { x: m.cono.x, y: m.cono.y }, scene = this;
            while (true) {
                var id = await this.llevarACliente(cono, casa, correcto, cono.r * 2.2);
                var o = this.cli[id];
                // El cono (y sus bolas) viaja con el cliente.
                if (id === correcto) {
                    await U.tween(this, { targets: cono, x: o.cont.x, y: o.cont.y - o.radio * 0.9, duration: 350, ease: 'Sine.easeOut' });
                    U.sfx('miamMiam');
                    await o.reaccion('acierto');
                    U.estallido(this, o.cont.x, o.cont.y - o.radio, { n: 12, dist: 100, tex: 'corazon', depth: 60 });
                    this.destello = { x: o.cont.x, y: o.cont.y, t: this.time.now };
                    return id;
                }
                U.sfx('boing');
                await o.reaccion('error');
                await this.ctx.decir({ voz: 'zeus', texto: '¡Ups! ' + POR_QUE[clave] });
                await U.tween(this, { targets: cono, x: casa.x, y: casa.y, duration: 450, ease: 'Back.easeOut' });
            }
        },

        /* ── Ronda 2: los pedidos del montaplatos ──────────────── */

        rondaPedidos: async function () {
            var scene = this, m = this.m();
            this.modo = 'pedidos';
            this.rn = 2;
            await this.barajarClientes();
            await this.ctx.decir({ voz: 'zeus', texto: '¡Llegan más pedidos por el montaplatos! Lleva cada plato al cliente que lo disfruta con su sentido.' });
            await this.decirGesto();
            var orden = this.sorteo.pedidos;
            var frases = ['¡Servido!', '¡Muy bien!', '¡Otro pedido!', '¡Excelente!', '¡Todos están servidos!'];
            var casa = { x: m.plato.x, y: m.plato.y };
            for (var i = 0; i < orden.length; i++) {
                var id = orden[i];
                var plato = this.crearPlato(id);
                plato.alpha = 0;
                await U.tween(this, { targets: plato, alpha: 1, y: casa.y, duration: 450, ease: 'Back.easeOut' });
                var senal = this.time.addEvent({ delay: 2200, loop: true, callback: (function (p) { return function () { if (p.active) p.senal(); }; })(plato) });
                plato.senal();
                var ok = false;
                while (!ok) {
                    var cli = await this.llevarACliente(plato, casa, SENTIDO[id], plato.t * 1.1);
                    var o = this.cli[cli];
                    if (cli === SENTIDO[id]) { ok = true; break; }
                    U.sfx('boing');
                    await Promise.all([o.reaccion('error'), this.ctx.decir({ voz: 'zeus', texto: '¡Ups! ' + POR_QUE[id] })]);
                    await U.tween(this, { targets: plato, x: casa.x, y: casa.y, duration: 450, ease: 'Back.easeOut' });
                }
                senal.remove();
                var oc = this.cli[SENTIDO[id]];
                await U.tween(this, { targets: plato, x: oc.cont.x, y: oc.cont.y - oc.radio * 0.9, scale: 0.55, duration: 450, ease: 'Sine.easeInOut' });
                U.sfx('recompensa');
                this.tintinear(plato);
                await oc.reaccion('acierto');
                this.ctx.decir({ voz: 'zoe', texto: frases[i] + ' ' + POR_QUE[id] }, { estado: 'acierto' });
                this.desvanecer(plato);
                await U.esperar(this, 800);
            }
            void scene;
        },

        /* ── Ronda 3: la cata con los ojos tapados ─────────────── */

        crearCucharita: function (sab, x, y) {
            var m = this.m(), s = 60 * m.k;
            var c = this.add.container(x, y).setDepth(30);
            var inn = this.add.container(0, 0);
            inn.add(D.imagen(this, 'cuchara_' + sab.id, s * 2.5));
            c.add(inn);
            c.in = inn;
            c.sab = sab; c.s = s;
            // Se mece suavemente sobre la barra mientras espera (solo c.in: el arrastre mueve c).
            if (!U.reducido()) {
                var mece = this.tweens.add({ targets: inn, angle: { from: -3.5, to: 3.5 }, duration: 1400 + Math.random() * 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
                c.once('destroy', function () { mece.stop(); });
            }
            return c;
        },

        rondaCata: async function () {
            var scene = this, m = this.m(), casa0 = m.bandeja;
            this.modo = 'cata';
            this.rn = 3;
            await this.barajarClientes();
            var L0 = this.cli.lengua;
            await this.ctx.decir({ voz: 'zoe', texto: 'Ahora es la hora de la cata. La lengua se tapa los ojos y prueba la cucharita que le des. Mira la tarjeta: ¿qué sabor pide?' });
            await this.decirGesto();
            var pedidos = this.sorteo.cata;
            var CATA = { fresa: { icono: 'corazon', txt: 'dulce' }, limon: { icono: 'chispa', txt: 'ácido' }, choco: { icono: 'helado', txt: 'chocolate' }, menta: { icono: 'estrella', txt: 'fresco' } };
            for (var r = 0; r < 3; r++) {
                var pide = SABORES.find(function (s) { return s.id === pedidos[r]; });
                // Tarjeta con la cara del sabor (dulce, ácido o chocolate).
                var tj = this.add.container(casa0.x, casa0.y - 32 * m.k).setDepth(12);
                var H = 250 * m.k, fw = H * 0.57;
                tj.add(D.imagen(this, 'tiquete', H));
                var g = this.add.graphics().setPosition(0, -H * 0.1);
                g.fillStyle(pide.col, 1); g.fillCircle(0, -fw * 0.04, fw * 0.28); g.fillStyle(pide.osc, 0.3); g.fillCircle(0, fw * 0.0, fw * 0.2);
                g.fillStyle(0x2b2b3b, 1);
                if (pide.id === 'limon') { g.fillCircle(-fw * 0.09, -fw * 0.1, 3); g.fillCircle(fw * 0.09, -fw * 0.1, 3); g.lineStyle(4, 0x2b2b3b, 1); g.beginPath(); g.arc(0, fw * 0.06, fw * 0.09, 3.4, 6.0); g.strokePath(); g.fillStyle(0x4dabf7, 1); g.fillEllipse(fw * 0.2, -fw * 0.1, 6, 11); }
                else { g.fillCircle(-fw * 0.09, -fw * 0.1, 3); g.fillCircle(fw * 0.09, -fw * 0.1, 3); g.lineStyle(4, 0x2b2b3b, 1); g.beginPath(); g.arc(0, -fw * 0.02, fw * 0.11, 0.3, 2.84); g.strokePath(); if (pide.id === 'fresa') { g.fillStyle(0xff4d6d, 0.6); g.fillCircle(-fw * 0.17, 0, 5); g.fillCircle(fw * 0.17, 0, 5); } }
                tj.add(g); tj.add(CATA[pide.id].icono === 'helado' ? D.imagen(this, 'bola_choco', fw * 0.3).setY(H * 0.27) : this.add.image(0, H * 0.27, A().textura(this, CATA[pide.id].icono, 96)).setDisplaySize(fw * 0.24, fw * 0.24));
                tj.setAlpha(0); tj.y -= 30;
                await U.tween(this, { targets: tj, alpha: 1, y: casa0.y - 32 * m.k, angle: { from: -9, to: 0 }, duration: 420, ease: 'Back.easeOut' });
                if (!U.reducido()) { var osc = this.tweens.add({ targets: tj, angle: { from: -2, to: 2 }, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }); tj.once('destroy', function () { osc.stop(); }); }
                // Tres cucharitas sobre el mostrador.
                var cuch = U.mezclar([pide].concat(U.mezclar(SABORES.filter(function (s) { return s.id !== pide.id; })).slice(0, 2))).map(function (s, i) { var c = scene.crearCucharita(s, m.F.sx(490 + i * 150), m.F.sy(467)); c.casa = { x: c.x, y: c.y }; c.setAlpha(0); scene.tweens.add({ targets: c, alpha: 1, duration: 300, delay: i * 120 }); return c; });
                // La lengua se pone un antifaz.
                var anti = this.add.graphics().setDepth(22); anti.fillStyle(0x23313f, 1); anti.fillRoundedRect(L0.cont.x - L0.radio * 0.9, L0.cont.y - L0.radio * 1.55, L0.radio * 1.8, L0.radio * 0.55, 10); anti.lineStyle(3, 0x111c27, 1); anti.strokeRoundedRect(L0.cont.x - L0.radio * 0.9, L0.cont.y - L0.radio * 1.55, L0.radio * 1.8, L0.radio * 0.55, 10);
                if (r === 0) await this.ctx.decir({ voz: 'zeus', texto: 'La tarjeta enseña cómo sabe lo que pide. Dale a la lengua la cucharita que sepa así.' });
                var ok = false;
                while (!ok) {
                    var elegida = await this.cucharaALengua(cuch, pide.id);
                    this.tweens.add({ targets: elegida, angle: -16, duration: 150, yoyo: true, delay: 150 });
                    await U.tween(this, { targets: elegida, x: L0.cont.x, y: L0.cont.y - L0.radio * 0.2, duration: 300 });
                    await L0.lamer(1);
                    if (elegida.sab.id === pide.id) { ok = true; U.sfx('miamMiam'); await L0.reaccion('acierto'); break; }
                    var dice = { fresa: 'dulce', limon: 'ácido', choco: 'a chocolate', menta: 'fresco' }[elegida.sab.id];
                    U.sfx('boing');
                    await this.ctx.decir({ voz: 'zeus', texto: 'Esa cucharita sabe ' + dice + '. ¡Prueba con otra!' });
                    await U.tween(this, { targets: elegida, x: elegida.casa.x, y: elegida.casa.y, duration: 420, ease: 'Back.easeOut' });
                }
                await this.ctx.decir({ voz: 'zoe', texto: { fresa: '¡Qué dulce! La lengua saborea el helado.', limon: '¡Qué ácido! Saboreamos con la lengua.', choco: '¡Qué rico chocolate!', menta: '¡Qué fresquito! La lengua saborea la menta.' }[pide.id] }, { estado: 'acierto' });
                this.desvanecer(tj); cuch.forEach(function (c) { scene.desvanecer(c); }); this.desvanecer(anti);
                await U.esperar(this, 500);
            }
        },

        cucharaALengua: function (cuch, correcto) {
            var scene = this, g = this.gesto();
            return new Promise(function (resolver) {
                var cur = null, dx = 0, dy = 0, holdTw = null, aro = null;
                var pista = U.crearPista(scene, 9000, function (cancelado) {
                    var c = cuch.find(function (q) { return q.sab.id === correcto; }), o = scene.cli.lengua;
                    if (g === 'mantener') return scene.ctx.mano({ punto: { x: c.x, y: c.y }, holdMs: 1400, cancelado: cancelado });
                    return scene.ctx.mano({ punto: { x: c.x, y: c.y }, holdMs: 300, cancelado: cancelado, arrastre: { dx: o.cont.x - c.x, dy: (o.cont.y - o.radio * 0.5) - c.y, durMs: 1200 } });
                });
                pista.reiniciar();
                function quitarAro() { if (holdTw) { holdTw.stop(); holdTw = null; } if (aro) { aro.destroy(); aro = null; } }
                function abajo(p) {
                    var hit0 = cuch.find(function (c) { return c.active && Phaser.Math.Distance.Between(p.x, p.y, c.x, c.y) < c.s * 0.9; });
                    if (g === 'mantener') {
                        // Mantener: el anillo se llena mientras el dedo sigue apretado; al llenarse la cucharita va a la lengua.
                        if (!hit0) return;
                        quitarAro(); pista.reiniciar(); scene.ctx.quitarMano(); U.sfx('pop');
                        aro = scene.add.graphics().setDepth(41);
                        var pr = { v: 0 };
                        holdTw = scene.tweens.add({
                            targets: pr, v: 1, duration: 900,
                            onUpdate: function () { aro.clear(); aro.lineStyle(9, 0xffd43b, 1); aro.beginPath(); aro.arc(hit0.x, hit0.y, hit0.s * 1.0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pr.v); aro.strokePath(); },
                            onComplete: function () {
                                quitarAro();
                                scene.input.off('pointerdown', abajo); scene.input.off('pointermove', mover); scene.input.off('pointerup', arriba);
                                pista.parar(); resolver(hit0);
                            }
                        });
                        return;
                    }
                    var hit = hit0; if (!hit) return; cur = hit; dx = hit.x - p.x; dy = hit.y - p.y; scene.tweens.killTweensOf(hit); hit.setDepth(40); pista.reiniciar(); scene.ctx.quitarMano(); U.sfx('pop'); }
                function mover(p) { if (cur) cur.setPosition(p.x + dx, p.y + dy); }
                function arriba() {
                    if (g === 'mantener') { quitarAro(); return; }
                    if (!cur) return;
                    var c = cur; cur = null; c.setDepth(30);
                    var o = scene.cli.lengua;
                    if (Phaser.Math.Distance.Between(c.x, c.y, o.cont.x, o.cont.y) > o.radio * 1.6) { scene.tweens.add({ targets: c, x: c.casa.x, y: c.casa.y, duration: 420, ease: 'Back.easeOut' }); return; }
                    scene.input.off('pointerdown', abajo); scene.input.off('pointermove', mover); scene.input.off('pointerup', arriba);
                    pista.parar(); resolver(c);
                }
                scene.input.on('pointerdown', abajo); scene.input.on('pointermove', mover); scene.input.on('pointerup', arriba);
            });
        },

        /* ── Ronda 4: el cono de tres bolas ────────────────────── */

        rondaCono: async function () {
            var scene = this, m = this.m();
            this.modo = 'cono';
            this.rn = 4;
            await this.barajarClientes();
            var secuencia = this.sorteo.seq.map(function (id) { return SABORES.find(function (q) { return q.id === id; }); });
            var NB = secuencia.length;
            this.secuenciaIds = secuencia.map(function (q) { return q.id; });
            await this.ctx.decir({ voz: 'zoe', texto: '¡Una comanda especial! Mira los colores de arriba abajo y sirve las bolas en el mismo orden. Luego se la llevas a la lengua.' });
            await this.decirGesto();
            // Comanda: tres bolitas de colores en una tarjeta.
            var cm = this.add.container(m.bandeja.x, m.bandeja.y - 16 * m.k).setDepth(12);
            var tw = 102 * m.k, paso = tw * 2.1 / (NB - 1);
            cm.add(D.imagen(this, 'tiquete', 330 * m.k));
            var marcas = [];
            secuencia.forEach(function (s, i) { var yy = -tw * 1.05 + i * paso; var b = scene.crearBola(s, tw * (NB > 3 ? 0.3 : 0.36)); b.setPosition(0, yy).setDepth(13); cm.add(b); marcas.push(b); });
            var chk = this.add.graphics(); cm.add(chk);
            cm.setAlpha(0); cm.y -= 30;
            await U.tween(this, { targets: cm, alpha: 1, y: m.bandeja.y - 16 * m.k, angle: { from: -9, to: 0 }, duration: 420, ease: 'Back.easeOut' });
            if (!U.reducido()) { var oscC = this.tweens.add({ targets: cm, angle: { from: -2, to: 2 }, duration: 1900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }); cm.once('destroy', function () { oscC.stop(); }); }
            var cono = this.crearCono();
            cono.setAlpha(0);
            await U.tween(this, { targets: cono, alpha: 1, duration: 350 });
            for (var i = 0; i < NB; i++) {
                var objetivo = secuencia[i], ok = false;
                while (!ok) {
                    var sab = await this.sacarBola(cono, objetivo.id);
                    if (sab.id === objetivo.id) { ok = true; var bola = this.ponerBola(cono, sab); U.sfx('recompensa'); this.tweens.add({ targets: marcas[i], scale: 1.25, duration: 200, yoyo: true }); chk.lineStyle(5, 0x2b8a3e, 1); chk.beginPath(); var yy2 = -tw * 1.05 + i * paso; chk.moveTo(tw * 0.3, yy2 - 4); chk.lineTo(tw * 0.38, yy2 + 6); chk.lineTo(tw * 0.5, yy2 - 12); chk.strokePath(); }
                    else {
                        U.sfx('boing');
                        var salpicadura = this.add.image(cono.x, cono.y - cono.r * (0.2 + cono.capas.length * 1.35), A().textura(this, 'chispa', 64)).setDisplaySize(60, 60).setTint(sab.col).setDepth(31);
                        this.tweens.add({ targets: salpicadura, y: salpicadura.y + 90, alpha: 0, duration: 500, onComplete: function () { salpicadura.destroy(); } });
                        this.ctx.decir({ voz: 'zeus', texto: 'Esa no es la bola que toca. ¡Mira el color de la comanda!' });
                    }
                }
            }
            this.ponerCereza(cono);
            await this.ctx.decir({ voz: 'zeus', texto: '¡Un cono altísimo! Llévaselo al cliente que lo saborea.' });
            await this.entregarCono(cono, 'lengua', 'helado');
            await this.ctx.decir({ voz: 'zoe', texto: '¡Qué rico! La lengua nos permite saborear.' }, { estado: 'acierto' });
            this.desvanecer(cono); this.cono = null; cono.capas.forEach(function (b) { scene.desvanecer(b); });
            if (cono.cereza) this.desvanecer(cono.cereza);
            this.desvanecer(cm);
            await U.esperar(this, 500);
            this.modo = '';
        },

        /* ── API ───────────────────────────────────────────────── */

        demo: async function () {
            var scene = this, m = this.m(), ctx = this.ctx;
            var t = ctx.textos || {};
            this.modo = 'demo';
            var plato = this.crearPlato('tambor');
            var casa = { x: m.plato.x, y: m.plato.y };
            plato.alpha = 0;
            await U.tween(this, { targets: plato, alpha: 1, y: casa.y, duration: 450, ease: 'Back.easeOut' });
            var limpiar = function () { scene.desvanecer(plato); ctx.quitarMano(); scene.modo = ''; };
            await ctx.decir({ voz: 'zoe', texto: t.demostracion || '¡Mira cómo se juega!' }, { minMs: 2200 });
            if (!ctx.vivo() || !ctx.enDemo()) return limpiar();
            await ctx.mano({ punto: { x: plato.x, y: plato.y }, holdMs: 600, onPresionar: function () { plato.tambor.sonar(); } });
            await U.esperar(this, 300);
            if (!ctx.vivo() || !ctx.enDemo()) return limpiar();
            var o = this.cli.oido;
            await ctx.mano({
                punto: { x: plato.x, y: plato.y }, holdMs: 300,
                arrastre: { dx: o.cont.x - plato.x, dy: (o.cont.y - o.radio * 0.9) - plato.y, durMs: 1100, soltarEnDestino: true },
                onDuranteArrastre: function () { scene.tweens.add({ targets: plato, x: o.cont.x, y: o.cont.y - o.radio * 0.9, scale: 0.55, duration: 1100, ease: 'Sine.easeInOut' }); }
            });
            if (!ctx.vivo()) return limpiar();
            U.sfx('recompensa'); plato.tambor.sonar();
            await o.reaccion('acierto');
            await ctx.decir({ voz: 'zoe', texto: t.demostracionAcierto || '¡Así se hace!' }, { estado: 'acierto', minMs: 1600 });
            await ctx.decir({ voz: 'zoe', texto: t.demostracionFin || '¡Ahora te toca a ti!' }, { minMs: 1200 });
            limpiar();
            await U.esperar(this, 400);
        },

        jugar: async function () {
            await this.rondaHelado();
            if (!this.ctx.vivo()) return;
            if (this.ganarNivel) await this.ganarNivel(0);
            await this.rondaPedidos();
            if (!this.ctx.vivo()) return;
            if (this.ganarNivel) await this.ganarNivel(1);
            await this.rondaCata();
            if (!this.ctx.vivo()) return;
            if (this.ganarNivel) await this.ganarNivel(2);
            await this.rondaCono();
            if (!this.ctx.vivo()) return;
            if (this.ganarNivel) await this.ganarNivel(3);
        },

        /** Cierre: el letrero de neón enciende a los cuatro estímulos y sus clientes; baile, confeti y título. */
        fiestaFinal: async function () {
            var scene = this, m = this.m();
            this.modo = 'final';
            this.ctx.decir({ voz: 'zoe', texto: '¡Excelente! Encontraste todas las parejas sensoriales.' });
            var pares = [{ id: 'campana', o: 'oido' }, { id: 'flor', o: 'nariz' }, { id: 'helado', o: 'lengua' }, { id: 'sol', o: 'ojo' }];
            this.neon = [];
            var x0 = m.w * 0.2, paso = (m.w * 0.68 - x0) / 3;
            for (var i = 0; i < pares.length; i++) {
                var p = pares[i], o = this.cli[p.o];
                var ico = this.add.container(x0 + i * paso, m.h * 0.2).setDepth(32);
                ico.add([this.add.circle(0, 0, 38, 0x1b2a4a).setStrokeStyle(4, COLOR[p.o]), p.id === 'helado' ? D.imagen(this, 'cono_fresa_vainilla', 64) : this.add.image(0, 0, A().textura(this, p.id, 128)).setDisplaySize(58, 58)]);
                ico.setScale(0.1);
                await U.tween(this, { targets: ico, scale: 1, duration: 350, ease: 'Back.easeOut' });
                this.neon.push({ x0: ico.x, y0: ico.y + 40, o: o, col: COLOR[p.o], t0: this.time.now });
                U.sfx('chispas');
                o.reaccion('acierto');
                await U.esperar(this, 550);
            }
            this.pulsar = true;
            U.confeti(this, 110);
            ORDEN.forEach(function (id) { scene.tweens.add({ targets: scene.cli[id].cont, y: scene.cli[id].cont.y - 22, duration: 280, yoyo: true, repeat: 7, ease: 'Sine.easeInOut' }); });
            var tt = L().titulo(this, '¡Ingeniero de Conexiones Sensoriales!', { y: m.h - 46, x: (m.w - 140) / 2, ancho: m.w - 190 });
            U.sfx('celebracion');
            await U.esperar(this, 3400);
            void tt;
        },

        update: function (time, delta) {
            var scene = this, dt = Math.min(delta || 16, 50) / 1000, m = this.m(), s = time / 1000;
            if (!this.fxG || !this.fxG.active) return;
            ORDEN.forEach(function (id) { if (scene.cli[id]) scene.cli[id].actualizar(time); });
            // Clientes: miran hacia lo que se está sirviendo.
            var foco = this.cono && this.cono.active ? this.cono : null;
            ORDEN.forEach(function (id) { var o = scene.cli[id]; if (foco) o.mirar(foco.x, foco.y); });
            D.actualizar(this, time);
            // Rayos de neón del final: del estímulo al cliente que lo percibe.
            var fx = this.fxG; fx.clear();
            if (this.neon) this.neon.forEach(function (n) {
                var tx = n.o.cont.x, ty = n.o.cont.y - n.o.radio;
                fx.lineStyle(10, n.col, 0.18); fx.lineBetween(n.x0, n.y0, tx, ty);
                fx.lineStyle(4, n.col, 0.9); fx.lineBetween(n.x0, n.y0, tx, ty);
                var k = ((s * 0.8) % 1); fx.fillStyle(0xffffff, 0.9); fx.fillCircle(n.x0 + (tx - n.x0) * k, n.y0 + (ty - n.y0) * k, 7);
            });
            if (this.destello && time - this.destello.t < 500) { var kk = (time - this.destello.t) / 500; fx.lineStyle(5 * (1 - kk) + 1, 0xffe066, 1 - kk); fx.strokeCircle(this.destello.x, this.destello.y, 20 + kk * 70); }
            // Vaho frío saliendo de la vitrina y polvo en la luz.
            var pg = this.polvoG; pg.clear();
            var V = m.vitrina, quieto = D.quieto();
            if (!quieto) for (var z = 0; z < 5; z++) { var zz = ((s * 0.25 + z / 5) % 1); pg.fillStyle(0xffffff, 0.14 * (1 - zz)); pg.fillCircle(V.x0 + (V.x1 - V.x0) * (0.06 + z * 0.1) + Math.sin(s + z) * 10 * m.k, V.y0 - zz * 40 * m.k, (14 + zz * 18) * m.k); }
            this.polvo.forEach(function (d) { d.y += d.v * dt; if (d.y > 1) d.y = 0; pg.fillStyle(0xfff6d0, 0.12 + 0.2 * Math.abs(Math.sin(s * 1.2 + d.f))); pg.fillCircle(m.w * 0.3 + d.x * m.w * 0.5, d.y * m.barra, d.r * m.k); });
            // Bolas del cono: se balancean un poquito mientras se apilan.
            if (this.cono && this.cono.active) {
                var cn = this.cono;
                cn.capas.forEach(function (b, i) { if (b.active) { b.x = cn.x + Math.sin(s * 3 + i) * (1 + i * 1.5); b.y = cn.y - cn.r * (0.2 + i * 1.35); b.depth = 23 + i; } });
                if (cn.cereza && cn.cereza.active) { var nn = cn.capas.length - 1; cn.cereza.x = cn.x + Math.sin(s * 3 + nn) * (1 + nn * 1.5); cn.cereza.y = cn.y - cn.r * (0.2 + nn * 1.35) - cn.r * 0.8 + cn.cereza.dy; cn.cereza.angle = Math.sin(s * 3) * 4; }
                if (!this.tweens.isTweening(cn)) cn.angle = Math.sin(s * 2) * (cn.capas.length * 0.8);
            }
        },

        estado: function () {
            return { modo: this.modo, cono: this.cono && this.cono.active ? this.cono.sabores.slice() : null };
        }
    };

    global.PedniaHeladeria = B.crearMotor({ id: 'heladeria', fondo: '#4fb7ac', extras: true, escena: escena });
})(typeof window !== 'undefined' ? window : this);
