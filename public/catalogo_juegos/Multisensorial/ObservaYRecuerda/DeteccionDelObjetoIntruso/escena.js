/**
 * EscenaMuseo — «Detección del Objeto Intruso» (Phaser 4, mundo de diseño 1600 × 900 encajado en cualquier pantalla horizontal).
 *
 * La sala del museo (arte de graficos.js) con una galería de pedestales arriba y la CINTA de la bodega abajo. Una pinza cuelga de un
 * riel y sigue el dedo en horizontal; al tocar baja y agarra la pieza que pasa debajo. La escena anima y avisa; no decide ni habla
 * (eso es reglas.js / script.js).
 *
 *   prepararRonda(ronda)      pedestales, focos y conos de luz (aún sin obras).
 *   mostrarObras(ronda, ms)   las obras aparecen, el haz de linterna las recorre y corre el temporizador circular.
 *   ocultar(tipo)             apagón | cortina | niebla: la galería queda tapada para siempre (hasta despejar).
 *   iniciarCinta(ronda)       las piezas desfilan en bucle; entrada(true) deja jugar.
 *   acierto(uid) / error(uid) la pinza sube la pieza: un dron se la lleva / vibra amarilla y vuelve a la cinta.
 *   asomada() · alentar(on) · brillarPieza(uid, on)   ayudas.
 *   celebrarRonda() · despejar() · galeria(ronda) · insignia()   cierres.
 * Eventos: captura {uid,id} (la pinza cerró sobre una pieza; script.js responde con acierto/error), ayuda {fase}, vacio.
 * Cada animación que espera script.js devuelve una Promise con respaldo por tiempo (con la pestaña oculta los tweens no corren).
 */
(function (global) {
    "use strict";

    var Phaser = global.Phaser, G = global.GraficosMuseo;
    var W = 1600, H = 900;
    var X0 = -300;                                   // el bucle de la cinta va de X0 a X0 + bucle
    var RIEL_Y = 58, CARRO_Y = 62, CABLE_Y = 112, HUB_REPOSO = 250, HUB_AGARRE = 520, CARRY = 74;
    var PIEZA_Y = 592, PIEZA_T = 120, OBRA_T = 132, PEDESTAL_SUELO = 482, OBRA_Y = 262;
    var HUD_Y = 806, TIMER = { x: 800, y: 800, r: 52 };
    var PRO = { sala: 0, cono: 3, pedestal: 5, obra: 7, polvo: 9, linterna: 10, oscuro: 20, cortina: 21, niebla: 22, luzCinta: 23.5, tile: 24, marco: 25, rodillo: 26,
        pieza: 27, aura: 28, riel: 30, carro: 31, cable: 32, garra: 33, agarrada: 33.5, mandibula: 34, dron: 40, fx: 45, hud: 46, reloj: 47, texto: 48, negro: 100 };
    var COLORES = [0xff6b6b, 0xffd43b, 0x51cf66, 0x4dabf7, 0xcc5de8, 0xff922b, 0xffffff];

    var cb = {};
    var S = { cfg: null, juego: {}, sala: 0 };
    var juego = null, escena = null, el = null, espera = null;

    function emitir(n, d) { if (cb[n]) { try { cb[n](d); } catch (e) { console.error("[Museo] evento " + n, e); } } }
    function sonar(n, a) { var s = global.SonidosMuseo; if (s && typeof s[n] === "function") { try { s[n](a); } catch (e) { /* sin audio */ } } }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function azar(a, b) { return a + Math.random() * (b - a); }
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

    class Escena extends Phaser.Scene {
        constructor() { super({ key: "museo" }); }

        create() {
            escena = this;
            var self = this;
            G.claves().forEach(function (k) { if (!self.textures.exists(k)) self.textures.addCanvas(k, G.lienzo(k, { cfg: S.cfg, sala: S.sala })); });
            this.t = 0; this.k = 1; this.ronda = null; this.pausado = false;
            this.entradaOn = false; this.ayudaAuto = true; this.tAyuda = 0; this.ayudasDadas = 0;
            this.objX = 800; this.cx = 800; this.hubY = HUB_REPOSO; this.ang = 0.55; this.bloqueaX = false; this.pendienteBajar = 0; this.ocupado = false; this.enfria = 0;
            this.piezas = []; this.obras = []; this.peds = []; this.focos = []; this.conos = [];
            this.recorrido = 0; this.velK = 0; this.velObj = 0; this.alentarK = 1; this.dirSign = 1; this.tileSign = 1; this.agarrada = null; this.pendiente = null;
            this.cubierta = null; this.cubreOn = false; this.luzK = 1; this.pulso = []; this.finalObras = [];
            this.cameras.main.setBackgroundColor("#1a0f14");
            this.reacomodar();
            this.scale.on("resize", function () { self.reacomodar(); });
            this.armarSala(); this.armarCinta(); this.armarPinza(); this.armarHud(); this.armarFx();
            this.input.on("pointerdown", function (p) { self.bajarDedo(p); });
            this.input.on("pointermove", function (p) { self.moverDedo(p); });
            this.negro = this.add.rectangle(800, 450, 2600, 1600, 0x000000, 1).setDepth(PRO.negro);
            this.cargarObjetos().then(function () { if (espera) { var r = espera; espera = null; r(true); } });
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

        reacomodar() {
            var w = this.scale.width || 1366, h = this.scale.height || 768;
            this.k = Math.min(w / W, h / H);
            var c = this.cameras.main;
            c.setZoom(this.k);
            c.centerOn(W / 2, H / 2);
        }
        /** Del puntero (px del lienzo) al mundo de 1600 × 900. */
        aMundo(px, py) { var w = this.scale.width, h = this.scale.height; return { x: (px - w / 2) / this.k + W / 2, y: (py - h / 2) / this.k + H / 2 }; }

        // ---------------------------------------------------------------- objetos del catálogo (SVG → textura)
        cargarObjetos() {
            var self = this, cat = S.cfg.catalogo || {}, lista = Object.keys(cat).map(function (id) { return { clave: "o_" + id, ruta: cat[id].img, ar: cat[id].ar || 1, id: id }; });
            if (S.cfg.insignia && S.cfg.insignia.img) lista.push({ clave: "insignia", ruta: S.cfg.insignia.img, ar: 1, id: "insignia" });
            function una(it) {
                return new Promise(function (res) {
                    var im = new Image(), fin = false;
                    var listo = function (ok) {
                        if (fin) return;
                        fin = true;
                        var c = document.createElement("canvas"); c.width = 256; c.height = 256;
                        var x = c.getContext("2d");
                        if (ok) {
                            var w = 256, h = 256;
                            if (it.ar > 1) h = 256 / it.ar; else if (it.ar < 1) w = 256 * it.ar;
                            try { x.drawImage(im, (256 - w) / 2, (256 - h) / 2, w, h); } catch (e) { ok = false; }
                        }
                        if (!ok) {
                            x.fillStyle = "#e9b949"; x.beginPath(); x.arc(128, 128, 100, 0, 7); x.fill();
                            x.fillStyle = "#5a1f2b"; x.font = "800 120px Arial"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText((it.id || "?").charAt(0).toUpperCase(), 128, 134);
                        }
                        if (self.textures.exists(it.clave)) self.textures.remove(it.clave);
                        self.textures.addCanvas(it.clave, c);
                        res();
                    };
                    im.onload = function () { listo(true); };
                    im.onerror = function () { listo(false); };
                    setTimeout(function () { listo(false); }, 6000);
                    im.src = it.ruta;
                });
            }
            return Promise.all(lista.map(una));
        }

        // ---------------------------------------------------------------- armado
        armarSala() {
            this.add.image(G.OX, G.OY, "sala").setOrigin(0, 0).setDepth(PRO.sala);
            // polvo en el haz de luz
            this.motas = [];
            for (var i = 0; i < 34; i++) this.motas.push({ im: this.img("mota", azar(80, 1520), azar(120, 460)).setDepth(PRO.polvo).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff1c9).setScale(azar(0.4, 0.9)).setAlpha(0), vx: azar(-6, 6), vy: azar(-9, 3), f: azar(0, 6) });
            this.oscuro = this.add.rectangle(800, 450, 2600, 1600, 0x03020a, 1).setDepth(PRO.oscuro).setAlpha(0);
        }

        armarCinta() {
            var ancho = G.OW;
            this.tile = this.add.tileSprite(800, 631, ancho, 70, "cinta_tile").setDepth(PRO.tile);
            this.marco = this.img("cinta_marco", 800, G.CINTA_Y).setOrigin(0.5, 0).setDepth(PRO.marco);
            this.luzCinta = this.img("glow", 800, 640).setDepth(PRO.luzCinta).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffe9b0).setDisplaySize(2200, 260).setAlpha(0.22);
            this.rodillos = [];
            for (var x = 20; x < 1620; x += 84) this.rodillos.push(this.img("rodillo", x, 708).setDepth(PRO.rodillo).setScale(0.62));
        }

        armarPinza() {
            this.riel = this.img("riel", 800, RIEL_Y).setDepth(PRO.riel);
            this.carro = this.img("carro", 800, CARRO_Y).setOrigin(0.5, 0).setDepth(PRO.carro);
            this.cable = this.img("cable", 800, CABLE_Y).setOrigin(0.5, 0).setDepth(PRO.cable);
            this.hub = this.img("garra", 800, HUB_REPOSO).setDepth(PRO.garra);
            this.manL = this.img("mandibula", 784, HUB_REPOSO + 22).setOrigin(0.5, 0.04).setDepth(PRO.mandibula).setScale(0.8).setFlipX(true);
            this.manR = this.img("mandibula", 816, HUB_REPOSO + 22).setOrigin(0.5, 0.04).setDepth(PRO.mandibula).setScale(0.8);
            this.marcaDedo = this.img("aro", 800, 640).setDepth(PRO.fx).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffe27a).setScale(0.5).setAlpha(0);
            this.dibujarPinza();
        }

        armarHud() {
            this.marcos = [];
            this.gReloj = this.add.graphics().setDepth(PRO.reloj);
            this.txtReloj = this.add.text(TIMER.x, TIMER.y, "", { fontFamily: "Fredoka, Arial Rounded MT Bold, Arial", fontSize: "50px", fontStyle: "700", color: "#fff3bf", stroke: "#3b1626", strokeThickness: 8 }).setOrigin(0.5).setDepth(PRO.texto).setVisible(false);
            this.reloj = null;
        }

        armarFx() {
            this.fxs = [];
            this.haz = this.img("cono", 800, 60).setOrigin(0.5, 0).setDepth(PRO.linterna).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff0b0).setAlpha(0).setScale(0.9, 1.15);
            this.dron = null;
        }

        // ---------------------------------------------------------------- entrada del dedo
        moverDedo(p) {
            if (!this.entradaOn) return;
            this.objX = clamp(this.aMundo(p.x, p.y).x, 60, W - 60);
        }
        bajarDedo(p) {
            if (!this.entradaOn) return;
            this.objX = clamp(this.aMundo(p.x, p.y).x, 60, W - 60);
            this.marcaDedo.setPosition(this.objX, 640).setAlpha(0.8).setScale(0.3);
            this.tw({ targets: this.marcaDedo, alpha: 0, scale: 0.7, duration: 380 });
            this.ultimoToque = Date.now();
            if (!this.ocupado && Date.now() >= this.enfria) this.pendienteBajar = Date.now();
        }

        // ---------------------------------------------------------------- pinza
        dibujarPinza() {
            var cx = this.cx, hy = this.hubY;
            this.carro.x = cx;
            this.cable.x = cx; this.cable.y = CABLE_Y; this.cable.displayHeight = Math.max(8, hy - 28 - CABLE_Y); this.cable.displayWidth = 7;
            this.hub.setPosition(cx, hy);
            this.manL.setPosition(cx - 17, hy + 24).setRotation(this.ang);
            this.manR.setPosition(cx + 17, hy + 24).setRotation(-this.ang);
            if (this.agarrada && this.agarrada.cont) this.agarrada.cont.setPosition(cx, hy + CARRY);
        }

        moverPinza(dt) {
            var dx = this.objX - this.cx, paso = (Number((S.juego.pinza || {}).velocidad) || 2600) * dt;
            if (!this.bloqueaX) this.cx += clamp(dx, -paso, paso);
            if (this.pendienteBajar && !this.ocupado) {
                if (Math.abs(this.objX - this.cx) < 14 || Date.now() - this.pendienteBajar > 700) { this.pendienteBajar = 0; this.bajar(false); }
            }
        }

        /** La pinza baja, cierra y devuelve la pieza agarrada (o null). `demo`: no avisa al juego. */
        async bajar(demo) {
            if (this.ocupado) return null;
            this.ocupado = true; this.bloqueaX = true; this.pendienteBajar = 0;
            var J = S.juego.pinza || {};
            sonar("baja");
            await Promise.all([this.tw({ targets: this, hubY: HUB_AGARRE, duration: Number(J.bajadaMs) || 260, ease: "Sine.easeIn" }), this.tw({ targets: this, ang: 0.7, duration: 200 })]);
            var p = this.piezaBajo(this.cx);
            if (!p) {
                sonar("vacia");
                await this.tw({ targets: this, ang: 0.16, duration: 120 });
                emitir("vacio", {});
                await this.subirPinza(280);
                this.liberar();
                return null;
            }
            p.estado = "agarrada"; this.agarrada = p;
            p.cont.setDepth(PRO.agarrada);
            sonar("agarra");
            await this.tw({ targets: this, ang: 0.13, duration: 110 });
            if (!demo) {
                this.pendiente = p;
                emitir("captura", { uid: p.uid, id: p.id });
                if (this.pendiente === p) this.error(p.uid);
            }
            return p;
        }
        subirPinza(ms) {
            sonar("sube");
            return this.tw({ targets: this, hubY: HUB_REPOSO, duration: ms || 320, ease: "Sine.easeOut" });
        }
        liberar() {
            this.ocupado = false; this.bloqueaX = false;
            this.enfria = Date.now() + (Number((S.juego.pinza || {}).enfriamientoMs) || 350);
        }
        piezaBajo(x) {
            var radio = Number((S.juego.pinza || {}).radio) || 96, mejor = null, dm = 1e9;
            this.piezas.forEach(function (p) {
                if (p.estado !== "cinta" || !p.cont.visible) return;
                var d = Math.abs(p.cont.x - x);
                if (d <= radio && d < dm) { dm = d; mejor = p; }
            });
            return mejor;
        }

        /** Acierto: la pinza sube la pieza y un dron se la lleva volando fuera del museo. */
        async acierto(uid) {
            var p = this.piezas[uid];
            if (!p || p.estado !== "agarrada") return;
            this.pendiente = null; this.tAyuda = 0; this.ayudasDadas = 0;
            sonar("destello");
            this.destello(this.cx, this.hubY + CARRY, 0xffe27a);
            await this.subirPinza(380);
            var lado = this.ronda ? this.ronda.lado : "der";
            var izq = lado === "izq", cx = this.cx;
            var d = this.crearDron(izq ? -240 : 1840, 120);
            sonar("dron");
            await this.tw({ targets: d.c, x: cx, y: 236, duration: 620, ease: "Sine.easeOut" });
            // el dron toma la pieza y la pinza la suelta
            sonar("ratataplan");
            this.destello(cx, this.hubY + CARRY - 20, 0xffffff);
            p.estado = "volando";
            this.tw({ targets: p.cont, y: 236 + 112, duration: 160 });
            await this.tw({ targets: this, ang: 0.7, duration: 150 });
            this.agarrada = null;
            this.liberar();
            this.tAyuda = 0;
            await sleep(90);
            this.haces(p, 0xffe27a);
            var sale = izq ? 1840 : -240;
            this.tw({ targets: p.cont, angle: izq ? 18 : -18, duration: 900 });
            this.tw({ targets: p.cont, x: sale, y: -160, scale: 0.4, duration: 1050, ease: "Cubic.easeIn" });
            await this.tw({ targets: d.c, x: sale, y: -190, scale: 0.55, duration: 1050, ease: "Cubic.easeIn" });
            d.c.destroy(); this.dron = null;
            if (p.cont) p.cont.destroy();
            p.estado = "sacada";
        }

        /** Error amable: la pieza vibra con tono amarillo y la pinza la suelta; la cinta sigue. */
        async error(uid) {
            var p = this.piezas[uid];
            if (!p || p.estado !== "agarrada") { if (this.ocupado && !this.agarrada) { await this.subirPinza(); this.liberar(); } return; }
            this.pendiente = null;
            sonar("vibra");
            p.aura.setTint(0xffe066).setAlpha(0.95);
            p.obj.setTint(0xfff3a0);
            var sube = this.tw({ targets: this, hubY: HUB_AGARRE - 70, duration: 160, ease: "Sine.easeOut" });
            await sube;
            await this.tw({ targets: p.obj, x: 9, duration: 55, yoyo: true, repeat: 3 });
            p.obj.x = 0;
            await this.tw({ targets: this, hubY: HUB_AGARRE - 20, duration: 150 });
            this.tw({ targets: this, ang: 0.7, duration: 130 });
            // vuelve a la cinta donde esté ahora
            var r = this.ronda, L = r.bucle;
            p.base = (((p.cont.x - X0 - this.recorrido) % L) + L) % L;
            p.estado = "cinta"; this.agarrada = null;
            p.cont.setDepth(PRO.pieza);
            this.tw({ targets: p.cont, y: PIEZA_Y, duration: 130 });
            this.tw({ targets: p.aura, alpha: 0, duration: 520 });
            p.obj.clearTint();
            await this.subirPinza(300);
            this.liberar();
        }

        // ---------------------------------------------------------------- galería
        /** Pedestales, focos del riel y conos de luz de la ronda (todavía sin obras). */
        /** La pinza se aparta a un lado mientras se memoriza (para no tapar ninguna obra). */
        aparcar(on) { this.parqueada = !!on; this.bloqueaX = false; this.objX = on ? 62 : 800; }

        prepararRonda(ronda) {
            var self = this;
            this.limpiarRonda();
            this.aparcar(true);
            this.ronda = ronda;
            this.dirSign = ronda.dir === "izq" ? -1 : 1;
            this.orientarCinta();
            ronda.xs.forEach(function (x, i) {
                var pd = self.img("pedestal", x, PEDESTAL_SUELO).setOrigin(0.5, 1).setDepth(PRO.pedestal).setAlpha(0).setScale(1, 0.2);
                self.peds.push(pd);
                self.tw({ targets: pd, alpha: 1, scaleY: 1, duration: 360, delay: i * 90, ease: "Back.easeOut" });
                var f = self.img("foco", x, 64).setOrigin(0.5, 0).setDepth(PRO.riel + 0.5).setScale(0.9).setAlpha(0);
                var c = self.img("cono", x, 110).setOrigin(0.5, 0).setDepth(PRO.cono).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff0c0).setScale(0.78, 1.0).setAlpha(0);
                self.focos.push(f); self.conos.push(c);
                self.tw({ targets: f, alpha: 1, duration: 300, delay: i * 90 });
            });
            this.luzK = 1;
        }

        limpiarRonda() {
            [this.peds, this.focos, this.conos, this.obras, this.piezas.map(function (p) { return p.cont; })].forEach(function (lista) { lista.forEach(function (o) { if (o && o.destroy) o.destroy(); }); });
            this.peds = []; this.focos = []; this.conos = []; this.obras = []; this.piezas = []; this.agarrada = null; this.pendiente = null;
            this.velObj = 0; this.velK = 0; this.alentarK = 1; this.cintaOn = false;
            this.haz.setAlpha(0);
            this.gReloj.clear(); this.txtReloj.setVisible(false); this.reloj = null;
            this.hudOcultar();
        }

        /** Las obras aparecen en sus pedestales, el haz las recorre y el reloj cuenta `ms`. Resuelve al terminar. */
        async mostrarObras(ronda, ms) {
            var self = this;
            await sleep(450);
            this.conos.forEach(function (c, i) { self.tw({ targets: c, alpha: 0.5, duration: 400, delay: i * 70 }); });
            for (var i = 0; i < ronda.obras.length; i++) {
                var id = ronda.obras[i], x = ronda.xs[i];
                var o = this.img("o_" + id, x, OBRA_Y - 30).setDepth(PRO.obra).setScale(0.1).setAlpha(0);
                o.setData("base", OBRA_Y); o.setData("x", x);
                this.obras.push(o);
                sonar("aparece");
                this.destello(x, OBRA_Y, 0xfff3bf, 0.5);
                this.tw({ targets: o, scale: OBRA_T / 256, alpha: 1, y: OBRA_Y, duration: 340, ease: "Back.easeOut" });
                await sleep(230);
            }
            sonar("linterna");
            this.haz.setAlpha(0.42);
            this.iniciarReloj(ms);
            var porObra = ms / Math.max(1, ronda.obras.length), orden = ronda.obras.map(function (_, q) { return q; }).sort(function (a, b) { return ronda.xs[a] - ronda.xs[b]; });
            var t0 = Date.now();
            for (var q = 0; q < orden.length; q++) {
                var xo = ronda.xs[orden[q]];
                this.tw({ targets: this.haz, x: xo, duration: Math.min(500, porObra * 0.6), ease: "Sine.easeInOut" });
                this.pulsarObra(orden[q]);
                await sleep(Math.max(120, Math.min(porObra, ms - (Date.now() - t0))));
            }
            await sleep(Math.max(0, ms - (Date.now() - t0)));
            this.detenerReloj();
            this.tw({ targets: this.haz, alpha: 0, duration: 250 });
        }
        pulsarObra(i) { var o = this.obras[i]; if (o) this.tw({ targets: o, scale: OBRA_T / 256 * 1.14, duration: 160, yoyo: true }); }

        iniciarReloj(ms) { this.reloj = { t0: Date.now(), ms: ms, seg: -1 }; this.txtReloj.setVisible(true); }
        detenerReloj() { this.reloj = null; this.gReloj.clear(); this.txtReloj.setVisible(false); }
        dibujarReloj() {
            var g = this.gReloj;
            g.clear();
            if (!this.reloj) return;
            var r = this.reloj, f = clamp((Date.now() - r.t0) / r.ms, 0, 1), faltan = Math.max(0, Math.ceil((r.ms - (Date.now() - r.t0)) / 1000));
            g.fillStyle(0x2a1830, 0.78); g.fillCircle(TIMER.x, TIMER.y, TIMER.r + 8);
            g.lineStyle(10, 0x5a3a60, 1); g.beginPath(); g.arc(TIMER.x, TIMER.y, TIMER.r, 0, Math.PI * 2, false); g.strokePath();
            g.lineStyle(10, f > 0.75 ? 0xff8f6b : 0xffd43b, 1); g.beginPath(); g.arc(TIMER.x, TIMER.y, TIMER.r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - f), false); g.strokePath();
            this.txtReloj.setText(String(faltan));
            if (faltan !== r.seg) { r.seg = faltan; if (faltan > 0 && faltan <= 3) sonar("tic", faltan === 1); }
        }

        // ---------------------------------------------------------------- ocultamiento
        /** La galería se tapa para siempre (hasta despejar): apagón de luces, cortina de terciopelo o niebla nocturna. */
        async ocultar(tipo) {
            var self = this;
            this.cubreOn = true; this.cubierta = tipo;
            if (tipo === "cortina") {
                sonar("cortina");
                this.cortinas = [this.img("cortina_izq", -800, 96).setOrigin(0, 0).setDepth(PRO.cortina).setScale(1.27, 1), this.img("cortina_der", 2400, 96).setOrigin(1, 0).setDepth(PRO.cortina).setScale(1.27, 1)];
                this.barra = this.add.rectangle(800, 98, 2300, 12, 0xe9b949).setDepth(PRO.cortina + 0.1).setAlpha(0);
                this.tw({ targets: this.barra, alpha: 1, duration: 200 });
                await Promise.all([this.tw({ targets: this.cortinas[0], x: -300, duration: 900, ease: "Cubic.easeInOut" }), this.tw({ targets: this.cortinas[1], x: 1900, duration: 900, ease: "Cubic.easeInOut" })]);
            } else if (tipo === "niebla") {
                sonar("niebla");
                this.velo = this.add.rectangle(800, 290, 2600, 400, 0x0a1230, 1).setDepth(PRO.niebla - 0.2).setAlpha(0);
                this.pufs = [];
                for (var i = 0; i < 18; i++) {
                    var pf = this.img("niebla_puf", -200 + i * 120 + azar(-40, 40), azar(130, 440)).setDepth(PRO.niebla).setScale(azar(1.1, 1.7)).setAlpha(0).setTint(0xaebde0);
                    pf.setData("v", azar(8, 26) * (i % 2 ? 1 : -1)); pf.setData("f", azar(0, 6));
                    this.pufs.push(pf);
                    this.tw({ targets: pf, alpha: azar(0.75, 0.95), duration: 800, delay: i * 40 });
                }
                this.tw({ targets: this.velo, alpha: 0.82, duration: 900 });
                await sleep(1150);
            } else {
                sonar("apagon");
                this.conos.forEach(function (c) { self.tw({ targets: c, alpha: 0, duration: 150 }); });
                await this.tw({ targets: this.oscuro, alpha: 0.985, duration: 280 });
            }
            this.obras.forEach(function (o) { o.setVisible(false); });
            this.conos.forEach(function (c) { c.setAlpha(0); });
            this.motas.forEach(function (m) { m.im.setAlpha(0); });
        }

        /** «Asomada»: por un instante la galería se ve a través del ocultamiento y las obras son semitransparentes. */
        async asomada(ms) {
            if (!this.cubreOn) return;
            var self = this, t = this.cubierta;
            this.obras.forEach(function (o) { o.setVisible(true).setAlpha(0.55); });
            sonar("ayuda");
            var tapas = this.tapas();
            tapas.forEach(function (o) { self.tw({ targets: o, alpha: o.alpha * 0.2, duration: 260 }); });
            await sleep(ms || 1200);
            tapas.forEach(function (o) { self.tw({ targets: o, alpha: o.getData("fin") != null ? o.getData("fin") : 1, duration: 260 }); });
            await sleep(300);
            this.obras.forEach(function (o) { o.setVisible(false); });
            void t;
        }
        /** Objetos que forman el ocultamiento actual (con su opacidad final guardada). */
        tapas() {
            var r = [];
            if (this.cubierta === "apagon") { this.oscuro.setData("fin", 0.985); r.push(this.oscuro); }
            else if (this.cubierta === "cortina") this.cortinas.forEach(function (c) { c.setData("fin", 1); r.push(c); });
            else if (this.cubierta === "niebla") { this.velo.setData("fin", 0.82); r.push(this.velo); this.pufs.forEach(function (p) { p.setData("fin", p.alpha); r.push(p); }); }
            return r;
        }

        /** Quita el ocultamiento y las obras (fin de ronda). */
        async despejar() {
            var self = this, t = this.cubierta;
            if (!this.cubreOn) return;
            this.cubreOn = false;
            if (t === "apagon") { sonar("luzOn"); await this.tw({ targets: this.oscuro, alpha: 0, duration: 380 }); }
            else if (t === "cortina") {
                sonar("cortinaAbre");
                await Promise.all([this.tw({ targets: this.cortinas[0], x: -900, duration: 800, ease: "Cubic.easeInOut" }), this.tw({ targets: this.cortinas[1], x: 2500, duration: 800, ease: "Cubic.easeInOut" }), this.tw({ targets: this.barra, alpha: 0, duration: 600 })]);
                this.cortinas.forEach(function (c) { c.destroy(); }); this.barra.destroy(); this.cortinas = null;
            } else if (t === "niebla") {
                await Promise.all(this.pufs.map(function (p) { return self.tw({ targets: p, alpha: 0, duration: 700 }); }).concat([this.tw({ targets: this.velo, alpha: 0, duration: 700 })]));
                this.pufs.forEach(function (p) { p.destroy(); }); this.velo.destroy(); this.pufs = null;
            }
            this.cubierta = null;
        }

        // ---------------------------------------------------------------- cinta
        iniciarCinta(ronda) {
            var self = this;
            this.ronda = ronda;
            this.dirSign = ronda.dir === "izq" ? -1 : 1;
            this.orientarCinta();
            this.aparcar(false);
            this.recorrido = ronda.fase; this.velK = 0; this.velObj = 1; this.alentarK = 1; this.cintaOn = true;
            this.piezas.forEach(function (p) { if (p.cont) p.cont.destroy(); });
            this.piezas = ronda.piezas.map(function (pz, i) {
                var cont = self.add.container(0, PIEZA_Y).setDepth(PRO.pieza);
                var aura = self.img("glow", 0, 0).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffe27a).setDisplaySize(250, 250).setAlpha(0);
                var tar = self.img("tarima", 0, 62).setScale(0.82);
                var obj = self.img("o_" + pz.id, 0, 0).setScale(PIEZA_T / 256);
                cont.add([aura, tar, obj]);
                return { uid: pz.uid, id: pz.id, cont: cont, aura: aura, obj: obj, base: i * ronda.espacio, estado: "cinta", brilla: false };
            });
            sonar("cinta");
            this.tAyuda = 0; this.ayudasDadas = 0;
        }
        /** Las flechas de la cinta apuntan hacia donde se mueve. */
        orientarCinta() { this.tileSign = this.dirSign < 0 ? -1 : 1; this.tile.setScale(this.tileSign, 1); }
        alentar(on) { this.alentarK = on ? Number(S.juego.alentarFactor) || 0.5 : 1; }
        brillarPieza(uid, on) { var p = this.piezas[uid]; if (p) p.brilla = !!on; if (p && !on) p.aura.setAlpha(0); }
        intrusosPendientes() { return this.piezas.filter(function (p) { return p.estado === "cinta"; }); }

        moverCinta(dt) {
            if (!this.ronda) return;
            this.velK += (this.velObj * this.alentarK - this.velK) * Math.min(1, dt * 2.4);
            var v = this.ronda.velocidad * this.velK * this.dirSign * dt;
            this.recorrido += v;
            this.tile.tilePositionX -= v * this.tileSign;
            var giro = v / 20, rod = this.rodillos;
            for (var i = 0; i < rod.length; i++) rod[i].rotation += giro;
            var L = this.ronda.bucle, self = this;
            this.piezas.forEach(function (p) {
                if (p.estado !== "cinta") return;
                var m = (((p.base + self.recorrido) % L) + L) % L, x = X0 + m;
                p.cont.x = x;
                var vis = x > -110 && x < W + 110;
                if (p.cont.visible !== vis) p.cont.setVisible(vis);
                if (p.brilla) p.aura.setAlpha(0.35 + 0.28 * Math.sin(self.t * 5));
            });
        }

        // ---------------------------------------------------------------- marcador de intrusos
        hud(n) {
            var self = this;
            this.hudOcultar();
            var x0 = 800 - (n - 1) * 52;
            for (var i = 0; i < n; i++) {
                var m = this.img("marco_vacio", x0 + i * 104, HUD_Y).setDepth(PRO.hud).setScale(0.001);
                this.marcos.push({ m: m, lleno: false, extra: [] });
                this.tw({ targets: m, scale: 0.9, duration: 300, delay: i * 90, ease: "Back.easeOut" });
            }
            void self;
        }
        hudLleno(i, id) {
            var q = this.marcos[i];
            if (!q || q.lleno) return;
            q.lleno = true;
            var x = q.m.x, y = q.m.y;
            q.m.setTexture("marco_lleno");
            var o = this.img("o_" + id, x - 2, y - 3).setDepth(PRO.hud + 0.1).setScale(0.05);
            q.extra.push(o);
            this.tw({ targets: o, scale: 64 / 256, duration: 330, ease: "Back.easeOut" });
            this.destello(x, y, 0xffd43b, 0.7);
        }
        hudOcultar() { this.marcos.forEach(function (q) { q.m.destroy(); q.extra.forEach(function (o) { o.destroy(); }); }); this.marcos = []; }

        // ---------------------------------------------------------------- efectos
        destello(x, y, color, k) {
            var self = this, s = k || 1;
            var g = this.img("glow", x, y).setDepth(PRO.fx).setBlendMode(Phaser.BlendModes.ADD).setTint(color || 0xffffff).setScale(0.3 * s).setAlpha(0.95);
            this.tw({ targets: g, scale: 1.7 * s, alpha: 0, duration: 520, onComplete: function () { g.destroy(); } });
            for (var i = 0; i < 8; i++) {
                var a = i / 8 * Math.PI * 2 + azar(-0.2, 0.2), d = azar(50, 100) * s;
                var e = this.img("sparkle", x, y).setDepth(PRO.fx).setBlendMode(Phaser.BlendModes.ADD).setTint(color || 0xffffff).setScale(0.2).setAlpha(1);
                this.tw({ targets: e, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, scale: azar(0.25, 0.45) * s, alpha: 0, duration: azar(420, 700), onComplete: function (o) { return function () { o.destroy(); }; }(e) });
            }
            void self;
        }
        haces(p, color) { if (p && p.cont) this.destello(p.cont.x, p.cont.y, color, 0.8); }

        crearDron(x, y) {
            var c = this.add.container(x, y).setDepth(PRO.dron).setScale(0.9);
            var cuerpo = this.img("dron", 0, 0), helices = [];
            [[-90, -32], [90, -32]].forEach(function (p) { var h = this.img("helice", p[0], p[1]); helices.push(h); }, this);
            c.add([cuerpo].concat(helices));
            this.dron = { c: c, helices: helices };
            return this.dron;
        }

        /** Fuego artificial de luz: un cohete sube y estalla en estrellas de colores. */
        async fuego(x, y, color) {
            var col = color || COLORES[Math.floor(Math.random() * COLORES.length)];
            var h = this.img("glow", x + azar(-30, 30), 520).setDepth(PRO.fx).setBlendMode(Phaser.BlendModes.ADD).setTint(col).setScale(0.35).setAlpha(0.9);
            sonar("fuego");
            await this.tw({ targets: h, y: y, duration: 520, ease: "Sine.easeOut" });
            var cx = h.x; h.destroy();
            for (var i = 0; i < 26; i++) {
                var a = i / 26 * Math.PI * 2, d = azar(90, 190);
                var e = this.img("sparkle", cx, y).setDepth(PRO.fx).setBlendMode(Phaser.BlendModes.ADD).setTint(i % 3 ? col : 0xffffff).setScale(0.3).setAlpha(1);
                this.tw({ targets: e, x: cx + Math.cos(a) * d, y: y + Math.sin(a) * d + 50, scale: azar(0.2, 0.5), alpha: 0, duration: azar(800, 1300), ease: "Quad.easeOut", onComplete: function (o) { return function () { o.destroy(); }; }(e) });
            }
        }

        // ---------------------------------------------------------------- cierres
        /** La cinta frena y las piezas restantes se despiden; la ronda queda lista. */
        async celebrarRonda() {
            var self = this;
            this.entradaOn = false; this.velObj = 0;
            sonar("rondaLista");
            for (var i = 0; i < 3; i++) this.fuego(azar(300, 1300), azar(180, 300));
            await sleep(900);
            this.piezas.forEach(function (p) { if (p.cont && p.estado === "cinta") self.tw({ targets: p.cont, alpha: 0, scale: 0.6, duration: 450 }); });
            await sleep(520);
        }

        /** Cierre «Galería de los Recuerdos»: las obras de la última ronda giran en la repisa dorada, entre fuegos de luz. */
        async galeria(ronda) {
            var self = this;
            this.entradaOn = false;
            await this.despejar();
            this.piezas.forEach(function (p) { if (p.cont) p.cont.destroy(); }); this.piezas = [];
            this.velObj = 0;
            this.peds.forEach(function (p) { self.tw({ targets: p, alpha: 0, duration: 400 }); });
            this.conos.forEach(function (c, i) { self.tw({ targets: c, alpha: 0.35, duration: 500, delay: i * 60 }); });
            this.obras.forEach(function (o) { o.destroy(); }); this.obras = [];
            this.hudOcultar();
            [this.carro, this.cable, this.hub, this.manL, this.manR].forEach(function (o) { self.tw({ targets: o, alpha: 0, duration: 500 }); });
            this.repisa = this.img("repisa", 800, 400).setDepth(PRO.obra - 0.5).setAlpha(0).setScale(0.6);
            await this.tw({ targets: this.repisa, alpha: 1, scale: 1, duration: 600, ease: "Back.easeOut" });
            var n = ronda.obras.length, sp = Math.min(220, 960 / n);
            this.finalObras = ronda.obras.map(function (id, i) {
                var x = 800 + (i - (n - 1) / 2) * sp;
                var o = self.img("o_" + id, x, 300).setDepth(PRO.obra).setScale(0.05).setAlpha(0);
                o.setData("x", x); o.setData("f", i * 0.9);
                self.tw({ targets: o, scale: 150 / 256, alpha: 1, duration: 420, delay: i * 120, ease: "Back.easeOut" });
                return o;
            });
            sonar("fiesta");
            this.finalOn = true;
            this.fuegosOn = true;
            var self2 = this;
            (function lanzar() { if (!self2.fuegosOn || !self2.scene) return; self2.fuego(azar(150, 1450), azar(130, 260)); setTimeout(lanzar, azar(380, 760)); })();
            await sleep(1200);
        }
        pararFuegos() { this.fuegosOn = false; }

        /** La insignia del museo aparece entre destellos, con su nombre debajo. */
        async insignia(nombre) {
            var im = this.img("insignia", 800, 506).setDepth(PRO.fx + 2).setScale(0.05).setAlpha(0);
            var halo = this.img("glow", 800, 506).setDepth(PRO.fx + 1).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffd43b).setScale(0.2).setAlpha(0);
            var tx = this.add.text(800, 650, nombre || "", { fontFamily: "Fredoka, Arial Rounded MT Bold, Arial", fontSize: "44px", fontStyle: "700", color: "#fff3bf", stroke: "#3b1626", strokeThickness: 9, align: "center" }).setOrigin(0.5).setDepth(PRO.fx + 3).setAlpha(0);
            this.insigniaIm = im; this.halo = halo;
            sonar("medalla");
            this.tw({ targets: halo, scale: 3.4, alpha: 0.75, duration: 700 });
            this.tw({ targets: tx, alpha: 1, duration: 600, delay: 400 });
            await this.tw({ targets: im, scale: 0.8, alpha: 1, duration: 700, ease: "Back.easeOut" });
            this.destello(800, 506, 0xffd43b, 1.4);
        }

        // ---------------------------------------------------------------- bucle
        update(tiempo, delta) {
            if (this.pausado) return;
            var dt = Math.min(0.05, (delta || 16) / 1000);
            this.t += dt;
            var t = this.t, self = this;
            this.moverCinta(dt);
            this.moverPinza(dt);
            this.dibujarPinza();
            this.dibujarReloj();
            // ayuda automática
            if (this.entradaOn && this.ayudaAuto && !this.ocupado && this.piezas.length) {
                this.tAyuda += dt * 1000;
                var umbral = this.ayudasDadas === 0 ? Number(S.juego.ayudaMs) || 11000 : Number(S.juego.ayudaRepetirMs) || 13000;
                if (this.tAyuda > umbral) { this.tAyuda = 0; this.ayudasDadas++; emitir("ayuda", { fase: "tiempo", n: this.ayudasDadas }); }
            }
            // luces de riel que parpadean suave, polvo en el haz
            var luz = !this.cubreOn || this.cubierta !== "apagon";
            this.conos.forEach(function (c, i) {
                if (self.cubreOn || self.finalOn) { if (!self.finalOn) c.setAlpha(0); else c.setAlpha(0.3 + 0.1 * Math.sin(t * 2 + i)); return; }
                if (c.alpha > 0.05) c.setAlpha(0.46 + 0.07 * Math.sin(t * 2.2 + i * 1.7) + 0.03 * Math.sin(t * 17 + i * 5));
            });
            this.motas.forEach(function (m) {
                var on = self.conos.length && !self.cubreOn && m.im.visible !== undefined && self.obras.length > 0;
                var a = on ? 0.28 + 0.2 * Math.sin(t * 1.3 + m.f) : 0;
                m.im.setAlpha(m.im.alpha + (a - m.im.alpha) * Math.min(1, dt * 3));
                m.im.x += m.vx * dt; m.im.y += m.vy * dt;
                if (m.im.y < 110) m.im.y = 460; if (m.im.y > 470) m.im.y = 120; if (m.im.x < 60) m.im.x = 1540; if (m.im.x > 1540) m.im.x = 60;
            });
            this.obras.forEach(function (o) { if (o.visible && !self.finalOn) o.y = o.getData("base") + Math.sin(t * 1.8 + o.getData("x") * 0.01) * 3; });
            if (this.finalOn) this.finalObras.forEach(function (o) { var f = o.getData("f"); o.scaleX = (150 / 256) * Math.cos(t * 1.6 + f); o.y = 300 + Math.sin(t * 2 + f) * 8; });
            if (this.pufs) this.pufs.forEach(function (p) { p.x += p.getData("v") * dt; if (p.x > 1900) p.x = -300; if (p.x < -300) p.x = 1900; });
            if (this.cortinas) this.cortinas.forEach(function (c, i) { c.scaleY = 1 + 0.006 * Math.sin(t * 1.4 + i * 2); });
            if (this.dron) this.dron.helices.forEach(function (h, i) { h.scaleX = 0.55 + 0.45 * Math.abs(Math.sin(t * 38 + i)); });
            if (this.halo && this.halo.active) this.halo.rotation += dt * 0.4;
            void luz;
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
            S.cfg = config; S.juego = config.juego || {}; S.sala = (opc && opc.sala) || 0;
            if (!Phaser || !el || !G) return Promise.resolve(false);
            return fuentesListas().then(function () {
                return new Promise(function (resolve) {
                    espera = resolve;
                    juego = new Phaser.Game({
                        type: Phaser.AUTO, parent: el, backgroundColor: "#1a0f14", banner: false,
                        scale: { mode: Phaser.Scale.RESIZE, width: "100%", height: "100%" },
                        input: { activePointers: 1 }, render: { antialias: true }, scene: [Escena]
                    });
                    global.__pedniaPhaserGame = juego;
                    setTimeout(function () { if (espera === resolve) { espera = null; resolve(!!escena); } }, 9000);
                });
            });
        },
        listo: function () { return !!escena; },
        al: function (n, fn) { cb[n] = fn; },
        reacomodar: function () { if (juego) { juego.scale.refresh(); juego.scale.updateBounds(); if (escena) escena.reacomodar(); } },
        entrada: function (on) {
            if (!escena) return;
            escena.entradaOn = !!on; escena.tAyuda = 0;
            if (on && escena.scale) escena.scale.updateBounds();
            if (!on) escena.pendienteBajar = 0;
        },
        ayudaAutomatica: function (on) { if (escena) escena.ayudaAuto = !!on; },
        pausar: function (on) { if (!escena) return; escena.pausado = !!on; if (on) escena.tweens.pauseAll(); else escena.tweens.resumeAll(); },
        encender: function () { if (!escena) return Promise.resolve(); sonar("luzOn"); return escena.tw({ targets: escena.negro, alpha: 0, duration: 900 }); },
        prepararRonda: function (r) { if (escena) escena.prepararRonda(r); },
        mostrarObras: conEscena(function (r, ms) { return escena.mostrarObras(r, ms); }),
        ocultar: conEscena(function (t) { return escena.ocultar(t); }),
        asomada: conEscena(function (ms) { return escena.asomada(ms); }),
        iniciarCinta: function (r) { if (escena) escena.iniciarCinta(r); },
        alentar: function (on) { if (escena) escena.alentar(on); },
        brillarPieza: function (uid, on) { if (escena) escena.brillarPieza(uid, on); },
        acierto: conEscena(function (uid) { return escena.acierto(uid); }),
        error: conEscena(function (uid) { return escena.error(uid); }),
        celebrarRonda: conEscena(function () { return escena.celebrarRonda(); }),
        despejar: conEscena(function () { return escena.despejar(); }),
        limpiarRonda: function () { if (escena) escena.limpiarRonda(); },
        galeria: conEscena(function (r) { return escena.galeria(r); }),
        pararFuegos: function () { if (escena) escena.pararFuegos(); },
        insignia: conEscena(function (n) { return escena.insignia(n); }),
        hud: function (n) { if (escena) escena.hud(n); },
        hudLleno: function (i, id) { if (escena) escena.hudLleno(i, id); },
        hudOcultar: function () { if (escena) escena.hudOcultar(); },
        pendientes: function () { return escena ? escena.piezas.filter(function (p) { return p.estado === "cinta"; }).map(function (p) { return { uid: p.uid, id: p.id }; }) : []; },
        // demo: mueve la pinza y baja con la misma lógica del juego (sin avisar al script)
        demoMover: conEscena(function (x) { escena.bloqueaX = false; escena.objX = x; return new Promise(function (res) { var t0 = Date.now(); (function w() { if (Math.abs(escena.cx - x) < 6 || Date.now() - t0 > 2500) res(); else setTimeout(w, 30); })(); }); }),
        demoBajar: conEscena(function () { return escena.bajar(true); }),
        demoDetener: function () { if (escena) { escena.piezas.forEach(function (p) { if (p.cont) p.cont.destroy(); }); escena.piezas = []; escena.agarrada = null; escena.ocupado = false; escena.bloqueaX = false; escena.hubY = HUB_REPOSO; } },
        /** Coordenadas de pantalla de un elemento: pinza, pieza:<uid>, intruso:<uid>, pedestal:<i>, reloj. */
        puntoDe: function (id) {
            if (!escena) return null;
            var m = String(id).split(":"), a = m[0], q = m[1] != null ? Number(m[1]) : 0;
            if (a === "pinza") return aPantalla(escena.cx, escena.hubY + 60);
            if (a === "pieza") { var p = escena.piezas[q]; return p && p.cont ? aPantalla(p.cont.x, p.cont.y) : null; }
            if (a === "pedestal") return aPantalla(escena.ronda ? escena.ronda.xs[q] : 800, OBRA_Y);
            if (a === "reloj") return aPantalla(TIMER.x, TIMER.y);
            return null;
        },
        aPantalla: aPantalla,
        /** Hueco libre para el globo cuando nadie está en escena: abajo, a la derecha del marcador. */
        zonaGlobo: function () { return { x: 1010, base: 888 }; },
        probar: {
            escena: function () { return escena; },
            /** Mueve la pinza a x y baja (como un toque en el mundo). */
            tocarEn: function (x) { if (!escena) return false; escena.objX = x; escena.cx = x; escena.pendienteBajar = Date.now(); return true; },
            info: function () {
                var e = escena;
                return {
                    entradaOn: e.entradaOn, ocupado: e.ocupado, cx: Math.round(e.cx), hubY: Math.round(e.hubY), cubierta: e.cubierta, cintaOn: e.cintaOn, velK: +e.velK.toFixed(2),
                    recorrido: Math.round(e.recorrido), k: +e.k.toFixed(3), obras: e.obras.length,
                    piezas: e.piezas.map(function (p) { return { uid: p.uid, id: p.id, estado: p.estado, x: p.cont && p.cont.x != null ? Math.round(p.cont.x) : null }; })
                };
            }
        }
    };
    global.EscenaMuseo = API;
})(window);
