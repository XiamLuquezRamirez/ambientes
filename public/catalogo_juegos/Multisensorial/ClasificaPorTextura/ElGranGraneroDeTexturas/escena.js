/**
 * EscenaCestas — la sala de «Las Cestas Sensoriales» (Phaser 4, mundo fijo de 1280 × 720).
 *
 *   fondo:   sala de exploración sensorial: pared lila del lado suave y arena del lado áspero, ventana con nubes que
 *            pasan, guirnalda de telas, estanterías (izquierda: cosas suaves; derecha: cosas ásperas) cuyos objetos
 *            brincan cuando entra algo de su textura, motitas flotantes que se apartan del dedo, alfombra y plantas.
 *   arriba:  la MESA DE OBJETOS con cuatro puestos (los objetos del reto, separados y grandes).
 *   centro:  la cesta activa: CESTA NUBE SUAVE (retos 1 y 3) o CESTA ROCA ÁSPERA (reto 2). Tiene cara: abre la boca
 *            cuando un objeto pasa por encima, sonríe al recibir y hace «¡uy!» al rechazar. Su boca es la zona de
 *            recepción (con tolerancia amplia: config.juego.zonaCesta).
 *   abajo:   el COJÍN DE ESPERA: ahí descansan los objetos rechazados, siempre a la vista y listos para otro intento.
 *
 * Cada objeto responde a su textura al tocarlo (config.objetos[].reaccion): el algodón se aplasta y suelta motitas,
 * el peluche mueve sus pelitos, la seda hace olas, la lija raspa con granitos, la corteza cruje, la piedra hace toc…
 * No decide (ReglasCestas) ni habla (script.js): dibuja, lee el dedo y avisa con eventos.
 */
(function (global) {
    "use strict";

    var R = global.ReglasCestas;
    var G = global.GraficosCestas;
    var Phaser = global.Phaser;
    var W = 1280, H = 720;
    var FUENTE = "Fredoka, 'Arial Rounded MT Bold', Arial, sans-serif";
    var N_TIRAS = 10;

    /** Cómo responde cada textura al tocarla. */
    var REAC = {
        algodon: { golpe: "aplasta", amp: 0.24, sonido: "algodon", parti: "motas" },
        esponja: { golpe: "aplasta", amp: 0.34, sonido: "esponja", parti: "burbujas" },
        peluche: { golpe: "pelitos", sonido: "peluche", parti: "destellos" },
        seda: { golpe: "onda", amp: 1, sonido: "seda", parti: "brillos" },
        tela: { golpe: "onda", amp: 0.75, sonido: "tela", parti: "motas" },
        pluma: { golpe: "onda", amp: 0.85, sonido: "pluma", parti: "motas" },
        lija: { golpe: "raspa", sonido: "lija", parti: "granos" },
        corteza: { golpe: "grieta", sonido: "corteza", parti: "astillas" },
        piedra: { golpe: "roca", sonido: "piedra", parti: "relieve" }
    };
    var PASTEL = [0xffc9de, 0xd0bfff, 0xa5d8ff, 0xb2f2bb, 0xffec99, 0xffd8a8];
    var COLORES = [0xff6b6b, 0xffd43b, 0x69db7c, 0x4dabf7, 0xb197fc, 0xf783ac, 0xff922b];
    var DECO = { suave: ["cojin", "toalla", "oveja", "gorro"], aspero: ["pina", "ladrillo", "nuez", "cepillo"] };

    var cb = {};
    var S = { cfg: null, objetos: {}, retos: [], cestas: {}, nivel: 0, reto: null, juego: {} };
    var juego = null, escena = null, el = null, espera = null;

    // ------------------------------------------------------------------ utilidades

    function emitir(n, d) { if (cb[n]) { try { cb[n](d); } catch (e) { console.error("[Cestas] evento " + n, e); } } }
    function sonar(n, a) { var s = global.SonidosCestas; if (s && typeof s[n] === "function") { try { s[n](a); } catch (e) { /* sin audio */ } } }
    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    function lerp(a, b, t) { return a + (b - a) * t; }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function dist(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
    function kz(key) { var c = G.lienzo(key); return c && c.__escala ? c.__escala : 1; }
    function hsv(h, s, v) { return Phaser.Display.Color.HSVToRGB(((h % 1) + 1) % 1, s, v).color; }
    function colorNum(hex) { var n = parseInt(String(hex || "#ffffff").replace("#", ""), 16); return isFinite(n) ? n : 0xffffff; }
    function barajar(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    function esMundo() { return S.juego.mecanica === "mundo" && !!global.EscenaGranja; }
    function info(o, extra) {
        var d = { id: o.id, clase: o.clase, nombre: o.nombre, reaccion: o.reaccion };
        Object.keys(extra || {}).forEach(function (k) { d[k] = extra[k]; });
        return d;
    }

    // ------------------------------------------------------------------ distribución

    var L = {
        piso: 560,
        mesa: { x0: 292, x1: 988, y: 212 },
        puestosMesa: [400, 560, 720, 880], yMesa: 148, sMesa: 0.56,
        cesta: { x: 640, base: 598 },
        bandeja: { x: 820, y: 668, w: 500, h: 100 },
        puestosBandeja: [650, 765, 880, 995], yBandeja: 650, sBandeja: 0.42,
        sCesta: 0.48,
        ventana: { x0: 452, x1: 828, y0: 248, y1: 430 }
    };
    var HUECOS = { 3: [-84, 0, 84], 5: [-118, -59, 0, 59, 118] };
    var ALTO_DENTRO = 206; // centro de un objeto dentro de la cesta, medido desde la base (en píxeles del dibujo)

    // ------------------------------------------------------------------ escena

    function Escena() { Phaser.Scene.call(this, { key: "cestas-sensoriales" }); }
    Escena.prototype = Object.create(Phaser.Scene.prototype);
    Escena.prototype.constructor = Escena;
    var P = Escena.prototype;

    var NO_PROPS = { targets: 1, duration: 1, ease: 1, delay: 1, yoyo: 1, repeat: 1, onComplete: 1, onUpdate: 1, hold: 1, repeatDelay: 1 };

    /** Tween como Promise; si la pestaña se oculta y el tween no corre, un plazo lo termina en su valor final. */
    P.tw = function (c) {
        var self = this, fin = c.onComplete, hecho = false;
        var obj = Array.isArray(c.targets) ? c.targets : [c.targets];
        var ini = obj.map(function (o) { var k = {}; Object.keys(c).forEach(function (p) { if (!NO_PROPS[p] && o) k[p] = o[p]; }); return k; });
        return new Promise(function (resolve) {
            var terminar = function () { if (hecho) return; hecho = true; if (fin) { try { fin(); } catch (e) { console.error("[Cestas] tween", e); } } resolve(); };
            c.onComplete = terminar;
            var t = self.tweens.add(c);
            var plazo = (Number(c.duration) || 0) * (c.yoyo ? 2 : 1) * ((c.repeat || 0) + 1) + (Number(c.delay) || 0) + (Number(c.hold) || 0) + 600;
            setTimeout(function () {
                if (hecho) return;
                try { t.remove(); } catch (e) { /* ya terminó */ }
                obj.forEach(function (o, i) {
                    if (!o) return;
                    Object.keys(c).forEach(function (p) { if (NO_PROPS[p]) return; if (c.yoyo) o[p] = ini[i][p]; else if (typeof c[p] === "number") o[p] = c[p]; });
                });
                if (c.onUpdate) { try { c.onUpdate(); } catch (e) { /* nada */ } }
                terminar();
            }, plazo);
        });
    };
    /** Avanza p de 0 a 1 (con su curva) y llama paso(p) en cada cuadro; respaldo por tiempo como tw. */
    P.anim = function (ms, paso, ease) {
        var d = { p: 0 };
        return this.tw({ targets: d, p: 1, duration: ms, ease: ease || "Sine.easeInOut", onUpdate: function () { paso(d.p); } }).then(function () { paso(1); });
    };

    P.img = function (key, x, y, s) { var im = this.add.image(x, y, key); im.setScale((s == null ? 1 : s) / kz(key)); return im; };
    P.texto = function (x, y, txt, tam, color, borde) {
        return this.add.text(x, y, txt, {
            fontFamily: FUENTE, fontSize: tam + "px", fontStyle: "bold", color: color || "#ffffff", align: "center",
            stroke: borde || "#4c2a85", strokeThickness: Math.max(3, Math.round(tam / 6))
        }).setOrigin(0.5);
    };

    P.create = function () {
        escena = this;
        var self = this;
        G.claves().forEach(function (k) { if (!self.textures.exists(k)) self.textures.addCanvas(k, G.lienzo(k)); });
        this.t = 0;
        this.estado = "inicio";
        this.entradaOn = false;
        this.demoActiva = false;
        this.demoCancel = false;
        this.ayudaAuto = true;
        this.pausado = false;
        this.tQuieto = 0;
        this.parts = [];
        this.objs = [];
        this.puntero = null;
        this.estadoReto = null;
        this.estadoDemo = null;
        this.coleccion = { nube: [], roca: [] };
        this.amb = { act: 0, ilum: 0, tinte: 0, colTinte: 0xffffff, fiesta: false, hue: 0, guirnalda: 0, ventana: 0 };
        this.dedo = { x: -999, y: -999, on: false };
        this.crearFondo();
        this.crearRustico();
        this.crearGranero();
        if (!esMundo()) this.crearMesa();
        this.crearBandeja();
        this.cestas = { nube: this.crearCesta("nube"), roca: this.crearCesta("roca") };
        if (S.juego.mecanica === "carretilla") this.crearCarro();
        this.cesta = null;
        this.ayudaG = this.add.graphics().setDepth(75);
        this.capaLuz = this.add.graphics().setDepth(80);

        this.input.on("pointerdown", function (p) { self.dedo.on = true; self.bajar(p.worldX, p.worldY, p.id, false); });
        this.input.on("pointermove", function (p) { self.dedo.x = p.worldX; self.dedo.y = p.worldY; self.mover(p.worldX, p.worldY, p.id); });
        this.input.on("pointerup", function (p) { self.dedo.on = false; self.subir(p.worldX, p.worldY, p.id); });
        this.input.on("gameout", function () { self.dedo.on = false; if (self.puntero && !self.puntero.demo) self.subir(self.puntero.o.x, self.puntero.o.y, self.puntero.id); });

        if (espera) { var r = espera; espera = null; r(true); }
    };

    // ------------------------------------------------------------------ fondo: sala sensorial que reacciona

    P.crearFondo = function () {
        var g = this.add.graphics().setDepth(0), i, k, rnd = Phaser.Math.RND, self = this;
        rnd.sow(["granero-fondo"]);
        // pared del granero: tablones verticales con vetas y clavos
        for (var x = 0; x < W; x += 40) {
            g.fillStyle((x / 40) % 2 ? 0xc8734f : 0xbd6a47, 1); g.fillRect(x, 0, 40, L.piso);
            g.lineStyle(3, 0x9c4f33, 1); g.lineBetween(x, 0, x, L.piso);
            for (k = 0; k < 3; k++) { var vy = rnd.between(40, L.piso - 40); g.lineStyle(2, 0xa95a3b, 0.7); g.lineBetween(x + 10, vy, x + 18, vy + 30); }
        }
        // vigas horizontales
        [[118, 22], [L.piso - 70, 16]].forEach(function (v) {
            g.fillStyle(0x6b3f22, 1); g.fillRect(0, v[0], W, v[1]);
            g.fillStyle(0x8d5a32, 1); g.fillRect(0, v[0], W, 5);
            for (var q = 20; q < W; q += 80) { g.fillStyle(0x3b2414, 1); g.fillCircle(q, v[0] + v[1] / 2, 3); }
        });
        // cerchas del techo
        g.lineStyle(20, 0x6b3f22, 1); g.lineBetween(0, 128, 640, 6); g.lineBetween(W, 128, 640, 6);
        g.lineStyle(14, 0x6b3f22, 1); g.lineBetween(640, 6, 640, 120); g.lineBetween(320, 68, 400, 120); g.lineBetween(960, 68, 880, 120);
        g.lineStyle(4, 0x8d5a32, 1); g.lineBetween(0, 120, 640, -2); g.lineBetween(W, 120, 640, -2);

        // portón trasero abierto: afuera se ve el campo (las nubes del cielo se dibujan vivas)
        var v = L.ventana;
        g.fillGradientStyle(0x4dabf7, 0x4dabf7, 0xd0ebff, 0xd0ebff, 1);
        g.fillRect(v.x0, v.y0, v.x1 - v.x0, L.piso - v.y0);
        this.ventanaG = this.add.graphics().setDepth(1);
        var cg = this.add.graphics().setDepth(2);
        // sol, colinas, cerca y un arbolito
        cg.fillStyle(0xffe066, 1); cg.fillCircle(v.x1 - 60, v.y0 + 70, 30);
        cg.fillStyle(0xfff3bf, 0.5); cg.fillCircle(v.x1 - 60, v.y0 + 70, 42);
        cg.fillStyle(0x8ce99a, 1); cg.fillEllipse(v.x0 + 90, v.y1 + 40, 360, 140);
        cg.fillStyle(0x69db7c, 1); cg.fillEllipse(v.x1 - 80, v.y1 + 50, 420, 150);
        cg.fillStyle(0x51cf66, 1); cg.fillRect(v.x0, v.y1 + 50, v.x1 - v.x0, L.piso - v.y1 - 50);
        cg.fillStyle(0x7c4f2a, 1); cg.fillRect(v.x0 + 60, v.y1 - 30, 12, 60);
        cg.fillStyle(0x40c057, 1); cg.fillCircle(v.x0 + 66, v.y1 - 44, 30); cg.fillCircle(v.x0 + 46, v.y1 - 30, 20); cg.fillCircle(v.x0 + 88, v.y1 - 30, 20);
        for (x = v.x0 + 10; x < v.x1; x += 34) { cg.fillStyle(0xffffff, 1); cg.fillRect(x, v.y1 + 46, 8, 34); }
        cg.fillRect(v.x0, v.y1 + 54, v.x1 - v.x0, 6); cg.fillRect(v.x0, v.y1 + 70, v.x1 - v.x0, 6);
        // marco blanco del portón y las dos hojas abiertas con su X
        cg.lineStyle(14, 0xffffff, 1); cg.strokeRect(v.x0 - 7, v.y0 - 7, v.x1 - v.x0 + 14, L.piso - v.y0 + 14);
        [[v.x0 - 92, v.x0 - 14], [v.x1 + 14, v.x1 + 92]].forEach(function (d) {
            cg.fillStyle(0xe8590c, 1); cg.fillRect(d[0], v.y0, d[1] - d[0], L.piso - v.y0);
            for (var q = d[0] + 13; q < d[1]; q += 13) { cg.lineStyle(2, 0xc2410c, 1); cg.lineBetween(q, v.y0, q, L.piso); }
            cg.lineStyle(6, 0xffffff, 1); cg.strokeRect(d[0], v.y0, d[1] - d[0], L.piso - v.y0);
            cg.lineBetween(d[0], v.y0, d[1], L.piso); cg.lineBetween(d[1], v.y0, d[0], L.piso);
        });
        this.nubesVentana = [];
        for (i = 0; i < 4; i++) this.nubesVentana.push({ x: v.x0 + rnd.between(0, v.x1 - v.x0), y: v.y0 + 30 + rnd.between(0, 80), s: 0.6 + rnd.frac() * 0.5, v: 8 + rnd.frac() * 10, puff: 0 });

        // pajares arriba a los lados, con paja que cuelga
        var pajar = function (x0, x1) {
            var pg = self.add.graphics().setDepth(3);
            pg.fillStyle(0x6b3f22, 1); pg.fillRect(x0, 196, x1 - x0, 18);
            for (var q = 0; q < 16; q++) { var hx = x0 + 10 + q * (x1 - x0 - 20) / 15; pg.fillStyle([0xf2c94c, 0xe9b949, 0xffd43b][q % 3], 1); pg.fillCircle(hx, 186, 24 + (q % 3) * 4); }
            for (q = 0; q < 26; q++) { var sx = x0 + rnd.between(4, x1 - x0 - 4); pg.lineStyle(3, [0xf2c94c, 0xd9a520][q % 2], 1); pg.lineBetween(sx, 212, sx + rnd.between(-6, 6), 222 + rnd.between(0, 18)); }
            pg.lineStyle(10, 0x6b3f22, 1); pg.lineBetween(x0 + 12, 214, x0 + 12, 236); pg.lineBetween(x1 - 12, 214, x1 - 12, 236);
        };
        pajar(0, 290); pajar(990, W);

        // piso de tierra con paja
        g.fillStyle(0xd9a66b, 1); g.fillRect(0, L.piso, W, H - L.piso);
        g.fillStyle(0xc89058, 1); g.fillRect(0, L.piso, W, 10);
        for (i = 0; i < 140; i++) {
            var px = rnd.between(0, W), py = rnd.between(L.piso + 14, H - 4);
            g.lineStyle(2.5, [0xf2c94c, 0xe9b949, 0xd9a520][i % 3], 0.9); g.lineBetween(px, py, px + rnd.between(-12, 12), py - rnd.between(2, 8));
        }
        // nido de paja bajo la cesta
        g.fillStyle(0x000000, 0.12); g.fillEllipse(640, 612, 560, 100);
        g.fillStyle(0xf2c94c, 1); g.fillEllipse(640, 604, 540, 92);
        for (i = 0; i < 70; i++) { var an = rnd.frac() * Math.PI * 2, rr = 0.55 + rnd.frac() * 0.45; var nx = 640 + Math.cos(an) * 260 * rr, ny = 604 + Math.sin(an) * 42 * rr; g.lineStyle(3, [0xd9a520, 0xffd43b][i % 2], 1); g.lineBetween(nx, ny, nx + Math.cos(an + 1.5) * 18, ny + Math.sin(an + 1.5) * 4); }

        // izquierda: fardos de paja apilados con cosas suaves encima; derecha: barriles y un cajón con cosas ásperas
        var fardos = this.add.graphics().setDepth(6);
        var fardo = function (x0, y0, w, h, algodon) {
            fardos.fillStyle(0x000000, 0.15); fardos.fillRoundedRect(x0 + 4, y0 + 5, w, h, 10);
            fardos.fillStyle(algodon ? 0xffffff : 0xf2c94c, 1); fardos.fillRoundedRect(x0, y0, w, h, 10);
            for (var q = 0; q < w / 7; q++) { fardos.lineStyle(2, algodon ? 0xe9ecef : 0xd9a520, 1); fardos.lineBetween(x0 + 4 + q * 7, y0 + 4, x0 + 2 + q * 7, y0 + h - 4); }
            fardos.lineStyle(5, 0xa0522d, 1); fardos.lineBetween(x0 + w * 0.25, y0, x0 + w * 0.25, y0 + h); fardos.lineBetween(x0 + w * 0.75, y0, x0 + w * 0.75, y0 + h);
            fardos.lineStyle(3, algodon ? 0xd0bfff : 0xc08a1e, 1); fardos.strokeRoundedRect(x0, y0, w, h, 10);
        };
        fardo(16, 482, 120, 78); fardo(136, 482, 120, 78);
        fardo(36, 404, 110, 78, true); fardo(146, 404, 100, 78);
        fardo(76, 326, 120, 78);
        var bar = this.add.graphics().setDepth(6);
        var barril = function (cx, y0) {
            bar.fillStyle(0x000000, 0.15); bar.fillRoundedRect(cx - 40 + 4, y0 + 5, 80, 100, 18);
            bar.fillStyle(0xa47148, 1); bar.fillRoundedRect(cx - 40, y0, 80, 100, 18);
            for (var q = -30; q <= 30; q += 15) { bar.lineStyle(2, 0x7c4f2a, 1); bar.lineBetween(cx + q, y0 + 4, cx + q, y0 + 96); }
            bar.lineStyle(6, 0x495057, 1); bar.lineBetween(cx - 40, y0 + 22, cx + 40, y0 + 22); bar.lineBetween(cx - 40, y0 + 78, cx + 40, y0 + 78);
            bar.fillStyle(0x8d5a32, 1); bar.fillEllipse(cx, y0 + 2, 76, 16);
        };
        barril(1080, 460); barril(1180, 460);
        bar.fillStyle(0x000000, 0.15); bar.fillRect(1074, 384, 128, 80);
        bar.fillStyle(0xc69c72, 1); bar.fillRect(1070, 378, 128, 80);
        bar.lineStyle(4, 0x7c4f2a, 1); bar.strokeRect(1070, 378, 128, 80); bar.lineBetween(1070, 378, 1198, 458); bar.lineBetween(1198, 378, 1070, 458);
        // horquilla y rastrillo colgados en la pared (derecha)
        bar.lineStyle(6, 0x8d5a32, 1); bar.lineBetween(1236, 250, 1236, 430);
        bar.lineStyle(4, 0x868e96, 1); [-12, 0, 12].forEach(function (d) { bar.lineBetween(1236 + d, 230, 1236 + d, 256); }); bar.lineBetween(1222, 256, 1250, 256);
        // escalera al pajar (izquierda)
        bar.lineStyle(7, 0x8d5a32, 1); bar.lineBetween(262, 214, 262, 330); bar.lineBetween(300, 214, 300, 330);
        for (var e = 236; e < 330; e += 24) { bar.lineStyle(5, 0x8d5a32, 1); bar.lineBetween(262, e, 300, e); }

        // cosas del inventario encima (brincan cuando entra algo de su textura)
        this.estantes = [];
        var deco = function (id, x, y, tipo, s) {
            var key = "obj-" + id;
            if (!self.textures.exists(key)) return;
            var im = self.img(key, x, y, s || 0.28).setDepth(7);
            self.estantes.push({ im: im, x: x, y: y, s: s || 0.28, tipo: tipo, bump: 0, fase: self.estantes.length * 1.3 });
        };
        deco("oveja", 136, 296, "suave", 0.3); deco("cojin", 60, 380, "suave", 0.24); deco("gorro", 214, 380, "suave", 0.24); deco("toalla", 196, 460, "suave", 0.22);
        deco("pina", 1134, 346, "aspero", 0.26); deco("nuez", 1080, 438, "aspero", 0.22); deco("cepillo", 1180, 440, "aspero", 0.22); deco("ladrillo", 1110, 690, "aspero", 0.22);

        // pollitos que pían y saltan (reaccionan al dedo y a lo suave)
        this.plantaG = this.add.graphics().setDepth(9);
        this.plantas = [{ x: 1150, y: 640, tipo: "suave", agita: 0, f: 0 }, { x: 1230, y: 660, tipo: "suave", agita: 0, f: 2 }];
        // guirnalda de bombillitas entre las vigas
        this.guirnaldaG = this.add.graphics().setDepth(5);
        // motitas de polvo dorado en la luz
        this.motas = [];
        for (i = 0; i < 30; i++) {
            var m = this.img("punto", rnd.between(0, W), rnd.between(0, L.piso), 0.25 + rnd.frac() * 0.3).setDepth(36).setTint([0xfff3bf, 0xffe066, 0xffffff][i % 3]).setAlpha(0.6);
            this.motas.push({ im: m, f: rnd.frac() * 6, vx: (rnd.frac() - 0.5) * 8, vy: -4 - rnd.frac() * 8, ex: 0, ey: 0 });
        }
    };

    P.dibujarFondoVivo = function (dt) {
        var a = this.amb, t = this.t, v = L.ventana, self = this;
        // nubes del cielo, afuera del portón (se inflan cuando entra algo suave)
        var vg = this.ventanaG;
        vg.clear();
        this.nubesVentana.forEach(function (n) {
            n.puff = Math.max(0, n.puff - dt * 0.8);
            n.x += n.v * dt * (1 + a.ventana * 3);
            if (n.x > v.x1 + 60) n.x = v.x0 - 60;
            var s = n.s * (1 + n.puff * 0.35);
            vg.fillStyle(0xffffff, 0.95);
            [[-26, 6, 18], [0, -6, 24], [26, 6, 18], [10, 10, 18], [-12, 10, 16]].forEach(function (b) {
                var cx = n.x + b[0] * s, cy = n.y + b[1] * s, r = b[2] * s;
                if (cx - r < v.x0 || cx + r > v.x1) return;
                vg.fillCircle(cx, cy, r);
            });
        });
        // guirnalda de bombillitas que se encienden con cada acierto
        a.guirnalda = Math.max(0, a.guirnalda - dt * 0.6);
        var gg = this.guirnaldaG;
        gg.clear();
        gg.lineStyle(3, 0x3b2414, 0.9);
        gg.beginPath();
        for (var x = 0; x <= W; x += 20) { var yy = 140 + Math.sin(x / W * Math.PI * 2) * 12 + Math.sin(t * 1.6 + x * 0.01) * 2 * (1 + a.guirnalda * 3); if (x === 0) gg.moveTo(x, yy); else gg.lineTo(x, yy); }
        gg.strokePath();
        for (var i = 0; i < 26; i++) {
            var bx = 24 + i * 48, by = 140 + Math.sin(bx / W * Math.PI * 2) * 12 + Math.sin(t * 1.6 + bx * 0.01) * 2 * (1 + a.guirnalda * 3) + 10;
            var col = COLORES[i % COLORES.length], brillo = 0.55 + 0.25 * Math.sin(t * 3 + i) + a.guirnalda * 0.4 + (a.fiesta ? 0.3 : 0);
            gg.fillStyle(col, Math.min(1, brillo) * 0.35); gg.fillCircle(bx, by, 11 + a.guirnalda * 6);
            gg.fillStyle(col, 1); gg.fillEllipse(bx, by, 10, 14);
            gg.fillStyle(0xffffff, 0.7); gg.fillCircle(bx - 2, by - 3, 2.5);
            gg.fillStyle(0x495057, 1); gg.fillRect(bx - 3, by - 11, 6, 4);
        }
        // pollitos: respiran, saltan con lo suave y si el dedo pasa cerca
        var pg = this.plantaG;
        pg.clear();
        this.plantas.forEach(function (pl) {
            pl.agita = Math.max(0, pl.agita - dt * 0.9);
            if (self.dedo.on && dist(self.dedo.x, self.dedo.y, pl.x, pl.y - 20) < 80) pl.agita = Math.min(1, pl.agita + dt * 3);
            var hop = Math.abs(Math.sin(t * 9 + pl.f)) * 16 * pl.agita, y = pl.y - hop, x = pl.x, sq = 1 + Math.sin(t * 3 + pl.f) * 0.03;
            pg.fillStyle(0x000000, 0.15); pg.fillEllipse(x, pl.y + 22, 50 - hop, 10);
            pg.fillStyle(0xffd43b, 1); pg.fillEllipse(x, y, 52 * sq, 46 / sq);
            pg.fillStyle(0xffe066, 1); pg.fillCircle(x + 6, y - 24, 18);
            pg.fillStyle(0xfab005, 1); pg.fillEllipse(x - 10, y + 2, 22, 14 + Math.sin(t * 14) * 4 * pl.agita);
            pg.fillStyle(0x343a40, 1); pg.fillCircle(x + 12, y - 28, 3.5);
            pg.fillStyle(0xff922b, 1); pg.fillTriangle(x + 22, y - 26, x + 34, y - 22, x + 22, y - 18);
            pg.lineStyle(3, 0xff922b, 1); pg.lineBetween(x - 6, y + 20, x - 6, pl.y + 22); pg.lineBetween(x + 8, y + 20, x + 8, pl.y + 22);
            pg.fillStyle(0xff8787, 0.5); pg.fillCircle(x + 4, y - 20, 4);
        });
        // cosas sobre los fardos y barriles: brincan cuando entra algo de su textura
        this.estantes.forEach(function (e) {
            e.bump = Math.max(0, e.bump - dt * 1.3);
            var hop = Math.abs(Math.sin(t * 9 + e.fase)) * 10 * e.bump;
            if (e.tipo === "suave") { e.im.setPosition(e.x, e.y - hop); e.im.setScale(e.s / kz(e.im.texture.key) * (1 + e.bump * 0.12 * Math.sin(t * 12))); }
            else e.im.setPosition(e.x + Math.sin(t * 50 + e.fase) * 3 * e.bump, e.y - hop * 0.4);
        });
        // motitas de polvo dorado: suben despacio, se apartan del dedo
        var dd = this.dedo;
        this.motas.forEach(function (m) {
            var im = m.im;
            im.x += (m.vx + Math.sin(t * 0.8 + m.f) * 6) * dt * (1 + a.act);
            im.y += m.vy * dt * (1 + a.act * 2);
            if (dd.on || self.puntero) {
                var dx = im.x - dd.x, dy = im.y - dd.y, d2 = dx * dx + dy * dy;
                if (d2 < 9000) { var k2 = (1 - d2 / 9000) * 260 * dt; var d = Math.sqrt(d2) || 1; im.x += dx / d * k2; im.y += dy / d * k2; }
            }
            if (im.y < -10) { im.y = L.piso + 10; im.x = Math.random() * W; }
            if (im.x < -10) im.x = W + 10; else if (im.x > W + 10) im.x = -10;
            im.setAlpha(0.35 + Math.sin(t * 2 + m.f) * 0.25 + (a.fiesta ? 0.3 : 0));
        });
    };

    // ------------------------------------------------------------------ ambientación rústica de la Cesta Roca (reto 2)

    /**
     * Capa que aparece (con fundido) mientras la Cesta Roca está en el centro: arco de piedras con musgo detrás de la
     * cesta, troncos con corteza y un montón de rocas en el piso, fósiles en relieve en la pared, enredaderas que se
     * mecen, un rayo de luz que destaca la cesta, luciérnagas verdes y hojitas que caen. Reacciona a cada acierto:
     * las piedras del arco se encienden en ola, las luciérnagas vuelan hacia la cesta y caen hojas de las enredaderas.
     */
    P.crearRustico = function () {
        var rnd = Phaser.Math.RND, i, k;
        rnd.sow(["rustico"]);
        var r = this.rus = { a: 0, obj: 0, pulso: 0, atrae: 0, fiesta: 0, tHoja: 1, estaticos: [], arco: [], luc: [] };
        var g = this.add.graphics().setDepth(8);
        r.estaticos.push(g);
        var poli = function (gr, cx, cy, rad, lados, giro, jit) {
            var pts = [];
            for (var q = 0; q < lados; q++) { var an = giro + q / lados * Math.PI * 2, rr = rad * (1 - jit / 2 + rnd.frac() * jit); pts.push({ x: cx + Math.cos(an) * rr, y: cy + Math.sin(an) * rr * 0.82 }); }
            gr.fillPoints(pts, true);
            return pts;
        };
        var GRIS = [0xa8a294, 0x8a8578, 0xbdb6a6, 0x9c968a];
        // arco de piedras detrás de la cesta
        var cx = 640, cy = 600, R = 296, n = 17;
        for (i = 0; i < n; i++) {
            var an = Math.PI + Math.PI * (i + 0.5) / n, px = cx + Math.cos(an) * R, py = cy + Math.sin(an) * R;
            g.fillStyle(0x000000, 0.18); poli(g, px + 4, py + 5, 30, 7, an, 0.25);
            g.fillStyle(GRIS[i % GRIS.length], 1);
            var pts = poli(g, px, py, 30, 7, an, 0.25);
            g.lineStyle(3, 0x495057, 1); g.strokePoints(pts, true);
            g.fillStyle(0xffffff, 0.3); g.fillEllipse(px - 8, py - 9, 20, 9);
            for (k = 0; k < 7; k++) { g.fillStyle(k % 2 ? 0x5c5a52 : 0xe9ecef, 0.6); g.fillCircle(px + rnd.between(-18, 18), py + rnd.between(-14, 14), rnd.between(1, 3)); }
            if (i % 3 === 1) { g.fillStyle(0x82c91e, 1); g.fillEllipse(px, py - 20, 30, 11); g.fillStyle(0xc0eb75, 1); g.fillCircle(px - 7, py - 23, 4); }
            r.arco.push({ x: px, y: py, luz: 0, luzEn: 0, i: i });
        }
        // clave del arco con un fósil en espiral
        var espiral = function (gr, x, y, rad, color) {
            gr.lineStyle(3, color, 1); gr.beginPath();
            for (var q = 0; q <= 60; q++) { var aa = q / 60 * Math.PI * 5, rr = 2 + rad * q / 60; if (q === 0) gr.moveTo(x + Math.cos(aa) * rr, y + Math.sin(aa) * rr); else gr.lineTo(x + Math.cos(aa) * rr, y + Math.sin(aa) * rr); }
            gr.strokePath();
            for (q = 0; q < 10; q++) { var ab = q / 10 * Math.PI * 2; gr.lineBetween(x + Math.cos(ab) * rad * 0.55, y + Math.sin(ab) * rad * 0.55, x + Math.cos(ab) * rad, y + Math.sin(ab) * rad); }
        };
        g.fillStyle(0xd6d0c2, 1); g.fillCircle(cx, cy - R, 24); g.lineStyle(3, 0x495057, 1); g.strokeCircle(cx, cy - R, 24);
        espiral(g, cx, cy - R, 18, 0x6f6a5e);
        // fósiles en relieve en la pared (a los lados del arco)
        [[300, 380], [980, 380]].forEach(function (f) {
            g.fillStyle(0x000000, 0.1); g.fillCircle(f[0] + 3, f[1] + 4, 30);
            g.fillStyle(0xd6d0c2, 1); g.fillCircle(f[0], f[1], 30);
            g.lineStyle(3, 0x8a8578, 1); g.strokeCircle(f[0], f[1], 30);
            espiral(g, f[0], f[1], 24, 0x8a8578);
        });
        // grava en el piso, a los dos lados del cojín de espera
        for (i = 0; i < 46; i++) {
            var gx = i % 2 ? rnd.between(8, 310) : rnd.between(970, 1272), gy = rnd.between(574, 712);
            g.fillStyle(GRIS[i % 4], 0.9); g.fillEllipse(gx, gy, rnd.between(8, 16), rnd.between(5, 9));
            g.fillStyle(0xffffff, 0.35); g.fillCircle(gx - 2, gy - 2, 1.5);
        }
        // troncos con corteza (izquierda)
        var tronco = function (x0, x1, y, alto) {
            g.fillStyle(0x000000, 0.18); g.fillRoundedRect(x0 + 4, y + 5, x1 - x0, alto, 12);
            g.fillStyle(0x8d6340, 1); g.fillRoundedRect(x0, y, x1 - x0, alto, 12);
            g.lineStyle(3, 0x4a2e19, 1); g.strokeRoundedRect(x0, y, x1 - x0, alto, 12);
            for (var q = 0; q < (x1 - x0) / 14; q++) { var lx = x0 + 10 + q * 14; g.lineStyle(2.5, 0x5c3d1e, 0.85); g.lineBetween(lx, y + 4, lx + rnd.between(-4, 4), y + alto - 4); }
            var rc = alto / 2;
            g.fillStyle(0xe2ad73, 1); g.fillCircle(x1, y + rc, rc); g.lineStyle(3, 0x4a2e19, 1); g.strokeCircle(x1, y + rc, rc);
            g.lineStyle(2, 0xb07d4f, 1); g.strokeCircle(x1, y + rc, rc * 0.65); g.strokeCircle(x1, y + rc, rc * 0.32);
        };
        tronco(26, 186, 660, 44);
        tronco(50, 170, 618, 42);
        tronco(80, 150, 584, 36);
        g.fillStyle(0x82c91e, 1); g.fillEllipse(110, 586, 36, 10); g.fillEllipse(70, 622, 26, 9);
        // montón de rocas con musgo y un helecho (derecha)
        [[1150, 690, 46], [1222, 682, 38], [1096, 688, 30], [1186, 648, 34], [1250, 640, 22]].forEach(function (q, j) {
            g.fillStyle(0x000000, 0.18); poli(g, q[0] + 4, q[1] + 5, q[2], 8, j, 0.2);
            g.fillStyle(GRIS[j % 4], 1);
            var pp = poli(g, q[0], q[1], q[2], 8, j, 0.2);
            g.lineStyle(3, 0x495057, 1); g.strokePoints(pp, true);
            g.fillStyle(0xffffff, 0.3); g.fillEllipse(q[0] - q[2] * 0.3, q[1] - q[2] * 0.35, q[2] * 0.7, q[2] * 0.3);
            for (var m = 0; m < 9; m++) { g.fillStyle(m % 2 ? 0x5c5a52 : 0xe9ecef, 0.6); g.fillCircle(q[0] + rnd.between(-q[2] * 0.6, q[2] * 0.6), q[1] + rnd.between(-q[2] * 0.4, q[2] * 0.4), rnd.between(1, 3)); }
        });
        g.fillStyle(0x82c91e, 1); g.fillEllipse(1186, 620, 40, 12); g.fillStyle(0xc0eb75, 1); g.fillCircle(1178, 616, 5);
        for (k = 0; k < 5; k++) {
            var ha = -Math.PI / 2 + (k - 2) * 0.4, hx = 1110 + Math.cos(ha) * 60, hy = 660 + Math.sin(ha) * 60;
            g.lineStyle(4, 0x2b8a3e, 1); g.lineBetween(1110, 664, hx, hy);
            for (var h = 1; h < 5; h++) { var fx = lerp(1110, hx, h / 5), fy = lerp(664, hy, h / 5); g.fillStyle(0x40c057, 1); g.fillEllipse(fx - 6, fy, 12, 6); g.fillEllipse(fx + 6, fy, 12, 6); }
        }
        // luces que se mueven: brillo del arco (ADD), enredaderas y rayo de luz
        r.brilloG = this.add.graphics().setDepth(8.5).setBlendMode(Phaser.BlendModes.ADD);
        r.vides = this.add.graphics().setDepth(8.6);
        r.foco = this.add.graphics().setDepth(28).setBlendMode(Phaser.BlendModes.ADD);
        // luciérnagas verdes
        for (i = 0; i < 16; i++) {
            var im = this.img("punto", rnd.between(60, 1220), rnd.between(240, 560), 0.3 + rnd.frac() * 0.2).setDepth(37).setTint(i % 2 ? 0x8ce99a : 0xc0eb75).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
            r.luc.push({ im: im, vx: (rnd.frac() - 0.5) * 40, vy: (rnd.frac() - 0.5) * 30, f: rnd.frac() * 6 });
        }
        r.estaticos.forEach(function (o) { o.setAlpha(0).setVisible(false); });
    };

    /** Cada acierto en la Cesta Roca: ola de luz por el arco, luciérnagas a la cesta y hojitas que caen. */
    P.reaccionRustica = function () {
        var r = this.rus, t = this.t, self = this;
        if (!r || r.obj < 0.5) return;
        r.pulso = 1;
        r.atrae = 1.4;
        r.arco.forEach(function (p, i) { p.luzEn = t + i * 0.045; });
        [270, 1010].forEach(function (x) { self.chispas(x, 150, 4, "hoja", [0x69db7c, 0x40c057, 0x94d82d], { vel: 90, g: 90, vida: 2, s: 0.55, giro: 4 }); });
    };

    P.actualizarRustico = function (dt) {
        var r = this.rus, t = this.t;
        if (!r) return;
        r.a = lerp(r.a, r.obj, 1 - Math.exp(-dt * 2.2));
        if (Math.abs(r.a - r.obj) < 0.004) r.a = r.obj;
        r.pulso = Math.max(0, r.pulso - dt * 0.8);
        r.atrae = Math.max(0, r.atrae - dt);
        r.fiesta = Math.max(0, r.fiesta - dt * 0.25);
        var a = r.a, ver = a > 0.01;
        r.estaticos.forEach(function (o) { o.setAlpha(a); if (o.visible !== ver) o.setVisible(ver); });
        var bg = r.brilloG, vg = r.vides, fg = r.foco;
        bg.clear(); vg.clear(); fg.clear();
        if (!ver) { r.luc.forEach(function (l) { l.im.setAlpha(0); }); return; }
        // piedras del arco que se encienden
        r.arco.forEach(function (p) {
            if (p.luzEn && t >= p.luzEn) { p.luz = 1; p.luzEn = 0; }
            p.luz = Math.max(0, p.luz - dt * 0.9);
            var l = Math.max(p.luz, r.fiesta * (0.5 + 0.5 * Math.sin(t * 6 + p.i)));
            if (l < 0.02) return;
            bg.fillStyle(0x69db7c, 0.5 * l * a); bg.fillCircle(p.x, p.y, 30);
            bg.fillStyle(0xffffff, 0.45 * l * a); bg.fillCircle(p.x - 6, p.y - 7, 8);
        });
        // enredaderas que cuelgan y se mecen (más cuando algo entra a la cesta)
        [270, 1010].forEach(function (x0, j) {
            var px = x0, py = 40;
            for (var y = 50; y <= 210; y += 10) {
                var k = (y - 40) / 170, x = x0 + Math.sin(t * 1.3 + y * 0.03 + j) * (4 + r.pulso * 10) * k;
                vg.lineStyle(4, 0x2b8a3e, a); vg.lineBetween(px, py, x, y);
                if (y % 30 === 20) { var lado = (y / 30) % 2 < 1 ? -1 : 1; vg.fillStyle(0x40c057, a); vg.fillEllipse(x + lado * 9, y, 16, 9); vg.fillStyle(0x8ce99a, a); vg.fillCircle(x + lado * 11, y - 2, 2.5); }
                px = x; py = y;
            }
        });
        // rayo de luz que destaca la cesta
        var lp = 0.055 + Math.sin(t * 1.2) * 0.012 + r.pulso * 0.06 + r.fiesta * 0.05;
        fg.fillStyle(0xfff9db, lp * a);
        fg.fillPoints([{ x: 586, y: 0 }, { x: 694, y: 0 }, { x: 860, y: 600 }, { x: 420, y: 600 }], true);
        fg.fillStyle(0xd3f9d8, (0.16 + r.pulso * 0.2) * a); fg.fillEllipse(640, 600, 440 + r.pulso * 60, 66);
        // luciérnagas
        var bc = this.cesta ? this.bocaDe(this.cesta) : { x: 640, y: 420 };
        r.luc.forEach(function (l) {
            var im = l.im;
            if (r.atrae > 0) {
                var dx = bc.x - im.x, dy = bc.y - 40 - im.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
                l.vx = lerp(l.vx, dx / d * 260, dt * 4); l.vy = lerp(l.vy, dy / d * 260, dt * 4);
                if (d < 50) { l.vx = (Math.random() - 0.5) * 300; l.vy = -100 - Math.random() * 120; }
            } else {
                l.vx += (Math.random() - 0.5) * 60 * dt; l.vy += (Math.random() - 0.5) * 60 * dt;
                var sp = Math.sqrt(l.vx * l.vx + l.vy * l.vy);
                if (sp > 45) { l.vx *= 45 / sp; l.vy *= 45 / sp; }
            }
            im.x += l.vx * dt; im.y += l.vy * dt;
            if (im.x < 40 || im.x > 1240) l.vx = -l.vx;
            if (im.y < 230 || im.y > 570) l.vy = -l.vy;
            im.x = clamp(im.x, 40, 1240); im.y = clamp(im.y, 230, 570);
            im.setAlpha(a * (0.35 + 0.65 * Math.abs(Math.sin(t * 2.5 + l.f))));
        });
        // hojitas que caen de vez en cuando
        r.tHoja -= dt;
        if (r.tHoja <= 0 && a > 0.5) {
            r.tHoja = 1.6 + Math.random() * 1.6;
            var hj = this.img("hoja", 120 + Math.random() * 1040, -14, 0.5 + Math.random() * 0.3).setDepth(36).setTint([0x69db7c, 0x40c057, 0x94d82d, 0xc0eb75][Math.floor(Math.random() * 4)]);
            this.parts.push({ im: hj, vx: (Math.random() - 0.5) * 30, vy: 45 + Math.random() * 25, g: 0, t: 0, vida: 9, giro: 0, hoja: true });
        }
    };


    // ------------------------------------------------------------------ ambientación del Gran Granero de Texturas (reto 3)

    /**
     * Capa que aparece con fundido en el reto 3 (config.retos[].ambiente = "granero"): un granero mágico detrás de la
     * cesta (tejado, ventanita del pajar encendida, puertas abiertas con interior cálido y paja), fardos de algodón y
     * rollos de tela en el piso, colchas de retazos en la pared, faroles que se mecen, nubecitas que flotan y estrellas
     * que titilan. Cada acierto: las estrellas se encienden, las nubes se inflan y brillan, los faroles se balancean y
     * la ventana del pajar se ilumina.
     */
    P.crearGranero = function () {
        var rnd = Phaser.Math.RND, i, k, self = this;
        rnd.sow(["granero"]);
        var r = this.gra = { a: 0, obj: 0, pulso: 0, fiesta: 0, balanceo: 0, estaticos: [], estrellas: [], nubes: [] };
        var g = this.add.graphics().setDepth(8);
        r.estaticos.push(g);
        // camino de tablones por donde rueda la carretilla
        g.fillStyle(0x000000, 0.14); g.fillRoundedRect(30, 604, 600, 56, 14);
        for (var tb = 0; tb < 15; tb++) {
            var bx = 30 + tb * 40;
            g.fillStyle(tb % 2 ? 0xc69c72 : 0xd4a373, 1); g.fillRoundedRect(bx, 598 + (tb % 3) * 2, 38, 54, 6);
            g.lineStyle(2, 0x8d6340, 1); g.strokeRoundedRect(bx, 598 + (tb % 3) * 2, 38, 54, 6);
            g.fillStyle(0x7c4f2a, 1); g.fillCircle(bx + 8, 606 + (tb % 3) * 2, 2.5); g.fillCircle(bx + 30, 644 + (tb % 3) * 2, 2.5);
        }
        // banderita de llegada junto a la nube
        g.lineStyle(5, 0x7c4f2a, 1); g.lineBetween(600, 652, 600, 548);
        g.fillStyle(0xb197fc, 1); g.fillTriangle(602, 550, 650, 564, 602, 578);
        g.fillStyle(0xffffff, 1); g.fillCircle(620, 564, 6);
        // capas vivas: brillos (ADD), faroles y luz cálida
        r.brilloG = this.add.graphics().setDepth(8.5).setBlendMode(Phaser.BlendModes.ADD);
        r.faroles = this.add.graphics().setDepth(8.6);
        r.foco = this.add.graphics().setDepth(28).setBlendMode(Phaser.BlendModes.ADD);
        // estrellas que titilan alrededor del granero y en la pared
        [[480, 300], [800, 330], [560, 380], [720, 290], [320, 260], [960, 260], [360, 470], [920, 470], [150, 250], [1130, 250], [40, 300], [1240, 200]].forEach(function (p, j) {
            var im = self.img("estrella", p[0], p[1], 0.32).setDepth(8.7).setTint(COLORES[j % COLORES.length]).setAlpha(0);
            r.estrellas.push({ im: im, x: p[0], y: p[1], f: j * 0.9, pop: 0, popEn: 0 });
        });
        // nubecitas que flotan despacio a los lados del granero
        [[520, 330, 0.36], [760, 350, 0.32]].forEach(function (p, j) {
            var im = self.img("nubecita", p[0], p[1], p[2]).setDepth(9).setAlpha(0);
            r.nubes.push({ im: im, x: p[0], y: p[1], s: p[2], f: j * 1.7, puff: 0 });
        });
        r.estaticos.forEach(function (o) { o.setAlpha(0).setVisible(false); });
    };

    /** Cada acierto en el granero: estrellas que se encienden, nubes que se inflan y brillan, faroles que se mecen. */
    P.reaccionGranero = function () {
        var r = this.gra, t = this.t;
        if (!r || r.obj < 0.5) return;
        r.pulso = 1;
        r.balanceo = 1;
        r.estrellas.forEach(function (e, i) { e.popEn = t + i * 0.06; });
        r.nubes.forEach(function (n) { n.puff = 1; });
    };

    P.actualizarGranero = function (dt) {
        var r = this.gra, t = this.t;
        if (!r) return;
        r.a = lerp(r.a, r.obj, 1 - Math.exp(-dt * 2.2));
        if (Math.abs(r.a - r.obj) < 0.004) r.a = r.obj;
        r.pulso = Math.max(0, r.pulso - dt * 0.8);
        r.balanceo = Math.max(0, r.balanceo - dt * 0.5);
        r.fiesta = Math.max(0, r.fiesta - dt * 0.25);
        var a = r.a, ver = a > 0.01;
        r.estaticos.forEach(function (o) { o.setAlpha(a); if (o.visible !== ver) o.setVisible(ver); });
        var bg = r.brilloG, fg = r.faroles, lg = r.foco;
        bg.clear(); fg.clear(); lg.clear();
        if (!ver) {
            r.estrellas.forEach(function (e) { e.im.setAlpha(0); });
            r.nubes.forEach(function (n) { n.im.setAlpha(0); });
            return;
        }
        var luz = 0.5 + 0.12 * Math.sin(t * 2) + r.pulso * 0.5 + r.fiesta * 0.4;
        // el portón trasero deja entrar más luz con cada acierto
        bg.fillStyle(0xfff3bf, 0.12 * luz * a); bg.fillRect(L.ventana.x0, L.ventana.y0, L.ventana.x1 - L.ventana.x0, L.piso - L.ventana.y0);
        // faroles colgantes que se mecen
        [340, 940].forEach(function (x0, j) {
            var ang = Math.sin(t * 1.6 + j * 1.4) * (0.05 + r.balanceo * 0.35), L0 = 150;
            var lx = x0 + Math.sin(ang) * L0, ly = 40 + Math.cos(ang) * L0;
            fg.lineStyle(3, 0x845ef7, a); fg.lineBetween(x0, 40, lx, ly);
            fg.fillStyle(0x7c4f2a, a); fg.fillRect(lx - 14, ly - 4, 28, 8);
            fg.fillStyle(0xfff3bf, a); fg.fillRoundedRect(lx - 16, ly + 4, 32, 36, 8);
            fg.lineStyle(3, 0x7c4f2a, a); fg.strokeRoundedRect(lx - 16, ly + 4, 32, 36, 8);
            fg.fillStyle(0xff922b, a); fg.fillEllipse(lx, ly + 24, 10, 16 + Math.sin(t * 12 + j) * 2);
            fg.fillStyle(0x7c4f2a, a); fg.fillRect(lx - 12, ly + 40, 24, 6);
            bg.fillStyle(0xffd43b, 0.35 * luz * a); bg.fillCircle(lx, ly + 22, 34 + r.pulso * 12);
        });
        // luz cálida sobre la cesta
        lg.fillStyle(0xfff4e6, (0.06 + Math.sin(t * 1.2) * 0.012 + r.pulso * 0.06 + r.fiesta * 0.05) * a);
        lg.fillPoints([{ x: 586, y: 0 }, { x: 694, y: 0 }, { x: 860, y: 600 }, { x: 420, y: 600 }], true);
        lg.fillStyle(0xfff3bf, (0.16 + r.pulso * 0.2) * a); lg.fillEllipse(640, 600, 440 + r.pulso * 60, 66);
        // estrellas que titilan (y se encienden con cada acierto)
        r.estrellas.forEach(function (e) {
            if (e.popEn && t >= e.popEn) { e.pop = 1; e.popEn = 0; }
            e.pop = Math.max(0, e.pop - dt * 1.2);
            var tw = 0.35 + 0.45 * Math.abs(Math.sin(t * 1.8 + e.f)) + e.pop * 0.6 + r.fiesta * 0.4;
            e.im.setAlpha(Math.min(1, tw) * a);
            e.im.setScale((0.32 + e.pop * 0.25 + Math.sin(t * 3 + e.f) * 0.03) / kz("estrella"));
            e.im.rotation = Math.sin(t + e.f) * 0.3 + e.pop * 2;
        });
        // nubecitas: flotan, se inflan y se iluminan
        r.nubes.forEach(function (n) {
            n.puff = Math.max(0, n.puff - dt * 0.7);
            var baile = r.fiesta > 0 ? Math.sin(t * 6 + n.f) * 10 * r.fiesta : 0;
            n.im.setPosition(n.x + Math.sin(t * 0.5 + n.f) * 14, n.y + Math.sin(t * 0.9 + n.f) * 6 - n.puff * 8 + baile);
            n.im.setScale(n.s * (1 + n.puff * 0.25) / kz("nubecita"));
            n.im.setAlpha(a * 0.95);
            n.im.setTint(n.puff > 0.05 ? 0xfff3bf : 0xffffff);
            if (n.puff > 0.05) { bg.fillStyle(0xfff3bf, 0.4 * n.puff * a); bg.fillCircle(n.im.x, n.im.y, 46 * n.s / 0.4); }
        });
    };

    // ------------------------------------------------------------------ la mesa y el cojín de espera

    /** Mesa de trabajo del granero: un tablón grueso apoyado en dos fardos, con cuatro esteras de paja (los puestos). */
    P.crearMesa = function () {
        var m = L.mesa, g = this.add.graphics().setDepth(20), self = this;
        // fardos que sostienen el tablón
        [[m.x0 + 10, 110], [m.x1 - 120, 110]].forEach(function (f) {
            g.fillStyle(0x000000, 0.15); g.fillRoundedRect(f[0] + 4, m.y + 26, f[1], 62, 10);
            g.fillStyle(0xf2c94c, 1); g.fillRoundedRect(f[0], m.y + 20, f[1], 62, 10);
            for (var q = 0; q < f[1] / 7; q++) { g.lineStyle(2, 0xd9a520, 1); g.lineBetween(f[0] + 4 + q * 7, m.y + 24, f[0] + 2 + q * 7, m.y + 78); }
            g.lineStyle(5, 0xa0522d, 1); g.lineBetween(f[0] + f[1] * 0.25, m.y + 20, f[0] + f[1] * 0.25, m.y + 82); g.lineBetween(f[0] + f[1] * 0.75, m.y + 20, f[0] + f[1] * 0.75, m.y + 82);
        });
        // tablón
        g.fillStyle(0x000000, 0.18); g.fillRoundedRect(m.x0 + 4, m.y + 6, m.x1 - m.x0, 34, 8);
        g.fillStyle(0xa0673a, 1); g.fillRoundedRect(m.x0, m.y, m.x1 - m.x0, 30, 8);
        g.fillStyle(0xc68a52, 1); g.fillRoundedRect(m.x0, m.y, m.x1 - m.x0, 12, 6);
        for (var x = m.x0 + 30; x < m.x1 - 20; x += 120) { g.lineStyle(2, 0x7c4f2a, 0.7); g.lineBetween(x, m.y + 16, x + 60, m.y + 18); }
        for (x = m.x0 + 14; x < m.x1; x += 170) { g.fillStyle(0x495057, 1); g.fillCircle(x, m.y + 21, 3); }
        g.lineStyle(3, 0x6b3f22, 1); g.strokeRoundedRect(m.x0, m.y, m.x1 - m.x0, 30, 8);
        // esteras de paja redondas detrás de cada objeto (dan contraste contra el cielo y la pared)
        var platos = this.add.graphics().setDepth(19);
        L.puestosMesa.forEach(function (px, i) {
            platos.fillStyle(0x000000, 0.12); platos.fillCircle(px + 4, L.yMesa + 5, 76);
            platos.fillStyle(0xe9b949, 1); platos.fillCircle(px, L.yMesa, 76);
            for (var q = 0; q < 36; q++) { var an = q / 36 * Math.PI * 2; platos.lineStyle(3, 0xd9a520, 1); platos.lineBetween(px + Math.cos(an) * 60, L.yMesa + Math.sin(an) * 60, px + Math.cos(an) * 74, L.yMesa + Math.sin(an) * 74); }
            platos.fillStyle([0xd0bfff, 0xa5d8ff, 0xffc9de, 0xb2f2bb][i], 1); platos.fillCircle(px, L.yMesa, 58);
            platos.fillStyle(0xffffff, 0.3); platos.fillCircle(px - 16, L.yMesa - 18, 30);
            platos.lineStyle(4, 0xa0522d, 1); platos.strokeCircle(px, L.yMesa, 76); platos.strokeCircle(px, L.yMesa, 59);
        });
        this.puestosG = this.add.graphics().setDepth(21);
        L.puestosMesa.forEach(function (px) {
            self.puestosG.fillStyle(0xffffff, 0.35); self.puestosG.fillEllipse(px, m.y + 6, 120, 14);
        });
    };

    /** Cajón de espera: una caja de madera con paja y cuatro nidos donde descansan los objetos devueltos. */
    P.crearBandeja = function () {
        var b = L.bandeja, g = this.add.graphics().setDepth(24);
        var x0 = b.x - b.w / 2, y0 = b.y - b.h / 2;
        g.fillStyle(0x000000, 0.16); g.fillRoundedRect(x0 + 6, y0 + 8, b.w, b.h, 12);
        g.fillStyle(0x8d5a32, 1); g.fillRoundedRect(x0, y0, b.w, b.h, 12);
        g.fillStyle(0xf2c94c, 1); g.fillRoundedRect(x0 + 10, y0 + 8, b.w - 20, 34, 10);
        for (var q = 0; q < b.w / 9; q++) { g.lineStyle(2.5, [0xd9a520, 0xffd43b][q % 2], 1); g.lineBetween(x0 + 12 + q * 9, y0 + 10, x0 + 16 + q * 9, y0 + 34); }
        [y0 + 46, y0 + 72].forEach(function (y) { g.fillStyle(0xc68a52, 1); g.fillRect(x0 + 4, y, b.w - 8, 22); g.lineStyle(2, 0x6b3f22, 1); g.strokeRect(x0 + 4, y, b.w - 8, 22); });
        for (var x = x0 + 20; x < x0 + b.w; x += 110) { g.fillStyle(0x495057, 1); g.fillCircle(x, y0 + 57, 3); g.fillCircle(x, y0 + 83, 3); }
        g.lineStyle(5, 0x6b3f22, 1); g.strokeRoundedRect(x0, y0, b.w, b.h, 12);
        this.bandejaG = this.add.graphics().setDepth(25);
        this.bandeja = { bump: 0, puestos: L.puestosBandeja.map(function () { return null; }) };
    };

    P.dibujarBandeja = function (dt) {
        var b = this.bandeja, g = this.bandejaG, t = this.t;
        b.bump = Math.max(0, b.bump - dt * 2);
        g.clear();
        L.puestosBandeja.forEach(function (px) {
            var sq = 1 + Math.sin(t * 14) * 0.06 * b.bump, y = L.yBandeja + 30;
            g.fillStyle(0xd9a520, 1); g.fillEllipse(px, y, 104 * sq, 30 / sq);
            g.fillStyle(0xffd43b, 1); g.fillEllipse(px, y - 3, 84 * sq, 20 / sq);
            g.lineStyle(2.5, 0xb07d1e, 1);
            for (var q = 0; q < 8; q++) { var an = q / 8 * Math.PI * 2 + 0.3; g.lineBetween(px + Math.cos(an) * 40 * sq, y + Math.sin(an) * 10, px + Math.cos(an + 0.6) * 50 * sq, y + Math.sin(an + 0.6) * 14); }
        });
    };

    // ------------------------------------------------------------------ cestas

    P.crearCesta = function (tipo) {
        var pre = tipo === "nube" ? "cestaNube" : "cestaRoca";
        var c = {
            tipo: tipo, x: L.cesta.x, base: L.cesta.base, dx: tipo === "nube" ? -900 : 900, esc: 1,
            golpe: null, sacude: 0, brillo: 0, hover: false, abrir: 0, expr: "normal", exprHasta: 0, parpadeo: 0,
            zonaPulso: 0, contenido: [], huecos: 3, cine: false
        };
        c.halo = this.img("resplandor", 0, 0, 2).setDepth(29).setTint(tipo === "nube" ? 0xd0bfff : 0x8ce99a).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
        c.atras = this.img(pre + "Atras", 0, 0, 1).setOrigin(0.5, 1).setDepth(30);
        c.zonaG = this.add.graphics().setDepth(30.5);
        c.frente = this.img(pre + "Frente", 0, 0, 1).setOrigin(0.5, 1).setDepth(32);
        c.cara = this.add.graphics().setDepth(33);
        c.boca = G.BOCA[tipo];
        return c;
    };

    /** Squash de la cesta (resorte) a partir de su golpe. */
    function resorteCesta(c, t) {
        if (!c.golpe) return { sx: 1, sy: 1 };
        var e = t - c.golpe.t0;
        if (e > 2.5) { c.golpe = null; return { sx: 1, sy: 1 }; }
        var d = c.golpe.amp * Math.exp(-3.6 * e) * Math.cos(12 * e);
        return { sx: 1 + d * 0.9, sy: 1 - d };
    }

    /** Posición en el mundo de un punto del dibujo de la cesta (lx relativo al centro, ly medido desde la base). */
    P.puntoCesta = function (c, lx, ly) {
        var r = c.res || { sx: 1, sy: 1 };
        var base = c.baseVis == null ? c.base : c.baseVis, px = c.px == null ? c.x + c.dx : c.px;
        return { x: px + lx * c.esc * r.sx, y: base - ly * c.esc * r.sy };
    };
    P.bocaDe = function (c) {
        c = c || this.cesta;
        var b = c.boca;
        return this.puntoCesta(c, 0, 260 - b.y);
    };
    P.huecoDe = function (c, k) {
        var hs = HUECOS[c.huecos] || HUECOS[3];
        var lx = hs[k % hs.length], ly = ALTO_DENTRO + (c.huecos > 3 ? (k % 2 ? -8 : 10) : 0);
        return this.puntoCesta(c, lx, ly);
    };
    P.enZona = function (x, y) {
        var c = this.cesta;
        if (!c) return false;
        var z = S.juego.zonaCesta || {}, rx = Number(z.rx) || 235, ry = Number(z.ry) || 165;
        var b = this.bocaDe(c), cy = b.y + 30;
        var dx = (x - b.x) / rx, dy = (y - cy) / ry;
        return dx * dx + dy * dy <= 1;
    };

    P.actualizarCesta = function (c, dt) {
        var t = this.t;
        c.sacude = Math.max(0, c.sacude - dt * 1.4);
        c.brillo = Math.max(0, c.brillo - dt * 0.9);
        c.zonaPulso = Math.max(0, c.zonaPulso - dt * 0.6);
        c.abrir = lerp(c.abrir, c.hover ? 1 : 0, 1 - Math.exp(-dt * 10));
        if (c.expr !== "normal" && t > c.exprHasta) c.expr = "normal";
        var r = resorteCesta(c, t);
        var flota = c.cine ? Math.abs(Math.sin(t * 4 + (c.tipo === "nube" ? 0 : Math.PI / 2))) * 18 : (c.tipo === "nube" ? Math.sin(t * 1.6) * 3 : 0);
        c.res = { sx: r.sx * (1 + c.abrir * 0.04), sy: r.sy * (1 + c.abrir * 0.05) };
        c.px = c.x + c.dx + Math.sin(t * 46) * 9 * c.sacude;
        c.baseVis = c.base - flota;
        c.atras.setPosition(c.px, c.baseVis).setScale(c.esc * c.res.sx / kz(c.atras.texture.key), c.esc * c.res.sy / kz(c.atras.texture.key));
        c.frente.setPosition(c.px, c.baseVis).setScale(c.esc * c.res.sx / kz(c.frente.texture.key), c.esc * c.res.sy / kz(c.frente.texture.key));
        var bc = this.bocaDe(c);
        c.halo.setPosition(bc.x, bc.y + 60 * c.esc).setScale(2.1 * c.esc / kz("resplandor"), 1.3 * c.esc / kz("resplandor"));
        c.halo.setAlpha(Math.max(c.brillo * 0.9, c.abrir * 0.45, c.cine ? 0.55 + Math.sin(t * 4) * 0.2 : 0));
        // zona de recepción: anillo punteado en la boca; más visible al arrastrar y al pasar por encima
        var arrastrando = !!this.puntero && !c.cine;
        var al = c.cine ? 0 : 0.35 + Math.sin(t * 3) * 0.12 + c.zonaPulso * 0.5 + (arrastrando ? 0.35 : 0) + c.abrir * 0.4;
        this.dibujarAnilloBoca(c, bc, al);
        this.dibujarCara(c);
    };

    /** El anillo de la boca como elipse (el arc de graphics no hace elipses: se dibujan puntos). */
    P.dibujarAnilloBoca = function (c, bc, al) {
        var z = c.zonaG;
        z.clear();
        if (c.cine || c.dx !== 0 || al <= 0.02) return;
        var t = this.t, col = c.tipo === "nube" ? 0xffffff : 0xd3f9d8;
        var rx = c.boca.rx * c.esc * c.res.sx * (1 + c.zonaPulso * 0.08 + c.abrir * 0.06);
        var ry = c.boca.ry * c.esc * c.res.sy * (1 + c.abrir * 0.3);
        var n = 36;
        for (var i = 0; i < n; i++) {
            if (i % 2) continue;
            var a0 = (i / n) * Math.PI * 2 + t * 0.5, a1 = ((i + 1) / n) * Math.PI * 2 + t * 0.5;
            z.lineStyle(5, col, Math.min(1, al));
            z.lineBetween(bc.x + Math.cos(a0) * rx, bc.y + Math.sin(a0) * ry, bc.x + Math.cos(a1) * rx, bc.y + Math.sin(a1) * ry);
        }
        if (c.abrir > 0.05) { z.fillStyle(col, 0.18 * c.abrir); z.fillEllipse(bc.x, bc.y, rx * 2, ry * 2); }
    };

    /** Cara de la cesta: parpadea, abre la boca si algo pasa por encima, sonríe al recibir, hace «¡uy!» al rechazar. */
    P.dibujarCara = function (c) {
        var g = c.cara, t = this.t;
        g.clear();
        if (c.dx !== 0 && Math.abs(c.dx) > 700) return;
        var centro = this.puntoCesta(c, 0, 112), k = c.esc;
        var x = centro.x, y = centro.y, ojo = 44 * k;
        var tinta = c.tipo === "nube" ? 0x5f3dc4 : 0x2f2e2a;
        var mejilla = c.tipo === "nube" ? 0xff8fab : 0xe8590c;
        var expr = c.abrir > 0.5 && c.expr === "normal" ? "abierta" : c.expr;
        c.parpadeo -= 1 / 60;
        if (c.parpadeo < -0.15) c.parpadeo = 2.5 + Math.random() * 2.5;
        var cierra = c.parpadeo < 0 && expr === "normal";
        g.lineStyle(5 * k, tinta, 1);
        if (expr === "feliz") {
            [-1, 1].forEach(function (s) { g.beginPath(); g.arc(x + s * ojo, y + 4 * k, 12 * k, Math.PI * 1.1, Math.PI * 1.9, false); g.strokePath(); });
            g.fillStyle(tinta, 1); g.beginPath(); g.arc(x, y + 22 * k, 18 * k, 0, Math.PI, false); g.closePath(); g.fillPath();
            g.fillStyle(0xff6b6b, 1); g.fillEllipse(x, y + 32 * k, 16 * k, 8 * k);
        } else if (expr === "ups") {
            [-1, 1].forEach(function (s) { g.lineBetween(x + s * ojo - 9 * k, y - 8 * k, x + s * ojo + 9 * k, y); g.lineBetween(x + s * ojo - 9 * k, y + 8 * k, x + s * ojo + 9 * k, y); });
            g.beginPath();
            for (var i = 0; i <= 8; i++) { var px = x - 20 * k + i * 5 * k, py = y + 28 * k + (i % 2 ? -4 : 4) * k; if (i === 0) g.moveTo(px, py); else g.lineTo(px, py); }
            g.strokePath();
        } else {
            var alto = cierra ? 2 : expr === "abierta" ? 15 : 11;
            g.fillStyle(tinta, 1);
            [-1, 1].forEach(function (s) {
                g.fillEllipse(x + s * ojo, y, 14 * k, alto * 2 * k);
                if (!cierra) { g.fillStyle(0xffffff, 1); g.fillCircle(x + s * ojo + 3 * k, y - 4 * k, 3.5 * k); g.fillStyle(tinta, 1); }
            });
            if (expr === "abierta") { g.fillStyle(tinta, 1); g.fillEllipse(x, y + 28 * k, 24 * k * (1 + Math.sin(t * 8) * 0.08), 22 * k); g.fillStyle(0xff8787, 1); g.fillEllipse(x, y + 33 * k, 12 * k, 7 * k); }
            else { g.beginPath(); g.arc(x, y + 14 * k, 14 * k, Math.PI * 0.15, Math.PI * 0.85, false); g.strokePath(); }
        }
        g.fillStyle(mejilla, 0.45); g.fillCircle(x - ojo - 18 * k, y + 16 * k, 10 * k); g.fillCircle(x + ojo + 18 * k, y + 16 * k, 10 * k);
        if (c.tipo === "roca") { g.lineStyle(6 * k, tinta, 1); g.lineBetween(x - ojo - 12 * k, y - 22 * k, x - ojo + 10 * k, y - 18 * k); g.lineBetween(x + ojo + 12 * k, y - 22 * k, x + ojo - 10 * k, y - 18 * k); }
        if (!c.cine && c === this.cesta && S.reto && S.reto.marcas) this.dibujarMarcas(c, S.reto.marcas);
    };

    /**
     * Progreso en la propia cesta (config.retos[].marcas): «gemas» = tres gemas engastadas en la Cesta Roca que se
     * encienden de verde; «estrellas» = tres estrellas grandes en la Cesta Nube que se rellenan de colores.
     */
    P.dibujarMarcas = function (c, tipo) {
        if (tipo === "estrellas") return this.dibujarEstrellas(c);
        return this.dibujarGemas(c);
    };

    P.dibujarEstrellas = function (c) {
        var g = c.cara, t = this.t, k = c.esc, self = this;
        var dentro = c.contenido.filter(function (o) { return o.vivo && o.estado === "cesta"; }).length;
        var nM = Math.max(3, Math.min(5, ((S.reto && S.reto.correctos) || []).length || 3));
        c.marcaT = c.marcaT || [0, 0, 0, 0, 0];
        var pos = [];
        for (var q0 = 0; q0 < nM; q0++) { var u = nM > 1 ? q0 / (nM - 1) * 2 - 1 : 0; pos.push([u * (nM > 3 ? 92 : 74), 44 + 14 * u * u]); }
        var esc0 = nM > 3 ? 0.82 : 1;
        var estrella = function (x, y, rad) { var pts = []; for (var q = 0; q < 10; q++) { var an = -Math.PI / 2 + q * Math.PI / 5, rr = q % 2 ? rad * 0.46 : rad; pts.push({ x: x + Math.cos(an) * rr, y: y + Math.sin(an) * rr }); } g.fillPoints(pts, true); return pts; };
        var rellenos = [0xff6b6b, 0xffd43b, 0x4dabf7, 0x69db7c, 0xb197fc];
        k = k * esc0;
        pos.forEach(function (d, i) {
            if (i < dentro && !c.marcaT[i]) c.marcaT[i] = t;
            if (i >= dentro) c.marcaT[i] = 0;
            var p = self.puntoCesta(c, d[0], d[1]);
            g.fillStyle(0x9775fa, 0.55); estrella(p.x, p.y + 2 * k, 25 * k);
            g.fillStyle(0xf3f0ff, 1); var pts = estrella(p.x, p.y, 23 * k);
            g.lineStyle(3 * k, 0xb197fc, 1); g.strokePoints(pts, true);
            if (!c.marcaT[i]) return;
            var e = t - c.marcaT[i], pop = 1 + 0.6 * Math.exp(-5 * e) * Math.abs(Math.sin(e * 12));
            if (e < 1.2) { g.lineStyle(4 * k, 0xffe066, 0.8 * (1 - e / 1.2)); g.strokeCircle(p.x, p.y, (24 + e * 44) * k); }
            g.fillStyle(0xfff3bf, 0.35 + 0.15 * Math.sin(t * 4 + i)); g.fillCircle(p.x, p.y, 26 * k * pop);
            g.fillStyle(rellenos[i], 1); var pe = estrella(p.x, p.y, 21 * k * pop);
            g.lineStyle(3 * k, 0xffffff, 1); g.strokePoints(pe, true);
            g.fillStyle(0xffffff, 0.8); g.fillCircle(p.x - 5 * k * pop, p.y - 6 * k * pop, 3.5 * k * pop);
        });
    };

    P.dibujarGemas = function (c) {
        var g = c.cara, t = this.t, k = c.esc, self = this;
        var dentro = c.contenido.filter(function (o) { return o.vivo && o.estado === "cesta"; }).length;
        c.gemaT = c.gemaT || [0, 0, 0];
        var hex = function (x, y, rad) { var pts = []; for (var q = 0; q < 6; q++) { var an = Math.PI / 6 + q * Math.PI / 3; pts.push({ x: x + Math.cos(an) * rad, y: y + Math.sin(an) * rad }); } g.fillPoints(pts, true); };
        [[-62, 60], [0, 48], [62, 60]].forEach(function (d, i) {
            if (i < dentro && !c.gemaT[i]) c.gemaT[i] = t;
            if (i >= dentro) c.gemaT[i] = 0;
            var p = self.puntoCesta(c, d[0], d[1]);
            g.fillStyle(0x2f2e2a, 1); hex(p.x, p.y, 17 * k);
            g.fillStyle(0x5c5a52, 1); hex(p.x, p.y, 12 * k);
            if (!c.gemaT[i]) return;
            var e = t - c.gemaT[i], pop = 1 + 0.7 * Math.exp(-5 * e) * Math.abs(Math.sin(e * 12));
            if (e < 1.2) { g.lineStyle(4 * k, 0x8ce99a, 0.8 * (1 - e / 1.2)); g.strokeCircle(p.x, p.y, (18 + e * 40) * k); }
            g.fillStyle(0x8ce99a, 0.35 + 0.15 * Math.sin(t * 4 + i)); g.fillCircle(p.x, p.y, 19 * k * pop);
            g.fillStyle(0x2f9e44, 1); hex(p.x, p.y, 13 * k * pop);
            g.fillStyle(0x51cf66, 1); hex(p.x, p.y - 1.5 * k, 9.5 * k * pop);
            g.fillStyle(0xffffff, 0.85); g.fillTriangle(p.x - 6 * k * pop, p.y - 4 * k * pop, p.x - 1 * k * pop, p.y - 9 * k * pop, p.x + 1 * k * pop, p.y - 3 * k * pop);
        });
    };

    P.ponerExpr = function (c, expr, ms) { c.expr = expr; c.exprHasta = this.t + (ms || 1200) / 1000; };

    /** Trae la cesta del tipo al centro (la otra sale por su lado: la nube por la izquierda, la roca por la derecha). */
    P.ponerCesta = async function (tipo) {
        var nueva = this.cestas[tipo], vieja = this.cesta, self = this;
        if (!this.ambienteFijo) this.ponerAmbiente(null);
        if (vieja === nueva && nueva.dx === 0) return;
        if (vieja && vieja !== nueva) {
            var fuera = vieja.tipo === "nube" ? -900 : 900;
            await this.tw({ targets: vieja, dx: fuera, duration: 700, ease: "Back.easeIn" });
        }
        this.cesta = nueva;
        nueva.dx = tipo === "nube" ? -900 : 900;
        sonar("entraCesta", tipo);
        await this.tw({ targets: nueva, dx: 0, duration: 900, ease: "Back.easeOut" });
        nueva.golpe = { t0: this.t, amp: 0.14 };
        nueva.brillo = 1;
        this.ponerExpr(nueva, "feliz", 1200);
        var cfgC = S.cestas[tipo] || {};
        var b = this.bocaDe(nueva);
        this.onomato(cfgC.voz || "", b.x, b.y - 90, tipo === "nube" ? "#ffffff" : "#d3f9d8", tipo === "nube" ? "#7048e8" : "#2b6e1f");
        if (tipo === "nube") { sonar("swooshFluff"); this.nubecitas(b.x, b.y, 4); }
        else {
            // la roca se asienta: golpe más pesado, temblor breve, polvo en la base, piedritas y destellos verdes
            sonar("clackCroc");
            nueva.golpe = { t0: this.t, amp: 0.2 };
            this.cameras.main.shake(220, 0.004);
            this.chispas(nueva.x, nueva.base - 6, 14, "mota", [0xced4da, 0xadb5bd, 0xe9ecef], { vel: 200, g: -30, sube: 10, vida: 1.1, s: 0.5 });
            this.chispas(b.x, b.y, 10, "piedrita", [0x868e96, 0xadb5bd, 0x495057], { vel: 260, g: 600, vida: 1 });
            this.chispas(b.x, b.y, 12, "chispa", [0x69db7c, 0xd3f9d8, 0xffffff], { vel: 240, g: 60, vida: 1.1, s: 0.45, giro: 5 });
            this.reaccionRustica();
        }
        await sleep(500);
        void self;
    };

    // ------------------------------------------------------------------ objetos

    P.crearObjeto = function (id, x, y, s) {
        var inf = S.objetos[id] || {};
        var key = "obj-" + id;
        if (!this.textures.exists(key)) { console.warn("[Cestas] sin dibujo para", id); return null; }
        var reac = REAC[inf.reaccion] ? inf.reaccion : (inf.clase === "aspero" ? "lija" : "algodon");
        var o = {
            id: id, clase: inf.clase, nombre: inf.nombre || id, reaccion: reac, color: colorNum(inf.color),
            x: x, y: y, s: s, estado: "libre", home: null, golpe: null, onda: 0, lift: 0, liftObj: 0, fase: Math.random() * 6,
            brilloT: -1, rotExtra: 0, vivo: true, slot: -1
        };
        o.cont = this.add.container(x, y).setDepth(40);
        o.sombra = this.img("sombra", 0, 0, 1).setAlpha(0.5);
        o.cuerpo = this.add.container(0, 0);
        o.tiras = [];
        var lz = G.lienzo(key) || this.textures.get(key).getSourceImage();
        var cw = lz.width, ch = lz.height, k = kz(key);
        var probe = this.add.image(0, 0, key);
        if (typeof probe.setCrop === "function") {
            probe.destroy();
            for (var i = 0; i < N_TIRAS; i++) {
                var im = this.add.image(0, 0, key).setScale(1 / k);
                im.setCrop(Math.floor(i * cw / N_TIRAS), 0, Math.ceil(cw / N_TIRAS) + 1, ch);
                o.cuerpo.add(im);
                o.tiras.push(im);
            }
        } else {
            probe.setScale(1 / k);
            o.cuerpo.add(probe);
            o.tiras.push(probe);
        }
        o.brillo = this.img("brillo", 0, 0, 1).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
        o.cuerpo.add(o.brillo);
        o.fx = this.add.graphics();
        o.cont.add([o.sombra, o.cuerpo, o.fx]);
        this.objs.push(o);
        return o;
    };

    P.destruirObjeto = function (o) {
        if (!o || !o.vivo) return;
        o.vivo = false;
        if (this.carro && this.carro.carga === o) { this.carro.carga = null; if (this.carro.estado === "cargado") this.carro.estado = "espera"; }
        try { o.cont.destroy(); } catch (e) { /* ya */ }
        var i = this.objs.indexOf(o);
        if (i >= 0) this.objs.splice(i, 1);
        if (this.bandeja) this.bandeja.puestos = this.bandeja.puestos.map(function (p) { return p === o ? null : p; });
    };

    P.objPorId = function (id) { for (var i = 0; i < this.objs.length; i++) if (this.objs[i].id === id && this.objs[i].vivo) return this.objs[i]; return null; };

    P.posHome = function (o) {
        if (!o.home) return { x: o.x, y: o.y, s: o.s };
        if (o.home.tipo === "bandeja") return { x: L.puestosBandeja[o.home.i], y: L.yBandeja, s: L.sBandeja };
        return { x: L.puestosMesa[o.home.i], y: L.yMesa, s: L.sMesa };
    };

    /** Objeto tocable más cercano al dedo (con tolerancia generosa para manos pequeñas). */
    P.objetoEn = function (x, y) {
        var mejor = null, md = 1e9;
        this.objs.forEach(function (o) {
            if (!o.vivo || o.estado !== "libre") return;
            var d = dist(x, y, o.x, o.y - 6), rad = 130 * o.s + 14;
            if (d < rad && d < md) { md = d; mejor = o; }
        });
        return mejor;
    };

    /** Reacción de la textura al tocar. */
    P.explorar = function (o, suave) {
        var re = REAC[o.reaccion] || REAC.algodon;
        o.golpe = { tipo: re.golpe, t0: this.t, amp: (re.amp || 0.25) * (suave ? 0.6 : 1) };
        if (re.golpe === "onda") { o.onda = re.amp || 1; o.brilloT = 0; }
        if (o.reaccion === "peluche") o.brilloT = 0.2;
        sonar(re.sonido, 0.8);
        var x = o.x, y = o.y, n = suave ? 5 : 10;
        switch (re.parti) {
            case "motas": this.chispas(x, y, n, "mota", [0xffffff, 0xf8f0fc, 0xe5dbff], { vel: 120, g: -60, vida: 1.3, s: 0.45 }); break;
            case "burbujas": this.chispas(x, y, n, "burbuja", [0xa5d8ff, 0xffffff, 0xfff3bf], { vel: 110, g: -120, vida: 1.4, s: 0.5 }); break;
            case "destellos": this.chispas(x, y, n, "chispa", [0xffdeeb, 0xffffff, 0xffe066], { vel: 140, g: -30, vida: 1, s: 0.45, giro: 4 }); break;
            case "brillos": this.chispas(x, y, n, "chispa", [0xffffff, 0xfcc2d7, 0xe599f7], { vel: 90, g: -20, vida: 1.1, s: 0.4, giro: 3 }); break;
            case "granos": this.chispas(x, y + 20, n + 6, "grano", [0x8a5a2b, 0xc98548, 0x5c3d1e, 0xe2ad73], { vel: 220, g: 700, vida: 0.9, s: 0.9 }); break;
            case "astillas": this.chispas(x, y + 10, n, "piedrita", [0x8d6340, 0x5c3d1e, 0xa47148], { vel: 240, g: 700, vida: 0.9, s: 0.5, giro: 6 }); break;
            case "polvo": this.chispas(x, y + 40, n, "mota", [0xadb5bd, 0xced4da, 0x868e96], { vel: 100, g: -20, vida: 1, s: 0.35 }); break;
            case "relieve":
                // polvito de piedra y destellos que se encienden sobre los bultos de la superficie
                this.chispas(x, y + 40, Math.ceil(n / 2), "mota", [0xadb5bd, 0xced4da, 0x868e96], { vel: 90, g: -20, vida: 1, s: 0.3 });
                for (var k = 0; k < (suave ? 4 : 7); k++) this.chispas(x + (Math.random() - 0.5) * 150 * o.s, y + (Math.random() - 0.5) * 130 * o.s, 1, "chispa", [0xffffff, 0xd3f9d8, 0xfff3bf], { vel: 20, g: 0, sube: 0, vida: 0.7, s: 0.3 + Math.random() * 0.15, giro: 3 });
                break;
        }
        this.amb.act = Math.min(1, this.amb.act + 0.3);
        this.estantes.forEach(function (e) { if (e.tipo === o.clase) e.bump = Math.max(e.bump, 0.4); });
    };

    P.actualizarObjeto = function (o, dt) {
        var t = this.t, sx = 1, sy = 1, rot = 0, ox = 0, oy = 0, d;
        var g = o.golpe, e = g ? t - g.t0 : 99;
        if (g) {
            switch (g.tipo) {
                case "aplasta": d = Math.exp(-4 * e) * Math.cos(11 * e) * g.amp; sy = 1 - d; sx = 1 + d * 0.8; break;
                case "pelitos": rot = 0.1 * Math.exp(-3 * e) * Math.sin(15 * e); sx = 1 + 0.05 * Math.exp(-3 * e) * Math.sin(15 * e + 1); break;
                case "onda": oy = -12 * Math.exp(-1.2 * e) * Math.sin(Math.min(e * 3, Math.PI)); break;
                case "raspa": d = Math.exp(-3 * e); ox = (Math.random() - 0.5) * 9 * d; rot = (Math.random() - 0.5) * 0.07 * d; break;
                case "grieta": d = Math.exp(-3.5 * e); ox = Math.sin(e * 60) * 6 * d; rot = Math.sin(e * 45) * 0.03 * d; break;
                case "roca": oy = -Math.abs(Math.sin(e * 11)) * 12 * Math.exp(-4 * e); ox = Math.sin(e * 70) * 5 * Math.exp(-7 * e); sy = 1 - 0.06 * Math.exp(-6 * e); break;
                case "toc": oy = -Math.abs(Math.sin(e * 11)) * 16 * Math.exp(-4 * e); sy = 1 - 0.07 * Math.exp(-6 * e); break;
                case "hop": oy = -Math.abs(Math.sin(e * 7)) * 22 * Math.exp(-2.5 * e); rot = Math.sin(e * 14) * 0.06 * Math.exp(-2.5 * e); break;
            }
            if (e > 3) o.golpe = null;
        }
        o.onda = Math.max(0, o.onda - dt * 0.5);
        o.lift = lerp(o.lift, o.liftObj, 1 - Math.exp(-dt * 12));
        var resp = o.estado === "libre" ? Math.sin(t * 2 + o.fase) * 0.015 : 0;
        var esc = o.s * (1 + 0.12 * o.lift);
        if (o.estado === "cesta" && o.cestaRef) {
            var c = o.cestaRef, h = this.huecoDe(c, o.slot);
            o.x = h.x; o.y = h.y + Math.sin(t * 2.2 + o.fase) * 2;
            sx *= c.res ? c.res.sx : 1; sy *= c.res ? c.res.sy : 1;
        }
        o.cont.setPosition(o.x, o.y);
        o.cuerpo.setScale(esc * sx, esc * (sy + resp));
        o.cuerpo.setPosition(ox, oy + (1 - sy) * 110 * esc);
        o.cuerpo.rotation = rot + o.rotExtra + (o.estado === "arrastre" ? Math.sin(t * 6) * 0.05 : 0);
        // tiras: la tela ondula de verdad
        if (o.tiras.length > 1) {
            var on = o.onda;
            for (var k = 0; k < o.tiras.length; k++) o.tiras[k].y = on > 0.01 ? Math.sin(t * 9 - k * 0.75) * 14 * on : 0;
        }
        // brillo que barre la superficie (seda, peluche, acierto)
        if (o.brilloT >= 0) {
            o.brilloT += dt * 1.25;
            var p = clamp(o.brilloT, 0, 1);
            o.brillo.setPosition(lerp(-130, 130, p), 0).setAlpha(Math.sin(p * Math.PI) * 0.85);
            if (o.brilloT >= 1) { o.brilloT = -1; o.brillo.setAlpha(0); }
        }
        o.sombra.setPosition(ox * 0.5, 116 * o.s).setScale(o.s * 1.2 * (1 - 0.3 * o.lift) / kz("sombra"), o.s * 1.2 / kz("sombra"));
        o.sombra.setAlpha(o.estado === "cesta" || o.estado === "entrando" ? 0 : 0.45 * (1 - 0.5 * o.lift));
        this.dibujarFx(o, e, esc, ox, oy);
    };

    /** Efectos dibujados del objeto: pelitos que se mueven, rayitas de raspado, grietas que crujen. */
    P.dibujarFx = function (o, e, esc, ox, oy) {
        var f = o.fx, t = this.t, g = o.golpe;
        f.clear();
        if (!g) return;
        var i, d;
        if (g.tipo === "pelitos" && e < 1.8) {
            d = Math.exp(-1.6 * e);
            for (i = 0; i < 30; i++) {
                var a = i / 30 * Math.PI * 2, rx = 92 * esc, ry = 104 * esc;
                var bx = ox + Math.cos(a) * rx, by = oy + Math.sin(a) * ry;
                var dir = a + Math.sin(t * 16 + i * 1.7) * 0.7 * d, l = (12 + (i % 3) * 5) * esc / 0.56;
                f.lineStyle(3, i % 2 ? o.color : 0xffffff, 0.9 * d);
                f.lineBetween(bx, by, bx + Math.cos(dir) * l, by + Math.sin(dir) * l);
            }
        } else if (g.tipo === "raspa" && e < 0.9) {
            d = 1 - e / 0.9;
            for (i = 0; i < 7; i++) {
                var sx = ox + (Math.random() - 0.5) * 140 * esc, sy = oy + (Math.random() - 0.5) * 120 * esc;
                f.lineStyle(3, 0xffffff, 0.85 * d);
                f.lineBetween(sx, sy, sx + 16 * esc / 0.56, sy - 6 * esc / 0.56);
            }
            f.fillStyle(0x5c3d1e, 0.7 * d);
            for (i = 0; i < 16; i++) f.fillCircle(ox + (Math.random() - 0.5) * 150 * esc, oy + (Math.random() - 0.5) * 130 * esc, 2.5);
        } else if (g.tipo === "grieta" && e < 1) {
            d = 1 - e;
            f.lineStyle(4, 0xffd43b, 0.8 * d);
            for (i = 0; i < 3; i++) {
                var gx = ox - 50 * esc + i * 50 * esc, gy = oy - 60 * esc;
                f.beginPath(); f.moveTo(gx, gy);
                for (var k = 1; k <= 4; k++) f.lineTo(gx + (k % 2 ? 10 : -8) * esc / 0.56, gy + k * 28 * esc);
                f.strokePath();
            }
        } else if (g.tipo === "aplasta" && e < 0.6) {
            d = 1 - e / 0.6;
            f.lineStyle(4, 0xffffff, 0.8 * d);
            [-1, 1].forEach(function (s) { f.beginPath(); f.arc(ox + s * 100 * esc, oy + 20 * esc, 20 * esc / 0.56 * (1 + e), -0.8, 0.8, false); f.strokePath(); });
        }
    };


    // ------------------------------------------------------------------ la carretilla del granero (mecánica del juego)

    /*
     * Mecánica (config.juego.mecanica = "carretilla"): el niño sube un objeto de la mesa a la carretilla y la empuja por
     * el camino de tablones hasta la Cesta Nube. Al llegar, la cesta decide (ReglasCestas): si es suave, la carretilla
     * se inclina y el objeto salta a la nube; si es áspero (la corteza), la carretilla traquetea todo el camino, al
     * llegar tiembla y se vacía hacia atrás: el objeto cae al cojín de espera. Luego la carretilla vuelve sola.
     * Coordenadas locales de la carretilla: (0, 0) es el centro de la rueda; la cubeta queda a la izquierda.
     */
    var CARRO = { xIni: 270, xFin: 520, yRueda: 626, rRueda: 26, cubeta: { x: -76, y: -112 }, mango: { x: -186, y: -48 }, sCarga: 0.42 };

    P.crearCarro = function () {
        var k = this.carro = { x: CARRO.xIni, carga: null, estado: "espera", tilt: 0, sacude: 0, hover: 0, pulso: 0, paso: 0, prom: null, salto: 0 };
        k.cont = this.add.container(k.x, CARRO.yRueda).setDepth(45);
        var g = this.add.graphics();
        g.fillStyle(0x000000, 0.16); g.fillEllipse(-70, 28, 230, 18);
        // pata y mangos
        g.lineStyle(9, 0x7c4f2a, 1); g.lineBetween(-118, -34, -124, 24);
        g.lineStyle(11, 0x8d6340, 1); g.lineBetween(0, -4, -178, -46);
        g.lineStyle(4, 0xc69c72, 1); g.lineBetween(-8, -8, -170, -48);
        g.fillStyle(0xffd43b, 1); g.fillRoundedRect(-212, -58, 40, 20, 10);
        g.lineStyle(3, 0xe67700, 1); g.strokeRoundedRect(-212, -58, 40, 20, 10);
        // cubeta de madera pintada
        var cub = [{ x: -168, y: -132 }, { x: 14, y: -124 }, { x: -18, y: -34 }, { x: -134, y: -38 }];
        g.fillStyle(0x000000, 0.18); g.fillPoints(cub.map(function (p) { return { x: p.x + 4, y: p.y + 5 }; }), true);
        g.fillStyle(0xf76707, 1); g.fillPoints(cub, true);
        g.lineStyle(3, 0xd9480f, 0.9);
        for (var i = 1; i < 4; i++) { var ty = -124 + i * 22; g.lineBetween(-164 + i * 9, ty, 8 - i * 7, ty + 2); }
        g.lineStyle(5, 0x862e0f, 1); g.strokePoints(cub, true);
        g.fillStyle(0xffa94d, 1); g.fillRoundedRect(-176, -140, 196, 16, 8);
        g.lineStyle(4, 0x862e0f, 1); g.strokeRoundedRect(-176, -140, 196, 16, 8);
        g.fillStyle(0xffffff, 0.4); g.fillRoundedRect(-160, -136, 80, 5, 3);
        // carita de la carretilla
        g.fillStyle(0x3b1b0a, 1); g.fillCircle(-96, -86, 5); g.fillCircle(-62, -84, 5);
        g.fillStyle(0xffffff, 1); g.fillCircle(-94, -88, 1.8); g.fillCircle(-60, -86, 1.8);
        g.lineStyle(3.5, 0x3b1b0a, 1); g.beginPath(); g.arc(-79, -76, 10, 0.2, Math.PI - 0.2, false); g.strokePath();
        g.fillStyle(0xffa8a8, 0.8); g.fillCircle(-112, -74, 6); g.fillCircle(-46, -72, 6);
        // horquilla
        g.lineStyle(7, 0x495057, 1); g.lineBetween(-30, -44, 0, 0);
        // rueda (gira con el camino)
        k.rueda = this.add.graphics();
        var r = CARRO.rRueda;
        k.rueda.fillStyle(0x343a40, 1); k.rueda.fillCircle(0, 0, r);
        k.rueda.fillStyle(0xadb5bd, 1); k.rueda.fillCircle(0, 0, r - 7);
        k.rueda.lineStyle(4, 0x495057, 1);
        for (i = 0; i < 6; i++) { var a = i * Math.PI / 3; k.rueda.lineBetween(0, 0, Math.cos(a) * (r - 7), Math.sin(a) * (r - 7)); }
        k.rueda.fillStyle(0xffd43b, 1); k.rueda.fillCircle(0, 0, 6);
        k.guia = this.add.graphics().setDepth(44);
        k.cont.add([g, k.rueda]);
    };

    /** Punto del mundo de un punto local de la carretilla (con su inclinación y su traqueteo). */
    P.puntoCarro = function (lx, ly) {
        var k = this.carro, a = k.cont.rotation, c = Math.cos(a), s = Math.sin(a);
        return { x: k.cont.x + lx * c - ly * s, y: k.cont.y + lx * s + ly * c };
    };
    P.enCarro = function (x, y, holgura) {
        var k = this.carro;
        if (!k) return false;
        var h = holgura || 1, cb = this.puntoCarro(CARRO.cubeta.x, CARRO.cubeta.y), mg = this.puntoCarro(CARRO.mango.x, CARRO.mango.y);
        var dx = (x - cb.x) / (130 * h), dy = (y - cb.y) / (110 * h);
        return dx * dx + dy * dy <= 1 || dist(x, y, mg.x, mg.y) < 60 * h;
    };

    /** El objeto se sube a la carretilla (solo cabe uno). */
    P.cargarCarro = async function (o, demo) {
        var k = this.carro, self = this;
        k.carga = o;
        k.estado = "cargado";
        o.estado = "subiendo";
        o.cont.setDepth(46);
        var x0 = o.x, y0 = o.y, s0 = o.s;
        sonar("soltar");
        await this.anim(300, function (p) {
            if (!o.vivo) return;
            var d = self.puntoCarro(CARRO.cubeta.x, CARRO.cubeta.y - 8);
            o.x = lerp(x0, d.x, p); o.y = lerp(y0, d.y, p) - Math.sin(p * Math.PI) * 40; o.s = lerp(s0, CARRO.sCarga, p);
        });
        if (!o.vivo || k.carga !== o) return;
        o.estado = "carretilla";
        o.golpe = { tipo: o.clase === "aspero" ? "raspa" : "aplasta", t0: this.t, amp: 0.25 };
        k.salto = 1;
        k.pulso = 1;
        sonar("cojin");
        this.chispas(o.x, o.y + 40, 6, o.clase === "aspero" ? "grano" : "mota", o.clase === "aspero" ? [0x8a5a2b, 0x5c3d1e] : [0xffffff, 0xf3f0ff], { vel: 100, g: o.clase === "aspero" ? 500 : -40, vida: 0.8, s: 0.4 });
        if (!demo) emitir("carga", info(o));
    };

    /** Empuja la carretilla hasta x (solo por el camino). Al llegar al final, la cesta decide. */
    P.empujarCarro = function (x, demo) {
        var k = this.carro;
        if (!k || k.estado !== "cargado") return;
        var nx = clamp(x, CARRO.xIni, CARRO.xFin), d = Math.abs(nx - k.x);
        k.x = nx;
        k.paso += d;
        var o = k.carga, aspero = o && o.clase === "aspero";
        if (aspero) k.sacude = Math.min(1, k.sacude + d * 0.03);
        if (k.paso > (aspero ? 30 : 48)) {
            k.paso = 0;
            var cb = this.puntoCarro(CARRO.cubeta.x, CARRO.cubeta.y);
            if (aspero) { sonar("traqueteo"); this.chispas(cb.x, cb.y + 30, 3, "grano", [0x8a5a2b, 0x5c3d1e, 0xa47148], { vel: 90, g: 600, vida: 0.7, s: 0.8 }); if (o) o.golpe = { tipo: "raspa", t0: this.t, amp: 0.6 }; }
            else { sonar("rueda"); this.chispas(cb.x - 40, CARRO.yRueda + 10, 2, "mota", [0xffffff, 0xfff3bf], { vel: 50, g: -40, vida: 0.8, s: 0.3 }); }
        }
        if (k.x >= CARRO.xFin - 1) { this.puntero = null; this.llegarCarro(demo); }
    };

    /** Llega a la Cesta Nube: si es suave, la carretilla vuelca el objeto en la nube; si raspa, traquetea y se vacía. */
    P.llegarCarro = function (demo) {
        var k = this.carro, o = k.carga, self = this;
        if (!o || k.estado !== "cargado") return Promise.resolve();
        k.estado = "volcando";
        var est = demo ? this.estadoDemo : this.estadoReto;
        var r = est ? R.evaluar(est, o.id) : { tipo: "ajeno" };
        var c = this.cesta;
        k.prom = (async function () {
            if (r.tipo === "acierto") {
                c.hover = true;
                await self.tw({ targets: k, tilt: 0.55, duration: 340, ease: "Quad.easeOut" });
                k.carga = null;
                var anim = self.aceptar(o, demo ? "nube" : ((S.reto && S.reto.acierto && S.reto.acierto.efecto) || "nube"), demo);
                if (!demo) emitir("correcto", info(o, { n: r.n, total: r.total, completo: r.completo, anim: anim }));
                await anim;
                await self.tw({ targets: k, tilt: 0, duration: 300, ease: "Back.easeOut" });
            } else if (r.tipo === "rechazo") {
                var re = (S.reto && S.reto.rechazo) || {}, b = self.bocaDe(c);
                if (!demo) emitir("incorrecto", info(o, { veces: r.veces, rechazos: r.rechazos }));
                else if (self.alRechazoDemo) self.alRechazoDemo();
                // la cesta tiembla y pone cara de «¡uy!»; la carretilla traquetea fuerte
                sonar("vibrar");
                self.ponerExpr(c, "ups", 1800);
                c.sacude = 0.7;
                c.golpe = { t0: self.t, amp: -0.08 };
                k.sacude = 1.4;
                o.golpe = { tipo: "raspa", t0: self.t, amp: 1 };
                if (re.onomatopeya) self.onomato(re.onomatopeya, b.x, b.y - 140, "#ffffff", "#c2255c");
                var cb = self.puntoCarro(CARRO.cubeta.x, CARRO.cubeta.y);
                self.chispas(cb.x, cb.y, 12, "grano", [0x8a5a2b, 0x5c3d1e, 0xa47148], { vel: 180, g: 650, vida: 0.9, s: 0.85 });
                await sleep(750);
                // se vacía hacia atrás: los mangos bajan y la corteza salta al cojín de espera
                await self.tw({ targets: k, tilt: -0.3, duration: 260, ease: "Quad.easeOut" });
                k.carga = null;
                o.estado = "rechazado";
                o.cont.setDepth(60);
                var j = self.puestoBandeja(o);
                o.home = { tipo: "bandeja", i: j };
                var dest = self.posHome(o), x1 = o.x, y1 = o.y, s1 = o.s;
                sonar("regreso");
                await self.anim(900, function (p) {
                    if (!o.vivo) return;
                    o.x = lerp(x1, dest.x, p);
                    o.y = lerp(y1, dest.y, p) - Math.sin(p * Math.PI) * 130;
                    o.s = lerp(s1, dest.s, p);
                    o.rotExtra = Math.sin(p * Math.PI) * 0.5;
                }, "Sine.easeInOut");
                if (o.vivo) {
                    o.rotExtra = 0; o.x = dest.x; o.y = dest.y; o.s = dest.s;
                    o.golpe = { tipo: "toc", t0: self.t, amp: 1 };
                    o.estado = "libre";
                    o.cont.setDepth(40);
                    self.bandeja.bump = 1;
                    sonar("cojin");
                }
                await self.tw({ targets: k, tilt: 0, duration: 280, ease: "Back.easeOut" });
            } else {
                // no es de este reto: vuelve a su puesto
                k.carga = null;
                await self.volver(o);
            }
            c.hover = false;
            await self.regresarCarro();
        })();
        return k.prom;
    };

    P.regresarCarro = async function () {
        var k = this.carro;
        k.estado = "regresando";
        k.carga = null;
        sonar("rueda");
        await this.tw({ targets: k, x: CARRO.xIni, tilt: 0, duration: Math.max(300, (k.x - CARRO.xIni) * 3.4), ease: "Sine.easeInOut" });
        k.estado = "espera";
        k.sacude = 0;
    };

    /** Al vaciar la mesa (demo, fin del reto) la carretilla queda libre y en su lugar. */
    P.reiniciarCarro = function () {
        var k = this.carro;
        if (!k) return;
        if (k.carga && k.carga.vivo) this.destruirObjeto(k.carga);
        k.carga = null; k.estado = "espera"; k.x = CARRO.xIni; k.tilt = 0; k.sacude = 0;
    };

    P.actualizarCarro = function (dt) {
        var k = this.carro, t = this.t;
        if (!k) return;
        k.sacude = Math.max(0, k.sacude - dt * (k.estado === "cargado" ? 1.6 : 2.2));
        k.pulso = Math.max(0, k.pulso - dt * 0.7);
        k.salto = Math.max(0, k.salto - dt * 3);
        var arrastrandoObj = this.puntero && this.puntero.o && !this.puntero.carro;
        k.hover = lerp(k.hover, arrastrandoObj && this.enCarro(this.puntero.o.x, this.puntero.o.y) ? 1 : 0, 1 - Math.exp(-dt * 12));
        var jy = -Math.abs(Math.sin(t * 38)) * 6 * Math.min(1, k.sacude) - Math.sin(k.salto * Math.PI) * 10;
        var jr = Math.sin(t * 31) * 0.05 * Math.min(1, k.sacude);
        k.cont.setPosition(k.x, CARRO.yRueda + jy);
        k.cont.rotation = k.tilt + jr;
        k.rueda.rotation = (k.x - CARRO.xIni) / CARRO.rRueda;
        if (k.carga && k.carga.vivo && k.carga.estado === "carretilla") {
            var p = this.puntoCarro(CARRO.cubeta.x, CARRO.cubeta.y - 8);
            k.carga.x = p.x; k.carga.y = p.y;
        }
        if (this.cesta && !this.cesta.cine) this.cesta.hover = (k.estado === "cargado" && k.x > CARRO.xFin - 70) || k.estado === "volcando";
        // guías: aro en la cubeta al arrastrar un objeto, flechas por el camino cuando hay que empujar
        var g = k.guia;
        g.clear();
        if (!this.entradaOn && !this.demoActiva) return;
        var cb = this.puntoCarro(CARRO.cubeta.x, CARRO.cubeta.y);
        if (arrastrandoObj && !k.carga && k.estado === "espera") {
            var al = 0.45 + Math.sin(t * 6) * 0.2 + k.hover * 0.4;
            g.lineStyle(5, 0xffffff, al); g.strokeEllipse(cb.x, cb.y, 250 * (1 + k.hover * 0.08), 150 * (1 + k.hover * 0.08));
            g.fillStyle(0xfff3bf, 0.2 * al); g.fillEllipse(cb.x, cb.y, 250, 150);
        }
        if (k.estado === "cargado" && !(this.puntero && this.puntero.carro)) {
            for (var i = 0; i < 4; i++) {
                var fx = k.x + 40 + i * 46 + ((t * 60) % 46), fy = CARRO.yRueda - 6;
                if (fx > CARRO.xFin + 110) continue;
                var aa = 0.5 + 0.4 * Math.sin(t * 5 - i) + k.pulso * 0.3;
                g.lineStyle(7, 0xffffff, Math.min(1, aa)); g.lineBetween(fx - 10, fy - 14, fx + 6, fy); g.lineBetween(fx + 6, fy, fx - 10, fy + 14);
                g.lineStyle(3, 0xf76707, Math.min(1, aa)); g.lineBetween(fx - 10, fy - 14, fx + 6, fy); g.lineBetween(fx + 6, fy, fx - 10, fy + 14);
            }
            var mg = this.puntoCarro(CARRO.mango.x, CARRO.mango.y);
            g.lineStyle(4, 0xffe066, 0.5 + 0.4 * Math.sin(t * 6)); g.strokeCircle(mg.x, mg.y, 34 + Math.sin(t * 6) * 4);
        }
    };

    // ------------------------------------------------------------------ cargar y vaciar la mesa

    /** Los objetos llegan a la mesa uno por uno (puestos al azar, para que el que no va no quede siempre al final). */
    P.traerObjetos = async function (ids, enOrden) {
        var self = this;
        var puestos = enOrden ? [0, 1, 2, 3] : barajar([0, 1, 2, 3]);
        this.bandeja.puestos = this.bandeja.puestos.map(function () { return null; });
        var promesas = ids.slice(0, 4).map(function (id, i) {
            return sleep(i * 240).then(function () {
                var o = self.crearObjeto(id, L.puestosMesa[puestos[i]], L.yMesa - 60, 0.01);
                if (!o) return;
                o.home = { tipo: "mesa", i: puestos[i] };
                sonar("aparece");
                self.chispas(o.x, L.yMesa, 6, "chispa", PASTEL, { vel: 120, g: 80, vida: 0.8, s: 0.35 });
                return self.tw({ targets: o, s: L.sMesa, y: L.yMesa, duration: 520, ease: "Back.easeOut" }).then(function () { o.golpe = { tipo: "hop", t0: self.t, amp: 1 }; });
            });
        });
        await Promise.all(promesas);
        await sleep(200);
    };

    /** Desaparecen con un «puff» los objetos que queden (de la mesa o del cojín) y, si se pide, los de la cesta. */
    P.vaciar = async function (tambienCesta) {
        var self = this, quitar = this.objs.filter(function (o) { return o.vivo && (tambienCesta || o.estado !== "cesta"); });
        quitar.forEach(function (o) { o.estado = "saliendo"; });
        await Promise.all(quitar.map(function (o, i) {
            return sleep(i * 90).then(function () {
                self.chispas(o.x, o.y, 6, "mota", [0xffffff, 0xf3f0ff], { vel: 120, g: -40, vida: 0.9, s: 0.45 });
                return self.tw({ targets: o, s: 0.01, duration: 280, ease: "Back.easeIn" }).then(function () { self.destruirObjeto(o); });
            });
        }));
        if (tambienCesta && this.cesta) this.cesta.contenido = [];
    };

    // ------------------------------------------------------------------ arrastre

    P.bajar = function (x, y, id, demo) {
        if (this.puntero) return;
        if (!demo && (!this.entradaOn || this.demoActiva)) return;
        this.tQuieto = 0;
        var k = this.carro;
        if (k && k.estado === "cargado" && this.enCarro(x, y, 1.2)) {
            this.puntero = { carro: true, id: id, dx: k.x - x, demo: !!demo };
            sonar("agarrar");
            k.pulso = 0;
            return;
        }
        var o = this.objetoEn(x, y);
        if (!o) { if (!demo) emitir("toqueVacio", { x: x, y: y }); return; }
        this.puntero = { o: o, id: id, x0: x, y0: y, dx: o.x - x, dy: o.y - y, movido: false, demo: !!demo, hover: false, tRastro: 0 };
        o.estado = "arrastre";
        o.liftObj = 1;
        o.cont.setDepth(60);
        sonar("agarrar");
        this.explorar(o, false);
        if (!demo) emitir("agarra", info(o));
    };

    P.mover = function (x, y, id) {
        var p = this.puntero;
        if (!p || p.id !== id) return;
        if (p.carro) { this.tQuieto = 0; this.empujarCarro(x + p.dx, p.demo); return; }
        var o = p.o;
        if (!p.movido && dist(x, y, p.x0, p.y0) > 14) p.movido = true;
        if (!p.movido) return;
        this.tQuieto = 0;
        // el objeto se va centrando bajo el dedo
        p.dx *= 0.9; p.dy *= 0.9;
        o.x = clamp(x + p.dx, 50, W - 50);
        o.y = clamp(y + p.dy, 50, H - 40);
        var dentro = this.carro ? false : (this.enZona(x, y) || this.enZona(o.x, o.y));
        if (this.cesta) this.cesta.hover = dentro;
        if (dentro && !p.hover) sonar("abrir");
        p.hover = dentro;
        // rastro según la textura
        p.tRastro -= 1 / 60;
        if (p.tRastro <= 0) {
            p.tRastro = 0.09;
            if (o.clase === "aspero") this.chispas(o.x, o.y + 30, 2, "grano", [0x8a5a2b, 0xc98548, 0x868e96], { vel: 60, g: 500, vida: 0.6, s: 0.8 });
            else this.chispas(o.x, o.y + 20, 1, "mota", [0xffffff, 0xf3f0ff, 0xffdeeb], { vel: 40, g: -40, vida: 0.9, s: 0.3 });
            if (o.clase === "aspero") sonar(REAC[o.reaccion] ? REAC[o.reaccion].sonido : "lija", 0.4);
        }
    };

    /** Suelta: un toque corto explora; un arrastre que llega a la cesta se evalúa; si no, el objeto vuelve a su puesto. */
    P.subir = function (x, y, id) {
        var p = this.puntero;
        if (!p || p.id !== id) return Promise.resolve();
        this.puntero = null;
        if (p.carro) {
            var kk = this.carro;
            if (kk.estado === "cargado" && kk.x >= CARRO.xFin - 30) return this.llegarCarro(p.demo);
            if (!p.demo && kk.estado === "cargado") emitir("sueltaCarro", {});
            return Promise.resolve();
        }
        var o = p.o;
        o.liftObj = 0;
        if (this.cesta) this.cesta.hover = false;
        if (!o.vivo) return Promise.resolve();
        if (!p.movido) {
            o.estado = "libre";
            o.cont.setDepth(40);
            var vuelta = this.volver(o, true);
            if (!p.demo) emitir("toca", info(o));
            return vuelta;
        }
        if (this.carro) {
            // en este juego todo viaja en la carretilla: soltar sobre ella la carga; sobre la cesta, vuelve y se avisa
            if (this.enCarro(x, y) || this.enCarro(o.x, o.y)) {
                if (this.carro.estado === "espera" && !this.carro.carga) return this.cargarCarro(o, p.demo);
                sonar("soltar");
                if (!p.demo) emitir("carroOcupado", info(o));
                return this.volver(o);
            }
            if (this.enZona(x, y) || this.enZona(o.x, o.y)) {
                this.ponerExpr(this.cesta, "ups", 900);
                if (!p.demo) emitir("directo", info(o));
                return this.volver(o);
            }
        } else if (this.enZona(x, y) || this.enZona(o.x, o.y)) return this.soltarEnCesta(o, p.demo);
        sonar("soltar");
        if (!p.demo) emitir("vuelve", info(o));
        return this.volver(o);
    };

    P.volver = function (o, quieto) {
        var self = this, h = this.posHome(o);
        o.estado = "volviendo";
        if (!quieto) sonar("regreso");
        return this.tw({ targets: o, x: h.x, y: h.y, s: h.s, duration: quieto ? 160 : 420, ease: "Back.easeOut" }).then(function () {
            if (!o.vivo) return;
            o.estado = "libre";
            o.cont.setDepth(40);
            void self;
        });
    };

    P.soltarEnCesta = function (o, demo) {
        var est = demo ? this.estadoDemo : this.estadoReto;
        if (!est) return this.volver(o);
        var r = R.evaluar(est, o.id), anim;
        if (r.tipo === "acierto") {
            anim = this.aceptar(o, demo ? "nube" : ((S.reto && S.reto.acierto && S.reto.acierto.efecto) || "nube"), demo);
            if (!demo) emitir("correcto", info(o, { n: r.n, total: r.total, completo: r.completo, anim: anim }));
            return anim;
        }
        if (r.tipo === "rechazo") {
            anim = this.rechazar(o, demo ? "rebote" : ((S.reto && S.reto.rechazo && S.reto.rechazo.efecto) || "rebote"), demo);
            if (!demo) emitir("incorrecto", info(o, { veces: r.veces, rechazos: r.rechazos, anim: anim }));
            return anim;
        }
        return this.volver(o);
    };

    // ------------------------------------------------------------------ aceptar y rechazar

    /** El objeto da un saltito y entra en la cesta; la cesta se aprieta y se expande, brilla y suelta su efecto. */
    P.aceptar = async function (o, efecto, demo) {
        var c = this.cesta, self = this;
        var k = c.contenido.length;
        c.contenido.push(o);
        o.slot = k;
        o.cestaRef = c;
        o.estado = "entrando";
        o.cont.setDepth(60);
        var x0 = o.x, y0 = o.y, s0 = o.s;
        c.hover = true;
        await this.anim(720, function (p) {
            if (!o.vivo) return;
            var d = self.huecoDe(c, k);
            var ax = (x0 + d.x) / 2, ay = Math.min(y0, d.y) - 150;
            var u = 1 - p;
            o.x = u * u * x0 + 2 * u * p * ax + p * p * d.x;
            o.y = u * u * y0 + 2 * u * p * ay + p * p * d.y;
            o.s = lerp(s0, L.sCesta, p);
            o.rotExtra = Math.sin(p * Math.PI) * 0.5;
            if (p > 0.7) o.cont.setDepth(31);
        });
        if (!o.vivo) return;
        c.hover = false;
        o.rotExtra = 0;
        o.estado = "cesta";
        o.golpe = { tipo: "aplasta", t0: this.t, amp: 0.2 };
        o.brilloT = 0;
        c.golpe = { t0: this.t, amp: 0.17 };
        c.brillo = 1;
        this.ponerExpr(c, "feliz", 1500);
        var b = this.bocaDe(c);
        var ac = (S.reto && S.reto.acierto) || {};
        if (efecto === "roca") {
            sonar("clackCroc");
            this.chispas(b.x, b.y, 14, "chispa", [0x69db7c, 0x40c057, 0xd3f9d8], { vel: 260, g: 120, vida: 1, s: 0.5, giro: 5 });
            this.chispas(b.x, b.y + 10, 10, "piedrita", [0x868e96, 0xadb5bd, 0x8d6340], { vel: 280, g: 800, vida: 1, s: 0.55, giro: 6 });
            this.reaccionFondo("aspero");
            this.reaccionRustica();
            this.amb.colTinte = 0x8ce99a;
        } else if (efecto === "estrellitas") {
            sonar("puffYay");
            this.chispas(b.x, b.y, 18, "estrella", COLORES, { vel: 300, g: 160, vida: 1.4, s: 0.45, giro: 4 });
            this.nubecitas(b.x, b.y, 2);
            this.reaccionFondo("suave");
            this.reaccionGranero();
            this.amb.colTinte = 0xffe066;
        } else {
            sonar("dingFluff");
            this.chispas(b.x, b.y, 12, "chispa", [0xffffff, 0xe5dbff, 0xffdeeb], { vel: 220, g: 40, vida: 1.1, s: 0.45, giro: 4 });
            this.chispas(b.x, b.y, 8, "mota", [0xffffff, 0xf3f0ff], { vel: 160, g: -50, vida: 1.4, s: 0.5 });
            this.nubecitas(b.x, b.y, 3);
            this.reaccionFondo("suave");
            this.amb.colTinte = 0xe5dbff;
        }
        this.amb.tinte = 1;
        if (!demo && ac.onomatopeya) this.onomato(ac.onomatopeya, b.x + (k - 1) * 60, b.y - 120, "#ffffff", efecto === "roca" ? "#2b6e1f" : efecto === "estrellitas" ? "#e8590c" : "#7048e8");
        if (demo) this.onomato("¡Ding-fluff!", b.x, b.y - 120, "#ffffff", "#7048e8");
        await sleep(520);
    };

    /** Puesto libre del cojín de espera. */
    P.puestoBandeja = function (o) {
        var b = this.bandeja, i = b.puestos.indexOf(o);
        if (i >= 0) return i;
        for (var k = 0; k < b.puestos.length; k++) if (!b.puestos[k]) { b.puestos[k] = o; return k; }
        return 0;
    };

    /** La cesta no lo recibe: rebota (reto 1), sale flotando (reto 2) o vibra y lo expulsa (reto 3). Va al cojín de espera. */
    P.rechazar = async function (o, efecto, demo) {
        var c = this.cesta, self = this, b = this.bocaDe(c);
        o.estado = "rechazado";
        o.cont.setDepth(60);
        this.ponerExpr(c, "ups", 1700);
        var j = this.puestoBandeja(o);
        if (o.home && o.home.tipo === "mesa") o.home = { tipo: "bandeja", i: j };
        else o.home = { tipo: "bandeja", i: j };
        var dest = this.posHome(o);
        var re = (S.reto && S.reto.rechazo) || {};
        var x0 = o.x, y0 = o.y;
        if (efecto === "flotar") {
            // entra ligeramente en la cesta, que lo rechaza: se aplasta contra la piedra dura y luego se esponja
            await this.anim(320, function (p) { if (!o.vivo) return; o.x = lerp(x0, b.x, p); o.y = lerp(y0, b.y + 8, p) - Math.sin(p * Math.PI) * 40; if (p > 0.6) o.cont.setDepth(31); });
            if (!o.vivo) return;
            c.sacude = 0.4;
            c.golpe = { t0: this.t, amp: -0.1 };
            o.golpe = { tipo: "aplasta", t0: this.t, amp: 0.34 };
            sonar("algodon", 0.8);
            this.chispas(b.x, b.y - 10, 8, "mota", [0xffffff, 0xf8f0fc], { vel: 120, g: -50, vida: 1.2, s: 0.45 });
            await sleep(420);
            if (!o.vivo) return;
            o.cont.setDepth(60);
        } else {
            // primero se asoma a la boca de la cesta
            await this.anim(200, function (p) { if (!o.vivo) return; o.x = lerp(x0, b.x, p * 0.7); o.y = lerp(y0, b.y - 40, p); });
        }
        if (!o.vivo) return;
        var x1 = o.x, y1 = o.y, s1 = o.s, lado = dest.x < b.x ? -1 : 1;
        if (efecto === "flotar") {
            sonar("flotar");
            c.golpe = { t0: this.t, amp: -0.08 };
            if (!demo && re.onomatopeya) this.onomato(re.onomatopeya, b.x, b.y - 140, "#ffffff", "#1971c2");
            await this.anim(1400, function (p) {
                if (!o.vivo) return;
                o.x = x1 + Math.sin(p * Math.PI * 3) * 40;
                o.y = lerp(y1, 250, Math.sin(p * Math.PI / 2));
                o.rotExtra = Math.sin(p * Math.PI * 4) * 0.2;
                if (Math.random() < 0.45) self.chispas(o.x, o.y + 30, 1, "mota", [0xffffff, 0xf8f0fc], { vel: 30, g: -30, vida: 0.9, s: 0.32 });
            }, "Linear");
            var x2 = o.x, y2 = o.y;
            await this.anim(1200, function (p) {
                if (!o.vivo) return;
                o.x = lerp(x2, dest.x, p) + Math.sin(p * Math.PI * 2) * 30 * (1 - p);
                o.y = lerp(y2, dest.y, p);
                o.s = lerp(s1, dest.s, p);
                o.rotExtra = Math.sin(p * Math.PI * 3) * 0.2 * (1 - p);
            });
        } else if (efecto === "vibrar") {
            // toca la nube, la cesta vibra (cara de «¡uy!»), la corteza suelta granitos que la nube no quiere y sale despacio
            await this.anim(220, function (p) { if (!o.vivo) return; o.y = lerp(y1, b.y - 6, p); });
            if (!o.vivo) return;
            sonar("vibrar");
            c.sacude = 0.8;
            c.golpe = { t0: this.t, amp: -0.08 };
            o.golpe = { tipo: "raspa", t0: this.t, amp: 1 };
            this.chispas(b.x, b.y - 10, 10, "grano", [0x8a5a2b, 0x5c3d1e, 0xa47148], { vel: 160, g: 600, vida: 0.9, s: 0.8 });
            if (!demo && re.onomatopeya) this.onomato(re.onomatopeya, b.x, b.y - 140, "#ffffff", "#c2255c");
            await sleep(650);
            if (!o.vivo) return;
            var x2 = o.x, y2 = o.y;
            c.golpe = { t0: this.t, amp: -0.12 };
            await this.anim(900, function (p) {
                if (!o.vivo) return;
                o.x = lerp(x2, dest.x, p);
                o.y = lerp(y2, dest.y, p) - Math.sin(p * Math.PI) * 110;
                o.s = lerp(s1, dest.s, p);
                o.rotExtra = lado * Math.sin(p * Math.PI) * 0.4;
            }, "Sine.easeInOut");
        } else {
            sonar("boingRasc");
            c.golpe = { t0: this.t, amp: -0.16 };
            c.sacude = 0.45;
            this.chispas(b.x, b.y - 10, 12, "chispa", [0xffd43b, 0xff922b, 0xffffff], { vel: 260, g: 200, vida: 0.7, s: 0.4, giro: 6 });
            if (!demo && re.onomatopeya) this.onomato(re.onomatopeya, b.x, b.y - 140, "#ffffff", "#e8590c");
            if (demo) this.onomato("¡Boing-rasc!", b.x, b.y - 140, "#ffffff", "#e8590c");
            await this.anim(900, function (p) {
                if (!o.vivo) return;
                o.x = lerp(x1, dest.x, p);
                o.y = lerp(y1, dest.y, p) - Math.sin(p * Math.PI) * 220;
                o.s = lerp(s1, dest.s, p);
                o.rotExtra = lado * Math.sin(p * Math.PI) * 0.6;
            });
        }
        if (!o.vivo) return;
        o.rotExtra = 0;
        o.x = dest.x; o.y = dest.y; o.s = dest.s;
        o.golpe = { tipo: "toc", t0: this.t, amp: 1 };
        o.estado = "libre";
        o.cont.setDepth(40);
        this.bandeja.bump = 1;
        sonar("cojin");
        this.chispas(dest.x, dest.y + 40, 5, "mota", [0xfff0f6, 0xffffff], { vel: 80, g: -20, vida: 0.7, s: 0.35 });
        await sleep(250);
    };

    // ------------------------------------------------------------------ efectos y fondo que responde

    P.chispas = function (x, y, n, key, tintes, op) {
        op = op || {};
        for (var i = 0; i < n; i++) {
            var a = Math.random() * Math.PI * 2, v = (op.vel || 150) * (0.4 + Math.random() * 0.6);
            var im = this.img(key, x + (Math.random() - 0.5) * 30, y + (Math.random() - 0.5) * 20, (op.s || 0.5) * (0.6 + Math.random() * 0.6)).setDepth(op.prof || 70);
            if (tintes && tintes.length) im.setTint(tintes[i % tintes.length]);
            this.parts.push({ im: im, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (op.sube || 60), g: op.g == null ? 300 : op.g, t: 0, vida: (op.vida || 1) * (0.7 + Math.random() * 0.5), giro: (Math.random() - 0.5) * (op.giro || 2) });
        }
    };

    /** Nubecitas sonrientes que salen de la Cesta Nube y suben flotando. */
    P.nubecitas = function (x, y, n) {
        for (var i = 0; i < n; i++) {
            var im = this.img("nubecita", x + (Math.random() - 0.5) * 160, y, 0.35 + Math.random() * 0.2).setDepth(68).setAlpha(0.95);
            this.parts.push({ im: im, vx: (Math.random() - 0.5) * 50, vy: -70 - Math.random() * 40, g: 0, t: 0, vida: 2.2, giro: 0, nube: true });
        }
    };

    P.onomato = function (texto, x, y, color, borde) {
        if (!texto) return;
        var tx = this.texto(x, y, texto, 40, color, borde).setDepth(78).setScale(0.3);
        var self = this;
        this.tw({ targets: tx, scale: 1, duration: 320, ease: "Back.easeOut" }).then(function () {
            return self.tw({ targets: tx, y: y - 60, alpha: 0, duration: 900, delay: 400 });
        }).then(function () { tx.destroy(); });
    };

    P.reaccionFondo = function (clase) {
        var a = this.amb;
        a.act = 1;
        a.guirnalda = 1;
        this.estantes.forEach(function (e) { if (e.tipo === clase) e.bump = 1; });
        this.plantas.forEach(function (p) { if (p.tipo === clase) p.agita = 1; });
        if (clase === "suave") { a.ventana = 1; this.nubesVentana.forEach(function (n) { n.puff = 1; }); }
    };

    /** Señala con un aro la cesta o los objetos (mientras Zoe o Zeus lo dicen). */
    P.senalar = async function (que) {
        var self = this;
        if (que === "cesta" && this.cesta) {
            var c = this.cesta, b = this.bocaDe(c);
            c.zonaPulso = 1;
            c.brillo = 0.8;
            c.golpe = { t0: this.t, amp: 0.1 };
            this.aro(b.x, b.y + 40, 2.4, c.tipo === "nube" ? 0xd0bfff : 0x8ce99a);
            await sleep(900);
            return;
        }
        var vivos = this.objs.filter(function (o) { return o.vivo && o.estado === "libre"; });
        for (var i = 0; i < vivos.length; i++) {
            vivos[i].golpe = { tipo: "hop", t0: this.t, amp: 1 };
            self.aro(vivos[i].x, vivos[i].y, 1.5, 0xffe066);
            await sleep(260);
        }
        await sleep(400);
    };

    P.aro = function (x, y, s, color) {
        var im = this.img("aro", x, y, s * 0.6).setDepth(74).setTint(color || 0xffffff).setAlpha(0.9);
        var self = this;
        this.tw({ targets: im, scale: s / kz("aro"), alpha: 0, duration: 800, ease: "Quad.easeOut" }).then(function () { im.destroy(); void self; });
    };

    // ------------------------------------------------------------------ reto: cargar, celebrar, guardar

    /** Enciende la ambientación del reto («rustico», «granero») y apaga las demás. */
    P.ponerAmbiente = function (amb) {
        if (!amb) amb = S.juego.ambiente || null;
        if (this.rus) this.rus.obj = amb === "rustico" ? 1 : 0;
        if (this.gra) this.gra.obj = amb === "granero" ? 1 : 0;
    };

    P.cargarReto = async function (n) {
        S.nivel = clamp(n || 0, 0, Math.max(0, S.retos.length - 1));
        S.reto = S.retos[S.nivel] || {};
        this.estadoReto = R.nuevoReto(S.reto);
        this.estado = "cargando";
        this.ponerAmbiente(S.reto.ambiente || null);
        this.ambienteFijo = true;
        await this.vaciar(false);
        try { await this.ponerCesta(S.reto.cesta || "nube"); } finally { this.ambienteFijo = false; }
        if (S.reto.ambiente === "granero") this.reaccionGranero();
        this.estado = "listo";
    };

    P.iniciarReto = async function () {
        // en la granja abierta los objetos caen afuera (EscenaGranja); aquí solo queda la cesta
        if (!esMundo()) await this.traerObjetos(this.estadoReto.objetos, false);
        this.estado = "jugando";
    };

    /** Reto completo: la cesta celebra, todo su contorno brilla, los objetos se acomodan y la sala se ilumina. */
    P.celebrarReto = async function () {
        var c = this.cesta, self = this, b = this.bocaDe(c);
        this.estado = "celebrando";
        this.entradaOn = false;
        sonar("completo");
        this.ponerExpr(c, "feliz", 3200);
        this.amb.ilum = 1;
        this.amb.colTinte = c.tipo === "nube" ? 0xf3f0ff : 0xd3f9d8;
        this.amb.tinte = 1;
        this.reaccionFondo(c.tipo === "nube" ? "suave" : "aspero");
        var granero = S.reto && S.reto.ambiente === "granero";
        if (granero) { sonar("aplausos", 2.2); if (this.gra) this.gra.fiesta = 1; }
        for (var i = 0; i < 4; i++) {
            c.brillo = 1;
            c.golpe = { t0: this.t, amp: 0.13 };
            c.contenido.forEach(function (o, k) { o.golpe = { tipo: "hop", t0: self.t + k * 0.08, amp: 1 }; });
            if (c.tipo === "nube") {
                this.nubecitas(b.x, b.y, 2);
                this.chispas(b.x, b.y, 10, "chispa", [0xffffff, 0xe5dbff, 0xffdeeb], { vel: 300, g: 60, vida: 1.2, s: 0.5, giro: 4 });
                if (granero) {
                    this.chispas(b.x, b.y, 10, "estrella", COLORES, { vel: 340, g: 140, vida: 1.5, s: 0.4, giro: 5 });
                    this.reaccionFondo("suave");
                    if (i % 2 === 0) this.reaccionGranero();
                }
            }
            else {
                this.chispas(b.x, b.y, 10, "chispa", [0x69db7c, 0xd3f9d8, 0xffffff], { vel: 300, g: 60, vida: 1.2, s: 0.5, giro: 4 });
                this.chispas(b.x, b.y, 7, "hoja", [0x69db7c, 0x40c057, 0x94d82d, 0xc0eb75], { vel: 300, g: 140, vida: 1.6, s: 0.6, giro: 5 });
                this.chispas(b.x, b.y + 10, 5, "piedrita", [0x868e96, 0xadb5bd, 0x8d6340], { vel: 260, g: 700, vida: 1, s: 0.5, giro: 6 });
                if (this.rus) { this.rus.fiesta = 1; if (i % 2 === 0) this.reaccionRustica(); }
            }
            this.chispas(b.x, b.y - 20, 8, "estrella", COLORES, { vel: 320, g: 220, vida: 1.3, s: 0.35, giro: 4 });
            this.aro(b.x, b.y + 50, 2.6, c.tipo === "nube" ? 0xd0bfff : 0x8ce99a);
            await sleep(520);
        }
        await sleep(300);
    };

    /** Lo clasificado se guarda en la colección (para el desfile) y la cesta queda lista para el siguiente reto. */
    P.guardarCesta = async function () {
        var c = this.cesta, self = this;
        var col = this.coleccion[c.tipo];
        c.contenido.forEach(function (o) { if (col.indexOf(o.id) < 0) col.push(o.id); });
        var b = this.bocaDe(c);
        await Promise.all(c.contenido.map(function (o, i) {
            return sleep(i * 120).then(function () {
                return self.tw({ targets: o, s: 0.05, duration: 420, ease: "Back.easeIn" }).then(function () { self.destruirObjeto(o); });
            });
        }));
        c.contenido = [];
        this.chispas(b.x, b.y, 10, "chispa", [0xffffff, 0xffe066], { vel: 160, g: -40, vida: 1, s: 0.4, giro: 4 });
        c.golpe = { t0: this.t, amp: 0.1 };
        await this.vaciar(false);
    };

    // ------------------------------------------------------------------ demo con la mano del tutorial

    P.esperaDemo = function (ms) {
        var self = this, t0 = Date.now();
        return new Promise(function (r) { var tic = function () { if (self.demoCancel || Date.now() - t0 >= ms) r(); else setTimeout(tic, 60); }; tic(); });
    };

    /**
     * Demo: con objetos que NO son los del reto (pluma, pompón, lana y estropajo) se enseña el gesto completo:
     * tocar para sentir, arrastrar lo suave a la Cesta Nube y ver que lo que raspa rebota al cojín de espera.
     */
    P.demo = async function (mano, op) {
        op = op || {};
        var D = S.cfg.demo || {}, self = this;
        this.demoActiva = true;
        this.demoCancel = false;
        this.estadoDemo = R.nuevoReto({ cesta: D.cesta || "nube", objetos: D.objetos || [], correctos: D.suaves || [] });
        if (esMundo()) {
            // demo en la granja: sale por la puerta, recoge un objeto suave y uno que raspa, y vuelve
            try {
                await this.ponerCesta(D.cesta || "nube");
                if (!this.demoCancel) { var bm = this.bocaDe(this.cesta); mano(bm.x, bm.y + 30, "viaja"); await this.esperaDemo(500); this.senalar("cesta"); await this.esperaDemo(1100); }
                if (!this.demoCancel) { await global.EscenaGranja.abrir("demo", D.mundo || "pradera"); await global.EscenaGranja.escena().demo(mano, op, D); }
            } catch (e) { console.error("[Cestas] demo granja", e); }
            try { await global.EscenaGranja.cerrar(); } catch (e) { console.error("[Cestas] cerrar granja", e); }
            this.estadoDemo = null;
            this.demoActiva = false;
            return;
        }
        try {
            await this.ponerCesta(D.cesta || "nube");
            await this.traerObjetos(D.objetos || [], true);
            var c = this.cesta, b = this.bocaDe(c);
            if (!this.demoCancel) { mano(b.x, b.y + 30, "viaja"); await this.esperaDemo(500); this.senalar("cesta"); await this.esperaDemo(1100); }
            if (this.carro) { await this.demoCarro(mano, op, D); throw "fin"; }
            var orden = (D.suaves || []).concat(D.aspero ? [D.aspero] : []);
            for (var i = 0; i < orden.length && !this.demoCancel; i++) {
                var id = orden[i], o = this.objPorId(id);
                if (!o) continue;
                mano(o.x, o.y, "viaja");
                await this.esperaDemo(600);
                if (this.demoCancel) break;
                // tocar para sentir la textura
                mano(o.x, o.y, "presiona");
                this.bajar(o.x, o.y, "demo", true);
                await this.esperaDemo(220);
                this.subir(o.x, o.y, "demo");
                await this.esperaDemo(i === 0 || id === D.aspero ? 1100 : 650);
                if (this.demoCancel) break;
                // arrastrar hasta la boca de la cesta
                mano(o.x, o.y, "presiona");
                this.bajar(o.x, o.y, "demo", true);
                var x0 = o.x, y0 = o.y, x1 = b.x + (i % 3 - 1) * 40, y1 = b.y + 10;
                for (var k = 1; k <= 16 && !this.demoCancel; k++) {
                    var tt = k / 16, px = lerp(x0, x1, tt), py = lerp(y0, y1, tt) - Math.sin(tt * Math.PI) * 50;
                    mano(px, py, "presiona");
                    this.mover(px, py, "demo");
                    await this.esperaDemo(55);
                }
                if (this.demoCancel) break;
                var anim = this.subir(x1, y1, "demo");
                mano(x1, y1, "viaja");
                if (id === D.aspero && op.alRechazo) op.alRechazo();
                await Promise.race([anim, this.esperaDemo(4500)]);
                await this.esperaDemo(id === D.aspero ? 900 : 350);
            }
            var fuera = D.aspero ? this.objPorId(D.aspero) : null;
            if (fuera && !this.demoCancel) { mano(fuera.x, fuera.y - 20, "viaja"); fuera.golpe = { tipo: "hop", t0: this.t, amp: 1 }; await this.esperaDemo(1600); }
        } catch (e) { if (e !== "fin") console.error("[Cestas] demo", e); }
        this.puntero = null;
        if (this.cesta) this.cesta.hover = false;
        this.alRechazoDemo = null;
        if (this.carro && this.carro.prom) await Promise.race([this.carro.prom, sleep(3000)]);
        await this.vaciar(true);
        this.reiniciarCarro();
        this.estadoDemo = null;
        this.demoActiva = false;
        void self;
    };

    /** Demo de la carretilla: un objeto suave viaja y entra en la nube; el que raspa traquetea y se vacía en el cojín. */
    P.demoCarro = async function (mano, op, D) {
        var k = this.carro, self = this;
        var orden = [(D.suaves || [])[0], D.aspero].filter(Boolean);
        this.alRechazoDemo = function () { if (op.alRechazo) op.alRechazo(); };
        for (var i = 0; i < orden.length && !this.demoCancel; i++) {
            var o = this.objPorId(orden[i]);
            if (!o) continue;
            mano(o.x, o.y, "viaja");
            await this.esperaDemo(600);
            if (this.demoCancel) break;
            // tocar para sentir
            mano(o.x, o.y, "presiona");
            this.bajar(o.x, o.y, "demo", true);
            await this.esperaDemo(220);
            this.subir(o.x, o.y, "demo");
            await this.esperaDemo(1000);
            if (this.demoCancel) break;
            // subirlo a la carretilla
            var cb = this.puntoCarro(CARRO.cubeta.x, CARRO.cubeta.y), x0 = o.x, y0 = o.y;
            mano(x0, y0, "presiona");
            this.bajar(x0, y0, "demo", true);
            for (var s = 1; s <= 16 && !this.demoCancel; s++) {
                var tt = s / 16, px = lerp(x0, cb.x, tt), py = lerp(y0, cb.y, tt) - Math.sin(tt * Math.PI) * 50;
                mano(px, py, "presiona"); this.mover(px, py, "demo");
                await this.esperaDemo(55);
            }
            if (this.demoCancel) break;
            await Promise.race([this.subir(cb.x, cb.y, "demo"), this.esperaDemo(1500)]);
            mano(cb.x, cb.y, "viaja");
            await this.esperaDemo(700);
            if (this.demoCancel) break;
            // empujarla por el camino
            var mg = this.puntoCarro(CARRO.mango.x, CARRO.mango.y), m0 = mg.x, recorrido = CARRO.xFin - k.x + 4;
            mano(mg.x, mg.y, "viaja");
            await this.esperaDemo(500);
            mano(mg.x, mg.y, "presiona");
            this.bajar(mg.x, mg.y, "demo", true);
            for (s = 1; s <= 20 && !this.demoCancel && this.puntero; s++) {
                var mx = m0 + recorrido * s / 20;
                mano(mx, mg.y, "presiona"); this.mover(mx, mg.y, "demo");
                await this.esperaDemo(80);
            }
            this.puntero = null;
            mano(this.bocaDe().x, this.bocaDe().y, "viaja");
            if (k.prom) await Promise.race([k.prom, this.esperaDemo(6000)]);
            await this.esperaDemo(500);
        }
        var fuera = D.aspero ? this.objPorId(D.aspero) : null;
        if (fuera && !this.demoCancel) { mano(fuera.x, fuera.y - 20, "viaja"); fuera.golpe = { tipo: "hop", t0: this.t, amp: 1 }; await this.esperaDemo(1400); }
        void self;
    };

    /** Al volver de la granja, lo que entró por la puerta ya está en la Cesta Nube. */
    P.llenarCesta = function (ids) {
        var c = this.cesta, self = this;
        if (!c) return;
        c.huecos = ids.length > 3 ? 5 : 3;
        ids.forEach(function (id) {
            if (c.contenido.some(function (o) { return o.id === id; })) return;
            var k = c.contenido.length, h = self.huecoDe(c, k);
            var o = self.crearObjeto(id, h.x, h.y, L.sCesta);
            if (!o) return;
            c.contenido.push(o);
            o.slot = k; o.cestaRef = c; o.estado = "cesta";
            o.cont.setDepth(31);
        });
        c.brillo = 1;
        c.golpe = { t0: this.t, amp: 0.15 };
        this.ponerExpr(c, "feliz", 2000);
    };

    // ------------------------------------------------------------------ desfile sensorial (cinemática final)

    P.cinematica = async function (textos) {
        textos = textos || {};
        var self = this;
        this.entradaOn = false;
        this.estado = "cinematica";
        this.ponerAmbiente(null);
        await this.vaciar(true);
        var nube = this.cestas.nube, roca = this.cestas.roca, col = this.coleccion;
        // las cestas con objetos se juntan en el centro (en un juego de un solo reto, solo la suya, al medio)
        var usar = [nube, roca].filter(function (c) { return (col[c.tipo] || []).length; });
        if (!usar.length) usar = [nube];
        var sola = usar.length === 1;
        var objetivo = sola ? { nube: 640, roca: 640 } : { nube: 436, roca: 844 };
        usar.forEach(function (c) {
            c.cine = true;
            c.huecos = sola && (col[c.tipo] || []).length <= 3 ? 3 : 5;
            if (c.dx !== 0) { c.dx = c.tipo === "nube" ? -900 : 900; }
        });
        sonar("swooshFluff");
        await Promise.all(usar.map(function (c) {
            var dxFin = objetivo[c.tipo] - L.cesta.x;
            return self.tw({ targets: c, dx: dxFin, esc: sola ? 0.95 : 0.86, duration: 1300, ease: "Back.easeOut" });
        }));
        this.cesta = null;
        // los objetos clasificados aparecen dentro de cada cesta
        var poner = function (c, ids) {
            return Promise.all(ids.slice(0, 5).map(function (id, k) {
                return sleep(k * 200).then(function () {
                    var h = self.huecoDe(c, k);
                    var o = self.crearObjeto(id, h.x, h.y, 0.01);
                    if (!o) return;
                    o.estado = "cesta"; o.slot = k; o.cestaRef = c; o.cont.setDepth(31);
                    c.contenido.push(o);
                    sonar("aparece");
                    self.chispas(h.x, h.y, 4, "chispa", COLORES, { vel: 120, g: 40, vida: 0.8, s: 0.35 });
                    return self.tw({ targets: o, s: 0.4, duration: 420, ease: "Back.easeOut" });
                });
            }));
        };
        await Promise.all(usar.map(function (c) { return poner(c, col[c.tipo] || []); }));
        // título del desfile
        var cinta = this.add.graphics().setDepth(90);
        cinta.fillStyle(0x7048e8, 1); cinta.fillRoundedRect(340, 236, 600, 70, 34);
        cinta.lineStyle(5, 0xffffff, 1); cinta.strokeRoundedRect(340, 236, 600, 70, 34);
        cinta.setAlpha(0);
        var titulo = this.texto(640, 271, textos.desfile || "Desfile Sensorial de Cestas", 36, "#ffffff", "#4c2a85").setDepth(91).setAlpha(0);
        this.tw({ targets: [cinta, titulo], alpha: 1, duration: 500 });
        // marcha: las cestas brincan alternadas con música
        this.amb.fiesta = true;
        sonar("fanfarria");
        for (var i = 0; i < 8; i++) {
            sonar("marcha", i);
            var c = usar[i % usar.length], bb = this.bocaDe(c);
            c.golpe = { t0: this.t, amp: 0.12 };
            c.brillo = 1;
            if (c.tipo === "nube") this.nubecitas(bb.x, bb.y, 1);
            this.chispas(bb.x, bb.y, 6, c.tipo === "nube" ? "mota" : "piedrita", c.tipo === "nube" ? [0xffffff, 0xe5dbff] : [0x868e96, 0xadb5bd, 0x8d6340], { vel: 200, g: c.tipo === "nube" ? -60 : 600, vida: 1, s: 0.45, giro: 4 });
            c.contenido.forEach(function (o, k) { o.golpe = { tipo: "hop", t0: self.t + k * 0.05, amp: 1 }; });
            await sleep(430);
        }
        // la medalla baja del cielo
        this.tw({ targets: [cinta, titulo], alpha: 0, duration: 400 });
        var rayos = this.img("resplandor", 640, 170, 2.2).setDepth(88).setTint(0xffe066).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
        var med = this.img("medalla", 640, -160, 0.95).setDepth(92);
        var nombre = this.texto(640, 330, textos.medalla || "Gran Clasificador Sensorial", 34, "#fff9db", "#e67700").setDepth(93).setAlpha(0).setScale(0.4);
        this.medallaCine = { med: med, rayos: rayos, nombre: nombre };
        await this.tw({ targets: med, y: 170, duration: 1100, ease: "Bounce.easeOut" });
        sonar("medalla");
        this.tw({ targets: rayos, alpha: 0.9, duration: 500 });
        this.chispas(640, 170, 20, "estrella", COLORES, { vel: 360, g: 200, vida: 1.6, s: 0.45, giro: 5 });
        await this.tw({ targets: nombre, alpha: 1, scale: 1, duration: 520, ease: "Back.easeOut" });
        cinta.destroy(); titulo.destroy();
        await sleep(1200);
    };

    // ------------------------------------------------------------------ cuadro a cuadro

    P.update = function (time, deltaMs) {
        if (this.pausado) return;
        var dt = Math.min(0.05, deltaMs / 1000);
        this.t += dt;
        var a = this.amb, self = this;
        a.act = Math.max(0, a.act - dt * 0.35);
        a.ilum = Math.max(0, a.ilum - dt * 0.5);
        a.tinte = Math.max(0, a.tinte - dt * 1.2);
        a.ventana = Math.max(0, a.ventana - dt * 0.5);
        a.hue = (a.hue + dt * 0.25) % 1;

        this.dibujarFondoVivo(dt);
        this.actualizarRustico(dt);
        this.actualizarGranero(dt);
        this.dibujarBandeja(dt);
        this.actualizarCarro(dt);
        Object.keys(this.cestas).forEach(function (k) { self.actualizarCesta(self.cestas[k], dt); });
        for (var i = 0; i < this.objs.length; i++) { try { this.actualizarObjeto(this.objs[i], dt); } catch (e) { console.error("[Cestas] objeto", e); } }

        // luz de la sala
        var gl = this.capaLuz;
        gl.clear();
        if (a.ilum > 0.01) { gl.fillStyle(0xfff9db, a.ilum * 0.22); gl.fillRect(0, 0, W, H); }
        if (a.tinte > 0.01) { gl.fillStyle(a.colTinte, a.tinte * 0.12); gl.fillRect(0, 0, W, H); }
        if (a.fiesta) {
            gl.fillStyle(hsv(a.hue, 0.25, 1), 0.06); gl.fillRect(0, 0, W, H);
            if (Math.random() < 0.5) {
                var cf = this.img("confeti", Math.random() * W, -10, 0.8 + Math.random() * 0.6).setDepth(95).setTint(COLORES[Math.floor(Math.random() * COLORES.length)]);
                this.parts.push({ im: cf, vx: (Math.random() - 0.5) * 60, vy: 120 + Math.random() * 100, g: 20, t: 0, vida: 5, giro: (Math.random() - 0.5) * 8, confeti: true });
            }
            if (this.medallaCine) { this.medallaCine.rayos.rotation += dt * 0.4; this.medallaCine.med.rotation = Math.sin(this.t * 2) * 0.05; }
        }

        // ayuda automática si el niño no hace nada (sin decir la respuesta: todos los objetos se mueven y la cesta brilla)
        var ag = this.ayudaG;
        ag.clear();
        if (this.entradaOn && !this.demoActiva && !this.puntero && this.estado === "jugando") {
            this.tQuieto += dt;
            if (this.ayudaAuto && this.tQuieto * 1000 > (Number(S.juego.ayudaMs) || 9000)) {
                this.tQuieto = 0;
                this.objs.forEach(function (o, k) { if (o.vivo && o.estado === "libre") o.golpe = { tipo: "hop", t0: self.t + k * 0.25, amp: 1 }; });
                if (this.cesta) this.cesta.zonaPulso = 1;
                if (this.carro) { this.carro.pulso = 1; this.carro.salto = 1; }
                emitir("ayuda", { progreso: this.estadoReto ? R.progreso(this.estadoReto) : null });
            }
        }

        // partículas
        for (var k = this.parts.length - 1; k >= 0; k--) {
            var p = this.parts[k];
            p.t += dt;
            if (p.t >= p.vida || (p.confeti && p.im.y > H + 20)) { p.im.destroy(); this.parts.splice(k, 1); continue; }
            p.vy += p.g * dt;
            p.im.x += p.vx * dt; p.im.y += p.vy * dt;
            p.im.rotation += p.giro * dt;
            if (p.nube) p.im.x += Math.sin(this.t * 3 + k) * 0.6;
            if (p.hoja) { p.im.x += Math.sin(this.t * 2 + k) * 0.9; p.im.rotation = Math.sin(this.t * 2.4 + k) * 0.7; if (p.im.y > L.piso + 40) p.t = p.vida; }
            if (!p.confeti) p.im.setAlpha(1 - p.t / p.vida);
        }
    };

    // ------------------------------------------------------------------ montaje

    function aPantalla(x, y) {
        var c = juego && juego.canvas, r = c ? c.getBoundingClientRect() : null;
        if (!r) return { x: x, y: y };
        return { x: r.left + x * r.width / W, y: r.top + y * r.height / H };
    }
    function fuentesListas() {
        if (!document.fonts || !document.fonts.load) return Promise.resolve();
        return Promise.race([document.fonts.load("700 20px Fredoka"), sleep(1500)]).catch(function () { /* Arial */ });
    }
    function conEscena(fn) { return function () { return escena ? fn.apply(null, arguments) : Promise.resolve(); }; }

    global.EscenaCestas = {
        montar: function (contenedor, config) {
            el = contenedor;
            S.cfg = config;
            // objetos: ficha del inventario común + lo que cambie el config.json (ver SuaveOAspero/comun/inventario-texturas.js)
            S.objetos = global.InventarioTexturas ? global.InventarioTexturas.combinar(config, { binario: true, edad: 3 }) : (config.objetos || {});
            config.objetos = S.objetos;
            S.retos = config.retos || [];
            S.cestas = config.cestas || {};
            S.juego = config.juego || {};
            S.reto = S.retos[0] || {};
            S.retos.forEach(function (r) { var av = R.revisarReto(r, S.objetos, S.cestas); if (av.length) console.warn("[Cestas] avisos del reto " + (r.id || ""), av); });
            if (!Phaser || !el || !G) return Promise.resolve(false);
            var ids = Object.keys(S.objetos).concat(DECO.suave, DECO.aspero);
            return Promise.all([fuentesListas(), G.preparar(ids)]).then(function () {
                return new Promise(function (resolve) {
                    espera = resolve;
                    juego = new Phaser.Game({
                        type: Phaser.AUTO, parent: el, backgroundColor: "#bd6a47", banner: false,
                        scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: W, height: H },
                        input: { activePointers: 2 }, render: { antialias: true },
                        scene: esMundo() ? [Escena, global.EscenaGranja.Escena] : [Escena]
                    });
                    if (esMundo()) global.EscenaGranja.conectar({
                        S: S, R: R, G: G, emitir: emitir, sonar: sonar, claveEscena: "cestas-sensoriales",
                        escena: function () { return escena; }, juego: function () { return juego; }
                    });
                    global.__pedniaPhaserGame = juego;
                    setTimeout(function () { if (espera === resolve) { espera = null; resolve(!!escena); } }, 8000);
                });
            });
        },
        listo: function () { return !!escena; },
        al: function (n, fn) { cb[n] = fn; },
        reacomodar: function () { if (juego) { juego.scale.refresh(); juego.scale.updateBounds(); } },
        estado: function () { return escena ? escena.estado : null; },
        entrada: function (on) {
            if (!escena) return;
            escena.entradaOn = !!on;
            escena.tQuieto = 0;
            if (!on && escena.puntero && !escena.puntero.demo) escena.subir(escena.puntero.o.x, -999, escena.puntero.id);
        },
        ayudaAutomatica: function (on) { if (escena) escena.ayudaAuto = !!on; },
        encender: conEscena(function () { sonar("encender"); escena.amb.ilum = 0.8; escena.reaccionFondo("suave"); escena.reaccionFondo("aspero"); return sleep(900); }),
        ponerCesta: conEscena(function (tipo) { return escena.ponerCesta(tipo); }),
        cargarReto: conEscena(function (n) { return escena.cargarReto(n); }),
        iniciarReto: conEscena(function () { return escena.iniciarReto(); }),
        senalar: conEscena(function (que) { return escena.senalar(que); }),
        celebrarReto: conEscena(function () { return escena.celebrarReto(); }),
        guardarCesta: conEscena(function () { return escena.guardarCesta(); }),
        demo: conEscena(function (mano, op) { return escena.demo(mano, op); }),
        cancelarDemo: function () { if (escena) escena.demoCancel = true; },
        cinematica: conEscena(function (t) { return escena.cinematica(t); }),
        fiesta: function (on) { if (escena) escena.amb.fiesta = !!on; },
        pausar: function (on) { if (!escena) return; escena.pausado = !!on; if (on) escena.tweens.pauseAll(); else escena.tweens.resumeAll(); if (esMundo()) global.EscenaGranja.pausar(on); },
        mundo: function () { return esMundo(); },
        /** Granja abierta: sale del granero y los objetos del reto caen en puntos al azar de la granja. */
        salirAGranja: conEscena(async function () {
            await global.EscenaGranja.abrir("reto", (S.reto && S.reto.mundo) || "pradera");
            await global.EscenaGranja.lluvia(escena.estadoReto.objetos);
        }),
        /** Vuelve al interior con lo clasificado ya dentro de la Cesta Nube. */
        volverAlGranero: conEscena(async function () {
            await global.EscenaGranja.cerrar();
            escena.llenarCesta(escena.estadoReto ? escena.estadoReto.dentro : []);
            await sleep(400);
        }),
        nivel: function () { return { nivel: S.nivel, total: S.retos.length, reto: S.reto }; },
        progreso: function () { return escena && escena.estadoReto ? R.progreso(escena.estadoReto) : { n: 0, total: 3, faltan: 3 }; },
        cestaActiva: function () { return escena && escena.cesta ? escena.cesta.tipo : null; },
        aPantalla: aPantalla,
        /** Pruebas: gestos sin dedo. */
        probar: {
            escena: function () { return escena; },
            granja: function () { return global.EscenaGranja ? global.EscenaGranja.probar : null; },
            objetos: function () { return escena.objs.filter(function (o) { return o.vivo; }).map(function (o) { return { id: o.id, estado: o.estado, x: Math.round(o.x), y: Math.round(o.y), home: o.home }; }); },
            tocar: function (id) { var o = escena.objPorId(id); if (!o) return null; escena.bajar(o.x, o.y, 91, false); return escena.subir(o.x, o.y, 91); },
            /** Arrastra el objeto `id` hasta la cesta (o a x, y) con un dedo simulado. */
            /** Empuja la carretilla cargada hasta la nube (o hasta x). */
            empujar: function (x) {
                var k = escena.carro; if (!k || k.estado !== "cargado") return null;
                var mg = escena.puntoCarro(CARRO.mango.x, CARRO.mango.y), x1 = x == null ? mg.x + (CARRO.xFin - k.x) + 4 : x;
                escena.bajar(mg.x, mg.y, 93, false);
                for (var s = 1; s <= 12; s++) escena.mover(lerp(mg.x, x1, s / 12), mg.y, 93);
                return Promise.resolve(escena.subir(x1, mg.y, 93)).then(function () { return k.prom; });
            },
            /** Sube `id` a la carretilla y la empuja hasta la nube. */
            llevar: function (id) {
                var self = this;
                return Promise.resolve(self.arrastrar(id)).then(function () { return sleep(250); }).then(function () { return self.empujar(); });
            },
            arrastrar: function (id, x, y) {
                var o = escena.objPorId(id); if (!o) return null;
                var b = escena.carro ? escena.puntoCarro(CARRO.cubeta.x, CARRO.cubeta.y + 30) : escena.bocaDe();
                var x1 = x == null ? b.x : x, y1 = y == null ? b.y + 10 : y, x0 = o.x, y0 = o.y;
                escena.bajar(x0, y0, 92, false);
                for (var k = 1; k <= 10; k++) escena.mover(lerp(x0, x1, k / 10), lerp(y0, y1, k / 10), 92);
                return escena.subir(x1, y1, 92);
            }
        }
    };
})(typeof window !== "undefined" ? window : globalThis);
