/**
 * SonidosPicnic — efectos de «El Picnic de los Recuerdos», sintetizados con Web Audio (sin archivos).
 * Dos buses (fondo y efectos) para Polimotor/comun/volumen.js, con volumenFondo/volumenEfectos propios.
 * Nada estridente ni negativo: el error es un «bloop» neutro. Cada efecto tiene su tope de repetición.
 *
 *   silbido  un juguete vuela.        guardar   entra en la mochila (pop alegre + campanita).
 *   rebote   la pelota rebota.        motor     el carrito rueda (brum-brum).      salto   el carrito salta.
 *   zip      la cremallera (¡Zzip!).  tapa      la tapa baja.     abrir / abrirMagia   la mochila se abre.
 *   suspenso música juguetona de puntillas mientras la mochila salta.  saltito / pum   despegue y aterrizaje.
 *   pop / aterriza   los juguetes salen y caen en la fila.   misterio / puf   aparece el intruso.
 *   elegir   se toca un juguete.      neutro    respuesta incorrecta (suave).
 *   acierto, pirueta, globo, fiesta, medalla, encaja, brillo, ayuda, toque.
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

    // ------------------------------------------------------------------ vuelos y mochila

    function silbido() { if (!libre("silbido", 300)) return; soplo(0.7, { f: 500, hasta: 2400, q: 2.5, vol: 0.12, ataque: 0.25 }); tono(600, 0.6, { hasta: 1100, vol: 0.03, ataque: 0.2 }); }
    function guardar() {
        if (!libre("guardar", 250)) return;
        tono(330, 0.12, { tipo: "sine", hasta: 180, vol: 0.25 });
        soplo(0.12, { f: 900, hasta: 400, filtro: "lowpass", vol: 0.15 });
        arpegio([784, 988, 1318], 0.07, { tipo: "sine", vol: 0.09, dur: 0.3, retraso: 0.08 });
        campana(1568, 0.3, 0.07);
    }
    function rebote() { if (!libre("rebote", 120)) return; tono(180, 0.28, { tipo: "sine", hasta: 520, vol: 0.28 }); tono(90, 0.12, { tipo: "triangle", vol: 0.15 }); }
    function motor() {
        if (!libre("motor", 800)) return;
        for (var i = 0; i < 6; i++) tono(95 + (i % 2) * 14, 0.2, { tipo: "sawtooth", vol: 0.035, ataque: 0.04, retraso: i * 0.18 });
        tono(660, 0.12, { tipo: "square", vol: 0.025, retraso: 1.0 }); tono(660, 0.12, { tipo: "square", vol: 0.025, retraso: 1.18 });
    }
    function salto() { if (!libre("salto", 200)) return; tono(300, 0.25, { tipo: "sine", hasta: 900, vol: 0.12 }); }
    function zip() {
        if (!libre("zip", 400)) return;
        for (var i = 0; i < 14; i++) soplo(0.03, { f: 3000 + i * 180, q: 6, vol: 0.09, retraso: i * 0.042 });
        soplo(0.6, { f: 1800, hasta: 5200, q: 3, vol: 0.06, ataque: 0.05 });
    }
    function tapa() { if (!libre("tapa", 300)) return; soplo(0.25, { f: 700, hasta: 250, filtro: "lowpass", vol: 0.18 }); tono(160, 0.15, { tipo: "sine", hasta: 110, vol: 0.12, retraso: 0.2 }); }
    function abrir() { if (!libre("abrir", 400)) return; tono(400, 0.2, { tipo: "sine", hasta: 700, vol: 0.1 }); campana(1318, 0.15, 0.07); }
    function abrirMagia() {
        if (!libre("abrirMagia", 600)) return;
        soplo(0.9, { f: 500, hasta: 5000, q: 0.9, vol: 0.08, ataque: 0.3 });
        arpegio([523, 659, 784, 1046, 1318, 1568], 0.08, { tipo: "sine", vol: 0.08, dur: 0.5 });
        campana(2093, 0.55, 0.08);
    }
    /** Música de suspenso juguetona: pasitos de puntillas (pizzicato) con un tamborcito y una pregunta al final. */
    function suspenso() {
        if (!libre("suspenso", 2000)) return;
        var notas = [262, 311, 392, 311, 294, 349, 415, 349, 262, 311, 392, 466];
        notas.forEach(function (f, i) {
            var r = i * 0.2;
            tono(f, 0.14, { tipo: "triangle", vol: 0.05 + i * 0.006, retraso: r, bus: "fondo" });
            if (i % 2 === 0) tono(98, 0.16, { tipo: "sine", vol: 0.12, retraso: r, bus: "fondo" });
        });
        // «¿ta-tán?» juguetón
        tono(523, 0.18, { tipo: "square", vol: 0.04, retraso: 2.5, bus: "fondo" });
        tono(784, 0.35, { tipo: "square", vol: 0.04, retraso: 2.72, bus: "fondo" });
    }
    function saltito() { if (!libre("saltito", 150)) return; tono(220, 0.3, { tipo: "sine", hasta: 660, vol: 0.18 }); tono(440, 0.2, { tipo: "triangle", hasta: 990, vol: 0.05, retraso: 0.05 }); }
    function pum() { if (!libre("pum", 150)) return; tono(120, 0.22, { tipo: "sine", hasta: 60, vol: 0.32 }); soplo(0.12, { f: 400, filtro: "lowpass", vol: 0.15 }); }
    function pop() { if (!libre("pop", 90)) return; tono(500, 0.12, { tipo: "sine", hasta: 1100, vol: 0.16 }); soplo(0.05, { f: 2500, q: 3, vol: 0.06 }); }
    function aterriza() { if (!libre("aterriza", 90)) return; tono(260, 0.1, { tipo: "sine", hasta: 140, vol: 0.16 }); }
    function misterio() {
        if (!libre("misterio", 900)) return;
        [440, 554, 659, 831, 988, 1175, 1397].forEach(function (f, i) { tono(f, 0.5, { tipo: "sine", vol: 0.06, retraso: i * 0.07 }); tono(f * 1.01, 0.5, { tipo: "sine", vol: 0.03, retraso: i * 0.07 + 0.01 }); });
        soplo(1.1, { f: 900, hasta: 4000, q: 1, vol: 0.06, ataque: 0.4 });
    }
    function puf() { if (!libre("puf", 300)) return; soplo(0.4, { f: 1200, hasta: 300, filtro: "lowpass", vol: 0.25 }); campana(1760, 0.1, 0.06); }

    // ------------------------------------------------------------------ elegir y respuesta

    function elegir() { if (!libre("elegir", 150)) return; tono(520, 0.15, { tipo: "sine", hasta: 880, vol: 0.1 }); tono(1040, 0.12, { tipo: "sine", vol: 0.04, retraso: 0.05 }); }
    /** Incorrecto: un «bloop» suave y amable, nada negativo. */
    function neutro() { if (!libre("neutro", 400)) return; tono(392, 0.18, { tipo: "sine", hasta: 330, vol: 0.12, ataque: 0.02 }); tono(330, 0.22, { tipo: "sine", vol: 0.09, ataque: 0.02, retraso: 0.16 }); }
    function acierto() { if (!libre("acierto", 600)) return; arpegio([523, 659, 784, 1046], 0.09, { tipo: "triangle", vol: 0.13, dur: 0.4 }); campana(2093, 0.4, 0.1); }
    function pirueta() { if (!libre("pirueta", 600)) return; tono(300, 0.8, { tipo: "sine", hasta: 1200, vol: 0.09, ataque: 0.1 }); soplo(0.8, { f: 800, hasta: 3000, q: 2, vol: 0.05, ataque: 0.2 }); }
    function globo() { if (!libre("globo", 400)) return; tono(250, 0.35, { tipo: "triangle", hasta: 700, vol: 0.08, ataque: 0.05 }); tono(900, 0.12, { tipo: "sine", vol: 0.06, retraso: 0.36 }); }
    function fiesta() {
        if (!libre("fiesta", 1500)) return;
        arpegio([523, 659, 784, 1046, 1318, 1568], 0.11, { tipo: "triangle", vol: 0.12, dur: 0.55 });
        campana(2093, 0.75, 0.12);
        tono(262, 1.3, { tipo: "sine", vol: 0.08, ataque: 0.2, retraso: 0.2 });
        for (var i = 0; i < 8; i++) soplo(0.05, { f: 5000 + Math.random() * 2000, q: 4, vol: 0.04, retraso: 0.3 + i * 0.09 });
    }
    function medalla() { if (!libre("medalla", 600)) return; arpegio([1046, 1318, 1568, 2093], 0.06, { tipo: "sine", vol: 0.09, dur: 0.5 }); }
    function encaja() { if (!libre("encaja", 600)) return; tono(300, 0.08, { tipo: "triangle", hasta: 160, vol: 0.18 }); campana(1568, 0.08, 0.12); campana(2349, 0.22, 0.08); }
    function brillo() { if (!libre("brillo", 600)) return; arpegio([1568, 1976, 2349], 0.06, { tipo: "sine", vol: 0.05, dur: 0.35 }); }
    function ayuda() { if (!libre("ayuda", 900)) return; tono(988, 0.25, { tipo: "sine", vol: 0.06 }); tono(1318, 0.3, { tipo: "sine", vol: 0.05, retraso: 0.14 }); }
    function toque() { if (!libre("toque", 180)) return; var b = 1400 + Math.random() * 500; tono(b, 0.2, { tipo: "sine", vol: 0.04 }); tono(b * 1.5, 0.25, { tipo: "sine", vol: 0.03, retraso: 0.05 }); }

    // ------------------------------------------------------------------ volumen (comun/volumen.js)

    function desbloquear() { try { if (crear() && ctx.state === "suspended") ctx.resume(); } catch (e) { /* sin audio */ } }
    function volumenFondo(p) { nivelFondo = Math.max(0, Math.min(100, Number(p) || 0)) / 100 * 1.4; if (busFondo) busFondo.gain.setTargetAtTime(nivelFondo, ahora(), 0.08); }
    function volumenEfectos(p) { nivelEfectos = Math.max(0, Math.min(100, Number(p) || 0)) / 100; if (busEfectos) busEfectos.gain.setTargetAtTime(nivelEfectos, ahora(), 0.08); }
    function silenciar(on) { mudo = !!on; if (maestro) maestro.gain.setTargetAtTime(mudo ? 0 : 1, ahora(), 0.05); }
    function agachar(on) { if (busEfectos) busEfectos.gain.setTargetAtTime(on ? nivelEfectos * 0.6 : nivelEfectos, ahora(), 0.15); }
    function detenerTodo() { silenciar(true); }
    function reanudar() { desbloquear(); silenciar(false); }

    global.SonidosPicnic = {
        silbido: silbido, guardar: guardar, rebote: rebote, motor: motor, salto: salto, zip: zip, tapa: tapa, abrir: abrir, abrirMagia: abrirMagia,
        suspenso: suspenso, saltito: saltito, pum: pum, pop: pop, aterriza: aterriza, misterio: misterio, puf: puf,
        elegir: elegir, neutro: neutro, acierto: acierto, pirueta: pirueta, globo: globo, fiesta: fiesta, medalla: medalla, encaja: encaja,
        brillo: brillo, ayuda: ayuda, toque: toque,
        desbloquear: desbloquear, volumenFondo: volumenFondo, volumenEfectos: volumenEfectos, silenciar: silenciar,
        agachar: agachar, detenerTodo: detenerTodo, reanudar: reanudar,
        get contexto() { return ctx; }
    };
})(typeof window !== "undefined" ? window : globalThis);
