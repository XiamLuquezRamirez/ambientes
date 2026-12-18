/**
 * ¿Cuál Objeto se Escondió y Falta? — Multisensorial, Observa y recuerda: «El gran escondite».
 *
 * Cada ronda: OBSERVA (los objetos «respiran» en un estante y corre una barra) → SE CUBRE (cortina, humo o niebla; uno o dos objetos se escapan a
 * esconderse y aparecen los escondites del escenario) → BUSCA (el niño abre escondites; lo que sale, si faltaba, se lleva a su hueco con el «?»;
 * si no, vuelve a esconderse sin castigo). 4 rondas sorteadas en cada partida por ReglasEscondite.
 *
 * Aquí no se dibuja (EscenaEscondite, escena.js) ni se decide (ReglasEscondite): se enlazan voces, Zoe y Zeus 3D, el flujo, los carteles y el cierre.
 * Pruebas por URL: ?obras=a,b,c&faltantes=x&escenario=0|1|2&oculta=cortina|humo|niebla&disp=fila|arco|zigzag&semilla=7&n=1..4&final=1&sindemo=1&edad=3|5
 * y window.__escondite.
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
var fase = "nada";           // nada | presentacion | demo | memoria | ocultar | explorar | rondaLista | final
var partida = null, rondaI = 0, ronda = null, nivel = null, escenarioFijo = 0;
var encontrados = 0;
var esperarRonda = null;
var preguntaActual = null;
var ultimoError = 0, ultimoDelata = 0, aciertosDichos = 0, erroresRonda = 0, halladosRonda = [];

function leer(ruta) {
    var x = new XMLHttpRequest();
    x.open("GET", ruta, false);
    x.send(null);
    return x.status >= 200 && x.status < 300 ? x.responseText : "";
}
function pausa(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function E() { return window.EscenaEscondite && window.EscenaEscondite.listo && window.EscenaEscondite.listo() ? window.EscenaEscondite : null; }
function txt() { return cfg.textos || {}; }
function acc() { return cfg.accesibilidad || {}; }
function ajustes() { return cfg.juego || {}; }
function sigue(tk) { return tk === turno; }
function $(id) { return document.getElementById(id); }
function snd() { return window.SonidosEscondite || null; }
function elegirUno(a) { return a[Math.floor(Math.random() * a.length)]; }
function opcionesUrl() { try { return window.ReglasEscondite.leerOpciones(location.search); } catch (e) { return {}; } }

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
var LUGAR = { fuera: { zoe: -170, zeus: 1770 }, presenta: { zoe: 180, zeus: 1420 }, final: { zoe: 1130, zeus: 1380 } };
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
    var g = window.PjEscondite && window.PjEscondite[quien];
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
    var g = window.PjEscondite && window.PjEscondite[quien];
    if (g) { g.mirar(x > x0 ? 1 : -1); g.caminar(true, Math.abs(x - x0) / (dur / 1000)); }
    var t0 = performance.now();
    return new Promise(function (resolve) {
        var hecho = false;
        var fin = function () {
            if (hecho) return;
            hecho = true;
            p.x = x;
            var gg = window.PjEscondite && window.PjEscondite[quien];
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
    if (window.PedniaEdad) PedniaEdad.iniciarNivel({ niveles: cfg.niveles || [], elegirManual: elegirEdad, onElegido: function (n) { arrancar(n); } });
    else arrancar();
}

function elegirEdad() {
    var html = "";
    (cfg.niveles || []).forEach(function (n) {
        html += '<div class="col-12 text-center mb-2"><button type="button" class="btn btn-success btn-eleccion" onclick="confirmarEdad(\'' + n.id + '\')"><strong>' + n.edad + "</strong><br><small>" + n.titulo + "</small></button></div>";
    });
    var t = txt().eligeNivel || "Elige tu edad";
    if (window.TextoVoz) TextoVoz.hablar(t, "zoe");
    if (window.Swal) Swal.fire({ title: t, html: '<hr><div class="row justify-content-center">' + html + "</div><hr>", showConfirmButton: false, allowOutsideClick: false, allowEscapeKey: false, heightAuto: false, scrollbarPadding: false, width: 420 });
    else arrancar();
}
window.confirmarEdad = function (id) { if (window.Swal) Swal.close(); arrancar((cfg.niveles || []).filter(function (n) { return String(n.id) === String(id); })[0]); };

function empecemos() {
    var pantalla = $("pantalla-inicio");
    if (!pantalla || pantalla.hidden) return;
    if (window.TextoVoz && TextoVoz.desbloquear) TextoVoz.desbloquear();
    if (snd()) snd().desbloquear();
    audioListo = true;
    musica(true);
    if (!volumenIniciado && window.VolumenPolimotor && VolumenPolimotor.iniciar) {
        volumenIniciado = true;
        VolumenPolimotor.iniciar({ sonidos: window.SonidosEscondite, fondoPorDefecto: acc().volumenFondo || 20, efectosPorDefecto: 85 });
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
    var activo = f === "explorar";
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
        var alClick = function () { if (snd()) snd().ui(); cerrar(sigue(tk)); };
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

// ------------------------------------------------------------------ textos con el objeto

function nombreConArt(id) {
    var c = (cfg.catalogo || {})[id];
    if (!c) return "";
    var s = (c.art ? c.art + " " : "") + c.nombre;
    return s.charAt(0).toUpperCase() + s.slice(1);
}
function frase_(t, id, extra) {
    var e = extra || {}, s = String(t || "");
    s = s.replace(/\{Obj\}/g, id ? nombreConArt(id) : "");
    Object.keys(e).forEach(function (k) { s = s.replace(new RegExp("\\{" + k + "\\}", "g"), e[k]); });
    return s;
}
function frase(t, id, extra) { return frase_(t, id, extra); }

// ------------------------------------------------------------------ arranque de la partida

function nuevaPartida(nivelId, o) {
    var op = {}, k;
    for (k in o) op[k] = o[k];
    op.escenario = escenarioFijo;
    return window.ReglasEscondite.crearPartida(cfg, op, nivelId);
}

async function arrancar(nivelObj) {
    var tk = ++turno;
    await escenaLista;
    var e = E();
    if (!e) { console.warn("[Escondite] la escena no está lista; no se puede arrancar"); return; }
    if (!sigue(tk)) return;
    var nv = nivelObj || (cfg.niveles || []).filter(function (n) { return String(n.id) === "5"; })[0] || (cfg.niveles || [])[0] || { id: "5" };
    nivel = nv;
    partida = nuevaPartida(String(nv.id), opcionesUrl());
    e.configurar(String(nv.id));
    jugando = true;
    finalizando = false;
    PJ.zoe.x = LUGAR.fuera.zoe; PJ.zeus.x = LUGAR.fuera.zeus;
    e.ayudaAutomatica(acc().ayudaAutomatica !== false);
    var op = opcionesUrl();
    var directo = op.sindemo || partida.inicio > 0 || op.final;
    await e.encender();
    if (!sigue(tk)) return;
    if (op.final) {
        partida.rondas.forEach(function (r) { r.faltantes.forEach(function (id) { e.probar.escena().historial.push(id); }); });
        rondaI = partida.rondas.length - 1; ronda = partida.rondas[rondaI]; await escenaFinal(tk); return;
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
        var ok = await esperarBoton(tk, txt().botonComenzar || "¡Comenzar a jugar!");
        if (!sigue(tk) || !ok) return;
    }
    await jugarRondas(tk, partida.inicio);
}

/** Cartel con el título sobre el cuarto vacío; Zoe y Zeus llegan caminando y presentan el juego. */
async function presentar(tk) {
    var e = E();
    ponerFase("presentacion");
    bloquear(true);
    ronda = null; pintarProgreso();
    var demo = window.ReglasEscondite.rondaDemo(cfg);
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
    var e = E(), dem = window.ReglasEscondite.rondaDemo(cfg);
    return {
        textos: txt(),
        cancelado: function () { return !sigue(tk); },
        preparar: function () { e.prepararRonda(dem); },
        decir: function (t, q) { return decir(t, q || "zoe", 7000); },
        mostrarObras: function () { return e.mostrarObras(dem, dem.observacionMs); },
        ocultar: function () { return e.ocultar(dem.oculta); },
        abrir: function (i) { return e.demoAbrir(i); },
        rechazar: function (i) { return e.demoRechazar(i); },
        llevar: function (i) { return e.demoLlevar(i); },
        punto: function (id) { return e.puntoDe(id); },
        indices: function () {
            var r = { senuelo: 0, faltante: 1 };
            dem.escondites.forEach(function (x, q) { if (x.rol === "faltante") r.faltante = q; });
            r.senuelo = dem.escondites.map(function (x) { return x.rol; }).indexOf("senuelo");
            return r;
        },
        terminar: async function () {
            e.entrada(false);
            await e.celebrarRonda(3);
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
        omitida = await (window.PedniaOmitirDemo ? PedniaOmitirDemo.correr(window.DemoEscondite.correr, apiDemo(tk)) : window.DemoEscondite.correr(apiDemo(tk)));
    } catch (err) {
        console.warn("[Escondite] demo", err);
    }
    if (!sigue(tk)) return;
    if (!omitida) {
        await apiDemo(tk).terminar();
        gestoPj("zoe", "celebra");
        await decir(txt().demoFin, "zoe", 6000);
    } else { e.entrada(false); e.limpiarRonda(); await pausa(600); }
}

// ------------------------------------------------------------------ rondas

async function jugarRondas(tk, desde) {
    await montarPres();
    mostrarPres(true); reaccion("Saludar", 2600);
    for (var i = desde; i < partida.rondas.length; i++) {
        rondaI = i; ronda = partida.rondas[i];
        pintarProgreso();
        var ultima = i === partida.rondas.length - 1;
        await mostrarCartel(frase(txt().rondaTitulo, null, { n: ronda.n }), frase(txt().rondaSub, null, { o: ronda.obras.length, f: ronda.faltantes.length }), 1900);
        if (!sigue(tk)) return;
        var ok = await jugarRonda(tk);
        if (!ok || !sigue(tk)) return;
        if (!ultima) { await cerrarRonda(tk); if (!sigue(tk)) return; }
    }
    await escenaFinal(tk);
}

/** Una ronda: observa → se cubre → busca (resuelve true cuando se devolvieron todos los objetos que faltaban). */
async function jugarRonda(tk) {
    var e = E(), r = ronda, T = txt();
    encontrados = 0; ultimoError = 0; ultimoDelata = 0; erroresRonda = 0; halladosRonda = [];
    ponerFase("memoria");
    bloquear(true);
    e.entrada(false);
    e.prepararRonda(r);
    var frases = r.n === 1 || !T.memorizaZeus ? [frase(T.memoriza, null, { s: Math.round(r.observacionMs / 1000), n: r.obras.length }), "zoe"] : [frase(elegirUno(T.memorizaZeus), null, { n: r.obras.length }), "zeus"];
    var voz = decirYa(frases[0], frases[1]);
    await Promise.all([e.mostrarObras(r, r.observacionMs), Promise.race([voz, pausa(9000)])]);
    if (!sigue(tk)) return false;
    ponerFase("ocultar");
    decirYa(T.tapa, "zeus", true);
    await e.ocultar(r.oculta);
    if (!sigue(tk)) return false;
    ponerFase("explorar");
    bloquear(false);
    e.entrada(true);
    preguntaActual = { texto: r.n === 1 ? (r.faltantes.length > 1 ? frase(T.preguntaDos, null, { f: r.faltantes.length }) : T.pregunta) : (r.faltantes.length > 1 ? frase(T.preguntaDos, null, { f: r.faltantes.length }) : elegirUno(T.preguntaCorta)), quien: "zoe" };
    gestoPj("zeus", "duda");
    decirYa(preguntaActual.texto, "zoe", true);
    return new Promise(function (res) { esperarRonda = function () { res(sigue(tk)); }; });
}

/** Nombres de los vecinos del hueco vacío (para «recuerda qué había junto a…»). */
function vecinosDe(r) {
    var q = r.faltHueco.filter(function (h, i) { return halladosRonda.indexOf(r.faltantes[i]) < 0; })[0];
    if (q === undefined) q = r.faltHueco[0];
    var nombres = [];
    [q - 1, q + 1].forEach(function (k) {
        var h = r.huecos[k];
        if (!h || r.faltantes.indexOf(h.id) >= 0) return;
        var c = (cfg.catalogo || {})[h.id];
        if (c) nombres.push((c.art ? c.art + " " : "") + c.nombre);
    });
    return nombres;
}

/** Se abrió un escondite: no se dice nada (el objeto habla por sí solo); la demo tiene su propio guion. */
function alAbre() {
    if (fase !== "explorar") return;
    reaccion("Pensar", 1200);
}

function alVacio() {
    if (fase !== "explorar") return;
    var ahora = Date.now();
    if (ahora - ultimoDelata > 4000 && !vozEnCurso && !enCola) { ultimoDelata = ahora; hablar(elegirUno(txt().vacio || []), "zeus", true); }
}

/** Lo que salió no estaba en el estante: sin castigo, solo Zeus con una pista suave que nombra a los vecinos del hueco. */
function alError() {
    if (fase !== "explorar" || !ronda) return;
    erroresRonda++;
    reaccion("Decir_no", 1500);
    var T = txt(), v = vecinosDe(ronda), t;
    if (erroresRonda % 3 === 1 && v.length) t = frase(v.length > 1 ? T.errorZeus[0] : T.errorZeusUno, null, { a: v[0], b: v[1] || "" });
    else t = elegirUno(T.errorZeus.slice(1));
    decirYa(t, "zeus", true);
}

/** Un objeto volvió a su hueco: voz, ánimo y, si fueron todos, fin de la ronda. */
function alAcierto(d) {
    var e = E(), T = txt();
    if (!e || !d) return;
    if (fase === "demo") { decir(frase(T.aciertoCorto[0], d.id), "zoe", 5000, false, "acierto"); return; }
    if (fase !== "explorar" || !ronda) return;
    encontrados++; halladosRonda.push(d.id);
    var ultimo = d.quedan === 0;
    if (ultimo) { ponerFase("rondaLista"); e.entrada(false); bloquear(true); }
    celebrarPjs(); reaccion("Celebrar", 2200);
    var completo = aciertosDichos++ % 3 === 0;
    decirYa(frase(completo ? T.acierto : elegirUno(T.aciertoCorto), d.id), "zoe", false, "acierto");
    if (ultimo && esperarRonda) { var r = esperarRonda; esperarRonda = null; setTimeout(r, 700); }
}

/** Ayuda: el escondite tiembla (lo hace la escena); aquí solo la voz, tranquila. */
function alAyuda(info) {
    if (fase !== "explorar" || !ronda) return;
    var l = (info && info.motivo === "errores") ? txt().ayudaPista : txt().ayudaInactividad;
    if (!vozEnCurso && !enCola && l && l.length) hablar(l[((info && info.n) || 1) % l.length], "zoe", true);
}

/** Entre rondas: vuelve la luz, cartel «¡RONDA n LISTA!» con voz y el cuarto se despeja. */
async function cerrarRonda(tk) {
    var e = E(), T = txt();
    ponerFase("rondaLista");
    bloquear(true);
    e.entrada(false);
    reaccion("Celebrar", 2000);
    await esperarVoz(9000);   // termina el «¡Excelente!» del último objeto
    if (!sigue(tk)) return;
    var vl = decirYa(frase(T.rondaLista, null, { n: ronda.n }), "zoe", false, "acierto");
    var cart = mostrarCartel(frase(T.rondaListaTitulo, null, { n: ronda.n }), "", 2600);
    await Promise.all([e.celebrarRonda(window.ReglasEscondite.estrellas(erroresRonda)), cart, vl]);
    if (!sigue(tk)) return;
    await e.despejar();
    e.limpiarRonda();
    if (!sigue(tk)) return;
    await pausa(300);
}

// ------------------------------------------------------------------ final: galería de los atrapados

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
    if (e) await Promise.race([e.galeria(), pausa(5000)]);
    if (!sigue(tk)) return;
    mostrarCartel(T.finalTitulo, T.finalSub, 4200, "arriba");
    await irA("final", 1400);
    if (!sigue(tk)) return;
    celebrarPjs();
    await decir(T.finalZoe, "zoe", 6000);
    if (!sigue(tk)) return;
    if (e) e.insignia(nivel ? String(nivel.id) : "5", (nivel && nivel.insignia && nivel.insignia.nombre) || (cfg.insignia && cfg.insignia.nombre));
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
    cfg = JSON.parse(leer("config.json?v=20261218c"));
    var crudo = leer("../../../intro.json");
    introCfg = crudo ? JSON.parse(crudo) : { personajes: [] };
    introCfg.conversacion = txt().conversacion || [];
    if (!cfg.accesibilidad) cfg.accesibilidad = {};
    // El escenario se sortea una sola vez por partida (antes de elegir la edad) y se conserva.
    var previa = window.ReglasEscondite.crearPartida(cfg, opcionesUrl(), "5");
    escenarioFijo = previa.escenario;
    dialogoIntro();
    if (window.TextoVoz && TextoVoz.iniciar) TextoVoz.iniciar(cfg, introCfg, { obtenerAudioFondo: function () { return audioFondo; }, volumenFondo: volMusica() });
    menus();
    aplicarAcc();
    ponerFase("nada");

    var Esc = window.EscenaEscondite;
    if (Esc) {
        Esc.al("abre", alAbre);
        Esc.al("vacio", alVacio);
        Esc.al("error", alError);
        Esc.al("acierto", alAcierto);
        Esc.al("ayuda", alAyuda);
        escenaLista = Esc.montar($("escenario"), cfg, { escenario: escenarioFijo, nivel: "5" }).then(function (ok) {
            if (!ok) console.warn("[Escondite] la escena no se pudo montar");
            if (ok) Esc.ayudaAutomatica(acc().ayudaAutomatica !== false);
            return ok;
        });
    } else {
        console.warn("[Escondite] falta escena.js (EscenaEscondite)");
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
    window.__escondite = {
        estado: function () { var e = E(); return { fase: fase, ronda: ronda && ronda.n, jugando: jugando, encontrados: encontrados, nivel: nivel && nivel.id, escena: e && e.probar ? e.probar.info() : null }; },
        partida: function () { return partida; },
        empezar: async function (nivelId) {
            await escenaLista;
            if (!E()) return false;
            finalizando = false;
            introHecha = true;
            document.body.classList.remove("esperando-inicio", "demo-lock", "en-cinematica");
            var pi = $("pantalla-inicio");
            if (pi) pi.hidden = true;
            cerrarIntro3d();
            var nv = (cfg.niveles || []).filter(function (n) { return String(n.id) === String(nivelId || "5"); })[0];
            arrancar(nv);
            return true;
        },
        final: function () { return escenaFinal(++turno); }
    };
});
