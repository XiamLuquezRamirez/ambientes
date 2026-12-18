/**
 * EscenaEstrella — «La Aparición de la Estrella» (Phaser 4, mundo de diseño 1600 × 900 encajado en cualquier pantalla horizontal).
 *
 * Un estudio de fotos: la foto (con marco) muestra unos objetos que «respiran» mientras corre la barra de observación. La cámara dispara
 * (flash) o se apagan las luces: en ese instante llega un visitante sorpresa a un puesto libre de la foto. La foto nueva sale cubierta por
 * una niebla (vapor, escarcha, papel de estraza o purpurina) que el niño BORRA de verdad frotando con el dedo (canvas con destination-out).
 * Al verla, arrastra el sello «¡NUEVO!» hasta el objeto que antes no estaba (o lo toca). Si acierta, el sello deja su marca y el visitante
 * celebra; si no, el objeto se balancea y queda con una palomita («ya estaba»). La escena anima y avisa; no decide el flujo ni habla.
 *
 *   configurar(nivel)           parámetros por edad (ayuda, cuánto hay que frotar).
 *   prepararRonda(ronda)        limpia lo anterior y deja el estudio con el marco vacío.
 *   mostrarFoto(ronda, ms)      los objetos aparecen en la foto y corre la barra de observación.
 *   tomarFoto()                 flash o apagón: llega el visitante, la foto se cubre de niebla (y la miniatura vuela a su rincón, si la hay).
 *   revelar()                   resuelve cuando el niño frotó lo suficiente (la niebla se disuelve) y aparece el sello.
 *   entrada(on)                 dedo/teclado activos.
 *   celebrarRonda(estrellas) · despejar() · limpiarRonda() · galeria() · insignia(nivel, nombre) · pararFuegos()
 * Eventos (al): ayuda {tipo:"frotar"|"sellar", motivo, nivel, n, miniatura}, revelada {}, error {id, repetido?}, acierto {id, errores}.
 * Cada animación que espera script.js devuelve una Promise con respaldo por tiempo (con la pestaña oculta los tweens no corren).
 */
(function (global) {
    "use strict";

    var Phaser = global.Phaser, G = global.GraficosEstrella, R = global.ReglasEstrella;
    var W = 1600, H = 900;
    var V = G ? G.VENTANA : { w: 1000, h: 520, FW: 1120, FH: 680, fx: 60, fy: 60 };
    var PRO = { fondo: 0, vivo: 3, camara: 5, papel: 6, puesto: 7, obra: 8, marca: 12, niebla: 20, marco: 25, mini: 28, bandeja: 30, sello: 40, fx: 75, hud: 70, texto: 78, apagon: 85, flash: 90, negro: 100 };
    var COLORES = [0xff6b6b, 0xffd43b, 0x51cf66, 0x4dabf7, 0xcc5de8, 0xff922b, 0xffffff];
    var CEL = 40, GX = V.w / CEL, GY = Math.ceil(V.h / CEL), MEDIA = 2;     // celdas de progreso (mundo) y escala de la niebla (mundo / lienzo)

    var cb = {};
    var S = { cfg: null, juego: {}, esc: 0, params: null, tema: "estudio" };
    var juego = null, escena = null, el = null, espera = null;

    function emitir(n, d) { if (cb[n]) { try { cb[n](d); } catch (e) { console.error("[Estrella] evento " + n, e); } } }
    function sonar(n, a) { var s = global.SonidosEstrella; if (s && typeof s[n] === "function") { try { s[n](a); } catch (e) { /* sin audio */ } } }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function azar(a, b) { return a + Math.random() * (b - a); }
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function dist(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }

    class Escena extends Phaser.Scene {
        constructor() { super({ key: "estrella" }); }

        create() {
            escena = this;
            var self = this;
            G.claves(S.tema).forEach(function (k) { if (!self.textures.exists(k)) self.textures.addCanvas(k, G.lienzo(k, { tema: S.tema })); });
            this.t = 0; this.k = 1; this.pausado = false;
            this.ronda = null; this.objs = []; this.extras = []; this.pads = [];
            this.fase = "nada"; this.entradaOn = false; this.ayudaAuto = true; this.ayudasDadas = 0; this.errores = 0;
            this.frot = null; this.arr = null; this.foco = -1; this.hecho = false;
            this.historial = []; this.reloj = null; this.ayudaEst = R.crearEstadoAyuda(S.params);
            this.nubes = []; this.motas = []; this.vivos = []; this.fuegosOn = false; this.quieto = 0;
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
            this.flash = this.add.rectangle(800, 450, 3600, 2400, 0xffffff, 1).setDepth(PRO.flash).setAlpha(0);
            this.apagon = this.add.rectangle(800, 450, 3600, 2400, 0x050310, 1).setDepth(PRO.apagon).setAlpha(0);
            this.cargarObjetos().then(function () { if (espera) { var r = espera; espera = null; r(true); } });
        }

        // ---------------------------------------------------------------- ayudas
        img(k, x, y) { return this.add.image(x, y, this.textures.exists(k) ? k : "punto"); }
        /** Textura bajo demanda (marcos y nieblas no se hornean hasta que hacen falta). */
        asegurar(k, fab) { if (!this.textures.exists(k)) this.textures.addCanvas(k, fab ? fab() : G.lienzo(k, { tema: S.tema })); return k; }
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
            var tema = S.tema, i;
            if (tema === "cielo") {
                for (i = 0; i < 5; i++) this.nubes.push({ im: this.img("nube", azar(-100, 1700), azar(40, 260)).setDepth(PRO.vivo).setAlpha(0.9).setScale(azar(0.6, 1.1)), v: azar(6, 16) });
                for (i = 0; i < 14; i++) this.vivos.push({ im: this.img("sparkle", azar(40, 1560), azar(30, 560)).setDepth(PRO.vivo).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff3a8).setScale(azar(0.2, 0.5)).setAlpha(0), f: azar(0, 6), v: azar(0.6, 1.4) });
            } else if (tema === "detective") {
                this.haz = this.img("glow", 800, 560).setDepth(PRO.vivo).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffd98a).setDisplaySize(1300, 700).setAlpha(0.2);
                for (i = 0; i < 40; i++) this.motas.push({ im: this.img("mota", azar(80, 1500), azar(120, 780)).setDepth(PRO.vivo + 1).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff1c9).setScale(azar(0.4, 0.95)).setAlpha(0.2), vx: azar(-6, 8), vy: azar(-8, 3), f: azar(0, 6) });
            } else {
                this.haz = this.img("glow", 800, 320).setDepth(PRO.vivo).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffe9c0).setDisplaySize(1500, 640).setAlpha(0.22);
                for (i = 0; i < 26; i++) this.motas.push({ im: this.img("mota", azar(40, 1560), azar(60, 780)).setDepth(PRO.vivo + 1).setBlendMode(Phaser.BlendModes.ADD).setTint(COLORES[i % COLORES.length]).setScale(azar(0.5, 1.1)).setAlpha(0.18), vx: azar(-5, 5), vy: azar(2, 9), f: azar(0, 6) });
            }
        }

        armarHud() {
            this.gBarra = this.add.graphics().setDepth(PRO.hud);
            this.gAyuda = this.add.graphics().setDepth(PRO.hud);
            this.txtBarra = this.add.text(800, 84, "", { fontFamily: "Fredoka, Arial Rounded MT Bold, Arial", fontSize: "30px", fontStyle: "700", color: "#fff3bf", stroke: "#1b1030", strokeThickness: 7 }).setOrigin(0.5).setDepth(PRO.texto).setVisible(false);
        }

        // ---------------------------------------------------------------- geometría de la ronda
        /** Posición del mundo de un puesto de la foto. */
        puestoXY(q) { var p = this.ronda.puestos[q]; return { x: this.win.x + p.x * V.w, y: this.win.y + p.y * V.h }; }

        crearObjeto(id, x, y, D, prof) {
            var cont = this.add.container(x, y).setDepth(prof || PRO.obra);
            var sombra = this.img("glow", 0, D * 0.52).setTint(0x000000).setAlpha(0.28).setDisplaySize(D * 1.0, D * 0.2);
            var aura = this.img("glow", 0, 0).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setDisplaySize(D * 2.0, D * 2.0);
            var sp = this.img("o_" + id, 0, 0).setDisplaySize(D, D);
            cont.add([sombra, aura, sp]);
            return { id: id, cont: cont, sombra: sombra, aura: aura, sp: sp, D: D, x: x, y: y, bx: x, by: y, fase: azar(0, 6), hop: -1, visto: false, badge: null, nuevo: false };
        }
        quitarObjeto(o) { if (o && o.cont && o.cont.scene) o.cont.destroy(); if (o && o.badge && o.badge.scene) o.badge.destroy(); }

        configurarNivel(nivel) { S.params = R.parametrosNivel(S.cfg, nivel); this.ayudaEst = R.crearEstadoAyuda(S.params); }

        /** Marco, papel de la foto, puestos, cámara, bandeja del sello: el estudio de la ronda, todavía vacío. */
        prepararRonda(r) {
            var self = this;
            this.limpiarRonda();
            this.ronda = r; this.fase = "preparada"; this.hecho = false;
            this.ayudaEst = R.crearEstadoAyuda(S.params); this.ayudasDadas = 0; this.errores = 0;
            var der = r.lado !== "izq";
            this.win = { x: (der ? 780 : 820) - V.w / 2, y: 470 - V.h / 2, cx: der ? 780 : 820, cy: 470 };
            this.col = der ? 1460 : 140; this.colCam = der ? 100 : 1500; this.camY = der ? 770 : 700;
            var sombra = this.img("glow", this.win.cx, this.win.cy + 330).setTint(0x000000).setAlpha(0.0).setDisplaySize(1300, 160).setDepth(PRO.papel - 1);
            this.papel = this.img("papel", this.win.x, this.win.y).setOrigin(0, 0).setDepth(PRO.papel).setAlpha(0);
            this.marcoSp = this.img(this.asegurar("marco_" + r.marco), this.win.cx, this.win.cy).setOrigin(0.5, (V.fy + V.h / 2) / V.FH).setDepth(PRO.marco).setAlpha(0);
            this.extras.push(sombra, this.papel, this.marcoSp);
            this.pads = r.puestos.map(function (p, q) {
                var xy = self.puestoXY(q), pad = self.img("puesto", xy.x, xy.y + r.D * 0.46).setDepth(PRO.puesto).setAlpha(0).setDisplaySize(r.D * 1.15, r.D * 0.58);
                self.extras.push(pad);
                return pad;
            });
            this.camaraSp = this.img("camara", this.colCam, this.camY).setOrigin(0.5, 0.97).setScale(0.56).setDepth(PRO.camara).setAlpha(0);
            this.bandeja = this.img("tintero_" + r.sello, this.col, 668).setDepth(PRO.bandeja).setAlpha(0).setScale(0.82);
            this.extras.push(this.camaraSp, this.bandeja);
            [this.papel, this.marcoSp].concat(this.pads, [this.camaraSp, this.bandeja]).forEach(function (g, i) { self.tw({ targets: g, alpha: g === self.pads[0] || self.pads.indexOf(g) >= 0 ? 0.9 : 1, duration: 420, delay: i * 24 }); });
            this.tw({ targets: sombra, alpha: 0.22, duration: 500 });
        }

        /** Los objetos aparecen con luz y se quedan «respirando» mientras corre la barra de observación. */
        async mostrarFoto(r, ms) {
            var self = this;
            if (!this.ronda || this.ronda !== r || !this.papel) this.prepararRonda(r);
            this.fase = "observa";
            this.txtBarra.setText((S.cfg.textos || {}).barra || "").setVisible(true);
            r.obras.forEach(function (id, i) {
                var xy = self.puestoXY(r.puestoObra[i]);
                var o = self.crearObjeto(id, xy.x, xy.y, r.D, PRO.obra + xy.y / H);
                o.fase = r.fases[i] || azar(0, 6); o.aura.setTint(0xffe9a8).setAlpha(0.14); o.slot = r.puestoObra[i];
                o.cont.setScale(0); self.objs.push(o);
                self.tw({ targets: o.cont, scaleX: 1, scaleY: 1, duration: 420, delay: 200 + 150 * i, ease: "Back.easeOut" });
                setTimeout(function () { if (self.vivo(o.cont)) sonar("aparece"); }, 200 + 150 * i);
            });
            this.reloj = { t0: Date.now(), ms: ms, seg: -1 };
            await sleep(ms);
            this.reloj = null;
            this.txtBarra.setVisible(false);
            this.gBarra.clear();
        }

        // ---------------------------------------------------------------- foto tomada: llega el visitante y todo se cubre de niebla
        crearMiniatura(r) {
            var self = this, c = this.add.container(this.win.cx, this.win.cy).setDepth(PRO.mini);
            var pap = this.img("papel", 0, 0).setOrigin(0.5, 0.5);
            c.add(pap);
            this.objs.forEach(function (o) { if (!o.nuevo) c.add(self.img("o_" + o.id, o.x - self.win.cx, o.y - self.win.cy).setDisplaySize(o.D, o.D)); });
            c.add(this.img(this.asegurar("marco_" + r.marco), 0, 0).setOrigin(0.5, (V.fy + V.h / 2) / V.FH));
            this.mini = c;
            this.extras.push(c);
            return c;
        }

        async tomarFoto() {
            var self = this, r = this.ronda, flash = r.camara !== "apagon", i;
            this.fase = "cubriendo"; this.txtBarra.setVisible(false); this.reloj = null; this.gBarra.clear();
            if (r.miniatura) this.crearMiniatura(r);
            var cam = this.camaraSp;
            // el visitante llega a su puesto libre (queda escondido bajo la niebla)
            var llegar = function () {
                var xy = self.puestoXY(r.puestoVisitante), o = self.crearObjeto(r.visitante, xy.x, xy.y, r.D, PRO.obra + xy.y / H);
                o.nuevo = true; o.slot = r.puestoVisitante; o.aura.setTint(0xffe9a8).setAlpha(0.14); self.objs.push(o);
                self.armarNiebla(r);
            };
            if (flash) {
                this.tw({ targets: cam, scale: 0.64, duration: 140, yoyo: true });
                sonar("flash");
                var fl = this.img("glow", cam.x - 45, cam.y - 262).setDepth(PRO.fx).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfffbd0).setScale(0.3).setAlpha(1);
                this.tw({ targets: fl, scale: 7, alpha: 0, duration: 520, onComplete: function () { fl.destroy(); } });
                await this.tw({ targets: this.flash, alpha: 1, duration: 90 });
                llegar();
                if (this.mini) this.mini.setScale(1);
                await this.tw({ targets: this.flash, alpha: 0, duration: 520 });
            } else {
                sonar("apagon");
                await this.tw({ targets: this.apagon, alpha: 0.96, duration: 520 });
                llegar();
                for (i = 0; i < 3; i++) { await sleep(420); sonar("pop"); }
                await sleep(320);
                sonar("enciende");
                await this.tw({ targets: this.apagon, alpha: 0.5, duration: 120, yoyo: true, repeat: 1 });
                await sleep(200);
                await this.tw({ targets: this.apagon, alpha: 0, duration: 520 });
            }
            if (this.mini) {
                var m = this.mini, d = this.col;
                sonar("vuela");
                this.tw({ targets: m, x: d, y: 255, scale: 0.22, duration: 700, ease: "Cubic.easeInOut" });
                await sleep(300);
            }
            this.fase = "niebla";
        }

        /** Lienzo de niebla del tamaño de la foto (a media resolución), con su rejilla de progreso. */
        armarNiebla(r) {
            var w = V.w / MEDIA, h = V.h / MEDIA, key = "niebla_" + Date.now();
            this.nieblaKey = key;
            this.nieTex = this.textures.createCanvas(key, w, h);
            this.nieCtx = this.nieTex.getContext();
            this.nieCtx.drawImage(G.niebla(r.revelado, w, h), 0, 0);
            this.nieTex.refresh();
            this.nie = this.add.image(this.win.x, this.win.y, key).setOrigin(0, 0).setScale(MEDIA).setDepth(PRO.niebla);
            this.extras.push(this.nie);
            this.celdas = new Uint8Array(GX * GY); this.limpias = 0; this.progreso = 0; this.sucio = false;
            this.pincel = G.pincel();
            this.rBrocha = (S.params && S.params.nivel === "5") ? 62 : 74;       // radio en el mundo
            this.frotado = 0; this.ultimoFrote = Date.now();
        }

        /** Borra un círculo suave (mundo) y marca las celdas tocadas. */
        borrarEn(x, y) {
            if (!this.nie || !this.nie.scene) return;
            var lx = x - this.win.x, ly = y - this.win.y, rr = this.rBrocha, c = this.nieCtx;
            if (lx < -rr || ly < -rr || lx > V.w + rr || ly > V.h + rr) return;
            c.globalCompositeOperation = "destination-out";
            c.drawImage(this.pincel, (lx - rr) / MEDIA, (ly - rr) / MEDIA, rr * 2 / MEDIA, rr * 2 / MEDIA);
            c.globalCompositeOperation = "source-over";
            this.sucio = true;
            var q = rr * 0.85, i0 = Math.max(0, Math.floor((lx - q) / CEL)), i1 = Math.min(GX - 1, Math.floor((lx + q) / CEL)), j0 = Math.max(0, Math.floor((ly - q) / CEL)), j1 = Math.min(GY - 1, Math.floor((ly + q) / CEL));
            for (var j = j0; j <= j1; j++) for (var i = i0; i <= i1; i++) {
                var k = j * GX + i;
                if (this.celdas[k]) continue;
                var dx = i * CEL + CEL / 2 - lx, dy = j * CEL + CEL / 2 - ly;
                if (dx * dx + dy * dy <= q * q) { this.celdas[k] = 1; this.limpias++; }
            }
            this.progreso = this.limpias / (GX * GY);
        }
        trazo(x0, y0, x1, y1) {
            var d = dist(x0, y0, x1, y1), n = Math.max(1, Math.ceil(d / (this.rBrocha * 0.4)));
            for (var s = 1; s <= n; s++) this.borrarEn(x0 + (x1 - x0) * s / n, y0 + (y1 - y0) * s / n);
            this.ultimoFrote = Date.now(); this.ayudaEst.inactivoMs = 0;
            this.frotado += d;
            if (d > 3) this.polvillo(x1, y1);
            if (this.progreso >= S.params.umbral && this.fase === "frotar") this.terminarRevelado();
        }
        polvillo(x, y) {
            if (this.t - (this.ultPolvo || 0) < 0.05) return;
            this.ultPolvo = this.t;
            var col = [0xffffff, 0xbfe6ff, 0xfff3a8][Math.floor(Math.random() * 3)];
            var e = this.img("sparkle", x + azar(-30, 30), y + azar(-30, 30)).setDepth(PRO.fx).setBlendMode(Phaser.BlendModes.ADD).setTint(col).setScale(0.15).setAlpha(0.9);
            this.tw({ targets: e, y: e.y - azar(20, 50), scale: azar(0.2, 0.4), alpha: 0, duration: azar(380, 620), onComplete: function () { e.destroy(); } });
            if (this.t - (this.ultSonFrote || 0) > 0.16) { this.ultSonFrote = this.t; sonar("frota"); }
        }

        /** Resuelve cuando se frotó lo suficiente: la niebla restante se disuelve y llega el sello. */
        revelar() {
            var self = this;
            this.fase = "frotar";
            this.ayudaEst = R.crearEstadoAyuda(S.params); this.ayudasFrote = 0;
            this.ultimoFrote = Date.now();
            return new Promise(function (res) { self.espRev = res; });
        }
        async terminarRevelado() {
            if (this.fase !== "frotar") return;
            this.fase = "revelando"; this.frot = null;
            var self = this, nie = this.nie, res = this.espRev; this.espRev = null;
            sonar("revela");
            if (nie && nie.scene) await this.tw({ targets: nie, alpha: 0, duration: 650 });
            if (nie && nie.scene) nie.destroy();
            if (this.nieblaKey && this.textures.exists(this.nieblaKey)) this.textures.remove(this.nieblaKey);
            this.nie = null; this.nieblaKey = null;
            this.objs.forEach(function (o, i) { setTimeout(function () { if (self.vivo(o.cont)) self.chispas(o.x, o.y, 0xffffff, 0.6, 4); }, i * 70); });
            this.fase = "sellar";
            await this.mostrarSello();
            emitir("revelada", {});
            if (res) res(true);
        }
        async mostrarSello() {
            var r = this.ronda;
            if (this.sello && this.sello.scene) this.sello.destroy();
            this.selloRest = { x: this.col, y: 652 };
            this.sello = this.img("sello_" + r.sello, this.selloRest.x, this.selloRest.y).setOrigin(0.5, 0.93).setDepth(PRO.sello).setScale(0).setAlpha(1);
            this.extras.push(this.sello);
            sonar("aparece");
            await this.tw({ targets: this.sello, scale: 0.92, duration: 420, ease: "Back.easeOut" });
            this.selloBase = 0.92;
            this.ayudaEst = R.crearEstadoAyuda(S.params);
        }

        // ---------------------------------------------------------------- entrada: dedo, ratón y teclado
        entradaPermitida() { return this.entradaOn && !this.pausado; }

        objetoEn(x, y) {
            var mejor = null, md = 1e9;
            this.objs.forEach(function (o) { var d = dist(x, y, o.x, o.y); if (d < o.D * 0.62 && d < md) { md = d; mejor = o; } });
            return mejor;
        }
        cercano(x, y, radio) {
            var mejor = null, md = radio;
            this.objs.forEach(function (o) { var d = dist(x, y, o.x, o.y); if (d < md) { md = d; mejor = o; } });
            return mejor;
        }
        dentroVentana(m, m2) { return m.x > this.win.x - (m2 || 0) && m.x < this.win.x + V.w + (m2 || 0) && m.y > this.win.y - (m2 || 0) && m.y < this.win.y + V.h + (m2 || 0); }

        bajar(p) {
            if (!this.entradaPermitida()) return;
            var m = this.aMundo(p.x, p.y);
            this.ayudaEst.inactivoMs = 0;
            if (this.fase === "frotar") {
                if (this.dentroVentana(m, 60)) { this.frot = { x: m.x, y: m.y }; this.trazo(m.x, m.y, m.x, m.y); }
                return;
            }
            if (this.fase !== "sellar" || this.hecho || this.ocupado) return;
            if (this.sello && this.sello.scene && dist(m.x, m.y, this.sello.x, this.sello.y - 110) < 150 && this.selloReposo()) {
                this.arr = { dx: 0, dy: 0 };
                sonar("agarra");
                this.tw({ targets: this.sello, scale: 1.08, duration: 120 });
                this.sello.setPosition(m.x, m.y + 6).setDepth(PRO.sello + 3);
                return;
            }
            var o = this.objetoEn(m.x, m.y);
            if (o) this.intentar(o, "toque");
        }
        selloReposo() { return !this.selloVolando; }
        mover(p) {
            if (!this.entradaPermitida()) return;
            var m = this.aMundo(p.x, p.y);
            if (this.frot) { this.trazo(this.frot.x, this.frot.y, m.x, m.y); this.frot = { x: m.x, y: m.y }; return; }
            if (this.arr && this.sello && this.sello.scene) {
                this.sello.setPosition(m.x, m.y + 6);
                this.ayudaEst.inactivoMs = 0;
                var c = this.cercano(m.x, m.y, S.params.radioSello);
                this.candidato = c && !c.visto ? c : null;
            }
        }
        subir(p) {
            if (this.frot) { this.frot = null; return; }
            if (!this.arr) return;
            this.arr = null;
            var m = p ? this.aMundo(p.x, p.y) : { x: this.sello.x, y: this.sello.y };
            var c = this.cercano(m.x, m.y, S.params.radioSello);
            this.candidato = null;
            if (c) this.intentar(c, "sello");
            else this.volverSello(false);
        }
        teclado() {
            var self = this, kb = this.input.keyboard;
            if (!kb) return;
            kb.on("keydown", function (ev) {
                if (!self.entradaPermitida()) return;
                var k = ev.key;
                if (self.fase === "frotar") { if (k === "Enter" || k === " ") { ev.preventDefault(); self.frotarSolo(1600); } return; }
                if (self.fase !== "sellar" || self.hecho) return;
                var lista = self.objs.slice().sort(function (a, b) { return a.x - b.x || a.y - b.y; });
                if (k === "ArrowRight" || k === "ArrowDown") { ev.preventDefault(); self.foco = (self.foco + 1) % lista.length; sonar("pop"); }
                else if (k === "ArrowLeft" || k === "ArrowUp") { ev.preventDefault(); self.foco = (self.foco - 1 + lista.length) % lista.length; sonar("pop"); }
                else if ((k === "Enter" || k === " ") && self.foco >= 0 && lista[self.foco]) { ev.preventDefault(); self.intentar(lista[self.foco], "teclado"); }
                self.focoObj = lista[self.foco] || null;
            });
        }

        /** Frota la foto sola, en cuatro pasadas de izquierda a derecha (ayuda y teclado; la demo usa frotarRuta). */
        async frotarSolo(ms) {
            var self = this, w = this.win, filas = [0.14, 0.38, 0.62, 0.86], t0 = Date.now(), total = ms || 1200;
            this.entrada0 = this.entradaOn;
            while (Date.now() - t0 < total && this.fase === "frotar") {
                var f = (Date.now() - t0) / total, fila = Math.min(3, Math.floor(f * 4)), g = (f * 4) % 1;
                var x = w.x + (fila % 2 ? 1 - g : g) * V.w, y = w.y + filas[fila] * V.h;
                if (this.ultSolo) this.trazo(this.ultSolo.x, this.ultSolo.y, x, y); else this.borrarEn(x, y);
                this.ultSolo = { x: x, y: y };
                await sleep(30);
            }
            this.ultSolo = null;
        }
        /** Demo: la mano recorre la foto de (fx0, fy0) a (fx1, fy1) (fracciones de la ventana) y la niebla se borra por donde pasa. */
        async frotarRuta(pts, ms) {
            var w = this.win, t0 = Date.now(), n = pts.length - 1, ult = null;
            while (Date.now() - t0 < ms && this.fase === "frotar") {
                var f = Math.min(0.999, (Date.now() - t0) / ms), seg = Math.min(n - 1, Math.floor(f * n)), g = f * n - seg;
                var x = w.x + (pts[seg][0] + (pts[seg + 1][0] - pts[seg][0]) * g) * V.w, y = w.y + (pts[seg][1] + (pts[seg + 1][1] - pts[seg][1]) * g) * V.h;
                if (ult) this.trazo(ult.x, ult.y, x, y); else this.borrarEn(x, y);
                ult = { x: x, y: y };
                await sleep(30);
            }
        }

        // ---------------------------------------------------------------- sellar
        volverSello(rapido) {
            var self = this, s = this.sello;
            if (!s || !s.scene) return Promise.resolve();
            this.selloVolando = true;
            if (!rapido) sonar("vuela");
            s.setDepth(PRO.sello);
            return this.tw({ targets: s, x: this.selloRest.x, y: this.selloRest.y, scale: this.selloBase || 0.92, duration: rapido ? 200 : 380, ease: "Cubic.easeOut" }).then(function () { self.selloVolando = false; });
        }

        /** El niño sella un objeto (arrastrando el sello o tocando el objeto). */
        async intentar(o, modo) {
            if (this.fase !== "sellar" || this.hecho || this.ocupado || !this.vivo(o.cont)) return;
            if (o.visto) {
                this.ocupado = true;
                sonar("no");
                await this.tw({ targets: o.cont, angle: 5, duration: 70, yoyo: true, repeat: 2 });
                o.cont.angle = 0;
                if (modo !== "toque") await this.volverSello(false);
                this.ocupado = false;
                emitir("error", { id: o.id, repetido: true });
                return;
            }
            this.ocupado = true; this.arr = null; this.candidato = null; this.selloVolando = true;
            var s = this.sello, tipY = o.y + o.D * 0.3;
            s.setDepth(PRO.sello + 4);
            if (modo === "toque" || modo === "teclado" || modo === "demo") { sonar("vuela"); await this.tw({ targets: s, x: o.x, y: tipY - 120, scale: 1.1, duration: 340, ease: "Cubic.easeInOut" }); }
            else await this.tw({ targets: s, x: o.x, y: tipY - 120, duration: 140, ease: "Cubic.easeOut" });
            await this.tw({ targets: s, y: tipY, scale: 0.92, duration: 120, ease: "Cubic.easeIn" });
            sonar("estampa");
            this.cameras.main.shake(90, 0.003);
            var ev = R.evaluar(this.ronda, o.id);
            R.registrarIntento(this.ayudaEst, ev.ok);
            if (ev.ok) {
                this.hecho = true;
                var mk = this.img("marca_" + this.ronda.sello, o.x, o.y).setDepth(PRO.marca + 30).setRotation(-0.22).setAlpha(0.95).setScale(0.1);
                this.extras.push(mk);
                this.tw({ targets: mk, scale: o.D / 320 * 1.3, duration: 260, ease: "Back.easeOut" });
                o.hop = 0; o.aura.setTint(0xfff3a8).setAlpha(0.9);
                this.chispas(o.x, o.y, 0xffd43b, 1.5, 14); this.chispas(o.x, o.y, 0xffffff, 1, 10);
                sonar("nuevo");
                this.historial.push(o.id);
                var giro = this.tw({ targets: o.cont, angle: 360, duration: 800, ease: "Cubic.easeInOut" });
                await sleep(120);
                this.volverSello(true);
                await giro; o.cont.angle = 0;
                emitir("acierto", { id: o.id, errores: this.errores });
            } else {
                this.errores++;
                o.visto = true;
                sonar("no");
                this.tw({ targets: o.cont, angle: 7, duration: 70, yoyo: true, repeat: 3 }).then(function () { if (o.cont.scene) o.cont.angle = 0; });
                var b = this.img("visto", o.x + o.D * 0.38, o.y - o.D * 0.4).setDepth(PRO.marca + 31).setScale(0);
                o.badge = b; this.tw({ targets: b, scale: 0.8, duration: 300, ease: "Back.easeOut" });
                await sleep(260);
                await this.volverSello(false);
                emitir("error", { id: o.id, repetido: false });
            }
            this.selloVolando = false;
            this.ocupado = false;
        }

        // ---------------------------------------------------------------- ayuda (nunca resuelve: solo orienta)
        agitar(o, nivel) {
            sonar("pista");
            if (!o || !this.vivo(o.cont)) return;
            this.tw({ targets: o.cont, angle: 6, duration: 80, yoyo: true, repeat: 5 }).then(function () { if (o.cont.scene) o.cont.angle = 0; });
            this.chispas(o.x, o.y - o.D * 0.4, 0xfff3a8, 1, 8);
            o.aura.setTint(0xfff3a8).setAlpha(0.8);
            void nivel;
        }
        pulsarMini() {
            if (!this.mini || !this.mini.scene) return;
            sonar("pista");
            this.tw({ targets: this.mini, scale: 0.28, duration: 300, yoyo: true, repeat: 2 });
            this.chispas(this.mini.x, this.mini.y, 0xfff3a8, 1.2, 10);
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
        /** Los objetos de la foto celebran; aparecen las estrellas de la ronda (1 a 3) y estallan fuegos de luz. */
        async celebrarRonda(estrellas) {
            var self = this;
            this.entradaOn = false; this.arr = null;
            sonar("rondaLista");
            this.objs.forEach(function (o, i) {
                o.hop = 0; if (!o.nuevo) o.aura.setTint(0x7dff9a).setAlpha(0.35);
                setTimeout(function () { if (self.vivo(o.cont)) self.chispas(o.x, o.y, COLORES[i % COLORES.length], 0.9, 8); }, 100 + i * 120);
            });
            for (var i = 0; i < 2; i++) this.fuego(azar(300, 1300), azar(150, 340));
            var n = Math.max(1, Math.min(3, estrellas || 3));
            for (var q = 0; q < 3; q++) {
                var s = this.img(q < n ? "estrellaDorada" : "estrellaVacia", 800 + (q - 1) * 130, 478).setDepth(PRO.fx + 2).setScale(0).setAlpha(0);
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
            this.extras.forEach(function (g) { if (g && g.scene) g.destroy(); });
            this.extras = []; this.pads = [];
            if (this.nieblaKey && this.textures.exists(this.nieblaKey)) this.textures.remove(this.nieblaKey);
            this.nie = null; this.nieblaKey = null; this.sello = null; this.mini = null; this.papel = null; this.marcoSp = null; this.camaraSp = null; this.bandeja = null;
            this.espRev = null; this.frot = null; this.arr = null; this.foco = -1; this.focoObj = null; this.ocupado = false; this.selloVolando = false; this.candidato = null; this.hecho = false;
            this.reloj = null; this.fase = "nada";
            if (this.txtBarra) this.txtBarra.setVisible(false);
            if (this.gBarra) this.gBarra.clear();
            if (this.gAyuda) this.gAyuda.clear();
            if (this.flash) this.flash.setAlpha(0);
            if (this.apagon) this.apagon.setAlpha(0);
        }

        /** Cierre «Álbum mágico»: una tarjeta polaroid por visitante, entre fuegos de luz. */
        async galeria() {
            var self = this;
            this.entradaOn = false; this.arr = null;
            await this.despejar();
            this.limpiarRonda();
            var gal = this.img("album", 800, 400).setDepth(PRO.papel + 1).setAlpha(0).setScale(0.8);
            this.finalItems = [gal];
            await this.tw({ targets: gal, alpha: 1, scale: 0.9, duration: 700, ease: "Back.easeOut" });
            var ids = this.historial.slice(0, 6), n = ids.length, sp = Math.min(280, 1080 / Math.max(1, n));
            this.finalObjs = [];
            ids.forEach(function (id, i) {
                var x = 800 + (i - (n - 1) / 2) * sp, y = 460, rot = (i % 2 ? 1 : -1) * 0.07;
                var ct = self.img("tarjeta", x, y).setDepth(PRO.papel + 2).setScale(0).setRotation(rot).setAlpha(0);
                var aura = self.img("glow", x, y - 20).setDepth(PRO.papel + 3).setBlendMode(Phaser.BlendModes.ADD).setTint(COLORES[i % 5]).setDisplaySize(220, 220).setAlpha(0);
                var obj = self.img("o_" + id, x, y - 20).setDepth(PRO.papel + 4).setDisplaySize(140, 140).setAlpha(0);
                self.finalItems.push(ct, aura, obj);
                var it = { aura: aura, obj: obj, x: x, y: y - 20, f: azar(0, 6), idx: i };
                self.finalObjs.push(it);
                self.tw({ targets: ct, scale: 0.92, alpha: 1, duration: 480, delay: 200 * i, ease: "Back.easeOut" });
                self.tw({ targets: obj, alpha: 1, duration: 420, delay: 360 + 200 * i });
                self.tw({ targets: aura, alpha: 0.5, duration: 600, delay: 360 + 200 * i });
            });
            this.finalOn = true; this.fuegosOn = true;
            sonar("final");
            (function lanzar() { if (!self.fuegosOn || !self.scene) return; self.fuego(azar(150, 1450), azar(130, 300)); setTimeout(lanzar, azar(420, 820)); })();
            await sleep(1500 + 200 * n);
        }
        pararFuegos() { this.fuegosOn = false; }

        /** La insignia del nivel aparece entre destellos, con su nombre debajo. */
        async insignia(nivel, nombre) {
            var clave = "insignia_" + nivel;
            var im = this.img(clave, 1470, 230).setDepth(PRO.fx + 2).setScale(0.05).setAlpha(0);
            var halo = this.img("glow", 1470, 230).setDepth(PRO.fx + 1).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffd43b).setScale(0.2).setAlpha(0);
            var tx = this.add.text(1470, 330, nombre || "", { fontFamily: "Fredoka, Arial Rounded MT Bold, Arial", fontSize: "26px", fontStyle: "700", color: "#fff3bf", stroke: "#1b1030", strokeThickness: 7, align: "center", wordWrap: { width: 230 } }).setOrigin(0.5, 0).setDepth(PRO.fx + 3).setAlpha(0);
            this.halo = halo;
            sonar("medalla");
            this.tw({ targets: halo, scale: 3, alpha: 0.7, duration: 700 });
            this.tw({ targets: tx, alpha: 1, duration: 600, delay: 400 });
            await this.tw({ targets: im, scale: 0.7, alpha: 1, duration: 700, ease: "Back.easeOut" });
            this.chispas(1470, 230, 0xffd43b, 1.4, 12);
            this.insigniaIm = im;
        }

        // ---------------------------------------------------------------- bucle
        update(tiempo, delta) {
            if (this.pausado) return;
            var dtMs = Math.min(50, delta || 16), dt = dtMs / 1000;
            this.t += dt;
            var t = this.t, self = this;
            this.dibujarBarra();

            // objetos de la foto: respiran; los que celebran saltan
            this.objs.forEach(function (o) {
                var salto = 0;
                if (o.hop >= 0) { o.hop += dt; salto = -Math.abs(Math.sin(o.hop * 9)) * 22 * Math.max(0, 1 - o.hop / 1.1); if (o.hop > 1.1) o.hop = -1; }
                o.cont.y = o.by + Math.sin(t * 1.8 + o.fase) * 4 + salto;
                if (o.hop < 0 && !(self.fase === "sellar" && self.candidato === o)) o.cont.setScale(1 + 0.035 * Math.sin(t * 2.1 + o.fase));
                if (o.aura.alpha > 0.16 && o.hop < 0 && !self.hecho) o.aura.setAlpha(Math.max(0.14, o.aura.alpha - dt * 0.5));
            });
            // objeto bajo el sello: crece un poco para avisar «aquí caerá»
            if (this.candidato && this.vivo(this.candidato.cont)) this.candidato.cont.setScale(1.1 + 0.03 * Math.sin(t * 8));
            // el sello en reposo se mece
            if (this.sello && this.sello.scene && !this.arr && !this.selloVolando && !this.ocupado && this.fase === "sellar" && !this.hecho) {
                this.sello.y = this.selloRest.y + Math.sin(t * 2.4) * 5; this.sello.rotation = 0.05 * Math.sin(t * 1.8);
            }
            if (this.camaraSp && this.camaraSp.scene && this.camaraSp.alpha > 0.95 && this.fase !== "cubriendo") this.camaraSp.rotation = 0.012 * Math.sin(t * 1.3);
            this.dibujarAyuda();

            if (this.entradaOn && this.ayudaAuto && this.ronda) {
                var info;
                if (this.fase === "frotar") {
                    info = R.ayuda(this.ayudaEst, dtMs, true);
                    if (info.dar && !this.ocupado) {
                        this.ayudasFrote = (this.ayudasFrote || 0) + 1; R.ayudaDada(this.ayudaEst);
                        emitir("ayuda", { tipo: "frotar", motivo: info.motivo, nivel: info.nivel, n: this.ayudasFrote });
                        if (info.nivel >= 2 && !this.frot) this.frotarSolo(1600);
                    }
                } else if (this.fase === "sellar" && !this.hecho && !this.ocupado) {
                    info = R.ayuda(this.ayudaEst, dtMs, true);
                    if (info.dar) {
                        this.ayudasDadas++;
                        R.ayudaDada(this.ayudaEst);
                        var vis = this.objs.filter(function (o) { return o.nuevo; })[0];
                        if (this.ronda.miniatura && this.ayudasDadas % 2 === 1) this.pulsarMini();
                        else if (vis) this.agitar(vis, info.nivel);
                        emitir("ayuda", { tipo: "sellar", motivo: info.motivo, nivel: info.nivel, n: this.ayudasDadas, miniatura: !!this.ronda.miniatura });
                    }
                }
            }

            this.animarVivo(dt, t);
            if (this.finalOn && this.finalObjs) this.finalObjs.forEach(function (j) {
                var b = Math.sin(t * 2 + j.f) * 4, giro = Math.cos(t * 1.5 + j.f);
                j.obj.y = j.y + b; j.aura.y = j.y + b; j.aura.setAlpha(0.42 + 0.16 * Math.sin(t * 2.6 + j.f));
                j.obj.scaleX = (140 / 256) * (Math.abs(giro) < 0.12 ? 0.12 * Math.sign(giro || 1) : giro); j.obj.scaleY = 140 / 256;
            });
            if (this.halo && this.halo.active) this.halo.rotation += dt * 0.4;
            if (this.insigniaIm && this.insigniaIm.active) this.insigniaIm.setScale(0.7 + 0.025 * Math.sin(t * 2.2));
            if (this.nie && this.nie.scene && this.sucio) { this.sucio = false; this.nieTex.refresh(); }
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

        /** Anillo del objeto enfocado con el teclado y círculo de «aquí cae el sello» mientras se arrastra. */
        dibujarAyuda() {
            var g = this.gAyuda;
            g.clear();
            if (!this.entradaOn) return;
            var o = this.focoObj;
            if (o && this.fase === "sellar" && !this.hecho && this.vivo(o.cont)) { g.lineStyle(8, 0xfff3a8, 0.9); g.strokeCircle(o.x, o.y, o.D * 0.62); }
            if (this.candidato && this.vivo(this.candidato.cont)) { var p = 0.5 + 0.5 * Math.sin(this.t * 8); g.lineStyle(7, 0xffffff, 0.5 + 0.4 * p); g.strokeCircle(this.candidato.x, this.candidato.y, this.candidato.D * 0.62); }
            if (this.fase === "frotar" && this.nie && this.nie.scene && this.progreso < 0.03 && Date.now() - this.ultimoFrote > 2500) {
                var q = 0.5 + 0.5 * Math.sin(this.t * 3);
                g.lineStyle(6, 0xffffff, 0.25 + 0.3 * q); g.strokeRoundedRect(this.win.x + 6, this.win.y + 6, V.w - 12, V.h - 12, 14);
            }
        }

        animarVivo(dt, t) {
            this.nubes.forEach(function (n) { n.im.x += n.v * dt; if (n.im.x > 1800) n.im.x = -260; });
            this.vivos.forEach(function (v) { v.f += dt * v.v; v.im.setAlpha(Math.max(0, Math.sin(v.f * 2)) * 0.8); });
            if (this.haz) this.haz.setAlpha((S.tema === "detective" ? 0.2 : 0.22) + 0.05 * Math.sin(t * 1.3));
            this.motas.forEach(function (m) {
                m.im.setAlpha(0.14 + 0.16 * Math.sin(t * 1.3 + m.f));
                m.im.x += m.vx * dt; m.im.y += m.vy * dt;
                if (m.im.y < 80) m.im.y = 800; if (m.im.y > 820) m.im.y = 90; if (m.im.x < 40) m.im.x = 1560; if (m.im.x > 1560) m.im.x = 50;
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
            S.tema = e.id || ["estudio", "cielo", "detective"][S.esc] || "estudio";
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
            else { escena.arr = null; escena.frot = null; escena.foco = -1; escena.focoObj = null; escena.candidato = null; }
        },
        ayudaAutomatica: function (on) { if (escena) escena.ayudaAuto = !!on; },
        pausar: function (on) { if (!escena) return; escena.pausado = !!on; if (on) escena.tweens.pauseAll(); else escena.tweens.resumeAll(); },
        encender: function () { if (!escena) return Promise.resolve(); sonar("encender"); return escena.tw({ targets: escena.negro, alpha: 0, duration: 900 }); },
        prepararRonda: function (r) { if (escena) escena.prepararRonda(r); },
        mostrarFoto: conEscena(function (r, ms) { return escena.mostrarFoto(r, ms); }),
        tomarFoto: conEscena(function () { return escena.tomarFoto(); }),
        revelar: conEscena(function () { return escena.revelar(); }),
        celebrarRonda: conEscena(function (n) { return escena.celebrarRonda(n); }),
        despejar: conEscena(function () { return escena.despejar(); }),
        limpiarRonda: function () { if (escena) escena.limpiarRonda(); },
        galeria: conEscena(function () { return escena.galeria(); }),
        pararFuegos: function () { if (escena) escena.pararFuegos(); },
        insignia: conEscena(function (nivel, nombre) { return escena.insignia(nivel, nombre); }),
        // demo: la mano frota la foto y lleva el sello (la demo bloquea el dedo; esto salta el bloqueo)
        demoFrotar: conEscena(function (pts, ms) { return escena.frotarRuta(pts, ms); }),
        demoSellar: conEscena(function (id) { var o = escena.objs.filter(function (q) { return q.id === id; })[0]; return o ? escena.intentar(o, "demo") : Promise.resolve(); }),
        /** Coordenadas de pantalla: obj:<id> (centro del objeto) | sello | niebla:<fx>,<fy> (fracciones de la foto). */
        puntoDe: function (id) {
            if (!escena) return null;
            var m = String(id).split(":");
            if (m[0] === "obj") { var o = escena.objs.filter(function (q) { return q.id === m[1]; })[0]; return o ? aPantalla(o.x, o.y) : null; }
            if (m[0] === "sello") return escena.sello && escena.sello.scene ? aPantalla(escena.sello.x, escena.sello.y - 70) : null;
            if (m[0] === "niebla") { var f = m[1].split(","); return aPantalla(escena.win.x + Number(f[0]) * V.w, escena.win.y + Number(f[1]) * V.h); }
            return null;
        },
        aPantalla: aPantalla,
        probar: {
            escena: function () { return escena; },
            frotar: function () { if (escena && escena.fase === "frotar") return escena.frotarSolo(1300); return Promise.resolve(); },
            sellar: function (id) { var o = escena && escena.objs.filter(function (q) { return q.id === id; })[0]; return o ? escena.intentar(o, "toque") : Promise.resolve(); },
            info: function () {
                var e = escena;
                return {
                    fase: e.fase, entradaOn: e.entradaOn, k: +e.k.toFixed(3), errores: e.errores, historial: e.historial.slice(), progreso: +(e.progreso || 0).toFixed(2),
                    objs: e.objs.map(function (o) { return { id: o.id, nuevo: o.nuevo, visto: o.visto, x: Math.round(o.x), y: Math.round(o.y) }; })
                };
            }
        }
    };
    global.EscenaEstrella = API;
})(window);
