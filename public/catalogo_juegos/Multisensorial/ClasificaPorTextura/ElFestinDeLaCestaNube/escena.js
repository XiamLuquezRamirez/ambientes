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
        bandeja: { x: 640, y: 668, w: 640, h: 100 },
        puestosBandeja: [430, 570, 710, 850], yBandeja: 650, sBandeja: 0.42,
        sCesta: 0.48,
        ventana: { x0: 468, x1: 812, y0: 22, y1: 196 }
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
        this.crearMesa();
        this.crearBandeja();
        this.cestas = { nube: this.crearCesta("nube"), roca: this.crearCesta("roca") };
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
        var g = this.add.graphics().setDepth(0), i, rnd = Phaser.Math.RND;
        rnd.sow(["cestas"]);
        // pared: lila del lado suave (izquierda) y arena del lado áspero (derecha)
        g.fillGradientStyle(0xf3e8ff, 0xfff1e0, 0xe5dbff, 0xffe2c2, 1);
        g.fillRect(0, 0, W, L.piso);
        // papel tapiz: nubecitas a la izquierda, puntitos de grano a la derecha
        for (i = 0; i < 26; i++) {
            var x = rnd.between(10, 600), y = rnd.between(220, L.piso - 30);
            g.fillStyle(0xffffff, 0.55); g.fillCircle(x, y, 9); g.fillCircle(x + 10, y - 5, 11); g.fillCircle(x + 21, y, 9);
        }
        for (i = 0; i < 70; i++) { g.fillStyle(i % 2 ? 0xd9a06b : 0xc9a27e, 0.35); g.fillCircle(rnd.between(680, W - 10), rnd.between(220, L.piso - 20), rnd.between(2, 4)); }
        // zócalo
        g.fillStyle(0xffffff, 0.55); g.fillRect(0, L.piso - 64, W, 6);
        g.fillStyle(0xd0bfff, 0.35); g.fillRect(0, L.piso - 58, W / 2, 58);
        g.fillStyle(0xe8c39e, 0.4); g.fillRect(W / 2, L.piso - 58, W / 2, 58);
        // piso de madera
        g.fillStyle(0xd4a373, 1); g.fillRect(0, L.piso, W, H - L.piso);
        for (i = 0; i < 6; i++) { g.lineStyle(3, 0xb07d4f, 0.7); g.lineBetween(0, L.piso + 14 + i * 28, W, L.piso + 14 + i * 28); }
        for (i = 0; i < 24; i++) { g.lineStyle(2, 0xb07d4f, 0.5); var px = rnd.between(0, W), py = L.piso + 14 + rnd.between(0, 5) * 28; g.lineBetween(px, py, px, py + 28); }
        // alfombra redonda bajo la cesta: mitad suave, mitad áspera
        g.fillStyle(0x000000, 0.12); g.fillEllipse(640, 612, 640, 110);
        g.fillStyle(0xe5dbff, 1); g.fillEllipse(640, 604, 620, 100);
        var mitad = [];
        for (i = 0; i <= 24; i++) { var an = -Math.PI / 2 + Math.PI * i / 24; mitad.push({ x: 640 + Math.cos(an) * 310, y: 604 + Math.sin(an) * 50 }); }
        g.fillStyle(0xffd8a8, 0.85); g.fillPoints(mitad, true);
        g.lineStyle(5, 0xffffff, 0.8); g.strokeEllipse(640, 604, 560, 78);

        // ventana con cielo (las nubes se dibujan vivas)
        var v = L.ventana;
        g.fillStyle(0xffffff, 1); g.fillRoundedRect(v.x0 - 14, v.y0 - 12, v.x1 - v.x0 + 28, v.y1 - v.y0 + 24, 30);
        g.fillGradientStyle(0x74c0fc, 0x74c0fc, 0xd0ebff, 0xd0ebff, 1);
        g.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
        this.ventanaG = this.add.graphics().setDepth(1);
        var mg = this.add.graphics().setDepth(2);
        mg.fillStyle(0xffffff, 1); mg.fillRect((v.x0 + v.x1) / 2 - 5, v.y0, 10, v.y1 - v.y0); mg.fillRect(v.x0, (v.y0 + v.y1) / 2 - 5, v.x1 - v.x0, 10);
        mg.lineStyle(12, 0xffffff, 1); mg.strokeRect(v.x0 - 4, v.y0 - 4, v.x1 - v.x0 + 8, v.y1 - v.y0 + 8);
        // cortinas: tul suave a la izquierda, arpillera a la derecha
        mg.fillStyle(0xfcc2d7, 0.85); mg.fillTriangle(v.x0 - 40, v.y0 - 10, v.x0 + 50, v.y0 - 10, v.x0 - 30, v.y1 + 30);
        mg.fillStyle(0xc9a27e, 0.9); mg.fillTriangle(v.x1 + 40, v.y0 - 10, v.x1 - 50, v.y0 - 10, v.x1 + 30, v.y1 + 30);
        for (i = 0; i < 12; i++) { mg.fillStyle(0x8a5a2b, 0.4); mg.fillCircle(v.x1 + 10 - i * 4, v.y0 + 10 + i * 14, 2); }
        this.nubesVentana = [];
        for (i = 0; i < 5; i++) this.nubesVentana.push({ x: v.x0 + rnd.between(0, v.x1 - v.x0), y: v.y0 + 34 + rnd.between(0, 100), s: 0.6 + rnd.frac() * 0.6, v: 8 + rnd.frac() * 10, puff: 0 });

        // estanterías: lo suave a la izquierda (nubecita arriba), lo áspero a la derecha (piedra arriba)
        this.estantes = [];
        this.crearEstante(16, 236, "suave");
        this.crearEstante(1036, 236, "aspero");
        // plantas: algodonero a la izquierda, cactus a la derecha
        this.plantaG = this.add.graphics().setDepth(9);
        this.plantas = [{ x: 262, y: 556, tipo: "suave", agita: 0 }, { x: 1018, y: 556, tipo: "aspero", agita: 0 }];

        // guirnalda de telas
        this.guirnaldaG = this.add.graphics().setDepth(5);
        // motitas que flotan (se apartan del dedo)
        this.motas = [];
        for (i = 0; i < 36; i++) {
            var m = this.img("punto", rnd.between(0, W), rnd.between(0, L.piso), 0.3 + rnd.frac() * 0.35).setDepth(36).setTint(PASTEL[i % PASTEL.length]).setAlpha(0.75);
            this.motas.push({ im: m, f: rnd.frac() * 6, vx: (rnd.frac() - 0.5) * 8, vy: -4 - rnd.frac() * 8, ex: 0, ey: 0 });
        }
    };

    P.crearEstante = function (x0, y0, tipo) {
        var g = this.add.graphics().setDepth(6), suave = tipo === "suave";
        var madera = suave ? 0xe7c6ff : 0xa47148, borde = suave ? 0x9775fa : 0x5c3d1e;
        g.fillStyle(0x000000, 0.12); g.fillRoundedRect(x0 + 6, y0 + 8, 228, 316, 16);
        g.fillStyle(madera, 1); g.fillRoundedRect(x0, y0, 228, 316, 16);
        g.fillStyle(suave ? 0xf8f0fc : 0xc69c72, 1); g.fillRoundedRect(x0 + 12, y0 + 12, 204, 292, 10);
        g.lineStyle(5, borde, 1); g.strokeRoundedRect(x0, y0, 228, 316, 16);
        [y0 + 104, y0 + 204, y0 + 300].forEach(function (y) { g.fillStyle(madera, 1); g.fillRect(x0 + 6, y - 8, 216, 14); g.lineStyle(3, borde, 1); g.lineBetween(x0 + 6, y + 6, x0 + 222, y + 6); });
        // letrero: nubecita (suave) o piedra (áspero), sin texto
        if (suave) { g.fillStyle(0xffffff, 1); g.lineStyle(4, 0x9775fa, 1); [[-22, 6, 16], [0, -4, 20], [22, 6, 16]].forEach(function (b) { g.fillCircle(x0 + 114 + b[0], y0 - 22 + b[1], b[2]); g.strokeCircle(x0 + 114 + b[0], y0 - 22 + b[1], b[2]); }); g.fillRect(x0 + 92, y0 - 20, 44, 22); }
        else { g.fillStyle(0xa8a294, 1); g.lineStyle(4, 0x495057, 1); g.beginPath(); g.moveTo(x0 + 84, y0 - 4); g.lineTo(x0 + 92, y0 - 34); g.lineTo(x0 + 122, y0 - 44); g.lineTo(x0 + 146, y0 - 24); g.lineTo(x0 + 140, y0 - 2); g.closePath(); g.fillPath(); g.strokePath(); }
        // objetos de la estantería (del inventario, pequeños) y un tarro en cada repisa
        var ids = DECO[tipo], self = this;
        [[x0 + 60, y0 + 70], [x0 + 164, y0 + 70], [x0 + 60, y0 + 170], [x0 + 164, y0 + 268]].forEach(function (p, i) {
            var key = "obj-" + ids[i];
            if (!self.textures.exists(key)) return;
            var im = self.img(key, p[0], p[1], 0.3).setDepth(7);
            self.estantes.push({ im: im, x: p[0], y: p[1], s: 0.3, tipo: tipo, bump: 0, fase: i * 1.3 });
        });
        var tg = this.add.graphics().setDepth(7);
        var tx = x0 + 164, ty = y0 + 166;
        tg.fillStyle(0xffffff, 0.45); tg.fillRoundedRect(tx - 34, ty - 34, 68, 64, 12);
        tg.lineStyle(3, 0xffffff, 0.9); tg.strokeRoundedRect(tx - 34, ty - 34, 68, 64, 12);
        tg.fillStyle(suave ? 0xffc9de : 0x8a5a2b, 1); tg.fillRect(tx - 38, ty - 44, 76, 12);
        for (var k = 0; k < 7; k++) {
            if (suave) { tg.fillStyle(0xffffff, 1); tg.fillCircle(tx - 18 + (k % 3) * 18, ty + 14 - Math.floor(k / 3) * 14, 11); }
            else { tg.fillStyle([0x868e96, 0xadb5bd, 0x495057][k % 3], 1); tg.fillCircle(tx - 18 + (k % 3) * 18, ty + 16 - Math.floor(k / 3) * 13, 8); }
        }
        x0 = x0 + 60; y0 = y0 + 268;
        var cg = this.add.graphics().setDepth(7);
        if (suave) { cg.fillStyle(0xff8fab, 1); [[0, 0], [-18, 8], [16, 8]].forEach(function (b) { cg.fillCircle(x0 + b[0], y0 + b[1] - 6, 18); }); cg.fillStyle(0xffffff, 0.6); cg.fillCircle(x0 - 6, y0 - 14, 5); }
        else { cg.fillStyle(0x8d6340, 1); cg.fillRect(x0 - 40, y0 - 16, 80, 30); cg.lineStyle(3, 0x4a2e19, 1); for (k = 0; k < 4; k++) cg.lineBetween(x0 - 36 + k * 22, y0 - 14, x0 - 30 + k * 22, y0 + 12); }
    };

    P.dibujarFondoVivo = function (dt) {
        var a = this.amb, t = this.t, v = L.ventana, self = this;
        // nubes de la ventana (se inflan cuando entra algo suave)
        var vg = this.ventanaG;
        vg.clear();
        this.nubesVentana.forEach(function (n) {
            n.puff = Math.max(0, n.puff - dt * 0.8);
            n.x += n.v * dt * (1 + a.ventana * 3);
            if (n.x > v.x1 + 60) n.x = v.x0 - 60;
            var s = n.s * (1 + n.puff * 0.35), al = clamp(Math.min(n.x - v.x0 + 30, v.x1 + 30 - n.x) / 60, 0, 1);
            if (al <= 0) return;
            vg.fillStyle(0xffffff, 0.95 * al);
            [[-26, 6, 18], [0, -6, 24], [26, 6, 18], [10, 10, 18], [-12, 10, 16]].forEach(function (b) {
                var cx = n.x + b[0] * s, cy = n.y + b[1] * s, r = b[2] * s;
                if (cx - r < v.x0 || cx + r > v.x1) return;
                vg.fillCircle(cx, cy, r);
            });
        });
        // guirnalda de banderines de tela
        a.guirnalda = Math.max(0, a.guirnalda - dt * 0.6);
        var gg = this.guirnaldaG;
        gg.clear();
        gg.lineStyle(3, 0x845ef7, 0.8);
        gg.beginPath();
        for (var x = 0; x <= W; x += 20) { var yy = 14 + Math.sin(x / W * Math.PI) * 44 + Math.sin(t * 1.6 + x * 0.01) * 2; if (x === 0) gg.moveTo(x, yy); else gg.lineTo(x, yy); }
        gg.strokePath();
        for (var i = 0; i < 19; i++) {
            var fx = 34 + i * 64;
            if (fx > v.x0 - 30 && fx < v.x1 + 30) continue;
            var fy = 14 + Math.sin(fx / W * Math.PI) * 44;
            var ang = Math.sin(t * 2 + i) * (0.06 + a.guirnalda * 0.35);
            var c = fx < W / 2 ? PASTEL[i % PASTEL.length] : [0xc9a27e, 0x8ce99a, 0xadb5bd, 0xe8590c][i % 4];
            var p1x = fx - 22, p2x = fx + 22, tipx = fx + Math.sin(ang) * 40, tipy = fy + Math.cos(ang) * 40;
            gg.fillStyle(c, 1); gg.fillTriangle(p1x, fy, p2x, fy, tipx, tipy);
            gg.lineStyle(2, 0xffffff, 0.8); gg.strokeTriangle(p1x, fy, p2x, fy, tipx, tipy);
            gg.fillStyle(0xffffff, 0.5); gg.fillCircle((p1x + p2x + tipx) / 3, (fy * 2 + tipy) / 3, 4);
        }
        // plantas
        var pg = this.plantaG;
        pg.clear();
        this.plantas.forEach(function (pl) {
            pl.agita = Math.max(0, pl.agita - dt * 0.9);
            if (self.dedo.on && dist(self.dedo.x, self.dedo.y, pl.x, pl.y - 50) < 90) pl.agita = Math.min(1, pl.agita + dt * 3);
            var m = Math.sin(t * 1.5 + pl.x) * (0.04 + pl.agita * 0.25);
            pg.fillStyle(pl.tipo === "suave" ? 0xf783ac : 0xc2410c, 1); pg.fillRect(pl.x - 26, pl.y - 34, 52, 38);
            pg.fillStyle(pl.tipo === "suave" ? 0xfaa2c1 : 0xe8590c, 1); pg.fillRect(pl.x - 30, pl.y - 40, 60, 10);
            if (pl.tipo === "suave") {
                for (var k = 0; k < 4; k++) {
                    var an = -Math.PI / 2 + (k - 1.5) * 0.45 + m, lx = pl.x + Math.cos(an) * 70, ly = pl.y - 40 + Math.sin(an) * 70;
                    pg.lineStyle(4, 0x2f9e44, 1); pg.lineBetween(pl.x, pl.y - 40, lx, ly);
                    pg.fillStyle(0xffffff, 1); pg.fillCircle(lx, ly, 13 + pl.agita * 3); pg.fillCircle(lx + 8, ly + 4, 9); pg.fillCircle(lx - 8, ly + 4, 9);
                }
            } else {
                var cx = pl.x + m * 30;
                pg.fillStyle(0x2b8a3e, 1); pg.fillRoundedRect(cx - 16, pl.y - 118, 32, 84, 14); pg.fillRoundedRect(cx - 44, pl.y - 92, 22, 40, 10); pg.fillRoundedRect(cx + 22, pl.y - 100, 22, 44, 10);
                pg.fillStyle(0xffffff, 0.9);
                for (k = 0; k < 10; k++) pg.fillRect(cx - 12 + (k % 3) * 11, pl.y - 110 + Math.floor(k / 3) * 22, 2, 6);
                pg.fillStyle(0xf783ac, 1); pg.fillCircle(cx, pl.y - 122, 7 + pl.agita * 3);
            }
        });
        // estanterías: lo que brinca cuando entra algo de su textura
        this.estantes.forEach(function (e) {
            e.bump = Math.max(0, e.bump - dt * 1.3);
            var hop = Math.abs(Math.sin(t * 9 + e.fase)) * 10 * e.bump;
            if (e.tipo === "suave") { e.im.setPosition(e.x, e.y - hop); e.im.setScale(e.s / kz(e.im.texture.key) * (1 + e.bump * 0.12 * Math.sin(t * 12))); }
            else e.im.setPosition(e.x + Math.sin(t * 50 + e.fase) * 3 * e.bump, e.y - hop * 0.4);
        });
        // motitas: suben despacio, se apartan del dedo y bailan más con la actividad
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
            im.setAlpha(0.45 + Math.sin(t * 2 + m.f) * 0.25 + (a.fiesta ? 0.3 : 0));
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

    // ------------------------------------------------------------------ la mesa y el cojín de espera

    P.crearMesa = function () {
        var m = L.mesa, g = this.add.graphics().setDepth(20);
        // patas
        g.fillStyle(0xb07d4f, 1); g.fillRect(m.x0 + 18, m.y + 54, 22, 70); g.fillRect(m.x1 - 40, m.y + 54, 22, 70);
        // tablero
        g.fillStyle(0x000000, 0.15); g.fillRoundedRect(m.x0 + 4, m.y + 6, m.x1 - m.x0, 30, 12);
        g.fillStyle(0xe8c39e, 1); g.fillRoundedRect(m.x0, m.y, m.x1 - m.x0, 26, 12);
        g.fillStyle(0xffffff, 0.35); g.fillRoundedRect(m.x0 + 12, m.y + 3, m.x1 - m.x0 - 24, 6, 3);
        // mantel: mitad lila (suave) mitad arena (áspero), con borde de ondas
        var mid = (m.x0 + m.x1) / 2;
        g.fillStyle(0xd0bfff, 1); g.fillRect(m.x0 + 6, m.y + 24, mid - m.x0 - 6, 34);
        g.fillStyle(0xffd8a8, 1); g.fillRect(mid, m.y + 24, m.x1 - mid - 6, 34);
        for (var x = m.x0 + 18; x < m.x1 - 6; x += 24) { g.fillStyle(x < mid ? 0xd0bfff : 0xffd8a8, 1); g.fillCircle(x, m.y + 58, 12); }
        g.lineStyle(3, 0xffffff, 0.8); g.lineBetween(m.x0 + 8, m.y + 34, m.x1 - 8, m.y + 34);
        for (x = m.x0 + 30; x < m.x1 - 20; x += 40) { g.fillStyle(0xffffff, 0.7); g.fillCircle(x, m.y + 46, 3); }
        // puestos: cuatro tapetitos redondos (los objetos no se tocan entre sí)
        var self = this;
        this.puestosG = this.add.graphics().setDepth(21);
        // platito de color detrás de cada puesto: así el algodón o la seda no se pierden contra las nubes de la ventana
        var platos = this.add.graphics().setDepth(19);
        L.puestosMesa.forEach(function (px, i) {
            platos.fillStyle(0x000000, 0.08); platos.fillCircle(px + 4, L.yMesa + 4, 76);
            platos.fillStyle([0xb197fc, 0x91a7ff, 0xf783ac, 0x74c0fc][i], 1); platos.fillCircle(px, L.yMesa, 76);
            platos.fillStyle(0xffffff, 0.25); platos.fillCircle(px - 18, L.yMesa - 22, 42);
            platos.lineStyle(6, 0xffffff, 1); platos.strokeCircle(px, L.yMesa, 76);
        });
        L.puestosMesa.forEach(function (px) {
            self.puestosG.fillStyle(0xffffff, 0.75); self.puestosG.fillEllipse(px, m.y + 8, 124, 22);
            self.puestosG.lineStyle(3, 0xb197fc, 0.6); self.puestosG.strokeEllipse(px, m.y + 8, 124, 22);
        });
    };

    P.crearBandeja = function () {
        var b = L.bandeja, g = this.add.graphics().setDepth(24);
        var x0 = b.x - b.w / 2, y0 = b.y - b.h / 2;
        g.fillStyle(0x000000, 0.14); g.fillRoundedRect(x0 + 6, y0 + 8, b.w, b.h, 40);
        g.fillStyle(0xf1d3a8, 1); g.fillRoundedRect(x0, y0, b.w, b.h, 40);
        // tejido de mimbre
        for (var i = 0; i < 18; i++) for (var j = 0; j < 4; j++) {
            g.fillStyle((i + j) % 2 ? 0xe0b885 : 0xf5deb8, 1);
            g.fillRoundedRect(x0 + 24 + i * 33, y0 + 12 + j * 20, 28, 14, 6);
        }
        g.lineStyle(6, 0xb07d4f, 1); g.strokeRoundedRect(x0, y0, b.w, b.h, 40);
        // nidos de espera (cojincitos)
        this.bandejaG = this.add.graphics().setDepth(25);
        this.bandeja = { bump: 0, puestos: L.puestosBandeja.map(function () { return null; }) };
    };

    P.dibujarBandeja = function (dt) {
        var b = this.bandeja, g = this.bandejaG, t = this.t;
        b.bump = Math.max(0, b.bump - dt * 2);
        g.clear();
        L.puestosBandeja.forEach(function (px, i) {
            var sq = 1 + Math.sin(t * 14) * 0.06 * b.bump;
            g.fillStyle(0xfff0f6, 0.95); g.fillEllipse(px, L.yBandeja + 34, 118 * sq, 36 / sq);
            g.lineStyle(3, 0xf783ac, 0.55); g.strokeEllipse(px, L.yBandeja + 34, 118 * sq, 36 / sq);
            g.fillStyle(0xffffff, 0.8); g.fillEllipse(px - 22, L.yBandeja + 28, 30, 8);
            void i;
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
        if (c.tipo === "roca" && !c.cine) this.dibujarGemas(c);
    };

    /** Progreso de la Cesta Roca: tres gemas engastadas en su frente que se encienden de verde con cada objeto que entra. */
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
        if (this.rus) this.rus.obj = tipo === "roca" ? 1 : 0;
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
        var o = p.o;
        if (!p.movido && dist(x, y, p.x0, p.y0) > 14) p.movido = true;
        if (!p.movido) return;
        this.tQuieto = 0;
        // el objeto se va centrando bajo el dedo
        p.dx *= 0.9; p.dy *= 0.9;
        o.x = clamp(x + p.dx, 50, W - 50);
        o.y = clamp(y + p.dy, 50, H - 40);
        var dentro = this.enZona(x, y) || this.enZona(o.x, o.y);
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
        if (this.enZona(x, y) || this.enZona(o.x, o.y)) return this.soltarEnCesta(o, p.demo);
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
            sonar("vibrar");
            c.sacude = 1;
            o.golpe = { tipo: "raspa", t0: this.t, amp: 1 };
            if (!demo && re.onomatopeya) this.onomato(re.onomatopeya, b.x, b.y - 140, "#ffffff", "#c2255c");
            await sleep(650);
            if (!o.vivo) return;
            c.golpe = { t0: this.t, amp: -0.12 };
            await this.anim(760, function (p) {
                if (!o.vivo) return;
                o.x = lerp(x1, dest.x, p);
                o.y = lerp(y1, dest.y, p) - Math.sin(p * Math.PI) * 90;
                o.s = lerp(s1, dest.s, p);
                o.rotExtra = lado * p * Math.PI * 2;
            }, "Quad.easeOut");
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

    P.cargarReto = async function (n) {
        S.nivel = clamp(n || 0, 0, Math.max(0, S.retos.length - 1));
        S.reto = S.retos[S.nivel] || {};
        this.estadoReto = R.nuevoReto(S.reto);
        this.estado = "cargando";
        await this.vaciar(false);
        await this.ponerCesta(S.reto.cesta || "nube");
        this.estado = "listo";
    };

    P.iniciarReto = async function () {
        await this.traerObjetos(this.estadoReto.objetos, false);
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
        for (var i = 0; i < 4; i++) {
            c.brillo = 1;
            c.golpe = { t0: this.t, amp: 0.13 };
            c.contenido.forEach(function (o, k) { o.golpe = { tipo: "hop", t0: self.t + k * 0.08, amp: 1 }; });
            if (c.tipo === "nube") { this.nubecitas(b.x, b.y, 2); this.chispas(b.x, b.y, 10, "chispa", [0xffffff, 0xe5dbff, 0xffdeeb], { vel: 300, g: 60, vida: 1.2, s: 0.5, giro: 4 }); }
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
        try {
            await this.ponerCesta(D.cesta || "nube");
            await this.traerObjetos(D.objetos || [], true);
            var c = this.cesta, b = this.bocaDe(c);
            if (!this.demoCancel) { mano(b.x, b.y + 30, "viaja"); await this.esperaDemo(500); this.senalar("cesta"); await this.esperaDemo(1100); }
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
        } catch (e) { console.error("[Cestas] demo", e); }
        this.puntero = null;
        if (this.cesta) this.cesta.hover = false;
        await this.vaciar(true);
        this.estadoDemo = null;
        this.demoActiva = false;
        void self;
    };

    // ------------------------------------------------------------------ desfile sensorial (cinemática final)

    P.cinematica = async function (textos) {
        textos = textos || {};
        var self = this;
        this.entradaOn = false;
        this.estado = "cinematica";
        if (this.rus) this.rus.obj = 0;
        await this.vaciar(true);
        var nube = this.cestas.nube, roca = this.cestas.roca;
        // las dos cestas se juntan en el centro
        nube.cine = roca.cine = true;
        nube.huecos = roca.huecos = 5;
        var objetivo = { nube: 436, roca: 844 };
        [nube, roca].forEach(function (c) {
            if (c.dx !== 0) { c.dx = c.tipo === "nube" ? -900 : 900; }
        });
        sonar("swooshFluff");
        await Promise.all([nube, roca].map(function (c) {
            var dxFin = objetivo[c.tipo] - L.cesta.x;
            return self.tw({ targets: c, dx: dxFin, esc: 0.86, duration: 1300, ease: "Back.easeOut" });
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
        await Promise.all([poner(nube, this.coleccion.nube), poner(roca, this.coleccion.roca)]);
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
            var c = i % 2 ? roca : nube, bb = this.bocaDe(c);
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
        this.dibujarBandeja(dt);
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
                        type: Phaser.AUTO, parent: el, backgroundColor: "#f3e8ff", banner: false,
                        scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: W, height: H },
                        input: { activePointers: 2 }, render: { antialias: true }, scene: [Escena]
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
        pausar: function (on) { if (!escena) return; escena.pausado = !!on; if (on) escena.tweens.pauseAll(); else escena.tweens.resumeAll(); },
        nivel: function () { return { nivel: S.nivel, total: S.retos.length, reto: S.reto }; },
        progreso: function () { return escena && escena.estadoReto ? R.progreso(escena.estadoReto) : { n: 0, total: 3, faltan: 3 }; },
        cestaActiva: function () { return escena && escena.cesta ? escena.cesta.tipo : null; },
        aPantalla: aPantalla,
        /** Pruebas: gestos sin dedo. */
        probar: {
            escena: function () { return escena; },
            objetos: function () { return escena.objs.filter(function (o) { return o.vivo; }).map(function (o) { return { id: o.id, estado: o.estado, x: Math.round(o.x), y: Math.round(o.y), home: o.home }; }); },
            tocar: function (id) { var o = escena.objPorId(id); if (!o) return null; escena.bajar(o.x, o.y, 91, false); return escena.subir(o.x, o.y, 91); },
            /** Arrastra el objeto `id` hasta la cesta (o a x, y) con un dedo simulado. */
            arrastrar: function (id, x, y) {
                var o = escena.objPorId(id); if (!o) return null;
                var b = escena.bocaDe();
                var x1 = x == null ? b.x : x, y1 = y == null ? b.y + 10 : y, x0 = o.x, y0 = o.y;
                escena.bajar(x0, y0, 92, false);
                for (var k = 1; k <= 10; k++) escena.mover(lerp(x0, x1, k / 10), lerp(y0, y1, k / 10), 92);
                return escena.subir(x1, y1, 92);
            }
        }
    };
})(typeof window !== "undefined" ? window : globalThis);
