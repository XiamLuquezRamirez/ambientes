/**
 * PedniaHeladeriaSonido — sonidos sintetizados (WebAudio) de «La heladería».
 * Bola que cae, cristalitos de hielo, congelador, sirope, mordisco y una musiquita alegre. Sin archivos de audio.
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
        /** Bola de helado que cae en el cono: «plop» blando. */
        plop: function () { var t = this.ahora(); this.tono(t, 420, 160, 0.12, 'sine', 0.4); this.tono(t + 0.05, 560, 240, 0.1, 'sine', 0.25); },
        /** Cucharón que saca la bola. */
        sacar: function () { var t = this.ahora(); this.ruido(t, 0.1, 'bandpass', 900, 500, 0.22); this.tono(t + 0.05, 300, 480, 0.1, 'triangle', 0.18); },
        /** Manivela que gira: matraca corta. */
        manivela: function () { var t = this.ahora(); this.ruido(t, 0.04, 'bandpass', 2200, 1600, 0.2); this.tono(t, 700, 600, 0.05, 'square', 0.07); },
        /** Cristalitos de hielo: tintineo agudo. */
        cristal: function () {
            var t = this.ahora();
            [2093, 2637, 3136].forEach(function (f, i) { S.tono(t + i * 0.05, f, f * 0.98, 0.35, 'sine', 0.16); });
        },
        /** Crujido de hielo al frotar. */
        crujir: function () { var t = this.ahora(); this.ruido(t, 0.08, 'highpass', 3500, 5000, 0.24); this.tono(t, 1800, 1200, 0.05, 'square', 0.05); },
        /** Se cierra la puerta del congelador: golpe seco + soplido helado. */
        puerta: function () { var t = this.ahora(); this.tono(t, 140, 70, 0.14, 'sine', 0.4); this.ruido(t + 0.05, 0.5, 'highpass', 2500, 6000, 0.18); },
        /** Soplido frío que se enfría. */
        congelar: function () { var t = this.ahora(); this.ruido(t, 0.7, 'bandpass', 6000, 1500, 0.2); this.tono(t, 1500, 900, 0.6, 'triangle', 0.07); },
        /** Chorrito de sirope. */
        glug: function () { var t = this.ahora(); this.tono(t, 260, 380, 0.14, 'sine', 0.3); this.tono(t + 0.12, 300, 440, 0.14, 'sine', 0.24); this.tono(t + 0.24, 340, 500, 0.12, 'sine', 0.2); },
        /** Chispitas que caen. */
        chispas: function () { var t = this.ahora(); for (var i = 0; i < 4; i++) this.ruido(t + i * 0.06, 0.05, 'highpass', 5000 + i * 700, 6000, 0.12); },
        campanita: function () {
            var t = this.ahora();
            [880, 1318, 1760].forEach(function (f, i) { S.tono(t + i * 0.12, f, f * 0.99, 0.9, 'sine', 0.3); });
        },
        /** «Mmm» de gusto. */
        mmm: function () { var t = this.ahora(); this.tono(t, 330, 440, 0.4, 'sine', 0.3); this.tono(t + 0.05, 495, 660, 0.4, 'sine', 0.15); },
        /** Cosa que no se come: «boing» corto y gracioso. */
        neutro: function () { var t = this.ahora(); this.tono(t, 200, 330, 0.16, 'triangle', 0.22); this.tono(t + 0.14, 330, 180, 0.18, 'triangle', 0.18); },
        /** Mordisco feliz. */
        ñam: function () { var t = this.ahora(); this.ruido(t, 0.06, 'bandpass', 1500, 900, 0.3); this.ruido(t + 0.1, 0.06, 'bandpass', 1500, 900, 0.3); this.tono(t + 0.2, 500, 700, 0.15, 'triangle', 0.2); },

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

    global.PedniaHeladeriaSonido = S;
})(typeof window !== 'undefined' ? window : this);
