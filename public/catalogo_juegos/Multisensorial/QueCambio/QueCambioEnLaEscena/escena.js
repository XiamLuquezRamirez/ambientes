/**
 * EscenaCambio — «¿Qué Cambió en la Escena?» (Phaser 4, mundo de diseño 1600 × 900 encajado en cualquier pantalla horizontal).
 *
 * Una escena (cuarto de juegos, jardín o playa) con 4-7 objetos repartidos en distintos puestos que «respiran» mientras corre la barra de
 * observación. Luego se oculta (apagón con el duende corriendo, telón de teatro o nube mágica): el duende travieso cambia 1-2 cosas y el niño
 * las deshace con un gesto según el cambio:
 *   color → tocar el objeto hasta que recupere su color (y esperar) · tamano → estirarlo/encogerlo con el dedo y soltar ·
 *   giro → girarlo con el dedo y soltar · lugar → arrastrar uno sobre el otro · nuevo → sacarlo de la escena arrastrándolo ·
 *   falta → arrastrar del baúl el objeto que faltaba hasta el «?».
 * Tocar un objeto que NO cambió solo le pone una palomita «igual» (sin castigo). La escena anima y avisa; no decide el flujo ni habla
 * (reglas.js / script.js).
 *
 *   configurar(nivel) · prepararRonda(ronda) · mostrarObras(ronda, ms) · ocultar(tipo) · entrada(on)
 *   celebrarRonda(estrellas) · despejar() · limpiarRonda() · galeria() · insignia(nivel, nombre) · pararFuegos()
 * Eventos (al): error {id, tipo, motivo, errores}, acierto {id, tipo, color, quedan, total, errores}, descubre {id, tipo}, ayuda {motivo, objetivo, nivel, n}.
 * Cada animación que espera script.js devuelve una Promise con respaldo por tiempo (con la pestaña oculta los tweens no corren).
 */
(function (global) {
    "use strict";

    var Phaser = global.Phaser, G = global.GraficosCambio, R = global.ReglasEscena;
    var W = 1600, H = 900;
    var PRO = { fondo: 0, vivo: 3, suelo: 6, obra: 8, bandeja: 30, arrastre: 40, velo: 59, tapa: 60, hud: 70, fx: 75, texto: 78, negro: 100 };
    var COLORES = [0xff6b6b, 0xffd43b, 0x51cf66, 0x4dabf7, 0xcc5de8, 0xff922b, 0xffffff];
    var D_OBRA = 150, D_BAND = 128, BAUL_Y = 818, ITEM_Y = 770;
    var ICO = { color: "icoColor", tamano: "icoTamano", giro: "icoGiro", lugar: "icoLugar", nuevo: "icoNuevo", falta: "icoFalta" };

    var cb = {};
    var S = { cfg: null, juego: {}, esc: 0, params: null, tema: "cuarto" };
    var juego = null, escena = null, el = null, espera = null;

    function emitir(n, d) { if (cb[n]) { try { cb[n](d); } catch (e) { console.error("[Cambio] evento " + n, e); } } }
    function sonar(n, a) { var s = global.SonidosCambio; if (s && typeof s[n] === "function") { try { s[n](a); } catch (e) { /* sin audio */ } } }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function azar(a, b) { return a + Math.random() * (b - a); }
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function hexDe(c) { var o = (S.cfg.colores || {})[c]; return o ? o.hex : "#888888"; }
    function tinte(c) { return parseInt(hexDe(c).slice(1), 16); }
    function gradosDe(rad) { return rad * 180 / Math.PI; }
    function normRad(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }

    class Escena extends Phaser.Scene {
        constructor() { super({ key: "cambio" }); }

        create() {
            escena = this;
            var self = this;
            G.claves(S.tema).forEach(function (k) { if (!self.textures.exists(k)) self.textures.addCanvas(k, G.lienzo(k, { tema: S.tema })); });
            this.t = 0; this.k = 1; this.pausado = false;
            this.ronda = null; this.objs = []; this.items = []; this.extras = []; this.hechos = []; this.hueco = null;
            this.entradaOn = false; this.ayudaAuto = true; this.ayudasDadas = 0; this.errores = 0; this.fallos = 0; this.igualesTocados = 0; this.ocupado = false;
            this.arr = null; this.dwell = null; this.kb = null; this.foco = null; this.historial = []; this.fotos = [];
            this.reloj = null; this.ayudaEst = R.crearEstadoAyuda(S.params);
            this.motas = []; this.vivos = []; this.nubes = []; this.fuegosOn = false;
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

        // ---------------------------------------------------------------- texturas por color (se hornean al usarse)
        claveObj(id, color) {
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
        armarFondo() { this.add.image(G.OX, G.OY, "fondo").setOrigin(0, 0).setDepth(PRO.fondo); }

        armarVivo() {
            var tema = S.tema, i, self = this;
            function mota(tint, x0, x1, y0, y1, n, vy) {
                for (i = 0; i < n; i++) self.motas.push({ im: self.img("mota", azar(x0, x1), azar(y0, y1)).setDepth(PRO.vivo + 1).setBlendMode(Phaser.BlendModes.ADD).setTint(tint).setScale(azar(0.4, 1)).setAlpha(0.2), vx: azar(-6, 8), vy: vy ? azar(vy[0], vy[1]) : azar(-8, 3), f: azar(0, 6), x0: x0, x1: x1, y0: y0, y1: y1 });
            }
            if (tema === "cuarto") {
                this.haz = this.add.graphics().setDepth(PRO.vivo);
                this.haz.fillStyle(0xfff3b0, 0.18); this.haz.fillPoints([{ x: 1290, y: 70 }, { x: 1500, y: 70 }, { x: 1260, y: 640 }, { x: 760, y: 640 }], true);
                this.lampara = this.img("glow", 1390, 150).setDepth(PRO.vivo).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff3a8).setDisplaySize(420, 300).setAlpha(0.35);
                mota(0xfff1c9, 240, 1500, 120, 620, 34);
            } else if (tema === "jardin") {
                this.sol = this.img("glow", 190, 96).setDepth(PRO.vivo).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff3a8).setDisplaySize(560, 560).setAlpha(0.3);
                [[260, 70, 0.9, 6], [820, 130, 0.7, 4], [1300, 60, 1.0, 5]].forEach(function (n) { self.nubes.push({ im: self.img("nube", n[0], n[1]).setDepth(PRO.vivo).setScale(n[2]).setAlpha(0.95), v: n[3] }); });
                mota(0xfff7b8, 120, 1480, 280, 760, 28, [-10, -2]);
            } else {
                this.sol = this.img("glow", 1380, 96).setDepth(PRO.vivo).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff3a8).setDisplaySize(560, 560).setAlpha(0.3);
                [[300, 60, 0.8, 5], [980, 110, 0.65, 4]].forEach(function (n) { self.nubes.push({ im: self.img("nube", n[0], n[1]).setDepth(PRO.vivo).setScale(n[2]).setAlpha(0.95), v: n[3] }); });
                for (i = 0; i < 2; i++) this.nubes.push({ im: this.img("espuma", 400 + i * 700, 304).setDepth(PRO.vivo).setAlpha(0.75).setScale(1.5), v: 0, ola: i });
                mota(0xffffff, 120, 1480, 260, 720, 20, [-3, 3]);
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
        crearObjeto(id, color, x, y, esc, prof) {
            var cont = this.add.container(x, y).setDepth((prof || PRO.obra) + y / 1000);
            var D = D_OBRA;
            var sombra = this.img("glow", 0, D * 0.46).setTint(0x000000).setAlpha(0.28).setDisplaySize(D * 1.0, D * 0.2);
            var aura = this.img("glow", 0, 0).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setDisplaySize(D * 2.0, D * 2.0);
            var sp = this.img(this.claveObj(id, color), 0, 0).setDisplaySize(D, D);
            cont.add([sombra, aura, sp]);
            return { id: id, color: color, cont: cont, sombra: sombra, aura: aura, sp: sp, D: D, bx: x, by: y, esc: esc || 1, k: 1, rot: 0, wob: 0, bump: 0, fase: azar(0, 6), hop: -1, ver: 0, activo: false, marcado: false, drag: false, adorno: [] };
        }
        quitarObjeto(o) { if (o && o.cont && o.cont.scene) o.cont.destroy(); if (o && o.adorno) o.adorno.forEach(function (g) { if (g && g.scene) g.destroy(); }); }
        objDe(id) { return this.objs.filter(function (q) { return q.id === id; })[0]; }

        // ---------------------------------------------------------------- ronda: observación
        configurarNivel(nivel) { S.params = R.parametrosNivel(S.cfg, nivel); this.ayudaEst = R.crearEstadoAyuda(S.params); }

        /** Color con el que se dibuja cada objeto del baúl (el que falta conserva el suyo; los demás, colores libres). */
        coloresBandeja(r) {
            var C = Object.keys(S.cfg.colores || {}), usados = r.obras.map(function (id) { return r.antes[id]; }), res = {}, j = 0;
            (r.bandeja || []).forEach(function (id) {
                var f = r.cambios.filter(function (c) { return c.tipo === "falta" && c.id === id; })[0];
                if (f) { res[id] = r.antes[id]; return; }
                var libres = C.filter(function (c) { return usados.indexOf(c) < 0; }), c = libres.length ? libres[j % libres.length] : C[j % C.length];
                j++; res[id] = c; usados.push(c);
            });
            return res;
        }

        prepararRonda(r) {
            this.limpiarRonda();
            this.ronda = r;
            this.ayudaEst = R.crearEstadoAyuda(S.params); this.ayudasDadas = 0; this.errores = 0; this.fallos = 0; this.igualesTocados = 0; this.hechos = [];
            var self = this;
            r.obras.forEach(function (id) { self.claveObj(id, r.antes[id]); });
            r.cambios.forEach(function (c) {
                if (c.tipo === "color") c.ciclo.forEach(function (col) { self.claveObj(c.id, col); });
                if (c.tipo === "nuevo") self.claveObj(c.id, c.color);
            });
            this.colBandeja = this.coloresBandeja(r);
            (r.bandeja || []).forEach(function (id) { self.claveObj(id, self.colBandeja[id]); });
        }

        /** Los objetos aparecen con luz en sus puestos y se quedan «respirando» mientras corre la barra de observación. */
        async mostrarObras(r, ms) {
            var self = this;
            this.ronda = r;
            this.txtBarra.setText((S.cfg.textos || {}).barra || "").setVisible(true);
            r.huecos.forEach(function (h, i) {
                var o = self.crearObjeto(h.id, r.antes[h.id], h.x * W, h.y * H, h.esc);
                o.fase = h.fase; o.hueco = i; o.aura.setTint(0xffe9a8).setAlpha(0.14);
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

        // ---------------------------------------------------------------- ocultamiento: el duende cambia cosas con todo tapado
        aplicarCambios() {
            var self = this, r = this.ronda;
            sonar("cambia");
            r.cambios.forEach(function (c) {
                var o = self.objDe(c.id);
                if (c.tipo === "color" && o) { o.color = c.a; o.idx = 0; o.sp.setTexture(self.claveObj(c.id, c.a)).setDisplaySize(o.D, o.D); }
                else if (c.tipo === "tamano" && o) o.k = c.factor;
                else if (c.tipo === "giro" && o) o.rot = c.grados * Math.PI / 180;
                else if (c.tipo === "lugar") {
                    var o2 = self.objDe(c.con);
                    if (o && o2) {
                        var tx = o.bx, ty = o.by, te = o.esc;
                        o.bx = o2.bx; o.by = o2.by; o.esc = o2.esc; o2.bx = tx; o2.by = ty; o2.esc = te;
                        o.cont.setPosition(o.bx, o.by); o2.cont.setPosition(o2.bx, o2.by);
                        o.cont.setDepth(PRO.obra + o.by / 1000); o2.cont.setDepth(PRO.obra + o2.by / 1000);
                    }
                } else if (c.tipo === "nuevo" && r.libre) {
                    var n = self.crearObjeto(c.id, c.color, r.libre.x * W, r.libre.y * H, r.libre.esc);
                    n.hueco = r.obras.length; n.cont.setScale(n.esc); self.objs.push(n);
                } else if (c.tipo === "falta" && o) {
                    self.hueco = { x: o.bx, y: o.by, esc: o.esc, id: c.id, im: self.img("hueco", o.bx, o.by).setDepth(PRO.suelo + 1).setScale(o.esc * 0.9) };
                    self.extras.push(self.hueco.im);
                    self.quitarObjeto(o);
                    self.objs = self.objs.filter(function (q) { return q !== o; });
                }
            });
        }

        async ocultar(tipo) {
            var self = this, ap = tipo || "apagon", extra = [], i;
            this.reloj = null; this.txtBarra.setVisible(false); this.gBarra.clear();
            sonar("cubre", ap);
            var corre = null;
            if (ap === "apagon") {
                this.velo.setFillStyle(0x03040c, 1);
                await this.tw({ targets: this.velo, alpha: 0.97, duration: 420 });
                // los ojos del duende brillan en la oscuridad y su sombra cruza corriendo
                var ojos = this.img("ojos", 380, 470).setDepth(PRO.tapa).setAlpha(0).setScale(0.9); extra.push(ojos);
                var sombra = this.img("duende", -200, 640).setDepth(PRO.tapa).setTint(0x000000).setAlpha(0.9).setScale(1.5); extra.push(sombra);
                this.tw({ targets: ojos, alpha: 1, duration: 260 });
                await sleep(260);
                this.tw({ targets: ojos, x: 1180, y: 380, duration: 900, ease: "Sine.easeInOut" });
                corre = this.tw({ targets: sombra, x: 1800, duration: 1000, ease: "Linear" });
                await sleep(380);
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
                // detrás del telón se oye al duende: el telón se mece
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
            if (this.ronda && this.ronda.bandeja) await this.mostrarBandeja();
            this.salidaDuende();
        }

        /** El duende cruza el borde de abajo y se va riéndose (adorno; no espera nadie). */
        salidaDuende() {
            var self = this, d = this.img("duende", 1000, 840).setDepth(PRO.texto).setScale(0.0).setOrigin(0.5, 1);
            this.extras.push(d);
            this.tw({ targets: d, scale: 0.8, duration: 240, ease: "Back.easeOut" }).then(function () {
                sonar("risa");
                if (self.vivo(d)) self.tw({ targets: d, x: 1800, y: 880, rotation: 0.3, duration: 1300, ease: "Quad.easeIn", onComplete: function () { self.quitar(d); } });
            });
        }

        // ---------------------------------------------------------------- el baúl del duende (solo cuando falta un objeto)
        async mostrarBandeja() {
            var self = this, r = this.ronda, n = r.bandeja.length, sp = Math.min(200, 760 / Math.max(1, n)), x0 = 800 - sp * (n - 1) / 2;
            var baul = this.img("baul", 800, BAUL_Y).setDepth(PRO.bandeja).setDisplaySize(1000, 221).setAlpha(0);
            this.extras.push(baul); this.baul = baul;
            this.tw({ targets: baul, alpha: 1, duration: 360 });
            this.items = r.bandeja.map(function (id, q) {
                var x = x0 + sp * q, color = self.colBandeja[id];
                var cont = self.add.container(x, ITEM_Y + 110).setDepth(PRO.bandeja + 1 + q * 0.01).setAlpha(0).setScale(0.4);
                var sombra = self.img("glow", 0, D_BAND * 0.46).setTint(0x000000).setAlpha(0.3).setDisplaySize(D_BAND, D_BAND * 0.2);
                var aura = self.img("glow", 0, 0).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setDisplaySize(D_BAND * 2, D_BAND * 2);
                var sp_ = self.img(self.claveObj(id, color), 0, 0).setDisplaySize(D_BAND, D_BAND);
                cont.add([sombra, aura, sp_]);
                return { i: q, id: id, color: color, cont: cont, aura: aura, sp: sp_, x: x, y: ITEM_Y, fase: azar(0, 6), drag: false, latido: 0 };
            });
            this.items.forEach(function (it, q) {
                self.tw({ targets: it.cont, y: it.y, alpha: 1, scaleX: 1, scaleY: 1, duration: 420, delay: 80 * q, ease: "Back.easeOut" });
                setTimeout(function () { if (self.vivo(it.cont)) sonar("pop"); }, 80 * q + 80);
            });
            await sleep(420 + 80 * n);
        }

        // ---------------------------------------------------------------- entrada: dedo, ratón y teclado
        hitObj(m) {
            var rb = (S.params && S.params.radioObjeto) || 96, mejor = null, md = 1e9;
            this.objs.forEach(function (o) {
                if (o.vuela) return;
                var rr = rb * Math.max(0.8, o.esc * o.k), d = Math.hypot(m.x - o.cont.x, m.y - o.cont.y);
                if (d < rr && d < md) { md = d; mejor = o; }
            });
            return mejor;
        }
        hitItem(m) {
            var mejor = null, md = 1e9;
            this.items.forEach(function (it) { var d = Math.hypot(m.x - it.cont.x, m.y - it.cont.y); if (d < D_BAND * 0.7 && d < md) { md = d; mejor = it; } });
            return mejor;
        }
        hitHueco(m) { var h = this.hueco; return h && Math.hypot(m.x - h.x, m.y - h.y) < 150 ? h : null; }
        pend(c) { return this.hechos.indexOf(c) < 0; }
        pendCambio(tipo) { var self = this; return this.ronda ? this.ronda.cambios.filter(function (c) { return c.tipo === tipo && self.pend(c); })[0] : null; }

        bajar(p) {
            if (!this.entradaOn || this.ocupado) return;
            if (this.scale && this.scale.updateBounds) this.scale.updateBounds();
            var m = this.aMundo(p.x, p.y);
            R.registrarActividad(this.ayudaEst);
            this.foco = null; this.kb = null;
            var it = this.hitItem(m), f = this.pendCambio("falta");
            if (it && f) {
                sonar("agarra");
                it.drag = true; it.aura.setAlpha(0.5);
                this.arr = { tipo: "item", it: it, dx: it.cont.x - m.x, dy: it.cont.y - m.y, mov: false };
                it.cont.setDepth(PRO.arrastre);
                return;
            }
            var o = this.hitObj(m);
            if (!o) { if (this.hitHueco(m)) this.picarHueco(); return; }
            var c = R.cambioDe(this.ronda, o.id);
            if (!c || !this.pend(c)) { this.chequear(o); return; }
            this.empezarGesto(o, c, m);
        }

        /** Primer contacto con un objeto que SÍ cambió: se enciende, aparece el ícono del gesto y empieza el gesto. */
        empezarGesto(o, c, m) {
            if (!o.activo) this.activar(o, c);
            if (c.tipo === "color") { this.cicloColor(o, c); this.arr = { tipo: "color" }; return; }
            if (c.tipo === "tamano") {
                var d = Math.hypot(m.x - o.cont.x, m.y - o.cont.y), min = o.D * o.esc * o.k * 0.5;
                this.arr = { tipo: "tamano", o: o, c: c, d0: Math.max(d, min), k0: o.k, mov: false };
            } else if (c.tipo === "giro") {
                this.arr = { tipo: "giro", o: o, c: c, a0: Math.atan2(m.y - o.cont.y, m.x - o.cont.x), rot0: o.rot, mov: false };
            } else {
                o.drag = true; o.cont.setDepth(PRO.arrastre);
                this.arr = { tipo: c.tipo, o: o, c: c, dx: o.cont.x - m.x, dy: o.cont.y - m.y, mov: false };
            }
        }

        activar(o, c) {
            o.activo = true;
            sonar("descubre2");
            this.poner(o, "icono", ICO[c.tipo]);
            o.aura.setTint(0xfff3a8).setAlpha(0.7);
            this.chispas(o.cont.x, o.cont.y - 30, 0xfff3a8, 0.8, 6);
            emitir("descubre", { id: o.id, tipo: c.tipo });
        }
        /** Un adorno (palomita o ícono) pegado sobre el objeto. */
        poner(o, clave, textura) {
            var viejo = o.adorno.filter(function (g) { return g.clave === clave; })[0];
            if (viejo) { this.quitar(viejo); o.adorno = o.adorno.filter(function (g) { return g !== viejo; }); }
            var ico = clave === "icono";
            var d = this.img(textura, o.bx + (ico ? 0 : 46 * o.esc), o.by - (ico ? 112 : 80) * o.esc).setDepth(PRO.fx - 2).setScale(0);
            d.clave = clave; d.sigue = o; d.dy = ico ? -112 : -80; d.dx = ico ? 0 : 46;
            o.adorno.push(d); this.extras.push(d);
            this.tw({ targets: d, scale: ico ? 0.62 : 0.5, duration: 260, ease: "Back.easeOut" });
            return d;
        }

        /** Tocaron un objeto que no cambió (o que ya está arreglado): palomita «igual» y un balanceo; no es un error grave. */
        chequear(o) {
            if (!o.marcado) {
                o.marcado = true; this.igualesTocados++;
                this.errores++; if (this.igualesTocados % 2 === 0) this.fallos++;
                R.registrarIntento(this.ayudaEst, false);
                this.poner(o, "igual", "igual");
                sonar("no");
                this.reaccionFondo(0xffa94d, 0.07);
                emitir("error", { id: o.id, tipo: null, motivo: "igual", errores: this.errores });
            } else sonar("pop");
            this.tw({ targets: o, wob: 0.12, duration: 70, yoyo: true, repeat: 2 });
        }
        picarHueco() {
            sonar("no");
            if (this.hueco) this.tw({ targets: this.hueco.im, scale: this.hueco.esc * 1.05, duration: 90, yoyo: true, repeat: 2 });
            this.items.forEach(function (it) { it.latido = 1; });
        }

        mover(p) {
            var a = this.arr;
            if (!a || !this.entradaOn) return;
            var m = this.aMundo(p.x, p.y), o = a.o;
            if (a.tipo === "tamano") {
                var d = Math.max(14, Math.hypot(m.x - o.cont.x, m.y - o.cont.y));
                if (Math.abs(d - a.d0) > 8) a.mov = true;
                o.k = clamp(a.k0 * d / a.d0, 0.38, 2.4);
            } else if (a.tipo === "giro") {
                if (Math.hypot(m.x - o.cont.x, m.y - o.cont.y) < 22) return;
                var ang = Math.atan2(m.y - o.cont.y, m.x - o.cont.x);
                if (Math.abs(normRad(ang - a.a0)) > 0.1) a.mov = true;
                o.rot = a.rot0 + normRad(ang - a.a0);
            } else if (a.tipo === "lugar" || a.tipo === "nuevo") {
                if (Math.hypot(m.x + a.dx - o.bx, m.y + a.dy - o.by) > 14) a.mov = true;
                if (a.mov) { o.cont.setPosition(m.x + a.dx, m.y + a.dy); if (a.tipo === "lugar") this.resaltar(this.objSobre(m, o)); }
            } else if (a.tipo === "item") {
                if (Math.hypot(m.x + a.dx - a.it.x, m.y + a.dy - a.it.y) > 14) a.mov = true;
                if (a.mov) a.it.cont.setPosition(m.x + a.dx, m.y + a.dy);
            }
        }
        objSobre(m, salvo) {
            var mejor = null, md = 1e9, rb = ((S.params && S.params.radioObjeto) || 96) * 1.1;
            this.objs.forEach(function (q) { if (q === salvo || q.vuela) return; var d = Math.hypot(m.x - q.bx, m.y - q.by); if (d < rb && d < md) { md = d; mejor = q; } });
            return mejor;
        }
        resaltar(o) {
            if (this.hover === o) return;
            if (this.hover && this.hover.cont && this.hover.cont.scene) this.hover.ver = 0;
            this.hover = o;
            if (o) o.ver = 1;
        }

        subir(p) {
            var a = this.arr;
            this.arr = null;
            if (!a || !this.entradaOn) return;
            var m = this.aMundo(p.x, p.y);
            this.resaltar(null);
            if (a.tipo === "tamano") this.soltarTamano(a.o, a.c, a.mov);
            else if (a.tipo === "giro") this.soltarGiro(a.o, a.c, a.mov);
            else if (a.tipo === "lugar") this.soltarLugar(a.o, a.c, m, a.mov);
            else if (a.tipo === "nuevo") this.soltarNuevo(a.o, a.c, a.mov);
            else if (a.tipo === "item") this.soltarItem(a.it, m, a.mov);
        }

        // ---------------------------------------------------------------- gestos
        /** color: cada toque pasa al siguiente color; si se deja de tocar un momento, se decide. */
        cicloColor(o, c) {
            var ms = (S.params && S.params.esperaColorMs) || 1300;
            o.idx = ((o.idx === undefined ? 0 : o.idx) + 1) % c.ciclo.length;
            o.color = c.ciclo[o.idx];
            o.sp.setTexture(this.claveObj(o.id, o.color)).setDisplaySize(o.D, o.D);
            sonar("cicla", o.idx);
            this.tw({ targets: o, bump: 0.2, duration: 110, yoyo: true });
            this.chispas(o.cont.x, o.cont.y, tinte(o.color), 0.7, 5);
            this.dwell = { o: o, c: c, t0: Date.now(), ms: ms };
        }
        decidirColor() {
            var d = this.dwell;
            this.dwell = null;
            if (!d || !this.pend(d.c) || this.ocupado) return;
            var ev = R.evaluarColor(d.c, d.o.color);
            if (ev.ok) this.resolver(d.c, d.o); else this.fallar(d.o, d.c, ev.motivo);
        }
        soltarTamano(o, c, mov) {
            if (!mov) return;
            var ev = R.evaluarTamano(c, o.k, S.params);
            if (ev.ok) this.resolver(c, o); else this.fallar(o, c, ev.motivo, ev.motivo === "casi");
        }
        soltarGiro(o, c, mov) {
            if (!mov) return;
            var ev = R.evaluarGiro(c, gradosDe(o.rot), S.params);
            if (ev.ok) this.resolver(c, o); else this.fallar(o, c, ev.motivo, ev.motivo === "casi");
        }
        async soltarLugar(o, c, m, mov) {
            o.drag = false;
            if (!mov) { o.cont.setPosition(o.bx, o.by).setDepth(PRO.obra + o.by / 1000); return; }
            var otro = this.objSobre(m, o);
            var ev = otro ? R.evaluarLugar(c, o.id, otro.id) : { ok: false, motivo: "nada" };
            if (ev.ok) { await this.resolver(c, o, { otro: otro }); return; }
            await this.volver(o);
            if (otro) this.fallar(o, c, ev.motivo, false);
        }
        async soltarNuevo(o, c, mov) {
            o.drag = false;
            if (!mov) { o.cont.setPosition(o.bx, o.by).setDepth(PRO.obra + o.by / 1000); return; }
            var d = Math.hypot(o.cont.x - o.bx, o.cont.y - o.by), ev = R.evaluarNuevo(c, d, S.params);
            if (ev.ok) { await this.resolver(c, o); return; }
            await this.volver(o);
            if (d > 40) this.fallar(o, c, ev.motivo, true);
        }
        async soltarItem(it, m, mov) {
            it.drag = false; it.aura.setAlpha(0);
            var f = this.pendCambio("falta"), h = this.hueco;
            if (!mov || !f || !h) { await this.volverItem(it); return; }
            if (Math.hypot(it.cont.x - h.x, it.cont.y - h.y) > 170 && !this.hitHueco(m)) { await this.volverItem(it); return; }
            var ev = R.evaluarFalta(f, it.id);
            if (ev.ok) { await this.resolver(f, null, { it: it }); return; }
            await this.volverItem(it);
            this.fallarFalta(it, f);
        }
        async volver(o) {
            this.ocupado = true;
            await this.tw({ targets: o.cont, x: o.bx, y: o.by, duration: 240, ease: "Cubic.easeOut" });
            if (this.vivo(o.cont)) o.cont.setDepth(PRO.obra + o.by / 1000);
            o.ver = 0; this.ocupado = false;
        }
        async volverItem(it) {
            await this.tw({ targets: it.cont, x: it.x, y: it.y, duration: 260, ease: "Cubic.easeOut" });
            if (this.vivo(it.cont)) it.cont.setDepth(PRO.bandeja + 1 + it.i * 0.01);
        }

        // ---------------------------------------------------------------- resultado
        async resolver(c, o, extra) {
            var self = this;
            if (!this.pend(c)) return;
            this.ocupado = true; this.arr = null; this.dwell = null; this.kb = null;
            R.registrarIntento(this.ayudaEst, true);
            this.hechos.push(c);
            sonar("acierta");
            var cx = o ? o.cont.x : (this.hueco ? this.hueco.x : 800), cy = o ? o.cont.y : (this.hueco ? this.hueco.y : 450);
            if (o) {
                o.activo = false;
                o.adorno.forEach(function (g) { if (g.clave === "icono") self.tw({ targets: g, scale: 0, duration: 200, onComplete: function () { self.quitar(g); } }); });
            }
            if (c.tipo === "color") {
                o.color = c.de; o.sp.setTexture(this.claveObj(o.id, c.de)).setDisplaySize(o.D, o.D);
                var mn = this.img("mancha", cx, cy).setDepth(PRO.fx).setTint(tinte(c.de)).setScale(0.2).setAlpha(0.85);
                this.tw({ targets: mn, scale: 1.7, alpha: 0, duration: 620, ease: "Cubic.easeOut", onComplete: function () { if (mn.scene) mn.destroy(); } });
            } else if (c.tipo === "tamano") {
                await this.tw({ targets: o, k: 1, duration: 280, ease: "Back.easeOut" });
            } else if (c.tipo === "giro") {
                await this.tw({ targets: o, rot: 0, duration: 300, ease: "Back.easeOut" });
            } else if (c.tipo === "lugar") {
                var otro = (extra && extra.otro) || this.objDe(c.id === o.id ? c.con : c.id);
                sonar("intercambia");
                var ax = o.bx, ay = o.by, ae = o.esc, bx = otro.bx, by = otro.by, be = otro.esc;
                o.drag = false; o.bx = bx; o.by = by; o.esc = be; otro.bx = ax; otro.by = ay; otro.esc = ae;
                o.cont.setDepth(PRO.arrastre);
                await Promise.all([
                    this.tw({ targets: o.cont, x: bx, y: by, duration: 340, ease: "Cubic.easeInOut" }),
                    this.tw({ targets: otro.cont, x: ax, y: ay, duration: 340, ease: "Cubic.easeInOut" })
                ]);
                o.cont.setDepth(PRO.obra + o.by / 1000); otro.cont.setDepth(PRO.obra + otro.by / 1000);
                this.chispas(bx, by, 0xcc5de8, 0.9, 6); this.chispas(ax, ay, 0xcc5de8, 0.9, 6);
                [this.objDe(c.id), this.objDe(c.con)].forEach(function (q) { if (q) { q.hop = 0; q.activo = false; q.aura.setTint(0x7dff9a).setAlpha(0.55); } });
            } else if (c.tipo === "nuevo") {
                o.vuela = true; o.drag = false; sonar("sale");
                var dx = o.cont.x - o.bx, dy = o.cont.y - o.by, n = Math.hypot(dx, dy) || 1;
                await this.tw({ targets: o.cont, x: o.cont.x + dx / n * 900, y: o.cont.y + dy / n * 500 - 120, rotation: 6, alpha: 0, scaleX: 0.3, scaleY: 0.3, duration: 700, ease: "Cubic.easeIn" });
                this.quitarObjeto(o);
                this.objs = this.objs.filter(function (q) { return q !== o; });
                o = null;
            } else if (c.tipo === "falta") {
                var it = extra.it, h = this.hueco;
                sonar("encaja");
                var sc = h.esc * D_OBRA / D_BAND;
                await this.tw({ targets: it.cont, x: h.x, y: h.y, scaleX: sc, scaleY: sc, duration: 240, ease: "Cubic.easeOut" });
                this.quitar(it.cont);
                this.items = this.items.filter(function (q) { return q !== it; });
                var nuevo = this.crearObjeto(c.id, this.ronda.antes[c.id], h.x, h.y, h.esc);
                nuevo.cont.setScale(nuevo.esc); nuevo.hueco = c.hueco; this.objs.push(nuevo);
                this.quitar(h.im); this.hueco = null; o = nuevo; cx = h.x; cy = h.y;
                this.items.forEach(function (q) { self.tw({ targets: q.cont, alpha: 0, duration: 300 }); });
                if (this.baul) this.tw({ targets: this.baul, alpha: 0, duration: 400 });
            }
            if (o && this.vivo(o.cont)) { o.hop = 0; o.aura.setTint(0x7dff9a).setAlpha(0.55); }
            sonar("rebota");
            this.chispas(cx, cy, 0x7dff9a, 1.1, 10);
            this.reaccionFondo(0x7dff9a, 0.16);
            this.historial.push({ tipo: c.tipo, id: c.id });
            await sleep(480);
            var quedan = this.pendientes().length;
            if (!quedan) this.fotos.push(this.objs.map(function (q) { return { id: q.id, color: q.color }; }));
            this.ocupado = false;
            emitir("acierto", { id: c.id, tipo: c.tipo, color: c.de || this.ronda.antes[c.id], quedan: quedan, total: this.ronda.cambios.length, errores: this.fallos });
        }

        fallar(o, c, motivo, sinCulpa) {
            this.errores++;
            if (!sinCulpa) this.fallos++;
            R.registrarIntento(this.ayudaEst, false);
            sonar("no");
            this.tw({ targets: o, wob: 0.14, duration: 80, yoyo: true, repeat: 3 });
            this.reaccionFondo(0xffa94d, 0.1);
            this.chispas(o.cont.x, o.cont.y - 40, 0xffa94d, 0.5, 4);
            emitir("error", { id: o.id, tipo: c.tipo, motivo: motivo, errores: this.errores });
        }
        fallarFalta(it, c) {
            this.errores++; this.fallos++;
            R.registrarIntento(this.ayudaEst, false);
            sonar("no");
            this.tw({ targets: it.cont, rotation: 0.16, duration: 80, yoyo: true, repeat: 3 });
            if (this.hueco) this.tw({ targets: this.hueco.im, scale: this.hueco.esc * 0.95, duration: 90, yoyo: true, repeat: 2 });
            this.reaccionFondo(0xffa94d, 0.1);
            emitir("error", { id: it.id, tipo: "falta", motivo: "otro_objeto", errores: this.errores });
            void c;
        }

        pendientes() { var self = this; return this.ronda ? this.ronda.cambios.filter(function (c) { return self.pend(c); }) : []; }

        // ---------------------------------------------------------------- teclado (objetos con flechas, Enter confirma)
        teclado() {
            var self = this;
            this.onKey = function (ev) {
                if (!self.entradaOn || self.ocupado) return;
                var ks = ev.key;
                if (ks === "Escape") { self.kb = null; self.foco = null; return; }
                if (["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown", "Enter", " "].indexOf(ks) < 0) return;
                ev.preventDefault();
                R.registrarActividad(self.ayudaEst);
                var kb = self.kb;
                if (kb && (kb.tipo === "tamano" || kb.tipo === "giro") && ks !== "Enter" && ks !== " ") {
                    var s = (ks === "ArrowRight" || ks === "ArrowUp") ? 1 : -1;
                    if (kb.tipo === "tamano") kb.o.k = clamp(kb.o.k * (s > 0 ? 1.1 : 0.91), 0.38, 2.4);
                    else kb.o.rot += s * 0.2618;
                    sonar("cicla", 1);
                    return;
                }
                var lista = self.listaFoco();
                if (!lista.length) return;
                if (ks.indexOf("Arrow") === 0) {
                    var i = self.foco ? self.foco.i : (ks === "ArrowRight" || ks === "ArrowDown" ? -1 : 0), d = (ks === "ArrowRight" || ks === "ArrowDown") ? 1 : -1;
                    self.foco = { i: (i + d + lista.length) % lista.length };
                    return;
                }
                if (!self.foco) self.foco = { i: 0 };
                self.teclaActuar(lista[self.foco.i]);
            };
            this.kd = function (ev) { self.onKey(ev); };
            document.addEventListener("keydown", this.kd);
            this.events.once("shutdown", function () { document.removeEventListener("keydown", self.kd); });
        }
        listaFoco() { return this.objs.filter(function (o) { return !o.vuela; }).map(function (o) { return { obj: o }; }).concat(this.items.map(function (it) { return { item: it }; })); }
        teclaActuar(f) {
            if (f.item) {
                var h = this.hueco, cf = this.pendCambio("falta");
                if (h && cf) { var ev = R.evaluarFalta(cf, f.item.id); if (ev.ok) this.resolver(cf, null, { it: f.item }); else this.fallarFalta(f.item, cf); }
                return;
            }
            var o = f.obj, c2 = R.cambioDe(this.ronda, o.id), kb = this.kb;
            if (kb && kb.tipo === "lugar" && kb.o !== o) {
                this.kb = null;
                var e2 = R.evaluarLugar(kb.c, kb.o.id, o.id);
                if (e2.ok) this.resolver(kb.c, kb.o, { otro: o }); else this.fallar(kb.o, kb.c, e2.motivo, false);
                return;
            }
            if (kb && (kb.tipo === "tamano" || kb.tipo === "giro") && kb.o === o) {
                this.kb = null;
                if (kb.tipo === "tamano") this.soltarTamano(o, kb.c, true); else this.soltarGiro(o, kb.c, true);
                return;
            }
            if (!c2 || !this.pend(c2)) { this.chequear(o); return; }
            if (!o.activo) this.activar(o, c2);
            if (c2.tipo === "color") this.cicloColor(o, c2);
            else if (c2.tipo === "nuevo") { o.drag = false; this.resolver(c2, o); }
            else this.kb = { tipo: c2.tipo, o: o, c: c2 };
        }

        // ---------------------------------------------------------------- ayuda: el objeto se agita y, la segunda vez, aparece su ícono (nunca resuelve solo)
        agitar(c, nivel) {
            var o = this.objDe(c.id);
            sonar("pista");
            if (c.tipo === "falta") { this.items.forEach(function (it) { it.latido = 2; }); if (this.hueco) this.tw({ targets: this.hueco.im, scale: this.hueco.esc * 1.1, duration: 140, yoyo: true, repeat: 4 }); return; }
            if (o && this.vivo(o.cont)) {
                this.tw({ targets: o, wob: 0.1, duration: 90, yoyo: true, repeat: 5 });
                o.aura.setTint(0xfff3a8).setAlpha(0.8);
                this.chispas(o.cont.x, o.cont.y - 50, 0xfff3a8, 1, 8);
                if (nivel >= 2 && !o.activo) this.poner(o, "icono", ICO[c.tipo]);
            }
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
            this.entradaOn = false; this.arr = null; this.kb = null; this.dwell = null;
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
            var todo = [].concat(this.objs.map(function (o) { return o.cont; }), this.items.map(function (p) { return p.cont; }), this.extras);
            await Promise.all(todo.map(function (g) { return self.vivo(g) ? self.tw({ targets: g, alpha: 0, duration: 450 }) : null; }));
        }

        limpiarRonda() {
            var self = this;
            this.objs.forEach(function (o) { self.quitarObjeto(o); });
            this.objs = [];
            this.items.forEach(function (p) { self.quitar(p.cont); });
            this.items = [];
            this.extras.forEach(function (g) { self.quitar(g); });
            this.extras = []; this.hueco = null; this.baul = null;
            this.arr = null; this.hover = null; this.foco = null; this.kb = null; this.dwell = null; this.ocupado = false; this.hechos = [];
            this.reloj = null; if (this.txtBarra) this.txtBarra.setVisible(false); if (this.gBarra) this.gBarra.clear(); if (this.gAyuda) this.gAyuda.clear();
            if (this.velo) { this.velo.setAlpha(0); this.velo.setFillStyle(0x000000, 1); }
        }

        /**
         * Cierre «El desfile»: el duende, ya amigo, baila y los objetos de todas las rondas desfilan saltando en una fila larga, entre fuegos de luz.
         */
        async galeria() {
            var self = this;
            this.entradaOn = false; this.arr = null;
            await this.despejar();
            this.limpiarRonda();
            var vistos = {}, lista = [];
            this.fotos.forEach(function (f) { f.forEach(function (q) { if (!vistos[q.id]) { vistos[q.id] = 1; lista.push(q); } }); });
            lista = lista.slice(0, 11);
            var d = this.img("duende", 800, 760).setDepth(PRO.fx - 1).setOrigin(0.5, 1).setScale(0).setAlpha(0);
            this.duende = d;
            sonar("risa");
            await this.tw({ targets: d, scale: 1.25, alpha: 1, duration: 600, ease: "Back.easeOut" });
            this.finalObjs = lista.map(function (q, i) {
                var o = self.crearObjeto(q.id, q.color, -200, 560, 1.05, PRO.obra + 6);
                o.cont.setScale(1.05); o.desfile = i; return o;
            });
            this.finalOn = true; this.fuegosOn = true;
            this.tdesfile = 0; this.nDesfile = this.finalObjs.length;
            sonar("final");
            (function lanzar() { if (!self.fuegosOn || !self.scene) return; self.fuego(azar(150, 1450), azar(130, 300)); setTimeout(lanzar, azar(420, 820)); })();
            await sleep(3400 + 360 * lista.length);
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

            // objetos: respiran; los que celebran saltan; el que se arrastra sigue al dedo
            this.objs.forEach(function (o) {
                if (!self.vivo(o.cont) || o.desfile !== undefined || o.vuela) return;
                var salto = 0;
                if (o.hop >= 0) { o.hop += dt; salto = -Math.abs(Math.sin(o.hop * 9)) * 22 * Math.max(0, 1 - o.hop / 1.1); if (o.hop > 1.1) o.hop = -1; }
                if (!o.drag && !self.ocupado) { o.cont.x = o.bx; o.cont.y = o.by + Math.sin(t * 1.8 + o.fase) * 4 + salto; }
                if (!o.aparece) {
                    var resp = 1 + 0.03 * Math.sin(t * 2.1 + o.fase);
                    o.cont.setScale(o.esc * o.k * resp * (1 + o.bump) * (o.ver ? 1.08 : 1));
                }
                o.sp.setRotation(o.rot); o.cont.setRotation(o.wob * Math.sin(t * 38) + (o.drag ? 0.06 * Math.sin(t * 9) : 0));
                if (o.ver) o.aura.setAlpha(0.7);
                else if (o.activo) o.aura.setAlpha(0.55 + 0.2 * Math.sin(t * 6));
                else if (o.aura.alpha > 0.16 && o.hop < 0) o.aura.setAlpha(Math.max(0.14, o.aura.alpha - dt * 0.5));
                if (!o.drag && !self.ocupado) o.cont.setDepth(PRO.obra + o.by / 1000);
            });
            // adornos (íconos y palomitas) siguen a su objeto
            this.extras.forEach(function (g) {
                if (!g.sigue || !self.vivo(g)) return;
                var o = g.sigue; if (!self.vivo(o.cont)) return;
                g.setPosition(o.cont.x + g.dx * o.esc, o.cont.y + g.dy * o.esc * Math.max(0.7, o.k));
                if (g.clave === "icono") g.setRotation(0.12 * Math.sin(t * 4));
            });
            // objetos del baúl: se mecen; los que «laten» por la ayuda palpitan
            this.items.forEach(function (p) {
                if (!self.vivo(p.cont)) return;
                if (!p.drag) p.cont.y = p.y + Math.sin(t * 1.6 + p.fase) * 3;
                if (p.latido) {
                    var f = 0.5 + 0.5 * Math.sin(t * 7);
                    p.aura.setAlpha(0.15 + 0.4 * f);
                    if (!p.t0) p.t0 = t;
                    if (t - p.t0 > (p.latido === 2 ? 3 : 1.4)) { p.latido = 0; p.t0 = 0; p.aura.setAlpha(0); }
                }
            });
            if (this.dwell && Date.now() - this.dwell.t0 >= this.dwell.ms && !this.arr) this.decidirColor();
            this.dibujarAyuda();

            // ayuda: lo que cambió se agita si el niño se detiene o falla varias veces
            if (this.entradaOn && this.ayudaAuto && this.ronda && !this.ocupado && !this.arr && !this.dwell) {
                var pend = this.pendientes().map(function (c) { return c.hueco; });
                var info = R.ayuda(this.ayudaEst, dtMs, pend);
                if (info.dar) {
                    this.ayudasDadas++;
                    R.ayudaDada(this.ayudaEst);
                    var cc = this.pendientes().filter(function (c) { return c.hueco === info.objetivo; })[0] || this.pendientes()[0];
                    if (cc) this.agitar(cc, info.nivel);
                    emitir("ayuda", { motivo: info.motivo, objetivo: info.objetivo, nivel: info.nivel, n: this.ayudasDadas });
                }
            }

            this.animarVivo(dt, t);
            if (this.finalOn && this.finalObjs) this.animarDesfile(dt, t);
            if (this.halo && this.halo.active) this.halo.rotation += dt * 0.4;
            if (this.insigniaIm && this.insigniaIm.active) this.insigniaIm.setScale(0.7 + 0.025 * Math.sin(t * 2.2));
        }

        /** Fila larga de objetos saltando de izquierda a derecha, mientras el duende baila al centro. */
        animarDesfile(dt, t) {
            var self = this, n = this.nDesfile || 1, vel = 190, sep = 190, ciclo = sep * n + 500;
            this.tdesfile += dt;
            this.finalObjs.forEach(function (o) {
                if (!self.vivo(o.cont)) return;
                var x = (self.tdesfile * vel - o.desfile * sep) % ciclo;
                x = x < 0 ? x + ciclo : x;
                var salto = Math.abs(Math.sin(t * 6 + o.desfile * 0.9)) * 38;
                o.cont.x = -180 + x; o.cont.y = 590 - salto; o.cont.setRotation(0.1 * Math.sin(t * 6 + o.desfile));
                o.cont.setDepth(PRO.obra + 6);
            });
            if (this.duende && this.duende.active) { this.duende.y = 770 - Math.abs(Math.sin(t * 4)) * 60; this.duende.setRotation(0.1 * Math.sin(t * 4)); }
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

        /** Anillo del elemento enfocado con el teclado y arco de espera del color. */
        dibujarAyuda() {
            var g = this.gAyuda;
            g.clear();
            if (this.dwell && this.dwell.o && this.vivo(this.dwell.o.cont)) {
                var d = this.dwell, f = clamp((Date.now() - d.t0) / d.ms, 0, 1), rr = d.o.D * d.o.esc * d.o.k * 0.62;
                g.lineStyle(9, 0xffffff, 0.35); g.strokeCircle(d.o.cont.x, d.o.cont.y, rr);
                g.lineStyle(9, 0xffd43b, 0.95); g.beginPath(); g.arc(d.o.cont.x, d.o.cont.y, rr, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); g.strokePath();
            }
            if (!this.entradaOn || !this.foco) return;
            var lista = this.listaFoco(), f2 = lista[this.foco.i];
            if (!f2) return;
            g.lineStyle(8, 0xfff3a8, 0.95);
            if (f2.item) g.strokeCircle(f2.item.cont.x, f2.item.cont.y, D_BAND * 0.66);
            else g.strokeCircle(f2.obj.cont.x, f2.obj.cont.y, D_OBRA * 0.66 * f2.obj.esc * f2.obj.k);
        }

        animarVivo(dt, t) {
            if (this.lampara) this.lampara.setAlpha(0.32 + 0.05 * Math.sin(t * 1.9));
            if (this.haz) this.haz.setAlpha(0.8 + 0.2 * Math.sin(t * 0.8));
            if (this.sol) this.sol.setAlpha(0.27 + 0.06 * Math.sin(t * 1.7));
            this.nubes.forEach(function (n) {
                if (n.ola !== undefined) { n.im.x += Math.sin(t * 0.7 + n.ola * 3) * 0.4; n.im.setAlpha(0.45 + 0.35 * Math.sin(t * 1.1 + n.ola * 2)); n.im.y = 302 + Math.sin(t * 0.9 + n.ola) * 5; return; }
                n.im.x += n.v * dt;
                if (n.im.x > 1900) n.im.x = -300;
            });
            this.motas.forEach(function (m) {
                m.im.setAlpha(0.16 + 0.18 * Math.sin(t * 1.3 + m.f));
                m.im.x += m.vx * dt; m.im.y += m.vy * dt;
                if (m.im.y < m.y0) m.im.y = m.y1; if (m.im.y > m.y1) m.im.y = m.y0; if (m.im.x < m.x0) m.im.x = m.x1; if (m.im.x > m.x1) m.im.x = m.x0;
            });
        }

        /** El gesto correcto, hecho por el programa (demo y pruebas): mismo camino de resolución que el dedo. */
        async gestoAuto(o, c) {
            if (!o.activo) this.activar(o, c);
            if (c.tipo === "color") {
                var guard = 0;
                while (o.color !== c.de && guard++ < 12) { this.cicloColor(o, c); await sleep(260); }
                this.dwell = null;
                return this.resolver(c, o);
            }
            if (c.tipo === "tamano") { await this.tw({ targets: o, k: 1, duration: 800, ease: "Sine.easeInOut" }); return this.resolver(c, o); }
            if (c.tipo === "giro") { await this.tw({ targets: o, rot: 0, duration: 800, ease: "Sine.easeInOut" }); return this.resolver(c, o); }
            if (c.tipo === "lugar") { var otro = this.objDe(c.id === o.id ? c.con : c.id); o.drag = true; await this.tw({ targets: o.cont, x: otro.bx, y: otro.by, duration: 700, ease: "Sine.easeInOut" }); return this.resolver(c, o, { otro: otro }); }
            if (c.tipo === "nuevo") { o.drag = true; await this.tw({ targets: o.cont, x: o.bx + 340, y: o.by - 40, duration: 600, ease: "Sine.easeInOut" }); return this.resolver(c, o); }
            if (c.tipo === "falta") {
                var it = this.items.filter(function (q) { return q.id === c.id; })[0];
                if (!it) return null;
                it.drag = true; await this.tw({ targets: it.cont, x: this.hueco.x, y: this.hueco.y, duration: 800, ease: "Sine.easeInOut" });
                return this.resolver(c, null, { it: it });
            }
            return null;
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
            S.tema = e.tema || ["cuarto", "jardin", "playa"][S.esc] || "cuarto";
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
            else { escena.arr = null; escena.foco = null; escena.kb = null; escena.dwell = null; }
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
        pendientes: function () { return escena ? escena.pendientes().map(function (c) { return { id: c.id, tipo: c.tipo }; }) : []; },
        fallos: function () { return escena ? escena.fallos : 0; },
        galeria: conEscena(function () { return escena.galeria(); }),
        pararFuegos: function () { if (escena) escena.pararFuegos(); },
        insignia: conEscena(function (nivel, nombre) { return escena.insignia(nivel, nombre); }),
        /** Demo: la mano toca un objeto (la demo bloquea el dedo; esto salta el bloqueo). */
        demoTocar: conEscena(function (id) {
            var o = escena.objDe(id), c = o && R.cambioDe(escena.ronda, id);
            if (!o) return Promise.resolve();
            if (c && escena.pend(c)) { if (!o.activo) escena.activar(o, c); return Promise.resolve(); }
            escena.chequear(o); return Promise.resolve();
        }),
        /** Demo: el gesto correcto del objeto que cambió, hecho por la mano. */
        demoResolver: conEscena(function (id) {
            var o = escena.objDe(id), c = o && R.cambioDe(escena.ronda, id);
            if (!o || !c) return Promise.resolve();
            return escena.gestoAuto(o, c);
        }),
        /** Coordenadas de pantalla: obj:<id> (centro) | borde:<id> (borde derecho, para estirar) | hueco | item:<id>. */
        puntoDe: function (id) {
            if (!escena) return null;
            var m = String(id).split(":"), o;
            if (m[0] === "obj") { o = escena.objDe(m[1]); return o ? aPantalla(o.cont.x, o.cont.y) : null; }
            if (m[0] === "borde") { o = escena.objDe(m[1]); return o ? aPantalla(o.cont.x + o.D * o.esc * o.k * 0.5, o.cont.y) : null; }
            if (m[0] === "hueco") return escena.hueco ? aPantalla(escena.hueco.x, escena.hueco.y) : null;
            if (m[0] === "item") { var it = escena.items.filter(function (q) { return q.id === m[1]; })[0]; return it ? aPantalla(it.cont.x, it.cont.y) : null; }
            return null;
        },
        aPantalla: aPantalla,
        probar: {
            escena: function () { return escena; },
            /** Toca un objeto como lo haría el dedo (comprobar «igual» o activar el cambio). */
            tocar: function (id) {
                var o = escena && escena.objDe(id);
                if (!o) return false;
                var m = { x: o.cont.x, y: o.cont.y }, c = R.cambioDe(escena.ronda, id);
                if (!c || !escena.pend(c)) { escena.chequear(o); return "igual"; }
                escena.empezarGesto(o, c, m); escena.arr = null; return c.tipo;
            },
            /** Hace el gesto correcto con el mismo camino de resolución que el dedo. */
            resolver: function (id) {
                var o = escena && escena.objDe(id), c = o && R.cambioDe(escena.ronda, id);
                if (!o || !c) return Promise.resolve(false);
                return escena.gestoAuto(o, c).then(function () { return true; });
            },
            /** Hace un gesto equivocado a propósito. */
            errar: function (id) {
                var o = escena && escena.objDe(id), c = o && R.cambioDe(escena.ronda, id);
                if (!o || !c) return false;
                if (c.tipo === "tamano") { o.k = c.factor < 1 ? 1.9 : 0.5; escena.soltarTamano(o, c, true); }
                else if (c.tipo === "giro") { o.rot = 1.6; escena.soltarGiro(o, c, true); }
                else if (c.tipo === "color") { var mal = c.ciclo.filter(function (x) { return x !== c.de; })[0]; o.color = mal; escena.dwell = { o: o, c: c, t0: 0, ms: 1 }; escena.decidirColor(); }
                else if (c.tipo === "nuevo") { escena.soltarNuevo(o, c, true); }
                else if (c.tipo === "lugar") { var otro = escena.objs.filter(function (q) { return q.id !== c.id && q.id !== c.con; })[0]; o.cont.setPosition(otro.bx, otro.by); escena.soltarLugar(o, c, { x: otro.bx, y: otro.by }, true); }
                return c.tipo;
            },
            /** Suelta un objeto equivocado del baúl sobre el hueco. */
            errarFalta: function () {
                var f = escena.pendCambio("falta"), it = escena.items.filter(function (q) { return q.id !== f.id; })[0];
                if (!it) return false;
                it.cont.setPosition(escena.hueco.x, escena.hueco.y); escena.soltarItem(it, { x: escena.hueco.x, y: escena.hueco.y }, true); return true;
            },
            info: function () {
                var e = escena;
                return {
                    entradaOn: e.entradaOn, k: +e.k.toFixed(3), errores: e.errores, fallos: e.fallos, hechos: e.hechos.map(function (c) { return c.tipo; }), historial: e.historial.slice(), ocupado: e.ocupado,
                    objs: e.objs.map(function (o) { return { id: o.id, color: o.color, kk: +o.k.toFixed(2), rot: +gradosDe(o.rot).toFixed(0), x: Math.round(o.cont.x), y: Math.round(o.cont.y), activo: o.activo, marcado: o.marcado }; }),
                    items: e.items.map(function (p) { return { id: p.id, x: Math.round(p.cont.x), y: Math.round(p.cont.y) }; }),
                    hueco: e.hueco ? { id: e.hueco.id, x: Math.round(e.hueco.x), y: Math.round(e.hueco.y) } : null
                };
            }
        }
    };

    global.EscenaCambio = API;
})(window);
