/**
 * EscenaParque — «¿Quién se Escondió? El Parque de los Objetos Mágicos» (Phaser 4, mundo fijo de 1600 × 900).
 *
 * Un parque mágico por capas (cielo con sol y nubes, colinas, césped, árboles que se mecen, arbustos, flores, mariposas,
 * pájaros, hojas que caen, motas de luz y primer plano). Arriba, la guirnalda con los cuatro espacios de insignia.
 * Cada actividad cambia el rincón del parque (decorado):
 *   hoja     bajo el gran árbol: tres juguetes en el pasto, una hoja gigante tapa a uno y abajo salen tarjetas.
 *   arbusto  los arbustos mágicos: objetos en una manta de rombos; la nube del arbusto se lleva uno; 3 arbustitos.
 *   casitas  la villa: casitas de colores con puertas que se abren, caminitos de piedra y una plaza con fuente.
 *   danza    el escenario musical: tarimas, cortina mágica, arco de flores; los juguetes esperan en flores grandes.
 *
 * La escena anima y avisa; no decide ni habla (eso es script.js con ReglasParque). Eventos:
 *   elegido  {id}             actividad 1: se tocó una tarjeta.
 *   sacudido {id}             actividad 2: se sacudió (o se mantuvo pulsado) un arbustito.
 *   toqueCorto {id}           actividad 2: un toque corto en un arbustito (no cuenta como respuesta).
 *   colocar  {id, casa}       actividad 3: el juguete llegó por el caminito a la puerta de la casita `casa`.
 *   cinta    {id}             actividad 4: la cinta (o un toque) llegó a un juguete.
 *   ayuda    {fase}           el niño lleva un rato sin tocar nada.
 * Cada animación que espera script.js resuelve una Promise con respaldo por tiempo (con la pestaña oculta los tweens no corren).
 */
(function (global) {
    "use strict";

    var Phaser = global.Phaser;
    var G = global.GraficosParque;
    var W = 1600, H = 900;
    var HIT = 98;
    /* Actividad 1: el gran árbol, la fila de juguetes y las tarjetas. */
    var ARBOL = { x: 800, y: 560 };
    var FILA_X = [560, 800, 1040], FILA_Y = 640, ESC_FILA = 0.8;
    var DISPOS = { recta: [0, 0, 0], arco: [28, -22, 28], escalon: [-24, 14, -24] };
    var TARJ_Y = 812, TARJ_X = { 3: [620, 800, 980], 4: [530, 710, 890, 1070] };
    /* Actividad 2: manta, arbusto mágico y arbustitos. */
    var MANTA = { x: 800, y: 470 }, MANTA_X = { 3: [580, 800, 1020], 4: [500, 700, 900, 1100] }, MANTA_OY = 572, ESC_MANTA = 0.7;
    var ARBUSTITO_X = [560, 800, 1040], ARBUSTITO_Y = 884, ASOMA_Y = 748;
    /* Actividad 3: villa. */
    var CASAS_X = { 2: [470, 1130], 3: [400, 800, 1200], 4: [330, 620, 980, 1270] }, CASA_Y = 520, ESC_CASA = 0.8;
    var PLAZA = { x: 800, y: 760 }, PLAZA_X = { 2: [690, 910], 3: [620, 800, 980], 4: [560, 720, 880, 1040] }, PLAZA_Y = 790, ESC_PLAZA = 0.58;
    /* Actividad 4: escenario de la danza. */
    var TARIMA_X = { 2: [680, 920], 3: [560, 800, 1040] }, TARIMA_Y = 598, FOCO = { x: 800, y: 420 };
    var FLORES_X = { 2: [620, 980], 3: [540, 800, 1060] }, FLORES_Y = 770, ESC_DANZA = 0.62;
    var MEDALLAS = ["medalla_hoja", "medalla_flor", "medalla_casa", "medalla_nota"];
    var PRO = { cielo: 0, rayos: 1, sol: 1.1, nube: 2, lejos: 3, pajaro: 3.5, cerca: 4, cesped: 5, piedra: 5.5, tronco: 6, arbusto: 6.5, flor: 6.6, copa: 7,
        deco: 8, decoAlta: 9, camino: 9.2, casa: 9.4, puerta: 9.6, suelo: 9.8, sombraObj: 19, obj: 20, frenteObj: 21, volando: 22, cortina: 23, mariposa: 25, hoja: 26, mota: 27,
        frente: 30, guirnalda: 40, medalla: 41, fx: 45, texto: 46, luz: 50 };
    var C = { oro: 0xffd43b, rosa: 0xff8fab, violeta: 0xb197fc, cian: 0x66d9e8, blanco: 0xffffff, calido: 0xfff3bf };
    var FIESTA = [0xff6b6b, 0xfcc419, 0x51cf66, 0x339af0, 0xcc5de8, 0xff922b];
    var COL_CASA = { roja: 0xfa5252, azul: 0x339af0, amarilla: 0xfcc419, morada: 0x9775fa };
    var cb = {};
    var S = { cfg: null, juego: {} };
    var juego = null, escena = null, el = null, espera = null;

    function emitir(n, d) { if (cb[n]) { try { cb[n](d); } catch (e) { console.error("[Parque] evento " + n, e); } } }
    function sonar(n, a) { var s = global.SonidosParque; if (s && typeof s[n] === "function") { try { s[n](a); } catch (e) { /* sin audio */ } } }
    function vozDe(id) { var c = (S.juego.catalogo || {})[id] || {}; sonar("voz", c.sonido || "saltito"); }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function azar(a, b) { return a + Math.random() * (b - a); }
    function dist(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
    function bez(a, c, b, t) { var u = 1 - t; return u * u * a + 2 * u * t * c + t * t * b; }

    class Escena extends Phaser.Scene {
        constructor() { super({ key: "parque" }); }

        create() {
            escena = this;
            var self = this;
            G.claves().forEach(function (k) { if (!self.textures.exists(k)) self.textures.addCanvas(k, G.lienzo(k)); });
            this.t = 0; this.viento = 0; this.luz = 0; this.entradaOn = false; this.ayudaAuto = true; this.tQuieto = 0; this.ocupado = false;
            this.fase = "nada"; this.pausado = false; this.ultimoToque = 0; this.act = "hoja"; this.modo = null; this.sel = null; this.agarre = null;
            this.armarParque(); this.armarDecorados(); this.armarObjetos(); this.armarGuirnalda(); this.armarEmisores(); this.armarMano(); this.armarPuntos();
            this.input.on("pointerdown", function (p) { self.bajar(p.x, p.y); });
            this.input.on("pointermove", function (p) { self.mover(p.x, p.y, p.isDown); });
            this.input.on("pointerup", function (p) { self.subir(p.x, p.y); });
            this.input.on("pointerupoutside", function (p) { self.subir(p.x, p.y); });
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
        anim(ms, fn, ease) {
            var self = this;
            return new Promise(function (res) {
                var hecho = false, tw = null;
                var fin = function () { if (!hecho) { hecho = true; if (tw) { try { tw.stop(); } catch (e) { /* ya terminó */ } } fn(1); res(); } };
                tw = self.tweens.addCounter({ from: 0, to: 1, duration: ms, ease: ease || "Linear", onUpdate: function (t) { if (!hecho) fn(t.getValue()); }, onComplete: fin });
                setTimeout(fin, ms + 900);
            });
        }
        chis(n, x, y, c) { var e = this.em && this.em[n]; if (e && e.explode) { try { e.explode(c || 8, x, y); } catch (err) { /* sin partículas */ } } }
        onda(x, y, col, esc, ms, prof) {
            var o = this.img("aro", x, y).setTint(col || C.oro).setBlendMode(Phaser.BlendModes.ADD).setScale(0.2).setAlpha(0.9).setDepth(prof || PRO.fx);
            this.tw({ targets: o, scale: esc || 1.8, alpha: 0, duration: ms || 700, ease: "Sine.easeOut" }).then(function () { o.destroy(); });
        }
        luzPulso(a, col) { this.velo.setTint(col || 0xfff0b3); this.tweens.killTweensOf(this.velo); this.velo.setAlpha(0); this.tw({ targets: this.velo, alpha: a || 0.2, duration: 260, yoyo: true, hold: 300 }); }
        florGolpe(x, r) { this.flores.forEach(function (f) { if (Math.abs(f.x - x) < r) f.golpe = 1; }); }
        aparecer(s, a) { if (!s) return; s.setVisible(true).setAlpha(0); this.tw({ targets: s, alpha: a == null ? 1 : a, duration: 450 }); }

        // ---------------------------------------------------------------- parque (capas comunes)
        armarParque() {
            var self = this, B = Phaser.BlendModes;
            void PRO.lejos;
            // un fondo completo por rincón (cielo, lejanía y suelo); solo uno se ve y se cambia con un fundido
            this.fondos = {};
            ["hoja", "arbusto", "casitas", "danza"].forEach(function (k) { self.fondos[k] = self.img("fondo_" + k, W / 2, H / 2).setDepth(PRO.cielo).setVisible(k === "hoja"); });
            this.fondoAct = "hoja";
            this.rayos = this.img("rayos", 1240, 210).setDepth(PRO.rayos).setAlpha(0.9);
            this.sol = this.img("sol", 1240, 210).setDepth(PRO.sol);
            this.nubes = [];
            [[200, 110, 0.9, 9], [700, 70, 0.7, 6], [1050, 200, 0.6, 12], [1500, 120, 0.8, 8]].forEach(function (n) {
                self.nubes.push({ im: self.img("nube", n[0], n[1]).setDepth(PRO.nube).setScale(n[2]), x: n[0], y: n[1], v: n[3] });
            });
            this.arboles = [];
            [[130, 610, 1, "copa", 0], [1480, 600, 0.92, "copa2", 2.1]].forEach(function (a) {
                self.img("tronco", a[0], a[1]).setOrigin(0.5, 1).setDepth(PRO.tronco).setScale(a[2]);
                var copa = self.img(a[3], a[0], a[1] - 400 * a[2]).setOrigin(0.5, 0.86).setDepth(PRO.copa).setScale(a[2]);
                self.arboles.push({ copa: copa, f: a[4], x: a[0], y: a[1] - 300 * a[2] });
            });
            this.arbustos = [];
            [[330, 604, 0.9], [1262, 612, 0.8], [40, 735, 1.05], [1590, 700, 0.9]].forEach(function (p, i) {
                self.arbustos.push({ im: self.img("arbusto", p[0], p[1]).setOrigin(0.5, 1).setDepth(PRO.arbusto).setScale(p[2]), s: p[2], f: i * 1.3, golpe: 0 });
            });
            this.flores = [];
            var cl = ["flor_roja", "flor_amarilla", "flor_morada", "flor_blanca"];
            [[200, 660, 1], [255, 700, 0.9], [168, 742, 1.1], [300, 760, 1], [240, 610, 0.75], [1330, 668, 1], [1395, 720, 1.1], [1440, 650, 0.85], [1300, 760, 0.95],
             [1520, 760, 1.1], [430, 590, 0.7], [1180, 640, 0.75]].forEach(function (p, i) {
                self.flores.push({ im: self.img(cl[i % 4], p[0], p[1]).setOrigin(0.5, 1).setDepth(PRO.flor).setScale(p[2]), x: p[0], y: p[1], f: i * 0.9, golpe: 0 });
            });
            this.mariposas = [];
            [[400, 420, "mariposa_a"], [1180, 380, "mariposa_b"], [760, 250, "mariposa_a"], [1420, 520, "mariposa_b"]].forEach(function (m, i) {
                self.mariposas.push({ im: self.img(m[2], m[0], m[1]).setDepth(PRO.mariposa).setScale(0.75), cx: m[0], cy: m[1], f: i * 1.7, huye: 0, hx: 0, hy: 0, x: m[0], y: m[1] });
            });
            this.pajaros = [];
            for (var b = 0; b < 2; b++) this.pajaros.push({ im: this.img("pajaro", -100, 0).setDepth(PRO.pajaro).setScale(0.8).setVisible(false), x: -100, y: 0, v: 0, espera: azar(2, 7) + b * 5, f: b });
            this.hojas = [];
            for (var h = 0; h < 24; h++) this.hojas.push({ im: this.img("hoja", -50, -50).setDepth(PRO.hoja).setVisible(false), activa: false });
            this.tHoja = 0;
            this.motas = [];
            for (var m = 0; m < 20; m++) this.motas.push({ im: this.img("mota", azar(0, W), azar(300, 860)).setDepth(PRO.mota).setBlendMode(B.ADD).setTint(m % 2 ? C.calido : C.blanco).setScale(azar(0.4, 0.9)), v: azar(8, 22), f: azar(0, 6), x0: 0 });
            this.motas.forEach(function (mo) { mo.x0 = mo.im.x; });
            this.img("primer_plano", W / 2, H).setOrigin(0.5, 1).setDepth(PRO.frente);
            this.velo = this.img("blanco", W / 2, H / 2).setScale(W / 4, H / 4).setTint(0xfff0b3).setBlendMode(B.ADD).setAlpha(0).setDepth(PRO.luz);
            this.rastro = this.add.graphics().setDepth(PRO.cortina + 0.5);
            this.cintaG = this.add.graphics().setDepth(PRO.volando + 1);
        }
        /** Suelta n hojitas de una copa (el árbol reacciona). */
        soltarHojas(n, x, y, ancho) {
            var self = this;
            for (var k = 0; k < n; k++) {
                var libre = this.hojas.filter(function (h) { return !h.activa; })[0];
                if (!libre) return;
                Object.assign(libre, { activa: true, x: x + azar(-ancho, ancho), y: y + azar(-80, 60), vy: azar(50, 90), f: azar(0, 6), g: azar(0.7, 1.2) });
                libre.im.setVisible(true).setScale(libre.g).setTint([0xffffff, 0xffd43b, 0xffa94d][k % 3]);
            }
            void self;
        }

        // ---------------------------------------------------------------- decorados de los cuatro rincones
        armarDecorados() {
            var self = this, B = Phaser.BlendModes;
            this.deco = { hoja: [], arbusto: [], casitas: [], danza: [] };
            // 1) el gran árbol, la banca, la cesta de juguetes, hongos, pájaros posados
            this.troncoG = this.img("tronco", ARBOL.x, ARBOL.y).setOrigin(0.5, 1).setDepth(PRO.deco).setScale(1.15, 1.05);
            this.copaG = this.img("copa", ARBOL.x, ARBOL.y - 430).setOrigin(0.5, 0.8).setDepth(PRO.decoAlta).setScale(1.3);
            this.sombraArbol = this.img("sombra", ARBOL.x, ARBOL.y + 30).setDepth(PRO.deco - 0.1).setScale(3.2, 1.6).setAlpha(0.6);
            this.banca = this.img("banca", 420, 590).setOrigin(0.5, 1).setDepth(PRO.deco).setScale(0.7);
            this.cestaJ = this.img("cesta", 1200, 600).setOrigin(0.5, 1).setDepth(PRO.deco).setScale(0.62);
            this.hongos = [[700, 566, 0.8], [905, 570, 0.7], [660, 580, 0.55]].map(function (h) { return self.img("hongo", h[0], h[1]).setOrigin(0.5, 1).setDepth(PRO.deco + 0.1).setScale(h[2]); });
            this.posados = [[690, 300], [930, 270]].map(function (p, i) { return { im: self.img("pajaro", p[0], p[1]).setDepth(PRO.decoAlta + 0.1).setScale(0.9).setFlipX(i === 1), x: p[0], y: p[1], f: i * 2, salto: 0 }; });
            this.hojaG = this.img("hoja_verde_roble", 800, -300).setDepth(PRO.volando).setScale(0.7).setVisible(false);
            this.hojaSombra = this.img("sombra", 800, 700).setDepth(PRO.sombraObj).setScale(1.5, 1.3).setAlpha(0).setVisible(false);
            this.barra = this.img("blanco", 800, TARJ_Y + 4).setDepth(PRO.suelo).setTint(0x7048e8).setScale(170, 46).setAlpha(0).setVisible(false);
            this.tarjetas = [0, 1, 2, 3].map(function () {
                var bg = self.img("tarjeta", 0, 1000).setDepth(PRO.obj - 0.5).setScale(0.74).setVisible(false);
                var im = self.img("punto", 0, 1000).setDepth(PRO.obj).setScale(0.56).setVisible(false);
                return { bg: bg, im: im, id: null, x: 0, y: 1000, ly: 0, lx: 0, rot: 0, toca: false, haloA: 0 };
            });
            this.deco.hoja = [this.troncoG, this.copaG, this.sombraArbol, this.banca, this.cestaJ].concat(this.hongos, this.posados.map(function (p) { return p.im; }));
            // 2) arbusto mágico grande, manta de rombos, arbustitos de opciones, flores grandes
            this.arbustoM = { im: this.img("arbusto_magico", 800, 500).setOrigin(0.5, 1).setDepth(PRO.deco).setScale(0.95), golpe: 0 };
            this.arbustoLuz = this.img("resplandor", 800, 400).setDepth(PRO.deco + 0.1).setBlendMode(B.ADD).setTint(0xe5dbff).setScale(2.6, 1.6).setAlpha(0);
            this.laterales = [[420, 600, 0.9], [1180, 600, 0.9]].map(function (p) { return self.img("arbustito", p[0], p[1]).setOrigin(0.5, 1).setDepth(PRO.deco).setScale(p[2]); });
            this.mantaR = this.img("manta_rombos", MANTA.x, MANTA.y).setOrigin(0.5, 0).setDepth(PRO.suelo - 0.3).setScale(0.86, 0.86);
            this.cestaA = this.img("cesta", 1290, 640).setOrigin(0.5, 1).setDepth(PRO.deco + 0.2).setScale(0.55);
            this.nubeM = [0, 1, 2, 3, 4, 5].map(function () { return self.img("resplandor", 800, 560).setDepth(PRO.volando + 0.5).setTint(0xf3f0ff).setAlpha(0).setVisible(false); });
            this.arbustitos = [0, 1, 2].map(function (k) {
                return { im: self.img("arbustito", ARBUSTITO_X[k], ARBUSTITO_Y).setOrigin(0.5, 1).setDepth(PRO.frenteObj).setScale(0.86).setVisible(false), x: ARBUSTITO_X[k], id: null, lx: 0, golpe: 0, flor: null };
            });
            this.huecos = [0, 1, 2, 3].map(function () { return self.img("aro", 0, 0).setDepth(PRO.suelo).setTint(0xb197fc).setScale(1.2, 0.55).setAlpha(0).setVisible(false); });
            this.deco.arbusto = [this.arbustoM.im, this.arbustoLuz, this.mantaR, this.cestaA].concat(this.laterales);
            // 3) la villa: casitas con puertas, plaza con fuente, buzón; los caminitos se dibujan por desafío
            this.caminosG = this.add.graphics().setDepth(PRO.camino);
            this.plaza = this.img("plaza", PLAZA.x, PLAZA.y).setDepth(PRO.camino + 0.05).setScale(1.02, 0.9);
            this.fuente = this.img("fuente", PLAZA.x, PLAZA.y - 50).setDepth(PRO.camino + 0.1).setScale(0.62);
            this.buzon = this.img("buzon", 1430, 640).setOrigin(0.5, 1).setDepth(PRO.deco + 0.2).setScale(0.8);
            this.casas = [0, 1, 2, 3].map(function () {
                var luz = self.img("resplandor", 0, 0).setDepth(PRO.casa + 0.05).setBlendMode(B.ADD).setTint(0xfff3bf).setScale(1.5).setAlpha(0).setVisible(false);
                var im = self.img("casa_roja", 0, CASA_Y).setOrigin(0.5, 1).setDepth(PRO.casa).setScale(ESC_CASA).setVisible(false);
                var puerta = self.img("puerta", 0, 0).setOrigin(0, 1).setDepth(PRO.puerta).setScale(ESC_CASA).setVisible(false);
                return { im: im, puerta: puerta, luz: luz, color: null, x: 0, abre: 0, golpe: 0, dy: 0 };
            });
            this.deco.casitas = [this.plaza, this.fuente, this.buzon];
            // 4) escenario de la danza: arco de flores, tambores, tarimas, cortina, flores de espera, notas
            this.arcoFlores = [];
            for (var a = 0; a < 11; a++) {
                var ang = Math.PI + (a / 10) * Math.PI, fx = 800 + Math.cos(ang) * 420, fy = 470 + Math.sin(ang) * 230;
                this.arcoFlores.push({ im: this.img(["flor_roja", "flor_amarilla", "flor_morada", "flor_blanca"][a % 4], fx, fy).setDepth(PRO.deco + 0.2).setScale(1.2), x: fx, y: fy, brillo: 0, luz: this.img("resplandor", fx, fy - 30).setDepth(PRO.deco + 0.25).setBlendMode(B.ADD).setTint(FIESTA[a % FIESTA.length]).setScale(0.5).setAlpha(0) });
            }
            this.tamboresD = [[360, 700], [1240, 700]].map(function (p) { return self.img("obj_tambor", p[0], p[1]).setDepth(PRO.deco + 0.3).setScale(0.5); });
            this.tarimas = [0, 1, 2].map(function () {
                var luz = self.img("resplandor", 0, TARIMA_Y - 10).setDepth(PRO.suelo - 0.02).setBlendMode(B.ADD).setTint(0xfff3bf).setScale(1.3, 0.6).setAlpha(0).setVisible(false);
                var im = self.img("tarima", 0, TARIMA_Y).setDepth(PRO.suelo - 0.1).setScale(0.85).setVisible(false);
                var pts = [0, 1, 2].map(function () { return self.img("ficha", 0, TARIMA_Y).setDepth(PRO.suelo - 0.05).setScale(0.8).setVisible(false); });
                return { im: im, luz: luz, pts: pts, x: 0, lleno: null, sobre: 0 };
            });
            this.floresPad = [0, 1, 2].map(function () { return self.img("flor_pad", 0, FLORES_Y + 40).setDepth(PRO.suelo).setScale(0.78).setVisible(false); });
            this.cortI = this.img("cortina", 0, 150).setOrigin(1, 0).setDepth(PRO.cortina).setVisible(false);
            this.cortD = this.img("cortina", 0, 150).setOrigin(1, 0).setDepth(PRO.cortina).setFlipX(true).setVisible(false);
            this.cortK = 0;
            this.flechaTurno = this.img("flecha", 0, 0).setDepth(PRO.volando + 0.5).setScale(0.75).setVisible(false);
            this.focoLuz = this.img("resplandor", FOCO.x, FOCO.y).setDepth(PRO.deco + 0.4).setBlendMode(B.ADD).setTint(0xfff3bf).setScale(2.2).setAlpha(0).setVisible(false);
            this.deco.danza = [this.focoLuz].concat(this.arcoFlores.map(function (f) { return f.im; }), this.arcoFlores.map(function (f) { return f.luz; }), this.tamboresD);
            ["hoja", "arbusto", "casitas", "danza"].forEach(function (k) { self.deco[k].forEach(function (s) { s.setVisible(false); }); });
        }

        /** Cambia el rincón del parque (los demás se apagan). act = hoja | arbusto | casitas | danza | final. */
        decorado(act) {
            var self = this;
            this.act = act;
            this.modo = null; this.soltarSel();
            this.cambiarFondo(act === "final" ? "casitas" : act);
            this.luzPulso(0.18, 0xfff0b3);
            this.chis("petalos", 800, 300, 20);
            ["hoja", "arbusto", "casitas", "danza"].forEach(function (k) { self.deco[k].forEach(function (s) { self.tweens.killTweensOf(s); s.setVisible(false); }); });
            this.ocultarPiezas();
            if (this.deco[act]) this.deco[act].forEach(function (s) { self.aparecer(s, s === self.sombraArbol ? 0.6 : (s === self.arbustoLuz || s === self.focoLuz || s.blendMode === Phaser.BlendModes.ADD ? 0 : 1)); });
            if (act === "hoja") {
                // decoraciones al azar: la banca o la cesta cambian de lado y algún hongo no sale
                var izq = Math.random() < 0.5;
                this.banca.setPosition(izq ? 420 : 1190, 590); this.cestaJ.setPosition(izq ? 1200 : 420, 600);
                this.hongos.forEach(function (h) { if (Math.random() < 0.3) h.setVisible(false); });
            }
            if (act === "arbusto") { var lado = Math.random() < 0.5; this.cestaA.setPosition(lado ? 1290 : 310, 640); }
            if (act === "danza") { this.cortK = 0; this.colocarCortina(); }
        }
        /** Fundido al fondo del rincón; en el teatro de la danza es de noche (sin astro, nubes oscuras, luciérnagas). */
        cambiarFondo(k) {
            var self = this, nuevo = this.fondos[k], viejo = this.fondos[this.fondoAct];
            if (!nuevo) return;
            var noche = k === "danza";
            this.sol.setVisible(!noche); this.rayos.setVisible(!noche);
            this.nubes.forEach(function (n) { n.im.setTint(noche ? 0x8f7fd6 : 0xffffff).setAlpha(noche ? 0.55 : 1); });
            this.motas.forEach(function (m, i) { m.im.setTint(noche ? (i % 2 ? 0xfff3bf : 0xc0eb75) : (i % 2 ? C.calido : C.blanco)).setScale(noche ? azar(0.7, 1.3) : azar(0.4, 0.9)); });
            this.pajaros.forEach(function (p) { if (noche) p.im.setVisible(false); p.espera = noche ? 1e9 : azar(2, 8); });
            if (k === this.fondoAct) { nuevo.setVisible(true).setAlpha(1); return; }
            nuevo.setVisible(true).setAlpha(0).setDepth(PRO.cielo + 0.01);
            this.fondoAct = k;
            this.tw({ targets: nuevo, alpha: 1, duration: 700 }).then(function () { if (viejo && viejo !== self.fondos[self.fondoAct]) viejo.setVisible(false); nuevo.setDepth(PRO.cielo); });
        }
        /** Esconde lo que se arma por desafío (tarjetas, arbustitos, casitas, tarimas, cortina…). */
        ocultarPiezas() {
            this.sigTarima = -1;
            if (this.flechaTurno) this.flechaTurno.setVisible(false);
            var self = this;
            this.tarjetas.forEach(function (t) { t.bg.setVisible(false); t.im.setVisible(false); t.toca = false; t.id = null; });
            this.barra.setVisible(false);
            this.hojaG.setVisible(false); this.hojaSombra.setVisible(false);
            this.arbustitos.forEach(function (a) { a.im.setVisible(false); a.id = null; if (a.flor) { a.flor.destroy(); a.flor = null; } });
            this.huecos.forEach(function (h) { h.setVisible(false); });
            this.nubeM.forEach(function (n) { n.setVisible(false); });
            this.casas.forEach(function (c) { [c.im, c.puerta, c.luz].forEach(function (s) { self.tweens.killTweensOf(s); s.setVisible(false); }); c.color = null; });
            this.caminosG.clear(); this.caminos = [];
            this.tarimas.forEach(function (t) { [t.im, t.luz].concat(t.pts).forEach(function (s) { s.setVisible(false); }); t.lleno = null; });
            this.floresPad.forEach(function (f) { f.setVisible(false); });
            this.cortI.setVisible(false); this.cortD.setVisible(false);
            this.cintaG.clear(); this.cinta = null;
        }
        origenInsignia(i) {
            if (i === 0) return { x: ARBOL.x, y: 300 };
            if (i === 1) return { x: 800, y: 380 };
            if (i === 2) { var c = this.casas.filter(function (k) { return k.color; }); var m = c[Math.floor(c.length / 2)] || { x: 800 }; return { x: m.x + 50, y: CASA_Y - 250 }; }
            var t = this.tarimas.filter(function (k) { return k.im.visible; }); var u = t[t.length - 1] || { x: 800 }; return { x: u.x, y: TARIMA_Y - 60 };
        }

        // ---------------------------------------------------------------- juguetes
        armarObjetos() {
            var self = this;
            this.obj = {};
            G.claves().filter(function (k) { return k.indexOf("obj_") === 0; }).map(function (k) { return k.slice(4); }).forEach(function (id) {
                var o = { id: id, x: -300, y: -300, esc: ESC_FILA, rot: 0, alpha: 1, flip: 1, ly: 0, lx: 0, f: Math.random() * 6, estado: "oculto", toca: false, suelo: null, haloA: 0, casa: -1, slot: -1, tint: null };
                o.sombra = self.img("sombra", 0, 0).setDepth(PRO.sombraObj).setVisible(false);
                o.halo = self.img("halo", 0, 0).setDepth(PRO.obj - 0.2).setBlendMode(Phaser.BlendModes.ADD).setTint(C.calido).setAlpha(0).setVisible(false);
                o.im = self.img("obj_" + id, 0, 0).setDepth(PRO.obj).setVisible(false);
                self.obj[id] = o;
            });
        }
        reiniciarObjetos() {
            var self = this;
            this.sel = null; this.agarre = null;
            Object.keys(this.obj).forEach(function (id) {
                var o = self.obj[id]; self.tweens.killTweensOf(o);
                Object.assign(o, { estado: "oculto", ly: 0, lx: 0, rot: 0, alpha: 1, flip: 1, haloA: 0, esc: ESC_FILA, toca: false, suelo: null, casa: -1, slot: -1 });
                o.halo.setTint(C.calido); o.im.setDepth(PRO.obj).clearTint();
            });
        }
        /** Estados quietos: el objeto respira; los demás los mueve la animación. */
        colocarObjetos() {
            var self = this;
            Object.keys(this.obj).forEach(function (id) {
                var o = self.obj[id];
                if (o.estado === "oculto" || o.estado === "tapado" || o.estado === "casa") { o.im.setVisible(false); o.sombra.setVisible(false); o.halo.setVisible(false); return; }
                var quieto = o.estado === "quieto" || o.estado === "asoma" || o.estado === "flor" || o.estado === "tarima" || o.estado === "plaza";
                var bob = quieto ? Math.sin(self.t * 2.2 + o.f) * 3 : 0;
                var y = o.y + o.ly + bob, x = o.x + o.lx;
                o.im.setVisible(o.alpha > 0.01).setAlpha(o.alpha).setPosition(x, y).setScale(o.esc * o.flip, o.esc * (quieto ? 1 + Math.sin(self.t * 2.2 + o.f) * 0.012 : 1)).setRotation(o.rot);
                o.sombra.setVisible(o.suelo != null && o.alpha > 0.1);
                if (o.suelo != null) { var lev = Math.min(0.9, Math.max(0, o.suelo - 70 * o.esc / 0.8 - o.y - o.ly) / 160); o.sombra.setPosition(o.x + o.lx, o.suelo).setScale(o.esc / 0.8 * 0.95 * (1 - lev * 0.5), o.esc / 0.8 * 0.8 * (1 - lev * 0.5)).setAlpha(0.8 * o.alpha * (1 - lev)); }
                o.halo.setVisible(o.haloA > 0.01).setPosition(x, y).setAlpha(o.haloA).setScale(o.esc * 1.25 + Math.sin(self.t * 6) * 0.03);
            });
            this.tarjetas.forEach(function (t) {
                if (!t.bg.visible) return;
                t.bg.setPosition(t.x + t.lx, t.y + t.ly).setRotation(t.rot);
                t.im.setPosition(t.x + t.lx, t.y + t.ly - 4).setRotation(t.rot);
            });
        }
        mostrarObj(id, x, y, esc, estado, suelo) {
            var o = this.obj[id];
            if (!o) return null;
            this.tweens.killTweensOf(o);
            Object.assign(o, { x: x, y: y, esc: esc, estado: estado || "quieto", alpha: 1, ly: 0, lx: 0, rot: 0, flip: 1, haloA: 0, suelo: suelo == null ? null : suelo });
            o.im.setDepth(PRO.obj).clearTint();
            return o;
        }

        // ---------------------------------------------------------------- guirnalda, emisores y puntitos
        armarGuirnalda() {
            var g = G.GUIRNALDA;
            this.guirnalda = this.img("guirnalda", g.x, g.y).setOrigin(0, 0).setDepth(PRO.guirnalda);
            this.medallas = [null, null, null, null];
        }
        armarEmisores() {
            var self = this, B = Phaser.BlendModes;
            try {
                var em = function (tex, tint, cfg) {
                    return self.add.particles(0, 0, self.textures.exists(tex) ? tex : "punto", Object.assign({ emitting: false, lifespan: { min: 500, max: 1100 }, speed: { min: 70, max: 260 }, angle: { min: 0, max: 360 }, scale: { start: 0.8, end: 0 }, alpha: { start: 1, end: 0 }, blendMode: B.ADD, gravityY: 80, tint: tint }, cfg || {})).setDepth(PRO.fx);
                };
                this.em = {
                    oro: em("chispa", [0xffd43b, 0xfff3bf, 0xffffff]),
                    blanco: em("chispa", 0xffffff, { speed: { min: 30, max: 140 }, scale: { start: 0.55, end: 0 } }),
                    magia: em("chispa", [0xb197fc, 0xe599f7, 0x91a7ff, 0xffffff], { speed: { min: 60, max: 240 }, gravityY: -40, lifespan: { min: 700, max: 1400 } }),
                    estrellas: em("estrella", FIESTA, { speed: { min: 120, max: 380 }, scale: { start: 0.8, end: 0.1 }, gravityY: 260, lifespan: { min: 900, max: 1600 }, rotate: { min: 0, max: 360 } }),
                    confeti: em("confeti", FIESTA, { blendMode: B.NORMAL, speed: { min: 200, max: 520 }, angle: { min: 200, max: 340 }, scale: { start: 1.1, end: 0.8 }, alpha: { start: 1, end: 0.2 }, gravityY: 520, lifespan: { min: 1600, max: 2600 }, rotate: { min: 0, max: 720 } }),
                    petalos: em("petalo", [0xffc9de, 0xffffff, 0xfff3bf, 0xd0bfff], { blendMode: B.NORMAL, speed: { min: 60, max: 220 }, scale: { start: 0.9, end: 0.6 }, alpha: { start: 1, end: 0 }, gravityY: 90, lifespan: { min: 1400, max: 2400 }, rotate: { min: 0, max: 360 } }),
                    hojitas: em("hoja", [0xffffff, 0xd8f5a2, 0xffd43b], { blendMode: B.NORMAL, speed: { min: 120, max: 360 }, scale: { start: 1.1, end: 0.8 }, alpha: { start: 1, end: 0 }, gravityY: 120, lifespan: { min: 1200, max: 2000 }, rotate: { min: 0, max: 720 } }),
                    polvo: em("mota", 0xfff4e0, { blendMode: B.NORMAL, speed: { min: 40, max: 160 }, angle: { min: 180, max: 360 }, scale: { start: 1.4, end: 0.3 }, alpha: { start: 0.8, end: 0 }, gravityY: 60, lifespan: { min: 500, max: 900 } }),
                    nube: em("resplandor", [0xe5dbff, 0xffffff], { blendMode: B.NORMAL, speed: { min: 20, max: 110 }, scale: { start: 0.25, end: 0.55 }, alpha: { start: 0.8, end: 0 }, gravityY: -30, lifespan: { min: 600, max: 1100 } })
                };
            } catch (e) { this.em = {}; }
        }
        armarPuntos() {
            var self = this;
            this.puntos = G.RANURAS.map(function (r) {
                return [0, 1, 2, 3].map(function (k) { return self.img("punto", r.x + (k - 1.5) * 20, r.y + 64).setDepth(PRO.medalla + 2).setTint(0x9775fa).setScale(0.32).setAlpha(0.6); });
            });
        }
        puntosDesafio(act, k, animar) {
            var self = this, fila = this.puntos && this.puntos[act];
            if (!fila) return;
            fila.forEach(function (p, j) {
                var on = j < k;
                p.setTint(on ? 0xffd43b : 0x9775fa).setAlpha(on ? 1 : 0.6);
                if (on && animar && j === k - 1) { p.setScale(0.1); self.tw({ targets: p, scale: 0.42, duration: 300, ease: "Back.easeOut" }); self.chis("oro", p.x, p.y, 6); sonar("pop"); }
                else p.setScale(on ? 0.42 : 0.32);
            });
        }

        // ---------------------------------------------------------------- entrada del niño
        hitObjeto(x, y, filtro) {
            var self = this, mejor = null, dm = 1e9;
            Object.keys(this.obj).forEach(function (id) {
                var o = self.obj[id];
                if (!o.toca || o.estado === "oculto" || (filtro && !filtro(o))) return;
                var d = dist(x, y, o.x, o.y + o.ly);
                if (d < HIT * (o.esc / 0.8) * 1.1 && d < dm) { dm = d; mejor = o; }
            });
            return mejor;
        }
        hitTarjeta(x, y) { return this.tarjetas.filter(function (t) { return t.toca && Math.abs(x - t.x) < 82 && Math.abs(y - t.y) < 82; })[0] || null; }
        hitArbustito(x, y) { return this.arbustitos.filter(function (a) { return a.id && a.im.visible && Math.abs(x - a.x) < 120 && y > ASOMA_Y - 80 && y < ARBUSTITO_Y; })[0] || null; }
        hitCasa(x, y) { return this.casas.filter(function (c) { return c.color && Math.abs(x - c.x) < 130 && y > CASA_Y - 280 && y < CASA_Y + 20; })[0] || null; }

        bajar(x, y) {
            this.tQuieto = 0;
            if (this.pausado) return;
            var activo = this.entradaOn && !this.ocupado && this.fase === "elegir";
            if (activo && this.modo === "tarjeta") { var t = this.hitTarjeta(x, y); if (t) { this.elegirTarjeta(t); return; } }
            if (activo && this.modo === "sacudir") { var a = this.hitArbustito(x, y); if (a) { this.agarre = { tipo: "sacudir", a: a, x0: x, ult: x, dir: 0, giros: 0, t0: Date.now(), mov: 0 }; return; } }
            if (activo && this.modo === "camino") {
                var o = this.hitObjeto(x, y, function (q) { return q.estado === "plaza"; });
                if (o) { this.agarre = { tipo: "camino", o: o, x0: x, y0: y, mov: false }; o.estado = "arrastrado"; o.im.setDepth(PRO.volando); o.haloA = 0.8; this.tweens.killTweensOf(o); return; }
                var c = this.sel && this.hitCasa(x, y);
                if (c) { var s0 = this.sel; this.soltarSel(); this.llevarPorCamino(s0, this.casas.indexOf(c)); return; }
            }
            if (activo && this.modo === "cinta") { this.cinta = { pts: [{ x: x, y: y }], roto: false }; this.cintaToca(x, y); return; }
            this.reaccionar(x, y);
        }
        mover(x, y, abajo) {
            var c = this.game && this.game.canvas;
            if (!c) return;
            var a = this.agarre;
            if (a && a.tipo === "sacudir") {
                var dx = x - a.ult, dir = dx > 0 ? 1 : -1;
                a.mov = Math.max(a.mov, Math.abs(x - a.x0));
                if (Math.abs(dx) > 12) {
                    if (a.dir && dir !== a.dir && Math.abs(x - a.x0) > 0) { a.giros++; sonar("sacudir"); this.chis("hojitas", a.a.x, ARBUSTITO_Y - 90, 4); }
                    a.dir = dir; a.ult = x;
                }
                a.a.lx = Math.max(-40, Math.min(40, x - a.x0)) * 0.6;
                if (a.giros >= 2 && a.mov >= 40) { this.agarre = null; this.pedirSacudido(a.a); }
                return;
            }
            if (a && a.tipo === "camino") {
                if (!a.mov && dist(x, y, a.x0, a.y0) > 14) { a.mov = true; this.soltarSel(); sonar("elegir"); }
                if (a.mov) {
                    var p = this.proyectarCamino(x, y);
                    a.o.x = p.x; a.o.y = p.y; a.o.ly = 0; a.o.suelo = p.y + 62;
                    a.camino = p.k; a.u = p.u;
                    this.caminoLuz = p.k >= 0 && p.u > 0.08 ? { k: p.k, u: p.u } : null;
                    if (p.k >= 0 && p.u > 0.93) { this.agarre = null; this.caminoLuz = null; this.pedirColocar(a.o, p.k); }
                }
                return;
            }
            if (this.cinta && abajo !== false && !this.cinta.roto) {
                var u = this.cinta.pts[this.cinta.pts.length - 1];
                if (dist(x, y, u.x, u.y) > 6) { this.cinta.pts.push({ x: x, y: y }); if (this.cinta.pts.length > 90) this.cinta.pts.shift(); sonar("cinta"); if (Math.random() < 0.3) this.chis("blanco", x, y, 1); }
                this.cintaToca(x, y);
                return;
            }
            var sobre = this.entradaOn && !this.ocupado && this.fase === "elegir" && (this.modo === "tarjeta" ? !!this.hitTarjeta(x, y) : this.modo === "sacudir" ? !!this.hitArbustito(x, y) : this.modo === "camino" ? !!this.hitObjeto(x, y) : false);
            var cur = sobre ? (this.modo === "camino" ? "grab" : "pointer") : "default";
            if (c.style.cursor !== cur) c.style.cursor = cur;
        }
        subir(x, y) {
            var a = this.agarre;
            this.agarre = null;
            if (this.cinta) { this.soltarCinta(); }
            if (!a) return;
            if (a.tipo === "sacudir") {
                var arb = a.a;
                this.tw({ targets: arb, lx: 0, duration: 200, ease: "Back.easeOut" });
                if (Date.now() - a.t0 >= 1000 && a.mov < 30) { this.pedirSacudido(arb); return; }        // mantener pulsado 1 s
                if (a.giros < 2) { arb.golpe = 1; sonar("sacudir"); emitir("toqueCorto", { id: arb.id }); }
                return;
            }
            if (a.tipo === "camino") {
                var o = a.o;
                this.caminoLuz = null;
                if (!a.mov) {
                    // un toque: queda elegido; el siguiente toque en una casita lo lleva por su caminito
                    o.estado = "plaza"; o.x = o.px; o.y = o.py; o.suelo = PLAZA_Y + 62;
                    if (this.sel === o) { this.soltarSel(); return; }
                    this.soltarSel();
                    this.sel = o; sonar("elegir");
                    this.tw({ targets: o, haloA: 0.9, ly: -22, duration: 180, ease: "Back.easeOut" });
                    this.casas.forEach(function (c) { if (c.color) c.golpe = 0.6; });
                    return;
                }
                this.volverAPlaza(o, false);
            }
        }
        soltarSel() {
            var o = this.sel;
            this.sel = null;
            if (o && o.estado === "plaza") this.tw({ targets: o, haloA: 0, ly: 0, duration: 200 });
        }
        /** El parque reacciona al dedo: chispas y pétalos, la flor o el arbusto cercano se sacude, una mariposa se acerca. */
        reaccionar(x, y) {
            var ahora = Date.now();
            if (ahora - this.ultimoToque < 160) return;
            this.ultimoToque = ahora;
            this.chis("blanco", x, y, 7);
            this.chis("petalos", x, y, 4);
            sonar("toque");
            this.flores.forEach(function (f) { if (dist(x, y, f.x, f.y - 30) < 140) f.golpe = 1; });
            this.arbustos.forEach(function (a) { if (dist(x, y, a.im.x, a.im.y - 60) < 170) a.golpe = 1; });
            if (this.act === "danza") this.arcoFlores.forEach(function (f) { if (dist(x, y, f.x, f.y) < 200) f.brillo = 1; });
            if (this.act === "hoja" && dist(x, y, ARBOL.x, 300) < 300) { this.viento = Math.max(this.viento, 0.5); this.soltarHojas(2, ARBOL.x, 320, 220); }
            if (this.act === "arbusto" && dist(x, y, 800, 400) < 220) this.arbustoM.golpe = 1;
            if (this.act === "casitas") { var c = this.hitCasa(x, y); if (c) { c.golpe = 1; this.chis("estrellas", c.x + 50, CASA_Y - 260, 3); } }
            var cerca = null, dm = 1e9;
            this.mariposas.forEach(function (m) { var d = dist(x, y, m.x, m.y); if (d < dm) { dm = d; cerca = m; } });
            if (cerca && dm < 520) { cerca.hx = (x - cerca.cx) * 0.6; cerca.hy = (y - cerca.cy) * 0.6; cerca.huye = -1.2; }
        }

        // ---------------------------------------------------------------- fiesta, insignias, ayudas
        fiesta(x, y) {
            var self = this;
            this.luzPulso(0.24, 0xfff0b3);
            this.luz = 1;
            this.chis("estrellas", x, y, 22);
            this.chis("oro", x, y, 26);
            [300, 800, 1300].forEach(function (cx, i) { setTimeout(function () { self.chis("confeti", cx, 880, 30); self.chis("petalos", cx, 300, 10); }, i * 140); });
            this.flores.forEach(function (f) { f.golpe = 1; });
            this.arbustos.forEach(function (a) { a.golpe = 1; });
            this.mariposas.forEach(function (b) { b.hx = (x - b.cx) * 0.5; b.hy = (y - 120 - b.cy) * 0.5; b.huye = -1.5; });
            sonar("fiesta");
        }
        async insignia(i) {
            var r = G.RANURAS[i], b = this.origenInsignia(i), self = this;
            if (!r) return;
            // el rincón reacciona al ganar: el árbol suelta hojas, el arbusto florece, las casitas brillan, las flores bailan
            if (i === 0) { this.viento = 1.5; this.soltarHojas(14, ARBOL.x, 300, 260); }
            if (i === 1) { this.arbustoM.golpe = 1.5; this.tw({ targets: this.arbustoLuz, alpha: 0.7, duration: 300, yoyo: true, hold: 600 }); this.chis("petalos", 800, 360, 30); }
            if (i === 2) this.casas.forEach(function (c) { if (c.color) { c.luz.setVisible(true); self.tw({ targets: c.luz, alpha: 0.8, duration: 300, yoyo: true, hold: 700 }); } });
            if (i === 3) this.arcoFlores.forEach(function (f, k) { setTimeout(function () { f.brillo = 1.4; }, k * 60); });
            var md = this.img(MEDALLAS[i] || "medalla", b.x, b.y - 20).setDepth(PRO.medalla + 1).setScale(0);
            var brillo = this.img("resplandor", b.x, b.y - 20).setDepth(PRO.medalla).setBlendMode(Phaser.BlendModes.ADD).setTint(C.oro).setScale(0.2).setAlpha(0.9);
            sonar("medalla");
            this.chis("oro", b.x, b.y - 30, 20);
            await Promise.all([this.tw({ targets: md, scale: 1.25, y: b.y - 150, duration: 520, ease: "Back.easeOut" }), this.tw({ targets: brillo, scale: 1.6, y: b.y - 150, duration: 520 })]);
            var x0 = md.x, y0 = md.y;
            await this.anim(1050, function (t) {
                md.setPosition(bez(x0, (x0 + r.x) / 2, r.x, t), bez(y0, Math.min(y0, r.y) - 160, r.y, t)).setScale(1.25 - t * 0.55).setRotation(Math.sin(t * Math.PI) * 0.5);
                brillo.setPosition(md.x, md.y).setScale(1.6 - t * 0.5);
                if (Math.random() < 0.4) self.chis("oro", md.x, md.y, 1);
            }, "Sine.easeInOut");
            sonar("encaja");
            this.onda(r.x, r.y, C.oro, 1.6, 700, PRO.medalla + 2);
            this.chis("estrellas", r.x, r.y, 14);
            await this.tw({ targets: md, rotation: 0.22, duration: 140, yoyo: true, repeat: 1, ease: "Sine.easeInOut" });
            md.setRotation(0);
            this.tw({ targets: brillo, alpha: 0.35, scale: 0.85, duration: 600 });
            this.medallas[i] = { im: md, brillo: brillo };
            this.mariposas.forEach(function (m, k) { m.hx = (r.x + (k - 1.5) * 70 - m.cx) * 0.9; m.hy = (r.y + 90 - m.cy) * 0.9; m.huye = -2.5; });
        }
        insignias(n) {
            for (var i = 0; i < 4; i++) {
                if (i < n && !this.medallas[i]) {
                    var r = G.RANURAS[i];
                    var br = this.img("resplandor", r.x, r.y).setDepth(PRO.medalla).setBlendMode(Phaser.BlendModes.ADD).setTint(C.oro).setScale(0.85).setAlpha(0.35);
                    this.medallas[i] = { im: this.img(MEDALLAS[i] || "medalla", r.x, r.y).setDepth(PRO.medalla + 1).setScale(0.7), brillo: br };
                }
            }
        }
        /** Siluetas translúcidas en sus sitios ({id, x, y, esc}); `paso` escalona su aparición. */
        async fantasmas(lista, ms, paso, conNota) {
            var self = this, ims = [];
            sonar("ayuda");
            lista.forEach(function (f, k) {
                var im = self.img("obj_" + f.id, f.x, f.y).setDepth(PRO.cortina + 1).setScale(f.esc || 0.7).setAlpha(0).setTint(0xe5dbff);
                ims.push(im);
                self.tw({ targets: im, alpha: 0.65, delay: (paso || 0) * k, duration: 300 });
                setTimeout(function () { self.chis("blanco", f.x, f.y, 6); if (conNota) sonar("nota", k); }, (paso || 0) * k);
            });
            await sleep((paso || 0) * lista.length + (ms || 1500));
            await Promise.all(ims.map(function (im) { return self.tw({ targets: im, alpha: 0, duration: 400 }); }));
            ims.forEach(function (im) { im.destroy(); });
        }
        /** Los objetos visibles se desvanecen y se esconde lo del desafío (entre un desafío y otro). */
        async despejar() {
            var self = this, vis = Object.keys(this.obj).map(function (id) { return self.obj[id]; }).filter(function (o) { return o.estado !== "oculto" && o.estado !== "tapado" && o.estado !== "casa"; });
            this.soltarSel(); this.agarre = null; this.modo = null;
            this.tarjetas.forEach(function (t) { if (t.bg.visible) { self.tw({ targets: t, y: 1060, duration: 400, ease: "Back.easeIn" }); } });
            this.arbustitos.forEach(function (a) { if (a.im.visible) self.tw({ targets: a.im, y: 1060, duration: 400, ease: "Back.easeIn" }); if (a.flor) self.tw({ targets: a.flor, alpha: 0, duration: 380 }); });
            if (this.hojaG.visible) this.tw({ targets: this.hojaG, alpha: 0, duration: 380 });
            vis.forEach(function (o) { o.toca = false; self.chis("blanco", o.x, o.y, 5); });
            var casas = this.casas.filter(function (c) { return c.color; });
            casas.forEach(function (c) { [c.im, c.puerta].forEach(function (s) { self.tw({ targets: s, alpha: 0, duration: 380 }); }); });
            this.tarimas.forEach(function (t) { if (t.im.visible) [t.im].concat(t.pts).forEach(function (s) { self.tw({ targets: s, alpha: 0, duration: 380 }); }); });
            this.floresPad.forEach(function (f) { if (f.visible) self.tw({ targets: f, alpha: 0, duration: 380 }); });
            if (this.caminos && this.caminos.length) this.tw({ targets: this.caminosG, alpha: 0, duration: 380 });
            if (vis.length) await Promise.all(vis.map(function (o) { return self.tw({ targets: o, alpha: 0, esc: o.esc * 0.6, duration: 380 }); }));
            else await sleep(400);
            this.reiniciarObjetos();
            this.ocultarPiezas();
            this.caminosG.setAlpha(1);
            this.hojaG.setAlpha(1);
            this.casas.forEach(function (c) { c.im.setAlpha(1); c.puerta.setAlpha(1); });
            this.tarimas.forEach(function (t) { [t.im].concat(t.pts).forEach(function (s) { s.setAlpha(1); }); });
            this.floresPad.forEach(function (f) { f.setAlpha(1); });
            this.arbustitos.forEach(function (a) { a.im.setY(ARBUSTITO_Y); });
        }
        /** El juguete o el objeto da un saltito y suena (cuando se nombra). */
        async saltito(id) {
            var o = this.obj[id];
            if (!o || o.estado === "oculto") return;
            vozDe(id);
            this.chis("oro", o.x, o.y - 40, 8);
            this.tw({ targets: o, haloA: 0.8, duration: 200, yoyo: true, hold: 500 });
            await this.tw({ targets: o, ly: -34, duration: 220, yoyo: true, ease: "Sine.easeOut" });
            o.ly = 0;
        }
        /** Animación propia de cada juguete (sin tapar su forma): el pato cabecea, el dinosaurio ruge, el tambor se sacude… */
        async gracia(id) {
            var o = this.obj[id], self = this;
            if (!o || o.estado === "oculto") return;
            vozDe(id);
            this.chis("blanco", o.x, o.y - 60, 6);
            var tipo = { pato: "cabeza", dinosaurio: "ruge", tambor: "sacude", pelota: "bota", carro: "rueda", conejo: "bota", tren: "rueda", avion: "vuela", tortuga: "cabeza", guitarra: "sacude", oso: "abraza", muneca: "gira", manzana: "bota", flor: "gira" }[id] || "bota";
            if (tipo === "cabeza") { await this.tw({ targets: o, rot: 0.16, duration: 160, yoyo: true, repeat: 1 }); }
            else if (tipo === "ruge") { await this.tw({ targets: o, esc: o.esc * 1.12, duration: 240, yoyo: true, hold: 260, ease: "Back.easeOut" }); }
            else if (tipo === "sacude") { await this.tw({ targets: o, lx: 8, duration: 60, yoyo: true, repeat: 3 }); o.lx = 0; }
            else if (tipo === "rueda") { await this.tw({ targets: o, lx: 26, duration: 300, yoyo: true, ease: "Sine.easeInOut" }); o.lx = 0; }
            else if (tipo === "vuela") { await this.tw({ targets: o, ly: -40, rot: -0.12, duration: 380, yoyo: true, ease: "Sine.easeInOut" }); }
            else if (tipo === "abraza") { await this.tw({ targets: o, esc: o.esc * 0.9, duration: 200, yoyo: true, repeat: 1 }); }
            else if (tipo === "gira") { await this.anim(600, function (t) { o.flip = Math.cos(t * Math.PI * 2); }, "Sine.easeInOut"); o.flip = 1; }
            else { await this.tw({ targets: o, ly: -30, duration: 200, yoyo: true, repeat: 1, ease: "Sine.easeOut" }); }
            o.ly = 0; o.rot = 0;
            void self;
        }
        /** Pirueta de celebración. */
        async pirueta(o) {
            sonar("pirueta");
            await this.anim(900, function (t) { o.rot = t * Math.PI * 2; o.ly = -Math.sin(t * Math.PI) * 70; }, "Sine.easeInOut");
            o.rot = 0; o.ly = 0;
        }

        // ================================================================ actividad 1: ¿Quién se escondió? (la hoja gigante)
        prepararHoja(s) {
            this.reiniciarObjetos();
            this.modo = "tarjeta";
            var dispo = DISPOS[["recta", "arco", "escalon"][Math.floor(Math.random() * 3)]];
            this.filaPos = s.juguetes.map(function (id, k) { return { x: FILA_X[k] + (Math.random() - 0.5) * 30, y: FILA_Y + dispo[k] }; });
            this.hojaG.setTexture("hoja_" + (s.hoja && s.hoja.color || "verde") + "_" + (s.hoja && s.hoja.forma || "roble"));
        }
        /** Los juguetes llegan saltando al pasto, cada uno a su sitio. */
        async llegarJuguetes(ids) {
            var self = this;
            await Promise.all(ids.map(function (id, k) {
                return sleep(k * 360).then(async function () {
                    var p = self.filaPos[k], o = self.mostrarObj(id, p.x, p.y - 300, ESC_FILA, "volando", p.y + 70);
                    o.alpha = 0;
                    sonar("saltito");
                    await self.anim(560, function (t) { o.alpha = Math.min(1, t * 3); o.y = p.y - 300 * (1 - t * t); }, "Linear");
                    o.estado = "quieto"; sonar("aterriza"); self.chis("polvo", p.x, p.y + 70, 8);
                    await self.tw({ targets: o, esc: ESC_FILA * 0.9, duration: 100, yoyo: true }); o.esc = ESC_FILA;
                });
            }));
        }
        /** La hoja gigante cae girando y meciéndose y tapa del todo al juguete de la posición `pos`. */
        async caerHoja(pos) {
            var self = this, p = this.filaPos[pos], h = this.hojaG, sh = this.hojaSombra, id = null;
            Object.keys(this.obj).forEach(function (k) { var o = self.obj[k]; if (o.estado === "quieto" && Math.abs(o.x - p.x) < 2) id = k; });
            sonar("viento");
            this.viento = 1.2;
            this.soltarHojas(6, ARBOL.x, 300, 260);
            h.setVisible(true).setAlpha(1).setPosition(ARBOL.x, 230).setRotation(0).setScale(0.3).setDepth(PRO.volando);
            sh.setVisible(true).setPosition(p.x, p.y + 70).setAlpha(0);
            var x0 = ARBOL.x, y0 = 230;
            await this.anim(2600, function (t) {
                var balanceo = Math.sin(t * Math.PI * 3) * 140 * (1 - t);
                h.setPosition(x0 + (p.x - x0) * t + balanceo, y0 + (p.y - 6 - y0) * (t * t * 0.4 + t * 0.6)).setRotation(Math.sin(t * Math.PI * 3) * 0.6 * (1 - t) + t * 0.08).setScale(0.3 + 0.42 * Math.min(1, t * 1.4));
                sh.setAlpha(0.7 * t).setScale(1.5 * (0.4 + 0.6 * t), 1.3 * (0.4 + 0.6 * t));
            }, "Sine.easeInOut");
            sonar("pum");
            this.chis("hojitas", p.x, p.y + 60, 10);
            this.chis("polvo", p.x, p.y + 80, 10);
            if (id) { this.obj[id].estado = "tapado"; this.obj[id].toca = false; }
            this.hojaEn = { x: p.x, y: p.y - 6, id: id };
            await this.tw({ targets: h, scaleY: 0.66, duration: 140, yoyo: true });
            h.setScale(0.72);
        }
        /** Barra de madera con las tarjetas (objeto dibujado, sin texto), quietas en su lugar. */
        async mostrarTarjetas(ids) {
            var self = this, xs = TARJ_X[ids.length] || TARJ_X[3];
            this.barra.setVisible(true).setAlpha(0).setScale(ids.length > 3 ? 210 : 170, 46);
            this.tw({ targets: this.barra, alpha: 0.45, duration: 300 });
            await Promise.all(ids.map(function (id, k) {
                var t = self.tarjetas[k];
                Object.assign(t, { id: id, x: xs[k], y: 1060, ly: 0, lx: 0, rot: 0, toca: false });
                t.bg.setVisible(true).setAlpha(1).clearTint(); t.im.setTexture("obj_" + id).setVisible(true).setAlpha(1).setScale(0.56);
                return sleep(k * 150).then(function () { sonar("pop"); return self.tw({ targets: t, y: TARJ_Y, duration: 520, ease: "Back.easeOut" }); }).then(function () { t.toca = true; });
            }));
        }
        async elegirTarjeta(t) {
            this.ocupado = true;
            this.tQuieto = 0;
            sonar("elegir");
            await this.tw({ targets: t, ly: -24, duration: 160, ease: "Back.easeOut" });
            await this.tw({ targets: t, rot: 0.1, duration: 70, yoyo: true, repeat: 1 });
            t.rot = 0;
            emitir("elegido", { id: t.id });
        }
        /** Error: la tarjeta se agita suave y vuelve; la hoja se sacude un poco sin destapar nada. */
        async errorHoja(id) {
            var t = this.tarjetas.filter(function (k) { return k.id === id; })[0], h = this.hojaG;
            sonar("neutro");
            if (t) t.bg.setTint(0xd0ebff);
            this.tw({ targets: h, rotation: h.rotation + 0.06, duration: 90, yoyo: true, repeat: 2 });
            if (t) { await this.tw({ targets: t, lx: 9, duration: 60, yoyo: true, repeat: 3 }); t.lx = 0; await this.tw({ targets: t, ly: 0, duration: 260, ease: "Bounce.easeOut" }); t.bg.clearTint(); }
            this.ocupado = false;
        }
        /** Acierto: una ráfaga se lleva la hoja, el juguete aparece celebrando y el árbol suelta hojas. */
        async aciertoHoja(id) {
            var self = this, h = this.hojaG, e = this.hojaEn || { x: 800, y: FILA_Y }, o = this.obj[id];
            this.fase = "acierto";
            sonar("acierto");
            this.tarjetas.forEach(function (t) { t.toca = false; if (t.id === id) { t.bg.setTint(0xd3f9d8); self.chis("oro", t.x, t.y, 12); } });
            sonar("viento");
            this.viento = 2;
            this.chis("hojitas", e.x, e.y, 24);
            var x0 = h.x, y0 = h.y;
            this.hojaSombra.setVisible(false);
            if (o) { o.estado = "quieto"; o.alpha = 1; o.x = e.x; o.y = e.y + 6; o.esc = ESC_FILA; o.suelo = e.y + 76; }
            var vuelo = this.anim(1300, function (t) { h.setPosition(x0 + t * 900, y0 - t * t * 760 - Math.sin(t * 9) * 20).setRotation(t * 5).setScale(0.72 - t * 0.3); }, "Sine.easeIn");
            await sleep(250);
            if (o) { o.halo.setTint(C.oro); this.tw({ targets: o, haloA: 1, duration: 200 }); vozDe(id); await this.pirueta(o); }
            this.fiesta(e.x, e.y - 40);
            this.soltarHojas(10, ARBOL.x, 300, 260);
            this.posados.forEach(function (p) { p.salto = 1; });
            await vuelo;
            h.setVisible(false);
            if (o) { this.tw({ targets: o, haloA: 0, duration: 500 }); o.halo.setTint(C.calido); }
            await sleep(400);
        }
        /** Ayuda: la hoja se vuelve translúcida y deja ver la silueta gris del juguete (forma sin color). */
        async ayudaHoja() {
            var e = this.hojaEn, h = this.hojaG;
            if (!e || !e.id) return;
            sonar("ayuda");
            var sil = this.img("obj_" + e.id, e.x, e.y + 6).setScale(ESC_FILA).setDepth(PRO.volando - 0.1).setTint(0x495057).setAlpha(0);
            await Promise.all([this.tw({ targets: h, alpha: 0.35, duration: 300 }), this.tw({ targets: sil, alpha: 0.75, duration: 300 })]);
            await sleep(1500);
            await Promise.all([this.tw({ targets: h, alpha: 1, duration: 300 }), this.tw({ targets: sil, alpha: 0, duration: 300 })]);
            sil.destroy();
        }

        // ================================================================ actividad 2: ¡El Arbusto Misterioso!
        prepararArbusto(n) {
            this.reiniciarObjetos();
            this.modo = "sacudir";
            this.nManta = n;
        }
        mantaPos(k) { var xs = MANTA_X[this.nManta] || MANTA_X[3]; return { x: xs[k], y: MANTA_OY }; }
        async ponerEnManta(ids) {
            var self = this;
            await Promise.all(ids.map(function (id, k) {
                return sleep(k * 380).then(async function () {
                    var m = self.mantaPos(k), o = self.mostrarObj(id, m.x, m.y - 260, ESC_MANTA, "volando", m.y + 58);
                    o.alpha = 0; o.slot = k;
                    sonar("pop");
                    await self.anim(520, function (t) { o.alpha = Math.min(1, t * 3); o.y = m.y - 260 * (1 - t * t); }, "Linear");
                    o.estado = "quieto"; sonar("aterriza"); self.chis("polvo", m.x, m.y + 60, 6);
                    await self.tw({ targets: o, esc: ESC_MANTA * 0.9, duration: 90, yoyo: true }); o.esc = ESC_MANTA;
                });
            }));
        }
        objEnSlot(k) { var self = this, r = null; Object.keys(this.obj).forEach(function (id) { var o = self.obj[id]; if (o.slot === k && o.estado === "quieto") r = o; }); return r; }
        /** El arbusto mágico se sacude y suelta una nube de polvo brillante; mientras tapa, el objeto del hueco se va. */
        async nubeArbusto(hueco, ms) {
            var self = this, nubes = this.nubeM, xs = MANTA_X[this.nManta] || MANTA_X[3];
            this.arbustoM.golpe = 1.6;
            sonar("sacudir"); sonar("misterio");
            this.chis("magia", 800, 380, 30);
            this.tw({ targets: this.arbustoLuz, alpha: 0.8, duration: 300, yoyo: true, hold: ms });
            nubes.forEach(function (n, k) { n.setVisible(true).setAlpha(0).setPosition(xs[0] - 120 + k * ((xs[xs.length - 1] - xs[0] + 240) / 5), MANTA_OY + azar(-20, 20)).setScale(1.2); });
            await Promise.all(nubes.map(function (n, k) { return self.tw({ targets: n, alpha: 0.97, scale: 1.9, delay: k * 50, duration: 420 }); }));
            this.chis("nube", 800, MANTA_OY, 30);
            var o = this.objEnSlot(hueco);
            if (o) { o.estado = "oculto"; o.toca = false; }
            this.huecoK = hueco;
            await sleep(Math.max(300, ms - 420));
            sonar("puf");
            await Promise.all(nubes.map(function (n) { return self.tw({ targets: n, alpha: 0, scale: 2.4, duration: 700 }); }));
            nubes.forEach(function (n) { n.setVisible(false); });
            var m = this.mantaPos(hueco);
            this.chis("blanco", m.x, m.y, 10);
        }
        /** Brotan 3 arbustitos y en cada uno asoma un objeto (mitad de arriba bien visible). */
        async mostrarArbustitos(ids) {
            var self = this;
            await Promise.all(ids.map(function (id, k) {
                var a = self.arbustitos[k];
                a.id = id; a.lx = 0; a.golpe = 0;
                a.im.setVisible(true).setAlpha(1).setY(1060).setX(a.x);
                var o = self.mostrarObj(id, a.x, 1000, 0.62, "volando", null);
                o.im.setDepth(PRO.obj - 0.5);
                return sleep(k * 160).then(async function () {
                    sonar("pop");
                    await self.tw({ targets: a.im, y: ARBUSTITO_Y, duration: 480, ease: "Back.easeOut" });
                    self.chis("hojitas", a.x, ARBUSTITO_Y - 90, 6);
                    await self.tw({ targets: o, y: ASOMA_Y, duration: 420, ease: "Back.easeOut" });
                    o.estado = "asoma";
                });
            }));
        }
        pedirSacudido(a) {
            this.ocupado = true;
            a.golpe = 1.4;
            sonar("sacudir");
            this.chis("hojitas", a.x, ARBUSTITO_Y - 100, 12);
            emitir("sacudido", { id: a.id });
        }
        /** Un toque corto: el arbustito tiembla (no cuenta como respuesta). */
        temblar(id) { var a = this.arbustitos.filter(function (k) { return k.id === id; })[0]; if (a) a.golpe = 1; }
        /** Error: el objeto se balancea y se esconde a medias; el arbustito destella; lo que sigue en la manta se ilumina. */
        async errorArbusto(id) {
            var self = this, o = this.obj[id], a = this.arbustitos.filter(function (k) { return k.id === id; })[0];
            sonar("neutro");
            if (a) this.onda(a.x, ARBUSTITO_Y - 80, 0xd0bfff, 1.4, 600, PRO.fx);
            if (o) { await this.tw({ targets: o, rot: 0.25, duration: 160, yoyo: true, repeat: 1 }); o.rot = 0; await this.tw({ targets: o, ly: 40, duration: 260, yoyo: true, hold: 300 }); o.ly = 0; }
            Object.keys(this.obj).forEach(function (k) {
                var m = self.obj[k];
                if (m.estado === "quieto" && m.slot >= 0) setTimeout(function () { m.halo.setTint(0xfff3bf); self.tw({ targets: m, haloA: 0.8, duration: 250, yoyo: true, hold: 400 }); self.chis("blanco", m.x, m.y - 50, 4); }, m.slot * 220);
            });
            this.ocupado = false;
        }
        /** Acierto: el objeto salta del arbustito a su lugar en la manta y el arbustito se abre como una flor. */
        async aciertoArbusto(id) {
            var self = this, o = this.obj[id], a = this.arbustitos.filter(function (k) { return k.id === id; })[0], m = this.mantaPos(this.huecoK || 0);
            this.fase = "acierto";
            sonar("acierto");
            Object.keys(this.obj).forEach(function (k) { var x = self.obj[k]; if (x.estado === "asoma" && k !== id) { x.toca = false; self.tw({ targets: x, y: 1000, duration: 380, ease: "Back.easeIn" }).then(function () { x.estado = "oculto"; }); } });
            if (o) {
                o.estado = "volando"; o.im.setDepth(PRO.volando); o.halo.setTint(C.oro); o.haloA = 1;
                var x0 = o.x, y0 = o.y;
                vozDe(id);
                await this.anim(900, function (t) { o.x = x0 + (m.x - x0) * t; o.y = y0 + (m.y - y0) * t - Math.sin(t * Math.PI) * 220; o.esc = 0.62 + (ESC_MANTA - 0.62) * t; o.rot = Math.sin(t * Math.PI * 2) * 0.3; }, "Sine.easeInOut");
                o.rot = 0; o.estado = "quieto"; o.slot = this.huecoK; o.suelo = m.y + 58; o.im.setDepth(PRO.obj);
                sonar("puf"); this.chis("estrellas", m.x, m.y, 16); this.chis("petalos", m.x, m.y, 10);
            }
            if (a) {
                var f = this.img("flor_grande", a.x, ARBUSTITO_Y - 90).setDepth(PRO.frenteObj + 0.1).setScale(0.1);
                a.flor = f;
                sonar("brillo");
                this.tw({ targets: f, scale: 0.9, rotation: 0.5, duration: 600, ease: "Back.easeOut" });
            }
            this.arbustoM.golpe = 1.2;
            this.fiesta(m.x, m.y - 40);
            await sleep(700);
            if (o) { this.tw({ targets: o, haloA: 0, duration: 500 }); o.halo.setTint(C.calido); }
        }
        /** Ayuda: marca los lugares de la manta; los que siguen ahí brillan y el hueco late con un signo de pregunta. */
        async ayudaArbusto() {
            var self = this, n = this.nManta, ims = [];
            sonar("ayuda");
            for (var k = 0; k < n; k++) {
                var m = this.mantaPos(k), h = this.huecos[k];
                h.setVisible(true).setPosition(m.x, m.y + 56).setAlpha(0).setTint(k === this.huecoK ? 0xffd43b : 0xb197fc);
                this.tw({ targets: h, alpha: 0.9, duration: 300 });
                if (k === this.huecoK) { var q = this.add.text(m.x, m.y - 10, "?", { fontFamily: "Fredoka, Arial", fontSize: "96px", fontStyle: "700", color: "#fff3bf", stroke: "#5f3dc4", strokeThickness: 10 }).setOrigin(0.5).setDepth(PRO.fx).setScale(0.2); ims.push(q); this.tw({ targets: q, scale: 1, duration: 360, ease: "Back.easeOut" }); }
                else { var o = this.objEnSlot(k); if (o) this.tw({ targets: o, haloA: 0.8, duration: 250, yoyo: true, hold: 900 }); }
            }
            await sleep(1900);
            this.huecos.forEach(function (h) { self.tw({ targets: h, alpha: 0, duration: 300 }).then(function () { h.setVisible(false); }); });
            ims.forEach(function (q) { self.tw({ targets: q, alpha: 0, duration: 300 }).then(function () { q.destroy(); }); });
        }

        // ================================================================ actividad 3: ¡Las Casitas de los Juguetes!
        /** Arma la villa: casitas (colores en orden de izquierda a derecha), caminitos y la plaza. */
        prepararCasitas(colores) {
            var self = this, n = colores.length, xs = CASAS_X[n] || CASAS_X[3];
            this.reiniciarObjetos();
            this.modo = "camino";
            this.nCasas = n;
            this.caminos = [];
            this.caminosG.clear().setAlpha(1);
            colores.forEach(function (col, k) {
                var c = self.casas[k], x = xs[k];
                Object.assign(c, { color: col, x: x, abre: 0, golpe: 0, dy: 0 });
                c.im.setTexture("casa_" + col).setPosition(x, CASA_Y).setVisible(true).setAlpha(0).setScale(ESC_CASA);
                c.puerta.setPosition(x - 40 * ESC_CASA, CASA_Y - 10 * ESC_CASA).setVisible(true).setAlpha(0).setScale(ESC_CASA);
                c.luz.setPosition(x, CASA_Y - 120).setVisible(true).setAlpha(0);
                self.tw({ targets: [c.im, c.puerta], alpha: 1, delay: k * 120, duration: 400 });
                // caminito: de la plaza a la puerta (bezier cuadrático, sin cruzarse)
                var p0 = { x: PLAZA.x + (x - PLAZA.x) * 0.42, y: PLAZA.y - 64 }, p1 = { x: x + (PLAZA.x - x) * 0.12, y: CASA_Y + 70 }, p2 = { x: x, y: CASA_Y - 2 };
                self.caminos.push({ p0: p0, p1: p1, p2: p2 });
            });
            this.dibujarCaminos();
            this.plazaPos = (PLAZA_X[n] || PLAZA_X[3]).map(function (px) { return { x: px, y: PLAZA_Y }; });
        }
        puntoCamino(k, u) { var c = this.caminos[k]; return { x: bez(c.p0.x, c.p1.x, c.p2.x, u), y: bez(c.p0.y, c.p1.y, c.p2.y, u) }; }
        dibujarCaminos() {
            var g = this.caminosG, self = this;
            g.clear();
            this.caminos.forEach(function (c, k) {
                g.lineStyle(70, 0xe8c99b, 0.9); g.beginPath();
                for (var u = 0; u <= 1.0001; u += 0.05) { var p = self.puntoCamino(k, u); if (u === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y); }
                g.strokePath();
                for (var s = 0.04; s < 1; s += 0.075) {
                    var q = self.puntoCamino(k, s), ancho = 1 - s * 0.35;
                    g.fillStyle(0xadb5bd, 1); g.fillEllipse(q.x - 14 * ancho, q.y, 24 * ancho, 13 * ancho); g.fillEllipse(q.x + 14 * ancho, q.y + 4, 22 * ancho, 12 * ancho);
                    g.fillStyle(0xe9ecef, 1); g.fillEllipse(q.x - 16 * ancho, q.y - 2, 14 * ancho, 6 * ancho); g.fillEllipse(q.x + 12 * ancho, q.y + 2, 12 * ancho, 5 * ancho);
                }
            });
        }
        /** Proyecta el dedo sobre el caminito más cercano (con imán generoso); en la plaza el juguete va libre. */
        proyectarCamino(x, y) {
            var self = this, mejor = { d: 1e9, k: -1, u: 0, x: x, y: y };
            if (y > PLAZA.y - 50) return { k: -1, u: 0, x: Math.max(520, Math.min(1080, x)), y: Math.max(PLAZA.y - 40, Math.min(PLAZA_Y + 20, y)) };
            this.caminos.forEach(function (c, k) {
                for (var u = 0; u <= 1.0001; u += 0.02) { var p = self.puntoCamino(k, u), d = dist(x, y, p.x, p.y); if (d < mejor.d) mejor = { d: d, k: k, u: u, x: p.x, y: p.y }; }
            });
            if (mejor.d > 160) return { k: -1, u: 0, x: Math.max(520, Math.min(1080, x)), y: PLAZA.y - 40 };
            return mejor;
        }
        /** Puerta: abre (1) o cierra (0). */
        puerta(k, abre, ms) { var c = this.casas[k]; if (!c) return Promise.resolve(); if (abre) sonar("puerta"); return this.tw({ targets: c, abre: abre ? 1 : 0, duration: ms || 320, ease: "Sine.easeInOut" }); }
        /** Camina por el caminito k de u0 a u1 (con pasitos). */
        async caminar(o, k, u0, u1, ms) {
            var self = this;
            o.estado = "volando";
            await this.anim(ms || 1100, function (t) { var u = u0 + (u1 - u0) * t, p = self.puntoCamino(k, u); o.x = p.x; o.y = p.y - 40 - Math.abs(Math.sin(t * Math.PI * 5)) * 10; o.suelo = p.y + 20; o.esc = ESC_PLAZA * (1 - 0.25 * u); }, "Linear");
        }
        /** Observación: cada juguete va de la plaza a su casita y entra (la puerta se abre y se cierra). */
        async irACasa(id, k) {
            var o = this.obj[id], self = this, p = this.puntoCamino(k, 0);
            this.mostrarObj(id, p.x, p.y - 40, ESC_PLAZA, "volando", p.y + 20);
            o.alpha = 0; o.casa = k;
            this.tw({ targets: o, alpha: 1, duration: 250 });
            vozDe(id);
            await this.caminar(o, k, 0, 1, 1300);
            await this.puerta(k, true);
            this.chis("estrellas", o.x, o.y - 30, 6);
            await this.tw({ targets: o, esc: o.esc * 0.6, alpha: 0, ly: -10, duration: 320 });
            o.estado = "casa"; o.ly = 0; o.alpha = 1;
            await this.puerta(k, false);
            this.casas[k].golpe = 0.8;
            void self;
        }
        /** Todas las puertas se abren una vez y se ve a cada juguete en su casita. */
        async mostrarEnCasas(ids) {
            var self = this;
            ids.forEach(function (id, k) { var o = self.obj[id], c = self.casas[k]; Object.assign(o, { estado: "quieto", x: c.x, y: CASA_Y - 62, esc: 0.42, alpha: 1, suelo: null, casa: k }); o.im.setDepth(PRO.puerta - 0.05); });
            sonar("puerta");
            await Promise.all(ids.map(function (id, k) { return self.puerta(k, true, 360); }));
            ids.forEach(function (id) { self.saltito(id); });
            await sleep(1700);
            await Promise.all(ids.map(function (id, k) { return self.puerta(k, false, 360); }));
            ids.forEach(function (id) { var o = self.obj[id]; o.estado = "casa"; o.im.setDepth(PRO.obj); });
        }
        /** Las casitas saltan, pasa una ráfaga de hojas y los juguetes salen a la plaza en otro orden. */
        async rafaga(plaza) {
            var self = this;
            sonar("hojarasca");
            this.casas.forEach(function (c) { if (c.color) self.tw({ targets: c, dy: -16, duration: 160, yoyo: true, repeat: 1 }); });
            for (var r = 0; r < 4; r++) setTimeout(function () { self.chis("hojitas", -20, azar(250, 600), 16); }, r * 160);
            this.viento = 1.6;
            await sleep(700);
            for (var j = 0; j < plaza.length; j++) {
                var id = plaza[j], o = this.obj[id], k = o.casa;
                await this.puerta(k, true, 260);
                Object.assign(o, { alpha: 1, ly: 0, esc: ESC_PLAZA * 0.75 });
                await this.caminar(o, k, 1, 0, 1000);
                var dest = this.plazaPos[j], x0 = o.x, y0 = o.y;
                await this.anim(380, function (t) { o.x = x0 + (dest.x - x0) * t; o.y = y0 + (dest.y - y0) * t - Math.sin(t * Math.PI) * 30; o.esc = ESC_PLAZA; }, "Sine.easeOut");
                Object.assign(o, { estado: "plaza", px: dest.x, py: dest.y, x: dest.x, y: dest.y, suelo: dest.y + 62, toca: true });
                this.puerta(k, false, 260);
            }
        }
        pedirColocar(o, k) {
            this.ocupado = true;
            o.estado = "volando";
            emitir("colocar", { id: o.id, casa: k });
        }
        /** Tocar y tocar: el juguete elegido camina solo por el caminito hasta la puerta de la casita k. */
        async llevarPorCamino(o, k) {
            this.ocupado = true;
            var p0 = this.puntoCamino(k, 0), x0 = o.x, y0 = o.y;
            o.estado = "volando"; o.haloA = 0.8; o.ly = 0;
            await this.anim(300, function (t) { o.x = x0 + (p0.x - x0) * t; o.y = y0 + (p0.y - 40 - y0) * t; }, "Sine.easeOut");
            await this.caminar(o, k, 0, 0.94, 1000);
            emitir("colocar", { id: o.id, casa: k });
        }
        /** Acierto: la puerta se abre, el juguete entra saludando, las ventanas brillan y salen estrellas por la chimenea. */
        async entrarCasa(id, k) {
            var o = this.obj[id], c = this.casas[k], self = this;
            if (!o || !c) { this.ocupado = false; return; }
            this.soltarSel();
            var p = this.puntoCamino(k, 1), x0 = o.x, y0 = o.y;
            o.estado = "volando"; o.toca = false;
            await this.anim(240, function (t) { o.x = x0 + (p.x - x0) * t; o.y = y0 + (p.y - 40 - y0) * t; }, "Sine.easeOut");
            await this.puerta(k, true);
            sonar("encaja");
            await this.tw({ targets: o, esc: o.esc * 0.55, alpha: 0, duration: 360 });
            o.estado = "casa"; o.alpha = 1; o.haloA = 0;
            await this.puerta(k, false);
            c.luz.setVisible(true); this.tw({ targets: c.luz, alpha: 0.85, duration: 300, yoyo: true, hold: 900 });
            this.onda(c.x, CASA_Y - 120, COL_CASA[c.color], 2, 800, PRO.fx);
            for (var j = 0; j < 3; j++) setTimeout(function () { self.chis("estrellas", c.x + 54, CASA_Y - 250, 8); }, j * 180);
            this.tw({ targets: this.buzon, angle: 8, duration: 120, yoyo: true, repeat: 2 });
            c.golpe = 1.2;
            this.florGolpe(c.x, 260);
            this.ocupado = false;
        }
        /** Error: toc, toc; la puerta no se abre y el juguete vuelve rebotando por el camino a la plaza. */
        async tocarPuertaMal(id, k) {
            var o = this.obj[id], c = this.casas[k];
            if (!o) { this.ocupado = false; return; }
            sonar("tocToc");
            if (c) { await this.tw({ targets: c.puerta, x: c.puerta.x + 5, duration: 60, yoyo: true, repeat: 3 }); }
            sonar("neutro");
            o.halo.setTint(0xa5d8ff); o.haloA = 0.7;
            await this.tw({ targets: o, rot: 0.2, duration: 120, yoyo: true, repeat: 1 }); o.rot = 0;
            var u0 = 0.94;
            if (this.caminos[k]) await this.caminar(o, k, u0, 0, 800);
            await this.volverAPlaza(o, false);
            o.halo.setTint(C.calido);
        }
        async volverAPlaza(o, aviso) {
            if (!o) { this.ocupado = false; return; }
            if (aviso) sonar("neutro");
            var x0 = o.x, y0 = o.y, dx = o.px, dy = o.py;
            o.estado = "volando";
            await this.anim(420, function (t) { o.x = x0 + (dx - x0) * t; o.y = y0 + (dy - y0) * t - Math.sin(t * Math.PI) * 50; o.esc = ESC_PLAZA; }, "Sine.easeOut");
            Object.assign(o, { x: dx, y: dy, ly: 0, estado: "plaza", toca: true, suelo: dy + 62 });
            o.im.setDepth(PRO.obj);
            this.tw({ targets: o, haloA: 0, duration: 400 });
            this.ocupado = false;
        }
        /** Pista sutil: la ventana de la casita correcta parpadea una vez. */
        pistaCasa(k) { var c = this.casas[k]; if (!c) return; c.luz.setVisible(true); this.tw({ targets: c.luz, alpha: 0.6, duration: 260, yoyo: true }); }
        /** Ayuda: en cada casita se asoma, translúcido, quien vive allí. */
        ayudaCasitas(ids) {
            var self = this;
            return this.fantasmas(ids.map(function (id, k) { var c = self.casas[k]; return { id: id, x: c.x, y: CASA_Y - 62, esc: 0.42 }; }), 1500, 350);
        }

        // ================================================================ actividad 4: ¡La Danza de los Juguetes!
        prepararDanza(n) {
            var self = this, xs = TARIMA_X[n] || TARIMA_X[3];
            this.reiniciarObjetos();
            this.modo = "cinta";
            this.nDanza = n; this.sigTarima = -1;
            this.tarimas.forEach(function (t, k) {
                [t.im, t.luz].concat(t.pts).forEach(function (s) { s.setVisible(false); });
                t.lleno = null;
                if (k >= xs.length) return;
                t.x = xs[k];
                t.im.setPosition(xs[k], TARIMA_Y); self.aparecer(t.im, 1);
                t.luz.setPosition(xs[k], TARIMA_Y - 10).setVisible(true).setAlpha(0);
                t.pts.forEach(function (p, j) { if (j <= k) { p.setPosition(xs[k] + (j - k / 2) * 40, TARIMA_Y - 4); self.aparecer(p, 0.8); } });
            });
        }
        tarimaPos(k) { return { x: this.tarimas[k].x, y: TARIMA_Y - 52 }; }
        colocarCortina() {
            var k = this.cortK, abiertaI = 330, abiertaD = 1270;
            this.cortI.setVisible(this.act === "danza").setPosition(abiertaI + (800 - abiertaI) * k, 150);
            this.cortD.setVisible(this.act === "danza").setPosition(abiertaD + (800 - abiertaD) * k + 420, 150);
        }
        cortina(cierra) { sonar("cortina"); return this.tw({ targets: this, cortK: cierra ? 1 : 0, duration: 800, ease: "Sine.easeInOut" }); }
        /** Llega un juguete al foco del escenario con su entrada propia y su nota. */
        async llegarDanza(id, j) {
            var o = this.mostrarObj(id, FOCO.x, FOCO.y, 0.9, "volando", FOCO.y + 90), self = this;
            var tipo = j % 3;
            this.focoLuz.setVisible(true); this.tw({ targets: this.focoLuz, alpha: 0.7, duration: 300 });
            if (tipo === 0) { o.y = -160; await this.anim(800, function (t) { o.y = -160 + (FOCO.y + 160) * t * t; o.rot = Math.sin(t * 9) * 0.1 * (1 - t); }, "Linear"); }
            else if (tipo === 1) { o.x = 1800; await this.anim(900, function (t) { o.x = 1800 + (FOCO.x - 1800) * t; o.rot = -(1 - t) * 6; }, "Sine.easeOut"); }
            else { o.esc = 0.05; await this.anim(700, function (t) { o.esc = 0.05 + 0.85 * t; o.rot = (1 - t) * 3; }, "Back.easeOut"); }
            o.rot = 0; o.estado = "quieto";
            sonar("nota", j); sonar("pum");
            this.chis("estrellas", FOCO.x, FOCO.y, 12);
            this.arcoFlores.forEach(function (f, k) { setTimeout(function () { f.brillo = 1; }, k * 40); });
            this.mariposas.forEach(function (m) { m.hx = (FOCO.x - m.cx) * 0.7; m.hy = (FOCO.y - 80 - m.cy) * 0.7; m.huye = -1.5; });
            vozDe(id);
            this.tw({ targets: o, ly: -26, duration: 220, yoyo: true, repeat: 1 });
            void self;
        }
        /** Del foco a su tarima. */
        async aTarima(id, j) {
            var o = this.obj[id], p = this.tarimaPos(j), x0 = o.x, y0 = o.y;
            this.tw({ targets: this.focoLuz, alpha: 0, duration: 300 });
            o.estado = "volando";
            await this.anim(700, function (t) { o.x = x0 + (p.x - x0) * t; o.y = y0 + (p.y - y0) * t - Math.sin(t * Math.PI) * 120; o.esc = 0.9 - (0.9 - ESC_DANZA) * t; }, "Sine.easeInOut");
            o.estado = "tarima"; o.suelo = TARIMA_Y + 6;
            sonar("aterriza");
            this.tarimas[j].luz.setAlpha(0.6); this.tw({ targets: this.tarimas[j].luz, alpha: 0, duration: 600 });
        }
        /** La cortina se cierra sobre las tarimas (los juguetes se van detrás) y se abre con las tarimas vacías e iluminadas. */
        async ocultarDanza(pausa) {
            var self = this;
            await this.cortina(true);
            this.chis("estrellas", 800, 450, 20);
            Object.keys(this.obj).forEach(function (id) { var o = self.obj[id]; if (o.estado === "tarima") { o.estado = "oculto"; o.toca = false; } });
            await sleep(pausa || 1500);
            await this.cortina(false);
            this.tarimas.forEach(function (t, k) { if (t.im.visible) { self.tw({ targets: t.luz, alpha: 0.5, duration: 300, yoyo: true, hold: 500 }); } });
        }
        /** Los mismos juguetes, desordenados, cada uno en una flor grande. */
        async aFlores(ids) {
            var self = this, xs = FLORES_X[ids.length] || FLORES_X[3];
            this.floresPos = {};
            await Promise.all(ids.map(function (id, k) {
                var f = self.floresPad[k];
                f.setPosition(xs[k], FLORES_Y + 40).setVisible(true).setAlpha(0).setScale(0.2);
                self.tw({ targets: f, alpha: 1, scale: 0.78, duration: 420, delay: k * 120, ease: "Back.easeOut" });
                var o = self.mostrarObj(id, xs[k], FLORES_Y, 0.2, "volando", FLORES_Y + 46);
                o.alpha = 0;
                self.floresPos[id] = { x: xs[k], y: FLORES_Y };
                return sleep(k * 120 + 200).then(function () { sonar("pop"); return self.tw({ targets: o, alpha: 1, esc: ESC_DANZA, duration: 420, ease: "Back.easeOut" }); }).then(function () { o.estado = "flor"; o.toca = true; });
            }));
            this.sigTarima = 0;
        }
        /** La cinta (o un toque) pasa sobre un juguete que espera en su flor. */
        cintaToca(x, y) {
            if (!this.cinta || this.cinta.roto || this.ocupado) return;
            var o = this.hitObjeto(x, y, function (q) { return q.estado === "flor"; });
            if (!o) return;
            o.toca = false;
            emitir("cinta", { id: o.id });
        }
        soltarCinta() {
            var c = this.cinta, self = this;
            this.cinta = null;
            if (!c) return;
            // la cinta se desvanece con unas chispitas
            var pts = c.pts.slice();
            pts.forEach(function (p, k) { if (k % 8 === 0) self.chis("blanco", p.x, p.y, 1); });
            this.cintaVieja = { pts: pts, a: 1 };
        }
        /** Paso correcto: el juguete salta a la siguiente tarima libre y baila con su nota. */
        async pasoDanza(id, j) {
            var o = this.obj[id], p = this.tarimaPos(j), x0 = o.x, y0 = o.y;
            o.estado = "volando"; o.im.setDepth(PRO.volando);
            sonar("nota", j);
            this.chis("oro", x0, y0, 10);
            await this.anim(520, function (t) { o.x = x0 + (p.x - x0) * t; o.y = y0 + (p.y - y0) * t - Math.sin(t * Math.PI) * 160; o.rot = t * Math.PI * 2; }, "Sine.easeInOut");
            o.rot = 0; o.estado = "tarima"; o.suelo = TARIMA_Y + 6; o.im.setDepth(PRO.obj);
            this.tarimas[j].lleno = id;
            this.sigTarima = j + 1 < this.nDanza ? j + 1 : -1;
            this.tarimas[j].im.setScale(0.85);
            this.tarimas[j].luz.setTint(0xfff3bf).setAlpha(0.8);
            this.onda(p.x, TARIMA_Y, C.oro, 1.6, 600, PRO.fx);
            this.arcoFlores.forEach(function (f, k) { if (k % 2 === j % 2) f.brillo = 1; });
            await this.tw({ targets: o, ly: -24, duration: 160, yoyo: true, repeat: 1 });
        }
        /** Error: la cinta se deshace en chispitas suaves y el juguete se sacude en su flor; lo colocado se queda. */
        async errorDanza(id) {
            var o = this.obj[id];
            this.ocupado = true;
            sonar("neutro");
            if (this.cinta) { this.cinta.roto = true; this.cinta.pts.forEach(function (p, k) { if (k % 5 === 0) escena.chis("magia", p.x, p.y, 1); }); this.cinta.pts = []; }
            if (o) { o.halo.setTint(0xa5d8ff); o.haloA = 0.7; await this.tw({ targets: o, lx: 8, duration: 60, yoyo: true, repeat: 3 }); o.lx = 0; this.tw({ targets: o, haloA: 0, duration: 400 }); o.halo.setTint(C.calido); o.toca = true; }
            this.ocupado = false;
        }
        /** Secuencia completa: las tarimas se encienden en orden con la melodía de los juguetes y bailan las flores. */
        async completarDanza() {
            var self = this, n = this.nDanza;
            this.sigTarima = -1;
            sonar("melodia", [0, 2, 4].slice(0, n));
            for (var k = 0; k < n; k++) {
                var t = this.tarimas[k], o = this.obj[t.lleno];
                t.luz.setAlpha(1);
                this.onda(t.x, TARIMA_Y, FIESTA[k], 2, 700, PRO.fx);
                if (o) this.tw({ targets: o, ly: -40, duration: 180, yoyo: true });
                await sleep(260);
            }
            this.arcoFlores.forEach(function (f, i) { setTimeout(function () { f.brillo = 1.5; }, i * 50); });
            this.fiesta(800, 480);
            Object.keys(this.obj).forEach(function (id) { var o = self.obj[id]; if (o.estado === "tarima") self.anim(900, function (u) { o.rot = Math.sin(u * Math.PI * 4) * 0.25; o.ly = -Math.abs(Math.sin(u * Math.PI * 3)) * 30; }); });
            await sleep(1000);
        }
        /** Ayuda: los que faltan repiten su llegada, translúcidos y con su nota, sobre sus tarimas. */
        ayudaDanza(secuencia, desde) {
            var self = this;
            return this.fantasmas(secuencia.map(function (id, k) { return { id: id, k: k }; }).filter(function (f) { return f.k >= desde; }).map(function (f) { var p = self.tarimaPos(f.k); return { id: f.id, x: p.x, y: p.y, esc: ESC_DANZA }; }), 1300, 700, true);
        }
        dibujarCinta() {
            var g = this.cintaG, self = this;
            g.clear();
            var dib = function (pts, a) {
                if (!pts || pts.length < 2) return;
                for (var i = 1; i < pts.length; i++) {
                    var u = i / pts.length, col = FIESTA[Math.floor(i / 6) % FIESTA.length];
                    g.lineStyle(22 * (0.5 + u * 0.5), col, a * (0.35 + 0.65 * u));
                    g.lineBetween(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
                }
                var ult = pts[pts.length - 1];
                g.fillStyle(0xffffff, a * (0.6 + Math.sin(self.t * 12) * 0.3)); g.fillCircle(ult.x, ult.y, 14);
            };
            if (this.cinta) dib(this.cinta.pts, 1);
            if (this.cintaVieja) { dib(this.cintaVieja.pts, this.cintaVieja.a); this.cintaVieja.a -= 0.05; if (this.cintaVieja.a <= 0) this.cintaVieja = null; }
        }

        // ---------------------------------------------------------------- mano de la demo
        armarMano() { this.manoIm = this.img("mano", 900, 1000).setOrigin(0.3, 0.06).setDepth(PRO.luz + 2).setVisible(false); }
        async manoA(x, y, ms) {
            var m = this.manoIm;
            if (!m.visible) { m.setVisible(true).setAlpha(0).setPosition(x + 160, y + 200); this.tw({ targets: m, alpha: 1, duration: 250 }); }
            await this.tw({ targets: m, x: x, y: y, duration: ms || 700, ease: "Sine.easeInOut" });
        }
        async manoToque() {
            var m = this.manoIm;
            this.onda(m.x, m.y, C.blanco, 1, 450, PRO.luz + 1);
            await this.tw({ targets: m, scale: 0.86, duration: 120, yoyo: true });
            m.setScale(1);
        }
        manoOcultar() { var m = this.manoIm; if (!m.visible) return; this.tw({ targets: m, alpha: 0, duration: 250 }).then(function () { m.setVisible(false); }); }
        /** Demo 1: la mano toca una tarjeta (misma animación, sin avisar al juego). */
        async demoTarjeta(id) {
            var t = this.tarjetas.filter(function (k) { return k.id === id; })[0];
            if (!t) return;
            await this.manoA(t.x + 10, t.y + 10, 700);
            await this.manoToque();
            sonar("elegir");
            await this.tw({ targets: t, ly: -24, duration: 160, ease: "Back.easeOut" });
        }
        /** Demo 2: la mano sacude un arbustito de lado a lado. */
        async demoSacudir(id) {
            var a = this.arbustitos.filter(function (k) { return k.id === id; })[0], m = this.manoIm, self = this;
            if (!a) return;
            await this.manoA(a.x + 10, ARBUSTITO_Y - 70, 700);
            await this.manoToque();
            await this.anim(1100, function (t) { var dx = Math.sin(t * Math.PI * 4) * 50; m.setPosition(a.x + 10 + dx, ARBUSTITO_Y - 70); a.lx = dx * 0.6; if (Math.random() < 0.15) { sonar("sacudir"); self.chis("hojitas", a.x, ARBUSTITO_Y - 90, 2); } }, "Linear");
            a.lx = 0; a.golpe = 1.2;
        }
        /** Demo 3: la mano lleva un juguete por el caminito hasta la puerta (u de 0 a 0.94). */
        async demoLlevar(id, k) {
            var o = this.obj[id], m = this.manoIm, self = this;
            if (!o) return;
            await this.manoA(o.x + 10, o.y + 10, 700);
            await this.manoToque();
            o.estado = "volando"; o.haloA = 0.8;
            var p0 = this.puntoCamino(k, 0), x0 = o.x, y0 = o.y;
            await this.anim(300, function (t) { o.x = x0 + (p0.x - x0) * t; o.y = y0 + (p0.y - 40 - y0) * t; m.setPosition(o.x + 10, o.y + 10); }, "Sine.easeOut");
            await this.anim(1100, function (t) { var p = self.puntoCamino(k, t * 0.94); o.x = p.x; o.y = p.y - 40; o.suelo = p.y + 20; o.esc = ESC_PLAZA * (1 - 0.25 * t * 0.94); m.setPosition(o.x + 10, o.y + 10); }, "Sine.easeInOut");
        }
        /** Demo 4: la mano traza la cinta por los juguetes `ids` (en ese orden). */
        async demoCinta(ids) {
            var self = this, m = this.manoIm, pts = ids.map(function (id) { var o = self.obj[id]; return { x: o.x, y: o.y }; });
            if (!pts.length) return;
            await this.manoA(pts[0].x + 10, pts[0].y + 10, 700);
            await this.manoToque();
            this.cinta = { pts: [{ x: pts[0].x, y: pts[0].y }], roto: false, demo: true };
            for (var i = 1; i < pts.length; i++) {
                var a = pts[i - 1], b = pts[i];
                await this.anim(900, function (t) { var x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * 80; if (self.cinta) self.cinta.pts.push({ x: x, y: y }); m.setPosition(x + 10, y + 10); }, "Sine.easeInOut");
            }
        }
        demoFinCinta() { this.soltarCinta(); }

        // ---------------------------------------------------------------- escena final
        /** El parque se ilumina, las insignias forman una corona mágica, los juguetes se reúnen en el mantel y suben globos. */
        async celebrarFinal(ids) {
            var self = this;
            this.decorado("final");
            this.reiniciarObjetos();
            this.velo.setTint(0xffe8a3); this.tw({ targets: this.velo, alpha: 0.16, duration: 800 });
            this.luz = 1;
            this.flores.forEach(function (f) { f.golpe = 1.5; });
            // casitas al fondo con las ventanas encendidas y el arbusto florecido
            var fondo = [];
            [["casa_roja", 300], ["casa_azul", 1300]].forEach(function (c) { var im = self.img(c[0], c[1], 560).setOrigin(0.5, 1).setDepth(PRO.deco).setScale(0.55).setAlpha(0); fondo.push(im); self.tw({ targets: im, alpha: 1, duration: 600 }); var l = self.img("resplandor", c[1], 470).setDepth(PRO.deco + 0.1).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff3bf).setScale(1.4).setAlpha(0); self.tw({ targets: l, alpha: 0.8, duration: 700, yoyo: true, repeat: 3 }); });
            var manta = this.img("manta_rombos", 800, 620).setOrigin(0.5, 0).setDepth(PRO.suelo - 0.3).setScale(0.8, 0.8).setAlpha(0);
            this.tw({ targets: manta, alpha: 1, duration: 500 });
            // corona de insignias
            var centro = { x: 800, y: 380 }, R = 120;
            for (var i = 0; i < 4; i++) {
                var md = this.medallas[i];
                if (!md) continue;
                (function (md2, k) {
                    var x1 = md2.im.x, y1 = md2.im.y, a = -Math.PI / 2 + k * Math.PI / 2, tx = centro.x + Math.cos(a) * R, ty = centro.y + Math.sin(a) * R * 0.7;
                    self.anim(900, function (t) { md2.im.setPosition(bez(x1, (x1 + tx) / 2, tx, t), bez(y1, Math.min(y1, ty) - 120, ty, t)).setScale(0.7 + 0.2 * t).setDepth(PRO.medalla); md2.brillo.setPosition(md2.im.x, md2.im.y); }, "Sine.easeInOut").then(function () { sonar("encaja"); self.chis("estrellas", tx, ty, 10); md2.corona = { a: a }; });
                })(md, i);
                await sleep(380);
            }
            this.coronaOn = { x: centro.x, y: centro.y, R: R };
            await sleep(700);
            // los juguetes se reúnen sobre el mantel
            var lista = (ids || []).slice(0, 6), xs = lista.map(function (id, k) { return 800 + (k - (lista.length - 1) / 2) * 150; });
            lista.forEach(function (id, k) {
                var o = self.mostrarObj(id, xs[k], 900, 0.6, "volando", 730);
                o.alpha = 0;
                setTimeout(function () { sonar("saltito"); self.anim(600, function (t) { o.alpha = Math.min(1, t * 3); o.y = 900 - 230 * t + Math.sin(t * Math.PI) * -100; }, "Sine.easeOut").then(function () { o.estado = "quieto"; vozDe(id); }); }, k * 220);
            });
            await sleep(lista.length * 220 + 700);
            this.fiesta(800, 300);
            var cols = [0xff8fab, 0x74c0fc, 0xffd43b, 0x8ce99a, 0xb197fc, 0xffa94d];
            for (var g = 0; g < 8; g++) {
                (function (k) {
                    var bx = 200 + k * 170, gl = self.img("globo", bx, 940).setOrigin(0.5, 1).setDepth(PRO.volando + 2).setTint(cols[k % cols.length]).setScale(0.6);
                    self.anim(3400, function (t) { gl.setPosition(bx + Math.sin(t * 8 + k) * 24, 940 - t * 1100).setRotation(Math.sin(t * 6 + k) * 0.15); }, "Sine.easeIn").then(function () { gl.destroy(); });
                })(g);
                this.chis("estrellas", 200 + g * 170, 700, 8);
                await sleep(200);
            }
            for (var b = 0; b < 3; b++) {
                Object.keys(this.obj).forEach(function (id) { var o = self.obj[id]; if (o.estado === "quieto") self.tw({ targets: o, ly: -40, duration: 220, yoyo: true, delay: Math.random() * 200 }); });
                this.chis("confeti", 400 + b * 400, 880, 24);
                await sleep(520);
            }
            await sleep(500);
            void fondo;
        }

        // ---------------------------------------------------------------- cuadro a cuadro
        update(time, delta) {
            if (this.pausado) return;
            var dt = Math.min(0.05, delta / 1000), t = (this.t += dt), self = this;
            this.viento = Math.max(0, this.viento - dt * 0.6);
            this.luz = Math.max(0, this.luz - dt * 0.4);
            this.rayos.setRotation(t * 0.12).setScale(1 + Math.sin(t * 1.4) * 0.04);
            this.sol.setScale(1 + Math.sin(t * 1.4) * 0.02).setRotation(Math.sin(t * 0.6) * 0.04);
            this.nubes.forEach(function (n) { n.x += n.v * dt * (1 + self.viento); if (n.x > W + 200) n.x = -200; n.im.setPosition(n.x, n.y + Math.sin(t * 0.4 + n.v) * 4); });
            this.pajaros.forEach(function (p) {
                if (!p.im.visible) { p.espera -= dt; if (p.espera <= 0) { p.x = -60; p.y = azar(110, 280); p.v = azar(110, 170); p.im.setVisible(true); } return; }
                p.x += p.v * dt;
                p.im.setPosition(p.x, p.y + Math.sin(t * 3 + p.f) * 10).setScale(0.8, 0.8 * (0.55 + 0.45 * Math.abs(Math.sin(t * 12 + p.f))));
                if (p.x > W + 60) { p.im.setVisible(false); p.espera = azar(6, 14); }
            });
            var v = 1 + this.viento * 2.5;
            this.arboles.forEach(function (a) { a.copa.setRotation(Math.sin(t * 0.9 + a.f) * 0.018 * v + Math.sin(t * 2.3 + a.f) * 0.006 * v); });
            if (this.copaG.visible) this.copaG.setRotation(Math.sin(t * 0.8) * 0.014 * v + Math.sin(t * 2.1) * 0.008 * v);
            this.posados.forEach(function (p) {
                if (!p.im.visible) return;
                p.salto = Math.max(0, p.salto - dt * 0.8);
                p.im.setPosition(p.x + Math.sin(t * 0.8 + p.f) * 3 * v, p.y - Math.abs(Math.sin(t * 6 + p.f)) * (3 + p.salto * 30)).setRotation(Math.sin(t * 2 + p.f) * 0.1);
            });
            this.arbustos.forEach(function (a) { a.golpe = Math.max(0, a.golpe - dt * 1.6); a.im.setScale(a.s * (1 + Math.sin(t * 8) * 0.04 * a.golpe), a.s * (1 + Math.sin(t * 1.5 + a.f) * 0.015 - Math.sin(t * 8) * 0.04 * a.golpe)); });
            this.flores.forEach(function (f) { f.golpe = Math.max(0, f.golpe - dt * 1.3); f.im.setRotation(Math.sin(t * 1.6 + f.f) * 0.06 * v + Math.sin(t * 11 + f.f) * 0.22 * f.golpe); });
            this.mariposas.forEach(function (b) {
                if (b.huye !== 0) { var s = b.huye > 0 ? 1 : -1; b.huye -= s * dt * 0.5; if (Math.abs(b.huye) < 0.02) b.huye = 0; }
                var k = Math.abs(b.huye);
                var tx = b.cx + Math.sin(t * 0.7 + b.f) * 90 + Math.sin(t * 1.9 + b.f) * 25 + b.hx * Math.min(1, k);
                var ty = b.cy + Math.sin(t * 1.1 + b.f * 2) * 45 + b.hy * Math.min(1, k);
                b.x += (tx - b.x) * Math.min(1, dt * 3); b.y += (ty - b.y) * Math.min(1, dt * 3);
                b.im.setPosition(b.x, b.y).setScale(0.75 * (0.3 + 0.7 * Math.abs(Math.sin(t * (14 + k * 8) + b.f))), 0.75).setRotation(Math.sin(t * 2 + b.f) * 0.2);
            });
            // hojas que caen (de las copas y del gran árbol en la actividad 1)
            this.tHoja -= dt * (1 + this.viento * 4);
            if (this.tHoja <= 0) {
                this.tHoja = azar(1.4, 3);
                var a2 = this.act === "hoja" && Math.random() < 0.6 ? { x: ARBOL.x, y: 300 } : this.arboles[Math.random() < 0.5 ? 0 : 1];
                this.soltarHojas(1, a2.x, a2.y, 170);
            }
            this.hojas.forEach(function (h) {
                if (!h.activa) return;
                h.y += h.vy * dt; h.x += (Math.sin(t * 2 + h.f) * 40 + self.viento * 80) * dt;
                h.im.setPosition(h.x, h.y).setRotation(Math.sin(t * 2.5 + h.f) * 0.8);
                if (h.y > 860) { h.activa = false; h.im.setVisible(false); }
            });
            this.motas.forEach(function (m) {
                var y = m.im.y - m.v * dt; if (y < 260) { y = 880; m.x0 = azar(0, W); }
                m.im.setPosition(m.x0 + Math.sin(t * 0.8 + m.f) * 26, y).setAlpha(0.25 + 0.45 * Math.abs(Math.sin(t * 1.3 + m.f)) + self.luz * 0.3);
            });
            this.medallas.forEach(function (md, i) {
                if (!md) return;
                if (md.corona && self.coronaOn) { var c = self.coronaOn, a = md.corona.a + t * 0.5; md.im.setPosition(c.x + Math.cos(a) * c.R, c.y + Math.sin(a) * c.R * 0.7); md.brillo.setPosition(md.im.x, md.im.y); }
                md.im.setRotation(Math.sin(t * 1.5 + i) * 0.06); md.brillo.setAlpha(0.3 + Math.sin(t * 2.5 + i) * 0.12);
            });
            this.animarRincones(dt, t);
            this.colocarObjetos();
            this.dibujarCinta();
            if (this.fase === "elegir" && this.entradaOn && this.ayudaAuto && !this.ocupado) {
                this.tQuieto += dt * 1000;
                if (this.tQuieto > (Number(S.juego.ayudaMs) || 12000)) { this.tQuieto = 0; emitir("ayuda", { fase: "elegir" }); }
            }
        }
        animarRincones(dt, t) {
            var self = this;
            if (this.hojaG.visible && this.hojaEn && this.fase !== "acierto") this.hojaG.setScale(0.72 * (1 + Math.sin(t * 1.6) * 0.012), 0.72 * (1 - Math.sin(t * 1.6) * 0.012));
            var ag = this.arbustoM;
            ag.golpe = Math.max(0, ag.golpe - dt * 1.2);
            if (ag.im.visible) ag.im.setScale(0.95 * (1 + Math.sin(t * 9) * 0.05 * ag.golpe), 0.95 * (1 + Math.sin(t * 1.4) * 0.015 - Math.sin(t * 9) * 0.05 * ag.golpe)).setRotation(Math.sin(t * 9) * 0.03 * ag.golpe);
            this.laterales.forEach(function (l, k) { if (l.visible) l.setScale(0.9, 0.9 * (1 + Math.sin(t * 1.3 + k) * 0.02)); });
            this.arbustitos.forEach(function (a) {
                a.golpe = Math.max(0, a.golpe - dt * 1.6);
                if (!a.im.visible) return;
                a.im.setX(a.x + a.lx + Math.sin(t * 22) * 6 * a.golpe).setScale(0.86 * (1 + Math.sin(t * 1.5 + a.x) * 0.015), 0.86);
                var o = self.obj[a.id];
                if (o && o.estado === "asoma") o.lx = a.lx + Math.sin(t * 22) * 6 * a.golpe;
                if (a.flor) a.flor.setRotation(a.flor.rotation + dt * 0.5);
            });
            this.casas.forEach(function (c) {
                if (!c.color) return;
                c.golpe = Math.max(0, c.golpe - dt * 1.5);
                var sq = 1 + Math.sin(t * 10) * 0.025 * c.golpe;
                c.im.setPosition(c.x, CASA_Y + c.dy).setScale(ESC_CASA * sq, ESC_CASA * (2 - sq));
                c.puerta.setPosition(c.x - 40 * ESC_CASA, CASA_Y - 10 * ESC_CASA + c.dy).setScale(ESC_CASA * Math.max(0.12, 1 - c.abre * 0.88), ESC_CASA);
                if (c.luz.alpha < 0.05 && c.luz.visible) c.luz.setAlpha(0.12 + Math.sin(t * 2 + c.x) * 0.06);
            });
            if (this.caminoLuz && this.caminos && this.caminos[this.caminoLuz.k]) {
                var g = this.rastro, ck = this.caminoLuz.k;
                g.clear(); g.fillStyle(0xfff3bf, 0.8);
                for (var u = 0.04; u < this.caminoLuz.u; u += 0.075) { var q = this.puntoCamino(ck, u); g.fillCircle(q.x, q.y, 7 + Math.sin(t * 8 + u * 20) * 2); }
            } else this.rastro.clear();
            if (this.act === "danza") {
                this.colocarCortina();
                this.arcoFlores.forEach(function (f, k) {
                    f.brillo = Math.max(0, f.brillo - dt * 1.2);
                    f.im.setScale(1.2 * (1 + f.brillo * 0.25)).setRotation(Math.sin(t * 2 + k) * 0.08 + Math.sin(t * 12 + k) * 0.2 * f.brillo);
                    f.luz.setAlpha(Math.min(0.9, f.brillo * 0.8));
                });
                this.tamboresD.forEach(function (d, k) { d.setScale(0.5 * (1 + Math.max(0, Math.sin(t * 4 + k * Math.PI)) * 0.04)); });
                this.focoLuz.setScale(2.2 + Math.sin(t * 3) * 0.1);
                var sig = this.sigTarima, self2 = this;
                this.tarimas.forEach(function (tm, k) {
                    if (!tm.im.visible || tm.lleno) return;
                    if (k === sig && !self2.ocupado) {
                        var pul = 0.5 + 0.5 * Math.sin(t * 5);
                        tm.luz.setTint(0xffe066).setAlpha(0.35 + 0.45 * pul).setScale(1.3 + pul * 0.25, 0.6 + pul * 0.12);
                        tm.im.setScale(0.85 * (1 + pul * 0.06));
                        tm.pts.forEach(function (p) { if (p.visible) p.setScale(0.8 * (1 + pul * 0.25)); });
                    } else if (sig >= 0) {
                        tm.im.setScale(0.85); tm.luz.setAlpha(0);
                        tm.pts.forEach(function (p) { if (p.visible) p.setScale(0.8); });
                    }
                });
                var ft = sig >= 0 && this.tarimas[sig] && !this.ocupado ? this.tarimas[sig] : null;
                this.flechaTurno.setVisible(!!ft);
                if (ft) this.flechaTurno.setPosition(ft.x, TARIMA_Y - 150 - Math.abs(Math.sin(t * 4)) * 34);
            }
        }
    }

    // ------------------------------------------------------------------ montaje y API
    function aPantalla(x, y) {
        var c = juego && juego.canvas, r = c ? c.getBoundingClientRect() : null;
        if (!r) return { x: x, y: y };
        return { x: r.left + x * r.width / W, y: r.top + y * r.height / H };
    }
    function fuentesListas() {
        if (!document.fonts || !document.fonts.load) return Promise.resolve();
        return Promise.race([document.fonts.load("700 20px Fredoka"), sleep(1500)]).catch(function () { /* Arial */ });
    }
    /** Pasa la llamada a la escena (si existe) y siempre devuelve una Promise. */
    function m(n) { return function () { if (!escena || typeof escena[n] !== "function") return Promise.resolve(); return Promise.resolve(escena[n].apply(escena, arguments)); }; }
    var METODOS = ["decorado", "despejar", "fantasmas", "insignia", "celebrarFinal", "saltito", "gracia",
        "prepararHoja", "llegarJuguetes", "caerHoja", "mostrarTarjetas", "errorHoja", "aciertoHoja", "ayudaHoja",
        "prepararArbusto", "ponerEnManta", "nubeArbusto", "mostrarArbustitos", "errorArbusto", "aciertoArbusto", "ayudaArbusto", "temblar",
        "prepararCasitas", "irACasa", "mostrarEnCasas", "rafaga", "entrarCasa", "tocarPuertaMal", "volverAPlaza", "pistaCasa", "ayudaCasitas",
        "prepararDanza", "llegarDanza", "aTarima", "ocultarDanza", "aFlores", "pasoDanza", "errorDanza", "completarDanza", "ayudaDanza",
        "manoA", "manoToque", "demoTarjeta", "demoSacudir", "demoLlevar", "demoCinta", "demoFinCinta"];

    var API = {
        montar: function (contenedor, config) {
            el = contenedor;
            S.cfg = config; S.juego = config.juego || {};
            if (!Phaser || !el || !G) return Promise.resolve(false);
            return fuentesListas().then(function () {
                return new Promise(function (resolve) {
                    espera = resolve;
                    juego = new Phaser.Game({
                        type: Phaser.AUTO, parent: el, backgroundColor: "#8fd3ff", banner: false,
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
        entrada: function (on) {
            if (!escena) return;
            escena.entradaOn = !!on; escena.tQuieto = 0;
            if (on && escena.input) escena.scale.updateBounds();
            if (!on) { escena.agarre = null; escena.cinta = null; escena.mover(-1, -1, false); }
        },
        fase: function (f) { if (escena) { escena.fase = f; escena.tQuieto = 0; if (f === "elegir") escena.ocupado = false; } },
        ocupado: function (on) { if (escena) escena.ocupado = !!on; },
        ayudaAutomatica: function (on) { if (escena) escena.ayudaAuto = !!on; },
        pausar: function (on) { if (!escena) return; escena.pausado = !!on; if (on) escena.tweens.pauseAll(); else escena.tweens.resumeAll(); },
        insignias: function (n) { if (escena) escena.insignias(n); },
        puntosDesafio: function (a, k, anim) { if (escena) escena.puntosDesafio(a, k, anim); },
        manoOcultar: function () { if (escena) escena.manoOcultar(); },
        aPantalla: aPantalla,
        /** Hueco libre para el globo de diálogo cuando nadie está en escena (arriba a la izquierda). */
        zonaGlobo: function () { return { x: 20, base: escena && escena.act === "casitas" ? 236 : 330 }; },
        probar: {
            escena: function () { return escena; },
            /** Pruebas: tocar una tarjeta, sacudir un arbustito, llevar un juguete o pasar la cinta por los mismos manejadores. */
            tocar: function (id) { var t = escena && escena.tarjetas.filter(function (k) { return k.id === id && k.toca; })[0]; if (!t) return false; escena.bajar(t.x, t.y); return true; },
            sacudir: function (id) {
                var a = escena && escena.arbustitos.filter(function (k) { return k.id === id; })[0]; if (!a) return false;
                var y = ARBUSTITO_Y - 60; escena.bajar(a.x, y); [a.x + 50, a.x - 50, a.x + 50, a.x - 50].forEach(function (x) { escena.mover(x, y, true); }); escena.subir(a.x, y); return true;
            },
            llevar: function (id, casa) {
                var o = escena && escena.obj[id]; if (!o || o.estado !== "plaza") return false;
                escena.bajar(o.x, o.y); for (var u = 0; u <= 1.0001; u += 0.05) { var p = escena.puntoCamino(casa, u); escena.mover(p.x, p.y, true); if (!escena.agarre) break; } escena.subir(o.x, o.y); return true;
            },
            trazar: function (ids) {
                if (!escena) return false;
                var ps = ids.map(function (id) { return escena.obj[id]; }).filter(Boolean); if (!ps.length) return false;
                escena.bajar(ps[0].x, ps[0].y);
                for (var i = 1; i < ps.length; i++) for (var t = 0.1; t <= 1.0001; t += 0.1) escena.mover(ps[i - 1].x + (ps[i].x - ps[i - 1].x) * t, ps[i - 1].y + (ps[i].y - ps[i - 1].y) * t - 60 * Math.sin(t * Math.PI), true);
                escena.subir(ps[ps.length - 1].x, ps[ps.length - 1].y); return true;
            },
            info: function () {
                var e = escena;
                return {
                    act: e.act, fase: e.fase, modo: e.modo, entradaOn: e.entradaOn, ocupado: e.ocupado,
                    objetos: Object.keys(e.obj).filter(function (id) { return e.obj[id].estado !== "oculto"; }).map(function (id) { var o = e.obj[id]; return { id: id, estado: o.estado, x: Math.round(o.x), y: Math.round(o.y), toca: o.toca }; }),
                    tarjetas: e.tarjetas.filter(function (t) { return t.id; }).map(function (t) { return t.id; }),
                    medallas: e.medallas.map(function (x) { return !!x; })
                };
            }
        }
    };
    METODOS.forEach(function (n) { API[n] = m(n); });
    global.EscenaParque = API;
})(typeof window !== "undefined" ? window : globalThis);
