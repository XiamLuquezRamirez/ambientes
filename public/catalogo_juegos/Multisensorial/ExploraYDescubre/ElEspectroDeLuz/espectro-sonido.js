/**
 * PedniaEspectroSonido — sonidos sintetizados (WebAudio) de «El laboratorio de la luz».
 * Zumbido de lámpara, gotas, agua, cristalitos por color y una musiquita para el final. Sin archivos de audio.
 */
(function (global) {
    'use strict';

    var NOTAS = [262, 294, 330, 349, 392, 440, 494, 523];   // do re mi fa sol la si do: una por color

    var S = {
        ctx: null, m: null, buf: null, timer: null, paso: 0, activo: false, zum: null,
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
        /** Lámpara que se enciende: clic + zumbido que sube. `k` 0..1 = intensidad. */
        luz: function (k) {
            var t = this.ahora(); k = k == null ? 1 : k;
            this.tono(t, 90 + k * 90, 140 + k * 160, 0.45, 'sawtooth', 0.07 + 0.07 * k);
            this.tono(t, 1200, 1700, 0.08, 'square', 0.08);
        },
        /** Nubecita que se aparta o espejo que encaja: «fiu». */
        fiu: function () { var t = this.ahora(); this.ruido(t, 0.25, 'bandpass', 700, 2200, 0.2); },
        clic: function () { var t = this.ahora(); this.tono(t, 900, 700, 0.05, 'square', 0.12); this.ruido(t, 0.06, 'bandpass', 1800, 1200, 0.18); },
        /** Gota que cae y toca el agua. */
        gota: function () { var t = this.ahora(); this.tono(t, 900, 400, 0.12, 'sine', 0.3); this.tono(t + 0.1, 500, 700, 0.1, 'sine', 0.18); },
        /** Chorro de agua. */
        agua: function () { var t = this.ahora(); this.ruido(t, 0.3, 'bandpass', 2500, 1800, 0.15); },
        /** Una nota por color (i = 0..6) con timbre de cristal. */
        nota: function (i) {
            var t = this.ahora(), f = NOTAS[Math.max(0, Math.min(7, i))];
            this.tono(t, f * 2, f * 2, 0.55, 'sine', 0.22); this.tono(t, f * 4, f * 4, 0.3, 'sine', 0.07);
        },
        /** Arpegio ascendente de los 7 colores. */
        espectro: function () {
            for (var i = 0; i < 7; i++) (function (i) { global.setTimeout(function () { S.nota(i); }, i * 110); })(i);
        },
        /** Barrido del escáner. */
        escaner: function () { var t = this.ahora(); this.tono(t, 300, 1500, 0.7, 'triangle', 0.12); this.ruido(t, 0.7, 'bandpass', 800, 4000, 0.08); },
        tada: function () {
            var t = this.ahora();
            [523, 659, 784, 1047].forEach(function (f, i) { S.tono(t + i * 0.1, f, f, 0.5, 'triangle', 0.22); });
        },
        /** Respuesta amable cuando no es: «boing» corto. */
        neutro: function () { var t = this.ahora(); this.tono(t, 220, 340, 0.14, 'triangle', 0.2); this.tono(t + 0.12, 340, 200, 0.18, 'triangle', 0.16); },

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

    global.PedniaEspectroSonido = S;
})(typeof window !== 'undefined' ? window : this);
