/**
 * PedniaJardin — "El jardín del perfume" (¿Con qué sentido sentimos la flor?, 3-4 años).
 *
 * Un jardín con arco de rosas, cerca blanca, mariposas y un pajarito. La nariz es la protagonista.
 *   1. La flor        (reto del documento): una flor en su maceta suelta espirales de perfume; se toca la
 *                     burbuja de la nariz o se arrastra la maceta hasta ella. La nariz aspira y suelta corazones.
 *   2. Atrapa aromas  la nariz sale de su burbuja y el niño la mueve para atrapar el perfume que baja de las
 *                     flores. Si atrapa una nota del pajarito, la nota rebota hacia el oído (Zeus lo explica).
 *                     Cada aroma llena el frasco de perfume.
 *   3. ¿Dónde huele?  una flor se esconde en un arbusto y solo se ve su perfume salir; en otro se esconde el
 *                     pajarito que canta. Tocar el arbusto que huele.
 *   Final: el ramo del jarrón completo y la nariz da un gran respiro.
 */
(function (global) {
    'use strict';

    var B = global.PedniaParejaBase;
    var U = B.util;
    var A = function () { return global.PedniaArte; };
    var COLORES = ['amarilla', 'azul', 'morada', 'roja', 'blanca'];

    /* Recursos del diseñador (img/diseno): [clave, archivo, ancho y alto de rasterizado]. */
    var DIR = 'img/diseno/';
    var VER = '?v=20261214';
    var FW = 1280;
    var FH = 800;
    var ARTE = [
        ['fz:fondo', 'fondo.svg', 1920, 1200],
        ['fz:florero', 'florero.svg', 568, 557],
        ['fz:perfume', 'perfume.svg', 568, 645],
        ['fz:arbusto1', 'arbusto1.svg', 587, 390],
        ['fz:arbusto2', 'arbusto2.svg', 461, 339],
        ['fz:flor1', 'flor1.svg', 250, 444],
        ['fz:flor2', 'flor2.svg', 175, 425],
        ['fz:flor3', 'flor3.svg', 158, 428],
        ['fz:flor4', 'flor4.svg', 259, 594],
        ['fz:flor5', 'flor5.svg', 377, 466]
    ];
    /* Cada flor del diseño es un tallo suelto: a = punta del tallo (ancla), h = centro de la cabeza (fracciones). */
    var FLORES = {
        amarilla: { k: 'fz:flor1', a: [0.762, 0.985], h: [0.50, 0.18] },
        blanca: { k: 'fz:flor2', a: [0.896, 0.985], h: [0.52, 0.13] },
        morada: { k: 'fz:flor3', a: [0.069, 0.985], h: [0.52, 0.12] },
        roja: { k: 'fz:flor4', a: [0.042, 0.99], h: [0.53, 0.18] },
        azul: { k: 'fz:flor5', a: [0.024, 0.985], h: [0.74, 0.155] }
    };
    /* Medidas (en unidades del SVG recortado) del frasco y del florero. */
    var PERF = { w: 378.6, h: 429.9, oy: 22.5 + 0.9 * 429.9 };
    var FLOR_V = { w: 378.6, h: 371.4, oy: 51.7 + 0.95 * 371.4 };

    var escena = {
        create: function () {
            this.cayendo = [];
            this.ramo = [];
            this.mariposas = [];
            this.floresCerca = [];
            this.nivelPerfume = 0;
            this.modo = '';
            this.arr = B.arrastrador(this);
            var ops = ((this.reto && this.reto.opciones) || ['lengua', 'oido', 'nariz', 'ojo']).filter(function (o) { return o !== 'mano'; });
            this.dibujarFondo();
            this.fila = B.filaOrganos(this, ops, { depth: 20 });
            this.organos = this.fila.organos;
            this.crearMariposas();
            this.cargarArte();
            this.input.on('pointerdown', this.alTocar, this);
            this.input.on('pointermove', this.alMover, this);
            this.input.on('pointerup', this.alSoltar, this);
            var scene = this;
            this.scale.on('resize', function () { scene.dibujarFondo(); scene.fila.ubicar(); });
        },

        /* ── Recursos del diseñador ─────────────────────────────── */

        cargarArte: function () {
            var scene = this;
            var pend = ARTE.filter(function (a) { return !scene.textures.exists(a[0]); });
            this.arteLista = new Promise(function (res) {
                if (!pend.length) { scene.aplicarArte(); res(); return; }
                pend.forEach(function (a) { scene.load.svg(a[0], DIR + a[1] + VER, { width: a[2], height: a[3] }); });
                scene.load.once('complete', function () { scene.aplicarArte(); res(); });
                scene.load.start();
            });
        },

        /** Fondo 1280×800 a pantalla completa (cover), con un poco más de cielo recortado que de pasto. */
        mapa: function () {
            var w = this.scale.width;
            var h = this.scale.height;
            var k = Math.max(w / FW, h / FH);
            var dw = FW * k;
            var dh = FH * k;
            var ox = (w - dw) / 2;
            var oy = -(dh - h) * 0.3;
            return { k: k, ox: ox, oy: oy, dw: dw, dh: dh, sx: function (x) { return ox + x * k; }, sy: function (y) { return oy + y * k; } };
        },

        /** Cuando llega el arte: apaga lo dibujado a mano, pone el fondo y rehace frasco, jarrón y flores del jardín. */
        aplicarArte: function () {
            if (this.arte || !this.textures.exists('fz:fondo')) return;
            this.arte = true;
            var scene = this;
            this.floresCerca = [];
            this.fondoImg = this.add.image(0, 0, 'fz:fondo').setOrigin(0).setDepth(-31);
            // Fuentes de perfume: las flores del dibujo (cabezas tras la cerca y florecitas del borde), en unidades del fondo.
            [[96, 320], [192, 315], [256, 330], [344, 325], [400, 335], [960, 330], [1080, 315], [1208, 320], [1264, 335],
                [60, 456], [150, 458], [250, 455], [330, 456], [960, 456], [1060, 458], [1160, 455], [1250, 456]].forEach(function (p, i) {
                scene.floresCerca.push({ fx: p[0], fy: p[1], x: 0, y: 0, angle: 0, fase: i * 1.7 });
            });
            this.crearAmbiente();
            this.dibujarFondo();
            this.fila.ubicar();
        },

        /** Vida del jardín que no cambia el escenario: nubes, polen y pétalos. */
        crearAmbiente: function () {
            var scene = this;
            var F = this.mapa();
            this.nubes = [];
            [[120, 0.9, 14], [560, 0.7, 10], [980, 1.0, 17]].forEach(function (p, i) {
                var c = scene.add.container(F.sx(p[0]), F.sy(70 + i * 38)).setDepth(-30);
                for (var j = 0; j < 4; j++) {
                    c.add(scene.add.image(j * 38 - 57, (j % 2) * -10, A().textura(scene, 'humo', 128)).setTint(0xffffff).setDisplaySize(96, 72).setAlpha(0.55));
                }
                c.setScale(p[1] * F.k);
                c.vel = p[2];
                scene.nubes.push(c);
            });
            this.polen = [];
            for (var i = 0; i < 16; i++) {
                var t = this.add.image(0, 0, A().textura(this, 'chispa', 64)).setTint(i % 3 ? 0xfff3a0 : 0xffd6e7).setDepth(29).setAlpha(0);
                t.px = U.rnd(0.04, 0.96); t.py = U.rnd(0.35, 0.8); t.fase = Math.random() * 20; t.tam = U.rnd(8, 15);
                t.setDisplaySize(t.tam, t.tam);
                this.polen.push(t);
            }
            this.petalos = this.time.addEvent({
                delay: 2300, loop: true, callback: function () {
                    if (U.reducido() || scene.modo === 'atrapa' || scene.modo === 'brisa' || scene.modo === 'arbustos') return;
                    var m = scene.m();
                    var F2 = scene.mapa();
                    var x = F2.sx(U.rnd(470, 810));
                    var p = scene.add.ellipse(x, F2.sy(U.rnd(190, 330)), 11, 7, [0xf783ac, 0xffffff, 0xffd8e6][Math.floor(Math.random() * 3)]).setDepth(6);
                    scene.tweens.add({ targets: p, y: m.suelo + m.h * 0.28, x: x + U.rnd(-70, 70), angle: U.rnd(-300, 300), alpha: { from: 1, to: 0 }, duration: U.rnd(4200, 5600), ease: 'Sine.easeIn', onComplete: function () { p.destroy(); } });
                }
            });
            this.brisaAroma = this.time.addEvent({
                delay: 2100, loop: true, callback: function () {
                    if (U.reducido() || (scene.modo !== '' && scene.modo !== 'flor') || !scene.floresCerca.length) return;
                    var f = scene.floresCerca[Math.floor(Math.random() * scene.floresCerca.length)];
                    U.aroma(scene, f.x, f.y - 20, { n: 1, alto: 55, depth: 5 });
                }
            });
        },

        /** Flor del diseño (tallo suelto) con su ancla en la punta del tallo. */
        florImg: function (color, dh) {
            var d = FLORES[color || 'roja'] || FLORES.roja;
            var im = this.add.image(0, 0, d.k).setOrigin(d.a[0], d.a[1]);
            im.setDisplaySize(dh * im.width / im.height, dh);
            im.def = d;
            return im;
        },

        m: function () {
            var w = this.scale.width;
            var h = this.scale.height;
            var F = this.mapa();
            return {
                w: w, h: h,
                suelo: F.sy(440),
                cx: F.sx(638),
                aw: Math.min(w * 0.3, 360, h * 0.5),
                obj: Phaser.Math.Clamp(Math.min(w, h) * 0.2, 90, 170),
                r: this.fila ? this.fila.radio() : 60
            };
        },

        /* ── Escenario ──────────────────────────────────────────── */

        dibujarFondo: function () {
            if (!this.arte) return;
            var m = this.m();
            var F = this.mapa();
            this.fondoImg.setPosition(F.ox, F.oy).setDisplaySize(F.dw, F.dh);
            this.floresCerca.forEach(function (f) { f.x = F.sx(f.fx); f.y = F.sy(f.fy); });
            // El pajarito se posa en lo alto del arco del dibujo.
            this.ramaPajaro = { x: F.sx(690), y: F.sy(150) };
            if (!this.pajaro) this.crearPajaro();
            this.pajaro.setPosition(this.ramaPajaro.x, this.ramaPajaro.y).setScale(Math.max(0.8, F.k));
            this.dibujarMesa(m);
        },

        crearPajaro: function () {
            var p = this.add.container(0, 0).setDepth(-21);
            var g = this.add.graphics();
            g.fillStyle(0x1971c2, 1);
            g.fillEllipse(-14, 2, 16, 8);
            g.fillStyle(0x339af0, 1);
            g.fillCircle(0, -6, 13);
            g.fillStyle(0xd0ebff, 1);
            g.fillEllipse(3, -2, 14, 12);
            g.fillStyle(0x339af0, 1);
            g.fillCircle(6, -18, 9);
            g.fillStyle(0xfab005, 1);
            g.fillTriangle(13, -19, 21, -17, 13, -14);
            g.fillStyle(0x212529, 1);
            g.fillCircle(8, -20, 2);
            g.fillStyle(0xfab005, 1);
            g.fillRect(-3, 6, 2, 6);
            g.fillRect(3, 6, 2, 6);
            var alaG = this.add.graphics();
            alaG.fillStyle(0x1864ab, 1);
            alaG.fillEllipse(-4, -6, 16, 10);
            p.add([g, alaG]);
            p.ala = alaG;
            this.pajaro = p;
        },

        cantar: function (n) {
            var p = this.pajaro;
            var S = global.EncuentraSonidoSfx;
            if (S) S.acompanar('trino', { breve: true, vol: 0.45, pan: (p.x / this.scale.width) * 1.4 - 0.7 });
            this.tweens.add({ targets: p, angle: { from: -8, to: 8 }, duration: 120, yoyo: true, repeat: 2, onComplete: function () { p.angle = 0; } });
            this.tweens.add({ targets: p.ala, scaleY: 0.4, duration: 80, yoyo: true, repeat: 3 });
            if (n) U.notas(this, p.x, p.y - 20, n);
        },

        dibujarMesa: function (m) {
            var g = this.mesaG || (this.mesaG = this.add.graphics().setDepth(-12));
            g.clear();
            // Mesa de jardín bajo el arco: sostiene la maceta.
            var cx = m.cx;
            var y = m.suelo + m.h * 0.04;
            var mw = m.obj * 1.1;
            this.mesaY = y;
            g.fillStyle(0x000000, 0.14);
            g.fillEllipse(cx, y + m.obj * 0.42, mw * 1.1, 16);
            g.fillStyle(0x8a5a2b, 1);
            g.fillRect(cx - mw * 0.38, y, 9, m.obj * 0.4);
            g.fillRect(cx + mw * 0.38 - 9, y, 9, m.obj * 0.4);
            g.fillStyle(0x6b3e1f, 1);
            g.fillRect(cx - mw * 0.38, y + m.obj * 0.24, mw * 0.76, 6);
            g.fillStyle(0xc98a4b, 1);
            g.fillRoundedRect(cx - mw / 2, y - 10, mw, 18, 6);
            g.fillStyle(0xe3b07a, 1);
            g.fillRoundedRect(cx - mw / 2 + 4, y - 10, mw - 8, 6, 3);
            // Frasco de perfume (izquierda) sobre un tocón y jarrón del ramo (derecha).
            var fx = m.w * 0.16;
            var jx = m.w * 0.84;
            this.ponerFrascoYJarron(m, fx, jx, y);
        },

        /** Frasco de perfume y florero del diseño, cada uno sobre su tocón. Se crean una vez y se reajustan al cambiar el tamaño. */
        ponerFrascoYJarron: function (m, fx, jx, y) {
            // Frasco: el vidrio del dibujo es translúcido; el líquido rosa se pinta encima, dentro del vidrio.
            if (!this.frasco) {
                this.frasco = this.add.container(0, 0).setDepth(-10);
                var img = this.add.image(0, 0, 'fz:perfume');
                this.liquido = this.add.graphics();
                this.brilloFrasco = this.add.image(0, 0, A().textura(this, 'chispa', 64)).setTint(0xffffff).setAlpha(0);
                this.frasco.add([img, this.liquido, this.brilloFrasco]);
                this.frasco.img = img;
            }
            var H = m.obj * 1.25;
            var s = H / PERF.h;
            this.frasco.s = s;
            this.frasco.oy = m.obj * 0.64;
            this.frasco.tam = m.obj * 0.62;
            this.frasco.setPosition(fx, y - m.obj * 0.3);
            this.frasco.img.setOrigin(0.5, 0.9).setDisplaySize(PERF.w * s, H).setPosition(0, this.frasco.oy);
            this.brilloFrasco.setPosition((283 - 250) * s, this.frasco.oy + (150 - PERF.oy) * s).setDisplaySize(m.obj * 0.26, m.obj * 0.26);
            this.pintarPerfume();
            // Florero: las flores del ramo salen por detrás del jarrón, de modo que solo asoman las cabezas.
            if (!this.jarron) {
                this.jarron = this.add.container(0, 0).setDepth(-10);
                this.ramoCont = this.add.container(0, 0);
                var v = this.add.image(0, 0, 'fz:florero');
                this.jarron.add([this.ramoCont, v]);
                this.jarron.img = v;
            }
            var Hj = m.obj * 1.1;
            var sj = Hj / FLOR_V.h;
            var oyj = m.obj * 0.54;
            this.jarron.setPosition(jx, y - m.obj * 0.22);
            this.jarron.img.setOrigin(0.5, 0.95).setDisplaySize(FLOR_V.w * sj, Hj).setPosition(0, oyj);
            this.ramoCont.setPosition(7.9 * sj, oyj + (120 - FLOR_V.oy) * sj);
        },

        pintarPerfume: function (time) {
            var g = this.liquido;
            if (!g) return;
            var k = Math.min(1, this.nivelPerfume);
            g.clear();
            if (k <= 0) return;
            {
                // Medidas del vidrio en unidades del SVG: interior x 187..327, fondo y 277, alto máximo 164.
                var s = this.frasco.s;
                var oy = this.frasco.oy;
                var x0 = (187 - 250) * s;
                var x1 = (327 - 250) * s;
                var yb = oy + (277 - PERF.oy) * s;
                var yt = yb - 164 * k * s;
                var t = (time || 0) / 380;
                var pts = [];
                for (var i = 0; i <= 12; i++) {
                    var u = i / 12;
                    pts.push({ x: x0 + (x1 - x0) * u, y: yt + Math.sin(t + u * 6) * 1.6 * s * 2 });
                }
                pts.push({ x: x1, y: yb }, { x: x0, y: yb });
                g.fillStyle(0xf783ac, 0.62);
                g.fillPoints(pts, true);
                g.fillStyle(0xffdeeb, 0.7);
                g.fillRect(x0, yt + 2, x1 - x0, 2.5);
                g.fillStyle(0xffffff, 0.3);
                g.fillRect(x0 + 5 * s, yt + 6, 6 * s, Math.max(0, yb - yt - 14));
                return;
            }
        },

        crearMariposas: function () {
            // Mariposas del diseño (img/mariposa1-5.svg): SVG de Illustrator, se cargan con tamaño.
            var scene = this;
            var tam = Math.max(34, Math.min(54, this.scale.width * 0.05));
            for (var i = 0; i < 3; i++) {
                var c = this.add.container(0, 0).setDepth(30);
                var img = this.add.image(0, 0, A().textura(this, 'ala', 8)).setVisible(false);
                c.add(img);
                c.img = img;
                c.tam = tam;
                c.k = i;
                c.base = 1;
                c.fase = Math.random() * 10;
                this.mariposas.push(c);
            }
            var pend = [];
            for (var k = 1; k <= 5; k++) {
                if (!this.textures.exists('mariposa' + k)) { this.load.svg('mariposa' + k, 'img/mariposa' + k + '.svg?v=20261118', { width: 160, height: 160 }); pend.push(k); }
            }
            var poner = function () {
                scene.mariposas.forEach(function (mm) {
                    var clave = 'mariposa' + ((mm.k * 2) % 5 + 1);
                    if (!scene.textures.exists(clave)) return;
                    mm.img.setTexture(clave).setVisible(true);
                    mm.base = mm.tam / mm.img.width;
                    mm.img.setScale(mm.base);
                });
            };
            if (pend.length) { this.load.once('complete', poner); this.load.start(); } else poner();
        },

        /* ── Maceta con flor ────────────────────────────────────── */

        crearMaceta: function (x, y, color) {
            var m = this.m();
            var tam = m.obj;
            var c = this.add.container(x, y).setDepth(16);
            var flor = this.florImg(color, tam * 0.95);
            flor.setPosition(0, -tam * 0.16);
            var maceta = this.add.image(0, tam * 0.06, A().textura(this, 'maceta', 200)).setDisplaySize(tam * 0.52, tam * 0.52);
            c.add([flor, maceta]);
            c.flor = flor;
            c.tam = tam;
            return c;
        },

        /** Punto del mundo de un lugar de la maceta (x, y locales), con su giro y escala. */
        puntoMaceta: function (c, lx, ly) {
            var cs = Math.cos(c.rotation);
            var sn = Math.sin(c.rotation);
            return { x: c.x + (lx * cs - ly * sn) * c.scale, y: c.y + (lx * sn + ly * cs) * c.scale };
        },

        cabezaFlor: function (c) {
            var f = c.flor;
            var d = f.def;
            return this.puntoMaceta(c, f.x + (d.h[0] - d.a[0]) * f.displayWidth, f.y + (d.h[1] - d.a[1]) * f.displayHeight);
        },

        /** Donde el tallo entra en la maceta. */
        baseFlor: function (c) {
            return this.puntoMaceta(c, c.flor.x, c.flor.y);
        },

        /** La flor (sin maceta) se pone en el jarrón; `desde` es la punta de su tallo. */
        alRamo: function (color, desde) {
            var scene = this;
            var i = this.ramo.length;
            var dh = this.m().obj * 1.25;
            var ang = [-22, 18, -6, 30, -34, 8][i % 6];
            var cont = this.add.container(desde.x, desde.y).setDepth(17);
            var img = this.florImg(color, dh);
            cont.add(img);
            var ra = this.ramoCont;
            var destino = { x: this.jarron.x + ra.x + Math.sin(ang * Math.PI / 180) * 10, y: this.jarron.y + ra.y };
            this.ramo.push(null);
            var pos = this.ramo.length - 1;
            return U.volarA(this, cont, destino.x, destino.y, 650, 1).then(function () {
                cont.destroy();
                var fija = scene.florImg(color, dh);
                fija.setAngle(ang);
                fija.base = ang;
                fija.fase = Math.random() * 6;
                scene.ramo[pos] = fija;
                scene.ramoCont.add(fija);
                U.estallido(scene, destino.x, destino.y - dh * 0.8, { n: 10, dist: 70, tam: 18 });
            });
        },

        /* ── Entrada ───────────────────────────────────────────── */

        alTocar: function (p) {
            if (this.pista) this.pista.reiniciar();
            this.ctx.quitarMano();
            if (this.modo === 'brisa') {
                // un toque sobre el aroma lo empuja hacia la nariz
                var n = this.organos.nariz.cont;
                var q = this.puffs.find(function (c) { return !c.dentro && Phaser.Math.Distance.Between(p.x, p.y, c.x, c.y) < c.tam * 0.9; });
                if (q) {
                    var d = Phaser.Math.Distance.Between(q.x, q.y, n.x, n.y) || 1;
                    q.vx += (n.x - q.x) / d * 260; q.vy += (n.y - q.y) / d * 260;
                    U.sfx('pop');
                }
                return;
            }
            if (this.modo === 'flor' && this.esperando && !this.ocupado) {
                var c = this.maceta;
                if (c && Phaser.Math.Distance.Between(p.x, p.y, c.x, c.y - c.tam * 0.3) < c.tam * 0.55) {
                    this.arr.empezar(c, p);
                    return;
                }
                var id = this.fila.en(p.x, p.y);
                if (id) this.elegir(id);
                return;
            }
            if (this.modo === 'atrapa') {
                this.objetivoX = p.x;
                return;
            }
            if (this.modo === 'arbustos' && this.esperando && !this.ocupado) {
                var hit = null;
                (this.arbustos || []).forEach(function (a) {
                    if (!hit && Phaser.Math.Distance.Between(p.x, p.y, a.x, a.y - a.tam * 0.3) < a.tam * 0.55) hit = a;
                });
                if (hit) this.tocarArbusto(hit);
            }
        },

        alMover: function (p) {
            if (this.modo === 'brisa' && p.isDown) {
                var dx = p.x - p.prevPosition.x, dy = p.y - p.prevPosition.y;
                var R = this.m().obj * 0.75;
                this.puffs.forEach(function (c) {
                    if (c.dentro) return;
                    if (Phaser.Math.Distance.Between(p.x, p.y, c.x, c.y) < R) { c.vx = Phaser.Math.Clamp(c.vx + dx * 9, -520, 520); c.vy = Phaser.Math.Clamp(c.vy + dy * 9, -520, 520); }
                });
                return;
            }
            if (this.arr.cont && p.isDown) {
                this.arr.mover(p);
                var sobre = this.fila.en(p.x, p.y);
                var scene = this;
                this.fila.orden.forEach(function (id) { scene.organos[id].cont.setScale(id === sobre ? 1.12 : 1); });
            }
            if (this.modo === 'atrapa' && p.isDown) this.objetivoX = p.x;
        },

        alSoltar: function (p) {
            var r = this.arr.soltar(p);
            if (!r) return;
            var scene = this;
            this.fila.orden.forEach(function (id) { scene.organos[id].cont.setScale(1); });
            var sobre = this.fila.en(p.x, p.y);
            if (r.movido && sobre && this.esperando && !this.ocupado) this.elegir(sobre);
            else this.arr.devolver(r.cont, this.casaMaceta);
        },

        elegir: function (id) {
            if (!this.esperando || this.ocupado) return;
            if (id === this.correcto) {
                this.esperando = false;
                if (this.resolver) this.resolver(id);
                return;
            }
            this.ocupado = true;
            var scene = this;
            U.sfx('boing');
            this.organos[id].reaccion('error');
            // La maceta rebota suavemente y vuelve a su sitio (documento).
            var c = this.maceta;
            if (c) {
                this.tweens.killTweensOf(c);
                this.tweens.add({ targets: c, x: this.casaMaceta.x, y: this.casaMaceta.y, angle: 0, duration: 420, ease: 'Back.easeOut' });
                this.tweens.add({ targets: c, scaleY: { from: 0.86, to: 1 }, duration: 420, ease: 'Bounce.easeOut' });
            }
            var r = this.reto || {};
            var linea = null;
            (r.errores || []).forEach(function (e) { if (!linea && (e.objetos || []).indexOf(id) >= 0) linea = e; });
            this.ctx.decir(linea || r.errorOtro || { voz: 'zoe', texto: '¡Inténtalo otra vez!' });
            this.time.delayedCall(800, function () { scene.ocupado = false; });
        },

        esperarEleccion: function (correcto) {
            var scene = this;
            this.correcto = correcto;
            this.esperando = true;
            this.ocupado = false;
            return new Promise(function (r) { scene.resolver = r; });
        },

        /* ── Ronda 1: la flor del documento ───────────────────── */

        rondaFlor: async function () {
            var scene = this;
            var m = this.m();
            this.modo = 'flor';
            this.casaMaceta = { x: m.cx, y: this.mesaY - m.obj * 0.2 };
            var c = this.maceta = this.crearMaceta(this.casaMaceta.x, this.casaMaceta.y - 60);
            c.alpha = 0;
            this.tweens.add({ targets: c, alpha: 1, y: this.casaMaceta.y, duration: 700, ease: 'Bounce.easeOut' });
            this.perfumeMaceta = this.time.addEvent({
                delay: 900, loop: true, callback: function () {
                    if (scene.maceta) { var hc = scene.cabezaFlor(scene.maceta); U.aroma(scene, hc.x, hc.y, { n: 3, alto: 90 }); }
                }
            });
            U.sfx('sshhBloom');
            await this.ctx.decir(this.reto.presentacion || { voz: 'zeus', texto: '¿Con qué parte de nuestro cuerpo olemos su perfume?' });
            this.pista = U.crearPista(this, 9000, function (cancelado) {
                var n = scene.organos.nariz.cont;
                return scene.ctx.mano({ punto: { x: n.x, y: n.y }, holdMs: 500, cancelado: cancelado, onPresionar: function () { scene.organos.nariz.reaccion('toca'); } });
            });
            this.pista.reiniciar();
            await this.esperarEleccion('nariz');
            this.pista.parar();
            this.ctx.quitarMano();
            this.arr.cont = null;
            // La flor se acerca a la nariz, que aspira suavemente.
            var nariz = this.organos.nariz;
            // La maceta se posa justo encima de la burbuja de la nariz (sin tapar las vecinas).
            await U.volarA(this, c, nariz.cont.x - nariz.radio * 0.25, nariz.cont.y - nariz.radio * 1.3, 650, 0.5);
            this.perfumeMaceta.remove();
            U.sfx('sorber');
            var hc = this.cabezaFlor(c);
            U.aroma(this, hc.x, hc.y, { n: 10, hacia: { x: nariz.cont.x, y: nariz.cont.y + nariz.radio * 0.2 }, ms: 900, paso: 60 });
            await U.esperar(this, 500);
            U.sfx('sshhBloom');
            await nariz.reaccion('acierto');
            await this.ctx.decir(this.reto.acierto || { voz: 'zeus', texto: '¡Muy bien!' }, { estado: 'acierto' });
            // La flor va al jarrón y la maceta se va.
            var desde = this.baseFlor(c);
            this.maceta = null;
            this.tweens.add({ targets: c, alpha: 0, duration: 300, onComplete: function () { c.destroy(); } });
            await this.alRamo(null, desde);
        },

        /* ── Ronda 2: atrapa los aromas ───────────────────────── */

        rondaAtrapa: async function () {
            var scene = this;
            var m = this.m();
            var nariz = this.organos.nariz;
            this.modo = 'atrapa';
            this.atrapados = 0;
            var meta = 5;
            nariz.libre = true;
            nariz.flotar = false;
            this.lineaNariz = m.h - m.r * 1.45 - m.r * 2.25;
            this.objetivoX = nariz.cont.x;
            await U.tween(this, { targets: nariz.cont, y: this.lineaNariz, scale: 1.15, duration: 600, ease: 'Back.easeOut' });
            nariz.base.y = this.lineaNariz;
            await this.ctx.decir({ voz: 'zoe', texto: '¡Las flores sueltan perfume! Mueve la nariz para atrapar el aroma rosado.' });
            this.lluvia = this.time.addEvent({
                delay: 1500, loop: true, callback: function () {
                    var r = Math.random();
                    if (r < 0.72) scene.soltarAroma();
                    else scene.soltarNota();
                }
            });
            this.lluvia.callback();
            this.pista = U.crearPista(this, 8000, function (cancelado) {
                var a = scene.cayendo.find(function (c) { return c.tipo === 'aroma' && c.y > scene.scale.height * 0.3; });
                if (!a) return Promise.resolve();
                var x = a.x;
                return scene.ctx.mano({
                    punto: { x: nariz.cont.x, y: nariz.cont.y }, holdMs: 250, cancelado: cancelado,
                    arrastre: { dx: x - nariz.cont.x, dy: 0, durMs: 700, soltarEnDestino: true },
                    onDuranteArrastre: function () { scene.objetivoX = x; }
                });
            });
            this.pista.reiniciar();
            await new Promise(function (r) { scene.finAtrapa = r; });
            this.lluvia.remove();
            this.pista.parar();
            this.cayendo.forEach(function (c) { scene.tweens.add({ targets: c.img, alpha: 0, duration: 300, onComplete: function () { c.img.destroy(); } }); });
            this.cayendo = [];
            // La nariz vuelve a su burbuja.
            nariz.libre = false;
            nariz.flotar = true;
            this.modo = '';
            var pos = this.fila.pos(this.fila.orden.indexOf('nariz'));
            await U.tween(this, { targets: nariz.cont, x: pos.x, y: pos.y, scale: 1, duration: 600, ease: 'Sine.easeInOut' });
            this.fila.ubicar();
            void meta;
        },

        soltarAroma: function () {
            var flor = this.floresCerca[Math.floor(Math.random() * this.floresCerca.length)];
            var x = Phaser.Math.Clamp(flor.x, this.scale.width * 0.12, this.scale.width * 0.88);
            var c = this.add.container(x, flor.y - 30).setDepth(28);
            // Nube de perfume: volutas rosadas con un espiral y un brillo (bien visible).
            for (var i = 0; i < 5; i++) {
                var h = this.add.image(U.rnd(-16, 16), U.rnd(-12, 12), A().textura(this, 'humo', 64)).setTint(i % 2 ? 0xf06595 : 0xfaa2c1).setDisplaySize(44, 44).setAlpha(0.9);
                c.add(h);
            }
            var espiral = this.add.graphics();
            espiral.lineStyle(3, 0xc2255c, 0.8);
            espiral.beginPath();
            for (var k = 0; k <= 24; k++) {
                var an = k * 0.5;
                var rr = 2 + k * 0.7;
                if (k === 0) espiral.moveTo(Math.cos(an) * rr, Math.sin(an) * rr);
                else espiral.lineTo(Math.cos(an) * rr, Math.sin(an) * rr);
            }
            espiral.strokePath();
            c.add(espiral);
            var brillo = this.add.image(10, -10, A().textura(this, 'chispa', 64)).setDisplaySize(20, 20).setTint(0xfff0f6);
            c.add(brillo);
            c.alpha = 0;
            this.tweens.add({ targets: c, alpha: 1, duration: 400 });
            U.aroma(this, flor.x, flor.y - 30, { n: 3, alto: 40 });
            this.cayendo.push({ tipo: 'aroma', img: c, x: x, y: c.y, vy: this.scale.height / U.rnd(9, 11), fase: Math.random() * 6 });
        },

        soltarNota: function () {
            this.cantar(0);
            var p = this.pajaro;
            var img = this.add.container(p.x, p.y - 20).setDepth(28);
            var n = this.add.image(0, 0, A().textura(this, 'nota', 64)).setDisplaySize(32, 32).setTint(0x1c7ed6);
            img.add(n);
            this.cayendo.push({ tipo: 'nota', img: img, x: p.x, y: p.y - 20, vy: this.scale.height / U.rnd(8, 10), fase: Math.random() * 6 });
        },

        moverCayendo: function (time, dt) {
            var scene = this;
            var nariz = this.organos.nariz;
            // La nariz sigue el dedo con suavidad.
            if (this.modo === 'atrapa' && this.objetivoX != null) {
                var w = this.scale.width;
                var tx = Phaser.Math.Clamp(this.objetivoX, w * 0.1, w * 0.9);
                var vx = (tx - nariz.cont.x) * Math.min(1, dt * 7);
                nariz.cont.x += vx;
                nariz.cont.angle = Phaser.Math.Clamp(vx * 0.8, -14, 14);
            }
            this.cayendo = this.cayendo.filter(function (c) {
                if (c.fuera) return false;
                c.y += c.vy * dt;
                var x = c.x + Math.sin(time / 600 + c.fase) * 30;
                c.img.setPosition(x, c.y);
                c.img.angle = Math.sin(time / 500 + c.fase) * 10;
                if (scene.modo === 'atrapa' && !scene.ocupado2 &&
                    Phaser.Math.Distance.Between(x, c.y, nariz.cont.x, nariz.cont.y) < nariz.radio * 1.05) {
                    scene.atrapar(c);
                    return false;
                }
                if (c.y > scene.scale.height - scene.m().r * 2.6) {
                    scene.tweens.add({ targets: c.img, alpha: 0, duration: 300, onComplete: function () { c.img.destroy(); } });
                    return false;
                }
                return true;
            });
        },

        atrapar: function (c) {
            var scene = this;
            var nariz = this.organos.nariz;
            if (c.tipo === 'aroma') {
                U.sfx('sorber');
                this.tweens.add({ targets: c.img, x: nariz.cont.x, y: nariz.cont.y + nariz.radio * 0.2, scale: 0.2, alpha: 0, duration: 380, ease: 'Quad.easeIn', onComplete: function () { c.img.destroy(); } });
                nariz.reaccion('acierto');
                this.atrapados += 1;
                this.nivelPerfume = this.atrapados / 5;
                this.tweens.add({ targets: this.frasco, scale: { from: 1.15, to: 1 }, duration: 380, ease: 'Back.easeOut' });
                this.pintarPerfume();
                U.estallido(this, this.frasco.x, this.frasco.y - this.frasco.tam * 0.4, { n: 6, tex: 'corazon', dist: 50, tam: 16 });
                if (this.atrapados === 2) this.ctx.decir({ voz: 'zeus', texto: '¡Mmm! ¡La nariz huele el perfume de las flores!' }, { estado: 'acierto' });
                if (this.atrapados >= 5 && this.finAtrapa) {
                    var fin = this.finAtrapa;
                    this.finAtrapa = null;
                    U.sfx('magia');
                    this.ctx.decir({ voz: 'zoe', texto: '¡Llenaste el frasco de perfume!' }, { estado: 'acierto' });
                    this.time.delayedCall(1200, fin);
                }
                return;
            }
            // Una nota no se huele: rebota hacia el oído.
            U.sfx('boing');
            var ear = this.organos.oido;
            this.tweens.add({ targets: nariz.cont, angle: { from: -15, to: 15 }, duration: 90, yoyo: true, repeat: 1 });
            U.volarA(this, c.img, ear.cont.x, ear.cont.y - ear.radio * 0.4, 600, 0.6).then(function () {
                c.img.destroy();
                ear.reaccion('acierto');
            });
            this.cantar(0);
            if (!this.dijoNota || this.time.now - this.dijoNota > 6000) {
                this.dijoNota = this.time.now;
                this.ctx.decir({ voz: 'zeus', texto: '¡Esa es una nota del pajarito! Las notas se escuchan con el oído. La nariz busca el aroma.' });
            }
            void scene;
        },

        /* ── Ronda 3: ¿dónde huele? ───────────────────────────── */

        rondaArbustos: async function () {
            var scene = this;
            var m = this.m();
            this.modo = 'arbustos';
            var tam = m.obj * 0.95;
            var y = m.suelo + m.h * 0.13;
            this.arbustos = [0.34, 0.5, 0.66].map(function (k, i) {
                var img = scene.add.image(m.w * k, y + 30, i === 1 ? 'fz:arbusto2' : 'fz:arbusto1').setOrigin(0.5, 0.92);
                var ancho = tam * (i === 1 ? 1.2 : 1.4);
                img.setDisplaySize(ancho, ancho * img.height / img.width);
                img.setDepth(18);
                img.alpha = 0;
                scene.tweens.add({ targets: img, alpha: 1, y: y, duration: 500, delay: i * 120, ease: 'Back.easeOut' });
                // Respira despacito mientras espera.
                img.baseSY = img.scaleY;
                scene.tweens.add({ targets: img, scaleY: img.baseSY * 1.035, duration: 1500 + i * 260, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 700 + i * 200 });
                return { img: img, x: m.w * k, y: y, tam: tam, contenido: null };
            });
            await this.ctx.decir({ voz: 'zeus', texto: '¡Una flor se escondió en un arbusto! Busca de dónde sale el perfume.' });
            var colores = U.mezclar(COLORES).slice(0, 3);
            for (var ronda = 0; ronda < 3; ronda++) {
                var orden = U.mezclar([0, 1, 2]);
                this.arbustos.forEach(function (a) { a.contenido = null; });
                this.arbustos[orden[0]].contenido = 'flor';
                if (ronda > 0) this.arbustos[orden[1]].contenido = 'pajaro';
                this.florColor = colores[ronda];
                var conFlor = this.arbustos[orden[0]];
                var intensidad = ronda === 2 ? 2 : 4;
                this.aromaArbusto = this.time.addEvent({
                    delay: 1400, loop: true, callback: function () {
                        // El perfume sale de entre las hojas del arbusto.
                        U.aroma(scene, conFlor.x + U.rnd(-25, 25), conFlor.y - conFlor.tam * 0.45, { n: intensidad, alto: 70, depth: 19 });
                    }
                });
                this.aromaArbusto.callback();
                var conPajaro = this.arbustos.find(function (a) { return a.contenido === 'pajaro'; });
                this.cantoArbusto = conPajaro ? this.time.addEvent({
                    delay: 2600, loop: true, callback: function () {
                        var S = global.EncuentraSonidoSfx;
                        if (S) S.acompanar('trino', { breve: true, vol: 0.4 });
                        U.notas(scene, conPajaro.x, conPajaro.y - conPajaro.tam * 0.6, 2);
                        scene.tweens.add({ targets: conPajaro.img, angle: { from: -3, to: 3 }, duration: 90, yoyo: true, repeat: 2 });
                    }
                }) : null;
                this.pista = U.crearPista(this, 9000, function (cancelado) {
                    return scene.ctx.mano({ punto: { x: conFlor.x, y: conFlor.y - conFlor.tam * 0.3 }, holdMs: 400, cancelado: cancelado });
                });
                this.pista.reiniciar();
                this.esperando = true;
                this.ocupado = false;
                await new Promise(function (r) { scene.resolverArbusto = r; });
                this.pista.parar();
                this.aromaArbusto.remove();
                if (this.cantoArbusto) this.cantoArbusto.remove();
            }
            this.arbustos.forEach(function (a) { scene.tweens.killTweensOf(a.img); scene.tweens.add({ targets: a.img, alpha: 0, y: a.y + 30, duration: 400, onComplete: function () { a.img.destroy(); } }); });
            this.arbustos = [];
            this.modo = '';
        },

        sacudir: function (a) {
            U.sfx('crujido');
            this.tweens.add({ targets: a.img, angle: { from: -6, to: 6 }, duration: 80, yoyo: true, repeat: 3, onComplete: function () { a.img.angle = 0; } });
            for (var i = 0; i < 5; i++) {
                var h = this.add.ellipse(a.x + U.rnd(-30, 30), a.y - a.tam * 0.5, 10, 6, 0x40c057).setDepth(19);
                this.tweens.add({ targets: h, y: h.y + U.rnd(40, 70), x: h.x + U.rnd(-30, 30), angle: U.rnd(-180, 180), alpha: 0, duration: 800, onComplete: function () { this.targets[0].destroy(); } });
            }
        },

        tocarArbusto: async function (a) {
            var scene = this;
            this.ocupado = true;
            this.sacudir(a);
            if (a.contenido === 'flor') {
                this.esperando = false;
                var c = this.crearMaceta(a.x, a.y - a.tam * 0.2, this.florColor);
                c.maceta = c.list[1];
                c.maceta.setVisible(false);
                c.setDepth(17);
                c.y = a.y;
                await U.tween(this, { targets: c, y: a.y - a.tam * 0.45, duration: 500, ease: 'Back.easeOut' });
                var nariz = this.organos.nariz;
                await U.volarA(this, c, nariz.cont.x - nariz.radio * 0.25, nariz.cont.y - nariz.radio * 1.2, 650, 0.5);
                var hc = this.cabezaFlor(c);
                U.sfx('sorber');
                U.aroma(this, hc.x, hc.y, { n: 8, hacia: { x: nariz.cont.x, y: nariz.cont.y + nariz.radio * 0.2 }, ms: 800, paso: 60 });
                await U.esperar(this, 400);
                await nariz.reaccion('acierto');
                var frases = ['¡La encontraste por su perfume! La nariz la huele.', '¡Muy bien! El olor nos dice dónde está la flor.', '¡Qué nariz tan buena! Encontraste todas las flores.'];
                this.ctx.decir({ voz: 'zeus', texto: frases[Math.min(2, this.ramo.length - 1)] }, { estado: 'acierto' });
                var desde = this.baseFlor(c);
                this.tweens.add({ targets: c, alpha: 0, duration: 250, onComplete: function () { c.destroy(); } });
                await this.alRamo(this.florColor, desde);
                await U.esperar(this, 600);
                this.ocupado = false;
                if (this.resolverArbusto) this.resolverArbusto();
                return;
            }
            if (a.contenido === 'pajaro') {
                // Sale el pajarito cantando: eso se escucha, no se huele.
                var p = this.add.container(a.x, a.y - a.tam * 0.4).setDepth(19);
                var g = this.add.graphics();
                g.fillStyle(0xfab005, 1);
                g.fillCircle(0, 0, 12);
                g.fillStyle(0xfff3bf, 1);
                g.fillEllipse(3, 3, 12, 9);
                g.fillStyle(0xe67700, 1);
                g.fillTriangle(10, -2, 18, 0, 10, 3);
                g.fillStyle(0x212529, 1);
                g.fillCircle(5, -4, 2);
                p.add(g);
                var S = global.EncuentraSonidoSfx;
                if (S) S.acompanar('trino', { breve: false, vol: 0.55 });
                var ear = this.organos.oido;
                U.notas(this, a.x, a.y - a.tam * 0.5, 3, { x: ear.cont.x, y: ear.cont.y });
                ear.reaccion('acierto');
                this.tweens.add({ targets: p, x: this.scale.width + 60, y: this.scale.height * 0.1, duration: 1600, ease: 'Sine.easeIn', onComplete: function () { p.destroy(); } });
                a.contenido = null;
                if (this.cantoArbusto) { this.cantoArbusto.remove(); this.cantoArbusto = null; }
                await this.ctx.decir({ voz: 'zeus', texto: '¡Era el pajarito! Su canto se escucha con el oído. Busca el arbusto que huele a flor.' });
                this.ocupado = false;
                return;
            }
            await this.ctx.decir({ voz: 'zoe', texto: 'Aquí no hay perfume. ¡Busca el humito rosado!' });
            this.ocupado = false;
            void scene;
        },

        /* ── API ───────────────────────────────────────────────── */

        /* ── Ronda 4: la brisa lleva el aroma hasta la nariz ──── */

        soplarPuff: function () {
            var m = this.m();
            var x = this.jarron.x + U.rnd(-20, 20), y = this.jarron.y - m.obj * 0.5;
            var tam = m.obj * 0.62;
            var c = this.add.container(x, y).setDepth(30);
            var nube = this.add.image(0, 0, A().textura(this, 'humo', 128)).setTint(0xe64980).setDisplaySize(tam * 1.5, tam * 1.5).setAlpha(0.8);
            var flor = this.florImg('roja', tam * 0.8);
            flor.setOrigin(flor.def.h[0], flor.def.h[1]);
            c.add([nube, flor]);
            c.tam = tam; c.vx = U.rnd(-40, 40); c.vy = -30; c.fase = Math.random() * 6; c.dentro = false;
            c.setScale(0.2);
            this.tweens.add({ targets: c, scale: 1, duration: 400, ease: 'Back.easeOut' });
            U.sfx('pop');
            this.puffs.push(c);
        },

        moverBrisa: function (time, dt) {
            var scene = this;
            var m = this.m();
            var nariz = this.organos.nariz;
            var meta = 5;
            this.puffs.forEach(function (c) {
                if (c.dentro || !c.active) return;
                var f = Math.exp(-dt * 1.7);
                c.vx *= f; c.vy *= f;
                c.vy -= 10 * dt;                                   // flota hacia arriba muy despacio
                c.x += (c.vx + Math.sin(time / 600 + c.fase) * 14) * dt;
                c.y += c.vy * dt;
                c.x = Phaser.Math.Clamp(c.x, c.tam * 0.6, m.w - c.tam * 0.6);
                c.y = Phaser.Math.Clamp(c.y, m.h * 0.14, m.h - c.tam * 0.5);
                if (Phaser.Math.Distance.Between(c.x, c.y, nariz.cont.x, nariz.cont.y) < m.r * 1.25) scene.absorber(c);
            });
            if (this.fase4 && this.sopladas + this.puffs.filter(function (c) { return !c.dentro; }).length < meta && this.puffs.filter(function (c) { return !c.dentro; }).length < 2 && time > this.proxPuff) {
                this.proxPuff = time + 1300;
                this.soplarPuff();
            }
        },

        absorber: async function (c) {
            if (c.dentro) return;
            c.dentro = true;
            var nariz = this.organos.nariz;
            this.sopladas += 1;
            U.sfx('sorber');
            this.tweens.add({ targets: c, x: nariz.cont.x, y: nariz.cont.y, scale: 0.2, alpha: 0, duration: 380, onComplete: function () { c.destroy(); } });
            nariz.reaccion('acierto');
            U.estallido(this, nariz.cont.x, nariz.cont.y - nariz.radio, { n: 6, tex: 'corazon', dist: 90, colores: [0xf783ac] });
            this.puffs = this.puffs.filter(function (q) { return q !== c; });
            if (this.sopladas < 5) {
                if (this.sopladas === 2) this.ctx.decir({ voz: 'zoe', texto: '¡Mmm! La nariz huele el perfume de la flor.' }, { estado: 'acierto' });
            } else if (this.finBrisa) {
                var fin = this.finBrisa;
                this.finBrisa = null;
                this.fase4 = false;
                await U.esperar(this, 500);
                await this.ctx.decir({ voz: 'zeus', texto: '¡Muy bien! Con la brisa, la nariz huele el perfume de las flores.' }, { estado: 'acierto' });
                fin();
            }
        },

        rondaBrisa: async function () {
            var scene = this;
            var m = this.m();
            this.modo = 'brisa';
            this.puffs = [];
            this.sopladas = 0;
            this.proxPuff = 0;
            this.fase4 = true;
            await this.ctx.decir({ voz: 'zoe', texto: '¡Llegó la brisa! Empuja con el dedo el aroma de la flor hasta la nariz.' });
            this.pista = U.crearPista(this, 8000, function (cancelado) {
                var c = scene.puffs.find(function (q) { return !q.dentro; });
                var n = scene.organos.nariz.cont;
                if (!c) return Promise.resolve();
                return scene.ctx.mano({ punto: { x: c.x - m.obj * 0.3, y: c.y }, holdMs: 250, cancelado: cancelado, arrastre: { dx: n.x - c.x + m.obj * 0.3, dy: n.y - c.y, durMs: 1100 } });
            });
            this.pista.reiniciar();
            await new Promise(function (r) { scene.finBrisa = r; });
            this.pista.parar();
            this.ctx.quitarMano();
            this.puffs.forEach(function (c) { if (c.active) c.destroy(); });
            this.puffs = [];
            this.modo = '';
        },

        esperarArte: function () {
            return Promise.race([this.arteLista, U.esperar(this, 6000)]);
        },

        demo: async function () {
            await this.esperarArte();
            var m = this.m();
            this.modo = 'demo';
            await B.demoTambor(this, this.fila, m.cx, (this.mesaY || m.suelo) - m.obj * 0.3, m.obj * 0.8);
            this.modo = '';
        },

        jugar: async function () {
            await this.esperarArte();
            await this.rondaFlor();
            if (!this.ctx.vivo()) return;
            if (this.ganarNivel) await this.ganarNivel(0);
            await this.rondaAtrapa();
            if (!this.ctx.vivo()) return;
            if (this.ganarNivel) await this.ganarNivel(1);
            await this.rondaArbustos();
            if (!this.ctx.vivo()) return;
            if (this.ganarNivel) await this.ganarNivel(2);
            await this.rondaBrisa();
            if (!this.ctx.vivo()) return;
            if (this.ganarNivel) await this.ganarNivel(3);
        },

        fiestaFinal: async function () {
            var scene = this;
            var nariz = this.organos.nariz;
            // El jarrón brilla, las mariposas vienen al ramo y la nariz da un gran respiro.
            this.tweens.add({ targets: this.jarron, scale: 1.25, duration: 500, yoyo: true, ease: 'Sine.easeInOut' });
            this.mariposas.forEach(function (mm, i) { mm.alRamo = true; mm.fase = i * 2; });
            U.aroma(this, this.jarron.x, this.jarron.y - this.m().obj * 0.4, { n: 12, hacia: { x: nariz.cont.x, y: nariz.cont.y }, ms: 1300, paso: 80 });
            U.sfx('sorber');
            await U.esperar(this, 900);
            U.sfx('celebracion');
            this.fila.orden.forEach(function (id, i) { scene.time.delayedCall(i * 120, function () { scene.organos[id].reaccion('acierto'); }); });
            U.confeti(this, 80);
            var m = this.m();
            for (var i = 0; i < 24; i++) {
                var petalo = this.add.ellipse(U.rnd(0, m.w), -20, 14, 9, [0xf783ac, 0xfcc419, 0xcc5de8, 0xffffff][i % 4]).setDepth(70);
                this.tweens.add({ targets: petalo, y: m.h + 20, x: petalo.x + U.rnd(-80, 80), angle: U.rnd(-360, 360), duration: U.rnd(2200, 3400), delay: U.rnd(0, 900), onComplete: function () { this.targets[0].destroy(); } });
            }
            await U.esperar(this, 2000);
        },

        update: function (time, delta) {
            var dt = Math.min(delta || 16, 50) / 1000;
            var scene = this;
            var m = this.m();
            var quieto = U.reducido();
            this.floresCerca.forEach(function (f) { if (!quieto) f.angle = Math.sin(time / 900 + f.fase) * 5; });
            if (this.maceta && !this.arr.cont && !quieto) this.maceta.flor.angle = Math.sin(time / 700) * 4;
            // Mariposas que revolotean (al final se juntan en el ramo).
            this.mariposas.forEach(function (mm, i) {
                var t = time / 1000 + mm.fase;
                var cx = mm.alRamo ? scene.jarron.x : m.w * (0.3 + 0.4 * ((i + 0.5) / 3));
                var cy = mm.alRamo ? scene.jarron.y - m.obj * 0.55 : m.h * (0.32 + 0.06 * i);
                var rx = mm.alRamo ? 40 : m.w * 0.22;
                var nx = cx + Math.sin(t * 0.5 + i) * rx;
                var ny = cy + Math.sin(t * 1.3) * (mm.alRamo ? 18 : 40);
                mm.scaleX = nx < mm.x ? -1 : 1;
                mm.x = nx;
                mm.y = ny;
                var ab = quieto ? 1 : 0.25 + 0.75 * Math.abs(Math.sin(t * 10));
                mm.img.scaleX = mm.base * ab;
            });
            this.animarJardin(time, dt, m, quieto);
            if (this.cayendo.length || this.modo === 'atrapa') this.moverCayendo(time, dt);
            if (this.modo === 'brisa') this.moverBrisa(time, dt);
            var foco = null;
            if (this.maceta) foco = this.cabezaFlor(this.maceta);
            else if (this.cayendo.length) foco = { x: this.cayendo[0].img.x, y: this.cayendo[0].img.y };
            else if (this.mariposas.length) foco = { x: this.mariposas[0].x, y: this.mariposas[0].y };
            this.fila.actualizar(time, foco);
        },

        /** Vida del jardín (solo con el arte del diseñador): nubes, polen, ramo, pajarito y perfume. */
        animarJardin: function (time, dt, m, quieto) {
            if (!this.arte) return;
            if (this.nubes && !quieto) {
                this.nubes.forEach(function (c) { c.x += c.vel * dt; if (c.x > m.w + 220) c.x = -220; });
            }
            if (this.polen) {
                this.polen.forEach(function (p) {
                    p.setAlpha(quieto ? 0.4 : 0.15 + 0.6 * Math.abs(Math.sin(time / 700 + p.fase)));
                    if (quieto) { p.setPosition(m.w * p.px, m.h * p.py); return; }
                    p.setPosition(m.w * p.px + Math.sin(time / 1300 + p.fase) * 34, m.h * p.py + Math.cos(time / 1700 + p.fase) * 24 - ((time / 90 + p.fase * 40) % 40));
                });
            }
            if (!quieto) {
                this.ramo.forEach(function (f) { if (f && f.base !== undefined) f.angle = f.base + Math.sin(time / 800 + f.fase) * 2.5; });
                if (this.pajaro && this.ramaPajaro) {
                    this.pajaro.y = this.ramaPajaro.y + Math.sin(time / 520) * 1.3;
                    if (time > (this.proxAla || 0) && this.modo !== 'atrapa') {
                        this.proxAla = time + U.rnd(3500, 6500);
                        var p = this.pajaro;
                        this.tweens.add({ targets: p.ala, scaleY: 0.4, duration: 90, yoyo: true, repeat: 3 });
                        this.tweens.add({ targets: p, angle: { from: -6, to: 6 }, duration: 160, yoyo: true, repeat: 1, onComplete: function () { p.angle = 0; } });
                    }
                }
                if (this.nivelPerfume > 0) this.pintarPerfume(time);
                if (this.brilloFrasco) {
                    var b = Math.sin(time / 900);
                    this.brilloFrasco.setAlpha(b > 0 ? Math.pow(b, 6) * 0.9 : 0).setAngle(time / 12);
                }
            }
        },

        estado: function () {
            var scene = this;
            return {
                modo: this.modo,
                esperando: !!this.esperando,
                ocupado: !!this.ocupado,
                ramo: this.ramo.length,
                perfume: this.atrapados || 0,
                organos: this.fila.orden.reduce(function (acc, id) { acc[id] = { x: Math.round(scene.organos[id].cont.x), y: Math.round(scene.organos[id].cont.y) }; return acc; }, {}),
                cayendo: this.cayendo.map(function (c) { return { tipo: c.tipo, x: Math.round(c.img.x), y: Math.round(c.img.y) }; }),
                arbustos: (this.arbustos || []).map(function (a) { return { x: a.x, y: a.y, c: a.contenido }; })
            };
        }
    };

    global.PedniaJardin = B.crearMotor({ id: 'jardin', fondo: '#cfe9fb', extras: true, escena: escena });
})(typeof window !== 'undefined' ? window : this);
