/**
 * PedniaEspectro — «El laboratorio de la luz» (El espectro de luz, 5-6 años).
 *
 * El niño demuestra cómo nace el arcoíris con el radar de luz:
 *   1 Luz      el rayo de sol llega al prisma (apartar nubes | girar la perilla | colocar el espejo).
 *   2 Gotas    llena el prisma de gotas de lluvia (gotero | frotar una nube de lluvia | girar la llave) y la luz se abre en colores.
 *   3 Colores  los 7 colores salen desordenados: los ordena (arrastrar | intercambiar tocando | tocar en orden).
 *   4 Hipótesis dos pistas y cinco tarjetas: escanea la que cumple ambas (arrastrar al escáner | tocar) y se proyecta el arcoíris.
 * Cada partida sortea paleta, lado de la lámpara, gesto de cada paso, nubes y orden de los colores.
 * Sin castigo: todo toque responde. Parámetros de prueba: ?pal=&lado=&v1=&v2=&v3=&v4=
 */
(function (global) {
    'use strict';

    var B = global.PedniaParejaBase;
    var U = B.util;
    var Arte = global.PedniaEspectroArte;
    var S = global.PedniaEspectroSonido;
    var L = function () { return global.PedniaLab; };
    var A = function () { return global.PedniaArte; };
    var ESP = Arte.ESPECTRO;

    function lim(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function azar(l) { return l[Math.floor(Math.random() * l.length)]; }
    function barajar(l) { return U.mezclar(l); }
    function dist(a, b) { return Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y)); }
    function opcion(v, lista) { return lista.indexOf(v) >= 0 ? v : azar(lista); }

    var FRASE_NO = {
        sol: '¡El sol da luz, pero no se forma con la lluvia y no tiene 7 colores ordenados! Revisa las pistas.',
        bombillo: '¡El bombillo da luz, pero no se forma con la lluvia ni tiene 7 colores ordenados! Revisa las pistas.',
        campana: '¡La campana suena, pero no aparece cuando llueve! Revisa las pistas.',
        flor: '¡La flor tiene colores, pero no son 7 ordenados en el cielo! Revisa las pistas.'
    };

    function ordenSorteado() {
        var o, fijos;
        do { o = barajar([0, 1, 2, 3, 4, 5, 6]); fijos = o.filter(function (c, i) { return c === i; }).length; } while (fijos > 1);
        return o;
    }

    var escena = {
        create: function () {
            var scene = this, Q = {};
            try { var qs = new URLSearchParams(global.location.search); ['pal', 'lado', 'v1', 'v2', 'v3', 'v4'].forEach(function (k) { if (qs.get(k) !== null) Q[k] = qs.get(k); }); } catch (e) { /* sin parámetros */ }
            this.Q = Q;
            this.v = {
                pal: Arte.PALETAS.filter(function (p) { return p.id === Q.pal; })[0] || azar(Arte.PALETAS),
                lado: Q.lado === 'der' || Q.lado === 'izq' ? Q.lado : azar(['izq', 'der']),
                v1: opcion(Q.v1, ['nubes', 'perilla', 'espejo']),
                v2: opcion(Q.v2, ['gotero', 'nube', 'grifo']),
                v3: opcion(Q.v3, ['arrastrar', 'intercambiar', 'tocar']),
                v4: opcion(Q.v4, ['escaner', 'tocar']),
                nNubes: 2 + Math.floor(Math.random() * 2),
                cartas: barajar(Arte.CARTAS),
                orden: ordenSorteado()
            };
            this.R = { I: 0, abanico: 0, agua: 0, espejo: false };
            this.arco = { t: 0 };
            this.modo = ''; this.paso = ''; this.objetivoFn = null; this.slots = []; this.medallas = []; this.bailarines = []; this.aciertos = 0;
            this.puffs = []; this.tick = null; this.nubes = []; this.pos = []; this.motas = [];
            this.fondo = this.add.image(0, 0, Arte.fondo(this, this.scale.width, this.scale.height, this.v)).setOrigin(0).setDepth(0);
            this.flash = this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0xffffff, 0).setOrigin(0).setDepth(35);
            for (var q = 0; q < 4; q++) {
                var sl = this.add.container(0, 0).setDepth(34), sg = this.add.graphics();
                sg.fillStyle(0x24345a, 0.55); sg.fillCircle(0, 0, 28); sg.lineStyle(3, 0xffffff, 0.5); sg.strokeCircle(0, 0, 28);
                sl.add(sg); sl.lleno = false; this.slots.push(sl);
            }
            S.iniciar();
            this.crearBanco();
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
            var w = this.scale.width, h = this.scale.height, G = Arte.geometria(w, h), u = G.u, izq = this.v.lado === 'izq', dir = izq ? 1 : -1;
            var eh = u * 1.1, pe = u * 0.95, py = h * 0.52;
            return {
                w: w, h: h, u: u, G: G, cx: w * 0.5, dir: dir, banco: G.mesaY, py: py, eh: eh, pe: pe,
                lx: (izq ? 0.1 : 0.9) * w, ly: this.v.v1 === 'espejo' ? G.mesaY - 62 * eh : py,
                xc: (izq ? 0.8 : 0.2) * w, bw: 170 * u, bh: h * 0.056, y0: h * 0.165, gap: 5 * u,
                tools: (izq ? [0.62, 0.74, 0.86] : [0.14, 0.26, 0.38]).map(function (f) { return f * w; }),
                topY: py - 76 * pe - 76 * u, scan: { x: w * 0.5, y: h * 0.5 }
            };
        },

        slotY: function (i) { var m = this.m(); return m.y0 + i * (m.bh + m.gap) + m.bh / 2; },

        /* ── Banco óptico: lámpara, prisma y rayos ──────────────── */

        crearBanco: function () {
            var scene = this, m = this.m();
            this.postes = this.add.graphics().setDepth(5);
            this.gR = this.add.graphics().setDepth(7);
            this.gArco = this.add.graphics().setDepth(6);
            this.lampC = Arte.pieza(this, function (g) { Arte.lampara(g); }, 8);
            this.prismC = Arte.pieza(this, function (g) { Arte.prisma(g, 0); }, 9);
            this.halo = this.add.image(0, 0, Arte.glow(this, 'pn_glow_luz', 'rgba(255,245,170,A)')).setDisplaySize(160, 160).setBlendMode(Phaser.BlendModes.ADD).setDepth(8).setAlpha(0);
            this.destellos = [];
            for (var i = 0; i < 10; i++) {
                var d = this.add.circle(Math.random() * m.w, Math.random() * m.banco, 2 + Math.random() * 2, 0xffffff, 0.5).setDepth(4);
                d.fx = Math.random() * 6; d.vy = 5 + Math.random() * 8; this.destellos.push(d);
            }
            void scene;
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
            // Lámpara y prisma sobre sus postes.
            this.lampC.setPosition(m.lx, m.ly).setScale(m.dir * m.eh, m.eh).setAngle(this.v.v1 === 'espejo' ? m.dir * -90 : 0);
            this.prismC.setPosition(m.cx, m.py).setScale(m.pe);
            var p = this.postes; p.clear();
            p.fillStyle(0x7a89a8, 1);
            p.fillRoundedRect(m.lx - 11 * u, m.ly + 50 * m.eh, 22 * u, m.banco - m.ly - 50 * m.eh, 4);
            p.fillRoundedRect(m.cx - 11 * u, m.py + 78 * m.pe, 22 * u, m.banco - m.py - 78 * m.pe, 4);
            p.fillStyle(0x5d6b88, 1);
            p.fillRoundedRect(m.lx - 36 * u, m.banco - 10 * u, 72 * u, 10 * u, 4); p.fillRoundedRect(m.cx - 36 * u, m.banco - 10 * u, 72 * u, 10 * u, 4);
            this.pos.forEach(function (b) { if (b && b.active && !b.arrastrando) b.setPosition(m.xc, scene.slotY(b.pi)); });
        },

        /** Dibuja un haz de luz (tres capas) con intensidad `I` (0..1). */
        haz: function (g, x0, y0, x1, y1, I, col) {
            var u = this.m().u; col = col == null ? 0xfff6c8 : col; I = lim(I, 0, 1);
            if (I <= 0.01) return;
            g.lineStyle((14 + 22 * I) * u, col, 0.14 * I + 0.04); g.lineBetween(x0, y0, x1, y1);
            g.lineStyle((8 + 10 * I) * u, col, 0.32 * I + 0.06); g.lineBetween(x0, y0, x1, y1);
            g.lineStyle((3 + 4 * I) * u, 0xffffff, 0.35 + 0.65 * I); g.lineBetween(x0, y0, x1, y1);
        },

        /** Posición en x donde una nube corta el rayo (o null). */
        corte: function () {
            var m = this.m(), c = null;
            this.nubes.forEach(function (n) {
                if (!n.active || n.hecho || Math.abs(n.y - m.py) > 62 * m.u) return;
                var bx = n.x - m.dir * 40 * m.u;
                if (c === null || (m.dir > 0 ? bx < c : bx > c)) c = bx;
            });
            return c;
        },

        pintarRayos: function () {
            var m = this.m(), g = this.gR, R = this.R, u = m.u;
            g.clear();
            if (R.I <= 0.01 && R.abanico <= 0.01) { this.halo.setAlpha(0); return; }
            var espejo = this.v.v1 === 'espejo', fuente;
            if (espejo && !R.espejo) {
                this.haz(g, m.lx, m.ly - 30 * m.eh, m.lx, m.py - 160 * u, R.I);
                this.halo.setPosition(m.lx, m.ly - 40 * m.eh).setAlpha(R.I * 0.5); return;
            }
            if (espejo) this.haz(g, m.lx, m.ly - 30 * m.eh, m.lx, m.py, R.I);
            fuente = espejo ? m.lx : m.lx + m.dir * 52 * m.eh;
            this.halo.setPosition(fuente, m.py).setAlpha(R.I * 0.6);
            var entrada = m.cx - m.dir * 50 * m.pe, fin = entrada, cut = this.corte();
            if (cut !== null) fin = m.dir > 0 ? Math.min(entrada, cut) : Math.max(entrada, cut);
            this.haz(g, fuente, m.py, fin, m.py, R.I);
            if (cut !== null) return;
            var salida = m.cx + m.dir * 50 * m.pe, fan = R.abanico;
            if (fan < 1) this.haz(g, salida, m.py, m.dir > 0 ? m.w : 0, m.py, R.I * (1 - fan) * 0.35);
            if (fan > 0.01) {
                var xin = m.xc - m.dir * m.bw / 2;
                this.pos.forEach(function (b) {
                    if (!b || !b.active) return;
                    g.fillStyle(b.color, 0.34 * fan); g.beginPath(); g.moveTo(salida, m.py); g.lineTo(xin, b.y - m.bh * 0.42); g.lineTo(xin, b.y + m.bh * 0.42); g.closePath(); g.fillPath();
                    g.lineStyle(3 * u, b.color, 0.8 * fan); g.lineBetween(salida, m.py, xin, b.y);
                });
            }
        },

        pintarPrisma: function () { if (!this.prismC || !this.prismC.active) return; this.prismC.g.clear(); Arte.prisma(this.prismC.g, this.R.agua); },

        pintarArco: function () {
            var g = this.gArco, t = this.arco.t; g.clear();
            if (t <= 0.001) return;
            var m = this.m(), P = m.G.pantalla, cx = P.x + P.w / 2, cy = P.y + P.h - 8 * m.u, R0 = Math.min(P.w * 0.46, P.h * 0.9), th = R0 * 0.085;
            for (var i = 0; i < 7; i++) {
                var ti = lim(t * 1.4 - i * 0.06, 0, 1);
                if (ti <= 0) continue;
                g.lineStyle(th + 1, ESP[i].color, 0.95); g.beginPath(); g.arc(cx, cy, R0 - i * th, Math.PI, Math.PI + Math.PI * ti, false); g.strokePath();
            }
        },

        update: function (time, delta) {
            var dt = Math.min(delta || 16, 50) / 1000, s = time / 1000, m = this.m();
            this.destellos.forEach(function (d) {
                d.y -= d.vy * dt; d.x += Math.sin(s * 0.7 + d.fx) * 6 * dt;
                if (d.y < 0) { d.y = m.banco; d.x = Math.random() * m.w; }
            });
            this.pintarRayos(); this.pintarArco();
            this.moverPuffs(dt);
            if (this.tick) this.tick(dt, s);
            this.bailarines.forEach(function (b) { if (b.pj) b.pj.ubicar(b.x * m.w, b.y * m.h - b.alto / 2); });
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
        pieza: function (fn, x, y, esc, prof) { var c = Arte.pieza(this, fn, prof || 12); c.setPosition(x, y).setScale(esc); return c; },
        aparecer: function (o, esc, delay) { this.tweens.add({ targets: o, scale: esc, duration: 450, delay: delay || 0, ease: 'Back.easeOut' }); },

        chispasAzules: function (x, y, n) { U.estallido(this, x, y, { n: n || 6, dist: 40, tex: 'chispa', depth: 45, colores: [0xffffff, 0x74c0fc, 0xbfe6ff], ms: 700, tam: 18 }); },

        /** Una gota cae desde (x,y0) hasta (x,y1) y salpica. */
        caerGota: function (x, y0, y1, cb) {
            var scene = this, u = this.m().u, g = this.pieza(function (gg) { Arte.gota(gg); }, x, y0, u * 1.1, 15);
            this.tweens.add({ targets: g, y: y1, duration: 520, ease: 'Quad.easeIn', onComplete: function () { g.destroy(); S.gota(); scene.chispasAzules(x, y1, 4); if (cb) cb(); } });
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
                    var o = piezas.filter(function (q) { return !q.hecho; })[0], d = destinos.filter(function (q) { return !q.lleno && !q.malo; })[0] || destinos[0];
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


        /* ── 1 · LUZ: el rayo llega al prisma ─────────────────────── */

        luz: async function () {
            var scene = this, m = this.m(), u = m.u, R = this.R, v = this.v, modo = v.v1;
            this.modo = 'luz';
            this.decirSuelto({ voz: 'zoe', texto: '¡Enciende el radar de luz! Hay que hacer llegar el rayo hasta el prisma.' });
            await U.esperar(this, 900);
            if (modo === 'nubes') {
                this.decirSuelto({ voz: 'zeus', texto: '¡Unas nubes tapan el rayo! Llévalas al cajón del cielo.' });
                var xs = v.nNubes === 3 ? [0.2, 0.31, 0.42] : [0.24, 0.38];
                var destino = { x: m.lx + m.dir * 0.02 * m.w, y: m.h * 0.3 };
                var marca = this.pieza(function (g) { Arte.marca(g); }, destino.x, destino.y, u * 1.7, 4); marca.setAlpha(0.7);
                this.tweens.add({ targets: marca, alpha: 0.3, duration: 700, yoyo: true, repeat: -1 });
                this.nubes = xs.map(function (f, i) {
                    var c = scene.pieza(function (g) { Arte.nube(g); }, m.dir > 0 ? f * m.w : m.w - f * m.w, m.py, 0.01, 12);
                    c.rad = 78 * u; c.prof = 12; c.casa = { x: c.x, y: c.y }; scene.aparecer(c, u * 1.25, 120 * i);
                    return c;
                });
                S.luz(0.5); await U.tween(this, { targets: R, I: 1, duration: 600 });
                var nubes = this.nubes;
                this.fijarPaso('nubes', function () { var o = nubes.filter(function (q) { return !q.hecho; })[0]; return o ? { desde: { x: o.x, y: o.y }, hasta: destino } : null; });
                await this.soltarEn(nubes, destino, 150 * u, function (o) {
                    S.fiu();
                    return U.tween(scene, { targets: o, x: destino.x, y: destino.y, scale: u * 0.6, alpha: 0.8, duration: 420, ease: 'Sine.easeInOut' });
                });
                this.tweens.add({ targets: marca, alpha: 0, duration: 300, onComplete: function () { marca.destroy(); } });
                nubes.forEach(function (n) { scene.tweens.add({ targets: n, alpha: 0, duration: 400, onComplete: function () { n.destroy(); } }); });
                this.nubes = [];
            } else if (modo === 'perilla') {
                this.decirSuelto({ voz: 'zeus', texto: '¡El rayo es muy débil! Gira la perilla para darle más luz.' });
                var cx = m.lx + m.dir * 0.12 * m.w, cy = m.banco - 52 * u * 1.1, kn = this.pieza(function (g) { Arte.perilla(g); }, cx, cy, 0.01, 12);
                this.aparecer(kn, u * 1.1, 100); var centro = { x: cx, y: cy };
                R.I = 0.15; S.luz(0.15);
                this.fijarPaso('perilla', function () { return { desde: { x: cx - 40 * u, y: cy }, hasta: { x: cx + 40 * u, y: cy } }; });
                await U.esperar(this, 500);
                await this.girar(centro, 44 * u * 1.1, Math.PI * 2 * 1.2, function (k, p, tramo) {
                    kn.setAngle(Math.atan2(p.y - cy, p.x - cx) * 180 / Math.PI + 90); R.I = 0.15 + 0.85 * k;
                    if (tramo) { S.luz(k); scene.brillo(m.lx + m.dir * 52 * m.eh, m.py, 40 * u); }
                });
                this.tweens.add({ targets: kn, alpha: 0, duration: 300, onComplete: function () { kn.destroy(); } });
            } else {
                this.decirSuelto({ voz: 'zeus', texto: '¡La lámpara apunta hacia arriba! Pon el espejo en la marca para que el rayo gire.' });
                S.luz(0.8); await U.tween(this, { targets: R, I: 1, duration: 500 });
                var socket = { x: m.lx, y: m.py }, marca2 = this.pieza(function (g) { Arte.marca(g); }, socket.x, socket.y, u * 1.5, 11);
                this.tweens.add({ targets: marca2, scale: u * 1.8, alpha: 0.4, duration: 700, yoyo: true, repeat: -1 });
                var ex = m.lx + m.dir * 0.12 * m.w, ey = m.banco - 30 * u, es = this.pieza(function (g) { Arte.espejo(g); }, ex, ey, 0.01, 12);
                es.rad = 70 * u; es.prof = 12; es.casa = { x: ex, y: ey }; this.aparecer(es, u * 1.3, 100); this.espejoObj = es;
                this.fijarPaso('espejo', function () { return es.hecho ? null : { desde: { x: es.x, y: es.y }, hasta: socket }; });
                await U.esperar(this, 500);
                await this.soltarEn([es], socket, 120 * u, function (o) {
                    o.setPosition(socket.x, socket.y).setAngle(m.dir > 0 ? -45 : 45); R.espejo = true; S.clic(); S.fiu();
                    scene.tweens.add({ targets: marca2, alpha: 0, duration: 250, onComplete: function () { marca2.destroy(); } });
                    scene.brillo(socket.x, socket.y, 60 * u);
                    return U.esperar(scene, 500);
                });
            }
            if (!this.ctx.vivo()) return;
            S.luz(1); await U.tween(this, { targets: R, I: 1, duration: 300 });
            this.brillo(m.cx - m.dir * 50 * m.pe, m.py, 70 * u);
            await U.esperar(this, 900);
        },

        /* ── 2 · GOTAS: la luz atraviesa la lluvia ────────────────── */

        gotas: async function () {
            var scene = this, m = this.m(), u = m.u, R = this.R, modo = this.v.v2;
            this.modo = 'gotas';
            this.decirSuelto({ voz: 'zoe', texto: '¡Ahora la lluvia! Llena el prisma con gotas de agua.' });
            await U.esperar(this, 1200);
            if (!this.ctx.vivo()) return;
            var yPris = m.py + 20 * m.pe, xs = m.cx;
            if (modo === 'gotero') {
                this.decirSuelto({ voz: 'zeus', texto: '¡Toca el gotero para que caigan gotas!' });
                var go = this.pieza(function (g) { Arte.gotero(g); }, xs, m.topY, 0.01, 12); this.aparecer(go, u * 1.15, 100);
                var obj = [{ x: xs, y: m.topY, r: 100 * u }];
                this.fijarPaso('gotero', function () { return { desde: obj[0], hasta: obj[0] }; });
                await U.esperar(this, 500);
                await this.tocar(obj, 6, function (o, n) {
                    scene.tweens.add({ targets: go, scaleY: u * 1.0, scaleX: u * 1.25, duration: 90, yoyo: true });
                    scene.caerGota(xs, m.topY + 50 * u, yPris, function () { R.agua = Math.max(R.agua, n / 6); scene.pintarPrisma(); });
                }, 900);
                this.tweens.add({ targets: go, alpha: 0, duration: 300, onComplete: function () { go.destroy(); } });
            } else if (modo === 'nube') {
                this.decirSuelto({ voz: 'zeus', texto: '¡Frota la nube de lluvia sobre el prisma!' });
                var nu = this.pieza(function (g) { Arte.nubeLluvia(g); }, xs, m.topY, 0.01, 12); this.aparecer(nu, u * 1.2, 100);
                var zona = { x: xs - 90 * u, y: m.topY - 36 * u, w: 180 * u, h: 80 * u };
                this.fijarPaso('nube', function () { return { desde: { x: zona.x + zona.w * 0.25, y: zona.y + zona.h / 2 }, hasta: { x: zona.x + zona.w * 0.75, y: zona.y + zona.h / 2 } }; });
                await U.esperar(this, 500);
                await this.frotar(zona, 640 * u, function (k, p, tramo) {
                    nu.setPosition(lim(p.x, zona.x, zona.x + zona.w), zona.y + zona.h / 2);
                    if (tramo) scene.caerGota(lim(p.x, xs - 30 * m.pe, xs + 30 * m.pe), nu.y + 40 * u, yPris, function () { R.agua = Math.max(R.agua, k); scene.pintarPrisma(); });
                });
                this.tweens.add({ targets: nu, alpha: 0, duration: 300, onComplete: function () { nu.destroy(); } });
            } else {
                this.decirSuelto({ voz: 'zeus', texto: '¡Gira la llave para que salga el agua!' });
                var gr = this.pieza(function (g) { Arte.grifo(g); }, xs - 14 * u, m.topY + 6 * u, 0.01, 12); this.aparecer(gr, u * 1.1, 100);
                var wx = xs - 14 * u * 1.1 * 0, wy = m.topY - 40 * u, ru = this.pieza(function (g) { Arte.llaveRueda(g); }, wx, wy, 0.01, 13); this.aparecer(ru, u * 1.0, 150);
                this.fijarPaso('llave', function () { return { desde: { x: wx - 40 * u, y: wy }, hasta: { x: wx + 40 * u, y: wy } }; });
                await U.esperar(this, 500);
                await this.girar({ x: wx, y: wy }, 40 * u, Math.PI * 2 * 1.3, function (k, p, tramo) {
                    ru.setAngle(Math.atan2(p.y - wy, p.x - wx) * 180 / Math.PI + 90);
                    if (tramo) { S.agua(); scene.caerGota(xs + 22 * u, m.topY + 46 * u, yPris, function () { R.agua = Math.max(R.agua, k); scene.pintarPrisma(); }); }
                });
                [gr, ru].forEach(function (o) { scene.tweens.add({ targets: o, alpha: 0, duration: 300, onComplete: function () { o.destroy(); } }); });
            }
            if (!this.ctx.vivo()) return;
            R.agua = 1; this.pintarPrisma(); S.agua();
            this.decirSuelto({ voz: 'zoe', texto: '¡Mira! La luz atraviesa las gotas y se abre.' });
            this.crearBloques();
            await U.esperar(this, 700);
            S.luz(1); this.brillo(m.cx, m.py, 120 * u);
            await U.tween(this, { targets: R, abanico: 1, duration: 1100, ease: 'Sine.easeOut' });
            S.espectro();
            await U.esperar(this, 900);
        },

        /** Siete bloques de color en la columna, en el orden sorteado; los rayos del prisma llegan hasta ellos. */
        crearBloques: function () {
            var scene = this, m = this.m(), v = this.v;
            this.pos = []; this.guias = [];
            for (var i = 0; i < 7; i++) {
                var ci = v.orden[i], b = this.add.container(m.xc, this.slotY(i)).setDepth(12).setScale(0.01);
                var g = this.add.graphics(); Arte.bloque(g, ESP[ci].color, m.bw, m.bh); b.add(g); b.g = g;
                b.c = ci; b.color = ESP[ci].color; b.pi = i;
                this.tweens.add({ targets: b, scale: 1, duration: 450, delay: 60 * i, ease: 'Back.easeOut' });
                this.pos.push(b);
                var gd = this.add.container(m.xc + m.dir * (m.bw / 2 + 28 * m.u), this.slotY(i)).setDepth(12).setAlpha(0), gg = this.add.graphics();
                gg.fillStyle(ESP[i].color, 1); gg.fillCircle(0, 0, 11 * m.u); gg.lineStyle(2, 0xffffff, 0.9); gg.strokeCircle(0, 0, 11 * m.u);
                gd.add(gg); this.guias.push(gd);
                this.tweens.add({ targets: gd, alpha: 0.65, duration: 500, delay: 400 + 50 * i });
            }
        },

        /* ── 3 · COLORES: ordenar el espectro ─────────────────────── */

        slotMasCercano: function (y) {
            var m = this.m(), j = Math.round((y - m.y0 - m.bh / 2) / (m.bh + m.gap));
            return lim(j, 0, 6);
        },
        ordenado: function () { return this.pos.every(function (b, i) { return b.c === i; }); },
        primerError: function () { for (var i = 0; i < 7; i++) if (this.pos[i].c !== i) return i; return -1; },

        /** Intercambia el bloque `b` con el que ocupa la posición `j`. */
        cambiar: function (b, j) {
            var scene = this, m = this.m(), i = b.pi, o = this.pos[j];
            if (o === b) { this.tweens.add({ targets: b, x: m.xc, y: this.slotY(i), duration: 250, ease: 'Back.easeOut' }); return; }
            this.pos[i] = o; this.pos[j] = b; o.pi = i; b.pi = j;
            this.tweens.add({ targets: b, x: m.xc, y: this.slotY(j), duration: 320, ease: 'Back.easeOut' });
            this.tweens.add({ targets: o, x: m.xc, y: this.slotY(i), duration: 320, ease: 'Back.easeOut' });
            S.nota(b.c); void scene;
        },

        ordenar: async function () {
            var scene = this, m = this.m(), u = m.u, modo = this.v.v3;
            this.modo = 'ordenar';
            this.decirSuelto({ voz: 'zoe', texto: '¡Los colores salieron desordenados! Ordénalos como en el arcoíris: rojo, naranja, amarillo, verde, azul, añil y violeta.' });
            await U.esperar(this, 600);
            var consigna = modo === 'arrastrar' ? '¡Arrastra un color a su lugar para cambiarlo!' : (modo === 'intercambiar' ? '¡Toca dos colores para que se cambien de lugar!' : '¡Toca los colores en orden! Primero el rojo.');
            await U.esperar(this, 1800);
            this.decirSuelto({ voz: 'zeus', texto: consigna });
            var pos = this.pos, guias = this.guias, sel = null;
            function objetivo() {
                var i = scene.primerError(); if (i < 0) return null;
                var j = pos.filter(function (b) { return b.c === i; })[0].pi, bj = pos[j];
                if (modo === 'arrastrar') return { desde: { x: bj.x, y: bj.y }, hasta: { x: m.xc, y: scene.slotY(i) } };
                if (modo === 'intercambiar') {
                    if (sel && sel.c !== i) return { desde: { x: sel.x, y: sel.y }, hasta: { x: sel.x, y: sel.y } };
                    var t = sel ? pos[i] : bj; return { desde: { x: t.x, y: t.y }, hasta: { x: t.x, y: t.y } };
                }
                return { desde: { x: bj.x, y: bj.y }, hasta: { x: bj.x, y: bj.y } };
            }
            this.fijarPaso(modo, objetivo);
            function resaltarGuia() { guias.forEach(function (g, i) { var k = scene.primerError(); scene.tweens.killTweensOf(g); scene.tweens.add({ targets: g, scale: modo === 'tocar' && i === k ? 1.7 : 1, alpha: i < (k < 0 ? 7 : k) ? 1 : 0.65, duration: 200 }); }); }
            resaltarGuia();
            function buscar(p) { var r = null; pos.forEach(function (b) { if (Math.abs(p.x - b.x) < m.bw / 2 + 6 * u && Math.abs(p.y - b.y) < m.bh / 2 + 4 * u) r = b; }); return r; }
            await new Promise(function (resolver) {
                var activo = null, dx = 0, dy = 0, terminado = false;
                var pista = scene.pista(6500, function (cancelado) {
                    var o = objetivo(); if (!o) return Promise.resolve();
                    var d = { punto: o.desde, holdMs: 400, cancelado: cancelado };
                    if (modo === 'arrastrar') d.arrastre = { dx: o.hasta.x - o.desde.x, dy: o.hasta.y - o.desde.y, durMs: 1200 };
                    return scene.ctx.mano(d);
                });
                pista.reiniciar(3000);
                function fin() {
                    if (terminado) return; terminado = true;
                    scene.input.off('pointerdown', abajo); scene.input.off('pointermove', mueve); scene.input.off('pointerup', arriba); scene.input.off('pointerupoutside', arriba);
                    pista.parar(); scene.ctx.quitarMano(); resolver();
                }
                function revisa() { resaltarGuia(); if (scene.ordenado()) global.setTimeout(function () { if (scene.ordenado() && !activo) fin(); }, 500); }
                function abajo(p) {
                    var b = buscar(p);
                    if (!b) { scene.toqueLibre(p); return; }
                    pista.reiniciar(); scene.ctx.quitarMano();
                    if (modo === 'arrastrar') { activo = b; b.arrastrando = true; dx = b.x - p.x; dy = b.y - p.y; scene.tweens.killTweensOf(b); b.setDepth(40); S.clic(); return; }
                    if (modo === 'intercambiar') {
                        if (!sel) { sel = b; b.setDepth(30); scene.tweens.add({ targets: b, scaleX: 1.08, scaleY: 1.15, duration: 120 }); S.clic(); return; }
                        var a = sel; sel = null; scene.tweens.add({ targets: a, scaleX: 1, scaleY: 1, duration: 120 }); a.setDepth(12);
                        if (a !== b) { scene.cambiar(a, b.pi); revisa(); }
                        return;
                    }
                    var k = scene.primerError();
                    if (b.c === k) { if (b.pi !== k) scene.cambiar(b, k); scene.brillo(b.x, scene.slotY(k), 50 * u); revisa(); }
                    else { S.neutro(); scene.tweens.add({ targets: b, x: m.xc + 10 * u, duration: 60, yoyo: true, repeat: 3, onComplete: function () { b.x = m.xc; } }); }
                }
                function mueve(p) { if (activo) activo.setPosition(p.x + dx, p.y + dy); }
                function arriba() {
                    var b = activo; if (!b) return; activo = null; b.arrastrando = false; b.setDepth(12);
                    var j = scene.slotMasCercano(b.y); scene.cambiar(b, j); revisa();
                }
                scene.input.on('pointerdown', abajo); scene.input.on('pointermove', mueve); scene.input.on('pointerup', arriba); scene.input.on('pointerupoutside', arriba);
            });
            if (!this.ctx.vivo()) return;
            S.espectro(); this.presentador('Celebrar', 1600);
            this.pos.forEach(function (b, i) { scene.tweens.add({ targets: b, scale: 1.08, duration: 160, yoyo: true, delay: i * 90 }); scene.brillo(b.x, b.y, 50 * u); });
            this.guias.forEach(function (g) { scene.tweens.add({ targets: g, alpha: 0, duration: 400 }); });
            await U.esperar(this, 1500);
        },

        /* ── 4 · HIPÓTESIS: dos pistas, cinco tarjetas, escáner ───── */

        hipotesis: async function () {
            var scene = this, m = this.m(), u = m.u, v = this.v, R = this.R, modo = v.v4, P = m.G.pantalla;
            this.modo = 'hipotesis';
            // El banco se despeja: el prisma, la lámpara y los colores se guardan.
            var guardar = [this.lampC, this.prismC, this.postes, this.halo, this.espejoObj].concat(this.pos, this.guias);
            this.tweens.add({ targets: R, I: 0, abanico: 0, duration: 600 });
            guardar.forEach(function (o) { if (o && o.active) scene.tweens.add({ targets: o, alpha: 0, duration: 500 }); });
            await U.esperar(this, 700);
            // Pistas en la pantalla.
            var estilo = { fontFamily: 'Fredoka, Arial, sans-serif', fontSize: Math.round(Math.max(14, m.h * 0.026)) + 'px', color: '#24345a', fontStyle: 'bold' };
            var px = [P.x + P.w * 0.26, P.x + P.w * 0.74], py = P.y + P.h * 0.5, esc = Math.min(1.5, P.h / 140);
            var c1 = this.pieza(function (g) { Arte.pistaGotas(g); }, px[0], py, 0.01, 14), c2 = this.pieza(function (g) { Arte.pistaColores(g); }, px[1], py, 0.01, 14);
            var t1 = this.add.text(px[0], py + 56 * esc, 'Pista 1', estilo).setOrigin(0.5).setDepth(15).setAlpha(0), t2 = this.add.text(px[1], py + 56 * esc, 'Pista 2', estilo).setOrigin(0.5).setDepth(15).setAlpha(0);
            this.aparecer(c1, esc, 0); this.aparecer(c2, esc, 200); this.tweens.add({ targets: [t1, t2], alpha: 1, duration: 400, delay: 300 });
            this.pistasObj = [c1, c2, t1, t2];
            S.clic();
            await this.ctx.decir({ voz: 'zoe', texto: 'Pista 1: Aparece en el cielo cuando la luz del sol atraviesa las gotas de lluvia. Pista 2: Tiene 7 colores ordenados. ¿Qué elemento es?' }, { minMs: 600 });
            if (!this.ctx.vivo()) return;
            // El escáner y las cinco tarjetas.
            var es = this.pieza(function (g) { Arte.escaner(g); }, m.scan.x, m.scan.y + 4 * u, 0.01, 11); this.aparecer(es, u * 1.1, 0);
            var ty = m.banco - 58 * u * 1.15, xs = [0.18, 0.34, 0.5, 0.66, 0.82];
            var cartas = v.cartas.map(function (id, i) {
                var c = scene.pieza(function (g) { Arte.tarjeta(g, id); }, xs[i] * m.w, -80, u * 1.15, 12);
                c.id = id; c.rad = 70 * u; c.prof = 12; c.casa = { x: xs[i] * m.w, y: ty };
                scene.tweens.add({ targets: c, y: ty, duration: 600, delay: 150 * i, ease: 'Bounce.easeOut' });
                return c;
            });
            this.cartas = cartas;
            await U.esperar(this, 1300);
            var bueno = cartas.filter(function (c) { return c.id === 'arcoiris'; })[0];
            this.decirSuelto({ voz: 'zeus', texto: modo === 'escaner' ? '¡Lleva al escáner la tarjeta que cumple las dos pistas!' : '¡Toca la tarjeta que cumple las dos pistas!' });
            var centro = { x: m.scan.x, y: m.scan.y + 30 * u };
            function no(o) {
                S.neutro(); scene.tweens.add({ targets: o, angle: { from: -9, to: 9 }, duration: 90, yoyo: true, repeat: 2, onComplete: function () { o.setAngle(0); } });
                scene.decirSuelto({ voz: 'zeus', texto: FRASE_NO[o.id] || '¿Cuál se forma con la lluvia y tiene 7 colores ordenados? Revisa las pistas.' });
                return false;
            }
            async function exito(o) {
                o.setDepth(41); scene.ctx.quitarMano();
                await U.volarA(scene, o, centro.x, centro.y - 30 * u, 480, u * 1.0, null, 60);
                S.escaner();
                var barra = scene.add.rectangle(centro.x, centro.y - 30 * u, 150 * u, 5 * u, 0x74e0ff, 0.95).setDepth(44);
                scene.tweens.add({ targets: barra, y: centro.y - 90 * u, duration: 500, yoyo: true, repeat: 1, onComplete: function () { barra.destroy(); } });
                await U.esperar(scene, 1700);
                scene.tweens.add({ targets: o, alpha: 0, scale: 0.01, duration: 300, onComplete: function () { o.destroy(); } });
                for (var i = 0; i < 7; i++) (function (i) {
                    var r = scene.add.rectangle(centro.x, centro.y - 40 * u, 8 * u, 10 * u, ESP[i].color, 0.9).setDepth(43);
                    scene.tweens.add({ targets: r, y: P.y + P.h * 0.55, x: centro.x + (i - 3) * 24 * u, scaleY: 18, alpha: 0, duration: 800, delay: i * 60, onComplete: function () { r.destroy(); } });
                })(i);
                await U.esperar(scene, 600);
                S.espectro(); scene.pistasObj.forEach(function (q) { scene.tweens.add({ targets: q, alpha: 0, duration: 400 }); });
                await U.tween(scene, { targets: scene.arco, t: 1, duration: 1800, ease: 'Sine.easeInOut' });
                scene.brillo(P.x + P.w / 2, P.y + P.h * 0.6, P.w * 0.4); S.tada(); scene.presentador('Celebrar', 2000);
                U.confeti(scene, 60);
                await U.esperar(scene, 1500);
                return true;
            }
            if (modo === 'escaner') {
                this.fijarPaso('escaner', function () { return bueno.hecho ? null : { desde: { x: bueno.x, y: bueno.y }, hasta: centro }; });
                await this.arrastrarA(cartas, [{ x: centro.x, y: centro.y - 20 * u, r: 150 * u }], function (o) { return o.id === 'arcoiris' ? exito(o) : no(o); }, 1);
            } else {
                var obj = cartas.map(function (o) { return { x: o.casa.x, y: o.casa.y, r: 80 * u, o: o, bueno: o.id === 'arcoiris' }; });
                this.fijarPaso('tocar', function () { return { desde: { x: bueno.x, y: bueno.y }, hasta: { x: bueno.x, y: bueno.y } }; });
                await this.elegir(obj, function (d) { return d.bueno ? exito(d.o) : no(d.o); });
            }
            if (!this.ctx.vivo()) return;
            cartas.forEach(function (c) { if (c.active && c.id !== 'arcoiris') scene.tweens.add({ targets: c, alpha: 0, y: c.y + 60, duration: 400, onComplete: function () { c.destroy(); } }); });
            this.tweens.add({ targets: es, alpha: 0, duration: 400 });
        },

        /* ── Álbum de descubrimientos ─────────────────────────────── */

        medalla: function (clave) {
            var c = this.add.container(0, 0).setDepth(50), g = this.add.graphics();
            g.fillStyle(0x000000, 0.28); g.fillCircle(2, 4, 28); g.fillStyle(0xffd43b, 1); g.fillCircle(0, 0, 28); g.fillStyle(0xeef3ff, 1); g.fillCircle(0, 0, 23);
            g.lineStyle(3, 0xf08c00, 1); g.strokeCircle(0, 0, 28);
            c.add(g);
            var ic = Arte.pieza(this, function (gg) { Arte.medalla(gg, clave); }, 1);
            ic.setScale(clave === 'colores' ? 0.3 : 0.32).setPosition(0, clave === 'gotas' ? 3 : (clave === 'arcoiris' ? 4 : 0)); c.add(ic);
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
            var nombres = ['La luz', 'Las gotas', 'Los colores', 'El arcoíris'];
            var tEst = Math.max(28, Math.min(38, Math.round(m.h * 0.05))), y0 = 23 + tEst + 10;
            var ph = Math.min(280, Math.max(160, m.h * 0.34)), pw = Math.min(m.w * 0.64, 780), cx = m.w * 0.5, cy = y0 + ph / 2;
            var escMed = Math.min(2.3, ph * 0.2 / 28);
            var panel = this.add.graphics().setDepth(45).setAlpha(0);
            panel.fillStyle(0x24345a, 0.86); panel.fillRoundedRect(cx - pw / 2, cy - ph / 2, pw, ph, 26); panel.lineStyle(5, 0xffd43b, 1); panel.strokeRoundedRect(cx - pw / 2, cy - ph / 2, pw, ph, 26);
            var estilo = { fontFamily: 'Fredoka, Arial, sans-serif', fontSize: Math.round(Math.max(16, m.h * 0.028)) + 'px', color: '#ffffff', fontStyle: 'bold', stroke: '#24345a', strokeThickness: 5 };
            var titulo = this.add.text(cx, y0 + ph * 0.14, '¡Mi laboratorio de luz!', Object.assign({}, estilo, { fontSize: Math.round(Math.max(22, m.h * 0.045)) + 'px', color: '#ffe066' })).setOrigin(0.5).setDepth(51).setAlpha(0);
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
            await this.ctx.decir({ voz: 'zoe', texto: '¡Mira tu álbum! Encendiste la luz, la hiciste pasar por las gotas, ordenaste los colores y descubriste el arcoíris.' });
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
            var scene = this, m = this.m(), ctx = this.ctx, t = ctx.textos || {}, u = m.u, R = this.R;
            this.modo = 'demo';
            var nb = this.pieza(function (g) { Arte.nube(g); }, m.dir > 0 ? 0.3 * m.w : 0.7 * m.w, m.py, u * 1.25, 12);
            this.nubes = [nb]; R.I = 1;
            var limpiar = function () { ctx.quitarMano(); scene.nubes = []; if (nb.active) scene.tweens.add({ targets: nb, alpha: 0, duration: 300, onComplete: function () { nb.destroy(); } }); scene.tweens.add({ targets: R, I: 0, duration: 400 }); scene.modo = ''; };
            this.decirSuelto({ voz: 'zoe', texto: t.demostracion || '¡Mira! Aparto la nube para que pase la luz.' });
            await U.esperar(this, 500);
            if (!ctx.vivo() || !ctx.enDemo()) return limpiar();
            var dest = { x: m.lx + m.dir * 0.02 * m.w, y: m.h * 0.3 };
            await ctx.mano({ punto: { x: nb.x, y: nb.y }, holdMs: 300, arrastre: { dx: dest.x - nb.x, dy: dest.y - nb.y, durMs: 1100, soltarEnDestino: true }, onDuranteArrastre: function () { scene.tweens.add({ targets: nb, x: dest.x, y: dest.y, scale: u * 0.6, duration: 1100, ease: 'Sine.easeInOut' }); } });
            S.fiu(); nb.hecho = true;
            if (ctx.vivo() && ctx.enDemo()) await ctx.decir({ voz: 'zoe', texto: t.demostracionFin || '¡Ahora te toca a ti!' }, { minMs: 900 });
            limpiar();
            await U.esperar(this, 400);
        },

        jugar: async function () {
            var pasos = [
                { f: 'luz', icono: 'luz', frase: { voz: 'zeus', texto: '¡El rayo llegó al prisma! Es luz blanca del sol.' } },
                { f: 'gotas', icono: 'gotas', frase: { voz: 'zoe', texto: '¡La luz atravesó las gotas y se abrió en colores!' } },
                { f: 'ordenar', icono: 'colores', frase: { voz: 'zeus', texto: '¡Siete colores bien ordenados!' } },
                { f: 'hipotesis', icono: 'arcoiris', frase: { voz: 'zoe', texto: '¡Excelente! Descubriste el arcoíris mediante el análisis óptico.' } }
            ];
            this.decirSuelto((this.reto && this.reto.presentacion) || { voz: 'zoe', texto: '¡Enciende el radar de luz!' });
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
            this.ctx.decir({ voz: 'zoe', texto: '¡Excelente! Descubriste el arcoíris: luz del sol, gotas de lluvia y siete colores ordenados.' });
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
            L().titulo(this, '¡Analista de la luz!', { y: m.h - 46, x: (m.w - 140) / 2, ancho: m.w - 190 });
            await U.esperar(this, 4200);
            S.parar();
            this.bailarines.forEach(function (b) { if (b.pj) b.pj.visible(false); });
        },

        estado: function () {
            var obj = null;
            try { obj = this.objetivoFn ? this.objetivoFn() : null; } catch (e) { obj = null; }
            var R = this.R || {};
            return { modo: this.modo, paso: this.paso || '', objetivo: obj, entrada: this.diagEntrada, lado: this.v.lado, v1: this.v.v1, v2: this.v.v2, v3: this.v.v3, v4: this.v.v4, orden: this.v.orden, actual: this.pos.map(function (b) { return b.c; }), I: R.I, agua: R.agua, abanico: R.abanico, aciertos: this.aciertos };
        }
    };

    global.PedniaEspectro = B.crearMotor({ id: 'espectro', fondo: '#e6e0ff', extras: true, escena: escena });
})(typeof window !== 'undefined' ? window : this);
