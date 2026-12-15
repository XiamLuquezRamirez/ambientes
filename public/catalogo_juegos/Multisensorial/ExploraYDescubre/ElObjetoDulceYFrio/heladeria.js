/**
 * PedniaHeladeria — «La heladería» (El objeto dulce y frío, 3-4 años).
 *
 * El niño arma un helado y lo descubre con el GUSTO y el tacto del frío:
 *   1 Armar     pone tres bolas de sabores en el cono (arrastrando, tocando las tinas o girando manivelas).
 *   2 Enfriar   el helado se derrite: lo enfría con copos, con el congelador o frotando un cubo de hielo.
 *   3 Probar    un animalito con hambre: ¿qué se come? (helado vs lija, tambor, libro).
 *   4 Repartir  decora el helado (sirope, chispas) y se lo da a tres amigos con calor.
 * Arte del diseñador (img/diseno): heladería, cono, tres bolas, sirope, chispas y cereza. Las tres tinas y el
 * congelador ya vienen dibujados en el fondo: el juego los usa tal cual.
 * Cada partida sortea animalitos, dónde está lo comestible y el gesto de cada paso.
 * Sin castigo: todo toque responde. Parámetros de prueba: ?v1=&v2=&v3=&v4=&v5=&slot=&sab=&animal=&clientes=
 */
(function (global) {
    'use strict';

    var B = global.PedniaParejaBase;
    var U = B.util;
    var Arte = global.PedniaHeladeriaArte;
    var S = global.PedniaHeladeriaSonido;
    var L = function () { return global.PedniaLab; };
    var A = function () { return global.PedniaArte; };

    function lim(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function azar(l) { return l[Math.floor(Math.random() * l.length)]; }
    function barajar(l) { return U.mezclar(l); }
    function dist(a, b) { return Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y)); }
    function opcion(v, lista) { return lista.indexOf(v) >= 0 ? v : azar(lista); }

    var DIR = 'img/diseno/';
    var VER = '?v=20261215';
    var FW = 1280, FH = 720;
    /* Recursos del diseñador: [clave, archivo, ancho y alto de rasterizado]. */
    var ARTE = [
        ['dh:fondo', 'fondo.svg', 1920, 1080], ['dh:cono', 'cono.svg', 416, 470],
        ['dh:bola1', 'bola1.svg', 450, 373], ['dh:bola2', 'bola2.svg', 450, 373], ['dh:bola3', 'bola3.svg', 450, 373],
        ['dh:cereza', 'cereza.svg', 587, 434], ['dh:decoracion', 'decoracion.svg', 534, 342], ['dh:salsa', 'salsa.svg', 293, 656]
    ];
    var PASO_BOLA = 38;   // separación vertical entre bolas (unidades del dibujo)
    var FRASE_NO = {
        lija: '¡La lija es áspera! No se come. Busca algo dulce y frío.',
        tambor: '¡El tambor es para tocar, no para comer! Busca algo dulce y frío.',
        libro: '¡El libro es para leer, no para comer! Busca algo dulce y frío.'
    };

    var escena = {
        create: function () {
            var scene = this, Q = {};
            try { var qs = new URLSearchParams(global.location.search); ['v1', 'v2', 'v3', 'v4', 'v5', 'slot', 'sab', 'animal', 'clientes'].forEach(function (k) { if (qs.get(k) !== null) Q[k] = qs.get(k); }); } catch (e) { /* sin parámetros */ }
            this.Q = Q;
            var ids = Arte.ANIMALES.map(function (a) { return a.id; });
            var sab = Q.sab ? Q.sab.split(',').map(function (id) { return Arte.SABORES.filter(function (s) { return s.id === id; })[0]; }).filter(Boolean) : [];
            if (sab.length !== 3) sab = Arte.SABORES.slice();
            this.v = {
                lado: 'izq',
                v1: opcion(Q.v1, ['tinas', 'tocar', 'manivela']),
                v2: opcion(Q.v2, ['nieve', 'congelador', 'hielo']),
                v3: opcion(Q.v3, ['dar', 'cuchara', 'tocar']),
                v4: opcion(Q.v4, ['sirope', 'chispas', 'dos']),
                v5: opcion(Q.v5, ['dar', 'tocar']),
                sab: sab,
                sirope: azar(Arte.SIROPES),
                slot: Q.slot !== undefined ? lim(+Q.slot, 0, 3) : Math.floor(Math.random() * 4),
                hambre: ids.indexOf(Q.animal) >= 0 ? Q.animal : azar(ids),
                clientes: Q.clientes ? Q.clientes.split(',') : barajar(ids).slice(0, 3),
                asoma: barajar(ids)
            };
            this.H = { bolas: [], sirope: null, chispas: false, cereza: false, tibio: false, frio: 0 };
            this.modo = ''; this.paso = ''; this.objetivoFn = null; this.slots = []; this.medallas = []; this.bailarines = []; this.aciertos = 0;
            this.puffs = []; this.copos = []; this.tick = null; this.gotaT = 0;
            this.cargarArte();
            this.flash = this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0xffffff, 0).setOrigin(0).setDepth(35);
            for (var q = 0; q < 4; q++) {
                var sl = this.add.container(0, 0).setDepth(34), sg = this.add.graphics();
                sg.fillStyle(0x24425e, 0.5); sg.fillCircle(0, 0, 28); sg.lineStyle(3, 0xffffff, 0.5); sg.strokeCircle(0, 0, 28);
                sl.add(sg); sl.lleno = false; this.slots.push(sl);
            }
            S.iniciar();
            this.crearAmbiente();
            this.crearCongelador();
            function ocultar() { scene.bailarines.forEach(function (b) { if (b.pj) b.pj.visible(false); }); }
            this.events.once('shutdown', function () { S.parar(); ocultar(); });
            this.events.once('destroy', function () { S.parar(); ocultar(); });
            var diag = this.diagEntrada = { down: 0, fuera: 0, up: 0, upFuera: 0, mov: 0 };
            this.input.on('pointerdown', function () { diag.down += 1; }); this.input.on('pointerdownoutside', function () { diag.fuera += 1; });
            this.input.on('pointerup', function () { diag.up += 1; }); this.input.on('pointerupoutside', function () { diag.upFuera += 1; });
            this.input.on('pointermove', function () { diag.mov += 1; });
            this.ubicar();
            var alRedimensionar = function () { if (scene.sys && scene.sys.isActive()) scene.ubicar(); };
            this.scale.on('resize', alRedimensionar);
            this.events.once('shutdown', function () { scene.scale.off('resize', alRedimensionar); });
        },

        /** Fondo 1280×720 a pantalla completa (cover, centrado). */
        mapa: function () {
            var w = this.scale.width, h = this.scale.height;
            var k = Math.max(w / FW, h / FH), dw = FW * k, dh = FH * k, ox = (w - dw) / 2, oy = (h - dh) / 2;
            return { k: k, ox: ox, oy: oy, dw: dw, dh: dh, sx: function (x) { return ox + x * k; }, sy: function (y) { return oy + y * k; } };
        },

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

        esperarArte: function () { return Promise.race([this.arteLista, U.esperar(this, 6000)]); },

        aplicarArte: function () {
            if (this.fondo || !this.textures.exists('dh:fondo')) return;
            this.fondo = this.add.image(0, 0, 'dh:fondo').setOrigin(0).setDepth(0);
            this.crearVidaFondo();
            this.ubicar();
        },

        m: function () {
            var w = this.scale.width, h = this.scale.height, F = this.mapa(), u = h / 768, k = F.k;
            var mesaY = F.sy(478), eb = u * 1.35, eh = 1.555 * k;
            return {
                w: w, h: h, u: u, mesaY: mesaY, F: F, cx: w * 0.5,
                // el congelador del diseño: puerta de cristal centrada en (286, 336) del fondo
                eh: eh, ox: F.sx(286), oy: F.sy(336) - 24 * eh,
                eb: eb, hx: w * 0.5, hy: mesaY - 48 * eb,
                // las tres tinas del diseño (fresa, limón, chocolate) y sus bolas
                ixs: [848, 944, 1048].map(F.sx), iy: F.sy(428), ei: u * 1.05,
                // sitios libres del mostrador: ingredientes de decoración y conos para repartir
                dxs: [450, 530, 800].map(F.sx), rxs: [470, 640, 810].map(F.sx),
                tx: [422, 550, 678, 806].map(F.sx),
                cli: [0.2, 0.5, 0.8].map(function (f) { return f * w; }), cliY: h * 0.8
            };
        },

        ubicar: function () {
            var m = this.m(), w = m.w, h = m.h, F = m.F;
            if (this.fondo) { this.fondo.setPosition(F.ox, F.oy).setDisplaySize(F.dw, F.dh); }
            this.flash.setSize(w, h);
            var tEst = Math.max(28, Math.min(38, Math.round(h * 0.05))), gap = Math.max(62, 66 * m.u), sy = 23 + tEst + 12 + 30, scene = this;
            this.slots.forEach(function (sl, i) { sl.setPosition(w / 2 + (i - 1.5) * gap, sy); });
            this.medallas.forEach(function (md, i) { if (md && scene.slots[i].lleno) md.setPosition(scene.slots[i].x, scene.slots[i].y); });
            if (this.congelador) this.congelador.setPosition(m.ox, m.oy).setScale(m.eh);
        },

        /* ── Ambiente vivo: copitos de nieve, animalito en la ventana y brillos del diseño ───── */

        crearAmbiente: function () {
            var scene = this, m = this.m(), v = this.v;
            for (var i = 0; i < 16; i++) {
                var mo = this.add.circle(Math.random() * m.w, Math.random() * m.mesaY, 2 + Math.random() * 2.5, 0xffffff, 0.7).setDepth(4);
                mo.fx = Math.random() * 6; mo.vy = 8 + Math.random() * 10;
                this.copos.push(mo);
            }
            var k = 0;
            var asomar = function () {
                if (!scene.sys || !scene.sys.isActive()) return;
                var mm = scene.m(), F = mm.F, sill = F.sy(350);
                var g = scene.add.container(F.sx(930 + Math.random() * 120), sill).setDepth(2).setAlpha(0).setScale(mm.u * 0.9);
                var gg = scene.add.graphics(); Arte.animal(gg, v.asoma[k++ % v.asoma.length], false); g.add(gg);
                scene.tweens.add({ targets: g, y: sill - 34 * mm.u, alpha: 1, duration: 600, ease: 'Back.easeOut', yoyo: true, hold: 2300, onYoyo: function () { scene.tweens.add({ targets: g, alpha: 0, duration: 500 }); }, onComplete: function () { g.destroy(); } });
                scene.time.delayedCall(5200 + Math.random() * 2500, asomar);
            };
            this.time.delayedCall(2500, asomar);
        },

        /** Vida del fondo del diseño: sol de la ventana, brillos en las bolas y en el rótulo, frío del congelador. */
        crearVidaFondo: function () {
            var scene = this, F = this.mapa();
            var chispa = A().textura(this, 'chispa', 64);
            this.solLuz = this.add.image(0, 0, Arte.glow(this, 'pn_glow', 'rgba(255,240,150,A)')).setBlendMode(Phaser.BlendModes.ADD).setDepth(1).setAlpha(0);
            this.brillosBola = [[848, 400], [944, 400], [1048, 400]].map(function (p, i) {
                var s = scene.add.image(0, 0, chispa).setBlendMode(Phaser.BlendModes.ADD).setDepth(3).setAlpha(0);
                s.fx = p[0] - 16; s.fy = p[1] - 14; s.fase = i * 2.1; s.tam = 20; return s;
            });
            this.rotulo = this.time.addEvent({
                delay: 1700, loop: true, callback: function () {
                    if (U.reducido() || !scene.fondo) return;
                    var Fm = scene.mapa(), x = Fm.sx(520 + Math.random() * 170), y = Fm.sy(255 + Math.random() * 70);
                    var c = scene.add.image(x, y, chispa).setBlendMode(Phaser.BlendModes.ADD).setDepth(3).setDisplaySize(4, 4).setAngle(Math.random() * 90);
                    scene.tweens.add({ targets: c, displayWidth: 26 * Fm.k, displayHeight: 26 * Fm.k, alpha: { from: 1, to: 0 }, angle: c.angle + 90, duration: 800, onComplete: function () { c.destroy(); } });
                }
            });
            void F;
        },

        vidaFondo: function (time) {
            if (!this.fondo || !this.solLuz) return;
            var F = this.mapa(), quieto = U.reducido();
            var p = quieto ? 0.5 : 0.5 + 0.5 * Math.sin(time / 900);
            var d = 150 * F.k * (1 + 0.15 * p);
            this.solLuz.setPosition(F.sx(949), F.sy(155)).setDisplaySize(d, d).setAlpha(0.28 + 0.22 * p);
            this.brillosBola.forEach(function (s) {
                s.setPosition(F.sx(s.fx), F.sy(s.fy)).setDisplaySize(s.tam * F.k, s.tam * F.k);
                s.setAlpha(quieto ? 0 : Math.pow(Math.abs(Math.sin(time / 1100 + s.fase)), 6) * 0.9);
            });
        },

        crearCongelador: function () {
            var m = this.m();
            this.congelador = this.add.container(m.ox, m.oy).setDepth(6).setScale(m.eh);
            this.frioLuz = this.add.image(0, 24, Arte.glow(this, 'pn_glow_frio', 'rgba(170,225,255,A)')).setDisplaySize(190, 220).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
            this.puerta = this.add.graphics();
            this.congelador.add([this.puerta, this.frioLuz]);
            this.estPuerta = { ab: 0, brillo: 0 };
            Arte.puertaCong(this.puerta, 0, 0);
        },

        pintarPuerta: function () {
            var e = this.estPuerta;
            if (e.ult && e.ult.ab === e.ab && e.ult.brillo === e.brillo) return;
            Arte.puertaCong(this.puerta, e.ab, e.brillo);
            this.frioLuz.setAlpha(e.brillo * 0.5 + e.ab * 0.35);
            e.ult = { ab: e.ab, brillo: e.brillo };
        },

        update: function (time, delta) {
            var dt = Math.min(delta || 16, 50) / 1000, s = time / 1000, m = this.m();
            this.copos.forEach(function (mo) {
                mo.y += mo.vy * dt; mo.x += Math.sin(s * 0.7 + mo.fx) * 8 * dt;
                if (mo.y > m.mesaY) { mo.y = -4; mo.x = Math.random() * m.w; }
            });
            this.pintarPuerta();
            this.vidaFondo(time);
            this.moverPuffs(dt);
            // Vaho frío que cae del congelador.
            this.gotaT += dt;
            if (this.gotaT > 0.7) {
                this.gotaT = 0;
                this.puff(m.ox + (Math.random() - 0.5) * 100 * m.eh, m.oy - 44 * m.eh, 0xcfeeff, { tam: 40, vida: 2.4, vy: -24, depth: 7 });
                if (this.H.tibio && this.helado && this.helado.active && this.helado.enStand && this.H.bolas.length) this.gota();
            }
            if (this.tick) this.tick(dt, s);
            this.bailarines.forEach(function (b) { if (b.pj) b.pj.ubicar(b.x * m.w, b.y * m.h - b.alto / 2); });
        },

        gota: function () {
            var m = this.m(), h = this.helado, d = this.add.circle(h.x + (Math.random() < 0.5 ? -28 : 26) * m.eb, h.y - 10 * m.eb, 5 * m.u, this.H.bolas[0], 1).setDepth(11), scene = this;
            this.tweens.add({ targets: d, y: m.mesaY - 4, alpha: 0.2, duration: 700, ease: 'Quad.easeIn', onComplete: function () { d.destroy();  } });
        },

        /* ── Vaho / chispas (con la misma textura de humo) ──────── */

        puff: function (x, y, color, o) {
            o = o || {};
            if (this.puffs.length > 46) return;
            var s = this.add.image(x, y, A().textura(this, 'humo', 64)).setTint(color).setDepth(o.depth || 30).setAlpha(0);
            var t = (o.tam || 34) * (0.7 + Math.random() * 0.6) * this.m().u;
            s.setDisplaySize(t, t);
            this.puffs.push({ s: s, x: x, y: y, vx: (Math.random() - 0.5) * 30 * this.m().u, vy: -(o.vy || 55) * this.m().u, edad: 0, vida: o.vida || 2.6, fase: Math.random() * 6, t: t });
        },

        moverPuffs: function (dt) {
            this.puffs = this.puffs.filter(function (p) {
                p.edad += dt;
                if (p.edad >= p.vida || !p.s.active) { if (p.s.active) p.s.destroy(); return false; }
                var k = p.edad / p.vida;
                p.vx += Math.sin(p.edad * 2.2 + p.fase) * 22 * dt;
                p.x += p.vx * dt; p.y += p.vy * dt;
                p.s.setPosition(p.x, p.y).setAlpha(Math.sin(Math.min(1, k * 1.15) * Math.PI) * 0.7).setDisplaySize(p.t * (1 + k * 0.8), p.t * (1 + k * 0.8));
                return true;
            });
        },

        /* ── Piezas básicas ──────────────────────────────────────── */

        pista: function (ms, fn) { return U.crearPista(this, ms, fn); },
        fijarPaso: function (nombre, objetivo) { this.paso = nombre || ''; this.objetivoFn = objetivo || null; },
        decirSuelto: function (linea) { var p = this.ctx.decir(linea, { minMs: 300 }); if (p && p.catch) p.catch(function () {}); },
        presentador: function (clip, ms) { var ex = this.extras; if (ex && ex.reaccion) ex.reaccion(clip, ms || 1600); },
        brillo: function (x, y, r, rgba) {
            var g = this.add.image(x, y, Arte.glow(this, 'pn_glow', 'rgba(255,240,150,A)')).setDisplaySize(r * 2, r * 2).setBlendMode(Phaser.BlendModes.ADD).setDepth(39).setAlpha(0);
            this.tweens.add({ targets: g, alpha: { from: 0.9, to: 0 }, scale: g.scale * 1.5, duration: 450, onComplete: function () { g.destroy(); } });
            void rgba;
        },
        toqueLibre: function (p) { this.brillo(p.x, p.y, 34 * this.m().u); U.sfx('toc'); },
        corazones: function (x, y, n) { U.estallido(this, x, y, { n: n || 6, dist: 90, tex: 'corazon', depth: 45, ms: 1100, tam: 30 }); },
        frioChispas: function (x, y, n) { U.estallido(this, x, y, { n: n || 8, dist: 80, tex: 'chispa', depth: 45, colores: [0xffffff, 0xbfe6ff, 0x91c9fb], ms: 900, tam: 26 }); },
        /** Pieza con una imagen del diseño (w×h en unidades del dibujo) y su sombra. */
        piezaImg: function (clave, w, h, x, y, esc, prof) {
            var c = this.add.container(x, y).setDepth(prof || 12).setScale(esc);
            c.add(this.add.ellipse(0, h / 2 - 2, w * 0.9, 9, 0x000000, 0.14));
            c.add(this.add.image(0, 0, clave).setDisplaySize(w, h));
            return c;
        },
        pieza: function (fn, x, y, esc, prof) { var c = Arte.pieza(this, fn, prof || 12); c.setPosition(x, y).setScale(esc); return c; },
        aparecer: function (o, esc, delay) { this.tweens.add({ targets: o, scale: esc, duration: 450, delay: delay || 0, ease: 'Back.easeOut' }); },

        /** Redibuja el helado principal con su estado actual. */
        pintarHelado: function () { if (!this.helado || !this.helado.active) return; this.helado.g.clear(); Arte.helado(this.helado.g, this.H, this.helado, this); },

        construirHelado: function () {
            var m = this.m(), c = this.add.container(m.hx, m.hy).setDepth(10).setScale(m.eb), g = this.add.graphics();
            c.add(g); c.g = g; c.rad = 105 * m.u; c.prof = 10; c.casa = { x: m.hx, y: m.hy }; c.enStand = true;
            this.helado = c; this.pintarHelado();
            return c;
        },

        /** Punto donde cae la próxima bola (parte alta de la pila). */
        cima: function () { var m = this.m(); return { x: m.hx, y: m.hy + (-59 - (this.H.bolas.length + (this.enVuelo || 0)) * PASO_BOLA) * m.eb }; },

        /** Una bola de color `col` vuela desde (x,y) a lo alto del cono y se queda en la pila. */
        llegaBola: function (col, x, y) {
            var scene = this, m = this.m(), b = this.piezaImg(Arte.claveBola(col), 70, 58, x, y, m.ei * 1.15, 20), d = this.cima();
            S.sacar(); this.enVuelo = (this.enVuelo || 0) + 1;
            return U.volarA(this, b, d.x, d.y, 560, m.eb, null, 140).then(function () { scene.enVuelo -= 1; scene.posarBola(b, col); });
        },
        posarBola: function (b, col) {
            var scene = this, m = this.m();
            if (b && b.active) b.destroy();
            this.H.bolas.push(col); this.pintarHelado(); S.plop();
            this.tweens.add({ targets: this.helado, scaleY: m.eb * 0.93, scaleX: m.eb * 1.04, duration: 90, yoyo: true });
            this.corazones(this.helado.x, this.cima().y + 20 * m.eb, 3);
            void scene;
        },

        /* ── Gestos reutilizables ────────────────────────────────── */

        /** Arrastra cada pieza de `objs` hasta `destino` (a menos de `radio`). `alColocar(obj, n)` puede devolver una promesa. */
        soltarEn: function (objs, destino, radio, alColocar) {
            var scene = this, u = this.m().u;
            objs.forEach(function (o) { o.casa = o.casa || { x: o.x, y: o.y }; o.hecho = false; });
            return new Promise(function (resolver) {
                var activo = null, dx = 0, dy = 0, hechos = 0, terminado = false;
                var pista = scene.pista(6500, function (cancelado) {
                    var o = objs.filter(function (q) { return !q.hecho; })[0]; if (!o) return Promise.resolve();
                    return scene.ctx.mano({ punto: { x: o.x, y: o.y }, holdMs: 300, cancelado: cancelado, arrastre: { dx: destino.x - o.x, dy: destino.y - o.y, durMs: 1300 } });
                });
                pista.reiniciar(2500);
                function abajo(p) {
                    var o = null, d0 = 1e9;
                    objs.forEach(function (q) { if (q.hecho || q.ocupado) return; var d = dist(p, q); if (d < (q.rad || 70 * u) && d < d0) { d0 = d; o = q; } });
                    if (!o) { scene.toqueLibre(p); return; }
                    activo = o; dx = o.x - p.x; dy = o.y - p.y; scene.tweens.killTweensOf(o); o.setDepth(40); pista.reiniciar(); scene.ctx.quitarMano(); U.sfx('pop');
                }
                function mueve(p) { if (activo) activo.setPosition(p.x + dx, p.y + dy); }
                function fin() {
                    if (terminado) return; terminado = true;
                    scene.input.off('pointerdown', abajo); scene.input.off('pointermove', mueve); scene.input.off('pointerup', arriba); scene.input.off('pointerupoutside', arriba);
                    pista.parar(); scene.ctx.quitarMano(); resolver();
                }
                function arriba() {
                    var o = activo; if (!o) return; activo = null;
                    if (dist(o, destino) < radio) {
                        o.hecho = true; o.ocupado = true; hechos += 1;
                        Promise.resolve(alColocar(o, hechos)).then(function () { if (hechos >= objs.length) fin(); });
                    } else scene.tweens.add({ targets: o, x: o.casa.x, y: o.casa.y, duration: 380, ease: 'Back.easeOut', onComplete: function () { o.setDepth(o.prof || 12); } });
                }
                scene.input.on('pointerdown', abajo); scene.input.on('pointermove', mueve); scene.input.on('pointerup', arriba); scene.input.on('pointerupoutside', arriba);
            });
        },

        /**
         * Arrastra piezas hacia varios destinos. `alSoltar(pieza, destino)` devuelve (o promete) true si cuenta;
         * si no, la pieza vuelve a su casa. Termina tras `n` aciertos. Un destino con `unico` se llena una vez.
         */
        arrastrarA: function (piezas, destinos, alSoltar, n) {
            var scene = this, u = this.m().u;
            piezas.forEach(function (o) { o.casa = o.casa || { x: o.x, y: o.y }; o.hecho = false; });
            return new Promise(function (resolver) {
                var activo = null, dx = 0, dy = 0, hechos = 0, terminado = false;
                var pista = scene.pista(6500, function (cancelado) {
                    var o = piezas.filter(function (q) { return !q.hecho; })[0], d = destinos.filter(function (q) { return !q.lleno && !q.malo && q.bueno; })[0] || destinos.filter(function (q) { return !q.lleno && !q.malo; })[0] || destinos[0];
                    if (!o || !d) return Promise.resolve();
                    return scene.ctx.mano({ punto: { x: o.x, y: o.y }, holdMs: 300, cancelado: cancelado, arrastre: { dx: d.x - o.x, dy: d.y - o.y, durMs: 1300 } });
                });
                pista.reiniciar(2500);
                function abajo(p) {
                    var o = null, d0 = 1e9;
                    piezas.forEach(function (q) { if (q.hecho || q.ocupado) return; var d = dist(p, q); if (d < (q.rad || 70 * u) && d < d0) { d0 = d; o = q; } });
                    if (!o) { scene.toqueLibre(p); return; }
                    activo = o; dx = o.x - p.x; dy = o.y - p.y; scene.tweens.killTweensOf(o); o.setDepth(40); pista.reiniciar(); scene.ctx.quitarMano(); U.sfx('pop');
                }
                function mueve(p) { if (activo) activo.setPosition(p.x + dx, p.y + dy); }
                function fin() {
                    if (terminado) return; terminado = true;
                    scene.input.off('pointerdown', abajo); scene.input.off('pointermove', mueve); scene.input.off('pointerup', arriba); scene.input.off('pointerupoutside', arriba);
                    pista.parar(); scene.ctx.quitarMano(); resolver();
                }
                function volver(o) { scene.tweens.add({ targets: o, x: o.casa.x, y: o.casa.y, duration: 380, ease: 'Back.easeOut', onComplete: function () { o.setDepth(o.prof || 12); o.ocupado = false; } }); }
                function arriba() {
                    var o = activo; if (!o) return; activo = null;
                    var d = null, d0 = 1e9;
                    destinos.forEach(function (q) { if (q.lleno) return; var dd = dist(o, q); if (dd < q.r && dd < d0) { d0 = dd; d = q; } });
                    if (!d) { volver(o); return; }
                    o.ocupado = true;
                    Promise.resolve(alSoltar(o, d)).then(function (ok) {
                        if (!ok) { volver(o); return; }
                        o.hecho = true; if (d.unico) d.lleno = true; hechos += 1;
                        if (hechos >= n) fin();
                    });
                }
                scene.input.on('pointerdown', abajo); scene.input.on('pointermove', mueve); scene.input.on('pointerup', arriba); scene.input.on('pointerupoutside', arriba);
            });
        },

        /** Espera `n` toques sobre alguno de los `objetivos` ({x,y,r,uno}). */
        tocar: function (objetivos, n, alToque, hint) {
            var scene = this;
            return new Promise(function (resolver) {
                var cuenta = 0;
                var pista = scene.pista(6000, function (cancelado) {
                    var o = objetivos.filter(function (q) { return !q.hecho; })[0] || objetivos[0];
                    return scene.ctx.mano({ punto: { x: o.x, y: o.y }, holdMs: 500, cancelado: cancelado });
                });
                pista.reiniciar(2500);
                function toca(p) {
                    var o = null, d0 = 9999;
                    objetivos.forEach(function (q) { if (q.uno && q.hecho) return; var d = dist(p, q) / q.r; if (d < 1 && d < d0) { d0 = d; o = q; } });
                    if (!o) { scene.toqueLibre(p); return; }
                    pista.reiniciar(); scene.ctx.quitarMano();
                    cuenta += 1; if (o.uno) o.hecho = true;
                    alToque(o, cuenta, p);
                    if (cuenta >= n) { scene.input.off('pointerdown', toca); pista.parar(); scene.time.delayedCall(hint || 500, resolver); }
                }
                scene.input.on('pointerdown', toca);
            });
        },

        /** Como `tocar`, pero solo termina cuando `alElegir(objetivo)` devuelve (o promete) true. */
        elegir: function (objetivos, alElegir) {
            var scene = this;
            return new Promise(function (resolver) {
                var ocupado = false;
                var pista = scene.pista(6000, function (cancelado) {
                    var o = objetivos.filter(function (q) { return q.bueno; })[0] || objetivos[0];
                    return scene.ctx.mano({ punto: { x: o.x, y: o.y }, holdMs: 500, cancelado: cancelado });
                });
                pista.reiniciar(2500);
                function toca(p) {
                    if (ocupado) return;
                    var o = null, d0 = 9999;
                    objetivos.forEach(function (q) { var d = dist(p, q) / q.r; if (d < 1 && d < d0) { d0 = d; o = q; } });
                    if (!o) { scene.toqueLibre(p); return; }
                    pista.reiniciar(); scene.ctx.quitarMano(); ocupado = true;
                    Promise.resolve(alElegir(o)).then(function (ok) {
                        ocupado = false;
                        if (ok) { scene.input.off('pointerdown', toca); pista.parar(); resolver(); }
                    });
                }
                scene.input.on('pointerdown', toca);
            });
        },

        /** Frotar dentro de `zona` ({x,y,w,h}) hasta acumular `total` px de recorrido. `alPaso(k, p, tramo)`. */
        frotar: function (zona, total, alPaso) {
            var scene = this, u = this.m().u, paso = 28 * u, salto = 80 * u, hecho = 0;
            return new Promise(function (resolver) {
                var arr = null, acum = 0, listo = false;
                var pista = scene.pista(6000, function (cancelado) {
                    return scene.ctx.mano({ punto: { x: zona.x + zona.w * 0.25, y: zona.y + zona.h / 2 }, holdMs: 200, cancelado: cancelado, arrastre: { dx: zona.w * 0.5, dy: 0, durMs: 900 } });
                });
                pista.reiniciar(2500);
                function dentro(p) { return p.x >= zona.x && p.x <= zona.x + zona.w && p.y >= zona.y && p.y <= zona.y + zona.h; }
                function abajo(p) {
                    if (listo) return;
                    if (!dentro(p)) { scene.toqueLibre(p); return; }
                    arr = { x: p.x, y: p.y }; pista.reiniciar(); scene.ctx.quitarMano(); alPaso(lim(hecho / total, 0, 1), p, true);
                }
                function mueve(p) {
                    if (!arr || listo) return;
                    var d = Math.min(salto, dist(p, arr)); arr.x = p.x; arr.y = p.y;
                    if (!dentro(p) || !(d > 0)) { if (dentro(p)) alPaso(lim(hecho / total, 0, 1), p, false); return; }
                    hecho += d; acum += d;
                    var tramo = acum >= paso; if (tramo) { acum = 0; pista.reiniciar(); }
                    alPaso(lim(hecho / total, 0, 1), p, tramo);
                    if (hecho >= total) fin();
                }
                function arriba() { arr = null; }
                function fin() {
                    listo = true;
                    scene.input.off('pointerdown', abajo); scene.input.off('pointermove', mueve); scene.input.off('pointerup', arriba); scene.input.off('pointerupoutside', arriba);
                    pista.parar(); scene.ctx.quitarMano(); global.setTimeout(resolver, 250);
                }
                scene.input.on('pointerdown', abajo); scene.input.on('pointermove', mueve); scene.input.on('pointerup', arriba); scene.input.on('pointerupoutside', arriba);
            });
        },

        /** Girar alrededor de `centro` (a distancia ≈ radio) hasta acumular `total` radianes. `alPaso(k, p, tramo)`. */
        girar: function (centro, radio, total, alPaso) {
            var scene = this, acum = 0, sub = 0, ult = 0;
            return new Promise(function (resolver) {
                var activo = false, listo = false;
                var pista = scene.pista(6000, function (cancelado) {
                    return scene.ctx.mano({ punto: { x: centro.x - radio * 0.9, y: centro.y }, holdMs: 200, cancelado: cancelado, arrastre: { dx: radio * 1.8, dy: 0, durMs: 900 } });
                });
                pista.reiniciar(2500);
                function ang(p) { return Math.atan2(p.y - centro.y, p.x - centro.x); }
                function abajo(p) {
                    if (listo) return;
                    if (dist(p, centro) > radio * 1.7) { scene.toqueLibre(p); return; }
                    activo = true; ult = ang(p); pista.reiniciar(); scene.ctx.quitarMano(); alPaso(lim(acum / total, 0, 1), p, true);
                }
                function mueve(p) {
                    if (!activo || listo) return;
                    var d0 = dist(p, centro);
                    if (d0 < radio * 0.12 || d0 > radio * 1.8) { ult = ang(p); return; }
                    var a = ang(p), d = a - ult;
                    while (d > Math.PI) d -= 2 * Math.PI;
                    while (d < -Math.PI) d += 2 * Math.PI;
                    ult = a; var q = Math.min(Math.abs(d), 0.9); acum += q; sub += q;
                    var tramo = sub > 0.6; if (tramo) { sub = 0; pista.reiniciar(); }
                    alPaso(lim(acum / total, 0, 1), p, tramo);
                    if (acum >= total) fin();
                }
                function arriba() { activo = false; }
                function fin() {
                    listo = true;
                    scene.input.off('pointerdown', abajo); scene.input.off('pointermove', mueve); scene.input.off('pointerup', arriba); scene.input.off('pointerupoutside', arriba);
                    pista.parar(); scene.ctx.quitarMano(); global.setTimeout(resolver, 250);
                }
                scene.input.on('pointerdown', abajo); scene.input.on('pointermove', mueve); scene.input.on('pointerup', arriba); scene.input.on('pointerupoutside', arriba);
            });
        },

        /* ── 1 · ARMAR EL HELADO ────────────────────────────────────
         * Tres tinas (sabores sorteados). Gesto: arrastrar la bola | tocar la tina | girar la manivela. */

        armar: async function () {
            var scene = this, m = this.m(), u = m.u, v = this.v, modo = v.v1;
            this.modo = 'armar';
            this.decirSuelto({ voz: 'zoe', texto: '¡Vamos a armar un helado! Elige tres sabores.' });
            var cono = this.construirHelado();
            cono.setAlpha(0); this.tweens.add({ targets: cono, alpha: 1, duration: 350 });
            var tinas = v.sab.map(function (s, i) {
                var c = scene.add.container(m.ixs[i], m.iy).setDepth(11).setScale(m.ei);   // la tina es la del fondo
                c.col = s.color;
                return c;
            });
            this.tinas = tinas;
            await U.esperar(this, 600);
            if (modo === 'tinas') {
                this.decirSuelto({ voz: 'zeus', texto: '¡Lleva cada bola de helado al cono!' });
                var bolas = tinas.map(function (t, i) {
                    var b = scene.piezaImg(Arte.claveBola(t.col), 70, 58, t.x, t.y - 28 * m.ei, 0.01, 12);
                    b.col = t.col; b.rad = 62 * u; b.prof = 12; b.casa = { x: t.x, y: t.y - 28 * m.ei }; scene.aparecer(b, m.ei * 1.15, 100 * i);
                    return b;
                });
                var destino = this.cima();
                this.fijarPaso('bolas', function () { var o = bolas.filter(function (q) { return !q.hecho; })[0]; return o ? { desde: { x: o.x, y: o.y }, hasta: destino } : null; });
                await U.esperar(this, 450);
                await this.soltarEn(bolas, destino, 150 * u, function (o) {
                    scene.posarBola(o, o.col); var d = scene.cima(); destino.x = d.x; destino.y = d.y;
                    return U.esperar(scene, 250);
                });
            } else if (modo === 'tocar') {
                this.decirSuelto({ voz: 'zeus', texto: '¡Toca cada tina para sacar una bola!' });
                var obj = tinas.map(function (t) { return { x: t.x, y: t.y, r: 90 * u, uno: true, t: t }; });
                this.fijarPaso('tinas', function () { var o = obj.filter(function (q) { return !q.hecho; })[0]; return o ? { desde: { x: o.x, y: o.y }, hasta: { x: o.x, y: o.y } } : null; });
                var vuelos = [];
                await this.tocar(obj, 3, function (o) {
                    scene.brillo(o.x, o.y - 28 * m.ei, 44 * u);
                    vuelos.push(scene.llegaBola(o.t.col, o.x, o.y - 28 * m.ei));
                }, 300);
                await Promise.all(vuelos);
            } else {
                this.decirSuelto({ voz: 'zeus', texto: '¡Gira cada manivela para que salga una bola!' });
                var cr = tinas.map(function (t) {
                    var c = scene.pieza(function (g) { Arte.manivela(g); }, t.x, t.y + 6 * m.ei, 0.01, 13); c.base = { x: t.x, y: t.y + 6 * m.ei }; c.col = t.col;
                    scene.aparecer(c, m.ei * 0.9, 150); return c;
                });
                await U.esperar(this, 600);
                for (var i = 0; i < 3; i++) {
                    if (!this.ctx.vivo()) return;
                    (function (c) {
                        scene.fijarPaso('manivela', function () { return { desde: { x: c.base.x - 40 * u, y: c.base.y }, hasta: { x: c.base.x + 40 * u, y: c.base.y } }; });
                    })(cr[i]);
                    var c0 = cr[i], centro = c0.base, radio = 55 * m.ei * 0.9;
                    scene.tweens.add({ targets: c0, scale: m.ei * 1.05, duration: 150, yoyo: true });
                    await this.girar(centro, radio, Math.PI * 2 * 1.1, function (k, p, tramo) {
                        c0.setAngle(Math.atan2(p.y - centro.y, p.x - centro.x) * 180 / Math.PI + 90);
                        if (tramo) { S.manivela(); scene.brillo(p.x, p.y, 26 * u); }
                    });
                    this.tweens.add({ targets: c0, alpha: 0.35, duration: 250 });
                    await this.llegaBola(c0.col, c0.base.x, c0.base.y - 40 * m.ei);
                }
            }
            if (!this.ctx.vivo()) return;
            // Se van las tinas.
            tinas.forEach(function (t) { scene.tweens.add({ targets: t, alpha: 0, y: t.y + 40, duration: 400, onComplete: function () { t.destroy(); } }); });
            if (this.tinas) this.tinas = null;
            this.limpiarCranks();
            S.mmm(); this.corazones(this.helado.x, this.helado.y - 80 * m.eb, 6);
            await U.esperar(this, 500);
        },

        limpiarCranks: function () { /* las manivelas se destruyen con las tinas: se desvanecen aparte */
            var scene = this;
            this.children.list.slice().forEach(function (o) { if (o.base && o.active) scene.tweens.add({ targets: o, alpha: 0, duration: 300, onComplete: function () { o.destroy(); } }); });
        },

        /* ── 2 · ENFRIAR ────────────────────────────────────────────
         * El helado se derrite. Gesto: tocar copos | llevarlo al congelador | frotar un cubo de hielo. */

        enfriar: async function () {
            var scene = this, m = this.m(), u = m.u, v = this.v, H = this.H, e = this.estPuerta, modo = v.v2;
            this.modo = 'enfriar';
            H.tibio = true; this.pintarHelado();
            this.decirSuelto({ voz: 'zoe', texto: '¡Uy! Tu helado se está derritiendo. ¡Hay que enfriarlo!' });
            await U.esperar(this, 2200);
            if (!this.ctx.vivo()) return;
            var helado = this.helado;
            if (modo === 'congelador') {
                this.decirSuelto({ voz: 'zeus', texto: '¡Llévalo al congelador!' });
                S.puerta(); await U.tween(this, { targets: e, ab: 1, duration: 500, ease: 'Sine.easeOut' });
                var destino = { x: m.ox, y: m.oy + 24 * m.eh };
                this.fijarPaso('congelador', function () { return helado.hecho ? null : { desde: { x: helado.x, y: helado.y }, hasta: destino }; });
                await this.soltarEn([helado], destino, 150 * u, async function () {
                    scene.tweens.add({ targets: helado, x: destino.x, y: destino.y, scale: m.eb * 0.2, alpha: 0, duration: 420, ease: 'Quad.easeIn' });
                    S.plop(); await U.esperar(scene, 450);
                    await U.tween(scene, { targets: e, ab: 0, brillo: 1, duration: 450, ease: 'Sine.easeIn' }); S.puerta();
                    S.congelar(); scene.frioChispas(destino.x, destino.y, 10);
                    for (var q = 0; q < 6; q++) scene.puff(destino.x + (Math.random() - 0.5) * 80, destino.y, 0xcfeeff, { tam: 44, vida: 1.8, vy: 20, depth: 44 });
                    await U.esperar(scene, 1100);
                    H.tibio = false; H.frio = 1; scene.pintarHelado();
                    await U.tween(scene, { targets: e, ab: 1, brillo: 0.4, duration: 450 }); S.puerta();
                    helado.setPosition(destino.x, destino.y);
                    scene.tweens.add({ targets: helado, alpha: 1, scale: m.eb, x: helado.casa.x, y: helado.casa.y, duration: 700, ease: 'Back.easeOut' });
                    await U.esperar(scene, 800);
                    S.cristal(); await U.tween(scene, { targets: e, ab: 0, brillo: 0, duration: 450 });
                });
                helado.hecho = false; helado.ocupado = false; helado.setDepth(10);
            } else if (modo === 'nieve') {
                this.decirSuelto({ voz: 'zeus', texto: '¡Toca los copos de nieve para enfriarlo!' });
                var ang = [-2.5, -1.9, -1.2, -0.65, -0.2];
                var cop = ang.map(function (a, i) {
                    var d = (150 + (i % 2) * 40) * m.eb * 0.8, x = m.hx + Math.cos(a) * d * 1.1, y = m.hy - 60 * m.eb + Math.sin(a) * d * 0.9 + 10 * u;
                    var c = scene.pieza(function (g) { Arte.copo(g, 1.15); }, x, y, 0.01, 14);
                    scene.tweens.add({ targets: c, scale: u * 1.5, duration: 450, delay: 100 * i, ease: 'Back.easeOut' });
                    scene.tweens.add({ targets: c, angle: 360, duration: 6000 + i * 700, repeat: -1 });
                    return { x: x, y: y, r: 85 * u, uno: true, c: c };
                });
                this.fijarPaso('copos', function () { var o = cop.filter(function (q) { return !q.hecho; })[0]; return o ? { desde: { x: o.x, y: o.y }, hasta: { x: o.x, y: o.y } } : null; });
                await U.esperar(this, 600);
                await this.tocar(cop, 5, function (o, n) {
                    S.cristal(); scene.frioChispas(o.x, o.y, 8);
                    scene.tweens.killTweensOf(o.c);
                    U.volarA(scene, o.c, helado.x, helado.y - 60 * m.eb, 450, u * 0.4, null, 40).then(function () {
                        o.c.destroy(); H.frio = n / 5; if (n >= 2) H.tibio = false; scene.pintarHelado(); scene.frioChispas(helado.x, helado.y - 50 * m.eb, 5);
                    });
                }, 900);
                H.frio = 1; H.tibio = false; this.pintarHelado();
            } else {
                this.decirSuelto({ voz: 'zeus', texto: '¡Frota el cubo de hielo sobre el helado!' });
                var cubo = this.pieza(function (g) { Arte.hielo(g); }, m.dxs[0], m.iy, 0.01, 41);
                this.aparecer(cubo, m.ei * 1.1, 100);
                var n = H.bolas.length, top = -59 - (n - 1) * PASO_BOLA - 30;
                var zona = { x: m.hx - 46 * m.eb, w: 92 * m.eb, y: m.hy + top * m.eb, h: (n - 1) * PASO_BOLA * m.eb + 100 * m.eb };
                this.fijarPaso('hielo', function () { return { desde: { x: zona.x + zona.w * 0.25, y: zona.y + zona.h / 2 }, hasta: { x: zona.x + zona.w * 0.75, y: zona.y + zona.h / 2 } }; });
                await U.esperar(this, 500);
                await this.frotar(zona, 700 * u, function (k, p, tramo) {
                    cubo.setPosition(p.x, p.y - 8 * u);
                    H.frio = k; if (k > 0.25) H.tibio = false;
                    if (tramo) { S.crujir(); scene.frioChispas(p.x, p.y, 3); scene.pintarHelado(); }
                });
                this.tweens.add({ targets: cubo, alpha: 0, scale: 0.01, duration: 300, onComplete: function () { cubo.destroy(); } });
                H.frio = 1; H.tibio = false; this.pintarHelado();
            }
            if (!this.ctx.vivo()) return;
            S.congelar(); this.frioChispas(helado.x, helado.y - 60 * m.eb, 12);
            for (var q = 0; q < 5; q++) this.puff(helado.x + (Math.random() - 0.5) * 90, helado.y - 60 * m.eb, 0xcfeeff, { tam: 40, vida: 1.8, vy: 30, depth: 44 });
            this.presentador('Celebrar', 1600);
            await U.esperar(this, 1100);
        },

        /* ── 3 · PROBAR: ¿QUÉ SE COME? ──────────────────────────── */

        probar: async function () {
            var scene = this, m = this.m(), u = m.u, v = this.v, modo = v.v3, H = this.H, helado = this.helado;
            this.modo = 'probar';
            // El helado se acomoda en la mesa y llegan tres cosas más.
            var sc = u * 0.85, ty = m.mesaY - 56 * sc;
            helado.enStand = false;
            var ids = barajar(Arte.NO_COMESTIBLES), orden = [];
            for (var i = 0; i < 4; i++) orden.push(i === v.slot ? 'helado' : ids.pop());
            var items = orden.map(function (id, i) {
                var x = m.tx[i], o;
                if (id === 'helado') {
                    o = helado; o.id = 'helado'; o.rad = 80 * u; o.prof = 12; o.casa = { x: x, y: ty };
                    scene.tweens.add({ targets: helado, x: x, y: ty, scale: sc, duration: 700, ease: 'Sine.easeInOut' });
                } else {
                    var ec = u * 1.2;
                    o = scene.pieza(function (g) { Arte.noComestible(g, id); }, x, m.mesaY - 38 * ec, 0.01, 12);
                    o.id = id; o.rad = 60 * u; o.prof = 12; o.casa = { x: x, y: m.mesaY - 38 * ec };
                    scene.aparecer(o, ec, 500 + i * 150);
                }
                return o;
            });
            this.items = items;
            // Llega un animalito con hambre.
            var ax = m.cx, ay = m.h * 0.34, ae = u * 1.7;
            var ham = this.add.container(ax, m.h + 140).setDepth(8).setScale(ae), hg = this.add.graphics(); Arte.animal(hg, v.hambre, false); ham.add(hg); ham.g = hg;
            this.hambre = ham;
            this.tweens.add({ targets: ham, y: ay, duration: 700, delay: 300, ease: 'Back.easeOut' });
            await U.esperar(this, 1300);
            if (!this.ctx.vivo()) return;
            var bueno = items[v.slot], boca = { x: ax, y: ay + 22 * ae, r: 150 * u };
            this.decirSuelto(modo === 'dar' ? { voz: 'zeus', texto: '¡Llegó un amigo con hambre! Dale lo que se pueda comer.' } : (modo === 'cuchara' ? { voz: 'zeus', texto: '¡Prueba con la cuchara! ¿Cuál es dulce y frío?' } : { voz: 'zeus', texto: '¡Llegó un amigo con hambre! Toca lo que sea dulce y frío.' }));
            function no(o) {
                S.neutro(); scene.tweens.add({ targets: o, angle: { from: -10, to: 10 }, duration: 90, yoyo: true, repeat: 2, onComplete: function () { o.setAngle(0); } });
                scene.tweens.add({ targets: ham, angle: { from: -6, to: 6 }, duration: 100, yoyo: true, repeat: 2, onComplete: function () { ham.setAngle(0); } });
                scene.decirSuelto({ voz: 'zoe', texto: FRASE_NO[o.id] || '¡Ese no se come!' });
                return false;
            }
            async function exito(o) {
                // El animal prueba el helado: abre la boca, mmm, y siente el frío.
                var st = { x: o.x, y: o.y };
                hg.clear(); Arte.animal(hg, v.hambre, true);
                await U.volarA(scene, o, ax, ay + 24 * ae, 500, sc * 0.5, null, 60);
                S.ñam(); o.setAlpha(0); hg.clear(); Arte.animal(hg, v.hambre, false);
                scene.tweens.add({ targets: ham, scaleY: ae * 0.92, scaleX: ae * 1.05, duration: 120, yoyo: true, repeat: 2 });
                await U.esperar(scene, 500);
                S.mmm(); scene.frioChispas(ax, ay, 8);
                scene.tweens.add({ targets: ham, x: ax + 8, duration: 60, yoyo: true, repeat: 7 });   // tiritar de frío
                scene.corazones(ax, ay - 60 * ae * 0.5, 7);
                scene.decirSuelto({ voz: 'zeus', texto: '¡Mmm! Es dulce y frío.' });
                await U.esperar(scene, 1800);
                void st; return true;
            }
            if (modo === 'dar') {
                this.fijarPaso('dar', function () { return { desde: { x: bueno.x, y: bueno.y }, hasta: boca }; });
                await this.arrastrarA(items, [boca], function (o) { if (o.id !== 'helado') return no(o); return exito(o); }, 1);
            } else if (modo === 'cuchara') {
                var cu = this.pieza(function (g) { Arte.cuchara(g); }, m.F.sx(1135), m.mesaY - 60 * u, 0.01, 13);
                cu.rad = 70 * u; cu.prof = 13; cu.casa = { x: cu.x, y: cu.y }; this.aparecer(cu, u * 1.05, 300);
                var dest = items.map(function (o) { return { x: o.x, y: o.y, r: 90 * u, o: o, bueno: o.id === 'helado' }; });
                this.fijarPaso('cuchara', function () { return { desde: { x: cu.x, y: cu.y }, hasta: { x: bueno.x, y: bueno.y } }; });
                await U.esperar(this, 500);
                await this.arrastrarA([cu], dest, function (c, d) {
                    if (!d.bueno) return no(d.o);
                    cu.setAlpha(0); S.sacar(); return exito(d.o).then(function () { return true; });
                }, 1);
                cu.destroy();
            } else {
                var obj = items.map(function (o) { return { x: o.x, y: o.y, r: 90 * u, o: o, bueno: o.id === 'helado' }; });
                this.fijarPaso('tocar', function () { return { desde: { x: bueno.x, y: bueno.y }, hasta: { x: bueno.x, y: bueno.y } }; });
                await this.elegir(obj, function (d) { return d.bueno ? exito(d.o) : no(d.o); });
            }
            void H;
            if (!this.ctx.vivo()) return;
            // Se retiran los objetos y el amigo.
            items.forEach(function (o) { if (o.id !== 'helado') scene.tweens.add({ targets: o, alpha: 0, scale: 0.01, duration: 300, onComplete: function () { o.destroy(); } }); });
            this.tweens.add({ targets: ham, y: m.h + 160, duration: 500, ease: 'Back.easeIn', onComplete: function () { ham.destroy(); } });
            this.items = null; this.hambre = null;
            await U.esperar(this, 500);
        },

        /* ── 4 · DECORAR Y REPARTIR ─────────────────────────────── */

        repartir: async function () {
            var scene = this, m = this.m(), u = m.u, v = this.v, H = this.H, helado = this.helado;
            this.modo = 'decorar';
            helado.setPosition(m.hx, m.hy).setScale(m.eb * 0.2).setAlpha(0); helado.enStand = true; helado.hecho = false; helado.ocupado = false;
            await U.tween(this, { targets: helado, alpha: 1, scale: m.eb, duration: 600, ease: 'Back.easeOut' });
            await this.decorar();
            if (!this.ctx.vivo()) return;
            // Tres amigos con calor.
            this.modo = 'repartir';
            this.decirSuelto({ voz: 'zoe', texto: '¡Llegaron tres amigos con calor! Dales su helado.' });
            var clientes = v.clientes.map(function (id, i) {
                var c = scene.add.container(m.cli[i], m.h + 120).setDepth(9).setScale(u * 1.15), g = scene.add.graphics(); Arte.animal(g, id, false);
                var sg = scene.add.graphics(); sg.fillStyle(0x74c0fc, 1); sg.fillEllipse(-40, -34, 8, 13); sg.fillEllipse(42, -26, 7, 11); sg.fillEllipse(-46, 4, 6, 10);
                c.add([g, sg]); c.g = g; c.sg = sg; c.id = id; c.y0 = m.cliY; c.e = u * 1.15;
                scene.tweens.add({ targets: c, y: m.cliY, duration: 700, delay: 200 * i, ease: 'Back.easeOut' });
                scene.tweens.add({ targets: sg, y: 3, duration: 400, yoyo: true, repeat: -1 });
                return c;
            });
            this.clientes = clientes;
            // El helado grande se convierte en tres conos para repartir.
            var sc = m.ei * 0.75, cy = m.mesaY - 46 * sc;
            var sabs = v.sab.map(function (s) { return s.color; });
            var conos = [0, 1, 2].map(function (i) {
                var Hc = { bolas: barajar(sabs).slice(0, 2), sirope: H.sirope, chispas: H.chispas, cereza: H.cereza, tibio: false, frio: 1 };
                var c = scene.pieza(function (g, cc) { Arte.helado(g, Hc, cc, scene); }, m.rxs[i], cy, 0.01, 12);
                c.rad = 70 * u; c.prof = 12; c.casa = { x: m.rxs[i], y: cy }; scene.aparecer(c, sc, 150 * i);
                return c;
            });
            S.cristal(); this.tweens.add({ targets: helado, alpha: 0, scale: m.eb * 0.2, duration: 400 });
            await U.esperar(this, 1500);
            if (!this.ctx.vivo()) return;
            var modo = v.v5, comidos = 0;
            async function comer(cono, c) {
                S.plop();
                cono.setDepth(41);
                await U.volarA(scene, cono, c.x, c.y - 10 * u, 520, sc * 0.9, null, 110);
                cono.destroy(); S.ñam();
                c.g.clear(); Arte.animal(c.g, c.id, true); c.sg.setVisible(false);
                scene.tweens.add({ targets: c, scaleY: c.e * 0.9, scaleX: c.e * 1.06, duration: 120, yoyo: true, repeat: 3 });
                scene.tweens.add({ targets: c, x: c.x + 7, duration: 55, yoyo: true, repeat: 7 });
                scene.frioChispas(c.x, c.y - 30 * u, 7); scene.corazones(c.x, c.y - 60 * u, 5);
                scene.time.delayedCall(900, function () { c.g.clear(); Arte.animal(c.g, c.id, false); });
                comidos += 1;
            }
            if (modo === 'dar') {
                this.decirSuelto({ voz: 'zeus', texto: '¡Lleva cada helado a un amigo!' });
                var dest = clientes.map(function (c) { return { x: c.x, y: c.y, r: 130 * u, unico: true, c: c }; });
                this.fijarPaso('repartir', function () { var o = conos.filter(function (q) { return !q.hecho; })[0], d = dest.filter(function (q) { return !q.lleno; })[0]; return o && d ? { desde: { x: o.x, y: o.y }, hasta: { x: d.x, y: d.y } } : null; });
                await this.arrastrarA(conos, dest, function (o, d) { return comer(o, d.c).then(function () { return true; }); }, 3);
            } else {
                this.decirSuelto({ voz: 'zeus', texto: '¡Toca a cada amigo para darle su helado!' });
                var obj = clientes.map(function (c) { return { x: c.x, y: c.y, r: 120 * u, uno: true, c: c }; }), k = 0, vuelos = [];
                this.fijarPaso('repartir', function () { var o = obj.filter(function (q) { return !q.hecho; })[0]; return o ? { desde: { x: o.x, y: o.y }, hasta: { x: o.x, y: o.y } } : null; });
                await this.tocar(obj, 3, function (o) { vuelos.push(comer(conos[k++], o.c)); }, 300);
                await Promise.all(vuelos);
            }
            if (!this.ctx.vivo()) return;
            this.decirSuelto({ voz: 'zoe', texto: '¡Ya no tienen calor! Qué dulce y qué frío.' });
            S.campanita(); this.presentador('Celebrar', 1800);
            clientes.forEach(function (c, i) { scene.tweens.add({ targets: c, y: c.y0 - 40 * u, duration: 220, yoyo: true, repeat: 3, delay: i * 120, ease: 'Quad.easeOut' }); });
            await U.esperar(this, 1900);
            this.clientesGrupo = clientes;
        },

        /** Decoración del helado: se sortea el gesto (sirope frotando | chispas tocando | arrastrar sirope y chispas). */
        decorar: async function () {
            var scene = this, m = this.m(), u = m.u, v = this.v, H = this.H, helado = this.helado, modo = v.v4, col = v.sirope.color;
            function botella() { var b = scene.piezaImg('dh:salsa', 44, 98, m.dxs[0], m.iy, 0.01, 12); b.rad = 62 * u; b.prof = 12; b.casa = { x: m.dxs[0], y: m.iy }; scene.aparecer(b, m.ei * 0.95, 100); return b; }
            function frasco() { var b = scene.piezaImg('dh:decoracion', 100, 64, m.dxs[1], m.iy, 0.01, 12); b.rad = 62 * u; b.prof = 12; b.casa = { x: m.dxs[1], y: m.iy }; scene.aparecer(b, m.ei * 0.95, 200); return b; }
            var cima = { x: m.hx, y: m.hy + (-59 - (H.bolas.length - 1) * PASO_BOLA) * m.eb };
            if (modo === 'sirope') {
                this.decirSuelto({ voz: 'zeus', texto: '¡Ponle sirope! Frota la botella sobre el helado.' });
                var bo = botella(), n = H.bolas.length;
                var zona = { x: m.hx - 46 * m.eb, w: 92 * m.eb, y: m.hy + (-59 - (n - 1) * PASO_BOLA - 30) * m.eb, h: 80 * m.eb };
                this.fijarPaso('sirope', function () { return { desde: { x: zona.x + zona.w * 0.25, y: zona.y + zona.h / 2 }, hasta: { x: zona.x + zona.w * 0.75, y: zona.y + zona.h / 2 } }; });
                await U.esperar(this, 500);
                await this.frotar(zona, 420 * u, function (k, p, tramo) {
                    bo.setPosition(p.x, p.y - 36 * u).setAngle(-50);
                    if (k > 0.1 && !H.sirope) { H.sirope = col; scene.pintarHelado(); }
                    if (tramo) { S.glug(); scene.brillo(p.x, p.y, 28 * u); }
                });
                this.tweens.add({ targets: bo, alpha: 0, duration: 300, onComplete: function () { bo.destroy(); } });
            } else if (modo === 'chispas') {
                this.decirSuelto({ voz: 'zeus', texto: '¡Toca el helado para echarle chispitas!' });
                var fr = frasco(); fr.setDepth(41);
                var blanco = [{ x: m.hx, y: cima.y + 10 * m.eb, r: 150 * u }];
                this.fijarPaso('chispas', function () { return { desde: blanco[0], hasta: blanco[0] }; });
                await U.esperar(this, 500);
                this.tweens.add({ targets: fr, x: m.hx + 90 * u, y: cima.y - 50 * u, angle: -35, scale: m.ei * 0.95, duration: 600, ease: 'Sine.easeInOut' });
                await this.tocar(blanco, 4, function (o, n, p) {
                    S.chispas(); scene.tweens.add({ targets: fr, angle: -60, duration: 100, yoyo: true });
                    U.estallido(scene, p.x, cima.y - 20 * u, { n: 10, dist: 70, tex: 'chispa', depth: 45, colores: [0xff6b6b, 0xffd43b, 0x4dabf7, 0x69db7c, 0xcc5de8], ms: 800, tam: 22, gravedad: 120 });
                    if (n === 1) { H.chispas = true; scene.pintarHelado(); }
                }, 500);
                this.tweens.add({ targets: fr, alpha: 0, duration: 300, onComplete: function () { fr.destroy(); } });
            } else {
                this.decirSuelto({ voz: 'zeus', texto: '¡Decóralo! Lleva el sirope y las chispas al helado.' });
                var b1 = botella(), b2 = frasco(), dst = { x: m.hx, y: cima.y };
                this.fijarPaso('decorar', function () { var o = [b1, b2].filter(function (q) { return !q.hecho; })[0]; return o ? { desde: { x: o.x, y: o.y }, hasta: dst } : null; });
                await U.esperar(this, 500);
                await this.soltarEn([b1, b2], dst, 170 * u, function (o) {
                    if (o === b1) { S.glug(); H.sirope = col; } else { S.chispas(); H.chispas = true; }
                    scene.pintarHelado(); scene.brillo(dst.x, dst.y, 60 * u);
                    return U.tween(scene, { targets: o, alpha: 0, scale: 0.01, duration: 300 }).then(function () { o.destroy(); });
                });
            }
            if (!this.ctx.vivo()) return;
            // La cereza de arriba: siempre al final.
            this.decirSuelto({ voz: 'zoe', texto: '¡Y una cereza para terminar!' });
            var ce = this.piezaImg('dh:cereza', 100, 74, m.dxs[2], m.iy, 0.01, 12);
            ce.rad = 60 * u; ce.prof = 12; ce.casa = { x: m.dxs[2], y: m.iy }; this.aparecer(ce, m.ei, 100);
            var dc = { x: m.hx, y: cima.y - 20 * u };
            this.fijarPaso('cereza', function () { return ce.hecho ? null : { desde: { x: ce.x, y: ce.y }, hasta: dc }; });
            await U.esperar(this, 500);
            await this.soltarEn([ce], dc, 170 * u, function (o) {
                H.cereza = true; scene.pintarHelado(); S.plop(); scene.corazones(dc.x, dc.y, 5);
                return U.tween(scene, { targets: o, alpha: 0, scale: 0.01, duration: 250 }).then(function () { o.destroy(); });
            });
            S.campanita(); this.frioChispas(helado.x, helado.y - 90 * m.eb, 10);
            await U.esperar(this, 800);
        },

        /* ── Álbum de descubrimientos ─────────────────────────────── */

        medalla: function (clave) {
            var c = this.add.container(0, 0).setDepth(50), g = this.add.graphics();
            g.fillStyle(0x000000, 0.28); g.fillCircle(2, 4, 28); g.fillStyle(0xffd43b, 1); g.fillCircle(0, 0, 28); g.fillStyle(0xe7f5ff, 1); g.fillCircle(0, 0, 23);
            g.lineStyle(3, 0xf08c00, 1); g.strokeCircle(0, 0, 28);
            c.add(g);
            var scene = this;
            var ic = Arte.pieza(this, function (gg, cc) {
                if (clave === 'helado') Arte.helado(gg, { bolas: [0xf74670, 0xf3e45c], frio: 0 }, cc, scene);
                else if (clave === 'copo') { gg.fillStyle(0x74c0fc, 1); gg.fillCircle(0, 0, 44); Arte.copo(gg, 1.1); }
                else if (clave === 'cuchara') { Arte.cuchara(gg); }
                else Arte.helado(gg, { bolas: [0xf74670, 0xf3e45c, 0x8c5337], sirope: 0x5a3320, chispas: true, cereza: true, frio: 0 }, cc, scene);
            }, 1);
            ic.setScale(clave === 'copo' ? 0.3 : (clave === 'cuchara' ? 0.34 : 0.19)).setPosition(0, clave === 'cuchara' ? 6 : (clave === 'copo' ? 0 : 11)); c.add(ic);
            if (clave === 'cuchara') ic.setAngle(-30);
            return c;
        },

        descubrir: function (i, clave) {
            var scene = this, m = this.m(), x = m.w * 0.5, y = m.h * 0.3, slot = this.slots[i], med = this.medalla(clave);
            med.setPosition(x, y).setScale(0); U.sfx('recompensa');
            U.estallido(this, x, y, { n: 14, dist: 110, tex: 'estrella', depth: 49, sinTinte: true, ms: 900, tam: 28 });
            this.medallas[i] = med; this.aciertos += 1;
            return U.tween(this, { targets: med, scale: 2.4, duration: 500, ease: 'Back.easeOut' })
                .then(function () { return U.esperar(scene, 700); })
                .then(function () { return U.tween(scene, { targets: med, x: slot.x, y: slot.y, scale: 1, duration: 700, ease: 'Sine.easeInOut' }); })
                .then(function () { med.setDepth(35); slot.lleno = true; U.sfx('ding'); });
        },

        albumFinal: async function () {
            var scene = this, m = this.m();
            var nombres = ['El helado', 'El frío', 'El sabor', 'La fiesta'];
            var tEst = Math.max(28, Math.min(38, Math.round(m.h * 0.05))), y0 = 23 + tEst + 10;
            var ph = Math.min(280, Math.max(160, m.h * 0.34)), pw = Math.min(m.w * 0.64, 780), cx = m.w * 0.5, cy = y0 + ph / 2;
            var escMed = Math.min(2.3, ph * 0.2 / 28);
            var panel = this.add.graphics().setDepth(45).setAlpha(0);
            panel.fillStyle(0x24425e, 0.84); panel.fillRoundedRect(cx - pw / 2, cy - ph / 2, pw, ph, 26); panel.lineStyle(5, 0xffd43b, 1); panel.strokeRoundedRect(cx - pw / 2, cy - ph / 2, pw, ph, 26);
            var estilo = { fontFamily: 'Fredoka, Arial, sans-serif', fontSize: Math.round(Math.max(16, m.h * 0.028)) + 'px', color: '#ffffff', fontStyle: 'bold', stroke: '#24425e', strokeThickness: 5 };
            var titulo = this.add.text(cx, y0 + ph * 0.14, '¡Mi heladería!', Object.assign({}, estilo, { fontSize: Math.round(Math.max(22, m.h * 0.045)) + 'px', color: '#bfe6ff' })).setOrigin(0.5).setDepth(51).setAlpha(0);
            this.tweens.add({ targets: [panel, titulo], alpha: 1, duration: 500 });
            this.slots.forEach(function (sl) { scene.tweens.add({ targets: sl, alpha: 0, duration: 400 }); });
            var paso = pw / 4;
            for (var i = 0; i < 4; i++) {
                var med = this.medallas[i]; if (!med) continue;
                var tx = cx - pw / 2 + paso * (i + 0.5), ty = y0 + ph * 0.52;
                med.setDepth(52); this.tweens.add({ targets: med, x: tx, y: ty, scale: escMed, duration: 700, delay: 300 + i * 200, ease: 'Back.easeOut' });
                var t = this.add.text(tx, y0 + ph * 0.86, nombres[i], estilo).setOrigin(0.5).setDepth(51).setAlpha(0);
                this.tweens.add({ targets: t, alpha: 1, duration: 400, delay: 700 + i * 200 });
            }
            U.sfx('celebracion');
            await this.ctx.decir({ voz: 'zoe', texto: '¡Mira tu álbum! Armaste el helado, lo enfriaste, lo probaste y lo compartiste.' });
            await U.esperar(this, 600);
        },

        crearBailarines: function () {
            var scene = this, m = this.m();
            if (this.bailarines.length || !global.AsociaPj3D || m.w < 900) return;
            var alto = Math.min(m.h * 0.3, 220);
            [['nino', 0.1]].forEach(function (q, i) {
                var pj = global.AsociaPj3D.crear(q[0], { alto: alto, clip: 'Bailar', giro: i ? -0.3 : 0.3 });
                pj.visible(true); scene.bailarines.push({ pj: pj, x: q[1], y: 0.88, alto: alto });
            });
        },

        /* ── API ───────────────────────────────────────────────── */

        demo: async function () {
            await this.esperarArte();
            var scene = this, m = this.m(), ctx = this.ctx, t = ctx.textos || {}, u = m.u;
            this.modo = 'demo';
            var col = this.v.sab[0].color;
            var cono = this.construirHelado();
            var bola = this.piezaImg(Arte.claveBola(col), 70, 58, m.ixs[0], m.iy - 28 * m.ei, m.ei * 1.15, 12);
            var limpiar = function () { ctx.quitarMano(); [cono, bola].forEach(function (o) { if (!o.active) return; scene.tweens.add({ targets: o, alpha: 0, duration: 300, onComplete: function () { o.destroy(); } }); }); scene.modo = ''; scene.helado = null; scene.H = { bolas: [], sirope: null, chispas: false, cereza: false, tibio: false, frio: 0 }; };
            this.decirSuelto({ voz: 'zoe', texto: t.demostracion || '¡Mira! Pongo una bola de helado en el cono.' });
            await U.esperar(this, 350);
            if (!ctx.vivo() || !ctx.enDemo()) return limpiar();
            var d = this.cima();
            await ctx.mano({ punto: { x: bola.x, y: bola.y }, holdMs: 300, arrastre: { dx: d.x - bola.x, dy: d.y - bola.y, durMs: 1000, soltarEnDestino: true }, onDuranteArrastre: function () { scene.tweens.add({ targets: bola, x: d.x, y: d.y, scale: m.eb, duration: 1000, ease: 'Sine.easeInOut' }); } });
            this.posarBola(bola, col);
            if (ctx.vivo() && ctx.enDemo()) await ctx.decir({ voz: 'zoe', texto: t.demostracionFin || '¡Ahora te toca a ti!' }, { minMs: 900 });
            limpiar();
            await U.esperar(this, 350);
            void u;
        },

        jugar: async function () {
            await this.esperarArte();
            var pasos = [
                { f: 'armar', icono: 'helado', frase: { voz: 'zeus', texto: '¡Armaste tu helado! Tiene tres bolas.' } },
                { f: 'enfriar', icono: 'copo', frase: { voz: 'zoe', texto: '¡Qué frío! Tu helado ya no se derrite.' } },
                { f: 'probar', icono: 'cuchara', frase: { voz: 'zeus', texto: '¡Descubriste el helado! Es dulce y frío.' } },
                { f: 'repartir', icono: 'fiesta', frase: { voz: 'zoe', texto: '¡Todos comieron helado! Qué dulce y qué frío.' } }
            ];
            this.decirSuelto((this.reto && this.reto.presentacion) || { voz: 'zeus', texto: '¡A preparar un helado!' });
            for (var i = 0; i < pasos.length; i++) {
                await this[pasos[i].f]();
                if (!this.ctx.vivo()) return;
                this.descubrir(i, pasos[i].icono);
                await this.ctx.decir(pasos[i].frase, { estado: 'acierto' });
                if (this.ganarNivel) await this.ganarNivel(i);
                if (!this.ctx.vivo()) return;
            }
        },

        fiestaFinal: async function () {
            var scene = this, m = this.m();
            this.modo = 'final'; this.paso = '';
            if (this.extras) this.extras.fin = true;
            this.crearBailarines(); this.presentador('Bailar', 60000);
            S.musica();
            this.ctx.decir({ voz: 'zoe', texto: '¡Excelente! Descubriste el helado: ¡es dulce y frío!' });
            var cols = [[0xff6b9d, 0xffd43b], [0x4dabf7, 0xffffff], [0x69db7c, 0xffd43b], [0xcc5de8, 0xff8787]];
            for (var i = 0; i < 4; i++) {
                (function (i) {
                    var x = m.w * (0.15 + Math.random() * 0.6), y = m.h * (0.16 + Math.random() * 0.22);
                    var cohete = scene.add.circle(x, m.h * 0.6, 5, 0xffffff).setDepth(40);
                    scene.tweens.add({ targets: cohete, y: y, duration: 600, ease: 'Quad.easeOut', onComplete: function () { cohete.destroy(); U.sfx('explota'); U.estallido(scene, x, y, { n: 24, dist: m.h * 0.18, tex: 'chispa', depth: 40, colores: cols[i], ms: 1200, tam: 30, gravedad: 40 }); } });
                })(i);
                await U.esperar(this, 500);
            }
            U.confeti(this, 100);
            await this.albumFinal();
            L().titulo(this, '¡Maestro heladero!', { y: m.h - 46, x: (m.w - 140) / 2, ancho: m.w - 190 });
            await U.esperar(this, 4200);
            S.parar();
            this.bailarines.forEach(function (b) { if (b.pj) b.pj.visible(false); });
        },

        estado: function () {
            var obj = null;
            try { obj = this.objetivoFn ? this.objetivoFn() : null; } catch (e) { obj = null; }
            var H = this.H || {};
            return { modo: this.modo, paso: this.paso || '', objetivo: obj, entrada: this.diagEntrada, lado: this.v.lado, v1: this.v.v1, v2: this.v.v2, v3: this.v.v3, v4: this.v.v4, v5: this.v.v5, slot: this.v.slot, sab: this.v.sab.map(function (s) { return s.id; }), bolas: (H.bolas || []).length, frio: H.frio, tibio: H.tibio, aciertos: this.aciertos };
        }
    };

    global.PedniaHeladeria = B.crearMotor({ id: 'heladeria', fondo: '#dff1ff', extras: true, escena: escena });
})(typeof window !== 'undefined' ? window : this);
