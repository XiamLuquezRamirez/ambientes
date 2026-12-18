/**
 * EscenaCarrusel — «Detección de Cambio de Posición (novedad)» (Phaser 4, mundo de diseño 1600 × 900 encajado en cualquier pantalla horizontal).
 *
 * Un carrusel de museo: una plataforma giratoria que NO se detiene, con un pedestal por puesto y una obra encima de cada uno.
 * Ronda: MEMORIA (el carrusel gira y se ven las obras) → OCULTAMIENTO (telón circular, apagón con linterna o niebla espesa) →
 * CAMBIO (bajo el ocultamiento, parejas de obras se cruzan por el aire) → REVISIÓN (el niño ARRASTRA cada obra que cree que cambió y la
 * suelta en el puesto donde estaba; también vale tocar la obra y luego tocar el puesto). La escena anima y avisa; no decide ni habla
 * (eso es reglas.js / script.js).
 *
 *   prepararRonda(ronda) · mostrarObras(ronda, ms) · ocultar(tipo) · cambiar(ronda, ms, mostrar) · revelar()
 *   entrada(on)                     deja o quita el arrastre; evento «colocar» {id, puesto} al soltar una obra sobre un puesto.
 *   acierto(id, puesto) / error(id) la obra encaja (y la que estaba ahí viaja a su sitio) / vuelve suave a donde estaba.
 *   ayuda({factorGiro, destacarPuestos, senalar}) · hud(n) · hudLleno(i, id) · celebrarRonda() · despejar() · galeria() · insignia()
 * Eventos: colocar {id, puesto, desde}, ayuda {n}.
 * Cada animación que espera script.js devuelve una Promise con respaldo por tiempo (con la pestaña oculta los tweens no corren).
 */
(function (global) {
    "use strict";

    var Phaser = global.Phaser, G = global.GraficosCarrusel;
    var W = 1600, H = 900;
    var CX = G.CX, CY = G.CY, RX = G.RX, RY = G.RY, PRX = G.PRX, PRY = G.PRY;
    var OBRA = 134, PLK = 0.84, TELON_Y = 186;
    var TIMER = { x: 800, y: 152, r: 48 }, HUD_Y = 856;
    var PRO = { sala: 0, cono: 3, base: 5, cara: 6, aro: 8, bombilla: 9, puesto: 100, arrastre: 300, oscuro: 400, hueco: 401, niebla: 405, telon: 410, fx: 430, velo: 428, hud: 450, reloj: 460, texto: 470, negro: 1000 };
    var COLORES = [0xff6b6b, 0xffd43b, 0x51cf66, 0x4dabf7, 0xcc5de8, 0xff922b, 0xffffff];
    var NB = 24;

    var cb = {};
    var S = { cfg: null, juego: {}, sala: 0 };
    var juego = null, escena = null, el = null, espera = null;

    function emitir(n, d) { if (cb[n]) { try { cb[n](d); } catch (e) { console.error("[Carrusel] evento " + n, e); } } }
    function sonar(n, a) { var s = global.ObservaCarruselSonidos; if (s && typeof s[n] === "function") { try { s[n](a); } catch (e) { /* sin audio */ } } }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function azar(a, b) { return a + Math.random() * (b - a); }
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function aInt(c) {
        var m = /rgb\((\d+),(\d+),(\d+)\)/.exec(c);
        if (m) return (Number(m[1]) << 16) | (Number(m[2]) << 8) | Number(m[3]);
        return parseInt(String(c).slice(1), 16) || 0;
    }
    function suave(t) { return t * t * (3 - 2 * t); }

    /** Geometría de un puesto según su ángulo (grados): x, y de la base, profundidad d (1 = delante) y escala de perspectiva s. */
    function geom(ang) {
        var a = ang * Math.PI / 180, d = Math.cos(a);
        return { x: CX + RX * Math.sin(a), y: CY + RY * d, d: d, s: 0.76 + 0.24 * (d + 1) / 2 };
    }
    /** Centro de la obra y tamaño cuando descansa sobre el puesto de geometría g. */
    function lugarObra(g) {
        var tam = OBRA * g.s, arriba = g.y - 42 * PLK * g.s;
        return { x: g.x, y: arriba - tam / 2 + 7 * g.s, tam: tam, prof: g.d };
    }

    class Escena extends Phaser.Scene {
        constructor() { super({ key: "carrusel" }); }

        create() {
            escena = this;
            var self = this;
            G.claves().forEach(function (k) { if (!self.textures.exists(k)) self.textures.addCanvas(k, G.lienzo(k, { cfg: S.cfg, sala: S.sala })); });
            this.sala = (S.juego.salas || [])[S.sala] || (S.juego.salas || [])[0];
            this.t = 0; this.k = 1; this.ronda = null; this.pausado = false;
            this.entradaOn = false; this.ayudaAuto = true; this.tAyuda = 0; this.ayudasDadas = 0;
            this.rot = 0; this.vel = 0; this.factorGiro = 1; this.giroMult = 1; this.girando = true;
            this.psts = []; this.obras = []; this.porId = {};
            this.arr = null; this.sel = null; this.pend = null; this.cubierta = null; this.cubreOn = false;
            this.finalOn = false; this.fuegosOn = false; this.cubOn = 0; this.marcos = []; this.reloj = null; this.destacar = [];
            this.cameras.main.setBackgroundColor("#1a0f14");
            this.reacomodar();
            this.scale.on("resize", function () { self.reacomodar(); });
            this.armarSala(); this.armarCarrusel(); this.armarHud();
            this.input.on("pointerdown", function (p) { self.alBajar(p); });
            this.input.on("pointermove", function (p) { self.alMover(p); });
            this.input.on("pointerup", function (p) { self.alSoltar(p); });
            this.input.on("gameout", function () { self.alSalir(); });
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
                            try { x.drawImage(im, (256 - w) / 2, it.ar > 1 ? 256 - h - 8 : (256 - h) / 2, w, h); } catch (e) { ok = false; }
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
            var self = this;
            this.add.image(G.OX, G.OY, "sala").setOrigin(0, 0).setDepth(PRO.sala);
            // tres focos del techo con su cono de luz inclinado hacia el carrusel
            this.conos = [];
            [[470, -0.3], [800, 0], [1130, 0.3]].forEach(function (f, i) {
                self.img("foco", f[0], 54).setOrigin(0.5, 0).setDepth(PRO.cono + 0.5);
                var c = self.img("cono", f[0], 110).setOrigin(0.5, 0).setDepth(PRO.cono).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff0c0).setScale(1.25, 1.1).setRotation(f[1]).setAlpha(0.5);
                self.conos.push(c);
            });
            this.motas = [];
            for (var i = 0; i < 30; i++) this.motas.push({ im: this.img("mota", azar(200, 1400), azar(250, 700)).setDepth(PRO.cono + 1).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff1c9).setScale(azar(0.4, 0.9)).setAlpha(0), vx: azar(-6, 6), vy: azar(-9, 3), f: azar(0, 6) });
        }

        armarCarrusel() {
            this.img("plataforma_base", CX, CY).setOrigin(620 / 1240, 250 / 600).setDepth(PRO.base);
            this.cara = this.add.graphics().setDepth(PRO.cara);
            this.img("plataforma_aro", CX, CY).setOrigin(620 / 1240, 250 / 600).setDepth(PRO.aro);
            this.bombillas = [];
            for (var i = 0; i < NB; i++) this.bombillas.push(this.img("bombilla", CX, CY).setDepth(PRO.bombilla).setBlendMode(Phaser.BlendModes.ADD).setScale(0.9));
            this.eje = this.img("hub", CX, CY + 24).setOrigin(0.5, 0.82).setDepth(PRO.puesto).setScale(0.86);
            this.luzEje = this.img("glow", CX, CY - 40).setDepth(PRO.puesto + 0.2).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffe9a0).setScale(1.6).setAlpha(0.35);
            this.prepararPuestosVacios(0);
        }

        armarHud() {
            this.gReloj = this.add.graphics().setDepth(PRO.reloj);
            this.txtReloj = this.add.text(TIMER.x, TIMER.y, "", { fontFamily: "Fredoka, Arial Rounded MT Bold, Arial", fontSize: "50px", fontStyle: "700", color: "#fff3bf", stroke: "#3b1626", strokeThickness: 8 }).setOrigin(0.5).setDepth(PRO.texto).setVisible(false);
            this.marcaDedo = this.img("aro", 800, 640).setDepth(PRO.fx).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffe27a).setScale(0.5).setAlpha(0);
        }

        // ---------------------------------------------------------------- puestos y obras
        prepararPuestosVacios() { /* los pedestales se crean en prepararRonda */ }

        geoPuesto(i) { var r = this.ronda; return geom((r ? r.angulos[i] : 0) - this.rot); }
        obraEn(puesto) { for (var i = 0; i < this.obras.length; i++) if (this.obras[i].puesto === puesto && this.obras[i].estado !== "vuelo") return this.obras[i]; return null; }

        /** Pedestales de la ronda: surgen de la plataforma (todavía sin obras). */
        prepararRonda(ronda) {
            var self = this;
            this.limpiarRonda();
            this.ronda = ronda;
            this.rot = ronda.fase; this.vel = 0; this.factorGiro = 1; this.giroMult = 1; this.girando = true;
            this.finalOn = false;
            ronda.angulos.forEach(function (a, i) {
                var spr = self.img("plinto", CX, CY).setOrigin(0.5, 80 / 96).setDepth(PRO.puesto);
                var aro = self.img("aro_puesto", CX, CY).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff0a0).setAlpha(0);
                var ps = { spr: spr, aro: aro, pop: 0, brilla: false, marca: 0 };
                self.psts.push(ps);
                self.tw({ targets: ps, pop: 1, duration: 420, delay: i * 80, ease: "Back.easeOut" });
            });
            sonar("aparece");
        }

        limpiarRonda() {
            this.psts.forEach(function (p) { if (p.spr) p.spr.destroy(); if (p.aro) p.aro.destroy(); });
            this.obras.forEach(function (w) { if (w.spr) w.spr.destroy(); if (w.aura) w.aura.destroy(); });
            this.psts = []; this.obras = []; this.porId = {}; this.arr = null; this.sel = null; this.pend = null; this.destacar = [];
            this.ronda = null; this.girando = true; this.entradaOn = false; this.giroMult = 1; this.factorGiro = 1;
            this.gReloj.clear(); this.txtReloj.setVisible(false); this.reloj = null;
            this.hudOcultar();
            if (this.cubreOn) this.quitarCubierta();
        }

        crearObra(id, puesto) {
            var spr = this.img("o_" + id, CX, CY).setDepth(PRO.puesto + 0.5);
            var aura = this.img("glow", CX, CY).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffe27a).setAlpha(0).setDepth(PRO.puesto + 0.4);
            var w = { id: id, spr: spr, aura: aura, puesto: puesto, estado: "libre", pop: 0.1, lift: -30, alpha: 0, auraA: 0, bien: false, sel: false, senal: false, cx: CX, cy: CY, tam: OBRA, vuelo: null, tinte: false, fantasma: false, vis: true };
            this.obras.push(w); this.porId[id] = w;
            return w;
        }

        /** Las obras aparecen una a una en sus pedestales y corre el temporizador circular `ms`. Resuelve al terminar. */
        async mostrarObras(ronda, ms) {
            var self = this;
            await sleep(450);
            for (var i = 0; i < ronda.inicial.length; i++) {
                var w = this.crearObra(ronda.inicial[i], i);
                sonar("aparece");
                var g = this.geoPuesto(i), l = lugarObra(g);
                this.destello(l.x, l.y, 0xfff3bf, 0.5);
                this.tw({ targets: w, pop: 1, alpha: 1, lift: 0, duration: 360, ease: "Back.easeOut" });
                await sleep(210);
            }
            sonar("linterna");
            this.iniciarReloj(ms);
            var N = ronda.inicial.length, porObra = ms / Math.max(1, N), t0 = Date.now();
            for (var q = 0; q < N; q++) {
                var ww = this.obras[q];
                if (ww) { this.tw({ targets: ww, auraA: 0.7, duration: 200 }); this.tw({ targets: ww, pop: 1.14, duration: 180, yoyo: true }); this.tw({ targets: ww, auraA: 0, duration: 400, delay: 260 }); }
                await sleep(Math.max(100, Math.min(porObra, ms - (Date.now() - t0))));
            }
            await sleep(Math.max(0, ms - (Date.now() - t0)));
            this.detenerReloj();
            void self;
        }

        iniciarReloj(ms) { this.reloj = { t0: Date.now(), ms: ms, seg: -1 }; this.txtReloj.setVisible(true); }
        detenerReloj() { this.reloj = null; this.gReloj.clear(); this.txtReloj.setVisible(false); }
        dibujarReloj() {
            var g = this.gReloj;
            g.clear();
            if (!this.reloj) return;
            var r = this.reloj, f = clamp((Date.now() - r.t0) / r.ms, 0, 1), faltan = Math.max(0, Math.ceil((r.ms - (Date.now() - r.t0)) / 1000));
            g.fillStyle(0x2a1830, 0.8); g.fillCircle(TIMER.x, TIMER.y, TIMER.r + 8);
            g.lineStyle(10, 0x5a3a60, 1); g.beginPath(); g.arc(TIMER.x, TIMER.y, TIMER.r, 0, Math.PI * 2, false); g.strokePath();
            g.lineStyle(10, f > 0.75 ? 0xff8f6b : 0xffd43b, 1); g.beginPath(); g.arc(TIMER.x, TIMER.y, TIMER.r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - f), false); g.strokePath();
            this.txtReloj.setText(String(faltan));
            if (faltan !== r.seg) { r.seg = faltan; if (faltan > 0 && faltan <= 3) sonar("tic", faltan === 1); }
        }

        // ---------------------------------------------------------------- ocultamiento y cambio
        /** El carrusel se tapa (sigue girando por debajo): telón circular, apagón con linterna o niebla espesa. Resuelve con todo cerrado. */
        async ocultar(tipo) {
            var self = this;
            this.cubreOn = true; this.cubierta = tipo; this.cubOn = 0;
            this.bultos = [];
            if (tipo === "cortina") {
                sonar("cortina");
                this.telon = this.img("telon", CX, -740).setOrigin(0.5, 0).setDepth(PRO.telon);
                await this.tw({ targets: this.telon, y: TELON_Y, duration: 800, ease: "Cubic.easeIn" });
                sonar("click");
                this.tw({ targets: this.telon, scaleY: 0.965, duration: 110, yoyo: true });
                this.bultosOn = true;
                for (var i = 0; i < this.psts.length; i++) {
                    var osc = this.img("glow", CX, CY).setDepth(PRO.telon + 0.1).setTint(0x000000).setAlpha(0).setScale(1.5, 0.9);
                    var luz = this.img("glow", CX, CY).setDepth(PRO.telon + 0.12).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffffff).setAlpha(0).setScale(0.9, 0.5);
                    this.bultos.push({ osc: osc, luz: luz, f: azar(0, 6) });
                }
            } else if (tipo === "niebla") {
                sonar("niebla");
                this.velo = this.add.rectangle(800, 650, 1900, 620, 0x0a1230, 1).setDepth(PRO.niebla - 0.2).setAlpha(0);
                this.pufs = [];
                for (var j = 0; j < 22; j++) {
                    var pf = this.img("niebla_puf", 140 + (j % 11) * 130 + azar(-50, 50), (j < 11 ? 390 : 650) + azar(-70, 100)).setDepth(PRO.niebla).setScale(azar(1.2, 1.9)).setAlpha(0).setTint(0xcdd8ee);
                    pf.setData("v", azar(8, 28) * (j % 2 ? 1 : -1)); pf.setData("f", azar(0, 6));
                    this.pufs.push(pf);
                    this.tw({ targets: pf, alpha: azar(0.82, 0.96), duration: 800, delay: j * 35 });
                }
                this.tw({ targets: this.velo, alpha: 0.85, duration: 900 });
                await sleep(1150);
            } else {
                sonar("apagon");
                this.luzL = { x: CX, y: CY - 30 };
                this.oscs = [0, 1, 2, 3].map(function () { return self.add.rectangle(0, 0, 10, 10, 0x03020c, 0.97).setOrigin(0, 0).setDepth(PRO.oscuro).setAlpha(0); });
                this.hueco = this.img("hueco", CX, CY).setDepth(PRO.hueco).setAlpha(0);
                this.halo = this.img("glow", CX, CY).setDepth(PRO.hueco + 0.1).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffe6a0).setScale(4.2).setAlpha(0);
                this.conos.forEach(function (c) { self.tw({ targets: c, alpha: 0, duration: 200 }); });
                await this.tw({ targets: this, cubOn: 1, duration: 420 });
            }
            this.cubOn = 1;
            this.obras.forEach(function (w) { w.vis = false; });
        }

        /** Bajo el ocultamiento las parejas de obras se cruzan por el aire. `mostrar` (demo): se ven como fantasmas. */
        async cambiar(ronda, ms, mostrar) {
            var self = this, dur = Math.max(0.55, Math.min(1.2, (ms || 1200) / 1000 * 0.7));
            sonar("susurro");
            var proms = [];
            ronda.intercambios.forEach(function (p, q) {
                var wa = self.obraEn(p[0]), wb = self.obraEn(p[1]);
                if (!wa || !wb) return;
                if (mostrar) { wa.vis = true; wb.vis = true; wa.fantasma = true; wb.fantasma = true; }
                proms.push(self.volar(wa, p[1], dur, 120 + q * 22), self.volar(wb, p[0], dur, 36));
            });
            if (mostrar) sonar("cruza");
            await Promise.race([Promise.all(proms), sleep(dur * 1000 + 900)]);
            this.obras.forEach(function (w) { w.fantasma = false; w.vis = false; });
        }

        /** Quita el ocultamiento: reaparecen las obras (ya cambiadas). */
        async revelar() {
            var self = this, t = this.cubierta;
            if (!this.cubreOn) return;
            this.obras.forEach(function (w) { w.vis = true; self.tw({ targets: w, alpha: 1, duration: 300 }); });
            if (t === "cortina") {
                sonar("cortinaAbre");
                this.bultosOn = false;
                this.bultos.forEach(function (b) { b.osc.destroy(); b.luz.destroy(); }); this.bultos = [];
                await this.tw({ targets: this.telon, y: -760, duration: 760, ease: "Cubic.easeInOut" });
            } else if (t === "niebla") {
                sonar("cortinaAbre");
                await Promise.all(this.pufs.map(function (p) { return self.tw({ targets: p, alpha: 0, duration: 800 }); }).concat([this.tw({ targets: this.velo, alpha: 0, duration: 800 })]));
            } else {
                sonar("luzOn");
                this.conos.forEach(function (c) { self.tw({ targets: c, alpha: 0.5, duration: 400 }); });
                await this.tw({ targets: this, cubOn: 0, duration: 420 });
            }
            this.quitarCubierta();
        }

        quitarCubierta() {
            var t = this.cubierta;
            if (t === "cortina") { if (this.telon) this.telon.destroy(); this.telon = null; this.bultos.forEach(function (b) { b.osc.destroy(); b.luz.destroy(); }); this.bultos = []; this.bultosOn = false; }
            else if (t === "niebla") { if (this.pufs) this.pufs.forEach(function (p) { p.destroy(); }); if (this.velo) this.velo.destroy(); this.pufs = null; this.velo = null; }
            else if (t === "apagon") { if (this.oscs) this.oscs.forEach(function (r) { r.destroy(); }); if (this.hueco) this.hueco.destroy(); if (this.halo) this.halo.destroy(); this.oscs = null; this.hueco = null; this.halo = null; this.conos.forEach(function (c) { c.setAlpha(0.5); }); }
            this.cubreOn = false; this.cubierta = null; this.cubOn = 0;
        }

        // ---------------------------------------------------------------- vuelos de obras (siguen al puesto aunque gire)
        /** La obra viaja al puesto `hacia` (que sigue girando) en `dur` segundos, con un arco de `arco` px hacia arriba. */
        volar(w, hacia, dur, arco, tono) {
            var self = this;
            return new Promise(function (res) {
                var l0 = { x: w.cx, y: w.cy, tam: w.tam };
                var hecho = false;
                var fin = function () {
                    if (hecho) return;
                    hecho = true;
                    w.vuelo = null; w.estado = "libre"; w.puesto = hacia;
                    res();
                };
                w.estado = "vuelo";
                w.vuelo = { x0: l0.x, y0: l0.y, tam0: l0.tam, hacia: hacia, t: 0, dur: dur, arco: arco || 0, fin: fin, tono: tono };
                setTimeout(fin, dur * 1000 + 700);
                void self;
            });
        }

        // ---------------------------------------------------------------- arrastre
        /** Obra que está bajo el punto del mundo (la de delante si hay varias). */
        obraBajo(px, py) {
            var mejor = null, dm = 1e9, self = this;
            this.obras.forEach(function (w) {
                if (!w.vis || w.estado !== "libre" || w.bien) return;
                var dx = Math.abs(px - w.cx) / (w.tam * 0.62), dy = Math.abs(py - (w.cy + w.tam * 0.12)) / (w.tam * 0.74);
                var d = dx * dx + dy * dy;
                if (d < 1 && d < dm) { dm = d; mejor = w; }
            });
            void self;
            return mejor;
        }
        /** Puesto más cercano al punto (para soltar o tocar); -1 si no hay ninguno cerca. */
        puestoBajo(px, py) {
            var mejor = -1, dm = 1e9;
            for (var i = 0; i < this.psts.length; i++) {
                var g = this.geoPuesto(i), l = lugarObra(g);
                var dx = (px - l.x) / (OBRA * g.s * 0.72), dy = (py - (l.y + l.tam * 0.18)) / (OBRA * g.s * 0.86);
                var d = dx * dx + dy * dy;
                if (d < 1.2 && d < dm) { dm = d; mejor = i; }
            }
            return mejor;
        }

        alBajar(p) {
            if (!this.entradaOn || this.arr) return;
            var m = this.aMundo(p.x, p.y);
            this.tAyuda = 0;
            this.marcaDedo.setPosition(m.x, m.y).setAlpha(0.7).setScale(0.3);
            this.tw({ targets: this.marcaDedo, alpha: 0, scale: 0.7, duration: 360 });
            if (this.sel) {
                var tocada = this.obraBajo(m.x, m.y);
                if (tocada === this.sel) { this.soltarSel(); return; }
                var pu = this.puestoBajo(m.x, m.y);
                if (pu >= 0) { var s = this.sel; this.sel = null; s.sel = false; this.soltarEn(s, pu); return; }
                this.soltarSel();
                return;
            }
            var w = this.obraBajo(m.x, m.y);
            if (!w) return;
            this.tomar(w, m.x, m.y);
        }
        tomar(w, x, y) {
            w.estado = "arrastrada"; w.arrx = x; w.arry = y;
            this.arr = { w: w, x0: x, y0: y, t0: Date.now(), mov: false, x: x, y: y };
            this.tw({ targets: w, pop: 1.2, auraA: 0.8, duration: 140 });
            this.destacarBajo = -1;
            sonar("levanta");
        }
        alMover(p) {
            if (!this.arr) return;
            var m = this.aMundo(p.x, p.y);
            this.arr.x = m.x; this.arr.y = m.y;
            if (Math.hypot(m.x - this.arr.x0, m.y - this.arr.y0) > 16) this.arr.mov = true;
        }
        alSoltar(p) {
            if (!this.arr) return;
            var m = this.aMundo(p.x, p.y), a = this.arr, w = a.w;
            this.arr = null;
            this.tAyuda = 0;
            var corto = Date.now() - a.t0 < 450;
            if (!a.mov && corto) {
                // un toque sobre la obra: queda «en la mano» y el siguiente toque sobre un puesto la coloca
                w.estado = "libre"; w.sel = true; this.sel = w;
                this.tw({ targets: w, pop: 1.12, duration: 120 });
                return;
            }
            w.estado = "libre";
            var pu = this.puestoBajo(m.x, m.y);
            this.soltarEn(w, pu, m);
        }
        alSalir() {
            if (!this.arr) return;
            var w = this.arr.w; this.arr = null;
            w.estado = "libre"; w.pop = 1; w.auraA = 0;
        }
        soltarSel() { var w = this.sel; this.sel = null; if (w) { w.sel = false; this.tw({ targets: w, pop: 1, duration: 140 }); } }
        /** La obra se suelta sobre el puesto `pu` (o sobre nada, -1). */
        soltarEn(w, pu, m) {
            var self = this;
            if (pu < 0 || pu === w.puesto) {
                // soltada sobre nada o sobre su propio puesto: vuelve sin avisar al juego
                this.volverObra(w, false);
                return;
            }
            w.estado = "esperando";
            w.cx = m ? m.x : w.cx; w.cy = m ? m.y : w.cy;
            this.pend = { id: w.id, t: Date.now() };
            emitir("colocar", { id: w.id, puesto: pu, desde: w.puesto });
            setTimeout(function () { if (self.pend && self.pend.id === w.id && w.estado === "esperando") self.volverObra(w, false); }, 1500);
        }

        /** La obra vuelve suave a su puesto; con `error` vibra con tono amarillo (sin castigo). */
        async volverObra(w, error) {
            if (!w || !w.spr) return;
            this.pend = null;
            if (error) {
                sonar("vibra");
                w.tinte = true; w.auraA = 0.9;
            }
            this.tw({ targets: w, pop: 1, duration: 260 });
            await this.volar(w, w.puesto, error ? 0.5 : 0.38, error ? 24 : 16);
            if (error) { await sleep(60); w.tinte = false; this.tw({ targets: w, auraA: 0, duration: 400 }); }
            else this.tw({ targets: w, auraA: 0, duration: 200 });
        }

        /** Acierto: la obra encaja en `puesto` y la que estaba ahí viaja a su sitio; ambas se cruzan por el aire. */
        async acierto(id, puesto) {
            var w = this.porId[id];
            if (!w) return;
            this.pend = null; this.tAyuda = 0; this.ayudasDadas = 0;
            var origen = w.puesto, otra = this.obraEn(puesto);
            if (otra === w) otra = null;
            var proms = [this.volar(w, puesto, 0.55, 90)];
            sonar("cruza");
            if (otra) { otra.estado = "libre"; proms.push(this.volar(otra, origen, 0.55, 40)); }
            await Promise.race([Promise.all(proms), sleep(1500)]);
            sonar("encaja");
            sonar("destello");
            var self = this;
            [w, otra].forEach(function (o) {
                if (!o) return;
                o.bien = true; o.sel = false;
                self.tw({ targets: o, pop: 1.2, duration: 150, yoyo: true });
                self.tw({ targets: o, auraA: 0.55, duration: 250 });
                var l = lugarObra(self.geoPuesto(o.puesto));
                self.destello(l.x, l.y, 0xffe27a, 0.9);
            });
            this.quitarDestacados(); this.senalar(null);
        }
        /** Error amable: vuelve a su sitio con un temblor amarillo. */
        async error(id) {
            var w = this.porId[id];
            if (!w) return;
            await this.volverObra(w, true);
        }

        // ---------------------------------------------------------------- ayudas
        ayuda(info) {
            if (!info) return;
            this.factorGiro = info.factorGiro || 1;
            this.destacar = (info.destacarPuestos || []).slice();
            this.senalar(info.senalar);
            if (info.nivel >= 1) sonar("ayuda");
        }
        quitarDestacados() { this.destacar = []; }
        senalar(id) { this.obras.forEach(function (w) { w.senal = w.id === id; }); }
        alentar(on) { this.factorGiro = on ? Number(S.juego.ayudaFactorGiro) || 0.5 : 1; }

        // ---------------------------------------------------------------- marcador de cambios
        hud(n) {
            this.hudOcultar();
            var x0 = 800 - (n - 1) * 42;
            for (var i = 0; i < n; i++) {
                var m = this.img("marco_vacio", x0 + i * 84, HUD_Y).setDepth(PRO.hud).setScale(0.001);
                this.marcos.push({ m: m, lleno: false, extra: [] });
                this.tw({ targets: m, scale: 0.7, duration: 300, delay: i * 90, ease: "Back.easeOut" });
            }
        }
        hudLleno(i, id) {
            var q = this.marcos[i];
            if (!q || q.lleno) return;
            q.lleno = true;
            var x = q.m.x, y = q.m.y;
            q.m.setTexture("marco_lleno");
            var o = this.img("o_" + id, x - 1, y - 2).setDepth(PRO.hud + 0.1).setScale(0.05);
            q.extra.push(o);
            this.tw({ targets: o, scale: 52 / 256, duration: 330, ease: "Back.easeOut" });
            this.destello(x, y, 0xffd43b, 0.7);
        }
        /** Marcador de cambios (marcos y obras dentro): shared/menu-accesibilidad.js lo oculta con «Mostrar progreso» apagado. */
        get estrellas() { var l = []; this.marcos.forEach(function (q) { if (q.m && q.m.active) l.push(q.m); q.extra.forEach(function (o) { if (o && o.active) l.push(o); }); }); return l; }
        hudOcultar() { this.marcos.forEach(function (q) { q.m.destroy(); q.extra.forEach(function (o) { o.destroy(); }); }); this.marcos = []; }

        // ---------------------------------------------------------------- efectos
        destello(x, y, color, k) {
            var s = k || 1;
            var g = this.img("glow", x, y).setDepth(PRO.fx).setBlendMode(Phaser.BlendModes.ADD).setTint(color || 0xffffff).setScale(0.3 * s).setAlpha(0.95);
            this.tw({ targets: g, scale: 1.7 * s, alpha: 0, duration: 520, onComplete: function () { g.destroy(); } });
            for (var i = 0; i < 8; i++) {
                var a = i / 8 * Math.PI * 2 + azar(-0.2, 0.2), d = azar(50, 100) * s;
                var e = this.img("sparkle", x, y).setDepth(PRO.fx).setBlendMode(Phaser.BlendModes.ADD).setTint(color || 0xffffff).setScale(0.2).setAlpha(1);
                this.tw({ targets: e, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, scale: azar(0.25, 0.45) * s, alpha: 0, duration: azar(420, 700), onComplete: function (o) { return function () { o.destroy(); }; }(e) });
            }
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
        /** El carrusel se alegra: gira rápido un momento entre fuegos de luz y las obras brillan. */
        async celebrarRonda() {
            var self = this;
            this.entradaOn = false; this.giroMult = 3;
            sonar("rondaLista");
            for (var i = 0; i < 3; i++) this.fuego(azar(300, 1300), azar(170, 300));
            this.obras.forEach(function (w, i) { self.tw({ targets: w, auraA: 0.7, duration: 240, delay: i * 80 }); self.tw({ targets: w, pop: 1.15, duration: 200, yoyo: true, delay: i * 80 }); });
            await sleep(1500);
            this.giroMult = 1;
        }
        /** Las obras y los pedestales se despiden al terminar la ronda. */
        async despejar() {
            var self = this;
            this.entradaOn = false;
            this.obras.forEach(function (w, i) { self.tw({ targets: w, alpha: 0, pop: 0.3, duration: 420, delay: i * 40 }); });
            this.psts.forEach(function (p, i) { self.tw({ targets: p, pop: 0, duration: 380, delay: 200 + i * 40, ease: "Back.easeIn" }); });
            this.hudOcultar();
            await sleep(900 + this.obras.length * 40);
        }

        /** Cierre «Galería de los Recuerdos»: el carrusel gira de fiesta entre fuegos de luz con todas las obras en su sitio. */
        async galeria() {
            var self = this;
            this.entradaOn = false;
            if (this.cubreOn) await this.revelar();
            this.hudOcultar(); this.detenerReloj();
            this.obras.forEach(function (w) { w.vis = true; w.bien = true; w.estado = w.estado === "arrastrada" ? "libre" : w.estado; self.tw({ targets: w, alpha: 1, auraA: 0.6, duration: 400 }); });
            this.finalOn = true; this.giroMult = 2.2; this.fuegosOn = true;
            sonar("fiesta");
            (function lanzar() { if (!self.fuegosOn || !self.scene) return; self.fuego(azar(150, 1450), azar(130, 280)); setTimeout(lanzar, azar(380, 760)); })();
            await sleep(1200);
        }
        pararFuegos() { this.fuegosOn = false; }

        /** La insignia del museo aparece entre destellos, con su nombre debajo. */
        async insignia(nombre) {
            var vel = this.add.rectangle(800, 450, 2600, 1600, 0x10060a, 1).setDepth(PRO.velo).setAlpha(0);
            this.tw({ targets: vel, alpha: 0.5, duration: 500 });
            var im = this.img("insignia", 800, 400).setDepth(PRO.fx + 2).setScale(0.05).setAlpha(0);
            var halo = this.img("glow", 800, 400).setDepth(PRO.fx + 1).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffd43b).setScale(0.2).setAlpha(0);
            var tx = this.add.text(800, 560, nombre || "", { fontFamily: "Fredoka, Arial Rounded MT Bold, Arial", fontSize: "44px", fontStyle: "700", color: "#fff3bf", stroke: "#3b1626", strokeThickness: 9, align: "center" }).setOrigin(0.5).setDepth(PRO.fx + 3).setAlpha(0);
            this.insigniaIm = im; this.haloIns = halo;
            sonar("medalla");
            this.tw({ targets: halo, scale: 3.4, alpha: 0.75, duration: 700 });
            this.tw({ targets: tx, alpha: 1, duration: 600, delay: 400 });
            await this.tw({ targets: im, scale: 0.9, alpha: 1, duration: 700, ease: "Back.easeOut" });
            this.destello(800, 400, 0xffd43b, 1.4);
        }

        // ---------------------------------------------------------------- bucle
        dibujarCara() {
            var g = this.cara, tonos = G.tonos(this.sala), NW = 16;
            g.clear();
            var rx = PRX - 20, ry = PRY - 20;
            for (var k = 0; k < NW; k++) {
                var a0 = k * 360 / NW - this.rot, a1 = (k + 1) * 360 / NW - this.rot;
                g.fillStyle(aInt(tonos[k % 2]), 1);
                g.beginPath(); g.moveTo(CX, CY);
                for (var s = 0; s <= 4; s++) { var a = (a0 + (a1 - a0) * s / 4) * Math.PI / 180; g.lineTo(CX + rx * Math.sin(a), CY + ry * Math.cos(a)); }
                g.closePath(); g.fillPath();
            }
            g.lineStyle(3, 0x000000, 0.14); g.strokeEllipse(CX, CY, rx * 2 * 0.62, ry * 2 * 0.62);
            g.lineStyle(3, 0xffffff, 0.16); g.strokeEllipse(CX, CY, rx * 2 * 0.86, ry * 2 * 0.86);
            g.fillStyle(0x000000, 0.1); g.fillEllipse(CX, CY - 6, rx * 1.9, ry * 1.5);
        }

        /** Pone la imagen de cada obra y su aura donde toca según su estado (arrastrada, en vuelo o sobre su puesto). */
        dibujarObras(dt) {
            var self = this, t = this.t;
            this.obras.forEach(function (w) {
                if (!w.spr || !w.spr.scene) return;
                var cx, cy, tam, prof = 0.6, dep;
                if (w.estado === "arrastrada" && self.arr) {
                    w.cx += (self.arr.x - w.cx) * Math.min(1, dt * 40); w.cy += (self.arr.y - w.cy) * Math.min(1, dt * 40);
                    cx = w.cx; cy = w.cy; tam = OBRA * 1.02; dep = PRO.arrastre;
                } else if (w.estado === "esperando") { cx = w.cx; cy = w.cy; tam = OBRA * 1.02; dep = PRO.arrastre; }
                else if (w.estado === "vuelo" && w.vuelo) {
                    var v = w.vuelo; v.t = Math.min(1, v.t + dt / v.dur);
                    var d = self.geoPuesto(v.hacia), l = lugarObra(d), e = suave(v.t);
                    cx = v.x0 + (l.x - v.x0) * e; cy = v.y0 + (l.y - v.y0) * e - v.arco * Math.sin(Math.PI * v.t);
                    tam = v.tam0 + (l.tam - v.tam0) * e; dep = PRO.arrastre - 1;
                    if (v.t >= 1) v.fin();
                } else {
                    var g = self.geoPuesto(w.puesto), lo = lugarObra(g);
                    cx = lo.x; cy = lo.y; tam = lo.tam; prof = g.d; dep = PRO.puesto + 25 * g.d + 0.5;
                    if (w.sel) { cy -= 26 + 5 * Math.sin(t * 6); }
                    if (w.senal) { cy -= Math.abs(Math.sin(t * 5)) * 28; }
                    if (self.destacar.indexOf(w.puesto) >= 0) cy -= 0;
                }
                if (w.estado === "libre" || w.estado === "vuelo" || w.estado === "esperando" || w.estado === "arrastrada") { if (w.estado === "libre") { w.cx = cx; w.cy = cy; w.tam = tam; } else { w.cx = cx; w.cy = cy; w.tam = tam; } }
                cy += w.lift * (tam / OBRA);
                var base = tam / 256 * w.pop;
                var alfa = w.vis ? (w.fantasma ? 0.55 : w.alpha) : 0;
                if (w.fantasma) dep = PRO.telon + 20;
                w.spr.setPosition(cx, cy).setScale(base).setAlpha(alfa).setDepth(dep).setVisible(alfa > 0.01);
                if (w.tinte || w.fantasma) w.spr.setTint(w.fantasma ? 0xbfd6ff : 0xfff3a0); else w.spr.clearTint();
                var aa = w.auraA + (w.senal ? 0.3 + 0.25 * Math.sin(t * 6) : 0) + (w.sel ? 0.35 : 0) + (w.bien && !self.finalOn ? 0.0 : 0) + (self.finalOn ? 0.12 * Math.sin(t * 3 + cx * 0.01) : 0);
                w.aura.setPosition(cx, cy).setDisplaySize(tam * 2, tam * 2).setAlpha(Math.max(0, aa) * (w.vis ? 1 : 0)).setDepth(dep - 0.2).setVisible(aa > 0.01 && w.vis);
                w.aura.setTint(w.tinte ? 0xffe066 : 0xffe27a);
                void prof;
            });
        }

        dibujarPuestos() {
            var self = this, t = this.t;
            this.psts.forEach(function (p, i) {
                var g = self.geoPuesto(i), sc = PLK * g.s * p.pop;
                var dep = PRO.puesto + 25 * g.d;
                p.spr.setPosition(g.x, g.y).setScale(sc).setDepth(dep).setAlpha(clamp(p.pop, 0, 1));
                var ver = self.destacar.indexOf(i) >= 0 || (self.arr && self.arr.baj === i) || (self.sel && self.sel.puesto !== i && self.entradaOn && false);
                var al = ver ? 0.55 + 0.4 * Math.sin(t * 7) : 0;
                p.aro.setPosition(g.x, g.y - 42 * PLK * g.s).setScale(g.s * 0.95).setDepth(dep + 0.3).setAlpha(al * clamp(p.pop, 0, 1));
            });
            // el puesto que queda bajo el dedo mientras se arrastra
            if (this.arr) this.arr.baj = this.arr.mov ? this.puestoBajo(this.arr.x, this.arr.y) : -1;
        }

        dibujarBombillas() {
            var t = this.t, fiesta = this.finalOn || this.giroMult > 1.5;
            for (var k = 0; k < NB; k++) {
                var a = (k * 360 / NB - this.rot) * Math.PI / 180, b = this.bombillas[k];
                b.setPosition(CX + (PRX - 8) * Math.sin(a), CY + (PRY - 8) * Math.cos(a));
                var apagado = this.cubreOn && this.cubierta === "apagon";
                var br = (fiesta ? 0.65 + 0.35 * Math.sin(t * 12 - k * 0.8) : 0.55 + 0.4 * Math.sin(t * 4 - k * 0.65)) * (apagado ? 0.35 : 1);
                b.setAlpha(br);
                b.setTint(fiesta ? COLORES[k % COLORES.length] : 0xffe9a0);
            }
        }

        update(tiempo, delta) {
            if (this.pausado) return;
            var dt = Math.min(0.05, (delta || 16) / 1000);
            this.t += dt;
            var t = this.t, self = this;
            // giro del carrusel: no se detiene nunca (solo se frena un poco con la ayuda)
            var r = this.ronda, base = r ? r.velocidadGiro * r.giroDir : 6;
            var obj = this.girando ? base * this.factorGiro * this.giroMult : 0;
            this.vel += (obj - this.vel) * Math.min(1, dt * 2.2);
            this.rot += this.vel * dt;
            this.dibujarCara(); this.dibujarBombillas(); this.dibujarPuestos(); this.dibujarObras(dt); this.dibujarReloj();
            this.luzEje.setAlpha(0.3 + 0.12 * Math.sin(t * 3)); this.luzEje.setPosition(CX, CY - 52);
            // ayuda por inactividad
            if (this.entradaOn && this.ayudaAuto && !this.arr && this.ronda) {
                this.tAyuda += dt * 1000;
                var umbral = this.ayudasDadas === 0 ? Number(S.juego.ayudaMs) || 11000 : Number(S.juego.ayudaRepetirMs) || 13000;
                if (this.tAyuda > umbral) { this.tAyuda = 0; this.ayudasDadas++; emitir("ayuda", { n: this.ayudasDadas }); }
            }
            // luces: los conos respiran; polvo en el haz
            var luzOn = !(this.cubreOn && this.cubierta === "apagon");
            this.conos.forEach(function (c, i) { if (luzOn && !(self.cubreOn && self.cubierta === "apagon")) { if (c.alpha > 0.05) c.setAlpha(0.46 + 0.06 * Math.sin(t * 2.1 + i * 1.7)); } });
            this.motas.forEach(function (m) {
                var on = !self.cubreOn && self.obras.length > 0;
                var a = on ? 0.26 + 0.2 * Math.sin(t * 1.3 + m.f) : 0;
                m.im.setAlpha(m.im.alpha + (a - m.im.alpha) * Math.min(1, dt * 3));
                m.im.x += m.vx * dt; m.im.y += m.vy * dt;
                if (m.im.y < 250) m.im.y = 700; if (m.im.y > 700) m.im.y = 260; if (m.im.x < 200) m.im.x = 1400; if (m.im.x > 1400) m.im.x = 200;
            });
            // ocultamientos
            if (this.cubreOn) this.animarCubierta(dt);
            if (this.haloIns && this.haloIns.active) this.haloIns.rotation += dt * 0.4;
        }

        animarCubierta(dt) {
            var t = this.t, self = this;
            if (this.cubierta === "apagon" && this.oscs) {
                // la linterna recorre el carrusel sin quedarse nunca en un puesto
                var lx = CX + 380 * Math.sin(t * 0.85), ly = CY - 10 + 120 * Math.sin(t * 1.35 + 1);
                this.luzL.x += (lx - this.luzL.x) * Math.min(1, dt * 6); this.luzL.y += (ly - this.luzL.y) * Math.min(1, dt * 6);
                var sx = this.luzL.x - 360, sy = this.luzL.y - 360, a = this.cubOn;
                this.hueco.setPosition(sx + 360, sy + 360).setAlpha(a);
                this.halo.setPosition(this.luzL.x, this.luzL.y).setAlpha(0.22 * a);
                var X0 = -300, Y0 = -250, X1 = 1900, Y1 = 1150, R = this.oscs;
                R[0].setPosition(X0, Y0).setSize(X1 - X0, Math.max(1, sy - Y0));
                R[1].setPosition(X0, sy + 720).setSize(X1 - X0, Math.max(1, Y1 - sy - 720));
                R[2].setPosition(X0, sy).setSize(Math.max(1, sx - X0), 720);
                R[3].setPosition(sx + 720, sy).setSize(Math.max(1, X1 - sx - 720), 720);
                R.forEach(function (r) { r.setAlpha(a); });
            } else if (this.cubierta === "niebla" && this.pufs) {
                this.pufs.forEach(function (p) { p.x += p.getData("v") * dt; if (p.x > 1750) p.x = -150; if (p.x < -150) p.x = 1750; p.y += Math.sin(t * 0.8 + p.getData("f")) * 0.25; });
            } else if (this.cubierta === "cortina" && this.telon) {
                if (this.bultosOn) {
                    this.bultos.forEach(function (b, i) {
                        var g = self.geoPuesto(i), k = 0.5 + 0.5 * Math.sin(t * 2.4 + b.f);
                        b.osc.setPosition(g.x, g.y - 70 * g.s).setAlpha(0.2 * k);
                        b.luz.setPosition(g.x - 12, g.y - 84 * g.s).setAlpha(0.14 * k);
                    });
                }
            }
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
            if (!on) { if (escena.arr) { var w = escena.arr.w; escena.arr = null; w.estado = "libre"; w.pop = 1; w.auraA = 0; } if (escena.sel) escena.soltarSel(); }
        },
        ayudaAutomatica: function (on) { if (escena) escena.ayudaAuto = !!on; },
        pausar: function (on) { if (!escena) return; escena.pausado = !!on; if (on) escena.tweens.pauseAll(); else escena.tweens.resumeAll(); },
        encender: function () { if (!escena) return Promise.resolve(); sonar("luzOn"); return escena.tw({ targets: escena.negro, alpha: 0, duration: 900 }); },
        prepararRonda: function (r) { if (escena) escena.prepararRonda(r); },
        mostrarObras: conEscena(function (r, ms) { return escena.mostrarObras(r, ms); }),
        ocultar: conEscena(function (t) { return escena.ocultar(t); }),
        cambiar: conEscena(function (r, ms, mostrar) { return escena.cambiar(r, ms, mostrar); }),
        revelar: conEscena(function () { return escena.revelar(); }),
        ayuda: function (info) { if (escena) escena.ayuda(info); },
        alentar: function (on) { if (escena) escena.alentar(on); },
        acierto: conEscena(function (id, pu) { return escena.acierto(id, pu); }),
        error: conEscena(function (id) { return escena.error(id); }),
        celebrarRonda: conEscena(function () { return escena.celebrarRonda(); }),
        despejar: conEscena(function () { return escena.despejar(); }),
        limpiarRonda: function () { if (escena) escena.limpiarRonda(); },
        galeria: conEscena(function () { return escena.galeria(); }),
        pararFuegos: function () { if (escena) escena.pararFuegos(); },
        insignia: conEscena(function (n) { return escena.insignia(n); }),
        hud: function (n) { if (escena) escena.hud(n); },
        hudLleno: function (i, id) { if (escena) escena.hudLleno(i, id); },
        hudOcultar: function () { if (escena) escena.hudOcultar(); },
        /** Demo: toma una obra como lo haría un dedo y la lleva a donde diga la demo (sin avisar al juego). */
        demoTomar: function (id) { var w = escena && escena.porId[id]; if (!w) return false; escena.tomar(w, w.cx, w.cy); escena.arr.mov = true; return true; },
        demoLlevar: function (xm, ym) { if (escena && escena.arr) { escena.arr.x = xm; escena.arr.y = ym; } },
        demoSoltar: function () { if (escena && escena.arr) { var w = escena.arr.w; escena.arr = null; w.estado = "libre"; return w; } return null; },
        demoDetener: function () { if (escena) { if (escena.arr) { escena.arr.w.estado = "libre"; escena.arr = null; } } },
        /** Coordenadas de pantalla de un elemento: obra:<id>, puesto:<i>, reloj. */
        puntoDe: function (id) {
            if (!escena) return null;
            var m = String(id).split(":"), a = m[0];
            if (a === "obra") { var w = escena.porId[m[1]]; return w ? aPantalla(w.cx, w.cy) : null; }
            if (a === "puesto") { var q = Number(m[1]); if (!escena.ronda || q < 0 || q >= escena.psts.length) return null; var l = lugarObra(escena.geoPuesto(q)); return aPantalla(l.x, l.y); }
            if (a === "reloj") return aPantalla(TIMER.x, TIMER.y);
            return null;
        },
        /** Puesto donde está ahora una obra. */
        puestoDe: function (id) { var w = escena && escena.porId[id]; return w ? w.puesto : -1; },
        aMundo: function (px, py) { return escena ? escena.aMundo(px, py) : { x: px, y: py }; },
        aPantalla: aPantalla,
        probar: {
            escena: function () { return escena; },
            /** Suelta (como un dedo) la obra `id` sobre el puesto `pu`, sin mover el ratón. */
            colocar: function (id, pu) { var w = escena && escena.porId[id]; if (!w || !escena.entradaOn) return false; w.estado = "libre"; escena.soltarEn(w, pu, { x: w.cx, y: w.cy }); return true; },
            info: function () {
                var e = escena;
                return {
                    entradaOn: e.entradaOn, cubierta: e.cubierta, cubOn: +e.cubOn.toFixed(2), rot: Math.round(e.rot), vel: +e.vel.toFixed(1), k: +e.k.toFixed(3), puestos: e.psts.length,
                    obras: e.obras.map(function (w) { return { id: w.id, puesto: w.puesto, estado: w.estado, bien: w.bien, x: Math.round(w.cx), y: Math.round(w.cy) }; })
                };
            }
        }
    };
    global.EscenaCarrusel = API;
})(window);
