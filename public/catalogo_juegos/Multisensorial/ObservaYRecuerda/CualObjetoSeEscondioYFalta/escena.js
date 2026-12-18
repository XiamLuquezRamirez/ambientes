/**
 * EscenaEscondite — «¿Cuál Objeto se Escondió y Falta?» (Phaser 4, mundo de diseño 1600 × 900 encajado en cualquier pantalla horizontal).
 *
 * Un estante con objetos que se «respiran» mientras corre la barra de observación. Luego todo se cubre (cortina de terciopelo, humo mágico o
 * niebla): los objetos que faltan se escapan a esconderse y aparecen los escondites del escenario (jardín, desván o playa). El niño toca un
 * escondite para abrirlo; lo que hay dentro sale a flotar encima. Si es el objeto que faltaba, lo arrastra (o lo toca) hasta su hueco con el «?»
 * y encaja; si no, el objeto vuelve a esconderse sin castigo. La escena anima y avisa; no decide el flujo ni habla (reglas.js / script.js).
 *
 *   configurar(nivel)           parámetros por edad (ayuda).
 *   prepararRonda(ronda)        limpia lo anterior y deja listo el estante de la ronda.
 *   mostrarObras(ronda, ms)     el estante aparece con sus objetos y corre la barra de observación.
 *   ocultar(tipo)               cortina | humo | niebla: los faltantes se escapan, aparecen los escondites y se descubren los huecos con «?».
 *   entrada(on)                 dedo/teclado activos (abrir escondites, arrastrar lo que sale).
 *   celebrarRonda(estrellas) · despejar() · limpiarRonda() · galeria() · insignia(nivel, nombre) · pararFuegos()
 * Eventos (al): abre {i, id, rol}, vacio {i}, error {id, i}, acierto {id, quedan, total, i}, ayuda {motivo, objetivo, nivel, n}.
 * Cada animación que espera script.js devuelve una Promise con respaldo por tiempo (con la pestaña oculta los tweens no corren).
 */
(function (global) {
    "use strict";

    var Phaser = global.Phaser, G = global.GraficosEscondite, R = global.ReglasEscondite;
    var W = 1600, H = 900;
    var PRO = { fondo: 0, vivo: 3, panel: 6, peana: 7, obra: 8, signo: 9, esc: 12, cand: 30, arrastre: 31, velo: 59, tapa: 60, humo: 61, hud: 70, fx: 75, texto: 78, negro: 100 };
    var COLORES = [0xff6b6b, 0xffd43b, 0x51cf66, 0x4dabf7, 0xcc5de8, 0xff922b, 0xffffff];
    var D_OBRA = 150, D_CAND = 158, HS = 0.95, SUBE_OFF = 18;

    var cb = {};
    var S = { cfg: null, juego: {}, esc: 0, params: null, tema: "jardin" };
    var juego = null, escena = null, el = null, espera = null;

    function emitir(n, d) { if (cb[n]) { try { cb[n](d); } catch (e) { console.error("[Escondite] evento " + n, e); } } }
    function sonar(n, a) { var s = global.SonidosEscondite; if (s && typeof s[n] === "function") { try { s[n](a); } catch (e) { /* sin audio */ } } }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function azar(a, b) { return a + Math.random() * (b - a); }
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function pal() { return G.PALETAS[S.tema] || G.PALETAS.jardin; }

    class Escena extends Phaser.Scene {
        constructor() { super({ key: "escondite" }); }

        create() {
            escena = this;
            var self = this;
            G.claves(S.tema).forEach(function (k) { if (!self.textures.exists(k)) self.textures.addCanvas(k, G.lienzo(k, { tema: S.tema, cfg: S.cfg })); });
            this.t = 0; this.k = 1; this.pausado = false;
            this.ronda = null; this.objs = []; this.huecosObj = {}; this.escs = []; this.extras = []; this.marcas = [];
            this.entradaOn = false; this.ayudaAuto = true; this.ayudasDadas = 0; this.errores = 0;
            this.arr = null; this.cand = null; this.foco = -1; this.teclas = {};
            this.historial = []; this.reloj = null; this.pendAcierto = [];
            this.ayudaEst = R.crearEstadoAyuda(S.params);
            this.nubes = []; this.motas = []; this.vivos = []; this.fuegosOn = false;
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
            (S.cfg.niveles || []).forEach(function (n) { if (n.insignia && n.insignia.img) lista.push({ clave: "insignia_" + n.id, ruta: n.insignia.img, ar: 1, id: "insignia" }); });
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

        // ---------------------------------------------------------------- escenario vivo
        armarFondo() { this.add.image(G.OX, G.OY, "fondo").setOrigin(0, 0).setDepth(PRO.fondo); }

        armarVivo() {
            var self = this, tema = S.tema, i;
            if (tema === "jardin" || tema === "playa") {
                for (i = 0; i < 4; i++) this.nubes.push({ im: this.img("nube", azar(-100, 1700), azar(40, 230)).setDepth(PRO.vivo).setAlpha(0.95).setScale(azar(0.6, 1.1)), v: azar(6, 16) });
            }
            if (tema === "jardin") {
                for (i = 0; i < 3; i++) this.vivos.push({ im: this.img("mariposa", 300 + i * 500, 600 + i * 40).setDepth(PRO.vivo + 1), x: 300 + i * 500, y: 580 + i * 50, f: azar(0, 6), v: azar(0.5, 0.9) });
                this.sol = this.img("glow", 1330, 120).setDepth(PRO.vivo).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff3a8).setDisplaySize(640, 640).setAlpha(0.35);
            } else if (tema === "playa") {
                this.olas = [0, 1, 2, 3, 4].map(function (q) { return { im: self.img("ola", 300 + q * 320, 330 + q * 26).setDepth(PRO.vivo).setAlpha(0.7).setScale(1.2 + q * 0.12), x: 300 + q * 320, y: 330 + q * 26, f: q * 1.3 }; });
                for (i = 0; i < 3; i++) this.vivos.push({ im: this.img("gaviota", 0, 0).setDepth(PRO.vivo + 1).setScale(azar(0.5, 0.8)), x: azar(0, 1600), y: azar(90, 220), f: azar(0, 6), v: azar(24, 46) });
                this.sol = this.img("glow", 260, 110).setDepth(PRO.vivo).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff3a8).setDisplaySize(640, 640).setAlpha(0.35);
            } else {
                this.haz = this.img("glow", 560, 470).setDepth(PRO.vivo).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffe9a0).setDisplaySize(900, 520).setAlpha(0.2);
                for (i = 0; i < 40; i++) this.motas.push({ im: this.img("mota", azar(80, 900), azar(160, 780)).setDepth(PRO.vivo + 1).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff1c9).setScale(azar(0.4, 0.95)).setAlpha(0.2), vx: azar(-6, 8), vy: azar(-8, 3), f: azar(0, 6) });
            }
        }

        armarHud() {
            this.gBarra = this.add.graphics().setDepth(PRO.hud);
            this.gAyuda = this.add.graphics().setDepth(PRO.hud);
            this.txtBarra = this.add.text(800, 84, "", { fontFamily: "Fredoka, Arial Rounded MT Bold, Arial", fontSize: "30px", fontStyle: "700", color: "#fff3bf", stroke: "#1b1030", strokeThickness: 7 }).setOrigin(0.5).setDepth(PRO.texto).setVisible(false);
        }

        // ---------------------------------------------------------------- objetos del juego
        crearObjeto(id, x, y, D, prof) {
            var cont = this.add.container(x, y).setDepth(prof || PRO.obra);
            var sombra = this.img("glow", 0, D * 0.52).setTint(0x000000).setAlpha(0.28).setDisplaySize(D * 1.0, D * 0.2);
            var aura = this.img("glow", 0, 0).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setDisplaySize(D * 2.0, D * 2.0);
            var sp = this.img("o_" + id, 0, 0).setDisplaySize(D, D);
            cont.add([sombra, aura, sp]);
            return { id: id, cont: cont, sombra: sombra, aura: aura, sp: sp, D: D, x: x, y: y, bx: x, by: y, fase: azar(0, 6), hop: -1, escala: 1 };
        }
        quitarObjeto(o) { if (o && o.cont && o.cont.scene) o.cont.destroy(); }

        // ---------------------------------------------------------------- ronda: estante y observación
        configurarNivel(nivel) { S.params = R.parametrosNivel(S.cfg, nivel); this.ayudaEst = R.crearEstadoAyuda(S.params); }

        prepararRonda(r) {
            this.limpiarRonda();
            this.ronda = r;
            this.ayudaEst = R.crearEstadoAyuda(S.params); this.ayudasDadas = 0; this.errores = 0; this.devueltos = 0;
        }

        /** Panel, balda, pedestales: el estante donde viven los objetos de la ronda. */
        armarEstante(r) {
            var self = this, P = pal(), xs = r.huecos.map(function (h) { return h.x * W; }), ys = r.huecos.map(function (h) { return h.y * H; });
            var x0 = Math.min.apply(null, xs) - 128, x1 = Math.max.apply(null, xs) + 128, y0 = Math.min.apply(null, ys) - 118, y1 = Math.max.apply(null, ys) + 140;
            var g = this.add.graphics().setDepth(PRO.panel);
            g.fillStyle(0x000000, 0.2); g.fillRoundedRect(x0 + 8, y0 + 12, x1 - x0, y1 - y0, 38);
            g.fillStyle(Phaser.Display.Color.HexStringToColor(P.panel).color, 0.95); g.fillRoundedRect(x0, y0, x1 - x0, y1 - y0, 38);
            g.lineStyle(9, Phaser.Display.Color.HexStringToColor(P.panelBorde).color, 1); g.strokeRoundedRect(x0, y0, x1 - x0, y1 - y0, 38);
            g.fillStyle(0xffffff, 0.35); g.fillRoundedRect(x0 + 14, y0 + 12, x1 - x0 - 28, 22, 11);
            var yP = Math.max.apply(null, ys) + D_OBRA * 0.5 + 18;
            if (r.disp === "fila") {
                var c0 = Phaser.Display.Color.HexStringToColor(P.madera[0]).color, c1 = Phaser.Display.Color.HexStringToColor(P.madera[1]).color;
                g.fillStyle(c1, 1); g.fillRoundedRect(x0 + 24, yP + 8, x1 - x0 - 48, 30, 10);
                g.fillStyle(c0, 1); g.fillRoundedRect(x0 + 24, yP, x1 - x0 - 48, 24, 10);
                g.lineStyle(2, 0x5a331a, 0.3); for (var i = 0; i < 9; i++) { var gx = x0 + 60 + i * (x1 - x0 - 120) / 8; g.lineBetween(gx, yP + 4, gx + 36, yP + 4); g.lineBetween(gx + 14, yP + 14, gx + 60, yP + 14); }
            }
            this.extras.push(g);
            this.panelBox = { x0: x0, x1: x1, y0: y0, y1: y1 };
            this.huecosObj = {};
            r.huecos.forEach(function (h, q) {
                var x = h.x * W, y = h.y * H;
                var peana = self.img("peana", x, y + D_OBRA * 0.5 + 12).setDepth(PRO.peana).setDisplaySize(176, 72).setAlpha(0);
                self.extras.push(peana);
                self.huecosObj[q] = { i: q, id: h.id, x: x, y: y, peana: peana, obj: null, signo: null, lleno: false };
            });
            [g].concat(this.extras).forEach(function (q) { if (q !== g) return; q.setAlpha(0); });
            this.tw({ targets: g, alpha: 1, duration: 420 });
            Object.keys(this.huecosObj).forEach(function (q, n) { self.tw({ targets: self.huecosObj[q].peana, alpha: 1, duration: 360, delay: 100 + n * 80 }); });
        }

        /** Los objetos aparecen con luz y se quedan «respirando» mientras corre la barra de observación. */
        async mostrarObras(r, ms) {
            var self = this;
            this.ronda = r;
            this.armarEstante(r);
            this.txtBarra.setText((S.cfg.textos || {}).barra || "").setVisible(true);
            r.huecos.forEach(function (h, i) {
                var ho = self.huecosObj[i];
                var o = self.crearObjeto(h.id, ho.x, ho.y, D_OBRA, PRO.obra);
                o.fase = h.fase; o.aura.setTint(0xffe9a8).setAlpha(0.14);
                o.cont.setScale(0); self.objs.push(o); ho.obj = o; ho.lleno = true;
                self.tw({ targets: o.cont, scaleX: 1, scaleY: 1, duration: 420, delay: 170 + 150 * i, ease: "Back.easeOut" });
                setTimeout(function () { if (self.vivo(o.cont)) sonar("aparece"); }, 170 + 150 * i);
            });
            this.reloj = { t0: Date.now(), ms: ms, seg: -1 };
            await sleep(ms);
            this.reloj = null;
            this.txtBarra.setVisible(false);
            this.gBarra.clear();
        }

        // ---------------------------------------------------------------- ocultamiento: se cubre todo, se escapan los faltantes, aparecen los escondites
        async ocultar(tipo) {
            var self = this, r = this.ronda, ap = tipo || "cortina", cub = [];
            this.reloj = null; this.txtBarra.setVisible(false); this.gBarra.clear();
            sonar("cubre", ap);
            if (ap === "cortina") {
                if (r.entrada === "arriba") {
                    var t = this.img("telon", 800, -1600).setOrigin(0.5, 0).setDepth(PRO.tapa); cub.push(t);
                    this.tw({ targets: this.velo, alpha: 1, duration: 700, delay: 400 });
                    await this.tw({ targets: t, y: -330, duration: 820, ease: "Cubic.easeIn" });
                } else {
                    var a = this.img("cortina_izq", -1250, -300).setOrigin(0, 0).setDepth(PRO.tapa), b = this.img("cortina_der", 2850, -300).setOrigin(1, 0).setDepth(PRO.tapa);
                    cub.push(a, b);
                    this.tw({ targets: this.velo, alpha: 1, duration: 700, delay: 350 });
                    await Promise.all([this.tw({ targets: a, x: -190, duration: 800, ease: "Cubic.easeIn" }), this.tw({ targets: b, x: 1790, duration: 800, ease: "Cubic.easeIn" })]);
                }
                this.cameras.main.shake(180, 0.003);
            } else if (ap === "humo") {
                this.velo.setFillStyle(0x5a3a9a, 1);
                for (var i = 0; i < 38; i++) {
                    var p = this.img("humo", azar(-200, 1800), azar(-100, 1000)).setDepth(PRO.humo).setAlpha(0).setScale(azar(0.3, 0.6)).setRotation(azar(0, 6)); cub.push(p);
                    this.tw({ targets: p, alpha: 0.95, scale: azar(3.4, 5.6), rotation: p.rotation + azar(-1, 1), duration: 800, delay: i * 18, ease: "Sine.easeOut" });
                }
                this.tw({ targets: this.velo, alpha: 0.96, duration: 650, delay: 380 });
                for (var q = 0; q < 10; q++) setTimeout(function () { if (self.scene) self.chispas(azar(200, 1400), azar(150, 750), 0xf5e6ff, 1.2, 6); }, q * 70);
                await sleep(1000);
            } else {
                this.velo.setFillStyle(0x1a2552, 1);
                for (var n = 0; n < 26; n++) {
                    var f = this.img("niebla", n % 2 ? -400 : 2000, azar(-50, 950)).setDepth(PRO.humo).setAlpha(0).setScale(azar(2.4, 4)); cub.push(f);
                    this.tw({ targets: f, alpha: 0.95, x: azar(100, 1500), duration: 1000, delay: n * 26, ease: "Sine.easeInOut" });
                }
                this.tw({ targets: this.velo, alpha: 0.95, duration: 800, delay: 400 });
                await sleep(1250);
            }
            // tras el telón: los faltantes se escapan (no se ve), se quitan del estante y se colocan los escondites
            var huecosFalt = r.faltHueco.slice();
            huecosFalt.forEach(function (q) {
                var ho = self.huecosObj[q];
                if (ho.obj) { self.quitarObjeto(ho.obj); self.objs = self.objs.filter(function (o) { return o !== ho.obj; }); ho.obj = null; ho.lleno = false; }
                ho.peana.setAlpha(0.55);
                var sg = self.img("signo", ho.x, ho.y).setDepth(PRO.signo).setAlpha(0).setScale(0.2); ho.signo = sg; self.extras.push(sg);
            });
            sonar("escapa");
            this.armarEscondites(r);
            await sleep(520);
            // se descubre
            sonar("descubre", ap);
            if (ap === "cortina") {
                if (r.entrada === "arriba") {
                    this.tw({ targets: this.velo, alpha: 0, duration: 500 });
                    await this.tw({ targets: cub[0], y: -1600, duration: 760, ease: "Cubic.easeInOut" });
                } else {
                    this.tw({ targets: this.velo, alpha: 0, duration: 500 });
                    await Promise.all([this.tw({ targets: cub[0], x: -1250, duration: 760, ease: "Cubic.easeInOut" }), this.tw({ targets: cub[1], x: 2850, duration: 760, ease: "Cubic.easeInOut" })]);
                }
            } else {
                this.tw({ targets: this.velo, alpha: 0, duration: 800 });
                await Promise.all(cub.map(function (p, i) { return self.tw({ targets: p, alpha: 0, scale: p.scale * 1.3, duration: 700, delay: i * 12 }); }));
            }
            cub.forEach(function (g) { if (g && g.scene) g.destroy(); });
            this.velo.setFillStyle(0x000000, 1).setAlpha(0);
            // los escondites saltan a su sitio y los «?» brillan
            await this.revelarEscondites();
        }

        // ---------------------------------------------------------------- escondites
        armarEscondites(r) {
            var self = this;
            this.escs = r.escondites.map(function (e, q) {
                var info = G.ESCONDITES[e.tipo] || G.ESCONDITES.arbusto, x = e.x * W, y = e.y * H + 80;
                var dir = e.flip ? -1 : 1;
                var h = { i: q, tipo: e.tipo, info: info, x: x, y: y, dir: dir, contenido: e.contenido, rol: e.rol, estado: "cerrado", visto: false, cand: null, ocupado: false, base: PRO.esc + (y / H) * 6 };
                h.a = self.img("h_" + e.tipo + "_a", x, y).setOrigin(0.5, 1).setDepth(h.base).setScale(HS);
                if (info.gesto === "partir") {
                    h.fl = self.img("h_" + e.tipo + "_fl", x, y).setOrigin(0.5, 1).setDepth(h.base + 0.2).setScale(HS);
                    h.fr = self.img("h_" + e.tipo + "_fr", x, y).setOrigin(0.5, 1).setDepth(h.base + 0.2).setScale(HS);
                    h.fronts = [h.fl, h.fr];
                } else {
                    h.f = self.img("h_" + e.tipo + "_f", x, y).setOrigin(0.5, 1).setDepth(h.base + 0.2).setScale(HS);
                    if (info.gesto === "tapa" || info.gesto === "puerta") {
                        // la bisagra: el origen pasa al punto de giro y se compensa la posición para que no se mueva el dibujo
                        var ox = info.hx / G.S, oy = info.hy / G.S;
                        h.f.setOrigin(ox, oy); h.f.x = x + (ox - 0.5) * G.S * HS; h.f.y = y - (1 - oy) * G.S * HS;
                    } else if (dir < 0) { h.a.setFlipX(true); h.f.setFlipX(true); }
                    h.fronts = [h.f];
                }
                [h.a].concat(h.fronts).forEach(function (s) { s.setScale(0); s.setAlpha(1); });
                h.rest = h.fronts.map(function (s) { return { x: s.x, y: s.y, rotation: s.rotation, scaleX: HS, scaleY: HS }; });
                h.ojo = self.img("ojo", x, y - info.alto * HS - 14).setDepth(h.base + 0.5).setScale(0).setAlpha(0);
                return h;
            });
        }

        async revelarEscondites() {
            var self = this;
            this.escs.forEach(function (h, i) {
                var todos = [h.a].concat(h.fronts);
                self.tw({ targets: todos, scaleX: HS, scaleY: HS, duration: 460, delay: 90 * i, ease: "Back.easeOut" });
                setTimeout(function () { if (self.escs.indexOf(h) >= 0) sonar("pop"); }, 90 * i + 60);
            });
            this.r_signos = this.ronda.faltHueco.map(function (q) { return self.huecosObj[q]; });
            this.r_signos.forEach(function (ho, i) { self.tw({ targets: ho.signo, alpha: 1, scale: 0.95, duration: 520, delay: 200 + i * 160, ease: "Back.easeOut" }); });
            await sleep(520 + 90 * this.escs.length);
            sonar("signo");
            await sleep(300);
        }

        /** Gesto de apertura de la tapa de un escondite. Devuelve una Promise. */
        gestoAbrir(h) {
            var info = h.info, d = h.dir, fs = h.fronts, ps = [];
            var cfg = { duration: 420, ease: "Back.easeOut" };
            if (info.gesto === "partir") {
                ps.push(this.tw({ targets: fs[0], x: h.rest[0].x - 66, rotation: -0.5, duration: cfg.duration, ease: cfg.ease }));
                ps.push(this.tw({ targets: fs[1], x: h.rest[1].x + 66, rotation: 0.5, duration: cfg.duration, ease: cfg.ease }));
            } else if (info.gesto === "levantar") {
                ps.push(this.tw({ targets: fs[0], x: h.rest[0].x + d * info.ancho * 0.34, y: h.rest[0].y - info.alto * 0.7, rotation: d * 0.38, duration: cfg.duration, ease: cfg.ease }));
            } else if (info.gesto === "puerta") {
                ps.push(this.tw({ targets: fs[0], scaleX: HS * 0.12, duration: 380, ease: "Cubic.easeOut" }));
            } else if (info.gesto === "tapa") {
                ps.push(this.tw({ targets: fs[0], rotation: -1.25, duration: 420, ease: "Back.easeOut" }));
            } else {
                ps.push(this.tw({ targets: fs[0], x: h.rest[0].x + d * info.ancho * 0.8, scaleX: HS * 0.45, duration: 460, ease: "Cubic.easeOut" }));
            }
            return Promise.all(ps);
        }
        gestoCerrar(h) {
            var ps = [], fs = h.fronts;
            fs.forEach(function (s, i) {
                var rs = h.rest[i];
                ps.push(escena.tw({ targets: s, x: rs.x, y: rs.y, rotation: rs.rotation, scaleX: rs.scaleX, scaleY: rs.scaleY, duration: 340, ease: "Cubic.easeInOut" }));
            });
            return Promise.all(ps);
        }

        /** Abre el escondite i: la tapa se aparta y lo que hay dentro sale a flotar encima (o se ve vacío). */
        async abrir(h, origen) {
            if (!h || h.estado !== "cerrado" || !this.ronda) return false;
            var self = this;
            // solo un escondite abierto a la vez: el que estaba abierto vuelve a cerrarse
            var otro = this.escs.filter(function (q) { return q.estado === "abierto" && q.cand; })[0];
            if (otro) this.rechazarCandidato(otro, true);
            h.estado = "abriendo";
            R.registrarActividad(this.ayudaEst);
            sonar("abre", h.info.gesto);
            this.gestoAbrir(h);
            if (!h.contenido) {
                await sleep(260);
                h.estado = "abierto";
                sonar("vacio");
                this.polvo(h);
                emitir("vacio", { i: h.i });
                await sleep(900);
                if (h.estado === "abierto") { h.visto = true; await this.cerrar(h); this.marcarVisto(h); }
                return true;
            }
            var cand = this.crearObjeto(h.contenido, h.x, h.y - h.info.alto * 0.4, D_CAND, h.base + 0.1);
            cand.cont.setScale(0.3).setAlpha(0.2);
            cand.h = h; cand.estado = "sube"; h.cand = cand; this.cand = cand;
            cand.aura.setTint(0xfff1a8).setAlpha(0.25);
            var yTope = h.y - h.info.alto * HS - D_CAND * 0.55 - SUBE_OFF;
            await this.tw({ targets: cand.cont, y: yTope, scaleX: 1, scaleY: 1, alpha: 1, duration: 520, ease: "Back.easeOut" });
            if (!this.vivo(cand.cont) || h.cand !== cand) return true;
            cand.x = h.x; cand.y = yTope; cand.bx = h.x; cand.by = yTope; cand.estado = "flota";
            cand.cont.setDepth(PRO.cand);
            h.estado = "abierto";
            sonar("aparece");
            this.chispas(cand.x, cand.y, 0xfff3a8, 0.8, 7);
            emitir("abre", { i: h.i, id: h.contenido, rol: h.rol });
            return true;
        }

        async cerrar(h) {
            if (!h || h.estado === "cerrado") return;
            h.estado = "cerrando";
            sonar("cierra");
            await this.gestoCerrar(h);
            h.estado = h.hecho ? "hecho" : "cerrado";
        }

        marcarVisto(h) {
            if (!h.ojo || !h.ojo.scene) return;
            h.visto = true;
            this.tw({ targets: h.ojo, scale: 0.62, alpha: 1, duration: 300, ease: "Back.easeOut" });
        }

        /** El candidato no era: sacude la cabeza, vuelve a su escondite y este se cierra. */
        async rechazarCandidato(h, rapido) {
            var c = h.cand;
            if (!c || c.estado === "volviendo") return;
            c.estado = "volviendo";
            this.cand = this.cand === c ? null : this.cand;
            if (!rapido) {
                sonar("no");
                await this.tw({ targets: c.cont, rotation: 0.22, duration: 90, yoyo: true, repeat: 2 });
                await sleep(160);
            }
            if (this.vivo(c.cont)) {
                c.cont.setDepth(h.base + 0.1);
                await this.tw({ targets: c.cont, x: h.x, y: h.y - h.info.alto * 0.4, scaleX: 0.3, scaleY: 0.3, alpha: 0.1, rotation: 0, duration: rapido ? 220 : 380, ease: "Cubic.easeIn" });
                this.quitarObjeto(c);
            }
            h.cand = null;
            await this.cerrar(h);
            this.marcarVisto(h);
        }

        polvo(h) {
            for (var i = 0; i < 6; i++) {
                var e = this.img("glow", h.x + azar(-30, 30), h.y - h.info.alto * 0.4).setDepth(PRO.fx).setTint(0xfff3d0).setScale(0.4).setAlpha(0.7);
                this.tw({ targets: e, y: e.y - azar(40, 90), x: e.x + azar(-50, 50), scale: azar(0.8, 1.3), alpha: 0, duration: 800, onComplete: function (o) { return function () { o.destroy(); }; }(e) });
            }
        }

        // ---------------------------------------------------------------- entrada: dedo, ratón y teclado
        hit(m) {
            var c = this.cand;
            if (c && (c.estado === "flota")) {
                if (Math.hypot(m.x - c.cont.x, m.y - c.cont.y) < D_CAND * 0.62 + 18) return { tipo: "cand", c: c };
            }
            var mejor = null, md = 1e9;
            this.escs.forEach(function (h) {
                if (h.estado === "hecho") return;
                var w = h.info.ancho * HS / 2 + 14, top = h.y - h.info.alto * HS - 12;
                if (m.x > h.x - w && m.x < h.x + w && m.y > top && m.y < h.y + 14) { var d = Math.abs(m.x - h.x); if (d < md) { md = d; mejor = h; } }
            });
            return mejor ? { tipo: "esc", h: mejor } : null;
        }
        bajar(p) {
            if (!this.entradaOn) return;
            if (this.scale && this.scale.updateBounds) this.scale.updateBounds();
            var m = this.aMundo(p.x, p.y), h = this.hit(m);
            R.registrarActividad(this.ayudaEst);
            this.arr = { t0: Date.now(), x0: m.x, y0: m.y, x: m.x, y: m.y, hit: h, mov: false };
            if (h && h.tipo === "cand") { var c = h.c; this.arr.dx = c.cont.x - m.x; this.arr.dy = c.cont.y - m.y; c.estado = "arrastra"; c.cont.setDepth(PRO.arrastre); sonar("agarra"); }
        }
        mover(p) {
            var a = this.arr;
            if (!a || !this.entradaOn) return;
            var m = this.aMundo(p.x, p.y);
            a.x = m.x; a.y = m.y;
            if (Math.hypot(m.x - a.x0, m.y - a.y0) > 14) a.mov = true;
            if (a.hit && a.hit.tipo === "cand" && a.mov) { var c = a.hit.c; c.cont.setPosition(clamp(m.x + a.dx, 40, W - 40), clamp(m.y + a.dy, 40, H - 40)); c.x = c.cont.x; c.y = c.cont.y; }
        }
        subir(p) {
            var a = this.arr;
            this.arr = null;
            if (!a || !this.entradaOn) return;
            var m = this.aMundo(p.x, p.y);
            a.x = m.x; a.y = m.y;
            if (a.hit && a.hit.tipo === "cand") {
                var c = a.hit.c;
                // soltado sobre el estante (o un toque suave): se prueba; en otro sitio vuelve a flotar sobre el escondite
                var sobreEstante = this.panelBox && c.cont.y < this.panelBox.y1 + 40 && c.cont.x > this.panelBox.x0 - 60 && c.cont.x < this.panelBox.x1 + 60;
                if (!a.mov || sobreEstante) this.intentar(c);
                else this.volverAFlotar(c);
            } else if (a.hit && a.hit.tipo === "esc" && !a.mov) {
                var h = a.hit.h;
                if (h.estado === "cerrado") this.abrir(h);
                else if (h.estado === "abierto" && h.cand) this.rechazarCandidato(h, true);
            }
        }
        volverAFlotar(c) {
            c.estado = "flota";
            c.cont.setDepth(PRO.cand);
            this.tw({ targets: c.cont, x: c.bx, y: c.by, duration: 300, ease: "Back.easeOut" });
        }
        teclado() {
            var self = this;
            this.onKey = function (ev) {
                if (!self.entradaOn) return;
                var n = self.escs.length;
                if (ev.key === "ArrowRight" || ev.key === "ArrowLeft") { if (!n) return; self.foco = ((self.foco < 0 ? (ev.key === "ArrowRight" ? -1 : 0) : self.foco) + (ev.key === "ArrowRight" ? 1 : -1) + n) % n; ev.preventDefault(); return; }
                if (ev.key === "Enter" || ev.key === " ") {
                    ev.preventDefault();
                    var c = self.cand;
                    if (c && c.estado === "flota") { self.intentar(c); return; }
                    var h = self.escs[self.foco];
                    if (h && h.estado === "cerrado") self.abrir(h);
                }
            };
            this.kd = function (ev) { self.onKey(ev); };
            document.addEventListener("keydown", this.kd);
            this.events.once("shutdown", function () { document.removeEventListener("keydown", self.kd); });
        }

        // ---------------------------------------------------------------- ¿es el que faltaba?
        pendientes() { return this.escs.filter(function (h) { return h.rol === "faltante" && !h.hecho; }); }

        async intentar(c) {
            if (!c || c.estado === "volviendo" || c.estado === "volando" || c.estado === "encaja") return;
            var self = this, h = c.h, ev = R.evaluar(this.ronda, c.id);
            if (!ev.ok) {
                this.errores++;
                R.registrarIntento(this.ayudaEst, false);
                emitir("error", { id: c.id, i: h.i, errores: this.errores });
                this.rechazarCandidato(h, false);
                return;
            }
            c.estado = "volando";
            R.registrarIntento(this.ayudaEst, true);
            h.hecho = true; h.cand = null;
            this.cand = this.cand === c ? null : this.cand;
            var ho = this.huecosObj[ev.hueco], hx = ho.x, hy = ho.y;
            c.cont.setDepth(PRO.arrastre);
            sonar("vuela");
            var p = { u: 0 }, x0 = c.cont.x, y0 = c.cont.y, s0 = c.cont.scaleX;
            await this.tw({ targets: p, u: 1, duration: 620, ease: "Sine.easeInOut", onUpdate: function () {
                var u = p.u, sc = s0 + (D_OBRA / D_CAND - s0) * u;
                if (!self.vivo(c.cont)) return;
                c.cont.setPosition(x0 + (hx - x0) * u, y0 + (hy - y0) * u - Math.sin(u * Math.PI) * 110).setScale(sc);
            } });
            if (!this.vivo(c.cont)) return;
            c.estado = "encaja";
            c.cont.setPosition(hx, hy).setScale(D_OBRA / D_CAND).setDepth(PRO.obra);
            // el objeto ya vive otra vez en su hueco
            var o = this.crearObjeto(c.id, hx, hy, D_OBRA, PRO.obra); o.fase = c.fase;
            o.cont.setScale(D_OBRA / D_CAND * 0.001);
            this.quitarObjeto(c);
            o.aura.setTint(0x7dff9a).setAlpha(0.5);
            this.objs.push(o); ho.obj = o; ho.lleno = true;
            this.tw({ targets: o.cont, scaleX: 1, scaleY: 1, duration: 260, ease: "Back.easeOut" });
            sonar("encaja");
            this.chispas(hx, hy, 0x7dff9a, 1.1, 10); this.chispas(hx, hy, 0xfff3a8, 0.9, 8);
            if (ho.signo) { var sg = ho.signo; ho.signo = null; this.tw({ targets: sg, scale: 1.8, alpha: 0, duration: 380, onComplete: function () { if (sg.scene) sg.destroy(); } }); }
            ho.peana.setAlpha(1);
            this.historial.push(c.id);
            await this.cerrarTrasAcierto(h);
            var quedan = this.pendientes().length;
            emitir("acierto", { id: c.id, quedan: quedan, total: this.ronda.faltantes.length, i: h.i, errores: this.errores });
        }
        async cerrarTrasAcierto(h) { h.hecho = true; this.gestoCerrar(h).then(function () { h.estado = "hecho"; }); await sleep(120); }

        // ---------------------------------------------------------------- ayuda: el escondite tiembla (nunca resuelve solo)
        agitar(h, nivel) {
            var self = this, f = h.fronts[0];
            sonar("pista");
            if (!f) return;
            var bx = f.x;
            this.tw({ targets: h.fronts, x: bx + 9, duration: 70, yoyo: true, repeat: 5 });
            this.chispas(h.x, h.y - h.info.alto * HS * 0.6, 0xfff3a8, 1, 8);
            if (nivel >= 2 && h.cand && h.cand.estado === "flota") {
                h.cand.aura.setTint(0xfff3a8).setAlpha(0.9);
                this.tw({ targets: h.cand.aura, alpha: 0.25, duration: 1400 });
            }
            void self;
        }

        chispas(x, y, color, k, n) {
            var s = k || 1;
            for (var i = 0; i < (n || 8); i++) {
                var a = i / (n || 8) * Math.PI * 2 + azar(-0.2, 0.2), d = azar(50, 100) * s;
                var e = this.img("sparkle", x, y).setDepth(PRO.fx).setBlendMode(Phaser.BlendModes.ADD).setTint(color || 0xffffff).setScale(0.2).setAlpha(1);
                this.tw({ targets: e, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, scale: azar(0.25, 0.45) * s, alpha: 0, duration: azar(420, 700), onComplete: function (o) { return function () { o.destroy(); }; }(e) });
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
                this.tw({ targets: e, x: cx + Math.cos(a) * d, y: y + Math.sin(a) * d + 50, scale: azar(0.2, 0.5), alpha: 0, duration: azar(800, 1300), ease: "Quad.easeOut", onComplete: function (o) { return function () { o.destroy(); }; }(e) });
            }
        }

        // ---------------------------------------------------------------- cierres
        /** Los objetos del estante celebran; aparecen las estrellas de la ronda (1 a 3) y estallan fuegos de luz. */
        async celebrarRonda(estrellas) {
            var self = this;
            this.entradaOn = false; this.arr = null;
            sonar("rondaLista");
            this.objs.forEach(function (o, i) {
                o.hop = 0; o.aura.setTint(0x7dff9a).setAlpha(0.35);
                setTimeout(function () { if (self.vivo(o.cont)) self.chispas(o.x, o.y, COLORES[i % COLORES.length], 0.9, 8); }, 100 + i * 120);
            });
            for (var i = 0; i < 2; i++) this.fuego(azar(300, 1300), azar(150, 340));
            var n = Math.max(1, Math.min(3, estrellas || 3)), es = [];
            for (var q = 0; q < 3; q++) {
                var s = this.img(q < n ? "estrellaDorada" : "estrellaVacia", 800 + (q - 1) * 130, 478).setDepth(PRO.fx + 2).setScale(0).setAlpha(0);
                es.push(s); this.extras.push(s);
                this.tw({ targets: s, scale: 1.25, alpha: 1, duration: 420, delay: 300 + q * 260, ease: "Back.easeOut" });
                if (q < n) { (function (sq, d) { setTimeout(function () { if (self.vivo(sq)) { sonar("estrella"); self.chispas(sq.x, sq.y, 0xffe27a, 0.9, 8); } }, d); })(s, 420 + q * 260); }
            }
            await sleep(2300);
        }

        async despejar() {
            var self = this;
            var todo = [].concat(this.objs.map(function (o) { return o.cont; }), this.extras);
            this.escs.forEach(function (h) { todo.push(h.a, h.ojo); h.fronts.forEach(function (f) { todo.push(f); }); if (h.cand) todo.push(h.cand.cont); });
            await Promise.all(todo.map(function (g) { return self.vivo(g) ? self.tw({ targets: g, alpha: 0, duration: 450 }) : null; }));
        }

        limpiarRonda() {
            var self = this;
            this.objs.forEach(function (o) { self.quitarObjeto(o); });
            this.objs = [];
            this.escs.forEach(function (h) {
                [h.a, h.ojo].concat(h.fronts).forEach(function (g) { if (g && g.scene) g.destroy(); });
                if (h.cand) self.quitarObjeto(h.cand);
            });
            this.escs = [];
            this.extras.forEach(function (g) { if (g && g.scene) g.destroy(); });
            this.extras = [];
            Object.keys(this.huecosObj || {}).forEach(function (q) { var ho = self.huecosObj[q]; [ho.peana, ho.signo].forEach(function (g) { if (g && g.scene) g.destroy(); }); });
            this.huecosObj = {}; this.cand = null; this.arr = null; this.foco = -1; this.panelBox = null;
            this.reloj = null; if (this.txtBarra) this.txtBarra.setVisible(false); if (this.gBarra) this.gBarra.clear(); if (this.gAyuda) this.gAyuda.clear();
            if (this.velo) this.velo.setAlpha(0).setFillStyle(0x000000, 1);
        }

        /** Cierre «Galería de los recuerdos»: los objetos encontrados giran en una repisa dorada, entre fuegos de luz. */
        async galeria() {
            var self = this;
            this.entradaOn = false; this.arr = null;
            await this.despejar();
            this.limpiarRonda();
            var gal = this.img("galeria", 600, 330).setDepth(PRO.panel + 1).setAlpha(0).setScale(0.7);
            this.finalItems = [gal];
            await this.tw({ targets: gal, alpha: 1, scale: 0.78, duration: 700, ease: "Back.easeOut" });
            var ids = this.historial.slice(), n = ids.length, fila1 = Math.ceil(n / 2), filas = n > 4 ? [ids.slice(0, fila1), ids.slice(fila1)] : [ids];
            this.finalObjs = [];
            filas.forEach(function (fila, fi) {
                var yb = 330 - 310 * 0.78 + (fi === 0 ? 190 : 480) * 0.78, y = yb - 78, sp = Math.min(190, 860 / Math.max(1, fila.length));
                if (filas.length === 1) { yb = 330 - 310 * 0.78 + 480 * 0.78; y = yb - 78; }
                fila.forEach(function (id, i) {
                    var x = 600 + (i - (fila.length - 1) / 2) * sp;
                    var aura = self.img("glow", x, y).setDepth(PRO.panel + 2).setBlendMode(Phaser.BlendModes.ADD).setTint(COLORES[(i + fi * 3) % 5]).setDisplaySize(260, 260).setAlpha(0);
                    var obj = self.img("o_" + id, x, y).setDepth(PRO.panel + 3).setDisplaySize(124, 124).setAlpha(0);
                    self.finalItems.push(aura, obj);
                    var it = { aura: aura, obj: obj, x: x, y: y, f: azar(0, 6), idx: self.finalObjs.length };
                    self.finalObjs.push(it);
                    self.tw({ targets: obj, alpha: 1, duration: 420, delay: 160 * it.idx });
                    self.tw({ targets: aura, alpha: 0.5, duration: 600, delay: 160 * it.idx });
                });
            });
            this.finalOn = true; this.fuegosOn = true;
            sonar("final");
            (function lanzar() { if (!self.fuegosOn || !self.scene) return; self.fuego(azar(150, 1450), azar(130, 300)); setTimeout(lanzar, azar(420, 820)); })();
            await sleep(1500 + 160 * n);
        }
        pararFuegos() { this.fuegosOn = false; }

        /** La insignia del nivel aparece entre destellos, con su nombre debajo. */
        async insignia(nivel, nombre) {
            var clave = "insignia_" + nivel;
            var im = this.img(clave, 1320, 290).setDepth(PRO.fx + 2).setScale(0.05).setAlpha(0);
            var halo = this.img("glow", 1320, 290).setDepth(PRO.fx + 1).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffd43b).setScale(0.2).setAlpha(0);
            var tx = this.add.text(1320, 430, nombre || "", { fontFamily: "Fredoka, Arial Rounded MT Bold, Arial", fontSize: "32px", fontStyle: "700", color: "#fff3bf", stroke: "#1b1030", strokeThickness: 8, align: "center", wordWrap: { width: 440 } }).setOrigin(0.5, 0).setDepth(PRO.fx + 3).setAlpha(0);
            this.halo = halo;
            sonar("medalla");
            this.tw({ targets: halo, scale: 3.4, alpha: 0.7, duration: 700 });
            this.tw({ targets: tx, alpha: 1, duration: 600, delay: 400 });
            await this.tw({ targets: im, scale: 0.8, alpha: 1, duration: 700, ease: "Back.easeOut" });
            this.chispas(1320, 290, 0xffd43b, 1.4, 12);
            this.insigniaIm = im;
        }

        // ---------------------------------------------------------------- bucle
        update(tiempo, delta) {
            if (this.pausado) return;
            var dtMs = Math.min(50, delta || 16), dt = dtMs / 1000;
            this.t += dt;
            var t = this.t, self = this;
            this.dibujarBarra();

            // objetos del estante: respiran; los que celebran saltan
            this.objs.forEach(function (o) {
                var salto = 0;
                if (o.hop >= 0) { o.hop += dt; salto = -Math.abs(Math.sin(o.hop * 9)) * 22 * Math.max(0, 1 - o.hop / 1.1); if (o.hop > 1.1) o.hop = -1; }
                o.cont.y = o.by + Math.sin(t * 1.8 + o.fase) * 4 + salto;
                if (o.hop < 0) o.cont.setScale(1 + 0.035 * Math.sin(t * 2.1 + o.fase));
                if (o.aura.alpha > 0.16 && o.hop < 0) o.aura.setAlpha(Math.max(0.14, o.aura.alpha - dt * 0.5));
            });
            // el que flota sobre su escondite
            if (this.cand && this.cand.estado === "flota") {
                var c = this.cand;
                c.cont.y = c.by + Math.sin(t * 2.6) * 7; c.cont.rotation = 0.06 * Math.sin(t * 2);
                c.cont.setScale(1 + 0.03 * Math.sin(t * 3));
            }
            // «?» que pulsan
            Object.keys(this.huecosObj || {}).forEach(function (q) {
                var ho = self.huecosObj[q];
                if (ho.signo && ho.signo.scene && ho.signo.alpha >= 0.99) { ho.signo.y = ho.y + Math.sin(t * 2.2 + ho.i) * 6; ho.signo.setScale(0.95 + 0.06 * Math.sin(t * 3.2 + ho.i)); }
            });
            // escondites: pequeño balanceo
            this.escs.forEach(function (h) {
                if (h.estado === "cerrado" || h.estado === "hecho") { var m = 0.012 * Math.sin(t * 1.3 + h.i * 1.7); h.a.setRotation(m * 0.4); }
            });
            this.dibujarAyuda();

            // ayuda: el escondite que guarda un faltante tiembla si el niño se detiene o falla varias veces
            if (this.entradaOn && this.ayudaAuto && this.ronda) {
                var pend = this.pendientes().map(function (h) { return h.i; });
                var info = R.ayuda(this.ayudaEst, dtMs, pend);
                if (info.dar) {
                    this.ayudasDadas++;
                    var hh = this.escs[info.objetivo];
                    R.ayudaDada(this.ayudaEst);
                    if (hh && hh.estado === "cerrado") this.agitar(hh, info.nivel);
                    else if (hh && hh.cand) this.agitar(hh, 2);
                    emitir("ayuda", { motivo: info.motivo, objetivo: info.objetivo, nivel: info.nivel, n: this.ayudasDadas });
                }
            }

            this.animarVivo(dt, t);
            if (this.finalOn && this.finalObjs) this.finalObjs.forEach(function (j) {
                var b = Math.sin(t * 2 + j.f) * 4, giro = Math.cos(t * 1.5 + j.f);
                j.obj.y = j.y + b; j.aura.y = j.y + b; j.aura.setAlpha(0.42 + 0.16 * Math.sin(t * 2.6 + j.f));
                j.obj.scaleX = (124 / 256) * (Math.abs(giro) < 0.12 ? 0.12 * Math.sign(giro || 1) : giro); j.obj.scaleY = 124 / 256;
            });
            if (this.halo && this.halo.active) this.halo.rotation += dt * 0.4;
            if (this.insigniaIm && this.insigniaIm.active) this.insigniaIm.setScale(0.8 + 0.025 * Math.sin(t * 2.2));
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

        /** Anillo del escondite enfocado con el teclado y marca de lo que flota listo para llevar. */
        dibujarAyuda() {
            var g = this.gAyuda;
            g.clear();
            if (!this.entradaOn) return;
            var h = this.escs[this.foco];
            if (h && h.estado === "cerrado") {
                g.lineStyle(8, 0xfff3a8, 0.9); g.strokeRoundedRect(h.x - h.info.ancho * HS / 2 - 8, h.y - h.info.alto * HS - 8, h.info.ancho * HS + 16, h.info.alto * HS + 16, 22);
            }
            var c = this.cand;
            if (c && c.estado === "flota" && this.panelBox) {
                var p = 0.5 + 0.5 * Math.sin(this.t * 4);
                g.lineStyle(5, 0xfff3a8, 0.25 + 0.3 * p); g.strokeRoundedRect(this.panelBox.x0 + 6, this.panelBox.y0 + 6, this.panelBox.x1 - this.panelBox.x0 - 12, this.panelBox.y1 - this.panelBox.y0 - 12, 32);
            }
        }

        animarVivo(dt, t) {
            var self = this;
            this.nubes.forEach(function (n) { n.im.x += n.v * dt; if (n.im.x > 1800) n.im.x = -260; });
            this.vivos.forEach(function (v) {
                v.f += dt * v.v * 3;
                if (S.tema === "jardin") { v.x += Math.cos(v.f * 0.7) * 40 * dt; v.y += Math.sin(v.f * 1.1) * 26 * dt; if (v.x > 1560) v.x = 40; if (v.x < 30) v.x = 1560; v.y = clamp(v.y, 520, 860); v.im.setPosition(v.x, v.y).setScale(0.8 + 0.3 * Math.abs(Math.sin(v.f * 4)), 0.8).setRotation(0.2 * Math.sin(v.f)); }
                else { v.x += v.v * dt; if (v.x > 1760) v.x = -160; v.im.setPosition(v.x, v.y + Math.sin(v.f) * 12).setScale(v.im.scaleX < 0 ? -0.7 : 0.7, 0.6 + 0.2 * Math.sin(v.f * 5)); }
            });
            if (this.olas) this.olas.forEach(function (o) { o.im.x = o.x + Math.sin(t * 0.8 + o.f) * 40; o.im.y = o.y + Math.sin(t * 1.4 + o.f) * 4; o.im.setAlpha(0.5 + 0.25 * Math.sin(t * 1.1 + o.f)); });
            if (this.sol) this.sol.setAlpha(0.3 + 0.06 * Math.sin(t * 1.7));
            if (this.haz) this.haz.setAlpha(0.17 + 0.05 * Math.sin(t * 1.3));
            this.motas.forEach(function (m) {
                m.im.setAlpha(0.16 + 0.16 * Math.sin(t * 1.3 + m.f));
                m.im.x += m.vx * dt; m.im.y += m.vy * dt;
                if (m.im.y < 140) m.im.y = 800; if (m.im.y > 820) m.im.y = 150; if (m.im.x < 60) m.im.x = 920; if (m.im.x > 940) m.im.x = 70;
            });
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
            S.tema = e.tema || ["jardin", "desvan", "playa"][S.esc] || "jardin";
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
            });
        },
        listo: function () { return !!escena; },
        al: function (n, fn) { cb[n] = fn; },
        configurar: function (nivel) { if (escena) escena.configurarNivel(nivel); else S.params = R.parametrosNivel(S.cfg, nivel); },
        reacomodar: function () { if (juego) { juego.scale.refresh(); juego.scale.updateBounds(); if (escena) escena.reacomodar(); } },
        entrada: function (on) {
            if (!escena) return;
            escena.entradaOn = !!on;
            if (on) { if (escena.scale) escena.scale.updateBounds(); escena.ayudaEst = R.crearEstadoAyuda(S.params); }
            else { escena.arr = null; escena.foco = -1; }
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
        pendientes: function () { return escena ? escena.pendientes().map(function (h) { return { i: h.i, id: h.contenido }; }) : []; },
        galeria: conEscena(function () { return escena.galeria(); }),
        pararFuegos: function () { if (escena) escena.pararFuegos(); },
        insignia: conEscena(function (nivel, nombre) { return escena.insignia(nivel, nombre); }),
        // demo: la mano abre un escondite y lleva lo que sale hasta su hueco (la demo bloquea el dedo; esto salta el bloqueo)
        demoAbrir: conEscena(function (i) { var h = escena.escs[i]; return h ? escena.abrir(h, "demo") : Promise.resolve(false); }),
        demoRechazar: conEscena(function (i) { var h = escena.escs[i]; return h && h.cand ? escena.rechazarCandidato(h, false) : Promise.resolve(); }),
        demoLlevar: conEscena(function (i) { var h = escena.escs[i]; return h && h.cand ? escena.intentar(h.cand) : Promise.resolve(); }),
        /** Coordenadas de pantalla: esc:<i> (centro del escondite) | cand:<i> (lo que flota) | hueco:<i> (hueco del estante). */
        puntoDe: function (id) {
            if (!escena) return null;
            var m = String(id).split(":"), i = Number(m[1]);
            if (m[0] === "esc") { var h = escena.escs[i]; return h ? aPantalla(h.x, h.y - h.info.alto * HS * 0.5) : null; }
            if (m[0] === "cand") { var hh = escena.escs[i]; return hh && hh.cand && hh.cand.cont ? aPantalla(hh.cand.cont.x, hh.cand.cont.y) : (hh ? aPantalla(hh.x, hh.y - hh.info.alto * HS - 100) : null); }
            if (m[0] === "hueco") { var ho = escena.huecosObj[i]; return ho ? aPantalla(ho.x, ho.y) : null; }
            return null;
        },
        aPantalla: aPantalla,
        probar: {
            escena: function () { return escena; },
            abrir: function (i) { var h = escena && escena.escs[i]; return h ? escena.abrir(h) : Promise.resolve(false); },
            llevar: function (i) { var h = escena && escena.escs[i]; return h && h.cand ? escena.intentar(h.cand) : Promise.resolve(); },
            info: function () {
                var e = escena;
                return {
                    entradaOn: e.entradaOn, k: +e.k.toFixed(3), errores: e.errores, historial: e.historial.slice(),
                    objs: e.objs.map(function (o) { return { id: o.id, x: Math.round(o.x), y: Math.round(o.y) }; }),
                    escs: e.escs.map(function (h) { return { i: h.i, tipo: h.tipo, estado: h.estado, rol: h.rol, contenido: h.contenido, visto: h.visto, x: Math.round(h.x), y: Math.round(h.y) }; }),
                    huecos: Object.keys(e.huecosObj).map(function (q) { var ho = e.huecosObj[q]; return { i: ho.i, id: ho.id, lleno: ho.lleno, signo: !!ho.signo }; })
                };
            }
        }
    };
    global.EscenaEscondite = API;
})(window);
