/**
 * EscenaCorteza — el laboratorio natural de texturas de «¡La Corteza de Árbol!» (Phaser 4, mundo fijo de 1280 × 720).
 *
 *   fondo:     pared de tablones, enredaderas que se mecen (y se agitan cuando el niño acierta o las toca), hojas que
 *              caen, motas de polvo en los rayos de sol, helechos en macetas; todo reacciona a lo que hace el niño.
 *   centro:    el ESCÁNER DE MATERIALES: dos pilares de madera con luces verdes, una viga con el medidor de
 *              exploración y, detrás del vidrio, el bosque. Abajo la plataforma (una rodaja de tronco).
 *   la muestra se explora distinto en cada reto (config.retos[].mecanica):
 *                trazo   — la corteza: seguir con el dedo sus grietas; cada canal se enciende por donde pasa el dedo.
 *                calco   — un papel tapa la muestra y se frota con el crayón: sale (o no) el dibujo del relieve.
 *                hormiga — se guía a la hormiguita por el sendero sobre la muestra: en lo áspero tropieza.
 *                huella  — se aprieta la muestra contra el barro y queda su huella (con grietas o lisita).
 *   abajo:     dos opciones, SUAVE y ÁSPERO, con candado hasta que la exploración termina.
 *   lados:     el módulo Nube (SUAVE, izquierda) y el módulo Verde (ÁSPERO, derecha, estructura rústica con hueco
 *              donde encaja la corteza).
 *
 * No decide (ReglasCorteza) ni habla (script.js): dibuja, lee el dedo y avisa con eventos.
 */
(function (global) {
    "use strict";

    var R = global.ReglasCorteza;
    var G = global.GraficosCorteza;
    var Phaser = global.Phaser;
    var W = 1280, H = 720;
    var FUENTE = "Fredoka, 'Arial Rounded MT Bold', Arial, sans-serif";

    var COL = {
        suave: { fondo: 0xf783ac, borde: 0xa61e4d, claro: 0xfff0f6 },
        aspero: { fondo: 0x40c057, borde: 0x2b6e1f, claro: 0xd3f9d8 }
    };
    var NOMBRE = { suave: "SUAVE", aspero: "ÁSPERO" };
    var ICONO = { suave: "icoSuave", aspero: "icoAspero" };
    /** Partículas que suelta cada cualidad al explorarla. */
    var PARTI = {
        suave: { key: "mota", tintes: [0xffffff, 0xfff0f6, 0xffdeeb] },
        aspero: { key: "aserrin", tintes: [0x8a5a2b, 0xc69c72, 0x5c3d1e, 0xa47148] }
    };
    var HOJAS = [0x69db7c, 0x40c057, 0xa9e34b, 0xffd43b, 0xf59f00, 0x94d82d];

    var cb = {};
    var S = { cfg: null, objetos: {}, retos: [], nivel: 0, reto: null, juego: {} };
    var juego = null, escena = null, el = null, espera = null;

    // ------------------------------------------------------------------ utilidades

    function emitir(n, d) { if (cb[n]) { try { cb[n](d); } catch (e) { console.error("[Corteza] evento " + n, e); } } }
    function sonar(n, a, b) { var s = global.SonidosCorteza; if (s && typeof s[n] === "function") { try { s[n](a, b); } catch (e) { /* sin audio */ } } }
    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    function lerp(a, b, t) { return a + (b - a) * t; }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function dist(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
    function kz(key) { var c = G.lienzo(key); return c && c.__escala ? c.__escala : 1; }
    function hsv(h, s, v) { return Phaser.Display.Color.HSVToRGB(((h % 1) + 1) % 1, s, v).color; }
    function mecanica() { return (S.reto && S.reto.mecanica) || "trazo"; }
    function cfgObj(id) { return S.objetos[id] || {}; }
    /** Objetos del juego y los dibujos que piden (para rasterizar solo esos). */
    function idsConDibujo() {
        var ids = Object.keys(S.objetos);
        return ids.concat(ids.map(function (id) { return S.objetos[id].dibujo; }).filter(Boolean));
    }
    function hex(n) { return "#" + n.toString(16).padStart(6, "0"); }
    function info(o, extra) {
        var d = { id: o.id, clase: o.clase, especial: o.especial === "corteza", mecanica: o.mec || mecanica(), nombre: o.nombre, demo: !!o.demo };
        Object.keys(extra || {}).forEach(function (k) { d[k] = extra[k]; });
        return d;
    }

    // ------------------------------------------------------------------ distribución

    function calcularLayout() {
        return {
            cx: 640, cy: 335,
            piso: 630,
            pilares: [318, 962],
            viga: { y0: 68, y1: 124 },
            vidrio: { x0: 346, x1: 934, y0: 124, y1: 540 },
            medidor: { x: 690, y: 96, w: 330, h: 22 },
            plataforma: { x: 640, y: 552, rx: 300, ry: 40 },
            opciones: { suave: { x: 500, y: 652, w: 240, h: 82 }, aspero: { x: 780, y: 652, w: 240, h: 82 } },
            modulos: { suave: { x: 150, y: 345, w: 214, h: 300 }, aspero: { x: 1130, y: 345, w: 214, h: 300 } },
            barro: { x: 640, y: 505, w: 500, h: 112 },
            colgar: { x: 640, y: 250 }
        };
    }

    // ------------------------------------------------------------------ escena

    function Escena() { Phaser.Scene.call(this, { key: "laboratorio-natural" }); }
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
            var terminar = function () { if (hecho) return; hecho = true; if (fin) { try { fin(); } catch (e) { console.error("[Corteza] tween", e); } } resolve(); };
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
            stroke: borde || "#2b1a0e", strokeThickness: Math.max(3, Math.round(tam / 6))
        }).setOrigin(0.5);
    };

    P.create = function () {
        escena = this;
        var self = this;
        G.claves().forEach(function (k) { if (!self.textures.exists(k)) self.textures.addCanvas(k, G.lienzo(k)); });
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
        this.coleccion = { suave: [], aspero: [] };
        this.usados = {};
        this.prog = R.nuevoProgreso(0);
        this.amb = { act: 0, ilum: 0.2, verde: 0, ambar: 0, fiesta: false, hue: 0, oscuro: 0, medidor: 0, medidorObj: 0, escaneo: 0, viento: 0 };
        this.dedo = { x: -999, y: -999, on: false };
        this.crearFondo();
        this.crearEscaner();
        this.crearModulos();
        this.crearOpciones();
        this.trazoG = this.add.graphics().setDepth(26);
        this.yemaG = this.add.graphics().setDepth(64);
        this.ayudaG = this.add.graphics().setDepth(70);
        this.capaLuz = this.add.graphics().setDepth(40);
        this.velo = this.add.rectangle(0, 0, W, H, 0x1a0f07, 0).setOrigin(0).setDepth(200);

        this.input.on("pointerdown", function (p) { self.bajar(p.worldX, p.worldY, p.id, false); });
        this.input.on("pointermove", function (p) { self.mover(p.worldX, p.worldY, p.id); });
        this.input.on("pointerup", function (p) { self.subir(p.worldX, p.worldY, p.id); });
        this.input.on("gameout", function () { if (self.puntero && !self.puntero.demo) self.subir(self.puntero.x, self.puntero.y, self.puntero.id); });

        if (espera) { var r = espera; espera = null; r(true); }
    };

    // ------------------------------------------------------------------ fondo: laboratorio de madera con plantas (reacciona a todo)

    P.crearFondo = function () {
        var L = this.L, g = this.add.graphics().setDepth(0), i, r = Phaser.Math.RND;
        r.sow(["corteza"]);
        // pared de tablones verticales, cálida
        for (i = 0; i < 20; i++) {
            var x = i * 64, tono = 0.86 + r.frac() * 0.14;
            g.fillStyle(Phaser.Display.Color.GetColor(Math.round(150 * tono), Math.round(104 * tono), Math.round(64 * tono)), 1);
            g.fillRect(x, 0, 64, L.piso);
            g.fillStyle(0x000000, 0.18); g.fillRect(x, 0, 3, L.piso);
            g.fillStyle(0xffffff, 0.06); g.fillRect(x + 4, 0, 6, L.piso);
            for (var k = 0; k < 3; k++) { g.lineStyle(2, 0x6b4423, 0.35); var vy = r.between(20, L.piso - 40); g.beginPath(); g.moveTo(x + 14, vy); g.lineTo(x + 30, vy + 18); g.lineTo(x + 50, vy + 6); g.strokePath(); }
            if (r.frac() < 0.35) { var ny = r.between(60, L.piso - 60); g.fillStyle(0x6b4423, 0.6); g.fillEllipse(x + 32, ny, 16, 24); g.fillStyle(0x3b2414, 0.7); g.fillEllipse(x + 32, ny, 6, 10); }
        }
        // zócalo y piso de madera con musgo en las juntas
        g.fillStyle(0x5c3a1c, 1); g.fillRect(0, L.piso - 14, W, 14);
        g.fillStyle(0x6e4a2c, 1); g.fillRect(0, L.piso, W, H - L.piso);
        for (i = 0; i < 8; i++) { g.lineStyle(3, 0x4a2e19, 0.8); g.lineBetween(0, L.piso + i * 12 + 6, W, L.piso + i * 12 + 6); }
        for (i = 0; i < 30; i++) { g.fillStyle(0x82c91e, 0.55); g.fillCircle(r.between(0, W), L.piso + 6 + r.between(0, 7) * 12, r.between(3, 7)); }
        // rayos de sol desde arriba a la izquierda
        this.rayos = this.add.graphics().setDepth(1).setBlendMode(Phaser.BlendModes.ADD);
        // helechos en macetas junto a los pilares
        this.helechos = [{ x: 268, y: 628, s: 1 }, { x: 1012, y: 628, s: 1 }, { x: 34, y: 640, s: 0.8 }, { x: 1250, y: 640, s: 0.8 }].map(function (h) { h.fase = r.frac() * 6; h.agita = 0; return h; });
        this.helechoG = this.add.graphics().setDepth(8);
        // enredaderas que cuelgan del techo y de la viga del escáner
        this.lianas = [];
        [40, 120, 210, 300, 400, 520, 760, 880, 980, 1070, 1160, 1240].forEach(function (lx, j) {
            this.lianas.push({ x: lx, largo: 70 + ((j * 37) % 90) + (lx > 330 && lx < 950 ? -10 : 40), fase: j * 0.9, agita: 0 });
        }, this);
        this.lianaG = this.add.graphics().setDepth(35);
        // hojas que caen y motas de polvo en la luz
        this.hojas = [];
        for (i = 0; i < 14; i++) {
            var h = this.img("hoja", r.between(0, W), r.between(-400, L.piso), 0.6 + r.frac() * 0.5).setDepth(36).setTint(HOJAS[i % HOJAS.length]);
            this.hojas.push({ im: h, vy: 20 + r.frac() * 30, fase: r.frac() * 6, giro: (r.frac() - 0.5) * 2 });
        }
        this.polvo = [];
        for (i = 0; i < 30; i++) {
            var p = this.img("punto", r.between(0, W), r.between(0, L.piso), 0.25 + r.frac() * 0.25).setDepth(37).setTint(0xfff3bf).setBlendMode(Phaser.BlendModes.ADD);
            this.polvo.push({ im: p, f: r.frac() * 6, vx: (r.frac() - 0.5) * 10, vy: (r.frac() - 0.5) * 6 });
        }
        this.luciernagas = [];
    };

    P.dibujarFondoVivo = function (dt) {
        var a = this.amb, t = this.t, L = this.L, self = this, dd = this.dedo;
        // rayos de sol: más intensos con la actividad y al iluminar
        var rg = this.rayos, rint = 0.05 + a.ilum * 0.08 + a.act * 0.05 + (a.fiesta ? 0.06 : 0);
        rg.clear();
        for (var i = 0; i < 4; i++) {
            var x0 = -60 + i * 150 + Math.sin(t * 0.3 + i) * 20;
            rg.fillStyle(0xfff3bf, rint * (0.8 + Math.sin(t * 0.8 + i * 2) * 0.2));
            rg.fillTriangle(x0, -10, x0 + 80, -10, x0 + 520, L.piso);
            rg.fillTriangle(x0, -10, x0 + 520, L.piso, x0 + 400, L.piso);
        }
        // helechos que se mecen
        var hg = this.helechoG;
        hg.clear();
        this.helechos.forEach(function (h) {
            h.agita = Math.max(0, h.agita - dt * 0.8);
            if (dd.on && dist(dd.x, dd.y, h.x, h.y - 60) < 120) h.agita = Math.min(1, h.agita + dt * 3);
            var s = h.s, mece = Math.sin(t * 1.4 + h.fase) * (0.06 + a.viento * 0.25 + h.agita * 0.3);
            hg.fillStyle(0x8f5b34, 1); hg.fillRect(h.x - 34 * s, h.y - 40 * s, 68 * s, 44 * s);
            hg.fillStyle(0xa9714b, 1); hg.fillRect(h.x - 40 * s, h.y - 48 * s, 80 * s, 12 * s);
            for (var k = 0; k < 7; k++) {
                var ang = -Math.PI / 2 + (k - 3) * 0.32 + mece * (1 + k * 0.08), largo = (80 + (k % 3) * 18) * s;
                var bx = h.x, by = h.y - 48 * s;
                hg.lineStyle(5 * s, 0x2b8a3e, 1);
                hg.lineBetween(bx, by, bx + Math.cos(ang) * largo, by + Math.sin(ang) * largo);
                for (var q = 1; q < 6; q++) {
                    var px = bx + Math.cos(ang) * largo * q / 6, py = by + Math.sin(ang) * largo * q / 6, fl = (14 - q * 1.6) * s;
                    hg.fillStyle(k % 2 ? 0x51cf66 : 0x40c057, 1);
                    hg.fillEllipse(px + Math.cos(ang + 1.3) * fl * 0.6, py + Math.sin(ang + 1.3) * fl * 0.6, fl, fl * 0.5);
                    hg.fillEllipse(px + Math.cos(ang - 1.3) * fl * 0.6, py + Math.sin(ang - 1.3) * fl * 0.6, fl, fl * 0.5);
                }
            }
        });
        // enredaderas: se mecen con el viento, se agitan con el dedo y con los aciertos
        var lg = this.lianaG;
        lg.clear();
        this.lianas.forEach(function (li) {
            li.agita = Math.max(0, li.agita - dt * 0.7);
            if (dd.on && Math.abs(dd.x - li.x) < 60 && dd.y < li.largo + 40) { if (li.agita < 0.5) sonar("hojas"); li.agita = 1; }
            var amp = 6 + a.viento * 22 + li.agita * 26, y0 = li.x > 330 && li.x < 950 ? L.viga.y1 - 4 : 0;
            var prev = { x: li.x, y: y0 };
            for (var s2 = 1; s2 <= 8; s2++) {
                var f = s2 / 8, px = li.x + Math.sin(t * 1.6 + li.fase + f * 2) * amp * f, py = y0 + li.largo * f;
                lg.lineStyle(4, 0x2b6e1f, 1); lg.lineBetween(prev.x, prev.y, px, py);
                lg.fillStyle(s2 % 2 ? 0x51cf66 : 0x69db7c, 1);
                lg.fillEllipse(px + (s2 % 2 ? 9 : -9), py - 2, 16, 9);
                prev = { x: px, y: py };
            }
            lg.fillStyle(0x94d82d, 1); lg.fillCircle(prev.x, prev.y + 4, 5);
        });
        // hojas que caen (más con la actividad, el viento y la fiesta)
        var caer = 1 + a.act * 1.4 + a.viento * 2 + (a.fiesta ? 1.5 : 0);
        this.hojas.forEach(function (h) {
            h.fase += dt * 2;
            h.im.y += h.vy * dt * caer;
            h.im.x += (Math.sin(h.fase) * 30 + a.viento * 60) * dt;
            h.im.rotation += h.giro * dt * caer;
            if (dd.on) { var d = dist(h.im.x, h.im.y, dd.x, dd.y); if (d < 90) { h.im.x += (h.im.x - dd.x) / d * 120 * dt; h.im.y += (h.im.y - dd.y) / d * 60 * dt; } }
            if (h.im.y > L.piso + 10) { h.im.y = -30; h.im.x = Math.random() * W; }
            if (h.im.x > W + 30) h.im.x = -20;
        });
        // motas de polvo que flotan y huyen del dedo
        this.polvo.forEach(function (p) {
            p.f += dt;
            p.im.x += (p.vx + Math.sin(p.f) * 6) * dt; p.im.y += (p.vy + Math.cos(p.f * 0.7) * 4) * dt;
            if (dd.on) { var d = dist(p.im.x, p.im.y, dd.x, dd.y); if (d < 80) { p.im.x += (p.im.x - dd.x) / d * 80 * dt; p.im.y += (p.im.y - dd.y) / d * 80 * dt; } }
            if (p.im.x < -10) p.im.x = W + 5; else if (p.im.x > W + 10) p.im.x = -5;
            if (p.im.y < -10) p.im.y = L.piso; else if (p.im.y > L.piso) p.im.y = 0;
            p.im.setAlpha(0.25 + 0.35 * Math.abs(Math.sin(p.f * 1.3)) + a.ilum * 0.2);
        });
        // luciérnagas en la fiesta
        if (a.fiesta && this.luciernagas.length < 24 && Math.random() < dt * 10) {
            var lu = this.img("punto", Math.random() * W, 200 + Math.random() * 400, 0.5).setDepth(38).setTint(0xd8f5a2).setBlendMode(Phaser.BlendModes.ADD);
            this.luciernagas.push({ im: lu, f: Math.random() * 6, vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 30 });
        }
        for (var j = this.luciernagas.length - 1; j >= 0; j--) {
            var lc = this.luciernagas[j];
            lc.f += dt * 3;
            lc.im.x += (lc.vx + Math.sin(lc.f) * 20) * dt; lc.im.y += (lc.vy + Math.cos(lc.f * 0.8) * 16) * dt;
            lc.im.setAlpha(0.3 + 0.7 * Math.abs(Math.sin(lc.f)));
            if (!a.fiesta && Math.random() < dt) { lc.im.destroy(); this.luciernagas.splice(j, 1); }
        }
        void self;
    };

    /** Las plantas se agitan (acierto, fin de exploración, canal completo). */
    P.agitarPlantas = function (fuerza) {
        this.lianas.forEach(function (l) { l.agita = Math.max(l.agita, fuerza || 1); });
        this.helechos.forEach(function (h) { h.agita = Math.max(h.agita, fuerza || 1); });
        this.amb.viento = Math.max(this.amb.viento, (fuerza || 1) * 0.8);
        sonar("hojas");
    };

    // ------------------------------------------------------------------ escáner de materiales y plataforma

    P.crearEscaner = function () {
        var L = this.L, v = L.vidrio;
        // bosque detrás del vidrio (se mece en update)
        this.bosque = this.add.graphics().setDepth(2);
        this.arboles = [];
        for (var i = 0; i < 9; i++) this.arboles.push({ x: v.x0 + 20 + i * 70 + (i % 2) * 18, alto: 170 + (i * 53) % 110, ancho: 70 + (i * 31) % 40, fase: i * 0.8, lejos: i % 3 === 0 });
        // marco del escáner: pilares, viga y plataforma
        this.marco = this.add.graphics().setDepth(14);
        this.luzMarco = this.add.graphics().setDepth(15).setBlendMode(Phaser.BlendModes.ADD);
        this.cartel = this.texto(L.cx, L.viga.y0 - 22, "ESCÁNER DE MATERIALES", 22, "#fff3bf", "#3b2414").setDepth(16);
        this.medidorTxt = this.texto(L.medidor.x - L.medidor.w / 2 - 84, L.medidor.y + 1, "EXPLORA", 18, "#d3f9d8", "#1f3d12").setDepth(17);
        this.medidorG = this.add.graphics().setDepth(17);
        this.platG = this.add.graphics().setDepth(9);
        this.dibujarMarco();
    };

    P.dibujarMarco = function () {
        var L = this.L, g = this.marco, v = L.vidrio;
        g.clear();
        // pilares de tronco con corteza
        L.pilares.forEach(function (x) {
            g.fillStyle(0x000000, 0.25); g.fillRoundedRect(x - 26, v.y0 - 50, 60, L.plataforma.y - v.y0 + 70, 14);
            g.fillStyle(0x6e4a2c, 1); g.fillRoundedRect(x - 28, v.y0 - 56, 56, L.plataforma.y - v.y0 + 70, 14);
            g.fillStyle(0x8b5e34, 1); g.fillRoundedRect(x - 20, v.y0 - 50, 20, L.plataforma.y - v.y0 + 58, 8);
            for (var y = v.y0; y < L.plataforma.y; y += 38) { g.lineStyle(3, 0x3b2414, 0.7); g.lineBetween(x - 18, y, x - 6, y + 22); g.lineBetween(x + 6, y + 10, x + 16, y + 30); }
        });
        // viga superior
        g.fillStyle(0x000000, 0.3); g.fillRoundedRect(L.pilares[0] - 44, L.viga.y0 + 6, L.pilares[1] - L.pilares[0] + 88, L.viga.y1 - L.viga.y0, 16);
        g.fillStyle(0x7a5232, 1); g.fillRoundedRect(L.pilares[0] - 44, L.viga.y0, L.pilares[1] - L.pilares[0] + 88, L.viga.y1 - L.viga.y0, 16);
        g.fillStyle(0x9c6b3f, 1); g.fillRoundedRect(L.pilares[0] - 36, L.viga.y0 + 6, L.pilares[1] - L.pilares[0] + 72, 14, 7);
        // cartel colgado de la viga
        g.fillStyle(0x3b2414, 1); g.fillRoundedRect(L.cx - 190, L.viga.y0 - 42, 380, 40, 12);
        g.fillStyle(0x5c3a1c, 1); g.fillRoundedRect(L.cx - 184, L.viga.y0 - 38, 368, 32, 10);
        // musgo sobre la viga
        for (var k = 0; k < 18; k++) { g.fillStyle(k % 2 ? 0x82c91e : 0x5c940d, 1); g.fillCircle(L.pilares[0] - 30 + k * 38 + (k % 3) * 6, L.viga.y0 + 2, 9 + (k % 4) * 2); }
        // marco del vidrio
        g.lineStyle(8, 0x5c3a1c, 1); g.strokeRoundedRect(v.x0 - 4, v.y0 - 4, v.x1 - v.x0 + 8, v.y1 - v.y0 + 8, 18);
    };

    P.dibujarBosque = function () {
        var g = this.bosque, v = this.L.vidrio, t = this.t, a = this.amb, self = this;
        g.clear();
        // cielo y luz del bosque detrás del vidrio (más claro al iluminar)
        var bandas = 10;
        for (var i = 0; i < bandas; i++) {
            var f = i / (bandas - 1);
            var c = Phaser.Display.Color.Interpolate.ColorWithColor(Phaser.Display.Color.ValueToColor(0xd3f9d8), Phaser.Display.Color.ValueToColor(0x8ce99a), 100, Math.round(f * 100));
            g.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b), 1);
            g.fillRect(v.x0, v.y0 + (v.y1 - v.y0) * i / bandas, v.x1 - v.x0, (v.y1 - v.y0) / bandas + 1);
        }
        g.fillStyle(0xfff9db, 0.5 + a.ilum * 0.3); g.fillCircle(v.x1 - 90, v.y0 + 70, 40);
        // árboles lejanos (suaves) y cercanos (con tronco)
        this.arboles.forEach(function (ar) {
            var mece = Math.sin(t * 0.9 + ar.fase) * (4 + a.viento * 16);
            var base = v.y1 - 10, col = ar.lejos ? 0x96d9a0 : 0x51a85c;
            g.fillStyle(ar.lejos ? 0xb08968 : 0x7f5539, ar.lejos ? 0.5 : 0.85);
            g.fillRect(ar.x - 8, base - ar.alto * 0.5, 16, ar.alto * 0.5);
            g.fillStyle(col, ar.lejos ? 0.6 : 0.9);
            g.fillCircle(ar.x + mece, base - ar.alto * 0.62, ar.ancho * 0.55);
            g.fillCircle(ar.x - ar.ancho * 0.3 + mece * 0.8, base - ar.alto * 0.5, ar.ancho * 0.42);
            g.fillCircle(ar.x + ar.ancho * 0.32 + mece * 0.8, base - ar.alto * 0.52, ar.ancho * 0.44);
            g.fillCircle(ar.x + mece * 1.1, base - ar.alto * 0.82, ar.ancho * 0.38);
        });
        // neblina para que la muestra resalte
        g.fillStyle(0xffffff, 0.28); g.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
        // rejilla del escáner
        g.lineStyle(1, 0x2b8a3e, 0.16 + a.escaneo * 0.3);
        for (var x = v.x0; x < v.x1; x += 42) g.lineBetween(x, v.y0, x, v.y1);
        for (var y = v.y0; y < v.y1; y += 42) g.lineBetween(v.x0, y, v.x1, y);
        void self;
    };

    P.dibujarLuces = function (dt) {
        var L = this.L, g = this.luzMarco, a = this.amb, t = this.t, v = L.vidrio;
        g.clear();
        var col = a.fiesta ? hsv(0.3 + Math.sin(t) * 0.08, 0.5, 1) : a.ambar > 0.05 ? 0xffc078 : 0x8ce99a;
        var int = 0.35 + a.act * 0.4 + a.verde * 0.5 + a.escaneo * 0.4 + (a.fiesta ? 0.4 : 0);
        // tiras de luz de los pilares
        L.pilares.forEach(function (x, i) {
            for (var y = v.y0 - 30; y < L.plataforma.y - 10; y += 26) {
                var on = 0.5 + 0.5 * Math.sin(t * 5 - y * 0.03 + i);
                g.fillStyle(col, Math.min(1, int * (0.3 + on * 0.7))); g.fillCircle(x + 14, y, 5);
            }
        });
        // barrido del escáner sobre la muestra
        if (a.escaneo > 0.01) {
            var by = lerp(v.y0 + 10, v.y1 - 10, (t * 0.7) % 1);
            g.fillStyle(0x69db7c, 0.16 * a.escaneo); g.fillRect(v.x0, by - 18, v.x1 - v.x0, 36);
            g.lineStyle(4, 0xb2f2bb, 0.8 * a.escaneo); g.lineBetween(v.x0, by, v.x1, by);
        }
        // plataforma: rodaja de tronco con anillos y aro de luz
        var p = L.plataforma, pg = this.platG;
        pg.clear();
        pg.fillStyle(0x3b2414, 1); pg.fillEllipse(p.x, p.y + 18, p.rx * 2, p.ry * 2 + 10);
        pg.fillStyle(0x8b5e34, 1); pg.fillRect(p.x - p.rx, p.y, p.rx * 2, 18);
        pg.fillStyle(0xd4a373, 1); pg.fillEllipse(p.x, p.y, p.rx * 2, p.ry * 2);
        for (var k = 1; k < 6; k++) { pg.lineStyle(2, 0xa47148, 0.7); pg.strokeEllipse(p.x, p.y, p.rx * 2 * (1 - k * 0.15), p.ry * 2 * (1 - k * 0.15)); }
        var aro = this.estado === "analisis" ? 0.6 + Math.sin(t * 5) * 0.3 : 0.15 + a.act * 0.4 + a.verde * 0.6;
        pg.lineStyle(6, a.ambar > 0.05 ? 0xffc078 : 0x69db7c, aro); pg.strokeEllipse(p.x, p.y, p.rx * 2 + 10, p.ry * 2 + 8);
        // medidor de exploración en la viga (se llena con hojas)
        var m = L.medidor, mg = this.medidorG, val = clamp(a.medidor, 0, 1);
        mg.clear();
        mg.fillStyle(0x1f3d12, 0.9); mg.fillRoundedRect(m.x - m.w / 2 - 6, m.y - m.h / 2 - 6, m.w + 12, m.h + 12, 16);
        if (val > 0.01) {
            mg.fillStyle(val >= 1 ? 0xd8f5a2 : 0x69db7c, 1); mg.fillRoundedRect(m.x - m.w / 2, m.y - m.h / 2, Math.max(m.h, m.w * val), m.h, m.h / 2);
            mg.fillStyle(0xffffff, 0.35); mg.fillRoundedRect(m.x - m.w / 2 + 6, m.y - m.h / 2 + 3, Math.max(8, m.w * val - 12), 6, 3);
            for (var q = 0; q < Math.floor(val * 8); q++) { mg.fillStyle(0x2b8a3e, 0.8); mg.fillEllipse(m.x - m.w / 2 + 20 + q * (m.w / 8), m.y, 14, 8); }
        }
        mg.lineStyle(3, val >= 1 ? 0xfff3bf : 0x8ce99a, 0.9); mg.strokeRoundedRect(m.x - m.w / 2 - 6, m.y - m.h / 2 - 6, m.w + 12, m.h + 12, 16);
    };

    // ------------------------------------------------------------------ módulos: Nube (SUAVE) y Verde (ÁSPERO)

    P.crearModulos = function () {
        var self = this;
        this.modulos = ["suave", "aspero"].map(function (clase) {
            var d = self.L.modulos[clase];
            var m = { clase: clase, d: d, cont: self.add.container(d.x, d.y).setDepth(22), brillo: 0, verde: 0, sacude: 0, esc: 1, minis: [], pieza: null, lleno: 0 };
            m.halo = self.img("resplandor", 0, 0, 2.2).setBlendMode(Phaser.BlendModes.ADD).setTint(COL[clase].fondo).setAlpha(0);
            m.bg = self.add.graphics();
            m.hueco = self.add.graphics();
            m.ico = self.img(ICONO[clase], -52, -d.h / 2 + 4, 0.5);
            m.txt = self.texto(22, -d.h / 2 + 6, NOMBRE[clase], 26, "#ffffff", hex(COL[clase].borde));
            m.sub = self.texto(0, d.h / 2 - 22, clase === "aspero" ? "MÓDULO VERDE" : "MÓDULO NUBE", 15, "#ffffff", hex(COL[clase].borde));
            m.cont.add([m.halo, m.bg, m.hueco, m.ico, m.txt, m.sub]);
            self.dibujarModulo(m);
            return m;
        });
    };

    P.modulo = function (clase) { return this.modulos.filter(function (m) { return m.clase === clase; })[0]; };
    /** Hueco (en el mundo) donde encaja la pieza del módulo. */
    P.huecoDe = function (m) { return { x: m.d.x, y: m.d.y - 34, w: 160, h: 110 }; };

    P.dibujarModulo = function (m) {
        var d = m.d, w = d.w, h = d.h, g = m.bg, c = COL[m.clase];
        g.clear();
        if (m.clase === "aspero") {
            // estructura rústica: panel verde entre troncos, con musgo y hojas
            g.fillStyle(0x000000, 0.3); g.fillRoundedRect(-w / 2 + 6, -h / 2 + 10, w, h, 18);
            g.fillStyle(0x2b6e1f, 1); g.fillRoundedRect(-w / 2 + 10, -h / 2 + 24, w - 20, h - 30, 14);
            g.fillStyle(0x51cf66, 1); g.fillRoundedRect(-w / 2 + 18, -h / 2 + 32, w - 36, h - 46, 12);
            g.fillStyle(0xffffff, 0.15); g.fillRoundedRect(-w / 2 + 24, -h / 2 + 38, w - 48, 16, 8);
            [-w / 2 + 8, w / 2 - 8].forEach(function (x) {
                g.fillStyle(0x6e4a2c, 1); g.fillRoundedRect(x - 13, -h / 2 + 10, 26, h, 10);
                g.fillStyle(0x9c6b3f, 1); g.fillRoundedRect(x - 9, -h / 2 + 14, 8, h - 8, 4);
                for (var y = -h / 2 + 30; y < h / 2; y += 34) { g.lineStyle(2, 0x3b2414, 0.8); g.lineBetween(x - 8, y, x + 6, y + 16); }
            });
            g.fillStyle(0x6e4a2c, 1); g.fillRoundedRect(-w / 2 - 6, -h / 2 - 18, w + 12, 40, 14);
            g.fillStyle(0x9c6b3f, 1); g.fillRoundedRect(-w / 2, -h / 2 - 14, w, 10, 5);
            for (var k = 0; k < 8; k++) { g.fillStyle(k % 2 ? 0x82c91e : 0x5c940d, 1); g.fillCircle(-w / 2 + 8 + k * 28, -h / 2 - 16, 8 + (k % 3) * 2); }
            g.fillStyle(0x40c057, 1); g.fillEllipse(w / 2 - 10, -h / 2 - 22, 34, 18); g.fillEllipse(-w / 2 + 14, -h / 2 - 20, 30, 16);
        } else {
            // módulo nube: panel acolchado rosado con bordes de nube
            g.fillStyle(0x000000, 0.25); g.fillRoundedRect(-w / 2 + 6, -h / 2 + 10, w, h, 40);
            g.fillStyle(c.borde, 1); g.fillRoundedRect(-w / 2, -h / 2 + 4, w, h, 40);
            g.fillStyle(c.fondo, 1); g.fillRoundedRect(-w / 2 + 8, -h / 2 + 10, w - 16, h - 18, 34);
            g.fillStyle(0xffffff, 0.2); g.fillRoundedRect(-w / 2 + 18, -h / 2 + 46, w - 36, 16, 8);
            for (var n = 0; n < 6; n++) { g.fillStyle(0xffffff, 1); g.fillCircle(-w / 2 + 20 + n * 35, -h / 2 + 2 + (n % 2) * 6, 22); }
            g.fillStyle(0xfff0f6, 1); g.fillRoundedRect(-w / 2 + 6, -h / 2 - 16, w - 12, 36, 16);
        }
        // hueco donde encaja la muestra
        var hu = m.hueco, hx = -80, hy = -34 - 55;
        hu.clear();
        hu.fillStyle(m.clase === "aspero" ? 0x1f3d12 : 0xa61e4d, 0.85); hu.fillRoundedRect(hx, hy, 160, 110, 16);
        hu.lineStyle(4, m.clase === "aspero" ? 0xd8f5a2 : 0xffdeeb, 0.6 + m.lleno * 0.4); hu.strokeRoundedRect(hx, hy, 160, 110, 16);
        if (!m.pieza) { hu.lineStyle(3, 0xffffff, 0.35); hu.strokeRoundedRect(hx + 14, hy + 14, 132, 82, 10); }
    };

    P.colocarMinis = function (m) {
        var n = m.minis.length;
        m.minis.forEach(function (mi, i) {
            var col = i % 3, fila = Math.floor(i / 3);
            mi.x = m.d.x - 62 + col * 62; mi.y = m.d.y + 44 + fila * 44;
            void n;
        });
    };

    // ------------------------------------------------------------------ opciones SUAVE y ÁSPERO (con candado hasta explorar)

    P.crearOpciones = function () {
        var self = this;
        this.opciones = ["suave", "aspero"].map(function (clase) {
            var d = self.L.opciones[clase];
            var op = { clase: clase, d: d, cont: self.add.container(d.x, d.y + 140).setDepth(50), abierta: false, visible: false, brillo: 0, sacude: 0, esc: 1, hover: 0, y: d.y + 140 };
            op.halo = self.img("resplandor", 0, 0, 1.6).setBlendMode(Phaser.BlendModes.ADD).setTint(COL[clase].fondo).setAlpha(0);
            op.bg = self.add.graphics();
            op.ico = self.img(ICONO[clase], -d.w / 2 + 52, 0, 0.62);
            op.txt = self.texto(30, 2, NOMBRE[clase], 32, "#ffffff", hex(COL[clase].borde));
            op.candado = self.add.graphics();
            op.cont.add([op.halo, op.bg, op.ico, op.txt, op.candado]);
            self.dibujarOpcion(op);
            return op;
        });
    };

    P.dibujarOpcion = function (op) {
        var d = op.d, w = d.w, h = d.h, c = COL[op.clase], g = op.bg;
        g.clear();
        var fondo = op.abierta ? c.fondo : 0x868e96, borde = op.abierta ? c.borde : 0x495057;
        g.fillStyle(0x000000, 0.3); g.fillRoundedRect(-w / 2 + 4, -h / 2 + 8, w, h, 24);
        g.fillStyle(borde, 1); g.fillRoundedRect(-w / 2, -h / 2 + 6, w, h, 24);
        g.fillStyle(fondo, 1); g.fillRoundedRect(-w / 2, -h / 2, w, h - 6, 24);
        g.fillStyle(0xffffff, 0.22); g.fillRoundedRect(-w / 2 + 10, -h / 2 + 6, w - 20, 14, 7);
        op.ico.setAlpha(op.abierta ? 1 : 0.55);
        op.txt.setAlpha(op.abierta ? 1 : 0.7);
        var k = op.candado;
        k.clear();
        if (!op.abierta) {
            k.fillStyle(0x343a40, 1); k.fillRoundedRect(w / 2 - 44, -h / 2 - 14, 34, 28, 6);
            k.lineStyle(5, 0x343a40, 1); k.beginPath(); k.arc(w / 2 - 27, -h / 2 - 14, 10, Math.PI, 0); k.strokePath();
            k.fillStyle(0xffd43b, 1); k.fillCircle(w / 2 - 27, -h / 2, 4);
        }
    };

    P.opcionEn = function (x, y) {
        for (var i = 0; i < this.opciones.length; i++) {
            var op = this.opciones[i], d = op.d;
            if (op.visible && Math.abs(x - d.x) < d.w / 2 + 8 && Math.abs(y - op.cont.y) < d.h / 2 + 8) return op;
        }
        return null;
    };
    P.opcion = function (clase) { return this.opciones.filter(function (o) { return o.clase === clase; })[0]; };

    /** Muestra u oculta las opciones (suben desde el piso). */
    P.mostrarOpciones = function (on) {
        var self = this;
        this.opciones.forEach(function (op, i) {
            op.visible = !!on;
            self.tw({ targets: op, y: on ? op.d.y : op.d.y + 140, delay: on ? i * 90 : 0, duration: on ? 520 : 300, ease: on ? "Back.Out" : "Quad.In" });
        });
    };
    /** Quita (o pone) el candado: las opciones se encienden con un brillo. */
    P.abrirOpciones = function (on) {
        var self = this;
        this.opciones.forEach(function (op, i) {
            var antes = op.abierta;
            op.abierta = !!on;
            if (on && !antes) self.time.delayedCall(i * 140, function () { op.brillo = 1; op.esc = 1.12; self.estrellas(op.d.x, op.d.y, 6, [COL[op.clase].fondo, 0xffffff]); });
            self.dibujarOpcion(op);
        });
        if (on) sonar("cajonesListos");
    };

    // ------------------------------------------------------------------ muestras

    P.crearObjeto = function (id, op) {
        op = op || {};
        var c = cfgObj(id), key = c.dibujo || ("obj-" + id);
        var o = {
            id: id, uid: id + "-" + Math.random().toString(36).slice(2, 7), clase: c.clase, nombre: c.nombre, especial: c.especial,
            demo: !!op.demo, mec: op.mec || mecanica(), x: this.L.cx, y: this.L.cy, s: 1, bump: 0, estado: "nuevo",
            fis: R.fisica(c.clase), extras: [], key: key, alfa: 1
        };
        o.sombra = this.img("sombraSuelo", this.L.cx, this.L.plataforma.y - 4, 1.6).setDepth(10).setAlpha(0.45);
        o.im = this.img(key, o.x, o.y, 1).setDepth(12);
        this.objs.push(o);
        return o;
    };

    P.destruirObjeto = function (o) {
        if (!o) return;
        o.im.destroy(); o.sombra.destroy();
        o.extras.forEach(function (e) { try { e.destroy(); } catch (er) { /* ya */ } });
        o.extras = [];
        if (o.texCalco && this.textures.exists(o.texCalco)) this.textures.remove(o.texCalco);
        var i = this.objs.indexOf(o);
        if (i >= 0) this.objs.splice(i, 1);
        if (this.actual === o) this.actual = null;
    };

    P.ponerObj = function (o) {
        var jit = o.bump > 0.01 ? (Math.random() - 0.5) * 6 * o.bump : 0;
        o.im.setPosition(o.x + jit, o.y + jit * 0.5).setScale(o.s / kz(o.key) * (1 + o.bump * 0.012)).setAlpha(o.alfa);
    };

    /** Ancho y alto de la muestra en el mundo. */
    P.tam = function (o) { var c = G.lienzo(o.key); return { w: (c ? c.width / kz(o.key) : 240) * o.s, h: (c ? c.height / kz(o.key) : 240) * o.s }; };
    P.sobreObj = function (o, x, y, extra) { var t = this.tam(o); extra = extra || 0; return Math.abs(x - o.x) < t.w / 2 + extra && Math.abs(y - o.y) < t.h / 2 + extra; };

    /** Arma lo que necesita cada mecánica para la muestra. */
    P.prepararMuestra = function (o) {
        var L = this.L, mec = o.mec, self = this;
        o.x = L.cx; o.y = L.cy; o.alfa = 1; o.bump = 0;
        if (mec === "trazo") {
            o.s = 0.92;
            var gr = G.grietas(o.key);
            var tm = this.tam(o);
            var lineas = gr ? gr.lineas.map(function (l) { return l.map(function (p) { return { x: o.x - tm.w / 2 + p.x * o.s, y: o.y - tm.h / 2 + p.y * o.s }; }); }) : [];
            o.grietas = R.prepararGrietas(lineas, 12);
            o.pistaGrieta = -1; o.tPista = 0; o.tLejos = 0;
            o.sombra.setPosition(L.cx, L.plataforma.y - 4).setScale(2.4 / kz("sombraSuelo"), 1.4 / kz("sombraSuelo"));
        } else if (mec === "calco") {
            o.s = 1.45;
            this.prepararCalco(o);
        } else if (mec === "hormiga") {
            o.s = 1.95;
            this.prepararHormiga(o);
        } else if (mec === "huella") {
            o.s = 0.85;
            o.x = L.colgar.x; o.y = L.colgar.y; o.home = { x: L.colgar.x, y: L.colgar.y };
            o.presion = 0; o.contacto = false; o.huellas = []; o.subiendo = false;
            this.prepararBarro(o);
        }
        this.ponerObj(o);
        void self;
    };

    // ------------------------------------------------------------------ partículas

    P.chispas = function (x, y, key, tintes, n, o) {
        o = o || {};
        if (this.parts.length > 280) return;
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
        var p = PARTI[clase] || PARTI.aspero;
        this.chispas(x, y, p.key, p.tintes, n, o || { vel: 120, vida: 0.9, s: clase === "suave" ? 0.45 : 0.6, grav: clase === "suave" ? -40 : 300, giro: 5 });
    };
    P.lluviaHojas = function (x, y, n, o) {
        o = o || {};
        this.chispas(x, y, "hoja", HOJAS, n || 16, { vel: o.vel || 260, ang: o.ang != null ? o.ang : -Math.PI / 2, abre: o.abre || 2.6, grav: o.grav != null ? o.grav : 160, vida: o.vida || 1.8, s: o.s || 0.8, giro: 6, disp: o.disp || 30, depth: o.depth || 90 });
    };
    P.estrellas = function (x, y, n, tintes) {
        this.chispas(x, y, "estrella", tintes || [0xffd43b, 0xfff3bf, 0xd8f5a2], n || 10, { vel: 220, vida: 1.1, s: 0.7, giro: 5, grav: 120, depth: 90 });
    };
    P.onda = function (x, y, color, s) {
        var im = this.img("aro", x, y, s || 0.6).setDepth(61).setTint(color || 0xffffff).setBlendMode(Phaser.BlendModes.ADD);
        this.tw({ targets: im, scaleX: im.scaleX * 4, scaleY: im.scaleY * 4, alpha: 0, duration: 700, ease: "Cubic.Out", onComplete: function () { im.destroy(); } });
    };

    // ------------------------------------------------------------------ estados y entrada

    P.puede = function (accion) { return R.puede(this.estado, accion); };
    P.cambiarEstado = function (n) { if (R.esEstado(n)) this.estado = n; };
    P.explorando = function () { return this.estado === "exploracion" || this.estado === "analisis" || this.estado === "demo"; };

    P.bajar = function (x, y, id, demo) {
        if (!demo && (!this.entradaOn || this.demoActiva)) return;
        this.tQuieto = 0;
        this.dedo = { x: x, y: y, on: true };
        var o = this.actual, L = this.L;
        var op = this.opcionEn(x, y);
        if (op && !demo) {
            if (op.abierta && this.puede("elegir") && o) { this.elegir(op, o); return; }
            if (!op.abierta && this.estado === "exploracion") { this.avisar(op); return; }
            return;
        }
        if (!o || !this.explorando() || o.estado !== "plataforma") { if (!demo) emitir("toqueVacio", {}); return; }
        var pt = { id: id, x: x, y: y, x0: x, y0: y, demo: !!demo, modo: null };
        var mec = o.mec;
        if (mec === "trazo" && this.sobreObj(o, x, y, 24)) { pt.modo = "trazo"; this.trazarA(o, x, y, x, y); }
        else if (mec === "calco" && Math.abs(x - L.cx) < 240 && Math.abs(y - L.cy) < 190) { pt.modo = "calco"; o.crayonTo = { x: x, y: y }; this.calcarA(o, x, y, x, y); sonar("agarrar"); }
        else if (mec === "hormiga" && (dist(x, y, o.hormiga.x, o.hormiga.y) < 90 || this.distSendero(o, x, y).d < 60)) { pt.modo = "hormiga"; o.guia = { x: x, y: y, on: true }; sonar("agarrar"); }
        else if (mec === "huella" && this.sobreObj(o, x, y, 30) && !o.subiendo) { pt.modo = "huella"; pt.dx = o.x - x; pt.dy = o.y - y; sonar("agarrar"); }
        if (!pt.modo) { if (!demo) emitir("toqueVacio", {}); return; }
        this.puntero = pt;
    };

    P.mover = function (x, y, id) {
        this.dedo.x = x; this.dedo.y = y;
        var pt = this.puntero;
        if (!pt || pt.id !== id) {
            var op = this.opcionEn(x, y);
            this.opciones.forEach(function (k) { k.hover = k === op && k.abierta ? 1 : 0; });
            return;
        }
        this.tQuieto = 0;
        var o = this.actual;
        if (!o) return;
        var x0 = pt.x, y0 = pt.y;
        pt.x = x; pt.y = y;
        if (pt.modo === "trazo") this.trazarA(o, x0, y0, x, y);
        else if (pt.modo === "calco") { o.crayonTo = { x: x, y: y }; this.calcarA(o, x0, y0, x, y); }
        else if (pt.modo === "hormiga") { o.guia.x = x; o.guia.y = y; }
        else if (pt.modo === "huella") this.moverHuella(o, x + pt.dx, y + pt.dy);
    };

    P.subir = function (x, y, id) {
        var pt = this.puntero;
        this.dedo.on = false;
        if (!pt || (id != null && pt.id !== id && !(pt.demo && id === "demo"))) return;
        this.puntero = null;
        var o = this.actual;
        if (!o) return;
        if (pt.modo === "hormiga") o.guia.on = false;
        else if (pt.modo === "huella") this.soltarHuella(o);
        else if (pt.modo === "trazo") o.tLejos = 0;
    };

    // ------------------------------------------------------------------ exploración 1: trazo de relieve (grietas y canales)

    P.trazarA = function (o, x0, y0, x1, y1) {
        var tol = Number(S.juego.toleranciaTrazo) || 34;
        var res = R.trazar(o.grietas, x0, y0, x1, y1, tol, Number(S.juego.grietaCompleta) || 0.85);
        var v = clamp(dist(x0, y0, x1, y1) / 30, 0.15, 1);
        var enGrieta = res.cerca < tol + 6, sobre = this.sobreObj(o, x1, y1, 0);
        if (enGrieta) {
            o.bump = Math.min(1, o.bump + 0.35 + v * 0.3);
            if (dist(x0, y0, x1, y1) > 3 || res.nuevos) sonar(o.clase === "suave" ? "fluff" : "crocRasch", 0.4 + v * 0.6);
            if (Math.random() < 0.45 + v * 0.4) this.particulasDe(o.clase, x1, y1, o.clase === "suave" ? 1 : 2, { vel: 110, vida: 0.8, s: 0.5, grav: o.clase === "suave" ? -40 : 320, giro: 6, ang: -Math.PI / 2, abre: 2 });
            o.tLejos = 0;
        } else if (sobre) {
            o.bump = Math.min(1, o.bump + 0.12);
            if (dist(x0, y0, x1, y1) > 4) sonar(o.clase === "suave" ? "fluff" : "rozar", v);
            if (Math.random() < 0.15) this.particulasDe(o.clase, x1, y1, 1);
            o.tLejos += 0.05;
            // si el dedo anda lejos de los canales, la grieta más cercana parpadea para guiarlo
            if (o.tLejos > 1.2) { o.pistaGrieta = this.grietaCercana(o, x1, y1); o.tPista = 1.6; o.tLejos = 0; }
        }
        this.amb.act = Math.min(1, this.amb.act + (enGrieta ? 0.06 : 0.02));
        var self = this;
        res.completadas.forEach(function (gi) {
            var g = o.grietas[gi], fin = g.pts[g.pts.length - 1], ini = g.pts[0];
            sonar("canal");
            self.lluviaHojas((ini.x + fin.x) / 2, (ini.y + fin.y) / 2, 10, { vel: 200, s: 0.6, depth: 62 });
            self.estrellas(fin.x, fin.y, 5, [0xd8f5a2, 0xfff3bf]);
            self.agitarPlantas(0.5);
            g.flash = 1;
            if (!o.demo) emitir("canal", info(o, { completas: R.grietasCompletas(o.grietas), total: o.grietas.length }));
        });
        if (res.nuevos) this.explorarFijo(o, R.avanceTrazo(o.grietas));
    };

    P.grietaCercana = function (o, x, y) {
        var mejor = -1, md = Infinity;
        o.grietas.forEach(function (g, i) {
            if (g.completa) return;
            g.pts.forEach(function (p) { var d = dist(p.x, p.y, x, y); if (d < md) { md = d; mejor = i; } });
        });
        return mejor;
    };

    P.dibujarTrazo = function (dt) {
        var g = this.trazoG, o = this.actual, t = this.t;
        g.clear();
        if (!o || o.mec !== "trazo" || !o.grietas || o.estado === "volando" || o.alfa < 0.2) return;
        var self = this;
        o.tPista = Math.max(0, (o.tPista || 0) - dt);
        o.grietas.forEach(function (gr, gi) {
            gr.flash = Math.max(0, (gr.flash || 0) - dt * 1.2);
            var pts = gr.pts, i;
            // guía tenue (las trayectorias visibles): late suave; la grieta sugerida parpadea en amarillo
            var guia = 0.1 + Math.sin(t * 3 + gi) * 0.06;
            var pista = gi === o.pistaGrieta && o.tPista > 0 ? 0.5 + Math.sin(t * 14) * 0.4 : 0;
            if (self.ayudaAuto && self.ayudaVisible && !gr.completa) pista = Math.max(pista, 0.35 + Math.sin(t * 10) * 0.25);
            g.lineStyle(pista > 0 ? 8 : 4, pista > 0 ? 0xffd43b : 0xfff3bf, pista > 0 ? pista : guia);
            g.beginPath(); g.moveTo(pts[0].x, pts[0].y);
            for (i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
            g.strokePath();
            // tramos encendidos: resplandor verde y núcleo claro; la grieta completa brilla dorada
            var col = gr.completa ? 0xffe066 : 0x8ce99a, nucleo = gr.completa ? 0xfff9db : 0xebfbee;
            var pul = gr.completa ? 0.75 + Math.sin(t * 4 + gi) * 0.2 : 0.85;
            [[22, col, 0.22 * pul + gr.flash * 0.3], [11, col, 0.6 * pul], [4, nucleo, 0.95]].forEach(function (capa) {
                g.lineStyle(capa[0] + gr.flash * 10, capa[1], capa[2]);
                var abierto = false;
                for (i = 1; i < pts.length; i++) {
                    if (pts[i].on && pts[i - 1].on) {
                        if (!abierto) { g.beginPath(); g.moveTo(pts[i - 1].x, pts[i - 1].y); abierto = true; }
                        g.lineTo(pts[i].x, pts[i].y);
                    } else if (abierto) { g.strokePath(); abierto = false; }
                }
                if (abierto) g.strokePath();
            });
            // chispitas que corren por la grieta completa
            if (gr.completa && Math.random() < dt * 3) { var q = pts[Math.floor(Math.random() * pts.length)]; self.chispas(q.x, q.y, "chispa", [0xfff3bf, 0xd8f5a2], 1, { vel: 20, vida: 0.6, s: 0.35, add: true, depth: 27 }); }
        });
        // yema del dedo: un círculo que tiembla en lo áspero
        var y = this.yemaG;
        y.clear();
        var pt = this.puntero;
        if (pt && pt.modo === "trazo") {
            var tiembla = o.clase === "aspero" ? o.bump * 5 : 0;
            var yx = pt.x + (Math.random() - 0.5) * tiembla, yy = pt.y + (Math.random() - 0.5) * tiembla;
            y.fillStyle(0xffffff, 0.25); y.fillCircle(yx, yy, 26);
            y.lineStyle(4, 0xffffff, 0.85); y.strokeCircle(yx, yy, 26);
            y.lineStyle(3, 0x69db7c, 0.6 + o.bump * 0.4); y.strokeCircle(yx, yy, 32 + o.bump * 8);
        }
    };

    // ------------------------------------------------------------------ exploración 2: calco con crayón

    P.prepararCalco = function (o) {
        var L = this.L, PW = 440, PH = 340, self = this;
        // el dibujo que saldría al frotar: el relieve de la cualidad recortado con la silueta de la muestra
        var sil = document.createElement("canvas"); sil.width = PW; sil.height = PH;
        var sc = sil.getContext("2d"), oc = G.lienzo(o.key), tm = this.tam(o);
        if (oc) sc.drawImage(oc, PW / 2 - tm.w / 2, PH / 2 - tm.h / 2 + (o.y - L.cy), tm.w, tm.h);
        var rev = document.createElement("canvas"); rev.width = PW; rev.height = PH;
        var rc = rev.getContext("2d");
        rc.drawImage(sil, 0, 0);
        rc.globalCompositeOperation = "source-in";
        rc.fillStyle = rc.createPattern(G.relieve(o.clase), "repeat");
        rc.fillRect(0, 0, PW, PH);
        if (o.clase === "aspero") {
            // el borde del objeto también se marca fuerte
            rc.globalCompositeOperation = "source-over";
        }
        o.calcoRev = rev;
        // celdas de la silueta (para medir cuánto se frotó)
        var datos = sc.getImageData(0, 0, PW, PH).data, celdas = [], C = 22;
        for (var cy = C / 2; cy < PH; cy += C) for (var cx = C / 2; cx < PW; cx += C) {
            var a = datos[(Math.floor(cy) * PW + Math.floor(cx)) * 4 + 3];
            if (a > 60) celdas.push({ x: cx, y: cy, on: false });
        }
        o.celdas = celdas; o.celdasOn = 0;
        // papel encima (entra desde arriba en traerActual) y el lienzo del calco
        o.texCalco = "calco-" + o.uid;
        var tex = this.textures.createCanvas(o.texCalco, PW, PH);
        o.calcoTex = tex;
        o.papel = this.img("papel", L.cx, L.cy, 1).setDepth(24).setAlpha(0.97);
        o.calcoIm = this.add.image(L.cx, L.cy, o.texCalco).setDepth(25);
        o.crayon = this.img("crayon", L.cx + 300, L.cy + 120, 0.8).setDepth(63).setOrigin(0.5, 0.02).setRotation(0.5);
        o.crayonPos = { x: L.cx + 300, y: L.cy + 120 }; o.crayonTo = null;
        o.papelY = L.cy; o.papelVisible = false;
        o.papel.setVisible(false); o.calcoIm.setVisible(false);
        o.extras.push(o.papel, o.calcoIm, o.crayon);
        void self;
    };

    /** Tapa la muestra con el papel (bajando desde arriba). */
    P.taparConPapel = function (o) {
        var L = this.L;
        o.papel.setVisible(true).setPosition(L.cx, -200); o.calcoIm.setVisible(true).setPosition(L.cx, -200);
        sonar("swoosh");
        var u = { y: -200 };
        return this.tw({ targets: u, y: L.cy, duration: 700, ease: "Back.Out", onUpdate: function () { o.papel.y = u.y; o.calcoIm.y = u.y; } }).then(function () { o.papelVisible = true; });
    };

    P.calcarA = function (o, x0, y0, x1, y1) {
        if (!o.papelVisible) return;
        var L = this.L, PW = 440, PH = 340, R0 = 30;
        var ctx = o.calcoTex.getContext ? o.calcoTex.getContext() : o.calcoTex.context;
        var lx0 = x0 - (L.cx - PW / 2), ly0 = y0 - (L.cy - PH / 2), lx1 = x1 - (L.cx - PW / 2), ly1 = y1 - (L.cy - PH / 2);
        var d = dist(lx0, ly0, lx1, ly1), n = Math.max(1, Math.ceil(d / 10)), nuevos = 0;
        for (var i = 0; i <= n; i++) {
            var px = lerp(lx0, lx1, i / n), py = lerp(ly0, ly1, i / n);
            ctx.save(); ctx.beginPath(); ctx.arc(px, py, R0, 0, Math.PI * 2); ctx.clip();
            ctx.drawImage(o.calcoRev, 0, 0);
            // el crayón también pinta un poquito el papel alrededor (se nota que se frota)
            ctx.fillStyle = "rgba(64,192,87,0.05)"; ctx.fillRect(px - R0, py - R0, R0 * 2, R0 * 2);
            ctx.restore();
            o.celdas.forEach(function (c) { if (!c.on && dist(c.x, c.y, px, py) < R0) { c.on = true; o.celdasOn++; nuevos++; } });
        }
        if (o.calcoTex.refresh) o.calcoTex.refresh();
        var v = clamp(d / 30, 0.2, 1);
        if (d > 2) {
            sonar("crayon", o.clase, v);
            if (o.clase === "aspero") { o.bump = Math.min(1, o.bump + 0.2); if (Math.random() < 0.4) this.chispas(x1, y1, "punto", [0x2f9e44, 0x2b8a3e], 1, { vel: 60, vida: 0.5, s: 0.35, grav: 300 }); }
            else if (Math.random() < 0.15) this.chispas(x1, y1, "punto", [0xffffff, 0xd3f9d8], 1, { vel: 30, vida: 0.6, s: 0.3, add: true });
            this.amb.act = Math.min(1, this.amb.act + 0.03);
        }
        if (nuevos && o.celdas.length) this.explorarFijo(o, o.celdasOn / o.celdas.length);
    };

    P.actualizarCalco = function (o, dt) {
        if (!o.crayon) return;
        var dst = o.crayonTo || { x: this.L.cx + 300, y: this.L.cy + 120 };
        o.crayonPos.x = lerp(o.crayonPos.x, dst.x, 1 - Math.exp(-dt * 22));
        o.crayonPos.y = lerp(o.crayonPos.y, dst.y, 1 - Math.exp(-dt * 22));
        var tiembla = o.clase === "aspero" && this.puntero && this.puntero.modo === "calco" ? o.bump * 4 : 0;
        o.crayon.setPosition(o.crayonPos.x + (Math.random() - 0.5) * tiembla, o.crayonPos.y + (Math.random() - 0.5) * tiembla);
        o.crayon.setRotation(0.5 + Math.sin(this.t * 3) * 0.04 + (Math.random() - 0.5) * tiembla * 0.02);
        if (!this.puntero && o.crayonTo && !o.demo) o.crayonTo = null;
    };

    // ------------------------------------------------------------------ exploración 3: la hormiguita exploradora

    P.prepararHormiga = function (o) {
        var L = this.L, pts = [], i, n = 60;
        for (i = 0; i <= n; i++) {
            var t = i / n;
            pts.push({ x: lerp(L.cx - 200, L.cx + 200, t), y: L.cy + 10 + Math.sin(t * Math.PI * 2) * 62 - (t - 0.5) * 50 });
        }
        var acum = [0];
        for (i = 1; i < pts.length; i++) acum.push(acum[i - 1] + dist(pts[i].x, pts[i].y, pts[i - 1].x, pts[i - 1].y));
        o.sendero = { pts: pts, acum: acum, largo: acum[acum.length - 1] };
        o.hormT = 0; o.hormObj = 0; o.hop = 0; o.pausaTropiezo = 0; o.guia = { x: 0, y: 0, on: false };
        o.senderoG = this.add.graphics().setDepth(20);
        o.inicio = this.img("hormiguero", pts[0].x - 30, pts[0].y + 22, 0.8).setDepth(21);
        o.meta = this.img("hojaMeta", pts[n].x + 26, pts[n].y - 6, 0.9).setDepth(21);
        o.hormiga = { x: pts[0].x, y: pts[0].y, im: this.img("hormiga", pts[0].x, pts[0].y, 0.62).setDepth(28) };
        o.extras.push(o.senderoG, o.inicio, o.meta, o.hormiga.im);
        this.dibujarSendero(o);
    };

    P.puntoSendero = function (o, t) {
        var s = o.sendero, L = t * s.largo, i = 1;
        while (i < s.acum.length - 1 && s.acum[i] < L) i++;
        var a = s.pts[i - 1], b = s.pts[i], f = (L - s.acum[i - 1]) / Math.max(0.001, s.acum[i] - s.acum[i - 1]);
        return { x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f), ang: Math.atan2(b.y - a.y, b.x - a.x) };
    };
    /** Punto del sendero más cercano al dedo, buscando solo un poco por delante de la hormiga (no salta). */
    P.distSendero = function (o, x, y) {
        var s = o.sendero, mejor = { d: Infinity, t: o.hormT };
        var t0 = Math.max(0, o.hormT - 0.12), t1 = Math.min(1, o.hormT + 0.65);
        for (var i = 0; i < s.pts.length; i++) {
            var tt = s.acum[i] / s.largo;
            if (tt < t0 || tt > t1) continue;
            var d = dist(s.pts[i].x, s.pts[i].y, x, y);
            if (d < mejor.d) mejor = { d: d, t: tt };
        }
        return mejor;
    };

    P.dibujarSendero = function (o) {
        var g = o.senderoG, s = o.sendero, t = this.t;
        g.clear();
        for (var i = 0; i < s.pts.length; i += 2) {
            var p = s.pts[i], tt = s.acum[i] / s.largo, hecho = tt <= o.hormT;
            g.fillStyle(0x3b2414, 0.5); g.fillCircle(p.x + 2, p.y + 3, 8);
            g.fillStyle(hecho ? 0xd8f5a2 : 0xfff9db, hecho ? 1 : 0.85); g.fillCircle(p.x, p.y, hecho ? 8 : 6);
        }
        if (this.ayudaVisible && this.ayudaAuto) {
            var q = this.puntoSendero(o, Math.min(1, o.hormT + 0.12 + ((t * 0.3) % 0.2)));
            g.fillStyle(0xffd43b, 0.9); g.fillCircle(q.x, q.y, 12 + Math.sin(t * 10) * 3);
        }
    };

    P.actualizarHormiga = function (o, dt) {
        var hm = o.hormiga, f = o.fis;
        if (o.guia.on) {
            var cerca = this.distSendero(o, o.guia.x, o.guia.y);
            if (cerca.d < 110) o.hormObj = Math.max(o.hormObj - 0.05, cerca.t);
            else if (!o.avisoLejos && !o.demo) { o.avisoLejos = true; emitir("lejos", info(o)); this.mostrarAyuda(true); }
            if (cerca.d < 110) o.avisoLejos = false;
        }
        var vel = f.velHormiga / o.sendero.largo, moviendo = false;
        if (o.pausaTropiezo > 0) o.pausaTropiezo -= dt;
        else if (o.hormObj > o.hormT + 0.002) {
            o.hormT = Math.min(o.hormObj, o.hormT + vel * dt);
            moviendo = true;
            // en lo áspero tropieza con los bultos: se detiene un instante y da un brinquito
            if (f.tropiezos && Math.random() < dt * f.tropiezos) { o.pausaTropiezo = 0.16; o.hop = 1; sonar("brinco"); this.particulasDe(o.clase, hm.x, hm.y + 14, 4, { vel: 120, vida: 0.7, s: 0.5, grav: 380, giro: 6, ang: -Math.PI / 2, abre: 1.6 }); }
        }
        o.hop = Math.max(0, o.hop - dt * 4);
        var p = this.puntoSendero(o, o.hormT);
        var salto = o.clase === "aspero" ? (moviendo ? Math.abs(Math.sin(this.t * 22)) * 7 : 0) + o.hop * 18 : 0;
        var hunde = o.clase === "suave" && moviendo ? 3 : 0;
        hm.x = p.x; hm.y = p.y;
        hm.im.setPosition(p.x, p.y - 14 - salto + hunde).setRotation(p.ang * 0.8 + (o.clase === "aspero" && moviendo ? Math.sin(this.t * 30) * 0.12 : 0));
        hm.im.setScale(0.62, o.clase === "suave" && moviendo ? 0.56 : 0.62);
        if (moviendo) {
            sonar("pasito", o.clase);
            o.bump = o.clase === "aspero" ? Math.min(1, o.bump + dt * 2) : o.bump;
            if (o.clase === "suave" && Math.random() < dt * 8) this.particulasDe("suave", hm.x, hm.y + 10, 1, { vel: 30, vida: 0.9, s: 0.4, grav: -30 });
            if (o.clase === "aspero" && Math.random() < dt * 10) this.particulasDe("aspero", hm.x - 10, hm.y + 14, 1, { vel: 60, vida: 0.6, s: 0.4, grav: 300 });
            this.amb.act = Math.min(1, this.amb.act + dt * 0.4);
            if (!o.avisoMitad && o.hormT > 0.4 && !o.demo) { o.avisoMitad = true; emitir("hormiga", info(o)); }
        }
        if (o.hormT >= 0.985 && !o.llego) {
            o.hormT = 1; o.llego = true;
            sonar("canal");
            this.estrellas(o.meta.x, o.meta.y, 10, [0xd8f5a2, 0xffd43b]);
            this.lluviaHojas(o.meta.x, o.meta.y, 10, { s: 0.6, vel: 200, depth: 62 });
            this.tw({ targets: o.meta, scaleX: o.meta.scaleX * 1.3, scaleY: o.meta.scaleY * 1.3, duration: 200, yoyo: true, repeat: 1 });
        }
        this.explorarFijo(o, o.hormT);
        this.dibujarSendero(o);
    };

    // ------------------------------------------------------------------ exploración 4: huellas en el barro

    P.prepararBarro = function (o) {
        var b = this.L.barro;
        o.barroG = this.add.graphics().setDepth(18);
        o.huellasG = this.add.graphics().setDepth(19);
        o.cuerda = this.add.graphics().setDepth(11);
        var g = o.barroG;
        g.fillStyle(0x3b2414, 1); g.fillRoundedRect(b.x - b.w / 2 - 10, b.y - b.h / 2 - 6, b.w + 20, b.h + 22, 22);
        g.fillStyle(0x8b5e34, 1); g.fillRoundedRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 18);
        g.fillStyle(0xa47148, 1); g.fillRoundedRect(b.x - b.w / 2 + 8, b.y - b.h / 2 + 6, b.w - 16, b.h - 20, 14);
        g.fillStyle(0xc69c72, 0.5); g.fillRoundedRect(b.x - b.w / 2 + 20, b.y - b.h / 2 + 10, b.w - 40, 10, 5);
        for (var i = 0; i < 26; i++) { g.fillStyle(0x6e4a2c, 0.5); g.fillCircle(b.x - b.w / 2 + 20 + Math.random() * (b.w - 40), b.y - b.h / 2 + 24 + Math.random() * (b.h - 50), 2 + Math.random() * 3); }
        o.extras.push(o.barroG, o.huellasG, o.cuerda);
    };

    P.contactoY = function (o) { return this.L.barro.y - this.L.barro.h / 2 + 18 - this.tam(o).h * 0.42; };

    P.moverHuella = function (o, x, y) {
        var b = this.L.barro, cy = this.contactoY(o);
        o.x = clamp(x, b.x - b.w / 2 + 60, b.x + b.w / 2 - 60);
        var antes = o.contacto;
        o.y = Math.min(clamp(y, 170, 600), cy);
        o.contacto = o.y >= cy - 1;
        if (o.contacto && !antes) { sonar("barro", o.clase); this.particulasDe(o.clase === "aspero" ? "aspero" : "suave", o.x, b.y - b.h / 2 + 12, 4); o.bump = 1; }
        if (!o.contacto) o.presion = Math.max(0, o.presion - 0.05);
    };

    P.soltarHuella = function (o) {
        var self = this;
        if (o.presion >= 0.45) this.hacerHuella(o);
        o.presion = 0; o.contacto = false; o.subiendo = true;
        sonar("despegar");
        var y0 = o.y;
        return this.tw({ targets: o, y: o.home.y, duration: 520, ease: "Back.Out", onComplete: function () { o.subiendo = false; } }).then(function () { void y0; void self; });
    };

    P.actualizarHuella = function (o, dt) {
        var b = this.L.barro;
        if (o.contacto && this.puntero && this.puntero.modo === "huella") {
            var antes = o.presion;
            o.presion = Math.min(1, o.presion + dt * 1.5);
            if (o.clase === "aspero") { o.bump = Math.min(1, o.bump + dt * 2); if (Math.random() < dt * 6) sonar("crocRasch", 0.4); if (Math.random() < dt * 8) this.particulasDe("aspero", o.x + (Math.random() - 0.5) * 80, b.y - b.h / 2 + 14, 1, { vel: 120, vida: 0.6, s: 0.45, grav: 400, ang: -Math.PI / 2, abre: 2 }); }
            else if (Math.random() < dt * 4) this.particulasDe("suave", o.x, b.y - b.h / 2 + 10, 1);
            if (antes < 1 && o.presion >= 1) { var pt = this.puntero; this.puntero = null; this.soltarHuella(o); void pt; }
        }
        // la muestra se aplasta un poquito al apretar (lo suave más)
        var aplasta = o.contacto ? o.presion * (o.clase === "suave" ? 0.14 : 0.03) : 0;
        o.im.setScale(o.s / kz(o.key) * (1 + aplasta * 0.6), o.s / kz(o.key) * (1 - aplasta));
        // cuerda desde la viga
        var c = o.cuerda;
        c.clear();
        c.lineStyle(4, 0x8b5e34, 1); c.lineBetween(o.home.x, this.L.viga.y1, o.x, o.y - this.tam(o).h * 0.4);
        c.fillStyle(0x5c3a1c, 1); c.fillCircle(o.x, o.y - this.tam(o).h * 0.4, 7);
        // anillo de presión
        if (o.contacto) { this.yemaG.clear(); this.yemaG.lineStyle(8, o.presion >= 0.45 ? 0x69db7c : 0xffd43b, 0.9); this.yemaG.beginPath(); this.yemaG.arc(o.x, o.y, 70, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * o.presion); this.yemaG.strokePath(); }
        else this.yemaG.clear();
    };

    /** Deja la huella en el barro: con grietas y granitos si es áspero, lisita y suave si es suave. */
    P.hacerHuella = function (o) {
        var b = this.L.barro, x = o.x, y = b.y + 4, g = o.huellasG, self = this;
        var cerca = o.huellas.some(function (h) { return Math.abs(h - x) < 100; });
        var rx = Math.min(110, this.tam(o).w * 0.42), ry = 30, i;
        if (o.clase === "aspero") {
            var pts = [];
            for (i = 0; i < 18; i++) { var a = i / 18 * Math.PI * 2, k = 0.8 + Math.random() * 0.3; pts.push({ x: x + Math.cos(a) * rx * k, y: y + Math.sin(a) * ry * k }); }
            g.fillStyle(0x5c3a1c, 1); g.fillPoints(pts, true);
            g.lineStyle(3, 0xc69c72, 0.8); g.strokePoints(pts, true);
            for (i = 0; i < 26; i++) { g.fillStyle(0x2b1a0e, 0.9); g.fillCircle(x + (Math.random() - 0.5) * rx * 1.5, y + (Math.random() - 0.5) * ry * 1.4, 1.5 + Math.random() * 3); }
            g.lineStyle(3, 0x1a0e05, 0.9);
            for (i = 0; i < 6; i++) { var gx = x + (Math.random() - 0.5) * rx * 1.4, gy = y - ry * 0.6; g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx + (Math.random() - 0.5) * 16, gy + ry * 0.6); g.lineTo(gx + (Math.random() - 0.5) * 16, gy + ry * 1.2); g.strokePath(); }
            this.particulasDe("aspero", x, y - 10, 8, { vel: 160, vida: 0.8, s: 0.5, grav: 400, ang: -Math.PI / 2, abre: 2.2, giro: 6 });
        } else {
            for (i = 0; i < 6; i++) { g.fillStyle(0x6e4a2c, 0.16 + i * 0.05); g.fillEllipse(x, y + i * 1.2, rx * 2 * (1 - i * 0.12), ry * 2 * (1 - i * 0.12)); }
            g.lineStyle(2, 0xd4a373, 0.6); g.strokeEllipse(x, y - 2, rx * 2, ry * 2);
            for (i = 0; i < 10; i++) { g.lineStyle(1.5, 0xa47148, 0.4); var fx = x + (Math.random() - 0.5) * rx * 1.2, fy = y + (Math.random() - 0.5) * ry; g.lineBetween(fx, fy, fx + 14, fy + 3); }
            this.particulasDe("suave", x, y - 12, 5);
        }
        this.onda(x, y, o.clase === "aspero" ? 0xc69c72 : 0xffdeeb, 0.5);
        if (cerca) { if (!o.demo) emitir("huellaRepetida", info(o)); return; }
        o.huellas.push(x);
        sonar("ding");
        if (!o.demo) emitir("huella", info(o, { n: o.huellas.length }));
        this.explorarFijo(o, o.huellas.length);
        void self;
    };

    // ------------------------------------------------------------------ exploración común

    P.explorarFijo = function (o, valor) {
        if (!o || !o.ex) return;
        var r = R.fijar(o.ex, valor);
        if (!o.demo) this.amb.medidorObj = r.avance;
        else this.amb.medidorObj = Math.min(1, R.avance(o.ex));
        if (r.primera && !o.demo) emitir("explora", info(o, { primera: true }));
        if (!o.avisoMitadEx && r.avance >= 0.5 && !o.demo) { o.avisoMitadEx = true; emitir("explora", info(o, { mitad: true })); }
        if (r.completo && (this.estado === "exploracion" || (o.demo && this.estado === "demo"))) this.analisisListo(o);
    };

    P.analisisListo = function (o) {
        if (!o.demo) this.cambiarEstado("analisis");
        this.abrirOpciones(true);
        this.amb.escaneo = 1;
        this.onda(this.L.medidor.x, this.L.medidor.y, 0x69db7c, 0.8);
        this.agitarPlantas(0.7);
        this.lluviaHojas(this.L.cx, this.L.vidrio.y0 + 20, 12, { ang: Math.PI / 2, abre: 2.4, vel: 120, grav: 80, s: 0.7, depth: 62 });
        sonar("escanear");
        if (o.mec === "trazo") o.grietas.forEach(function (g) { g.flash = 1; });
        if (!o.demo) emitir("analisisListo", info(o));
    };

    // ------------------------------------------------------------------ elegir SUAVE o ÁSPERO

    P.elegir = function (op, o) {
        if (!o || o.estado !== "plataforma") return;
        sonar("elige");
        if (this.puntero) this.subir(this.puntero.x, this.puntero.y, this.puntero.id);
        if (R.validar(o, op.clase)) this.correcto(o, op);
        else this.incorrecto(o, op);
    };

    P.correcto = function (o, op) {
        this.cambiarEstado("correcta");
        this.puntero = null;
        if (R.registrar(this.prog, o.uid)) this.coleccion[o.clase].push(o.id);
        this.usados[o.id] = true;
        this.amb.verde = 1;
        op.brillo = 1; op.esc = 1.15;
        this.estrellas(op.d.x, op.d.y, 10, [COL[op.clase].fondo, 0xffffff, 0xffd43b]);
        var anim = this.alModulo(o, this.modulo(op.clase), false, op);
        emitir("correcto", info(o, { opcion: op.clase, anim: anim }));
    };

    P.incorrecto = function (o, op) {
        this.errores++;
        op.sacude = 1;
        this.amb.ambar = 1;
        sonar("noEs");
        // la muestra dice «no» con un vaivén suave; la exploración no se pierde y se puede seguir explorando
        var u = { a: 0 }, self = this;
        this.tw({ targets: u, a: 1, duration: 600, onUpdate: function () { o.im.setRotation(Math.sin(u.a * Math.PI * 4) * 0.05 * (1 - u.a)); } }).then(function () { o.im.setRotation(0); });
        this.cambiarEstado("analisis");
        emitir("incorrecto", info(o, { opcion: op.clase, errores: this.errores }));
        void self;
    };

    /** La muestra vuela a su módulo; la corteza se levanta despacio y ENCAJA en la estructura rústica del módulo Verde. */
    P.alModulo = async function (o, m, demo, op) {
        var self = this, L = this.L;
        sonar("acierto");
        o.estado = "volando";
        o.im.setDepth(45);
        // la opción elegida se queda encendida un momento antes de guardarse
        if (op) { op.brillo = 1; op.esc = 1.18; this.onda(op.d.x, op.d.y, COL[op.clase].fondo, 0.8); await sleep(650); }
        this.abrirOpciones(false);
        this.mostrarOpciones(false);
        this.yemaG.clear();
        // retirar lo propio de la mecánica (papel, sendero, barro…) con un desvanecido
        var extras = o.extras.slice();
        extras.forEach(function (e) { self.tw({ targets: e, alpha: 0, duration: 400 }); });
        if (o.papel) this.tw({ targets: o.papel, y: -260, angle: -12, duration: 600, ease: "Back.In" });
        var hu = this.huecoDe(m);
        if (o.especial === "corteza" || o.mec === "trazo") {
            // se levanta suavemente del escáner…
            sonar("despegar");
            await this.tw({ targets: o, y: o.y - 50, duration: 700, ease: "Sine.Out", onUpdate: function () { self.ponerObj(o); } });
        }
        var x0 = o.x, y0 = o.y, s0 = o.s, u = { t: 0 }, tm = this.tam(o);
        var sF = s0 * Math.min(hu.w / tm.w, hu.h / tm.h) * 0.92;
        await this.tw({
            targets: u, t: 1, duration: o.mec === "trazo" ? 1200 : 820, ease: "Cubic.InOut", onUpdate: function () {
                o.x = lerp(x0, hu.x, u.t); o.y = lerp(y0, hu.y, u.t) - Math.sin(u.t * Math.PI) * 120;
                o.s = lerp(s0, sF, u.t);
                o.im.setRotation(Math.sin(u.t * Math.PI) * 0.25 * (m.clase === "aspero" ? 1 : -1));
                self.ponerObj(o);
                o.sombra.setAlpha(0.45 * (1 - u.t));
                if (Math.random() < 0.5) (m.clase === "aspero" ? self.lluviaHojas(o.x, o.y, 1, { vel: 60, s: 0.5, grav: 60, vida: 0.8, depth: 61 }) : self.particulasDe("suave", o.x, o.y, 1));
            }
        });
        o.im.setRotation(0);
        // encaja: pequeño rebote dentro del hueco, el módulo se ilumina
        sonar(m.clase === "aspero" ? "encajar" : "cajon");
        o.im.setDepth(23);
        await this.tw({ targets: o, s: sF * 0.9, duration: 120, yoyo: true, onUpdate: function () { self.ponerObj(o); } });
        m.brillo = 1; m.verde = 1; m.esc = 1.12; m.sacude = 0;
        this.onda(hu.x, hu.y, COL[m.clase].fondo, 1);
        this.estrellas(hu.x, hu.y, 12, [COL[m.clase].fondo, 0xffffff, 0xffd43b]);
        if (m.clase === "aspero") this.lluviaHojas(hu.x, hu.y, 18, { vel: 300, depth: 90 }); else this.particulasDe("suave", hu.x, hu.y, 12, { vel: 200, vida: 1.2, s: 0.6, grav: -60, giro: 3 });
        this.agitarPlantas(1);
        // la pieza se queda en el hueco; la anterior baja a la colección (miniaturas). La corteza, en cambio, queda
        // integrada para siempre en la estructura del módulo Verde: lo que llega después baja directo a la colección.
        if (!demo) {
            this.objs.splice(this.objs.indexOf(o), 1);
            o.sombra.destroy();
            extras.forEach(function (e) { try { e.destroy(); } catch (er) { /* ya */ } });
            o.extras = [];
            if (o.texCalco && this.textures.exists(o.texCalco)) this.textures.remove(o.texCalco);
            if (this.actual === o) this.actual = null;
            if (m.pieza && m.pieza.fija) m.minis.push(o.im);
            else {
                if (m.pieza) m.minis.push(m.pieza.im);
                m.pieza = { im: o.im, id: o.id, s: sF, key: o.key, fija: o.especial === "corteza" };
            }
            this.encogerMinis(m);
        }
        m.lleno = 1; this.dibujarModulo(m);
        if (o.especial === "corteza") {
            // el módulo Verde entero se ilumina y caen hojas por todo el laboratorio
            sonar("iluminar");
            await this.tw({ targets: this.amb, ilum: 1, duration: 600 });
            this.lluviaHojas(W / 2, -20, 30, { ang: Math.PI / 2, abre: 3, vel: 160, grav: 90, vida: 3, s: 0.9, disp: 900 });
            if (!demo) emitir("celebra", {});
            await sleep(1800);
            await this.tw({ targets: this.amb, ilum: 0.3, duration: 900 });
        } else {
            if (!demo) emitir("celebra", {});
            await sleep(600);
        }
        this.amb.medidorObj = 0;
        return o;
    };

    /** Las piezas anteriores de un módulo bajan como miniaturas. */
    P.encogerMinis = function (m) {
        var self = this;
        m.minis.forEach(function (mi, i) {
            var col = i % 3, fila = Math.floor(i / 3), kk = kz(mi.texture.key), anchoBase = mi.width / kk;
            var s = Math.min(54 / anchoBase, 42 / (mi.height / kk));
            self.tw({ targets: mi, x: m.d.x - 62 + col * 62, y: m.d.y + 44 + fila * 44, scaleX: s / kk, scaleY: s / kk, duration: 360, ease: "Back.Out" });
        });
    };

    // ------------------------------------------------------------------ avisos y ayudas

    P.avisar = function (op) {
        if (op) op.sacude = 0.6;
        sonar("toc");
        this.mostrarAyuda(true);
        emitir("avisar", { tipo: mecanica(), opcion: op ? op.clase : null });
    };

    P.mostrarAyuda = function (forzar) { this.ayudaVisible = true; this.ayudaT = 0; this.ayudaDura = forzar ? 2.4 : 3.2; };

    P.dibujarAyuda = function (dt) {
        var g = this.ayudaG;
        g.clear();
        if (!this.ayudaVisible) return;
        this.ayudaT += dt;
        if (this.ayudaT > this.ayudaDura) { this.ayudaVisible = false; return; }
        var t = this.ayudaT, o = this.actual;
        var al = Math.min(1, t * 3) * Math.min(1, (this.ayudaDura - t) * 2);
        g.lineStyle(6, 0xffd43b, 0.9 * al);
        if (this.estado === "analisis") {
            this.opciones.forEach(function (op) { g.strokeRoundedRect(op.d.x - op.d.w / 2 - 10, op.d.y - op.d.h / 2 - 10, op.d.w + 20, op.d.h + 20, 30); });
            return;
        }
        if (!o) return;
        if (o.mec === "trazo") {
            var gi = this.grietaCercana(o, o.x, o.y);
            if (gi >= 0) {
                var pts = o.grietas[gi].pts, u = (t * 0.6) % 1, p = pts[Math.floor(u * (pts.length - 1))];
                g.fillStyle(0xffffff, al); g.fillCircle(p.x, p.y, 16);
                g.strokeCircle(p.x, p.y, 26 + Math.sin(t * 8) * 5);
            }
        } else if (o.mec === "calco") {
            var cx = o.x + Math.cos(t * 3) * 120, cy = o.y + Math.sin(t * 6) * 60;
            g.strokeCircle(cx, cy, 40);
            g.fillStyle(0xffffff, al); g.fillCircle(cx, cy, 12);
        } else if (o.mec === "hormiga") {
            g.strokeCircle(o.hormiga.x, o.hormiga.y - 10, 50 + Math.sin(t * 8) * 6);
            var q = this.puntoSendero(o, Math.min(1, o.hormT + 0.15));
            g.fillStyle(0xffd43b, al); g.fillTriangle(q.x + 14, q.y, q.x - 10, q.y - 14, q.x - 10, q.y + 14);
        } else if (o.mec === "huella") {
            var yy = lerp(o.y, this.contactoY(o), (t * 0.8) % 1);
            g.strokeCircle(o.x, o.y, 70 + Math.sin(t * 8) * 6);
            g.fillStyle(0xffffff, al); g.fillCircle(o.x, yy, 14);
            g.fillStyle(0xffd43b, al); g.fillTriangle(o.x - 18, this.contactoY(o) + 60, o.x + 18, this.contactoY(o) + 60, o.x, this.contactoY(o) + 84);
        }
    };

    // ------------------------------------------------------------------ niveles

    P.limpiarNivel = function () {
        var self = this;
        this.objs.slice().forEach(function (o) { self.destruirObjeto(o); });
        this.actual = null;
        this.puntero = null;
        this.yemaG.clear();
        this.trazoG.clear();
        this.amb.medidor = this.amb.medidorObj = 0;
        this.abrirOpciones(false);
        this.mostrarOpciones(false);
    };

    P.cargarNivel = function (n) {
        var self = this;
        ponerNivel(n);
        this.cambiarEstado("presentacion");
        return this.tw({ targets: this.velo, fillAlpha: 1, duration: 260 }).then(function () {
            self.limpiarNivel();
            self.ronda = R.armarRonda(S.reto, S.objetos, self.usados);
            self.iRonda = 0;
            self.prog = R.nuevoProgreso(self.ronda.length);
            self.errores = 0;
            return self.tw({ targets: self.velo, fillAlpha: 0, duration: 320 });
        });
    };

    function metaDe(mec) {
        var j = S.juego;
        if (mec === "trazo") return Number(j.metaTrazo) || 0.6;
        if (mec === "calco") return Number(j.metaCalco) || 0.55;
        if (mec === "huella") return Number(j.metaHuellas) || 2;
        return 1;
    }

    /** Llega la muestra: la corteza sube despacio desde la plataforma bajo la luz del escáner; las demás caen. */
    P.traerActual = async function (opc) {
        opc = opc || {};
        var self = this, L = this.L;
        this.cambiarEstado(opc.demo ? "demo" : "instruccion");
        this.amb.medidor = this.amb.medidorObj = 0;
        var id = opc.id || this.ronda[this.iRonda];
        var o = this.crearObjeto(id, { demo: !!opc.demo, mec: opc.mec });
        o.ex = R.nuevaExploracion(metaDe(o.mec));
        this.actual = o;
        this.prepararMuestra(o);
        this.abrirOpciones(false);
        this.mostrarOpciones(true);
        var yF = o.y, sF = o.s;
        o.estado = "llegando";
        if (o.mec === "trazo") {
            // entrada suave: brota de la plataforma y el escáner la recorre con su luz
            o.y = L.plataforma.y - 20; o.s = sF * 0.25; o.alfa = 0;
            sonar("escanear");
            this.amb.escaneo = 1;
            await this.tw({ targets: o, y: yF, s: sF, alfa: 1, duration: 1400, ease: "Sine.Out", onUpdate: function () { self.ponerObj(o); if (Math.random() < 0.3) self.particulasDe("aspero", o.x + (Math.random() - 0.5) * 300, L.plataforma.y - 10, 1, { vel: 80, vida: 0.8, s: 0.4, grav: -40, ang: -Math.PI / 2, abre: 1 }); } });
            this.onda(o.x, o.y, 0x8ce99a, 1);
            this.lluviaHojas(o.x, o.y - 160, 8, { s: 0.6, vel: 160, depth: 62 });
        } else {
            o.y = -180;
            sonar("swoosh");
            await this.tw({ targets: o, y: yF, duration: 640, ease: "Bounce.Out", onUpdate: function () { self.ponerObj(o); } });
            sonar("tac");
            this.particulasDe(o.clase, o.x, L.plataforma.y - 20, 5);
            if (o.mec === "calco") { await sleep(700); await this.taparConPapel(o); }
        }
        o.estado = "plataforma";
        return o;
    };

    P.siguiente = function () {
        this.iRonda++;
        if (this.iRonda >= this.ronda.length) return Promise.resolve(false);
        return this.traerActual().then(function () { return true; });
    };

    P.aExplorar = function () { this.cambiarEstado("exploracion"); this.tQuieto = 0; };

    /** Reto completo: baja un letrero de madera con hojas, rebota y vuelve a subir. */
    P.celebrarNivel = async function () {
        this.cambiarEstado("completado");
        this.amb.fiesta = true;
        this.lluviaHojas(this.L.cx, 300, 40, { vel: 460, grav: 500, vida: 2.2, s: 1 });
        this.agitarPlantas(1);
        sonar("fanfarria");
        this.modulos.forEach(function (m) { m.brillo = 1; });
        var c = this.add.container(this.L.cx, -140).setDepth(96);
        var g = this.add.graphics();
        g.lineStyle(5, 0x5c3a1c, 1); g.lineBetween(-160, -120, -150, -40); g.lineBetween(160, -120, 150, -40);
        g.fillStyle(0x3b2414, 1); g.fillRoundedRect(-250, -46, 500, 100, 24);
        g.fillStyle(0x9c6b3f, 1); g.fillRoundedRect(-242, -40, 484, 86, 20);
        for (var k = 0; k < 10; k++) { g.fillStyle(k % 2 ? 0x82c91e : 0x40c057, 1); g.fillEllipse(-230 + k * 51, -44, 34, 18); }
        c.add([g, this.texto(0, 4, "¡RETO COMPLETADO!", 40, "#fff3bf", "#3b2414")]);
        await this.tw({ targets: c, y: 220, duration: 800, ease: "Bounce.Out" });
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
        a.ambar = Math.max(0, a.ambar - dt * 0.8);
        a.verde = Math.max(0, a.verde - dt * 0.7);
        a.escaneo = Math.max(0, a.escaneo - dt * 0.4);
        a.viento = Math.max(0, a.viento - dt * 0.5);
        a.hue = (a.hue + dt * 0.25) % 1;
        a.medidor = lerp(a.medidor, a.medidorObj, 1 - Math.exp(-dt * 6));

        this.dibujarBosque();
        this.dibujarFondoVivo(dt);
        this.dibujarLuces(dt);

        // capa de luz ambiental: iluminación cálida, acierto verde, aviso ámbar suave, oscuridad de la cinemática
        var gl = this.capaLuz;
        gl.clear();
        if (a.ilum > 0.25) { gl.fillStyle(0xfff9db, (a.ilum - 0.25) * 0.2); gl.fillRect(0, 0, W, L.piso); }
        var colA = a.fiesta ? hsv(0.3 + a.hue * 0.2, 0.35, 1) : a.ambar > 0.05 ? 0xffc078 : 0x69db7c;
        var alfa = Math.max(a.ambar * 0.1, a.verde * 0.1, a.fiesta ? 0.08 : 0);
        if (alfa > 0.01) { gl.fillStyle(colA, alfa); gl.fillRect(0, 0, W, L.piso); }
        if (a.oscuro > 0.01) { gl.fillStyle(0x0b0703, a.oscuro * 0.72); gl.fillRect(0, 0, W, H); }

        // módulos
        this.modulos.forEach(function (m) {
            m.sacude = Math.max(0, m.sacude - dt * 2);
            m.verde = Math.max(0, m.verde - dt * 0.5);
            m.brillo = Math.max(0, m.brillo - dt * 1.2);
            m.esc = lerp(m.esc, 1, 1 - Math.exp(-dt * 6));
            if (!m.cine) { m.cont.x = m.d.x + Math.sin(t * 50) * 10 * m.sacude; m.cont.setScale(m.esc); }
            m.halo.setAlpha(Math.max(m.brillo * 0.8, m.verde, a.fiesta ? 0.5 : 0, m.cine ? 0.9 + Math.sin(t * 4) * 0.1 : 0));
            if (m.pieza && !m.cine) m.pieza.im.setPosition(self.huecoDe(m).x + Math.sin(t * 50) * 10 * m.sacude, self.huecoDe(m).y);
        });
        // opciones
        this.opciones.forEach(function (op) {
            op.sacude = Math.max(0, op.sacude - dt * 1.6);
            op.brillo = Math.max(0, op.brillo - dt * 1.4);
            var pulso = op.abierta && self.estado === "analisis" ? 1 + Math.sin(t * 5 + (op.clase === "suave" ? 0 : 1.5)) * 0.03 : 1;
            op.esc = lerp(op.esc, (op.hover ? 1.06 : 1) * pulso, 1 - Math.exp(-dt * 10));
            op.cont.setPosition(op.d.x + Math.sin(t * 30) * 8 * op.sacude, op.y);
            op.cont.setScale(op.esc);
            op.halo.setAlpha(Math.max(op.brillo * 0.9, op.abierta && self.estado === "analisis" ? 0.25 + Math.sin(t * 4) * 0.12 : 0));
        });

        // muestra actual según la mecánica
        var o = this.actual;
        if (o) {
            o.bump = Math.max(0, o.bump - dt * 3);
            if (o.estado === "plataforma") {
                if (o.mec === "calco") this.actualizarCalco(o, dt);
                else if (o.mec === "hormiga") this.actualizarHormiga(o, dt);
                else if (o.mec === "huella") this.actualizarHuella(o, dt);
                if (o.mec !== "huella") this.ponerObj(o);
                else o.im.setPosition(o.x + (o.bump > 0.01 && o.clase === "aspero" ? (Math.random() - 0.5) * 4 * o.bump : 0), o.y);
            }
        }
        this.dibujarTrazo(dt);

        // ayuda automática si el niño no hace nada
        if (this.entradaOn && !this.demoActiva && (this.estado === "exploracion" || this.estado === "analisis")) {
            this.tQuieto += dt;
            if (this.ayudaAuto && this.tQuieto * 1000 > (Number(S.juego.ayudaMs) || 8000)) {
                this.tQuieto = 0;
                this.mostrarAyuda(false);
                emitir("ayuda", { estado: this.estado, mecanica: o ? o.mec : mecanica() });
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

    // ------------------------------------------------------------------ demo con la mano del tutorial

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
    /** Recorre las opciones sin elegir ninguna (así la demo no dice la respuesta). */
    P.demoOpciones = async function (mano) {
        for (var i = 0; i < this.opciones.length && !this.demoCancel; i++) {
            var op = this.opciones[i];
            mano(op.d.x, op.d.y, "viaja");
            op.hover = 1;
            await this.esperaDemo(520);
            op.hover = 0;
        }
    };

    /**
     * Demo automática con una muestra de ejemplo (fuera de la ronda).
     *   op.id: la muestra; op.mec: la mecánica; op.elegir: si se elige su cualidad (solo en la demo de presentación,
     *   con la pluma, para enseñar cómo se clasifica sin decir la respuesta de la corteza).
     */
    P.demo = async function (mano, op) {
        op = op || {};
        this.demoActiva = true;
        this.demoCancel = false;
        var antes = this.estado, previo = this.actual, L = this.L, mec = op.mec || mecanica(), i, pts = [];
        if (previo) { previo.im.setVisible(false); previo.sombra.setVisible(false); previo.extras.forEach(function (e) { e.setVisible(false); }); }
        var ej = await this.traerActual({ id: op.id || (S.cfg.demo && S.cfg.demo.objeto) || "plumaDemo", demo: true, mec: mec });
        this.cambiarEstado("demo");
        ej.ex = R.nuevaExploracion(op.elegir ? 1 : 99999);
        try {
            if (mec === "trazo") {
                for (var gi = 0; gi < ej.grietas.length && gi < 2 && !this.demoCancel; gi++) {
                    var gp = ej.grietas[gi].pts;
                    mano(gp[0].x, gp[0].y, "aparece");
                    await this.esperaDemo(350);
                    pts = gp.filter(function (p, j) { return j % 2 === 0; }).concat([gp[gp.length - 1]]);
                    await this.gestoDemo(mano, pts, 70, true);
                    this.subir(0, 0, "demo");
                    await this.esperaDemo(300);
                }
            } else if (mec === "calco") {
                mano(L.cx + 300, L.cy + 120, "aparece");
                await this.esperaDemo(400);
                for (i = 0; i <= 40; i++) pts.push({ x: L.cx - 140 + (i % 2 ? 280 : 0) * 1 + Math.sin(i) * 10, y: L.cy - 120 + i * 6 });
                await this.gestoDemo(mano, pts, 70, true);
                this.subir(0, 0, "demo");
            } else if (mec === "hormiga") {
                var h = ej.hormiga;
                mano(h.x, h.y, "aparece");
                await this.esperaDemo(400);
                for (i = 0; i <= 30; i++) { var q = this.puntoSendero(ej, i / 30 * 0.7); pts.push({ x: q.x, y: q.y }); }
                await this.gestoDemo(mano, pts, 110, true);
                await this.esperaDemo(600);
                this.subir(0, 0, "demo");
            } else if (mec === "huella") {
                var cy = this.contactoY(ej);
                for (var v = 0; v < 2 && !this.demoCancel; v++) {
                    var xx = L.cx + (v ? 120 : -120);
                    mano(ej.x, ej.y, v ? "viaja" : "aparece");
                    await this.esperaDemo(400);
                    pts = [];
                    for (i = 0; i <= 10; i++) pts.push({ x: lerp(ej.x, xx, i / 10), y: lerp(ej.y, cy + 30, i / 10) });
                    await this.gestoDemo(mano, pts, 60, true);
                    await this.esperaDemo(900);
                    this.subir(0, 0, "demo");
                    await this.esperaDemo(700);
                }
            }
            if (!this.demoCancel) {
                if (op.elegir) {
                    // demo de presentación: se completa la exploración y se elige la cualidad de la PLUMA
                    this.explorarFijo(ej, 99);
                    await this.esperaDemo(700);
                    var opc = this.opcion(ej.clase);
                    mano(opc.d.x, opc.d.y, "viaja");
                    await this.esperaDemo(600);
                    mano(opc.d.x, opc.d.y, "presiona");
                    sonar("elige");
                    if (!this.demoCancel) { var m = this.modulo(ej.clase); await this.alModulo(ej, m, true, opc); await this.esperaDemo(700); }
                } else await this.demoOpciones(mano);
            }
        } catch (e) {
            console.warn("[Corteza] demo", e);
        }
        if (this.puntero && this.puntero.demo) this.subir(0, 0, "demo");
        this.puntero = null;
        this.yemaG.clear();
        await this.tw({ targets: ej, alfa: 0, duration: 300, onUpdate: function () { ej.im.setAlpha(ej.alfa); } });
        this.destruirObjeto(ej);
        this.modulos.forEach(function (mm) { mm.lleno = mm.pieza ? 1 : 0; this.dibujarModulo(mm); }, this);
        this.actual = previo;
        if (previo) { previo.im.setVisible(true); previo.sombra.setVisible(true); previo.extras.forEach(function (e) { e.setVisible(true); }); }
        this.amb.medidor = this.amb.medidorObj = 0;
        this.abrirOpciones(false);
        this.mostrarOpciones(!!previo);
        this.demoActiva = false;
        this.cambiarEstado(antes === "demo" ? "instruccion" : antes);
    };

    // ------------------------------------------------------------------ escena de finalización

    /**
     * Se apaga la luz, el módulo Verde viaja al centro y se ilumina completo con la corteza encajada; las piezas
     * ásperas giran alrededor, un remolino de hojas cruza el laboratorio y aparece la medalla del Explorador de
     * Cortezas con el letrero «¡TEXTURA ÁSPERA!».
     */
    P.cinematica = async function (textos) {
        var L = this.L, self = this, a = this.amb;
        textos = textos || {};
        this.entradaOn = false;
        this.cambiarEstado("finalizacion");
        this.limpiarNivel();
        await this.tw({ targets: a, oscuro: 1, duration: 700 });
        var mv = this.modulo("aspero"), ms = this.modulo("suave");
        mv.cine = true;
        mv.cont.setDepth(92);
        if (mv.pieza) mv.pieza.im.setDepth(93);
        mv.minis.forEach(function (mi) { mi.setDepth(93); });
        this.tw({ targets: ms.cont, alpha: 0.35, duration: 500 });
        ms.minis.concat(ms.pieza ? [ms.pieza.im] : []).forEach(function (mi) { self.tw({ targets: mi, alpha: 0.35, duration: 500 }); });
        // el módulo Verde viaja al centro y crece
        var u = { t: 0 }, x0 = mv.cont.x, y0 = mv.cont.y;
        var cx = L.cx, cy = 330, esc = 1.45;
        var piezaIni = mv.pieza ? { x: mv.pieza.im.x, y: mv.pieza.im.y, sx: mv.pieza.im.scaleX, sy: mv.pieza.im.scaleY } : null;
        var minisIni = mv.minis.map(function (mi) { return { x: mi.x, y: mi.y, sx: mi.scaleX, sy: mi.scaleY }; });
        sonar("swoosh");
        await this.tw({
            targets: u, t: 1, duration: 1100, ease: "Cubic.InOut", onUpdate: function () {
                var k = lerp(1, esc, u.t), mx = lerp(x0, cx, u.t), my = lerp(y0, cy, u.t);
                mv.cont.setPosition(mx, my).setScale(k);
                if (piezaIni) mv.pieza.im.setPosition(mx + (piezaIni.x - x0) * k, my + (piezaIni.y - y0) * k).setScale(piezaIni.sx * k, piezaIni.sy * k);
                mv.minis.forEach(function (mi, i) { var q = minisIni[i]; mi.setPosition(mx + (q.x - x0) * k, my + (q.y - y0) * k).setScale(q.sx * k, q.sy * k); });
            }
        });
        // se ilumina por completo
        sonar("iluminar");
        mv.brillo = 1; mv.verde = 1;
        var luz = this.img("resplandor", cx, cy, 4.4).setDepth(91).setBlendMode(Phaser.BlendModes.ADD).setTint(0xb2f2bb).setAlpha(0);
        this.tw({ targets: luz, alpha: 0.75, duration: 600 });
        await this.tw({ targets: a, oscuro: 0.45, ilum: 1, duration: 600 });
        // la corteza encajada late con brillo dorado
        if (mv.pieza) {
            var p = mv.pieza.im, sx = p.scaleX, sy = p.scaleY;
            this.tw({ targets: p, scaleX: sx * 1.12, scaleY: sy * 1.12, duration: 380, yoyo: true, repeat: 3 });
            var aura = this.img("resplandor", p.x, p.y, 1.6).setDepth(92).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffe066).setAlpha(0.9);
            this.tw({ targets: aura, alpha: 0.3, duration: 700, yoyo: true, repeat: 4 });
        }
        sonar("encajar");
        a.fiesta = true;
        // remolino de hojas y destellos
        for (var k = 0; k < 5; k++) {
            this.lluviaHojas(k % 2 ? 0 : W, 120 + k * 90, 14, { ang: k % 2 ? -0.3 : Math.PI + 0.3, abre: 0.8, vel: 520, grav: 40, vida: 2.6, s: 0.9 });
            this.estrellas(cx + (Math.random() - 0.5) * 300, cy + (Math.random() - 0.5) * 200, 8, [0xd8f5a2, 0xfff3bf, 0xffe066]);
            this.agitarPlantas(1);
            sonar("hojas");
            await sleep(420);
        }
        // letrero: se reconoció una textura ÁSPERA
        var cartel = this.add.container(cx, 82).setDepth(97).setScale(0.1);
        var cg = this.add.graphics();
        cg.fillStyle(0x1f3d12, 1); cg.fillRoundedRect(-290, -40, 580, 80, 26);
        cg.fillStyle(0x40c057, 1); cg.fillRoundedRect(-282, -34, 564, 68, 22);
        cartel.add([cg, this.texto(0, 2, textos.cartel || "¡LA CORTEZA ES ÁSPERA!", 38, "#ffffff", "#1f3d12")]);
        sonar("fanfarria");
        await this.tw({ targets: cartel, scaleX: 1, scaleY: 1, duration: 600, ease: "Back.Out" });
        // la medalla del explorador
        var med = this.img("medalla", cx + 330, cy + 40, 0.05).setDepth(96);
        var cinta = this.img("cintaMedalla", cx + 330, cy - 70, 0.1).setDepth(95);
        this.tw({ targets: cinta, scaleX: 1 / kz("cintaMedalla"), scaleY: 1 / kz("cintaMedalla"), y: cy - 90, duration: 500, ease: "Back.Out" });
        await this.tw({ targets: med, scaleX: 0.7 / kz("medalla"), scaleY: 0.7 / kz("medalla"), duration: 700, ease: "Back.Out" });
        var tit = this.texto(cx + 330, cy + 150, textos.titulo || "¡Explorador de Cortezas!", 28, "#fff3bf", "#1f3d12").setDepth(97).setScale(0.1);
        this.tw({ targets: tit, scaleX: 1, scaleY: 1, duration: 600, ease: "Back.Out" });
        for (var q = 0; q < 4; q++) {
            this.lluviaHojas(cx + (q - 1.5) * 220, 260, 24, { vel: 420, grav: 420, vida: 2.2, s: 0.9 });
            this.estrellas(cx, cy, 14);
            await sleep(600);
        }
        this.tw({ targets: med, angle: 8, duration: 700, yoyo: true, repeat: 2 });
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

    global.EscenaCorteza = {
        montar: function (contenedor, config) {
            el = contenedor;
            S.cfg = config;
            // objetos: ficha del inventario común + lo que cambie el config.json del juego (ver ../comun/inventario-texturas.js)
            S.objetos = global.InventarioTexturas ? global.InventarioTexturas.combinar(config, { binario: true, edad: 5 }) : (config.objetos || {});
            config.objetos = S.objetos;
            S.retos = config.retos || [];
            S.juego = config.juego || {};
            ponerNivel(0);
            S.retos.forEach(function (r) { var av = R.revisarReto(r, S.objetos); if (av.length) console.warn("[Corteza] avisos del reto " + (r.id || ""), av); });
            if (!Phaser || !el || !G) return Promise.resolve(false);
            return Promise.all([fuentesListas(), G.preparar(idsConDibujo())]).then(function () {
                return new Promise(function (resolve) {
                    espera = resolve;
                    juego = new Phaser.Game({
                        type: Phaser.AUTO, parent: el, backgroundColor: "#5c3a1c", banner: false,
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
        entrada: function (on) { if (escena) { escena.entradaOn = !!on; escena.tQuieto = 0; if (!on && escena.puntero && !escena.puntero.demo) escena.subir(escena.puntero.x, escena.puntero.y, escena.puntero.id); } },
        ayudaAutomatica: function (on) { if (escena) escena.ayudaAuto = !!on; },
        encender: conEscena(function () {
            sonar("encender");
            escena.amb.escaneo = 1;
            escena.tw({ targets: escena.amb, ilum: 0.4, duration: 800 });
            escena.agitarPlantas(0.8);
            escena.modulos.forEach(function (m, i) { escena.time.delayedCall(300 + i * 250, function () { m.brillo = 1; m.esc = 1.08; sonar("ding"); }); });
            return sleep(1200);
        }),
        cargarNivel: conEscena(function (n) { return escena.cargarNivel(n); }),
        iniciarNivel: conEscena(function () { return escena.traerActual(); }),
        siguiente: conEscena(function () { return escena.siguiente(); }),
        aExplorar: function () { if (escena) escena.aExplorar(); },
        celebrarNivel: conEscena(function () { return escena.celebrarNivel(); }),
        demo: conEscena(function (mano, op) { return escena.demo(mano, op); }),
        cancelarDemo: function () { if (escena) escena.demoCancel = true; },
        cinematica: conEscena(function (t) { return escena.cinematica(t); }),
        fiesta: function (on) { if (escena) escena.amb.fiesta = !!on; },
        pausar: function (on) { if (!escena) return; escena.pausado = !!on; if (on) escena.tweens.pauseAll(); else escena.tweens.resumeAll(); },
        nivel: function () { return { nivel: S.nivel, total: S.retos.length, reto: S.reto, mecanica: mecanica() }; },
        progreso: function () { return escena && escena.prog ? { n: escena.prog.n, total: escena.prog.total } : { n: 0, total: 0 }; },
        ronda: function () { return escena && escena.ronda ? escena.ronda.slice() : []; },
        actual: function () { var o = escena && escena.actual; return o ? { id: o.id, clase: o.clase, especial: o.especial, mec: o.mec, avance: o.ex ? R.avance(o.ex) : 1, estado: o.estado } : null; },
        aPantalla: aPantalla,
        /** Pruebas: gestos sin dedo. */
        probar: {
            escena: function () { return escena; },
            explorarTodo: function () { var o = escena.actual; if (!o || !o.ex) return false; escena.explorarFijo(o, o.ex.meta * 2); return escena.estado; },
            elegir: function (clase) { var op = escena.opcion(clase); escena.bajar(op.d.x, op.d.y, 98, false); escena.subir(op.d.x, op.d.y, 98); return escena.estado; },
            /** Recorre con un dedo simulado la grieta i de la corteza (prueba del trazo). */
            trazarGrieta: function (i) {
                var o = escena.actual; if (!o || !o.grietas || !o.grietas[i]) return null;
                var pts = o.grietas[i].pts;
                escena.bajar(pts[0].x, pts[0].y, 97, false);
                pts.forEach(function (p) { escena.mover(p.x + 12, p.y, 97); });
                escena.subir(pts[pts.length - 1].x, pts[pts.length - 1].y, 97);
                return { avance: R.avance(o.ex), completas: R.grietasCompletas(o.grietas), estado: escena.estado };
            }
        }
    };
})(typeof window !== "undefined" ? window : globalThis);
