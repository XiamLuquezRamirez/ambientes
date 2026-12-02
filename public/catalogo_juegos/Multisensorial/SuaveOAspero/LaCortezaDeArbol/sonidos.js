/**
 * SonidosCorteza — efectos de «¡La Corteza de Árbol!» sintetizados con Web Audio (window.SonidosCorteza).
 * Dos buses (fondo y efectos) para comun/volumen.js; cada efecto tiene su tope de repetición para no saturar:
 * el ¡croc-rasch! de la corteza suena al ritmo del dedo, con tope de repetición.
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
        // ruido blanco reutilizable (2 s)
        ruido = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
        var d = ruido.getChannelData(0);
        for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        return ctx;
    }
    function ahora() { return ctx ? ctx.currentTime : 0; }
    function listo() { return !!(crear() && ctx.state === "running" && !mudo); }
    function libre(n, ms) { var t = Date.now(); if (ultimo[n] && t - ultimo[n] < ms) return false; ultimo[n] = t; return true; }

    /** Tono con envolvente. */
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

    /** Ráfaga de ruido filtrado (raspados, soplidos, golpecitos). */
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

    // ------------------------------------------------------------------ fricción y lija

    /** ¡Rasc-rasc!: dos raspones granulados; v (0..1) = velocidad del dedo. */
    function rascRasc(v) {
        v = Math.max(0, Math.min(1, Number(v) || 0.5));
        if (!libre("rascRasc", 230)) return;
        var vol = 0.12 + v * 0.18;
        soplo(0.09, { f: 2600 + v * 1800, q: 2.5, vol: vol, rate: 0.8 });
        soplo(0.11, { f: 3400 + v * 1600, q: 2, vol: vol * 0.9, retraso: 0.11, rate: 0.9 });
        for (var i = 0; i < 4; i++) soplo(0.02, { f: 5200, q: 6, vol: vol * 0.6, retraso: i * 0.05 });
    }
    function rasp() { if (libre("rasp", 200)) soplo(0.12, { f: 2400, q: 1.8, vol: 0.16 }); }
    function rasc(v) { if (libre("rasc", 120)) soplo(0.06, { f: 3000, q: 3, vol: 0.08 + (v || 0.5) * 0.08 }); }
    function pulir() { if (libre("pulir", 300)) soplo(0.45, { f: 1800, hasta: 4200, q: 1.5, vol: 0.12, ataque: 0.08 }); }
    function pffDing() {
        soplo(0.35, { f: 900, hasta: 300, filtro: "lowpass", vol: 0.3, ataque: 0.02 });
        tono(1568, 0.9, { vol: 0.28, retraso: 0.22 });
        tono(2349, 0.8, { vol: 0.16, retraso: 0.24 });
        tono(3136, 0.6, { vol: 0.08, retraso: 0.26 });
    }
    function deslizarMetal() {
        soplo(0.9, { f: 3800, hasta: 1500, q: 4, vol: 0.12, ataque: 0.1 });
        tono(620, 0.8, { tipo: "triangle", hasta: 420, vol: 0.05, ataque: 0.1 });
    }
    function energia() {
        tono(220, 0.7, { tipo: "sawtooth", hasta: 880, vol: 0.06, ataque: 0.05 });
        tono(440, 0.6, { tipo: "sine", hasta: 1320, vol: 0.12, ataque: 0.05, retraso: 0.08 });
    }
    function amolar(v) {
        if (!libre("amolar", 140)) return;
        soplo(0.14, { f: 4200 + (v || 0.5) * 2000, q: 5, vol: 0.1 + (v || 0.5) * 0.08 });
        tono(180 + (v || 0.5) * 120, 0.14, { tipo: "sawtooth", vol: 0.03 });
    }

    // ------------------------------------------------------------------ las otras cualidades

    function fluff() { if (libre("fluff", 260)) soplo(0.3, { f: 700, filtro: "lowpass", vol: 0.1, ataque: 0.08 }); }
    function fiu() { if (libre("fiu", 300)) tono(1300, 0.3, { hasta: 2600, vol: 0.12 }); }
    function tac() { if (libre("tac", 90)) { tono(320, 0.08, { tipo: "triangle", hasta: 160, vol: 0.25 }); soplo(0.04, { f: 1200, vol: 0.12 }); } }
    function squeak() { if (libre("squeak", 320)) tono(520, 0.25, { tipo: "triangle", hasta: 260, vol: 0.14 }); }
    function corteza() { if (libre("corteza", 180)) soplo(0.08, { f: 900, q: 2, vol: 0.18 }); }

    // ------------------------------------------------------------------ máquinas del taller

    function clic() { if (libre("clic", 60)) tono(1800, 0.04, { tipo: "square", vol: 0.06 }); }
    function trinquete() { if (libre("trinquete", 70)) { tono(1200, 0.03, { tipo: "square", vol: 0.07 }); soplo(0.03, { f: 3000, vol: 0.06 }); } }
    function guante() { if (libre("guante", 400)) soplo(0.25, { f: 500, filtro: "lowpass", vol: 0.18, ataque: 0.03 }); }
    function destapar() { tono(260, 0.2, { tipo: "triangle", hasta: 700, vol: 0.2 }); soplo(0.2, { f: 1500, vol: 0.15 }); }
    function lupa() { if (libre("lupa", 300)) tono(1046, 0.18, { tipo: "sine", hasta: 1568, vol: 0.1 }); }
    function escaneo() { if (libre("escaneo", 420)) tono(1760, 0.06, { tipo: "sine", vol: 0.04 }); }
    function encender() {
        tono(110, 0.9, { tipo: "sawtooth", hasta: 330, vol: 0.06, ataque: 0.1 });
        [523, 659, 784].forEach(function (f, i) { tono(f, 0.2, { vol: 0.1, retraso: 0.4 + i * 0.12 }); });
    }
    function cajonesListos() { [784, 988, 1175].forEach(function (f, i) { tono(f, 0.18, { vol: 0.12, retraso: i * 0.09 }); }); }
    function calibrar() { tono(330, 0.18, { tipo: "triangle", vol: 0.14 }); tono(294, 0.28, { tipo: "triangle", vol: 0.14, retraso: 0.2 }); }
    function precision() { tono(880, 0.12, { vol: 0.16 }); tono(1320, 0.25, { vol: 0.16, retraso: 0.1 }); }
    function acierto() { [523, 659, 784, 1046].forEach(function (f, i) { tono(f, 0.25, { tipo: "triangle", vol: 0.16, retraso: i * 0.08 }); }); }
    function fanfarria() {
        [[523, 0], [659, 0.15], [784, 0.3], [1046, 0.45], [784, 0.62], [1046, 0.78]].forEach(function (n) { tono(n[0], 0.3, { tipo: "triangle", vol: 0.18, retraso: n[1] }); });
    }
    function aparece() { tono(400, 0.3, { hasta: 1200, vol: 0.12 }); }
    function agarrar() { if (libre("agarrar", 120)) tono(660, 0.07, { tipo: "triangle", vol: 0.12 }); }
    function soltar() { if (libre("soltar", 120)) tono(440, 0.08, { tipo: "triangle", vol: 0.1 }); }
    function elige() { tono(740, 0.1, { tipo: "square", vol: 0.06 }); }
    function ding() { tono(1318, 0.4, { vol: 0.14 }); }
    function toc() { if (libre("toc", 150)) tono(500, 0.07, { tipo: "triangle", vol: 0.14 }); }
    function cajon() { soplo(0.25, { f: 600, hasta: 300, q: 1, vol: 0.18 }); tono(180, 0.15, { tipo: "triangle", vol: 0.12, retraso: 0.2 }); }
    function swoosh() { soplo(0.3, { f: 600, hasta: 2400, q: 1, vol: 0.12, ataque: 0.06 }); }

    // ------------------------------------------------------------------ laboratorio de las nubes

    /** ¡Puff-fluff!: soplido grave de plumón y un segundo soplido más aireado; p (0..1) = qué tan hondo se hundió. */
    function puffFluff(p) {
        if (!libre("puffFluff", 380)) return;
        p = Math.max(0.2, Math.min(1, Number(p) || 0.6));
        soplo(0.22, { f: 520, hasta: 260, filtro: "lowpass", vol: 0.22 * p + 0.06, ataque: 0.03 });
        soplo(0.32, { f: 1400, hasta: 700, q: 0.8, vol: 0.1 * p + 0.03, ataque: 0.06, retraso: 0.2 });
    }
    function hundir(p) { if (libre("hundir", 160)) tono(300 - (p || 0.5) * 120, 0.12, { tipo: "sine", vol: 0.05 }); }
    function boing() { if (libre("boing", 300)) tono(180, 0.32, { tipo: "sine", hasta: 520, vol: 0.16 }); }
    function toque() { if (libre("toque", 140)) { tono(880, 0.06, { tipo: "triangle", vol: 0.12 }); soplo(0.03, { f: 3000, vol: 0.06 }); } }
    function chapoteo() {
        if (!libre("chapoteo", 380)) return;
        soplo(0.35, { f: 900, hasta: 2600, q: 0.9, vol: 0.18, ataque: 0.01 });
        [0, 0.07, 0.15].forEach(function (r) { tono(700 + Math.random() * 600, 0.08, { vol: 0.05, retraso: r + 0.1, hasta: 1500 }); });
    }
    function burbuja() { if (libre("burbuja", 120)) tono(400 + Math.random() * 500, 0.1, { hasta: 1100 + Math.random() * 400, vol: 0.07 }); }
    function gota() { if (libre("gota", 90)) tono(1100 + Math.random() * 400, 0.09, { hasta: 600, vol: 0.12 }); }
    function exprimir() { if (libre("exprimir", 260)) { soplo(0.25, { f: 700, hasta: 1600, q: 2, vol: 0.12 }); tono(240, 0.2, { tipo: "triangle", hasta: 200, vol: 0.06 }); } }
    function deslizar(v) {
        if (!libre("deslizar", 110)) return;
        v = Math.max(0, Math.min(1, Number(v) || 0.5));
        soplo(0.12, { f: 1200 + v * 2400, q: 1.5, vol: 0.04 + v * 0.1 });
    }
    function frenar() { if (libre("frenar", 300)) soplo(0.18, { f: 3200, hasta: 1200, q: 3, vol: 0.12 }); }
    function zumbido() { if (libre("zumbido", 520)) tono(120, 0.5, { tipo: "sawtooth", vol: 0.02, ataque: 0.1 }); }
    function revelar() { if (libre("revelar", 200)) tono(1500 + Math.random() * 600, 0.12, { vol: 0.05 }); }
    function iluminar() {
        tono(262, 1.2, { tipo: "sine", hasta: 523, vol: 0.12, ataque: 0.2 });
        [784, 988, 1175, 1568].forEach(function (f, i) { tono(f, 0.5, { vol: 0.1, retraso: 0.3 + i * 0.12 }); });
    }

    // ------------------------------------------------------------------ laboratorio natural de la corteza

    /** ¡Croc-rasch!: un crujido seco de madera (croc) y un raspón granulado (rasch); v (0..1) = qué tan hondo/rápido. */
    function crocRasch(v) {
        v = Math.max(0, Math.min(1, Number(v) || 0.5));
        if (!libre("crocRasch", 170 - v * 60)) return;
        var vol = 0.12 + v * 0.16;
        // croc: dos chasquidos graves y cortos
        soplo(0.05, { f: 520 + Math.random() * 200, q: 3, vol: vol * 1.2 });
        tono(140 + Math.random() * 60, 0.06, { tipo: "triangle", hasta: 80, vol: vol * 0.7 });
        soplo(0.04, { f: 900, q: 4, vol: vol * 0.8, retraso: 0.045 });
        // rasch: el raspón granulado que sigue
        soplo(0.13, { f: 2400 + v * 1600, hasta: 1500, q: 1.6, vol: vol * 0.75, retraso: 0.07, rate: 0.85 });
        for (var i = 0; i < 3; i++) soplo(0.02, { f: 4200, q: 6, vol: vol * 0.45, retraso: 0.08 + i * 0.04 });
    }
    /** Raspado suave del dedo sobre la corteza fuera de las grietas. */
    function rozar(v) { if (libre("rozar", 150)) soplo(0.08, { f: 1600 + (v || 0.5) * 900, q: 1.2, vol: 0.05 + (v || 0.5) * 0.05 }); }
    /** Una grieta recorrida entera: brillo de madera. */
    function canal() { [659, 880, 1175].forEach(function (f, i) { tono(f, 0.22, { tipo: "triangle", vol: 0.12, retraso: i * 0.07 }); }); soplo(0.2, { f: 3000, q: 1, vol: 0.05, retraso: 0.1 }); }
    /** Hojas que se agitan. */
    function hojas() { if (libre("hojas", 350)) { soplo(0.35, { f: 3600, hasta: 2200, q: 0.7, vol: 0.06, ataque: 0.05 }); soplo(0.25, { f: 5200, q: 1, vol: 0.03, retraso: 0.12 }); } }
    /** Crayón que frota el papel: áspero = trrr granulado; suave = fsss liso. */
    function crayon(clase, v) {
        if (!libre("crayon", 120)) return;
        v = Math.max(0.2, Math.min(1, Number(v) || 0.5));
        if (clase === "aspero") { soplo(0.1, { f: 2000 + v * 1200, q: 3, vol: 0.1 + v * 0.08 }); for (var i = 0; i < 3; i++) soplo(0.015, { f: 900, q: 5, vol: 0.1, retraso: i * 0.03 }); }
        else soplo(0.14, { f: 1400 + v * 600, q: 0.8, filtro: "lowpass", vol: 0.05 + v * 0.04, ataque: 0.04 });
    }
    /** Pasito de la hormiga: en lo áspero tropieza (toc), en lo suave se desliza (fsss). */
    function pasito(clase) {
        if (clase === "aspero") { if (libre("pasito", 140)) { tono(420 + Math.random() * 200, 0.05, { tipo: "triangle", hasta: 260, vol: 0.12 }); soplo(0.03, { f: 1800, q: 3, vol: 0.06 }); } }
        else if (libre("pasito", 260)) soplo(0.18, { f: 900, filtro: "lowpass", vol: 0.06, ataque: 0.05 });
    }
    function brinco() { if (libre("brinco", 220)) tono(520, 0.1, { tipo: "sine", hasta: 900, vol: 0.08 }); }
    /** Aplastar en el barro: chof grave; con lo áspero, además, crujiditos. */
    function barro(clase) {
        if (!libre("barro", 300)) return;
        soplo(0.28, { f: 380, hasta: 160, filtro: "lowpass", vol: 0.26, ataque: 0.02 });
        tono(110, 0.22, { tipo: "sine", hasta: 70, vol: 0.12 });
        if (clase === "aspero") for (var i = 0; i < 4; i++) soplo(0.03, { f: 1800 + Math.random() * 1200, q: 4, vol: 0.12, retraso: 0.08 + i * 0.05 });
        else soplo(0.3, { f: 900, filtro: "lowpass", vol: 0.07, ataque: 0.08, retraso: 0.1 });
    }
    function despegar() { if (libre("despegar", 300)) { soplo(0.12, { f: 700, hasta: 1500, q: 2, vol: 0.12 }); tono(300, 0.12, { tipo: "sine", hasta: 600, vol: 0.06 }); } }
    /** La corteza encaja en la estructura rústica del módulo Verde: toc de madera y campanita. */
    function encajar() {
        tono(220, 0.12, { tipo: "triangle", hasta: 120, vol: 0.22 });
        soplo(0.08, { f: 700, q: 2, vol: 0.18 });
        tono(160, 0.1, { tipo: "triangle", hasta: 100, vol: 0.18, retraso: 0.12 });
        [1046, 1318, 1568].forEach(function (f, i) { tono(f, 0.4, { vol: 0.09, retraso: 0.3 + i * 0.1 }); });
    }
    /** Respuesta que no corresponde: dos notitas suaves hacia abajo (sin sonido fuerte). */
    function noEs() { tono(523, 0.16, { tipo: "sine", vol: 0.1 }); tono(440, 0.24, { tipo: "sine", vol: 0.1, retraso: 0.16 }); }
    function escanear() { tono(660, 0.5, { tipo: "sine", hasta: 1320, vol: 0.06, ataque: 0.1 }); soplo(0.5, { f: 2000, hasta: 4000, q: 2, vol: 0.03, ataque: 0.1 }); }

    // ------------------------------------------------------------------ volumen (comun/volumen.js)

    function desbloquear() { try { if (crear() && ctx.state === "suspended") ctx.resume(); } catch (e) { /* sin audio */ } }
    function volumenFondo(p) { nivelFondo = Math.max(0, Math.min(100, Number(p) || 0)) / 100 * 0.7; if (busFondo) busFondo.gain.setTargetAtTime(nivelFondo, ahora(), 0.08); }
    function volumenEfectos(p) { nivelEfectos = Math.max(0, Math.min(100, Number(p) || 0)) / 100; if (busEfectos) busEfectos.gain.setTargetAtTime(nivelEfectos, ahora(), 0.08); }
    function silenciar(on) { mudo = !!on; if (maestro) maestro.gain.setTargetAtTime(mudo ? 0 : 1, ahora(), 0.05); }
    function agachar(on) { if (busEfectos) busEfectos.gain.setTargetAtTime(on ? nivelEfectos * 0.6 : nivelEfectos, ahora(), 0.15); }
    function detenerTodo() { silenciar(true); }
    function reanudar() { desbloquear(); silenciar(false); }

    global.SonidosCorteza = {
        rascRasc: rascRasc, rasp: rasp, rasc: rasc, pulir: pulir, pffDing: pffDing, deslizarMetal: deslizarMetal, energia: energia, amolar: amolar,
        puffFluff: puffFluff, hundir: hundir, boing: boing, toque: toque, chapoteo: chapoteo, burbuja: burbuja, gota: gota, exprimir: exprimir,
        deslizar: deslizar, frenar: frenar, zumbido: zumbido, revelar: revelar, iluminar: iluminar,
        crocRasch: crocRasch, rozar: rozar, canal: canal, hojas: hojas, crayon: crayon, pasito: pasito, brinco: brinco, barro: barro, despegar: despegar, encajar: encajar, noEs: noEs, escanear: escanear,
        fluff: fluff, fiu: fiu, tac: tac, squeak: squeak, corteza: corteza,
        clic: clic, trinquete: trinquete, guante: guante, destapar: destapar, lupa: lupa, escaneo: escaneo, encender: encender,
        cajonesListos: cajonesListos, calibrar: calibrar, precision: precision, acierto: acierto, fanfarria: fanfarria, aparece: aparece,
        agarrar: agarrar, soltar: soltar, elige: elige, ding: ding, toc: toc, cajon: cajon, swoosh: swoosh,
        desbloquear: desbloquear, volumenFondo: volumenFondo, volumenEfectos: volumenEfectos, silenciar: silenciar,
        agachar: agachar, detenerTodo: detenerTodo, reanudar: reanudar,
        get contexto() { return ctx; }
    };
})(typeof window !== "undefined" ? window : globalThis);
