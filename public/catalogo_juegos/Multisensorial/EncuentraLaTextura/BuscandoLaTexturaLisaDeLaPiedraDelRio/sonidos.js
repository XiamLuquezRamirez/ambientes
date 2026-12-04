/**
 * SonidosTextura — audio sintetizado de "Encuentra la textura" (window.SonidosTextura).
 * Sin archivos: si no hay Web Audio, todo queda en silencio sin errores.
 *
 * Cada material suena como se siente: el algodón afelpado (¡swoosh-fluff!), la piedra dura (¡toc-toc!), la lija
 * carrasposa (¡rrrasch!), el peluche que ríe (¡je, je!), la piedra lisa que resbala (¡fiiiu!, tac tac) y la esponja
 * que chilla (¡squeak!). Dos buses (fondo y efectos) sobre un compresor suave: comun/volumen.js usa
 * volumenFondo/volumenEfectos. Los sonidos repetidos tienen un tope para no amontonarse mientras se frota.
 */
(function (global) {
    "use strict";

    var ctx = null, maestro = null, busFondo = null, busEfectos = null;
    var nivelFondo = 0.3, nivelEfectos = 0.9, mudo = false;
    var ruidoBuf = null;
    var ultimo = {};

    function crear() {
        if (ctx && ctx.state !== "closed") return ctx;
        var AC = global.AudioContext || global.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        var comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.ratio.value = 4;
        comp.attack.value = 0.004;
        comp.release.value = 0.22;
        maestro = ctx.createGain();
        maestro.gain.value = mudo ? 0 : 1;
        busFondo = ctx.createGain();
        busFondo.gain.value = nivelFondo;
        busEfectos = ctx.createGain();
        busEfectos.gain.value = nivelEfectos;
        busFondo.connect(comp);
        busEfectos.connect(comp);
        comp.connect(maestro);
        maestro.connect(ctx.destination);
        ruidoBuf = null;
        return ctx;
    }

    function desbloquear() {
        try {
            crear();
            if (ctx && ctx.state === "suspended") ctx.resume();
        } catch (e) { /* sin audio */ }
        return ctx;
    }

    function ahora() { return ctx ? ctx.currentTime : 0; }
    function listo() { return !!ctx && !mudo; }

    function libre(nombre, ms) {
        var t = Date.now();
        if (ultimo[nombre] && t - ultimo[nombre] < ms) return false;
        ultimo[nombre] = t;
        return true;
    }

    function tono(tipo, f0, f1, dur, vol, retraso) {
        if (!listo()) return;
        var t = ahora() + (retraso || 0);
        var o = ctx.createOscillator();
        var g = ctx.createGain();
        o.type = tipo;
        o.frequency.setValueAtTime(Math.max(30, f0), t);
        if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.015, dur * 0.2));
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g);
        g.connect(busEfectos);
        o.start(t);
        o.stop(t + dur + 0.05);
    }

    function campana(f, vol, retraso, dur) {
        tono("sine", f, f, dur || 0.9, vol, retraso);
        tono("sine", f * 2.01, f * 2.01, (dur || 0.9) * 0.6, vol * 0.35, retraso);
        tono("triangle", f * 3, f * 3, (dur || 0.9) * 0.25, vol * 0.1, retraso);
    }

    function ruido() {
        if (ruidoBuf && ruidoBuf.sampleRate === ctx.sampleRate) return ruidoBuf;
        var n = Math.floor(ctx.sampleRate * 1.5);
        ruidoBuf = ctx.createBuffer(1, n, ctx.sampleRate);
        var d = ruidoBuf.getChannelData(0);
        for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
        return ruidoBuf;
    }

    /** Ruido filtrado con envolvente: soplos, raspados y chapoteos. */
    function soplo(dur, vol, f0, f1, retraso, tipoFiltro, q, granulado) {
        if (!listo()) return;
        var t = ahora() + (retraso || 0);
        var src = ctx.createBufferSource();
        src.buffer = ruido();
        src.loop = true;
        src.playbackRate.value = 0.8 + Math.random() * 0.4;
        var fil = ctx.createBiquadFilter();
        fil.type = tipoFiltro || "bandpass";
        fil.Q.value = q || 1.2;
        fil.frequency.setValueAtTime(f0, t);
        fil.frequency.exponentialRampToValueAtTime(Math.max(40, f1 || f0), t + dur);
        var g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.03, dur * 0.25));
        if (granulado) {
            // el raspado de la lija: la fuerza sube y baja muy rápido (granos)
            var pasos = Math.floor(dur / 0.028);
            for (var i = 1; i < pasos; i++) {
                g.gain.setValueAtTime(vol * (0.35 + Math.random() * 0.65), t + i * 0.028);
            }
        }
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        src.connect(fil);
        fil.connect(g);
        g.connect(busEfectos);
        src.start(t);
        src.stop(t + dur + 0.05);
    }

    // ------------------------------------------------------------------ sonidos de los materiales

    /** Algodón: ¡swoosh-fluff! (soplo afelpado y grave). */
    function fluff() {
        if (!libre("fluff", 320)) return;
        soplo(0.42, 0.22, 900, 320, 0, "lowpass", 0.7);
        soplo(0.3, 0.1, 1600, 600, 0.08, "bandpass", 0.9);
    }

    /** Piedra: ¡toc-toc! (dos golpes duros). */
    function toc() {
        if (!libre("toc", 520)) return;
        [0, 0.16].forEach(function (r) {
            tono("sine", 210, 120, 0.12, 0.32, r);
            tono("square", 900, 400, 0.025, 0.06, r);
            soplo(0.05, 0.12, 2400, 1800, r, "bandpass", 2);
        });
    }

    /** Lija: ¡rrrr-rasch! (raspado granulado). */
    function rasp() {
        if (!libre("rasp", 300)) return;
        soplo(0.34, 0.26, 3200, 2200, 0, "bandpass", 1.6, true);
        soplo(0.2, 0.12, 5200, 4200, 0.12, "highpass", 0.8, true);
    }

    /** Peluche: ¡je, je! (dos risitas). */
    function jeje() {
        if (!libre("jeje", 900)) return;
        [0, 0.2].forEach(function (r) {
            tono("triangle", 720, 560, 0.13, 0.16, r);
            tono("sine", 1440, 1120, 0.1, 0.05, r);
        });
        soplo(0.3, 0.04, 1200, 900, 0.02, "bandpass", 2);
    }

    /** Pelito que se peina (roce muy suave). */
    function roce() {
        if (!libre("roce", 260)) return;
        soplo(0.22, 0.08, 2200, 1500, 0, "bandpass", 0.8);
    }

    /** Piedra lisa: ¡fiiiiu! (resbala rapidísimo). */
    function fiu() {
        if (!libre("fiu", 420)) return;
        tono("sine", 1900, 700, 0.36, 0.13);
        tono("sine", 3800, 1400, 0.3, 0.03);
        soplo(0.3, 0.06, 4000, 2000, 0, "highpass", 0.7);
    }

    /** Piedra lisa: tac tac (golpe duro y limpio). */
    function tac() {
        if (!libre("tac", 420)) return;
        [0, 0.13].forEach(function (r) {
            tono("sine", 520, 300, 0.07, 0.26, r);
            soplo(0.04, 0.14, 3800, 2800, r, "bandpass", 3);
        });
    }

    /** Esponja: ¡squeak! y burbujitas. */
    function squeak() {
        if (!libre("squeak", 450)) return;
        tono("sine", 1100, 1750, 0.16, 0.12);
        tono("sine", 1750, 1300, 0.12, 0.08, 0.15);
        plop(0.05, 0.1, 900);
        plop(0.04, 0.2, 1200);
    }

    function plop(vol, retraso, f) {
        var b = f || (500 + Math.random() * 500);
        tono("sine", b, b * 2.2, 0.08, vol || 0.06, retraso || 0);
    }

    // ------------------------------------------------------------------ respuestas del juego

    function boton() { tono("sine", 880, 880, 0.09, 0.08); tono("sine", 1318.5, 1318.5, 0.06, 0.04, 0.03); }

    function aparece() {
        [659.25, 783.99, 987.77].forEach(function (f, i) { campana(f, 0.05, i * 0.07, 0.5); });
    }

    /** El niño eligió una muestra (antes de saber si es la correcta). */
    function elige() { tono("sine", 600, 900, 0.12, 0.12); plop(0.05, 0.05, 1000); }

    /** Error suave: "mmm, esa no" (sin alarma). */
    function error() {
        tono("triangle", 440, 392, 0.22, 0.1);
        tono("triangle", 392, 330, 0.3, 0.09, 0.2);
    }

    function acierto() {
        [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { campana(f, 0.09, i * 0.09, 1); });
    }

    /** La nube feliz crece y abraza la pantalla. */
    function nube() {
        soplo(1.6, 0.16, 300, 1400, 0, "lowpass", 0.6);
        soplo(1.2, 0.06, 1800, 3000, 0.3, "bandpass", 0.7);
        [783.99, 987.77, 1174.66, 1567.98].forEach(function (f, i) { campana(f, 0.05, 0.5 + i * 0.12, 1.1); });
    }

    /** La lija pule la madera: una pasada. */
    function pulir() {
        soplo(0.42, 0.2, 2600, 1800, 0, "bandpass", 1.4, true);
    }

    function brillo() {
        if (!libre("brillo", 120)) return;
        var f = [1318.5, 1567.98, 1760, 2093][Math.floor(Math.random() * 4)];
        campana(f, 0.05, 0, 0.6);
    }

    /** La piedra baja por el tobogán de agua. */
    function agua() {
        soplo(2.0, 0.14, 700, 2400, 0, "bandpass", 0.8);
        soplo(2.0, 0.08, 300, 500, 0, "lowpass", 0.6);
        for (var i = 0; i < 10; i++) plop(0.04, 0.15 + i * 0.17);
        tono("sine", 1500, 600, 0.6, 0.08, 1.4);
    }

    function chapoteo() {
        soplo(0.4, 0.2, 1500, 400, 0, "bandpass", 0.8);
        for (var i = 0; i < 4; i++) plop(0.05, 0.05 + i * 0.06);
    }

    /** Piedra contra el coco: toc hueco. */
    function golpeCoco() {
        tono("sine", 260, 170, 0.14, 0.34);
        tono("triangle", 520, 380, 0.06, 0.1);
        soplo(0.06, 0.14, 1800, 1200, 0, "bandpass", 2.5);
    }

    function crack() {
        soplo(0.18, 0.3, 3000, 900, 0, "bandpass", 1.1, true);
        tono("square", 160, 80, 0.12, 0.06);
    }

    function partir() {
        crack();
        soplo(0.5, 0.2, 1400, 500, 0.12, "bandpass", 0.8);
        for (var i = 0; i < 6; i++) plop(0.05, 0.2 + i * 0.07);
        acierto();
    }

    /** Pajaritos que pasan cantando. */
    function pio() {
        if (!libre("pio", 1500)) return;
        [0, 0.16, 0.5, 0.64].forEach(function (r) {
            tono("sine", 2600, 3400, 0.09, 0.05, r);
            tono("sine", 3400, 2800, 0.07, 0.04, r + 0.08);
        });
    }

    /** Patos del río: cuac, cuac. */
    function cuac() {
        if (!libre("cuac", 1200)) return;
        [0, 0.22].forEach(function (r) {
            tono("sawtooth", 520, 380, 0.14, 0.06, r);
            soplo(0.12, 0.05, 900, 700, r, "bandpass", 3);
        });
    }

    function agarrar() { tono("sine", 520, 780, 0.1, 0.08); }

    function soltar() { tono("sine", 780, 520, 0.12, 0.08); plop(0.05, 0.08, 700); }

    function victoria() {
        [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { campana(f, 0.09, i * 0.12, 1.1); });
        campana(1318.5, 0.06, 0.55, 1.4);
    }

    function fanfarria() {
        var notas = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5];
        notas.forEach(function (f, i) {
            tono("triangle", f, f, 0.32, 0.07, i * 0.15);
            tono("sine", f / 2, f / 2, 0.32, 0.04, i * 0.15);
        });
    }

    function pausa(on) {
        if (on) tono("sine", 660, 440, 0.2, 0.07);
        else tono("sine", 440, 660, 0.2, 0.07);
    }

    /** Sonido del material al frotarlo (nombre = material.sonidoFrote). */
    function material(nombre) {
        var f = { fluff: fluff, toc: toc, rasp: rasp, jeje: jeje, roce: roce, fiu: fiu, tac: tac, squeak: squeak }[nombre];
        if (f) f();
    }

    // ------------------------------------------------------------------ volumen

    function volumenFondo(pct) {
        nivelFondo = Math.max(0, Math.min(100, Number(pct) || 0)) / 100 * 0.7;
        if (busFondo && ctx) busFondo.gain.setTargetAtTime(nivelFondo, ahora(), 0.08);
    }

    function volumenEfectos(pct) {
        nivelEfectos = Math.max(0, Math.min(100, Number(pct) || 0)) / 100;
        if (busEfectos && ctx) busEfectos.gain.setTargetAtTime(nivelEfectos, ahora(), 0.08);
    }

    function silenciar(on) {
        mudo = !!on;
        if (maestro && ctx) maestro.gain.setTargetAtTime(mudo ? 0 : 1, ahora(), 0.08);
    }

    function agachar(on) {
        if (!busFondo || !ctx) return;
        busFondo.gain.setTargetAtTime(on ? nivelFondo * 0.3 : nivelFondo, ahora(), 0.15);
    }

    function detenerTodo() { silenciar(true); }

    function reanudar() {
        desbloquear();
        silenciar(false);
    }

    global.SonidosTextura = {
        desbloquear: desbloquear,
        material: material,
        fluff: fluff,
        toc: toc,
        rasp: rasp,
        jeje: jeje,
        roce: roce,
        fiu: fiu,
        tac: tac,
        squeak: squeak,
        boton: boton,
        aparece: aparece,
        elige: elige,
        error: error,
        acierto: acierto,
        nube: nube,
        pulir: pulir,
        brillo: brillo,
        agua: agua,
        chapoteo: chapoteo,
        golpeCoco: golpeCoco,
        crack: crack,
        partir: partir,
        pio: pio,
        cuac: cuac,
        agarrar: agarrar,
        soltar: soltar,
        victoria: victoria,
        fanfarria: fanfarria,
        pausa: pausa,
        volumenFondo: volumenFondo,
        volumenEfectos: volumenEfectos,
        silenciar: silenciar,
        agachar: agachar,
        detenerTodo: detenerTodo,
        reanudar: reanudar
    };
})(typeof window !== "undefined" ? window : global);
