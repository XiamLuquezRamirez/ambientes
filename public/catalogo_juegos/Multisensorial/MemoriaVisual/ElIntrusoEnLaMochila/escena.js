/**
 * EscenaPicnic — «El Picnic de los Recuerdos» (Phaser 4, mundo fijo de 1600 × 900).
 *
 * Un parque mágico por capas (cielo con sol sonriente y nubes, colinas lejanas y cercanas, césped con sendero, árboles con
 * copa que se mece, arbustos, flores, mariposas, pájaros, hojas que caen, motas de luz y primer plano), un mantel de
 * cuadros en perspectiva con su cesta y, encima, la mochila protagonista armada por piezas (cuerpo, boca, tapa, forro,
 * correas y tirador de la cremallera): se abre y se cierra de verdad, se aplasta al recibir un objeto y salta.
 * Arriba, la guirnalda con los cuatro espacios de insignia (G.RANURAS).
 *
 * Reto 1 (¡El Intruso en la Mochila!): la escena anima y avisa; no decide ni habla (eso es script.js).
 *   prepararIntruso(guardados, intruso)   mochila cerrada en el centro, juguetes ocultos.
 *   abrir() / cerrar()                     cremallera + tapa (¡Zzip!).
 *   guardar(id, i)                         el juguete entra volando a la mochila (manzana en curva, pelota rebota, carro rueda).
 *   saltitos(n)                            la mochila cerrada da n saltitos traviesos (música de suspenso).
 *   revelar(orden, intruso)                se abre, salen los guardados a la fila y luego aparece el intruso.
 *   acierto(id) / error(id)                oso: pirueta, globo y se va volando; otro: vibra y vuelve a su sitio.
 *   insignia(i)                            la mochila suelta la medalla y vuela al espacio i de la guirnalda.
 * Eventos: elegido {id} (tras la animación de selección), ayuda {fase}.
 * Cada animación que espera script.js resuelve una Promise con respaldo por tiempo (con la pestaña oculta los tweens no corren).
 */
(function (global) {
    "use strict";

    var Phaser = global.Phaser;
    var G = global.GraficosPicnic;
    var W = 1600, H = 900;
    var MS = 1.05;                                   // escala de la mochila
    var BASE = { x: 800, y: 612 };                   // la mochila, abajo al centro, sobre el mantel
    var BOCA_Y = -260;                               // centro de la boca respecto a la base (en el lienzo del cuerpo)
    var DENTRO3 = [{ x: -64, y: -278 }, { x: 0, y: -294 }, { x: 64, y: -278 }];
    var DENTRO4 = [{ x: -78, y: -276 }, { x: -26, y: -292 }, { x: 26, y: -292 }, { x: 78, y: -276 }];
    var ESC_DENTRO = 0.6, ESC_FILA = 0.8;
    var FILA_Y = 702, HIT = 98;
    var FILAS = { 3: { x: [590, 800, 1010], esc: 0.8 }, 4: { x: [485, 695, 905, 1115], esc: 0.8 }, 5: { x: [440, 620, 800, 980, 1160], esc: 0.72 } };
    /* Actividad 2: la mesa baja con sus platos y las tarjetas de opciones. */
    var MESA = { x: 800, y: 500 }, PLATOS = { 3: [560, 800, 1040], 4: [500, 700, 900, 1100] }, PLATO_Y = 655, TARJ_X = [560, 800, 1040], TARJ_Y = 800;
    /* Actividad 3: círculos de lugar (en el mundo) por disposición, sus colores y las burbujas de espera. */
    var LUGARES = {
        linea2: [[600, 670], [1000, 670]],
        linea3: [[520, 670], [800, 670], [1080, 670]],
        triangulo: [[560, 600], [800, 750], [1040, 600]],
        cuadro: [[580, 595], [1020, 595], [580, 755], [1020, 755]]
    };
    var COL_LUGAR = [0xff6b6b, 0x4dabf7, 0xfcc419, 0xb197fc];
    var BURBUJAS = { 2: [680, 920], 3: [560, 800, 1040], 4: [500, 700, 900, 1100] }, BURBUJA_Y = 392;
    var MAPA = { x: 1390, y: 318 };
    /* Actividad 4: cesta especial, punto de presentación, ranuras y repisa. */
    var CESTA4 = { x: 430, y: 700 }, PRESENTA = { x: 870, y: 390 }, RANURAS4 = { 2: [745, 1005], 3: [640, 870, 1100] }, RANURA_Y = 670, REPISA = { x: 870, y: 470 };
    var MEDALLAS = ["medalla_mochila", "medalla_lupa", "medalla_flor", "medalla_cesta"];
    var PRO = { cielo: 0, rayos: 1, sol: 1.1, nube: 2, lejos: 3, pajaro: 3.5, cerca: 4, cesped: 5, piedra: 5.5, arbusto: 6, flor: 6.2, tronco: 6.5, copa: 7,
        mantelSombra: 8, mantel: 9, mantelLuz: 9.5, cesta: 10, brilloMo: 10.8, sombraMo: 11, correa: 12, forro: 12.5, interior: 13, dentro: 14, cuerpo: 15,
        tapa: 16, cierre: 16.5, sombraObj: 19, obj: 20, volando: 22, mariposa: 25, hoja: 26, mota: 27, frente: 30, guirnalda: 40, medalla: 41, fx: 45, texto: 46, luz: 50 };
    var C = { oro: 0xffd43b, rosa: 0xff8fab, violeta: 0xb197fc, cian: 0x66d9e8, blanco: 0xffffff, calido: 0xfff3bf };
    var FIESTA = [0xff6b6b, 0xfcc419, 0x51cf66, 0x339af0, 0xcc5de8, 0xff922b];
    var cb = {};
    var S = { cfg: null, juego: {} };
    var juego = null, escena = null, el = null, espera = null;

    function emitir(n, d) { if (cb[n]) { try { cb[n](d); } catch (e) { console.error("[Picnic] evento " + n, e); } } }
    function sonar(n, a) { var s = global.SonidosPicnic; if (s && typeof s[n] === "function") { try { s[n](a); } catch (e) { /* sin audio */ } } }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function azar(a, b) { return a + Math.random() * (b - a); }
    function dist(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
    function bez(a, c, b, t) { var u = 1 - t; return u * u * a + 2 * u * t * c + t * t * b; }

    class Escena extends Phaser.Scene {
        constructor() { super({ key: "picnic" }); }

        create() {
            escena = this;
            var self = this;
            G.claves().forEach(function (k) { if (!self.textures.exists(k)) self.textures.addCanvas(k, G.lienzo(k)); });
            this.t = 0; this.viento = 0; this.luz = 0; this.entradaOn = false; this.ayudaAuto = true; this.tQuieto = 0; this.ocupado = false;
            this.fase = "nada"; this.pausado = false; this.saltosHechos = 0; this.ultimoToque = 0;
            this.modo = "elegir"; this.destinos = []; this.agarre = null; this.sel = null; this.escFila = ESC_FILA; this.nFila = 4; this.act = "intruso";
            this.armarParque(); this.armarMantel(); this.armarMochila(); this.armarDecorados(); this.armarObjetos(); this.armarGuirnalda(); this.armarEmisores(); this.armarMano(); this.armarPuntos();
            this.input.on("pointerdown", function (p) { self.bajar(p.x, p.y); });
            this.input.on("pointermove", function (p) { self.mover(p.x, p.y); });
            this.input.on("pointerup", function (p) { self.subir(p.x, p.y); });
            this.input.on("pointerupoutside", function (p) { self.subir(p.x, p.y); });
            if (espera) { var r = espera; espera = null; r(true); }
        }

        // ---------------------------------------------------------------- ayudas
        img(k, x, y) { return this.add.image(x, y, this.textures.exists(k) ? k : "punto"); }
        /** Tween con respaldo por tiempo: resuelve aunque la pestaña esté oculta. */
        tw(cfg) {
            var self = this;
            // valores con los que debe quedar (si el respaldo salta antes que el tween, se fijan a mano)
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
        rotulo(texto, x, y, col) {
            var t = this.add.text(x, y, texto, { fontFamily: "Fredoka, Arial Rounded MT Bold, Arial", fontSize: "54px", fontStyle: "700", color: col || "#fff3bf", stroke: "#08515e", strokeThickness: 10 })
                .setOrigin(0.5).setDepth(PRO.texto).setScale(0.3).setAngle(-8);
            this.tw({ targets: t, scale: 1, angle: 4, duration: 320, ease: "Back.easeOut" });
            this.tw({ targets: t, alpha: 0, y: y - 40, delay: 750, duration: 420 }).then(function () { t.destroy(); });
        }

        // ---------------------------------------------------------------- parque (capas)
        armarParque() {
            var self = this, B = Phaser.BlendModes;
            this.img("cielo", W / 2, H / 2).setDepth(PRO.cielo);
            this.rayos = this.img("rayos", 1300, 180).setDepth(PRO.rayos).setAlpha(0.85);
            this.sol = this.img("sol", 1300, 180).setDepth(PRO.sol);
            this.nubes = [];
            [[200, 110, 0.9, 9], [700, 70, 0.7, 6], [1050, 200, 0.6, 12], [1500, 120, 0.8, 8]].forEach(function (n) {
                self.nubes.push({ im: self.img("nube", n[0], n[1]).setDepth(PRO.nube).setScale(n[2]), x: n[0], y: n[1], v: n[3] });
            });
            this.img("colinas_lejos", W / 2, 560).setOrigin(0.5, 1).setDepth(PRO.lejos);
            this.img("colinas_cerca", W / 2, 600).setOrigin(0.5, 1).setDepth(PRO.cerca);
            this.img("cesped", 0, 480).setOrigin(0, 0).setDepth(PRO.cesped);
            [[190, 566, 0.7], [118, 760, 1], [1330, 560, 0.55], [1450, 790, 0.9], [560, 532, 0.45]].forEach(function (p) { self.img("piedra", p[0], p[1]).setDepth(PRO.piedra).setScale(p[2]); });
            // árboles: la copa se mece sobre el tronco
            this.arboles = [];
            [[130, 610, 1, "copa", 0], [1480, 600, 0.92, "copa2", 2.1]].forEach(function (a) {
                self.img("tronco", a[0], a[1]).setOrigin(0.5, 1).setDepth(PRO.tronco).setScale(a[2]);
                var copa = self.img(a[3], a[0], a[1] - 400 * a[2]).setOrigin(0.5, 0.86).setDepth(PRO.copa).setScale(a[2]);
                self.arboles.push({ copa: copa, f: a[4], x: a[0], y: a[1] - 300 * a[2] });
            });
            this.arbustos = [];
            [[330, 604, 0.9], [1262, 612, 0.8], [40, 735, 1.05], [1590, 700, 0.9], [980, 528, 0.5]].forEach(function (p, i) {
                self.arbustos.push({ im: self.img("arbusto", p[0], p[1]).setOrigin(0.5, 1).setDepth(PRO.arbusto).setScale(p[2]), s: p[2], f: i * 1.3, golpe: 0 });
            });
            this.flores = [];
            var cl = ["flor_roja", "flor_amarilla", "flor_morada", "flor_blanca"];
            [[200, 660, 1], [255, 700, 0.9], [168, 742, 1.1], [300, 760, 1], [240, 610, 0.75], [1330, 668, 1], [1395, 720, 1.1], [1440, 650, 0.85], [1300, 760, 0.95],
             [1520, 760, 1.1], [520, 540, 0.55], [600, 534, 0.5], [1010, 534, 0.5], [1090, 540, 0.55], [430, 590, 0.7], [1180, 640, 0.75]].forEach(function (p, i) {
                self.flores.push({ im: self.img(cl[i % 4], p[0], p[1]).setOrigin(0.5, 1).setDepth(PRO.flor).setScale(p[2]), x: p[0], y: p[1], f: i * 0.9, golpe: 0 });
            });
            this.mariposas = [];
            [[400, 420, "mariposa_a"], [1180, 380, "mariposa_b"], [760, 250, "mariposa_a"], [1420, 520, "mariposa_b"]].forEach(function (m, i) {
                self.mariposas.push({ im: self.img(m[2], m[0], m[1]).setDepth(PRO.mariposa).setScale(0.75), cx: m[0], cy: m[1], f: i * 1.7, huye: 0, hx: 0, hy: 0, x: m[0], y: m[1] });
            });
            this.pajaros = [];
            for (var b = 0; b < 2; b++) this.pajaros.push({ im: this.img("pajaro", -100, 0).setDepth(PRO.pajaro).setScale(0.8).setVisible(false), x: -100, y: 0, v: 0, espera: azar(2, 7) + b * 5, f: b });
            this.hojas = [];
            for (var h = 0; h < 12; h++) this.hojas.push({ im: this.img("hoja", -50, -50).setDepth(PRO.hoja).setVisible(false), activa: false });
            this.tHoja = 0;
            this.motas = [];
            for (var m = 0; m < 20; m++) this.motas.push({ im: this.img("mota", azar(0, W), azar(300, 860)).setDepth(PRO.mota).setBlendMode(B.ADD).setTint(m % 2 ? C.calido : C.blanco).setScale(azar(0.4, 0.9)), v: azar(8, 22), f: azar(0, 6), x0: 0 });
            this.motas.forEach(function (mo) { mo.x0 = mo.im.x; });
            this.img("primer_plano", W / 2, H).setOrigin(0.5, 1).setDepth(PRO.frente);
            this.velo = this.img("blanco", W / 2, H / 2).setScale(W / 4, H / 4).setTint(0xfff0b3).setBlendMode(B.ADD).setAlpha(0).setDepth(PRO.luz);
        }

        // ---------------------------------------------------------------- mantel y cesta
        armarMantel() {
            this.img("mantel_sombra", 800 + 30, 520 + 10).setOrigin(0.5, 0).setDepth(PRO.mantelSombra);
            this.mantel = this.img("mantel", 800, 520).setOrigin(0.5, 0).setDepth(PRO.mantel);
            this.mantelLuz = this.img("mantel_luz", 800, 520).setOrigin(0.5, 0).setDepth(PRO.mantelLuz).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.4);
            this.img("sombra", 1185, 612).setDepth(PRO.cesta - 0.1).setScale(0.85, 0.7);
            this.cesta = this.img("cesta", 1185, 616).setOrigin(0.5, 1).setDepth(PRO.cesta).setScale(0.7);
        }

        // ---------------------------------------------------------------- la mochila (piezas que se mueven juntas)
        armarMochila() {
            var B = Phaser.BlendModes;
            this.mo = { x: BASE.x, y: BASE.y, dy: 0, sx: 1, sy: 1, ang: 0, tapaK: 1, zipT: 1, correa: 0, correaV: 0, brillo: 0, visible: true };
            this.moBrillo = this.img("resplandor", 0, 0).setDepth(PRO.brilloMo).setBlendMode(B.ADD).setTint(0xfff3bf).setAlpha(0);
            this.moSombra = this.img("sombra", 0, 0).setDepth(PRO.sombraMo);
            this.correaI = this.img("correa", 0, 0).setOrigin(0.5, 0.03).setDepth(PRO.correa);
            this.correaD = this.img("correa", 0, 0).setOrigin(0.5, 0.03).setDepth(PRO.correa).setFlipX(true);
            this.forro = this.img("mochila_forro", 0, 0).setOrigin(0.5, 110 / 150).setDepth(PRO.forro);
            this.interior = this.img("mochila_interior", 0, 0).setOrigin(0.5, 0.5).setDepth(PRO.interior);
            this.cuerpo = this.img("mochila_cuerpo", 0, 0).setOrigin(0.5, 1).setDepth(PRO.cuerpo);
            this.tapa = this.img("mochila_tapa", 0, 0).setOrigin(0.5, 110 / 150).setDepth(PRO.tapa);
            this.cierre = this.img("cierre", 0, 0).setOrigin(0.5, 0.08).setDepth(PRO.cierre);
        }
        /** Punto local de la mochila (en px del lienzo del cuerpo, origen abajo al centro) → mundo. */
        L(lx, ly) {
            var m = this.mo, px = lx * MS * m.sx, py = ly * MS * m.sy, c = Math.cos(m.ang), s = Math.sin(m.ang);
            return { x: m.x + px * c - py * s, y: m.y + m.dy + px * s + py * c };
        }
        boca() { return this.L(0, BOCA_Y); }
        colocarMochila(dt) {
            var m = this.mo, sx = MS * m.sx, sy = MS * m.sy, p;
            // correas: un resorte que se balancea con los saltos
            m.correaV += (-m.correa * 40 - m.correaV * 5) * dt; m.correa += m.correaV * dt;
            p = this.L(0, 0); this.cuerpo.setPosition(p.x, p.y).setScale(sx, sy).setRotation(m.ang);
            p = this.L(0, BOCA_Y); this.interior.setPosition(p.x, p.y).setScale(sx, sy).setRotation(m.ang);
            var k = m.tapaK;
            this.tapa.setVisible(m.visible && k > 0.5);
            if (k > 0.5) { p = this.L(0, BOCA_Y); this.tapa.setPosition(p.x, p.y).setScale(sx, sy * (k - 0.5) * 2).setRotation(m.ang); }
            this.forro.setVisible(m.visible && k < 0.5);
            if (k < 0.5) { p = this.L(0, BOCA_Y - 24); this.forro.setPosition(p.x, p.y).setScale(sx * 0.98, sy * 0.62 * (1 - k * 2)).setRotation(m.ang); }
            p = this.L(-124, -248); this.correaI.setPosition(p.x, p.y).setScale(sx, sy).setRotation(m.ang + 0.1 + m.correa);
            p = this.L(124, -248); this.correaD.setPosition(p.x, p.y).setScale(sx, sy).setRotation(m.ang - 0.1 - m.correa * 0.8);
            var th = Math.PI * (1 - m.zipT);
            p = this.L(Math.cos(th) * 112, BOCA_Y + Math.sin(th) * 30 + 6);
            this.cierre.setPosition(p.x, p.y).setScale(sx).setRotation(m.ang + Math.sin(this.t * 3) * 0.08 + m.correa * 0.6);
            p = this.L(0, -150);
            var lb = 0.25 + m.brillo * 0.75;
            this.moBrillo.setPosition(p.x, p.y).setScale(2.4 + Math.sin(this.t * 3) * 0.08).setAlpha(m.visible ? lb * (0.45 + m.brillo * 0.4) : 0);
            var alto = Math.min(0.5, Math.max(0, -m.dy / 160));
            this.moSombra.setPosition(m.x, m.y + 6).setScale(1.55 * (1 - alto) * m.sx, 1.1 * (1 - alto)).setAlpha(0.9 - alto);
            [this.cuerpo, this.interior, this.correaI, this.correaD, this.cierre, this.moSombra].forEach(function (o) { o.setVisible(m.visible); });
        }
        apretar(f) {
            var m = this.mo; f = f || 1;
            m.correaV += 1.5 * f;
            return this.tw({ targets: m, sx: 1 + 0.07 * f, sy: 1 - 0.09 * f, duration: 110, yoyo: true, ease: "Sine.easeOut" }).then(function () { m.sx = 1; m.sy = 1; });
        }

        // ---------------------------------------------------------------- juguetes
        armarObjetos() {
            var self = this;
            this.obj = {};
            G.claves().filter(function (k) { return k.indexOf("obj_") === 0; }).map(function (k) { return k.slice(4); }).forEach(function (id) {
                var o = { id: id, x: -300, y: -300, esc: ESC_FILA, rot: 0, alpha: 1, flip: 1, ly: 0, lx: 0, bob: 0, f: Math.random() * 6, estado: "oculto", dentro: 0, fila: -1, ox: 0, oy: 0,
                    toca: false, suelo: null, burb: 0, casa: null, lugar: -1 };
                o.burbuja = self.img("burbuja", 0, 0).setDepth(PRO.obj + 0.3).setVisible(false);
                o.sombra = self.img("sombra", 0, 0).setDepth(PRO.sombraObj).setVisible(false);
                o.halo = self.img("halo", 0, 0).setDepth(PRO.obj - 0.2).setBlendMode(Phaser.BlendModes.ADD).setTint(C.calido).setAlpha(0).setVisible(false);
                o.im = self.img("obj_" + id, 0, 0).setDepth(PRO.obj).setVisible(false);
                o.haloA = 0;
                self.obj[id] = o;
            });
            this.globoIm = this.img("globo", 0, 0).setOrigin(0.5, 1).setDepth(PRO.volando + 1).setVisible(false);
        }
        colocarObjetos() {
            var self = this, m = this.mo;
            Object.keys(this.obj).forEach(function (id) {
                var o = self.obj[id];
                if (o.estado === "oculto") { o.im.setVisible(false); o.sombra.setVisible(false); o.halo.setVisible(false); o.burbuja.setVisible(false); return; }
                if (o.estado === "dentro") {
                    var d = self.dentroPos(o.dentro), p = self.L(d.x, d.y);
                    o.x = p.x; o.y = p.y + Math.sin(self.t * 2.4 + o.f) * 2; o.rot = m.ang + Math.sin(self.t * 1.7 + o.f) * 0.05;
                    o.im.setVisible(m.tapaK < 0.72 && m.visible).setDepth(PRO.dentro - (o.dentro === 1 ? 0.1 : 0));
                    o.sombra.setVisible(false);
                    o.im.setPosition(o.x, o.y).setScale(ESC_DENTRO * MS * m.sx * o.flip, ESC_DENTRO * MS * m.sy).setRotation(o.rot);
                    o.halo.setVisible(false);
                    return;
                }
                var quieto = o.estado === "fila" || o.estado === "suelto" || o.estado === "mesa" || o.estado === "opcion" || o.estado === "lugar";
                var bob = quieto ? Math.sin(self.t * 2.2 + o.f) * (o.burb > 0.5 ? 7 : 3) : 0;
                var y = o.y + o.ly + bob, x = o.x + o.lx;
                o.im.setVisible(true).setAlpha(o.alpha).setPosition(x, y).setScale(o.esc * o.flip, o.esc * (quieto ? 1 + Math.sin(self.t * 2.2 + o.f) * 0.012 : 1)).setRotation(o.rot);
                var suelo = o.estado === "fila" ? FILA_Y + 82 : o.suelo;
                o.sombra.setVisible(suelo != null && o.alpha > 0.1 && o.burb < 0.5);
                if (suelo != null) { var lev = Math.max(0, suelo - 82 - o.y - o.ly) / 160; lev = Math.min(0.9, lev); o.sombra.setPosition(o.x, suelo).setScale(o.esc / 0.8 * 0.95 * (1 - lev * 0.5), o.esc / 0.8 * 0.8 * (1 - lev * 0.5)).setAlpha(0.8 * o.alpha * (1 - lev)); }
                o.burbuja.setVisible(o.burb > 0.01).setPosition(x, y).setAlpha(o.burb * o.alpha).setScale(o.esc / 0.6 * 0.82 * (1 + Math.sin(self.t * 3 + o.f) * 0.03), o.esc / 0.6 * 0.82 * (1 - Math.sin(self.t * 3 + o.f) * 0.03));
                o.halo.setVisible(o.haloA > 0.01).setPosition(x, y).setAlpha(o.haloA).setScale(o.esc * 1.25 + Math.sin(self.t * 6) * 0.03);
            });
        }
        filaPos(i) { var f = FILAS[this.nFila] || FILAS[4]; return { x: f.x[i], y: FILA_Y }; }
        dentroPos(i) { var D = (this.guardados || []).length > 3 ? DENTRO4 : DENTRO3; return D[i] || D[1]; }

        // ---------------------------------------------------------------- guirnalda e insignias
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
                    polvo: em("mota", 0xfff4e0, { blendMode: B.NORMAL, speed: { min: 40, max: 160 }, angle: { min: 180, max: 360 }, scale: { start: 1.4, end: 0.3 }, alpha: { start: 0.8, end: 0 }, gravityY: 60, lifespan: { min: 500, max: 900 } }),
                    nube: em("resplandor", [0xe5dbff, 0xffffff], { blendMode: B.NORMAL, speed: { min: 20, max: 110 }, scale: { start: 0.25, end: 0.55 }, alpha: { start: 0.8, end: 0 }, gravityY: -30, lifespan: { min: 600, max: 1100 } })
                };
            } catch (e) { this.em = {}; }
        }

        // ---------------------------------------------------------------- entrada
        hitObjeto(x, y) {
            var self = this, mejor = null, dm = 1e9;
            Object.keys(this.obj).forEach(function (id) {
                var o = self.obj[id];
                if (!o.toca || o.estado === "oculto") return;
                var d = dist(x, y, o.x, o.y + o.ly);
                if (d < HIT * (o.esc / 0.8) * 1.05 && d < dm) { dm = d; mejor = o; }
            });
            return mejor;
        }
        bajar(x, y) {
            this.tQuieto = 0;
            if (this.pausado) return;
            if (this.entradaOn && !this.ocupado && this.fase === "elegir") {
                var o = this.hitObjeto(x, y);
                if (this.modo === "colocar") {
                    if (o) { this.agarrar(o, x, y); return; }
                    var dd = this.sel && this.destinoCerca(x, y, 140);
                    if (dd) { var s0 = this.sel; this.soltarSel(); this.pedirColocar(s0, dd); return; }
                } else if (o) { this.seleccionar(o); return; }
            }
            this.reaccionar(x, y);
        }
        mover(x, y) {
            var c = this.game && this.game.canvas;
            if (!c) return;
            if (this.act === "escondido" && this.lupa && this.lupa.sigue && x > 0) { this.lupa.tx = x + 40; this.lupa.ty = y - 40; }
            var a = this.agarre;
            if (a) {
                if (!a.mov && dist(x, y, a.x0, a.y0) > 16) { a.mov = true; this.soltarSel(); sonar("elegir"); }
                if (a.mov) { a.o.x = x; a.o.y = y - 10; a.o.ly = 0; this.resaltarDestino(this.destinoCerca(a.o.x, a.o.y + 40, 150)); }
                return;
            }
            var sobre = this.entradaOn && !this.ocupado && this.fase === "elegir" && !!this.hitObjeto(x, y);
            var cur = sobre ? (this.modo === "colocar" ? "grab" : "pointer") : "default";
            if (c.style.cursor !== cur) c.style.cursor = cur;
        }
        subir(x, y) {
            var a = this.agarre;
            if (!a) return;
            this.agarre = null;
            this.resaltarDestino(null);
            var o = a.o;
            if (!a.mov) {
                // un toque: queda elegido; el siguiente toque en un lugar lo lleva allí
                o.x = a.ox; o.y = a.oy;
                if (this.sel === o) { this.soltarSel(); return; }
                this.soltarSel();
                this.sel = o; sonar("elegir");
                this.tw({ targets: o, haloA: 0.9, ly: -26, duration: 180, ease: "Back.easeOut" });
                this.destinos.forEach(function (d) { if (d.libre) d.pulso = 1; });
                return;
            }
            var d = this.destinoCerca(o.x, o.y + 40, 150);
            if (d) this.pedirColocar(o, d);
            else this.volverACasa(o, false);
        }
        agarrar(o, x, y) {
            this.agarre = { o: o, x0: x, y0: y, ox: o.x, oy: o.y, mov: false };
            o.estado = "arrastrado"; o.im.setDepth(PRO.volando); o.burbuja.setDepth(PRO.volando + 0.3);
            this.tweens.killTweensOf(o);
            o.haloA = 0.8;
            if (o.burb > 0.5) { this.chis("blanco", o.x, o.y, 10); sonar("pop"); this.tw({ targets: o, burb: 0, duration: 160 }); }
        }
        soltarSel() {
            var o = this.sel;
            this.sel = null;
            this.destinos.forEach(function (d) { d.pulso = 0; });
            if (o && o.estado !== "lugar") this.tw({ targets: o, haloA: 0, ly: 0, duration: 200 });
        }
        destinoCerca(x, y, r) {
            var mejor = null, dm = r || 140;
            this.destinos.forEach(function (d) { if (!d.libre) return; var k = dist(x, y, d.x, d.y); if (k < dm) { dm = k; mejor = d; } });
            return mejor;
        }
        resaltarDestino(d) { this.destinos.forEach(function (x) { x.sobre = x === d ? 1 : 0; }); }
        pedirColocar(o, d) {
            this.ocupado = true;
            o.estado = "arrastrado";
            emitir("colocar", { id: o.id, destino: d.i, lugar: d.i, ranura: d.i });
        }
        /** El parque reacciona al dedo: chispas y pétalos, la flor o el arbusto más cercano se sacude, una mariposa se acerca. */
        reaccionar(x, y) {
            var ahora = Date.now();
            if (ahora - this.ultimoToque < 160) return;
            this.ultimoToque = ahora;
            this.chis("blanco", x, y, 7);
            this.chis("petalos", x, y, 4);
            sonar("toque");
            this.flores.forEach(function (f) { if (dist(x, y, f.x, f.y - 30) < 140) f.golpe = 1; });
            this.arbustos.forEach(function (a) { if (dist(x, y, a.im.x, a.im.y - 60) < 170) a.golpe = 1; });
            var cerca = null, dm = 1e9;
            this.mariposas.forEach(function (m) { var d = dist(x, y, m.x, m.y); if (d < dm) { dm = d; cerca = m; } });
            if (cerca && dm < 520) { cerca.hx = (x - cerca.cx) * 0.6; cerca.hy = (y - cerca.cy) * 0.6; cerca.huye = -1.2; }
        }

        // ---------------------------------------------------------------- reto 1
        prepararIntruso(guardados) {
            var self = this, m = this.mo;
            this.tweens.killTweensOf(m);
            Object.assign(m, { x: BASE.x, y: BASE.y, dy: 0, sx: 1, sy: 1, ang: 0, tapaK: 1, zipT: 1, brillo: 0, visible: true });
            this.guardados = (guardados || []).slice();
            this.nFila = this.guardados.length + 1;
            this.escFila = (FILAS[this.nFila] || FILAS[4]).esc;
            this.modo = "elegir";
            this.reiniciarObjetos();
            this.globoIm.setVisible(false);
            this.saltosHechos = 0;
            this.fase = "nada";
        }
        reiniciarObjetos() {
            var self = this;
            this.destinos = []; this.sel = null; this.agarre = null;
            Object.keys(this.obj).forEach(function (id) {
                var o = self.obj[id]; self.tweens.killTweensOf(o);
                Object.assign(o, { estado: "oculto", ly: 0, lx: 0, rot: 0, alpha: 1, flip: 1, haloA: 0, esc: ESC_FILA, toca: false, suelo: null, burb: 0, casa: null, lugar: -1, fila: -1 });
                o.halo.setTint(C.calido); o.im.setDepth(PRO.obj);
            });
        }
        /** Zoe señala la mochila: brilla y suelta chispas. */
        senalarMochila() {
            var m = this.mo, b = this.boca();
            this.tw({ targets: m, brillo: 1, duration: 400, yoyo: true, hold: 600 });
            this.chis("oro", b.x, b.y - 40, 14);
            this.onda(b.x, b.y - 40, C.oro, 2.4, 800);
            sonar("brillo");
        }
        async abrir(magia) {
            var m = this.mo, self = this, b;
            if (m.tapaK < 0.01) return;
            sonar("zip");
            this.rotulo("¡Zzip!", this.boca().x + 170, this.boca().y - 60);
            await this.tw({ targets: m, zipT: 0, duration: 650, ease: "Sine.easeInOut" });
            m.correaV += 2;
            sonar(magia ? "abrirMagia" : "abrir");
            b = this.boca();
            this.chis(magia ? "magia" : "oro", b.x, b.y - 20, magia ? 26 : 14);
            if (magia) { this.onda(b.x, b.y - 30, C.violeta, 3, 900); this.luzPulso(0.18, 0xe5dbff); }
            this.tw({ targets: m, brillo: 1, duration: 300, yoyo: true, hold: 500 });
            await this.tw({ targets: m, tapaK: 0, duration: 520, ease: "Back.easeOut" });
            void self;
        }
        async cerrar() {
            var m = this.mo;
            if (m.tapaK > 0.99) return;
            sonar("tapa");
            await this.tw({ targets: m, tapaK: 1, duration: 480, ease: "Sine.easeInOut" });
            this.apretar(0.6);
            sonar("zip");
            this.rotulo("¡Zzip!", this.boca().x - 170, this.boca().y - 70);
            await this.tw({ targets: m, zipT: 1, duration: 760, ease: "Sine.easeInOut" });
            this.chis("blanco", this.cierre.x, this.cierre.y, 8);
        }
        /** Un juguete entra volando a la mochila; cada uno a su manera. */
        async guardar(id, i) {
            var o = this.obj[id], self = this, b = this.boca(), d = this.dentroPos(i), meta = this.L(d.x, d.y);
            var tipo = ({ pelota: "rebote", bloque: "rebote", galleta: "rebote", tambor: "rebote", carro: "rueda", zapato: "rueda", cometa: "planeo", flor: "planeo", gorra: "planeo", muneca: "espiral", pato: "espiral" })[id] || "curva";
            var arriba = { x: meta.x, y: b.y - 130 };
            o.estado = "volando"; o.alpha = 1; o.esc = 0.9; o.rot = 0; o.ly = 0; o.lx = 0; o.flip = 1;
            o.im.setDepth(PRO.volando);
            this.mo.brillo = 0.6;
            if (tipo === "rebote") {
                var suelo = { x: 1080, y: 728 };
                o.x = 1340; o.y = -120; sonar("silbido");
                await this.anim(620, function (t) { o.x = 1340 + (suelo.x - 1340) * t; o.y = -120 + (suelo.y + 120) * t * t; o.rot = t * 4; }, "Linear");
                sonar("rebote"); this.chis("polvo", suelo.x, suelo.y + 70, 10); this.florGolpe(suelo.x, 200);
                await this.tw({ targets: o, esc: 0.78, duration: 90, yoyo: true });
                await this.anim(760, function (t) { o.x = bez(suelo.x, (suelo.x + arriba.x) / 2 + 60, arriba.x, t); o.y = bez(suelo.y, arriba.y - 130, arriba.y, t); o.rot = 4 + t * 3; o.esc = 0.9 - t * 0.1; }, "Sine.easeOut");
            } else if (tipo === "rueda") {
                var pista = { x: 1060, y: 752 };
                o.x = 1760; o.y = pista.y; o.esc = 0.82; sonar("motor");
                await this.anim(1150, function (t) { o.x = 1760 + (pista.x - 1760) * t; o.y = pista.y + Math.abs(Math.sin(t * 22)) * -5; o.rot = Math.sin(t * 22) * 0.02; }, "Sine.easeOut");
                this.chis("polvo", pista.x + 70, pista.y + 60, 6);
                sonar("salto");
                await this.anim(720, function (t) { o.x = bez(pista.x, (pista.x + arriba.x) / 2 + 40, arriba.x, t); o.y = bez(pista.y, arriba.y - 120, arriba.y, t); o.rot = -0.3 * Math.sin(t * Math.PI); }, "Sine.easeOut");
            } else if (tipo === "planeo") {
                // baja planeando desde el cielo, meciéndose de lado a lado
                o.x = arriba.x - 260; o.y = -140; sonar("silbido");
                await this.anim(1500, function (t) { o.x = arriba.x - 260 * (1 - t) + Math.sin(t * Math.PI * 3) * 90 * (1 - t); o.y = -140 + (arriba.y + 140) * t; o.rot = Math.sin(t * Math.PI * 3) * 0.4 * (1 - t); }, "Sine.easeOut");
            } else if (tipo === "espiral") {
                // aparece en un remolino de chispas a la izquierda y llega dando vueltas
                var cx0 = 300, cy0 = 300;
                o.x = cx0; o.y = cy0; o.alpha = 0; sonar("silbido"); this.chis("magia", cx0, cy0, 14);
                await this.anim(1400, function (t) { var r = 120 * (1 - t), a = t * Math.PI * 4; o.alpha = Math.min(1, t * 3); o.x = cx0 + (arriba.x - cx0) * t + Math.cos(a) * r; o.y = cy0 + (arriba.y - cy0) * t + Math.sin(a) * r * 0.6; o.rot = Math.sin(a) * 0.25; }, "Sine.easeInOut");
            } else {
                // curva amplia desde la derecha, girando despacio
                var ini = { x: 1720, y: 380 }, ctl = { x: 1260, y: 150 };
                o.x = ini.x; o.y = ini.y; sonar("silbido");
                await this.anim(1350, function (t) { o.x = bez(ini.x, ctl.x, arriba.x, t); o.y = bez(ini.y, ctl.y, arriba.y, t); o.rot = Math.sin(t * Math.PI * 2) * 0.35; }, "Sine.easeInOut");
            }
            // se queda quieto y grande sobre la boca para que el niño lo mire bien
            o.rot = 0; o.alpha = 1;
            o.halo.setTint(C.calido);
            this.tw({ targets: o, haloA: 0.7, duration: 200 });
            await this.tw({ targets: o, esc: 1.0, duration: 260, ease: "Back.easeOut" });
            sonar("brillo");
            await sleep(900);
            this.tw({ targets: o, haloA: 0, duration: 200 });
            // cae dentro de la boca
            var esc0 = o.esc;
            await this.anim(380, function (t) {
                var q = self.L(d.x, d.y);
                o.x = arriba.x + (q.x - arriba.x) * t; o.y = arriba.y + (q.y - arriba.y) * t * t;
                o.esc = esc0 + (ESC_DENTRO * MS - esc0) * t; o.rot *= 0.9;
                if (t > 0.55) o.im.setDepth(PRO.dentro);
            }, "Linear");
            o.estado = "dentro"; o.dentro = i;
            sonar("guardar");
            this.apretar(1);
            b = this.boca();
            this.chis("oro", b.x + d.x * MS, b.y - 10, 12);
            this.onda(b.x, b.y - 10, C.calido, 1.6, 600);
            this.mo.brillo = 0;
        }
        florGolpe(x, r) { this.flores.forEach(function (f) { if (Math.abs(f.x - x) < r) f.golpe = 1; }); }
        luzPulso(a, col) { this.velo.setTint(col || 0xfff0b3); this.tweens.killTweensOf(this.velo); this.velo.setAlpha(0); this.tw({ targets: this.velo, alpha: a || 0.2, duration: 260, yoyo: true, hold: 300 }); }
        /** n saltitos traviesos de la mochila cerrada (con música de suspenso juguetona). */
        async saltitos(n) {
            var m = this.mo, self = this;
            this.saltosHechos = 0;
            sonar("suspenso");
            await sleep(350);
            for (var k = 0; k < n; k++) {
                var lado = k % 2 ? -1 : 1;
                await this.tw({ targets: m, sy: 0.86, sx: 1.08, duration: 170, ease: "Sine.easeOut" });
                sonar("saltito");
                m.correaV -= 3;
                this.viento = Math.min(1.4, this.viento + 0.9);
                await this.tw({ targets: m, dy: -78, sy: 1.1, sx: 0.93, ang: 0.1 * lado, duration: 300, ease: "Quad.easeOut" });
                this.chis("oro", this.boca().x, this.boca().y - 40, 6);
                await this.tw({ targets: m, dy: 0, sy: 1, sx: 1, ang: 0, duration: 260, ease: "Quad.easeIn" });
                this.saltosHechos++;
                sonar("pum");
                m.correaV += 3;
                this.chis("polvo", m.x - 80, m.y + 6, 6); this.chis("polvo", m.x + 80, m.y + 6, 6);
                this.cameras.main.shake(140, 0.003);
                this.asustarMariposas();
                this.florGolpe(m.x, 700);
                this.arbustos.forEach(function (a) { a.golpe = 0.7; });
                await this.tw({ targets: m, sy: 0.84, sx: 1.12, duration: 100, yoyo: true, ease: "Sine.easeOut" });
                m.sx = 1; m.sy = 1;
                await sleep(260);
            }
            // queda quieta un momento
            await sleep(700);
            void self;
        }
        asustarMariposas() { var m = this.mo; this.mariposas.forEach(function (b) { var dx = b.cx - m.x, dy = b.cy - m.y, d = Math.max(60, Math.sqrt(dx * dx + dy * dy)); b.hx = dx / d * 160; b.hy = dy / d * 120 - 60; b.huye = 1; }); }
        /** Se abre mágicamente, salen los guardados a la fila (en orden) y después aparece el intruso. */
        async revelar(orden, intruso) {
            var self = this;
            this.fase = "revelar";
            await this.abrir(true);
            await sleep(250);
            var dentro = Object.keys(this.obj).filter(function (id) { return self.obj[id].estado === "dentro"; });
            var saltos = dentro.map(function (id, k) { return sleep(k * 330).then(function () { return self.saltarAFila(self.obj[id], orden.indexOf(id)); }); });
            await Promise.all(saltos);
            await sleep(450);
            await this.aparecerIntruso(this.obj[intruso], orden.indexOf(intruso));
            this.fase = "listo";
        }
        async saltarAFila(o, i) {
            var self = this, ini = { x: o.x, y: o.y }, meta = this.filaPos(Math.max(0, i)), e0 = ESC_DENTRO * MS, EF = this.escFila;
            o.estado = "volando"; o.im.setDepth(PRO.dentro);
            sonar("pop");
            this.apretar(0.6);
            await this.anim(720, function (t) {
                o.x = ini.x + (meta.x - ini.x) * t;
                o.y = ini.y + (meta.y - ini.y) * t - Math.sin(t * Math.PI) * 210;
                o.esc = e0 + (EF - e0) * t;
                o.rot = Math.sin(t * Math.PI) * 0.4 * (meta.x < ini.x ? -1 : 1);
                if (t > 0.25) o.im.setDepth(PRO.volando);
            }, "Sine.easeInOut");
            o.x = meta.x; o.y = meta.y; o.rot = 0; o.fila = i;
            o.estado = "fila"; o.toca = true; o.im.setDepth(PRO.obj);
            sonar("aterriza");
            this.chis("polvo", meta.x, meta.y + 80, 8);
            await this.tw({ targets: o, esc: EF * 0.9, duration: 90, yoyo: true });
            o.esc = EF;
        }
        async aparecerIntruso(o, i) {
            var self = this, b = this.boca(), meta = this.filaPos(i);
            sonar("misterio");
            this.chis("magia", b.x, b.y - 20, 30);
            this.onda(b.x, b.y - 30, C.violeta, 2.6, 900);
            this.luzPulso(0.2, 0xd0bfff);
            this.mo.brillo = 1;
            o.estado = "volando"; o.x = b.x; o.y = b.y - 10; o.esc = 0.1; o.alpha = 0; o.rot = 0; o.haloA = 0;
            o.halo.setTint(C.violeta);
            o.im.setDepth(PRO.volando);
            // sube girando desde la mochila, con un halo violeta
            await this.anim(1100, function (t) {
                o.y = b.y - 10 - 170 * Math.sin(t * Math.PI / 2);
                o.esc = 0.1 + (self.escFila * 1.05 - 0.1) * t; o.alpha = Math.min(1, t * 2);
                o.rot = t * Math.PI * 4; o.haloA = 0.85 * t;
                if (Math.random() < 0.35) self.chis("magia", o.x + azar(-50, 50), o.y + azar(-50, 50), 2);
            }, "Sine.easeOut");
            o.rot = 0;
            // flota hasta su lugar en la fila y aterriza con un ¡puf!
            var ini = { x: o.x, y: o.y };
            await this.anim(900, function (t) { o.x = ini.x + (meta.x - ini.x) * t; o.y = ini.y + (meta.y - ini.y) * t - Math.sin(t * Math.PI) * 80; o.rot = Math.sin(t * Math.PI * 3) * 0.12; }, "Sine.easeInOut");
            o.x = meta.x; o.y = meta.y; o.rot = 0; o.fila = i; o.estado = "fila"; o.toca = true; o.im.setDepth(PRO.obj); o.esc = this.escFila;
            sonar("puf");
            this.chis("nube", meta.x, meta.y + 40, 16);
            this.chis("magia", meta.x, meta.y, 14);
            this.mo.brillo = 0;
            await this.tw({ targets: o, haloA: 0, duration: 600 });
            o.halo.setTint(C.calido);
        }

        // ---------------------------------------------------------------- elegir
        async seleccionar(o, sinAviso) {
            this.ocupado = true;
            this.tQuieto = 0;
            this.mover(-1, -1);
            sonar("elegir");
            this.tweens.killTweensOf(o);
            this.tw({ targets: o, haloA: 0.9, duration: 160 });
            await this.tw({ targets: o, ly: -30, duration: 170, ease: "Back.easeOut" });
            await this.tw({ targets: o, rot: 0.14, duration: 70, yoyo: true, repeat: 1 });
            await this.tw({ targets: o, rot: -0.14, duration: 70, yoyo: true, repeat: 1 });
            o.rot = 0;
            if (!sinAviso) emitir("elegido", { id: o.id });
        }
        /** Respuesta incorrecta: vibra suave, brilla un poco y vuelve a su sitio. Se puede volver a intentar. */
        async error(id) {
            var o = this.obj[id];
            if (!o) { this.ocupado = false; return; }
            sonar("neutro");
            o.halo.setTint(0xa5d8ff);
            await this.tw({ targets: o, lx: 7, duration: 55, yoyo: true, repeat: 3 });
            o.lx = 0;
            this.tw({ targets: o, haloA: 0, duration: 400 });
            await this.tw({ targets: o, ly: 0, rot: 0, duration: 380, ease: "Bounce.easeOut" });
            o.halo.setTint(C.calido);
            this.ocupado = false;
        }
        /** Respuesta correcta: el oso se agita, da una pirueta, aparece un globito y se va volando; fiesta en el parque. */
        async acierto(id) {
            var o = this.obj[id], self = this, m = this.mo;
            this.fase = "acierto";
            sonar("acierto");
            o.halo.setTint(C.oro);
            this.tw({ targets: o, haloA: 1, duration: 200 });
            await this.tw({ targets: o, rot: 0.2, duration: 80, yoyo: true, repeat: 2 });
            o.rot = 0;
            sonar("pirueta");
            await this.anim(900, function (t) { o.rot = t * Math.PI * 2; o.flip = Math.cos(t * Math.PI * 2); o.ly = -30 - Math.sin(t * Math.PI) * 50; }, "Sine.easeInOut");
            o.rot = 0; o.flip = 1;
            this.fiesta(o.x, o.y + o.ly);
            // globito: crece desde la patita del oso
            var g = this.globoIm;
            g.setVisible(true).setScale(0).setPosition(o.x + 52, o.y + o.ly - 20).setDepth(PRO.volando + 1);
            sonar("globo");
            await this.tw({ targets: g, scale: 1, duration: 420, ease: "Back.easeOut" });
            // sale volando con el globo, meciéndose
            o.estado = "volando"; o.im.setDepth(PRO.volando);
            var x0 = o.x, y0 = o.y + o.ly;
            o.ly = 0;
            this.tw({ targets: m, dy: -26, duration: 180, yoyo: true, ease: "Sine.easeOut" });
            await this.anim(2400, function (t) {
                o.x = x0 + t * 360 + Math.sin(t * Math.PI * 3) * 40; o.y = y0 - t * t * 900; o.rot = Math.sin(t * Math.PI * 3) * 0.18;
                g.setPosition(o.x + 52 + Math.sin(t * 9) * 4, o.y - 20).setRotation(o.rot * 0.6);
                o.haloA = Math.max(0, 1 - t * 2);
                if (Math.random() < 0.3) self.chis("oro", o.x + azar(-40, 40), o.y + azar(0, 60), 1);
            }, "Sine.easeIn");
            g.setVisible(false);
            o.estado = "oculto"; o.haloA = 0; o.toca = false;
        }
        /** Confeti, estrellas, pétalos y chispas doradas; el parque se ilumina. */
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
        /** La mochila gana la medalla: sale de la boca y vuela al espacio i de la guirnalda. */
        async insignia(i) {
            var r = G.RANURAS[i], b = this.origenInsignia(i), self = this;
            if (!r) return;
            if (i === 0) this.apretar(1.2);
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
            // las mariposas se acercan a la insignia ganada
            this.mariposas.forEach(function (m, k) { m.hx = (r.x + (k - 1.5) * 70 - m.cx) * 0.9; m.hy = (r.y + 90 - m.cy) * 0.9; m.huye = -2.5; });
        }
        /** Pone sin animación las insignias ya ganadas (0..n-1). */
        insignias(n) {
            for (var i = 0; i < 4; i++) {
                if (i < n && !this.medallas[i]) {
                    var r = G.RANURAS[i];
                    var br = this.img("resplandor", r.x, r.y).setDepth(PRO.medalla).setBlendMode(Phaser.BlendModes.ADD).setTint(C.oro).setScale(0.85).setAlpha(0.35);
                    this.medallas[i] = { im: this.img(MEDALLAS[i] || "medalla", r.x, r.y).setDepth(PRO.medalla + 1).setScale(0.7), brillo: br };
                }
            }
        }
        /** Ayuda: los cuatro juguetes saltan suave, uno tras otro (no se señala la respuesta). */
        recordar() {
            var self = this, ids = Object.keys(this.obj).filter(function (id) { return self.obj[id].estado === "fila"; });
            ids.sort(function (a, b) { return self.obj[a].fila - self.obj[b].fila; });
            sonar("ayuda");
            ids.forEach(function (id, k) {
                setTimeout(function () { var o = self.obj[id]; if (o.estado !== "fila" || self.ocupado) return; self.tw({ targets: o, ly: -22, duration: 220, yoyo: true, ease: "Sine.easeOut" }); self.chis("blanco", o.x, o.y - 70, 4); }, k * 260);
            });
        }
        // ---------------------------------------------------------------- decorados de las actividades 2 a 4
        armarDecorados() {
            var self = this, B = Phaser.BlendModes;
            this.deco = { escondido: [], lugares: [], orden: [] };
            // actividad 2: mesa baja, platos (con su brillo de hueco), lupa mágica, tarjetas
            this.mesa = this.img("mesa", MESA.x, MESA.y).setOrigin(0.5, 0).setDepth(9.7);
            this.platos = [0, 1, 2, 3].map(function () { return self.img("plato", 0, PLATO_Y).setDepth(9.8).setScale(0.82); });
            this.platoLuz = this.img("resplandor", 0, PLATO_Y).setDepth(9.85).setBlendMode(B.ADD).setTint(0xd0bfff).setScale(0.9, 0.45).setAlpha(0);
            this.lupa = { im: this.img("lupa", 1240, 470).setDepth(PRO.volando + 2).setScale(0.8), x: 1240, y: 470, tx: 1240, ty: 470, sigue: false, casaX: 1240, casaY: 470 };
            this.tarjetas = [0, 1, 2].map(function (k) { return self.img("tarjeta", TARJ_X[k], 1000).setDepth(PRO.obj - 0.5).setScale(0.86); });
            this.servilletaIm = this.img("servilleta", -700, 300).setDepth(PRO.volando + 1).setVisible(false);
            this.deco.escondido = [this.mesa, this.lupa.im].concat(this.platos, this.tarjetas, [this.platoLuz]);
            // actividad 3: manta del jardín, círculos de colores con florecitas, mapa de Zeus
            this.manta = this.img("manta", 800, 520).setOrigin(0.5, 0).setDepth(PRO.mantel + 0.05);
            this.mantaLuz = this.img("mantel_luz", 800, 520).setOrigin(0.5, 0).setDepth(PRO.mantel + 0.06).setBlendMode(B.ADD).setAlpha(0);
            this.circulos = [0, 1, 2, 3].map(function (k) {
                var luz = self.img("resplandor", 0, 0).setDepth(9.55).setBlendMode(B.ADD).setTint(COL_LUGAR[k]).setScale(1.1, 0.5).setAlpha(0);
                var aro = self.img("circulo", 0, 0).setDepth(9.6).setTint(COL_LUGAR[k]);
                var flores = [0, 1, 2, 3].map(function (j) { return self.img(["flor_roja", "flor_amarilla", "flor_morada", "flor_blanca"][(k + j) % 4], 0, 0).setOrigin(0.5, 1).setDepth(9.65).setScale(0.32); });
                return { aro: aro, luz: luz, flores: flores, golpe: 0 };
            });
            this.mapa = this.img("mapa", MAPA.x, MAPA.y).setDepth(18).setScale(0.72);
            this.mapaPuntos = [0, 1, 2, 3].map(function (k) { return self.img("circulo", 0, 0).setDepth(18.1).setTint(COL_LUGAR[k]).setScale(0.2).setAlpha(0.5); });
            this.mariposaG = this.img("mariposa_a", -200, 300).setDepth(PRO.volando + 3).setScale(2).setVisible(false);
            this.deco.lugares = [this.manta, this.mantaLuz, this.mapa].concat(this.mapaPuntos);
            this.circulos.forEach(function (c) { self.deco.lugares.push(c.aro, c.luz); c.flores.forEach(function (f) { self.deco.lugares.push(f); }); });
            // actividad 4: cesta especial con tapa, ranuras con puntitos y flechas, repisa
            this.sombraCesta4 = this.img("sombra", CESTA4.x, CESTA4.y - 4).setDepth(PRO.cesta - 0.2).setScale(1.2, 0.9);
            this.cesta4 = this.img("cesta", CESTA4.x, CESTA4.y).setOrigin(0.5, 1).setDepth(PRO.cesta).setScale(1.05);
            this.cesta4Luz = this.img("resplandor", CESTA4.x, CESTA4.y - 110).setDepth(PRO.cesta + 0.1).setBlendMode(B.ADD).setTint(0xfff3bf).setScale(1.6).setAlpha(0);
            this.tapa4 = this.img("tapa_cesta", CESTA4.x + 118, CESTA4.y - 118).setDepth(PRO.cesta - 0.3).setScale(1.05).setRotation(1.35);
            this.tapa4K = 0;
            this.ranuras = [0, 1, 2].map(function () {
                var luz = self.img("resplandor", 0, RANURA_Y).setDepth(9.68).setBlendMode(B.ADD).setTint(0xfff3bf).setScale(1.1).setAlpha(0);
                var mar = self.img("ranura", 0, RANURA_Y).setDepth(9.7).setScale(0.8);
                var pts = [0, 1, 2].map(function () { return self.img("punto", 0, RANURA_Y - 108).setDepth(9.75).setTint(0xe67700).setScale(0.42); });
                return { mar: mar, luz: luz, pts: pts };
            });
            this.flechas = [0, 1].map(function () { return self.img("estrella", 0, RANURA_Y).setDepth(9.72).setTint(0xffd43b).setScale(0.7); });
            this.repisa = this.img("repisa", REPISA.x, REPISA.y).setOrigin(0.5, 0.5).setDepth(17).setScale(0.82, 1);
            this.deco.orden = [this.cesta4, this.cesta4Luz, this.tapa4, this.repisa, this.sombraCesta4].concat(this.flechas);
            this.ranuras.forEach(function (r) { self.deco.orden.push(r.mar, r.luz); r.pts.forEach(function (p) { self.deco.orden.push(p); }); });
            ["escondido", "lugares", "orden"].forEach(function (k) { self.deco[k].forEach(function (s) { s.setVisible(false); }); });
        }
        /** Cambia el decorado de la actividad (los demás se apagan). */
        decorado(act) {
            var self = this;
            this.act = act;
            this.soltarSel();
            this.luzPulso(0.18, 0xfff0b3);
            this.chis("petalos", 800, 300, 20);
            this.mo.visible = act === "intruso";
            this.cesta.setVisible(act === "intruso");
            var conMantel = act !== "lugares";
            [this.mantel, this.mantelLuz].forEach(function (s) { s.setVisible(conMantel); });
            ["escondido", "lugares", "orden"].forEach(function (k) {
                self.deco[k].forEach(function (s) { self.tweens.killTweensOf(s); s.setVisible(false); });
            });
            if (act === "escondido") {
                [this.mesa, this.lupa.im].forEach(function (s) { self.aparecer(s, 1); });
                this.lupa.x = this.lupa.tx = this.lupa.casaX; this.lupa.y = this.lupa.ty = this.lupa.casaY;
            }
            if (act === "lugares") { [this.manta, this.mapa].forEach(function (s) { self.aparecer(s, 1); }); this.mantaLuz.setVisible(true).setAlpha(0); }
            if (act === "orden") {
                [this.cesta4, this.sombraCesta4].forEach(function (s) { self.aparecer(s, 1); });
                this.cesta4Luz.setVisible(true).setAlpha(0);
                this.tapa4K = 0;
                this.tapa4.setVisible(true).setAlpha(1).setPosition(CESTA4.x + 118, CESTA4.y - 118).setRotation(1.35).setDepth(PRO.cesta - 0.3);
            }
        }
        aparecer(s, a) { if (!s) return; s.setVisible(true).setAlpha(0); this.tw({ targets: s, alpha: a == null ? 1 : a, duration: 450 }); }
        origenInsignia(i) {
            if (i === 1) return { x: this.lupa.x, y: this.lupa.y + 20 };
            if (i === 2) return { x: 800, y: 680 };
            if (i === 3) return { x: CESTA4.x, y: CESTA4.y - 100 };
            return this.boca();
        }
        /** Los objetos visibles se desvanecen y quedan ocultos (entre un desafío y otro). */
        async despejar() {
            var self = this, vis = Object.keys(this.obj).map(function (id) { return self.obj[id]; }).filter(function (o) { return o.estado !== "oculto" && o.estado !== "dentro"; });
            this.soltarSel();
            this.tarjetas.forEach(function (t) { if (t.visible) self.tw({ targets: t, y: 1000, duration: 400, ease: "Back.easeIn" }).then(function () { t.setVisible(false); }); });
            vis.forEach(function (o) { o.toca = false; self.chis("blanco", o.x, o.y, 5); });
            if (vis.length) await Promise.all(vis.map(function (o) { return self.tw({ targets: o, alpha: 0, esc: o.esc * 0.6, burb: 0, duration: 380 }); }));
            this.reiniciarObjetos();
            this.platoLuz.setAlpha(0);
            this.destinos = [];
        }
        /** Ayuda visual: siluetas translúcidas de objetos en sus sitios ({id, x, y, esc}); `paso` escalona su aparición. */
        async fantasmas(lista, ms, paso) {
            var self = this, ims = [];
            sonar("ayuda");
            lista.forEach(function (f, k) {
                var im = self.img("obj_" + f.id, f.x, f.y).setDepth(PRO.obj + 0.5).setScale(f.esc || 0.7).setAlpha(0).setTint(0xe5dbff);
                ims.push(im);
                self.tw({ targets: im, alpha: 0.6, delay: (paso || 0) * k, duration: 300 });
                setTimeout(function () { self.chis("blanco", f.x, f.y, 6); }, (paso || 0) * k);
            });
            await sleep((paso || 0) * lista.length + (ms || 1500));
            await Promise.all(ims.map(function (im) { return self.tw({ targets: im, alpha: 0, duration: 400 }); }));
            ims.forEach(function (im) { im.destroy(); });
        }
        /** Posiciones de ayuda por actividad: dónde estaba cada cosa. */
        sitiosAyuda(ids) {
            var self = this;
            if (this.act === "intruso") { var b = this.boca(), n = ids.length; return ids.map(function (id, k) { return { id: id, x: b.x + (k - (n - 1) / 2) * 150, y: b.y - 150, esc: 0.6 }; }); }
            if (this.act === "escondido") return ids.map(function (id, k) { var m = self.mesaPos(k); return { id: id, x: m.x, y: m.y, esc: 0.72 }; });
            return ids.map(function (id, k) { var d = self.destinos[k], L = d ? self.lugarObj(d) : { x: 800, y: 600, esc: 0.6 }; return { id: id, x: L.x, y: L.y, esc: L.esc }; });
        }

        // ---------------------------------------------------------------- actividad 2: ¿Quién se escondió?
        prepararEscondido(n) {
            var self = this, xs = PLATOS[n] || PLATOS[3];
            this.reiniciarObjetos();
            this.modo = "elegir";
            this.nMesa = xs.length;
            this.platos.forEach(function (p, k) { if (k < xs.length) { p.setPosition(xs[k], PLATO_Y); if (!p.visible) self.aparecer(p, 1); } else p.setVisible(false); });
            this.platoLuz.setVisible(true).setAlpha(0);
        }
        mesaPos(k) { var xs = PLATOS[this.nMesa] || PLATOS[3]; return { x: xs[k], y: PLATO_Y - 56 }; }
        /** Los objetos caen saltando cada uno en su plato. */
        async ponerEnMesa(ids) {
            var self = this;
            await Promise.all(ids.map(function (id, k) {
                return sleep(k * 380).then(async function () {
                    var o = self.obj[id], m = self.mesaPos(k);
                    Object.assign(o, { estado: "volando", x: m.x, y: m.y - 260, esc: 0.72, alpha: 0, rot: 0, toca: false, suelo: null, mesa: k });
                    o.im.setDepth(PRO.obj);
                    sonar("pop");
                    await self.anim(520, function (t) { o.alpha = Math.min(1, t * 3); o.y = m.y - 260 * (1 - t * t); }, "Linear");
                    o.estado = "mesa"; sonar("aterriza"); self.chis("polvo", m.x, PLATO_Y + 10, 6);
                    await self.tw({ targets: o, esc: 0.64, duration: 90, yoyo: true }); o.esc = 0.72;
                });
            }));
        }
        /** Zeus pasa la lupa mágica sobre el objeto k: se agranda un momento y suena. */
        async lupaSobre(k) {
            var m = this.mesaPos(k), o = null, self = this;
            Object.keys(this.obj).forEach(function (id) { var x = self.obj[id]; if (x.estado === "mesa" && x.mesa === k) o = x; });
            this.lupa.tx = m.x + 40; this.lupa.ty = m.y - 30;
            await sleep(420);
            sonar("brillo");
            if (o) { this.tw({ targets: o, haloA: 0.8, duration: 200, yoyo: true, hold: 600 }); await this.tw({ targets: o, esc: 0.92, duration: 260, yoyo: true, hold: 520, ease: "Back.easeOut" }); o.esc = 0.72; }
            this.chis("oro", m.x, m.y, 8);
        }
        lupaACasa() { this.lupa.tx = this.lupa.casaX; this.lupa.ty = this.lupa.casaY; }
        async parpadeo() {
            var self = this, os = Object.keys(this.obj).map(function (id) { return self.obj[id]; }).filter(function (o) { return o.estado === "mesa"; });
            sonar("puf");
            await Promise.all(os.map(function (o) { return self.tw({ targets: o, alpha: 0, duration: 220 }); }));
            await sleep(600);
            await Promise.all(os.map(function (o) { return self.tw({ targets: o, alpha: 1, duration: 220 }); }));
        }
        /** La servilleta mágica tapa la mesa, se mueve como si algo se escabullera y se va: el objeto del hueco ya no está. */
        async servilleta(hueco) {
            var s = this.servilletaIm, self = this, m = this.mesaPos(hueco);
            s.setVisible(true).setPosition(-600, 120).setRotation(-0.5).setScale(0.6).setAlpha(1);
            sonar("silbido");
            await this.anim(900, function (t) { s.setPosition(-600 + 1400 * t, 120 + 470 * Math.sin(t * Math.PI / 2)).setRotation(-0.5 * (1 - t)).setScale(0.6 + 0.48 * t); }, "Sine.easeOut");
            sonar("pum"); this.chis("polvo", 800, 760, 16); this.florGolpe(800, 900);
            Object.keys(this.obj).forEach(function (id) { var o = self.obj[id]; if (o.estado === "mesa" && o.mesa === hueco) { o.estado = "oculto"; o.toca = false; } });
            sonar("misterio");
            for (var k = 0; k < 3; k++) {
                this.tw({ targets: s, scaleY: 1.14, duration: 180, yoyo: true });
                this.chis("magia", 560 + k * 240, 560, 6);
                await sleep(420);
            }
            await sleep(300);
            sonar("silbido");
            await this.anim(900, function (t) { s.setPosition(800 + 1200 * t, 590 - 700 * t * t).setRotation(0.6 * t).setScale(1.08 - 0.4 * t); }, "Sine.easeIn");
            s.setVisible(false);
            this.platoLuz.setPosition(m.x, PLATO_Y).setAlpha(0);
            this.tw({ targets: this.platoLuz, alpha: 0.85, duration: 500 });
        }
        /** Las tarjetas de opciones suben desde abajo con su objeto. */
        async mostrarOpciones(ids) {
            var self = this;
            await Promise.all(ids.map(function (id, k) {
                var t = self.tarjetas[k], o = self.obj[id];
                t.setVisible(true).setAlpha(1).setPosition(TARJ_X[k], 1060);
                Object.assign(o, { estado: "volando", x: TARJ_X[k], y: 1060, esc: 0.6, alpha: 1, rot: 0, toca: false, suelo: null, tarjeta: k });
                o.im.setDepth(PRO.obj);
                return sleep(k * 160).then(function () {
                    sonar("pop");
                    return Promise.all([self.tw({ targets: t, y: TARJ_Y, duration: 520, ease: "Back.easeOut" }), self.tw({ targets: o, y: TARJ_Y - 4, duration: 520, ease: "Back.easeOut" })]);
                }).then(function () { o.estado = "opcion"; o.toca = true; });
            }));
        }
        /** Acierto: la tarjeta lleva el objeto a su plato, aparece con estrellas y la lupa de Zeus baila. */
        async aciertoEscondido(id, hueco) {
            var o = this.obj[id], m = this.mesaPos(hueco), self = this, x0 = o.x, y0 = o.y + o.ly;
            this.fase = "acierto";
            sonar("acierto");
            o.toca = false; o.estado = "volando"; o.ly = 0; o.halo.setTint(C.oro);
            this.tw({ targets: o, haloA: 1, duration: 200 });
            this.tarjetas.forEach(function (t, k) { self.tw({ targets: t, y: 1000, delay: k * 80, duration: 420, ease: "Back.easeIn" }); });
            Object.keys(this.obj).forEach(function (k) { var x = self.obj[k]; if (x.estado === "opcion") { x.toca = false; self.tw({ targets: x, y: 1000, alpha: 0, duration: 420, ease: "Back.easeIn" }).then(function () { x.estado = "oculto"; }); } });
            await this.anim(800, function (t) { o.x = x0 + (m.x - x0) * t; o.y = y0 + (m.y - y0) * t - Math.sin(t * Math.PI) * 180; o.esc = 0.6 + 0.12 * t; o.rot = Math.sin(t * Math.PI * 2) * 0.3; }, "Sine.easeInOut");
            o.rot = 0; o.estado = "mesa"; o.mesa = hueco;
            sonar("puf"); this.chis("nube", m.x, m.y + 30, 12);
            this.tw({ targets: this.platoLuz, alpha: 0, duration: 500 });
            this.fiesta(m.x, m.y - 40);
            for (var k = 0; k < 5; k++) this.chis("estrellas", 420 + k * 190, 470, 6);
            this.lupa.tx = m.x + 60; this.lupa.ty = m.y - 120;
            await this.tw({ targets: this.lupa.im, rotation: 0.4, duration: 160, yoyo: true, repeat: 2 });
            this.lupa.im.setRotation(0);
            this.tw({ targets: o, haloA: 0, duration: 500 });
            o.halo.setTint(C.calido);
            await sleep(500);
        }

        // ---------------------------------------------------------------- actividad 3: ¡Los objetos cambiaron de lugar!
        prepararLugares(forma, n) {
            var self = this, P = LUGARES[forma] || LUGARES.linea3;
            this.reiniciarObjetos();
            this.modo = "colocar";
            this.forma = forma;
            this.destinos = [];
            this.circulos.forEach(function (c, k) {
                [c.aro, c.luz].concat(c.flores).forEach(function (s) { s.setVisible(false); });
                self.mapaPuntos[k].setVisible(false);
                if (k >= P.length) return;
                var cx = P[k][0], cy = P[k][1];
                c.aro.setPosition(cx, cy).setScale(0.95); self.aparecer(c.aro, 0.85);
                c.luz.setPosition(cx, cy).setVisible(true).setAlpha(0);
                c.flores.forEach(function (f, j) { f.setPosition(cx + [-118, 118, -96, 96][j], cy + [-14, -14, 34, 34][j]); self.aparecer(f, 1); });
                // el mismo lugar en el mapa de Zeus
                var mx = MAPA.x + (cx - 800) / 640 * 140, my = MAPA.y - 6 + (cy - 675) / 180 * 56;
                self.mapaPuntos[k].setPosition(mx, my).setScale(0.2).setAlpha(0.45).setVisible(true);
                self.destinos.push({ i: k, x: cx, y: cy - 20, cx: cx, cy: cy, libre: false, pulso: 0, sobre: 0, tipo: "circulo", lleno: null });
            });
            void n;
        }
        lugarObj(d) { return d.tipo === "ranura" ? { x: d.cx, y: d.cy - 4, esc: 0.62, suelo: null } : { x: d.cx, y: d.cy - 54, esc: 0.7, suelo: d.cy + 6 }; }
        /** Cada objeto aparece sobre su círculo. */
        async ponerEnLugares(ids) {
            var self = this;
            await Promise.all(ids.map(function (id, k) {
                return sleep(k * 420).then(async function () {
                    var d = self.destinos[k], L = self.lugarObj(d), o = self.obj[id];
                    Object.assign(o, { estado: "volando", x: L.x, y: L.y - 220, esc: 0.2, alpha: 0, rot: 0, toca: false, suelo: L.suelo, lugar: k });
                    sonar("pop"); self.chis("magia", L.x, L.y - 200, 8);
                    await self.anim(560, function (t) { o.alpha = Math.min(1, t * 2.5); o.y = L.y - 220 * (1 - t * t); o.esc = 0.2 + (L.esc - 0.2) * t; }, "Linear");
                    o.estado = "lugar"; d.lleno = id;
                    sonar("aterriza"); self.chis("polvo", L.x, d.cy + 10, 6);
                    self.circulos[k].golpe = 1;
                });
            }));
        }
        /** Zeus señala el lugar k: el círculo late y su objeto da un saltito. */
        async senalarLugar(k) {
            var d = this.destinos[k], self = this;
            if (!d) return;
            this.onda(d.cx, d.cy, COL_LUGAR[k], 1.6, 700, 9.62);
            this.circulos[k].golpe = 1;
            this.tw({ targets: this.mapaPuntos[k], scale: 0.32, alpha: 1, duration: 260, yoyo: true });
            sonar("brillo");
            Object.keys(this.obj).forEach(function (id) { var o = self.obj[id]; if (o.estado === "lugar" && o.lugar === k) self.tw({ targets: o, ly: -26, duration: 230, yoyo: true, ease: "Sine.easeOut" }); });
            await sleep(600);
        }
        /** Los objetos giran, la mariposa mágica cruza y se los lleva uno a uno a las burbujas de espera. */
        async mariposaCambio(espera) {
            var self = this, n = espera.length, xs = BURBUJAS[n] || BURBUJAS[3], mg = this.mariposaG;
            var os = espera.map(function (id) { return self.obj[id]; });
            sonar("misterio");
            await Promise.all(os.map(function (o) { return self.anim(520, function (t) { o.rot = t * Math.PI * 2; }, "Sine.easeInOut"); }));
            os.forEach(function (o) { o.rot = 0; });
            mg.setVisible(true).setPosition(-160, 520);
            var vuelo = this.anim(1100 + n * 1150, function (t) {
                mg.setPosition(-160 + 1920 * t, 520 - 220 * Math.sin(t * Math.PI) + Math.sin(t * 30) * 14).setScale(2 * (0.35 + 0.65 * Math.abs(Math.sin(t * 60))), 2).setRotation(Math.sin(t * 12) * 0.15);
                if (Math.random() < 0.35) self.chis("magia", mg.x, mg.y + 20, 2);
            }, "Linear");
            sonar("silbido");
            var viajes = [];
            for (var j = 0; j < n; j++) {
                await sleep(j === 0 ? 700 : 450);
                viajes.push((function (o, k) {
                    var d = self.destinos[o.lugar];
                    if (d) d.lleno = null;
                    var x0 = o.x, y0 = o.y, xt = xs[k], yt = BURBUJA_Y;
                    o.estado = "volando"; o.suelo = null; o.im.setDepth(PRO.volando); o.burbuja.setDepth(PRO.volando + 0.3);
                    sonar("pop");
                    return self.anim(1000, function (t) { o.x = x0 + (xt - x0) * t; o.y = y0 + (yt - y0) * t - Math.sin(t * Math.PI) * 90; o.esc = 0.7 + (0.6 - 0.7) * t; o.burb = t; }, "Sine.easeInOut").then(function () {
                        o.estado = "suelto"; o.casa = { x: xt, y: yt }; o.im.setDepth(PRO.obj); o.burbuja.setDepth(PRO.obj + 0.3);
                    });
                })(os[j], j));
                await sleep(700);
            }
            await Promise.all(viajes.concat([vuelo]));
            mg.setVisible(false);
            await sleep(400);
            os.forEach(function (o) { o.estado = "suelto"; o.toca = true; o.burb = 1; });
            this.destinos.forEach(function (d) { d.libre = true; d.pulso = 0.6; });
            setTimeout(function () { self.destinos.forEach(function (d) { if (d.libre) d.pulso = 0; }); }, 1600);
        }

        // ---------------------------------------------------------------- actividad 4: ¡Recuerda el orden del picnic!
        prepararOrden(n) {
            var self = this, xs = RANURAS4[n] || RANURAS4[3];
            this.reiniciarObjetos();
            this.modo = "colocar";
            this.destinos = [];
            this.repisa.setVisible(false);
            this.ranuras.forEach(function (r, k) {
                [r.mar, r.luz].concat(r.pts).forEach(function (s) { s.setVisible(false); });
                if (k >= xs.length) return;
                r.mar.setPosition(xs[k], RANURA_Y); self.aparecer(r.mar, 1);
                r.luz.setPosition(xs[k], RANURA_Y).setTint(0xfff3bf).setVisible(true).setAlpha(0);
                r.pts.forEach(function (p, j) { if (j <= k) { p.setPosition(xs[k] + (j - k / 2) * 24, RANURA_Y - 108); self.aparecer(p, 1); } });
                self.destinos.push({ i: k, x: xs[k], y: RANURA_Y, cx: xs[k], cy: RANURA_Y, libre: false, pulso: 0, sobre: 0, tipo: "ranura", lleno: null });
            });
            this.flechas.forEach(function (f, k) { f.setVisible(false); if (k < xs.length - 1) { f.setPosition((xs[k] + xs[k + 1]) / 2, RANURA_Y); self.aparecer(f, 0.9); } });
        }
        /** Un objeto llega al centro (cada uno con un efecto distinto) y se queda quieto y grande. */
        async llegar(id, k) {
            var o = this.obj[id], P = PRESENTA, ef = k % 3;
            Object.assign(o, { estado: "volando", x: P.x, y: P.y, esc: 0.95, alpha: 1, rot: 0, toca: false, suelo: null, ly: 0 });
            o.im.setDepth(PRO.volando); o.halo.setTint(C.calido);
            if (ef === 0) {
                o.y = -160; sonar("silbido");
                await this.anim(700, function (t) { o.y = -160 + (P.y + 160) * t * t; o.rot = Math.sin(t * 9) * 0.1 * (1 - t); }, "Linear");
                sonar("rebote"); this.tw({ targets: o, esc: 0.85, duration: 100, yoyo: true });
            } else if (ef === 1) {
                o.x = 1800; sonar("motor");
                await this.anim(900, function (t) { o.x = 1800 + (P.x - 1800) * t; o.rot = -(1 - t) * 6; }, "Sine.easeOut");
            } else {
                o.esc = 0.05; o.alpha = 0; sonar("misterio"); this.chis("magia", P.x, P.y, 24); this.onda(P.x, P.y, C.violeta, 2.4, 800);
                await this.anim(700, function (t) { o.esc = 0.05 + 0.9 * t; o.alpha = Math.min(1, t * 2); o.rot = (1 - t) * 3; }, "Back.easeOut");
            }
            o.rot = 0; o.esc = 0.95;
            this.tw({ targets: o, haloA: 0.75, duration: 250 });
            this.chis("oro", P.x, P.y, 10);
            sonar("brillo");
        }
        /** El objeto presentado entra en la cesta especial, que se ilumina. */
        async aCesta(id) {
            var o = this.obj[id], x0 = o.x, y0 = o.y, bx = CESTA4.x, by = CESTA4.y - 120;
            this.tw({ targets: o, haloA: 0, duration: 200 });
            await this.anim(760, function (t) { o.x = x0 + (bx - x0) * t; o.y = y0 + (by - y0) * t - Math.sin(t * Math.PI) * 160; o.esc = 0.95 - 0.55 * t; o.rot = t * 1.2; }, "Sine.easeInOut");
            o.estado = "oculto"; o.rot = 0;
            sonar("guardar");
            this.brilloCesta();
            await this.tw({ targets: this.cesta4, scaleX: 1.15, scaleY: 0.95, duration: 110, yoyo: true });
            this.cesta4.setScale(1.05);
        }
        brilloCesta() { this.cesta4Luz.setAlpha(0.9); this.tw({ targets: this.cesta4Luz, alpha: 0, duration: 900 }); this.chis("oro", CESTA4.x, CESTA4.y - 110, 12); }
        async cerrarCesta() {
            sonar("tapa");
            this.tapa4.setDepth(PRO.cesta + 0.4);
            await this.tw({ targets: this.tapa4, x: CESTA4.x, y: CESTA4.y - 108, rotation: 0, duration: 520, ease: "Back.easeOut" });
            this.tapa4K = 1;
            sonar("pum"); this.chis("polvo", CESTA4.x, CESTA4.y - 100, 8);
        }
        async abrirCesta() {
            if (!this.tapa4K) return;
            sonar("abrirMagia");
            this.tapa4K = 0;
            this.brilloCesta();
            await this.tw({ targets: this.tapa4, x: CESTA4.x + 118, y: CESTA4.y - 118, rotation: 1.35, duration: 520, ease: "Sine.easeOut" });
            this.tapa4.setDepth(PRO.cesta - 0.3);
        }
        /** La cesta se abre y los objetos saltan, desordenados, a la repisa. */
        async sacarABandeja(bandeja) {
            var self = this, xs = RANURAS4[bandeja.length] || RANURAS4[3];
            this.aparecer(this.repisa, 1);
            await this.abrirCesta();
            await Promise.all(bandeja.map(function (id, k) {
                return sleep(k * 320).then(async function () {
                    var o = self.obj[id], xt = xs[k], yt = REPISA.y - 66, x0 = CESTA4.x, y0 = CESTA4.y - 120;
                    Object.assign(o, { estado: "volando", x: x0, y: y0, esc: 0.3, alpha: 1, rot: 0, toca: false, suelo: null, ly: 0 });
                    o.im.setDepth(PRO.volando);
                    sonar("pop");
                    await self.anim(720, function (t) { o.x = x0 + (xt - x0) * t; o.y = y0 + (yt - y0) * t - Math.sin(t * Math.PI) * 200; o.esc = 0.3 + (0.62 - 0.3) * t; o.rot = Math.sin(t * Math.PI) * 0.4; }, "Sine.easeInOut");
                    o.rot = 0; o.estado = "suelto"; o.toca = true; o.casa = { x: xt, y: yt }; o.suelo = REPISA.y - 6; o.im.setDepth(PRO.obj + 1);
                    sonar("aterriza");
                });
            }));
            this.destinos.forEach(function (d) { d.libre = true; });
        }
        /** Secuencia completa: las ranuras se encienden de izquierda a derecha y la cesta suelta estrellas. */
        async completarOrden() {
            var self = this;
            for (var k = 0; k < this.destinos.length; k++) {
                var r = this.ranuras[k];
                r.luz.setTint(0xffd43b).setAlpha(1);
                this.onda(r.mar.x, r.mar.y, C.oro, 1.8, 600, 9.8);
                this.chis("estrellas", r.mar.x, r.mar.y - 60, 8);
                sonar("medalla");
                await sleep(380);
            }
            this.cesta4Luz.setAlpha(1);
            for (var j = 0; j < 4; j++) setTimeout(function () { self.chis("estrellas", CESTA4.x, CESTA4.y - 140, 12); }, j * 200);
            this.fiesta(870, 500);
            await sleep(900);
            this.tw({ targets: this.cesta4Luz, alpha: 0, duration: 800 });
        }
        /** Ayuda de la actividad 4: la secuencia se ve otra vez, en orden, sobre las ranuras. */
        async verOtraVez(ids) {
            var self = this;
            await this.fantasmas(ids.map(function (id, k) { var d = self.destinos[k]; return { id: id, x: d.cx, y: d.cy - 4, esc: 0.62 }; }), 1400, 700);
        }

        // ---------------------------------------------------------------- colocar (actividades 3 y 4)
        /** El objeto encaja en su lugar: el lugar se ilumina, chispas y flores. */
        async encajar(id, i) {
            var o = this.obj[id], d = this.destinos[i];
            if (!o || !d) { this.ocupado = false; return; }
            var L = this.lugarObj(d), x0 = o.x, y0 = o.y + o.ly, e0 = o.esc;
            this.soltarSel();
            d.libre = false; d.lleno = id; d.pulso = 0;
            o.estado = "volando"; o.toca = false; o.ly = 0;
            await this.anim(360, function (t) { o.x = x0 + (L.x - x0) * t; o.y = y0 + (L.y - y0) * t - Math.sin(t * Math.PI) * 40; o.esc = e0 + (L.esc - e0) * t; o.burb = Math.max(0, o.burb - t); }, "Sine.easeOut");
            o.burb = 0; o.estado = "lugar"; o.suelo = L.suelo; o.lugar = i; o.casa = null; o.haloA = 0;
            o.im.setDepth(PRO.obj); o.burbuja.setDepth(PRO.obj + 0.3);
            sonar("encaja");
            this.onda(d.cx, d.cy, d.tipo === "ranura" ? C.oro : COL_LUGAR[i], 1.8, 700, 9.9);
            this.chis("magia", d.cx, d.cy - 30, 14);
            this.tw({ targets: o, esc: L.esc * 1.12, duration: 120, yoyo: true }).then(function () { o.esc = L.esc; });
            if (d.tipo === "circulo") {
                this.circulos[i].golpe = 1.4;
                this.circulos[i].luz.setAlpha(0.9);
                this.tw({ targets: this.mapaPuntos[i], scale: 0.3, alpha: 1, duration: 300, ease: "Back.easeOut" });
                this.mantaLuz.setAlpha(0.6); this.tw({ targets: this.mantaLuz, alpha: 0, duration: 900 });
                this.chis("petalos", d.cx, d.cy, 8);
            } else {
                this.ranuras[i].luz.setTint(0xfff3bf).setAlpha(0.8);
                this.brilloCesta();
            }
            this.florGolpe(d.cx, 260);
            this.ocupado = false;
        }
        /** Respuesta incorrecta: el objeto rebota suave a su sitio de espera. */
        async volverACasa(o, conAviso) {
            if (!o) { this.ocupado = false; return; }
            var c = o.casa || { x: o.x, y: o.y }, x0 = o.x, y0 = o.y;
            if (conAviso) { sonar("neutro"); o.halo.setTint(0xa5d8ff); o.haloA = 0.7; }
            o.estado = "volando";
            await this.anim(520, function (t) { o.x = x0 + (c.x - x0) * t; o.y = y0 + (c.y - y0) * t - Math.sin(t * Math.PI) * 70; }, "Sine.easeOut");
            o.x = c.x; o.y = c.y; o.ly = 0; o.estado = "suelto"; o.toca = true; o.im.setDepth(PRO.obj + (this.act === "orden" ? 1 : 0)); o.burbuja.setDepth(PRO.obj + 0.3);
            if (this.act === "lugares") this.tw({ targets: o, burb: 1, duration: 300 });
            var e = o.esc;
            await this.tw({ targets: o, esc: e * 0.88, duration: 110, yoyo: true });
            o.esc = e;
            this.tw({ targets: o, haloA: 0, duration: 400 });
            o.halo.setTint(C.calido);
            this.ocupado = false;
        }
        /** Pista suave: el lugar correcto late una vez. */
        pista(i) {
            var d = this.destinos[i];
            if (!d) return;
            this.onda(d.cx, d.cy, d.tipo === "ranura" ? C.oro : COL_LUGAR[i], 1.4, 900, 9.9);
            d.pulso = 1;
            setTimeout(function () { d.pulso = 0; }, 1400);
        }
        animarDecorados(dt, t) {
            var self = this;
            if (this.act === "escondido") {
                var L = this.lupa;
                L.x += (L.tx - L.x) * Math.min(1, dt * 4); L.y += (L.ty - L.y) * Math.min(1, dt * 4);
                L.im.setPosition(L.x, L.y + Math.sin(t * 2) * 6);
                if (this.platoLuz.alpha > 0.05) this.platoLuz.setScale(0.9 + Math.sin(t * 4) * 0.06, 0.45 + Math.sin(t * 4) * 0.03);
            }
            if (this.act === "lugares") {
                this.circulos.forEach(function (c, k) {
                    c.golpe = Math.max(0, c.golpe - dt * 1.2);
                    var d = self.destinos[k];
                    if (!d) return;
                    var p = d.pulso || 0, so = d.sobre || 0;
                    c.aro.setScale(0.95 * (1 + Math.sin(t * 5) * 0.05 * p + so * 0.12 + c.golpe * 0.06));
                    if (!d.lleno || d.libre) c.luz.setAlpha(Math.max(0, 0.15 * p * (1 + Math.sin(t * 5)) + so * 0.6));
                    else c.luz.setAlpha(Math.max(0.35, c.luz.alpha - dt * 0.6));
                    c.flores.forEach(function (f, j) { f.setRotation(Math.sin(t * 1.6 + j + k) * 0.08 + Math.sin(t * 11 + j) * 0.25 * c.golpe).setScale(0.32 * (1 + (d.lleno && !d.libre ? 0.18 : 0) + c.golpe * 0.1)); });
                });
                this.mapa.setRotation(Math.sin(t * 0.8) * 0.03);
            }
            if (this.act === "orden") {
                this.ranuras.forEach(function (r, k) {
                    var d = self.destinos[k];
                    if (!d) return;
                    var p = d.pulso || 0, so = d.sobre || 0;
                    r.mar.setScale(0.8 * (1 + Math.sin(t * 5) * 0.04 * p + so * 0.08));
                    if (!d.lleno) r.luz.setAlpha(Math.max(0, 0.2 * p * (1 + Math.sin(t * 5)) + so * 0.7));
                });
                this.flechas.forEach(function (f, k) { f.setScale(0.7 + Math.sin(t * 3 + k) * 0.08).setRotation(t * 0.6); });
                if (this.tapa4K) this.tapa4.setRotation(Math.sin(t * 2) * 0.02);
            }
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
        /** Demo: la mano toca un objeto (misma animación de selección, sin avisar al juego). */
        async demoTocar(id) {
            var o = this.obj[id];
            if (!o) return;
            await this.manoA(o.x + 10, o.y + o.ly + 10, 700);
            await this.manoToque();
            await this.seleccionar(o, true);
        }
        /** Demo: la mano agarra un objeto y lo lleva hasta un lugar (luego el juego decide encajar o devolver). */
        async demoLlevar(id, i) {
            var o = this.obj[id], d = this.destinos[i], self = this;
            if (!o || !d) return;
            await this.manoA(o.x + 10, o.y + 10, 700);
            await this.manoToque();
            o.estado = "arrastrado"; o.im.setDepth(PRO.volando);
            if (o.burb > 0.5) { this.chis("blanco", o.x, o.y, 8); sonar("pop"); }
            o.burb = 0; o.haloA = 0.8;
            var x0 = o.x, y0 = o.y, m = this.manoIm, L = this.lugarObj(d);
            await this.anim(1000, function (t) { o.x = x0 + (L.x - x0) * t; o.y = y0 + (L.y - y0) * t - Math.sin(t * Math.PI) * 60; m.setPosition(o.x + 10, o.y + 10); self.resaltarDestino(t > 0.7 ? d : null); }, "Sine.easeInOut");
            this.resaltarDestino(null);
        }

        // ---------------------------------------------------------------- puntitos de desafío bajo cada insignia
        armarPuntos() {
            var self = this;
            this.puntos = G.RANURAS.map(function (r) {
                return [0, 1, 2, 3].map(function (k) { return self.img("punto", r.x + (k - 1.5) * 20, r.y + 60).setDepth(PRO.medalla + 2).setTint(0x8b5a2b).setScale(0.32).setAlpha(0.55); });
            });
        }
        /** Enciende los puntitos 0..k-1 de la actividad act (con un pop el último). */
        puntosDesafio(act, k, animar) {
            var self = this, fila = this.puntos && this.puntos[act];
            if (!fila) return;
            fila.forEach(function (p, j) {
                var on = j < k;
                p.setTint(on ? 0xffd43b : 0x8b5a2b).setAlpha(on ? 1 : 0.55);
                if (on && animar && j === k - 1) { p.setScale(0.1); self.tw({ targets: p, scale: 0.42, duration: 300, ease: "Back.easeOut" }); self.chis("oro", p.x, p.y, 6); sonar("pop"); }
                else p.setScale(on ? 0.42 : 0.32);
            });
        }

        // ---------------------------------------------------------------- escena final
        /** El parque se ilumina, el álbum mágico recibe las 4 insignias y la mochila suelta estrellas, flores y globos. */
        async celebrarFinal() {
            var self = this, m = this.mo;
            this.decorado("final");
            this.tweens.killTweensOf(m);
            Object.assign(m, { x: 800, y: 560, dy: 0, sx: 1, sy: 1, ang: 0, tapaK: 1, zipT: 1, visible: true });
            this.cesta.setVisible(false);
            this.velo.setTint(0xffe8a3); this.tw({ targets: this.velo, alpha: 0.16, duration: 800 });
            this.luz = 1;
            this.flores.forEach(function (f) { f.golpe = 1.5; });
            var alb = this.img("album", 800, 700).setDepth(18).setScale(0.1).setAlpha(0);
            sonar("brillo");
            await this.tw({ targets: alb, scale: 0.78, alpha: 1, duration: 600, ease: "Back.easeOut" });
            var slots = [70, 190, 330, 450].map(function (lx) { return { x: 800 + (lx - 260) * 0.78, y: 700 + (147 - 150) * 0.78 }; });
            for (var i = 0; i < 4; i++) {
                var md = this.medallas[i];
                if (!md) continue;
                var x0 = md.im.x, y0 = md.im.y, s = slots[i];
                (function (md2, s2, x1, y1) {
                    self.anim(900, function (t) { md2.im.setPosition(bez(x1, (x1 + s2.x) / 2, s2.x, t), bez(y1, Math.min(y1, s2.y) - 140, s2.y, t)).setScale(0.7 + 0.15 * Math.sin(t * Math.PI)).setDepth(18.5); md2.brillo.setPosition(md2.im.x, md2.im.y).setDepth(18.4); }, "Sine.easeInOut").then(function () { sonar("encaja"); self.chis("estrellas", s2.x, s2.y, 10); });
                })(md, s, x0, y0);
                await sleep(450);
            }
            await sleep(700);
            await this.abrir(true);
            this.fiesta(800, 300);
            var cols = [0xff8fab, 0x74c0fc, 0xffd43b, 0x8ce99a, 0xb197fc, 0xffa94d];
            for (var g = 0; g < 7; g++) {
                (function (k) {
                    var b = self.boca(), gl = self.img("globo", b.x, b.y).setOrigin(0.5, 1).setDepth(PRO.volando + 2).setTint(cols[k % cols.length]).setScale(0.2);
                    var dx = (k - 3) * 150 + azar(-40, 40);
                    self.anim(3200, function (t) { gl.setPosition(b.x + dx * Math.min(1, t * 2) + Math.sin(t * 8 + k) * 20, b.y - t * 1000).setScale(0.2 + 0.7 * Math.min(1, t * 3)).setRotation(Math.sin(t * 6 + k) * 0.15); }, "Sine.easeIn").then(function () { gl.destroy(); });
                })(g);
                this.chis("estrellas", this.boca().x, this.boca().y - 30, 10);
                this.chis("petalos", this.boca().x, this.boca().y - 30, 8);
                await sleep(260);
            }
            for (var k2 = 0; k2 < 4; k2++) {
                await this.tw({ targets: m, dy: -40, ang: k2 % 2 ? -0.12 : 0.12, duration: 260, ease: "Quad.easeOut" });
                await this.tw({ targets: m, dy: 0, ang: 0, duration: 220, ease: "Quad.easeIn" });
                m.correaV += 2;
                this.chis("oro", this.boca().x, this.boca().y - 30, 8);
                if (k2 === 1) { this.chis("confeti", 400, 880, 24); this.chis("confeti", 1200, 880, 24); }
            }
            await sleep(600);
        }

        // ---------------------------------------------------------------- cuadro a cuadro
        update(time, delta) {
            if (this.pausado) return;
            var dt = Math.min(0.05, delta / 1000), t = (this.t += dt), self = this;
            this.viento = Math.max(0, this.viento - dt * 0.6);
            this.luz = Math.max(0, this.luz - dt * 0.4);
            // cielo
            this.rayos.setRotation(t * 0.12).setScale(1 + Math.sin(t * 1.4) * 0.04);
            this.sol.setScale(1 + Math.sin(t * 1.4) * 0.02).setRotation(Math.sin(t * 0.6) * 0.04);
            this.nubes.forEach(function (n) { n.x += n.v * dt; if (n.x > W + 200) n.x = -200; n.im.setPosition(n.x, n.y + Math.sin(t * 0.4 + n.v) * 4); });
            this.pajaros.forEach(function (p) {
                if (!p.im.visible) { p.espera -= dt; if (p.espera <= 0) { p.x = -60; p.y = azar(110, 280); p.v = azar(110, 170); p.im.setVisible(true); } return; }
                p.x += p.v * dt;
                p.im.setPosition(p.x, p.y + Math.sin(t * 3 + p.f) * 10).setScale(0.8, 0.8 * (0.55 + 0.45 * Math.abs(Math.sin(t * 12 + p.f))));
                if (p.x > W + 60) { p.im.setVisible(false); p.espera = azar(6, 14); }
            });
            // árboles, arbustos y flores (el viento sube con los saltos y con la fiesta)
            var v = 1 + this.viento * 2.5;
            this.arboles.forEach(function (a) { a.copa.setRotation(Math.sin(t * 0.9 + a.f) * 0.018 * v + Math.sin(t * 2.3 + a.f) * 0.006 * v); });
            this.arbustos.forEach(function (a) { a.golpe = Math.max(0, a.golpe - dt * 1.6); a.im.setScale(a.s * (1 + Math.sin(t * 8) * 0.04 * a.golpe), a.s * (1 + Math.sin(t * 1.5 + a.f) * 0.015 - Math.sin(t * 8) * 0.04 * a.golpe)); });
            this.flores.forEach(function (f) { f.golpe = Math.max(0, f.golpe - dt * 1.3); f.im.setRotation(Math.sin(t * 1.6 + f.f) * 0.06 * v + Math.sin(t * 11 + f.f) * 0.22 * f.golpe); });
            // mariposas (huyen con los saltos, se acercan al dedo y a la fiesta)
            this.mariposas.forEach(function (b) {
                if (b.huye !== 0) { var s = b.huye > 0 ? 1 : -1; b.huye -= s * dt * 0.5; if (Math.abs(b.huye) < 0.02) b.huye = 0; }
                var k = Math.abs(b.huye);
                var tx = b.cx + Math.sin(t * 0.7 + b.f) * 90 + Math.sin(t * 1.9 + b.f) * 25 + b.hx * Math.min(1, k);
                var ty = b.cy + Math.sin(t * 1.1 + b.f * 2) * 45 + b.hy * Math.min(1, k);
                b.x += (tx - b.x) * Math.min(1, dt * 3); b.y += (ty - b.y) * Math.min(1, dt * 3);
                b.im.setPosition(b.x, b.y).setScale(0.75 * (0.3 + 0.7 * Math.abs(Math.sin(t * (14 + k * 8) + b.f))), 0.75).setRotation(Math.sin(t * 2 + b.f) * 0.2);
            });
            // hojas que caen de las copas
            this.tHoja -= dt * (1 + this.viento * 4);
            if (this.tHoja <= 0) {
                this.tHoja = azar(1.6, 3.2);
                var libre = this.hojas.filter(function (h) { return !h.activa; })[0];
                if (libre) {
                    var a = this.arboles[Math.random() < 0.5 ? 0 : 1];
                    Object.assign(libre, { activa: true, x: a.x + azar(-170, 170), y: a.y + azar(-120, 40), vy: azar(40, 70), f: azar(0, 6), g: azar(0.6, 1.1) });
                    libre.im.setVisible(true).setScale(libre.g).setTint(Math.random() < 0.3 ? 0xffd43b : 0xffffff);
                }
            }
            this.hojas.forEach(function (h) {
                if (!h.activa) return;
                h.y += h.vy * dt; h.x += (Math.sin(t * 2 + h.f) * 40 + self.viento * 60) * dt;
                h.im.setPosition(h.x, h.y).setRotation(Math.sin(t * 2.5 + h.f) * 0.8);
                if (h.y > 860) { h.activa = false; h.im.setVisible(false); }
            });
            // motas de luz
            this.motas.forEach(function (m) {
                var y = m.im.y - m.v * dt; if (y < 260) { y = 880; m.x0 = azar(0, W); }
                m.im.setPosition(m.x0 + Math.sin(t * 0.8 + m.f) * 26, y).setAlpha(0.25 + 0.45 * Math.abs(Math.sin(t * 1.3 + m.f)) + self.luz * 0.3);
            });
            // tela del mantel (luz que respira y un leve oleaje)
            this.mantelLuz.setAlpha(0.25 + Math.sin(t * 1.2) * 0.15 + this.luz * 0.3);
            this.mantel.setScale(1, 1 + Math.sin(t * 2.1) * 0.0035);
            // medallas ganadas
            this.medallas.forEach(function (md, i) { if (md) { md.im.setRotation(Math.sin(t * 1.5 + i) * 0.06); md.brillo.setAlpha(0.3 + Math.sin(t * 2.5 + i) * 0.12); } });
            this.colocarMochila(dt);
            this.colocarObjetos();
            this.animarDecorados(dt, t);
            // ayuda automática si el niño no toca nada
            if (this.fase === "elegir" && this.entradaOn && this.ayudaAuto && !this.ocupado) {
                this.tQuieto += dt * 1000;
                if (this.tQuieto > (Number(S.juego.ayudaMs) || 12000)) { this.tQuieto = 0; emitir("ayuda", { fase: "elegir" }); }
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
    function conEscena(fn) { return function () { return escena ? fn.apply(null, arguments) : Promise.resolve(); }; }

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
            if (!on) escena.mover(-1, -1);
        },
        fase: function (f) { if (escena) { escena.fase = f; escena.tQuieto = 0; if (f === "elegir") escena.ocupado = false; } },
        ayudaAutomatica: function (on) { if (escena) escena.ayudaAuto = !!on; },
        pausar: function (on) { if (!escena) return; escena.pausado = !!on; if (on) escena.tweens.pauseAll(); else escena.tweens.resumeAll(); },
        prepararIntruso: function (g) { if (escena) escena.prepararIntruso(g); },
        senalarMochila: function () { if (escena) escena.senalarMochila(); },
        abrir: conEscena(function (magia) { return escena.abrir(magia); }),
        cerrar: conEscena(function () { return escena.cerrar(); }),
        guardar: conEscena(function (id, i) { return escena.guardar(id, i); }),
        saltitos: conEscena(function (n) { return escena.saltitos(n); }),
        revelar: conEscena(function (orden, intruso) { return escena.revelar(orden, intruso); }),
        acierto: conEscena(function (id) { return escena.acierto(id); }),
        error: conEscena(function (id) { return escena.error(id); }),
        insignia: conEscena(function (i) { return escena.insignia(i); }),
        insignias: function (n) { if (escena) escena.insignias(n); },
        recordar: function () { if (escena) escena.recordar(); },
        celebrarFinal: conEscena(function () { return escena.celebrarFinal(); }),
        despejar: conEscena(function () { return escena.despejar.apply(escena, arguments); }),
        fantasmas: conEscena(function () { return escena.fantasmas.apply(escena, arguments); }),
        ponerEnMesa: conEscena(function () { return escena.ponerEnMesa.apply(escena, arguments); }),
        lupaSobre: conEscena(function () { return escena.lupaSobre.apply(escena, arguments); }),
        parpadeo: conEscena(function () { return escena.parpadeo.apply(escena, arguments); }),
        servilleta: conEscena(function () { return escena.servilleta.apply(escena, arguments); }),
        mostrarOpciones: conEscena(function () { return escena.mostrarOpciones.apply(escena, arguments); }),
        aciertoEscondido: conEscena(function () { return escena.aciertoEscondido.apply(escena, arguments); }),
        ponerEnLugares: conEscena(function () { return escena.ponerEnLugares.apply(escena, arguments); }),
        senalarLugar: conEscena(function () { return escena.senalarLugar.apply(escena, arguments); }),
        mariposaCambio: conEscena(function () { return escena.mariposaCambio.apply(escena, arguments); }),
        llegar: conEscena(function () { return escena.llegar.apply(escena, arguments); }),
        aCesta: conEscena(function () { return escena.aCesta.apply(escena, arguments); }),
        cerrarCesta: conEscena(function () { return escena.cerrarCesta.apply(escena, arguments); }),
        abrirCesta: conEscena(function () { return escena.abrirCesta.apply(escena, arguments); }),
        sacarABandeja: conEscena(function () { return escena.sacarABandeja.apply(escena, arguments); }),
        completarOrden: conEscena(function () { return escena.completarOrden.apply(escena, arguments); }),
        verOtraVez: conEscena(function () { return escena.verOtraVez.apply(escena, arguments); }),
        encajar: conEscena(function () { return escena.encajar.apply(escena, arguments); }),
        manoA: conEscena(function () { return escena.manoA.apply(escena, arguments); }),
        manoToque: conEscena(function () { return escena.manoToque.apply(escena, arguments); }),
        demoTocar: conEscena(function () { return escena.demoTocar.apply(escena, arguments); }),
        demoLlevar: conEscena(function () { return escena.demoLlevar.apply(escena, arguments); }),
        decorado: function (a) { if (escena) escena.decorado(a); },
        prepararEscondido: function (n) { if (escena) escena.prepararEscondido(n); },
        prepararLugares: function (f, n) { if (escena) escena.prepararLugares(f, n); },
        prepararOrden: function (n) { if (escena) escena.prepararOrden(n); },
        lupaACasa: function () { if (escena) escena.lupaACasa(); },
        rebotar: conEscena(function (id, aviso) { return escena.volverACasa(escena.obj[id], aviso !== false); }),
        pista: function (i) { if (escena) escena.pista(i); },
        sitiosAyuda: function (ids) { return escena ? escena.sitiosAyuda(ids) : []; },
        puntosDesafio: function (a, k, anim) { if (escena) escena.puntosDesafio(a, k, anim); },
        manoOcultar: function () { if (escena) escena.manoOcultar(); },
        soltarSel: function () { if (escena) escena.soltarSel(); },
        aPantalla: aPantalla,
        /** Hueco libre para el globo de diálogo cuando nadie está en escena (arriba a la izquierda, bajo el cielo). */
        zonaGlobo: function () { return { x: 20, base: 330 }; },
        /** Pruebas: tocar un juguete por los mismos manejadores de puntero. */
        probar: {
            escena: function () { return escena; },
            tocar: function (id) { var o = escena && escena.obj[id]; if (!o) return false; escena.bajar(o.x, o.y + o.ly); return true; },
            info: function () {
                var e = escena;
                return {
                    fase: e.fase, entradaOn: e.entradaOn, ocupado: e.ocupado, saltos: e.saltosHechos, tapa: +e.mo.tapaK.toFixed(2),
                    objetos: Object.keys(e.obj).map(function (id) { var o = e.obj[id]; return { id: id, estado: o.estado, fila: o.fila, x: Math.round(o.x), y: Math.round(o.y) }; }),
                    medallas: e.medallas.map(function (m) { return !!m; })
                };
            }
        }
    };
    global.EscenaPicnic = API;
})(typeof window !== "undefined" ? window : globalThis);
