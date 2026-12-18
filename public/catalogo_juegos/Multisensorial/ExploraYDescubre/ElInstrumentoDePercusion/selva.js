/**
 * PedniaSelva — «La banda de la selva» (El instrumento de percusión, 5-6 años).
 *
 * El niño prepara el tambor de la banda y descubre que es el instrumento que se golpea:
 *   1 Parche   el tambor está flojo: pone la piel y el aro y aprieta los tornillos | gira la llave | aprieta los tornillos.
 *   2 Golpear  golpea el parche (arrastrar baquetas | tocar con la mano | tocar el tambor y el eco de un animal).
 *   3 Banda    separa los instrumentos que se golpean de los que se soplan (arrastrar a la caja | tocar y elegir caja | tocar solo los que se golpean).
 *   4 Hipótesis dos pistas y cinco tarjetas: escanea la que cumple ambas (arrastrar al escáner | tocar) y aparece el tambor.
 * Cada partida sortea lado de las herramientas, gesto de cada paso, animales, instrumentos (cuáles y cuántos), orden de tornillos,
 * golpes, rondas del eco y tarjetas de la hipótesis. El escenario y las piezas son los SVG del diseñador (img/diseno); si no cargan, queda el arte procedural.
 * Sin castigo: todo toque responde. Parámetros de prueba: ?pal=&lado=&v1=&v2=&v3=&v4=
 */
(function (global) {
    'use strict';

    var B = global.PedniaParejaBase;
    var U = B.util;
    var Arte = global.PedniaSelvaArte;
    var S = global.PedniaSelvaSonido;
    var L = function () { return global.PedniaLab; };
    var A = function () { return global.PedniaArte; };

    function lim(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function azar(l) { return l[Math.floor(Math.random() * l.length)]; }
    function barajar(l) { return U.mezclar(l); }
    function dist(a, b) { return Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y)); }
    function opcion(v, lista) { return lista.indexOf(v) >= 0 ? v : azar(lista); }
    function tipoDe(id) { return Arte.SOPLO.indexOf(id) >= 0 ? 'soplo' : 'golpe'; }

    var FRASE_NO = {
        pelota: '¡La pelota rebota, pero no tiene parche ni se golpea con baquetas! Revisa las pistas.',
        perfume: '¡El perfume huele rico, pero no tiene parche ni suena al golpearlo! Revisa las pistas.',
        helado: '¡El helado es rico, pero no tiene parche ni suena al golpearlo! Revisa las pistas.',
        trompeta: '¡La trompeta suena, pero se sopla: no tiene parche ni se golpea con baquetas! Revisa las pistas.'
    };

    var COLOR_ANIMAL = { elefante: 0xced4da, leon: 0xffa94d, pajaro: 0x40c057, rana: 0x69db7c };

    var escena = {
        preload: function () { Arte.cargar(this); },

        create: function () {
            var scene = this, Q = {};
            this.dis = Arte.listo(this);
            try { var qs = new URLSearchParams(global.location.search); ['pal', 'lado', 'v1', 'v2', 'v3', 'v4'].forEach(function (k) { if (qs.get(k) !== null) Q[k] = qs.get(k); }); } catch (e) { /* sin parámetros */ }
            this.Q = Q;
            // Instrumentos de golpe: el tambor + 2 o 3 más (con preferencia por los del diseño); de soplo, 3.
            var otros = Arte.GOLPE.filter(function (x) { return x !== 'tambor'; });
            var golpe = ['tambor'].concat(barajar(otros).slice(0, 2 + Math.floor(Math.random() * 2)));
            var palos = barajar(['sel_palillo1', 'sel_palillo2']); palos.push(azar(palos));
            // Tarjetas de la hipótesis: tambor y trompeta siempre; 2 o 3 de las otras.
            var cartas = ['tambor', 'trompeta'].concat(barajar(['pelota', 'perfume', 'helado']).slice(0, 2 + Math.floor(Math.random() * 2)));
            this.v = {
                pal: Arte.PALETAS.filter(function (p) { return p.id === Q.pal; })[0] || azar(Arte.PALETAS),
                lado: Q.lado === 'der' || Q.lado === 'izq' ? Q.lado : azar(['izq', 'der']),
                v1: opcion(Q.v1, ['piel', 'llave', 'tornillos']),
                v2: opcion(Q.v2, ['baquetas', 'mano', 'eco']),
                v3: opcion(Q.v3, ['arrastrar', 'caja', 'soplo']),
                v4: opcion(Q.v4, ['escaner', 'tocar']),
                animales: barajar(Arte.ANIMALES).slice(0, 2),
                cartas: barajar(cartas),
                palos: palos,
                cajasInv: Math.random() < 0.5,   // la caja de golpes a la derecha o a la izquierda
                instr: barajar(golpe.concat(barajar(Arte.SOPLO)))
            };
            this.T = { piel: true, aro: true, tension: 1, tornillos: false };
            this.modo = ''; this.paso = ''; this.objetivoFn = null; this.slots = []; this.medallas = []; this.bailarines = []; this.aciertos = 0;
            this.deco = []; this.animales = []; this.luciernagas = [];
            this.fondo = this.dis ? Arte.fondoDis(this, this.scale.width, this.scale.height)
                : this.add.image(0, 0, Arte.fondo(this, this.scale.width, this.scale.height, this.v)).setOrigin(0).setDepth(0);
            this.flash = this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0xffffff, 0).setOrigin(0).setDepth(35);
            for (var q = 0; q < 4; q++) {
                var sl = this.add.container(0, 0).setDepth(34), sg = this.add.graphics();
                sg.fillStyle(0x3a2412, 0.55); sg.fillCircle(0, 0, 28); sg.lineStyle(3, 0xffffff, 0.5); sg.strokeCircle(0, 0, 28);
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
            var w = this.scale.width, h = this.scale.height, G = Arte.geometria(w, h), u = G.u, izq = this.v.lado === 'izq', dis = this.dis, k = G.k;
            var ts = dis ? 330 * k / Arte.TAM.ancho : u * 1.25, dY = dis ? G.oy + 588 * k : h * 0.66, cx = w * 0.5, dir = izq ? 1 : -1;
            var boca = { x: cx, y: dis ? dY + Arte.TAM.boca[1] * ts : dY - 30 * ts };
            var m = {
                w: w, h: h, u: u, k: k, G: G, ts: ts, cx: cx, dY: dY, dir: dir, dis: dis, boca: boca,
                tx: (izq ? [0.15, 0.28] : [0.85, 0.72]).map(function (f) { return f * w; }), ty: h * (dis ? 0.83 : 0.8),
                ax: (dis ? (izq ? [0.73, 0.86] : [0.27, 0.14]) : (izq ? [0.68, 0.79] : [0.32, 0.21])).map(function (f) { return f * w; }), ay: h * 0.64,
                pw: (dis ? 190 : 95) * ts, pr: (dis ? 200 : 115) * ts, pd: (dis ? 230 : 130) * ts, pp: (dis ? 170 : 140) * ts,
                ondaW: (dis ? 395 : 190) * ts, ondaH: (dis ? 55 : 54) * ts, bq: 0.5 * k
            };
            m.torn = (dis ? Arte.TORNILLOS_DIS : Arte.TORNILLOS).map(function (p) { return { x: cx + p[0] * ts, y: dY + p[1] * ts }; });
            m.llave = { x: cx - dir * (dis ? 250 : 150) * ts, y: dis ? dY - 60 * ts : dY + 20 * ts };
            return m;
        },

        /* ── Escenario: tambor, animales y luciérnagas ─────────── */

        crearEscenario: function () {
            var scene = this, m = this.m(), T = this.T;
            this.tamC = Arte.pieza(this, function (g, c) { if (scene.dis) Arte.tamborDis(scene, c); else Arte.tambor(g, T); }, 10);
            if (this.dis) { Arte.tamborDibujar(this.tamC, T); this.respirar(this.tamC.cuerpo, 0.02, 1700); }
            this.animales = this.v.animales.map(function (id, i) {
                var a = Arte.pieza(scene, function (g, c) {
                    g.fillStyle(0x000000, 0.16); g.fillEllipse(0, 92, 90, 14);
                    if (Arte.animalListo(scene, id)) { c.add(Arte.animalImagen(scene, id).setPosition(0, 0)); return; }   // animalito del proyecto
                    g.fillStyle(COLOR_ANIMAL[id], 1); g.fillEllipse(0, 62, 72, 56);
                    g.fillStyle(0xffffff, 0.18); g.fillEllipse(-14, 56, 22, 30);
                    Arte.animal(g, id, false);
                }, 9);
                a.id = id; scene.tweens.add({ targets: a, angle: { from: -4, to: 4 }, duration: 900 + 200 * i, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: i * 300 });
                return a;
            });
            for (var i = 0; i < 10; i++) {
                var d;
                if (this.dis) {   // notas musicales suaves que flotan (no hay luciérnagas en la sala)
                    var sz = 18 + Math.random() * 14;
                    d = this.add.image(Math.random() * m.w, m.h * (0.1 + Math.random() * 0.5), A().textura(this, 'nota', 64)).setDisplaySize(sz, sz).setDepth(4).setAlpha(0.4)
                        .setTint([0xffd8a8, 0xffffff, 0xd0bfff, 0xffc9c9, 0xb2f2bb][i % 5]);
                } else d = this.add.circle(Math.random() * m.w, m.h * (0.12 + Math.random() * 0.55), 2 + Math.random() * 2, 0xfff3a0, 0.6).setDepth(4);
                d.fx = Math.random() * 6; d.vy = 4 + Math.random() * 8; this.luciernagas.push(d);
            }
        },

        ubicar: function () {
            var m = this.m(), w = m.w, h = m.h, u = m.u, scene = this;
            if (this.dis) Arte.ubicarFondoDis(this.fondo, w, h);
            else {
                var old = this.fondo.texture.key, nueva = Arte.fondo(this, Math.round(w), Math.round(h), this.v);
                if (nueva !== old) { this.fondo.setTexture(nueva); if (this.textures.exists(old)) this.textures.remove(old); }
                this.fondo.setDisplaySize(w, h);
            }
            this.flash.setSize(w, h);
            var tEst = Math.max(28, Math.min(38, Math.round(h * 0.05))), gap = Math.max(62, 66 * u), sy = 23 + tEst + 12 + 30;
            this.slots.forEach(function (sl, i) { sl.setPosition(w / 2 + (i - 1.5) * gap, sy); });
            this.medallas.forEach(function (md, i) { if (md && scene.slots[i].lleno) md.setPosition(scene.slots[i].x, scene.slots[i].y); });
            this.tamC.setPosition(m.cx, m.dY);
            if (!this.tamC.escalando) this.tamC.setScale(m.ts);
            this.animales.forEach(function (a, i) { if (a && a.active) { a.setPosition(m.ax[i], m.ay).setScale(u); a.baseY = m.ay; } });
        },

        /** Respiración suave: escala ±`amp` en bucle (se detiene si el objeto se destruye). */
        respirar: function (o, amp, ms) {
            var tw = this.tweens.add({ targets: o, scaleX: 1 + amp, scaleY: 1 + amp, duration: ms * (0.85 + Math.random() * 0.3), yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: Math.random() * 600 });
            o.once('destroy', function () { if (tw && tw.stop) tw.stop(); });
        },

        /** Un instrumento suena: se aplasta, suelta notas (golpe) o aros de aire (soplo). */
        reaccionar: function (o) {
            if (!o || !o.active) return;
            var scene = this, u = this.m().u, im = o.im, soplo = o.tipo === 'soplo';
            if (im && im.active) { var b = o.imBase || (o.imBase = im.scaleX); this.tweens.add({ targets: im, scaleX: { from: b * 1.2, to: b }, scaleY: { from: b * 0.8, to: b }, duration: 320, ease: 'Back.easeOut' }); }
            this.tweens.add({ targets: o, angle: { from: -7, to: 7 }, duration: 80, yoyo: true, repeat: 1, onComplete: function () { o.setAngle(0); } });
            if (soplo) {
                for (var k = 0; k < 3; k++) {
                    var r = this.add.ellipse(o.x + 30 * u, o.y - 10 * u, 26 * u, 40 * u).setStrokeStyle(3 * u, 0x74c0fc, 0.9).setDepth(46);
                    (function (r, k) { scene.tweens.add({ targets: r, x: r.x + 60 * u, scaleX: 2.4, scaleY: 1.6, alpha: 0, duration: 650, delay: k * 140, onComplete: function () { r.destroy(); } }); })(r, k);
                }
            } else U.notas(this, o.x, o.y - 40 * u, 3);
        },

        update: function (time, delta) {
            var dt = Math.min(delta || 16, 50) / 1000, s = time / 1000, m = this.m();
            var dis = this.dis;
            this.luciernagas.forEach(function (d) {
                d.y -= d.vy * dt; d.x += Math.sin(s * 0.7 + d.fx) * 8 * dt; d.setAlpha((dis ? 0.2 : 0.35) + (dis ? 0.25 : 0.35) * Math.sin(s * 2 + d.fx));
                if (dis) d.setAngle(Math.sin(s + d.fx) * 14);
                if (d.y < m.h * 0.08) { d.y = m.h * (dis ? 0.6 : 0.7); d.x = Math.random() * m.w; }
            });
            this.bailarines.forEach(function (b) { if (b.pj) b.pj.ubicar(b.x * m.w, b.y * m.h - b.alto / 2); });
        },

        dibujarTambor: function () {
            if (!this.tamC || !this.tamC.active) return;
            if (this.dis) Arte.tamborDibujar(this.tamC, this.T);
            else { this.tamC.g.clear(); Arte.tambor(this.tamC.g, this.T); }
        },

        /** Vibración del parche + ondas + notas; los animales bailan. `borde` 0..1: 0 = centro. */
        golpe: function (borde, vel) {
            var scene = this, m = this.m(), u = m.u, ts = m.ts;
            S.tambor(this.T.tension, borde || 0, vel == null ? 1 : vel);
            if (!this.tamC.escalando) this.tweens.add({ targets: this.tamC, scaleY: ts * 0.93, scaleX: ts * 1.03, duration: 70, yoyo: true, ease: 'Sine.easeOut', onComplete: function () { if (!scene.tamC.escalando) scene.tamC.setScale(ts); } });
            for (var k = 0; k < 2; k++) {
                var r = this.add.ellipse(m.boca.x, m.boca.y, m.ondaW, m.ondaH).setStrokeStyle(5 * u, k ? 0xffffff : 0xffd43b, 0.9).setDepth(13);
                (function (r, k) { scene.tweens.add({ targets: r, scaleX: 1.7, scaleY: 2.2, alpha: 0, duration: 650, delay: k * 120, onComplete: function () { r.destroy(); } }); })(r, k);
            }
            U.estallido(this, m.boca.x, m.boca.y - 20 * ts, { n: 4, dist: 70 * u, tex: 'estrella', depth: 45, sinTinte: true, ms: 800, tam: 20 });
            this.saltar();
        },

        saltar: function () {
            var scene = this, u = this.m().u;
            this.animales.forEach(function (a, i) {
                if (!a || !a.active) return;
                scene.tweens.add({ targets: a, y: a.baseY - 22 * u, duration: 150, yoyo: true, delay: i * 90, ease: 'Quad.easeOut' });
            });
        },

        ocultarAnimales: function () {
            var scene = this;
            this.animales.forEach(function (a) { if (a && a.active) scene.tweens.add({ targets: a, alpha: 0, duration: 500 }); });
        },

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
            var g = this.add.image(x, y, Arte.glow(this, 'pn_glow_selva', 'rgba(255,240,150,A)')).setDisplaySize(r * 2, r * 2).setBlendMode(Phaser.BlendModes.ADD).setDepth(39).setAlpha(0);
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
                var activo = null, dx = 0, dy = 0, hechos = 0, terminado = false;
                var pista = scene.pista(6500, function (cancelado) {
                    var o = piezas.filter(function (q) { return !q.hecho; })[0], d = (o && destinos.filter(function (q) { return !q.lleno && (!q.tipo || q.tipo === o.tipo); })[0]) || destinos[0];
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

        /* ── 1 · PARCHE: preparar el tambor ───────────────────────── */

        parche: async function () {
            var scene = this, m = this.m(), u = m.u, ts = m.ts, T = this.T, modo = this.v.v1, boca = { x: m.boca.x, y: m.boca.y };
            this.modo = 'parche';
            T.piel = modo !== 'piel'; T.aro = modo !== 'piel'; T.tension = 0.2; T.tornillos = true; this.dibujarTambor();
            this.decirSuelto({ voz: 'zoe', texto: 'Este tambor está flojo y no suena bien. ¡Vamos a prepararlo!' });
            await U.esperar(this, 1500);
            if (!this.ctx.vivo()) return;
            if (modo === 'piel') {
                this.decirSuelto({ voz: 'zeus', texto: '¡Al tambor le faltan la piel y el aro! Llévalos a su boca.' });
                var marca = this.pieza(function (g) { Arte.marca(g); }, boca.x, boca.y, ts * 2.6, 11); marca.setAlpha(0.7);
                this.tweens.add({ targets: marca, alpha: 0.3, duration: 700, yoyo: true, repeat: -1 });
                var dis = this.dis, lugar = {}, ord = barajar([0, 1]);   // piel y aro cambian de sitio en la bandeja
                var piel = this.pieza(function (g, c) { if (dis) lugar.piel = Arte.piezaDis(c, 'sel_piel', 'piel'); else Arte.piel(g); }, m.tx[ord[0]], m.ty, 0.01, 12);
                var aro = this.pieza(function (g, c) { if (dis) lugar.aro = Arte.piezaDis(c, 'sel_aros', 'aros'); else Arte.aro(g); }, m.tx[ord[1]], m.ty, 0.01, 12);
                piel.tipo = 'piel'; aro.tipo = 'aro';
                var piezas = barajar([piel, aro]), esc = dis ? ts * 0.42 : u * 1.1;
                piezas.forEach(function (o, i) { o.rad = (dis ? 95 : 85) * u; o.prof = 12; o.casa = { x: o.x, y: o.y }; scene.aparecer(o, esc, 120 * i); });
                this.fijarPaso('piel', function () { var o = piezas.filter(function (q) { return !q.hecho; })[0]; return o ? { desde: { x: o.x, y: o.y }, hasta: boca } : null; });
                await U.esperar(this, 500);
                await this.soltarEn(piezas, boca, m.pp, function (o) {
                    S.piel();
                    // Con el arte del diseño la pieza viaja a su sitio exacto sobre el tambor abierto (misma escala que el tambor).
                    var lg = o.tipo === 'piel' ? lugar.piel : lugar.aro;
                    var meta = dis ? { x: scene.tamC.x + lg.x * ts, y: scene.tamC.y + lg.y * ts, scale: ts } : { x: boca.x, y: boca.y, scale: ts * (o.tipo === 'piel' ? 1.3 : 1.35) };
                    return U.tween(scene, { targets: o, x: meta.x, y: meta.y, scale: meta.scale, duration: 380, ease: 'Sine.easeInOut' }).then(function () {
                        if (o.tipo === 'piel') T.piel = true; else T.aro = true;
                        scene.dibujarTambor(); o.destroy(); scene.brillo(boca.x, boca.y, 70 * u);
                    });
                });
                this.quitar(marca);
                if (!this.ctx.vivo()) return;
            }
            if (modo !== 'llave') {
                this.decirSuelto({ voz: 'zeus', texto: modo === 'piel' ? '¡Ahora aprieta los cuatro tornillos del aro!' : '¡El parche está flojo! Aprieta los cuatro tornillos del aro.' });
                var objs = barajar(m.torn.map(function (p) { return { x: p.x, y: p.y, r: (m.dis ? 44 : 38) * u, uno: true }; }));   // orden de la pista al azar
                var halos = objs.map(function (o) {
                    var h = scene.pieza(function (g) { Arte.marca(g); }, o.x, o.y, u * 0.55, 14);
                    scene.tweens.add({ targets: h, alpha: 0.3, duration: 600, yoyo: true, repeat: -1 }); return h;
                });
                this.fijarPaso('tornillos', function () { var o = objs.filter(function (q) { return !q.hecho; })[0]; return o ? { desde: { x: o.x, y: o.y }, hasta: { x: o.x, y: o.y } } : null; });
                await U.esperar(this, 500);
                await this.tocar(objs, 4, function (o, n) {
                    S.tornillo(); T.tension = 0.2 + 0.8 * n / 4; scene.dibujarTambor(); scene.brillo(o.x, o.y, 34 * u);
                    var i = objs.indexOf(o); if (halos[i]) scene.quitar(halos[i]);
                }, 700);
            } else {
                this.decirSuelto({ voz: 'zeus', texto: '¡El parche está flojo! Gira la llave para estirarlo.' });
                var lx = m.llave.x, ly = m.llave.y, ll = this.pieza(function (g) { Arte.llave(g); }, lx, ly, 0.01, 12), ult = 0;
                this.aparecer(ll, u * 1.2, 100);
                this.fijarPaso('llave', function () { return { desde: { x: lx - 56 * u, y: ly }, hasta: { x: lx + 56 * u, y: ly } }; });
                await U.esperar(this, 500);
                await this.girar({ x: lx, y: ly }, 56 * u, Math.PI * 2 * (1 + Math.random() * 0.4), function (k, p, tramo) {
                    ll.setAngle(Math.atan2(p.y - ly, p.x - lx) * 180 / Math.PI + 90);
                    if (k - ult > 0.04 || k >= 1) { ult = k; T.tension = 0.2 + 0.8 * k; scene.dibujarTambor(); }
                    if (tramo) { S.tensar(k); scene.brillo(lx, ly, 36 * u); }
                });
                this.quitar(ll);
            }
            if (!this.ctx.vivo()) return;
            T.tension = 1; T.tornillos = false; this.dibujarTambor(); this.golpe(0, 1); this.brillo(boca.x, boca.y, 100 * u);
            await U.esperar(this, 1100);
        },

        /* ── 2 · GOLPEAR: el parche vibra y suena ─────────────────── */

        golpear: async function () {
            var scene = this, m = this.m(), u = m.u, ts = m.ts, T = this.T, modo = this.v.v2;
            this.modo = 'golpear'; T.tension = 1; T.tornillos = false; this.dibujarTambor();
            var parche = { x: m.boca.x, y: m.boca.y, r: m.pr };
            this.decirSuelto({ voz: 'zoe', texto: '¡Ahora sí! Vamos a ver qué hace el tambor cuando lo golpeamos.' });
            await U.esperar(this, 1600);
            if (!this.ctx.vivo()) return;
            function bordeDe(x) { return lim(Math.abs(x - parche.x) / m.pw, 0, 1); }
            if (modo === 'baquetas') {
                this.decirSuelto({ voz: 'zeus', texto: '¡Toma una baqueta y golpea el parche!' });
                var xs = barajar([m.tx[0], (m.tx[0] + m.tx[1]) / 2, m.tx[1]]), golpes = 0, meta = 3 + Math.floor(Math.random() * 2), dis = this.dis;
                var sb = dis ? m.bq : u * 1.3, yb = dis ? m.ty + 10 * m.k : m.ty;   // con el diseño el origen de la baqueta es su bola
                var bqs = xs.map(function (x, i) {
                    var b = scene.pieza(function (g, c) { if (dis) Arte.baquetaDis(c, scene.v.palos[i]); else Arte.baqueta(g); }, x, yb, 0.01, 12);
                    b.rad = 70 * u; b.prof = 12; b.casa = { x: x, y: yb }; b.inc = dis ? (x < m.cx ? -14 : 14) : 0; b.sb = sb;
                    scene.tweens.add({ targets: b, scale: sb, angle: b.inc, duration: 450, delay: 100 * i, ease: 'Back.easeOut' }); return b;
                });
                this.fijarPaso('baquetas', function () { var o = bqs.filter(function (q) { return !q.hecho; })[0]; return o ? { desde: { x: o.x, y: o.y }, hasta: { x: parche.x, y: parche.y } } : null; });
                await U.esperar(this, 500);
                await this.arrastrarA(bqs, [{ x: parche.x, y: parche.y, r: m.pd }], function (o) {
                    golpes += 1;
                    var b = bordeDe(o.x), hy = parche.y + (dis ? 10 : 30) * ts;
                    o.setPosition(lim(o.x, parche.x - m.pw * 0.95, parche.x + m.pw * 0.95), hy - (dis ? 26 * m.k : 0));
                    if (dis) scene.tweens.add({ targets: o, y: hy, angle: o.inc * 0.2, duration: 70, yoyo: true, onComplete: function () { o.setAngle(o.inc); } });
                    else scene.tweens.add({ targets: o, angle: { from: -14, to: 10 }, duration: 90, yoyo: true, onComplete: function () { o.setAngle(0); } });
                    scene.time.delayedCall(dis ? 60 : 0, function () { scene.golpe(b, 1); });
                    return U.esperar(scene, 450).then(function () { return golpes >= meta; });
                }, 1);
                bqs.forEach(function (b) { scene.quitar(b); });
            } else if (modo === 'mano') {
                this.decirSuelto({ voz: 'zeus', texto: '¡Golpea el parche con la mano! Toca el tambor.' });
                this.fijarPaso('mano', function () { return { desde: { x: parche.x, y: parche.y }, hasta: { x: parche.x, y: parche.y } }; });
                await U.esperar(this, 500);
                await this.tocar([parche], 4 + Math.floor(Math.random() * 3), function (o, n, p) {
                    var h = scene.pieza(function (g) { Arte.mano(g); }, p.x, p.y - 80 * u, u * 1.1, 45); h.setAngle(180).setAlpha(0.95);
                    scene.tweens.add({ targets: h, y: p.y - 18 * u, duration: 90, ease: 'Quad.easeIn', onComplete: function () { scene.tweens.add({ targets: h, alpha: 0, y: p.y - 60 * u, duration: 260, onComplete: function () { h.destroy(); } }); } });
                    scene.time.delayedCall(80, function () { scene.golpe(bordeDe(p.x), 1); });
                }, 700);
            } else {
                var animal = this.animales[0], fase = 'tambor', ra = { x: animal.x, y: animal.y, r: 75 * u };
                this.decirSuelto({ voz: 'zeus', texto: '¡Toca el tambor y luego a tu amigo: él repite el sonido!' });
                this.fijarPaso('eco', function () { return fase === 'tambor' ? { desde: { x: parche.x, y: parche.y }, hasta: { x: parche.x, y: parche.y } } : { desde: { x: animal.x, y: animal.y }, hasta: { x: animal.x, y: animal.y } }; });
                await U.esperar(this, 500);
                var rondas = 2 + Math.floor(Math.random() * 3);   // 2 a 4 golpes de eco
                for (var r = 0; r < rondas; r++) {
                    animal = azar(this.animales); ra.x = animal.x; ra.y = animal.y;   // responde uno de los dos amigos
                    var vel = 0.5 + Math.random() * 0.5;
                    fase = 'tambor';
                    await this.tocar([parche], 1, function (o, n, p) { scene.golpe(bordeDe(p.x), vel); }, 600);
                    if (!this.ctx.vivo()) return;
                    fase = 'animal';
                    await this.tocar([ra], 1, function () {
                        S.tambor(T.tension, 0.7, vel * 0.7);
                        scene.tweens.add({ targets: animal, y: animal.baseY - 30 * u, duration: 160, yoyo: true, ease: 'Quad.easeOut' });
                        var e = scene.add.ellipse(animal.x, animal.y + 30 * u, 70 * u, 24 * u).setStrokeStyle(4 * u, 0xffffff, 0.9).setDepth(13);
                        scene.tweens.add({ targets: e, scaleX: 2.2, scaleY: 2.2, alpha: 0, duration: 600, onComplete: function () { e.destroy(); } });
                        U.estallido(scene, animal.x, animal.y - 40 * u, { n: 4, dist: 50 * u, tex: 'estrella', depth: 45, sinTinte: true, ms: 700, tam: 18 });
                    }, 600);
                    if (!this.ctx.vivo()) return;
                }
            }
            if (!this.ctx.vivo()) return;
            this.saltar(); this.brillo(m.boca.x, m.boca.y, 100 * u);
            await U.esperar(this, 1000);
        },

        /* ── 3 · BANDA: se golpea o se sopla ──────────────────────── */

        banda: async function () {
            var scene = this, m = this.m(), u = m.u, v = this.v, modo = v.v3, deco = this.deco;
            this.modo = 'banda';
            this.tweens.add({ targets: this.tamC, alpha: 0, duration: 500 });
            this.ocultarAnimales();
            await U.esperar(this, 700);
            if (!this.ctx.vivo()) return;
            this.decirSuelto({ voz: 'zoe', texto: '¡Llegaron los instrumentos de la banda! Unos se golpean y otros se soplan.' });
            var cajaY = m.h * (m.dis ? 0.625 : 0.42), cajas = [], inv = v.cajasInv;   // con el diseño las cajas descansan sobre la mesa
            var cG = this.pieza(function (g) { Arte.caja(g, 'golpe'); }, modo === 'soplo' ? m.w * 0.5 : m.w * (inv ? 0.7 : 0.3), cajaY, 0.01, 11); cG.tipo = 'golpe'; cajas.push(cG);
            if (modo !== 'soplo') { var cS = this.pieza(function (g) { Arte.caja(g, 'soplo'); }, m.w * (inv ? 0.3 : 0.7), cajaY, 0.01, 11); cS.tipo = 'soplo'; cajas.push(cS); }
            cajas.forEach(function (c, i) { scene.aparecer(c, u * 1.2, 150 * i); deco.push(c); });
            var ty = m.ty, nTot = v.instr.length, sp = nTot > 6 ? 0.12 : 0.14, cartas = v.instr.map(function (id, i) {
                var x = m.w * (0.5 + (i - (nTot - 1) / 2) * sp), c = scene.pieza(function (g, cc) { Arte.tarjeta(g, id, cc); }, x, -80, u * 0.95, 12);
                if (c.ic) scene.respirar(c.ic, 0.02, 1500);
                c.id = id; c.tipo = tipoDe(id); c.rad = 62 * u; c.prof = 12; c.casa = { x: x, y: ty };
                scene.tweens.add({ targets: c, y: ty, duration: 600, delay: 150 * i, ease: 'Bounce.easeOut' });
                deco.push(c); return c;
            });
            await U.esperar(this, 1500);
            if (!this.ctx.vivo()) return;
            var colocadas = { golpe: 0, soplo: 0 }, nTipo = { golpe: 0, soplo: 0 };
            cartas.forEach(function (c) { nTipo[c.tipo] += 1; });
            var total = modo === 'soplo' ? nTipo.golpe : nTot;
            function meter(o, caja) {
                var k = colocadas[caja.tipo]; colocadas[caja.tipo] += 1; o.hecho = true; o.dentro = true;
                S.inst(o.id); scene.reaccionar(o);
                o.setDepth(13);
                var paso = nTipo[caja.tipo] > 3 ? 36 : 46;
                return U.tween(scene, { targets: o, x: caja.x + (k - (nTipo[caja.tipo] - 1) / 2) * paso * u, y: caja.y + 12 * u, scale: u * 0.5, duration: 400, ease: 'Sine.easeInOut' });
            }
            function sinCaja(o, caja) {
                var frase = o.tipo === 'golpe' ? '¡Ese se golpea con baquetas! Va en la caja de los golpes.' : '¡Ese se sopla! Va en la caja del aire.';
                scene.negar(o, frase); void caja; return false;
            }
            if (modo === 'arrastrar') {
                this.decirSuelto({ voz: 'zeus', texto: '¡Arrastra cada instrumento a su caja! La de las baquetas es para los que se golpean.' });
                this.fijarPaso('arrastrar', function () { var o = cartas.filter(function (q) { return !q.hecho; })[0]; if (!o) return null; var c = cajas.filter(function (q) { return q.tipo === o.tipo; })[0]; return { desde: { x: o.x, y: o.y }, hasta: { x: c.x, y: c.y } }; });
                var dest = cajas.map(function (c) { return { x: c.x, y: c.y, r: 120 * u, tipo: c.tipo }; });
                await this.arrastrarA(cartas, dest, function (o, d) { return o.tipo === d.tipo ? meter(o, d).then(function () { return true; }) : sinCaja(o, d); }, total);
            } else if (modo === 'caja') {
                this.decirSuelto({ voz: 'zeus', texto: '¡Toca un instrumento para escucharlo y luego toca su caja!' });
                var sel = null;
                var obj = cartas.map(function (c) { return { x: c.x, y: c.y, r: 60 * u, carta: c }; }).concat(cajas.map(function (c) { return { x: c.x, y: c.y, r: 110 * u, caja: c }; }));
                function marcar() {
                    obj.forEach(function (d) { d.bueno = sel ? (!!d.caja && d.caja.tipo === sel.tipo) : (!!d.carta && !d.carta.hecho); });
                }
                marcar();
                this.fijarPaso('caja', function () {
                    var d = obj.filter(function (q) { return q.bueno; })[0]; if (!d) return null;
                    if (d.carta) d.x = d.carta.x, d.y = d.carta.y;
                    return { desde: { x: d.x, y: d.y }, hasta: { x: d.x, y: d.y } };
                });
                await this.elegir(obj, function (d) {
                    if (d.carta) {
                        if (d.carta.hecho) return false;
                        if (sel && sel !== d.carta) scene.tweens.add({ targets: sel, scale: u * 0.95, duration: 120 });
                        sel = d.carta; S.inst(sel.id); scene.reaccionar(sel); scene.tweens.add({ targets: sel, scale: u * 1.15, duration: 140, ease: 'Back.easeOut' }); marcar(); return false;
                    }
                    if (!sel) { S.neutro(); scene.decirSuelto({ voz: 'zeus', texto: '¡Primero toca un instrumento!' }); return false; }
                    if (sel.tipo !== d.caja.tipo) { sinCaja(sel, d.caja); return false; }
                    var o = sel; sel = null; o.hecho = true; marcar();
                    return meter(o, d.caja).then(function () { return colocadas.golpe + colocadas.soplo >= total; });
                });
            } else {
                this.decirSuelto({ voz: 'zeus', texto: '¡Toca solo los instrumentos que se golpean con baquetas!' });
                var obj2 = cartas.map(function (c) { return { x: c.x, y: c.y, r: 62 * u, carta: c, bueno: c.tipo === 'golpe' }; });
                this.fijarPaso('soplo', function () { var d = obj2.filter(function (q) { return q.bueno; })[0]; return d ? { desde: { x: d.x, y: d.y }, hasta: { x: d.x, y: d.y } } : null; });
                await this.elegir(obj2, function (d) {
                    var o = d.carta;
                    if (o.hecho) return false;
                    if (o.tipo === 'golpe') { d.bueno = false; return meter(o, cG).then(function () { return colocadas.golpe >= total; }); }
                    S.inst(o.id); scene.reaccionar(o); scene.negar(o, '¡Ese se sopla! Busca los que se golpean con baquetas.'); return false;
                });
            }
            if (!this.ctx.vivo()) return;
            // Concierto: suenan los instrumentos que se golpean.
            await U.esperar(this, 400);
            var golpean = cartas.filter(function (c) { return c.tipo === 'golpe'; });
            for (var i = 0; i < golpean.length; i++) {
                S.inst(golpean[i].id); this.reaccionar(golpean[i]);
                this.tweens.add({ targets: golpean[i], y: golpean[i].y - 20 * u, duration: 160, yoyo: true });
                this.brillo(golpean[i].x, golpean[i].y, 50 * u);
                await U.esperar(this, 420);
            }
            await U.esperar(this, 700);
        },

        /* ── 4 · HIPÓTESIS: dos pistas, cinco tarjetas, escáner ───── */

        hipotesis: async function () {
            var scene = this, m = this.m(), u = m.u, v = this.v, T = this.T, modo = v.v4, deco = this.deco;
            this.modo = 'hipotesis';
            this.despejar();
            this.paso = '';
            await U.esperar(this, 700);
            // Pizarra con las pistas.
            var bw = Math.min(m.w * 0.62, 640 * u + 160), bh = m.h * 0.27, by = m.h * 0.37;
            var pizarra = this.pieza(function (g) {
                g.fillStyle(0x000000, 0.2); g.fillRoundedRect(-bw / 2 + 4, -bh / 2 + 6, bw, bh, 20);
                g.fillStyle(0x8a5326, 1); g.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 20);
                g.fillStyle(0x2f5d3a, 1); g.fillRoundedRect(-bw / 2 + 10, -bh / 2 + 10, bw - 20, bh - 20, 14);
                g.lineStyle(3, 0xffffff, 0.25); g.strokeRoundedRect(-bw / 2 + 16, -bh / 2 + 16, bw - 32, bh - 32, 10);
            }, m.w / 2, by, 1, 13);
            pizarra.setAlpha(0); this.tweens.add({ targets: pizarra, alpha: 1, duration: 400 }); deco.push(pizarra);
            var estilo = { fontFamily: 'Fredoka, Arial, sans-serif', fontSize: Math.round(Math.max(14, m.h * 0.026)) + 'px', color: '#ffffff', fontStyle: 'bold', stroke: '#1f3d28', strokeThickness: 4 };
            var esc = Math.min(1.3, (bh * 0.58) / 90), px = [m.w / 2 - bw * 0.23, m.w / 2 + bw * 0.23], py = by - bh * 0.08;
            var c1 = this.pieza(function (g) { Arte.pistaParche(g); }, px[0], py, 0.01, 14), c2 = this.pieza(function (g) { Arte.pistaGolpe(g); }, px[1], py, 0.01, 14);
            var ty2 = py + 45 * esc + 18 * u;
            var t1 = this.add.text(px[0], ty2, 'Pista 1', estilo).setOrigin(0.5).setDepth(15).setAlpha(0), t2 = this.add.text(px[1], ty2, 'Pista 2', estilo).setOrigin(0.5).setDepth(15).setAlpha(0);
            this.aparecer(c1, esc, 0); this.aparecer(c2, esc, 200); this.tweens.add({ targets: [t1, t2], alpha: 1, duration: 400, delay: 300 });
            deco.push(c1, c2, t1, t2);
            S.clic();
            await this.ctx.decir({ voz: 'zoe', texto: 'Pista 1: Tiene un parche. Pista 2: Suena cuando lo golpeas con baquetas. ¿Qué instrumento es?' }, { minMs: 600 });
            if (!this.ctx.vivo()) return;
            // El escáner y las cinco tarjetas.
            var scanY = m.h * (m.dis ? 0.7 : 0.58), es = this.pieza(function (g) { Arte.escaner(g); }, m.cx, scanY + 4 * u, 0.01, 11); this.aparecer(es, u * 1.1, 0); deco.push(es);
            var ty = m.ty, xs = v.cartas.length > 4 ? [0.18, 0.34, 0.5, 0.66, 0.82] : [0.22, 0.41, 0.59, 0.78];
            var cartas = v.cartas.map(function (id, i) {
                var c = scene.pieza(function (g, cc) { Arte.tarjeta(g, id, cc); }, xs[i] * m.w, -80, u * 1.05, 12);
                if (c.ic) scene.respirar(c.ic, 0.02, 1500);
                c.id = id; c.rad = 70 * u; c.prof = 12; c.casa = { x: xs[i] * m.w, y: ty };
                scene.tweens.add({ targets: c, y: ty, duration: 600, delay: 150 * i, ease: 'Bounce.easeOut' });
                deco.push(c); return c;
            });
            await U.esperar(this, 1300);
            var bueno = cartas.filter(function (c) { return c.id === 'tambor'; })[0];
            this.decirSuelto({ voz: 'zeus', texto: modo === 'escaner' ? '¡Lleva al escáner la tarjeta que cumple las dos pistas!' : '¡Toca la tarjeta que cumple las dos pistas!' });
            var centro = { x: m.cx, y: scanY + 30 * u };
            function no(o) { scene.negar(o, FRASE_NO[o.id] || '¿Cuál tiene parche y se golpea con baquetas? Revisa las pistas.'); return false; }
            async function exito(o) {
                o.setDepth(41); scene.ctx.quitarMano();
                await U.volarA(scene, o, centro.x, centro.y - 30 * u, 480, u * 1.0, null, 60);
                S.escaner();
                var barra = scene.add.rectangle(centro.x, centro.y - 30 * u, 150 * u, 5 * u, 0x74e0ff, 0.95).setDepth(44);
                scene.tweens.add({ targets: barra, y: centro.y - 90 * u, duration: 500, yoyo: true, repeat: 1, onComplete: function () { barra.destroy(); } });
                await U.esperar(scene, 1700);
                scene.despejar();
                await U.esperar(scene, 500);
                // El tambor aparece y suena.
                T.piel = true; T.aro = true; T.tension = 1; T.tornillos = false; scene.dibujarTambor();
                scene.tamC.escalando = true; scene.tamC.setAlpha(1).setScale(0.01);
                S.tada(); scene.presentador('Celebrar', 2000);
                await U.tween(scene, { targets: scene.tamC, scale: m.ts * 1.1, duration: 600, ease: 'Back.easeOut' });
                scene.tamC.escalando = false; scene.tamC.setScale(m.ts);
                for (var i = 0; i < 3; i++) { scene.golpe(i === 1 ? 0.8 : 0, 1); await U.esperar(scene, 380); }
                U.confeti(scene, 60);
                await U.esperar(scene, 1200);
                return true;
            }
            if (modo === 'escaner') {
                this.fijarPaso('escaner', function () { return bueno.hecho ? null : { desde: { x: bueno.x, y: bueno.y }, hasta: centro }; });
                await this.arrastrarA(cartas, [{ x: centro.x, y: centro.y - 20 * u, r: 150 * u }], function (o) { return o.id === 'tambor' ? exito(o) : no(o); }, 1);
            } else {
                var obj = cartas.map(function (o) { return { x: o.x, y: o.y, r: 80 * u, o: o, bueno: o.id === 'tambor' }; });
                this.fijarPaso('tocar', function () { return { desde: { x: bueno.x, y: bueno.y }, hasta: { x: bueno.x, y: bueno.y } }; });
                await this.elegir(obj, function (d) { return d.bueno ? exito(d.o) : no(d.o); });
            }
        },

        /* ── Álbum de descubrimientos ─────────────────────────────── */

        medalla: function (clave) {
            var c = this.add.container(0, 0).setDepth(50), g = this.add.graphics();
            g.fillStyle(0x000000, 0.28); g.fillCircle(2, 4, 28); g.fillStyle(0xffd43b, 1); g.fillCircle(0, 0, 28); g.fillStyle(0xfff6dc, 1); g.fillCircle(0, 0, 23);
            g.lineStyle(3, 0xf08c00, 1); g.strokeCircle(0, 0, 28);
            c.add(g);
            var ic = Arte.pieza(this, function (gg) { Arte.medalla(gg, clave); }, 1);
            ic.setScale(clave === 'tambor' ? 0.3 : 0.32).setPosition(0, clave === 'parche' ? -2 : (clave === 'vibra' ? -4 : 2)); c.add(ic);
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
            var nombres = ['El parche', 'El golpe', 'La banda', 'El tambor'];
            var tEst = Math.max(28, Math.min(38, Math.round(m.h * 0.05))), y0 = 23 + tEst + 10;
            var ph = Math.min(280, Math.max(160, m.h * 0.34)), pw = Math.min(m.w * 0.64, 780), cx = m.w * 0.5, cy = y0 + ph / 2;
            var escMed = Math.min(2.3, ph * 0.2 / 28);
            var panel = this.add.graphics().setDepth(45).setAlpha(0);
            panel.fillStyle(0x3a2412, 0.88); panel.fillRoundedRect(cx - pw / 2, cy - ph / 2, pw, ph, 26); panel.lineStyle(5, 0xffd43b, 1); panel.strokeRoundedRect(cx - pw / 2, cy - ph / 2, pw, ph, 26);
            var estilo = { fontFamily: 'Fredoka, Arial, sans-serif', fontSize: Math.round(Math.max(16, m.h * 0.028)) + 'px', color: '#ffffff', fontStyle: 'bold', stroke: '#3a2412', strokeThickness: 5 };
            var titulo = this.add.text(cx, y0 + ph * 0.14, '¡Mi banda de la selva!', Object.assign({}, estilo, { fontSize: Math.round(Math.max(22, m.h * 0.045)) + 'px', color: '#ffe066' })).setOrigin(0.5).setDepth(51).setAlpha(0);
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
            await this.ctx.decir({ voz: 'zeus', texto: '¡Mira tu álbum! Armaste el tambor, lo golpeaste, separaste los instrumentos de la banda y descubriste el tambor.' });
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
            var scene = this, m = this.m(), ctx = this.ctx, t = ctx.textos || {}, u = m.u, T = this.T;
            this.modo = 'demo';
            T.piel = true; T.aro = true; T.tension = 1; T.tornillos = false; this.dibujarTambor();
            var dis = this.dis, bq = this.pieza(function (g, c) { if (dis) Arte.baquetaDis(c, scene.v.palos[0]); else Arte.baqueta(g); }, m.tx[0], dis ? m.ty + 10 * m.k : m.ty, dis ? m.bq : u * 1.3, 12);
            if (dis) bq.setAngle(-14);
            var limpiar = function () { ctx.quitarMano(); scene.quitar(bq); scene.modo = ''; };
            this.decirSuelto({ voz: 'zoe', texto: t.demostracion || '¡Mira! Golpeo el tambor y suena.' });
            await U.esperar(this, 500);
            if (!ctx.vivo() || !ctx.enDemo()) return limpiar();
            var dest = { x: m.boca.x - 40 * m.ts, y: m.boca.y + (dis ? 10 : 30) * m.ts };
            await ctx.mano({ punto: { x: bq.x, y: bq.y }, holdMs: 300, arrastre: { dx: dest.x - bq.x, dy: dest.y - bq.y, durMs: 1100, soltarEnDestino: true }, onDuranteArrastre: function () { scene.tweens.add({ targets: bq, x: dest.x, y: dest.y, duration: 1100, ease: 'Sine.easeInOut' }); } });
            if (ctx.vivo() && ctx.enDemo()) {
                scene.tweens.add({ targets: bq, angle: { from: -14, to: 10 }, duration: 90, yoyo: true });
                scene.golpe(0.3, 1);
                await ctx.decir({ voz: 'zoe', texto: t.demostracionAcierto || '¡Así suena el parche!' }, { minMs: 700 });
            }
            if (ctx.vivo() && ctx.enDemo()) await ctx.decir({ voz: 'zoe', texto: t.demostracionFin || '¡Ahora te toca a ti!' }, { minMs: 900 });
            limpiar();
            await U.esperar(this, 400);
        },

        jugar: async function () {
            var pasos = [
                { f: 'parche', icono: 'parche', frase: { voz: 'zeus', texto: '¡El tambor tiene un parche bien estirado!' } },
                { f: 'golpear', icono: 'vibra', frase: { voz: 'zoe', texto: '¡Al golpear el parche vibra y suena!' } },
                { f: 'banda', icono: 'banda', frase: { voz: 'zeus', texto: '¡Unos instrumentos se golpean y otros se soplan!' } },
                { f: 'hipotesis', icono: 'tambor', frase: { voz: 'zoe', texto: '¡Excelente! Descubriste el tambor: tiene parche y suena al golpearlo.' } }
            ];
            this.decirSuelto((this.reto && this.reto.presentacion) || { voz: 'zeus', texto: '¡La banda de la selva necesita un tambor!' });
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
            S.solo(); global.setTimeout(function () { S.musica(); }, 2200);
            this.ctx.decir({ voz: 'zeus', texto: '¡Excelente! Descubriste el tambor: tiene parche y suena al golpearlo.' });
            var cols = [[0xff6b6b, 0xffd43b], [0x4dabf7, 0xffffff], [0x69db7c, 0xffd43b], [0xcc5de8, 0xff8787]];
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
            L().titulo(this, '¡Músico de percusión!', { y: m.h - 46, x: (m.w - 140) / 2, ancho: m.w - 190 });
            await U.esperar(this, 4200);
            S.parar();
            this.bailarines.forEach(function (b) { if (b.pj) b.pj.visible(false); });
        },

        /** Frases con texto condicional o dinámico: solo sirve para que el motor (frases()) las encole en la voz al montar. */
        frasesPrecarga: function () {
            return [
                { voz: 'zeus', texto: '¡Ahora aprieta los cuatro tornillos del aro!' },
                { voz: 'zeus', texto: '¡El parche está flojo! Aprieta los cuatro tornillos del aro.' },
                { voz: 'zeus', texto: '¡Lleva al escáner la tarjeta que cumple las dos pistas!' },
                { voz: 'zeus', texto: '¡Toca la tarjeta que cumple las dos pistas!' },
                { voz: 'zeus', texto: '¡Ese se golpea con baquetas! Va en la caja de los golpes.' },
                { voz: 'zeus', texto: '¡Ese se sopla! Va en la caja del aire.' },
                { voz: 'zeus', texto: '¡Ese se sopla! Busca los que se golpean con baquetas.' },
                { voz: 'zeus', texto: '¿Cuál tiene parche y se golpea con baquetas? Revisa las pistas.' },
                { voz: 'zeus', texto: '¡La pelota rebota, pero no tiene parche ni se golpea con baquetas! Revisa las pistas.' },
                { voz: 'zeus', texto: '¡El perfume huele rico, pero no tiene parche ni suena al golpearlo! Revisa las pistas.' },
                { voz: 'zeus', texto: '¡El helado es rico, pero no tiene parche ni suena al golpearlo! Revisa las pistas.' },
                { voz: 'zeus', texto: '¡La trompeta suena, pero se sopla: no tiene parche ni se golpea con baquetas! Revisa las pistas.' }
            ];
        },

        estado: function () {
            var obj = null;
            try { obj = this.objetivoFn ? this.objetivoFn() : null; } catch (e) { obj = null; }
            var T = this.T || {};
            return { modo: this.modo, paso: this.paso || '', objetivo: obj, entrada: this.diagEntrada, lado: this.v.lado, v1: this.v.v1, v2: this.v.v2, v3: this.v.v3, v4: this.v.v4, tension: T.tension, instrumentos: this.v.instr, aciertos: this.aciertos };
        }
    };

    global.PedniaSelva = B.crearMotor({ id: 'selva', fondo: '#c5f3bd', extras: true, escena: escena });
})(typeof window !== 'undefined' ? window : this);
