/**
 * EscenaCorteza — «Descifrando la Pista de la Corteza», El Radar del Bosque (Phaser 4, mundo fijo de 1600 × 900).
 * Un bosque mágico con profundidad (cielo, árboles lejanos y medios, rayos de luz, luciérnagas, hojas que caen, suelo y plantas
 * de primer plano) y, al centro, el radar: base de madera y metal, núcleo con pantalla de proyecciones, aro de energía,
 * engranajes y 3 luces (naranja, verde, marrón dorado). Cuatro niveles, cada uno con su gesto (config.actividades[].mecanica):
 *
 *   bandeja     tocar un objeto de la bandeja (se eleva, gira y se evalúa).
 *   hojarasca   barrer con el dedo el montón de hojas que tapa cada objeto; ya destapado, tocarlo.
 *   telescopio  arrastrar un visor por un riel: el haz ilumina el objeto de arriba; al soltar se elige ese.
 *   raiz        trazar desde el radar una raíz que sigue el dedo; la punta que toca un objeto lo elige.
 *
 * No decide (ReglasCorteza.evaluar) ni habla (script.js): dibuja, lee el dedo y avisa con eventos
 * (elegido, correcto, incorrecto, altavoz, ayuda, demoAcierto). Todo lo estático se hornea una vez (GraficosCorteza);
 * lo que se mueve son imágenes, tweens y emisores de partículas, nunca Graphics redibujado por cuadro.
 */
(function (global) {
    "use strict";

    var Phaser = global.Phaser;
    var G = global.GraficosCorteza;
    var W = 1600, H = 900, RX = 800, RY = 450;
    var FUENTE = "Fredoka, 'Arial Rounded MT Bold', Arial, sans-serif";
    var C = { naranja: 0xff9a3c, verde: 0x69db7c, dorado: 0xd9a441, azul: 0x4dabf7, oro: 0xffd66b, cian: 0x7ff5e8, amarillo: 0xffe27a, calido: 0xfff2a8 };
    var LUCES = [{ x: 690, y: 598, col: C.naranja, em: "naranja" }, { x: 800, y: 606, col: C.verde, em: "verde" }, { x: 910, y: 598, col: C.dorado, em: "dorado" }];
    var ESC = 150 / 400;            // objeto en pantalla: 150 px de un SVG horneado a 400
    var HIT = 85;                   // radio de toque (zona de 170 px)
    var L = {
        bandeja: { xs: [330, 565, 800, 1035, 1270], y: 758 },
        hojarasca: { pts: [[250, 745], [520, 790], [790, 752], [1050, 790], [1290, 745]] },
        telescopio: { pts: [[230, 330], [470, 255], [800, 215], [1130, 255], [1370, 330]], rama: [195, 150, 118, 150, 195], rielY: 835 },
        raiz: { pts: [[250, 300], [420, 640], [800, 745], [1180, 640], [1350, 300]] }
    };
    var cb = {};
    var S = { cfg: null, juego: {}, etq: {}, objs: {} };
    var juego = null, escena = null, el = null, espera = null;

    // ------------------------------------------------------------------ utilidades
    function emitir(n, d) { if (cb[n]) { try { cb[n](d); } catch (e) { console.error("[Corteza] evento " + n, e); } } }
    function sonar(n, a) { var s = global.SonidosCorteza; if (s && typeof s[n] === "function") { try { s[n](a); } catch (e) { /* sin audio */ } } }
    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    function lerp(a, b, t) { return a + (b - a) * t; }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function dist(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
    function azar(a, b) { return a + Math.random() * (b - a); }
    function evaluar(reto, id) {
        var R = global.ReglasCorteza;
        if (R && typeof R.evaluar === "function") return R.evaluar(reto, id);
        if (reto && id === reto.correcta) return "acierto";
        return reto && (reto.casi || []).indexOf(id) >= 0 ? "casi" : "otro";
    }
    function barrido() { return Number(S.juego.barridoCobertura) || 0.6; }
    function inicioRaiz() { return Math.max(Number(S.juego.raizInicioPx) || 90, 170); }

    class Escena extends Phaser.Scene {
        constructor() { super({ key: "corteza" }); }

        create() {
            escena = this;
            var self = this;
            G.claves().forEach(function (k) { if (!self.textures.exists(k)) self.textures.addCanvas(k, G.lienzo(k)); });
            var vc = document.createElement("canvas"); vc.width = 800; vc.height = 450; var vx = vc.getContext("2d");
            var vg = vx.createRadialGradient(400, 225, 200, 400, 225, 520); vg.addColorStop(0, "rgba(0,18,14,0)"); vg.addColorStop(1, "rgba(0,18,14,0.55)"); vx.fillStyle = vg; vx.fillRect(0, 0, 800, 450);
            this.textures.addCanvas("vineta", vc);
            this.t = 0; this.objs = []; this.decor = []; this.piezas = []; this.mec = null; this.reto = null; this.habil = false; this.entradaOn = false; this.ocupado = false;
            this.estado = "presentando"; this.puntero = null; this.ayudaAuto = true; this.tQuieto = 0; this.pausado = false; this.demoCancel = false; this.enDemo = false;
            this.pulso = 0; this.vib = 0; this.energia = 0; this.ambCol = C.calido; this.pistaK = -1; this.encendidas = [false, false, false]; this.ultimo = null; this.M = {};
            this.armarFondo(); this.armarRadar(); this.armarEmisores();
            this.input.on("pointerdown", function (p) { self.bajar(p.x, p.y, p.id, false); });
            this.input.on("pointermove", function (p) { self.mover(p.x, p.y, p.id); });
            this.input.on("pointerup", function (p) { self.subir(p.x, p.y, p.id); });
            this.input.on("pointerupoutside", function (p) { self.subir(p.x, p.y, p.id); });
            if (espera) { var r = espera; espera = null; r(true); }
        }

        // ---------------------------------------------------------------- ayudas de dibujo
        tx(k) { return this.textures.exists(k) ? k : "punto"; }
        img(k, x, y) { return this.add.image(x, y, this.tx(k)); }
        cosa(o) { this.decor.push(o); return o; }
        tw(cfg) { var self = this; return new Promise(function (res) { cfg.onComplete = function () { res(); }; self.tweens.add(cfg); }); }
        anim(ms, fn, ease) {
            var self = this;
            return new Promise(function (res) { self.tweens.addCounter({ from: 0, to: 1, duration: ms, ease: ease || "Linear", onUpdate: function (t) { fn(t.getValue()); }, onComplete: function () { fn(1); res(); } }); });
        }
        chis(n, x, y, c) { var e = this.em && this.em[n]; if (e && e.explode) { try { e.explode(c || 8, x, y); } catch (err) { /* sin partículas */ } } }
        onda(x, y, col, esc, ms) {
            var o = this.img("aro", x, y).setTint(col || C.cian).setBlendMode(Phaser.BlendModes.ADD).setScale(0.2).setAlpha(0.9).setDepth(31);
            this.tw({ targets: o, scale: esc || 1.8, alpha: 0, duration: ms || 700, ease: "Sine.easeOut" }).then(function () { o.destroy(); });
        }
        destello(col, a) { var v = this.img("negro", W / 2, H / 2).setScale(W / 4, H / 4).setTint(col || 0xffffff).setBlendMode(Phaser.BlendModes.ADD).setAlpha(a || 0.35).setDepth(48); this.tw({ targets: v, alpha: 0, duration: 600 }).then(function () { v.destroy(); }); }

        // ---------------------------------------------------------------- bosque
        armarFondo() {
            var self = this;
            this.img("cielo", 800, 450).setDepth(0);
            this.img("lejanos", 800, 450).setDepth(1);
            this.rayos = [];
            [[250, -14, 1.3], [640, -8, 1.0], [980, 10, 1.4], [1330, 16, 1.1], [1500, 6, 0.8]].forEach(function (r, i) {
                var im = self.img("rayo", r[0], -10).setOrigin(0.5, 0).setAngle(r[1]).setScale(r[2], 1.15).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.3).setDepth(2.5);
                self.rayos.push({ im: im, x: r[0], f: i * 1.7, base: 0.3 });
            });
            this.img("medios", 800, 450).setDepth(3);
            this.medGlow = this.img("medios", 800, 450).setTint(0xffd66b).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setDepth(3.2);
            this.img("copa", 800, 120).setDepth(4);
            this.img("suelo", 800, 450).setDepth(5);
            this.luci = [];
            for (var i = 0; i < 26; i++) {
                var fondo = i < 14, im = this.img("luci", 0, 0).setTint(C.calido).setBlendMode(Phaser.BlendModes.ADD).setDepth(fondo ? 4.5 : 36).setScale(fondo ? azar(0.5, 0.9) : azar(0.7, 1.2));
                this.luci.push({ im: im, bx: azar(40, W - 40), by: azar(120, fondo ? 640 : 860), ax: azar(20, 80), ay: azar(12, 50), v: azar(0.25, 0.7), f: azar(0, 6.3) });
            }
            this.hojasC = [];
            var cols = [0xe8a23a, 0xd2692a, 0xc9852f, 0xf0c24a, 0xb85a22];
            for (var j = 0; j < 16; j++) {
                var h = this.img("hoja", 0, 0).setTint(cols[j % 5]).setDepth(35).setScale(azar(0.3, 0.55));
                this.hojasC.push({ im: h, x: azar(0, W), y: azar(-60, H), v: azar(26, 62), s: azar(0.6, 1.6), f: azar(0, 6.3), g: azar(-1.2, 1.2), a: azar(18, 46) });
            }
            this.plantas = [];
            [["planta0", 20, 925, 0.95, 0.4], ["planta1", 1590, 935, 0.85, 0.5], ["planta2", 1435, 935, 0.62, 0.3]].forEach(function (p, i) {
                var im = self.img(p[0], p[1], p[2]).setOrigin(0.5, 1).setScale(p[3]).setDepth(40);
                self.plantas.push({ im: im, f: i * 2.1, a: p[4] });
            });
            this.img("vineta", 800, 450).setScale(2).setDepth(45);
        }

        armarEmisores() {
            var self = this, B = Phaser.BlendModes;
            function em(tex, tint, cfg) {
                try {
                    return self.add.particles(0, 0, self.tx(tex), Object.assign({ emitting: false, lifespan: { min: 500, max: 1100 }, speed: { min: 70, max: 260 }, angle: { min: 0, max: 360 }, scale: { start: 0.8, end: 0 }, alpha: { start: 1, end: 0 }, blendMode: B.ADD, gravityY: 80, tint: tint }, cfg || {})).setDepth(30);
                } catch (e) { console.warn("[Corteza] sin partículas", e); return null; }
            }
            this.em = {
                naranja: em("chispa", C.naranja), verde: em("chispa", C.verde), dorado: em("chispa", C.dorado), blanco: em("chispa", 0xffffff, { speed: { min: 30, max: 120 }, scale: { start: 0.5, end: 0 } }),
                azul: em("punto", C.azul, { speed: { min: 60, max: 180 }, scale: { start: 0.9, end: 0 }, gravityY: 0 }),
                hojaV: em("hoja", 0x7cf08a, { blendMode: B.NORMAL, scale: { start: 0.6, end: 0.15 }, rotate: { min: 0, max: 360 }, gravityY: 260, lifespan: { min: 800, max: 1500 }, speed: { min: 120, max: 380 } }),
                hojaD: em("hoja", 0xe0a238, { blendMode: B.NORMAL, scale: { start: 0.6, end: 0.15 }, rotate: { min: 0, max: 360 }, gravityY: 260, lifespan: { min: 700, max: 1400 }, speed: { min: 80, max: 300 } }),
                polvo: em("punto", 0xc9a066, { blendMode: B.NORMAL, speed: { min: 20, max: 90 }, scale: { start: 0.35, end: 0.05 }, alpha: { start: 0.5, end: 0 }, gravityY: 30 })
            };
        }

        // ---------------------------------------------------------------- radar
        armarRadar() {
            var self = this, B = Phaser.BlendModes, r = this.rad = {};
            r.glow = this.img("resplandor", RX, RY).setScale(3.6).setBlendMode(B.ADD).setTint(C.cian).setAlpha(0.3).setDepth(9.5);
            r.gears = [[this.img("engr1", 555, 530).setDepth(10), 0.28], [this.img("engr1", 1045, 530).setDepth(10), -0.28], [this.img("engr2", 455, 412).setDepth(10), -0.5], [this.img("engr2", 1145, 412).setDepth(10), 0.5]];
            r.gears[0][0].setRotation(0.2); r.gears[1][0].setRotation(0.5);
            r.base = this.img("radarBase", RX, 580).setDepth(11);
            r.aro = this.img("radarAro", RX, RY).setScale(0.9).setBlendMode(B.ADD).setDepth(12.2);
            r.bisel = this.img("radarBisel", RX, RY).setDepth(12.5);
            r.pant = this.img("proy_idle", RX, RY).setScale(1.18).setDepth(12.6);
            r.vidrio = this.img("radarVidrio", RX, RY).setDepth(12.8);
            r.luces = LUCES.map(function (l) {
                var g = self.img("resplandor", l.x, l.y).setScale(0.8).setBlendMode(B.ADD).setTint(l.col).setAlpha(0).setDepth(13);
                var o = self.img("orbe", l.x, l.y).setScale(0.42).setTint(0x2c3138).setDepth(13.2);
                return { g: g, o: o };
            });
            this.etiq = LUCES.map(function (l, i) {
                var ex = l.x + (i - 1) * 70, ey = l.y + 56 + (i === 1 ? 6 : 0);
                var ch = self.img("chapa", ex, ey).setDepth(13.3).setAlpha(0).setTint(l.col);
                var tx = self.add.text(ex, ey, "", { fontFamily: FUENTE, fontSize: "22px", fontStyle: "bold", color: "#ffffff", stroke: "#08201c", strokeThickness: 4 }).setOrigin(0.5).setDepth(13.4).setAlpha(0);
                return { ch: ch, tx: tx, ex: ex };
            });
            r.nucleo = [r.bisel, r.pant, r.vidrio];
        }

        setProy(n, sinSonido) {
            var k = "proy_" + n, p = this.rad.pant;
            if (!this.textures.exists(k)) k = "proy_idle";
            p.setTexture(k); this.tweens.killTweensOf(p);
            p.setAlpha(0.2).setScale(0.8);
            this.tw({ targets: p, alpha: 1, scale: 1.18, duration: 380, ease: "Back.easeOut" });
            if (!sinSonido) sonar("proyeccion");
        }
        etiquetaDe(k) { var e = this.reto && this.reto.pistas ? this.reto.pistas[k] : null; return (e && S.etq[e]) || null; }
        pulsar(f) { this.pulso = Math.max(this.pulso, f || 1); this.vib = Math.max(this.vib, f || 1); }

        pista(k) {
            var self = this;
            if (k < 0) {
                this.pistaK = -1; this.encendidas = [false, false, false]; this.energia = 0.4; this.ambCol = C.calido;
                this.rad.luces.forEach(function (l) { self.tweens.killTweensOf(l.o); l.o.setTint(0x2c3138); l.g.setAlpha(0); });
                this.etiq.forEach(function (e) { e.tx.setAlpha(0); e.ch.setAlpha(0); });
                this.luci.forEach(function (f) { f.im.setTint(C.calido); });
                this.rayos.forEach(function (ry) { ry.im.setTint(0xffffff); });
                this.setProy("idle", true);
                return;
            }
            k = clamp(k | 0, 0, 2);
            var l = LUCES[k], e = this.etiquetaDe(k);
            this.pistaK = k; this.encendidas[k] = true; this.ambCol = l.col; this.energia = 1;
            this.pulsar(1);
            sonar("pulso"); sonar("luz", k);
            this.rad.luces[k].o.setTint(l.col); this.rad.luces[k].g.setAlpha(0.95);
            this.tw({ targets: this.rad.luces[k].o, scale: 0.6, duration: 160, yoyo: true, ease: "Sine.easeOut" });
            this.onda(l.x, l.y, l.col, 1.1, 650);
            this.onda(RX, RY, l.col, 2.2, 900);
            this.chis(l.em, l.x, l.y, 14); this.chis(l.em, RX, RY - 60, 14);
            var cor = e && e.corto ? e.corto : "";
            this.etiq[k].tx.setText(cor); var anch = this.etiq[k].tx.width; this.etiq[k].tx.setScale(anch > 150 ? 150 / anch : 1); this.etiq[k].ch.setScale(Math.max(0.7, (Math.min(anch, 150) + 34) / 150), 1);
            this.tw({ targets: [this.etiq[k].tx, this.etiq[k].ch], alpha: 1, duration: 300 });
            this.setProy(e && e.proyeccion ? e.proyeccion : "idle");
            this.luci.forEach(function (f) { f.im.setTint(l.col); });
            this.rayos.forEach(function (ry) { ry.im.setTint(l.col === C.verde ? 0xc8ffc0 : l.col === C.dorado ? 0xffe6a0 : 0xffd2a0); });
            this.medGlowPulso(0.18, l.col);
            for (var i = 0; i < 6; i++) this.chis("hojaV", azar(200, 1400), azar(0, 80), 1);
        }
        medGlowPulso(a, col) {
            this.medGlow.setTint(col || 0xffd66b); this.tweens.killTweensOf(this.medGlow);
            this.medGlow.setAlpha(a); this.tw({ targets: this.medGlow, alpha: 0, duration: 1400, ease: "Sine.easeOut" });
        }

        // ---------------------------------------------------------------- objetos
        crearObj(id, x, y, o2) {
            o2 = o2 || {};
            var o = { id: id, hx: x, hy: y, vivo: true, demo: !!o2.demo, dy: o2.dy == null ? 62 : o2.dy, extras: [], fase: Math.random() * 6 };
            o.sombra = this.img("punto", x, y + o.dy).setTint(0x000000).setScale(2.5, 0.62).setAlpha(0.42).setDepth(8);
            o.halo = this.img("resplandor", 0, 0).setBlendMode(Phaser.BlendModes.ADD).setTint(C.oro).setScale(1.5).setAlpha(0);
            o.img = this.img("obj-" + id, 0, 0).setScale(ESC);
            o.cont = this.add.container(x, y, [o.halo, o.img]).setDepth(15);
            o.cont.setScale(0);
            o.sombra.setAlpha(0); o.sb = 0;
            this.objs.push(o);
            return o;
        }
        quitarObj(o) {
            o.vivo = false;
            [o.cont, o.img, o.halo, o.sombra].forEach(function (g) { try { escena.tweens.killTweensOf(g); } catch (e) { /* ya */ } });
            if (o.pila) o.pila.hojas.forEach(function (h) { try { escena.tweens.killTweensOf(h.im); h.im.destroy(); } catch (e) { /* ya */ } });
            o.extras.forEach(function (g) { try { g.destroy(); } catch (e) { /* ya */ } });
            try { o.cont.destroy(); o.sombra.destroy(); } catch (e) { /* ya */ }
        }
        limpiarObjs() {
            var self = this;
            this.objs.slice().forEach(function (o) { self.quitarObj(o); });
            this.objs = [];
            this.quitarRaiz(true);
            this.piezas.forEach(function (g) { try { g.destroy(); } catch (e) { /* ya */ } }); this.piezas = [];
            this.M.arr = false; this.M.tap = null;
        }
        limpiarDecor() {
            var self = this;
            this.decor.forEach(function (g) { try { self.tweens.killTweensOf(g); g.destroy(); } catch (e) { /* ya */ } });
            this.decor = []; this.haz = null; this.visor = null;
        }
        aparecer(o, i, ms) {
            var self = this;
            return new Promise(function (res) {
                self.time.delayedCall(i * 90, function () {
                    if (!o.vivo) { res(); return; }
                    o.cont.setScale(0).setAngle(azar(-10, 10));
                    self.tw({ targets: o.cont, scale: 1, angle: 0, duration: ms || 420, ease: "Back.easeOut" }).then(res);
                    self.tw({ targets: o, sb: 0.42, duration: 360 });
                    if (i === 0) sonar("aparece");
                });
            });
        }

        cargarActividad(n) {
            var self = this, act = (S.cfg.actividades || [])[n] || {}, mec = act.mecanica || "bandeja";
            this.entradaOn = false; this.habil = false; this.ocupado = false; this.enDemo = false;
            this.limpiarObjs(); this.limpiarDecor();
            this.mec = mec; this.actN = n; this.reto = null; this.M = {};
            this.pista(-1);
            var f = this["decor_" + mec];
            this.estado = "presentando";
            return f ? f.call(this) : Promise.resolve();
        }
        entradaDecor(g, dy) { g.setAlpha(0); var y = g.y; g.y = y + (dy || 40); this.tw({ targets: g, alpha: 1, y: y, duration: 600, ease: "Cubic.easeOut" }); }
        decor_bandeja() {
            var t = this.cosa(this.img("bandeja", 800, 790).setDepth(6.5)); this.entradaDecor(t, 60); sonar("barrido");
            return sleep(620);
        }
        decor_hojarasca() { sonar("hojas"); return sleep(300); }
        decor_telescopio() {
            var self = this, T = L.telescopio;
            var rama = this.cosa(this.img("rama", 800, 160).setDepth(6)); this.entradaDecor(rama, -60);
            var riel = this.cosa(this.img("riel", 800, T.rielY).setDepth(6.4)); this.entradaDecor(riel, 50);
            T.pts.forEach(function (p, i) {
                var yb = T.rama[i] + 2, largo = Math.max(8, p[1] - 70 - yb);
                self.cosa(self.img("cuerda", p[0], yb).setOrigin(0.5, 0).setScale(1, largo / 64).setDepth(6.2));
                self.cosa(self.img("nidoAtras", p[0], p[1] + 58).setScale(0.62).setDepth(14.5));
                self.cosa(self.img("nidoFrente", p[0], p[1] + 58).setScale(0.62).setDepth(16));
            });
            this.haz = this.cosa(this.img("haz", 800, 727).setOrigin(0.5, 1).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.55).setDepth(9));
            this.visor = this.cosa(this.img("visor", 800, T.rielY + 5).setOrigin(0.5, 0.93).setDepth(9.5));
            this.M.vx = 800; this.M.vxMeta = 800;
            sonar("riel");
            return sleep(650);
        }
        decor_raiz() {
            var self = this;
            L.raiz.pts.forEach(function (p, i) {
                var pl = self.cosa(self.img(i % 2 ? "hongo" : "piedraBase", p[0], p[1] + 72).setScale(0.85).setDepth(7));
                self.entradaDecor(pl, 40);
            });
            sonar("raiz", 0.2);
            return sleep(650);
        }

        cargarReto(reto) {
            this.limpiarObjs();
            this.reto = reto; this.habil = false; this.ocupado = false; this.ultimo = null; this.estado = "presentando"; this.enDemo = false;
            this.pista(-1);
            return this.colocar(reto.opciones || [], false);
        }
        /** Coloca las 5 opciones según la mecánica (deshabilitadas). */
        colocar(ids, demo) {
            var self = this, mec = this.mec, ps = [];
            var G2 = L[mec] || L.bandeja;
            ids.forEach(function (id, i) {
                var x, y, o;
                if (mec === "bandeja") { x = L.bandeja.xs[i]; y = L.bandeja.y; o = self.crearObj(id, x, y, { demo: demo }); }
                else if (mec === "hojarasca") { x = G2.pts[i][0]; y = G2.pts[i][1]; o = self.crearObj(id, x, y, { demo: demo, dy: 52 }); self.armarPila(o); }
                else if (mec === "telescopio") { x = G2.pts[i][0]; y = G2.pts[i][1]; o = self.crearObj(id, x, y, { demo: demo, dy: 60 }); o.img.setTint(0x8493a6); o.balanceo = true; }
                else { x = G2.pts[i][0]; y = G2.pts[i][1]; o = self.crearObj(id, x, y, { demo: demo, dy: 56 }); }
                o.slot = i;
                if (mec === "hojarasca") { o.cont.setScale(1); o.img.setAlpha(0); ps.push(sleep(300 + i * 90)); self.aparecerPila(o, i); }
                else ps.push(self.aparecer(o, i));
            });
            return Promise.all(ps).then(function () { return sleep(150); });
        }
        activar() {
            var self = this;
            this.habil = true; this.tQuieto = 0; this.estado = "jugando";
            this.objs.forEach(function (o, i) {
                if (!o.vivo || o.demo) return;
                self.time.delayedCall(i * 70, function () {
                    if (!o.vivo) return;
                    if (o.pila && !o.pila.destapado) { self.mecerPila(o); return; }
                    self.tw({ targets: o.cont, scaleX: 1.08, scaleY: 1.08, duration: 150, yoyo: true });
                    self.chis("blanco", o.cont.x, o.cont.y - 20, 3);
                });
            });
            this.pulsar(0.6);
            return Promise.resolve();
        }

        // ---------------------------------------------------------------- hojarasca
        armarPila(o) {
            var self = this, cx = o.hx, cy = o.hy + 16, n = 28, pila = o.pila = { cx: cx, cy: cy, hojas: [], total: n, quitadas: 0, destapado: false };
            var mont = this.img("punto", cx, cy + 40).setTint(0x1a0f05).setScale(3.9, 1.1).setAlpha(0).setDepth(7.4);
            var cont = this.img("punto", cx, cy + 6).setTint(0x7a4a1e).setScale(3.0, 1.55).setAlpha(0).setDepth(7.5);
            var cont2 = this.img("punto", cx, cy + 2).setTint(0xb8803a).setScale(2.3, 1.2).setAlpha(0).setDepth(7.6);
            o.extras.push(mont, cont, cont2); pila.mont = mont; pila.cont = [cont, cont2];
            for (var i = 0; i < n; i++) {
                var a = Math.random() * 6.283, rr = Math.sqrt(Math.random()), px = cx + Math.cos(a) * 74 * rr, py = cy + Math.sin(a) * 42 * rr;
                var im = this.img("hojaS" + (i % 4), px, py).setScale(0).setAngle(azar(0, 360)).setDepth(16 + py / 1000).setTint(i % 5 === 0 ? 0xdddddd : 0xffffff);
                pila.hojas.push({ im: im, vx: 0, vy: 0, vr: 0, vuela: false, t: 0, esc: azar(0.5, 0.74), bx: px, by: py });
            }
        }
        aparecerPila(o, i) {
            var self = this, p = o.pila;
            this.time.delayedCall(i * 90, function () {
                if (!o.vivo) return;
                self.tw({ targets: p.mont, alpha: 0.6, duration: 400 }); self.tw({ targets: p.cont[0], alpha: 0.75, duration: 400 }); self.tw({ targets: p.cont[1], alpha: 0.5, duration: 400 });
                p.hojas.forEach(function (h, k) { self.tw({ targets: h.im, scale: h.esc, duration: 300, delay: k * 6, ease: "Back.easeOut" }); });
                if (i === 0) sonar("hojas");
            });
        }
        mecerPila(o) { var self = this; o.pila.hojas.forEach(function (h, k) { if (!h.vuela) self.tw({ targets: h.im, angle: h.im.angle + 14, y: h.by - 5, duration: 160 + k * 4, yoyo: true }); }); }
        barrer(x, y) {
            var self = this, hubo = false;
            this.objs.forEach(function (o) {
                var p = o.pila;
                if (!o.vivo || !p || p.destapado) return;
                p.hojas.forEach(function (h) {
                    if (h.vuela) return;
                    var d = dist(h.im.x, h.im.y, x, y);
                    if (d < 66) {
                        var dx = h.im.x - x, dy = h.im.y - y, n = Math.max(1, d), v = azar(260, 420);
                        h.vuela = true; h.vx = dx / n * v + (self.M.dxm || 0) * 4; h.vy = dy / n * v - azar(40, 160); h.vr = azar(-420, 420); h.t = 0;
                        p.quitadas++; hubo = true;
                    }
                });
                var cob = p.quitadas / p.total;
                o.img.setAlpha(clamp((cob - 0.12) / 0.3, 0, 1));
                o.sb = 0.42 * clamp((cob - 0.12) / 0.3, 0, 1);
                if (cob >= barrido()) self.destapar(o);
            });
            if (hubo) { sonar("hojas"); this.chis("hojaD", x, y, 2); this.chis("polvo", x, y, 2); }
        }
        destapar(o) {
            var p = o.pila, self = this;
            if (p.destapado) return;
            p.destapado = true;
            p.hojas.forEach(function (h) { if (!h.vuela) { var dx = h.im.x - o.hx, dy = h.im.y - o.hy, n = Math.max(1, dist(dx, dy, 0, 0)); h.vuela = true; h.vx = dx / n * azar(160, 320); h.vy = dy / n * azar(80, 200) - 60; h.vr = azar(-300, 300); h.t = 0; } });
            this.tw({ targets: [p.mont].concat(p.cont), alpha: 0, duration: 500 });
            o.img.setAlpha(1); o.sb = 0.42;
            this.tw({ targets: o.cont, scale: 1.18, duration: 180, yoyo: true, ease: "Sine.easeOut" });
            this.onda(o.hx, o.hy, C.oro, 1.4, 600); this.chis("dorado", o.hx, o.hy, 12); this.chis("hojaV", o.hx, o.hy, 6);
            sonar("luz", 1);
        }

        // ---------------------------------------------------------------- entrada: dedo
        objEn(x, y, soloDestapados) {
            var mejor = null, md = HIT;
            this.objs.forEach(function (o) {
                if (!o.vivo || o.hecho) return;
                if (soloDestapados && o.pila && !o.pila.destapado) return;
                var d = dist(x, y, o.cont.x, o.hy);
                if (d < md) { md = d; mejor = o; }
            });
            return mejor;
        }
        permitido(demo) { return demo || (this.entradaOn && !this.pausado && !this.enDemo); }
        bajar(x, y, id, demo) {
            if (!this.permitido(demo) || this.puntero) return;
            if (this.ocupado) return;
            var mec = this.mec;
            this.puntero = { id: id, x: x, y: y, demo: !!demo }; this.tQuieto = 0; this.M.tap = null; this.M.mov = 0; this.M.dxm = 0;
            this.chis("blanco", x, y, 3);
            var enRadar = dist(x, y, RX, RY) < 150;
            if (mec === "raiz") {
                if (this.habil && dist(x, y, RX, RY) <= inicioRaiz()) { this.M.raiz = { segs: [], ult: { x: x, y: y }, largo: 0, cerrada: false, hoja: 0 }; this.pulsar(0.5); sonar("raiz", 0); }
                else if (this.habil) { this.onda(RX, RY, C.cian, 1.6, 600); }
                return;
            }
            if (enRadar && !(mec === "telescopio" && y > 700)) { this.M.radarTap = true; return; }
            if (!this.habil) return;
            if (mec === "telescopio") {
                var v = this.M.vx != null ? this.M.vx : 800;
                if (y > 690 && x < 1400 || dist(x, y, v, L.telescopio.rielY - 50) < 130) { this.M.arr = true; this.M.vxMeta = clamp(x, 230, 1370); sonar("agarrar"); }
                return;
            }
            var o = this.objEn(x, y, true);
            if (o) { this.M.tap = o; this.tw({ targets: o.cont, scale: 1.1, duration: 90 }); }
        }
        mover(x, y, id) {
            var p = this.puntero;
            if (!p || p.id !== id) return;
            this.M.dxm = x - p.x; this.M.mov = (this.M.mov || 0) + dist(x, y, p.x, p.y);
            var px = p.x, py = p.y; p.x = x; p.y = y; this.tQuieto = 0;
            if (this.ocupado) return;
            var mec = this.mec, n = Math.floor(dist(x, y, px, py) / 14);
            if (n > 0 && Math.random() < 0.7) { this.chis("blanco", x, y, 1); if (this.mec !== "raiz") this.chis(this.pistaK >= 0 ? LUCES[this.pistaK].em : "blanco", x, y, 1); }
            if (mec === "hojarasca" && this.habil) {
                var pasos = Math.max(1, Math.ceil(dist(x, y, px, py) / 30));
                for (var i = 1; i <= pasos; i++) this.barrer(lerp(px, x, i / pasos), lerp(py, y, i / pasos));
            } else if (mec === "telescopio" && this.M.arr) {
                var nv = clamp(x, 230, 1370);
                if (Math.abs(nv - this.M.vxMeta) > 18) sonar("riel");
                this.M.vxMeta = nv;
            } else if (mec === "raiz" && this.M.raiz && !this.M.raiz.cerrada) this.crecerRaiz(x, y);
        }
        subir(x, y, id) {
            var p = this.puntero;
            if (!p || p.id !== id) return;
            this.puntero = null; this.tQuieto = 0;
            var mec = this.mec, M = this.M, demo = p.demo;
            if (M.radarTap) { M.radarTap = false; if (!demo && !this.ocupado) { this.pulsar(0.8); sonar("pulso"); emitir("altavoz"); } return Promise.resolve(); }
            if (this.ocupado) return Promise.resolve();
            if (mec === "telescopio") {
                if (!M.arr) return Promise.resolve();
                M.arr = false;
                var o = this.cercanoVisor();
                if (!o) { sonar("regreso"); return Promise.resolve(); }
                var self = this;
                return this.tw({ targets: M, vxMeta: o.hx, duration: 140, ease: "Sine.easeOut" }).then(function () { return self.elegir(o); });
            }
            if (mec === "raiz") {
                var r = M.raiz;
                if (!r) return Promise.resolve();
                if (!r.cerrada) { if (r.largo < 24 && !demo) emitir("altavoz"); this.quitarRaiz(false); }
                return Promise.resolve();
            }
            var t = M.tap; M.tap = null;
            if (t && t.vivo) {
                this.tw({ targets: t.cont, scale: 1, duration: 100 });
                var o2 = this.objEn(x, y, true);
                if (o2 === t) return this.elegir(t);
            }
            return Promise.resolve();
        }

        // ---------------------------------------------------------------- raíz
        crecerRaiz(x, y) {
            var r = this.M.raiz, self = this;
            var d = dist(x, y, r.ult.x, r.ult.y);
            if (d < 12) return;
            var n = Math.floor(d / 12);
            for (var i = 1; i <= n; i++) {
                var sx = lerp(r.ult.x, x, i / n), sy = lerp(r.ult.y, y, i / n);
                var k = r.segs.length, es = Math.max(0.34, 0.78 - k * 0.0035);
                var s = this.img("raizSeg", sx + azar(-1.5, 1.5), sy + azar(-1.5, 1.5)).setScale(es).setDepth(14).setAngle(azar(0, 360));
                r.segs.push(s);
                if (k % 7 === 6) { var h = this.img("hoja", sx, sy).setTint(0x7cf08a).setScale(0.1).setAngle(azar(0, 360)).setDepth(14.2); r.segs.push(h); this.tw({ targets: h, scale: 0.55, duration: 260, ease: "Back.easeOut" }); }
            }
            r.largo += d; r.ult = { x: x, y: y };
            if (!r.punta) r.punta = this.img("raizPunta", x, y).setBlendMode(Phaser.BlendModes.ADD).setScale(1.2).setDepth(14.5);
            r.punta.setPosition(x, y);
            sonar("raiz", clamp(r.largo / 900, 0, 1));
            var o = this.objEn(x, y, true);
            if (o && dist(x, y, o.hx, o.hy) <= 70 && this.habil) { r.cerrada = true; r.punta.setPosition(o.hx, o.hy); this.elegir(o); }
        }
        quitarRaiz(ya) {
            var r = this.M && this.M.raiz;
            if (!r) return;
            var segs = r.segs.slice(), punta = r.punta;
            this.M.raiz = null;
            if (ya) { segs.forEach(function (s) { s.destroy(); }); if (punta) punta.destroy(); return; }
            var self = this, n = segs.length;
            this.anim(Math.min(500, 160 + n * 3), function (t) {
                var vivos = Math.floor(n * (1 - t));
                for (var i = n - 1; i >= vivos; i--) if (segs[i] && segs[i].active) { segs[i].destroy(); segs[i] = null; }
                if (punta && punta.active) { var u = segs[vivos - 1]; if (u) punta.setPosition(u.x, u.y); if (t > 0.98) punta.destroy(); }
            }, "Sine.easeIn").then(function () { if (punta && punta.active) punta.destroy(); segs.forEach(function (s) { if (s && s.active) s.destroy(); }); });
            sonar("regreso");
        }

        // ---------------------------------------------------------------- telescopio
        cercanoVisor() {
            var v = this.M.vx, mejor = null, md = 150;
            this.objs.forEach(function (o) { if (!o.vivo || o.hecho) return; var d = Math.abs(o.hx - v); if (d < md) { md = d; mejor = o; } });
            return mejor;
        }

        // ---------------------------------------------------------------- resultado de una elección
        elegir(o) {
            var self = this;
            if (this.ocupado || !o || !o.vivo) return Promise.resolve();
            this.ocupado = true; this.ultimo = o; this.tQuieto = 0;
            var enDemo = this.enDemo, res;
            if (enDemo) res = o.id === (S.cfg.demo || {}).escondido ? "acierto" : "otro";
            else res = evaluar(this.reto, o.id);
            var det = { id: o.id, reto: this.reto, resultado: res };
            if (!enDemo) emitir("elegido", det);
            if (res === "acierto" && !enDemo) { this.habil = false; this.estado = "acierto"; }
            var insp = this.mec === "bandeja" || this.mec === "hojarasca" ? this.inspeccion(o) : Promise.resolve();
            return insp.then(function () {
                if (!o.vivo) return;
                if (res === "acierto" && !enDemo) { self.tw({ targets: o.halo, alpha: 0.9, duration: 200 }); emitir("correcto", det); return; }
                if (res === "casi" && !enDemo) { emitir("incorrecto", { tipo: "casi", id: o.id, reto: self.reto }); return self.animCasi(o); }
                if (!enDemo) emitir("incorrecto", { tipo: "otro", id: o.id, reto: self.reto });
                return self.animOtro(o);
            });
        }
        /** El objeto se eleva, brilla y gira un poco, como si se inspeccionara. */
        inspeccion(o) {
            sonar("agarrar");
            this.tw({ targets: o.halo, alpha: 0.55, duration: 160 });
            this.tw({ targets: o.cont, angle: { from: -9, to: 9 }, duration: 170, yoyo: true });
            this.chis("dorado", o.cont.x, o.cont.y, 5);
            return this.elevar(o, 38, 300);
        }
        elevar(o, dy, ms) { return this.tw({ targets: o.cont, y: o.hy - dy, duration: ms || 220, ease: "Sine.easeOut" }); }
        volver(o) { var self = this; return this.tw({ targets: o.cont, y: o.hy, scale: 1, angle: 0, duration: 260, ease: "Bounce.easeOut" }).then(function () { if (o.vivo) { o.halo.setAlpha(0); } }); }
        animOtro(o) {
            var self = this;
            sonar("ondaAzul");
            this.onda(RX, RY, C.azul, 3.2, 900); this.onda(o.cont.x, o.cont.y, C.azul, 1.2, 600);
            this.chis("azul", o.cont.x, o.cont.y, 10); this.pulsar(0.5); this.energia = 0.5;
            o.halo.setTint(C.azul);
            this.tw({ targets: o.halo, alpha: 0.6, duration: 180, yoyo: true });
            this.tw({ targets: o.cont, angle: { from: -7, to: 7 }, duration: 90, yoyo: true, repeat: 2 });
            this.time.delayedCall(350, function () { self.quitarRaiz(false); });
            return this.elevar(o, 34, 200).then(function () { return self.volver(o); }).then(function () { o.cont.setAngle(0); o.halo.setTint(C.oro); self.ocupado = false; });
        }
        troncoCercano(x) { var T = G.TRONCOS, m = T[0]; T.forEach(function (t) { if (Math.abs(t.x - x) < Math.abs(m.x - x)) m = t; }); return m; }
        pictoFalla(o) {
            var f = (S.cfg.objetos || {})[o.id] || {}, ps = (this.reto && this.reto.pistas) || [], k = 0, e;
            if (this.reto && this.reto.escondido === "corteza") return "tronco";
            if (f.etiquetas && f.etiquetas.length) { for (var i = 0; i < ps.length; i++) if (f.etiquetas.indexOf(ps[i]) < 0) { k = i; break; } }
            e = S.etq[ps[k]];
            return e && e.proyeccion ? e.proyeccion : "tronco";
        }
        animCasi(o) {
            var self = this, t = this.troncoCercano(o.cont.x), tx = t.x, ty = 430, ox = o.cont.x, oy = o.cont.y;
            sonar("luz", 1);
            o.halo.setTint(C.amarillo); this.tw({ targets: o.halo, alpha: 0.85, duration: 200 });
            this.tw({ targets: o.cont, scale: 1.1, duration: 200, yoyo: true });
            var d = dist(ox, oy, tx, ty), ang = Math.atan2(ty - oy, tx - ox);
            var ln = this.img("linea", ox, oy).setOrigin(0, 0.5).setRotation(ang).setTint(C.amarillo).setBlendMode(Phaser.BlendModes.ADD).setScale(0, 1.6).setDepth(29);
            this.tw({ targets: ln, scaleX: d / 256, duration: 420, ease: "Sine.easeInOut" }).then(function () {
                self.chis("dorado", tx, ty, 12); self.medGlowPulso(0.3, C.oro);
                var g = self.img("resplandor", tx, ty).setScale(0.3).setTint(C.oro).setBlendMode(Phaser.BlendModes.ADD).setDepth(29).setAlpha(0.9);
                self.tw({ targets: g, scale: 1.6, alpha: 0, duration: 700 }).then(function () { g.destroy(); });
            });
            this.pulsar(0.6);
            this.time.delayedCall(250, function () { self.setProy(self.pictoFalla(o)); self.onda(RX, RY, C.oro, 2.4, 800); });
            var pronto = sleep(650).then(function () { return o.vivo ? self.volver(o) : null; });
            this.tw({ targets: ln, alpha: 0, duration: 500, delay: 650 }).then(function () { ln.destroy(); });
            this.time.delayedCall(450, function () { self.quitarRaiz(false); });
            return sleep(1100).then(function () {
                o.halo.setAlpha(0); o.halo.setTint(C.oro); self.ocupado = false;
                self.time.delayedCall(700, function () { if (self.pistaK >= 0 && !self.ocupado) self.setProy(self.etiquetaDe(self.pistaK) ? self.etiquetaDe(self.pistaK).proyeccion : "idle", true); });
                return pronto;
            });
        }

        // ---------------------------------------------------------------- acierto
        espiral(n, ms, cx, cy, r0) {
            var self = this, cols = [0x7cf08a, 0xffd66b, 0x69db7c, 0xffe9a0, 0xd9a441], ls = [];
            for (var i = 0; i < n; i++) ls.push({ im: this.img("hoja", cx, cy).setTint(cols[i % 5]).setDepth(32).setScale(0), a: i / n * 6.283, r: azar(0, 1) });
            return this.anim(ms, function (p) {
                ls.forEach(function (l, i) {
                    var a = l.a + p * 7 + i * 0.1, rr = (r0 || 50) + p * (150 + l.r * 90);
                    l.im.setPosition(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.8).setRotation(a + 1.6).setScale(0.9 * Math.sin(p * Math.PI) + 0.1).setAlpha(p > 0.8 ? (1 - p) * 5 : 1);
                });
            }, "Sine.easeInOut").then(function () { ls.forEach(function (l) { l.im.destroy(); }); });
        }
        arbolesBrillan(a, ms) { this.medGlow.setTint(0xffe9a0); this.tweens.killTweensOf(this.medGlow); this.medGlow.setAlpha(0); this.tw({ targets: this.medGlow, alpha: a || 0.4, duration: (ms || 500), yoyo: true, hold: 600 }); }
        celebrar() {
            var self = this, o = this.ultimo;
            if (!o || !o.vivo) { o = this.objs.filter(function (k) { return k.vivo && k.id === (self.reto && self.reto.correcta); })[0] || this.objs[0]; this.ultimo = o; }
            if (!o) return Promise.resolve();
            this.habil = false; this.ocupado = true; this.estado = "celebrando"; o.hecho = true;
            sonar("crocLeaf");
            this.ambCol = C.verde; this.luci.forEach(function (f) { f.im.setTint(C.verde); });
            LUCES.forEach(function (l, i) { self.rad.luces[i].o.setTint(i === 1 ? C.verde : l.col); self.rad.luces[i].g.setAlpha(1); self.encendidas[i] = true; });
            this.pulsar(1.6); this.energia = 1.6;
            this.setProy("natural", true);
            this.destello(0xfff3b0, 0.3);
            this.quitarRaiz(false);
            this.tw({ targets: o, sb: 0, duration: 300 });
            var tex = "obj-" + o.id, big;
            return this.tw({ targets: o.cont, x: RX, y: RY, scale: 0.7, duration: 650, ease: "Cubic.easeInOut" }).then(function () {
                self.onda(RX, RY, C.verde, 3, 900); self.onda(RX, RY, C.oro, 4, 1100);
                self.chis("verde", RX, RY, 30); self.chis("dorado", RX, RY, 30); self.chis("hojaV", RX, RY, 14); self.chis("hojaD", RX, RY, 10);
                self.arbolesBrillan(0.45, 500); self.rayos.forEach(function (r) { r.base = 0.62; });
                self.time.delayedCall(2600, function () { self.rayos.forEach(function (r) { r.base = 0.3; }); });
                self.espiral(22, 1600, RX, RY, 50);
                // primer plano del objeto: se acerca para ver su textura
                var velo = self.img("negro", W / 2, H / 2).setScale(W / 4, H / 4).setAlpha(0).setDepth(50);
                self.tw({ targets: velo, alpha: 0.58, duration: 450 });
                var brillo = self.img("resplandor", RX, RY).setBlendMode(Phaser.BlendModes.ADD).setTint(C.oro).setScale(1).setAlpha(0).setDepth(50.5);
                big = self.img(self.tx(tex), RX, RY).setScale(0.3).setDepth(51);
                var aro = self.img("aro", RX, RY).setBlendMode(Phaser.BlendModes.ADD).setTint(C.oro).setScale(0.8).setAlpha(0.8).setDepth(50.6);
                o.cont.setAlpha(0);
                self.tw({ targets: brillo, alpha: 0.9, scale: 4.2, duration: 700 });
                self.tw({ targets: aro, scale: 3.4, alpha: 0, duration: 1500, ease: "Sine.easeOut" });
                return self.tw({ targets: big, scale: 0.95, duration: 650, ease: "Back.easeOut" }).then(function () {
                    var sw = self.img("brillo", RX - 190, RY).setBlendMode(Phaser.BlendModes.ADD).setAngle(18).setAlpha(0.9).setDepth(52);
                    self.tw({ targets: sw, x: RX + 190, duration: 800, ease: "Sine.easeInOut" }).then(function () { sw.destroy(); });
                    self.tw({ targets: big, angle: { from: -2.5, to: 2.5 }, duration: 700, yoyo: true, repeat: 1, ease: "Sine.easeInOut" });
                    self.chis("dorado", RX, RY, 14);
                    return sleep(1350).then(function () {
                        return Promise.all([self.tw({ targets: big, alpha: 0, scale: 1.1, duration: 400 }), self.tw({ targets: [velo, brillo], alpha: 0, duration: 450 })]);
                    }).then(function () { big.destroy(); velo.destroy(); brillo.destroy(); aro.destroy(); });
                });
            });
        }
        celebrarActividad() {
            var self = this;
            this.entradaOn = false; this.estado = "celebrando"; sonar("triunfal");
            LUCES.forEach(function (l, i) { self.rad.luces[i].o.setTint(l.col); self.rad.luces[i].g.setAlpha(1); });
            this.pulsar(1.8); this.energia = 1.8; this.destello(0xffe9a0, 0.35); this.arbolesBrillan(0.55, 600);
            this.espiral(26, 1600, RX, RY, 60);
            [0, 350, 700].forEach(function (d, i) { self.time.delayedCall(d, function () { self.onda(RX, RY, [C.verde, C.oro, C.naranja][i], 3.4, 1000); self.chis(["verde", "dorado", "naranja"][i], RX, RY, 24); self.chis("hojaV", azar(300, 1300), 100, 8); }); });
            return sleep(1900);
        }
        cinematica() {
            var self = this, cam = this.cameras.main;
            this.entradaOn = false; this.estado = "celebrando"; this.habil = false;
            this.objs.forEach(function (o) { self.tw({ targets: o.cont, alpha: 0, duration: 500 }); self.tw({ targets: o, sb: 0, duration: 500 }); });
            this.quitarRaiz(true);
            this.ambCol = C.oro; this.luci.forEach(function (f) { f.im.setTint(C.oro); });
            LUCES.forEach(function (l, i) { self.time.delayedCall(i * 350, function () { self.rad.luces[i].o.setTint(l.col); self.rad.luces[i].g.setAlpha(1); self.onda(l.x, l.y, l.col, 1.3, 800); sonar("luz", i); }); });
            this.setProy("natural", true); this.energia = 2; this.pulsar(2);
            sonar("triunfal");
            this.destello(0xfff3b0, 0.4);
            this.medGlow.setTint(0xffe9a0); this.tweens.killTweensOf(this.medGlow); this.tw({ targets: this.medGlow, alpha: 0.7, duration: 1800, yoyo: true, hold: 1000 });
            this.rayos.forEach(function (r) { r.base = 0.75; });
            [0, 900, 1800, 2700].forEach(function (d, i) { self.time.delayedCall(d, function () { self.onda(RX, RY, [C.verde, C.oro, C.cian, C.naranja][i], 4.6, 1400); self.chis(["verde", "dorado", "azul", "naranja"][i], RX, RY, 28); self.chis("hojaV", azar(200, 1400), 60, 10); self.chis("hojaD", azar(200, 1400), 60, 10); }); });
            this.espiral(30, 2400, RX, RY, 60); this.time.delayedCall(1500, function () { self.espiral(30, 2400, RX, RY, 60); });
            this.luci.forEach(function (f) { f.conv = 1; });
            var z0 = cam.zoom;
            return this.anim(5000, function (p) { cam.setZoom(z0 + 0.1 * Math.sin(Math.min(1, p) * Math.PI)); cam.centerOn(lerp(W / 2, RX, 0.4 * Math.sin(p * Math.PI)), lerp(H / 2, RY, 0.4 * Math.sin(p * Math.PI))); }, "Linear").then(function () {
                cam.setZoom(z0); cam.centerOn(W / 2, H / 2); self.rayos.forEach(function (r) { r.base = 0.3; }); self.luci.forEach(function (f) { f.conv = 0; });
            });
        }

        // ---------------------------------------------------------------- ayudas
        senalar(que) {
            var self = this;
            if (que === "opciones") {
                this.objs.forEach(function (o, i) { if (!o.vivo || o.hecho) return; self.time.delayedCall(i * 140, function () { if (!o.vivo) return; self.tw({ targets: o.cont, y: o.hy - 26, duration: 160, yoyo: true, ease: "Sine.easeOut" }); self.onda(o.hx, o.hy, C.oro, 0.9, 600); sonar("chispa"); }); });
                return sleep(900);
            }
            this.pulsar(1); sonar("pulso");
            [0, 220, 440].forEach(function (d) { self.time.delayedCall(d, function () { self.onda(RX, RY, C.cian, 2.6, 900); }); });
            return sleep(900);
        }
        ayudaVisual() {
            var self = this, mec = this.mec;
            if (mec === "bandeja") this.senalar("opciones");
            else if (mec === "hojarasca") this.objs.forEach(function (o) { if (o.vivo && o.pila && !o.pila.destapado) self.mecerPila(o); else if (o.vivo && !o.hecho) self.tw({ targets: o.cont, y: o.hy - 18, duration: 150, yoyo: true }); });
            else if (mec === "telescopio") this.tw({ targets: this.M, vxMeta: { from: 800, to: 560 }, duration: 600, yoyo: true, ease: "Sine.easeInOut" });
            else { this.senalar("radar"); }
        }

        // ---------------------------------------------------------------- gestos (los usan la demo y las pruebas)
        ptsElegir(o) {
            var mec = this.mec, pts = [];
            if (mec === "telescopio") { var x0 = this.M.vx != null ? this.M.vx : 800; for (var i = 0; i <= 14; i++) pts.push({ x: lerp(x0, o.hx, i / 14), y: L.telescopio.rielY - 20 }); pts.push({ x: o.hx, y: L.telescopio.rielY - 20 }); return pts; }
            if (mec === "raiz") { pts.push({ x: RX + 10, y: RY + 10 }); for (var j = 1; j <= 26; j++) { var t = j / 26; pts.push({ x: lerp(RX + 10, o.hx, t), y: lerp(RY + 10, o.hy, t) }); } return pts; }
            return [{ x: o.hx, y: o.hy }, { x: o.hx, y: o.hy }];
        }
        ptsBarrer(o) {
            var p = o.pila, pts = [];
            for (var f = 0; f < 5; f++) { var yy = p.cy - 52 + f * 26; for (var k = 0; k <= 6; k++) pts.push({ x: p.cx + (f % 2 ? 1 : -1) * (-130 + k * 43.3), y: yy }); }
            return pts;
        }
        async pasar(pts, ms, demo, mano) {
            var id = demo ? 77 : 91, self = this, n = pts.length;
            this.bajar(pts[0].x, pts[0].y, id, demo);
            if (mano) mano(pts[0].x, pts[0].y, "presiona");
            for (var i = 1; i < n; i++) {
                if (demo && this.demoCancel) break;
                this.mover(pts[i].x, pts[i].y, id);
                if (mano) mano(pts[i].x, pts[i].y, "presiona");
                await sleep(ms / n);
            }
            var u = pts[n - 1];
            if (mano) mano(u.x + 30, u.y + 30, "viaja");
            await this.subir(u.x, u.y, id);
        }
        /** Juega la opción `o` con el gesto del nivel. */
        async jugar(o, demo, mano) {
            if (this.mec === "hojarasca" && o.pila && !o.pila.destapado) { await this.pasar(this.ptsBarrer(o), demo ? 1700 : 1100, demo, mano); await sleep(demo ? 450 : 250); }
            if (demo && this.demoCancel) return;
            var ms = this.mec === "telescopio" ? 1100 : this.mec === "raiz" ? 1300 : 220;
            await this.pasar(this.ptsElegir(o), demo ? ms + 300 : ms, demo, mano);
        }
        async esperarLibre(max) { for (var i = 0; i < (max || 40) && this.ocupado; i++) await sleep(100); }

        /** Demo con objetos de práctica (cuchara, botón, llave, pelota y dado): la mano prueba dos que no son el escondido y nunca elige el correcto. */
        async demo(mano) {
            var self = this, D = S.cfg.demo || {}, ids = (D.opciones && D.opciones.length ? D.opciones : ["cuchara", "boton", "llave", "pelota", "dado"]).slice(0, 5);
            var esc = D.escondido || "boton", primera = D.primera || ids[0];
            this.demoCancel = false; this.enDemo = true; this.entradaOn = false; this.habil = false; this.ocupado = false; this.puntero = null;
            var moverMano = function (x, y, fase) {
                if (!mano) return;
                var p = aPantalla(x, y);
                if (typeof mano === "function") { mano(x, y, fase); return; }
                var T = global.PedniaTutorial;
                if (T && T.puntaManoEn) { try { if (T.faseMano) T.faseMano(mano, fase === "presiona" ? "presionar" : "viajar"); T.puntaManoEn(mano, p.x, p.y); return; } catch (e) { /* respaldo */ } }
                mano.style.position = "fixed"; mano.style.left = p.x + "px"; mano.style.top = p.y + "px";
            };
            var no = function () { return self.demoCancel; };
            this.limpiarObjs(); this.reto = { id: "demo", escondido: esc, pistas: D.pistas || [], opciones: ids, correcta: esc, casi: [], otros: [] };
            this.pista(-1);
            await this.colocar(ids, true);
            if (no()) return this.finDemo();
            for (var k = 0; k < 3 && !no(); k++) { this.pista(k); await sleep(750); }
            this.habil = true; this.entradaOn = false;
            var o1 = this.objs.filter(function (o) { return o.id === primera && o.id !== esc; })[0] || this.objs.filter(function (o) { return o.id !== esc; })[0];
            var o2 = this.objs.filter(function (o) { return o !== o1 && o.id !== esc && o.id === ids[ids.length - 1]; })[0] || this.objs.filter(function (o) { return o !== o1 && o.id !== esc; })[0];
            [o1, o2].forEach(function (o) { void o; });
            var lista = [o1, o2];
            for (var i = 0; i < lista.length && !no(); i++) {
                var o = lista[i];
                if (!o || !o.vivo) continue;
                moverMano(o.hx - 120, o.hy + 80, "viaja"); await sleep(250);
                await this.jugar(o, true, moverMano);
                await this.esperarLibre(30);
                await sleep(250);
            }
            this.habil = false;
            if (!no()) { await sleep(200); emitir("demoAcierto"); }
            return this.finDemo();
        }
        finDemo() {
            this.enDemo = false; this.puntero = null; this.ocupado = false; this.habil = false;
            this.objs.filter(function (o) { return o.demo; }).forEach(function (o) { escena.quitarObj(o); });
            this.objs = this.objs.filter(function (o) { return o.vivo; });
            this.quitarRaiz(true); this.pista(-1); this.reto = null;
            return Promise.resolve();
        }

        // ---------------------------------------------------------------- cuadro a cuadro
        update(time, delta) {
            if (this.pausado) return;
            var dt = Math.min(0.05, delta / 1000), t = this.t += dt, self = this, r = this.rad;
            // radar: respira, gira, vibra
            this.pulso = Math.max(0, this.pulso - dt * 2.4); this.vib = Math.max(0, this.vib - dt * 3); this.energia += ((this.pistaK >= 0 ? 0.8 : 0.35) - this.energia) * Math.min(1, dt * 0.8);
            var br = 1 + 0.012 * Math.sin(t * 2.2) + this.pulso * 0.07, jx = this.vib ? (Math.random() - 0.5) * this.vib * 5 : 0, jy = this.vib ? (Math.random() - 0.5) * this.vib * 5 : 0;
            r.bisel.setScale(br).setRotation(r.bisel.rotation + dt * 0.1).setPosition(RX + jx, RY + jy);
            r.pant.setScale(1.18 * br * (1 + 0.012 * Math.sin(t * 7))).setPosition(RX + jx, RY + jy);
            r.vidrio.setScale(br).setPosition(RX + jx, RY + jy);
            r.aro.setScale(0.9 * (1 + 0.03 * Math.sin(t * 1.7)) * (1 + this.pulso * 0.1)).setRotation(r.aro.rotation - dt * (0.3 + this.energia * 0.9));
            r.glow.setTint(this.ambCol).setAlpha(clamp(0.28 + 0.08 * Math.sin(t * 2) + this.pulso * 0.35 + (this.energia - 0.35) * 0.18, 0.15, 0.9));
            r.gears.forEach(function (g) { g[0].rotation += g[1] * dt * (1 + self.energia * 1.4); });
            r.luces.forEach(function (l, i) { if (self.encendidas[i]) l.g.setScale(0.8 + 0.12 * Math.sin(t * 3 + i)); });
            // rayos, luciérnagas, hojas, plantas
            this.rayos.forEach(function (ry) { ry.im.setAlpha(ry.base * (0.55 + 0.45 * Math.sin(t * 0.6 + ry.f))).setX(ry.x + Math.sin(t * 0.22 + ry.f) * 34); });
            this.luci.forEach(function (f) {
                var cx = f.conv ? RX : f.bx, cy = f.conv ? RY : f.by, k = f.conv ? 0.35 : 1;
                f.im.setPosition(cx + Math.sin(t * f.v + f.f) * f.ax * (1 + Math.sin(t * 0.3 + f.f) * 0.3) * k * (f.conv ? 6 : 1), cy + Math.cos(t * f.v * 1.3 + f.f) * f.ay * k * (f.conv ? 6 : 1)).setAlpha(0.35 + 0.65 * Math.max(0, Math.sin(t * (1.4 + f.v) + f.f * 3)));
            });
            var viento = 1 + (this.estado === "celebrando" ? 1.6 : 0);
            this.hojasC.forEach(function (h) {
                h.y += h.v * dt * viento; if (h.y > H + 40) { h.y = -40; h.x = azar(0, W); }
                h.im.setPosition(h.x + Math.sin(t * h.s + h.f) * h.a, h.y).setRotation(Math.sin(t * h.s * 1.2 + h.f) * 1.1 + h.g * 0.3).setScale(h.im.scaleX, 0.35 + Math.abs(Math.cos(t * h.s * 1.3 + h.f)) * 0.5);
            });
            this.plantas.forEach(function (p) { p.im.setRotation(Math.sin(t * 0.9 + p.f) * 0.025 * (1 + p.a * 4)); });
            // sombras según altura
            this.objs.forEach(function (o) {
                if (!o.vivo) return;
                if (o.balanceo && !o.hecho && !self.ocupado) { o.cont.setAngle(Math.sin(t * 1.1 + o.fase) * 2.2); o.cont.y = o.hy + Math.sin(t * 1.4 + o.fase) * 4; }
                else if (self.habil && !o.hecho && !self.ocupado && o.cont.scaleX === 1 && !(o.pila && !o.pila.destapado)) { o.img.y = Math.sin(t * 1.6 + o.fase) * 3; }
                var h = o.hy - o.cont.y, k = clamp(h / 70, -0.3, 1.2);
                o.sombra.setScale(2.5 * (1 + 0.18 * k) * (o.cont.scaleX || 0.01), 0.62 * (1 + 0.18 * k) * (o.cont.scaleX || 0.01));
                o.sombra.setAlpha(o.sb * (1 - 0.5 * clamp(k, 0, 1.2)));
                if (o.pila) {
                    for (var i = o.pila.hojas.length - 1; i >= 0; i--) {
                        var l = o.pila.hojas[i];
                        if (!l.vuela) continue;
                        l.t += dt; l.vy += 520 * dt; l.vx *= 1 - dt * 1.2;
                        l.im.x += l.vx * dt; l.im.y += l.vy * dt; l.im.angle += l.vr * dt;
                        l.im.setAlpha(clamp(1 - (l.t - 0.25) / 0.6, 0, 1));
                        if (l.t > 0.9) { l.im.destroy(); o.pila.hojas.splice(i, 1); }
                    }
                }
            });
            // telescopio: el visor sigue el dedo y su haz ilumina el objeto de arriba
            if (this.mec === "telescopio" && this.visor && this.M.vx != null) {
                var M = this.M; M.vx += (M.vxMeta - M.vx) * Math.min(1, dt * 14);
                this.visor.x = M.vx;
                var lente = L.telescopio.rielY + 5 - 0.93 * 190 + 64, near = this.cercanoVisor();
                var tx = near ? near.hx : M.vx, ty = near ? near.hy + 10 : 260, dx = tx - M.vx, dy = ty - lente, d = Math.sqrt(dx * dx + dy * dy);
                this.haz.setPosition(M.vx, lente).setRotation(Math.atan2(dx, -dy)).setScale(0.5 + (near ? 0 : 0.3), d / 512).setAlpha(near ? 0.6 + 0.12 * Math.sin(t * 6) : 0.3);
                this.objs.forEach(function (o) {
                    if (!o.vivo || o.hecho || self.ocupado && o !== self.ultimo) return;
                    var on = o === near;
                    if (on !== o.iluminado) { o.iluminado = on; if (on) { o.img.clearTint(); sonar("tap"); } else o.img.setTint(0x8493a6); }
                    o.halo.setAlpha(on ? 0.75 : (self.ocupado && o === self.ultimo ? o.halo.alpha : 0));
                });
            }
            if (this.entradaOn && this.habil && this.ayudaAuto && !this.puntero && !this.ocupado) {
                this.tQuieto += dt;
                if (this.tQuieto > (Number(S.juego.ayudaMs) || 12000) / 1000) { this.tQuieto = 0; this.ayudaVisual(); emitir("ayuda"); }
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
            S.cfg = config; S.juego = config.juego || {}; S.etq = config.etiquetas || {}; S.objs = config.objetos || {};
            if (!Phaser || !el || !G) return Promise.resolve(false);
            return Promise.all([fuentesListas(), G.preparar(config)]).then(function () {
                return new Promise(function (resolve) {
                    espera = resolve;
                    juego = new Phaser.Game({
                        type: Phaser.AUTO, parent: el, backgroundColor: "#12404a", banner: false,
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
            escena.entradaOn = !!on; escena.tQuieto = 0;
            if (on && escena.input) escena.scale.updateBounds();
            if (!on && escena.puntero && !escena.puntero.demo) escena.subir(escena.puntero.x, escena.puntero.y, escena.puntero.id);
        },
        ayudaAutomatica: function (on) { if (escena) escena.ayudaAuto = !!on; },
        pausar: function (on) { if (!escena) return; escena.pausado = !!on; if (on) escena.tweens.pauseAll(); else escena.tweens.resumeAll(); },
        cargarActividad: conEscena(function (n) { return escena.cargarActividad(n); }),
        cargarReto: conEscena(function (r) { return escena.cargarReto(r); }),
        pista: function (k) { if (escena) escena.pista(k); },
        activar: conEscena(function () { return escena.activar(); }),
        senalar: conEscena(function (que) { return escena.senalar(que); }),
        celebrar: conEscena(function () { return escena.celebrar(); }),
        celebrarActividad: conEscena(function () { return escena.celebrarActividad(); }),
        demo: conEscena(function (mano) { return escena.demo(mano); }),
        cancelarDemo: function () { if (escena) escena.demoCancel = true; },
        cinematica: conEscena(function () { return escena.cinematica(); }),
        mecanica: function () { return escena ? escena.mec : null; },
        aPantalla: aPantalla,
        /** Zona libre arriba del radar (pantalla) para el globo de voz. */
        zonaGlobo: function () {
            var m = escena ? escena.mec : null;
            if (m === "telescopio") return { x: 16, base: 760 };
            if (m === "raiz") return { x: 16, base: 215 };
            return { x: 16, base: 250 };
        },
        /** Pruebas: gestos sin dedo, por los mismos manejadores de puntero. */
        probar: {
            escena: function () { return escena; },
            libre: async function () { for (var i = 0; i < 140 && escena.ocupado && escena.estado !== "celebrando" && escena.estado !== "acierto"; i++) await sleep(100); },
            elegir: async function (id) {
                var e = escena;
                if (!e.entradaOn) e.entradaOn = true;
                if (!e.habil) e.habil = true;
                await API.probar.libre();
                var o = e.objs.filter(function (k) { return k.id === id && k.vivo && !k.demo; })[0];
                if (!o) return;
                await e.jugar(o, false, null);
                await sleep(250);
            },
            resolver: async function () {
                var e = escena;
                if (!e || !e.reto) return;
                await API.probar.elegir(e.reto.correcta);
                await e.celebrar();
            },
            errar: function (tipo) {
                var r = escena.reto, id = tipo === "casi" ? (r.casi || [])[0] : (r.otros || [])[0];
                return API.probar.elegir(id);
            },
            info: function () {
                var e = escena;
                return { mec: e.mec, estado: e.estado, habil: e.habil, ocupado: e.ocupado, entradaOn: e.entradaOn, pistaK: e.pistaK, reto: e.reto && e.reto.id, objetos: e.objs.map(function (o) { return { id: o.id, x: o.hx, y: o.hy, destapado: o.pila ? o.pila.destapado : undefined }; }) };
            },
            libreVisor: function (x) { escena.M.vxMeta = x; }
        }
    };
    global.EscenaCorteza = API;
})(typeof window !== "undefined" ? window : globalThis);
