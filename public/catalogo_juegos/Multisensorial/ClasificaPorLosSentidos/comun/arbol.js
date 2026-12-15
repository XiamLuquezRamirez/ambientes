/**
 * «El árbol de las maravillas» — Canasta de la Vista (3-4 años).
 *
 * De las ramas de un árbol cuelgan objetos que van brotando sin parar. El niño SACUDE (frota el dedo
 * de lado a lado sobre un objeto, o lo toca varias veces) y el objeto cae. Lo que SOLO se ve (arcoíris,
 * sol, estrella…) cae en la canasta del ojo; lo demás cae al pasto, hace lo suyo (suena, huele…) y rueda
 * fuera para dar lugar a otro (sin castigo).
 */
(function (global) {
    'use strict';

    var K = global.SentidosKit;
    var Ut = global.PedniaParejaBase.util;
    var esperar = Ut.esperar;
    var tw = Ut.tween;
    var UMBRAL = 250;
    var ART = { w: 1280, h: 720 };

    var escena = {
        iniciar: function () {
            this.frutas = [];
            this.slots = [];
            this.reunidos = [];
            this.sacudiendo = null;
        },

        precargar: function () {
            var C = this.load, D = 'img/diseno/';
            C.svg('ar_fondo', D + 'fondo.svg', { width: 1920, height: 1080 });
            C.svg('ar_canasto', D + 'canasto.svg', { width: 512, height: 512 });
            C.svg('ar_ojo', D + 'ojo_base.svg', { width: 512, height: 512 });
            C.svg('ar_iris', D + 'ojo_iris.svg', { width: 512, height: 512 });
            for (var i = 1; i <= 5; i++) C.svg('ar_mar' + i, D + 'mariposa' + i + '.svg', { width: 160, height: 160 });
        },

        calcular: function () {
            var W = this.scale.width, H = this.scale.height;
            var L = { W: W, H: H };
            // Encaje del dibujo 1280×720 (cubre sin deformar y conserva el árbol de la izquierda).
            var k = Math.max(W / ART.w, H / ART.h);
            L.k = k; L.ox = (W - ART.w * k) * 0.1; L.oy = (H - ART.h * k) / 2;
            L.X = function (a) { return L.ox + a * k; };
            L.Y = function (a) { return L.oy + a * k; };
            L.pres = W >= 900 ? { x: W - 88, piso: H - 70, alto: Math.min(165, H * 0.28), giro: 0.35 } : null;
            L.der = L.pres ? W - 168 : W - 16;
            L.horizonte = Math.round(L.Y(400));
            L.suelo = Math.round(L.Y(640));
            L.arbol = { x: Math.round(L.X(250)), y: Math.round(L.Y(170)), R: Math.round(150 * k) };
            L.tam = Math.max(70, Math.min(126, H * 0.15));
            L.canasta = { x: Math.round(Math.min(L.der - 90, L.W * 0.76)), y: Math.round(H * 0.78), w: Math.round(Math.max(130, Math.min(190, L.W * 0.14))) };
            L.bocina = { x: -99, y: -99, r: 1 };
            return L;
        },

        armar: function (reubicar) {
            var L = this.L = this.calcular();
            var keep = this.limpiarEscenario();
            var V = this.montarVida(keep);
            var k = L.k, X = L.X, Y = L.Y;
            // Fondo del diseño: el árbol, las colinas y el sol ya vienen dibujados.
            keep(this.add.image(L.ox, L.oy, 'ar_fondo').setOrigin(0, 0).setDisplaySize(ART.w * k, ART.h * k).setDepth(0));
            if (!this.textures.exists('ar_halo')) {
                var ht = this.textures.createCanvas('ar_halo', 256, 256), hc = ht.getContext();
                var hg = hc.createRadialGradient(128, 128, 0, 128, 128, 128);
                hg.addColorStop(0, 'rgba(255,243,176,0.9)'); hg.addColorStop(0.45, 'rgba(255,230,120,0.35)'); hg.addColorStop(1, 'rgba(255,230,120,0)');
                hc.fillStyle = hg; hc.fillRect(0, 0, 256, 256); ht.refresh();
            }
            this.solHalo = keep(this.add.image(X(631), Y(333), 'ar_halo').setDisplaySize(330 * k, 330 * k).setBlendMode(Phaser.BlendModes.ADD).setDepth(0.5));
            // pájaro posado en la copa: se espanta al sacudir y vuelve después
            var pj = keep(this.add.container(X(372), Y(92)).setDepth(4));
            var pg = this.add.graphics();
            pg.fillStyle(0xff6b6b, 1); pg.fillEllipse(0, 0, 38, 28); pg.fillCircle(16, -12, 11);
            pg.fillStyle(0xfcc419, 1); pg.fillTriangle(25, -14, 25, -8, 34, -11);
            pg.fillStyle(0xc92a2a, 1); pg.fillTriangle(-16, 0, -36, -10, -34, 6);
            pg.fillStyle(0x212529, 1); pg.fillCircle(19, -14, 2.4);
            pj.add(pg);
            this.pajaro = { c: pj, fuera: false, x: pj.x, y: pj.y, regreso: 0 };
            // mariposas que pasean por el prado
            this.mars = [];
            for (var m = 0; m < 3; m++) this.mars.push({ s: keep(this.add.image(0, 0, 'ar_mar' + ((m * 2) % 5 + 1)).setDepth(6)), f: m * 2.3 + 0.6 });
            // arcoíris que se va completando con los aciertos
            this.arcoG = keep(this.add.graphics().setDepth(1.2));
            this.pintarArco();
            this.tallosG = keep(this.add.graphics().setDepth(19));
            this.cana = this.canastaArte(keep, L.canasta.x, L.canasta.y, L.canasta.w);
            this.montarHud(keep);
            this.sembrarMotes(keep, 22, { x: 0, y: L.horizonte * 0.6, w: L.W, h: L.H - L.horizonte * 0.6, depth: 8 }, 0xfff59d);
            // Lugares de las frutas: cuelgan de las ramas del árbol del diseño (ancla en el follaje).
            var anclas = [[185, 95], [330, 120], [150, 480], [330, 455]];
            var viejos = this.slots;
            this.slots = anclas.map(function (r, i) {
                var s = viejos[i] || { fruta: null, libreDesde: 0 };
                s.ax = X(r[0]); s.ay = Y(r[1]);
                s.x = s.ax; s.y = s.ay + L.tam * 0.95;
                return s;
            });
            this.slots.forEach(function (s) { if (s.fruta && s.fruta.cont.active && !s.fruta.ocupada) s.fruta.cont.setPosition(s.x, s.y); });
        },

        /** Canasto del diseño con el ojo (iris que mira al dedo) asomando por el asa. */
        canastaArte: function (keep, x, y, w) {
            var self = this, h = w * 0.62, t = (w * 1.1) / 427, yr = y - h * 0.18;
            keep(this.add.ellipse(x, y + h * 0.52, w * 1.08, h * 0.2, 0x000000, 0.16).setDepth(40));
            var te = (w * 0.62) / 441;
            var cont = keep(this.add.container(x, yr - 88 * t).setDepth(41));
            var base = this.add.image(0, 0, 'ar_ojo').setDisplaySize(500 * te, 500 * te);
            var iris = this.add.image(0, 0, 'ar_iris').setDisplaySize(500 * te, 500 * te);
            cont.add([base, iris]);
            keep(this.add.image(x, yr, 'ar_canasto').setDisplaySize(500 * t, 500 * t).setDepth(42));
            var o = { id: 'vista', cont: cont, iris: iris, te: te, mira: { x: x, y: yr }, prox: 0 };
            o.reaccion = function (tipo) {
                if (!cont.active) return;
                if (tipo === 'acierto') {
                    self.tweens.add({ targets: cont, scale: 1.22, duration: 170, yoyo: true, ease: 'Back.easeOut' });
                    Ut.estallido(self, cont.x, cont.y, { n: 8, tex: 'chispa', tam: 22, dist: 70, depth: 60, colores: [0xfff3bf, 0xffd43b, 0xffffff] });
                    o.parpadeo(0);
                } else {
                    self.tweens.add({ targets: cont, x: cont.x + 7, duration: 55, yoyo: true, repeat: 3 });
                    o.parpadeo(1);
                }
            };
            o.parpadeo = function (n) {
                if (!cont.active) return;
                self.tweens.add({ targets: cont, scaleY: 0.08, duration: 90, yoyo: true, repeat: n || 0, onComplete: function () { if (cont.active) cont.setScale(1); } });
            };
            o.actualizar = function () { /* la vida del ojo se mueve en moverArte */ };
            (this.organos = this.organos || []).push(o);
            return { x: x, y: y, w: w, h: h, boca: { x: x, y: yr }, organo: o, s: 'vista' };
        },

        /** Vida del escenario: halo del sol, mariposas, hojitas, y el ojo que mira y parpadea. */
        moverArte: function (time) {
            var L = this.L, k = L.k, X = L.X, Y = L.Y, self = this;
            if (this.solHalo && this.solHalo.active) { var hs = (330 * k / 256) * (1 + 0.08 * Math.sin(time / 800)); this.solHalo.setScale(hs); this.solHalo.setAlpha(0.7 + 0.25 * Math.sin(time / 800 + 1)); }
            (this.mars || []).forEach(function (mp, i) {
                if (!mp.s.active) return;
                var cx = X(560 + i * 230) + Math.sin(time / 1000 * (0.2 + 0.05 * i) + mp.f) * 150 * k;
                var cy = Y(470 + i * 25) + Math.sin(time / 1000 * (0.33 + 0.04 * i) + mp.f * 1.3) * 60 * k;
                var base = 38 * k / 160;
                mp.s.setPosition(cx, cy).setScale(base * (0.35 + 0.65 * Math.abs(Math.sin(time / 75 + mp.f * 3))), base).setRotation(Math.cos(time / 1000 * (0.2 + 0.05 * i) + mp.f) * 0.3);
            });
            var o = this.cana && this.cana.organo;
            if (o && o.cont.active) {
                var p = this.input.activePointer;
                var dx = Phaser.Math.Clamp((p.x - o.cont.x) * 0.06, -1, 1), dy = Phaser.Math.Clamp((p.y - o.cont.y) * 0.06, -1, 1);
                o.iris.x += (dx * 40 * o.te - o.iris.x) * 0.15; o.iris.y += (dy * 22 * o.te - o.iris.y) * 0.15;
                if (time > o.prox) { o.prox = time + 2800 + Math.random() * 2600; o.parpadeo(Math.random() < 0.3 ? 1 : 0); }
            }
            if (time - (this.ultHoja || 0) > 1700) {
                this.ultHoja = time;
                var hx = X(120 + Math.random() * 280), hy = Y(80 + Math.random() * 200);
                var h = this.add.ellipse(hx, hy, 11 * k + 4, 6 * k + 3, [0x8b902b, 0xd9e36a, 0xa4b13a][(Math.random() * 3) | 0]).setDepth(9);
                this.tweens.add({ targets: h, y: hy + 160 * k + Math.random() * 120 * k, x: hx + (Math.random() - 0.5) * 140 * k, angle: 300, alpha: { from: 1, to: 0.2 }, duration: 3400 + Math.random() * 1200, ease: 'Sine.easeInOut', onComplete: function () { h.destroy(); } });
            }
            void self;
        },

        pintarArco: function () {
            var g = this.arcoG, L = this.L;
            if (!g || !g.active) return;
            g.clear();
            var n = Math.min(7, Math.ceil((this.reunidos || []).length / 2));
            var cols = [0xff6b6b, 0xff922b, 0xfcc419, 0x51cf66, 0x339af0, 0x5c7cfa, 0xcc5de8];
            var cx = L.X(830), cy = L.Y(262), w = Math.max(7, 11 * L.k), r0 = w * 8.5;
            g.lineStyle(w * 0.5, 0xffffff, 0.35);
            g.beginPath(); g.arc(cx, cy, r0 + w * 0.2, Math.PI, Math.PI * 2); g.strokePath();
            for (var i = 0; i < n; i++) {
                g.lineStyle(w, cols[i], 0.95);
                g.beginPath(); g.arc(cx, cy, r0 - i * w, Math.PI, Math.PI * 2); g.strokePath();
            }
        },

        destelloCanasta: function () {
            var b = this.cana.boca, g = this.add.graphics().setDepth(44);
            var k = { t: 0 };
            tw(this, { targets: k, t: 1, duration: 700, onUpdate: function () {
                g.clear();
                for (var i = 0; i < 12; i++) {
                    var a = i * Math.PI / 6, r0 = 30 + k.t * 40, r1 = 60 + k.t * 150;
                    g.lineStyle(6, 0xfff3bf, 1 - k.t);
                    g.lineBetween(b.x + Math.cos(a) * r0, b.y - 20 + Math.sin(a) * r0, b.x + Math.cos(a) * r1, b.y - 20 + Math.sin(a) * r1);
                }
            } }).then(function () { g.destroy(); });
        },

        brisa: function () {
            var L = this.L;
            var h = this.add.rectangle(-20, L.H * (0.2 + Math.random() * 0.35), 12, 7, [0x51cf66, 0x8ce99a, 0xfab005][(Math.random() * 3) | 0]).setDepth(9);
            this.tweens.add({ targets: h, x: L.W + 30, y: h.y + (Math.random() - 0.5) * 140, angle: 540, duration: 6500 + Math.random() * 2500, onComplete: function () { h.destroy(); } });
        },

        espantarPajaro: function () {
            var p = this.pajaro;
            if (!p || p.fuera || !p.c.active) return;
            p.fuera = true; p.regreso = this.time.now + 9000;
            K.efecto(this, 'chispas');
            this.tweens.add({ targets: p.c, x: p.x + this.L.W * 0.5, y: p.y - this.L.H * 0.3, angle: -25, duration: 1300, ease: 'Sine.easeIn', onComplete: function () { p.c.setAlpha(0); } });
        },

        /* ── Frutas ── */

        crearFruta: function (slot, id, rapido) {
            var self = this;
            var a = this.crearCosa(id, slot.x, slot.y, this.L.tam, { depth: 20 });
            a.slot = slot; a.fase2 = Math.random() * 6; a.sacudida = 0; a.vibra = 0;
            var hl = this.add.circle(0, 0, this.L.tam * 0.5, 0xfff3bf, 0.2);
            a.cont.addAt(hl, 0);
            this.tweens.add({ targets: hl, alpha: 0.08, scale: 1.18, duration: 900 + Math.random() * 400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
            slot.fruta = a;
            this.frutas.push(a);
            a.cont.setScale(0);
            tw(this, { targets: a.cont, scale: 1, duration: rapido ? 200 : 420, ease: 'Back.easeOut' });
            return a;
        },

        visibles: function () { return this.frutas.filter(function (a) { return a.cont.active; }).map(function (a) { return a.id; }); },

        arrancar: async function (nv) {
            var self = this;
            this.frutas = [];
            this.slots.forEach(function (s) { s.fruta = null; s.libreDesde = self.time.now; });
            var n = Math.min(nv.vis, this.slots.length);
            // se acomodan primero las de la derecha (la más lejos del niño al final)
            // Cada partida las ramas se reparten en otro orden: no siempre cuelga lo mismo del mismo sitio.
            this.slots = Ut.mezclar(this.slots.slice());
            var orden = [0, 1, 2, 3];
            for (var i = 0; i < n; i++) {
                var id = this.sacar(this.visibles());
                if (!id) break;
                this.crearFruta(this.slots[orden[i]], id);
                K.ruido({ f: 1100, q: 1, dur: 0.08, vol: 0.05 });
                await esperar(this, 220);
            }
        },

        prepararNivel: async function () {
            await this.retirar(this.frutas);
            this.frutas = [];
            this.slots.forEach(function (s) { s.fruta = null; });
            this.sacudiendo = null;
        },

        alTerminarNivel: async function () {
            await this.retirar(this.frutas);
            this.frutas = [];
            this.slots.forEach(function (s) { s.fruta = null; });
        },

        /* ── Sacudir ── */

        alTocar: function (p) {
            if (this.fase !== 'jugar') return;
            var a = this.cosaEn(this.frutas.filter(function (f) { return !f.ocupada; }), p.x, p.y, this.L.tam * 0.62);
            if (!a) return;
            this.sacudiendo = { a: a, x: p.x, y: p.y, acum: 0 };
            a.vibra = 1;
            this.pista.reiniciar();
        },

        alMover: function (p) {
            var s = this.sacudiendo;
            if (!s || s.a.ocupada) return;
            s.acum += Math.abs(p.x - s.x) + Math.abs(p.y - s.y) * 0.6;
            s.x = p.x; s.y = p.y;
            s.a.vibra = 1;
            s.a.sacudida = s.acum;
            this.vibArbol = 1;
            if (Math.random() < 0.12) this.hojasCaen(s.a.cont.x + (Math.random() - 0.5) * 120, s.a.cont.y - 70, 2);
            if (s.acum > UMBRAL * 0.5) this.espantarPajaro();
            if (s.acum >= UMBRAL) { this.sacudiendo = null; this.soltarFruta(s.a); }
        },

        alSoltar: function () {
            var s = this.sacudiendo;
            this.sacudiendo = null;
            if (!s || s.a.ocupada) return;
            if (s.acum < 30) {                      // un toque: un buen golpe (tres toques la tiran)
                s.a.golpes = (s.a.golpes || 0) + 1;
                s.a.vibra = 1; this.vibArbol = 1;
                this.hojasCaen(s.a.cont.x, s.a.cont.y - 30, 3);
                K.ruido({ f: 700, q: 1, dur: 0.07, vol: 0.06 });
                if (s.a.golpes >= 3) this.soltarFruta(s.a);
            }
        },

        soltarFruta: async function (a) {
            if (!a || a.ocupada || !a.cont.active) return;
            a.ocupada = true;
            var L = this.L, slot = a.slot;
            this.hojasCaen(a.cont.x, a.cont.y - 40, 12);
            this.vibArbol = 1.6; this.espantarPajaro();
            K.ruido({ f: 900, q: 1, dur: 0.12, vol: 0.07 });
            a.cont.setDepth(60);
            if (this.sentidoDe(a.id) === 'vista') {
                slot.fruta = null; slot.libreDesde = this.time.now;
                var self = this;
                this.time.addEvent({ delay: 45, repeat: 14, callback: function () { if (a.cont.active) Ut.estallido(self, a.cont.x, a.cont.y, { n: 2, tex: 'chispa', tam: 22, dist: 36, depth: 59, colores: [0xfff3bf, 0xffd43b, 0xffffff] }); } });
                await this.entrarCanasta(a, this.cana);
                this.destelloCanasta();
                this.frutas = this.frutas.filter(function (f) { return f !== a; });
                await this.clasificar(a.id, 'vista', { x: this.cana.boca.x, y: this.cana.boca.y - 50 });
                return;
            }
            // no es de la vista: cae al pasto, hace lo suyo y rueda fuera
            slot.fruta = null; slot.libreDesde = this.time.now + 600;
            var x = a.cont.x + (Math.random() - 0.5) * 60;
            await tw(this, { targets: a.cont, x: x, y: L.suelo - L.tam * 0.3, duration: 520, ease: 'Bounce.easeOut' });
            await this.clasificar(a.id, 'vista', { x: a.cont.x, y: a.cont.y - 20 });
            var dir = x < L.arbol.x ? -1 : 1;
            await tw(this, { targets: a.cont, x: a.cont.x + dir * 160, angle: dir * 300, alpha: 0, duration: 700 });
            this.frutas = this.frutas.filter(function (f) { return f !== a; });
            if (a.cont.active) a.cont.destroy();
        },

        alAcertar: async function () {
            var o = this.cana && this.cana.organo;
            if (o && o.reaccion) o.reaccion('acierto');
            this.cameras.main.shake(90, 0.002);
            this.pintarArco();
        },

        alFallar: async function () {
            var o = this.cana && this.cana.organo;
            if (o && o.reaccion) o.reaccion('error');
        },

        /* ── Ayudas ── */

        mostrarPista: function (cancelada) {
            if (this.fase !== 'jugar') return Promise.resolve();
            var buenas = this.frutas.filter(function (f) { return f.cont.active && !f.ocupada; });
            var self = this;
            var a = buenas.filter(function (f) { return self.sentidoDe(f.id) === 'vista'; })[0];
            if (!a) return esperar(this, 900);
            var r = this.ayuda ? 70 : 40;
            this.tweens.add({ targets: a.cont, scale: 1.15, duration: 220, yoyo: true, repeat: 2 });
            return this.manoDe(cancelada, { x: a.cont.x - r, y: a.cont.y }, { x: a.cont.x + r, y: a.cont.y });
        },

        demoPaso: function () {
            var self = this;
            var a = this.frutas.filter(function (f) { return self.sentidoDe(f.id) === 'vista'; })[0];
            if (!a) return null;
            return {
                desde: { x: a.cont.x - 60, y: a.cont.y }, hasta: { x: a.cont.x + 60, y: a.cont.y }, durMs: 700,
                hacer: async function () { a.vibra = 1; self.hojasCaen(a.cont.x, a.cont.y - 30, 5); await esperar(self, 300); await self.soltarFruta(a); }
            };
        },

        /* ── Final: el árbol da todo lo reunido ── */

        escenaFinal: async function () {
            var self = this;
            await this.retirar(this.frutas);
            this.frutas = [];
            var ids = this.reunidosUnicos(4).map(function (r) { return r.id; });
            if (!ids.length) ids = ['arcoiris', 'sol', 'estrella'];
            var lug = ids.map(function (id, i) { var s = self.slots[i % self.slots.length]; return { x: s.x, y: s.y }; });
            this.hojasCaen(this.L.arbol.x, this.L.arbol.y, 14);
            await this.celebrarObjetos(ids, lug, this.L.tam);
            var o = this.cana.organo;
            if (o) { o.reaccion('acierto'); if (o.gafas) o.gafas(true); }
            K.efecto(this, 'celebracion');
            Ut.confeti(this, 90);
            await esperar(this, 1300);
        },

        estadoExtra: function () {
            return {
                canasta: { x: Math.round(this.cana.boca.x), y: Math.round(this.cana.boca.y) },
                frutas: this.frutas.filter(function (a) { return a.cont.active; }).map(function (a) { return { id: a.id, x: Math.round(a.cont.x), y: Math.round(a.cont.y), ocupada: !!a.ocupada }; })
            };
        },

        paso: function (time) {
            var self = this, g = this.tallosG;
            if (g && g.active) {
                g.clear();
                g.lineStyle(5, 0x5c7c2e, 1);
                this.frutas.forEach(function (a) {
                    if (!a.cont.active || a.ocupada) return;
                    g.lineBetween(a.slot.ax, a.slot.ay, a.cont.x, a.cont.y - self.L.tam * 0.45);
                });
            }
            this.frutas.forEach(function (a) {
                if (!a.cont.active || a.ocupada || self.tweens.isTweening(a.cont)) return;
                a.vibra *= 0.93;
                a.cont.x = a.slot.x + Math.sin(time / 90) * a.vibra * 7;
                a.cont.y = a.slot.y + Math.sin(time / 700 + a.fase2) * 5;
                a.cont.angle = Math.sin(time / 800 + a.fase2) * 3 + Math.sin(time / 70) * a.vibra * 10;
            });
            this.vibArbol = (this.vibArbol || 0) * 0.94;
            if (this.vibArbol > 0.4 && Math.random() < 0.25) this.hojasCaen(this.L.X(110 + Math.random() * 290), this.L.Y(40 + Math.random() * 230), 1);
            this.moverArte(time);
            if (time - (this.ultBrisa || 0) > 2600) { this.ultBrisa = time; this.brisa(); }
            var pj = this.pajaro;
            if (pj && pj.fuera && time > pj.regreso && pj.c.active) {
                pj.fuera = false;
                pj.c.setPosition(pj.x - this.L.W * 0.4, pj.y - this.L.H * 0.2).setAlpha(1).setAngle(0);
                this.tweens.add({ targets: pj.c, x: pj.x, y: pj.y, duration: 1400, ease: 'Sine.easeOut' });
            }
            // las ramas vuelven a dar fruta (el ritmo crece con el nivel)
            var nv = this.nv;
            if (nv && !nv.demo && this.fase === 'jugar') {
                for (var i = 0; i < Math.min(nv.vis, this.slots.length); i++) {
                    var s = this.slots[i];
                    if (!s.fruta && time - s.libreDesde > 1100 / nv.vel) {
                        var id = this.sacar(this.visibles());
                        if (id) this.crearFruta(s, id);
                    }
                }
            }
        }
    };

    K.crear({ id: 'arbol', fondo: '#a5d8ff', escena: escena });
})(typeof window !== 'undefined' ? window : this);
