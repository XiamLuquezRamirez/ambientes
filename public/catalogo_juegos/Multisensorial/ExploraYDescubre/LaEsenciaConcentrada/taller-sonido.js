/**
 * PedniaTallerSonido — sonidos sintetizados (WebAudio) de «El taller del perfumista».
 * Pétalos, gotas, prensa, mortero, fuego, cristal, rociador, escáner y la música de la fiesta final.
 * Sin archivos de audio.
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
        petalo: function () { var t = this.ahora(); this.tono(t, 700, 900, 0.1, 'sine', 0.18); this.ruido(t, 0.08, 'highpass', 5000, 0, 0.06); },
        pop: function () { var t = this.ahora(); this.tono(t, 300, 600, 0.08, 'sine', 0.3); },
        gota: function () { var t = this.ahora(); this.tono(t, 1000, 500, 0.1, 'sine', 0.26); this.tono(t + 0.08, 700, 900, 0.08, 'sine', 0.12); },
        prensa: function (k) { var t = this.ahora(); this.tono(t, 90 + k * 40, 70 + k * 40, 0.18, 'sawtooth', 0.1); this.ruido(t, 0.15, 'lowpass', 500, 300, 0.12); },
        mortero: function () { var t = this.ahora(); this.tono(t, 140, 70, 0.14, 'sine', 0.4); this.ruido(t, 0.08, 'bandpass', 900, 500, 0.2); },
        fuego: function () { var t = this.ahora(); this.ruido(t, 0.3, 'bandpass', 1500, 900, 0.14); },
        vierte: function () { var t = this.ahora(); this.ruido(t, 0.8, 'bandpass', 2200, 1600, 0.12); },
        cristal: function () { var t = this.ahora(); this.tono(t, 2400, 2400, 0.5, 'sine', 0.14); this.tono(t, 3600, 3600, 0.3, 'sine', 0.07); },
        tapon: function () { var t = this.ahora(); this.tono(t, 220, 520, 0.07, 'sine', 0.35); this.cristal(); },
        spray: function () { var t = this.ahora(); this.ruido(t, 0.6, 'highpass', 3500, 6500, 0.22); },
        fiu: function () { var t = this.ahora(); this.ruido(t, 0.25, 'bandpass', 700, 2200, 0.2); },
        neutro: function () { var t = this.ahora(); this.tono(t, 220, 340, 0.14, 'triangle', 0.2); this.tono(t + 0.12, 340, 200, 0.18, 'triangle', 0.16); },
        clic: function () { var t = this.ahora(); this.tono(t, 900, 700, 0.05, 'square', 0.12); this.ruido(t, 0.06, 'bandpass', 1800, 1200, 0.18); },
        escaner: function () { var t = this.ahora(); this.tono(t, 300, 1500, 0.7, 'triangle', 0.12); this.ruido(t, 0.7, 'bandpass', 800, 4000, 0.08); },
        tada: function () { var t = this.ahora(); [523, 659, 784, 1047].forEach(function (f, i) { S.tono(t + i * 0.1, f, f, 0.5, 'triangle', 0.22); }); },
        fiesta: function () { var t = this.ahora(); [523, 659, 784, 1047, 1319].forEach(function (f, i) { S.tono(t + i * 0.09, f, f, 0.6, 'sine', 0.2); }); this.spray(); },

        musica: function () {
            var c = this.c(); if (!c) return; this.iniciar();
            if (this.timer) return;
            this.paso = 0; this.activo = true;
            var dur = 60 / 96 / 2, proximo = c.currentTime + 0.1, escala = [392, 440, 523, 587, 659, 784];
            this.timer = global.setInterval(function () {
                if (!S.ctx) return;
                while (proximo < S.ctx.currentTime + 0.3) {
                    var p = S.paso % 6, n = escala[[0, 2, 4, 3, 2, 1][p]];
                    S.tono(proximo, n, n, dur * 1.8, 'sine', 0.14);
                    if (p === 0) S.tono(proximo, 130, 130, dur * 4, 'triangle', 0.14);
                    if (p === 3) S.ruido(proximo, 0.05, 'highpass', 7000, 0, 0.05);
                    proximo += dur; S.paso += 1;
                }
            }, 120);
        },
        parar: function () {
            if (this.timer) { global.clearInterval(this.timer); this.timer = null; }
            this.activo = false;
        }
    };

    global.PedniaTallerSonido = S;
})(typeof window !== 'undefined' ? window : this);
