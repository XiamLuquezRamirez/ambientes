/**
 * SonidosTextura — audio sintetizado de "Encuentra la textura" (window.SonidosTextura), con los propios del Laboratorio de
 * Análisis (swoosh-soft del peluche, escáner, calibración, precisión, prensa, rodillo, vidrio, abrazo e impresora). Copia del reto 1 del taller
 * (el sillón) más los del reto 2, la mesa: madera seca, seda, campanilla de vidrio, ¡rasc! del lijado, paño, astilla,
 * lupa, cartel de neón, ¡ding! final y el mapa que brilla. Del reto 1 y del juego áspero: puff (algodón), piedra, madera, metal, el asiento duro, ¡fuuush-boing!,
 * el suspiro de Zeus, cada porción de relleno, las puntadas de la costura y el rebote amable de lo que no sirve.
 * Del reto 3 (el frotado): corteza, hoja seca, plástico, papel, concha, ¡frrr! del crayón, la almohadilla de pintura,
 * el sello, el encaje, el marco, el vuelo de la obra, colgarla en la pared y pasar la página.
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

    // ------------------------------------------------------------------ taller de restauración

    /** Algodón: ¡puff! (soplo afelpado, muy suave). */
    function puff() {
        if (!libre("puff", 260)) return;
        soplo(0.34, 0.2, 700, 260, 0, "lowpass", 0.6);
        soplo(0.22, 0.07, 1400, 700, 0.04, "bandpass", 0.8);
        tono("sine", 320, 220, 0.18, 0.05);
    }

    /** Piedra: golpe seco y suave. */
    function piedra() {
        if (!libre("piedra", 380)) return;
        tono("sine", 150, 90, 0.16, 0.34);
        tono("triangle", 300, 160, 0.06, 0.08);
        soplo(0.06, 0.12, 1600, 900, 0, "bandpass", 1.6);
    }

    /** Madera: golpecito hueco (toc-toc). */
    function madera() {
        if (!libre("madera", 380)) return;
        [0, 0.14].forEach(function (r) {
            tono("sine", 620, 430, 0.09, 0.22, r);
            tono("triangle", 1240, 860, 0.04, 0.05, r);
            soplo(0.035, 0.08, 2400, 2000, r, "bandpass", 4);
        });
    }

    /** Metal: campanilla (parciales inarmónicas). */
    function metal() {
        if (!libre("metal", 380)) return;
        tono("sine", 1568, 1568, 1.1, 0.09);
        tono("sine", 1568 * 2.76, 1568 * 2.76, 0.6, 0.035);
        tono("sine", 1568 * 5.4, 1568 * 5.4, 0.3, 0.015);
        tono("triangle", 784, 784, 0.4, 0.03);
    }

    /** El asiento de madera dura: ¡TOC! cómico, crujido y un rebotecito. */
    function sillonDuro() {
        tono("sine", 120, 60, 0.22, 0.42);
        tono("square", 240, 120, 0.05, 0.08);
        soplo(0.08, 0.2, 1800, 700, 0, "bandpass", 1.4);
        soplo(0.3, 0.12, 2600, 1200, 0.06, "bandpass", 3, true);
        tono("sine", 300, 700, 0.18, 0.12, 0.22);
        tono("sine", 700, 420, 0.2, 0.08, 0.4);
    }

    /** ¡Fuuush-boing! al sentarse en el cojín mullido. */
    function fuushBoing() {
        soplo(0.7, 0.2, 1200, 260, 0, "lowpass", 0.6);
        soplo(0.5, 0.08, 2200, 600, 0.05, "bandpass", 0.7);
        tono("sine", 180, 420, 0.16, 0.16, 0.55);
        tono("sine", 420, 260, 0.22, 0.12, 0.7);
        tono("sine", 260, 340, 0.18, 0.06, 0.9);
    }

    /** Suspiro satisfecho (aire que baja). */
    function suspiro() {
        soplo(1.1, 0.12, 900, 300, 0, "bandpass", 0.9);
        tono("sine", 330, 220, 0.9, 0.04, 0.05);
    }

    /** Una porción de algodón entra en la funda. */
    function relleno() {
        if (!libre("relleno", 120)) return;
        soplo(0.28, 0.16, 900, 300, 0, "lowpass", 0.6);
        var f = 500 + Math.random() * 200;
        tono("sine", f, f * 1.6, 0.12, 0.08, 0.12);
    }

    /** Puntada de la costura mágica. */
    function puntada() {
        if (!libre("puntada", 70)) return;
        var f = 1800 + Math.random() * 600;
        tono("sine", f, f * 1.2, 0.05, 0.05);
        soplo(0.04, 0.04, 5000, 4000, 0, "highpass", 1);
    }

    /** La muestra que no sirve rebota amablemente (sin alarma). */
    function rebote() {
        tono("sine", 360, 520, 0.12, 0.1);
        tono("sine", 520, 400, 0.16, 0.08, 0.12);
    }

    /** Un robot ayudante pita contento. */
    function robot() {
        if (!libre("robot", 900)) return;
        [0, 0.09, 0.18].forEach(function (r, i) { tono("square", 880 + i * 220, 880 + i * 220, 0.06, 0.025, r); });
    }

    /** El cojín se infla del todo. */
    function inflar() {
        soplo(0.9, 0.16, 300, 1300, 0, "lowpass", 0.7);
        [659.25, 783.99, 1046.5].forEach(function (f, i) { campana(f, 0.06, 0.4 + i * 0.1, 0.9); });
    }

    // ------------------------------------------------------------------ reto 2: la mesa de madera rústica

    /** Tablón de madera rugosa: golpe seco con crujido de astillas. */
    function maderaSeca() {
        if (!libre("maderaSeca", 380)) return;
        tono("sine", 520, 300, 0.1, 0.24);
        tono("triangle", 1040, 600, 0.04, 0.05);
        soplo(0.05, 0.12, 2600, 1800, 0, "bandpass", 3);
        soplo(0.16, 0.06, 3800, 2600, 0.08, "bandpass", 2.5, true);
    }

    /** Seda: roce suave de tela que se mueve (fffuuu). */
    function seda() {
        if (!libre("seda", 380)) return;
        soplo(0.55, 0.12, 1800, 3400, 0, "bandpass", 0.7);
        soplo(0.4, 0.05, 5200, 4200, 0.1, "highpass", 0.6);
    }

    /** Vidrio: campanilla delicada y clara. */
    function campanilla() {
        if (!libre("campanilla", 380)) return;
        campana(2093, 0.06, 0, 1.1);
        campana(2637, 0.035, 0.08, 0.9);
    }

    /** Un tramo de lijado: ¡rasc! (más fuerte cuanto más rápido se frota; v 0..1). */
    function rasc(v) {
        if (!libre("rasc", 95)) return;
        var k = 0.55 + 0.45 * Math.max(0, Math.min(1, Number(v) || 0.5));
        var f = 2400 + Math.random() * 900;
        soplo(0.13, 0.2 * k, f, f * 0.75, 0, "bandpass", 1.5, true);
        soplo(0.09, 0.07 * k, 5200, 4300, 0.02, "highpass", 0.8, true);
    }

    /** El paño de Zoe: frote blandito que no sirve. */
    function pano() {
        if (!libre("pano", 260)) return;
        soplo(0.3, 0.1, 900, 600, 0, "lowpass", 0.7);
    }

    /** Astilla que salta. */
    function astilla() {
        if (!libre("astilla", 160)) return;
        soplo(0.05, 0.12, 3600, 2400, 0, "bandpass", 4);
        tono("triangle", 1400, 900, 0.05, 0.04);
    }

    /** La lupa se acerca (zuum). */
    function lupa() {
        if (!libre("lupa", 500)) return;
        tono("sine", 500, 1100, 0.22, 0.05);
        soplo(0.25, 0.04, 1200, 2600, 0, "bandpass", 1);
    }

    /** El cartel luminoso se enciende (zumbido y clic). */
    function neon() {
        tono("square", 120, 120, 0.35, 0.025);
        tono("sine", 240, 240, 0.4, 0.03, 0.05);
        tono("sine", 1760, 1760, 0.06, 0.04, 0.38);
    }

    /** Final del lijado: ¡rasc-rasc… DING! */
    function ding() {
        [0, 0.14].forEach(function (r) { soplo(0.12, 0.2, 2800, 2100, r, "bandpass", 1.5, true); });
        campana(1567.98, 0.12, 0.4, 1.6);
        campana(2093, 0.06, 0.46, 1.4);
    }

    /** El mapa grabado se ilumina. */
    function mapa() {
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach(function (f, i) { campana(f, 0.05, i * 0.09, 1); });
    }


    // ------------------------------------------------------------------ reto 3: el frotado artístico

    /** Corteza: crujido leñoso, ¡crac, crac! */
    function corteza() {
        if (!libre("corteza", 380)) return;
        tono("sine", 300, 180, 0.1, 0.22);
        soplo(0.07, 0.14, 2200, 1500, 0, "bandpass", 3, true);
        soplo(0.12, 0.08, 3200, 2400, 0.08, "bandpass", 2.5, true);
        tono("triangle", 900, 500, 0.04, 0.05, 0.14);
    }

    /** Hoja seca: cric, crac de hoja que se arruga. */
    function hoja() {
        if (!libre("hoja", 380)) return;
        soplo(0.25, 0.1, 3000, 5000, 0, "bandpass", 1.2, true);
        soplo(0.1, 0.06, 4200, 3600, 0.12, "highpass", 1, true);
    }

    /** Plástico: tic, tic. */
    function plastico() {
        if (!libre("plastico", 300)) return;
        tono("square", 1500, 1500, 0.03, 0.035);
        tono("square", 1700, 1700, 0.03, 0.035, 0.09);
    }

    /** Papel: fsss delgado (también cuando la hoja cae sobre la mesa). */
    function papel() {
        if (!libre("papel", 300)) return;
        soplo(0.3, 0.09, 1800, 3000, 0, "bandpass", 0.8, true);
    }

    /** Concha de mar: clic brillante. */
    function concha() {
        if (!libre("concha", 300)) return;
        campana(1760, 0.05, 0, 0.5);
        tono("triangle", 1100, 1300, 0.05, 0.06);
    }

    /** Un tramo de crayón sobre el papel: ¡frrr! (corto; se repite mientras se frota y se calla al parar). */
    function crayon() {
        if (!libre("crayon", 70)) return;
        var f = 800 + Math.random() * 400;
        soplo(0.09, 0.13, f, f * 0.8, 0, "bandpass", 2.2, true);
        soplo(0.06, 0.05, 2600, 2200, 0.02, "bandpass", 1.5, true);
    }

    /** La hoja se moja en la almohadilla de pintura: plof húmedo. */
    function tampon() {
        if (!libre("tampon", 120)) return;
        plop(0.12, 0, 320);
        soplo(0.12, 0.08, 700, 400, 0, "lowpass", 0.8);
    }

    /** La hoja se aprieta sobre el papel: ¡pum! suave y un brillito. */
    function sello() {
        tono("sine", 180, 90, 0.16, 0.25);
        soplo(0.18, 0.1, 1200, 500, 0.02, "lowpass", 0.7);
        campana(1318.5, 0.04, 0.12, 0.5);
    }

    /** Un material encaja en su huella o en su zona. */
    function encaje() {
        tono("triangle", 900, 1400, 0.07, 0.1);
        campana(1567.98, 0.07, 0.06, 0.7);
        campana(2093, 0.04, 0.12, 0.6);
    }

    /** Aparece el marco de madera. */
    function marco() {
        tono("sine", 420, 300, 0.08, 0.2);
        tono("sine", 520, 380, 0.08, 0.18, 0.12);
        campana(1046.5, 0.06, 0.25, 1);
    }

    /** La obra viaja por el aire hasta la pared. */
    function vuelo() { soplo(0.9, 0.08, 600, 2400, 0, "bandpass", 0.9); }

    /** La obra se cuelga: toc en la pared y campanitas. */
    function colgar() {
        tono("sine", 640, 420, 0.07, 0.22);
        tono("triangle", 1280, 700, 0.04, 0.05);
        [1046.5, 1318.5, 1567.98].forEach(function (f, i) { campana(f, 0.05, 0.12 + i * 0.08, 0.9); });
    }

    /** Se pasa una página del libro. */
    function pagina() { soplo(0.22, 0.1, 2400, 4200, 0, "highpass", 0.7, true); }


    // ------------------------------------------------------------------ laboratorio de análisis (propios de este juego)

    /** Fricción delicada del peluche: ¡swoosh-soft! (soplo aterciopelado con un brillito). */
    function swooshSoft() {
        if (!libre("swooshSoft", 300)) return;
        soplo(0.38, 0.16, 1400, 500, 0, "lowpass", 0.6);
        soplo(0.26, 0.06, 2600, 1500, 0.06, "bandpass", 1.4);
        if (Math.random() < 0.4) campana(1567.98 + Math.random() * 400, 0.025, 0.05, 0.4);
    }

    /** Pitido de lectura del escáner (sube y baja). */
    function escaneo() {
        if (!libre("escaneo", 700)) return;
        tono("sine", 660, 1320, 0.18, 0.05);
        tono("sine", 1320, 990, 0.14, 0.035, 0.18);
    }

    /** Inicio del escaneo: barrido ascendente con campanitas. */
    function iniciarEscaneo() {
        tono("sawtooth", 180, 720, 0.6, 0.035);
        tono("sine", 360, 1440, 0.6, 0.06);
        [1046.5, 1318.5, 1567.98].forEach(function (f, i) { campana(f, 0.04, 0.5 + i * 0.09, 0.6); });
    }

    /** Los módulos se encienden: el análisis está listo. */
    function modulosListos() {
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach(function (f, i) { campana(f, 0.05, i * 0.07, 0.5); });
    }

    /** Onda amarilla de calibración (respuesta incorrecta, amable). */
    function calibrar() {
        tono("sine", 520, 390, 0.22, 0.09);
        tono("sine", 390, 440, 0.25, 0.07, 0.2);
        soplo(0.4, 0.04, 800, 1800, 0.05, "bandpass", 3);
    }

    /** Indicador verde de alta precisión. */
    function precision() {
        tono("square", 1318.5, 1318.5, 0.07, 0.03);
        tono("square", 1760, 1760, 0.1, 0.03, 0.08);
        campana(2093, 0.05, 0.18, 0.7);
    }

    /** La prensa baja (siseo neumático) y sube. */
    function prensaBaja() {
        if (!libre("prensaBaja", 400)) return;
        soplo(0.35, 0.09, 3200, 1200, 0, "highpass", 0.8);
        tono("sine", 220, 140, 0.3, 0.05, 0.05);
    }
    function prensaSube() {
        if (!libre("prensaSube", 400)) return;
        soplo(0.3, 0.07, 1400, 3600, 0, "highpass", 0.8);
    }

    /** Rodillo de plastilina que rueda (blando, con un plop). */
    function rodar() {
        if (!libre("rodar", 160)) return;
        soplo(0.16, 0.06, 500, 300, 0, "lowpass", 0.8);
    }

    /** Se borra el vaho del vidrio (chirrido suave de dedo sobre cristal). */
    function vidrio() {
        if (!libre("vidrio", 260)) return;
        tono("sine", 1900 + Math.random() * 500, 2300, 0.12, 0.018);
        soplo(0.16, 0.04, 3000, 5000, 0, "highpass", 1);
    }

    /** Abrazo del oso a la nube. */
    function abrazo() {
        soplo(0.5, 0.12, 700, 300, 0, "lowpass", 0.6);
        [783.99, 987.77, 1174.66].forEach(function (f, i) { campana(f, 0.05, 0.2 + i * 0.1, 0.8); });
    }

    /** La impresora del diploma. */
    function imprimir() {
        for (var i = 0; i < 8; i++) tono("square", 300 + (i % 2) * 80, 300 + (i % 2) * 80, 0.05, 0.02, i * 0.09);
        soplo(0.8, 0.04, 2000, 2400, 0, "bandpass", 2, true);
    }

    /** Sonido de un material al tocarlo (nombre = material.sonido). */
    function material(nombre) {
        var f = {
            fluff: fluff, toc: toc, rasp: rasp, jeje: jeje, roce: roce, fiu: fiu, tac: tac, squeak: squeak,
            puff: puff, piedra: piedra, madera: madera, metal: metal,
            maderaSeca: maderaSeca, seda: seda, campanilla: campanilla,
            corteza: corteza, hoja: hoja, plastico: plastico, papel: papel, concha: concha
        }[nombre];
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
        swooshSoft: swooshSoft, escaneo: escaneo, iniciarEscaneo: iniciarEscaneo, modulosListos: modulosListos,
        calibrar: calibrar, precision: precision, prensaBaja: prensaBaja, prensaSube: prensaSube, rodar: rodar,
        vidrio: vidrio, abrazo: abrazo, imprimir: imprimir,
        material: material,
        fluff: fluff,
        toc: toc,
        rasp: rasp,
        jeje: jeje,
        roce: roce,
        fiu: fiu,
        tac: tac,
        squeak: squeak,
        puff: puff,
        piedra: piedra,
        madera: madera,
        metal: metal,
        sillonDuro: sillonDuro,
        fuushBoing: fuushBoing,
        suspiro: suspiro,
        relleno: relleno,
        puntada: puntada,
        rebote: rebote,
        robot: robot,
        inflar: inflar,
        maderaSeca: maderaSeca,
        seda: seda,
        campanilla: campanilla,
        rasc: rasc,
        pano: pano,
        astilla: astilla,
        lupa: lupa,
        neon: neon,
        ding: ding,
        mapa: mapa,
        boton: boton,
        aparece: aparece,
        elige: elige,
        error: error,
        acierto: acierto,
        corteza: corteza, hoja: hoja, plastico: plastico, papel: papel, concha: concha, crayon: crayon,
        tampon: tampon, sello: sello, encaje: encaje, marco: marco, vuelo: vuelo, colgar: colgar, pagina: pagina,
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
