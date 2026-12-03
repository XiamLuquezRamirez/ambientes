/**
 * EscenaClasificador — el laboratorio sensorial de «El clasificador mágico: ¿suave o áspero?» (Phaser 4).
 *
 *   arriba:  cinta transportadora (banda que avanza, rodillos, luces) que trae los objetos.
 *   centro:  escáner sensorial (arco, pantalla con el nombre, cristal, dos cepillos, rodillos suave y rugoso,
 *            plataforma y panel de respuesta: ventana rosa = suave, ventana verde = áspero).
 *   abajo:   el tobogán de la suavidad (rosa) y la trampilla áspera (verde).
 *   fondo:   tubos con burbujas, engranajes, lámparas, nubes junto al tobogán y rocas junto a la trampilla;
 *            todo reacciona a lo que hace el niño (caricias, cepillos, cercanía, aciertos).
 *
 * Mecánicas (config.retos[].mecanica): explorar (el peluche), misterio (bolsas que solo se sienten con el dedo),
 * cinta (atrapar objetos que pasan), monton (ordenar un montón revuelto). Al final, cinematica().
 *
 * No decide (ReglasClasificador) ni habla (script.js): dibuja, lee el dedo y avisa con eventos.
 */
(function (global) {
    "use strict";

    var R = global.ReglasClasificador;
    var D = global.DibujosClasificador;
    var Phaser = global.Phaser;
    var H = 720, W = 1280;
    var ESC_MONTON = 0.44;
    var FUENTE = "Fredoka, 'Arial Rounded MT Bold', Arial, sans-serif";

    var cb = {};
    var S = { cfg: null, objetos: {}, retos: [], nivel: 0, reto: null, juego: {} };
    var juego = null, escena = null, el = null, espera = null;

    // ------------------------------------------------------------------ utilidades

    function emitir(n, d) { if (cb[n]) { try { cb[n](d); } catch (e) { console.error("[Clasificador] evento " + n, e); } } }
    function sonar(n, a) { var s = global.SonidosTextura; if (s && typeof s[n] === "function") { try { s[n](a); } catch (e) { /* sin audio */ } } }
    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    function lerp(a, b, t) { return a + (b - a) * t; }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function dist(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
    function kz(key) { var c = D.lienzo(key); return c && c.__escala ? c.__escala : 1; }
    function azar(s) { s = s >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
    function mezclar(c0, c1, t) {
        var a = Phaser.Display.Color.IntegerToColor(c0), b = Phaser.Display.Color.IntegerToColor(c1);
        return Phaser.Display.Color.GetColor(Math.round(lerp(a.red, b.red, t)), Math.round(lerp(a.green, b.green, t)), Math.round(lerp(a.blue, b.blue, t)));
    }
    function mecanica() { return (S.reto && S.reto.mecanica) || "explorar"; }
    function cfgObj(id) { return S.objetos[id] || {}; }
    /** Objetos del juego y los dibujos que piden (para rasterizar solo esos). */
    function idsConDibujo() {
        var ids = Object.keys(S.objetos);
        return ids.concat(ids.map(function (id) { return S.objetos[id].dibujo; }).filter(Boolean));
    }
    function claveDibujo(d) { return d === "algodon" ? "algodon" : "obj-" + d; }

    // ------------------------------------------------------------------ distribución (mundo de alto 720, ancho variable)

    function calcularLayout(w) {
        var cx = w / 2;
        var off = clamp(w * 0.235, 250, 330);
        return {
            W: w, H: H, cx: cx,
            cinta: { y: 176, sup: 156, x0: 24, x1: w - 24 },
            arco: { x: cx, base: 500, s: 0.8 },
            obj: { x: cx, y: 420 },
            riel: 112,
            cepillos: [{ x: cx - 144, y: 424 }, { x: cx + 144, y: 424 }],
            rodillos: [{ x: cx - 150, y: 312 }, { x: cx + 150, y: 312 }],
            pantalla: { x: cx, y: 282 },
            cristal: { x: cx, y: 246 },
            plataforma: { x: cx, y: 486 },
            panel: { x: cx, y: 552 },
            suave: { x: cx - off, y: 592, s: 0.95 },
            aspero: { x: cx + off, y: 600, s: 0.95 },
            zoeX: 100, zeusX: w - 100, pieY: 502,
            tubos: [Math.max(230, (196 + cx - 212) / 2), Math.min(w - 230, w - (196 + cx - 212) / 2)],
            piso: 506
        };
    }

    // ------------------------------------------------------------------ escena

    function Escena() { Phaser.Scene.call(this, { key: "clasificador" }); }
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
                if (alTerminar) { try { alTerminar(); } catch (e) { console.error("[Clasificador] tween", e); } }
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

    /** Imagen de un dibujo de DibujosClasificador a escala de diseño `s` (1 = tamaño del SVG). */
    P.img = function (key, x, y, s) {
        var im = this.add.image(x, y, key);
        im.setScale((s == null ? 1 : s) / kz(key));
        im.__s = s == null ? 1 : s;
        return im;
    };
    P.escalar = function (im, s) { im.setScale(s / kz(im.texture.key)); im.__s = s; return im; };

    P.preload = function () { /* las texturas vienen de DibujosClasificador.preparar() */ };

    P.create = function () {
        escena = this;
        var self = this;
        D.claves().forEach(function (k) { if (!self.textures.exists(k)) self.textures.addCanvas(k, D.lienzo(k)); });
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
        this.sel = null;
        this.puntero = null;
        this.clasificados = [];
        this.hechosId = {};
        this.montonSuave = 0;
        this.amb = { act: 0, tono: 0, tonoObj: 0, luz: 0.15, luzObj: 0.15, fiesta: false, cristal: 0, cinta: 30, cintaObj: 30, arcoLuces: 0, maquina: 0, hue: 0 };
        this.crearFondo();
        this.crearCinta();
        this.crearEscaner();
        this.crearContenedores();
        this.crearVelo();

        this.input.on("pointerdown", function (p) { self.scale.updateBounds(); self.bajar(p.worldX, p.worldY, p.id, false); });
        this.input.on("pointermove", function (p) { if (p.isDown || (self.puntero && self.puntero.id === p.id)) self.mover(p.worldX, p.worldY, p.id, false); });
        this.input.on("pointerup", function (p) { self.subir(p.worldX, p.worldY, p.id, false); });
        this.input.on("gameout", function () { if (self.puntero && !self.puntero.demo) self.subir(self.puntero.x, self.puntero.y, self.puntero.id, false); });

        if (espera) { var r = espera; espera = null; r(true); }
    };

    // ------------------------------------------------------------------ fondo: laboratorio sensorial

    P.crearFondo = function () {
        var L = this.L;
        this.fondo = this.add.graphics().setDepth(0);
        this.dibujarFondo();
        // lámparas del techo: se tiñen según la textura explorada
        this.lamparas = [];
        this.capaLuz = this.add.graphics().setDepth(1);
        // tubos con burbujas
        this.tubosG = this.add.graphics().setDepth(3);
        this.burbujas = [];
        // engranajes junto al escáner
        this.engranajes = [
            this.img("engranaje", 0, 0, 0.62).setDepth(4),
            this.img("engranajeChico", 0, 0, 0.5).setDepth(4),
            this.img("engranaje", 0, 0, 0.62).setDepth(4),
            this.img("engranajeChico", 0, 0, 0.5).setDepth(4)
        ];
        // nubes junto al tobogán y rocas junto a la trampilla
        this.nubes = [];
        for (var i = 0; i < 4; i++) this.nubes.push({ im: this.img("nubecita", 0, 0, 1.3 + (i % 2) * 0.5).setDepth(6).setTint(i % 2 ? 0xffdeeb : 0xfff0f6), f: i * 1.7 });
        this.rocas = [];
        for (var j = 0; j < 4; j++) this.rocas.push({ im: this.img("roca", 0, 0, 1.5 + (j % 2) * 0.6).setDepth(6).setTint(j % 2 ? 0x868e96 : 0x5c940d), f: j * 2.1, vib: 0 });
        this.colocarFondo();
    };

    P.dibujarFondo = function () {
        var L = this.L, g = this.fondo, w = L.W;
        g.clear();
        // pared
        g.fillGradientStyle(0xe5dbff, 0xe5dbff, 0xd0ebff, 0xd0ebff, 1);
        g.fillRect(0, 0, w, L.piso);
        // paneles de pared con remaches
        g.lineStyle(4, 0xc5b8f5, 0.7);
        for (var x = 40; x < w - 40; x += 210) {
            g.fillStyle(0xf3f0ff, 0.55);
            g.fillRoundedRect(x, 214, 180, 270, 22);
            g.strokeRoundedRect(x, 214, 180, 270, 22);
            g.fillStyle(0xb197fc, 0.8);
            [[x + 14, 228], [x + 166, 228], [x + 14, 470], [x + 166, 470]].forEach(function (p) { g.fillCircle(p[0], p[1], 4); });
        }
        // franja superior (techo) con rejilla
        g.fillGradientStyle(0x5f3dc4, 0x5f3dc4, 0x7950f2, 0x7950f2, 1);
        g.fillRect(0, 0, w, 30);
        g.fillStyle(0x4c2fa8, 1);
        for (var r = 10; r < w; r += 46) g.fillRect(r, 8, 26, 6);
        // piso de baldosas
        g.fillGradientStyle(0xf8f0fc, 0xf8f0fc, 0xe9dcf8, 0xe9dcf8, 1);
        g.fillRect(0, L.piso, w, H - L.piso);
        g.lineStyle(3, 0xd8c6f2, 0.9);
        for (var k = 0; k <= 4; k++) { var yy = L.piso + k * k * 13; g.lineBetween(0, yy, w, yy); }
        for (var xx = -w; xx < w * 2; xx += 120) g.lineBetween(L.cx + (xx - L.cx) * 0.55, L.piso, L.cx + (xx - L.cx) * 1.3, H);
        g.fillStyle(0x9775fa, 0.35);
        g.fillRect(0, L.piso - 6, w, 6);
        // tarimas de Zoe y Zeus
        [L.zoeX, L.zeusX].forEach(function (zx, i) {
            g.fillStyle(0x2b1a3e, 0.2); g.fillEllipse(zx, L.pieY + 6, 190, 30);
            g.fillStyle(i ? 0xffe066 : 0xffc9de, 1); g.fillEllipse(zx, L.pieY, 170, 26);
            g.lineStyle(4, i ? 0xf08c00 : 0xe64980, 1); g.strokeEllipse(zx, L.pieY, 170, 26);
        });
    };

    P.colocarFondo = function () {
        var L = this.L, self = this;
        // lámparas
        this.lamparas.forEach(function (l) { l.halo.destroy(); });
        this.lamparas = [];
        var n = Math.max(4, Math.round(L.W / 260));
        for (var i = 0; i < n; i++) {
            var x = (i + 0.5) * L.W / n;
            var halo = this.img("halo", x, 52, 0.9).setDepth(1).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.35);
            this.lamparas.push({ x: x, halo: halo, f: i * 0.9 });
        }
        // engranajes
        var e = this.engranajes;
        e[0].setPosition(L.cx - 236, 300); e[1].setPosition(L.cx - 206, 372);
        e[2].setPosition(L.cx + 236, 300); e[3].setPosition(L.cx + 206, 372);
        // burbujas de los tubos
        this.burbujas.forEach(function (b) { b.im.destroy(); });
        this.burbujas = [];
        L.tubos.forEach(function (tx, t) {
            for (var j = 0; j < 7; j++) {
                var b = self.img("burbuja", tx, 0, 0.6 + Math.random() * 0.5).setDepth(3).setAlpha(0.85);
                self.burbujas.push({ im: b, tubo: t, y: 240 + Math.random() * 250, v: 0.6 + Math.random() * 0.8, f: Math.random() * 6 });
            }
        });
        this.dibujarTubos();
    };

    P.dibujarTubos = function () {
        var L = this.L, g = this.tubosG, a = this.amb;
        g.clear();
        var col = a.tono > 0 ? mezclar(0x74c0fc, 0xf783ac, a.tono) : mezclar(0x74c0fc, 0x51cf66, -a.tono);
        L.tubos.forEach(function (tx) {
            g.fillStyle(0x495057, 1); g.fillRoundedRect(tx - 26, 222, 52, 18, 6); g.fillRoundedRect(tx - 26, 484, 52, 20, 6);
            g.fillStyle(col, 0.22 + a.act * 0.25); g.fillRoundedRect(tx - 18, 238, 36, 248, 16);
            g.lineStyle(4, 0xffffff, 0.75); g.strokeRoundedRect(tx - 18, 238, 36, 248, 16);
            g.lineStyle(3, 0xffffff, 0.5); g.lineBetween(tx - 9, 250, tx - 9, 470);
            g.fillStyle(col, 0.5 + a.act * 0.4); g.fillCircle(tx, 231, 6);
        });
    };

    // ------------------------------------------------------------------ cinta transportadora

    P.crearCinta = function () {
        var L = this.L;
        this.cintaG = this.add.graphics().setDepth(10);
        this.banda = this.add.tileSprite(L.W / 2, L.cinta.y, L.cinta.x1 - L.cinta.x0, 40, "banda").setDepth(11);
        this.rodillosCinta = [];
        this.lucesCinta = [];
        this.colocarCinta();
    };

    P.colocarCinta = function () {
        var L = this.L, g = this.cintaG, self = this;
        var x0 = L.cinta.x0, x1 = L.cinta.x1, y = L.cinta.y;
        g.clear();
        // patas y estructura
        g.fillStyle(0x7048e8, 1);
        for (var x = x0 + 70; x < x1 - 40; x += 260) { g.fillRect(x - 6, y + 20, 12, 30); g.fillRoundedRect(x - 18, y + 44, 36, 10, 4); }
        g.fillStyle(0x5f3dc4, 1); g.fillRoundedRect(x0 - 10, y + 16, x1 - x0 + 20, 16, 8);
        g.lineStyle(4, 0x3b2a8a, 1); g.strokeRoundedRect(x0 - 10, y + 16, x1 - x0 + 20, 16, 8);
        this.banda.setPosition((x0 + x1) / 2, y).setSize(x1 - x0, 40);
        this.rodillosCinta.forEach(function (r) { r.destroy(); });
        this.rodillosCinta = [this.img("rodilloCinta", x0, y, 0.8).setDepth(12), this.img("rodilloCinta", x1, y, 0.8).setDepth(12)];
        this.lucesCinta.forEach(function (l) { l.destroy(); });
        this.lucesCinta = [];
        for (var lx = x0 + 40; lx < x1 - 20; lx += 48) this.lucesCinta.push(this.img("mota", lx, y + 24, 0.5).setDepth(12).setBlendMode(Phaser.BlendModes.ADD));
        // plataforma central donde se detiene el objeto
        if (!this.plataformaCinta) this.plataformaCinta = this.add.graphics().setDepth(12);
        var p = this.plataformaCinta; p.clear();
        p.lineStyle(5, 0xffd43b, 0.9); p.strokeRoundedRect(L.cx - 70, y - 22, 140, 44, 12);
    };

    // ------------------------------------------------------------------ escáner sensorial

    P.crearEscaner = function () {
        this.arco = this.img("arco", 0, 0, 0.8).setOrigin(0.5, 1).setDepth(16);
        this.lucesArco = [];
        for (var i = 0; i < 7; i++) this.lucesArco.push(this.img("mota", 0, 0, 0.8).setDepth(17).setBlendMode(Phaser.BlendModes.ADD));
        this.cristal = this.img("cristal", 0, 0, 0.5).setDepth(17);
        this.haloCristal = this.img("halo", 0, 0, 0.8).setDepth(16).setBlendMode(Phaser.BlendModes.ADD).setTint(0xb197fc).setAlpha(0.2);
        this.pantalla = this.img("pantalla", 0, 0, 0.62).setDepth(17);
        this.textoPantalla = this.add.text(0, 0, "", { fontFamily: FUENTE, fontSize: "22px", fontStyle: "bold", color: "#a5d8ff", align: "center" }).setOrigin(0.5).setDepth(18);
        this.rodillos = [this.img("rodilloSuave", 0, 0, 0.62).setDepth(18), this.img("rodilloRugoso", 0, 0, 0.62).setDepth(18)];
        this.plataforma = this.img("plataforma", 0, 0, 0.9).setDepth(17);
        this.haz = this.img("halo", 0, 0, 1).setDepth(19).setBlendMode(Phaser.BlendModes.ADD).setTint(0xd0bfff).setAlpha(0).setScale(1, 2.2);
        this.cepillos = [0, 1].map(function (i) {
            var im = this.img("cepilloRueda", 0, 0, 0.9).setDepth(22);
            var halo = this.img("halo", 0, 0, 0.75).setDepth(21).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffc9de).setAlpha(0);
            return { im: im, halo: halo, vel: 0.4, giro: 0, contacto: 0, lado: i ? 1 : -1 };
        }, this);
        this.panel = this.img("panel", 0, 0, 0.78).setDepth(17);
        this.icoSuave = this.img("iconoSuave", 0, 0, 0.8).setDepth(18).setAlpha(0.35);
        this.icoAspero = this.img("iconoAspero", 0, 0, 0.8).setDepth(18).setAlpha(0.35);
        this.haloSuave = this.img("halo", 0, 0, 0.6).setDepth(17).setBlendMode(Phaser.BlendModes.ADD).setTint(0xf783ac).setAlpha(0);
        this.haloAspero = this.img("halo", 0, 0, 0.6).setDepth(17).setBlendMode(Phaser.BlendModes.ADD).setTint(0x51cf66).setAlpha(0);
        this.aguja = this.add.graphics().setDepth(18);
        this.indic = { v: 0, obj: 0, suave: 0, aspero: 0 };
        // nube rosa del descubrimiento (detrás del objeto)
        this.nubeDesc = this.img("nubecita", 0, 0, 5).setDepth(20).setTint(0xffc9de).setAlpha(0);
        this.colocarEscaner();
    };

    P.colocarEscaner = function () {
        var L = this.L;
        this.arco.setPosition(L.arco.x, L.arco.base);
        var top = L.arco.base - 330 * 0.8;
        for (var i = 0; i < this.lucesArco.length; i++) {
            var a = Math.PI + (i + 0.5) * Math.PI / this.lucesArco.length;
            this.lucesArco[i].setPosition(L.cx + Math.cos(a) * 172, top + 120 + Math.sin(a) * 96);
        }
        this.cristal.setPosition(L.cristal.x, L.cristal.y);
        this.haloCristal.setPosition(L.cristal.x, L.cristal.y);
        this.pantalla.setPosition(L.pantalla.x, L.pantalla.y);
        this.textoPantalla.setPosition(L.pantalla.x, L.pantalla.y + 5);
        this.rodillos[0].setPosition(L.rodillos[0].x, L.rodillos[0].y);
        this.rodillos[1].setPosition(L.rodillos[1].x, L.rodillos[1].y);
        this.plataforma.setPosition(L.plataforma.x, L.plataforma.y);
        this.haz.setPosition(L.obj.x, L.obj.y - 40);
        this.cepillos.forEach(function (c, i) { c.im.setPosition(L.cepillos[i].x, L.cepillos[i].y); c.halo.setPosition(L.cepillos[i].x, L.cepillos[i].y); });
        this.panel.setPosition(L.panel.x, L.panel.y);
        this.icoSuave.setPosition(L.panel.x - 80, L.panel.y);
        this.icoAspero.setPosition(L.panel.x + 80, L.panel.y);
        this.haloSuave.setPosition(L.panel.x - 80, L.panel.y);
        this.haloAspero.setPosition(L.panel.x + 80, L.panel.y);
        this.nubeDesc.setPosition(L.obj.x, L.obj.y - 10);
    };

    /** Pantalla auxiliar: muestra un texto (nombre del objeto, «¿?», el título final). */
    P.pantallaTexto = function (txt, color) {
        this.textoPantalla.setText(txt || "");
        this.textoPantalla.setColor(color || "#a5d8ff");
        var largo = (txt || "").length;
        this.textoPantalla.setFontSize(largo > 18 ? 15 : largo > 12 ? 18 : 22);
        if (txt) { this.textoPantalla.setScale(0.6); this.tweens.add({ targets: this.textoPantalla, scale: 1, duration: 320, ease: "Back.Out" }); }
    };

    /** Panel sensorial: 'suave', 'aspero' o null (apagado). */
    P.indicador = function (clase) {
        this.indic.obj = clase === "suave" ? -1 : clase === "aspero" ? 1 : 0;
        this.indic.suave = clase === "suave" ? 1 : 0;
        this.indic.aspero = clase === "aspero" ? 1 : 0;
        if (clase) {
            var ico = clase === "suave" ? this.icoSuave : this.icoAspero;
            this.tweens.add({ targets: ico, scale: ico.scale * 1.35, duration: 220, yoyo: true, ease: "Sine.Out" });
        }
    };

    // ------------------------------------------------------------------ contenedores

    P.crearContenedores = function () {
        var T = D.TOBOGAN;
        this.cSuave = {
            id: "suave",
            glow: this.img("halo", 0, 0, 2).setDepth(23).setBlendMode(Phaser.BlendModes.ADD).setTint(0xf783ac).setAlpha(0),
            im: this.img("tobogan", 0, 0, 0.95).setDepth(24),
            labio: this.img("toboganLabio", 0, 0, 0.95).setDepth(40),
            esc: 1, cerca: 0, salto: 0, pista: 0
        };
        this.cAspero = {
            id: "aspero",
            glow: this.img("halo", 0, 0, 2).setDepth(23).setBlendMode(Phaser.BlendModes.ADD).setTint(0x51cf66).setAlpha(0),
            im: this.img("trampilla", 0, 0, 0.95).setDepth(24),
            tapa: this.img("tapa", 0, 0, 0.95).setDepth(26).setOrigin(0.04, 0.5),
            esc: 1, cerca: 0, vib: 0, abre: 0, abreObj: 0, pista: 0
        };
        this.anillos = [this.img("anillo", 0, 0, 2).setDepth(45).setTint(0xffd43b).setAlpha(0), this.img("anillo", 0, 0, 2).setDepth(45).setTint(0xffd43b).setAlpha(0)];
        this.colocarContenedores();
        void T;
    };

    P.colocarContenedores = function () {
        var L = this.L;
        var a = this.cSuave, b = this.cAspero;
        a.x = L.suave.x; a.y = L.suave.y; a.s = L.suave.s;
        b.x = L.aspero.x; b.y = L.aspero.y; b.s = L.aspero.s;
        a.im.setPosition(a.x, a.y); a.labio.setPosition(a.x, a.y); a.glow.setPosition(a.x + 20, a.y - 10);
        b.im.setPosition(b.x, b.y); b.glow.setPosition(b.x, b.y - 10);
        var T = D.TRAMPILLA;
        b.tapa.setPosition(b.x + T.bisagra.x * b.s, b.y + (T.bisagra.y + 6) * b.s);
        this.anillos[0].setPosition(this.boca("suave").x, this.boca("suave").y + 10);
        this.anillos[1].setPosition(this.boca("aspero").x, this.boca("aspero").y + 10);
        // el osito y lo suave que ya está en el tobogán siguen en su lugar
        var self = this;
        this.clasificados.forEach(function (c) { if (c.obj && c.lugar) { var p = self.puntoTobogan(c.lugar); c.obj.cont.setPosition(p.x, p.y); } });
    };

    /** Boca de entrada de un contenedor en el mundo. */
    P.boca = function (destino) {
        if (destino === "suave") { var T = D.TOBOGAN, a = this.cSuave; return { x: a.x + T.boca.x * a.s, y: a.y + T.boca.y * a.s }; }
        var M = D.TRAMPILLA, b = this.cAspero;
        return { x: b.x + M.boca.x * b.s, y: b.y + M.boca.y * b.s };
    };

    /** Puntos del tobogán: 'cojin', 'cama' o un punto de la rampa (t 0..1). */
    P.puntoTobogan = function (que) {
        var T = D.TOBOGAN, a = this.cSuave;
        if (typeof que === "number") {
            var r = T.rampa, t = que, u = 1 - t;
            var x = u * u * u * r[0].x + 3 * u * u * t * r[1].x + 3 * u * t * t * r[2].x + t * t * t * r[3].x;
            var y = u * u * u * r[0].y + 3 * u * u * t * r[1].y + 3 * u * t * t * r[2].y + t * t * t * r[3].y;
            return { x: a.x + x * a.s, y: a.y + y * a.s };
        }
        if (que && que.x != null) return { x: a.x + que.x * a.s, y: a.y + que.y * a.s };
        var p = T[que] || T.cojin;
        return { x: a.x + p.x * a.s, y: a.y + p.y * a.s };
    };

    /** Qué contenedor está cerca de (x, y) — tolerancia amplia para manos pequeñas. */
    P.destinoEn = function (x, y, amplio) {
        var mejor = null, dmin = Infinity, self = this;
        ["suave", "aspero"].forEach(function (d) {
            var b = self.boca(d);
            var c = d === "suave" ? self.cSuave : self.cAspero;
            var dB = dist(x, y, b.x, b.y + 30);
            var dC = dist(x, y, c.x, c.y);
            var dd = Math.min(dB, dC + 20);
            var lim = amplio ? 190 : 165;
            if (dd < lim && dd < dmin) { dmin = dd; mejor = d; }
        });
        return mejor;
    };

    // ------------------------------------------------------------------ velo (oscurece para la cinemática)

    P.crearVelo = function () {
        this.velo = this.add.rectangle(0, 0, 4000, 2000, 0x1a1040, 1).setOrigin(0).setDepth(70).setAlpha(0);
        this.capaFiesta = this.add.graphics().setDepth(2);
    };

    // ------------------------------------------------------------------ objetos

    /**
     * Crea un objeto (contenedor de Phaser en escala de diseño 1 = 240 px). tipo: 'oso' (pelaje por mechones),
     * 'bolsa' (contenido escondido) o 'simple' (dibujo de objetos.js).
     */
    P.crearObjeto = function (id, opciones) {
        opciones = opciones || {};
        var c = cfgObj(id);
        var self = this;
        var o = {
            id: id, uid: id + "-" + Math.floor(Math.random() * 1e9), clase: c.clase, nombre: c.nombre || id, frase: c.frase,
            tipo: opciones.bolsa ? "bolsa" : c.dibujo === "oso" ? "oso" : "simple",
            cont: this.add.container(-200, -200).setDepth(30),
            s: 0.4, sObj: 0.4, wob: 0, wobV: 0, squash: 0, vib: 0, rot: 0, salto: 0,
            estado: "fuera", home: null, ex: null, mechones: [], orejas: [], explorado: false, demo: !!opciones.demo,
            bob: 0, brillo: 0
        };
        o.sombra = this.img("sombra", 0, 100, 1).setAlpha(0.6);
        o.cont.add(o.sombra);
        o.halo = this.img("halo", 0, 0, 1.6).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff3bf).setAlpha(0);
        o.cont.add(o.halo);
        if (o.tipo === "oso") this.armarOso(o);
        else if (o.tipo === "bolsa") this.armarBolsa(o, c);
        else {
            o.cuerpo = this.img(claveDibujo(c.dibujo || id), 0, 0, 1);
            o.cont.add(o.cuerpo);
        }
        o.cont.setScale(o.s);
        this.objs.push(o);
        void self;
        return o;
    };

    P.armarOso = function (o) {
        var OSO = D.OSO, self = this;
        o.sombra.setPosition(0, 140).setScale(1.25 / kz("sombra"), 1 / kz("sombra"));
        o.orejas = [this.img("osoOreja", -56, -118, 1), this.img("osoOreja", 56, -118, 1)];
        o.orejas.forEach(function (e, i) { e.setOrigin(0.5, 0.85); e.y += 24; e.__lado = i ? 1 : -1; o.cont.add(e); });
        o.cuerpo = this.img("osoCuerpo", 0, OSO.h / 2 - OSO.cy, 1);
        o.cont.add(o.cuerpo);
        // mechones de pelo sobre cabeza y cuerpo (fuera de la cara)
        var r = azar(97);
        var tonos = [0xd9995a, 0xc98a4b, 0xe9b27a, 0xb87436, 0xf0c08a];
        var intentos = 0;
        while (o.mechones.length < 150 && intentos < 4000) {
            intentos++;
            var px = r() * 240, py = r() * 300;
            var enCabeza = dist(px, py, 120, 88) < 54;
            var enCuerpo = Math.pow((px - 120) / 60, 2) + Math.pow((py - 200) / 62, 2) < 1;
            var enBrazo = Math.pow((px - 46) / 15, 2) + Math.pow((py - 186) / 30, 2) < 1 || Math.pow((px - 194) / 15, 2) + Math.pow((py - 186) / 30, 2) < 1;
            if (!enCabeza && !enCuerpo && !enBrazo) continue;
            if (Math.pow((px - 120) / 48, 2) + Math.pow((py - 104) / 40, 2) < 1) continue; // la cara
            if (Math.pow((px - 120) / 34, 2) + Math.pow((py - 150) / 16, 2) < 1) continue; // el moño
            var barriga = Math.pow((px - 120) / 40, 2) + Math.pow((py - 208) / 46, 2) < 1;
            var cx = enCabeza ? 120 : enBrazo ? (px < 120 ? 46 : 194) : 120, cy = enCabeza ? 88 : enBrazo ? 186 : 200;
            // el pelo cae hacia abajo y un poco hacia afuera, como en un peluche de verdad
            var base = Math.PI - Math.atan2(px - cx, py - cy + 60) * 0.5 + (r() - 0.5) * 0.35;
            var m = this.img("mechon", px - OSO.cx, py - OSO.cy, 0.42 + r() * 0.26);
            m.setOrigin(0.5, 1);
            m.setTint(barriga ? (r() < 0.5 ? 0xfff1dc : 0xf6d7ae) : tonos[Math.floor(r() * tonos.length)]);
            m.alpha = 0.78;
            m.rotation = base;
            m.__s0 = m.scaleY;
            o.cont.add(m);
            o.mechones.push({ im: m, base: base, ang: base, pres: 0, lx: px - OSO.cx, ly: py - OSO.cy });
        }
        o.cara = this.img("osoCara", 0, OSO.h / 2 - OSO.cy, 1);
        o.caraFeliz = this.img("osoCaraFeliz", 0, OSO.h / 2 - OSO.cy, 1).setAlpha(0);
        o.cont.add(o.cara);
        o.cont.add(o.caraFeliz);
        o.radio = { x: 108, y: 150 };
        void self;
    };

    P.armarBolsa = function (o, c) {
        o.sombra.setPosition(0, 104);
        o.nubeIn = this.img("nubecita", 0, 10, 5).setTint(0xffc9de).setAlpha(0);
        o.cont.add(o.nubeIn);
        o.cuerpo = this.img("bolsa", 0, 0, 1);
        o.cont.add(o.cuerpo);
        o.bultos = [];
        var r = azar(c.dibujo ? c.dibujo.length * 31 : 5);
        for (var i = 0; i < 14; i++) {
            var b = this.img("piedrita", -66 + r() * 132, 6 + r() * 86, 0.55 + r() * 0.35).setTint(0x1864ab).setAlpha(0);
            b.rotation = r() * 6;
            o.bultos.push(b);
            o.cont.add(b);
        }
        o.contenido = this.img(claveDibujo(c.dibujo || o.id), 0, -10, 0.9).setAlpha(0);
        o.cont.add(o.contenido);
        o.radio = { x: 104, y: 112 };
    };

    P.destruirObjeto = function (o) {
        if (!o) return;
        var i = this.objs.indexOf(o);
        if (i >= 0) this.objs.splice(i, 1);
        if (this.actual === o) this.actual = null;
        if (this.sel === o) this.sel = null;
        o.cont.destroy();
    };

    /** ¿El punto (x, y) toca el objeto? (elipse con margen). */
    P.toca = function (o, x, y, margen) {
        if (!o || !o.cont.visible) return false;
        var rx = (o.radio ? o.radio.x : 100) * o.s + (margen || 0);
        var ry = (o.radio ? o.radio.y : 100) * o.s + (margen || 0);
        var dx = (x - o.cont.x) / rx, dy = (y - o.cont.y) / ry;
        return dx * dx + dy * dy < 1;
    };

    P.tamano = function (o, s, ms) {
        o.sObj = s;
        if (!ms) { o.s = s; return Promise.resolve(); }
        var self = this;
        var obj = { v: o.s };
        return this.animar({ targets: obj, v: s, duration: ms, ease: "Sine.InOut", onUpdate: function () { o.s = obj.v; } }).then(function () { o.s = s; void self; });
    };

    // ------------------------------------------------------------------ reacción táctil de cada objeto

    /**
     * El dedo pasa por (x, y) con un movimiento (dx, dy). El pelaje del oso se peina en esa dirección, el objeto
     * se mueve un poco y salen partículas y sonido según la textura. Devuelve la distancia acariciada.
     */
    P.reaccionar = function (o, x, y, dx, dy, via) {
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d < 0.5) return 0;
        var suave = o.clase === "suave";
        var a = this.amb;
        a.act = Math.min(1, a.act + d * 0.004);
        a.tonoObj = suave ? 1 : -1;
        o.wobV += clamp(dx, -30, 30) * 0.0016;
        if (o.tipo === "oso") {
            var lx = (x - o.cont.x) / o.s, ly = (y - o.cont.y) / o.s;
            var ang = Math.atan2(dx, -dy);
            var radio = via === "cepillo" ? 80 : 56;
            o.mechones.forEach(function (m) {
                var dd = dist(lx, ly, m.lx, m.ly);
                if (dd > radio) return;
                var w = (1 - dd / radio) * 0.75;
                var dif = Math.atan2(Math.sin(ang - m.ang), Math.cos(ang - m.ang));
                m.ang += clamp(dif, -1.3, 1.3) * w;
                m.ang = m.base + clamp(m.ang - m.base, -1.25, 1.25);
                m.pres = Math.max(m.pres, w);
            });
            o.orejas.forEach(function (e) { e.__amp = Math.min(0.5, (e.__amp || 0) + d * 0.004); });
            o.squash = Math.min(0.08, o.squash + d * 0.0006);
        } else if (o.tipo === "bolsa" && !o.abierta) {
            if (suave) o.squash = Math.min(0.12, o.squash + d * 0.001);
            else o.vib = Math.min(1, o.vib + d * 0.01);
            // la tela se deshace donde pasa el dedo
            if (Math.random() < 0.35) this.chispas(x, y, "confeti", [0x74c0fc, 0x339af0, 0xa5d8ff, 0xffffff], 1, { vel: 90, grav: 260, vida: 0.9, s: 0.5, giro: 8 });
            if (Math.random() < 0.2) this.chispas(x, y, "chispa", [0xffffff, 0xfff3bf], 1, { vel: 40, vida: 0.6, s: 0.5, add: true });
        } else {
            if (suave) o.squash = Math.min(0.1, o.squash + d * 0.0009);
            else o.vib = Math.min(1, o.vib + d * 0.008);
        }
        // partículas y sonido
        this.acumParticula = (this.acumParticula || 0) + d;
        if (this.acumParticula > 26) {
            this.acumParticula = 0;
            if (suave) this.chispas(x, y, "pelusa", [0xffffff, 0xffdeeb, 0xfcc2d7], 2, { vel: 50, sube: 30, vida: 1.1, s: 0.5, giro: 1 });
            else this.chispas(x, y, "roca", [0x868e96, 0xadb5bd, 0x5c940d], 2, { vel: 120, grav: 380, vida: 0.8, s: 0.7, giro: 4 });
        }
        if (suave) { sonar(via === "cepillo" ? "roce" : "fluff"); }
        else sonar(via === "cepillo" ? "rasc" : "rasp");
        return d;
    };

    // ------------------------------------------------------------------ partículas

    P.chispas = function (x, y, key, tintes, n, o) {
        o = o || {};
        if (this.parts.length > 280) return;
        for (var i = 0; i < n; i++) {
            var im = this.img(key, x + (Math.random() - 0.5) * (o.disp || 10), y + (Math.random() - 0.5) * (o.disp || 10), (o.s || 0.6) * (0.7 + Math.random() * 0.6));
            im.setDepth(o.depth || 60);
            im.setTint(tintes[Math.floor(Math.random() * tintes.length)]);
            if (o.add) im.setBlendMode(Phaser.BlendModes.ADD);
            var a = o.ang != null ? o.ang + (Math.random() - 0.5) * (o.abre || 1) : Math.random() * Math.PI * 2;
            var v = (o.vel || 80) * (0.5 + Math.random() * 0.8);
            this.parts.push({ im: im, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.sube || 0), g: o.grav || 0, vida: (o.vida || 1) * (0.7 + Math.random() * 0.5), t: 0, giro: (Math.random() - 0.5) * (o.giro || 0), s0: im.scaleX, crece: o.crece || 0 });
        }
    };

    P.confeti = function (x, y, n) {
        this.chispas(x, y, "confeti", [0xff6b6b, 0xffd43b, 0x51cf66, 0x339af0, 0xcc5de8, 0xff922b, 0xf783ac], n || 40, { vel: 420, ang: -Math.PI / 2, abre: 2.4, grav: 520, vida: 2.2, s: 1, giro: 9, disp: 30 });
    };

    P.estrellas = function (x, y, n, tintes) {
        this.chispas(x, y, "estrella", tintes || [0xffd43b, 0xfff3bf, 0xffc9de], n || 10, { vel: 220, vida: 1.1, s: 0.8, giro: 5, add: false, grav: 120 });
    };

    // ------------------------------------------------------------------ entrada

    P.puede = function (accion) { return R.puede(this.estado, accion); };

    P.cambiarEstado = function (nuevo) {
        if (this.estado === nuevo) return;
        this.estado = nuevo;
        emitir("estado", nuevo);
    };

    /** Objeto bajo el dedo (el de arriba primero). */
    P.objetoEn = function (x, y) {
        var lista = this.objs.filter(function (o) { return o.estado === "escaner" || o.estado === "cinta" || o.estado === "monton" || o.estado === "elegido"; });
        lista.sort(function (a, b) { return b.cont.depth - a.cont.depth; });
        for (var i = 0; i < lista.length; i++) if (this.toca(lista[i], x, y, lista[i].estado === "cinta" ? 26 : 18)) return lista[i];
        return null;
    };

    P.cepilloEn = function (x, y) {
        for (var i = 0; i < this.cepillos.length; i++) {
            var c = this.cepillos[i];
            if (dist(x, y, c.im.x, c.im.y) < 62) return c;
        }
        return null;
    };

    P.bajar = function (x, y, id, demo) {
        this.tQuieto = 0;
        if (this.pausado || this.puntero) return;
        if (!demo && (this.demoActiva || !this.entradaOn)) return;
        var o = this.objetoEn(x, y);
        var mec = mecanica();
        if (o) {
            // exploración (peluche y bolsas): caricia en el escáner; el objeto solo se mueve por el riel
            if (this.estado === "exploracion" && o === this.actual && this.puede("acariciar")) {
                this.puntero = { id: id, x: x, y: y, x0: x, y0: y, t0: this.t, modo: "caricia", o: o, demo: demo };
                o.estado = "escaner";
                return;
            }
            if (this.estado === "clasificacion" && this.puede("arrastrar")) {
                if (o.estado === "cinta") { o.estado = "mano"; o.deCinta = true; }
                this.puntero = { id: id, x: x, y: y, x0: x, y0: y, t0: this.t, modo: "arrastre", o: o, dx: o.cont.x - x, dy: o.cont.y - y, movido: false, demo: demo, deSel: this.sel === o };
                if (this.sel && this.sel !== o) this.quitarSeleccion(true);
                o.cont.setDepth(50);
                o.estadoPrevio = o.estado === "mano" ? (o.deCinta ? "cinta" : "monton") : o.estado;
                if (o.estado !== "mano") o.estado = "mano";
                this.tamano(o, this.escalaMano(o), 160);
                this.sentir(o, x, y, true);
                sonar("agarrar");
                return;
            }
        }
        // ¿toca un contenedor con un objeto elegido?
        if (this.sel && this.estado === "clasificacion") {
            var d = this.destinoEn(x, y, true);
            if (d) { var s = this.sel; this.sel = null; s.halo.alpha = 0; this.lanzarA(s, d); return; }
        }
        var c = this.cepilloEn(x, y);
        if (c) { this.puntero = { id: id, x: x, y: y, modo: "cepillo", c: c, demo: demo }; c.vel = Math.max(c.vel, 3); sonar("roce"); return; }
        if (this.sel) this.quitarSeleccion(true);
        if (!demo && mec !== "cinta") emitir("toqueVacio", {});
    };

    P.mover = function (x, y, id, demo) {
        var p = this.puntero;
        if (!p || p.id !== id || this.pausado) return;
        this.tQuieto = 0;
        var dx = x - p.x, dy = y - p.y;
        p.x = x; p.y = y;
        if (p.modo === "cepillo") {
            p.c.vel = Math.min(9, p.c.vel + Math.sqrt(dx * dx + dy * dy) * 0.05);
            p.c.contacto = 1;
            if (Math.abs(dx) + Math.abs(dy) > 3) sonar("roce");
            return;
        }
        var o = p.o;
        if (!o || this.objs.indexOf(o) < 0) { this.puntero = null; return; }
        if (p.modo === "caricia") {
            if (!this.puede("acariciar")) return;
            var L = this.L;
            var dentro = this.toca(o, x, y, -6);
            if (dentro) {
                var d = this.reaccionar(o, x, y, dx, dy, "caricia");
                if (o.ex && R.acariciar(o.ex, d)) this.descubrir(o);
                this.avisarExplora(o, "caricia");
            } else {
                // el dedo tira del objeto por el riel hacia los cepillos
                var lim = L.riel;
                var rx = (o.radio ? o.radio.x : 100) * o.s * 0.8;
                var objX = x > o.cont.x ? x - rx : x + rx;
                o.cont.x = clamp(lerp(o.cont.x, objX, 0.6), L.obj.x - lim, L.obj.x + lim);
                o.cont.y = clamp(lerp(o.cont.y, y, 0.15), L.obj.y - 14, L.obj.y + 10);
                o.wobV += dx * 0.002;
            }
            return;
        }
        if (p.modo === "arrastre") {
            if (!p.movido && dist(x, y, p.x0, p.y0) > 12) p.movido = true;
            o.cont.x = clamp(x + p.dx * 0.5, 40, this.L.W - 40);
            o.cont.y = clamp(y + p.dy * 0.5, 40, H - 30);
            o.wobV += dx * 0.0015;
            this.sentir(o, x, y, false, dx, dy);
            this.revisarCerca(o);
        }
    };

    P.subir = function (x, y, id, demo) {
        var p = this.puntero;
        if (!p || p.id !== id) return;
        this.puntero = null;
        if (p.modo === "cepillo" || p.modo === "caricia") {
            if (p.modo === "caricia" && p.o) this.volverAlCentro(p.o);
            return;
        }
        var o = p.o;
        if (!o || this.objs.indexOf(o) < 0) return;
        sonar("soltar");
        var destino = this.cerca;
        this.ponerCerca(null);
        if (!p.movido && this.t - p.t0 < 0.45) {
            // toque corto: elegir el objeto y luego tocar el contenedor
            this.elegir(o);
            return;
        }
        if (destino && this.puede("soltar")) { this.soltarEn(o, destino); return; }
        this.devolver(o);
    };

    /** Al agarrar o mover un objeto (cinta y montón): se siente su textura en la mano. */
    P.sentir = function (o, x, y, primera, dx, dy) {
        if (primera) {
            var suave = o.clase === "suave";
            this.indicador(o.clase);
            this.amb.tonoObj = suave ? 1 : -1;
            this.amb.act = Math.min(1, this.amb.act + 0.4);
            if (suave) { o.squash = 0.14; this.chispas(x, y, "pelusa", [0xffffff, 0xffdeeb], 6, { vel: 70, sube: 30, vida: 1.2, s: 0.6 }); sonar("fluff"); }
            else { o.vib = 1; this.chispas(x, y, "roca", [0x868e96, 0xadb5bd], 6, { vel: 140, grav: 400, vida: 0.8, s: 0.8, giro: 4 }); sonar("rasp"); }
            // la bolsa no dice lo que tiene hasta que entra a su contenedor
            if (o.tipo === "bolsa" && !o.abierta) return;
            if (!o.sentido) { o.sentido = true; emitir("agarra", { id: o.id, clase: o.clase, nombre: o.nombre, frase: o.frase }); }
            this.pantallaTexto(o.nombre, o.clase === "suave" ? "#ffc9de" : "#b2f2bb");
            return;
        }
        if (dx != null && Math.abs(dx) + Math.abs(dy) > 6 && Math.random() < 0.18) {
            if (o.clase === "suave") this.chispas(o.cont.x, o.cont.y, "pelusa", [0xffffff, 0xffdeeb], 1, { vel: 30, sube: 20, vida: 0.9, s: 0.45 });
            else this.chispas(o.cont.x, o.cont.y + 20, "roca", [0x868e96], 1, { vel: 60, grav: 300, vida: 0.6, s: 0.6 });
        }
    };

    /** Media altura de diseño (para apoyarlo sobre la cinta). */
    P.medioAlto = function (o) { return o.tipo === "oso" ? 150 : o.tipo === "bolsa" ? 112 : 104; };

    P.escalaMano = function (o) { return o.tipo === "oso" ? 0.62 : o.tipo === "bolsa" ? 0.62 : 0.6; };

    P.avisarExplora = function (o, via) {
        if (!o.ex) return;
        var av = R.avance(o.ex);
        var paso = Math.floor(av * 5);
        if (paso !== o.pasoAviso) {
            var primera = o.pasoAviso == null;
            o.pasoAviso = paso;
            emitir("explora", { id: o.id, clase: o.clase, avance: av, via: via, primera: primera, demo: o.demo });
        }
    };

    P.volverAlCentro = function (o) {
        var L = this.L;
        if (o.estado !== "escaner") return;
        this.tweens.add({ targets: o.cont, x: L.obj.x, y: L.obj.y, duration: 420, ease: "Back.Out" });
    };

    // ------------------------------------------------------------------ elegir y tocar el contenedor

    P.elegir = function (o) {
        if (!this.puede("seleccionar")) { this.devolver(o); return; }
        var L = this.L;
        this.quitarSeleccion(true, o);
        this.sel = o;
        o.estado = "elegido";
        o.cont.setDepth(48);
        var mec = mecanica();
        if (mec === "cinta" || o.deCinta) {
            // de la cinta sale al escáner, para que se pueda sentir y llevar
            o.home = { x: L.obj.x, y: L.obj.y };
            this.tweens.add({ targets: o.cont, x: L.obj.x, y: L.obj.y, duration: 380, ease: "Sine.Out" });
            this.tamano(o, 0.6, 300);
        } else this.devolver(o, true);
        sonar("elige");
        emitir("seleccionado", { id: o.id });
    };

    P.quitarSeleccion = function (devolverlo, salvo) {
        var o = this.sel;
        this.sel = null;
        if (!o || o === salvo) return;
        o.halo.alpha = 0;
        if (o.estado === "elegido" && devolverlo) {
            if (o.deCinta) this.aLaCinta(o);
            else { o.estado = mecanica() === "monton" ? "monton" : "escaner"; this.devolver(o); }
        }
    };

    /** Lleva el objeto volando hasta la boca del contenedor tocado. */
    P.lanzarA = function (o, destino) {
        var b = this.boca(destino), self = this;
        o.estado = "volando";
        o.cont.setDepth(50);
        this.ponerCerca(destino);
        this.animar({ targets: o.cont, x: b.x, y: b.y - 40, duration: 420, ease: "Sine.InOut" }).then(function () {
            self.ponerCerca(null);
            self.soltarEn(o, destino);
        });
    };

    /** Devuelve el objeto a su lugar (escáner, cinta o montón). */
    P.devolver = function (o, quieto) {
        var L = this.L, self = this;
        var mec = mecanica();
        if (o.deCinta && o.estado !== "elegido") { this.aLaCinta(o); return; }
        var h = o.home || { x: L.obj.x, y: L.obj.y };
        if (o.estado === "mano" || o.estado === "volando") o.estado = mec === "monton" ? "monton" : "escaner";
        var s = mec === "monton" && o.estado === "monton" ? ESC_MONTON : this.escalaObj(o);
        if (o.estado === "elegido") s = 0.6;
        this.tamano(o, s, 260);
        this.tweens.add({ targets: o.cont, x: h.x, y: h.y, duration: quieto ? 300 : 460, ease: "Back.Out", onComplete: function () { if (o.estado !== "mano") o.cont.setDepth(o.estado === "elegido" ? 48 : 30); void self; } });
    };

    P.escalaObj = function (o) { return o.tipo === "oso" ? 0.66 : o.tipo === "bolsa" ? 0.7 : 0.66; };

    // ------------------------------------------------------------------ cercanía a los contenedores

    P.revisarCerca = function (o) {
        var d = this.puede("soltar") ? this.destinoEn(o.cont.x, o.cont.y) : null;
        if (d !== this.cerca) this.ponerCerca(d);
        if (d) {
            // atracción: el objeto se inclina hacia la boca
            var b = this.boca(d);
            o.cont.x = lerp(o.cont.x, b.x, 0.06);
            o.cont.y = lerp(o.cont.y, b.y, 0.04);
            if (Math.random() < 0.25) this.chispas(lerp(o.cont.x, b.x, 0.5), lerp(o.cont.y, b.y, 0.5), d === "suave" ? "corazon" : "chispa", d === "suave" ? [0xf783ac, 0xffc9de] : [0x8ce99a, 0x51cf66], 1, { vel: 30, vida: 0.7, s: 0.5, add: d !== "suave" });
        }
    };

    P.ponerCerca = function (d) {
        if (this.cerca === d) return;
        this.cerca = d;
        this.cSuave.cerca = d === "suave" ? 1 : 0;
        this.cAspero.cerca = d === "aspero" ? 1 : 0;
        if (d === "aspero") { this.cAspero.vib = 1; this.cAspero.abreObj = 0.35; this.rocas.forEach(function (r) { r.vib = 1; }); sonar("piedra"); }
        else this.cAspero.abreObj = 0;
        if (d === "suave") { sonar("nube"); this.cSuave.salto = 1; }
        if (d) emitir("cerca", { destino: d });
    };

    // ------------------------------------------------------------------ descubrir la textura (peluche y bolsas)

    P.descubrir = function (o) {
        var L = this.L, self = this;
        o.explorado = true;
        var suave = o.clase === "suave";
        this.indicador(o.clase);
        this.amb.luzObj = 1;
        this.cambiarEstado("clasificacion");
        if (suave) {
            this.nubeDesc.setPosition(o.cont.x, o.cont.y - 6);
            this.tweens.add({ targets: this.nubeDesc, alpha: 0.85, duration: 600, ease: "Sine.Out" });
            this.escalar(this.nubeDesc, 4);
            this.tweens.add({ targets: this.nubeDesc, scale: this.nubeDesc.scale * 1.25, duration: 700, ease: "Back.Out" });
            sonar("nube");
            this.chispas(o.cont.x, o.cont.y - 40, "corazon", [0xf783ac, 0xffc9de, 0xffffff], 8, { vel: 120, sube: 60, vida: 1.4, s: 0.6 });
        } else {
            this.rocas.forEach(function (r) { r.vib = 1; });
            this.chispas(o.cont.x, o.cont.y, "roca", [0x2b8a3e, 0x868e96, 0x5c940d], 12, { vel: 220, grav: 420, vida: 1, s: 0.8, giro: 5 });
            sonar("corteza");
        }
        if (o.tipo === "oso") {
            this.tweens.add({ targets: o.cara, alpha: 0, duration: 200 });
            this.tweens.add({ targets: o.caraFeliz, alpha: 1, duration: 200 });
            o.salto = 1;
            sonar("jeje");
        } else if (o.tipo === "bolsa") {
            this.deshacerBolsa(o);
        }
        this.pantallaTexto(o.nombre, suave ? "#ffc9de" : "#b2f2bb");
        sonar("brillo");
        emitir("descubierto", { id: o.id, clase: o.clase, nombre: o.nombre, frase: o.frase, demo: o.demo, bolsa: o.tipo === "bolsa" });
        void L;
    };

    // ------------------------------------------------------------------ soltar en un contenedor

    P.soltarEn = function (o, destino) {
        var self = this;
        if (o.estado === "dentro" || o.clasificando) return;
        var res = R.clasificar(o.id, destino, S.objetos);
        o.clasificando = true;
        if (this.sel === o) this.sel = null;
        o.halo.alpha = 0;
        if (res.correcto) {
            this.cambiarEstado("feedback_correcto");
            var nuevo = o.demo ? false : R.registrar(this.prog, o.uid, true);
            if (!o.demo) this.hechosId[o.id] = true;
            var info = { id: o.id, clase: o.clase, nombre: o.nombre, frase: o.frase, demo: o.demo, bolsa: o.tipo === "bolsa", n: this.prog ? this.prog.n : 0, total: this.prog ? this.prog.total : 0, nuevo: nuevo };
            info.quedan = this.prog ? this.prog.total - this.prog.n : 0;
            var anim = (destino === "suave" ? this.entrarTobogan(o) : this.entrarTrampilla(o)).then(function () {
                o.estado = "dentro";
                o.clasificando = false;
                if (!o.demo) self.clasificados.push({ id: o.id, clase: o.clase, obj: o.lugar ? o : null, lugar: o.lugar || null });
                self.alTerminarFeedback(info);
            });
            info.anim = anim;
            this.celebrarAcierto(destino);
            emitir("correcto", info);
            return anim;
        }
        this.cambiarEstado("feedback_incorrecto");
        this.errores++;
        var inf = { id: o.id, clase: o.clase, destino: destino, errores: this.errores, bolsa: o.tipo === "bolsa", demo: o.demo };
        emitir("incorrecto", inf);
        return (destino === "suave" ? this.reboteTobogan(o) : this.reboteTrampilla(o)).then(function () {
            o.clasificando = false;
            if (self.estado === "feedback_incorrecto") self.cambiarEstado("clasificacion");
            if (self.errores >= (Number(S.juego.errorPistaTras) || 2) && self.ayudaAuto) self.pista(o.clase);
        });
    };

    P.alTerminarFeedback = function (info) {
        var mec = mecanica();
        this.pista(null);
        if (info.demo) { this.cambiarEstado("demo"); return; }
        this.pantallaTexto("", null);
        this.indicador(null);
        if (R.completo(this.prog)) { this.cambiarEstado("completado"); emitir("completo", { nivel: S.nivel }); return; }
        if (mec === "cinta") this.amb.cintaObj += Number(S.juego.subeCinta) || 8;
        if (mec === "cinta" || mec === "monton") this.cambiarEstado("clasificacion");
        else this.cambiarEstado("presentacion");
    };

    /** El laboratorio celebra: el cristal se enciende, las luces del arco giran, estrellas. */
    P.celebrarAcierto = function (destino) {
        var L = this.L;
        this.amb.cristal = 1;
        this.amb.maquina = 1;
        this.amb.luzObj = 1;
        this.amb.act = 1;
        this.estrellas(L.cristal.x, L.cristal.y, 8, destino === "suave" ? [0xffc9de, 0xffd43b, 0xffffff] : [0xb2f2bb, 0xffd43b, 0xffffff]);
        this.chispas(L.cristal.x, L.cristal.y, "chispa", [0xffffff, 0xd0bfff], 6, { vel: 160, vida: 0.8, s: 0.8, add: true });
        sonar("acierto");
    };

    // ------------------------------------------------------------------ animaciones de los contenedores

    /** Entra al tobogán: boca → rampa → cojín (rebota) → salta a su lugar (el oso a su camita). */
    P.entrarTobogan = function (o) {
        var self = this, c = this.cSuave;
        var b = this.boca("suave");
        c.glowFijo = 1;
        o.cont.setDepth(32);
        sonar("fuushBoing");
        return this.animar({ targets: o.cont, x: b.x, y: b.y - 50, duration: 260, ease: "Sine.Out" })
            .then(function () { return self.tamano(o, 0.32, 1); })
            .then(function () { return self.animar({ targets: o.cont, y: b.y + 10, duration: 260, ease: "Sine.In" }); })
            .then(function () {
                // por la rampa (encima del tobogán)
                o.cont.setDepth(41);
                var prog = { t: 0 };
                o.sombra.alpha = 0;
                return self.animar({
                    targets: prog, t: 1, duration: 900, ease: "Sine.In",
                    onUpdate: function () {
                        var p = self.puntoTobogan(prog.t);
                        o.cont.setPosition(p.x, p.y - 18);
                        o.cont.rotation = -0.5 + prog.t * 0.3;
                        if (Math.random() < 0.4) self.chispas(p.x, p.y - 10, "pelusa", [0xffffff, 0xffdeeb], 1, { vel: 30, vida: 0.8, s: 0.4 });
                    }
                });
            })
            .then(function () {
                var p = self.puntoTobogan("cojin");
                o.cont.rotation = 0;
                sonar("puff");
                self.chispas(p.x, p.y - 10, "pelusa", [0xffffff, 0xffdeeb, 0xfcc2d7], 10, { vel: 120, sube: 40, vida: 1.2, s: 0.7 });
                self.estrellas(p.x, p.y - 20, 6);
                o.squash = 0.25;
                return self.animar({ targets: o.cont, x: p.x, y: p.y - 22, duration: 220, ease: "Sine.Out" });
            })
            .then(function () {
                var p = self.puntoTobogan("cojin");
                return self.animar({ targets: o.cont, y: p.y - 60, duration: 240, ease: "Sine.Out", yoyo: true });
            })
            .then(function () {
                // a su lugar: el oso a la camita; lo demás, en la nube a su lado
                var lugar;
                if (o.tipo === "oso") lugar = "cama";
                else {
                    var n = self.montonSuave++;
                    var T = D.TOBOGAN;
                    lugar = { x: T.cojin.x + 6 + (n % 4) * 26 - 30, y: T.cojin.y - 16 - Math.floor(n / 4) * 18 };
                    if (o.demo) lugar = { x: T.cojin.x + 40, y: T.cojin.y - 20 };
                }
                var dst = self.puntoTobogan(lugar);
                var desde = { x: o.cont.x, y: o.cont.y };
                var k = { t: 0 };
                sonar("elige");
                return self.animar({
                    targets: k, t: 1, duration: 520, ease: "Sine.InOut",
                    onUpdate: function () {
                        o.cont.x = lerp(desde.x, dst.x, k.t);
                        o.cont.y = lerp(desde.y, dst.y - 16, k.t) - Math.sin(k.t * Math.PI) * 70;
                    }
                }).then(function () {
                    o.lugar = lugar;
                    o.cont.setDepth(o.tipo === "oso" ? 26 : 25);
                    self.tamano(o, o.tipo === "oso" ? 0.3 : 0.26, 300);
                    if (o.tipo === "bolsa") self.abrirBolsa(o);
                    o.squash = 0.2;
                    sonar("puff");
                    self.chispas(dst.x, dst.y - 20, "estrella", [0xffd43b, 0xffffff, 0xffc9de], 6, { vel: 110, vida: 1, s: 0.6, giro: 4 });
                    c.glowFijo = 0;
                    c.salto = 1;
                    return sleep(250);
                });
            });
    };

    /** Al terminar de frotarla, la bolsa se deshace en un ¡puf! y queda solo el objeto que tenía adentro. */
    P.deshacerBolsa = function (o) {
        var self = this;
        o.abierta = true;
        o.radio = { x: 104, y: 104 };
        var k = kz(o.contenido.texture.key);
        this.tweens.add({ targets: o.cuerpo, alpha: 0, scaleX: o.cuerpo.scaleX * 1.5, scaleY: o.cuerpo.scaleY * 1.5, duration: 380, ease: "Sine.Out" });
        o.bultos.forEach(function (b) { self.tweens.add({ targets: b, alpha: 0, duration: 200 }); });
        if (o.nubeIn) this.tweens.add({ targets: o.nubeIn, alpha: 0, duration: 300 });
        o.contenido.alpha = 1;
        o.contenido.y = -4;
        this.tweens.add({ targets: o.contenido, scale: { from: 0.75 / k, to: 1 / k }, duration: 520, ease: "Back.Out" });
        var x = o.cont.x, y = o.cont.y;
        this.chispas(x, y, "confeti", [0x74c0fc, 0x339af0, 0xa5d8ff, 0xffffff], 22, { vel: 300, grav: 380, vida: 1.2, s: 0.8, giro: 10, disp: 60 });
        this.chispas(x, y, "chispa", [0xffffff, 0xffd43b], 12, { vel: 220, vida: 0.9, s: 0.8, add: true, disp: 40 });
        this.chispas(x, y, "nubecita", [0xffffff, 0xe7f5ff], 8, { vel: 160, vida: 1, s: 1, disp: 50 });
        sonar("pagina");
        sonar("ding");
    };

    /** La bolsa se abre en su lugar y muestra lo que tenía (el contenido queda a la vista). */
    P.abrirBolsa = function (o) {
        var self = this;
        if (o.abierta) return;
        this.tweens.add({ targets: o.cuerpo, alpha: 0, scaleY: o.cuerpo.scaleY * 0.6, duration: 380 });
        o.bultos.forEach(function (b) { self.tweens.add({ targets: b, alpha: 0, duration: 200 }); });
        if (o.nubeIn) this.tweens.add({ targets: o.nubeIn, alpha: 0, duration: 300 });
        o.contenido.setScale(0.2 / kz(o.contenido.texture.key));
        this.tweens.add({ targets: o.contenido, alpha: 1, scale: 1 / kz(o.contenido.texture.key), duration: 420, ease: "Back.Out" });
        this.chispas(o.cont.x, o.cont.y, "chispa", [0xffffff, 0xffd43b], 6, { vel: 120, vida: 0.7, s: 0.6, add: true });
    };

    /** Entra a la trampilla: la tapa se abre, cae adentro raspando y la trampilla tiembla. */
    P.entrarTrampilla = function (o) {
        var self = this, c = this.cAspero;
        var b = this.boca("aspero");
        c.abreObj = 1;
        c.glowFijo = 1;
        sonar("madera");
        return this.animar({ targets: o.cont, x: b.x, y: b.y - 60, duration: 260, ease: "Sine.Out" })
            .then(function () { return self.tamano(o, 0.36, 160); })
            .then(function () {
                o.cont.setDepth(23);
                o.sombra.alpha = 0;
                sonar("corteza");
                return self.animar({ targets: o.cont, y: b.y + 70, duration: 420, ease: "Sine.In" });
            })
            .then(function () {
                c.vib = 1;
                sonar("piedra");
                self.chispas(b.x, b.y, "roca", [0x2b8a3e, 0x868e96, 0x5c940d, 0x8d6340], 12, { vel: 200, ang: -Math.PI / 2, abre: 1.6, grav: 520, vida: 1, s: 0.8, giro: 6 });
                self.estrellas(b.x, b.y - 30, 6, [0xb2f2bb, 0xffd43b, 0xffffff]);
                if (o.tipo === "bolsa" && !o.abierta) {
                    // la bolsa se asoma un momento y muestra lo que tenía
                    o.cont.setDepth(27);
                    o.cont.y = b.y - 10;
                    self.abrirBolsa(o);
                    return self.animar({ targets: o.cont, y: b.y - 70, duration: 380, ease: "Back.Out" })
                        .then(function () { return sleep(650); })
                        .then(function () { o.cont.setDepth(23); return self.animar({ targets: o.cont, y: b.y + 80, duration: 320, ease: "Sine.In" }); });
                }
                return sleep(120);
            })
            .then(function () {
                o.cont.setVisible(false);
                c.abreObj = 0;
                c.glowFijo = 0;
                sonar("encaje");
                return sleep(260);
            });
    };

    /** Error en la trampilla: se abre un poco, el objeto entra unos centímetros y rebota de vuelta. */
    P.reboteTrampilla = function (o) {
        var self = this, c = this.cAspero, L = this.L;
        var b = this.boca("aspero");
        c.abreObj = 0.45;
        return this.animar({ targets: o.cont, x: b.x, y: b.y - 40, duration: 220, ease: "Sine.Out" })
            .then(function () { o.cont.setDepth(23); return self.animar({ targets: o.cont, y: b.y + 14, duration: 200, ease: "Sine.In" }); })
            .then(function () {
                c.vib = 1;
                c.abreObj = 1;
                sonar("rebote");
                sonar("fuushBoing");
                o.cont.setDepth(50);
                o.squash = 0.3;
                o.rot = 1;
                self.chispas(b.x, b.y - 10, "estrella", [0xffd43b, 0xffffff], 6, { vel: 160, vida: 0.8, s: 0.6, giro: 6 });
                return self.volarComico(o);
            })
            .then(function () { c.abreObj = 0; void L; });
    };

    /** Error en el tobogán: lo áspero no se desliza; el tobogán estornuda una nube y lo devuelve. */
    P.reboteTobogan = function (o) {
        var self = this, c = this.cSuave;
        var b = this.boca("suave");
        return this.animar({ targets: o.cont, x: b.x, y: b.y - 40, duration: 220, ease: "Sine.Out" })
            .then(function () { o.cont.setDepth(32); return self.animar({ targets: o.cont, y: b.y + 8, duration: 200, ease: "Sine.In" }); })
            .then(function () {
                c.salto = 1.5;
                sonar("puff");
                sonar("rebote");
                o.cont.setDepth(50);
                o.vib = 1;
                o.rot = -1;
                self.chispas(b.x, b.y, "nubecita", [0xffffff, 0xffdeeb], 7, { vel: 180, ang: -Math.PI / 2, abre: 2, vida: 1, s: 0.9 });
                return self.volarComico(o);
            });
    };

    /** Vuelta cómica (rebote con giro) hasta su lugar; vuelve a estar disponible. */
    P.volarComico = function (o) {
        var self = this, L = this.L;
        var mec = mecanica();
        var h;
        if (mec === "monton") h = o.home || { x: L.obj.x, y: L.obj.y };
        else h = { x: L.obj.x, y: L.obj.y };
        var desde = { x: o.cont.x, y: o.cont.y };
        var k = { t: 0 };
        var sFin = mec === "monton" ? ESC_MONTON : this.escalaObj(o);
        this.tamano(o, sFin, 600);
        return this.animar({
            targets: k, t: 1, duration: 700, ease: "Sine.Out",
            onUpdate: function () {
                o.cont.x = lerp(desde.x, h.x, k.t);
                o.cont.y = lerp(desde.y, h.y, k.t) - Math.sin(k.t * Math.PI) * 150;
                o.cont.rotation = Math.sin(k.t * Math.PI) * 6.28 * (o.rot || 1) * (1 - k.t) * 0.5;
            }
        }).then(function () {
            o.cont.rotation = 0;
            o.sombra.alpha = 0.6;
            o.squash = 0.2;
            o.cont.setDepth(30);
            o.deCinta = false;
            o.home = h;
            o.estado = mec === "monton" ? "monton" : "escaner";
            sonar("tac");
            if (mec === "cinta") self.aLaCinta(o);
        });
    };

    // ------------------------------------------------------------------ la cinta trae un objeto (peluche y bolsas)

    /** Trae `o` por la cinta: entra por la izquierda, frena en la plataforma y baja al escáner. */
    P.traer = function (o) {
        var L = this.L, self = this;
        o.estado = "llegando";
        o.cont.setPosition(-90, L.cinta.sup - this.medioAlto(o) * 0.34);
        this.tamano(o, 0.34, 0);
        o.cont.setDepth(14);
        o.sombra.alpha = 0;
        this.amb.cintaObj = 140;
        sonar("robot");
        this.pantallaTexto("…", "#a5d8ff");
        var k = { x: -90 };
        return this.animar({ targets: k, x: L.cx, duration: 1700, ease: "Cubic.Out", onUpdate: function () { o.cont.x = k.x; } })
            .then(function () {
                self.amb.cintaObj = 26;
                sonar("ding");
                self.haz.alpha = 0;
                self.tweens.add({ targets: self.haz, alpha: 0.55, duration: 250, yoyo: true, hold: 500 });
                o.cont.setDepth(30);
                self.tamano(o, self.escalaObj(o), 700);
                return self.animar({ targets: o.cont, y: L.obj.y, duration: 700, ease: "Sine.InOut" });
            })
            .then(function () {
                o.sombra.alpha = 0.6;
                o.squash = 0.2;
                o.estado = "escaner";
                o.home = { x: L.obj.x, y: L.obj.y };
                sonar("tac");
                self.pantallaTexto(o.tipo === "bolsa" ? "¿?" : "¿" + o.nombre + "?", "#ffe066");
            });
    };

    // ------------------------------------------------------------------ cinta veloz (nivel 3)

    /** Separación mínima entre objetos de la cinta (mundo): nunca quedan encimados. */
    var ESPACIO_CINTA = 210;

    /** Hay sitio en la cinta en x (ningún otro objeto a menos de ESPACIO_CINTA). */
    P.libreEnCinta = function (x, salvo) {
        return !this.objs.some(function (q) {
            if (q === salvo) return false;
            // el que vuelve volando ya tiene su hueco reservado
            var qx = q.estado === "volviendo" && q.destCinta != null ? q.destCinta : q.cont.x;
            return (q.estado === "cinta" || q.estado === "volviendo") && Math.abs(qx - x) < ESPACIO_CINTA * 0.85;
        });
    };

    /** Un objeto pasa a la fila de espera: vuelve a entrar por la izquierda cuando haya sitio. */
    P.aEsperaCinta = function (o) {
        o.estado = "espera";
        o.cont.setVisible(false);
        o.halo.alpha = 0;
        if (this.esperaCinta.indexOf(o) < 0) this.esperaCinta.push(o);
    };

    /** Devuelve a la cinta un objeto que se soltó fuera: cae donde haya sitio o espera su turno. */
    P.aLaCinta = function (o) {
        var L = this.L, self = this;
        o.deCinta = true;
        var x = clamp(o.cont.x, 80, L.W - 80);
        var hallado = null;
        for (var i = 0; i < 12 && hallado == null; i++) {
            var cand = [x - i * 60, x + i * 60];
            for (var k = 0; k < 2; k++) if (cand[k] > 40 && cand[k] < L.W - 120 && this.libreEnCinta(cand[k], o)) { hallado = cand[k]; break; }
        }
        this.tamano(o, 0.36, 250);
        if (hallado == null) {
            // no hay sitio: sube a la cinta por la izquierda en su turno
            o.estado = "volviendo";
            o.destCinta = -9999;
            this.tweens.add({ targets: o.cont, y: L.cinta.sup - 140, alpha: 0, duration: 300, onComplete: function () { o.cont.alpha = 1; self.aEsperaCinta(o); } });
            return;
        }
        o.estado = "volviendo";
        o.destCinta = hallado;
        this.tweens.add({ targets: o.cont, x: hallado, y: L.cinta.sup - this.medioAlto(o) * 0.36, duration: 380, ease: "Sine.Out", onComplete: function () { if (o.estado === "volviendo") { o.estado = "cinta"; o.cont.x = o.destCinta; o.destCinta = null; o.cont.setDepth(14); o.sombra.alpha = 0; } } });
    };

    P.actualizarCinta = function (dt) {
        if (mecanica() !== "cinta" || !this.cintaActiva) return;
        var L = this.L, self = this;
        var v = this.amb.cinta;
        this.objs.forEach(function (o) { if (o.estado === "volviendo" && o.destCinta > -9000) o.destCinta += v * dt; });
        var enCinta = this.objs.filter(function (o) { return o.estado === "cinta"; });
        enCinta.forEach(function (o) {
            o.cont.x += v * dt;
            o.cont.y = L.cinta.sup - self.medioAlto(o) * o.s + Math.sin(self.t * 9 + o.cont.x * 0.05) * 1.2;
            if (o.cont.x > L.W + 70) {
                // se pasó: espera en la fila y vuelve a entrar por la izquierda
                self.aEsperaCinta(o);
                if (!o.escapo) { o.escapo = true; emitir("escapa", { id: o.id }); }
            }
        });
        // entrada por la izquierda: primero los que se pasaron (en orden), luego los nuevos
        var entrada = -90;
        var hayHueco = this.libreEnCinta(entrada) && !this.objs.some(function (q) { return q.estado === "cinta" && q.cont.x < entrada + ESPACIO_CINTA; });
        if (!hayHueco || this.t < this.proximoCinta) return;
        var o = null;
        while (this.esperaCinta.length && !o) {
            var q = this.esperaCinta.shift();
            if (q.estado === "espera" && this.objs.indexOf(q) >= 0) o = q;
        }
        if (!o) {
            // (lo que ya descansa en el tobogán desde otro nivel no cuenta: es otro objeto)
            var pendientes = this.colaCinta.filter(function (id) { return !self.hechosId[id] && !self.objs.some(function (q2) { return q2.id === id && q2.estado !== "dentro"; }); });
            if (!pendientes.length) return;
            o = this.crearObjeto(pendientes[0]);
        }
        o.estado = "cinta";
        o.deCinta = true;
        o.sombra.alpha = 0;
        o.cont.setVisible(true);
        o.cont.alpha = 1;
        o.cont.rotation = 0;
        this.tamano(o, 0.36, 0);
        o.cont.setPosition(entrada, L.cinta.sup - this.medioAlto(o) * 0.36).setDepth(14);
        this.proximoCinta = this.t + 0.4;
    };

    // ------------------------------------------------------------------ montón (nivel 4)

    P.posicionesMonton = function (n) {
        var L = this.L, cx = L.obj.x;
        // dos filas: arriba hasta 5, abajo el resto, centradas
        var arriba = Math.min(5, Math.ceil(n / 2) + (n > 6 ? 1 : 0)), abajo = n - arriba;
        var res = [];
        for (var i = 0; i < arriba; i++) res.push({ x: cx + (i - (arriba - 1) / 2) * 118, y: 364 });
        for (var j = 0; j < abajo; j++) res.push({ x: cx + (j - (abajo - 1) / 2) * 118, y: 452 });
        return res;
    };

    // ------------------------------------------------------------------ niveles

    P.limpiarNivel = function () {
        var self = this;
        this.objs.slice().forEach(function (o) {
            if (o.estado === "dentro" && o.lugar) return;
            self.destruirObjeto(o);
        });
        this.actual = null;
        this.sel = null;
        this.puntero = null;
        this.cintaActiva = false;
        this.errores = 0;
        this.ponerCerca(null);
        this.pista(null);
        this.indicador(null);
        this.pantallaTexto("", null);
        this.tweens.add({ targets: this.nubeDesc, alpha: 0, duration: 300 });
    };

    P.cargarNivel = function (n) {
        var self = this;
        ponerNivel(n);
        this.cambiarEstado("presentacion");
        this.limpiarNivel();
        this.ronda = this.rondaNueva(n);
        this.prog = R.crearProgreso(this.ronda.length);
        this.indiceRonda = 0;
        this.hechosId = {};
        // las luces parpadean como si la máquina cambiara de programa
        this.amb.luzObj = 0.2;
        sonar("robot");
        return sleep(350).then(function () { self.amb.luzObj = 1; self.amb.act = 1; return sleep(300); });
    };

    /** Ronda al azar del nivel, distinta de la de la última partida (se recuerda en este navegador). */
    P.rondaNueva = function (n) {
        var clave = "pednia-clasificador-ronda-" + n, antes = "";
        try { antes = global.localStorage.getItem(clave) || ""; } catch (e) { /* sin almacenamiento */ }
        var ronda = R.armarRonda(S.reto, S.objetos);
        for (var i = 0; i < 8 && ronda.join(",") === antes && ronda.length > 1; i++) ronda = R.armarRonda(S.reto, S.objetos);
        try { global.localStorage.setItem(clave, ronda.join(",")); } catch (e) { /* sin almacenamiento */ }
        return ronda;
    };

    /** Arranca el nivel: trae el primer objeto, arranca la cinta o deja caer el montón. */
    P.iniciarNivel = function () {
        var mec = mecanica(), L = this.L, self = this;
        if (mec === "cinta") {
            this.colaCinta = this.ronda.slice();
            this.esperaCinta = [];
            this.cintaActiva = true;
            this.amb.cintaObj = Number(S.juego.velocidadCinta) || 62;
            this.proximoCinta = this.t;
            this.cambiarEstado("clasificacion");
            return sleep(1600);
        }
        if (mec === "monton") {
            var pos = this.posicionesMonton(this.ronda.length);
            this.amb.cintaObj = 160;
            sonar("robot");
            var tareas = this.ronda.map(function (id, i) {
                var o = self.crearObjeto(id);
                o.home = pos[i];
                o.homeI = i;
                o.cont.setPosition(-80, L.cinta.sup - 40).setDepth(14);
                self.tamano(o, 0.34, 0);
                o.sombra.alpha = 0;
                o.estado = "llegando";
                return sleep(i * 260).then(function () {
                    return self.animar({ targets: o.cont, x: L.cx + (i - 2.5) * 30, duration: 700, ease: "Sine.In" });
                }).then(function () {
                    var desde = { x: o.cont.x, y: o.cont.y }, k = { t: 0 };
                    o.cont.setDepth(30 + i);
                    self.tamano(o, ESC_MONTON, 500);
                    return self.animar({
                        targets: k, t: 1, duration: 620, ease: "Sine.In",
                        onUpdate: function () {
                            o.cont.x = lerp(desde.x, o.home.x, k.t);
                            o.cont.y = lerp(desde.y, o.home.y, k.t) - Math.sin(k.t * Math.PI) * 90;
                            o.cont.rotation = (1 - k.t) * (i % 2 ? 2 : -2);
                        }
                    });
                }).then(function () {
                    o.cont.rotation = 0;
                    o.sombra.alpha = 0.6;
                    o.squash = 0.25;
                    o.estado = "monton";
                    sonar("tac");
                    self.chispas(o.home.x, o.home.y + 40, "pelusa", [0xe5dbff, 0xffffff], 3, { vel: 60, vida: 0.7, s: 0.5 });
                });
            });
            return Promise.all(tareas).then(function () { self.amb.cintaObj = 26; self.cambiarEstado("clasificacion"); });
        }
        return this.siguiente();
    };

    /** Peluche y bolsas: trae el siguiente objeto de la ronda. Resuelve false si ya no quedan. */
    P.siguiente = function () {
        var self = this;
        if (this.indiceRonda >= this.ronda.length) return Promise.resolve(false);
        var id = this.ronda[this.indiceRonda++];
        var o = this.crearObjeto(id, { bolsa: mecanica() === "misterio" });
        var meta = mecanica() === "misterio" ? S.juego.exploracionBolsa : S.juego.exploracion;
        o.ex = R.crearExploracion(meta);
        this.actual = o;
        this.cambiarEstado("presentacion");
        this.tweens.add({ targets: this.nubeDesc, alpha: 0, duration: 300 });
        this.indicador(null);
        return this.traer(o).then(function () { return true; });
    };

    /** Después de presentar el objeto: a explorar (peluche y bolsas). */
    P.aExplorar = function () {
        if (mecanica() === "explorar" || mecanica() === "misterio") {
            if (this.actual && this.actual.explorado) this.cambiarEstado("clasificacion");
            else this.cambiarEstado("exploracion");
        } else this.cambiarEstado("clasificacion");
    };

    P.celebrarNivel = function () {
        var L = this.L;
        this.amb.fiesta = true;
        this.amb.luzObj = 1;
        this.confeti(L.cx, L.obj.y - 60, 46);
        this.estrellas(L.cx, L.obj.y - 80, 14);
        this.cSuave.salto = 1.5;
        this.cAspero.vib = 1;
        sonar("fanfarria");
        var self = this;
        return sleep(1500).then(function () { self.amb.fiesta = false; });
    };

    // ------------------------------------------------------------------ pistas y ayuda

    /** Ayuda visual: el objeto brilla (explorar), o el contenedor de `clase` se marca con un anillo. */
    P.pista = function (clase) {
        this.pistaClase = clase || null;
        if (!clase) { this.anillos.forEach(function (a) { a.alpha = 0; }); }
    };

    P.ayudaVisual = function () {
        var o = this.actual;
        if (this.estado === "exploracion" && o) {
            o.brillo = 1;
            this.cepillos.forEach(function (c) { c.vel = Math.max(c.vel, 4); c.contacto = 0.6; });
        } else if (this.estado === "clasificacion") {
            this.cSuave.cerca = 0.5; this.cAspero.cerca = 0.5;
            var self = this;
            setTimeout(function () { if (!self.cerca) { self.cSuave.cerca = 0; self.cAspero.cerca = 0; } }, 900);
            if (o && o.estado === "escaner") o.brillo = 1;
        }
    };

    // ------------------------------------------------------------------ actualización por cuadro

    P.update = function (time, deltaMs) {
        if (this.pausado) return;
        var dt = Math.min(0.05, deltaMs / 1000);
        this.t += dt;
        var a = this.amb, L = this.L, self = this, t = this.t;
        a.act = Math.max(0, a.act - dt * 0.35);
        a.tono = lerp(a.tono, a.act > 0.05 ? a.tonoObj : 0, 1 - Math.exp(-dt * 2));
        a.luz = lerp(a.luz, a.luzObj, 1 - Math.exp(-dt * 3));
        a.cinta = lerp(a.cinta, a.cintaObj, 1 - Math.exp(-dt * 2.5));
        a.cristal = Math.max(0, a.cristal - dt * 0.6);
        a.maquina = Math.max(0, a.maquina - dt * 0.5);
        a.hue = (a.hue + dt * 0.25) % 1;

        // cinta
        this.banda.tilePositionX -= a.cinta * dt;
        this.rodillosCinta.forEach(function (r) { r.rotation += a.cinta * dt / 22; });
        var nLuces = this.lucesCinta.length;
        this.lucesCinta.forEach(function (l, i) {
            var on = (Math.floor(t * (2 + a.cinta / 30)) - i) % 4 === 0;
            l.setTint(a.fiesta ? Phaser.Display.Color.HSVToRGB((i / nLuces + a.hue) % 1, 0.6, 1).color : on ? 0xffd43b : 0x9775fa);
            l.alpha = on ? 1 : 0.4;
        });
        this.actualizarCinta(dt);

        // lámparas: cálidas y rosadas al acariciar algo suave, verdosas con lo áspero
        var col = a.tono > 0 ? mezclar(0xfff3bf, 0xff8cc6, a.tono) : mezclar(0xfff3bf, 0x8ce99a, -a.tono);
        this.lamparas.forEach(function (l, i) {
            var c = a.fiesta ? Phaser.Display.Color.HSVToRGB((i * 0.17 + a.hue * 2) % 1, 0.5, 1).color : col;
            l.halo.setTint(c);
            l.halo.alpha = 0.25 + a.luz * 0.35 + a.act * 0.25 + Math.sin(t * 2 + l.f) * 0.04;
        });
        var g = this.capaLuz;
        g.clear();
        if (a.act > 0.02 || a.fiesta) {
            g.fillStyle(a.fiesta ? Phaser.Display.Color.HSVToRGB(a.hue, 0.35, 1).color : col, (a.fiesta ? 0.12 : 0.1) * Math.max(a.act, a.fiesta ? 1 : 0));
            g.fillRect(0, 30, L.W, L.piso - 30);
        }
        // lámparas colgantes
        this.lamparas.forEach(function (l) {
            g.lineStyle(3, 0x4c2fa8, 1); g.lineBetween(l.x, 30, l.x, 44);
            g.fillStyle(0x7950f2, 1); g.fillTriangle(l.x - 22, 60, l.x + 22, 60, l.x, 40);
            g.fillStyle(col, 0.9); g.fillEllipse(l.x, 61, 34, 9);
        });

        // tubos y burbujas
        this.dibujarTubos();
        this.burbujas.forEach(function (b) {
            b.y -= (30 + a.act * 140 + (a.fiesta ? 120 : 0)) * b.v * dt;
            if (b.y < 246) b.y = 480;
            b.im.setPosition(L.tubos[b.tubo] + Math.sin(t * 3 + b.f) * 6, b.y);
            b.im.setTint(a.tono > 0.2 ? 0xffdeeb : a.tono < -0.2 ? 0xd3f9d8 : 0xffffff);
        });
        // engranajes
        var giro = (0.3 + a.act * 3 + a.maquina * 4 + (a.fiesta ? 4 : 0)) * dt;
        this.engranajes[0].rotation += giro; this.engranajes[1].rotation -= giro * 1.3;
        this.engranajes[2].rotation -= giro; this.engranajes[3].rotation += giro * 1.3;
        // nubes junto al tobogán y rocas junto a la trampilla
        var cs = this.cSuave, ca = this.cAspero;
        this.nubes.forEach(function (n, i) {
            var bx = cs.x - 160 + i * 100, by = cs.y - 150 - (i % 2) * 26;
            n.im.setPosition(bx + Math.sin(t * 0.7 + n.f) * 14, by + Math.sin(t * 1.1 + n.f) * 8 - cs.cerca * 12);
            n.im.alpha = 0.75 + cs.cerca * 0.25;
        });
        this.rocas.forEach(function (r, i) {
            r.vib = Math.max(0, r.vib - dt * 1.5);
            var bx = ca.x - 140 + i * 94, by = ca.y - 140 + (i % 2) * 18;
            r.im.setPosition(bx + (Math.random() - 0.5) * 8 * (r.vib + ca.cerca * 0.6 + (a.tono < -0.3 ? 0.3 : 0)), by + (Math.random() - 0.5) * 6 * (r.vib + ca.cerca * 0.6));
            r.im.rotation = Math.sin(t * 0.5 + r.f) * 0.2;
        });

        // escáner: cristal, luces del arco, rodillos, haz
        var activo = this.estado === "exploracion" || (this.actual && this.puntero && this.puntero.modo === "caricia");
        this.haloCristal.alpha = 0.15 + a.cristal * 0.85 + (a.fiesta ? 0.5 : 0);
        this.escalar(this.haloCristal, 0.8 + a.cristal * 0.8);
        this.cristal.setTint(a.cristal > 0.1 || a.fiesta ? 0xffffff : 0xe5dbff);
        var avance = this.actual && this.actual.ex ? R.avance(this.actual.ex) : 0;
        var encendidas = Math.round(avance * this.lucesArco.length);
        this.lucesArco.forEach(function (l, i) {
            var on = a.fiesta || a.maquina > 0.2 ? (Math.floor(t * 8) + i) % 3 === 0 : i < encendidas;
            l.setTint(on ? (a.tono >= 0 ? 0xff8cc6 : 0x69db7c) : 0x5f3dc4);
            if (a.fiesta || a.maquina > 0.2) l.setTint(Phaser.Display.Color.HSVToRGB((i / 7 + a.hue) % 1, 0.6, 1).color);
            l.alpha = on ? 1 : 0.45;
            self.escalar(l, on ? 0.9 + Math.sin(t * 6 + i) * 0.1 : 0.6);
        });
        var vRod = 0.4 + a.act * 6 + (activo ? 1 : 0);
        this.rodillos[0].rotation += vRod * dt;
        this.rodillos[1].rotation -= vRod * dt;

        // cepillos
        var o = this.actual;
        this.cepillos.forEach(function (c, i) {
            var contacto = false;
            if (o && o.estado === "escaner" && self.estado === "exploracion") {
                var rx = (o.radio ? o.radio.x : 100) * o.s;
                var borde = o.cont.x + c.lado * rx * 0.86;
                if ((c.lado < 0 && borde < c.im.x + 40) || (c.lado > 0 && borde > c.im.x - 40)) contacto = true;
            }
            if (contacto && o) {
                c.vel = Math.min(10, c.vel + dt * 26);
                c.contacto = 1;
                if (o.ex && R.cepillar(o.ex, dt)) self.descubrir(o);
                self.avisarExplora(o, "cepillo");
                // el cepillo peina el borde del objeto
                var px = c.im.x - c.lado * 36, py = o.cont.y + Math.sin(t * 14) * 30;
                self.reaccionar(o, px, py, 0, -c.lado * 10 * (Math.sin(t * 20) > 0 ? 1 : -1) - 4, "cepillo");
                if (Math.random() < dt * 14) self.chispas(px, py, o.clase === "suave" ? "pelusa" : "roca", o.clase === "suave" ? [0xffdeeb, 0xffffff, 0xe599f7] : [0x868e96, 0x5c940d], 1, { vel: 90, ang: c.lado < 0 ? Math.PI : 0, abre: 1.5, vida: 0.8, s: 0.5, grav: o.clase === "suave" ? -20 : 300 });
            }
            c.vel = lerp(c.vel, 0.4, 1 - Math.exp(-dt * 1.2));
            c.giro += c.vel * dt * c.lado * -1;
            c.im.rotation = c.giro;
            c.contacto = Math.max(0, c.contacto - dt * 2);
            c.halo.alpha = c.contacto * 0.8;
            c.halo.setTint(a.tono < -0.2 ? 0x8ce99a : 0xffc9de);
            void i;
        });

        // panel sensorial
        var ind = this.indic;
        ind.v = lerp(ind.v, ind.obj, 1 - Math.exp(-dt * 5));
        this.icoSuave.alpha = 0.35 + ind.suave * 0.65;
        this.icoAspero.alpha = 0.35 + ind.aspero * 0.65;
        this.haloSuave.alpha = ind.suave * (0.6 + Math.sin(t * 5) * 0.2);
        this.haloAspero.alpha = ind.aspero * (0.6 + Math.sin(t * 5) * 0.2);
        var ag = this.aguja, pcx = L.panel.x, pcy = L.panel.y + 22;
        ag.clear();
        var angA = -Math.PI / 2 + ind.v * 1.05 + (ind.obj === 0 ? Math.sin(t * 2) * 0.15 * (a.act + 0.2) : 0);
        ag.lineStyle(5, 0xffffff, 1);
        ag.lineBetween(pcx, pcy, pcx + Math.cos(angA) * 30, pcy + Math.sin(angA) * 30);
        ag.fillStyle(0xffd43b, 1); ag.fillCircle(pcx, pcy, 6);

        // contenedores
        [cs, ca].forEach(function (c) {
            var obj = 1 + c.cerca * 0.07 + (c.salto > 0 ? Math.sin((1 - Math.min(1, c.salto)) * Math.PI * 3) * 0.04 * c.salto : 0);
            c.esc = lerp(c.esc, obj, 1 - Math.exp(-dt * 10));
            c.salto = Math.max(0, (c.salto || 0) - dt * 1.4);
            var pistaOn = self.pistaClase === c.id ? 1 : 0;
            c.pista = lerp(c.pista, pistaOn, 1 - Math.exp(-dt * 4));
            c.glow.alpha = Math.max(c.cerca * 0.75, (c.glowFijo || 0) * 0.8, c.pista * (0.45 + Math.sin(t * 5) * 0.25), a.fiesta ? 0.5 : 0);
            self.escalar(c.glow, 2 * (1 + Math.sin(t * 3) * 0.04 + c.cerca * 0.1));
        });
        cs.im.setScale(cs.s * cs.esc / kz("tobogan"));
        cs.labio.setScale(cs.s * cs.esc / kz("toboganLabio"));
        cs.im.y = cs.labio.y = cs.y + Math.sin(t * 1.4) * 2;
        ca.vib = Math.max(0, ca.vib - dt * 1.6);
        var jx = (Math.random() - 0.5) * 7 * (ca.vib + ca.cerca * 0.35);
        ca.im.setScale(ca.s * ca.esc / kz("trampilla"));
        ca.im.x = ca.x + jx;
        ca.abre = lerp(ca.abre, ca.abreObj, 1 - Math.exp(-dt * 9));
        ca.tapa.x = ca.x + D.TRAMPILLA.bisagra.x * ca.s * ca.esc + jx;
        ca.tapa.y = ca.y + (D.TRAMPILLA.bisagra.y + 6) * ca.s * ca.esc;
        ca.tapa.setScale(ca.s * ca.esc / kz("tapa"));
        ca.tapa.rotation = -ca.abre * 1.05 + (ca.vib > 0.1 ? Math.sin(t * 40) * 0.08 * ca.vib : 0);
        this.anillos[0].alpha = this.pistaClase === "suave" ? 0.6 + Math.sin(t * 6) * 0.35 : 0;
        this.anillos[1].alpha = this.pistaClase === "aspero" ? 0.6 + Math.sin(t * 6) * 0.35 : 0;
        this.anillos.forEach(function (an) { if (an.alpha > 0) self.escalar(an, 2 + Math.sin(t * 6) * 0.25); });

        // rayos de la insignia (cinemática final)
        if (this.giroRayos && this.rayos) this.rayos.forEach(function (ray, i) { ray.rotation += dt * 0.35; ray.alpha = 0.16 + Math.sin(t * 3 + i) * 0.08; });

        // objetos
        this.objs.forEach(function (ob) { self.actualizarObjeto(ob, dt); });

        // partículas
        for (var i = this.parts.length - 1; i >= 0; i--) {
            var p = this.parts[i];
            p.t += dt;
            if (p.t >= p.vida) { p.im.destroy(); this.parts.splice(i, 1); continue; }
            p.vy += p.g * dt;
            p.im.x += p.vx * dt; p.im.y += p.vy * dt;
            p.vx *= 1 - dt * 1.2;
            p.im.rotation += p.giro * dt;
            var f = p.t / p.vida;
            p.im.alpha = f < 0.7 ? 1 : 1 - (f - 0.7) / 0.3;
            if (p.crece) p.im.setScale(p.s0 * (1 + f * p.crece));
        }

        // ayuda por inactividad
        if (this.entradaOn && !this.puntero && !this.demoActiva && (this.estado === "exploracion" || this.estado === "clasificacion")) {
            this.tQuieto += dt;
            var limite = (Number(S.juego.ayudaMs) || 9000) / 1000;
            if (this.tQuieto > limite) {
                this.tQuieto = 0;
                this.ayudas++;
                if (this.ayudaAuto) this.ayudaVisual();
                emitir("ayuda", { estado: this.estado, mecanica: mecanica(), elegido: !!this.sel, veces: this.ayudas });
            }
        }
    };

    P.actualizarObjeto = function (o, dt) {
        var t = this.t;
        // tamaño, aplastado (blandito), vibración (rasposo), balanceo y salto
        o.squash = Math.max(0, o.squash - dt * 0.5);
        o.vib = Math.max(0, o.vib - dt * 2.2);
        o.wobV += -o.wob * dt * 40;
        o.wobV *= Math.exp(-dt * 5);
        o.wob += o.wobV * dt * 10;
        o.wob = clamp(o.wob, -0.35, 0.35);
        o.salto = Math.max(0, o.salto - dt * 1.6);
        var sq = Math.sin(t * 22) * o.squash;
        var flota = o.estado === "elegido" ? Math.sin(t * 5) * 0.04 : 0;
        o.cont.scaleX = o.s * (1 + sq * 0.6 + flota);
        o.cont.scaleY = o.s * (1 - sq + flota);
        if (!o.clasificando && o.estado !== "volando" && o.estado !== "cine" && o.estado !== "llegando") o.cont.rotation = o.wob + (o.vib > 0 ? Math.sin(t * 60) * 0.05 * o.vib : 0);
        o.halo.alpha = Math.max(o.estado === "elegido" ? 0.6 + Math.sin(t * 6) * 0.25 : 0, o.brillo * (0.5 + Math.sin(t * 8) * 0.3));
        o.brillo = Math.max(0, o.brillo - dt * 0.35);
        if (o.salto > 0 && o.estado === "escaner") o.cont.y = (o.home ? o.home.y : o.cont.y) - Math.sin((1 - o.salto) * Math.PI * 2) * 22 * o.salto;
        // pelaje: vuelve despacio a su sitio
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
        // la nube rosa del descubrimiento acompaña al objeto que está en el escáner
        if (o === this.actual && this.nubeDesc.alpha > 0.01 && (o.estado === "escaner" || o.estado === "mano" || o.estado === "elegido")) {
            this.nubeDesc.x = lerp(this.nubeDesc.x, o.cont.x, 1 - Math.exp(-dt * 6));
            this.nubeDesc.y = lerp(this.nubeDesc.y, o.cont.y - 6, 1 - Math.exp(-dt * 6));
        }
        if (o.tipo === "bolsa" && !o.abierta) {
            // al frotar, la tela se vuelve transparente y se va viendo lo que hay adentro
            var obj = o.revDemo ? 0.18 : o.ex ? R.avance(o.ex) : 0;
            o.rev = lerp(o.rev || 0, obj, 1 - Math.exp(-dt * 6));
            o.cuerpo.alpha = 1 - o.rev * 0.8;
            o.contenido.alpha = o.revDemo ? 0 : Math.min(0.9, o.rev * 1.1);
            o.contenido.setScale((0.6 + o.rev * 0.3) / kz(o.contenido.texture.key));
            if (o.nubeIn) o.nubeIn.alpha = o.clase === "suave" && !o.revDemo ? o.rev * 0.35 : 0;
            // lo que se ve es el objeto real: sin bultos dibujados encima
        }
    };

    // ------------------------------------------------------------------ la demo automática

    /** Gesto simulado: el dedo (`mano`) y la escena reciben el mismo recorrido. */
    P.gestoDemo = function (mano, puntos, msPorPunto, presiona) {
        var self = this;
        var i = 0;
        return new Promise(function (resolve) {
            var paso = function () {
                if (self.demoCancel || i >= puntos.length) { resolve(); return; }
                var p = puntos[i++];
                if (mano) mano(p.x, p.y, presiona ? "presiona" : "viaja");
                if (presiona && self.puntero && self.puntero.demo) self.mover(p.x, p.y, "demo", true);
                setTimeout(paso, msPorPunto);
            };
            paso();
        });
    };

    P.esperaDemo = function (ms) {
        var self = this;
        return new Promise(function (resolve) {
            var t0 = Date.now();
            var vigila = function () { if (self.demoCancel || Date.now() - t0 >= ms) resolve(); else setTimeout(vigila, 60); };
            vigila();
        });
    };

    /** Demo del nivel actual. En el nivel 1 se juega entera con la pluma (no con el peluche). */
    P.demo = function (mano) {
        var self = this, L = this.L;
        this.demoActiva = true;
        this.demoCancel = false;
        var mec = mecanica();
        var fin = function () {
            self.demoActiva = false;
            self.puntero = null;
            if (self.demoObj) { var o = self.demoObj; self.demoObj = null; if (o.estado !== "dentro") self.destruirObjeto(o); else self.tweens.add({ targets: o.cont, alpha: 0, duration: 400, onComplete: function () { self.destruirObjeto(o); } }); }
            self.pista(null);
            self.ponerCerca(null);
            self.indicador(null);
            self.pantallaTexto("", null);
            self.tweens.add({ targets: self.nubeDesc, alpha: 0, duration: 300 });
            if (self.actual && self.actual.demoTocado) {
                // lo que la demo tocó vuelve a empezar: la exploración la hace el niño
                var a = self.actual;
                a.demoTocado = false;
                a.revDemo = false;
                a.ex = R.crearExploracion(mecanica() === "misterio" ? S.juego.exploracionBolsa : S.juego.exploracion);
                a.pasoAviso = null;
                a.bultos && a.bultos.forEach(function (b) { b.alpha = 0; });
                if (a.nubeIn) a.nubeIn.alpha = 0;
            }
        };
        var tarea;
        if (mec === "explorar") tarea = this.demoPluma(mano);
        else if (mec === "misterio") tarea = this.demoFrotar(mano);
        else if (mec === "cinta") tarea = this.demoCinta(mano);
        else tarea = this.demoMonton(mano);
        return tarea.then(fin, function (e) { console.warn("[Clasificador] demo", e); fin(); });
        void L;
    };

    P.cancelarDemo = function () { this.demoCancel = true; };

    P.trazoCaricia = function (o, vueltas) {
        var pts = [];
        var cx = o.cont.x, cy = o.cont.y;
        for (var v = 0; v < vueltas; v++) {
            for (var k = 0; k <= 10; k++) pts.push({ x: cx - 50 + k * 10, y: cy - 40 + v * 18 + Math.sin(k * 0.6) * 6 });
            for (var j = 10; j >= 0; j--) pts.push({ x: cx - 50 + j * 10, y: cy - 30 + v * 18 + Math.sin(j * 0.6) * 6 });
        }
        return pts;
    };

    P.demoPluma = function (mano) {
        var self = this, L = this.L;
        var id = (S.cfg.demo && S.cfg.demo.objeto) || "pluma";
        var o = this.crearObjeto(id, { demo: true });
        o.ex = R.crearExploracion({ caricia: 600, cepillo: 1.2 });
        this.demoObj = o;
        this.actual = o;
        return this.traer(o).then(function () {
            if (self.demoCancel) return;
            self.cambiarEstado("exploracion");
            mano(o.cont.x, o.cont.y - 40, "aparece");
            return self.esperaDemo(400);
        }).then(function () {
            if (self.demoCancel) return;
            // acariciar
            self.bajar(o.cont.x - 50, o.cont.y - 40, "demo", true);
            return self.gestoDemo(mano, self.trazoCaricia(o, 1), 45, true);
        }).then(function () {
            if (self.demoCancel) return;
            // tirar hacia el cepillo derecho y luego al izquierdo
            var pts = [];
            for (var k = 0; k <= 12; k++) pts.push({ x: L.obj.x + 40 + k * 12, y: L.obj.y });
            for (var j = 0; j <= 24; j++) pts.push({ x: L.obj.x + 184 - j * 15, y: L.obj.y + Math.sin(j) * 4 });
            return self.gestoDemo(mano, pts, 55, true);
        }).then(function () {
            if (self.demoCancel) return;
            self.subir(o.cont.x, o.cont.y, "demo", true);
            if (!o.explorado) { o.ex.caricia = o.ex.metaCaricia; R.acariciar(o.ex, 1); self.descubrir(o); }
            return self.esperaDemo(1300);
        }).then(function () {
            if (self.demoCancel) return;
            // llevar al tobogán rosa
            self.bajar(o.cont.x, o.cont.y, "demo", true);
            mano(o.cont.x, o.cont.y, "presiona");
            var b = self.boca("suave"), pts = [];
            for (var k = 1; k <= 16; k++) pts.push({ x: lerp(o.cont.x, b.x, k / 16), y: lerp(o.cont.y, b.y + 20, k / 16) - Math.sin(k / 16 * Math.PI) * 50 });
            return self.gestoDemo(mano, pts, 55, true);
        }).then(function () {
            if (self.demoCancel) return;
            var b = self.boca("suave");
            self.subir(b.x, b.y + 20, "demo", true);
            mano(b.x + 60, b.y - 80, "viaja");
            return o.clasificando ? (o.estado === "dentro" ? null : self.esperarDentro(o)) : self.soltarEn(o, "suave");
        }).then(function () { return self.esperaDemo(500); });
    };

    P.esperarDentro = function (o) {
        var self = this;
        return new Promise(function (resolve) {
            var t0 = Date.now();
            var v = function () { if (self.demoCancel || o.estado === "dentro" || Date.now() - t0 > 6000) resolve(); else setTimeout(v, 80); };
            v();
        });
    };

    /** Bolsas: la mano frota la bolsa (se ve la reacción) sin descubrir lo que tiene. */
    P.demoFrotar = function (mano) {
        var self = this, o = this.actual;
        if (!o) return Promise.resolve();
        o.demoTocado = true;
        o.revDemo = true;
        mano(o.cont.x, o.cont.y, "aparece");
        var pts = this.trazoCaricia(o, 2);
        var i = 0;
        return this.esperaDemo(300).then(function () {
            return new Promise(function (resolve) {
                var paso = function () {
                    if (self.demoCancel || i >= pts.length) { resolve(); return; }
                    var p = pts[i], q = pts[Math.max(0, i - 1)];
                    i++;
                    mano(p.x, p.y, "presiona");
                    // solo la reacción visual, sin sumar exploración
                    var ex = o.ex; o.ex = null;
                    self.reaccionar(o, p.x, p.y, p.x - q.x, p.y - q.y, "caricia");
                    o.ex = ex;
                    setTimeout(paso, 50);
                };
                paso();
            });
        }).then(function () {
            if (self.demoCancel) return;
            var c = self.cepillos[1];
            mano(c.im.x, c.im.y, "viaja");
            c.vel = 6; c.contacto = 1;
            return self.esperaDemo(900);
        }).then(function () {
            if (self.demoCancel) return;
            var b1 = self.boca("suave"), b2 = self.boca("aspero");
            mano(b1.x, b1.y + 20, "viaja"); self.cSuave.cerca = 1;
            return self.esperaDemo(700).then(function () { self.cSuave.cerca = 0; mano(b2.x, b2.y + 20, "viaja"); self.cAspero.cerca = 1; self.cAspero.vib = 1; return self.esperaDemo(700); }).then(function () { self.cAspero.cerca = 0; });
        });
    };

    /** Cinta veloz: la mano sigue un objeto que pasa y hace el gesto de atraparlo (no lo clasifica). */
    P.demoCinta = function (mano) {
        var self = this, L = this.L;
        return this.esperaDemo(900).then(function () {
            var o = self.objs.filter(function (q) { return q.estado === "cinta" && q.cont.x > 60 && q.cont.x < L.W * 0.7; })[0];
            if (!o) return self.esperaDemo(400);
            var n = 0;
            return new Promise(function (resolve) {
                var paso = function () {
                    if (self.demoCancel || n++ > 22 || o.estado !== "cinta") { resolve(); return; }
                    mano(o.cont.x, o.cont.y, n > 14 ? "presiona" : "viaja");
                    if (n === 15) { o.brillo = 1; o.squash = 0.15; sonar("elige"); }
                    setTimeout(paso, 70);
                };
                paso();
            }).then(function () {
                if (self.demoCancel) return;
                var b1 = self.boca("suave"), b2 = self.boca("aspero");
                mano(b1.x, b1.y + 20, "viaja"); self.cSuave.cerca = 1;
                return self.esperaDemo(700).then(function () { self.cSuave.cerca = 0; mano(b2.x, b2.y + 20, "viaja"); self.cAspero.cerca = 1; return self.esperaDemo(700); }).then(function () { self.cAspero.cerca = 0; });
            });
        });
    };

    /** Montón: la mano toca un objeto (se siente) y muestra los dos contenedores. */
    P.demoMonton = function (mano) {
        var self = this;
        var o = this.objs.filter(function (q) { return q.estado === "monton"; })[0];
        if (!o) return Promise.resolve();
        mano(o.cont.x, o.cont.y, "aparece");
        return this.esperaDemo(500).then(function () {
            if (self.demoCancel) return;
            mano(o.cont.x, o.cont.y, "presiona");
            o.squash = 0.15; o.vib = o.clase === "aspero" ? 1 : 0; o.brillo = 1;
            sonar(o.clase === "suave" ? "fluff" : "rasp");
            return self.esperaDemo(700);
        }).then(function () {
            if (self.demoCancel) return;
            var b1 = self.boca("suave"), b2 = self.boca("aspero");
            mano(b1.x, b1.y + 20, "viaja"); self.cSuave.cerca = 1;
            return self.esperaDemo(700).then(function () { self.cSuave.cerca = 0; mano(b2.x, b2.y + 20, "viaja"); self.cAspero.cerca = 1; return self.esperaDemo(700); }).then(function () { self.cAspero.cerca = 0; });
        });
    };

    // ------------------------------------------------------------------ cinemática final

    /**
     * La máquina se enciende de verdad: el laboratorio se oscurece, los objetos clasificados salen de sus
     * contenedores y giran alrededor del escáner, el cristal los absorbe en un destello, sube la insignia de
     * especialista con rayos, la pantalla lo anuncia, todo llueve de vuelta a su lugar y el laboratorio celebra.
     */
    P.cinematica = function (textos) {
        var self = this, L = this.L, a = this.amb;
        textos = textos || {};
        this.entradaOn = false;
        this.cambiarEstado("completado");
        this.limpiarNivel();
        var cam = this.cameras.main;
        var centro = { x: L.cx, y: L.obj.y - 70 };
        var volando = [];
        // 1. el laboratorio se apaga y la máquina zumba
        sonar("robot");
        a.cintaObj = 220;
        return this.animar({ targets: this.velo, alpha: 0.55, duration: 700 })
            .then(function () {
                a.maquina = 1;
                a.act = 1;
                self.haz.alpha = 0.7;
                sonar("neon");
                return sleep(500);
            })
            .then(function () {
                // 2. los objetos salen de sus contenedores y giran alrededor del escáner
                var lista = self.clasificados.slice(-10);
                var bS = self.boca("suave"), bA = self.boca("aspero");
                lista.forEach(function (c, i) {
                    var o;
                    if (c.obj && c.obj.tipo === "oso") return; // el osito se queda en su camita
                    o = self.crearObjeto(c.id);
                    o.sombra.alpha = 0;
                    o.estado = "cine";
                    o.cont.setDepth(74);
                    var desde = c.clase === "suave" ? bS : bA;
                    o.cont.setPosition(desde.x, desde.y);
                    self.tamano(o, 0.1, 0);
                    volando.push({ o: o, i: i, n: lista.length });
                });
                if (self.clasificados.some(function (c) { return c.obj && c.obj.tipo === "oso"; })) {
                    var oso = self.clasificados.filter(function (c) { return c.obj && c.obj.tipo === "oso"; })[0].obj;
                    oso.salto = 0;
                    self.tweens.add({ targets: oso.cont, y: oso.cont.y - 26, duration: 260, yoyo: true, repeat: 5, ease: "Sine.Out" });
                }
                var n = volando.length || 1;
                var k = { t: 0 };
                sonar("vuelo");
                return self.animar({
                    targets: k, t: 1, duration: 2600, ease: "Sine.InOut",
                    onUpdate: function () {
                        volando.forEach(function (v) {
                            var fase = v.i / n * Math.PI * 2 + k.t * Math.PI * 3;
                            var r = lerp(230, 150, k.t);
                            var tx = centro.x + Math.cos(fase) * r, ty = centro.y + Math.sin(fase) * r * 0.55;
                            var e = Math.min(1, k.t * 3);
                            v.o.cont.x = lerp(v.o.cont.x, tx, 0.12 + e * 0.3);
                            v.o.cont.y = lerp(v.o.cont.y, ty, 0.12 + e * 0.3);
                            v.o.s = lerp(0.1, 0.36, e);
                            if (Math.random() < 0.08) self.chispas(v.o.cont.x, v.o.cont.y, "chispa", [0xffffff, 0xffd43b, 0xd0bfff], 1, { vel: 30, vida: 0.6, s: 0.5, add: true, depth: 73 });
                        });
                    }
                });
            })
            .then(function () {
                // 3. el cristal los absorbe en un destello
                var k = { t: 0 };
                var ini = volando.map(function (v) { return { x: v.o.cont.x, y: v.o.cont.y }; });
                sonar("brillo");
                return self.animar({
                    targets: k, t: 1, duration: 650, ease: "Cubic.In",
                    onUpdate: function () {
                        volando.forEach(function (v, i) {
                            v.o.cont.x = lerp(ini[i].x, L.cristal.x, k.t);
                            v.o.cont.y = lerp(ini[i].y, L.cristal.y, k.t);
                            v.o.s = lerp(0.36, 0.05, k.t);
                        });
                    }
                }).then(function () {
                    volando.forEach(function (v) { v.o.cont.setVisible(false); });
                    a.cristal = 1;
                    sonar("ding");
                    try { cam.flash(380, 255, 255, 255); } catch (e) { /* sin flash */ }
                    self.chispas(L.cristal.x, L.cristal.y, "chispa", [0xffffff, 0xffd43b, 0xd0bfff, 0xffc9de], 24, { vel: 360, vida: 1.2, s: 1, add: true, depth: 74 });
                    return sleep(250);
                });
            })
            .then(function () {
                // 4. sube la insignia de especialista con rayos de luz
                self.rayos = [];
                for (var r = 0; r < 12; r++) {
                    var ray = self.add.rectangle(centro.x, centro.y, 30, 560, r % 2 ? 0xffd43b : 0xffc9de, 0.22).setOrigin(0.5, 1).setDepth(72).setBlendMode(Phaser.BlendModes.ADD);
                    ray.rotation = r * Math.PI / 6;
                    ray.setScale(1, 0);
                    self.rayos.push(ray);
                }
                self.rayos.forEach(function (ray, i) { self.tweens.add({ targets: ray, scaleY: 1, duration: 600, delay: i * 30, ease: "Sine.Out" }); });
                self.giroRayos = true;
                self.insignia = self.img("insignia", L.obj.x, L.plataforma.y, 0.1).setDepth(75);
                a.fiesta = true;
                a.luzObj = 1;
                self.tweens.add({ targets: self.velo, alpha: 0.25, duration: 800 });
                sonar("fanfarria");
                self.pantallaTexto(textos.titulo || "¡ESPECIALISTA!", "#ffe066");
                self.textoPantalla.setDepth(76);
                self.pantalla.setDepth(75);
                var s = { v: 0.1 };
                return self.animar({
                    targets: s, v: 1.05, duration: 1100, ease: "Back.Out",
                    onUpdate: function () { self.escalar(self.insignia, s.v); self.insignia.y = lerp(L.plataforma.y, centro.y + 30, Math.min(1, s.v)); }
                });
            })
            .then(function () {
                self.confeti(L.cx - 260, 200, 50);
                self.confeti(L.cx + 260, 200, 50);
                self.estrellas(centro.x, centro.y, 20);
                sonar("victoria");
                self.tweens.add({ targets: self.insignia, angle: { from: -6, to: 6 }, duration: 700, yoyo: true, repeat: -1, ease: "Sine.InOut" });
                self.tweens.add({ targets: cam, zoom: 1.08, duration: 900, ease: "Sine.InOut" });
                return sleep(1400);
            })
            .then(function () {
                // 5. los objetos llueven de vuelta: lo suave rebota en las nubes, lo áspero cae en la trampilla
                var bS = self.boca("suave"), bA = self.boca("aspero");
                var lluvia = volando.map(function (v, i) {
                    var o = v.o;
                    o.cont.setVisible(true);
                    o.cont.setPosition(L.cristal.x, L.cristal.y);
                    var dst = o.clase === "suave" ? bS : bA;
                    var desde = { x: L.cristal.x, y: L.cristal.y }, k = { t: 0 };
                    return sleep(i * 160).then(function () {
                        return self.animar({
                            targets: k, t: 1, duration: 900, ease: "Sine.In",
                            onUpdate: function () {
                                o.cont.x = lerp(desde.x, dst.x, k.t);
                                o.cont.y = lerp(desde.y, dst.y, k.t) - Math.sin(k.t * Math.PI) * 160;
                                o.s = lerp(0.05, 0.32, Math.min(1, k.t * 2));
                                o.cont.rotation = k.t * 6;
                            }
                        });
                    }).then(function () {
                        if (o.clase === "suave") { self.cSuave.salto = 1.3; sonar("puff"); self.chispas(dst.x, dst.y, "pelusa", [0xffffff, 0xffdeeb], 5, { vel: 100, sube: 40, vida: 1, s: 0.6 }); }
                        else { self.cAspero.vib = 1; self.cAspero.abreObj = 1; sonar("piedra"); self.chispas(dst.x, dst.y, "roca", [0x868e96, 0x5c940d], 5, { vel: 140, grav: 400, vida: 0.8, s: 0.7, ang: -Math.PI / 2, abre: 1.4 }); }
                        self.destruirObjeto(o);
                    });
                });
                return Promise.all(lluvia);
            })
            .then(function () {
                self.cAspero.abreObj = 0;
                self.confeti(L.cx, 120, 60);
                self.tweens.add({ targets: cam, zoom: 1, duration: 700, ease: "Sine.InOut" });
                return sleep(900);
            });
    };

    // ------------------------------------------------------------------ distribución al cambiar el tamaño

    P.acomodar = function (w) {
        this.L = calcularLayout(w);
        this.cameras.main.setSize(w, H);
        this.dibujarFondo();
        this.colocarFondo();
        this.colocarCinta();
        this.colocarEscaner();
        this.colocarContenedores();
        var L = this.L, self = this;
        this.objs.forEach(function (o) {
            if (o.estado === "escaner" || o.estado === "elegido") { o.home = { x: L.obj.x, y: L.obj.y }; o.cont.setPosition(L.obj.x, L.obj.y); }
            if (o.estado === "monton" && o.homeI != null) { o.home = self.posicionesMonton(self.ronda.length)[o.homeI]; o.cont.setPosition(o.home.x, o.home.y); }
        });
        if (this.insignia) this.insignia.x = L.cx;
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
        var cam = escena && escena.cameras.main;
        if (cam && cam.zoom !== 1) {
            x = (x - cam.midPoint.x) * cam.zoom + w / 2;
            y = (y - cam.midPoint.y) * cam.zoom + H / 2;
        }
        return { x: r.left + x * r.width / w, y: r.top + y * r.height / H };
    }

    function anchoPara(elem) {
        var w = elem.clientWidth || global.innerWidth || 1280;
        var h = elem.clientHeight || global.innerHeight || 720;
        return Math.round(clamp(H * w / Math.max(1, h), 1060, 1600));
    }

    function reacomodar() {
        if (!juego || !escena || !el) return;
        var w = anchoPara(el);
        if (w !== escena.L.W) {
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
        juego = new Phaser.Game({
            type: Phaser.AUTO,
            parent: el,
            backgroundColor: "#e5dbff",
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

    global.EscenaClasificador = {
        montar: function (contenedor, config) {
            el = contenedor;
            S.cfg = config;
            // objetos: ficha del inventario común + lo que cambie el config.json del juego (ver ../comun/inventario-texturas.js)
            S.objetos = global.InventarioTexturas ? global.InventarioTexturas.combinar(config, { binario: true, edad: 3 }) : (config.objetos || {});
            config.objetos = S.objetos;
            S.retos = config.retos || [];
            S.juego = config.juego || {};
            ponerNivel(0);
            S.retos.forEach(function (r) {
                var avisos = R.revisarReto(r, S.objetos);
                if (avisos.length) console.warn("[Clasificador] avisos del nivel " + (r.id || ""), avisos);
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
        entrada: function (on) { if (escena) { escena.entradaOn = !!on; escena.tQuieto = 0; } },
        ayudaAutomatica: function (on) { if (escena) escena.ayudaAuto = !!on; },
        pista: function (clase) { if (escena) escena.pista(clase); },
        encender: conEscena(function () {
            escena.amb.luzObj = 1;
            escena.amb.act = 1;
            escena.amb.maquina = 1;
            escena.amb.cintaObj = 40;
            sonar("robot");
            return sleep(900);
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
        actual: function () { var o = escena && escena.actual; return o ? { id: o.id, clase: o.clase, explorado: o.explorado, avance: o.ex ? R.avance(o.ex) : 1, estado: o.estado } : null; },
        layout: function () { return escena ? escena.L : calcularLayout(W); },
        aPantalla: aPantalla,
        /** Pruebas: acceso a la escena y gestos sin dedo. */
        probar: {
            escena: function () { return escena; },
            objetos: function () { return escena ? escena.objs.map(function (o) { return { id: o.id, clase: o.clase, estado: o.estado, x: Math.round(o.cont.x), y: Math.round(o.cont.y) }; }) : []; },
            acariciar: function (n) {
                var o = escena.actual; if (!o) return false;
                escena.bajar(o.cont.x - 40, o.cont.y - 30, 99, false);
                for (var i = 0; i < (n || 30); i++) escena.mover(o.cont.x - 40 + (i % 10) * 9, o.cont.y - 30 + Math.floor(i / 10) * 12, 99, false);
                escena.subir(o.cont.x, o.cont.y, 99, false);
                return o.ex ? R.avance(o.ex) : null;
            },
            arrastrar: function (destino, cual) {
                var o = cual != null ? escena.objs.filter(function (q) { return q.estado === "escaner" || q.estado === "monton" || q.estado === "cinta"; })[cual] : escena.actual;
                if (!o) return false;
                var b = escena.boca(destino);
                escena.bajar(o.cont.x, o.cont.y, 98, false);
                for (var i = 1; i <= 12; i++) escena.mover(lerp(o.cont.x, b.x, i / 12), lerp(o.cont.y, b.y + 20, i / 12), 98, false);
                escena.subir(b.x, b.y + 20, 98, false);
                return true;
            }
        }
    };
})(typeof window !== "undefined" ? window : globalThis);
