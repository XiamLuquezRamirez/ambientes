/**
 * EscenaLaboratorio — el Laboratorio Mágico de Texturas de «El clasificador mágico: ¿suave o áspero?» (Phaser 4).
 *
 *   arriba:  cinta transportadora que trae el objeto de cada reto, repisa de trofeos y lámparas.
 *   centro:  escáner sensorial (arco, pantalla, plataforma y panel con la aguja suave/áspero).
 *   abajo:   el tobogán de la suavidad (rosa) y la trampilla áspera (verde, con su foco).
 *   fondo:   tubos con burbujas, engranajes, nubes y rocas; cada reto suma lo suyo (polvillo, nubes que bajan,
 *            enredadera y hojas, nieve y termómetro) y todo reacciona a lo que hace el niño.
 *
 * Retos (config.retos[].mecanica): cada uno con una ronda de objetos (su protagonista y luego suaves y ásperos
 * mezclados); la mecánica es la misma para todos los objetos del reto, pero cada textura responde distinto.
 *   rascar    — hoja de lija: el dedo rasca la superficie; luego se arrastra a un contenedor.
 *   presionar — almohada: el dedo la hunde; luego se inclina el balancín hacia un lado.
 *   lupa      — tronco: la lupa descubre grietas, nudo, hormiga y granos; luego se toca un contenedor y la grúa lo lleva.
 *   estirar   — bufanda: se estira del pompón; luego se enrolla y se lanza deslizando el dedo.
 * Además: apertura() (el laboratorio se enciende) y cinematica() (cierre).
 *
 * No decide (ReglasLaboratorio) ni habla (script.js): dibuja, lee el dedo y avisa con eventos.
 */
(function (global) {
    "use strict";

    var R = global.ReglasLaboratorio;
    var D = global.DibujosLaboratorio;
    var Phaser = global.Phaser;
    var H = 720, W = 1280;
    var FUENTE = "Fredoka, 'Arial Rounded MT Bold', Arial, sans-serif";
    var N_BUF = 12, L_BUF = 28;

    var cb = {};
    var S = { cfg: null, objetos: {}, retos: [], nivel: 0, reto: null, juego: {} };
    var juego = null, escena = null, el = null, espera = null;

    // ------------------------------------------------------------------ utilidades

    function emitir(n, d) { if (cb[n]) { try { cb[n](d); } catch (e) { console.error("[Laboratorio] evento " + n, e); } } }
    function sonar(n, a) { var s = global.SonidosTextura; if (s && typeof s[n] === "function") { try { s[n](a); } catch (e) { /* sin audio */ } } }
    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    function lerp(a, b, t) { return a + (b - a) * t; }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function dist(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
    function kz(key) { var c = D.lienzo(key); return c && c.__escala ? c.__escala : 1; }
    function mezclar(c0, c1, t) {
        t = clamp(t, 0, 1);
        var a = Phaser.Display.Color.IntegerToColor(c0), b = Phaser.Display.Color.IntegerToColor(c1);
        return Phaser.Display.Color.GetColor(Math.round(lerp(a.red, b.red, t)), Math.round(lerp(a.green, b.green, t)), Math.round(lerp(a.blue, b.blue, t)));
    }
    function mecanica() { return (S.reto && S.reto.mecanica) || "rascar"; }
    function cfgObj(id) { return S.objetos[id] || {}; }
    /** Objetos del juego y los dibujos que piden (para rasterizar solo esos). */
    function idsConDibujo() {
        var ids = Object.keys(S.objetos);
        return ids.concat(ids.map(function (id) { return S.objetos[id].dibujo; }).filter(Boolean));
    }

    // ------------------------------------------------------------------ distribución (mundo de alto 720, ancho variable)

    function calcularLayout(w) {
        var cx = w / 2;
        var off = clamp(w * 0.235, 250, 330);
        return {
            W: w, H: H, cx: cx,
            cinta: { y: 176, sup: 156, x0: 24, x1: w - 24 },
            arco: { x: cx, base: 520 },
            obj: { x: cx, y: 392 },
            pantalla: { x: cx, y: 230 },
            plataforma: { x: cx, y: 506 },
            panel: { x: cx, y: 584 },
            suave: { x: cx - off, y: 604, s: 0.95 },
            aspero: { x: cx + off, y: 610, s: 0.95 },
            zoeX: 100, zeusX: w - 100, pieY: 502,
            tubos: [Math.max(230, (196 + cx - 212) / 2), Math.min(w - 230, w - (196 + cx - 212) / 2)],
            piso: 506,
            repisa: { x: w - 205, y: 136 },
            palanca: { x: Math.min(w - 236, cx + 400), y: 318 },
            nieve: { x: 196, y: 108 },
            termo: { x: 46, y: 112 },
            pads: [{ x: cx - 262, y: 432 }, { x: cx + 262, y: 432 }],
            lupaReposo: { x: cx + 262, y: 300 },
            mesaY: 476,
            gancho: { x: cx - 186, y: 462 },
            rielY: 74
        };
    }

    // ------------------------------------------------------------------ escena

    function Escena() { Phaser.Scene.call(this, { key: "laboratorio" }); }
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
                if (alTerminar) { try { alTerminar(); } catch (e) { console.error("[Laboratorio] tween", e); } }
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

    /** Recorrido por una curva (t 0..1) con `paso(t)`; resuelve al terminar. */
    P.recorrer = function (ms, ease, paso) {
        var k = { t: 0 };
        return this.animar({ targets: k, t: 1, duration: ms, ease: ease || "Sine.InOut", onUpdate: function () { paso(k.t); } }).then(function () { paso(1); });
    };

    /** Imagen de un dibujo a escala de diseño `s` (1 = tamaño del SVG). */
    P.img = function (key, x, y, s) {
        var im = this.add.image(x, y, key);
        im.setScale((s == null ? 1 : s) / kz(key));
        im.__s = s == null ? 1 : s;
        return im;
    };
    P.escalar = function (im, s) { im.setScale(s / kz(im.texture.key)); im.__s = s; return im; };

    P.preload = function () { /* las texturas vienen de DibujosLaboratorio.preparar() */ };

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
        this.o = null;
        this.puntero = null;
        this.prog = R.crearProgreso((S.retos || []).length || 4);
        this.retosHechos = {};
        this.pila = [];
        this.ronda = [];
        this.idx = 0;
        this.progReto = { n: 0, total: 0, clases: [] };
        this.trofeos = [];
        this.estela = [];
        this.amb = {
            act: 0, tono: 0, tonoObj: 0, luz: 0, luzObj: 0, fiesta: false, maquina: 0, hue: 0, cinta: 0, cintaObj: 0,
            base: 0xfff3bf, baseObj: 0xfff3bf, nube: 0, nubeObj: 0, enred: 0, enredObj: 0, nieve: 0, calor: 0, calorObj: 0, hojas: 0
        };
        this.crearFondo();
        this.crearCinta();
        this.crearEscaner();
        this.crearContenedores();
        this.crearExtras();
        this.crearVelo();

        this.input.on("pointerdown", function (p) { self.scale.updateBounds(); self.bajar(p.worldX, p.worldY, p.id, false); });
        this.input.on("pointermove", function (p) { if (p.isDown || (self.puntero && self.puntero.id === p.id)) self.mover(p.worldX, p.worldY, p.id, false); });
        this.input.on("pointerup", function (p) { self.subir(p.worldX, p.worldY, p.id, false); });
        this.input.on("gameout", function () { if (self.puntero && !self.puntero.demo) self.subir(self.puntero.x, self.puntero.y, self.puntero.id, false); });

        if (espera) { var r = espera; espera = null; r(true); }
    };

    // ------------------------------------------------------------------ fondo: laboratorio

    P.crearFondo = function () {
        this.fondo = this.add.graphics().setDepth(0);
        this.dibujarFondo();
        this.lamparas = [];
        this.capaLuz = this.add.graphics().setDepth(1);
        this.tubosG = this.add.graphics().setDepth(3);
        this.enredG = this.add.graphics().setDepth(4);
        this.burbujas = [];
        this.engranajes = [
            this.img("engranaje", 0, 0, 0.62).setDepth(4),
            this.img("engranajeChico", 0, 0, 0.5).setDepth(4),
            this.img("engranaje", 0, 0, 0.62).setDepth(4),
            this.img("engranajeChico", 0, 0, 0.5).setDepth(4)
        ];
        this.nubes = [];
        for (var i = 0; i < 4; i++) this.nubes.push({ im: this.img("nubecita", 0, 0, 1.3 + (i % 2) * 0.5).setDepth(6).setTint(i % 2 ? 0xffdeeb : 0xfff0f6), f: i * 1.7 });
        this.rocas = [];
        for (var j = 0; j < 4; j++) this.rocas.push({ im: this.img("roca", 0, 0, 1.5 + (j % 2) * 0.6).setDepth(6).setTint(j % 2 ? 0x868e96 : 0x5c940d), f: j * 2.1, vib: 0 });
        // nubes del techo (reto 2): bajan con cada presión
        this.nubesTecho = [];
        for (var k = 0; k < 3; k++) this.nubesTecho.push({ im: this.img("nubecita", 0, 0, 3 + (k % 2)).setDepth(9).setTint(k % 2 ? 0xffdeeb : 0xffffff).setAlpha(0), f: k * 2.3 });
        this.colocarFondo();
    };

    P.dibujarFondo = function () {
        var L = this.L, g = this.fondo, w = L.W;
        g.clear();
        g.fillGradientStyle(0xe5dbff, 0xe5dbff, 0xd0ebff, 0xd0ebff, 1);
        g.fillRect(0, 0, w, L.piso);
        g.lineStyle(4, 0xc5b8f5, 0.7);
        for (var x = 40; x < w - 40; x += 210) {
            g.fillStyle(0xf3f0ff, 0.55);
            g.fillRoundedRect(x, 214, 180, 270, 22);
            g.strokeRoundedRect(x, 214, 180, 270, 22);
            g.fillStyle(0xb197fc, 0.8);
            [[x + 14, 228], [x + 166, 228], [x + 14, 470], [x + 166, 470]].forEach(function (p) { g.fillCircle(p[0], p[1], 4); });
        }
        g.fillGradientStyle(0x5f3dc4, 0x5f3dc4, 0x7950f2, 0x7950f2, 1);
        g.fillRect(0, 0, w, 30);
        g.fillStyle(0x4c2fa8, 1);
        for (var r = 10; r < w; r += 46) g.fillRect(r, 8, 26, 6);
        g.fillGradientStyle(0xf8f0fc, 0xf8f0fc, 0xe9dcf8, 0xe9dcf8, 1);
        g.fillRect(0, L.piso, w, H - L.piso);
        g.lineStyle(3, 0xd8c6f2, 0.9);
        for (var k = 0; k <= 4; k++) { var yy = L.piso + k * k * 13; g.lineBetween(0, yy, w, yy); }
        for (var xx = -w; xx < w * 2; xx += 120) g.lineBetween(L.cx + (xx - L.cx) * 0.55, L.piso, L.cx + (xx - L.cx) * 1.3, H);
        g.fillStyle(0x9775fa, 0.35);
        g.fillRect(0, L.piso - 6, w, 6);
        [L.zoeX, L.zeusX].forEach(function (zx, i) {
            g.fillStyle(0x2b1a3e, 0.2); g.fillEllipse(zx, L.pieY + 6, 190, 30);
            g.fillStyle(i ? 0xffe066 : 0xffc9de, 1); g.fillEllipse(zx, L.pieY, 170, 26);
            g.lineStyle(4, i ? 0xf08c00 : 0xe64980, 1); g.strokeEllipse(zx, L.pieY, 170, 26);
        });
    };

    P.colocarFondo = function () {
        var L = this.L, self = this;
        this.lamparas.forEach(function (l) { l.halo.destroy(); });
        this.lamparas = [];
        var n = Math.max(4, Math.round(L.W / 260));
        for (var i = 0; i < n; i++) {
            var x = (i + 0.5) * L.W / n;
            var halo = this.img("halo", x, 52, 0.9).setDepth(1).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.35);
            this.lamparas.push({ x: x, halo: halo, f: i * 0.9, on: this.lucesOn == null ? 1 : (i < this.lucesOn ? 1 : 0) });
        }
        var e = this.engranajes;
        e[0].setPosition(L.cx - 236, 300); e[1].setPosition(L.cx - 206, 372);
        e[2].setPosition(L.cx + 236, 300); e[3].setPosition(L.cx + 206, 372);
        this.burbujas.forEach(function (b) { b.im.destroy(); });
        this.burbujas = [];
        L.tubos.forEach(function (tx, t) {
            for (var j = 0; j < 7; j++) {
                var b = self.img("burbuja", tx, 0, 0.6 + Math.random() * 0.5).setDepth(3).setAlpha(0.85);
                self.burbujas.push({ im: b, tubo: t, y: 240 + Math.random() * 250, v: 0.6 + Math.random() * 0.8, f: Math.random() * 6 });
            }
        });
    };

    P.dibujarTubos = function () {
        var L = this.L, g = this.tubosG, a = this.amb;
        g.clear();
        var col = a.tono > 0 ? mezclar(0x74c0fc, 0xf783ac, a.tono) : mezclar(0x74c0fc, 0x51cf66, -a.tono);
        L.tubos.forEach(function (tx) {
            g.fillStyle(0x495057, 1); g.fillRoundedRect(tx - 26, 222, 52, 18, 6); g.fillRoundedRect(tx - 26, 484, 52, 20, 6);
            g.fillStyle(col, 0.22 + a.act * 0.3 + a.luz * 0.1); g.fillRoundedRect(tx - 18, 238, 36, 248, 16);
            g.lineStyle(4, 0xffffff, 0.75); g.strokeRoundedRect(tx - 18, 238, 36, 248, 16);
            g.lineStyle(3, 0xffffff, 0.5); g.lineBetween(tx - 9, 250, tx - 9, 470);
            g.fillStyle(col, 0.5 + a.act * 0.4); g.fillCircle(tx, 231, 6);
        });
    };

    /** Enredadera que sube por los tubos (reto 3), hasta `amb.enred` (0..1). */
    P.dibujarEnredadera = function () {
        var g = this.enredG, a = this.amb, L = this.L, t = this.t;
        g.clear();
        if (a.enred < 0.01) return;
        L.tubos.forEach(function (tx, k) {
            var alto = 250 * a.enred;
            g.lineStyle(5, 0x2b8a3e, 1);
            g.beginPath();
            var y0 = 494;
            g.moveTo(tx - 20, y0);
            for (var y = 0; y <= alto; y += 8) g.lineTo(tx + Math.sin(y * 0.06 + k) * 22, y0 - y);
            g.strokePath();
            for (var h = 18; h < alto; h += 30) {
                var lx = tx + Math.sin(h * 0.06 + k) * 22, ly = y0 - h;
                var lado = (h / 30) % 2 ? 1 : -1;
                g.fillStyle(h % 60 ? 0x51cf66 : 0x69db7c, 1);
                g.fillEllipse(lx + lado * 12, ly + Math.sin(t * 2 + h) * 1.5, 20, 11);
            }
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
        var L = this.L, g = this.cintaG;
        var x0 = L.cinta.x0, x1 = L.cinta.x1, y = L.cinta.y;
        g.clear();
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
        if (!this.plataformaCinta) this.plataformaCinta = this.add.graphics().setDepth(12);
        var p = this.plataformaCinta; p.clear();
        p.lineStyle(5, 0xffd43b, 0.9); p.strokeRoundedRect(L.cx - 90, y - 22, 180, 44, 12);
    };

    // ------------------------------------------------------------------ escáner sensorial

    P.crearEscaner = function () {
        this.arco = this.img("arco", 0, 0, 0.8).setOrigin(0.5, 1).setDepth(16);
        this.lucesArco = [];
        for (var i = 0; i < 7; i++) this.lucesArco.push(this.img("mota", 0, 0, 0.8).setDepth(17).setBlendMode(Phaser.BlendModes.ADD));
        this.haloPantalla = this.img("halo", 0, 0, 1.4).setDepth(16).setBlendMode(Phaser.BlendModes.ADD).setTint(0xb197fc).setAlpha(0.15);
        this.pantalla = this.img("pantalla", 0, 0, 0.6).setDepth(17);
        this.textoPantalla = this.add.text(0, 0, "", { fontFamily: FUENTE, fontSize: "22px", fontStyle: "bold", color: "#a5d8ff", align: "center" }).setOrigin(0.5).setDepth(18);
        this.vistos = [this.img("visto", 0, 0, 0.4).setDepth(19).setTint(0xff8cc6).setAlpha(0), this.img("visto", 0, 0, 0.4).setDepth(19).setTint(0x69db7c).setAlpha(0)];
        this.plataforma = this.img("plataforma", 0, 0, 0.9).setDepth(17);
        this.haz = this.img("halo", 0, 0, 1).setDepth(19).setBlendMode(Phaser.BlendModes.ADD).setTint(0xd0bfff).setAlpha(0).setScale(1, 2.2);
        this.panel = this.img("panel", 0, 0, 0.7).setDepth(17);
        this.icoSuave = this.img("iconoSuave", 0, 0, 0.72).setDepth(18).setAlpha(0.35);
        this.icoAspero = this.img("iconoAspero", 0, 0, 0.72).setDepth(18).setAlpha(0.35);
        this.haloSuave = this.img("halo", 0, 0, 0.55).setDepth(17).setBlendMode(Phaser.BlendModes.ADD).setTint(0xf783ac).setAlpha(0);
        this.haloAspero = this.img("halo", 0, 0, 0.55).setDepth(17).setBlendMode(Phaser.BlendModes.ADD).setTint(0x51cf66).setAlpha(0);
        this.aguja = this.add.graphics().setDepth(18);
        this.indic = { v: 0, obj: 0 };
        // focos del panel (uno por gesto de exploración)
        this.focosPanel = [];
        for (var f = 0; f < 4; f++) this.focosPanel.push(this.img("mota", 0, 0, 0.55).setDepth(19).setBlendMode(Phaser.BlendModes.ADD).setTint(0x5f3dc4).setAlpha(0.5));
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
        this.pantalla.setPosition(L.pantalla.x, L.pantalla.y);
        this.haloPantalla.setPosition(L.pantalla.x, L.pantalla.y);
        this.textoPantalla.setPosition(L.pantalla.x, L.pantalla.y + 5);
        this.vistos[0].setPosition(L.pantalla.x - 40, L.pantalla.y + 5);
        this.vistos[1].setPosition(L.pantalla.x + 40, L.pantalla.y + 5);
        this.plataforma.setPosition(L.plataforma.x, L.plataforma.y);
        this.haz.setPosition(L.obj.x, L.obj.y - 40);
        this.panel.setPosition(L.panel.x, L.panel.y);
        this.icoSuave.setPosition(L.panel.x - 72, L.panel.y);
        this.icoAspero.setPosition(L.panel.x + 72, L.panel.y);
        this.haloSuave.setPosition(L.panel.x - 72, L.panel.y);
        this.haloAspero.setPosition(L.panel.x + 72, L.panel.y);
        var self = this;
        this.focosPanel.forEach(function (fo, k) { fo.setPosition(L.panel.x - 27 + k * 18, L.panel.y - 30); void self; });
    };

    P.pantallaTexto = function (txt, color) {
        this.textoPantalla.setText(txt || "");
        this.textoPantalla.setColor(color || "#a5d8ff");
        var largo = (txt || "").length;
        this.textoPantalla.setFontSize(largo > 18 ? 15 : largo > 12 ? 18 : 22);
        if (txt) { this.textoPantalla.setScale(0.6); this.tweens.add({ targets: this.textoPantalla, scale: 1, duration: 320, ease: "Back.Out" }); }
    };

    /** Aguja del panel: v en -1 (suave) .. 1 (áspero); 0 = en medio. */
    P.indicador = function (v) { this.indic.obj = clamp(v, -1, 1); };

    P.focos = function (n, color) {
        this.focosPanel.forEach(function (f, k) { f.setTint(k < n ? color : 0x5f3dc4); f.setAlpha(k < n ? 1 : 0.5); });
    };

    // ------------------------------------------------------------------ contenedores

    P.crearContenedores = function () {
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
            poste: this.img("poste", 0, 0, 0.9).setDepth(24),
            foco: this.img("mota", 0, 0, 0.7).setDepth(25).setTint(0x868e96),
            focoHalo: this.img("halo", 0, 0, 0.7).setDepth(25).setBlendMode(Phaser.BlendModes.ADD).setTint(0x51cf66).setAlpha(0),
            esc: 1, cerca: 0, vib: 0, abre: 0, abreObj: 0, pista: 0, luz: 0
        };
        this.anillos = [this.img("anillo", 0, 0, 2).setDepth(45).setTint(0xffd43b).setAlpha(0), this.img("anillo", 0, 0, 2).setDepth(45).setTint(0xffd43b).setAlpha(0)];
        this.colocarContenedores();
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
        b.poste.setPosition(b.x + 128 * b.s, b.y - 104 * b.s);
        b.foco.setPosition(b.poste.x, b.poste.y - 31);
        b.focoHalo.setPosition(b.foco.x, b.foco.y);
        this.anillos[0].setPosition(this.boca("suave").x, this.boca("suave").y + 10);
        this.anillos[1].setPosition(this.boca("aspero").x, this.boca("aspero").y + 10);
        if (this.almohadaCama) { var p = this.puntoTobogan("cama"); this.almohadaCama.setPosition(p.x + 6, p.y - 22); }
        var self = this;
        (this.pila || []).forEach(function (q) { var pp = self.puntoTobogan(q.lugar); q.im.setPosition(pp.x, pp.y); });
    };

    P.boca = function (destino) {
        if (destino === "suave") { var T = D.TOBOGAN, a = this.cSuave; return { x: a.x + T.boca.x * a.s, y: a.y + T.boca.y * a.s }; }
        var M = D.TRAMPILLA, b = this.cAspero;
        return { x: b.x + M.boca.x * b.s, y: b.y + M.boca.y * b.s };
    };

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
            var dd = Math.min(dist(x, y, b.x, b.y + 30), dist(x, y, c.x, c.y) + 20);
            var lim = amplio ? 200 : 170;
            if (dd < lim && dd < dmin) { dmin = dd; mejor = d; }
        });
        return mejor;
    };

    /** Al soltar algo arrastrado: solo cuenta si quedó de verdad sobre un contenedor (no encima del escáner). */
    P.destinoSoltar = function (x, y) {
        var d = this.destinoEn(x, y, true);
        if (!d) return null;
        var b = this.boca(d);
        return y > this.L.plataforma.y - 30 || dist(x, y, b.x, b.y) < 150 ? d : null;
    };

    // ------------------------------------------------------------------ extras del laboratorio (repisa, palanca, nieve, grúa…)

    P.crearExtras = function () {
        var L = this.L;
        this.repisa = this.img("repisa", L.repisa.x, L.repisa.y, 1).setDepth(8);
        this.palBase = this.img("palancaBase", L.palanca.x, L.palanca.y, 0.75).setDepth(14);
        this.palMango = this.img("palancaMango", L.palanca.x, L.palanca.y - 2, 0.75).setOrigin(0.5, 0.92).setDepth(13);
        this.palMango.rotation = -0.7;
        this.maqNieve = this.img("maquinaNieve", L.nieve.x, L.nieve.y, 0.85).setDepth(9).setAlpha(0);
        this.termo = this.img("termometro", L.termo.x, L.termo.y, 0.72).setDepth(9).setAlpha(0);
        this.termoG = this.add.graphics().setDepth(9);
        this.sol = this.img("sol", 330, 96, 0.1).setDepth(8).setAlpha(0);
        // grúa (reto 3)
        this.rielG = this.add.graphics().setDepth(37);
        this.grua = { x: L.W + 120, y: L.rielY + 40, abre: 1, vis: 0, lleva: null };
        this.gruaCarro = this.img("gruaCarro", 0, 0, 0.9).setDepth(38).setAlpha(0);
        this.gruaCable = this.add.graphics().setDepth(37);
        this.pinzas = [this.img("pinza", 0, 0, 0.9).setDepth(38).setOrigin(0.7, 0.05).setAlpha(0), this.img("pinza", 0, 0, 0.9).setDepth(38).setOrigin(0.7, 0.05).setFlipX(true).setAlpha(0)];
        this.pinzas[1].setOrigin(0.3, 0.05);
        // estela del rascado (reto 1)
        this.estelaG = this.add.graphics().setDepth(33).setBlendMode(Phaser.BlendModes.ADD);
        this.calorDedo = this.img("halo", 0, 0, 0.6).setDepth(33).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffa94d).setAlpha(0);
        // indicadores de la cinemática final
        this.indCine = [];
        this.colocarExtras();
    };

    P.colocarExtras = function () {
        var L = this.L, self = this;
        this.repisa.setPosition(L.repisa.x, L.repisa.y);
        this.palBase.setPosition(L.palanca.x, L.palanca.y);
        this.palMango.setPosition(L.palanca.x, L.palanca.y - 2);
        this.maqNieve.setPosition(L.nieve.x, L.nieve.y);
        this.termo.setPosition(L.termo.x, L.termo.y);
        this.trofeos.forEach(function (t, i) { var p = self.lugarTrofeo(i); t.setPosition(p.x, p.y); });
    };

    P.lugarTrofeo = function (i) { var L = this.L; return { x: L.repisa.x - 56 + i * 112, y: L.repisa.y - 38 }; };

    P.dibujarTermo = function () {
        var g = this.termoG, a = this.amb, L = this.L;
        g.clear();
        if (this.termo.alpha < 0.02) return;
        var col = mezclar(0x339af0, 0xfa5252, a.calor);
        var x = L.termo.x, base = L.termo.y + 0.72 * 48, alto = 18 + a.calor * 52;
        g.fillStyle(col, this.termo.alpha);
        g.fillCircle(x - 0.72 * 0, base + 0.72 * 10, 9);
        g.fillRect(x - 4, base + 4 - alto, 8, alto);
    };

    P.crearVelo = function () {
        this.velo = this.add.rectangle(0, 0, 4000, 2000, 0x1a1040, 1).setOrigin(0).setDepth(70).setAlpha(0);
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
            this.parts.push({ im: im, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.sube || 0), g: o.grav || 0, vida: (o.vida || 1) * (0.7 + Math.random() * 0.5), t: 0, giro: (Math.random() - 0.5) * (o.giro || 0), s0: im.scaleX, crece: o.crece || 0, aspira: !!o.aspira, mece: o.mece || 0, f: Math.random() * 6 });
        }
    };
    P.confeti = function (x, y, n) {
        this.chispas(x, y, "confeti", [0xff6b6b, 0xffd43b, 0x51cf66, 0x339af0, 0xcc5de8, 0xff922b, 0xf783ac], n || 40, { vel: 420, ang: -Math.PI / 2, abre: 2.4, grav: 520, vida: 2.2, s: 1, giro: 9, disp: 30, depth: 75 });
    };
    P.estrellas = function (x, y, n, tintes) {
        this.chispas(x, y, "estrella", tintes || [0xffd43b, 0xfff3bf, 0xffc9de], n || 10, { vel: 220, vida: 1.1, s: 0.8, giro: 5, grav: 120, depth: 62 });
    };

    // ------------------------------------------------------------------ estados

    P.cambiarEstado = function (nuevo) {
        if (!R.esEstado(nuevo)) return;
        this.estado = nuevo;
        this.tQuieto = 0;
    };

    // ------------------------------------------------------------------ el objeto del reto

    /** Contenedor del objeto con su sombra, su halo de ayuda y el cuerpo. */
    P.nuevoObjeto = function (key, s) {
        var c = this.add.container(0, 0).setDepth(30);
        var sombra = this.img("sombra", 0, 0, 1.5).setAlpha(0.6);
        var halo = this.img("halo", 0, 0, 2).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff3bf).setAlpha(0);
        var cuerpo = key ? this.img(key, 0, 0, 1) : null;
        c.add(sombra); c.add(halo);
        if (cuerpo) c.add(cuerpo);
        return { cont: c, sombra: sombra, halo: halo, cuerpo: cuerpo, s: s || 1, squash: 0, vib: 0, brillo: 0, salto: 0, estado: "llegando", home: { x: this.L.obj.x, y: this.L.obj.y } };
    };

    P.cargarNivel = function (n) {
        ponerNivel(n);
        this.limpiarNivel();
        var r = S.reto || {};
        var c = cfgObj(r.objeto);
        // la ronda: el protagonista y luego objetos suaves y ásperos mezclados
        // sin repetir objetos de retos anteriores (si el pool alcanza)
        var usados = this.usados || (this.usados = {});
        var filtrar = function (lista) {
            var libres = (lista || []).filter(function (id) { return !usados[id]; });
            return libres.length >= 2 ? libres : (lista || []);
        };
        this.ronda = R.armarRonda({ objeto: r.objeto, cantidad: r.cantidad, suaves: filtrar(r.suaves), asperos: filtrar(r.asperos) }, S.objetos);
        this.ronda.forEach(function (id) { usados[id] = true; });
        this.idx = 0;
        this.progReto = { n: 0, total: this.ronda.length, clases: [] };
        this.errores = 0;
        this.ayudas = 0;
        this.pantallaTexto("");
        this.indicador(0);
        this.focos(0);
        this.amb.tonoObj = 0;
        var base = { rascar: 0xffe8a3, presionar: 0xffc9e3, lupa: 0xc3fae8, estirar: 0xa5d8ff }[mecanica()] || 0xfff3bf;
        this.amb.baseObj = base;
        this.ambienteReto(mecanica());
        this.cambiarEstado("presentacion");
        void c;
        return sleep(60);
    };

    /** Cambios del laboratorio al entrar a cada reto (sin tapar la actividad). */
    P.ambienteReto = function (mec) {
        var a = this.amb, self = this;
        a.nubeObj = mec === "presionar" ? 0.15 : 0;
        this.nubesTecho.forEach(function (n) { self.tweens.add({ targets: n.im, alpha: mec === "presionar" ? 0.95 : 0, duration: 700 }); });
        a.enredObj = mec === "lupa" ? 0.08 : 0;
        a.nieve = mec === "estirar" ? 1 : 0;
        a.calorObj = mec === "estirar" ? 0.05 : a.calorObj;
        this.tweens.add({ targets: [this.maqNieve, this.termo], alpha: mec === "estirar" ? 1 : 0, duration: 700 });
        if (mec === "estirar") { a.calor = 0.05; sonar("viento"); }
    };

    P.limpiarNivel = function () {
        var o = this.o;
        if (o) {
            if (o.cont) o.cont.destroy();
            (o.extra || []).forEach(function (e) { if (e && e.destroy) e.destroy(); });
        }
        this.o = null;
        this.puntero = null;
        this.estela = [];
        this.estelaG.clear();
        this.calorDedo.alpha = 0;
        this.grua.lleva = null;
        this.pista(null);
    };

    /** El primer objeto del reto (su protagonista). */
    P.iniciarNivel = function () { return this.iniciarObjeto(0); };

    /** El siguiente objeto de la ronda: se va el anterior (lo clasificado que se queda, se queda) y llega otro. */
    P.siguiente = function () {
        this.limpiarNivel();
        this.indicador(0);
        this.focos(0);
        this.pantallaTexto("");
        return this.iniciarObjeto(this.idx + 1);
    };

    /** Crea el objeto `i` de la ronda y lo trae (cinta, globo, rodando o en su caja). */
    P.iniciarObjeto = function (i) {
        var mec = mecanica(), r = S.reto || {}, self = this;
        var id = (this.ronda && this.ronda[i]) || r.objeto, c = cfgObj(id);
        var prota = i === 0;
        var o;
        if (mec === "rascar") o = prota ? this.crearLija() : this.crearPlano(id);
        else if (mec === "presionar") o = prota ? this.crearAlmohada() : this.crearApretable(id, c.clase);
        else if (mec === "lupa") o = prota ? this.crearTronco() : this.crearMirable(id);
        else o = this.crearCuerda(prota ? r.objeto : id);
        o.id = id;
        o.clase = c.clase;
        o.mec = mec;
        o.prota = prota;
        o.idx = i;
        var exCfg = {};
        Object.keys(r.exploracion || {}).forEach(function (k) { exCfg[k] = r.exploracion[k]; });
        if (!prota && r.metaResto) exCfg.meta = r.metaResto;
        o.ex = R.crearExploracion(mec, exCfg);
        this.idx = i;
        this.o = o;
        this.errores = 0;
        this.ayudas = 0;
        this.cambiarEstado("llegando");
        this.amb.cintaObj = 70;
        var llegada;
        if (mec === "estirar") llegada = this.llegarCaja(o);
        else if (prota && mec === "presionar") llegada = this.llegarGlobo(o);
        else llegada = this.llegarCinta(o, prota && mec === "lupa");
        return llegada.then(function () {
            self.amb.cintaObj = 26;
            self.pantallaTexto((c.nombre || "").toUpperCase());
            o.estado = "listo";
            emitir("llego", { id: o.id, idx: i, prota: prota, mecanica: mec });
        });
    };

    // ------------------------------------------------------------------ los demás objetos de cada reto

    /** Reto 1: un objeto para rascar. */
    P.crearPlano = function (id) {
        var o = this.nuevoObjeto("obj-" + id, 1.15);
        o.radio = { x: 104, y: 100 };
        o.sombra.y = 100;
        return o;
    };

    /** Reto 2: un objeto para apretar (lo suave se hunde; lo áspero no), con su balancín. */
    P.crearApretable = function (id, clase) {
        var L = this.L;
        var o = this.nuevoObjeto("obj-" + id, 1.1);
        o.home = { x: L.obj.x, y: L.mesaY - 112 };
        o.radio = { x: 100, y: 100 };
        o.sombra.y = 100;
        o.hoyo = this.img("hoyo", 0, 0, 1).setAlpha(0);
        o.arrugas = this.img("arrugas", 0, 0, 1).setAlpha(0);
        o.cont.add(o.hoyo); o.cont.add(o.arrugas);
        o.prof = 0;
        o.puntos = clase === "suave" ? [{ x: -50 + Math.random() * 30, y: -30 + Math.random() * 20, visto: false }, { x: 30 + Math.random() * 30, y: 10 + Math.random() * 30, visto: false }] : [];
        this.agregarBalancin(o);
        return o;
    };

    P.agregarBalancin = function (o) {
        var L = this.L;
        var bandeja = this.img("bandeja", L.obj.x, L.mesaY + 6, 1).setDepth(29).setAlpha(0);
        var pads = [this.img("padSuave", L.pads[0].x, L.pads[0].y, 0.78).setDepth(29).setAlpha(0), this.img("padAspero", L.pads[1].x, L.pads[1].y, 0.78).setDepth(29).setAlpha(0)];
        o.bandeja = bandeja;
        o.pads = pads;
        o.extra = (o.extra || []).concat([bandeja, pads[0], pads[1]]);
    };

    /** Reto 3: un objeto para mirar con la lupa (tres zonas escondidas al azar). */
    P.crearMirable = function (id) {
        var L = this.L;
        var o = this.nuevoObjeto("obj-" + id, 1.2);
        o.home = { x: L.obj.x, y: L.obj.y };
        o.radio = { x: 104, y: 100 };
        o.sombra.y = 100;
        var zonas = [];
        for (var k = 0, intentos = 0; zonas.length < 3 && intentos < 200; intentos++) {
            var a = Math.random() * Math.PI * 2, d = 25 + Math.random() * 50;
            var z = { id: "z" + k, x: Math.cos(a) * d, y: -6 + Math.sin(a) * d * 0.85, visto: false };
            if (zonas.every(function (q) { return dist(q.x, q.y, z.x, z.y) > 58; })) { zonas.push(z); k++; }
        }
        o.zonas = zonas;
        o.vistaKey = "obj-" + id;
        o.vistaW = 240; o.vistaH = 240;
        this.agregarLupa(o);
        return o;
    };

    P.agregarLupa = function (o) {
        var L = this.L;
        if (!this.textures.exists("vistaLupa")) this.vistaTex = this.textures.createCanvas("vistaLupa", 200, 200);
        else this.vistaTex = this.textures.get("vistaLupa");
        o.vista = this.add.image(0, 0, "vistaLupa").setDepth(35).setAlpha(0);
        o.lupa = this.img("lupa", L.lupaReposo.x, L.lupaReposo.y, 0.78).setDepth(36).setOrigin(D.LUPA.cx / D.LUPA.w, D.LUPA.cy / D.LUPA.h);
        o.lupa.rotation = -0.25;
        o.lupaActiva = false;
        o.extra = (o.extra || []).concat([o.vista, o.lupa]);
    };

    /** Por la cinta: entra por la izquierda, frena en el centro y baja al escáner. */
    P.llegarCinta = function (o, rodando) {
        var L = this.L, self = this;
        var s0 = 0.42, sFin = o.s;
        o.cont.setPosition(-200, L.cinta.sup - 50);
        o.s = s0;
        o.sombra.alpha = 0;
        sonar("aparece");
        return this.recorrer(1700, "Sine.Out", function (t) {
            o.cont.x = lerp(-200, L.cx, t);
            o.cont.y = L.cinta.sup - 46 - Math.abs(Math.sin(t * Math.PI * (rodando ? 5 : 3))) * (rodando ? 16 : 6);
            o.cont.rotation = rodando ? Math.sin(t * Math.PI * 5) * 0.12 : Math.sin(t * 20) * 0.03;
        }).then(function () {
            sonar("tac");
            o.cont.rotation = 0;
            return self.animar({ targets: o.cont, angle: { from: -4, to: 4 }, duration: 120, yoyo: true, repeat: 1 });
        }).then(function () {
            o.cont.angle = 0;
            var desde = { x: o.cont.x, y: o.cont.y };
            sonar("vuelo");
            return self.recorrer(650, "Sine.InOut", function (t) {
                o.cont.x = lerp(desde.x, o.home.x, t);
                o.cont.y = lerp(desde.y, o.home.y, t) - Math.sin(t * Math.PI) * 40;
                o.s = lerp(s0, sFin, t);
            });
        }).then(function () {
            o.s = sFin;
            o.sombra.alpha = 0.6;
            o.squash = 0.25;
            sonar(rodando ? "madera" : "tac");
            self.chispas(o.home.x, o.home.y + 80, "estrella", [0xffd43b, 0xffffff], 6, { vel: 140, vida: 0.7, s: 0.5 });
            self.haz.alpha = 0.6;
            self.tweens.add({ targets: self.haz, alpha: 0, duration: 900 });
        });
    };

    /** La almohada baja del techo con un globito que se suelta sobre la cinta y luego baja al escáner. */
    P.llegarGlobo = function (o) {
        var L = this.L, self = this;
        var globo = this.img("globo", L.cx, -120, 0.8).setDepth(31);
        o.extra = (o.extra || []).concat([globo]);
        var sFin = o.s;
        o.cont.setPosition(L.cx, -60);
        o.s = 0.5;
        o.sombra.alpha = 0;
        sonar("aparece");
        return this.recorrer(1700, "Sine.Out", function (t) {
            var y = lerp(-60, L.cinta.sup - 50, t);
            o.cont.y = y;
            o.cont.x = L.cx + Math.sin(t * 6) * 18 * (1 - t);
            o.cont.rotation = Math.sin(t * 6) * 0.08 * (1 - t);
            globo.setPosition(o.cont.x, y - 120);
        }).then(function () {
            sonar("puff");
            self.chispas(o.cont.x, o.cont.y, "nubecita", [0xffffff, 0xffdeeb], 6, { vel: 90, vida: 0.9, s: 0.8 });
            self.tweens.add({ targets: globo, y: -220, x: globo.x + 60, duration: 1600, ease: "Sine.In" });
            var desde = { x: o.cont.x, y: o.cont.y };
            return self.recorrer(700, "Sine.InOut", function (t) {
                o.cont.x = lerp(desde.x, o.home.x, t);
                o.cont.y = lerp(desde.y, o.home.y, t) - Math.sin(t * Math.PI) * 30;
                o.s = lerp(0.5, sFin, t);
            });
        }).then(function () {
            o.s = sFin;
            o.sombra.alpha = 0.6;
            o.squash = 0.45;
            sonar("hundir", 0.6);
        });
    };

    /** La bufanda llega en una caja de regalo por la cinta; la tapa salta y la bufanda cae a la plataforma. */
    P.llegarCaja = function (o) {
        var L = this.L, self = this;
        var caja = this.img("cajaRegalo", -160, L.cinta.sup - 34, 0.5).setDepth(31);
        var tapa = this.img("cajaTapa", -160, L.cinta.sup - 70, 0.5).setDepth(32);
        o.extra = (o.extra || []).concat([caja, tapa]);
        o.bufVisible(false);
        sonar("aparece");
        return this.recorrer(1700, "Sine.Out", function (t) {
            var x = lerp(-160, L.cx, t);
            caja.setPosition(x, L.cinta.sup - 34 - Math.abs(Math.sin(t * 10)) * 4);
            tapa.setPosition(x, caja.y - 36);
        }).then(function () {
            sonar("tac");
            return self.animar({ targets: [caja, tapa], scaleX: caja.scaleX * 1.12, duration: 140, yoyo: true, repeat: 1 });
        }).then(function () {
            sonar("pagina");
            sonar("campanilla");
            self.chispas(caja.x, caja.y - 30, "confeti", [0xf783ac, 0xb197fc, 0xffd43b], 16, { vel: 260, ang: -Math.PI / 2, abre: 1.6, grav: 420, vida: 1.1, s: 0.7, giro: 8 });
            self.tweens.add({ targets: tapa, y: tapa.y - 140, x: tapa.x + 120, angle: 200, alpha: 0, duration: 800, ease: "Sine.Out" });
            // la bufanda sale volando hecha bollito y se desenrolla sobre la plataforma
            var rollo = o.rollo;
            rollo.setVisible(true).setPosition(caja.x, caja.y - 20);
            self.escalar(rollo, 0.25);
            return self.recorrer(700, "Sine.InOut", function (t) {
                rollo.x = lerp(caja.x, L.cx, t);
                rollo.y = lerp(caja.y - 20, L.mesaY - 30, t) - Math.sin(t * Math.PI) * 60;
                self.escalar(rollo, lerp(0.25, 0.7, t));
                rollo.rotation = t * 6.28;
            });
        }).then(function () {
            self.tweens.add({ targets: caja, alpha: 0, duration: 400 });
            o.rollo.setVisible(false);
            self.bufReiniciar(o, true);
            o.bufVisible(true);
            sonar("flop");
            self.chispas(L.cx, L.mesaY, "pelusa", [0xffdeeb, 0xe5dbff, 0xffffff], 10, { vel: 120, vida: 1, s: 0.6, sube: 30 });
            return sleep(350);
        });
    };

    // ------------------------------------------------------------------ reto 1: la hoja de lija

    P.crearLija = function () {
        var o = this.nuevoObjeto("lija", 1);
        o.home = { x: this.L.obj.x, y: this.L.obj.y };
        o.radio = { x: 150, y: 110 };
        o.sombra.y = 116;
        return o;
    };

    // ------------------------------------------------------------------ reto 2: la almohada de nube

    P.crearAlmohada = function () {
        var L = this.L;
        var o = this.nuevoObjeto("almohada", 1);
        o.home = { x: L.obj.x, y: L.mesaY - 104 };
        o.radio = { x: 150, y: 104 };
        o.sombra.y = 112;
        o.hoyo = this.img("hoyo", 0, 0, 1).setAlpha(0);
        o.arrugas = this.img("arrugas", 0, 0, 1).setAlpha(0);
        o.cont.add(o.hoyo); o.cont.add(o.arrugas);
        o.prof = 0;
        o.puntos = D.ALMOHADA.puntos.map(function (p) { return { x: p.x, y: p.y, visto: false }; });
        this.agregarBalancin(o);
        return o;
    };

    // ------------------------------------------------------------------ reto 3: el tronco y la lupa

    P.crearTronco = function () {
        var L = this.L;
        var o = this.nuevoObjeto("tronco", 1);
        o.home = { x: L.obj.x, y: L.obj.y };
        o.radio = { x: 170, y: 104 };
        o.sombra.y = 106;
        o.zonas = D.TRONCO.zonas.map(function (z) { return { id: z.id, x: z.x, y: z.y, r: z.r, visto: false }; });
        var hz = o.zonas[2];
        o.hormiga = this.img("hormiga", hz.x, hz.y, 0.9);
        o.cont.add(o.hormiga);
        o.hormigaT = 0;
        o.vistaKey = "troncoDetalle";
        o.vistaW = D.TRONCO.w; o.vistaH = D.TRONCO.h;
        // la lupa (fuera del contenedor: se mueve por todo el laboratorio)
        this.agregarLupa(o);
        return o;
    };

    /** Centro de la lente de la lupa (mundo). */
    P.lenteLupa = function (o) { return { x: o.lupa.x, y: o.lupa.y, r: D.LUPA.r * o.lupa.__s * 0.86 }; };

    /** Dibuja lo que se ve por la lupa: la corteza en detalle, ampliada. */
    P.dibujarVista = function (o) {
        var tex = this.vistaTex;
        if (!tex || !o.lupaActiva) { o.vista.alpha = 0; return; }
        var lente = this.lenteLupa(o);
        var src = D.lienzo(o.vistaKey || "troncoDetalle");
        var ctx = tex.context, N = 200;
        var k = src.__escala;
        var lx = (lente.x - o.cont.x) / o.cont.scaleX, ly = (lente.y - o.cont.y) / o.cont.scaleY;
        var M = 2.1;
        var sr = lente.r / (o.cont.scaleX * M) * k;
        var sx = (lx + (o.vistaW || D.TRONCO.w) / 2) * k, sy = (ly + (o.vistaH || D.TRONCO.h) / 2) * k;
        ctx.clearRect(0, 0, N, N);
        ctx.save();
        ctx.beginPath();
        ctx.arc(N / 2, N / 2, N / 2 - 1, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = "#efe7ff";
        ctx.fillRect(0, 0, N, N);
        ctx.drawImage(src, sx - sr, sy - sr, sr * 2, sr * 2, 0, 0, N, N);
        // brillo del vidrio
        var gr = ctx.createRadialGradient(N * 0.35, N * 0.3, 4, N / 2, N / 2, N / 2);
        gr.addColorStop(0, "rgba(255,255,255,0.35)");
        gr.addColorStop(0.5, "rgba(255,255,255,0)");
        gr.addColorStop(1, "rgba(120,90,200,0.18)");
        ctx.fillStyle = gr;
        ctx.fillRect(0, 0, N, N);
        ctx.restore();
        tex.refresh();
        o.vista.setPosition(lente.x, lente.y);
        o.vista.setDisplaySize(lente.r * 2, lente.r * 2);
        o.vista.alpha = 1;
    };

    // ------------------------------------------------------------------ reto 4: la bufanda

    var CUERDAS = {
        bufanda: { seg: ["bufSegA", "bufSegB"], ini: "pomponB", fin: "pomponA", sIni: 0.62, sFin: 0.72, rollo: "bufandaRollo", elastico: true },
        cintaSeda: { seg: ["segSedaA", "segSedaB"], ini: "puntaSeda", fin: "puntaSeda", sIni: 0.55, sFin: 0.7, rollo: "rolloSeda", elastico: true },
        soga: { seg: ["segSogaA", "segSogaB"], ini: "nudoSoga", fin: "nudoSoga", sIni: 0.6, sFin: 0.7, rollo: "rolloSoga", elastico: false },
        fique: { seg: ["segFiqueA", "segFiqueB"], ini: "borlaFique", fin: "borlaFique", sIni: 0.6, sFin: 0.72, rollo: "rolloFique", elastico: false }
    };

    /** Reto 4: algo para estirar. Lo suave se estira y vuelve; lo áspero casi no cede y raspa. */
    P.crearCuerda = function (tipo) {
        var L = this.L, self = this;
        var t = CUERDAS[tipo] || CUERDAS.bufanda;
        var o = this.nuevoObjeto(null, 1);
        o.elastico = t.elastico;
        o.cont.setPosition(L.cx, L.mesaY + 10);
        o.sombra.setAlpha(0);
        o.home = { x: L.cx, y: L.mesaY - 30 };
        o.nodos = [];
        o.segs = [];
        for (var i = 0; i <= N_BUF; i++) o.nodos.push({ x: 0, y: 0, px: 0, py: 0 });
        for (var j = 0; j < N_BUF; j++) o.segs.push(this.img(t.seg[j % 2], 0, 0, 1).setDepth(31));
        o.pomA = this.img(t.ini, 0, 0, t.sIni).setDepth(32);
        o.pomB = this.img(t.fin, 0, 0, t.sFin).setDepth(32);
        o.gancho = this.img("gancho", L.gancho.x, L.gancho.y, 0.8).setDepth(32);
        o.rollo = this.img(t.rollo, L.cx, L.mesaY - 30, 0.7).setDepth(31).setVisible(false);
        o.lt = L_BUF;
        o.agarre = false;
        o.maxAlargue = 0;
        o.enMesa = true;
        o.extra = o.segs.concat([o.pomA, o.pomB, o.gancho, o.rollo]);
        o.bufVisible = function (v) { o.segs.concat([o.pomA, o.pomB, o.gancho]).forEach(function (s) { s.setVisible(v); }); o.bufOn = v; };
        void self;
        return o;
    };

    /** La bufanda en reposo sobre la plataforma (de izquierda a derecha desde el gancho). */
    P.bufReiniciar = function (o, onda) {
        var L = this.L;
        for (var i = 0; i <= N_BUF; i++) {
            var n = o.nodos[i];
            n.x = L.gancho.x + i * L_BUF;
            n.y = L.mesaY - 14 - (onda ? Math.sin(i * 0.9) * 22 : 0);
            n.px = n.x; n.py = n.y;
        }
        o.lt = L_BUF;
    };

    P.largoBuf = function (o) {
        var s = 0;
        for (var i = 0; i < N_BUF; i++) s += dist(o.nodos[i].x, o.nodos[i].y, o.nodos[i + 1].x, o.nodos[i + 1].y);
        return s;
    };

    /** Física de la bufanda (Verlet): gancho fijo, el pompón sigue al dedo, la mesa la sostiene. */
    P.fisicaBuf = function (o, dt) {
        var L = this.L, nod = o.nodos;
        var piso = L.mesaY - 14;
        var g = 1300 * dt * dt;
        var tocoPiso = false;
        for (var i = 1; i <= N_BUF; i++) {
            var n = nod[i];
            var vx = (n.x - n.px) * 0.985, vy = (n.y - n.py) * 0.985;
            n.px = n.x; n.py = n.y;
            n.x += vx; n.y += vy + g;
        }
        // el pompón va al dedo
        if (o.agarre && o.dedo) {
            var e = nod[N_BUF];
            var dx = o.dedo.x - L.gancho.x, dy = o.dedo.y - L.gancho.y, d = Math.sqrt(dx * dx + dy * dy);
            var max = N_BUF * L_BUF + (o.elastico === false ? 36 : 340);
            if (d > max) { dx *= max / d; dy *= max / d; }
            e.x = lerp(e.x, L.gancho.x + dx, 0.5);
            e.y = lerp(e.y, L.gancho.y + dy, 0.5);
            o.lt = Math.max(L_BUF, Math.min(max, Math.sqrt(dx * dx + dy * dy)) / N_BUF * 0.98);
        } else {
            o.lt = lerp(o.lt, L_BUF, 1 - Math.exp(-dt * 9));
        }
        nod[0].x = L.gancho.x; nod[0].y = L.gancho.y;
        for (var it = 0; it < 10; it++) {
            for (var k = 0; k < N_BUF; k++) {
                var a = nod[k], b = nod[k + 1];
                var ddx = b.x - a.x, ddy = b.y - a.y, dd = Math.sqrt(ddx * ddx + ddy * ddy) || 0.001;
                var dif = (dd - o.lt) / dd;
                var fa = k === 0 ? 0 : 0.5, fb = k === 0 ? 1 : 0.5;
                if (o.agarre && k + 1 === N_BUF) { fa = k === 0 ? 0 : 1; fb = 0; }
                a.x += ddx * dif * fa; a.y += ddy * dif * fa;
                b.x -= ddx * dif * fb; b.y -= ddy * dif * fb;
            }
            for (var m = 1; m <= N_BUF; m++) {
                if (nod[m].y > piso) {
                    if (nod[m].py <= piso - 3 && m === N_BUF && !o.agarre) tocoPiso = true;
                    nod[m].y = piso;
                    nod[m].px = lerp(nod[m].px, nod[m].x, 0.3);
                }
            }
        }
        if (o.agarre) o.maxAlargue = Math.max(o.maxAlargue || 0, this.largoBuf(o) - N_BUF * L_BUF);
        if (tocoPiso && o.yaEstiro) { sonar("flop"); this.chispas(nod[N_BUF].x, piso, "pelusa", [0xffdeeb, 0xe5dbff], 3, { vel: 70, vida: 0.7, s: 0.5, sube: 20 }); }
    };

    P.dibujarBuf = function (o) {
        var nod = o.nodos;
        for (var i = 0; i < N_BUF; i++) {
            var a = nod[i], b = nod[i + 1], s = o.segs[i];
            var len = dist(a.x, a.y, b.x, b.y);
            s.setPosition((a.x + b.x) / 2, (a.y + b.y) / 2);
            s.rotation = Math.atan2(b.y - a.y, b.x - a.x);
            s.setDisplaySize(len + 3, 44 * (1 - Math.min(0.35, (len - L_BUF) / L_BUF * 0.18)));
        }
        o.pomA.setPosition(nod[0].x, nod[0].y + 16);
        o.pomB.setPosition(nod[N_BUF].x, nod[N_BUF].y);
        o.pomB.rotation = Math.sin(this.t * 6) * 0.2;
    };

    // ------------------------------------------------------------------ entrada del dedo

    P.tocaObjeto = function (o, x, y, margen) {
        if (!o || !o.cont || !o.radio) return false;
        var m = margen == null ? 30 : margen;
        return Math.abs(x - o.cont.x) <= o.radio.x * o.cont.scaleX + m && Math.abs(y - o.cont.y) <= o.radio.y * o.cont.scaleY + m;
    };

    P.puedeTocar = function (demo) {
        if (demo) return true;
        return this.entradaOn && !this.demoActiva && (this.estado === "exploracion" || this.estado === "clasificacion");
    };

    P.bajar = function (x, y, id, demo) {
        var o = this.o;
        if (!o || !this.puedeTocar(demo)) return;
        if (this.puntero && !demo) return;
        this.tQuieto = 0;
        var mec = o.mec;
        var p = { id: id, x: x, y: y, x0: x, y0: y, t0: Date.now(), demo: !!demo, modo: null, hist: [{ x: x, y: y, t: Date.now() }] };
        if (mec === "rascar") {
            if (!this.tocaObjeto(o, x, y, 40)) { this.toqueVacio(demo); return; }
            if (this.estado === "clasificacion" || p.demo && this.demoArrastre) {
                p.modo = "arrastre";
                p.dx = o.cont.x - x; p.dy = o.cont.y - y;
                o.estado = "mano";
                o.cont.setDepth(34);
                sonar("agarrar");
                this.tamanoObj(o, 0.62, 200);
                emitir("agarra", { id: o.id });
            } else {
                p.modo = "rascar";
                this.calorDedo.setPosition(x, y);
            }
        } else if (mec === "presionar") {
            if (this.estado === "clasificacion" && !demo) {
                var lado = this.ladoBalancin(x, y);
                if (lado) { p.modo = "nada"; this.puntero = p; this.inclinar(lado); return; }
            }
            if (!this.tocaObjeto(o, x, y, 20)) { this.toqueVacio(demo); return; }
            p.modo = "presion";
            if (o.twInflar) { try { o.twInflar.remove(); } catch (e) { /* ya terminó */ } o.twInflar = null; }
            o.pres = { t0: Date.now() };
            if (o.clase === "aspero") {
                // lo áspero no se hunde: está duro y rasposo
                o.vib = 1;
                o.squash = 0.06;
                sonar("toc");
                this.chispas(x, y, "estrella", [0xced4da, 0xffffff], 3, { vel: 90, vida: 0.5, s: 0.4 });
                this.chispas(x, y, "roca", [0x868e96, 0x8d6340], 2, { vel: 80, grav: 300, vida: 0.7, s: 0.4, giro: 6 });
                this.amb.act = 1;
                this.amb.tonoObj = -1;
            } else {
                this.colocarHoyo(o, x, y);
                sonar("hundir", 0.5);
                this.chispas(x, y, "pelusa", [0xffffff, 0xffdeeb], 3, { vel: 60, vida: 0.7, s: 0.5, sube: 20 });
            }
        } else if (mec === "lupa") {
            if (this.estado === "clasificacion" && !demo) {
                var dest = this.destinoEn(x, y, true) || (y > 470 && Math.abs(x - this.L.cx) > 120 ? (x < this.L.cx ? "suave" : "aspero") : null);
                if (dest) { p.modo = "nada"; this.puntero = p; this.llamarGrua(dest); return; }
                if (this.tocaObjeto(o, x, y, 20)) emitir("toqueObjeto", {});
                return;
            }
            var lente = this.lenteLupa(o);
            if (dist(x, y, lente.x, lente.y) < lente.r + 60 || this.tocaObjeto(o, x, y, 40)) {
                p.modo = "lupa";
                p.dx = 0; p.dy = -24;
                o.lupaActiva = true;
                sonar("lupa");
                this.animar({ targets: o.lupa, rotation: 0, duration: 200 });
            } else { this.toqueVacio(demo); return; }
        } else if (mec === "estirar") {
            if (this.estado === "clasificacion" && o.rollado) {
                if (dist(x, y, o.rollo.x, o.rollo.y) > 130 || o.volando) { this.toqueVacio(demo); return; }
                p.modo = "lanzar";
                p.dx = o.rollo.x - x; p.dy = o.rollo.y - y;
                sonar("agarrar");
                emitir("agarra", { id: o.id });
            } else {
                var cerca = false;
                for (var i = 3; i <= N_BUF; i++) if (dist(x, y, o.nodos[i].x, o.nodos[i].y) < 70) cerca = true;
                if (!cerca) { this.toqueVacio(demo); return; }
                p.modo = "estirar";
                o.agarre = true;
                o.dedo = { x: x, y: y };
                o.maxAlargue = 0;
                sonar("agarrar");
            }
        }
        this.puntero = p;
    };

    P.toqueVacio = function (demo) { if (!demo) emitir("toqueVacio", { estado: this.estado }); };

    P.mover = function (x, y, id, demo) {
        var p = this.puntero, o = this.o;
        if (!p || p.id !== id || !o) return;
        if (!demo && p.demo) return;
        this.tQuieto = 0;
        var dx = x - p.x, dy = y - p.y, d = Math.sqrt(dx * dx + dy * dy);
        p.x = x; p.y = y;
        p.hist.push({ x: x, y: y, t: Date.now() });
        if (p.hist.length > 8) p.hist.shift();
        if (p.modo === "rascar") this.rascarEn(o, x, y, d, p.demo);
        else if (p.modo === "arrastre") {
            o.tx = x + p.dx; o.ty = y + p.dy;
            this.revisarCerca(x, y, p.demo);
        } else if (p.modo === "presion") {
            if (o.clase === "aspero") { if (d > 6 && Math.random() < 0.3) { sonar("rasc", 0.5); o.vib = 0.6; } return; }
            this.colocarHoyo(o, x, y);
            if (d > 2 && Math.random() < 0.3) sonar("hundir", 0.3);
            this.revisarPuntos(o, x, y, p.demo);
        } else if (p.modo === "lupa") {
            o.lupa.x = lerp(o.lupa.x, x + p.dx, 0.6);
            o.lupa.y = lerp(o.lupa.y, y + p.dy, 0.6);
            if (d > 4) { this.amb.act = Math.min(1, this.amb.act + 0.05); this.amb.hojas = Math.min(1, this.amb.hojas + 0.05); }
            if (!p.demo) this.revisarZonas(o);
        } else if (p.modo === "estirar") {
            o.dedo = { x: x, y: y };
            var al = this.largoBuf(o) - N_BUF * L_BUF;
            // lo áspero casi no se alarga: cuenta lo que el dedo tira
            o.maxAlargue = Math.max(o.maxAlargue, al, o.elastico === false ? dist(x, y, p.x0, p.y0) * 0.8 : 0);
            if (d > 3 && o.elastico === false) {
                sonar("rasc", 0.7);
                sonar("corteza");
                o.tenso = 1;
                this.amb.act = Math.min(1, this.amb.act + 0.04);
                this.amb.tonoObj = -1;
                if (Math.random() < 0.35) { var nr = o.nodos[1 + Math.floor(Math.random() * (N_BUF - 1))]; this.chispas(nr.x, nr.y, "roca", [0xc9a65a, 0x8a5a2b, 0xe0c08f], 1, { vel: 80, grav: 300, vida: 0.8, s: 0.35, giro: 6 }); }
            } else if (d > 3) {
                this.amb.tonoObj = 1;
                sonar("estirar", clamp(al / 320, 0, 1));
                this.amb.act = Math.min(1, this.amb.act + 0.04);
                if (Math.random() < 0.25) { var nn = o.nodos[Math.floor(Math.random() * N_BUF)]; this.chispas(nn.x, nn.y, "pelusa", [0xffdeeb, 0xe5dbff, 0xffffff], 1, { vel: 50, vida: 0.9, s: 0.45, sube: 25 }); }
            }
        } else if (p.modo === "lanzar") {
            o.rollo.x = x + p.dx; o.rollo.y = y + p.dy;
            o.rollo.rotation = clamp(dx * 0.02, -0.4, 0.4);
            this.revisarCerca(x, y, p.demo);
        }
    };

    P.subir = function (x, y, id, demo) {
        var p = this.puntero, o = this.o;
        if (!p || p.id !== id) return;
        if (!demo && p.demo) return;
        this.puntero = null;
        if (!o) return;
        if (p.modo === "rascar") {
            if (!p.demo) R.rascar(o.ex, 0, true);
            this.tweens.add({ targets: this.calorDedo, alpha: 0, duration: 300 });
        } else if (p.modo === "arrastre") {
            this.ponerCerca(null);
            var dest = p.demo ? null : this.destinoSoltar(x, y);
            if (dest) this.clasificar(dest);
            else this.devolver(o);
        } else if (p.modo === "presion") {
            var ms = Date.now() - (o.pres ? o.pres.t0 : Date.now());
            o.pres = null;
            if (o.clase === "aspero") sonar("tac");
            else this.inflar(o);
            if (!p.demo) this.registrar(R.presionar(o.ex, ms), "presion");
        } else if (p.modo === "lupa") {
            // la lupa se queda donde la dejó (y se sigue viendo por ella)
        } else if (p.modo === "estirar") {
            o.agarre = false;
            o.dedo = null;
            o.yaEstiro = true;
            if (o.maxAlargue > 40) sonar(o.elastico === false ? "tac" : "flop");
            if (!p.demo) this.registrar(R.estirada(o.ex, o.maxAlargue), "estirada");
        } else if (p.modo === "lanzar") {
            this.ponerCerca(null);
            this.soltarRollo(o, p, x, y);
        }
    };

    /** Registra un gesto de exploración (nunca en la demo). */
    P.registrar = function (res, tipo) {
        var o = this.o;
        if (!o || !res) return;
        if (res.nuevo) {
            var av = R.avance(o.ex);
            this.focos(o.ex.cuenta, o.clase === "suave" ? 0xff8cc6 : 0x69db7c);
            this.indicador((o.clase === "suave" ? -1 : 1) * av);
            this.amb.act = 1;
            this.amb.tonoObj = o.clase === "suave" ? 1 : -1;
            sonar("brillo");
            emitir("explora", { tipo: tipo, cuenta: o.ex.cuenta, meta: o.ex.meta, avance: av, primera: o.ex.cuenta === 1, clase: o.clase, prota: o.prota, id: o.id });
        }
        if (res.listo && this.estado === "exploracion") this.aClasificar();
    };

    /** Terminó de explorar: el objeto queda listo para clasificarse (cada reto a su manera). */
    P.aClasificar = function () {
        var o = this.o, self = this, L = this.L;
        this.cambiarEstado("clasificacion");
        this.ayudas = 0;
        o.brillo = 1;
        this.estrellas(o.cont.x, o.cont.y - 60, 8, o.clase === "suave" ? [0xffc9de, 0xffffff, 0xffd43b] : [0xb2f2bb, 0xffffff, 0xffd43b]);
        if (o.mec === "presionar") this.mostrarBalancin(o, true);
        else if (o.mec === "lupa") {
            o.lupaActiva = false;
            this.puntero = null;
            this.animar({ targets: o.lupa, x: L.lupaReposo.x, y: L.lupaReposo.y, rotation: -0.25, duration: 500, ease: "Sine.InOut" }).then(function () {
                self.tweens.add({ targets: [o.lupa, o.vista], alpha: 0, duration: 400 });
            });
            this.entraGrua();
            this.cSuave.cerca = 0.5; this.cAspero.cerca = 0.5;
            setTimeout(function () { if (self.estado === "clasificacion") { self.cSuave.cerca = 0; self.cAspero.cerca = 0; } }, 1200);
        } else if (o.mec === "estirar") this.enrollar(o);
        emitir("explorado", { id: o.id, clase: o.clase, prota: o.prota });
    };

    // ---- reto 1: rascar

    P.rascarEn = function (o, x, y, d, demo) {
        if (!this.tocaObjeto(o, x, y, 20)) { this.calorDedo.alpha = Math.max(0, this.calorDedo.alpha - 0.1); return; }
        if (d < 1.5) return;
        var vel = clamp(d / 22, 0, 1);
        if (o.clase === "suave") {
            // lo suave no raspa: el dedo resbala, salen pelusitas y suena afelpado
            this.estela.push({ x: x, y: y, t: this.t, suave: true });
            o.wob = (o.wob || 0) + (Math.random() - 0.5) * 0.015;
            sonar(Math.random() < 0.5 ? "seda" : "fluff");
            if (Math.random() < 0.5) this.chispas(x, y, "pelusa", [0xffffff, 0xffdeeb, 0xe5dbff], 1, { vel: 40, sube: 30, vida: 1.1, s: 0.4, disp: 14, depth: 35, mece: 1 });
            if (Math.random() < 0.2) this.chispas(x, y, "corazon", [0xff8cc6, 0xffc9de], 1, { vel: 40, sube: 50, vida: 1, s: 0.35, depth: 35 });
            this.amb.act = Math.min(1, this.amb.act + 0.04);
            this.amb.tonoObj = 1;
            if (!demo) this.registrar(R.rascar(o.ex, d, false), "trazo");
            return;
        }
        this.estela.push({ x: x, y: y, t: this.t });
        this.calorDedo.setPosition(x, y);
        this.calorDedo.alpha = Math.min(0.8, this.calorDedo.alpha + 0.12);
        o.vib = Math.min(1, o.vib + 0.12);
        o.wob = (o.wob || 0) + (Math.random() - 0.5) * 0.02;
        sonar("rasc", vel);
        if (Math.random() < 0.7) this.chispas(x, y, "mota", [0xd9a46a, 0xc08a52, 0xf3d9ad, 0x8a5a2b], 1 + (vel > 0.5 ? 1 : 0), { vel: 70, grav: 150, vida: 0.9, s: 0.32, disp: 14, depth: 35, aspira: Math.random() < 0.35 });
        if (Math.random() < 0.3) this.chispas(x, y, "chispa", [0xfff3bf, 0xffd43b], 1, { vel: 90, vida: 0.5, s: 0.4, add: true, depth: 35 });
        this.amb.act = Math.min(1, this.amb.act + 0.04);
        this.amb.tonoObj = -1;
        this.amb.polvo = 1;
        if (!demo) this.registrar(R.rascar(o.ex, d, false), "trazo");
    };

    P.tamanoObj = function (o, s, ms) {
        var self = this;
        o.sObj = s;
        if (!ms) { o.s = s; o.cont.setScale(s); return Promise.resolve(); }
        var k = { v: o.s };
        return this.animar({ targets: k, v: s, duration: ms, ease: "Sine.Out", onUpdate: function () { o.s = k.v; } }).then(function () { void self; });
    };

    P.revisarCerca = function (x, y, demo) {
        var d = this.destinoEn(x, y, true);
        this.ponerCerca(d);
        if (d && d !== this.ultimoCerca && !demo) emitir("cerca", { destino: d });
        this.ultimoCerca = d;
    };
    P.ponerCerca = function (d) {
        this.cSuave.cerca = d === "suave" ? 1 : 0;
        this.cAspero.cerca = d === "aspero" ? 1 : 0;
        if (!d) this.ultimoCerca = null;
    };

    P.devolver = function (o) {
        var self = this;
        o.estado = "volviendo";
        o.tx = null;
        sonar("soltar");
        this.tamanoObj(o, 1, 300);
        return this.animar({ targets: o.cont, x: o.home.x, y: o.home.y, duration: 380, ease: "Back.Out" }).then(function () {
            o.estado = "listo";
            o.cont.setDepth(30);
            o.squash = 0.2;
            sonar("tac");
            void self;
        });
    };

    // ---- reto 2: presionar

    P.colocarHoyo = function (o, x, y) {
        var lx = clamp((x - o.cont.x) / o.cont.scaleX, -130, 130), ly = clamp((y - o.cont.y) / o.cont.scaleY, -80, 80);
        o.hoyo.setPosition(lx, ly + 4);
        o.arrugas.setPosition(lx, ly + 2);
    };

    P.revisarPuntos = function (o, x, y, demo) {
        if (demo) return;
        var self = this;
        o.puntos.forEach(function (pt) {
            if (pt.visto) return;
            var wx = o.cont.x + pt.x * o.cont.scaleX, wy = o.cont.y + pt.y * o.cont.scaleY;
            if (dist(x, y, wx, wy) < 55) {
                pt.visto = true;
                sonar("campanilla");
                sonar("puff");
                self.chispas(wx, wy - 10, "plumita", [0xffffff, 0xffdeeb, 0xe5dbff], 9, { vel: 160, ang: -Math.PI / 2, abre: 2.2, grav: 40, vida: 2.4, s: 0.8, giro: 2, mece: 1, depth: 46 });
                self.estrellas(wx, wy, 4, [0xffc9de, 0xffffff]);
                emitir("punto", { quedan: o.puntos.filter(function (q) { return !q.visto; }).length });
            }
        });
    };

    P.inflar = function (o) {
        var self = this;
        var k = { v: o.prof };
        if (o.prof > 0.15) sonar("fuuu");
        o.squash = 0.35 * o.prof;
        o.twInflar = this.tweens.add({ targets: k, v: 0, duration: 820, ease: "Elastic.Out", onUpdate: function () { if (!o.pres) o.prof = Math.max(0, k.v); } });
        this.chispas(o.cont.x + (Math.random() - 0.5) * 160, o.cont.y - 60, "plumita", [0xffffff, 0xffdeeb], 2, { vel: 60, ang: -Math.PI / 2, abre: 1.4, grav: 30, vida: 2, s: 0.6, mece: 1, depth: 46 });
        void self;
    };

    P.mostrarBalancin = function (o, on) {
        var self = this;
        [o.bandeja].concat(o.pads).forEach(function (im, i) {
            self.tweens.add({ targets: im, alpha: on ? 1 : 0, duration: 400, delay: i * 80 });
        });
        if (on) o.pads.forEach(function (pd) { var s0 = pd.__s; self.escalar(pd, s0 * 0.4); self.tweens.add({ targets: pd, scale: s0 / kz(pd.texture.key), duration: 520, ease: "Back.Out" }); });
        o.balancin = on;
    };

    /** ¿Tocó un lado del balancín (botón grande o el contenedor)? */
    P.ladoBalancin = function (x, y) {
        var o = this.o, L = this.L;
        if (!o || !o.balancin) return null;
        if (dist(x, y, L.pads[0].x, L.pads[0].y) < 82) return "suave";
        if (dist(x, y, L.pads[1].x, L.pads[1].y) < 82) return "aspero";
        return this.destinoEn(x, y, false);
    };

    /** Inclina el balancín: la almohada rueda hacia ese lado y vuela a su contenedor. */
    P.inclinar = function (lado) {
        var o = this.o, self = this, L = this.L;
        if (!o || this.estado !== "clasificacion") return;
        this.cambiarEstado("animando");
        var s = lado === "suave" ? -1 : 1;
        var pad = o.pads[lado === "suave" ? 0 : 1];
        this.tweens.add({ targets: pad, scale: pad.scale * 0.85, duration: 100, yoyo: true });
        sonar("boton");
        sonar("madera");
        this.animar({ targets: o.bandeja, rotation: s * 0.22, duration: 380, ease: "Sine.Out" });
        return this.recorrer(520, "Sine.In", function (t) {
            o.cont.x = lerp(o.home.x, o.home.x + s * 150, t);
            o.cont.y = lerp(o.home.y, o.home.y + 34, t);
            o.cont.rotation = s * 0.22 + s * t * 0.5;
        }).then(function () {
            self.tweens.add({ targets: o.bandeja, rotation: 0, duration: 500, ease: "Back.Out" });
            self.clasificar(lado);
            void L;
        });
    };

    // ---- reto 3: la lupa y la grúa

    P.revisarZonas = function (o) {
        var lente = this.lenteLupa(o), self = this;
        o.zonas.forEach(function (z) {
            if (z.visto) return;
            var wx = o.cont.x + z.x * o.cont.scaleX, wy = o.cont.y + z.y * o.cont.scaleY;
            var hx = z.id === "hormiga" ? o.cont.x + o.hormiga.x * o.cont.scaleX : wx;
            var hy = z.id === "hormiga" ? o.cont.y + o.hormiga.y * o.cont.scaleY : wy;
            if (dist(lente.x, lente.y, hx, hy) < lente.r * 0.62) {
                z.visto = true;
                if (o.clase === "suave") {
                    sonar("fluff");
                    sonar("campanilla");
                    self.chispas(hx, hy, "pelusa", [0xffffff, 0xffdeeb, 0xe5dbff], 7, { vel: 90, sube: 40, vida: 1.2, s: 0.55, depth: 37, mece: 1 });
                    self.chispas(hx, hy, "corazon", [0xff8cc6, 0xffc9de], 3, { vel: 80, sube: 50, vida: 1, s: 0.4, depth: 37 });
                } else {
                    sonar("descubre");
                    self.chispas(hx, hy, "roca", [0x8d6340, 0x5c3a1e, 0xc08a52], 7, { vel: 160, grav: 400, vida: 0.9, s: 0.6, giro: 6, depth: 37 });
                }
                self.chispas(hx, hy, "chispa", [0xffffff, 0xffd43b], 6, { vel: 120, vida: 0.6, s: 0.6, add: true, depth: 37 });
                self.amb.enredObj = Math.min(1, self.amb.enredObj + 0.25);
                if (z.id === "hormiga") { o.hormigaSalta = 1; }
                self.registrar(R.zona(o.ex, z.id), "zona");
                emitir("zona", { id: z.id, clase: o.clase, prota: o.prota, cuenta: o.ex.cuenta });
            }
        });
    };

    P.entraGrua = function () {
        var L = this.L, gr = this.grua, self = this;
        gr.vis = 1;
        gr.x = L.W + 120;
        gr.y = L.rielY + 50;
        gr.abre = 1;
        [this.gruaCarro].concat(this.pinzas).forEach(function (im) { im.alpha = 1; });
        sonar("grua", 1.2);
        return this.animar({ targets: gr, x: L.cx, duration: 1200, ease: "Sine.Out" }).then(function () {
            return self.animar({ targets: gr, y: self.o.cont.y - 170, duration: 600, ease: "Sine.Out" });
        });
    };

    P.saleGrua = function () {
        var L = this.L, gr = this.grua, self = this;
        sonar("grua", 1);
        return this.animar({ targets: gr, y: L.rielY + 50, duration: 400 }).then(function () {
            return self.animar({ targets: gr, x: L.W + 140, duration: 900, ease: "Sine.In" });
        }).then(function () { gr.vis = 0; [self.gruaCarro].concat(self.pinzas).forEach(function (im) { im.alpha = 0; }); });
    };

    /** El niño eligió un contenedor: la grúa baja, agarra el tronco y lo lleva. */
    P.llamarGrua = function (dest) {
        var o = this.o, gr = this.grua, self = this, L = this.L;
        if (!o || this.estado !== "clasificacion") return;
        this.cambiarEstado("animando");
        var c = dest === "suave" ? this.cSuave : this.cAspero;
        c.salto = 1;
        c.glowFijo = 1;
        sonar("boton");
        emitir("elige", { destino: dest });
        sonar("grua", 0.6);
        return this.animar({ targets: gr, x: o.cont.x, y: o.cont.y - 118, duration: 420, ease: "Sine.InOut" }).then(function () {
            sonar("pinza");
            return self.animar({ targets: gr, abre: 0, duration: 220 });
        }).then(function () {
            gr.lleva = o;
            o.estado = "grua";
            o.sombra.alpha = 0;
            sonar("grua", 0.6);
            return self.animar({ targets: gr, y: L.rielY + 120, duration: 480, ease: "Sine.InOut" });
        }).then(function () {
            var b = self.boca(dest);
            sonar("grua", 0.8);
            return self.animar({ targets: gr, x: b.x, duration: 720, ease: "Sine.InOut" });
        }).then(function () {
            c.glowFijo = 0;
            self.clasificar(dest);
        });
    };

    // ---- reto 4: la bufanda

    /** Se enrolla como un bollito para lanzarla. */
    P.enrollar = function (o) {
        var self = this, L = this.L;
        o.agarre = false;
        this.puntero = null;
        o.rolloHome = { x: L.cx, y: L.mesaY - 30 };
        var ini = o.nodos.map(function (n) { return { x: n.x, y: n.y }; });
        sonar("seda");
        return this.recorrer(600, "Sine.In", function (t) {
            o.nodos.forEach(function (n, i) {
                var a = i * 0.9 + t * 8, r = (1 - t) * 0 + 40 * (1 - t);
                n.x = lerp(ini[i].x, L.cx + Math.cos(a) * r, t); n.y = lerp(ini[i].y, L.mesaY - 30 + Math.sin(a) * r * 0.5, t);
                n.px = n.x; n.py = n.y;
            });
        }).then(function () {
            o.bufVisible(false);
            o.gancho.setVisible(true);
            o.rollado = true;
            o.rollo.setVisible(true).setPosition(L.cx, L.mesaY - 30);
            self.escalar(o.rollo, 0.3);
            o.rollo.rotation = 0;
            sonar("puff");
            self.chispas(L.cx, L.mesaY - 30, "pelusa", [0xffdeeb, 0xe5dbff, 0xffffff], 8, { vel: 120, vida: 0.9, s: 0.6 });
            return self.animar({ targets: o.rollo, scale: 0.7 / kz(o.rollo.texture.key), duration: 420, ease: "Back.Out" });
        }).then(function () { o.rolloHome = { x: L.cx, y: L.mesaY - 30 }; });
    };

    /** Al soltar el bollito: va al contenedor sobre el que quedó, o hacia el lado del gesto; un gesto flojo vuelve. */
    P.soltarRollo = function (o, p, x, y) {
        var self = this;
        var dest = this.destinoSoltar(x, y);
        var h = p.hist, vx = 0;
        if (h.length >= 2) {
            var a = h[0], b = h[h.length - 1];
            var dt = Math.max(16, b.t - a.t) / 1000;
            vx = (b.x - a.x) / dt;
        }
        if (!dest && !p.demo) dest = R.direccion(x - p.x0, vx, S.juego.lanzaDx, S.juego.lanzaV);
        if (p.demo) dest = null;
        if (!dest) {
            if (!p.demo) emitir("debil", {});
            sonar("flop");
            return this.animar({ targets: o.rollo, x: o.rolloHome.x, y: o.rolloHome.y, rotation: 0, duration: 420, ease: "Back.Out" });
        }
        this.cambiarEstado("animando");
        o.volando = true;
        var b = this.boca(dest);
        var desde = { x: o.rollo.x, y: o.rollo.y };
        sonar("vuelo");
        return this.recorrer(620, "Sine.InOut", function (t) {
            o.rollo.x = lerp(desde.x, b.x, t);
            o.rollo.y = lerp(desde.y, b.y - 30, t) - Math.sin(t * Math.PI) * 120;
            o.rollo.rotation = t * 7 * (dest === "suave" ? -1 : 1);
        }).then(function () { o.volando = false; self.clasificar(dest); });
    };

    // ------------------------------------------------------------------ clasificación

    P.clasificar = function (destino) {
        var o = this.o, self = this;
        if (!o) return;
        this.cambiarEstado("animando");
        this.pista(null);
        var ok = R.validar(o.clase, destino);
        if (ok) {
            o.estado = "hecho";
            var i = S.nivel;
            if (R.marcar(this.prog, (S.reto && S.reto.id) + ":" + o.idx)) { this.progReto.n++; this.progReto.clases.push(o.clase); }
            var quedan = this.progReto.total - this.progReto.n;
            if (!quedan) this.retosHechos[S.reto.id] = true;
            var anim = this.animCorrecto(o).then(function () { if (!quedan) self.cambiarEstado("completado"); });
            emitir("correcto", { id: o.id, clase: o.clase, reto: i, anim: anim, prota: o.prota, quedan: quedan, progreso: this.progReto.n });
        } else {
            this.errores++;
            var vuelta = this.animIncorrecto(o, destino).then(function () {
                if (self.estado === "animando") self.cambiarEstado("clasificacion");
                o.estado = "listo";
            });
            emitir("incorrecto", { id: o.id, clase: o.clase, destino: destino, errores: this.errores, anim: vuelta });
        }
    };

    P.animCorrecto = function (o) {
        if (!o.prota) {
            if (o.mec === "lupa") return this.correctoGrua(o);
            if (o.mec === "presionar") this.mostrarBalancin(o, false);
            var im = o.mec === "estirar" ? o.rollo : o.cont;
            return o.clase === "suave" ? this.aTobogan(o, im) : this.aTrampilla(o, im);
        }
        if (o.mec === "rascar") return this.correctoLija(o);
        if (o.mec === "presionar") return this.correctoAlmohada(o);
        if (o.mec === "lupa") return this.correctoTronco(o);
        return this.correctoBufanda(o);
    };

    P.animIncorrecto = function (o, destino) {
        if (o.mec === "rascar") return this.incorrectoLija(o, destino);
        if (o.mec === "presionar") return this.incorrectoBalancin(o, destino);
        if (o.mec === "presionar") return this.incorrectoAlmohada(o, destino);
        if (o.mec === "lupa") return this.incorrectoTronco(o, destino);
        return this.incorrectoBufanda(o, destino);
    };

    /**
     * Lo suave va por el tobogán: rampa, cojín y se queda en el montoncito de nubes junto al cojín.
     * `im` es el contenedor del objeto o el bollito de la cuerda; se separa del objeto para que no se borre.
     */
    P.aTobogan = function (o, im) {
        var self = this, c = this.cSuave, b = this.boca("suave"), T = D.TOBOGAN;
        if (im === o.cont) o.cont = null;
        if (o.extra) o.extra = o.extra.filter(function (e) { return e !== im; });
        c.glowFijo = 1;
        sonar("fuushBoing");
        var s0x = im.scaleX, s0y = im.scaleY;
        var esc = function (m) { im.setScale(s0x * m, s0y * m); };
        im.setDepth(41);
        var desde = { x: im.x, y: im.y };
        return this.recorrer(380, "Sine.Out", function (t) {
            im.x = lerp(desde.x, b.x, t);
            im.y = lerp(desde.y, b.y - 40, t) - Math.sin(t * Math.PI) * 50;
            esc(lerp(1, 0.42, t));
        }).then(function () {
            return self.recorrer(900, "Sine.In", function (t) {
                var p = self.puntoTobogan(t);
                im.setPosition(p.x, p.y - 14);
                im.rotation = t * Math.PI * 2;
                if (Math.random() < 0.4) self.chispas(p.x, p.y - 10, "pelusa", [0xffffff, 0xffdeeb], 1, { vel: 30, vida: 0.8, s: 0.4 });
            });
        }).then(function () {
            var p = self.puntoTobogan("cojin");
            im.rotation = 0;
            sonar("puff");
            self.chispas(p.x, p.y - 10, "pelusa", [0xffffff, 0xffdeeb, 0xfcc2d7], 8, { vel: 120, sube: 40, vida: 1.1, s: 0.6 });
            var n = self.pila.length;
            var lugar = { x: T.cojin.x + 34 + (n % 4) * 30 - 30, y: T.cojin.y - 16 - Math.floor(n / 4) * 22 };
            var dst = self.puntoTobogan(lugar);
            var ini = { x: im.x, y: im.y };
            return self.recorrer(560, "Sine.InOut", function (t) {
                im.x = lerp(ini.x, dst.x, t);
                im.y = lerp(ini.y, dst.y, t) - Math.sin(t * Math.PI) * 70;
                esc(lerp(0.42, 0.3, t));
            }).then(function () {
                im.setDepth(25);
                self.pila.push({ im: im, lugar: lugar });
                sonar("campanilla");
                self.celebrarAcierto("suave");
                self.chispas(dst.x, dst.y - 20, "corazon", [0xff8cc6, 0xf06595, 0xffc9de], 6, { vel: 110, sube: 60, vida: 1.3, s: 0.5, depth: 46 });
                c.salto = 1.1;
                c.glowFijo = 0;
                return sleep(300);
            });
        });
    };

    /** Lo áspero cae por la trampilla: se abre, entra raspando, retumba y se enciende el foco verde. */
    P.aTrampilla = function (o, im) {
        var self = this, c = this.cAspero, b = this.boca("aspero");
        c.abreObj = 1;
        c.glowFijo = 1;
        sonar("madera");
        var s0x = im.scaleX, s0y = im.scaleY;
        var esc = function (m) { im.setScale(s0x * m, s0y * m); };
        var desde = { x: im.x, y: im.y };
        var conObjeto = im === o.cont;
        return this.recorrer(300, "Sine.Out", function (t) {
            im.x = lerp(desde.x, b.x, t);
            im.y = lerp(desde.y, b.y - 60, t) - Math.sin(t * Math.PI) * 40;
            if (!conObjeto) esc(lerp(1, 0.5, t));
        }).then(function () {
            if (conObjeto) self.tamanoObj(o, 0.4, 160);
            im.setDepth(23);
            if (o.sombra) o.sombra.alpha = 0;
            sonar("corteza");
            return self.animar({ targets: im, y: b.y + 70, duration: 380, ease: "Sine.In" });
        }).then(function () {
            im.setVisible(false);
            c.vib = 1;
            self.rocas.forEach(function (r) { r.vib = 1; });
            sonar("piedra");
            self.chispas(b.x, b.y, "roca", [0x2b8a3e, 0x868e96, 0x5c940d, 0x8d6340], 10, { vel: 200, ang: -Math.PI / 2, abre: 1.6, grav: 520, vida: 1, s: 0.8, giro: 6 });
            self.encenderFoco();
            sonar("clackDing");
            self.celebrarAcierto("aspero");
            c.abreObj = 0;
            c.glowFijo = 0;
            return sleep(500);
        });
    };

    /** Reto 3: la grúa deja el objeto en su contenedor (lo suave baja por el tobogán). */
    P.correctoGrua = function (o) {
        var self = this, gr = this.grua, b = this.boca(o.clase);
        sonar("grua", 0.5);
        return this.animar({ targets: gr, y: b.y - 150, duration: 450, ease: "Sine.In" }).then(function () {
            sonar("pinza");
            gr.abre = 1;
            gr.lleva = null;
            self.saleGrua();
            return o.clase === "suave" ? self.aTobogan(o, o.cont) : self.aTrampilla(o, o.cont);
        });
    };

    /** Reto 2: rebota en el contenedor equivocado y vuelve a su balancín. */
    P.incorrectoBalancin = function (o, destino) {
        var self = this;
        o.squash = 0.4;
        return this.reboteEn(o.cont, destino).then(function () { return self.volverA(o, o.home, o.s); }).then(function () { o.cont.rotation = 0; });
    };

    /** Brillo general de acierto en el escáner. */
    P.celebrarAcierto = function (clase) {
        var L = this.L;
        this.amb.maquina = 1;
        this.amb.act = 1;
        this.amb.luzObj = 1;
        this.haloPantalla.alpha = 1;
        this.estrellas(L.pantalla.x, L.pantalla.y, 8, clase === "suave" ? [0xffc9de, 0xffd43b, 0xffffff] : [0xb2f2bb, 0xffd43b, 0xffffff]);
        sonar("acierto");
    };

    P.encenderFoco = function () {
        var c = this.cAspero;
        c.luz = 1;
        c.foco.setTint(0x69db7c);
        this.chispas(c.foco.x, c.foco.y, "chispa", [0xb2f2bb, 0xffffff], 8, { vel: 120, vida: 0.7, s: 0.6, add: true, depth: 46 });
    };

    // ---- correcto / incorrecto: lija

    P.correctoLija = function (o) {
        var self = this, c = this.cAspero, b = this.boca("aspero");
        c.abreObj = 1;
        c.glowFijo = 1;
        o.tx = null;
        sonar("madera");
        return this.animar({ targets: o.cont, x: b.x, y: b.y - 60, duration: 260, ease: "Sine.Out" })
            .then(function () { return self.tamanoObj(o, 0.4, 180); })
            .then(function () {
                o.cont.setDepth(23);
                o.sombra.alpha = 0;
                sonar("corteza");
                return self.animar({ targets: o.cont, y: b.y + 60, duration: 360, ease: "Sine.In" });
            })
            .then(function () {
                c.vib = 1;
                sonar("piedra");
                self.chispas(b.x, b.y, "roca", [0x2b8a3e, 0x868e96, 0x5c940d, 0x8d6340], 10, { vel: 200, ang: -Math.PI / 2, abre: 1.6, grav: 520, vida: 1, s: 0.8, giro: 6 });
                // el bloque rugoso sube de la trampilla
                var y0 = b.y + 10, y1 = b.y - 92;
                var bR = self.img("bloqueRugoso", b.x, y0, 0.2).setDepth(27);
                var bP = self.img("bloquePulido", b.x, y0, 0.2).setDepth(28).setAlpha(0);
                o.extra = (o.extra || []).concat([bR, bP]);
                o.bloques = [bR, bP];
                sonar("vuelo");
                return self.recorrer(520, "Back.Out", function (t) {
                    bR.y = bP.y = lerp(y0, y1, t);
                    self.escalar(bR, lerp(0.2, 0.95, t)); self.escalar(bP, lerp(0.2, 0.95, t));
                });
            })
            .then(function () {
                // la lija vuelve a salir y pule el bloque en tiempo real
                var bR = o.bloques[0], bP = o.bloques[1];
                o.cont.setDepth(29).setVisible(true);
                o.cont.setPosition(bR.x, bR.y - 40);
                self.tamanoObj(o, 0.34, 0);
                o.cont.rotation = 0;
                return self.recorrer(2300, "Linear", function (t) {
                    var ida = Math.sin(t * Math.PI * 9);
                    o.cont.x = bR.x + ida * 62;
                    o.cont.y = bR.y - 30 + Math.abs(Math.cos(t * Math.PI * 9)) * 4;
                    o.cont.rotation = ida * 0.06;
                    bP.alpha = clamp(t * 1.15, 0, 1);
                    if (Math.random() < 0.5) {
                        self.chispas(o.cont.x + ida * 40, bR.y - 34, "viruta", [0xf3d9ad, 0xe8c28f, 0xd9a46a], 1, { vel: 150, ang: -Math.PI / 2 + ida * 0.8, abre: 1, grav: 420, vida: 1, s: 0.7, giro: 8, depth: 46 });
                        self.chispas(o.cont.x, bR.y - 30, "mota", [0xf3d9ad, 0xd9a46a], 1, { vel: 50, sube: 30, vida: 1.1, s: 0.35, depth: 46, aspira: true });
                    }
                    if (Math.random() < 0.18) sonar("rasc", 0.8);
                });
            })
            .then(function () {
                var bP = o.bloques[1];
                o.cont.setVisible(false);
                self.encenderFoco();
                sonar("clackDing");
                self.celebrarAcierto("aspero");
                self.chispas(bP.x, bP.y, "chispa", [0xffffff, 0xfff3bf], 12, { vel: 200, vida: 0.8, s: 0.8, add: true, depth: 46 });
                self.tweens.add({ targets: bP, scale: bP.scale * 1.15, duration: 200, yoyo: true });
                c.abreObj = 0;
                c.glowFijo = 0;
                return sleep(700);
            })
            .then(function () {
                // el bloque pulido va a la repisa de trofeos
                var bP = o.bloques[1], bR = o.bloques[0];
                bR.setVisible(false);
                return self.aTrofeo(bP, 0.42);
            });
    };

    /** Lleva una imagen a su lugar en la repisa de trofeos. */
    P.aTrofeo = function (im, s) {
        var self = this, i = this.trofeos.length, dst = this.lugarTrofeo(i);
        var desde = { x: im.x, y: im.y }, s0 = im.__s;
        im.setDepth(9);
        this.trofeos.push(im);
        if (this.o && this.o.extra) this.o.extra = this.o.extra.filter(function (e) { return e !== im; });
        sonar("vuelo");
        return this.recorrer(800, "Sine.InOut", function (t) {
            im.x = lerp(desde.x, dst.x, t);
            im.y = lerp(desde.y, dst.y, t) - Math.sin(t * Math.PI) * 90;
            self.escalar(im, lerp(s0, s, t));
        }).then(function () {
            sonar("colgar");
            self.estrellas(dst.x, dst.y, 6);
        });
    };

    P.incorrectoLija = function (o, destino) {
        var self = this;
        o.tx = null;
        return this.reboteEn(o.cont, destino).then(function () { return self.volverA(o, o.home, 1); });
    };

    /** Rebote amable en la boca del contenedor equivocado (nada se pierde). */
    P.reboteEn = function (obj, destino) {
        var self = this, b = this.boca(destino);
        var c = destino === "suave" ? this.cSuave : this.cAspero;
        if (destino === "aspero") c.abreObj = 0.4;
        return this.animar({ targets: obj, x: b.x, y: b.y - 50, duration: 240, ease: "Sine.Out" })
            .then(function () { return self.animar({ targets: obj, y: b.y - 6, duration: 180, ease: "Sine.In" }); })
            .then(function () {
                if (destino === "suave") { c.salto = 1.4; sonar("puff"); self.chispas(b.x, b.y, "nubecita", [0xffffff, 0xffdeeb], 6, { vel: 170, ang: -Math.PI / 2, abre: 2, vida: 0.9, s: 0.9 }); }
                else { c.vib = 1; sonar("piedra"); self.chispas(b.x, b.y - 10, "estrella", [0xffd43b, 0xffffff], 5, { vel: 150, vida: 0.7, s: 0.5, giro: 6 }); }
                sonar("boing");
                return self.animar({ targets: obj, y: b.y - 90, duration: 260, ease: "Sine.Out" });
            })
            .then(function () { c.abreObj = 0; });
    };

    /** Vuelve volando a su lugar (con un giro). */
    P.volverA = function (o, h, s) {
        var self = this;
        var desde = { x: o.cont.x, y: o.cont.y };
        this.tamanoObj(o, s, 600);
        return this.recorrer(700, "Sine.Out", function (t) {
            o.cont.x = lerp(desde.x, h.x, t);
            o.cont.y = lerp(desde.y, h.y, t) - Math.sin(t * Math.PI) * 130;
            o.cont.rotation = Math.sin(t * Math.PI) * 0.6 * (1 - t);
        }).then(function () {
            o.cont.rotation = 0;
            o.cont.setDepth(30);
            o.sombra.alpha = 0.6;
            o.squash = 0.25;
            sonar("tac");
            void self;
        });
    };

    // ---- correcto / incorrecto: almohada

    P.correctoAlmohada = function (o) {
        var self = this, c = this.cSuave, b = this.boca("suave");
        c.glowFijo = 1;
        this.mostrarBalancin(o, false);
        sonar("fuushBoing");
        var desde = { x: o.cont.x, y: o.cont.y };
        return this.recorrer(420, "Sine.Out", function (t) {
            o.cont.x = lerp(desde.x, b.x, t);
            o.cont.y = lerp(desde.y, b.y - 50, t) - Math.sin(t * Math.PI) * 60;
            o.cont.rotation += 0.12;
        }).then(function () { return self.tamanoObj(o, 0.3, 180); })
            .then(function () {
                o.cont.setDepth(41);
                o.sombra.alpha = 0;
                // volteretas por la rampa
                return self.recorrer(1000, "Sine.In", function (t) {
                    var p = self.puntoTobogan(t);
                    o.cont.setPosition(p.x, p.y - 16);
                    o.cont.rotation = t * Math.PI * 4;
                    if (Math.random() < 0.4) self.chispas(p.x, p.y - 10, "pelusa", [0xffffff, 0xffdeeb], 1, { vel: 30, vida: 0.8, s: 0.4 });
                });
            })
            .then(function () {
                var p = self.puntoTobogan("cojin");
                o.cont.rotation = 0;
                sonar("puff");
                self.chispas(p.x, p.y - 10, "pelusa", [0xffffff, 0xffdeeb, 0xfcc2d7], 8, { vel: 120, sube: 40, vida: 1.1, s: 0.7 });
                var dst = self.puntoTobogan("cama");
                var ini = { x: p.x, y: p.y - 16 };
                return self.recorrer(620, "Sine.InOut", function (t) {
                    o.cont.x = lerp(ini.x, dst.x + 6, t);
                    o.cont.y = lerp(ini.y, dst.y - 22, t) - Math.sin(t * Math.PI) * 80;
                });
            })
            .then(function () {
                var dst = self.puntoTobogan("cama");
                o.cont.setDepth(26);
                o.squash = 0.4;
                sonar("hundir", 1);
                sonar("campanilla");
                self.celebrarAcierto("suave");
                self.chispas(dst.x, dst.y - 30, "corazon", [0xff8cc6, 0xf06595, 0xffc9de], 10, { vel: 120, sube: 70, vida: 1.6, s: 0.6, depth: 46 });
                c.salto = 1.2;
                c.glowFijo = 0;
                // se queda en su camita: se separa del reto para que no se borre al limpiar
                self.almohadaCama = o.cont;
                o.cont = null;
                return sleep(500);
            });
    };

    P.incorrectoAlmohada = function (o, destino) {
        var self = this, b = this.boca(destino), c = this.cAspero;
        c.abreObj = 0.35;
        var desde = { x: o.cont.x, y: o.cont.y };
        return this.recorrer(420, "Sine.Out", function (t) {
            o.cont.x = lerp(desde.x, b.x, t);
            o.cont.y = lerp(desde.y, b.y - 40, t) - Math.sin(t * Math.PI) * 60;
        }).then(function () {
            c.vib = 1;
            sonar("boing");
            o.squash = 0.6;
            self.chispas(b.x, b.y - 20, "estrella", [0xffd43b, 0xffffff], 5, { vel: 150, vida: 0.7, s: 0.5, giro: 6 });
            c.abreObj = 0;
            var ini = { x: o.cont.x, y: o.cont.y };
            return self.recorrer(800, "Sine.InOut", function (t) {
                o.cont.x = lerp(ini.x, o.home.x, t);
                o.cont.y = lerp(ini.y, o.home.y, t) - Math.sin(t * Math.PI) * 120;
                o.cont.rotation = (1 - t) * 0.5 * Math.sin(t * 9);
            });
        }).then(function () { o.cont.rotation = 0; o.squash = 0.4; sonar("hundir", 0.6); });
    };

    // ---- correcto / incorrecto: tronco

    P.correctoTronco = function (o) {
        var self = this, c = this.cAspero, b = this.boca("aspero"), gr = this.grua;
        c.abreObj = 1;
        c.glowFijo = 1;
        sonar("grua", 0.5);
        return this.animar({ targets: gr, y: b.y - 150, duration: 500, ease: "Sine.In" })
            .then(function () {
                sonar("pinza");
                gr.abre = 1;
                gr.lleva = null;
                o.cont.setDepth(23);
                self.tamanoObj(o, 0.5, 420);
                return self.animar({ targets: o.cont, y: b.y + 70, duration: 420, ease: "Sine.In" });
            })
            .then(function () {
                o.cont.setVisible(false);
                c.vib = 1;
                sonar("piedra");
                sonar("madera");
                self.chispas(b.x, b.y, "roca", [0x8d6340, 0x5c3a1e, 0x868e96], 12, { vel: 220, ang: -Math.PI / 2, abre: 1.6, grav: 520, vida: 1, s: 0.8, giro: 6 });
                self.saleGrua();
                // sube la placa con la huella de la corteza
                var pl = self.img("placa", b.x, b.y + 10, 0.2).setDepth(27);
                o.extra = (o.extra || []).concat([pl]);
                o.placa = pl;
                return self.recorrer(560, "Back.Out", function (t) { pl.y = lerp(b.y + 10, b.y - 96, t); self.escalar(pl, lerp(0.2, 0.9, t)); });
            })
            .then(function () {
                sonar("sello");
                self.encenderFoco();
                sonar("clackDing");
                self.celebrarAcierto("aspero");
                self.chispas(o.placa.x, o.placa.y, "chispa", [0xffffff, 0xfff3bf], 12, { vel: 200, vida: 0.8, s: 0.8, add: true, depth: 46 });
                c.abreObj = 0;
                c.glowFijo = 0;
                return sleep(800);
            })
            .then(function () { return self.aTrofeo(o.placa, 0.4); });
    };

    P.incorrectoTronco = function (o, destino) {
        var self = this, b = this.boca(destino), gr = this.grua;
        return this.animar({ targets: gr, y: b.y - 150, duration: 460, ease: "Sine.In" })
            .then(function () {
                if (destino === "suave") {
                    // raspa el tobogán: salen pelusitas, sin daño
                    self.cSuave.salto = 1.2;
                    sonar(o.clase === "aspero" ? "corteza" : "puff");
                    self.chispas(b.x, b.y - 10, "pelusa", [0xffffff, 0xffdeeb], 8, { vel: 140, ang: -Math.PI / 2, abre: 2, vida: 1, s: 0.6 });
                } else {
                    // la trampilla no lo deja entrar: tiembla y se cierra
                    self.cAspero.vib = 1;
                    self.cAspero.abreObj = 0.3;
                    sonar("piedra");
                    self.chispas(b.x, b.y - 10, "estrella", [0xffd43b, 0xffffff], 5, { vel: 150, vida: 0.7, s: 0.5, giro: 6 });
                    setTimeout(function () { self.cAspero.abreObj = 0; }, 400);
                }
                sonar("boing");
                return self.animar({ targets: gr, y: b.y - 190, duration: 200, yoyo: true });
            })
            .then(function () { sonar("grua", 1); return self.animar({ targets: gr, y: self.L.rielY + 120, duration: 360 }); })
            .then(function () { return self.animar({ targets: gr, x: o.home.x, duration: 650, ease: "Sine.InOut" }); })
            .then(function () { return self.animar({ targets: gr, y: o.home.y - 118, duration: 400, ease: "Sine.InOut" }); })
            .then(function () {
                sonar("pinza");
                gr.lleva = null;
                o.cont.setPosition(o.home.x, o.home.y);
                o.sombra.alpha = 0.6;
                o.cont.rotation = 0;
                sonar("madera");
                return self.animar({ targets: gr, abre: 1, y: o.home.y - 170, duration: 300 });
            });
    };

    // ---- correcto / incorrecto: bufanda

    P.correctoBufanda = function (o) {
        var self = this, c = this.cSuave, L = this.L, r = o.rollo;
        c.glowFijo = 1;
        sonar("fuushBoing");
        r.setDepth(41);
        var s0 = r.__s;
        return this.recorrer(1000, "Sine.In", function (t) {
            var p = self.puntoTobogan(t);
            r.setPosition(p.x, p.y - 14);
            self.escalar(r, lerp(s0, 0.32, Math.min(1, t * 3)));
            r.rotation = Math.sin(t * 20) * 0.2;
            if (Math.random() < 0.4) self.chispas(p.x, p.y - 8, "pelusa", [0xffdeeb, 0xe5dbff], 1, { vel: 30, vida: 0.8, s: 0.4 });
        }).then(function () {
            // sale volando hasta el cuello de Zoe
            var desde = { x: r.x, y: r.y }, dst = { x: L.zoeX, y: L.pieY - 205 };
            sonar("vuelo");
            sonar("campanilla");
            return self.recorrer(900, "Sine.InOut", function (t) {
                r.x = lerp(desde.x, dst.x, t);
                r.y = lerp(desde.y, dst.y, t) - Math.sin(t * Math.PI) * 140;
                r.rotation = t * 6.28;
                if (Math.random() < 0.3) self.chispas(r.x, r.y, "chispa", [0xffc9de, 0xffffff], 1, { vel: 30, vida: 0.6, s: 0.5, add: true });
            });
        }).then(function () {
            r.setVisible(false);
            c.glowFijo = 0;
            self.celebrarAcierto("suave");
            self.chispas(L.zoeX, L.pieY - 205, "corazon", [0xff8cc6, 0xf06595, 0xffc9de], 10, { vel: 120, sube: 60, vida: 1.5, s: 0.55, depth: 46 });
            emitir("bufandaZoe", {});
            // la nieve para y sale el sol
            self.amb.nieve = 0;
            self.amb.calorObj = 1;
            self.amb.baseObj = 0xffd8a8;
            self.sol.setAlpha(1);
            self.escalar(self.sol, 0.1);
            self.tweens.add({ targets: self.sol, scale: 0.62 / kz("sol"), duration: 900, ease: "Back.Out" });
            self.tweens.add({ targets: self.sol, angle: 360, duration: 12000, repeat: -1 });
            self.tweens.add({ targets: self.maqNieve, alpha: 0.35, duration: 900 });
            sonar("inflar");
            return sleep(900);
        });
    };

    P.incorrectoBufanda = function (o, destino) {
        var self = this, r = o.rollo, b = this.boca(destino), c = destino === "suave" ? this.cSuave : this.cAspero;
        if (destino === "aspero") c.abreObj = 0.3;
        // se engancha (o rebota) un momento y regresa flotando
        return this.animar({ targets: r, angle: { from: -14, to: 14 }, duration: 110, yoyo: true, repeat: 3 }).then(function () {
            if (destino === "aspero") { c.vib = 1; c.abreObj = 0; } else { c.salto = 1.3; sonar("puff"); }
            sonar("boing");
            self.chispas(b.x, b.y - 20, destino === "aspero" ? "pelusa" : "nubecita", [0xffdeeb, 0xe5dbff, 0xffffff], 5, { vel: 90, vida: 0.9, s: 0.5 });
            var desde = { x: r.x, y: r.y };
            return self.recorrer(1300, "Sine.InOut", function (t) {
                r.x = lerp(desde.x, o.rolloHome.x, t) + Math.sin(t * Math.PI * 3) * 26 * (1 - t);
                r.y = lerp(desde.y, o.rolloHome.y, t) - Math.sin(t * Math.PI) * 110;
                r.rotation = Math.sin(t * 6) * 0.3 * (1 - t);
            });
        }).then(function () { r.rotation = 0; sonar("flop"); });
    };

    // ------------------------------------------------------------------ fin de reto, pistas y ayuda

    P.celebrarReto = function () {
        var L = this.L, self = this;
        this.amb.fiesta = true;
        this.confeti(L.cx, L.obj.y - 60, 40);
        this.estrellas(L.cx, L.obj.y - 80, 12);
        this.cSuave.salto = 1.5;
        this.cAspero.vib = 1;
        sonar("fanfarria");
        return sleep(1500).then(function () { self.amb.fiesta = false; });
    };

    /** Después del reto: lo que queda en el laboratorio (trofeos, almohada en su cama) sigue; lo demás se va. */
    P.cerrarReto = function () {
        var o = this.o, self = this;
        this.indicador(0);
        this.focos(0);
        this.pantallaTexto("");
        if (o && o.mec === "lupa" && this.grua.vis) this.saleGrua();
        if (o && o.extra) o.extra.forEach(function (e) { if (e && e.active) self.tweens.add({ targets: e, alpha: 0, duration: 300 }); });
        this.cAspero.luz = 0;
        return sleep(350);
    };

    P.pista = function (clase) {
        this.pistaClase = clase || null;
        if (!clase) this.anillos.forEach(function (a) { a.alpha = 0; });
    };

    P.ayudaVisual = function () {
        var o = this.o, self = this;
        if (!o) return;
        if (this.estado === "exploracion") {
            o.brillo = 1;
            if (o.mec === "lupa") this.tweens.add({ targets: o.lupa, angle: { from: -24, to: 10 }, duration: 160, yoyo: true, repeat: 2 });
            if (o.mec === "estirar") this.tweens.add({ targets: o.pomB, scale: o.pomB.scale * 1.4, duration: 220, yoyo: true, repeat: 2 });
        } else if (this.estado === "clasificacion") {
            this.cSuave.cerca = 0.5; this.cAspero.cerca = 0.5;
            setTimeout(function () { if (!self.puntero) { self.cSuave.cerca = 0; self.cAspero.cerca = 0; } }, 900);
            if (o.pads && o.balancin) o.pads.forEach(function (pd) { self.tweens.add({ targets: pd, scale: pd.scale * 1.15, duration: 220, yoyo: true, repeat: 1 }); });
            o.brillo = 1;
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
        a.maquina = Math.max(0, a.maquina - dt * 0.5);
        a.hue = (a.hue + dt * 0.25) % 1;
        a.base = mezclar(a.base, a.baseObj, 1 - Math.exp(-dt * 1.5));
        a.nube = lerp(a.nube, a.nubeObj, 1 - Math.exp(-dt * 2));
        a.enred = lerp(a.enred, a.enredObj, 1 - Math.exp(-dt * 1.4));
        a.calor = lerp(a.calor, a.calorObj, 1 - Math.exp(-dt * 1.2));
        a.hojas = Math.max(0, a.hojas - dt * 0.6);
        a.polvo = Math.max(0, (a.polvo || 0) - dt);

        // cinta
        this.banda.tilePositionX -= a.cinta * dt;
        this.rodillosCinta.forEach(function (r) { r.rotation += a.cinta * dt / 22; });
        var nLuces = this.lucesCinta.length;
        this.lucesCinta.forEach(function (l, i) {
            var on = a.luz > 0.3 && (Math.floor(t * (2 + a.cinta / 30)) - i) % 4 === 0;
            l.setTint(a.fiesta ? Phaser.Display.Color.HSVToRGB((i / nLuces + a.hue) % 1, 0.6, 1).color : on ? 0xffd43b : 0x9775fa);
            l.alpha = on ? 1 : 0.4;
        });

        // lámparas: el color del reto, teñido por lo que se explora
        var col = a.tono > 0 ? mezclar(a.base, 0xff8cc6, a.tono) : mezclar(a.base, 0x8ce99a, -a.tono);
        var g = this.capaLuz;
        g.clear();
        this.lamparas.forEach(function (l, i) {
            var c = a.fiesta ? Phaser.Display.Color.HSVToRGB((i * 0.17 + a.hue * 2) % 1, 0.5, 1).color : col;
            l.halo.setTint(c);
            l.halo.alpha = l.on * (0.25 + a.luz * 0.35 + a.act * 0.25 + Math.sin(t * 2 + l.f) * 0.04);
            g.lineStyle(3, 0x4c2fa8, 1); g.lineBetween(l.x, 30, l.x, 44);
            g.fillStyle(0x7950f2, 1); g.fillTriangle(l.x - 22, 60, l.x + 22, 60, l.x, 40);
            g.fillStyle(l.on ? c : 0x5f3dc4, 0.9); g.fillEllipse(l.x, 61, 34, 9);
        });
        if (a.act > 0.02 || a.fiesta || a.luz > 0.5) {
            g.fillStyle(a.fiesta ? Phaser.Display.Color.HSVToRGB(a.hue, 0.35, 1).color : col, a.fiesta ? 0.12 : 0.05 + 0.08 * a.act);
            g.fillRect(0, 30, L.W, L.piso - 30);
        }

        // tubos, burbujas, enredadera
        this.dibujarTubos();
        this.dibujarEnredadera();
        this.burbujas.forEach(function (b) {
            b.y -= (30 + a.act * 140 + (a.fiesta ? 120 : 0)) * b.v * dt;
            if (b.y < 246) b.y = 480;
            b.im.setPosition(L.tubos[b.tubo] + Math.sin(t * 3 + b.f) * 6, b.y);
            b.im.setTint(a.tono > 0.2 ? 0xffdeeb : a.tono < -0.2 ? 0xd3f9d8 : 0xffffff);
        });
        var giro = (0.3 + a.act * 3 + a.maquina * 4 + (a.fiesta ? 4 : 0)) * dt * Math.min(1, a.luz + 0.2);
        this.engranajes[0].rotation += giro; this.engranajes[1].rotation -= giro * 1.3;
        this.engranajes[2].rotation -= giro; this.engranajes[3].rotation += giro * 1.3;

        // nubes y rocas junto a los contenedores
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
        // nubes del techo (reto 2)
        this.nubesTecho.forEach(function (n, i) {
            n.im.setPosition(L.cx + (i - 1) * 300 + Math.sin(t * 0.4 + n.f) * 20, 64 + a.nube * 50 + Math.sin(t * 0.8 + n.f) * 5);
        });
        // nieve (reto 4)
        if (a.nieve > 0.1 && Math.random() < dt * 22) this.chispas(Math.random() * L.W, 30, "copo", [0xffffff, 0xe7f5ff, 0xd0ebff], 1, { vel: 20, ang: Math.PI / 2, abre: 0.6, grav: 30, vida: 6, s: 0.5 + Math.random() * 0.5, giro: 2, mece: 1, depth: 47 });
        if (a.nieve > 0.1 && this.maqNieve.alpha > 0.5 && Math.random() < dt * 4) this.chispas(L.nieve.x, L.nieve.y + 44, "copo", [0xffffff], 1, { vel: 60, ang: Math.PI / 2, abre: 1.2, grav: 20, vida: 3, s: 0.6, giro: 3, mece: 1, depth: 47 });
        this.dibujarTermo();
        // hojas (reto 3)
        if (a.enred > 0.05 && Math.random() < dt * (0.6 + a.hojas * 8)) this.chispas(Math.random() * L.W, 40, "hojita", [0x51cf66, 0x94d82d, 0xfab005, 0x2f9e44], 1, { vel: 20, ang: Math.PI / 2, abre: 0.6, grav: 40, vida: 5, s: 0.7, giro: 3, mece: 1.5, depth: 47 });

        // escáner
        this.haloPantalla.alpha = Math.max(0.12, this.haloPantalla.alpha - dt * 0.8) + (a.fiesta ? 0.3 : 0);
        var o = this.o;
        var av = o && o.ex ? R.avance(o.ex) : 0;
        var encendidas = Math.round(av * this.lucesArco.length);
        this.lucesArco.forEach(function (l, i) {
            var on = a.fiesta || a.maquina > 0.2 ? (Math.floor(t * 8) + i) % 3 === 0 : i < encendidas;
            l.setTint(on ? (o && o.clase === "suave" ? 0xff8cc6 : 0x69db7c) : 0x5f3dc4);
            if (a.fiesta || a.maquina > 0.2) l.setTint(Phaser.Display.Color.HSVToRGB((i / 7 + a.hue) % 1, 0.6, 1).color);
            l.alpha = on ? 1 : 0.45;
            self.escalar(l, on ? 0.9 + Math.sin(t * 6 + i) * 0.1 : 0.6);
        });
        var ind = this.indic;
        ind.v = lerp(ind.v, ind.obj, 1 - Math.exp(-dt * 5));
        this.icoSuave.alpha = 0.35 + Math.max(0, -ind.v) * 0.65;
        this.icoAspero.alpha = 0.35 + Math.max(0, ind.v) * 0.65;
        this.haloSuave.alpha = Math.max(0, -ind.v) * (0.6 + Math.sin(t * 5) * 0.2);
        this.haloAspero.alpha = Math.max(0, ind.v) * (0.6 + Math.sin(t * 5) * 0.2);
        var ag = this.aguja, pcx = L.panel.x, pcy = L.panel.y + 20;
        ag.clear();
        var angA = -Math.PI / 2 + ind.v * 1.05 + (Math.abs(ind.v) < 0.05 ? Math.sin(t * 2) * 0.12 * (a.act + 0.2) : 0);
        ag.lineStyle(5, 0xffffff, 1);
        ag.lineBetween(pcx, pcy, pcx + Math.cos(angA) * 27, pcy + Math.sin(angA) * 27);
        ag.fillStyle(0xffd43b, 1); ag.fillCircle(pcx, pcy, 6);

        // contenedores
        [cs, ca].forEach(function (c) {
            var obj = 1 + c.cerca * 0.07 + (c.salto > 0 ? Math.sin((1 - Math.min(1, c.salto)) * Math.PI * 3) * 0.04 * c.salto : 0);
            c.esc = lerp(c.esc, obj, 1 - Math.exp(-dt * 10));
            c.salto = Math.max(0, (c.salto || 0) - dt * 1.4);
            c.pista = lerp(c.pista, self.pistaClase === c.id ? 1 : 0, 1 - Math.exp(-dt * 4));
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
        ca.luz = Math.max(0, ca.luz - dt * 0.25);
        ca.focoHalo.alpha = ca.luz * (0.7 + Math.sin(t * 8) * 0.2);
        if (ca.luz < 0.05) ca.foco.setTint(0x868e96);
        this.anillos[0].alpha = this.pistaClase === "suave" ? 0.6 + Math.sin(t * 6) * 0.35 : 0;
        this.anillos[1].alpha = this.pistaClase === "aspero" ? 0.6 + Math.sin(t * 6) * 0.35 : 0;
        this.anillos.forEach(function (an) { if (an.alpha > 0) self.escalar(an, 2 + Math.sin(t * 6) * 0.25); });
        if (this.almohadaCama) this.almohadaCama.scaleY = 0.3 * (1 + Math.sin(t * 2) * 0.02);

        // grúa
        var gr = this.grua;
        this.rielG.clear();
        this.gruaCable.clear();
        if (gr.vis) {
            this.rielG.fillStyle(0x495057, 1); this.rielG.fillRect(0, L.rielY - 6, L.W, 10);
            this.rielG.fillStyle(0xffd43b, 1);
            for (var rx = 10; rx < L.W; rx += 40) this.rielG.fillRect(rx, L.rielY - 4, 18, 6);
            this.gruaCarro.setPosition(gr.x, L.rielY + 10);
            this.gruaCable.lineStyle(5, 0x343a40, 1);
            this.gruaCable.lineBetween(gr.x, L.rielY + 30, gr.x, gr.y);
            this.gruaCable.fillStyle(0xffd43b, 1); this.gruaCable.fillRoundedRect(gr.x - 20, gr.y - 6, 40, 14, 5);
            this.pinzas[0].setPosition(gr.x - 6, gr.y + 4); this.pinzas[0].rotation = gr.abre * 0.55;
            this.pinzas[1].setPosition(gr.x + 6, gr.y + 4); this.pinzas[1].rotation = -gr.abre * 0.55;
            if (gr.lleva && gr.lleva.cont) { gr.lleva.cont.setPosition(gr.x, gr.y + 118); gr.lleva.cont.rotation = Math.sin(t * 3) * 0.04; }
        }

        // estela del rascado
        var eg = this.estelaG;
        eg.clear();
        this.estela = this.estela.filter(function (e) { return t - e.t < 0.45; });
        for (var e = 1; e < this.estela.length; e++) {
            var p0 = this.estela[e - 1], p1 = this.estela[e];
            if (dist(p0.x, p0.y, p1.x, p1.y) > 60) continue;
            var k = 1 - (t - p1.t) / 0.45;
            eg.lineStyle(18 * k + 4, p1.suave ? 0xffc9de : 0xffd8a8, 0.35 * k);
            eg.lineBetween(p0.x, p0.y, p1.x, p1.y);
            eg.lineStyle(5 * k + 1, p1.suave ? 0xffffff : 0xfff3bf, 0.7 * k);
            eg.lineBetween(p0.x, p0.y, p1.x, p1.y);
        }

        // objeto (un fallo aquí no debe congelar el laboratorio)
        if (o) {
            try { this.actualizarObjeto(o, dt); } catch (err) { if (!this.avisoFallo) { this.avisoFallo = true; console.error("[Laboratorio] objeto", err); } }
        }

        // partículas
        for (var i = this.parts.length - 1; i >= 0; i--) {
            var pp = this.parts[i];
            pp.t += dt;
            if (pp.t >= pp.vida) { pp.im.destroy(); this.parts.splice(i, 1); continue; }
            if (pp.aspira) {
                var tx = pp.im.x < L.cx ? L.tubos[0] : L.tubos[1];
                pp.vx += (tx - pp.im.x) * dt * 4; pp.vy += (231 - pp.im.y) * dt * 4;
                if (dist(pp.im.x, pp.im.y, tx, 231) < 14) { pp.t = pp.vida; }
            }
            pp.vy += pp.g * dt;
            if (pp.mece) pp.vx += Math.sin(t * 3 + pp.f) * 40 * pp.mece * dt;
            pp.im.x += pp.vx * dt; pp.im.y += pp.vy * dt;
            pp.vx *= 1 - dt * 1.2;
            pp.im.rotation += pp.giro * dt;
            var f = pp.t / pp.vida;
            pp.im.alpha = f < 0.7 ? 1 : 1 - (f - 0.7) / 0.3;
            if (pp.crece) pp.im.setScale(pp.s0 * (1 + f * pp.crece));
        }

        // ayuda por inactividad
        if (this.entradaOn && !this.puntero && !this.demoActiva && (this.estado === "exploracion" || this.estado === "clasificacion")) {
            this.tQuieto += dt;
            var limite = (Number(S.juego.ayudaMs) || 9000) / 1000;
            if (this.tQuieto > limite) {
                this.tQuieto = 0;
                this.ayudas++;
                if (this.ayudaAuto) this.ayudaVisual();
                emitir("ayuda", { estado: this.estado, mecanica: mecanica(), veces: this.ayudas });
            }
        }
    };

    P.actualizarObjeto = function (o, dt) {
        var t = this.t;
        if (o.mec === "estirar") {
            if (o.bufOn) { this.fisicaBuf(o, dt); this.dibujarBuf(o); }
            if (o.rollado && o.rolloHome && o.rollo.visible && !this.puntero && !o.volando && this.estado === "clasificacion") {
                o.rollo.y = o.rolloHome.y + Math.sin(t * 3) * 4;
            }
            return;
        }
        if (!o.cont) return;
        o.squash = Math.max(0, o.squash - dt * 0.6);
        o.vib = Math.max(0, o.vib - dt * 2.2);
        o.brillo = Math.max(0, o.brillo - dt * 0.35);
        var sq = Math.sin(t * 22) * o.squash;
        if (o.mec === "presionar") {
            // la almohada se hunde mientras el dedo presiona
            if (o.pres && o.clase !== "aspero") o.prof = Math.min(1, o.prof + dt * 1.8);
            var pr = o.prof;
            o.hoyo.alpha = pr * 0.95;
            o.hoyo.setScale((0.55 + pr * 0.75) / kz("hoyo"));
            o.arrugas.alpha = pr * 0.85;
            o.arrugas.setScale((0.5 + pr * 0.6) / kz("arrugas"));
            if (o.pres && o.clase !== "aspero") { this.amb.act = Math.min(1, this.amb.act + dt); this.amb.tonoObj = 1; this.amb.nubeObj = Math.min(1, this.amb.nubeObj + dt * 0.4); }
            o.cont.scaleX = o.s * (1 + pr * 0.05 + sq * 0.5);
            o.cont.scaleY = o.s * (1 - pr * 0.08 - sq);
        } else {
            o.cont.scaleX = o.s * (1 + sq * 0.6);
            o.cont.scaleY = o.s * (1 - sq);
        }
        if (o.estado === "mano" && o.tx != null) {
            var nx = lerp(o.cont.x, o.tx, 1 - Math.exp(-dt * 18)), vx = (nx - o.cont.x) / Math.max(dt, 0.001);
            o.cont.x = nx;
            o.cont.y = lerp(o.cont.y, o.ty, 1 - Math.exp(-dt * 18));
            o.cont.rotation = clamp(vx * 0.0006, -0.3, 0.3);
        } else if (o.estado === "listo" && this.estado !== "animando") {
            o.cont.rotation = (o.vib > 0 ? Math.sin(t * 60) * 0.04 * o.vib : 0) + Math.sin(t * 1.5) * 0.01;
        }
        o.halo.alpha = o.brillo * (0.5 + Math.sin(t * 8) * 0.3);
        if (o.mec === "lupa" && !o.hormiga) this.dibujarVista(o);
        if (o.mec === "lupa" && o.hormiga) {
            o.hormigaSalta = Math.max(0, (o.hormigaSalta || 0) - dt);
            o.hormigaT += dt;
            var hz = o.zonas[2];
            o.hormiga.x = hz.x + Math.sin(o.hormigaT * 0.7) * 30;
            o.hormiga.y = hz.y + Math.sin(o.hormigaT * 1.3) * 8 - Math.abs(Math.sin(o.hormigaSalta * 12)) * 12 * o.hormigaSalta;
            o.hormiga.setFlipX(Math.cos(o.hormigaT * 0.7) < 0);
            this.dibujarVista(o);
        }
    };

    // ------------------------------------------------------------------ la demo automática (no cuenta, no clasifica)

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

    /** Línea de puntos entre dos lugares (para la mano). */
    function linea(a, b, n) {
        var r = [];
        for (var i = 1; i <= n; i++) r.push({ x: lerp(a.x, b.x, i / n), y: lerp(a.y, b.y, i / n) });
        return r;
    }

    P.demo = function (mano) {
        var self = this, o = this.o;
        if (!o) return Promise.resolve();
        this.demoActiva = true;
        this.demoCancel = false;
        var est = this.estado;
        this.cambiarEstado("demo");
        var fn = o.mec === "rascar" ? this.demoLija : o.mec === "presionar" ? this.demoAlmohada : o.mec === "lupa" ? this.demoTronco : this.demoBufanda;
        var fin = function () {
            if (self.puntero && self.puntero.demo) self.subir(self.puntero.x, self.puntero.y, "demo", true);
            self.puntero = null;
            self.restaurarDemo(o);
            self.demoActiva = false;
            self.cambiarEstado(est === "demo" ? "presentacion" : est);
        };
        return fn.call(this, mano, o).then(fin, function (e) { console.warn("[Laboratorio] demo", e); fin(); });
    };

    P.cancelarDemo = function () { this.demoCancel = true; };

    /** Todo vuelve a como estaba antes de la demo. */
    P.restaurarDemo = function (o) {
        var L = this.L;
        this.ponerCerca(null);
        this.demoArrastre = false;
        if (o.mec === "rascar" || o.mec === "presionar" || o.mec === "lupa") {
            o.estado = "listo";
            o.tx = null;
            o.cont.setPosition(o.home.x, o.home.y).setDepth(30);
            o.cont.rotation = 0;
            this.tamanoObj(o, 1, 0);
            o.sombra.alpha = 0.6;
        }
        if (o.mec === "presionar") { o.pres = null; this.mostrarBalancin(o, false); }
        if (o.mec === "lupa") {
            o.lupaActiva = false;
            o.vista.alpha = 0;
            o.lupa.setPosition(L.lupaReposo.x, L.lupaReposo.y);
            o.lupa.rotation = -0.25;
        }
        if (o.mec === "estirar") { o.agarre = false; o.dedo = null; this.bufReiniciar(o, false); }
        this.estela = [];
        this.calorDedo.alpha = 0;
    };

    P.demoLija = function (mano, o) {
        var self = this, L = this.L;
        var c = { x: o.cont.x, y: o.cont.y };
        var zig = [];
        for (var i = 0; i <= 40; i++) zig.push({ x: c.x - 110 + (i % 2 ? 220 : 0) * 0 + Math.sin(i * 0.5) * 110, y: c.y - 60 + i * 3 });
        mano(c.x - 110, c.y - 60, "aparece");
        return this.esperaDemo(500).then(function () {
            self.bajar(c.x - 110, c.y - 60, "demo", true);
            return self.gestoDemo(mano, zig, 70, true);
        }).then(function () {
            self.subir(c.x, c.y, "demo", true);
            return self.esperaDemo(300);
        }).then(function () {
            // amago: la lleva hacia los dos contenedores, sin soltarla en ninguno
            self.demoArrastre = true;
            self.bajar(c.x, c.y, "demo", true);
            var bS = self.boca("suave"), bA = self.boca("aspero");
            var cerca = function (b) { return { x: lerp(c.x, b.x, 0.6), y: lerp(c.y, b.y, 0.6) }; };
            return self.gestoDemo(mano, linea(c, cerca(bS), 10), 60, true)
                .then(function () { return self.esperaDemo(500); })
                .then(function () { return self.gestoDemo(mano, linea(cerca(bS), cerca(bA), 16), 60, true); })
                .then(function () { return self.esperaDemo(500); })
                .then(function () { return self.gestoDemo(mano, linea(cerca(bA), c, 10), 60, true); });
        }).then(function () {
            self.subir(c.x, c.y, "demo", true);
            return self.esperaDemo(300);
        }).then(function () { void L; });
    };

    P.demoAlmohada = function (mano, o) {
        var self = this, L = this.L;
        var pts = [{ x: o.cont.x - 70, y: o.cont.y - 20 }, { x: o.cont.x + 60, y: o.cont.y + 10 }];
        var pres = function (p) {
            mano(p.x, p.y, "viaja");
            return self.esperaDemo(400).then(function () {
                mano(p.x, p.y, "presiona");
                self.bajar(p.x, p.y, "demo", true);
                return self.esperaDemo(800);
            }).then(function () {
                self.subir(p.x, p.y, "demo", true);
                mano(p.x, p.y - 30, "viaja");
                return self.esperaDemo(700);
            });
        };
        mano(pts[0].x, pts[0].y - 40, "aparece");
        return pres(pts[0]).then(function () { return pres(pts[1]); }).then(function () {
            // amago: aparecen los botones del balancín y la mano los señala sin tocarlos
            self.mostrarBalancin(o, true);
            o.balancin = false;
            return self.esperaDemo(500);
        }).then(function () {
            mano(L.pads[0].x, L.pads[0].y - 20, "viaja");
            return self.esperaDemo(900);
        }).then(function () {
            mano(L.pads[1].x, L.pads[1].y - 20, "viaja");
            return self.esperaDemo(900);
        });
    };

    P.demoTronco = function (mano, o) {
        var self = this;
        var lu = { x: o.lupa.x, y: o.lupa.y };
        mano(lu.x, lu.y, "aparece");
        return this.esperaDemo(500).then(function () {
            self.bajar(lu.x, lu.y, "demo", true);
            // recorre el tronco por arriba y por abajo (la mano lleva la lupa)
            var c = { x: o.cont.x, y: o.cont.y };
            var camino = linea(lu, { x: c.x + 40, y: c.y + 70 }, 10)
                .concat(linea({ x: c.x + 40, y: c.y + 70 }, { x: c.x - 150, y: c.y + 70 }, 16))
                .concat(linea({ x: c.x - 150, y: c.y + 70 }, { x: c.x - 120, y: c.y - 70 }, 10));
            return self.gestoDemo(mano, camino, 70, true);
        }).then(function () {
            self.subir(o.lupa.x, o.lupa.y, "demo", true);
            var bS = self.boca("suave"), bA = self.boca("aspero");
            mano(bS.x, bS.y + 20, "viaja");
            return self.esperaDemo(900).then(function () { mano(bA.x, bA.y + 20, "viaja"); return self.esperaDemo(900); });
        });
    };

    P.demoBufanda = function (mano, o) {
        var self = this, L = this.L;
        var e = o.nodos[N_BUF];
        var p0 = { x: e.x, y: e.y };
        mano(p0.x, p0.y, "aparece");
        return this.esperaDemo(500).then(function () {
            self.bajar(p0.x, p0.y, "demo", true);
            return self.gestoDemo(mano, linea(p0, { x: p0.x + 220, y: p0.y - 90 }, 16), 60, true);
        }).then(function () {
            return self.esperaDemo(300);
        }).then(function () {
            self.subir(p0.x + 220, p0.y - 90, "demo", true);
            return self.esperaDemo(1000);
        }).then(function () {
            // amago: estira hacia el tobogán y hacia la trampilla, sin soltarla en ninguno
            var q = { x: o.nodos[N_BUF].x, y: o.nodos[N_BUF].y };
            self.bajar(q.x, q.y, "demo", true);
            var bS = self.boca("suave"), bA = self.boca("aspero");
            var hS = { x: lerp(L.cx, bS.x, 0.75), y: lerp(q.y, bS.y, 0.6) }, hA = { x: lerp(L.cx, bA.x, 0.75), y: lerp(q.y, bA.y, 0.6) };
            return self.gestoDemo(mano, linea(q, hS, 12), 60, true)
                .then(function () { return self.esperaDemo(400); })
                .then(function () { return self.gestoDemo(mano, linea(hS, hA, 18), 60, true); })
                .then(function () { return self.esperaDemo(400); })
                .then(function () { self.subir(hA.x, hA.y, "demo", true); return self.esperaDemo(800); });
        });
    };

    // ------------------------------------------------------------------ apertura: el laboratorio se enciende

    /** Estado inicial a oscuras (antes de la apertura). */
    P.apagar = function () {
        this.velo.alpha = 0.72;
        this.lucesOn = 0;
        this.lamparas.forEach(function (l) { l.on = 0; });
        this.amb.luzObj = 0; this.amb.luz = 0;
        this.amb.cintaObj = 0;
        this.palMango.rotation = -0.7;
    };

    P.apertura = function (paso) {
        var self = this, a = this.amb;
        this.cineCancel = false;
        var vivo = function () { return !self.cineCancel; };
        var avisar = function (n) { if (paso && vivo()) paso(n); };
        avisar("palanca");
        return sleep(700).then(function () {
            if (!vivo()) return;
            sonar("palanca");
            return self.animar({ targets: self.palMango, rotation: 0.7, duration: 260, ease: "Back.In" });
        }).then(function () {
            if (!vivo()) return;
            self.chispas(self.palBase.x, self.palBase.y - 30, "chispa", [0xffd43b, 0xffffff], 8, { vel: 160, vida: 0.6, s: 0.6, add: true });
            // se encienden las lámparas una a una
            var n = self.lamparas.length;
            var cadena = Promise.resolve();
            self.lamparas.forEach(function (l, i) {
                cadena = cadena.then(function () {
                    if (!vivo()) return;
                    l.on = 1;
                    sonar("luz", i);
                    self.velo.alpha = Math.max(0.15, 0.72 - (i + 1) / n * 0.55);
                    self.chispas(l.x, 60, "chispa", [0xfff3bf, 0xffffff], 3, { vel: 80, vida: 0.5, s: 0.5, add: true });
                    return sleep(220);
                });
            });
            return cadena;
        }).then(function () {
            if (!vivo()) return;
            a.luzObj = 1; a.act = 1; a.maquina = 1;
            a.cintaObj = 40;
            sonar("robot");
            sonar("neon");
            self.pantallaTexto("¡HOLA!", "#ffe066");
            self.haloPantalla.alpha = 1;
            return self.animar({ targets: self.velo, alpha: 0, duration: 600 });
        }).then(function () {
            if (!vivo()) return;
            // los contenedores despiertan: Zoe sopla una nube al tobogán y Zeus golpea la roca
            avisar("contenedores");
            var L = self.L, b = self.boca("suave");
            var nubeV = self.img("nubecita", L.zoeX + 40, L.pieY - 200, 1.5).setDepth(46).setTint(0xffdeeb);
            sonar("puff");
            return self.recorrer(800, "Sine.InOut", function (t) {
                nubeV.x = lerp(L.zoeX + 40, b.x, t); nubeV.y = lerp(L.pieY - 200, b.y - 30, t) - Math.sin(t * Math.PI) * 60;
            }).then(function () {
                nubeV.destroy();
                self.cSuave.salto = 1.5;
                sonar("fluff");
                self.chispas(b.x, b.y - 20, "nubecita", [0xffffff, 0xffdeeb], 8, { vel: 140, vida: 1, s: 0.9 });
                return sleep(500);
            }).then(function () {
                self.cAspero.vib = 1;
                self.rocas.forEach(function (r) { r.vib = 1; });
                sonar("piedra");
                var bA = self.boca("aspero");
                self.chispas(bA.x, bA.y, "roca", [0x868e96, 0x5c940d], 8, { vel: 180, ang: -Math.PI / 2, abre: 1.6, grav: 500, vida: 1, s: 0.7, giro: 6 });
                return sleep(700);
            });
        }).then(function () { self.terminarApertura(); });
    };

    /** Deja el laboratorio encendido (también al omitir la apertura). */
    P.terminarApertura = function () {
        this.cineCancel = true;
        this.lamparas.forEach(function (l) { l.on = 1; });
        this.lucesOn = null;
        this.velo.alpha = 0;
        this.palMango.rotation = 0.7;
        this.amb.luzObj = 1;
        this.amb.cintaObj = Math.max(this.amb.cintaObj, 26);
        this.pantallaTexto("");
    };

    // ------------------------------------------------------------------ cinemática final

    P.cinematica = function (paso) {
        var self = this, L = this.L, a = this.amb;
        this.entradaOn = false;
        this.cambiarEstado("completado");
        this.limpiarNivel();
        var avisar = function (n, d) { if (paso) paso(n, d); };
        // indicadores de los 4 retos (sobre el escáner)
        this.indCine.forEach(function (s) { s.destroy(); });
        this.indCine = [];
        for (var i = 0; i < 4; i++) this.indCine.push(this.img("estrella", L.cx - 120 + i * 80, 106, 1.3).setDepth(74).setTint(0x5f3dc4).setAlpha(0.8));
        var objetos = [
            { key: "lija", clase: "aspero", s: 0.36 },
            { key: "almohada", clase: "suave", s: 0.34 },
            { key: "tronco", clase: "aspero", s: 0.32 },
            { key: "bufandaRollo", clase: "suave", s: 0.48 }
        ];
        sonar("robot");
        a.cintaObj = 160;
        return this.animar({ targets: this.velo, alpha: 0.45, duration: 600 }).then(function () {
            a.maquina = 1;
            self.haz.alpha = 0.6;
            sonar("neon");
            // desfile: cada objeto pasa por la cinta y entra a su contenedor; se enciende su indicador
            var cadena = Promise.resolve();
            objetos.forEach(function (ob, i) {
                cadena = cadena.then(function () {
                    var im = self.img(ob.key, -120, L.cinta.sup - 30, ob.s).setDepth(73);
                    var b = self.boca(ob.clase);
                    sonar("vuelo");
                    return self.recorrer(700, "Sine.Out", function (t) {
                        im.x = lerp(-120, L.cx, t);
                        im.y = L.cinta.sup - 30 - Math.abs(Math.sin(t * 9)) * 6;
                    }).then(function () {
                        var ini = { x: im.x, y: im.y };
                        return self.recorrer(620, "Sine.In", function (t) {
                            im.x = lerp(ini.x, b.x, t);
                            im.y = lerp(ini.y, b.y, t) - Math.sin(t * Math.PI) * 120;
                            im.rotation = t * 6 * (ob.clase === "suave" ? -1 : 1);
                        });
                    }).then(function () {
                        im.destroy();
                        if (ob.clase === "suave") { self.cSuave.salto = 1.3; sonar("puff"); self.chispas(b.x, b.y, "corazon", [0xff8cc6, 0xffc9de], 6, { vel: 120, sube: 50, vida: 1.1, s: 0.5, depth: 74 }); }
                        else { self.cAspero.vib = 1; self.cAspero.luz = 1; self.cAspero.foco.setTint(0x69db7c); sonar("piedra"); self.chispas(b.x, b.y, "roca", [0x868e96, 0x5c940d], 6, { vel: 160, grav: 420, vida: 0.9, s: 0.7, ang: -Math.PI / 2, abre: 1.4, depth: 74 }); }
                        var st = self.indCine[i];
                        st.setTint(0xffd43b).setAlpha(1);
                        self.tweens.add({ targets: st, scale: st.scale * 1.5, duration: 240, yoyo: true, ease: "Back.Out" });
                        self.chispas(st.x, st.y, "chispa", [0xffffff, 0xffd43b], 8, { vel: 140, vida: 0.7, s: 0.6, add: true, depth: 75 });
                        sonar("luz", i * 2);
                        avisar("indicador", i);
                    });
                });
            });
            return cadena;
        }).then(function () {
            // la pantalla escribe ✓ rosa y ✓ verde
            sonar("ding");
            self.pantallaTexto("");
            self.pantalla.setDepth(75);
            self.vistos.forEach(function (v, k) { v.setDepth(76); self.escalar(v, 0.1); v.alpha = 1; self.tweens.add({ targets: v, scale: 0.42 / kz("visto"), duration: 500, delay: k * 250, ease: "Back.Out" }); });
            self.haloPantalla.setDepth(74);
            self.haloPantalla.alpha = 1;
            return sleep(700);
        }).then(function () {
            // fiesta: estrellas, confeti, rayos de luz
            a.fiesta = true;
            a.luzObj = 1;
            self.tweens.add({ targets: self.velo, alpha: 0.12, duration: 700 });
            self.rayos = [];
            for (var r = 0; r < 12; r++) {
                var ray = self.add.rectangle(L.cx, L.obj.y, 30, 600, r % 2 ? 0xffd43b : 0xffc9de, 0.11).setOrigin(0.5, 1).setDepth(72).setBlendMode(Phaser.BlendModes.ADD);
                ray.rotation = r * Math.PI / 6;
                ray.setScale(1, 0);
                self.rayos.push(ray);
                self.tweens.add({ targets: ray, scaleY: 1, duration: 600, delay: r * 30 });
                self.tweens.add({ targets: ray, rotation: ray.rotation + Math.PI * 2, duration: 18000, repeat: -1 });
            }
            sonar("fanfarria");
            avisar("fiesta");
            self.confeti(L.cx - 260, 220, 50);
            self.confeti(L.cx + 260, 220, 50);
            self.estrellas(L.cx, L.obj.y - 60, 20);
            return sleep(1200);
        }).then(function () {
            sonar("victoria");
            self.confeti(L.cx, 140, 60);
            self.indCine.forEach(function (st, k) { self.tweens.add({ targets: st, angle: 360, duration: 1400, delay: k * 120, repeat: -1 }); });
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
        this.colocarExtras();
        var o = this.o, L = this.L;
        if (o && o.cont && (o.estado === "listo" || o.estado === "explorar")) {
            if (o.mec === "presionar") o.home = { x: L.obj.x, y: L.mesaY - (o.prota ? 104 : 112) };
            else o.home = { x: L.obj.x, y: L.obj.y };
            o.cont.setPosition(o.home.x, o.home.y);
            if (o.bandeja) { o.bandeja.setPosition(L.obj.x, L.mesaY + 6); o.pads[0].setPosition(L.pads[0].x, L.pads[0].y); o.pads[1].setPosition(L.pads[1].x, L.pads[1].y); }
            if (o.lupa && !o.lupaActiva) o.lupa.setPosition(L.lupaReposo.x, L.lupaReposo.y);
        }
        if (o && o.mec === "estirar") { o.gancho.setPosition(L.gancho.x, L.gancho.y); if (!o.rollado) this.bufReiniciar(o, false); else { o.rolloHome = { x: L.cx, y: L.mesaY - 30 }; o.rollo.setPosition(o.rolloHome.x, o.rolloHome.y); } }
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

    global.EscenaLaboratorio = {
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
                if (avisos.length) console.warn("[Laboratorio] avisos del reto " + (r.id || ""), avisos);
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
        apagar: function () { if (escena) escena.apagar(); },
        apertura: conEscena(function (paso) { return escena.apertura(paso); }),
        terminarApertura: function () { if (escena) escena.terminarApertura(); },
        cargarNivel: conEscena(function (n) { return escena.cargarNivel(n); }),
        iniciarNivel: conEscena(function () { return escena.iniciarNivel(); }),
        aExplorar: function () { if (escena && escena.o) { escena.cambiarEstado("exploracion"); escena.o.estado = "listo"; } },
        celebrarReto: conEscena(function () { return escena.celebrarReto(); }),
        cerrarReto: conEscena(function () { return escena.cerrarReto(); }),
        demo: conEscena(function (mano) { return escena.demo(mano); }),
        cancelarDemo: function () { if (escena) escena.cancelarDemo(); },
        cinematica: conEscena(function (paso) { return escena.cinematica(paso); }),
        fiesta: function (on) { if (escena) escena.amb.fiesta = !!on; },
        pausar: function (on) {
            if (!escena) return;
            escena.pausado = !!on;
            if (on) escena.tweens.pauseAll(); else escena.tweens.resumeAll();
        },
        nivel: function () { return { nivel: S.nivel, total: S.retos.length, reto: S.reto, mecanica: mecanica() }; },
        siguiente: conEscena(function () { return escena.siguiente(); }),
        /** Progreso del reto en curso (objetos clasificados bien) y retos completos. */
        progreso: function () {
            if (!escena || !escena.progReto) return { n: 0, total: 0, clases: [], hechos: {} };
            return { n: escena.progReto.n, total: escena.progReto.total, clases: escena.progReto.clases.slice(), hechos: escena.retosHechos, ronda: (escena.ronda || []).slice() };
        },
        actual: function () { var o = escena && escena.o; return o ? { id: o.id, idx: o.idx, prota: o.prota, clase: o.clase, mecanica: o.mec, avance: o.ex ? R.avance(o.ex) : 0, cuenta: o.ex ? o.ex.cuenta : 0, estado: o.estado } : null; },
        layout: function () { return escena ? escena.L : calcularLayout(W); },
        aPantalla: aPantalla,
        /** Pruebas: acceso a la escena y gestos sin dedo. */
        probar: {
            escena: function () { return escena; },
            gesto: function (puntos, id) {
                id = id || 97;
                escena.bajar(puntos[0].x, puntos[0].y, id, false);
                for (var i = 1; i < puntos.length; i++) escena.mover(puntos[i].x, puntos[i].y, id, false);
                var u = puntos[puntos.length - 1];
                escena.subir(u.x, u.y, id, false);
            },
            boca: function (d) { return escena.boca(d); }
        }
    };
})(typeof window !== "undefined" ? window : globalThis);
