/**
 * Detección del Objeto Intruso — Multisensorial, Observa y recuerda, 5-6 años: «El Museo Sensorial de Recuerdos».
 *
 * Cada ronda: MEMORIZA (las obras aparecen en los pedestales bajo el haz de linterna y un reloj circular cuenta) → OCULTAMIENTO
 * (apagón, cortina de terciopelo o niebla nocturna: la galería ya no se ve) → INSPECCIÓN (una cinta en bucle trae obras que sí estaban
 * y las intrusas; el niño mueve una pinza colgante con el dedo y baja a agarrar lo que NO estaba; un dron saca al intruso).
 * 4 rondas (3, 4, 5 y 5 obras; 1, 1, 2 y 3 intrusos) sorteadas en cada partida por ReglasMuseo (reglas.js).
 *
 * Aquí no se dibuja (EscenaMuseo, escena.js) ni se decide (ReglasMuseo): se enlazan voces, Zoe y Zeus 3D, el flujo, los carteles y
 * el cierre. Pruebas por URL: ?obras=a,b,c&intrusos=x&oculta=apagon|cortina|niebla&dir=izq|der&lado=izq|der&sala=0|1|2&n=1..4&final=1&sindemo=1
 * y window.__museo.
 */"use strict";

var cfg = null;
var introCfg = null;
var turno = 0;
var jugando = false;
var vozEnCurso = null, vozBaja = false, cola = Promise.resolve(), enCola = 0;
var audioFondo = null;
var audioListo = false;
var volumenIniciado = false;
var escenaLista = null;
var finalizando = false;
var fase = "nada";           // nada | presentacion | demo | memoria | ocultar | elegir | rondaLista | final
var partida = null, rondaI = 0, ronda = null;
var encontrados = 0, erroresSeg = 0, asomadaUsada = false;
var esperarRonda = null;
var preguntaActual = null;
var ultimoError = 0, ultimoAyuda = 0, aciertosDichos = 0;

function leer(ruta) {
    var x = new XMLHttpRequest();
    x.open("GET", ruta, false);
    x.send(null);
    return x.status >= 200 && x.status < 300 ? x.responseText : "";
}
function pausa(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function E() { return window.EscenaMuseo && window.EscenaMuseo.listo && window.EscenaMuseo.listo() ? window.EscenaMuseo : null; }
function txt() { return cfg.textos || {}; }
function acc() { return cfg.accesibilidad || {}; }
function ajustes() { return cfg.juego || {}; }
function sigue(tk) { return tk === turno; }
function $(id) { return document.getElementById(id); }
function snd() { return window.SonidosMuseo || null; }
function elegirUno(a) { return a[Math.floor(Math.random() * a.length)]; }
function params() { try { return new URLSearchParams(location.search); } catch (e) { return { get: function () { return null; } }; } }
function lista(p) { var v = params().get(p); return v ? v.split(",").map(function (s) { return s.trim(); }).filter(Boolean) : null; }

// ------------------------------------------------------------------ música

function volMusica() { var n = Number(acc().volumenFondo); return isFinite(n) ? Math.max(0, Math.min(100, n)) / 100 : 0.2; }
function musica(on) {
    if (!audioFondo) {
        var ruta = cfg.audios && cfg.audios.fondo;
        if (!ruta) return;
        audioFondo = new Audio(ruta);
        audioFondo.loop = true;
        audioFondo.volume = volMusica();
    }
    if (!on) { audioFondo.pause(); return; }
    var p = audioFondo.play();
    if (p && p.catch) p.catch(function () { /* sin gesto todavía */ });
}

// ------------------------------------------------------------------ Zoe y Zeus sobre el mundo (solo presentación y final)

var MUNDO_W = 1600, MUNDO_H = 900;
var ALTO_PJ = 330, ANCHO_PJ = 204, SUELO_PJ = 884;
var LUGAR = { fuera: { zoe: -170, zeus: 1770 }, presenta: { zoe: 180, zeus: 1420 }, final: { zoe: 330, zeus: 1270 } };
var MIRA = { izq: 0.4, der: -0.4 };
var PJ = { zoe: { x: LUGAR.fuera.zoe, mira: MIRA.izq }, zeus: { x: LUGAR.fuera.zeus, mira: MIRA.der } };
var quienHabla = "zoe";

function colocarEnMundo() {
    var e = E();
    if (e) {
        var a = e.aPantalla(0, 0), b = e.aPantalla(MUNDO_W, MUNDO_H);
        var k = (b.x - a.x) / MUNDO_W;
        colocarPersonajes(e, a, k);
    }
    requestAnimationFrame(colocarEnMundo);
}

function pj3d(quien) {
    var g = window.PjMuseo && window.PjMuseo[quien];
    return g && g.listo && g.listo() ? g : null;
}

function colocarPersonajes(e, a, k) {
    ["zoe", "zeus"].forEach(function (n) {
        var el = $("pj-" + n), p = PJ[n];
        if (!el) return;
        var izq = Math.round(a.x + (p.x - ANCHO_PJ / 2) * k), arr = Math.round(a.y + (SUELO_PJ - ALTO_PJ) * k);
        var w = Math.round(ANCHO_PJ * k) + "px", h = Math.round(ALTO_PJ * k) + "px";
        if (el.style.width !== w || el.style.height !== h) { el.style.width = w; el.style.height = h; }
        var tr = "translate(" + izq + "px," + arr + "px)";
        if (el.style.transform !== tr) el.style.transform = tr;
        var vis = p.x > -90 && p.x < MUNDO_W + 90 ? "visible" : "hidden";
        if (el.style.visibility !== vis) el.style.visibility = vis;
    });
}

/** Camina en el mundo hasta x (con respaldo por tiempo si la pestaña va lenta) y termina mirando a `mira`. */
function caminarA(quien, x, ms, mira) {
    var p = PJ[quien], x0 = p.x, dur = ms || 1600;
    if (mira != null) p.mira = mira;
    if (Math.abs(x - x0) < 2) { p.x = x; if (pj3d(quien)) pj3d(quien).mirar(p.mira); return Promise.resolve(); }
    var g = window.PjMuseo && window.PjMuseo[quien];
    if (g) { g.mirar(x > x0 ? 1 : -1); g.caminar(true, Math.abs(x - x0) / (dur / 1000)); }
    var t0 = performance.now();
    return new Promise(function (resolve) {
        var hecho = false;
        var fin = function () {
            if (hecho) return;
            hecho = true;
            p.x = x;
            var gg = window.PjMuseo && window.PjMuseo[quien];
            if (gg) { gg.caminar(false); gg.mirar(p.mira); }
            resolve();
        };
        (function paso() {
            if (hecho) return;
            var t = Math.min(1, (performance.now() - t0) / dur);
            p.x = x0 + (x - x0) * t;
            if (t >= 1) fin(); else requestAnimationFrame(paso);
        })();
        setTimeout(fin, dur + 600);
    });
}
function irA(lugar, ms) {
    var L = LUGAR[lugar];
    return Promise.all([caminarA("zoe", L.zoe, ms, MIRA.izq), caminarA("zeus", L.zeus, ms, MIRA.der)]);
}
function salirPjs(tk) {
    if (PJ.zoe.x < -90 && PJ.zeus.x > MUNDO_W + 90) return Promise.resolve();
    gestoPj("zoe", "saluda"); gestoPj("zeus", "saluda");
    return pausa(500).then(function () { return sigue(tk) ? irA("fuera", 1500) : null; });
}
function gestoPj(quien, nombre) { var g = pj3d(quien); if (g) g.gesto(nombre); }
// Presentador único de la partida (como Encuentra la pareja): Zeus abajo a la derecha, 3D, con reacciones.
var presentador = null, presTimer = null, presFin = false;
function ubicarPres() {
    if (!presentador) return;
    var w = window.innerWidth, h = window.innerHeight;
    var alto = Math.max(110, Math.min(150, Math.round(h * 0.19)));
    presentador.alto = alto;
    presentador.visible(w >= 900 && !presFin && presVisible);
    presentador.ubicar(w - 190, h - 14 - alto / 2);
}
var presVisible = false;
function montarPres() {
    if (presentador) return Promise.resolve();
    return new Promise(function (res) {
        var listo = function () {
            if (!window.AsociaPj3D || presentador) return res();
            presentador = window.AsociaPj3D.crear("nino", { alto: 140, clip: "Quieto", giro: 0.35 });
            ubicarPres(); res();
        };
        if (window.AsociaPj3D) listo();
        else { window.addEventListener("asocia-pj3d-listo", listo, { once: true }); setTimeout(res, 4000); }
    });
}
function mostrarPres(si) { presVisible = !!si; ubicarPres(); }
function reaccion(clip, ms) {
    if (!presentador) return;
    presentador.clip(clip);
    if (presTimer) clearTimeout(presTimer);
    presTimer = setTimeout(function () { if (presentador) presentador.clip("Quieto"); }, ms || 1800);
}
window.addEventListener("resize", ubicarPres);
function celebrarPjs() { gestoPj("zoe", "celebra"); gestoPj("zeus", "celebra"); }

// ------------------------------------------------------------------ voces

function plano(t) { return window.TextoVoz && TextoVoz.textoPlano ? TextoVoz.textoPlano(t) : t; }

/** Globo del diálogo (familia Aroma Dulce): arriba a la izquierda; Zoe rosa, Zeus amarillo, verde en aciertos. */
function avatarDe(voz, hablando) { return "../../../images/" + voz + (hablando ? "_hablando.gif" : "_normal.gif"); }
function globo(texto, quien, estado) {
    var d = $("dialogo"), av = $("dialogo-avatar"), en = $("enunciado");
    if (!d || !en) return;
    if (!texto) { en.textContent = ""; if (av) av.src = avatarDe(d.dataset.voz === "zeus" ? "zeus" : "zoe", false); return; }
    quienHabla = quien === "zeus" ? "zeus" : "zoe";
    d.dataset.voz = quienHabla;
    d.classList.remove("es-acierto");
    if (estado) d.classList.add("es-" + estado);
    if (av) { av.src = avatarDe(quienHabla, true); av.alt = quienHabla === "zeus" ? "Zeus" : "Zoe"; }
    en.textContent = plano(texto);
    d.classList.remove("pop"); void d.offsetWidth; d.classList.add("pop");
}
function globoCalla(texto, quien) {
    var d = $("dialogo"), av = $("dialogo-avatar");
    if (av && d) av.src = avatarDe(d.dataset.voz === "zeus" ? "zeus" : "zoe", false);
    setTimeout(function () { if ($("enunciado") && $("enunciado").textContent === plano(texto)) globo(""); }, 1400);
}

function hablar(texto, quien, baja, estado) {
    quien = quien === "zeus" ? "zeus" : "zoe";
    if (!texto) return Promise.resolve();
    globo(texto, quien, estado);
    var limpiar = function () {
        var g = pj3d(quien);
        if (g) g.hablar(false);
        if (snd()) snd().agachar(false);
        globoCalla(texto, quien);
    };
    if (cfg.mostrarFeedBack === false || !window.TextoVoz || !TextoVoz.hablar) { setTimeout(limpiar, 2400); return pausa(Math.min(3200, 700 + plano(texto).length * 45)); }
    var g = pj3d(quien);
    if (g) g.hablar(true);
    if (snd()) snd().agachar(true);
    var p = Promise.resolve(TextoVoz.hablar(texto, quien)).then(limpiar, limpiar);
    vozEnCurso = p; vozBaja = !!baja;
    p.then(function () { if (vozEnCurso === p) { vozEnCurso = null; vozBaja = false; } });
    return p;
}
/** Espera a que termine la voz en curso (y la cola), con tope; no bloquea el juego, solo el flujo que la espera. */
function esperarVoz(ms) {
    var p = vozEnCurso ? vozEnCurso : Promise.resolve();
    return Promise.race([Promise.all([p, cola]), pausa(ms || 9000)]);
}
/**
 * Habla cuando termine la voz anterior: las frases no se pisan jamas (cola, con tope de 9 s por frase).
 * `baja` marca las frases de poca prioridad (pregunta/error de Zeus, ayudas): solo estas pueden cortarse.
 */
function decir(texto, quien, tope, baja, estado) {
    var tk = turno;
    enCola++;
    var p = cola.then(function () { return vozEnCurso ? Promise.race([vozEnCurso, pausa(9000)]) : null; }).then(function () {
        enCola--;
        if (!sigue(tk)) return;
        return Promise.race([hablar(texto, quien, baja, estado), pausa(9000)]);
    });
    cola = p.then(function () {}, function () {});
    return Promise.race([p, pausa(tope || 9000)]);
}
/** Respuesta al toque: corta SOLO una frase de baja prioridad; si la actual es importante, espera a que acabe. */
function decirYa(texto, quien, baja, estado) {
    if (vozEnCurso && vozBaja) callarBaja();
    return decir(texto, quien, 9000, baja, estado);
}
function callarBaja() {
    cola = Promise.resolve(); vozEnCurso = null; vozBaja = false;
    if (window.TextoVoz) { if (TextoVoz.vaciar) TextoVoz.vaciar(); if (TextoVoz.detener) TextoVoz.detener(); }
    if (snd()) snd().agachar(false);
}
/** Habla solo si nadie esta hablando (las frases de la partida no se pisan ni se acumulan). */
function decirLibre(texto, quien, baja) { if (vozEnCurso || enCola > 0) return Promise.resolve(); return hablar(texto, quien, baja); }
/** Solo al salir, omitir o apagar las voces. */
function callar() {
    cola = Promise.resolve(); enCola = 0; vozBaja = false;
    vozEnCurso = null;
    if (window.TextoVoz) { if (TextoVoz.vaciar) TextoVoz.vaciar(); if (TextoVoz.detener) TextoVoz.detener(); }
    if (snd()) snd().agachar(false);
}
function frase(t, id, extra) { return window.ReglasMuseo.frase(cfg, t, id, extra); }

// ------------------------------------------------------------------ intro 3D y edad

function dialogoIntro() {
    if (!window.INTRO_CONFIG) return;
    if (!window.INTRO_CONFIG.dialogo) window.INTRO_CONFIG.dialogo = {};
    var pjs = window.INTRO_CONFIG.personajes || [], cols = window.INTRO_CONFIG.dialogo.colores || {};
    window.INTRO_CONFIG.dialogo.lineas = (txt().conversacion || []).map(function (l) {
        var i = Number(l.personaje), def = pjs[isFinite(i) ? i : 0] || {};
        var id = def.id || (i === 1 ? "zoe" : "zeus");
        return { personaje: id, nombre: id === "zoe" ? "Zoe" : "Zeus", color: cols[id] || (id === "zoe" ? "#8ec5ff" : "#f0c14d"), texto: plano(l.texto) };
    });
}

function cerrarIntro3d() {
    document.body.classList.remove("intro3d-activa");
    var root = $("intro3d-root");
    if (!root) return;
    root.hidden = true;
    if (window.__introPhaser) { try { window.__introPhaser.destroy(true); } catch (e) { /* nada */ } window.__introPhaser = null; }
    if (typeof window.__intro3dDispose === "function") window.__intro3dDispose();
}

var introHecha = false;
function trasIntro() {
    if (introHecha) return;
    introHecha = true;
    if (window.TextoVoz && TextoVoz.detener) TextoVoz.detener();
    cerrarIntro3d();
    if (E()) E().reacomodar();
    if (window.PedniaEdad) PedniaEdad.iniciarNivel({ niveles: cfg.niveles || [], elegirManual: elegirEdad, onElegido: function () { arrancar(); } });
    else arrancar();
}

function elegirEdad() {
    var html = "";
    (cfg.niveles || []).forEach(function (n) {
        html += '<div class="col-12 text-center mb-2"><button type="button" class="btn btn-success btn-eleccion" onclick="confirmarEdad()"><strong>' + n.edad + "</strong><br><small>" + n.titulo + "</small></button></div>";
    });
    var t = txt().eligeNivel || "Elige tu edad";
    if (window.TextoVoz) TextoVoz.hablar(t, "zoe");
    if (window.Swal) Swal.fire({ title: t, html: '<hr><div class="row justify-content-center">' + html + "</div><hr>", showConfirmButton: false, allowOutsideClick: false, allowEscapeKey: false, heightAuto: false, scrollbarPadding: false, width: 420 });
    else arrancar();
}
window.confirmarEdad = function () { if (window.Swal) Swal.close(); arrancar(); };

function empecemos() {
    var pantalla = $("pantalla-inicio");
    if (!pantalla || pantalla.hidden) return;
    if (window.TextoVoz && TextoVoz.desbloquear) TextoVoz.desbloquear();
    if (snd()) snd().desbloquear();
    audioListo = true;
    musica(true);
    if (!volumenIniciado && window.VolumenPolimotor && VolumenPolimotor.iniciar) {
        volumenIniciado = true;
        VolumenPolimotor.iniciar({ sonidos: window.SonidosMuseo, fondoPorDefecto: acc().volumenFondo || 20, efectosPorDefecto: 85 });
    }
    dialogoIntro();
    if (window.TextoVoz && TextoVoz.precargar) TextoVoz.precargar();
    pantalla.classList.add("is-out");
    var root = $("intro3d-root");
    if (root && acc().mostrarIntro !== false) {
        root.hidden = false;
        document.body.classList.add("intro3d-activa");
        window.dispatchEvent(new CustomEvent("intro3d-start"));
    } else setTimeout(trasIntro, 400);
    setTimeout(function () { pantalla.hidden = true; document.body.classList.remove("esperando-inicio"); }, 1250);
}

function omitirIntro() {
    if (introHecha) return;
    var root = $("intro3d-root");
    if (!root || root.hidden) { trasIntro(); return; }
    window.dispatchEvent(new CustomEvent("intro3d-omitir"));
}

// ------------------------------------------------------------------ menús, accesibilidad y botón de repetir

function aplicarAcc() {
    document.body.classList.toggle("alto-contraste", !!acc().altoContraste);
    document.body.classList.toggle("sin-progreso", acc().mostrarProgreso === false);
    var esp = Number(acc().letterSpacing);
    document.documentElement.style.setProperty("--letter-spacing", (isFinite(esp) ? esp : 1) + "px");
}

function panel(id, abierto) {
    var p = $(id + "-panel"), b = $("btn-" + id);
    if (!p || !b) return;
    p.hidden = !abierto;
    b.setAttribute("aria-expanded", abierto ? "true" : "false");
}

function menus() {
    var on = function (id, fn) { var b = $(id); if (b) b.addEventListener("click", fn); };
    on("btn-menu-acc", function () { panel("menu-acc", $("menu-acc-panel").hidden); panel("menu-vol", false); });
    on("btn-cerrar-menu-acc", function () { panel("menu-acc", false); });
    on("btn-menu-vol", function () { panel("menu-vol", $("menu-vol-panel").hidden); panel("menu-acc", false); });
    on("btn-cerrar-menu-vol", function () { panel("menu-vol", false); });
    on("btn-repetir", repetir);
    var ops = $("menu-acc-ops");
    if (!ops) return;
    [
        { k: "mostrarFeedBack", l: "Voces y mensajes" },
        { k: "altoContraste", l: "Alto contraste" },
        { k: "ayudaAutomatica", l: "Ayuda automática" },
        { k: "mostrarIntro", l: "Mostrar la demostración" }
    ].forEach(function (op) {
        var lab = document.createElement("label");
        lab.className = "panel-op";
        lab.innerHTML = '<input type="checkbox"> <span>' + op.l + "</span>";
        var inp = lab.querySelector("input");
        inp.checked = op.k === "mostrarFeedBack" ? cfg.mostrarFeedBack !== false : !!acc()[op.k];
        inp.addEventListener("change", function () {
            if (op.k === "mostrarFeedBack") { cfg.mostrarFeedBack = inp.checked; if (!inp.checked) callar(); }
            else cfg.accesibilidad[op.k] = inp.checked;
            if (op.k === "ayudaAutomatica" && E()) E().ayudaAutomatica(inp.checked);
            aplicarAcc();
        });
        ops.appendChild(lab);
    });
}

/** Cambia de fase; el botón de repetir solo sirve cuando hay una instrucción que repetir. */
function ponerFase(f) {
    fase = f;
    var b = $("btn-repetir");
    if (!b) return;
    var activo = f === "elegir";
    b.classList.toggle("apagado", !activo);
    b.setAttribute("aria-disabled", activo ? "false" : "true");
}
function pulsar(id) { var b = $(id); if (b) { b.classList.remove("pulsa"); void b.offsetWidth; b.classList.add("pulsa"); } }
function negar(id) { var b = $(id); if (b) { b.classList.remove("niega"); void b.offsetWidth; b.classList.add("niega"); } }
function bloquear(on) { document.body.classList.toggle("demo-lock", !!on); }

function repetir() {
    var b = $("btn-repetir");
    if (!b || b.classList.contains("apagado")) { negar("btn-repetir"); return; }
    pulsar("btn-repetir");
    var p = preguntaActual || { texto: txt().pregunta, quien: "zeus" };
    gestoPj(p.quien, "senala");
    decirYa(p.texto, p.quien, true);
}

// ------------------------------------------------------------------ carteles, progreso y botón «¡Comenzar a jugar!»

function mostrarCartel(titulo, sub, ms, clase) {
    var c = $("cartel");
    if (!c) return pausa(ms || 2000);
    $("cartel-titulo").textContent = titulo || "";
    $("cartel-sub").textContent = sub || "";
    c.className = "cartel" + (clase ? " " + clase : "");
    c.hidden = false;
    c.classList.remove("entra");
    void c.offsetWidth;
    c.classList.add("entra");
    return pausa(ms || 2000).then(function () { c.hidden = true; });
}
function ocultarCartel() { var c = $("cartel"); if (c) c.hidden = true; }

function esperarBoton(tk, texto) {
    return new Promise(function (resolve) {
        var wrap = $("comenzar-wrap"), btn = $("btn-comenzar");
        if (!wrap || !btn) { resolve(true); return; }
        var span = btn.querySelector(".btn-comenzar-texto");
        if (span) span.textContent = texto;
        wrap.hidden = false;
        var listo = false;
        var cerrar = function (ok) {
            if (listo) return;
            listo = true;
            wrap.hidden = true;
            btn.removeEventListener("click", alClick);
            clearInterval(vigia);
            resolve(ok);
        };
        var alClick = function () { if (snd()) snd().boton(); cerrar(sigue(tk)); };
        btn.addEventListener("click", alClick);
        var vigia = setInterval(function () { if (!sigue(tk)) cerrar(false); }, 200);
    });
}

function pintarProgreso() {
    var caja = $("progreso");
    if (!caja) return;
    var total = partida ? partida.rondas.length : 0;
    if (!total || !ronda || !ronda.n) { caja.hidden = true; return; }
    caja.hidden = false;
    $("progreso-etq").textContent = "RONDA " + ronda.n + " / " + total;
    var pts = $("progreso-pts");
    if (pts.children.length !== total) { pts.innerHTML = ""; for (var i = 0; i < total; i++) { var s = document.createElement("span"); s.className = "punto"; pts.appendChild(s); } }
    Array.prototype.forEach.call(pts.children, function (s, i) { s.classList.toggle("hecho", i < ronda.n - 1); s.classList.toggle("actual", i === ronda.n - 1); });
}

// ------------------------------------------------------------------ arranque de la partida

function paramsPartida() {
    var p = params();
    return { obras: lista("obras"), intrusos: lista("intrusos"), oculta: p.get("oculta"), dir: p.get("dir"), lado: p.get("lado"), sala: p.get("sala"), n: p.get("n") };
}

async function arrancar() {
    var tk = ++turno;
    await escenaLista;
    var e = E();
    if (!e) { console.warn("[Museo] la escena no está lista; no se puede arrancar"); return; }
    if (!sigue(tk)) return;
    jugando = true;
    finalizando = false;
    if (!partida) partida = window.ReglasMuseo.crearPartida(cfg, Math.random, paramsPartida());
    PJ.zoe.x = LUGAR.fuera.zoe; PJ.zeus.x = LUGAR.fuera.zeus;
    e.ayudaAutomatica(acc().ayudaAutomatica !== false);
    var directo = params().get("sindemo") === "1" || partida.inicio > 0 || params().get("final") === "1";
    await e.encender();
    if (!sigue(tk)) return;
    if (params().get("final") === "1") { rondaI = partida.rondas.length - 1; ronda = partida.rondas[rondaI]; await escenaFinal(tk); return; }
    if (!directo) {
        await presentar(tk);
        if (!sigue(tk)) return;
        if (acc().mostrarIntro !== false) { await correrDemo(tk); if (!sigue(tk)) return; }
        await salirPjs(tk);
        if (!sigue(tk)) return;
        e.limpiarRonda();
        ponerFase("nada");
        bloquear(false);
        var ok = await esperarBoton(tk, txt().botonComenzar || "¡Comenzar a jugar!");
        if (!sigue(tk) || !ok) return;
    }
    await jugarRondas(tk, partida.inicio);
}

/** Cartel con el título sobre la sala vacía; Zoe y Zeus llegan caminando y presentan el juego. */
async function presentar(tk) {
    var e = E();
    ponerFase("presentacion");
    bloquear(true);
    ronda = null; pintarProgreso();
    var demo = window.ReglasMuseo.rondaDemo(cfg);
    e.prepararRonda(demo);
    mostrarCartel(txt().titulo, "", 2600);
    await Promise.all([caminarA("zoe", LUGAR.presenta.zoe, 1900, MIRA.izq), caminarA("zeus", LUGAR.presenta.zeus, 2100, MIRA.der)]);
    if (!sigue(tk)) return;
    gestoPj("zoe", "saluda");
    await decir(txt().presentacion, "zoe", 9000);
    if (!sigue(tk)) return;
    gestoPj("zeus", "senala");
    await decir(txt().presentaZeus, "zeus", 9000);
}

// ------------------------------------------------------------------ demo automática

function apiDemo(tk) {
    var e = E(), dem = window.ReglasMuseo.rondaDemo(cfg);
    var sc = function () { return e.probar.escena(); };
    var piezaDe = function (uid) { var s = sc(); return s && s.piezas[uid] && s.piezas[uid].cont ? s.piezas[uid] : null; };
    return {
        textos: txt(),
        cancelado: function () { return !sigue(tk); },
        preparar: function () { e.prepararRonda(dem); },
        decir: function (t, q) { return decir(t, q || "zoe", 7000); },
        mostrarObras: function () { return e.mostrarObras(dem, dem.observacionMs); },
        ocultar: function () { return e.ocultar(dem.oculta); },
        iniciarCinta: function () { e.iniciarCinta(dem); e.hud(1); },
        pieza: function (tipo) {
            if (tipo === "intruso") { var q = dem.piezas.filter(function (p) { return p.intruso; })[0]; return q ? q.uid : null; }
            var c = dem.piezas.filter(function (p) { return !p.intruso && piezaDe(p.uid) && piezaDe(p.uid).cont.x > 100 && piezaDe(p.uid).cont.x < 1450; });
            c.sort(function (x, y) { return Math.abs(piezaDe(x.uid).cont.x - 1000) - Math.abs(piezaDe(y.uid).cont.x - 1000); });
            return c.length ? c[0].uid : null;
        },
        xPieza: function (uid) { var p = piezaDe(uid); return p ? p.cont.x : null; },
        puntoPieza: function (uid) { return e.puntoDe("pieza:" + uid); },
        puntoPinza: function () { return e.puntoDe("pinza"); },
        xPinza: function () { return sc().cx; },
        apuntar: function (x) { sc().bloqueaX = false; sc().objX = x; },
        bajar: function () { return e.demoBajar(); },
        acierto: async function (uid) { if (snd()) snd().acierto(); e.hudLleno(0, dem.piezas[uid].id); decir(frase(txt().acierto, dem.piezas[uid].id), "zoe", 5000, false, "acierto"); await e.acierto(uid); },
        error: function (uid) { return e.error(uid); },
        terminar: async function () {
            e.entrada(false); e.alentar(false);
            e.demoDetener();
            await e.despejar();
            e.limpiarRonda();
            await esperarVoz(9000);
        }
    };
}

async function correrDemo(tk) {
    var e = E();
    ponerFase("demo");
    bloquear(true);
    e.entrada(false);
    var omitida = false;
    try {
        omitida = await (window.PedniaOmitirDemo ? PedniaOmitirDemo.correr(window.DemoMuseo.correr, apiDemo(tk)) : window.DemoMuseo.correr(apiDemo(tk)));
    } catch (err) {
        console.warn("[Museo] demo", err);
    }
    if (!sigue(tk)) return;
    if (!omitida) {
        await apiDemo(tk).terminar();
        gestoPj("zoe", "celebra");
        await decir(txt().demoFin, "zoe", 6000);
    } else await pausa(600);
}

// ------------------------------------------------------------------ rondas

async function jugarRondas(tk, desde) {
    await montarPres();
    mostrarPres(true); reaccion("Saludar", 2600);
    for (var i = desde; i < partida.rondas.length; i++) {
        rondaI = i; ronda = partida.rondas[i];
        pintarProgreso();
        var ultima = i === partida.rondas.length - 1;
        await mostrarCartel(frase(txt().rondaTitulo, null, { n: ronda.n }), frase(txt().rondaSub, null, { o: ronda.obras.length, i: ronda.intrusos.length }), 1900);
        if (!sigue(tk)) return;
        var ok = await jugarRonda(tk);
        if (!ok || !sigue(tk)) return;
        if (!ultima) { await cerrarRonda(tk); if (!sigue(tk)) return; }
    }
    await escenaFinal(tk);
}

/** Una ronda: memoriza → oculta → inspección (resuelve true cuando se sacaron todos los intrusos). */
async function jugarRonda(tk) {
    var e = E(), r = ronda, T = txt();
    encontrados = 0; erroresSeg = 0; asomadaUsada = false; ultimoError = 0; ultimoAyuda = 0;
    ponerFase("memoria");
    bloquear(true);
    e.entrada(false);
    e.prepararRonda(r);
    var voz = decirYa(frase(T.memoriza, null, { s: r.segundos, n: r.obras.length }), "zoe");
    await Promise.all([e.mostrarObras(r, r.observacionMs), Promise.race([voz, pausa(9000)])]);
    if (!sigue(tk)) return false;
    ponerFase("ocultar");
    await e.ocultar(r.oculta);
    if (!sigue(tk)) return false;
    e.iniciarCinta(r);
    e.hud(r.intrusos.length);
    ponerFase("elegir");
    bloquear(false);
    e.entrada(true);
    preguntaActual = { texto: r.n === 1 ? T.pregunta : elegirUno(T.preguntaCorta), quien: "zeus" };
    gestoPj("zeus", "duda");
    decirYa(preguntaActual.texto, "zeus", true);
    return new Promise(function (res) { esperarRonda = function () { res(sigue(tk)); }; });
}

/** La pinza cerró sobre una pieza: reglas.js decide por identificador. */
function alCapturar(d) {
    var e = E();
    if (!e || !d) return;
    if (!jugando || fase !== "elegir" || !ronda) { e.error(d.uid); return; }
    var res = window.ReglasMuseo.validar(ronda, d.id), T = txt(), V = ajustes().voces || {};
    if (res === "intruso") {
        encontrados++; erroresSeg = 0;
        e.alentar(false);
        e.pendientes().forEach(function (p) { e.brillarPieza(p.uid, false); });
        var total = ronda.intrusos.length, ultimo = encontrados >= total;
        if (ultimo) { ponerFase("rondaLista"); e.entrada(false); bloquear(true); }
        e.hudLleno(encontrados - 1, d.id);
        celebrarPjs(); reaccion("Celebrar", 2200);
        // frase completa a la primera y cada cierto número; las demás, cortas y alternadas
        var completo = aciertosDichos++ % (Number(V.aciertoCompletoCada) || 3) === 0;
        var t = completo ? T.acierto : elegirUno(T.aciertoCorto);
        decirYa(frase(t, d.id), "zoe", false, "acierto");
        if (snd()) snd().acierto();
        e.acierto(d.uid).then(function () { if (ultimo && esperarRonda) { var r = esperarRonda; esperarRonda = null; r(); } });
        return;
    }
    // una obra que sí estaba: vibra, la pinza la suelta, la cinta sigue
    erroresSeg++;
    gestoPj("zeus", "duda"); reaccion("Decir_no", 1500);
    var ahora = Date.now();
    if (ahora - ultimoError > (Number(V.errorMinMs) || 6500) && !vozEnCurso && !enCola) {
        ultimoError = ahora;
        var lista = T.errorZeus || [];
        var q = (erroresTotales++ === 0) ? lista[0] : elegirUno(lista.slice(1));
        hablar(q, "zeus", true);
    }
    e.error(d.uid);
    if (erroresSeg >= (Number(ajustes().erroresParaAsomada) || 3) && !asomadaUsada) {
        asomadaUsada = true; erroresSeg = 0;
        var tk = turno;
        setTimeout(function () {
            if (!sigue(tk) || fase !== "elegir") return;
            decirYa(T.ayudaAsomada, "zoe", true);
            E().asomada(Number(ajustes().asomadaMs) || 1200);
        }, 1300);
    }
}
var erroresTotales = 0;

/** Ayuda tras unos segundos sin acierto: la cinta se alenta y un destello suave apunta a un intruso. */
function alAyuda(info) {
    var e = E();
    if (!e || !jugando || fase !== "elegir" || !ronda) return;
    e.alentar(true);
    var pend = e.pendientes().filter(function (p) { return ronda.intrusos.indexOf(p.id) >= 0; });
    if (pend.length) e.brillarPieza(pend[0].uid, true);
    var V = ajustes().voces || {}, ahora = Date.now();
    if (ahora - ultimoAyuda > (Number(V.ayudaMinMs) || 15000) && !vozEnCurso && !enCola) {
        ultimoAyuda = ahora;
        var l = txt().ayudaCinta || [];
        hablar(l[((info && info.n) || 1) % l.length] || l[0], "zoe", true);
    }
}

/** Entre rondas: la cinta frena, cartel «¡RONDA n LISTA!» con voz y la galería se despeja. */
async function cerrarRonda(tk) {
    var e = E(), T = txt();
    ponerFase("rondaLista");
    bloquear(true);
    e.entrada(false);
    celebrarPjs(); reaccion("Celebrar", 2000);
    await esperarVoz(9000);   // termina el «¡Muy bien!...» del ultimo intruso
    if (!sigue(tk)) return;
    var vl = decirYa(frase(T.rondaLista, null, { n: ronda.n }), "zoe", false, "acierto");
    var cart = mostrarCartel(frase(T.rondaListaTitulo, null, { n: ronda.n }), "", 2400);
    await Promise.all([e.celebrarRonda(), cart, vl]);
    if (!sigue(tk)) return;
    await e.despejar();
    e.limpiarRonda();
    if (!sigue(tk)) return;
    await pausa(300);
}

// ------------------------------------------------------------------ final: Galería de los Recuerdos

async function escenaFinal(tk) {
    if (finalizando) return;
    finalizando = true;
    mostrarPres(false);
    jugando = false;
    ponerFase("final");
    var e = E(), T = txt();
    bloquear(true);
    document.body.classList.add("en-cinematica");
    if (e) e.entrada(false);
    globo("");
    ocultarProgreso();
    if (e) { e.alentar(false); e.hudOcultar(); await Promise.race([e.galeria(ronda || partida.rondas[partida.rondas.length - 1]), pausa(4000)]); }
    if (!sigue(tk)) return;
    mostrarCartel(T.finalTitulo, T.finalSub, 4200, "arriba");
    await irA("final", 1400);
    if (!sigue(tk)) return;
    celebrarPjs();
    await decir(T.finalZoe, "zoe", 6000);
    if (!sigue(tk)) return;
    if (e) e.insignia(cfg.insignia && cfg.insignia.nombre);
    gestoPj("zeus", "senala");
    await decir(T.finalZeus, "zeus", 6000);
    if (!sigue(tk)) return;
    gestoPj("zoe", "final"); gestoPj("zeus", "final");
    await pausa(1600);
    if (e) e.pararFuegos();
    victoria();
}
function ocultarProgreso() { var c = $("progreso"); if (c) c.hidden = true; }

function victoria() {
    var caja = $("final"), texto = $("texto_final");
    if (texto) texto.textContent = txt().victoria || "¡EXCELENTE!";
    globo("");
    ocultarCartel();
    if (caja) { caja.hidden = false; caja.style.display = "block"; }
    if (typeof window.iniciarSecuenciaVictoria === "function") window.iniciarSecuenciaVictoria();
    setTimeout(function () { decir(txt().otraVez, "zoe", 4000); }, 2600);
}

// ------------------------------------------------------------------ arranque de la página

document.addEventListener("DOMContentLoaded", function () {
    cfg = JSON.parse(leer("config.json?v=20261216a"));
    var crudo = leer("../../../intro.json");
    introCfg = crudo ? JSON.parse(crudo) : { personajes: [] };
    introCfg.conversacion = txt().conversacion || [];
    if (!cfg.accesibilidad) cfg.accesibilidad = {};
    partida = window.ReglasMuseo.crearPartida(cfg, Math.random, paramsPartida());
    dialogoIntro();
    if (window.TextoVoz && TextoVoz.iniciar) TextoVoz.iniciar(cfg, introCfg, { obtenerAudioFondo: function () { return audioFondo; }, volumenFondo: volMusica() });
    menus();
    aplicarAcc();
    ponerFase("nada");

    var Esc = window.EscenaMuseo;
    if (Esc) {
        Esc.al("captura", alCapturar);
        Esc.al("ayuda", alAyuda);
        escenaLista = Esc.montar($("escenario"), cfg, { sala: partida.sala }).then(function (ok) {
            if (!ok) console.warn("[Museo] la escena no se pudo montar");
            if (ok) Esc.ayudaAutomatica(acc().ayudaAutomatica !== false);
            return ok;
        });
    } else {
        console.warn("[Museo] falta escena.js (EscenaMuseo)");
        escenaLista = Promise.resolve(false);
    }
    requestAnimationFrame(colocarEnMundo);

    var on = function (id, fn) { var b = $(id); if (b) b.addEventListener("click", fn); };
    on("btn-empecemos", empecemos);
    on("btn-omitir-intro3d", omitirIntro);
    on("btn-continuar-intro3d", function (ev) { ev.preventDefault(); trasIntro(); });
    window.addEventListener("victory-continue", trasIntro);
    window.addEventListener("resize", function () { if (E()) E().reacomodar(); });
    document.addEventListener("touchmove", function (ev) { if (!ev.target.closest(".panel-flotante")) ev.preventDefault(); }, { passive: false });
    window.addEventListener("pagehide", function () { if (snd()) snd().detenerTodo(); if (window.TextoVoz && TextoVoz.vaciar) TextoVoz.vaciar(); });
    window.__PEDNIA_PARAR_AUDIO__ = function () { callar(); if (snd()) snd().detenerTodo(); musica(false); };
    document.addEventListener("visibilitychange", function () {
        var e = E();
        if (document.visibilityState !== "visible") { if (e) e.pausar(true); return; }
        if (e) e.pausar(false);
        if (!audioListo) return;
        if (snd()) snd().reanudar();
        if (window.VolumenPolimotor && VolumenPolimotor.refrescar) VolumenPolimotor.refrescar();
        musica(true);
    });

    // pruebas: empezar sin portada ni intro y ver el estado
    window.__museo = {
        estado: function () { var e = E(); return { fase: fase, ronda: ronda && ronda.n, jugando: jugando, encontrados: encontrados, partida: partida, escena: e && e.probar ? e.probar.info() : null }; },
        partida: function () { return partida; },
        empezar: async function () {
            await escenaLista;
            if (!E()) return false;
            finalizando = false;
            introHecha = true;
            document.body.classList.remove("esperando-inicio", "demo-lock", "en-cinematica");
            var pi = $("pantalla-inicio");
            if (pi) pi.hidden = true;
            cerrarIntro3d();
            arrancar();
            return true;
        },
        final: function () { return escenaFinal(++turno); }
    };
});
