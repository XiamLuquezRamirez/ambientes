/**
 * SonidosCazador: efectos de «¿Cuál Objeto Es el Intruso Que No Estaba Antes?», sintetizados con Web Audio (sin archivos).
 * Dos buses (fondo y efectos). Nada estridente: «ya estaba» es un pip alegre; el intruso solo se delata con un tembleque agudo.
 *
 *   apagon(tipo)      se apaga la luz ("apagon" | "baul" tapa que cierra | "telarana" cortina de telarañas).
 *   encender()        vuelve la luz.            ojitos()          brillitos en la oscuridad.
 *   rayoEncuentra(viejo)  el haz toca algo: viejo=true → pip alegre; false → nada.
 *   delata()          el intruso se estremece.  cargando(nivel)  tono que sube con la captura 0..1 (llamar cada cuadro).
 *   atrapa()          frasco/red cae.           rondaLista()      fin de ronda.   final()  celebración.
 *   pista()           destello de ayuda.        ui()              botón.   tic()  reloj de observación.
 */
(function (global) {
    "use strict";

    var ctx = null, maestro = null, busFondo = null, busEfectos = null, ruido = null;
    var nivelFondo = 0.5, nivelEfectos = 0.85, mudo = false;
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
        busFondo.connect(comp); busEfectos.connect(comp); comp.connect(maestro); maestro.connect(ctx.destination);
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
        os.connect(g); g.connect(o.bus === "fondo" ? busFondo : busEfectos);
        os.start(t); os.stop(t + dur + 0.05);
    }
    function soplo(dur, o) {
        if (!listo()) return;
        o = o || {};
        var t = ahora() + (o.retraso || 0);
        var s = ctx.createBufferSource(); s.buffer = ruido;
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
    function campana(base, retraso, vol) {
        [1, 2.01, 3.02].forEach(function (k, i) { tono(base * k, 0.6 - i * 0.12, { vol: (vol || 0.12) / (i + 1), retraso: (retraso || 0) + i * 0.005 }); });
    }
    function arpegio(notas, paso, o) { notas.forEach(function (f, i) { tono(f, (o && o.dur) || 0.35, { tipo: (o && o.tipo) || "triangle", vol: (o && o.vol) || 0.1, retraso: ((o && o.retraso) || 0) + i * paso }); }); }

    // ------------------------------------------------------------------ eventos del juego

    function click() { if (!libre("click", 200)) return; tono(1800, 0.03, { tipo: "square", vol: 0.12 }); tono(900, 0.05, { tipo: "square", vol: 0.1, retraso: 0.03 }); }
    function apagon(tipo) {
        if (!libre("apagon", 500)) return;
        if (tipo === "baul") {
            tono(160, 0.12, { tipo: "triangle", hasta: 90, vol: 0.18 }); tono(110, 0.3, { tipo: "triangle", vol: 0.12, retraso: 0.1 });
            soplo(0.5, { f: 500, hasta: 200, filtro: "lowpass", q: 0.8, vol: 0.12, ataque: 0.05 }); return;
        }
        if (tipo === "telarana") {
            soplo(1.0, { f: 3000, hasta: 800, filtro: "bandpass", q: 3, vol: 0.1, ataque: 0.2 }); tono(220, 0.8, { tipo: "sine", hasta: 150, vol: 0.05, ataque: 0.3 }); return;
        }
        click(); soplo(0.7, { f: 3200, hasta: 500, q: 0.8, vol: 0.14, ataque: 0.05 }); tono(180, 0.7, { tipo: "sine", hasta: 70, vol: 0.08, ataque: 0.05 });
    }
    function encender() { if (!libre("encender", 400)) return; click(); soplo(0.5, { f: 600, hasta: 4000, q: 1, vol: 0.08, ataque: 0.15 }); arpegio([523, 784, 1046], 0.07, { tipo: "sine", vol: 0.07, dur: 0.4, retraso: 0.1 }); }
    function ojitos() { if (!libre("ojitos", 700)) return; tono(2400, 0.08, { tipo: "sine", vol: 0.035 }); tono(2900, 0.08, { tipo: "sine", vol: 0.03, retraso: 0.18 }); }
    function rayoEncuentra(viejo) {
        if (!viejo || !libre("rayo", 250)) return;
        tono(784, 0.12, { tipo: "triangle", vol: 0.09 }); tono(1175, 0.18, { tipo: "sine", vol: 0.07, retraso: 0.08 });
    }
    function delata() {
        if (!libre("delata", 600)) return;
        for (var i = 0; i < 5; i++) tono(1400 + (i % 2) * 140, 0.07, { tipo: "triangle", vol: 0.06, retraso: i * 0.06 });
        soplo(0.3, { f: 4200, q: 4, vol: 0.04 });
    }
    /** nivel 0..1: el tono sube mientras la luz sigue encima; con 0 no suena. */
    function cargando(nivel) {
        nivel = Math.max(0, Math.min(1, Number(nivel) || 0));
        if (nivel <= 0 || !libre("cargando", 90)) return;
        tono(300 + nivel * 800, 0.1, { tipo: "sine", vol: 0.05 + nivel * 0.04 });
    }
    function atrapa() {
        if (!libre("atrapa", 400)) return;
        tono(900, 0.22, { tipo: "sine", hasta: 220, vol: 0.12 }); soplo(0.15, { f: 2500, q: 3, vol: 0.07 });
        tono(240, 0.12, { tipo: "square", hasta: 140, vol: 0.1, retraso: 0.2 });
        arpegio([523, 659, 784, 1046], 0.08, { tipo: "triangle", vol: 0.11, dur: 0.4, retraso: 0.3 }); campana(2093, 0.65, 0.09);
    }
    function rondaLista() { if (!libre("rondaLista", 800)) return; arpegio([392, 523, 659, 784, 1046], 0.09, { tipo: "triangle", vol: 0.11, dur: 0.45 }); campana(2093, 0.55, 0.1); }
    function final() {
        if (!libre("final", 1500)) return;
        arpegio([523, 659, 784, 1046, 1318, 1568], 0.11, { tipo: "triangle", vol: 0.12, dur: 0.55 });
        campana(2093, 0.75, 0.12); tono(262, 1.3, { tipo: "sine", vol: 0.08, ataque: 0.2, retraso: 0.2 });
    }
    function pista() { if (!libre("pista", 900)) return; tono(988, 0.25, { tipo: "sine", vol: 0.06 }); tono(1318, 0.3, { tipo: "sine", vol: 0.05, retraso: 0.14 }); arpegio([1568, 1976, 2637], 0.05, { tipo: "sine", vol: 0.05, dur: 0.35, retraso: 0.3 }); }
    function ui() { if (!libre("ui", 150)) return; tono(520, 0.15, { tipo: "sine", hasta: 880, vol: 0.1 }); tono(1040, 0.12, { tipo: "sine", vol: 0.04, retraso: 0.05 }); }
    function tic(grave) { if (!libre("tic", 200)) return; tono(grave ? 660 : 880, 0.06, { tipo: "triangle", vol: 0.11 }); }

    // ------------------------------------------------------------------ volumen (comun/volumen.js)

    function desbloquear() { try { if (crear() && ctx.state === "suspended") ctx.resume(); } catch (e) { /* sin audio */ } }
    function volumenFondo(p) { nivelFondo = Math.max(0, Math.min(100, Number(p) || 0)) / 100 * 1.4; if (busFondo) busFondo.gain.setTargetAtTime(nivelFondo, ahora(), 0.08); }
    function volumenEfectos(p) { nivelEfectos = Math.max(0, Math.min(100, Number(p) || 0)) / 100; if (busEfectos) busEfectos.gain.setTargetAtTime(nivelEfectos, ahora(), 0.08); }
    function silenciar(on) { mudo = !!on; if (maestro) maestro.gain.setTargetAtTime(mudo ? 0 : 1, ahora(), 0.05); }
    function agachar(on) { if (busEfectos) busEfectos.gain.setTargetAtTime(on ? nivelEfectos * 0.6 : nivelEfectos, ahora(), 0.15); }
    function detenerTodo() { silenciar(true); }
    function reanudar() { desbloquear(); silenciar(false); }

    global.SonidosCazador = {
        apagon: apagon, encender: encender, ojitos: ojitos, rayoEncuentra: rayoEncuentra, delata: delata, cargando: cargando,
        atrapa: atrapa, rondaLista: rondaLista, final: final, pista: pista, ui: ui, tic: tic,
        desbloquear: desbloquear, volumenFondo: volumenFondo, volumenEfectos: volumenEfectos, silenciar: silenciar,
        agachar: agachar, detenerTodo: detenerTodo, reanudar: reanudar,
        get contexto() { return ctx; }
    };
})(typeof window !== "undefined" ? window : globalThis);
