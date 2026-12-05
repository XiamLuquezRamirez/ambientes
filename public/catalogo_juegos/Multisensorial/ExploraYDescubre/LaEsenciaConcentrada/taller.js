/**
 * PedniaTaller — «El taller del perfumista» (La esencia concentrada, 5-6 años).
 *
 * El niño prepara un perfume y descubre que es el líquido con aroma que guardamos en un frasco:
 *   1 Pétalos   recoge pétalos de flores y los lleva al cuenco (arrastrar | tocar las flores | frotar una flor).
 *   2 Esencia   saca el líquido de los pétalos (girar la manivela de la prensa | tocar el mortero | abanicar el fuego del alambique).
 *   3 Frasco    elige el frasco de cristal entre tres recipientes (arrastrar | tocar | tocar y poner el rociador) y se llena.
 *   4 Hipótesis dos pistas y cinco tarjetas: escanea la que cumple ambas (arrastrar al escáner | tocar) y el perfume rocía.
 * Cada partida sortea paleta, lado de las herramientas, gesto de cada paso y orden de recipientes y tarjetas.
 * Sin castigo: todo toque responde. Parámetros de prueba: ?pal=&lado=&v1=&v2=&v3=&v4=
 */
(function (global) {
    'use strict';

    var B = global.PedniaParejaBase;
    var U = B.util;
    var Arte = global.PedniaTallerArte;
    var S = global.PedniaTallerSonido;
    var L = function () { return global.PedniaLab; };

    function lim(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function azar(l) { return l[Math.floor(Math.random() * l.length)]; }
    function barajar(l) { return U.mezclar(l); }
    function dist(a, b) { return Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y)); }
    function opcion(v, lista) { return lista.indexOf(v) >= 0 ? v : azar(lista); }

    var FRASE_NO = {
        campana: '¡La campana suena, pero no es un líquido con aroma! Revisa las pistas.',
        carro: '¡El carro sirve para viajar, pero no es un líquido en frasco ni da aroma! Revisa las pistas.',
        algodon: '¡El algodón es suave, pero no es un líquido ni viene en frasco! Revisa las pistas.',
        jabon: '¡El jabón huele rico, pero no viene en frasco para rociar en líquido sobre la ropa! Revisa las pistas.'
    };
    var FRASE_RECIP = {
        bolsa: '¡La bolsa de tela no sirve: el líquido se saldría! Busca el frasco de cristal.',
        caja: '¡La caja de cartón se mojaría! Busca el frasco de cristal.'
    };

    var escena = {
        create: function () {
            var scene = this, Q = {};
            try { var qs = new URLSearchParams(global.location.search); ['pal', 'lado', 'v1', 'v2', 'v3', 'v4'].forEach(function (k) { if (qs.get(k) !== null) Q[k] = qs.get(k); }); } catch (e) { /* sin parámetros */ }
            this.Q = Q;
            this.v = {
                pal: Arte.PALETAS.filter(function (p) { return p.id === Q.pal; })[0] || azar(Arte.PALETAS),
                lado: Q.lado === 'der' || Q.lado === 'izq' ? Q.lado : azar(['izq', 'der']),
                v1: opcion(Q.v1, ['arrastrar', 'tocar', 'frotar']),
                v2: opcion(Q.v2, ['prensa', 'mortero', 'alambique']),
                v3: opcion(Q.v3, ['arrastrar', 'tocar', 'rociador']),
                v4: opcion(Q.v4, ['escaner', 'tocar']),
                recip: barajar(Arte.TIPOS_FRASCO),
                cartas: barajar(Arte.CARTAS)
            };
            this.E = { tipo: 'cuenco', p: 0, k: 0, f: 0, alza: 0, nivel: 0 };
            this.modo = ''; this.paso = ''; this.objetivoFn = null; this.slots = []; this.medallas = []; this.bailarines = []; this.aciertos = 0;
            this.deco = []; this.petalosAire = [];
            this.fondo = this.add.image(0, 0, Arte.fondo(this, this.scale.width, this.scale.height, this.v)).setOrigin(0).setDepth(0);
            this.flash = this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0xffffff, 0).setOrigin(0).setDepth(35);
            for (var q = 0; q < 4; q++) {
                var sl = this.add.container(0, 0).setDepth(34), sg = this.add.graphics();
                sg.fillStyle(0x5a3a2a, 0.55); sg.fillCircle(0, 0, 28); sg.lineStyle(3, 0xffffff, 0.5); sg.strokeCircle(0, 0, 28);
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
            var w = this.scale.width, h = this.scale.height, G = Arte.geometria(w, h), u = G.u, izq = this.v.lado === 'izq', ts = u * 1.2, dY = h * 0.6;
            return {
                w: w, h: h, u: u, G: G, ts: ts, cs: u * 1.3, cx: w * 0.5, dir: izq ? 1 : -1,
                st: { x: w * 0.5, y: dY },
                fl: (izq ? [0.1, 0.21, 0.32] : [0.9, 0.79, 0.68]).map(function (f) { return f * w; }), ty: h * 0.8,
                cp: { x: (izq ? 0.76 : 0.24) * w, y: h * 0.74 },
                cc: { x: w * 0.5, y: h * 0.6 }
            };
        },

        /* ── Escenario: estación, copa y pétalos en el aire ───── */

        crearEscenario: function () {
            var m = this.m(), pal = this.v.pal, E = this.E;
            this.estC = Arte.pieza(this, function (g) { Arte.estacion(g, E.tipo, { color: pal.petalo, esencia: pal.esencia, p: E.p }); }, 10);
            this.copaC = Arte.pieza(this, function (g) { Arte.copa(g, E.nivel, pal.esencia); }, 10);
            for (var i = 0; i < 9; i++) {
                var d = this.add.ellipse(Math.random() * m.w, Math.random() * m.h * 0.7, 9, 13, pal.petalo, 0.45).setDepth(4);
                d.fx = Math.random() * 6; d.vy = 8 + Math.random() * 10; d.rot = (Math.random() - 0.5) * 60; this.petalosAire.push(d);
            }
        },

        ubicar: function () {
            var m = this.m(), w = m.w, h = m.h, old = this.fondo.texture.key, scene = this;
            var nueva = Arte.fondo(this, Math.round(w), Math.round(h), this.v);
            if (nueva !== old) { this.fondo.setTexture(nueva); if (this.textures.exists(old)) this.textures.remove(old); }
            this.fondo.setDisplaySize(w, h);
            this.flash.setSize(w, h);
            var tEst = Math.max(28, Math.min(38, Math.round(h * 0.05))), gap = Math.max(62, 66 * m.u), sy = 23 + tEst + 12 + 30;
            this.slots.forEach(function (sl, i) { sl.setPosition(w / 2 + (i - 1.5) * gap, sy); });
            this.medallas.forEach(function (md, i) { if (md && scene.slots[i].lleno) md.setPosition(scene.slots[i].x, scene.slots[i].y); });
            if (this.estC && this.estC.active) { this.estC.setPosition(m.st.x, m.st.y); this.aplicarEstacion(); }
            if (this.copaC && this.copaC.active && !this.copaC.libre) { this.copaC.setPosition(m.cp.x, m.cp.y); this.copaC.setScale(m.cs); }
        },

        update: function (time, delta) {
            var dt = Math.min(delta || 16, 50) / 1000, s = time / 1000, m = this.m();
            this.petalosAire.forEach(function (d) {
                d.y += d.vy * dt; d.x += Math.sin(s * 0.8 + d.fx) * 14 * dt; d.angle += d.rot * dt;
                if (d.y > m.h * 0.72) { d.y = -10; d.x = Math.random() * m.w; }
            });
            this.bailarines.forEach(function (b) { if (b.pj) b.pj.ubicar(b.x * m.w, b.y * m.h - b.alto / 2); });
        },

        dibujarEstacion: function () {
            if (!this.estC || !this.estC.active) return;
            var E = this.E, pal = this.v.pal;
            this.estC.g.clear(); Arte.estacion(this.estC.g, E.tipo, { color: pal.petalo, esencia: pal.esencia, p: E.p, k: E.k, f: E.f, alza: E.alza });
        },
        dibujarCopa: function () {
            if (!this.copaC || !this.copaC.active) return;
            this.copaC.g.clear(); Arte.copa(this.copaC.g, this.E.nivel, this.v.pal.esencia);
        },

        /** Un pétalo vuela desde (x,y) al cuenco. */
        volarPetalo: function (x, y, cb) {
            var scene = this, m = this.m(), u = m.u, pet = this.pieza(function (g) { Arte.petalo(g, scene.v.pal.petalo); }, x, y, u * 1.2, 20);
            S.petalo();
            this.tweens.add({ targets: pet, x: m.st.x + (Math.random() - 0.5) * 60 * u, duration: 600, ease: 'Sine.easeInOut', angle: 240 });
            this.tweens.add({ targets: pet, y: m.st.y - 4 * u, duration: 600, ease: 'Back.easeIn', scale: u * 0.6, onComplete: function () { pet.destroy(); if (cb) cb(); } });
        },

        /** Una gota de esencia sale de la boca de la estación y cae a la copa. */
        gotaAlFrasco: function (cb) {
            var scene = this, m = this.m(), u = m.u, ts = m.ts, b = Arte.BOCA[this.E.tipo] || { x: 0, y: 0 };
            if ((this.gotasVivas || 0) >= 4) return;
            this.gotasVivas = (this.gotasVivas || 0) + 1;
            var x0 = m.st.x + b.x * ts * this.flip(), y0 = m.st.y + b.y * ts, x1 = m.cp.x, y1 = m.cp.y - 30 * m.cs;
            var d = this.add.ellipse(x0, y0, 10 * u, 15 * u, this.v.pal.esencia, 1).setDepth(15);
            this.tweens.add({ targets: d, x: x1, duration: 700, ease: 'Sine.easeOut' });
            this.tweens.add({ targets: d, y: y1, duration: 700, ease: 'Quad.easeIn', onComplete: function () { d.destroy(); scene.gotasVivas -= 1; S.gota(); scene.brillo(x1, y1, 26 * u); if (cb) cb(); } });
        },

        /** Funde y destruye lo que quedó de un paso. */
        despejar: function () {
            var scene = this;
            var lista = this.deco.slice(); this.deco.length = 0;
            lista.forEach(function (o) { if (o && o.active) scene.tweens.add({ targets: o, alpha: 0, duration: 450, onComplete: function () { scene.tweens.killTweensOf(o); o.destroy(); } }); });
        },

        flip: function () {
            var m = this.m(), b = Arte.BOCA[this.E.tipo] || { x: 1 };
            var cd = m.cp.x > m.st.x ? 1 : -1, nat = b.x < 0 ? -1 : 1;
            return cd * nat;
        },
        aplicarEstacion: function () {
            var m = this.m(); if (this.estC && this.estC.active) this.estC.setScale(m.ts * this.flip(), m.ts);
        },

        /* ── Piezas básicas ──────────────────────────────────────── */

        pista: function (ms, fn) { return U.crearPista(this, ms, fn); },
        fijarPaso: function (nombre, objetivo) { this.paso = nombre || ''; this.objetivoFn = objetivo || null; },
        decirSuelto: function (linea) { var p = this.ctx.decir(linea, { minMs: 300 }); if (p && p.catch) p.catch(function () {}); },
        presentador: function (clip, ms) { var ex = this.extras; if (ex && ex.reaccion) ex.reaccion(clip, ms || 1600); },
        brillo: function (x, y, r) {
            var g = this.add.image(x, y, Arte.glow(this, 'pn_glow_taller', 'rgba(255,240,150,A)')).setDisplaySize(r * 2, r * 2).setBlendMode(Phaser.BlendModes.ADD).setDepth(39).setAlpha(0);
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

        /* ── 1 · PÉTALOS: recoger los pétalos ─────────────────────── */

        petalos: async function () {
            var scene = this, m = this.m(), u = m.u, ts = m.ts, E = this.E, pal = this.v.pal, modo = this.v.v1, cuenco = { x: m.st.x, y: m.st.y };
            this.modo = 'petalos';
            E.tipo = 'cuenco'; E.p = 0; E.k = 0; E.f = 0; E.nivel = 0; this.aplicarEstacion(); this.dibujarEstacion(); this.dibujarCopa();
            this.decirSuelto({ voz: 'zoe', texto: 'Para hacer perfume necesitamos la esencia de las flores. ¡Vamos a recoger pétalos!' });
            await U.esperar(this, 1700);
            if (!this.ctx.vivo()) return;
            var marca = this.pieza(function (g) { Arte.marca(g); }, cuenco.x, cuenco.y + 14 * ts, ts * 2.4, 11); marca.setAlpha(0.6);
            this.tweens.add({ targets: marca, alpha: 0.25, duration: 700, yoyo: true, repeat: -1 });
            var limpieza = [];
            if (modo === 'arrastrar') {
                this.decirSuelto({ voz: 'zeus', texto: '¡Arrastra los pétalos al cuenco!' });
                var pts = [[m.fl[0], m.ty], [m.fl[1], m.ty], [m.fl[2], m.ty], [m.fl[1], m.ty - 80 * u]];
                var pets = pts.map(function (p, i) {
                    var c = scene.pieza(function (g) { Arte.petalo(g, pal.petalo); }, p[0], p[1], 0.01, 12);
                    c.rad = 64 * u; c.prof = 12; c.casa = { x: p[0], y: p[1] }; c.setAngle(-40 + i * 30); scene.aparecer(c, u * 1.8, 100 * i); return c;
                });
                this.fijarPaso('petalos', function () { var o = pets.filter(function (q) { return !q.hecho; })[0]; return o ? { desde: { x: o.x, y: o.y }, hasta: cuenco } : null; });
                await U.esperar(this, 500);
                await this.soltarEn(pets, cuenco, 150 * ts, function (o, n) {
                    S.petalo();
                    return U.tween(scene, { targets: o, x: cuenco.x, y: cuenco.y, scale: u * 0.6, alpha: 0.4, duration: 350 }).then(function () { o.destroy(); E.p = n / 4; scene.dibujarEstacion(); });
                });
            } else if (modo === 'tocar') {
                this.decirSuelto({ voz: 'zeus', texto: '¡Toca las flores para que suelten sus pétalos!' });
                var flores = [0, 1, 2].map(function (i) {
                    var c = scene.pieza(function (g) { Arte.flor(g, pal.petalo); }, m.fl[i], m.ty - 10 * u, 0.01, 12); scene.aparecer(c, u * 1.4, 120 * i); limpieza.push(c); return c;
                });
                var obj = flores.map(function (c) { return { x: c.x, y: c.y - 26 * u, r: 64 * u, c: c }; }), n = 0;
                this.fijarPaso('flores', function () { var o = obj[n % 3]; return { desde: { x: o.x, y: o.y }, hasta: { x: o.x, y: o.y } }; });
                await U.esperar(this, 500);
                await this.tocar(obj, 6, function (o) {
                    n += 1; E.p = n / 6; scene.dibujarEstacion();
                    scene.tweens.add({ targets: o.c, angle: { from: -8, to: 8 }, duration: 80, yoyo: true, repeat: 1, onComplete: function () { o.c.setAngle(0); } });
                    scene.volarPetalo(o.x, o.y); scene.time.delayedCall(120, function () { scene.volarPetalo(o.x + 14 * u, o.y + 8 * u); });
                }, 900);
            } else {
                this.decirSuelto({ voz: 'zeus', texto: '¡Frota la flor para que caigan sus pétalos!' });
                var fx = m.fl[1], fy = m.ty - 40 * u, fl = this.pieza(function (g) { Arte.flor(g, pal.petalo); }, fx, fy, 0.01, 12); this.aparecer(fl, u * 1.8, 100); limpieza.push(fl);
                var zona = { x: fx - 60 * u, y: fy - 25 * u - 36 * u, w: 120 * u, h: 72 * u };
                this.fijarPaso('frotar', function () { return { desde: { x: zona.x + zona.w * 0.25, y: zona.y + zona.h / 2 }, hasta: { x: zona.x + zona.w * 0.75, y: zona.y + zona.h / 2 } }; });
                await U.esperar(this, 500);
                await this.frotar(zona, 520 * u, function (k, p, tramo) {
                    fl.setAngle(Math.sin(k * 40) * 4);
                    if (tramo) { scene.volarPetalo(p.x, p.y); E.p = k; scene.dibujarEstacion(); }
                });
                fl.setAngle(0);
            }
            this.quitar(marca); limpieza.forEach(function (o) { scene.quitar(o); });
            if (!this.ctx.vivo()) return;
            E.p = 1; this.dibujarEstacion(); S.fiu(); this.brillo(cuenco.x, cuenco.y, 100 * u);
            await U.esperar(this, 1000);
        },

        /* ── 2 · ESENCIA: sacar el líquido de los pétalos ──────────── */

        esencia: async function () {
            var scene = this, m = this.m(), u = m.u, ts = m.ts, E = this.E, modo = this.v.v2;
            this.modo = 'esencia';
            E.tipo = modo; E.p = 1; E.k = 0; E.f = 0; E.alza = 0; this.aplicarEstacion(); this.dibujarEstacion();
            this.brillo(m.st.x, m.st.y, 110 * u); S.pop();
            this.decirSuelto({ voz: 'zoe', texto: '¡Ahora hay que sacar el líquido de los pétalos! Ese líquido con aroma es la esencia.' });
            await U.esperar(this, 2300);
            if (!this.ctx.vivo()) return;
            function nivelA(k) { return function () { E.nivel = Math.max(E.nivel, 0.7 * Math.min(1, k)); scene.dibujarCopa(); }; }
            var flip = this.flip(), b = Arte.BOCA[modo];
            if (modo === 'prensa') {
                this.decirSuelto({ voz: 'zeus', texto: '¡Gira la manivela para exprimir los pétalos!' });
                var lado = b.x * flip > 0 ? -1 : 1, lx = m.st.x + lado * 145 * ts, ly = m.st.y - 10 * ts, ll = this.pieza(function (g) { Arte.manivela(g); }, lx, ly, 0.01, 12), ult = 0;
                this.aparecer(ll, u * 1.2, 100);
                this.fijarPaso('prensa', function () { return { desde: { x: lx - 56 * u, y: ly }, hasta: { x: lx + 56 * u, y: ly } }; });
                await U.esperar(this, 500);
                await this.girar({ x: lx, y: ly }, 56 * u, Math.PI * 2 * 1.3, function (k, p, tramo) {
                    ll.setAngle(Math.atan2(p.y - ly, p.x - lx) * 180 / Math.PI + 90);
                    if (k - ult > 0.04 || k >= 1) { ult = k; E.k = k; scene.dibujarEstacion(); }
                    if (tramo) { S.prensa(k); scene.gotaAlFrasco(nivelA(k)); }
                });
                this.quitar(ll);
            } else if (modo === 'mortero') {
                this.decirSuelto({ voz: 'zeus', texto: '¡Toca el mortero para machacar los pétalos!' });
                var obj = [{ x: m.st.x, y: m.st.y, r: 120 * ts }];
                this.fijarPaso('mortero', function () { return { desde: obj[0], hasta: obj[0] }; });
                await U.esperar(this, 500);
                await this.tocar(obj, 6, function (o, n) {
                    E.alza = 1; scene.dibujarEstacion(); S.mortero();
                    scene.time.delayedCall(110, function () { E.alza = 0; E.k = n / 6; scene.dibujarEstacion(); });
                    U.estallido(scene, m.st.x, m.st.y, { n: 4, dist: 70 * u, tex: 'estrella', depth: 45, sinTinte: true, ms: 700, tam: 18 });
                    if (n % 2 === 0) scene.gotaAlFrasco(nivelA(n / 6));
                }, 900);
            } else {
                this.decirSuelto({ voz: 'zeus', texto: '¡Frota rápido sobre el fuego para calentar los pétalos!' });
                var zona = { x: m.st.x - 70 * ts, y: m.st.y + 56 * ts, w: 140 * ts, h: 54 * ts };
                E.f = 0.3; this.dibujarEstacion();
                this.fijarPaso('alambique', function () { return { desde: { x: zona.x + zona.w * 0.25, y: zona.y + zona.h / 2 }, hasta: { x: zona.x + zona.w * 0.75, y: zona.y + zona.h / 2 } }; });
                await U.esperar(this, 500);
                await this.frotar(zona, 600 * u, function (k, p, tramo) {
                    E.f = 0.3 + 0.7 * k; E.k = k;
                    if (tramo) { S.fuego(); scene.dibujarEstacion(); scene.gotaAlFrasco(nivelA(k)); }
                });
            }
            if (!this.ctx.vivo()) return;
            E.f = 0; E.nivel = Math.max(E.nivel, 0.7); this.dibujarEstacion(); this.dibujarCopa();
            this.brillo(m.cp.x, m.cp.y, 70 * u); S.fiu();
            await U.esperar(this, 1100);
        },

        /* ── 3 · FRASCO: guardar la esencia en cristal ─────────────── */

        frasco: async function () {
            var scene = this, m = this.m(), u = m.u, E = this.E, pal = this.v.pal, modo = this.v.v3, deco = this.deco, cc = m.cc, cs = m.cs, s = -m.dir;
            this.modo = 'frasco';
            this.tweens.add({ targets: this.estC, alpha: 0, duration: 500 }); deco.push(this.estC);
            this.copaC.libre = true; deco.push(this.copaC);
            await U.tween(this, { targets: this.copaC, x: cc.x, y: cc.y, duration: 600, ease: 'Sine.easeInOut' });
            if (!this.ctx.vivo()) return;
            this.decirSuelto({ voz: 'zoe', texto: '¡Ya tenemos la esencia! Ahora hay que guardarla en un recipiente.' });
            var recs = this.v.recip.map(function (t, i) {
                var c = scene.pieza(function (g) { if (t === 'frasco') Arte.frasco(g, { nivel: 0 }); else if (t === 'bolsa') Arte.bolsa(g); else Arte.caja(g); }, m.fl[i], -80, u * 1.3, 12);
                c.tipo = t; c.rad = 72 * u; c.prof = 12; c.casa = { x: m.fl[i], y: m.ty - 6 * u };
                scene.tweens.add({ targets: c, y: c.casa.y, duration: 600, delay: 150 * i, ease: 'Bounce.easeOut' });
                deco.push(c); return c;
            });
            await U.esperar(this, 1400);
            if (!this.ctx.vivo()) return;
            var bueno = recs.filter(function (c) { return c.tipo === 'frasco'; })[0];
            var fp = { x: cc.x + s * 100 * u, y: cc.y + 18 * u }, aqui = { x: cc.x + s * 60 * u, y: cc.y + 10 * u };
            this.decirSuelto({ voz: 'zeus', texto: modo === 'arrastrar' ? '¡Lleva al vaso el recipiente donde se guarda un líquido con aroma!' : '¡Toca el recipiente donde se guarda un líquido con aroma!' });
            async function elegido(o) {
                scene.ctx.quitarMano();
                recs.forEach(function (r) { if (r !== o) scene.quitar(r); });
                o.setDepth(20);
                await U.tween(scene, { targets: o, x: fp.x, y: fp.y, scale: u * 1.3, duration: 450, ease: 'Sine.easeInOut' });
                S.cristal();
                var g = scene.add.graphics().setDepth(19);
                scene.copaC.setDepth(18);
                await U.tween(scene, { targets: scene.copaC, angle: 40 * s, duration: 450, ease: 'Sine.easeInOut' });
                S.vierte();
                var th = 40 * s * Math.PI / 180, lx = s * 28 * cs, ly = -34 * cs;
                var lip = { x: cc.x + lx * Math.cos(th) - ly * Math.sin(th), y: cc.y + lx * Math.sin(th) + ly * Math.cos(th) }, boca = { x: fp.x, y: fp.y - 30 * u * 1.3 };
                var Lq = { v: 0 };
                await U.tween(scene, {
                    targets: Lq, v: 1, duration: 1500, ease: 'Linear', onUpdate: function () {
                        g.clear(); g.lineStyle(6 * u, pal.esencia, 0.9); g.lineBetween(lip.x, lip.y, boca.x, boca.y);
                        E.nivel = 0.7 * (1 - Lq.v); scene.dibujarCopa(); o.g.clear(); Arte.frasco(o.g, { nivel: 0.8 * Lq.v, color: pal.esencia });
                    }
                });
                g.destroy();
                await U.tween(scene, { targets: scene.copaC, angle: 0, duration: 400, ease: 'Sine.easeInOut' });
                return true;
            }
            if (modo === 'arrastrar') {
                this.fijarPaso('frasco', function () { return bueno.hecho ? null : { desde: { x: bueno.x, y: bueno.y }, hasta: aqui }; });
                await this.arrastrarA(recs, [{ x: aqui.x, y: aqui.y, r: 160 * u }], function (o) { return o.tipo === 'frasco' ? elegido(o) : (scene.negar(o, FRASE_RECIP[o.tipo]), false); }, 1);
            } else {
                var obj = recs.map(function (c) { return { x: c.x, y: c.y, r: 75 * u, c: c, bueno: c.tipo === 'frasco' }; });
                this.fijarPaso('frasco', function () { return { desde: { x: bueno.x, y: bueno.y }, hasta: { x: bueno.x, y: bueno.y } }; });
                await this.elegir(obj, function (d) { return d.c.tipo === 'frasco' ? elegido(d.c) : (scene.negar(d.c, FRASE_RECIP[d.c.tipo]), false); });
            }
            if (!this.ctx.vivo()) return;
            // El tapón rociador.
            var punta = { x: fp.x, y: fp.y - 35 * u * 1.3 };
            function ponerTapa() {
                bueno.g.clear(); Arte.frasco(bueno.g, { nivel: 0.8, color: pal.esencia, tapa: true });
                S.tapon(); scene.brillo(fp.x, fp.y - 20 * u, 70 * u);
                scene.tweens.add({ targets: bueno, scale: u * 1.45, duration: 150, yoyo: true });
            }
            var cap = this.pieza(function (g) { Arte.rociador(g); }, modo === 'rociador' ? m.fl[1] : punta.x, modo === 'rociador' ? m.ty - 6 * u : punta.y - 160 * u, 0.01, 21);
            this.aparecer(cap, u * 1.4, 0);
            if (modo === 'rociador') {
                this.decirSuelto({ voz: 'zeus', texto: '¡Ahora ponle el rociador al frasco!' });
                cap.rad = 72 * u; cap.prof = 21; cap.casa = { x: cap.x, y: cap.y };
                this.fijarPaso('rociador', function () { return cap.hecho ? null : { desde: { x: cap.x, y: cap.y }, hasta: punta }; });
                await U.esperar(this, 500);
                await this.soltarEn([cap], punta, 130 * u, function (c) {
                    return U.tween(scene, { targets: c, x: punta.x, y: punta.y, duration: 250, ease: 'Sine.easeOut' }).then(function () { ponerTapa(); c.destroy(); });
                });
            } else {
                await U.tween(this, { targets: cap, y: punta.y, duration: 600, ease: 'Bounce.easeOut' });
                ponerTapa(); cap.destroy();
            }
            deco.push(bueno);
            await U.esperar(this, 900);
        },

        /* ── 4 · HIPÓTESIS: dos pistas, cinco tarjetas, escáner ────── */

        hipotesis: async function () {
            var scene = this, m = this.m(), u = m.u, v = this.v, pal = v.pal, modo = v.v4, deco = this.deco;
            this.modo = 'hipotesis';
            this.despejar();
            this.paso = '';
            await U.esperar(this, 700);
            // Pizarra con las pistas.
            var bw = Math.min(m.w * 0.62, 640 * u + 160), bh = m.h * 0.27, by = m.h * 0.37;
            var pizarra = this.pieza(function (g) {
                g.fillStyle(0x000000, 0.2); g.fillRoundedRect(-bw / 2 + 4, -bh / 2 + 6, bw, bh, 20);
                g.fillStyle(0x8a5326, 1); g.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 20);
                g.fillStyle(0xfff3dd, 1); g.fillRoundedRect(-bw / 2 + 10, -bh / 2 + 10, bw - 20, bh - 20, 14);
                g.lineStyle(3, 0xd9a05a, 0.6); g.strokeRoundedRect(-bw / 2 + 16, -bh / 2 + 16, bw - 32, bh - 32, 10);
            }, m.w / 2, by, 1, 13);
            pizarra.setAlpha(0); this.tweens.add({ targets: pizarra, alpha: 1, duration: 400 }); deco.push(pizarra);
            var estilo = { fontFamily: 'Fredoka, Arial, sans-serif', fontSize: Math.round(Math.max(14, m.h * 0.026)) + 'px', color: '#5a3a2a', fontStyle: 'bold', stroke: '#ffffff', strokeThickness: 4 };
            var esc = Math.min(1.3, (bh * 0.58) / 90), px = [m.w / 2 - bw * 0.23, m.w / 2 + bw * 0.23], py = by - bh * 0.08;
            var c1 = this.pieza(function (g) { Arte.pistaFrasco(g); }, px[0], py, 0.01, 14), c2 = this.pieza(function (g) { Arte.pistaAroma(g); }, px[1], py, 0.01, 14);
            var ty2 = py + 45 * esc + 18 * u;
            var t1 = this.add.text(px[0], ty2, 'Pista 1', estilo).setOrigin(0.5).setDepth(15).setAlpha(0), t2 = this.add.text(px[1], ty2, 'Pista 2', estilo).setOrigin(0.5).setDepth(15).setAlpha(0);
            this.aparecer(c1, esc, 0); this.aparecer(c2, esc, 200); this.tweens.add({ targets: [t1, t2], alpha: 1, duration: 400, delay: 300 });
            deco.push(c1, c2, t1, t2);
            S.clic();
            await this.ctx.decir({ voz: 'zoe', texto: 'Pista 1: Es un líquido que guardamos en frascos de cristal. Pista 2: Lo usamos para dar un aroma agradable y dulce a nuestra piel o ropa. ¿Qué elemento es?' }, { minMs: 600 });
            if (!this.ctx.vivo()) return;
            // El escáner y las cinco tarjetas.
            var scanY = m.h * 0.58, es = this.pieza(function (g) { Arte.escaner(g); }, m.cx, scanY + 4 * u, 0.01, 11); this.aparecer(es, u * 1.1, 0); deco.push(es);
            var ty = m.ty, xs = [0.18, 0.34, 0.5, 0.66, 0.82];
            var cartas = v.cartas.map(function (id, i) {
                var c = scene.pieza(function (g) { Arte.tarjeta(g, id); }, xs[i] * m.w, -80, u * 1.05, 12);
                c.id = id; c.rad = 70 * u; c.prof = 12; c.casa = { x: xs[i] * m.w, y: ty };
                scene.tweens.add({ targets: c, y: ty, duration: 600, delay: 150 * i, ease: 'Bounce.easeOut' });
                deco.push(c); return c;
            });
            await U.esperar(this, 1100);
            var bueno = cartas.filter(function (c) { return c.id === 'perfume'; })[0];
            this.decirSuelto({ voz: 'zeus', texto: modo === 'escaner' ? '¡Lleva al escáner la tarjeta que cumple las dos pistas!' : '¡Toca la tarjeta que cumple las dos pistas!' });
            var centro = { x: m.cx, y: scanY + 30 * u };
            function no(o) { scene.negar(o, FRASE_NO[o.id] || '¿Cuál es un líquido con aroma en frasco? Revisa las pistas.'); return false; }
            async function exito(o) {
                o.setDepth(41); scene.ctx.quitarMano();
                await U.volarA(scene, o, centro.x, centro.y - 30 * u, 480, u * 1.0, null, 60);
                S.escaner();
                var barra = scene.add.rectangle(centro.x, centro.y - 30 * u, 150 * u, 5 * u, 0x74e0ff, 0.95).setDepth(44);
                scene.tweens.add({ targets: barra, y: centro.y - 90 * u, duration: 500, yoyo: true, repeat: 1, onComplete: function () { barra.destroy(); } });
                await U.esperar(scene, 1700);
                scene.despejar();
                await U.esperar(scene, 500);
                // El frasco de perfume aparece y rocía.
                var fr = scene.pieza(function (g) { Arte.frasco(g, { nivel: 1, color: pal.esencia, tapa: true }); }, m.cx, m.h * 0.64, 0.01, 12);
                S.tada(); scene.presentador('Celebrar', 2000);
                await U.tween(scene, { targets: fr, scale: u * 2.2, duration: 600, ease: 'Back.easeOut' });
                for (var i = 0; i < 3; i++) {
                    S.spray();
                    var nx = fr.x + 20 * u * 2.2, ny = fr.y - 50 * u * 2.2;
                    U.estallido(scene, nx, ny, { n: 12, dist: 150 * u, tex: 'corazon', depth: 45, colores: [pal.petalo, 0xffffff, pal.esencia], ms: 1100, tam: 26 });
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
                await this.arrastrarA(cartas, [{ x: centro.x, y: centro.y - 20 * u, r: 150 * u }], function (o) { return o.id === 'perfume' ? exito(o) : no(o); }, 1);
            } else {
                var obj = cartas.map(function (o) { return { x: o.casa.x, y: o.casa.y, r: 80 * u, o: o, bueno: o.id === 'perfume' }; });
                this.fijarPaso('tocar', function () { return { desde: { x: bueno.casa.x, y: bueno.casa.y }, hasta: { x: bueno.casa.x, y: bueno.casa.y } }; });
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
            ic.setScale(clave === 'frasco' ? 0.3 : 0.34).setPosition(0, clave === 'frasco' ? 2 : 0); c.add(ic);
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
            var nombres = ['Los pétalos', 'La esencia', 'El frasco', 'El perfume'];
            var tEst = Math.max(28, Math.min(38, Math.round(m.h * 0.05))), y0 = 23 + tEst + 10;
            var ph = Math.min(280, Math.max(160, m.h * 0.34)), pw = Math.min(m.w * 0.64, 780), cx = m.w * 0.5, cy = y0 + ph / 2;
            var escMed = Math.min(2.3, ph * 0.2 / 28);
            var panel = this.add.graphics().setDepth(45).setAlpha(0);
            panel.fillStyle(0x5a3a2a, 0.88); panel.fillRoundedRect(cx - pw / 2, cy - ph / 2, pw, ph, 26); panel.lineStyle(5, 0xffd43b, 1); panel.strokeRoundedRect(cx - pw / 2, cy - ph / 2, pw, ph, 26);
            var estilo = { fontFamily: 'Fredoka, Arial, sans-serif', fontSize: Math.round(Math.max(16, m.h * 0.028)) + 'px', color: '#ffffff', fontStyle: 'bold', stroke: '#3a2412', strokeThickness: 5 };
            var titulo = this.add.text(cx, y0 + ph * 0.14, '¡Mi taller de perfumes!', Object.assign({}, estilo, { fontSize: Math.round(Math.max(22, m.h * 0.045)) + 'px', color: '#ffe066' })).setOrigin(0.5).setDepth(51).setAlpha(0);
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
            await this.ctx.decir({ voz: 'zoe', texto: '¡Mira tu álbum! Recogiste pétalos, sacaste la esencia, la guardaste en un frasco y descubriste el perfume.' });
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
            var scene = this, m = this.m(), ctx = this.ctx, t = ctx.textos || {}, u = m.u, E = this.E, pal = this.v.pal;
            this.modo = 'demo';
            E.tipo = 'cuenco'; E.p = 0; E.k = 0; E.f = 0; this.aplicarEstacion(); this.dibujarEstacion();
            var pet = this.pieza(function (g) { Arte.petalo(g, pal.petalo); }, m.fl[1], m.ty, u * 1.8, 12);
            var limpiar = function () { ctx.quitarMano(); scene.quitar(pet); E.p = 0; scene.dibujarEstacion(); scene.modo = ''; };
            this.decirSuelto({ voz: 'zoe', texto: t.demostracion || '¡Mira! Recojo pétalos y los llevo al cuenco.' });
            await U.esperar(this, 500);
            if (!ctx.vivo() || !ctx.enDemo()) return limpiar();
            var dest = { x: m.st.x, y: m.st.y };
            await ctx.mano({ punto: { x: pet.x, y: pet.y }, holdMs: 300, arrastre: { dx: dest.x - pet.x, dy: dest.y - pet.y, durMs: 1100, soltarEnDestino: true }, onDuranteArrastre: function () { scene.tweens.add({ targets: pet, x: dest.x, y: dest.y, scale: u * 0.6, duration: 1100, ease: 'Sine.easeInOut' }); } });
            if (ctx.vivo() && ctx.enDemo()) {
                S.petalo(); E.p = 0.3; scene.dibujarEstacion(); scene.brillo(dest.x, dest.y, 70 * u);
                await ctx.decir({ voz: 'zoe', texto: t.demostracionAcierto || '¡Así empieza la esencia!' }, { minMs: 700 });
            }
            if (ctx.vivo() && ctx.enDemo()) await ctx.decir({ voz: 'zoe', texto: t.demostracionFin || '¡Ahora te toca a ti!' }, { minMs: 900 });
            limpiar();
            await U.esperar(this, 400);
        },

        jugar: async function () {
            var pasos = [
                { f: 'petalos', icono: 'petalos', frase: { voz: 'zeus', texto: '¡Qué bonitos pétalos! Ya tenemos con qué hacer la esencia.' } },
                { f: 'esencia', icono: 'esencia', frase: { voz: 'zoe', texto: '¡Sacaste el líquido de los pétalos! Eso es la esencia.' } },
                { f: 'frasco', icono: 'frasco', frase: { voz: 'zeus', texto: '¡La esencia quedó guardada en un frasco de cristal!' } },
                { f: 'hipotesis', icono: 'perfume', frase: { voz: 'zoe', texto: '¡Excelente! Descubriste el perfume.' } }
            ];
            this.decirSuelto((this.reto && this.reto.presentacion) || { voz: 'zoe', texto: '¡El taller necesita una esencia con aroma!' });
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
            S.fiesta(); global.setTimeout(function () { if (scene.sys && scene.sys.isActive()) S.musica(); }, 1500);
            this.ctx.decir({ voz: 'zoe', texto: '¡Excelente! Descubriste el perfume: es un líquido con aroma que guardamos en un frasco.' });
            var cols = [[pal.petalo, 0xffd43b], [0xffffff, pal.esencia], [0x69db7c, 0xffd43b], [0xcc5de8, 0xff8787]];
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
            L().titulo(this, '¡Perfumista experto!', { y: m.h - 46, x: (m.w - 140) / 2, ancho: m.w - 190 });
            await U.esperar(this, 4200);
            S.parar();
            this.bailarines.forEach(function (b) { if (b.pj) b.pj.visible(false); });
        },

        estado: function () {
            var obj = null;
            try { obj = this.objetivoFn ? this.objetivoFn() : null; } catch (e) { obj = null; }
            var E = this.E || {};
            return { modo: this.modo, paso: this.paso || '', objetivo: obj, entrada: this.diagEntrada, lado: this.v.lado, v1: this.v.v1, v2: this.v.v2, v3: this.v.v3, v4: this.v.v4, recip: this.v.recip, nivel: E.nivel, aciertos: this.aciertos };
        }
    };

    global.PedniaTaller = B.crearMotor({ id: 'taller', fondo: '#ffeaf1', extras: true, escena: escena });
})(typeof window !== 'undefined' ? window : this);
