/**
 * PedniaSelvaSonido — sonidos sintetizados (WebAudio) de «La banda de la selva».
 * Tambor con parche (tono según la tensión y dónde se golpea), pandereta, platillos, xilófono, triángulo,
 * trompeta, flauta y silbato. Sin archivos de audio.
 */
(function (global) {
    'use strict';

    var S = {
        ctx: null, m: null, buf: null, timer: null, paso: 0, activo: false,
        c: function () {
            var AC = global.AudioContext || global.webkitAudioContext;
            if (!AC) return null;
            if (!this.ctx) { try { this.ctx = new AC(); } catch (e) { return null; } }
            if (this.ctx.state === 'suspended') this.ctx.resume();
            return this.ctx;
        },
        iniciar: function () {
            var c = this.c(); if (!c || this.m) return;
            this.m = c.createGain(); this.m.gain.value = 0.85; this.m.connect(c.destination);
            var b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0);
            for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
            this.buf = b;
        },
        ahora: function () { return this.ctx ? this.ctx.currentTime + 0.01 : 0; },
        ruido: function (t, dur, tipo, f, f2, vol) {
            var c = this.ctx; if (!c || !this.m) return;
            var s = c.createBufferSource(); s.buffer = this.buf;
            var fl = c.createBiquadFilter(); fl.type = tipo; fl.frequency.setValueAtTime(f, t); fl.Q.value = 1.1;
            if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
            var g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.01, dur * 0.25)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
            s.connect(fl); fl.connect(g); g.connect(this.m); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
        },
        tono: function (t, f0, f1, dur, tipo, vol) {
            var c = this.ctx; if (!c || !this.m) return;
            var o = c.createOscillator(), g = c.createGain();
            o.type = tipo || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
            g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
            o.connect(g); g.connect(this.m); o.start(t); o.stop(t + dur + 0.02);
        },
        /** Golpe de parche: `tension` 0..1 (flojo = grave y apagado), `borde` 0..1 (más agudo y seco), `vel` fuerza. */
        tambor: function (tension, borde, vel, t) {
            t = t || this.ahora(); tension = tension == null ? 1 : tension; borde = borde || 0; vel = vel == null ? 1 : vel;
            var f = 80 + tension * 70 + borde * 90, dur = 0.12 + tension * 0.26 - borde * 0.08;
            this.tono(t, f * 2.1, f, dur, 'sine', 0.55 * vel);
            this.tono(t, f * 1.1, f * 0.8, dur * 0.7, 'triangle', 0.25 * vel);
            this.ruido(t, 0.05 + borde * 0.02, 'highpass', 1200 + borde * 1800, 0, 0.22 * vel);
        },
        /** Tornillo que aprieta el aro: matraca corta. */
        tornillo: function () { var t = this.ahora(); this.ruido(t, 0.05, 'bandpass', 2400, 1800, 0.2); this.tono(t, 700, 600, 0.05, 'square', 0.07); },
        /** Piel que se pone: golpe blando. */
        piel: function () { var t = this.ahora(); this.tono(t, 160, 70, 0.18, 'sine', 0.35); this.ruido(t, 0.12, 'lowpass', 600, 250, 0.2); },
        /** Cuerda que se tensa: tono que sube con k (0..1). */
        tensar: function (k) { var t = this.ahora(), f = 110 + k * 130; this.tono(t, f, f * 1.06, 0.14, 'triangle', 0.16); },
        pandereta: function () { var t = this.ahora(); this.tono(t, 150, 100, 0.1, 'sine', 0.3); for (var i = 0; i < 5; i++) this.ruido(t + i * 0.025, 0.05, 'highpass', 6000 + i * 500, 0, 0.14); },
        platillo: function () { var t = this.ahora(); this.ruido(t, 0.9, 'highpass', 4500, 7000, 0.28); this.tono(t, 5200, 5000, 0.5, 'square', 0.03); },
        xilofono: function (i) { var t = this.ahora(), f = [523, 587, 659, 784, 880][(i || 0) % 5]; this.tono(t, f, f, 0.5, 'sine', 0.3); this.tono(t, f * 3, f * 3, 0.15, 'sine', 0.1); },
        triangulo: function () { var t = this.ahora(); this.tono(t, 3000, 3000, 0.9, 'sine', 0.14); this.tono(t, 4500, 4500, 0.6, 'sine', 0.08); },
        trompeta: function () { var t = this.ahora(); this.tono(t, 330, 350, 0.5, 'sawtooth', 0.12); this.tono(t, 660, 700, 0.5, 'square', 0.04); },
        flauta: function () { var t = this.ahora(); this.tono(t, 880, 900, 0.5, 'sine', 0.2); this.ruido(t, 0.5, 'bandpass', 3000, 3200, 0.04); },
        silbato: function () { var t = this.ahora(); this.tono(t, 2600, 3000, 0.35, 'sine', 0.16); this.tono(t, 2640, 2900, 0.35, 'sine', 0.1); },
        /** Sonido de un instrumento por nombre (para la clasificación). */
        inst: function (id) {
            if (id === 'tambor') this.tambor(1, 0, 1); else if (id === 'pandereta') this.pandereta(); else if (id === 'platillos') this.platillo();
            else if (id === 'xilofono') this.xilofono(Math.floor(Math.random() * 5)); else if (id === 'triangulo') this.triangulo();
            else if (id === 'trompeta') this.trompeta(); else if (id === 'flauta') this.flauta(); else this.silbato();
        },
        neutro: function () { var t = this.ahora(); this.tono(t, 220, 340, 0.14, 'triangle', 0.2); this.tono(t + 0.12, 340, 200, 0.18, 'triangle', 0.16); },
        clic: function () { var t = this.ahora(); this.tono(t, 900, 700, 0.05, 'square', 0.12); this.ruido(t, 0.06, 'bandpass', 1800, 1200, 0.18); },
        escaner: function () { var t = this.ahora(); this.tono(t, 300, 1500, 0.7, 'triangle', 0.12); this.ruido(t, 0.7, 'bandpass', 800, 4000, 0.08); },
        tada: function () { var t = this.ahora(); [523, 659, 784, 1047].forEach(function (f, i) { S.tono(t + i * 0.1, f, f, 0.5, 'triangle', 0.22); }); },
        /** Solo de batería: redoble que acelera y remata con platillo. */
        solo: function () {
            var self = this, t0 = this.ahora(), t = t0, pasos = [0.2, 0.2, 0.2, 0.2, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1];
            pasos.forEach(function (d, i) { self.tambor(1, i % 3 === 2 ? 1 : 0, 0.9, t); t += d; });
            this.tambor(1, 0, 1.1, t); this.ruido(t, 0.9, 'highpass', 4500, 7000, 0.25);
        },

        musica: function () {
            var c = this.c(); if (!c) return; this.iniciar();
            if (this.timer) return;
            var ritmo = { tambor: [1, 0, 0.5, 0, 1, 0, 0.5, 0.6], maraca: [0.7, 0.35, 0.7, 0.35, 0.7, 0.35, 0.7, 0.35], bajo: [1, 0, 0, 0, 0.8, 0, 0, 0] };
            this.paso = 0; this.activo = true;
            var dur = 60 / 108 / 2, proximo = c.currentTime + 0.1;
            this.timer = global.setInterval(function () {
                if (!S.ctx) return;
                while (proximo < S.ctx.currentTime + 0.3) {
                    var p = S.paso % 8;
                    if (ritmo.tambor[p]) S.tambor(1, p % 4 === 2 ? 1 : 0, ritmo.tambor[p], proximo);
                    if (ritmo.maraca[p]) { S.ruido(proximo, 0.08, 'bandpass', 5200, 0, 0.16 * ritmo.maraca[p]); }
                    if (ritmo.bajo[p]) S.tono(proximo, 70, 55, 0.3, 'sine', 0.4 * ritmo.bajo[p]);
                    var escala = [262, 330, 392, 440, 523];
                    if (p % 2 === 0) S.tono(proximo, escala[(S.paso >> 1) % 5], escala[(S.paso >> 1) % 5], dur * 1.6, 'triangle', 0.12);
                    proximo += dur; S.paso += 1;
                }
            }, 120);
        },
        parar: function () {
            if (this.timer) { global.clearInterval(this.timer); this.timer = null; }
            this.activo = false;
        }
    };

    global.PedniaSelvaSonido = S;
})(typeof window !== 'undefined' ? window : this);
