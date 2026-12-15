/**
 * SonidosToque — efectos sintetizados con Web Audio para «El Toque Mágico 3D — ¿Qué Cambió?» (sin archivos).
 * Un solo AudioContext; VolumenPolimotor (comun/volumen.js) lo engancha a sus canales de fondo y efectos.
 * Todo es breve y suave (niños de 3-4 años): nada estridente para los errores.
 */
(function (raiz) {
    "use strict";
    let ctx = null, salida = null, vol = 1, mudo = false, agachado = false;
    const vivos = new Set();

    function iniciar() {
        if (ctx) return ctx;
        const AC = raiz.AudioContext || raiz.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        salida = ctx.createGain();
        salida.gain.value = 0.9;
        salida.connect(ctx.destination);
        return ctx;
    }
    function nivel() { return mudo ? 0 : vol * (agachado ? 0.7 : 1); }
    function ahora() { return ctx ? ctx.currentTime : 0; }

    /** Tono con envolvente. tipo de onda, frecuencia inicial y final, duración, volumen, retardo. */
    function tono(op) {
        if (!iniciar() || nivel() <= 0) return;
        const t = ahora() + (op.retardo || 0);
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = op.onda || "sine";
        o.frequency.setValueAtTime(op.f0, t);
        if (op.f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, op.f1), t + op.dur);
        const v = (op.vol || 0.2) * nivel();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + (op.ataque || 0.01));
        g.gain.exponentialRampToValueAtTime(0.0001, t + op.dur);
        o.connect(g); g.connect(salida);
        o.start(t); o.stop(t + op.dur + 0.05);
        vivos.add(o);
        o.onended = function () { vivos.delete(o); };
    }
    /** Ruido filtrado (soplo, puff, agua). */
    function ruido(op) {
        if (!iniciar() || nivel() <= 0) return null;
        const t = ahora() + (op.retardo || 0);
        const n = Math.floor(ctx.sampleRate * op.dur);
        const b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
        const s = ctx.createBufferSource(); s.buffer = b;
        const f = ctx.createBiquadFilter(); f.type = op.filtro || "bandpass";
        f.frequency.setValueAtTime(op.f0 || 1200, t);
        if (op.f1) f.frequency.exponentialRampToValueAtTime(op.f1, t + op.dur);
        f.Q.value = op.q || 1;
        const g = ctx.createGain();
        const v = (op.vol || 0.2) * nivel();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + (op.ataque || 0.05));
        g.gain.exponentialRampToValueAtTime(0.0001, t + op.dur);
        s.connect(f); f.connect(g); g.connect(salida);
        s.start(t); s.stop(t + op.dur + 0.05);
        vivos.add(s);
        s.onended = function () { vivos.delete(s); };
        return s;
    }
    function acorde(notas, op) { notas.forEach(function (f, i) { tono(Object.assign({ f0: f, retardo: (op.paso || 0) * i }, op)); }); }

    const S = {
        desbloquear: function () { iniciar(); if (ctx && ctx.state === "suspended") ctx.resume(); },
        reanudar: function () { if (ctx && ctx.state === "suspended") ctx.resume(); },
        agachar: function (on) { agachado = !!on; },
        volumen: function (n) { vol = Math.max(0, Math.min(1, Number(n) / 100)); },
        silenciar: function (b) { mudo = !!b; },
        detenerTodo: function () { vivos.forEach(function (n) { try { n.stop(); } catch (e) { /* ya paró */ } }); vivos.clear(); },

        aparece: function (i) { tono({ onda: "triangle", f0: 520 + (i || 0) * 130, f1: 900 + (i || 0) * 160, dur: 0.22, vol: 0.16 }); },
        toque: function () { tono({ onda: "sine", f0: 880, f1: 1320, dur: 0.12, vol: 0.12 }); },
        nombra: function (i) { tono({ onda: "sine", f0: 660 + (i || 0) * 110, dur: 0.18, vol: 0.08 }); },
        puff: function () {
            ruido({ f0: 900, f1: 300, dur: 0.7, vol: 0.35, filtro: "lowpass", ataque: 0.04 });
            tono({ onda: "sine", f0: 220, f1: 90, dur: 0.4, vol: 0.18 });
        },
        magia: function () {
            for (let i = 0; i < 9; i++) tono({ onda: "sine", f0: 1200 + Math.random() * 1600, dur: 0.25, vol: 0.06, retardo: i * 0.08 });
            ruido({ f0: 3000, f1: 6000, dur: 1.2, vol: 0.06, filtro: "highpass" });
        },
        revela: function () { acorde([784, 988, 1175], { onda: "triangle", dur: 0.35, vol: 0.1, paso: 0.07 }); },
        acierto: function () {
            acorde([523, 659, 784, 1047], { onda: "triangle", dur: 0.4, vol: 0.16, paso: 0.09 });
            acorde([1568, 2093], { onda: "sine", dur: 0.5, vol: 0.06, paso: 0.1, retardo: 0.36 });
        },
        /** error suave: «goma estirada» (globo), «hoja» (flor), «risita» (animal), «clic» (máquina). */
        error: function (tipo) {
            if (tipo === "goma") { tono({ onda: "sawtooth", f0: 240, f1: 340, dur: 0.18, vol: 0.06 }); tono({ onda: "sawtooth", f0: 330, f1: 200, dur: 0.25, vol: 0.06, retardo: 0.17 }); return; }
            if (tipo === "risita") { [0, 1, 2].forEach(function (i) { tono({ onda: "triangle", f0: 700 - i * 40, f1: 900 - i * 40, dur: 0.09, vol: 0.09, retardo: i * 0.11 }); }); return; }
            if (tipo === "clic") { tono({ onda: "square", f0: 300, f1: 180, dur: 0.12, vol: 0.05 }); tono({ onda: "sine", f0: 520, dur: 0.3, vol: 0.06, retardo: 0.15 }); return; }
            tono({ onda: "sine", f0: 420, f1: 300, dur: 0.3, vol: 0.1 });
        },
        boing: function () { tono({ onda: "sine", f0: 180, f1: 520, dur: 0.18, vol: 0.14 }); tono({ onda: "sine", f0: 520, f1: 260, dur: 0.25, vol: 0.1, retardo: 0.16 }); },
        pop: function () { ruido({ f0: 1800, dur: 0.12, vol: 0.3, filtro: "bandpass", q: 0.8, ataque: 0.005 }); tono({ onda: "sine", f0: 900, f1: 200, dur: 0.12, vol: 0.12 }); },
        confeti: function () { for (let i = 0; i < 6; i++) tono({ onda: "triangle", f0: 1400 + Math.random() * 900, dur: 0.12, vol: 0.05, retardo: i * 0.05 }); },
        riego: function () { ruido({ f0: 2400, f1: 1800, dur: 0.35, vol: 0.07, filtro: "bandpass", q: 2 }); },
        frote: function () { ruido({ f0: 4200, dur: 0.12, vol: 0.05, filtro: "highpass" }); tono({ onda: "sine", f0: 1600 + Math.random() * 800, dur: 0.1, vol: 0.03 }); },
        whoosh: function () { ruido({ f0: 500, f1: 2200, dur: 0.45, vol: 0.12, filtro: "bandpass", q: 1.2 }); },
        maquina: function () {
            for (let i = 0; i < 10; i++) tono({ onda: "square", f0: 120 + (i % 2) * 40, dur: 0.08, vol: 0.04, retardo: i * 0.12 });
            tono({ onda: "sawtooth", f0: 110, f1: 440, dur: 1.2, vol: 0.05 });
            S.magia();
        },
        engranaje: function () { tono({ onda: "square", f0: 160, dur: 0.06, vol: 0.04 }); },
        insignia: function () {
            acorde([659, 784, 988, 1319], { onda: "triangle", dur: 0.5, vol: 0.15, paso: 0.12 });
            acorde([1319, 1568, 1976], { onda: "sine", dur: 0.7, vol: 0.07, paso: 0.08, retardo: 0.55 });
        },
        fiesta: function () {
            [523, 659, 784, 1047, 784, 1047, 1319].forEach(function (f, i) { tono({ onda: "triangle", f0: f, dur: 0.3, vol: 0.12, retardo: i * 0.14 }); });
            for (let i = 0; i < 12; i++) tono({ onda: "sine", f0: 1500 + Math.random() * 1500, dur: 0.15, vol: 0.04, retardo: 1 + i * 0.09 });
        },
        paso: function () { tono({ onda: "sine", f0: 150, f1: 110, dur: 0.07, vol: 0.05 }); }
    };
    raiz.SonidosToque = S;
})(window);
