/**
 * La Desaparición de la Campana — Multisensorial, Qué cambió, 3-4 años: «El fotógrafo mágico».
 *
 * Cada ronda: MEMORIA (los objetos flotan sobre sus podios y se dispara la foto 1, «Antes») → DESTELLO (flash, lluvia de estrellas o humo de
 * colores) → DESAPARICIÓN (uno o dos objetos hacen «puf» y dejan un hueco con «?») → REVISIÓN (el niño apunta el visor de la cámara al hueco y
 * dispara la foto 2: la foto se revela y el objeto vuelve). 4 rondas de 3, 3, 4 y 5 objetos (1, 1, 1 y 2 desapariciones), sorteadas en cada
 * partida por ReglasFotografo (reglas.js): objetos, sitios, cuál desaparece, estudio, destello, lado de la luz y vaivén.
 *
 * Aquí no se dibuja (EscenaFotografo, escena.js) ni se decide (ReglasFotografo): se enlazan voces, Zoe y Zeus 3D (solo presentación y final),
 * el flujo, los carteles y el cierre. Pruebas por URL: ?semilla=7&sala=0|1|2&flash=flash|estrellas|humo&lado=izq|der&n=1..4&objetos=a,b,c
 * &final=1&sindemo=1 y window.__fotografo.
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
var fase = "nada";           // nada | presentacion | demo | memoria | destello | elegir | rondaLista | final
var partida = null, rondaI = 0, ronda = null;
var encontradas = [], fallos = 0, ayudaInfo = null;
var esperarRonda = null;
var preguntaActual = null;
var ultimoError = 0, ultimoAyuda = 0, aciertosDichos = 0, erroresTotales = 0;

function leer(ruta) {
    var x = new XMLHttpRequest();
    x.open("GET", ruta, false);
    x.send(null);
    return x.status >= 200 && x.status < 300 ? x.responseText : "";
}
function pausa(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function E() { return window.EscenaFotografo && window.EscenaFotografo.listo && window.EscenaFotografo.listo() ? window.EscenaFotografo : null; }
function txt() { return cfg.textos || {}; }
function acc() { return cfg.accesibilidad || {}; }
function ajustes() { return cfg.juego || {}; }
function sigue(tk) { return tk === turno; }
function $(id) { return document.getElementById(id); }
function snd() { return window.QueCambioFotoSonidos || null; }
function elegirUno(a) { return a[Math.floor(Math.random() * a.length)]; }
function params() { try { return new URLSearchParams(location.search); } catch (e) { return { get: function () { return null; } }; } }
/** Quién habla cada cosa (config.voces): «zoe» o «zeus». */
function voz(k) { var v = (cfg.voces || {})[k]; return v === "zeus" ? "zeus" : "zoe"; }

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
var LUGAR = { fuera: { zoe: -170, zeus: 1770 }, presenta: { zoe: 140, zeus: 1440 }, final: { zoe: 150, zeus: 1450 } };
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
    var g = window.PjFotografo && window.PjFotografo[quien];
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
    var g = window.PjFotografo && window.PjFotografo[quien];
    if (g) { g.mirar(x > x0 ? 1 : -1); g.caminar(true, Math.abs(x - x0) / (dur / 1000)); }
    var t0 = performance.now();
    return new Promise(function (resolve) {
        var hecho = false;
        var fin = function () {
            if (hecho) return;
            hecho = true;
            p.x = x;
            var gg = window.PjFotografo && window.PjFotografo[quien];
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
function globoCalla(texto) {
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
        globoCalla(texto);
    };
    if (acc().mostrarFeedBack === false || !window.TextoVoz || !TextoVoz.hablar) { setTimeout(limpiar, 2400); return pausa(Math.min(3200, 700 + plano(texto).length * 45)); }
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
/** Solo al salir, omitir o apagar las voces. */
function callar() {
    cola = Promise.resolve(); enCola = 0; vozBaja = false;
    vozEnCurso = null;
    if (window.TextoVoz) { if (TextoVoz.vaciar) TextoVoz.vaciar(); if (TextoVoz.detener) TextoVoz.detener(); }
    if (snd()) snd().agachar(false);
}
function frase(t, id, extra) { return window.ReglasFotografo.frase(cfg, t, id, extra); }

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
    var t = txt().eligeNivel;
    if (window.TextoVoz) TextoVoz.hablar(t, voz("demo"));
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
        VolumenPolimotor.iniciar({ sonidos: window.QueCambioFotoSonidos, fondoPorDefecto: acc().volumenFondo || 20, efectosPorDefecto: 85 });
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

/** Letras y demás ajustes del menú compartido (shared/menu-accesibilidad.js): el menú escribe en cfg.accesibilidad. */
function alCambiarAcc() {
    if (acc().mostrarFeedBack === false) callar();
    if (E()) E().ayudaAutomatica(acc().ayudaAutomatica !== false);
}

/** «Ayuda automática» es propia de este juego: se añade al final del panel estándar. */
function opcionAyuda() {
    var ops = $("menu-acc-ops");
    if (!ops || $("op-ayuda-auto")) return;
    var lab = document.createElement("label");
    lab.className = "menu-acc-op";
    lab.id = "op-ayuda-auto";
    var inp = document.createElement("input");
    inp.type = "checkbox";
    inp.checked = acc().ayudaAutomatica !== false;
    inp.addEventListener("change", function () { acc().ayudaAutomatica = inp.checked; alCambiarAcc(); });
    lab.appendChild(inp);
    lab.appendChild(document.createTextNode(" " + (txt().ayudaAutomaticaOpcion)));
    ops.insertBefore(lab, ops.firstChild);
}

function panel(id, abierto) {
    var p = $(id + "-panel"), b = $("btn-" + id);
    if (!p || !b) return;
    p.hidden = !abierto;
    b.setAttribute("aria-expanded", abierto ? "true" : "false");
}

function menus() {
    var on = function (id, fn) { var b = $(id); if (b) b.addEventListener("click", fn); };
    // el panel de accesibilidad lo abre y cierra shared/menu-accesibilidad.js; el de volumen lo llena comun/volumen.js
    on("btn-menu-vol", function () { panel("menu-vol", $("menu-vol-panel").hidden); if (window.PedniaMenuAcc) PedniaMenuAcc.cerrar(); });
    on("btn-cerrar-menu-vol", function () { panel("menu-vol", false); });
    on("btn-repetir", repetir);
    if (window.PedniaMenuAcc) { PedniaMenuAcc.iniciar(cfg, alCambiarAcc); opcionAyuda(); }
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
    var p = preguntaActual || { texto: txt().preguntaUno, quien: voz("pregunta") };
    gestoPj(p.quien, "senala");
    decirYa(p.texto, p.quien, true);
}

// ------------------------------------------------------------------ carteles, progreso y botón «¡Comenzar a jugar!»

var tokenCartel = 0;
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
    var mio = ++tokenCartel;
    return pausa(ms || 2000).then(function () { if (mio === tokenCartel) c.hidden = true; });
}
function ocultarCartel() { var c = $("cartel"); tokenCartel++; if (c) c.hidden = true; }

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
    $("progreso-etq").textContent = frase(txt().progreso, null, { n: ronda.n, t: total });
    var pts = $("progreso-pts");
    if (pts.children.length !== total) { pts.innerHTML = ""; for (var i = 0; i < total; i++) { var s = document.createElement("span"); s.className = "punto"; pts.appendChild(s); } }
    Array.prototype.forEach.call(pts.children, function (s, i) { s.classList.toggle("hecho", i < ronda.n - 1); s.classList.toggle("actual", i === ronda.n - 1); });
}

/** Sin Phaser/WebGL no hay estudio: mensaje claro y botón para volver, en vez de una pantalla vacía. */
function errorEscena() {
    var c = $("error-escena");
    if (!c || !c.hidden) return;
    var t = $("error-escena-texto");
    if (t) t.textContent = txt().errorEscena || "";
    c.hidden = false;
    cerrarIntro3d();
    var pi = $("pantalla-inicio");
    if (pi) pi.hidden = true;
    document.body.classList.remove("esperando-inicio", "intro3d-activa");
    callar();
}

// ------------------------------------------------------------------ arranque de la partida

function opcionesPartida() { return window.ReglasFotografo.leerOpciones(location.search); }

async function arrancar() {
    var tk = ++turno;
    await escenaLista;
    var e = E();
    if (!e) { console.warn("[Fotografo] la escena no está lista; no se puede arrancar"); errorEscena(); return; }
    if (!sigue(tk)) return;
    jugando = true;
    finalizando = false;
    if (!partida) partida = window.ReglasFotografo.crearPartida(cfg, null, opcionesPartida());
    PJ.zoe.x = LUGAR.fuera.zoe; PJ.zeus.x = LUGAR.fuera.zeus;
    e.ayudaAutomatica(acc().ayudaAutomatica !== false);
    var directo = params().get("sindemo") === "1" || partida.inicio > 0 || params().get("final") === "1";
    await e.encender();
    if (!sigue(tk)) return;
    if (params().get("final") === "1") {
        rondaI = partida.rondas.length - 1; ronda = partida.rondas[rondaI];
        e.prepararRonda(ronda);
        await e.mostrarObras(ronda, 300);
        await escenaFinal(tk);
        return;
    }
    if (!directo) {
        await presentar(tk);
        if (!sigue(tk)) return;
        if (acc().mostrarIntro !== false) { await correrDemo(tk); if (!sigue(tk)) return; }
        await salirPjs(tk);
        if (!sigue(tk)) return;
        e.limpiarRonda();
        ponerFase("nada");
        bloquear(false);
        var ok = await esperarBoton(tk, txt().botonComenzar);
        if (!sigue(tk) || !ok) return;
    }
    await jugarRondas(tk, partida.inicio);
}

/** Cartel con el título sobre el estudio vacío; Zoe y Zeus llegan caminando y presentan el juego. */
async function presentar(tk) {
    var e = E();
    ponerFase("presentacion");
    bloquear(true);
    ronda = null; pintarProgreso();
    e.prepararRonda(window.ReglasFotografo.rondaDemo(cfg));
    mostrarCartel(txt().titulo, "", 2600);
    await Promise.all([caminarA("zoe", LUGAR.presenta.zoe, 1900, MIRA.izq), caminarA("zeus", LUGAR.presenta.zeus, 2100, MIRA.der)]);
    if (!sigue(tk)) return;
    gestoPj("zoe", "saluda");
    await decir(txt().presentacion, voz("demo"), 9000);
    if (!sigue(tk)) return;
    gestoPj("zeus", "senala");
    await decir(txt().presentaZeus, voz("presentacion"), 9000);
}

// ------------------------------------------------------------------ demo automática

function apiDemo(tk) {
    var e = E(), R = window.ReglasFotografo, dem = R.rondaDemo(cfg);
    return {
        textos: txt(),
        voces: { demo: voz("demo"), demoPregunta: voz("demoPregunta") },
        cancelado: function () { return !sigue(tk); },
        preparar: function () { e.prepararRonda(dem); },
        decir: function (t, q) { return decir(t, q || "zoe", 7000); },
        mostrarObras: function () { return e.mostrarObras(dem, dem.observacionMs); },
        destello: function () { return e.destello(dem.destello, dem.destelloMs); },
        desaparecer: function () { return e.desaparecer(dem); },
        revision: function () { e.revision(true); e.entrada(false); },
        puntoVisor: function () { return e.puntoDe("visor"); },
        puntoHueco: function () { return dem.huecos[0] ? e.puntoDe("hueco:" + dem.huecos[0].id) : null; },
        moverVisor: function (x, y) { var m = e.aMundo(x, y); e.demoVisor(m.x, m.y); },
        disparar: async function () {
            var h = dem.huecos[0], res = R.validarDisparo(dem, { x: h.x, y: h.y }, null, []);
            e.demoSoltar();
            if (snd()) snd().acierto();
            decir(frase(txt().acierto, h.id), voz("acierto"), 5000);
            await e.resultadoFoto(res, { x: h.x, y: h.y });
        },
        terminar: async function () {
            e.entrada(false);
            e.revision(false);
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
        omitida = await (window.PedniaOmitirDemo ? PedniaOmitirDemo.correr(window.DemoFotografo.correr, apiDemo(tk)) : window.DemoFotografo.correr(apiDemo(tk)));
    } catch (err) {
        console.warn("[Fotografo] demo", err);
    }
    if (!sigue(tk)) return;
    if (!omitida) {
        await apiDemo(tk).terminar();
        gestoPj("zoe", "celebra");
        await decir(txt().demoFin, voz("demo"), 6000);
    } else await pausa(600);
}

// ------------------------------------------------------------------ rondas

async function jugarRondas(tk, desde) {
    for (var i = desde; i < partida.rondas.length; i++) {
        rondaI = i; ronda = partida.rondas[i];
        pintarProgreso();
        var ultima = i === partida.rondas.length - 1;
        await mostrarCartel(frase(txt().rondaTitulo, null, { n: ronda.n }), frase(txt().rondaSub, null, { o: ronda.objetos.length, i: ronda.desaparecidos.length }), 1900);
        if (!sigue(tk)) return;
        var ok = await jugarRonda(tk);
        if (!ok || !sigue(tk)) return;
        if (!ultima) { await cerrarRonda(tk); if (!sigue(tk)) return; }
    }
    await escenaFinal(tk);
}

/** Pregunta de la revisión: larga en la ronda 1 y cuando hay varios huecos; corta y variada en las demás. */
function textoPregunta(r) {
    var T = txt(), c = r.desaparecidos.length;
    if (c > 1) return frase(T.preguntaVarias, null, { c: c });
    return r.n === 1 ? T.preguntaUno : elegirUno(T.preguntaCorta);
}

/** Qué se dice mientras se observa: la ronda con foto automática la guía; las demás piden la foto con un texto más corto cada vez. */
function vocesMemoria(r) {
    var T = txt(), n = r.objetos.length;
    if (r.fotoAuto) {
        return decir(T.fotoGuiada, voz("pregunta"), 9000).then(function () { return decir(frase(T.memorizaGuiada, null, { s: r.segundos, n: n }), voz("presentacion"), 9000); });
    }
    var t = r.n <= 2 ? frase(T.memoriza, null, { s: r.segundos, n: n }) : frase(elegirUno(T.memorizaCorto), null, { n: n });
    return decir(t, voz("presentacion"), 9000).then(function () {
        if (fase === "memoria" && E() && !E().fotoLista()) return decir(T.fotoLibre, voz("pregunta"), 6000);
    });
}

/** Una ronda: memoria → destello → desaparición → revisión (resuelve true cuando todos los huecos fueron fotografiados). */
async function jugarRonda(tk) {
    var e = E(), r = ronda, T = txt();
    encontradas = []; fallos = 0; ultimoError = 0; ultimoAyuda = 0; ayudaInfo = null;
    ponerFase("memoria");
    bloquear(false);
    e.entrada(false);
    e.prepararRonda(r);
    var v = vocesMemoria(r);
    await Promise.all([e.mostrarObras(r, r.observacionMs), Promise.race([v, pausa(9000)])]);
    if (!sigue(tk)) return false;
    ponerFase("destello");
    bloquear(true);
    decir(elegirUno(T.destelloAviso), voz("presentacion"), 6000, true);
    await e.destello(r.destello, r.destelloMs);
    if (!sigue(tk)) return false;
    await e.desaparecer(r);
    if (!sigue(tk)) return false;
    e.revision(true);
    ponerFase("elegir");
    bloquear(false);
    e.entrada(true);
    preguntaActual = { texto: textoPregunta(r), quien: voz("pregunta") };
    gestoPj(preguntaActual.quien, "duda");
    decirYa(preguntaActual.texto, preguntaActual.quien, true);
    return new Promise(function (res) { esperarRonda = function () { res(sigue(tk)); }; });
}

function faltanHuecos() { return Math.max(0, ronda.desaparecidos.length - encontradas.length); }

/** El niño disparó: el escenario avisa y reglas.js decide por coordenadas. */
function alDisparo(d) {
    var e = E();
    if (!e || !d || !ronda) return;
    var R = window.ReglasFotografo, T = txt(), V = ajustes().voces || {};
    if (d.fase === "foto1") {
        var r1 = R.validarFotoEscena(ronda, d);
        e.foto1Resultado(r1);
        var ahora1 = Date.now();
        if (r1.resultado !== "acierto" && ahora1 - ultimoError > (Number(V.errorMinMs) || 6500) && !vozEnCurso && !enCola) { ultimoError = ahora1; hablar(T.fotoLibre, voz("pregunta"), true); }
        return;
    }
    if (!jugando || fase !== "elegir") { e.resultadoFoto({ resultado: "fallo", penaliza: false }, d); return; }
    var radio = ronda.radioHueco * ((ayudaInfo && ayudaInfo.factorRadio) || 1);
    var res = R.validarDisparo(ronda, d, radio, encontradas);
    if (res.resultado === "acierto") {
        encontradas.push(res.id);
        fallos = 0; ayudaInfo = null;
        var ultimo = res.completa;
        if (ultimo) { ponerFase("rondaLista"); e.entrada(false); bloquear(true); }
        celebrarPjs();
        var t;
        if (ultimo) t = elegirUno(T.aciertoCompleto || [T.acierto]);
        else if (aciertosDichos++ % (Number(V.aciertoCompletoCada) || 3) === 0) t = T.acierto;
        else if (Math.random() < 0.45 && T.faltan) { var f = faltanHuecos(); t = frase(elegirUno(T.faltan), null, { f: f === 1 ? T.faltaUna : frase(T.faltanVarias, null, { f: f }) }); }
        else t = elegirUno(T.aciertoCorto);
        decirYa(frase(t, res.id), voz("acierto"), false, "acierto");
        if (snd()) snd().acierto();
        e.ayuda({ nivel: 0, brillar: [], factorRadio: 1, imantar: false, senalar: null });
        e.resultadoFoto(res, d).then(function () { if (ultimo && esperarRonda) { var rr = esperarRonda; esperarRonda = null; rr(); } });
        return;
    }
    // casi (sin penalizar) o foto borrosa (se puede repetir): la cámara sigue disponible, sin castigo
    if (res.penaliza) fallos++;
    gestoPj("zoe", "duda");
    var ahora = Date.now();
    if (ahora - ultimoError > (Number(V.errorMinMs) || 6500) && !vozEnCurso && !enCola) {
        ultimoError = ahora;
        var lista = res.resultado === "casi" ? T.errorCasi : T.errorBorrosa;
        if (res.motivo !== "ya-encontrado" && lista && lista.length) hablar(erroresTotales++ === 0 && res.resultado !== "casi" ? lista[0] : elegirUno(lista), voz("error"), true);
    }
    e.resultadoFoto(res, d);
    ayudar(0, 0);
}

/** Ayuda escalonada (reglas.js): brillo en el hueco, visor más grande, visor imantado y flecha. */
function ayudar(inactivo, n) {
    var e = E();
    if (!e || !jugando || fase !== "elegir" || !ronda) return;
    var por = Number(ajustes().erroresParaPista) || 2;
    var info = window.ReglasFotografo.ayuda(cfg, ronda, fallos + Math.max(0, (n || 1) - 1) * (inactivo ? por : 0), inactivo ? Number(ajustes().ayudaMs) || 11000 : 0, encontradas);
    if (info.nivel < 1) return;
    ayudaInfo = info;
    e.ayuda(info);
    var V = ajustes().voces || {}, ahora = Date.now();
    if (ahora - ultimoAyuda > (Number(V.ayudaMinMs) || 15000) && !vozEnCurso && !enCola) {
        ultimoAyuda = ahora;
        var T = txt();
        hablar(info.nivel >= 3 && T.ayudaIman ? T.ayudaIman : T.ayudaBrillo, voz("ayuda"), true);
    }
}
function alAyuda(info) { ayudar(true, (info && info.n) || 1); }

/** Entre rondas: el estudio celebra, cartel «¡RONDA n LISTA!» con voz y se despeja. */
async function cerrarRonda(tk) {
    var e = E(), T = txt();
    ponerFase("rondaLista");
    bloquear(true);
    e.entrada(false);
    celebrarPjs();
    await esperarVoz(9000);   // termina el «¡Muy bien!...» del último acierto
    if (!sigue(tk)) return;
    var vl = decirYa(frase(T.rondaLista, null, { n: ronda.n }), voz("cierre"));
    var cart = mostrarCartel(frase(T.rondaListaTitulo, null, { n: ronda.n }), "", 2400);
    await Promise.all([e.celebrarRonda(), cart, vl]);
    if (!sigue(tk)) return;
    await e.despejar();
    e.limpiarRonda();
    if (!sigue(tk)) return;
    await pausa(300);
}

// ------------------------------------------------------------------ final: Álbum Mágico de Fotos

async function escenaFinal(tk) {
    if (finalizando) return;
    finalizando = true;
    jugando = false;
    ponerFase("final");
    var e = E(), T = txt();
    bloquear(true);
    document.body.classList.add("en-cinematica");
    if (e) e.entrada(false);
    globo("");
    ocultarProgreso();
    if (e) await Promise.race([e.galeria(), pausa(6000)]);
    if (!sigue(tk)) return;
    mostrarCartel(T.finalTitulo, T.finalSub, 4200, "arriba");
    await irA("final", 1400);
    if (!sigue(tk)) return;
    celebrarPjs();
    await decir(T.finalZoe, voz("cierre"), 6000);
    if (!sigue(tk)) return;
    if (e) e.insignia(cfg.insignia && cfg.insignia.nombre);
    gestoPj("zeus", "senala");
    await decir(T.finalZeus, voz("insignia"), 6000);
    if (!sigue(tk)) return;
    gestoPj("zoe", "final"); gestoPj("zeus", "final");
    await pausa(1600);
    if (e) e.pararFuegos();
    victoria();
}
function ocultarProgreso() { var c = $("progreso"); if (c) c.hidden = true; }

function victoria() {
    var caja = $("final"), texto = $("texto_final");
    if (texto) texto.textContent = txt().victoria;
    globo("");
    ocultarCartel();
    if (caja) { caja.hidden = false; caja.style.display = "block"; }
    if (typeof window.iniciarSecuenciaVictoria === "function") window.iniciarSecuenciaVictoria();
    setTimeout(function () { decir(txt().otraVez, voz("cierre"), 4000); }, 2600);
}

// ------------------------------------------------------------------ arranque de la página

document.addEventListener("DOMContentLoaded", function () {
    cfg = JSON.parse(leer("config.json?v=20261218a"));
    var crudo = leer("../../../intro.json");
    introCfg = crudo ? JSON.parse(crudo) : { personajes: [] };
    introCfg.conversacion = txt().conversacion || [];
    if (!cfg.accesibilidad) cfg.accesibilidad = {};
    partida = window.ReglasFotografo.crearPartida(cfg, null, opcionesPartida());
    dialogoIntro();
    if (window.TextoVoz && TextoVoz.iniciar) TextoVoz.iniciar(cfg, introCfg, { obtenerAudioFondo: function () { return audioFondo; }, volumenFondo: volMusica() });
    menus();
    ponerFase("nada");

    var Esc = window.EscenaFotografo;
    if (Esc) {
        Esc.al("disparo", alDisparo);
        Esc.al("ayuda", alAyuda);
        escenaLista = Esc.montar($("escenario"), cfg).then(function (ok) {
            if (!ok) { console.warn("[Fotografo] la escena no se pudo montar"); errorEscena(); }
            if (ok) Esc.ayudaAutomatica(acc().ayudaAutomatica !== false);
            return ok;
        }).catch(function (err) { console.warn("[Fotografo] error al montar la escena", err); errorEscena(); return false; });
    } else {
        console.warn("[Fotografo] falta escena.js (EscenaFotografo)");
        escenaLista = Promise.resolve(false);
        errorEscena();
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
    window.__fotografo = {
        estado: function () { var e = E(); return { fase: fase, ronda: ronda && ronda.n, jugando: jugando, encontradas: encontradas.slice(), fallos: fallos, ayuda: ayudaInfo, partida: partida, escena: e && e.probar ? e.probar.info() : null }; },
        partida: function () { return partida; },
        ronda: function () { return ronda; },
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
