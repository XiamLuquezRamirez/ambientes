/**
 * ObservaCarruselSonidos: efectos de «Detección de Cambio de Posición (Carrusel del museo)», sintetizados con Web Audio (sin archivos de tonos).
 * Dos buses (fondo y efectos) para Polimotor/comun/volumen.js. Nada estridente: el error es un «bloop» neutro.
 *
 *   click / shhh   se apagan las luces.   cortina   el telón circular baja.       niebla   la niebla espesa.
 *   luzOn          se encienden las luces. tic        tictac del temporizador.     linterna  el haz de luz.
 *   levanta        el niño toma una obra.   encaja     la obra entra en su puesto.  cruza     dos obras se cruzan en el aire.
 *   susurro        algo se mueve bajo el ocultamiento (sin delatar nada).           vibra     la obra vuelve a su sitio (error amable).
 *   destello, acierto, rondaLista, fiesta, fuego, medalla, aparece, ayuda, boton.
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
    function sinEfectos() { return !!(global.document && document.body && document.body.classList.contains("sin-efectos")); }   // menú de accesibilidad: «Efectos de sonido» apagado
    function listo() { return !!(crear() && ctx.state === "running" && !mudo && !sinEfectos()); }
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

    // ------------------------------------------------------------------ luces, ocultamientos y cinta

    function click() { if (!libre("click", 200)) return; tono(1800, 0.03, { tipo: "square", vol: 0.12 }); tono(900, 0.05, { tipo: "square", vol: 0.1, retraso: 0.03 }); }
    function shhh() { if (!libre("shhh", 300)) return; soplo(0.7, { f: 3200, hasta: 500, q: 0.8, vol: 0.14, ataque: 0.05 }); }
    function apagon() { click(); shhh(); }
    function luzOn() { if (!libre("luzOn", 400)) return; click(); soplo(0.5, { f: 600, hasta: 4000, q: 1, vol: 0.08, ataque: 0.15 }); arpegio([523, 784, 1046], 0.07, { tipo: "sine", vol: 0.07, dur: 0.4, retraso: 0.1 }); }
    function cortina() { if (!libre("cortina", 500)) return; soplo(1.1, { f: 400, hasta: 1400, filtro: "lowpass", q: 0.7, vol: 0.2, ataque: 0.3 }); tono(110, 0.9, { tipo: "triangle", hasta: 140, vol: 0.05, ataque: 0.3 }); }
    function cortinaAbre() { if (!libre("cortinaAbre", 500)) return; soplo(1.0, { f: 1400, hasta: 400, filtro: "lowpass", q: 0.7, vol: 0.18, ataque: 0.2 }); }
    function niebla() { if (!libre("niebla", 600)) return; soplo(1.6, { f: 300, hasta: 900, filtro: "lowpass", q: 0.6, vol: 0.2, ataque: 0.6 }); tono(196, 1.4, { tipo: "sine", hasta: 175, vol: 0.05, ataque: 0.5 }); tono(247, 1.4, { tipo: "sine", hasta: 220, vol: 0.04, ataque: 0.6 }); }
    function tic(grave) { if (!libre("tic", 200)) return; tono(grave ? 660 : 880, 0.06, { tipo: "triangle", vol: 0.11 }); }
    function linterna() { if (!libre("linterna", 300)) return; tono(300, 0.12, { tipo: "square", vol: 0.05 }); soplo(0.4, { f: 1500, hasta: 2400, q: 2, vol: 0.05, ataque: 0.1 }); }
    function destello() { if (!libre("destello", 300)) return; arpegio([1568, 1976, 2637], 0.05, { tipo: "sine", vol: 0.07, dur: 0.4 }); soplo(0.2, { f: 5000, q: 4, vol: 0.05 }); }
    /** El niño toma una obra: un «plop» corto y agudo. */
    function levanta() { if (!libre("levanta", 90)) return; tono(420, 0.1, { tipo: "sine", hasta: 760, vol: 0.12 }); soplo(0.05, { f: 2400, q: 3, vol: 0.04 }); }
    /** La obra entra en su puesto: clac de madera + campanita. */
    function encaja() { if (!libre("encaja", 200)) return; tono(180, 0.09, { tipo: "triangle", hasta: 120, vol: 0.2 }); soplo(0.05, { f: 1800, q: 2, vol: 0.08 }); arpegio([1046, 1568], 0.07, { tipo: "sine", vol: 0.07, dur: 0.35, retraso: 0.06 }); }
    /** Dos obras se cruzan por el aire: un «fiu» que sube y baja. */
    function cruza() { if (!libre("cruza", 300)) return; soplo(0.5, { f: 700, hasta: 2400, q: 1.8, vol: 0.1, ataque: 0.15 }); tono(440, 0.4, { tipo: "sine", hasta: 880, vol: 0.05, ataque: 0.1 }); soplo(0.4, { f: 2400, hasta: 700, q: 1.8, vol: 0.08, ataque: 0.05, retraso: 0.4 }); }
    /** Bajo el telón / la niebla / la oscuridad algo se mueve: rumor suave que no dice qué. */
    function susurro() { if (!libre("susurro", 400)) return; soplo(0.9, { f: 500, hasta: 1100, filtro: "lowpass", q: 0.8, vol: 0.1, ataque: 0.3 }); for (var i = 0; i < 5; i++) tono(150 + i * 23, 0.12, { tipo: "triangle", vol: 0.03, retraso: 0.1 + i * 0.16 }); }
    /** La obra ya estaba: un «bloop» suave con vibración, nada negativo. */
    function vibra() { if (!libre("vibra", 350)) return; tono(392, 0.16, { tipo: "sine", hasta: 330, vol: 0.12 }); tono(330, 0.2, { tipo: "sine", vol: 0.09, retraso: 0.14 }); tono(350, 0.3, { tipo: "triangle", vol: 0.03, retraso: 0.05 }); }
    function acierto() { if (!libre("acierto", 500)) return; arpegio([523, 659, 784, 1046], 0.09, { tipo: "triangle", vol: 0.13, dur: 0.4 }); campana(2093, 0.4, 0.1); }
    function rondaLista() { if (!libre("rondaLista", 800)) return; arpegio([392, 523, 659, 784, 1046], 0.09, { tipo: "triangle", vol: 0.11, dur: 0.45 }); campana(2093, 0.55, 0.1); }
    function aparece() { if (!libre("aparece", 80)) return; tono(500, 0.12, { tipo: "sine", hasta: 1100, vol: 0.14 }); soplo(0.05, { f: 2500, q: 3, vol: 0.05 }); }
    function pop() { aparece(); }
    function fuego() { if (!libre("fuego", 120)) return; soplo(0.5, { f: 600, hasta: 2400, q: 2, vol: 0.07, ataque: 0.25 }); tono(180, 0.1, { tipo: "sine", hasta: 60, vol: 0.2, retraso: 0.45 }); for (var i = 0; i < 6; i++) soplo(0.04, { f: 4500 + Math.random() * 2500, q: 5, vol: 0.05, retraso: 0.48 + i * 0.05 }); }
    function fiesta() {
        if (!libre("fiesta", 1500)) return;
        arpegio([523, 659, 784, 1046, 1318, 1568], 0.11, { tipo: "triangle", vol: 0.12, dur: 0.55 });
        campana(2093, 0.75, 0.12);
        tono(262, 1.3, { tipo: "sine", vol: 0.08, ataque: 0.2, retraso: 0.2 });
    }
    function medalla() { if (!libre("medalla", 600)) return; arpegio([1046, 1318, 1568, 2093], 0.06, { tipo: "sine", vol: 0.09, dur: 0.5 }); }
    function ayuda() { if (!libre("ayuda", 900)) return; tono(988, 0.25, { tipo: "sine", vol: 0.06 }); tono(1318, 0.3, { tipo: "sine", vol: 0.05, retraso: 0.14 }); }
    function boton() { if (!libre("boton", 150)) return; tono(520, 0.15, { tipo: "sine", hasta: 880, vol: 0.1 }); tono(1040, 0.12, { tipo: "sine", vol: 0.04, retraso: 0.05 }); }

    // ------------------------------------------------------------------ volumen (comun/volumen.js)

    function desbloquear() { try { if (crear() && ctx.state === "suspended") ctx.resume(); } catch (e) { /* sin audio */ } }
    function volumenFondo(p) { nivelFondo = Math.max(0, Math.min(100, Number(p) || 0)) / 100 * 1.4; if (busFondo) busFondo.gain.setTargetAtTime(nivelFondo, ahora(), 0.08); }
    function volumenEfectos(p) { nivelEfectos = Math.max(0, Math.min(100, Number(p) || 0)) / 100; if (busEfectos) busEfectos.gain.setTargetAtTime(nivelEfectos, ahora(), 0.08); }
    function silenciar(on) { mudo = !!on; if (maestro) maestro.gain.setTargetAtTime(mudo ? 0 : 1, ahora(), 0.05); }
    function agachar(on) { if (busEfectos) busEfectos.gain.setTargetAtTime(on ? nivelEfectos * 0.6 : nivelEfectos, ahora(), 0.15); }
    function detenerTodo() { silenciar(true); }
    function reanudar() { desbloquear(); silenciar(false); }

    global.ObservaCarruselSonidos = {
        click: click, shhh: shhh, apagon: apagon, luzOn: luzOn, cortina: cortina, cortinaAbre: cortinaAbre, niebla: niebla, tic: tic, linterna: linterna,
        levanta: levanta, encaja: encaja, cruza: cruza, susurro: susurro, destello: destello, vibra: vibra,
        acierto: acierto, rondaLista: rondaLista, aparece: aparece, pop: pop, fuego: fuego, fiesta: fiesta, medalla: medalla, ayuda: ayuda, boton: boton,
        desbloquear: desbloquear, volumenFondo: volumenFondo, volumenEfectos: volumenEfectos, silenciar: silenciar,
        agachar: agachar, detenerTodo: detenerTodo, reanudar: reanudar,
        get contexto() { return ctx; }
    };
})(typeof window !== "undefined" ? window : globalThis);
