/**
 * ¡Clasificación en la Tolva Áspera! — «La Estación de Clasificación de Materiales» (Multisensorial, Clasifica por
 * textura, 5-6 años). Mismo flujo que «¡Clasificación en el Módulo Suave!» con la escena de la estación (escena.js,
 * EscenaEstacion), aquí con la TOLVA ÁSPERA: portada → intro 3D → edad → la estación se enciende y la tolva sube
 * mientras Zoe y Zeus entran → demo (la mano explora un cepillo con la lupa y lo lleva a la tolva; el pompón entra a
 * medias y sale deslizándose; los objetos de los niveles nunca se enseñan) → salen → «¡Comenzar a jugar!» → 4 niveles:
 *   1 explorar y arrastrar (el enunciado: lija, corteza y piedra rugosa a la Tolva Áspera; cartón y seda se devuelven),
 *   2 la prensa de fricción, 3 la cinta veloz, 4 las cápsulas misteriosas.
 * Cada nivel: letrero, la cinta se transforma, quien da la instrucción se asoma y la dice; con los 3 zócalos en verde
 * la tolva celebra. Al final los módulos se encienden, los materiales giran alrededor de la tolva y sale la cortinilla.
 *
 * Aquí no se decide (ReglasCestas) ni se dibuja (EscenaEstacion): se enlazan voces, Zoe y Zeus en 3D, el progreso,
 * los letreros y el cierre. Las frases del nivel 1 son las del enunciado.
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
function E() { return window.EscenaEstacion && window.EscenaEstacion.listo() ? window.EscenaEstacion : null; }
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

// ------------------------------------------------------------------ progreso (nubecitas o piedritas) y letrero

function pintarRegla(nueva) {
    var e = E(), pr = e ? e.progreso() : { n: 0, total: 3 };
    var r = retoActual(), roca = r.cesta === "roca";
    var regla = $("regla");
    if (regla) regla.classList.toggle("roca", roca);
    var caja = $("regla-marcas");
    if (caja) {
        var ico = roca ? "fa-mountain" : "fa-circle";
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
    // un solo reto: el letrero dice cuánto lleva la colección (0/3 … 3/3)
    $("regla-etq").textContent = retos().length > 1 ? (r.etiqueta || "RETO") + " · " + pr.n + "/" + pr.total : "COLECCIÓN " + pr.n + "/" + pr.total;
    if ($("regla-retos")) $("regla-retos").hidden = retos().length < 2;
    $("regla-nombre").textContent = r.nombre || "";
}

function pintarRetos(hechos, nueva) {
    var caja = $("regla-retos");
    if (!caja) return;
    if (caja.children.length !== retos().length) {
        caja.innerHTML = "";
        for (var i = 0; i < retos().length; i++) { var t = document.createElement("i"); t.className = "fa-solid fa-gear reto-ico"; caja.appendChild(t); }
    }
    Array.prototype.forEach.call(caja.children, function (t, k) { t.classList.toggle("hecha", k < hechos); t.classList.toggle("nueva", !!nueva && k === hechos - 1); });
}

function letrero(r, ms) {
    var c = $("letrero");
    if (!c) return pausa(0);
    $("letrero-etq").textContent = r.etiqueta || "";
    $("letrero-titulo").textContent = r.nombre || "";
    $("letrero-sub").textContent = r.sub || "";
    c.classList.toggle("roca", r.cesta === "roca");
    c.hidden = false;
    c.classList.remove("entra"); void c.offsetWidth; c.classList.add("entra");
    return pausa(ms || 2200).then(function () { c.hidden = true; });
}

// ------------------------------------------------------------------ demo con la mano del tutorial

function demoConMano(e, tk, op) {
    var T = window.PedniaTutorial, mano = null;
    var mover = function (x, y, fase) {
        if (!sigue(tk) || !T) return;
        if (!mano || !mano.isConnected) { mano = T.crearMano(); mano.style.transition = "none"; }
        var p = e.aPantalla(x, y);
        T.faseMano(mano, fase === "presiona" ? "presionar" : "viajar");
        mano.style.transition = fase === "aparece" ? "none" : "transform 160ms ease-out";
        T.puntaManoEn(mano, p.x, p.y);
    };
    var quitar = function () { if (T && T.quitarManos) T.quitarManos(); mano = null; };
    return e.demo(mover, op).then(quitar, quitar);
}

/** Demo con su voz; se puede omitir con el botón común. Zoe y Zeus ya están a los lados de la sala. */
async function demoConVoz(tk) {
    var e = E(), t = txt();
    if (acc().mostrarIntro === false) { await decir(t.demoTexto, "zoe", 9000); return; }
    document.body.classList.add("demo-lock");
    gestoPj("zoe", "senala");
    var voz = decir(t.demoTexto, "zoe", 9000);
    var op = { alRechazo: function () { gestoPj("zeus", "piensa"); decirYa(t.demoRechazo, "zeus"); } };
    var mano = demoConMano(e, tk, op);
    var todo = Promise.all([mano, voz]);
    if (window.PedniaOmitirDemo) {
        var omitir = null, alOmitir = new Promise(function (r) { omitir = r; });
        await window.PedniaOmitirDemo.esperar(Promise.race([todo, alOmitir.then(function () { return mano; })]), function () { e.cancelarDemo(); callar(); omitir(); });
    } else await todo;
    if (vozEnCurso) await Promise.race([vozEnCurso, pausa(6000)]);
    document.body.classList.remove("demo-lock");
}

// ------------------------------------------------------------------ partida

/** Guía corta de los niveles 2 a 4: la mano enseña el gesto (mover la cesta, frotar, esperar el tren). */
function guiaConMano(e, tk) {
    var T = window.PedniaTutorial, mano = null;
    var mover = function (x, y, fase) {
        if (!sigue(tk) || !T) return;
        if (!mano || !mano.isConnected) { mano = T.crearMano(); mano.style.transition = "none"; }
        var p = e.aPantalla(x, y);
        T.faseMano(mano, fase === "presiona" ? "presionar" : "viajar");
        mano.style.transition = fase === "aparece" ? "none" : "transform 120ms ease-out";
        T.puntaManoEn(mano, p.x, p.y);
    };
    var quitar = function () { if (T && T.quitarManos) T.quitarManos(); mano = null; };
    return Promise.race([e.guia(mover), pausa(6000)]).then(quitar, quitar);
}

async function arrancar() {
    var tk = ++turno;
    await escenaLista;
    var e = E();
    if (!e || !sigue(tk)) return;
    document.body.classList.add("presentando", "demo-lock");
    pintarRegla(); pintarRetos(0);
    ponerEn("fuera");
    // la estación se enciende y la Tolva Áspera sube mientras Zoe entra por la izquierda y Zeus por la derecha
    await Promise.all([e.encender(), e.ponerCesta((cfg.demo && cfg.demo.cesta) || "aspero"), irA("demo", 2800)]);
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
    // salen caminando por el mismo lado por el que entraron; recién entonces aparece el botón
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
 * Un reto: letrero (y cambio de cesta si toca), los cuatro objetos llegan a la mesa, quien da la instrucción se asoma
 * por su lado, la dice señalando la cesta y luego los objetos, y sale. Entonces el niño juega.
 */
async function jugarReto(tk, n) {
    var e = E();
    e.entrada(false);
    cerrandoReto = false;
    await Promise.all([e.cargarReto(n), letrero(retos()[n] || {}, 2400)]);
    if (!sigue(tk)) return;
    var r = retoActual();
    pintarRegla();
    await e.iniciarReto();
    if (!sigue(tk)) return;
    var pres = r.presentacion || {}, quien = pres.voz === "zeus" ? "zeus" : "zoe";
    document.body.classList.add("demo-lock");
    await caminarA(quien, LUGAR.asoma[quien], 1300, quien === "zoe" ? MIRA.izq : MIRA.der);
    if (!sigue(tk)) return;
    gestoPj(quien, "senala");
    var voz = decirYa(pres.texto, quien);
    await e.senalar("cesta");
    await pausa(500);
    gestoPj(quien, "senala");
    if ((r.mecanica || "arrastrar") === "arrastrar") await e.senalar("objetos");
    else await guiaConMano(e, tk);
    await Promise.race([voz, pausa(14000)]);
    if (!sigue(tk)) return;
    await caminarA(quien, LUGAR.fuera[quien], 1300);
    document.body.classList.remove("demo-lock");
    if (!sigue(tk)) return;
    e.entrada(true);
}

// ------------------------------------------------------------------ eventos de la escena

var vozExplora = 0;
function alToca(d) {
    if (!jugando) return;
    // describe lo que se ve (granitos, surcos, pliegues…) sin decir a dónde va; la voz se alterna para no delatarlo
    var t = (txt().explorar || {})[d.id] || d.frase;
    if (t && comentar(t, vozExplora % 2 ? "zeus" : "zoe")) vozExplora++;
}

function alCorrecto(d) {
    if (!jugando) return;
    var tk = turno, r = retoActual();
    pintarRegla(true);
    if (!d.completo) {
        var frases = txt().aciertos;
        if (frases && frases.length) comentar(frases[(d.n - 1) % frases.length], "zeus");
        return;
    }
    if (cerrandoReto) return;
    cerrandoReto = true;
    E().entrada(false);
    Promise.resolve(d.anim).then(function () { if (sigue(tk)) finReto(tk); });
}

function alIncorrecto(d) {
    if (!jugando) return;
    var r = retoActual(), re = r.rechazo || {}, t = txt();
    var tras = Number(ajustes().pistaTras) || 2;
    decirYa(re.texto, re.voz === "zoe" ? "zoe" : "zeus").then(function () {
        if (d.rechazos >= tras) comentar(t.pista, re.voz === "zoe" ? "zeus" : "zoe");
    });
}

function alAyuda() { if (jugando) comentar(retoActual().ayuda || txt().ayuda, "zoe"); }
/** Comentarios propios de cada mecánica (lo que se escapa, lo suave que se deja caer, la tierra, el tesoro). */
function alMecanica(clave, quien) { return function () { if (jugando) comentar(retoActual()[clave], quien); }; }
var vueltas = 0;
function alVuelve() { if (jugando && ++vueltas % 3 === 0) comentar(txt().ayudaVacio, "zoe"); }

async function finReto(tk) {
    var e = E(), r = retoActual(), n = nivelN();
    e.entrada(false);
    pintarRetos(n + 1, true);
    var fiesta = e.celebrarReto();
    var c = r.completo || {}, quien = c.voz === "zeus" ? "zeus" : "zoe";
    // quien felicita entra por su lado y celebra junto a la cesta
    document.body.classList.add("demo-lock");
    var entra = caminarA(quien, LUGAR.asoma[quien], 1100, quien === "zoe" ? MIRA.izq : MIRA.der).then(function () { if (sigue(tk)) gestoPj(quien, "celebra"); });
    var voz = decirYa(c.texto, quien);
    await Promise.all([fiesta, entra, Promise.race([voz, pausa(7000)])]);
    if (!sigue(tk)) return;
    // la colección se queda en la cesta: sin guardarla, directo a la celebración final
    if (ajustes().cierre === "coleccion" && n >= retos().length - 1) { escenaFinal(tk); return; }
    await Promise.all([e.guardarCesta(), caminarA(quien, LUGAR.fuera[quien], 1200)]);
    document.body.classList.remove("demo-lock");
    if (!sigue(tk)) return;
    if (n < retos().length - 1) { jugarReto(tk, n + 1); return; }
    escenaFinal(tk);
}

// ------------------------------------------------------------------ desfile final y cortinilla

async function escenaFinal(tk) {
    if (finalizando) return;
    finalizando = true;
    jugando = false;
    var e = E(), t = txt();
    document.body.classList.add("demo-lock", "en-cinematica");
    var cine = e.cinematica({ desfile: t.desfile, medalla: t.medalla, completada: t.completada });
    // Zoe y Zeus vuelven caminando (cada uno por su lado) a celebrar junto a las cestas
    if (ajustes().cierre !== "coleccion") ponerEn("fuera");
    await Promise.all([pausa(1600).then(function () { return irA("demo", 2600); }), pausa(3000)]);
    if (!sigue(tk)) return;
    celebrarPjs();
    await decir(t.cierre, "zoe", 9000);
    if (!sigue(tk)) return;
    await cine;
    if (!sigue(tk)) return;
    gestoPj("zoe", "final");
    gestoPj("zeus", "final");
    await decir(t.finalZeus, "zeus", 8000);
    await pausa(1800);
    victoria();
}

function victoria() {
    var caja = $("final"), texto = $("texto_final");
    if (texto) texto.textContent = txt().victoria || "¡GRAN CLASIFICADOR SENSORIAL!";
    globo("");
    if (caja) { caja.hidden = false; caja.style.display = "block"; }
    if (typeof window.iniciarSecuenciaVictoria === "function") window.iniciarSecuenciaVictoria();
    setTimeout(function () { decir(txt().otraVez, "zoe", 4000); }, 2600);
}

// ------------------------------------------------------------------ arranque de la página

document.addEventListener("DOMContentLoaded", function () {
    cfg = JSON.parse(leer("config.json?v=20261203tolva1"));
    var crudo = leer("../../../intro.json");
    introCfg = crudo ? JSON.parse(crudo) : { personajes: [] };
    introCfg.conversacion = txt().conversacion || [];
    if (!cfg.accesibilidad) cfg.accesibilidad = {};
    dialogoIntro();
    if (window.TextoVoz && TextoVoz.iniciar) TextoVoz.iniciar(cfg, introCfg, { obtenerAudioFondo: function () { return audioFondo; }, volumenFondo: volMusica() });
    menus();
    aplicarAcc();

    var Esc = window.EscenaEstacion;
    if (Esc) {
        Esc.al("toca", alToca);
        Esc.al("correcto", alCorrecto);
        Esc.al("incorrecto", alIncorrecto);
        Esc.al("ayuda", alAyuda);
        Esc.al("vuelve", alVuelve);
        Esc.al("escapa", alMecanica("escapa", "zeus"));
        Esc.al("aprieta", alMecanica("aprieta", "zeus"));
        Esc.al("revision", alMecanica("revision", "zeus"));
        Esc.al("revisionNo", alMecanica("revisionNo", "zoe"));
        Esc.al("sinLupa", alMecanica("sinLupa", "zoe"));
        Esc.al("mira", alMecanica("mira", "zeus"));
        Esc.al("dejaPasar", alMecanica("dejaPasar", "zoe"));
        Esc.al("frota", alMecanica("frota", "zeus"));
        Esc.al("descubre", alMecanica("descubre", "zoe"));
        escenaLista = Esc.montar($("escenario"), cfg).then(function (ok) {
            if (!ok) console.warn("[Estación] la escena no se pudo montar");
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

    // pruebas: estado y salto directo a un reto o al final (sin portada, intro ni demo)
    window.__cestas = {
        estado: function () { var e = E(); return { reto: nivelN() + 1, cesta: e ? e.cestaActiva() : null, estado: e ? e.estado() : null, progreso: e ? e.progreso() : null, jugando: jugando, pj: { zoe: Math.round(PJ.zoe.x), zeus: Math.round(PJ.zeus.x) } }; },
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
        final: function () { return escenaFinal(++turno); }
    };
    window.__estacion = window.__cestas;
});
