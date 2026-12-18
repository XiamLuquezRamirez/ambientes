/**
 * EscenaMago — «¿Qué Objeto Desapareció?» (Phaser 4, mundo de diseño 1600 × 900 encajado en cualquier pantalla horizontal).
 *
 * Un escenario de magia (gran teatro, carpa de circo o azotea de la noche mágica). Los objetos salen de la chistera del mago y se posan en
 * sus pedestales mientras corre la barra de observación. Luego una capa, una nube de humo o un apagón lo tapan todo: al volver la luz
 * unos objetos ya no están y en su lugar queda un «?». Del truco del mago llegan objetos en movimiento y el niño toca los que faltaban:
 *   chistera → el mago los lanza en arco y se pasean por el suelo del escenario · globos → suben atados a globos ·
 *   lluvia → bajan colgados de paracaídas.
 * Unos son los que desaparecieron; otros sobran (siguen en el escenario, «presente», o nunca estuvieron, «ajeno»). Tocar uno que sobra no
 * castiga: se sacude y, si seguía en el escenario, su gemelo se ilumina con una palomita. El acertado vuela a su hueco y vuelve a su pedestal.
 * La escena anima y avisa; no decide el flujo ni habla (reglas.js / script.js).
 *
 *   configurar(nivel) · prepararRonda(ronda) · mostrarObras(ronda, ms) · ocultar(truco) · entrada(on)
 *   celebrarRonda(estrellas) · despejar() · limpiarRonda() · galeria() · insignia(nivel, nombre) · pararFuegos()
 * Eventos (al): error {id, motivo, errores}, acierto {id, quedan, total, errores}, ayuda {motivo, objetivo, nivel, n}.
 * Cada animación que espera script.js devuelve una Promise con respaldo por tiempo (con la pestaña oculta los tweens no corren).
 */
(function (global) {
    "use strict";

    var Phaser = global.Phaser, G = global.GraficosMago, R = global.ReglasMago;
    var W = 1600, H = 900;
    var PRO = { fondo: 0, vivo: 3, suelo: 6, ped: 7, obra: 8, hat: 28, cand: 30, hatF: 31, arrastre: 40, velo: 59, tapa: 60, hud: 70, fx: 75, texto: 78, negro: 100 };
    var COLORES = [0xff6b6b, 0xffd43b, 0x51cf66, 0x4dabf7, 0xcc5de8, 0xff922b, 0xffffff];
    var TINTES_GLOBO = [0xff5a6e, 0xffc93c, 0x4cc9f0, 0x7bd96b, 0xb26bff, 0xff8fc7];
    var D_OBRA = 150, D_CAND = 140, HAT_Y = 792, HAT_ESC = 0.8, PED_DY = 88, PED_ESC = 0.74, LANE_Y = 770;

    var cb = {};
    var S = { cfg: null, juego: {}, idx: 0, params: null, tema: "teatro" };
    var juego = null, escena = null, el = null, espera = null;

    function emitir(n, d) { if (cb[n]) { try { cb[n](d); } catch (e) { console.error("[Mago] evento " + n, e); } } }
    function sonar(n, a) { var s = global.SonidosMago; if (s && typeof s[n] === "function") { try { s[n](a); } catch (e) { /* sin audio */ } } }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function azar(a, b) { return a + Math.random() * (b - a); }
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function lerp(a, b, t) { return a + (b - a) * t; }

    class Escena extends Phaser.Scene {
        constructor() { super({ key: "mago" }); }

        create() {
            escena = this;
            var self = this;
            G.claves(S.tema).forEach(function (k) { if (!self.textures.exists(k)) self.textures.addCanvas(k, G.lienzo(k, { tema: S.tema })); });
            this.t = 0; this.k = 1; this.pausado = false;
            this.ronda = null; this.objs = []; this.cands = []; this.extras = []; this.huecos = []; this.peds = {}; this.hechos = [];
            this.entradaOn = false; this.ayudaAuto = true; this.ayudasDadas = 0; this.errores = 0; this.fallos = 0; this.cuenta = 0;
            this.foco = null; this.fotos = []; this.reloj = null; this.ayudaEst = R.crearEstadoAyuda(S.params);
            this.motas = []; this.haces = []; this.luciernagas = []; this.fuegosOn = false; this.confeti = [];
            this.cameras.main.setBackgroundColor("#0a0710");
            this.reacomodar();
            this.scale.on("resize", function () { self.reacomodar(); });
            this.armarFondo(); this.armarVivo(); this.armarHud();
            this.input.on("pointerdown", function (p) { self.bajar(p); });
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
        /** Recorre un arco de 0 a 1 (para lanzar objetos): llama a f(u) en cada paso y siempre termina con f(1). */
        arco(ms, f, delay) {
            var o = { u: 0 };
            return this.tw({ targets: o, u: 1, duration: ms, delay: delay || 0, ease: "Sine.easeInOut", onUpdate: function () { f(o.u); } }).then(function () { f(1); });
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

        claveObj(id, hex) {
            var k = "ob_" + id + "_" + String(hex).replace("#", "");
            if (!this.textures.exists(k)) this.textures.addCanvas(k, G.objeto(id, hex));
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
        armarFondo() { this.add.image(G.OX, G.OY, "fondo").setOrigin(0, 0).setDepth(PRO.fondo); }

        armarVivo() {
            var tema = S.tema, i, self = this;
            function mota(tint, x0, x1, y0, y1, n, vy) {
                for (i = 0; i < n; i++) self.motas.push({ im: self.img("mota", azar(x0, x1), azar(y0, y1)).setDepth(PRO.vivo + 1).setBlendMode(Phaser.BlendModes.ADD).setTint(tint).setScale(azar(0.4, 1)).setAlpha(0.2), vx: azar(-6, 8), vy: vy ? azar(vy[0], vy[1]) : azar(-8, 3), f: azar(0, 6), x0: x0, x1: x1, y0: y0, y1: y1 });
            }
            function haz(x, tint, a, f) { self.haces.push({ im: self.img("haz", x, -60).setOrigin(0.5, 0).setDepth(PRO.vivo).setBlendMode(Phaser.BlendModes.ADD).setTint(tint).setScale(1.05, 1.05).setAlpha(a), f: f, a: a, x: x }); }
            if (tema === "teatro") { haz(360, 0xfff0b8, 0.2, 0); haz(800, 0xffffff, 0.24, 2); haz(1240, 0xfff0b8, 0.2, 4); mota(0xfff1c9, 240, 1500, 140, 700, 34); }
            else if (tema === "carpa") { haz(520, 0xffe6a8, 0.22, 1); haz(1080, 0xffd0e0, 0.2, 3); mota(0xffe9b0, 160, 1440, 140, 760, 30, [-10, -2]); }
            else {
                haz(800, 0xcfe6ff, 0.16, 0);
                for (i = 0; i < 18; i++) this.luciernagas.push({ im: this.img("luciernaga", azar(100, 1500), azar(300, 800)).setDepth(PRO.vivo + 1).setBlendMode(Phaser.BlendModes.ADD).setScale(azar(0.8, 1.5)).setAlpha(0.7), f: azar(0, 6), cx: azar(100, 1500), cy: azar(320, 800), r: azar(30, 90) });
                mota(0xbfe3ff, 120, 1480, 120, 700, 22);
            }
        }

        armarHud() {
            this.gBarra = this.add.graphics().setDepth(PRO.hud);
            this.gAyuda = this.add.graphics().setDepth(PRO.hud);
            this.txtBarra = this.add.text(800, 122, "", { fontFamily: "Fredoka, Arial Rounded MT Bold, Arial", fontSize: "30px", fontStyle: "700", color: "#fff3bf", stroke: "#1b1030", strokeThickness: 7 }).setOrigin(0.5).setDepth(PRO.texto).setVisible(false);
        }

        reaccionFondo(color, a) {
            if (!this.reac) return;
            this.reac.setFillStyle(color, 1).setAlpha(a || 0.16);
            this.tw({ targets: this.reac, alpha: 0, duration: 1600 });
        }

        // ---------------------------------------------------------------- objetos del escenario
        crearObjeto(id, hex, x, y, esc, prof) {
            var cont = this.add.container(x, y).setDepth((prof || PRO.obra) + y / 1000);
            var sombra = this.img("glow", 0, D_OBRA * 0.46).setTint(0x000000).setAlpha(0.22).setDisplaySize(D_OBRA * 0.9, D_OBRA * 0.18);
            var aura = this.img("glow", 0, 0).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setDisplaySize(D_OBRA * 2.0, D_OBRA * 2.0);
            var sp = this.img(this.claveObj(id, hex), 0, 0).setDisplaySize(D_OBRA, D_OBRA);
            cont.add([sombra, aura, sp]);
            return { id: id, hex: hex, cont: cont, sombra: sombra, aura: aura, sp: sp, bx: x, by: y, esc: esc || 1, fase: azar(0, 6), hop: -1, entrando: false, ver: 0 };
        }
        quitarObjeto(o) { if (o && o.cont && o.cont.scene) o.cont.destroy(); }
        objDe(id) { return this.objs.filter(function (q) { return q.id === id; })[0]; }
        puestoDe(id) { return this.ronda ? this.ronda.puestos.filter(function (p) { return p.id === id; })[0] : null; }
        sombreroXY() { var izq = !this.ronda || this.ronda.sombrero !== "der"; return { x: izq ? 170 : 1430, y: HAT_Y, boca: HAT_Y - 68 }; }

        crearSombrero() {
            var s = this.sombreroXY();
            this.hat = this.img("chistera", s.x, s.y).setDepth(PRO.hat).setScale(HAT_ESC);
            this.hatF = this.img("chisteraFrente", s.x, s.y).setDepth(PRO.hatF).setScale(HAT_ESC);
            this.extras.push(this.hat, this.hatF);
        }
        /** La chistera «traga» o «escupe»: un saltito. */
        sombreroBota() {
            if (!this.hat || !this.vivo(this.hat)) return;
            this.tw({ targets: [this.hat, this.hatF], scaleX: HAT_ESC * 1.1, scaleY: HAT_ESC * 0.9, duration: 90, yoyo: true });
        }

        // ---------------------------------------------------------------- ronda: observación
        configurarNivel(nivel) { S.params = R.parametrosNivel(S.cfg, nivel); this.ayudaEst = R.crearEstadoAyuda(S.params); }

        prepararRonda(r) {
            this.limpiarRonda();
            this.ronda = r;
            this.ayudaEst = R.crearEstadoAyuda(S.params); this.ayudasDadas = 0; this.errores = 0; this.fallos = 0; this.hechos = [];
            var self = this;
            r.obras.forEach(function (id) { self.claveObj(id, r.colores[id]); });
            r.cands.forEach(function (c) { self.claveObj(c.id, r.colores[c.id]); });
            this.crearSombrero();
            if (r.n) this.fotos.push(r.obras.map(function (id) { return { id: id, hex: r.colores[id] }; }));
        }

        /** Los objetos salen de la chistera (o suben por una trampilla), se posan en sus pedestales y se quedan «respirando» mientras corre la barra. */
        async mostrarObras(r, ms) {
            var self = this, s = this.sombreroXY();
            this.ronda = r;
            this.txtBarra.setText((S.cfg.textos || {}).barra || "").setVisible(true);
            r.puestos.forEach(function (p, i) {
                var x = p.x * W, y = p.y * H, d = 240 + 280 * i;
                var ped = self.img("pedestal", x, y + PED_DY).setDepth(PRO.ped + y / 1000).setScale(0);
                self.peds[p.id] = ped; self.extras.push(ped);
                var o = self.crearObjeto(p.id, r.colores[p.id], x, y, p.esc);
                o.fase = p.fase; o.hueco = i; o.entrando = true; o.aura.setTint(0xffe9a8).setAlpha(0.12);
                self.objs.push(o);
                if (r.entrada === "trampilla") {
                    o.cont.setPosition(x, y + 190).setScale(0.3).setAlpha(0);
                    self.tw({ targets: ped, scaleX: PED_ESC, scaleY: PED_ESC, duration: 320, delay: Math.max(0, d - 200), ease: "Back.easeOut" });
                    setTimeout(function () { if (self.vivo(o.cont)) { sonar("aparece"); self.chispas(x, y + PED_DY, 0xffe27a, 0.8, 7); } }, d);
                    self.tw({ targets: o.cont, y: y, scaleX: p.esc, scaleY: p.esc, alpha: 1, duration: 520, delay: d, ease: "Back.easeOut", onComplete: function () { o.entrando = false; } });
                } else {
                    o.cont.setPosition(s.x, s.boca).setScale(0.15).setDepth(PRO.hat + 0.5);
                    ped.setScale(PED_ESC * 0.4);
                    setTimeout(function () { if (self.vivo(o.cont)) { sonar("plop"); self.sombreroBota(); } }, d);
                    self.arco(820, function (u) {
                        if (!self.vivo(o.cont)) return;
                        o.cont.x = lerp(s.x, x, u); o.cont.y = lerp(s.boca, y, u) - 4 * 230 * u * (1 - u);
                        o.cont.setScale(lerp(0.15, p.esc, Math.min(1, u * 1.6)));
                        o.cont.setRotation(Math.sin(u * Math.PI * 2) * 0.35 * (1 - u));
                        if (u > 0.06) o.cont.setDepth(PRO.obra + 1);
                    }, d).then(function () {
                        if (!self.vivo(o.cont)) return;
                        o.entrando = false; sonar("encaja");
                        self.tw({ targets: ped, scaleX: PED_ESC, scaleY: PED_ESC, duration: 260, ease: "Back.easeOut" });
                        self.chispas(x, y + PED_DY - 10, 0xffe27a, 0.7, 6);
                    });
                }
            });
            this.reloj = { t0: Date.now(), ms: ms, seg: -1 };
            await sleep(ms);
            this.reloj = null;
            this.txtBarra.setVisible(false);
            this.gBarra.clear();
            this.objs.forEach(function (o) { o.entrando = false; });
        }

        // ---------------------------------------------------------------- el truco: todo tapado, algo desaparece
        /** Con la escena tapada: los objetos que se van hacen «puf» y dejan su hueco con «?». */
        desaparecer() {
            var self = this, r = this.ronda;
            sonar("abracadabra");
            r.faltan.forEach(function (id) {
                var o = self.objDe(id);
                if (!o) return;
                var x = o.bx, y = o.by;
                self.chispas(x, y, 0xe9d4ff, 1.2, 12);
                self.quitarObjeto(o);
                self.objs = self.objs.filter(function (q) { return q !== o; });
                var h = { id: id, x: x, y: y, esc: o.esc, im: self.img("hueco", x, y).setDepth(PRO.suelo + 2 + y / 1000).setScale(0.78 * o.esc), f: azar(0, 6), pulso: 0 };
                self.huecos.push(h); self.extras.push(h.im);
            });
        }

        async ocultar(tipo) {
            var self = this, ap = tipo || "luces", extra = [], i, r = this.ronda, tot = (r && r.ocultaMs) || 2600;
            this.reloj = null; this.txtBarra.setVisible(false); this.gBarra.clear();
            sonar("cubre", ap);
            if (ap === "capa") {
                var capa = this.img("capa", 800, -1400).setDepth(PRO.tapa).setScale(2.7).setRotation(-0.08); extra.push(capa);
                await this.tw({ targets: capa, y: 470, rotation: 0, duration: 620, ease: "Cubic.easeIn" });
                this.cameras.main.shake(160, 0.003);
                this.desaparecer();
                await this.tw({ targets: capa, rotation: 0.025, duration: 110, yoyo: true, repeat: Math.max(2, Math.round((tot - 1500) / 220)) });
                sonar("descubre", ap);
                await this.tw({ targets: capa, y: -1500, x: 820, rotation: 0.06, duration: 760, ease: "Cubic.easeOut" });
            } else if (ap === "humo") {
                var puffs = [], paleta = [0xffd6f0, 0xd6f0ff, 0xfff2b8, 0xe0d4ff, 0xd4ffe6];
                for (i = 0; i < 28; i++) {
                    var p = this.img("humo", azar(-100, 1700), azar(-60, 960)).setDepth(PRO.tapa).setTint(paleta[i % 5]).setScale(0.2).setAlpha(0);
                    puffs.push(p); extra.push(p);
                    this.tw({ targets: p, scale: azar(2.4, 3.8), alpha: 0.96, duration: 720, delay: i * 14, ease: "Cubic.easeOut" });
                }
                await sleep(840);
                this.desaparecer();
                for (i = 0; i < 12; i++) this.chispas(azar(200, 1400), azar(220, 700), COLORES[i % COLORES.length], 1.1, 6);
                await sleep(Math.max(400, tot - 1500));
                sonar("descubre", ap);
                await Promise.all(puffs.map(function (q, n) { return self.tw({ targets: q, alpha: 0, duration: 760, delay: n * 10 }); }));
            } else {
                this.velo.setFillStyle(0x03040c, 1);
                await this.tw({ targets: this.velo, alpha: 0.97, duration: 420 });
                // en la oscuridad se ven las chispas de la varita del mago
                for (i = 0; i < 14; i++) {
                    var ch = this.img("sparkle", azar(200, 1400), azar(180, 700)).setDepth(PRO.tapa + 1).setBlendMode(Phaser.BlendModes.ADD).setTint(COLORES[i % COLORES.length]).setScale(0).setAlpha(0.9); extra.push(ch);
                    this.tw({ targets: ch, scale: azar(0.3, 0.7), alpha: 0, duration: 900, delay: 100 + i * 70, ease: "Sine.easeOut" });
                }
                await sleep(380);
                this.desaparecer();
                await sleep(Math.max(420, tot - 1900));
                sonar("descubre", ap);
                await this.tw({ targets: this.velo, alpha: 0.35, duration: 120 });
                await this.tw({ targets: this.velo, alpha: 0.95, duration: 140 });
                await this.tw({ targets: this.velo, alpha: 0.2, duration: 160 });
                await this.tw({ targets: this.velo, alpha: 0.7, duration: 120 });
                await this.tw({ targets: this.velo, alpha: 0, duration: 420 });
                this.velo.setFillStyle(0x000000, 1);
            }
            extra.forEach(function (g) { self.quitar(g); });
            this.huecos.forEach(function (h) { self.chispas(h.x, h.y, 0xfff3a8, 0.9, 8); });
            this.sombreroBota();
            await this.iniciarSalida();
        }

        // ---------------------------------------------------------------- la salida: objetos en movimiento
        carrilX(cd, n) { return 330 + 940 * (cd.carril + 0.5) / n; }

        async iniciarSalida() {
            var self = this, r = this.ronda, n = r.cands.length;
            this.cands = r.cands.map(function (c, q) {
                var cont = self.add.container(-500, -500).setDepth(PRO.cand).setVisible(false);
                var sombra = self.img("glow", 0, D_CAND * 0.5).setTint(0x000000).setAlpha(0.22).setDisplaySize(D_CAND * 0.9, D_CAND * 0.18);
                var aura = self.img("glow", 0, 0).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setDisplaySize(D_CAND * 2.1, D_CAND * 2.1);
                var sp = self.img(self.claveObj(c.id, r.colores[c.id]), 0, 0).setDisplaySize(D_CAND, D_CAND);
                var tint = TINTES_GLOBO[(q + Math.floor(c.fase * 10)) % TINTES_GLOBO.length], ad = null, gr = null;
                if (r.salida === "globos") {
                    gr = self.add.graphics(); gr.lineStyle(4, 0xffffff, 0.85); gr.beginPath(); gr.moveTo(0, -90); gr.lineTo(-7, -76); gr.lineTo(7, -66); gr.lineTo(0, -56); gr.strokePath();
                    ad = self.img("globoTex", 0, -160).setTint(tint).setScale(0.95);
                    var br = self.img("brilloGlobo", 0, -160).setScale(0.95);
                    cont.add([sombra, aura, gr, ad, br, sp]);
                } else if (r.salida === "lluvia") {
                    gr = self.add.graphics(); gr.lineStyle(3, 0xffffff, 0.8); gr.beginPath(); gr.moveTo(-92, -108); gr.lineTo(-28, -50); gr.moveTo(0, -112); gr.lineTo(0, -62); gr.moveTo(92, -108); gr.lineTo(28, -50); gr.strokePath();
                    ad = self.img("paracaidas", 0, -168).setTint(tint).setScale(1.0);
                    cont.add([sombra, aura, gr, ad, sp]);
                } else cont.add([sombra, aura, sp]);
                return { id: c.id, tipo: c.tipo, carril: c.carril, fase: c.fase, v: c.v, cont: cont, aura: aura, sp: sp, ad: ad, n: n, q: q, t0: self.t + 0.25 + q * 0.85 + c.fase * 0.6, tapable: false, x: -500, y: -500, s: 1, esc: 1, latido: 0, t1: 0, shake: 0, resuelto: false };
            });
            this.cands.forEach(function (c) { self.extras.push(c.cont); });
            this.cuenta = this.cands.length;
            sonar("abracadabra");
            await sleep(700);
        }

        /** Posición, escala y si se puede tocar de un candidato en el tiempo t, según la salida de la ronda. */
        posCand(c, t) {
            var r = this.ronda, vel = (S.params && S.params.velocidad) || 1, te = t - c.t0;
            if (te < 0) return { vis: false };
            var s, x, y, rot = 0, tap = true;
            if (r.salida === "chistera") {
                var h = this.sombreroXY(), P = 6.4 / vel / c.v, u = (te / P) % 1, lx = this.carrilX(c, c.n), A = 0.17, B = 0.83;
                if (u < A) { var q = u / A; x = lerp(h.x, lx, q); y = lerp(h.boca, LANE_Y, q) - 4 * 270 * q * (1 - q); s = lerp(0.2, 1, Math.min(1, q * 1.5)); rot = Math.sin(q * 6.3) * 0.4 * (1 - q); tap = q > 0.45; }
                else if (u < B) { var w = (u - A) / (B - A); x = lx + Math.sin(w * 6.28 * 1.5 + c.fase * 6) * Math.min(70, 0.26 * 940 / c.n); y = LANE_Y - Math.abs(Math.sin(w * 6.28 * 3.5 + c.fase * 3)) * 40; s = 1; rot = Math.sin(w * 6.28 * 3.5) * 0.08; }
                else { var z = (u - B) / (1 - B); x = lerp(lx, h.x, z); y = lerp(LANE_Y, h.boca, z) - 4 * 230 * z * (1 - z); s = lerp(1, 0.2, Math.min(1, z * 1.4)); rot = -Math.sin(z * 6.3) * 0.4 * z; tap = z < 0.45; }
            } else {
                var L = 1250, vp = (r.salida === "globos" ? 105 : 92) * vel * c.v, d = (te * vp) % L, lx2 = this.carrilX(c, c.n);
                x = lx2 + Math.sin(te * 0.9 + c.fase * 6) * (r.salida === "globos" ? 46 : 58);
                y = r.salida === "globos" ? 1040 - d : -240 + d;
                s = 0.95; rot = Math.sin(te * 1.1 + c.fase * 5) * (r.salida === "globos" ? 0.06 : 0.12);
                tap = y > 20 && y < 900;
            }
            return { vis: true, x: x, y: y, s: s, rot: rot, tap: tap };
        }

        // ---------------------------------------------------------------- entrada: dedo, ratón y teclado
        hitCand(m) {
            var rb = (S.params && S.params.radio) || 100, mejor = null, md = 1e9, self = this;
            this.cands.forEach(function (c) {
                if (c.resuelto || !c.tapable || !self.vivo(c.cont)) return;
                var dd = Math.hypot(m.x - c.x, m.y - c.y), rr = rb * Math.max(0.8, c.esc);
                if (c.ad) { var d2 = Math.hypot(m.x - c.x, m.y - (c.y - 150 * c.esc)); if (d2 < rr * 0.85 && d2 < dd) dd = d2 * 0.9; }
                if (dd < rr && dd < md) { md = dd; mejor = c; }
            });
            return mejor;
        }

        bajar(p) {
            if (!this.entradaOn) return;
            if (this.scale && this.scale.updateBounds) this.scale.updateBounds();
            var m = this.aMundo(p.x, p.y);
            R.registrarActividad(this.ayudaEst);
            this.foco = null;
            var c = this.hitCand(m);
            if (c) this.elegir(c);
            else {
                var h = this.huecos.filter(function (q) { return Math.hypot(m.x - q.x, m.y - q.y) < 120; })[0];
                if (h) { sonar("pista"); h.pulso = 1.2; }
            }
        }

        /** El niño tocó un candidato (o lo hizo la demo): acierta si desapareció, si no se sacude sin castigo. */
        elegir(c) {
            if (!this.ronda || c.resuelto) return null;
            var ev = R.evaluarElegido(this.ronda, c.id, this.hechos);
            if (ev.ok) this.resolver(c); else if (ev.motivo !== "ya") this.fallar(c, ev.motivo);
            return ev;
        }

        fallar(c, motivo) {
            var self = this;
            this.fallos++; this.errores++;
            R.registrarError(this.ayudaEst);
            sonar("no");
            this.reaccionFondo(0xffa94d, 0.10);
            c.shake = 0.7;
            this.chispas(c.x, c.y, 0xffc9a0, 0.7, 6);
            if (motivo === "presente") {
                var o = this.objDe(c.id);
                if (o && this.vivo(o.cont)) {
                    o.ver = 1; o.aura.setTint(0x7dff9a).setAlpha(0.8); o.hop = 0;
                    var chk = this.img("palomita", o.cont.x + 62, o.cont.y - 70).setDepth(PRO.fx).setScale(0.1);
                    this.tw({ targets: chk, scale: 0.8, duration: 260, ease: "Back.easeOut" });
                    setTimeout(function () { self.tw({ targets: chk, alpha: 0, duration: 400 }).then(function () { self.quitar(chk); }); if (self.vivo(o.cont)) o.ver = 0; }, 1700);
                    this.extras.push(chk);
                }
            }
            emitir("error", { id: c.id, motivo: motivo, errores: this.fallos });
        }

        /** Acierto: el objeto vuela hasta su hueco, vuelve a su pedestal y se celebra. */
        resolver(c) {
            var self = this, r = this.ronda, h = this.huecos.filter(function (q) { return q.id === c.id; })[0], p = this.puestoDe(c.id);
            c.resuelto = true; this.hechos.push(c.id);
            R.registrarActividad(this.ayudaEst);
            var quedan = r.faltan.length - this.hechos.length;
            sonar("acierta");
            this.reaccionFondo(0x7dff9a, 0.14);
            if (c.ad) { this.chispas(c.x, c.y - 150, 0xffffff, 0.8, 8); this.tw({ targets: c.ad, alpha: 0, duration: 240 }); }
            var x0 = c.x, y0 = c.y, x1 = h ? h.x : p.x * W, y1 = h ? h.y : p.y * H, s0 = c.s || 1;
            c.cont.setDepth(PRO.arrastre); c.aura.setTint(0x7dff9a).setAlpha(0.8);
            this.arco(780, function (u) {
                if (!self.vivo(c.cont)) return;
                c.cont.x = lerp(x0, x1, u); c.cont.y = lerp(y0, y1, u) - 4 * 120 * u * (1 - u);
                c.cont.setScale(lerp(s0, p ? p.esc : 1, u)); c.cont.setRotation(Math.sin(u * 12.5) * 0.25 * (1 - u));
            }).then(function () {
                if (!self.vivo(c.cont)) return;
                var o = self.crearObjeto(c.id, r.colores[c.id], x1, y1, p ? p.esc : 1);
                o.fase = p ? p.fase : 0; o.hop = 0; o.cont.setScale(o.esc); o.aura.setTint(0x7dff9a).setAlpha(0.6);
                self.objs.push(o);
                self.quitar(c.cont);
                self.cands = self.cands.filter(function (q) { return q !== c; });
                if (h) { self.huecos = self.huecos.filter(function (q) { return q !== h; }); self.tw({ targets: h.im, alpha: 0, scale: 1.3, duration: 260 }).then(function () { self.quitar(h.im); }); }
                self.chispas(x1, y1, 0xfff3a8, 1.2, 12); sonar("estrella");
            });
            if (quedan === 0) this.retirarCands();
            emitir("acierto", { id: c.id, quedan: quedan, total: r.faltan.length, errores: this.fallos });
        }

        /** Terminada la ronda, los candidatos que sobran se van con un «puf». */
        retirarCands() {
            var self = this;
            this.cands.forEach(function (c) {
                if (c.resuelto) return;
                c.tapable = false; c.saliendo = true;
                self.chispas(c.x, c.y, 0xe9d4ff, 0.8, 8);
                self.tw({ targets: c.cont, alpha: 0, duration: 520 });
            });
        }

        pendientes() { var self = this; return this.ronda ? this.ronda.faltan.filter(function (id) { return self.hechos.indexOf(id) < 0; }) : []; }

        teclado() {
            var self = this, kb = this.input.keyboard;
            if (!kb) return;
            function mover(d) {
                if (!self.entradaOn) return;
                var lista = self.cands.filter(function (c) { return !c.resuelto && c.tapable; }).sort(function (a, b) { return a.x - b.x; });
                if (!lista.length) return;
                var i = self.foco ? lista.indexOf(self.foco) : -1;
                self.foco = lista[((i < 0 ? (d > 0 ? -1 : 0) : i) + d + lista.length) % lista.length];
                R.registrarActividad(self.ayudaEst);
            }
            kb.on("keydown-RIGHT", function () { mover(1); });
            kb.on("keydown-LEFT", function () { mover(-1); });
            kb.on("keydown-DOWN", function () { mover(1); });
            kb.on("keydown-UP", function () { mover(-1); });
            function actuar() { if (self.entradaOn && self.foco && !self.foco.resuelto) self.elegir(self.foco); }
            kb.on("keydown-ENTER", actuar);
            kb.on("keydown-SPACE", actuar);
        }

        // ---------------------------------------------------------------- efectos
        agitar(id, nivel) {
            var c = this.cands.filter(function (q) { return q.id === id && !q.resuelto; })[0];
            sonar("pista");
            if (c) { c.latido = nivel >= 2 ? 4 : 2.4; c.t1 = 0; }
            this.huecos.forEach(function (h) { h.pulso = 2.4; });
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
            this.entradaOn = false; this.foco = null;
            sonar("rondaLista");
            this.objs.forEach(function (o, i) {
                o.hop = 0; o.aura.setTint(0x7dff9a).setAlpha(0.35);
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
            var todo = [].concat(this.objs.map(function (o) { return o.cont; }), this.cands.map(function (p) { return p.cont; }), this.extras);
            await Promise.all(todo.map(function (g) { return self.vivo(g) ? self.tw({ targets: g, alpha: 0, duration: 450 }) : null; }));
        }

        limpiarRonda() {
            var self = this;
            this.objs.forEach(function (o) { self.quitarObjeto(o); });
            this.objs = [];
            this.cands.forEach(function (p) { self.quitar(p.cont); });
            this.cands = [];
            this.extras.forEach(function (g) { self.quitar(g); });
            this.extras = []; this.huecos = []; this.peds = {}; this.hat = null; this.hatF = null;
            this.foco = null; this.hechos = []; this.cuenta = 0;
            this.reloj = null; if (this.txtBarra) this.txtBarra.setVisible(false); if (this.gBarra) this.gBarra.clear(); if (this.gAyuda) this.gAyuda.clear();
            if (this.velo) { this.velo.setAlpha(0); this.velo.setFillStyle(0x000000, 1); }
        }

        /** Cierre «La gran función»: una chistera gigante lanza al aire todos los objetos de la partida, que se quedan flotando entre confeti y fuegos. */
        async galeria() {
            var self = this;
            this.entradaOn = false; this.foco = null;
            await this.despejar();
            this.limpiarRonda();
            var vistos = {}, lista = [];
            this.fotos.forEach(function (f) { f.forEach(function (q) { if (!vistos[q.id]) { vistos[q.id] = 1; lista.push(q); } }); });
            lista = lista.slice(0, 10);
            var hat = this.img("chistera", 800, 790).setDepth(PRO.hat).setScale(0).setAlpha(0), hatF = this.img("chisteraFrente", 800, 790).setDepth(PRO.hatF).setScale(0).setAlpha(0);
            this.finalHat = [hat, hatF];
            sonar("abracadabra");
            await this.tw({ targets: [hat, hatF], scale: 1.45, alpha: 1, duration: 600, ease: "Back.easeOut" });
            var n = lista.length, fila = Math.ceil(n / 2);
            this.finalObjs = lista.map(function (q, i) {
                var r2 = i % 2, col = Math.floor(i / 2), k = r2 ? n - fila : fila;
                var tx = k > 1 ? 160 + (r2 ? 70 : 0) + col * ((1000 - (r2 ? 70 : 0)) / (k - 1)) : 640, ty = r2 ? 560 : 380;
                var o = self.crearObjeto(q.id, q.hex, 800, 700, 1.0, PRO.obra + 6);
                o.cont.setScale(0).setAlpha(0); o.fin = { x: tx, y: ty }; o.fase = azar(0, 6); o.entrando = true; o.final = true;
                self.objs.push(o);
                return o;
            });
            this.finalOn = true; this.fuegosOn = true;
            sonar("final");
            this.finalObjs.forEach(function (o, i) {
                var d = 300 + i * 330;
                setTimeout(function () { if (self.vivo(o.cont)) { sonar("plop"); self.tw({ targets: [hat, hatF], scaleX: 1.6, scaleY: 1.3, duration: 100, yoyo: true }); } }, d);
                setTimeout(function () { if (self.vivo(o.cont)) o.cont.setAlpha(1); }, d);
                self.arco(900, function (u) {
                    if (!self.vivo(o.cont)) return;
                    o.cont.x = lerp(800, o.fin.x, u); o.cont.y = lerp(690, o.fin.y, u) - 4 * 300 * u * (1 - u);
                    o.cont.setScale(lerp(0.15, 1.05, Math.min(1, u * 1.5))); o.cont.setRotation(Math.sin(u * 12) * 0.3 * (1 - u));
                    if (u > 0.05) o.cont.setDepth(PRO.obra + 6);
                }, d).then(function () { if (self.vivo(o.cont)) { o.bx = o.fin.x; o.by = o.fin.y; o.entrando = false; self.chispas(o.fin.x, o.fin.y, COLORES[i % COLORES.length], 1, 10); } });
            });
            (function lanzar() { if (!self.fuegosOn || !self.scene) return; self.fuego(azar(150, 1450), azar(130, 300)); setTimeout(lanzar, azar(420, 820)); })();
            await sleep(1400 + 330 * lista.length + 1800);
        }
        pararFuegos() { this.fuegosOn = false; }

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

            // objetos del escenario: respiran y flotan sobre su pedestal; los que celebran saltan
            this.objs.forEach(function (o) {
                if (!self.vivo(o.cont) || o.entrando) return;
                var salto = 0;
                if (o.hop >= 0) { o.hop += dt; salto = -Math.abs(Math.sin(o.hop * 9)) * 24 * Math.max(0, 1 - o.hop / 1.1); if (o.hop > 1.1) o.hop = -1; }
                if (!o.final) { o.cont.x = o.bx; o.cont.y = o.by + Math.sin(t * 1.8 + o.fase) * 5 + salto; }
                else { o.cont.x = o.bx + Math.sin(t * 0.9 + o.fase) * 14; o.cont.y = o.by + Math.sin(t * 1.6 + o.fase) * 14; o.cont.setRotation(0.08 * Math.sin(t * 1.4 + o.fase)); }
                var resp = 1 + 0.03 * Math.sin(t * 2.1 + o.fase);
                o.cont.setScale(o.esc * resp * (o.ver ? 1.1 : 1) * (o.final ? 1.05 : 1));
                if (o.ver) o.aura.setAlpha(0.7); else if (o.aura.alpha > 0.14 && o.hop < 0) o.aura.setAlpha(Math.max(0.12, o.aura.alpha - dt * 0.5));
                if (!o.final) o.cont.setDepth(PRO.obra + o.by / 1000);
            });

            // candidatos en movimiento
            this.cands.forEach(function (c) {
                if (c.resuelto || c.saliendo || !self.vivo(c.cont)) return;
                var p = self.posCand(c, t);
                if (!p.vis) { c.cont.setVisible(false); c.tapable = false; return; }
                c.cont.setVisible(true);
                c.x = p.x; c.y = p.y; c.s = p.s; c.esc = p.s; c.tapable = p.tap && self.entradaOn;
                var sh = 0; if (c.shake > 0) { c.shake -= dt; sh = Math.sin(t * 50) * 0.18 * Math.max(0, c.shake / 0.7); }
                var pulso = 1;
                if (c.latido > 0) { c.t1 += dt; pulso = 1 + 0.08 * Math.sin(t * 7); c.aura.setAlpha(0.2 + 0.45 * (0.5 + 0.5 * Math.sin(t * 7))); if (c.t1 > c.latido) { c.latido = 0; c.aura.setAlpha(0); } }
                else if (self.foco === c) c.aura.setAlpha(0.45);
                else if (c.aura.alpha > 0) c.aura.setAlpha(Math.max(0, c.aura.alpha - dt * 0.8));
                c.cont.setPosition(p.x, p.y).setScale(p.s * pulso * (1 + 0.025 * Math.sin(t * 3 + c.fase * 5))).setRotation(p.rot + sh).setDepth(PRO.cand + p.y / 5000);
            });
            // huecos: palpitan suave (más si hay ayuda)
            this.huecos.forEach(function (h) {
                if (!self.vivo(h.im)) return;
                var k = h.pulso > 0 ? 0.08 : 0.025;
                if (h.pulso > 0) h.pulso -= dt;
                h.im.setScale(0.78 * h.esc * (1 + k * Math.sin(t * 4 + h.f))).setAlpha(0.85 + 0.15 * Math.sin(t * 2.4 + h.f));
            });
            this.dibujarAyuda();

            // ayuda: lo que falta brilla si el niño se detiene o falla varias veces
            if (this.entradaOn && this.ayudaAuto && this.ronda && this.cands.length) {
                var info = R.ayuda(this.ayudaEst, dtMs, this.pendientes());
                if (info.dar) {
                    this.ayudasDadas++;
                    R.ayudaDada(this.ayudaEst);
                    this.agitar(info.objetivo, info.nivel);
                    emitir("ayuda", { motivo: info.motivo, objetivo: info.objetivo, nivel: info.nivel, n: this.ayudasDadas });
                }
            }

            this.animarVivo(dt, t);
            if (this.finalOn) this.animarFinal(dt, t);
            if (this.halo && this.halo.active) this.halo.rotation += dt * 0.4;
            if (this.insigniaIm && this.insigniaIm.active) this.insigniaIm.setScale(0.7 + 0.025 * Math.sin(t * 2.2));
        }

        /** Confeti que cae mientras los objetos flotan en la gran función. */
        animarFinal(dt, t) {
            var self = this;
            if (this.fuegosOn && Math.random() < dt * 22) {
                var col = COLORES[Math.floor(Math.random() * COLORES.length)];
                var c = this.img("confeti", azar(-20, 1620), -30).setDepth(PRO.fx - 2).setTint(col).setScale(azar(0.8, 1.4)).setRotation(azar(0, 6));
                this.confeti.push({ im: c, vy: azar(110, 230), vx: azar(-40, 40), vr: azar(-4, 4), f: azar(0, 6) });
            }
            this.confeti = this.confeti.filter(function (q) {
                if (!self.vivo(q.im)) return false;
                q.im.y += q.vy * dt; q.im.x += (q.vx + Math.sin(t * 2 + q.f) * 30) * dt; q.im.rotation += q.vr * dt;
                if (q.im.y > 960) { q.im.destroy(); return false; }
                return true;
            });
        }

        dibujarBarra() {
            var g = this.gBarra;
            g.clear();
            if (!this.reloj) return;
            var r = this.reloj, f = clamp((Date.now() - r.t0) / r.ms, 0, 1), faltan = Math.max(0, Math.ceil((r.ms - (Date.now() - r.t0)) / 1000));
            var x = 520, y = 150, w = 560, h = 26;
            g.fillStyle(0x1b1030, 0.78); g.fillRoundedRect(x - 6, y - 6, w + 12, h + 12, 18);
            g.fillStyle(0x4a3a6a, 1); g.fillRoundedRect(x, y, w, h, 13);
            var resto = Math.max(0.001, 1 - f);
            g.fillStyle(f > 0.75 ? 0xff8f6b : 0xffd43b, 1); g.fillRoundedRect(x, y, Math.max(26, w * resto), h, 13);
            if (faltan !== r.seg) { r.seg = faltan; if (faltan > 0 && faltan <= 3) sonar("tic", faltan === 1); }
        }

        /** Anillo del candidato enfocado con el teclado. */
        dibujarAyuda() {
            var g = this.gAyuda;
            g.clear();
            if (!this.entradaOn || !this.foco || !this.vivo(this.foco.cont) || this.foco.resuelto) return;
            g.lineStyle(8, 0xfff3a8, 0.95);
            g.strokeCircle(this.foco.x, this.foco.y, D_CAND * 0.66 * this.foco.esc);
        }

        animarVivo(dt, t) {
            this.haces.forEach(function (h) { h.im.setRotation(0.06 * Math.sin(t * 0.6 + h.f)); h.im.setAlpha(h.a * (0.85 + 0.15 * Math.sin(t * 1.3 + h.f))); });
            this.motas.forEach(function (m) {
                m.im.setAlpha(0.16 + 0.18 * Math.sin(t * 1.3 + m.f));
                m.im.x += m.vx * dt; m.im.y += m.vy * dt;
                if (m.im.y < m.y0) m.im.y = m.y1; if (m.im.y > m.y1) m.im.y = m.y0; if (m.im.x < m.x0) m.im.x = m.x1; if (m.im.x > m.x1) m.im.x = m.x0;
            });
            this.luciernagas.forEach(function (l) { l.im.x = l.cx + Math.cos(t * 0.5 + l.f) * l.r; l.im.y = l.cy + Math.sin(t * 0.7 + l.f * 1.7) * l.r * 0.6; l.im.setAlpha(0.35 + 0.5 * Math.abs(Math.sin(t * 1.1 + l.f))); });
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
            S.cfg = config; S.juego = config.juego || {}; S.idx = (opc && opc.teatro) || 0;
            var e = (S.juego.teatros || [])[S.idx] || {};
            S.tema = e.id || "teatro";
            S.params = R.parametrosNivel(config, opc && opc.nivel);
            if (!Phaser || !el || !G || !R) return Promise.resolve(false);
            return fuentesListas().then(function () {
                return new Promise(function (resolve) {
                    espera = resolve;
                    juego = new Phaser.Game({
                        type: Phaser.AUTO, parent: el, backgroundColor: "#0a0710", banner: false,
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
            else { escena.foco = null; escena.cands.forEach(function (c) { c.tapable = false; }); }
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
        pendientes: function () { return escena ? escena.pendientes() : []; },
        fallos: function () { return escena ? escena.fallos : 0; },
        galeria: conEscena(function () { return escena.galeria(); }),
        pararFuegos: function () { if (escena) escena.pararFuegos(); },
        insignia: conEscena(function (nivel, nombre) { return escena.insignia(nivel, nombre); }),
        /** Demo: la mano elige un candidato (la demo bloquea el dedo; esto salta el bloqueo). */
        demoElegir: conEscena(function (id) {
            var c = escena.cands.filter(function (q) { return q.id === id && !q.resuelto; })[0];
            if (c) escena.elegir(c);
            return sleep(900);
        }),
        /** Coordenadas de pantalla: cand:<id> (centro, se mueve) | hueco | obj:<id>. */
        puntoDe: function (id) {
            if (!escena) return null;
            var m = String(id).split(":"), o;
            if (m[0] === "cand") { o = escena.cands.filter(function (q) { return q.id === m[1] && !q.resuelto; })[0]; return o && o.cont.visible ? aPantalla(o.x, o.y) : null; }
            if (m[0] === "hueco") return escena.huecos[0] ? aPantalla(escena.huecos[0].x, escena.huecos[0].y) : null;
            if (m[0] === "obj") { o = escena.objDe(m[1]); return o ? aPantalla(o.cont.x, o.cont.y) : null; }
            return null;
        },
        aPantalla: aPantalla,
        probar: {
            escena: function () { return escena; },
            /** Toca un candidato como lo haría el dedo; devuelve la evaluación. */
            elegir: function (id) { var c = escena && escena.cands.filter(function (q) { return q.id === id && !q.resuelto; })[0]; return c ? escena.elegir(c) : null; },
            /** Toca en el mundo (x, y de 1600 × 900) como el dedo. */
            tocar: function (x, y) { if (!escena) return false; escena.bajar({ x: (x - W / 2) * escena.k + escena.scale.width / 2, y: (y - H / 2) * escena.k + escena.scale.height / 2 }); return true; },
            candidatos: function () { return escena ? escena.cands.map(function (c) { return { id: c.id, tipo: c.tipo, x: Math.round(c.x), y: Math.round(c.y), s: +(c.s || 0).toFixed(2), visible: c.cont.visible, tapable: c.tapable, resuelto: c.resuelto }; }) : []; },
            info: function () {
                var e = escena;
                return {
                    entradaOn: e.entradaOn, k: +e.k.toFixed(3), errores: e.errores, fallos: e.fallos, hechos: e.hechos.slice(), tema: S.tema,
                    objs: e.objs.map(function (o) { return { id: o.id, x: Math.round(o.cont.x), y: Math.round(o.cont.y) }; }),
                    huecos: e.huecos.map(function (h) { return { id: h.id, x: Math.round(h.x), y: Math.round(h.y) }; }), cands: e.cands.length
                };
            }
        }
    };

    global.EscenaMago = API;
})(window);
