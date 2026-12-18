/**
 * PedniaCielo — «Después de la lluvia» (El objeto de colores en el cielo, 3-4 años).
 *
 * Un valle con casita, árbol y flores. El cielo cambia de verdad mientras el niño lo toca:
 *   1. La lluvia      nubes grises: al tocar cada una cae la lluvia, se forman charcos y brotan flores.
 *   2. El sol         se pasa el dedo por las nubes para llevárselas: el cielo se aclara y sale el sol.
 *   3. El arcoíris    con sol y gotitas aparece lo que tiene muchos colores: se tocan los 7 colores y cada uno
 *                     se pinta en su arco (en cualquier orden: no hay error).
 *   4. El atardecer   se lleva el sol a dormir (el cielo se vuelve naranja, rosa y violeta) y se encienden
 *                     cinco estrellas hasta formar una constelación.
 *   Cierre: noche de fuegos artificiales de colores.
 * Nada se pierde ni se castiga: todo lo que toca el niño responde.
 */
(function (global) {
    'use strict';

    var B = global.PedniaParejaBase;
    var U = B.util;
    var L = function () { return global.PedniaLab; };
    var A = function () { return global.PedniaArte; };
    var C = Phaser.Display.Color;

    var COL7 = [0xe03131, 0xf76707, 0xfcc419, 0x40c057, 0x228be6, 0x4263eb, 0x9c36b5];
    var NOM7 = ['rojo', 'naranja', 'amarillo', 'verde', 'azul', 'añil', 'violeta'];
    var FLORES = ['flor', 'flor_amarilla', 'flor_azul', 'flor_morada', 'flor_roja', 'flor_blanca'];
    var NUBES_FX = [0.2, 0.46, 0.73];
    var NUBES_FY = [0.25, 0.31, 0.22];

    function rg(i) { var x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); }
    function lim(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function suave(t) { t = lim(t, 0, 1); return t * t * (3 - 2 * t); }
    function mez(a, b, t) { var c = C.Interpolate.ColorWithColor(C.ValueToColor(a), C.ValueToColor(b), 100, lim(t, 0, 1) * 100); return C.GetColor(c.r, c.g, c.b); }
    function css(n) { return '#' + ('000000' + n.toString(16)).slice(-6); }

    /* ── Dibujos (Canvas 2D) ───────────────────────────────────── */

    var ART = { w: 1280, h: 720 };
    var CLAVES = ['dia', 'tormenta', 'tarde', 'noche'];
    // El diseño trae un velo «multiply» por escenario (tormenta, atardecer, noche); sobre la tierra se aplica como tinte.
    var TINTE_TIERRA = { dia: 0xffffff, tormenta: 0xd0d4de, tarde: 0xdec4d7, noche: 0xb9bece };
    // Radios (en unidades del dibujo) de las 7 franjas del arcoíris, de afuera hacia adentro; centro en (250, 367.6).
    var ARCO_R = [219.8, 204.6, 190.2, 173.4, 156.8, 140.2, 120.4, 104.2];
    var ARCO_CX = 250, ARCO_CY = 367.6, ARCO_RG = 165;

    function fuente(scene, clave) { return scene.textures.get(clave).getSourceImage(); }

    /** Copia una imagen cargada a un lienzo (para recortarla o retocarla). */
    function lienzo(scene, clave, ancho) {
        var src = fuente(scene, clave), c = document.createElement('canvas');
        c.width = src.width; c.height = src.height;
        c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
        return c;
    }

    /** Recorta al contorno visible (los lienzos del diseño traen mucho margen vacío). `mod(ctx, w, h)` retoca antes de recortar. */
    function recortar(scene, clave, nueva, mod) {
        if (scene.textures.exists(nueva)) return nueva;
        var c = lienzo(scene, clave), w = c.width, h = c.height, x = c.getContext('2d');
        if (mod) mod(x, w, h);
        var d = x.getImageData(0, 0, w, h).data, x0 = w, y0 = h, x1 = 0, y1 = 0;
        for (var yy = 0; yy < h; yy++) for (var xx = 0; xx < w; xx++) if (d[(yy * w + xx) * 4 + 3] > 14) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
        var cw = Math.max(1, x1 - x0 + 1), ch = Math.max(1, y1 - y0 + 1);
        var t = scene.textures.createCanvas(nueva, cw, ch);
        t.getContext().drawImage(c, x0, y0, cw, ch, 0, 0, cw, ch);
        t.refresh();
        return nueva;
    }

    /** Las nubes del diseño son grises (de lluvia): para las nubes de buen tiempo se aclaran a blanco azulado. */
    function blanquear(x, w, h) {
        var id = x.getImageData(0, 0, w, h), d = id.data;
        for (var i = 0; i < d.length; i += 4) {
            var t = lim((d[i] - 140) / 74, 0, 1);
            d[i] = 205 + 50 * t; d[i + 1] = 216 + 39 * t; d[i + 2] = 229 + 26 * t;
        }
        x.putImageData(id, 0, 0);
    }

    function hsl2rgb(h, s, l) {
        var q = l < 0.5 ? l * (1 + s) : l + s - l * s, p2 = 2 * l - q;
        function f(t) { if (t < 0) t += 1; if (t > 1) t -= 1; if (t < 1 / 6) return p2 + (q - p2) * 6 * t; if (t < 0.5) return q; if (t < 2 / 3) return p2 + (q - p2) * (2 / 3 - t) * 6; return p2; }
        return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
    }

    /** Otoño y verano: los verdes del valle se llevan a naranja/dorado o a verde seco; cielo, techo y flores no cambian. */
    function estacion(x, w, h, bioma) {
        var id = x.getImageData(0, 0, w, h), d = id.data;
        for (var i = 0; i < d.length; i += 4) {
            if (d[i + 3] < 8) continue;
            var r = d[i], g = d[i + 1], b = d[i + 2];
            if (g < r || g < b) continue;
            var mn = Math.min(r, b), dl = g - mn;
            if (dl < 12) continue;
            var hh = 60 * (2 + (b - r) / dl);
            if (hh < 74 || hh > 170) continue;
            var l = (g + mn) / 510, sat = l < 0.5 ? dl / (g + mn) : dl / (510 - g - mn);
            var nh = bioma === 'otono' ? 24 + (hh - 100) * 0.3 : 58 + (hh - 100) * 0.28;
            var rgb = hsl2rgb(nh / 360, lim(sat * (bioma === 'otono' ? 1.05 : 0.92), 0, 1), lim(l * (bioma === 'otono' ? 0.97 : 1.05), 0, 1));
            d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2];
        }
        x.putImageData(id, 0, 0);
    }

    function texGlow(scene, clave, color) {
        if (scene.textures.exists(clave)) return clave;
        var t = scene.textures.createCanvas(clave, 256, 256), c = t.getContext();
        var g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
        g.addColorStop(0, color.replace('A', '0.95')); g.addColorStop(0.35, color.replace('A', '0.35')); g.addColorStop(1, color.replace('A', '0'));
        c.fillStyle = g; c.fillRect(0, 0, 256, 256); t.refresh();
        return clave;
    }

    function azar(lista) { return lista[Math.floor(Math.random() * lista.length)]; }
    function barajar(lista) { var o = lista.slice(); for (var i = o.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = o[i]; o[i] = o[j]; o[j] = t; } return o; }

    /* Flores del diseño por temporada (cada partida tiene la suya). */
    var FLORES_B = {
        primavera: ['cl_flor1', 'cl_flor2', 'cl_flor4', 'cl_flor5'],
        otono: ['cl_flor5', 'cl_flor2', 'cl_flor5', 'cl_flor4'],
        verano: ['cl_flor2', 'cl_flor5', 'cl_flor4', 'cl_flor2', 'cl_flor1']
    };

    function texHoja(scene) {
        var clave = 'cl_hoja';
        if (scene.textures.exists(clave)) return clave;
        var t = scene.textures.createCanvas(clave, 40, 40), c = t.getContext();
        c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(4, 36); c.quadraticCurveTo(0, 8, 20, 2); c.quadraticCurveTo(40, 8, 36, 30); c.quadraticCurveTo(22, 40, 4, 36); c.fill();
        c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 2; c.beginPath(); c.moveTo(6, 34); c.lineTo(28, 12); c.stroke();
        t.refresh();
        return clave;
    }

    function texGlobo(scene) {
        var clave = 'cl_globo';
        if (scene.textures.exists(clave)) return clave;
        var t = scene.textures.createCanvas(clave, 160, 220), c = t.getContext();
        c.save(); c.beginPath(); c.ellipse(80, 80, 62, 74, 0, 0, 6.2832); c.clip();
        var cols = ['#ff6b6b', '#ffd43b', '#4dabf7', '#69db7c', '#cc5de8'];
        for (var i = 0; i < 10; i++) { c.fillStyle = cols[i % 5]; c.fillRect(18 + i * 12.5, 0, 12.6, 170); }
        var g = c.createRadialGradient(56, 50, 8, 80, 80, 80); g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0.22)');
        c.fillStyle = g; c.fillRect(0, 0, 160, 170); c.restore();
        c.strokeStyle = '#6b4526'; c.lineWidth = 2; c.beginPath(); c.moveTo(48, 140); c.lineTo(66, 176); c.moveTo(112, 140); c.lineTo(94, 176); c.stroke();
        c.fillStyle = '#a0692f'; c.fillRect(62, 176, 36, 28); c.strokeStyle = '#6b4526'; c.strokeRect(62, 176, 36, 28);
        t.refresh();
        return clave;
    }

    /* ── Sonido ambiente (WebAudio sintetizado): lluvia, viento, trueno, aves, ranas, búho y grillos ── */

    var Amb = {
        ctx: null, n: null, srcs: [],
        c: function () {
            var AC = global.AudioContext || global.webkitAudioContext;
            if (!AC) return null;
            if (!this.ctx) { try { this.ctx = new AC(); } catch (e) { return null; } }
            if (this.ctx.state === 'suspended') this.ctx.resume();
            return this.ctx;
        },
        iniciar: function () {
            var c = this.c(); if (!c || this.n) return;
            var n = this.n = { master: c.createGain() }, self = this;
            n.master.gain.value = 0.9; n.master.connect(c.destination);
            var buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = buf.getChannelData(0);
            for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
            n.buf = buf;
            function capa(tipo, f, q) {
                var s = c.createBufferSource(); s.buffer = buf; s.loop = true;
                var fl = c.createBiquadFilter(); fl.type = tipo; fl.frequency.value = f; fl.Q.value = q;
                var g = c.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(n.master); s.start(); self.srcs.push(s);
                return g;
            }
            n.lluvia = capa('bandpass', 2400, 0.5); n.viento = capa('lowpass', 420, 0.7);
        },
        nivel: function (lluvia, viento) {
            if (!this.ctx || !this.n) return;
            var t = this.ctx.currentTime;
            this.n.lluvia.gain.setTargetAtTime(lluvia * 0.16, t, 0.25); this.n.viento.gain.setTargetAtTime(viento * 0.07, t, 0.4);
        },
        tono: function (f0, f1, dur, tipo, vol, retardo) {
            var c = this.ctx; if (!c || !this.n) return;
            var t = c.currentTime + (retardo || 0), o = c.createOscillator(), g = c.createGain();
            o.type = tipo || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
            g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.05, t + dur * 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
            o.connect(g); g.connect(this.n.master); o.start(t); o.stop(t + dur + 0.05);
        },
        trueno: function () {
            var c = this.ctx; if (!c || !this.n) return;
            var t = c.currentTime, s = c.createBufferSource(); s.buffer = this.n.buf;
            var f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(260, t); f.frequency.exponentialRampToValueAtTime(60, t + 2.2);
            var g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.45, t + 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
            s.connect(f); f.connect(g); g.connect(this.n.master); s.start(t); s.stop(t + 2.5);
        },
        canto: function () { var b = 2400 + Math.random() * 900; for (var i = 0; i < 3; i++) this.tono(b, b * 1.45, 0.09, 'sine', 0.035, i * 0.13); },
        croar: function () { this.tono(150, 105, 0.13, 'square', 0.025, 0); this.tono(160, 110, 0.13, 'square', 0.025, 0.17); },
        ulular: function () { this.tono(400, 310, 0.45, 'sine', 0.06, 0); this.tono(380, 290, 0.55, 'sine', 0.06, 0.6); },
        grillo: function () { for (var i = 0; i < 4; i++) this.tono(4300, 4300, 0.035, 'sine', 0.012, i * 0.07); },
        parar: function () {
            this.srcs.forEach(function (s) { try { s.stop(); } catch (e) { /* ya parada */ } });
            this.srcs = [];
            if (this.n) { try { this.n.master.disconnect(); } catch (e) { /* noop */ } }
            this.n = null;
        }
    };

    /* ── Animalitos (Canvas 2D) ────────────────────────────────── */

    function texBicho(scene, tipo) {
        var clave = 'cl_b_' + tipo;
        if (scene.textures.exists(clave)) return clave;
        var t = scene.textures.createCanvas(clave, 200, 200), c = t.getContext();
        function rad(x, y, r0, r1, a, b) { var g = c.createRadialGradient(x - r1 * 0.25, y - r1 * 0.3, r0, x, y, r1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }
        function elip(x, y, rx, ry, fill, rot) { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, rx, ry, rot || 0, 0, 6.2832); c.fill(); }
        function ojo(x, y, r, iris) { elip(x, y, r, r, '#ffffff'); elip(x + r * 0.1, y + r * 0.1, r * 0.55, r * 0.55, iris || '#1b1b2b'); elip(x - r * 0.1, y - r * 0.15, r * 0.2, r * 0.2, '#ffffff'); }
        c.lineCap = 'round';
        if (tipo === 'caracol') {
            elip(95, 172, 72, 15, rad(95, 172, 4, 72, '#e2f0a8', '#98b650'));
            elip(152, 150, 15, 28, rad(152, 150, 4, 28, '#e2f0a8', '#98b650'));
            c.strokeStyle = '#a9c35f'; c.lineWidth = 5; c.beginPath(); c.moveTo(150, 128); c.lineTo(160, 96); c.moveTo(142, 130); c.lineTo(136, 98); c.stroke();
            elip(160, 94, 7, 7, '#ffffff'); elip(136, 96, 7, 7, '#ffffff'); elip(162, 94, 3.5, 3.5, '#1b1b2b'); elip(138, 96, 3.5, 3.5, '#1b1b2b');
            c.strokeStyle = '#5c7a2a'; c.lineWidth = 3; c.beginPath(); c.arc(156, 156, 8, 0.3, 2.6); c.stroke();
            elip(80, 126, 54, 54, rad(80, 126, 6, 56, '#f9c27a', '#b5651d'));
            c.strokeStyle = '#8a4a14'; c.lineWidth = 5; c.beginPath();
            for (var a = 0; a < 12.5; a += 0.2) { var rr = 3 + a * 3.8; var px = 80 + Math.cos(a) * rr, py = 126 + Math.sin(a) * rr; if (a === 0) c.moveTo(px, py); else c.lineTo(px, py); }
            c.stroke();
        } else if (tipo === 'rana') {
            elip(48, 170, 30, 16, '#3f9a2e'); elip(152, 170, 30, 16, '#3f9a2e');
            elip(100, 138, 60, 48, rad(100, 138, 8, 62, '#9be870', '#3f9a2e'));
            elip(100, 156, 38, 26, '#dcf7ae');
            elip(70, 94, 22, 22, rad(70, 94, 4, 22, '#9be870', '#3f9a2e')); elip(130, 94, 22, 22, rad(130, 94, 4, 22, '#9be870', '#3f9a2e'));
            ojo(70, 90, 15); ojo(130, 90, 15);
            c.strokeStyle = '#1f5a1a'; c.lineWidth = 4; c.beginPath(); c.arc(100, 122, 32, 0.25, 2.9); c.stroke();
            elip(62, 130, 8, 5, 'rgba(255,120,140,0.5)'); elip(138, 130, 8, 5, 'rgba(255,120,140,0.5)');
            elip(70, 186, 20, 8, '#3f9a2e'); elip(130, 186, 20, 8, '#3f9a2e');
        } else if (tipo === 'conejo') {
            elip(150, 166, 15, 15, '#ffffff');
            elip(100, 148, 48, 42, rad(100, 148, 6, 50, '#ffffff', '#d7d9de'));
            elip(80, 44, 13, 40, rad(80, 44, 4, 40, '#ffffff', '#d7d9de'), -0.15); elip(120, 42, 13, 40, rad(120, 42, 4, 40, '#ffffff', '#d7d9de'), 0.15);
            elip(81, 48, 6, 28, '#ffb3c6', -0.15); elip(119, 46, 6, 28, '#ffb3c6', 0.15);
            elip(100, 94, 36, 33, rad(100, 94, 6, 36, '#ffffff', '#d7d9de'));
            elip(86, 90, 5, 6, '#1b1b2b'); elip(114, 90, 5, 6, '#1b1b2b'); elip(85, 88, 1.8, 1.8, '#fff'); elip(113, 88, 1.8, 1.8, '#fff');
            c.fillStyle = '#ff8fab'; c.beginPath(); c.moveTo(94, 102); c.lineTo(106, 102); c.lineTo(100, 109); c.fill();
            c.strokeStyle = '#8a8a99'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(100, 109); c.lineTo(100, 114); c.stroke();
            c.beginPath(); c.arc(95, 114, 5, 0, 2.6, false); c.stroke(); c.beginPath(); c.arc(105, 114, 5, 0.5, Math.PI, false); c.stroke();
            elip(72, 186, 22, 9, '#ececf0'); elip(128, 186, 22, 9, '#ececf0');
        } else if (tipo === 'buho') {
            elip(100, 128, 56, 62, rad(100, 128, 8, 64, '#b6865a', '#5e3d22'));
            c.fillStyle = '#5e3d22'; c.beginPath(); c.moveTo(56, 78); c.lineTo(64, 46); c.lineTo(86, 70); c.fill(); c.beginPath(); c.moveTo(144, 78); c.lineTo(136, 46); c.lineTo(114, 70); c.fill();
            elip(100, 146, 34, 42, '#ebd2ab');
            c.strokeStyle = 'rgba(160,120,80,0.6)'; c.lineWidth = 2.5;
            [[84, 140], [100, 140], [116, 140], [92, 158], [108, 158], [100, 174]].forEach(function (q) { c.beginPath(); c.arc(q[0], q[1], 7, 0.2, 2.9); c.stroke(); });
            elip(48, 132, 17, 42, '#6b4526', 0.2); elip(152, 132, 17, 42, '#6b4526', -0.2);
            elip(78, 92, 24, 24, '#e0a82e'); elip(122, 92, 24, 24, '#e0a82e'); elip(78, 92, 20, 20, '#fff3c4'); elip(122, 92, 20, 20, '#fff3c4');
            elip(80, 94, 10, 10, '#1b1b2b'); elip(120, 94, 10, 10, '#1b1b2b'); elip(77, 90, 3.5, 3.5, '#fff'); elip(117, 90, 3.5, 3.5, '#fff');
            c.fillStyle = '#f4a42b'; c.beginPath(); c.moveTo(92, 104); c.lineTo(108, 104); c.lineTo(100, 122); c.fill();
            elip(82, 188, 12, 5, '#f4a42b'); elip(118, 188, 12, 5, '#f4a42b');
        } else if (tipo === 'pato') {
            elip(36, 128, 18, 12, '#f4b400', -0.5);
            elip(95, 140, 62, 40, rad(95, 140, 6, 62, '#fff08a', '#f0b400'));
            elip(88, 144, 34, 21, '#f0b000');
            c.strokeStyle = 'rgba(150,100,0,0.5)'; c.lineWidth = 2.5;
            [0.3, 0.6, 0.9].forEach(function (k) { c.beginPath(); c.arc(60 + k * 30, 150, 10, 3.3, 5.9); c.stroke(); });
            elip(140, 92, 32, 32, rad(140, 92, 4, 32, '#fff6a8', '#f0b400'));
            elip(172, 100, 20, 9, '#ff922b');
            c.strokeStyle = '#c56b12'; c.lineWidth = 2; c.beginPath(); c.moveTo(154, 100); c.lineTo(190, 100); c.stroke();
            elip(150, 85, 6, 6, '#1b1b2b'); elip(148, 83, 2, 2, '#fff'); elip(138, 106, 8, 5, 'rgba(255,120,140,0.45)');
            elip(80, 184, 15, 5, '#ff922b'); elip(112, 184, 15, 5, '#ff922b');
        } else if (tipo === 'erizo') {
            for (var u = 0; u < 30; u++) {
                var an = Math.PI * 1.02 + u / 29 * Math.PI * 0.98, bx = 100 + Math.cos(an) * 66, by = 150 + Math.sin(an) * 46;
                var tx = 100 + Math.cos(an) * 94, ty = 150 + Math.sin(an) * 70, nx = -Math.sin(an) * 7, ny = Math.cos(an) * 7;
                c.fillStyle = u % 2 ? '#4a3220' : '#6b4526'; c.beginPath(); c.moveTo(bx + nx, by + ny); c.lineTo(tx, ty); c.lineTo(bx - nx, by - ny); c.fill();
            }
            elip(96, 152, 66, 44, rad(96, 152, 6, 66, '#9a6a40', '#5e3d22'));
            elip(150, 156, 34, 26, '#f1d6b0'); elip(182, 158, 7, 7, '#1b1b2b');
            elip(158, 144, 5, 5, '#1b1b2b'); elip(157, 143, 1.8, 1.8, '#fff'); elip(138, 126, 10, 10, '#d9b48a');
            elip(86, 190, 14, 6, '#5e3d22'); elip(122, 190, 14, 6, '#5e3d22');
        } else {   // mariquita
            elip(100, 118, 56, 50, rad(100, 118, 6, 58, '#ff6b6b', '#b01e1e'));
            c.fillStyle = '#1b1b2b'; c.beginPath(); c.arc(100, 78, 26, Math.PI, 0); c.fill();
            c.strokeStyle = '#1b1b2b'; c.lineWidth = 4; c.beginPath(); c.moveTo(100, 76); c.lineTo(100, 166); c.stroke();
            [[72, 108, 9], [128, 108, 9], [76, 140, 8], [124, 140, 8]].forEach(function (q) { elip(q[0], q[1], q[2], q[2], '#1b1b2b'); });
            elip(90, 74, 5, 5, '#fff'); elip(110, 74, 5, 5, '#fff');
        }
        t.refresh();
        return clave;
    }

    /* ── Escena ─────────────────────────────────────────────────── */

    var escena = {
        preload: function () {
            var self = this;
            // Animalitos del proyecto (SVG ya diseñados); conejo y erizo no tienen y siguen dibujados en texBicho.
            ['caracol', 'buho', 'mariquita', 'rana', 'pato', 'conejo'].forEach(function (n) { if (!self.textures.exists('cl_b_' + n)) self.load.svg('cl_b_' + n, 'img/diseno/an_' + n + '.svg', { width: 200, height: 200 }); });
            for (var i = 1; i <= 5; i++) if (!this.textures.exists('cl_mar' + i)) this.load.svg('cl_mar' + i, 'img/mariposa' + i + '.svg', { width: 160, height: 160 });
            CLAVES.forEach(function (n) {
                if (!self.textures.exists('cl_cielo_' + n)) self.load.svg('cl_cielo_' + n, 'img/diseno/cielo_' + n + '.svg', { width: 1280, height: 720 });
                if (!self.textures.exists('cl_tierra_' + n)) self.load.svg('cl_tierra_' + n, 'img/diseno/tierra_' + n + '.svg', { width: 1440, height: 810 });
            });
            [['cl_sol', 'sol', 400], ['cl_sol_apag', 'sol_apagado', 400], ['cl_luna', 'luna', 400], ['cl_nube1', 'nube1', 460], ['cl_nube2', 'nube2', 460], ['cl_nube3', 'nube3', 460],
                ['cl_flor1', 'flor1', 360], ['cl_flor2', 'flor2', 360], ['cl_flor4', 'flor4', 360], ['cl_flor5', 'flor5', 360], ['cl_estrella', 'estrella', 300],
                ['cl_gota', 'gota', 200], ['cl_boton', 'boton', 200], ['cl_frasco', 'frasco', 400], ['cl_arco_src', 'arcoiris', 1000]].forEach(function (a) {
                if (!self.textures.exists(a[0])) self.load.svg(a[0], 'img/diseno/' + a[1] + '.svg', { width: a[2], height: a[2] });
            });
        },

        create: function () {
            var scene = this;
            // Cada partida es distinta: temporada, lado de la casa, variante de cada ronda, nubes y animalitos.
            var Q = {};
            try { var qs = new URLSearchParams(global.location.search); ['bioma', 'lado', 'v1', 'v3', 'v4', 'n'].forEach(function (k) { if (qs.get(k) !== null) Q[k] = qs.get(k); }); } catch (e) { /* sin parámetros */ }
            this.v = {
                bioma: FLORES_B[Q.bioma] ? Q.bioma : azar(['primavera', 'otono', 'verano']),
                lado: Q.lado !== undefined ? +Q.lado : (Math.random() < 0.5 ? 0 : 1),
                v1: Q.v1 || azar(['tocar', 'regar']), v3: Q.v3 || azar(['colores', 'arco']), v4: Q.v4 || azar(['estrellas', 'luciernagas']),
                n: Q.n ? +Q.n : (Math.random() < 0.4 ? 4 : 3), fauna: barajar(['rana', 'caracol', 'pato', 'mariquita']), cameo: Math.random() < 0.65
            };
            this.modo = '';
            this.cond = { storm: 0, tarde: 0, noche: 0 };
            this.obj = { storm: 0, tarde: 0, noche: 0 };
            this.nubes = []; this.flores = []; this.gotas = []; this.ondas = []; this.bandas = [];
            this.estrellasJ = []; this.fuegos = []; this.aves = []; this.maripo = []; this.humos = [];
            this.lineasConst = false; this.finalEncendido = false; this.solA = 0; this.lunaA = 0; this.arcoA = 0; this.lluviaFina = 0; this.luciernagas = 0;
            this.dedo = { x: 0, y: 0, px: 0, py: 0 };
            this.bichos = []; this.slots = []; this.medallas = []; this.viento = 0.2; this.timerCanto = null; this.timerGrillo = null;

            var W = this.scale.width, H = this.scale.height;
            // Recursos del diseño listos (recortes, nubes blancas, temporada).
            this.preparar();
            // Cielos apilados: el día es la base; tormenta, tarde y noche se funden encima. La tierra va por encima de sol, luna y arco.
            this.cielos = {
                dia: this.add.image(0, 0, 'cl_cielo_dia').setDepth(0),
                storm: this.add.image(0, 0, 'cl_cielo_tormenta').setDepth(0.1).setAlpha(0),
                tarde: this.add.image(0, 0, 'cl_cielo_tarde').setDepth(0.2).setAlpha(0),
                noche: this.add.image(0, 0, 'cl_cielo_noche').setDepth(0.3).setAlpha(0)
            };
            this.estrG = this.add.graphics().setDepth(0.5);
            this.solGlow = this.add.image(0, 0, texGlow(this, 'cl_glow_sol', 'rgba(255,236,150,A)')).setBlendMode(Phaser.BlendModes.ADD).setDepth(1).setAlpha(0);
            this.solApag = this.add.image(0, 0, 'cl_sol_apag').setOrigin(0.43, 0.52).setDepth(1.1).setAlpha(0);
            this.solDisco = this.add.image(0, 0, 'cl_sol').setOrigin(0.45, 0.51).setDepth(1.2).setAlpha(0);
            this.luna = this.add.image(0, 0, 'cl_luna').setDepth(0.6).setAlpha(0);
            this.arcoG = this.add.graphics().setDepth(2);
            this.avesG = this.add.graphics().setDepth(3);
            this.tierras = {
                dia: this.add.image(0, 0, this.claveT.dia).setDepth(5),
                storm: this.add.image(0, 0, this.claveT.tormenta).setDepth(5.01).setAlpha(0).setTint(TINTE_TIERRA.tormenta),
                tarde: this.add.image(0, 0, this.claveT.tarde).setDepth(5.02).setAlpha(0).setTint(TINTE_TIERRA.tarde),
                noche: this.add.image(0, 0, this.claveT.noche).setDepth(5.03).setAlpha(0).setTint(TINTE_TIERRA.noche)
            };
            // Ventanas de la casa: de noche se encienden (coordenadas del dibujo).
            this.ventanas = [[965, 303, 22, 34], [911, 343, 20, 32], [864, 350, 20, 22], [884, 280, 22, 26]].map(function (q) {
                var v = scene.add.image(0, 0, texGlow(scene, 'cl_glow_vent', 'rgba(255,208,110,A)')).setBlendMode(Phaser.BlendModes.ADD).setDepth(6).setAlpha(0);
                v.ax = q[0]; v.ay = q[1]; v.aw = q[2] * 2.8; v.ah = q[3] * 2.8;
                return v;
            });
            this.charcosG = this.add.graphics().setDepth(7);
            this.lluviaG = this.add.graphics().setDepth(12);
            this.fxG = this.add.graphics().setDepth(36);
            this.rayosG = this.add.graphics().setDepth(1.5).setBlendMode(Phaser.BlendModes.ADD);
            this.boltG = this.add.graphics().setDepth(13).setAlpha(0);
            this.flash = this.add.rectangle(0, 0, W, H, 0xffffff, 0).setOrigin(0).setDepth(35);
            // Álbum: cuatro huecos en el borde derecho; cada ronda ganada deja su medalla.
            for (var q = 0; q < 4; q++) {
                var sl = this.add.container(0, 0).setDepth(34), sg = this.add.graphics();
                sg.fillStyle(0x10203a, 0.45); sg.fillCircle(0, 0, 28); sg.lineStyle(3, 0xffffff, 0.45); sg.strokeCircle(0, 0, 28);
                sl.add(sg); sl.lleno = false; this.slots.push(sl);
            }
            Amb.iniciar();
            this.input.on('pointerdown', function (p) { var b = scene.bichoEn(p.x, p.y); if (b) { scene.reaccionBicho(b); return; } var g = scene.globoEn(p.x, p.y); if (g) scene.reaccionGlobo(g); });
            this.events.once('shutdown', function () { Amb.parar(); });
            this.events.once('destroy', function () { Amb.parar(); });
            this.fondoCapa = this.add.container(0, 0).setDepth(8);   // flores
            this.ubicar();
            this.humoT = 0;
            this.scale.on('resize', function () { scene.ubicar(); });
        },

        m: function () {
            var w = this.scale.width, h = this.scale.height;
            return { w: w, h: h, hor: h * 0.68, suelo0: h * 0.8, suelo1: h * 0.97, sol: { x: w * (this.v && this.v.lado ? 0.7 : 0.3), y: h * 0.2 }, discoD: Math.min(h * 0.2, w * 0.13) };
        },

        /** Dónde cae un punto del dibujo (1280×720) en pantalla; el valle se refleja si la casa va a la izquierda. */
        pa: function (ax, ay) {
            var m = this.m(), k = Math.max(m.w / ART.w, m.h / ART.h);
            return { x: m.w / 2 + ((this.v.lado ? ART.w - ax : ax) - ART.w / 2) * k, y: m.h / 2 + (ay - ART.h / 2) * k, k: k };
        },

        /** Recortes, nubes blancas y temporada del valle: se preparan una vez por partida. */
        preparar: function () {
            var scene = this, bioma = this.v.bioma;
            this.claveT = {};
            CLAVES.forEach(function (n) {
                var base = 'cl_tierra_' + n;
                if (bioma === 'primavera') { scene.claveT[n] = base; return; }
                var ck = base + '_' + bioma;
                if (!scene.textures.exists(ck)) {
                    var c = lienzo(scene, base);
                    estacion(c.getContext('2d'), c.width, c.height, bioma);
                    scene.textures.addCanvas(ck, c);
                }
                scene.claveT[n] = ck;
            });
            for (var i = 1; i <= 3; i++) { recortar(this, 'cl_nube' + i, 'cl_nubeg' + i); recortar(this, 'cl_nube' + i, 'cl_nubeb' + i, blanquear); }
            [1, 2, 4, 5].forEach(function (i) { recortar(scene, 'cl_flor' + i, 'cl_florc' + i); });
            recortar(this, 'cl_gota', 'cl_gotac'); recortar(this, 'cl_estrella', 'cl_estrellac'); recortar(this, 'cl_frasco', 'cl_frascoc');
            recortar(this, 'cl_sol', 'cl_solc'); recortar(this, 'cl_arco_src', 'cl_arcoc');
            if (!this.textures.exists('cl_arco')) {
                this.arcoLienzo = this.textures.createCanvas('cl_arco', 1000, 1000);
            } else this.arcoLienzo = this.textures.get('cl_arco');
            this.arcoClave = '';
        },

        /** Reencaja capas estáticas cuando cambia el tamaño. */
        ubicar: function () {
            var scene2 = this, m = this.m(), w = m.w, h = m.h, k = Math.max(w / ART.w, h / ART.h);
            var poner = function (img) { img.setPosition(w / 2, h / 2).setDisplaySize(ART.w * k, ART.h * k).setFlipX(!!scene2.v.lado); };
            Object.keys(this.cielos).forEach(function (n) { poner(this.cielos[n]); }, this);
            Object.keys(this.tierras).forEach(function (n) { poner(this.tierras[n]); }, this);
            this.ventanas.forEach(function (v) { var p = scene2.pa(v.ax, v.ay); v.setPosition(p.x, p.y).setDisplaySize(v.aw * k, v.ah * k); });
            var gd = m.discoD;
            this.solGlow.setDisplaySize(gd * 3.2, gd * 3.2); this.solDisco.setDisplaySize(gd * 1.9, gd * 1.9); this.solApag.setDisplaySize(gd * 1.9 * 0.84, gd * 1.9 * 0.84);   // el dibujo del sol apagado trae el disco ~16 % más grande
            this.luna.setDisplaySize(gd * 1.8, gd * 1.8);
            this.flores.forEach(function (f) { if (f.active) f.setPosition(f.fx * w, f.fy * h); });
            var gap = Math.min(h * 0.1, 70);
            this.slots.forEach(function (sl, i) { sl.setPosition(w - 44, h * 0.2 + i * gap); if (scene2.medallas[i] && sl.lleno) scene2.medallas[i].setPosition(sl.x, sl.y); });
            this.bichos.forEach(function (b) { scene2.medirBicho(b); });
            this.flash.setSize(w, h);
        },

        /* ── Dibujo por cuadro ───────────────────────────────────── */

        update: function (time, delta) {
            var scene = this, dt = Math.min(delta || 16, 50) / 1000, s = time / 1000, m = this.m(), w = m.w, h = m.h;
            if (!this.lluviaG || !this.lluviaG.active) return;
            var k = Math.min(1, dt * 1.6);
            ['storm', 'tarde', 'noche'].forEach(function (n) { scene.cond[n] += (scene.obj[n] - scene.cond[n]) * k; scene.cielos[n].setAlpha(scene.cond[n]); });
            var Cd = this.cond;
            // Luz del día sobre flores y animalitos: gris con tormenta, dorada al atardecer, azul de noche (la tierra trae su propio velo).
            var tinte = mez(mez(mez(0xffffff, 0xaebbc6, Cd.storm), 0xffbf93, Cd.tarde), 0x5b6aa8, Cd.noche);
            this.tierras.storm.setAlpha(Cd.storm); this.tierras.tarde.setAlpha(Cd.tarde); this.tierras.noche.setAlpha(Cd.noche);
            this.flores.forEach(function (f) { if (f.active) f.setTint(tinte); });
            this.ventanas.forEach(function (v, vi) { v.setAlpha(0.95 * Cd.noche * (0.82 + 0.18 * Math.sin(s * 2.6 + vi * 1.7) + 0.05 * Math.sin(s * 9 + vi))); });
            // Sonido ambiente según la lluvia y el viento del momento.
            var lluviaTot = this.lluviaFina * 0.5; this.nubes.forEach(function (n) { if (n.active) lluviaTot += n.lluvia * 0.45; });
            Amb.nivel(lim(lluviaTot, 0, 1), lim(this.viento + Cd.storm * 0.4, 0, 1));
            if (this.tick) this.tick(dt, s);
            if (this.v.bioma === 'otono' && Cd.noche < 0.8) {
                if (this.hojas) this.hojas = this.hojas.filter(function (a) { return a.active; });
                if (Math.random() < dt * 1.4 && (!this.hojas || this.hojas.length < 36)) this.hojaCae();
            }

            // Sol.
            var S = this.sol || { x: m.sol.x, y: m.sol.y }; this.sol = S;
            var sx = S.x, sy = S.y, sa = this.solA;
            // Con las nubes encima se ve el sol «apagado»; al despejar se enciende; al atardecer se apaga otra vez.
            var enc = lim((sa - 0.3) / 0.7, 0, 1) * (1 - 0.85 * Cd.tarde);
            this.solGlow.setPosition(sx, sy).setAlpha(sa * enc * 0.5 * (0.75 + 0.25 * Math.sin(s * 2)));
            this.solDisco.setPosition(sx, sy).setAlpha(sa * enc).setAngle(s * 9);
            this.solApag.setPosition(sx, sy).setAlpha(sa * (1 - enc)).setAngle(s * 9);   // mismo giro que el disco: si no, al fundirse se ven dos soles
            // Luna y estrellas de fondo.
            this.luna.setAlpha(this.lunaA || 0);
            var eg = this.estrG; eg.clear();
            if (Cd.noche > 0.03) for (var i = 0; i < 46; i++) {
                var ex = rg(i) * w, ey = rg(i + 50) * m.hor * 0.85, tw = 0.5 + 0.5 * Math.sin(s * (1 + rg(i + 9) * 2.5) + i);
                eg.fillStyle(0xffffff, Cd.noche * (0.25 + 0.65 * tw)); eg.fillCircle(ex, ey, 1 + rg(i + 3) * 1.6);
            }
            // Nubes: se mecen, empujan y se van.
            this.nubes.forEach(function (n) {
                if (!n.active) return;
                n.vx = lim(n.vx, -320, 320); n.x += n.vx * dt; n.vx *= Math.pow(0.35, dt);
                if (!n.fuera && scene.alIrse && (n.x < -n.displayWidth * 0.3 || n.x > w + n.displayWidth * 0.3)) scene.alIrse(n, n.x < 0 ? -1 : 1);
                if (n.fuera) { n.vx += n.dir * 200 * dt; n.alpha -= dt * 0.6; if (n.alpha <= 0) { n.active = false; n.setVisible(false); } }
                n.y = n.y0 + Math.sin(s * 0.7 + n.fase) * 6;
                n.setAngle(Math.sin(s * 1.2 + n.fase) * (n.temblor ? 4 : 0.6));
                if (n.luz) n.luz.setPosition(n.x, n.y + n.displayHeight * 0.1);
            });
            // Lluvia: gotas desde las nubes que llueven (y llovizna fina cuando sale el sol).
            var lg = this.lluviaG; lg.clear();
            var esc = h / 768;
            this.nubes.forEach(function (n) {
                if (!n.active || n.lluvia <= 0.02) return;
                var cuantas = 110 * n.lluvia * dt;
                n.acum = (n.acum || 0) + cuantas;
                while (n.acum >= 1) {
                    n.acum -= 1;
                    var gx = n.x + (Math.random() - 0.5) * n.displayWidth * 0.62, gy = n.y + n.displayHeight * 0.3, gv = (680 + Math.random() * 220) * esc, gs = m.suelo0 + Math.random() * (m.suelo1 - m.suelo0) * 0.9;
                    scene.gotas.push({ x: gx, y: gy, v: gv, len: (12 + Math.random() * 12) * esc, suelo: gs, a: 0.5 + Math.random() * 0.4 });
                    if (Math.random() < 0.07) scene.gotaGrande(gx, gy, gs, gv * 0.8);
                }
            });
            if (this.lluviaFina > 0.02) {
                this.acumFina = (this.acumFina || 0) + 60 * this.lluviaFina * dt;
                while (this.acumFina >= 1) { this.acumFina -= 1; scene.gotas.push({ x: Math.random() * w, y: -10, v: (620 + Math.random() * 180) * esc, len: (9 + Math.random() * 8) * esc, suelo: m.suelo0 + Math.random() * (m.suelo1 - m.suelo0) * 0.9, a: 0.35 + Math.random() * 0.3, brillo: true }); }
            }
            lg.lineStyle(2, 0xdcefff, 1);
            var vivas = [];
            this.gotas.forEach(function (d) {
                d.y += d.v * dt; d.x -= d.v * 0.12 * dt;
                if (d.y >= d.suelo) { scene.ondas.push({ x: d.x, y: d.suelo, t: time, a: d.a }); return; }
                lg.lineStyle(2, d.brillo && scene.solA > 0.5 ? 0xfff3c4 : 0xdcefff, d.a);
                lg.lineBetween(d.x, d.y, d.x + d.len * 0.12, d.y - d.len);
                vivas.push(d);
            });
            this.gotas = vivas.length > 600 ? vivas.slice(-600) : vivas;
            // Charcos y ondas.
            var cg = this.charcosG; cg.clear();
            var brilloSol = this.solA > 0.6 ? 1 : 0;
            this.ondas = this.ondas.filter(function (o) {
                var kk = (time - o.t) / 520; if (kk >= 1) return false;
                cg.lineStyle(2, brilloSol ? 0xfff3c4 : 0xe6f4ff, o.a * (1 - kk)); cg.strokeEllipse(o.x, o.y, 6 + kk * 24 * esc, 2 + kk * 7 * esc);
                return true;
            });
            this.charcos = this.charcos || [];
            this.charcos.forEach(function (p) {
                var a = lim((p.k || 0), 0, 1);
                cg.fillStyle(mez(0x8fb9d6, 0xcfe7ff, Cd.storm < 0.5 ? 1 : 0), 0.55 * a); cg.fillEllipse(p.x, p.y, p.w * a, p.w * 0.2 * a);
                if (brilloSol && a > 0.5) { cg.fillStyle(0xffffff, 0.35 + 0.25 * Math.sin(s * 3 + p.x)); cg.fillEllipse(p.x - p.w * 0.12, p.y - 1, p.w * 0.3, p.w * 0.04); }
                if (scene.arcoA > 0.6 && a > 0.5) for (var j = 0; j < 7; j++) { cg.lineStyle(2, COL7[j], 0.3 * scene.arcoA); cg.strokeEllipse(p.x + (j - 3) * p.w * 0.07, p.y, p.w * 0.5 - j * 2, p.w * 0.09); }
            });
            // Arcoíris.
            this.dibujarArco(time);
            // Aves.
            var ag = this.avesG; ag.clear();
            this.aves.forEach(function (a) {
                if (a.k < 0) return;
                a.x += a.v * dt * (h / 768); if (a.x > w + 60) a.x = -60;
                var aleteo = Math.sin(s * 9 + a.f) * 7;
                ag.lineStyle(3, 0x2b2b3b, 0.85 * (1 - Cd.noche));
                ag.beginPath(); ag.moveTo(a.x - 14, a.y - aleteo); ag.lineTo(a.x, a.y); ag.lineTo(a.x + 14, a.y - aleteo); ag.strokePath();
            });
            // Mariposas.
            this.maripo.forEach(function (b) {
                if (!b.active) return;
                b.t += dt; b.x = b.cx + Math.sin(b.t * 0.8 + b.f) * w * 0.07; b.y = b.cy + Math.sin(b.t * 1.7 + b.f) * h * 0.04;
                b.setScale(b.base * (0.35 + 0.65 * Math.abs(Math.sin(time / 70 + b.f))), b.base).setAlpha(b.alpha);
            });
            // Nubes de buen tiempo que pasan despacio (solo decoran).
            (this.nubesAmb || []).forEach(function (n) {
                if (!n.active) return;
                n.x += n.vx * dt; if (n.x > w + n.displayWidth) n.x = -n.displayWidth;
                n.setTint(tinte).setAlpha(n.base * (1 - Cd.noche * 0.85) * (1 - Cd.storm));
            });
            // Rayos de luz atravesando el aire cuando brilla el sol.
            var rr = this.rayosG; rr.clear();
            var luz = this.solA * (1 - Cd.storm) * (1 - Cd.noche) * (1 - Cd.tarde * 0.5);
            if (luz > 0.3) for (var ri = 0; ri < 7; ri++) {
                var a0 = 0.95 + ri * 0.2 + Math.sin(s * 0.3 + ri) * 0.04, LL = h * 1.4;
                if (this.v.lado) a0 = Math.PI - a0 - 0.06;
                rr.fillStyle(0xfff3b0, 0.075 * luz);
                rr.fillTriangle(sx, sy, sx + Math.cos(a0) * LL, sy + Math.sin(a0) * LL, sx + Math.cos(a0 + 0.06) * LL, sy + Math.sin(a0 + 0.06) * LL);
            }
            // Animalitos: respiran, se arrastran y se mecen.
            this.bichos.forEach(function (b) {
                if (!b.active || b.ocupado) return;
                if (b.tipo === 'caracol') { var dx = Math.sin(s * 0.25 + b.t0); b.x = b.fx * w + dx * w * 0.035; b.setFlipX(Math.cos(s * 0.25 + b.t0) < 0); }
                else if (b.tipo === 'rana') b.setScale(b.base, b.base * (1 + 0.035 * Math.sin(s * 3 + b.t0)));
                else if (b.tipo === 'buho') b.setAngle(Math.sin(s * 0.8 + b.t0) * 4);
                else if (b.tipo === 'conejo') b.setAngle(Math.sin(s * 1.6 + b.t0) * 2.5);
                b.setTint(tinte);
            });
            // Constelación y luciérnagas.
            var fx = this.fxG; fx.clear();
            if (this.lineasConst) {
                fx.lineStyle(3, 0xfff3b0, 0.55);
                this.estrellasJ.forEach(function (e, i) { if (i > 0) fx.lineBetween(scene.estrellasJ[i - 1].x, scene.estrellasJ[i - 1].y, e.x, e.y); });
            }
            if (this.luciernagas > 0) for (var q = 0; q < 14; q++) {
                var lx = (rg(q + 70) + Math.sin(s * 0.4 + q) * 0.05) * w, ly = h * 0.72 + rg(q + 90) * h * 0.24 + Math.sin(s * 0.9 + q * 2) * 10;
                var pu = 0.3 + 0.7 * Math.abs(Math.sin(s * 1.6 + q));
                fx.fillStyle(0xfff59d, 0.18 * pu * this.luciernagas); fx.fillCircle(lx, ly, 14); fx.fillStyle(0xfff9c4, 0.9 * pu * this.luciernagas); fx.fillCircle(lx, ly, 3);
            }
        },

        /** Repinta el arcoíris del diseño: cada franja (anillo) se descubre en abanico de izquierda a derecha según su avance. */
        pintarArcoArte: function () {
            var t = this.arcoLienzo, x = t.getContext(), S = 1000, u = S / 500, src = fuente(this, 'cl_arco_src'), cx = ARCO_CX * u, cy = ARCO_CY * u;
            x.clearRect(0, 0, S, S);
            for (var i = 0; i < 7; i++) {
                var k = this.bandas[i] ? this.bandas[i].k : 0;
                if (k <= 0.001) continue;
                x.save();
                x.beginPath(); x.arc(cx, cy, ARCO_R[i] * u + 0.8 * u, 0, 6.2832); x.moveTo(cx + ARCO_R[i + 1] * u - 0.8 * u, cy); x.arc(cx, cy, ARCO_R[i + 1] * u - 0.8 * u, 0, 6.2832, true); x.closePath(); x.clip();
                x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, 400 * u, Math.PI, Math.PI + Math.PI * k, false); x.closePath(); x.clip();
                x.drawImage(src, 0, 0, S, S);
                x.restore();
            }
            t.refresh();
        },

        dibujarArco: function (time) {
            var m = this.m(), g = this.arcoG; g.clear();
            if (!this.arcoImg) this.arcoImg = this.add.image(0, 0, 'cl_arco').setDepth(2).setAlpha(0);
            if (!this.bandas.length) { this.arcoImg.setAlpha(0); return; }
            var cx = m.w * 0.52, cy = m.h * 0.7, R0 = Math.min(m.w * 0.36, m.h * 0.5), t = R0 * 0.05, s = time / 1000;
            var aire = this.arcoA, esc = R0 / ARCO_R[0], rg0 = ARCO_RG * esc;
            // El dibujo (500×500) se coloca con el centro de su arco en (cx, cy).
            this.arcoImg.setOrigin(ARCO_CX / 500, ARCO_CY / 500).setPosition(cx, cy).setDisplaySize(500 * esc, 500 * esc).setAlpha(aire * (0.94 + 0.06 * Math.sin(s * 2)));
            var clave = this.bandas.map(function (b) { return Math.round(b.k * 400); }).join(',');
            if (clave !== this.arcoClave) { this.arcoClave = clave; this.pintarArcoArte(); }
            if (this.guia) {
                var p0 = this.guiaP || 0;
                for (var u = 0; u < 1; u += 0.045) {
                    if (u < p0) continue;
                    var aa = Math.PI + Math.PI * u, pu = 0.5 + 0.5 * Math.sin(s * 5 - u * 8);
                    g.fillStyle(0xffffff, 0.3 + 0.45 * pu * aire); g.fillCircle(cx + Math.cos(aa) * rg0, cy + Math.sin(aa) * rg0, t * 0.35);
                }
                var ap = Math.PI + Math.PI * p0, ox = cx + Math.cos(ap) * rg0, oy = cy + Math.sin(ap) * rg0;
                g.fillStyle(0xfff3b0, 0.4 * aire); g.fillCircle(ox, oy, t * (1.9 + 0.3 * Math.sin(s * 6))); g.fillStyle(0xffffff, 0.95 * aire); g.fillCircle(ox, oy, t * 0.7);
            }
            for (var i = 0; i < this.bandas.length; i++) {
                var b = this.bandas[i]; if (!b || b.k <= 0 || b.k >= 0.999) continue;
                var r = (ARCO_R[i] + ARCO_R[i + 1]) / 2 * esc, fin = Math.PI + Math.PI * b.k;
                var tx = cx + Math.cos(fin) * r, ty = cy + Math.sin(fin) * r; g.fillStyle(COL7[i], 0.35); g.fillCircle(tx, ty, t * 1.7); g.fillStyle(0xffffff, 0.95); g.fillCircle(tx, ty, t * 0.5);
            }
        },

        /* ── Piezas ───────────────────────────────────────────────── */

        crearNube: function (fx, fy, tam, gris) {
            var m = this.m();
            var clave = (gris ? 'cl_nubeg' : 'cl_nubeb') + (1 + Math.floor(Math.random() * 3)), src = fuente(this, clave), w = tam * 1.12, h = w * src.height / src.width;
            var n = this.add.image(fx * m.w, fy * m.h, clave).setDisplaySize(w, h).setDepth(10);
            n.fx = fx; n.y0 = fy * m.h; n.vx = 0; n.fase = Math.random() * 6; n.lluvia = 0; n.fuera = false; n.dir = 1; n.progreso = 0; n.llovio = 0; n.temblor = false;
            this.nubes.push(n);
            return n;
        },

        /** Gota del diseño que cae de una nube y al llegar al suelo deja su onda. */
        gotaGrande: function (x, y, suelo, v) {
            if (U.reducido()) return;
            var scene = this, m = this.m(), d = m.h * (0.03 + Math.random() * 0.012), src = fuente(this, 'cl_gotac');
            var g = this.add.image(x, y, 'cl_gotac').setDisplaySize(d * src.width / src.height, d).setDepth(12.5).setAlpha(0.92);
            this.tweens.add({ targets: g, y: suelo, duration: Math.max(200, (suelo - y) / v * 1000), ease: 'Quad.easeIn', onComplete: function () { scene.ondas.push({ x: g.x, y: suelo, t: scene.time.now, a: 0.9 }); g.destroy(); } });
        },

        tamNube: function () { var m = this.m(); return Math.max(170, Math.min(m.w * 0.21, 320)); },

        nubeEn: function (x, y) {
            var mejor = null, d0 = 9999;
            this.nubes.forEach(function (n) {
                if (!n.active || n.fuera) return;
                var d = Phaser.Math.Distance.Between(x, y, n.x, n.y) / (n.displayWidth * 0.5);
                if (d < 1 && d < d0) { d0 = d; mejor = n; }
            });
            return mejor;
        },

        brotarFlores: function (cx, cuantas, semilla) {
            var m = this.m(), scene = this;
            for (var i = 0; i < cuantas; i++) {
                (function (i) {
                    var fx = lim(cx / m.w + (rg(semilla + i * 3) - 0.5) * 0.16, 0.05, 0.9), fy = 0.86 + rg(semilla + i * 5) * 0.1;
                    var d = Math.min(m.h * 0.11, 82);
                    var lista = FLORES_B[scene.v.bioma], ck = 'cl_florc' + lista[(semilla + i) % lista.length].slice(-1), tx = fuente(scene, ck);
                    var f = scene.add.image(fx * m.w, fy * m.h, ck).setOrigin(0.5, 0.97).setDepth(8 + fy).setScale(0);
                    f.fx = fx; f.fy = fy; f.dd = d;
                    scene.flores.push(f);
                    scene.tweens.add({ targets: f, scale: (d * (1.25 + (i % 2) * 0.2)) / tx.height, duration: 700, delay: i * 220, ease: 'Back.easeOut', onStart: function () { U.sfx('pop'); } });
                    scene.tweens.add({ targets: f, angle: { from: -3, to: 3 }, duration: 1800 + i * 200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 900 });
                })(i);
            }
            // Un charco al pie de la lluvia.
            this.charcos = this.charcos || [];
            var p = { x: cx, y: m.suelo0 + (m.suelo1 - m.suelo0) * (0.45 + rg(semilla) * 0.4), w: Math.min(m.w * 0.12, 150), k: 0 };
            this.charcos.push(p);
            this.tweens.add({ targets: p, k: 1, duration: 1500 });
            return p;
        },

        tonoSol: function (a, ms) { return U.tween(this, { targets: this, solA: a, duration: ms || 900 }); },

        /* ── Ronda 1: que llueva ─────────────────────────────────── */

        rondaLluvia: async function () {
            var m = this.m(), r = this.reto, regar = this.v.v1 === 'regar';
            this.modo = 'lluvia';
            this.obj.storm = 1; this.viento = 0.2;
            this.tweens.add({ targets: this, viento: 1, duration: 2500 });
            if (regar) await this.ctx.decir({ voz: 'zoe', texto: '¡Mira el cielo! Hay una nube gris y unas semillas con sed. Arrastra la nube sobre las semillas para regarlas.' });
            else await this.ctx.decir(r.presentacion || { voz: 'zoe', texto: '¡Mira el cielo! Está lleno de nubes grises. Toca las nubes y descubre qué dejan caer.' });
            if (regar) await this.regar(); else await this.tocarNubes();
            await U.esperar(this, 600);
            this.rayo(m.w * 0.5);
            this.tweens.add({ targets: this, viento: 0.4, duration: 3000 });
            await U.esperar(this, 1500);
            this.descubrir(0, m.w * 0.5, m.h * 0.36);
            await this.ctx.decir(r.acierto || { voz: 'zoe', texto: '¡Descubriste la lluvia! Las nubes grises dejan caer gotitas de agua y las flores crecen.' }, { estado: 'acierto' });
        },

        /** Posiciones de las nubes: cambian en cada partida. */
        posNubes: function (n) {
            var out = [];
            for (var i = 0; i < n; i++) out.push({ fx: 0.12 + (i + 0.5) * (0.68 / n) + (Math.random() - 0.5) * 0.05, fy: 0.19 + Math.random() * 0.14 });
            return out;
        },

        /** Variante A: tocar cada nube para que llueva. */
        tocarNubes: async function () {
            var scene = this, m = this.m(), tam = this.tamNube(), grupo = [];
            this.posNubes(this.v.n).forEach(function (q, i) {
                var n = scene.crearNube(q.fx, q.fy, tam, true); n.setAlpha(0); n.x -= 120; grupo.push(n);
                scene.tweens.add({ targets: n, alpha: 1, x: q.fx * m.w, duration: 900, delay: i * 200, ease: 'Sine.easeOut' });
            });
            await U.esperar(this, 1300);
            var hechas = 0;
            await new Promise(function (resolver) {
                var pista = U.crearPista(scene, 7000, function (cancelado) {
                    var n = grupo.find(function (q) { return !q.llovio; }); if (!n) return Promise.resolve();
                    return scene.ctx.mano({ punto: { x: n.x, y: n.y }, holdMs: 500, cancelado: cancelado });
                });
                pista.reiniciar(2500);
                function toca(p) {
                    var n = scene.nubeEn(p.x, p.y);
                    if (!n || n.llovio) return;
                    n.llovio = 1; pista.reiniciar(); scene.ctx.quitarMano();
                    U.sfx('lluvia');
                    scene.tweens.add({ targets: n, scaleX: n.scaleX * 1.08, scaleY: n.scaleY * 0.92, duration: 140, yoyo: true });
                    n.temblor = true;
                    scene.tweens.add({ targets: n, lluvia: 1, duration: 500 });
                    scene.time.delayedCall(2200, function () {
                        if (!scene.sys.isActive()) return;
                        var pq = scene.brotarFlores(n.x, 3, 11 + grupo.indexOf(n) * 17);
                        scene.vidaTrasLluvia(hechas, pq, scene.flores[scene.flores.length - 1]);
                        hechas += 1;
                        if (hechas >= grupo.length) { scene.input.off('pointerdown', toca); pista.parar(); resolver(); }
                    });
                }
                scene.input.on('pointerdown', toca);
            });
        },

        /** Variante B: arrastrar una sola nube sobre las semillas y quedarse un momento para regarlas. */
        regar: async function () {
            var scene = this, m = this.m(), n = this.v.n, tam = this.tamNube() * 1.1;
            var nube = this.crearNube(0.5, 0.24, tam, true); nube.setAlpha(0);
            await U.tween(this, { targets: nube, alpha: 1, duration: 700 });
            var montes = [], tg = this.add.graphics().setDepth(7.5);
            for (var i = 0; i < n; i++) montes.push({ x: m.w * (0.16 + (n === 1 ? 0.34 : i * 0.66 / (n - 1))), y: m.h * (0.88 + (i % 2 ? 0.045 : 0)), t: 0, listo: false });
            var gsrc = fuente(this, 'cl_gotac'), icos = montes.map(function (q) {
                var gi = scene.add.image(q.x, q.y - m.h * 0.06, 'cl_gotac').setDisplaySize(m.h * 0.04 * gsrc.width / gsrc.height, m.h * 0.04).setDepth(7.6);
                gi.q = q; return gi;
            });
            await new Promise(function (resolver) {
                var arr = false, dx = 0, dy = 0, hechos = 0, lloviendo = false;
                var pista = U.crearPista(scene, 7000, function (cancelado) {
                    var mo = montes.find(function (q) { return !q.listo; }); if (!mo) return Promise.resolve();
                    return scene.ctx.mano({ punto: { x: nube.x, y: nube.y }, holdMs: 300, cancelado: cancelado, arrastre: { dx: mo.x - nube.x, dy: 0, durMs: 1500 } });
                });
                pista.reiniciar(2500);
                function abajo(p) { if (Phaser.Math.Distance.Between(p.x, p.y, nube.x, nube.y) > nube.displayWidth * 0.6) return; arr = true; dx = nube.x - p.x; dy = nube.y0 - p.y; pista.reiniciar(); scene.ctx.quitarMano(); }
                function mueve(p) { if (!arr) return; nube.x = lim(p.x + dx, m.w * 0.08, m.w * 0.9); nube.y0 = lim(p.y + dy, m.h * 0.1, m.h * 0.42); }
                function arriba() { arr = false; }
                function fin() { scene.tick = null; icos.forEach(function (gi) { gi.destroy(); }); scene.input.off('pointerdown', abajo); scene.input.off('pointermove', mueve); scene.input.off('pointerup', arriba); pista.parar(); resolver(); }
                scene.input.on('pointerdown', abajo); scene.input.on('pointermove', mueve); scene.input.on('pointerup', arriba);
                scene.tick = function (dt, s) {
                    var sobre = montes.find(function (q) { return !q.listo && Math.abs(nube.x - q.x) < m.w * 0.075; });
                    if (sobre && !lloviendo) { lloviendo = true; U.sfx('lluvia'); }
                    if (!sobre) lloviendo = false;
                    nube.lluvia += ((sobre ? 1 : 0) - nube.lluvia) * Math.min(1, dt * 4);
                    nube.temblor = !!sobre || arr;
                    if (sobre) {
                        sobre.t += dt;
                        if (sobre.t >= 1.7) {
                            sobre.listo = true;
                            var pq = scene.brotarFlores(sobre.x, 3, 7 + hechos * 13);
                            scene.vidaTrasLluvia(hechos, pq, scene.flores[scene.flores.length - 1]);
                            hechos += 1; pista.reiniciar();
                            if (hechos >= n) fin();
                        }
                    }
                    // Montículos de tierra con semillas que esperan agua.
                    icos.forEach(function (gi) { if (gi.active) { gi.setAlpha(gi.q.listo ? 0 : 0.6 + 0.4 * Math.sin(s * 4 + gi.q.x)); gi.y = gi.q.y - m.h * 0.06 + Math.sin(s * 3 + gi.q.x) * 5; } });
                    tg.clear();
                    montes.forEach(function (q) {
                        tg.fillStyle(0x000000, 0.2); tg.fillEllipse(q.x + 3, q.y + 4, m.w * 0.085, m.h * 0.034);
                        tg.fillStyle(q.listo ? 0x4a3018 : 0x7a4a2a, 1); tg.fillEllipse(q.x, q.y, m.w * 0.08, m.h * 0.036);
                        tg.fillStyle(0x9a6a3a, 1); tg.fillEllipse(q.x - 4, q.y - 3, m.w * 0.05, m.h * 0.018);
                        if (!q.listo) {
                            tg.fillStyle(0xffe08a, 1); tg.fillEllipse(q.x - 6, q.y - 2, 7, 4); tg.fillEllipse(q.x + 6, q.y - 1, 7, 4);
                            var pu = 0.5 + 0.5 * Math.sin(s * 4 + q.x);
                            tg.lineStyle(3, 0x74c0fc, 0.25 + 0.4 * pu); tg.strokeEllipse(q.x, q.y, m.w * (0.09 + 0.012 * pu), m.h * (0.04 + 0.006 * pu));
                            if (q.t > 0) { tg.fillStyle(0x74c0fc, 0.5); tg.fillRect(q.x - m.w * 0.04, q.y + m.h * 0.025, m.w * 0.08 * (q.t / 1.7), 6); }
                        }
                    });
                };
            });
            this.tweens.add({ targets: nube, lluvia: 0.2, duration: 1200 });
        },

        /* ── Ronda 2: sale el sol ────────────────────────────────── */

        rondaSol: async function () {
            var scene = this, m = this.m();
            this.modo = 'sol';
            var nubes = this.nubes.filter(function (n) { return n.active; });
            var falta = this.v.n - nubes.length;
            if (falta > 0) {
                var ps = this.posNubes(this.v.n), tamN = this.tamNube();
                for (var qn = 0; qn < falta; qn++) { var nn = this.crearNube(ps[qn].fx, ps[qn].fy, tamN, true); nn.setAlpha(0); this.tweens.add({ targets: nn, alpha: 1, duration: 800 }); nubes.push(nn); }
            }
            this.sol = { x: m.sol.x, y: m.sol.y };
            this.solA = 0.3;
            nubes.forEach(function (n) { n.temblor = false; n.progreso = 0; n.fuera = false; n.vx = 0; });
            await this.ctx.decir({ voz: 'zeus', texto: '¡Cuánta agua! Ahora pasa tu dedo por las nubes para llevártelas. ¿Qué brilla amarillo detrás?' });
            var llevadas = 0, total = nubes.length;
            var ultimo = null;
            await new Promise(function (resolver) {
                var pista = U.crearPista(scene, 7000, function (cancelado) {
                    var n = nubes.find(function (q) { return !q.fuera; }); if (!n) return Promise.resolve();
                    return scene.ctx.mano({ punto: { x: n.x - n.displayWidth * 0.3, y: n.y }, holdMs: 300, cancelado: cancelado, arrastre: { dx: n.displayWidth * 0.75, dy: 0, durMs: 1200 } });
                });
                pista.reiniciar(2500);
                function empujar(n, dx) {
                    if (n.fuera) return;
                    n.vx += dx * 6; n.progreso += Math.abs(dx) / (n.displayWidth * 0.7);
                    n.lluvia = Math.max(0, n.lluvia - Math.abs(dx) * 0.004);
                    if (n.progreso >= 1) irse(n, dx >= 0 ? 1 : -1);
                }
                function irse(n, dir) {
                    if (n.fuera) return;
                    n.fuera = true; n.dir = dir; n.lluvia = 0; llevadas += 1; U.sfx('suave');
                    scene.obj.storm = Math.max(0, (total - llevadas) / total);
                    scene.solA = 0.3 + 0.7 * llevadas / total;
                    scene.tweens.add({ targets: scene, solA: 0.3 + 0.7 * llevadas / total, duration: 900 });
                    if (llevadas >= total) { scene.alIrse = null; scene.input.off('pointermove', mueve); scene.input.off('pointerdown', abajo); scene.input.off('pointerup', arriba); pista.parar(); resolver(); }
                }
                scene.alIrse = irse;
                var abajoEn = null;
                function abajo(p) { abajoEn = { x: p.x, y: p.y, n: scene.nubeEn(p.x, p.y) }; scene.dedo.px = p.x; scene.dedo.py = p.y; pista.reiniciar(); scene.ctx.quitarMano(); }
                function mueve(p) {
                    if (!p.isDown) return;
                    var dx = p.x - scene.dedo.px; scene.dedo.px = p.x; scene.dedo.py = p.y;
                    var n = scene.nubeEn(p.x, p.y); if (!n) return;
                    if (Math.abs(dx) > 1) { empujar(n, dx); ultimo = n; }
                }
                function arriba(p) {
                    if (abajoEn && abajoEn.n && Phaser.Math.Distance.Between(p.x, p.y, abajoEn.x, abajoEn.y) < 14) irse(abajoEn.n, p.x > abajoEn.n.x ? -1 : 1);   // un toque también la aleja
                    abajoEn = null;
                }
                scene.input.on('pointerdown', abajo); scene.input.on('pointermove', mueve); scene.input.on('pointerup', arriba);
            });
            // ¡Sale el sol!
            U.sfx('shineGlimmer');
            this.obj.storm = 0; this.lluviaFina = 0;
            this.tweens.add({ targets: this, viento: 0.15, duration: 2500 });
            this.aves = [0, 1, 2].map(function (i) { return { x: -40 - i * 90, y: m.h * (0.16 + i * 0.06), v: 70 + i * 14, f: i * 1.7, k: 0 }; });
            this.cosasDeDia();
            this.timerCanto = this.time.addEvent({ delay: 2800, loop: true, callback: function () { if (scene.cond.noche < 0.3 && scene.solA > 0.6) Amb.canto(); } });
            this.aparecer('conejo', this.v.lado ? 0.58 : 0.46, 0.89, 0.2);
            if (this.v.cameo) this.time.delayedCall(3000, function () { scene.lanzarGlobo(); });
            await U.esperar(this, 1400);
            this.descubrir(1, m.sol.x, m.sol.y + m.discoD * 0.2);
            await this.ctx.decir({ voz: 'zoe', texto: '¡Descubriste el sol! Es amarillo, brilla en el cielo y nos da calor.' }, { estado: 'acierto' });
        },

        cosasDeDia: function () {
            var m = this.m(), scene = this;
            if (!this.nubesAmb) {
                this.nubesAmb = [];
                var cuantas = 2 + (Math.random() < 0.5 ? 1 : 0);
                for (var q = 0; q < cuantas; q++) {
                    var ck = 'cl_nubeb' + (1 + Math.floor(Math.random() * 3)), src = fuente(this, ck), ww = m.w * (0.12 + Math.random() * 0.08);
                    var nb = this.add.image(m.w * (0.1 + Math.random() * 0.8), m.h * (0.08 + Math.random() * 0.2), ck).setDisplaySize(ww, ww * src.height / src.width).setDepth(0.9).setAlpha(0);
                    nb.vx = 5 + Math.random() * 9; nb.base = 0.95;
                    this.tweens.add({ targets: nb, alpha: 0.95, duration: 1800, delay: q * 400 });
                    this.nubesAmb.push(nb);
                }
            }
            if (!this.maripo.length) for (var i = 1; i <= 4; i++) {
                (function (i) {
                    var clave = 'cl_mar' + i; if (!scene.textures.exists(clave)) return;
                    var b = scene.add.image(0, 0, clave).setDepth(9).setAlpha(0);
                    var tam = Math.max(34, m.w * 0.034);
                    b.base = tam / 160; b.t = Math.random() * 5; b.f = i * 1.9; b.cx = m.w * (0.2 + i * 0.17); b.cy = m.h * (0.78 + (i % 2) * 0.07); b.alpha = 0;
                    scene.tweens.add({ targets: b, alpha: 1, duration: 900, delay: i * 250 });
                    scene.maripo.push(b);
                })(i);
            }
        },

        /* ── Ronda 3: el arcoíris ────────────────────────────────── */

        rondaArcoiris: async function () {
            var scene = this, m = this.m(), trazo = this.v.v3 === 'arco';
            this.modo = 'arcoiris';
            this.bandas = COL7.map(function () { return { k: 0 }; });
            this.arcoA = 0;
            this.tweens.add({ targets: this, lluviaFina: 0.45, duration: 800 });
            if (trazo) await this.ctx.decir({ voz: 'zoe', texto: 'Brilla el sol y todavía caen gotitas. ¡Mira! Aparece una luz en el cielo. Sigue la luz con tu dedo para pintar un arco de colores.' });
            else await this.ctx.decir({ voz: 'zoe', texto: 'Brilla el sol y todavía caen gotitas. ¡Mira! Aparece algo con muchos colores. Toca cada color para pintarlo en el cielo.' });
            if (trazo) await this.trazarArco(); else await this.pintarColores();
            U.sfx('recompensa');
            this.destelloArco = true;
            this.tweens.add({ targets: this, lluviaFina: 0, duration: 1500 });
            this.centelleo = this.time.addEvent({ delay: 140, loop: true, callback: function () { scene.chispaArco(); } });
            await U.esperar(this, 1200);
            this.descubrir(2, m.w * 0.52, m.h * 0.32);
            await this.ctx.decir({ voz: 'zoe', texto: '¡Descubriste el arcoíris! Tiene siete colores y aparece en el cielo cuando hay sol y gotitas de lluvia.' }, { estado: 'acierto' });
        },

        /** Variante A: siete colores en el suelo; cada toque pinta su banda (en cualquier orden). */
        pintarColores: async function () {
            var scene = this, m = this.m();
            var r = Math.max(22, Math.min(m.h * 0.052, m.w * 0.03)), paso = r * 2.55, x0 = m.w * 0.44 - paso * 3, y = m.h * 0.925;
            var bandeja = this.add.graphics().setDepth(29).setAlpha(0);
            bandeja.fillStyle(0x1b3a2a, 0.45); bandeja.fillRoundedRect(x0 - r * 1.6, y - r * 1.5, paso * 6 + r * 3.2, r * 3, r * 1.5);
            bandeja.lineStyle(3, 0xffffff, 0.5); bandeja.strokeRoundedRect(x0 - r * 1.6, y - r * 1.5, paso * 6 + r * 3.2, r * 3, r * 1.5);
            this.tweens.add({ targets: bandeja, alpha: 1, duration: 500 });
            var orden = barajar([0, 1, 2, 3, 4, 5, 6]);   // los colores se mezclan en cada partida
            var chips = orden.map(function (ci, pos) {
                var col = COL7[ci];
                var c = scene.add.container(x0 + pos * paso, y + 30).setDepth(30).setAlpha(0);
                var g = scene.add.graphics();
                g.fillStyle(0x000000, 0.25); g.fillCircle(2, 5, r);
                c.add([g, scene.add.image(0, 0, scene.texChip(ci)).setDisplaySize(r * 2.15, r * 2.15)]); c.col = col; c.i = ci; c.usado = false; c.r = r;
                scene.tweens.add({ targets: c, y: y, alpha: 1, duration: 420, delay: pos * 90, ease: 'Back.easeOut' });
                return c;
            });
            await U.esperar(this, 900);
            var pintados = 0;
            await new Promise(function (resolver) {
                var pista = U.crearPista(scene, 7000, function (cancelado) {
                    var c = chips.find(function (q) { return !q.usado; }); if (!c) return Promise.resolve();
                    return scene.ctx.mano({ punto: { x: c.x, y: c.y }, holdMs: 500, cancelado: cancelado });
                });
                pista.reiniciar(2500);
                function toca(p) {
                    var c = chips.find(function (q) { return !q.usado && Phaser.Math.Distance.Between(p.x, p.y, q.x, q.y) < q.r * 1.5; });
                    if (!c) return;
                    c.usado = true; pista.reiniciar(); scene.ctx.quitarMano();
                    scene.pintarBanda(c.i);
                    scene.tweens.add({ targets: c, scale: 0.6, alpha: 0.55, y: c.y - 14, duration: 280, ease: 'Back.easeOut' });
                    pintados += 1;
                    if (pintados >= 7) { scene.input.off('pointerdown', toca); pista.parar(); scene.time.delayedCall(1300, resolver); }
                }
                scene.input.on('pointerdown', toca);
            });
            chips.forEach(function (c) { scene.tweens.add({ targets: c, alpha: 0, y: c.y + 40, duration: 500, onComplete: function () { c.destroy(); } }); });
            this.tweens.add({ targets: bandeja, alpha: 0, duration: 500, onComplete: function () { bandeja.destroy(); } });
        },

        /** Variante B: seguir con el dedo una guía luminosa a lo largo del arco; el pincel deja los siete colores. */
        trazarArco: async function () {
            var scene = this, m = this.m();
            var cx = m.w * 0.52, cy = m.h * 0.7, R0 = Math.min(m.w * 0.36, m.h * 0.5), t = R0 * 0.05;
            this.guia = true; this.guiaP = 0;
            this.tweens.add({ targets: this, arcoA: 1, duration: 500 });
            await U.esperar(this, 700);
            await new Promise(function (resolver) {
                var arr = false, p = 0, ult = 0;
                function pt(k) { var a = Math.PI + Math.PI * k, rg = ARCO_RG * R0 / ARCO_R[0]; return { x: cx + Math.cos(a) * rg, y: cy + Math.sin(a) * rg }; }
                var pista = U.crearPista(scene, 6500, function (cancelado) {
                    var a = pt(p), b = pt(Math.min(1, p + 0.25));
                    return scene.ctx.mano({ punto: a, holdMs: 300, cancelado: cancelado, arrastre: { dx: b.x - a.x, dy: b.y - a.y, durMs: 1400 } });
                });
                pista.reiniciar(2500);
                function k(pto) {
                    var d = Phaser.Math.Distance.Between(pto.x, pto.y, cx, cy);
                    if (d < R0 - 8 * t || d > R0 + 3 * t) return -1;
                    var a = Math.atan2(pto.y - cy, pto.x - cx);
                    if (a > 0) a = pto.x < cx ? -Math.PI : 0;
                    return (a + Math.PI) / Math.PI;
                }
                function aplicar() {
                    scene.bandas.forEach(function (b, i) { b.k = lim(p - i * 0.012, 0, 1); });
                    scene.guiaP = p;
                    var paso = Math.floor(p * 8);
                    if (paso > ult) { ult = paso; U.sfx(paso % 2 ? 'ding' : 'chispas'); }
                }
                function abajo(q) { var kk = k(q); if (kk < 0 || kk > p + 0.22) return; arr = true; pista.reiniciar(); scene.ctx.quitarMano(); }
                function mueve(q) {
                    if (!arr) return;
                    var kk = k(q);
                    if (kk > p && kk < p + 0.25) { p = kk; aplicar(); pista.reiniciar(); if (p >= 0.96) fin(); }
                }
                function arriba() { arr = false; }
                function fin() {
                    scene.input.off('pointerdown', abajo); scene.input.off('pointermove', mueve); scene.input.off('pointerup', arriba);
                    pista.parar(); scene.guia = false;
                    scene.bandas.forEach(function (b, i) { scene.tweens.add({ targets: b, k: 1, duration: 500, delay: i * 40 }); });
                    scene.time.delayedCall(900, resolver);
                }
                scene.input.on('pointerdown', abajo); scene.input.on('pointermove', mueve); scene.input.on('pointerup', arriba);
            });
        },

        /** Ficha de color: el botón del diseño pintado del color de la franja (conserva sus brillos). */
        texChip: function (i) {
            var clave = 'cl_chip' + i;
            if (this.textures.exists(clave)) return clave;
            var src = fuente(this, 'cl_boton'), c = document.createElement('canvas'), S = 128;
            c.width = c.height = S;
            var x = c.getContext('2d');
            x.drawImage(src, 0, 0, S, S);
            x.globalCompositeOperation = 'color'; x.fillStyle = css(COL7[i]); x.fillRect(0, 0, S, S);
            x.globalCompositeOperation = 'destination-in'; x.drawImage(src, 0, 0, S, S);
            this.textures.addCanvas(clave, c);
            return clave;
        },

        pintarBanda: function (i) {
            var scene = this, b = this.bandas[i];
            U.sfx(['ding', 'ding', 'chispas', 'ding', 'ding', 'chispas', 'magia'][i]);
            if (this.arcoA < 1) this.tweens.add({ targets: this, arcoA: 1, duration: 500 });
            this.tweens.add({ targets: b, k: 1, duration: 1100, ease: 'Sine.easeInOut' });
            var m = this.m();
            U.estallido(this, m.w * 0.52 - Math.min(m.w * 0.36, m.h * 0.5) + i * 4, m.h * 0.68, { n: 8, dist: 70, colores: [COL7[i]], tex: 'chispa', depth: 14 });
        },

        chispaArco: function () {
            if (!this.scene || !this.sys.isActive() || U.reducido()) return;
            var m = this.m(), R0 = Math.min(m.w * 0.36, m.h * 0.5), a = Math.PI + Math.random() * Math.PI, rr = R0 - Math.random() * R0 * 0.3;
            var x = m.w * 0.52 + Math.cos(a) * rr, y = m.h * 0.7 + Math.sin(a) * rr;
            var e = this.add.image(x, y, A().textura(this, 'chispa', 64)).setDisplaySize(16, 16).setDepth(3).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
            this.tweens.add({ targets: e, alpha: 1, scale: e.scale * 1.6, duration: 350, yoyo: true, onComplete: function () { e.destroy(); } });
        },

        /* ── Ronda 4: atardecer y estrellas ──────────────────────── */

        rondaAtardecer: async function () {
            var scene = this, m = this.m(), lado = this.v.lado ? -1 : 1;
            this.modo = 'atardecer';
            if (this.centelleo) { this.centelleo.remove(); this.centelleo = null; }
            if (this.timerCanto) { this.timerCanto.remove(); this.timerCanto = null; }
            this.quitarBicho('conejo'); this.quitarBicho('mariquita'); this.quitarGlobo();
            await this.ctx.decir({ voz: 'zeus', texto: 'El día se termina y el sol se cansa. ¡Arrástralo despacio hasta las colinas para que se vaya a dormir!' });
            var S = this.sol, y0 = m.sol.y, yFin = m.h * 0.7, hundido = false;
            await new Promise(function (resolver) {
                var pista = U.crearPista(scene, 6000, function (cancelado) {
                    return scene.ctx.mano({ punto: { x: S.x, y: S.y }, holdMs: 300, cancelado: cancelado, arrastre: { dx: lado * m.w * 0.18, dy: yFin - S.y, durMs: 1800 } });
                });
                pista.reiniciar(2500);
                var arr = false, dx = 0, dy = 0;
                function progreso() { return lim((S.y - y0) / (yFin - y0), 0, 1); }
                function aplicar() { var k = progreso(); scene.obj.tarde = suave(k / 0.85); scene.obj.noche = 0; scene.obj.storm = 0; }
                function abajo(p) { if (hundido || Phaser.Math.Distance.Between(p.x, p.y, S.x, S.y) > m.discoD * 1.1) return; arr = true; dx = S.x - p.x; dy = S.y - p.y; pista.reiniciar(); scene.ctx.quitarMano(); U.sfx('pop'); scene.tweens.killTweensOf(S); }
                function mueve(p) { if (!arr) return; S.x = lim(p.x + dx, m.w * 0.05, m.w * 0.92); S.y = lim(p.y + dy, y0 * 0.7, yFin + m.h * 0.08); aplicar(); if (progreso() >= 0.97) fin(); }
                function arriba() {
                    if (!arr) return; arr = false;
                    var k = progreso();
                    if (k > 0.3) hundirse(); else scene.tweens.add({ targets: S, x: m.sol.x, y: y0, duration: 500, ease: 'Back.easeOut', onUpdate: aplicar });   // si lo suelta muy arriba, vuelve a su sitio
                }
                function hundirse() {
                    var k = progreso();
                    scene.tweens.add({ targets: S, y: yFin + m.h * 0.08, duration: Math.max(1800, (1 - k) * 5200), ease: 'Sine.easeInOut', onUpdate: function () { aplicar(); }, onComplete: fin });
                }
                function fin() {
                    if (hundido) return; hundido = true;
                    scene.input.off('pointerdown', abajo); scene.input.off('pointermove', mueve); scene.input.off('pointerup', arriba);
                    scene.tweens.killTweensOf(S); pista.parar(); scene.ctx.quitarMano(); resolver();
                }
                scene.input.on('pointerdown', abajo); scene.input.on('pointermove', mueve); scene.input.on('pointerup', arriba);
            });
            // El sol se durmió: el cielo arde en naranja y rosa un momento y cae la noche.
            this.obj.tarde = 1; this.obj.noche = 0; this.solA = 0;
            this.tweens.add({ targets: this, arcoA: 0, duration: 2500 });
            await this.ctx.decir({ voz: 'zoe', texto: '¡Mira cuántos colores! Naranja, rosado y violeta. El cielo se pinta al atardecer.' });
            await U.esperar(this, 600);
            this.obj.tarde = 0.3; this.obj.noche = 1;
            this.aves.forEach(function (a) { a.k = -1; });
            this.tweens.add({ targets: this, lunaA: 1, duration: 1800 });
            var gl = m.discoD * 1.8 / this.luna.width, lx = m.w * (this.v.lado ? 0.68 : 0.32);
            this.luna.setPosition(lx, m.h * 0.36).setScale(gl * 0.6); this.tweens.add({ targets: this.luna, scale: gl, y: m.h * 0.24, duration: 2200, ease: 'Sine.easeOut' });
            this.tweens.add({ targets: this, luciernagas: this.v.v4 === 'luciernagas' ? 0 : 1, duration: 2500 });
            this.timerGrillo = this.time.addEvent({ delay: 1300, loop: true, callback: function () { if (scene.cond.noche > 0.7) Amb.grillo(); } });
            this.timerFugaz = this.time.addEvent({ delay: 5200, loop: true, callback: function () { if (scene.cond.noche > 0.8) scene.fugaz(); } });
            var cumbre = this.pa(965, 232); this.aparecer('buho', cumbre.x / m.w, cumbre.y / m.h + 0.012, 0.1);   // posado en la cumbre del tejado
            if (Math.random() < 0.55) this.aparecer('erizo', this.v.lado ? 0.52 : 0.5, 0.91, 0.1);
            this.time.delayedCall(1800, function () { Amb.ulular(); });
            await U.esperar(this, 1600);
            if (this.v.v4 === 'luciernagas') await this.atraparLuciernagas(); else await this.encenderEstrellas();
            this.descubrir(3, m.w * 0.5, m.h * 0.3);
            if (this.v.v4 === 'luciernagas') await this.ctx.decir({ voz: 'zoe', texto: '¡Descubriste la noche! Las luciérnagas brillan en la oscuridad y el cielo se llena de estrellas.' }, { estado: 'acierto' });
            else await this.ctx.decir({ voz: 'zoe', texto: '¡Descubriste el atardecer y la noche! El cielo se pinta de colores y salen las estrellas.' }, { estado: 'acierto' });
        },

        /** Variante A: cinco estrellas (en lugares distintos cada vez) que se encienden y forman una constelación. */
        encenderEstrellas: async function () {
            var scene = this, m = this.m();
            await this.ctx.decir({ voz: 'zoe', texto: '¡Ya salen las estrellas! Toca cada estrella para encenderla.' });
            var pos = [], intentos = 0;
            while (pos.length < 5 && intentos < 200) {
                intentos += 1;
                var q = [0.1 + Math.random() * 0.56, 0.2 + Math.random() * 0.27];
                if (pos.every(function (o) { return Math.hypot((o[0] - q[0]) * m.w, (o[1] - q[1]) * m.h) > m.h * 0.2; })) pos.push(q);
            }
            while (pos.length < 5) pos.push([0.1 + pos.length * 0.12, 0.3]);
            pos.sort(function (a, b) { return a[0] - b[0]; });
            var d = Math.min(m.h * 0.13, 100);
            var estrs = pos.map(function (q, i) {
                var es = fuente(scene, 'cl_estrellac'), e = scene.add.image(q[0] * m.w, q[1] * m.h, 'cl_estrellac').setDisplaySize(d * 0.85 * es.width / es.height, d * 0.85).setDepth(20).setAlpha(0).setTintFill(0x6674a8);
                e.d = d; e.luz = false; e.glow = scene.add.image(e.x, e.y, texGlow(scene, 'cl_glow_est', 'rgba(255,240,160,A)')).setDisplaySize(d * 2.4, d * 2.4).setDepth(19).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
                scene.tweens.add({ targets: e, alpha: 0.9, duration: 500, delay: i * 200 });
                scene.tweens.add({ targets: e, scale: e.scale * 1.08, duration: 900 + i * 120, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
                return e;
            });
            this.estrellasJ = estrs;
            await U.esperar(this, 1200);
            var cuenta = 0;
            await new Promise(function (resolver) {
                var pista = U.crearPista(scene, 6000, function (cancelado) {
                    var e = estrs.find(function (q) { return !q.luz; }); if (!e) return Promise.resolve();
                    return scene.ctx.mano({ punto: { x: e.x, y: e.y }, holdMs: 500, cancelado: cancelado });
                });
                pista.reiniciar(2500);
                function toca(p) {
                    var e = estrs.find(function (q) { return !q.luz && Phaser.Math.Distance.Between(p.x, p.y, q.x, q.y) < q.d * 0.9; });
                    if (!e) return;
                    e.luz = true; pista.reiniciar(); scene.ctx.quitarMano();
                    e.clearTint(); e.glow.setAlpha(0.8);
                    scene.tweens.add({ targets: e, angle: 360, duration: 700, ease: 'Back.easeOut' });
                    U.sfx(cuenta % 2 ? 'chispas' : 'ding');
                    U.estallido(scene, e.x, e.y, { n: 10, dist: 90, tex: 'chispa', depth: 40, colores: [0xfff3b0, 0xffd43b, 0xffffff] });
                    cuenta += 1;
                    if (cuenta >= 5) { scene.input.off('pointerdown', toca); pista.parar(); resolver(); }
                }
                scene.input.on('pointerdown', toca);
            });
            this.lineasConst = true; U.sfx('magia');
            await U.esperar(this, 1200);
        },

        /** Variante B: luciérnagas que flotan despacio; se tocan y vuelan al frasco, que se va llenando de luz. */
        atraparLuciernagas: async function () {
            var scene = this, m = this.m(), N = 6;
            await this.ctx.decir({ voz: 'zoe', texto: '¡Mira cuántas luciérnagas! Toca cada una para llevarla al frasco y llenarlo de luz.' });
            var jx = m.w * (this.v.lado ? 0.6 : 0.4), jy = m.h * 0.82, jw = m.h * 0.11, jh = m.h * 0.16;
            var frasco = this.add.container(jx, jy).setDepth(30).setAlpha(0);
            var luzF = this.add.image(0, -jh * 0.1, texGlow(this, 'cl_glow_est', 'rgba(255,240,160,A)')).setDisplaySize(jw * 2.4, jw * 2.4).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
            var fs = fuente(this, 'cl_frascoc'), fg = this.add.image(0, 0, 'cl_frascoc').setDisplaySize(jh * 1.3 * fs.width / fs.height, jh * 1.3);
            frasco.add([luzF, fg]);
            this.tweens.add({ targets: frasco, alpha: 1, duration: 600 });
            var moscas = [];
            for (var i = 0; i < N; i++) {
                var c = this.add.container(0, 0).setDepth(31).setAlpha(0);
                var gl = this.add.image(0, 0, texGlow(this, 'cl_glow_est', 'rgba(255,240,140,A)')).setDisplaySize(64, 64).setBlendMode(Phaser.BlendModes.ADD);
                var nuc = this.add.circle(0, 0, 5, 0xfffbd0); var ala = this.add.ellipse(-5, -6, 8, 4, 0xffffff, 0.5);
                c.add([gl, ala, nuc]);
                c.x0 = m.w * (0.14 + Math.random() * 0.68); c.y0 = m.h * (0.3 + Math.random() * 0.4); c.f = Math.random() * 6; c.cogida = false; c.vel = 0.5 + Math.random() * 0.4;
                this.tweens.add({ targets: c, alpha: 1, duration: 600, delay: i * 150 });
                moscas.push(c);
            }
            await U.esperar(this, 1300);
            var cogidas = 0;
            await new Promise(function (resolver) {
                var pista = U.crearPista(scene, 6000, function (cancelado) {
                    var c = moscas.find(function (q) { return !q.cogida; }); if (!c) return Promise.resolve();
                    return scene.ctx.mano({ punto: { x: c.x, y: c.y }, holdMs: 500, cancelado: cancelado });
                });
                pista.reiniciar(2500);
                scene.tick = function (dt, s) {
                    moscas.forEach(function (c) {
                        if (c.cogida) return;
                        c.setPosition(c.x0 + Math.sin(s * c.vel + c.f) * m.w * 0.1, c.y0 + Math.sin(s * c.vel * 1.4 + c.f * 2) * m.h * 0.06);
                        c.setScale(0.9 + 0.2 * Math.sin(s * 5 + c.f));
                    });
                };
                function toca(p) {
                    var c = moscas.find(function (q) { return !q.cogida && q.alpha > 0.5 && Phaser.Math.Distance.Between(p.x, p.y, q.x, q.y) < 62; });
                    if (!c) return;
                    c.cogida = true; pista.reiniciar(); scene.ctx.quitarMano();
                    U.sfx(cogidas % 2 ? 'chispas' : 'ding');
                    scene.tweens.add({
                        targets: c, x: jx, y: jy, scale: 0.6, duration: 800, ease: 'Sine.easeInOut', onComplete: function () {
                            cogidas += 1; c.destroy();
                            scene.tweens.add({ targets: luzF, alpha: cogidas / N, duration: 500 });
                            scene.tweens.add({ targets: frasco, scaleX: 1.1, scaleY: 0.92, duration: 140, yoyo: true });
                            if (cogidas >= N) { scene.tick = null; scene.input.off('pointerdown', toca); pista.parar(); resolver(); }
                        }
                    });
                }
                scene.input.on('pointerdown', toca);
            });
            U.sfx('magia');
            U.estallido(this, jx, jy, { n: 16, dist: 130, tex: 'chispa', depth: 40, colores: [0xfff3b0, 0xffd43b, 0xffffff] });
            this.tweens.add({ targets: luzF, alpha: 1, scale: luzF.scale * 1.8, duration: 700, yoyo: true });
            await U.esperar(this, 1500);
        },

        /* ── Animalitos, rayos y álbum de descubrimientos ─────────── */

        crearBicho: function (tipo, fx, fy, tam) {
            var m = this.m();
            var b = this.add.image(fx * m.w, fy * m.h, texBicho(this, tipo)).setOrigin(0.5, 0.95).setDepth(8 + fy).setAlpha(0);
            b.tipo = tipo; b.fx = fx; b.fy = fy; b.tam = tam; b.ocupado = false; b.t0 = Math.random() * 6;
            this.medirBicho(b);
            this.bichos.push(b);
            return b;
        },

        medirBicho: function (b) {
            var m = this.m(), d = Math.min(m.h * b.tam, 220);
            b.base = d / 200; b.setScale(b.base);
            if (!b.ocupado) b.setPosition(b.fx * m.w, b.fy * m.h);
        },

        aparecer: function (tipo, fx, fy, tam) {
            var b = this.crearBicho(tipo, fx, fy, tam);
            b.setScale(b.base * 0.2);
            this.tweens.add({ targets: b, alpha: 1, scale: b.base, duration: 650, ease: 'Back.easeOut' });
            U.sfx('pop');
            return b;
        },

        quitarBicho: function (tipo) {
            var scene = this;
            this.bichos = this.bichos.filter(function (b) {
                if (b.tipo !== tipo) return true;
                scene.tweens.add({ targets: b, alpha: 0, duration: 700, onComplete: function () { b.destroy(); } });
                return false;
            });
        },

        bichoEn: function (x, y) {
            var mejor = null, d0 = 9999;
            this.bichos.forEach(function (b) {
                if (!b.active || b.alpha < 0.5) return;
                var r = b.displayWidth * 0.5, d = Phaser.Math.Distance.Between(x, y, b.x, b.y - b.displayHeight * 0.45) / r;
                if (d < 1 && d < d0) { d0 = d; mejor = b; }
            });
            return mejor;
        },

        reaccionBicho: function (b) {
            var scene = this, m = this.m(), base = b.base;
            if (b.ocupado) return;
            b.ocupado = true;
            var fin = function () { if (b.active) { b.ocupado = false; b.setPosition(b.fx * scene.m().w, b.fy * scene.m().h); b.setAngle(0).setScale(base); } };
            if (b.tipo === 'rana') {
                Amb.croar();
                this.tweens.add({ targets: b, y: b.y - m.h * 0.11, scaleY: base * 1.12, scaleX: base * 0.92, duration: 280, yoyo: true, ease: 'Quad.easeOut', onComplete: function () { Amb.croar(); fin(); } });
            } else if (b.tipo === 'caracol') {
                U.sfx('pop');
                this.tweens.add({ targets: b, scaleX: base * 0.55, duration: 260, yoyo: true, hold: 700, onComplete: fin });
            } else if (b.tipo === 'conejo') {
                U.sfx('boing');
                this.tweens.add({ targets: b, y: b.y - m.h * 0.13, duration: 260, yoyo: true, repeat: 1, ease: 'Quad.easeOut', onComplete: fin });
            } else if (b.tipo === 'buho') {
                Amb.ulular();
                this.tweens.add({ targets: b, scaleY: base * 0.9, angle: 9, duration: 240, yoyo: true, repeat: 1, onComplete: fin });
            } else {
                U.sfx('suave');
                this.tweens.add({ targets: b, x: b.x + 90, y: b.y - 80, angle: 25, duration: 700, yoyo: true, ease: 'Sine.easeInOut', onComplete: fin });
            }
            U.estallido(this, b.x, b.y - b.displayHeight * 0.55, { n: 6, dist: 50, tex: 'corazon', depth: 40, ms: 700, tam: 20 });
        },

        /** Tras llover sobre la nube número `orden`, un animalito sale a disfrutar el charco. */
        vidaTrasLluvia: function (orden, p, flor) {
            this.ponerFauna(this.v.fauna[orden % this.v.fauna.length], p, flor);
        },

        rayo: function (x) {
            var scene = this, m = this.m(), g = this.boltG;
            g.clear(); g.lineStyle(6, 0xffffff, 1); g.beginPath();
            var px = x, py = m.h * 0.2; g.moveTo(px, py);
            while (py < m.h * 0.62) { py += m.h * 0.06; px += (Math.random() - 0.5) * m.h * 0.11; g.lineTo(px, py); }
            g.strokePath(); g.setAlpha(1);
            this.flash.setAlpha(0.7);
            this.tweens.add({ targets: this.flash, alpha: 0, duration: 140 });
            this.tweens.add({ targets: g, alpha: 0, duration: 320 });
            this.time.delayedCall(170, function () { scene.flash.setAlpha(0.45); scene.tweens.add({ targets: scene.flash, alpha: 0, duration: 260 }); });
            this.time.delayedCall(650, function () { Amb.trueno(); });
        },

        medalla: function (i) {
            var c = this.add.container(0, 0).setDepth(50), g = this.add.graphics();
            g.fillStyle(0x000000, 0.28); g.fillCircle(2, 4, 28);
            g.fillStyle(0xffd43b, 1); g.fillCircle(0, 0, 28); g.fillStyle(0xfff3b0, 1); g.fillCircle(0, 0, 23);
            g.lineStyle(3, 0xf08c00, 1); g.strokeCircle(0, 0, 28);
            c.add(g);
            var ic = this.add.image(0, 0, ['cl_gotac', 'cl_solc', 'cl_arcoc', 'cl_estrellac'][i]), isrc = fuente(this, ['cl_gotac', 'cl_solc', 'cl_arcoc', 'cl_estrellac'][i]);
            ic.setScale(36 / Math.max(isrc.width, isrc.height));
            c.add(ic);
            return c;
        },

        descubrir: function (i, x, y) {
            var scene = this, m = this.m(), slot = this.slots[i], med = this.medalla(i);
            med.setPosition(x, y).setScale(0);
            U.sfx('recompensa');
            U.estallido(this, x, y, { n: 14, dist: 110, tex: 'estrella', depth: 49, sinTinte: true, ms: 900, tam: 28 });
            this.medallas[i] = med;
            return U.tween(this, { targets: med, scale: 2.4, duration: 500, ease: 'Back.easeOut' })
                .then(function () { return U.esperar(scene, 700); })
                .then(function () { return U.tween(scene, { targets: med, x: slot.x, y: slot.y, scale: 1, duration: 700, ease: 'Sine.easeInOut' }); })
                .then(function () { med.setDepth(35); slot.lleno = true; U.sfx('ding'); });
        },

        albumFinal: async function () {
            var scene = this, m = this.m(), nombres = ['La lluvia', 'El sol', 'El arcoíris', 'Las estrellas'];
            var pw = Math.min(m.w * 0.66, 760), ph = Math.min(m.h * 0.42, 300), cx = m.w * 0.5, cy = m.h * 0.46;
            var panel = this.add.graphics().setDepth(45).setAlpha(0);
            panel.fillStyle(0x10203a, 0.78); panel.fillRoundedRect(cx - pw / 2, cy - ph / 2, pw, ph, 26);
            panel.lineStyle(5, 0xffd43b, 1); panel.strokeRoundedRect(cx - pw / 2, cy - ph / 2, pw, ph, 26);
            var estilo = { fontFamily: 'Fredoka, Arial, sans-serif', fontSize: Math.round(Math.max(18, m.h * 0.034)) + 'px', color: '#ffffff', fontStyle: 'bold', stroke: '#10203a', strokeThickness: 5 };
            var titulo = this.add.text(cx, cy - ph * 0.36, '¡Mis descubrimientos!', Object.assign({}, estilo, { fontSize: Math.round(Math.max(22, m.h * 0.045)) + 'px', color: '#ffe066' })).setOrigin(0.5).setDepth(51).setAlpha(0);
            this.tweens.add({ targets: [panel, titulo], alpha: 1, duration: 500 });
            this.slots.forEach(function (sl) { scene.tweens.add({ targets: sl, alpha: 0, duration: 400 }); });
            var paso = pw / 4, textos = [];
            for (var i = 0; i < 4; i++) {
                var med = this.medallas[i]; if (!med) continue;
                var tx = cx - pw / 2 + paso * (i + 0.5), ty = cy - ph * 0.02;
                med.setDepth(52);
                this.tweens.add({ targets: med, x: tx, y: ty, scale: 2.3, duration: 700, delay: 300 + i * 200, ease: 'Back.easeOut' });
                var t = this.add.text(tx, ty + ph * 0.3, nombres[i], estilo).setOrigin(0.5).setDepth(51).setAlpha(0);
                this.tweens.add({ targets: t, alpha: 1, duration: 400, delay: 700 + i * 200 });
                textos.push(t);
            }
            U.sfx('celebracion');
            await this.ctx.decir({ voz: 'zoe', texto: '¡Mira tu álbum! Descubriste la lluvia, el sol, el arcoíris y las estrellas.' });
            await U.esperar(this, 600);
            this.album = { panel: panel, titulo: titulo, textos: textos };
        },

        /* ── Sorpresas que cambian en cada partida ──────────────── */

        /** Globo aerostático que cruza el cielo; al tocarlo suelta confeti. */
        lanzarGlobo: function () {
            if (this.globo && this.globo.active) return;
            var m = this.m(), scene = this, d = Math.min(m.h * 0.2, 170);
            var g = this.add.image(-d, m.h * (0.12 + Math.random() * 0.1), texGlobo(this)).setDisplaySize(d * 0.73, d).setDepth(3.5);
            var dir = Math.random() < 0.5 ? 1 : -1;
            if (dir < 0) g.x = m.w + d;
            this.globo = g;
            this.tweens.add({ targets: g, x: dir > 0 ? m.w + d : -d, duration: 38000, onComplete: function () { if (g.active) g.destroy(); if (scene.globo === g) scene.globo = null; } });
            this.tweens.add({ targets: g, y: g.y + m.h * 0.03, angle: { from: -4, to: 4 }, duration: 2400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        },

        quitarGlobo: function () {
            var g = this.globo, scene = this;
            if (!g || !g.active) return;
            this.globo = null;
            this.tweens.add({ targets: g, alpha: 0, duration: 800, onComplete: function () { g.destroy(); } });
        },

        globoEn: function (x, y) {
            var g = this.globo;
            return g && g.active && Phaser.Math.Distance.Between(x, y, g.x, g.y) < g.displayHeight * 0.5 ? g : null;
        },

        reaccionGlobo: function (g) {
            if (g.vibra) return;
            g.vibra = true; U.sfx('pop');
            U.estallido(this, g.x, g.y, { n: 24, dist: 150, tex: 'chispa', depth: 40, ms: 1300, tam: 28, gravedad: 80 });
            U.confeti(this, 40);
            this.tweens.add({ targets: g, scaleX: g.scaleX * 1.15, scaleY: g.scaleY * 0.9, duration: 160, yoyo: true, onComplete: function () { g.vibra = false; } });
        },

        /** Estrella fugaz de vez en cuando. */
        fugaz: function () {
            if (U.reducido()) return;
            var m = this.m(), scene = this, x0 = m.w * (0.15 + Math.random() * 0.6), y0 = m.h * (0.05 + Math.random() * 0.2), dx = m.w * 0.22, dy = m.h * 0.14;
            Amb.tono(2400, 900, 0.5, 'sine', 0.02, 0);
            for (var i = 0; i < 7; i++) {
                (function (i) {
                    var e = scene.add.image(x0, y0, A().textura(scene, 'chispa', 64)).setDisplaySize(26 - i * 3, 26 - i * 3).setDepth(0.7).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
                    scene.tweens.add({ targets: e, x: x0 + dx, y: y0 + dy, alpha: { from: 0.9 - i * 0.1, to: 0 }, duration: 900, delay: i * 45, ease: 'Quad.easeIn', onComplete: function () { e.destroy(); } });
                })(i);
            }
        },

        /** Una hoja de otoño que cae girando. */
        hojaCae: function () {
            var m = this.m(), scene = this, col = azar([0xe76f51, 0xf4a261, 0xe9c46a, 0xd62828]);
            var tam = m.h * (0.03 + Math.random() * 0.02);
            var h = this.add.image(Math.random() * m.w, -20, texHoja(this)).setDisplaySize(tam, tam).setTint(col).setDepth(9).setAlpha(0.95);
            h.hojaCol = col;
            var fin = m.h * (0.8 + Math.random() * 0.18), dur = 5500 + Math.random() * 3000, x0 = h.x, amp = m.w * (0.03 + Math.random() * 0.04);
            this.tweens.add({ targets: h, y: fin, angle: 360 * (Math.random() < 0.5 ? 1 : -1) * 1.5, duration: dur, ease: 'Sine.easeIn' });
            var prog = { k: 0 };
            this.tweens.add({ targets: prog, k: 1, duration: dur, onUpdate: function () { h.x = x0 + Math.sin(prog.k * 9) * amp + prog.k * m.w * 0.05; }, onComplete: function () { scene.tweens.add({ targets: h, alpha: 0, duration: 1500, onComplete: function () { h.destroy(); } }); } });
            this.hojas = this.hojas || []; this.hojas.push(h);
        },

        /** Cada animalito sale en un lugar y orden distintos según la partida. */
        ponerFauna: function (tipo, p, flor) {
            var m = this.m();
            if (tipo === 'rana') this.aparecer('rana', lim(p.x / m.w, 0.08, 0.8), p.y / m.h + 0.01, 0.15);
            else if (tipo === 'pato') this.aparecer('pato', lim(p.x / m.w, 0.1, 0.8), p.y / m.h + 0.015, 0.14);
            else if (tipo === 'caracol') this.aparecer('caracol', lim(p.x / m.w + 0.07, 0.08, 0.8), 0.94, 0.11);
            else if (flor) this.aparecer('mariquita', flor.fx, flor.fy - 0.05, 0.06);
        },

        /* ── API ───────────────────────────────────────────────── */

        demo: async function () {
            var scene = this, m = this.m(), ctx = this.ctx, t = ctx.textos || {};
            this.modo = 'demo';
            this.obj.storm = 0.8;
            var tam = this.tamNube();
            var n = this.crearNube(0.5, 0.27, tam, true); n.setAlpha(0);
            await U.tween(this, { targets: n, alpha: 1, duration: 500 });
            var limpiar = function () {
                ctx.quitarMano(); scene.obj.storm = 0;
                scene.tweens.add({ targets: n, lluvia: 0, alpha: 0, duration: 600, onComplete: function () { n.active = false; n.destroy(); scene.nubes = scene.nubes.filter(function (q) { return q !== n; }); } });
                scene.flores.forEach(function (f) { scene.tweens.add({ targets: f, scale: 0, duration: 400, onComplete: function () { f.destroy(); } }); });
                scene.flores = []; scene.charcos = []; scene.modo = '';
            };
            await ctx.decir({ voz: 'zoe', texto: t.demostracion || '¡Mira cómo se juega! Toco la nube y llueve.' }, { minMs: 2200 });
            if (!ctx.vivo() || !ctx.enDemo()) return limpiar();
            await ctx.mano({ punto: { x: n.x, y: n.y }, holdMs: 600, onPresionar: function () { U.sfx('lluvia'); n.temblor = true; scene.tweens.add({ targets: n, lluvia: 1, duration: 500 }); } });
            await U.esperar(this, 1800);
            if (!ctx.vivo() || !ctx.enDemo()) return limpiar();
            this.brotarFlores(n.x, 2, 5);
            await U.esperar(this, 1500);
            await ctx.decir({ voz: 'zoe', texto: t.demostracionAcierto || '¡Así se descubre lo que hay en el cielo!' }, { estado: 'acierto', minMs: 1600 });
            await ctx.decir({ voz: 'zoe', texto: t.demostracionFin || '¡Ahora te toca a ti!' }, { minMs: 1200 });
            limpiar();
            await U.esperar(this, 900);
        },

        jugar: async function () {
            await this.rondaLluvia();
            if (!this.ctx.vivo()) return;
            if (this.ganarNivel) await this.ganarNivel(0);
            await this.rondaSol();
            if (!this.ctx.vivo()) return;
            if (this.ganarNivel) await this.ganarNivel(1);
            await this.rondaArcoiris();
            if (!this.ctx.vivo()) return;
            if (this.ganarNivel) await this.ganarNivel(2);
            await this.rondaAtardecer();
            if (!this.ctx.vivo()) return;
            if (this.ganarNivel) await this.ganarNivel(3);
        },

        /** Cierre: noche de fuegos artificiales de colores sobre el valle. */
        fiestaFinal: async function () {
            var scene = this, m = this.m();
            this.modo = 'final';
            this.ctx.decir({ voz: 'zoe', texto: '¡Excelente! Usaste tus ojos para explorar y descubrir el cielo.' });
            var cols = [[0xff6b6b, 0xffd43b], [0x4dabf7, 0xffffff], [0x69db7c, 0xffd43b], [0xcc5de8, 0xff8787], [0xffa94d, 0xffe066], [0x66d9e8, 0xffffff]];
            for (var i = 0; i < 6; i++) {
                (function (i) {
                    var x = m.w * (0.15 + rg(i + 4) * 0.7), y = m.h * (0.12 + rg(i + 8) * 0.3);
                    var cohete = scene.add.circle(x, m.h * 0.7, 5, 0xffffff).setDepth(40);
                    U.sfx('vuela');
                    scene.tweens.add({ targets: cohete, y: y, duration: 650, ease: 'Quad.easeOut', onComplete: function () {
                        cohete.destroy(); U.sfx('explota');
                        U.estallido(scene, x, y, { n: 26, dist: m.h * 0.2, tex: 'chispa', depth: 40, colores: cols[i], ms: 1300, tam: 30, gravedad: 40 });
                        U.estallido(scene, x, y, { n: 12, dist: m.h * 0.1, tex: 'estrella', depth: 40, sinTinte: true, ms: 1100, tam: 26 });
                    } });
                })(i);
                await U.esperar(this, 650);
            }
            U.confeti(this, 90);
            this.estrellasJ.forEach(function (e) { scene.tweens.add({ targets: e, angle: '+=360', duration: 1400 }); });
            await this.albumFinal();
            var tt = L().titulo(this, '¡Explorador del cielo!', { y: m.h - 46, x: (m.w - 140) / 2, ancho: m.w - 190 });
            U.sfx('celebracion');
            await U.esperar(this, 3600);
            void tt;
        },

        estado: function () {
            return { modo: this.modo, storm: this.cond.storm, solA: this.solA, bandas: this.bandas.map(function (b) { return b.k; }), estrellas: this.estrellasJ.map(function (e) { return e.luz; }) };
        }
    };

    global.PedniaCielo = B.crearMotor({ id: 'cielo', fondo: '#3f9cf0', extras: true, escena: escena });
})(typeof window !== 'undefined' ? window : this);
