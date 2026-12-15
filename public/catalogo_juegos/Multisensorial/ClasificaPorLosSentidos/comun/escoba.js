/**
 * «La escoba de la cocina» — Canasta del Olfato (3-4 años).
 *
 * El gatito tiró cosas al piso de la cocina, y siguen cayendo. El niño BARRE con el dedo (una escoba
 * sigue su dedo y empuja con física lo que toca) y lleva lo que huele hasta la canasta de la nariz.
 * Lo que no huele rebota en la canasta, hace lo suyo y vuelve al piso (sin castigo). Un toque sobre
 * un objeto le da un empujón hacia la canasta.
 *
 * Arte del diseñador (img/diseno): fondo del salón de juegos, cepillo, canasta y nariz. La canasta cambia
 * de lado en cada partida para que el niño no se aprenda dónde queda.
 */
(function (global) {
    'use strict';

    var K = global.SentidosKit;
    var Ut = global.PedniaParejaBase.util;
    var esperar = Ut.esperar;
    var tw = Ut.tween;

    var DIR = 'img/diseno/';
    var VER = '?v=20261215';
    var FW = 1280, FH = 720;
    var ARTE = [
        ['cs:fondo', 'fondo.svg', 1920, 1080], ['cs:cepillo', 'cepillo.svg', 152, 486],
        ['cs:canasta', 'canasta.svg', 711, 345], ['cs:nariz', 'nariz.svg', 369, 489]
    ];
    var CANASTA_H = 230.3 / 473.8;     // alto / ancho del dibujo de la canasta
    var NARIZ_H = 488.9 / 369.1;

    var escena = {
        precargar: function () {
            var self = this;
            ARTE.forEach(function (a) { if (!self.textures.exists(a[0])) self.load.svg(a[0], DIR + a[1] + VER, { width: a[2], height: a[3] }); });
        },

        /** Fondo 1280×720 a pantalla completa (cover, centrado). */
        mapa: function () {
            var w = this.scale.width, h = this.scale.height;
            var k = Math.max(w / FW, h / FH), dw = FW * k, dh = FH * k;
            var ox = (w - dw) / 2, oy = (h - dh) / 2;
            return { k: k, ox: ox, oy: oy, dw: dw, dh: dh, sx: function (x) { return ox + x * k; }, sy: function (y) { return oy + y * k; } };
        },

        iniciar: function () {
            // En cada partida la canasta queda de un lado distinto y a otra altura.
            this.lado = Math.random() < 0.5 ? 'izq' : 'der';
            this.alzado = Math.random();
            this.suelo = [];
            this.reunidos = [];
            this.barriendo = null;
            this.ultimoSpawn = 0;
        },

        calcular: function () {
            var W = this.scale.width, H = this.scale.height;
            var F = this.mapa();
            var L = { W: W, H: H, F: F };
            L.pres = W >= 900 ? { x: W - 88, piso: H - 70, alto: Math.min(165, H * 0.28), giro: 0.35 } : null;
            L.der = L.pres ? W - 168 : W - 16;
            L.tam = Math.max(74, Math.min(104, H * 0.14));
            L.yPiso = Math.round(F.sy(468));
            var cw = Math.round(Math.max(130, Math.min(190, W * 0.14)));
            var izq = this.lado === 'izq';
            L.izq = izq;
            L.canasta = { x: izq ? Math.round(cw * 0.5 + 60) : Math.round(L.der - 92), y: Math.round(F.sy(570 + 40 * (this.alzado || 0))), w: cw };
            L.area = {
                x0: izq ? L.canasta.x + cw * 0.15 : L.tam * 0.95,
                x1: izq ? L.der - L.tam * 0.6 : L.canasta.x - cw * 0.15,
                y0: F.sy(500), y1: Math.min(H - L.tam * 0.6, F.sy(655))
            };
            L.bocina = { x: -99, y: -99, r: 1 };
            return L;
        },

        armar: function (reubicar) {
            var L = this.L = this.calcular();
            var keep = this.limpiarEscenario();
            this.montarVida(keep);
            // Salón de juegos del diseñador.
            var F = L.F;
            keep(this.add.image(F.ox, F.oy, 'cs:fondo').setOrigin(0).setDisplaySize(F.dw, F.dh).setDepth(0));
            this.ambiente(keep, F);
            this.cepillo = keep(this.add.image(-99, -99, 'cs:cepillo').setOrigin(0.5, 0.94).setDepth(66).setVisible(false));
            this.cepillo.setDisplaySize(L.tam * 2.0 * 0.314, L.tam * 2.0);
            this.polvo = [];
            this.cana = this.canasta(keep, 'olfato', L.canasta.x, L.canasta.y, L.canasta.w);
            this.montarHud(keep);
            this.sembrarMotes(keep, 8, { x: 0, y: L.yPiso, w: L.W, h: L.H - L.yPiso, depth: 8 }, 0xfff9db);
        },

        /** Vida del salón: luz que entra por la ventana y destellos sobre la alfombra. */
        ambiente: function (keep, F) {
            var self = this;
            var luz = keep(this.add.graphics().setDepth(2).setBlendMode(Phaser.BlendModes.ADD));
            luz.fillStyle(0xfff3bf, 1);
            luz.fillPoints([{ x: F.sx(420), y: F.sy(224) }, { x: F.sx(840), y: F.sy(224) }, { x: F.sx(1010), y: F.sy(560) }, { x: F.sx(520), y: F.sy(560) }], true);
            luz.setAlpha(0.035);
            this.luzVentana = luz;
            this.brillos = [];
            for (var i = 0; i < 7; i++) {
                var b = keep(this.add.image(F.sx(90 + Math.random() * 1100), F.sy(520 + Math.random() * 150), global.PedniaArte.textura(this, 'chispa', 64))
                    .setDepth(3).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setDisplaySize(22 * F.k, 22 * F.k));
                b.fase = Math.random() * 20; b.vel = 0.8 + Math.random() * 1.2;
                this.brillos.push(b);
            }
        },

        /** La canasta del diseñador con la nariz asomando por detrás. */
        canasta: function (keep, s, x, y, w) {
            var self = this;
            var h = w * CANASTA_H;
            keep(this.add.ellipse(x, y + h * 0.54, w * 1.04, h * 0.22, 0x000000, 0.2).setDepth(40));
            var nw = w * 0.58, nh = nw * NARIZ_H;
            var nariz = keep(this.add.image(x, y + h * 0.1, 'cs:nariz').setOrigin(0.5, 1).setDepth(41));
            var bs = nw / this.textures.get('cs:nariz').getSourceImage().width;
            nariz.setScale(bs);
            var cesta = keep(this.add.image(x, y, 'cs:canasta').setDepth(42).setDisplaySize(w, h));
            var o = { id: s, cont: nariz, ocupado: false, fase: 0 };
            o.actualizar = function (t) {
                if (o.ocupado || !nariz.active) return;
                var p = Math.sin(t / 650);
                nariz.setScale(bs * (1 + 0.025 * p), bs * (1 - 0.03 * p));
                nariz.angle = Math.sin(t / 1700) * 1.5;
            };
            o.reaccion = function (tipo) {
                if (!nariz.active || o.ocupado) return;
                o.ocupado = true;
                var fin = function () { if (nariz.active) { nariz.angle = 0; nariz.setScale(bs); } o.ocupado = false; };
                if (tipo === 'error') {
                    self.tweens.add({ targets: nariz, angle: { from: -9, to: 9 }, duration: 90, yoyo: true, repeat: 3, onComplete: fin });
                } else {
                    // olfatea y suelta un aroma
                    self.tweens.add({ targets: nariz, scaleX: bs * 1.16, scaleY: bs * 1.2, duration: 220, yoyo: true, repeat: 1, ease: 'Sine.easeInOut', onComplete: fin });
                    self.tweens.add({ targets: cesta, scaleY: cesta.scaleY * 0.94, duration: 120, yoyo: true });
                    Ut.aroma(self, x, y - h * 0.5 - nh * 0.3, { n: 5, color: 0xcc5de8, tam: 26, alto: 90, depth: 80 });
                }
            };
            (this.organos = this.organos || []).push(o);
            return { x: x, y: y, w: w, h: h, boca: { x: x, y: y - h * 0.42 }, organo: o, s: s };
        },

        /* ── Objetos en el piso ── */

        visibles: function () { return this.suelo.filter(function (a) { return a.cont.active; }).map(function (a) { return a.id; }); },

        lugarLibre: function () {
            var A = this.L.area, mejor = null, dm = -1, self = this;
            for (var k = 0; k < 10; k++) {
                var p = { x: A.x0 + Math.random() * (A.x1 - A.x0 - this.L.tam * 0.8), y: A.y0 + Math.random() * (A.y1 - A.y0) };
                var d = Math.min.apply(null, [9999].concat(this.suelo.filter(function (a) { return a.cont.active; }).map(function (a) { return Math.hypot(a.cont.x - p.x, a.cont.y - p.y); })));
                if (d > dm) { dm = d; mejor = p; }
            }
            return mejor;
        },

        aparece: async function (id, lugar) {
            var L = this.L;
            var a = this.crearCosa(id, lugar.x, lugar.y - L.H * 0.4, L.tam, { depth: 30 });
            a.vx = 0; a.vy = 0; a.cae = true; a.inmune = 0;
            a.cont.setAlpha(0);
            this.suelo.push(a);
            tw(this, { targets: a.cont, alpha: 1, duration: 150 });
            K.ruido({ f: 800, q: 1, dur: 0.06, vol: 0.05 });
            await tw(this, { targets: a.cont, y: lugar.y, duration: 620, ease: 'Bounce.easeOut' });
            a.cae = false;
        },

        arrancar: async function (nv) {
            var L = this.L;
            this.suelo = [];
            this.ultimoSpawn = this.time.now;
            for (var i = 0; i < nv.vis; i++) {
                var id = this.sacar(this.visibles());
                if (!id) break;
                var lugar = nv.demo ? { x: L.area.x0 + (L.area.x1 - L.area.x0) * (0.25 + 0.3 * i), y: (L.area.y0 + L.area.y1) / 2 + (i % 2 ? 50 : -30) } : this.lugarLibre();
                this.aparece(id, lugar);
                await esperar(this, 220);
            }
            await esperar(this, 500);
        },

        prepararNivel: async function () {
            await this.retirar(this.suelo);
            this.suelo = [];
            this.barriendo = null;
        },

        alTerminarNivel: async function () {
            await this.retirar(this.suelo);
            this.suelo = [];
            this.barriendo = null;
        },

        /* ── Barrer ── */

        alTocar: function (p) {
            if (this.fase !== 'jugar') return;
            var tocado = this.cosaEn(this.suelo.filter(function (a) { return !a.cae; }), p.x, p.y, this.L.tam * 0.6);
            this.barriendo = { x: p.x, y: p.y, ang: 0, mov: 0, tocado: tocado, t0: this.time.now };
        },

        alMover: function (p) {
            var b = this.barriendo;
            if (!b) return;
            var dx = p.x - b.x, dy = p.y - b.y;
            b.mov += Math.hypot(dx, dy);
            if (Math.hypot(dx, dy) > 2) b.ang = Math.atan2(dy, dx);
            var R = this.L.tam * 0.8;
            this.suelo.forEach(function (a) {
                if (a.cae || !a.cont.active) return;
                var rx = a.cont.x - p.x, ry = a.cont.y - p.y, d = Math.hypot(rx, ry);
                if (d < R) {
                    a.vx += dx * 10 + (rx / (d || 1)) * 90;
                    a.vy += dy * 10 + (ry / (d || 1)) * 90;
                    var v = Math.hypot(a.vx, a.vy);
                    if (v > 760) { a.vx *= 760 / v; a.vy *= 760 / v; }
                }
            });
            if (b.mov > 60 && !b.sono) { b.sono = true; K.efecto(this, 'whoosh'); }
            b.x = p.x; b.y = p.y;
        },

        alSoltar: function () {
            var b = this.barriendo;
            this.barriendo = null;
            if (!b) return;
            if (b.mov < 14 && b.tocado && !b.tocado.cae && b.tocado.cont.active) {   // un toque: empujón hacia la canasta
                var a = b.tocado, c = this.cana;
                var dx = c.x - a.cont.x, dy = c.y - a.cont.y, d = Math.hypot(dx, dy) || 1;
                a.vx = dx / d * 620; a.vy = dy / d * 620;
                K.efecto(this, 'whoosh');
            }
        },

        entra: async function (a) {
            if (a.dentro) return;
            a.dentro = true; a.cae = true;
            var c = this.cana;
            if (this.sentidoDe(a.id) === 'olfato') {
                this.suelo = this.suelo.filter(function (f) { return f !== a; });
                await this.entrarCanasta(a, c);
                await this.clasificar(a.id, 'olfato', { x: c.boca.x, y: c.boca.y - 60 });
                return;
            }
            // no huele: la canasta lo rechaza
            a.vx = (this.L.izq ? 1 : -1) * (380 + Math.random() * 120); a.vy = (Math.random() - 0.5) * 300;
            a.inmune = this.time.now + 900;
            if (c.organo) c.organo.reaccion('error');
            tw(this, { targets: a.cont, angle: 360, duration: 500 }).then(function () { a.cont.angle = 0; });
            await this.clasificar(a.id, 'olfato', { x: a.cont.x - 10, y: a.cont.y - 40 });
            a.dentro = false; a.cae = false;
        },

        /** Nubecita de polvo detrás del cepillo. */
        nubecita: function (x, y) {
            var c = this.add.circle(x + (Math.random() - 0.5) * 30, y + 14, 5 + Math.random() * 6, 0xffffff, 0.55).setDepth(65);
            this.tweens.add({ targets: c, y: c.y - 24, scale: 2.4, alpha: 0, duration: 520, onComplete: function () { c.destroy(); } });
        },

        alAcertar: async function () { this.cameras.main.shake(90, 0.002); },

        /* ── Ayudas ── */

        mostrarPista: function (cancelada) {
            if (this.fase !== 'jugar') return Promise.resolve();
            var self = this, c = this.cana;
            var a = this.suelo.filter(function (f) { return f.cont.active && !f.cae && self.sentidoDe(f.id) === 'olfato'; })[0];
            if (!a) return esperar(this, 900);
            this.tweens.add({ targets: a.cont, scale: 1.18, duration: 220, yoyo: true, repeat: 2 });
            if (!this.ayuda) return esperar(this, 900);
            var sg = this.L.izq ? -1 : 1;
            return this.manoDe(cancelada, { x: a.cont.x + 40 * sg, y: a.cont.y }, { x: c.x - sg * c.w * 0.5, y: c.y });
        },

        demoPaso: function () {
            var self = this, c = this.cana;
            var a = this.suelo.filter(function (f) { return self.sentidoDe(f.id) === 'olfato'; })[0];
            if (!a) return null;
            return {
                desde: { x: a.cont.x + (self.L.izq ? -50 : 50), y: a.cont.y }, hasta: { x: c.x - (self.L.izq ? -1 : 1) * c.w * 0.3, y: c.y }, durMs: 1100,
                hacer: async function () {
                    var dx = c.x - a.cont.x, dy = c.y - a.cont.y, d = Math.hypot(dx, dy) || 1;
                    a.vx = dx / d * 640; a.vy = dy / d * 640;
                    K.efecto(self, 'whoosh');
                    await self.hasta(function () { return !a.cont.active; }, 3500);
                }
            };
        },

        /* ── Final: todo lo barrido vuelve a entrar en fila ── */

        escenaFinal: async function () {
            var self = this, L = this.L;
            await this.retirar(this.suelo);
            this.suelo = [];
            var ids = this.reunidosUnicos(4).map(function (r) { return r.id; });
            if (!ids.length) ids = ['flor', 'perfume', 'rosa'];
            var A = L.area;
            var lug = ids.map(function (id, i) { return { x: A.x0 + (A.x1 - A.x0) * (i + 0.5) / ids.length, y: (A.y0 + A.y1) / 2 }; });
            var cosas = await this.celebrarObjetos(ids, lug, L.tam);
            for (var i = 0; i < cosas.length; i++) {
                if (!this.sigue()) return;
                await this.entrarCanasta(cosas[i], this.cana);
            }
            K.efecto(this, 'achis');
            Ut.aroma(this, this.cana.x, this.cana.y - this.cana.h * 0.5, { n: 10, color: 0xcc5de8, tam: 40, alto: 160, depth: 80 });
            this.cana.organo.reaccion('acierto');
            K.efecto(this, 'celebracion');
            Ut.confeti(this, 90);
            await esperar(this, 1500);
        },

        estadoExtra: function () {
            return {
                canasta: { x: Math.round(this.cana.x), y: Math.round(this.cana.y) },
                suelo: this.suelo.filter(function (a) { return a.cont.active; }).map(function (a) { return { id: a.id, x: Math.round(a.cont.x), y: Math.round(a.cont.y), cae: !!a.cae }; })
            };
        },

        paso: function (time, dt) {
            var L = this.L, A = L.area, self = this;
            var sec = Math.min(0.05, (dt || 16) / 1000);
            var cp = this.cepillo;
            if (cp && cp.active) {
                var b = this.barriendo;
                cp.setVisible(!!b);
                if (b) {
                    // el cepillo se inclina hacia donde lo mueves y las cerdas ondulan
                    var vx = (b.x - (b.px == null ? b.x : b.px)) / Math.max(0.001, sec);
                    b.px = b.x;
                    b.incl = (b.incl || 0) * 0.85 + Math.max(-28, Math.min(28, vx * 0.03)) * 0.15;
                    cp.setPosition(b.x, b.y);
                    cp.angle = b.incl;
                    cp.scaleX = (L.tam * 2.0 * 0.314) / cp.width * (1 + 0.04 * Math.sin(time / 70));
                    if (Math.abs(vx) > 160 && time - (b.ultPolvo || 0) > 90) { b.ultPolvo = time; this.nubecita(b.x, b.y + 8); }
                }
            }
            if (this.luzVentana && this.luzVentana.active && !Ut.reducido()) {
                this.luzVentana.setAlpha(0.03 + 0.02 * Math.sin(time / 1500));
                var Fm = L.F;
                this.brillos.forEach(function (s) {
                    s.setAlpha(Math.pow(Math.abs(Math.sin(time / 1000 * s.vel + s.fase)), 4) * 0.7);
                });
            }
            this.suelo.forEach(function (a) {
                if (!a.cont.active || a.cae) return;
                var f = Math.exp(-sec * 2.7);
                a.vx *= f; a.vy *= f;
                if (Math.hypot(a.vx, a.vy) < 4) { a.vx = 0; a.vy = 0; }
                a.cont.x += a.vx * sec; a.cont.y += a.vy * sec;
                if (a.cont.x < A.x0) { a.cont.x = A.x0; a.vx = Math.abs(a.vx) * 0.5; }
                if (a.cont.y < A.y0) { a.cont.y = A.y0; a.vy = Math.abs(a.vy) * 0.5; }
                if (a.cont.y > A.y1) { a.cont.y = A.y1; a.vy = -Math.abs(a.vy) * 0.5; }
                if (a.cont.x > A.x1) { a.cont.x = A.x1; a.vx = -Math.abs(a.vx) * 0.5; }
                // rescate: si se queda pegado a una pared (donde el dedo no llega), se desliza hacia el centro
                var cerca = a.cont.x - A.x0 < 14 || a.cont.y - A.y0 < 14 || A.y1 - a.cont.y < 14 || A.x1 - a.cont.x < 14;
                a.pared = cerca && Math.hypot(a.vx, a.vy) < 30 ? (a.pared || 0) + sec : 0;
                if (a.pared > 2.2) {
                    var cx = (A.x0 + A.x1) / 2, cy = (A.y0 + A.y1) / 2, dd = Math.hypot(cx - a.cont.x, cy - a.cont.y) || 1;
                    a.vx = (cx - a.cont.x) / dd * 260; a.vy = (cy - a.cont.y) / dd * 260; a.pared = 0;
                }
                a.cont.angle = Math.max(-25, Math.min(25, a.vx * 0.04));
                var c = self.cana;
                if (self.fase === 'jugar' && time > a.inmune && Math.hypot(a.cont.x - c.x, (a.cont.y - c.y) * 0.6) < c.w * 0.5) self.entra(a);

            });
            // separación suave entre objetos
            for (var i = 0; i < this.suelo.length; i++) for (var j = i + 1; j < this.suelo.length; j++) {
                var p = this.suelo[i], q = this.suelo[j];
                if (!p.cont.active || !q.cont.active || p.cae || q.cae) continue;
                var dx = q.cont.x - p.cont.x, dy = q.cont.y - p.cont.y, d = Math.hypot(dx, dy), m = L.tam * 0.78;
                if (d < m && d > 0.1) { var e = (m - d) / 2; p.cont.x -= dx / d * e; p.cont.y -= dy / d * e; q.cont.x += dx / d * e; q.cont.y += dy / d * e; }
            }
            var nv = this.nv;
            if (nv && !nv.demo && this.fase === 'jugar') {
                var n = this.suelo.filter(function (a) { return a.cont.active; }).length;
                if (n < nv.vis && time - this.ultimoSpawn > 1100 / nv.vel) {
                    var id = this.sacar(this.visibles());
                    if (id) { this.ultimoSpawn = time; this.aparece(id, this.lugarLibre()); }
                }
            }
        }
    };

    K.crear({ id: 'escoba', fondo: '#ffe8cc', escena: escena });
})(typeof window !== 'undefined' ? window : this);
