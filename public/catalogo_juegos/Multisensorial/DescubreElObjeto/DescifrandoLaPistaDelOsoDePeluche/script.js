/**
 * Descifrando la Pista del Oso de Peluche — El Radar del Detective Sensorial (Multisensorial, 5-6 años, § 22).
 * Cuatro niveles con su escenario 3D y su gesto (escena3d.js, EscenaRadar, three.js), 4 ítems cada uno y 4 opciones; 3 pistas por ítem
 * (una por luz del radar: textura, propiedad/origen y uso):
 *   1 lanzar   La Central del Detective: deslizar rápido hacia arriba una tarjeta para lanzarla al radar (el reto original).
 *   2 perilla  La Azotea de la Antena: girar la perilla con un círculo del dedo y tocar ESCANEAR.
 *   3 garra    La Sala de Pruebas: mover la garra con ◀ ▶ y tocar BAJAR.
 *   4 huellas  El Parque de las Huellas: seguir con el dedo un camino de huellas hasta el objeto.
 * Portada → intro 3D → edad → la central se enciende mientras Zoe y Zeus entran → demo con objetos de práctica (cojín, cuchara,
 * cepillo y nuez; no revela respuestas) → salen → «¡Comenzar a jugar!». Cada ítem se sortea al empezar (ReglasRadar). Desde el
 * nivel 2 la mano enseña el gesto con los mismos objetos de práctica. Voces: Zoe presenta, da la pista (en 3 trozos seguidos; antes
 * de cada uno se enciende su luz con EscenaRadar.pista(k)), repite en el altavoz y acierta; Zeus dice los errores. Zoe y Zeus en 3D
 * solo en el ítem 1 de cada nivel. Al final: una escena breve de celebración (sin resumen) y la cortinilla compartida.
 *
 * Aquí no se decide (ReglasRadar) ni se dibuja (EscenaRadar): se enlazan voces, Zoe y Zeus en 3D, el progreso, los letreros y
 * el cierre. escena3d.js es un módulo: aquí se espera a que defina window.EscenaRadar (esperarEscena). El contrato de la
 * escena está en CONTRATO.md. Pruebas: ?nivel=N salta al nivel N (sin portada ni intro); ?sindemo=1 omite la demo; ?final=1 muestra el cierre.
 */
"use strict";

var cfg = null;
var introCfg = null;
var turno = 0;
var jugando = false;
var vozEnCurso = null;
var vozLibre = 0;
var pistaSeq = 0;
var pistaActiva = false;
var audioFondo = null;
var audioListo = false;
var volumenIniciado = false;
var escenaLista = null;
var finalizando = false;
var cerrandoReto = false;
var enDemo = false;
var actN = 0, retoN = 0, erroresReto = 0;

function leer(ruta) {
    var x = new XMLHttpRequest();
    x.open("GET", ruta, false);
    x.send(null);
    return x.status >= 200 && x.status < 300 ? x.responseText : "";
}
function pausa(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function E() { return window.EscenaRadar && window.EscenaRadar.listo() ? window.EscenaRadar : null; }
function R() { return window.ReglasRadar; }
/** Espera (hasta 10 s) a que el módulo escena3d.js defina window.EscenaRadar; resuelve con ella o con null. */
function esperarEscena() {
    return new Promise(function (resolve) {
        var t0 = Date.now();
        (function mirar() {
            if (window.EscenaRadar) { resolve(window.EscenaRadar); return; }
            if (Date.now() - t0 > 10000) { resolve(null); return; }
            setTimeout(mirar, 40);
        })();
    });
}
function txt() { return cfg.textos || {}; }
function acc() { return cfg.accesibilidad || {}; }
function ajustes() { return cfg.juego || {}; }
function acts() { return cfg.actividades || []; }
function actual() { return acts()[actN] || acts()[0] || {}; }
function fichas() { return cfg.objetos || {}; }
function sigue(tk) { return tk === turno; }
function $(id) { return document.getElementById(id); }
function voz(o) { return o && o.texto ? { texto: o.texto, quien: o.voz === "zeus" ? "zeus" : "zoe" } : null; }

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
 * Zoe entra por la izquierda y Zeus por la derecha; en la demo se quedan a los lados y al terminar salen caminando.
 * En cada reto, quien da la instrucción se asoma por su lado, la dice y vuelve a salir.
 */
var ALTO_PJ = 260, ANCHO_PJ = 160, SUELO_PJ = 716;
var LUGAR = {
    fuera: { zoe: -120, zeus: 1400 },
    demo: { zoe: 86, zeus: 1194 },
    asoma: { zoe: 90, zeus: 1190 }
};
var MIRA = { izq: 0.35, der: -0.35 };
var PJ = { zoe: { x: LUGAR.fuera.zoe, mira: MIRA.izq }, zeus: { x: LUGAR.fuera.zeus, mira: MIRA.der } };
var quienHabla = "zoe";
// lugar del globo cuando los personajes están fuera (x = borde izquierdo, base = borde inferior, en el mundo 1280×720):
// nunca arriba a la izquierda, donde está el marcador de progreso. La escena puede dar su hueco con zonaGlobo().
var GLOBO_FUERA = {
    lanzar: { x: 8, base: 450 },
    perilla: { x: 8, base: 450 },
    garra: { x: 8, base: 450 },
    huellas: { x: 8, base: 450 }
};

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
    var g = window.PjRadar && window.PjRadar[quien];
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
    // fuera de escena el globo va a un hueco de cada nivel, donde no tapa el equipo ni el marcador
    var mec = E() ? E().mecanica() : null;
    if (!enEscena) { var gf = (E() && E().zonaGlobo && E().zonaGlobo()) || GLOBO_FUERA[mec] || { x: 8, base: 450 }; izq = gf.x; base = gf.base; }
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

function hablar(texto, quien, mostrar) {
    quien = quien === "zeus" ? "zeus" : "zoe";
    if (!texto) return Promise.resolve();
    var visto = mostrar || texto;
    globo(visto, quien);
    var limpiar = function () {
        var g = pj3d(quien);
        if (g) g.hablar(false);
        if (window.SonidosRadar) SonidosRadar.agachar(false);
        setTimeout(function () { if ($("globo-texto").textContent === plano(visto)) globo(""); }, 1400);
    };
    if (cfg.mostrarFeedBack === false || !window.TextoVoz || !TextoVoz.hablar) { setTimeout(limpiar, 2600); return Promise.resolve(); }
    var g = pj3d(quien);
    if (g) g.hablar(true);
    if (window.SonidosRadar) SonidosRadar.agachar(true);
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
function comentar(texto, quien) {
    var t = Date.now();
    if (!texto || vozEnCurso || pistaActiva || t < vozLibre) return false;
    vozLibre = t + (Number(ajustes().vozPausaMs) || 2200);
    hablar(texto, quien);
    return true;
}
function decirYa(texto, quien) {
    callar();
    vozLibre = Date.now() + (Number(ajustes().vozPausaMs) || 2200);
    return hablar(texto, quien);
}
function callar() {
    vozEnCurso = null;
    pistaSeq++;
    pistaActiva = false;
    if (window.TextoVoz) { if (TextoVoz.vaciar) TextoVoz.vaciar(); if (TextoVoz.detener) TextoVoz.detener(); }
    if (window.SonidosRadar) SonidosRadar.agachar(false);
}
/**
 * Dice la pista en 3 trozos seguidos («¡Atención, Detective! Primera pista: Es suave,» / «esponjoso» / «y sirve para abrazar.»)
 * y después «¿Qué objeto es?». Antes de cada trozo enciende su luz del radar (EscenaRadar.pista(k)); al empezar apaga las 3 (k = -1).
 * Una voz nueva (decirYa, callar) la corta. El globo va mostrando lo dicho hasta el momento.
 */
function decirPista(trozos, pregunta, quien) {
    callar();
    var mi = pistaSeq, tk = turno, e = E();
    var sinVoz = cfg.mostrarFeedBack === false || !window.TextoVoz || !TextoVoz.hablar;
    vozLibre = Date.now() + (Number(ajustes().vozPausaMs) || 2200);
    pistaActiva = true;
    if (e && e.pista) e.pista(-1);
    var vivo = function () { return mi === pistaSeq && sigue(tk); };
    var fin = function () { if (mi === pistaSeq) pistaActiva = false; };
    return (async function () {
        var visto = "";
        for (var k = 0; k < trozos.length; k++) {
            if (!vivo()) return;
            if (e && e.pista) e.pista(k);
            visto += (visto ? " " : "") + trozos[k];
            await Promise.race([hablar(trozos[k], quien, visto), pausa(8000)]);
            if (sinVoz) await pausa(1400);
        }
        if (!vivo() || !pregunta) return;
        await Promise.race([hablar(pregunta, quien, visto + " " + pregunta), pausa(4000)]);
    })().then(fin, fin);
}
function hablarVoz(v) { return v && v.texto ? decirYa(v.texto, v.quien) : Promise.resolve(); }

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
    if (window.SonidosRadar) SonidosRadar.desbloquear();
    audioListo = true;
    musica(true);
    if (!volumenIniciado && window.VolumenPolimotor && VolumenPolimotor.iniciar) {
        volumenIniciado = true;
        VolumenPolimotor.iniciar({ sonidos: window.SonidosRadar, fondoPorDefecto: acc().volumenFondo || 20, efectosPorDefecto: 85 });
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

// ------------------------------------------------------------------ progreso (4 corazones por nivel y 4 placas)

function pintarRegla(nueva) {
    var e = E(), pr = e ? e.progreso() : { n: 0, total: 4 };
    var a = actual();
    var caja = $("regla-marcas");
    if (caja) {
        if (caja.children.length !== pr.total) {
            caja.innerHTML = "";
            for (var i = 0; i < pr.total; i++) { var s = document.createElement("i"); s.className = "fa-solid fa-heart marca"; caja.appendChild(s); }
        }
        Array.prototype.forEach.call(caja.children, function (s, k) {
            s.classList.toggle("hecha", k < pr.n);
            s.classList.toggle("nueva", !!nueva && k === pr.n - 1);
        });
    }
    $("regla-etq").textContent = (a.etiqueta || "NIVEL") + " · " + pr.n + "/" + pr.total;
    $("regla-nombre").textContent = a.escenario || a.nombre || "";
    var rg = $("regla");
    if (rg) rg.style.setProperty("--color-act", a.color || "#7950f2");
}

function pintarRetos(hechos, nueva) {
    var caja = $("regla-retos");
    if (!caja) return;
    if (caja.children.length !== acts().length) {
        caja.innerHTML = "";
        for (var i = 0; i < acts().length; i++) { var t = document.createElement("i"); t.className = "fa-solid fa-gem reto-ico"; caja.appendChild(t); }
    }
    Array.prototype.forEach.call(caja.children, function (t, k) { t.classList.toggle("hecha", k < hechos); t.classList.toggle("nueva", !!nueva && k === hechos - 1); });
}

function letrero(a, ms) {
    var c = $("letrero");
    if (!c) return pausa(0);
    $("letrero-etq").textContent = a.etiqueta || "";
    $("letrero-titulo").textContent = a.nombre || "";
    $("letrero-sub").textContent = a.sub || "";
    c.style.setProperty("--color-reto", a.color || "#7950f2");
    c.hidden = false;
    c.classList.remove("entra"); void c.offsetWidth; c.classList.add("entra");
    return pausa(ms || 2600).then(function () { c.hidden = true; });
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
    var quitar = function () { fin = true; if (e && e.cancelarDemo) e.cancelarDemo(); if (T && T.quitarManos) T.quitarManos(); mano = null; };
    return Promise.race([fn(mover), pausa(tope || 16000)]).then(quitar, quitar);
}

/** Demo del nivel en curso con objetos de práctica (no enseña respuestas); se puede omitir con el botón común. */
async function demoConVoz(tk, texto, quien) {
    var e = E();
    if (acc().mostrarIntro === false) { await decir(texto, quien, 9000); return; }
    document.body.classList.add("demo-lock");
    enDemo = true;
    gestoPj(quien, "senala");
    var vz = decir(texto, quien, 9000);
    var mano = conMano(e, tk, function (m) { return e.demo(m); }, 45000);
    var todo = Promise.all([mano, vz]);
    if (window.PedniaOmitirDemo) {
        var omitir = null, alOmitir = new Promise(function (r) { omitir = r; });
        await window.PedniaOmitirDemo.esperar(Promise.race([todo, alOmitir.then(function () { return mano; })]), function () { e.cancelarDemo(); callar(); omitir(); });
    } else await todo;
    if (vozEnCurso) await Promise.race([vozEnCurso, pausa(6000)]);
    enDemo = false;
    document.body.classList.remove("demo-lock");
}

// ------------------------------------------------------------------ partida

async function arrancar() {
    var tk = ++turno;
    await escenaLista;
    var e = E();
    if (!e || !sigue(tk)) return;
    document.body.classList.add("presentando", "demo-lock");
    actN = 0;
    pintarRegla(); pintarRetos(0);
    ponerEn("fuera");
    // la central se enciende mientras Zoe entra por la izquierda y Zeus por la derecha
    await Promise.all([e.escenario(0), irA("demo", 2800)]);
    if (!sigue(tk)) return;
    gestoPj("zoe", "saluda");
    gestoPj("zeus", "saluda");
    var vz = decir(txt().presentaSala, "zoe", 7000);
    await pausa(1200);
    e.senalar("cofre");
    await vz;
    if (!sigue(tk)) return;
    await demoConVoz(tk, txt().demoTexto, "zoe");
    if (!sigue(tk)) return;
    celebrarPjs();
    await decir(txt().demoFin, "zoe", 5000);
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
    jugarActividad(++turno, 0);
}

/** Un nivel: letrero y paso a su escenario; desde el 2, la mano enseña el gesto con la demo; luego el reto 1. */
async function jugarActividad(tk, a) {
    var e = E();
    e.entrada(false);
    actN = a;
    document.body.classList.add("demo-lock");
    await Promise.all([e.cargarActividad(a), letrero(acts()[a] || {}, 2600)]);
    if (!sigue(tk)) return;
    pintarRegla();
    if (a > 0 && acc().mostrarIntro !== false) {
        var p = actual().presentacion || {}, quien = p.voz === "zeus" ? "zeus" : "zoe";
        await caminarA(quien, LUGAR.asoma[quien], 1300, quien === "zoe" ? MIRA.izq : MIRA.der);
        if (!sigue(tk)) return;
        await demoConVoz(tk, actual().ayuda || txt().ayuda, quien);
        if (!sigue(tk)) return;
        // se queda asomado: el primer ítem lo presenta enseguida y ahí salen los dos
    }
    await jugarReto(tk, 0);
}

/** Un ítem: el escenario sortea y coloca las opciones. Solo en el primer ítem de cada nivel quien presenta se asoma en
 *  3D, lo dice señalando y sale; en los demás ítems habla desde el globo sin entrar a la escena. */
async function jugarReto(tk, i) {
    var e = E();
    e.entrada(false);
    cerrandoReto = false;
    retoN = i;
    erroresReto = 0;
    document.body.classList.add("demo-lock");
    await e.cargarReto(i);
    if (!sigue(tk)) return;
    pintarRegla();
    var r = e.reto(), a = actual();
    var pres = R().textoPresentacion(a, i, r, cfg), quien = pres.voz === "zeus" ? "zeus" : "zoe";
    var asoma = i === 0;
    if (asoma) {
        var otro = quien === "zoe" ? "zeus" : "zoe";
        await Promise.all([caminarA(quien, LUGAR.asoma[quien], 1100, quien === "zoe" ? MIRA.izq : MIRA.der), caminarA(otro, LUGAR.fuera[otro], 1100)]);
        if (!sigue(tk)) return;
        gestoPj(quien, "senala");
    }
    var vz;
    var decirPres = function () { return pres.trozos ? decirPista(pres.trozos, pres.pregunta, quien) : decirYa(pres.texto, quien); };
    if (i === 0 && a.intro && a.intro.texto) {
        // niveles 2 a 4: quien presenta dice dónde está el radar y qué gesto usar, y después viene la pista
        var v0 = decirYa(a.intro.texto, a.intro.voz === "zeus" ? "zeus" : "zoe");
        if (asoma) gestoPj(quien, "senala");
        await Promise.race([e.senalar("cofre"), pausa(3000)]);
        await Promise.race([v0, pausa(12000)]);
        if (!sigue(tk)) return;
        vz = decirPres();
    } else vz = decirPres();
    e.latir(vz);
    await e.senalar("cofre");
    await pausa(250);
    if (asoma) gestoPj(quien, "senala");
    await e.senalar("opciones");
    await Promise.race([vz, pausa(12000)]);
    if (!sigue(tk)) return;
    if (asoma) await caminarA(quien, LUGAR.fuera[quien], 1100);
    document.body.classList.remove("demo-lock");
    if (!sigue(tk)) return;
    e.entrada(true);
}

// ------------------------------------------------------------------ eventos de la escena

function alCorrecto(d) {
    if (!jugando || cerrandoReto) return;
    var tk = turno, e = E();
    cerrandoReto = true;
    e.entrada(false);
    pintarRegla(true);
    var v = hablarVoz(voz({ voz: R().vozAcierto(actual(), retoN), texto: R().textoAcierto(actual(), retoN, e.reto(), cfg) }));
    Promise.all([Promise.resolve(d.anim), Promise.race([v, pausa(4000)])]).then(function () {
        if (!sigue(tk)) return;
        if (retoN < 3) jugarReto(tk, retoN + 1);
        else finActividad(tk);
    });
}

function alIncorrecto(d) {
    if (!jugando) return;
    erroresReto++;
    var a = actual(), err = R().textoError(a, retoN, d.id, cfg, d.reto) || {};
    var q = err.voz === "zeus" ? "zeus" : "zoe";
    var tras = Number(ajustes().pistaTras) || 2;
    var n = erroresReto;
    decirYa(err.texto, q).then(function () {
        if (n >= tras && n % tras === 0) comentar(txt().pista, q === "zoe" ? "zeus" : "zoe");
    });
}

/** El altavoz del radar repite las tres pistas con la voz de Zoe, con las luces encendiéndose en orden; no cuenta como jugada. */
function alAltavoz() {
    if (!jugando || cerrandoReto || enDemo) return;
    var e = E(), r = e ? e.reto() : null;
    if (!r) return;
    var t = R().textoPistas(cfg, r.pistas, r.objeto, retoN);
    var v = decirPista(t.trozos, t.pregunta, "zoe");
    e.latir(v);
}
function alAyuda() { if (jugando) comentar(actual().ayuda || txt().ayuda, "zoe"); }
function alDemoAcierto() { if (enDemo && !vozEnCurso) comentar(txt().demoAcierto, "zoe"); }

async function finActividad(tk) {
    var e = E(), a = actual(), n = actN;
    e.entrada(false);
    pintarRetos(n + 1, true);
    var fiesta = e.celebrarActividad();
    var c = a.completo || {}, quien = c.voz === "zeus" ? "zeus" : "zoe";
    document.body.classList.add("demo-lock");
    var entra = caminarA(quien, LUGAR.asoma[quien], 1100, quien === "zoe" ? MIRA.izq : MIRA.der).then(function () { if (sigue(tk)) gestoPj(quien, "celebra"); });
    var vz = decirYa(c.texto, quien);
    await Promise.all([fiesta, entra, Promise.race([vz, pausa(7000)])]);
    if (!sigue(tk)) return;
    await caminarA(quien, LUGAR.fuera[quien], 1200);
    document.body.classList.remove("demo-lock");
    if (!sigue(tk)) return;
    if (n < acts().length - 1) { jugarActividad(tk, n + 1); return; }
    escenaFinal(tk);
}

// ------------------------------------------------------------------ cierre del juego: escena breve de celebración (sin resumen)

async function escenaFinal(tk) {
    if (finalizando) return;
    finalizando = true;
    jugando = false;
    var e = E(), nv = (cfg.niveles || [])[0] || {};
    document.body.classList.add("demo-lock", "en-cinematica");
    var cine = e.cinematica();
    ponerEn("fuera");
    await Promise.all([pausa(600).then(function () { return irA("demo", 2200); }), pausa(1200)]);
    if (!sigue(tk)) return;
    celebrarPjs();
    var ci = nv.cierre || {};
    await decir(ci.texto, ci.voz === "zeus" ? "zeus" : "zoe", 7000);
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
    cfg = JSON.parse(leer("config.json?v=20261209a"));
    var crudo = leer("../../../intro.json");
    introCfg = crudo ? JSON.parse(crudo) : { personajes: [] };
    introCfg.conversacion = txt().conversacion || [];
    if (!cfg.accesibilidad) cfg.accesibilidad = {};
    dialogoIntro();
    if (window.TextoVoz && TextoVoz.iniciar) TextoVoz.iniciar(cfg, introCfg, { obtenerAudioFondo: function () { return audioFondo; }, volumenFondo: volMusica() });
    menus();
    aplicarAcc();

    // escena3d.js es un módulo (se evalúa diferido): se espera a que defina window.EscenaRadar antes de usarla
    escenaLista = esperarEscena().then(function (Esc) {
        if (!Esc) { console.warn("[Radar] escena3d.js no definió EscenaRadar"); return false; }
        Esc.al("correcto", alCorrecto);
        Esc.al("incorrecto", alIncorrecto);
        Esc.al("altavoz", alAltavoz);
        Esc.al("ayuda", alAyuda);
        Esc.al("demoAcierto", alDemoAcierto);
        return Promise.resolve(Esc.montar($("escenario"), cfg)).then(function (ok) {
            if (!ok) console.warn("[Radar] la escena no se pudo montar");
            if (ok) Esc.ayudaAutomatica(acc().ayudaAutomatica !== false);
            return ok;
        });
    });
    requestAnimationFrame(colocarEnMundo);

    var on = function (id, fn) { var b = $(id); if (b) b.addEventListener("click", fn); };
    on("btn-empecemos", empecemos);
    on("btn-omitir-intro3d", omitirIntro);
    on("btn-continuar-intro3d", function (ev) { ev.preventDefault(); trasIntro(); });
    on("btn-comenzar", alComenzar);
    window.addEventListener("victory-continue", trasIntro);
    window.addEventListener("resize", function () { if (E()) E().reacomodar(); });
    document.addEventListener("touchmove", function (ev) { if (!ev.target.closest(".panel-flotante")) ev.preventDefault(); }, { passive: false });
    window.addEventListener("pagehide", function () { if (window.SonidosRadar) SonidosRadar.detenerTodo(); if (window.TextoVoz && TextoVoz.vaciar) TextoVoz.vaciar(); });
    window.__PEDNIA_PARAR_AUDIO__ = function () { callar(); if (window.SonidosRadar) SonidosRadar.detenerTodo(); musica(false); };
    document.addEventListener("visibilitychange", function () {
        var e = E();
        if (document.visibilityState !== "visible") { if (e) e.pausar(true); return; }
        if (e) e.pausar(false);
        if (!audioListo) return;
        if (window.SonidosRadar) SonidosRadar.reanudar();
        if (window.VolumenPolimotor && VolumenPolimotor.refrescar) VolumenPolimotor.refrescar();
        musica(true);
    });

    // pruebas por URL: ?nivel=N (salta al nivel N), ?sindemo=1, ?final=1
    var q = new URLSearchParams(location.search);
    if (q.get("nivel") || q.get("final")) {
        setTimeout(function () {
            if (q.get("final")) {
                escenaLista.then(function () {
                    document.body.classList.remove("esperando-inicio");
                    $("pantalla-inicio").hidden = true;
                    cerrarIntro3d();
                    window.__caja.final();
                });
                return;
            }
            window.__caja.entrar(Math.max(0, Math.min(3, Number(q.get("nivel")) - 1 || 0)), q.get("sindemo") === "1");
        }, 300);
    }

    // pruebas: estado y salto directo a un nivel o al final (sin portada, intro ni demo)
    window.__caja = {
        estado: function () { var e = E(); return { actividad: actN + 1, reto: retoN + 1, mecanica: e ? e.mecanica() : null, sorteo: e ? e.reto() : null, estado: e ? e.estado() : null, progreso: e ? e.progreso() : null, jugando: jugando }; },
        entrar: async function (n, sinDemo) {
            var tk = ++turno;
            jugando = true;
            await escenaLista;
            document.body.classList.remove("esperando-inicio", "presentando", "demo-lock");
            $("pantalla-inicio").hidden = true;
            cerrarIntro3d();
            pintarRetos(n || 0);
            ponerEn("fuera");
            if (sinDemo) cfg.accesibilidad.mostrarIntro = false;
            await jugarActividad(tk, n || 0);
        },
        demo: async function (n) {
            var tk = ++turno;
            await escenaLista;
            $("pantalla-inicio").hidden = true;
            document.body.classList.remove("esperando-inicio");
            cerrarIntro3d();
            actN = n || 0;
            await E().escenario(actN);
            await demoConVoz(tk, actual().ayuda || txt().demoTexto, "zoe");
        },
        resolver: function () { return E().probar.resolver(); },
        /** Juega la opción en la posición i (0 a 3, de izquierda a derecha) con el gesto del nivel en curso. */
        elegir: function (i) { return E().probar.elegirPos(i); },
        errar: function (tipo) { return E().probar.errar(tipo); },
        final: function () { return escenaFinal(++turno); }
    };
});
