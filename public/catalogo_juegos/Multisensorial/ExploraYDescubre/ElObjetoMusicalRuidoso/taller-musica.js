/**
 * PedniaTallerMusica — música sintetizada (WebAudio) de «El objeto musical ruidoso».
 * Tambor, maracas, guacharaca, claves y bajo en un ritmo de cumbia en bucle, más los sonidos
 * sueltos del taller (tallar, estirar, semilla, lija). Sin archivos de audio.
 */
(function (global) {
    'use strict';

    var RITMOS = [
        { bpm: 100, tambor: [1, 0, 0.5, 0, 1, 0, 0.5, 0.6], maraca: [0.7, 0.35, 0.7, 0.35, 0.7, 0.35, 0.7, 0.35], guacha: [0, 0.6, 0.9, 0.6, 0, 0.6, 0.9, 0.6], clave: [1, 0, 0, 0.7, 0, 1, 0, 0], bajo: [1, 0, 0, 0, 0.8, 0, 0, 0] },
        { bpm: 108, tambor: [1, 0, 0, 0.6, 1, 0, 0.6, 0], maraca: [0.8, 0.4, 0.4, 0.8, 0.4, 0.8, 0.4, 0.4], guacha: [0.5, 0, 0.9, 0, 0.5, 0, 0.9, 0.5], clave: [1, 0, 0.7, 0, 0, 1, 0, 0.7], bajo: [1, 0, 0, 0, 0.8, 0, 0, 0] },
        { bpm: 94, tambor: [1, 0.4, 0, 0.6, 1, 0, 0.5, 0], maraca: [0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6], guacha: [0, 0.7, 0, 0.7, 0, 0.7, 0.9, 0], clave: [1, 0, 0, 1, 0, 0.6, 0, 0], bajo: [1, 0, 0, 0, 0.8, 0, 0, 0] }
    ];

    var Mus = {
        RITMOS: RITMOS,
        ctx: null, m: null, buf: null, capas: {}, paso: 0, t0: 0, timer: null, ritmo: null, proximo: 0,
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
        ruido: function (t, dur, tipo, f, q, vol) {
            var c = this.ctx; if (!c || !this.m) return;
            var s = c.createBufferSource(); s.buffer = this.buf;
            var fl = c.createBiquadFilter(); fl.type = tipo; fl.frequency.value = f; fl.Q.value = q || 0.7;
            var g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
            s.connect(fl); fl.connect(g); g.connect(this.m); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
        },
        tono: function (t, f0, f1, dur, tipo, vol) {
            var c = this.ctx; if (!c || !this.m) return;
            var o = c.createOscillator(), g = c.createGain();
            o.type = tipo || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
            g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
            o.connect(g); g.connect(this.m); o.start(t); o.stop(t + dur + 0.02);
        },
        ahora: function () { return this.ctx ? this.ctx.currentTime + 0.01 : 0; },
        /** Golpe de tambor: `tono` 0 (flojo/grave) … 1 (templado/agudo); `borde` lo vuelve seco y agudo. */
        tambor: function (vel, tono, borde, t) {
            t = t || this.ahora(); vel = vel == null ? 1 : vel; tono = tono == null ? 0.5 : tono;
            var f = 95 + tono * 70 + (borde ? 90 : 0);
            this.tono(t, f * 2.1, f, borde ? 0.16 : 0.34, 'sine', 0.55 * vel);
            this.tono(t, f * 1.1, f * 0.8, borde ? 0.1 : 0.22, 'triangle', 0.25 * vel);
            this.ruido(t, borde ? 0.07 : 0.05, 'highpass', borde ? 2600 : 1400, 0.6, 0.22 * vel);
        },
        maraca: function (vel, f, t) {
            t = t || this.ahora(); vel = vel == null ? 1 : vel; f = f || 5200;
            this.ruido(t, 0.09, 'bandpass', f, 1.2, 0.2 * vel);
            this.ruido(t + 0.045, 0.07, 'bandpass', f * 1.15, 1.2, 0.14 * vel);
        },
        guacha: function (vel, t) {
            t = t || this.ahora(); vel = vel == null ? 1 : vel;
            for (var i = 0; i < 4; i++) this.ruido(t + i * 0.022, 0.03, 'highpass', 3600 + i * 400, 1.4, 0.16 * vel);
        },
        clave: function (vel, alta, t) {
            t = t || this.ahora(); vel = vel == null ? 1 : vel;
            this.tono(t, alta ? 2500 : 1900, alta ? 2300 : 1750, 0.13, 'sine', 0.35 * vel);
            this.ruido(t, 0.02, 'highpass', 4000, 1, 0.12 * vel);
        },
        /** Bajo de acompañamiento: tono grave redondo con un armónico, decae en ~0,3 s. */
        bajo: function (vel, t) {
            t = t || this.ahora(); vel = vel == null ? 1 : vel;
            this.tono(t, 70, 55, 0.3, 'sine', 0.5 * vel);
            this.tono(t, 140, 110, 0.2, 'sine', 0.14 * vel);
        },
        tallar: function () { this.ruido(this.ahora(), 0.06, 'bandpass', 900, 3, 0.25); this.tono(this.ahora(), 380, 300, 0.07, 'square', 0.08); },
        /** Chirrido de la cuerda al tensarse: `k` de 0 a 1 sube el tono de 180 a 420 Hz. */
        estirar: function (k) {
            k = Math.max(0, Math.min(1, k || 0));
            var t = this.ahora(), f = 180 + k * 240;
            this.tono(t, f, f * 1.04, 0.12, 'triangle', 0.14);
            this.ruido(t, 0.08, 'bandpass', f * 4, 4, 0.06);
        },
        /** Tintineo corto de una semilla al caer en el totumo. */
        semilla: function (f) {
            this.ruido(this.ahora(), 0.04, 'bandpass', f || 5200, 2, 0.18);
        },
        /** Frote suave de lija. */
        lija: function () {
            this.ruido(this.ahora(), 0.08, 'bandpass', 1800, 0.9, 0.16);
        },
        /** Tiempo de audio (s) del próximo pulso múltiplo de `cada` corcheas, estrictamente futuro. */
        pulsoSiguiente: function (cada) {
            var c = this.ctx; if (!c) return 0;
            cada = Math.max(1, cada || 1);
            if (!this.ritmo) return c.currentTime + 0.1;
            var p = 60 / this.ritmo.bpm / 2 * cada;
            var k = Math.max(0, Math.floor((c.currentTime - this.t0) / p) + 1);
            return this.t0 + k * p;
        },
        /** Ritmo en bucle: cada capa (tambor, maraca, guacha, clave, bajo) se enciende o se apaga. */
        empezar: function (ritmo) {
            var self = this, c = this.c(); if (!c || this.timer) return;
            this.iniciar(); this.ritmo = ritmo; this.paso = 0; this.t0 = c.currentTime + 0.1; this.proximo = this.t0;
            this.timer = setInterval(function () {
                var dur = 60 / self.ritmo.bpm / 2;
                while (self.proximo < self.ctx.currentTime + 0.15) {
                    var p = self.paso % 8;
                    ['tambor', 'maraca', 'guacha', 'clave', 'bajo'].forEach(function (k) {
                        var v = self.capas[k] ? self.ritmo[k][p] : 0;
                        if (v <= 0) return;
                        if (k === 'tambor') self.tambor(v, 0.7, p % 4 === 2, self.proximo);
                        else if (k === 'maraca') self.maraca(v, self.fMaraca, self.proximo);
                        else if (k === 'guacha') self.guacha(v, self.proximo);
                        else if (k === 'bajo') self.bajo(v, self.proximo);
                        else self.clave(v, p > 3, self.proximo);
                    });
                    self.proximo += dur; self.paso += 1;
                }
            }, 25);
        },
        fase: function () {
            if (!this.ctx || !this.ritmo || !this.timer) return 0;
            var dur = 60 / this.ritmo.bpm / 2;
            return ((this.ctx.currentTime - this.t0) / dur) % 8;
        },
        parar: function () {
            if (this.timer) clearInterval(this.timer);
            this.timer = null; this.capas = {};
        }
    };

    global.PedniaTallerMusica = Mus;
})(window);
