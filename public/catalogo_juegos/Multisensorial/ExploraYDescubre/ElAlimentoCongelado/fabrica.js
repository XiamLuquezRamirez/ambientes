/**
 * PedniaFabrica — «La fábrica polar de helados» (El alimento congelado, 5-6 años).
 *
 * El niño prepara un helado y descubre que se hace con leche o frutas congeladas y se derrite con el calor:
 *   1 Mezcla     echa leche y dos frutas a la cuba (arrastrar | tocar | girar la mezcladora).
 *   2 Congelar   baja la temperatura de la cámara fría (botón | rueda | ventilador) y la mezcla se endurece.
 *   3 Calor      acerca el helado a la lámpara y se derrite (arrastrar | tocar la lámpara | girar el dial); luego vuelve el frío.
 *   4 Hipótesis  dos pistas y cinco tarjetas: escanea la que cumple ambas (arrastrar al escáner | tocar).
 * Arte del diseñador en img/diseno (fondo de cocina, tazón, leche, heladera, rueda, abanico, bombillo y termómetros).
 * Cada partida sortea color de la mezcla, lado de las herramientas, frutas, gesto de cada paso y orden de tarjetas.
 * Sin castigo: todo toque responde. Parámetros de prueba: ?pal=&lado=&v1=&v2=&v3=&v4=
 */
(function (global) {
    'use strict';

    var B = global.PedniaParejaBase;
    var U = B.util;
    var Arte = global.PedniaFabricaArte;
    var S = global.PedniaFabricaSonido;
    var L = function () { return global.PedniaLab; };
    var FW = 1280, FH = 720;

    function lim(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function azar(l) { return l[Math.floor(Math.random() * l.length)]; }
    function barajar(l) { return U.mezclar(l); }
    function dist(a, b) { return Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y)); }
    function opcion(v, lista) { return lista.indexOf(v) >= 0 ? v : azar(lista); }

    var FRASE_NO = {
        hielo: '¡El hielo es frío, pero el postre que buscamos es dulce y sabroso para comer en barquilla! ¡Inténtalo otra vez!',
        lija: '¡La lija es áspera y no se come! Revisa las pistas.',
        tambor: '¡El tambor suena, pero no se congela ni se saborea! Revisa las pistas.',
        libro: '¡El libro sirve para leer, no para saborearlo con la lengua! Revisa las pistas.'
    };

    var escena = {
        create: function () {
            var scene = this, Q = {};
            try { var qs = new URLSearchParams(global.location.search); ['pal', 'lado', 'v1', 'v2', 'v3', 'v4'].forEach(function (k) { if (qs.get(k) !== null) Q[k] = qs.get(k); }); } catch (e) { /* sin parámetros */ }
            this.Q = Q;
            this.v = {
                pal: Arte.PALETAS.filter(function (p) { return p.id === Q.pal; })[0] || azar(Arte.PALETAS),
                lado: Q.lado === 'der' || Q.lado === 'izq' ? Q.lado : azar(['izq', 'der']),
                v1: opcion(Q.v1, ['arrastrar', 'tocar', 'girar']),
                v2: opcion(Q.v2, ['boton', 'rueda', 'ventilador']),
                v3: opcion(Q.v3, ['arrastrar', 'tocar', 'girar']),
                v4: opcion(Q.v4, ['escaner', 'tocar']),
                ing: barajar(['leche'].concat(barajar(Arte.FRUTAS).slice(0, 2))),
                cartas: barajar(Arte.CARTAS)
            };
            this.E = { nivel: 0, k: 0, t: 1, d: 0, f: 0, giro: 0, color: 0xffffff };
            this.modo = ''; this.paso = ''; this.objetivoFn = null; this.slots = []; this.medallas = []; this.bailarines = []; this.aciertos = 0;
            this.deco = []; this.copos = [];
            this.cargarArte();
            this.flash = this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0xffffff, 0).setOrigin(0).setDepth(35);
            for (var q = 0; q < 4; q++) {
                var sl = this.add.container(0, 0).setDepth(34), sg = this.add.graphics();
                sg.fillStyle(0x2b4a73, 0.55); sg.fillCircle(0, 0, 28); sg.lineStyle(3, 0xffffff, 0.5); sg.strokeCircle(0, 0, 28);
                sl.add(sg); sl.lleno = false; this.slots.push(sl);
            }
            S.iniciar();
            this.crearEscenario();
            function ocultar() { scene.bailarines.forEach(function (b) { if (b.pj) b.pj.visible(false); }); }
            this.events.once('shutdown', function () { S.parar(); ocultar(); });
            this.events.once('destroy', function () { S.parar(); ocultar(); });
            var diag = this.diagEntrada = { down: 0, fuera: 0, up: 0, upFuera: 0, mov: 0 };
            this.input.on('pointerdown', function () { diag.down += 1; }); this.input.on('pointerdownoutside', function () { diag.fuera += 1; });
            this.input.on('pointerup', function () { diag.up += 1; }); this.input.on('pointerupoutside', function () { diag.upFuera += 1; });
            this.input.on('pointermove', function () { diag.mov += 1; });
            this.ubicar();
            this.scale.on('resize', function () { scene.ubicar(); });
        },

        m: function () {
            var w = this.scale.width, h = this.scale.height, G = Arte.geometria(w, h), u = G.u, izq = this.v.lado === 'izq', F = this.mapa();
            return {
                w: w, h: h, u: u, G: G, F: F, cs: u * 1.3, cx: w * 0.5, dir: izq ? 1 : -1,
                // la cuba y el helado se apoyan en la encimera del diseño (y ≈ 415 del fondo)
                st: { x: F.sx(640), y: F.sy(278) },
                fl: (izq ? [300, 385, 470] : [980, 895, 810]).map(F.sx), ty: h * 0.8, iy: F.sy(372),
                tx: F.sx(izq ? 135 : 1210), tyT: F.sy(300), ly: F.sy(48), lx: F.sx(izq ? 800 : 440)
            };
        },

        /** Fondo 1280×720 a pantalla completa (cover, centrado). */
        mapa: function () {
            var w = this.scale.width, h = this.scale.height;
            var k = Math.max(w / FW, h / FH), dw = FW * k, dh = FH * k, ox = (w - dw) / 2, oy = (h - dh) / 2;
            return { k: k, ox: ox, oy: oy, dw: dw, dh: dh, sx: function (x) { return ox + x * k; }, sy: function (y) { return oy + y * k; } };
        },

        cargarArte: function () {
            var scene = this;
            var pend = Arte.ARTE.filter(function (a) { return !scene.textures.exists(a[0]); });
            this.arteLista = new Promise(function (res) {
                if (!pend.length) { scene.aplicarArte(); res(); return; }
                pend.forEach(function (a) { scene.load.svg(a[0], Arte.DIR + a[1] + Arte.VER, { width: a[2], height: a[3] }); });
                scene.load.once('complete', function () { scene.aplicarArte(); res(); });
                scene.load.start();
            });
        },

        esperarArte: function () { return Promise.race([this.arteLista, U.esperar(this, 6000)]); },

        aplicarArte: function () {
            if (this.fondo || !this.textures.exists('df:fondo')) return;
            this.fondo = this.add.image(0, 0, 'df:fondo').setOrigin(0).setDepth(0);
            this.crearVidaFondo();
            this.ubicar();
            ['cubaC', 'camC', 'termC', 'helC'].forEach(function (k) { /* piezas creadas antes de cargar: se redibujan */ });
        },

        /** Vida del fondo: sol de la ventana y destellos sobre la encimera. */
        crearVidaFondo: function () {
            var scene = this, chispa = global.PedniaArte ? global.PedniaArte.textura(this, 'chispa', 64) : null;
            this.solLuz = this.add.image(0, 0, Arte.glow(this, 'pn_glow_sol', 'rgba(255,240,150,A)')).setBlendMode(Phaser.BlendModes.ADD).setDepth(1).setAlpha(0);
            if (!chispa) return;
            this.destellos = this.time.addEvent({
                delay: 1500, loop: true, callback: function () {
                    if (U.reducido() || !scene.fondo) return;
                    var F = scene.mapa(), x = F.sx(290 + Math.random() * 700), y = F.sy(392 + Math.random() * 30);
                    var c = scene.add.image(x, y, chispa).setBlendMode(Phaser.BlendModes.ADD).setDepth(3).setDisplaySize(4, 4);
                    scene.tweens.add({ targets: c, displayWidth: 24 * F.k, displayHeight: 24 * F.k, alpha: { from: 1, to: 0 }, angle: 90, duration: 800, onComplete: function () { c.destroy(); } });
                }
            });
        },

        vidaFondo: function (time) {
            if (!this.fondo || !this.solLuz) return;
            var F = this.mapa(), p = U.reducido() ? 0.5 : 0.5 + 0.5 * Math.sin(time / 900), d = 120 * F.k * (1 + 0.15 * p);
            this.solLuz.setPosition(F.sx(1075), F.sy(105)).setDisplaySize(d, d).setAlpha(0.3 + 0.25 * p);
        },

        /* ── Escenario ────────────────────────────────────────────── */

        crearEscenario: function () {
            var m = this.m(), E = this.E;
            this.cubaC = Arte.pieza(this, function (g) { Arte.cuba(g, E); }, 10);
            for (var i = 0; i < 10; i++) {
                var d = this.add.circle(Math.random() * m.w, Math.random() * m.h * 0.7, 3 + Math.random() * 3, 0xffffff, 0.7).setDepth(4);
                d.fx = Math.random() * 6; d.vy = 10 + Math.random() * 12; this.copos.push(d);
            }
        },

        ubicar: function () {
            var m = this.m(), w = m.w, h = m.h, scene = this;
            if (this.fondo) this.fondo.setPosition(m.F.ox, m.F.oy).setDisplaySize(m.F.dw, m.F.dh);
            this.flash.setSize(w, h);
            var tEst = Math.max(28, Math.min(38, Math.round(h * 0.05))), gap = Math.max(62, 66 * m.u), sy = 23 + tEst + 12 + 30;
            this.slots.forEach(function (sl, i) { sl.setPosition(w / 2 + (i - 1.5) * gap, sy); });
            this.medallas.forEach(function (md, i) { if (md && scene.slots[i].lleno) md.setPosition(scene.slots[i].x, scene.slots[i].y); });
            if (this.cubaC && this.cubaC.active) { this.cubaC.setPosition(m.st.x, m.st.y); this.cubaC.setScale(m.cs); }
            if (this.camC && this.camC.active) { this.camC.setPosition(m.st.x, m.st.y); this.camC.setScale(m.cs); }
            if (this.termC && this.termC.active) { this.termC.setPosition(m.tx, m.tyT); this.termC.setScale(m.u * 1.1); }
        },

        update: function (time, delta) {
            var dt = Math.min(delta || 16, 50) / 1000, s = time / 1000, m = this.m();
            var frioK = this.E ? this.E.k : 0;
            this.vidaFondo(time);
            this.copos.forEach(function (d) {
                d.setAlpha(0.7 * frioK);
                d.y += d.vy * dt; d.x += Math.sin(s * 0.8 + d.fx) * 14 * dt;
                if (d.y > m.h * 0.55) { d.y = -10; d.x = Math.random() * m.w; }
            });
            this.bailarines.forEach(function (b) { if (b.pj) b.pj.ubicar(b.x * m.w, b.y * m.h - b.alto / 2); });
        },

        dibujarCuba: function () { if (this.cubaC && this.cubaC.active) { this.cubaC.g.clear(); Arte.cuba(this.cubaC.g, this.E); } },
        dibujarCam: function () { if (this.camC && this.camC.active) { this.camC.g.clear(); Arte.camara(this.camC.g, this.E.k); } },
        dibujarTerm: function () { if (this.termC && this.termC.active) { this.termC.g.clear(); Arte.termometro(this.termC.g, this.E.t); } },
        dibujarHel: function () { if (this.helC && this.helC.active) { var E = this.E; this.helC.g.clear(); Arte.helado(this.helC.g, { d: E.d, color: this.v.pal.mezcla, f: E.f }); } },

        /** Funde y destruye lo que quedó de un paso. */
        despejar: function () {
            var scene = this;
            var lista = this.deco.slice(); this.deco.length = 0;
            lista.forEach(function (o) { if (o && o.active) scene.tweens.add({ targets: o, alpha: 0, duration: 450, onComplete: function () { scene.tweens.killTweensOf(o); o.destroy(); } }); });
        },

        /* ── Piezas básicas ──────────────────────────────────────── */

        pista: function (ms, fn) { return U.crearPista(this, ms, fn); },
        fijarPaso: function (nombre, objetivo) { this.paso = nombre || ''; this.objetivoFn = objetivo || null; },
        decirSuelto: function (linea) { var p = this.ctx.decir(linea, { minMs: 300 }); if (p && p.catch) p.catch(function () {}); },
        presentador: function (clip, ms) { var ex = this.extras; if (ex && ex.reaccion) ex.reaccion(clip, ms || 1600); },
        brillo: function (x, y, r) {
            var g = this.add.image(x, y, Arte.glow(this, 'pn_glow_fabrica', 'rgba(255,200,60,A)')).setDisplaySize(r * 2, r * 2).setDepth(39).setAlpha(0);
            this.tweens.add({ targets: g, alpha: { from: 0.9, to: 0 }, scale: g.scale * 1.5, duration: 450, onComplete: function () { g.destroy(); } });
        },
        toqueLibre: function (p) { this.brillo(p.x, p.y, 34 * this.m().u); U.sfx('toc'); },
        pieza: function (fn, x, y, esc, prof) { var c = Arte.pieza(this, fn, prof || 12); c.setPosition(x, y).setScale(esc); return c; },
        aparecer: function (o, esc, delay) { this.tweens.add({ targets: o, scale: esc, duration: 450, delay: delay || 0, ease: 'Back.easeOut' }); },
        quitar: function (o) { var scene = this; if (!o || !o.active) return; this.tweens.killTweensOf(o); this.tweens.add({ targets: o, alpha: 0, duration: 300, onComplete: function () { scene.tweens.killTweensOf(o); o.destroy(); } }); },
        negar: function (o, frase) {
            var scene = this;
            S.neutro(); this.tweens.add({ targets: o, angle: { from: -9, to: 9 }, duration: 90, yoyo: true, repeat: 2, onComplete: function () { o.setAngle(0); } });
            if (frase) scene.decirSuelto({ voz: 'zeus', texto: frase });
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
                var activo = null, dx = 0, dy = 0, hechos = 0, terminado = false, procesando = false;
                var pista = scene.pista(6500, function (cancelado) {
                    var o = piezas.filter(function (q) { return !q.hecho; })[0], d = (o && destinos.filter(function (q) { return !q.lleno && (!q.tipo || q.tipo === o.tipo); })[0]) || destinos[0];
                    if (!o || !d) return Promise.resolve();
                    return scene.ctx.mano({ punto: { x: o.x, y: o.y }, holdMs: 300, cancelado: cancelado, arrastre: { dx: d.x - o.x, dy: d.y - o.y, durMs: 1300 } });
                });
                pista.reiniciar(2500);
                function abajo(p) {
                    if (procesando) return;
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
                    o.ocupado = true; procesando = true;
                    Promise.resolve(alSoltar(o, d)).then(function (ok) {
                        procesando = false;
                        if (!ok) { volver(o); return; }
                        o.hecho = true; if (d.unico) d.lleno = true; hechos += 1;
                        if (typeof n === 'function' ? n() : hechos >= n) fin();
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

        /* ── 1 · MEZCLA: leche y frutas a la cuba ─────────────────── */

        mezcla: async function () {
            var scene = this, m = this.m(), u = m.u, cs = m.cs, E = this.E, pal = this.v.pal, modo = this.v.v1, ing = this.v.ing, dest = { x: m.st.x, y: m.st.y };
            this.modo = 'mezcla';
            E.nivel = 0; E.k = 0; E.t = 1; E.d = 0; E.f = 0; E.giro = 0; E.color = 0xffffff; this.dibujarCuba();
            function sube(n, tot) { E.nivel = 0.15 + 0.85 * n / tot; E.color = Arte.lerp(0xffffff, pal.mezcla, n / tot); scene.dibujarCuba(); scene.brillo(dest.x, dest.y, 60 * u); }
            this.decirSuelto({ voz: 'zoe', texto: '¡Vamos a hacer helado! Primero hay que mezclar leche y frutas en la cuba.' });
            await U.esperar(this, 1900);
            if (!this.ctx.vivo()) return;
            var items = ing.map(function (id, i) {
                var c = scene.pieza(function (g) { Arte.ingrediente(g, id); }, m.fl[i], m.iy, 0.01, 12); c.id = id; scene.aparecer(c, u * 1.3, 100 * i); return c;
            });
            function entrar(o, ms) {
                S.chap();
                return U.tween(scene, { targets: o, x: dest.x, y: dest.y, scale: u * 0.5, alpha: 0.3, duration: ms || 350 });
            }
            if (modo === 'arrastrar') {
                this.decirSuelto({ voz: 'zeus', texto: '¡Arrastra la leche y las frutas a la cuba!' });
                items.forEach(function (c) { c.rad = 64 * u; c.prof = 12; c.casa = { x: c.x, y: c.y }; });
                this.fijarPaso('mezcla', function () { var o = items.filter(function (q) { return !q.hecho; })[0]; return o ? { desde: { x: o.x, y: o.y }, hasta: dest } : null; });
                await U.esperar(this, 500);
                await this.soltarEn(items, dest, 150 * u, function (o, n) { return entrar(o).then(function () { o.destroy(); sube(n, 3); }); });
            } else if (modo === 'tocar') {
                this.decirSuelto({ voz: 'zeus', texto: '¡Toca la leche y las frutas para echarlas a la cuba!' });
                var obj = items.map(function (c) { return { x: c.x, y: c.y - 10 * u, r: 64 * u, c: c }; }), n = 0;
                this.fijarPaso('ingredientes', function () { var o = obj[n % 3]; return { desde: { x: o.x, y: o.y }, hasta: { x: o.x, y: o.y } }; });
                await U.esperar(this, 500);
                await this.tocar(obj, 6, function (o) {
                    n += 1;
                    var cp = scene.pieza(function (g) { Arte.ingrediente(g, o.c.id); }, o.c.x, o.c.y, u * 0.9, 20);
                    entrar(cp, 400).then(function () { cp.destroy(); });
                    scene.tweens.add({ targets: o.c, angle: { from: -8, to: 8 }, duration: 80, yoyo: true, repeat: 1, onComplete: function () { o.c.setAngle(0); } });
                    scene.time.delayedCall(380, function () { sube(n, 6); });
                }, 900);
            } else {
                for (var i = 0; i < items.length; i++) { await entrar(items[i], 450); items[i].destroy(); sube(i + 1, 3); await U.esperar(this, 150); if (!this.ctx.vivo()) return; }
                this.decirSuelto({ voz: 'zeus', texto: '¡Gira la manivela para mezclar!' });
                var lx = m.fl[1], ly = m.iy - 10 * u, ll = this.pieza(function (g) { Arte.manivela(g); }, lx, ly, 0.01, 12), ult = 0;
                this.aparecer(ll, u * 1.2, 100);
                this.fijarPaso('mezcladora', function () { return { desde: { x: lx - 56 * u, y: ly }, hasta: { x: lx + 56 * u, y: ly } }; });
                await U.esperar(this, 500);
                await this.girar({ x: lx, y: ly }, 56 * u, Math.PI * 2 * 1.3, function (k, p, tramo) {
                    ll.setAngle(Math.atan2(p.y - ly, p.x - lx) * 180 / Math.PI + 90);
                    E.giro = k * 14; if (k - ult > 0.03 || k >= 1) { ult = k; scene.dibujarCuba(); }
                    if (tramo) S.bate(k);
                });
                this.quitar(ll);
            }
            if (!this.ctx.vivo()) return;
            items.forEach(function (o) { scene.quitar(o); });
            E.nivel = 1; E.color = pal.mezcla;
            if (modo !== 'girar') {
                S.bate(1);
                await U.tween(this, { targets: E, giro: 10, duration: 800, ease: 'Linear', onUpdate: function () { scene.dibujarCuba(); } });
            }
            this.dibujarCuba(); S.fiu(); this.brillo(dest.x, dest.y, 100 * u);
            await U.esperar(this, 900);
        },

        /* ── 2 · CONGELAR: la cámara bajo cero ────────────────────── */

        congelar: async function () {
            var scene = this, m = this.m(), u = m.u, cs = m.cs, E = this.E, pal = this.v.pal, modo = this.v.v2;
            this.modo = 'congelar';
            this.camC = Arte.pieza(this, function (g) { Arte.camara(g, 0); }, 9); this.camC.setPosition(m.st.x, m.st.y).setScale(0.01);
            this.termC = Arte.pieza(this, function (g) { Arte.termometro(g, 1); }, 12); this.termC.setPosition(m.tx, m.tyT).setScale(0.01);
            this.aparecer(this.camC, cs, 0); this.aparecer(this.termC, u * 1.1, 150);
            S.pop();
            this.decirSuelto({ voz: 'zoe', texto: '¡Ahora a la cámara fría! Mira el termómetro: tiene que bajar mucho para congelar la mezcla.' });
            await U.esperar(this, 2600);
            if (!this.ctx.vivo()) return;
            function frio(k) { E.k = k; E.t = 1 - k; scene.dibujarCuba(); scene.dibujarCam(); scene.dibujarTerm(); }
            var hx = m.fl[1], hy = m.iy - 6 * u, her;
            if (modo === 'boton') {
                this.decirSuelto({ voz: 'zeus', texto: '¡Toca el botón para enfriar!' });
                her = this.pieza(function (g) { Arte.boton(g, false); }, hx, hy, 0.01, 12); this.aparecer(her, u * 1.3, 100);
                var obj = [{ x: hx, y: hy, r: 80 * u }];
                this.fijarPaso('boton', function () { return { desde: obj[0], hasta: obj[0] }; });
                await U.esperar(this, 500);
                await this.tocar(obj, 6, function (o, n) {
                    her.g.clear(); Arte.boton(her.g, true); scene.time.delayedCall(140, function () { if (her.active) { her.g.clear(); Arte.boton(her.g, false); } });
                    S.clic(); S.frio(n / 6); frio(n / 6);
                }, 900);
            } else if (modo === 'rueda') {
                this.decirSuelto({ voz: 'zeus', texto: '¡Gira la rueda para bajar la temperatura!' });
                her = this.pieza(function (g) { Arte.rueda(g); }, hx, hy, 0.01, 12); this.aparecer(her, u * 1.3, 100);
                var ult = 0;
                this.fijarPaso('rueda', function () { return { desde: { x: hx - 56 * u, y: hy }, hasta: { x: hx + 56 * u, y: hy } }; });
                await U.esperar(this, 500);
                await this.girar({ x: hx, y: hy }, 56 * u, Math.PI * 2 * 1.4, function (k, p, tramo) {
                    her.setAngle(Math.atan2(p.y - hy, p.x - hx) * 180 / Math.PI + 90);
                    if (k - ult > 0.04 || k >= 1) { ult = k; frio(k); }
                    if (tramo) S.frio(k);
                });
            } else {
                this.decirSuelto({ voz: 'zeus', texto: '¡Frota rápido sobre el ventilador para enviar aire frío!' });
                her = this.pieza(function (g) { Arte.ventilador(g); }, hx, hy, 0.01, 12); this.aparecer(her, u * 1.3, 100);
                var zona = { x: hx - 70 * u, y: hy - 30 * u, w: 140 * u, h: 60 * u };
                this.fijarPaso('ventilador', function () { return { desde: { x: zona.x + zona.w * 0.25, y: zona.y + zona.h / 2 }, hasta: { x: zona.x + zona.w * 0.75, y: zona.y + zona.h / 2 } }; });
                await U.esperar(this, 500);
                await this.frotar(zona, 560 * u, function (k, p, tramo) {
                    if (her.aspas) her.aspas.angle += 24; else her.angle += 24;
                    if (tramo) { S.ventila(); S.frio(k); frio(k); }
                });
            }
            if (!this.ctx.vivo()) return;
            this.quitar(her);
            frio(1); S.cristal(); this.brillo(m.st.x, m.st.y, 130 * u);
            await U.esperar(this, 900);
            // La mezcla endurecida sale convertida en helado.
            this.quitar(this.camC); this.quitar(this.cubaC);
            this.helC = Arte.pieza(this, function (g) { Arte.helado(g, { d: 0, color: pal.mezcla, f: 1 }); }, 12);
            this.helC.setPosition(m.st.x, m.st.y).setScale(0.01); E.d = 0; E.f = 1;
            await U.tween(this, { targets: this.helC, scale: u * 1.5, duration: 700, ease: 'Back.easeOut' });
            S.tada(); U.estallido(this, m.st.x, m.st.y - 60 * u, { n: 12, dist: 120 * u, tex: 'estrella', depth: 45, sinTinte: true, ms: 900, tam: 26 });
            await U.esperar(this, 900);
        },

        /* ── 3 · CALOR: el helado se derrite ──────────────────────── */

        calor: async function () {
            var scene = this, m = this.m(), u = m.u, E = this.E, modo = this.v.v3, hel = this.helC, deco = this.deco;
            this.modo = 'calor';
            var bajo = { x: m.lx, y: m.st.y + 22 * u };
            var lam = Arte.pieza(this, function (g) { Arte.lampara(g, false); }, 11); lam.setPosition(m.lx, -300).setScale(u * 1.3);
            var glo = this.add.image(m.lx, m.st.y, Arte.glow(this, 'pn_glow_calor', 'rgba(255,170,40,A)')).setDisplaySize(380 * u, 380 * u).setDepth(9).setAlpha(0);
            deco.push(lam, glo, this.termC, hel);
            await U.tween(this, { targets: lam, y: m.ly, duration: 700, ease: 'Bounce.easeOut' });
            this.decirSuelto({ voz: 'zoe', texto: '¿Qué pasa con el helado si le da el calor? ¡Vamos a ver!' });
            await U.esperar(this, 2300);
            if (!this.ctx.vivo()) return;
            function encender(si) { lam.g.clear(); Arte.lampara(lam.g, si); scene.tweens.add({ targets: glo, alpha: si ? 0.7 : 0, duration: 400 }); }
            function derretir(k) { E.d = 0.85 * k; E.t = 0.9 * k; scene.dibujarHel(); scene.dibujarTerm(); }
            async function enfriar() {
                encender(false); await U.esperar(scene, 600);
                var Lq = { v: 1 };
                S.frio(0.6);
                await U.tween(scene, { targets: Lq, v: 0, duration: 1400, ease: 'Sine.easeInOut', onUpdate: function () { derretir(Lq.v); E.f = 1 - Lq.v; scene.dibujarHel(); } });
                E.f = 1; scene.dibujarHel(); S.cristal(); U.estallido(scene, hel.x, hel.y - 40 * u, { n: 10, dist: 100 * u, tex: 'estrella', depth: 45, sinTinte: true, ms: 800, tam: 24 });
            }
            if (modo === 'arrastrar') {
                this.decirSuelto({ voz: 'zeus', texto: '¡Lleva el helado debajo de la lámpara de calor!' });
                hel.rad = 100 * u; hel.prof = 12; hel.casa = { x: hel.x, y: hel.y };
                this.fijarPaso('calor', function () { return hel.hecho ? null : { desde: { x: hel.x, y: hel.y }, hasta: bajo }; });
                await U.esperar(this, 500);
                await this.arrastrarA([hel], [{ x: bajo.x, y: bajo.y, r: 150 * u }], async function (o) {
                    scene.ctx.quitarMano();
                    await U.tween(scene, { targets: o, x: bajo.x, y: bajo.y, duration: 400, ease: 'Sine.easeOut' });
                    encender(true); var Lq = { v: 0 }; S.calor(1);
                    await U.tween(scene, { targets: Lq, v: 1, duration: 2200, ease: 'Linear', onUpdate: function () { derretir(Lq.v); } });
                    return true;
                }, 1);
            } else {
                await U.tween(this, { targets: hel, x: bajo.x, y: bajo.y, duration: 700, ease: 'Sine.easeInOut' });
                if (!this.ctx.vivo()) return;
                if (modo === 'tocar') {
                    this.decirSuelto({ voz: 'zeus', texto: '¡Toca la lámpara para darle calor al helado!' });
                    var obj = [{ x: m.lx, y: m.ly + 60 * u, r: 100 * u }];
                    this.fijarPaso('lampara', function () { return { desde: obj[0], hasta: obj[0] }; });
                    await U.esperar(this, 500);
                    await this.tocar(obj, 4, function (o, n) { encender(true); S.calor(n / 4); derretir(n / 4); scene.tweens.add({ targets: lam, angle: { from: -4, to: 4 }, duration: 90, yoyo: true, repeat: 1, onComplete: function () { lam.setAngle(0); } }); }, 900);
                } else {
                    this.decirSuelto({ voz: 'zeus', texto: '¡Gira el dial para subir el calor!' });
                    var dx = m.fl[1], dy = m.iy - 6 * u, dial = this.pieza(function (g) { Arte.rueda(g); }, dx, dy, 0.01, 12), ult = 0;
                    this.aparecer(dial, u * 1.3, 100); deco.push(dial); encender(true);
                    this.fijarPaso('dial', function () { return { desde: { x: dx - 56 * u, y: dy }, hasta: { x: dx + 56 * u, y: dy } }; });
                    await U.esperar(this, 500);
                    await this.girar({ x: dx, y: dy }, 56 * u, Math.PI * 2 * 1.2, function (k, p, tramo) {
                        dial.setAngle(Math.atan2(p.y - dy, p.x - dx) * 180 / Math.PI + 90);
                        if (k - ult > 0.04 || k >= 1) { ult = k; derretir(k); }
                        if (tramo) S.calor(k);
                    });
                }
            }
            if (!this.ctx.vivo()) return;
            derretir(1); await U.esperar(this, 1000);
            if (!this.ctx.vivo()) return;
            await enfriar();
            await U.esperar(this, 700);
        },

        /* ── 4 · HIPÓTESIS: dos pistas, cinco tarjetas, escáner ────── */

        hipotesis: async function () {
            var scene = this, m = this.m(), u = m.u, v = this.v, pal = v.pal, E = this.E, modo = v.v4, deco = this.deco;
            this.modo = 'hipotesis';
            this.despejar();
            this.paso = '';
            await U.esperar(this, 700);
            var bw = Math.min(m.w * 0.62, 640 * u + 160), bh = m.h * 0.27, by = m.h * 0.37;
            var pizarra = this.pieza(function (g) {
                g.fillStyle(0x000000, 0.2); g.fillRoundedRect(-bw / 2 + 4, -bh / 2 + 6, bw, bh, 20);
                g.fillStyle(0x4a6f8f, 1); g.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 20);
                g.fillStyle(0xf3fbff, 1); g.fillRoundedRect(-bw / 2 + 10, -bh / 2 + 10, bw - 20, bh - 20, 14);
                g.lineStyle(3, 0x91c9fb, 0.7); g.strokeRoundedRect(-bw / 2 + 16, -bh / 2 + 16, bw - 32, bh - 32, 10);
            }, m.w / 2, by, 1, 13);
            pizarra.setAlpha(0); this.tweens.add({ targets: pizarra, alpha: 1, duration: 400 }); deco.push(pizarra);
            var estilo = { fontFamily: 'Fredoka, Arial, sans-serif', fontSize: Math.round(Math.max(14, m.h * 0.026)) + 'px', color: '#27476b', fontStyle: 'bold', stroke: '#ffffff', strokeThickness: 4 };
            var esc = Math.min(1.3, (bh * 0.58) / 90), px = [m.w / 2 - bw * 0.23, m.w / 2 + bw * 0.23], py = by - bh * 0.08;
            var c1 = this.pieza(function (g) { Arte.pistaFrio(g); }, px[0], py, 0.01, 14), c2 = this.pieza(function (g) { Arte.pistaGusto(g); }, px[1], py, 0.01, 14);
            var ty2 = py + 45 * esc + 18 * u;
            var t1 = this.add.text(px[0], ty2, 'Pista 1', estilo).setOrigin(0.5).setDepth(15).setAlpha(0), t2 = this.add.text(px[1], ty2, 'Pista 2', estilo).setOrigin(0.5).setDepth(15).setAlpha(0);
            this.aparecer(c1, esc, 0); this.aparecer(c2, esc, 200); this.tweens.add({ targets: [t1, t2], alpha: 1, duration: 400, delay: 300 });
            deco.push(c1, c2, t1, t2);
            S.clic();
            await this.ctx.decir({ voz: 'zoe', texto: 'Pista 1: Se elabora con leche o frutas congeladas y se mantiene a muy baja temperatura. Pista 2: Lo saboreamos con la lengua y se derrite si le da el calor. ¿Qué elemento es?' }, { minMs: 600 });
            if (!this.ctx.vivo()) return;
            var scanY = m.h * 0.58, es = this.pieza(function (g) { Arte.escaner(g); }, m.cx, scanY + 4 * u, 0.01, 11); this.aparecer(es, u * 1.1, 0); deco.push(es);
            var ty = m.ty, xs = [0.18, 0.34, 0.5, 0.66, 0.82];
            var cartas = v.cartas.map(function (id, i) {
                var c = scene.pieza(function (g) { Arte.tarjeta(g, id); }, xs[i] * m.w, -80, u * 1.05, 12);
                c.id = id; c.rad = 70 * u; c.prof = 12; c.casa = { x: xs[i] * m.w, y: ty };
                scene.tweens.add({ targets: c, y: ty, duration: 600, delay: 150 * i, ease: 'Bounce.easeOut' });
                deco.push(c); return c;
            });
            await U.esperar(this, 1100);
            var bueno = cartas.filter(function (c) { return c.id === 'helado'; })[0];
            this.decirSuelto({ voz: 'zeus', texto: modo === 'escaner' ? '¡Lleva al escáner la tarjeta que cumple las dos pistas!' : '¡Toca la tarjeta que cumple las dos pistas!' });
            var centro = { x: m.cx, y: scanY + 30 * u };
            function no(o) { scene.negar(o, FRASE_NO[o.id] || '¿Cuál se hace con leche congelada y se derrite? Revisa las pistas.'); return false; }
            async function exito(o) {
                o.setDepth(41); scene.ctx.quitarMano();
                await U.volarA(scene, o, centro.x, centro.y - 30 * u, 480, u * 1.0, null, 60);
                S.escaner();
                var barra = scene.add.rectangle(centro.x, centro.y - 30 * u, 150 * u, 5 * u, 0x74e0ff, 0.95).setDepth(44);
                scene.tweens.add({ targets: barra, y: centro.y - 90 * u, duration: 500, yoyo: true, repeat: 1, onComplete: function () { barra.destroy(); } });
                await U.esperar(scene, 1700);
                scene.despejar();
                await U.esperar(scene, 500);
                E.d = 0; E.f = 1;
                var fr = scene.pieza(function (g) { Arte.helado(g, { d: 0, color: pal.mezcla, f: 1 }); }, m.cx, m.h * 0.62, 0.01, 12);
                S.tada(); scene.presentador('Celebrar', 2000);
                await U.tween(scene, { targets: fr, scale: u * 2.0, duration: 600, ease: 'Back.easeOut' });
                for (var i = 0; i < 3; i++) {
                    S.cristal();
                    U.estallido(scene, fr.x, fr.y - 60 * u, { n: 12, dist: 150 * u, tex: 'estrella', depth: 45, sinTinte: true, ms: 1100, tam: 26 });
                    scene.tweens.add({ targets: fr, angle: { from: -4, to: 4 }, duration: 90, yoyo: true, repeat: 2, onComplete: function () { fr.setAngle(0); } });
                    await U.esperar(scene, 520);
                }
                U.confeti(scene, 60);
                await U.esperar(scene, 1200);
                deco.push(fr);
                return true;
            }
            if (modo === 'escaner') {
                this.fijarPaso('escaner', function () { return bueno.hecho ? null : { desde: { x: bueno.x, y: bueno.y }, hasta: centro }; });
                await this.arrastrarA(cartas, [{ x: centro.x, y: centro.y - 20 * u, r: 150 * u }], function (o) { return o.id === 'helado' ? exito(o) : no(o); }, 1);
            } else {
                var obj = cartas.map(function (o) { return { x: o.x, y: o.y, r: 80 * u, o: o, bueno: o.id === 'helado' }; });
                this.fijarPaso('tocar', function () { return { desde: { x: bueno.x, y: bueno.y }, hasta: { x: bueno.x, y: bueno.y } }; });
                await this.elegir(obj, function (d) { return d.bueno ? exito(d.o) : no(d.o); });
            }
        },

        /* ── Álbum de descubrimientos ─────────────────────────────── */

        medalla: function (clave) {
            var c = this.add.container(0, 0).setDepth(50), g = this.add.graphics();
            g.fillStyle(0x000000, 0.28); g.fillCircle(2, 4, 28); g.fillStyle(0xffd43b, 1); g.fillCircle(0, 0, 28); g.fillStyle(0xfff3f6, 1); g.fillCircle(0, 0, 23);
            g.lineStyle(3, 0xf08c00, 1); g.strokeCircle(0, 0, 28);
            c.add(g);
            var ic = Arte.pieza(this, function (gg) { Arte.medalla(gg, clave); }, 1);
            ic.setScale(clave === 'helado' ? 0.3 : 0.34).setPosition(0, clave === 'helado' ? 2 : 0); c.add(ic);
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
            var nombres = ['La mezcla', 'El frío', 'El calor', 'El helado'];
            var tEst = Math.max(28, Math.min(38, Math.round(m.h * 0.05))), y0 = 23 + tEst + 10;
            var ph = Math.min(280, Math.max(160, m.h * 0.34)), pw = Math.min(m.w * 0.64, 780), cx = m.w * 0.5, cy = y0 + ph / 2;
            var escMed = Math.min(2.3, ph * 0.2 / 28);
            var panel = this.add.graphics().setDepth(45).setAlpha(0);
            panel.fillStyle(0x27476b, 0.88); panel.fillRoundedRect(cx - pw / 2, cy - ph / 2, pw, ph, 26); panel.lineStyle(5, 0xffd43b, 1); panel.strokeRoundedRect(cx - pw / 2, cy - ph / 2, pw, ph, 26);
            var estilo = { fontFamily: 'Fredoka, Arial, sans-serif', fontSize: Math.round(Math.max(16, m.h * 0.028)) + 'px', color: '#ffffff', fontStyle: 'bold', stroke: '#14304d', strokeThickness: 5 };
            var titulo = this.add.text(cx, y0 + ph * 0.14, '¡Mi fábrica de helados!', Object.assign({}, estilo, { fontSize: Math.round(Math.max(22, m.h * 0.045)) + 'px', color: '#ffe066' })).setOrigin(0.5).setDepth(51).setAlpha(0);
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
            await this.ctx.decir({ voz: 'zoe', texto: '¡Mira tu álbum! Mezclaste, congelaste, probaste el calor y descubriste el helado.' });
            await U.esperar(this, 600);
        },

        crearBailarines: function () {
            var scene = this, m = this.m();
            if (this.bailarines.length || !global.AsociaPj3D || m.w < 900) return;
            var alto = Math.min(m.h * 0.3, 220);
            [['nina', 0.1]].forEach(function (q, i) {
                var pj = global.AsociaPj3D.crear(q[0], { alto: alto, clip: 'Bailar', giro: i ? -0.3 : 0.3 });
                pj.visible(true); scene.bailarines.push({ pj: pj, x: q[1], y: 0.88, alto: alto });
            });
        },


        /* ── API ───────────────────────────────────────────────── */

        demo: async function () {
            var scene = this, m = this.m(), ctx = this.ctx, t = ctx.textos || {}, u = m.u, E = this.E;
            this.modo = 'demo';
            await this.esperarArte();
            E.nivel = 0; E.k = 0; E.t = 1; E.d = 0; E.f = 0; E.giro = 0; E.color = 0xffffff; this.dibujarCuba();
            var leche = this.pieza(function (g) { Arte.ingrediente(g, 'leche'); }, m.fl[1], m.iy, u * 1.3, 12);
            var limpiar = function () { ctx.quitarMano(); scene.quitar(leche); E.nivel = 0; scene.dibujarCuba(); scene.modo = ''; };
            this.decirSuelto({ voz: 'zoe', texto: t.demostracion || '¡Mira! Echo la leche en la cuba.' });
            await U.esperar(this, 500);
            if (!ctx.vivo() || !ctx.enDemo()) return limpiar();
            var dest = { x: m.st.x, y: m.st.y };
            await ctx.mano({ punto: { x: leche.x, y: leche.y }, holdMs: 300, arrastre: { dx: dest.x - leche.x, dy: dest.y - leche.y, durMs: 1100, soltarEnDestino: true }, onDuranteArrastre: function () { scene.tweens.add({ targets: leche, x: dest.x, y: dest.y, scale: u * 0.5, duration: 1100, ease: 'Sine.easeInOut' }); } });
            if (ctx.vivo() && ctx.enDemo()) {
                S.chap(); E.nivel = 0.4; scene.dibujarCuba(); scene.brillo(dest.x, dest.y, 70 * u);
                await ctx.decir({ voz: 'zoe', texto: t.demostracionAcierto || '¡Así empieza el helado!' }, { minMs: 700 });
            }
            if (ctx.vivo() && ctx.enDemo()) await ctx.decir({ voz: 'zoe', texto: t.demostracionFin || '¡Ahora te toca a ti!' }, { minMs: 900 });
            limpiar();
            await U.esperar(this, 400);
        },

        jugar: async function () {
            await this.esperarArte();
            var pasos = [
                { f: 'mezcla', icono: 'mezcla', frase: { voz: 'zeus', texto: '¡Qué mezcla tan cremosa! Leche y frutas juntas.' } },
                { f: 'congelar', icono: 'frio', frase: { voz: 'zoe', texto: '¡Con mucho frío la mezcla se congeló! Así se hace el helado.' } },
                { f: 'calor', icono: 'calor', frase: { voz: 'zeus', texto: '¡Con el calor el helado se derrite! Por eso hay que mantenerlo muy frío.' } },
                { f: 'hipotesis', icono: 'helado', frase: { voz: 'zoe', texto: '¡Excelente! Descubriste el helado.' } }
            ];
            this.decirSuelto((this.reto && this.reto.presentacion) || { voz: 'zoe', texto: '¡La fábrica necesita un helado! Vamos a prepararlo.' });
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
            var scene = this, m = this.m(), pal = this.v.pal;
            this.modo = 'final'; this.paso = '';
            if (this.extras) this.extras.fin = true;
            this.crearBailarines(); this.presentador('Bailar', 60000);
            S.fiesta(); global.setTimeout(function () { S.musica(); }, 1500);
            this.ctx.decir({ voz: 'zoe', texto: '¡Excelente! Descubriste el helado: se hace con leche y frutas congeladas y se derrite con el calor.' });
            var cols = [[pal.mezcla, 0xffffff], [0x91c9fb, 0xffffff], [0xffd43b, pal.mezcla], [0xff8787, 0xffffff]];
            for (var i = 0; i < 4; i++) {
                (function (i) {
                    var x = m.w * (0.15 + Math.random() * 0.6), y = m.h * (0.16 + Math.random() * 0.22);
                    var cohete = scene.add.circle(x, m.h * 0.6, 5, 0xffffff).setDepth(40);
                    scene.tweens.add({ targets: cohete, y: y, duration: 600, ease: 'Quad.easeOut', onComplete: function () { cohete.destroy(); U.sfx('explota'); U.estallido(scene, x, y, { n: 24, dist: m.h * 0.18, tex: 'corazon', depth: 40, colores: cols[i], ms: 1200, tam: 30, gravedad: 40 }); } });
                })(i);
                await U.esperar(this, 500);
            }
            U.confeti(this, 100);
            await this.albumFinal();
            L().titulo(this, '¡Heladero polar!', { y: m.h - 46, x: (m.w - 140) / 2, ancho: m.w - 190 });
            await U.esperar(this, 4200);
            S.parar();
            this.bailarines.forEach(function (b) { if (b.pj) b.pj.visible(false); });
        },

        estado: function () {
            var obj = null;
            try { obj = this.objetivoFn ? this.objetivoFn() : null; } catch (e) { obj = null; }
            var E = this.E || {};
            return { modo: this.modo, paso: this.paso || '', objetivo: obj, entrada: this.diagEntrada, lado: this.v.lado, v1: this.v.v1, v2: this.v.v2, v3: this.v.v3, v4: this.v.v4, nivel: E.nivel, aciertos: this.aciertos };
        }
    };

    global.PedniaFabrica = B.crearMotor({ id: 'fabrica', fondo: '#e6f6ff', extras: true, escena: escena });
})(typeof window !== 'undefined' ? window : this);
