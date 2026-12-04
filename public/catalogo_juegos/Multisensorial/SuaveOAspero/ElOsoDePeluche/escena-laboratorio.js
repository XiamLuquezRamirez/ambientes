/**
 * EscenaAnalisis — el «Laboratorio de Análisis y Discriminación Táctil» (Phaser 4).
 *
 *   arriba:  cámara de análisis mágica: campana de luz, plataforma, monitor MICRO-RELIEVE (lo que ve la lupa) y
 *            monitor ESCÁNER DE FRICCIÓN (ondas, intensidad y fibras); lupa de micro-relieve que se arrastra.
 *   centro:  la muestra sobre la plataforma: se frota, se rueda, se prensa o se limpia su cápsula.
 *   abajo:   panel de cinco módulos clasificadores: SUAVE, ÁSPERO, LISO, RUGOSO y ESPONJOSO.
 *   fondo:   tubos con burbujas, engranajes, luces del techo, partículas, piso luminoso; todo reacciona.
 *
 * Mecánicas (config.retos[].mecanica): frotar (escáner de fricción, el oso primero), rodillo (la huella en la
 * plastilina y arrastrar la muestra al módulo), prensa (mantener presionado el botón rojo) y detective (un módulo
 * pide una cualidad; se limpian cápsulas empañadas y se lleva la correcta). Al final, cinematica().
 *
 * No decide (ReglasAnalisis) ni habla (script.js): dibuja, lee el dedo y avisa con eventos.
 */
(function (global) {
    "use strict";

    var R = global.ReglasAnalisis;
    var D = global.DibujosAnalisis;
    var Phaser = global.Phaser;
    var H = 720, W = 1280;
    var FUENTE = "Fredoka, 'Arial Rounded MT Bold', Arial, sans-serif";

    var COL = {
        suave: { fondo: 0xff8cc6, borde: 0xc2255c, claro: 0xffdeeb, onda: 0xffd43b },
        aspero: { fondo: 0xffa94d, borde: 0xc2410c, claro: 0xffe8cc, onda: 0xff922b },
        liso: { fondo: 0x4dabf7, borde: 0x1864ab, claro: 0xd0ebff, onda: 0x74c0fc },
        rugoso: { fondo: 0xb08968, borde: 0x5c3d1e, claro: 0xede0d4, onda: 0xa47148 },
        esponjoso: { fondo: 0xffd43b, borde: 0xe67700, claro: 0xfff3bf, onda: 0xfcc419 }
    };
    var ICONO = { suave: "icoSuave", aspero: "icoAspero", liso: "icoLiso", rugoso: "icoRugoso", esponjoso: "icoEsponjoso" };
    var NOMBRE = { suave: "SUAVE", aspero: "ÁSPERO", liso: "LISO", rugoso: "RUGOSO", esponjoso: "ESPONJOSO" };

    var cb = {};
    var S = { cfg: null, objetos: {}, retos: [], nivel: 0, reto: null, juego: {} };
    var juego = null, escena = null, el = null, espera = null;

    // ------------------------------------------------------------------ utilidades

    function emitir(n, d) { if (cb[n]) { try { cb[n](d); } catch (e) { console.error("[Analisis] evento " + n, e); } } }
    function sonar(n, a) { var s = global.SonidosTextura; if (s && typeof s[n] === "function") { try { s[n](a); } catch (e) { /* sin audio */ } } }
    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    function lerp(a, b, t) { return a + (b - a) * t; }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function dist(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
    function kz(key) { var c = D.lienzo(key); return c && c.__escala ? c.__escala : 1; }
    function mezclar(c0, c1, t) {
        var a = Phaser.Display.Color.IntegerToColor(c0), b = Phaser.Display.Color.IntegerToColor(c1);
        return Phaser.Display.Color.GetColor(Math.round(lerp(a.red, b.red, t)), Math.round(lerp(a.green, b.green, t)), Math.round(lerp(a.blue, b.blue, t)));
    }
    function hsv(h, s, v) { return Phaser.Display.Color.HSVToRGB(((h % 1) + 1) % 1, s, v).color; }
    function mecanica() { return (S.reto && S.reto.mecanica) || "frotar"; }
    function cfgObj(id) { return S.objetos[id] || {}; }
    /** Objetos del juego y los dibujos que piden (para rasterizar solo esos). */
    function idsConDibujo() {
        var ids = Object.keys(S.objetos);
        return ids.concat(ids.map(function (id) { return S.objetos[id].dibujo; }).filter(Boolean));
    }
    function claveDibujo(id) { var c = cfgObj(id); return "obj-" + (c.dibujo && c.dibujo !== "oso" ? c.dibujo : id); }

    // ------------------------------------------------------------------ distribución (mundo de alto 720, ancho variable)

    function calcularLayout(w) {
        var cx = w / 2;
        var off = clamp(w * 0.27, 285, 420);
        var x0 = 24, x1 = w - (S.reserva || 172), gap = 12;
        var mw = (x1 - x0 - 4 * gap) / 5, mh = 146;
        var modulos = R.CUALIDADES.map(function (c, i) { return { clase: c, x: x0 + mw / 2 + i * (mw + gap), y: 556 + mh / 2, w: mw, h: mh }; });
        return {
            W: w, H: H, cx: cx,
            obj: { x: cx, y: 326 },
            plataforma: { x: cx, y: 446, rx: 172, ry: 30 },
            campana: { x: cx, y: 22 },
            micro: { x: cx - off, y: 138, w: 250, h: 156 },
            escaner: { x: cx + off, y: 138, w: 250, h: 156 },
            lupa: { x: cx - 300, y: 468 },
            rodillo: { x: cx + 232, y: 410 },
            tira: { x: cx, y: 504, w: 340, h: 42 },
            boton: { x: cx + 300, y: 476 },
            capsulas: [cx - 222, cx, cx + 222],
            modulos: modulos,
            panelY: 556,
            zoeX: 100, zeusX: w - 100, pieY: 506,
            piso: 520
        };
    }

    // ------------------------------------------------------------------ escena

    function Escena() { Phaser.Scene.call(this, { key: "analisis" }); }
    Escena.prototype = Object.create(Phaser.Scene.prototype);
    Escena.prototype.constructor = Escena;
    var P = Escena.prototype;

    var RESERVADAS = { targets: 1, duration: 1, ease: 1, delay: 1, yoyo: 1, repeat: 1, onComplete: 1, onUpdate: 1, hold: 1, repeatDelay: 1, onStart: 1 };

    /** Tween que resuelve una Promise, con respaldo por tiempo (con la pestaña oculta los tweens no corren). */
    P.animar = function (cfgT) {
        var self = this;
        var objetivos = Array.isArray(cfgT.targets) ? cfgT.targets : [cfgT.targets];
        var inicio = objetivos.map(function (o) {
            var copia = {};
            Object.keys(cfgT).forEach(function (k) { if (!RESERVADAS[k] && o) copia[k] = o[k]; });
            return copia;
        });
        var alTerminar = cfgT.onComplete, alActualizar = cfgT.onUpdate;
        var hecho = false;
        return new Promise(function (resolve) {
            var terminar = function () {
                if (hecho) return;
                hecho = true;
                if (alTerminar) { try { alTerminar(); } catch (e) { console.error("[Analisis] tween", e); } }
                resolve();
            };
            cfgT.onComplete = terminar;
            var tw = self.tweens.add(cfgT);
            var plazo = (Number(cfgT.duration) || 0) * (cfgT.yoyo ? 2 : 1) * ((cfgT.repeat || 0) + 1) + (Number(cfgT.delay) || 0) + 500;
            setTimeout(function () {
                if (hecho) return;
                try { if (tw && tw.remove) tw.remove(); else if (tw && tw.stop) tw.stop(); } catch (e) { /* ya terminó */ }
                objetivos.forEach(function (o, i) {
                    if (!o) return;
                    Object.keys(cfgT).forEach(function (k) {
                        if (RESERVADAS[k]) return;
                        if (cfgT.yoyo) o[k] = inicio[i][k];
                        else if (typeof cfgT[k] === "number") o[k] = cfgT[k];
                    });
                });
                if (alActualizar) { try { alActualizar(); } catch (e) { /* noop */ } }
                terminar();
            }, plazo);
        });
    };

    /** Imagen de un dibujo de DibujosAnalisis a escala de diseño `s` (1 = tamaño del SVG). */
    P.img = function (key, x, y, s) {
        var im = this.add.image(x, y, key);
        im.setScale((s == null ? 1 : s) / kz(key));
        im.__s = s == null ? 1 : s;
        return im;
    };
    P.escalar = function (im, s) { im.setScale(s / kz(im.texture.key)); im.__s = s; return im; };
    P.texto = function (x, y, txt, tam, color, borde) {
        return this.add.text(x, y, txt, {
            fontFamily: FUENTE, fontSize: tam + "px", fontStyle: "bold", color: color || "#ffffff", align: "center",
            stroke: borde || "#2b2a5c", strokeThickness: borde === "" ? 0 : Math.max(3, Math.round(tam / 6))
        }).setOrigin(0.5);
    };

    P.preload = function () { /* las texturas vienen de DibujosAnalisis.preparar() */ };

    P.create = function () {
        escena = this;
        var self = this;
        D.claves().forEach(function (k) { if (!self.textures.exists(k)) self.textures.addCanvas(k, D.lienzo(k)); });
        R.CUALIDADES.forEach(function (c) { var cv = D.patron(c); if (cv && !self.textures.exists("pat-" + c)) self.textures.addCanvas("pat-" + c, cv); });
        this.vistaTex = this.textures.exists("vistaLupa") ? this.textures.get("vistaLupa") : this.textures.createCanvas("vistaLupa", 256, 256);
        this.huellaTex = this.textures.exists("huella") ? this.textures.get("huella") : this.textures.createCanvas("huella", 680, 84);
        this.t = 0;
        this.L = calcularLayout(W);
        this.estado = "inicio";
        this.entradaOn = false;
        this.demoActiva = false;
        this.demoCancel = false;
        this.ayudaAuto = true;
        this.pausado = false;
        this.tQuieto = 0;
        this.ayudas = 0;
        this.errores = 0;
        this.parts = [];
        this.objs = [];
        this.actual = null;
        this.puntero = null;
        this.coleccion = {};
        this.usados = {};
        this.prog = R.nuevoProgreso(0);
        this.amb = { act: 0, tono: 0x9775fa, tonoObj: 0x9775fa, luz: 0.25, luzObj: 0.25, scan: 0, intens: 0, calib: 0, verde: 0, fiesta: false, hue: 0, flash: 0, oscuro: 0, lupa: 0, encendido: 0 };
        this.onda = { clase: null, fase: 0, amp: 0 };
        this.crearFondo();
        this.crearCamara();
        this.crearMonitores();
        this.crearPanel();
        this.crearHerramientas();
        this.crearLupa();
        this.ayudaG = this.add.graphics().setDepth(70);
        this.velo = this.add.rectangle(0, 0, 4000, 4000, 0xffffff, 0).setOrigin(0).setDepth(200);
        this.sombraCine = this.add.rectangle(0, 0, 4000, 4000, 0x0b0a2a, 0).setOrigin(0).setDepth(19);

        this.input.on("pointerdown", function (p) { self.scale.updateBounds(); self.bajar(p.worldX, p.worldY, p.id, false); });
        this.input.on("pointermove", function (p) { self.mover(p.worldX, p.worldY, p.id, false, p.isDown); });
        this.input.on("pointerup", function (p) { self.subir(p.worldX, p.worldY, p.id, false); });
        this.input.on("gameout", function () { if (self.puntero && !self.puntero.demo) self.subir(self.puntero.x, self.puntero.y, self.puntero.id, false); });

        if (espera) { var r = espera; espera = null; r(true); }
    };

    // ------------------------------------------------------------------ fondo del laboratorio

    P.crearFondo = function () {
        this.fondo = this.add.graphics().setDepth(0);
        this.capaLuz = this.add.graphics().setDepth(1);
        this.tubosG = this.add.graphics().setDepth(3);
        this.burbujas = [];
        this.motas = [];
        this.lucesTecho = [];
        this.engranajes = [
            this.img("engranaje", 0, 0, 0.55).setDepth(4),
            this.img("engranajeChico", 0, 0, 0.45).setDepth(4),
            this.img("engranaje", 0, 0, 0.55).setDepth(4),
            this.img("engranajeChico", 0, 0, 0.45).setDepth(4)
        ];
        this.engranajes.forEach(function (e) { e.setTint(0xb197fc); });
        this.colocarFondo();
    };

    P.dibujarFondo = function () {
        var L = this.L, g = this.fondo, w = L.W;
        g.clear();
        // pared: índigo mágico con rombos de luz
        g.fillGradientStyle(0x2f2a7a, 0x2f2a7a, 0x5b3fc4, 0x5b3fc4, 1);
        g.fillRect(0, 0, w, L.piso);
        g.lineStyle(2, 0x8e7cf0, 0.25);
        for (var x = -40; x < w + 40; x += 80) {
            for (var y = 60; y < L.piso; y += 80) {
                g.strokePoints([{ x: x, y: y - 26 }, { x: x + 26, y: y }, { x: x, y: y + 26 }, { x: x - 26, y: y }], true);
            }
        }
        // franja del techo
        g.fillGradientStyle(0x1b1650, 0x1b1650, 0x2f2a7a, 0x2f2a7a, 1);
        g.fillRect(0, 0, w, 24);
        g.fillStyle(0x6741d9, 1);
        g.fillRect(0, 22, w, 4);
        // consolas bajo los monitores
        [L.micro, L.escaner].forEach(function (m) {
            g.fillStyle(0x1b1650, 0.55); g.fillRoundedRect(m.x - 92, 248, 184, 40, 12);
            g.lineStyle(3, 0x9775fa, 0.8); g.strokeRoundedRect(m.x - 92, 248, 184, 40, 12);
        });
        // piso luminoso con rejilla en perspectiva
        g.fillGradientStyle(0x3b2a8a, 0x3b2a8a, 0x1b1650, 0x1b1650, 1);
        g.fillRect(0, L.piso, w, H - L.piso);
        g.lineStyle(2, 0x9775fa, 0.35);
        for (var k = 0; k <= 5; k++) { var yy = L.piso + k * k * 8; g.lineBetween(0, yy, w, yy); }
        for (var xx = -w; xx < w * 2; xx += 110) g.lineBetween(L.cx + (xx - L.cx) * 0.6, L.piso, L.cx + (xx - L.cx) * 1.4, H);
        g.fillStyle(0xb197fc, 0.5);
        g.fillRect(0, L.piso - 4, w, 4);
        // tarimas de Zoe y Zeus
        [L.zoeX, L.zeusX].forEach(function (zx, i) {
            g.fillStyle(0x000000, 0.25); g.fillEllipse(zx, L.pieY + 6, 176, 28);
            g.fillStyle(i ? 0xffe066 : 0xffc9de, 1); g.fillEllipse(zx, L.pieY, 160, 24);
            g.lineStyle(4, i ? 0xf08c00 : 0xe64980, 1); g.strokeEllipse(zx, L.pieY, 160, 24);
        });
    };

    P.colocarFondo = function () {
        var L = this.L, self = this;
        this.dibujarFondo();
        this.lucesTecho.forEach(function (l) { l.destroy(); });
        this.lucesTecho = [];
        for (var x = 20; x < L.W; x += 44) this.lucesTecho.push(this.img("mota", x, 12, 0.5).setDepth(2).setBlendMode(Phaser.BlendModes.ADD));
        var e = this.engranajes;
        e[0].setPosition(L.cx - 196, 72); e[1].setPosition(L.cx - 150, 108);
        e[2].setPosition(L.cx + 196, 72); e[3].setPosition(L.cx + 150, 108);
        this.tubos = [Math.max(36, L.micro.x - 190), Math.min(L.W - 36, L.escaner.x + 190)];
        if (L.micro.x - 190 < 30) this.tubos = [30, L.W - 30];
        this.burbujas.forEach(function (b) { b.im.destroy(); });
        this.burbujas = [];
        this.tubos.forEach(function (tx, t) {
            for (var j = 0; j < 7; j++) {
                var b = self.img("burbuja", tx, 0, 0.55 + Math.random() * 0.45).setDepth(3).setAlpha(0.85);
                self.burbujas.push({ im: b, tubo: t, y: 120 + Math.random() * 360, v: 0.6 + Math.random() * 0.8, f: Math.random() * 6 });
            }
        });
        this.motas.forEach(function (m) { m.im.destroy(); });
        this.motas = [];
        for (var i = 0; i < 26; i++) {
            var im = this.img(i % 3 ? "mota" : "chispa", Math.random() * L.W, Math.random() * L.piso, 0.3 + Math.random() * 0.4).setDepth(2).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.5);
            this.motas.push({ im: im, v: 8 + Math.random() * 20, f: Math.random() * 6 });
        }
    };

    P.dibujarTubos = function () {
        var g = this.tubosG, a = this.amb;
        g.clear();
        var col = a.fiesta ? hsv(a.hue, 0.5, 1) : a.tono;
        this.tubos.forEach(function (tx) {
            g.fillStyle(0x212529, 1); g.fillRoundedRect(tx - 24, 104, 48, 16, 6); g.fillRoundedRect(tx - 24, 486, 48, 18, 6);
            g.fillStyle(col, 0.25 + a.act * 0.3); g.fillRoundedRect(tx - 16, 118, 32, 370, 14);
            g.lineStyle(4, 0xffffff, 0.6); g.strokeRoundedRect(tx - 16, 118, 32, 370, 14);
            g.lineStyle(3, 0xffffff, 0.4); g.lineBetween(tx - 8, 130, tx - 8, 470);
            g.fillStyle(col, 0.6 + a.act * 0.4); g.fillCircle(tx, 112, 6);
        });
    };

    // ------------------------------------------------------------------ cámara de análisis

    P.crearCamara = function () {
        this.cono = this.add.graphics().setDepth(5).setBlendMode(Phaser.BlendModes.ADD);
        this.plataformaG = this.add.graphics().setDepth(8);
        this.lucesPlat = [];
        for (var i = 0; i < 12; i++) this.lucesPlat.push(this.img("mota", 0, 0, 0.55).setDepth(9).setBlendMode(Phaser.BlendModes.ADD));
        this.campana = this.img("campana", 0, 0, 0.95).setOrigin(0.5, 0).setDepth(14);
        this.haloCampana = this.img("halo", 0, 0, 1.3).setDepth(13).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff3bf).setAlpha(0.3);
        this.scanG = this.add.graphics().setDepth(45);
        this.ondaG = this.add.graphics().setDepth(44);
        this.colocarCamara();
    };

    P.colocarCamara = function () {
        var L = this.L;
        this.campana.setPosition(L.campana.x, L.campana.y);
        this.haloCampana.setPosition(L.campana.x, L.campana.y + 128);
        var g = this.plataformaG, p = L.plataforma;
        g.clear();
        g.fillStyle(0x000000, 0.3); g.fillEllipse(p.x, p.y + 16, p.rx * 2 + 30, p.ry * 2 + 14);
        g.fillStyle(0x3b2a8a, 1); g.fillRect(p.x - p.rx, p.y, p.rx * 2, 24);
        g.fillEllipse(p.x, p.y + 24, p.rx * 2, p.ry * 2);
        g.fillStyle(0x7048e8, 1); g.fillEllipse(p.x, p.y, p.rx * 2, p.ry * 2);
        g.lineStyle(5, 0xd0bfff, 1); g.strokeEllipse(p.x, p.y, p.rx * 2, p.ry * 2);
        g.lineStyle(3, 0xffd43b, 0.9); g.strokeEllipse(p.x, p.y, p.rx * 1.4, p.ry * 1.4);
        var self = this;
        this.lucesPlat.forEach(function (l, i) {
            var a = i / self.lucesPlat.length * Math.PI * 2;
            l.setPosition(p.x + Math.cos(a) * p.rx * 0.98, p.y + 12 + Math.sin(a) * p.ry * 0.98);
        });
    };

    // ------------------------------------------------------------------ monitores

    P.crearMonitor = function (m, titulo) {
        var g = this.add.graphics().setDepth(10);
        var t = this.texto(0, 0, titulo, 17, "#a5d8ff", "#1b1650").setDepth(12);
        var info = this.texto(0, 0, "", 18, "#ffffff", "#1b1650").setDepth(12);
        return { m: m, g: g, titulo: t, info: info, contenido: this.add.graphics().setDepth(11) };
    };

    P.crearMonitores = function () {
        this.monMicro = this.crearMonitor(this.L.micro, "MICRO-RELIEVE");
        this.monEsc = this.crearMonitor(this.L.escaner, "ESCÁNER DE FRICCIÓN");
        this.vistaMon = this.add.image(0, 0, "vistaLupa").setDepth(11).setAlpha(0);
        this.fibrasMon = this.add.tileSprite(0, 0, 64, 64, "pat-suave").setDepth(11).setAlpha(0);
        this.icoPedido = this.img("icoSuave", 0, 0, 0.7).setDepth(12).setAlpha(0);
        this.colocarMonitores();
    };

    P.colocarMonitores = function () {
        var self = this;
        [this.monMicro, this.monEsc].forEach(function (mo, i) {
            mo.m = i ? self.L.escaner : self.L.micro;
            var m = mo.m, g = mo.g;
            g.clear();
            g.lineStyle(4, 0x495057, 1); g.lineBetween(m.x - 70, 24, m.x - 70, m.y - m.h / 2); g.lineBetween(m.x + 70, 24, m.x + 70, m.y - m.h / 2);
            g.fillStyle(0x1b1650, 1); g.fillRoundedRect(m.x - m.w / 2 - 8, m.y - m.h / 2 - 8, m.w + 16, m.h + 16, 22);
            g.lineStyle(5, 0x7048e8, 1); g.strokeRoundedRect(m.x - m.w / 2 - 8, m.y - m.h / 2 - 8, m.w + 16, m.h + 16, 22);
            g.fillStyle(0x0b1033, 1); g.fillRoundedRect(m.x - m.w / 2, m.y - m.h / 2 + 22, m.w, m.h - 22, 14);
            g.lineStyle(2, 0x66d9e8, 0.6); g.strokeRoundedRect(m.x - m.w / 2, m.y - m.h / 2 + 22, m.w, m.h - 22, 14);
            mo.titulo.setPosition(m.x, m.y - m.h / 2 + 10);
            mo.info.setPosition(m.x, m.y + m.h / 2 - 18);
        });
        var mi = this.L.micro;
        this.vistaMon.setPosition(mi.x, mi.y + 8).setDisplaySize(118, 118);
        var me = this.L.escaner;
        this.fibrasMon.setPosition(me.x + 88, me.y + 6);
        this.icoPedido.setPosition(me.x - 60, me.y + 14);
    };

    P.modoMonitor = function (modo) {
        this.monModo = modo;
        var t = { friccion: "ESCÁNER DE FRICCIÓN", huella: "LECTOR DE HUELLAS", consistencia: "CONSISTENCIA", pedido: "PEDIDO DEL MÓDULO" }[modo] || "ESCÁNER";
        this.monEsc.titulo.setText(t);
    };

    /** Dibuja los monitores cada cuadro: la onda del escáner, la intensidad y lo que ve la lupa. */
    P.dibujarMonitores = function (dt) {
        var a = this.amb, me = this.L.escaner, g = this.monEsc.contenido, t = this.t;
        g.clear();
        var o = this.actual;
        var clase = this.onda.clase;
        var x0 = me.x - me.w / 2 + 12, x1 = me.x + (this.monModo === "pedido" ? me.w / 2 - 12 : 48), yc = me.y + 6;
        if (this.monModo === "pedido") {
            this.icoPedido.setAlpha(this.pedido ? 1 : 0);
            this.fibrasMon.setAlpha(0);
            if (this.pedido) {
                var pulso = 1 + Math.sin(t * 5) * 0.06;
                this.escalar(this.icoPedido, 0.62 * pulso);
                g.fillStyle(COL[this.pedido.meta].fondo, 0.25 + Math.sin(t * 5) * 0.1);
                g.fillRoundedRect(me.x - me.w / 2 + 8, me.y - me.h / 2 + 28, me.w - 16, me.h - 56, 12);
            }
            return;
        }
        this.icoPedido.setAlpha(0);
        // onda: cada cualidad dibuja su firma (suave: ondulada fina; áspero: dientes; liso: casi plana; rugoso: bultos; esponjoso: rebotes lentos)
        this.onda.fase += dt * (2 + a.intens * 10);
        var amp = this.onda.amp;
        var col = a.calib > 0.05 ? 0xffd43b : clase ? COL[clase].onda : 0x66d9e8;
        g.lineStyle(3, col, 0.95);
        g.beginPath();
        var pasos = 60;
        for (var i = 0; i <= pasos; i++) {
            var u = i / pasos, x = lerp(x0, x1, u), f = this.onda.fase + u * 12, y;
            if (a.calib > 0.05) y = Math.sin(f * 0.9) * 16 * a.calib;
            else if (!clase) y = Math.sin(f * 0.5) * 2;
            else if (clase === "suave") y = Math.sin(f) * 10 * amp + Math.sin(f * 2.3) * 3 * amp;
            else if (clase === "aspero") y = (((i * 7919 + Math.floor(this.onda.fase * 9)) % 13) / 13 - 0.5) * 34 * amp;
            else if (clase === "liso") y = Math.sin(f * 0.4) * 3 * amp;
            else if (clase === "rugoso") y = (Math.sin(f * 0.7) > 0.3 ? -1 : 0.4) * 18 * amp + Math.sin(f * 3) * 3 * amp;
            else y = Math.sin(f * 0.35) * 22 * amp * Math.abs(Math.sin(this.onda.fase * 0.7));
            if (i === 0) g.moveTo(x, yc + y); else g.lineTo(x, yc + y);
        }
        g.strokePath();
        // línea de lectura que barre
        var lx = lerp(x0, x1, (t * 0.6) % 1);
        g.lineStyle(2, 0xffffff, 0.35 + a.scan * 0.5);
        g.lineBetween(lx, me.y - me.h / 2 + 28, lx, me.y + me.h / 2 - 34);
        // indicadores de intensidad (5 luces)
        var n = Math.round(a.intens * 5);
        for (var k = 0; k < 5; k++) {
            g.fillStyle(k < n ? (a.calib > 0.05 ? 0xffd43b : k < 2 ? 0x69db7c : k < 4 ? 0xffd43b : 0xff8787) : 0x343a63, 1);
            g.fillRoundedRect(me.x + 66, me.y + 40 - k * 13, 46, 9, 4);
        }
        // consistencia (nivel de la prensa): barra de hundimiento
        if (this.monModo === "consistencia" && o) {
            var hund = clamp((o.comp || 0) / 0.45, 0, 1);
            g.fillStyle(0x343a63, 1); g.fillRoundedRect(me.x + 18, me.y - 40, 30, 84, 8);
            g.fillStyle(hund > 0.5 ? 0xfcc419 : 0x74c0fc, 1); g.fillRoundedRect(me.x + 18, me.y - 40, 30, 84 * hund, 8);
        }
        // fibras/relieve de la cualidad que se está leyendo
        if (clase && a.scan > 0.05 && this.monModo !== "consistencia") {
            if (this.fibrasMon.texture.key !== "pat-" + clase) this.fibrasMon.setTexture("pat-" + clase);
            this.fibrasMon.tilePositionX += dt * 30 * a.intens;
            this.fibrasMon.setAlpha(Math.min(1, a.scan * 1.5));
        } else this.fibrasMon.setAlpha(Math.max(0, this.fibrasMon.alpha - dt * 2));
        this.fibrasMon.setVisible(this.monModo !== "consistencia");
    };

    P.infoMonitores = function () {
        var o = this.actual, a = this.amb, L = this.L;
        var tMicro = this.lupa && this.lupa.sobre ? "¡AMPLIANDO!" : this.lupa && this.lupa.agarrada ? "BUSCANDO…" : "ACERCA LA LUPA";
        var tEsc, color = "#ffffff", pedido = this.monModo === "pedido" && this.pedido;
        if (this.monModo === "pedido") tEsc = this.pedido ? "BUSCA:\n" + NOMBRE[this.pedido.meta] : "";
        else if (a.calib > 0.05) { tEsc = "CALIBRANDO…"; color = "#ffd43b"; }
        else if (o && o.ex && o.ex.completo) { tEsc = "¡ANÁLISIS LISTO!"; color = "#8ce99a"; }
        else if (a.scan > 0.1) tEsc = "LEYENDO… " + Math.round((o && o.ex ? R.avance(o.ex) : 0) * 100) + "%";
        else tEsc = o ? "PREPARADO" : "EN ESPERA";
        var poner = function (txt, valor, col, tam, x, y) {
            var clave = valor + "|" + col + "|" + tam + "|" + Math.round(x) + "|" + Math.round(y);
            if (txt.__clave === clave) return;
            txt.__clave = clave;
            txt.setText(valor).setColor(col).setFontSize(tam).setPosition(x, y);
        };
        poner(this.monMicro.info, tMicro, "#ffffff", 18, L.micro.x, L.micro.y + L.micro.h / 2 - 18);
        if (pedido) poner(this.monEsc.info, tEsc, "#ffffff", 22, L.escaner.x + 40, L.escaner.y + 14);
        else poner(this.monEsc.info, tEsc, color, 18, L.escaner.x, L.escaner.y + L.escaner.h / 2 - 18);
    };

    // ------------------------------------------------------------------ panel de módulos clasificadores

    P.crearPanel = function () {
        var self = this;
        this.panelG = this.add.graphics().setDepth(20);
        this.modulos = this.L.modulos.map(function (d) {
            var m = { clase: d.clase, d: d, cont: self.add.container(d.x, d.y).setDepth(22), on: false, hover: 0, apretado: 0, sacude: 0, brillo: 0, verde: 0, amarillo: 0, pide: false, minis: [], esc: 1 };
            m.bg = self.add.graphics();
            m.halo = self.img("halo", 0, 0, 1.2).setBlendMode(Phaser.BlendModes.ADD).setTint(COL[d.clase].fondo).setAlpha(0);
            m.ico = self.img(ICONO[d.clase], 0, -22, 0.62);
            m.txt = self.texto(0, 38, NOMBRE[d.clase], 26, "#ffffff", "#" + COL[d.clase].borde.toString(16).padStart(6, "0"));
            m.candado = self.add.graphics();
            m.marca = self.add.graphics();
            m.cont.add([m.halo, m.bg, m.ico, m.txt, m.candado, m.marca]);
            return m;
        });
        this.colocarPanel();
    };

    P.dibujarModulo = function (m) {
        var d = m.d, w = d.w, h = d.h, c = COL[m.clase], g = m.bg;
        g.clear();
        g.fillStyle(0x000000, 0.28); g.fillRoundedRect(-w / 2 + 4, -h / 2 + 8, w, h, 24);
        g.fillStyle(c.borde, 1); g.fillRoundedRect(-w / 2, -h / 2 + 6, w, h, 24);
        g.fillStyle(c.fondo, 1); g.fillRoundedRect(-w / 2, -h / 2, w, h - 4, 24);
        g.fillStyle(0xffffff, 0.28); g.fillRoundedRect(-w / 2 + 10, -h / 2 + 8, w - 20, 22, 11);
        g.lineStyle(5, 0xffffff, 1); g.strokeRoundedRect(-w / 2, -h / 2, w, h - 4, 24);
        // franja de luces arriba (LED de estado)
        var col = m.verde > 0.05 ? 0x40c057 : m.amarillo > 0.05 ? 0xffd43b : m.on ? 0xffffff : 0x868e96;
        for (var i = 0; i < 5; i++) {
            g.fillStyle(col, m.on ? 0.95 : 0.5);
            g.fillCircle(-w / 2 + 22 + i * (w - 44) / 4, -h / 2 + 19, 5);
        }
        m.txt.setFontSize(Math.round(Math.min(27, w / 6.3)));
        var cg = m.candado;
        cg.clear();
        if (!m.on) {
            cg.fillStyle(0x1b1650, 0.38); cg.fillRoundedRect(-w / 2, -h / 2, w, h - 4, 24);
            cg.lineStyle(6, 0xffffff, 0.95); cg.beginPath(); cg.arc(w / 2 - 28, -h / 2 + 46, 9, Math.PI, 0); cg.strokePath();
            cg.fillStyle(0xffffff, 0.95); cg.fillRoundedRect(w / 2 - 41, -h / 2 + 45, 26, 20, 5);
        }
    };

    P.colocarPanel = function () {
        var self = this, L = this.L;
        this.panelG.clear();
        var x0 = L.modulos[0].x - L.modulos[0].w / 2 - 10, x1 = L.modulos[4].x + L.modulos[4].w / 2 + 10;
        this.panelG.fillStyle(0x1b1650, 0.85); this.panelG.fillRoundedRect(x0, L.panelY - 10, x1 - x0, 166, 28);
        this.panelG.lineStyle(4, 0x9775fa, 1); this.panelG.strokeRoundedRect(x0, L.panelY - 10, x1 - x0, 166, 28);
        this.modulos.forEach(function (m, i) {
            m.d = L.modulos[i];
            m.cont.setPosition(m.d.x, m.d.y);
            self.dibujarModulo(m);
            self.colocarMinis(m);
        });
    };

    P.colocarMinis = function (m) {
        var n = m.minis.length;
        m.minis.forEach(function (mi, i) {
            var paso = Math.min(42, (m.d.w - 40) / Math.max(1, n - 1));
            mi.x = m.d.x + (i - (n - 1) / 2) * paso;
            mi.y = m.d.y - m.d.h / 2 - 16;
        });
    };

    P.moduloEn = function (x, y, margen) {
        var mg = margen || 0;
        for (var i = 0; i < this.modulos.length; i++) {
            var m = this.modulos[i], d = m.d;
            if (Math.abs(x - d.x) < d.w / 2 + mg && Math.abs(y - d.y) < d.h / 2 + mg) return m;
        }
        return null;
    };
    P.modulo = function (clase) { return this.modulos.filter(function (m) { return m.clase === clase; })[0]; };

    /** Enciende o apaga los módulos (antes de explorar quedan con candado). */
    P.encenderModulos = function (on, soloClase) {
        var self = this;
        this.modulos.forEach(function (m, i) {
            var nuevo = soloClase ? m.clase === soloClase : !!on;
            if (nuevo && !m.on) self.time.delayedCall(i * 90, function () { m.brillo = 1; m.esc = 1.12; });
            m.on = nuevo;
            m.pide = !!soloClase && m.clase === soloClase;
            self.dibujarModulo(m);
        });
        if (on && !soloClase) sonar("modulosListos");
    };

    // ------------------------------------------------------------------ herramientas: rodillo y tira, prensa y botón

    P.crearHerramientas = function () {
        this.rodilloIm = this.img("rodillo", 0, 0, 0.62).setDepth(48).setVisible(false);
        this.rodilloT = { x: 0, y: 0, agarrado: false, bins: [], visto: 0 };
        this.tiraG = this.add.graphics().setDepth(16).setVisible(false);
        this.tiraIm = this.add.image(0, 0, "huella").setDepth(17).setVisible(false);
        this.tiraTxt = this.texto(0, 0, "HUELLA", 15, "#ffffff", "#1b1650").setDepth(18).setVisible(false);
        this.prensaIm = this.img("prensa", 0, 0, 0.62).setOrigin(0.5, 1).setDepth(13).setVisible(false);
        this.prensaT = { y: 0, yObj: 0, on: false, contacto: false, tAcum: 0 };
        this.botonIm = this.img("botonPrensa", 0, 0, 1).setDepth(24).setVisible(false);
        this.botonTxt = this.texto(0, 0, "PRENSA", 18, "#ffffff", "#a61e1e").setDepth(25).setVisible(false);
        this.colocarHerramientas();
    };

    P.colocarHerramientas = function () {
        var L = this.L;
        if (!this.rodilloT.agarrado) { this.rodilloT.x = L.rodillo.x; this.rodilloT.y = L.rodillo.y; }
        var t = L.tira, g = this.tiraG;
        g.clear();
        g.fillStyle(0x1b1650, 1); g.fillRoundedRect(t.x - t.w / 2 - 10, t.y - t.h / 2 - 8, t.w + 20, t.h + 16, 14);
        g.lineStyle(3, 0x9775fa, 1); g.strokeRoundedRect(t.x - t.w / 2 - 10, t.y - t.h / 2 - 8, t.w + 20, t.h + 16, 14);
        this.tiraIm.setPosition(t.x, t.y).setDisplaySize(t.w, t.h);
        this.tiraTxt.setPosition(t.x - t.w / 2 - 2, t.y - t.h / 2 - 12);
        this.prensaT.yRest = 212;
        if (!this.prensaT.on) this.prensaT.y = this.prensaT.yRest;
        this.prensaIm.setPosition(L.cx, this.prensaT.y);
        this.botonIm.setPosition(L.boton.x, L.boton.y);
        this.botonTxt.setPosition(L.boton.x, L.boton.y + 52);
    };

    P.mostrarHerramientas = function (mec) {
        var rod = mec === "rodillo", pre = mec === "prensa";
        this.rodilloIm.setVisible(rod);
        this.tiraG.setVisible(rod); this.tiraIm.setVisible(rod); this.tiraTxt.setVisible(rod);
        this.prensaIm.setVisible(pre); this.botonIm.setVisible(pre); this.botonTxt.setVisible(pre);
        this.rodilloT.agarrado = false;
        this.colocarHerramientas();
    };

    /** Pinta la tira de plastilina: lo que el rodillo ya recorrió muestra la huella de la cualidad. */
    P.pintarHuella = function () {
        var tex = this.huellaTex, ctx = tex.context, Wc = 680, Hc = 84;
        var o = this.actual, bins = this.rodilloT.bins;
        ctx.clearRect(0, 0, Wc, Hc);
        var gr = ctx.createLinearGradient(0, 0, 0, Hc);
        gr.addColorStop(0, "#99e9f2"); gr.addColorStop(1, "#3bc9db");
        ctx.fillStyle = gr;
        ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(0, 0, Wc, Hc, 18); else ctx.rect(0, 0, Wc, Hc); ctx.fill();
        if (o && bins.length) {
            var pat = D.patron(o.clase);
            var bw = Wc / bins.length;
            ctx.save();
            ctx.beginPath();
            bins.forEach(function (b, i) { if (b) ctx.rect(i * bw - 0.5, 0, bw + 1, Hc); });
            ctx.clip();
            ctx.fillStyle = "rgba(11,114,133,0.35)"; ctx.fillRect(0, 0, Wc, Hc);
            if (pat) {
                ctx.globalAlpha = 0.95;
                ctx.fillStyle = ctx.createPattern(pat, "repeat");
                ctx.fillRect(0, 0, Wc, Hc);
                ctx.globalAlpha = 1;
            }
            ctx.restore();
        }
        ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(16, 10); ctx.lineTo(Wc - 16, 10); ctx.stroke();
        tex.refresh();
    };

    // ------------------------------------------------------------------ lupa de micro-relieve

    P.crearLupa = function () {
        this.lupa = { x: 0, y: 0, s: 0.62, agarrada: false, sobre: null, tSobre: 0, dx: 0, dy: 0, vuelta: false };
        this.lupaLente = this.add.image(0, 0, "vistaLupa").setDepth(80);
        this.lupaAro = this.img("lupaAro", 0, 0, 0.62).setOrigin(0.5, 100 / 260).setDepth(81);
        this.lupaG = this.add.graphics().setDepth(82);
        this.lupaLuz = this.img("halo", 0, 0, 1).setDepth(43).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff3bf).setAlpha(0);
        this.lupa.x = this.L.lupa.x; this.lupa.y = this.L.lupa.y;
        this.dibujarVista();
    };

    P.radioLente = function () { return 78 * this.lupa.s * 0.86; };

    P.lupaToca = function (x, y) {
        var lp = this.lupa;
        if (dist(x, y, lp.x, lp.y) < 78 * lp.s + 24) return true;
        // el mango
        var hx = lp.x + 66 * lp.s, hy = lp.y + 100 * lp.s;
        return dist(x, y, hx, hy) < 34 + 30 * lp.s;
    };

    /** Lo que está debajo de la lente: el objeto o la cápsula (con su objeto adentro). */
    P.bajoLente = function () {
        var lp = this.lupa;
        for (var i = this.objs.length - 1; i >= 0; i--) {
            var o = this.objs[i];
            if ((o.estado === "plataforma" || o.estado === "capsula" || o.estado === "demo") && this.toca(o, lp.x, lp.y, 6)) return o;
        }
        return null;
    };

    /** Pinta la vista ampliada: el dibujo del objeto (o del oso con sus fibras) y su micro-relieve. */
    P.dibujarVista = function () {
        var tex = this.vistaTex, ctx = tex.context, N = 256, o = this.lupa.sobre, t = this.t;
        ctx.clearRect(0, 0, N, N);
        ctx.save();
        ctx.beginPath(); ctx.arc(N / 2, N / 2, N / 2 - 1, 0, Math.PI * 2); ctx.clip();
        ctx.fillStyle = "#241f5c"; ctx.fillRect(0, 0, N, N);
        if (o) {
            var rl = this.radioLente();
            var M = 2.4;
            var sc = o.cont.scaleX || o.s || 1;
            var lx = (this.lupa.x - o.cont.x) / sc, ly = (this.lupa.y - o.cont.y) / sc;
            var key = o.tipo === "oso" ? "osoCuerpo" : o.clave;
            var src = D.lienzo(key);
            if (src) {
                var k = src.__escala;
                var cxD = o.tipo === "oso" ? 120 : (src.width / k) / 2, cyD = o.tipo === "oso" ? 160 : (src.height / k) / 2;
                if (o.tipo === "capsula") { lx = lx / o.escObj; ly = (ly - o.dyObj) / o.escObj; }
                var sr = rl / (sc * M) * k / (o.tipo === "capsula" ? o.escObj : 1);
                var sx = (lx + cxD) * k, sy = (ly + cyD) * k;
                ctx.drawImage(src, sx - sr, sy - sr, sr * 2, sr * 2, 0, 0, N, N);
                // micro-relieve de la cualidad, con un poco de paralaje
                var pat = D.patron(o.clase);
                if (pat) {
                    ctx.save();
                    ctx.globalAlpha = 0.78;
                    ctx.translate(-((lx * 3) % 256), -((ly * 3) % 256));
                    ctx.fillStyle = ctx.createPattern(pat, "repeat");
                    ctx.fillRect(-256, -256, N + 512, N + 512);
                    ctx.restore();
                }
                // el oso: sus fibras ampliadas siguen la dirección en que se peinaron
                if (o.tipo === "oso" && o.mechones.length) {
                    var esc = N / (2 * rl / (sc * M) / 1);
                    var rr = rl / (sc * M) * 1.3;
                    ctx.lineCap = "round";
                    for (var i = 0; i < o.mechones.length; i++) {
                        var m = o.mechones[i];
                        var px = m.lx - lx, py = m.ly - ly;
                        if (px * px + py * py > rr * rr) continue;
                        var x = N / 2 + px * esc, y = N / 2 + py * esc;
                        var largo = 40 * m.im.__s0 * kz("mechon") * esc;
                        var c = Phaser.Display.Color.IntegerToColor(m.tinte || 0xd9995a);
                        ctx.strokeStyle = "rgba(" + c.red + "," + c.green + "," + c.blue + ",0.95)";
                        ctx.lineWidth = 3 + m.pres * 2;
                        for (var h = -1; h <= 1; h++) {
                            ctx.beginPath();
                            ctx.moveTo(x + h * 4, y);
                            ctx.quadraticCurveTo(x + h * 4 + Math.sin(m.ang) * largo * 0.5 + 4, y - Math.cos(m.ang) * largo * 0.5, x + h * 5 + Math.sin(m.ang) * largo, y - Math.cos(m.ang) * largo);
                            ctx.stroke();
                        }
                    }
                }
            }
            // anillo de análisis que gira
            ctx.strokeStyle = "rgba(255,212,59,0.85)"; ctx.lineWidth = 6;
            ctx.beginPath(); ctx.arc(N / 2, N / 2, N / 2 - 14, t * 2, t * 2 + 1.4); ctx.stroke();
            ctx.beginPath(); ctx.arc(N / 2, N / 2, N / 2 - 14, t * 2 + Math.PI, t * 2 + Math.PI + 1.4); ctx.stroke();
        } else {
            ctx.fillStyle = "rgba(165,216,255,0.25)";
            for (var j = 0; j < 6; j++) { ctx.beginPath(); ctx.arc(60 + j * 30, 128 + Math.sin(t * 2 + j) * 20, 6, 0, Math.PI * 2); ctx.fill(); }
        }
        var gr = ctx.createRadialGradient(N * 0.35, N * 0.3, 4, N / 2, N / 2, N / 2);
        gr.addColorStop(0, "rgba(255,255,255,0.38)"); gr.addColorStop(0.5, "rgba(255,255,255,0)"); gr.addColorStop(1, "rgba(80,60,180,0.35)");
        ctx.fillStyle = gr; ctx.fillRect(0, 0, N, N);
        ctx.restore();
        tex.refresh();
    };

    P.actualizarLupa = function (dt) {
        var lp = this.lupa, L = this.L, a = this.amb;
        if (!lp.agarrada) {
            var k = 1 - Math.exp(-dt * 7);
            lp.x = lerp(lp.x, L.lupa.x, k); lp.y = lerp(lp.y, L.lupa.y, k);
            lp.s = lerp(lp.s, 0.62, k);
        } else lp.s = lerp(lp.s, 0.86, 1 - Math.exp(-dt * 8));
        var antes = lp.sobre;
        lp.sobre = lp.agarrada ? this.bajoLente() : null;
        if (lp.sobre) {
            lp.tSobre += dt;
            var o = lp.sobre;
            o.tLupa = (o.tLupa || 0) + dt;
            if (!o.lupaAvisada && o.tLupa > 0.5) { o.lupaAvisada = true; emitir("lupa", { id: o.id, clase: o.clase, oso: o.tipo === "oso", demo: this.demoActiva }); }
            if (o.tipo === "capsula" && !o.ex.completo && o.tLupa > 1.1) this.explorarCapsula(o, o.ex.meta, "lupa");
            if (Math.random() < dt * 6) this.chispas(lp.x + (Math.random() - 0.5) * 60, lp.y + (Math.random() - 0.5) * 60, "chispa", [0xffd43b, 0xffffff], 1, { vel: 30, vida: 0.6, s: 0.4, add: true, depth: 83 });
        } else lp.tSobre = 0;
        if (antes !== lp.sobre && lp.sobre) sonar("lupa");
        a.lupa = lerp(a.lupa, lp.sobre ? 1 : 0, 1 - Math.exp(-dt * 5));
        var rl = this.radioLente();
        var alfaLupa = lerp(this.lupaLente.alpha, this.lupaOculta ? 0 : 1, 1 - Math.exp(-dt * 8));
        this.lupaLente.setAlpha(alfaLupa); this.lupaAro.setAlpha(alfaLupa);
        this.lupaLente.setPosition(lp.x, lp.y).setDisplaySize(rl * 2, rl * 2);
        this.escalar(this.lupaAro, lp.s);
        this.lupaAro.setPosition(lp.x, lp.y);
        this.lupaLuz.setPosition(lp.x, lp.y).setAlpha(a.lupa * 0.6);
        this.escalar(this.lupaLuz, lp.s * 1.6);
        var g = this.lupaG;
        g.clear();
        if (!lp.agarrada && this.entradaOn && !this.demoActiva) {
            g.lineStyle(4, 0xffd43b, 0.35 + Math.sin(this.t * 4) * 0.25);
            g.strokeCircle(lp.x, lp.y, rl + 10 + Math.sin(this.t * 4) * 3);
        }
        this.dibujarVista();
        this.vistaMon.setAlpha(lerp(this.vistaMon.alpha, lp.sobre ? 1 : 0.35, 1 - Math.exp(-dt * 6)));
    };

    // ------------------------------------------------------------------ objetos (muestras)

    P.crearObjeto = function (id, opciones) {
        opciones = opciones || {};
        var c = cfgObj(id);
        var o = {
            id: id, uid: id + "-" + Math.floor(Math.random() * 1e9), clase: c.clase, nombre: c.nombre || id, frase: c.frase,
            tipo: c.dibujo === "oso" ? "oso" : "simple", clave: claveDibujo(id),
            cont: this.add.container(-300, -300).setDepth(30),
            s: 0.95, sObj: 0.95, wob: 0, wobV: 0, squash: 0, comp: 0, vib: 0, salto: 0, brillo: 0, desliz: 0, deslizV: 0,
            estado: "fuera", home: null, ex: null, mechones: [], orejas: [], demo: !!opciones.demo, errores: 0
        };
        o.sombra = this.img("sombra", 0, 104, 1.1).setAlpha(0.55);
        o.halo = this.img("halo", 0, 0, 1.7).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff3bf).setAlpha(0);
        o.cont.add([o.sombra, o.halo]);
        if (o.tipo === "oso") { this.armarOso(o); o.s = o.sObj = 0.78; }
        else {
            o.cuerpo = this.img(o.clave, 0, 0, 1);
            o.cont.add(o.cuerpo);
            o.radio = { x: 104, y: 100 };
        }
        o.brilloIm = this.img("halo", -30, -30, 0.6).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
        o.cont.add(o.brilloIm);
        o.cont.setScale(o.s);
        this.objs.push(o);
        return o;
    };

    P.armarOso = function (o) {
        var OSO = D.OSO;
        o.sombra.setPosition(0, 140).setScale(1.25 / kz("sombra"), 1 / kz("sombra"));
        o.orejas = [this.img("osoOreja", -56, -94, 1), this.img("osoOreja", 56, -94, 1)];
        o.orejas.forEach(function (e, i) { e.setOrigin(0.5, 0.85); e.__lado = i ? 1 : -1; o.cont.add(e); });
        o.cuerpo = this.img("osoCuerpo", 0, OSO.h / 2 - OSO.cy, 1);
        o.cont.add(o.cuerpo);
        var s = 97 >>> 0;
        var r = function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
        var tonos = [0xd9995a, 0xc98a4b, 0xe9b27a, 0xb87436, 0xf0c08a];
        var intentos = 0;
        while (o.mechones.length < 160 && intentos < 4000) {
            intentos++;
            var px = r() * 240, py = r() * 300;
            var enCabeza = dist(px, py, 120, 88) < 54;
            var enCuerpo = Math.pow((px - 120) / 60, 2) + Math.pow((py - 200) / 62, 2) < 1;
            var enBrazo = Math.pow((px - 46) / 15, 2) + Math.pow((py - 186) / 30, 2) < 1 || Math.pow((px - 194) / 15, 2) + Math.pow((py - 186) / 30, 2) < 1;
            if (!enCabeza && !enCuerpo && !enBrazo) continue;
            if (Math.pow((px - 120) / 48, 2) + Math.pow((py - 104) / 40, 2) < 1) continue;
            if (Math.pow((px - 120) / 34, 2) + Math.pow((py - 150) / 16, 2) < 1) continue;
            var barriga = Math.pow((px - 120) / 40, 2) + Math.pow((py - 208) / 46, 2) < 1;
            var cx = enCabeza ? 120 : enBrazo ? (px < 120 ? 46 : 194) : 120, cy = enCabeza ? 88 : enBrazo ? 186 : 200;
            var base = Math.PI - Math.atan2(px - cx, py - cy + 60) * 0.5 + (r() - 0.5) * 0.35;
            var m = this.img("mechon", px - OSO.cx, py - OSO.cy, 0.42 + r() * 0.26);
            m.setOrigin(0.5, 1);
            var tinte = barriga ? (r() < 0.5 ? 0xfff1dc : 0xf6d7ae) : tonos[Math.floor(r() * tonos.length)];
            m.setTint(tinte);
            m.alpha = 0.8;
            m.rotation = base;
            m.__s0 = m.scaleY;
            o.cont.add(m);
            o.mechones.push({ im: m, base: base, ang: base, pres: 0, lx: px - OSO.cx, ly: py - OSO.cy, tinte: tinte });
        }
        o.cara = this.img("osoCara", 0, OSO.h / 2 - OSO.cy, 1);
        o.caraFeliz = this.img("osoCaraFeliz", 0, OSO.h / 2 - OSO.cy, 1).setAlpha(0);
        o.cont.add([o.cara, o.caraFeliz]);
        o.radio = { x: 110, y: 150 };
    };

    /** Cápsula empañada con un objeto adentro (nivel del detective). */
    P.crearCapsula = function (id, x) {
        var o = this.crearObjeto(id);
        o.tipo = "capsula";
        o.cont.removeAll(false);
        o.cuerpo.setPosition(0, -8);
        o.escObj = 0.52; o.dyObj = -8;
        this.escalar(o.cuerpo, o.escObj);
        o.vidrio = this.img("capsula", 0, 0, 1);
        o.vaho = this.img("vaho", 0, -16, 0.92).setTint(0xe7f5ff);
        o.gotas = this.add.graphics();
        o.cont.add([o.sombra, o.halo, o.cuerpo, o.vaho, o.gotas, o.vidrio, o.brilloIm]);
        o.sombra.setPosition(0, 128);
        o.radio = { x: 96, y: 122 };
        o.s = o.sObj = 0.66;
        o.cont.setScale(o.s);
        o.home = { x: x, y: this.L.obj.y };
        o.ex = R.nuevaExploracion(Number(S.juego.metaVidrio) || 520);
        return o;
    };

    P.destruirObjeto = function (o) {
        if (!o) return;
        var i = this.objs.indexOf(o);
        if (i >= 0) this.objs.splice(i, 1);
        if (this.actual === o) this.actual = null;
        if (this.lupa.sobre === o) this.lupa.sobre = null;
        o.cont.destroy();
    };

    P.toca = function (o, x, y, margen) {
        if (!o || !o.cont.visible) return false;
        var rx = (o.radio ? o.radio.x : 100) * o.s + (margen || 0);
        var ry = (o.radio ? o.radio.y : 100) * o.s + (margen || 0);
        var dx = (x - o.cont.x) / rx, dy = (y - o.cont.y) / ry;
        return dx * dx + dy * dy < 1;
    };

    // ------------------------------------------------------------------ reacciones de cada cualidad

    /** El dedo frota en (x, y) con un movimiento (dx, dy): cada cualidad responde distinto. */
    P.reaccionar = function (o, x, y, dx, dy, fuerza) {
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d < 0.5) return 0;
        var a = this.amb, c = o.clase;
        a.act = Math.min(1, a.act + d * 0.004);
        a.scan = 1;
        a.intens = Math.min(1, a.intens + d * 0.006);
        a.tonoObj = COL[c].fondo;
        this.onda.clase = c;
        this.onda.amp = Math.min(1, this.onda.amp + d * 0.01);
        var f = fuerza || 1;
        if (o.tipo === "oso") {
            var lx = (x - o.cont.x) / o.s, ly = (y - o.cont.y) / o.s;
            var ang = Math.atan2(dx, -dy);
            o.mechones.forEach(function (m) {
                var dd = dist(lx, ly, m.lx, m.ly);
                if (dd > 60) return;
                var w = (1 - dd / 60) * 0.75;
                var dif = Math.atan2(Math.sin(ang - m.ang), Math.cos(ang - m.ang));
                m.ang += clamp(dif, -1.3, 1.3) * w;
                m.ang = m.base + clamp(m.ang - m.base, -1.3, 1.3);
                m.pres = Math.max(m.pres, w);
            });
            o.orejas.forEach(function (e) { e.__amp = Math.min(0.5, (e.__amp || 0) + d * 0.004); });
            o.squash = Math.min(0.06, o.squash + d * 0.0005);
            o.wobV += clamp(dx, -30, 30) * 0.0012;
        } else if (c === "suave") {
            o.squash = Math.min(0.07, o.squash + d * 0.0007);
            o.wobV += clamp(dx, -30, 30) * 0.0015;
        } else if (c === "aspero") {
            o.vib = Math.min(1, o.vib + d * 0.01 * f);
        } else if (c === "liso") {
            o.deslizV += clamp(dx, -30, 30) * 0.05;
            o.brillo = Math.min(1, o.brillo + d * 0.006);
        } else if (c === "rugoso") {
            o.tope = (o.tope || 0) + d;
            if (o.tope > 34) { o.tope = 0; o.salto = Math.max(o.salto, 0.35); sonar("tac"); this.chispas(x, y, "roca", [0xa47148, 0x7a5531, 0xd4a373], 2, { vel: 110, grav: 380, vida: 0.7, s: 0.7, giro: 4 }); }
            o.vib = Math.min(0.5, o.vib + d * 0.003);
        } else {
            o.squash = Math.min(0.22, o.squash + d * 0.0024 * f);
        }
        // ondas del escáner desde el dedo
        this.acumOnda = (this.acumOnda || 0) + d;
        if (this.acumOnda > 60) {
            this.acumOnda = 0;
            this.onda1(x, y, COL[c].onda);
        }
        // partículas de cada material + destellos dorados
        this.acumP = (this.acumP || 0) + d;
        if (this.acumP > 22) {
            this.acumP = 0;
            if (c === "suave") {
                this.chispas(x, y, "estrella", [0xffd43b, 0xfff3bf, 0xffe066], 1, { vel: 60, sube: 40, vida: 0.9, s: 0.45, giro: 3, add: true });
                this.chispas(x, y, "pelusa", [0xffffff, 0xffdeeb, 0xfcc2d7], 1, { vel: 40, sube: 30, vida: 1.1, s: 0.45, giro: 1 });
            } else if (c === "aspero") this.chispas(x, y, "roca", [0x8a5228, 0xc9a27e, 0x5c3d1e], 3, { vel: 130, grav: 420, vida: 0.6, s: 0.45, giro: 5 });
            else if (c === "liso") this.chispas(x, y, "chispa", [0xffffff, 0xa5d8ff, 0xd0ebff], 1, { vel: 120, ang: Math.atan2(dy, dx), abre: 0.4, vida: 0.5, s: 0.55, add: true });
            else if (c === "esponjoso") this.chispas(x, y, "burbuja", [0xffffff, 0xfff3bf, 0xffe066], 2, { vel: 60, sube: 50, vida: 1, s: 0.8 });
        }
        if (o.tipo === "oso") sonar("swooshSoft");
        else sonar({ suave: "fluff", aspero: "rasp", liso: "fiu", rugoso: "corteza", esponjoso: "squeak" }[c]);
        sonar("escaneo");
        return d;
    };

    /** Onda de análisis (anillo que crece) en (x, y). */
    P.onda1 = function (x, y, tinte, s) {
        var im = this.img("anillo", x, y, (s || 0.25)).setDepth(46).setTint(tinte || 0x66d9e8).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.9);
        var self = this;
        this.animar({ targets: im, scaleX: im.scaleX * 4, scaleY: im.scaleY * 4, alpha: 0, duration: 700, ease: "Cubic.Out", onComplete: function () { im.destroy(); } });
        void self;
    };

    // ------------------------------------------------------------------ partículas

    P.chispas = function (x, y, key, tintes, n, o) {
        o = o || {};
        if (this.parts.length > 300) return;
        for (var i = 0; i < n; i++) {
            var im = this.img(key, x + (Math.random() - 0.5) * (o.disp || 10), y + (Math.random() - 0.5) * (o.disp || 10), (o.s || 0.6) * (0.7 + Math.random() * 0.6));
            im.setDepth(o.depth || 60);
            im.setTint(tintes[Math.floor(Math.random() * tintes.length)]);
            if (o.add) im.setBlendMode(Phaser.BlendModes.ADD);
            var a = o.ang != null ? o.ang + (Math.random() - 0.5) * (o.abre || 1) : Math.random() * Math.PI * 2;
            var v = (o.vel || 80) * (0.5 + Math.random() * 0.8);
            this.parts.push({ im: im, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.sube || 0), g: o.grav || 0, vida: (o.vida || 1) * (0.7 + Math.random() * 0.5), t: 0, giro: (Math.random() - 0.5) * (o.giro || 0), s0: im.scaleX });
        }
    };
    P.confeti = function (x, y, n) {
        this.chispas(x, y, "confeti", [0xff6b6b, 0xffd43b, 0x51cf66, 0x339af0, 0xcc5de8, 0xff922b, 0xf783ac], n || 40, { vel: 440, ang: -Math.PI / 2, abre: 2.4, grav: 540, vida: 2.2, s: 1, giro: 9, disp: 30, depth: 90 });
    };
    P.estrellas = function (x, y, n, tintes) {
        this.chispas(x, y, "estrella", tintes || [0xffd43b, 0xfff3bf, 0xffe066], n || 10, { vel: 220, vida: 1.1, s: 0.8, giro: 5, grav: 120, depth: 90 });
    };

    // ------------------------------------------------------------------ estados y entrada

    P.puede = function (accion) { return R.puede(this.estado, accion); };
    P.cambiarEstado = function (nuevo) { if (R.esEstado(nuevo)) this.estado = nuevo; };

    P.bajar = function (x, y, id, demo) {
        if (this.puntero) return;
        if (!demo && (!this.entradaOn || this.demoActiva)) return;
        this.tQuieto = 0;
        this.ayudaG.clear();
        this.ayudaVisible = false;
        var mec = mecanica();
        var p = { id: id, x: x, y: y, x0: x, y0: y, demo: !!demo, que: null, t0: this.t };
        // 1. lupa
        if (this.puede("lupa") && this.lupaToca(x, y)) {
            p.que = "lupa";
            this.lupa.agarrada = true;
            this.lupa.dx = this.lupa.x - x; this.lupa.dy = this.lupa.y - y;
            sonar("agarrar");
            this.puntero = p;
            return;
        }
        // 2. módulos
        var m = this.moduloEn(x, y);
        if (m) {
            if (mec === "rodillo" || mec === "detective") { this.avisar(mec === "detective" ? "arrastra" : (this.puede("elegir") ? "arrastra" : "rodillo"), m); return; }
            if (this.puede("elegir")) { m.apretado = 1; this.elegir(m); return; }
            if (this.estado === "exploracion") { this.avisar(mec === "prensa" ? "prensa" : "explora", m); }
            return;
        }
        // 3. según la mecánica
        if (mec === "prensa") {
            if (this.puede("prensar") && (dist(x, y, this.L.boton.x, this.L.boton.y) < 80 || (this.actual && this.toca(this.actual, x, y, 10)))) {
                p.que = "prensa";
                this.prensaT.on = true;
                sonar("prensaBaja");
                this.puntero = p;
            }
            return;
        }
        if (mec === "rodillo") {
            var r = this.rodilloT;
            if (this.puede("rodar") && Math.abs(x - r.x) < 95 && Math.abs(y - r.y) < 52 && !(this.actual && this.actual.ex && this.actual.ex.completo && this.toca(this.actual, x, y))) {
                p.que = "rodillo";
                r.agarrado = true; r.dx = r.x - x; r.dy = r.y - y; r.ultimoX = null;
                sonar("agarrar");
                this.puntero = p;
                return;
            }
            var o = this.actual;
            if (o && this.toca(o, x, y, 10)) {
                if (o.ex && o.ex.completo && this.puede("arrastrar")) { this.agarrar(o, p); return; }
                p.que = "frotarLibre"; p.o = o; this.puntero = p;
                this.avisar("rodillo");
            }
            return;
        }
        if (mec === "detective") {
            for (var i = this.objs.length - 1; i >= 0; i--) {
                var c = this.objs[i];
                if (c.estado !== "capsula" || !this.toca(c, x, y, 8)) continue;
                if (c.ex.completo && this.puede("arrastrar")) { this.agarrar(c, p); return; }
                p.que = "limpiar"; p.o = c; this.puntero = p;
                return;
            }
            return;
        }
        // frotar (nivel 1 y la demo)
        var ob = this.actual;
        if (ob && this.puede("frotar") && this.toca(ob, x, y, 14)) {
            p.que = "frotar"; p.o = ob;
            this.puntero = p;
        } else if (!demo) emitir("toqueVacio", {});
    };

    P.mover = function (x, y, id, demo, apretado) {
        var p = this.puntero;
        if (!p) {
            // ratón sin apretar: resaltar el módulo bajo el cursor
            if (!demo && this.entradaOn) { var mh = this.moduloEn(x, y); this.modulos.forEach(function (m) { m.hoverObj = m === mh ? 1 : 0; }); }
            return;
        }
        if (p.id !== id) return;
        var dx = x - p.x, dy = y - p.y;
        p.x = x; p.y = y;
        if (!p.demo) this.tQuieto = 0;
        if (p.que === "lupa") { this.lupa.x = x + this.lupa.dx; this.lupa.y = y + this.lupa.dy; return; }
        if (p.que === "rodillo") { this.moverRodillo(x + this.rodilloT.dx, y + this.rodilloT.dy, dx); return; }
        if (p.que === "prensa") { return; }
        if (p.que === "mano") {
            var o = p.o;
            o.cont.setPosition(x + p.ox, y + p.oy);
            var mm = this.moduloEn(o.cont.x, o.cont.y + 40, 20) || this.moduloEn(x, y, 10);
            this.modulos.forEach(function (m) { m.hoverObj = m === mm ? 1 : 0; });
            return;
        }
        if ((p.que === "frotar" || p.que === "frotarLibre") && p.o && this.toca(p.o, x, y, 30)) {
            var d = this.reaccionar(p.o, x, y, dx, dy);
            if (p.que === "frotar") this.explorarObjeto(p.o, d);
            return;
        }
        if (p.que === "limpiar" && p.o && this.toca(p.o, x, y, 30)) {
            this.reaccionarCapsula(p.o, x, y, dx, dy);
        }
    };

    P.subir = function (x, y, id, demo) {
        var p = this.puntero;
        if (!p || p.id !== id) return;
        this.puntero = null;
        if (p.que === "lupa") { this.lupa.agarrada = false; sonar("soltar"); return; }
        if (p.que === "rodillo") { this.rodilloT.agarrado = false; return; }
        if (p.que === "prensa") { this.prensaT.on = false; sonar("prensaSube"); return; }
        if (p.que === "mano") { this.soltar(p.o, x, y); return; }
    };

    // ------------------------------------------------------------------ exploración: frotar, rodar, prensar, limpiar

    P.explorarObjeto = function (o, cuanto, via) {
        if (!o || !o.ex) return;
        var r = R.explorar(o.ex, cuanto);
        if (r.primera) emitir("explora", { id: o.id, clase: o.clase, oso: o.tipo === "oso", primera: r.primera, avance: r.avance, via: via || mecanica(), demo: this.demoActiva });
        else if (r.avance >= 0.6 && !o.avisoMitad) { o.avisoMitad = true; emitir("explora", { id: o.id, clase: o.clase, oso: o.tipo === "oso", avance: r.avance, mitad: true, demo: this.demoActiva }); }
        if (r.completo && !this.demoActiva) this.analisisListo(o);
    };

    /** La muestra ya se exploró: los módulos se encienden. */
    P.analisisListo = function (o) {
        if (this.estado !== "exploracion") return;
        this.cambiarEstado("analisis");
        this.encenderModulos(true);
        o.brillo = 1;
        this.amb.flash = 0.35;
        this.estrellas(o.cont.x, o.cont.y - 60, 10);
        emitir("analisisListo", { id: o.id, clase: o.clase, oso: o.tipo === "oso", mecanica: mecanica() });
    };

    P.moverRodillo = function (x, y, dx) {
        var r = this.rodilloT, L = this.L, o = this.actual;
        r.x = clamp(x, L.cx - 250, L.cx + 250);
        r.y = clamp(y, L.obj.y - 120, L.obj.y + 110);
        this.rodilloIm.rotation = 0;
        if (!o || !this.puede("rodar")) return;
        var sobre = Math.abs(r.y - o.cont.y) < 110 && Math.abs(r.x - o.cont.x) < 132;
        if (!sobre) { r.ultimoX = null; return; }
        var n = r.bins.length;
        var aBin = function (xx) { return clamp(Math.floor((xx - (o.cont.x - 130)) / 260 * n), 0, n - 1); };
        var i = aBin(r.x);
        var j = r.ultimoX != null && Math.abs(r.ultimoX - r.x) < 200 ? aBin(r.ultimoX) : i;
        r.ultimoX = r.x;
        var nuevos = false;
        for (var q = Math.min(i, j); q <= Math.max(i, j); q++) if (!r.bins[q]) { r.bins[q] = true; nuevos = true; }
        if (nuevos) {
            var hechos = r.bins.filter(Boolean).length;
            this.pintarHuella();
            var meta = Number(S.juego.metaRodillo) || 0.92;
            var avance = hechos / n;
            if (o.ex) {
                o.ex.hecho = Math.min(o.ex.meta, avance / meta * o.ex.meta);
                var completo = avance >= meta && !o.ex.completo;
                if (completo) {
                    o.ex.completo = true;
                    r.bins = r.bins.map(function () { return true; });
                    this.pintarHuella();
                }
                if (hechos === 1) emitir("explora", { id: o.id, clase: o.clase, primera: true, avance: avance, via: "rodillo", demo: this.demoActiva });
                if (completo && !this.demoActiva) { this.analisisListo(o); r.agarrado = false; this.puntero = null; sonar("brillo"); }
            }
        }
        this.reaccionar(o, r.x, o.cont.y, dx, 0, 0.8);
        sonar("rodar");
    };

    P.actualizarPrensa = function (dt) {
        var pt = this.prensaT, o = this.actual, L = this.L;
        if (!this.prensaIm.visible) return;
        var tope = o && o.estado === "plataforma" ? o.cont.y - o.radio.y * o.s * 0.86 : 260;
        var dureza = o ? { esponjoso: 0.45, suave: 0.18, liso: 0.03, aspero: 0.04, rugoso: 0.05 }[o.clase] : 0;
        if (pt.on && o && this.puede("prensar")) {
            pt.y = Math.min(pt.y + dt * 260, tope + 6);
            if (pt.y >= tope) {
                if (!pt.contacto) { pt.contacto = true; this.amb.flash = 0.15; sonar(o.clase === "esponjoso" ? "squeak" : o.clase === "liso" ? "fiu" : o.clase === "aspero" ? "rasc" : o.clase === "rugoso" ? "tac" : "fluff"); }
                o.comp = lerp(o.comp || 0, dureza, 1 - Math.exp(-dt * (o.clase === "esponjoso" ? 3 : 8)));
                pt.y = tope + o.comp * o.radio.y * o.s * 1.6;
                var a = this.amb;
                a.scan = 1; a.intens = Math.min(1, a.intens + dt * 2); a.act = Math.min(1, a.act + dt);
                a.tonoObj = COL[o.clase].fondo;
                this.onda.clase = o.clase; this.onda.amp = Math.min(1, this.onda.amp + dt * 2);
                if (o.clase === "liso") { o.deslizV += (Math.sin(this.t * 3) > 0 ? 1 : -1) * dt * 40; o.brillo = 1; if (Math.random() < dt * 6) this.chispas(o.cont.x, tope, "chispa", [0xffffff, 0xa5d8ff], 1, { vel: 140, vida: 0.5, s: 0.5, add: true }); }
                if (o.clase === "aspero") { o.vib = 1; if (Math.random() < dt * 14) this.chispas(o.cont.x + (Math.random() - 0.5) * 120, tope + 6, "roca", [0x8a5228, 0xc9a27e], 1, { vel: 120, grav: 400, vida: 0.6, s: 0.45, giro: 5 }); sonar("rasc"); }
                if (o.clase === "rugoso") { if (Math.random() < dt * 5) { o.salto = 0.4; sonar("tac"); this.chispas(o.cont.x, tope, "roca", [0xa47148, 0x7a5531], 2, { vel: 100, grav: 380, vida: 0.6, s: 0.6 }); } }
                if (o.clase === "esponjoso") { if (Math.random() < dt * 5) { this.chispas(o.cont.x + (Math.random() - 0.5) * 140, o.cont.y, "burbuja", [0xffffff, 0xfff3bf], 1, { vel: 70, sube: 60, vida: 1, s: 0.8 }); sonar("squeak"); } }
                if (o.clase === "suave") { if (Math.random() < dt * 6) this.chispas(o.cont.x + (Math.random() - 0.5) * 140, tope + 10, "pelusa", [0xffffff, 0xffdeeb], 1, { vel: 40, sube: 40, vida: 1, s: 0.5 }); if (Math.random() < dt * 3) this.chispas(o.cont.x, tope, "estrella", [0xffd43b], 1, { vel: 70, vida: 0.8, s: 0.4, add: true }); }
                if (Math.random() < dt * 3) this.onda1(o.cont.x, tope + 10, COL[o.clase].onda, 0.35);
                if (o.ex && !o.ex.completo) {
                    var r = R.explorar(o.ex, dt * 1000);
                    if (r.primera) emitir("explora", { id: o.id, clase: o.clase, primera: true, avance: r.avance, via: "prensa", demo: this.demoActiva });
                    if (r.completo && !this.demoActiva) this.analisisListo(o);
                }
            }
        } else {
            if (pt.contacto) { pt.contacto = false; }
            pt.y = lerp(pt.y, pt.yRest, 1 - Math.exp(-dt * 5));
            if (o) o.comp = lerp(o.comp || 0, 0, 1 - Math.exp(-dt * (o.clase === "esponjoso" ? 1.6 : 7)));
        }
        this.prensaIm.setPosition(L.cx, pt.y);
        var ap = pt.on ? 1 : 0;
        this.botonIm.setScale(1 / kz("botonPrensa"), (1 - ap * 0.08) / kz("botonPrensa"));
        this.botonIm.setTint(ap ? 0xffc9c9 : 0xffffff);
        var g = this.ayudaG;
        if (!pt.on && this.estado === "exploracion" && this.entradaOn && !this.ayudaVisible) {
            // el botón late para que se note
            this.escalar(this.botonIm, 1 + Math.sin(this.t * 5) * 0.04);
        }
        void g;
    };

    /** Frotar el vidrio de una cápsula: el vaho se borra y el objeto de adentro responde a su manera. */
    P.reaccionarCapsula = function (o, x, y, dx, dy) {
        var d = this.reaccionar(o, x, y, dx, dy, 0.6);
        if (d > 0) {
            sonar("vidrio");
            this.explorarCapsula(o, d, "frotar");
            if (Math.random() < 0.3) this.chispas(x, y, "mota", [0xffffff, 0xe7f5ff], 1, { vel: 60, vida: 0.6, s: 0.5 });
        }
    };

    P.explorarCapsula = function (o, cuanto, via) {
        if (!o.ex || o.ex.completo) return;
        var r = R.explorar(o.ex, cuanto);
        if (r.primera) emitir("explora", { id: o.id, clase: o.clase, primera: true, avance: r.avance, via: via, capsula: true, demo: this.demoActiva });
        if (r.completo) {
            o.brillo = 1;
            this.estrellas(o.cont.x, o.cont.y - 40, 6);
            sonar("brillo");
            if (!this.demoActiva) {
                if (this.estado === "exploracion") this.cambiarEstado("analisis");
                emitir("capsulaLista", { id: o.id, clase: o.clase, via: via });
            }
        }
    };

    // ------------------------------------------------------------------ arrastrar y soltar (niveles 2 y 4)

    P.agarrar = function (o, p) {
        p.que = "mano"; p.o = o;
        p.ox = o.cont.x - p.x; p.oy = o.cont.y - p.y;
        o.estadoAntes = o.estado;
        o.estado = "mano";
        o.cont.setDepth(75);
        this.puntero = p;
        sonar("agarrar");
        this.tamanoA(o, o.sObj * 0.8, 160);
    };

    P.soltar = function (o, x, y) {
        var m = this.moduloEn(o.cont.x, o.cont.y + 40, 20) || this.moduloEn(x, y, 10);
        this.modulos.forEach(function (mm) { mm.hoverObj = 0; });
        if (m && mecanica() === "detective" && !m.pide) { this.avisar("encendido", m); m = null; }
        if (m && this.puede("elegir")) { this.elegir(m, o); return; }
        this.devolver(o);
    };

    P.devolver = function (o) {
        var self = this;
        o.estado = o.estadoAntes || "plataforma";
        sonar("soltar");
        this.tamanoA(o, o.tipo === "capsula" ? 0.66 : o.tipo === "oso" ? 0.78 : 0.95, 260);
        return this.animar({ targets: o.cont, x: o.home.x, y: o.home.y, duration: 380, ease: "Back.Out", onComplete: function () { o.cont.setDepth(30); void self; } });
    };

    P.tamanoA = function (o, s, ms) {
        var obj = { v: o.s };
        o.sObj = s;
        return this.animar({ targets: obj, v: s, duration: ms, ease: "Sine.InOut", onUpdate: function () { o.s = obj.v; } }).then(function () { o.s = s; });
    };

    // ------------------------------------------------------------------ elegir y validar

    /** Toca/suelta un módulo: valida contra la cualidad principal de la muestra. */
    P.elegir = function (m, o) {
        if (!this.puede("elegir")) return;
        o = o || this.actual;
        if (!o) return;
        this.cambiarEstado("seleccion");
        var etiqueta = m.clase;
        if (mecanica() === "detective") etiqueta = this.pedido ? this.pedido.meta : m.clase;
        var ok = R.validar(o, etiqueta) && (mecanica() !== "detective" || m.clase === this.pedido.meta);
        sonar("elige");
        m.esc = 0.92;
        if (ok) this.correcto(o, m);
        else this.incorrecto(o, m);
    };

    P.correcto = function (o, m) {
        var self = this;
        this.cambiarEstado("correcta");
        this.entradaOn = false;
        var nuevo = R.registrar(this.prog, o.uid);
        (this.coleccion[m.clase] = this.coleccion[m.clase] || []).push(o.id);
        this.usados[o.id] = true;
        var quedan = this.prog.total - this.prog.n;
        var anim = (o.tipo === "oso" ? this.abrazarNube(o, m) : this.alModulo(o, m)).then(function () {
            self.modulos.forEach(function (mm) { mm.verde = 0; });
        });
        emitir("correcto", { id: o.id, clase: o.clase, oso: o.tipo === "oso", nuevo: nuevo, quedan: quedan, anim: anim, mecanica: mecanica(), frase: o.frase, nombre: o.nombre });
    };

    P.incorrecto = function (o, m) {
        var self = this;
        this.cambiarEstado("incorrecta");
        this.errores++;
        o.errores++;
        m.sacude = 1;
        m.amarillo = 1;
        this.amb.calib = 1;
        sonar("calibrar");
        // onda amarilla de calibración que cruza la cámara
        this.ondaCalib = { t: 0 };
        this.onda1(o.cont.x, o.cont.y, 0xffd43b, 0.5);
        o.wobV += 0.12;
        if (o.estado === "mano") this.devolver(o);
        emitir("incorrecto", { id: o.id, clase: o.clase, elegida: m.clase, errores: o.errores, oso: o.tipo === "oso", mecanica: mecanica() });
        this.time.delayedCall(900, function () {
            m.amarillo = 0;
            self.dibujarModulo(m);
            if (self.estado === "incorrecta") self.cambiarEstado("analisis");
        });
    };

    /** Indicador verde de alta precisión sobre el módulo. */
    P.precision = function (m) {
        var self = this;
        m.verde = 1; m.brillo = 1;
        this.dibujarModulo(m);
        sonar("precision");
        var t = this.texto(m.d.x, m.d.y - m.d.h / 2 - 54, "PRECISIÓN 100%", 22, "#ffffff", "#2b8a3e").setDepth(95).setScale(0.3);
        var fondo = this.add.graphics().setDepth(94);
        fondo.fillStyle(0x40c057, 1); fondo.fillRoundedRect(-104, -20, 208, 40, 20);
        fondo.lineStyle(4, 0xffffff, 1); fondo.strokeRoundedRect(-104, -20, 208, 40, 20);
        fondo.setPosition(m.d.x, m.d.y - m.d.h / 2 - 54).setScale(0.3);
        this.animar({ targets: [t, fondo], scaleX: 1, scaleY: 1, duration: 320, ease: "Back.Out" });
        this.time.delayedCall(1700, function () { self.animar({ targets: [t, fondo], alpha: 0, duration: 300, onComplete: function () { t.destroy(); fondo.destroy(); } }); });
        this.amb.verde = 1;
    };

    /** La muestra salta de alegría y vuela al módulo; queda como miniatura encima. */
    P.alModulo = async function (o, m) {
        this.precision(m);
        sonar("acierto");
        o.estado = "volando";
        o.cont.setDepth(76);
        if (o.tipo === "capsula") {
            this.animar({ targets: o.vaho, alpha: 0, duration: 300 });
        }
        await this.animar({ targets: o.cont, y: o.cont.y - 50, duration: 220, ease: "Quad.Out", yoyo: true });
        var x0 = o.cont.x, y0 = o.cont.y, x1 = m.d.x, y1 = m.d.y - m.d.h / 2 - 16;
        var u = { t: 0 }, self = this, s0 = o.s;
        var sFin = 0.16 * (o.tipo === "capsula" ? 1.4 : 1);
        await this.animar({
            targets: u, t: 1, duration: 650, ease: "Sine.InOut", onUpdate: function () {
                o.cont.x = lerp(x0, x1, u.t);
                o.cont.y = lerp(y0, y1, u.t) - Math.sin(u.t * Math.PI) * 120;
                o.s = lerp(s0, sFin, u.t);
                if (Math.random() < 0.4) self.chispas(o.cont.x, o.cont.y, "estrella", [0xffd43b, 0xfff3bf], 1, { vel: 30, vida: 0.5, s: 0.4 });
            }
        });
        o.s = o.sObj = sFin;
        this.estrellas(x1, y1, 12);
        this.confeti(x1, y1, 18);
        this.onda1(x1, y1, COL[m.clase].fondo, 0.6);
        o.estado = "mini";
        o.cont.setDepth(26).setScale(sFin).setRotation(0);
        m.minis.push(o.cont);
        this.colocarMinis(m);
        this.objs.splice(this.objs.indexOf(o), 1);
        if (this.actual === o) this.actual = null;
        await sleep(500);
    };

    /** El oso se alegra, vuela a la nube del módulo SUAVE, se acomoda y la abraza. */
    P.abrazarNube = async function (o, m) {
        var self = this;
        this.precision(m);
        sonar("acierto");
        o.estado = "volando";
        o.cont.setDepth(76);
        this.animar({ targets: o.cara, alpha: 0, duration: 200 });
        this.animar({ targets: o.caraFeliz, alpha: 1, duration: 200 });
        // animación de alegría: dos saltitos con giro
        for (var k = 0; k < 2; k++) {
            sonar("jeje");
            this.estrellas(o.cont.x, o.cont.y - 80, 6);
            await this.animar({ targets: o.cont, y: o.cont.y - 60, angle: k ? -10 : 10, duration: 230, ease: "Quad.Out", yoyo: true });
        }
        o.cont.angle = 0;
        // aparece la nube sobre el módulo SUAVE
        // la nube sale del módulo SUAVE hacia el centro (así Zoe, que está encima del módulo, no la tapa)
        var nx = m.d.x + Math.min(190, m.d.w / 2 + 100), ny = m.d.y - m.d.h / 2 - 92;
        this.lupaOculta = true;
        var puente = this.add.graphics().setDepth(73);
        for (var q = 0; q <= 6; q++) { puente.fillStyle(0xffdeeb, 0.9); puente.fillCircle(lerp(m.d.x + 20, nx, q / 6), lerp(m.d.y - m.d.h / 2 + 4, ny + 20, q / 6), 14 + q * 2); }
        puente.setAlpha(0);
        this.animar({ targets: puente, alpha: 1, duration: 300 });
        var nubeAtras = this.img("nubecita", nx, ny, 0.1).setDepth(74).setTint(0xffffff);
        var nubeDelante = this.img("nubecita", nx, ny + 26, 0.1).setDepth(78).setTint(0xffdeeb).setAlpha(0.95);
        sonar("nube");
        this.animar({ targets: nubeAtras, scaleX: 3.4 / kz("nubecita"), scaleY: 3 / kz("nubecita"), duration: 420, ease: "Back.Out" });
        this.animar({ targets: nubeDelante, scaleX: 2.6 / kz("nubecita"), scaleY: 1.6 / kz("nubecita"), duration: 420, ease: "Back.Out", delay: 120 });
        // vuela hacia la nube
        var x0 = o.cont.x, y0 = o.cont.y, s0 = o.s, u = { t: 0 };
        await this.animar({
            targets: u, t: 1, duration: 900, ease: "Sine.InOut", onUpdate: function () {
                o.cont.x = lerp(x0, nx, u.t);
                o.cont.y = lerp(y0, ny - 6, u.t) - Math.sin(u.t * Math.PI) * 110;
                o.s = lerp(s0, 0.36, u.t);
                if (Math.random() < 0.5) self.chispas(o.cont.x, o.cont.y, "estrella", [0xffd43b, 0xfff3bf], 1, { vel: 30, vida: 0.6, s: 0.45, add: true });
            }
        });
        o.s = o.sObj = 0.36;
        // se acomoda y abraza la nube (se aprieta contra ella, la nube lo envuelve)
        sonar("abrazo");
        for (var j = 0; j < 3; j++) {
            this.chispas(nx, ny - 30, "corazon", [0xff8cc6, 0xf06595, 0xffc9de], 2, { vel: 80, sube: 60, vida: 1.2, s: 0.6, depth: 90 });
            await this.animar({ targets: o, squash: 0.18, duration: 220, yoyo: true });
        }
        this.estrellas(nx, ny, 16);
        this.confeti(nx, ny, 26);
        await sleep(700);
        // queda pequeñito en la nube, encima del módulo
        await Promise.all([
            this.tamanoA(o, 0.2, 400),
            this.animar({ targets: o.cont, y: m.d.y - m.d.h / 2 - 24, duration: 400 }),
            this.animar({ targets: o.cont, x: m.d.x, duration: 400 }),
            this.animar({ targets: [nubeAtras, nubeDelante], alpha: 0, duration: 400 })
        ]);
        nubeAtras.destroy(); nubeDelante.destroy();
        this.animar({ targets: puente, alpha: 0, duration: 300, onComplete: function () { puente.destroy(); } });
        this.lupaOculta = false;
        o.estado = "mini";
        o.cont.setDepth(26).setScale(0.2).setRotation(0);
        m.minis.push(o.cont);
        this.colocarMinis(m);
        this.objs.splice(this.objs.indexOf(o), 1);
        if (this.actual === o) this.actual = null;
    };

    // ------------------------------------------------------------------ avisos (tocar antes de tiempo, etc.)

    P.avisar = function (tipo, m) {
        if (m) { m.sacude = 0.6; }
        sonar("toc");
        this.mostrarAyuda(true);
        emitir("avisar", { tipo: tipo, modulo: m ? m.clase : null });
    };

    /** Indicación visual: cómo explorar (zigzag sobre la muestra, flecha al rodillo, botón que late, cápsula). */
    P.mostrarAyuda = function (forzar) {
        this.ayudaVisible = true;
        this.ayudaT = 0;
        this.ayudaDura = forzar ? 2.4 : 3.2;
    };

    P.dibujarAyuda = function (dt) {
        var g = this.ayudaG;
        g.clear();
        if (!this.ayudaVisible) return;
        this.ayudaT += dt;
        if (this.ayudaT > this.ayudaDura) { this.ayudaVisible = false; return; }
        var t = this.ayudaT, mec = mecanica(), L = this.L, o = this.actual;
        var al = Math.min(1, t * 3) * Math.min(1, (this.ayudaDura - t) * 2);
        g.lineStyle(6, 0xffd43b, 0.9 * al);
        if (this.estado === "analisis" && (mec === "frotar" || mec === "prensa")) {
            // los módulos laten
            this.modulos.forEach(function (m) { m.hover = 0.6 + Math.sin(t * 8) * 0.4; });
            return;
        }
        if (mec === "rodillo") {
            var r = this.rodilloT;
            var y = r.y;
            if (this.estado === "analisis" && o) { g.lineBetween(o.cont.x, o.cont.y + 40, L.modulos[2].x, L.panelY - 30); return; }
            var ya = o ? o.cont.y : y;
            g.lineBetween(r.x - 70, ya, L.cx - 150, ya);
            g.fillStyle(0xffd43b, al); g.fillTriangle(L.cx - 170, ya, L.cx - 144, ya - 18, L.cx - 144, ya + 18);
            g.strokeCircle(r.x, r.y, 70 + Math.sin(t * 8) * 6);
            return;
        }
        if (mec === "prensa") { g.strokeCircle(L.boton.x, L.boton.y, 66 + Math.sin(t * 8) * 8); return; }
        if (mec === "detective") {
            var self = this;
            this.objs.forEach(function (c) { if (c.estado === "capsula" && !c.ex.completo) { g.strokeEllipse(c.cont.x, c.cont.y, 150 + Math.sin(t * 8) * 8, 180); } });
            void self;
            return;
        }
        if (!o) return;
        // zigzag animado sobre la muestra con un dedo que lo recorre
        var pts = [];
        for (var i = 0; i <= 6; i++) pts.push({ x: o.cont.x - 90 + i * 30, y: o.cont.y - 20 + (i % 2 ? 26 : -26) });
        g.beginPath(); g.moveTo(pts[0].x, pts[0].y);
        for (var k = 1; k < pts.length; k++) g.lineTo(pts[k].x, pts[k].y);
        g.strokePath();
        var u = (t * 0.8) % 1, seg = u * (pts.length - 1), si = Math.floor(seg), f = seg - si;
        var a = pts[si], b = pts[Math.min(pts.length - 1, si + 1)];
        g.fillStyle(0xffffff, al); g.fillCircle(lerp(a.x, b.x, f), lerp(a.y, b.y, f), 16);
        g.lineStyle(4, 0xffd43b, al); g.strokeCircle(lerp(a.x, b.x, f), lerp(a.y, b.y, f), 22);
    };

    // ------------------------------------------------------------------ niveles y rondas

    P.limpiarNivel = function () {
        var self = this;
        this.objs.slice().forEach(function (o) { self.destruirObjeto(o); });
        this.objs = [];
        this.actual = null;
        this.pedido = null;
        this.modulos.forEach(function (m) { m.minis.forEach(function (c) { c.destroy(); }); m.minis = []; m.verde = 0; m.amarillo = 0; m.pide = false; });
        this.rodilloT.bins = [];
        this.pintarHuella();
    };

    P.cargarNivel = function (n) {
        var self = this;
        ponerNivel(n);
        this.cambiarEstado("presentacion");
        var velo = this.velo;
        return this.animar({ targets: velo, fillAlpha: 1, duration: 260 }).then(function () {
            self.limpiarNivel();
            var mec = mecanica();
            self.mostrarHerramientas(mec);
            self.modoMonitor(mec === "rodillo" ? "huella" : mec === "prensa" ? "consistencia" : mec === "detective" ? "pedido" : "friccion");
            self.encenderModulos(false);
            if (mec === "detective") {
                self.pedidos = R.armarPedidos(Number(S.reto.cantidad) || 4, S.objetos, self.usados);
                self.ronda = self.pedidos.map(function (p) { return p.objeto; });
            } else {
                self.ronda = R.armarRonda(S.reto, S.objetos, self.usados);
            }
            self.iRonda = 0;
            self.prog = R.nuevoProgreso(self.ronda.length);
            self.errores = 0;
            return self.animar({ targets: velo, fillAlpha: 0, duration: 320 });
        });
    };

    /** Llega la muestra actual (o el pedido con sus cápsulas). */
    P.traerActual = async function () {
        var mec = mecanica(), L = this.L, self = this;
        this.cambiarEstado("instruccion");
        this.encenderModulos(false);
        this.amb.encendido = 1;
        sonar("iniciarEscaneo");
        if (mec === "detective") {
            var p = this.pedidos[this.iRonda];
            this.pedido = p;
            this.icoPedido.setTexture(ICONO[p.meta]);
            this.encenderModulos(false, p.meta);
            var llegadas = p.capsulas.map(function (id, i) {
                var c = self.crearCapsula(id, L.capsulas[i]);
                c.cont.setPosition(L.capsulas[i], -200);
                c.estado = "llegando";
                return self.animar({ targets: c.cont, y: c.home.y, duration: 620, delay: i * 140, ease: "Bounce.Out" }).then(function () { c.estado = "capsula"; sonar("soltar"); });
            });
            this.actual = null;
            await Promise.all(llegadas);
            emitir("pedido", { meta: p.meta, i: this.iRonda });
            return;
        }
        var id = this.ronda[this.iRonda];
        var o = this.crearObjeto(id);
        o.home = { x: L.obj.x, y: L.obj.y };
        o.ex = R.nuevaExploracion(mec === "prensa" ? (Number(S.juego.presionMs) || 1500) : mec === "rodillo" ? 1 : (Number(S.juego.metaFrotado) || 620));
        this.actual = o;
        this.rodilloT.bins = new Array(16).fill(false);
        this.rodilloT.x = L.rodillo.x; this.rodilloT.y = L.rodillo.y;
        this.pintarHuella();
        // teletransporte desde la campana: rayo de luz y la muestra crece
        o.cont.setPosition(L.obj.x, L.obj.y);
        var sFin = o.s;
        o.s = 0.05;
        o.estado = "llegando";
        this.amb.luzObj = 1;
        this.rayo = 1;
        await this.tamanoA(o, sFin, 520);
        this.estrellas(L.obj.x, L.obj.y, 12);
        o.estado = "plataforma";
        this.amb.luzObj = 0.55;
    };

    P.iniciarNivel = function () { return this.traerActual(); };

    P.siguiente = function () {
        this.iRonda++;
        if (this.iRonda >= this.ronda.length) return Promise.resolve(false);
        var self = this;
        // en el detective, las cápsulas que sobraron salen volando
        var sobran = this.objs.filter(function (o) { return o.estado === "capsula"; });
        var salen = sobran.map(function (c) { c.estado = "saliendo"; return self.animar({ targets: c.cont, y: -260, duration: 500, ease: "Back.In" }).then(function () { self.destruirObjeto(c); }); });
        return Promise.all(salen).then(function () { return self.traerActual(); }).then(function () { return true; });
    };

    P.aExplorar = function () {
        this.cambiarEstado(mecanica() === "detective" ? "exploracion" : "exploracion");
        this.tQuieto = 0;
    };

    P.celebrarNivel = async function () {
        var L = this.L;
        this.amb.fiesta = true;
        this.confeti(L.cx, 300, 50);
        this.estrellas(L.cx, 260, 20);
        sonar("fanfarria");
        this.modulos.forEach(function (m) { m.brillo = 1; });
        await sleep(1800);
        this.amb.fiesta = false;
    };

    P.pista = function () { this.ayudaVisible = false; this.ayudaG.clear(); };

    // ------------------------------------------------------------------ bucle

    P.update = function (time, deltaMs) {
        if (this.pausado) return;
        var dt = Math.min(0.05, deltaMs / 1000);
        this.t += dt;
        var a = this.amb, L = this.L, t = this.t, self = this;
        a.act = Math.max(0, a.act - dt * 0.35);
        a.scan = Math.max(0, a.scan - dt * 0.9);
        a.intens = Math.max(0, a.intens - dt * 0.8);
        a.calib = Math.max(0, a.calib - dt * 0.8);
        a.verde = Math.max(0, a.verde - dt * 0.7);
        a.flash = Math.max(0, a.flash - dt * 1.4);
        a.encendido = Math.max(0, a.encendido - dt * 0.6);
        a.hue = (a.hue + dt * 0.25) % 1;
        a.luz = lerp(a.luz, a.luzObj, 1 - Math.exp(-dt * 3));
        this.onda.amp = Math.max(0, this.onda.amp - dt * 0.7);
        if (a.act < 0.05) a.tonoObj = 0x9775fa;
        a.tono = mezclar(a.tono, a.tonoObj, 1 - Math.exp(-dt * 3));
        this.rayo = Math.max(0, (this.rayo || 0) - dt * 1.4);

        // luces del techo
        var n = this.lucesTecho.length;
        this.lucesTecho.forEach(function (l, i) {
            var on = (Math.floor(t * (3 + a.act * 6)) + i) % 5 === 0;
            l.setTint(a.fiesta ? hsv(i / n + a.hue, 0.6, 1) : a.calib > 0.05 ? 0xffd43b : a.verde > 0.05 ? 0x69db7c : on ? 0xffffff : a.tono);
            l.alpha = (on ? 1 : 0.45) * (1 - a.oscuro * 0.5);
        });
        // capa de luz ambiental: se tiñe con la cualidad que se analiza, verde al acertar, amarilla al calibrar
        var g = this.capaLuz;
        g.clear();
        var col = a.fiesta ? hsv(a.hue, 0.35, 1) : a.calib > 0.05 ? 0xffd43b : a.verde > 0.05 ? 0x69db7c : a.tono;
        var alfa = Math.max(a.act * 0.12, a.calib * 0.18, a.verde * 0.18, a.fiesta ? 0.12 : 0);
        if (alfa > 0.01) { g.fillStyle(col, alfa); g.fillRect(0, 24, L.W, L.piso - 24); }
        this.sombraCine.fillAlpha = a.oscuro * 0.6;
        if (a.flash > 0.01) { g.fillStyle(0xffffff, a.flash * 0.5); g.fillRect(0, 0, L.W, H); }
        // luces de las consolas bajo los monitores: parpadean y se aceleran al analizar
        [L.micro, L.escaner].forEach(function (m, j) {
            for (var q = 0; q < 8; q++) {
                var on = (Math.floor(t * (2 + a.act * 8 + a.lupa * 6) + q * 1.7 + j * 3) % 3) === 0;
                var cq = a.fiesta ? hsv(q / 8 + a.hue, 0.6, 1) : a.calib > 0.05 ? 0xffd43b : a.verde > 0.05 ? 0x69db7c : [0xff8787, 0x69db7c, 0x74c0fc, 0xffd43b][q % 4];
                g.fillStyle(cq, on ? 0.95 : 0.25);
                g.fillCircle(m.x - 70 + q * 20, 268, 6);
            }
        });
        // onda de calibración: una franja amarilla que barre la cámara
        if (a.calib > 0.05) {
            var yy = lerp(L.piso, 40, 1 - a.calib);
            g.fillStyle(0xffd43b, 0.22 * a.calib); g.fillRect(0, yy - 20, L.W, 40);
            g.lineStyle(4, 0xffd43b, 0.7 * a.calib); g.lineBetween(0, yy, L.W, yy);
        }

        // engranajes y tubos
        this.engranajes.forEach(function (e, i) { e.rotation += dt * (0.3 + a.act * 3 + (a.fiesta ? 2 : 0)) * (i % 2 ? -1.4 : 1); });
        this.dibujarTubos();
        this.burbujas.forEach(function (b) {
            b.y -= (30 + a.act * 160 + (a.fiesta ? 120 : 0)) * b.v * dt;
            if (b.y < 126) b.y = 480;
            b.im.setPosition(self.tubos[b.tubo] + Math.sin(t * 3 + b.f) * 6, b.y);
            b.im.setTint(a.fiesta ? hsv(b.f / 6 + a.hue, 0.5, 1) : 0xffffff);
        });
        this.motas.forEach(function (m) {
            m.im.y -= (m.v + a.act * 40) * dt;
            m.im.x += Math.sin(t + m.f) * 10 * dt;
            if (m.im.y < 20) { m.im.y = L.piso; m.im.x = Math.random() * L.W; }
            m.im.alpha = 0.3 + Math.sin(t * 2 + m.f) * 0.2 + a.act * 0.3;
            m.im.setTint(a.fiesta ? hsv(m.f / 6 + a.hue, 0.5, 1) : a.tono);
        });

        // cono de luz de la campana y plataforma
        var cg = this.cono;
        cg.clear();
        var pl = L.plataforma, lz = 0.08 + a.luz * 0.12 + a.scan * 0.08 + this.rayo * 0.35;
        cg.fillStyle(a.calib > 0.05 ? 0xffd43b : a.verde > 0.05 ? 0x8ce99a : 0xfff3bf, lz);
        cg.fillTriangle(L.cx - 120, 150, L.cx + 120, 150, L.cx - pl.rx, pl.y);
        cg.fillTriangle(L.cx + 120, 150, L.cx + pl.rx, pl.y, L.cx - pl.rx, pl.y);
        if (this.rayo > 0.02) { cg.fillStyle(0xffffff, this.rayo * 0.6); cg.fillRect(L.cx - 30 * this.rayo, 150, 60 * this.rayo, pl.y - 150); }
        this.haloCampana.alpha = 0.25 + a.luz * 0.3 + a.scan * 0.2;
        this.lucesPlat.forEach(function (l, i) {
            var on = (Math.floor(t * (4 + a.scan * 10)) - i) % 3 === 0;
            l.setTint(a.fiesta ? hsv(i / 12 + a.hue, 0.6, 1) : a.calib > 0.05 ? 0xffd43b : a.verde > 0.05 ? 0x69db7c : on ? 0xffd43b : 0x9775fa);
            l.alpha = on ? 1 : 0.45;
        });
        // líneas de lectura del escáner sobre la muestra (mientras se explora)
        var sg = this.scanG;
        sg.clear();
        var o = this.actual;
        if (o && a.scan > 0.05 && o.estado === "plataforma") {
            var hh = o.radio.y * o.s;
            var ys = o.cont.y - hh + ((t * 1.4) % 1) * hh * 2;
            sg.lineStyle(4, COL[o.clase].onda, 0.8 * a.scan); sg.lineBetween(o.cont.x - o.radio.x * o.s, ys, o.cont.x + o.radio.x * o.s, ys);
            sg.lineStyle(2, 0xffffff, 0.6 * a.scan); sg.lineBetween(o.cont.x - o.radio.x * o.s, ys - 6, o.cont.x + o.radio.x * o.s, ys - 6);
            // arcos de análisis que giran alrededor
            sg.lineStyle(4, 0x66d9e8, 0.7 * a.scan);
            sg.beginPath(); sg.arc(o.cont.x, o.cont.y, hh + 18, t * 3, t * 3 + 1); sg.strokePath();
            sg.beginPath(); sg.arc(o.cont.x, o.cont.y, hh + 18, t * 3 + Math.PI, t * 3 + Math.PI + 1); sg.strokePath();
        }

        // monitores, lupa, herramientas
        this.dibujarMonitores(dt);
        this.infoMonitores();
        this.actualizarLupa(dt);
        this.actualizarPrensa(dt);
        if (this.rodilloIm.visible) {
            var r = this.rodilloT;
            if (!r.agarrado) { r.x = lerp(r.x, L.rodillo.x, 1 - Math.exp(-dt * 6)); r.y = lerp(r.y, L.rodillo.y, 1 - Math.exp(-dt * 6)); }
            var salto = o && o.clase === "rugoso" && r.agarrado && Math.abs(r.x - o.cont.x) < 130 ? Math.abs(Math.sin(r.x * 0.12)) * 10 : 0;
            this.rodilloIm.setPosition(r.x, r.y - salto);
            this.rodilloIm.setScale((0.62 / kz("rodillo")) * (r.agarrado ? 1.06 : 1));
        }

        // módulos: hover, apretado, sacudida, brillo
        this.modulos.forEach(function (m) {
            m.hover = lerp(m.hover, m.hoverObj || 0, 1 - Math.exp(-dt * 10));
            m.esc = lerp(m.esc, 1, 1 - Math.exp(-dt * 8));
            m.sacude = Math.max(0, m.sacude - dt * 2);
            m.brillo = Math.max(0, m.brillo - dt * 1.2);
            var pulso = m.pide ? Math.sin(t * 5) * 0.04 : 0;
            var s = m.esc * (1 + m.hover * 0.05 + pulso);
            m.cont.setScale(s);
            m.cont.x = m.d.x + Math.sin(t * 50) * 8 * m.sacude;
            m.cont.y = m.d.y - m.hover * 6;
            m.ico.y = -22 + Math.sin(t * 3 + m.d.x) * (m.on ? 3 : 0) - m.hover * 4;
            m.ico.rotation = m.hover * Math.sin(t * 10) * 0.08;
            m.halo.alpha = Math.max(m.brillo * 0.8, m.pide ? 0.5 + Math.sin(t * 5) * 0.2 : 0, m.hover * 0.35 * (m.on ? 1 : 0.4), a.fiesta ? 0.5 : 0);
            m.halo.setTint(m.verde > 0.05 ? 0x69db7c : m.amarillo > 0.05 ? 0xffd43b : COL[m.clase].fondo);
            m.ico.alpha = m.on || a.fiesta ? 1 : 0.6;
            var mg = m.marca;
            mg.clear();
            if (m.amarillo > 0.05) { mg.lineStyle(6, 0xffd43b, m.amarillo); mg.strokeRoundedRect(-m.d.w / 2 - 6, -m.d.h / 2 - 6, m.d.w + 12, m.d.h + 8, 28); }
            if (m.verde > 0.05) { mg.lineStyle(7, 0x40c057, m.verde); mg.strokeRoundedRect(-m.d.w / 2 - 6, -m.d.h / 2 - 6, m.d.w + 12, m.d.h + 8, 28); }
            m.minis.forEach(function (mi, i) { mi.y = m.d.y - m.d.h / 2 - 16 + Math.sin(t * 3 + i) * 2 - (a.fiesta ? Math.abs(Math.sin(t * 6 + i)) * 10 : 0); });
        });

        // objetos
        for (var i = 0; i < this.objs.length; i++) {
            try { this.actualizarObjeto(this.objs[i], dt); } catch (e) { console.error("[Analisis] objeto", e); }
        }
        // partículas
        for (var k = this.parts.length - 1; k >= 0; k--) {
            var p = this.parts[k];
            p.t += dt;
            if (p.t >= p.vida) { p.im.destroy(); this.parts.splice(k, 1); continue; }
            p.vy += p.g * dt;
            p.im.x += p.vx * dt; p.im.y += p.vy * dt;
            p.im.rotation += p.giro * dt;
            var u = p.t / p.vida;
            p.im.alpha = 1 - u * u;
        }

        // ayuda automática
        if (this.entradaOn && !this.demoActiva && !this.puntero && (this.estado === "exploracion" || this.estado === "analisis")) {
            this.tQuieto += dt;
            if (this.tQuieto > (Number(S.juego.ayudaMs) || 8000) / 1000) {
                this.tQuieto = 0;
                this.ayudas++;
                if (this.ayudaAuto) this.mostrarAyuda(false);
                emitir("ayuda", { estado: this.estado, veces: this.ayudas, mecanica: mecanica() });
            }
        }
        this.dibujarAyuda(dt);
    };

    P.actualizarObjeto = function (o, dt) {
        var t = this.t;
        o.squash = Math.max(0, o.squash - dt * (o.clase === "esponjoso" ? 0.35 : 0.5));
        o.vib = Math.max(0, o.vib - dt * 2.2);
        o.wobV += -o.wob * dt * 40;
        o.wobV *= Math.exp(-dt * 5);
        o.wob += o.wobV * dt * 10;
        o.wob = clamp(o.wob, -0.35, 0.35);
        o.deslizV += -o.desliz * dt * 30;
        o.deslizV *= Math.exp(-dt * 3);
        o.desliz = clamp(o.desliz + o.deslizV * dt, -40, 40);
        o.salto = Math.max(0, o.salto - dt * 2);
        o.brillo = Math.max(0, o.brillo - dt * 0.6);
        var sq = Math.sin(t * (o.clase === "esponjoso" ? 9 : 22)) * o.squash;
        var comp = o.comp || 0;
        o.cont.scaleX = o.s * (1 + sq * 0.6 + comp * 0.5);
        o.cont.scaleY = o.s * (1 - sq - comp);
        if (o.estado === "plataforma" || o.estado === "capsula") {
            o.cont.rotation = o.wob + (o.vib > 0 ? Math.sin(t * 60) * 0.05 * o.vib : 0);
            var flota = o.estado === "capsula" ? Math.sin(t * 2 + o.home.x) * 4 : 0;
            o.cont.x = o.home.x + o.desliz + (o.vib > 0 ? Math.sin(t * 70) * 2 * o.vib : 0);
            o.cont.y = o.home.y + flota - Math.sin(o.salto * Math.PI) * 14 + comp * o.radio.y * o.s * 0.5;
        }
        o.halo.alpha = o.brillo * (0.5 + Math.sin(t * 8) * 0.3);
        o.brilloIm.alpha = o.clase === "liso" ? Math.max(o.brillo * 0.8, 0.15 + Math.sin(t * 2) * 0.1) : 0;
        o.brilloIm.x = -40 + Math.sin(t * 1.5) * 30;
        if (o.mechones.length) {
            var k = 1 - Math.exp(-dt * 1.3);
            for (var i = 0; i < o.mechones.length; i++) {
                var m = o.mechones[i];
                m.ang = lerp(m.ang, m.base + Math.sin(t * 1.6 + m.lx * 0.05) * 0.04, k);
                m.pres = Math.max(0, m.pres - dt * 0.9);
                m.im.rotation = m.ang;
                m.im.scaleY = m.im.__s0 * (1 - m.pres * 0.3);
            }
            o.orejas.forEach(function (e) {
                e.__amp = Math.max(0, (e.__amp || 0) - dt * 0.6);
                e.rotation = e.__lado * 0.12 + Math.sin(t * 9) * (e.__amp || 0);
            });
        }
        if (o.tipo === "capsula" && o.vaho && o.estado !== "volando") {
            var av = R.avance(o.ex);
            o.vaho.alpha = lerp(o.vaho.alpha, o.demoVaho != null ? o.demoVaho : 1 - av * 0.92, 1 - Math.exp(-dt * 8));
            o.cuerpo.alpha = 0.25 + av * 0.75;
            var gg = o.gotas;
            gg.clear();
            if (o.ex.completo) { gg.lineStyle(6, 0x69db7c, 0.6 + Math.sin(t * 6) * 0.3); gg.strokeRoundedRect(-84, -104, 168, 214, 54); }
        }
    };

    // ------------------------------------------------------------------ la demo automática (no revela la respuesta)

    P.gestoDemo = function (mano, puntos, msPorPunto, presiona) {
        var self = this;
        var i = 0;
        return new Promise(function (resolve) {
            var paso = function () {
                if (self.demoCancel || i >= puntos.length) { resolve(); return; }
                var p = puntos[i++];
                mano(p.x, p.y, presiona ? "presiona" : "viaja");
                if (presiona) { if (i === 1) self.bajar(p.x, p.y, "demo", true); else self.mover(p.x, p.y, "demo", true, true); }
                setTimeout(paso, msPorPunto);
            };
            paso();
        });
    };

    P.esperaDemo = function (ms) {
        var self = this;
        return new Promise(function (r) {
            var t0 = Date.now();
            var tic = function () { if (self.demoCancel || Date.now() - t0 >= ms) r(); else setTimeout(tic, 60); };
            tic();
        });
    };

    P.zigzag = function (cx, cy, ancho, alto, vueltas) {
        var pts = [];
        var n = vueltas * 10;
        for (var i = 0; i <= n; i++) {
            var u = i / 10;
            pts.push({ x: cx + Math.sin(u * Math.PI) * ancho, y: cy + (i / n - 0.5) * alto });
        }
        return pts;
    };

    P.demo = async function (mano) {
        this.demoActiva = true;
        this.demoCancel = false;
        var estadoAntes = this.estado;
        this.cambiarEstado("demo");
        var self = this, L = this.L, mec = mecanica();
        try {
            if (mec === "frotar") {
                // con una muestra de ejemplo (no del nivel): lupa, frotar y pasar por los módulos sin elegir
                var o = this.crearObjeto((S.cfg.demo && S.cfg.demo.objeto) || "piedraPomez", { demo: true });
                o.home = { x: L.obj.x, y: L.obj.y };
                o.ex = R.nuevaExploracion(99999);
                o.cont.setPosition(L.obj.x, L.obj.y);
                o.estado = "plataforma";
                var antes = this.actual;
                this.actual = o;
                o.s = 0.05;
                sonar("aparece");
                await this.tamanoA(o, 0.95, 400);
                await this.demoLupa(mano, o);
                await this.gestoDemo(mano, this.zigzag(o.cont.x, o.cont.y, 70, 120, 3), 50, true);
                this.subir(0, 0, "demo", true);
                await this.demoModulos(mano);
                await this.tamanoA(o, 0.05, 300);
                this.destruirObjeto(o);
                this.actual = antes;
            } else if (mec === "rodillo") {
                var a = this.actual, r = this.rodilloT;
                mano(r.x, r.y, "aparece");
                await this.esperaDemo(500);
                var pts = [];
                for (var i = 0; i <= 14; i++) pts.push({ x: r.x - i * 17, y: r.y - (L.rodillo.y - a.cont.y) * Math.min(1, i / 4) });
                await this.gestoDemo(mano, pts, 70, true);
                this.subir(0, 0, "demo", true);
                await this.esperaDemo(500);
                await this.demoArrastre(mano, a.cont.x, a.cont.y);
                this.reiniciarMuestra();
            } else if (mec === "prensa") {
                mano(L.boton.x, L.boton.y, "aparece");
                await this.esperaDemo(400);
                mano(L.boton.x, L.boton.y, "presiona");
                this.bajar(L.boton.x, L.boton.y, "demo", true);
                await this.esperaDemo(1300);
                this.subir(L.boton.x, L.boton.y, "demo", true);
                mano(L.boton.x, L.boton.y, "viaja");
                await this.esperaDemo(500);
                await this.demoModulos(mano);
                this.reiniciarMuestra();
            } else if (mec === "detective") {
                // frota una cápsula que NO es la que se pide, sin limpiarla del todo, y muestra el gesto de arrastrar
                var otra = this.objs.filter(function (c) { return c.estado === "capsula" && c.clase !== (self.pedido && self.pedido.meta); })[0];
                if (otra) {
                    mano(otra.cont.x, otra.cont.y, "aparece");
                    await this.esperaDemo(400);
                    await this.gestoDemo(mano, this.zigzag(otra.cont.x, otra.cont.y, 45, 90, 2), 50, true);
                    this.subir(0, 0, "demo", true);
                    var m = this.modulo(this.pedido.meta);
                    await this.demoArrastre(mano, otra.cont.x, otra.cont.y, m);
                }
                this.reiniciarMuestra();
            }
        } catch (e) {
            console.warn("[Analisis] demo", e);
        }
        if (this.puntero && this.puntero.demo) this.subir(0, 0, "demo", true);
        this.lupa.agarrada = false;
        this.prensaT.on = false;
        this.rodilloT.agarrado = false;
        this.demoActiva = false;
        this.cambiarEstado(estadoAntes === "demo" ? "instruccion" : estadoAntes);
    };

    P.demoLupa = async function (mano, o) {
        var lp = this.lupa;
        mano(lp.x, lp.y, "aparece");
        await this.esperaDemo(400);
        var pts = [], x0 = lp.x, y0 = lp.y;
        for (var i = 0; i <= 10; i++) pts.push({ x: lerp(x0, o.cont.x - 30, i / 10), y: lerp(y0, o.cont.y - 30, i / 10) });
        for (var j = 0; j <= 16; j++) pts.push({ x: o.cont.x - 30 + Math.sin(j / 16 * Math.PI * 2) * 50, y: o.cont.y - 30 + Math.cos(j / 16 * Math.PI * 2) * 30 });
        await this.gestoDemo(mano, pts, 60, true);
        await this.esperaDemo(500);
        this.subir(0, 0, "demo", true);
    };

    /** La mano pasea sobre los módulos sin tocar ninguno. */
    P.demoModulos = async function (mano) {
        var ms = this.modulos;
        for (var i = 0; i < ms.length && !this.demoCancel; i++) {
            mano(ms[i].d.x, ms[i].d.y - 10, "viaja");
            ms[i].hoverObj = 1;
            await this.esperaDemo(320);
            ms[i].hoverObj = 0;
        }
    };

    /** Gesto de arrastrar sin soltar en el módulo: la muestra vuelve a su sitio. */
    P.demoArrastre = async function (mano, x, y, m) {
        var dest = m || this.modulos[2];
        mano(x, y, "aparece");
        await this.esperaDemo(300);
        var pts = [];
        for (var i = 0; i <= 10; i++) pts.push({ x: lerp(x, dest.d.x, i / 10 * 0.75), y: lerp(y, dest.d.y - 40, i / 10 * 0.75) });
        await this.gestoDemo(mano, pts, 70, false);
        await this.esperaDemo(300);
        mano(x, y, "viaja");
        await this.esperaDemo(400);
    };

    /** Deja la muestra (o las cápsulas) como antes de la demo. */
    P.reiniciarMuestra = function () {
        var self = this, mec = mecanica();
        this.objs.forEach(function (o) {
            if (o.ex) { o.ex.hecho = 0; o.ex.completo = false; o.ex.toques = 0; }
            o.avisoMitad = false; o.tLupa = 0; o.lupaAvisada = false; o.comp = 0;
            if (o.home && (o.estado === "plataforma" || o.estado === "capsula")) o.cont.setPosition(o.home.x, o.home.y);
        });
        if (mec === "rodillo") { this.rodilloT.bins = new Array(16).fill(false); this.pintarHuella(); }
        this.encenderModulos(false, mec === "detective" && this.pedido ? this.pedido.meta : null);
        void self;
    };

    P.cancelarDemo = function () { this.demoCancel = true; };

    // ------------------------------------------------------------------ cinemática final

    P.cinematica = async function (textos) {
        var L = this.L, self = this, a = this.amb;
        this.entradaOn = false;
        this.cambiarEstado("finalizacion");
        this.mostrarHerramientas("ninguna");
        this.lupaOculta = true;
        this.objs.slice().forEach(function (o) { self.destruirObjeto(o); });
        this.limpiarNivel();
        this.modoMonitor("friccion");
        // se apaga la luz y los cinco módulos se encienden uno por uno con todo lo que se clasificó
        await this.animar({ targets: a, oscuro: 1, duration: 700 });
        for (var i = 0; i < this.modulos.length; i++) {
            var m = this.modulos[i];
            m.on = true; m.brillo = 1; m.esc = 1.15;
            this.dibujarModulo(m);
            sonar("ding");
            var ids = (this.coleccion[m.clase] || []).slice(-5);
            ids.forEach(function (id, j) {
                var c = cfgObj(id);
                var im;
                if (c.dibujo === "oso") {
                    im = self.add.container(m.d.x, m.d.y);
                    im.add([self.img("osoCuerpo", 0, -10, 1), self.img("osoCaraFeliz", 0, -10, 1)]);
                    im.setScale(0.01);
                    im.__s = 0.19;
                } else {
                    im = self.img(claveDibujo(id), m.d.x, m.d.y, 0.01);
                    im.__s = 0.19;
                }
                im.setDepth(27);
                m.minis.push(im);
                self.time.delayedCall(j * 90, function () {
                    var objetivo = im.type === "Container" ? 0.19 : 0.19 / kz(im.texture.key);
                    self.animar({ targets: im, scaleX: objetivo, scaleY: objetivo, duration: 380, ease: "Back.Out" });
                });
            });
            this.colocarMinis(m);
            this.chispas(m.d.x, m.d.y - 60, "estrella", [COL[m.clase].fondo, 0xffffff], 8, { vel: 160, vida: 1, s: 0.6, grav: 120, depth: 90 });
            await sleep(520);
        }
        // la campana imprime el diploma de analista táctil
        await this.animar({ targets: a, oscuro: 0.25, duration: 500 });
        a.fiesta = true;
        sonar("imprimir");
        var dip = this.img("diploma", L.cx, 150, 0.1).setDepth(96);
        var tit = this.texto(L.cx, 150, (textos && textos.titulo) || "¡Analista Táctil!", 34, "#d6336c", "#ffffff").setDepth(97).setScale(0.1);
        var rayo = this.img("halo", L.cx, 300, 3.2).setDepth(95).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff3bf).setAlpha(0);
        this.animar({ targets: rayo, alpha: 0.7, duration: 500 });
        await Promise.all([
            this.animar({ targets: dip, y: 300, scaleX: 1 / kz("diploma"), scaleY: 1 / kz("diploma"), duration: 1100, ease: "Back.Out" }),
            this.animar({ targets: tit, y: 268, scaleX: 1, scaleY: 1, duration: 1100, ease: "Back.Out" })
        ]);
        sonar("fanfarria");
        for (var k = 0; k < 4; k++) {
            this.confeti(L.cx + (k - 1.5) * 260, 260, 40);
            this.estrellas(L.cx, 300, 16);
            await sleep(600);
        }
        this.animar({ targets: dip, angle: 4, duration: 700, yoyo: true, repeat: 3 });
        // el oso de peluche vuelve feliz, sobre su nube, a saludar junto al diploma
        var osoX = L.cx + Math.min(300, (L.zeusX - L.cx) * 0.6), osoY = 356;
        var nubeF = this.img("nubecita", osoX, osoY + 70, 0.1).setDepth(97).setTint(0xffdeeb);
        this.animar({ targets: nubeF, scaleX: 3 / kz("nubecita"), scaleY: 2 / kz("nubecita"), duration: 500, ease: "Back.Out" });
        var oso = this.crearObjeto("oso", { demo: true });
        oso.estado = "cine";
        oso.cont.setPosition(osoX, osoY).setDepth(98);
        oso.cara.setAlpha(0); oso.caraFeliz.setAlpha(1);
        oso.s = 0.05;
        sonar("jeje");
        await this.tamanoA(oso, 0.42, 500);
        for (var b = 0; b < 3; b++) {
            this.chispas(osoX, osoY - 60, "corazon", [0xff8cc6, 0xf06595, 0xffc9de], 3, { vel: 90, sube: 60, vida: 1.2, s: 0.6, depth: 99 });
            await this.animar({ targets: oso.cont, y: osoY - 30, angle: b % 2 ? -8 : 8, duration: 260, ease: "Quad.Out", yoyo: true });
        }
        oso.cont.angle = 0;
        await sleep(800);
    };

    // ------------------------------------------------------------------ reacomodo

    P.acomodar = function (w) {
        this.L = calcularLayout(w);
        this.colocarFondo();
        this.colocarCamara();
        this.colocarMonitores();
        this.colocarPanel();
        this.colocarHerramientas();
        var L = this.L;
        this.objs.forEach(function (o, i) {
            if (o.estado === "plataforma") { o.home = { x: L.obj.x, y: L.obj.y }; }
            if (o.estado === "capsula") { var j = L.capsulas.length ? i % 3 : 0; o.home = { x: L.capsulas[j], y: L.obj.y }; }
        });
    };

    // ------------------------------------------------------------------ montaje

    function ponerNivel(n) {
        S.nivel = clamp(n || 0, 0, Math.max(0, S.retos.length - 1));
        S.reto = S.retos[S.nivel] || {};
    }

    function lienzoRect() {
        var c = juego && juego.canvas;
        return c ? c.getBoundingClientRect() : null;
    }

    function aPantalla(x, y) {
        var r = lienzoRect();
        var w = escena ? escena.L.W : W;
        if (!r) return { x: x, y: y };
        return { x: r.left + x * r.width / w, y: r.top + y * r.height / H };
    }

    function anchoPara(elem) {
        var w = elem.clientWidth || global.innerWidth || 1280;
        var h = elem.clientHeight || global.innerHeight || 720;
        return Math.round(clamp(H * w / Math.max(1, h), 1060, 1600));
    }

    /** Hueco a la derecha del panel (mundo) para los botones redondos de accesibilidad y volumen (CSS fijos). */
    function calcularReserva(w) {
        var cw = el.clientWidth || global.innerWidth || 1280, ch = el.clientHeight || global.innerHeight || 720;
        var sc = Math.min(cw / w, ch / H) || 1;
        return Math.round(clamp(164 / sc, 150, 320));
    }

    function reacomodar() {
        if (!juego || !escena || !el) return;
        var w = anchoPara(el);
        var res = calcularReserva(w);
        if (w !== escena.L.W || res !== S.reserva) {
            S.reserva = res;
            juego.scale.setGameSize(w, H);
            escena.acomodar(w);
        }
        juego.scale.refresh();
    }

    function fuentesListas() {
        if (!document.fonts || !document.fonts.load) return Promise.resolve();
        return Promise.race([
            Promise.all([document.fonts.load("700 20px Fredoka"), document.fonts.load("600 20px Fredoka")]),
            sleep(1500)
        ]).catch(function () { /* sin fuente: Arial */ });
    }

    function crearJuego() {
        W = anchoPara(el);
        S.reserva = calcularReserva(W);
        juego = new Phaser.Game({
            type: Phaser.AUTO,
            parent: el,
            backgroundColor: "#2f2a7a",
            banner: false,
            scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: W, height: H },
            input: { activePointers: 2 },
            render: { antialias: true },
            scene: [Escena]
        });
        global.__pedniaPhaserGame = juego;
    }

    function conEscena(fn) {
        return function () {
            if (!escena) return Promise.resolve();
            return fn.apply(null, arguments);
        };
    }

    global.EscenaAnalisis = {
        montar: function (contenedor, config) {
            el = contenedor;
            S.cfg = config;
            // objetos: ficha del inventario común + lo que cambie el config.json del juego (ver ../comun/inventario-texturas.js)
            S.objetos = global.InventarioTexturas ? global.InventarioTexturas.combinar(config, { binario: false, edad: 5, todos: true }) : (config.objetos || {});
            config.objetos = S.objetos;
            S.retos = config.retos || [];
            S.juego = config.juego || {};
            ponerNivel(0);
            S.retos.forEach(function (r) {
                var avisos = R.revisarReto(r, S.objetos);
                if (avisos.length) console.warn("[Analisis] avisos del nivel " + (r.id || ""), avisos);
            });
            if (!Phaser || !el || !D) return Promise.resolve(false);
            return Promise.all([fuentesListas(), D.preparar(idsConDibujo())]).then(function () {
                return new Promise(function (resolve) {
                    espera = resolve;
                    crearJuego();
                    setTimeout(function () { if (espera === resolve) { espera = null; resolve(!!escena); } }, 8000);
                });
            });
        },
        listo: function () { return !!escena; },
        al: function (nombre, fn) { cb[nombre] = fn; },
        reacomodar: reacomodar,
        estado: function (n) {
            if (n && escena && R.esEstado(n)) escena.cambiarEstado(n);
            return escena ? escena.estado : null;
        },
        entrada: function (on) { if (escena) { escena.entradaOn = !!on; escena.tQuieto = 0; if (!on && escena.puntero && !escena.puntero.demo) escena.subir(escena.puntero.x, escena.puntero.y, escena.puntero.id, false); } },
        ayudaAutomatica: function (on) { if (escena) escena.ayudaAuto = !!on; },
        pista: function () { if (escena) escena.pista(); },
        encender: conEscena(function () {
            escena.amb.luzObj = 0.55;
            escena.amb.flash = 0.5;
            escena.rayo = 1;
            sonar("iniciarEscaneo");
            escena.modulos.forEach(function (m, i) { escena.time.delayedCall(i * 120, function () { m.brillo = 1; m.esc = 1.1; sonar("ding"); }); });
            return sleep(1100);
        }),
        cargarNivel: conEscena(function (n) { return escena.cargarNivel(n); }),
        iniciarNivel: conEscena(function () { return escena.iniciarNivel(); }),
        siguiente: conEscena(function () { return escena.siguiente(); }),
        aExplorar: function () { if (escena) escena.aExplorar(); },
        celebrarNivel: conEscena(function () { return escena.celebrarNivel(); }),
        demo: conEscena(function (mano) { return escena.demo(mano); }),
        cancelarDemo: function () { if (escena) escena.cancelarDemo(); },
        cinematica: conEscena(function (t) { return escena.cinematica(t); }),
        fiesta: function (on) { if (escena) escena.amb.fiesta = !!on; },
        pausar: function (on) {
            if (!escena) return;
            escena.pausado = !!on;
            if (on) escena.tweens.pauseAll(); else escena.tweens.resumeAll();
        },
        nivel: function () { return { nivel: S.nivel, total: S.retos.length, reto: S.reto, mecanica: mecanica() }; },
        progreso: function () { return escena && escena.prog ? { n: escena.prog.n, total: escena.prog.total } : { n: 0, total: 0 }; },
        actual: function () {
            var o = escena && escena.actual;
            if (escena && mecanica() === "detective") return escena.pedido ? { pedido: escena.pedido.meta, capsulas: escena.pedido.capsulas } : null;
            return o ? { id: o.id, clase: o.clase, avance: o.ex ? R.avance(o.ex) : 1, estado: o.estado } : null;
        },
        layout: function () { return escena ? escena.L : calcularLayout(W); },
        aPantalla: aPantalla,
        /** Pruebas: gestos sin dedo. */
        probar: {
            escena: function () { return escena; },
            frotar: function (n) {
                var o = escena.actual; if (!o) return false;
                var x0 = o.cont.x - 60, y0 = o.cont.y - 30;
                escena.bajar(x0, y0, 99, false);
                for (var i = 0; i < (n || 40); i++) escena.mover(x0 + (i % 2 ? 110 : 0), y0 + (i % 6) * 10, 99, false, true);
                escena.subir(x0, y0, 99, false);
                return o.ex ? R.avance(o.ex) : null;
            },
            elegir: function (clase) {
                var m = escena.modulo(clase);
                escena.bajar(m.d.x, m.d.y, 98, false);
                escena.subir(m.d.x, m.d.y, 98, false);
                return escena.estado;
            },
            rodar: function () {
                var r = escena.rodilloT, o = escena.actual;
                escena.bajar(r.x, r.y, 97, false);
                for (var i = 0; i <= 30; i++) escena.mover(lerp(r.x, o.cont.x - 160, i / 30), lerp(r.y, o.cont.y, Math.min(1, i / 6)), 97, false, true);
                escena.subir(r.x, r.y, 97, false);
                return o.ex.completo;
            },
            arrastrar: function (clase, cual) {
                var o = cual != null ? escena.objs.filter(function (c) { return c.estado === "capsula"; })[cual] : escena.actual;
                if (!o) return false;
                var m = escena.modulo(clase);
                escena.bajar(o.cont.x, o.cont.y, 96, false);
                for (var i = 1; i <= 12; i++) escena.mover(lerp(o.cont.x, m.d.x, i / 12), lerp(o.cont.y, m.d.y - 40, i / 12), 96, false, true);
                escena.subir(m.d.x, m.d.y - 40, 96, false);
                return escena.estado;
            },
            limpiar: function (cual) {
                var o = escena.objs.filter(function (c) { return c.estado === "capsula"; })[cual || 0];
                if (!o) return false;
                escena.bajar(o.cont.x - 40, o.cont.y, 95, false);
                for (var i = 0; i < 60; i++) escena.mover(o.cont.x - 40 + (i % 2 ? 80 : 0), o.cont.y - 40 + (i % 8) * 10, 95, false, true);
                escena.subir(o.cont.x, o.cont.y, 95, false);
                return R.avance(o.ex);
            },
            capsulas: function () { return escena.objs.filter(function (c) { return c.estado === "capsula"; }).map(function (c) { return { id: c.id, clase: c.clase, avance: R.avance(c.ex) }; }); }
        }
    };
})(typeof window !== "undefined" ? window : globalThis);
