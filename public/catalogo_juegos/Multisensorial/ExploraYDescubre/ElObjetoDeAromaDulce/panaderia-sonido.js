/**
 * PedniaPanaderiaSonido — sonidos sintetizados (WebAudio) de «La panadería del aroma».
 * Amasar, horno, campanita, olfateo y una musiquita alegre para el final. Sin archivos de audio.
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
            this.m = c.createGain(); this.m.gain.value = 0.8; this.m.connect(c.destination);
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
            var g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
            s.connect(fl); fl.connect(g); g.connect(this.m); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
        },
        tono: function (t, f0, f1, dur, tipo, vol) {
            var c = this.ctx; if (!c || !this.m) return;
            var o = c.createOscillator(), g = c.createGain();
            o.type = tipo || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
            g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
            o.connect(g); g.connect(this.m); o.start(t); o.stop(t + dur + 0.02);
        },
        /** Masa que se amasa: un golpecito blando y grave. */
        amasar: function () { var t = this.ahora(); this.tono(t, 150, 70, 0.16, 'sine', 0.4); this.ruido(t, 0.12, 'lowpass', 500, 200, 0.25); },
        /** Polvito de harina o azúcar que cae. */
        polvo: function () { this.ruido(this.ahora(), 0.35, 'highpass', 3000, 6000, 0.2); },
        /** Chapoteo de ingrediente que cae al bol. */
        plop: function () { var t = this.ahora(); this.tono(t, 420, 160, 0.12, 'sine', 0.4); this.tono(t + 0.05, 560, 240, 0.1, 'sine', 0.25); },
        /** Perilla del horno. */
        perilla: function () { var t = this.ahora(); this.tono(t, 900, 700, 0.05, 'square', 0.12); this.ruido(t, 0.08, 'bandpass', 1800, 1200, 0.2); },
        /** Campanita de «ya está listo». */
        campanita: function () {
            var t = this.ahora();
            [880, 1318, 1760].forEach(function (f, i) { S.tono(t + i * 0.12, f, f * 0.99, 0.9, 'sine', 0.3); });
        },
        /** Olfateo: aire que sube rápido por la nariz; `k` 0..1 = qué tan cerca está el aroma. */
        olfato: function (k) {
            var t = this.ahora();
            this.ruido(t, 0.22, 'bandpass', 700 + k * 900, 1800 + k * 1800, 0.18 + k * 0.2);
            if (k > 0.6) this.tono(t, 700, 1200, 0.2, 'triangle', 0.1);
        },
        /** Suspiro de «mmm»: tono suave que sube. */
        mmm: function () { var t = this.ahora(); this.tono(t, 330, 440, 0.4, 'sine', 0.3); this.tono(t + 0.05, 495, 660, 0.4, 'sine', 0.15); },
        /** Cosa que no es dulce: un «fiu» corto y plano. */
        neutro: function () { var t = this.ahora(); this.tono(t, 260, 200, 0.22, 'triangle', 0.2); },
        /** Mordisco feliz. */
        ñam: function () { var t = this.ahora(); this.ruido(t, 0.06, 'bandpass', 1500, 900, 0.3); this.ruido(t + 0.1, 0.06, 'bandpass', 1500, 900, 0.3); this.tono(t + 0.2, 500, 700, 0.15, 'triangle', 0.2); },

        /** Musiquita alegre en bucle (escala pentatónica) para el final. */
        musica: function () {
            var c = this.c(); if (!c) return; this.iniciar();
            if (this.timer) return;
            var escala = [262, 294, 330, 392, 440, 523, 587, 659];
            var melodia = [0, 2, 4, 2, 5, 4, 2, 0, 3, 4, 5, 7, 5, 4, 2, 4];
            var bajo = [0, 0, 3, 3];
            this.paso = 0; this.activo = true;
            var paso = 0.24;
            var proximo = c.currentTime + 0.1;
            this.timer = global.setInterval(function () {
                if (!S.ctx) return;
                while (proximo < S.ctx.currentTime + 0.3) {
                    var i = S.paso % melodia.length;
                    S.tono(proximo, escala[melodia[i]], escala[melodia[i]], paso * 0.9, 'triangle', 0.18);
                    if (i % 4 === 0) S.tono(proximo, escala[bajo[Math.floor(i / 4)]] / 2, escala[bajo[Math.floor(i / 4)]] / 2, paso * 3.5, 'sine', 0.2);
                    if (i % 2 === 1) S.ruido(proximo, 0.05, 'highpass', 6000, 6000, 0.1);
                    proximo += paso; S.paso += 1;
                }
            }, 120);
        },
        parar: function () {
            if (this.timer) { global.clearInterval(this.timer); this.timer = null; }
            this.activo = false;
        }
    };

    global.PedniaPanaderiaSonido = S;
})(typeof window !== 'undefined' ? window : this);
