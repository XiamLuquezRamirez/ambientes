/**
 * PedniaHeladeria — "La heladería del mar" (¿Con qué sentido sentimos el helado?, 3-4 años).
 *
 * Una playa con un camión de helados (arte del diseñador, ver diseno.js). La lengua es la protagonista y cada acierto
 * llena un vaso-cono gigante de helado.
 *   1. El helado      (reto del documento): un helado con chispas gotea sobre el mostrador; se toca la
 *                     burbuja de la lengua o se arrastra el helado. Lengüetazo con "¡Miam-miam!".
 *   2. Los sabores    en la ventanilla hay fresa, chocolate y limón: se toca una tina, sale un cono y se
 *                     lleva a la boca. La lengua reacciona a cada sabor (dulce, rico, ¡ácido!).
 *   3. ¿Qué se come?  en el mostrador aparecen tres cosas: solo una se saborea. Las demás van a su
 *                     sentido (la campana al oído, la flor a la nariz, el sol a los ojos).
 *   Final: la cereza cae sobre la copa y la lengua le da un gran lengüetazo.
 */
(function (global) {
    'use strict';

    var B = global.PedniaParejaBase;
    var U = B.util;
    var A = function () { return global.PedniaArte; };
    var D = global.PedniaHeladeriaDiseno;   // arte del diseñador (diseno.js); si una pieza no carga, simplemente no se muestra

    var SENTIDO = { campana: 'oido', flor: 'nariz', sol: 'ojo', manzana: 'lengua', galleta: 'lengua', menta: 'lengua' };
    var NOMBRE = { campana: 'La campana', flor: 'La flor', sol: 'El sol', manzana: 'la manzana', galleta: 'la galleta', menta: 'el helado de menta' };
    var COMO = { oido: 'se escucha con el oído', nariz: 'se huele con la nariz', ojo: 'se mira con los ojos' };
    var SABOR = {
        fresa: { voz: 'zoe', texto: '¡Mmm, fresa! Es dulce. La lengua saborea lo dulce.' },
        choco: { voz: 'zoe', texto: '¡Chocolate! ¡Qué rico sabor!' },
        limon: { voz: 'zeus', texto: '¡Uy, el limón es ácido! La lengua también siente lo ácido.' },
        menta: { voz: 'zeus', texto: '¡Menta! Es fresquita. La lengua también siente lo fresco.' }
    };

    /**
     * Sorteo de cada partida (para que el niño no se aprenda el juego). Se puede forzar por la URL:
     *   ?s1=fresa|choco        sabor de la bola de la ronda 1 (dulce, como dice el texto)
     *   ?s2=<bola>             segunda bola que cae a la copa (fresa, choco, limon, menta o vainilla)
     *   ?tinas=a,b,c           sabores de las 3 tinas de la ronda 2, de izquierda a derecha (fresa, choco, limon, menta)
     *   ?comida=a,b,c          orden de lo que se come en la ronda 3 (manzana, galleta, menta)
     *   ?s4=fresa|choco        sabor del helado que gotea en la ronda 4 (distinto de s1 si no se fuerza)
     *   ?nlam=5|6|7            gotas que hay que lamer en la ronda 4
     *   ?org=a,b,c,d           orden de las burbujas de los sentidos (oido, nariz, lengua, ojo)
     *   ?gav=1|-1              sentido de la gaviota
     * Gesto (verbo físico) de cada ronda, sorteado al empezar la partida (sin repetir el de la ronda anterior si se puede):
     *   ?g1=arrastrar|mantener   ronda 1: arrastrar el cono a la boca / mantener el dedo sobre la burbuja de la lengua
     *   ?g2=arrastrar|lanzar     ronda 2: arrastrar el cono a la boca / empujarlo con un deslizamiento rápido hacia la boca
     *   ?g3=tocar|arrastrar      ronda 3: tocar lo que se saborea / arrastrarlo hasta la burbuja de su sentido
     *   ?g4=tocar|deslizar       ronda 4: tocar cada gotita / pasar el dedo por encima de las gotitas
     */
    function sorteo(opciones) {
        var Q = new URLSearchParams((global.location && global.location.search) || '');
        var lista = function (k, validos, n) {
            var v = (Q.get(k) || '').split(',').filter(function (x) { return validos.indexOf(x) >= 0; });
            return v.length === n ? v : null;
        };
        var uno = function (k, validos) { var v = Q.get(k); return validos.indexOf(v) >= 0 ? v : null; };
        var dulces = ['fresa', 'choco'];
        var o = {};
        o.s1 = uno('s1', dulces) || U.mezclar(dulces)[0];
        o.s4 = uno('s4', dulces) || dulces.filter(function (x) { return x !== o.s1; })[0];
        var bolas = ['fresa', 'choco', 'limon', 'menta', 'vainilla'].filter(function (x) { return x !== o.s1; });
        o.s2 = uno('s2', bolas) || U.mezclar(bolas)[0];
        o.tinas = lista('tinas', ['fresa', 'choco', 'limon', 'menta'], 3) || U.mezclar(['fresa', 'choco', 'limon', 'menta']).slice(0, 3);
        o.comida = lista('comida', ['manzana', 'galleta', 'menta'], 3) || U.mezclar(['manzana', 'galleta', 'menta']);
        o.nlam = parseInt(Q.get('nlam'), 10);
        if (!(o.nlam >= 5 && o.nlam <= 7)) o.nlam = 5 + Math.floor(Math.random() * 3);
        o.org = lista('org', opciones, opciones.length) || U.mezclar(opciones.slice());
        o.gav = Q.get('gav') === '-1' ? -1 : (Q.get('gav') === '1' ? 1 : (Math.random() < 0.5 ? 1 : -1));
        var GS = { 1: ['arrastrar', 'mantener'], 2: ['arrastrar', 'lanzar'], 3: ['tocar', 'arrastrar'], 4: ['tocar', 'deslizar'] };
        o.g = {};
        for (var n = 1; n <= 4; n++) {
            var f = Q.get('g' + n);
            var opc = GS[n].filter(function (x) { return x !== o.g[n - 1]; });
            o.g[n] = GS[n].indexOf(f) >= 0 ? f : U.mezclar(opc)[0];
        }
        o.gavY = 50 + Math.random() * 45;
        o.gavV = 30 + Math.random() * 20;
        return o;
    }

    /** Pieza del diseñador de la copa para cada textura procedural que llega a aCopa. */
    var ARTE_COPA = { bola_fresa: 'bola_fresa', bola_choco: 'bola_choco', bola_limon: 'bola_limon', bola_menta: 'bola_menta', bola_vainilla: 'bola_ron', manzana: 'manzana', galleta: 'galleta' };

    var escena = {
        preload: function () {
            if (D) D.cargar(this);
        },

        create: function () {
            this.copa = [];
            this.modo = '';
            this.arr = B.arrastrador(this);
            var ops = ((this.reto && this.reto.opciones) || ['oido', 'nariz', 'lengua', 'ojo']).filter(function (o) { return o !== 'mano'; });
            this.sorteo = sorteo(ops);
            ops = this.sorteo.org;
            this.dibujarFondo();
            this.fila = B.filaOrganos(this, ops, { depth: 20 });
            this.organos = this.fila.organos;
            this.input.on('pointerdown', this.alTocar, this);
            this.input.on('pointermove', this.alMover, this);
            this.input.on('pointerup', this.alSoltar, this);
            var scene = this;
            this.scale.on('resize', function () { scene.dibujarFondo(); scene.fila.ubicar(); });
        },

        m: function () {
            var w = this.scale.width;
            var h = this.scale.height;
            // Camión de helados del diseño (1280×800): todo se mide en unidades del dibujo × k.
            var F = D.marco(this);
            return {
                w: w, h: h, F: F, k: F.k,
                mar: F.sy(293), arena: F.sy(427),
                cx: F.sx(548),                 // centro de la ventanilla del camión
                kw: 380 * F.k, kh: 280 * F.k,
                base: F.sy(560),
                obj: 135 * F.k,
                dyCasa: 0.6, dyCosa: 0.58,     // el pie de lo que se muestra queda sobre el mostrador
                r: this.fila ? this.fila.radio() : 60
            };
        },

        /* ── Escenario: la playa del camión de helados (fondo.svg) ── */

        /** Fondo cubriendo la pantalla + ambiente animado. Los elementos interactivos se miden sobre él. */
        dibujarFondo: function () {
            var m = this.m();
            var F = m.F;
            if (!this.fondoImg && D.hay(this, 'fondo')) this.fondoImg = this.add.image(0, 0, 'hd:fondo').setOrigin(0).setDepth(-31);
            if (this.fondoImg) this.fondoImg.setPosition(F.ox, F.oy).setDisplaySize(1280 * F.k, 800 * F.k);
            // El mostrador es el borde blanco de la ventanilla del camión (y≈432 del dibujo).
            this.mostrador = F.sy(432);
            if (!this.tinas) {
                this.crearTinas();
                // Las tinas aparecen en la ronda de sabores (en el reto del helado la ventanilla está vacía).
                this.tinas.forEach(function (tn) { tn.setVisible(false); });
            }
            this.ubicarTinas();
            this.dibujarCopa(m);
            D.montar(this);
            D.ubicar(this, F);
            if (!this.gaviota) this.gaviota = this.add.graphics().setDepth(-26);
        },

        crearTinas: function () {
            var scene = this;
            this.tinas = this.sorteo.tinas.map(function (s) {
                var c = scene.add.container(0, 0).setDepth(-12);
                var g = scene.add.graphics();
                var bola = D.imagen(scene, 'bola_' + s, 80, 'base');
                c.add([bola, g]);
                c.sabor = s;
                c.bola = bola;
                c.g = g;
                return c;
            });
        },

        ubicarTinas: function () {
            // Tres tinas sobre el mostrador de la ventanilla (más grandes que el hueco: se tocan con el dedo).
            var F = this.m().F;
            var tws = 84 * F.k;
            this.tinas.forEach(function (c, i) {
                c.setPosition(F.sx(458 + i * 90), F.sy(407));
                c.tw = tws;
                D.escalar(c.bola, 'bola_' + c.sabor, tws * 0.98);
                c.bola.setPosition(0, tws * 0.12);
                c.g.clear();
                c.g.fillStyle(0xced4da, 1);
                c.g.fillRoundedRect(-tws / 2, -tws * 0.06, tws, tws * 0.36, 6);
                c.g.fillStyle(0xf8f9fa, 1);
                c.g.fillRoundedRect(-tws / 2 + 3, -tws * 0.04, tws - 6, tws * 0.1, 4);
            });
        },

        /** Medidas de la pila de bolas sobre la boca de la copa-cono del fondo. */
        copaP: function () {
            var k = this.m().k;
            return { bola: 64 * k, otra: 58 * k, dx: 40 * k, dy: 36 * k, y0: -22 * k, off: 10 * k };
        },

        dibujarCopa: function (m) {
            // La copa es el cono grande del fondo (boca en x≈1003, y≈402): las bolas se apilan sobre su boca.
            var F = m.F;
            if (!this.copaCont) {
                this.copaCont = this.add.container(0, 0).setDepth(-10);
                this.bolasCont = this.add.container(0, 0);
                this.copaCont.add(this.bolasCont);
            }
            this.copaCont.cw = 100 * F.k;
            this.copaCont.setPosition(F.sx(1003), F.sy(404));
        },

        /** Añade una bola (o una galleta, manzana…) a la copa gigante. */
        aCopa: function (tex, desde) {
            var scene = this;
            var P = this.copaP();
            var i = this.copa.length;
            var esBola = /^bola_/.test(tex);
            var col = i % 3;
            var fila = Math.floor(i / 3);
            var lx = (col - 1) * P.dx + (fila % 2 ? P.off : 0);
            var ly = P.y0 - fila * P.dy;
            var tam = esBola ? P.bola : P.otra;
            var arte = ARTE_COPA[tex];
            var img = D.imagen(this, arte, tam).setDepth(30);
            var vuelo = this.add.container(desde.x, desde.y).setDepth(30);
            img.setPosition(0, 0);
            vuelo.add(img);
            this.copa.push(tex);
            return U.volarA(this, vuelo, this.copaCont.x + lx, this.copaCont.y + ly, 650, 1).then(function () {
                vuelo.remove(img);
                vuelo.destroy();
                img.setPosition(lx, ly).setAngle(esBola ? 0 : U.rnd(-25, 25));
                scene.bolasCont.add(img);
                scene.tweens.add({ targets: img, scaleY: { from: img.scaleY * 0.7, to: img.scaleY }, scaleX: { from: img.scaleX * 1.14, to: img.scaleX }, duration: 360, ease: 'Bounce.easeOut' });
                U.estallido(scene, scene.copaCont.x + lx, scene.copaCont.y + ly, { n: 8, dist: 60, tam: 16 });
            });
        },

        /* ── Objetos ───────────────────────────────────────────── */

        /**
         * Cono con su bola, con las piezas del diseñador (cono.svg + bola_*.svg), centrado en su alto total.
         * Medidas en unidades del dibujo: cono 201×297, bola 313×301 a escala 0.74 (un poco más ancha que la boca del cono).
         */
        componerCono: function (inn, c, tam, sabor) {
            var u = tam * 1.2 / 491.7;
            var cono = D.imagen(this, 'cono', 297 * u);
            cono.setPosition(0, 87.35 * u);
            // La bola se hunde 20 u en la boca del cono: su vientre (que acaba ~28 u antes de la base del dibujo, por los chorritos)
            // tapa el borde abultado del cono y no queda hueco entre ambos.
            var bola = D.imagen(this, 'bola_' + sabor, 313 * 0.74 * u, 'base');
            bola.setPosition(0, -13.15 * u);
            inn.add([cono, bola]);
            c.bola = bola;
            c.bolaTam = 313 * 0.74 * u;
            c.bolaPos = { x: 0, y: -124.5 * u };
            c.goteo = { x: 65 * u, y: -17 * u };
            c.gotaY = -17 * u;
            c.bolaAncho = 231.6 * u;
        },

        crearHelado: function (x, y, tam, sabor) {
            var c = this.add.container(x, y).setDepth(16);
            var inn = this.add.container(0, 0);
            c.add(inn);
            c.in = inn;
            if (!sabor) {
                // Cono con bola de fresa, cereza y chorrito, ya dibujado por el diseñador.
                var h = tam * 1.4;
                inn.add(D.imagen(this, 'cono_helado', h));
                var u = h / 403;
                c.goteo = { x: 49 * u, y: 52 * u };
                c.gotaY = 52 * u;
                c.bolaAncho = 175 * u;
            } else {
                this.componerCono(inn, c, tam, sabor);
            }
            c.tam = tam;
            c.sabor = sabor;
            return c;
        },

        crearCosa: function (id, x, y, tam) {
            var c = this.add.container(x, y).setDepth(16);
            var inn = this.add.container(0, 0);
            c.add(inn);
            c.in = inn;
            if (id === 'sol') {
                // El disco del diseñador con sus rayos girando despacio.
                var rayos = this.add.image(0, 0, D.rayos(this)).setDisplaySize(tam * 1.2, tam * 1.2);
                inn.add([rayos, D.imagen(this, 'sol', tam * 0.8)]);
                c.rayos = rayos;
                var vueltas = this.tweens.add({ targets: rayos, angle: 360, duration: 24000, repeat: -1 });
                c.once('destroy', function () { vueltas.stop(); });
            } else if (id === 'menta') {
                this.componerCono(inn, c, tam * 1.05, 'menta');
            } else if (id === 'manzana' || id === 'galleta') {
                inn.add(D.imagen(this, id, tam * 1.1));
            } else {
                // Campana y flor (sin arte nuevo): un poco más grandes en el camión para no verse chicas junto al resto.
                inn.add(this.add.image(0, 0, A().textura(this, id, 200)).setDisplaySize(tam * 1.15, tam * 1.15));
            }
            c.id = id;
            c.tam = tam;
            return c;
        },

        /**
         * Vida del objeto: al aparecer se aplasta y se estira (rebote) y luego respira y se balancea mientras espera.
         * Solo actúa sobre c.in, así no choca con los vuelos/arrastres que mueven el contenedor.
         */
        vida: function (c, retraso) {
            var inn = c && c.in;
            if (!inn || U.reducido()) return;
            var scene = this;
            var idle = [];
            inn.setScale(1.16, 0.8);
            this.tweens.add({
                targets: inn, scaleX: 1, scaleY: 1, duration: 560, delay: (retraso || 0) + 220, ease: 'Back.easeOut',
                onComplete: function () {
                    if (!c.scene || !inn.scene) return;
                    idle.push(scene.tweens.add({ targets: inn, scaleY: 1.045, scaleX: 0.978, duration: 900 + Math.random() * 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }));
                    idle.push(scene.tweens.add({ targets: inn, angle: { from: -2.5, to: 2.5 }, duration: 1400 + Math.random() * 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }));
                }
            });
            c.once('destroy', function () { idle.forEach(function (t) { t.stop(); }); });
        },

        gotear: function (c) {
            if (!c || !c.goteo || !c.visible) return;
            var x = c.x + c.goteo.x * c.scale;
            var y = c.y + c.goteo.y * c.scale;
            var sab = c.sabor || 'fresa';
            var color = D.COLOR[sab];
            var suelo = this.mostrador + 4;
            var scene = this;
            // La gota del diseñador nace pequeña, se hincha y cae estirándose.
            var d = D.imagen(this, 'gota_' + (sab === 'menta' ? 'limon' : sab), 24 * this.m().k).setDepth(15);
            if (sab === 'menta') d.setTint(0x9fe3bd);
            d.setPosition(x, y);
            var s = d.scaleX;
            d.setScale(0);
            this.tweens.add({ targets: d, scaleX: s, scaleY: s, duration: 220, ease: 'Back.easeOut' });
            this.tweens.add({ targets: d, scaleY: s * 1.3, scaleX: s * 0.9, delay: 300, duration: 500, ease: 'Quad.easeIn' });
            this.tweens.add({
                targets: d, y: suelo, delay: 220, duration: 650, ease: 'Quad.easeIn',
                onComplete: function () {
                    d.destroy();
                    var charco = scene.add.ellipse(x, suelo + 2, 6, 3, color, 0.85).setDepth(-9);
                    scene.tweens.add({ targets: charco, scaleX: 3, scaleY: 2, duration: 500, ease: 'Quad.easeOut' });
                    scene.tweens.add({ targets: charco, alpha: 0, delay: 4000, duration: 800, onComplete: function () { charco.destroy(); } });
                    scene.salpicar(x, suelo + 2, color);
                }
            });
        },

        /** Anillo que se abre donde cae una gota. */
        salpicar: function (x, y, color) {
            if (U.reducido()) return;
            var anillo = this.add.ellipse(x, y, 8, 4).setStrokeStyle(2, 0xffffff, 0.9).setDepth(-8);
            anillo.setFillStyle(color, 0.25);
            this.tweens.add({ targets: anillo, scaleX: 4, scaleY: 2.4, alpha: 0, duration: 520, ease: 'Quad.easeOut', onComplete: function () { anillo.destroy(); } });
        },

        /* ── Entrada ───────────────────────────────────────────── */

        /** Gesto sorteado de la ronda en curso. */
        gesto: function () { return this.sorteo.g[this.rn] || 'tocar'; },

        /** Frase corta que explica el gesto; se dice si cambia respecto a la ronda anterior. Las frases van literales para pre-generar la voz. */
        decirGesto: async function () {
            var g = this.gesto();
            if (this.rn > 1 && this.sorteo.g[this.rn - 1] === g) return;
            var T = {
                arrastrar: { voz: 'zoe', texto: 'Arrastra con tu dedito, sin soltarlo.' },
                mantener: { voz: 'zoe', texto: 'Deja tu dedito apretado un ratico sobre la burbuja.' },
                lanzar: { voz: 'zoe', texto: 'Dale un empujoncito rápido con tu dedito hacia la boca.' },
                tocar: { voz: 'zoe', texto: 'Toca con tu dedito.' }
            };
            if (T[g]) await this.ctx.decir(T[g]);
        },

        /** Anillo que se llena mientras se mantiene el dedo sobre una burbuja; al llenarse elige ese sentido. */
        empezarHold: function (id) {
            var scene = this;
            this.cancelarHold();
            if (!this.holdG) this.holdG = this.add.graphics().setDepth(50);
            var o = this.organos[id];
            var prog = { v: 0 };
            this.holdId = id;
            this.holdTw = this.tweens.add({
                targets: prog, v: 1, duration: 900,
                onUpdate: function () {
                    var gr = scene.holdG;
                    gr.clear();
                    gr.lineStyle(10, 0xffd43b, 1);
                    gr.beginPath();
                    gr.arc(o.cont.x, o.cont.y, o.radio * 1.08, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog.v);
                    gr.strokePath();
                },
                onComplete: function () { scene.cancelarHold(); scene.elegir(id); }
            });
        },

        cancelarHold: function () {
            if (this.holdTw) { this.holdTw.stop(); this.holdTw = null; }
            if (this.holdG) this.holdG.clear();
            this.holdId = null;
        },

        /** Destino de un deslizamiento: la burbuja cuya dirección se parece más a la del dedo. */
        burbujaHacia: function (desde, dir) {
            var scene = this, mejor = null, amin = 0.6;
            this.fila.orden.forEach(function (id) {
                var o = scene.organos[id].cont;
                var a = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(o.y - desde.y, o.x - desde.x) - dir));
                if (a < amin) { amin = a; mejor = id; }
            });
            return mejor;
        },

        alTocar: function (p) {
            if (this.pista) this.pista.reiniciar();
            this.ctx.quitarMano();
            var gs = this.gesto();
            if (this.modo === 'lengua') {
                if (gs === 'deslizar') { this.traza = [{ x: p.x, y: p.y }]; return; }
                var gt = this.gotas.find(function (g) { return !g.atrapada && Phaser.Math.Distance.Between(p.x, p.y, g.x, g.y) < 70; });
                if (gt) this.lamerGota(gt);
                return;
            }
            if (!this.esperando || this.ocupado) return;
            var c = this.enMano;
            if (c && Phaser.Math.Distance.Between(p.x, p.y, c.x, c.y) < c.tam * 0.55) {
                if (gs === 'mantener') return;
                if (gs === 'lanzar') { this.lanzando = c; this.traza = [{ x: p.x, y: p.y }]; return; }
                this.arr.empezar(c, p);
                return;
            }
            if (this.modo === 'sabores' && !this.enMano) {
                var tina = this.tinas.find(function (t) { return !t.usada && Phaser.Math.Distance.Between(p.x, p.y, t.x, t.y) < t.tw * 0.6; });
                if (tina) { this.servir(tina); return; }
            }
            if (this.modo === 'que') {
                var cosa = (this.cosas || []).find(function (k) { return Phaser.Math.Distance.Between(p.x, p.y, k.x, k.y) < k.tam * 0.55; });
                if (cosa && gs === 'arrastrar') { this.cosaArr = cosa; cosa.setDepth(40); this.arr.empezar(cosa, p); return; }
                if (cosa) { this.elegirCosa(cosa); return; }
            }
            var id = this.fila.en(p.x, p.y);
            if (id && this.enMano && gs === 'mantener') this.empezarHold(id);
            else if (id && this.enMano) this.elegir(id);
            else if (id) this.organos[id].reaccion('toca');
        },

        alMover: function (p) {
            if (this.holdId && this.fila.en(p.x, p.y) !== this.holdId) this.cancelarHold();
            if (this.traza && p.isDown) {
                if (this.modo === 'lengua') {
                    // Deslizar: las gotitas que toca el dedo en movimiento se lamen.
                    var scene2 = this;
                    this.gotas.slice().forEach(function (g) {
                        if (!g.atrapada && Phaser.Math.Distance.Between(p.x, p.y, g.x, g.y) < 70) scene2.lamerGota(g);
                    });
                    return;
                }
                this.traza.push({ x: p.x, y: p.y });
                if (this.traza.length > 8) this.traza.shift();
                if (this.lanzando) this.lanzando.angle = Phaser.Math.Clamp((p.x - this.traza[0].x) * 0.25, -18, 18);
            }
            if (!this.arr.cont || !p.isDown) return;
            this.arr.mover(p);
            var sobre = this.fila.en(p.x, p.y);
            var scene = this;
            this.fila.orden.forEach(function (id) { scene.organos[id].cont.setScale(id === sobre ? 1.12 : 1); });
        },

        alSoltar: function (p) {
            this.cancelarHold();
            if (this.modo === 'lengua') { this.traza = null; return; }
            if (this.lanzando) {
                // Lanzar: el cono no sigue al dedo; el sentido lo marca la dirección del empujón.
                var cl = this.lanzando, tr = this.traza || [];
                this.lanzando = null;
                this.traza = null;
                this.tweens.add({ targets: cl, angle: 0, duration: 200 });
                if (tr.length > 1 && this.esperando && !this.ocupado) {
                    var a0 = tr[0], a1 = tr[tr.length - 1];
                    if (Phaser.Math.Distance.Between(a0.x, a0.y, a1.x, a1.y) >= 40) {
                        var dest = this.burbujaHacia(cl, Math.atan2(a1.y - a0.y, a1.x - a0.x));
                        if (dest) { this.elegir(dest); return; }
                    }
                }
                this.tweens.add({ targets: cl, scaleX: { from: 1.1, to: 1 }, duration: 250 });
                return;
            }
            var r = this.arr.soltar(p);
            if (!r) return;
            var scene = this;
            if (this.cosaArr && this.modo === 'que') {
                // Arrastrar en la ronda 3: se suelta sobre la burbuja del sentido de esa cosa.
                var cs = this.cosaArr;
                this.cosaArr = null;
                this.fila.orden.forEach(function (id) { scene.organos[id].cont.setScale(1); });
                var so = this.fila.en(p.x, p.y);
                if (so && r.movido && this.esperando && !this.ocupado) {
                    if (SENTIDO[cs.id] === so) { this.elegirCosa(cs); return; }
                    U.sfx('boing');
                    this.organos[so].reaccion('error');
                }
                cs.setDepth(16);
                this.arr.devolver(cs, r.casa);
                return;
            }
            this.fila.orden.forEach(function (id) { scene.organos[id].cont.setScale(1); });
            var sobre = this.fila.en(p.x, p.y);
            if (r.movido && sobre && this.esperando && !this.ocupado) this.elegir(sobre);
            else this.arr.devolver(r.cont, this.casa);
        },

        elegir: function (id) {
            if (!this.esperando || this.ocupado) return;
            if (id === 'lengua') {
                this.esperando = false;
                if (this.resolver) this.resolver(id);
                return;
            }
            this.ocupado = true;
            var scene = this;
            U.sfx('boing');
            this.organos[id].reaccion('error');
            var c = this.enMano;
            if (c) {
                this.tweens.killTweensOf(c);
                this.tweens.add({ targets: c, x: this.casa.x, y: this.casa.y, angle: 0, duration: 420, ease: 'Back.easeOut' });
                this.tweens.add({ targets: c, scaleY: { from: 0.86, to: 1 }, duration: 420, ease: 'Bounce.easeOut' });
            }
            var r = this.reto || {};
            var linea = null;
            if (this.modo === 'helado') {
                (r.errores || []).forEach(function (e) { if (!linea && (e.objetos || []).indexOf(id) >= 0) linea = e; });
                linea = linea || r.errorOtro;
            }
            this.ctx.decir(linea || { voz: 'zeus', texto: '¡El helado es para saborear! ¿Con qué saboreamos?' });
            this.time.delayedCall(800, function () { scene.ocupado = false; });
        },

        esperarEleccion: function () {
            var scene = this;
            this.esperando = true;
            this.ocupado = false;
            return new Promise(function (r) { scene.resolver = r; });
        },

        /** El objeto llega junto a la boca y la lengua lo saborea. */
        saborear: async function (c, sabor) {
            var boca = this.organos.lengua;
            this.arr.cont = null;
            // Se acerca por encima de la burbuja de la boca, sin tapar las burbujas vecinas.
            await U.volarA(this, c, boca.cont.x - boca.radio * 0.3, boca.cont.y - boca.radio * 1.35, 600, 0.6);
            this.tweens.add({ targets: c, x: c.x + boca.radio * 0.35, angle: 18, duration: 220, yoyo: true, repeat: 1 });
            U.sfx('lamer');
            await boca.lamer(1);
            U.sfx('miamMiam');
            await boca.lamer(1);
            if (sabor === 'limon') {
                // ¡Ácido! La boca se frunce y tiembla.
                this.tweens.add({ targets: boca.cuerpo, scaleX: 0.72, scaleY: 1.12, duration: 160, yoyo: true, repeat: 2 });
                this.tweens.add({ targets: boca.cuerpo, angle: { from: -8, to: 8 }, duration: 70, yoyo: true, repeat: 5, onComplete: function () { boca.cuerpo.angle = 0; } });
                for (var i = 0; i < 3; i++) {
                    var l = this.add.graphics().setDepth(40);
                    l.lineStyle(4, 0xfab005, 1);
                    l.lineBetween(0, 0, 14, -8);
                    l.setPosition(boca.cont.x + boca.radio * (0.7 + i * 0.2), boca.cont.y - boca.radio * (0.6 - i * 0.4));
                    this.tweens.add({ targets: l, alpha: 0, x: l.x + 20, duration: 700, delay: i * 80, onComplete: function () { this.targets[0].destroy(); } });
                }
                await U.esperar(this, 500);
            } else {
                await boca.reaccion('acierto');
                U.estallido(this, boca.cont.x, boca.cont.y - boca.radio, { n: 8, tex: 'corazon', dist: 80, tam: 20 });
            }
        },

        /* ── Rondas ────────────────────────────────────────────── */

        rondaHelado: async function () {
            var scene = this;
            var m = this.m();
            this.modo = 'helado';
            this.rn = 1;
            this.casa = { x: m.cx, y: this.mostrador - m.obj * m.dyCasa };
            var c = this.enMano = this.crearHelado(this.casa.x, this.casa.y - 80, m.obj, this.sorteo.s1 === 'fresa' ? null : this.sorteo.s1);
            c.alpha = 0;
            this.vida(c, 350);
            this.tweens.add({ targets: c, alpha: 1, y: this.casa.y, duration: 650, ease: 'Bounce.easeOut' });
            this.goteo = this.time.addEvent({ delay: 1500, loop: true, callback: function () { if (!scene.arr.cont) scene.gotear(scene.enMano); } });
            await this.ctx.decir(this.reto.presentacion || { voz: 'zoe', texto: '¿Con qué parte de nuestro cuerpo sentimos su dulce sabor?' });
            await this.decirGesto();
            this.pista = U.crearPista(this, 9000, function (cancelado) {
                var b = scene.organos.lengua.cont;
                if (scene.gesto() === 'mantener') return scene.ctx.mano({ punto: { x: b.x, y: b.y }, holdMs: 1400, cancelado: cancelado, onPresionar: function () { scene.organos.lengua.reaccion('toca'); } });
                var cc = scene.enMano;
                if (!cc) return Promise.resolve();
                return scene.ctx.mano({ punto: { x: cc.x, y: cc.y }, holdMs: 300, cancelado: cancelado, arrastre: { dx: b.x - cc.x, dy: b.y - cc.y, durMs: 1100 } });
            });
            this.pista.reiniciar();
            await this.esperarEleccion();
            this.pista.parar(); this.pista = null;
            this.goteo.remove();
            this.ctx.quitarMano();
            await this.saborear(c, this.sorteo.s1);
            await this.ctx.decir(this.reto.acierto || { voz: 'zoe', texto: '¡Muy bien!' }, { estado: 'acierto' });
            this.enMano = null;
            var desde = { x: c.x, y: c.y };
            this.tweens.add({ targets: c, alpha: 0, duration: 300, onComplete: function () { c.destroy(); } });
            await this.aCopa('bola_' + this.sorteo.s1, desde);
            await this.aCopa('bola_' + this.sorteo.s2, desde);
        },

        rondaSabores: async function () {
            var scene = this;
            var m = this.m();
            this.modo = 'sabores';
            this.rn = 2;
            this.tinas.forEach(function (tn, i) {
                tn.setVisible(true);
                tn.alpha = 0;
                scene.tweens.add({ targets: tn, alpha: 1, y: { from: tn.y - 20, to: tn.y }, duration: 400, delay: i * 120, ease: 'Bounce.easeOut' });
            });
            this.casa = { x: m.cx, y: this.mostrador - m.obj * m.dyCasa };
            await this.ctx.decir({ voz: 'zoe', texto: '¡Prueba los sabores! Toca un sabor de la vitrina y llévalo a la boca.' });
            await this.decirGesto();
            this.probados = 0;
            this.tinas.forEach(function (t) { scene.tweens.add({ targets: t, scale: 1.08, duration: 500, yoyo: true, repeat: 1 }); });
            if (!U.reducido()) {
                // Las bolas esperan meciéndose en sus tinas.
                this.tinas.forEach(function (t, i) {
                    if (t.bola.originY > 0.7) t.idle = scene.tweens.add({ targets: t.bola, angle: { from: -2.5, to: 2.5 }, duration: 1100 + i * 170, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
                });
            }
            this.pista = U.crearPista(this, 8000, function (cancelado) {
                if (scene.enMano) {
                    var b = scene.organos.lengua.cont;
                    return scene.ctx.mano({ punto: { x: scene.enMano.x, y: scene.enMano.y }, holdMs: 300, cancelado: cancelado, arrastre: { dx: b.x - scene.enMano.x, dy: b.y - scene.enMano.y, durMs: scene.gesto() === 'lanzar' ? 450 : 900 } });
                }
                var t = scene.tinas.find(function (tt) { return !tt.usada; });
                if (!t) return Promise.resolve();
                return scene.ctx.mano({ punto: { x: t.x, y: t.y }, holdMs: 400, cancelado: cancelado });
            });
            this.pista.reiniciar();
            this.esperando = true;
            this.ocupado = false;
            await new Promise(function (r) { scene.finSabores = r; });
            this.pista.parar(); this.pista = null;
        },

        servir: async function (tina) {
            var scene = this;
            var m = this.m();
            this.ocupado = true;
            tina.usada = true;
            U.sfx('pop');
            // La bola salta de la tina a un cono que sube desde el mostrador.
            var c = this.crearHelado(this.casa.x, this.mostrador + 20, m.obj * 0.9, tina.sabor);
            c.bola.setVisible(false);
            c.alpha = 0;
            await U.tween(this, { targets: c, y: this.casa.y, alpha: 1, duration: 450, ease: 'Back.easeOut' });
            // La bola sale de la tina y cae sobre la boca del cono.
            var b = D.imagen(this, 'bola_' + tina.sabor, tina.tw * 0.98).setDepth(17);
            b.setPosition(tina.x, tina.y - tina.tw * 0.45);
            await U.volarA(this, b, c.x + c.bolaPos.x, c.y + c.bolaPos.y, 450, b.scale * c.bolaTam / (tina.tw * 0.98), null, 60);
            b.destroy();
            c.bola.setVisible(true);
            this.tweens.add({ targets: c.bola, scaleY: { from: c.bola.scaleY * 0.7, to: c.bola.scaleY }, scaleX: { from: c.bola.scaleX * 1.15, to: c.bola.scaleX }, duration: 340, ease: 'Bounce.easeOut' });
            if (tina.idle) { tina.idle.stop(); tina.bola.setAngle(0); }
            tina.bola.setAlpha(0.35);
            this.enMano = c;
            this.vida(c, 0);
            this.ocupado = false;
            this.esperando = true;
            this.goteo = this.time.addEvent({ delay: 1800, loop: true, callback: function () { if (!scene.arr.cont) scene.gotear(scene.enMano); } });
            await this.esperarEleccion();
            this.goteo.remove();
            await this.saborear(c, tina.sabor);
            var s = SABOR[tina.sabor];
            this.ctx.decir({ voz: s.voz, texto: s.texto }, { estado: 'acierto' });
            this.enMano = null;
            var desde = { x: c.x, y: c.y };
            this.tweens.add({ targets: c, alpha: 0, duration: 300, onComplete: function () { c.destroy(); } });
            await this.aCopa('bola_' + tina.sabor, desde);
            this.probados += 1;
            this.esperando = true;
            if (this.probados >= 3 && this.finSabores) {
                await U.esperar(this, 1200);
                this.finSabores();
            }
        },

        rondaQue: async function () {
            var scene = this;
            var m = this.m();
            this.modo = 'que';
            this.rn = 3;
            // Fuera las tinas: en el mostrador solo quedan las cosas a elegir.
            this.tinas.forEach(function (tn) { scene.tweens.add({ targets: tn, alpha: 0, duration: 300, onComplete: function () { tn.setVisible(false); } }); });
            await this.ctx.decir({ voz: 'zeus', texto: 'En el mostrador hay cosas. ¿Cuál podemos saborear con la lengua?' });
            await this.decirGesto();
            var comida = this.sorteo.comida;
            for (var ronda = 0; ronda < 3; ronda++) {
                var otras = U.mezclar(['campana', 'flor', 'sol']).slice(0, 2);
                var lista = U.mezclar([comida[ronda]].concat(otras));
                this.cosas = lista.map(function (id, i) {
                    var x = m.cx + (i - 1) * m.kw * 0.25;   // las tres cosas caben sobre el mostrador de la ventanilla
                    var tamC = m.obj * 0.64;
                    var yC = scene.mostrador - tamC * m.dyCosa;
                    var c = scene.crearCosa(id, x, yC, tamC);
                    c.alpha = 0;
                    c.y -= 40;
                    scene.vida(c, i * 120);
                    scene.tweens.add({ targets: c, alpha: 1, y: yC, duration: 450, delay: i * 120, ease: 'Bounce.easeOut' });
                    return c;
                });
                this.pista = U.crearPista(this, 8000, function (cancelado) {
                    var k = scene.cosas.find(function (c) { return SENTIDO[c.id] === 'lengua'; });
                    if (!k) return Promise.resolve();
                    if (scene.gesto() === 'arrastrar') { var bl = scene.organos.lengua.cont; return scene.ctx.mano({ punto: { x: k.x, y: k.y }, holdMs: 300, cancelado: cancelado, arrastre: { dx: bl.x - k.x, dy: bl.y - k.y, durMs: 1100 } }); }
                    return scene.ctx.mano({ punto: { x: k.x, y: k.y }, holdMs: 400, cancelado: cancelado });
                });
                this.pista.reiniciar();
                this.esperando = true;
                this.ocupado = false;
                await new Promise(function (r) { scene.resolverQue = r; });
                this.pista.parar(); this.pista = null;
                this.cosas.forEach(function (c) { scene.tweens.add({ targets: c, alpha: 0, y: c.y - 30, duration: 300, onComplete: function () { c.destroy(); } }); });
                this.cosas = [];
                await U.esperar(this, 500);
            }
        },

        /* ── Ronda 4: lengüetazos a las gotas ─────────────────── */

        soltarGota: function () {
            var scene = this;
            var m = this.m();
            var cono = this.conoL;
            var sab = cono.sabor;
            var color = D.COLOR[sab];
            var x = cono.x + U.rnd(-0.22, 0.22) * cono.bolaAncho * cono.scale;
            // Gota del diseñador del sabor: se forma en el borde de la bola y cae estirándose.
            var g = D.imagen(this, 'gota_' + sab, 58 * m.k).setDepth(17);
            g.setPosition(x, cono.y + cono.gotaY * cono.scale);
            var s0 = g.scaleX;
            g.setScale(0);
            this.tweens.add({ targets: g, scaleX: s0, scaleY: s0, duration: 240, ease: 'Back.easeOut' });
            g.y0 = cono.y;
            g.color = color;
            g.cae = this.tweens.add({
                targets: g, y: this.mostrador + 4, delay: 240, duration: 2600 / (1 + this.lamidas * 0.06), ease: 'Quad.easeIn',
                onComplete: function () {
                    if (g.atrapada) return;
                    var charco = scene.add.ellipse(g.x, scene.mostrador + 4, 8, 4, color, 0.85).setDepth(-9);
                    scene.tweens.add({ targets: charco, scaleX: 3.5, scaleY: 2, duration: 500 });
                    scene.tweens.add({ targets: charco, alpha: 0, delay: 3000, duration: 800, onComplete: function () { charco.destroy(); } });
                    scene.salpicar(g.x, scene.mostrador + 6, color);
                    g.destroy();
                    scene.gotas = scene.gotas.filter(function (q) { return q !== g; });
                }
            });
            this.gotas.push(g);
        },

        lamerGota: async function (g) {
            if (g.atrapada) return;
            g.atrapada = true;
            if (g.cae) g.cae.stop();
            var boca = this.organos.lengua;
            this.gotas = this.gotas.filter(function (q) { return q !== g; });
            this.lamidas += 1;
            U.sfx('miamMiam');
            this.tweens.add({ targets: g, x: boca.cont.x, y: boca.cont.y - boca.radio * 0.4, scale: g.scale * 0.5, alpha: 0.4, duration: 420, ease: 'Sine.easeIn', onComplete: function () { g.destroy(); } });
            await U.esperar(this, 380);
            boca.lamer(1);
            U.estallido(this, boca.cont.x, boca.cont.y - boca.radio, { n: 6, tex: 'corazon', dist: 90, colores: [0xf783ac] });
            if (this.lamidas === 3) this.ctx.decir({ voz: 'zoe', texto: '¡Ñam! La lengua saborea el helado dulce.' }, { estado: 'acierto' });
            if (this.lamidas >= this.sorteo.nlam && this.finLengua) {
                var fin = this.finLengua;
                this.finLengua = null;
                this.lluviaG.remove();
                await U.esperar(this, 500);
                await boca.reaccion('acierto');
                await this.ctx.decir({ voz: 'zeus', texto: '¡Muy bien! La lengua saborea el helado.' }, { estado: 'acierto' });
                fin();
            }
        },

        rondaLengua: async function () {
            var scene = this;
            var m = this.m();
            this.modo = 'lengua';
            this.rn = 4;
            this.gotas = [];
            this.lamidas = 0;
            this.tinas.forEach(function (tn) { scene.tweens.add({ targets: tn, alpha: 0, duration: 300, onComplete: function () { tn.setVisible(false); } }); });
            // El cono se asoma por la ventanilla (no sube al techo: ahí está el helado grande del camión y se confundirían).
            var tam = m.obj * 1.0;
            this.conoL = this.crearHelado(m.cx, this.mostrador - tam * 0.6, tam, this.sorteo.s4);
            this.conoL.setScale(0.2).setAlpha(0);
            this.tweens.add({ targets: this.conoL, scale: 1, alpha: 1, duration: 500, ease: 'Back.easeOut' });
            this.vida(this.conoL, 450);
            await U.esperar(this, 600);
            if (this.gesto() === 'deslizar') await this.ctx.decir({ voz: 'zeus', texto: '¡El helado se derrite! Pasa el dedo por las gotitas antes de que caigan para que la lengua las saboree.' });
            else await this.ctx.decir({ voz: 'zeus', texto: '¡El helado se derrite! Toca las gotitas antes de que caigan para que la lengua las saboree.' });
            this.lluviaG = this.time.addEvent({ delay: 1100, loop: true, callback: function () { if (scene.gotas.length < 3 && scene.lamidas < scene.sorteo.nlam) scene.soltarGota(); } });
            this.lluviaG.callback();
            this.pista = U.crearPista(this, 7000, function (cancelado) {
                var g = scene.gotas[0];
                if (!g) return Promise.resolve();
                if (scene.gesto() === 'deslizar') return scene.ctx.mano({ punto: { x: g.x - 60 * m.k, y: g.y - 20 * m.k }, holdMs: 200, cancelado: cancelado, arrastre: { dx: 120 * m.k, dy: 40 * m.k, durMs: 700 } });
                return scene.ctx.mano({ punto: { x: g.x, y: g.y }, holdMs: 300, cancelado: cancelado });
            });
            this.pista.reiniciar();
            await new Promise(function (r) { scene.finLengua = r; });
            this.pista.parar(); this.pista = null;
            this.ctx.quitarMano();
            this.gotas.forEach(function (g) { if (g.cae) g.cae.stop(); g.destroy(); });
            this.gotas = [];
            this.tweens.add({ targets: this.conoL, alpha: 0, y: this.conoL.y - 30, duration: 400, onComplete: function () { scene.conoL.destroy(); } });
            this.modo = '';
        },

        elegirCosa: async function (c) {
            var scene = this;
            if (this.ocupado) return;
            this.ocupado = true;
            var sentido = SENTIDO[c.id];
            if (sentido === 'lengua') {
                this.esperando = false;
                this.cosas = this.cosas.filter(function (k) { return k !== c; });
                await this.saborear(c, c.id);
                var frases = { manzana: '¡Crunch! La manzana se saborea con la lengua.', galleta: '¡Qué rica galleta! La lengua la saborea.', menta: '¡Helado de menta! Fresquito y dulce.' };
                this.ctx.decir({ voz: 'zoe', texto: frases[c.id] }, { estado: 'acierto' });
                var desde = { x: c.x, y: c.y };
                this.tweens.add({ targets: c, alpha: 0, duration: 250, onComplete: function () { c.destroy(); } });
                await this.aCopa(c.id === 'menta' ? 'bola_menta' : c.id, desde);
                await U.esperar(this, 500);
                this.ocupado = false;
                if (this.resolverQue) this.resolverQue();
                return;
            }
            // No se come: va a su propio sentido y se explica.
            var org = this.organos[sentido];
            this.cosas = this.cosas.filter(function (k) { return k !== c; });
            await U.volarA(this, c, org.cont.x, org.cont.y - org.radio * 1.35, 600, 0.8);
            if (sentido === 'ojo') org.gafas(true);
            if (sentido === 'oido') { var S = global.EncuentraSonidoSfx; if (S) S.reproducir('campana', { breve: true }); }
            if (sentido === 'nariz') U.sfx('sorber');
            await org.reaccion('acierto');
            this.ctx.decir({ voz: 'zeus', texto: NOMBRE[c.id] + ' no se come: ' + COMO[sentido] + '. ¡Busca lo que se saborea!' });
            this.tweens.add({ targets: c, alpha: 0, scale: c.scale * 0.5, duration: 400, onComplete: function () { c.destroy(); } });
            if (sentido === 'ojo') this.time.delayedCall(1300, function () { org.gafas(false); });
            this.ocupado = false;
            void scene;
        },

        /* ── API ───────────────────────────────────────────────── */

        demo: async function () {
            var m = this.m();
            this.modo = 'demo';
            await B.demoTambor(this, this.fila, m.cx, this.mostrador - m.obj * 0.36, m.obj * 0.8);
            this.modo = '';
        },

        jugar: async function () {
            await this.rondaHelado();
            if (!this.ctx.vivo()) return;
            if (this.ganarNivel) await this.ganarNivel(0);
            await this.rondaSabores();
            if (!this.ctx.vivo()) return;
            if (this.ganarNivel) await this.ganarNivel(1);
            await this.rondaQue();
            if (!this.ctx.vivo()) return;
            if (this.ganarNivel) await this.ganarNivel(2);
            await this.rondaLengua();
            if (!this.ctx.vivo()) return;
            if (this.ganarNivel) await this.ganarNivel(3);
        },

        fiestaFinal: async function () {
            var scene = this;
            var boca = this.organos.lengua;
            // Cae la cereza sobre la copa.
            var filas = Math.ceil(this.copa.length / 3);
            var cy;
            // La cereza del diseñador cae sobre la última bola, rebota y se bambolea.
            var P = this.copaP();
            var k = this.m().k;
            cy = this.copaCont.y + P.y0 - (filas - 1) * P.dy - P.bola * 0.4;
            var cer = D.imagen(this, 'cereza', 58 * k, 'base').setDepth(31);
            cer.setPosition(this.copaCont.x, -60);
            this.tweens.add({ targets: cer, y: cy + 4 * k, duration: 900, ease: 'Bounce.easeOut' });
            this.tweens.add({ targets: cer, angle: { from: -6, to: 6 }, delay: 900, duration: 240, yoyo: true, repeat: 5, onComplete: function () { cer.angle = 0; } });
            await U.esperar(this, 900);
            U.sfx('chispas');
            U.estallido(this, this.copaCont.x, cy, { n: 16, dist: 110 });
            await boca.lamer(1);
            U.sfx('miamMiam');
            U.sfx('celebracion');
            this.fila.orden.forEach(function (id, i) { scene.time.delayedCall(i * 120, function () { scene.organos[id].reaccion('acierto'); }); });
            U.confeti(this, 80);
            // Lluvia de chispas de colores.
            var m = this.m();
            for (var i = 0; i < 40; i++) {
                var ch = this.add.rectangle(U.rnd(0, m.w), -20, 5, 14, [0xe03131, 0x1c7ed6, 0x37b24d, 0xf59f00, 0xae3ec9][i % 5]).setDepth(70);
                this.tweens.add({ targets: ch, y: m.h + 20, angle: U.rnd(-360, 360), duration: U.rnd(1600, 2800), delay: U.rnd(0, 800), onComplete: function () { this.targets[0].destroy(); } });
            }
            await U.esperar(this, 2000);
        },

        update: function (time) {
            var m = this.m();
            var quieto = U.reducido() || !!(global.document && global.document.body.classList.contains('sin-animaciones'));
            // Sol, palmeras y destellos (diseno.js) + una gaviota por el cielo libre.
            D.actualizar(this, time);
            var gd = this.gaviota;
            gd.clear();
            if (!quieto) {
                var kk = m.k;
                var sg = this.sorteo;
                var gdx = ((time / 1000) * sg.gavV * kk) % (m.w + 200) - 100;
                if (sg.gav < 0) gdx = m.w - gdx;
                var gdy = m.F.sy(sg.gavY) + Math.sin(time / 900) * 20 * kk;
                var al = (6 + Math.sin(time / 150) * 6) * kk;
                gd.lineStyle(3, 0x495057, 1);
                gd.lineBetween(gdx - 14 * kk, gdy - al, gdx, gdy);
                gd.lineBetween(gdx, gdy, gdx + 14 * kk, gdy - al);
            }
            var foco = this.enMano ? { x: this.enMano.x, y: this.enMano.y } : (this.cosas && this.cosas[0] ? { x: this.cosas[0].x, y: this.cosas[0].y } : null);
            this.fila.actualizar(time, foco);
        },

        estado: function () {
            var scene = this;
            return {
                modo: this.modo,
                esperando: !!this.esperando,
                ocupado: !!this.ocupado,
                copa: this.copa.slice(),
                enMano: this.enMano ? { x: Math.round(this.enMano.x), y: Math.round(this.enMano.y) } : null,
                tinas: (this.tinas || []).map(function (t) { return { s: t.sabor, x: Math.round(t.x), y: Math.round(t.y), usada: !!t.usada }; }),
                cosas: (this.cosas || []).map(function (c) { return { id: c.id, x: Math.round(c.x), y: Math.round(c.y) }; }),
                organos: this.fila.orden.reduce(function (acc, id) { acc[id] = { x: Math.round(scene.organos[id].cont.x), y: Math.round(scene.organos[id].cont.y) }; return acc; }, {})
            };
        }
    };

    global.PedniaHeladeria = B.crearMotor({ id: 'heladeria', fondo: '#a5d8ff', extras: true, escena: escena });
})(typeof window !== 'undefined' ? window : this);
