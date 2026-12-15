/**
 * PedniaObservatorio — "El observatorio de luz" (Conectando el sol — Vista, 5-6 años).
 *
 * Un observatorio con cúpula, telescopio y una esfera de cristal donde brilla un sol radiante.
 *   1. El sol         (reto del documento): se arrastra el cable desde la esfera hasta el sentido correcto.
 *                     Prueba del documento (filtro de luz y color): la luz pasa por un filtro de color y hay
 *                     que tocar el color que ve el ojo.
 *   2. Rayos de luz   un rayo de sol entra por la ventana: se tocan los espejos para girarlos y guiar el rayo
 *                     hasta la lente del ojo (dos tableros, el segundo con más espejos).
 *   Cierre del documento: el Tablero de Control Humano.
 */
(function (global) {
    'use strict';

    var B = global.PedniaParejaBase;
    var U = B.util;
    var L = function () { return global.PedniaLab; };
    var A = function () { return global.PedniaArte; };

    // Direcciones: 0 = derecha, 1 = abajo, 2 = izquierda, 3 = arriba.
    var DX = [1, 0, -1, 0];
    var DY = [0, 1, 0, -1];
    // Espejo '\' : derecha→abajo, abajo→derecha, izquierda→arriba, arriba→izquierda.
    // Espejo '/' : derecha→arriba, arriba→derecha, izquierda→abajo, abajo→izquierda.
    function reflejar(dir, tipo) {
        if (tipo === '\\') return [1, 0, 3, 2][dir];
        return [3, 2, 1, 0][dir];
    }

    /* Recursos del diseñador (img/diseno): [clave, archivo, ancho y alto de rasterizado]. */
    var DIR = 'img/diseno/';
    var VER = '?v=20261214';
    var FW = 1280;
    var FH = 800;
    var ARTE = [
        ['ob:fondo1', 'fondo1.svg', 1920, 1200],
        ['ob:fondo2', 'fondo2.svg', 1920, 1200]
    ];

    var COLORES = [
        { n: 'rojo', c: 0xfa5252 }, { n: 'azul', c: 0x339af0 }, { n: 'verde', c: 0x51cf66 }, { n: 'amarillo', c: 0xfcc419 }
    ];

    var escena = {
        create: function () {
            this.modo = '';
            this.cablesLab = [];
            // Los cinco sentidos se barajan: el ojo no queda siempre en el mismo lugar.
            var ops = U.mezclar(((this.reto && this.reto.opciones) || ['oido', 'lengua', 'ojo', 'nariz', 'mano']).slice());
            this.dibujarFondo();
            this.est = L().estaciones(this, ops, { depth: 20 });
            this.organos = this.est.organos;
            this.rayo = this.add.graphics().setDepth(18).setBlendMode(Phaser.BlendModes.ADD);
            this.cargarArte();
            var scene = this;
            this.scale.on('resize', function () { scene.dibujarFondo(); scene.est.ubicar(); });
        },

        m: function () {
            var w = this.scale.width;
            var h = this.scale.height;
            var F = this.mapa();
            return {
                w: w, h: h, cx: w * 0.5,
                // La esfera de cristal empieza por debajo del globo de diálogo.
                esfera: (function () {
                    var r = Math.min(w * 0.11, h * 0.15, 110);
                    return { x: w * 0.5, y: Math.max(h * 0.31, 110 + r), r: r };
                })(),
                piso: F.sy(530),
                obj: Phaser.Math.Clamp(Math.min(w, h) * 0.2, 90, 160)
            };
        },

        /* ── Escenario: observatorio (arte del diseñador) ─────────── */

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

        esperarArte: function () {
            return Promise.race([this.arteLista, U.esperar(this, 6000)]);
        },

        /** Fondo 1280×800 a pantalla completa (cover), con más recorte arriba que abajo. */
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

        aplicarArte: function () {
            if (this.arte || !this.textures.exists('ob:fondo1')) return;
            this.arte = true;
            this.fondo1 = this.add.image(0, 0, 'ob:fondo1').setOrigin(0).setDepth(-31);
            this.fondo2 = this.textures.exists('ob:fondo2') ? this.add.image(0, 0, 'ob:fondo2').setOrigin(0).setDepth(-31).setAlpha(0) : null;
            this.crearAmbiente();
            this.dibujarFondo();
            this.est.ubicar();
        },

        /** Pasa del observatorio (1) al cielo de estrellas (2) y viceversa. */
        cambiarFondo: function (n) {
            if (!this.fondo2) return;
            this.tweens.add({ targets: this.fondo1, alpha: n === 1 ? 1 : 0, duration: 900 });
            this.tweens.add({ targets: this.fondo2, alpha: n === 2 ? 1 : 0, duration: 900 });
            if (this.telescopioG) this.tweens.add({ targets: this.telescopioG, alpha: n === 1 ? 1 : 0, duration: 600 });
        },

        /** Vida del fondo sin cambiarlo: estrellas que titilan, resplandor de las galaxias, estrellas fugaces y ondas de luz. */
        crearAmbiente: function () {
            var scene = this;
            var Atex = A();
            this.tw1 = [];
            this.tw2 = [];
            this.halos = [];
            function chispa(lista, x0, x1, y0, y1, n, tint) {
                for (var q = 0; q < n; q++) {
                    var s = scene.add.image(0, 0, Atex.textura(scene, 'chispa', 64)).setTint(tint || 0xffffff).setDepth(-29).setAlpha(0);
                    s.fx = U.rnd(x0, x1); s.fy = U.rnd(y0, y1); s.fase = Math.random() * 20; s.vel = U.rnd(0.8, 2.2); s.tam = U.rnd(6, 14);
                    lista.push(s);
                }
            }
            // Estrellas nuevas dentro de los dos ventanales y por todo el cielo del fondo 2.
            chispa(this.tw1, 25, 590, 200, 500, 14);
            chispa(this.tw1, 690, 1265, 200, 500, 14);
            chispa(this.tw2, 0, 1280, 0, 800, 40);
            // Resplandor de las galaxias y soles de los ventanales (fx, fy, color, tamaño).
            [[499, 291, 0xffe066, 150], [237, 363, 0xffa94d, 110], [925, 376, 0xf06fff, 190], [1208, 326, 0x748ffc, 100], [528, 379, 0x74c0fc, 60], [29, 245, 0xff6b6b, 60]].forEach(function (p, i) {
                var h = scene.add.image(0, 0, Atex.textura(scene, 'humo', 128)).setTint(p[2]).setBlendMode(Phaser.BlendModes.ADD).setDepth(-29).setAlpha(0);
                h.fx = p[0]; h.fy = p[1]; h.tam = p[3]; h.fase = i * 1.9;
                scene.halos.push(h);
            });
            // Centro del cielo estrellado (fondo 2).
            this.centro2 = this.add.image(0, 0, Atex.textura(this, 'humo', 128)).setTint(0xb197fc).setBlendMode(Phaser.BlendModes.ADD).setDepth(-29).setAlpha(0);
            this.fugaces = this.time.addEvent({
                delay: 4200, loop: true, callback: function () {
                    if (U.reducido() || !scene.fondo1 || scene.fondo1.alpha < 0.9 || scene.modo === 'telescopio') return;
                    var F = scene.mapa();
                    var izq = Math.random() < 0.5;
                    var x = F.sx(izq ? U.rnd(60, 350) : U.rnd(720, 1000));
                    var y = F.sy(U.rnd(210, 300));
                    var e = scene.add.image(x, y, Atex.textura(scene, 'chispa', 64)).setDepth(-28).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(26 * F.k, 5 * F.k).setAngle(28);
                    scene.tweens.add({ targets: e, x: x + 170 * F.k, y: y + 90 * F.k, alpha: { from: 1, to: 0 }, duration: 900, ease: 'Sine.easeIn', onComplete: function () { e.destroy(); } });
                }
            });
            this.ondas = this.time.addEvent({
                delay: 2600, loop: true, callback: function () {
                    if (U.reducido() || !scene.fondo2 || scene.fondo2.alpha < 0.9) return;
                    var F = scene.mapa();
                    var c = scene.add.circle(F.sx(640), F.sy(402), 60 * F.k).setStrokeStyle(2, 0xcfc4ff, 0.8).setDepth(-28);
                    scene.tweens.add({ targets: c, scale: 7, alpha: 0, duration: 3200, ease: 'Sine.easeOut', onComplete: function () { c.destroy(); } });
                }
            });
        },

        animarFondo: function (time, quieto) {
            if (!this.arte) return;
            var F = this.mapa();
            var a1 = this.fondo1.alpha;
            var a2 = this.fondo2 ? this.fondo2.alpha : 0;
            this.tw1.forEach(function (s) {
                s.setPosition(F.sx(s.fx), F.sy(s.fy)).setDisplaySize(s.tam * F.k, s.tam * F.k);
                s.setAlpha(a1 * (quieto ? 0.5 : Math.pow(Math.abs(Math.sin(time / 1000 * s.vel + s.fase)), 3)) * 0.9);
            });
            this.tw2.forEach(function (s) {
                s.setPosition(F.sx(s.fx), F.sy(s.fy)).setDisplaySize(s.tam * F.k, s.tam * F.k);
                s.setAlpha(a2 * (quieto ? 0.5 : Math.pow(Math.abs(Math.sin(time / 1000 * s.vel + s.fase)), 3)) * 0.9);
            });
            this.halos.forEach(function (h) {
                var p = quieto ? 0.5 : 0.5 + 0.5 * Math.sin(time / 1400 + h.fase);
                h.setPosition(F.sx(h.fx), F.sy(h.fy)).setDisplaySize(h.tam * F.k * (1 + 0.12 * p), h.tam * F.k * (1 + 0.12 * p));
                h.setAlpha(a1 * (0.12 + 0.2 * p));
            });
            var pc = quieto ? 0.5 : 0.5 + 0.5 * Math.sin(time / 900);
            this.centro2.setPosition(F.sx(640), F.sy(402)).setDisplaySize(180 * F.k * (1 + 0.2 * pc), 180 * F.k * (1 + 0.2 * pc)).setAlpha(a2 * (0.25 + 0.3 * pc));
        },

        dibujarFondo: function () {
            var m = this.m();
            if (this.arte) {
                var F = this.mapa();
                this.fondo1.setPosition(F.ox, F.oy).setDisplaySize(F.dw, F.dh);
                if (this.fondo2) this.fondo2.setPosition(F.ox, F.oy).setDisplaySize(F.dw, F.dh);
                this.dibujarTelescopio(m);
            }
            this.dibujarEsfera();
        },

        /** Telescopio sobre el suelo del observatorio, a la izquierda. */
        dibujarTelescopio: function (m) {
            var g = this.telescopioG || (this.telescopioG = this.add.graphics().setDepth(-20));
            g.clear();
            var tx = m.w * 0.14;
            var ty = m.piso + m.h * 0.07;
            g.fillStyle(0x000000, 0.18);
            g.fillEllipse(tx, ty + 4, 96, 16);
            g.fillStyle(0x495057, 1);
            g.fillTriangle(tx - 40, ty, tx, ty - 80, tx + 40, ty);
            g.fillStyle(0x343a40, 1);
            g.fillTriangle(tx - 30, ty, tx, ty - 70, tx + 6, ty);
            g.fillStyle(0xdee2e6, 1);
            g.save();
            g.translateCanvas(tx, ty - 84);
            g.rotateCanvas(-0.7);
            g.fillRoundedRect(-24, -14, 110, 28, 10);
            g.fillStyle(0x4dabf7, 1);
            g.fillRoundedRect(80, -16, 16, 32, 6);
            g.restore();
        },

        dibujarEsfera: function () {
            var e = this.m().esfera;
            var g = this.esferaG || (this.esferaG = this.add.graphics().setDepth(-14));
            var v = this.vidrioG || (this.vidrioG = this.add.graphics().setDepth(14));
            g.clear();
            v.clear();
            // Pedestal y toma del cable.
            g.fillStyle(0x868e96, 1);
            g.fillRoundedRect(e.x - e.r * 0.7, e.y + e.r * 0.9, e.r * 1.4, e.r * 0.3, 10);
            g.fillStyle(0x495057, 1);
            g.fillRoundedRect(e.x - e.r * 0.9, e.y + e.r * 1.15, e.r * 1.8, e.r * 0.22, 10);
            g.fillStyle(0x212529, 1);
            g.fillRoundedRect(e.x - 24, e.y + e.r * 1.3, 48, 22, 8);
            g.fillStyle(0x4dabf7, 1);
            g.fillCircle(e.x, e.y + e.r * 1.3 + 11, 6);
            this.toma = { x: e.x, y: e.y + e.r * 1.3 + 11 };
            // Esfera de cristal.
            v.fillStyle(0xd0ebff, 0.12);
            v.fillCircle(e.x, e.y, e.r);
            v.lineStyle(3, 0xffffff, 0.7);
            v.strokeCircle(e.x, e.y, e.r);
            v.fillStyle(0xffffff, 0.35);
            v.fillEllipse(e.x - e.r * 0.4, e.y - e.r * 0.45, e.r * 0.4, e.r * 0.22);
        },

        crearSol: function () {
            var e = this.m().esfera;
            var c = this.add.container(e.x, e.y).setDepth(12);
            var halo = this.add.image(0, 0, A().textura(this, 'humo', 128)).setTint(0xffe066).setDisplaySize(e.r * 3, e.r * 3).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.7);
            var rayos = this.add.image(0, 0, A().textura(this, 'sol_rayos', 256)).setDisplaySize(e.r * 1.7, e.r * 1.7);
            var cara = this.add.image(0, 0, A().textura(this, 'sol', 256)).setDisplaySize(e.r * 1.7, e.r * 1.7);
            c.add([halo, rayos, cara]);
            c.rayos = rayos;
            c.halo = halo;
            this.sol = c;
            return c;
        },

        /* ── Ronda 1 ───────────────────────────────────────────── */

        rondaSol: async function () {
            var scene = this;
            this.modo = 'sol';
            var s = this.crearSol();
            s.setScale(0.2);
            this.tweens.add({ targets: s, scale: 1, duration: 800, ease: 'Back.easeOut' });
            U.sfx('shineGlimmer');
            await this.ctx.decir(this.reto.presentacion || { voz: 'zeus', texto: 'Conecta el sol con el sentido que nos permite captar la luz y los colores del día.' });
            var r = this.reto;
            var cb = await L().conectar(this, this.est, {
                desde: function () { return scene.toma; },
                correcto: 'ojo',
                alError: function (id) {
                    var linea = null;
                    (r.errores || []).forEach(function (e) { if (!linea && (e.objetos || []).indexOf(id) >= 0) linea = e; });
                    return scene.ctx.decir(linea || r.errorOtro || { voz: 'zeus', texto: 'Escucha u observa nuevamente. ¡Inténtalo otra vez!' });
                }
            });
            for (var i = 0; i < 4; i++) this.time.delayedCall(i * 160, function () { scene.luzPorCable(cb); });
            U.sfx('shineGlimmer');
            await U.esperar(this, 700);
            var ojo = this.organos.ojo;
            ojo.parpadear();
            await ojo.reaccion('acierto');
            await this.filtros();
            await this.ctx.decir(r.acierto || { voz: 'zeus', texto: '¡Muy bien!' }, { estado: 'acierto' });
        },

        luzPorCable: function (cb) {
            var p = { t: 0 };
            var c = this.add.circle(0, 0, 8, 0xffe066).setDepth(30).setBlendMode(Phaser.BlendModes.ADD);
            this.tweens.add({
                targets: p, t: 1, duration: 650, ease: 'Sine.easeIn',
                onUpdate: function () { var q = cb.punto(p.t); c.setPosition(q.x, q.y); },
                onComplete: function () { c.destroy(); }
            });
        },

        /** Prueba del documento: la luz pasa por un filtro de color; tocar el color que ve el ojo. */
        filtros: async function () {
            var scene = this;
            var m = this.m();
            var e = m.esfera;
            var ojo = this.organos.ojo;
            var tam = Math.min(m.w * 0.075, 64);
            var px = Math.min(m.w - tam * 1.2, e.x + e.r * 1.9);
            var muestras = COLORES.map(function (c, i) {
                var k = scene.add.container(px + (i % 2) * tam * 1.25, e.y - tam * 0.65 + Math.floor(i / 2) * tam * 1.3).setDepth(30);
                var g = scene.add.graphics();
                g.fillStyle(0xffffff, 1);
                g.fillRoundedRect(-tam / 2, -tam / 2, tam, tam, 12);
                g.fillStyle(c.c, 1);
                g.fillRoundedRect(-tam / 2 + 6, -tam / 2 + 6, tam - 12, tam - 12, 8);
                k.add(g);
                k.color = c;
                k.tam = tam;
                k.alpha = 0;
                scene.tweens.add({ targets: k, alpha: 1, duration: 300, delay: i * 80 });
                return k;
            });
            // Filtro de cristal que se pone delante del sol.
            var filtro = this.add.circle(e.x, e.y, e.r * 0.92, 0xffffff, 0.5).setDepth(15).setStrokeStyle(5, 0xdee2e6).setAlpha(0);
            await this.ctx.decir({ voz: 'zeus', texto: '¡Prueba de filtros de color! La luz pasa por el filtro: toca el color que ve el ojo.' });
            var orden = U.mezclar(COLORES.slice()).slice(0, 3);
            for (var r = 0; r < orden.length; r++) {
                var c = orden[r];
                filtro.fillColor = c.c;
                filtro.x = e.x - e.r * 2;
                await U.tween(this, { targets: filtro, x: e.x, alpha: 0.6, duration: 450, ease: 'Back.easeOut' });
                this.sol.halo.setTint(c.c);
                ojo.cont.list.forEach(function () {});
                ojo.mirar(e.x, e.y);
                await new Promise(function (resolver) {
                    var ocupado = false;
                    var pista = U.crearPista(scene, 8000, function (cancelado) {
                        var k = muestras.find(function (mm) { return mm.color === c; });
                        return scene.ctx.mano({ punto: { x: k.x, y: k.y }, holdMs: 400, cancelado: cancelado });
                    });
                    pista.reiniciar();
                    var toque = function (p) {
                        if (ocupado) return;
                        var k = muestras.find(function (mm) { return Math.abs(p.x - mm.x) < mm.tam / 2 && Math.abs(p.y - mm.y) < mm.tam / 2; });
                        if (!k) return;
                        pista.reiniciar();
                        scene.ctx.quitarMano();
                        if (k.color === c) {
                            scene.input.off('pointerdown', toque);
                            pista.parar();
                            U.sfx('chispas');
                            scene.tweens.add({ targets: k, scale: 1.25, duration: 200, yoyo: true });
                            U.estallido(scene, ojo.cont.x, ojo.cont.y - 40, { n: 10, dist: 70, colores: [c.c] });
                            ojo.parpadear();
                            scene.ctx.decir({ voz: 'zoe', texto: '¡Sí! El ojo ve el color ' + c.n + '.' }, { estado: 'acierto' });
                            scene.time.delayedCall(1200, resolver);
                            return;
                        }
                        ocupado = true;
                        scene.tweens.add({ targets: k, angle: { from: -10, to: 10 }, duration: 80, yoyo: true, repeat: 2, onComplete: function () { k.angle = 0; } });
                        scene.ctx.decir({ voz: 'zeus', texto: 'Ese es ' + k.color.n + '. Observa bien el color de la luz.' });
                        scene.time.delayedCall(1100, function () { ocupado = false; });
                    };
                    scene.input.on('pointerdown', toque);
                });
                await U.tween(this, { targets: filtro, x: e.x + e.r * 2, alpha: 0, duration: 350 });
            }
            this.sol.halo.setTint(0xffe066);
            filtro.destroy();
            muestras.forEach(function (k) { scene.tweens.add({ targets: k, alpha: 0, duration: 300, onComplete: function () { k.destroy(); } }); });
        },

        /* ── Ronda 2: espejos ──────────────────────────────────── */

        rondaEspejos: async function (parte) {
            var scene = this;
            if (parte === 2) {
                await this.ctx.decir({ voz: 'zeus', texto: '¡Excelente! Ahora con más espejos.' }, { estado: 'acierto' });
                await this.tableroEspejos(2);
                return;
            }
            this.modo = 'espejos';
            this.cablesLab.forEach(function (c) { c.destruir(); });
            this.cablesLab = [];
            this.est.orden.forEach(function (id) { scene.est.encender(id, false); });
            // La esfera se aparta: el sol pasa a la ventana de la izquierda.
            this.tweens.add({ targets: [this.esferaG, this.vidrioG], alpha: 0, duration: 400 });
            this.tweens.add({ targets: this.sol, alpha: 0, duration: 400 });
            await this.ctx.decir({ voz: 'zoe', texto: '¡Un rayo de sol entra al observatorio! Toca los espejos para girarlos y lleva la luz hasta el ojo.' });
            await this.tableroEspejos(1);
        },

        /* ── Ronda 4: cazador de estrellas con el telescopio ──── */

        rondaTelescopio: async function () {
            var scene = this;
            var m = this.m();
            this.modo = 'telescopio';
            this.cambiarFondo(2);
            this.cablesLab.forEach(function (c) { c.destruir(); });
            this.cablesLab = [];
            this.est.orden.forEach(function (id) { scene.est.encender(id, false); });
            var R = Math.max(70, m.obj * 0.62);
            // cuatro estrellas escondidas en la cúpula, bien separadas
            var yMin = 125, yMax = m.piso - 50;
            var pts = [];
            for (var intento = 0; intento < 200 && pts.length < 4; intento++) {
                var q = { x: U.rnd(m.w * 0.12, m.w * 0.88), y: U.rnd(yMin, yMax) };
                if (q.x < m.w * 0.22 && q.y > m.h * 0.3) continue;      // el telescopio ocupa esa esquina
                if (pts.every(function (o) { return Phaser.Math.Distance.Between(o.x, o.y, q.x, q.y) > R * 1.9; })) pts.push(q);
            }
            this.estrellasT = pts.map(function (q) {
                var c = scene.add.container(q.x, q.y).setDepth(9);
                var halo = scene.add.image(0, 0, A().textura(scene, 'humo', 128)).setTint(0xfff3bf).setDisplaySize(R * 0.9, R * 0.9).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
                var est = scene.add.image(0, 0, A().textura(scene, 'estrella', 64)).setDisplaySize(10, 10).setAlpha(0.28);
                c.add([halo, est]);
                c.halo = halo; c.est = est; c.luz = 0; c.hecha = false;
                return c;
            });
            this.lente = this.add.container(m.w * 0.5, (yMin + yMax) / 2).setDepth(19);
            var lg = this.add.graphics();
            lg.fillStyle(0xa5d8ff, 0.12); lg.fillCircle(0, 0, R);
            lg.lineStyle(8, 0x74c0fc, 1); lg.strokeCircle(0, 0, R);
            lg.lineStyle(3, 0xffffff, 0.7); lg.strokeCircle(0, 0, R - 8);
            lg.lineStyle(5, 0xffffff, 0.8); lg.beginPath(); lg.arc(0, 0, R * 0.78, Math.PI * 1.1, Math.PI * 1.5); lg.strokePath();
            this.lente.add(lg);
            this.lente.R = R;
            this.lente.setAlpha(0);
            this.tweens.add({ targets: this.lente, alpha: 1, duration: 500 });
            this.encontradas = 0;
            await this.ctx.decir({ voz: 'zoe', texto: '¡Hay estrellas escondidas en el cielo! Mueve el telescopio con el dedo: cuando pase sobre una, brillará para los ojos.' });
            var cv = function (p) { scene.lente.setPosition(Phaser.Math.Clamp(p.x, R * 0.4, m.w - R * 0.4), Phaser.Math.Clamp(p.y, 110, m.piso)); };
            var abajo = function (p) { scene.pista.reiniciar(); scene.ctx.quitarMano(); cv(p); };
            var mover = function (p) { if (p.isDown) { scene.pista.reiniciar(); cv(p); } };
            this.input.on('pointerdown', abajo);
            this.input.on('pointermove', mover);
            this.pista = U.crearPista(this, 8000, function (cancelado) {
                var e = scene.estrellasT.find(function (k) { return !k.hecha; });
                if (!e) return Promise.resolve();
                return scene.ctx.mano({ punto: { x: scene.lente.x, y: scene.lente.y }, holdMs: 250, cancelado: cancelado, arrastre: { dx: e.x - scene.lente.x, dy: e.y - scene.lente.y, durMs: 1200 }, onDuranteArrastre: function () { } });
            });
            this.pista.reiniciar();
            await new Promise(function (r) { scene.finTele = r; });
            this.input.off('pointerdown', abajo);
            this.input.off('pointermove', mover);
            this.pista.parar();
            this.ctx.quitarMano();
            this.tweens.add({ targets: this.lente, alpha: 0, duration: 400, onComplete: function () { scene.lente.destroy(); } });
            this.cambiarFondo(1);
            this.modo = '';
        },

        luzTelescopio: function (dt) {
            var scene = this;
            var R = this.lente.R;
            this.estrellasT.forEach(function (e) {
                if (e.hecha) return;
                var d = Phaser.Math.Distance.Between(e.x, e.y, scene.lente.x, scene.lente.y);
                var dentro = d < R * 0.85;
                e.luz = Math.max(0, Math.min(1, e.luz + (dentro ? dt / 0.9 : -dt * 0.8)));
                e.est.setDisplaySize(10 + e.luz * 46, 10 + e.luz * 46).setAlpha(0.28 + e.luz * 0.72);
                e.halo.setAlpha(e.luz * 0.9);
                e.est.angle = e.luz * 25;
                if (e.luz >= 1) scene.cazar(e);
            });
        },

        cazar: async function (e) {
            if (e.hecha) return;
            e.hecha = true;
            this.encontradas += 1;
            var ojo = this.organos.ojo;
            var h = this.est.enchufe('ojo');
            U.sfx('shineGlimmer');
            U.estallido(this, e.x, e.y, { n: 10, dist: 90, colores: [0xffe066, 0xfff3bf, 0xffffff] });
            this.est.encender('ojo', true);
            var scene = this;
            await U.tween(this, { targets: e, x: h.x, y: h.y, scale: 0.4, duration: 650, ease: 'Sine.easeIn' });
            ojo.parpadear();
            ojo.reaccion('acierto');
            e.destroy();
            this.time.delayedCall(500, function () { scene.est.encender('ojo', false); });
            if (this.encontradas === 2) this.ctx.decir({ voz: 'zoe', texto: '¡Muy bien! Los ojos ven las estrellas que brillan.' }, { estado: 'acierto' });
            if (this.encontradas >= 4 && this.finTele) {
                var fin = this.finTele;
                this.finTele = null;
                ojo.gafas(true);
                await this.ctx.decir({ voz: 'zeus', texto: '¡Encontraste todas las estrellas! La luz se capta con los ojos.' }, { estado: 'acierto' });
                ojo.gafas(false);
                fin();
            }
        },

        tableroEspejos: async function (nivel) {
            var scene = this;
            var m = this.m();
            var ojoP = this.est.enchufe('ojo');
            var filas = 4;
            var cols = 5;
            var arriba = m.h * 0.15;
            var abajo = ojoP.y - 26;
            var lado = Math.min((abajo - arriba) / filas, (m.w * 0.62) / cols, 92);
            // La columna de salida queda justo encima de la estación del ojo.
            var cS = nivel === 1 ? 3 : 4;
            var x0 = ojoP.x - (cS + 0.5) * lado;
            if (x0 < lado * 1.5) { cS = Math.max(1, Math.floor((ojoP.x - lado * 1.5) / lado - 0.5)); x0 = ojoP.x - (cS + 0.5) * lado; }
            if (x0 + cols * lado > m.w - 10) { cS = cols - 1; x0 = ojoP.x - (cS + 0.5) * lado; }
            var y0 = abajo - filas * lado;
            // La entrada del rayo y el camino cambian en cada partida.
            var r0 = nivel === 1 ? Phaser.Math.Between(0, 2) : Phaser.Math.Between(0, 1);
            // Camino solución.
            var espejos = [];
            if (nivel === 1) {
                espejos.push({ f: r0, c: cS, sol: '\\' });
            } else {
                var c1 = cS >= 2 ? Phaser.Math.Between(1, cS - 1) : 1;
                var r1 = Phaser.Math.Between(r0 + 1, filas - 1);
                espejos.push({ f: r0, c: c1, sol: '\\' });
                espejos.push({ f: r1, c: c1, sol: '\\' });
                espejos.push({ f: r1, c: cS, sol: '\\' });
            }
            // Celdas por donde pasa el rayo correcto (ahí no puede haber espejos de despiste).
            var camino = {};
            var marcar = function (f, c) { camino[f + ',' + c] = true; };
            if (nivel === 1) {
                for (var q = 0; q <= cS; q++) marcar(r0, q);
                for (var q2 = r0; q2 < filas; q2++) marcar(q2, cS);
            } else {
                var cc1 = espejos[0].c;
                var rr1 = espejos[1].f;
                for (var a1 = 0; a1 <= cc1; a1++) marcar(r0, a1);
                for (var a2 = r0; a2 <= rr1; a2++) marcar(a2, cc1);
                for (var a3 = cc1; a3 <= cS; a3++) marcar(rr1, a3);
                for (var a4 = rr1; a4 < filas; a4++) marcar(a4, cS);
            }
            // Espejos de despiste.
            var libres = [];
            for (var i = 0; i < filas; i++) for (var j = 0; j < cols; j++) {
                if (!camino[i + ',' + j]) libres.push({ f: i, c: j });
            }
            U.mezclar(libres).slice(0, nivel === 1 ? 2 : 3).forEach(function (l) { espejos.push({ f: l.f, c: l.c, sol: null }); });
            espejos.forEach(function (e) { e.tipo = Math.random() < 0.5 ? '/' : '\\'; });
            // Que al menos un espejo del camino empiece mal.
            var malo = espejos.find(function (e) { return e.sol; });
            malo.tipo = '/';
            var cont = this.add.container(0, 0).setDepth(16);
            var marco = this.add.graphics();
            marco.fillStyle(0x0b1533, 0.85);
            marco.fillRoundedRect(x0 - 8, y0 - 8, cols * lado + 16, filas * lado + 16, 14);
            marco.lineStyle(2, 0x3b5bdb, 0.7);
            for (var a = 0; a <= cols; a++) marco.lineBetween(x0 + a * lado, y0, x0 + a * lado, y0 + filas * lado);
            for (var b = 0; b <= filas; b++) marco.lineBetween(x0, y0 + b * lado, x0 + cols * lado, y0 + b * lado);
            cont.add(marco);
            // Ventana con el sol a la izquierda.
            var ventana = this.add.container(x0 - lado * 0.75, y0 + (r0 + 0.5) * lado);
            ventana.add(this.add.circle(0, 0, lado * 0.5, 0x1c2c5c).setStrokeStyle(4, 0xadb5bd));
            ventana.add(this.add.image(0, 0, A().textura(this, 'sol', 128)).setDisplaySize(lado * 0.8, lado * 0.8));
            cont.add(ventana);
            // Lente sobre el ojo.
            var lente = this.add.circle(x0 + (cS + 0.5) * lado, y0 + filas * lado + 10, 10, 0x74c0fc).setStrokeStyle(3, 0xffffff);
            cont.add(lente);
            var espG = this.add.graphics();
            cont.add(espG);
            espejos.forEach(function (e) { e.giro = e.tipo === '/' ? -45 : 45; });
            var dibujarEspejos = function () {
                espG.clear();
                espejos.forEach(function (e) {
                    var cx = x0 + (e.c + 0.5) * lado;
                    var cy = y0 + (e.f + 0.5) * lado;
                    espG.fillStyle(0x495057, 1);
                    espG.fillCircle(cx, cy, lado * 0.16);
                    var a = Phaser.Math.DegToRad(e.giro) - Math.PI / 2;
                    var lx = Math.cos(a) * lado * 0.42;
                    var ly = Math.sin(a) * lado * 0.42;
                    espG.lineStyle(10, 0x868e96, 1);
                    espG.lineBetween(cx - lx, cy - ly, cx + lx, cy + ly);
                    espG.lineStyle(5, 0xe7f5ff, 1);
                    espG.lineBetween(cx - lx, cy - ly, cx + lx, cy + ly);
                });
            };
            var trazar = function () {
                var pts = [{ x: ventana.x + lado * 0.3, y: ventana.y }];
                var f = r0;
                var c = 0;
                var dir = 0;
                var pasos = 0;
                pts.push({ x: x0, y: y0 + (f + 0.5) * lado });
                while (pasos++ < 40) {
                    if (f < 0 || f >= filas || c < 0 || c >= cols) break;
                    var e = espejos.find(function (ee) { return ee.f === f && ee.c === c; });
                    var cx = x0 + (c + 0.5) * lado;
                    var cy = y0 + (f + 0.5) * lado;
                    if (e) {
                        pts.push({ x: cx, y: cy });
                        dir = reflejar(dir, e.tipo);
                    }
                    f += DY[dir];
                    c += DX[dir];
                }
                // Punto final: borde del tablero.
                var fx = x0 + (Phaser.Math.Clamp(c, -0.5, cols - 0.5) + 0.5) * lado;
                var fy = y0 + (Phaser.Math.Clamp(f, -0.5, filas - 0.5) + 0.5) * lado;
                if (dir === 0) fx = x0 + cols * lado;
                if (dir === 2) fx = x0;
                if (dir === 1) fy = y0 + filas * lado;
                if (dir === 3) fy = y0;
                pts.push({ x: fx, y: fy });
                var llega = dir === 1 && c === cS && f >= filas;
                if (llega) pts.push({ x: lente.x, y: ojoP.y - 6 });
                return { pts: pts, llega: llega };
            };
            this.dibujarRayo = function (time) {
                var tr = trazar();
                var g = scene.rayo;
                g.clear();
                var brillo = 0.75 + 0.25 * Math.sin(time / 120);
                g.lineStyle(22, 0xffd43b, 0.22 * brillo);
                g.strokePoints(tr.pts, false);
                g.lineStyle(10, 0xffe066, 0.55);
                g.strokePoints(tr.pts, false);
                g.lineStyle(4, 0xffffff, 0.95);
                g.strokePoints(tr.pts, false);
                return tr;
            };
            dibujarEspejos();
            cont.alpha = 0;
            await U.tween(this, { targets: cont, alpha: 1, duration: 400 });
            this.tablero = { espejos: espejos, x0: x0, y0: y0, lado: lado };
            await new Promise(function (resolver) {
                var pista = U.crearPista(scene, 9000, function (cancelado) {
                    var e = espejos.find(function (ee) { return ee.sol && ee.tipo !== ee.sol; });
                    if (!e) return Promise.resolve();
                    return scene.ctx.mano({ punto: { x: x0 + (e.c + 0.5) * lado, y: y0 + (e.f + 0.5) * lado }, holdMs: 400, cancelado: cancelado });
                });
                pista.reiniciar();
                var girando = false;
                var toque = function (p) {
                    if (girando) return;
                    var j = Math.floor((p.x - x0) / lado);
                    var i = Math.floor((p.y - y0) / lado);
                    var e = espejos.find(function (ee) { return ee.f === i && ee.c === j; });
                    if (!e) return;
                    pista.reiniciar();
                    scene.ctx.quitarMano();
                    girando = true;
                    e.tipo = e.tipo === '/' ? '\\' : '/';
                    U.sfx('pop');
                    var desde = e.giro;
                    var hasta = e.tipo === '/' ? -45 : 45;
                    if (hasta < desde) hasta += 180;
                    var k = { v: 0 };
                    scene.tweens.add({
                        targets: k, v: 1, duration: 220, ease: 'Back.easeOut',
                        onUpdate: function () { e.giro = desde + (hasta - desde) * k.v; dibujarEspejos(); },
                        onComplete: function () {
                            e.giro = hasta % 180;
                            dibujarEspejos();
                            girando = false;
                            if (trazar().llega) {
                                scene.input.off('pointerdown', toque);
                                pista.parar();
                                resolver();
                            }
                        }
                    });
                };
                scene.input.on('pointerdown', toque);
            });
            // ¡La luz llega al ojo!
            var ojo = this.organos.ojo;
            U.sfx('shineGlimmer');
            this.est.encender('ojo', true);
            ojo.gafas(true);
            ojo.mirar(lente.x, lente.y);
            U.estallido(this, lente.x, lente.y, { n: 16, dist: 100, colores: [0xffe066, 0xffffff] });
            await ojo.reaccion('acierto');
            await U.esperar(this, 900);
            ojo.gafas(false);
            this.dibujarRayo = null;
            this.rayo.clear();
            await U.tween(this, { targets: cont, alpha: 0, duration: 400 });
            cont.destroy();
            this.est.encender('ojo', false);
        },

        /** Para pruebas: espejos del camino que están mal girados. */
        espejosPendientes: function () {
            var t = this.tablero;
            if (!t) return [];
            return t.espejos.filter(function (e) { return e.sol && e.tipo !== e.sol; })
                .map(function (e) { return { x: t.x0 + (e.c + 0.5) * t.lado, y: t.y0 + (e.f + 0.5) * t.lado }; });
        },

        /* ── API ───────────────────────────────────────────────── */

        demo: async function () {
            await this.esperarArte();
            var e = this.m().esfera;
            this.modo = 'demo';
            await L().demoCable(this, this.est, e.x, e.y, Math.min(e.r * 1.4, this.m().obj), this.toma);
            this.modo = '';
        },

        jugar: async function () {
            await this.esperarArte();
            await this.rondaSol();
            if (!this.ctx.vivo()) return;
            if (this.ganarNivel) await this.ganarNivel(0);
            await this.rondaEspejos(1);
            if (!this.ctx.vivo()) return;
            if (this.ganarNivel) await this.ganarNivel(1);
            await this.rondaEspejos(2);
            if (!this.ctx.vivo()) return;
            if (this.ganarNivel) await this.ganarNivel(2);
            await this.rondaTelescopio();
            if (!this.ctx.vivo()) return;
            if (this.ganarNivel) await this.ganarNivel(3);
        },

        fiestaFinal: async function () {
            await L().tablero(this, [
                { id: 'campana', organo: 'oido' }, { id: 'flor', organo: 'nariz' },
                { id: 'helado', organo: 'lengua' }, { id: 'sol', organo: 'ojo' }
            ]);
        },

        update: function (time, delta) {
            var dt = Math.min(delta || 16, 50) / 1000;
            if (this.sol && !U.reducido()) {
                this.sol.rayos.rotation += dt * 0.3;
                this.sol.halo.alpha = 0.55 + 0.15 * Math.sin(time / 300);
            }
            this.animarFondo(time, U.reducido());
            if (this.dibujarRayo) this.dibujarRayo(time);
            if (this.modo === 'telescopio' && this.lente && this.lente.active) this.luzTelescopio(dt);
            L().dibujarCables(this, time);
            this.est.actualizar(time, this.sol && this.sol.alpha > 0.5 ? { x: this.sol.x, y: this.sol.y } : null);
        },

        estado: function () {
            var scene = this;
            return {
                modo: this.modo,
                toma: this.toma,
                estaciones: this.est.orden.reduce(function (acc, id) { acc[id] = scene.est.enchufe(id); return acc; }, {})
            };
        }
    };

    global.PedniaObservatorio = B.crearMotor({ id: 'observatorio', fondo: '#0b1533', extras: true, escena: escena });
})(typeof window !== 'undefined' ? window : this);
