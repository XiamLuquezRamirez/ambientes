/**
 * PedniaSensi — «El taller de Sensi» (Conectando la campana — Audición, 5-6 años).
 *
 * En el taller de un inventor vive Sensi, un robot amigo que todavía no tiene sentidos. Sobre la mesa
 * del taller hay un tablero con cinco piezas (los órganos de siempre, en cartuchos). Cada estímulo
 * llega a la plataforma y Sensi no lo percibe: el niño le instala la pieza del sentido que lo capta.
 *   1. La campana     (reto del documento): se instala el OÍDO en Sensi y se AFINA con la perilla del pecho:
 *                     girándola con el dedo hasta que su tono suene igual que el de la campana.
 *   2. Los estímulos  tambor, flor, helado, sol y osito llegan uno a uno: se arrastra a Sensi la pieza que los
 *                     percibe (si no es, la pieza se rechaza con chispas y Zeus explica).
 *   3. Sin mirar      una caja con cortina esconde un instrumento: suena y se toca la tarjeta que suena igual.
 *   4. ¿Dónde suena?  cuatro campanas escondidas en el taller: se mueve la antena de Sensi y se escucha.
 *   Final: Sensi se enciende con los cinco sentidos, baila y su señal llega al cerebro.
 */
(function (global) {
    'use strict';

    var B = global.PedniaParejaBase;
    var U = B.util;
    var L = function () { return global.PedniaLab; };
    var A = function () { return global.PedniaArte; };
    var Sfx = function () { return global.EncuentraSonidoSfx; };
    var O = function () { return global.PedniaOrganos; };

    var SENTIDO = { tambor: 'oido', pandereta: 'oido', maraca: 'oido', flor: 'nariz', helado: 'lengua', sol: 'ojo', osito: 'mano' };
    var POR_QUE = {
        tambor: 'El tambor produce SONIDO: lo escuchamos con el oído.',
        pandereta: 'La pandereta produce SONIDO: lo escuchamos con el oído.',
        maraca: 'Las maracas producen SONIDO: lo escuchamos con el oído.',
        flor: 'La flor suelta aroma: lo percibimos con la nariz.',
        helado: 'El helado tiene sabor: lo saboreamos con la lengua.',
        sol: 'El sol da luz: la captamos con los ojos.',
        osito: 'El osito es suave: lo sentimos al tocarlo con la mano.'
    };
    var COLOR = { oido: 0xffd43b, ojo: 0x4dabf7, nariz: 0xf783ac, lengua: 0xff6b6b, mano: 0x69db7c };
    var ORDEN = ['oido', 'ojo', 'nariz', 'lengua', 'mano'];

    var ctxAudio = null;
    function audio() {
        var C = global.AudioContext || global.webkitAudioContext;
        if (!C) return null;
        if (!ctxAudio) ctxAudio = new C();
        if (ctxAudio.state === 'suspended') ctxAudio.resume();
        return ctxAudio;
    }
    /** Tono de campanita (parciales de campana). */
    function campanita(f, vol) {
        var ac = audio();
        if (!ac) return;
        var t = ac.currentTime + 0.02;
        [[1, 0.28], [2.01, 0.12], [2.76, 0.07], [4.07, 0.03]].forEach(function (p) {
            var o = ac.createOscillator();
            var g = ac.createGain();
            o.frequency.value = f * p[0];
            g.gain.setValueAtTime(0.0001, t);
            g.gain.exponentialRampToValueAtTime(p[1] * (vol || 1), t + 0.005);
            g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
            o.connect(g).connect(ac.destination);
            o.start(t);
            o.stop(t + 1.5);
        });
    }

    var DIS = 'img/diseno/', VER = '?v=20261214a';
    var FW = 1280, FH = 800;          // tamaño del dibujo del taller
    var RW = 413.31, RH = 645.63;     // tamaño del dibujo de Sensi
    var TEX = 1.3;                    // los dibujos se cargan un 30 % más grandes para que no se vean borrosos
    var TEXF = 1.5;
    var PIEZAS = [
        ['dis_fondo', 'fondo.svg', Math.round(FW * TEXF), Math.round(FH * TEXF)],
        ['dis_robot_cuerpo', 'robot_cuerpo.svg', Math.round(RW * TEX), Math.round(RH * TEX)],
        ['dis_robot_cabeza', 'robot_cabeza.svg', Math.round(RW * TEX), Math.round(RH * TEX)],
        ['dis_robot_brazoI', 'robot_brazoI.svg', Math.round(RW * TEX), Math.round(RH * TEX)],
        ['dis_robot_brazoD', 'robot_brazoD.svg', Math.round(RW * TEX), Math.round(RH * TEX)],
        ['dis_antena', 'antena.svg', Math.round(413.31 * TEX), Math.round(500 * TEX)]
    ];

    function rg(i) { var x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); }

    var escena = {
        create: function () {
            var scene = this;
            this.modo = '';
            this.anillos = [];
            this.contFondo = 0;
            this.cart = {};
            this.luzAmb = 0;
            this.estAct = null;
            this.cargarArte();
            this.crearCartuchos();
            this.ondas = this.add.graphics().setDepth(14);
            this.efectosG = this.add.graphics().setDepth(36);
            this.scale.on('resize', function () { scene.dibujarFondo(); scene.ubicar(); });
        },

        /** Medidas del taller: Sensi al centro, plataforma de estímulos a la izquierda, tablero de piezas abajo. */
        m: function () {
            var w = this.scale.width, h = this.scale.height;
            // El taller del diseñador cubre la pantalla (como «cover»); Sensi se mide en unidades de su dibujo.
            var k = Math.max(w / FW, h / FH) * 1.02, ox = (w - FW * k) / 2, oy = (h - FH * k) / 2;
            var s = k * 0.85, cx = w * 0.5, base = oy + 722 * k;
            var pr = function (ux, uy) { return { x: cx + (ux - 206) * s, y: base + (uy - 600) * s }; };
            var SH = 557 * s;
            var oido = pr(106, 148), ojo = pr(204, 119), nariz = pr(204, 149), lengua = pr(204, 176), mano = pr(294, 324);
            oido.r = 22 * s; ojo.r = 17 * s; nariz.r = 10 * s; lengua.r = 12 * s; mano.r = 19 * s;
            var P = { oido: oido, ojo: ojo, nariz: nariz, lengua: lengua, mano: mano };
            var tam = Math.min(w * 0.13, h * 0.2);
            return {
                w: w, h: h, k: k, ox: ox, oy: oy, s: s, SH: SH, base: base, cx: cx, P: P, pr: pr,
                diana: pr(206, 270),
                plat: { x: ox + 285 * k, y: oy + 498 * k - tam * 0.55, tam: tam },
                rackY: h * 0.915, card: Math.min(h * 0.12, w * 0.085),
                perilla: pr(206, 262)
            };
        },

        rackX: function (i) {
            var m = this.m();
            return m.w * 0.3 + i * (m.w * 0.48 / 4);
        },

        /* ── Escenario: el taller del diseñador ─────────────────── */

        /** Carga el dibujo del taller, de Sensi y de la antena (no hay respaldo: sin el arte no hay escenario). */
        cargarArte: function () {
            var scene = this, pend = 0;
            PIEZAS.forEach(function (p) {
                if (scene.textures.exists(p[0])) return;
                scene.load.svg(p[0], DIS + p[1] + VER, { width: p[2], height: p[3] });
                pend++;
            });
            if (!pend) { this.aplicarArte(); return; }
            this.load.on('loaderror', function (f) { console.warn('[Sensi] no cargó el arte del diseño:', f && f.src); });
            this.load.once('complete', function () { scene.aplicarArte(); });
            this.load.start();
        },

        aplicarArte: function () {
            var scene = this;
            if (this.arteListo || !PIEZAS.every(function (p) { return scene.textures.exists(p[0]); })) return;
            this.arteListo = true;
            this.fondoImg = this.add.image(0, 0, 'dis_fondo').setOrigin(0, 0).setDepth(1).setAlpha(0);
            this.tweens.add({ targets: this.fondoImg, alpha: 1, duration: 500 });
            this.luzG = this.add.graphics().setDepth(3);
            this.polvoG = this.add.graphics().setDepth(35);
            this.polvo = [];
            for (var pv = 0; pv < 36; pv++) this.polvo.push({ x: rg(pv) * 0.3 - 0.15, y: rg(pv + 9), r: 1 + rg(pv + 3) * 2, v: 0.01 + rg(pv + 5) * 0.03, f: rg(pv + 7) * 6 });
            this.posicionarArte();
            this.crearSensi();
        },

        /** Las rondas esperan a que el dibujo del diseñador esté cargado. */
        esperarArte: function () {
            var scene = this;
            return new Promise(function (res) {
                var n = 0;
                (function mirar() {
                    if (scene.arteListo || ++n > 300) { res(); return; }
                    setTimeout(mirar, 100);
                })();
            });
        },

        posicionarArte: function () {
            var m = this.m();
            if (this.fondoImg) this.fondoImg.setPosition(m.ox, m.oy).setScale(m.k / TEXF);
        },

        dibujarFondo: function () { this.posicionarArte(); },

        /** Sensi del diseñador, partido en cuerpo, cabeza y dos brazos para animarlo. */
        crearSensi: function () {
            var m = this.m(), s = m.s, sc = s / TEX, self = this;
            if (!this.arteListo) return;
            if (this.sensi && this.sensi.active) this.sensi.destroy();
            var loc = function (ux, uy) { return { x: (ux - 206) * s, y: (uy - 600) * s }; };
            var pieza = function (clave, px, py) { var p = loc(px, py); return self.add.image(p.x, p.y, clave).setOrigin(px / RW, py / RH).setScale(sc); };
            var c = this.add.container(m.cx, m.base).setDepth(10);
            var brazoI = pieza('dis_robot_brazoI', 152, 232);
            var brazoD = pieza('dis_robot_brazoD', 258, 232);
            var torso = pieza('dis_robot_cuerpo', 206, 600);
            var pc = loc(204, 205);
            var cabeza = this.add.container(pc.x, pc.y);
            var imgC = this.add.image(0, 0, 'dis_robot_cabeza').setOrigin(204 / RW, 205 / RH).setScale(sc);
            var tomas = this.add.graphics();
            cabeza.add([imgC, tomas]);
            var tomasM = this.add.graphics();
            c.add([brazoI, brazoD, torso, tomasM, cabeza]);
            c.tomas = tomas; c.tomasM = tomasM; c.cabeza = cabeza; c.torso = torso; c.brazoI = brazoI; c.brazoD = brazoD;
            c.cabX0 = pc.x; c.cabY0 = pc.y; c.sc = sc;
            // Luces del pecho (una por sentido).
            c.luces = {};
            ORDEN.forEach(function (id, i) {
                var p = loc(170 + i * 16.5, 303);
                var l = self.add.circle(p.x, p.y, 5.5 * s, self.encendidos && self.encendidos[id] ? COLOR[id] : 0x3b4553).setStrokeStyle(2, self.encendidos && self.encendidos[id] ? 0xffffff : 0x9aa6b4);
                c.add(l); c.luces[id] = l;
            });
            this.sensi = c;
            this.encendidos = this.encendidos || {};
            var pq = m.pr(322, 66);
            this.preg = this.preg && this.preg.active ? this.preg : this.add.text(pq.x, pq.y, '?', { fontFamily: 'Fredoka, Arial', fontStyle: 'bold', fontSize: Math.round(m.SH * 0.14) + 'px', color: '#ffe066', stroke: '#1b2a4a', strokeThickness: 6 }).setOrigin(0.5).setDepth(34).setAlpha(0);
            this.preg.setPosition(pq.x, pq.y);
            this.preg.baseY = pq.y;
        },

        /** Cartuchos con los cinco órganos: carcasa metálica con tira de color luminosa, remaches y brillo. */
        crearCartuchos: function () {
            var scene = this, m = this.m(), tam = m.card;
            this.cart = {};
            ORDEN.forEach(function (id, i) {
                var clave = 'sensi_cart_' + id + '_' + Math.round(tam);
                if (!scene.textures.exists(clave)) {
                    var t = scene.textures.createCanvas(clave, Math.ceil(tam * 1.3), Math.ceil(tam * 1.3));
                    var c = t.getContext(), o = tam * 0.15, w = tam, h = tam;
                    var col = '#' + ('000000' + COLOR[id].toString(16)).slice(-6);
                    c.save(); c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = tam * 0.1; c.shadowOffsetY = tam * 0.06;
                    var g = c.createLinearGradient(0, o, 0, o + h); g.addColorStop(0, '#5a6678'); g.addColorStop(0.5, '#323b48'); g.addColorStop(1, '#1f2630');
                    c.fillStyle = g; c.beginPath(); c.roundRect ? c.roundRect(o, o, w, h, tam * 0.12) : c.rect(o, o, w, h); c.fill(); c.restore();
                    c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = 2; c.beginPath(); c.roundRect ? c.roundRect(o + 1, o + 1, w - 2, h - 2, tam * 0.12) : c.rect(o, o, w, h); c.stroke();
                    // Tira luminosa de color.
                    var gc = c.createLinearGradient(o, 0, o + w, 0); gc.addColorStop(0, col); gc.addColorStop(1, col);
                    c.fillStyle = gc; c.beginPath(); c.roundRect ? c.roundRect(o + tam * 0.08, o + tam * 0.07, w - tam * 0.16, tam * 0.11, tam * 0.05) : c.rect(o, o, w, tam * 0.1); c.fill();
                    c.fillStyle = 'rgba(255,255,255,0.45)'; c.fillRect(o + tam * 0.12, o + tam * 0.085, w - tam * 0.24, tam * 0.03);
                    // Ventana blanca para la pieza.
                    var gw = c.createLinearGradient(0, o + tam * 0.22, 0, o + tam * 0.92); gw.addColorStop(0, '#ffffff'); gw.addColorStop(1, '#dde3ea');
                    c.fillStyle = gw; c.beginPath(); c.roundRect ? c.roundRect(o + tam * 0.08, o + tam * 0.22, w - tam * 0.16, h * 0.7, tam * 0.08) : c.rect(o, o, w, h); c.fill();
                    c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 2; c.stroke();
                    // Remaches y conector.
                    [[0.05, 0.05], [0.95, 0.05], [0.05, 0.95], [0.95, 0.95]].forEach(function (q) { var rg2 = c.createRadialGradient(o + w * q[0] - 2, o + h * q[1] - 2, 1, o + w * q[0], o + h * q[1], tam * 0.035); rg2.addColorStop(0, '#f1f4f8'); rg2.addColorStop(1, '#5a6573'); c.fillStyle = rg2; c.beginPath(); c.arc(o + w * q[0], o + h * q[1], tam * 0.03, 0, 6.2832); c.fill(); });
                    c.fillStyle = '#c8d1dc'; c.fillRect(o + tam * 0.3, o + h - 2, tam * 0.4, tam * 0.07);
                    c.fillStyle = '#e0b84a'; for (var p = 0; p < 4; p++) c.fillRect(o + tam * 0.34 + p * tam * 0.09, o + h + tam * 0.01, tam * 0.05, tam * 0.045);
                    t.refresh();
                }
                var c2 = scene.add.container(scene.rackX(i), m.rackY).setDepth(30);
                var fondo = scene.add.image(0, tam * 0.02, clave);
                var o2 = O().crear(scene, id === 'oido' ? 'oreja' : id, 0, tam * 0.12, tam * 0.27, { id: id, burbuja: false, flotar: false });
                var luz = scene.add.circle(0, 0, tam * 0.62, COLOR[id], 0).setBlendMode(Phaser.BlendModes.ADD);
                c2.add([luz, fondo, o2.cont]);
                c2.fondo = fondo; c2.org = o2; c2.id = id; c2.tam = tam; c2.luz = luz; c2.casa = { x: c2.x, y: c2.y }; c2.puesta = false;
                scene.cart[id] = c2;
            });
        },

        ubicar: function () {
            var m = this.m(), scene = this;
            this.crearSensi();
            ORDEN.forEach(function (id, i) { var c = scene.cart[id]; c.casa = { x: scene.rackX(i), y: m.rackY }; if (!c.puesta) c.setPosition(c.casa.x, c.casa.y); });
        },

        /* ── Utilidades ────────────────────────────────────────── */

        ondaDesde: function (x, y, color) {
            for (var i = 0; i < 3; i++) this.anillos.push({ x: x, y: y, color: color, t0: this.time.now + i * 220 });
        },

        sobreSensi: function (x, y) {
            var m = this.m();
            return Math.abs(x - m.cx) < 120 * m.s && y < m.base && y > m.pr(0, 30).y;
        },

        /** Muestra u oculta el signo de pregunta de Sensi. */
        pregunta: function (si) { this.tweens.add({ targets: this.preg, alpha: si ? 1 : 0, scale: si ? { from: 0.4, to: 1 } : 1, duration: 300 }); },

        /** Arrastra un cartucho hasta Sensi. Resuelve con el id del cartucho al soltarlo sobre Sensi; si no, vuelve al tablero. */
        arrastrarPieza: function (correcto) {
            var scene = this;
            return new Promise(function (resolver) {
                var cur = null, dx = 0, dy = 0;
                var pista = U.crearPista(scene, 9000, function (cancelado) {
                    var c = scene.cart[correcto], m = scene.m();
                    return scene.ctx.mano({ punto: { x: c.x, y: c.y }, holdMs: 300, cancelado: cancelado, arrastre: { dx: m.diana.x - c.x, dy: m.diana.y - c.y, durMs: 1100 } });
                });
                pista.reiniciar();
                function abajo(p) {
                    var hit = null;
                    ORDEN.forEach(function (id) { var c = scene.cart[id]; if (!hit && !c.puesta && Math.abs(p.x - c.x) < c.tam * 0.55 && Math.abs(p.y - c.y) < c.tam * 0.55) hit = c; });
                    if (!hit) return;
                    cur = hit; dx = hit.x - p.x; dy = hit.y - p.y;
                    scene.tweens.killTweensOf(hit);
                    hit.setDepth(40); hit.setScale(1.1);
                    pista.reiniciar(); scene.ctx.quitarMano(); U.sfx('pop');
                }
                function mover(p) { if (cur) cur.setPosition(p.x + dx, p.y + dy); }
                function arriba() {
                    if (!cur) return;
                    var c = cur; cur = null;
                    c.setDepth(30);
                    if (!scene.sobreSensi(c.x, c.y)) { scene.tweens.add({ targets: c, x: c.casa.x, y: c.casa.y, scale: 1, duration: 420, ease: 'Back.easeOut' }); return; }
                    scene.input.off('pointerdown', abajo); scene.input.off('pointermove', mover); scene.input.off('pointerup', arriba);
                    pista.parar();
                    resolver(c.id);
                }
                scene.input.on('pointerdown', abajo); scene.input.on('pointermove', mover); scene.input.on('pointerup', arriba);
            });
        },

        /** La pieza encaja en su toma de Sensi y el sentido se enciende. */
        instalar: async function (id) {
            var self = this, m = this.m(), c = this.cart[id], p = m.P[id];
            c.puesta = true;
            this.tweens.killTweensOf(c);
            c.setDepth(33);
            this.tweens.add({ targets: c.fondo, alpha: 0, duration: 250 });
            var esc = (p.r * 2.1) / c.tam * 1.5;
            await U.tween(this, { targets: c, x: p.x, y: p.y - c.tam * 0.12 * esc, scale: esc, duration: 450, ease: 'Back.easeOut' });
            c.siguiendo = true;   // desde aquí la pieza acompaña la toma aunque Sensi se mueva
            U.sfx('recompensa');
            this.destelloT = this.time.now;
            this.ondaDesde(p.x, p.y, COLOR[id]);
            U.estallido(this, p.x, p.y, { n: 10, dist: 70, tam: 14, colores: [COLOR[id], 0xffffff], depth: 60 });
            this.cameras.main.shake(90, 0.0018);
            this.encendidos[id] = true;
            this.sensi.luces[id].fillColor = COLOR[id];
            this.sensi.luces[id].setStrokeStyle(2, 0xffffff);
            this.tweens.add({ targets: this.sensi, angle: { from: 0, to: 3 }, duration: 90, yoyo: true, repeat: 2, onComplete: function () { self.sensi.angle = 0; } });
        },

        /** La pieza vuelve al tablero. */
        devolver: async function (id) {
            var c = this.cart[id];
            c.siguiendo = false;
            this.tweens.add({ targets: c.fondo, alpha: 1, duration: 250 });
            await U.tween(this, { targets: c, x: c.casa.x, y: c.casa.y, scale: 1, duration: 500, ease: 'Sine.easeInOut' });
            c.puesta = false; c.setDepth(30);
            this.encendidos[id] = false;
            this.sensi.luces[id].fillColor = 0x4a5568;
            this.sensi.luces[id].setStrokeStyle(2, 0x8896a8);
        },

        /** Pieza equivocada: chispas, Sensi niega y la pieza vuelve. */
        rechazar: async function (id) {
            var m = this.m(), c = this.cart[id];
            U.sfx('boing');
            L().chispazo(this, c.x, c.y);
            await Promise.all([
                c.org.reaccion('error'),
                U.tween(this, { targets: this.sensi, angle: { from: 0, to: 6 }, duration: 80, yoyo: true, repeat: 3, onComplete: function () {} })
            ]);
            this.sensi.angle = 0;
            await U.tween(this, { targets: c, x: c.casa.x, y: c.casa.y, scale: 1, duration: 450, ease: 'Back.easeOut' });
            void m;
        },

        /** Estímulo sobre la plataforma (con su efecto repetido). */
        crearEstimulo: function (id, tam) {
            var scene = this, m = this.m(), P = m.plat;
            var c = this.add.container(P.x, P.y).setDepth(12);
            var t = tam || P.tam;
            var halo = this.add.circle(0, 0, t * 0.7, 0xffffff, 0.12);
            c.add(halo);
            if (id === 'tambor') { var d = B.tambor(this, 0, 0, t * 0.95); c.add(d.cont); c.tambor = d; }
            else if (id === 'campana') {
                var cuerpo = this.add.container(0, -t * 0.3);
                var badajo = this.add.image(0, t * 0.05, A().textura(this, 'badajo', 128)).setOrigin(0.5, 0).setDisplaySize(t * 0.3, t * 0.3);
                var img = this.add.image(0, 0, A().textura(this, 'campana', 256)).setDisplaySize(t * 1.05, t * 1.05).setTint(0xf0c890);
                cuerpo.add([badajo, img]); c.add(cuerpo); c.cuerpo = cuerpo; c.badajo = badajo;
                var soporte = this.add.graphics(); soporte.lineStyle(6, 0x56606b, 1); soporte.lineBetween(-t * 0.55, -t * 0.82, t * 0.55, -t * 0.82); soporte.lineBetween(-t * 0.55, -t * 0.82, -t * 0.55, t * 0.4); soporte.lineBetween(t * 0.55, -t * 0.82, t * 0.55, t * 0.4); c.addAt(soporte, 1);
            } else {
                if (id === 'sol') { var rayos = this.add.image(0, 0, A().textura(this, 'sol_rayos', 160)).setDisplaySize(t * 1.1, t * 1.1); c.add(rayos); c.rayos = rayos; }
                c.add(this.add.image(0, 0, A().textura(this, id, 160)).setDisplaySize(t * 0.9, t * 0.9));
            }
            c.id = id; c.tam = t;
            this.estAct = c;
            c.senal = function () {
                var gx = c.x, gy = c.y;
                if (id === 'tambor') c.tambor.sonar();
                else if (id === 'campana') { scene.tanerCampana(c); }
                else if (id === 'pandereta' || id === 'maraca') {
                    if (Sfx()) Sfx().reproducir(id === 'maraca' ? 'maracas' : 'pandereta', { breve: true, vol: 0.85 });
                    scene.ondaDesde(gx, gy, 0xffd43b);
                    scene.tweens.add({ targets: c, angle: { from: -10, to: 10 }, duration: 90, yoyo: true, repeat: 3, onComplete: function () { c.angle = 0; } });
                }
                else if (id === 'flor') U.aroma(scene, gx, gy - t * 0.1, { n: 3, alto: 50, depth: 13 });
                else if (id === 'helado') { var g = scene.add.image(gx + t * 0.12, gy, A().textura(scene, 'gota', 64)).setDisplaySize(10, 14).setDepth(13); scene.tweens.add({ targets: g, y: gy + t * 0.3, alpha: 0, duration: 800, onComplete: function () { g.destroy(); } }); }
                else if (id === 'sol') scene.tweens.add({ targets: c.rayos, angle: '+=40', duration: 1200 });
                else if (id === 'osito') scene.tweens.add({ targets: c, scaleX: 1.08, scaleY: 0.94, duration: 300, yoyo: true });
            };
            return c;
        },

        desvanecer: function (obj) {
            if (this.estAct === obj) this.estAct = null;
            this.tweens.add({ targets: obj, alpha: 0, duration: 300, onComplete: function () { if (obj.active) obj.destroy(); } });
        },

        tanerCampana: function (c) {
            if (Sfx()) Sfx().acompanar('campana', { breve: false, vol: 0.8 });
            c.golpe = this.time.now;
            this.ondaDesde(c.x, c.y - c.tam * 0.3, 0xffd43b);
        },

        /* ── Ronda 1: la campana del documento ─────────────────── */

        rondaCampana: async function () {
            var scene = this, m = this.m(), r = this.reto;
            this.modo = 'campana';
            this.mezclarCartuchos();
            var camp = this.crearEstimulo('campana', m.plat.tam * 0.95);
            camp.alpha = 0;
            await U.tween(this, { targets: camp, alpha: 1, duration: 500 });
            this.pregunta(true);
            this.repique = this.time.addEvent({ delay: 2600, loop: true, callback: function () { camp.senal(); } });
            camp.senal();
            await this.ctx.decir(r.presentacion || { voz: 'zoe', texto: '¡Bienvenido al taller de Sensi! La campana emite ondas de sonido, pero Sensi todavía no tiene sentidos. Instálale la pieza que le permite escucharla.' });
            var ok = false;
            while (!ok) {
                var id = await this.arrastrarPieza('oido');
                if (id === 'oido') { ok = true; break; }
                await Promise.all([this.rechazar(id), this.ctx.decir(r.errorOtro || { voz: 'zeus', texto: 'Su función principal es producir SONIDO. ¿Con qué escuchamos el sonido? ¡Inténtalo otra vez!' })]);
            }
            await this.instalar('oido');
            this.pregunta(false);
            camp.senal();
            for (var i = 0; i < 3; i++) this.time.delayedCall(i * 160, function () { scene.ondaDesde(m.P.oido.x, m.P.oido.y, 0xffd43b); });
            await this.cart.oido.org.reaccion('acierto');
            this.repique.remove();
            await this.afinar(camp);
            await this.ctx.decir(r.acierto || { voz: 'zoe', texto: '¡Muy bien! La campana se relaciona con el oído.' }, { estado: 'acierto' });
            await this.devolver('oido');
            this.tweens.add({ targets: camp, alpha: 0, duration: 400, onComplete: function () { camp.destroy(); } });
            await U.esperar(this, 400);
        },

        /** Verificación del documento: afinar a Sensi girando la perilla hasta que su tono suene igual que la campana. */
        afinar: async function (camp) {
            var scene = this, m = this.m(), PR = m.perilla;
            var ref = [262, 330, 392, 523, 659, 784][Math.floor(Math.random() * 6)];
            var fmin = 200, fmax = 1000, rango = 300;
            this.afina = { ref: ref, fmin: fmin, fmax: fmax, rango: rango };
            var panel = this.add.container(m.w * 0.77, m.h * 0.5).setDepth(35);
            var R = Math.min(m.h * 0.12, m.w * 0.08);
            var fondo = this.add.graphics();
            fondo.fillStyle(0x0b1a2a, 0.95); fondo.fillRoundedRect(-R * 1.7, -R * 1.9, R * 3.4, R * 3.8, 18);
            fondo.lineStyle(3, 0x66d9e8, 1); fondo.strokeRoundedRect(-R * 1.7, -R * 1.9, R * 3.4, R * 3.8, 18);
            panel.add(fondo);
            var tit = this.add.text(0, -R * 1.62, 'Afina a Sensi', { fontFamily: 'Fredoka, Arial', fontStyle: 'bold', fontSize: Math.round(R * 0.28) + 'px', color: '#66d9e8' }).setOrigin(0.5);
            panel.add(tit);
            var dial = this.add.graphics(); var perilla = this.add.graphics(); var leds = this.add.graphics();
            panel.add([dial, perilla, leds]);
            panel.setScale(0.3); panel.alpha = 0;
            await U.tween(this, { targets: panel, scale: 1, alpha: 1, duration: 450, ease: 'Back.easeOut' });
            var est = { ang: 0, arr: false, ultAng: 0, dentro: 0, ok: false };
            var ac = audio(), osc = null, gain = null;
            if (ac) { osc = ac.createOscillator(); gain = ac.createGain(); osc.type = 'sine'; gain.gain.value = 0.0001; osc.connect(gain).connect(ac.destination); osc.start(); }
            var freq = function () { return fmin * Math.pow(fmax / fmin, est.ang / rango); };
            var pintar = function () {
                dial.clear(); perilla.clear(); leds.clear();
                for (var k = 0; k <= 12; k++) { var a = (-210 + k * rango / 12) * Math.PI / 180; dial.lineStyle(3, 0x66d9e8, 0.7); dial.lineBetween(Math.cos(a) * R * 1.05, Math.sin(a) * R * 1.05, Math.cos(a) * R * 1.25, Math.sin(a) * R * 1.25); }
                perilla.fillStyle(0x000000, 0.35); perilla.fillCircle(3, 5, R); perilla.fillStyle(0xadb5bd, 1); perilla.fillCircle(0, 0, R); perilla.fillStyle(0x6c757d, 1); perilla.fillCircle(0, 0, R * 0.8);
                var aa = (-210 + est.ang) * Math.PI / 180;
                perilla.lineStyle(R * 0.14, 0xffd43b, 1); perilla.lineBetween(Math.cos(aa) * R * 0.2, Math.sin(aa) * R * 0.2, Math.cos(aa) * R * 0.78, Math.sin(aa) * R * 0.78);
                var cerca = Math.max(0, 1 - Math.abs(Math.log(freq() / ref)) / 0.5);
                for (var i = 0; i < 5; i++) { leds.fillStyle(cerca > (i + 0.5) / 5 ? [0xff6b6b, 0xff922b, 0xffd43b, 0x94d82d, 0x51cf66][i] : 0x343a40, 1); leds.fillCircle((i - 2) * R * 0.42, R * 1.55, R * 0.13); }
            };
            pintar();
            await this.ctx.decir({ voz: 'zoe', texto: 'Escucha la nota de la campana y gira la perilla hasta que Sensi suene igual.' });
            var referencia = function () { campanita(ref); scene.tanerCampana(camp); };
            referencia();
            var rep = this.time.addEvent({ delay: 4000, loop: true, callback: referencia });
            await new Promise(function (resolver) {
                var pista = U.crearPista(scene, 11000, function (cancelado) {
                    return scene.ctx.mano({ punto: { x: panel.x + R * 0.7, y: panel.y }, holdMs: 300, cancelado: cancelado, arrastre: { dx: -R * 0.5, dy: -R * 0.9, durMs: 1200 } });
                });
                pista.reiniciar();
                var abajo = function (p) {
                    if (Phaser.Math.Distance.Between(p.x, p.y, panel.x, panel.y) > R * 1.5) return;
                    est.arr = true; est.ultAng = Math.atan2(p.y - panel.y, p.x - panel.x);
                    pista.reiniciar(); scene.ctx.quitarMano(); U.sfx('pop');
                    if (gain) gain.gain.setTargetAtTime(0.07, ac.currentTime, 0.02);
                };
                var mover = function (p) {
                    if (!est.arr || !p.isDown) return;
                    var a = Math.atan2(p.y - panel.y, p.x - panel.x), da = a - est.ultAng;
                    while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
                    est.ultAng = a;
                    est.ang = Phaser.Math.Clamp(est.ang + da * 180 / Math.PI, 0, rango);
                    if (osc) osc.frequency.setTargetAtTime(freq(), ac.currentTime, 0.015);
                    pintar();
                };
                var arriba = function () { est.arr = false; if (gain) gain.gain.setTargetAtTime(0.0001, ac.currentTime, 0.05); };
                scene.input.on('pointerdown', abajo); scene.input.on('pointermove', mover); scene.input.on('pointerup', arriba);
                var ev = scene.time.addEvent({
                    delay: 100, loop: true, callback: function () {
                        var cerca = Math.abs(Math.log(freq() / ref)) < 0.045;
                        est.dentro = cerca && !est.arr ? est.dentro + 100 : 0;
                        if (est.dentro >= 600) { ev.remove(); scene.input.off('pointerdown', abajo); scene.input.off('pointermove', mover); scene.input.off('pointerup', arriba); pista.parar(); resolver(); }
                    }
                });
            });
            rep.remove();
            if (gain) gain.gain.setTargetAtTime(0.0001, ac.currentTime, 0.05);
            if (osc) osc.stop(ac.currentTime + 0.3);
            U.sfx('dingDingYay');
            campanita(ref, 1);
            U.estallido(this, panel.x, panel.y, { n: 16, dist: 120, tex: 'nota' });
            await U.esperar(this, 1400);
            await U.tween(this, { targets: panel, scale: 0.3, alpha: 0, duration: 300 });
            panel.destroy();
            void PR;
        },

        mezclarCartuchos: function () {
            var scene = this, orden = U.mezclar(ORDEN.slice());
            orden.forEach(function (id, i) { var c = scene.cart[id]; c.casa = { x: scene.rackX(i), y: scene.m().rackY }; if (!c.puesta) c.setPosition(c.casa.x, c.casa.y); });
        },

        /* ── Ronda 2: los estímulos llegan a Sensi ─────────────── */

        rondaEstimulos: async function () {
            var scene = this, m = this.m();
            this.modo = 'estimulos';
            this.mezclarCartuchos();
            await this.ctx.decir({ voz: 'zeus', texto: '¡Llegan más estímulos al taller! Instala en Sensi la pieza que percibe cada uno.' });
            var variantes = { oido: ['tambor', 'pandereta', 'maraca'], nariz: ['flor'], lengua: ['helado'], ojo: ['sol'], mano: ['osito'] };
            var orden = U.mezclar(ORDEN.map(function (sn) { var v = variantes[sn]; return v[Math.floor(Math.random() * v.length)]; }));
            var frases = ['¡Instalado!', '¡Muy bien!', '¡Otro sentido!', '¡Excelente!', '¡Sensi ya siente todo!'];
            for (var i = 0; i < orden.length; i++) {
                var id = orden[i];
                var est = this.crearEstimulo(id);
                est.alpha = 0; est.y -= 50;
                await U.tween(this, { targets: est, alpha: 1, y: m.plat.y, duration: 450, ease: 'Back.easeOut' });
                this.pregunta(true);
                var senal = this.time.addEvent({ delay: 2200, loop: true, callback: (function (e) { return function () { if (e.active) e.senal(); }; })(est) });
                est.senal();
                var ok = false;
                while (!ok) {
                    var pieza = await this.arrastrarPieza(SENTIDO[id]);
                    if (pieza === SENTIDO[id]) { ok = true; break; }
                    await Promise.all([this.rechazar(pieza), this.ctx.decir({ voz: 'zeus', texto: '¡Ups! ' + POR_QUE[id] })]);
                }
                senal.remove();
                this.pregunta(false);
                await this.instalar(SENTIDO[id]);
                await this.cart[SENTIDO[id]].org.reaccion('acierto');
                est.senal();
                this.ctx.decir({ voz: 'zoe', texto: frases[i] + ' ' + POR_QUE[id] }, { estado: 'acierto' });
                await U.esperar(this, 1000);
                await this.devolver(SENTIDO[id]);
                this.desvanecer(est);
                await U.esperar(this, 350);
            }
            void scene;
        },

        /* ── Ronda 3: escucha sin mirar ────────────────────────── */

        rondaEscucha: async function () {
            var scene = this, m = this.m(), P = m.plat;
            this.modo = 'escucha';
            await this.instalar('oido');
            // Caja misteriosa con cortina sobre la plataforma.
            var caja = { x: P.x, y: P.y, w: P.tam * 1.5, h: P.tam * 1.3 };
            // El marco oscuro va DETRÁS del instrumento (depth 14); si no, lo tapaba al abrirse la cortina.
            var marco = this.add.graphics().setDepth(14);
            marco.fillStyle(0x23303c, 1); marco.fillRoundedRect(caja.x - caja.w / 2 - 8, caja.y - caja.h / 2 - 8, caja.w + 16, caja.h + 16, 10);
            var cortina = this.add.graphics().setDepth(16);
            var abrir = { k: 0 };
            var pintar = function () {
                cortina.clear();
                var mitad = (caja.w / 2) * (1 - abrir.k);
                for (var lado = -1; lado <= 1; lado += 2) for (var i = 0; i < 6; i++) {
                    var ancho = mitad / 6;
                    var x0 = lado < 0 ? caja.x - caja.w / 2 + i * ancho : caja.x + caja.w / 2 - (i + 1) * ancho;
                    cortina.fillStyle(i % 2 ? 0x9c1f1f : 0xc92a2a, 1); cortina.fillRect(x0, caja.y - caja.h / 2, ancho + 1, caja.h);
                }
            };
            pintar();
            var opciones = ['campana', 'tambor', 'maracas', 'pandereta'];
            var sonido = { campana: 'campana', tambor: 'tambor', maracas: 'maracas', pandereta: 'pandereta' };
            var tex = { campana: 'campana', tambor: 'tambor', maracas: 'maraca', pandereta: 'pandereta' };
            var orden = U.mezclar(opciones).slice(0, 3);
            await this.ctx.decir({ voz: 'zoe', texto: 'Ahora Sensi escucha sin mirar. ¿Qué instrumento suena detrás de la cortina?' });
            for (var r = 0; r < 3; r++) {
                var objetivo = orden[r];
                var cartas = U.mezclar([objetivo].concat(U.mezclar(opciones.filter(function (o) { return o !== objetivo; })).slice(0, 2)));
                var tam = Math.max(64, Math.min(m.w * 0.11, 108));
                var cont = cartas.map(function (id, i) {
                    var x = m.w * 0.5 + (i - 1) * tam * 1.45 + m.w * 0.17, y = m.h * 0.22;
                    var k = scene.add.container(x, y).setDepth(18);
                    var g = scene.add.graphics();
                    g.fillStyle(0xf8f9fa, 1); g.fillRoundedRect(-tam / 2, -tam / 2, tam, tam, 14);
                    g.lineStyle(4, 0x66d9e8, 1); g.strokeRoundedRect(-tam / 2, -tam / 2, tam, tam, 14);
                    k.add([g, scene.add.image(0, 0, A().textura(scene, tex[id], 160)).setDisplaySize(tam * 0.78, tam * 0.78)]);
                    k.id = id; k.tam = tam; k.alpha = 0;
                    scene.tweens.add({ targets: k, alpha: 1, duration: 300, delay: i * 100 });
                    return k;
                });
                var oculto = this.add.image(caja.x, caja.y, A().textura(this, tex[objetivo], 200)).setDisplaySize(caja.h * 0.7, caja.h * 0.7).setDepth(15);
                var tocar = function () {
                    if (Sfx()) Sfx().reproducir(sonido[objetivo], { breve: false, vol: 0.9 });
                    scene.ondaDesde(caja.x, caja.y, 0x66d9e8);
                    scene.cart.oido.org.reaccion('toca');
                    scene.tweens.add({ targets: cortina, x: { from: -3, to: 3 }, duration: 70, yoyo: true, repeat: 3, onComplete: function () { cortina.x = 0; } });
                };
                await U.esperar(this, 500);
                tocar();
                var rep = this.time.addEvent({ delay: 4200, loop: true, callback: tocar });
                await new Promise(function (resolver) {
                    var ocupado = false;
                    var pista = U.crearPista(scene, 9000, function (cancelado) {
                        var k = cont.find(function (kk) { return kk.id === objetivo; });
                        return scene.ctx.mano({ punto: { x: k.x, y: k.y }, holdMs: 400, cancelado: cancelado });
                    });
                    pista.reiniciar();
                    var toque = function (p) {
                        if (ocupado) return;
                        var k = cont.find(function (kk) { return Math.abs(p.x - kk.x) < kk.tam / 2 && Math.abs(p.y - kk.y) < kk.tam / 2; });
                        if (!k) return;
                        pista.reiniciar(); scene.ctx.quitarMano();
                        if (k.id === objetivo) { scene.input.off('pointerdown', toque); pista.parar(); resolver(); return; }
                        ocupado = true;
                        scene.tweens.add({ targets: k, angle: { from: -8, to: 8 }, duration: 80, yoyo: true, repeat: 2, onComplete: function () { k.angle = 0; } });
                        if (Sfx()) Sfx().reproducir(sonido[k.id], { breve: true, vol: 0.8 });
                        scene.ctx.decir({ voz: 'zeus', texto: { campana: 'Así suena la campana', tambor: 'Así suena el tambor', maracas: 'Así suenan las maracas', pandereta: 'Así suena la pandereta' }[k.id] + '. Escucha otra vez lo que hay detrás de la cortina.' });
                        scene.time.delayedCall(1800, function () { tocar(); ocupado = false; });
                    };
                    scene.input.on('pointerdown', toque);
                });
                rep.remove();
                U.sfx('magia');
                await U.tween(this, { targets: abrir, k: 1, duration: 700, ease: 'Sine.easeOut', onUpdate: pintar });
                if (Sfx()) Sfx().reproducir(sonido[objetivo], { breve: true });
                U.estallido(this, caja.x, caja.y, { n: 14, dist: 120 });
                await this.cart.oido.org.reaccion('acierto');
                var frases = ['¡Sí! El oído lo reconoció sin mirar.', '¡Muy bien! Escuchamos con el oído.', '¡Qué oído tan fino!'];
                await this.ctx.decir({ voz: 'zoe', texto: frases[r] }, { estado: 'acierto' });
                cont.forEach(function (k) { k.destroy(); });
                oculto.destroy();
                abrir.k = 0; pintar();
            }
            this.tweens.add({ targets: cortina, alpha: 0, duration: 400, onComplete: function () { cortina.destroy(); } });
            this.tweens.add({ targets: marco, alpha: 0, duration: 400, onComplete: function () { marco.destroy(); } });
            await this.devolver('oido');
        },

        /* ── Ronda 4: ¿dónde suena? ────────────────────────────── */

        rondaBuscar: async function () {
            var scene = this, m = this.m();
            this.modo = 'buscar';
            await this.instalar('oido');
            var Rb = Math.max(52, Math.min(m.w, m.h) * 0.09);
            var xMin = m.w * 0.3, xMax = m.w - 190, yMin = 130, yMax = m.h * 0.72;
            var pts = [];
            this.nBuscar = 3 + Math.floor(Math.random() * 3);
            var nombres = ['', '', '', 'tres', 'cuatro', 'cinco'];
            for (var i = 0; i < 300 && pts.length < this.nBuscar; i++) {
                var q = { x: U.rnd(xMin, xMax), y: U.rnd(yMin, yMax) };
                if (pts.every(function (o) { return Phaser.Math.Distance.Between(o.x, o.y, q.x, q.y) > m.w * 0.16; })) pts.push(q);
            }
            this.campanasB = pts.map(function (q) {
                var c = scene.add.container(q.x, q.y).setDepth(8);
                var img = scene.add.image(0, 0, A().textura(scene, 'campana', 200)).setDisplaySize(m.h * 0.12, m.h * 0.12).setAlpha(0);
                c.add(img);
                c.img = img; c.hecha = false; c.oye = 0; c.R = Rb;
                return c;
            });
            // Antena de Sensi (el cursor): el dibujo del diseñador, con la bola como punto de escucha.
            this.mic = this.add.container(U.rnd(m.w * 0.4, m.w * 0.75), U.rnd(yMin + 40, yMax - 40)).setDepth(19);
            var asc = m.k * 0.42 / TEX;
            var brillo = this.add.circle(0, 0, 40 * m.k, 0xffd43b, 0).setBlendMode(Phaser.BlendModes.ADD);
            var ant = this.add.image(0, (442 - 113) * m.k * 0.42, 'dis_antena').setOrigin(206 / 413.31, 442 / 500).setScale(asc);
            this.mic.add([brillo, ant]);
            this.mic.brillo = brillo; this.mic.ant = ant;
            this.mic.R = Rb;
            this.mic.setAlpha(0);
            this.tweens.add({ targets: this.mic, alpha: 1, duration: 400 });
            this.medidor = this.add.graphics().setDepth(19);
            this.hallazgos = 0;
            this.proxTic = 0;
            this.buscando = false;
            await this.ctx.decir({ voz: 'zoe', texto: '¡Hay ' + nombres[this.nBuscar] + ' campanas escondidas en el taller! Mueve la antena de Sensi y escucha: suena más fuerte cuando estás cerca.' });
            var cv = function (p) { scene.mic.setPosition(Phaser.Math.Clamp(p.x, 40, m.w - 40), Phaser.Math.Clamp(p.y, 120, m.h * 0.78)); };
            var abajo = function (p) { scene.pista.reiniciar(); scene.ctx.quitarMano(); cv(p); };
            var mover = function (p) { if (p.isDown) { scene.pista.reiniciar(); cv(p); } };
            this.input.on('pointerdown', abajo);
            this.input.on('pointermove', mover);
            this.pista = U.crearPista(this, 9000, function (cancelado) {
                var b = scene.campanasB.find(function (k) { return !k.hecha; });
                if (!b) return Promise.resolve();
                return scene.ctx.mano({ punto: { x: scene.mic.x, y: scene.mic.y }, holdMs: 250, cancelado: cancelado, arrastre: { dx: b.x - scene.mic.x, dy: b.y - scene.mic.y, durMs: 1300 } });
            });
            this.pista.reiniciar();
            this.buscando = true;
            await new Promise(function (r) { scene.finBuscar = r; });
            this.buscando = false;
            this.input.off('pointerdown', abajo);
            this.input.off('pointermove', mover);
            this.pista.parar();
            this.ctx.quitarMano();
            this.medidor.destroy();
            this.tweens.add({ targets: this.mic, alpha: 0, duration: 400, onComplete: function () { scene.mic.destroy(); } });
            this.campanasB.forEach(function (k) { scene.desvanecer(k); });
            await this.devolver('oido');
            this.modo = '';
        },

        oirBuscar: function (time, dt) {
            var scene = this, m = this.m();
            var restantes = this.campanasB.filter(function (k) { return !k.hecha; });
            var mic = this.mic;
            if (mic.ant) {
                var mueve = Phaser.Math.Clamp(((mic.px === undefined ? mic.x : mic.x - mic.px)) * 0.8, -14, 14);
                mic.px = mic.x;
                mic.ant.angle += (mueve - mic.ant.angle) * Math.min(1, dt * 10);
            }
            if (!restantes.length) return;
            var cerca = null, dmin = 1e9;
            restantes.forEach(function (k) {
                var d = Phaser.Math.Distance.Between(k.x, k.y, scene.mic.x, scene.mic.y);
                if (d < dmin) { dmin = d; cerca = k; }
                var dentro = d < scene.mic.R * 0.9;
                k.oye = Math.max(0, Math.min(1, k.oye + (dentro ? dt / 1.0 : -dt * 1.2)));
                k.img.setAlpha(k.oye * 0.9);
                if (k.oye >= 1) scene.hallar(k);
            });
            var alcance = m.w * 0.55;
            var fuerza = Math.max(0, 1 - dmin / alcance);
            if (mic.brillo) { mic.brillo.fillAlpha += (fuerza * (0.35 + 0.15 * Math.sin(time / 160)) - mic.brillo.fillAlpha) * Math.min(1, dt * 8); mic.brillo.setScale(1 + fuerza * 0.5 * Math.abs(Math.sin(time / 300))); }
            if (time > this.proxTic && cerca) {
                this.proxTic = time + 1500 - fuerza * 1000;
                var S = Sfx();
                if (S) S.reproducir('campana', { breve: true, vol: 0.12 + fuerza * 0.88, pan: Phaser.Math.Clamp((cerca.x - this.mic.x) / (m.w * 0.5), -1, 1) });
                this.ondaDesde(this.mic.x, this.mic.y, 0xffd43b);
            }
            var g = this.medidor;
            g.clear();
            var bx = 200, by = 150;
            for (var i = 0; i < 5; i++) {
                var on = fuerza * 5 > i + 0.2;
                g.fillStyle(on ? [0x51cf66, 0x94d82d, 0xfcc419, 0xff922b, 0xff6b6b][i] : 0x343a40, 1);
                g.fillRoundedRect(bx + i * 22, by - (i + 1) * 9, 16, (i + 1) * 9, 3);
            }
        },

        hallar: async function (k) {
            if (k.hecha) return;
            k.hecha = true;
            this.hallazgos += 1;
            var S = Sfx();
            if (S) S.reproducir('campana', { breve: true });
            U.sfx('recompensa');
            this.tweens.add({ targets: k.img, alpha: 1, scale: 1.25, duration: 250, yoyo: true });
            this.tweens.add({ targets: k, angle: { from: -16, to: 16 }, duration: 110, yoyo: true, repeat: 4 });
            var p = this.m().P.oido;
            U.notas(this, k.x, k.y - 20, 4, { x: p.x, y: p.y });
            this.cart.oido.org.reaccion('acierto');
            if (this.hallazgos === 2) this.ctx.decir({ voz: 'zoe', texto: '¡Muy bien! Los oídos escuchan dónde suena la campana.' }, { estado: 'acierto' });
            if (this.hallazgos >= this.nBuscar && this.finBuscar) {
                var fin = this.finBuscar;
                this.finBuscar = null;
                await this.ctx.decir({ voz: 'zeus', texto: '¡Las encontraste todas! Los oídos nos ayudan a saber de dónde viene el sonido.' }, { estado: 'acierto' });
                fin();
            }
        },

        /* ── API ───────────────────────────────────────────────── */

        demo: async function () {
            await this.esperarArte();
            var scene = this, m = this.m(), ctx = this.ctx;
            var t = ctx.textos || {};
            this.modo = 'demo';
            var d = B.tambor(this, m.plat.x, m.plat.y, m.plat.tam * 0.9);
            d.cont.alpha = 0;
            this.tweens.add({ targets: d.cont, alpha: 1, duration: 500 });
            this.pregunta(true);
            var limpiar = function () { scene.pregunta(false); scene.tweens.add({ targets: d.cont, alpha: 0, duration: 350, onComplete: function () { d.cont.destroy(); } }); ctx.quitarMano(); scene.modo = ''; };
            await ctx.decir({ voz: 'zoe', texto: t.demostracion || '¡Mira cómo se juega!' }, { minMs: 2200 });
            if (!ctx.vivo() || !ctx.enDemo()) return limpiar();
            await ctx.mano({ punto: { x: d.cont.x, y: d.cont.y }, holdMs: 600, onPresionar: function () { d.sonar(); } });
            await U.esperar(this, 300);
            if (!ctx.vivo() || !ctx.enDemo()) return limpiar();
            var c = this.cart.oido;
            await ctx.mano({
                punto: { x: c.x, y: c.y }, holdMs: 300,
                arrastre: { dx: m.diana.x - c.x, dy: m.diana.y - c.y, durMs: 1100, soltarEnDestino: true },
                onDuranteArrastre: function () { scene.tweens.add({ targets: c, x: m.diana.x, y: m.diana.y, duration: 1100, ease: 'Sine.easeInOut' }); }
            });
            if (!ctx.vivo()) return limpiar();
            await this.instalar('oido');
            this.pregunta(false);
            d.sonar();
            await c.org.reaccion('acierto');
            await ctx.decir({ voz: 'zoe', texto: t.demostracionAcierto || '¡Así se hace!' }, { estado: 'acierto', minMs: 1600 });
            await ctx.decir({ voz: 'zoe', texto: t.demostracionFin || '¡Ahora te toca a ti!' }, { minMs: 1200 });
            await this.devolver('oido');
            limpiar();
            await U.esperar(this, 400);
        },

        jugar: async function () {
            await this.esperarArte();
            await this.rondaCampana();
            if (!this.ctx.vivo()) return;
            if (this.ganarNivel) await this.ganarNivel(0);
            // Las tres rondas siguientes salen en un orden distinto cada partida.
            var resto = U.mezclar(['rondaEstimulos', 'rondaEscucha', 'rondaBuscar']);
            for (var q = 0; q < resto.length; q++) {
                await this[resto[q]]();
                if (!this.ctx.vivo()) return;
                if (this.ganarNivel) await this.ganarNivel(q + 1);
            }
        },

        /** Final: Sensi recibe los cinco sentidos, se enciende, baila y su señal llega al cerebro. */
        fiestaFinal: async function () {
            var scene = this, m = this.m();
            this.modo = 'final';
            this.ctx.decir({ voz: 'zoe', texto: '¡Sensi despierta! Mira cómo las señales viajan desde cada sentido hasta su cerebro.' });
            for (var i = 0; i < ORDEN.length; i++) {
                if (!this.cart[ORDEN[i]].puesta) { await this.instalar(ORDEN[i]); }
                this.cart[ORDEN[i]].org.reaccion('acierto');
                await U.esperar(this, 250);
            }
            await U.esperar(this, 500);
            var cer = this.add.ellipse(m.cx, m.pr(206, -10).y, m.SH * 0.22, m.SH * 0.11, 0xf783ac, 0.4).setStrokeStyle(3, 0xfaa2c1).setDepth(11);
            var lista = [{ id: 'campana', organo: 'oido' }, { id: 'flor', organo: 'nariz' }, { id: 'helado', organo: 'lengua' }, { id: 'sol', organo: 'ojo' }];
            var x0 = m.w * 0.12, paso = (m.w * 0.78 - x0) / 3;
            for (var j = 0; j < lista.length; j++) {
                var it = lista[j], p = m.P[it.organo];
                var ico = this.add.container(x0 + j * paso, m.h * 0.16).setDepth(32);
                ico.add([this.add.circle(0, 0, 34, 0x1b2a4a).setStrokeStyle(3, COLOR[it.organo]), this.add.image(0, 0, A().textura(this, it.id, 128)).setDisplaySize(54, 54)]);
                ico.setScale(0.1);
                await U.tween(this, { targets: ico, scale: 1, duration: 350, ease: 'Back.easeOut' });
                var chispa = this.add.circle(ico.x, ico.y, 10, COLOR[it.organo]).setDepth(33).setBlendMode(Phaser.BlendModes.ADD);
                await U.tween(this, { targets: chispa, x: p.x, y: p.y, duration: 650, ease: 'Sine.easeIn' });
                U.sfx('chispas');
                await U.tween(this, { targets: chispa, x: cer.x, y: cer.y, duration: 650, ease: 'Sine.easeOut' });
                chispa.destroy();
                this.tweens.add({ targets: cer, scale: { from: 1.3, to: 1 }, alpha: { from: 1, to: 0.7 }, duration: 400 });
            }
            cer.setFillStyle(0xf783ac, 0.95);
            U.estallido(this, cer.x, cer.y, { n: 20, dist: 140, depth: 88 });
            U.confeti(this, 100);
            // Sensi baila.
            this.tweens.add({ targets: this.sensi, y: this.sensi.y - 26, angle: { from: 0, to: 4 }, duration: 300, yoyo: true, repeat: 7, ease: 'Sine.easeInOut', onComplete: function () { scene.sensi.angle = 0; } });
            var tt = L().titulo(this, '¡Ingeniero de Conexiones Sensoriales!', { y: m.h - 46, x: (m.w - 140) / 2, ancho: m.w - 190 });
            U.sfx('celebracion');
            await U.esperar(this, 3200);
            void tt; void scene;
        },

        update: function (time, delta) {
            var scene = this, dt = Math.min(delta || 16, 50) / 1000, m = this.m(), s = time / 1000;
            if (this.modo === 'buscar' && this.buscando && this.mic && this.mic.active && this.campanasB) this.oirBuscar(time, dt);
            ORDEN.forEach(function (id) {
                var c = scene.cart[id];
                if (!c || !c.org) return;
                c.org.actualizar(time);
                // Brillo del cartucho al acercarse el dedo o mientras se arrastra.
                var p = scene.input.activePointer, cerca = !c.puesta && Math.abs(p.x - c.x) < c.tam * 0.6 && Math.abs(p.y - c.y) < c.tam * 0.6;
                c.luz.fillAlpha += ((cerca ? 0.28 : (c.puesta ? 0.06 : 0)) - c.luz.fillAlpha) * Math.min(1, dt * 8);
            });
            var S = this.sensi;
            if (S && S.active) {
                var SH = m.SH;
                // Mirada: la cabeza sigue al dedo, al estímulo o se mueve sola; el torso respira y los brazos se mecen.
                var ptr = this.input.activePointer, objetivo = 0;
                if (ptr.isDown) objetivo = Phaser.Math.Clamp((ptr.x - m.cx) / m.w * 14, -6, 6);
                else if (this.estAct && this.estAct.active) objetivo = Phaser.Math.Clamp((this.estAct.x - m.cx) / m.w * 14, -6, 6);
                else objetivo = Math.sin(s * 0.5) * 2.5;
                S.cabeza.angle += (objetivo - S.cabeza.angle) * Math.min(1, dt * 5);
                S.cabeza.y = S.cabY0 + Math.sin(s * 1.9) * 1.2;
                S.torso.scaleY = S.sc * (1 + Math.sin(s * 1.9) * 0.008);
                S.brazoI.angle = Math.sin(s * 1.3) * 2.5;
                S.brazoD.angle = Math.sin(s * 1.3 + 1.2) * 2.5;
                var tg = S.tomas, tm = S.tomasM;
                // Las piezas instaladas siguen su toma: la cabeza se inclina y respira, el brazo se mece.
                ORDEN.forEach(function (id) {
                    var c = scene.cart[id];
                    if (!c || !c.siguiendo) return;
                    var p = m.P[id], lx = p.x - m.cx, ly = p.y - m.base;
                    if (id !== 'mano') { lx -= S.cabX0; ly -= S.cabY0; }
                    var w = (id === 'mano' ? S.tomasM : S.tomas).getWorldTransformMatrix().transformPoint(lx, ly);
                    c.setPosition(w.x, w.y - c.tam * 0.12 * c.scaleX);
                });
                tg.clear(); tm.clear();
                ORDEN.forEach(function (id) {
                    var p = m.P[id], lx = p.x - m.cx, ly = p.y - m.base;
                    if (id !== 'mano') { lx -= S.cabX0; ly -= S.cabY0; }
                    var libre = !scene.encendidos[id];
                    var pulso = libre ? 0.45 + 0.35 * Math.sin(s * 3 + p.r) : 1;
                    var G = id === 'mano' ? tm : tg, yy = ly;
                    if (!libre) { G.fillStyle(COLOR[id], 0.16 + 0.08 * Math.sin(s * 3)); G.fillCircle(lx, yy, p.r * 1.9); }
                    if (id !== 'oido') { G.fillStyle(0x05090e, 0.55); if (id === 'lengua') G.fillRoundedRect(lx - p.r * 1.3, yy - p.r * 0.5, p.r * 2.6, p.r, 6); else G.fillCircle(lx, yy, p.r * 1.12); }
                    G.lineStyle(3, COLOR[id], pulso);
                    if (id === 'lengua') G.strokeRoundedRect(lx - p.r * 1.3, yy - p.r * 0.5, p.r * 2.6, p.r, 6); else G.strokeCircle(lx, yy, p.r * 1.12);
                    if (libre) { G.lineStyle(1.5, 0xffffff, 0.18); if (id !== 'lengua') G.strokeCircle(lx, yy, p.r * 0.6); }
                });
                // Luces del pecho: barrido de arranque.
                ORDEN.forEach(function (id, i) { if (scene.encendidos[id]) S.luces[id].setAlpha(0.8 + 0.2 * Math.sin(s * 4 + i)); });
            }
            if (this.preg && this.preg.alpha > 0.05) this.preg.y = this.preg.baseY + Math.sin(time / 350) * 6;
            // Fluorescente del taller: parpadeo suave, cono de luz y polvo flotando.
            if (!this.luzG) return;
            var lx0 = m.ox + 640 * m.k, ly0 = m.oy + 46 * m.k;
            var parp = 1 + 0.07 * Math.sin(s * 7.3) * Math.sin(s * 2.1);
            var luzG = this.luzG; luzG.clear();
            luzG.fillStyle(0xeafff2, 0.12 * parp); luzG.fillRoundedRect(m.ox + 455 * m.k, m.oy + 8 * m.k, 370 * m.k, 36 * m.k, 6);
            var bright = (0.07 + this.luzAmb * 0.06 + (this.destelloT && time - this.destelloT < 300 ? 0.08 : 0)) * parp;
            var an = 150 * m.k, an2 = 330 * m.k;
            luzG.fillStyle(0xfff0b8, bright); luzG.fillTriangle(lx0 - an, ly0, lx0 + an, ly0, lx0 + an2, m.base + 20); luzG.fillTriangle(lx0 - an, ly0, lx0 + an2, m.base + 20, lx0 - an2, m.base + 20);
            luzG.fillStyle(0xfff0b8, bright * 0.7); luzG.fillTriangle(lx0 - an * 0.5, ly0, lx0 + an * 0.5, ly0, lx0 + an2 * 0.55, m.base + 20); luzG.fillTriangle(lx0 - an * 0.5, ly0, lx0 + an2 * 0.55, m.base + 20, lx0 - an2 * 0.55, m.base + 20);
            // Luz de ambiente cuando el sol está en la plataforma.
            this.luzAmb += (((this.estAct && this.estAct.active && this.estAct.id === 'sol') ? 1 : 0) - this.luzAmb) * Math.min(1, dt * 2);
            if (this.luzAmb > 0.02) { luzG.fillStyle(0xffe08a, 0.1 * this.luzAmb); luzG.fillRect(0, 0, m.w, m.h); var P = m.plat; luzG.fillStyle(0xffe9a8, 0.12 * this.luzAmb); luzG.fillCircle(P.x, P.y, m.h * 0.45); }
            // Anillo del proyector holográfico y haz de luz bajo el estímulo.
            if (this.estAct && this.estAct.active && this.estAct.alpha > 0.05) {
                var E = this.estAct, ey = m.plat.y + m.plat.tam * 0.6, al = E.alpha * (0.55 + 0.2 * Math.sin(s * 4));
                luzG.lineStyle(4, 0x66d9e8, al); luzG.strokeEllipse(E.x, ey, m.plat.tam * 1.15, m.plat.tam * 0.26); luzG.lineStyle(2, 0x66d9e8, al * 0.6); luzG.strokeEllipse(E.x, ey, m.plat.tam * 0.8, m.plat.tam * 0.18);
                luzG.fillStyle(0x66d9e8, 0.1 * E.alpha); luzG.fillTriangle(E.x - m.plat.tam * 0.55, ey, E.x + m.plat.tam * 0.55, ey, E.x, ey - m.plat.tam * 1.2);
            }
            // Polvo en suspensión dentro del cono de luz.
            var pg = this.polvoG; pg.clear();
            this.polvo.forEach(function (d) {
                d.y += d.v * dt; if (d.y > 1) d.y = 0;
                var yy = ly0 + (m.base - ly0) * d.y, ancho = (yy - ly0) / (m.base - ly0) * 300 * m.k;
                var xx = lx0 + d.x * 2 * ancho + Math.sin(s + d.f) * 8;
                pg.fillStyle(0xfff6d0, 0.18 + 0.25 * Math.abs(Math.sin(s * 1.2 + d.f)));
                pg.fillCircle(xx, yy, d.r);
            });
            // Campana de la plataforma: péndulo amortiguado tras cada golpe.
            this.children.list.forEach(function (o) {
                if (o.type === 'Container' && o.id === 'campana' && o.cuerpo && !U.reducido()) {
                    var tg2 = o.golpe ? (time - o.golpe) / 1000 : 9;
                    var amp = Math.exp(-tg2 * 1.6) * 0.3 + 0.02;
                    o.cuerpo.rotation = Math.sin(time / 260) * amp;
                    o.badajo.rotation = -Math.sin(time / 260 - 0.6) * amp * 1.4;
                }
            });
            // Ondas de sonido.
            this.ondas.clear();
            this.anillos = this.anillos.filter(function (a) {
                var k = (time - a.t0) / 900;
                if (k < 0) return true;
                if (k >= 1) return false;
                scene.ondas.lineStyle(4 * (1 - k), a.color, 1 - k);
                scene.ondas.strokeCircle(a.x, a.y, 30 + k * 90);
                return true;
            });
        },

        estado: function () {
            return { arte: !!this.arteListo, modo: this.modo, hallazgos: this.hallazgos, puestas: ORDEN.filter(function (id) { return this.cart[id] && this.cart[id].puesta; }, this) };
        }
    };

    global.PedniaSensi = B.crearMotor({ id: 'sensi', fondo: '#203a43', extras: true, escena: escena });
})(typeof window !== 'undefined' ? window : this);
