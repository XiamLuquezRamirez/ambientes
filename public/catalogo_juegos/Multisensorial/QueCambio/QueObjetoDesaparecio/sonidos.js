/**
 * SonidosMago: efectos de «¿Qué Objeto Desapareció?», sintetizados con Web Audio (sin archivos).
 * Dos buses (fondo y efectos). Nada estridente: el error es un «uy» suave de dos notas y un gotear; acertar es una pincelada con arpegio de campanitas.
 *
 *   cubre(tipo)/descubre(tipo)  apagon | cortina | humo.   cambia()  el duende cambia algo.   pop()/aparece()  aparecen botes y objetos.
 *   agarra()/suelta()  tomar y dejar un bote.   pinta()  pincelada.   acierta()  era.   no()/resbala()  no era.   rebota()  el objeto salta.
 *   estrella() rondaLista() pegaFoto() final() medalla()  celebraciones.   pista()  ayuda.   ui()  botón.   tic()  reloj de observación.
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
    /** Se cubre todo: flash de cámara (obturador), apagón (clic y zumbido que baja) o cortina de pintura (chapoteo). */
    function cubre(tipo) {
        if (!libre("cubre", 500)) return;
        if (tipo === "capa") { soplo(0.7, { f: 700, hasta: 2400, q: 0.7, vol: 0.16, ataque: 0.2 }); tono(220, 0.6, { tipo: "triangle", hasta: 110, vol: 0.08, retraso: 0.4 }); return; }
        if (tipo === "flash") { tono(2400, 0.04, { tipo: "square", vol: 0.1 }); soplo(0.12, { f: 3000, q: 2, vol: 0.18, retraso: 0.02 }); tono(1500, 0.5, { tipo: "sine", hasta: 3200, vol: 0.07, retraso: 0.04 }); tono(1100, 0.06, { tipo: "square", vol: 0.08, retraso: 0.38 }); return; }
        if (tipo === "apagon") { click(); tono(240, 0.7, { tipo: "sawtooth", hasta: 60, vol: 0.06, retraso: 0.04 }); soplo(0.5, { f: 900, hasta: 200, filtro: "lowpass", vol: 0.1, retraso: 0.05 }); return; }
        soplo(0.9, { f: 500, hasta: 1800, q: 0.9, vol: 0.14, ataque: 0.15 }); tono(180, 0.5, { tipo: "sine", hasta: 120, vol: 0.1, retraso: 0.5 }); arpegio([523, 659, 784], 0.1, { tipo: "triangle", vol: 0.05, dur: 0.3, retraso: 0.3 });
    }
    function descubre(tipo) {
        if (!libre("descubre", 500)) return;
        if (tipo === "apagon") { click(); tono(880, 0.08, { tipo: "triangle", vol: 0.08, retraso: 0.12 }); tono(1320, 0.1, { tipo: "triangle", vol: 0.08, retraso: 0.2 }); return; }
        soplo(0.6, { f: 2400, hasta: 700, q: 0.8, vol: 0.09, ataque: 0.05 }); arpegio([1568, 1318, 1046], 0.07, { tipo: "sine", vol: 0.05, dur: 0.35 });
    }
    /** El pintor travieso cambia un color: remolino brillante que sube. */
    function cambia() { if (!libre("cambia", 300)) return; tono(300, 0.4, { tipo: "triangle", hasta: 900, vol: 0.08 }); arpegio([784, 988, 1175, 1568], 0.06, { tipo: "sine", vol: 0.06, dur: 0.3, retraso: 0.1 }); soplo(0.3, { f: 1500, hasta: 4000, q: 3, vol: 0.05 }); }
    /** El duende se ríe (tres notas cortas que suben y bajan). */
    function risa() { if (!libre("risa", 600)) return; [660, 880, 740, 990].forEach(function (f, i) { tono(f, 0.09, { tipo: "triangle", vol: 0.07, retraso: i * 0.1 }); }); }
    /** Se enciende un objeto que sí cambió. */
    function descubre2() { if (!libre("descubre2", 150)) return; arpegio([784, 1175], 0.07, { tipo: "sine", vol: 0.08, dur: 0.25 }); }
    /** Cada toque de color: una nota distinta según el lugar del ciclo. */
    function cicla(i) { if (!libre("cicla", 60)) return; tono(440 * Math.pow(1.122, ((i || 0) * 2) % 12), 0.12, { tipo: "sine", vol: 0.1 }); soplo(0.08, { f: 2000, q: 1, vol: 0.04 }); }
    function intercambia() { if (!libre("intercambia", 200)) return; tono(500, 0.2, { tipo: "sine", hasta: 900, vol: 0.09 }); tono(900, 0.2, { tipo: "sine", hasta: 500, vol: 0.07, retraso: 0.12 }); }
    function sale() { if (!libre("sale", 200)) return; soplo(0.5, { f: 500, hasta: 3000, q: 0.8, vol: 0.12, ataque: 0.05 }); tono(300, 0.4, { tipo: "triangle", hasta: 900, vol: 0.06 }); }
    function encaja() { if (!libre("encaja", 200)) return; tono(260, 0.1, { tipo: "triangle", hasta: 160, vol: 0.14 }); tono(620, 0.14, { tipo: "sine", vol: 0.08, retraso: 0.05 }); }
    function pop() { if (!libre("pop", 60)) return; tono(520 + Math.random() * 300, 0.1, { tipo: "sine", hasta: 880, vol: 0.09 }); }
    function aparece() { if (!libre("aparece", 120)) return; tono(660, 0.12, { tipo: "sine", vol: 0.09 }); tono(990, 0.16, { tipo: "sine", vol: 0.07, retraso: 0.07 }); }
    /** Tomar un bote: un «toc» de lata y un chapoteo corto. */
    function agarra() { if (!libre("agarra", 120)) return; tono(300, 0.08, { tipo: "triangle", hasta: 200, vol: 0.12 }); tono(720, 0.09, { tipo: "sine", vol: 0.06, retraso: 0.03 }); soplo(0.12, { f: 1500, q: 1, vol: 0.05 }); }
    function suelta() { if (!libre("suelta", 150)) return; tono(520, 0.1, { tipo: "triangle", hasta: 300, vol: 0.07 }); }
    /** Pincelada húmeda sobre el objeto. */
    function pinta() { if (!libre("pinta", 150)) return; soplo(0.4, { f: 1200, hasta: 2800, q: 0.8, vol: 0.13, ataque: 0.05 }); tono(400, 0.3, { tipo: "sine", hasta: 700, vol: 0.05 }); }
    /** Amable: la pintura resbala (dos notas que bajan y un gotear), nunca un zumbido. */
    function no() { if (!libre("no", 300)) return; tono(392, 0.14, { tipo: "triangle", vol: 0.09 }); tono(330, 0.2, { tipo: "triangle", vol: 0.08, retraso: 0.13 }); soplo(0.25, { f: 900, hasta: 400, q: 1.2, vol: 0.05, retraso: 0.1 }); }
    function resbala() { if (!libre("resbala", 200)) return; for (var i = 0; i < 3; i++) tono(900 - i * 120, 0.08, { tipo: "sine", hasta: 500 - i * 60, vol: 0.05, retraso: 0.1 + i * 0.12 }); }
    function acierta() {
        if (!libre("acierta", 300)) return;
        soplo(0.3, { f: 900, hasta: 3000, q: 1, vol: 0.1 }); arpegio([523, 659, 784, 1046], 0.07, { tipo: "triangle", vol: 0.11, dur: 0.4, retraso: 0.06 }); campana(2093, 0.4, 0.09);
    }
    function rebota() { if (!libre("rebota", 200)) return; tono(260, 0.12, { tipo: "sine", hasta: 520, vol: 0.12 }); tono(390, 0.14, { tipo: "sine", hasta: 700, vol: 0.09, retraso: 0.2 }); }
    function estrella() { if (!libre("estrella", 150)) return; tono(1318 + Math.random() * 200, 0.2, { tipo: "sine", vol: 0.09 }); campana(1568, 0, 0.06); }
    function encender() { if (!libre("encender", 400)) return; arpegio([523, 784, 1046], 0.07, { tipo: "sine", vol: 0.06, dur: 0.4 }); }
    function rondaLista() { if (!libre("rondaLista", 800)) return; arpegio([392, 523, 659, 784, 1046], 0.09, { tipo: "triangle", vol: 0.11, dur: 0.45 }); campana(2093, 0.55, 0.1); }
    function pegaFoto() { if (!libre("pegaFoto", 120)) return; soplo(0.12, { f: 2200, q: 2, vol: 0.1 }); tono(240, 0.08, { tipo: "triangle", hasta: 160, vol: 0.1, retraso: 0.08 }); }
    function final() {
        if (!libre("final", 1500)) return;
        arpegio([523, 659, 784, 1046, 1318, 1568], 0.11, { tipo: "triangle", vol: 0.12, dur: 0.55 });
        campana(2093, 0.75, 0.12); tono(262, 1.3, { tipo: "sine", vol: 0.08, ataque: 0.2, retraso: 0.2 });
    }
    function medalla() { if (!libre("medalla", 800)) return; arpegio([784, 988, 1175, 1568], 0.1, { tipo: "triangle", vol: 0.1, dur: 0.5 }); campana(2349, 0.45, 0.1); }
    function pista() { if (!libre("pista", 900)) return; tono(988, 0.25, { tipo: "sine", vol: 0.06 }); tono(1318, 0.3, { tipo: "sine", vol: 0.05, retraso: 0.14 }); arpegio([1568, 1976, 2637], 0.05, { tipo: "sine", vol: 0.05, dur: 0.35, retraso: 0.3 }); }
    function ui() { if (!libre("ui", 150)) return; tono(520, 0.15, { tipo: "sine", hasta: 880, vol: 0.1 }); tono(1040, 0.12, { tipo: "sine", vol: 0.04, retraso: 0.05 }); }
    /** La chistera escupe un objeto: «plop» redondo. */
    function plop() { if (!libre("plop", 100)) return; tono(180, 0.14, { tipo: "sine", hasta: 520, vol: 0.16 }); tono(780, 0.1, { tipo: "triangle", vol: 0.06, retraso: 0.08 }); }
    /** Abracadabra: remolino brillante que sube. */
    function abracadabra() { if (!libre("abra", 400)) return; arpegio([523, 659, 784, 988, 1318, 1760], 0.06, { tipo: "sine", vol: 0.07, dur: 0.35 }); soplo(0.5, { f: 1500, hasta: 5000, q: 3, vol: 0.05 }); }
    function tic(grave) { if (!libre("tic", 200)) return; tono(grave ? 660 : 880, 0.06, { tipo: "triangle", vol: 0.11 }); }

    // ------------------------------------------------------------------ volumen (comun/volumen.js)

    function desbloquear() { try { if (crear() && ctx.state === "suspended") ctx.resume(); } catch (e) { /* sin audio */ } }
    function volumenFondo(p) { nivelFondo = Math.max(0, Math.min(100, Number(p) || 0)) / 100 * 1.4; if (busFondo) busFondo.gain.setTargetAtTime(nivelFondo, ahora(), 0.08); }
    function volumenEfectos(p) { nivelEfectos = Math.max(0, Math.min(100, Number(p) || 0)) / 100; if (busEfectos) busEfectos.gain.setTargetAtTime(nivelEfectos, ahora(), 0.08); }
    function silenciar(on) { mudo = !!on; if (maestro) maestro.gain.setTargetAtTime(mudo ? 0 : 1, ahora(), 0.05); }
    function agachar(on) { if (busEfectos) busEfectos.gain.setTargetAtTime(on ? nivelEfectos * 0.6 : nivelEfectos, ahora(), 0.15); }
    function detenerTodo() { silenciar(true); }
    function reanudar() { desbloquear(); silenciar(false); }

    global.SonidosMago = {
        cubre: cubre, descubre: descubre, risa: risa, descubre2: descubre2, cicla: cicla, intercambia: intercambia, sale: sale, encaja: encaja, cambia: cambia, pop: pop, aparece: aparece, agarra: agarra, suelta: suelta, pinta: pinta, no: no, resbala: resbala,
        acierta: acierta, rebota: rebota, estrella: estrella, encender: encender, rondaLista: rondaLista, pegaFoto: pegaFoto, final: final, medalla: medalla, pista: pista, ui: ui, tic: tic, plop: plop, abracadabra: abracadabra,
        desbloquear: desbloquear, volumenFondo: volumenFondo, volumenEfectos: volumenEfectos, silenciar: silenciar,
        agachar: agachar, detenerTodo: detenerTodo, reanudar: reanudar,
        get contexto() { return ctx; }
    };
})(typeof window !== "undefined" ? window : globalThis);
