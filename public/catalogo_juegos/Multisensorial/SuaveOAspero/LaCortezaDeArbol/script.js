/**
 * ¡La Corteza de Árbol! — laboratorio natural de texturas (Multisensorial, Suave o áspero, 5-6 años).
 * Flujo: portada → intro 3D → edad → el escáner se enciende mientras Zoe y Zeus entran caminando (uno por cada lado)
 * → demo automática (con una pluma: se recorren sus líneas y se clasifica; la respuesta de la corteza nunca se
 * enseña) → Zoe y Zeus salen caminando por donde llegaron → «¡Comenzar a jugar!» → 4 retos:
 *   1. La Corteza de Árbol (trazo de relieve: seguir sus grietas; Zeus presenta y responde con los textos exactos),
 *   2. El Calco del Bosque (frotar el crayón sobre el papel), 3. La Hormiguita Exploradora (guiarla por el sendero),
 *   4. Huellas en el Barro (apretar la muestra contra el barro)
 * → cinemática (el módulo Verde con la corteza integrada se ilumina, hojas y medalla) → victoria con cortinas.
 *
 * Aquí no se decide (ReglasCorteza) ni se dibuja (EscenaCorteza): se enlazan voces, Zoe y Zeus en 3D, la regla de
 * progreso, los letreros y el cierre. Cada frase importante suena una sola vez (turnos de voz con tope de tiempo).
 */
"use strict";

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
var esperaCelebra = null;

function leer(ruta) {
    var x = new XMLHttpRequest();
    x.open("GET", ruta, false);
    x.send(null);
    return x.status >= 200 && x.status < 300 ? x.responseText : "";
}
function pausa(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function E() { return window.EscenaCorteza && window.EscenaCorteza.listo() ? window.EscenaCorteza : null; }
function txt() { return cfg.textos || {}; }
function acc() { return cfg.accesibilidad || {}; }
function ajustes() { return cfg.juego || {}; }
function retoActual() { var n = E() ? E().nivel() : null; return (n && n.reto) || (cfg.retos || [])[0] || {}; }
function nivelN() { var n = E() ? E().nivel() : null; return n ? n.nivel : 0; }
function niveles() { return (cfg.retos || []).length || 1; }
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

// ------------------------------------------------------------------ elementos sobre el mundo (regla y rincón)

var EN_MUNDO = { regla: { x: 12, y: 10, w: 300 } };

/*
 * Zoe y Zeus (personajes-3d.js). x = centro de los pies en el mundo (1280x720); SUELO_PJ = suelo.
 * Entran caminando uno por cada lado (Zoe por la izquierda, Zeus por la derecha), se quedan a los lados del laboratorio
 * durante la demo junto a los pilares del escáner y, al terminarla, se van caminando por donde llegaron hasta salir
 * del todo (el niño juega con el laboratorio despejado).
 */
var ALTO_PJ = 240, ANCHO_PJ = 150, SUELO_PJ = 716;
var LUGAR = {
    fuera: { zoe: -110, zeus: 1390 },
    demo: { zoe: 262, zeus: 1018 },
    rincon: { zoe: 66, zeus: 172 }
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
    var g = window.PjCorteza && window.PjCorteza[quien];
    return g && g.listo && g.listo() ? g : null;
}

/** Cajas de Zoe y Zeus y el globo sobre la cabeza de quien habla (cada cuadro, junto a la regla). */
function colocarPersonajes(a, k) {
    ["zoe", "zeus"].forEach(function (n) {
        var el = $("pj-" + n), p = PJ[n];
        if (!el) return;
        var izq = Math.round(a.x + (p.x - ANCHO_PJ / 2) * k), arr = Math.round(a.y + (SUELO_PJ - ALTO_PJ) * k);
        var w = Math.round(ANCHO_PJ * k) + "px", h = Math.round(ALTO_PJ * k) + "px";
        if (el.style.width !== w || el.style.height !== h) { el.style.width = w; el.style.height = h; }
        var tr = "translate(" + izq + "px," + arr + "px)";
        if (el.style.transform !== tr) el.style.transform = tr;
        var vis = p.x > -60 && p.x < 1340 ? "visible" : "hidden";
        if (el.style.visibility !== vis) el.style.visibility = vis;
    });
    var caja = $("globo-caja");
    if (!caja) return;
    var x = PJ[quienHabla].x, ancho = 420;
    var enEscena = x > -60 && x < 1340;
    var izq = x < 640 ? x - 60 : x - ancho + 60;
    izq = Math.max(8, Math.min(1280 - ancho - 8, izq));
    var base = SUELO_PJ - ALTO_PJ + 20;
    // si quien habla ya se fue del laboratorio, el globo queda en el rincón de abajo a la izquierda, sin colita
    if (!enEscena) { izq = 8; base = 640; }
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

/** Zoe y Zeus van a un lugar de LUGAR, caminando a la vez. */
function irA(lugar, ms) {
    var L = LUGAR[lugar];
    return Promise.all([
        caminarA("zoe", L.zoe, ms, MIRA.izq),
        caminarA("zeus", L.zeus, ms, lugar === "rincon" ? MIRA.izq : MIRA.der)
    ]);
}
/** Sin caminar (pruebas y saltos de nivel). */
function ponerEn(lugar) {
    PJ.zoe.x = LUGAR[lugar].zoe; PJ.zeus.x = LUGAR[lugar].zeus;
    PJ.zoe.mira = MIRA.izq; PJ.zeus.mira = lugar === "demo" || lugar === "fuera" ? MIRA.der : MIRA.izq;
    ["zoe", "zeus"].forEach(function (n) { var g = pj3d(n); if (g) { g.caminar(false); g.mirar(PJ[n].mira); } });
}
function gestoPj(quien, nombre) { var g = pj3d(quien); if (g) g.gesto(nombre); }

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

function animarPj(quien, clase, on) {
    var g = pj3d(quien);
    if (g && clase === "habla") g.hablar(on);
}

function celebrarPjs() {
    gestoPj("zoe", "celebra");
    gestoPj("zeus", "celebra");
}

/** Habla y muestra el globo; resuelve al terminar la voz (o enseguida si las voces están apagadas). */
function hablar(texto, quien) {
    quien = quien === "zeus" ? "zeus" : "zoe";
    if (!texto) return Promise.resolve();
    globo(texto, quien);
    var limpiar = function () {
        animarPj(quien, "habla", false);
        if (window.SonidosCorteza) SonidosCorteza.agachar(false);
        setTimeout(function () { if ($("globo-texto").textContent === plano(texto)) globo(""); }, 1400);
    };
    if (cfg.mostrarFeedBack === false || !window.TextoVoz || !TextoVoz.hablar) { setTimeout(limpiar, 2600); return Promise.resolve(); }
    animarPj(quien, "habla", true);
    if (window.SonidosCorteza) SonidosCorteza.agachar(true);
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
    vozLibre = t + (Number(ajustes().vozPausaMs) || 2400);
    hablar(texto, quien);
    return true;
}
/** Frase importante: corta lo que suene y habla ya. */
function decirYa(texto, quien) {
    callar();
    vozLibre = Date.now() + (Number(ajustes().vozPausaMs) || 2400);
    return hablar(texto, quien);
}
function callar() {
    vozEnCurso = null;
    if (window.TextoVoz) { if (TextoVoz.vaciar) TextoVoz.vaciar(); if (TextoVoz.detener) TextoVoz.detener(); }
    if (window.SonidosCorteza) SonidosCorteza.agachar(false);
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
    if (window.SonidosCorteza) SonidosCorteza.desbloquear();
    audioListo = true;
    musica(true);
    if (!volumenIniciado && window.VolumenPolimotor && VolumenPolimotor.iniciar) {
        volumenIniciado = true;
        VolumenPolimotor.iniciar({ sonidos: window.SonidosCorteza, fondoPorDefecto: acc().volumenFondo || 20, efectosPorDefecto: 85 });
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

// ------------------------------------------------------------------ regla de progreso y letrero

function pintarRegla(clase) {
    var e = E(), pr = e ? e.progreso() : { n: 0, total: 0 };
    var caja = $("regla-marcas");
    if (caja) {
        if (caja.children.length !== pr.total) {
            caja.innerHTML = "";
            for (var i = 0; i < pr.total; i++) { var s = document.createElement("span"); s.className = "marca"; caja.appendChild(s); }
        }
        Array.prototype.forEach.call(caja.children, function (s, k) {
            s.classList.toggle("hecha", k < pr.n);
            s.classList.toggle("nueva", !!clase && k === pr.n - 1);
            if (clase && k === pr.n - 1) s.dataset.clase = clase;
            if (k >= pr.n) s.dataset.clase = "";
        });
    }
    var r = retoActual();
    $("regla-etq").textContent = (r.etiqueta || "NIVEL") + " / " + niveles();
    $("regla-nombre").textContent = r.nombre || "";
}

function pintarTuercas(hechas, nueva) {
    var caja = $("regla-tuercas");
    if (!caja) return;
    if (caja.children.length !== niveles()) {
        caja.innerHTML = "";
        for (var i = 0; i < niveles(); i++) { var t = document.createElement("i"); t.className = "fa-solid fa-leaf tuerca"; caja.appendChild(t); }
    }
    Array.prototype.forEach.call(caja.children, function (t, k) { t.classList.toggle("hecha", k < hechas); t.classList.toggle("nueva", !!nueva && k === hechas - 1); });
}

function letrero(r, ms) {
    var c = $("letrero");
    if (!c) return pausa(0);
    $("letrero-etq").textContent = r.etiqueta || "";
    $("letrero-titulo").textContent = r.nombre || "";
    $("letrero-sub").textContent = r.sub || "";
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

/**
 * Demo con su voz; se puede omitir con el botón común. Zoe y Zeus entran caminando (cada uno por su lado), hacen la
 * demo junto al escáner y salen caminando por el mismo lado: la partida no empieza hasta que los dos salieron.
 * Sin demostración (accesibilidad), solo se dice el texto.
 */
async function demoConVoz(tk, texto, quien, op, yaEnLados) {
    var e = E();
    if (acc().mostrarIntro === false) { await decir(texto, quien, 9000); return; }
    document.body.classList.add("demo-lock");
    if (!yaEnLados) { await irA("demo", 2400); if (!sigue(tk)) { document.body.classList.remove("demo-lock"); return; } }
    gestoPj(quien, "senala");
    var voz = decir(texto, quien, 12000);
    var mano = demoConMano(e, tk, op);
    var todo = Promise.all([mano, voz]);
    if (window.PedniaOmitirDemo) {
        var omitir = null, alOmitir = new Promise(function (r) { omitir = r; });
        await window.PedniaOmitirDemo.esperar(Promise.race([todo, alOmitir.then(function () { return mano; })]), function () { e.cancelarDemo(); callar(); omitir(); });
    } else await todo;
    if (!yaEnLados && sigue(tk)) await irA("fuera", 2600);
    document.body.classList.remove("demo-lock");
}

// ------------------------------------------------------------------ partida

async function arrancar() {
    var tk = ++turno;
    await escenaLista;
    var e = E();
    if (!e || !sigue(tk)) return;
    document.body.classList.add("presentando", "presentando-entrada");
    await e.cargarNivel(0);
    pintarRegla(); pintarTuercas(0);
    ponerEn("fuera");
    // el escáner se enciende mientras Zoe entra caminando por la izquierda y Zeus por la derecha
    await Promise.all([e.encender(), irA("demo", 2800)]);
    if (!sigue(tk)) return;
    gestoPj("zoe", "saluda");
    await decir(txt().presentaLab, "zoe", 7000);
    gestoPj("zeus", "senala");
    await decir(txt().presentaZeus, "zeus", 8000);
    if (!sigue(tk)) return;
    // demo completa con la pluma (se recorre y se clasifica); la corteza no aparece aquí
    await demoConVoz(tk, txt().demoTexto, "zoe", { id: (cfg.demo && cfg.demo.objeto) || "plumaDemo", mec: "trazo", elegir: true }, true);
    if (!sigue(tk)) return;
    celebrarPjs();
    await decir(txt().demoFin, "zeus", 4000);
    if (!sigue(tk)) return;
    // salen caminando por el mismo lado por el que entraron; recién entonces aparece el botón
    document.body.classList.add("demo-lock");
    await irA("fuera", 2800);
    document.body.classList.remove("demo-lock");
    if (!sigue(tk)) return;
    document.body.classList.remove("presentando", "presentando-entrada");
    var arr = $("arranque");
    arr.hidden = false;
    $("btn-comenzar").focus({ preventScroll: true });
}

function alComenzar() {
    var arr = $("arranque");
    if (arr.hidden) return;
    arr.hidden = true;
    jugando = true;
    jugarNivel(++turno);
}

/** Un nivel: letrero y, desde el reto 2, la demo de su mecánica; luego llega la primera muestra. */
async function jugarNivel(tk) {
    var e = E(), r = retoActual();
    e.entrada(false);
    pintarRegla();
    await letrero(r, 2200);
    if (!sigue(tk)) return;
    if (r.mecanica === "trazo") {
        // la corteza aparece sobre el escáner mientras Zeus dice la presentación exacta
        var llega = e.iniciarNivel();
        await pausa(700);
        var voz = r.presentacion ? decirYa(r.presentacion, r.vozPresentacion || "zeus") : Promise.resolve();
        await Promise.all([llega, Promise.race([voz, pausa(9000)])]);
    } else {
        await decir(r.presenta, "zoe", 6000);
        if (!sigue(tk)) return;
        await demoConVoz(tk, r.explica, "zeus", { id: r.demo, mec: r.mecanica });
        if (!sigue(tk)) return;
        await e.iniciarNivel();
        comentar((txt().primero || {})[r.mecanica], "zoe");
    }
    if (!sigue(tk)) return;
    e.aExplorar();
    e.entrada(true);
}

// ------------------------------------------------------------------ eventos de la escena

var iCanal = 0;
function alExplora(d) { void d; }

function alCanal(d) {
    if (!jugando || d.completas >= d.total) return;
    var frases = txt().canal || [];
    if (frases.length) comentar(frases[iCanal++ % frases.length], "zoe");
}

function alHormiga(d) { if (jugando) comentar((txt().hormiga || {})[d.clase], "zoe"); }
function alHormigaLejos() { if (jugando) comentar(txt().hormigaLejos, "zeus"); }
function alHuella(d) {
    if (!jugando) return;
    if (d.n === 1) comentar(((txt().huella || {})[d.clase] || "") + " " + (txt().huellaOtra || ""), "zoe");
}
function alHuellaRepetida() { if (jugando) comentar(txt().huellaRepetida, "zeus"); }

function alAnalisisListo(d) {
    if (!jugando) return;
    if (d.mecanica === "calco") comentar(((txt().calco || {})[d.clase] || "") + " " + (txt().opcionesListas || ""), "zoe");
    else comentar(txt().opcionesListas, "zoe");
}

function alAvisar(d) {
    var m = txt().primero || {}, a = E() && E().actual();
    comentar(m[(a && a.mec) || d.tipo] || m.trazo, "zoe");
}

function alAyuda(d) {
    var t = txt();
    if (d.estado === "analisis") { comentar(t.ayudaElige, "zeus"); return; }
    if (d.mecanica === "trazo") { comentar(t.lejosGrieta, "zeus"); return; }
    comentar((t.primero || {})[d.mecanica], "zoe");
}

function alToqueVacio() { /* tocar fuera no hace nada: no se castiga */ }

function alCelebra() { if (esperaCelebra) { var r = esperaCelebra; esperaCelebra = null; r(); } }

async function alCorrecto(d) {
    var tk = turno, e = E(), r = retoActual();
    pintarRegla(d.clase);
    if (d.especial) {
        // la corteza se levanta, viaja y encaja en el módulo Verde; entonces Zeus lo dice una sola vez
        await Promise.race([new Promise(function (res) { esperaCelebra = res; }), pausa(9000)]);
        if (!sigue(tk)) return;
        celebrarPjs();
        decirYa(r.acierto, r.vozAcierto || "zeus");
    } else {
        celebrarPjs();
        decirYa((txt().aciertos || {})[d.clase] || "¡Muy bien!", "zoe");
    }
    await d.anim;
    if (!sigue(tk)) return;
    await (vozEnCurso ? Promise.race([vozEnCurso, pausa(5000)]) : pausa(200));
    if (!sigue(tk)) return;
    var hay = await e.siguiente();
    if (!sigue(tk)) return;
    if (hay) {
        if (r.pregunta) comentar(r.pregunta, "zoe");
        e.aExplorar();
        e.entrada(true);
    } else finNivel(tk);
}

function alIncorrecto(d) {
    var r = retoActual(), t = txt(), tras = Number(ajustes().errorPistaTras) || 2;
    if (d.especial) {
        decirYa(r.error, r.vozError || "zeus").then(function () {
            if (d.errores >= tras && r.pistaError) comentar(r.pistaError, "zoe");
        });
        return;
    }
    decirYa(t.errorGenerico, "zoe").then(function () {
        if (d.errores >= tras) comentar((t.pistas || {})[d.clase], "zeus");
    });
}

async function finNivel(tk) {
    var e = E(), r = retoActual(), n = nivelN();
    e.entrada(false);
    pintarTuercas(n + 1, true);
    var fiesta = e.celebrarNivel();
    await decir(r.fin, "zoe", 6000);
    await fiesta;
    if (!sigue(tk)) return;
    if (n < niveles() - 1) {
        await decir(r.siguiente, "zeus", 5000);
        if (!sigue(tk)) return;
        await e.cargarNivel(n + 1);
        pintarRegla();
        jugarNivel(tk);
        return;
    }
    escenaFinal(tk);
}

// ------------------------------------------------------------------ escena de finalización y victoria con cortinas

async function escenaFinal(tk) {
    if (finalizando) return;
    finalizando = true;
    jugando = false;
    var e = E(), t = txt();
    document.body.classList.add("demo-lock", "en-cinematica");
    var cine = e.cinematica({ titulo: t.finalTitulo, cartel: t.finalCartel });
    // Zoe y Zeus vuelven caminando (cada uno por su lado) a celebrar junto al módulo Verde
    ponerEn("fuera");
    await Promise.all([pausa(1800).then(function () { return irA("demo", 2600); }), pausa(3200)]);
    if (!sigue(tk)) return;
    await decir(t.cierre, "zoe", 9000);
    if (!sigue(tk)) return;
    celebrarPjs();
    await decir(t.finalZeus, "zeus", 8000);
    await cine;
    if (!sigue(tk)) return;
    e.fiesta(true);
    gestoPj("zoe", "final");
    gestoPj("zeus", "final");
    await pausa(1400);
    victoria();
}

function victoria() {
    var caja = $("final"), texto = $("texto_final");
    if (texto) texto.textContent = txt().victoria || "¡EXPLORADOR DE CORTEZAS!";
    globo("");
    if (caja) { caja.hidden = false; caja.style.display = "block"; }
    if (typeof window.iniciarSecuenciaVictoria === "function") window.iniciarSecuenciaVictoria();
    setTimeout(function () { decir(txt().otraVez, "zoe", 4000); }, 2600);
}

// ------------------------------------------------------------------ arranque de la página

document.addEventListener("DOMContentLoaded", function () {
    cfg = JSON.parse(leer("config.json?v=20261202inv2"));
    var crudo = leer("../../../intro.json");
    introCfg = crudo ? JSON.parse(crudo) : { personajes: [] };
    introCfg.conversacion = txt().conversacion || [];
    if (!cfg.accesibilidad) cfg.accesibilidad = {};
    dialogoIntro();
    if (window.TextoVoz && TextoVoz.iniciar) TextoVoz.iniciar(cfg, introCfg, { obtenerAudioFondo: function () { return audioFondo; }, volumenFondo: volMusica() });
    menus();
    aplicarAcc();

    var Esc = window.EscenaCorteza;
    if (Esc) {
        Esc.al("explora", alExplora);
        Esc.al("canal", alCanal);
        Esc.al("hormiga", alHormiga);
        Esc.al("lejos", alHormigaLejos);
        Esc.al("huella", alHuella);
        Esc.al("huellaRepetida", alHuellaRepetida);
        Esc.al("analisisListo", alAnalisisListo);
        Esc.al("avisar", alAvisar);
        Esc.al("ayuda", alAyuda);
        Esc.al("toqueVacio", alToqueVacio);
        Esc.al("correcto", alCorrecto);
        Esc.al("incorrecto", alIncorrecto);
        Esc.al("celebra", alCelebra);
        escenaLista = Esc.montar($("escenario"), cfg).then(function (ok) {
            if (!ok) console.warn("[Corteza] la escena no se pudo montar");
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
    // sin desplazamiento de la página al frotar o arrastrar en tableta
    document.addEventListener("touchmove", function (ev) { if (!ev.target.closest(".panel-flotante")) ev.preventDefault(); }, { passive: false });
    window.addEventListener("pagehide", function () { if (window.SonidosCorteza) SonidosCorteza.detenerTodo(); if (window.TextoVoz && TextoVoz.vaciar) TextoVoz.vaciar(); });
    window.__PEDNIA_PARAR_AUDIO__ = function () { callar(); if (window.SonidosCorteza) SonidosCorteza.detenerTodo(); musica(false); };
    document.addEventListener("visibilitychange", function () {
        var e = E();
        if (document.visibilityState !== "visible") { if (e) e.pausar(true); return; }
        if (e) e.pausar(false);
        if (!audioListo) return;
        if (window.SonidosCorteza) SonidosCorteza.reanudar();
        if (window.VolumenPolimotor && VolumenPolimotor.refrescar) VolumenPolimotor.refrescar();
        musica(true);
    });

    // pruebas: estado y salto directo a un nivel o al final (sin portada, intro ni demo)
    window.__corteza = window.__laboratorio = {
        estado: function () { var e = E(), n = e ? e.nivel() : null; return { nivel: n ? n.nivel + 1 : null, mecanica: n ? n.mecanica : null, estado: e ? e.estado() : null, progreso: e ? e.progreso() : null, actual: e ? e.actual() : null, jugando: jugando }; },
        entrar: async function (n, conDemo) {
            var tk = ++turno;
            jugando = true;
            await escenaLista;
            document.body.classList.remove("esperando-inicio", "presentando", "presentando-entrada", "demo-lock");
            $("pantalla-inicio").hidden = true;
            cerrarIntro3d();
            if (!conDemo) cfg.accesibilidad.mostrarIntro = false;
            await E().cargarNivel(n || 0);
            pintarTuercas(n || 0);
            ponerEn("fuera");
            await jugarNivel(tk);
        },
        final: function () { return escenaFinal(++turno); }
    };
});
