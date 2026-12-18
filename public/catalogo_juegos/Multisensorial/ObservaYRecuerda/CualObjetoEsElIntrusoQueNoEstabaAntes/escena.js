/**
 * EscenaCazador — «¿Cuál Objeto Es el Intruso Que No Estaba Antes?» (Phaser 4, mundo de diseño 1600 × 900 encajado en cualquier pantalla horizontal).
 *
 * Un cuarto (desván, sótano del museo o cueva del pirata) con luz: los objetos respiran mientras corre la barra de observación. Luego se
 * apaga todo (apagón, tapa de baúl o cortina de telarañas), los objetos se reacomodan y llegan los intrusos. La linterna sigue el dedo:
 * lo iluminado se ve; un objeto que ya estaba se alegra; el intruso tiembla y, si la luz se mantiene, queda atrapado en un frasco que va a la
 * repisa. La escena anima y avisa; no decide el flujo ni habla (eso es reglas.js / script.js).
 *
 *   configurar(nivel)           parámetros por edad (haz, carga, ayuda).
 *   prepararRonda(ronda)        repisa del lado de la ronda; limpia lo anterior.
 *   mostrarObras(ronda, ms)     los objetos aparecen con luz y corre la barra de observación.
 *   ocultar(tipo)               apagon | baul | telarana; los objetos se reacomodan y llegan los intrusos; la linterna se enciende.
 *   entrada(on) / explorar(on)  dedo/teclado activos (explorar activa solo la lógica: la usa la demo).
 *   celebrarRonda() · despejar() · limpiarRonda() · esperarCapturas() · galeria() · insignia(nivel, nombre) · pararFuegos()
 * Eventos (al): viejo {id, nuevo}, delata {id}, atrapado {id, quedan, total}, ayuda {motivo, objetivo, n}.
 * Cada animación que espera script.js devuelve una Promise con respaldo por tiempo (con la pestaña oculta los tweens no corren).
 */
(function (global) {
    "use strict";

    var Phaser = global.Phaser, G = global.GraficosCazador, R = global.ReglasCazador;
    var W = 1600, H = 900;
    var PRO = { fondo: 0, vivo: 3, sombra: 5, obra: 8, polvo: 10, osc: 20, brillo: 22, visto: 23, ayuda: 24, repisa: 26, frasco: 27, linterna: 28, cono: 29, tapa: 31, tela: 32, hud: 40, fx: 45, texto: 48, negro: 100 };
    var COLORES = [0xff6b6b, 0xffd43b, 0x51cf66, 0x4dabf7, 0xcc5de8, 0xff922b, 0xffffff];
    var PIVOTE = { x: 800, y: 1000 }, LARGO_LIN = 230, MAX_Y = 740;

    var cb = {};
    var S = { cfg: null, juego: {}, esc: 0, params: null, tema: "desvan" };
    var juego = null, escena = null, el = null, espera = null;

    function emitir(n, d) { if (cb[n]) { try { cb[n](d); } catch (e) { console.error("[Cazador] evento " + n, e); } } }
    function sonar(n, a) { var s = global.SonidosCazador; if (s && typeof s[n] === "function") { try { s[n](a); } catch (e) { /* sin audio */ } } }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function azar(a, b) { return a + Math.random() * (b - a); }
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

    class Escena extends Phaser.Scene {
        constructor() { super({ key: "cazador" }); }

        create() {
            escena = this;
            var self = this;
            G.claves().forEach(function (k) { if (!self.textures.exists(k)) self.textures.addCanvas(k, G.lienzo(k, { cfg: S.cfg, escenario: S.esc })); });
            this.t = 0; this.k = 1; this.pausado = false;
            this.ronda = null; this.objs = {}; this.lista = [];
            this.entradaOn = false; this.explorando = false; this.ayudaAuto = true; this.ayudasDadas = 0;
            this.luzEst = { osc: 0, hueco: 0, pulso: 0, linterna: 0 };
            this.luz = { x: 800, y: 560, tx: 800, ty: 560 };
            this.teclas = {};
            this.reloj = null; this.capturados = []; this.historial = []; this.capPend = []; this.repisaItems = []; this.slots = [];
            this.ayudaEst = R.crearEstadoAyuda(S.params);
            this.vivos = []; this.luciernagas = []; this.gotas = []; this.motas = [];
            this.cameras.main.setBackgroundColor("#0a0710");
            this.reacomodar();
            this.scale.on("resize", function () { self.reacomodar(); });
            this.armarFondo(); this.armarVivo(); this.armarOscuridad(); this.armarLinterna(); this.armarHud();
            this.input.on("pointerdown", function (p) { self.bajarDedo(p); });
            this.input.on("pointermove", function (p) { self.moverDedo(p); });
            this.teclado();
            this.negro = this.add.rectangle(800, 450, 3600, 2400, 0x000000, 1).setDepth(PRO.negro);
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
        diam() { return S.params.radioObjeto * H * 2.3; }
        hazPx() { return S.params.haz.radio * H; }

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

        // ---------------------------------------------------------------- armado del cuarto
        armarFondo() { this.add.image(G.OX, G.OY, "fondo").setOrigin(0, 0).setDepth(PRO.fondo); }

        armarVivo() {
            var self = this, tema = S.tema, P = G.puntos[tema] || {};
            // polvo que flota (se ve donde hay luz)
            for (var i = 0; i < 38; i++) this.motas.push({ im: this.img("mota", azar(60, 1540), azar(80, 780)).setDepth(PRO.polvo).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff1c9).setScale(azar(0.4, 0.95)).setAlpha(0.2), vx: azar(-7, 7), vy: azar(-9, 4), f: azar(0, 6) });
            if (tema === "desvan") {
                this.bomb = this.img("bombilla", P.bombilla.x, P.bombilla.y).setOrigin(0.5, 0).setDepth(PRO.vivo);
                this.bombGlow = this.img("glow", P.bombilla.x, 126).setDepth(PRO.vivo + 0.1).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffd98a).setDisplaySize(520, 520).setAlpha(0.3);
                this.luna = this.img("glow", P.luna.x, P.luna.y).setDepth(PRO.vivo).setBlendMode(Phaser.BlendModes.ADD).setTint(0x9ec5ff).setDisplaySize(620, 620).setAlpha(0.2);
                this.telas = P.telas.map(function (t) { return self.img("tela_esq", t.x, t.y).setOrigin(0, 0).setDepth(PRO.vivo + 0.2).setFlipX(t.lado < 0).setAlpha(0.9); });
                this.telas[1].setOrigin(1, 0);
            } else if (tema === "museo") {
                this.vitr = P.vitrinas.map(function (v) { return self.img("punto", v.x, v.y).setDisplaySize(v.w, v.h).setDepth(PRO.vivo).setBlendMode(Phaser.BlendModes.ADD).setTint(0x7fd1ff).setAlpha(0.08); });
                this.gotas = P.gotas.map(function (g) { return { g: g, t: azar(0, 2.5), im: self.img("gota", g.x, g.y0).setDepth(PRO.vivo).setAlpha(0), ring: self.img("aro", g.x, g.y1).setDepth(PRO.vivo).setTint(0x9fdcff).setScale(0.1, 0.035).setAlpha(0) }; });
            } else {
                this.antorchas = P.antorchas.map(function (a, i) {
                    return { a: a, f: i * 2, glow: self.img("glow", a.x, a.y - 50).setDepth(PRO.vivo).setBlendMode(Phaser.BlendModes.ADD).setTint(0xff9a3c).setDisplaySize(560, 560).setAlpha(0.3),
                        llama: self.img("llama", a.x, a.y - 8).setOrigin(0.5, 1).setDepth(PRO.vivo + 0.1).setBlendMode(Phaser.BlendModes.ADD) };
                });
                this.gotas = P.gotas.map(function (g) { return { g: g, t: azar(0, 3), im: self.img("gota", g.x, g.y0).setDepth(PRO.vivo).setAlpha(0), ring: self.img("aro", g.x, g.y1).setDepth(PRO.vivo).setTint(0x9fdcff).setScale(0.1, 0.035).setAlpha(0) }; });
                this.monedaT = 0;
                this.crearLuciernagas(14, PRO.brillo - 1, 0.45);
            }
            this.reacc = 0;
        }

        crearLuciernagas(n, prof, vol) {
            for (var i = 0; i < n; i++) {
                var im = this.img("glow", azar(80, 1520), azar(120, 800)).setDepth(prof).setBlendMode(Phaser.BlendModes.ADD).setTint(0xeaff7a).setScale(azar(0.14, 0.26)).setAlpha(0);
                this.luciernagas.push({ im: im, x: im.x, y: im.y, f: azar(0, 6), v: azar(0.4, 1), vol: vol });
            }
        }

        armarOscuridad() {
            this.hueco = this.img("hueco", 800, 560).setDepth(PRO.osc).setAlpha(0);
            this.rects = [0, 1, 2, 3].map(function () { return this.img("negro", 0, 0).setOrigin(0, 0).setDepth(PRO.osc).setAlpha(0); }, this);
        }

        armarLinterna() {
            this.lin = this.img("linterna", PIVOTE.x, PIVOTE.y).setOrigin(0.5, 1).setDepth(PRO.linterna).setAlpha(0);
            this.conoLuz = this.img("cono", PIVOTE.x, 800).setOrigin(0.5, 0).setDepth(PRO.cono).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff0b0).setAlpha(0);
            this.lente = this.img("glow", 800, 560).setDepth(PRO.cono).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff0b0).setAlpha(0);
        }

        armarHud() {
            this.gBarra = this.add.graphics().setDepth(PRO.hud);
            this.gAnillos = this.add.graphics().setDepth(PRO.hud);
            this.txtBarra = this.add.text(800, 84, "", { fontFamily: "Fredoka, Arial Rounded MT Bold, Arial", fontSize: "30px", fontStyle: "700", color: "#fff3bf", stroke: "#1b1030", strokeThickness: 7 }).setOrigin(0.5).setDepth(PRO.texto).setVisible(false);
        }

        // ---------------------------------------------------------------- entrada: dedo, ratón y teclado
        moverDedo(p) {
            if (!this.entradaOn) return;
            var m = this.aMundo(p.x, p.y);
            this.luz.tx = clamp(m.x, 30, W - 30); this.luz.ty = clamp(m.y, 30, MAX_Y);
        }
        bajarDedo(p) {
            if (!this.entradaOn) return;
            if (this.scale && this.scale.updateBounds) this.scale.updateBounds();
            this.moverDedo(p);
        }
        teclado() {
            var self = this;
            var map = { ArrowLeft: "izq", ArrowRight: "der", ArrowUp: "arr", ArrowDown: "aba" };
            this.onKey = function (ev, on) {
                if (!self.entradaOn) return;
                var k = map[ev.key];
                if (k) { self.teclas[k] = on; ev.preventDefault(); return; }
                if (on && (ev.key === "Enter" || ev.key === " ")) { self.saltarASiguiente(); ev.preventDefault(); }
            };
            this.kd = function (ev) { self.onKey(ev, true); };
            this.ku = function (ev) { self.onKey(ev, false); };
            document.addEventListener("keydown", this.kd); document.addEventListener("keyup", this.ku);
            this.events.once("shutdown", function () { document.removeEventListener("keydown", self.kd); document.removeEventListener("keyup", self.ku); });
        }
        /** Teclado: Enter/Espacio lleva la linterna al siguiente objeto del cuarto. */
        saltarASiguiente() {
            var l = this.lista.filter(function (o) { return o.estado === "osc"; });
            if (!l.length) return;
            this.salto = ((this.salto || 0) + 1) % l.length;
            this.luz.tx = l[this.salto].x; this.luz.ty = clamp(l[this.salto].y, 30, MAX_Y);
        }

        // ---------------------------------------------------------------- objetos
        crearObjeto(id, x, y, intruso, fase) {
            var D = this.diam(), cont = this.add.container(x, y).setDepth(PRO.obra);
            var sombra = this.img("glow", 0, D * 0.62).setTint(0x000000).setAlpha(0.35).setDisplaySize(D * 1.1, D * 0.22);
            var aura = this.img("glow", 0, 0).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setDisplaySize(D * 2.1, D * 2.1);
            var sp = this.img("o_" + id, 0, 0).setDisplaySize(D, D);
            cont.add([sombra, aura, sp]);
            var brillo = this.img("sparkle", x, y).setDepth(PRO.brillo).setBlendMode(Phaser.BlendModes.ADD).setTint(0xcfe8ff).setScale(0.3).setAlpha(0);
            var vistoIm = this.img("sparkle", x, y - D * 0.62).setDepth(PRO.visto).setBlendMode(Phaser.BlendModes.ADD).setTint(0x7dff9a).setScale(0.26).setAlpha(0);
            var o = { id: id, intruso: !!intruso, cont: cont, sombra: sombra, aura: aura, sp: sp, brillo: brillo, vistoIm: vistoIm, x: x, y: y, bx: x, by: y, fase: fase || azar(0, 6),
                estado: "obs", lit: 0, litAntes: false, esVisto: false, delata: 0, hop: -1, tOsc: 0, escala: 1,
                carga: R.crearEstadoCarga(S.params.cargaMs, S.params.descargaFactor) };
            this.objs[id] = o; this.lista.push(o);
            return o;
        }
        quitarObjeto(o) {
            [o.cont, o.brillo, o.vistoIm].forEach(function (g) { if (g && g.scene) g.destroy(); });
            delete this.objs[o.id];
            this.lista = this.lista.filter(function (x) { return x !== o; });
        }

        // ---------------------------------------------------------------- ronda: repisa, observación, ocultamiento
        configurarNivel(nivel) { S.params = R.parametrosNivel(S.cfg, nivel); this.ayudaEst = R.crearEstadoAyuda(S.params); }

        prepararRonda(r) {
            this.limpiarRonda();
            this.ronda = r;
            this.ayudaEst = R.crearEstadoAyuda(S.params); this.ayudasDadas = 0; this.capturados = []; this.capPend = [];
            this.armarRepisa(r);
            this.luzEst.osc = 0; this.luzEst.hueco = 0; this.luzEst.linterna = 0;
        }

        armarRepisa(r) {
            var self = this, n = r.intrusos.length, sx = r.lado === "izq" ? 112 : 1488;
            var ys = n <= 1 ? [470] : n === 2 ? [370, 590] : [275, 470, 665];
            this.slots = ys.slice(0, n).map(function (y) { return { x: sx, y: y, libre: true }; });
            var cy = (ys[0] + ys[n - 1]) / 2 + 34, alto = (ys[n - 1] - ys[0]) + 330;
            var fondo = this.img("estante", sx, cy).setDepth(PRO.repisa - 0.3).setDisplaySize(214, alto).setAlpha(0);
            this.repisaItems.push(fondo);
            this.slots.forEach(function (s) {
                var tabla = self.img("tabla", s.x, s.y + 92).setDepth(PRO.repisa - 0.2).setDisplaySize(186, 44).setAlpha(0);
                var sil = self.img("frasco", s.x, s.y).setDepth(PRO.repisa - 0.1).setScale(0.62).setAlpha(0).setTint(0x9fb8d6);
                s.sil = sil; self.repisaItems.push(tabla, sil);
            });
            this.repisaItems.forEach(function (g, i) { self.tw({ targets: g, alpha: g === fondo ? 0.95 : (g.texture && g.texture.key === "frasco" ? 0.28 : 1), duration: 500, delay: 60 * i }); });
        }

        /** Los objetos aparecen con luz y se quedan «respirando» mientras corre la barra de observación. */
        async mostrarObras(r, ms) {
            var self = this;
            this.ronda = r;
            this.txtBarra.setText((S.cfg.textos || {}).barra || "").setVisible(true);
            r.posicionesObservacion.forEach(function (p, i) {
                var o = self.crearObjeto(p.id, p.x * W, p.y * H, false, p.fase);
                o.aura.setTint(0xffe9a8).setAlpha(0.16);
                o.cont.setScale(0); o.sombra.setAlpha(0.3);
                self.tw({ targets: o.cont, scaleX: 1, scaleY: 1, duration: 420, delay: 150 * i, ease: "Back.easeOut" });
            });
            this.reloj = { t0: Date.now(), ms: ms, seg: -1 };
            await sleep(ms);
            this.reloj = null;
            this.txtBarra.setVisible(false);
            this.gBarra.clear();
        }

        /** Apagón / tapa de baúl / telarañas: nada se ve; los objetos se reacomodan, llegan los intrusos y se enciende la linterna. */
        async ocultar(tipo) {
            var self = this, r = this.ronda, L = this.luzEst, ap = tipo || "apagon";
            this.reloj = null; this.txtBarra.setVisible(false); this.gBarra.clear();
            sonar("apagon", ap);
            this.luz.x = this.luz.tx = 800; this.luz.y = this.luz.ty = 560;
            if (ap === "baul") {
                var tapa = this.img("tapa", 800, -60).setOrigin(0.5, 1).setDepth(PRO.tapa);
                this.tapa = tapa;
                this.tw({ targets: L, osc: 1, duration: 500, delay: 250 });
                await this.tw({ targets: tapa, y: 1150, duration: 650, ease: "Bounce.easeOut" });
                this.cameras.main.shake(260, 0.004);
                await sleep(500);
            } else if (ap === "telarana") {
                var a = this.img("tela_izq", -1450, -100).setOrigin(0, 0).setDepth(PRO.tela), b = this.img("tela_der", 3050, -100).setOrigin(1, 0).setDepth(PRO.tela);
                this.telaPan = [a, b];
                this.tw({ targets: L, osc: 1, duration: 800, delay: 300 });
                await Promise.all([this.tw({ targets: a, x: -240, duration: 950, ease: "Cubic.easeInOut" }), this.tw({ targets: b, x: 1840, duration: 950, ease: "Cubic.easeInOut" })]);
                await sleep(350);
            } else {
                // parpadeo y apagón
                var pasos = [0.5, 0.12, 0.7, 0.22, 1];
                for (var i = 0; i < pasos.length; i++) { L.osc = pasos[i]; await sleep(i === pasos.length - 1 ? 240 : 150); }
            }
            L.osc = 1; L.hueco = 0;
            // todo se reacomoda a oscuras y llegan los intrusos
            r.posicionesOscuridad.forEach(function (p) {
                var o = self.objs[p.id];
                if (!o) o = self.crearObjeto(p.id, p.x * W, p.y * H, p.intruso, p.fase);
                o.intruso = !!p.intruso; o.bx = o.x = p.x * W; o.by = o.y = p.y * H; o.fase = p.fase; o.estado = "osc"; o.tOsc = 0;
                o.aura.setAlpha(0); o.cont.setScale(1).setPosition(o.x, o.y); o.sp.clearTint(); o.sombra.setAlpha(0.35);
            });
            await sleep(450);
            // la tapa se abre / la cortina se retira
            if (ap === "baul") { sonar("ui"); await this.tw({ targets: this.tapa, y: -60, duration: 650, ease: "Cubic.easeIn" }); this.tapa.destroy(); this.tapa = null; }
            else if (ap === "telarana") { await Promise.all([this.tw({ targets: this.telaPan[0], x: -1450, duration: 800, ease: "Cubic.easeIn" }), this.tw({ targets: this.telaPan[1], x: 3050, duration: 800, ease: "Cubic.easeIn" })]); this.telaPan.forEach(function (g) { g.destroy(); }); this.telaPan = null; }
            // se enciende la linterna
            sonar("ui");
            this.tw({ targets: L, linterna: 1, duration: 400 });
            await this.tw({ targets: L, hueco: 1, duration: 650, ease: "Back.easeOut" });
        }

        // ---------------------------------------------------------------- juego: luz, carga, atrapar
        explorar(on) { this.explorando = !!on; if (on) { this.ayudaEst = R.crearEstadoAyuda(S.params); } }

        pendientes() { return this.lista.filter(function (o) { return o.intruso && o.estado === "osc"; }); }

        luzSobre(o) {
            return R.iluminado({ x: this.luz.x / W, y: this.luz.y / H }, { x: o.x / W, y: o.y / H }, { radio: S.params.haz.radio, aspecto: S.params.aspecto });
        }

        entraViejo(o) {
            var nuevo = !o.esVisto;
            o.esVisto = true; o.hop = 0;
            sonar("rayoEncuentra", true);
            this.chispas(o.x, o.y, 0x7dff9a, 0.7, 7);
            R.registrarViejo(this.ayudaEst, o.id);
            emitir("viejo", { id: o.id, nuevo: nuevo });
        }
        entraIntruso(o) {
            sonar("delata");
            R.registrarActividad(this.ayudaEst);
            emitir("delata", { id: o.id });
        }

        async atrapar(o) {
            var self = this, D = this.diam();
            o.estado = "capt";
            R.registrarActividad(this.ayudaEst);
            var s = this.slots.filter(function (q) { return q.libre; })[0] || this.slots[this.slots.length - 1] || { x: 1488, y: 470 };
            s.libre = false;
            this.capturados.push(o.id); this.historial.push(o.id);
            var quedan = this.pendientes().length;
            sonar("atrapa");
            o.brillo.setAlpha(0); o.vistoIm.setAlpha(0);
            o.cont.setDepth(PRO.frasco - 0.1);
            var jarEsc = 0.95, jar = this.img("frasco", o.x, -240).setDepth(PRO.frasco).setScale(jarEsc);
            var tarea = (async function () {
                await self.tw({ targets: jar, y: o.y - 20, duration: 480, ease: "Bounce.easeOut" });
                self.cameras.main.shake(140, 0.003);
                self.chispas(o.x, o.y, 0xfff3bf, 1, 10);
                o.aura.setTint(0xb48bff).setAlpha(0.55);
                self.tw({ targets: o.cont, scaleX: 0.8, scaleY: 0.8, duration: 260, ease: "Back.easeOut" });
                self.pulsoFondo();
                await sleep(420);
                // viaje a la repisa
                var p = { u: 0 }, x0 = o.x, y0 = o.y, esc1 = 0.62;
                await self.tw({ targets: p, u: 1, duration: 760, ease: "Sine.easeInOut", onUpdate: function () {
                    var u = p.u, x = x0 + (s.x - x0) * u, y = y0 + (s.y - y0) * u - Math.sin(u * Math.PI) * 120, sc = jarEsc + (esc1 - jarEsc) * u;
                    if (!self.vivo(jar)) return;
                    jar.setPosition(x, y + 20 * (1 - u)).setScale(sc); o.cont.setPosition(x, y + 20 * (1 - u) * 0).setScale(0.8 * sc / jarEsc);
                } });
                if (self.vivo(jar)) { jar.setPosition(s.x, s.y).setScale(esc1); o.cont.setPosition(s.x, s.y + 6).setScale(0.8 * esc1 / jarEsc); }
                o.x = s.x; o.y = s.y; o.bx = s.x; o.by = s.y; o.estado = "frasco"; o.jar = jar;
                if (s.sil) s.sil.setAlpha(0);
                self.chispas(s.x, s.y, 0xffe27a, 0.8, 8);
                await self.tw({ targets: jar, scaleX: esc1 * 1.12, scaleY: esc1 * 0.92, duration: 140, yoyo: true });
            })();
            this.capPend.push(tarea);
            emitir("atrapado", { id: o.id, quedan: quedan, total: this.ronda.intrusos.length });
            return tarea;
        }

        pulsoFondo() {
            var L = this.luzEst, self = this;
            this.tw({ targets: L, pulso: 0.35, duration: 220, yoyo: true });
            this.reacc = 1;
            void self;
        }

        /** Ayuda: el intruso emite un destello 1 s (nunca resuelve solo: solo orienta). */
        destello(o, ms) {
            var self = this, g = this.img("glow", o.x, o.y).setDepth(PRO.ayuda).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff3a8).setScale(0.3).setAlpha(0);
            this.tw({ targets: g, scale: 2.6, alpha: 0.95, duration: (ms || 1000) * 0.45, yoyo: true, ease: "Sine.easeInOut", onComplete: function () { g.destroy(); } });
            this.chispas(o.x, o.y, 0xfff3a8, 0.9, 8);
            sonar("pista");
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
        /** Vuelve la luz: los objetos que ya estaban celebran y la ronda queda lista. */
        async celebrarRonda() {
            var self = this, L = this.luzEst;
            this.entradaOn = false; this.explorando = false;
            sonar("encender");
            this.tw({ targets: L, linterna: 0, duration: 400 });
            await this.tw({ targets: L, osc: 0, duration: 900 });
            sonar("rondaLista");
            this.lista.forEach(function (o, i) {
                if (o.estado !== "osc") return;
                o.brillo.setAlpha(0); o.vistoIm.setAlpha(0);
                o.hop = 0; o.aura.setTint(0x7dff9a).setAlpha(0.35);
                setTimeout(function () { if (self.vivo(o.cont)) self.chispas(o.x, o.y, COLORES[i % COLORES.length], 0.9, 8); }, 100 + i * 140);
            });
            for (var i = 0; i < 2; i++) this.fuego(azar(300, 1300), azar(180, 380));
            await sleep(1700);
        }

        async despejar() {
            var self = this;
            var todo = this.lista.map(function (o) { return o.cont; }).concat(this.repisaItems, this.lista.map(function (o) { return o.jar; }).filter(Boolean));
            await Promise.all(todo.map(function (g) { return self.vivo(g) ? self.tw({ targets: g, alpha: 0, duration: 450 }) : null; }));
        }

        limpiarRonda() {
            var self = this;
            this.lista.slice().forEach(function (o) { if (o.jar && o.jar.scene) o.jar.destroy(); self.quitarObjeto(o); });
            this.repisaItems.forEach(function (g) { if (g && g.scene) g.destroy(); });
            this.repisaItems = []; this.slots = []; this.capturados = []; this.capPend = [];
            if (this.tapa) { this.tapa.destroy(); this.tapa = null; }
            if (this.telaPan) { this.telaPan.forEach(function (g) { g.destroy(); }); this.telaPan = null; }
            this.reloj = null; if (this.txtBarra) this.txtBarra.setVisible(false); if (this.gBarra) this.gBarra.clear(); if (this.gAnillos) this.gAnillos.clear();
            if (this.luzEst) { this.luzEst.osc = 0; this.luzEst.hueco = 0; this.luzEst.linterna = 0; }
            this.explorando = false;
        }

        /** Cierre «Galería de los atrapados»: los frascos de toda la partida brillan en una estantería, entre luciérnagas y fuegos de luz. */
        async galeria() {
            var self = this, L = this.luzEst;
            this.entradaOn = false; this.explorando = false;
            await this.despejar();
            this.limpiarRonda();
            this.tw({ targets: L, osc: 0.8, duration: 1300 });
            var est = this.img("estanteria", 560, 440).setDepth(PRO.repisa).setAlpha(0).setScale(0.88);
            this.finalItems = [est];
            await this.tw({ targets: est, alpha: 1, scale: 1, duration: 700, ease: "Back.easeOut" });
            var ids = this.historial.slice(), n = ids.length, fila1 = Math.ceil(n / 2), filas = [ids.slice(0, fila1), ids.slice(fila1)];
            this.finalJarras = [];
            filas.forEach(function (fila, fi) {
                var y = fi === 0 ? 312 : 602, sp = Math.min(215, 860 / Math.max(1, fila.length));
                fila.forEach(function (id, i) {
                    var x = 560 + (i - (fila.length - 1) / 2) * sp, esc = 0.82;
                    var aura = self.img("glow", x, y).setDepth(PRO.repisa + 0.1).setBlendMode(Phaser.BlendModes.ADD).setTint(COLORES[(i + fi * 3) % 5]).setDisplaySize(280, 280).setAlpha(0);
                    var obj = self.img("o_" + id, x, y + 4).setDepth(PRO.repisa + 0.2).setDisplaySize(86, 86).setAlpha(0);
                    var jar = self.img("frasco", x, y - 8).setDepth(PRO.repisa + 0.3).setScale(esc * 0.3).setAlpha(0);
                    self.finalItems.push(aura, obj, jar);
                    self.finalJarras.push({ aura: aura, obj: obj, jar: jar, x: x, y: y, f: azar(0, 6), esc: esc });
                    self.tw({ targets: jar, scale: esc, alpha: 1, duration: 420, delay: 160 * self.finalJarras.length, ease: "Back.easeOut" });
                    self.tw({ targets: obj, alpha: 1, duration: 420, delay: 160 * self.finalJarras.length });
                    self.tw({ targets: aura, alpha: 0.55, duration: 600, delay: 160 * self.finalJarras.length });
                });
            });
            this.finalOn = true; this.fuegosOn = true;
            this.crearLuciernagas(26, PRO.repisa + 0.5, 0.9);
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
            var t = this.t, self = this, L = this.luzEst, D = this.diam();

            // linterna: el haz sigue el dedo con suavizado; el teclado mueve el objetivo
            if (this.entradaOn) {
                var v = 640 * dt;
                if (this.teclas.izq) this.luz.tx -= v; if (this.teclas.der) this.luz.tx += v; if (this.teclas.arr) this.luz.ty -= v; if (this.teclas.aba) this.luz.ty += v;
                this.luz.tx = clamp(this.luz.tx, 30, W - 30); this.luz.ty = clamp(this.luz.ty, 30, MAX_Y);
            }
            var f = 1 - Math.exp(-dt * 12);
            this.luz.x += (this.luz.tx - this.luz.x) * f; this.luz.y += (this.luz.ty - this.luz.y) * f;
            this.dibujarOscuridad();
            this.dibujarBarra();

            // lógica de linterna: lo iluminado se ve y reacciona
            var carga = false;
            this.lista.forEach(function (o) {
                var D2 = D;
                if (o.estado === "obs") {
                    o.x = o.bx; o.y = o.by + Math.sin(t * 1.8 + o.fase) * 4;
                    o.escala = 1 + 0.04 * Math.sin(t * 2.1 + o.fase);
                } else if (o.estado === "osc") {
                    o.tOsc += dt;
                    var A = (self.ronda ? self.ronda.movAmp : 0.02) * H * Math.min(1, o.tOsc / 1.5), w = (self.ronda ? self.ronda.movVel : 0.35) * 1.2, sg = self.ronda ? self.ronda.sentido : 1;
                    if (self.ronda && self.ronda.mov === "deriva") { o.x = o.bx + A * Math.sin(0.7 * w * t + o.fase); o.y = o.by + A * Math.sin(1.13 * w * t + o.fase * 2.3); }
                    else { o.x = o.bx + A * Math.cos(sg * w * t + o.fase); o.y = o.by + A * Math.sin(sg * w * t + o.fase); }
                    o.escala = 1;
                    var lit = self.explorando && self.luzSobre(o);
                    if (lit && !o.litAntes) { if (o.intruso) self.entraIntruso(o); else self.entraViejo(o); }
                    o.litAntes = lit;
                    o.lit += ((lit ? 1 : 0) - o.lit) * Math.min(1, dt * 10);
                    if (o.intruso && self.explorando) {
                        o.carga = R.avanzarCarga(o.carga, dtMs, lit);
                        if (lit && o.carga.carga > 0.02) { carga = true; sonar("cargando", o.carga.carga); }
                        if (o.carga.atrapado) self.atrapar(o);
                    }
                    o.delata += ((o.intruso && o.lit > 0.5 ? 1 : 0) - o.delata) * Math.min(1, dt * 8);
                    if (o.hop >= 0) { o.hop += dt; if (o.hop > 0.9) o.hop = -1; }
                } else if (o.estado === "frasco") {
                    o.escala = 0.8 * 0.62 / 0.95 * (1 + 0.03 * Math.sin(t * 2.4 + o.fase));
                }
                if (o.estado === "obs" || o.estado === "osc") {
                    var tremor = o.delata * Math.sin(t * 70) * 3.2, salto = o.hop >= 0 ? -Math.abs(Math.sin(o.hop * 9)) * 18 * (1 - o.hop / 0.9) : 0;
                    o.cont.setPosition(o.x + tremor, o.y + salto);
                    o.cont.setScale(o.escala * (1 + 0.08 * o.lit * (o.intruso ? 0 : 1)));
                    if (o.estado === "osc") {
                        var hp = self.hazPx(), dl = Math.hypot(self.luz.x - o.x, self.luz.y - o.y), vis = clamp((1.4 * hp * clamp(L.hueco, 0.001, 1.15) - dl) / (0.45 * hp), 0, 1);
                        o.cont.setAlpha(L.osc > 0.5 ? vis : 1);
                    }
                    if (o.estado === "osc") {
                        if (o.intruso) { o.aura.setTint(0xb06bff).setAlpha(0.6 * o.lit * (0.8 + 0.2 * Math.sin(t * 25))); if (o.lit > 0.45) o.sp.setTint(0xe2c6ff); else o.sp.clearTint(); }
                        else { o.aura.setTint(0x7dff9a).setAlpha(0.5 * o.lit + (o.hop >= 0 ? 0.3 : 0)); }
                        var oscA = clamp((L.osc - 0.5) * 2, 0, 1);
                        o.brillo.setPosition(o.x, o.y).setAlpha(oscA * (1 - o.lit) * (0.12 + 0.3 * Math.pow(Math.sin(t * 2.2 + o.fase), 2))).setScale(0.26 + 0.08 * Math.sin(t * 3 + o.fase));
                        o.vistoIm.setPosition(o.x, o.y - D2 * 0.62).setAlpha(o.esVisto && !o.intruso ? oscA * (0.4 + 0.15 * Math.sin(t * 3 + o.fase)) : 0).setRotation(t * 0.8);
                    }
                } else if (o.estado === "frasco") {
                    var by = o.by + Math.sin(t * 2 + o.fase) * 3;
                    o.cont.setPosition(o.x, by + 6).setScale(o.escala);
                    if (o.jar) o.jar.setPosition(o.x, by);
                    o.aura.setAlpha(0.5 + 0.18 * Math.sin(t * 2.6 + o.fase));
                } else if (o.estado === "capt") {
                    o.aura.setAlpha(0.45 + 0.15 * Math.sin(t * 20));
                }
            });
            this.dibujarAnillos();

            // ayuda: el intruso emite un destello si el niño repite el mismo objeto o se queda quieto
            if (this.explorando && this.entradaOn && this.ayudaAuto) {
                var pend = this.pendientes().map(function (o) { return o.id; });
                var info = R.ayuda(this.ayudaEst, dtMs, pend);
                if (info.dar) {
                    this.ayudasDadas++;
                    var ob = this.objs[info.objetivo];
                    R.ayudaDada(this.ayudaEst);
                    if (ob) this.destello(ob, info.duracionMs);
                    emitir("ayuda", { motivo: info.motivo, objetivo: info.objetivo, n: this.ayudasDadas });
                }
            }
            void carga;

            // fondo vivo
            this.animarVivo(dt, t);
            if (this.finalOn) this.finalJarras.forEach(function (j) {
                var b = Math.sin(t * 2 + j.f) * 4;
                j.jar.y = j.y - 8 + b; j.obj.y = j.y + 4 + b; j.aura.y = j.y + b; j.aura.setAlpha(0.45 + 0.18 * Math.sin(t * 2.6 + j.f)); j.jar.setRotation(0.03 * Math.sin(t * 1.4 + j.f)); j.obj.setRotation(0.05 * Math.sin(t * 1.9 + j.f));
            });
            if (this.halo && this.halo.active) this.halo.rotation += dt * 0.4;
            if (this.insigniaIm && this.insigniaIm.active) this.insigniaIm.setScale(0.8 + 0.025 * Math.sin(t * 2.2));
        }

        dibujarOscuridad() {
            var L = this.luzEst, a = 0.978 * clamp(L.osc, 0, 1);
            var R0 = this.hazPx() / 0.7 * (1 + L.pulso), esc = Math.max(0.001, 2 * R0 / 512 * clamp(L.hueco, 0, 1.15)), r = 256 * esc, cx = this.luz.x, cy = this.luz.y;
            this.hueco.setPosition(cx, cy).setScale(esc).setAlpha(a);
            var X0 = -3000, X1 = 4600, Y0 = -2200, Y1 = 3200, rs = this.rects;
            rs[0].setPosition(X0, Y0).setDisplaySize(cx - r - X0, Y1 - Y0);
            rs[1].setPosition(cx + r, Y0).setDisplaySize(X1 - (cx + r), Y1 - Y0);
            rs[2].setPosition(cx - r, Y0).setDisplaySize(2 * r, cy - r - Y0);
            rs[3].setPosition(cx - r, cy + r).setDisplaySize(2 * r, Y1 - (cy + r));
            rs.forEach(function (q) { q.setAlpha(a); });
            // linterna física y haz cónico
            var al = L.linterna, dx = cx - PIVOTE.x, dy = cy - PIVOTE.y, dist = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / dist, uy = dy / dist;
            this.lin.setRotation(Math.atan2(dx, -dy)).setAlpha(al);
            var hx = PIVOTE.x + ux * LARGO_LIN, hy = PIVOTE.y + uy * LARGO_LIN, len = Math.max(10, dist - LARGO_LIN);
            this.conoLuz.setPosition(hx, hy).setRotation(Math.atan2(-ux, uy)).setScale(1.7 * this.hazPx() / 292, len / 440).setAlpha(0.2 * al * clamp(L.osc, 0, 1));
            this.lente.setPosition(cx, cy).setDisplaySize(this.hazPx() * 1.2, this.hazPx() * 1.2).setAlpha(0.22 * al * clamp(L.osc, 0, 1));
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

        dibujarAnillos() {
            var g = this.gAnillos, D = this.diam();
            g.clear();
            this.lista.forEach(function (o) {
                if (!o.intruso || o.estado !== "osc" || o.carga.carga < 0.02) return;
                var c = o.carga.carga, rad = D * 0.7, col = c > 0.66 ? 0x69db7c : c > 0.33 ? 0xffe066 : 0xffb347;
                g.lineStyle(14, 0x1b1030, 0.55); g.beginPath(); g.arc(o.x, o.y, rad, 0, Math.PI * 2, false); g.strokePath();
                g.lineStyle(10, col, 1); g.beginPath(); g.arc(o.x, o.y, rad, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * c, false); g.strokePath();
            });
        }

        animarVivo(dt, t) {
            var self = this, L = this.luzEst, luzOn = 1 - clamp(L.osc, 0, 1) * 0.5;
            this.motas.forEach(function (m) {
                m.im.setAlpha(0.18 + 0.16 * Math.sin(t * 1.3 + m.f));
                m.im.x += m.vx * dt; m.im.y += m.vy * dt;
                if (m.im.y < 60) m.im.y = 800; if (m.im.y > 820) m.im.y = 80; if (m.im.x < 40) m.im.x = 1560; if (m.im.x > 1560) m.im.x = 40;
            });
            var flare = this.reacc > 0 ? this.reacc : 0; if (this.reacc > 0) this.reacc = Math.max(0, this.reacc - dt * 1.6);
            if (S.tema === "desvan") {
                var rot = 0.09 * Math.sin(t * 1.15);
                this.bomb.setRotation(rot);
                this.bombGlow.setPosition(G.puntos.desvan.bombilla.x - Math.sin(rot) * 146, G.puntos.desvan.bombilla.y + Math.cos(rot) * 146).setAlpha((0.3 + 0.05 * Math.sin(t * 9) + 0.3 * flare) * luzOn);
                this.luna.setAlpha((0.17 + 0.05 * Math.sin(t * 0.7)) * luzOn);
                this.telas.forEach(function (g, i) { g.setRotation(0.025 * Math.sin(t * 0.9 + i * 2) * (i ? -1 : 1)); });
            } else if (S.tema === "museo") {
                this.vitr.forEach(function (v, i) { v.setAlpha((0.07 + 0.05 * Math.sin(t * 1.4 + i * 2) + 0.12 * flare) * luzOn); });
                this.gotear(dt);
            } else {
                this.antorchas.forEach(function (a) {
                    var fl = 1 + 0.12 * Math.sin(t * 13 + a.f) + 0.07 * Math.sin(t * 29 + a.f * 2);
                    a.llama.setScale(0.9 * fl, 0.95 * fl + 0.2 * flare).setAlpha(0.95 * luzOn); a.glow.setAlpha((0.3 + 0.07 * Math.sin(t * 11 + a.f) + 0.25 * flare) * luzOn);
                });
                this.gotear(dt);
                this.monedaT -= dt;
                if (this.monedaT <= 0) {
                    this.monedaT = azar(0.3, 0.7);
                    var P = G.puntos.cueva.monedas, e = this.img("sparkle", P.x + azar(-P.w / 2, P.w / 2), P.y - azar(50, 100)).setDepth(PRO.vivo + 0.3).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff1a8).setScale(0.05).setAlpha(1);
                    this.tw({ targets: e, scale: azar(0.25, 0.4), alpha: 0, rotation: 1, duration: 600, onComplete: function () { e.destroy(); } });
                }
            }
            this.luciernagas.forEach(function (q) {
                q.f += dt * q.v; q.x += Math.cos(q.f * 1.3) * 22 * dt; q.y += Math.sin(q.f * 1.7) * 18 * dt;
                if (q.x < 30) q.x = 1570; if (q.x > 1570) q.x = 30; if (q.y < 60) q.y = 840; if (q.y > 860) q.y = 70;
                q.im.setPosition(q.x, q.y).setAlpha(q.vol * (0.25 + 0.75 * Math.pow(Math.max(0, Math.sin(q.f * 2.1)), 2)));
            });
        }

        gotear(dt) {
            var self = this;
            this.gotas.forEach(function (d) {
                d.t -= dt;
                if (d.t > 0) return;
                d.t = azar(1.6, 3.4);
                d.im.setPosition(d.g.x, d.g.y0).setAlpha(1);
                self.tw({ targets: d.im, y: d.g.y1, duration: 520 + (d.g.y1 - d.g.y0) * 0.5, ease: "Quad.easeIn", onComplete: function () {
                    d.im.setAlpha(0);
                    d.ring.setPosition(d.g.x, d.g.y1).setScale(0.08, 0.03).setAlpha(0.7);
                    self.tw({ targets: d.ring, scaleX: 0.5, scaleY: 0.17, alpha: 0, duration: 800 });
                } });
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
            S.tema = e.tema || ["desvan", "museo", "cueva"][S.esc] || "desvan";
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
            });
        },
        listo: function () { return !!escena; },
        al: function (n, fn) { cb[n] = fn; },
        configurar: function (nivel) { if (escena) escena.configurarNivel(nivel); else S.params = R.parametrosNivel(S.cfg, nivel); },
        reacomodar: function () { if (juego) { juego.scale.refresh(); juego.scale.updateBounds(); if (escena) escena.reacomodar(); } },
        entrada: function (on) {
            if (!escena) return;
            escena.entradaOn = !!on; escena.explorando = !!on;
            if (on) { if (escena.scale) escena.scale.updateBounds(); escena.ayudaEst = R.crearEstadoAyuda(S.params); }
            else escena.teclas = {};
        },
        explorar: function (on) { if (escena) escena.explorar(on); },
        ayudaAutomatica: function (on) { if (escena) escena.ayudaAuto = !!on; },
        pausar: function (on) { if (!escena) return; escena.pausado = !!on; if (on) escena.tweens.pauseAll(); else escena.tweens.resumeAll(); },
        encender: function () { if (!escena) return Promise.resolve(); sonar("encender"); return escena.tw({ targets: escena.negro, alpha: 0, duration: 900 }); },
        prepararRonda: function (r) { if (escena) escena.prepararRonda(r); },
        mostrarObras: conEscena(function (r, ms) { return escena.mostrarObras(r, ms); }),
        ocultar: conEscena(function (t) { return escena.ocultar(t); }),
        celebrarRonda: conEscena(function () { return escena.celebrarRonda(); }),
        despejar: conEscena(function () { return escena.despejar(); }),
        limpiarRonda: function () { if (escena) escena.limpiarRonda(); },
        esperarCapturas: function () { return escena ? Promise.race([Promise.all(escena.capPend), sleep(6000)]) : Promise.resolve(); },
        galeria: conEscena(function () { return escena.galeria(); }),
        pararFuegos: function () { if (escena) escena.pararFuegos(); },
        insignia: conEscena(function (nivel, nombre) { return escena.insignia(nivel, nombre); }),
        pendientes: function () { return escena ? escena.pendientes().map(function (o) { return { id: o.id }; }) : []; },
        capturadosRonda: function () { return escena ? escena.capturados.length : 0; },
        // demo: lleva la linterna a un objeto (la mano la sigue) y espera a que llegue
        demoLuzA: conEscena(function (id, ms) {
            var o = escena.objs[id];
            if (!o) return Promise.resolve();
            return new Promise(function (res) {
                var t0 = Date.now();
                (function paso() {
                    var oo = escena.objs[id];
                    if (!oo) { res(); return; }
                    escena.luz.tx = oo.x; escena.luz.ty = oo.y;
                    var d = Math.hypot(escena.luz.x - oo.x, escena.luz.y - oo.y);
                    if (d < 30 || Date.now() - t0 > (ms || 2600)) res(); else setTimeout(paso, 40);
                })();
            });
        }),
        demoLuzLibre: function (x, y) { if (escena) { escena.luz.tx = x; escena.luz.ty = y; } },
        /** Coordenadas de pantalla: luz | objeto:<id>. */
        puntoDe: function (id) {
            if (!escena) return null;
            var m = String(id).split(":");
            if (m[0] === "luz") return aPantalla(escena.luz.x, escena.luz.y);
            if (m[0] === "objeto") { var o = escena.objs[m[1]]; return o ? aPantalla(o.x, o.y) : null; }
            return null;
        },
        aPantalla: aPantalla,
        probar: {
            escena: function () { return escena; },
            luzEn: function (x, y) { if (!escena) return false; escena.luz.x = escena.luz.tx = x; escena.luz.y = escena.luz.ty = y; return true; },
            info: function () {
                var e = escena;
                return {
                    entradaOn: e.entradaOn, explorando: e.explorando, osc: +e.luzEst.osc.toFixed(2), hueco: +e.luzEst.hueco.toFixed(2), k: +e.k.toFixed(3),
                    luz: { x: Math.round(e.luz.x), y: Math.round(e.luz.y) }, capturados: e.capturados.slice(), historial: e.historial.slice(),
                    objs: e.lista.map(function (o) { return { id: o.id, intruso: o.intruso, estado: o.estado, x: Math.round(o.x), y: Math.round(o.y), lit: +o.lit.toFixed(2), carga: +o.carga.carga.toFixed(2) }; })
                };
            }
        }
    };
    global.EscenaCazador = API;
})(window);
