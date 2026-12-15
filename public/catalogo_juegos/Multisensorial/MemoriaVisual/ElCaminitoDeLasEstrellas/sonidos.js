/**
 * SonidosCaminito — efectos sintetizados con Web Audio para «El Caminito de las Estrellas 3D» (sin archivos).
 * Un solo AudioContext; VolumenPolimotor (comun/volumen.js) lo engancha a sus canales de fondo y efectos.
 * Todo es breve y suave (3-4 años): el error es un «bup» grave y amable. El ding del paso 2 suena una quinta más alto
 * que el del paso 1, para que el oído también recuerde el orden.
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
    function ruido(op) {
        if (!iniciar() || nivel() <= 0) return;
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
    }
    function acorde(notas, op) { notas.forEach(function (f, i) { tono(Object.assign({ f0: f, retardo: (op.paso || 0) * i + (op.retardo || 0) }, op, { retardo: (op.paso || 0) * i + (op.retardo || 0) })); }); }

    const S = {
        desbloquear: function () { iniciar(); if (ctx && ctx.state === "suspended") ctx.resume(); },
        reanudar: function () { if (ctx && ctx.state === "suspended") ctx.resume(); },
        agachar: function (on) { agachado = !!on; },
        volumen: function (n) { vol = Math.max(0, Math.min(1, Number(n) / 100)); },
        silenciar: function (b) { mudo = !!b; },
        detenerTodo: function () { vivos.forEach(function (n) { try { n.stop(); } catch (e) { /* ya paró */ } }); vivos.clear(); },

        /** Ding mágico: el del paso 2 (k = 1) suena una quinta más alto. */
        ding: function (k) {
            const f = k ? 1175 : 784;
            tono({ onda: "sine", f0: f, dur: 0.9, vol: 0.2 });
            tono({ onda: "sine", f0: f * 2, dur: 0.6, vol: 0.06, retardo: 0.02 });
            tono({ onda: "triangle", f0: f * 1.5, dur: 0.5, vol: 0.04, retardo: 0.06 });
        },
        aparece: function (i) { tono({ onda: "triangle", f0: 520 + (i || 0) * 120, f1: 880 + (i || 0) * 140, dur: 0.2, vol: 0.12 }); },
        toque: function () { tono({ onda: "sine", f0: 880, f1: 1320, dur: 0.1, vol: 0.1 }); },
        nombra: function () { acorde([660, 880], { onda: "sine", dur: 0.25, vol: 0.06, paso: 0.08 }); },
        confirma: function (k) { acorde(k ? [659, 880, 1175] : [523, 659, 784], { onda: "triangle", dur: 0.35, vol: 0.13, paso: 0.07 }); },
        acierto: function () {
            acorde([523, 659, 784, 1047], { onda: "triangle", dur: 0.4, vol: 0.15, paso: 0.09 });
            acorde([1568, 2093], { onda: "sine", dur: 0.5, vol: 0.05, paso: 0.1, retardo: 0.36 });
        },
        bup: function () { tono({ onda: "sine", f0: 330, f1: 220, dur: 0.28, vol: 0.12 }); tono({ onda: "sine", f0: 260, f1: 240, dur: 0.18, vol: 0.06, retardo: 0.2 }); },
        salto: function () { tono({ onda: "sine", f0: 260, f1: 620, dur: 0.22, vol: 0.12 }); },
        cae: function () { tono({ onda: "sine", f0: 140, f1: 90, dur: 0.12, vol: 0.14 }); ruido({ f0: 2400, f1: 5000, dur: 0.35, vol: 0.04, filtro: "highpass" }); },
        saltito: function () { tono({ onda: "triangle", f0: 700, f1: 1100, dur: 0.15, vol: 0.08 }); },
        /** Pisada del nivel 2: «pum» (k = 1, el segundo toque, un poco más alto). */
        pum: function (k) { tono({ onda: "sine", f0: k ? 200 : 160, f1: 70, dur: 0.18, vol: 0.2 }); ruido({ f0: 400, dur: 0.1, vol: 0.06, filtro: "lowpass" }); },
        campanitas: function () { for (let i = 0; i < 7; i++) tono({ onda: "sine", f0: 1300 + i * 180, dur: 0.3, vol: 0.05, retardo: i * 0.07 }); },
        whoosh: function () { ruido({ f0: 500, f1: 2200, dur: 0.45, vol: 0.1, filtro: "bandpass", q: 1.2 }); },
        sacude: function () { for (let i = 0; i < 5; i++) ruido({ f0: 900, dur: 0.07, vol: 0.06, filtro: "bandpass", q: 2, retardo: i * 0.09 }); },
        despliega: function () { ruido({ f0: 300, f1: 1400, dur: 1.2, vol: 0.08, filtro: "bandpass", q: 0.8 }); },
        insignia: function () {
            acorde([659, 784, 988, 1319], { onda: "triangle", dur: 0.5, vol: 0.14, paso: 0.12 });
            acorde([1319, 1568, 1976], { onda: "sine", dur: 0.7, vol: 0.06, paso: 0.08, retardo: 0.55 });
        },
        fiesta: function () {
            [523, 659, 784, 1047, 784, 1047, 1319, 1568].forEach(function (f, i) { tono({ onda: "triangle", f0: f, dur: 0.32, vol: 0.12, retardo: i * 0.16 }); });
            [262, 330, 392, 523].forEach(function (f, i) { tono({ onda: "sine", f0: f, dur: 0.6, vol: 0.07, retardo: i * 0.32 }); });
            for (let i = 0; i < 12; i++) tono({ onda: "sine", f0: 1500 + Math.random() * 1500, dur: 0.15, vol: 0.035, retardo: 1.3 + i * 0.09 });
        },
        medalla: function () { acorde([784, 988, 1175, 1568, 1976], { onda: "sine", dur: 0.9, vol: 0.09, paso: 0.1 }); },
        paso: function () { tono({ onda: "sine", f0: 150, f1: 110, dur: 0.07, vol: 0.05 }); }
    };
    raiz.SonidosCaminito = S;
})(window);
