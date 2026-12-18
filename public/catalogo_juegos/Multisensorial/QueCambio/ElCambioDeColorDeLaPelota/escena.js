/**
 * EscenaPintor — «El Cambio de Color de la Pelota» (Phaser 4, mundo de diseño 1600 × 900 encajado en cualquier pantalla horizontal).
 *
 * Una «foto» con 3-6 objetos de colores que «respiran» mientras corre la barra de observación. Luego todo se cubre (flash de cámara, apagón o
 * cortina de pintura): el pintor travieso cambia el color de uno o dos objetos y aparecen los botes de pintura. El niño toma un bote (lo arrastra
 * o lo toca) y pinta el objeto que cambió con el color que tenía: si acierta, el color vuelve con una pincelada; si no, la pintura resbala sin
 * castigo (objeto sin cambio, ya tiene ese color u otro color). La escena anima y avisa; no decide el flujo ni habla (reglas.js / script.js).
 *
 *   configurar(nivel)           parámetros por edad (ayuda, radio).
 *   prepararRonda(ronda)        limpia lo anterior y deja listo el estante de la ronda.
 *   mostrarObras(ronda, ms)     la foto aparece con sus objetos y corre la barra de observación.
 *   ocultar(tipo)               flash | apagon | pintura: cambian los colores y aparecen los botes de pintura.
 *   entrada(on)                 dedo/teclado activos (tomar botes y pintar).
 *   celebrarRonda(estrellas) · despejar() · limpiarRonda() · galeria() · insignia(nivel, nombre) · pararFuegos()
 * Eventos (al): error {id, motivo, color, errores}, acierto {id, color, de, quedan, total, errores}, agarra {color}, sinBote {id}, ayuda {motivo, objetivo, nivel, n}.
 * Cada animación que espera script.js devuelve una Promise con respaldo por tiempo (con la pestaña oculta los tweens no corren).
 */
(function (global) {
    "use strict";

    var Phaser = global.Phaser, G = global.GraficosPintor, R = global.ReglasPintor;
    var W = 1600, H = 900;
    var PRO = { fondo: 0, vivo: 3, panel: 6, peana: 7, obra: 8, potes: 14, hover: 20, pincel: 40, velo: 59, tapa: 60, hud: 70, fx: 75, texto: 78, negro: 100 };
    var COLORES = [0xff6b6b, 0xffd43b, 0x51cf66, 0x4dabf7, 0xcc5de8, 0xff922b, 0xffffff];
    var D_OBRA = 150, POTE_W = 170, POTE_H = 193, POTE_Y = 785;
    var PANELES = { estudio: { panel: 0xfffaf0, borde: 0x7a5cd6 }, taller: { panel: 0xfffdf5, borde: 0xd98a3a }, detective: { panel: 0xf3ead2, borde: 0xa8742e } };

    var cb = {};
    var S = { cfg: null, juego: {}, esc: 0, params: null, tema: "estudio" };
    var juego = null, escena = null, el = null, espera = null;

    function emitir(n, d) { if (cb[n]) { try { cb[n](d); } catch (e) { console.error("[Pintor] evento " + n, e); } } }
    function sonar(n, a) { var s = global.SonidosPintor; if (s && typeof s[n] === "function") { try { s[n](a); } catch (e) { /* sin audio */ } } }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function azar(a, b) { return a + Math.random() * (b - a); }
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function hexDe(c) { var o = (S.cfg.colores || {})[c]; return o ? o.hex : "#888888"; }
    function tinte(c) { return parseInt(hexDe(c).slice(1), 16); }

    class Escena extends Phaser.Scene {
        constructor() { super({ key: "pintor" }); }

        create() {
            escena = this;
            var self = this;
            G.claves(S.tema).forEach(function (k) { if (!self.textures.exists(k)) self.textures.addCanvas(k, G.lienzo(k, { tema: S.tema })); });
            this.t = 0; this.k = 1; this.pausado = false;
            this.ronda = null; this.objs = []; this.peanas = []; this.potes = []; this.extras = []; this.hechos = [];
            this.entradaOn = false; this.ayudaAuto = true; this.ayudasDadas = 0; this.errores = 0; this.ocupado = false;
            this.arr = null; this.sel = null; this.pincel = null; this.hover = null; this.foco = null; this.historial = [];
            this.reloj = null; this.ayudaEst = R.crearEstadoAyuda(S.params);
            this.motas = []; this.vivos = []; this.fuegosOn = false;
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
            this.blanco = this.add.rectangle(800, 450, 3600, 2400, 0xffffff, 1).setDepth(PRO.velo + 1).setAlpha(0);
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

        // ---------------------------------------------------------------- texturas por color (se hornean al usarse)
        claveObj(id, color) {
            var k = "ob_" + id + "_" + color;
            if (!this.textures.exists(k)) this.textures.addCanvas(k, G.objeto(id, hexDe(color)));
            return k;
        }
        clavePote(color) { var k = "po_" + color; if (!this.textures.exists(k)) this.textures.addCanvas(k, G.pote(hexDe(color))); return k; }
        clavePincel(color) { var k = "pi_" + color; if (!this.textures.exists(k)) this.textures.addCanvas(k, G.pincel(hexDe(color))); return k; }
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
        armarFondo() { this.add.image(G.OX, G.OY, "fondo").setOrigin(0, 0).setDepth(PRO.fondo); }

        armarVivo() {
            var tema = S.tema, i, self = this;
            if (tema === "estudio") {
                this.focos = [330, 1270].map(function (x) { return self.img("glow", x, 90).setDepth(PRO.vivo).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff3b0).setDisplaySize(260, 160).setAlpha(0.45); });
                this.led = this.img("glow", 66, 350).setDepth(PRO.vivo).setBlendMode(Phaser.BlendModes.ADD).setTint(0xff4040).setDisplaySize(40, 40).setAlpha(0.2);
                for (i = 0; i < 36; i++) this.motas.push({ im: this.img("mota", azar(240, 1360), azar(120, 560)).setDepth(PRO.vivo + 1).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff1c9).setScale(azar(0.4, 0.95)).setAlpha(0.2), vx: azar(-6, 8), vy: azar(-8, 3), f: azar(0, 6), x0: 240, x1: 1360, y0: 120, y1: 580 });
            } else if (tema === "taller") {
                this.sol = this.img("glow", 170, 190).setDepth(PRO.vivo).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff3a8).setDisplaySize(520, 520).setAlpha(0.3);
                for (i = 0; i < 28; i++) this.motas.push({ im: this.img("mota", azar(240, 1360), azar(120, 580)).setDepth(PRO.vivo + 1).setBlendMode(Phaser.BlendModes.ADD).setTint(G.HEX[i % 8].replace("#", "0x") * 1 || 0xffffff).setScale(azar(0.5, 1.2)).setAlpha(0.3), vx: azar(-5, 5), vy: azar(-14, -4), f: azar(0, 6), x0: 240, x1: 1360, y0: 80, y1: 600 });
            } else {
                this.lampara = this.img("glow", 800, 78).setDepth(PRO.vivo).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffe9a0).setDisplaySize(420, 260).setAlpha(0.5);
                this.luna = this.img("glow", 200, 220).setDepth(PRO.vivo).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff6c8).setDisplaySize(260, 260).setAlpha(0.3);
                for (i = 0; i < 12; i++) this.vivos.push({ im: this.img("sparkle", 80 + Math.random() * 190, 140 + Math.random() * 290).setDepth(PRO.vivo + 1).setBlendMode(Phaser.BlendModes.ADD).setScale(azar(0.12, 0.3)).setAlpha(0.6), f: azar(0, 6) });
                for (i = 0; i < 26; i++) this.motas.push({ im: this.img("mota", azar(240, 1360), azar(120, 560)).setDepth(PRO.vivo + 1).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffe9a8).setScale(azar(0.4, 0.9)).setAlpha(0.2), vx: azar(-5, 6), vy: azar(-5, 3), f: azar(0, 6), x0: 240, x1: 1360, y0: 120, y1: 580 });
            }
        }

        armarHud() {
            this.gBarra = this.add.graphics().setDepth(PRO.hud);
            this.gAyuda = this.add.graphics().setDepth(PRO.hud);
            this.txtBarra = this.add.text(800, 84, "", { fontFamily: "Fredoka, Arial Rounded MT Bold, Arial", fontSize: "30px", fontStyle: "700", color: "#fff3bf", stroke: "#1b1030", strokeThickness: 7 }).setOrigin(0.5).setDepth(PRO.texto).setVisible(false);
        }

        /** La reacción del fondo al resultado: un velo de color que se apaga solo (verde acierto, naranja suave error). */
        reaccionFondo(color, a) {
            if (!this.reac) return;
            this.reac.setFillStyle(color, 1).setAlpha(a || 0.16);
            this.tw({ targets: this.reac, alpha: 0, duration: 1600 });
        }

        // ---------------------------------------------------------------- objetos del juego
        crearObjeto(id, color, x, y, D, prof) {
            var cont = this.add.container(x, y).setDepth(prof || PRO.obra);
            var sombra = this.img("glow", 0, D * 0.52).setTint(0x000000).setAlpha(0.28).setDisplaySize(D * 1.0, D * 0.2);
            var aura = this.img("glow", 0, 0).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setDisplaySize(D * 2.0, D * 2.0);
            var sp = this.img(this.claveObj(id, color), 0, 0).setDisplaySize(D, D);
            cont.add([sombra, aura, sp]);
            return { id: id, color: color, cont: cont, sombra: sombra, aura: aura, sp: sp, D: D, x: x, y: y, bx: x, by: y, fase: azar(0, 6), hop: -1, ver: 0 };
        }
        quitarObjeto(o) { if (o && o.cont && o.cont.scene) o.cont.destroy(); }

        // ---------------------------------------------------------------- ronda: foto y observación
        configurarNivel(nivel) { S.params = R.parametrosNivel(S.cfg, nivel); this.ayudaEst = R.crearEstadoAyuda(S.params); }

        prepararRonda(r) {
            this.limpiarRonda();
            this.ronda = r;
            this.ayudaEst = R.crearEstadoAyuda(S.params); this.ayudasDadas = 0; this.errores = 0; this.hechos = [];
            // se hornean las texturas que harán falta (antes y después de cada objeto y todos los botes)
            var self = this;
            r.obras.forEach(function (id) { self.claveObj(id, r.antes[id]); self.claveObj(id, r.despues[id]); });
            r.potes.forEach(function (c) { self.clavePote(c); self.clavePincel(c); });
        }

        /** La foto: marco blanco con borde de color y un pedestal bajo cada objeto. */
        armarEstante(r) {
            var self = this, P = PANELES[S.tema] || PANELES.estudio, xs = r.huecos.map(function (h) { return h.x * W; }), ys = r.huecos.map(function (h) { return h.y * H; });
            var x0 = Math.min.apply(null, xs) - 130, x1 = Math.max.apply(null, xs) + 130, y0 = Math.min.apply(null, ys) - 124, y1 = Math.max.apply(null, ys) + 140;
            var g = this.add.graphics().setDepth(PRO.panel);
            g.fillStyle(0x000000, 0.22); g.fillRoundedRect(x0 + 8, y0 + 12, x1 - x0, y1 - y0, 30);
            g.fillStyle(P.panel, 0.96); g.fillRoundedRect(x0, y0, x1 - x0, y1 - y0, 30);
            g.lineStyle(10, P.borde, 1); g.strokeRoundedRect(x0, y0, x1 - x0, y1 - y0, 30);
            g.fillStyle(0xffffff, 0.45); g.fillRoundedRect(x0 + 16, y0 + 12, x1 - x0 - 32, 20, 10);
            g.setAlpha(0);
            this.extras.push(g);
            this.panelBox = { x0: x0, x1: x1, y0: y0, y1: y1 };
            this.peanas = r.huecos.map(function (h, q) {
                var p = self.img("peana", h.x * W, h.y * H + D_OBRA * 0.5 + 12).setDepth(PRO.peana).setDisplaySize(176, 72).setAlpha(0);
                self.extras.push(p);
                self.tw({ targets: p, alpha: 1, duration: 360, delay: 100 + q * 80 });
                return p;
            });
            this.tw({ targets: g, alpha: 1, duration: 420 });
        }

        /** Los objetos aparecen con luz y se quedan «respirando» mientras corre la barra de observación. */
        async mostrarObras(r, ms) {
            var self = this;
            this.ronda = r;
            this.armarEstante(r);
            this.txtBarra.setText((S.cfg.textos || {}).barra || "").setVisible(true);
            r.huecos.forEach(function (h, i) {
                var o = self.crearObjeto(h.id, r.antes[h.id], h.x * W, h.y * H, D_OBRA, PRO.obra);
                o.fase = h.fase; o.hueco = i; o.aura.setTint(0xffe9a8).setAlpha(0.14);
                o.cont.setScale(0); self.objs.push(o);
                self.tw({ targets: o.cont, scaleX: 1, scaleY: 1, duration: 420, delay: 170 + 150 * i, ease: "Back.easeOut" });
                setTimeout(function () { if (self.vivo(o.cont)) sonar("aparece"); }, 170 + 150 * i);
            });
            this.reloj = { t0: Date.now(), ms: ms, seg: -1 };
            await sleep(ms);
            this.reloj = null;
            this.txtBarra.setVisible(false);
            this.gBarra.clear();
        }

        // ---------------------------------------------------------------- ocultamiento: se cubre todo, el pintor cambia los colores, aparecen los botes
        /** Los objetos que cambian toman su nuevo color (con la escena tapada, no se ve). */
        aplicarCambios() {
            var self = this, r = this.ronda;
            sonar("cambia");
            r.cambios.forEach(function (c) {
                var o = self.objs[c.hueco];
                if (!o || o.id !== c.id) o = self.objs.filter(function (q) { return q.id === c.id; })[0];
                if (!o) return;
                o.color = c.a; o.sp.setTexture(self.claveObj(c.id, c.a)).setDisplaySize(o.D, o.D);
            });
        }

        async ocultar(tipo) {
            var self = this, r = this.ronda, ap = tipo || "flash", extra = [];
            this.reloj = null; this.txtBarra.setVisible(false); this.gBarra.clear();
            sonar("cubre", ap);
            if (ap === "flash") {
                // visor de cámara: cuatro esquinas que se cierran, y ¡flash!
                var vis = this.add.graphics().setDepth(PRO.tapa); extra.push(vis);
                var b = this.panelBox || { x0: 300, x1: 1300, y0: 160, y1: 460 }, grow = { u: 0 };
                var dib = function () {
                    if (!vis.scene) return;
                    vis.clear(); vis.lineStyle(10, 0xffffff, 0.95);
                    var d = 70 * (1 - grow.u) + 20, L = 64;
                    [[b.x0 - d, b.y0 - d, 1, 1], [b.x1 + d, b.y0 - d, -1, 1], [b.x0 - d, b.y1 + d, 1, -1], [b.x1 + d, b.y1 + d, -1, -1]].forEach(function (c) {
                        vis.beginPath(); vis.moveTo(c[0], c[1] + c[3] * L); vis.lineTo(c[0], c[1]); vis.lineTo(c[0] + c[2] * L, c[1]); vis.strokePath();
                    });
                };
                dib();
                await this.tw({ targets: grow, u: 1, duration: 520, ease: "Cubic.easeOut", onUpdate: dib });
                await sleep(160);
                this.tw({ targets: this.blanco, alpha: 1, duration: 70 });
                await sleep(110);
                this.cameras.main.shake(120, 0.002);
                extra.forEach(function (g) { self.quitar(g); });
                this.aplicarCambios();
                await sleep(760);
                sonar("descubre", ap);
                await this.tw({ targets: this.blanco, alpha: 0, duration: 700 });
            } else if (ap === "apagon") {
                this.velo.setFillStyle(0x03040c, 1);
                await this.tw({ targets: this.velo, alpha: 0.97, duration: 420 });
                this.aplicarCambios();
                await sleep(900);
                sonar("descubre", ap);
                // las luces parpadean antes de volver
                await this.tw({ targets: this.velo, alpha: 0.35, duration: 120 });
                await this.tw({ targets: this.velo, alpha: 0.95, duration: 140 });
                await this.tw({ targets: this.velo, alpha: 0.2, duration: 160 });
                await this.tw({ targets: this.velo, alpha: 0.7, duration: 120 });
                await this.tw({ targets: this.velo, alpha: 0, duration: 420 });
                this.velo.setFillStyle(0x000000, 1);
            } else {
                var cor = this.img("goteo", 800, -2300).setOrigin(0.5, 0).setScale(1.45, 1).setDepth(PRO.tapa); extra.push(cor);
                await this.tw({ targets: cor, y: -420, duration: 760, ease: "Cubic.easeIn" });
                this.cameras.main.shake(160, 0.003);
                this.aplicarCambios();
                await sleep(700);
                sonar("descubre", ap);
                await this.tw({ targets: cor, y: -2300, duration: 820, ease: "Cubic.easeInOut" });
                extra.forEach(function (g) { self.quitar(g); });
            }
            extra.forEach(function (g) { self.quitar(g); });
            await this.mostrarPotes();
        }

        // ---------------------------------------------------------------- botes de pintura
        async mostrarPotes() {
            var self = this, r = this.ronda, n = r.potes.length, sp = Math.min(240, 1060 / Math.max(1, n)), x0 = 800 - sp * (n - 1) / 2;
            this.potes = r.potes.map(function (c, q) {
                var x = x0 + sp * q, y = POTE_Y;
                var cont = self.add.container(x, y + 120).setDepth(PRO.potes + q * 0.01).setAlpha(0).setScale(0.4);
                var sombra = self.img("glow", 0, POTE_H * 0.44).setTint(0x000000).setAlpha(0.35).setDisplaySize(POTE_W * 0.9, POTE_H * 0.16);
                var aura = self.img("glow", 0, -4).setBlendMode(Phaser.BlendModes.ADD).setTint(tinte(c)).setAlpha(0).setDisplaySize(POTE_W * 1.9, POTE_W * 1.9);
                var aro = self.img("aro", 0, 6).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setDisplaySize(POTE_W * 1.25, POTE_W * 1.25);
                var sp_ = self.img(self.clavePote(c), 0, 0).setDisplaySize(POTE_W, POTE_H);
                cont.add([sombra, aura, aro, sp_]);
                return { i: q, color: c, cont: cont, aura: aura, aro: aro, sp: sp_, x: x, y: y, fase: azar(0, 6), latido: 0 };
            });
            this.potes.forEach(function (p, q) {
                self.tw({ targets: p.cont, y: p.y, alpha: 1, scaleX: 1, scaleY: 1, duration: 420, delay: 80 * q, ease: "Back.easeOut" });
                setTimeout(function () { if (self.vivo(p.cont)) sonar("pop"); }, 80 * q + 80);
            });
            await sleep(420 + 80 * n);
        }
        potesOcultos() { return !this.potes.length; }

        // ---------------------------------------------------------------- entrada: dedo, ratón y teclado
        hitPote(m) {
            var mejor = null, md = 1e9;
            this.potes.forEach(function (p) {
                var dx = Math.abs(m.x - p.x), dy = Math.abs(m.y - p.y);
                if (dx < POTE_W / 2 + 10 && dy < POTE_H / 2 + 10 && dx < md) { md = dx; mejor = p; }
            });
            return mejor;
        }
        hitObj(m) {
            var r = (S.params && S.params.radioObjeto) || 96, mejor = null, md = 1e9;
            this.objs.forEach(function (o) {
                var d = Math.hypot(m.x - o.cont.x, m.y - o.cont.y);
                if (d < r && d < md) { md = d; mejor = o; }
            });
            return mejor;
        }
        bajar(p) {
            if (!this.entradaOn || this.ocupado) return;
            if (this.scale && this.scale.updateBounds) this.scale.updateBounds();
            var m = this.aMundo(p.x, p.y), pt = this.hitPote(m), ob = this.hitObj(m);
            R.registrarActividad(this.ayudaEst);
            this.foco = null;
            if (pt) {
                this.seleccionar(pt);
                this.arr = { pote: pt, x0: m.x, y0: m.y, mov: false };
                this.ponerPincel(m.x, m.y);
                return;
            }
            if (ob && this.sel) { this.intentar(ob, this.sel); return; }
            if (ob) { this.rechazoSinBote(ob); return; }
            this.soltarSeleccion();
        }
        mover(p) {
            var a = this.arr;
            if (!a || !this.entradaOn) return;
            var m = this.aMundo(p.x, p.y);
            if (Math.hypot(m.x - a.x0, m.y - a.y0) > 14) a.mov = true;
            if (a.mov) { this.ponerPincel(m.x, m.y); this.resaltar(this.hitObj(m)); }
        }
        subir(p) {
            var a = this.arr;
            this.arr = null;
            if (!a || !this.entradaOn) return;
            var m = this.aMundo(p.x, p.y);
            this.resaltar(null);
            if (a.mov) {
                var ob = this.hitObj(m);
                if (ob) this.intentar(ob, a.pote, { x: m.x, y: m.y });
                else this.soltarSeleccion(true);
            } else {
                // un toque en el bote: queda elegido y el pincel descansa sobre él
                this.pincelEnBote(a.pote);
            }
        }
        teclado() {
            var self = this;
            this.onKey = function (ev) {
                if (!self.entradaOn || self.ocupado) return;
                var ks = ev.key;
                if (ks === "Escape") { self.soltarSeleccion(); self.foco = null; return; }
                if (ks !== "ArrowRight" && ks !== "ArrowLeft" && ks !== "Enter" && ks !== " ") return;
                ev.preventDefault();
                var zona = self.sel ? "obj" : "pote", lista = zona === "pote" ? self.potes : self.objs;
                if (!lista.length) return;
                if (ks === "ArrowRight" || ks === "ArrowLeft") {
                    var i = self.foco && self.foco.zona === zona ? self.foco.i : (ks === "ArrowRight" ? -1 : 0);
                    self.foco = { zona: zona, i: (i + (ks === "ArrowRight" ? 1 : -1) + lista.length) % lista.length };
                    return;
                }
                if (!self.foco || self.foco.zona !== zona) self.foco = { zona: zona, i: 0 };
                if (zona === "pote") { var pt = self.potes[self.foco.i]; self.seleccionar(pt); self.pincelEnBote(pt); self.foco = { zona: "obj", i: 0 }; }
                else self.intentar(self.objs[self.foco.i], self.sel);
            };
            this.kd = function (ev) { self.onKey(ev); };
            document.addEventListener("keydown", this.kd);
            this.events.once("shutdown", function () { document.removeEventListener("keydown", self.kd); });
        }

        // ---------------------------------------------------------------- pincel
        seleccionar(pt) {
            var self = this;
            if (this.sel && this.sel !== pt) this.apagarPote(this.sel);
            this.sel = pt;
            sonar("agarra");
            emitir("agarra", { color: pt.color });
            pt.aro.setAlpha(0.9); pt.aura.setAlpha(0.45);
            this.tw({ targets: pt.cont, scaleX: 1.1, scaleY: 1.1, duration: 140, ease: "Back.easeOut" });
            void self;
        }
        apagarPote(pt) {
            if (!pt || !this.vivo(pt.cont)) return;
            pt.aro.setAlpha(0); pt.aura.setAlpha(0);
            this.tw({ targets: pt.cont, scaleX: 1, scaleY: 1, duration: 160 });
        }
        ponerPincel(x, y) {
            var pt = this.sel;
            if (!pt) return;
            if (!this.pincel || !this.pincel.scene) {
                this.pincel = this.img(this.clavePincel(pt.color), x, y).setOrigin(G.PUNTA_PINCEL.x, G.PUNTA_PINCEL.y).setDepth(PRO.pincel).setScale(0.9);
            } else if (this.pincel.texture.key !== this.clavePincel(pt.color)) this.pincel.setTexture(this.clavePincel(pt.color));
            this.pincel.setPosition(x, y).setAlpha(1).setVisible(true);
            this.pincel.estado = "sigue";
        }
        pincelEnBote(pt) {
            this.ponerPincel(pt.x + 38, pt.y - 70);
            this.pincel.estado = "reposo"; this.pincel.bx = pt.x + 38; this.pincel.by = pt.y - 70;
        }
        /** El niño dejó el bote sin pintar: el pincel vuelve a su lata. */
        soltarSeleccion(animado) {
            var pt = this.sel, pi = this.pincel, self = this;
            this.sel = null; this.arr = null; this.resaltar(null);
            if (pt) this.apagarPote(pt);
            if (pi && pi.scene && pi.visible) {
                pi.estado = "vuela";
                if (animado && pt) { sonar("suelta"); this.tw({ targets: pi, x: pt.x + 30, y: pt.y - 40, alpha: 0, duration: 260, ease: "Cubic.easeIn", onComplete: function () { if (pi.scene) pi.setVisible(false); } }); }
                else pi.setVisible(false);
            }
            void self;
        }
        resaltar(o) {
            if (this.hover === o) return;
            if (this.hover && this.vivo(this.hover.cont)) { this.hover.ver = 0; }
            this.hover = o;
            if (o) o.ver = 1;
        }
        rechazoSinBote(o) {
            // un toque en un objeto sin bote en la mano: se sacude suave y se avisa (no cuenta como error)
            emitir("sinBote", { id: o.id });
            sonar("no");
            this.tw({ targets: o.cont, rotation: 0.12, duration: 70, yoyo: true, repeat: 2 });
            this.pulsarPotes();
        }
        pulsarPotes() { this.potes.forEach(function (p) { p.latido = 1; }); }

        // ---------------------------------------------------------------- pintar: ¿es el color que tenía?
        async intentar(o, pt, desde) {
            if (!o || !pt || this.ocupado || !this.ronda) return;
            this.ocupado = true; this.arr = null; this.resaltar(null);
            var self = this, ev = R.evaluar(this.ronda, o.id, pt.color, this.hechos);
            R.registrarActividad(this.ayudaEst);
            // el pincel viaja al objeto y lo pinta con dos pasadas
            var pi = this.pincel;
            if (!pi || !pi.scene || !pi.visible) { this.ponerPincel(pt.x + 30, pt.y - 60); pi = this.pincel; }
            pi.estado = "pinta"; pi.setDepth(PRO.pincel).setVisible(true).setAlpha(1);
            var cx = o.cont.x, cy = o.cont.y;
            await this.tw({ targets: pi, x: cx - 34, y: cy + 22, duration: desde ? 160 : 320, ease: "Cubic.easeOut" });
            sonar("pinta");
            for (var pasada = 0; pasada < 2; pasada++) {
                await this.tw({ targets: pi, x: cx + 40, y: cy - 22 + pasada * 14, duration: 180, ease: "Sine.easeInOut" });
                this.salpicar(cx, cy, tinte(pt.color), 5);
                await this.tw({ targets: pi, x: cx - 34, y: cy + 8 + pasada * 14, duration: 170, ease: "Sine.easeInOut" });
            }
            if (ev.ok) await this.acertar(o, ev.cambio, pt);
            else await this.fallar(o, ev, pt);
            // el pincel vuelve a su lata
            if (pi && pi.scene) {
                await this.tw({ targets: pi, x: pt.x + 30, y: pt.y - 40, alpha: 0, duration: 280, ease: "Cubic.easeIn" });
                if (pi.scene) pi.setVisible(false);
            }
            this.apagarPote(pt);
            this.sel = null; this.ocupado = false;
            void self;
        }

        salpicar(x, y, color, n) {
            for (var i = 0; i < n; i++) {
                var a = azar(0, 6.283), d = azar(30, 84);
                var e = this.img("mancha", x, y).setDepth(PRO.fx).setTint(color).setScale(azar(0.08, 0.2)).setAlpha(0.95);
                this.tw({ targets: e, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.7 + 10, scale: azar(0.14, 0.3), alpha: 0, duration: azar(420, 700), onComplete: (function (g) { return function () { g.destroy(); }; })(e) });
            }
        }

        async acertar(o, cambio, pt) {
            var self = this;
            R.registrarIntento(this.ayudaEst, true);
            this.hechos.push(o.id);
            sonar("acierta");
            // el color original vuelve: una capa nueva se despliega sobre el objeto con una mancha del mismo color
            var nuevo = this.img(this.claveObj(o.id, cambio.de), 0, 0).setDisplaySize(o.D, o.D).setAlpha(0);
            o.cont.add(nuevo);
            var mancha = this.img("mancha", o.cont.x, o.cont.y).setDepth(PRO.fx).setTint(tinte(cambio.de)).setScale(0.2).setAlpha(0.85);
            this.tw({ targets: mancha, scale: 1.9, alpha: 0, duration: 650, ease: "Cubic.easeOut", onComplete: function () { if (mancha.scene) mancha.destroy(); } });
            await this.tw({ targets: nuevo, alpha: 1, duration: 360 });
            if (this.vivo(o.cont)) { o.sp.setTexture(this.claveObj(o.id, cambio.de)).setDisplaySize(o.D, o.D); this.quitar(nuevo); }
            o.color = cambio.de;
            o.hop = 0; o.aura.setTint(0x7dff9a).setAlpha(0.55);
            sonar("rebota");
            this.chispas(o.cont.x, o.cont.y, 0x7dff9a, 1.1, 10); this.chispas(o.cont.x, o.cont.y, tinte(cambio.de), 1, 8);
            this.reaccionFondo(0x7dff9a, 0.16);
            this.historial.push({ id: o.id, color: cambio.de });
            await sleep(520);
            var quedan = this.pendientes().length;
            if (!quedan) { this.fotos = this.fotos || []; this.fotos.push({ cambios: this.ronda.cambios.map(function (c) { return { id: c.id, color: c.de }; }), est: R.estrellas(this.errores) }); }
            emitir("acierto", { id: o.id, color: cambio.de, de: cambio.de, a: cambio.a, quedan: quedan, total: this.ronda.cambios.length, errores: this.errores });
        }

        async fallar(o, ev, pt) {
            this.errores++;
            R.registrarIntento(this.ayudaEst, false);
            sonar("resbala"); sonar("no");
            // la pintura resbala: gotas que caen y una mancha que se desvanece
            var cx = o.cont.x, cy = o.cont.y, col = tinte(pt.color), self = this;
            var m = this.img("mancha", cx, cy).setDepth(PRO.fx).setTint(col).setScale(0.7).setAlpha(0.6);
            this.tw({ targets: m, alpha: 0, scale: 0.9, duration: 700, onComplete: function () { if (m.scene) m.destroy(); } });
            for (var i = 0; i < 6; i++) {
                var g = this.img("gota", cx + (i - 2.5) * 20, cy - 10).setDepth(PRO.fx).setTint(col).setScale(0.5).setAlpha(0.95);
                this.tw({ targets: g, y: cy + 90 + azar(0, 40), alpha: 0, duration: azar(520, 820), delay: i * 50, ease: "Quad.easeIn", onComplete: (function (q) { return function () { q.destroy(); }; })(g) });
            }
            this.tw({ targets: o.cont, rotation: 0.16, duration: 80, yoyo: true, repeat: 3 });
            this.reaccionFondo(0xffa94d, 0.12);
            emitir("error", { id: o.id, motivo: ev.motivo, color: pt.color, errores: this.errores, huboCambio: !!ev.cambio });
            await sleep(420);
        }

        pendientes() { var self = this; return this.ronda ? this.ronda.cambios.filter(function (c) { return self.hechos.indexOf(c.id) < 0; }) : []; }

        // ---------------------------------------------------------------- ayuda: el objeto se agita y, la segunda vez, late su bote (nunca resuelve solo)
        agitar(c, nivel) {
            var o = this.objs.filter(function (q) { return q.id === c.id; })[0];
            sonar("pista");
            if (o && this.vivo(o.cont)) {
                this.tw({ targets: o.cont, rotation: 0.09, duration: 90, yoyo: true, repeat: 5 });
                o.aura.setTint(0xfff3a8).setAlpha(0.8);
                this.chispas(o.cont.x, o.cont.y - 50, 0xfff3a8, 1, 8);
            }
            if (nivel >= 2) { var pt = this.potes.filter(function (p) { return p.color === c.de; })[0]; if (pt) pt.latido = 2; }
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
        /** Los objetos celebran; aparecen las estrellas de la ronda (1 a 3) y estallan fuegos de luz. */
        async celebrarRonda(estrellas) {
            var self = this;
            this.entradaOn = false; this.arr = null; this.soltarSeleccion();
            sonar("rondaLista");
            this.objs.forEach(function (o, i) {
                o.hop = 0; o.aura.setTint(0x7dff9a).setAlpha(0.35);
                setTimeout(function () { if (self.vivo(o.cont)) self.chispas(o.cont.x, o.cont.y, COLORES[i % COLORES.length], 0.9, 8); }, 100 + i * 120);
            });
            for (var i = 0; i < 2; i++) this.fuego(azar(300, 1300), azar(150, 340));
            var n = Math.max(1, Math.min(3, estrellas || 3)), es = [];
            for (var q = 0; q < 3; q++) {
                var s = this.img(q < n ? "estrellaDorada" : "estrellaVacia", 800 + (q - 1) * 130, 520).setDepth(PRO.fx + 2).setScale(0).setAlpha(0);
                es.push(s); this.extras.push(s);
                this.tw({ targets: s, scale: 1.25, alpha: 1, duration: 420, delay: 300 + q * 260, ease: "Back.easeOut" });
                if (q < n) { (function (sq, d) { setTimeout(function () { if (self.vivo(sq)) { sonar("estrella"); self.chispas(sq.x, sq.y, 0xffe27a, 0.9, 8); } }, d); })(s, 420 + q * 260); }
            }
            await sleep(2300);
        }

        async despejar() {
            var self = this;
            var todo = [].concat(this.objs.map(function (o) { return o.cont; }), this.potes.map(function (p) { return p.cont; }), this.extras);
            await Promise.all(todo.map(function (g) { return self.vivo(g) ? self.tw({ targets: g, alpha: 0, duration: 450 }) : null; }));
        }

        limpiarRonda() {
            var self = this;
            this.objs.forEach(function (o) { self.quitarObjeto(o); });
            this.objs = [];
            this.potes.forEach(function (p) { self.quitar(p.cont); });
            this.potes = [];
            this.extras.forEach(function (g) { self.quitar(g); });
            this.extras = []; this.peanas = [];
            if (this.pincel && this.pincel.scene) this.pincel.setVisible(false);
            this.sel = null; this.arr = null; this.hover = null; this.foco = null; this.panelBox = null; this.ocupado = false; this.hechos = [];
            this.reloj = null; if (this.txtBarra) this.txtBarra.setVisible(false); if (this.gBarra) this.gBarra.clear(); if (this.gAyuda) this.gAyuda.clear();
            ["velo", "blanco"].forEach(function (k) { if (self[k]) self[k].setAlpha(0); });
            if (this.velo) this.velo.setFillStyle(0x000000, 1);
        }

        /** Cierre «El álbum de fotos»: las fotos corregidas de cada ronda se pegan en un álbum, entre fuegos de luz. */
        async galeria() {
            var self = this;
            this.entradaOn = false; this.arr = null;
            await this.despejar();
            this.limpiarRonda();
            var AX = 650, AY = 470, AS = 0.86;
            var alb = this.img("album", AX, AY).setDepth(PRO.panel + 1).setAlpha(0).setScale(AS * 0.8);
            this.finalItems = [alb];
            await this.tw({ targets: alb, alpha: 1, scale: AS, duration: 700, ease: "Back.easeOut" });
            var pos = [[235, 235, -0.1], [440, 440, 0.09], [740, 235, 0.08], [940, 440, -0.08]], fotos = (this.fotos || []).slice(0, 4);
            this.finalObjs = [];
            fotos.forEach(function (f, q) {
                var p = pos[q % 4], x = AX + (p[0] - 590) * AS, y = AY + (p[1] - 330) * AS, sc = 0.84;
                var cont = self.add.container(x, y - 40).setDepth(PRO.panel + 2 + q * 0.1).setAlpha(0).setScale(sc * 1.5).setRotation(p[2] * 2);
                var marco = self.img("foto", 0, 0);
                var cinta = self.img("cinta", 0, -118).setScale(0.55).setRotation(-0.1);
                cont.add([marco, cinta]);
                var n = f.cambios.length;
                f.cambios.forEach(function (c, i) {
                    var d = n === 1 ? 118 : 78, ox = n === 1 ? -3 : (i - 0.5) * 80 - 3, oy = -19 + (n === 1 ? 0 : (i ? 18 : -18));
                    var aura = self.img("glow", ox, oy).setBlendMode(Phaser.BlendModes.ADD).setTint(tinte(c.color)).setDisplaySize(d * 1.6, d * 1.6).setAlpha(0.45);
                    var im = self.img(self.claveObj(c.id, c.color), ox, oy).setDisplaySize(d, d);
                    cont.add([aura, im]);
                });
                for (var e = 0; e < 3; e++) { var es = self.img(e < f.est ? "estrellaDorada" : "estrellaVacia", -40 + e * 40, 108).setScale(0.45); cont.add(es); }
                self.finalItems.push(cont);
                self.finalObjs.push({ cont: cont, x: x, y: y, rot: p[2], sc: sc, f: azar(0, 6), idx: q });
                self.tw({ targets: cont, alpha: 1, y: y, scaleX: sc, scaleY: sc, rotation: p[2], duration: 520, delay: 420 + q * 480, ease: "Back.easeOut" });
                setTimeout(function () { if (self.vivo(cont)) { sonar("pegaFoto"); self.chispas(x, y, 0xffe27a, 0.9, 8); } }, 520 + 420 + q * 480);
            });
            this.finalOn = true; this.fuegosOn = true;
            sonar("final");
            (function lanzar() { if (!self.fuegosOn || !self.scene) return; self.fuego(azar(150, 1450), azar(130, 300)); setTimeout(lanzar, azar(420, 820)); })();
            await sleep(1800 + 480 * fotos.length);
        }
        pararFuegos() { this.fuegosOn = false; }

        /** La insignia del nivel aparece entre destellos, con su nombre debajo. */
        async insignia(nivel, nombre) {
            var clave = "insignia_" + nivel;
            var im = this.img(clave, 1390, 290).setDepth(PRO.fx + 2).setScale(0.05).setAlpha(0);
            var halo = this.img("glow", 1390, 290).setDepth(PRO.fx + 1).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffd43b).setScale(0.2).setAlpha(0);
            var tx = this.add.text(1390, 430, nombre || "", { fontFamily: "Fredoka, Arial Rounded MT Bold, Arial", fontSize: "30px", fontStyle: "700", color: "#fff3bf", stroke: "#1b1030", strokeThickness: 8, align: "center", wordWrap: { width: 330 } }).setOrigin(0.5, 0).setDepth(PRO.fx + 3).setAlpha(0);
            this.halo = halo;
            sonar("medalla");
            this.tw({ targets: halo, scale: 3, alpha: 0.7, duration: 700 });
            this.tw({ targets: tx, alpha: 1, duration: 600, delay: 400 });
            await this.tw({ targets: im, scale: 0.7, alpha: 1, duration: 700, ease: "Back.easeOut" });
            this.chispas(1390, 290, 0xffd43b, 1.4, 12);
            this.insigniaIm = im;
        }

        // ---------------------------------------------------------------- bucle
        update(tiempo, delta) {
            if (this.pausado) return;
            var dtMs = Math.min(50, delta || 16), dt = dtMs / 1000;
            this.t += dt;
            var t = this.t, self = this;
            this.dibujarBarra();

            // objetos de la foto: respiran; los que celebran saltan; el que está bajo el pincel se agranda
            this.objs.forEach(function (o) {
                var salto = 0;
                if (o.hop >= 0) { o.hop += dt; salto = -Math.abs(Math.sin(o.hop * 9)) * 22 * Math.max(0, 1 - o.hop / 1.1); if (o.hop > 1.1) o.hop = -1; }
                o.cont.y = o.by + Math.sin(t * 1.8 + o.fase) * 4 + salto;
                if (o.hop < 0 && !self.ocupado) o.cont.setScale((1 + 0.035 * Math.sin(t * 2.1 + o.fase)) * (o.ver ? 1.1 : 1));
                if (o.ver) o.aura.setAlpha(0.45);
                else if (o.aura.alpha > 0.16 && o.hop < 0) o.aura.setAlpha(Math.max(0.14, o.aura.alpha - dt * 0.5));
                if (!o.ver && Math.abs(o.cont.rotation) > 0.001 && !self.ocupado) o.cont.rotation *= 0.9;
            });
            // botes: el elegido se mece; los que «late» la ayuda palpitan
            this.potes.forEach(function (p) {
                if (!self.vivo(p.cont)) return;
                if (self.sel === p) { p.cont.y = p.y - 4 + Math.sin(t * 5) * 3; }
                else p.cont.y = p.y + Math.sin(t * 1.6 + p.fase) * 2;
                if (p.latido) {
                    var f = 0.5 + 0.5 * Math.sin(t * 7);
                    p.aura.setAlpha(0.2 + 0.5 * f); p.aro.setAlpha(0.2 + 0.6 * f);
                    if (p.latido === 1 && t - (p.t0 || (p.t0 = t)) > 1.6) { p.latido = 0; p.t0 = 0; if (self.sel !== p) { p.aura.setAlpha(0); p.aro.setAlpha(0); } }
                    else if (p.latido === 2 && self.sel === p) { p.latido = 0; }
                }
            });
            // pincel en reposo sobre su bote: se mece
            var pi = this.pincel;
            if (pi && pi.scene && pi.visible && pi.estado === "reposo") pi.setPosition(pi.bx, pi.by + Math.sin(t * 4) * 5).setRotation(0.06 * Math.sin(t * 3));
            else if (pi && pi.scene && pi.estado === "sigue") pi.setRotation(0);
            this.dibujarAyuda();

            // ayuda: el objeto que cambió se agita si el niño se detiene o falla varias veces
            if (this.entradaOn && this.ayudaAuto && this.ronda && !this.ocupado) {
                var pend = this.pendientes().map(function (c) { return c.hueco; });
                var info = R.ayuda(this.ayudaEst, dtMs, pend);
                if (info.dar) {
                    this.ayudasDadas++;
                    R.ayudaDada(this.ayudaEst);
                    var cc = this.ronda.cambios.filter(function (c) { return c.hueco === info.objetivo; })[0];
                    if (cc) this.agitar(cc, info.nivel);
                    emitir("ayuda", { motivo: info.motivo, objetivo: info.objetivo, nivel: info.nivel, n: this.ayudasDadas });
                }
            }

            this.animarVivo(dt, t);
            if (this.finalOn && this.finalObjs) this.finalObjs.forEach(function (j) {
                if (!self.vivo(j.cont) || j.cont.alpha < 0.99) return;
                j.cont.y = j.y + Math.sin(t * 1.6 + j.f) * 4; j.cont.rotation = j.rot + 0.02 * Math.sin(t * 1.2 + j.f);
            });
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

        /** Anillo del elemento enfocado con el teclado. */
        dibujarAyuda() {
            var g = this.gAyuda;
            g.clear();
            if (!this.entradaOn || !this.foco) return;
            var f = this.foco, pt = f.zona === "pote" ? this.potes[f.i] : null, ob = f.zona === "obj" ? this.objs[f.i] : null;
            g.lineStyle(8, 0xfff3a8, 0.95);
            if (pt) g.strokeRoundedRect(pt.x - POTE_W / 2 - 6, pt.y - POTE_H / 2 - 6, POTE_W + 12, POTE_H + 12, 24);
            else if (ob) g.strokeCircle(ob.cont.x, ob.cont.y, D_OBRA * 0.62);
        }

        animarVivo(dt, t) {
            var self = this;
            if (this.focos) this.focos.forEach(function (f, i) { f.setAlpha(0.4 + 0.08 * Math.sin(t * 1.6 + i)); });
            if (this.led) this.led.setAlpha(Math.sin(t * 3) > 0.2 ? 0.8 : 0.1);
            if (this.sol) this.sol.setAlpha(0.27 + 0.06 * Math.sin(t * 1.7));
            if (this.lampara) this.lampara.setAlpha(0.45 + 0.07 * Math.sin(t * 2.3) + 0.03 * Math.sin(t * 9.1));
            if (this.luna) this.luna.setAlpha(0.28 + 0.05 * Math.sin(t * 1.1));
            this.vivos.forEach(function (v) { v.im.setAlpha(0.25 + 0.55 * Math.abs(Math.sin(t * 1.4 + v.f))); v.im.setRotation(t * 0.3 + v.f); });
            this.motas.forEach(function (m) {
                m.im.setAlpha(0.16 + 0.18 * Math.sin(t * 1.3 + m.f));
                m.im.x += m.vx * dt; m.im.y += m.vy * dt;
                if (m.im.y < m.y0) m.im.y = m.y1; if (m.im.y > m.y1) m.im.y = m.y0; if (m.im.x < m.x0) m.im.x = m.x1; if (m.im.x > m.x1) m.im.x = m.x0;
            });
            void self;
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
            S.tema = e.tema || ["estudio", "taller", "detective"][S.esc] || "estudio";
            S.params = R.parametrosNivel(config, opc && opc.nivel);
            if (!Phaser || !el || !G || !R) return Promise.resolve(false);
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
            else { escena.arr = null; escena.foco = null; escena.soltarSeleccion(); }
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
        pendientes: function () { return escena ? escena.pendientes().map(function (c) { return { id: c.id, de: c.de }; }) : []; },
        galeria: conEscena(function () { return escena.galeria(); }),
        pararFuegos: function () { if (escena) escena.pararFuegos(); },
        insignia: conEscena(function (nivel, nombre) { return escena.insignia(nivel, nombre); }),
        /** Demo: la mano toma un bote y pinta un objeto (la demo bloquea el dedo; esto salta el bloqueo). */
        demoTomar: conEscena(function (color) {
            var pt = escena.potes.filter(function (p) { return p.color === color; })[0];
            if (!pt) return Promise.resolve();
            escena.seleccionar(pt); escena.pincelEnBote(pt); return Promise.resolve();
        }),
        demoPintar: conEscena(function (id, color) {
            var o = escena.objs.filter(function (q) { return q.id === id; })[0], pt = escena.potes.filter(function (p) { return p.color === color; })[0];
            if (!o || !pt) return Promise.resolve();
            if (escena.sel !== pt) { escena.seleccionar(pt); escena.pincelEnBote(pt); }
            return escena.intentar(o, pt, { x: o.cont.x, y: o.cont.y });
        }),
        /** Coordenadas de pantalla: obj:<id> (centro del objeto) | pote:<color> (centro del bote). */
        puntoDe: function (id) {
            if (!escena) return null;
            var m = String(id).split(":");
            if (m[0] === "obj") { var o = escena.objs.filter(function (q) { return q.id === m[1]; })[0]; return o ? aPantalla(o.cont.x, o.cont.y) : null; }
            if (m[0] === "pote") { var p = escena.potes.filter(function (q) { return q.color === m[1]; })[0]; return p ? aPantalla(p.x, p.y) : null; }
            return null;
        },
        aPantalla: aPantalla,
        probar: {
            escena: function () { return escena; },
            pintar: function (id, color) {
                var o = escena && escena.objs.filter(function (q) { return q.id === id; })[0], pt = escena && escena.potes.filter(function (p) { return p.color === color; })[0];
                if (!o || !pt) return Promise.resolve(false);
                escena.seleccionar(pt); escena.pincelEnBote(pt);
                return escena.intentar(o, pt, { x: o.cont.x, y: o.cont.y });
            },
            info: function () {
                var e = escena;
                return {
                    entradaOn: e.entradaOn, k: +e.k.toFixed(3), errores: e.errores, hechos: e.hechos.slice(), historial: e.historial.slice(), ocupado: e.ocupado,
                    objs: e.objs.map(function (o) { return { id: o.id, color: o.color, x: Math.round(o.cont.x), y: Math.round(o.cont.y) }; }),
                    potes: e.potes.map(function (p) { return { color: p.color, x: Math.round(p.x), y: Math.round(p.y) }; }),
                    sel: e.sel ? e.sel.color : null
                };
            }
        }
    };
    global.EscenaPintor = API;
})(window);
