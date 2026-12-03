/**
 * ¡Prueba de Baches en el Módulo Rugoso! (Multisensorial, Clasifica por textura). Cuatro actividades con mecánicas
 * propias (escena.js, EscenaRugoso): portada → intro 3D → edad → el Módulo Rugoso se enciende mientras Zoe y Zeus
 * entran → demo (la mano lleva una pluma al módulo: flota, no enseña la respuesta) → salen → «¡Comenzar a jugar!»
 *   1 modulo    arrastrar lo rugoso al Módulo Rugoso; lo liso rebota (textos del enunciado).
 *   2 detector  pasar la lupa por un objeto y tocar la Insignia Piedrita (rugoso) o Gota (liso).
 *   3 montana   Pipo prueba cada tramo; tocar la Señal Escalón (rugoso) o Brillo (liso).
 *   4 taller    tres martillazos a la pieza y bajar la palanca rugosa o lisa para reparar la Rodadora.
 * Cada actividad sortea sus 4 elementos al empezar. Letrero, barrido de luz, quien da la instrucción se asoma y la dice;
 * en las actividades 2 a 4 la mano enseña el gesto con un pompón. Al completar, la escena celebra sola y pasa a la
 * siguiente. Al final: confeti, diploma y la cortinilla compartida.
 *
 * Aquí no se decide (ReglasRugoso) ni se dibuja (EscenaRugoso): se enlazan voces, Zoe y Zeus en 3D, el progreso,
 * los letreros y el cierre.
 */"use strict";

var cfg = null;
var introCfg = null;
var turno = 0;
var jugando = false;
var vozEnCurso = null;
var vozLibre = 0;
var audioFondo = null;
var audioListo = false;
var volumenIniciado = false;
var escenaLista = null;
var finalizando = false;
var cerrandoReto = false;

function leer(ruta) {
    var x = new XMLHttpRequest();
    x.open("GET", ruta, false);
    x.send(null);
    return x.status >= 200 && x.status < 300 ? x.responseText : "";
}
function pausa(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function E() { return window.EscenaRugoso && window.EscenaRugoso.listo() ? window.EscenaRugoso : null; }
function txt() { return cfg.textos || {}; }
function acc() { return cfg.accesibilidad || {}; }
function ajustes() { return cfg.juego || {}; }
function retos() { return cfg.retos || []; }
function nivelN() { var n = E() ? E().nivel() : null; return n ? n.nivel : 0; }
function retoActual() { return retos()[nivelN()] || retos()[0] || {}; }
function sigue(tk) { return tk === turno; }
function $(id) { return document.getElementById(id); }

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

// ------------------------------------------------------------------ elementos sobre el mundo (progreso, personajes, globo)

var EN_MUNDO = { regla: { x: 12, y: 10 } };

/*
 * Zoe y Zeus (personajes-3d.js). x = centro de los pies en el mundo (1280 × 720); SUELO_PJ = suelo.
 * Zoe entra por la izquierda (lado suave de la sala) y Zeus por la derecha (lado áspero); en la demo se quedan
 * delante de las estanterías y al terminar salen caminando por donde llegaron hasta desaparecer del todo.
 * En cada reto, quien da la instrucción se asoma por su lado, señala y vuelve a salir.
 */
var ALTO_PJ = 260, ANCHO_PJ = 160, SUELO_PJ = 716;
var LUGAR = {
    fuera: { zoe: -120, zeus: 1400 },
    demo: { zoe: 150, zeus: 1130 },
    asoma: { zoe: 104, zeus: 1176 }
};
var MIRA = { izq: 0.35, der: -0.35 };
var PJ = { zoe: { x: LUGAR.fuera.zoe, mira: MIRA.izq }, zeus: { x: LUGAR.fuera.zeus, mira: MIRA.der } };
var quienHabla = "zoe";

function colocarEnMundo() {
    var e = E();
    if (e) {
        var a = e.aPantalla(0, 0), b = e.aPantalla(1280, 720);
        var k = (b.x - a.x) / 1280;
        Object.keys(EN_MUNDO).forEach(function (id) {
            var el = $(id), p = EN_MUNDO[id];
            if (!el) return;
            var tr = "translate(" + Math.round(a.x + p.x * k) + "px," + Math.round(a.y + p.y * k) + "px) scale(" + k.toFixed(4) + ")";
            if (el.style.transform !== tr) el.style.transform = tr;
        });
        colocarPersonajes(a, k);
    }
    requestAnimationFrame(colocarEnMundo);
}

function pj3d(quien) {
    var g = window.PjCestas && window.PjCestas[quien];
    return g && g.listo && g.listo() ? g : null;
}

function colocarPersonajes(a, k) {
    ["zoe", "zeus"].forEach(function (n) {
        var el = $("pj-" + n), p = PJ[n];
        if (!el) return;
        var izq = Math.round(a.x + (p.x - ANCHO_PJ / 2) * k), arr = Math.round(a.y + (SUELO_PJ - ALTO_PJ) * k);
        var w = Math.round(ANCHO_PJ * k) + "px", h = Math.round(ALTO_PJ * k) + "px";
        if (el.style.width !== w || el.style.height !== h) { el.style.width = w; el.style.height = h; }
        var tr = "translate(" + izq + "px," + arr + "px)";
        if (el.style.transform !== tr) el.style.transform = tr;
        var vis = p.x > -70 && p.x < 1350 ? "visible" : "hidden";
        if (el.style.visibility !== vis) el.style.visibility = vis;
    });
    var caja = $("globo-caja");
    if (!caja) return;
    var x = PJ[quienHabla].x, ancho = 400;
    var enEscena = x > -60 && x < 1340;
    var izq = x < 640 ? x - 60 : x - ancho + 60;
    izq = Math.max(8, Math.min(1280 - ancho - 8, izq));
    var base = SUELO_PJ - ALTO_PJ + 20;
    // si quien habla no está en la sala, el globo queda a su lado de la pantalla, sin colita
    if (!enEscena) { izq = quienHabla === "zeus" ? 1280 - ancho - 8 : 8; base = 590; }
    var sinCola = !enEscena;
    if ($("globo") && $("globo").classList.contains("sin-cola") !== sinCola) $("globo").classList.toggle("sin-cola", sinCola);
    var tr = "translate(" + Math.round(a.x + izq * k) + "px," + Math.round(a.y + base * k) + "px) scale(" + k.toFixed(4) + ")";
    if (caja.style.transform !== tr) caja.style.transform = tr;
    var cola = Math.round(Math.max(30, Math.min(ancho - 30, x - izq))) + "px";
    var g = $("globo");
    if (g && g.style.getPropertyValue("--cola") !== cola) g.style.setProperty("--cola", cola);
}

/** Camina en el mundo hasta x (con respaldo por tiempo si la pestaña va lenta) y termina mirando a `mira`. */
function caminarA(quien, x, ms, mira) {
    var p = PJ[quien], x0 = p.x, dur = ms || 1600;
    if (mira != null) p.mira = mira;
    if (Math.abs(x - x0) < 2) { p.x = x; if (pj3d(quien)) pj3d(quien).mirar(p.mira); return Promise.resolve(); }
    var g = pj3d(quien);
    if (g) { g.mirar(x > x0 ? 1 : -1); g.caminar(true); }
    var t0 = performance.now();
    return new Promise(function (resolve) {
        var hecho = false;
        var fin = function () {
            if (hecho) return;
            hecho = true;
            p.x = x;
            var gg = pj3d(quien);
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

/** Zoe y Zeus van a un lugar de LUGAR, caminando a la vez (cada uno por su lado). */
function irA(lugar, ms) {
    var L = LUGAR[lugar];
    return Promise.all([
        caminarA("zoe", L.zoe, ms, MIRA.izq),
        caminarA("zeus", L.zeus, ms, MIRA.der)
    ]);
}
function ponerEn(lugar) {
    PJ.zoe.x = LUGAR[lugar].zoe; PJ.zeus.x = LUGAR[lugar].zeus;
    PJ.zoe.mira = MIRA.izq; PJ.zeus.mira = MIRA.der;
    ["zoe", "zeus"].forEach(function (n) { var g = pj3d(n); if (g) { g.caminar(false); g.mirar(PJ[n].mira); } });
}
function gestoPj(quien, nombre) { var g = pj3d(quien); if (g) g.gesto(nombre); }
function celebrarPjs() { gestoPj("zoe", "celebra"); gestoPj("zeus", "celebra"); }

// ------------------------------------------------------------------ voces (Zoe y Zeus)

function plano(t) { return window.TextoVoz && TextoVoz.textoPlano ? TextoVoz.textoPlano(t) : t; }

function globo(texto, quien) {
    var g = $("globo");
    if (!g) return;
    if (!texto) { g.hidden = true; return; }
    quienHabla = quien === "zeus" ? "zeus" : "zoe";
    $("globo-nombre").textContent = quien === "zeus" ? "Zeus" : "Zoe";
    $("globo-texto").textContent = plano(texto);
    g.classList.toggle("es-zeus", quien === "zeus");
    g.hidden = false;
}

/** Habla y muestra el globo; resuelve al terminar la voz (o enseguida si las voces están apagadas). */
function hablar(texto, quien) {
    quien = quien === "zeus" ? "zeus" : "zoe";
    if (!texto) return Promise.resolve();
    globo(texto, quien);
    var limpiar = function () {
        var g = pj3d(quien);
        if (g) g.hablar(false);
        if (window.SonidosCestas) SonidosCestas.agachar(false);
        setTimeout(function () { if ($("globo-texto").textContent === plano(texto)) globo(""); }, 1400);
    };
    if (cfg.mostrarFeedBack === false || !window.TextoVoz || !TextoVoz.hablar) { setTimeout(limpiar, 2600); return Promise.resolve(); }
    var g = pj3d(quien);
    if (g) g.hablar(true);
    if (window.SonidosCestas) SonidosCestas.agachar(true);
    var p = Promise.resolve(TextoVoz.hablar(texto, quien)).then(limpiar, limpiar);
    vozEnCurso = p;
    p.then(function () { if (vozEnCurso === p) vozEnCurso = null; });
    return p;
}
/** Espera la voz que suena (con tope) y habla, con tope por si el servidor de voz no responde. */
function decir(texto, quien, tope) {
    var tk = turno;
    var antes = vozEnCurso ? Promise.race([vozEnCurso, pausa(900)]) : Promise.resolve();
    return antes.then(function () {
        if (!sigue(tk)) return;
        vozEnCurso = null;
        return Promise.race([hablar(texto, quien), pausa(tope || 4500)]);
    });
}
/** Comentario de la partida: se omite si ya suena otra voz (nunca se encima ni se repite en ráfaga). */
function comentar(texto, quien) {
    var t = Date.now();
    if (!texto || vozEnCurso || t < vozLibre) return false;
    vozLibre = t + (Number(ajustes().vozPausaMs) || 2200);
    hablar(texto, quien);
    return true;
}
/** Frase importante (las del enunciado): corta lo que suene y habla ya. */
function decirYa(texto, quien) {
    callar();
    vozLibre = Date.now() + (Number(ajustes().vozPausaMs) || 2200);
    return hablar(texto, quien);
}
function callar() {
    vozEnCurso = null;
    if (window.TextoVoz) { if (TextoVoz.vaciar) TextoVoz.vaciar(); if (TextoVoz.detener) TextoVoz.detener(); }
    if (window.SonidosCestas) SonidosCestas.agachar(false);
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
    if (window.SonidosCestas) SonidosCestas.desbloquear();
    audioListo = true;
    musica(true);
    if (!volumenIniciado && window.VolumenPolimotor && VolumenPolimotor.iniciar) {
        volumenIniciado = true;
        VolumenPolimotor.iniciar({ sonidos: window.SonidosCestas, fondoPorDefecto: acc().volumenFondo || 20, efectosPorDefecto: 85 });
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

// ------------------------------------------------------------------ menús y accesibilidad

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
    var ops = $("menu-acc-ops");
    if (!ops) return;
    [
        { k: "mostrarFeedBack", l: "Voces y mensajes" },
        { k: "altoContraste", l: "Alto contraste" },
        { k: "mostrarIntro", l: "Mostrar demostración" },
        { k: "ayudaAutomatica", l: "Ayuda visual" }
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

// ------------------------------------------------------------------ progreso (engranajes) y letrero

function pintarRegla(nueva) {
    var e = E(), pr = e ? e.progreso() : { n: 0, total: 4 };
    var r = retoActual();
    var caja = $("regla-marcas");
    if (caja) {
        var ico = "fa-gear";
        if (caja.children.length !== pr.total || caja.dataset.ico !== ico) {
            caja.innerHTML = "";
            caja.dataset.ico = ico;
            for (var i = 0; i < pr.total; i++) { var s = document.createElement("i"); s.className = "fa-solid " + ico + " marca"; caja.appendChild(s); }
        }
        Array.prototype.forEach.call(caja.children, function (s, k) {
            s.classList.toggle("hecha", k < pr.n);
            s.classList.toggle("nueva", !!nueva && k === pr.n - 1);
        });
    }
    $("regla-etq").textContent = (r.etiqueta || "ACTIVIDAD") + " · " + pr.n + "/" + pr.total;
    if ($("regla-retos")) $("regla-retos").hidden = retos().length < 2;
    $("regla-nombre").textContent = r.nombre || "";
}

/** Cuatro gemas de progreso, una por actividad. */
function pintarRetos(hechos, nueva) {
    var caja = $("regla-retos");
    if (!caja) return;
    if (caja.children.length !== retos().length) {
        caja.innerHTML = "";
        for (var i = 0; i < retos().length; i++) { var t = document.createElement("i"); t.className = "fa-solid fa-gem reto-ico"; caja.appendChild(t); }
    }
    Array.prototype.forEach.call(caja.children, function (t, k) { t.classList.toggle("hecha", k < hechos); t.classList.toggle("nueva", !!nueva && k === hechos - 1); });
}

function letrero(r, ms) {
    var c = $("letrero");
    if (!c) return pausa(0);
    $("letrero-etq").textContent = r.etiqueta || "";
    $("letrero-titulo").textContent = r.nombre || "";
    $("letrero-sub").textContent = r.sub || "";
    c.style.setProperty("--color-reto", r.color || "#4dabf7");
    c.hidden = false;
    c.classList.remove("entra"); void c.offsetWidth; c.classList.add("entra");
    return pausa(ms || 2200).then(function () { c.hidden = true; });
}

// ------------------------------------------------------------------ demo y guías con la mano del tutorial

function conMano(e, tk, fn, tope) {
    var T = window.PedniaTutorial, mano = null, fin = false;
    var mover = function (x, y, fase) {
        if (fin || !sigue(tk) || !T) return;
        if (!mano || !mano.isConnected) { mano = T.crearMano(); mano.style.transition = "none"; }
        var p = e.aPantalla(x, y);
        T.faseMano(mano, fase === "presiona" ? "presionar" : "viajar");
        mano.style.transition = fase === "aparece" ? "none" : "transform 120ms ease-out";
        T.puntaManoEn(mano, p.x, p.y);
    };
    // al terminar (o al vencer el tope) la mano no vuelve a aparecer aunque la escena siga moviéndola
    var quitar = function () { fin = true; if (e && e.cancelarDemo) e.cancelarDemo(); if (T && T.quitarManos) T.quitarManos(); mano = null; };
    return Promise.race([fn(mover), pausa(tope || 12000)]).then(quitar, quitar);
}

/** Demo del módulo con su voz; se puede omitir con el botón común. Zoe y Zeus ya están a los lados de la sala. */
async function demoConVoz(tk) {
    var e = E(), t = txt();
    if (acc().mostrarIntro === false) { await decir(t.demoTexto, "zoe", 9000); return; }
    document.body.classList.add("demo-lock");
    gestoPj("zoe", "senala");
    var voz = decir(t.demoTexto, "zoe", 9000);
    var mano = conMano(e, tk, function (m) { return e.demo(m); }, 14000);
    var todo = Promise.all([mano, voz]);
    if (window.PedniaOmitirDemo) {
        var omitir = null, alOmitir = new Promise(function (r) { omitir = r; });
        await window.PedniaOmitirDemo.esperar(Promise.race([todo, alOmitir.then(function () { return mano; })]), function () { e.cancelarDemo(); callar(); omitir(); });
    } else await todo;
    if (vozEnCurso) await Promise.race([vozEnCurso, pausa(6000)]);
    document.body.classList.remove("demo-lock");
}

// ------------------------------------------------------------------ partida

async function arrancar() {
    var tk = ++turno;
    await escenaLista;
    var e = E();
    if (!e || !sigue(tk)) return;
    document.body.classList.add("presentando", "demo-lock");
    pintarRegla(); pintarRetos(0);
    ponerEn("fuera");
    // el laboratorio se enciende con la Rampa de Cristal mientras Zoe entra por la izquierda y Zeus por la derecha
    await Promise.all([e.escenario(0), e.encender(), irA("demo", 2800)]);
    if (!sigue(tk)) return;
    gestoPj("zoe", "saluda");
    gestoPj("zeus", "saluda");
    var vz = decir(txt().presentaSala, "zoe", 7000);
    await pausa(1200);
    e.senalar("cesta");
    await vz;
    if (!sigue(tk)) return;
    await demoConVoz(tk);
    if (!sigue(tk)) return;
    celebrarPjs();
    await decir(txt().demoFin, "zeus", 5000);
    if (!sigue(tk)) return;
    document.body.classList.add("demo-lock");
    await irA("fuera", 2800);
    document.body.classList.remove("demo-lock", "presentando");
    if (!sigue(tk)) return;
    var arr = $("arranque");
    arr.hidden = false;
    $("btn-comenzar").focus({ preventScroll: true });
}

function alComenzar() {
    var arr = $("arranque");
    if (arr.hidden) return;
    arr.hidden = true;
    jugando = true;
    jugarReto(++turno, 0);
}

/**
 * Una actividad: letrero y barrido al nuevo escenario, sorteo y entrada de los 4 elementos; quien da la instrucción se
 * asoma por su lado, la dice señalando lo importante y (desde la actividad 2) la mano enseña el gesto. Entonces juega.
 */
async function jugarReto(tk, n) {
    var e = E();
    e.entrada(false);
    cerrandoReto = false;
    document.body.classList.add("demo-lock");
    await Promise.all([e.cargarReto(n), letrero(retos()[n] || {}, 2400)]);
    if (!sigue(tk)) return;
    var r = retoActual();
    pintarRegla();
    var pres = r.presentacion || {}, quien = pres.voz === "zeus" ? "zeus" : "zoe";
    await caminarA(quien, LUGAR.asoma[quien], 1300, quien === "zoe" ? MIRA.izq : MIRA.der);
    if (!sigue(tk)) return;
    gestoPj(quien, "senala");
    var voz = decirYa(pres.texto, quien);
    await e.senalar("cesta");
    await pausa(300);
    gestoPj(quien, "senala");
    if ((r.mecanica || "modulo") === "modulo") await e.senalar("objetos");
    else if (acc().mostrarIntro !== false) await conMano(e, tk, function (m) { return e.guia(m); }, 9000);
    await Promise.race([voz, pausa(14000)]);
    if (!sigue(tk)) return;
    await caminarA(quien, LUGAR.fuera[quien], 1300);
    document.body.classList.remove("demo-lock");
    if (!sigue(tk)) return;
    e.entrada(true);
}

// ------------------------------------------------------------------ eventos de la escena

function hablarVoz(v) { return v && v.texto ? decirYa(v.texto, v.quien) : Promise.resolve(); }

function alCorrecto(d) {
    if (!jugando) return;
    var tk = turno;
    pintarRegla(true);
    if (!d.completo) { hablarVoz(d.voz); return; }
    if (cerrandoReto) return;
    cerrandoReto = true;
    E().entrada(false);
    var v = hablarVoz(d.voz);
    Promise.all([Promise.resolve(d.anim), Promise.race([v, pausa(3500)])]).then(function () { if (sigue(tk)) finReto(tk); });
}

function alIncorrecto(d) {
    if (!jugando) return;
    var r = retoActual(), re = d.voz || voz(r.rechazo), t = txt();
    var tras = Number(ajustes().pistaTras) || 2;
    hablarVoz(re).then(function () { if (d.rechazos >= tras && d.rechazos % tras === 0) comentar(t.pista, re && re.quien === "zoe" ? "zeus" : "zoe"); });
}
function voz(o) { return o && o.texto ? { texto: o.texto, quien: o.voz === "zeus" ? "zeus" : "zoe" } : null; }

function alAyuda() { if (jugando) comentar(retoActual().ayuda || txt().ayuda, "zoe"); }
function alAviso(d) { if (jugando && d && d.voz) comentar(d.voz.texto, "zoe"); }

async function finReto(tk) {
    var e = E(), r = retoActual(), n = nivelN();
    e.entrada(false);
    pintarRetos(n + 1, true);
    var fiesta = e.celebrarReto();
    var c = r.completo || {}, quien = c.voz === "zeus" ? "zeus" : "zoe";
    // quien felicita entra por su lado y celebra mientras la escena hace su cierre
    document.body.classList.add("demo-lock");
    var entra = caminarA(quien, LUGAR.asoma[quien], 1100, quien === "zoe" ? MIRA.izq : MIRA.der).then(function () { if (sigue(tk)) gestoPj(quien, "celebra"); });
    var vz = decirYa(c.texto, quien);
    await Promise.all([fiesta, entra, Promise.race([vz, pausa(7000)])]);
    if (!sigue(tk)) return;
    await caminarA(quien, LUGAR.fuera[quien], 1200);
    document.body.classList.remove("demo-lock");
    if (!sigue(tk)) return;
    if (n < retos().length - 1) { jugarReto(tk, n + 1); return; }
    escenaFinal(tk);
}

// ------------------------------------------------------------------ cierre del juego y cortinilla

async function escenaFinal(tk) {
    if (finalizando) return;
    finalizando = true;
    jugando = false;
    var e = E(), t = txt();
    document.body.classList.add("demo-lock", "en-cinematica");
    var cine = e.cinematica({ medalla: t.medalla });
    ponerEn("fuera");
    await Promise.all([pausa(800).then(function () { return irA("demo", 2400); }), pausa(1500)]);
    if (!sigue(tk)) return;
    celebrarPjs();
    await decir(t.cierre, "zoe", 9000);
    if (!sigue(tk)) return;
    await cine;
    if (!sigue(tk)) return;
    gestoPj("zoe", "final");
    gestoPj("zeus", "final");
    await decir(t.finalZeus, "zeus", 8000);
    await pausa(1500);
    victoria();
}

function victoria() {
    var caja = $("final"), texto = $("texto_final");
    if (texto) texto.textContent = txt().victoria || "¡EXCELENTE!";
    globo("");
    if (caja) { caja.hidden = false; caja.style.display = "block"; }
    if (typeof window.iniciarSecuenciaVictoria === "function") window.iniciarSecuenciaVictoria();
    setTimeout(function () { decir(txt().otraVez, "zoe", 4000); }, 2600);
}

// ------------------------------------------------------------------ arranque de la página

document.addEventListener("DOMContentLoaded", function () {
    cfg = JSON.parse(leer("config.json?v=20261203rug2"));
    var crudo = leer("../../../intro.json");
    introCfg = crudo ? JSON.parse(crudo) : { personajes: [] };
    introCfg.conversacion = txt().conversacion || [];
    if (!cfg.accesibilidad) cfg.accesibilidad = {};
    dialogoIntro();
    if (window.TextoVoz && TextoVoz.iniciar) TextoVoz.iniciar(cfg, introCfg, { obtenerAudioFondo: function () { return audioFondo; }, volumenFondo: volMusica() });
    menus();
    aplicarAcc();

    var Esc = window.EscenaRugoso;
    if (Esc) {
        Esc.al("correcto", alCorrecto);
        Esc.al("incorrecto", alIncorrecto);
        Esc.al("ayuda", alAyuda);
        Esc.al("aviso", alAviso);
        escenaLista = Esc.montar($("escenario"), cfg).then(function (ok) {
            if (!ok) console.warn("[Rugoso] la escena no se pudo montar");
            if (ok) Esc.ayudaAutomatica(acc().ayudaAutomatica !== false);
            return ok;
        });
    }
    requestAnimationFrame(colocarEnMundo);

    var on = function (id, fn) { var b = $(id); if (b) b.addEventListener("click", fn); };
    on("btn-empecemos", empecemos);
    on("btn-omitir-intro3d", omitirIntro);
    on("btn-continuar-intro3d", function (ev) { ev.preventDefault(); trasIntro(); });
    on("btn-comenzar", alComenzar);
    window.addEventListener("victory-continue", trasIntro);
    window.addEventListener("resize", function () { if (E()) E().reacomodar(); });
    // sin desplazamiento de la página al arrastrar en tableta
    document.addEventListener("touchmove", function (ev) { if (!ev.target.closest(".panel-flotante")) ev.preventDefault(); }, { passive: false });
    window.addEventListener("pagehide", function () { if (window.SonidosCestas) SonidosCestas.detenerTodo(); if (window.TextoVoz && TextoVoz.vaciar) TextoVoz.vaciar(); });
    window.__PEDNIA_PARAR_AUDIO__ = function () { callar(); if (window.SonidosCestas) SonidosCestas.detenerTodo(); musica(false); };
    document.addEventListener("visibilitychange", function () {
        var e = E();
        if (document.visibilityState !== "visible") { if (e) e.pausar(true); return; }
        if (e) e.pausar(false);
        if (!audioListo) return;
        if (window.SonidosCestas) SonidosCestas.reanudar();
        if (window.VolumenPolimotor && VolumenPolimotor.refrescar) VolumenPolimotor.refrescar();
        musica(true);
    });

    // pruebas: estado y salto directo a una actividad o al final (sin portada, intro ni demo)
    window.__rugoso = {
        estado: function () { var e = E(); return { actividad: nivelN() + 1, mecanica: e ? e.mecanica() : null, sorteo: e ? e.sorteo() : [], estado: e ? e.estado() : null, progreso: e ? e.progreso() : null, jugando: jugando }; },
        entrar: async function (n) {
            var tk = ++turno;
            jugando = true;
            await escenaLista;
            document.body.classList.remove("esperando-inicio", "presentando", "demo-lock");
            $("pantalla-inicio").hidden = true;
            cerrarIntro3d();
            pintarRetos(n || 0);
            ponerEn("fuera");
            await jugarReto(tk, n || 0);
        },
        resolver: function () { return E().probar.resolver(); },
        final: function () { return escenaFinal(++turno); }
    };
});
