/**
 * EscenaFotografo — «La Desaparición de la Campana» (El fotógrafo mágico), Phaser 4, mundo de diseño 1600 × 900 encajado en cualquier pantalla horizontal.
 *
 * Un estudio fotográfico: papel de fondo, podios con los objetos, softbox, trípode y una CÁMARA de visor grande que sigue al dedo o al ratón.
 * Ronda: MEMORIA (los objetos flotan sobre sus podios y se dispara la FOTO 1, «Antes») → DESTELLO (flash, lluvia de estrellas o humo de colores)
 * → DESAPARICIÓN (uno o dos objetos hacen «puf» y dejan un hueco con «?») → REVISIÓN (el niño apunta el visor al hueco y dispara la FOTO 2:
 * la foto se revela y el objeto vuelve). La escena anima y avisa; no decide ni habla (eso es reglas.js / script.js).
 *
 *   prepararRonda(ronda) · mostrarObras(ronda, ms) · destello(tipo, ms) · desaparecer(ronda) · revision(on)
 *   resultadoFoto(res, punto)        res = validarDisparo(...): acierto (revela y devuelve el objeto) / casi (visor se acerca) / fallo (foto borrosa)
 *   foto1Resultado(res, punto)       res = validarFotoEscena(...): acierto toma la foto 1, fallo sacude el visor
 *   ayuda({brillar, factorRadio, imantar, senalar}) · radioVisor() · celebrarRonda() · despejar() · galeria() · insignia()
 * Eventos: disparo {fase: "foto1"|"foto2", x, y}, ayuda {n}.
 * Cada animación que espera script.js devuelve una Promise con respaldo por tiempo (con la pestaña oculta los tweens no corren).
 */
(function (global) {
    "use strict";

    var Phaser = global.Phaser, G = global.GraficosFotografo;
    var W = 1600, H = 900;
    var PRO = { bg: 0, cono: 3, luz: 4, podio: 10, sombra: 11, hueco: 12, obj: 20, fx: 30, nube: 36, visor: 300, polaroid: 440, hud: 450, reloj: 460, texto: 470, flash: 500, velo: 520, negro: 1000 };
    var COLORES = [0xff6b6b, 0xffd43b, 0x51cf66, 0x4dabf7, 0xcc5de8, 0xff922b, 0xffffff];
    var TIMER = { x: 800, y: 152, r: 48 }, HUD_Y = 800, CENTRO = { x: 800, y: 465 };
    var REGION_A = { x: 200, y: 120, w: 1200, h: 680 };     // lo que sale en la foto 1
    var FUENTE = "Fredoka, Arial Rounded MT Bold, Arial";

    var cb = {};
    var S = { cfg: null, juego: {} };
    var juego = null, escena = null, el = null, espera = null;

    function emitir(n, d) { if (cb[n]) { try { return cb[n](d); } catch (e) { console.error("[Fotografo] evento " + n, e); } } }
    function sonar(n, a) { var s = global.QueCambioFotoSonidos; if (s && typeof s[n] === "function") { try { s[n](a); } catch (e) { /* sin audio */ } } }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function azar(a, b) { return a + Math.random() * (b - a); }
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function aInt(c) {
        var m = /rgb\((\d+),(\d+),(\d+)\)/.exec(c);
        if (m) return (Number(m[1]) << 16) | (Number(m[2]) << 8) | Number(m[3]);
        return parseInt(String(c).slice(1), 16) || 0;
    }
    function dist(ax, ay, bx, by) { return Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by)); }

    /** Desplazamiento del vaivén de un objeto (flota: sube y baja · mece: se inclina · orbita: círculo chico). */
    function vaiven(v, t) {
        if (!v) return { dx: 0, dy: 0, rot: 0 };
        var a = t * 1000 / v.periodoMs * Math.PI * 2 + v.fase, A = v.amp;
        if (v.patron === "mece") return { dx: Math.sin(a) * A * 0.5, dy: Math.abs(Math.sin(a * 0.5)) * -A * 0.3, rot: Math.sin(a) * 0.012 * A };
        if (v.patron === "orbita") return { dx: Math.cos(a) * A * 0.8, dy: Math.sin(a) * A * 0.8, rot: 0 };
        return { dx: 0, dy: Math.sin(a) * A, rot: 0 };
    }

    class Escena extends Phaser.Scene {
        constructor() { super({ key: "fotografo" }); }

        create() {
            escena = this;
            var self = this;
            G.claves().forEach(function (k) { if (!self.textures.exists(k)) self.textures.addCanvas(k, G.lienzo(k, { cfg: S.cfg })); });
            this.t = 0; this.k = 1; this.ronda = null; this.pausado = false;
            this.entradaOn = false; this.ayudaAuto = true; this.tAyuda = 0; this.ayudasDadas = 0; this.respondido = false;
            this.modo = "off"; this.fotoHecha = false; this.fotoAnim = null; this.disparando = false; this.down = false;
            this.objs = []; this.porId = {}; this.huecos = []; this.estIdx = -1; this.lado = "der";
            this.fotos = []; this.nFotos = 0; this.revelados = 0; this.hudObj = null; this.reloj = null;
            this.ay = { nivel: 0, brillar: [], factorRadio: 1, imantar: false, senalar: null };
            this.visor = { x: CENTRO.x, y: CENTRO.y, tx: CENTRO.x, ty: CENTRO.y, on: false, alpha: 0, guiado: false, dx: 0, imant: false, idle: 0 };
            this.fuegosOn = false; this.galeriaOn = false; this.gal = [];
            this.cameras.main.setBackgroundColor("#1d1b2e");
            this.reacomodar();
            this.scale.on("resize", function () { self.reacomodar(); });
            this.armarFijos();
            this.input.on("pointerdown", function (p) { self.alBajar(p); });
            this.input.on("pointermove", function (p) { self.alMover(p); });
            this.input.on("pointerup", function (p) { self.alSoltar(p); });
            this.input.on("gameout", function () { self.down = false; });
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
        fuente(clave) { var t = this.textures.get(clave); return t && t.getSourceImage ? t.getSourceImage() : null; }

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

        // ---------------------------------------------------------------- armado del estudio
        armarFijos() {
            var self = this;
            this.bg = this.add.image(G.OX, G.OY, "punto").setOrigin(0, 0).setDepth(PRO.bg);
            this.softbox = this.img("punto", 110, 790).setOrigin(0.5, 556 / 560).setDepth(PRO.podio - 2).setScale(0.9);
            this.cono = this.img("cono", 190, 470).setOrigin(0, 0.5).setDepth(PRO.cono).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff0c0).setAlpha(0);
            this.tripode = this.img("tripode", 1500, 800).setOrigin(0.5, 548 / 560).setDepth(PRO.podio - 2).setScale(0.72);
            this.luzSoft = this.img("glow", 160, 482).setDepth(PRO.cono + 1).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff4c4).setScale(3.2).setAlpha(0);
            this.motas = [];
            for (var i = 0; i < 26; i++) this.motas.push({ im: this.img("mota", azar(220, 1380), azar(200, 700)).setDepth(PRO.cono + 1).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff1c9).setScale(azar(0.4, 0.9)).setAlpha(0), vx: azar(-6, 6), vy: azar(-9, 3), f: azar(0, 6) });
            this.visorIm = this.img("visor", 800, 465).setOrigin(0.5, 150 / 360).setDepth(PRO.visor).setAlpha(0).setVisible(false);
            this.visorLuz = this.img("glow", 800, 465).setDepth(PRO.visor - 1).setBlendMode(Phaser.BlendModes.ADD).setTint(0x9bffb0).setAlpha(0);
            this.marcaDedo = this.img("aro", 800, 640).setDepth(PRO.fx).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffe27a).setScale(0.5).setAlpha(0);
            this.flecha = this.img("flecha", 800, 400).setDepth(PRO.fx + 2).setScale(0.8).setAlpha(0);
            this.gReloj = this.add.graphics().setDepth(PRO.reloj);
            this.txtReloj = this.add.text(TIMER.x, TIMER.y, "", { fontFamily: FUENTE, fontSize: "50px", fontStyle: "700", color: "#fff3bf", stroke: "#2a1d4a", strokeThickness: 8 }).setOrigin(0.5).setDepth(PRO.texto).setVisible(false);
            this.txtAviso = this.add.text(800, 228, "", { fontFamily: FUENTE, fontSize: "40px", fontStyle: "700", color: "#ffffff", stroke: "#2a1d4a", strokeThickness: 8, align: "center" }).setOrigin(0.5).setDepth(PRO.texto).setAlpha(0);
            this.velo = this.add.rectangle(800, 450, 2600, 1600, 0xffffff, 1).setDepth(PRO.flash).setAlpha(0);
            this.rayosIm = this.img("rayos", 800, 450).setDepth(PRO.flash + 1).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
            void self;
        }

        /** Hornea (una vez) y pone el estudio i: papel de fondo, podios y softbox con su paleta. */
        ponerEstudio(i) {
            var self = this, ests = S.juego.estudios || [];
            if (!ests[i]) i = 0;
            if (i === this.estIdx) return;
            this.estIdx = i;
            G.clavesEstudio().forEach(function (c) {
                var k = c + i;
                if (!self.textures.exists(k)) self.textures.addCanvas(k, G.lienzo(c, { cfg: S.cfg, estudio: i }));
            });
            this.bg.setTexture("estudio" + i);
            this.softbox.setTexture("softbox" + i);
            this.pal = ests[i];
            var nombre = this.pal && this.pal.nombre;
            if (nombre && el) el.setAttribute("aria-label", (S.cfg.textos.titulo || "") + " — " + nombre);
        }

        /** La luz grande se pone del lado `lado` y el trípode del contrario. */
        ponerLado(lado) {
            this.lado = lado === "izq" ? "izq" : "der";
            var izq = this.lado === "izq";
            this.softbox.setPosition(izq ? 118 : 1482, 800).setFlipX(!izq);
            this.cono.setPosition(izq ? 205 : 1395, 480).setOrigin(0, 0.5).setScale(izq ? 1.5 : -1.5, 1.4);
            this.luzSoft.setPosition(izq ? 150 : 1450, 482);
            this.tripode.setPosition(izq ? 1500 : 100, 800).setFlipX(!izq);
        }

        // ---------------------------------------------------------------- ronda: podios y objetos
        prepararRonda(ronda) {
            var self = this;
            this.limpiarRonda();
            this.ronda = ronda;
            this.ponerEstudio(ronda.estudio || 0);
            this.ponerLado(ronda.lado);
            this.modo = "off"; this.fotoHecha = false; this.revelados = 0;
            this.ay = { nivel: 0, brillar: [], factorRadio: 1, imantar: false, senalar: null };
            ronda.objetos.forEach(function (o, i) {
                var base = { id: o.id, x0: o.x, y0: o.y, r: o.r, v: o.vaiven };
                var yp = o.y + o.r + 22;
                base.podio = self.img("podio" + self.estIdx, o.x, yp).setOrigin(0.5, 40 / 120).setDepth(PRO.podio).setScale(0.001);
                base.sombra = self.img("glow", o.x, yp).setDepth(PRO.sombra).setTint(0x000000).setAlpha(0).setScale(1.7, 0.5);
                base.aura = self.img("glow", o.x, o.y).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffe27a).setAlpha(0).setDepth(PRO.obj - 1);
                base.spr = self.img("o_" + o.id, o.x, o.y).setDepth(PRO.obj).setVisible(false);
                base.x = o.x; base.y = o.y; base.pop = 0; base.alpha = 0; base.rot = 0; base.auraA = 0; base.estado = "oculto"; base.bien = false; base.lift = -40; base.pp = 0;
                self.objs.push(base); self.porId[o.id] = base;
                self.tw({ targets: base, pp: 1, duration: 420, delay: 80 + i * 90, ease: "Back.easeOut" });
            });
            sonar("aparece");
            this.hud(ronda.desaparecidos.length);
        }

        limpiarRonda() {
            this.objs.forEach(function (w) { ["spr", "podio", "sombra", "aura"].forEach(function (k) { if (w[k]) w[k].destroy(); }); });
            this.huecos.forEach(function (h) { ["spr", "halo"].forEach(function (k) { if (h[k]) h[k].destroy(); }); });
            this.objs = []; this.porId = {}; this.huecos = []; this.ronda = null; this.modo = "off"; this.entradaOn = false; this.disparando = false;
            this.visor.on = false; this.visor.alpha = 0; this.visor.guiado = false;
            this.gReloj.clear(); this.txtReloj.setVisible(false); this.reloj = null;
            this.flecha.setAlpha(0);
            this.hudOcultar();
            this.fotos = this.fotos.filter(function (f) { return f.n > 0; });
        }

        /** Los objetos aparecen sobre sus podios, corre el reloj y se dispara la foto 1 (el niño o la cámara sola). Resuelve con la foto ya guardada. */
        async mostrarObras(ronda, ms) {
            var self = this;
            await sleep(450);
            for (var i = 0; i < this.objs.length; i++) {
                var w = this.objs[i];
                w.estado = "libre";
                sonar("aparece");
                this.chispas(w.x0, w.y0, 0xfff3bf, 0.5);
                this.tw({ targets: w, pop: 1, alpha: 1, lift: 0, duration: 380, ease: "Back.easeOut" });
                await sleep(220);
            }
            this.modo = "foto1"; this.fotoHecha = false; this.fotoAnim = null;
            var auto = !!ronda.fotoAuto, fa = Number(S.juego.fotoAutoMs) || 2200;
            this.entradaOn = !auto; this.tAyuda = 0;
            this.visor.x = this.visor.tx = CENTRO.x; this.visor.y = this.visor.ty = CENTRO.y + 20; this.visor.guiado = auto; this.visor.on = true;
            this.tw({ targets: this.visor, alpha: 1, duration: 300 });
            this.iniciarReloj(ms);
            var t0 = Date.now(), N = this.objs.length, seg = Math.max(300, (fa - 600) / Math.max(1, N));
            while (Date.now() - t0 < ms) {
                var t = Date.now() - t0;
                if (auto && !this.fotoHecha) {
                    var q = Math.min(N - 1, Math.floor(t / seg));
                    if (t < fa - 400) { this.visor.tx = this.objs[q].x0; this.visor.ty = this.objs[q].y0; }
                    else { this.visor.tx = CENTRO.x; this.visor.ty = CENTRO.y; }
                    if (t >= fa) this.tomarFoto1(CENTRO, true);
                }
                await sleep(60);
            }
            if (!this.fotoHecha) this.tomarFoto1(this.visor.on ? { x: this.visor.x, y: this.visor.y } : CENTRO, true);
            if (this.fotoAnim) await this.fotoAnim;
            this.detenerReloj();
            this.entradaOn = false; this.modo = "off";
            this.tw({ targets: this.visor, alpha: 0, duration: 260 }).then(function () { self.visor.on = false; });
        }

        iniciarReloj(ms) { this.reloj = { t0: Date.now(), ms: ms, seg: -1 }; this.txtReloj.setVisible(true); }
        detenerReloj() { this.reloj = null; this.gReloj.clear(); this.txtReloj.setVisible(false); }
        dibujarReloj() {
            var g = this.gReloj;
            g.clear();
            if (!this.reloj) return;
            var r = this.reloj, f = clamp((Date.now() - r.t0) / r.ms, 0, 1), faltan = Math.max(0, Math.ceil((r.ms - (Date.now() - r.t0)) / 1000));
            g.fillStyle(0x2a1d4a, 0.8); g.fillCircle(TIMER.x, TIMER.y, TIMER.r + 8);
            g.lineStyle(10, 0x5a4a8a, 1); g.beginPath(); g.arc(TIMER.x, TIMER.y, TIMER.r, 0, Math.PI * 2, false); g.strokePath();
            g.lineStyle(10, f > 0.75 ? 0xff8f6b : 0xffd43b, 1); g.beginPath(); g.arc(TIMER.x, TIMER.y, TIMER.r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - f), false); g.strokePath();
            this.txtReloj.setText(String(faltan));
            if (faltan !== r.seg) { r.seg = faltan; if (faltan > 0 && faltan <= 3) sonar("tic", faltan === 1); }
        }

        // ---------------------------------------------------------------- fotos
        /** Une el estudio y los objetos de ahora en un canvas (región del mundo → outW × outH); `excluir` = ids que no se dibujan. */
        componer(region, outW, outH, excluir) {
            var c = document.createElement("canvas"); c.width = outW; c.height = outH;
            var x = c.getContext("2d"), k = outW / region.w, bg = this.fuente("estudio" + this.estIdx), po = this.fuente("podio" + this.estIdx), self = this;
            if (bg) x.drawImage(bg, region.x - G.OX, region.y - G.OY, region.w, region.h, 0, 0, outW, outH);
            this.objs.forEach(function (w) {
                var px = (w.x0 - region.x) * k, py = (w.y0 + w.r + 22 - region.y) * k;
                if (po) x.drawImage(po, px - 120 * k, py - 40 * k, 240 * k, 120 * k);
                if (excluir && excluir.indexOf(w.id) >= 0) return;
                var im = self.fuente("o_" + w.id), tam = w.r * 2 * k;
                x.fillStyle = "rgba(0,0,0,0.22)"; x.beginPath(); x.ellipse(px, py - 2 * k, 52 * k, 12 * k, 0, 0, 7); x.fill();
                if (im) x.drawImage(im, (w.x - region.x) * k - tam / 2, (w.y - region.y) * k - tam / 2, tam, tam);
            });
            return c;
        }
        /** Versión desenfocada (la foto «borrosa»): se reduce y se estira, sin depender de filtros del canvas. */
        borrosa(c) {
            var p = document.createElement("canvas"); p.width = Math.max(8, Math.round(c.width / 14)); p.height = Math.max(8, Math.round(c.height / 14));
            var x = p.getContext("2d"); x.imageSmoothingEnabled = true; x.drawImage(c, 0, 0, p.width, p.height);
            var o = document.createElement("canvas"); o.width = c.width; o.height = c.height;
            var y = o.getContext("2d"); y.imageSmoothingEnabled = true; y.drawImage(p, 0, 0, o.width, o.height);
            y.fillStyle = "rgba(255,255,255,0.18)"; y.fillRect(0, 0, o.width, o.height);
            return o;
        }
        guardarFoto(c) { var k = "foto_" + (++this.nFotos); if (this.textures.exists(k)) this.textures.remove(k); this.textures.addCanvas(k, c); return k; }

        /** Polaroid con su foto detrás del marco. tipo "a" (ancha) o "c" (cuadrada). Devuelve un contenedor con .foto, .marco, .vela. */
        polaroid(tipo, claveFoto, x, y, escala, etiqueta) {
            var V = tipo === "a" ? G.FOTO_A : G.FOTO_C, tw = V.w + 52, th = V.h + 18 + (tipo === "a" ? 46 : 44) + 14;
            var dx = 22 + V.w / 2 - tw / 2, dy = 20 + V.h / 2 - th / 2;
            var foto = this.img(claveFoto, dx, dy).setDisplaySize(V.w, V.h);
            var vela = this.add.rectangle(dx, dy, V.w, V.h, 0xfff8e0, 0);
            var marco = this.img("polaroid_" + tipo, 0, 0);
            var partes = [foto, vela, marco];
            var txt = null;
            if (etiqueta) {
                txt = this.add.text(0, dy + V.h / 2 + (th / 2 - (dy + V.h / 2)) * 0.5 - 4, etiqueta, { fontFamily: FUENTE, fontSize: "30px", fontStyle: "700", color: "#6a4f8f" }).setOrigin(0.5);
                partes.push(txt);
            }
            var c = this.add.container(x, y, partes).setScale(escala || 1);
            c.foto = foto; c.vela = vela; c.marco = marco; c.dx = dx; c.dy = dy; c.V = V; c.tipo = tipo; c.txt = txt;
            return c;
        }

        /** Foto 1: la cámara guarda la escena («Antes»), la polaroid sale del visor y vuela al álbum. */
        tomarFoto1(punto, auto) {
            if (this.fotoHecha || !this.ronda) return this.fotoAnim;
            this.fotoHecha = true;
            var self = this, r = this.ronda;
            this.entradaOn = false; this.tAyuda = 0;
            this.visor.x = this.visor.tx = punto.x; this.visor.y = this.visor.ty = punto.y;
            sonar("obturador");
            this.fogonazo(punto.x, punto.y, 0.5);
            var cv = this.componer(REGION_A, 450, 255, null);
            var clave = this.guardarFoto(cv);
            this.fotos.push({ n: r.n, clave: clave });
            this.fotoAnim = (async function () {
                await sleep(140);
                sonar("imprime");
                var p = self.polaroid("a", clave, punto.x, punto.y - 30, 0.25, null).setDepth(PRO.polaroid).setAlpha(0);
                await self.tw({ targets: p, alpha: 1, scale: 0.62, y: punto.y - 150, duration: 420, ease: "Back.easeOut" });
                var d = self.hudPos("antes");
                await sleep(260);
                if (self.txtAviso && S.cfg.textos.fotoTomada) {
                    self.txtAviso.setText(S.cfg.textos.fotoTomada).setAlpha(0);
                    self.tw({ targets: self.txtAviso, alpha: 1, duration: 200 }); self.tw({ targets: self.txtAviso, alpha: 0, duration: 400, delay: 1300 });
                }
                await self.tw({ targets: p, x: d.x, y: d.y, scale: d.s, duration: 560, ease: "Cubic.easeInOut" });
                p.destroy();
                self.hudLlenar("antes", clave);
                sonar("cuelga");
            })();
            void auto;
            return this.fotoAnim;
        }
        foto1Resultado(res) {
            if (!res) { this.disparando = false; return; }
            if (res.resultado === "acierto" && this.modo === "foto1" && !this.fotoHecha) { this.tomarFoto1({ x: this.visor.tx, y: this.visor.ty }); return; }
            this.disparando = false;
            this.visorNo();
        }

        // ---------------------------------------------------------------- destello, desaparición y huecos
        /** Flash blanco, lluvia de estrellas o humo de colores durante `ms`. */
        async destello(tipo, ms) {
            var self = this, dur = ms || 1000, luz = this.luzSoft;
            this.tw({ targets: luz, alpha: 0.9, duration: dur * 0.2, yoyo: true });
            if (tipo === "estrellas") {
                sonar("estrellas");
                var vel = this.add.rectangle(800, 450, 2600, 1600, 0x2a1d6a, 1).setDepth(PRO.nube - 1).setAlpha(0);
                this.tw({ targets: vel, alpha: 0.38, duration: dur * 0.3 });
                for (var i = 0; i < 46; i++) {
                    var e = this.img("estrella", azar(110, 1490), -60).setDepth(PRO.nube).setScale(azar(0.5, 1.0)).setAlpha(0).setTint(COLORES[i % COLORES.length]);
                    e.setRotation(azar(0, 6));
                    this.tw({ targets: e, y: azar(520, 880), alpha: 1, rotation: e.rotation + azar(-4, 4), duration: azar(700, 1000), delay: azar(0, dur * 0.55), ease: "Sine.easeIn", onComplete: function (o) { return function () { self.tw({ targets: o, alpha: 0, scale: 0.2, duration: 260, onComplete: function () { o.destroy(); } }); }; }(e) });
                    if (i % 3 === 0) this.chispas(azar(260, 1340), azar(240, 640), COLORES[i % COLORES.length], 0.35);
                }
                await sleep(dur);
                await this.tw({ targets: vel, alpha: 0, duration: 280 }); vel.destroy();
            } else if (tipo === "humo") {
                sonar("humo");
                var cols = [0xff7eb6, 0x7ec8ff, 0xffe27a, 0xa5f08b, 0xc9a4ff];
                var pufs = [];
                for (var j = 0; j < 24; j++) {
                    var pf = this.img("humo_puf", azar(80, 1520), azar(780, 940)).setDepth(PRO.nube).setTint(cols[j % cols.length]).setScale(1.1).setAlpha(0);
                    pufs.push(pf);
                    this.tw({ targets: pf, y: azar(280, 620), scale: azar(2.6, 3.8), alpha: 0.9, duration: dur * 0.5, delay: azar(0, dur * 0.35), ease: "Sine.easeOut" });
                }
                await sleep(dur * 0.62);
                await Promise.all(pufs.map(function (p) { return self.tw({ targets: p, alpha: 0, y: p.y - 120, duration: dur * 0.4 }); }));
                pufs.forEach(function (p) { p.destroy(); });
            } else {
                sonar("flash");
                this.rayosIm.setScale(0.4).setAlpha(1).setRotation(0);
                this.tw({ targets: this.rayosIm, scale: 3.4, alpha: 0, rotation: 0.6, duration: dur * 0.9 });
                await this.tw({ targets: this.velo, alpha: 1, duration: dur * 0.18, ease: "Quad.easeOut" });
                await sleep(dur * 0.2);
                await this.tw({ targets: this.velo, alpha: 0, duration: dur * 0.6, ease: "Quad.easeIn" });
            }
        }

        /** Los objetos que desaparecen hacen «puf» y dejan un hueco que brilla. */
        async desaparecer(ronda) {
            var self = this, dur = ronda.desaparecidoMs || 1200, proms = [];
            sonar("puf");
            ronda.huecos.forEach(function (hh, q) {
                var w = self.porId[hh.id];
                if (!w) return;
                w.estado = "puf";
                var cols = [0xffffff, 0xfff0a8, 0xffd0f0];
                for (var i = 0; i < 7; i++) {
                    var a = i / 7 * Math.PI * 2 + azar(-0.3, 0.3), pf = self.img("humo_puf", w.x, w.y).setDepth(PRO.obj + 5).setTint(cols[i % 3]).setScale(0.3).setAlpha(0.95);
                    self.tw({ targets: pf, x: w.x + Math.cos(a) * azar(40, 90), y: w.y + Math.sin(a) * azar(40, 90) - 20, scale: azar(0.9, 1.5), alpha: 0, duration: dur * 0.8, delay: q * 120, onComplete: function (o) { return function () { o.destroy(); }; }(pf) });
                }
                self.chispas(w.x, w.y, 0xfff3bf, 1);
                proms.push(self.tw({ targets: w, pop: 0.05, alpha: 0, rot: 1.6, duration: dur * 0.55, delay: q * 120, ease: "Back.easeIn" }));
                var h = { id: hh.id, x: hh.x, y: hh.y, r: hh.r, estado: "pendiente", a: 0, pop: 0 };
                h.spr = self.img("hueco", hh.x, hh.y).setDepth(PRO.hueco).setAlpha(0);
                h.halo = self.img("glow", hh.x, hh.y).setDepth(PRO.hueco - 0.5).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffd84a).setAlpha(0).setScale(2);
                self.huecos.push(h);
                self.tw({ targets: h, a: 1, pop: 1, duration: 500, delay: dur * 0.5 + q * 120, ease: "Back.easeOut" });
            });
            await Promise.race([Promise.all(proms), sleep(dur + 800)]);
            await sleep(Math.max(0, dur * 0.45));
        }

        /** Abre (o cierra) la revisión: el visor vuelve al centro y el niño puede disparar la foto 2. */
        revision(on) {
            var self = this;
            if (!on) { this.entradaOn = false; this.modo = "off"; this.tw({ targets: this.visor, alpha: 0, duration: 200 }).then(function () { if (self.modo === "off") self.visor.on = false; }); return; }
            this.modo = "foto2"; this.disparando = false; this.entradaOn = true; this.tAyuda = 0; this.ayudasDadas = 0;
            this.visor.guiado = false; this.visor.on = true;
            this.visor.x = this.visor.tx = CENTRO.x; this.visor.y = this.visor.ty = CENTRO.y + 20;
            this.tw({ targets: this.visor, alpha: 1, duration: 300 });
        }

        /** Radio del visor ahora (px del mundo): el de la ronda, más grande si la ayuda lo pide. */
        radioVisor() { var r = this.ronda; return (r ? r.radioHueco : 120) * (this.modo === "foto2" ? (this.ay.factorRadio || 1) : 1.1); }

        // ---------------------------------------------------------------- entrada: apuntar y disparar
        pendientes() { return this.huecos.filter(function (h) { return h.estado === "pendiente"; }); }
        /** Pone el visor donde apunta el dedo; con el imán de la ayuda se acerca solo al hueco más cercano. */
        apuntar(x, y) {
            var v = this.visor, nx = clamp(x, 80, W - 80), ny = clamp(y, 100, H - 70);
            v.imant = false;
            if (this.ay.imantar && this.modo === "foto2") {
                var self = this, mejor = null;
                this.pendientes().forEach(function (h) { var d = dist(nx, ny, h.x, h.y); if (!mejor || d < mejor.d) mejor = { h: h, d: d }; });
                if (mejor && mejor.d < (self.ronda.radioHueco || 120) * 2.6) { nx += (mejor.h.x - nx) * 0.7; ny += (mejor.h.y - ny) * 0.7; v.imant = true; }
            }
            v.tx = nx; v.ty = ny; v.guiado = false; v.idle = 0;
        }
        alBajar(p) {
            if (!this.entradaOn || this.disparando) return;
            var m = this.aMundo(p.x, p.y);
            this.down = true; this.tAyuda = 0;
            this.apuntar(m.x, m.y);
            this.marcaDedo.setPosition(m.x, m.y).setAlpha(0.7).setScale(0.3);
            this.tw({ targets: this.marcaDedo, alpha: 0, scale: 0.7, duration: 360 });
        }
        alMover(p) {
            if (!this.entradaOn || this.disparando) return;
            var m = this.aMundo(p.x, p.y);
            this.apuntar(m.x, m.y);
        }
        alSoltar(p) {
            if (!this.down) return;
            this.down = false;
            if (!this.entradaOn || this.disparando) return;
            var m = this.aMundo(p.x, p.y);
            this.apuntar(m.x, m.y);
            this.disparar();
        }
        /** El niño dispara con el visor donde está: se avisa al juego y él devuelve el resultado con foto1Resultado / resultadoFoto. */
        disparar() {
            var v = this.visor, self = this;
            v.x = v.tx; v.y = v.ty;
            this.disparando = true; this.tAyuda = 0;
            setTimeout(function () { if (self.disparando && self.modo !== "off" && !self.respondido) self.disparando = false; }, 1500);
            emitir("disparo", { fase: this.modo, x: v.tx, y: v.ty });
        }
        visorNo() {
            var v = this.visor;
            sonar("borrosa");
            this.tw({ targets: v, dx: 14, duration: 70, yoyo: true, repeat: 2 });
        }

        // ---------------------------------------------------------------- foto 2: revelar, casi y borrosa
        /** Resultado de validarDisparo: acierto (revela y devuelve el objeto), casi (el visor se acerca) o fallo (foto borrosa). */
        async resultadoFoto(res, punto) {
            var self = this, r = this.ronda;
            if (!r || !res) { this.disparando = false; return; }
            this.respondido = true;
            punto = punto || { x: this.visor.x, y: this.visor.y };
            var h = res.id ? this.huecos.filter(function (q) { return q.id === res.id; })[0] : null;
            if (res.resultado === "acierto" && h && h.estado === "pendiente") {
                h.estado = "revelando";
                var idx = this.revelados++;
                this.ay = { nivel: 0, brillar: [], factorRadio: 1, imantar: false, senalar: null };
                this.flecha.setAlpha(0); this.ayudasDadas = 0;
                sonar("obturador");
                this.fogonazo(punto.x, punto.y, 0.6);
                var excl = this.huecos.filter(function (q) { return q.estado === "pendiente"; }).map(function (q) { return q.id; });
                var cv = this.componer({ x: h.x - 190, y: h.y - 160, w: 380, h: 380 }, 282, 282, excl);
                var clave = this.guardarFoto(cv), claveB = this.guardarFoto(this.borrosa(cv));
                var w = this.porId[h.id];
                setTimeout(function () { self.disparando = false; self.respondido = false; }, 650);
                await sleep(150);
                sonar("imprime");
                var p = this.polaroid("c", clave, punto.x, punto.y - 20, 0.25, null).setDepth(PRO.polaroid).setAlpha(0);
                var bor = this.img(claveB, p.dx, p.dy).setDisplaySize(p.V.w, p.V.h);
                p.addAt(bor, 1);
                p.vela.setAlpha(0.6);
                await this.tw({ targets: p, alpha: 1, scale: 0.8, y: punto.y - 170, duration: 420, ease: "Back.easeOut" });
                sonar("revela");
                this.tw({ targets: bor, alpha: 0, duration: 1100, ease: "Sine.easeIn" });
                this.tw({ targets: p.vela, alpha: 0, duration: 1100 });
                // el objeto vuelve a su sitio con celebración
                await sleep(380);
                this.devolver(w, h);
                await sleep(800);
                var d = this.hudPos("slot", idx);
                await this.tw({ targets: p, x: d.x, y: d.y, scale: d.s, duration: 560, ease: "Cubic.easeInOut" });
                p.destroy();
                this.hudLlenar("slot", clave, idx);
                sonar("cuelga");
                return;
            }
            if (res.resultado === "casi" && h) {
                sonar("casi");
                this.chispas(h.x, h.y, 0xffe27a, 0.6);
                var v = this.visor;
                v.tx = punto.x + (h.x - punto.x) * 0.3; v.ty = punto.y + (h.y - punto.y) * 0.3;
                this.tw({ targets: h.halo, alpha: 0.9, duration: 220, yoyo: true });
                setTimeout(function () { self.disparando = false; self.respondido = false; }, 700);
                await sleep(700);
                return;
            }
            // foto borrosa (o hueco que ya estaba revelado): sale una polaroid movida que se desvanece, sin castigo
            sonar("obturador");
            this.fogonazo(punto.x, punto.y, 0.4);
            var cv2 = this.componer({ x: punto.x - 190, y: punto.y - 160, w: 380, h: 380 }, 282, 282, this.huecos.map(function (q) { return q.id; }));
            var k2 = this.guardarFoto(this.borrosa(cv2));
            var pb = this.polaroid("c", k2, punto.x, punto.y - 20, 0.25, null).setDepth(PRO.polaroid).setAlpha(0);
            setTimeout(function () { self.disparando = false; self.respondido = false; }, 600);
            await sleep(120);
            sonar("borrosa");
            await this.tw({ targets: pb, alpha: 1, scale: 0.7, y: punto.y - 130, duration: 360, ease: "Back.easeOut" });
            await this.tw({ targets: pb, rotation: 0.12, duration: 110, yoyo: true, repeat: 2 });
            await this.tw({ targets: pb, alpha: 0, y: punto.y + 30, scale: 0.5, duration: 420 });
            pb.destroy();
        }

        /** El objeto vuelve a su sitio dentro de la foto: pop, chispas y brillo. */
        devolver(w, h) {
            var self = this;
            if (!w) return;
            h.estado = "revelado";
            sonar("regresa");
            w.estado = "libre"; w.bien = true; w.rot = 0; w.pop = 0.05; w.alpha = 1;
            this.tw({ targets: w, pop: 1, duration: 520, ease: "Back.easeOut" });
            this.tw({ targets: w, auraA: 0.7, duration: 260 });
            this.tw({ targets: w, auraA: 0, duration: 700, delay: 700 });
            this.tw({ targets: h.spr, alpha: 0, scale: 0.4, duration: 380 });
            this.tw({ targets: h.halo, alpha: 0, duration: 380 });
            this.chispas(w.x, w.y, 0xffe27a, 1.2);
            for (var i = 0; i < 3; i++) setTimeout(function () { self.chispas(w.x + azar(-50, 50), w.y + azar(-50, 40), COLORES[Math.floor(azar(0, 6))], 0.6); }, 120 + i * 160);
        }

        // ---------------------------------------------------------------- ayudas
        ayuda(info) {
            if (!info) return;
            this.ay = { nivel: info.nivel || 0, brillar: (info.brillar || []).slice(), factorRadio: info.factorRadio || 1, imantar: !!info.imantar, senalar: info.senalar || null };
            if (info.nivel >= 1) sonar("ayuda");
            if (info.imantar) sonar("imanta");
        }
        quitarAyuda() { this.ay = { nivel: 0, brillar: [], factorRadio: 1, imantar: false, senalar: null }; }

        // ---------------------------------------------------------------- marcador del álbum: «Antes» y una foto «Después» por hueco
        hud(n) {
            this.hudOcultar();
            var ea = 0.5, ec = 0.55, wa = (G.FOTO_A.w + 52) * ea, wc = (G.FOTO_C.w + 52) * ec, gap = 16;
            var total = wa + n * (wc + gap), x0 = 800 - total / 2 + 8;
            var T = S.cfg.textos || {};
            var self = this, hud = { antes: null, slots: [], lista: [] };
            var antes = this.polaroid("a", "ventana_a", x0 + wa / 2, HUD_Y, ea, T.foto1).setDepth(PRO.hud).setScale(0.001);
            hud.antes = { c: antes, x: x0 + wa / 2, y: HUD_Y, s: ea, lleno: false }; hud.lista.push(antes);
            this.tw({ targets: antes, scale: ea, duration: 320, ease: "Back.easeOut" });
            for (var i = 0; i < n; i++) {
                var sx = x0 + wa + gap + wc / 2 + i * (wc + gap);
                var c = this.polaroid("c", "ventana_c", sx, HUD_Y, ec, T.foto2).setDepth(PRO.hud).setScale(0.001);
                hud.slots.push({ c: c, x: sx, y: HUD_Y, s: ec, lleno: false }); hud.lista.push(c);
                this.tw({ targets: c, scale: ec, duration: 320, delay: 100 + i * 100, ease: "Back.easeOut" });
            }
            this.hudObj = hud;
            void self;
        }
        hudPos(cual, i) { var h = this.hudObj; if (!h) return { x: 800, y: HUD_Y, s: 0.5 }; var q = cual === "antes" ? h.antes : h.slots[i || 0]; return q ? { x: q.x, y: q.y, s: q.s } : { x: 800, y: HUD_Y, s: 0.5 }; }
        hudLlenar(cual, clave, i) {
            var h = this.hudObj; if (!h) return;
            var q = cual === "antes" ? h.antes : h.slots[i || 0];
            if (!q || q.lleno) return;
            q.lleno = true;
            q.c.foto.setTexture(clave).setDisplaySize(q.c.V.w, q.c.V.h);
            this.tw({ targets: q.c, scale: q.s * 1.15, duration: 160, yoyo: true });
            this.chispas(q.x, q.y, 0xffd43b, 0.6);
        }
        /** Marcador del álbum: shared/menu-accesibilidad.js lo oculta con «Mostrar progreso» apagado. */
        get estrellas() { var l = []; if (this.hudObj) this.hudObj.lista.forEach(function (c) { if (c && c.active) l.push(c); }); return l; }
        hudOcultar() { if (this.hudObj) this.hudObj.lista.forEach(function (c) { if (c && c.destroy) c.destroy(); }); this.hudObj = null; }

        // ---------------------------------------------------------------- efectos
        fogonazo(x, y, k) {
            var s = k || 1, g = this.img("glow", x, y).setDepth(PRO.fx).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffffff).setScale(0.6 * s).setAlpha(1);
            this.tw({ targets: g, scale: 3.4 * s, alpha: 0, duration: 380, onComplete: function () { g.destroy(); } });
            this.velo.setAlpha(0.28 * s);
            this.tw({ targets: this.velo, alpha: 0, duration: 240 });
        }
        chispas(x, y, color, k) {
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
            var h = this.img("glow", x + azar(-30, 30), 560).setDepth(PRO.fx).setBlendMode(Phaser.BlendModes.ADD).setTint(col).setScale(0.35).setAlpha(0.9);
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
        /** La ronda termina: los objetos saltan de alegría entre fuegos de luz. */
        async celebrarRonda() {
            var self = this;
            this.entradaOn = false;
            sonar("rondaLista");
            for (var i = 0; i < 3; i++) this.fuego(azar(300, 1300), azar(170, 330));
            this.objs.forEach(function (w, i) { self.tw({ targets: w, auraA: 0.7, duration: 240, delay: i * 80 }); self.tw({ targets: w, pop: 1.18, duration: 200, yoyo: true, delay: i * 80 }); });
            await sleep(1500);
        }
        /** Los objetos, los podios y el álbum se despiden al terminar la ronda. */
        async despejar() {
            var self = this;
            this.entradaOn = false;
            this.objs.forEach(function (w, i) { self.tw({ targets: w, alpha: 0, pop: 0.3, duration: 420, delay: i * 40 }); self.tw({ targets: w, pp: 0, duration: 380, delay: 200 + i * 40, ease: "Back.easeIn" }); });
            this.huecos.forEach(function (h) { self.tw({ targets: h.spr, alpha: 0, duration: 300 }); });
            if (this.hudObj) this.hudObj.lista.forEach(function (c) { self.tw({ targets: c, scale: 0.001, duration: 300 }); });
            await sleep(900 + this.objs.length * 40);
        }

        /** Cierre «Álbum Mágico de Fotos»: las fotos 1 de las rondas cuelgan de una cuerda entre fuegos de luz. */
        async galeria() {
            var self = this;
            this.entradaOn = false; this.modo = "off"; this.visor.on = false; this.visor.alpha = 0;
            this.hudOcultar(); this.detenerReloj();
            await this.despejar();
            this.limpiarRonda();
            this.fotos = this.fotos.slice().sort(function (a, b) { return a.n - b.n; });
            var N = this.fotos.length, sep = 300, x0 = 800 - (N - 1) * sep / 2, yc = 340, esc = 0.8;
            var cuerda = this.add.graphics().setDepth(PRO.polaroid - 1);
            cuerda.lineStyle(5, 0x3a2a1a, 1); cuerda.beginPath();
            for (var s = 0; s <= 40; s++) { var u = s / 40, cx = 120 + u * 1360, cy = 188 + Math.sin(u * Math.PI) * 34; if (s) cuerda.lineTo(cx, cy); else cuerda.moveTo(cx, cy); }
            cuerda.strokePath();
            this.gal.push(cuerda);
            this.galeriaOn = true;
            for (var i = 0; i < N; i++) {
                var px = x0 + i * sep, u2 = (px - 120) / 1360, py = 188 + Math.sin(u2 * Math.PI) * 34;
                var rot = azar(-0.06, 0.06);
                var pol = this.polaroid("a", this.fotos[i].clave, px, py + 148, esc, null).setDepth(PRO.polaroid).setRotation(rot).setAlpha(0).setScale(0.3);
                var pin = this.img("pinza", px, py + 6).setDepth(PRO.polaroid + 1).setAlpha(0);
                this.gal.push(pol, pin);
                sonar("cuelga");
                this.tw({ targets: pol, alpha: 1, scale: esc, duration: 420, ease: "Back.easeOut" });
                this.tw({ targets: pin, alpha: 1, duration: 200, delay: 200 });
                this.tw({ targets: pol, rotation: rot * -1, duration: azar(2400, 3600), yoyo: true, repeat: -1, ease: "Sine.easeInOut", delay: 500 });
                await sleep(320);
            }
            this.fuegosOn = true;
            sonar("fiesta");
            (function lanzar() { if (!self.fuegosOn || !self.scene) return; self.fuego(azar(150, 1450), azar(110, 260)); setTimeout(lanzar, azar(380, 760)); })();
            await sleep(900);
        }
        pararFuegos() { this.fuegosOn = false; }

        /** La insignia aparece entre destellos, con su nombre debajo. */
        async insignia(nombre) {
            var vel = this.add.rectangle(800, 450, 2600, 1600, 0x10092a, 1).setDepth(PRO.velo - 20).setAlpha(0);
            this.tw({ targets: vel, alpha: 0.4, duration: 500 });
            var im = this.img("insignia", 800, 640).setDepth(PRO.velo + 2).setScale(0.05).setAlpha(0);
            var halo = this.img("glow", 800, 640).setDepth(PRO.velo + 1).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffd43b).setScale(0.2).setAlpha(0);
            var tx = this.add.text(800, 788, nombre || "", { fontFamily: FUENTE, fontSize: "46px", fontStyle: "700", color: "#fff3bf", stroke: "#2a1d4a", strokeThickness: 9, align: "center" }).setOrigin(0.5).setDepth(PRO.velo + 3).setAlpha(0);
            this.insigniaIm = im; this.haloIns = halo;
            sonar("medalla");
            this.tw({ targets: halo, scale: 3.2, alpha: 0.7, duration: 700 });
            this.tw({ targets: tx, alpha: 1, duration: 600, delay: 400 });
            await this.tw({ targets: im, scale: 0.8, alpha: 1, duration: 700, ease: "Back.easeOut" });
            this.chispas(800, 640, 0xffd43b, 1.4);
        }

        // ---------------------------------------------------------------- bucle
        dibujarObjetos(dt) {
            var self = this, t = this.t;
            this.objs.forEach(function (w) {
                if (!w.spr || !w.spr.scene) return;
                var off = w.estado === "libre" && w.v ? vaiven(w.v, t) : { dx: 0, dy: 0, rot: 0 };
                var tam = w.r * 2, pp = clamp(w.pp, 0, 1.2);
                w.x = w.x0 + off.dx; w.y = w.y0 + off.dy + w.lift;
                var base = tam / 256 * w.pop;
                var vis = w.estado !== "oculto" && w.alpha > 0.01;
                w.spr.setPosition(w.x, w.y).setScale(Math.max(0.001, base)).setRotation(off.rot + w.rot).setAlpha(w.alpha).setVisible(vis);
                var alto = (w.y0 - w.y) / 30;
                w.podio.setScale(Math.max(0.001, 0.92 * pp));
                var vo = self.lado === "izq" ? 1 : -1;
                w.sombra.setPosition(w.x0 + vo * 14, w.podio.y - 4).setScale((1.5 - alto * 0.1) * Math.max(0.001, w.pop), 0.4).setAlpha(vis ? 0.4 : 0);
                var aa = w.auraA;
                w.aura.setPosition(w.x, w.y).setDisplaySize(tam * 2, tam * 2).setAlpha(Math.max(0, aa)).setVisible(aa > 0.01);
            });
            void dt;
        }

        dibujarHuecos(dt) {
            var t = this.t, self = this;
            this.huecos.forEach(function (h) {
                if (!h.spr || !h.spr.scene) return;
                var pend = h.estado === "pendiente", brilla = pend && self.ay.brillar.indexOf(h.id) >= 0;
                var s = (h.r * 0.8 / 88) * (0.4 + 0.6 * h.pop) * (pend ? 1 + 0.05 * Math.sin(t * 4) : 1);
                if (pend) h.spr.setScale(s).setAlpha(h.a * 0.95).setRotation(0.05 * Math.sin(t * 2)).setPosition(h.x, h.y);
                var base = pend ? 0.16 + 0.08 * Math.sin(t * 3) : 0;
                var br = brilla ? 0.3 + 0.15 * Math.sin(t * 6) : 0;
                h.halo.setPosition(h.x, h.y).setScale((brilla ? 2.9 : 2.2) * h.pop).setAlpha(pend ? (base + br) * h.a : h.halo.alpha);
                if (brilla && Math.random() < dt * 5) {
                    var e = self.img("sparkle", h.x + azar(-70, 70), h.y + 30).setDepth(PRO.hueco + 2).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff3a0).setScale(0.25).setAlpha(1);
                    self.tw({ targets: e, y: h.y - 90, alpha: 0, duration: 900, onComplete: function () { e.destroy(); } });
                }
            });
            // flecha de la ayuda: señala el hueco pendiente
            var f = this.flecha, sn = this.ay.senalar, hs = sn ? this.huecos.filter(function (q) { return q.id === sn && q.estado === "pendiente"; })[0] : null;
            if (hs) f.setPosition(hs.x, hs.y - 150 - Math.abs(Math.sin(t * 5)) * 26).setAlpha(Math.min(1, f.alpha + dt * 4));
            else f.setAlpha(Math.max(0, f.alpha - dt * 5));
        }

        dibujarVisor(dt) {
            var v = this.visor, im = this.visorIm, luz = this.visorLuz;
            if (!v.on && v.alpha <= 0.01) { im.setVisible(false); luz.setAlpha(0); return; }
            var vel = v.guiado ? 3.2 : 20;
            v.x += (v.tx - v.x) * Math.min(1, dt * vel); v.y += (v.ty - v.y) * Math.min(1, dt * vel);
            v.idle += dt;
            var pulso = !this.down && this.entradaOn && !this.disparando && v.idle > 1.2 ? 1 + 0.045 * Math.sin(this.t * 6) : 1;
            var rad = this.radioVisor(), s = rad / G.VISOR * pulso;
            im.setVisible(true).setPosition(v.x + v.dx, v.y).setScale(s).setAlpha(v.alpha * (this.pausado ? 0.6 : 1));
            luz.setPosition(v.x, v.y).setScale(rad / 40).setAlpha(v.imant ? 0.35 * v.alpha : 0);
        }

        update(tiempo, delta) {
            if (this.pausado) return;
            var dt = Math.min(0.05, (delta || 16) / 1000);
            this.t += dt;
            var t = this.t, self = this;
            this.dibujarObjetos(dt); this.dibujarHuecos(dt); this.dibujarVisor(dt); this.dibujarReloj();
            // la luz del softbox respira; el polvo flota en el haz
            this.cono.setAlpha(this.ronda ? 0.42 + 0.06 * Math.sin(t * 2.1) : 0.3);
            this.motas.forEach(function (m) {
                var on = self.objs.length > 0;
                var a = on ? 0.26 + 0.2 * Math.sin(t * 1.3 + m.f) : 0;
                m.im.setAlpha(m.im.alpha + (a - m.im.alpha) * Math.min(1, dt * 3));
                m.im.x += m.vx * dt; m.im.y += m.vy * dt;
                if (m.im.y < 220) m.im.y = 720; if (m.im.y > 720) m.im.y = 230; if (m.im.x < 200) m.im.x = 1400; if (m.im.x > 1400) m.im.x = 200;
            });
            // ayuda por inactividad
            if (this.entradaOn && this.ayudaAuto && this.modo === "foto2" && this.ronda && !this.disparando) {
                this.tAyuda += dt * 1000;
                var umbral = this.ayudasDadas === 0 ? Number(S.juego.ayudaMs) || 11000 : Number(S.juego.ayudaRepetirMs) || 13000;
                if (this.tAyuda > umbral) { this.tAyuda = 0; this.ayudasDadas++; emitir("ayuda", { n: this.ayudasDadas }); }
            }
            if (this.haloIns && this.haloIns.active) this.haloIns.rotation += dt * 0.4;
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
        montar: function (contenedor, config) {
            el = contenedor;
            S.cfg = config; S.juego = config.juego || {};
            if (S.juego.escena) { W = S.juego.escena.ancho || W; H = S.juego.escena.alto || H; }
            if (!Phaser || !el || !G) return Promise.resolve(false);
            return fuentesListas().then(function () {
                return new Promise(function (resolve) {
                    espera = resolve;
                    juego = new Phaser.Game({
                        type: Phaser.AUTO, parent: el, backgroundColor: "#1d1b2e", banner: false,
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
        entrada: function (on) { if (!escena) return; escena.entradaOn = !!on; escena.tAyuda = 0; if (on && escena.scale) escena.scale.updateBounds(); },
        ayudaAutomatica: function (on) { if (escena) escena.ayudaAuto = !!on; },
        pausar: function (on) { if (!escena) return; escena.pausado = !!on; if (on) escena.tweens.pauseAll(); else escena.tweens.resumeAll(); },
        encender: function () { if (!escena) return Promise.resolve(); sonar("flash"); return escena.tw({ targets: escena.negro, alpha: 0, duration: 900 }); },
        prepararRonda: function (r) { if (escena) escena.prepararRonda(r); },
        mostrarObras: conEscena(function (r, ms) { return escena.mostrarObras(r, ms); }),
        destello: conEscena(function (t, ms) { return escena.destello(t, ms); }),
        desaparecer: conEscena(function (r) { return escena.desaparecer(r); }),
        revision: function (on) { if (escena) escena.revision(on); },
        foto1Resultado: function (res) { if (escena) escena.foto1Resultado(res); },
        resultadoFoto: conEscena(function (res, p) { return escena.resultadoFoto(res, p); }),
        ayuda: function (info) { if (escena) escena.ayuda(info); },
        radioVisor: function () { return escena ? escena.radioVisor() : 120; },
        celebrarRonda: conEscena(function () { return escena.celebrarRonda(); }),
        despejar: conEscena(function () { return escena.despejar(); }),
        limpiarRonda: function () { if (escena) escena.limpiarRonda(); },
        galeria: conEscena(function () { return escena.galeria(); }),
        pararFuegos: function () { if (escena) escena.pararFuegos(); },
        insignia: conEscena(function (n) { return escena.insignia(n); }),
        fotoLista: function () { return !!(escena && escena.fotoHecha); },
        /** Demo: la cámara se mueve sola hacia (xm, ym) del mundo. */
        demoVisor: function (xm, ym) { if (escena) { escena.visor.tx = xm; escena.visor.ty = ym; escena.visor.guiado = false; } },
        demoSoltar: function () { if (escena) { escena.visor.guiado = false; } },
        /** Coordenadas de pantalla de un elemento: visor, hueco:<id>, reloj. */
        puntoDe: function (id) {
            if (!escena) return null;
            var m = String(id).split(":"), a = m[0];
            if (a === "visor") return aPantalla(escena.visor.x, escena.visor.y);
            if (a === "hueco") { var h = escena.huecos.filter(function (q) { return q.id === m[1]; })[0]; return h ? aPantalla(h.x, h.y) : null; }
            if (a === "reloj") return aPantalla(TIMER.x, TIMER.y);
            return null;
        },
        aMundo: function (px, py) { return escena ? escena.aMundo(px, py) : { x: px, y: py }; },
        aPantalla: aPantalla,
        probar: {
            escena: function () { return escena; },
            /** Dispara (como un dedo) con el visor en (x, y) del mundo, sin mover el ratón. */
            disparar: function (x, y) { if (!escena || !escena.entradaOn || escena.disparando) return false; escena.apuntar(x, y); escena.disparar(); return true; },
            info: function () {
                var e = escena;
                return {
                    modo: e.modo, entradaOn: e.entradaOn, disparando: e.disparando, fotoHecha: e.fotoHecha, k: +e.k.toFixed(3), estudio: e.estIdx, lado: e.lado, revelados: e.revelados, fotos: e.fotos.length,
                    visor: { x: Math.round(e.visor.x), y: Math.round(e.visor.y), radio: Math.round(e.radioVisor()) }, ay: e.ay,
                    objetos: e.objs.map(function (w) { return { id: w.id, estado: w.estado, bien: w.bien, x: Math.round(w.x), y: Math.round(w.y) }; }),
                    huecos: e.huecos.map(function (h) { return { id: h.id, estado: h.estado, x: h.x, y: h.y }; })
                };
            }
        }
    };
    global.EscenaFotografo = API;
})(window);
