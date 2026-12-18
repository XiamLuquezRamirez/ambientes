/**
 * SonidosEscondite: efectos de «¿Cuál Objeto se Escondió y Falta?», sintetizados con Web Audio (sin archivos).
 * Dos buses (fondo y efectos). Nada estridente: el error es un «uy» suave de dos notas; encajar es un clic con arpegio de campanitas.
 *
 *   cubre(tipo)/descubre(tipo)  cortina | humo | niebla.     escapa()  el objeto se esconde.    pop()/signo()  aparecen escondites y «?».
 *   abre(gesto)/cierra()        partir | levantar | puerta | tapa | deslizar.   aparece()  sale el objeto.   vacio()  no había nada.
 *   agarra()/vuela()            arrastrar y viajar al hueco.   no()  no era.   encaja()  era.   estrella()  estrellitas de la ronda.
 *   rondaLista() final() medalla()  celebraciones.   pista()  ayuda.   ui()  botón.   tic()  reloj de observación.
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
    /** Se cubre todo: cortina (tela pesada y borla), humo mágico (burbujeo agudo) o niebla (soplo grave). */
    function cubre(tipo) {
        if (!libre("cubre", 500)) return;
        if (tipo === "humo") { soplo(0.9, { f: 900, hasta: 3600, q: 1.6, vol: 0.12, ataque: 0.1 }); arpegio([1046, 1318, 1568, 2093], 0.06, { tipo: "sine", vol: 0.06, dur: 0.4, retraso: 0.1 }); return; }
        if (tipo === "niebla") { soplo(1.2, { f: 700, hasta: 220, filtro: "lowpass", q: 0.8, vol: 0.14, ataque: 0.3 }); tono(196, 1.1, { tipo: "sine", hasta: 150, vol: 0.05, ataque: 0.3 }); return; }
        soplo(0.7, { f: 500, hasta: 1500, filtro: "bandpass", q: 0.9, vol: 0.16, ataque: 0.1 }); tono(130, 0.35, { tipo: "triangle", hasta: 80, vol: 0.14, retraso: 0.7 }); tono(1900, 0.1, { tipo: "triangle", vol: 0.05, retraso: 0.75 });
    }
    function descubre(tipo) { if (!libre("descubre", 500)) return; soplo(0.6, { f: 2400, hasta: 600, q: 0.8, vol: 0.09, ataque: 0.05 }); if (tipo !== "cortina") arpegio([1568, 1318, 1046], 0.07, { tipo: "sine", vol: 0.05, dur: 0.35 }); }
    /** El objeto se escapa: botecito y silbido que se aleja. */
    function escapa() { if (!libre("escapa", 500)) return; tono(300, 0.18, { tipo: "sine", hasta: 700, vol: 0.12 }); tono(900, 0.5, { tipo: "triangle", hasta: 2400, vol: 0.06, retraso: 0.15 }); soplo(0.4, { f: 1800, hasta: 4200, q: 3, vol: 0.05, retraso: 0.15 }); }
    function pop() { if (!libre("pop", 60)) return; tono(520 + Math.random() * 300, 0.1, { tipo: "sine", hasta: 880, vol: 0.09 }); }
    function signo() { if (!libre("signo", 400)) return; arpegio([784, 988, 1175], 0.09, { tipo: "triangle", vol: 0.08, dur: 0.35 }); }
    function abre(gesto) {
        if (!libre("abre", 150)) return;
        if (gesto === "partir") { soplo(0.3, { f: 2500, hasta: 900, q: 1, vol: 0.12 }); tono(330, 0.15, { tipo: "triangle", hasta: 440, vol: 0.08 }); }
        else if (gesto === "tapa") { tono(180, 0.12, { tipo: "triangle", hasta: 120, vol: 0.12 }); tono(520, 0.15, { tipo: "sine", hasta: 880, vol: 0.07, retraso: 0.08 }); }
        else if (gesto === "puerta") { tono(150, 0.28, { tipo: "sawtooth", hasta: 240, vol: 0.05 }); tono(660, 0.1, { tipo: "triangle", vol: 0.07, retraso: 0.22 }); }
        else if (gesto === "deslizar") { soplo(0.35, { f: 700, hasta: 2400, q: 0.9, vol: 0.12 }); }
        else { tono(240, 0.12, { tipo: "triangle", hasta: 560, vol: 0.12 }); soplo(0.2, { f: 1800, q: 2, vol: 0.06, retraso: 0.05 }); }
    }
    function cierra() { if (!libre("cierra", 150)) return; tono(300, 0.1, { tipo: "triangle", hasta: 160, vol: 0.09 }); }
    function aparece() { if (!libre("aparece", 120)) return; tono(660, 0.12, { tipo: "sine", vol: 0.09 }); tono(990, 0.16, { tipo: "sine", vol: 0.07, retraso: 0.07 }); }
    function vacio() { if (!libre("vacio", 300)) return; soplo(0.25, { f: 1400, hasta: 500, q: 1, vol: 0.07 }); tono(392, 0.2, { tipo: "triangle", hasta: 330, vol: 0.06, retraso: 0.05 }); }
    function agarra() { if (!libre("agarra", 120)) return; tono(720, 0.07, { tipo: "triangle", vol: 0.08 }); }
    function vuela() { if (!libre("vuela", 300)) return; soplo(0.5, { f: 800, hasta: 3000, q: 1.2, vol: 0.08 }); tono(500, 0.5, { tipo: "sine", hasta: 1000, vol: 0.05 }); }
    /** Amable: dos notas que bajan y un tambaleo, nunca un zumbido. */
    function no() { if (!libre("no", 300)) return; tono(392, 0.14, { tipo: "triangle", vol: 0.09 }); tono(330, 0.2, { tipo: "triangle", vol: 0.08, retraso: 0.13 }); }
    function encaja() {
        if (!libre("encaja", 300)) return;
        click(); tono(240, 0.1, { tipo: "square", hasta: 140, vol: 0.09, retraso: 0.02 });
        arpegio([523, 659, 784, 1046], 0.07, { tipo: "triangle", vol: 0.11, dur: 0.4, retraso: 0.06 }); campana(2093, 0.4, 0.09);
    }
    function estrella() { if (!libre("estrella", 150)) return; tono(1318 + Math.random() * 200, 0.2, { tipo: "sine", vol: 0.09 }); campana(1568, 0, 0.06); }
    function encender() { if (!libre("encender", 400)) return; arpegio([523, 784, 1046], 0.07, { tipo: "sine", vol: 0.06, dur: 0.4 }); }
    function rondaLista() { if (!libre("rondaLista", 800)) return; arpegio([392, 523, 659, 784, 1046], 0.09, { tipo: "triangle", vol: 0.11, dur: 0.45 }); campana(2093, 0.55, 0.1); }
    function final() {
        if (!libre("final", 1500)) return;
        arpegio([523, 659, 784, 1046, 1318, 1568], 0.11, { tipo: "triangle", vol: 0.12, dur: 0.55 });
        campana(2093, 0.75, 0.12); tono(262, 1.3, { tipo: "sine", vol: 0.08, ataque: 0.2, retraso: 0.2 });
    }
    function medalla() { if (!libre("medalla", 800)) return; arpegio([784, 988, 1175, 1568], 0.1, { tipo: "triangle", vol: 0.1, dur: 0.5 }); campana(2349, 0.45, 0.1); }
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

    global.SonidosEscondite = {
        cubre: cubre, descubre: descubre, escapa: escapa, pop: pop, signo: signo, abre: abre, cierra: cierra, aparece: aparece, vacio: vacio, agarra: agarra, vuela: vuela,
        no: no, encaja: encaja, estrella: estrella, encender: encender, rondaLista: rondaLista, final: final, medalla: medalla, pista: pista, ui: ui, tic: tic,
        desbloquear: desbloquear, volumenFondo: volumenFondo, volumenEfectos: volumenEfectos, silenciar: silenciar,
        agachar: agachar, detenerTodo: detenerTodo, reanudar: reanudar,
        get contexto() { return ctx; }
    };
})(typeof window !== "undefined" ? window : globalThis);
