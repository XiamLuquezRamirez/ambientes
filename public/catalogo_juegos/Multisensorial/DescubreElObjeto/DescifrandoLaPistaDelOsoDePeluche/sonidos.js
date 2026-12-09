/**
 * SonidosRadar — efectos de «Descifrando la Pista del Oso de Peluche», El Radar del Detective Sensorial (§ 22). Nuevos: triunfal
 * (fanfarria corta), bipbup (error de radar), estatica, barrido (ping de radar), luz (encendido de lámpara), lanzar (whoosh), perilla
 * (clic de dial), garra (motor) y pasoHuella. Se conservan los de El Cofre de Cristal (§ 21), que a su vez traen los del Cofre del Bosque
 * (se conservan los de textura y de interfaz) más chimeglimmer (acierto: campanitas cristalinas con brillo ascendente), raspa
 * (roce áspero suave del cofre), tijera (corte de la cuerda), faro (barrido suave del haz), carruselTic (encaje del carrusel),
 * hielo (crujido fino), globoChoca (rebote blandito contra la tapa), cristalBrilla (cristales de la cueva), paracaidas y
 * destello (cierre). pop y corte ya existían.
 * Antes (§ 20), efectos del Cofre del Bosque: los de la Caja
 * Misteriosa más crocyay (el cofre que se abre entre crujidos, pajaritos y un cascabel), graveSuave (tono grave del cofre
 * ante un objeto muy suavecito), despierta (la tarjeta que se despierta), rama (la rama que cruje al sacudirla), caer
 * (el objeto que cae al cofre), lanza (el hongo que lanza), picoteo (el carpintero) y aleteo.
 * Antes (§ 19): efectos del juego hermano (Caja): los de la Esponja más tadaading
 * (cascabeles del cofre que se abre), miau, pio, bee (reacciones de animales), toctoc (cofre cerrado), tic (comprobar una
 * gema), gemaOk, gemaNo, cofreAbre, altavoz, llavin, soplo viento y ola.
 * Antes: efectos de «Identificación de la Textura Porosa y Flexible (esponja)» (§ 18): los del Vidrio más
 * squeezeBounce (la compresión y el rebote del acierto, con la pulsación azul), pompa (una pompa que revienta), columpio
 * (el cubo que pasa), chapuzon (el cubo o un objeto que cae al agua), ducha (el agua que corre), tina (el objeto que cae
 * en la tina), salto (Esponjín salta a un nenúfar) y croar (la rana del estanque).
 * Antes: efectos de «Identificación de la Textura Pulida y Lisa (vidrio)» (§ 17): los de la Seda más
 * chimeGlimmer (el destello de prisma del acierto), trazo (el visto que se dibuja), grua (motor del carro), ventosa
 * (la ventosa que agarra), carrusel (giro de la vitrina), campana (la campana de cristal que baja), golpe (el mazo
 * contra el disco) y deslizaDisco (el disco por la mesa de cristal).
 * Antes: efectos de «Identificación de la Textura Sedosa (seda)» (§ 16): los de la Lija más toque (aro del
 * doble toque), tiron (la cuerda del mástil), ondear (viento en la bandera), chapoteo (el barquito en el agua) y sedaLuz
 * (las telas que se deslizan juntas al acertar).
 * Antes: efectos de «Identificación de la Textura Abrasiva (lija)» (§ 15): los de la Textura Muelle más
 * crackZizz (la señal de confirmación del pedido), pop (burbujas), papel, tap (pulido), corte (tijeretazo del hilo),
 * pinzaBaja, lijadora, carga (tensión del lanzador) y pegar (granitos que se pegan).
 * Antes: efectos de «¡Buscando la Pareja Pulida del Vidrio!» (§ 13.13): los de la Seda más toc, fluff, squish,
 * rasc y croc (texturas al tocar), ascensor (blup de la burbuja), rayo, prisma, pulir, pulirAcierto, gota, persiana y
 * cristalGemelo. Ninguno imita vidrio que se rompe.
 * Antes: efectos de «¡Buscando la Pareja Rasposa de la Lija!»: los del Algodón más ups, asomar, huellaDorada,
 * pisada, bip y tubo (§ 11.13). Antes: efectos de «¡Buscando la Pareja Suave del Algodón!»: los del Módulo Rugoso más los propios (boingClack,
 * portal, armonia, fusion, baulAbre, baulCierra, melodiaBaul, duda, proyeccion, brazo, ensamble, desacuerdo, campanadas).
 * Antes: efectos de «¡Prueba de Baches en el Módulo Rugoso!»: los del Módulo Liso más los propios del Módulo
 * Rugoso (clackCrocDing, boing, sensor, descubrimiento, ting, crunch, fiuuu, martilloRugoso, martilloLiso, palanca,
 * engranaje, motor, vapor). Antes: efectos del Módulo Liso (copia de los de la Tolva Áspera más los propios: fiuuDing, scratch, frote,
 * pulsoRugoso, sello, agarre, resbalon, pasoFirme, friccion, rodar, estrella, barrido). Base: Estación de Materiales (Tolva Áspera) sintetizados con Web Audio (window.SonidosRadar).
 * Copia de los de «Las Cestas Sensoriales» más los de la tolva: crocClack (acierto), chispitas, recibe, rechazo,
 * deslizar (el material sale suave de la tolva), tolvaSube y el toque del cartón. Nada estridente: volúmenes bajos.
 * Dos buses (fondo y efectos) para Polimotor/comun/volumen.js. Cada efecto tiene su tope de repetición.
 *
 * Cestas:  swooshFluff (la Cesta Nube aparece / recibe), clackCroc (la Cesta Roca), dingFluff (cascabel del acierto
 *          suave), puffYay (estrellitas y aplausos suaves), boingRasc (rebote con chispita), flotar (el algodón sale
 *          flotando), vibrar (la cesta vibra y expulsa).
 * Texturas al tocar: algodon, peluche, seda, lija, corteza, piedra, esponja, tela, pluma.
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

    // ------------------------------------------------------------------ las cestas

    /** ¡Swoosh-fluff!: un soplo que sube (swoosh) y uno grave y algodonoso (fluff). */
    function swooshFluff() {
        if (!libre("swooshFluff", 300)) return;
        soplo(0.32, { f: 500, hasta: 2600, q: 0.9, vol: 0.16, ataque: 0.07 });
        soplo(0.4, { f: 700, hasta: 260, filtro: "lowpass", vol: 0.24, ataque: 0.04, retraso: 0.28 });
    }
    /** ¡Ding-fluff!: cascabel suave y el fluff de la nube que se aprieta. */
    function dingFluff() {
        cascabel(1318, 0, 0.18);
        cascabel(1760, 0.12, 0.12);
        soplo(0.35, { f: 800, hasta: 300, filtro: "lowpass", vol: 0.2, ataque: 0.03, retraso: 0.2 });
    }
    /** ¡Clack-croc!: dos golpes secos de piedra y un crujido. */
    function clackCroc() {
        tono(260, 0.09, { tipo: "triangle", hasta: 120, vol: 0.3 });
        soplo(0.06, { f: 1800, q: 3, vol: 0.24 });
        tono(190, 0.1, { tipo: "triangle", hasta: 90, vol: 0.26, retraso: 0.13 });
        soplo(0.05, { f: 1200, q: 4, vol: 0.2, retraso: 0.13 });
        for (var i = 0; i < 4; i++) soplo(0.03, { f: 2600 + Math.random() * 1500, q: 5, vol: 0.12, retraso: 0.26 + i * 0.045 });
        [988, 1318].forEach(function (f, i) { tono(f, 0.3, { vol: 0.08, retraso: 0.42 + i * 0.09 }); });
    }
    /** ¡Puff-yay!: un puff de nube, campanitas de colores y aplausos suaves. */
    function puffYay() {
        soplo(0.3, { f: 600, hasta: 240, filtro: "lowpass", vol: 0.22, ataque: 0.02 });
        [1046, 1318, 1568, 2093].forEach(function (f, i) { tono(f, 0.35, { tipo: "triangle", vol: 0.1, retraso: 0.15 + i * 0.07 }); });
        for (var i = 0; i < 10; i++) soplo(0.04, { f: 1500 + Math.random() * 900, q: 1.4, vol: 0.06 + Math.random() * 0.04, retraso: 0.4 + i * 0.07 + Math.random() * 0.03 });
    }
    /** ¡Boing-rasc!: un resorte que rebota y una chispita de raspado. */
    function boingRasc() {
        tono(170, 0.36, { tipo: "sine", hasta: 520, vol: 0.2 });
        tono(340, 0.3, { tipo: "sine", hasta: 260, vol: 0.08, retraso: 0.12 });
        soplo(0.12, { f: 3200, q: 2.2, vol: 0.14, retraso: 0.3 });
        soplo(0.08, { f: 4200, q: 3, vol: 0.1, retraso: 0.44 });
        tono(2600, 0.08, { tipo: "square", vol: 0.03, retraso: 0.32 });
    }
    /** El algodón sale flotando: fiuuu que sube y baja. */
    function flotar() {
        tono(500, 0.9, { tipo: "sine", hasta: 1100, vol: 0.1, ataque: 0.15 });
        tono(1100, 0.8, { tipo: "sine", hasta: 700, vol: 0.06, ataque: 0.2, retraso: 0.8 });
        soplo(1.2, { f: 1200, hasta: 2600, q: 0.7, vol: 0.06, ataque: 0.3 });
    }
    /** La cesta vibra y expulsa: brrr grave y un empujoncito. */
    function vibrar() {
        tono(90, 0.5, { tipo: "sawtooth", vol: 0.07, ataque: 0.02 });
        tono(96, 0.5, { tipo: "square", vol: 0.03, ataque: 0.02 });
        soplo(0.25, { f: 500, hasta: 1400, q: 1.2, vol: 0.12, retraso: 0.45 });
        tono(330, 0.15, { tipo: "triangle", hasta: 220, vol: 0.12, retraso: 0.5 });
    }
    /** La cesta abre la boca cuando el objeto pasa por encima. */
    function abrir() { if (libre("abrir", 500)) tono(600, 0.14, { tipo: "sine", hasta: 900, vol: 0.06 }); }
    /** La cesta grande entra o sale del centro. */
    function entraCesta(tipo) {
        if (tipo === "roca") { soplo(0.6, { f: 300, hasta: 160, filtro: "lowpass", vol: 0.25, ataque: 0.1 }); tono(80, 0.5, { tipo: "triangle", vol: 0.12, ataque: 0.05 }); }
        else swooshFluff();
    }

    // ------------------------------------------------------------------ texturas al tocar

    function algodon() { if (!libre("algodon", 260)) return; soplo(0.28, { f: 520, hasta: 240, filtro: "lowpass", vol: 0.22, ataque: 0.03 }); soplo(0.25, { f: 1400, hasta: 700, q: 0.8, vol: 0.06, retraso: 0.16 }); }
    function peluche() { if (!libre("peluche", 300)) return; soplo(0.32, { f: 900, hasta: 1500, q: 0.6, vol: 0.09, ataque: 0.08 }); tono(880, 0.18, { tipo: "triangle", hasta: 1100, vol: 0.05, retraso: 0.12 }); }
    function seda() { if (!libre("seda", 280)) return; soplo(0.45, { f: 2600, hasta: 5200, q: 0.9, vol: 0.08, ataque: 0.12 }); tono(1760, 0.4, { vol: 0.04, ataque: 0.1, retraso: 0.1 }); }
    function tela() { if (!libre("tela", 280)) return; soplo(0.35, { f: 1800, hasta: 900, q: 0.7, vol: 0.08, ataque: 0.08 }); }
    function pluma() { if (!libre("pluma", 280)) return; soplo(0.4, { f: 3200, hasta: 4800, q: 0.8, vol: 0.05, ataque: 0.15 }); }
    function lija(v) {
        if (!libre("lija", 200)) return;
        v = Math.max(0.3, Math.min(1, Number(v) || 0.7));
        var vol = 0.12 + v * 0.14;
        soplo(0.09, { f: 2800 + v * 1600, q: 2.5, vol: vol, rate: 0.8 });
        soplo(0.11, { f: 3600 + v * 1400, q: 2, vol: vol * 0.9, retraso: 0.11, rate: 0.9 });
        for (var i = 0; i < 4; i++) soplo(0.02, { f: 5200, q: 6, vol: vol * 0.6, retraso: i * 0.05 });
    }
    function corteza() {
        if (!libre("corteza", 220)) return;
        soplo(0.05, { f: 600, q: 3, vol: 0.22 });
        tono(150, 0.07, { tipo: "triangle", hasta: 80, vol: 0.14 });
        soplo(0.12, { f: 2200, hasta: 1400, q: 1.6, vol: 0.12, retraso: 0.06 });
    }
    function piedra() { if (!libre("piedra", 220)) return; tono(210, 0.12, { tipo: "triangle", hasta: 110, vol: 0.26 }); soplo(0.05, { f: 1500, q: 3, vol: 0.14 }); }
    /** Cartón: toc sordo y plano, sin raspado. */
    function carton() { if (!libre("carton", 240)) return; tono(150, 0.1, { tipo: "sine", hasta: 110, vol: 0.18 }); soplo(0.08, { f: 700, hasta: 400, filtro: "lowpass", vol: 0.12 }); }
    function esponja() { if (!libre("esponja", 300)) return; soplo(0.25, { f: 700, hasta: 1600, q: 2, vol: 0.12 }); tono(240, 0.2, { tipo: "triangle", hasta: 200, vol: 0.06 }); }

    // ------------------------------------------------------------------ la estación (Módulo Suave)

    /** ¡Swoosh-ding!: el cojín de aire absorbe con un soplo y suena la campanita del LED verde. */
    function swooshDing() {
        soplo(0.42, { f: 400, hasta: 2400, q: 0.8, vol: 0.2, ataque: 0.08 });
        soplo(0.35, { f: 900, hasta: 250, filtro: "lowpass", vol: 0.18, ataque: 0.04, retraso: 0.3 });
        cascabel(1568, 0.38, 0.2);
        tono(2093, 0.5, { tipo: "sine", vol: 0.08, retraso: 0.48 });
    }
    /** ¡Rasc-boing!: raspado de la lija contra la barrera y el rebote del módulo. */
    function rascBoing() {
        for (var i = 0; i < 5; i++) soplo(0.06, { f: 3000 + Math.random() * 1500, q: 2.4, vol: 0.2, retraso: i * 0.05 });
        tono(120, 0.25, { tipo: "sawtooth", hasta: 80, vol: 0.06, retraso: 0.02 });
        tono(160, 0.42, { tipo: "sine", hasta: 560, vol: 0.22, retraso: 0.28 });
        tono(560, 0.3, { tipo: "sine", hasta: 300, vol: 0.1, retraso: 0.6 });
    }
    /** Zumbido del electroimán al encender la pinza. */
    function iman() { if (!libre("iman", 250)) return; tono(110, 0.3, { tipo: "sawtooth", vol: 0.04, ataque: 0.04 }); tono(220, 0.25, { tipo: "sine", hasta: 330, vol: 0.06, ataque: 0.03 }); }
    /** Motor del brazo robótico. */
    function servo() { if (!libre("servo", 220)) return; tono(300, 0.22, { tipo: "square", hasta: 420, vol: 0.025, ataque: 0.03 }); soplo(0.2, { f: 1200, q: 4, vol: 0.03 }); }
    /** La lupa térmica escanea: barrido que sube. */
    function escaneo() { if (!libre("escaneo", 400)) return; tono(700, 0.35, { tipo: "sine", hasta: 1800, vol: 0.06, ataque: 0.05 }); tono(1400, 0.08, { tipo: "triangle", vol: 0.05, retraso: 0.36 }); }
    /** Un LED se enciende. */
    function led() { if (!libre("led", 90)) return; tono(1760, 0.12, { tipo: "triangle", vol: 0.1 }); tono(2637, 0.1, { tipo: "sine", vol: 0.05, retraso: 0.06 }); }
    /** La estación cambia de nivel: persianas metálicas. */
    function transforma() {
        if (!libre("transforma", 400)) return;
        soplo(0.45, { f: 300, hasta: 1500, q: 1.5, vol: 0.12, ataque: 0.05 });
        tono(90, 0.45, { tipo: "triangle", hasta: 140, vol: 0.1 });
        tono(220, 0.08, { tipo: "square", vol: 0.04, retraso: 0.45 });
    }
    /** La cinta arranca. */
    function cinta() { if (!libre("cinta", 600)) return; tono(70, 0.8, { tipo: "sawtooth", hasta: 110, vol: 0.04, ataque: 0.2 }); soplo(0.7, { f: 500, q: 2, vol: 0.05, ataque: 0.2 }); }
    /** Pistón de la prensa de aire. */
    function prensa() { if (!libre("prensa", 300)) return; soplo(0.6, { f: 1800, hasta: 600, q: 0.9, vol: 0.14, ataque: 0.05 }); tono(140, 0.4, { tipo: "triangle", hasta: 90, vol: 0.08 }); }
    /** El material cae en la bandeja de revisión. */
    function revision() { tono(180, 0.12, { tipo: "triangle", hasta: 110, vol: 0.25 }); soplo(0.06, { f: 1500, q: 3, vol: 0.16 }); tono(660, 0.2, { tipo: "triangle", vol: 0.07, retraso: 0.15 }); }
    /** Se abre una cápsula misteriosa. */
    function capsula() { soplo(0.25, { f: 2500, hasta: 900, q: 1, vol: 0.12 }); tono(880, 0.25, { tipo: "sine", hasta: 1320, vol: 0.08, retraso: 0.05 }); }

    // ------------------------------------------------------------------ la Tolva Áspera

    /** ¡Croc-clack!: crujido de los rodillos (croc), un clack metálico redondo y su campanita verde. */
    function crocClack() {
        if (!libre("crocClack", 300)) return;
        for (var i = 0; i < 5; i++) soplo(0.05, { f: 1400 + Math.random() * 1200, q: 3, vol: 0.16, retraso: i * 0.045 });
        tono(180, 0.12, { tipo: "triangle", hasta: 90, vol: 0.22, retraso: 0.02 });
        tono(240, 0.1, { tipo: "triangle", hasta: 120, vol: 0.2, retraso: 0.26 });
        tono(1200, 0.07, { tipo: "square", vol: 0.03, retraso: 0.27 });
        soplo(0.06, { f: 2600, q: 5, vol: 0.14, retraso: 0.27 });
        cascabel(1568, 0.42, 0.14);
    }
    /** Chispitas sonoras: campanitas finas y rápidas. */
    function chispitas() {
        if (!libre("chispitas", 250)) return;
        for (var i = 0; i < 7; i++) tono(2200 + Math.random() * 1600, 0.12, { tipo: "sine", vol: 0.045, retraso: i * 0.055 + Math.random() * 0.02 });
    }
    /** El material llega a la boca de la tolva. */
    function recibe() { if (libre("recibe", 200)) { tono(330, 0.12, { tipo: "triangle", hasta: 260, vol: 0.12 }); soplo(0.1, { f: 900, q: 1.5, vol: 0.06 }); } }
    /** La tolva lo nota: dos «bup» graves y amables (no es una alarma). */
    function rechazo() {
        if (!libre("rechazo", 400)) return;
        tono(260, 0.14, { tipo: "sine", hasta: 200, vol: 0.14 });
        tono(220, 0.18, { tipo: "sine", hasta: 160, vol: 0.13, retraso: 0.18 });
        tono(90, 0.3, { tipo: "triangle", vol: 0.05, ataque: 0.03 });
    }
    /** El material sale deslizándose: fiuuu que baja, suavecito. */
    function deslizar() {
        if (!libre("deslizar", 300)) return;
        soplo(0.55, { f: 2400, hasta: 700, q: 1.1, vol: 0.1, ataque: 0.05 });
        tono(900, 0.5, { tipo: "sine", hasta: 420, vol: 0.06, ataque: 0.05 });
    }
    /** La tolva sube del piso y encaja. */
    function tolvaSube() {
        tono(70, 0.8, { tipo: "triangle", hasta: 140, vol: 0.1, ataque: 0.2 });
        soplo(0.6, { f: 400, hasta: 1500, q: 1.2, vol: 0.08, ataque: 0.2 });
        tono(260, 0.1, { tipo: "triangle", hasta: 130, vol: 0.18, retraso: 0.75 });
        soplo(0.06, { f: 2000, q: 4, vol: 0.12, retraso: 0.75 });
    }

    // ------------------------------------------------------------------ sala y objetos

    function agarrar() { if (libre("agarrar", 120)) tono(660, 0.07, { tipo: "triangle", vol: 0.12 }); }
    function soltar() { if (libre("soltar", 120)) tono(440, 0.08, { tipo: "triangle", vol: 0.1 }); }
    function regreso() { if (libre("regreso", 150)) tono(700, 0.18, { tipo: "sine", hasta: 420, vol: 0.08 }); }
    function aparece() { if (libre("aparece", 90)) tono(420, 0.22, { hasta: 1100, vol: 0.1 }); }
    function cojin() { if (libre("cojin", 150)) soplo(0.22, { f: 450, hasta: 200, filtro: "lowpass", vol: 0.2, ataque: 0.02 }); }
    function encender() {
        tono(196, 0.9, { tipo: "sine", hasta: 392, vol: 0.08, ataque: 0.2 });
        [523, 659, 784, 1046].forEach(function (f, i) { tono(f, 0.3, { tipo: "triangle", vol: 0.09, retraso: 0.4 + i * 0.12 }); });
    }
    function completo() {
        [523, 659, 784, 1046, 1318].forEach(function (f, i) { tono(f, 0.32, { tipo: "triangle", vol: 0.15, retraso: i * 0.09 }); });
        cascabel(2093, 0.5, 0.1);
    }
    function fanfarria() {
        [[523, 0], [659, 0.15], [784, 0.3], [1046, 0.45], [784, 0.62], [1046, 0.78], [1318, 0.95]].forEach(function (n) { tono(n[0], 0.32, { tipo: "triangle", vol: 0.17, retraso: n[1] }); });
    }
    /** Pasito del desfile (las cestas marchan). */
    function marcha(i) { if (libre("marcha", 180)) { var f = [392, 523, 440, 587][(i || 0) % 4]; tono(f, 0.16, { tipo: "triangle", vol: 0.1 }); soplo(0.04, { f: 900, q: 2, vol: 0.06 }); } }
    function medalla() { tono(784, 0.3, { vol: 0.14 }); tono(1175, 0.5, { vol: 0.12, retraso: 0.12 }); cascabel(1568, 0.3, 0.12); }
    function chispa() { if (libre("chispa", 70)) tono(1800 + Math.random() * 1400, 0.08, { vol: 0.04 }); }

    // ------------------------------------------------------------------ el Módulo Liso

    /** ¡Fiiiiuuu-ding!: silbido fluido que baja por la rampa y campanita de cristal al llegar. */
    function fiuuDing() {
        if (!libre("fiuuDing", 300)) return;
        soplo(0.8, { f: 3200, hasta: 900, q: 1.2, vol: 0.12, ataque: 0.05 });
        tono(1400, 0.75, { tipo: "sine", hasta: 520, vol: 0.06, ataque: 0.05 });
        cascabel(1760, 0.8, 0.14);
    }
    /** ¡Scratch!: raspón seco de la rampa que se frena. */
    function scratch() {
        if (!libre("scratch", 300)) return;
        for (var i = 0; i < 6; i++) soplo(0.05, { f: 1800 + Math.random() * 2400, q: 2.5, vol: 0.16, retraso: i * 0.04, rate: 0.8 });
        tono(120, 0.25, { tipo: "sawtooth", hasta: 70, vol: 0.05 });
    }
    /** Frote continuo sobre algo liso (el guante patina): soplo agudo y suave. */
    function frote() { if (libre("frote", 160)) soplo(0.22, { f: 3000, hasta: 4200, q: 0.9, vol: 0.05, ataque: 0.05 }); }
    /** Pulso del guante sobre algo rugoso: tac seco. */
    function pulsoRugoso() { if (libre("pulsoRugoso", 70)) { soplo(0.04, { f: 1200 + Math.random() * 600, q: 3, vol: 0.14 }); tono(180, 0.05, { tipo: "triangle", hasta: 120, vol: 0.08 }); } }
    /** ¡Pum! del sello. */
    function sello() { tono(150, 0.16, { tipo: "triangle", hasta: 80, vol: 0.28 }); soplo(0.08, { f: 800, q: 1, vol: 0.12 }); }
    /** El sello rebota sin marcar. */
    function selloRebota() { if (libre("selloRebota", 300)) { tono(330, 0.12, { tipo: "sine", hasta: 440, vol: 0.12 }); tono(260, 0.14, { tipo: "sine", hasta: 200, vol: 0.1, retraso: 0.13 }); } }
    /** ¡Toc, firme!: Lumi se agarra. */
    function agarre() { tono(240, 0.1, { tipo: "triangle", hasta: 160, vol: 0.24 }); soplo(0.05, { f: 1400, q: 3, vol: 0.12 }); tono(660, 0.15, { tipo: "triangle", vol: 0.08, retraso: 0.12 }); }
    /** ¡Ziuuu!: resbalón que baja. */
    function resbalon() { if (libre("resbalon", 300)) { tono(1200, 0.6, { tipo: "sine", hasta: 260, vol: 0.09, ataque: 0.03 }); soplo(0.5, { f: 2600, hasta: 600, q: 1, vol: 0.08 }); } }
    /** Paso firme de las botas. */
    function pasoFirme() { if (libre("pasoFirme", 120)) { tono(160, 0.09, { tipo: "triangle", hasta: 100, vol: 0.22 }); soplo(0.04, { f: 900, q: 2, vol: 0.1 }); } }
    /** ¡Crrr!: fricción, el patín se traba. */
    function friccion() {
        if (!libre("friccion", 300)) return;
        for (var i = 0; i < 9; i++) soplo(0.04, { f: 900 + Math.random() * 1600, q: 3, vol: 0.13, retraso: i * 0.035 });
        tono(90, 0.35, { tipo: "sawtooth", vol: 0.04 });
    }
    /** La canica rueda por el tobogán. */
    function rodar() { if (libre("rodar", 400)) { soplo(0.9, { f: 700, hasta: 1400, q: 2, vol: 0.06, ataque: 0.1 }); tono(520, 0.9, { tipo: "sine", hasta: 300, vol: 0.04, ataque: 0.1 }); } }
    /** Brillo de la estrella que se enciende. */
    function estrella() { [784, 988, 1175, 1568].forEach(function (f, i) { tono(f, 0.35, { tipo: "sine", vol: 0.09, retraso: i * 0.07 }); }); }
    /** Barrido de luz entre actividades. */
    /** Ping de radar: el barrido que gira (soplo que sube) y un «ping» limpio que se apaga. */
    function barrido() {
        if (!libre("barrido", 400)) return;
        soplo(0.5, { f: 900, hasta: 3200, q: 1.4, vol: 0.05, ataque: 0.2 });
        tono(1568, 0.55, { tipo: "sine", hasta: 1480, vol: 0.07, ataque: 0.005, retraso: 0.12 });
        tono(3136, 0.3, { tipo: "sine", vol: 0.018, retraso: 0.12 });
    }

    // ------------------------------------------------------------------ Módulo Rugoso

    /** Acierto del módulo: clack mecánico, crujido de relieve y campanita. */
    function clackCrocDing() {
        tono(240, 0.08, { tipo: "square", hasta: 140, vol: 0.12 }); soplo(0.05, { f: 2200, q: 4, vol: 0.14 });
        tono(160, 0.12, { tipo: "triangle", hasta: 90, vol: 0.24, retraso: 0.12 }); soplo(0.12, { f: 900, hasta: 500, q: 2, vol: 0.14, retraso: 0.12 });
        cascabel(1318, 0.3, 0.14);
    }
    function boing() { if (libre("boing", 250)) { tono(180, 0.38, { tipo: "sine", hasta: 420, vol: 0.16 }); tono(420, 0.25, { tipo: "sine", hasta: 260, vol: 0.08, retraso: 0.2 }); } }
    function sensor() { if (libre("sensor", 380)) { tono(880, 0.1, { tipo: "sine", vol: 0.07 }); tono(1320, 0.1, { tipo: "sine", vol: 0.07, retraso: 0.12 }); tono(1760, 0.12, { tipo: "sine", vol: 0.06, retraso: 0.24 }); } }
    function descubrimiento() { [880, 660, 1320, 1760].forEach(function (f, i) { tono(f, i === 3 ? 0.45 : 0.1, { tipo: i === 3 ? "sine" : "square", vol: i === 3 ? 0.09 : 0.04, retraso: i * 0.11 }); }); }
    function ting() { if (libre("ting", 160)) { tono(2093, 0.6, { tipo: "sine", vol: 0.08 }); tono(3136, 0.4, { tipo: "sine", vol: 0.04, retraso: 0.02 }); } }
    function crunch() { if (libre("crunch", 140)) { soplo(0.07, { f: 1100 + Math.random() * 500, q: 2, vol: 0.18 }); tono(140, 0.07, { tipo: "triangle", hasta: 90, vol: 0.12 }); } }
    function fiuuu() { if (libre("fiuuu", 400)) { soplo(0.7, { f: 2200, hasta: 4800, q: 1, vol: 0.07, ataque: 0.15 }); tono(1320, 0.6, { tipo: "sine", hasta: 1760, vol: 0.04, ataque: 0.2 }); } }
    function martilloRugoso() { tono(150, 0.14, { tipo: "triangle", hasta: 80, vol: 0.3 }); soplo(0.18, { f: 700, q: 1.5, vol: 0.16, retraso: 0.04 }); for (var i = 0; i < 4; i++) soplo(0.03, { f: 1400, q: 3, vol: 0.08, retraso: 0.08 + i * 0.045 }); }
    function martilloLiso() { tono(1568, 0.5, { tipo: "sine", vol: 0.12 }); tono(2349, 0.35, { tipo: "sine", vol: 0.06, retraso: 0.01 }); tono(200, 0.06, { tipo: "triangle", vol: 0.12 }); }
    function palanca() { tono(260, 0.1, { tipo: "square", hasta: 180, vol: 0.06 }); tono(120, 0.18, { tipo: "triangle", hasta: 70, vol: 0.22, retraso: 0.1 }); }
    function engranaje() { if (libre("engranaje", 300)) for (var i = 0; i < 5; i++) tono(420 + (i % 2) * 120, 0.04, { tipo: "square", vol: 0.04, retraso: i * 0.06 }); }
    function motor() { tono(60, 1.6, { tipo: "sawtooth", hasta: 140, vol: 0.06, ataque: 0.3 }); soplo(1.4, { f: 400, hasta: 900, q: 1.5, vol: 0.06, ataque: 0.3 }); }
    function vapor() { if (libre("vapor", 800)) soplo(0.6, { f: 3000, hasta: 1200, q: 0.6, vol: 0.05, ataque: 0.05 }); }

    // ------------------------------------------------------------------ ¡Buscando la Pareja Suave del Algodón!

    /** ¡Boing-clack!: el portal suena como un timbre desafinado. */
    function boingClack() { if (!libre("boingClack", 300)) return; tono(190, 0.34, { tipo: "sine", hasta: 460, vol: 0.16 }); tono(470, 0.22, { tipo: "triangle", hasta: 300, vol: 0.07, retraso: 0.16 }); tono(320, 0.07, { tipo: "square", vol: 0.05, retraso: 0.36 }); soplo(0.06, { f: 1800, q: 3, vol: 0.12, retraso: 0.36 }); }
    /** El portal se abre o se acelera: zumbido mágico que sube. */
    function portal() { if (!libre("portal", 500)) return; tono(220, 0.7, { tipo: "sine", hasta: 660, vol: 0.06, ataque: 0.2 }); tono(330, 0.6, { tipo: "triangle", hasta: 990, vol: 0.03, ataque: 0.2, retraso: 0.05 }); soplo(0.6, { f: 1200, hasta: 3600, q: 1.4, vol: 0.04, ataque: 0.2 }); }
    /** Melodía armónica de la fusión (arpegio mayor con campanitas). */
    function armonia() { if (!libre("armonia", 600)) return; [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach(function (f, i) { tono(f, 0.6, { tipo: "sine", vol: 0.09, retraso: i * 0.1 }); }); cascabel(2093, 0.5, 0.08); }
    function fusion() { if (!libre("fusion", 500)) return; soplo(0.5, { f: 800, hasta: 4000, q: 1, vol: 0.08, ataque: 0.1 }); tono(392, 0.5, { tipo: "sine", hasta: 784, vol: 0.08, ataque: 0.1 }); }
    function baulAbre() { if (!libre("baulAbre", 200)) return; tono(300, 0.08, { tipo: "square", hasta: 220, vol: 0.05 }); soplo(0.28, { f: 900, hasta: 2400, q: 1.2, vol: 0.09, retraso: 0.05 }); tono(1568, 0.2, { tipo: "sine", vol: 0.05, retraso: 0.2 }); }
    function baulCierra() { if (!libre("baulCierra", 200)) return; soplo(0.18, { f: 1600, hasta: 600, q: 1.2, vol: 0.07 }); tono(160, 0.1, { tipo: "triangle", hasta: 110, vol: 0.14, retraso: 0.15 }); }
    /** Cajita de música del baúl. */
    function melodiaBaul() { if (!libre("melodiaBaul", 800)) return; [[1046, 0], [1318, 0.18], [1568, 0.36], [1318, 0.54], [2093, 0.72]].forEach(function (n) { tono(n[0], 0.4, { tipo: "triangle", vol: 0.07, retraso: n[1] }); tono(n[0] * 2, 0.25, { tipo: "sine", vol: 0.02, retraso: n[1] }); }); }
    function duda() { if (!libre("duda", 400)) return; tono(440, 0.16, { tipo: "sine", hasta: 520, vol: 0.07 }); tono(520, 0.2, { tipo: "sine", hasta: 400, vol: 0.07, retraso: 0.2 }); }
    function proyeccion() { if (!libre("proyeccion", 400)) return; tono(523, 0.5, { tipo: "sine", vol: 0.06, ataque: 0.1 }); tono(659, 0.5, { tipo: "sine", vol: 0.05, ataque: 0.1, retraso: 0.08 }); tono(784, 0.6, { tipo: "sine", vol: 0.05, ataque: 0.1, retraso: 0.16 }); soplo(0.5, { f: 2400, q: 2, vol: 0.03, ataque: 0.1 }); }
    function brazo() { if (!libre("brazo", 300)) return; tono(300, 0.35, { tipo: "sawtooth", hasta: 420, vol: 0.025, ataque: 0.05 }); tono(180, 0.08, { tipo: "triangle", vol: 0.08, retraso: 0.36 }); }
    function ensamble() { tono(1200, 0.05, { tipo: "square", vol: 0.06 }); tono(160, 0.12, { tipo: "triangle", hasta: 90, vol: 0.2, retraso: 0.02 }); [659, 784, 1046].forEach(function (f, i) { tono(f, 0.25, { tipo: "triangle", vol: 0.08, retraso: 0.15 + i * 0.09 }); }); }
    /** Desacuerdo suave: dos notas que bajan. */
    function desacuerdo() { if (!libre("desacuerdo", 400)) return; tono(392, 0.22, { tipo: "triangle", vol: 0.09 }); tono(311, 0.32, { tipo: "triangle", vol: 0.09, retraso: 0.22 }); }
    function campanadas() { [0, 0.5, 1].forEach(function (r) { tono(659, 1.1, { tipo: "sine", vol: 0.08, retraso: r }); tono(1318, 0.8, { tipo: "sine", vol: 0.03, retraso: r }); }); }

    // ------------------------------------------------------------------ la Lija (§ 11.13)

    /** Error amable: campanita que sube (nunca un zumbido). */
    function ups() { if (!libre("ups", 400)) return; tono(660, 0.14, { tipo: "sine", hasta: 880, vol: 0.08 }); tono(990, 0.22, { tipo: "triangle", vol: 0.05, retraso: 0.13 }); }
    function asomar() { if (!libre("asomar", 600)) return; soplo(0.12, { f: 900, hasta: 500, q: 2, vol: 0.05 }); tono(240, 0.06, { tipo: "triangle", vol: 0.05, retraso: 0.08 }); }
    function huellaDorada() { if (!libre("huellaDorada", 700)) return; [523, 659, 784, 1046, 1318, 1568].forEach(function (f, i) { tono(f, 0.5, { tipo: "triangle", vol: 0.07, retraso: i * 0.06 }); }); }
    function pisada() { if (libre("pisada", 90)) tono(520 + Math.random() * 200, 0.08, { tipo: "sine", vol: 0.05 }); }
    function bip() { if (libre("bip", 120)) tono(1320 + Math.random() * 400, 0.09, { tipo: "square", vol: 0.03 }); }
    function tubo() { if (!libre("tubo", 500)) return; soplo(0.8, { f: 500, hasta: 2400, q: 2, vol: 0.07, ataque: 0.1 }); tono(330, 0.7, { tipo: "sine", hasta: 990, vol: 0.04, ataque: 0.1 }); }

    // ------------------------------------------------------------------ la Seda (§ 12)

    /** ¡Fsss!: la seda se desliza (soplo agudo y suave). */
    function fsss() { if (!libre("fsss", 300)) return; soplo(0.5, { f: 3800, hasta: 6200, q: 0.9, vol: 0.07, ataque: 0.1 }); }
    /** Dos hilos que se entrelazan: glissando doble que se cruza. */
    function entrelazar() { if (!libre("entrelazar", 400)) return; tono(523, 0.55, { tipo: "sine", hasta: 1046, vol: 0.06, ataque: 0.05 }); tono(1046, 0.55, { tipo: "sine", hasta: 523, vol: 0.05, ataque: 0.05 }); cascabel(1568, 0.5, 0.07); }
    /** El banderín se cuelga de la guirnalda. */
    function guirnalda() { if (!libre("guirnalda", 300)) return; soplo(0.25, { f: 2200, hasta: 3600, q: 1, vol: 0.05 }); [784, 988, 1175].forEach(function (f, i) { tono(f, 0.25, { tipo: "triangle", vol: 0.07, retraso: 0.12 + i * 0.07 }); }); }
    /** Cajita de música del cofre (más lenta y dulce que la del baúl). */
    function melodiaCofre() { if (!libre("melodiaCofre", 900)) return; [[784, 0], [988, 0.22], [1175, 0.44], [1568, 0.66], [1175, 0.88], [1318, 1.1]].forEach(function (n) { tono(n[0], 0.45, { tipo: "triangle", vol: 0.06, retraso: n[1] }); tono(n[0] * 2, 0.3, { tipo: "sine", vol: 0.018, retraso: n[1] }); }); }
    function cofreCierra() { if (!libre("cofreCierra", 250)) return; soplo(0.16, { f: 1400, hasta: 500, q: 1.2, vol: 0.06 }); tono(200, 0.1, { tipo: "triangle", hasta: 140, vol: 0.12, retraso: 0.12 }); tono(1568, 0.3, { tipo: "sine", vol: 0.04, retraso: 0.2 }); }
    /** Un hilo flojo que se tensa (cuerda pulsada que sube). */
    function hiloTenso(i) { if (!libre("hiloTenso", 120)) return; var f = [392, 494, 587, 784][(i || 0) % 4]; tono(f, 0.45, { tipo: "triangle", hasta: f * 1.02, vol: 0.08 }); tono(f * 2, 0.25, { tipo: "sine", vol: 0.03 }); }
    /** Error de la máquina: vibración suave sin humo. */
    function vibraSuave() { if (!libre("vibraSuave", 400)) return; tono(140, 0.35, { tipo: "sine", vol: 0.1, ataque: 0.02 }); tono(150, 0.35, { tipo: "sine", vol: 0.08, ataque: 0.02 }); ups(); }

    // ------------------------------------------------------------------ Vidrio (§ 13.13)

    /** Texturas al tocar: piedra lisa o plástico (toc), cosas blanditas (fluff, squish), lija (rasc) y rugosas (croc). */
    function toc() { if (libre("toc", 180)) { tono(520, 0.09, { tipo: "triangle", hasta: 380, vol: 0.18 }); soplo(0.03, { f: 2400, q: 4, vol: 0.06 }); } }
    function fluff() { if (!libre("fluff", 260)) return; soplo(0.3, { f: 700, hasta: 300, filtro: "lowpass", vol: 0.18, ataque: 0.05 }); }
    function squish() { if (!libre("squish", 260)) return; soplo(0.22, { f: 500, hasta: 1400, q: 2.5, vol: 0.12 }); tono(200, 0.18, { tipo: "sine", hasta: 150, vol: 0.08 }); }
    function rasc() { if (!libre("rasc", 200)) return; for (var i = 0; i < 4; i++) soplo(0.05, { f: 1800 + i * 200, q: 2, vol: 0.06, retraso: i * 0.05 }); }
    function croc() { if (!libre("croc", 200)) return; tono(170, 0.07, { tipo: "triangle", hasta: 100, vol: 0.2 }); soplo(0.05, { f: 1000, q: 2, vol: 0.12, retraso: 0.04 }); }
    /** El blup de la burbuja del ascensor. */
    function ascensor() { if (!libre("ascensor", 250)) return; tono(240, 0.22, { tipo: "sine", hasta: 620, vol: 0.12 }); tono(520, 0.12, { tipo: "sine", hasta: 900, vol: 0.05, retraso: 0.16 }); }
    /** Barrido brillante del rayo de luz. */
    function rayo() { if (!libre("rayo", 300)) return; soplo(0.45, { f: 1800, hasta: 6000, q: 1.2, vol: 0.06, ataque: 0.05 }); tono(1320, 0.4, { tipo: "sine", hasta: 2640, vol: 0.05, ataque: 0.04 }); }
    /** Arpegio cristalino (el prisma y el acierto de la sala de luz). */
    function prisma() { if (!libre("prisma", 500)) return; [1046, 1318, 1568, 2093, 2637].forEach(function (f, i) { tono(f, 0.5, { tipo: "sine", vol: 0.06, retraso: i * 0.07 }); }); }
    /** Una pasada del disco pulidor: fshh rotatorio. */
    function pulir() { if (!libre("pulir", 160)) return; soplo(0.38, { f: 2600, hasta: 1400, q: 1.4, vol: 0.08, ataque: 0.04 }); tono(300, 0.3, { tipo: "triangle", hasta: 360, vol: 0.03 }); }
    /** Cascada de campanitas del acierto del taller. */
    function pulirAcierto() { if (!libre("pulirAcierto", 800)) return; [2093, 1760, 1568, 1318, 1175, 1046].forEach(function (f, i) { tono(f, 0.35, { tipo: "sine", vol: 0.06, retraso: i * 0.08 }); }); }
    /** El plip de una gota. */
    function gota() { if (libre("gota", 120)) tono(1500 + Math.random() * 300, 0.12, { tipo: "sine", hasta: 700, vol: 0.09 }); }
    /** La persiana de cristal que sube: fiuu. */
    function persiana() { if (!libre("persiana", 250)) return; soplo(0.4, { f: 900, hasta: 3200, q: 1, vol: 0.07, ataque: 0.05 }); tono(660, 0.3, { tipo: "sine", hasta: 990, vol: 0.03 }); }
    /** Dos campanitas en terceras (la galería). */
    function cristalGemelo() { if (!libre("cristalGemelo", 600)) return; [[1318, 1568, 0], [1568, 1976, 0.22], [2093, 2637, 0.44]].forEach(function (n) { tono(n[0], 0.6, { tipo: "sine", vol: 0.06, retraso: n[2] }); tono(n[1], 0.6, { tipo: "sine", vol: 0.05, retraso: n[2] }); }); }

    // ------------------------------------------------------------------ Textura Muelle (§ 14)

    /** Escarcha: crujidito frío y agudo (nieve, hielo). */
    function escarcha() { if (!libre("escarcha", 200)) return; soplo(0.18, { f: 5200, hasta: 3000, q: 2, vol: 0.08 }); tono(2637, 0.25, { tipo: "sine", hasta: 2093, vol: 0.04, retraso: 0.04 }); }
    /** Clin metálico (malla, alambre). */
    function clin() { if (!libre("clin", 180)) return; tono(1480, 0.35, { tipo: "square", hasta: 1400, vol: 0.025 }); tono(2960, 0.25, { tipo: "sine", vol: 0.05 }); tono(2217, 0.3, { tipo: "sine", vol: 0.03, retraso: 0.03 }); }
    /** Plof: masa densa que cae y se queda. */
    function plof() { if (!libre("plof", 220)) return; tono(120, 0.16, { tipo: "sine", hasta: 70, vol: 0.28 }); soplo(0.12, { f: 400, hasta: 200, filtro: "lowpass", vol: 0.18 }); }
    /** Boing suave del resorte o de la nube (k: 0 grave y lento, 1 agudo y seco). */
    function resorte(k) { if (!libre("resorte", 120)) return; k = k || 0; tono(150 + k * 220, 0.32 - k * 0.12, { tipo: "sine", hasta: 300 + k * 500, vol: 0.13 }); }
    /** Estirar el resorte: chirrido que sube con la tensión. */
    function estirar(t) { if (!libre("estirar", 90)) return; tono(300 + (t || 0) * 500, 0.08, { tipo: "triangle", vol: 0.04 }); }
    /** Aire del tubo neumático. */
    function tuboAire(sube) { if (!libre("tuboAire", 300)) return; soplo(0.6, { f: sube ? 600 : 3000, hasta: sube ? 3400 : 500, q: 1, vol: 0.1, ataque: 0.05 }); }
    /** Trazo del lazo que se cierra. */
    function lazo() { if (!libre("lazo", 300)) return; [880, 1175, 1568].forEach(function (f, i) { tono(f, 0.2, { tipo: "triangle", vol: 0.06, retraso: i * 0.06 }); }); }
    /** Luz verde del escáner: dos notas que suben. */
    function luzVerde() { tono(784, 0.18, { tipo: "sine", vol: 0.09 }); tono(1175, 0.3, { tipo: "sine", vol: 0.09, retraso: 0.15 }); }
    /** Luz amarilla: aviso suave de dos notas iguales. */
    function luzAmarilla() { if (!libre("luzAmarilla", 400)) return; tono(659, 0.14, { tipo: "triangle", vol: 0.08 }); tono(659, 0.2, { tipo: "triangle", vol: 0.08, retraso: 0.2 }); }

    // ------------------------------------------------------------------ Textura Abrasiva (§ 15)

    /** ¡Crack-zizz!: crujido seco y un zumbido rasposo que baja (la señal de confirmación del escáner). */
    function crackZizz() {
        if (!libre("crackZizz", 500)) return;
        soplo(0.07, { f: 2600, hasta: 1200, q: 3, vol: 0.22 });
        soplo(0.06, { f: 1800, hasta: 900, q: 3, vol: 0.18, retraso: 0.06 });
        soplo(0.45, { f: 3800, hasta: 1500, q: 6, vol: 0.12, retraso: 0.14, ataque: 0.02 });
        tono(220, 0.42, { tipo: "sawtooth", hasta: 140, vol: 0.03, retraso: 0.14 });
    }
    /** Pop de una burbujita de plástico. */
    function pop() { if (!libre("pop", 110)) return; tono(900, 0.06, { tipo: "sine", hasta: 300, vol: 0.12 }); soplo(0.03, { f: 2500, q: 2, vol: 0.08 }); }
    /** Papel: un roce corto y seco. */
    function papel() { if (!libre("papel", 160)) return; soplo(0.16, { f: 3200, hasta: 4200, q: 1.2, vol: 0.06, ataque: 0.02 }); }
    /** Tap: golpecito limpio en algo pulido. */
    function tap() { if (!libre("tap", 140)) return; tono(1760, 0.12, { tipo: "sine", hasta: 1700, vol: 0.07 }); tono(880, 0.08, { tipo: "triangle", vol: 0.04 }); }
    /** Tijeretazo del hilo. */
    function corte() { if (!libre("corte", 200)) return; soplo(0.05, { f: 5000, q: 4, vol: 0.12 }); tono(1320, 0.07, { tipo: "triangle", hasta: 660, vol: 0.05, retraso: 0.02 }); }
    /** La pinza baja (k 0..1: tono que sube con la carga). */
    function pinzaBaja(k) { if (!libre("pinzaBaja", 110)) return; tono(240 + (k || 0) * 360, 0.1, { tipo: "triangle", vol: 0.035 }); }
    /** Lijadora: zumbido rasposo corto. */
    function lijadora() { if (!libre("lijadora", 400)) return; soplo(0.6, { f: 1400, hasta: 2200, q: 2.5, vol: 0.09, ataque: 0.05 }); tono(110, 0.6, { tipo: "sawtooth", vol: 0.018 }); }
    /** Tensión del lanzador (t 0..1). */
    function carga(t) { if (!libre("carga", 90)) return; tono(200 + (t || 0) * 420, 0.07, { tipo: "triangle", vol: 0.035 }); }
    /** Granitos que se pegan: lluvia breve de clics secos. */
    function pegar() { if (!libre("pegar", 300)) return; for (var i = 0; i < 6; i++) soplo(0.025, { f: 2400 + i * 250, q: 4, vol: 0.06, retraso: i * 0.035 }); }

    // ------------------------------------------------------------------ la Seda (§ 16)

    /** Toque del doble toque (n = 1 el primero, 2 el segundo, un poco más agudo). */
    function toque(n) { if (!libre("toque" + (n || 1), 60)) return; tono(n === 2 ? 1320 : 990, 0.08, { tipo: "sine", hasta: n === 2 ? 1500 : 1050, vol: 0.07 }); }
    /** Tirón de la cuerda: chirrido corto de polea que sube con la altura (k 0..1). */
    function tiron(k) { if (!libre("tiron", 120)) return; soplo(0.12, { f: 900 + (k || 0) * 900, hasta: 1400 + (k || 0) * 900, q: 5, vol: 0.07 }); tono(330 + (k || 0) * 330, 0.1, { tipo: "triangle", vol: 0.04 }); }
    /** Viento que hace ondear una bandera. */
    function ondear() { if (!libre("ondear", 700)) return; soplo(0.9, { f: 500, hasta: 1200, q: 0.8, vol: 0.06, ataque: 0.25 }); }
    /** El barquito chapotea en el agua. */
    function chapoteo() { if (!libre("chapoteo", 260)) return; tono(520, 0.09, { tipo: "sine", hasta: 260, vol: 0.06 }); soplo(0.12, { f: 1800, hasta: 900, q: 1.5, vol: 0.04, retraso: 0.02 }); }
    /** Seda con luz: un fsss largo con un arpegio suave arriba. */
    function sedaLuz() {
        if (!libre("sedaLuz", 600)) return;
        soplo(0.8, { f: 5200, hasta: 3000, q: 0.9, vol: 0.05, ataque: 0.2 });
        [1046, 1318, 1568, 2093].forEach(function (f, i) { tono(f, 0.35, { tipo: "sine", vol: 0.04, retraso: 0.1 + i * 0.09 }); });
    }


    // ------------------------------------------------------------------ la Esponja (§ 18)

    /** ¡Squeeze-bounce!: un apretón blando que se hunde y tres rebotes que suben, con un brillo de agua al final. */
    function squeezeBounce() {
        if (!libre("squeezeBounce", 900)) return;
        soplo(0.3, { f: 600, hasta: 260, filtro: "lowpass", vol: 0.2, ataque: 0.03 });
        tono(330, 0.22, { tipo: "sine", hasta: 160, vol: 0.12 });
        [0.32, 0.6, 0.84].forEach(function (r, i) { tono(220 + i * 110, 0.22, { tipo: "sine", hasta: 520 + i * 160, vol: 0.12 - i * 0.02, retraso: r }); });
        cascabel(1760, 1.05, 0.06);
    }
    function pompa() { if (!libre("pompa", 80)) return; tono(1100 + Math.random() * 500, 0.05, { tipo: "sine", hasta: 400, vol: 0.12 }); soplo(0.035, { f: 3000, q: 2.5, vol: 0.07 }); }
    function columpio() { if (libre("columpio", 900)) soplo(0.5, { f: 900, hasta: 500, q: 1.4, vol: 0.035, ataque: 0.2 }); }
    function chapuzon() { if (!libre("chapuzon", 200)) return; soplo(0.45, { f: 1600, hasta: 400, q: 0.8, vol: 0.18, ataque: 0.01 }); tono(260, 0.2, { tipo: "sine", hasta: 120, vol: 0.1 }); for (var i = 0; i < 3; i++) tono(900 + i * 300, 0.06, { tipo: "sine", hasta: 1500, vol: 0.04, retraso: 0.15 + i * 0.08 }); }
    function ducha() { if (libre("ducha", 1200)) soplo(1.1, { f: 4200, hasta: 3600, q: 0.5, vol: 0.03, ataque: 0.2 }); }
    function tina() { if (!libre("tina", 200)) return; tono(180, 0.18, { tipo: "triangle", hasta: 120, vol: 0.18 }); soplo(0.25, { f: 1200, hasta: 500, q: 1, vol: 0.12 }); }
    function salto() { if (!libre("salto", 150)) return; tono(300, 0.18, { tipo: "sine", hasta: 760, vol: 0.12 }); soplo(0.12, { f: 900, hasta: 400, q: 1.5, vol: 0.08, retraso: 0.2 }); }
    function croar() { if (!libre("croar", 1500)) return; for (var i = 0; i < 2; i++) tono(140, 0.12, { tipo: "sawtooth", hasta: 110, vol: 0.05, retraso: i * 0.16 }); }

    // ------------------------------------------------------------------ el Vidrio (§ 17)

    /** ¡Chime-glimmer!: campanitas de cristal que suben en cascada con un brillo de aire arriba. */
    function chimeGlimmer() {
        if (!libre("chimeGlimmer", 700)) return;
        [1568, 1976, 2349, 2637, 3136, 3951].forEach(function (f, i) { tono(f, 0.9 - i * 0.08, { tipo: "sine", vol: 0.06, retraso: i * 0.06 }); tono(f * 1.5, 0.4, { tipo: "sine", vol: 0.015, retraso: i * 0.06 + 0.02 }); });
        soplo(0.9, { f: 6000, hasta: 8000, q: 0.8, vol: 0.03, ataque: 0.2, retraso: 0.15 });
        cascabel(2637, 0.45, 0.06);
    }
    /** El dedo traza el visto: un siseo de tiza de luz. */
    function trazo() { if (libre("trazo", 110)) soplo(0.1, { f: 4200, hasta: 5200, q: 2, vol: 0.035 }); }
    /** Motor del carro de la grúa (mientras avanza). */
    function grua() { if (libre("grua", 160)) tono(180, 0.16, { tipo: "triangle", hasta: 200, vol: 0.05 }); }
    /** La ventosa baja y agarra (pop de succión). */
    function ventosa() { if (!libre("ventosa", 250)) return; tono(380, 0.12, { tipo: "sine", hasta: 160, vol: 0.12 }); soplo(0.08, { f: 900, hasta: 400, q: 2, vol: 0.08, retraso: 0.06 }); }
    /** El carrusel gira: tic de su engranaje. */
    function carrusel() { if (libre("carrusel", 90)) tono(1200 + Math.random() * 200, 0.04, { tipo: "triangle", vol: 0.04 }); }
    /** La campana de cristal: un «ding» limpio y largo. */
    function campana() { if (!libre("campana", 300)) return; tono(1318, 1.1, { tipo: "sine", vol: 0.09 }); tono(2637, 0.7, { tipo: "sine", vol: 0.03, retraso: 0.01 }); tono(3951, 0.4, { tipo: "sine", vol: 0.015 }); }
    /** El mazo choca con el disco. */
    function golpe() { if (!libre("golpe", 120)) return; tono(520, 0.08, { tipo: "triangle", hasta: 260, vol: 0.2 }); soplo(0.04, { f: 2600, q: 3, vol: 0.12 }); }
    /** El disco se desliza por la mesa de cristal. */
    function deslizaDisco() { if (libre("deslizaDisco", 500)) soplo(0.7, { f: 2200, hasta: 900, q: 1.2, vol: 0.06, ataque: 0.04 }); }


    // ------------------------------------------------------------------ El Cofre del Bosque (§ 19-20)

    /** ¡Tadaa-ding!: cascabeles que suben en cascada y un ding final de campana. */
    function tadaading() {
        if (!libre("tadaading", 900)) return;
        [[784, 0], [988, 0.09], [1175, 0.18], [1568, 0.27], [1976, 0.36]].forEach(function (n) { tono(n[0], 0.45, { tipo: "triangle", vol: 0.12, retraso: n[1] }); });
        cascabel(2093, 0.4, 0.14); cascabel(2637, 0.55, 0.09);
        tono(1318, 1.0, { tipo: "sine", vol: 0.09, retraso: 0.5 });
        soplo(0.7, { f: 3000, hasta: 7000, q: 0.8, vol: 0.04, ataque: 0.1, retraso: 0.2 });
    }
    /** ¡Miau!: un maullido que sube y baja. */
    function miau() {
        if (!libre("miau", 600)) return;
        tono(520, 0.12, { tipo: "triangle", hasta: 860, vol: 0.14 });
        tono(860, 0.3, { tipo: "triangle", hasta: 480, vol: 0.14, retraso: 0.11, ataque: 0.03 });
        tono(1720, 0.3, { tipo: "sine", hasta: 960, vol: 0.03, retraso: 0.11 });
    }
    /** Pío-pío del pollito. */
    function pio() { if (!libre("pio", 500)) return; [0, 0.16].forEach(function (r) { tono(2100, 0.09, { tipo: "sine", hasta: 2700, vol: 0.08, retraso: r }); }); }
    /** Bee de la ovejita. */
    function bee() { if (!libre("bee", 600)) return; tono(300, 0.5, { tipo: "sawtooth", hasta: 260, vol: 0.05, ataque: 0.05 }); tono(600, 0.5, { tipo: "triangle", hasta: 520, vol: 0.04, ataque: 0.05 }); }
    /** ¡Toc-toc!: dos golpes de madera en el cofre cerrado. */
    function toctoc() {
        if (!libre("toctoc", 500)) return;
        [0, 0.22].forEach(function (r) { tono(170, 0.09, { tipo: "triangle", hasta: 100, vol: 0.28, retraso: r }); soplo(0.05, { f: 900, q: 2, vol: 0.14, retraso: r }); });
    }
    /** Tic de la gema que se comprueba. */
    function tic() { if (!libre("tic", 80)) return; tono(1500, 0.05, { tipo: "square", vol: 0.04 }); tono(2250, 0.07, { tipo: "sine", vol: 0.06, retraso: 0.03 }); }
    /** La gema cumple: campanita que sube. */
    function gemaOk() { if (!libre("gemaOk", 120)) return; tono(988, 0.14, { tipo: "sine", vol: 0.1 }); tono(1568, 0.26, { tipo: "sine", vol: 0.1, retraso: 0.09 }); }
    /** La gema no cumple: se apaga con un «bup» sordo. */
    function gemaNo() { if (!libre("gemaNo", 120)) return; tono(300, 0.2, { tipo: "sine", hasta: 170, vol: 0.12 }); soplo(0.12, { f: 700, hasta: 300, filtro: "lowpass", vol: 0.08 }); }
    /** El cofre se abre: rechinido de la tapa y un soplo mágico. */
    function cofreAbre() {
        if (!libre("cofreAbre", 600)) return;
        tono(140, 0.5, { tipo: "sawtooth", hasta: 260, vol: 0.05, ataque: 0.1 });
        soplo(0.6, { f: 700, hasta: 3600, q: 1.2, vol: 0.1, ataque: 0.1 });
    }
    /** Toque del altavoz del cofre: tres notitas de la pista. */
    function altavoz() { if (!libre("altavoz", 300)) return; [784, 988, 1175].forEach(function (f, i) { tono(f, 0.12, { tipo: "triangle", vol: 0.07, retraso: i * 0.07 }); }); }
    /** Llavín se asusta o se alegra. */
    function llavin(alegre) { if (!libre("llavin", 300)) return; if (alegre) { tono(1318, 0.12, { tipo: "triangle", vol: 0.07 }); tono(1760, 0.2, { tipo: "triangle", vol: 0.07, retraso: 0.1 }); } else tono(900, 0.2, { tipo: "sine", hasta: 400, vol: 0.06 }); }
    /** Viento que sopla (los globos del nivel 2). */
    function viento() { if (!libre("viento", 900)) return; soplo(0.9, { f: 500, hasta: 1300, q: 0.8, vol: 0.05, ataque: 0.25 }); }
    /** Ola que llega a la orilla (nivel 3). */
    function ola() { if (!libre("ola", 700)) return; soplo(1.0, { f: 400, hasta: 1800, q: 0.7, vol: 0.07, ataque: 0.35 }); soplo(0.7, { f: 1800, hasta: 500, q: 0.7, vol: 0.05, retraso: 0.9 }); }

    /** Soplido corto de inflar el globo: sube de tono con `h` (0 a 1). Se llama cada ratito mientras se mantiene el dedo. */
    function inflar(h) { if (!libre("inflar", 110)) return; h = h || 0; tono(260 + 560 * h, 0.12, { tipo: "triangle", hasta: 300 + 620 * h, vol: 0.07 }); soplo(0.1, { f: 900 + 1200 * h, q: 1.4, vol: 0.05 }); }
    /** El globo se desinfla suave. */
    function desinflar() { if (!libre("desinflar", 300)) return; soplo(0.55, { f: 1800, hasta: 500, q: 1.1, vol: 0.06 }); tono(520, 0.45, { tipo: "sine", hasta: 220, vol: 0.04 }); }
    /** El globo sube con su canasta. */
    function globoSube() { if (!libre("globoSube", 400)) return; soplo(1.0, { f: 500, hasta: 2200, q: 0.8, vol: 0.06, ataque: 0.3 }); [523, 659, 784, 1047].forEach(function (f, i) { tono(f, 0.14, { tipo: "triangle", vol: 0.06, retraso: i * 0.12 }); }); }
    /** El aro de estrellas se cierra. */
    function aro() { if (!libre("aro", 400)) return; [880, 1175, 1568, 1976].forEach(function (f, i) { tono(f, 0.2, { tipo: "sine", vol: 0.06, retraso: i * 0.06 }); }); }
    /** La estela se apaga sin error. */
    function apaga() { if (!libre("apaga", 300)) return; tono(900, 0.3, { tipo: "sine", hasta: 400, vol: 0.04 }); }


    // ------------------------------------------------------------------ El Cofre del Bosque (§ 20)

    /** ¡Croc-yay!: crujido de hojas, pajaritos que cantan y un cascabel. */
    function crocyay() {
        if (!libre("crocyay", 900)) return;
        [0, 0.07, 0.15].forEach(function (r) { soplo(0.08, { f: 1400 + Math.random() * 900, q: 2, vol: 0.16, retraso: r }); tono(160, 0.07, { tipo: "triangle", hasta: 95, vol: 0.14, retraso: r }); });
        [[2300, 0.22], [2900, 0.32], [2500, 0.42], [3200, 0.52]].forEach(function (n) { tono(n[0], 0.09, { tipo: "sine", hasta: n[0] * 1.25, vol: 0.07, retraso: n[1] }); tono(n[0] * 1.5, 0.07, { tipo: "sine", vol: 0.025, retraso: n[1] }); });
        cascabel(1760, 0.6, 0.12); cascabel(2349, 0.72, 0.08);
        soplo(0.6, { f: 800, hasta: 3000, q: 0.9, vol: 0.03, ataque: 0.1, retraso: 0.2 });
    }
    /** Tono grave y suave del cofre: «muy suavecito». */
    function graveSuave() {
        if (!libre("graveSuave", 600)) return;
        tono(150, 0.75, { tipo: "sine", hasta: 105, vol: 0.2, ataque: 0.07 });
        tono(225, 0.6, { tipo: "sine", hasta: 160, vol: 0.06, ataque: 0.07, retraso: 0.04 });
    }
    /** La tarjeta se despierta: dos notitas suaves que suben. */
    function despierta() { if (!libre("despierta", 200)) return; tono(660, 0.1, { tipo: "sine", vol: 0.09 }); tono(990, 0.16, { tipo: "triangle", vol: 0.08, retraso: 0.07 }); }
    /** La rama cruje al sacudirla; `n` es el cambio de dirección (más fuerte cada vez). */
    function rama(n) {
        if (!libre("rama", 120)) return;
        n = n || 1;
        soplo(0.18, { f: 700 + n * 300, hasta: 300, q: 1.6, vol: 0.09 + n * 0.02 });
        tono(120 + n * 20, 0.09, { tipo: "triangle", hasta: 80, vol: 0.12 });
        soplo(0.12, { f: 2600, q: 2.5, vol: 0.04, retraso: 0.05 });
    }
    /** El objeto se suelta de la rama y cae. */
    function caer() {
        if (!libre("caer", 500)) return;
        tono(900, 0.5, { tipo: "sine", hasta: 220, vol: 0.06 });
        soplo(0.5, { f: 2200, hasta: 500, q: 1, vol: 0.06, ataque: 0.05 });
    }
    /** El hongo lanza el objeto: boing y silbido que sube. */
    function lanza() {
        if (!libre("lanza", 500)) return;
        tono(180, 0.18, { tipo: "triangle", hasta: 420, vol: 0.14 });
        tono(500, 0.55, { tipo: "sine", hasta: 1500, vol: 0.07, retraso: 0.05 });
        soplo(0.5, { f: 900, hasta: 3000, q: 1, vol: 0.05, retraso: 0.05 });
    }
    /** El carpintero pica el tronco: toc seco de madera. */
    function picoteo() {
        if (!libre("picoteo", 90)) return;
        tono(820, 0.05, { tipo: "square", hasta: 380, vol: 0.09 });
        tono(240, 0.1, { tipo: "triangle", hasta: 120, vol: 0.22 });
        soplo(0.05, { f: 1800, q: 2, vol: 0.1 });
    }
    /** Aleteo del carpintero que vuela. */
    function aleteo() {
        if (!libre("aleteo", 350)) return;
        [0, 0.1, 0.2, 0.3].forEach(function (r) { soplo(0.08, { f: 500, hasta: 1100, q: 0.9, vol: 0.06, retraso: r }); });
    }

    // ------------------------------------------------------------------ El Cofre de Cristal (§ 21)

    /** ¡Chime-glimmer!: campanitas cristalinas que suben en cascada con un brillo de aire que asciende (acierto). */
    function chimeglimmer() {
        if (!libre("chimeglimmer", 800)) return;
        [1568, 1760, 1976, 2349, 2637, 3136, 3520, 3951].forEach(function (f, i) {
            tono(f, 1.0 - i * 0.07, { tipo: "sine", vol: 0.065 - i * 0.003, retraso: i * 0.07 });
            tono(f * 2.01, 0.35, { tipo: "sine", vol: 0.014, retraso: i * 0.07 + 0.015 });
        });
        soplo(1.0, { f: 4000, hasta: 9000, q: 0.9, vol: 0.035, ataque: 0.25, retraso: 0.1 });
        cascabel(2637, 0.5, 0.06); cascabel(3520, 0.65, 0.04);
    }
    /** Roce áspero suave: el cofre raspa de lado (opción áspera). */
    function raspa() {
        if (!libre("raspa", 500)) return;
        for (var i = 0; i < 6; i++) soplo(0.07, { f: 1500 + (i % 3) * 350, q: 2, vol: 0.06, retraso: i * 0.055 });
        tono(130, 0.4, { tipo: "triangle", hasta: 100, vol: 0.05 });
    }
    /** Tijeretazo de la cuerda: dos hojitas que se cruzan y un «clic» seco. */
    function tijera() {
        if (!libre("tijera", 250)) return;
        soplo(0.06, { f: 5200, q: 4, vol: 0.11 });
        tono(1568, 0.08, { tipo: "triangle", hasta: 780, vol: 0.05, retraso: 0.03 });
        tono(420, 0.05, { tipo: "square", hasta: 300, vol: 0.04, retraso: 0.07 });
    }
    /** Barrido suave del haz del faro al pasar de un islote a otro. */
    function faro() {
        if (!libre("faro", 450)) return;
        soplo(0.6, { f: 700, hasta: 2400, q: 0.8, vol: 0.05, ataque: 0.15 });
        tono(330, 0.5, { tipo: "sine", hasta: 440, vol: 0.04, ataque: 0.1 });
    }
    /** Encaje del carrusel cuando un objeto queda al frente: un clic limpio y una notita de vidrio. */
    function carruselTic() {
        if (!libre("carruselTic", 120)) return;
        tono(1100, 0.04, { tipo: "triangle", vol: 0.07 });
        tono(2349, 0.22, { tipo: "sine", vol: 0.05, retraso: 0.02 });
    }
    /** Crujido fino del hielo. */
    function hielo() {
        if (!libre("hielo", 200)) return;
        tono(3000, 0.05, { tipo: "square", hasta: 2000, vol: 0.03 });
        soplo(0.12, { f: 5500, hasta: 3000, q: 3, vol: 0.07 });
        tono(1760, 0.3, { tipo: "sine", vol: 0.04, retraso: 0.04 });
    }
    /** El objeto blandito rebota contra la tapa: «bof» mullido. */
    function globoChoca() {
        if (!libre("globoChoca", 300)) return;
        tono(200, 0.18, { tipo: "sine", hasta: 120, vol: 0.2 });
        soplo(0.14, { f: 700, hasta: 300, filtro: "lowpass", vol: 0.1 });
        tono(300, 0.16, { tipo: "sine", hasta: 220, vol: 0.06, retraso: 0.12 });
    }
    /** Los cristales de la cueva se encienden en cadena (`k` = posición en la cadena). */
    function cristalBrilla(k) {
        if (!libre("cristalBrilla", 80)) return;
        var f = [1319, 1568, 1760, 2093, 2349][(k || 0) % 5];
        tono(f, 0.5, { tipo: "sine", vol: 0.04 });
        tono(f * 1.5, 0.25, { tipo: "sine", vol: 0.012, retraso: 0.01 });
    }
    /** El objeto baja en paracaídas: soplido que se aquieta. */
    function paracaidas() {
        if (!libre("paracaidas", 500)) return;
        soplo(0.7, { f: 2400, hasta: 700, q: 0.8, vol: 0.06, ataque: 0.03 });
        tono(880, 0.5, { tipo: "sine", hasta: 440, vol: 0.03 });
    }
    /** Destello del surtidor de luz del cierre. */
    function destello() {
        if (!libre("destello", 500)) return;
        soplo(0.9, { f: 600, hasta: 7000, q: 0.8, vol: 0.07, ataque: 0.2 });
        [1046, 1318, 1568, 2093, 2637].forEach(function (f, i) { tono(f, 0.7, { tipo: "sine", vol: 0.05, retraso: 0.12 + i * 0.07 }); });
    }

    // ------------------------------------------------------------------ El Radar del Detective Sensorial (§ 22)

    /** Fanfarria corta y triunfal (acierto): tres notas que suben y un acorde brillante. */
    function triunfal() {
        if (!libre("triunfal", 900)) return;
        [[523, 0], [659, 0.12], [784, 0.24]].forEach(function (n) { tono(n[0], 0.22, { tipo: "triangle", vol: 0.11, retraso: n[1] }); });
        [1046, 1318, 1568, 2093].forEach(function (f, i) { tono(f, 0.8, { tipo: "triangle", vol: 0.09 - i * 0.012, retraso: 0.42 }); });
        tono(262, 0.8, { tipo: "sine", vol: 0.1, retraso: 0.42 });
        soplo(0.6, { f: 3000, hasta: 8000, q: 0.9, vol: 0.04, ataque: 0.15, retraso: 0.45 });
    }
    /** «Bip-bup» de radar: dos pitidos, el segundo más grave (respuesta equivocada). */
    function bipbup() {
        if (!libre("bipbup", 500)) return;
        tono(880, 0.12, { tipo: "square", vol: 0.05 });
        tono(540, 0.2, { tipo: "square", hasta: 420, vol: 0.05, retraso: 0.16 });
    }
    /** Estática de pantalla: ruido que crepita un instante. */
    function estatica() {
        if (!libre("estatica", 500)) return;
        soplo(0.45, { f: 3500, q: 0.5, vol: 0.09, ataque: 0.02, filtro: "highpass" });
        for (var i = 0; i < 6; i++) soplo(0.03, { f: 1500 + Math.random() * 3500, q: 2, vol: 0.06, retraso: i * 0.07 });
    }
    /** Se enciende una lámpara del radar: «tic» eléctrico y un tono que sube (`k` = 0, 1, 2 sube de nota). */
    function luz(k) {
        if (!libre("luz", 120)) return;
        var f = [660, 784, 988][(k || 0) % 3];
        tono(f * 0.5, 0.06, { tipo: "square", vol: 0.03 });
        tono(f, 0.3, { tipo: "triangle", hasta: f * 1.25, vol: 0.08, ataque: 0.02 });
        tono(f * 2, 0.18, { tipo: "sine", vol: 0.025, retraso: 0.04 });
    }
    /** Whoosh de lanzar la tarjeta al radar. */
    function lanzar() {
        if (!libre("lanzar", 250)) return;
        soplo(0.4, { f: 500, hasta: 3200, q: 0.9, vol: 0.14, ataque: 0.05 });
        tono(300, 0.3, { tipo: "sine", hasta: 900, vol: 0.05 });
        tono(1200, 0.15, { tipo: "triangle", vol: 0.04, retraso: 0.36 });
    }
    /** Clic de dial al girar la perilla (un diente). */
    function perilla() {
        if (!libre("perilla", 70)) return;
        tono(1800, 0.025, { tipo: "square", vol: 0.04 });
        tono(700, 0.05, { tipo: "triangle", hasta: 500, vol: 0.06, retraso: 0.01 });
    }
    /** Motor de la garra: zumbido corto que se mueve o baja. */
    function garra() {
        if (!libre("garra", 220)) return;
        tono(90, 0.35, { tipo: "sawtooth", hasta: 130, vol: 0.05, ataque: 0.05 });
        tono(180, 0.3, { tipo: "square", hasta: 220, vol: 0.02, ataque: 0.05 });
        soplo(0.3, { f: 500, hasta: 900, q: 1.5, vol: 0.05, ataque: 0.06 });
    }
    /** Pisada de huella en el parque: «pof» blandito (`k` varía el tono). */
    function pasoHuella(k) {
        if (!libre("pasoHuella", 60)) return;
        var f = 220 + ((k || 0) % 4) * 40;
        tono(f, 0.1, { tipo: "sine", hasta: f * 0.6, vol: 0.09 });
        soplo(0.07, { f: 600, hasta: 300, filtro: "lowpass", vol: 0.07 });
    }

    // ------------------------------------------------------------------ volumen (comun/volumen.js)

    function desbloquear() { try { if (crear() && ctx.state === "suspended") ctx.resume(); } catch (e) { /* sin audio */ } }
    function volumenFondo(p) { nivelFondo = Math.max(0, Math.min(100, Number(p) || 0)) / 100 * 0.7; if (busFondo) busFondo.gain.setTargetAtTime(nivelFondo, ahora(), 0.08); }
    function volumenEfectos(p) { nivelEfectos = Math.max(0, Math.min(100, Number(p) || 0)) / 100; if (busEfectos) busEfectos.gain.setTargetAtTime(nivelEfectos, ahora(), 0.08); }
    function silenciar(on) { mudo = !!on; if (maestro) maestro.gain.setTargetAtTime(mudo ? 0 : 1, ahora(), 0.05); }
    function agachar(on) { if (busEfectos) busEfectos.gain.setTargetAtTime(on ? nivelEfectos * 0.6 : nivelEfectos, ahora(), 0.15); }
    function detenerTodo() { silenciar(true); }
    function reanudar() { desbloquear(); silenciar(false); }

    global.SonidosRadar = {
        inflar: inflar, desinflar: desinflar, globoSube: globoSube, aro: aro, apaga: apaga,
        swooshFluff: swooshFluff, dingFluff: dingFluff, clackCroc: clackCroc, puffYay: puffYay, boingRasc: boingRasc,
        flotar: flotar, vibrar: vibrar, abrir: abrir, entraCesta: entraCesta,
        crocClack: crocClack, chispitas: chispitas, recibe: recibe, rechazo: rechazo, deslizar: deslizar, tolvaSube: tolvaSube, carton: carton,
        algodon: algodon, peluche: peluche, seda: seda, tela: tela, pluma: pluma, lija: lija, corteza: corteza, piedra: piedra, esponja: esponja,
        agarrar: agarrar, soltar: soltar, regreso: regreso, aparece: aparece, cojin: cojin, encender: encender, completo: completo,
        swooshDing: swooshDing, rascBoing: rascBoing, iman: iman, servo: servo, escaneo: escaneo, led: led, transforma: transforma, cinta: cinta, prensa: prensa, revision: revision, capsula: capsula,
        fiuuDing: fiuuDing, scratch: scratch, frote: frote, pulsoRugoso: pulsoRugoso, sello: sello, selloRebota: selloRebota,
        agarre: agarre, resbalon: resbalon, pasoFirme: pasoFirme, friccion: friccion, rodar: rodar, estrella: estrella, barrido: barrido,
        clackCrocDing: clackCrocDing, boing: boing, sensor: sensor, descubrimiento: descubrimiento, ting: ting, crunch: crunch, fiuuu: fiuuu,
        martilloRugoso: martilloRugoso, martilloLiso: martilloLiso, palanca: palanca, engranaje: engranaje, motor: motor, vapor: vapor,
        fanfarria: fanfarria, marcha: marcha, medalla: medalla, chispa: chispa,
        boingClack: boingClack, portal: portal, armonia: armonia, fusion: fusion, baulAbre: baulAbre, baulCierra: baulCierra, melodiaBaul: melodiaBaul,
        fsss: fsss, entrelazar: entrelazar, guirnalda: guirnalda, melodiaCofre: melodiaCofre, cofreCierra: cofreCierra, hiloTenso: hiloTenso, vibraSuave: vibraSuave,
        toc: toc, fluff: fluff, squish: squish, rasc: rasc, croc: croc, ascensor: ascensor, rayo: rayo, prisma: prisma, pulir: pulir,
        pulirAcierto: pulirAcierto, gota: gota, persiana: persiana, cristalGemelo: cristalGemelo,
        escarcha: escarcha, clin: clin, plof: plof, resorte: resorte, estirar: estirar, tuboAire: tuboAire, lazo: lazo, luzVerde: luzVerde, luzAmarilla: luzAmarilla,
        crackZizz: crackZizz, pop: pop, papel: papel, tap: tap, corte: corte, pinzaBaja: pinzaBaja, lijadora: lijadora, carga: carga, pegar: pegar,
        toque: toque, tiron: tiron, ondear: ondear, chapoteo: chapoteo, sedaLuz: sedaLuz,
        squeezeBounce: squeezeBounce, pompa: pompa, columpio: columpio, chapuzon: chapuzon, ducha: ducha, tina: tina, salto: salto, croar: croar,
        chimeGlimmer: chimeGlimmer, trazo: trazo, grua: grua, ventosa: ventosa, carrusel: carrusel, campana: campana, golpe: golpe, deslizaDisco: deslizaDisco,
        tadaading: tadaading, crocyay: crocyay, graveSuave: graveSuave, despierta: despierta, rama: rama, caer: caer, lanza: lanza, picoteo: picoteo, aleteo: aleteo, miau: miau, pio: pio, bee: bee, toctoc: toctoc, tic: tic, gemaOk: gemaOk, gemaNo: gemaNo, cofreAbre: cofreAbre, altavoz: altavoz, llavin: llavin, viento: viento, ola: ola,
        ups: ups, asomar: asomar, huellaDorada: huellaDorada, pisada: pisada, bip: bip, tubo: tubo,
        duda: duda, proyeccion: proyeccion, brazo: brazo, ensamble: ensamble, desacuerdo: desacuerdo, campanadas: campanadas,
        chimeglimmer: chimeglimmer, raspa: raspa, tijera: tijera, faro: faro, carruselTic: carruselTic, hielo: hielo, globoChoca: globoChoca,
        cristalBrilla: cristalBrilla, paracaidas: paracaidas, destello: destello,
        triunfal: triunfal, bipbup: bipbup, estatica: estatica, luz: luz, lanzar: lanzar, perilla: perilla, garra: garra, pasoHuella: pasoHuella,
        desbloquear: desbloquear, volumenFondo: volumenFondo, volumenEfectos: volumenEfectos, silenciar: silenciar,
        agachar: agachar, detenerTodo: detenerTodo, reanudar: reanudar,
        get contexto() { return ctx; }
    };
})(typeof window !== "undefined" ? window : globalThis);
