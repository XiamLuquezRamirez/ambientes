/**
 * PedniaPanaderia — «La panadería del aroma» (El objeto de aroma dulce, 3-4 años).
 *
 * El niño hornea un pastel y lo encuentra con la NARIZ:
 *   1 Amasar     arrastra los ingredientes al bol y amasa frotando (rodillo o cuchara).
 *   2 Hornear    mete la bandeja al horno y gira tres perillas: sale el aroma dulce.
 *   3 Aroma      una nariz grande sigue las nubecitas de aroma hasta la campana del pastel (las otras huelen a pan, queso, tomate).
 *   4 Decorar    adorna el pastel y lo reparte a tres animalitos clientes.
 * Cada partida sortea el pastel, los ingredientes, la paleta, el lado del horno, los clientes y las herramientas.
 * Sin castigo: todo toque responde. Parámetros de prueba: ?pastel=&lado=&v1=&clientes=&slot=&pal=
 */
(function (global) {
    'use strict';

    var B = global.PedniaParejaBase;
    var U = B.util;
    var Arte = global.PedniaPanaderiaArte;
    var S = global.PedniaPanaderiaSonido;
    var L = function () { return global.PedniaLab; };
    var A = function () { return global.PedniaArte; };

    function lim(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function azar(l) { return l[Math.floor(Math.random() * l.length)]; }
    function barajar(l) { return U.mezclar(l); }
    function dist(a, b) { return Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y)); }

    var COLOR_MASA = { harina: 0xfff6dd, huevo: 0xffe9a8, azucar: 0xffffff, mantequilla: 0xffe066, leche: 0xf1f9ff };
    var HORNO = { sx: [-52, -18, 18, 52], sy: -74, puertaY: 27 };   // perillas y centro de la puerta (unidades del horno)

    var escena = {
        create: function () {
            var scene = this, Q = {};
            try { var qs = new URLSearchParams(global.location.search); ['pastel', 'lado', 'v1', 'v2', 'v3', 'v4', 'clientes', 'slot', 'pal'].forEach(function (k) { if (qs.get(k) !== null) Q[k] = qs.get(k); }); } catch (e) { /* sin parámetros */ }
            this.Q = Q;
            var tipos = Object.keys(Arte.PASTELES);
            var cli = Q.clientes ? Q.clientes.split(',') : barajar(Arte.ANIMALES.map(function (a) { return a.id; })).slice(0, 3);
            var nod = barajar(Arte.NO_DULCES);
            this.v = {
                pal: Arte.PALETAS.filter(function (p) { return p.id === Q.pal; })[0] || azar(Arte.PALETAS),
                lado: Q.lado === 'der' || Q.lado === 'izq' ? Q.lado : azar(['izq', 'der']),
                pastel: Arte.PASTELES[Q.pastel] ? Q.pastel : azar(tipos),
                ing: barajar(Arte.INGREDIENTES).slice(0, 3),
                v1: ['frotar', 'batir', 'pisar'].indexOf(Q.v1) >= 0 ? Q.v1 : azar(['frotar', 'batir', 'pisar']),
                v2: ['perillas', 'fosforo', 'soplar'].indexOf(Q.v2) >= 0 ? Q.v2 : azar(['perillas', 'fosforo', 'soplar']),
                v3: ['rastro', 'burbujas', 'campanas'].indexOf(Q.v3) >= 0 ? Q.v3 : azar(['rastro', 'burbujas', 'campanas']),
                v4: ['rebanadas', 'velas'].indexOf(Q.v4) >= 0 ? Q.v4 : azar(['rebanadas', 'velas']),
                clientes: cli, noDulces: nod.slice(0, 2),
                adornos: barajar(['crema', 'fresa', 'chispas', 'cereza', 'estrellas', 'merengue']).slice(0, 3),
                slot: Q.slot !== undefined ? lim(+Q.slot, 0, 2) : Math.floor(Math.random() * 3),
                asoma: barajar(Arte.ANIMALES.map(function (a) { return a.id; }))
            };
            this.modo = ''; this.paso = ''; this.objetivoFn = null; this.slots = []; this.medallas = []; this.bailarines = []; this.aciertos = 0;
            this.tick = null; this.puffs = []; this.motas = []; this.luz = 0;
            this.fondo = this.add.image(0, 0, Arte.fondo(this, this.scale.width, this.scale.height, this.v)).setOrigin(0).setDepth(0);
            this.flash = this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0xffffff, 0).setOrigin(0).setDepth(35);
            for (var q = 0; q < 4; q++) {
                var sl = this.add.container(0, 0).setDepth(34), sg = this.add.graphics();
                sg.fillStyle(0x3a2412, 0.5); sg.fillCircle(0, 0, 28); sg.lineStyle(3, 0xffffff, 0.5); sg.strokeCircle(0, 0, 28);
                sl.add(sg); sl.lleno = false; this.slots.push(sl);
            }
            S.iniciar();
            this.crearAmbiente();
            this.crearHorno();
            function ocultar() { scene.bailarines.forEach(function (b) { if (b.pj) b.pj.visible(false); }); }
            this.events.once('shutdown', function () { S.parar(); ocultar(); });
            this.events.once('destroy', function () { S.parar(); ocultar(); });
            // Diagnóstico de entrada (estado().entrada).
            var diag = this.diagEntrada = { down: 0, fuera: 0, up: 0, upFuera: 0, mov: 0 };
            this.input.on('pointerdown', function () { diag.down += 1; }); this.input.on('pointerdownoutside', function () { diag.fuera += 1; });
            this.input.on('pointerup', function () { diag.up += 1; }); this.input.on('pointerupoutside', function () { diag.upFuera += 1; });
            this.input.on('pointermove', function () { diag.mov += 1; });
            this.ubicar();
            this.scale.on('resize', function () { scene.ubicar(); });
        },

        m: function () {
            var w = this.scale.width, h = this.scale.height, G = Arte.geometria(w, h), u = G.u, izq = this.v.lado === 'izq';
            var eh = u, eb = u * 1.1, ei = u * 1.05;
            return {
                w: w, h: h, u: u, mesaY: G.mesaY, G: G, cx: w * 0.5,
                eh: eh, ox: (izq ? 0.115 : 0.885) * w, oy: G.mesaY - 112 * eh,
                bol: { x: w * 0.5, y: G.mesaY - 84 * eb, e: eb },
                ixs: (izq ? [0.66, 0.77, 0.88] : [0.12, 0.23, 0.34]).map(function (f) { return f * w; }),
                iy: G.mesaY - 44 * ei, ei: ei,
                cloches: [0.32, 0.5, 0.68].map(function (f) { return f * w; }), cy: G.mesaY - 56 * u * 1.15, ec: u * 1.15
            };
        },

        ubicar: function () {
            var m = this.m(), w = m.w, h = m.h, u = m.u, old = this.fondo.texture.key;
            var nueva = Arte.fondo(this, Math.round(w), Math.round(h), this.v);
            if (nueva !== old) { this.fondo.setTexture(nueva); if (this.textures.exists(old)) this.textures.remove(old); }
            this.fondo.setDisplaySize(w, h);
            this.flash.setSize(w, h);
            var tEst = Math.max(28, Math.min(38, Math.round(h * 0.05))), gap = Math.max(62, 66 * u), sy = 23 + tEst + 12 + 30, scene = this;
            this.slots.forEach(function (sl, i) { sl.setPosition(w / 2 + (i - 1.5) * gap, sy); });
            this.medallas.forEach(function (md, i) { if (md && scene.slots[i].lleno) md.setPosition(scene.slots[i].x, scene.slots[i].y); });
            if (this.horno) this.horno.setPosition(m.ox, m.oy).setScale(m.eh);
            if (this.lamparas) this.lamparas.forEach(function (l, i) { l.setPosition(w * (i ? 0.64 : 0.36), 0).setScale(u * 1.1); });
        },

        /* ── Ambiente vivo: lámparas, motas de harina y animalito en la ventana ───── */

        crearAmbiente: function () {
            var scene = this, m = this.m(), v = this.v;
            this.lamparas = [0, 1].map(function (i) {
                var c = Arte.pieza(scene, function (g) { Arte.lampara(g); }, 3);
                scene.tweens.add({ targets: c, angle: { from: -3.5, to: 3.5 }, duration: 2200 + i * 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
                return c;
            });
            for (var i = 0; i < 14; i++) {
                var mo = this.add.circle(Math.random() * m.w, Math.random() * m.mesaY, 2 + Math.random() * 2.5, 0xffffff, 0.45).setDepth(4);
                mo.fx = Math.random() * 6; mo.vy = 4 + Math.random() * 8;
                this.motas.push(mo);
            }
            // Un animalito se asoma por la ventana cada tanto (cambia de animal).
            var vx = (v.lado === 'izq' ? 0.7 : 0.3) * m.w, vy = m.h * 0.16, vh = m.h * 0.27, k = 0;
            var asomar = function () {
                if (!scene.sys || !scene.sys.isActive()) return;
                var mm = scene.m(), g = scene.add.container(vx + (Math.random() - 0.5) * mm.w * 0.08, vy + vh * 0.95).setDepth(2).setAlpha(0).setScale(mm.u * 0.9);
                var gg = scene.add.graphics(); Arte.animal(gg, v.asoma[k++ % v.asoma.length], false); g.add(gg);
                scene.tweens.add({ targets: g, y: vy + vh * 0.62, alpha: 1, duration: 600, ease: 'Back.easeOut', yoyo: true, hold: 2300, onYoyo: function () { scene.tweens.add({ targets: g, alpha: 0, duration: 500 }); }, onComplete: function () { g.destroy(); } });
                scene.time.delayedCall(5200 + Math.random() * 2500, asomar);
            };
            this.time.delayedCall(2500, asomar);
        },

        crearHorno: function () {
            var scene = this, m = this.m(), pal = this.v.pal;
            this.horno = this.add.container(m.ox, m.oy).setDepth(6).setScale(m.eh);
            var cuerpo = this.add.graphics(); Arte.horno(cuerpo, pal);
            this.hornoLuz = this.add.image(0, 27, Arte.glow(this, 'pn_glow_horno', 'rgba(255,170,60,A)')).setDisplaySize(260, 260).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
            this.puerta = this.add.graphics();
            this.horno.add([cuerpo, this.puerta, this.hornoLuz]);
            this.estPuerta = { ab: 0, brillo: 0 };
            Arte.puertaHorno(this.puerta, 0, 0);
            this.perillas = HORNO.sx.map(function (x) { var c = scene.add.circle(x, HORNO.sy, 8, 0xffe066, 0).setStrokeStyle(0); scene.horno.add(c); return c; });
        },

        /** Redibuja la puerta del horno si cambió (la abre/cierra y le da brillo). */
        pintarPuerta: function () {
            var e = this.estPuerta;
            if (e.ult && e.ult.ab === e.ab && e.ult.brillo === e.brillo) return;
            Arte.puertaHorno(this.puerta, e.ab, e.brillo);
            this.hornoLuz.setAlpha(e.brillo * 0.6);
            e.ult = { ab: e.ab, brillo: e.brillo };
        },

        update: function (time, delta) {
            var dt = Math.min(delta || 16, 50) / 1000, s = time / 1000, m = this.m();
            this.motas.forEach(function (mo) {
                mo.y -= mo.vy * dt; mo.x += Math.sin(s * 0.7 + mo.fx) * 6 * dt;
                if (mo.y < 0) { mo.y = m.mesaY; mo.x = Math.random() * m.w; }
            });
            this.pintarPuerta();
            this.moverPuffs(dt);
            if (this.tick) this.tick(dt, s);
            this.bailarines.forEach(function (b) { if (b.pj) b.pj.ubicar(b.x * m.w, b.y * m.h - b.alto / 2); });
        },

        /* ── Nubecitas de aroma (con atracción opcional hacia la nariz) ──────── */

        puff: function (x, y, color, o) {
            o = o || {};
            if (this.puffs.length > 46) return;
            var s = this.add.image(x, y, A().textura(this, 'humo', 64)).setTint(color).setDepth(o.depth || 30).setAlpha(0);
            var t = (o.tam || 34) * (0.7 + Math.random() * 0.6) * this.m().u;
            s.setDisplaySize(t, t);
            this.puffs.push({ s: s, x: x, y: y, vx: (Math.random() - 0.5) * 30 * this.m().u, vy: -(o.vy || 55) * this.m().u, edad: 0, vida: o.vida || 2.6, fase: Math.random() * 6, aroma: !!o.aroma, t: t });
        },

        moverPuffs: function (dt) {
            var nariz = this.nariz, u = this.m().u, scene = this;
            this.puffs = this.puffs.filter(function (p) {
                p.edad += dt;
                if (p.edad >= p.vida || !p.s.active) { if (p.s.active) p.s.destroy(); return false; }
                var k = p.edad / p.vida;
                p.vx += Math.sin(p.edad * 2.2 + p.fase) * 28 * u * dt;
                if (nariz && p.aroma && nariz.visible) {
                    var d = dist(p, nariz.cont), near = 260 * u;
                    if (d < near) { var f = (1 - d / near) * 260 * u * dt; p.vx += (nariz.cont.x - p.x) / (d + 1) * f; p.vy += (nariz.cont.y - p.y) / (d + 1) * f; }
                    if (d < 40 * u) { p.edad = p.vida; }
                }
                p.x += p.vx * dt; p.y += p.vy * dt;
                p.s.setPosition(p.x, p.y).setAlpha(Math.sin(Math.min(1, k * 1.15) * Math.PI) * 0.8).setDisplaySize(p.t * (1 + k * 0.8), p.t * (1 + k * 0.8));
                return true;
            });
            void scene;
        },

        /* ── Piezas básicas ──────────────────────────────────────── */

        pista: function (ms, fn) { return U.crearPista(this, ms, fn); },
        fijarPaso: function (nombre, objetivo) { this.paso = nombre || ''; this.objetivoFn = objetivo || null; },
        decirSuelto: function (linea) { var p = this.ctx.decir(linea, { minMs: 300 }); if (p && p.catch) p.catch(function () {}); },
        presentador: function (clip, ms) { var ex = this.extras; if (ex && ex.reaccion) ex.reaccion(clip, ms || 1600); },
        brillo: function (x, y, r) {
            var g = this.add.image(x, y, Arte.glow(this, 'pn_glow', 'rgba(255,240,150,A)')).setDisplaySize(r * 2, r * 2).setBlendMode(Phaser.BlendModes.ADD).setDepth(39).setAlpha(0);
            this.tweens.add({ targets: g, alpha: { from: 0.9, to: 0 }, scale: g.scale * 1.5, duration: 450, onComplete: function () { g.destroy(); } });
        },
        toqueLibre: function (p) { this.brillo(p.x, p.y, 34 * this.m().u); U.sfx('toc'); },
        corazones: function (x, y, n) { U.estallido(this, x, y, { n: n || 6, dist: 90, tex: 'corazon', depth: 45, ms: 1100, tam: 30 }); },
        polvo: function (x, y, n, col) { for (var i = 0; i < (n || 4); i++) this.puff(x + (Math.random() - 0.5) * 30, y, col || 0xffffff, { tam: 26, vida: 1.1, vy: 40, depth: 42 }); },
        pieza: function (fn, x, y, esc, prof) { var c = Arte.pieza(this, fn, prof || 12); c.setPosition(x, y).setScale(esc); return c; },

        /**
         * Arrastra cada pieza de `objs` hasta `destino` (a menos de `radio`). `alColocar(obj)` puede devolver una promesa.
         * Soltada lejos, vuelve a su casa. Resuelve cuando todas se colocaron. opc.volver: vuelven a casa tras colocarse.
         */
        soltarEn: function (objs, destino, radio, alColocar, opc) {
            var scene = this, u = this.m().u; opc = opc || {};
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
                    objs.forEach(function (q) { if (q.hecho) return; var d = dist(p, q); if (d < (q.rad || 70 * u) && d < d0) { d0 = d; o = q; } });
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
                        o.hecho = true; hechos += 1;
                        Promise.resolve(alColocar(o, hechos)).then(function () {
                            if (opc.volver) { o.hecho = false; o.setDepth(o.prof || 12); scene.tweens.add({ targets: o, x: o.casa.x, y: o.casa.y, duration: 380, ease: 'Back.easeOut' }); }
                            if (hechos >= objs.length) fin();
                        });
                    } else scene.tweens.add({ targets: o, x: o.casa.x, y: o.casa.y, duration: 380, ease: 'Back.easeOut', onComplete: function () { o.setDepth(o.prof || 12); } });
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

        /* ── 1 · AMASAR ─────────────────────────────────────────────
         * Los tres ingredientes (sorteados) se arrastran al bol; después se amasa frotando con rodillo o cuchara. */

        construirBol: function () {
            var m = this.m(), b = m.bol;
            var cont = this.add.container(b.x, b.y).setDepth(10).setScale(b.e);
            var g = this.add.graphics(); Arte.bol(g);
            var ma = this.add.graphics().setPosition(0, -6); ma.setVisible(false);
            cont.add([g, ma]); cont.masaG = ma; cont.e = b.e; cont.k = 0; cont.masaCol = 0xf7e3b5;
            return cont;
        },

        amasar: async function () {
            var scene = this, m = this.m(), u = m.u, v = this.v;
            this.decirSuelto({ voz: 'zoe', texto: '¡Vamos a hacer la masa! Pon todo en el bol.' });
            var bol = this.bol = this.construirBol();
            bol.setAlpha(0); this.tweens.add({ targets: bol, alpha: 1, duration: 350 });
            var objs = v.ing.map(function (id, i) {
                var c = scene.pieza(function (g) { Arte.ingrediente(g, id); }, m.ixs[i], m.iy, m.ei * 0.01, 12);
                c.id = id; c.rad = 62 * u; c.prof = 12; c.casa = { x: m.ixs[i], y: m.iy };
                scene.tweens.add({ targets: c, scale: m.ei, duration: 450, delay: 120 * i, ease: 'Back.easeOut' });
                return c;
            });
            var destino = { x: bol.x, y: bol.y - 20 * u };
            this.modo = 'amasar'; this.fijarPaso('ingredientes', function () { var o = objs.filter(function (q) { return !q.hecho; })[0]; return o ? { desde: { x: o.x, y: o.y }, hasta: destino } : null; });
            await U.esperar(this, 500);
            await this.soltarEn(objs, destino, 120 * u, function (o, n) {
                S.plop(); if (o.id === 'harina' || o.id === 'azucar') S.polvo();
                scene.polvo(destino.x, destino.y - 10 * u, 5, o.id === 'harina' ? 0xffffff : 0xfff0f6);
                bol.k = 0.35 + n * 0.22; bol.masaCol = COLOR_MASA[o.id]; bol.masaG.setVisible(true); bol.masaG.clear(); Arte.masa(bol.masaG, bol.k, bol.masaCol);
                scene.tweens.add({ targets: bol, scaleY: bol.scaleY * 0.92, duration: 90, yoyo: true });
                scene.decirSuelto({ voz: 'zoe', texto: n >= 3 ? '¡Ya está todo!' : (n === 1 ? '¡Muy bien!' : '¡Sigue así!') });
                return U.tween(scene, { targets: o, x: destino.x, y: destino.y, scale: m.ei * 0.3, alpha: 0, duration: 260, ease: 'Quad.easeIn' }).then(function () { o.destroy(); });
            });
            if (!this.ctx.vivo()) return;
            await this.faseMasa(bol);
            bol.setScale(bol.e); S.mmm(); this.corazones(bol.x, bol.y - 40 * u, 5);
            await U.esperar(this, 500);
        },

        /** Segunda parte de la masa: se sortea el gesto (rodillo | cuchara en círculos | aplastar con los dedos). */
        faseMasa: async function (bol) {
            var scene = this, u = this.m().u, modo = this.v.v1;
            function crece(k) { bol.k = 0.9 + k * 0.7; bol.masaG.clear(); Arte.masa(bol.masaG, bol.k, bol.masaCol); }
            if (modo === 'pisar') {
                this.decirSuelto({ voz: 'zeus', texto: '¡Ahora aplasta la masa con tus dedos!' });
                var obj = [{ x: bol.x, y: bol.y - 20 * u, r: 130 * u }];
                this.fijarPaso('amasar', function () { return { desde: obj[0], hasta: obj[0] }; });
                await this.tocar(obj, 8, function (o, n, p) {
                    S.amasar(); scene.polvo(p.x, p.y, 2, 0xffffff); crece(n / 8); scene.brillo(p.x, p.y, 36 * u);
                    scene.tweens.add({ targets: bol, scaleY: bol.e * 0.86, scaleX: bol.e * 1.06, duration: 90, yoyo: true });
                }, 500);
                return;
            }
            var cuchara = modo === 'batir';
            if (cuchara) this.decirSuelto({ voz: 'zeus', texto: '¡Ahora bate la masa en círculos con la cuchara!' });
            else this.decirSuelto({ voz: 'zeus', texto: '¡Ahora amasa con el rodillo!' });
            var herr = Arte.pieza(this, function (g) {
                if (cuchara) { g.fillStyle(0xc98a4a, 1); g.fillRoundedRect(-6, -10, 12, 90, 5); g.fillEllipse(0, -22, 40, 52); g.fillStyle(0xe0a965, 1); g.fillEllipse(-4, -26, 18, 30); }
                else { g.fillStyle(0xc98a4a, 1); g.fillRoundedRect(-62, -14, 124, 28, 12); g.fillStyle(0xe0a965, 1); g.fillRoundedRect(-60, -12, 120, 9, 6); g.fillStyle(0x8a5326, 1); g.fillRoundedRect(-78, -7, 26, 14, 6); g.fillRoundedRect(52, -7, 26, 14, 6); }
            }, 41);
            herr.setPosition(bol.x, bol.y - 70 * u).setScale(u * 1.1).setAlpha(0);
            this.tweens.add({ targets: herr, alpha: 1, y: bol.y - 40 * u, duration: 350 });
            if (cuchara) {
                var c = { x: bol.x, y: bol.y - 22 * bol.e }, radio = 75 * bol.e;
                this.fijarPaso('amasar', function () { return { desde: { x: c.x - radio, y: c.y }, hasta: { x: c.x + radio, y: c.y } }; });
                await this.girar(c, radio, 5 * Math.PI * 2 * 0.7, function (k, p, tramo) {
                    herr.setPosition(p.x, p.y - 14 * u).setAngle(Math.sin(k * 30) * 14); crece(k);
                    if (tramo) { S.amasar(); scene.polvo(p.x, p.y, 1, 0xffffff); }
                });
            } else {
                var zona = { x: bol.x - 110 * bol.e, y: bol.y - 60 * bol.e, w: 220 * bol.e, h: 90 * bol.e };
                this.fijarPaso('amasar', function () { return { desde: { x: zona.x + zona.w * 0.25, y: zona.y + zona.h / 2 }, hasta: { x: zona.x + zona.w * 0.75, y: zona.y + zona.h / 2 } }; });
                await this.frotar(zona, 760 * u, function (k, p, tramo) {
                    herr.setPosition(p.x, p.y - 14 * u); crece(k);
                    if (tramo) { S.amasar(); scene.polvo(p.x, p.y, 1, 0xffffff); bol.setScale(bol.e * (1 + 0.02 * Math.sin(k * 40)), bol.e * (1 - 0.03 * Math.abs(Math.sin(k * 40)))); }
                });
            }
            this.tweens.add({ targets: herr, alpha: 0, duration: 250, onComplete: function () { herr.destroy(); } });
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

        /* ── 2 · HORNEAR ────────────────────────────────────────── */

        hornear: async function () {
            var scene = this, m = this.m(), u = m.u, v = this.v, bol = this.bol, e = this.estPuerta;
            this.modo = 'hornear';
            this.decirSuelto({ voz: 'zeus', texto: '¡A hornear! Lleva la bandeja al horno.' });
            // La masa se vuelve pastel crudo sobre la bandeja.
            var et = u * 1.15, ty = m.mesaY - 18 * et;
            var bandeja = this.pieza(function (g) { Arte.bandeja(g); }, m.cx, ty, 0.01, 12);
            var pastel = Arte.pieza(this, function (g) { Arte.pastel(g, v.pastel); }, 12); pastel.setPosition(0, -34).setScale(0.9);
            bandeja.add(pastel); bandeja.rad = 95 * u; bandeja.prof = 12; bandeja.casa = { x: m.cx, y: ty };
            bandeja.setAlpha(0);
            S.polvo();
            this.tweens.add({ targets: bol, alpha: 0, scale: bol.e * 0.4, duration: 400, onComplete: function () { bol.destroy(); } });
            this.tweens.add({ targets: bandeja, scale: et, alpha: 1, duration: 500, ease: 'Back.easeOut' });
            await U.esperar(this, 500);
            // Se abre la puerta del horno.
            S.perilla(); await U.tween(this, { targets: e, ab: 1, duration: 500, ease: 'Sine.easeOut' });
            var destino = { x: m.ox, y: m.oy + HORNO.puertaY * m.eh };
            this.fijarPaso('bandeja', function () { return bandeja.hecho ? null : { desde: { x: bandeja.x, y: bandeja.y }, hasta: destino }; });
            await this.soltarEn([bandeja], destino, 130 * u, function () {
                scene.tweens.add({ targets: bandeja, x: destino.x, y: destino.y, scale: et * 0.3, alpha: 0, duration: 380, ease: 'Quad.easeIn' });
                S.plop();
                return U.tween(scene, { targets: e, ab: 0, duration: 450, ease: 'Sine.easeIn' }).then(function () { S.perilla(); });
            });
            if (!this.ctx.vivo()) return;
            await this.encender();
            if (!this.ctx.vivo()) return;
            // El horno trabaja: vapor, campanita y sale el aroma.
            this.decirSuelto({ voz: 'zeus', texto: '¡Mmm! ¿Qué rico huele?' });
            var chim = { x: m.ox - 19 * m.eh, y: m.oy - 128 * m.eh };
            for (var i = 0; i < 10; i++) { (function (i) { scene.time.delayedCall(i * 220, function () { scene.puff(chim.x, chim.y, i % 2 ? 0xffffff : Arte.PASTELES[v.pastel].aroma, { tam: 40, vida: 2.4, vy: 70, depth: 20 }); }); })(i); }
            S.campanita(); this.presentador('Celebrar', 1800);
            await U.esperar(this, 1500);
            await U.tween(this, { targets: e, ab: 1, brillo: 0.4, duration: 500 });
            this.corazones(m.ox, m.oy - 40 * m.eh, 6);
        },

        /** Encender el horno: se sortea el gesto (3 perillas | arrastrar el fósforo | soplar las brasas con toques). */
        encender: async function () {
            var scene = this, m = this.m(), u = m.u, e = this.estPuerta, modo = this.v.v2;
            var puerta = { x: m.ox, y: m.oy + HORNO.puertaY * m.eh };
            if (modo === 'fosforo') {
                this.decirSuelto({ voz: 'zoe', texto: '¡Enciende el horno! Lleva el fósforo a la puerta.' });
                var fo = this.pieza(function (g) {
                    g.fillStyle(0xc98a4a, 1); g.fillRoundedRect(-4, -10, 8, 70, 3); g.fillStyle(0xe03131, 1); g.fillCircle(0, -14, 10); g.fillStyle(0xffffff, 0.5); g.fillCircle(-3, -17, 3);
                }, m.ixs[0], m.iy, 0.01, 12);
                fo.rad = 70 * u; fo.prof = 12; fo.casa = { x: m.ixs[0], y: m.iy };
                this.tweens.add({ targets: fo, scale: m.ei * 1.1, duration: 400, ease: 'Back.easeOut' });
                this.fijarPaso('fosforo', function () { return fo.hecho ? null : { desde: { x: fo.x, y: fo.y }, hasta: puerta }; });
                await U.esperar(this, 450);
                await this.soltarEn([fo], puerta, 110 * u, function (o) {
                    S.perilla(); scene.brillo(puerta.x, puerta.y, 70 * u);
                    for (var q = 0; q < 4; q++) scene.puff(puerta.x, puerta.y, 0xffb347, { tam: 30, vida: 1.2, vy: 60, depth: 44 });
                    scene.tweens.add({ targets: o, alpha: 0, scale: 0.01, duration: 300, onComplete: function () { o.destroy(); } });
                    return U.tween(scene, { targets: e, brillo: 1, duration: 700 });
                });
                return;
            }
            if (modo === 'soplar') {
                this.decirSuelto({ voz: 'zoe', texto: '¡Aviva el fuego! Toca el horno para abanicar.' });
                var blanco = [{ x: puerta.x, y: puerta.y, r: 100 * u }];
                this.fijarPaso('abanicar', function () { return { desde: blanco[0], hasta: blanco[0] }; });
                e.brillo = 0.15;
                await this.tocar(blanco, 5, function (o, n, p) {
                    S.polvo(); scene.brillo(p.x, p.y, 44 * u);
                    for (var q = 0; q < 2; q++) scene.puff(p.x + (Math.random() - 0.5) * 40, p.y, 0xffffff, { tam: 26, vida: 1, vy: -10, depth: 44 });
                    scene.tweens.add({ targets: scene.horno, angle: 1.6, duration: 70, yoyo: true });
                    scene.tweens.add({ targets: e, brillo: 0.15 + 0.85 * n / 5, duration: 300 });
                }, 600);
                return;
            }
            // Perillas.
            this.decirSuelto({ voz: 'zoe', texto: '¡Toca las perillas para encender el horno!' });
            var obj = HORNO.sx.map(function (x, i) { return { x: m.ox + x * m.eh, y: m.oy + HORNO.sy * m.eh, r: Math.max(36, 30 * u), uno: true, i: i }; });
            this.fijarPaso('perillas', function () { var o = obj.filter(function (q) { return !q.hecho; })[0]; return o ? { desde: { x: o.x, y: o.y }, hasta: { x: o.x, y: o.y } } : null; });
            await this.tocar(obj, 3, function (o, n) {
                S.perilla(); var pr = scene.perillas[o.i]; pr.setFillStyle(0xffe066, 0.95);
                scene.tweens.add({ targets: pr, scale: 2.2, duration: 160, yoyo: true });
                scene.tweens.add({ targets: e, brillo: n / 3, duration: 400 });
                scene.brillo(o.x, o.y, 40 * u);
            }, 600);
        },

        /* ── 3 · SEGUIR EL AROMA ────────────────────────────────── */

        oler: async function () {
            var scene = this, m = this.m(), u = m.u, v = this.v, e = this.estPuerta;
            this.modo = 'aroma';
            var col = Arte.PASTELES[v.pastel].aroma;
            // Tres campanas caen sobre la mesa; una guarda el pastel, las otras guardan algo que no es dulce.
            var items = [null, null, null], nd = v.noDulces.slice();
            for (var i = 0; i < 3; i++) items[i] = i === v.slot ? 'pastel' : nd.pop();
            var cl = items.map(function (it, i) {
                var c = scene.add.container(m.cloches[i], -120).setDepth(14).setScale(m.ec);
                var item = scene.add.container(0, 22).setScale(it === 'pastel' ? 0.6 : 0.75);
                var gi = scene.add.graphics(); if (it === 'pastel') Arte.pastel(gi, v.pastel); else Arte.noDulce(gi, it); item.add(gi);
                var gc = scene.add.graphics(); Arte.campana(gc);
                c.add([item, gc]); c.item = item; c.gc = gc; c.tipo = it; c.dulce = it === 'pastel'; c.px = m.cloches[i]; c.py = m.cy; c.acum = 0; c.rueda = 0;
                scene.tweens.add({ targets: c, y: m.cy, duration: 600, delay: 150 * i, ease: 'Bounce.easeOut' });
                return c;
            });
            this.cloches = cl;
            // El pastel horneado sale del horno y se esconde bajo su campana.
            var dulce = cl[v.slot];
            dulce.item.setAlpha(0);
            var salida = Arte.pieza(this, function (g) { Arte.pastel(g, v.pastel); }, 16); salida.setPosition(m.ox, m.oy + 30 * m.eh).setScale(0.3);
            await U.esperar(this, 900);
            S.polvo();
            await U.tween(this, { targets: salida, scale: m.ec * 0.6, duration: 300 });
            await U.volarA(this, salida, dulce.px, m.cy + 22 * m.ec, 700, m.ec * 0.6, null, 160);
            salida.destroy(); dulce.item.setAlpha(1); S.plop();
            await U.tween(this, { targets: e, ab: 0, brillo: 0, duration: 400 });
            if (!this.ctx.vivo()) return;
            var modo = v.v3;
            if (modo === 'burbujas') await this.olerBurbujas(cl, dulce, col);
            else if (modo === 'campanas') await this.olerCampanas(cl, dulce, col);
            else await this.olerRastro(cl, dulce, col);
            if (!this.ctx.vivo()) return;
            // ¡Encontrado! La campana sube y se ve el pastel.
            var nar = this.nariz;
            S.mmm(); S.campanita();
            this.tweens.add({ targets: dulce, y: dulce.py - 70 * u, alpha: 0, angle: 12, duration: 700, ease: 'Back.easeIn' });
            this.tweens.add({ targets: dulce.item, scale: dulce.item.scale * 1.35, y: dulce.item.y + 8, duration: 500, ease: 'Back.easeOut' });
            for (var j = 0; j < 8; j++) this.puff(dulce.px + (Math.random() - 0.5) * 60 * u, m.cy - 10 * u, col, { tam: 46, vida: 1.8, vy: 90, depth: 44 });
            this.corazones(dulce.px, m.cy - 30 * u, 8);
            if (nar && nar.cont && nar.cont.active) {
                nar.visible = false;
                var cn = nar.cont;
                this.tweens.add({ targets: cn, x: dulce.px, y: m.cy - 90 * u, scale: u * 0.4, alpha: 0, duration: 600, ease: 'Quad.easeIn', onComplete: function () { cn.destroy(); } });
            }
            cl.forEach(function (c) { if (!c.dulce) scene.tweens.add({ targets: c, alpha: 0, y: c.py + 20 * u, duration: 500, delay: 300 }); });
            await U.esperar(this, 1100);
        },

        /** Nariz grande que se arrastra siguiendo el aroma (variante «rastro»). */
        olerRastro: async function (cl, dulce, col) {
            var scene = this, m = this.m(), u = m.u;
            this.decirSuelto({ voz: 'zoe', texto: '¡Mira! Hay un aroma dulce. ¡Sigue el aroma con la nariz!' });
            var cn = Arte.pieza(this, function (g) { Arte.nariz(g); }, 45).setPosition(m.w * 0.5, m.h * 0.3).setScale(0.01);
            var halo = this.add.image(0, 0, Arte.glow(this, 'pn_glow_nariz', 'rgba(255,150,190,A)')).setDisplaySize(240, 240).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.2);
            cn.addAt(halo, 0);
            var nar = this.nariz = { cont: cn, halo: halo, visible: true, tx: m.w * 0.5, ty: m.h * 0.3, k: 0, sniff: 0, siguiendo: false, dentro: 0, ultimoNeutro: -9 };
            this.tweens.add({ targets: cn, scale: u * 0.7, duration: 450, ease: 'Back.easeOut' });
            this.fijarPaso('nariz', function () { return { desde: { x: cn.x, y: cn.y }, hasta: { x: dulce.px, y: m.cy - 10 * u } }; });
            var libre = false, encontrado = false, t0 = this.time.now, ayuda = false, ultPuff = 0, auto = false;
            function abajo(p) { nar.siguiendo = true; nar.tx = p.x; nar.ty = p.y; scene.ctx.quitarMano(); pista.reiniciar(); S.olfato(nar.k); }
            function mueve(p) { if (nar.siguiendo) { nar.tx = p.x; nar.ty = p.y; } }
            function arriba() { nar.siguiendo = false; }
            var pista = this.pista(6000, function (cancelado) {
                return scene.ctx.mano({ punto: { x: cn.x, y: cn.y }, holdMs: 300, cancelado: cancelado, arrastre: { dx: dulce.px - cn.x, dy: (m.cy - 40 * u) - cn.y, durMs: 1800 } });
            });
            pista.reiniciar(3500);
            this.input.on('pointerdown', abajo); this.input.on('pointermove', mueve); this.input.on('pointerup', arriba); this.input.on('pointerupoutside', arriba);
            var terminar;
            var fin = new Promise(function (r) { terminar = r; });
            this.tick = function (dt, s) {
                if (libre || encontrado) return;
                var vivo = scene.ctx.vivo(); if (!vivo) { encontrado = true; terminar(); return; }
                // La nariz sigue al dedo con suavidad.
                cn.x += (nar.tx - cn.x) * Math.min(1, dt * 7); cn.y += (nar.ty - cn.y) * Math.min(1, dt * 7);
                cn.angle = Math.sin(s * 3) * 4;
                var objetivo = { x: dulce.px, y: m.cy - 10 * u }, d = dist(cn, objetivo), k = lim(1 - d / (m.w * 0.42), 0, 1);
                nar.k += (k - nar.k) * Math.min(1, dt * 6);
                halo.setAlpha(0.15 + 0.65 * nar.k).setDisplaySize((200 + 220 * nar.k) * (1 + 0.06 * Math.sin(s * 10)), (200 + 220 * nar.k) * (1 + 0.06 * Math.sin(s * 10)));
                // Aroma dulce que sale de la campana del pastel.
                ultPuff += dt;
                if (ultPuff > 0.28) { ultPuff = 0; scene.puff(dulce.px + (Math.random() - 0.5) * 30 * u, m.cy - 30 * u, col, { aroma: true, tam: 38, vida: 3, vy: 52, depth: 30 }); }
                // Olfateo: más rápido y agudo mientras más cerca.
                nar.sniff -= dt;
                if (nar.sniff <= 0 && (nar.siguiendo || nar.k > 0.55)) { nar.sniff = 0.85 - 0.55 * nar.k; S.olfato(nar.k); cn.setScale(u * 0.7 * 1.08); scene.tweens.add({ targets: cn, scale: u * 0.7, duration: 160 }); }
                // ¿Sobre qué campana está la nariz?
                cl.forEach(function (c) {
                    var dc = dist(cn, { x: c.px, y: c.py - 10 * u }) / (80 * u);
                    if (dc < 1) c.acum += dt; else c.acum = Math.max(0, c.acum - dt * 0.5);
                    if (c.dulce && c.acum >= 0.65 && !encontrado) { encontrado = true; terminar(); }
                    if (!c.dulce && c.acum >= 0.5 && s - nar.ultimoNeutro > 2.2) {
                        nar.ultimoNeutro = s; c.acum = 0; S.neutro();
                        scene.tweens.add({ targets: c, y: c.py - 34 * u, angle: 8, duration: 220, yoyo: true, hold: 700, ease: 'Back.easeOut', onComplete: function () { c.angle = 0; } });
                        scene.puff(c.px, c.py - 20 * u, 0xced4da, { tam: 30, vida: 1.4, vy: 40, depth: 31 });
                        scene.decirSuelto({ voz: 'zoe', texto: '¡Eso huele a otra cosa! Sigue buscando lo dulce.' });
                    }
                });
                // Si pasa mucho tiempo, la nariz se acerca sola al pastel.
                if (!auto && scene.time.now - t0 > 28000) { auto = true; nar.siguiendo = false; nar.tx = objetivo.x; nar.ty = objetivo.y - 10 * u; }
                void ayuda; void libre;
            };
            await fin;
            this.input.off('pointerdown', abajo); this.input.off('pointermove', mueve); this.input.off('pointerup', arriba); this.input.off('pointerupoutside', arriba);
            pista.parar(); this.ctx.quitarMano(); this.tick = null; libre = true;
        },

        /** Nariz pequeña que asoma sobre una campana al olerla. */
        nasito: function (x, y, k) {
            var u = this.m().u, c = Arte.pieza(this, function (g) { Arte.nariz(g); }, 46).setPosition(x, y).setScale(0.01);
            S.olfato(k);
            this.tweens.add({ targets: c, scale: u * 0.42, y: y - 14 * u, duration: 220, ease: 'Back.easeOut', yoyo: true, hold: 450, onComplete: function () { c.destroy(); } });
        },

        /** Variante «campanas»: tocar cada campana para olerla hasta dar con la dulce. */
        olerCampanas: async function (cl, dulce, col) {
            var scene = this, m = this.m(), u = m.u, ultVoz = -9;
            this.decirSuelto({ voz: 'zoe', texto: '¡Mira! Hay un aroma dulce. ¡Toca cada campana para olerla!' });
            var objs = cl.map(function (c) { return { x: c.px, y: c.py - 10 * u, r: 85 * u, c: c }; });
            this.fijarPaso('campanas', function () { return { desde: { x: dulce.px, y: dulce.py - 10 * u }, hasta: { x: dulce.px, y: dulce.py - 10 * u } }; });
            await new Promise(function (resolver) {
                var hecho = false;
                var pista = scene.pista(6000, function (cancelado) {
                    var o = objs[(objs.indexOf(objs.filter(function (q) { return q.c === dulce; })[0]) + 1) % objs.length];
                    return scene.ctx.mano({ punto: { x: o.x, y: o.y }, holdMs: 500, cancelado: cancelado });
                });
                pista.reiniciar(2500);
                var timer = scene.time.addEvent({ delay: 320, loop: true, callback: function () { scene.puff(dulce.px + (Math.random() - 0.5) * 30 * u, m.cy - 30 * u, col, { tam: 30, vida: 2.2, vy: 44, depth: 30 }); } });
                function toca(p) {
                    if (hecho) return;
                    var o = null; objs.forEach(function (q) { if (dist(p, q) < q.r) o = q; });
                    if (!o) { scene.toqueLibre(p); return; }
                    pista.reiniciar(); scene.ctx.quitarMano();
                    var c = o.c;
                    scene.nasito(c.px, c.py - 70 * u, c.dulce ? 0.95 : 0.2);
                    if (c.dulce) {
                        hecho = true; scene.input.off('pointerdown', toca); timer.remove(); pista.parar();
                        scene.time.delayedCall(700, resolver);
                    } else {
                        S.neutro();
                        scene.tweens.add({ targets: c, y: c.py - 34 * u, angle: 8, duration: 220, yoyo: true, hold: 600, ease: 'Back.easeOut', onComplete: function () { c.angle = 0; } });
                        scene.puff(c.px, c.py - 20 * u, 0xced4da, { tam: 30, vida: 1.4, vy: 40, depth: 31 });
                        if (scene.time.now - ultVoz > 3500) { ultVoz = scene.time.now; scene.decirSuelto({ voz: 'zoe', texto: '¡Eso huele a otra cosa! Sigue buscando lo dulce.' }); }
                    }
                }
                scene.input.on('pointerdown', toca);
            });
        },

        /** Variante «burbujas»: burbujas de aroma suben; las rosadas (dulces) se tocan y vuelan a la nariz. */
        olerBurbujas: async function (cl, dulce, col) {
            var scene = this, m = this.m(), u = m.u;
            this.decirSuelto({ voz: 'zoe', texto: '¡Hay aromas en el aire! Toca las burbujas rosadas.' });
            var nx = m.cx, ny = m.h * 0.27;
            var cn = Arte.pieza(this, function (g) { Arte.nariz(g); }, 45).setPosition(nx, ny).setScale(0.01);
            var halo = this.add.image(0, 0, Arte.glow(this, 'pn_glow_nariz', 'rgba(255,150,190,A)')).setDisplaySize(220, 220).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.25);
            cn.addAt(halo, 0);
            this.nariz = { cont: cn, halo: halo, visible: true, k: 0 };
            this.tweens.add({ targets: cn, scale: u * 0.6, duration: 450, ease: 'Back.easeOut' });
            var burb = [], need = 5, got = 0, spawn = 0, otros = [0x8ce99a, 0xadb5bd, 0xffd8a8];
            function nueva() {
                var dulceB = Math.random() < 0.6, c = dulceB ? dulce : cl[Math.floor(Math.random() * cl.length)];
                if (!dulceB && c === dulce) c = cl[(cl.indexOf(dulce) + 1) % cl.length];
                var r = (34 + Math.random() * 14) * u, color = dulceB ? col : otros[Math.floor(Math.random() * otros.length)];
                var s = scene.add.circle(c.px + (Math.random() - 0.5) * 40 * u, m.cy - 20 * u, r, color, 0.6).setStrokeStyle(3, 0xffffff, 0.9).setDepth(32);
                s.dulce = dulceB; s.r = r; s.vy = (50 + Math.random() * 30) * u; s.fx = Math.random() * 6; s.x0 = s.x; s.t = 0;
                burb.push(s);
            }
            this.fijarPaso('burbujas', function () { var b = burb.filter(function (q) { return q.dulce && q.active; })[0]; return b ? { desde: { x: b.x, y: b.y }, hasta: { x: nx, y: ny } } : null; });
            var terminar, fin = new Promise(function (r) { terminar = r; }), listo = false;
            var pista = this.pista(6000, function (cancelado) {
                var b = burb.filter(function (q) { return q.dulce && q.active; })[0]; if (!b) return Promise.resolve();
                return scene.ctx.mano({ punto: { x: b.x, y: b.y }, holdMs: 500, cancelado: cancelado });
            });
            pista.reiniciar(3500);
            function toca(p) {
                if (listo) return;
                var b = null, d0 = 1e9;
                burb.forEach(function (q) { if (!q.active || q.cogida) return; var d = dist(p, q); if (d < q.r * 1.5 && d < d0) { d0 = d; b = q; } });
                if (!b) { scene.toqueLibre(p); return; }
                pista.reiniciar(); scene.ctx.quitarMano(); b.cogida = true;
                if (b.dulce) {
                    got += 1; S.olfato(0.6 + 0.4 * got / need);
                    scene.tweens.add({ targets: b, x: nx, y: ny, scale: 0.3, alpha: 0, duration: 520, ease: 'Quad.easeIn', onComplete: function () { b.destroy(); } });
                    scene.tweens.add({ targets: cn, scale: u * 0.6 * 1.15, duration: 140, yoyo: true, delay: 480 });
                    halo.setAlpha(0.25 + 0.6 * got / need);
                    if (got >= need) { listo = true; scene.input.off('pointerdown', toca); pista.parar(); scene.time.delayedCall(700, terminar); }
                } else {
                    S.neutro(); scene.puff(b.x, b.y, b.fillColor, { tam: 24, vida: 0.9, vy: 20, depth: 44 });
                    scene.tweens.add({ targets: b, scale: 1.5, alpha: 0, duration: 220, onComplete: function () { b.destroy(); } });
                }
            }
            this.input.on('pointerdown', toca);
            this.tick = function (dt, s) {
                if (!scene.ctx.vivo()) { listo = true; terminar(); return; }
                spawn -= dt;
                if (spawn <= 0 && !listo) { spawn = 0.55; if (burb.filter(function (q) { return q.active; }).length < 9) nueva(); }
                burb = burb.filter(function (q) {
                    if (!q.active) return false;
                    q.t += dt; q.y -= q.vy * dt; q.x = q.x0 + Math.sin(q.t * 1.8 + q.fx) * 26 * u;
                    if (q.y < -30) { q.destroy(); return false; }
                    return true;
                });
                cn.angle = Math.sin(s * 3) * 4;
            };
            await fin;
            this.input.off('pointerdown', toca); pista.parar(); this.ctx.quitarMano(); this.tick = null;
            burb.forEach(function (q) { if (q.active) scene.tweens.add({ targets: q, alpha: 0, duration: 300, onComplete: function () { q.destroy(); } }); });
        },

        /* ── 4 · DECORAR Y REPARTIR ─────────────────────────────── */

        decorar: async function () {
            var scene = this, m = this.m(), u = m.u, v = this.v, dulce = this.cloches[v.slot];
            this.modo = 'decorar';
            // El pastel va al centro y crece.
            var ep = u * 1.9, py = m.mesaY - 34 * ep;
            var pastel = Arte.pieza(this, function (g) { Arte.pastel(g, v.pastel); }, 12);
            pastel.setPosition(dulce.px, m.cy + 10).setScale(m.ec * 0.8);
            dulce.item.setAlpha(0);
            await U.tween(this, { targets: pastel, x: m.cx, y: py, scale: ep, duration: 700, ease: 'Back.easeOut' });
            this.cloches.forEach(function (c) { c.destroy(); });
            this.decirSuelto({ voz: 'zoe', texto: '¡Qué lindo pastel! Vamos a decorarlo.' });
            var plato = v.adornos.map(function (id, i) {
                var c = scene.pieza(function (g) { Arte.platoAdorno(g, id); }, m.ixs[i], m.iy, m.ei * 0.01, 12);
                c.id = id; c.rad = 58 * u; c.prof = 12; c.casa = { x: m.ixs[i], y: m.iy };
                scene.tweens.add({ targets: c, scale: m.ei * 1.05, duration: 450, delay: 120 * i, ease: 'Back.easeOut' });
                return c;
            });
            var destino = { x: m.cx, y: py - 20 * ep };
            var lugar = [[-24, -34], [0, -38], [24, -34]];
            this.fijarPaso('adornos', function () { var o = plato.filter(function (q) { return !q.hecho; })[0]; return o ? { desde: { x: o.x, y: o.y }, hasta: destino } : null; });
            await U.esperar(this, 500);
            await this.soltarEn(plato, destino, 130 * u, function (o, n) {
                var ad = Arte.pieza(scene, function (g) { Arte.platoAdorno(g, o.id, true); }, 13);
                ad.setPosition(0, -60).setScale(0.01).setAlpha(0); pastel.add(ad);
                S.polvo(); S.plop();
                scene.tweens.add({ targets: ad, x: lugar[n - 1][0], y: lugar[n - 1][1], scale: 0.5, alpha: 1, duration: 450, ease: 'Back.easeOut' });
                scene.corazones(destino.x, destino.y, 4);
                scene.tweens.add({ targets: pastel, scale: ep * 1.06, duration: 120, yoyo: true });
                return U.esperar(scene, 350);
            }, { volver: true });
            plato.forEach(function (p) { scene.tweens.add({ targets: p, alpha: 0, scale: 0.01, duration: 350, onComplete: function () { p.destroy(); } }); });
            if (!this.ctx.vivo()) return;
            if (this.v.v4 === 'velas') await this.velas(pastel, ep, py);
            else await this.reparto(pastel, ep);
            if (!this.ctx.vivo()) return;
            this.pastelFinal = pastel;
        },

        /** Tres animalitos clientes que asoman delante del mostrador. */
        crearClientes: async function () {
            var scene = this, m = this.m(), u = m.u, v = this.v;
            var G = m.G, ya = G.suelo - 12 * u, ec = u * 1.35, xs = [0.3, 0.5, 0.7].map(function (f) { return f * m.w; });
            var cli = v.clientes.map(function (id, i) {
                var c = scene.add.container(xs[i], ya + 120 * u).setDepth(20).setScale(ec);
                var g = scene.add.graphics(); Arte.animal(g, id, false);
                var manos = scene.add.graphics(); manos.fillStyle(0xffd8a8, 1); manos.fillCircle(-58, 4, 12); manos.fillCircle(58, 4, 12);
                c.add([g, manos]); c.g = g; c.id = id; c.manos = manos; c.x0 = xs[i]; c.y0 = ya; c.r = 66 * ec; c.uno = true;
                scene.tweens.add({ targets: c, y: ya, duration: 500, delay: 180 * i, ease: 'Back.easeOut', onStart: function () { S.campanita(); } });
                scene.tweens.add({ targets: manos, y: -10, duration: 380, yoyo: true, repeat: -1, delay: 200 * i });
                return c;
            });
            await U.esperar(this, 900);
            return { cli: cli, ec: ec };
        },

        /** Variante «rebanadas»: tocar a cada cliente para darle su pedazo. */
        reparto: async function (pastel, ep) {
            var scene = this, m = this.m(), u = m.u, v = this.v;
            this.decirSuelto({ voz: 'zeus', texto: '¡Llegaron los clientes! Dales un pedacito de pastel.' });
            var gr = await this.crearClientes(), cli = gr.cli, ec = gr.ec;
            var objetivos = cli.map(function (c) { return { x: c.x0, y: c.y0, r: c.r, uno: true, c: c }; });
            this.fijarPaso('reparto', function () { var o = objetivos.filter(function (q) { return !q.hecho; })[0]; return o ? { desde: { x: o.x, y: o.y }, hasta: { x: o.x, y: o.y } } : null; });
            await this.tocar(objetivos, 3, function (o, n) {
                var c = o.c, sl = Arte.pieza(scene, function (g) { Arte.rebanada(g, v.pastel); }, 44);
                sl.setPosition(pastel.x, pastel.y).setScale(u * 1.3);
                U.volarA(scene, sl, c.x, c.y - 20 * u, 600, u * 0.9, null, 130).then(function () {
                    sl.destroy(); S.ñam();
                    c.g.clear(); Arte.animal(c.g, c.id, true);
                    scene.tweens.add({ targets: c, scaleY: ec * 0.9, scaleX: ec * 1.06, duration: 120, yoyo: true, repeat: 3 });
                    scene.corazones(c.x, c.y - 50 * u, 6);
                    scene.time.delayedCall(900, function () { c.g.clear(); Arte.animal(c.g, c.id, false); });
                });
                scene.tweens.add({ targets: pastel, scale: ep * (1 - 0.06 * n), duration: 200 });
            }, 1400);
            this.clientesGrupo = cli;
        },
        /** Variante «velas»: poner tres velas, encenderlas y soplarlas; los clientes celebran. */
        velas: async function (pastel, ep, py) {
            var scene = this, m = this.m(), u = m.u;
            this.decirSuelto({ voz: 'zoe', texto: '¡Es una fiesta! Pon las velas en el pastel.' });
            var cols = barajar([0xff6b6b, 0xffd43b, 0x4dabf7, 0x69db7c, 0xcc5de8]).slice(0, 3);
            function dibujaVela(g, col) {
                g.fillStyle(col, 1); g.fillRoundedRect(-6, -34, 12, 68, 4); g.fillStyle(0xffffff, 0.7);
                [-18, -4, 10].forEach(function (y) { g.fillRect(-6, y, 12, 5); });
                g.fillStyle(0x3a2412, 1); g.fillRect(-1, -42, 2, 10);
            }
            var velas = cols.map(function (col, i) {
                var c = scene.pieza(function (g) { dibujaVela(g, col); }, m.ixs[i], m.iy, 0.01, 12);
                c.rad = 50 * u; c.prof = 12; c.casa = { x: m.ixs[i], y: m.iy }; c.col = col;
                scene.tweens.add({ targets: c, scale: m.ei, duration: 450, delay: 120 * i, ease: 'Back.easeOut' });
                return c;
            });
            var destino = { x: m.cx, y: py - 20 * ep }, lugar = [[-24, -50], [0, -56], [24, -50]], puestas = [];
            this.fijarPaso('velas', function () { var o = velas.filter(function (q) { return !q.hecho; })[0]; return o ? { desde: { x: o.x, y: o.y }, hasta: destino } : null; });
            await U.esperar(this, 500);
            await this.soltarEn(velas, destino, 130 * u, function (o, n) {
                var vg = Arte.pieza(scene, function (g) { dibujaVela(g, o.col); }, 13);
                vg.setPosition(0, -70).setScale(0.01).setAlpha(0); pastel.add(vg);
                S.plop(); scene.corazones(destino.x, destino.y, 3);
                scene.tweens.add({ targets: vg, x: lugar[n - 1][0], y: lugar[n - 1][1], scale: 0.5, alpha: 1, duration: 450, ease: 'Back.easeOut' });
                scene.tweens.add({ targets: o, alpha: 0, scale: 0.01, duration: 250, onComplete: function () { o.destroy(); } });
                puestas.push({ lx: lugar[n - 1][0], ly: lugar[n - 1][1] - 34 * 0.5 - 8 });
                return U.esperar(scene, 350);
            });
            if (!this.ctx.vivo()) return;
            // Encender: tocar cada vela.
            this.decirSuelto({ voz: 'zoe', texto: '¡Ahora enciende las velas! Tócalas.' });
            var llamas = puestas.map(function (q) {
                var f = scene.add.ellipse(q.lx, q.ly, 12, 20, 0xffa94d, 1).setScale(0.01).setVisible(false); pastel.add(f);
                return { f: f, x: pastel.x + q.lx * pastel.scaleX, y: pastel.y + q.ly * pastel.scaleY, r: 55 * u, uno: true };
            });
            this.fijarPaso('encender', function () { var o = llamas.filter(function (q) { return !q.hecho; })[0]; return o ? { desde: { x: o.x, y: o.y }, hasta: { x: o.x, y: o.y } } : null; });
            await this.tocar(llamas, 3, function (o) {
                S.perilla(); o.f.setVisible(true);
                scene.tweens.add({ targets: o.f, scale: 1, duration: 250, ease: 'Back.easeOut' });
                scene.tweens.add({ targets: o.f, scaleY: 1.25, duration: 160, yoyo: true, repeat: -1 });
                scene.brillo(o.x, o.y, 40 * u);
            }, 700);
            if (!this.ctx.vivo()) return;
            // Soplar: tocar el pastel.
            this.decirSuelto({ voz: 'zeus', texto: '¡Pide un deseo y sopla! Toca el pastel.' });
            var soplo = [{ x: pastel.x, y: pastel.y - 20 * ep, r: 150 * u }];
            this.fijarPaso('soplar', function () { return { desde: soplo[0], hasta: soplo[0] }; });
            await this.tocar(soplo, 1, function () {
                S.polvo();
                llamas.forEach(function (o) { scene.tweens.killTweensOf(o.f); scene.tweens.add({ targets: o.f, scale: 0.01, duration: 250 }); scene.puff(o.x, o.y, 0xced4da, { tam: 26, vida: 1.4, vy: 50, depth: 44 }); });
            }, 600);
            if (!this.ctx.vivo()) return;
            // Los clientes celebran.
            var gr = await this.crearClientes(), cli = gr.cli;
            this.decirSuelto({ voz: 'zoe', texto: '¡Feliz fiesta! Todos huelen el pastel.' });
            S.campanita();
            cli.forEach(function (c, i) {
                scene.tweens.add({ targets: c, y: c.y0 - 40 * u, duration: 220, yoyo: true, repeat: 3, delay: i * 120, ease: 'Quad.easeOut' });
                scene.corazones(c.x, c.y - 60 * u, 6);
            });
            this.clientesGrupo = cli;
            await U.esperar(this, 1800);
        },

        /* ── Álbum de descubrimientos ─────────────────────────────── */

        medalla: function (clave) {
            var c = this.add.container(0, 0).setDepth(50), g = this.add.graphics();
            g.fillStyle(0x000000, 0.28); g.fillCircle(2, 4, 28); g.fillStyle(0xffd43b, 1); g.fillCircle(0, 0, 28); g.fillStyle(0xfff3b0, 1); g.fillCircle(0, 0, 23);
            g.lineStyle(3, 0xf08c00, 1); g.strokeCircle(0, 0, 28);
            c.add(g);
            var v = this.v, ic = Arte.pieza(this, function (gg) {
                if (clave === 'harina') Arte.ingrediente(gg, 'harina');
                else if (clave === 'horno') Arte.horno(gg, v.pal);
                else if (clave === 'nariz') Arte.nariz(gg);
                else Arte.pastel(gg, v.pastel);
            }, 1);
            ic.setScale(clave === 'horno' ? 0.2 : 0.33).setPosition(0, clave === 'horno' ? 2 : 0); c.add(ic);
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
            var scene = this, m = this.m(), v = this.v;
            var nombres = ['La masa', 'El horno', 'El aroma', 'El pastel'];
            var tEst = Math.max(28, Math.min(38, Math.round(m.h * 0.05))), y0 = 23 + tEst + 10;
            var ph = Math.min(280, Math.max(160, m.h * 0.34)), pw = Math.min(m.w * 0.64, 780), cx = m.w * 0.5, cy = y0 + ph / 2;
            var escMed = Math.min(2.3, ph * 0.2 / 28);
            var panel = this.add.graphics().setDepth(45).setAlpha(0);
            panel.fillStyle(0x3a2412, 0.82); panel.fillRoundedRect(cx - pw / 2, cy - ph / 2, pw, ph, 26); panel.lineStyle(5, 0xffd43b, 1); panel.strokeRoundedRect(cx - pw / 2, cy - ph / 2, pw, ph, 26);
            var estilo = { fontFamily: 'Fredoka, Arial, sans-serif', fontSize: Math.round(Math.max(16, m.h * 0.028)) + 'px', color: '#ffffff', fontStyle: 'bold', stroke: '#3a2412', strokeThickness: 5 };
            var titulo = this.add.text(cx, y0 + ph * 0.14, '¡Mi panadería!', Object.assign({}, estilo, { fontSize: Math.round(Math.max(22, m.h * 0.045)) + 'px', color: '#ffe066' })).setOrigin(0.5).setDepth(51).setAlpha(0);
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
            await this.ctx.decir({ voz: 'zoe', texto: '¡Mira tu álbum! Hiciste la masa, horneaste y encontraste el pastel con tu nariz.' });
            await U.esperar(this, 600);
            void v;
        },

        crearBailarines: function () {
            var scene = this, m = this.m();
            if (this.bailarines.length || !global.AsociaPj3D || m.w < 900) return;
            var alto = Math.min(m.h * 0.3, 220);
            [['nino', 0.1]].forEach(function (q, i) {   // la nina es el presentador de la derecha (extras)
                var pj = global.AsociaPj3D.crear(q[0], { alto: alto, clip: 'Bailar', giro: i ? -0.3 : 0.3 });
                pj.visible(true); scene.bailarines.push({ pj: pj, x: q[1], y: 0.88, alto: alto });
            });
        },

        /* ── API ───────────────────────────────────────────────── */

        demo: async function () {
            var scene = this, m = this.m(), ctx = this.ctx, t = ctx.textos || {}, u = m.u;
            this.modo = 'demo';
            var bol = this.construirBol(), id = this.v.ing[0];
            var ing = this.pieza(function (g) { Arte.ingrediente(g, id); }, m.ixs[0], m.iy, m.ei, 12);
            var limpiar = function () { ctx.quitarMano(); [bol, ing].forEach(function (o) { if (!o.active) return; scene.tweens.add({ targets: o, alpha: 0, duration: 300, onComplete: function () { o.destroy(); } }); }); scene.modo = ''; };
            this.decirSuelto({ voz: 'zoe', texto: t.demostracion || '¡Mira! Pongo un ingrediente en el bol.' });
            await U.esperar(this, 350);
            if (!ctx.vivo() || !ctx.enDemo()) return limpiar();
            await ctx.mano({ punto: { x: ing.x, y: ing.y }, holdMs: 300, arrastre: { dx: bol.x - ing.x, dy: bol.y - 20 * u - ing.y, durMs: 1000, soltarEnDestino: true }, onDuranteArrastre: function () { scene.tweens.add({ targets: ing, x: bol.x, y: bol.y - 20 * u, duration: 1000, ease: 'Sine.easeInOut' }); } });
            S.plop(); S.polvo(); ing.destroy(); bol.masaG.setVisible(true); bol.masaG.clear(); Arte.masa(bol.masaG, 0.6, COLOR_MASA[id]);
            this.polvo(bol.x, bol.y - 20 * u, 5);
            if (ctx.vivo() && ctx.enDemo()) await ctx.decir({ voz: 'zoe', texto: t.demostracionFin || '¡Ahora te toca a ti!' }, { minMs: 900 });
            limpiar();
            await U.esperar(this, 350);
        },

        jugar: async function () {
            var pasos = [
                { f: 'amasar', icono: 'harina', frase: { voz: 'zeus', texto: '¡Hiciste la masa! Así empieza un pastel.' } },
                { f: 'hornear', icono: 'horno', frase: { voz: 'zoe', texto: '¡El horno calentó el pastel! Sale un aroma rico.' } },
                { f: 'oler', icono: 'nariz', frase: { voz: 'zeus', texto: '¡Descubriste el pastel! Huele dulce.' } },
                { f: 'decorar', icono: 'pastel', frase: { voz: 'zoe', texto: '¡Todos comieron pastel! El aroma dulce nos encantó.' } }
            ];
            this.decirSuelto((this.reto && this.reto.presentacion) || { voz: 'zeus', texto: '¡A preparar un pastel!' });
            for (var i = 0; i < pasos.length; i++) {
                await this[pasos[i].f]();
                if (!this.ctx.vivo()) return;
                this.descubrir(i, pasos[i].icono);
                await this.ctx.decir(pasos[i].frase, { estado: 'acierto' });
                if (this.ganarNivel) await this.ganarNivel(i);
                if (!this.ctx.vivo()) return;
            }
        },

        /** Cierre: música alegre, fuegos artificiales, bailarines y el álbum. */
        fiestaFinal: async function () {
            var scene = this, m = this.m(), U2 = U;
            this.modo = 'final'; this.paso = '';
            if (this.extras) this.extras.fin = true;
            this.crearBailarines(); this.presentador('Bailar', 60000);
            S.musica();
            this.ctx.decir({ voz: 'zoe', texto: '¡Excelente! Usaste tu nariz para explorar y descubrir el aroma dulce.' });
            var cols = [[0xff6b6b, 0xffd43b], [0x4dabf7, 0xffffff], [0x69db7c, 0xffd43b], [0xcc5de8, 0xff8787]];
            for (var i = 0; i < 4; i++) {
                (function (i) {
                    var x = m.w * (0.15 + Math.random() * 0.6), y = m.h * (0.16 + Math.random() * 0.22);
                    var cohete = scene.add.circle(x, m.h * 0.6, 5, 0xffffff).setDepth(40);
                    scene.tweens.add({ targets: cohete, y: y, duration: 600, ease: 'Quad.easeOut', onComplete: function () { cohete.destroy(); U.sfx('explota'); U.estallido(scene, x, y, { n: 24, dist: m.h * 0.18, tex: 'chispa', depth: 40, colores: cols[i], ms: 1200, tam: 30, gravedad: 40 }); } });
                })(i);
                await U2.esperar(this, 500);
            }
            U.confeti(this, 100);
            await this.albumFinal();
            L().titulo(this, '¡Maestro panadero!', { y: m.h - 46, x: (m.w - 140) / 2, ancho: m.w - 190 });
            await U.esperar(this, 4200);
            S.parar();
            this.bailarines.forEach(function (b) { if (b.pj) b.pj.visible(false); });
        },

        estado: function () {
            var obj = null;
            try { obj = this.objetivoFn ? this.objetivoFn() : null; } catch (e) { obj = null; }
            return { modo: this.modo, paso: this.paso || '', objetivo: obj, entrada: this.diagEntrada, pastel: this.v.pastel, lado: this.v.lado, v1: this.v.v1, v2: this.v.v2, v3: this.v.v3, v4: this.v.v4, ing: this.v.ing, slot: this.v.slot, aciertos: this.aciertos, nariz: this.nariz && this.nariz.cont && this.nariz.cont.active ? { x: this.nariz.cont.x, y: this.nariz.cont.y, k: this.nariz.k } : null };
        }
    };

    global.PedniaPanaderia = B.crearMotor({ id: 'panaderia', fondo: '#ffe3b3', extras: true, escena: escena });
})(typeof window !== 'undefined' ? window : this);
