/**
 * «El ascensor de aromas y sabores» — Clasificación doble Olfato vs. Gusto (5-6 años).
 *
 * Los objetos llegan en fila por una cinta hasta la puerta de un ascensor. El niño SUBE la cabina (arrastrándola
 * hacia arriba) para lo que se huele —piso de la nariz— o la BAJA para lo que se saborea —piso de la boca—.
 * Si el objeto era del otro sentido, la puerta no abre: se queda en la cabina haciendo lo suyo y el ascensor vuelve al medio.
 */
(function (global) {
    'use strict';

    var K = global.SentidosKit;
    var Ut = global.PedniaParejaBase.util;
    var esperar = Ut.esperar;
    var tw = Ut.tween;
    var ART = { w: 1280, h: 720 };
    var CS = 0.62;                                   // escala de la cabina del diseño
    // Cintas del diseño (arriba y abajo a la derecha; a la izquierda entra la fila): y del borde superior, alto y anillos.
    var BANDAS = { izq: { y: 344, h: 32 }, arriba: { y: 178, h: 32 }, abajo: { y: 510, h: 31 } };

    var escena = {
        iniciar: function () {
            this.fila = [];
            this.ocupante = null;
            this.reunidos = [];
            this.llenado = {};
            this.ultimoSpawn = 0;
            this.cab = { y: 0, arr: null };
            this.moviendo = false;
            this.aros = [];
        },

        /** Los dos sentidos en un orden al azar por partida: no siempre la nariz arriba. */
        tubos: function () {
            if (!this.ordenTubos) { var b = (this.reto.tubos || []).slice(); this.ordenTubos = Math.random() < 0.5 ? b : b.reverse(); }
            return this.ordenTubos.slice();
        },

        precargar: function () { this.load.svg('oa_fondo', 'img/diseno/fondo.svg', { width: 1920, height: 1080 }); },

        /** Parte el fondo del diseño: lo que se mueve (cabina, aros de las cintas) sale del dibujo y el resto queda quieto. */
        prepararArte: function () {
            if (this.textures.exists('oa_fondo2')) return;
            var src = this.textures.get('oa_fondo').getSourceImage(), S = src.width / ART.w;
            var mk = function (w, h) { var c = document.createElement('canvas'); c.width = Math.ceil(w * S); c.height = Math.ceil(h * S); return c; };
            var base = mk(ART.w, ART.h); base.getContext('2d').drawImage(src, 0, 0, base.width, base.height);
            var out = mk(ART.w, ART.h), o = out.getContext('2d'); o.drawImage(base, 0, 0);
            // La cabina (con sus letreros) se recorta para moverla; el pozo queda vacío.
            var cab = mk(218, 306); cab.getContext('2d').drawImage(base, 382 * S, 316 * S, 218 * S, 306 * S, 0, 0, cab.width, cab.height);
            o.fillStyle = 'rgb(14,36,73)'; o.fillRect(284 * S, 0, 402 * S, 692 * S);
            // Cintas sin aros (se repite un tramo liso) + repisas dentro del pozo, a la altura de cada piso.
            var tile = function (b, sx, sw, x0, x1) {
                for (var x = x0; x < x1; x += sw) { var w = Math.min(sw, x1 - x); o.drawImage(base, sx * S, b.y * S, w * S, b.h * S, x * S, b.y * S, w * S, b.h * S); }
            };
            tile(BANDAS.izq, 2, 40, 0, 250); tile(BANDAS.izq, 2, 40, 282, 428);
            tile(BANDAS.arriba, 724, 60, 720, 1280); tile(BANDAS.arriba, 724, 60, 556, 688);
            tile(BANDAS.abajo, 724, 60, 720, 1280); tile(BANDAS.abajo, 724, 60, 556, 688);
            var aro = mk(27, 26); aro.getContext('2d').drawImage(base, 787 * S, 183 * S, 27 * S, 26 * S, 0, 0, aro.width, aro.height);
            this.textures.addCanvas('oa_fondo2', out);
            this.textures.addCanvas('oa_cabina', cab);
            this.textures.addCanvas('oa_aro', aro);
            var ht = this.textures.createCanvas('oa_halo', 128, 128), hc = ht.getContext();
            var hg = hc.createRadialGradient(64, 64, 0, 64, 64, 64);
            hg.addColorStop(0, 'rgba(255,250,215,0.85)'); hg.addColorStop(0.5, 'rgba(255,245,200,0.25)'); hg.addColorStop(1, 'rgba(255,245,200,0)');
            hc.fillStyle = hg; hc.fillRect(0, 0, 128, 128); ht.refresh();
        },

        calcular: function () {
            var W = this.scale.width, H = this.scale.height;
            var L = { W: W, H: H };
            var k = Math.max(W / ART.w, H / ART.h);
            L.k = k; L.ox = (W - ART.w * k) / 2; L.oy = (H - ART.h * k) / 2;
            L.X = function (a) { return L.ox + a * k; };
            L.Y = function (a) { return L.oy + a * k; };
            L.pres = W >= 900 ? { x: W - 88, piso: H - 70, alto: Math.min(165, H * 0.28), giro: 0.35 } : null;
            L.der = L.pres ? W - 168 : W - 16;
            L.tam = Math.max(70, Math.min(100, H * 0.135));
            L.cab = { x: Math.round(L.X(490.5)), w: Math.round(216 * CS * k), h: Math.round(270 * CS * k) };
            // Cada piso: la cabina queda con su suelo a la altura de la cinta del diseño.
            L.pisos = { arriba: Math.round(L.Y(BANDAS.arriba.y) - L.cab.h / 2), medio: Math.round(L.Y(BANDAS.izq.y) - L.cab.h / 2), abajo: Math.round(L.Y(BANDAS.abajo.y) - L.cab.h / 2) };
            var th = Math.round(Math.max(84, Math.min(124, H * 0.16)));
            var tx = Math.round(L.X(735) + 8);
            var tww = Math.round(Math.min(380, L.der - tx - 20));
            L.tubos = [{ x: tx + tww / 2, y: Math.round(L.Y(BANDAS.arriba.y) - th / 2 + 2), w: tww, h: th }, { x: tx + tww / 2, y: Math.round(L.Y(BANDAS.abajo.y) - th / 2 + 2), w: tww, h: th }];
            L.bocina = { x: -99, y: -99, r: 1 };
            return L;
        },

        armar: function (reubicar) {
            var L = this.L = this.calcular();
            var keep = this.limpiarEscenario();
            this.montarVida(keep);
            this.prepararArte();
            var k = L.k, X = L.X, Y = L.Y, self = this;
            keep(this.add.image(L.ox, L.oy, 'oa_fondo2').setOrigin(0, 0).setDisplaySize(ART.w * k, ART.h * k).setDepth(0));
            // Aros de las cintas: se desplazan hacia el ascensor y hacia los pisos.
            this.aros = [];
            [[BANDAS.izq, 0, 428, 113.5], [BANDAS.arriba, 556, 1280, 114.3], [BANDAS.abajo, 556, 1280, 114.3]].forEach(function (b, bi) {
                var n = Math.ceil((b[2] - b[1]) / b[3]) + 1;
                for (var i = 0; i < n; i++) self.aros.push({ s: keep(self.add.image(0, 0, 'oa_aro').setDepth(1)), b: b[0], x0: b[1], x1: b[2], p: b[3], n: n, i: i, bi: bi });
            });
            // Resplandor de las lámparas.
            this.lamparas = [111, 1180].map(function (lx) { return keep(self.add.image(X(lx), Y(86), 'oa_halo').setDisplaySize(150 * k, 150 * k).setBlendMode(Phaser.BlendModes.ADD).setDepth(1.5)); });
            this.cableG = keep(this.add.graphics().setDepth(3));
            this.cabImg = keep(this.add.image(L.cab.x, 0, 'oa_cabina').setDisplaySize(218 * CS * k, 306 * CS * k).setDepth(6));
            this.cabG = keep(this.add.graphics().setDepth(6.2));
            this.tuboG = keep(this.add.graphics().setDepth(12));
            this.luzG = keep(this.add.graphics().setDepth(1.6));
            var tubos = this.tubos();
            this.orgTubo = {};
            tubos.forEach(function (s, i) {
                var t = L.tubos[i];
                self.orgTubo[s] = self.organoNuevo(keep, s, t.x - t.w / 2 + t.h * 0.5, t.y, t.h * 0.46, 13);
            });
            this.pintarTubos();
            this.montarHud(keep);
            if (!this.cab.y) this.cab.y = L.pisos.medio;
            else this.cab.y = Math.max(L.pisos.arriba, Math.min(L.pisos.abajo, this.cab.y));
            this.sembrarMotes(keep, 6, { x: 0, y: 0, w: L.W, h: L.H, depth: 8 }, 0xffffff);
        },

        pintarTubos: function () {
            var g = this.tuboG, L = this.L, self = this;
            if (!g || !g.active) return;
            g.clear();
            var meta = this.nv ? Math.max(1, this.nv.meta / 2) : 3;
            this.tubos().forEach(function (s, i) {
                var sel = self.cab.destino === i;
                self.pintarTubo(g, s, L.tubos[i], (self.llenado[s] || 0) / meta, sel);
            });
        },

        /* ── Fila de objetos ── */

        visibles: function () {
            var ids = this.fila.filter(function (a) { return a.cont.active; }).map(function (a) { return a.id; });
            if (this.ocupante && this.ocupante.cont.active) ids.push(this.ocupante.id);
            return ids;
        },

        cuenta: function () { return this.fila.filter(function (a) { return a.cont.active; }).length + (this.ocupante ? 1 : 0); },

        xFila: function (k) { var L = this.L; return L.cab.x - L.cab.w * 0.62 - L.tam * 0.7 - k * L.tam * 1.08; },

        poner: function (id) {
            var L = this.L;
            var a = this.crearCosa(id, -L.tam, L.pisos.medio + L.cab.h * 0.5 - L.tam * 0.5, L.tam, { depth: 30 });
            a.fase2 = Math.random() * 6;
            this.fila.push(a);
            return a;
        },

        arrancar: async function (nv) {
            this.fila = [];
            this.ocupante = null;
            this.cab.y = this.L.pisos.medio;
            this.ultimoSpawn = this.time.now;
            for (var i = 0; i < nv.vis; i++) {
                var id = this.sacar(this.visibles());
                if (id) this.poner(id);
                await esperar(this, 350);
            }
        },

        prepararNivel: async function () {
            await this.retirar(this.fila);
            if (this.ocupante && this.ocupante.cont.active) this.ocupante.cont.destroy();
            this.fila = []; this.ocupante = null;
            this.cab.y = this.L.pisos.medio; this.cab.destino = null;
            var self = this;
            this.llenado = {};
            this.tubos().forEach(function (s) { self.llenado[s] = 0; });
            this.pintarTubos();
        },

        alTerminarNivel: async function () {
            await this.retirar(this.fila.concat(this.ocupante ? [this.ocupante] : []));
            this.fila = []; this.ocupante = null;
            await tw(this, { targets: this.cab, y: this.L.pisos.medio, duration: 300 });
        },

        /* ── Manejar la cabina ── */

        enCabina: function (p) {
            var L = this.L;
            return Math.abs(p.x - L.cab.x) < L.cab.w * 0.7 && Math.abs(p.y - this.cab.y) < L.cab.h * 0.75;
        },

        alTocar: function (p) {
            if (this.fase !== 'jugar' || this.moviendo) return;
            // un toque en un piso también manda el ascensor (para los más pequeños)
            var L = this.L, self = this;
            for (var i = 0; i < 2; i++) {
                var t = L.tubos[i];
                if (Math.abs(p.x - t.x) < t.w / 2 && Math.abs(p.y - t.y) < t.h / 2 && this.ocupante) { this.irA(i); return; }
            }
            if (this.enCabina(p)) { this.cab.arr = { dy: this.cab.y - p.y }; this.pista.reiniciar(); }
        },

        alMover: function (p) {
            if (!this.cab.arr || this.moviendo) return;
            var L = this.L;
            this.cab.y = Math.max(L.pisos.arriba, Math.min(L.pisos.abajo, p.y + this.cab.arr.dy));
            var rango = (L.pisos.abajo - L.pisos.arriba) / 2;
            var d = (this.cab.y - L.pisos.medio) / rango;
            var nuevo = d < -0.3 ? 0 : (d > 0.3 ? 1 : null);
            if (nuevo !== this.cab.destino) { this.cab.destino = nuevo; this.pintarTubos(); }
        },

        alSoltar: function () {
            if (!this.cab.arr) return;
            this.cab.arr = null;
            var d = this.cab.destino;
            this.cab.destino = null;
            this.pintarTubos();
            if (d != null && this.ocupante) this.irA(d);
            else this.volverAlMedio();
        },

        volverAlMedio: function () {
            return tw(this, { targets: this.cab, y: this.L.pisos.medio, duration: 420, ease: 'Sine.easeInOut' });
        },

        irA: async function (i) {
            if (this.moviendo || !this.ocupante || this.fase !== 'jugar') return;
            this.moviendo = true;
            var L = this.L, a = this.ocupante, s = this.tubos()[i], t = L.tubos[i];
            K.efecto(this, 'motor');
            await tw(this, { targets: this.cab, y: i === 0 ? L.pisos.arriba : L.pisos.abajo, duration: 650, ease: 'Sine.easeInOut' });
            K.efecto(this, 'ding');
            if (this.sentidoDe(a.id) === s) {
                this.ocupante = null;
                a.cont.setDepth(60);
                await this.saltarA(a.cont, t.x - t.w * 0.2, t.y, { ms: 420, alto: 40, esc: 0.5 });
                this.llenado[s] = (this.llenado[s] || 0) + 1;
                this.pintarTubos();
                if (this.orgTubo[s]) this.orgTubo[s].reaccion('acierto');
                await tw(this, { targets: a.cont, alpha: 0, scale: 0.15, duration: 180 });
                if (a.cont.active) a.cont.destroy();
                await this.clasificar(a.id, s, { x: t.x, y: t.y + (i ? -t.h * 0.7 : t.h * 0.7) });
            } else {
                // la puerta no abre: se queda haciendo lo suyo y el ascensor vuelve al medio
                if (this.orgTubo[s]) this.orgTubo[s].reaccion('error');
                tw(this, { targets: a.cont, angle: { from: -12, to: 12 }, duration: 80, yoyo: true, repeat: 3, onComplete: function () { a.cont.angle = 0; } });
                await this.clasificar(a.id, s, { x: L.cab.x + L.cab.w * 0.7, y: this.cab.y });
                await this.volverAlMedio();
            }
            this.moviendo = false;
        },

        alAcertar: async function () { this.cameras.main.shake(80, 0.002); await this.volverAlMedio(); },

        /* ── Ayudas ── */

        mostrarPista: function (cancelada) {
            if (this.fase !== 'jugar') return Promise.resolve();
            var a = this.ocupante;
            if (!a) return esperar(this, 700);
            var L = this.L, i = this.tubos().indexOf(this.sentidoDe(a.id));
            this.tweens.add({ targets: a.cont, scale: 1.15, duration: 220, yoyo: true, repeat: 2 });
            if (!this.ayuda || i < 0) return esperar(this, 900);
            return this.manoDe(cancelada, { x: L.cab.x, y: this.cab.y }, { x: L.cab.x, y: i === 0 ? L.pisos.arriba : L.pisos.abajo });
        },

        demoPaso: function () {
            var self = this, L = this.L;
            return [0, 1].map(function (k) {
                return function () {
                    var a = self.ocupante;
                    if (!a) return null;
                    var i = self.tubos().indexOf(self.sentidoDe(a.id));
                    if (i < 0) return null;
                    return { desde: { x: L.cab.x, y: L.pisos.medio }, hasta: { x: L.cab.x, y: i === 0 ? L.pisos.arriba : L.pisos.abajo }, hacer: async function () { await self.irA(i); await esperar(self, 500); } };
                };
            });
        },

        /* ── Final: el ascensor reparte todo lo reunido ── */

        escenaFinal: async function () {
            var self = this, L = this.L;
            await this.retirar(this.fila.concat(this.ocupante ? [this.ocupante] : []));
            this.fila = []; this.ocupante = null;
            var tubos = this.tubos();
            var rs = this.reunidosUnicos(4);
            if (!rs.length) rs = [{ id: 'rosa' }, { id: 'fresa' }];
            for (var k = 0; k < rs.length; k++) {
                if (!this.sigue()) return;
                var id = rs[k].id, s = this.sentidoDe(id), i = tubos.indexOf(s);
                if (i < 0) continue;
                var a = this.crearCosa(id, L.cab.x, this.cab.y, L.tam, { depth: 30 });
                a.cont.setScale(0);
                await tw(this, { targets: a.cont, scale: 1, duration: 220, ease: 'Back.easeOut' });
                var meta = i === 0 ? L.pisos.arriba : L.pisos.abajo;
                await Promise.all([tw(this, { targets: this.cab, y: meta, duration: 520, ease: 'Sine.easeInOut' }), tw(this, { targets: a.cont, y: meta, duration: 520, ease: 'Sine.easeInOut' })]);
                this.propiedad(id, { x: L.cab.x + L.cab.w * 0.6, y: meta }, { etiqueta: false });
                if (this.orgTubo[s]) this.orgTubo[s].reaccion('acierto');
                this.llenado[s] = (this.llenado[s] || 0) + 1;
                this.pintarTubos();
                await tw(this, { targets: a.cont, x: L.tubos[i].x - L.tubos[i].w * 0.2, alpha: 0, scale: 0.3, duration: 360 });
                a.cont.destroy();
            }
            tubos.forEach(function (s, i) { self.llenado[s] = 99; });
            this.pintarTubos();
            tubos.forEach(function (s, i) { Ut.estallido(self, L.tubos[i].x, L.tubos[i].y, { n: 16, tex: 'estrella', tam: 30, dist: 160, depth: 85, sinTinte: true }); });
            await this.volverAlMedio();
            K.efecto(this, 'celebracion');
            Ut.confeti(this, 90);
            await esperar(this, 1400);
        },

        estadoExtra: function () {
            var L = this.L;
            return {
                cabina: { x: Math.round(L.cab.x), y: Math.round(this.cab.y) },
                pisos: { arriba: L.pisos.arriba, medio: L.pisos.medio, abajo: L.pisos.abajo },
                tubos: L.tubos.map(function (t) { return { x: Math.round(t.x), y: Math.round(t.y) }; }),
                ocupante: this.ocupante && this.ocupante.cont.active ? this.ocupante.id : null,
                fila: this.fila.filter(function (a) { return a.cont.active; }).map(function (a) { return a.id; })
            };
        },

        paso: function (time, dt) {
            var L = this.L, self = this;
            var sec = Math.min(0.05, (dt || 16) / 1000);
            var cab = this.cab;
            // cables, cabina del diseño y vida del escenario
            var k = L.k, X = L.X, Y = L.Y;
            var c = this.cableG;
            if (c && c.active) {
                c.clear();
                c.fillStyle(0x647688, 1);
                var cy1 = cab.y - 153 * CS * k + 6 * CS * k;
                c.fillRect(L.cab.x - 70.5 * CS * k - 3 * k, 0, 6 * k, Math.max(0, cy1));
                c.fillRect(L.cab.x + 70.5 * CS * k - 3 * k, 0, 6 * k, Math.max(0, cy1));
            }
            if (this.cabImg && this.cabImg.active) this.cabImg.setPosition(L.cab.x, cab.y + 17 * CS * k);
            var g = this.cabG;
            if (g && g.active) {
                g.clear();
                if (this.cab.arr) { g.lineStyle(6, 0xffd43b, 0.95); g.strokeRoundedRect(L.cab.x - L.cab.w / 2 - 4, cab.y - L.cab.h / 2 - 4, L.cab.w + 8, L.cab.h + 8, 12); }
            }
            // cintas: los aros avanzan hacia la derecha y se esconden tras los postes del pozo
            var vel = 38 * (1 + (this.nv ? this.nv.vel - 1 : 0) * 0.5);
            this.aros.forEach(function (a) {
                var span = a.n * a.p, x = a.x0 + (((time / 1000) * vel + a.i * a.p) % span);
                var cy = a.b.y + 18 + 0.5;
                var d = Math.min(Math.abs(x - 266) - 22, Math.abs(x - 704) - 22, x - a.x0, a.x1 - x);
                a.s.setPosition(X(x), Y(cy)).setDisplaySize(27 * k, 26 * k).setAlpha(Phaser.Math.Clamp(d / 14 + 0.2, 0, 1)).setVisible(x <= a.x1 && d > -10);
            });
            (this.lamparas || []).forEach(function (h, i) { if (h.active) h.setAlpha(0.55 + 0.25 * Math.sin(time / 650 + i * 2) + 0.08 * Math.sin(time / 130 + i)); });
            var lg = this.luzG;
            if (lg && lg.active) {
                lg.clear();
                [[111, 20, 200], [1180, 1090, 1270]].forEach(function (cn, ci) {
                    for (var m = 0; m < 9; m++) {
                        var f = ((time / 9000 + m * 0.113 + ci * 0.31) % 1);
                        var px = cn[1] + (cn[2] - cn[1]) * (0.5 + Math.sin(m * 3.1 + ci) * 0.4 * (0.35 + f)) , py = 95 + f * 230;
                        lg.fillStyle(0xfff6d0, 0.12 + 0.3 * Math.abs(Math.sin(time / 900 + m)));
                        lg.fillCircle(X(px) + Math.sin(time / 1300 + m) * 6, Y(py), (1.2 + (m % 3) * 0.7) * Math.max(1, k));
                    }
                });
            }
            // el ocupante viaja con la cabina; los demás avanzan en fila
            var oc = this.ocupante;
            if (oc && oc.cont.active && !this.entrando && !oc.saliendo && oc.cont.depth < 50) oc.cont.setPosition(L.cab.x, cab.y + L.cab.h * 0.1);
            this.fila.forEach(function (a, k) {
                if (!a.cont.active) return;
                var tx = self.xFila(k);
                a.cont.x += (tx - a.cont.x) * Math.min(1, sec * 4.5);
                a.cont.y = L.pisos.medio + L.cab.h * 0.5 - L.tam * 0.5 + Math.sin(time / 400 + a.fase2) * 2;
            });
            if (!oc && this.fila.length && this.fase !== 'premio' && (this.fase === 'jugar')) {
                var a = this.fila[0];
                if (Math.abs(a.cont.x - this.xFila(0)) < 8 || a.cont.x > this.xFila(0) - 10) this.entraCabina();
            }
            var nv = this.nv;
            if (nv && !nv.demo && this.fase === 'jugar') {
                if (this.cuenta() < nv.vis && time - this.ultimoSpawn > 1000 / nv.vel) {
                    var id = this.sacar(this.visibles());
                    if (id) { this.ultimoSpawn = time; this.poner(id); }
                }
            }
        },

        entraCabina: async function () {
            if (this.ocupante || this.entrando || !this.fila.length || this.moviendo) return;
            this.entrando = true;
            var a = this.fila.shift();
            this.ocupante = a;
            a.cont.setDepth(7);
            var L = this.L;
            await tw(this, { targets: a.cont, x: L.cab.x, y: this.cab.y + L.cab.h * 0.1, duration: 380, ease: 'Sine.easeOut' });
            K.efecto(this, 'pop');
            this.entrando = false;
        }
    };

    K.crear({ id: 'ascensor', fondo: '#e3fafc', escena: escena });
})(typeof window !== 'undefined' ? window : this);
