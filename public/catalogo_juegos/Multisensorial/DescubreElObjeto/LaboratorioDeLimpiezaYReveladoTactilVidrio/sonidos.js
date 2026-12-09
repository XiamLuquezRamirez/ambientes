/**
 * SonidosLimpieza — efectos del «Laboratorio de Limpieza y Revelado Táctil», sintetizados con Web Audio (sin archivos).
 * Misma base que los de «Descifrando la Pista de la Corteza» (tono, soplo, cascabel, dos buses para Polimotor/comun/volumen.js),
 * con los efectos propios del laboratorio. Nada estridente y nada que suene a vidrio que se rompe; cada efecto tiene su tope
 * de repetición para que frotar sin parar no sature.
 *
 *   schwik       el paño, la escobilla o la esponja pasan por el vidrio (¡schwik-schwik!).
 *   glimmer      destellitos cristalinos en lo que ya quedó limpio.
 *   escobilla    chirrido de goma del limpiaparabrisas.          raspar / hielo   la rasqueta y los trocitos de escarcha.
 *   chapoteo     la esponja entra a la cubeta.  burbujas  espuma al frotar.  seca  la esponja ya no tiene agua.
 *   revelado     la suciedad se desvanece y el vidrio brilla (barrido + arpegio + prisma).
 *   bandeja      la bandeja de fichas sube.     elegir    una ficha se levanta.     material(id)   golpecito de cada material.
 *   encaje       el vidrio encaja en el marco (¡clac! + campanas cristalinas).      opaco   la luz choca con un material opaco.
 *   pulso, ayuda, triunfal.
 */
(function (global) {
    "use strict";

    var ctx = null, maestro = null, busFondo = null, busEfectos = null, ruido = null;
    var nivelFondo = 0.14, nivelEfectos = 0.85, mudo = false;
    var ultimo = {};

    function crear() {
        if (ctx) return ctx;
        var AC = global.AudioContext || global.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        var comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14; comp.ratio.value = 6;
        maestro = ctx.createGain(); maestro.gain.value = 1;
        busFondo = ctx.createGain(); busFondo.gain.value = nivelFondo;
        busEfectos = ctx.createGain(); busEfectos.gain.value = nivelEfectos;
        busFondo.connect(maestro); busEfectos.connect(comp); comp.connect(maestro); maestro.connect(ctx.destination);
        ruido = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
        var d = ruido.getChannelData(0);
        for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        return ctx;
    }
    function ahora() { return ctx ? ctx.currentTime : 0; }
    function listo() { return !!(crear() && ctx.state === "running" && !mudo); }
    function libre(n, ms) { var t = Date.now(); if (ultimo[n] && t - ultimo[n] < ms) return false; ultimo[n] = t; return true; }

    function tono(f, dur, o) {
        if (!listo()) return;
        o = o || {};
        var t = ahora() + (o.retraso || 0);
        var os = ctx.createOscillator(), g = ctx.createGain();
        os.type = o.tipo || "sine";
        os.frequency.setValueAtTime(f, t);
        if (o.hasta) os.frequency.exponentialRampToValueAtTime(o.hasta, t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(o.vol || 0.3, t + (o.ataque || 0.01));
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        os.connect(g); g.connect(busEfectos);
        os.start(t); os.stop(t + dur + 0.05);
    }
    function soplo(dur, o) {
        if (!listo()) return;
        o = o || {};
        var t = ahora() + (o.retraso || 0);
        var s = ctx.createBufferSource(); s.buffer = ruido;
        s.playbackRate.value = o.rate || 1;
        var fl = ctx.createBiquadFilter(); fl.type = o.filtro || "bandpass";
        fl.frequency.setValueAtTime(o.f || 2000, t);
        if (o.hasta) fl.frequency.exponentialRampToValueAtTime(o.hasta, t + dur);
        fl.Q.value = o.q || 1.2;
        var g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(o.vol || 0.3, t + (o.ataque || 0.01));
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        s.connect(fl); fl.connect(g); g.connect(busEfectos);
        s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
    }
    function cascabel(base, retraso, vol) {
        [1, 1.5, 2.01, 2.99].forEach(function (k, i) { tono(base * k, 0.5 - i * 0.08, { vol: (vol || 0.16) / (i + 1), retraso: (retraso || 0) + i * 0.006 }); });
    }

    // ------------------------------------------------------------------ limpieza

    /** ¡Schwik-schwik!: dos roces cortos (ida y vuelta) sobre una superficie lisa. */
    function schwik() {
        if (!libre("schwik", 300)) return;
        var f = 2200 + Math.random() * 900;
        soplo(0.13, { f: f, hasta: f * 1.8, q: 1.6, vol: 0.12, ataque: 0.03 });
        soplo(0.12, { f: f * 1.6, hasta: f, q: 1.6, vol: 0.09, ataque: 0.03, retraso: 0.15 });
    }
    /** ¡Glimmer!: tres campanitas agudas que suben. */
    function glimmer() {
        if (!libre("glimmer", 900)) return;
        var b = 1760 + Math.random() * 400;
        [1, 1.26, 1.5].forEach(function (k, i) { tono(b * k, 0.32, { tipo: "sine", vol: 0.05, retraso: i * 0.06 }); });
        tono(b * 2, 0.5, { tipo: "triangle", vol: 0.025, retraso: 0.2 });
    }
    /** Chirrido de goma de la escobilla (k 0..1 = velocidad). */
    function escobilla(k) {
        if (!libre("escobilla", 230)) return;
        var f = 520 + (k || 0) * 380;
        tono(f, 0.16, { tipo: "triangle", hasta: f * 1.2, vol: 0.035, ataque: 0.03 });
        soplo(0.18, { f: 1500, hasta: 2400, q: 2, vol: 0.08, ataque: 0.04 });
    }
    /** La rasqueta raspa la escarcha. */
    function raspar() {
        if (!libre("raspar", 160)) return;
        soplo(0.14, { f: 3600 + Math.random() * 1200, q: 3.5, vol: 0.09, ataque: 0.02 });
        soplo(0.05, { f: 6000, q: 5, vol: 0.04, retraso: 0.05 });
    }
    /** Trocitos de hielo que caen. */
    function hielo() {
        if (!libre("hielo", 420)) return;
        for (var i = 0; i < 4; i++) tono(2600 + Math.random() * 1600, 0.07, { tipo: "sine", vol: 0.04, retraso: 0.05 + i * 0.07 + Math.random() * 0.03 });
    }
    /** La esponja entra a la cubeta. */
    function chapoteo() {
        if (!libre("chapoteo", 500)) return;
        soplo(0.35, { f: 900, hasta: 300, filtro: "lowpass", vol: 0.25, ataque: 0.01 });
        tono(320, 0.12, { tipo: "sine", hasta: 760, vol: 0.12, retraso: 0.04 });
        tono(420, 0.1, { tipo: "sine", hasta: 980, vol: 0.08, retraso: 0.16 });
        for (var i = 0; i < 4; i++) tono(700 + Math.random() * 700, 0.06, { tipo: "sine", hasta: 1400, vol: 0.05, retraso: 0.25 + i * 0.06 });
    }
    /** Espuma al frotar con la esponja: plops de burbujas. */
    function burbujas() {
        if (!libre("burbujas", 260)) return;
        for (var i = 0; i < 3; i++) tono(600 + Math.random() * 900, 0.05, { tipo: "sine", hasta: 1500, vol: 0.05, retraso: i * 0.07 });
    }
    /** La esponja se secó. */
    function seca() {
        if (!libre("seca", 900)) return;
        tono(440, 0.25, { tipo: "triangle", hasta: 300, vol: 0.06, ataque: 0.03 });
        tono(330, 0.3, { tipo: "triangle", hasta: 220, vol: 0.05, retraso: 0.2 });
    }

    // ------------------------------------------------------------------ revelado, fichas y respuesta

    /** La suciedad se desvanece y el vidrio brilla: barrido ascendente, arpegio y prisma. */
    function revelado() {
        if (!libre("revelado", 1200)) return;
        soplo(0.9, { f: 600, hasta: 5200, q: 0.8, vol: 0.1, ataque: 0.25 });
        [784, 988, 1175, 1568, 1976, 2349].forEach(function (f, i) { tono(f, 0.55, { tipo: "triangle", vol: 0.08, retraso: 0.25 + i * 0.09 }); });
        cascabel(2637, 0.85, 0.09);
        tono(392, 1.3, { tipo: "sine", vol: 0.06, ataque: 0.3, retraso: 0.2 });
    }
    /** La bandeja sube del laboratorio. */
    function bandeja() {
        if (!libre("bandeja", 600)) return;
        tono(140, 0.5, { tipo: "triangle", hasta: 260, vol: 0.06, ataque: 0.08 });
        soplo(0.5, { f: 700, hasta: 1500, q: 1.5, vol: 0.05, ataque: 0.1 });
        tono(660, 0.18, { tipo: "sine", vol: 0.06, retraso: 0.5 });
    }
    function elegir() { if (!libre("elegir", 150)) return; tono(520, 0.15, { tipo: "sine", hasta: 880, vol: 0.09 }); }
    /** Golpecito de cada material al levantarlo. */
    function material(id) {
        if (!libre("material", 140)) return;
        if (id === "vidrio") { tono(2093, 0.5, { vol: 0.08 }); tono(3136, 0.4, { vol: 0.04, retraso: 0.01 }); return; }
        if (id === "metal") { tono(880, 0.5, { tipo: "triangle", vol: 0.06 }); tono(1320 * 1.07, 0.4, { vol: 0.03 }); return; }
        if (id === "madera") { tono(420, 0.08, { tipo: "triangle", hasta: 300, vol: 0.18 }); soplo(0.04, { f: 1200, q: 3, vol: 0.1 }); return; }
        if (id === "carton") { soplo(0.09, { f: 600, hasta: 300, filtro: "lowpass", vol: 0.18 }); return; }
        tono(230, 0.08, { tipo: "triangle", hasta: 120, vol: 0.2 }); soplo(0.05, { f: 1800, q: 3, vol: 0.14 });
    }
    /** ¡Clac! del vidrio que encaja y campanas cristalinas (chime-glimmer). */
    function encaje() {
        if (!libre("encaje", 900)) return;
        tono(300, 0.08, { tipo: "triangle", hasta: 150, vol: 0.2 });
        soplo(0.05, { f: 2600, q: 3, vol: 0.12 });
        [1318, 1568, 2093, 2637, 3136].forEach(function (f, i) { tono(f, 0.7, { tipo: "sine", vol: 0.07, retraso: 0.12 + i * 0.08 }); });
        cascabel(2093, 0.55, 0.1);
        soplo(1.0, { f: 4000, hasta: 7000, q: 0.7, vol: 0.04, ataque: 0.3, retraso: 0.3 });
    }
    /** La luz choca con un material opaco: golpe sordo y una onda que baja, amable. */
    function opaco() {
        if (!libre("opaco", 500)) return;
        tono(180, 0.22, { tipo: "sine", hasta: 110, vol: 0.12 });
        tono(660, 0.5, { tipo: "sine", hasta: 440, vol: 0.06, ataque: 0.06, retraso: 0.12 });
        soplo(0.4, { f: 1600, hasta: 600, filtro: "lowpass", vol: 0.05, ataque: 0.08, retraso: 0.1 });
    }
    function pulso() { if (!libre("pulso", 300)) return; tono(200, 0.4, { tipo: "sine", hasta: 300, vol: 0.08, ataque: 0.05 }); }
    function ayuda() { if (!libre("ayuda", 900)) return; tono(988, 0.25, { tipo: "sine", vol: 0.06 }); tono(1318, 0.3, { tipo: "sine", vol: 0.05, retraso: 0.14 }); }
    function triunfal() {
        if (!libre("triunfal", 1000)) return;
        [523, 659, 784, 1046, 1318, 1568].forEach(function (f, i) { tono(f, 0.55, { tipo: "triangle", vol: 0.12, retraso: i * 0.12 }); });
        cascabel(2093, 0.8, 0.12);
        tono(262, 1.4, { tipo: "sine", vol: 0.08, ataque: 0.2, retraso: 0.2 });
    }

    // ------------------------------------------------------------------ volumen (comun/volumen.js)

    function desbloquear() { try { if (crear() && ctx.state === "suspended") ctx.resume(); } catch (e) { /* sin audio */ } }
    function volumenFondo(p) { nivelFondo = Math.max(0, Math.min(100, Number(p) || 0)) / 100 * 0.7; if (busFondo) busFondo.gain.setTargetAtTime(nivelFondo, ahora(), 0.08); }
    function volumenEfectos(p) { nivelEfectos = Math.max(0, Math.min(100, Number(p) || 0)) / 100; if (busEfectos) busEfectos.gain.setTargetAtTime(nivelEfectos, ahora(), 0.08); }
    function silenciar(on) { mudo = !!on; if (maestro) maestro.gain.setTargetAtTime(mudo ? 0 : 1, ahora(), 0.05); }
    function agachar(on) { if (busEfectos) busEfectos.gain.setTargetAtTime(on ? nivelEfectos * 0.6 : nivelEfectos, ahora(), 0.15); }
    function detenerTodo() { silenciar(true); }
    function reanudar() { desbloquear(); silenciar(false); }

    global.SonidosLimpieza = {
        schwik: schwik, glimmer: glimmer, escobilla: escobilla, raspar: raspar, hielo: hielo, chapoteo: chapoteo, burbujas: burbujas, seca: seca,
        revelado: revelado, bandeja: bandeja, elegir: elegir, material: material, encaje: encaje, opaco: opaco, pulso: pulso, ayuda: ayuda, triunfal: triunfal,
        desbloquear: desbloquear, volumenFondo: volumenFondo, volumenEfectos: volumenEfectos, silenciar: silenciar,
        agachar: agachar, detenerTodo: detenerTodo, reanudar: reanudar,
        get contexto() { return ctx; }
    };
})(typeof window !== "undefined" ? window : globalThis);
