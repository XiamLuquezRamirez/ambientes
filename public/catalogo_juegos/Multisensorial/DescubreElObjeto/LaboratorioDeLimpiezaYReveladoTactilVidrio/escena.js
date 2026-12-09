/**
 * EscenaLimpieza — «Laboratorio de Limpieza y Revelado Táctil» (Phaser 4, mundo fijo de 1600 × 900).
 *
 * Un laboratorio mágico con profundidad (techo y paredes en perspectiva, estantes con frascos que burbujean, pizarra, tubos
 * de latón, medidor de TRANSPARENCIA, lámpara de exploración articulada y mesa con instrumentos) frente a una ventana
 * volumétrica. Detrás de la ventana hay un paisaje vivo (nubes y aves que se mueven) y, encima del paisaje, la suciedad:
 * un CanvasTexture que se BORRA de verdad (destination-out) siguiendo el recorrido del dedo, así que lo que aparece es el
 * paisaje que está detrás. El progreso se cuenta en una rejilla de celdas de 20 px (no por píxel) y se completa al llegar al
 * umbral (config.juego.umbral), sin exigir cada rincón.
 *
 * Cuatro formas de limpiar (config.actividades[].mecanica):
 *   frotar             el paño sigue al dedo y limpia por donde pasa (raspadita).
 *   limpiaparabrisas   un brazo con escobilla gira sobre su eje: el dedo lo lleva de lado a lado y barre un abanico.
 *   escarcha           la rasqueta solo quita el hielo cuando BAJA: franjas de arriba hacia abajo.
 *   esponja            la esponja se moja en la cubeta; frotando se gasta el agua y hay que volver a mojarla.
 *
 * Después: revelado (la suciedad restante se desvanece, barrido de luz, prisma, el marco brilla), bandeja con tres fichas 3D
 * (vidrio y dos materiales opacos), respuesta correcta (el vidrio vuela y encaja en el marco) o incorrecta (el material se
 * proyecta sobre la ventana y tapa la luz; luego vuelve a su sitio). No habla: avisa con eventos y script.js pone las voces.
 *
 * Eventos: correcto, incorrecto {id}, seca, ayuda {fase}.
 * Lo estático se hornea una vez (GraficosLimpieza); por cuadro solo se mueven imágenes y, si hubo borrado, se sube el lienzo
 * de la suciedad una sola vez (refresh) en update().
 */
(function (global) {
    "use strict";

    var Phaser = global.Phaser;
    var G = global.GraficosLimpieza;
    var W = 1600, H = 900;
    var V = G ? G.VENTANA : { x: 450, y: 80, w: 700, h: 440 };
    var VC = { x: V.x + V.w / 2, y: V.y + V.h / 2 };
    var CEL = 20, GX = Math.round(V.w / CEL), GY = Math.round(V.h / CEL);
    var PV = { x: 800, y: 548 }, ANG = 1.52, PASADAS = 3; // pivote, apertura y pasadas por celda del limpiaparabrisas
    var MARCA = 0.6;                                      // una celda cuenta como limpia solo bajo el centro del pincel (borrado total)
    /** Largo del brazo telescópico: llega justo al borde del vidrio en la dirección a (así barre toda la ventana). */
    function largoBrazo(a) {
        var sn = Math.sin(a), cs = Math.cos(a), t = 600;
        if (cs > 0.001) t = Math.min(t, (PV.y - V.y) / cs);
        if (sn > 0.001) t = Math.min(t, (V.x + V.w - PV.x) / sn);
        if (sn < -0.001) t = Math.min(t, (V.x - PV.x) / sn);
        return Math.max(120, t);
    }
    var REPOSO = { pano: [1085, 566], rasqueta: [1085, 556], esponja: [985, 650] };
    var CUBETA = { x: 1180, y: 658, r: 120 };
    var LAMPARA = { x: 432, y: 200 };
    var BANDEJA = { x: 800, y: 790 }, FICHAS_X = [595, 800, 1005], FICHA_Y = 712, HIT = 100;
    var C = { cian: 0x66d9e8, celeste: 0x99e9f2, oro: 0xffd66b, violeta: 0xb197fc, blanco: 0xffffff, calido: 0xfff2c4 };
    var PRISMA = [0xff6b6b, 0xffa94d, 0xffe066, 0x69db7c, 0x74c0fc, 0xb197fc];
    var cb = {};
    var S = { cfg: null, juego: {}, mats: {} };
    var juego = null, escena = null, el = null, espera = null;

    // ------------------------------------------------------------------ utilidades
    function emitir(n, d) { if (cb[n]) { try { cb[n](d); } catch (e) { console.error("[Limpieza] evento " + n, e); } } }
    function sonar(n, a) { var s = global.SonidosLimpieza; if (s && typeof s[n] === "function") { try { s[n](a); } catch (e) { /* sin audio */ } } }
    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function dist(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
    function azar(a, b) { return a + Math.random() * (b - a); }
    function dentro(x, y, m) { m = m || 0; return x >= V.x - m && x <= V.x + V.w + m && y >= V.y - m && y <= V.y + V.h + m; }
    function mezclar(c1, c2, t) {
        var r = ((c1 >> 16) & 255) + (((c2 >> 16) & 255) - ((c1 >> 16) & 255)) * t, g = ((c1 >> 8) & 255) + (((c2 >> 8) & 255) - ((c1 >> 8) & 255)) * t, b = (c1 & 255) + ((c2 & 255) - (c1 & 255)) * t;
        return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
    }
    function umbral() { var u = Number(S.juego.umbral); return isFinite(u) && u > 0.2 && u <= 1 ? u : 0.98; }
    function transparente(id) { var m = S.mats[id]; return m ? !!m.transparente : id === "vidrio"; }

    class Escena extends Phaser.Scene {
        constructor() { super({ key: "limpieza" }); }

        create() {
            escena = this;
            var self = this;
            G.claves().forEach(function (k) { if (!self.textures.exists(k)) self.textures.addCanvas(k, G.lienzo(k)); });
            var vc = document.createElement("canvas"); vc.width = 800; vc.height = 450; var vx = vc.getContext("2d");
            var vg = vx.createRadialGradient(400, 225, 210, 400, 225, 520); vg.addColorStop(0, "rgba(10,6,30,0)"); vg.addColorStop(1, "rgba(10,6,30,0.5)"); vx.fillStyle = vg; vx.fillRect(0, 0, 800, 450);
            this.textures.addCanvas("vineta", vc);
            this.sucTex = this.textures.createCanvas("suciedad", V.w, V.h);
            this.sucCtx = this.sucTex.getContext ? this.sucTex.getContext() : this.sucTex.context;
            this.celdas = new Uint8Array(GX * GY); this.zona = new Uint8Array(GX * GY); this.total = 1; this.limpias = 0; this.sucio = false;
            // limpiaparabrisas: cada pasada quita solo parte del agua sucia (hacen falta PASADAS idas o vueltas por celda)
            this.pase = 0; this.dirPase = 0; this.paseCelda = new Int32Array(GX * GY); this.golpes = new Uint8Array(GX * GY); this.paseFino = new Int32Array(GX * 2 * GY * 2);
            this.t = 0; this.mec = "frotar"; this.fase = "nada"; this.entradaOn = false; this.puntero = null; this.ayudaAuto = true; this.tQuieto = 0;
            this.pausado = false; this.demoCancel = false; this.enDemo = false; this.actividad = 0; this.progreso = 0; this.energia = 0; this.brillo = 0;
            this.fichas = []; this.agua = 0; this.angulo = -ANG; this.anguloMeta = -ANG; this.ultimoPolvo = 0; this.ultimoBrillo = 0; this.foco = { x: VC.x, y: VC.y, on: 0 };
            this.armarPaisaje(); this.armarLaboratorio(); this.armarHerramientas(); this.armarEmisores();
            this.input.on("pointerdown", function (p) { self.bajar(p.x, p.y, p.id, false); });
            this.input.on("pointermove", function (p) { self.mover(p.x, p.y, p.id); });
            this.input.on("pointerup", function (p) { self.subir(p.x, p.y, p.id); });
            this.input.on("pointerupoutside", function (p) { self.subir(p.x, p.y, p.id); });
            this.pintarSuciedad("polvo");
            if (espera) { var r = espera; espera = null; r(true); }
        }

        // ---------------------------------------------------------------- ayudas de dibujo
        img(k, x, y) { return this.add.image(x, y, this.textures.exists(k) ? k : "punto"); }
        tw(cfg) { var self = this; return new Promise(function (res) { cfg.onComplete = function () { res(); }; self.tweens.add(cfg); }); }
        anim(ms, fn, ease) {
            var self = this;
            return new Promise(function (res) { self.tweens.addCounter({ from: 0, to: 1, duration: ms, ease: ease || "Linear", onUpdate: function (t) { fn(t.getValue()); }, onComplete: function () { fn(1); res(); } }); });
        }
        chis(n, x, y, c) { var e = this.em && this.em[n]; if (e && e.explode) { try { e.explode(c || 8, x, y); } catch (err) { /* sin partículas */ } } }
        onda(x, y, col, esc, ms, prof) {
            var o = this.img("aro", x, y).setTint(col || C.cian).setBlendMode(Phaser.BlendModes.ADD).setScale(0.2).setAlpha(0.9).setDepth(prof || 31);
            this.tw({ targets: o, scale: esc || 1.8, alpha: 0, duration: ms || 700, ease: "Sine.easeOut" }).then(function () { o.destroy(); });
        }
        destello(col, a) { var v = this.img("blanco", W / 2, H / 2).setScale(W / 4, H / 4).setTint(col || 0xffffff).setBlendMode(Phaser.BlendModes.ADD).setAlpha(a || 0.35).setDepth(48); this.tw({ targets: v, alpha: 0, duration: 650 }).then(function () { v.destroy(); }); }

        // ---------------------------------------------------------------- paisaje (detrás de la ventana)
        armarPaisaje() {
            var self = this;
            this.paisId = "montana";
            this.pais = this.img("pais_montana", V.x, V.y).setOrigin(0).setDepth(0).setTint(0xbfc3cc);
            this.pais2 = this.img("pais_mar", V.x, V.y).setOrigin(0).setDepth(0.1).setAlpha(0);
            this.prisma = this.img("arcoiris", VC.x, VC.y).setDepth(0.6).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setAngle(-18);
            this.nubes = [];
            for (var i = 0; i < 4; i++) this.nubes.push({ im: this.img("nube", 0, 0).setDepth(1).setScale(azar(0.45, 0.8)).setAlpha(0.95), x: azar(V.x - 100, V.x + V.w + 100), y: azar(V.y + 30, V.y + 160), v: azar(8, 22) });
            this.aves = [];
            for (var j = 0; j < 4; j++) this.aves.push({ im: this.img("ave", 0, 0).setDepth(1.2).setScale(azar(0.45, 0.8)), x: azar(V.x, V.x + V.w), y: azar(V.y + 60, V.y + 200), v: azar(30, 60), f: azar(0, 6), d: Math.random() < 0.5 ? 1 : -1 });
            this.reflejo = this.img("reflejo", V.x, V.y).setOrigin(0).setDepth(2).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.08);
            this.suc = this.add.image(V.x, V.y, "suciedad").setOrigin(0).setDepth(3);
            this.lamina = this.img("lamina_piedra", V.x, V.y).setOrigin(0).setDepth(3.5).setAlpha(0);
            this.focoIm = this.img("foco", VC.x, VC.y).setDepth(4).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setScale(0.8);
            this.barra = this.img("rayo", V.x - 200, VC.y).setDepth(4.2).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setScale(1.6, 1.3).setAngle(24);
            void self;
        }
        setPaisaje(id) {
            this.paisId = id;
            var k = "pais_" + id;
            this.pais.setTexture(this.textures.exists(k) ? k : "pais_montana");
            var noche = id === "noche";
            this.nubes.forEach(function (n) { n.im.setTint(noche ? 0x5c6bc0 : 0xffffff).setAlpha(noche ? 0.45 : 0.95); });
            this.aves.forEach(function (a) { a.im.setVisible(!noche); });
        }

        // ---------------------------------------------------------------- laboratorio
        armarLaboratorio() {
            var self = this, B = Phaser.BlendModes, M = G.MARCO;
            this.img("pared", W / 2, H / 2).setDepth(5);
            // frascos en los estantes (burbujean más cuando el niño trabaja)
            this.frascos = [[60, 204, "frascoA", 0.62, 0x9775fa], [140, 180, "frascoB", 0.56, 0x3bc9db], [92, 326, "frascoC", 0.66, 0xff8787]].map(function (f, i) {
                var g = self.img("resplandor", f[0], f[1] - 40).setDepth(5.4).setBlendMode(B.ADD).setTint(f[4]).setAlpha(0.25).setScale(0.6);
                var im = self.img(f[2], f[0], f[1]).setOrigin(0.5, 1).setScale(f[3]).setDepth(5.5);
                return { im: im, g: g, x: f[0], y: f[1] - 130 * f[3] + 8, col: f[4], t: i * 0.4, f: i * 1.9 };
            });
            this.engranes = [[1262, 430, 0.62, 0.6], [1338, 482, 0.45, -0.85]].map(function (e) { return { im: self.img("engranaje", e[0], e[1]).setScale(e[2]).setDepth(5.5), v: e[3] }; });
            this.aguja = this.img("aguja", 1295, 236).setOrigin(0.5, 0.86).setDepth(5.6).setRotation(-2.1);
            this.luzDial = this.img("resplandor", 1295, 236).setDepth(5.55).setBlendMode(B.ADD).setTint(C.cian).setAlpha(0).setScale(0.7);
            this.apliques = [[300, 372], [1300, 392]].map(function (a) { return self.img("resplandor", a[0], a[1]).setDepth(5.3).setBlendMode(B.ADD).setTint(C.calido).setAlpha(0.25).setScale(1.1); });
            // marco
            this.marco = this.img("marco", M.x, M.y).setOrigin(0).setDepth(6);
            this.marcoBrillo = this.img("marco", M.x, M.y).setOrigin(0).setDepth(6.2).setBlendMode(B.ADD).setTint(C.celeste).setAlpha(0);
            // lámpara de exploración
            this.img("brazoLampara", 220, 52).setOrigin(0).setDepth(6.4);
            this.cono = this.img("cono", LAMPARA.x, LAMPARA.y).setOrigin(0.5, 0).setDepth(6.6).setBlendMode(B.ADD).setAlpha(0.12);
            this.lampara = this.img("lampara", LAMPARA.x, LAMPARA.y).setOrigin(0.5, 0.08).setDepth(6.7).setScale(0.62);
            // mesa
            this.mesa = this.img("mesa", 0, G.MESA_Y).setOrigin(0).setDepth(9);
            this.tubosBrillo = this.img("resplandor", 1180, G.MESA_Y + 20).setDepth(9.2).setBlendMode(B.ADD).setTint(C.violeta).setAlpha(0.15).setScale(0.9, 0.5);
            this.img("vineta", W / 2, H / 2).setScale(2).setDepth(45);
            // motas luminosas que flotan por el laboratorio
            this.motas = [];
            for (var i = 0; i < 18; i++) this.motas.push({ im: this.img("mota", 0, 0).setDepth(i < 9 ? 5.2 : 30).setBlendMode(B.ADD).setTint(i % 3 ? C.celeste : C.oro).setScale(azar(0.5, 1.1)), bx: azar(30, W - 30), by: azar(60, 860), ax: azar(20, 70), ay: azar(10, 40), v: azar(0.2, 0.6), f: azar(0, 6.3) });
        }

        armarHerramientas() {
            var B = Phaser.BlendModes;
            this.pano = this.img("pano", REPOSO.pano[0], REPOSO.pano[1]).setScale(0.62).setDepth(7).setVisible(false);
            this.rasqueta = this.img("rasqueta", REPOSO.rasqueta[0], REPOSO.rasqueta[1]).setOrigin(0.5, 0.88).setScale(0.62).setDepth(7).setVisible(false);
            this.brazo = this.img("brazo", PV.x, PV.y).setOrigin(0.5, 0.94).setDepth(6.5).setVisible(false).setRotation(-ANG);
            this.pomo = this.img("pomo", 0, 0).setScale(0.5).setDepth(6.55).setVisible(false);
            this.pomoHalo = this.img("resplandor", 0, 0).setDepth(6.52).setBlendMode(B.ADD).setTint(0xff8787).setAlpha(0).setScale(0.55);
            this.cubetaG = this.img("resplandor", CUBETA.x, CUBETA.y - 30).setDepth(9.8).setBlendMode(B.ADD).setTint(0x74c0fc).setAlpha(0).setScale(1.2, 0.8);
            this.cubeta = this.img("cubeta", CUBETA.x, CUBETA.y).setScale(0.78).setDepth(10).setVisible(false);
            this.esponja = this.img("esponjaSeca", REPOSO.esponja[0], REPOSO.esponja[1]).setScale(0.68).setDepth(10.2).setVisible(false);
            this.bandeja = this.img("bandeja", BANDEJA.x, H + 120).setScale(0.75).setDepth(10.5).setAlpha(0);
        }

        armarEmisores() {
            var self = this, B = Phaser.BlendModes;
            function em(tex, tint, cfg) {
                try {
                    return self.add.particles(0, 0, self.textures.exists(tex) ? tex : "punto", Object.assign({ emitting: false, lifespan: { min: 500, max: 1100 }, speed: { min: 70, max: 260 }, angle: { min: 0, max: 360 }, scale: { start: 0.8, end: 0 }, alpha: { start: 1, end: 0 }, blendMode: B.ADD, gravityY: 80, tint: tint }, cfg || {})).setDepth(30);
                } catch (e) { console.warn("[Limpieza] sin partículas", e); return null; }
            }
            this.em = {
                blanco: em("chispa", 0xffffff, { speed: { min: 30, max: 140 }, scale: { start: 0.55, end: 0 } }),
                cian: em("chispa", C.cian), oro: em("chispa", C.oro),
                prisma: em("chispa", PRISMA, { speed: { min: 80, max: 320 }, scale: { start: 0.7, end: 0 }, gravityY: 120, lifespan: { min: 700, max: 1400 } }),
                polvo: em("mota", 0xc9b99a, { blendMode: B.NORMAL, speed: { min: 30, max: 150 }, scale: { start: 0.7, end: 0.15 }, alpha: { start: 0.85, end: 0 }, gravityY: 90, lifespan: { min: 600, max: 1300 } }),
                barro: em("mota", 0x7a4e26, { blendMode: B.NORMAL, speed: { min: 60, max: 200 }, scale: { start: 0.9, end: 0.2 }, alpha: { start: 0.9, end: 0 }, gravityY: 500, lifespan: { min: 500, max: 900 } }),
                hielo: em("mota", 0xe7f5ff, { blendMode: B.NORMAL, speed: { min: 40, max: 180 }, angle: { min: 30, max: 150 }, scale: { start: 0.8, end: 0.25 }, alpha: { start: 1, end: 0 }, gravityY: 700, lifespan: { min: 500, max: 1000 } }),
                gotas: em("gota", 0xffffff, { blendMode: B.NORMAL, speed: { min: 100, max: 300 }, scale: { start: 0.6, end: 0.3 }, alpha: { start: 0.95, end: 0 }, gravityY: 900, lifespan: { min: 450, max: 900 } }),
                burbujas: em("burbuja", 0xffffff, { blendMode: B.NORMAL, speed: { min: 15, max: 90 }, scale: { start: 0.35, end: 0.9 }, alpha: { start: 0.95, end: 0 }, gravityY: -40, lifespan: { min: 700, max: 1500 } }),
                frasco: em("burbuja", 0xffffff, { blendMode: B.NORMAL, speed: { min: 10, max: 40 }, angle: { min: 250, max: 290 }, scale: { start: 0.18, end: 0.35 }, alpha: { start: 0.9, end: 0 }, gravityY: -60, lifespan: { min: 600, max: 1100 } })
            };
            if (this.em.frasco) this.em.frasco.setDepth(5.6);
        }

        // ---------------------------------------------------------------- suciedad y progreso
        pintarSuciedad(tipo) {
            this.tipoSuc = tipo || "polvo";
            G.pintarSuciedad(this.sucCtx, this.tipoSuc, V.w, V.h);
            this.sucTex.refresh();
            this.suc.setAlpha(1);
            this.celdas.fill(0); this.limpias = 0; this.progreso = 0; this.sucio = false;
            this.golpes.fill(0); this.paseCelda.fill(0); this.paseFino.fill(0); this.pase++;
        }
        prepararZona() {
            this.zona.fill(0); this.total = 0;
            for (var j = 0; j < GY; j++) for (var i = 0; i < GX; i++) {
                var cx = V.x + i * CEL + CEL / 2, cy = V.y + j * CEL + CEL / 2, ok = true;
                if (this.mec === "limpiaparabrisas") { var d = dist(cx, cy, PV.x, PV.y), a = Math.atan2(cx - PV.x, PV.y - cy); ok = d >= 40 && Math.abs(a) <= ANG; }
                if (ok) { this.zona[j * GX + i] = 1; this.total++; }
            }
            this.total = Math.max(1, this.total);
        }
        /** Borra un círculo suave (coordenadas del mundo) y marca las celdas. Solo dentro del vidrio. */
        borrarEn(x, y, r) {
            if (!dentro(x, y, r * 0.5)) return;
            var lx = x - V.x, ly = y - V.y, c = this.sucCtx;
            c.globalCompositeOperation = "destination-out";
            c.drawImage(G.pincel(), lx - r, ly - r, r * 2, r * 2);
            c.globalCompositeOperation = "source-over";
            this.sucio = true;
            var rr = r * MARCA, i0 = Math.max(0, Math.floor((lx - rr) / CEL)), i1 = Math.min(GX - 1, Math.floor((lx + rr) / CEL)), j0 = Math.max(0, Math.floor((ly - rr) / CEL)), j1 = Math.min(GY - 1, Math.floor((ly + rr) / CEL));
            for (var j = j0; j <= j1; j++) for (var i = i0; i <= i1; i++) {
                var k = j * GX + i;
                if (this.celdas[k]) continue;
                var dx = i * CEL + CEL / 2 - lx, dy = j * CEL + CEL / 2 - ly;
                if (dx * dx + dy * dy <= rr * rr) { this.celdas[k] = 1; if (this.zona[k]) this.limpias++; }
            }
        }
        /** Borra a lo largo de un segmento, con pasos cortos (para que el trazo no quede punteado). */
        trazo(x0, y0, x1, y1, r) {
            var d = dist(x0, y0, x1, y1), n = Math.max(1, Math.ceil(d / (r * 0.4)));
            for (var s = 1; s <= n; s++) this.borrarEn(x0 + (x1 - x0) * s / n, y0 + (y1 - y0) * s / n, r);
        }
        barrerAbanico(a0, a1) {
            var dir = a1 > a0 ? 1 : -1;
            if (dir !== this.dirPase) { this.dirPase = dir; this.pase++; }
            var n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / 0.03));
            for (var s = 1; s <= n; s++) {
                var a = a0 + (a1 - a0) * s / n, sn = Math.sin(a), cs = Math.cos(a);
                var lg = largoBrazo(a);
                for (var r = 40; r <= lg + 13; r += 24) this.borrarParcial(PV.x + sn * Math.min(r, lg), PV.y - cs * Math.min(r, lg), 32);
            }
        }
        /** Borrado parcial del limpiaparabrisas: un sello por punto y pasada (rejilla fina de 10 px), con alfa bajo;
         *  la celda cuenta como limpia cuando la escobilla pasó por ella PASADAS veces. */
        borrarParcial(x, y, r) {
            if (!dentro(x, y, r * 0.5)) return;
            var lx = x - V.x, ly = y - V.y, fi = clamp(Math.floor(lx / 10), 0, GX * 2 - 1), fj = clamp(Math.floor(ly / 10), 0, GY * 2 - 1), fk = fj * GX * 2 + fi;
            if (this.paseFino[fk] === this.pase) return;
            this.paseFino[fk] = this.pase;
            var c = this.sucCtx;
            c.globalCompositeOperation = "destination-out"; c.globalAlpha = 0.2;
            c.drawImage(G.pincel(), lx - r, ly - r, r * 2, r * 2);
            c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
            this.sucio = true;
            var rr = r * MARCA, i0 = Math.max(0, Math.floor((lx - rr) / CEL)), i1 = Math.min(GX - 1, Math.floor((lx + rr) / CEL)), j0 = Math.max(0, Math.floor((ly - rr) / CEL)), j1 = Math.min(GY - 1, Math.floor((ly + rr) / CEL));
            for (var j = j0; j <= j1; j++) for (var i = i0; i <= i1; i++) {
                var k = j * GX + i;
                if (this.celdas[k] || this.paseCelda[k] === this.pase) continue;
                var dx = i * CEL + CEL / 2 - lx, dy = j * CEL + CEL / 2 - ly;
                if (dx * dx + dy * dy > rr * rr) continue;
                this.paseCelda[k] = this.pase;
                if (++this.golpes[k] >= PASADAS) { this.celdas[k] = 1; if (this.zona[k]) this.limpias++; }
            }
        }
        franja(x, y0, y1) {
            var n = Math.max(1, Math.ceil((y1 - y0) / 12));
            for (var s = 1; s <= n; s++) { var y = y0 + (y1 - y0) * s / n; for (var dx = -54; dx <= 54; dx += 27) this.borrarEn(x + dx, y, 27); }
        }
        /** Destellos y polvo mientras se limpia (con frecuencia controlada). */
        efectosLimpiar(x, y, vel) {
            var now = this.t;
            if (now - this.ultimoPolvo > 0.06) {
                this.ultimoPolvo = now;
                var tipo = this.tipoSuc;
                if (tipo === "escarcha") this.chis("hielo", x + azar(-50, 50), y, 2);
                else if (tipo === "barro") { this.chis("burbujas", x + azar(-30, 30), y + azar(-20, 20), 2); if (Math.random() < 0.3) this.chis("barro", x, y, 1); }
                else if (tipo === "lluvia") this.chis("gotas", x, y, 1);
                else this.chis("polvo", x + azar(-20, 20), y + azar(-20, 20), 2);
            }
            if (now - this.ultimoBrillo > 0.35) {
                this.ultimoBrillo = now;
                var k = this.celdaLimpia();
                if (k) { this.chis("blanco", k.x, k.y, 2); if (Math.random() < 0.4) sonar("glimmer"); }
            }
            this.energia = Math.min(1, this.energia + 0.05 + vel * 0.0004);
        }
        celdaLimpia() {
            for (var n = 0; n < 12; n++) { var k = (Math.random() * GX * GY) | 0; if (this.celdas[k]) return { x: V.x + (k % GX) * CEL + CEL / 2, y: V.y + Math.floor(k / GX) * CEL + CEL / 2 }; }
            return null;
        }
        celdaSucia() {
            var lista = [];
            for (var k = 0; k < GX * GY; k++) if (this.zona[k] && !this.celdas[k]) lista.push(k);
            if (!lista.length) return null;
            var c = lista[(Math.random() * lista.length) | 0];
            return { x: V.x + (c % GX) * CEL + CEL / 2, y: V.y + Math.floor(c / GX) * CEL + CEL / 2 };
        }
        revisarProgreso() {
            this.progreso = clamp(this.limpias / this.total, 0, 1);
            if (this.fase === "limpiar" && !this.enDemo && this.progreso >= umbral()) {
                this.fase = "limpio";
                this.soltarHerramienta();
                var r = this.alLimpio; this.alLimpio = null;
                if (r) r(true);
            }
        }

        // ---------------------------------------------------------------- herramientas según el nivel
        cargarNivel(n) {
            var act = (S.cfg.actividades || [])[n] || {};
            this.actividad = n; this.mec = act.mecanica || "frotar";
            this.colorNivel = parseInt(String(act.color || "#0ca678").replace("#", ""), 16) || C.cian;
            this.fase = "nada"; this.puntero = null; this.entradaOn = false;
            this.quitarFichas(true);
            this.pano.setVisible(this.mec === "frotar").setPosition(REPOSO.pano[0], REPOSO.pano[1]).setScale(0.62).setRotation(0.1);
            this.rasqueta.setVisible(this.mec === "escarcha").setPosition(REPOSO.rasqueta[0], REPOSO.rasqueta[1]).setScale(0.62).setRotation(-0.2);
            var limp = this.mec === "limpiaparabrisas";
            this.brazo.setVisible(limp); this.pomo.setVisible(limp); this.angulo = this.anguloMeta = -ANG; this.ponerBrazo();
            var esp = this.mec === "esponja";
            this.cubeta.setVisible(esp); this.esponja.setVisible(esp).setTexture("esponjaSeca").setPosition(REPOSO.esponja[0], REPOSO.esponja[1]).setScale(0.68); this.agua = 0;
            this.prepararZona();
            this.apliques.forEach(function (a) { a.setTint(escena.colorNivel); });
            this.onda(VC.x, VC.y, this.colorNivel, 3.5, 900, 6.3);
            return sleep(300);
        }
        ponerBrazo() {
            var lg = largoBrazo(this.angulo);
            this.brazo.setRotation(this.angulo).setScale(1, (lg + 40) / 450);
            var r = lg * 0.7, px = PV.x + Math.sin(this.angulo) * r, py = PV.y - Math.cos(this.angulo) * r;
            this.pomo.setPosition(px, py); this.pomoHalo.setPosition(px, py);
        }
        soltarHerramienta() {
            var self = this;
            if (this.mec === "frotar") { this.tweens.killTweensOf(this.pano); this.tw({ targets: this.pano, x: REPOSO.pano[0], y: REPOSO.pano[1], scale: 0.62, rotation: 0.1, duration: 380, ease: "Sine.easeOut" }); this.pano.setDepth(7); }
            if (this.mec === "escarcha") { this.tweens.killTweensOf(this.rasqueta); this.tw({ targets: this.rasqueta, x: REPOSO.rasqueta[0], y: REPOSO.rasqueta[1], scale: 0.62, rotation: -0.2, duration: 380, ease: "Sine.easeOut" }); this.rasqueta.setDepth(7); }
            if (this.mec === "esponja") { this.tweens.killTweensOf(this.esponja); this.tw({ targets: this.esponja, x: REPOSO.esponja[0], y: REPOSO.esponja[1], scale: 0.68, rotation: 0, duration: 420, ease: "Sine.easeOut" }).then(function () { self.esponja.setDepth(10.2); }); }
            this.foco.on = 0;
        }

        // ---------------------------------------------------------------- ventana nueva
        cargarVentana(paisaje, tipo) {
            var self = this;
            if (this.alLimpio) { var r = this.alLimpio; this.alLimpio = null; r(false); }
            this.fase = "nada"; this.puntero = null;
            this.quitarFichas(true);
            this.tweens.killTweensOf([this.suc, this.pais, this.reflejo, this.marcoBrillo, this.prisma, this.lamina]);
            this.lamina.setAlpha(0); this.prisma.setAlpha(0); this.marcoBrillo.setAlpha(0); this.brillo = 0;
            this.setPaisaje(paisaje || "montana");
            this.pais.setTint(0xbfc3cc);
            this.pintarSuciedad(tipo);
            this.suc.setAlpha(0);
            this.reflejo.setAlpha(0.06);
            this.soltarHerramienta();
            if (this.mec === "limpiaparabrisas") { this.angulo = this.anguloMeta = -ANG; this.ponerBrazo(); }
            if (this.mec === "esponja") { this.agua = 0; this.esponja.setTexture("esponjaSeca"); }
            // la suciedad «cae» sobre el vidrio: polvo, gotas, escarcha o barro desde arriba
            for (var i = 0; i < 10; i++) this.chis(tipo === "escarcha" ? "hielo" : tipo === "barro" ? "barro" : tipo === "lluvia" ? "gotas" : "polvo", V.x + azar(0, V.w), V.y + azar(0, 60), 3);
            return this.tw({ targets: this.suc, alpha: 1, duration: 650, ease: "Sine.easeOut" });
        }

        /** Habilita la limpieza; la promesa se resuelve true al llegar al umbral (false si se cambia de ventana). */
        limpiar() {
            var self = this;
            this.fase = "limpiar"; this.tQuieto = 0;
            if (this.mec === "esponja" && this.agua <= 0) this.pulsoCubeta();
            return new Promise(function (res) { self.alLimpio = res; self.revisarProgreso(); });
        }
        pulsoCubeta() { this.tweens.killTweensOf(this.cubetaG); this.cubetaG.setAlpha(0.7); this.tw({ targets: this.cubetaG, alpha: 0, duration: 1200, ease: "Sine.easeOut" }); }

        // ---------------------------------------------------------------- dedo
        bajar(x, y, id, demo) {
            if (this.pausado) return;
            if (!demo && (!this.entradaOn || this.enDemo)) return;
            if (this.puntero) return;
            this.tQuieto = 0;
            if (this.fase === "fichas") { this.tocarFicha(x, y); return; }
            if (this.fase !== "limpiar" && !(demo && this.enDemo)) return;
            var m = this.mec;
            if (m === "limpiaparabrisas") {
                if (y > PV.y + 60) return;
                this.puntero = { id: id, x: x, y: y, demo: demo };
                this.pase++; this.dirPase = 0;
                this.anguloMeta = clamp(Math.atan2(x - PV.x, PV.y - y), -ANG, ANG);
                this.pomoHalo.setAlpha(0.8);
                return;
            }
            if (m === "esponja") {
                this.puntero = { id: id, x: x, y: y, demo: demo, lx: x, ly: y };
                this.tweens.killTweensOf(this.esponja);
                this.esponja.setDepth(12).setScale(0.74);
                this.tw({ targets: this.esponja, x: x, y: y, duration: 90 });
                this.manoEsponja(x, y, true);
                return;
            }
            this.puntero = { id: id, x: x, y: y, demo: demo, lx: x, ly: y };
            var tool = m === "escarcha" ? this.rasqueta : this.pano;
            this.tweens.killTweensOf(tool);
            tool.setDepth(12).setPosition(x, y).setScale(m === "escarcha" ? 0.72 : 0.7);
            if (dentro(x, y) && m === "frotar") { this.borrarEn(x, y, 58); this.efectosLimpiar(x, y, 0); sonar("schwik"); }
        }
        mover(x, y, id) {
            var p = this.puntero;
            if (!p || p.id !== id || this.pausado) return;
            var dx = x - p.x, dy = y - p.y, d = Math.sqrt(dx * dx + dy * dy), m = this.mec;
            this.tQuieto = 0;
            if (m === "limpiaparabrisas") { this.anguloMeta = clamp(Math.atan2(x - PV.x, PV.y - y), -ANG, ANG); p.x = x; p.y = y; return; }
            if (m === "esponja") { this.manoEsponja(x, y, false); p.x = x; p.y = y; return; }
            var tool = m === "escarcha" ? this.rasqueta : this.pano;
            tool.setPosition(x, y);
            if (m === "frotar") {
                tool.setRotation(0.1 + clamp(dx * 0.01, -0.4, 0.4));
                // solo limpia dentro del vidrio; si sale y vuelve a entrar, el trazo empieza de nuevo (no une por fuera)
                if (dentro(x, y) && dentro(p.x, p.y)) this.trazo(p.x, p.y, x, y, 58);
                else if (dentro(x, y)) this.borrarEn(x, y, 58);
                if (dentro(x, y) && d > 2) { this.efectosLimpiar(x, y, d * 60); if (d > 6) sonar("schwik"); this.foco.x = x; this.foco.y = y; this.foco.on = 1; }
            } else if (m === "escarcha") {
                var baja = dy > 1;
                tool.setRotation(baja ? 0 : -0.35).setAlpha(baja ? 1 : 0.85);
                if (baja && dentro(x, y, 30)) {
                    this.franja(clamp(x, V.x, V.x + V.w), Math.max(V.y, p.y), Math.min(V.y + V.h + 20, y));
                    this.efectosLimpiar(x, y, d * 60); sonar("raspar"); if (Math.random() < 0.25) sonar("hielo");
                    this.foco.x = x; this.foco.y = y; this.foco.on = 1;
                }
            }
            p.x = x; p.y = y;
        }
        manoEsponja(x, y, inicio) {
            var p = this.puntero, e = this.esponja;
            e.setPosition(x, y);
            if (dist(x, y, CUBETA.x, CUBETA.y - 20) < CUBETA.r * 0.75 && y > V.y + V.h) {
                if (this.agua < 0.98) {
                    this.agua = 1; e.setTexture("esponja"); sonar("chapoteo");
                    this.chis("gotas", CUBETA.x, CUBETA.y - 40, 10); this.chis("burbujas", CUBETA.x, CUBETA.y - 40, 8);
                    this.tw({ targets: e, scaleY: 0.6, duration: 120, yoyo: true });
                    this.onda(CUBETA.x, CUBETA.y - 40, 0x74c0fc, 1.4, 600, 30);
                }
                return;
            }
            if (!dentro(x, y)) return;
            this.foco.x = x; this.foco.y = y; this.foco.on = 1;
            if (this.agua <= 0) { if (!inicio && p && dist(x, y, p.x, p.y) > 4) { e.setRotation(Math.sin(this.t * 30) * 0.05); } return; }
            var d = p ? dist(x, y, p.x, p.y) : 0;
            if (p && dentro(p.x, p.y)) this.trazo(p.x, p.y, x, y, 64); else this.borrarEn(x, y, 64);
            this.agua = Math.max(0, this.agua - d * 0.00048);
            e.setRotation(clamp((p ? x - p.x : 0) * 0.01, -0.3, 0.3));
            if (d > 2) { this.efectosLimpiar(x, y, d * 60); if (d > 6) { sonar("schwik"); sonar("burbujas"); } if (Math.random() < 0.2) this.chis("gotas", x, y + 30, 1); }
            if (this.agua <= 0) { e.setTexture("esponjaSeca"); sonar("seca"); this.pulsoCubeta(); if (!(p && p.demo)) emitir("seca"); }
        }
        subir(x, y, id) {
            var p = this.puntero;
            if (!p || p.id !== id) return;
            this.puntero = null;
            if (this.mec === "limpiaparabrisas") { this.pomoHalo.setAlpha(0); return; }
            this.foco.on = 0;
            if (this.fase === "limpiar" || this.enDemo) this.soltarHerramienta();
        }

        // ---------------------------------------------------------------- revelado
        async revelar() {
            var self = this, B = Phaser.BlendModes;
            this.fase = "revelando"; this.puntero = null; this.foco.on = 0;
            this.soltarHerramienta();
            sonar("revelado");
            // barrido de luz que cruza el vidrio mientras se desvanece lo que quedaba de suciedad
            this.barra.setPosition(V.x - 160, VC.y).setAlpha(0.85);
            this.tw({ targets: this.barra, x: V.x + V.w + 160, duration: 1100, ease: "Sine.easeInOut" }).then(function () { self.barra.setAlpha(0); });
            for (var i = 0; i < 14; i++) this.time.delayedCall(i * 70, function () { self.chis("blanco", V.x + azar(0, V.w), V.y + azar(0, V.h), 4); });
            var t0 = 0xbfc3cc;
            await Promise.all([
                this.tw({ targets: this.suc, alpha: 0, duration: 1000, ease: "Sine.easeIn" }),
                this.anim(1200, function (k) { self.pais.setTint(mezclar(t0, 0xffffff, k)); }),
                this.tw({ targets: this.reflejo, alpha: 0.38, duration: 900 })
            ]);
            this.progreso = 1;
            // prisma, marco que brilla, rayos de luz que entran al laboratorio
            this.prisma.setAlpha(0).setScale(1.1, 1).setPosition(VC.x, VC.y - 40);
            this.tw({ targets: this.prisma, alpha: 0.85, duration: 380, yoyo: true, hold: 600, ease: "Sine.easeOut" });
            this.chis("prisma", VC.x, VC.y, 26);
            this.marcoBrillo.setAlpha(0.7); this.tw({ targets: this.marcoBrillo, alpha: 0.12, duration: 1300, ease: "Sine.easeOut" });
            this.brillo = 1;
            this.destello(0xe3fafc, 0.25);
            this.onda(VC.x, VC.y, C.celeste, 4.5, 1100, 6.3);
            this.frascos.forEach(function (f) { self.chis("frasco", f.x, f.y, 6); });
            this.energia = 1;
            this.rayos = this.rayos || [];
            this.rayos.forEach(function (r) { r.destroy(); });
            this.rayos = [[620, 30], [800, 20], [980, 10]].map(function (r) { var im = self.img("rayo", r[0], V.y + V.h - 30).setOrigin(0.5, 0).setAngle(r[1]).setScale(0.9, 0.9).setBlendMode(B.ADD).setTint(C.calido).setAlpha(0).setDepth(8.8); self.tw({ targets: im, alpha: 0.22, duration: 900 }); return im; });
            await sleep(700);
            this.fase = "revelado";
        }

        // ---------------------------------------------------------------- fichas
        quitarFichas(ya) {
            var self = this;
            this.fichas.forEach(function (f) { [f.im, f.halo, f.sombra].forEach(function (g) { self.tweens.killTweensOf(g); g.destroy(); }); });
            this.fichas = [];
            this.tweens.killTweensOf(this.bandeja);
            if (ya) this.bandeja.setY(H + 120).setAlpha(0);
            if (this.rayos) { this.rayos.forEach(function (r) { r.destroy(); }); this.rayos = []; }
        }
        async mostrarFichas(ids) {
            var self = this, B = Phaser.BlendModes;
            this.quitarFichas(true);
            sonar("bandeja");
            this.bandeja.setY(H + 120).setAlpha(1);
            await this.tw({ targets: this.bandeja, y: BANDEJA.y, duration: 650, ease: "Back.easeOut" });
            ids.slice(0, 3).forEach(function (id, i) {
                var x = FICHAS_X[i], y = FICHA_Y;
                var sombra = self.img("punto", x + 6, y + 70).setTint(0x000000).setScale(2.6, 0.55).setAlpha(0).setDepth(10.7);
                var halo = self.img("resplandor", x, y).setBlendMode(B.ADD).setTint(C.cian).setScale(1.0).setAlpha(0).setDepth(10.8);
                var im = self.img("ficha_" + id, x, y + 40).setScale(0).setDepth(11);
                var f = { id: id, x: x, y: y, im: im, halo: halo, sombra: sombra, fase: i * 1.3, hover: 0, ocupada: false };
                self.fichas.push(f);
                self.time.delayedCall(i * 140, function () {
                    self.tw({ targets: im, scale: 0.95, y: y, duration: 480, ease: "Back.easeOut" });
                    self.tw({ targets: sombra, alpha: 0.4, duration: 400 });
                    self.chis(id === "vidrio" ? "cian" : "oro", x, y, 6);
                    sonar("material", id);
                });
            });
            await sleep(3 * 140 + 500);
        }
        /** Tras la pregunta de Zeus: las fichas respiran con luz y se pueden tocar. */
        activarFichas() {
            this.fase = "fichas"; this.tQuieto = 0;
            var self = this;
            this.fichas.forEach(function (f, i) { self.time.delayedCall(i * 120, function () { self.onda(f.x, f.y, C.cian, 1.3, 600, 10.9); self.chis("blanco", f.x, f.y - 40, 4); }); });
            sonar("pulso");
        }
        fichaEn(x, y) {
            var mejor = null, md = HIT;
            this.fichas.forEach(function (f) { var d = dist(x, y, f.x, f.y); if (d < md) { md = d; mejor = f; } });
            return mejor;
        }
        tocarFicha(x, y) {
            var f = this.fichaEn(x, y);
            if (!f || f.ocupada) return;
            this.elegir(f);
        }
        async elegir(f) {
            var self = this;
            this.fase = "animando";
            f.ocupada = true;
            sonar("elegir"); sonar("material", f.id);
            this.tweens.killTweensOf([f.im, f.halo]);
            f.halo.setTint(transparente(f.id) ? C.celeste : C.oro).setAlpha(0.9).setScale(1.2);
            // se eleva, se desplaza un poco e «inspecciona» (gira de un lado a otro)
            await this.tw({ targets: f.im, y: f.y - 46, x: f.x + (f.x < VC.x ? 10 : f.x > VC.x ? -10 : 0), scale: 1.06, duration: 260, ease: "Back.easeOut" });
            await this.tw({ targets: f.im, angle: 8, duration: 110, yoyo: true, repeat: 1, ease: "Sine.easeInOut" });
            // la animación arranca antes del aviso, para que script.js pueda esperarla con animacion()
            if (transparente(f.id)) { this.anim_ = this.encajar(f); emitir("correcto", { id: f.id }); }
            else { this.anim_ = this.proyectarOpaco(f); emitir("incorrecto", { id: f.id }); }
            return this.anim_;
        }
        animacion() { return this.anim_ || Promise.resolve(); }
        /** Correcto: el vidrio vuela a la ventana, crece hasta el tamaño del marco y encaja con un brillo cristalino. */
        async encajar(f) {
            var self = this;
            this.fichas.forEach(function (o) { if (o !== f) { self.tw({ targets: [o.im, o.sombra, o.halo], alpha: 0, duration: 400 }); } });
            f.im.setDepth(8.5); f.halo.setDepth(8.4);
            this.tw({ targets: f.halo, x: VC.x, y: VC.y, scale: 4.5, alpha: 0.5, duration: 900, ease: "Sine.easeInOut" });
            this.tw({ targets: f.sombra, alpha: 0, duration: 300 });
            await this.tw({ targets: f.im, x: VC.x, y: VC.y + 6, scaleX: V.w / 136 * 1.02, scaleY: V.h / 116 * 1.02, angle: 0, alpha: 0.55, duration: 900, ease: "Cubic.easeInOut" });
            // encaje: un pequeño rebote, ¡clac! y destello de prisma
            sonar("encaje");
            this.cameras.main.shake(160, 0.003);
            await this.tw({ targets: f.im, scaleX: V.w / 136 * 0.96, scaleY: V.h / 116 * 0.96, duration: 140, yoyo: true, ease: "Sine.easeOut" });
            this.destello(0xe3fafc, 0.4);
            this.marcoBrillo.setAlpha(1); this.tw({ targets: this.marcoBrillo, alpha: 0.3, duration: 1600 });
            this.prisma.setAlpha(0).setPosition(VC.x, VC.y); this.tw({ targets: this.prisma, alpha: 0.95, duration: 300, yoyo: true, hold: 900 });
            for (var i = 0; i < 10; i++) { var a = i / 10 * Math.PI * 2; this.chis("prisma", VC.x + Math.cos(a) * V.w * 0.5, VC.y + Math.sin(a) * V.h * 0.5, 4); }
            this.chis("cian", VC.x, VC.y, 26);
            [[V.x, V.y], [V.x + V.w, V.y], [V.x, V.y + V.h], [V.x + V.w, V.y + V.h]].forEach(function (p) { self.onda(p[0], p[1], C.oro, 1.2, 700, 31); self.chis("oro", p[0], p[1], 8); });
            this.tw({ targets: this.reflejo, alpha: 0.55, duration: 400, yoyo: true, hold: 500 });
            this.barra.setPosition(V.x - 160, VC.y).setAlpha(0.9); this.tw({ targets: this.barra, x: V.x + V.w + 160, duration: 900, ease: "Sine.easeInOut" }).then(function () { self.barra.setAlpha(0); });
            this.energia = 1; this.brillo = 1.4;
            await this.tw({ targets: [f.im, f.halo], alpha: 0, duration: 900, delay: 400 });
            this.tw({ targets: this.bandeja, y: H + 120, duration: 600, ease: "Back.easeIn" });
            await sleep(500);
            this.fase = "hecho";
        }
        /** Incorrecto: el material se proyecta sobre la ventana como una superficie opaca; la luz choca y vuelve. */
        async proyectarOpaco(f) {
            var self = this;
            sonar("opaco");
            this.lamina.setTexture("lamina_" + f.id).setAlpha(0);
            var haz = this.img("cono", f.x, f.im.y - 30).setOrigin(0.5, 0).setBlendMode(Phaser.BlendModes.ADD).setTint(C.oro).setDepth(8.6).setAlpha(0);
            var d = dist(f.x, f.im.y - 30, VC.x, VC.y);
            haz.setRotation(Math.atan2(VC.x - f.x, -(VC.y - (f.im.y - 30))) + Math.PI).setScale(0.8, d / 512);
            this.tw({ targets: haz, alpha: 0.55, duration: 250, yoyo: true, hold: 300 }).then(function () { haz.destroy(); });
            await this.tw({ targets: this.lamina, alpha: 0.92, duration: 420, ease: "Sine.easeOut" });
            // una onda de luz llega desde la lámpara y rebota: no pasa
            this.onda(VC.x, VC.y, 0xffe8a3, 3, 800, 4.5);
            this.tw({ targets: this.reflejo, alpha: 0.05, duration: 300 });
            this.tw({ targets: f.halo, alpha: 0.25, duration: 300 });
            this.tw({ targets: this.marcoBrillo, alpha: 0, duration: 200 });
            await sleep(1500);
            await this.tw({ targets: this.lamina, alpha: 0, duration: 500, ease: "Sine.easeIn" });
            this.tw({ targets: this.reflejo, alpha: 0.38, duration: 400 });
            await this.tw({ targets: f.im, x: f.x, y: f.y, scale: 0.95, angle: 0, duration: 420, ease: "Bounce.easeOut" });
            f.halo.setAlpha(0).setScale(1);
            f.ocupada = false;
            if (this.fase === "animando") this.fase = "fichas";
            this.tQuieto = 0;
        }

        // ---------------------------------------------------------------- ayudas
        ayudaVisual() {
            var self = this;
            sonar("ayuda");
            if (this.fase === "limpiar") {
                if (this.mec === "esponja" && this.agua <= 0) { this.pulsoCubeta(); this.onda(CUBETA.x, CUBETA.y - 30, 0x74c0fc, 1.8, 800, 31); emitir("ayuda", { fase: "seca" }); return; }
                if (this.mec === "limpiaparabrisas") { this.pomoHalo.setAlpha(0.9); this.tw({ targets: this.pomoHalo, alpha: 0, duration: 1200 }); }
                var c = this.celdaSucia();
                if (c) { this.onda(c.x, c.y, C.oro, 1.6, 800, 31); this.time.delayedCall(350, function () { self.onda(c.x, c.y, C.oro, 1.6, 800, 31); }); this.chis("oro", c.x, c.y, 8); }
                emitir("ayuda", { fase: "limpiar" });
            } else if (this.fase === "fichas") {
                this.fichas.forEach(function (f, i) { self.time.delayedCall(i * 150, function () { self.onda(f.x, f.y, C.cian, 1.4, 700, 10.9); }); });
                emitir("ayuda", { fase: "fichas" });
            }
        }
        senalar() { this.ayudaVisual(); }

        // ---------------------------------------------------------------- demo con la mano (solo el gesto; nunca elige)
        async demo(mano) {
            var self = this;
            this.demoCancel = false; this.enDemo = true;
            var no = function () { return self.demoCancel; };
            var moverMano = function (x, y, fase) {
                if (!mano) return;
                var p = aPantalla(x, y), T = global.PedniaTutorial;
                if (T && T.puntaManoEn) { try { if (T.faseMano) T.faseMano(mano, fase === "presiona" ? "presionar" : "viajar"); T.puntaManoEn(mano, p.x, p.y); return; } catch (e) { /* respaldo */ } }
                mano.style.position = "fixed"; mano.style.left = p.x + "px"; mano.style.top = p.y + "px";
            };
            var pasar = async function (pts, ms) {
                var id = 77, n = pts.length;
                moverMano(pts[0][0], pts[0][1], "viaja"); await sleep(350);
                if (no()) return;
                self.bajar(pts[0][0], pts[0][1], id, true); moverMano(pts[0][0], pts[0][1], "presiona");
                for (var i = 1; i < n && !no(); i++) { self.mover(pts[i][0], pts[i][1], id); moverMano(pts[i][0], pts[i][1], "presiona"); await sleep(ms / n); }
                var u = pts[n - 1]; self.subir(u[0], u[1], id); moverMano(u[0] + 30, u[1] + 30, "viaja");
            };
            var faseAntes = this.fase;
            this.fase = "limpiar";
            var m = this.mec, pts = [], i;
            if (m === "limpiaparabrisas") {
                for (i = 0; i <= 30; i++) { var a = -ANG + (2 * ANG) * (i / 30); pts.push([PV.x + Math.sin(a) * 330, PV.y - Math.cos(a) * 330]); }
                await pasar(pts, 2200);
                if (!no()) { pts = pts.slice().reverse(); await pasar(pts, 1800); }
            } else if (m === "escarcha") {
                for (var s = 0; s < 2 && !no(); s++) { pts = []; var fx = V.x + 120 + s * 130; for (i = 0; i <= 16; i++) pts.push([fx, V.y + 20 + i * (V.h - 40) / 16]); await pasar(pts, 1300); }
            } else if (m === "esponja") {
                pts = [[REPOSO.esponja[0], REPOSO.esponja[1]]]; for (i = 1; i <= 10; i++) pts.push([REPOSO.esponja[0] + (CUBETA.x - REPOSO.esponja[0]) * i / 10, REPOSO.esponja[1] - Math.sin(i / 10 * Math.PI) * 60 + (CUBETA.y - 30 - REPOSO.esponja[1]) * i / 10]);
                for (i = 1; i <= 12; i++) pts.push([CUBETA.x + (V.x + 200 - CUBETA.x) * i / 12, CUBETA.y - 30 + (V.y + 160 - CUBETA.y + 30) * i / 12]);
                for (i = 0; i <= 24; i++) pts.push([V.x + 200 + Math.sin(i * 0.7) * 120, V.y + 160 + i * 6]);
                await pasar(pts, 3600);
            } else {
                for (i = 0; i <= 36; i++) pts.push([V.x + 90 + Math.abs(((i % 12) / 6) - 1) * 240, V.y + 70 + i * 8.5]);
                await pasar(pts, 2600);
            }
            await sleep(no() ? 0 : 500);
            return this.finDemo(faseAntes);
        }
        async finDemo(faseAntes) {
            var self = this;
            this.puntero = null; this.soltarHerramienta();
            // vuelve a ensuciarse para que el niño limpie todo (la demo solo enseña el gesto)
            var tipo = this.tipoSuc;
            await this.tw({ targets: this.suc, alpha: 0, duration: 250 });
            this.pintarSuciedad(tipo);
            if (this.mec === "limpiaparabrisas") { this.angulo = this.anguloMeta = -ANG; this.ponerBrazo(); }
            if (this.mec === "esponja") { this.agua = 0; this.esponja.setTexture("esponjaSeca"); }
            for (var i = 0; i < 8; i++) this.chis(tipo === "escarcha" ? "hielo" : tipo === "barro" ? "barro" : tipo === "lluvia" ? "gotas" : "polvo", V.x + azar(0, V.w), V.y + azar(0, 80), 3);
            await this.tw({ targets: this.suc, alpha: 1, duration: 450 });
            this.enDemo = false;
            this.fase = faseAntes === "limpiar" ? "limpiar" : "nada";
            void self;
        }

        // ---------------------------------------------------------------- celebraciones
        async celebrarNivel() {
            var self = this;
            sonar("triunfal");
            this.energia = 1; this.brillo = 1.2;
            this.apliques.forEach(function (a) { self.tw({ targets: a, alpha: 0.8, duration: 300, yoyo: true, repeat: 2 }); });
            this.frascos.forEach(function (f, i) { self.time.delayedCall(i * 200, function () { self.chis("frasco", f.x, f.y, 14); self.tw({ targets: f.g, alpha: 0.9, duration: 300, yoyo: true, repeat: 1 }); }); });
            for (var i = 0; i < 8; i++) this.time.delayedCall(i * 160, function () { self.chis("prisma", azar(200, 1400), azar(80, 520), 10); });
            this.marcoBrillo.setAlpha(0.8); this.tw({ targets: this.marcoBrillo, alpha: 0, duration: 1800 });
            await sleep(1800);
        }
        /** Final: el laboratorio se ilumina y la ventana muestra, uno tras otro, los paisajes descubiertos. */
        async cinematica(vistos) {
            var self = this, lista = (vistos && vistos.length ? vistos : ["montana", "mar", "nieve", "pradera"]).slice(0, 5);
            this.fase = "final"; this.quitarFichas(true);
            this.tw({ targets: this.suc, alpha: 0, duration: 300 });
            this.pais.setTint(0xffffff); this.reflejo.setAlpha(0.35);
            sonar("triunfal");
            for (var i = 0; i < lista.length; i++) {
                var id = lista[i];
                this.pais2.setTexture("pais_" + id).setAlpha(0);
                await this.tw({ targets: this.pais2, alpha: 1, duration: 500 });
                this.setPaisaje(id); this.pais2.setAlpha(0);
                this.chis("prisma", VC.x, VC.y, 16);
                this.onda(VC.x, VC.y, PRISMA[i % PRISMA.length], 4, 900, 6.3);
                this.marcoBrillo.setTint(PRISMA[i % PRISMA.length]).setAlpha(0.7); this.tw({ targets: this.marcoBrillo, alpha: 0.15, duration: 700 });
                this.energia = 1;
                await sleep(700);
            }
            this.marcoBrillo.setTint(C.celeste);
            this.prisma.setAlpha(0); this.tw({ targets: this.prisma, alpha: 0.9, duration: 500, yoyo: true, hold: 1200 });
            for (var k = 0; k < 10; k++) this.time.delayedCall(k * 140, function () { self.chis("prisma", azar(150, 1450), azar(60, 560), 12); self.chis("oro", azar(150, 1450), azar(60, 560), 6); });
            await sleep(1800);
        }

        // ---------------------------------------------------------------- cuadro a cuadro
        update(time, delta) {
            if (this.pausado) return;
            var dt = Math.min(0.05, delta / 1000), t = this.t += dt, self = this;
            if (this.sucio) { this.sucio = false; this.sucTex.refresh(); this.revisarProgreso(); }
            this.energia = Math.max(0, this.energia - dt * 0.35);
            this.brillo = Math.max(0, this.brillo - dt * 0.25);
            // limpiaparabrisas: el brazo sigue al dedo con velocidad máxima y barre el abanico
            if (this.mec === "limpiaparabrisas" && this.brazo.visible) {
                var da = this.anguloMeta - this.angulo, paso = clamp(da, -dt * 5.5, dt * 5.5);
                if (Math.abs(paso) > 0.0005) {
                    var a0 = this.angulo; this.angulo += paso; this.ponerBrazo();
                    if (this.fase === "limpiar") {
                        this.barrerAbanico(a0, this.angulo);
                        var lgt = largoBrazo(this.angulo), tip = { x: PV.x + Math.sin(this.angulo) * lgt, y: PV.y - Math.cos(this.angulo) * lgt };
                        this.efectosLimpiar(tip.x, tip.y, Math.abs(paso) / dt * 300);
                        if (Math.random() < 0.3) this.chis("gotas", PV.x + Math.sin(this.angulo) * azar(150, 440), PV.y - Math.cos(this.angulo) * azar(150, 440), 1);
                        sonar("escobilla", Math.min(1, Math.abs(paso) / dt / 5)); sonar("schwik");
                        this.foco.x = PV.x + Math.sin(this.angulo) * 300; this.foco.y = PV.y - Math.cos(this.angulo) * 300; this.foco.on = 1;
                    }
                } else if (!this.puntero) this.foco.on = 0;
                this.pomo.setScale(0.5 + 0.03 * Math.sin(t * 4));
            }
            // cuando falta poco, lo que sigue sucio parpadea con chispitas doradas para que el niño lo encuentre
            if (this.fase === "limpiar" && !this.enDemo && this.progreso >= 0.85) {
                this.tFalta = (this.tFalta || 0) + dt;
                if (this.tFalta > 1.1) { this.tFalta = 0; var cs1 = this.celdaSucia(); if (cs1) { this.chis("oro", cs1.x, cs1.y, 3); this.onda(cs1.x, cs1.y, C.oro, 0.9, 600, 31); } }
            }
            // paisaje vivo
            this.nubes.forEach(function (n) { n.x += n.v * dt; if (n.x > V.x + V.w + 140) { n.x = V.x - 140; n.y = azar(V.y + 30, V.y + 170); } n.im.setPosition(n.x, n.y); });
            this.aves.forEach(function (a) {
                a.x += a.v * a.d * dt; if (a.x > V.x + V.w + 60) a.x = V.x - 60; if (a.x < V.x - 60) a.x = V.x + V.w + 60;
                a.im.setPosition(a.x, a.y + Math.sin(t * 1.3 + a.f) * 8).setScale(a.im.scaleX, Math.abs(a.im.scaleX) * (0.5 + 0.5 * Math.abs(Math.sin(t * 7 + a.f)))).setFlipX(a.d < 0);
            });
            this.reflejo.setX(V.x + Math.sin(t * 0.25) * 18);
            // lámpara: apunta al dedo (o al centro del vidrio) y su cono llega hasta allá
            var fx = this.foco.on ? this.foco.x : VC.x + Math.sin(t * 0.4) * 120, fy = this.foco.on ? this.foco.y : VC.y + Math.cos(t * 0.3) * 60;
            var ang = Math.atan2(fy - LAMPARA.y, fx - LAMPARA.x) - Math.PI / 2, dl = dist(fx, fy, LAMPARA.x, LAMPARA.y);
            this.lampara.rotation += (ang - this.lampara.rotation) * Math.min(1, dt * 8);
            this.cono.setRotation(this.lampara.rotation).setScale(0.7 + dl / 900, dl / 512).setAlpha(clamp(0.1 + this.foco.on * 0.18 + this.brillo * 0.12, 0, 0.45));
            this.focoIm.setPosition(this.focoIm.x + (fx - this.focoIm.x) * Math.min(1, dt * 14), this.focoIm.y + (fy - this.focoIm.y) * Math.min(1, dt * 14)).setAlpha(clamp(this.foco.on * (0.45 + 0.08 * Math.sin(t * 9)) + (this.fase === "limpiar" ? 0.08 : 0), 0, 0.6));
            // laboratorio reactivo
            var act = 0.25 + this.energia;
            this.engranes.forEach(function (g) { g.im.rotation += g.v * dt * act * 1.6; });
            this.frascos.forEach(function (f) { f.t -= dt * (0.6 + self.energia * 3); if (f.t <= 0) { f.t = azar(0.4, 1.1); self.chis("frasco", f.x + azar(-6, 6), f.y, 1); } f.g.setAlpha(0.18 + 0.12 * Math.sin(t * 1.5 + f.f) + self.energia * 0.25); });
            var meta = -2.1 + this.progreso * 4.2 / Math.max(0.01, umbral()) * (this.fase === "limpiar" || this.fase === "limpio" ? 1 : 0);
            if (this.fase === "revelando" || this.fase === "revelado" || this.fase === "fichas" || this.fase === "animando" || this.fase === "hecho" || this.fase === "final") meta = 2.1;
            meta = clamp(meta, -2.1, 2.1) + Math.sin(t * 13) * 0.02 * this.energia;
            this.aguja.rotation += (meta - this.aguja.rotation) * Math.min(1, dt * 5);
            this.luzDial.setAlpha(clamp((this.aguja.rotation + 2.1) / 4.2, 0, 1) * 0.6);
            this.apliques.forEach(function (a, i) { if (!self.tweens.isTweening(a)) a.setAlpha(0.22 + 0.06 * Math.sin(t * 1.2 + i) + self.brillo * 0.25); });
            this.tubosBrillo.setAlpha(0.12 + 0.08 * Math.sin(t * 2) + this.energia * 0.2);
            if (this.brillo > 0 && !this.tweens.isTweening(this.marcoBrillo)) this.marcoBrillo.setAlpha(Math.max(this.marcoBrillo.alpha, 0.1 * this.brillo * (0.7 + 0.3 * Math.sin(t * 5))));
            this.motas.forEach(function (m) { m.im.setPosition(m.bx + Math.sin(t * m.v + m.f) * m.ax, m.by + Math.cos(t * m.v * 1.3 + m.f) * m.ay).setAlpha(0.25 + 0.6 * Math.max(0, Math.sin(t * (1.2 + m.v) + m.f * 3))); });
            // fichas: respiración luminosa y reacción al cursor
            if (this.fase === "fichas" || this.fase === "animando") {
                var hp = this.input.activePointer, hx = hp ? hp.x : -999, hy = hp ? hp.y : -999;
                this.fichas.forEach(function (f) {
                    if (f.ocupada) return;
                    var cerca = self.fase === "fichas" && dist(hx, hy, f.x, f.y) < HIT;
                    f.hover += ((cerca ? 1 : 0) - f.hover) * Math.min(1, dt * 10);
                    var resp = 0.5 + 0.5 * Math.sin(t * 2.4 + f.fase);
                    f.halo.setAlpha(0.22 + resp * 0.3 + f.hover * 0.35).setScale(1 + resp * 0.12 + f.hover * 0.15);
                    f.im.setScale(0.95 * (1 + resp * 0.025 + f.hover * 0.07)).setY(f.y - f.hover * 10 + Math.sin(t * 1.6 + f.fase) * 2);
                });
            }
            // ayuda automática
            if (this.entradaOn && this.ayudaAuto && !this.puntero && !this.enDemo && (this.fase === "limpiar" || this.fase === "fichas")) {
                this.tQuieto += dt;
                var espera = (Number(S.juego.ayudaMs) || 11000) / 1000;
                if (this.fase === "limpiar" && this.progreso >= 0.85) espera = Math.min(espera, 4);
                if (this.tQuieto > espera) { this.tQuieto = 0; this.ayudaVisual(); }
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
            S.cfg = config; S.juego = config.juego || {}; S.mats = config.materiales || {};
            if (!Phaser || !el || !G) return Promise.resolve(false);
            return Promise.all([fuentesListas(), G.preparar(config)]).then(function () {
                return new Promise(function (resolve) {
                    espera = resolve;
                    juego = new Phaser.Game({
                        type: Phaser.AUTO, parent: el, backgroundColor: "#1a1530", banner: false,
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
        estado: function () { return escena ? escena.fase : null; },
        entrada: function (on) {
            if (!escena) return;
            escena.entradaOn = !!on; escena.tQuieto = 0;
            if (on && escena.input) escena.scale.updateBounds();
            if (!on && escena.puntero && !escena.puntero.demo) escena.subir(escena.puntero.x, escena.puntero.y, escena.puntero.id);
        },
        ayudaAutomatica: function (on) { if (escena) escena.ayudaAuto = !!on; },
        pausar: function (on) { if (!escena) return; escena.pausado = !!on; if (on) escena.tweens.pauseAll(); else escena.tweens.resumeAll(); },
        cargarNivel: conEscena(function (n) { return escena.cargarNivel(n); }),
        cargarVentana: conEscena(function (p, s) { return escena.cargarVentana(p, s); }),
        limpiar: conEscena(function () { return escena.limpiar(); }),
        revelar: conEscena(function () { return escena.revelar(); }),
        mostrarFichas: conEscena(function (ids) { return escena.mostrarFichas(ids); }),
        activarFichas: function () { if (escena) escena.activarFichas(); },
        animacion: function () { return escena ? escena.animacion() : Promise.resolve(); },
        senalar: function () { if (escena) escena.senalar(); },
        celebrarNivel: conEscena(function () { return escena.celebrarNivel(); }),
        demo: conEscena(function (mano) { return escena.demo(mano); }),
        cancelarDemo: function () { if (escena) escena.demoCancel = true; },
        cinematica: conEscena(function (v) { return escena.cinematica(v); }),
        mecanica: function () { return escena ? escena.mec : null; },
        progreso: function () { return escena ? escena.progreso : 0; },
        aPantalla: aPantalla,
        /** Hueco libre para el globo cuando Zoe y Zeus no están en escena (sobre la pared izquierda). */
        zonaGlobo: function () { return { x: 16, base: 560 }; },
        /** Pruebas: gestos sin dedo, por los mismos manejadores de puntero. */
        probar: {
            escena: function () { return escena; },
            /** Limpia de verdad recorriendo la ventana con el gesto del nivel (hasta llegar al umbral). */
            limpiarTodo: async function () {
                var e = escena, id = 91, i, j;
                if (!e || e.fase !== "limpiar") return false;
                var on = e.entradaOn; e.entradaOn = true;
                if (e.mec === "limpiaparabrisas") {
                    for (var v = 0; v < 8 && e.fase === "limpiar"; v++) { e.bajar(PV.x - 300, PV.y - 200, id, false); for (i = 0; i <= 40; i++) { var a = -ANG + 2 * ANG * i / 40 * (v % 2 ? -1 : 1) + (v % 2 ? 2 * ANG : 0); e.mover(PV.x + Math.sin(a) * 330, PV.y - Math.cos(a) * 330, id); await sleep(30); } e.subir(0, 0, id); }
                } else if (e.mec === "escarcha") {
                    for (i = 0; i < 10 && e.fase === "limpiar"; i++) { var x = V.x + 20 + i * 73; e.bajar(x, V.y + 5, id, false); for (j = 0; j <= 12; j++) { e.mover(x, V.y + 5 + j * (V.h + 10) / 12, id); await sleep(12); } e.subir(x, V.y + V.h, id); }
                } else {
                    if (e.mec === "esponja") { e.bajar(REPOSO.esponja[0], REPOSO.esponja[1], id, false); e.mover(CUBETA.x, CUBETA.y - 30, id); await sleep(50); }
                    else e.bajar(V.x + 30, V.y + 30, id, false);
                    for (j = 0; j < 10 && e.fase === "limpiar"; j++) for (i = 0; i <= 14; i++) {
                        if (e.mec === "esponja" && e.agua <= 0.05) { e.mover(CUBETA.x, CUBETA.y - 30, id); await sleep(30); }
                        e.mover(V.x + 15 + (j % 2 ? 14 - i : i) * (V.w - 30) / 14, V.y + 15 + j * (V.h - 30) / 9, id); await sleep(16);
                    }
                    e.subir(0, 0, id);
                }
                e.entradaOn = on;
                return e.progreso;
            },
            elegir: function (id) { var e = escena, f = e.fichas.filter(function (k) { return k.id === id; })[0]; if (!f || e.fase !== "fichas") return null; return e.elegir(f); },
            info: function () { var e = escena; return { mec: e.mec, fase: e.fase, progreso: +e.progreso.toFixed(3), total: e.total, limpias: e.limpias, agua: +e.agua.toFixed(2), entradaOn: e.entradaOn, fichas: e.fichas.map(function (f) { return f.id; }) }; }
        }
    };
    global.EscenaLimpieza = API;
})(typeof window !== "undefined" ? window : globalThis);
