/**
 * EscenaNuevo — «¿Qué Objeto Nuevo Apareció?» (La repisa del detective). Phaser 4, mundo de diseño 1600 × 900 encajado en cualquier pantalla horizontal.
 *
 * Una repisa de dos tablas (despacho, juguetería de noche o casa del árbol) con 4-5 objetos que «respiran» mientras corre la barra de observación.
 * Luego todo se oculta (apagón con ojos que cruzan, telón o nube de humo): los objetos se REACOMODAN y se cuela un visitante (o dos, o la estrella).
 * El niño dibuja con el dedo un LAZO de tiza alrededor del objeto que cree nuevo:
 *   círculo cerrado con un solo objeto adentro → si era nuevo se enciende «¡NUEVO!»; si ya estaba, palomita «igual» (sin castigo).
 *   trazo abierto, sin objeto o con varios → solo un aviso amable. Nada se pierde por fallar.
 * La escena anima y avisa; no decide el flujo ni habla (reglas.js / script.js).
 *
 *   configurar(nivel) · prepararRonda(ronda) · mostrarObras(ronda, ms) · ocultar(tipo) · entrada(on)
 *   celebrarRonda(estrellas) · despejar() · limpiarRonda() · galeria() · insignia(nivel, nombre) · pararFuegos()
 * Eventos (al): error {uid,id,motivo,errores}, intento {motivo}, acierto {uid,id,color,especial,parecido,quedan,total,errores}, ayuda {motivo,nivel,n}.
 * Cada animación que espera script.js devuelve una Promise con respaldo por tiempo (con la pestaña oculta los tweens no corren).
 */
(function (global) {
    "use strict";

    var Phaser = global.Phaser, G = global.GraficosCambio, A = global.ArteNuevo, R = global.ReglasNuevo;
    var W = 1600, H = 900;
    var PRO = { fondo: 0, vivo: 3, obra: 8, vitrina: 40, velo: 59, tapa: 60, hud: 70, lazo: 72, fx: 75, texto: 78, negro: 100 };
    var COLORES = [0xff6b6b, 0xffd43b, 0x51cf66, 0x4dabf7, 0xcc5de8, 0xff922b, 0xffffff];
    var D_OBRA = 150;

    var cb = {};
    var S = { cfg: null, juego: {}, esc: 0, params: null, tema: "despacho" };
    var juego = null, escena = null, el = null, espera = null;

    function emitir(n, d) { if (cb[n]) { try { cb[n](d); } catch (e) { console.error("[Nuevo] evento " + n, e); } } }
    function sonar(n, a) { var s = global.SonidosCambio; if (s && typeof s[n] === "function") { try { s[n](a); } catch (e) { /* sin audio */ } } }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function azar(a, b) { return a + Math.random() * (b - a); }
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function hexDe(c) { var o = (S.cfg.colores || {})[c]; return o ? o.hex : "#888888"; }
    function colorLazo(id) { var l = ((S.juego || {}).lazos || []).filter(function (q) { return q.id === id; })[0]; return l ? l.color : 0xffffff; }

    class Escena extends Phaser.Scene {
        constructor() { super({ key: "nuevo" }); }

        create() {
            escena = this;
            var self = this;
            G.claves("cuarto").forEach(function (k) { if (k !== "fondo" && !self.textures.exists(k)) self.textures.addCanvas(k, G.lienzo(k, { tema: "cuarto" })); });
            if (!this.textures.exists("fondoNuevo")) this.textures.addCanvas("fondoNuevo", A.fondo(S.tema));
            if (!this.textures.exists("ob_estrella")) this.textures.addCanvas("ob_estrella", A.estrella());
            this.t = 0; this.k = 1; this.pausado = false;
            this.ronda = null; this.objs = []; this.extras = []; this.hallados = []; this.fotos = [];
            this.entradaOn = false; this.ayudaAuto = true; this.ayudasDadas = 0; this.errores = 0; this.fallos = 0; this.ocupado = false;
            this.trazo = null; this.cabeza = null; this.foco = null; this.reloj = null; this.ayudaEst = R.crearEstadoAyuda(S.params);
            this.motas = []; this.luces = []; this.lluvia = []; this.fuegosOn = false; this.finalOn = false;
            this.cameras.main.setBackgroundColor("#120a20");
            this.reacomodar();
            this.scale.on("resize", function () { self.reacomodar(); });
            this.armarFondo(); this.armarVivo(); this.armarHud();
            this.input.on("pointerdown", function (p) { self.bajar(p); });
            this.input.on("pointermove", function (p) { self.mover(p); });
            this.input.on("pointerup", function (p) { self.subir(p); });
            this.input.on("pointerupoutside", function (p) { self.subir(p); });
            this.teclado();
            this.negro = this.add.rectangle(800, 450, 3600, 2400, 0x000000, 1).setDepth(PRO.negro);
            this.velo = this.add.rectangle(800, 450, 3600, 2400, 0x000000, 1).setDepth(PRO.velo).setAlpha(0);
            this.reac = this.add.rectangle(800, 450, 3600, 2400, 0x7dff9a, 1).setDepth(PRO.vivo + 1).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
            if (espera) { var r = espera; espera = null; r(true); }
        }

        // ---------------------------------------------------------------- ayudas
        img(k, x, y) { return this.add.image(x, y, this.textures.exists(k) ? k : "punto"); }
        /** Tween con respaldo por tiempo: resuelve aunque la pestaña esté oculta. */
        tw(cfg) {
            var self = this;
            var NO = { targets: 1, duration: 1, delay: 1, ease: 1, yoyo: 1, repeat: 1, hold: 1, repeatDelay: 1, onComplete: 1, onUpdate: 1, onStart: 1 };
            var objs = [].concat(cfg.targets), finales = [];
            Object.keys(cfg).forEach(function (k) {
                if (NO[k] || typeof cfg[k] !== "number") return;
                objs.forEach(function (o) { finales.push({ o: o, k: k, v: cfg.yoyo ? o[k] : cfg[k] }); });
            });
            return new Promise(function (res) {
                var hecho = false, tween = null;
                var fin = function (porTiempo) {
                    if (hecho) return;
                    hecho = true;
                    if (porTiempo === true) {
                        if (tween) { try { tween.stop(); } catch (e) { /* ya terminó */ } }
                        finales.forEach(function (f) { try { f.o[f.k] = f.v; } catch (e) { /* destruido */ } });
                    }
                    res();
                };
                var vueltas = (cfg.repeat > 0 ? cfg.repeat + 1 : 1) * (cfg.yoyo ? 2 : 1);
                var prev = cfg.onComplete;
                cfg.onComplete = function () { if (prev) prev(); fin(); };
                tween = self.tweens.add(cfg);
                setTimeout(function () { fin(true); }, (cfg.duration || 300) * vueltas + (cfg.hold || 0) + (cfg.delay || 0) + 900);
            });
        }
        vivo(o) { return o && o.scene && o.active !== false; }
        quitar(g) { if (g && g.scene) g.destroy(); }

        reacomodar() {
            var w = this.scale.width || 1366, h = this.scale.height || 768;
            this.k = Math.min(w / W, h / H);
            var c = this.cameras.main;
            c.setZoom(this.k);
            c.centerOn(W / 2, H / 2);
        }
        /** Del puntero (px del lienzo) al mundo de 1600 × 900. */
        aMundo(px, py) { var w = this.scale.width, h = this.scale.height; return { x: (px - w / 2) / this.k + W / 2, y: (py - h / 2) / this.k + H / 2 }; }

        claveObj(id, color) {
            if (id === "estrella") return "ob_estrella";
            var k = "ob_" + id + "_" + color;
            if (!this.textures.exists(k)) this.textures.addCanvas(k, G.objeto(id, hexDe(color)));
            return k;
        }
        cargarInsignias() {
            var self = this, lista = [];
            (S.cfg.niveles || []).forEach(function (n) { if (n.insignia && n.insignia.img) lista.push({ clave: "insignia_" + n.id, ruta: n.insignia.img }); });
            return Promise.all(lista.map(function (it) {
                return new Promise(function (res) {
                    var im = new Image(), fin = false;
                    var listo = function (ok) {
                        if (fin) return;
                        fin = true;
                        var c = document.createElement("canvas"); c.width = 256; c.height = 256;
                        var x = c.getContext("2d");
                        if (ok) { try { x.drawImage(im, 0, 0, 256, 256); } catch (e) { ok = false; } }
                        if (!ok) { x.fillStyle = "#e9b949"; x.beginPath(); x.arc(128, 128, 100, 0, 7); x.fill(); }
                        if (self.textures.exists(it.clave)) self.textures.remove(it.clave);
                        self.textures.addCanvas(it.clave, c);
                        res();
                    };
                    im.onload = function () { listo(true); };
                    im.onerror = function () { listo(false); };
                    setTimeout(function () { listo(false); }, 6000);
                    im.src = it.ruta;
                });
            }));
        }

        // ---------------------------------------------------------------- escenario vivo
        armarFondo() { this.add.image(A.OX, A.OY, "fondoNuevo").setOrigin(0, 0).setDepth(PRO.fondo); }

        armarVivo() {
            var tema = S.tema, i, self = this;
            function mota(tint, x0, x1, y0, y1, n, vy, esc) {
                for (i = 0; i < n; i++) self.motas.push({ im: self.img("mota", azar(x0, x1), azar(y0, y1)).setDepth(PRO.vivo + 1).setBlendMode(Phaser.BlendModes.ADD).setTint(tint).setScale((esc || 1) * azar(0.4, 1)).setAlpha(0.2), vx: azar(-6, 8), vy: vy ? azar(vy[0], vy[1]) : azar(-8, 3), f: azar(0, 6), x0: x0, x1: x1, y0: y0, y1: y1 });
            }
            if (tema === "despacho") {
                this.techo = this.img("glow", 800, 250).setDepth(PRO.vivo).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffd98a).setDisplaySize(1500, 520).setAlpha(0.16);
                this.luna = this.img("glow", 1380, 150).setDepth(PRO.vivo).setBlendMode(Phaser.BlendModes.ADD).setTint(0xcfe0ff).setDisplaySize(330, 260).setAlpha(0.22);
                for (i = 0; i < 26; i++) this.lluvia.push({ im: this.img("punto", 1190 + azar(0, 270), 56 + azar(0, 240)).setDepth(PRO.vivo + 1).setTint(0xa8c8ff).setAlpha(0.55).setDisplaySize(2.5, azar(12, 24)), v: azar(260, 420), x0: 1190, x1: 1460, y0: 56, y1: 296 });
                mota(0xfff1c9, 200, 1500, 120, 700, 30);
            } else if (tema === "jugueteria") {
                var cols = [0xff6b6b, 0xffd43b, 0x51cf66, 0x4dabf7, 0xcc5de8, 0xff922b];
                for (var s = 0; s < 11; s++) [0.25, 0.5, 0.75].forEach(function (tt, q) {
                    var x = -300 + (s + tt) * 200, y = 70 + 160 * tt * (1 - tt) - 2;
                    if (x < -40 || x > 1640) return;
                    self.luces.push({ im: self.img("glow", x, y + 6).setDepth(PRO.vivo + 1).setBlendMode(Phaser.BlendModes.ADD).setTint(cols[(s * 3 + q) % cols.length]).setDisplaySize(64, 64).setAlpha(0.8), f: azar(0, 6), v: azar(1.5, 3) });
                });
                mota(0xffe9a8, 100, 1500, 100, 780, 24, [-6, 2]);
            } else {
                this.luna = this.img("glow", 1250, 135).setDepth(PRO.vivo).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff3a8).setDisplaySize(300, 300).setAlpha(0.22);
                this.techo = this.img("glow", 560, 300).setDepth(PRO.vivo).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffb860).setDisplaySize(1300, 480).setAlpha(0.13);
                mota(0xf4ff7a, 1180, 1400, 80, 300, 10, [-6, 6], 1.4);
                mota(0xf4ff7a, 120, 1500, 250, 780, 22, [-10, 6], 1.1);
            }
        }

        armarHud() {
            this.gBarra = this.add.graphics().setDepth(PRO.hud);
            this.gAyuda = this.add.graphics().setDepth(PRO.hud);
            this.gLazo = this.add.graphics().setDepth(PRO.lazo);
            this.txtBarra = this.add.text(800, 84, "", { fontFamily: "Fredoka, Arial Rounded MT Bold, Arial", fontSize: "30px", fontStyle: "700", color: "#fff3bf", stroke: "#1b1030", strokeThickness: 7 }).setOrigin(0.5).setDepth(PRO.texto).setVisible(false);
        }

        reaccionFondo(color, a) {
            if (!this.reac) return;
            this.reac.setFillStyle(color, 1).setAlpha(a || 0.16);
            this.tw({ targets: this.reac, alpha: 0, duration: 1600 });
        }

        // ---------------------------------------------------------------- objetos
        puesto(i) { var q = this.ronda.slots[i]; return { x: q.x, y: q.y, esc: q.esc || 1 }; }
        crearObjeto(d, x, y, esc, prof) {
            var cont = this.add.container(x, y).setDepth((prof || PRO.obra) + y / 1000);
            var D = D_OBRA;
            var sombra = this.img("glow", 0, D * 0.46).setTint(0x000000).setAlpha(0.3).setDisplaySize(D * 1.0, D * 0.2);
            var aura = this.img("glow", 0, 0).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setDisplaySize(D * 2.0, D * 2.0);
            var sp = this.img(this.claveObj(d.id, d.color), 0, 0).setDisplaySize(D, D);
            cont.add([sombra, aura, sp]);
            return { uid: d.uid, id: d.id, color: d.color, nuevo: !!d.nuevo, especial: !!d.especial, parecido: !!d.parecido, cont: cont, sombra: sombra, aura: aura, sp: sp, D: D, bx: x, by: y, esc: esc || 1, fase: d.fase || azar(0, 6), hop: -1, wob: 0, ver: 0, hecho: false, marcado: false, aparece: false, desfile: undefined };
        }
        quitarObjeto(o) { if (o && o.cont && o.cont.scene) o.cont.destroy(); }
        objDe(uid) { return this.objs.filter(function (q) { return q.uid === uid; })[0]; }
        pendientes() { return this.objs.filter(function (o) { return o.nuevo && !o.hecho; }); }

        configurarNivel(nivel) { S.params = R.parametrosNivel(S.cfg, nivel); this.ayudaEst = R.crearEstadoAyuda(S.params); }

        prepararRonda(r) {
            this.limpiarRonda();
            this.ronda = r;
            this.ayudaEst = R.crearEstadoAyuda(S.params); this.ayudasDadas = 0; this.errores = 0; this.fallos = 0;
            var self = this;
            r.huecos.forEach(function (h) { self.claveObj(h.id, h.color); });
            r.nuevos.forEach(function (v) { self.claveObj(v.id, v.color); });
        }

        /** Los objetos aparecen en sus puestos y se quedan «respirando» mientras corre la barra de observación. */
        async mostrarObras(r, ms) {
            var self = this;
            this.ronda = r;
            this.txtBarra.setText((S.cfg.textos || {}).barra || "").setVisible(true);
            r.huecos.forEach(function (h, i) {
                var p = self.puesto(h.slot), o = self.crearObjeto(h, p.x, p.y, p.esc);
                o.aura.setTint(0xffe9a8).setAlpha(0.14);
                o.cont.setScale(0); o.aparece = true; self.objs.push(o);
                self.tw({ targets: o.cont, scaleX: o.esc, scaleY: o.esc, duration: 420, delay: 170 + 130 * i, ease: "Back.easeOut", onComplete: function () { o.aparece = false; } });
                setTimeout(function () { if (self.vivo(o.cont)) sonar("aparece"); }, 170 + 130 * i);
            });
            this.reloj = { t0: Date.now(), ms: ms, seg: -1 };
            await sleep(ms);
            this.reloj = null;
            this.txtBarra.setVisible(false);
            this.gBarra.clear();
            this.objs.forEach(function (o) { o.aparece = false; });
        }

        // ---------------------------------------------------------------- ocultamiento: con todo tapado se reacomodan y llega el visitante
        aplicarCambios() {
            var self = this, r = this.ronda;
            sonar("cambia");
            r.despues.forEach(function (d) {
                var o = self.objDe(d.uid);
                if (!o) return;
                var p = self.puesto(d.slot);
                o.bx = p.x; o.by = p.y; o.esc = p.esc; o.cont.setPosition(p.x, p.y);
                o.cont.setDepth(PRO.obra + p.y / 1000);
            });
            r.nuevos.forEach(function (v) {
                var p = self.puesto(v.slot), o = self.crearObjeto({ uid: v.uid, id: v.id, color: v.color, nuevo: true, especial: v.especial, parecido: v.parecido, fase: v.fase }, p.x, p.y, p.esc);
                o.cont.setScale(p.esc); self.objs.push(o);
            });
        }

        async ocultar(tipo) {
            var self = this, ap = tipo || "apagon", extra = [], i;
            this.reloj = null; this.txtBarra.setVisible(false); this.gBarra.clear();
            sonar("cubre", ap);
            if (ap === "apagon") {
                this.velo.setFillStyle(0x03040c, 1);
                await this.tw({ targets: this.velo, alpha: 0.97, duration: 420 });
                var ojos = this.img("ojos", 380, 470).setDepth(PRO.tapa).setAlpha(0).setScale(0.9); extra.push(ojos);
                this.tw({ targets: ojos, alpha: 1, duration: 260 });
                await sleep(260);
                var corre = this.tw({ targets: ojos, x: 1180, y: 380, duration: 1000, ease: "Sine.easeInOut" });
                await sleep(450);
                this.aplicarCambios();
                await corre;
                this.tw({ targets: ojos, alpha: 0, duration: 200 });
                await sleep(260);
                sonar("descubre", ap);
                await this.tw({ targets: this.velo, alpha: 0.35, duration: 120 });
                await this.tw({ targets: this.velo, alpha: 0.95, duration: 140 });
                await this.tw({ targets: this.velo, alpha: 0.2, duration: 160 });
                await this.tw({ targets: this.velo, alpha: 0.7, duration: 120 });
                await this.tw({ targets: this.velo, alpha: 0, duration: 420 });
                this.velo.setFillStyle(0x000000, 1);
            } else if (ap === "cortina") {
                var izq = this.img("cortina", -560, -280).setOrigin(1, 0).setDepth(PRO.tapa).setScale(1, 1.15), der = this.img("cortina", 2160, -280).setOrigin(0, 0).setFlipX(true).setDepth(PRO.tapa).setScale(1, 1.15);
                extra.push(izq, der);
                await Promise.all([this.tw({ targets: izq, x: 830, duration: 760, ease: "Cubic.easeInOut" }), this.tw({ targets: der, x: 770, duration: 760, ease: "Cubic.easeInOut" })]);
                this.cameras.main.shake(140, 0.002);
                this.aplicarCambios();
                await this.tw({ targets: [izq, der], y: -270, duration: 120, yoyo: true, repeat: 3 });
                await sleep(300);
                sonar("descubre", ap);
                await Promise.all([this.tw({ targets: izq, x: -560, duration: 820, ease: "Cubic.easeInOut" }), this.tw({ targets: der, x: 2160, duration: 820, ease: "Cubic.easeInOut" })]);
            } else {
                var puffs = [], paleta = [0xffd6f0, 0xd6f0ff, 0xfff2b8, 0xe0d4ff, 0xd4ffe6];
                for (i = 0; i < 26; i++) {
                    var p = this.img("humo", azar(-100, 1700), azar(-60, 960)).setDepth(PRO.tapa).setTint(paleta[i % 5]).setScale(0.2).setAlpha(0);
                    puffs.push(p); extra.push(p);
                    this.tw({ targets: p, scale: azar(2.4, 3.8), alpha: 0.96, duration: 720, delay: i * 14, ease: "Cubic.easeOut" });
                }
                await sleep(820);
                this.aplicarCambios();
                for (i = 0; i < 14; i++) this.chispas(azar(200, 1400), azar(220, 700), COLORES[i % COLORES.length], 1.1, 6);
                await sleep(520);
                sonar("descubre", ap);
                await Promise.all(puffs.map(function (p, q) { return self.tw({ targets: p, alpha: 0, duration: 760, delay: q * 10 }); }));
            }
            extra.forEach(function (g) { self.quitar(g); });
            this.pasea = this.ronda && this.ronda.movimiento === "pasea";
        }

        // ---------------------------------------------------------------- el lazo
        objetivos() {
            var rr = (S.params && S.params.radioObjeto) || 75;
            return this.objs.filter(function (o) { return !o.hecho; }).map(function (o) { return { uid: o.uid, x: o.cont.x, y: o.cont.y, r: rr * o.esc, nuevo: o.nuevo, hecho: false }; });
        }
        lazoColor() { return colorLazo(this.ronda && this.ronda.lazo); }

        bajar(p) {
            if (this.finalOn) { this.moverFoco(p); return; }
            if (!this.entradaOn || this.ocupado || this.pausado) return;
            var m = this.aMundo(p.x, p.y);
            this.trazo = [m]; this.cabeza = m; this.gLazo.clear();
            R.registrarActividad(this.ayudaEst);
            sonar("agarra");
        }
        mover(p) {
            if (this.finalOn) { this.moverFoco(p); return; }
            if (!this.trazo) return;
            var m = this.aMundo(p.x, p.y), u = this.trazo[this.trazo.length - 1];
            if (Math.hypot(m.x - u.x, m.y - u.y) < 7) return;
            if (this.trazo.length < 500) this.trazo.push(m);
            this.cabeza = m;
            R.registrarActividad(this.ayudaEst);
            this.dibujarLazo();
        }
        subir() {
            if (!this.trazo) return;
            var pts = this.trazo; this.trazo = null;
            this.soltarLazo(pts);
        }
        dibujarLazo(col, grosor, destino, trazo) {
            var g = destino || this.gLazo, pts = trazo || this.trazo || this.ultimoTrazo || [], c = col != null ? col : this.lazoColor();
            g.clear();
            if (pts.length < 2) return;
            [[(grosor || 12) + 16, 0.22], [grosor || 12, 0.95]].forEach(function (e) {
                g.lineStyle(e[0], c, e[1]); g.beginPath(); g.moveTo(pts[0].x, pts[0].y);
                for (var i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
                g.strokePath();
            });
            g.fillStyle(c, 1); g.fillCircle(pts[pts.length - 1].x, pts[pts.length - 1].y, 10);
        }
        /** El trazo pasa a una copia que se desvanece sola: así un lazo nuevo puede empezar enseguida sin que lo borre el anterior. */
        desvanecerLazo(col, ms) {
            var self = this, copia = this.add.graphics().setDepth(PRO.lazo);
            this.dibujarLazo(col, null, copia, this.ultimoTrazo);
            this.gLazo.clear();
            return this.tw({ targets: copia, alpha: 0, duration: ms || 520, delay: 160 }).then(function () { self.quitar(copia); });
        }

        /** Un trazo terminado (del dedo o de la demo): se evalúa y el resultado se anima. */
        soltarLazo(pts) {
            var ev = R.evaluarLazo(pts, this.objetivos(), S.params), self = this;
            this.ultimoTrazo = pts; this.trazo = null;
            this.dibujarLazo();
            this.historial = (this.historial || []).concat([ev.estado + ":" + ev.juicio]).slice(-12);
            if (ev.estado === "corto") { this.gLazo.clear(); return Promise.resolve(ev); }
            if (ev.estado === "abierto") { sonar("no"); R.registrarIntento(this.ayudaEst, false); this.desvanecerLazo(0xff9a52); emitir("intento", { motivo: "abierto" }); return Promise.resolve(ev); }
            if (ev.juicio === "ninguno") { sonar("no"); R.registrarIntento(this.ayudaEst, false); this.desvanecerLazo(0xff9a52); emitir("intento", { motivo: "ninguno" }); return Promise.resolve(ev); }
            if (ev.juicio === "varios") { sonar("no"); R.registrarIntento(this.ayudaEst, false); this.desvanecerLazo(0xff9a52); emitir("intento", { motivo: "varios" }); return Promise.resolve(ev); }
            var o = this.objDe(ev.uid);
            if (!o) return Promise.resolve(ev);
            return (ev.juicio === "nuevo" ? this.aciertaNuevo(o) : this.fallaIgual(o)).then(function () { return ev; });
        }

        async fallaIgual(o) {
            var self = this;
            this.errores++; R.registrarIntento(this.ayudaEst, false);
            if (!o.marcado) { o.marcado = true; this.fallos++; }
            sonar("no");
            this.desvanecerLazo(0x6fb8ff);
            this.tw({ targets: o, wob: 0.12, duration: 70, yoyo: true, repeat: 4 }).then(function () { o.wob = 0; });
            var ic = this.img("igual", o.cont.x, o.cont.y - 70 * o.esc).setDepth(PRO.fx).setScale(0).setAlpha(0.95); this.extras.push(ic);
            this.tw({ targets: ic, scale: 0.7, duration: 260, ease: "Back.easeOut" });
            this.tw({ targets: ic, alpha: 0, duration: 400, delay: 1500 }).then(function () { self.quitar(ic); });
            this.reaccionFondo(0xffa94d, 0.07);
            emitir("error", { uid: o.uid, id: o.id, motivo: "igual", errores: this.errores, repetido: false });
        }

        async aciertaNuevo(o) {
            var self = this;
            this.ocupado = true; o.hecho = true; o.ver = 1;
            R.registrarIntento(this.ayudaEst, true);
            this.desvanecerLazo(0xffd43b, 900);
            sonar(o.especial ? "estrella" : "acierta");
            o.aura.setTint(0xffd43b).setAlpha(0.85);
            this.hallados.push({ id: o.id, color: o.color, especial: o.especial });
            this.chispas(o.cont.x, o.cont.y, 0xffd43b, 1.3, 14);
            this.reaccionFondo(0x7dff9a, 0.16);
            var cartel = this.add.text(o.cont.x, o.cont.y - 112 * o.esc, "¡NUEVO!", { fontFamily: "Fredoka, Arial Rounded MT Bold, Arial", fontSize: "38px", fontStyle: "700", color: "#fff3bf", stroke: "#8a3f00", strokeThickness: 9 }).setOrigin(0.5).setDepth(PRO.fx + 1).setScale(0);
            this.extras.push(cartel);
            this.tw({ targets: cartel, scale: 1, duration: 360, ease: "Back.easeOut" });
            this.tw({ targets: o, wob: 0.14, duration: 80, yoyo: true, repeat: 5 }).then(function () { o.wob = 0; });
            o.hop = 0;
            var quedan = this.pendientes().length;
            emitir("acierto", { uid: o.uid, id: o.id, color: o.color, especial: o.especial, parecido: o.parecido, quedan: quedan, total: this.ronda.nuevos.length, errores: this.errores });
            await sleep(700);
            this.ocupado = false;
        }

        // ---------------------------------------------------------------- ayuda y teclado
        agitar(nivel) {
            var p = this.pendientes()[0];
            if (!p || !this.vivo(p.cont)) return;
            sonar("pista");
            this.tw({ targets: p, wob: 0.1, duration: 90, yoyo: true, repeat: 5 }).then(function () { p.wob = 0; });
            p.aura.setTint(0xfff3a8).setAlpha(0.85);
            this.chispas(p.cont.x, p.cont.y - 50, 0xfff3a8, 1, 8);
            void nivel;
        }
        teclado() {
            var self = this, kb = this.input.keyboard;
            if (!kb) return;
            var mover = function (d) {
                if (!self.entradaOn || self.ocupado) return;
                var l = self.objs.filter(function (o) { return !o.hecho; }).sort(function (a, b) { return a.bx - b.bx || a.by - b.by; });
                if (!l.length) return;
                var i = self.focoTecla ? l.indexOf(self.focoTecla) : -1;
                self.focoTecla = l[(i + d + l.length) % l.length];
                sonar("tic", false);
            };
            kb.on("keydown-RIGHT", function () { mover(1); }); kb.on("keydown-DOWN", function () { mover(1); });
            kb.on("keydown-LEFT", function () { mover(-1); }); kb.on("keydown-UP", function () { mover(-1); });
            kb.on("keydown-TAB", function (e) { if (e && e.preventDefault) e.preventDefault(); mover(1); });
            var actuar = function () {
                var o = self.focoTecla;
                if (!self.entradaOn || self.ocupado || !o || o.hecho || !self.vivo(o.cont)) return;
                R.registrarActividad(self.ayudaEst);
                (o.nuevo ? self.aciertaNuevo(o) : self.fallaIgual(o));
            };
            kb.on("keydown-ENTER", actuar); kb.on("keydown-SPACE", actuar);
        }

        chispas(x, y, color, k, n) {
            var s = k || 1;
            for (var i = 0; i < (n || 8); i++) {
                var a = i / (n || 8) * Math.PI * 2 + azar(-0.2, 0.2), d = azar(50, 100) * s;
                var e = this.img("sparkle", x, y).setDepth(PRO.fx).setBlendMode(Phaser.BlendModes.ADD).setTint(color || 0xffffff).setScale(0.2).setAlpha(1);
                this.tw({ targets: e, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, scale: azar(0.25, 0.45) * s, alpha: 0, duration: azar(420, 700), onComplete: (function (g) { return function () { g.destroy(); }; })(e) });
            }
        }

        /** Fuego artificial de luz: un cohete sube y estalla en estrellas de colores. */
        async fuego(x, y, color) {
            var col = color || COLORES[Math.floor(Math.random() * COLORES.length)];
            var h = this.img("glow", x + azar(-30, 30), 880).setDepth(PRO.fx).setBlendMode(Phaser.BlendModes.ADD).setTint(col).setScale(0.35).setAlpha(0.9);
            await this.tw({ targets: h, y: y, duration: 640, ease: "Sine.easeOut" });
            var cx = h.x; h.destroy();
            for (var i = 0; i < 26; i++) {
                var a = i / 26 * Math.PI * 2, d = azar(90, 190);
                var e = this.img("sparkle", cx, y).setDepth(PRO.fx).setBlendMode(Phaser.BlendModes.ADD).setTint(i % 3 ? col : 0xffffff).setScale(0.3).setAlpha(1);
                this.tw({ targets: e, x: cx + Math.cos(a) * d, y: y + Math.sin(a) * d + 50, scale: azar(0.2, 0.5), alpha: 0, duration: azar(800, 1300), ease: "Quad.easeOut", onComplete: (function (g) { return function () { g.destroy(); }; })(e) });
            }
        }

        // ---------------------------------------------------------------- cierres
        async celebrarRonda(estrellas) {
            var self = this;
            this.entradaOn = false; this.trazo = null; this.pasea = false;
            sonar("rondaLista");
            this.objs.forEach(function (o, i) {
                o.hop = 0; if (!o.hecho) o.aura.setTint(0x7dff9a).setAlpha(0.3);
                setTimeout(function () { if (self.vivo(o.cont)) self.chispas(o.cont.x, o.cont.y, COLORES[i % COLORES.length], 0.9, 8); }, 100 + i * 120);
            });
            for (var i = 0; i < 2; i++) this.fuego(azar(300, 1300), azar(150, 340));
            var n = Math.max(1, Math.min(3, estrellas || 3));
            for (var q = 0; q < 3; q++) {
                var s = this.img(q < n ? "estrellaDorada" : "estrellaVacia", 800 + (q - 1) * 130, 130).setDepth(PRO.fx + 2).setScale(0).setAlpha(0);
                this.extras.push(s);
                this.tw({ targets: s, scale: 1.25, alpha: 1, duration: 420, delay: 300 + q * 260, ease: "Back.easeOut" });
                if (q < n) { (function (sq, d) { setTimeout(function () { if (self.vivo(sq)) { sonar("estrella"); self.chispas(sq.x, sq.y, 0xffe27a, 0.9, 8); } }, d); })(s, 420 + q * 260); }
            }
            await sleep(2300);
        }

        async despejar() {
            var self = this;
            var todo = [].concat(this.objs.map(function (o) { return o.cont; }), this.extras);
            await Promise.all(todo.map(function (g) { return self.vivo(g) ? self.tw({ targets: g, alpha: 0, duration: 450 }) : null; }));
        }

        limpiarRonda() {
            var self = this;
            this.objs.forEach(function (o) { self.quitarObjeto(o); });
            this.objs = [];
            this.extras.forEach(function (g) { self.quitar(g); });
            this.extras = [];
            this.trazo = null; this.ultimoTrazo = null; this.focoTecla = null; this.ocupado = false; this.pasea = false;
            this.reloj = null; if (this.txtBarra) this.txtBarra.setVisible(false); if (this.gBarra) this.gBarra.clear(); if (this.gAyuda) this.gAyuda.clear();
            if (this.gLazo) { this.gLazo.clear(); this.gLazo.setAlpha(1); }
            if (this.velo) { this.velo.setAlpha(0); this.velo.setFillStyle(0x000000, 1); }
        }

        /** Cierre «La vitrina del detective»: los visitantes descubiertos saltan a una vitrina iluminada; la linterna mágica sigue al dedo. */
        async galeria() {
            var self = this;
            this.entradaOn = false; this.trazo = null;
            await this.despejar();
            this.limpiarRonda();
            var g = this.add.graphics().setDepth(PRO.vitrina); this.extras.push(g);
            var X0 = 215, Y0 = 150, VW = 970, VH = 660;
            g.fillStyle(0x000000, 0.45); g.fillRoundedRect(X0 + 14, Y0 + 22, VW, VH, 26);                                   // sombra
            g.fillStyle(0x4a2f1e, 1); g.fillRoundedRect(X0, Y0, VW, VH, 26);                                                // marco de madera
            g.fillStyle(0x6e4528, 1); g.fillRoundedRect(X0 + 8, Y0 + 8, VW - 16, 18, 10);
            g.fillStyle(0x1a2344, 1); g.fillRoundedRect(X0 + 34, Y0 + 40, VW - 68, VH - 98, 16);                           // fondo
            g.fillGradientStyle(0x2a3a70, 0x2a3a70, 0x141b3a, 0x141b3a, 1); g.fillRoundedRect(X0 + 34, Y0 + 40, VW - 68, VH - 98, 16);
            [330, 585].forEach(function (y) { g.fillStyle(0xcfe8ff, 0.5); g.fillRoundedRect(X0 + 34, y, VW - 68, 16, 6); g.fillStyle(0xffffff, 0.6); g.fillRect(X0 + 40, y + 2, VW - 80, 3); });   // tablas de cristal
            g.fillStyle(0x8a5a2c, 1); g.fillRoundedRect(X0 + 20, Y0 + VH - 60, VW - 40, 40, 12);                              // base
            var cono = this.add.graphics().setDepth(PRO.vitrina + 1).setBlendMode(Phaser.BlendModes.ADD); this.extras.push(cono);
            cono.fillStyle(0xfff0b0, 0.1); cono.fillTriangle(X0 + VW / 2 - 40, Y0 + 40, X0 + VW / 2 + 40, Y0 + 40, X0 + VW / 2 + 400, Y0 + VH - 60); cono.fillTriangle(X0 + VW / 2 - 40, Y0 + 40, X0 + VW / 2 + 40, Y0 + 40, X0 + VW / 2 - 400, Y0 + VH - 60);
            var cristal = this.add.graphics().setDepth(PRO.vitrina + 6); this.extras.push(cristal);
            cristal.fillStyle(0xffffff, 0.07); cristal.fillRoundedRect(X0 + 34, Y0 + 40, VW - 68, VH - 98, 16);
            cristal.fillStyle(0xffffff, 0.1); cristal.fillTriangle(X0 + 90, Y0 + 40, X0 + 190, Y0 + 40, X0 + 60, Y0 + VH - 58); cristal.fillTriangle(X0 + 250, Y0 + 40, X0 + 290, Y0 + 40, X0 + 190, Y0 + VH - 58);
            var rot = this.add.text(X0 + VW / 2, Y0 + 22, (S.cfg.textos || {}).vitrina || "La vitrina del detective", { fontFamily: "Fredoka, Arial Rounded MT Bold, Arial", fontSize: "26px", fontStyle: "700", color: "#ffe9a8" }).setOrigin(0.5, 0).setDepth(PRO.vitrina + 7); this.extras.push(rot);
            // los visitantes descubiertos (sin repetir) se acomodan en las dos tablas de cristal
            var vistos = {}, lista = [];
            this.hallados.forEach(function (q) { var k = q.id + q.color; if (!vistos[k]) { vistos[k] = 1; lista.push(q); } });
            lista = lista.slice(0, 8);
            var arriba = lista.slice(0, Math.ceil(lista.length / 2)), abajo = lista.slice(arriba.length);
            this.finalObjs = [];
            var pos = [];
            [[arriba, 330], [abajo, 585]].forEach(function (f) { f[0].forEach(function (q, i) { pos.push({ q: q, x: X0 + VW / 2 + (i - (f[0].length - 1) / 2) * 215, y: f[1] - 64 }); }); });
            sonar("final");
            for (var i = 0; i < pos.length; i++) {
                var p = pos[i], o = this.crearObjeto({ uid: "v" + i, id: p.q.id, color: p.q.color, especial: p.q.especial }, p.x, -120, 0.82, PRO.vitrina + 3);
                o.cont.setScale(0.82); o.esc = 0.82; o.vit = true; o.aura.setTint(0xfff0b0).setAlpha(0.18); this.objs.push(o); this.finalObjs.push(o);
                var nom = (S.cfg.objetos[p.q.id] || {}).nombre || p.q.id;
                var pl = this.add.text(p.x, p.y + 78, nom.charAt(0).toUpperCase() + nom.slice(1), { fontFamily: "Fredoka, Arial Rounded MT Bold, Arial", fontSize: "20px", fontStyle: "700", color: "#3a2210", backgroundColor: "#e9c46a", padding: { x: 10, y: 2 } }).setOrigin(0.5).setDepth(PRO.vitrina + 4).setAlpha(0); this.extras.push(pl);
                this.tw({ targets: o.cont, y: p.y, duration: 560, ease: "Bounce.easeOut" });
                o.by = p.y; o.bx = p.x;
                this.tw({ targets: pl, alpha: 1, duration: 300, delay: 360 });
                setTimeout((function (oo) { return function () { if (self.vivo(oo.cont)) { sonar("pegaFoto"); self.chispas(oo.cont.x, oo.cont.y, 0xffe27a, 0.8, 6); } }; })(o), 520);
                await sleep(430);
            }
            this.finalOn = true; this.fuegosOn = true;
            this.foco = this.img("glow", 800, 450).setDepth(PRO.vitrina + 5).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff0b0).setDisplaySize(380, 380).setAlpha(0.35); this.extras.push(this.foco);
            (function lanzar() { if (!self.fuegosOn || !self.scene) return; self.fuego(azar(1250, 1500), azar(130, 420)); self.fuego(azar(60, 180), azar(130, 420)); setTimeout(lanzar, azar(700, 1100)); })();
            await sleep(2600);
        }
        moverFoco(p) { if (!this.foco || !this.vivo(this.foco)) return; var m = this.aMundo(p.x, p.y); this.foco.setPosition(m.x, m.y); }
        pararFuegos() { this.fuegosOn = false; }

        async insignia(nivel, nombre) {
            var clave = "insignia_" + nivel;
            var im = this.img(clave, 1390, 330).setDepth(PRO.fx + 2).setScale(0.05).setAlpha(0);
            var halo = this.img("glow", 1390, 330).setDepth(PRO.fx + 1).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffd43b).setScale(0.2).setAlpha(0);
            var tx = this.add.text(1390, 470, nombre || "", { fontFamily: "Fredoka, Arial Rounded MT Bold, Arial", fontSize: "30px", fontStyle: "700", color: "#fff3bf", stroke: "#1b1030", strokeThickness: 8, align: "center", wordWrap: { width: 330 } }).setOrigin(0.5, 0).setDepth(PRO.fx + 3).setAlpha(0);
            this.halo = halo;
            sonar("medalla");
            this.tw({ targets: halo, scale: 3, alpha: 0.7, duration: 700 });
            this.tw({ targets: tx, alpha: 1, duration: 600, delay: 400 });
            await this.tw({ targets: im, scale: 0.7, alpha: 1, duration: 700, ease: "Back.easeOut" });
            this.chispas(1390, 330, 0xffd43b, 1.4, 12);
            this.insigniaIm = im;
        }

        // ---------------------------------------------------------------- bucle
        update(tiempo, delta) {
            if (this.pausado) return;
            var dtMs = Math.min(50, delta || 16), dt = dtMs / 1000;
            this.t += dt;
            var t = this.t, self = this;
            this.dibujarBarra();

            this.objs.forEach(function (o) {
                if (!self.vivo(o.cont)) return;
                var salto = 0;
                if (o.hop >= 0) { o.hop += dt; salto = -Math.abs(Math.sin(o.hop * 9)) * 22 * Math.max(0, 1 - o.hop / 1.1); if (o.hop > 1.1) o.hop = -1; }
                {
                    var dx = 0;
                    if (self.pasea && self.entradaOn && !o.hecho && !o.vit) dx = Math.sin(t * 0.9 + o.fase) * 26;
                    o.cont.x = o.bx + dx; o.cont.y = (o.vit && o.cont.y < o.by - 3 ? o.cont.y : o.by) + Math.sin(t * 1.8 + o.fase) * (o.vit ? 2 : 4) + salto;
                }
                if (!o.aparece) {
                    var resp = 1 + 0.03 * Math.sin(t * 2.1 + o.fase);
                    o.cont.setScale(o.esc * resp * (o.ver ? 1.1 : 1));
                }
                o.cont.setRotation(o.wob * Math.sin(t * 38));
                if (o.ver) o.aura.setAlpha(0.7 + 0.15 * Math.sin(t * 5));
                else if (o.aura.alpha > 0.16 && o.hop < 0) o.aura.setAlpha(Math.max(0.14, o.aura.alpha - dt * 0.5));
                if (!o.vit) o.cont.setDepth(PRO.obra + o.by / 1000);
            });
            this.dibujarAyuda();

            // ayuda: el visitante se agita si el niño se detiene o falla varias veces
            if (this.entradaOn && this.ayudaAuto && this.ronda && !this.ocupado && !this.trazo) {
                var info = R.ayuda(this.ayudaEst, dtMs, this.pendientes().length > 0);
                if (info.dar) {
                    this.ayudasDadas++;
                    R.ayudaDada(this.ayudaEst);
                    this.agitar(info.nivel);
                    emitir("ayuda", { motivo: info.motivo, nivel: info.nivel, n: this.ayudasDadas });
                }
            }
            this.animarVivo(dt, t);
            if (this.finalOn && this.foco && this.vivo(this.foco)) {
                var f = this.foco;
                this.finalObjs.forEach(function (o) {
                    if (!self.vivo(o.cont)) return;
                    var cerca = Math.hypot(o.cont.x - f.x, o.cont.y - f.y) < 150;
                    o.ver = cerca ? 1 : 0;
                    if (cerca && Math.random() < 0.08) self.chispas(o.cont.x + azar(-50, 50), o.cont.y + azar(-50, 50), 0xfff0b0, 0.5, 2);
                });
                f.setAlpha(0.3 + 0.06 * Math.sin(t * 3));
            }
            if (this.halo && this.halo.active) this.halo.rotation += dt * 0.4;
            if (this.insigniaIm && this.insigniaIm.active) this.insigniaIm.setScale(0.7 + 0.025 * Math.sin(t * 2.2));
        }

        dibujarBarra() {
            var g = this.gBarra;
            g.clear();
            if (!this.reloj) return;
            var r = this.reloj, f = clamp((Date.now() - r.t0) / r.ms, 0, 1), faltan = Math.max(0, Math.ceil((r.ms - (Date.now() - r.t0)) / 1000));
            var x = 520, y = 106, w = 560, h = 26;
            g.fillStyle(0x1b1030, 0.78); g.fillRoundedRect(x - 6, y - 6, w + 12, h + 12, 18);
            g.fillStyle(0x4a3a6a, 1); g.fillRoundedRect(x, y, w, h, 13);
            var resto = Math.max(0.001, 1 - f);
            g.fillStyle(f > 0.75 ? 0xff8f6b : 0xffd43b, 1); g.fillRoundedRect(x, y, Math.max(26, w * resto), h, 13);
            if (faltan !== r.seg) { r.seg = faltan; if (faltan > 0 && faltan <= 3) sonar("tic", faltan === 1); }
        }

        /** Anillo del objeto enfocado con el teclado. */
        dibujarAyuda() {
            var g = this.gAyuda;
            g.clear();
            var o = this.focoTecla;
            if (!this.entradaOn || !o || o.hecho || !this.vivo(o.cont)) return;
            g.lineStyle(8, 0xfff3a8, 0.95); g.strokeCircle(o.cont.x, o.cont.y, D_OBRA * 0.66 * o.esc);
        }

        animarVivo(dt, t) {
            if (this.techo) this.techo.setAlpha((S.tema === "arbol" ? 0.12 : 0.15) + 0.03 * Math.sin(t * 1.9));
            if (this.luna) this.luna.setAlpha(0.2 + 0.04 * Math.sin(t * 1.3));
            this.lluvia.forEach(function (l) { l.im.y += l.v * dt; if (l.im.y > l.y1) { l.im.y = l.y0; l.im.x = l.x0 + Math.random() * (l.x1 - l.x0); } });
            this.luces.forEach(function (l) { l.im.setAlpha(0.45 + 0.45 * Math.sin(t * l.v + l.f)); });
            this.motas.forEach(function (m) {
                m.im.setAlpha(0.16 + 0.18 * Math.sin(t * 1.3 + m.f));
                m.im.x += m.vx * dt; m.im.y += m.vy * dt;
                if (m.im.y < m.y0) m.im.y = m.y1; if (m.im.y > m.y1) m.im.y = m.y0; if (m.im.x < m.x0) m.im.x = m.x1; if (m.im.x > m.x1) m.im.x = m.x0;
            });
        }

        /** Demo y pruebas: el lazo lo traza el programa alrededor de un objeto, paso a paso, y se evalúa igual que el del dedo. */
        async lazoAuto(uid, ms, radio) {
            var o = this.objDe(uid);
            if (!o) return null;
            var n = 46, r = (radio || 1.3) * ((S.params && S.params.radioObjeto) || 75) * o.esc, pts = [], cx = o.cont.x, cy = o.cont.y;
            this.trazo = []; this.gLazo.clear(); this.gLazo.setAlpha(1);
            sonar("agarra");
            for (var i = 0; i <= n; i++) {
                var a = -Math.PI / 2 + i / n * Math.PI * 2 * 1.04;
                pts.push({ x: cx + Math.cos(a) * r * 1.06, y: cy + Math.sin(a) * r * 0.9 });
                this.trazo = pts.slice(); this.cabeza = pts[i];
                this.dibujarLazo();
                await sleep((ms || 1000) / n);
            }
            this.trazo = null;
            return this.soltarLazo(pts);
        }
    }

    // ------------------------------------------------------------------ montaje y API
    function aPantalla(x, y) {
        var c = juego && juego.canvas, r = c ? c.getBoundingClientRect() : null;
        if (!r || !escena) return { x: x, y: y };
        var k = escena.k;
        return { x: r.left + r.width / 2 + (x - W / 2) * k, y: r.top + r.height / 2 + (y - H / 2) * k };
    }
    function fuentesListas() {
        if (!document.fonts || !document.fonts.load) return Promise.resolve();
        return Promise.race([document.fonts.load("700 20px Fredoka"), sleep(1500)]).catch(function () { /* Arial */ });
    }
    function conEscena(fn) { return function () { return escena ? fn.apply(null, arguments) : Promise.resolve(); }; }

    var API = {
        montar: function (contenedor, config, opc) {
            el = contenedor;
            S.cfg = config; S.juego = config.juego || {}; S.esc = (opc && opc.escenario) || 0;
            var e = (S.juego.escenarios || [])[S.esc] || {};
            S.tema = e.tema || A.TEMAS[S.esc] || "despacho";
            S.params = R.parametrosNivel(config, opc && opc.nivel);
            if (!Phaser || !el || !G || !R || !A) return Promise.resolve(false);
            return fuentesListas().then(function () {
                return new Promise(function (resolve) {
                    espera = resolve;
                    juego = new Phaser.Game({
                        type: Phaser.AUTO, parent: el, backgroundColor: "#120a20", banner: false,
                        scale: { mode: Phaser.Scale.RESIZE, width: "100%", height: "100%" },
                        input: { activePointers: 1 }, render: { antialias: true }, scene: [Escena]
                    });
                    global.__pedniaPhaserGame = juego;
                    setTimeout(function () { if (espera === resolve) { espera = null; resolve(!!escena); } }, 9000);
                });
            }).then(function (ok) { return ok && escena ? escena.cargarInsignias().then(function () { return true; }) : ok; });
        },
        listo: function () { return !!escena; },
        al: function (n, fn) { cb[n] = fn; },
        configurar: function (nivel) { if (escena) escena.configurarNivel(nivel); else S.params = R.parametrosNivel(S.cfg, nivel); },
        reacomodar: function () { if (juego) { juego.scale.refresh(); juego.scale.updateBounds(); if (escena) escena.reacomodar(); } },
        entrada: function (on) {
            if (!escena) return;
            escena.entradaOn = !!on;
            if (on) { if (escena.scale) escena.scale.updateBounds(); escena.ayudaEst = R.crearEstadoAyuda(S.params); }
            else { escena.trazo = null; escena.focoTecla = null; }
        },
        ayudaAutomatica: function (on) { if (escena) escena.ayudaAuto = !!on; },
        pausar: function (on) { if (!escena) return; escena.pausado = !!on; if (on) escena.tweens.pauseAll(); else escena.tweens.resumeAll(); },
        encender: function () { if (!escena) return Promise.resolve(); sonar("encender"); return escena.tw({ targets: escena.negro, alpha: 0, duration: 900 }); },
        prepararRonda: function (r) { if (escena) escena.prepararRonda(r); },
        mostrarObras: conEscena(function (r, ms) { return escena.mostrarObras(r, ms); }),
        ocultar: conEscena(function (t) { return escena.ocultar(t); }),
        celebrarRonda: conEscena(function (n) { return escena.celebrarRonda(n); }),
        despejar: conEscena(function () { return escena.despejar(); }),
        limpiarRonda: function () { if (escena) escena.limpiarRonda(); },
        pendientes: function () { return escena ? escena.pendientes().map(function (o) { return o.uid; }) : []; },
        fallos: function () { return escena ? escena.fallos : 0; },
        galeria: conEscena(function () { return escena.galeria(); }),
        pararFuegos: function () { if (escena) escena.pararFuegos(); },
        insignia: conEscena(function (nivel, nombre) { return escena.insignia(nivel, nombre); }),
        /** Demo: la mano rodea un objeto (la demo bloquea el dedo; esto salta el bloqueo). */
        demoLazo: conEscena(function (uid, ms) { return escena.lazoAuto(uid, ms); }),
        /** Coordenadas de pantalla: obj:<uid> (centro) | lazo (la punta del trazo) | visitante (el primer visitante sin descubrir). */
        puntoDe: function (id) {
            if (!escena) return null;
            var m = String(id).split(":"), o;
            if (m[0] === "obj") { o = escena.objDe(m[1]); return o ? aPantalla(o.cont.x, o.cont.y) : null; }
            if (m[0] === "lazo") return escena.cabeza ? aPantalla(escena.cabeza.x, escena.cabeza.y) : null;
            if (m[0] === "visitante") { o = escena.pendientes()[0]; return o ? aPantalla(o.cont.x, o.cont.y) : null; }
            return null;
        },
        aPantalla: aPantalla,
        probar: {
            escena: function () { return escena; },
            /** Rodea un objeto con un lazo perfecto (mismo camino de evaluación que el dedo). */
            lazo: function (uid) { return escena ? escena.lazoAuto(uid, 200).then(function (ev) { return ev && (ev.estado + ":" + ev.juicio); }) : Promise.resolve(null); },
            /** Un lazo gigante que encierra varios objetos, o un trazo abierto, para probar los avisos. */
            lazoMalo: function (tipo) {
                if (!escena) return Promise.resolve(null);
                var os = escena.objs.filter(function (o) { return !o.hecho; }), pts = [], i;
                if (tipo === "abierto") { var o0 = os[0]; for (i = 0; i < 24; i++) pts.push({ x: o0.cont.x + Math.cos(i / 34 * 6.28) * 100, y: o0.cont.y + Math.sin(i / 34 * 6.28) * 100 }); }
                else if (tipo === "vacio") { for (i = 0; i <= 40; i++) pts.push({ x: 800 + Math.cos(i / 40 * 6.283) * 70, y: 200 + Math.sin(i / 40 * 6.283) * 70 }); }
                else { for (i = 0; i <= 60; i++) pts.push({ x: 800 + Math.cos(i / 60 * 6.283) * 700, y: 570 + Math.sin(i / 60 * 6.283) * 330 }); }
                return escena.soltarLazo(pts).then(function (ev) { return ev.estado + ":" + ev.juicio; });
            },
            info: function () {
                var e = escena;
                return {
                    entradaOn: e.entradaOn, k: +e.k.toFixed(3), errores: e.errores, fallos: e.fallos, ocupado: e.ocupado, pasea: !!e.pasea, tema: S.tema, historial: (e.historial || []).slice(),
                    hallados: e.hallados.map(function (q) { return q.id; }),
                    objs: e.objs.map(function (o) { return { uid: o.uid, id: o.id, color: o.color, nuevo: o.nuevo, hecho: o.hecho, marcado: o.marcado, x: Math.round(o.cont.x), y: Math.round(o.cont.y) }; })
                };
            }
        }
    };
    global.EscenaNuevo = API;
})(typeof window !== "undefined" ? window : this);
