/**
 * EscenaLija — el taller de fricción de «¡La Hoja de Lija!» (Phaser 4, mundo fijo de 1280 × 720).
 *
 *   pared:     tablones de madera, tablero de herramientas, lámparas colgantes que se mecen, polea con correa,
 *              aserrín que flota y se arremolina cuando el niño frota (el fondo reacciona a todo).
 *   arriba:    MICROSCOPIO (ojo de buey: lo que amplía la lupa) y FRICCIÓMETRO (aguja, zonas y cinco luces).
 *   centro:    el banco de trabajo con la bandeja metálica; ahí está la muestra (o la rampa, la rueda o la caja).
 *   derecha:   cinco cajones clasificadores (SUAVE, ÁSPERO, LISO, RUGOSO, ESPONJOSO): se tocan para elegir.
 *
 * Mecánicas por nivel (config.retos[].mecanica): frotar (prueba de abrasión; la hoja de lija primero, con entrada
 * propia, polvo de madera y pulido del bloque), rampa (palanca), rueda (manivela) y caja (guante a ciegas).
 * cinematica(): los cajones muestran lo clasificado y la lija pule la medalla. No decide (ReglasLija) ni habla
 * (script.js): dibuja, lee el dedo y avisa con eventos.
 */
(function (global) {
    "use strict";

    var R = global.ReglasLija;
    var G = global.GraficosLija;
    var Phaser = global.Phaser;
    var W = 1280, H = 720;
    var FUENTE = "Fredoka, 'Arial Rounded MT Bold', Arial, sans-serif";

    var COL = {
        suave: { fondo: 0xf783ac, borde: 0xa61e4d, claro: 0xffdeeb },
        aspero: { fondo: 0xf08c00, borde: 0xa63d00, claro: 0xffe8cc },
        liso: { fondo: 0x339af0, borde: 0x1864ab, claro: 0xd0ebff },
        rugoso: { fondo: 0x9c6b3f, borde: 0x4e2f12, claro: 0xede0d4 },
        esponjoso: { fondo: 0xfcc419, borde: 0xb35900, claro: 0xfff3bf }
    };
    var ICONO = { suave: "icoSuave", aspero: "icoAspero", liso: "icoLiso", rugoso: "icoRugoso", esponjoso: "icoEsponjoso" };
    var NOMBRE = { suave: "SUAVE", aspero: "ÁSPERO", liso: "LISO", rugoso: "RUGOSO", esponjoso: "ESPONJOSO" };
    /** Cuánto marca el fricciómetro cada cualidad (0 = resbala, 1 = raspa). */
    var FRICCION = { liso: 0.12, suave: 0.32, esponjoso: 0.45, rugoso: 0.66, aspero: 0.95 };
    var POLVO = [0x8a5228, 0xc98a4b, 0xe0b070, 0x6e3d14, 0xffd43b];

    var RAMPA_MAX = 0.49;
    var MU = { liso: 0.04, suave: 0.26, esponjoso: 0.3, rugoso: 0.38, aspero: 0.62 };
    var INERCIA = { liso: 0.6, suave: 3, esponjoso: 4, rugoso: 5, aspero: 14 };

    var cb = {};
    var S = { cfg: null, objetos: {}, retos: [], nivel: 0, reto: null, juego: {} };
    var juego = null, escena = null, el = null, espera = null;

    // ------------------------------------------------------------------ utilidades

    function emitir(n, d) { if (cb[n]) { try { cb[n](d); } catch (e) { console.error("[Lija] evento " + n, e); } } }
    function sonar(n, a) { var s = global.SonidosLija; if (s && typeof s[n] === "function") { try { s[n](a); } catch (e) { /* sin audio */ } } }
    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    function lerp(a, b, t) { return a + (b - a) * t; }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function dist(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
    function kz(key) { var c = G.lienzo(key); return c && c.__escala ? c.__escala : 1; }
    function hsv(h, s, v) { return Phaser.Display.Color.HSVToRGB(((h % 1) + 1) % 1, s, v).color; }
    function mecanica() { return (S.reto && S.reto.mecanica) || "frotar"; }
    function cfgObj(id) { return S.objetos[id] || {}; }
    /** Objetos del juego y los dibujos que piden (para rasterizar solo esos). */
    function idsConDibujo() {
        var ids = Object.keys(S.objetos);
        return ids.concat(ids.map(function (id) { return S.objetos[id].dibujo; }).filter(Boolean));
    }
    function claveDibujo(id) { var c = cfgObj(id); return "obj-" + (c.dibujo || id); }
    function infoObj(o, extra) {
        var d = { id: o.id, clase: o.clase, especial: o.especial === "lija", mecanica: mecanica(), nombre: o.nombre, frase: o.frase };
        Object.keys(extra || {}).forEach(function (k) { d[k] = extra[k]; });
        return d;
    }

    // ------------------------------------------------------------------ distribución

    function calcularLayout() {
        var cajones = R.CUALIDADES.map(function (c, i) { return { clase: c, x: 1132, y: 172 + i * 91, w: 250, h: 82 }; });
        return {
            W: W, H: H, cx: 590,
            obj: { x: 590, y: 352 },
            bandeja: { x: 590, y: 452 },
            trabajo: { x: 590, y: 330 },
            banco: { x0: 232, x1: 952, y: 470 },
            micro: { x: 160, y: 150, r: 100 },
            medidor: { x: 820, y: 168, r: 96 },
            lampara: { x: 590, y: 0 },
            lupa: { x: 300, y: 418 },
            rampa: { bx: 830, by: 452, largo: 420 },
            palanca: { x: 912, y0: 286, y1: 446 },
            rueda: { x: 722, y: 320, r: 84 },
            ruedaObj: { x: 556, y: 336 },
            caja: { x: 590, y: 334 },
            guante: { x: 862, y: 420 },
            cajones: cajones,
            piso: 640
        };
    }

    // ------------------------------------------------------------------ escena

    function Escena() { Phaser.Scene.call(this, { key: "taller" }); }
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
            var terminar = function () { if (hecho) return; hecho = true; if (fin) { try { fin(); } catch (e) { console.error("[Lija] tween", e); } } resolve(); };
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
    P.escalar = function (im, s) { im.setScale(s / kz(im.texture.key)); return im; };
    P.texto = function (x, y, txt, tam, color, borde) {
        return this.add.text(x, y, txt, {
            fontFamily: FUENTE, fontSize: tam + "px", fontStyle: "bold", color: color || "#ffffff", align: "center",
            stroke: borde || "#3b1d08", strokeThickness: Math.max(3, Math.round(tam / 6))
        }).setOrigin(0.5);
    };

    P.create = function () {
        escena = this;
        var self = this;
        G.claves().forEach(function (k) { if (!self.textures.exists(k)) self.textures.addCanvas(k, G.lienzo(k)); });
        Object.keys(manosComunes).forEach(function (k) { if (!self.textures.exists(k)) self.textures.addImage(k, manosComunes[k]); });
        this.vistaTex = this.textures.exists("vistaLupa") ? this.textures.get("vistaLupa") : this.textures.createCanvas("vistaLupa", 256, 256);
        this.t = 0;
        this.L = calcularLayout();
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
        this.pulibles = [];
        this.actual = null;
        this.puntero = null;
        this.coleccion = {};
        this.usados = {};
        this.prog = R.nuevoProgreso(0);
        this.amb = { act: 0, luz: 0.3, luzObj: 0.3, scan: 0, friccion: 0, aguja: 0, calib: 0, verde: 0, fiesta: false, hue: 0, flash: 0, oscuro: 0, lupa: 0, remolino: 0, tinte: 0xffe8cc };
        this.medClase = null;
        this.crearFondo();
        this.crearInstrumentos();
        this.crearCajones();
        this.crearHerramientas();
        this.crearLupa();
        this.contactoG = this.add.graphics().setDepth(47);
        this.enfoqueG = this.add.graphics().setDepth(86);
        this.ayudaG = this.add.graphics().setDepth(70);
        this.sombraCine = this.add.rectangle(0, 0, W, H, 0x1a0d02, 0).setOrigin(0).setDepth(19);
        this.velo = this.add.rectangle(0, 0, W, H, 0x2a1608, 0).setOrigin(0).setDepth(200);

        this.input.on("pointerdown", function (p) { self.bajar(p.worldX, p.worldY, p.id, false); });
        this.input.on("pointermove", function (p) { self.mover(p.worldX, p.worldY, p.id, false); });
        this.input.on("pointerup", function (p) { self.subir(p.worldX, p.worldY, p.id, false); });
        this.input.on("gameout", function () { if (self.puntero && !self.puntero.demo) self.subir(self.puntero.x, self.puntero.y, self.puntero.id, false); });

        if (espera) { var r = espera; espera = null; r(true); }
    };

    // ------------------------------------------------------------------ fondo del taller

    P.crearFondo = function () {
        var L = this.L, g = this.add.graphics().setDepth(0), i;
        // pared de tablones
        for (i = 0; i < 14; i++) {
            var y = i * 46, tono = i % 2 ? 0x7a4a24 : 0x6e4120;
            g.fillStyle(tono, 1); g.fillRect(0, y, W, 46);
            g.fillStyle(0x000000, 0.18); g.fillRect(0, y + 43, W, 3);
            g.fillStyle(0xffffff, 0.05); g.fillRect(0, y + 2, W, 4);
            for (var k = 0; k < 4; k++) { var vx = ((i * 337 + k * 401) % W); g.lineStyle(2, 0x4a2a10, 0.35); g.strokeEllipse(vx, y + 22, 30, 10); }
        }
        // zócalo y piso
        g.fillStyle(0x3b2410, 1); g.fillRect(0, L.piso - 14, W, 14);
        g.fillStyle(0x5c3a1c, 1); g.fillRect(0, L.piso, W, H - L.piso);
        for (i = 0; i < 12; i++) { g.lineStyle(3, 0x3b2410, 0.5); g.lineBetween(i * 120 + 40, L.piso, i * 120 - 60, H); }
        // tablero de herramientas (agujeros + siluetas)
        g.fillStyle(0xc99a5b, 1); g.fillRoundedRect(292, 36, 190, 196, 12);
        g.lineStyle(6, 0x5c3a1c, 1); g.strokeRoundedRect(292, 36, 190, 196, 12);
        for (var py = 52; py < 226; py += 18) for (var px = 306; px < 478; px += 18) { g.fillStyle(0x7a5530, 0.7); g.fillCircle(px, py, 2.5); }
        g.fillStyle(0x495057, 1);
        g.fillRect(318, 60, 12, 92); g.fillRoundedRect(306, 52, 36, 18, 6);                        // martillo
        g.fillTriangle(360, 70, 450, 70, 450, 104); g.fillStyle(0x8b5a2b, 1); g.fillRoundedRect(440, 64, 26, 46, 8); // serrucho
        g.fillStyle(0x868e96, 1); g.fillRoundedRect(360, 140, 90, 14, 7); g.fillCircle(356, 147, 14); g.fillCircle(454, 147, 14); // llave
        g.fillStyle(0xd9480f, 1); g.fillRoundedRect(318, 176, 140, 34, 8);
        g.fillStyle(0xffe8cc, 1);
        this.add.text(388, 193, "TALLER", { fontFamily: FUENTE, fontSize: "22px", fontStyle: "bold", color: "#ffe8cc" }).setOrigin(0.5).setDepth(1);
        // banco de trabajo
        var b = L.banco;
        g.fillStyle(0x3b2410, 1); g.fillRect(b.x0 + 30, b.y + 30, 34, L.piso - b.y - 30); g.fillRect(b.x1 - 64, b.y + 30, 34, L.piso - b.y - 30);
        g.fillStyle(0x4a2e14, 1); g.fillRect(b.x0 + 40, b.y + 110, b.x1 - b.x0 - 80, 20);
        g.fillStyle(0xa86b32, 1); g.fillRoundedRect(b.x0, b.y, b.x1 - b.x0, 34, 8);
        g.fillStyle(0xd19456, 1); g.fillRoundedRect(b.x0, b.y, b.x1 - b.x0, 12, 6);
        g.lineStyle(4, 0x5c3a1c, 1); g.strokeRoundedRect(b.x0, b.y, b.x1 - b.x0, 34, 8);
        // estantería detrás de los cajones
        g.fillStyle(0x4a2e14, 1); g.fillRoundedRect(992, 116, 280, 472, 18);
        g.lineStyle(6, 0x2b1a0a, 1); g.strokeRoundedRect(992, 116, 280, 472, 18);
        this.fondoG = g;
        // polea con correa (gira con la actividad) y pistón
        this.poleaA = this.add.graphics().setDepth(2).setPosition(66, 352);
        this.poleaB = this.add.graphics().setDepth(2).setPosition(186, 344);
        [this.poleaA, this.poleaB].forEach(function (p, j) {
            var r = j ? 22 : 30;
            p.fillStyle(0x868e96, 1); p.fillCircle(0, 0, r); p.lineStyle(4, 0x343a40, 1); p.strokeCircle(0, 0, r);
            for (var q = 0; q < 6; q++) { var a = q * Math.PI / 3; p.lineStyle(4, 0x495057, 1); p.lineBetween(0, 0, Math.cos(a) * (r - 4), Math.sin(a) * (r - 4)); }
            p.fillStyle(0xffd43b, 1); p.fillCircle(0, 0, 6);
        });
        this.correaG = this.add.graphics().setDepth(1);
        // lámparas colgantes
        this.lamparas = [380, 590, 800].map(function (x, j) {
            var cable = escena.add.graphics().setDepth(3);
            var luz = escena.img("resplandor", x, 120, 1.6).setDepth(3).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffe8a3).setAlpha(0.35);
            var pant = escena.img("foco", x, 92, 0.8).setDepth(4);
            return { x: x, cable: cable, luz: luz, pant: pant, f: j * 1.7 };
        });
        // cono de luz sobre el banco y capa de luz ambiental
        this.cono = this.add.graphics().setDepth(5).setBlendMode(Phaser.BlendModes.ADD);
        this.capaLuz = this.add.graphics().setDepth(6);
        this.scanG = this.add.graphics().setDepth(45);
        // aserrín que flota
        this.motas = [];
        for (i = 0; i < 36; i++) {
            var m = this.img("aserrin", Math.random() * W, Math.random() * L.piso, 0.35 + Math.random() * 0.4).setDepth(7).setTint(POLVO[i % 4]).setAlpha(0.5);
            this.motas.push({ im: m, v: 8 + Math.random() * 18, f: Math.random() * 6, a: Math.random() * Math.PI * 2 });
        }
    };

    // ------------------------------------------------------------------ microscopio y fricciómetro

    P.crearInstrumentos = function () {
        var L = this.L, mi = L.micro, me = L.medidor;
        var g = this.add.graphics().setDepth(10);
        // microscopio: ojo de buey de latón con tornillos
        g.fillStyle(0x2b1a0a, 0.5); g.fillCircle(mi.x + 6, mi.y + 8, mi.r + 18);
        g.fillStyle(0xd4a017, 1); g.fillCircle(mi.x, mi.y, mi.r + 16);
        g.lineStyle(5, 0x7c4a03, 1); g.strokeCircle(mi.x, mi.y, mi.r + 16); g.strokeCircle(mi.x, mi.y, mi.r + 2);
        for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4; g.fillStyle(0x7c4a03, 1); g.fillCircle(mi.x + Math.cos(a) * (mi.r + 9), mi.y + Math.sin(a) * (mi.r + 9), 4); }
        g.fillStyle(0x1b120a, 1); g.fillCircle(mi.x, mi.y, mi.r);
        this.vistaMon = this.add.image(mi.x, mi.y, "vistaLupa").setDepth(11).setDisplaySize(mi.r * 2, mi.r * 2).setAlpha(0.45);
        this.microRot = this.texto(mi.x, mi.y + mi.r + 30, "MICROSCOPIO", 20, "#fff3bf", "#5c2c06").setDepth(12);
        this.microInfo = this.texto(mi.x, mi.y + mi.r - 18, "", 16, "#ffffff", "#1b120a").setDepth(12);
        // fricciómetro: caja metálica con dial semicircular de colores
        g.fillStyle(0x2b1a0a, 0.5); g.fillRoundedRect(me.x - me.r - 26, me.y - me.r - 30, me.r * 2 + 58, me.r + 108, 22);
        g.fillStyle(0x495057, 1); g.fillRoundedRect(me.x - me.r - 30, me.y - me.r - 36, me.r * 2 + 60, me.r + 108, 22);
        g.lineStyle(5, 0x212529, 1); g.strokeRoundedRect(me.x - me.r - 30, me.y - me.r - 36, me.r * 2 + 60, me.r + 108, 22);
        g.fillStyle(0xfff9db, 1); g.beginPath(); g.arc(me.x, me.y, me.r, Math.PI, 0); g.closePath(); g.fillPath();
        var zonas = [0x339af0, 0xf783ac, 0xfcc419, 0x9c6b3f, 0xf08c00];
        zonas.forEach(function (c, k) {
            g.lineStyle(16, c, 1);
            g.beginPath(); g.arc(me.x, me.y, me.r - 12, Math.PI + k * Math.PI / 5 + 0.02, Math.PI + (k + 1) * Math.PI / 5 - 0.02); g.strokePath();
        });
        for (var t = 0; t <= 10; t++) { var ang = Math.PI + t * Math.PI / 10; g.lineStyle(3, 0x343a40, 1); g.lineBetween(me.x + Math.cos(ang) * (me.r - 30), me.y + Math.sin(ang) * (me.r - 30), me.x + Math.cos(ang) * (me.r - 40), me.y + Math.sin(ang) * (me.r - 40)); }
        this.add.text(me.x - me.r + 22, me.y - 8, "resbala", { fontFamily: FUENTE, fontSize: "13px", fontStyle: "bold", color: "#1864ab" }).setOrigin(0, 1).setDepth(11);
        this.add.text(me.x + me.r - 22, me.y - 8, "raspa", { fontFamily: FUENTE, fontSize: "13px", fontStyle: "bold", color: "#a63d00" }).setOrigin(1, 1).setDepth(11);
        this.medRot = this.texto(me.x, me.y - me.r - 18, "FRICCIÓMETRO", 19, "#fff3bf", "#212529").setDepth(12);
        this.medInfo = this.texto(me.x, me.y + 50, "", 17, "#ffffff", "#212529").setDepth(12);
        this.agujaG = this.add.graphics().setDepth(12);
        this.instrG = g;
    };

    P.dibujarInstrumentos = function (dt) {
        var a = this.amb, me = this.L.medidor, g = this.agujaG, t = this.t;
        var objetivo = a.calib > 0.05 ? 0.5 + Math.sin(t * 18) * 0.4 * a.calib : this.medClase ? FRICCION[this.medClase] * Math.min(1, a.friccion * 1.6) : 0;
        if (a.fiesta) objetivo = 0.5 + Math.sin(t * 4) * 0.45;
        a.aguja = lerp(a.aguja, objetivo + (a.friccion > 0.1 ? Math.sin(t * 50) * 0.02 * a.friccion : 0), 1 - Math.exp(-dt * 6));
        var ang = Math.PI + clamp(a.aguja, 0, 1) * Math.PI;
        g.clear();
        g.lineStyle(6, 0xc92a2a, 1); g.lineBetween(me.x, me.y, me.x + Math.cos(ang) * (me.r - 18), me.y + Math.sin(ang) * (me.r - 18));
        g.fillStyle(0x212529, 1); g.fillCircle(me.x, me.y, 11); g.fillStyle(0xffd43b, 1); g.fillCircle(me.x, me.y, 5);
        // cinco luces de fricción
        var n = Math.round(clamp(a.aguja, 0, 1) * 5 * Math.min(1, a.friccion * 3 + (a.fiesta ? 1 : 0)));
        for (var k = 0; k < 5; k++) {
            var on = k < n;
            var c = a.calib > 0.05 ? 0xffd43b : a.fiesta ? hsv(k / 5 + a.hue, 0.6, 1) : [0x69db7c, 0x69db7c, 0xffd43b, 0xff922b, 0xff6b6b][k];
            g.fillStyle(on || a.fiesta ? c : 0x343a40, 1); g.fillCircle(me.x - 64 + k * 32, me.y + 22, 10);
            if (on) { g.fillStyle(0xffffff, 0.6); g.fillCircle(me.x - 67 + k * 32, me.y + 19, 3); }
        }
    };

    P.textosInstrumentos = function () {
        var o = this.actual, a = this.amb, lp = this.lupa;
        var tm = lp.sobre ? "¡AMPLIANDO!" : lp.agarrada ? "BUSCANDO…" : "";
        var te, col = "#ffffff";
        if (a.calib > 0.05) { te = "CALIBRANDO…"; col = "#ffd43b"; }
        else if (o && o.ex && o.ex.completo) { te = "¡ANÁLISIS LISTO!"; col = "#8ce99a"; }
        else if (a.scan > 0.1 && o && o.ex) te = "MIDIENDO " + Math.round(R.avance(o.ex) * 100) + "%";
        else if (mecanica() === "rampa" && this.rampaG.visible) te = Math.round(this.rampaT.ang * 180 / Math.PI) + "° DE RAMPA";
        else te = o ? "LISTO PARA MEDIR" : "EN ESPERA";
        if (this.microInfo.text !== tm) this.microInfo.setText(tm);
        if (this.medInfo.text !== te || this.medInfo.style.color !== col) this.medInfo.setText(te).setColor(col);
    };

    // ------------------------------------------------------------------ cajones clasificadores

    P.crearCajones = function () {
        var self = this;
        this.cajones = this.L.cajones.map(function (d) {
            var m = { clase: d.clase, d: d, cont: self.add.container(d.x, d.y).setDepth(22), on: false, hover: 0, hoverObj: 0, sacude: 0, brillo: 0, verde: 0, amarillo: 0, oro: 0, pulsa: 0, abre: 0, minis: [], esc: 1 };
            m.hueco = self.add.graphics();
            m.halo = self.img("resplandor", 0, 0, 1.4).setBlendMode(Phaser.BlendModes.ADD).setTint(COL[d.clase].fondo).setAlpha(0);
            m.frente = self.add.container(0, 0);
            m.bg = self.add.graphics();
            m.ico = self.img(ICONO[d.clase], -d.w / 2 + 48, 0, 0.56);
            m.txt = self.texto(8, 2, NOMBRE[d.clase], 23, "#ffffff", "#" + COL[d.clase].borde.toString(16).padStart(6, "0"));
            m.marca = self.add.graphics();
            m.frente.add([m.bg, m.ico, m.txt, m.marca]);
            m.cont.add([m.hueco, m.halo, m.frente]);
            self.dibujarCajon(m);
            return m;
        });
    };

    P.dibujarCajon = function (m) {
        var d = m.d, w = d.w, h = d.h, c = COL[m.clase], g = m.bg;
        m.hueco.clear();
        m.hueco.fillStyle(0x1b0f04, 1); m.hueco.fillRoundedRect(-w / 2 - 4, -h / 2 - 2, w + 8, h + 4, 14);
        g.clear();
        g.fillStyle(0x000000, 0.3); g.fillRoundedRect(-w / 2 + 4, -h / 2 + 6, w, h, 16);
        g.fillStyle(c.borde, 1); g.fillRoundedRect(-w / 2, -h / 2 + 5, w, h, 16);
        g.fillStyle(c.fondo, 1); g.fillRoundedRect(-w / 2, -h / 2, w, h - 4, 16);
        // vetas de madera pintada
        g.lineStyle(2, 0xffffff, 0.16);
        for (var i = 0; i < 4; i++) { var yy = -h / 2 + 12 + i * 18; g.lineBetween(-w / 2 + 10, yy, w / 2 - 10, yy + 3); }
        g.lineStyle(4, 0xffffff, 0.9); g.strokeRoundedRect(-w / 2, -h / 2, w, h - 4, 16);
        // tirador de latón
        g.fillStyle(0x7c4a03, 1); g.fillRoundedRect(w / 2 - 34, -14, 16, 28, 8);
        g.fillStyle(0xffd43b, 1); g.fillRoundedRect(w / 2 - 31, -11, 10, 22, 5);
        // candado mientras no se puede elegir
        if (!m.on) {
            g.fillStyle(0x1b0f04, 0.4); g.fillRoundedRect(-w / 2, -h / 2, w, h - 4, 16);
            g.fillStyle(0x1b0f04, 0.85); g.fillCircle(w / 2 - 14, -h / 2 + 12, 17);
            g.lineStyle(4, 0xffffff, 0.95); g.beginPath(); g.arc(w / 2 - 14, -h / 2 + 8, 6, Math.PI, 0); g.strokePath();
            g.fillStyle(0xffffff, 0.95); g.fillRoundedRect(w / 2 - 23, -h / 2 + 8, 18, 13, 3);
        }
    };

    P.colocarMinis = function (m) {
        var n = m.minis.length;
        m.minis.forEach(function (mi, i) {
            mi.x = m.d.x - 40 + (i - (n - 1) / 2) * 30;
            mi.y = m.d.y - m.d.h / 2 + 2;
        });
    };

    P.cajonEn = function (x, y) {
        for (var i = 0; i < this.cajones.length; i++) {
            var d = this.cajones[i].d;
            if (Math.abs(x - d.x) < d.w / 2 + 6 && Math.abs(y - d.y) < d.h / 2 + 5) return this.cajones[i];
        }
        return null;
    };
    P.cajon = function (clase) { return this.cajones.filter(function (m) { return m.clase === clase; })[0]; };

    P.encenderCajones = function (on) {
        var self = this;
        this.cajones.forEach(function (m, i) {
            if (on && !m.on) self.time.delayedCall(i * 90, function () { m.brillo = 1; m.esc = 1.08; });
            m.on = !!on;
            self.dibujarCajon(m);
        });
        if (on) sonar("cajonesListos");
    };

    /** El cajón se abre (el frente sale a la izquierda) y vuelve a cerrarse. */
    P.abrirCajon = function (m, ms) {
        sonar("cajon");
        return this.tw({ targets: m, abre: 1, duration: 260, ease: "Back.Out", yoyo: true, hold: ms || 500 });
    };

    // ------------------------------------------------------------------ herramientas: bandeja, rampa, rueda, guante

    P.crearHerramientas = function () {
        var L = this.L;
        this.bandejaIm = this.img("bandejaMetal", L.bandeja.x, L.bandeja.y, 1).setDepth(9).setVisible(false);
        this.rampaG = this.add.graphics().setDepth(27).setVisible(false);
        this.palancaG = this.add.graphics().setDepth(24).setVisible(false);
        this.palancaIm = this.img("palanca", 0, 0, 0.78).setDepth(25).setVisible(false);
        this.rampaT = { v: 0, ang: 0, s: 70, vel: 0, tiron: 0, clicV: 0 };
        this.ruedaG = this.add.graphics().setDepth(33).setVisible(false);
        this.ruedaIm = this.img("rueda", L.rueda.x, L.rueda.y, 0.66).setDepth(34).setVisible(false);
        this.manivelaIm = this.img("manivela", 0, 0, 0.62).setDepth(36).setVisible(false);
        this.ruedaT = { ang: 0, vel: 0, agarrada: false, dy: 0, sac: 0, ultVel: 0, tic: 0, salto: 0 };
        // mano común de las demos (punta del dedo en el anillo azul); si no cargó, queda el guante dibujado
        this.manoComun = this.textures.exists("manoComun");
        this.guanteIm = this.manoComun
            ? this.add.image(0, 0, "manoComun").setOrigin(0.287, 0.181).setDepth(58).setVisible(false)
            : this.img("guante", 0, 0, 0.62).setDepth(58).setVisible(false);
        this.guanteT = { x: L.guante.x, y: L.guante.y, agarrado: false, dentro: false, dx: 0, dy: 0 };
        var pa = L.palanca, g = this.palancaG;
        g.fillStyle(0x2b1a0a, 0.9); g.fillRoundedRect(pa.x - 24, pa.y0 - 30, 48, pa.y1 - pa.y0 + 60, 24);
        g.lineStyle(4, 0xd19456, 1); g.strokeRoundedRect(pa.x - 24, pa.y0 - 30, 48, pa.y1 - pa.y0 + 60, 24);
        g.fillStyle(0x0b0703, 1); g.fillRoundedRect(pa.x - 8, pa.y0 - 12, 16, pa.y1 - pa.y0 + 24, 8);
        for (var k = 0; k <= 4; k++) { var yy = lerp(pa.y0, pa.y1, k / 4); g.fillStyle(k === 4 ? 0xff8787 : 0xffd43b, 1); g.fillRect(pa.x + 14, yy - 2, 14, 4); }
    };

    P.mostrarHerramientas = function (mec) {
        var ram = mec === "rampa", rue = mec === "rueda";
        this.bandejaIm.setVisible(mec === "frotar");
        this.rampaG.setVisible(ram); this.palancaG.setVisible(ram); this.palancaIm.setVisible(ram);
        this.ruedaG.setVisible(rue); this.ruedaIm.setVisible(rue); this.manivelaIm.setVisible(rue);
        this.guanteIm.setVisible(mec === "caja");
        this.guanteT.agarrado = false;
        this.ruedaT.agarrada = false;
    };

    P.geoRampa = function () {
        var r = this.L.rampa, a = this.rampaT.ang;
        var dir = { x: Math.cos(a), y: Math.sin(a) };
        return { a: a, B: { x: r.bx, y: r.by }, A: { x: r.bx - dir.x * r.largo, y: r.by - dir.y * r.largo }, dir: dir, nrm: { x: Math.sin(a), y: -Math.cos(a) } };
    };
    P.posRampa = function (o, s) {
        var Gm = this.geoRampa(), h = 16 + (o ? o.radio.y * o.s * 0.82 : 50);
        return { x: Gm.A.x + Gm.dir.x * s + Gm.nrm.x * h, y: Gm.A.y + Gm.dir.y * s + Gm.nrm.y * h };
    };

    P.dibujarRampa = function () {
        var Gm = this.geoRampa(), g = this.rampaG, L = this.L;
        g.clear();
        var pieY = L.rampa.by + 6;
        g.fillStyle(0x495057, 1); g.fillRoundedRect(Gm.A.x + 10, Math.min(Gm.A.y + 8, pieY - 10), 22, Math.max(10, pieY - Gm.A.y - 8), 6);
        g.fillStyle(0xadb5bd, 1); g.fillRect(Gm.A.x + 16, Math.min(Gm.A.y + 10, pieY - 10), 6, Math.max(6, pieY - Gm.A.y - 14));
        g.fillStyle(0x343a40, 1); g.fillRoundedRect(Gm.A.x - 4, pieY - 6, 50, 16, 6);
        var e = 22, n = Gm.nrm, p1 = Gm.A, p2 = Gm.B;
        var q1 = { x: p1.x - n.x * e, y: p1.y - n.y * e }, q2 = { x: p2.x - n.x * e, y: p2.y - n.y * e };
        g.fillStyle(0x6e4120, 1); g.fillPoints([p1, p2, q2, q1], true);
        g.fillStyle(0xc98a4b, 1); g.fillPoints([p1, p2, { x: p2.x - n.x * 10, y: p2.y - n.y * 10 }, { x: p1.x - n.x * 10, y: p1.y - n.y * 10 }], true);
        g.lineStyle(4, 0xffe8cc, 1); g.lineBetween(p1.x, p1.y, p2.x, p2.y);
        for (var k = 1; k < 9; k++) {
            var u = k / 9, x = lerp(p1.x, p2.x, u), y = lerp(p1.y, p2.y, u);
            g.lineStyle(3, k % 2 ? 0xffd43b : 0x8a5228, 0.8); g.lineBetween(x, y + 2, x - n.x * 8, y - n.y * 8 + 2);
        }
        g.fillStyle(0xff8787, 1); g.fillPoints([p2, { x: p2.x + n.x * 46, y: p2.y + n.y * 46 }, { x: p2.x + n.x * 46 + Gm.dir.x * 14, y: p2.y + n.y * 46 + Gm.dir.y * 14 }, { x: p2.x + Gm.dir.x * 14, y: p2.y + Gm.dir.y * 14 }], true);
        g.fillStyle(0x212529, 1); g.fillCircle(p2.x, p2.y - 4, 12);
        g.fillStyle(0xffd43b, 1); g.fillCircle(p2.x, p2.y - 4, 5);
        if (Gm.a > 0.02) { g.lineStyle(3, 0xffd43b, 0.7); g.beginPath(); g.arc(p2.x, p2.y, 70, Math.PI, Math.PI + Gm.a); g.strokePath(); }
    };

    // ------------------------------------------------------------------ lupa de latón

    P.crearLupa = function () {
        this.lupa = { x: this.L.lupa.x, y: this.L.lupa.y, s: 0.62, agarrada: false, sobre: null, dx: 0, dy: 0 };
        this.lupaLente = this.add.image(0, 0, "vistaLupa").setDepth(80);
        this.lupaAro = this.img("lupaLaton", 0, 0, 0.62).setOrigin(92 / 200, 92 / 270).setDepth(81);
        this.lupaG = this.add.graphics().setDepth(82);
        this.lupaLuz = this.img("resplandor", 0, 0, 1).setDepth(43).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff3bf).setAlpha(0);
        this.dibujarVista();
    };

    P.radioLente = function () { return 66 * this.lupa.s; };
    P.lupaToca = function (x, y) {
        var lp = this.lupa;
        if (dist(x, y, lp.x, lp.y) < 84 * lp.s + 22) return true;
        return dist(x, y, lp.x + 60 * lp.s, lp.y + 120 * lp.s) < 30 + 30 * lp.s;
    };

    P.ventanaCaja = function (o) { return { x: o.cont.x + 80 * o.s, y: o.cont.y + 66 * o.s }; };

    P.bajoLente = function () {
        var lp = this.lupa;
        for (var i = this.objs.length - 1; i >= 0; i--) {
            var o = this.objs[i];
            if (o.estado !== "plataforma" && o.estado !== "demo") continue;
            if (o.tipo === "caja") { var v = this.ventanaCaja(o); if (dist(lp.x, lp.y, v.x, v.y) < 46) return o; continue; }
            if (this.toca(o, lp.x, lp.y, 6)) return o;
        }
        return null;
    };

    /** La vista ampliada: el dibujo real de la muestra aumentado y su micro-relieve (en la caja, solo el relieve). */
    P.dibujarVista = function () {
        var tex = this.vistaTex, ctx = tex.context, N = 256, o = this.lupa.sobre, t = this.t;
        ctx.clearRect(0, 0, N, N);
        ctx.save();
        ctx.beginPath(); ctx.arc(N / 2, N / 2, N / 2 - 1, 0, Math.PI * 2); ctx.clip();
        ctx.fillStyle = "#2b1a0a"; ctx.fillRect(0, 0, N, N);
        if (o) {
            var rl = this.radioLente();
            var M = o.especial ? 3.2 : 2.4;
            var sc = o.cont.scaleX || o.s || 1;
            var lx = (this.lupa.x - o.cont.x) / sc, ly = (this.lupa.y - o.cont.y) / sc;
            var rel = G.relieve(o.clase);
            if (o.tipo === "caja") {
                ctx.fillStyle = "#120a03"; ctx.fillRect(0, 0, N, N);
                if (rel) {
                    ctx.save(); ctx.globalAlpha = 0.95;
                    ctx.translate(-((lx * 4) % 256), -((ly * 4) % 256)); ctx.scale(1.4, 1.4);
                    ctx.fillStyle = ctx.createPattern(rel, "repeat"); ctx.fillRect(-256, -256, N + 512, N + 512);
                    ctx.restore();
                }
                ctx.fillStyle = "rgba(255,212,59,0.35)"; ctx.font = "bold 90px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
                ctx.fillText("?", N / 2, N / 2 + 6);
            } else {
                var src = G.lienzo(o.clave);
                if (src) {
                    var k = src.__escala, cxD = (src.width / k) / 2, cyD = (src.height / k) / 2;
                    var sr = rl / (sc * M) * k;
                    ctx.drawImage(src, (lx + cxD) * k - sr, (ly + cyD) * k - sr, sr * 2, sr * 2, 0, 0, N, N);
                    if (rel) {
                        ctx.save(); ctx.globalAlpha = o.especial ? 0.32 : 0.75;
                        ctx.translate(-((lx * 3) % 256), -((ly * 3) % 256));
                        ctx.fillStyle = ctx.createPattern(rel, "repeat"); ctx.fillRect(-256, -256, N + 512, N + 512);
                        ctx.restore();
                    }
                    if (o.especial) {
                        // luz rasante que barre los granos: cada grano proyecta su sombra y brilla
                        var bx = ((t * 90) % (N + 120)) - 60;
                        var gl = ctx.createLinearGradient(bx - 50, 0, bx + 50, 0);
                        gl.addColorStop(0, "rgba(255,240,200,0)"); gl.addColorStop(0.5, "rgba(255,240,200,0.35)"); gl.addColorStop(1, "rgba(255,240,200,0)");
                        ctx.fillStyle = gl; ctx.fillRect(0, 0, N, N);
                        ctx.strokeStyle = "rgba(255,146,43,0.9)"; ctx.lineWidth = 2;
                        for (var q = 0; q < 5; q++) {
                            var px = (Math.sin(q * 12.9898 + Math.floor(t * 1.5)) * 0.5 + 0.5) * (N - 60) + 30;
                            var py = (Math.sin(q * 78.233 + Math.floor(t * 1.5)) * 0.5 + 0.5) * (N - 60) + 30;
                            ctx.beginPath(); ctx.arc(px, py, 10 + Math.sin(t * 6 + q) * 3, 0, Math.PI * 2); ctx.stroke();
                        }
                    }
                }
            }
            // retícula de medición
            ctx.strokeStyle = "rgba(255,212,59,0.8)"; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(N / 2, 18); ctx.lineTo(N / 2, 58); ctx.moveTo(N / 2, N - 58); ctx.lineTo(N / 2, N - 18);
            ctx.moveTo(18, N / 2); ctx.lineTo(58, N / 2); ctx.moveTo(N - 58, N / 2); ctx.lineTo(N - 18, N / 2); ctx.stroke();
            ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(N / 2, N / 2, N / 2 - 12, t * 2, t * 2 + 1.2); ctx.stroke();
        } else {
            ctx.fillStyle = "rgba(255,232,163,0.18)";
            for (var j = 0; j < 7; j++) { ctx.beginPath(); ctx.arc(40 + j * 30, 128 + Math.sin(t * 2 + j) * 24, 5, 0, Math.PI * 2); ctx.fill(); }
        }
        var gr = ctx.createRadialGradient(N * 0.35, N * 0.3, 4, N / 2, N / 2, N / 2);
        gr.addColorStop(0, "rgba(255,255,255,0.32)"); gr.addColorStop(0.5, "rgba(255,255,255,0)"); gr.addColorStop(1, "rgba(90,50,10,0.45)");
        ctx.fillStyle = gr; ctx.fillRect(0, 0, N, N);
        ctx.restore();
        tex.refresh();
    };

    P.actualizarLupa = function (dt) {
        var lp = this.lupa, L = this.L, a = this.amb;
        if (!lp.agarrada) {
            var k = 1 - Math.exp(-dt * 7);
            lp.x = lerp(lp.x, L.lupa.x, k); lp.y = lerp(lp.y, L.lupa.y, k); lp.s = lerp(lp.s, 0.62, k);
        } else lp.s = lerp(lp.s, 0.86, 1 - Math.exp(-dt * 8));
        var antes = lp.sobre;
        lp.sobre = lp.agarrada ? this.bajoLente() : null;
        if (lp.sobre) {
            var o = lp.sobre;
            o.tLupa = (o.tLupa || 0) + dt;
            if (!o.lupaAvisada && o.tLupa > 0.5) { o.lupaAvisada = true; emitir("lupa", infoObj(o, { demo: this.demoActiva, caja: o.tipo === "caja" })); }
            if (Math.random() < dt * 6) this.chispas(lp.x + (Math.random() - 0.5) * 60, lp.y + (Math.random() - 0.5) * 60, "chispa", [0xffd43b, 0xffffff], 1, { vel: 30, vida: 0.6, s: 0.4, add: true, depth: 83 });
        }
        if (antes !== lp.sobre && lp.sobre) sonar("lupa");
        a.lupa = lerp(a.lupa, lp.sobre ? 1 : 0, 1 - Math.exp(-dt * 5));
        var rl = this.radioLente();
        var al = lerp(this.lupaLente.alpha, this.lupaOculta ? 0 : 1, 1 - Math.exp(-dt * 8));
        this.lupaLente.setAlpha(al).setPosition(lp.x, lp.y).setDisplaySize(rl * 2, rl * 2);
        this.lupaAro.setAlpha(al).setPosition(lp.x, lp.y).setRotation(lp.agarrada ? 0 : Math.sin(this.t * 1.5) * 0.04);
        this.escalar(this.lupaAro, lp.s);
        this.lupaLuz.setPosition(lp.x, lp.y).setAlpha(a.lupa * 0.6);
        this.escalar(this.lupaLuz, lp.s * 1.6);
        var g = this.lupaG;
        g.clear();
        if (!lp.agarrada && this.entradaOn && !this.demoActiva && !this.lupaOculta) {
            g.lineStyle(4, 0xffd43b, 0.35 + Math.sin(this.t * 4) * 0.25);
            g.strokeCircle(lp.x, lp.y, 84 * lp.s + 8 + Math.sin(this.t * 4) * 3);
        }
        this.dibujarVista();
        this.vistaMon.setAlpha(lerp(this.vistaMon.alpha, lp.sobre ? 1 : 0.45, 1 - Math.exp(-dt * 6)));
    };

    // ------------------------------------------------------------------ muestras

    P.crearObjeto = function (id, opciones) {
        opciones = opciones || {};
        var c = cfgObj(id);
        var o = {
            id: id, uid: id + "-" + Math.floor(Math.random() * 1e9), clase: c.clase, nombre: c.nombre || id, frase: c.frase,
            tipo: "simple", especial: c.especial || null, clave: claveDibujo(id),
            cont: this.add.container(-300, -300).setDepth(30),
            s: 0.95, sObj: 0.95, wob: 0, wobV: 0, squash: 0, comp: 0, vib: 0, salto: 0, brillo: 0, desliz: 0, deslizV: 0, inclin: 0, giro: 0,
            estado: "fuera", home: null, ex: null, demo: !!opciones.demo, errores: 0, energia: 0, rastro: [], ultR: null
        };
        o.sombra = this.img("sombraSuelo", 0, 104, 1).setAlpha(0.6);
        o.halo = this.img("resplandor", 0, 0, 1.7).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff3bf).setAlpha(0);
        o.cont.add([o.sombra, o.halo]);
        if (o.especial === "lija") {
            o.energiaG = this.add.graphics();
            o.cuerpo = this.img(o.clave, 0, 0, 1);
            o.rastroG = this.add.graphics();
            o.cont.add([o.energiaG, o.cuerpo, o.rastroG]);
            o.radio = { x: 140, y: 104 };
            o.sombra.setPosition(0, 100).setScale(1.5 / kz("sombraSuelo"), 1 / kz("sombraSuelo"));
        } else {
            o.cuerpo = this.img(o.clave, 0, 0, 1);
            o.cont.add(o.cuerpo);
            o.radio = { x: 104, y: 100 };
        }
        o.brilloIm = this.img("resplandor", -30, -30, 0.6).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
        o.cont.add(o.brilloIm);
        o.cont.setScale(o.s);
        this.objs.push(o);
        return o;
    };

    P.meterEnCaja = function (o) {
        o.tipo = "caja";
        o.cuerpo.setVisible(false);
        o.cajaIm = this.img("caja", 0, 0, 1);
        o.cont.addAt(o.cajaIm, 2);
        o.sombra.setPosition(0, 118).setScale(1.6 / kz("sombraSuelo"), 1 / kz("sombraSuelo"));
        o.radio = { x: 150, y: 128 };
        o.s = o.sObj = 0.9;
        o.cont.setScale(o.s);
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
        var rx = o.radio.x * o.s + (margen || 0), ry = o.radio.y * o.s + (margen || 0);
        var dx = (x - o.cont.x) / rx, dy = (y - o.cont.y) / ry;
        return dx * dx + dy * dy < 1;
    };

    // ------------------------------------------------------------------ cómo responde cada cualidad al frotarla

    /** Lee el fricciómetro y el taller: la muestra c se está midiendo con intensidad d. */
    P.medir = function (c, d, k) {
        var a = this.amb;
        a.act = Math.min(1, a.act + d * 0.004);
        a.scan = 1;
        a.friccion = Math.min(1, a.friccion + d * (k || 0.006));
        a.remolino = Math.min(1, a.remolino + d * 0.004);
        a.tinte = COL[c].claro;
        this.medClase = c;
    };

    P.reaccionar = function (o, x, y, dx, dy, fuerza) {
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d < 0.5) return 0;
        var c = o.clase;
        this.medir(c, d, o.especial ? 0.012 : 0.006);
        if (o.especial === "lija") return this.reaccionLija(o, x, y, dx, dy, d);
        var f = fuerza || 1;
        if (c === "suave") { o.squash = Math.min(0.07, o.squash + d * 0.0007); o.wobV += clamp(dx, -30, 30) * 0.0015; }
        else if (c === "aspero") o.vib = Math.min(1, o.vib + d * 0.01 * f);
        else if (c === "liso") { o.deslizV += clamp(dx, -30, 30) * 0.05; o.brillo = Math.min(1, o.brillo + d * 0.006); }
        else if (c === "rugoso") {
            o.tope = (o.tope || 0) + d;
            if (o.tope > 34) { o.tope = 0; o.salto = Math.max(o.salto, 0.35); sonar("tac"); this.chispas(x, y, "aserrin", [0xa47148, 0x7a5531, 0xd4a373], 2, { vel: 110, grav: 380, vida: 0.7, s: 0.7, giro: 4 }); }
            o.vib = Math.min(0.5, o.vib + d * 0.003);
        } else o.squash = Math.min(0.22, o.squash + d * 0.0024 * f);
        this.acumOnda = (this.acumOnda || 0) + d;
        if (this.acumOnda > 60) { this.acumOnda = 0; this.onda1(x, y, COL[c].fondo); }
        this.acumP = (this.acumP || 0) + d;
        if (this.acumP > 22) {
            this.acumP = 0;
            if (c === "suave") this.chispas(x, y, "hebra", [0xffffff, 0xffdeeb, 0xfcc2d7], 1, { vel: 40, sube: 30, vida: 1.1, s: 0.45, giro: 1 });
            else if (c === "aspero") this.chispas(x, y, "aserrin", [0x8a5228, 0xc9a27e, 0x5c3d1e], 3, { vel: 130, grav: 420, vida: 0.6, s: 0.45, giro: 5 });
            else if (c === "liso") this.chispas(x, y, "chispa", [0xffffff, 0xa5d8ff, 0xd0ebff], 1, { vel: 120, ang: Math.atan2(dy, dx), abre: 0.4, vida: 0.5, s: 0.55, add: true });
            else if (c === "esponjoso") this.chispas(x, y, "pompa", [0xffffff, 0xfff3bf, 0xffe066], 2, { vel: 60, sube: 50, vida: 1, s: 0.8 });
        }
        sonar({ suave: "fluff", aspero: "rasp", liso: "fiu", rugoso: "corteza", esponjoso: "squeak" }[c]);
        sonar("escaneo");
        return d;
    };

    /**
     * La lija frotada: la hoja se corre y vibra hacia donde va el dedo, queda el rastro más claro, salta polvo de madera
     * marrón y dorado en la dirección del frotado (una parte cae despacio a la bandeja) y suena ¡rasc-rasc! según la
     * velocidad. Todo sale del movimiento real (x, y, dx, dy).
     */
    P.reaccionLija = function (o, x, y, dx, dy, d) {
        var v = clamp(d / 22, 0, 1), ang = Math.atan2(dy, dx);
        o.vib = Math.min(1, o.vib + 0.25 + v * 0.4);
        o.deslizV += clamp(dx, -24, 24) * 0.035;
        o.wobV += clamp(dx, -24, 24) * 0.0006;
        o.energia = Math.max(o.energia, 0.55 + v * 0.45);
        var lx = (x - o.cont.x) / o.s, ly = (y - o.cont.y) / o.s;
        if (o.ultR && dist(lx, ly, o.ultR.x, o.ultR.y) < 70) o.rastro.push({ x0: o.ultR.x, y0: o.ultR.y, x1: lx, y1: ly, t: this.t, w: 12 + v * 10 });
        if (o.rastro.length > 90) o.rastro.splice(0, o.rastro.length - 90);
        o.ultR = { x: lx, y: ly };
        this.acumOnda = (this.acumOnda || 0) + d;
        if (this.acumOnda > 46) { this.acumOnda = 0; this.onda1(x, y, 0xff922b, 0.16); }
        this.acumP = (this.acumP || 0) + d;
        if (this.acumP > 14) {
            this.acumP = 0;
            var piso = this.L.bandeja.y - 22;
            this.chispas(x, y, "aserrin", POLVO, 1 + Math.round(v * 3), { vel: 50 + v * 150, ang: ang, abre: 1.3, grav: 150, vida: 1.6, s: 0.32, giro: 5, piso: piso });
            this.chispas(x, y, "punto", [0xc98a4b, 0xe0b070], 1, { vel: 20, ang: ang, abre: 2.5, grav: 35, sube: 10, vida: 2, s: 0.35, piso: piso });
            if (Math.random() < 0.35 + v * 0.4) this.chispas(x, y, "chispa", [0xffd43b, 0xfff3bf], 1, { vel: 90, ang: ang + Math.PI, abre: 1, vida: 0.4, s: 0.35, add: true });
        }
        sonar("rascRasc", v);
        sonar("escaneo");
        return d * (0.7 + v * 0.3);
    };

    P.onda1 = function (x, y, tinte, s) {
        var im = this.img("aro", x, y, s || 0.25).setDepth(46).setTint(tinte || 0xffd43b).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.9);
        this.tw({ targets: im, scaleX: im.scaleX * 4, scaleY: im.scaleY * 4, alpha: 0, duration: 700, ease: "Cubic.Out", onComplete: function () { im.destroy(); } });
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
            this.parts.push({ im: im, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.sube || 0), g: o.grav || 0, vida: (o.vida || 1) * (0.7 + Math.random() * 0.5), t: 0, giro: (Math.random() - 0.5) * (o.giro || 0), piso: o.piso ? o.piso + Math.random() * 14 : 0 });
        }
    };
    P.confeti = function (x, y, n) {
        this.chispas(x, y, "papelito", [0xff6b6b, 0xffd43b, 0x51cf66, 0x339af0, 0xcc5de8, 0xff922b, 0xf783ac], n || 40, { vel: 440, ang: -Math.PI / 2, abre: 2.4, grav: 540, vida: 2.2, s: 1.1, giro: 9, disp: 30, depth: 90 });
    };
    P.estrellas = function (x, y, n, tintes) {
        this.chispas(x, y, "estrella", tintes || [0xffd43b, 0xfff3bf, 0xffe066], n || 10, { vel: 220, vida: 1.1, s: 0.7, giro: 5, grav: 120, depth: 90 });
    };

    // ------------------------------------------------------------------ estados y entrada

    P.puede = function (accion) { return R.puede(this.estado, accion); };
    P.cambiarEstado = function (n) { if (R.esEstado(n)) this.estado = n; };

    P.perilla = function () {
        var L = this.L, ru = this.ruedaT;
        return { x: L.rueda.x + Math.cos(ru.ang - Math.PI / 2) * 56, y: L.rueda.y + ru.dy + Math.sin(ru.ang - Math.PI / 2) * 56 };
    };
    P.yPalanca = function () { var pa = this.L.palanca; return lerp(pa.y0, pa.y1, this.rampaT.v); };
    P.puntaGuante = function () { return { x: this.guanteT.x, y: this.guanteT.y - 46 }; };

    P.bajar = function (x, y, id, demo) {
        if (this.puntero) return;
        if (!demo && (!this.entradaOn || this.demoActiva)) return;
        this.tQuieto = 0;
        this.ayudaVisible = false;
        this.ayudaG.clear();
        var mec = mecanica(), L = this.L, o = this.actual;
        var p = { id: id, x: x, y: y, demo: !!demo, que: null };
        // 1. lupa (nunca clasifica)
        if (this.puede("lupa") && this.lupaToca(x, y)) {
            p.que = "lupa";
            this.lupa.agarrada = true;
            this.lupa.dx = this.lupa.x - x; this.lupa.dy = this.lupa.y - y;
            sonar("agarrar");
            this.puntero = p;
            return;
        }
        // 2. cajones: solo con el análisis listo y nunca durante una animación
        var m = this.cajonEn(x, y);
        if (m) {
            if (this.puede("elegir")) { this.elegir(m); return; }
            if (this.estado === "exploracion") this.avisar(mec === "frotar" ? "explora" : mec, m);
            return;
        }
        // 3. según la mecánica del nivel
        if (mec === "rampa") {
            if (this.puede("inclinar") && dist(x, y, L.palanca.x, this.yPalanca()) < 78) { p.que = "palanca"; p.dy = this.yPalanca() - y; sonar("agarrar"); this.puntero = p; }
            else if (o && this.toca(o, x, y, 10) && this.estado === "exploracion") this.avisar("rampa");
            else if (!demo) emitir("toqueVacio", {});
            return;
        }
        if (mec === "rueda") {
            var pr = this.perilla();
            if (this.puede("girar") && (dist(x, y, pr.x, pr.y) < 70 || dist(x, y, L.rueda.x, L.rueda.y) < L.rueda.r + 30)) {
                p.que = "rueda"; p.px = x; p.py = y;
                this.ruedaT.agarrada = true; this.ruedaT.vel = 0;
                sonar("agarrar");
                this.puntero = p;
            } else if (o && this.toca(o, x, y, 10) && this.estado === "exploracion") this.avisar("rueda");
            else if (!demo) emitir("toqueVacio", {});
            return;
        }
        if (mec === "caja") {
            var gt = this.guanteT;
            if (this.puede("tantear") && (dist(x, y, gt.x, gt.y) < 80 || (o && this.toca(o, x, y, 10)))) {
                p.que = "guante";
                if (dist(x, y, gt.x, gt.y) < 80) { gt.dx = gt.x - x; gt.dy = gt.y - y; } else { gt.dx = 0; gt.dy = 46; gt.x = x; gt.y = y + 46; }
                gt.agarrado = true;
                sonar("agarrar");
                this.puntero = p;
            } else if (!demo) emitir("toqueVacio", {});
            return;
        }
        if (o && this.puede("frotar") && this.toca(o, x, y, 14)) {
            p.que = "frotar"; p.o = o; p.c = { x: x, y: y };
            o.ultR = null;
            this.puntero = p;
        } else if (!demo) emitir("toqueVacio", {});
    };

    P.mover = function (x, y, id) {
        var p = this.puntero;
        if (!p) {
            if (this.entradaOn) { var mh = this.cajonEn(x, y); this.cajones.forEach(function (m) { m.hoverObj = m === mh ? 1 : 0; }); }
            return;
        }
        if (p.id !== id) return;
        var dx = x - p.x, dy = y - p.y;
        p.x = x; p.y = y;
        if (!p.demo) this.tQuieto = 0;
        if (p.que === "lupa") { this.lupa.x = x + this.lupa.dx; this.lupa.y = y + this.lupa.dy; return; }
        if (p.que === "palanca") { this.moverPalanca(y + p.dy); return; }
        if (p.que === "rueda") {
            if (dist(x, y, this.L.rueda.x, this.L.rueda.y) > 18) this.girarRueda(R.giro(this.L.rueda.x, this.L.rueda.y, p.px, p.py, x, y));
            p.px = x; p.py = y;
            return;
        }
        if (p.que === "guante") { this.moverGuante(x, y, dx, dy); return; }
        if (p.que === "frotar" && p.o) {
            if (p.o.especial === "lija") { this.frotarLija(p); return; }
            if (this.toca(p.o, x, y, 30)) this.explorarObjeto(p.o, this.reaccionar(p.o, x, y, dx, dy));
        }
    };

    P.subir = function (x, y, id) {
        var p = this.puntero;
        if (!p || p.id !== id) return;
        this.puntero = null;
        if (p.que === "lupa") { this.lupa.agarrada = false; sonar("soltar"); return; }
        if (p.que === "rueda") { this.ruedaT.agarrada = false; this.ruedaT.vel = this.ruedaT.ultVel; return; }
        if (p.que === "guante") { this.guanteT.agarrado = false; this.guanteT.dentro = false; sonar("soltar"); return; }
        if (p.que === "frotar" && p.o) p.o.ultR = null;
    };

    // ------------------------------------------------------------------ exploración

    P.explorarObjeto = function (o, cuanto, via) {
        if (!o || !o.ex) return;
        var r = R.explorar(o.ex, cuanto);
        if (r.primera) emitir("explora", infoObj(o, { primera: true, avance: r.avance, via: via || mecanica(), demo: this.demoActiva }));
        else if (r.avance >= 0.6 && !o.avisoMitad) { o.avisoMitad = true; emitir("explora", infoObj(o, { avance: r.avance, mitad: true, demo: this.demoActiva })); }
        if (r.completo && !this.demoActiva) this.analisisListo(o);
    };

    P.analisisListo = function (o) {
        if (this.estado !== "exploracion") return;
        this.cambiarEstado("analisis");
        this.encenderCajones(true);
        o.brillo = 1;
        this.amb.flash = 0.35;
        this.estrellas(o.cont.x, o.cont.y - 60, 10);
        emitir("analisisListo", infoObj(o));
    };

    /** El punto de contacto con la lija va «pesado» detrás del dedo (resistencia visual) y es el que raspa. */
    P.frotarLija = function (p) {
        var o = p.o;
        if (!p.c) p.c = { x: p.x, y: p.y };
        var nx = lerp(p.c.x, p.x, 0.3), ny = lerp(p.c.y, p.y, 0.3);
        var dx = nx - p.c.x, dy = ny - p.c.y;
        p.c.x = nx; p.c.y = ny;
        if (!this.toca(o, nx, ny, 24)) { o.ultR = null; return; }
        this.explorarObjeto(o, this.reaccionar(o, nx, ny, dx, dy));
    };

    P.moverPalanca = function (y) {
        var pa = this.L.palanca, rp = this.rampaT;
        var v = clamp((y - pa.y0) / (pa.y1 - pa.y0), 0, 1);
        if (Math.abs(v - rp.clicV) > 0.08) { rp.clicV = v; sonar("clic"); }
        rp.v = v;
    };

    P.girarRueda = function (d) {
        var ru = this.ruedaT, o = this.actual;
        if (Math.abs(d) > 1) return;
        ru.ang += d;
        ru.ultVel = d / Math.max(0.016, this.dtUlt || 0.016);
        ru.tic += Math.abs(d);
        if (ru.tic > 0.5) { ru.tic = 0; sonar("trinquete"); }
        if (o && o.estado === "plataforma" && this.puede("girar")) this.rozarRueda(o, Math.abs(d));
    };

    /** La rueda abrasiva roza la muestra: chispas y polvo, brillo y resbalón, saltos, pelusa o hundimiento. */
    P.rozarRueda = function (o, cant) {
        if (cant <= 0) return;
        var L = this.L, c = o.clase, ru = this.ruedaT;
        var cx = L.rueda.x - L.rueda.r + 4, cy = L.rueda.y + ru.dy;
        var v = clamp(cant * 6, 0, 1);
        this.medir(c, cant * 60, c === "aspero" ? 0.015 : 0.007);
        var dir = ru.ultVel >= 0 ? 1 : -1;
        if (c === "aspero") {
            o.vib = 1; ru.sac = 1;
            if (Math.random() < 0.5 + v) this.chispas(cx, cy, "chispa", [0xffd43b, 0xff922b, 0xffffff], 1 + Math.round(v * 2), { vel: 220, ang: dir > 0 ? Math.PI * 0.6 : -Math.PI * 0.6, abre: 0.8, grav: 380, vida: 0.5, s: 0.35, add: true });
            if (Math.random() < 0.6) this.chispas(cx, cy, "aserrin", POLVO, 1 + Math.round(v * 2), { vel: 120, ang: Math.PI * 0.55, abre: 1, grav: 260, vida: 1.2, s: 0.3, giro: 5, piso: L.banco.y - 4 });
            sonar("amolar", v);
        } else if (c === "liso") {
            o.brillo = Math.min(1, o.brillo + cant * 2);
            o.deslizV += dir * cant * 30;
            if (Math.random() < 0.4) this.chispas(cx, cy, "chispa", [0xffffff, 0xa5d8ff], 1, { vel: 140, ang: -Math.PI / 2 * dir, abre: 0.6, vida: 0.45, s: 0.5, add: true });
            sonar("fiu");
        } else if (c === "rugoso") {
            ru.bache = (ru.bache || 0) + cant;
            if (ru.bache > 0.7) { ru.bache = 0; ru.salto = 1; o.salto = 0.4; sonar("tac"); this.chispas(cx, cy, "aserrin", [0xa47148, 0x7a5531, 0xd4a373], 2, { vel: 110, grav: 380, vida: 0.7, s: 0.6, giro: 4 }); }
        } else if (c === "suave") {
            o.wobV += dir * cant * 0.25;
            o.squash = Math.min(0.07, o.squash + cant * 0.05);
            if (Math.random() < 0.35) this.chispas(cx, cy, "hebra", [0xffffff, 0xffdeeb, 0xfcc2d7], 1, { vel: 50, sube: 40, vida: 1.2, s: 0.45, giro: 1 });
            sonar("fluff");
        } else {
            o.comp = Math.min(0.2, (o.comp || 0) + cant * 0.12);
            if (Math.random() < 0.3) this.chispas(cx, cy, "pompa", [0xffffff, 0xfff3bf], 1, { vel: 60, sube: 50, vida: 1, s: 0.8 });
            sonar("squeak");
        }
        if (Math.random() < cant * 2) this.onda1(cx, cy, COL[c].fondo, 0.2);
        sonar("escaneo");
        this.explorarObjeto(o, cant, "rueda");
    };

    P.moverGuante = function (x, y, dx, dy) {
        var gt = this.guanteT, o = this.actual;
        gt.x = x + gt.dx; gt.y = y + gt.dy;
        if (!o || o.tipo !== "caja" || o.estado !== "plataforma") return;
        var pt = this.puntaGuante();
        var hx = o.cont.x, hy = o.cont.y + 6 * o.s;
        var dentro = Math.pow((pt.x - hx) / (62 * o.s), 2) + Math.pow((pt.y - hy) / (46 * o.s), 2) < 1;
        if (dentro && !gt.dentro) sonar("guante");
        gt.dentro = dentro;
        if (!dentro || !this.puede("tantear")) return;
        var d = this.reaccionar(o, pt.x, pt.y, dx, dy, 0.8);
        this.acumCaja = (this.acumCaja || 0) + d;
        if (this.acumCaja > 40) {
            this.acumCaja = 0;
            var c = o.clase;
            if (c === "aspero") { this.chispas(hx, hy - 30, "aserrin", POLVO, 3, { vel: 120, ang: -Math.PI / 2, abre: 1.6, grav: 220, vida: 1.2, s: 0.35, giro: 5, piso: o.cont.y + 120 }); sonar("rascRasc", 0.7); }
            else if (c === "suave") this.chispas(hx, hy - 30, "hebra", [0xffffff, 0xffdeeb, 0xfcc2d7], 2, { vel: 70, ang: -Math.PI / 2, abre: 1.4, sube: 20, vida: 1.4, s: 0.55, giro: 1 });
            else if (c === "liso") { var w = this.ventanaCaja(o); this.chispas(w.x, w.y, "chispa", [0xffffff, 0xa5d8ff], 2, { vel: 120, vida: 0.5, s: 0.5, add: true }); }
            else if (c === "rugoso") this.chispas(hx, hy - 30, "aserrin", [0xa47148, 0x7a5531], 2, { vel: 120, ang: -Math.PI / 2, abre: 1.4, grav: 380, vida: 0.8, s: 0.6, giro: 4 });
            else this.chispas(hx, hy - 30, "pompa", [0xffffff, 0xfff3bf, 0xffe066], 2, { vel: 70, ang: -Math.PI / 2, abre: 1.4, sube: 30, vida: 1.2, s: 0.8 });
        }
        this.explorarObjeto(o, d, "caja");
    };

    // ------------------------------------------------------------------ elegir y validar

    P.elegir = function (m, o) {
        if (!this.puede("elegir")) return;
        o = o || this.actual;
        if (!o) return;
        this.cambiarEstado("seleccion");
        sonar("elige");
        m.esc = 0.9;
        m.pulsa = 1;
        if (R.validar(o, m.clase)) this.correcto(o, m);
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
        var anim = (o.especial === "lija" ? this.pulirBloque(o, m)
            : o.tipo === "caja" ? this.abrirCaja(o).then(function () { return self.alCajon(o, m, true); })
                : this.alCajon(o, m)).then(function () { self.cajones.forEach(function (mm) { mm.verde = 0; mm.oro = 0; }); });
        emitir("correcto", infoObj(o, { nuevo: nuevo, quedan: quedan, anim: anim }));
    };

    /** Marca amarilla de calibración: la muestra se queda, no hay castigo y se puede volver a intentar. */
    P.incorrecto = function (o, m) {
        var self = this;
        this.cambiarEstado("incorrecta");
        this.errores++;
        o.errores++;
        m.sacude = 1;
        m.amarillo = 1;
        this.amb.calib = 1;
        sonar("calibrar");
        this.onda1(o.cont.x, o.cont.y, 0xffd43b, 0.5);
        o.wobV += 0.12;
        emitir("incorrecto", infoObj(o, { elegida: m.clase, errores: o.errores }));
        setTimeout(function () {
            m.amarillo = 0;
            if (self.estado === "incorrecta") self.cambiarEstado("analisis");
        }, 1100);
    };

    /** Indicador verde de precisión junto al cajón. */
    P.precision = function (m) {
        var self = this;
        m.verde = 1; m.brillo = 1;
        sonar("precision");
        var x = m.d.x - 10, y = m.d.y - m.d.h / 2 - 4;
        var fondo = this.add.graphics().setDepth(94).setPosition(x, y).setScale(0.3);
        fondo.fillStyle(0x2f9e44, 1); fondo.fillRoundedRect(-96, -22, 192, 44, 22);
        fondo.lineStyle(4, 0xffffff, 1); fondo.strokeRoundedRect(-96, -22, 192, 44, 22);
        var t = this.texto(x, y, "¡PRECISIÓN!", 22, "#ffffff", "#1b5e20").setDepth(95).setScale(0.3);
        this.tw({ targets: [t, fondo], scaleX: 1, scaleY: 1, duration: 320, ease: "Back.Out" });
        setTimeout(function () { self.tw({ targets: [t, fondo], alpha: 0, duration: 300, onComplete: function () { t.destroy(); fondo.destroy(); } }); }, 1600);
        this.amb.verde = 1;
    };

    /** La muestra salta y vuela al cajón, que se abre, la guarda y se cierra; queda una miniatura al lado. */
    P.alCajon = async function (o, m, sinPrecision) {
        if (!sinPrecision) { this.precision(m); sonar("acierto"); }
        o.estado = "volando";
        o.cont.setDepth(76);
        await this.tw({ targets: o.cont, y: o.cont.y - 50, duration: 220, ease: "Quad.Out", yoyo: true });
        var abre = this.abrirCajon(m, 700);
        var x0 = o.cont.x, y0 = o.cont.y, x1 = m.d.x - m.d.w / 2 + 30, y1 = m.d.y - 10;
        var u = { t: 0 }, self = this, s0 = o.s, r0 = o.cont.rotation;
        await this.tw({
            targets: u, t: 1, duration: 650, ease: "Sine.InOut", onUpdate: function () {
                o.cont.x = lerp(x0, x1, u.t);
                o.cont.y = lerp(y0, y1, u.t) - Math.sin(u.t * Math.PI) * 140;
                o.s = lerp(s0, 0.2, u.t);
                o.cont.rotation = lerp(r0, Math.PI * 2, u.t);
                if (Math.random() < 0.4) self.chispas(o.cont.x, o.cont.y, "estrella", [0xffd43b, 0xfff3bf], 1, { vel: 30, vida: 0.5, s: 0.35 });
            }
        });
        this.estrellas(x1, y1, 12);
        this.onda1(x1, y1, COL[m.clase].fondo, 0.6);
        await this.tw({ targets: o.cont, alpha: 0, duration: 200 });
        this.destruirObjeto(o);
        var mini = this.img(claveDibujo(o.id), x1, y1, 0.12).setDepth(26);
        m.minis.push(mini);
        this.colocarMinis(m);
        await abre;
        await sleep(300);
    };

    P.abrirCaja = async function (o) {
        this.precision(this.cajon(o.clase));
        sonar("acierto");
        sonar("destapar");
        o.estado = "abriendo";
        var tapa = this.img("tapaCaja", o.cont.x, o.cont.y - 110 * o.s, o.s).setDepth(77);
        this.tw({ targets: tapa, y: tapa.y - 180, angle: -30, alpha: 0, duration: 700, ease: "Quad.Out", onComplete: function () { tapa.destroy(); } });
        this.estrellas(o.cont.x, o.cont.y - 80, 14);
        this.onda1(o.cont.x, o.cont.y, COL[o.clase].fondo, 0.6);
        await this.tw({ targets: o.cajaIm, alpha: 0, duration: 420 });
        o.cuerpo.setVisible(true);
        this.escalar(o.cuerpo, 0.2);
        await this.tw({ targets: o.cuerpo, scaleX: 1 / kz(o.cuerpo.texture.key), scaleY: 1 / kz(o.cuerpo.texture.key), duration: 420, ease: "Back.Out" });
        o.cajaIm.setVisible(false);
        o.tipo = "simple";
        o.radio = { x: 104, y: 100 };
        o.s = o.sObj = 0.95;
        o.estado = "plataforma";
        await sleep(450);
    };

    // ------------------------------------------------------------------ superficies que se pulen (bloque y medalla)

    /** Madera que se pule por celdas: debajo la versión pulida, encima la áspera con transparencia (1 − pulido). */
    P.crearPulible = function (keyAspero, keyPulido, x, y, s, cols, filas) {
        var ca = G.lienzo(keyAspero), cp = G.lienzo(keyPulido);
        var key = "pul-" + keyAspero;
        var tex = this.textures.exists(key) ? this.textures.get(key) : this.textures.createCanvas(key, ca.width, ca.height);
        var im = this.add.image(x, y, key).setDepth(31);
        var k = ca.__escala;
        im.setScale(s / k);
        var pul = { im: im, tex: tex, ca: ca, cp: cp, cols: cols, filas: filas, pol: new Array(cols * filas).fill(0), s: s, k: k };
        pul.ancho = ca.width / k * s; pul.alto = ca.height / k * s;
        this.pulibles.push(pul);
        this.pintarPulible(pul);
        return pul;
    };

    P.pintarPulible = function (pul) {
        var ctx = pul.tex.context, w = pul.ca.width, h = pul.ca.height;
        ctx.clearRect(0, 0, w, h);
        ctx.globalAlpha = 1;
        ctx.drawImage(pul.cp, 0, 0);
        var cw = w / pul.cols, ch = h / pul.filas;
        for (var j = 0; j < pul.filas; j++) for (var i = 0; i < pul.cols; i++) {
            var a = 1 - pul.pol[j * pul.cols + i];
            if (a <= 0.01) continue;
            ctx.globalAlpha = a;
            ctx.drawImage(pul.ca, i * cw, j * ch, cw + 0.5, ch + 0.5, i * cw, j * ch, cw + 0.5, ch + 0.5);
        }
        ctx.globalAlpha = 1;
        pul.tex.refresh();
    };

    P.pulirEn = function (pul, x, y, rx, ry, cuanto) {
        var im = pul.im, x0 = im.x - pul.ancho / 2, y0 = im.y - pul.alto / 2;
        var cw = pul.ancho / pul.cols, ch = pul.alto / pul.filas, total = 0;
        for (var j = 0; j < pul.filas; j++) for (var i = 0; i < pul.cols; i++) {
            var cx = x0 + (i + 0.5) * cw, cy = y0 + (j + 0.5) * ch;
            if (Math.abs(cx - x) > rx || Math.abs(cy - y) > ry) continue;
            var q = j * pul.cols + i, antes = pul.pol[q];
            pul.pol[q] = Math.min(1, antes + cuanto);
            total += pul.pol[q] - antes;
            if (antes < 0.95 && pul.pol[q] >= 0.95 && Math.random() < 0.5) this.chispas(cx, cy, "chispa", [0xffffff, 0xfff3bf, 0xffd43b], 1, { vel: 50, vida: 0.7, s: 0.45, add: true, depth: 96 });
        }
        if (total > 0) this.pintarPulible(pul);
        return total;
    };

    P.quitarPulible = function (pul) {
        var i = this.pulibles.indexOf(pul);
        if (i >= 0) this.pulibles.splice(i, 1);
        pul.im.destroy();
    };

    /** La lija recorre la superficie en idas y vueltas; cada cuadro pule lo que tiene debajo, con polvo y destellos. */
    P.pulirPasadas = async function (pul, o, pasadas, ms, alto) {
        var self = this, im = pul.im;
        var x0 = im.x - pul.ancho / 2 + 20, x1 = im.x + pul.ancho / 2 - 20;
        var yA = im.y - pul.alto / 2 + pul.alto * 0.22, yB = im.y + pul.alto / 2 - pul.alto * 0.22;
        var rx = 150 * o.s * 0.62, ry = (alto || 115) * o.s * 0.62;
        for (var i = 0; i < pasadas; i++) {
            var y = pasadas > 1 ? lerp(yA, yB, i / (pasadas - 1)) : im.y;
            var xa = i % 2 ? x1 : x0, xb = i % 2 ? x0 : x1;
            var u = { t: 0 };
            sonar("pulir");
            await this.tw({
                targets: u, t: 1, duration: ms, ease: "Sine.InOut", onUpdate: function () {
                    o.cont.x = lerp(xa, xb, u.t);
                    o.cont.y = y - 6 + Math.sin(u.t * Math.PI * 8) * 5;
                    o.cont.rotation = Math.sin(u.t * Math.PI * 8) * 0.05;
                    if (self.pulirEn(pul, o.cont.x, o.cont.y, rx, ry, 0.18) > 0 || Math.random() < 0.3) {
                        self.chispas(o.cont.x + (xb > xa ? -rx : rx), o.cont.y + ry * 0.6, "aserrin", POLVO, 1, { vel: 80, ang: xb > xa ? Math.PI : 0, abre: 1.2, grav: 200, vida: 1.1, s: 0.3, giro: 5, depth: 96, piso: im.y + pul.alto / 2 - 6 });
                    }
                    if (Math.random() < 0.15) sonar("rasc", 0.8);
                }
            });
        }
        for (var r = 0; r < 6; r++) {
            pul.pol = pul.pol.map(function (v) { return Math.min(1, v + 0.2); });
            this.pintarPulible(pul);
            await sleep(60);
        }
        o.cont.rotation = 0;
    };

    /**
     * ÁSPERO con la lija: el cajón brilla verde y dorado, la lija se eleva, aparece un bloque de madera, la lija lo
     * pule pasada a pasada (polvo y destellos), ¡pff-ding! y la cámara destaca el resultado (se oscurece el taller y
     * un marco enfoca el bloque). Luego la lija se guarda en su cajón.
     */
    P.pulirBloque = async function (o, m) {
        var self = this, a = this.amb, T = this.L.trabajo;
        this.cambiarEstado("celebracion");
        this.precision(m);
        m.oro = 1;
        sonar("acierto");
        this.chispas(m.d.x, m.d.y, "estrella", [0xffd43b, 0x69db7c, 0xfff3bf], 14, { vel: 200, vida: 1.1, s: 0.6, grav: 120, depth: 90 });
        o.estado = "celebrando";
        o.cont.setDepth(98);
        this.lupaOculta = true;
        await this.tw({ targets: o.cont, y: o.cont.y - 120, angle: -6, duration: 520, ease: "Back.Out" });
        o.cont.angle = 0;
        this.tw({ targets: a, oscuro: 0.7, duration: 500 });
        var pul = this.crearPulible("bloqueAspero", "bloquePulido", T.x, T.y, 0.95, 18, 8);
        pul.im.setDepth(92).setScale(0.05);
        sonar("aparece");
        await this.tw({ targets: pul.im, scaleX: 0.95 / pul.k, scaleY: 0.95 / pul.k, duration: 420, ease: "Back.Out" });
        this.enfocar(T.x, T.y, pul.ancho / 2 + 36, pul.alto / 2 + 30, "PULIDO EN VIVO");
        await Promise.all([this.tamanoA(o, 0.52, 360), this.tw({ targets: o.cont, x: T.x - pul.ancho / 2 + 20, y: T.y - pul.alto * 0.28, duration: 360 })]);
        await this.pulirPasadas(pul, o, 5, 620, 200);
        sonar("pffDing");
        emitir("celebra", infoObj(o));
        this.estrellas(T.x, T.y - 20, 18);
        this.confeti(T.x, T.y - 40, 30);
        var brillo = this.img("resplandor", T.x, T.y, 3).setDepth(91).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff3bf).setAlpha(0);
        this.tw({ targets: brillo, alpha: 0.8, duration: 300, yoyo: true, hold: 600, onComplete: function () { brillo.destroy(); } });
        await Promise.all([
            this.tw({ targets: o.cont, x: T.x + pul.ancho / 2 + 70, y: T.y - 40, angle: 12, duration: 500, ease: "Quad.Out" }),
            this.tw({ targets: pul.im, scaleX: pul.im.scaleX * 1.12, scaleY: pul.im.scaleY * 1.12, duration: 380, yoyo: true, hold: 500 })
        ]);
        o.cont.angle = 0;
        await sleep(900);
        this.enfocar(null);
        this.tw({ targets: a, oscuro: 0, duration: 500 });
        this.tw({ targets: pul.im, scaleX: 0.05, scaleY: 0.05, alpha: 0, x: m.d.x, y: m.d.y, duration: 600, ease: "Sine.In", onComplete: function () { self.quitarPulible(pul); } });
        this.lupaOculta = false;
        await this.alCajon(o, m, true);
    };

    P.tamanoA = function (o, s, ms) { return this.tw({ targets: o, s: s, duration: ms || 300, ease: "Back.Out", onUpdate: function () { o.cont.setScale(o.s); } }); };

    /** Marco de cámara (esquinas que laten, luz roja de grabación y un rótulo); null lo quita. */
    P.enfocar = function (x, y, rx, ry, rotulo) {
        if (this.enfoqueTxt) { this.enfoqueTxt.destroy(); this.enfoqueTxt = null; }
        if (x == null) { this.enfoque = null; this.enfoqueG.clear(); return; }
        this.enfoque = { x: x, y: y, rx: rx, ry: ry, t: 0 };
        this.enfoqueTxt = rotulo ? this.texto(x, y - ry - 18, rotulo, 20, "#ffffff", "#a63d00").setDepth(97) : null;
        sonar("lupa");
    };

    P.dibujarEnfoque = function (dt) {
        var e = this.enfoque, g = this.enfoqueG;
        g.clear();
        if (!e) return;
        e.t += dt;
        var k = Math.min(1, e.t * 3), rx = e.rx * (1.4 - 0.4 * k), ry = e.ry * (1.4 - 0.4 * k), l = 34;
        g.setDepth(97);
        g.lineStyle(6, 0xffd43b, 0.8 + Math.sin(e.t * 6) * 0.2);
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) {
            var cx = e.x + s[0] * rx, cy = e.y + s[1] * ry;
            g.lineBetween(cx, cy, cx - s[0] * l, cy);
            g.lineBetween(cx, cy, cx, cy - s[1] * l);
        });
        g.fillStyle(0xff6b6b, 0.6 + Math.sin(e.t * 8) * 0.4); g.fillCircle(e.x - rx + 16, e.y - ry + 16, 7);
    };

    // ------------------------------------------------------------------ avisos y ayudas

    P.avisar = function (tipo, m) {
        if (m) m.sacude = 0.6;
        sonar("toc");
        this.mostrarAyuda(true);
        emitir("avisar", { tipo: tipo, cajon: m ? m.clase : null });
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
            // los cajones se asoman: flecha que recorre la columna
            this.cajones.forEach(function (m, i) { m.hoverObj = Math.sin(t * 8 - i) > 0.6 ? 1 : 0; });
            var x = L.cajones[0].x - L.cajones[0].w / 2 - 26, y0 = L.cajones[0].y, y1 = L.cajones[4].y;
            var yy = lerp(y0, y1, (t * 0.6) % 1);
            g.fillStyle(0xffd43b, al); g.fillTriangle(x - 24, yy - 16, x - 24, yy + 16, x, yy);
            return;
        }
        if (mec === "rampa") {
            var pa = L.palanca, yk = this.yPalanca();
            g.strokeCircle(pa.x, yk, 52 + Math.sin(t * 8) * 6);
            g.lineBetween(pa.x - 56, yk + 10, pa.x - 56, pa.y1);
            g.fillStyle(0xffd43b, al); g.fillTriangle(pa.x - 72, pa.y1 - 10, pa.x - 40, pa.y1 - 10, pa.x - 56, pa.y1 + 14);
            g.fillStyle(0xffffff, al); g.fillCircle(pa.x, lerp(yk, pa.y1, (t * 0.9) % 1), 14);
            return;
        }
        if (mec === "rueda") {
            var c = L.rueda, rr = c.r + 34, a0 = t * 4;
            g.beginPath(); g.arc(c.x, c.y, rr, a0, a0 + 4.6); g.strokePath();
            g.fillStyle(0xffd43b, al); g.fillCircle(c.x + Math.cos(a0 + 4.6) * rr, c.y + Math.sin(a0 + 4.6) * rr, 12);
            var pr = this.perilla();
            g.lineStyle(5, 0xffffff, al); g.strokeCircle(pr.x, pr.y, 34 + Math.sin(t * 8) * 5);
            return;
        }
        if (mec === "caja" && o) {
            var gt = this.guanteT, hx = o.cont.x, hy = o.cont.y + 6 * o.s, u = (t * 0.8) % 1;
            for (var q = 0; q < 8; q++) { var uu = q / 8; g.fillStyle(0xffd43b, al * 0.8); g.fillCircle(lerp(gt.x, hx, uu), lerp(gt.y - 46, hy, uu) - Math.sin(uu * Math.PI) * 60, 6); }
            g.strokeEllipse(hx, hy, 130 + Math.sin(t * 8) * 8, 96);
            g.fillStyle(0xffffff, al); g.fillCircle(lerp(gt.x, hx, u), lerp(gt.y - 46, hy, u) - Math.sin(u * Math.PI) * 60, 14);
            return;
        }
        if (!o) return;
        var pts = [];
        for (var i = 0; i <= 6; i++) pts.push({ x: o.cont.x - 90 + i * 30, y: o.cont.y - 20 + (i % 2 ? 26 : -26) });
        g.beginPath(); g.moveTo(pts[0].x, pts[0].y);
        for (var k = 1; k < pts.length; k++) g.lineTo(pts[k].x, pts[k].y);
        g.strokePath();
        var seg = ((t * 0.8) % 1) * (pts.length - 1), si = Math.floor(seg), f = seg - si;
        var pa1 = pts[si], pb = pts[Math.min(pts.length - 1, si + 1)];
        g.fillStyle(0xffffff, al); g.fillCircle(lerp(pa1.x, pb.x, f), lerp(pa1.y, pb.y, f), 16);
    };

    // ------------------------------------------------------------------ niveles

    P.limpiarNivel = function () {
        var self = this;
        this.objs.slice().forEach(function (o) { self.destruirObjeto(o); });
        this.actual = null;
        this.pulibles.slice().forEach(function (p) { self.quitarPulible(p); });
        this.cajones.forEach(function (m) { m.minis.forEach(function (c) { c.destroy(); }); m.minis = []; m.verde = 0; m.amarillo = 0; m.oro = 0; });
        this.rampaT.v = 0; this.rampaT.ang = 0; this.rampaT.vel = 0;
        this.ruedaT.vel = 0; this.ruedaT.agarrada = false;
        this.guanteT.agarrado = false;
        this.enfocar(null);
    };

    P.cargarNivel = function (n) {
        var self = this;
        ponerNivel(n);
        this.cambiarEstado("presentacion");
        return this.tw({ targets: this.velo, fillAlpha: 1, duration: 260 }).then(function () {
            self.limpiarNivel();
            self.mostrarHerramientas(mecanica());
            self.encenderCajones(false);
            self.ronda = R.armarRonda(S.reto, S.objetos, self.usados);
            self.iRonda = 0;
            self.prog = R.nuevoProgreso(self.ronda.length);
            self.errores = 0;
            return self.tw({ targets: self.velo, fillAlpha: 0, duration: 320 });
        });
    };

    function metaDe(mec, o) {
        var j = S.juego;
        if (mec === "rampa") return Number(j.metaRampa) || 1800;
        if (mec === "rueda") return Number(j.metaRueda) || 15;
        if (mec === "caja") return Number(j.metaCaja) || 1100;
        return o.especial === "lija" ? (Number(j.metaLija) || 1300) : (Number(j.metaFrotado) || 900);
    }

    /** Llega la muestra: la lija se desliza por la bandeja; las demás caen por la escotilla del techo y rebotan. */
    P.traerActual = async function () {
        var mec = mecanica(), L = this.L;
        this.cambiarEstado("instruccion");
        this.encenderCajones(false);
        var o = this.crearObjeto(this.ronda[this.iRonda]);
        o.ex = R.nuevaExploracion(metaDe(mec, o));
        this.actual = o;
        if (mec === "rampa") {
            o.s = o.sObj = 0.6;
            await this.tw({ targets: this.rampaT, v: 0, duration: 400 });
            this.rampaT.s = 70; this.rampaT.vel = 0;
            o.home = this.posRampa(o, this.rampaT.s);
        } else if (mec === "rueda") {
            o.s = o.sObj = 0.8;
            o.home = { x: L.ruedaObj.x, y: L.ruedaObj.y };
        } else if (mec === "caja") {
            this.meterEnCaja(o);
            o.home = { x: L.caja.x, y: L.caja.y };
        } else o.home = { x: L.obj.x, y: L.obj.y };
        o.cont.setScale(o.s);
        if (o.especial === "lija") { await this.entradaLija(o); return; }
        o.estado = "llegando";
        o.cont.setPosition(o.home.x, -160);
        sonar("swoosh");
        await this.tw({ targets: o.cont, y: o.home.y, duration: 620, ease: "Bounce.Out" });
        sonar("tac");
        this.chispas(o.home.x, o.home.y + o.radio.y * o.s, "aserrin", POLVO, 6, { vel: 120, ang: -Math.PI / 2, abre: 2.4, grav: 300, vida: 0.8, s: 0.35, giro: 4 });
        o.squash = 0.15;
        o.estado = "plataforma";
    };

    /** La hoja de lija entra deslizándose por la bandeja, se voltea para mostrar su cara de granos y se enciende su borde. */
    P.entradaLija = async function (o) {
        var L = this.L, self = this;
        o.estado = "llegando";
        o.cont.setPosition(-220, L.obj.y);
        o.cont.rotation = -0.18;
        sonar("deslizarMetal");
        var u = { t: 0 }, x1 = L.obj.x + 70;
        await this.tw({
            targets: u, t: 1, duration: 1100, ease: "Cubic.Out", onUpdate: function () {
                o.cont.x = lerp(-220, x1, u.t);
                o.cont.rotation = lerp(-0.18, 0.05, u.t);
                if (Math.random() < 0.6) self.chispas(o.cont.x - 120, L.bandeja.y - 22, "chispa", [0xffffff, 0xffd43b, 0xa5d8ff], 1, { vel: 120, ang: Math.PI, abre: 0.9, vida: 0.35, s: 0.35, add: true });
            }
        });
        sonar("swoosh");
        await this.tw({ targets: o.cont, scaleX: o.s * 0.08, angle: 8, duration: 260, ease: "Sine.In" });
        this.estrellas(o.cont.x, o.cont.y - 40, 6, [0xffd43b, 0xc98a4b]);
        await this.tw({ targets: o.cont, scaleX: o.s, angle: -4, duration: 300, ease: "Back.Out" });
        await this.tw({ targets: o.cont, x: L.obj.x, angle: 0, duration: 420, ease: "Back.Out" });
        o.cont.rotation = 0;
        sonar("energia");
        o.energia = 1;
        this.amb.luzObj = 1;
        this.onda1(L.obj.x, L.obj.y, 0xffd43b, 0.9);
        this.estrellas(L.obj.x, L.obj.y - 60, 10);
        o.estado = "plataforma";
        await sleep(300);
        this.amb.luzObj = 0.45;
    };

    P.siguiente = function () {
        this.iRonda++;
        if (this.iRonda >= this.ronda.length) return Promise.resolve(false);
        return this.traerActual().then(function () { return true; });
    };

    P.aExplorar = function () { this.cambiarEstado("exploracion"); this.tQuieto = 0; };

    /** Nivel completo: baja un letrero de madera colgado de cadenas, se mece y vuelve a subir. */
    P.celebrarNivel = async function () {
        this.cambiarEstado("completado");
        this.amb.fiesta = true;
        this.confeti(this.L.cx, 300, 50);
        sonar("fanfarria");
        this.cajones.forEach(function (m) { m.brillo = 1; });
        var c = this.add.container(this.L.cx, -120).setDepth(96);
        var g = this.add.graphics();
        g.lineStyle(5, 0x868e96, 1); g.lineBetween(-150, -200, -150, -40); g.lineBetween(150, -200, 150, -40);
        g.fillStyle(0x3b2410, 0.5); g.fillRoundedRect(-226, -36, 460, 96, 18);
        g.fillStyle(0xc98a4b, 1); g.fillRoundedRect(-230, -44, 460, 96, 18);
        g.lineStyle(6, 0x5c3a1c, 1); g.strokeRoundedRect(-230, -44, 460, 96, 18);
        c.add([g, this.texto(0, 4, "¡NIVEL COMPLETADO!", 38, "#fff3bf", "#5c3a1c")]);
        c.rotation = 0.12;
        await this.tw({ targets: c, y: 190, rotation: -0.06, duration: 700, ease: "Bounce.Out" });
        await this.tw({ targets: c, rotation: 0.04, duration: 400, yoyo: true, repeat: 1 });
        await sleep(500);
        await this.tw({ targets: c, y: -160, duration: 450, ease: "Back.In" });
        c.destroy();
        this.amb.fiesta = false;
    };

    // ------------------------------------------------------------------ bucle

    P.update = function (time, deltaMs) {
        if (this.pausado) return;
        var dt = Math.min(0.05, deltaMs / 1000);
        this.dtUlt = dt;
        this.t += dt;
        var a = this.amb, L = this.L, t = this.t, self = this;
        a.act = Math.max(0, a.act - dt * 0.35);
        a.scan = Math.max(0, a.scan - dt * 0.9);
        a.friccion = Math.max(0, a.friccion - dt * 0.5);
        a.remolino = Math.max(0, a.remolino - dt * 0.4);
        a.calib = Math.max(0, a.calib - dt * 0.8);
        a.verde = Math.max(0, a.verde - dt * 0.7);
        a.flash = Math.max(0, a.flash - dt * 1.4);
        a.hue = (a.hue + dt * 0.25) % 1;
        a.luz = lerp(a.luz, a.luzObj, 1 - Math.exp(-dt * 3));
        if (a.friccion < 0.02 && !a.fiesta) this.medClase = null;

        // lámparas que se mecen (más con la actividad) y cambian de color con lo que pasa
        this.lamparas.forEach(function (l, i) {
            var ang = Math.sin(t * 1.3 + l.f) * (0.04 + a.act * 0.12);
            var px = l.x + Math.sin(ang) * 80, py = Math.cos(ang) * 80;
            l.cable.clear(); l.cable.lineStyle(3, 0x212529, 1); l.cable.lineBetween(l.x, 0, px, py);
            l.pant.setPosition(px, py + 12).setRotation(ang);
            var col = a.fiesta ? hsv(i / 3 + a.hue, 0.5, 1) : a.calib > 0.05 ? 0xffd43b : a.verde > 0.05 ? 0x8ce99a : 0xffe8a3;
            l.luz.setPosition(px, py + 40).setTint(col).setAlpha((0.28 + a.luz * 0.25 + a.act * 0.2) * (1 - a.oscuro * 0.6));
        });
        // polea y correa: giran con la actividad
        var vel = 0.4 + a.act * 6 + (a.fiesta ? 4 : 0);
        this.poleaA.rotation += dt * vel; this.poleaB.rotation += dt * vel * 1.36;
        var cg = this.correaG;
        cg.clear(); cg.lineStyle(5, 0x343a40, 1);
        cg.lineBetween(66, 322, 186, 322); cg.lineBetween(66, 382, 186, 366);
        var off = (t * vel * 20) % 20;
        for (var q = 0; q < 6; q++) { cg.fillStyle(0xffd43b, 1); cg.fillRect(71 + q * 20 + off, 320, 5, 4); }
        // cono de luz sobre la muestra y capa de color ambiental
        var co = this.cono, lz = 0.06 + a.luz * 0.1 + a.scan * 0.06;
        co.clear();
        co.fillStyle(a.calib > 0.05 ? 0xffd43b : a.verde > 0.05 ? 0x8ce99a : 0xfff3bf, lz);
        co.fillTriangle(L.cx - 40, 100, L.cx + 40, 100, L.cx - 220, L.banco.y);
        co.fillTriangle(L.cx + 40, 100, L.cx + 220, L.banco.y, L.cx - 220, L.banco.y);
        var g = this.capaLuz;
        g.clear();
        var colA = a.fiesta ? hsv(a.hue, 0.35, 1) : a.calib > 0.05 ? 0xffd43b : a.verde > 0.05 ? 0x69db7c : a.tinte;
        var alfa = Math.max(a.act * 0.1, a.calib * 0.16, a.verde * 0.16, a.fiesta ? 0.1 : 0);
        if (alfa > 0.01) { g.fillStyle(colA, alfa); g.fillRect(0, 0, 990, L.piso); }
        if (a.flash > 0.01) { g.fillStyle(0xffffff, a.flash * 0.5); g.fillRect(0, 0, W, H); }
        if (a.calib > 0.05) {
            var yy = lerp(L.piso, 30, 1 - a.calib);
            g.fillStyle(0xffd43b, 0.2 * a.calib); g.fillRect(0, yy - 20, 990, 40);
            g.lineStyle(4, 0xffd43b, 0.7 * a.calib); g.lineBetween(0, yy, 990, yy);
        }
        this.sombraCine.fillAlpha = a.oscuro * 0.6;
        // aserrín del aire: sube despacio y se arremolina alrededor de la muestra cuando se frota
        var o = this.actual;
        this.motas.forEach(function (m) {
            if (a.remolino > 0.05 && o) {
                m.a += dt * (1 + a.remolino * 3);
                var rx = o.cont.x + Math.cos(m.a) * (120 + m.f * 20), ry = o.cont.y + Math.sin(m.a) * (70 + m.f * 10);
                m.im.x = lerp(m.im.x, rx, dt * a.remolino * 2);
                m.im.y = lerp(m.im.y, ry, dt * a.remolino * 2);
            } else {
                m.im.y -= m.v * dt;
                m.im.x += Math.sin(t + m.f) * 10 * dt;
            }
            if (m.im.y < 0) { m.im.y = L.piso; m.im.x = Math.random() * 990; }
            m.im.rotation += dt * (0.5 + a.remolino * 4);
            m.im.alpha = 0.35 + Math.sin(t * 2 + m.f) * 0.15 + a.act * 0.3;
            if (a.fiesta) m.im.setTint(hsv(m.f / 6 + a.hue, 0.5, 1));
        });
        // línea de lectura del fricciómetro sobre la muestra
        var sg = this.scanG;
        sg.clear();
        if (o && a.scan > 0.05 && o.estado === "plataforma") {
            var hh = o.radio.y * o.s, ww = o.radio.x * o.s;
            var xs = o.cont.x - ww + ((t * 1.2) % 1) * ww * 2;
            sg.lineStyle(4, 0xffd43b, 0.75 * a.scan); sg.lineBetween(xs, o.cont.y - hh, xs, o.cont.y + hh);
            sg.lineStyle(2, 0xffffff, 0.6 * a.scan); sg.lineBetween(xs - 6, o.cont.y - hh, xs - 6, o.cont.y + hh);
        }

        if (this.puntero && this.puntero.que === "frotar" && this.puntero.o && this.puntero.o.especial === "lija") this.frotarLija(this.puntero);
        this.dibujarContacto();
        this.actualizarRampa(dt);
        this.actualizarRueda(dt);
        this.actualizarGuante(dt);
        this.dibujarEnfoque(dt);
        if (this.bandejaIm.visible) this.bandejaIm.y = L.bandeja.y + (o && o.especial && o.vib > 0 ? Math.sin(t * 70) * o.vib * 1.2 : 0);
        this.dibujarInstrumentos(dt);
        this.textosInstrumentos();
        this.actualizarLupa(dt);

        // cajones
        this.cajones.forEach(function (m) {
            m.hover = lerp(m.hover, m.hoverObj || 0, 1 - Math.exp(-dt * 10));
            m.esc = lerp(m.esc, 1, 1 - Math.exp(-dt * 8));
            m.sacude = Math.max(0, m.sacude - dt * 2);
            m.brillo = Math.max(0, m.brillo - dt * 1.2);
            m.pulsa = Math.max(0, m.pulsa - dt * 1.6);
            var s = m.esc * (1 + Math.sin(m.pulsa * Math.PI * 3) * m.pulsa * 0.08);
            m.cont.setScale(s);
            m.cont.x = m.d.x + Math.sin(t * 50) * 8 * m.sacude;
            m.frente.x = -m.hover * 10 - m.abre * 60;
            m.ico.rotation = m.hover * Math.sin(t * 10) * 0.1;
            m.halo.alpha = Math.max(m.brillo * 0.8, m.oro ? 0.75 + Math.sin(t * 8) * 0.2 : 0, m.hover * 0.35 * (m.on ? 1 : 0.4), a.fiesta ? 0.5 : 0);
            m.halo.setTint(m.oro && Math.sin(t * 8) > 0 ? 0xffd43b : m.verde > 0.05 ? 0x69db7c : m.amarillo > 0.05 ? 0xffd43b : COL[m.clase].fondo);
            var mg = m.marca, d = m.d;
            mg.clear();
            if (m.amarillo > 0.05) { mg.lineStyle(7, 0xffd43b, m.amarillo); mg.strokeRoundedRect(-d.w / 2 - 6, -d.h / 2 - 6, d.w + 12, d.h + 8, 20); }
            if (m.verde > 0.05) { mg.lineStyle(7, 0x40c057, m.verde); mg.strokeRoundedRect(-d.w / 2 - 6, -d.h / 2 - 6, d.w + 12, d.h + 8, 20); }
            if (m.oro) { mg.lineStyle(4, 0xffd43b, 0.6 + Math.sin(t * 8) * 0.4); mg.strokeRoundedRect(-d.w / 2 - 12, -d.h / 2 - 12, d.w + 24, d.h + 20, 24); }
            if (m.pulsa > 0.05) { var e = (1 - m.pulsa) * 14; mg.lineStyle(5, 0xffffff, m.pulsa); mg.strokeRoundedRect(-d.w / 2 - 4 - e, -d.h / 2 - 4 - e, d.w + 8 + e * 2, d.h + 4 + e * 2, 22); }
            m.minis.forEach(function (mi, i) { mi.rotation = Math.sin(t * 2 + i) * 0.08 + (a.fiesta ? Math.sin(t * 9 + i) * 0.2 : 0); });
        });

        for (var i = 0; i < this.objs.length; i++) {
            try { this.actualizarObjeto(this.objs[i], dt); } catch (err) { console.error("[Lija] objeto", err); }
        }
        // partículas (el polvo que cae se queda un momento en la bandeja)
        for (var k = this.parts.length - 1; k >= 0; k--) {
            var p = this.parts[k];
            p.t += dt;
            if (p.t >= p.vida) { p.im.destroy(); this.parts.splice(k, 1); continue; }
            p.vy += p.g * dt;
            p.im.x += p.vx * dt; p.im.y += p.vy * dt;
            if (p.piso && p.im.y > p.piso) { p.im.y = p.piso; p.vy = 0; p.vx *= 0.85; p.g = 0; p.giro *= 0.8; }
            p.im.rotation += p.giro * dt;
            var u = p.t / p.vida;
            p.im.alpha = 1 - u * u;
        }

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

    P.dibujarContacto = function () {
        var g = this.contactoG, p = this.puntero;
        g.clear();
        if (!p || p.que !== "frotar" || !p.o || p.o.especial !== "lija" || !p.c) return;
        var o = p.o, j = o.vib * 3;
        var cx = p.c.x + (Math.random() - 0.5) * j, cy = p.c.y + (Math.random() - 0.5) * j;
        var tension = clamp(dist(p.x, p.y, p.c.x, p.c.y) / 60, 0, 1);
        g.lineStyle(4, 0xffd43b, 0.25 + tension * 0.5); g.lineBetween(cx, cy, p.x, p.y);
        g.fillStyle(0xff922b, 0.35 + o.vib * 0.3); g.fillCircle(cx, cy, 16 + o.vib * 6);
        g.lineStyle(3, 0xffffff, 0.8); g.strokeCircle(cx, cy, 20 + Math.sin(this.t * 40) * 2 * o.vib);
    };

    P.actualizarRampa = function (dt) {
        if (!this.rampaG.visible) return;
        var rp = this.rampaT, o = this.actual, L = this.L;
        rp.ang = lerp(rp.ang, rp.v * RAMPA_MAX, 1 - Math.exp(-dt * 8));
        this.dibujarRampa();
        this.palancaIm.setPosition(L.palanca.x, this.yPalanca());
        this.escalar(this.palancaIm, 0.78 * (this.puntero && this.puntero.que === "palanca" ? 1.08 : 1 + (this.estado === "exploracion" && rp.v < 0.05 ? Math.sin(this.t * 5) * 0.05 : 0)));
        if (!o) return;
        if (o.estado === "plataforma" || o.estado === "demo") {
            var g = 1100, s = Math.sin(rp.ang), c = Math.cos(rp.ang), mu = MU[o.clase] || 0.3;
            var empuje = g * s, roce = mu * g * c;
            if (Math.abs(rp.vel) < 3) { if (empuje > roce) rp.vel += (empuje - roce) * dt; else rp.vel = 0; }
            else rp.vel += (empuje - Math.sign(rp.vel) * roce) * dt;
            if (o.clase === "aspero" && rp.ang > 0.3) {
                rp.tiron -= dt;
                if (rp.tiron <= 0) { rp.tiron = 0.55 + Math.random() * 0.4; rp.vel = 55 + rp.ang * 60; o.vib = 1; sonar("rascRasc", 0.6); }
            }
            rp.vel = clamp(rp.vel, -500, 900);
            var antes = rp.s;
            rp.s += rp.vel * dt;
            var sMax = L.rampa.largo - 74;
            if (rp.s > sMax) {
                rp.s = sMax;
                if (o.clase === "esponjoso" && rp.vel > 60) { rp.vel = -rp.vel * 0.55; o.squash = 0.22; sonar("squeak"); this.chispas(o.cont.x + 40, o.cont.y, "pompa", [0xffffff, 0xfff3bf], 3, { vel: 80, sube: 40, vida: 1, s: 0.8 }); }
                else if (o.clase === "liso" && rp.vel > 80) { rp.vel = -rp.vel * 0.2; sonar("toc"); this.chispas(o.cont.x + 40, o.cont.y, "chispa", [0xffffff, 0xa5d8ff], 4, { vel: 160, vida: 0.5, s: 0.5, add: true }); }
                else rp.vel = 0;
            }
            if (rp.s < 40) { rp.s = 40; rp.vel = Math.max(0, rp.vel); }
            var mov = Math.abs(rp.s - antes), m = Math.abs(rp.vel);
            if (m > 5) {
                this.medir(o.clase, dt * 300, o.clase === "aspero" ? 0.01 : 0.005);
                var Gm = this.geoRampa(), base = this.posRampa(o, rp.s);
                var bx = base.x - Gm.nrm.x * o.radio.y * o.s * 0.8, by = base.y - Gm.nrm.y * o.radio.y * o.s * 0.8;
                if (o.clase === "aspero") { if (Math.random() < 0.7) this.chispas(bx, by, "aserrin", POLVO, 2, { vel: 90, ang: Math.PI + rp.ang, abre: 1, grav: 220, vida: 1.1, s: 0.3, giro: 5, piso: L.rampa.by + 10 }); }
                else if (o.clase === "liso") { o.brillo = 1; if (Math.random() < 0.5) this.chispas(bx, by, "chispa", [0xffffff, 0xa5d8ff], 1, { vel: 100, ang: Math.PI + rp.ang, abre: 0.5, vida: 0.4, s: 0.5, add: true }); if (m > 200 && !rp.fiu) { rp.fiu = true; sonar("fiu"); } }
                else if (o.clase === "rugoso") { rp.bache = (rp.bache || 0) + mov; if (rp.bache > 26) { rp.bache = 0; o.salto = 0.45; o.giro += 0.35; sonar("tac"); this.chispas(bx, by, "aserrin", [0xa47148, 0x7a5531], 2, { vel: 100, grav: 380, vida: 0.6, s: 0.55, giro: 4 }); } }
                else if (o.clase === "suave") { o.squash = Math.min(0.06, o.squash + dt * 0.2); if (Math.random() < 0.25) this.chispas(bx, by, "hebra", [0xffffff, 0xffdeeb], 1, { vel: 30, sube: 30, vida: 1.2, s: 0.4 }); if (Math.random() < dt * 3) sonar("fluff"); }
                else { if (Math.random() < 0.2) this.chispas(bx, by, "pompa", [0xffffff, 0xfff3bf], 1, { vel: 40, sube: 40, vida: 1, s: 0.6 }); o.squash = Math.min(0.15, o.squash + dt * 0.4); }
            } else rp.fiu = false;
            if (o.clase === "rugoso" && m > 5) o.giro += rp.vel * dt * 0.003; else o.giro = lerp(o.giro, 0, 1 - Math.exp(-dt * 3));
            if (rp.ang > 0.24 && o.estado === "plataforma" && this.puede("inclinar")) this.explorarObjeto(o, dt * 1000, "rampa");
        }
        if (o.estado === "plataforma" || o.estado === "demo" || o.estado === "llegando") {
            o.home = this.posRampa(o, rp.s);
            o.inclin = rp.ang;
            if (o.estado === "llegando") o.home.x = o.cont.x;
        }
    };

    P.actualizarRueda = function (dt) {
        if (!this.ruedaIm.visible) return;
        var ru = this.ruedaT, L = this.L, o = this.actual;
        if (!ru.agarrada && Math.abs(ru.vel) > 0.05) {
            var d = ru.vel * dt;
            ru.ang += d;
            ru.vel *= Math.exp(-dt * (o ? INERCIA[o.clase] || 4 : 3));
            if (o && o.estado === "plataforma" && this.puede("girar")) this.rozarRueda(o, Math.abs(d) * 0.6);
        } else if (!ru.agarrada) ru.vel = 0;
        ru.salto = Math.max(0, ru.salto - dt * 3);
        ru.sac = Math.max(0, ru.sac - dt * 3);
        ru.dy = -Math.sin(ru.salto * Math.PI) * 12;
        var jx = ru.sac * (Math.random() - 0.5) * 6, jy = ru.sac * (Math.random() - 0.5) * 6;
        this.ruedaIm.setPosition(L.rueda.x + jx, L.rueda.y + ru.dy + jy).setRotation(ru.ang);
        var pr = this.perilla();
        this.manivelaIm.setPosition(pr.x + jx, pr.y + jy);
        this.escalar(this.manivelaIm, 0.62 * (ru.agarrada ? 1.15 : 1 + (this.estado === "exploracion" ? Math.sin(this.t * 5) * 0.06 : 0)));
        var g = this.ruedaG;
        g.clear();
        g.fillStyle(0x343a40, 1); g.fillRoundedRect(L.rueda.x - 16, L.rueda.y, 32, L.banco.y - L.rueda.y + 4, 8);
        g.fillStyle(0x495057, 1); g.fillRoundedRect(L.rueda.x - 60, L.banco.y - 16, 120, 20, 8);
        g.lineStyle(3, 0xd19456, 1); g.strokeRoundedRect(L.rueda.x - 60, L.banco.y - 16, 120, 20, 8);
    };

    P.actualizarGuante = function (dt) {
        if (!this.guanteIm.visible) return;
        var gt = this.guanteT, L = this.L;
        if (!gt.agarrado) { var k = 1 - Math.exp(-dt * 7); gt.x = lerp(gt.x, L.guante.x, k); gt.y = lerp(gt.y, L.guante.y, k); }
        var latido = gt.agarrado ? 1.05 : 1 + (this.estado === "exploracion" ? Math.sin(this.t * 5) * 0.05 : 0);
        if (this.manoComun) {
            // en la demo la mano del tutorial ya hace el gesto: no se duplica
            var pt = this.puntaGuante();
            var tex = gt.agarrado || gt.dentro ? "manoComunToca" : "manoComun";
            if (this.textures.exists(tex) && this.guanteIm.texture.key !== tex) this.guanteIm.setTexture(tex);
            this.guanteIm.setPosition(pt.x, pt.y).setAlpha(this.demoActiva ? 0 : 1);
            this.guanteIm.rotation = gt.dentro ? Math.sin(this.t * 14) * 0.05 : 0;
            this.guanteIm.setScale(0.3 * latido);
            return;
        }
        this.guanteIm.setPosition(gt.x, gt.y).setAlpha(gt.dentro ? 0.8 : 1);
        this.guanteIm.rotation = gt.dentro ? Math.sin(this.t * 14) * 0.08 : gt.agarrado ? -0.1 : Math.sin(this.t * 2) * 0.05;
        this.escalar(this.guanteIm, 0.62 * latido);
    };

    P.actualizarObjeto = function (o, dt) {
        var t = this.t;
        o.squash = Math.max(0, o.squash - dt * (o.clase === "esponjoso" ? 0.35 : 0.5));
        o.vib = Math.max(0, o.vib - dt * (o.especial ? 3.2 : 2.2));
        o.wobV += -o.wob * dt * 40;
        o.wobV *= Math.exp(-dt * 5);
        o.wob = clamp(o.wob + o.wobV * dt * 10, -0.35, 0.35);
        o.deslizV += -o.desliz * dt * (o.especial ? 45 : 30);
        o.deslizV *= Math.exp(-dt * (o.especial ? 6 : 3));
        o.desliz = clamp(o.desliz + o.deslizV * dt, o.especial ? -14 : -40, o.especial ? 14 : 40);
        o.salto = Math.max(0, o.salto - dt * 2);
        o.brillo = Math.max(0, o.brillo - dt * 0.6);
        if (mecanica() === "rueda") o.comp = Math.max(0, (o.comp || 0) - dt * (o.clase === "esponjoso" ? 0.25 : 1));
        var sq = Math.sin(t * (o.clase === "esponjoso" ? 9 : 22)) * o.squash, comp = o.comp || 0;
        var libre = o.estado === "plataforma" || o.estado === "demo";
        if (libre || (o.estado === "llegando" && !o.especial)) {
            o.cont.scaleX = o.s * (1 + sq * 0.6 + comp * 0.3);
            o.cont.scaleY = o.s * (1 - sq - comp * 0.2);
        } else if (o.estado === "volando" || o.estado === "celebrando" || o.estado === "cine") o.cont.setScale(o.s);
        if (libre) {
            o.cont.rotation = (o.inclin || 0) + o.giro + o.wob + (o.vib > 0 ? Math.sin(t * 60) * (o.especial ? 0.015 : 0.05) * o.vib : 0);
            o.cont.x = o.home.x + o.desliz + (o.vib > 0 ? Math.sin(t * 70) * (o.especial ? 1.6 : 2) * o.vib : 0) - comp * 40;
            o.cont.y = o.home.y - Math.sin(o.salto * Math.PI) * 14;
        }
        o.halo.alpha = o.brillo * (0.5 + Math.sin(t * 8) * 0.3);
        o.brilloIm.alpha = o.clase === "liso" && o.tipo !== "caja" ? Math.max(o.brillo * 0.8, 0.15 + Math.sin(t * 2) * 0.1) : 0;
        o.brilloIm.x = -40 + Math.sin(t * 1.5) * 30;
        if (o.especial === "lija") this.dibujarLija(o, dt);
    };

    /** Borde de energía (con una chispa que lo recorre) y rastro claro del frotado. */
    P.dibujarLija = function (o, dt) {
        var t = this.t;
        if (o.estado === "plataforma" || o.estado === "demo") o.energia = Math.max(0.3, o.energia - dt * 0.5);
        else if (o.estado !== "llegando") o.energia = Math.max(0, o.energia - dt * 1.5);
        var g = o.energiaG;
        g.clear();
        if (o.energia > 0.02) {
            var e = o.energia, pu = 0.5 + Math.sin(t * 5) * 0.5;
            g.lineStyle(18, 0xffa94d, 0.16 * e); g.strokeRoundedRect(-134, -96, 268, 196, 22);
            g.lineStyle(8, 0xffd43b, 0.45 * e); g.strokeRoundedRect(-130, -92, 260, 188, 20);
            g.lineStyle(3, 0xffffff, (0.6 + pu * 0.4) * e); g.strokeRoundedRect(-127, -89, 254, 182, 18);
            var d = ((t * 0.45) % 1) * 2 * (254 + 182), px, py;
            if (d < 254) { px = -127 + d; py = -89; } else if (d < 436) { px = 127; py = -89 + d - 254; } else if (d < 690) { px = 127 - (d - 436); py = 93; } else { px = -127; py = 93 - (d - 690); }
            g.fillStyle(0xffffff, 0.9 * e); g.fillCircle(px, py, 6);
        }
        var r = o.rastroG;
        r.clear();
        for (var i = o.rastro.length - 1; i >= 0; i--) {
            var s = o.rastro[i], edad = t - s.t;
            if (edad > 2.6) { o.rastro.splice(0, i + 1); break; }
            var al = 1 - edad / 2.6;
            r.lineStyle(s.w, 0xffe3b8, 0.3 * al); r.lineBetween(s.x0, s.y0, s.x1, s.y1);
            r.lineStyle(s.w * 0.35, 0xffffff, 0.35 * al); r.lineBetween(s.x0, s.y0, s.x1, s.y1);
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
    P.demoCajones = async function (mano) {
        for (var i = 0; i < this.cajones.length && !this.demoCancel; i++) {
            var m = this.cajones[i];
            mano(m.d.x - 40, m.d.y, "viaja");
            m.hoverObj = 1;
            await this.esperaDemo(320);
            m.hoverObj = 0;
        }
    };

    P.demo = async function (mano) {
        this.demoActiva = true;
        this.demoCancel = false;
        var antes = this.estado;
        this.cambiarEstado("demo");
        var L = this.L, mec = mecanica(), o = this.actual, self = this;
        try {
            if (mec === "frotar") {
                // con una muestra de ejemplo (no del nivel): lupa, frotar y pasar por los cajones sin elegir
                var ej = this.crearObjeto((S.cfg.demo && S.cfg.demo.objeto) || "piedraPomez", { demo: true });
                ej.home = { x: L.obj.x, y: L.obj.y };
                ej.ex = R.nuevaExploracion(99999);
                ej.cont.setPosition(L.obj.x, L.obj.y);
                ej.estado = "plataforma";
                var previo = this.actual;
                this.actual = ej;
                ej.s = 0.05;
                sonar("aparece");
                await this.tamanoA(ej, 0.95, 400);
                var lp = this.lupa, pts = [];
                mano(lp.x, lp.y, "aparece");
                await this.esperaDemo(400);
                for (var i = 0; i <= 10; i++) pts.push({ x: lerp(lp.x, ej.cont.x - 30, i / 10), y: lerp(lp.y, ej.cont.y - 30, i / 10) });
                for (var j = 0; j <= 16; j++) pts.push({ x: ej.cont.x - 30 + Math.sin(j / 16 * Math.PI * 2) * 50, y: ej.cont.y - 30 + Math.cos(j / 16 * Math.PI * 2) * 30 });
                await this.gestoDemo(mano, pts, 60, true);
                this.subir(0, 0, "demo");
                var zz = [];
                for (var z = 0; z <= 30; z++) zz.push({ x: ej.cont.x + Math.sin(z / 10 * Math.PI) * 70, y: ej.cont.y + (z / 30 - 0.5) * 120 });
                await this.gestoDemo(mano, zz, 50, true);
                this.subir(0, 0, "demo");
                await this.demoCajones(mano);
                await this.tamanoA(ej, 0.05, 300);
                this.destruirObjeto(ej);
                this.actual = previo;
            } else if (mec === "rampa") {
                var pa = L.palanca, y0 = this.yPalanca(), pp = [];
                mano(pa.x, y0, "aparece");
                await this.esperaDemo(500);
                for (var k = 0; k <= 12; k++) pp.push({ x: pa.x, y: lerp(y0, lerp(pa.y0, pa.y1, 0.75), k / 12) });
                await this.gestoDemo(mano, pp, 70, true);
                this.subir(0, 0, "demo");
                await this.esperaDemo(1500);
                await this.demoCajones(mano);
            } else if (mec === "rueda") {
                var c = L.rueda, pr = this.perilla(), pc = [], a0 = this.ruedaT.ang - Math.PI / 2;
                mano(pr.x, pr.y, "aparece");
                await this.esperaDemo(500);
                for (var q = 0; q <= 24; q++) pc.push({ x: c.x + Math.cos(a0 + q / 24 * Math.PI * 2) * 56, y: c.y + Math.sin(a0 + q / 24 * Math.PI * 2) * 56 });
                await this.gestoDemo(mano, pc, 60, true);
                this.subir(0, 0, "demo");
                await this.esperaDemo(500);
                await this.demoCajones(mano);
            } else if (mec === "caja" && o) {
                var gt = this.guanteT, hx = o.cont.x, hy = o.cont.y + 6 * o.s, pg = [];
                mano(gt.x, gt.y, "aparece");
                await this.esperaDemo(500);
                for (var w = 0; w <= 10; w++) pg.push({ x: lerp(gt.x, hx, w / 10), y: lerp(gt.y, hy + 46, w / 10) - Math.sin(w / 10 * Math.PI) * 50 });
                for (var v = 0; v <= 14; v++) pg.push({ x: hx + Math.sin(v * 1.3) * 34, y: hy + 46 + Math.cos(v * 1.7) * 18 });
                await this.gestoDemo(mano, pg, 60, true);
                this.subir(0, 0, "demo");
                await this.esperaDemo(400);
                await this.demoCajones(mano);
            }
        } catch (e) {
            console.warn("[Lija] demo", e);
        }
        if (this.puntero && this.puntero.demo) this.subir(0, 0, "demo");
        this.lupa.agarrada = false;
        this.ruedaT.agarrada = false;
        this.guanteT.agarrado = false;
        this.reiniciarMuestra();
        this.demoActiva = false;
        this.cambiarEstado(antes === "demo" ? "instruccion" : antes);
        void self;
    };

    /** Deja la muestra como antes de la demo (rampa plana, rueda quieta, exploración en cero). */
    P.reiniciarMuestra = function () {
        var mec = mecanica();
        this.objs.forEach(function (o) {
            if (o.ex) { o.ex.hecho = 0; o.ex.completo = false; o.ex.toques = 0; }
            o.avisoMitad = false; o.tLupa = 0; o.lupaAvisada = false; o.comp = 0; o.giro = 0;
        });
        if (mec === "rampa") { this.tw({ targets: this.rampaT, v: 0, duration: 500 }); this.rampaT.s = 70; this.rampaT.vel = 0; }
        if (mec === "rueda") { this.ruedaT.vel = 0; this.ruedaT.agarrada = false; }
        if (mec === "caja") { this.guanteT.agarrado = false; this.guanteT.dentro = false; }
        this.encenderCajones(false);
    };

    // ------------------------------------------------------------------ escena de finalización

    /**
     * Se apaga la luz del taller, cada cajón se abre mostrando lo que guardó, aparece una medalla de madera áspera
     * y la hoja de lija la pule en vivo hasta que brilla; la cinta, el título y el confeti cierran la escena (después
     * script.js abre la victoria con las cortinas).
     */
    P.cinematica = async function (textos) {
        var L = this.L, self = this, a = this.amb;
        this.entradaOn = false;
        this.cambiarEstado("finalizacion");
        this.mostrarHerramientas("ninguna");
        this.lupaOculta = true;
        this.limpiarNivel();
        await this.tw({ targets: a, oscuro: 1, duration: 700 });
        for (var i = 0; i < this.cajones.length; i++) {
            var m = this.cajones[i];
            m.on = true; m.brillo = 1; m.esc = 1.1;
            this.dibujarCajon(m);
            this.abrirCajon(m, 900);
            (this.coleccion[m.clase] || []).slice(-4).forEach(function (id, j) {
                var im = self.img(claveDibujo(id), m.d.x - m.d.w / 2 + 30, m.d.y, 0.01).setDepth(27);
                m.minis.push(im);
                self.time.delayedCall(j * 90, function () { var s = 0.13 / kz(im.texture.key); self.tw({ targets: im, scaleX: s, scaleY: s, duration: 380, ease: "Back.Out" }); });
            });
            this.colocarMinis(m);
            this.chispas(m.d.x, m.d.y, "estrella", [COL[m.clase].fondo, 0xffffff], 8, { vel: 160, vida: 1, s: 0.6, grav: 120, depth: 90 });
            sonar("ding");
            await sleep(520);
        }
        await this.tw({ targets: a, oscuro: 0.5, duration: 500 });
        var cy = 300;
        var luz = this.img("resplandor", L.cx, cy, 3.2).setDepth(91).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff3bf).setAlpha(0);
        this.tw({ targets: luz, alpha: 0.5, duration: 500 });
        var pul = this.crearPulible("medallaAspera", "medallaPulida", L.cx, cy, 0.9, 12, 12);
        pul.im.setDepth(92).setScale(0.05);
        sonar("aparece");
        await this.tw({ targets: pul.im, scaleX: 0.9 / pul.k, scaleY: 0.9 / pul.k, duration: 600, ease: "Back.Out" });
        this.enfocar(L.cx, cy, pul.ancho / 2 + 30, pul.alto / 2 + 24, "¡PULIENDO TU MEDALLA!");
        var lija = this.crearObjeto("lija", { demo: true });
        lija.estado = "cine";
        lija.cont.setDepth(94).setPosition(-200, cy - 60);
        lija.s = lija.sObj = 0.5;
        lija.cont.setScale(0.5);
        lija.energia = 1;
        sonar("deslizarMetal");
        await this.tw({ targets: lija.cont, x: L.cx - pul.ancho / 2 + 20, y: cy - pul.alto * 0.28, duration: 700, ease: "Cubic.Out" });
        await this.pulirPasadas(pul, lija, 6, 520, 200);
        sonar("pffDing");
        this.enfocar(null);
        a.fiesta = true;
        var cinta = this.img("cintaMedalla", L.cx, cy - pul.alto / 2 - 10, 0.1).setDepth(91);
        this.tw({ targets: cinta, scaleX: 1 / kz("cintaMedalla"), scaleY: 1 / kz("cintaMedalla"), y: cy - pul.alto / 2 - 40, duration: 500, ease: "Back.Out" });
        var tit = this.texto(L.cx, cy + pul.alto / 2 + 40, (textos && textos.titulo) || "¡Científico de la Fricción!", 34, "#ffe8cc", "#a63d00").setDepth(97).setScale(0.1);
        this.tw({ targets: tit, scaleX: 1, scaleY: 1, duration: 600, ease: "Back.Out" });
        this.tw({ targets: lija.cont, x: L.cx + pul.ancho / 2 + 110, y: cy + 40, angle: 14, duration: 600, ease: "Quad.Out" });
        sonar("fanfarria");
        for (var k = 0; k < 4; k++) {
            this.confeti(L.cx + (k - 1.5) * 220, 260, 40);
            this.estrellas(L.cx, cy, 16);
            await sleep(600);
        }
        this.tw({ targets: pul.im, angle: 5, duration: 700, yoyo: true, repeat: 2 });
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

    /* La mano de la caja misteriosa es la misma de las demos de todos los juegos (tutorial/img). */
    var MANO_COMUN = { manoComun: "../../../tutorial/img/Mano.png", manoComunToca: "../../../tutorial/img/Mano-bolita.gif" };
    var manosComunes = {};
    function manosListas() {
        return Promise.all(Object.keys(MANO_COMUN).map(function (k) {
            return new Promise(function (resolve) {
                var im = new Image();
                var fin = function (ok) { if (ok && im.naturalWidth) manosComunes[k] = im; resolve(); };
                im.onload = function () { fin(true); };
                im.onerror = function () { fin(false); };
                setTimeout(function () { fin(false); }, 4000);
                im.src = MANO_COMUN[k];
            });
        }));
    }

    function fuentesListas() {
        if (!document.fonts || !document.fonts.load) return Promise.resolve();
        return Promise.race([document.fonts.load("700 20px Fredoka"), sleep(1500)]).catch(function () { /* Arial */ });
    }

    function conEscena(fn) { return function () { return escena ? fn.apply(null, arguments) : Promise.resolve(); }; }

    global.EscenaLija = {
        montar: function (contenedor, config) {
            el = contenedor;
            S.cfg = config;
            // objetos: ficha del inventario común + lo que cambie el config.json del juego (ver ../comun/inventario-texturas.js)
            S.objetos = global.InventarioTexturas ? global.InventarioTexturas.combinar(config, { binario: false, edad: 5, todos: true }) : (config.objetos || {});
            config.objetos = S.objetos;
            S.retos = config.retos || [];
            S.juego = config.juego || {};
            ponerNivel(0);
            S.retos.forEach(function (r) { var av = R.revisarReto(r, S.objetos); if (av.length) console.warn("[Lija] avisos del nivel " + (r.id || ""), av); });
            if (!Phaser || !el || !G) return Promise.resolve(false);
            return Promise.all([fuentesListas(), G.preparar(idsConDibujo()), manosListas()]).then(function () {
                return new Promise(function (resolve) {
                    espera = resolve;
                    juego = new Phaser.Game({
                        type: Phaser.AUTO, parent: el, backgroundColor: "#3b2410", banner: false,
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
        estado: function (n) { if (n && escena && R.esEstado(n)) escena.cambiarEstado(n); return escena ? escena.estado : null; },
        entrada: function (on) { if (escena) { escena.entradaOn = !!on; escena.tQuieto = 0; if (!on && escena.puntero && !escena.puntero.demo) escena.subir(escena.puntero.x, escena.puntero.y, escena.puntero.id); } },
        ayudaAutomatica: function (on) { if (escena) escena.ayudaAuto = !!on; },
        pista: function () { if (escena) { escena.ayudaVisible = false; escena.ayudaG.clear(); } },
        encender: conEscena(function () {
            escena.amb.luzObj = 0.45;
            escena.amb.flash = 0.5;
            sonar("encender");
            escena.cajones.forEach(function (m, i) { escena.time.delayedCall(300 + i * 120, function () { m.brillo = 1; m.esc = 1.08; sonar("ding"); }); });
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
        actual: function () { var o = escena && escena.actual; return o ? { id: o.id, clase: o.clase, especial: o.especial, avance: o.ex ? R.avance(o.ex) : 1, estado: o.estado } : null; },
        layout: function () { return escena ? escena.L : calcularLayout(); },
        aPantalla: aPantalla,
        /** Pruebas: gestos sin dedo. */
        probar: {
            escena: function () { return escena; },
            frotar: function (n) {
                var o = escena.actual; if (!o) return false;
                var x0 = o.cont.x - 60, y0 = o.cont.y - 30;
                escena.bajar(x0, y0, 99, false);
                for (var i = 0; i < (n || 40); i++) {
                    escena.mover(x0 + (i % 2 ? 110 : 0), y0 + (i % 6) * 10, 99);
                    if (escena.puntero && escena.puntero.c) { escena.frotarLija(escena.puntero); escena.puntero.c.x = escena.puntero.x; escena.puntero.c.y = escena.puntero.y; }
                }
                escena.subir(x0, y0, 99);
                return o.ex ? R.avance(o.ex) : null;
            },
            elegir: function (clase) { var m = escena.cajon(clase); escena.bajar(m.d.x, m.d.y, 98, false); escena.subir(m.d.x, m.d.y, 98); return escena.estado; },
            inclinar: function (v) {
                var pa = escena.L.palanca;
                escena.bajar(pa.x, escena.yPalanca(), 97, false);
                escena.mover(pa.x, lerp(pa.y0, pa.y1, v == null ? 1 : v), 97);
                escena.subir(pa.x, pa.y1, 97);
                return escena.rampaT.v;
            },
            girar: function (vueltas) {
                var c = escena.L.rueda, pr = escena.perilla();
                escena.bajar(pr.x, pr.y, 96, false);
                var a0 = escena.ruedaT.ang - Math.PI / 2, n = Math.round((vueltas || 3) * 24);
                for (var i = 1; i <= n; i++) escena.mover(c.x + Math.cos(a0 + i / 24 * Math.PI * 2) * 56, c.y + Math.sin(a0 + i / 24 * Math.PI * 2) * 56, 96);
                escena.subir(0, 0, 96);
                return escena.actual && escena.actual.ex ? R.avance(escena.actual.ex) : null;
            },
            tantear: function (n) {
                var o = escena.actual, gt = escena.guanteT; if (!o) return false;
                var hx = o.cont.x, hy = o.cont.y + 6 * o.s + 46;
                escena.bajar(gt.x, gt.y, 95, false);
                escena.mover(hx, hy, 95);
                for (var i = 0; i < (n || 60); i++) escena.mover(hx + (i % 2 ? 30 : -30), hy + (i % 5) * 4, 95);
                escena.subir(hx, hy, 95);
                return R.avance(o.ex);
            }
        }
    };
})(typeof window !== "undefined" ? window : globalThis);
