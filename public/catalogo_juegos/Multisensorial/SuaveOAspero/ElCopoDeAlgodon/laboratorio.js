/**
 * EscenaCopo — el laboratorio de las nubes de «¡El Copo de Algodón!» (Phaser 4, mundo fijo de 1280 × 720).
 *
 *   fondo:     pared azul de noche con estantes, matraces que burbujean, ventana con nubes y motas de algodón que
 *              flotan y se arremolinan alrededor del dedo; todo el laboratorio se ilumina con los aciertos.
 *   arriba:    el SENSOR (tubo de luz que se llena mientras el niño explora).
 *   centro:    la zona de trabajo, distinta en cada reto (config.retos[].mecanica):
 *                comprimir  — la plataforma de nubes: la muestra flota y se hunde al apretarla (¡Puff-fluff!).
 *                esponja    — la pila de agua y el vaso medidor: mojar arrastrando y exprimir sobre el vaso.
 *                superficie — la pista está forrada con la muestra: se toca el disco y se ve hasta dónde resbala.
 *                escaner    — la cámara oscura: la linterna revela la muestra y su relieve.
 *   derecha:   cinco módulos clasificadores (SUAVE, ÁSPERO, LISO, RUGOSO, ESPONJOSO): se tocan para elegir.
 *
 * No decide (ReglasCopo) ni habla (script.js): dibuja, lee el dedo y avisa con eventos.
 */
(function (global) {
    "use strict";

    var R = global.ReglasCopo;
    var G = global.GraficosCopo;
    var Phaser = global.Phaser;
    var W = 1280, H = 720;
    var FUENTE = "Fredoka, 'Arial Rounded MT Bold', Arial, sans-serif";

    var COL = {
        suave: { fondo: 0xf783ac, borde: 0xa61e4d },
        aspero: { fondo: 0xf08c00, borde: 0xa63d00 },
        liso: { fondo: 0x339af0, borde: 0x1864ab },
        rugoso: { fondo: 0x9c6b3f, borde: 0x4e2f12 },
        esponjoso: { fondo: 0xfcc419, borde: 0xb35900 }
    };
    var ICONO = { suave: "icoSuave", aspero: "icoAspero", liso: "icoLiso", rugoso: "icoRugoso", esponjoso: "icoEsponjoso" };
    var NOMBRE = { suave: "SUAVE", aspero: "ÁSPERO", liso: "LISO", rugoso: "RUGOSO", esponjoso: "ESPONJOSO" };
    /** Partículas que suelta cada cualidad al tocarla. */
    var PARTI = {
        suave: { key: "mota", tintes: [0xffffff, 0xfff0f6, 0xe7f5ff] },
        esponjoso: { key: "pompa", tintes: [0xfff3bf, 0xffffff, 0xffe066] },
        liso: { key: "chispa", tintes: [0xffffff, 0xd0ebff, 0xa5d8ff] },
        rugoso: { key: "aserrin", tintes: [0x8a5a2b, 0xc69c72, 0x5c3d1e] },
        aspero: { key: "aserrin", tintes: [0xc98a4b, 0x8a5228, 0xffd43b] }
    };
    var SONIDO = { suave: "puffFluff", esponjoso: "squeak", liso: "tac", rugoso: "corteza", aspero: "rasp" };

    var cb = {};
    var S = { cfg: null, objetos: {}, retos: [], nivel: 0, reto: null, juego: {} };
    var juego = null, escena = null, el = null, espera = null;

    // ------------------------------------------------------------------ utilidades

    function emitir(n, d) { if (cb[n]) { try { cb[n](d); } catch (e) { console.error("[Copo] evento " + n, e); } } }
    function sonar(n, a) { var s = global.SonidosCopo; if (s && typeof s[n] === "function") { try { s[n](a); } catch (e) { /* sin audio */ } } }
    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    function lerp(a, b, t) { return a + (b - a) * t; }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function dist(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
    function kz(key) { var c = G.lienzo(key); return c && c.__escala ? c.__escala : 1; }
    function hsv(h, s, v) { return Phaser.Display.Color.HSVToRGB(((h % 1) + 1) % 1, s, v).color; }
    function mecanica() { return (S.reto && S.reto.mecanica) || "comprimir"; }
    function cfgObj(id) { return S.objetos[id] || {}; }
    /** Objetos del juego y los dibujos que piden (para rasterizar solo esos). */
    function idsConDibujo() {
        var ids = Object.keys(S.objetos);
        return ids.concat(ids.map(function (id) { return S.objetos[id].dibujo; }).filter(Boolean));
    }
    function hex(n) { return "#" + n.toString(16).padStart(6, "0"); }
    function info(o, extra) {
        var d = { id: o.id, clase: o.clase, especial: o.especial === "copo", mecanica: mecanica(), nombre: o.nombre };
        Object.keys(extra || {}).forEach(function (k) { d[k] = extra[k]; });
        return d;
    }

    // ------------------------------------------------------------------ distribución

    function calcularLayout() {
        return {
            cx: 560,
            modulos: R.CUALIDADES.map(function (c, i) { return { clase: c, x: 1132, y: 176 + i * 92, w: 250, h: 82 }; }),
            sensor: { x: 560, y: 64, w: 520, h: 34 },
            plataforma: { x: 560, y: 520 },
            flota: { x: 560, y: 360 },
            agua: { x0: 420, x1: 700, sup: 440, fondo: 568 },
            vaso: { x: 850, y: 460 },
            soporte: { x: 270, y: 290 },
            pista: { x0: 180, x1: 920, y: 420, alto: 104 },
            pedestal: { x: 260, y: 205 },
            camara: { x0: 200, x1: 920, y0: 118, y1: 530 },
            piso: 640
        };
    }

    // ------------------------------------------------------------------ escena

    function Escena() { Phaser.Scene.call(this, { key: "laboratorio" }); }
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
            var terminar = function () { if (hecho) return; hecho = true; if (fin) { try { fin(); } catch (e) { console.error("[Copo] tween", e); } } resolve(); };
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

    P.img = function (key, x, y, s) { var im = this.add.image(x, y, key); im.setScale((s == null ? 1 : s) / kz(key)); return im; };
    P.texto = function (x, y, txt, tam, color, borde) {
        return this.add.text(x, y, txt, {
            fontFamily: FUENTE, fontSize: tam + "px", fontStyle: "bold", color: color || "#ffffff", align: "center",
            stroke: borde || "#1b2a4a", strokeThickness: Math.max(3, Math.round(tam / 6))
        }).setOrigin(0.5);
    };

    P.create = function () {
        escena = this;
        var self = this;
        G.claves().forEach(function (k) { if (!self.textures.exists(k)) self.textures.addCanvas(k, G.lienzo(k)); });
        R.CUALIDADES.forEach(function (c) { var k = "rel-" + c; if (!self.textures.exists(k)) self.textures.addCanvas(k, G.relieve(c)); });
        this.t = 0;
        this.L = calcularLayout();
        this.estado = "inicio";
        this.entradaOn = false;
        this.demoActiva = false;
        this.demoCancel = false;
        this.ayudaAuto = true;
        this.pausado = false;
        this.tQuieto = 0;
        this.errores = 0;
        this.parts = [];
        this.objs = [];
        this.actual = null;
        this.puntero = null;
        this.coleccion = {};
        this.usados = {};
        this.prog = R.nuevoProgreso(0);
        this.amb = { act: 0, luz: 0.35, ilum: 0, calib: 0, verde: 0, flash: 0, fiesta: false, hue: 0, oscuro: 0, sensor: 0, sensorObj: 0, burbujas: 0 };
        this.dedo = { x: -999, y: -999, on: false };
        this.crearFondo();
        this.crearSensor();
        this.crearModulos();
        this.crearEstaciones();
        this.ayudaG = this.add.graphics().setDepth(70);
        this.capaLuz = this.add.graphics().setDepth(18);
        this.velo = this.add.rectangle(0, 0, W, H, 0x0b1430, 0).setOrigin(0).setDepth(200);

        this.input.on("pointerdown", function (p) { self.bajar(p.worldX, p.worldY, p.id, false); });
        this.input.on("pointermove", function (p) { self.mover(p.worldX, p.worldY, p.id); });
        this.input.on("pointerup", function (p) { self.subir(p.worldX, p.worldY, p.id); });
        this.input.on("gameout", function () { if (self.puntero && !self.puntero.demo) self.subir(self.puntero.x, self.puntero.y, self.puntero.id); });

        if (espera) { var r = espera; espera = null; r(true); }
    };

    // ------------------------------------------------------------------ fondo del laboratorio (reacciona a todo)

    P.crearFondo = function () {
        var L = this.L, g = this.add.graphics().setDepth(0), i;
        // pared de noche con azulejos
        for (i = 0; i < 18; i++) {
            var t = i / 17;
            g.fillStyle(Phaser.Display.Color.GetColor(lerp(28, 52, t), lerp(42, 66, t), lerp(92, 128, t)), 1);
            g.fillRect(0, i * (L.piso / 18), W, L.piso / 18 + 1);
        }
        g.lineStyle(2, 0xffffff, 0.05);
        for (i = 0; i < W; i += 64) g.lineBetween(i, 0, i, L.piso);
        for (i = 0; i < L.piso; i += 64) g.lineBetween(0, i, W, i);
        // ventana redonda con cielo y nubes (las nubes se mueven en update)
        g.fillStyle(0x0b1430, 1); g.fillCircle(120, 150, 86);
        this.cielo = this.add.graphics().setDepth(1);
        this.marcoVentana = this.add.graphics().setDepth(2);
        this.marcoVentana.lineStyle(14, 0xadb5bd, 1); this.marcoVentana.strokeCircle(120, 150, 86);
        this.marcoVentana.lineStyle(6, 0x495057, 1); this.marcoVentana.lineBetween(34, 150, 206, 150); this.marcoVentana.lineBetween(120, 64, 120, 236);
        // estantes con matraces (burbujean más con la actividad)
        g.fillStyle(0x5c3d1e, 1); g.fillRoundedRect(20, 300, 150, 14, 4); g.fillRoundedRect(20, 430, 150, 14, 4);
        this.matraces = [
            { x: 52, y: 300, c: 0xf783ac }, { x: 98, y: 300, c: 0x69db7c }, { x: 142, y: 300, c: 0x74c0fc },
            { x: 60, y: 430, c: 0xffd43b }, { x: 120, y: 430, c: 0xb197fc }
        ];
        var mg = this.add.graphics().setDepth(2);
        this.matraces.forEach(function (m) {
            mg.fillStyle(m.c, 0.75); mg.fillTriangle(m.x - 20, m.y, m.x + 20, m.y, m.x, m.y - 34);
            mg.fillStyle(m.c, 0.75); mg.fillRect(m.x - 5, m.y - 60, 10, 30);
            mg.lineStyle(3, 0xffffff, 0.7); mg.strokeTriangle(m.x - 20, m.y, m.x + 20, m.y, m.x, m.y - 34); mg.strokeRect(m.x - 5, m.y - 60, 10, 28);
        });
        // piso de baldosas
        g.fillStyle(0x16213e, 1); g.fillRect(0, L.piso, W, H - L.piso);
        g.fillStyle(0x0f172e, 1); g.fillRect(0, L.piso - 10, W, 10);
        for (i = 0; i < 14; i++) { g.lineStyle(2, 0x2b3a67, 0.7); g.lineBetween(i * 100, L.piso, i * 100 - 80, H); }
        // tubos de luz del techo (se encienden al iluminar)
        this.tubos = this.add.graphics().setDepth(3);
        // motas de algodón que flotan por el laboratorio
        this.motas = [];
        for (i = 0; i < 26; i++) {
            var m = this.img("mota", Math.random() * 980, Math.random() * L.piso, 0.4 + Math.random() * 0.5).setDepth(4).setAlpha(0.25 + Math.random() * 0.3);
            this.motas.push({ im: m, vx: (Math.random() - 0.5) * 14, vy: -4 - Math.random() * 8, f: Math.random() * 6 });
        }
        this.burbujasFondo = [];
    };

    // ------------------------------------------------------------------ sensor (barra de exploración)

    P.crearSensor = function () {
        var s = this.L.sensor;
        this.sensorG = this.add.graphics().setDepth(30);
        this.sensorTxt = this.texto(s.x, s.y - 34, "SENSOR", 20, "#e7f5ff", "#1b2a4a").setDepth(31);
    };

    P.dibujarSensor = function () {
        var s = this.L.sensor, g = this.sensorG, a = this.amb, v = clamp(a.sensor, 0, 1);
        g.clear();
        g.fillStyle(0x0b1430, 0.85); g.fillRoundedRect(s.x - s.w / 2 - 8, s.y - s.h / 2 - 8, s.w + 16, s.h + 16, 22);
        g.lineStyle(4, 0x74c0fc, 0.9); g.strokeRoundedRect(s.x - s.w / 2 - 8, s.y - s.h / 2 - 8, s.w + 16, s.h + 16, 22);
        var col = a.calib > 0.05 ? 0xffd43b : v >= 1 ? 0x69db7c : hsv(0.55 + v * 0.35, 0.55, 1);
        if (v > 0.01) {
            g.fillStyle(col, 0.95); g.fillRoundedRect(s.x - s.w / 2, s.y - s.h / 2, Math.max(s.h, s.w * v), s.h, s.h / 2);
            g.fillStyle(0xffffff, 0.35); g.fillRoundedRect(s.x - s.w / 2 + 6, s.y - s.h / 2 + 4, Math.max(10, s.w * v - 12), 8, 4);
            // burbujitas dentro del tubo
            for (var i = 0; i < 6; i++) {
                var bx = s.x - s.w / 2 + ((this.t * 60 + i * 97) % (s.w * v));
                g.fillStyle(0xffffff, 0.5); g.fillCircle(bx, s.y + Math.sin(this.t * 4 + i) * 6, 3);
            }
        }
        for (var k = 1; k < 4; k++) { g.lineStyle(2, 0xffffff, 0.25); g.lineBetween(s.x - s.w / 2 + s.w * k / 4, s.y - s.h / 2, s.x - s.w / 2 + s.w * k / 4, s.y + s.h / 2); }
    };

    // ------------------------------------------------------------------ módulos clasificadores

    P.crearModulos = function () {
        var self = this;
        this.modulos = this.L.modulos.map(function (d) {
            var m = { clase: d.clase, d: d, cont: self.add.container(d.x, d.y).setDepth(22), on: false, hover: 0, sacude: 0, brillo: 0, verde: 0, amarillo: 0, minis: [], esc: 1 };
            m.halo = self.img("resplandor", 0, 0, 1.5).setBlendMode(Phaser.BlendModes.ADD).setTint(COL[d.clase].fondo).setAlpha(0);
            m.bg = self.add.graphics();
            m.ico = self.img(ICONO[d.clase], -d.w / 2 + 48, 0, 0.56);
            m.txt = self.texto(10, 2, NOMBRE[d.clase], 23, "#ffffff", hex(COL[d.clase].borde));
            m.cont.add([m.halo, m.bg, m.ico, m.txt]);
            self.dibujarModulo(m);
            return m;
        });
    };

    P.dibujarModulo = function (m) {
        var d = m.d, w = d.w, h = d.h, c = COL[m.clase], g = m.bg;
        g.clear();
        g.fillStyle(0x000000, 0.35); g.fillRoundedRect(-w / 2 + 4, -h / 2 + 7, w, h, 20);
        g.fillStyle(c.borde, 1); g.fillRoundedRect(-w / 2, -h / 2 + 5, w, h, 20);
        g.fillStyle(c.fondo, 1); g.fillRoundedRect(-w / 2, -h / 2, w, h - 4, 20);
        g.fillStyle(0xffffff, 0.18); g.fillRoundedRect(-w / 2 + 8, -h / 2 + 6, w - 16, 16, 8);
        g.lineStyle(4, 0xffffff, 0.9); g.strokeRoundedRect(-w / 2, -h / 2, w, h - 4, 20);
        // luz de estado (verde cuando el módulo ya recibió muestras)
        g.fillStyle(m.minis.length ? 0x69db7c : 0x1b2a4a, 1); g.fillCircle(w / 2 - 20, 0, 9);
        g.lineStyle(3, 0xffffff, 0.8); g.strokeCircle(w / 2 - 20, 0, 9);
        if (!m.on) {
            g.fillStyle(0x0b1430, 0.45); g.fillRoundedRect(-w / 2, -h / 2, w, h - 4, 20);
            g.fillStyle(0x0b1430, 0.9); g.fillCircle(w / 2 - 14, -h / 2 + 12, 17);
            g.lineStyle(4, 0xffffff, 0.95); g.beginPath(); g.arc(w / 2 - 14, -h / 2 + 8, 6, Math.PI, 0); g.strokePath();
            g.fillStyle(0xffffff, 0.95); g.fillRoundedRect(w / 2 - 23, -h / 2 + 8, 18, 13, 3);
        }
    };

    P.moduloEn = function (x, y) {
        for (var i = 0; i < this.modulos.length; i++) {
            var d = this.modulos[i].d;
            if (Math.abs(x - d.x) < d.w / 2 + 6 && Math.abs(y - d.y) < d.h / 2 + 5) return this.modulos[i];
        }
        return null;
    };
    P.modulo = function (clase) { return this.modulos.filter(function (m) { return m.clase === clase; })[0]; };

    P.encenderModulos = function (on) {
        var self = this;
        this.modulos.forEach(function (m, i) {
            if (on && !m.on) self.time.delayedCall(i * 90, function () { m.brillo = 1; m.esc = 1.08; });
            m.on = !!on;
            self.dibujarModulo(m);
        });
        if (on) sonar("cajonesListos");
    };

    P.colocarMinis = function (m) {
        var n = m.minis.length;
        m.minis.forEach(function (mi, i) { mi.x = m.d.x - 30 + (i - (n - 1) / 2) * 26; mi.y = m.d.y - m.d.h / 2 - 4; });
    };

    // ------------------------------------------------------------------ estaciones de cada reto

    P.crearEstaciones = function () {
        var L = this.L, self = this;
        // plataforma de nubes (comprimir)
        this.plat = this.add.container(0, 0).setDepth(10);
        var pg = this.add.graphics();
        pg.fillStyle(0x1b2a4a, 1); pg.fillEllipse(L.plataforma.x, L.plataforma.y + 26, 300, 60);
        pg.fillStyle(0x4dabf7, 1); pg.fillEllipse(L.plataforma.x, L.plataforma.y + 12, 300, 60);
        pg.fillStyle(0xd0ebff, 1); pg.fillEllipse(L.plataforma.x, L.plataforma.y, 280, 50);
        [[-110, 0], [-60, -10], [0, -14], [60, -10], [110, 0]].forEach(function (c) { pg.fillStyle(0xffffff, 0.9); pg.fillCircle(L.plataforma.x + c[0], L.plataforma.y + c[1], 26); });
        this.platAnillo = this.add.graphics();
        this.platHalo = this.img("resplandor", L.plataforma.x, L.plataforma.y - 40, 2).setBlendMode(Phaser.BlendModes.ADD).setTint(0x74c0fc).setAlpha(0.2);
        this.manometro = this.add.graphics();
        this.plat.add([this.platHalo, pg, this.platAnillo, this.manometro]);

        // pila de agua y vaso medidor (esponja)
        this.esp = this.add.container(0, 0).setDepth(10);
        this.aguaG = this.add.graphics();
        this.vasoAgua = this.add.graphics();
        this.vasoIm = this.img("vaso", L.vaso.x, L.vaso.y, 0.9);
        this.soporteG = this.add.graphics();
        // bandeja flotante de nubes donde espera la muestra
        this.soporteG.fillStyle(0x1b2a4a, 1); this.soporteG.fillEllipse(L.soporte.x, L.soporte.y + 104, 200, 40);
        this.soporteG.fillStyle(0x74c0fc, 1); this.soporteG.fillEllipse(L.soporte.x, L.soporte.y + 96, 200, 36);
        [[-70, 90], [-25, 84], [25, 84], [70, 90]].forEach(function (c) { self.soporteG.fillStyle(0xffffff, 0.9); self.soporteG.fillCircle(L.soporte.x + c[0], L.soporte.y + c[1], 16); });
        this.etqAgua = this.texto((L.agua.x0 + L.agua.x1) / 2, L.agua.fondo + 34, "AGUA", 22, "#d0ebff", "#1864ab");
        this.etqVaso = this.texto(L.vaso.x, L.vaso.y + 112, "VASO MEDIDOR", 20, "#d0ebff", "#1864ab");
        this.esp.add([this.soporteG, this.aguaG, this.vasoAgua, this.vasoIm, this.etqAgua, this.etqVaso]);

        // pista de superficies (superficie)
        this.sup = this.add.container(0, 0).setDepth(10);
        var p = L.pista;
        this.pistaBase = this.add.graphics();
        this.pistaTex = this.add.tileSprite((p.x0 + p.x1) / 2, p.y, p.x1 - p.x0, p.alto, "rel-suave");
        this.pistaMarcas = this.add.graphics();
        this.pedestalG = this.add.graphics();
        this.pedestalG.fillStyle(0x1b2a4a, 1); this.pedestalG.fillRoundedRect(L.pedestal.x - 80, L.pedestal.y + 70, 160, 22, 10);
        this.pedestalG.fillStyle(0x74c0fc, 1); this.pedestalG.fillRoundedRect(L.pedestal.x - 70, L.pedestal.y + 62, 140, 14, 7);
        this.etqPista = this.texto((p.x0 + p.x1) / 2 + 90, p.y - p.alto / 2 - 30, "", 22, "#ffffff", "#1b2a4a");
        this.discoIm = this.img("disco", p.x0 + 60, p.y - 8, 0.75);
        this.invitaG = this.add.graphics();
        this.invitaTxt = this.texto(p.x0 + 60, p.y - p.alto / 2 - 50, "¡TÓCALO!", 26, "#ffd43b", "#1b2a4a");
        this.lecturaTxt = this.texto(0, 0, "", 30, "#ffffff", "#1864ab").setVisible(false);
        this.sup.add([this.pistaBase, this.pistaTex, this.pistaMarcas, this.pedestalG, this.etqPista, this.invitaG, this.invitaTxt, this.discoIm, this.lecturaTxt]);
        for (var nr = 1; nr <= 5; nr++) this.sup.add(this.texto(lerp(p.x0 + 110, p.x1 - 20, nr / 5), p.y + p.alto / 2 + 40, String(nr), 20, "#ffffff", "#1b2a4a"));
        this.discoT = { x: p.x0 + 60, v: 0, a: 0, agarrado: false, tray: 0, marcas: [], volviendo: false };

        // cámara oscura del escáner (escaner)
        var c = L.camara;
        this.esc = this.add.container(0, 0).setDepth(10);
        this.camaraG = this.add.graphics();
        this.camaraG.fillStyle(0x0b1430, 1); this.camaraG.fillRoundedRect(c.x0 - 14, c.y0 - 14, c.x1 - c.x0 + 28, c.y1 - c.y0 + 28, 26);
        this.camaraG.lineStyle(8, 0x74c0fc, 0.9); this.camaraG.strokeRoundedRect(c.x0 - 14, c.y0 - 14, c.x1 - c.x0 + 28, c.y1 - c.y0 + 28, 26);
        this.camaraG.fillStyle(0x1e2b52, 1); this.camaraG.fillRoundedRect(c.x0, c.y0, c.x1 - c.x0, c.y1 - c.y0, 18);
        this.relieveIm = this.add.tileSprite((c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2, c.x1 - c.x0, c.y1 - c.y0, "rel-suave").setAlpha(0.35);
        this.esc.add([this.camaraG, this.relieveIm]);
        var ow = c.x1 - c.x0, oh = c.y1 - c.y0;
        this.oscTex = this.textures.exists("oscuridad") ? this.textures.get("oscuridad") : this.textures.createCanvas("oscuridad", ow, oh);
        this.oscIm = this.add.image(c.x0, c.y0, "oscuridad").setOrigin(0).setDepth(14);
        this.haz = this.add.graphics().setDepth(15);
        this.linternaIm = this.img("linterna", (c.x0 + c.x1) / 2, c.y1 + 50, 0.5).setDepth(16);
        this.linT = { x: (c.x0 + c.x1) / 2, y: c.y1 - 60, on: false };

        this.mostrarEstacion("ninguna");
        void self;
    };

    P.mostrarEstacion = function (mec) {
        this.plat.setVisible(mec === "comprimir");
        this.esp.setVisible(mec === "esponja");
        this.sup.setVisible(mec === "superficie");
        var e = mec === "escaner";
        this.esc.setVisible(e); this.oscIm.setVisible(e); this.haz.setVisible(e); this.linternaIm.setVisible(e);
    };

    // ------------------------------------------------------------------ muestras

    P.crearObjeto = function (id, op) {
        op = op || {};
        var c = cfgObj(id), key = "obj-" + (c.dibujo || id);
        var o = {
            id: id, uid: id + "-" + Math.random().toString(36).slice(2, 7), clase: c.clase, nombre: c.nombre, especial: c.especial,
            demo: !!op.demo, x: 0, y: 0, s: 0.9, comp: 0, presion: 0, flota: 0, agua: 0, mojado: false, tAgua: 0, tExprime: 0,
            estado: "nuevo", fis: R.fisica(c.clase), giro: 0, brillo: 0, sacude: 0
        };
        o.sombra = this.img("sombraSuelo", 0, 0, 0.9).setDepth(11).setAlpha(0.5);
        o.im = this.img(key, 0, 0, 1).setDepth(12);
        o.key = key;
        this.objs.push(o);
        return o;
    };

    P.destruirObjeto = function (o) {
        if (!o) return;
        o.im.destroy(); o.sombra.destroy();
        var i = this.objs.indexOf(o);
        if (i >= 0) this.objs.splice(i, 1);
        if (this.actual === o) this.actual = null;
    };

    P.radioObj = function (o) { return 105 * o.s; };
    P.toca = function (o, x, y, extra) { return !!o && dist(x, y, o.x, o.y) < this.radioObj(o) + (extra || 20); };

    /** Deja lista la estación con la muestra `o` (textura de la pista, relieve de la cámara, oscuridad). */
    P.prepararMuestra = function (o) {
        var mec = mecanica(), L = this.L;
        this.sensorTxt.setText("SENSOR");
        this.lecturaTxt.setVisible(false);
        o.comp = 0; o.presion = 0; o.agua = 0; o.mojado = false; o.tAgua = 0; o.tExprime = 0; o.frot = 0;
        if (mec === "comprimir") { o.x = L.flota.x; o.y = L.flota.y; o.s = 0.95; }
        else if (mec === "esponja") { o.x = L.soporte.x; o.y = L.soporte.y; o.s = 0.72; o.home = { x: L.soporte.x, y: L.soporte.y }; this.nivelVaso = 0; }
        else if (mec === "superficie") {
            o.x = L.pedestal.x; o.y = L.pedestal.y; o.s = 0.55;
            // color neutro: el color de la pista nunca dice cuál es el módulo correcto
            this.pistaTex.setTexture("rel-" + o.clase).setTint(0x6b4a2b).setAlpha(0.9);
            this.etqPista.setText("PISTA DE: " + (o.nombre || "").toUpperCase());
            this.discoT.x = L.pista.x0 + 60; this.discoT.v = 0; this.discoT.marcas = []; this.discoT.agarrado = false; this.discoT.volviendo = false; this.discoT.pendiente = false;
            this.dibujarPista(o);
        } else if (mec === "escaner") {
            var c = L.camara;
            o.x = (c.x0 + c.x1) / 2; o.y = (c.y0 + c.y1) / 2 + 10; o.s = 1.35;
            this.relieveIm.setTexture("rel-" + o.clase).setAlpha(0.2 + o.fis.relieve * 0.55);
            this.oscurecer();
            this.celdas = []; this.revelado = 0;
            var r = this.radioObj(o);
            for (var gx = -r; gx <= r; gx += 22) for (var gy = -r; gy <= r; gy += 22) if (gx * gx + gy * gy <= r * r * 0.8) this.celdas.push({ x: o.x + gx, y: o.y + gy, v: false });
        }
        o.im.setPosition(o.x, o.y);
    };

    P.dibujarPista = function (o) {
        var p = this.L.pista, g = this.pistaBase;
        g.clear();
        g.fillStyle(0x0b1430, 1); g.fillRoundedRect(p.x0 - 14, p.y - p.alto / 2 - 10, p.x1 - p.x0 + 28, p.alto + 30, 24);
        g.fillStyle(0x5c3d1e, 1); g.fillRoundedRect(p.x0 - 6, p.y - p.alto / 2 - 4, p.x1 - p.x0 + 12, p.alto + 14, 20);
        g.fillStyle(0xf1e3c8, 1); g.fillRoundedRect(p.x0, p.y - p.alto / 2, p.x1 - p.x0, p.alto, 16);
        // casilla de salida
        g.fillStyle(0x69db7c, 0.5); g.fillRoundedRect(p.x0 + 6, p.y - p.alto / 2 + 6, 100, p.alto - 12, 12);
        // tope del final
        g.fillStyle(0xfa5252, 1); g.fillRoundedRect(p.x1 - 6, p.y - p.alto / 2 - 16, 18, p.alto + 32, 8);
        var m = this.pistaMarcas;
        m.clear();
        // regla numerada debajo de la pista
        for (var i = 1; i <= 5; i++) {
            var x = lerp(p.x0 + 110, p.x1 - 20, i / 5);
            m.lineStyle(4, 0xffffff, 0.8); m.lineBetween(x, p.y + p.alto / 2 + 8, x, p.y + p.alto / 2 + 24);
        }
    };

    P.oscurecer = function () {
        var cv = this.oscTex.getSourceImage(), g = cv.getContext("2d");
        g.globalCompositeOperation = "source-over";
        g.clearRect(0, 0, cv.width, cv.height);
        g.fillStyle = "rgba(5,10,28,0.97)"; g.fillRect(0, 0, cv.width, cv.height);
        // signos de interrogación tenues para que se entienda que hay algo escondido
        g.fillStyle = "rgba(116,192,252,0.18)"; g.font = "bold 90px Arial"; g.textAlign = "center";
        g.fillText("?", cv.width / 2, cv.height / 2 + 30);
        this.oscTex.refresh();
        this.oscIm.setAlpha(1);
    };

    /** La luz borra la oscuridad (agujero con borde suave) y marca las celdas de la muestra que ya se vieron. */
    P.alumbrar = function (x, y) {
        var c = this.L.camara, cv = this.oscTex.getSourceImage(), g = cv.getContext("2d"), r = 62;
        var lx = x - c.x0, ly = y - c.y0;
        g.globalCompositeOperation = "destination-out";
        var gr = g.createRadialGradient(lx, ly, r * 0.3, lx, ly, r);
        gr.addColorStop(0, "rgba(0,0,0,0.9)"); gr.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = gr; g.beginPath(); g.arc(lx, ly, r, 0, Math.PI * 2); g.fill();
        g.globalCompositeOperation = "source-over";
        this.oscTex.refresh();
        var nuevas = 0;
        (this.celdas || []).forEach(function (k) { if (!k.v && dist(k.x, k.y, x, y) < r * 0.8) { k.v = true; nuevas++; } });
        var tot = (this.celdas || []).length || 1;
        this.revelado = (this.celdas || []).filter(function (k) { return k.v; }).length / tot;
        return nuevas / tot;
    };

    // ------------------------------------------------------------------ partículas

    P.chispas = function (x, y, key, tintes, n, o) {
        o = o || {};
        if (this.parts.length > 260) return;
        for (var i = 0; i < n; i++) {
            var im = this.img(key, x + (Math.random() - 0.5) * (o.disp || 10), y + (Math.random() - 0.5) * (o.disp || 10), (o.s || 0.6) * (0.7 + Math.random() * 0.6));
            im.setDepth(o.depth || 60).setTint(tintes[Math.floor(Math.random() * tintes.length)]);
            if (o.add) im.setBlendMode(Phaser.BlendModes.ADD);
            var a = o.ang != null ? o.ang + (Math.random() - 0.5) * (o.abre || 1) : Math.random() * Math.PI * 2;
            var v = (o.vel || 80) * (0.5 + Math.random() * 0.8);
            this.parts.push({ im: im, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.sube || 0), g: o.grav || 0, vida: (o.vida || 1) * (0.7 + Math.random() * 0.5), t: 0, giro: (Math.random() - 0.5) * (o.giro || 0) });
        }
    };
    P.particulasDe = function (clase, x, y, n, o) {
        var p = PARTI[clase] || PARTI.liso;
        this.chispas(x, y, p.key, p.tintes, n, o || { vel: 120, vida: 0.9, s: 0.5, grav: clase === "suave" || clase === "esponjoso" ? -40 : 260, giro: 4 });
    };
    P.confeti = function (x, y, n) {
        this.chispas(x, y, "papelito", [0xff6b6b, 0xffd43b, 0x51cf66, 0x339af0, 0xcc5de8, 0xff922b, 0xf783ac], n || 40, { vel: 440, ang: -Math.PI / 2, abre: 2.4, grav: 540, vida: 2.2, s: 1.1, giro: 9, disp: 30, depth: 90 });
    };
    P.estrellas = function (x, y, n, tintes) {
        this.chispas(x, y, "estrella", tintes || [0xffd43b, 0xfff3bf, 0xffe066], n || 10, { vel: 220, vida: 1.1, s: 0.7, giro: 5, grav: 120, depth: 90 });
    };
    P.onda = function (x, y, color, s) {
        var im = this.img("aro", x, y, s || 0.6).setDepth(61).setTint(color || 0xffffff).setBlendMode(Phaser.BlendModes.ADD);
        this.tw({ targets: im, scaleX: im.scaleX * 4, scaleY: im.scaleY * 4, alpha: 0, duration: 700, ease: "Cubic.Out", onComplete: function () { im.destroy(); } });
    };

    // ------------------------------------------------------------------ estados y entrada

    P.puede = function (accion) { return R.puede(this.estado, accion); };
    P.cambiarEstado = function (n) { if (R.esEstado(n)) this.estado = n; };

    P.bajar = function (x, y, id, demo) {
        if (!demo && (!this.entradaOn || this.demoActiva)) return;
        this.tQuieto = 0;
        this.dedo = { x: x, y: y, on: true };
        var o = this.actual, mec = mecanica(), L = this.L;
        var m = this.moduloEn(x, y);
        if (m && !demo) {
            if (this.puede("elegir") && o) { this.elegir(m, o); return; }
            if (this.puede("avisar")) { this.avisar(m); return; }
            return;
        }
        if (!o || !(this.puede("comprimir") || demo)) return;
        var pt = { id: id, x: x, y: y, x0: x, y0: y, demo: !!demo, modo: null, t0: this.t };
        if (mec === "comprimir" && this.toca(o, x, y)) { pt.modo = "comprimir"; o.presion = 1; this.alApretar(o); }
        else if (mec === "esponja" && this.toca(o, x, y)) {
            pt.modo = this.sobreVaso(o) && o.mojado ? "exprimir" : "arrastrar";
            pt.dx = o.x - x; pt.dy = o.y - y;
            if (pt.modo === "exprimir") o.presion = 1; else sonar("agarrar");
        } else if (mec === "superficie") {
            var p = L.pista;
            var libre = Math.abs(this.discoT.v) < 1 && !this.discoT.volviendo;
            if (x > p.x0 - 20 && x < p.x1 + 20 && Math.abs(y - p.y) < p.alto / 2 + 40) {
                pt.modo = "disco";
                if (libre) { this.discoT.agarrado = true; sonar("agarrar"); }
                else if (!demo) this.discoT.pendiente = true;
            } else if (this.toca(o, x, y)) { pt.modo = "tocarMuestra"; this.particulasDe(o.clase, x, y, 4); sonar("toque"); }
        } else if (mec === "escaner") {
            var c = L.camara;
            if (x > c.x0 && x < c.x1 && y > c.y0 && y < c.y1 + 80) { pt.modo = "linterna"; this.linT.on = true; this.moverLuz(x, Math.min(y, c.y1 - 10)); sonar("clic"); }
        }
        if (!pt.modo) { emitir("toqueVacio", {}); return; }
        this.puntero = pt;
    };

    P.mover = function (x, y, id) {
        this.dedo.x = x; this.dedo.y = y;
        var pt = this.puntero;
        if (!pt || pt.id !== id) {
            var m = this.moduloEn(x, y);
            this.modulos.forEach(function (k) { k.hover = k === m && k.on ? 1 : 0; });
            return;
        }
        this.tQuieto = 0;
        var o = this.actual, dx = x - pt.x, dy = y - pt.y, d = Math.sqrt(dx * dx + dy * dy), L = this.L;
        pt.x = x; pt.y = y;
        if (!o) return;
        if (pt.modo === "comprimir") {
            // pasar el dedo encima también cuenta: suelta motas por donde pasa
            if (!this.toca(o, x, y, 40)) { o.presion = 0; return; }
            o.presion = 1;
            if (d > 6 && Math.random() < 0.5) this.particulasDe(o.clase, x, y, 1);
        } else if (pt.modo === "exprimir") {
            if (dist(x, y, pt.x0, pt.y0) > 50) { pt.modo = "arrastrar"; o.presion = 0; pt.dx = o.x - x; pt.dy = o.y - y; }
        } else if (pt.modo === "arrastrar") {
            o.x = clamp(x + pt.dx, 120, 960); o.y = clamp(y + pt.dy, 140, L.agua.fondo - 40);
        } else if (pt.modo === "linterna") {
            this.moverLuz(x, Math.min(y, L.camara.y1 - 10));
        }
    };

    P.subir = function (x, y, id) {
        var pt = this.puntero;
        this.dedo.on = false;
        if (!pt || (id != null && pt.id !== id && !(pt.demo && id === "demo"))) return;
        this.puntero = null;
        var o = this.actual;
        if (o) o.presion = 0;
        if (!o) return;
        if (pt.modo === "arrastrar") {
            sonar("soltar");
            if (this.sobreVaso(o) && o.mojado) this.ponerSobreVaso(o);
        } else if (pt.modo === "disco" && this.discoT.agarrado) this.lanzarDisco(o);
        else if (pt.modo === "linterna") this.linT.on = false;
    };

    // ------------------------------------------------------------------ exploración: comprimir

    P.alApretar = function (o) {
        var f = o.fis;
        sonar(SONIDO[o.clase] || "toque", f.hundir);
        if (o.clase === "suave" || o.clase === "esponjoso") { sonar("puffFluff", f.hundir + 0.3); this.particulasDe(o.clase, o.x, o.y - 30, 8, { vel: 140, vida: 1.3, s: 0.6, grav: -50, giro: 3, disp: 80 }); }
        else this.particulasDe(o.clase, o.x, o.y, 5);
        this.amb.act = Math.min(1, this.amb.act + 0.4);
    };

    P.actualizarComprimir = function (o, dt) {
        var f = o.fis, objetivo = o.presion ? f.hundir : 0;
        var vel = o.presion ? 5 : f.rebote;
        var antes = o.comp;
        o.comp = lerp(o.comp, objetivo, 1 - Math.exp(-dt * vel));
        if (!o.presion && antes > 0.15 && o.comp < 0.1 && (o.clase === "suave" || o.clase === "esponjoso")) {
            // vuelve a su forma soltando chispitas de nube
            sonar("boing");
            this.particulasDe(o.clase, o.x, o.y - 40, 4, { vel: 90, vida: 1, s: 0.45, grav: -30, giro: 2, disp: 60 });
        }
        if (o.presion && this.puntero && (this.estado === "exploracion" || this.demoActiva)) {
            this.explorar(o, dt);
            if (Math.random() < dt * (o.clase === "suave" ? 9 : 4)) this.particulasDe(o.clase, o.x + (Math.random() - 0.5) * 140, o.y - 20, 1);
            if (o.clase === "suave" && Math.random() < dt * 2.5) sonar("puffFluff", o.comp + 0.3);
            this.amb.act = Math.min(1, this.amb.act + dt * 0.8);
        }
        o.flota += dt;
        var bob = Math.sin(o.flota * 2) * 10 * (1 - o.comp);
        var sx = o.s * (1 + o.comp * 0.45), sy = o.s * (1 - o.comp);
        o.im.setScale(sx / kz(o.key), sy / kz(o.key));
        o.im.setPosition(o.x, o.y + bob + o.comp * 105 * o.s);
        o.sombra.setPosition(o.x, this.L.plataforma.y - 4).setScale((0.9 + o.comp * 0.4) / kz("sombraSuelo"), 0.9 / kz("sombraSuelo")).setAlpha(0.35 + o.comp * 0.3);
    };

    P.dibujarPlataforma = function (dt) {
        var L = this.L, g = this.platAnillo, o = this.actual, c = o ? o.comp : 0;
        g.clear();
        var r = 120 + Math.sin(this.t * 3) * 6 + c * 30;
        g.lineStyle(4, 0x74c0fc, 0.4 + c); g.strokeEllipse(L.plataforma.x, L.plataforma.y, r * 2, r * 0.42);
        this.platHalo.setAlpha(0.18 + c * 0.6 + this.amb.ilum * 0.4);
        // manómetro de hundimiento (a la izquierda): la columna baja cuanto más se hunde
        var m = this.manometro, x = 300, y0 = 250, y1 = 520;
        m.clear();
        m.fillStyle(0x0b1430, 0.9); m.fillRoundedRect(x - 26, y0 - 16, 52, y1 - y0 + 32, 22);
        m.lineStyle(4, 0x74c0fc, 0.9); m.strokeRoundedRect(x - 26, y0 - 16, 52, y1 - y0 + 32, 22);
        var h = (y1 - y0) * clamp(c / 0.65, 0, 1);
        m.fillStyle(hsv(0.58 - c * 0.5, 0.5, 1), 1); m.fillRoundedRect(x - 14, y0, 28, Math.max(8, h), 12);
        for (var i = 0; i <= 4; i++) { m.lineStyle(3, 0xffffff, 0.5); m.lineBetween(x + 16, y0 + i * (y1 - y0) / 4, x + 26, y0 + i * (y1 - y0) / 4); }
        void dt;
    };

    // ------------------------------------------------------------------ exploración: esponja (mojar y exprimir)

    P.enAgua = function (o) { var a = this.L.agua; return o.x > a.x0 + 20 && o.x < a.x1 - 20 && o.y > a.sup - 10; };
    P.sobreVaso = function (o) { var v = this.L.vaso; return Math.abs(o.x - v.x) < 130 && o.y < v.y - 20 && o.y > v.y - 330; };
    P.ponerSobreVaso = function (o) {
        var v = this.L.vaso;
        this.tw({ targets: o, x: v.x, y: v.y - 190, duration: 300, ease: "Back.Out" });
        sonar("tac");
    };

    P.actualizarEsponja = function (o, dt) {
        var L = this.L, f = o.fis, mover = this.puntero && this.puntero.modo === "arrastrar";
        // dentro del agua: absorbe y salen burbujas
        if (this.enAgua(o)) {
            if (!o.dentro) { o.dentro = true; sonar("chapoteo"); this.chispas(o.x, L.agua.sup, "gota", [0x74c0fc, 0xd0ebff], 10, { vel: 220, ang: -Math.PI / 2, abre: 1.6, grav: 600, vida: 0.8, s: 0.5 }); this.ola = 1; }
            o.tAgua += dt;
            o.agua = Math.min(f.absorbe, o.agua + dt * 0.7 * Math.max(0.15, f.absorbe));
            if (Math.random() < dt * (2 + f.absorbe * 10)) { this.chispas(o.x + (Math.random() - 0.5) * 80, o.y, "pompa", [0xd0ebff, 0xffffff], 1, { vel: 30, ang: -Math.PI / 2, abre: 0.5, grav: -160, vida: 0.9, s: 0.35 }); sonar("burbuja"); }
            if (!o.mojado && o.tAgua > 1.2) {
                o.mojado = true;
                this.explorar(o, 0.5, true);
                sonar(f.absorbe > 0.3 ? "chapoteo" : "fiu");
                if (!o.demo) emitir("mojado", info(o, { absorbe: f.absorbe }));
                this.amb.act = 1;
            }
        } else if (o.dentro) {
            o.dentro = false;
            // al salir: lo liso escurre todo; lo absorbente gotea un poquito
            this.chispas(o.x, o.y + 40, "gota", [0x74c0fc], f.absorbe < 0.1 ? 8 : 3, { vel: 40, ang: Math.PI / 2, abre: 0.6, grav: 700, vida: 0.7, s: 0.4 });
        }
        // exprimir sobre el vaso: suelta agua según la cualidad
        if (o.presion && this.sobreVaso(o) && o.mojado) {
            o.comp = lerp(o.comp, f.hundir * 0.8 + 0.05, 1 - Math.exp(-dt * 6));
            o.tExprime += dt;
            var sale = Math.min(o.agua, dt * 0.8 * f.suelta);
            o.agua -= sale;
            this.nivelVaso = Math.min(1, (this.nivelVaso || 0) + sale * 0.9);
            if (sale > 0 && Math.random() < dt * 16) { this.chispas(o.x + (Math.random() - 0.5) * 70, o.y + 60, "gota", [0x4dabf7, 0xa5d8ff], 1, { vel: 60, ang: Math.PI / 2, abre: 0.3, grav: 900, vida: 0.45, s: 0.45 }); sonar("gota"); }
            if (Math.random() < dt * 3) sonar("exprimir");
            this.explorar(o, dt * 0.5, true);
        } else o.comp = lerp(o.comp, 0, 1 - Math.exp(-dt * f.rebote));
        // se hincha con el agua y se tiñe de azul
        var hin = 1 + o.agua * 0.12;
        o.im.setScale(o.s * hin * (1 + o.comp * 0.3) / kz(o.key), o.s * hin * (1 - o.comp) / kz(o.key));
        o.im.setPosition(o.x, o.y + o.comp * 60 * o.s);
        var tinte = Phaser.Display.Color.GetColor(lerp(255, 150, o.agua), lerp(255, 200, o.agua), 255);
        o.im.setTint(tinte);
        o.sombra.setVisible(false);
        void mover;
    };

    P.dibujarAgua = function (dt) {
        var a = this.L.agua, g = this.aguaG, t = this.t, o = this.actual;
        this.ola = Math.max(0, (this.ola || 0) - dt * 0.8);
        g.clear();
        g.fillStyle(0x0b1430, 1); g.fillRoundedRect(a.x0 - 16, a.sup - 40, a.x1 - a.x0 + 32, a.fondo - a.sup + 56, 24);
        g.lineStyle(6, 0x74c0fc, 1); g.strokeRoundedRect(a.x0 - 16, a.sup - 40, a.x1 - a.x0 + 32, a.fondo - a.sup + 56, 24);
        g.fillStyle(0x339af0, 0.85);
        g.beginPath(); g.moveTo(a.x0, a.fondo);
        for (var x = a.x0; x <= a.x1; x += 10) {
            var amp = 4 + this.ola * 14 + (o && o.dentro ? 4 : 0);
            g.lineTo(x, a.sup + Math.sin(x * 0.05 + t * 3) * amp);
        }
        g.lineTo(a.x1, a.fondo); g.closePath(); g.fillPath();
        g.fillStyle(0xffffff, 0.25); g.fillRect(a.x0 + 10, a.sup + 10, a.x1 - a.x0 - 20, 6);
        // agua del vaso medidor
        var v = this.L.vaso, vg = this.vasoAgua, nv = clamp(this.nivelVaso || 0, 0, 1);
        vg.clear();
        if (nv > 0.005) {
            var alto = 168 * nv, yb = v.y + 88;
            vg.fillStyle(0x4dabf7, 0.8); vg.fillRect(v.x - 58, yb - alto, 116, alto);
            vg.fillStyle(0xffffff, 0.4); vg.fillRect(v.x - 58, yb - alto, 116, 5);
        }
    };

    // ------------------------------------------------------------------ exploración: superficie (resistencia al deslizamiento)

    /** El disco sale siempre con la misma fuerza: lo que cambia cuánto resbala es solo el material de la pista. */
    P.lanzarDisco = function (o) {
        var d = this.discoT, p = this.L.pista, v0 = 720;
        var largo = (p.x1 - 40) - (p.x0 + 60);
        var dist0 = Math.max(0.08, o.fis.desliza) * largo;
        d.agarrado = false; d.pendiente = false;
        this.lecturaTxt.setVisible(false);
        d.v = v0; d.a = v0 * v0 / (2 * dist0); d.tray = 0;
        this.amb.act = 1;
        sonar("swoosh");
    };

    /** Letrero grande sobre la banderita: hasta qué número de la regla llegó. */
    P.mostrarLectura = function (x) {
        var p = this.L.pista, ini = p.x0 + 110, fin = p.x1 - 20;
        var n = Math.round((x - ini) / (fin - ini) * 5);
        var t = x >= p.x1 - 45 ? "¡HASTA EL FINAL!" : n < 1 ? "¡CASI NO AVANZÓ!" : "¡HASTA EL " + Math.min(5, n) + "!";
        var lt = this.lecturaTxt;
        lt.setText(t).setPosition(clamp(x, p.x0 + 120, p.x1 - 110), p.y - p.alto / 2 - 70).setVisible(true).setScale(0.2);
        this.tw({ targets: lt, scaleX: 1, scaleY: 1, duration: 350, ease: "Back.Out" });
    };

    P.actualizarSuperficie = function (o, dt) {
        var d = this.discoT, p = this.L.pista, f = o.fis, self = this;
        if (!d.agarrado && Math.abs(d.v) > 1) {
            var antes = d.x;
            d.x += d.v * dt;
            var fr = d.a * dt;
            d.v = Math.abs(d.v) <= fr ? 0 : d.v - Math.sign(d.v) * fr;
            // en lo liso llega hasta el tope rojo y ahí se queda (sin rebotar)
            if (d.x >= p.x1 - 40) { d.x = p.x1 - 40; d.v = 0; sonar("tac"); this.onda(d.x + 30, p.y, 0xffffff, 0.5); }
            if (d.x < p.x0 + 60) { d.x = p.x0 + 60; d.v = 0; }
            d.tray += Math.abs(d.x - antes);
            if (Math.random() < dt * 12) this.particulasDe(o.clase, d.x - Math.sign(d.v) * 40, p.y + 20, 1);
            sonar("deslizar", Math.min(1, Math.abs(d.v) / 1000));
            if (d.v === 0) {
                // se detuvo: banderita donde llegó, cuenta como un empujón y el disco vuelve a la salida
                d.marcas.push(d.x);
                if (f.mu > 4) sonar("frenar");
                this.onda(d.x, p.y, 0xffffff, 0.4);
                this.explorar(o, 1, true);
                if (!o.demo) emitir("disco", info(o, { distancia: d.tray }));
                this.mostrarLectura(d.x);
                d.volviendo = true;
                setTimeout(function () {
                    self.tw({ targets: d, x: p.x0 + 60, duration: 450, ease: "Sine.InOut" }).then(function () {
                        d.volviendo = false;
                        self.lecturaTxt.setVisible(false);
                        // si el niño tocó mientras volvía, sale solo
                        if (d.pendiente && self.actual === o && self.estado === "exploracion") self.lanzarDisco(o);
                        d.pendiente = false;
                    });
                }, 1300);
            }
        }
        this.discoIm.setPosition(d.x, p.y - 8 + (d.agarrado ? 6 : 0));
        var n = Math.min(2, d.marcas.length);
        this.sensorTxt.setText("EMPUJONES: " + n + " / 2");
        this.discoIm.rotation = Math.abs(d.v) > 1 ? Math.sin(this.t * 30) * Math.min(0.12, f.mu * 0.015) : 0;
        var bob = Math.sin(this.t * 2) * 5;
        o.im.setScale(o.s / kz(o.key)).setPosition(o.x, o.y + bob).clearTint();
        o.sombra.setVisible(false);
        // banderitas de cada empujón
        this.dibujarPista(o);
        var m = this.pistaMarcas;
        d.marcas.forEach(function (x, i) {
            m.lineStyle(4, 0xffffff, 1); m.lineBetween(x, p.y - p.alto / 2 - 30, x, p.y - p.alto / 2 + 4);
            m.fillStyle(i ? 0x4dabf7 : 0xffd43b, 1); m.fillTriangle(x, p.y - p.alto / 2 - 30, x + 26, p.y - p.alto / 2 - 22, x, p.y - p.alto / 2 - 14);
        });
        // invitación a tocar el disco mientras espera
        var g = this.invitaG, esperando = (this.estado === "exploracion" || this.demoActiva) && Math.abs(d.v) < 1 && !d.volviendo && !d.agarrado && !(o.ex && o.ex.completo);
        g.clear();
        this.invitaTxt.setVisible(esperando);
        if (esperando) {
            var k = Math.sin(this.t * 6);
            this.invitaTxt.setPosition(d.x, p.y - p.alto / 2 - 56 + k * 4);
            g.lineStyle(5, 0xffd43b, 0.9); g.strokeCircle(d.x, p.y - 8, 50 + k * 6);
            g.fillStyle(0xffd43b, 0.9); g.fillTriangle(d.x + 70 + k * 8, p.y - 24, d.x + 70 + k * 8, p.y + 8, d.x + 100 + k * 8, p.y - 8);
        }
    };

    // ------------------------------------------------------------------ exploración: escáner (linterna)

    P.moverLuz = function (x, y) {
        var c = this.L.camara;
        this.linT.x = clamp(x, c.x0 + 20, c.x1 - 20); this.linT.y = clamp(y, c.y0 + 20, c.y1 - 20);
        var o = this.actual;
        var nuevo = this.alumbrar(this.linT.x, this.linT.y);
        if (o && (this.estado === "exploracion" || this.demoActiva)) {
            if (nuevo > 0) { this.explorar(o, nuevo, true); sonar("revelar"); if (Math.random() < 0.3) this.particulasDe(o.clase, this.linT.x, this.linT.y, 1); }
        }
        sonar("zumbido");
    };

    P.actualizarEscaner = function (o, dt) {
        var c = this.L.camara, l = this.linT, g = this.haz;
        o.im.setScale(o.s / kz(o.key)).setPosition(o.x, o.y + Math.sin(this.t * 1.5) * 4).clearTint();
        o.sombra.setVisible(false);
        this.relieveIm.tilePositionX += dt * 4;
        // la linterna sube desde abajo hasta el dedo, con su cono de luz
        var lx = l.on ? l.x : (c.x0 + c.x1) / 2, ly = c.y1 + 50;
        this.linternaIm.setPosition(lerp(this.linternaIm.x, lx, 1 - Math.exp(-dt * 10)), ly);
        this.linternaIm.rotation = Math.atan2(l.x - this.linternaIm.x, -(ly - l.y)) * (l.on ? 1 : 0);
        g.clear();
        if (l.on) {
            g.fillStyle(0xfff9db, 0.16); g.fillTriangle(this.linternaIm.x - 12, ly - 44, this.linternaIm.x + 12, ly - 44, l.x - 66, l.y);
            g.fillTriangle(this.linternaIm.x + 12, ly - 44, l.x + 66, l.y, l.x - 66, l.y);
            g.lineStyle(4, 0xfff3bf, 0.8); g.strokeCircle(l.x, l.y, 64 + Math.sin(this.t * 10) * 3);
            if (Math.random() < dt * 20) this.chispas(l.x + (Math.random() - 0.5) * 100, l.y + (Math.random() - 0.5) * 100, "punto", [0xfff9db], 1, { vel: 10, vida: 0.8, s: 0.25, add: true, depth: 16 });
        }
        if (this.oscIm.alpha < 1 && this.estado !== "exploracion" && !this.demoActiva) { /* ya revelado */ }
    };

    // ------------------------------------------------------------------ exploración común

    P.explorar = function (o, cuanto, directo) {
        if (!o || !o.ex) return;
        var r = R.explorar(o.ex, cuanto);
        this.amb.sensorObj = r.avance;
        if (r.primera && !o.demo) emitir("explora", info(o, { primera: true }));
        if (!o.avisoMitad && r.avance >= 0.5 && !o.demo) { o.avisoMitad = true; emitir("explora", info(o, { mitad: true })); }
        if (r.completo && !o.demo && this.estado === "exploracion") this.analisisListo(o);
        void directo;
    };

    P.analisisListo = function (o) {
        var self = this;
        this.cambiarEstado("analisis");
        this.encenderModulos(true);
        this.onda(this.L.sensor.x, this.L.sensor.y, 0x69db7c, 0.8);
        if (mecanica() === "escaner") {
            // termina de revelarse toda la cámara y una línea de escaneo recorre el relieve
            this.tw({ targets: this.oscIm, alpha: 0, duration: 700 });
            this.barrido = 1;
            sonar("escaneo");
        }
        if (mecanica() === "esponja" && this.puntero) { this.puntero = null; o.presion = 0; }
        emitir("analisisListo", info(o));
        void self;
    };

    // ------------------------------------------------------------------ elegir módulo

    P.elegir = function (m, o) {
        if (!o || this.estado !== "analisis") return;
        sonar("elige");
        if (R.validar(o, m.clase)) this.correcto(o, m);
        else this.incorrecto(o, m);
    };

    P.correcto = function (o, m) {
        this.cambiarEstado("correcta");
        this.puntero = null;
        if (R.registrar(this.prog, o.uid)) (this.coleccion[o.clase] = this.coleccion[o.clase] || []).push(o.id);
        this.usados[o.id] = true;
        this.amb.verde = 1;
        this.amb.sensorObj = 1;
        var anim = this.alModulo(o, m);
        emitir("correcto", info(o, { modulo: m.clase, anim: anim }));
    };

    P.incorrecto = function (o, m) {
        this.errores++;
        m.sacude = 1; m.amarillo = 1;
        this.amb.calib = 1;
        sonar("calibrar");
        // la muestra da un saltito de rechazo y vuelve
        var y0 = o.y;
        this.tw({ targets: o, y: y0 - 30, duration: 160, yoyo: true, ease: "Quad.Out" });
        this.onda(this.L.sensor.x, this.L.sensor.y, 0xffd43b, 0.8);
        emitir("incorrecto", info(o, { modulo: m.clase, errores: this.errores }));
    };

    /** La muestra vuela al módulo; el copo además ilumina todo el laboratorio. */
    P.alModulo = async function (o, m) {
        var self = this, mec = mecanica();
        sonar("acierto");
        m.verde = 1; m.brillo = 1; m.esc = 1.12;
        if (mec === "escaner") this.oscIm.setAlpha(0);
        if (o.especial === "copo") {
            // el copo sube flotando, se integra al módulo SUAVE y el laboratorio entero se ilumina
            await this.tw({ targets: o, y: o.y - 60, duration: 500, ease: "Sine.Out", onUpdate: function () { o.im.setPosition(o.x, o.y); } });
        }
        var x0 = o.x, y0 = o.y, s0 = o.s, u = { t: 0 };
        await this.tw({
            targets: u, t: 1, duration: 760, ease: "Cubic.InOut", onUpdate: function () {
                o.x = lerp(x0, m.d.x - 60, u.t); o.y = lerp(y0, m.d.y, u.t) - Math.sin(u.t * Math.PI) * 120;
                o.s = lerp(s0, 0.2, u.t);
                o.im.setPosition(o.x, o.y).setScale(o.s / kz(o.key)).setRotation(u.t * Math.PI * 2 * (o.especial === "copo" ? 0.25 : 1));
                if (Math.random() < 0.5) self.particulasDe(o.clase, o.x, o.y, 1, { vel: 40, vida: 0.6, s: 0.35, grav: 0 });
            }
        });
        sonar("cajon");
        this.onda(m.d.x, m.d.y, COL[m.clase].fondo, 0.9);
        this.estrellas(m.d.x, m.d.y, 8, [COL[m.clase].fondo, 0xffffff]);
        var mini = this.img(o.key, m.d.x, m.d.y, 0.12).setDepth(27);
        m.minis.push(mini); this.colocarMinis(m); this.dibujarModulo(m);
        this.destruirObjeto(o);
        if (o.especial === "copo") {
            sonar("iluminar");
            await this.tw({ targets: this.amb, ilum: 1, duration: 600 });
            this.estrellas(this.L.cx, 280, 18, [0xffffff, 0xfff3bf, 0xd0ebff]);
            this.motas.forEach(function (k) { k.vy -= 30; });
            emitir("celebra", {});
            await sleep(1600);
            await this.tw({ targets: this.amb, ilum: 0.25, duration: 900 });
        } else {
            emitir("celebra", {});
            await sleep(500);
        }
        this.amb.sensorObj = 0;
    };

    // ------------------------------------------------------------------ avisos y ayudas

    P.avisar = function (m) {
        if (m) m.sacude = 0.6;
        sonar("toc");
        this.mostrarAyuda(true);
        emitir("avisar", { tipo: mecanica(), modulo: m ? m.clase : null });
    };

    P.mostrarAyuda = function (forzar) { this.ayudaVisible = true; this.ayudaT = 0; this.ayudaDura = forzar ? 2.4 : 3.2; };

    P.dibujarAyuda = function (dt) {
        var g = this.ayudaG;
        g.clear();
        if (!this.ayudaVisible) return;
        this.ayudaT += dt;
        if (this.ayudaT > this.ayudaDura) { this.ayudaVisible = false; return; }
        var t = this.ayudaT, mec = mecanica(), L = this.L, o = this.actual;
        var al = Math.min(1, t * 3) * Math.min(1, (this.ayudaDura - t) * 2);
        g.lineStyle(6, 0xffd43b, 0.9 * al);
        if (this.estado === "analisis") {
            var x = L.modulos[0].x - L.modulos[0].w / 2 - 26, yy = lerp(L.modulos[0].y, L.modulos[4].y, (t * 0.6) % 1);
            g.fillStyle(0xffd43b, al); g.fillTriangle(x - 24, yy - 16, x - 24, yy + 16, x, yy);
            return;
        }
        if (!o) return;
        if (mec === "comprimir") {
            var r = this.radioObj(o) + 10 + Math.sin(t * 8) * 8;
            g.strokeCircle(o.x, o.y, r);
            g.fillStyle(0xffffff, al); g.fillCircle(o.x, o.y - 40 + Math.abs(Math.sin(t * 4)) * 40, 16);
        } else if (mec === "esponja") {
            var dst = o.mojado ? { x: L.vaso.x, y: L.vaso.y - 190 } : { x: (L.agua.x0 + L.agua.x1) / 2, y: L.agua.sup + 40 };
            var u = (t * 0.8) % 1;
            for (var q = 0; q < 8; q++) { var uu = q / 8; g.fillStyle(0xffd43b, al * 0.8); g.fillCircle(lerp(o.x, dst.x, uu), lerp(o.y, dst.y, uu) - Math.sin(uu * Math.PI) * 60, 6); }
            g.strokeCircle(dst.x, dst.y, 70 + Math.sin(t * 8) * 6);
            g.fillStyle(0xffffff, al); g.fillCircle(lerp(o.x, dst.x, u), lerp(o.y, dst.y, u) - Math.sin(u * Math.PI) * 60, 14);
        } else if (mec === "superficie") {
            var p = L.pista, d = this.discoT;
            g.strokeCircle(d.x, p.y - 8, 60 + Math.sin(t * 8) * 8);
            g.fillStyle(0xffffff, al); g.fillCircle(d.x, p.y - 8 - Math.abs(Math.sin(t * 5)) * 40, 14);
        } else if (mec === "escaner") {
            var c = L.camara, ang = t * 2.4;
            var cx = (c.x0 + c.x1) / 2 + Math.cos(ang) * 200, cy = (c.y0 + c.y1) / 2 + Math.sin(ang * 1.3) * 120;
            g.strokeCircle(cx, cy, 60);
            g.fillStyle(0xffffff, al); g.fillCircle(cx, cy, 14);
        }
    };

    // ------------------------------------------------------------------ niveles

    P.limpiarNivel = function () {
        var self = this;
        this.objs.slice().forEach(function (o) { self.destruirObjeto(o); });
        this.actual = null;
        this.puntero = null;
        this.modulos.forEach(function (m) { m.minis.forEach(function (c) { c.destroy(); }); m.minis = []; m.verde = 0; m.amarillo = 0; self.dibujarModulo(m); });
        this.nivelVaso = 0;
        this.amb.sensor = this.amb.sensorObj = 0;
    };

    P.cargarNivel = function (n) {
        var self = this;
        ponerNivel(n);
        this.cambiarEstado("presentacion");
        return this.tw({ targets: this.velo, fillAlpha: 1, duration: 260 }).then(function () {
            self.limpiarNivel();
            self.mostrarEstacion(mecanica());
            self.encenderModulos(false);
            self.ronda = R.armarRonda(S.reto, S.objetos, self.usados);
            self.iRonda = 0;
            self.prog = R.nuevoProgreso(self.ronda.length);
            self.errores = 0;
            return self.tw({ targets: self.velo, fillAlpha: 0, duration: 320 });
        });
    };

    function metaDe(mec) {
        var j = S.juego;
        if (mec === "esponja") return 1;
        if (mec === "superficie") return Number(j.empujes) || 2;
        if (mec === "escaner") return Number(j.metaEscaner) || 0.6;
        return Number(j.metaComprimir) || 1.6;
    }

    /** Llega la muestra: el copo baja flotando entre nubes; las demás caen por un tubo de luz. */
    P.traerActual = async function () {
        var mec = mecanica();
        this.cambiarEstado("instruccion");
        this.encenderModulos(false);
        this.amb.sensor = this.amb.sensorObj = 0;
        var o = this.crearObjeto(this.ronda[this.iRonda]);
        o.ex = R.nuevaExploracion(metaDe(mec));
        this.actual = o;
        this.prepararMuestra(o);
        var yF = o.y, sF = o.s;
        o.estado = "llegando";
        if (o.especial === "copo") {
            o.y = -140; o.s = sF * 0.6;
            sonar("aparece");
            var self = this;
            await this.tw({ targets: o, y: yF, s: sF, duration: 1500, ease: "Sine.Out", onUpdate: function () { o.im.setPosition(o.x + Math.sin(o.y * 0.03) * 24, o.y).setScale(o.s / kz(o.key)); if (Math.random() < 0.3) self.particulasDe("suave", o.x, o.y + 40, 1, { vel: 30, vida: 1.2, s: 0.4, grav: -10 }); } });
            this.onda(o.x, o.y, 0xffffff, 0.8);
        } else {
            o.y = -160;
            sonar("swoosh");
            await this.tw({ targets: o, y: yF, duration: 620, ease: "Bounce.Out", onUpdate: function () { o.im.setPosition(o.x, o.y); } });
            sonar("tac");
            this.particulasDe(o.clase, o.x, yF + 60, 5);
        }
        if (mec === "escaner") { await this.tw({ targets: this.oscIm, alpha: 1, duration: 200 }); }
        o.estado = "plataforma";
    };

    P.siguiente = function () {
        this.iRonda++;
        if (this.iRonda >= this.ronda.length) return Promise.resolve(false);
        return this.traerActual().then(function () { return true; });
    };

    P.aExplorar = function () { this.cambiarEstado("exploracion"); this.tQuieto = 0; };

    /** Reto completo: baja una nube con el letrero, rebota y vuelve a subir. */
    P.celebrarNivel = async function () {
        this.cambiarEstado("completado");
        this.amb.fiesta = true;
        this.confeti(this.L.cx, 300, 50);
        sonar("fanfarria");
        this.modulos.forEach(function (m) { m.brillo = 1; });
        var c = this.add.container(this.L.cx, -140).setDepth(96);
        var g = this.add.graphics();
        [[-180, 10, 60], [-100, -20, 70], [0, -30, 80], [100, -20, 70], [180, 10, 60], [-60, 30, 60], [60, 30, 60]].forEach(function (b) { g.fillStyle(0xa5b4d6, 1); g.fillCircle(b[0], b[1] + 8, b[2]); });
        [[-180, 10, 60], [-100, -20, 70], [0, -30, 80], [100, -20, 70], [180, 10, 60], [-60, 30, 60], [60, 30, 60]].forEach(function (b) { g.fillStyle(0xffffff, 1); g.fillCircle(b[0], b[1], b[2]); });
        c.add([g, this.texto(0, 6, "¡RETO COMPLETADO!", 38, "#1864ab", "#ffffff")]);
        await this.tw({ targets: c, y: 230, duration: 800, ease: "Bounce.Out" });
        await this.tw({ targets: c, scaleX: 1.06, scaleY: 0.94, duration: 300, yoyo: true, repeat: 1 });
        await sleep(500);
        await this.tw({ targets: c, y: -180, duration: 500, ease: "Back.In" });
        c.destroy();
        this.amb.fiesta = false;
    };

    // ------------------------------------------------------------------ bucle

    P.update = function (time, deltaMs) {
        if (this.pausado) return;
        var dt = Math.min(0.05, deltaMs / 1000);
        this.t += dt;
        var a = this.amb, t = this.t, L = this.L, self = this;
        a.act = Math.max(0, a.act - dt * 0.35);
        a.calib = Math.max(0, a.calib - dt * 0.8);
        a.verde = Math.max(0, a.verde - dt * 0.7);
        a.flash = Math.max(0, a.flash - dt * 1.4);
        a.hue = (a.hue + dt * 0.25) % 1;
        a.sensor = lerp(a.sensor, a.sensorObj, 1 - Math.exp(-dt * 6));

        // cielo de la ventana con nubes que pasan
        var cg = this.cielo;
        cg.clear();
        cg.fillStyle(a.ilum > 0.3 || a.fiesta ? 0x74c0fc : 0x1c2f66, 1); cg.fillCircle(120, 150, 80);
        for (var n = 0; n < 3; n++) {
            var nx = 58 + ((t * (8 + n * 4) + n * 50) % 100), ny = 126 + n * 22;
            if (dist(nx + 14, ny, 120, 150) < 56) { cg.fillStyle(0xffffff, 0.75); cg.fillCircle(nx, ny, 11); cg.fillCircle(nx + 14, ny - 5, 13); cg.fillCircle(nx + 28, ny, 10); }
        }
        // tubos de luz del techo
        var tb = this.tubos, enc = 0.35 + a.act * 0.3 + a.ilum * 0.65;
        tb.clear();
        [260, 560, 860].forEach(function (x, i) {
            var col = a.fiesta ? hsv(i / 3 + a.hue, 0.45, 1) : a.calib > 0.05 ? 0xffd43b : a.verde > 0.05 ? 0x8ce99a : 0xe7f5ff;
            tb.fillStyle(0x495057, 1); tb.fillRoundedRect(x - 90, 0, 180, 14, 6);
            tb.fillStyle(col, Math.min(1, enc)); tb.fillRoundedRect(x - 80, 12, 160, 10, 5);
            tb.fillStyle(col, enc * 0.12); tb.fillTriangle(x - 80, 22, x + 80, 22, x + 160, 200); tb.fillTriangle(x - 80, 22, x + 160, 200, x - 160, 200);
        });
        // motas: flotan y se arremolinan alrededor del dedo
        var dd = this.dedo;
        this.motas.forEach(function (m) {
            m.f += dt;
            var ax = Math.sin(m.f) * 4, ay = 0;
            if (dd.on) {
                var dx = m.im.x - dd.x, dy = m.im.y - dd.y, d2 = dx * dx + dy * dy;
                if (d2 < 40000) { var k = (1 - d2 / 40000) * 160; ax += (-dy / 200) * k + dx / 200 * k * 0.3; ay += (dx / 200) * k + dy / 200 * k * 0.3; }
            }
            m.vx = lerp(m.vx, ax, dt * 1.5); m.vy = lerp(m.vy, ay - 8 - a.act * 20, dt * 1.5);
            m.im.x += m.vx * dt; m.im.y += m.vy * dt;
            if (m.im.y < -20) { m.im.y = L.piso; m.im.x = Math.random() * 980; }
            if (m.im.x < -20) m.im.x = 1000; else if (m.im.x > 1000) m.im.x = -10;
            m.im.setAlpha(0.2 + a.ilum * 0.4 + a.act * 0.2);
        });
        // burbujas de los matraces (más con la actividad)
        if (Math.random() < dt * (1.5 + a.act * 10 + (a.fiesta ? 8 : 0))) {
            var mt = this.matraces[Math.floor(Math.random() * this.matraces.length)];
            this.chispas(mt.x, mt.y - 60, "pompa", [mt.c, 0xffffff], 1, { vel: 20, ang: -Math.PI / 2, abre: 0.6, grav: -60, vida: 1.4, s: 0.3, depth: 5 });
        }
        // capa de luz ambiental: iluminación del laboratorio, calibración amarilla, acierto verde, fiesta
        var gl = this.capaLuz;
        gl.clear();
        if (a.ilum > 0.01) { gl.fillStyle(0xfff9db, a.ilum * 0.22); gl.fillRect(0, 0, W, L.piso); }
        var colA = a.fiesta ? hsv(a.hue, 0.35, 1) : a.calib > 0.05 ? 0xffd43b : 0x69db7c;
        var alfa = Math.max(a.calib * 0.14, a.verde * 0.12, a.fiesta ? 0.1 : 0);
        if (alfa > 0.01) { gl.fillStyle(colA, alfa); gl.fillRect(0, 0, 990, L.piso); }
        if (a.oscuro > 0.01) { gl.setDepth(19); gl.fillStyle(0x050a1c, a.oscuro * 0.7); gl.fillRect(0, 0, W, H); }
        if (a.calib > 0.05) {
            var yy = lerp(L.piso, 40, 1 - a.calib);
            gl.lineStyle(5, 0xffd43b, 0.7 * a.calib); gl.beginPath();
            for (var xx = 0; xx <= 990; xx += 20) gl.lineTo(xx, yy + Math.sin(xx * 0.05 + t * 12) * 12);
            gl.strokePath();
        }
        // barrido del escáner
        if (this.barrido > 0) {
            this.barrido = Math.max(0, this.barrido - dt * 0.7);
            var c = L.camara, by = lerp(c.y1, c.y0, 1 - this.barrido);
            gl.fillStyle(0x69db7c, 0.25 * this.barrido); gl.fillRect(c.x0, by - 14, c.x1 - c.x0, 28);
            gl.lineStyle(4, 0x8ce99a, 0.9 * this.barrido); gl.lineBetween(c.x0, by, c.x1, by);
        }

        // módulos
        this.modulos.forEach(function (m) {
            m.sacude = Math.max(0, m.sacude - dt * 2);
            m.verde = Math.max(0, m.verde - dt * 0.6);
            m.amarillo = Math.max(0, m.amarillo - dt * 1.2);
            m.brillo = Math.max(0, m.brillo - dt * 1.4);
            m.esc = lerp(m.esc, m.hover && m.on ? 1.06 : 1, 1 - Math.exp(-dt * 10));
            var pulso = m.on && self.estado === "analisis" ? 0.25 + Math.sin(t * 4 + m.d.y) * 0.12 : 0;
            m.cont.x = m.d.x + Math.sin(t * 50) * 10 * m.sacude;
            m.cont.setScale(m.esc);
            m.halo.setAlpha(Math.max(pulso, m.brillo * 0.8, m.verde, a.fiesta ? 0.5 : 0, a.ilum * 0.4));
            m.halo.setTint(m.amarillo > 0.05 ? 0xffd43b : m.verde > 0.05 ? 0x69db7c : COL[m.clase].fondo);
        });

        // muestra actual según la estación
        var o = this.actual, mec = mecanica();
        if (o && o.estado === "plataforma") {
            if (mec === "comprimir") this.actualizarComprimir(o, dt);
            else if (mec === "esponja") this.actualizarEsponja(o, dt);
            else if (mec === "superficie") this.actualizarSuperficie(o, dt);
            else if (mec === "escaner") this.actualizarEscaner(o, dt);
        }
        if (mec === "comprimir" && this.plat.visible) this.dibujarPlataforma(dt);
        if (mec === "esponja" && this.esp.visible) this.dibujarAgua(dt);
        this.dibujarSensor();

        // ayuda automática si el niño no hace nada
        if (this.entradaOn && !this.demoActiva && (this.estado === "exploracion" || this.estado === "analisis")) {
            this.tQuieto += dt;
            if (this.ayudaAuto && this.tQuieto * 1000 > (Number(S.juego.ayudaMs) || 8000)) {
                this.tQuieto = 0;
                this.mostrarAyuda(false);
                emitir("ayuda", { estado: this.estado, mecanica: mec });
            }
        }
        this.dibujarAyuda(dt);

        // partículas
        for (var k = this.parts.length - 1; k >= 0; k--) {
            var p = this.parts[k];
            p.t += dt;
            if (p.t >= p.vida) { p.im.destroy(); this.parts.splice(k, 1); continue; }
            p.vy += p.g * dt;
            p.im.x += p.vx * dt; p.im.y += p.vy * dt;
            p.im.rotation += p.giro * dt;
            p.im.setAlpha(1 - p.t / p.vida);
        }
    };

    // ------------------------------------------------------------------ demo (nunca elige ni revela la respuesta)

    P.gestoDemo = function (mano, puntos, ms, presiona) {
        var self = this, i = 0;
        return new Promise(function (resolve) {
            var paso = function () {
                if (self.demoCancel || i >= puntos.length) { resolve(); return; }
                var p = puntos[i++];
                mano(p.x, p.y, presiona ? "presiona" : "viaja");
                if (presiona) { if (i === 1) self.bajar(p.x, p.y, "demo", true); else self.mover(p.x, p.y, "demo"); }
                setTimeout(paso, ms);
            };
            paso();
        });
    };
    P.esperaDemo = function (ms) {
        var self = this, t0 = Date.now();
        return new Promise(function (r) { var tic = function () { if (self.demoCancel || Date.now() - t0 >= ms) r(); else setTimeout(tic, 60); }; tic(); });
    };
    P.demoModulos = async function (mano) {
        for (var i = 0; i < this.modulos.length && !this.demoCancel; i++) {
            var m = this.modulos[i];
            mano(m.d.x - 40, m.d.y, "viaja");
            m.hover = 1;
            await this.esperaDemo(320);
            m.hover = 0;
        }
    };

    /** Demo con una muestra de ejemplo (fuera de la ronda): muestra el gesto y pasa por los módulos sin elegir. */
    P.demo = async function (mano) {
        this.demoActiva = true;
        this.demoCancel = false;
        var antes = this.estado, previo = this.actual, L = this.L, mec = mecanica();
        this.cambiarEstado("demo");
        if (previo) { previo.im.setVisible(false); previo.sombra.setVisible(false); }
        var ej = this.crearObjeto((S.cfg.demo && S.cfg.demo.objeto) || "piedraPomez", { demo: true });
        ej.ex = R.nuevaExploracion(99999);
        this.actual = ej;
        this.prepararMuestra(ej);
        ej.estado = "plataforma";
        var sF = ej.s;
        ej.s = 0.05;
        sonar("aparece");
        await this.tw({ targets: ej, s: sF, duration: 400, ease: "Back.Out" });
        var i, pts = [];
        try {
            if (mec === "comprimir") {
                mano(ej.x + 160, ej.y - 120, "aparece");
                await this.esperaDemo(400);
                for (var v = 0; v < 3 && !this.demoCancel; v++) {
                    await this.gestoDemo(mano, [{ x: ej.x, y: ej.y - 20 }], 50, true);
                    await this.esperaDemo(700);
                    this.subir(0, 0, "demo");
                    await this.esperaDemo(450);
                }
            } else if (mec === "esponja") {
                var ag = { x: (L.agua.x0 + L.agua.x1) / 2, y: L.agua.sup + 50 }, va = { x: L.vaso.x, y: L.vaso.y - 190 };
                mano(ej.x, ej.y, "aparece");
                await this.esperaDemo(400);
                for (i = 0; i <= 14; i++) pts.push({ x: lerp(ej.x, ag.x, i / 14), y: lerp(ej.y, ag.y, i / 14) - Math.sin(i / 14 * Math.PI) * 60 });
                await this.gestoDemo(mano, pts, 55, true);
                await this.esperaDemo(1500);
                pts = [];
                for (i = 0; i <= 14; i++) pts.push({ x: lerp(ag.x, va.x, i / 14), y: lerp(ag.y, va.y, i / 14) - Math.sin(i / 14 * Math.PI) * 80 });
                await this.gestoDemo(mano, pts, 55, true);
                this.subir(0, 0, "demo");
                await this.esperaDemo(400);
                await this.gestoDemo(mano, [{ x: ej.x, y: ej.y }], 50, true);
                await this.esperaDemo(1200);
                this.subir(0, 0, "demo");
            } else if (mec === "superficie") {
                var p = L.pista;
                mano(p.x0 + 60, p.y + 60, "aparece");
                await this.esperaDemo(500);
                for (var em = 0; em < 2 && !this.demoCancel; em++) {
                    await this.gestoDemo(mano, [{ x: this.discoT.x, y: p.y }], 50, true);
                    await this.esperaDemo(250);
                    this.subir(0, 0, "demo");
                    mano(this.discoT.x, p.y + 60, "viaja");
                    await this.esperaDemo(3200);
                }
            } else if (mec === "escaner") {
                var c = L.camara, cx = (c.x0 + c.x1) / 2, cy = (c.y0 + c.y1) / 2;
                mano(cx, c.y1 - 30, "aparece");
                await this.esperaDemo(400);
                for (i = 0; i <= 36; i++) { var an = i / 36 * Math.PI * 3; pts.push({ x: cx + Math.cos(an) * (60 + i * 3), y: cy + Math.sin(an) * (40 + i * 2) }); }
                await this.gestoDemo(mano, pts, 55, true);
                this.subir(0, 0, "demo");
                await this.esperaDemo(500);
            }
            if (!this.demoCancel) await this.demoModulos(mano);
        } catch (e) {
            console.warn("[Copo] demo", e);
        }
        if (this.puntero && this.puntero.demo) this.subir(0, 0, "demo");
        this.puntero = null;
        this.linT.on = false;
        await this.tw({ targets: ej, s: 0.05, duration: 300, onUpdate: function () { ej.im.setScale(ej.s / kz(ej.key)); } });
        this.destruirObjeto(ej);
        this.actual = previo;
        if (previo) { previo.im.setVisible(true); this.prepararMuestra(previo); previo.ex = R.nuevaExploracion(metaDe(mec)); }
        this.nivelVaso = 0;
        this.amb.sensor = this.amb.sensorObj = 0;
        this.encenderModulos(false);
        this.demoActiva = false;
        this.cambiarEstado(antes === "demo" ? "instruccion" : antes);
    };

    // ------------------------------------------------------------------ escena de finalización

    /**
     * Se apaga la luz, cada módulo brilla mostrando lo que guardó, sus muestras vuelan al centro y forman una nube
     * gigante; la nube se abre y deja ver la medalla de «Científico Máster en Análisis de Texturas».
     */
    P.cinematica = async function (textos) {
        var L = this.L, self = this, a = this.amb;
        this.entradaOn = false;
        this.cambiarEstado("finalizacion");
        this.mostrarEstacion("ninguna");
        this.limpiarNivel();
        this.sensorG.setVisible(false); this.sensorTxt.setVisible(false);
        await this.tw({ targets: a, oscuro: 1, duration: 700 });
        var cy = 320, volando = [];
        for (var i = 0; i < this.modulos.length; i++) {
            var m = this.modulos[i];
            m.on = true; m.brillo = 1; m.esc = 1.1;
            this.dibujarModulo(m);
            (this.coleccion[m.clase] || []).slice(-4).forEach(function (id, j) {
                var im = self.img("obj-" + (cfgObj(id).dibujo || id), m.d.x - 40, m.d.y, 0.14).setDepth(92);
                volando.push(self.tw({ targets: im, x: L.cx + (Math.random() - 0.5) * 220, y: cy + (Math.random() - 0.5) * 120, scaleX: 0.35 / kz(im.texture.key), scaleY: 0.35 / kz(im.texture.key), delay: j * 120, duration: 900, ease: "Cubic.InOut" }).then(function () { return im; }));
            });
            this.estrellas(m.d.x, m.d.y, 6, [COL[m.clase].fondo, 0xffffff]);
            sonar("ding");
            await sleep(380);
        }
        var ims = await Promise.all(volando);
        // la nube gigante se forma alrededor de las muestras
        var nube = this.add.container(L.cx, cy).setDepth(93).setScale(0.1);
        var ng = this.add.graphics();
        [[-200, 20, 90], [-110, -40, 110], [0, -60, 130], [110, -40, 110], [200, 20, 90], [-90, 50, 100], [90, 50, 100]].forEach(function (b) { ng.fillStyle(0xa5b4d6, 1); ng.fillCircle(b[0], b[1] + 10, b[2]); });
        [[-200, 20, 90], [-110, -40, 110], [0, -60, 130], [110, -40, 110], [200, 20, 90], [-90, 50, 100], [90, 50, 100]].forEach(function (b) { ng.fillStyle(0xffffff, 1); ng.fillCircle(b[0], b[1], b[2]); });
        nube.add(ng);
        sonar("puffFluff", 1);
        await this.tw({ targets: nube, scaleX: 1, scaleY: 1, duration: 700, ease: "Back.Out" });
        ims.forEach(function (im) { im.destroy(); });
        sonar("iluminar");
        await this.tw({ targets: a, oscuro: 0.3, ilum: 1, duration: 600 });
        await this.tw({ targets: nube, scaleX: 1.15, scaleY: 0.85, duration: 260, yoyo: true });
        // se abre: la medalla sale de la nube
        var luz = this.img("resplandor", L.cx, cy, 3.2).setDepth(94).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff3bf).setAlpha(0);
        this.tw({ targets: luz, alpha: 0.6, duration: 500 });
        var med = this.img("medallaNube", L.cx, cy, 0.05).setDepth(95);
        this.tw({ targets: nube, alpha: 0, scaleX: 1.6, scaleY: 1.6, duration: 700 });
        this.chispas(L.cx, cy, "mota", [0xffffff], 24, { vel: 360, vida: 1.4, s: 0.9, grav: 0, giro: 2, depth: 96 });
        await this.tw({ targets: med, scaleX: 0.95 / kz("medallaNube"), scaleY: 0.95 / kz("medallaNube"), duration: 700, ease: "Back.Out" });
        nube.destroy();
        a.fiesta = true;
        var cinta = this.img("cintaMedalla", L.cx, cy - 120, 0.1).setDepth(94);
        this.tw({ targets: cinta, scaleX: 1 / kz("cintaMedalla"), scaleY: 1 / kz("cintaMedalla"), y: cy - 150, duration: 500, ease: "Back.Out" });
        var tit = this.texto(L.cx, cy + 160, (textos && textos.titulo) || "¡Científico Máster en Análisis de Texturas!", 30, "#fff3bf", "#1864ab").setDepth(97).setScale(0.1);
        this.tw({ targets: tit, scaleX: 1, scaleY: 1, duration: 600, ease: "Back.Out" });
        sonar("fanfarria");
        for (var k = 0; k < 4; k++) {
            this.confeti(L.cx + (k - 1.5) * 220, 260, 40);
            this.estrellas(L.cx, cy, 16);
            await sleep(600);
        }
        this.tw({ targets: med, angle: 6, duration: 700, yoyo: true, repeat: 2 });
        await sleep(800);
    };

    // ------------------------------------------------------------------ montaje

    function ponerNivel(n) {
        S.nivel = clamp(n || 0, 0, Math.max(0, S.retos.length - 1));
        S.reto = S.retos[S.nivel] || {};
    }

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

    global.EscenaCopo = {
        montar: function (contenedor, config) {
            el = contenedor;
            S.cfg = config;
            // objetos: ficha del inventario común + lo que cambie el config.json del juego (ver ../comun/inventario-texturas.js)
            S.objetos = global.InventarioTexturas ? global.InventarioTexturas.combinar(config, { binario: false, edad: 5 }) : (config.objetos || {});
            config.objetos = S.objetos;
            S.retos = config.retos || [];
            S.juego = config.juego || {};
            ponerNivel(0);
            S.retos.forEach(function (r) { var av = R.revisarReto(r, S.objetos); if (av.length) console.warn("[Copo] avisos del reto " + (r.id || ""), av); });
            if (!Phaser || !el || !G) return Promise.resolve(false);
            return Promise.all([fuentesListas(), G.preparar(idsConDibujo())]).then(function () {
                return new Promise(function (resolve) {
                    espera = resolve;
                    juego = new Phaser.Game({
                        type: Phaser.AUTO, parent: el, backgroundColor: "#1b2a4a", banner: false,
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
        reacomodar: function () { if (juego) juego.scale.refresh(); },
        estado: function () { return escena ? escena.estado : null; },
        entrada: function (on) { if (escena) { escena.entradaOn = !!on; escena.tQuieto = 0; if (!on && escena.puntero && !escena.puntero.demo) escena.subir(escena.puntero.x, escena.puntero.y, escena.puntero.id); } },
        ayudaAutomatica: function (on) { if (escena) escena.ayudaAuto = !!on; },
        encender: conEscena(function () {
            escena.amb.flash = 0.5;
            sonar("encender");
            escena.tw({ targets: escena.amb, ilum: 0.25, duration: 800 });
            escena.modulos.forEach(function (m, i) { escena.time.delayedCall(300 + i * 120, function () { m.brillo = 1; m.esc = 1.08; sonar("ding"); }); });
            return sleep(1200);
        }),
        cargarNivel: conEscena(function (n) { return escena.cargarNivel(n); }),
        iniciarNivel: conEscena(function () { return escena.traerActual(); }),
        siguiente: conEscena(function () { return escena.siguiente(); }),
        aExplorar: function () { if (escena) escena.aExplorar(); },
        celebrarNivel: conEscena(function () { return escena.celebrarNivel(); }),
        demo: conEscena(function (mano) { return escena.demo(mano); }),
        cancelarDemo: function () { if (escena) escena.demoCancel = true; },
        cinematica: conEscena(function (t) { return escena.cinematica(t); }),
        fiesta: function (on) { if (escena) escena.amb.fiesta = !!on; },
        pausar: function (on) { if (!escena) return; escena.pausado = !!on; if (on) escena.tweens.pauseAll(); else escena.tweens.resumeAll(); },
        nivel: function () { return { nivel: S.nivel, total: S.retos.length, reto: S.reto, mecanica: mecanica() }; },
        progreso: function () { return escena && escena.prog ? { n: escena.prog.n, total: escena.prog.total } : { n: 0, total: 0 }; },
        ronda: function () { return escena && escena.ronda ? escena.ronda.slice() : []; },
        actual: function () { var o = escena && escena.actual; return o ? { id: o.id, clase: o.clase, especial: o.especial, avance: o.ex ? R.avance(o.ex) : 1, estado: o.estado } : null; },
        aPantalla: aPantalla,
        /** Pruebas: gestos sin dedo. */
        probar: {
            escena: function () { return escena; },
            explorarTodo: function () { var o = escena.actual; if (!o || !o.ex) return false; escena.explorar(o, o.ex.meta * 2); return escena.estado; },
            elegir: function (clase) { var m = escena.modulo(clase); escena.bajar(m.d.x, m.d.y, 98, false); escena.subir(m.d.x, m.d.y, 98); return escena.estado; }
        }
    };
})(typeof window !== "undefined" ? window : globalThis);
