/**
 * «El río de los sonidos» — Canasta del Oído (3-4 años).
 *
 * Por el lago bajan flotando objetos, uno tras otro. El niño los lleva a la canasta del oído cuando hacen sonido:
 * con el gesto que le toque en ese nivel (tocar, arrastrar o empujar). Si lleva algo que no suena, la canasta
 * lo devuelve al agua haciendo lo suyo (huele, brilla…). Lo que no se saca se lo lleva la corriente.
 *
 * Arte: fondo, canasto y oreja del diseñador (CanastaDelOidoLaOreja/diseno.js, img/diseno/). Solo lo usa esta carpeta.
 *
 * SORTEO DE CADA PARTIDA (todo se puede forzar por la URL para probar):
 *   ?g1=tocar|arrastrar|lanzar    gesto del nivel 1 (igual ?g2, ?g3 y ?g4 para los otros niveles; no se repite el del nivel anterior)
 *                                 tocar: un toque sobre la cosa y vuela a la canasta
 *                                 arrastrar: se agarra con la redecilla y se lleva hasta la canasta (soltar cerca de ella)
 *                                 lanzar: un empujón rápido con el dedo hacia la canasta (no hay que llevarla)
 *   ?cesta=izq|centro|der         dónde está la canasta en la orilla
 *   ?carril=alto|bajo             altura del lago por la que bajan las cosas
 *   ?amb=pajaros|mariposas|ambos|petalos   decoración viva del paisaje
 * Al azar en cada partida, sin parámetro: qué cosas bajan y en qué orden (sacar), su altura y velocidad, las ranas
 * (cuáles de 4 nenúfares) y cuándo salta el pez.
 */
(function (global) {
    'use strict';

    var K = global.SentidosKit;
    var Ut = global.PedniaParejaBase.util;
    var D = global.PedniaCanastaOidoDiseno;
    var esperar = Ut.esperar;
    var tw = Ut.tween;

    var GESTOS = ['tocar', 'arrastrar', 'lanzar'];

    function quieto() {
        return Ut.reducido() || !!(global.document && global.document.body.classList.contains('sin-animaciones'));
    }

    /** Sorteo de la partida; los parámetros de la URL fuerzan cada variante. */
    function sorteo() {
        var Q = new URLSearchParams((global.location && global.location.search) || '');
        var uno = function (k, validos) { var v = Q.get(k); return validos.indexOf(v) >= 0 ? v : null; };
        var o = { g: [] };
        for (var i = 0; i < 4; i++) {
            var f = uno('g' + (i + 1), GESTOS);
            var opc = GESTOS.filter(function (x) { return x !== o.g[i - 1]; });
            o.g[i] = f || Ut.mezclar(opc)[0];
        }
        o.cesta = uno('cesta', ['izq', 'centro', 'der']) || Ut.mezclar(['izq', 'centro', 'der'])[0];
        o.carril = uno('carril', ['alto', 'bajo']) || Ut.mezclar(['alto', 'bajo'])[0];
        o.amb = uno('amb', ['pajaros', 'mariposas', 'ambos', 'petalos']) || Ut.mezclar(['pajaros', 'mariposas', 'ambos', 'petalos'])[0];
        o.ranas = Ut.mezclar([0, 1, 2, 3]).slice(0, 2);
        return o;
    }

    var escena = {
        iniciar: function () {
            this.flota = [];
            this.reunidos = [];
            this.toque = null;
            this.lanza = null;
            this.ultimoSpawn = 0;
            this.sorteo = sorteo();
        },

        precargar: function () { if (D) D.cargar(this); },

        /** Gesto del nivel en curso (en la demostración, el del primer nivel). */
        gesto: function () { return this.sorteo.g[Math.max(0, Math.min(3, this.nivelActual || 0))]; },

        /** Frase que explica el gesto; literales para que la voz se pre-genere. */
        fraseGesto: function (g) {
            var T = {
                tocar: { voz: 'zoe', texto: 'Toca la cosa con tu dedito y se irá a la canasta.' },
                arrastrar: { voz: 'zoe', texto: 'Agarra la cosa con tu dedito y arrástrala hasta la canasta.' },
                lanzar: { voz: 'zoe', texto: 'Dale un empujoncito rápido con tu dedito hacia la canasta.' }
            };
            return T[g];
        },

        calcular: function () {
            var W = this.scale.width, H = this.scale.height;
            var F = D.marco(this);
            var S = this.sorteo;
            var L = { W: W, H: H, F: F, k: F.k };
            L.pres = W >= 900 ? { x: W - 88, piso: H - 70, alto: Math.min(165, H * 0.28), giro: 0.35 } : null;
            L.der = L.pres ? W - 168 : W - 16;
            L.tam = Math.max(86, Math.min(124, H * 0.17));
            L.horizonte = Math.round(F.sy(340));
            L.rio = { y: Math.round(F.sy(S.carril === 'alto' ? 425 : 448)), h: Math.round(L.tam * 1.85) };
            L.cascada = Math.round(L.der - 6);   // hasta aquí llega la corriente: después se llevan las cosas
            var cw = Math.round(170 * F.k);
            var fx = { izq: 0.2, centro: 0.45, der: 0.7 }[S.cesta];
            L.canasta = { x: Math.round(L.der * fx), top: Math.round(Math.min(F.sy(588), H - cw * (283 / 449) - 10)), w: cw };
            L.bocina = { x: -99, y: -99, r: 1 };
            return L;
        },

        /** Canasto del diseño sobre la orilla con la oreja del diseño asomando por detrás. */
        canastaOido: function (keep, x, top, w) {
            var self = this;
            var h = w * (283 / 449);
            var sombra = keep(this.add.ellipse(x, top + h, w * 1.05, h * 0.16, 0x000000, 0.18).setDepth(40));
            var base = keep(this.add.container(x, top + h).setDepth(42));
            var canasto = D.imagen(this, 'canasto', w, 'base');
            base.add(canasto);
            // Oreja: crece desde detrás del borde del canasto (su pie queda oculto).
            var he = w * 0.85;
            var orejaC = keep(this.add.container(x, top + he * 0.36).setDepth(41));
            var img = D.imagenAlto(this, 'oreja', he, 'base');
            orejaC.add(img);
            var org = {
                id: 'oido', cont: orejaC, img: img, fase: Math.random() * 10, prox: 0, he: he,
                actualizar: function (t) {
                    if (!orejaC.active) return;
                    if (quieto()) { orejaC.angle = 0; orejaC.setScale(1); return; }
                    orejaC.angle = Math.sin(t / 900 + org.fase) * 1.4;
                    orejaC.setScale(1 + Math.sin(t / 700 + org.fase) * 0.012);
                    if (self.fase === 'jugar' && t > org.prox) {
                        org.prox = t + 5200 + Math.random() * 2500;
                        self.ondasSonido(x + w * 0.05, top - he * 0.35, 1);
                    }
                },
                reaccion: function (tipo) {
                    if (!orejaC.active) return Promise.resolve();
                    self.tweens.killTweensOf(img);
                    if (tipo === 'error') {
                        return tw(self, { targets: img, angle: { from: -9, to: 9 }, duration: 80, yoyo: true, repeat: 2 }).then(function () { img.angle = 0; });
                    }
                    self.ondasSonido(x + w * 0.05, top - he * 0.35, 3);
                    self.tweens.add({ targets: img, scaleX: 1.13, scaleY: 1.13, duration: 140, yoyo: true, repeat: 1, ease: 'Quad.easeOut' });
                    return tw(self, { targets: img, angle: { from: -12, to: 12 }, duration: 110, yoyo: true, repeat: 3, ease: 'Sine.easeInOut' }).then(function () { img.angle = 0; });
                }
            };
            (this.organos = this.organos || []).push(org);
            var c = { x: x, y: top + h / 2, w: w, h: h, top: top, boca: { x: x, y: top + h * 0.06 }, organo: org, s: 'oido', base: base, sombra: sombra, img: canasto };
            return c;
        },

        /** Arcos de sonido que salen de la oreja hacia fuera. */
        ondasSonido: function (x, y, n) {
            if (Ut.reducido()) return;
            var k = this.L.k;
            for (var i = 0; i < n; i++) {
                var g = this.add.graphics().setDepth(43);
                var p = { t: 0 };
                (function (g, p, i) {
                    tw(this, {
                        targets: p, t: 1, duration: 750, delay: i * 170, ease: 'Sine.easeOut',
                        onUpdate: function () {
                            g.clear();
                            g.lineStyle(5 * k, 0xffffff, 0.85 * (1 - p.t));
                            g.beginPath();
                            g.arc(x, y, (34 + p.t * 62) * k, -0.9, 0.9);
                            g.strokePath();
                            g.lineStyle(5 * k, 0xfcc419, 0.8 * (1 - p.t));
                            g.beginPath();
                            g.arc(x, y, (52 + p.t * 62) * k, -0.75, 0.75);
                            g.strokePath();
                        }
                    }).then(function () { g.destroy(); });
                }).call(this, g, p, i);
            }
        },

        /** La canasta recibe: se aplasta un poco y rebota. */
        recibe: function (c) {
            if (!c || !c.base || !c.base.active) return;
            this.tweens.add({ targets: c.base, scaleY: 0.9, scaleX: 1.05, duration: 110, yoyo: true, ease: 'Quad.easeOut' });
        },

        armar: function (reubicar) {
            var L = this.L = this.calcular();
            var F = L.F;
            var keep = this.limpiarEscenario();
            var V = this.montarVida(keep);
            if (D.hay(this, 'fondo')) {
                keep(this.add.image(F.ox, F.oy, 'oi:fondo').setOrigin(0, 0).setDepth(0).setDisplaySize(1280 * F.k, 720 * F.k));
            }
            // Ambiente: luz del sol, destellos y reflejos sobre el agua.
            this.solG = keep(this.add.graphics().setDepth(0.4));
            this.brilloG = keep(this.add.graphics().setDepth(2.5));
            this.petG = keep(this.add.graphics().setDepth(2.6));
            var S = this.sorteo;
            if (V) {
                if (S.amb === 'pajaros' || S.amb === 'ambos') V.pajaros(3, F.sy(40), F.sy(210));
                if (S.amb === 'mariposas' || S.amb === 'ambos') V.mariposas(3, { x: 0, y: F.sy(560), w: L.W, h: F.sy(700) - F.sy(560), depth: 8 });
            }
            this.petalos = [];
            if (S.amb === 'petalos') {
                for (var q = 0; q < 9; q++) this.petalos.push({ x: Math.random() * L.W, y: F.sy(370 + Math.random() * 170), v: 12 + Math.random() * 14, f: Math.random() * 6, c: q % 2 ? 0xffd6e7 : 0xffffff });
            }
            // Nenúfares con ranas que croan al tocarlas (4 sitios posibles; cada partida usa 2).
            this.ranas = [];
            var self = this;
            var sitios = [[300, 405], [560, 512], [840, 400], [960, 520]];
            S.ranas.forEach(function (idx) {
                var rx = F.sx(sitios[idx][0]), ry = F.sy(sitios[idx][1]);
                var c = keep(self.add.container(rx, ry).setDepth(2.8));
                var g2 = self.add.graphics();
                g2.fillStyle(0x2f9e44, 1); g2.fillEllipse(0, 6, 78, 26);
                g2.fillStyle(0x51cf66, 1); g2.fillEllipse(0, 3, 70, 22);
                g2.fillStyle(0xff8787, 1); g2.fillCircle(22, 0, 5);
                g2.fillStyle(0x40c057, 1); g2.fillEllipse(0, -8, 30, 22); g2.fillCircle(-8, -20, 7); g2.fillCircle(8, -20, 7);
                g2.fillStyle(0xffffff, 1); g2.fillCircle(-8, -21, 3.4); g2.fillCircle(8, -21, 3.4);
                g2.fillStyle(0x212529, 1); g2.fillCircle(-8, -21, 1.8); g2.fillCircle(8, -21, 1.8);
                c.add(g2);
                c.setScale(L.k);
                self.ranas.push({ c: c, x: rx, y: ry, croa: 0 });
            });
            this.cana = this.canastaOido(keep, L.canasta.x, L.canasta.top, L.canasta.w);
            this.montarHud(keep);
            this.sembrarMotes(keep, 8, { x: 0, y: L.horizonte, w: L.W, h: L.H - L.horizonte, depth: 8 }, 0xfff3bf);
            this.flota.forEach(function (a) { if (a.cont.active && !a.agarrada) a.lane = L.rio.y + a.dy * L.rio.h; });
        },

        ondas: function (x, y, col) {
            for (var i = 0; i < 2; i++) {
                var e = this.add.ellipse(x, y, 24, 9).setStrokeStyle(3, col || 0xffffff, 0.9).setDepth(2.9);
                e.setFillStyle(0xffffff, 0);
                this.tweens.add({ targets: e, scaleX: 4.2, scaleY: 4.2, alpha: 0, delay: i * 160, duration: 800, onComplete: function () { e.destroy(); } });
            }
        },

        salpicar: function (x, y, n) {
            Ut.estallido(this, x, y, { n: n || 8, tex: 'chispa', tam: 18, dist: 80, gravedad: 60, depth: 75, colores: [0xffffff, 0x74c0fc, 0xa5d8ff] });
        },

        croar: function (r) {
            if (this.time.now - r.croa < 600) return;
            r.croa = this.time.now;
            K.tono({ f: 170, f2: 300, dur: 0.14, vol: 0.09, tipo: 'square' });
            K.tono({ f: 190, f2: 330, dur: 0.14, vol: 0.08, tipo: 'square' });
            this.ondas(r.x, r.y + 8, 0xffffff);
            this.tweens.add({ targets: r.c, y: r.y - 26, duration: 160, yoyo: true, ease: 'Quad.easeOut' });
            var b = this.add.text(r.x + 20, r.y - 44, '¡Cruac!', { fontFamily: 'sans-serif', fontSize: '18px', color: '#1b5e20', fontStyle: 'bold' }).setDepth(76);
            this.tweens.add({ targets: b, y: b.y - 30, alpha: 0, duration: 900, onComplete: function () { b.destroy(); } });
        },

        saltaPez: function () {
            var L = this.L, self = this;
            var x0 = L.F.sx(170) + Math.random() * (L.cascada - L.F.sx(170) - 140), y = L.rio.y + (Math.random() - 0.5) * L.rio.h * 0.55;
            var pez = this.add.container(x0, y).setDepth(2.7);
            var g = this.add.graphics();
            g.fillStyle(0xff922b, 1); g.fillEllipse(0, 0, 54, 26); g.fillTriangle(-24, 0, -42, -14, -42, 14);
            g.fillStyle(0xffd8a8, 1); g.fillEllipse(4, 5, 34, 12);
            g.fillStyle(0xffffff, 1); g.fillCircle(16, -3, 4.5); g.fillStyle(0x212529, 1); g.fillCircle(17, -3, 2.2);
            pez.add(g);
            this.ondas(x0, y);
            var k = { t: 0 };
            K.efecto(this, 'splash');
            tw(this, { targets: k, t: 1, duration: 950, ease: 'Linear', onUpdate: function () {
                pez.x = x0 + k.t * 120;
                pez.y = y - Math.sin(k.t * Math.PI) * L.tam * 1.15;
                pez.angle = -50 + k.t * 100;
            } }).then(function () { self.ondas(pez.x, y); self.salpicar(pez.x, y, 10); pez.destroy(); });
        },

        /* ── Objetos que flotan ── */

        velocidad: function () { return this.nv && !this.nv.demo ? 56 * this.nv.vel : 0; },

        crearFlota: function (id, x) {
            var L = this.L;
            var a = this.crearCosa(id, x, L.rio.y, L.tam, { depth: 20 });
            a.dy = (Math.random() - 0.5) * 0.3;
            a.lane = L.rio.y + a.dy * L.rio.h;
            a.fase2 = Math.random() * 6;
            a.vx = 0.9 + Math.random() * 0.2;
            a.k0 = a.img.scaleX;
            a.cont.setPosition(x, a.lane);
            this.flota.push(a);
            return a;
        },

        visibles: function () { return this.flota.filter(function (a) { return a.cont.active; }).map(function (a) { return a.id; }); },

        arrancar: async function (nv) {
            var L = this.L;
            this.flota = [];
            this.ultimoSpawn = this.time.now;
            var n = nv.vis;
            // Qué gesto toca en este nivel: se explica solo si cambia respecto al nivel anterior.
            var g = this.gesto();
            var prev = this.nivelActual > 0 ? this.sorteo.g[this.nivelActual - 1] : null;
            if (!nv.demo && g !== prev) {
                var fr = this.fraseGesto(g), self0 = this;
                var espera = this.nivelActual > 0 ? 2600 : 0;
                this.vozHasta = this.time.now + espera + 4500;
                esperar(this, espera).then(function () { if (self0.sigue() && self0.fase === 'jugar') self0.ctx.decir(fr, { minMs: 600 }); });
            }
            for (var i = 0; i < n; i++) {
                var id = this.sacar(this.visibles());
                if (!id) break;
                var x = nv.demo ? L.W * (0.3 + i * 0.22) : L.der * (0.1 + 0.27 * i + (Math.random() - 0.5) * 0.06);
                var a = this.crearFlota(id, x);
                a.cont.setAlpha(0);
                tw(this, { targets: a.cont, alpha: 1, duration: 300 });
                K.ruido({ f: 1100, q: 1, dur: 0.08, vol: 0.05 });
                await esperar(this, 160);
            }
        },

        prepararNivel: async function () {
            await this.retirar(this.flota);
            this.flota = [];
            this.toque = null;
            this.lanza = null;
            this.arrastrando = null;
        },

        alTerminarNivel: async function () {
            await this.retirar(this.flota);
            this.flota = [];
        },

        /* ── Llevar a la canasta: tocar, arrastrar o empujar ── */

        alTocar: function (p) {
            var fr = (this.ranas || []).filter(function (r) { return Math.hypot(p.x - r.x, p.y - r.y) < 46; })[0];
            if (fr) { this.croar(fr); return; }
            if (this.fase !== 'jugar') return;
            var g = this.gesto();
            var libres = this.flota.filter(function (f) { return !f.ocupada && !f.agarrada; });
            if (g === 'tocar' || g === 'lanzar') {
                var b = this.cosaEn(libres, p.x, p.y);
                if (!b) return;
                b.agarrada = true;
                this.pista.reiniciar();
                this.ondas(b.cont.x, b.lane + 10);
                this.salpicar(b.cont.x, b.cont.y + 20, 9);
                K.efecto(this, 'splash');
                if (g === 'tocar') { this.alCesta(b); return; }
                this.tweens.killTweensOf(b.cont);
                this.tweens.add({ targets: b.cont, scale: 1.1, duration: 100 });
                this.lanza = { a: b, x0: p.x, y0: p.y, pts: [{ x: p.x, y: p.y }] };
                return;
            }
            var a = this.tomar(p, this.flota.filter(function (f) { return !f.ocupada; }));
            if (!a) return;
            a.agarrada = true;
            this.toque = { x: p.x, y: p.y, mov: 0 };
            this.ondas(a.cont.x, a.lane + 10);
            this.salpicar(a.cont.x, a.cont.y + 20, 9);
            K.efecto(this, 'splash');
        },

        alMover: function (p) {
            if (this.lanza) {
                var l = this.lanza;
                l.pts.push({ x: p.x, y: p.y });
                if (l.pts.length > 8) l.pts.shift();
                l.a.cont.angle = Phaser.Math.Clamp((p.x - l.x0) * 0.2, -16, 16);
                return;
            }
            if (!this.arrastrando) return;
            if (this.toque) this.toque.mov = Math.max(this.toque.mov, Math.hypot(p.x - this.toque.x, p.y - this.toque.y));
            this.llevar(p);
            if (this.time.now - (this.ultGota || 0) > 90) {
                this.ultGota = this.time.now;
                var gt = this.add.circle(p.x + (Math.random() - 0.5) * 30, p.y + 30, 4 + Math.random() * 3, 0x74c0fc, 0.85).setDepth(68);
                this.tweens.add({ targets: gt, y: gt.y + 70, alpha: 0, duration: 520, ease: 'Quad.easeIn', onComplete: function () { gt.destroy(); } });
            }
        },

        alSoltar: function (p) {
            if (this.lanza) {
                var l = this.lanza, b = l.a, c0 = this.cana;
                this.lanza = null;
                if (!b.cont.active) return;
                if (p) l.pts.push({ x: p.x, y: p.y });
                var u = l.pts[l.pts.length - 1];
                var dx = u.x - l.x0, dy = u.y - l.y0;
                this.tweens.add({ targets: b.cont, angle: 0, scale: 1, duration: 160 });
                var ang = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(c0.boca.y - b.cont.y, c0.boca.x - b.cont.x) - Math.atan2(dy, dx)));
                if (Math.hypot(dx, dy) >= 45 && ang < 0.75) { this.alCesta(b); return; }
                // no fue un empujón hacia la canasta: sigue flotando
                this.tweens.add({ targets: b.cont, y: b.cont.y - 14, duration: 140, yoyo: true });
                b.agarrada = false;
                return;
            }
            if (!this.arrastrando) return;
            var a = this.soltar();
            var t = this.toque;
            this.toque = null;
            if (!a) return;
            var c = this.cana;
            var cerca = Math.hypot(a.cont.x - c.x, a.cont.y - c.y) < c.w * 1.1;
            if (cerca) { this.alCesta(a); return; }
            // soltado fuera de la canasta (o solo tocado): vuelve flotando al agua
            a.ocupada = true;
            var self = this;
            tw(this, { targets: a.cont, y: a.lane, duration: 420, ease: 'Bounce.easeOut' }).then(function () {
                a.cont.setDepth(20);
                a.ocupada = false; a.agarrada = false;
                K.efecto(self, 'splash');
            });
            void t;
        },

        /** El objeto salta a la canasta: la canasta se aplasta, la oreja baila y salen ondas de sonido. */
        entrarCanasta: async function (a, c) {
            if (!a || !a.cont || !a.cont.active) return;
            a.cont.setDepth(41.5);
            await this.saltarA(a.cont, c.boca.x, c.boca.y + 6, { ms: 560, alto: 110, esc: 0.42 });
            if (!a.cont.active) return;
            this.recibe(c);
            if (c.organo && c.organo.reaccion) c.organo.reaccion('acierto');
            await tw(this, { targets: a.cont, alpha: 0, scale: 0.2, duration: 160 });
            if (a.cont.active) a.cont.destroy();
        },

        alCesta: async function (a) {
            if (!a.cont.active || a.ocupada && !a.agarrada) return;
            a.ocupada = true; a.agarrada = true;
            var c = this.cana;
            if (this.sentidoDe(a.id) === 'oido') {
                this.flota = this.flota.filter(function (f) { return f !== a; });
                await this.entrarCanasta(a, c);
                await this.clasificar(a.id, 'oido', { x: c.boca.x, y: c.boca.y - 50 });
                return;
            }
            // no suena: la canasta lo devuelve al agua haciendo lo suyo
            a.cont.setDepth(60);
            await this.saltarA(a.cont, c.boca.x, c.boca.y - 20, { ms: 420, alto: 70 });
            this.recibe(c);
            if (c.organo) c.organo.reaccion('error');
            await this.clasificar(a.id, 'oido', { x: a.cont.x, y: a.cont.y - 40 });
            if (!a.cont.active) return;
            var L = this.L;
            await this.saltarA(a.cont, Math.min(L.cascada - L.tam, Math.max(L.tam, c.x - 120)), a.lane, { ms: 650, alto: 130 });
            K.efecto(this, 'splash');
            a.cont.setDepth(20);
            a.ocupada = false; a.agarrada = false;
        },

        alAcertar: async function () {
            this.cameras.main.shake(90, 0.002);
            this.saltaPez();
        },

        /* ── Ayudas: la mano muestra el gesto del nivel ── */

        manoGesto: function (cancelada, a) {
            var g = this.gesto(), c = this.cana;
            var d = { x: a.cont.x, y: a.cont.y };
            if (g === 'tocar') return this.manoDe(cancelada, d, null, { holdMs: 450 });
            var h = { x: c.boca.x, y: c.boca.y };
            if (g === 'arrastrar') return this.manoDe(cancelada, d, h);
            var corto = { x: d.x + (h.x - d.x) * 0.45, y: d.y + (h.y - d.y) * 0.45 };
            return this.manoDe(cancelada, d, corto, { arrastre: { dx: corto.x - d.x, dy: corto.y - d.y, durMs: 420 } });
        },

        mostrarPista: function (cancelada) {
            if (this.fase !== 'jugar') return Promise.resolve();
            var self = this;
            var a = this.flota.filter(function (f) { return f.cont.active && !f.ocupada && self.sentidoDe(f.id) === 'oido'; })
                .sort(function (p, q) { return q.cont.x - p.cont.x; })[0];
            if (!a) return esperar(this, 900);
            this.tweens.add({ targets: a.cont, scale: 1.18, duration: 220, yoyo: true, repeat: 2 });
            if (!this.ayuda) return esperar(this, 900);
            return this.manoGesto(cancelada, a);
        },

        demoPaso: function () {
            var self = this;
            var a = this.flota.filter(function (f) { return self.sentidoDe(f.id) === 'oido'; })[0];
            if (!a) return null;
            var g = this.gesto(), c = this.cana;
            var d = { x: a.cont.x, y: a.cont.y }, h = { x: c.boca.x, y: c.boca.y };
            var p = { desde: d, hacer: async function () { a.agarrada = true; await self.alCesta(a); } };
            if (g === 'arrastrar') p.hasta = h;
            else if (g === 'lanzar') { p.hasta = { x: d.x + (h.x - d.x) * 0.45, y: d.y + (h.y - d.y) * 0.45 }; p.durMs = 420; }
            else p.mantener = 450;
            return p;
        },

        /* ── Final: todo lo que sonó flota en fiesta ── */

        escenaFinal: async function () {
            var self = this, L = this.L;
            await this.retirar(this.flota);
            this.flota = [];
            var ids = this.reunidosUnicos(5).map(function (r) { return r.id; });
            if (!ids.length) ids = ['campana', 'tambor', 'trompeta'];
            var lug = ids.map(function (id, i) { return { x: L.der * (0.14 + 0.72 * (i + 0.5) / ids.length), y: L.rio.y - 10 }; });
            var cosas = await this.celebrarObjetos(ids, lug, L.tam);
            if (this.cana.organo) this.cana.organo.reaccion('acierto');
            this.recibe(this.cana);
            K.efecto(this, 'celebracion');
            Ut.confeti(this, 90);
            cosas.forEach(function (a) { if (a.cont.active) self.tweens.add({ targets: a.cont, y: a.cont.y - 14, duration: 400, yoyo: true, repeat: 3 }); });
            await esperar(this, 1500);
        },

        estadoExtra: function () {
            return {
                canasta: { x: Math.round(this.cana.boca.x), y: Math.round(this.cana.boca.y) },
                gesto: this.gesto(),
                sorteo: this.sorteo,
                flota: this.flota.filter(function (a) { return a.cont.active; }).map(function (a) { return { id: a.id, x: Math.round(a.cont.x), y: Math.round(a.cont.y), ocupada: !!a.ocupada }; })
            };
        },

        paso: function (time, dt) {
            var L = this.L, self = this, F = L.F;
            var sec = (dt || 16) / 1000;
            var v = this.velocidad();
            var sinMov = quieto();
            // Sol: aureola que respira y rayos que giran despacio.
            var sg = this.solG;
            if (sg && sg.active) {
                sg.clear();
                var sx = F.sx(122), sy = F.sy(108), r = 70 * F.k;
                var pul = sinMov ? 0 : Math.sin(time / 900);
                sg.fillStyle(0xfff3a0, 0.16 + pul * 0.05); sg.fillCircle(sx, sy, r * (1.2 + pul * 0.04));
                if (!sinMov) {
                    sg.fillStyle(0xfff3a0, 0.3);
                    for (var q = 0; q < 12; q++) {
                        var an = q * Math.PI / 6 + time / 9000, lar = r * (1.55 + 0.1 * Math.sin(time / 700 + q));
                        var a0 = r * 1.12, w = 0.09;
                        sg.fillTriangle(sx + Math.cos(an - w) * a0, sy + Math.sin(an - w) * a0, sx + Math.cos(an + w) * a0, sy + Math.sin(an + w) * a0, sx + Math.cos(an) * lar, sy + Math.sin(an) * lar);
                    }
                }
            }
            // Agua: destellos que se deslizan y ondas bajo cada cosa que flota.
            var bg = this.brilloG;
            if (bg && bg.active) {
                bg.clear();
                if (!sinMov) {
                    bg.lineStyle(3, 0xffffff, 0.4);
                    for (var i = 0; i < 8; i++) {
                        var yd = 362 + i * 19;
                        var xx = ((time * (0.03 + i * 0.004) + i * 211) % (L.W + 240)) - 120;
                        var xd = (xx - F.ox) / F.k;
                        if (yd > 462 && (xd < 280 || xd > 1000)) continue;
                        bg.lineBetween(xx, F.sy(yd), xx + 90 * F.k, F.sy(yd));
                    }
                    bg.lineStyle(3, 0xffffff, 0.35);
                    this.flota.forEach(function (a) {
                        if (!a.cont.active || a.agarrada || a.ocupada) return;
                        var e = 1 + 0.1 * Math.sin(time / 500 + a.fase2);
                        bg.strokeEllipse(a.cont.x, a.lane + L.tam * 0.42, L.tam * 0.95 * e, L.tam * 0.17 * e);
                    });
                }
            }
            var pg = this.petG;
            if (pg && pg.active) {
                pg.clear();
                if (!sinMov) (this.petalos || []).forEach(function (pt) {
                    pt.x += pt.v * sec;
                    if (pt.x > L.cascada) pt.x = -10;
                    var py = pt.y + Math.sin(time / 800 + pt.f) * 4;
                    pg.fillStyle(pt.c, 0.9); pg.fillCircle(pt.x, py, 5 * F.k);
                    pg.fillStyle(0xffa8c8, 0.9); pg.fillCircle(pt.x + 4 * F.k, py - 2 * F.k, 3 * F.k);
                });
            }
            if (!sinMov && time - (this.ultPez || 0) > 3500) { this.ultPez = time + Math.random() * 1500; this.saltaPez(); }
            var nt = this.redG;
            if (!nt || !nt.active) nt = this.redG = this.add.graphics().setDepth(69);
            nt.clear();
            if (this.arrastrando) {
                var ag = this.arrastrando.a.cont, rr = L.tam * 0.62;
                nt.lineStyle(7, 0xa9743b, 1); nt.strokeCircle(ag.x, ag.y, rr);
                nt.lineStyle(2, 0xffffff, 0.6);
                for (var w2 = -2; w2 <= 2; w2++) nt.lineBetween(ag.x + w2 * rr * 0.4, ag.y - rr * 0.9, ag.x + w2 * rr * 0.4, ag.y + rr * 0.9);
                nt.lineStyle(9, 0xa9743b, 1); nt.lineBetween(ag.x + rr * 0.7, ag.y + rr * 0.7, ag.x + rr * 1.9, ag.y + rr * 1.9);
            }
            if (!this.arrastrando) this.flota.forEach(function (a) {
                // red de seguridad: un objeto que quedó agarrado sin dedo vuelve al agua
                if (a.agarrada && !a.ocupada && a.cont.active && !(self.lanza && self.lanza.a === a)) { a.agarrada = false; a.cont.setDepth(20); a.cont.setScale(1); }
            });
            this.flota.forEach(function (a) {
                if (!a.cont.active || a.agarrada || a.ocupada) return;
                a.cont.x += v * a.vx * sec;
                a.cont.y = a.lane + Math.sin(time / 520 + a.fase2) * 7;
                a.cont.angle = Math.sin(time / 640 + a.fase2) * 6;
                if (!sinMov && a.k0) a.img.setScale(a.k0 * (1 + 0.03 * Math.sin(time / 650 + a.fase2)));
                if (a.cont.x > L.cascada - L.tam * 0.3) self.caerCascada(a);
            });
            var c = this.cana;
            if (c && c.base && c.base.active && !sinMov) c.base.angle = Math.sin(time / 1300) * 0.5;
            var nv = this.nv;
            if (nv && !nv.demo && this.fase === 'jugar') {
                var libres = this.flota.filter(function (a) { return a.cont.active; }).length;
                if (libres < nv.vis && time - this.ultimoSpawn > 1500 / nv.vel) {
                    var id = this.sacar(this.visibles());
                    if (id) {
                        this.ultimoSpawn = time;
                        var a = this.crearFlota(id, -L.tam * 0.6);
                        a.cont.setAlpha(1);
                    }
                }
            }
        },

        /** Lo que no se saca se lo lleva la corriente. */
        caerCascada: function (a) {
            if (a.cae) return;
            a.cae = true; a.ocupada = true;
            this.flota = this.flota.filter(function (f) { return f !== a; });
            K.efecto(this, 'splash');
            this.ondas(a.cont.x, a.lane + 10);
            tw(this, { targets: a.cont, x: a.cont.x + 40, y: a.cont.y + 24, angle: 25, scale: 0.6, alpha: 0, duration: 650, ease: 'Quad.easeIn' }).then(function () { if (a.cont.active) a.cont.destroy(); });
        }
    };

    K.crear({ id: 'rio', fondo: '#a5d8ff', escena: escena });
})(typeof window !== 'undefined' ? window : this);
