/**
 * Laboratorio de Limpieza y Revelado Táctil (vidrio) — Multisensorial, Descubre el objeto, 5-6 años.
 * Cuatro niveles (escena.js, EscenaLimpieza), cada uno con su forma de limpiar la ventana del laboratorio:
 *   1 frotar            El Panel Polvoriento: frotar con el dedo (el paño limpia por donde pasa).
 *   2 limpiaparabrisas  El Limpiaparabrisas Mágico: llevar la escobilla de lado a lado.
 *   3 escarcha          La Ventana Congelada: raspar el hielo de arriba hacia abajo.
 *   4 esponja           La Esponja Burbujeante: mojar la esponja en la cubeta y frotar el barro.
 * Cada nivel tiene config.juego.ventanasPorNivel ventanas con paisaje y distractores sorteados (la primera del nivel 1 es
 * siempre la montaña con piedra y madera, como el enunciado). Por ventana: Zoe da la consigna → el niño limpia (no hay botón
 * ni limpieza automática) → al llegar al umbral la ventana se revela → Zeus pregunta → tres fichas en la bandeja →
 * vidrio encaja en el marco; piedra, madera… se proyectan opacas y se puede volver a intentar (sin vidas ni castigo).
 * En la primera ventana de cada nivel Zeus hace la demo del gesto con la mano (nunca elige una ficha).
 * Al final: los paisajes descubiertos pasan por la ventana (sin resumen) y la cortinilla compartida.
 *
 * Aquí no se dibuja (EscenaLimpieza): se enlazan voces, Zoe y Zeus en 3D, el progreso, los letreros y el cierre.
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
var enDemo = false;
var fase = "nada";            // nada | limpiar | revelar | fichas | acierto
var actN = 0, ventN = 0, hechos = 0, nivelesHechos = 0;
var ventanasNivel = [];
var vistos = [];
var pjEnEscena = false;
var esperarAcierto = null;
var avisoSeca = 0, avisoAyuda = 0;

function leer(ruta) {
    var x = new XMLHttpRequest();
    x.open("GET", ruta, false);
    x.send(null);
    return x.status >= 200 && x.status < 300 ? x.responseText : "";
}
function pausa(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function E() { return window.EscenaLimpieza && window.EscenaLimpieza.listo && window.EscenaLimpieza.listo() ? window.EscenaLimpieza : null; }
function txt() { return cfg.textos || {}; }
function acc() { return cfg.accesibilidad || {}; }
function ajustes() { return cfg.juego || {}; }
function acts() { return cfg.actividades || []; }
function actual() { return acts()[actN] || acts()[0] || {}; }
function sigue(tk) { return tk === turno; }
function $(id) { return document.getElementById(id); }
function snd() { return window.SonidosLimpieza || null; }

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

// ------------------------------------------------------------------ elementos sobre el mundo (marcador, personajes, globo)

// el mundo del juego mide 1600 × 900 (lienzo lógico de la escena)
var MUNDO_W = 1600, MUNDO_H = 900;
var EN_MUNDO = { regla: { x: 16, y: 14, s: 1.15 } };

/*
 * Zoe y Zeus (personajes-3d.js). x = centro de los pies en el mundo; SUELO_PJ = suelo.
 * Zoe entra por la izquierda y Zeus por la derecha y se quedan a los lados del laboratorio como guías.
 */
var ALTO_PJ = 320, ANCHO_PJ = 198, SUELO_PJ = 896;
var LUGAR = {
    fuera: { zoe: -170, zeus: 1770 },
    lab: { zoe: 190, zeus: 1410 }
};
var MIRA = { izq: 0.35, der: -0.35 };
var PJ = { zoe: { x: LUGAR.fuera.zoe, mira: MIRA.izq }, zeus: { x: LUGAR.fuera.zeus, mira: MIRA.der } };
var quienHabla = "zoe";
var GLOBO_ANCHO = 420;

function colocarEnMundo() {
    var e = E();
    if (e) {
        var a = e.aPantalla(0, 0), b = e.aPantalla(MUNDO_W, MUNDO_H);
        var k = (b.x - a.x) / MUNDO_W;
        Object.keys(EN_MUNDO).forEach(function (id) {
            var el = $(id), p = EN_MUNDO[id];
            if (!el) return;
            var tr = "translate(" + Math.round(a.x + p.x * k) + "px," + Math.round(a.y + p.y * k) + "px) scale(" + (k * (p.s || 1)).toFixed(4) + ")";
            if (el.style.transform !== tr) el.style.transform = tr;
        });
        colocarPersonajes(e, a, k);
    }
    requestAnimationFrame(colocarEnMundo);
}

function pj3d(quien) {
    var g = window.PjLimpieza && window.PjLimpieza[quien];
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
    var caja = $("globo-caja");
    if (!caja) return;
    var x = PJ[quienHabla].x;
    var enEscena = x > -60 && x < MUNDO_W + 60;
    var izq = x < MUNDO_W / 2 ? x - 150 : x - GLOBO_ANCHO + 150;
    izq = Math.max(10, Math.min(MUNDO_W - GLOBO_ANCHO - 10, izq));
    var base = SUELO_PJ - ALTO_PJ + 24;
    // fuera de escena el globo va al hueco que indica la escena (pared izquierda), donde no tapa la ventana
    if (!enEscena) {
        var z = e.zonaGlobo ? e.zonaGlobo() : null;
        z = z || { x: 16, base: 240 };
        izq = z.x; base = z.base;
    }
    var sinCola = !enEscena;
    var g = $("globo");
    if (g && g.classList.contains("sin-cola") !== sinCola) g.classList.toggle("sin-cola", sinCola);
    var tr2 = "translate(" + Math.round(a.x + izq * k) + "px," + Math.round(a.y + base * k) + "px) scale(" + k.toFixed(4) + ")";
    if (caja.style.transform !== tr2) caja.style.transform = tr2;
    var cola = Math.round(Math.max(30, Math.min(GLOBO_ANCHO - 30, x - izq))) + "px";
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

function irA(lugar, ms) {
    var L = LUGAR[lugar];
    return Promise.all([caminarA("zoe", L.zoe, ms, MIRA.izq), caminarA("zeus", L.zeus, ms, MIRA.der)]);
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

function hablar(texto, quien) {
    quien = quien === "zeus" ? "zeus" : "zoe";
    if (!texto) return Promise.resolve();
    globo(texto, quien);
    var limpiar = function () {
        var g = pj3d(quien);
        if (g) g.hablar(false);
        if (snd()) snd().agachar(false);
        setTimeout(function () { if ($("globo-texto").textContent === plano(texto)) globo(""); }, 1400);
    };
    if (cfg.mostrarFeedBack === false || !window.TextoVoz || !TextoVoz.hablar) { setTimeout(limpiar, 2600); return Promise.resolve(); }
    var g = pj3d(quien);
    if (g) g.hablar(true);
    if (snd()) snd().agachar(true);
    var p = Promise.resolve(TextoVoz.hablar(texto, quien)).then(limpiar, limpiar);
    vozEnCurso = p;
    p.then(function () { if (vozEnCurso === p) vozEnCurso = null; });
    return p;
}
function decir(texto, quien, tope) {
    var tk = turno;
    var antes = vozEnCurso ? Promise.race([vozEnCurso, pausa(900)]) : Promise.resolve();
    return antes.then(function () {
        if (!sigue(tk)) return;
        vozEnCurso = null;
        return Promise.race([hablar(texto, quien), pausa(tope || 4500)]);
    });
}
function decirYa(texto, quien) {
    callar();
    vozLibre = Date.now() + (Number(ajustes().vozPausaMs) || 350);
    return hablar(texto, quien);
}
function callar() {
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
        VolumenPolimotor.iniciar({ sonidos: window.SonidosLimpieza, fondoPorDefecto: acc().volumenFondo || 20, efectosPorDefecto: 85 });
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
// ------------------------------------------------------------------ marcador (una estrella por ventana y cuatro insignias)

function porNivel() { return Math.max(1, Math.min(4, Number(ajustes().ventanasPorNivel) || 2)); }

function pintarRegla(nueva) {
    var caja = $("regla-marcas"), total = porNivel();
    if (caja) {
        if (caja.children.length !== total) {
            caja.innerHTML = "";
            for (var i = 0; i < total; i++) { var s = document.createElement("i"); s.className = "fa-solid fa-star marca"; caja.appendChild(s); }
        }
        Array.prototype.forEach.call(caja.children, function (s, k) {
            s.classList.toggle("hecha", k < hechos);
            s.classList.toggle("nueva", !!nueva && k === hechos - 1);
        });
    }
    var a = actual();
    $("regla-etq").textContent = (a.etiqueta || "NIVEL " + (actN + 1)) + " · " + hechos + "/" + total;
    $("regla-nombre").textContent = a.nombre || "";
    var rg = $("regla");
    if (rg) rg.style.setProperty("--color-act", a.color || "#0ca678");
}

function pintarRetos(hechosN, nueva) {
    var caja = $("regla-retos");
    if (!caja) return;
    if (caja.children.length !== acts().length) {
        caja.innerHTML = "";
        for (var i = 0; i < acts().length; i++) { var t = document.createElement("i"); t.className = "fa-solid fa-gem reto-ico"; caja.appendChild(t); }
    }
    Array.prototype.forEach.call(caja.children, function (t, k) { t.classList.toggle("hecha", k < hechosN); t.classList.toggle("nueva", !!nueva && k === hechosN - 1); });
}

function letrero(a, ms) {
    var c = $("letrero");
    if (!c) return pausa(0);
    $("letrero-etq").textContent = a.etiqueta || "";
    $("letrero-titulo").textContent = a.nombre || "";
    $("letrero-sub").textContent = a.sub || "";
    c.style.setProperty("--color-reto", a.color || "#0ca678");
    c.hidden = false;
    c.classList.remove("entra"); void c.offsetWidth; c.classList.add("entra");
    return pausa(ms || 2600).then(function () { c.hidden = true; });
}

// ------------------------------------------------------------------ sorteo de ventanas

function barajar(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

/** Ventanas del nivel: paisaje sin repetir (evita el último visto) y dos distractores opacos; el vidrio en un lugar al azar. */
function sortearVentanas(a) {
    var act = acts()[a] || {}, n = porNivel(), ultimo = vistos[vistos.length - 1];
    var pool = barajar((act.paisajes || ["montana"]).slice());
    if (act.primero && a === 0) pool = [act.primero].concat(pool.filter(function (p) { return p !== act.primero; }));
    else if (pool.length > 1 && pool[0] === ultimo) pool.push(pool.shift());
    var dis = barajar((act.distractores || [["piedra", "madera"]]).slice());
    var out = [];
    for (var i = 0; i < n; i++) out.push({ paisaje: pool[i % pool.length], opciones: barajar(["vidrio"].concat(dis[i % dis.length])) });
    return out;
}

function nombrePaisaje(id) { var p = (cfg.paisajes || {})[id]; return p && p.nombre ? p.nombre : "el paisaje"; }
function textoPregunta(act, v, i) {
    if (i === 0 && act.pregunta && (!act.primero || v.paisaje === act.primero)) return act.pregunta;
    return String(act.pregunta2 || act.pregunta || "").replace("{paisaje}", nombrePaisaje(v.paisaje));
}

// ------------------------------------------------------------------ demo con la mano del tutorial

/** Zeus enseña el gesto del nivel sobre la ventana (la escena vuelve a ensuciarla al terminar). Se puede omitir. */
async function demoConVoz(tk, texto, quien) {
    var e = E();
    if (!e || !e.demo) { await decir(texto, quien, 9000); return; }
    document.body.classList.add("demo-lock");
    enDemo = true;
    gestoPj(quien, "senala");
    var T = window.PedniaTutorial;
    var mano = T && T.crearMano ? T.crearMano() : null;
    var vz = decir(texto, quien, 10000);
    var demo = Promise.race([Promise.resolve(e.demo(mano)).catch(function () { /* demo cortada */ }), pausa(20000)]);
    var todo = Promise.all([demo, vz]);
    var quitar = function () { if (e.cancelarDemo) e.cancelarDemo(); if (T && T.quitarManos) T.quitarManos(); };
    if (window.PedniaOmitirDemo) {
        var omitir = null, alOmitir = new Promise(function (r) { omitir = r; });
        await window.PedniaOmitirDemo.esperar(Promise.race([todo, alOmitir]), function () { quitar(); callar(); omitir(); });
    } else await todo;
    quitar();
    await demo;
    if (vozEnCurso) await Promise.race([vozEnCurso, pausa(6000)]);
    enDemo = false;
}

// ------------------------------------------------------------------ partida

async function arrancar() {
    var tk = ++turno;
    await escenaLista;
    var e = E();
    if (!e) { console.warn("[Limpieza] la escena no está lista; no se puede arrancar"); return; }
    if (!sigue(tk)) return;
    jugando = true;
    nivelesHechos = 0;
    vistos = [];
    pintarRetos(0);
    ponerEn("fuera");
    pjEnEscena = false;
    await jugarNivel(tk, 0);
}

/** Un nivel: letrero, herramienta del nivel, sus ventanas una tras otra y la celebración. */
async function jugarNivel(tk, a) {
    var e = E();
    if (!e) return;
    e.entrada(false);
    actN = a;
    hechos = 0;
    document.body.classList.add("demo-lock");
    pintarRegla();
    await Promise.all([e.cargarNivel(a), letrero(acts()[a] || {}, 2600)]);
    if (!sigue(tk)) return;
    ventanasNivel = sortearVentanas(a);
    for (var i = 0; i < ventanasNivel.length; i++) {
        var ok = await jugarVentana(tk, i);
        if (!ok || !sigue(tk)) return;
    }
    await finNivel(tk);
}

/** Una ventana: se ensucia, (demo), consigna de Zoe, limpieza, revelado, pregunta de Zeus y fichas hasta elegir el vidrio. */
async function jugarVentana(tk, i) {
    var e = E(), act = actual(), v = ventanasNivel[i];
    ventN = i;
    fase = "nada";
    e.entrada(false);
    document.body.classList.add("demo-lock");
    await e.cargarVentana(v.paisaje, act.suciedad || "polvo");
    if (!sigue(tk)) return false;
    if (!pjEnEscena) {
        await irA("lab", 2200);
        if (!sigue(tk)) return false;
        pjEnEscena = true;
        gestoPj("zoe", "saluda");
        gestoPj("zeus", "saluda");
    }
    if (i === 0 && acc().mostrarIntro !== false && act.demo) {
        await demoConVoz(tk, act.demo, "zeus");
        if (!sigue(tk)) return false;
        await decir(txt().demoFin, "zeus", 3500);
        if (!sigue(tk)) return false;
    }
    gestoPj("zoe", "senala");
    await Promise.race([decirYa(i === 0 ? act.consigna : (act.consigna2 || act.consigna), "zoe"), pausa(14000)]);
    if (!sigue(tk)) return false;

    // limpieza: depende solo del dedo del niño
    fase = "limpiar";
    var limpio = e.limpiar();
    e.entrada(true);
    document.body.classList.remove("demo-lock");
    document.body.classList.add("limpiando");
    var ok = await limpio;
    document.body.classList.remove("limpiando");
    if (!ok || !sigue(tk)) return false;
    e.entrada(false);
    document.body.classList.add("demo-lock");
    fase = "revelar";
    callar();
    await e.revelar();
    if (!sigue(tk)) return false;

    // pregunta de Zeus; la bandeja sube mientras habla y las fichas se activan al terminar
    gestoPj("zeus", "celebra");
    var vz = decirYa(textoPregunta(act, v, i), "zeus");
    await pausa(1600);
    if (!sigue(tk)) return false;
    await e.mostrarFichas(v.opciones);
    await Promise.race([vz, pausa(16000)]);
    if (!sigue(tk)) return false;
    fase = "fichas";
    e.activarFichas();
    e.entrada(true);
    document.body.classList.remove("demo-lock");
    var bien = await new Promise(function (r) { esperarAcierto = r; });
    return !!bien && sigue(tk);
}

// ------------------------------------------------------------------ eventos de la escena

function alCorrecto() {
    if (!jugando || fase !== "fichas" || enDemo) return;
    var tk = turno, e = E(), v = ventanasNivel[ventN];
    fase = "acierto";
    e.entrada(false);
    document.body.classList.add("demo-lock");
    hechos++;
    pintarRegla(true);
    if (v && vistos.indexOf(v.paisaje) === -1) vistos.push(v.paisaje);
    celebrarPjs();
    var vz = decirYa(txt().acierto, "zoe");
    Promise.all([e.animacion(), Promise.race([vz, pausa(6000)])]).then(function () {
        if (!sigue(tk)) return;
        var r = esperarAcierto; esperarAcierto = null;
        if (r) r(true);
    });
}

function alIncorrecto() {
    if (!jugando || fase !== "fichas" || enDemo) return;
    gestoPj("zeus", "piensa");
    decirYa(txt().error, "zeus");
}

function alSeca() {
    if (!jugando || fase !== "limpiar" || enDemo) return;
    if (Date.now() - avisoSeca < 9000) return;
    avisoSeca = Date.now();
    decirYa(txt().seca, "zeus");
}

function alAyuda(d) {
    if (!jugando || enDemo) return;
    if (Date.now() - avisoAyuda < 20000) return;
    avisoAyuda = Date.now();
    var f = d && d.fase;
    if (f === "seca") alSeca();
    else if (f === "fichas" && fase === "fichas") decirYa(txt().ayudaFichas, "zeus");
    else if (f === "limpiar" && fase === "limpiar") decirYa(txt().ayudaLimpiar, "zoe");
}

async function finNivel(tk) {
    var e = E(), a = actual(), n = actN;
    e.entrada(false);
    nivelesHechos = n + 1;
    pintarRetos(nivelesHechos, true);
    celebrarPjs();
    var fiesta = Promise.resolve(e.celebrarNivel()).catch(function () { /* nada */ });
    var vz = a.completo ? decirYa(a.completo, "zeus") : Promise.resolve();
    await Promise.all([fiesta, Promise.race([vz, pausa(7000)])]);
    if (!sigue(tk)) return;
    if (n < acts().length - 1) { jugarNivel(tk, n + 1); return; }
    escenaFinal(tk);
}

// ------------------------------------------------------------------ cierre del juego: los paisajes descubiertos (sin resumen)

async function escenaFinal(tk) {
    if (finalizando) return;
    finalizando = true;
    jugando = false;
    var e = E(), nv = (cfg.niveles || [])[0] || {};
    document.body.classList.add("demo-lock", "en-cinematica");
    var cine = e ? Promise.resolve(e.cinematica(vistos)).catch(function () { /* nada */ }) : Promise.resolve();
    if (!pjEnEscena) { await irA("lab", 2000); pjEnEscena = true; }
    if (!sigue(tk)) return;
    celebrarPjs();
    var ci = nv.cierre || {};
    await decir(ci.texto, ci.voz === "zeus" ? "zeus" : "zoe", 9000);
    if (!sigue(tk)) return;
    await cine;
    if (!sigue(tk)) return;
    gestoPj("zoe", "final");
    gestoPj("zeus", "final");
    await pausa(800);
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
    cfg = JSON.parse(leer("config.json?v=20261210n"));
    var crudo = leer("../../../intro.json");
    introCfg = crudo ? JSON.parse(crudo) : { personajes: [] };
    introCfg.conversacion = txt().conversacion || [];
    if (!cfg.accesibilidad) cfg.accesibilidad = {};
    dialogoIntro();
    if (window.TextoVoz && TextoVoz.iniciar) TextoVoz.iniciar(cfg, introCfg, { obtenerAudioFondo: function () { return audioFondo; }, volumenFondo: volMusica() });
    menus();
    aplicarAcc();

    var Esc = window.EscenaLimpieza;
    if (Esc) {
        Esc.al("correcto", alCorrecto);
        Esc.al("incorrecto", alIncorrecto);
        Esc.al("seca", alSeca);
        Esc.al("ayuda", alAyuda);
        escenaLista = Esc.montar($("escenario"), cfg).then(function (ok) {
            if (!ok) console.warn("[Limpieza] la escena no se pudo montar");
            if (ok) Esc.ayudaAutomatica(acc().ayudaAutomatica !== false);
            return ok;
        });
    } else {
        console.warn("[Limpieza] falta escena.js (EscenaLimpieza)");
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

    // pruebas: limpiar con el gesto del nivel, elegir una ficha y saltar a un nivel (1 a 4) sin portada, intro ni demo
    window.__caja = {
        estado: function () { var e = E(); return { nivel: actN + 1, ventana: ventN + 1, hechos: hechos, fase: fase, jugando: jugando, sorteo: ventanasNivel[ventN] || null, escena: e && e.probar ? e.probar.info() : null }; },
        limpiar: function () { var e = E(); return e && e.probar ? e.probar.limpiarTodo() : null; },
        elegir: function (id) { var e = E(); return e && e.probar ? e.probar.elegir(id) : null; },
        saltarA: async function (nivel) {
            var tk = ++turno, n = Math.max(0, Math.min(acts().length - 1, (Number(nivel) || 1) - 1));
            await escenaLista;
            if (!E()) return false;
            jugando = true;
            finalizando = false;
            document.body.classList.remove("esperando-inicio", "presentando", "demo-lock", "en-cinematica");
            var pi = $("pantalla-inicio");
            if (pi) pi.hidden = true;
            cerrarIntro3d();
            cfg.accesibilidad.mostrarIntro = false;
            vistos = [];
            nivelesHechos = n;
            pintarRetos(n);
            ponerEn("lab");
            pjEnEscena = true;
            jugarNivel(tk, n);
            return true;
        },
        final: function () { return escenaFinal(++turno); }
    };
});
