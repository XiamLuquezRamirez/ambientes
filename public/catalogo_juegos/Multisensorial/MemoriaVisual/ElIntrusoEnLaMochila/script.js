/**
 * El Picnic de los Recuerdos — Multisensorial, Percepción visual, Memoria visual, 3-4 años.
 *
 * Un picnic en un parque mágico con Zoe y Zeus. Arriba, la guirnalda con cuatro insignias (una por actividad) y bajo cada
 * una, cuatro puntitos (sus desafíos). Cuatro actividades de memoria visual, cada una con 4 desafíos sorteados por
 * ReglasPicnic (reglas.js) y una demo automática con objetos de práctica:
 *   1 ¡El Intruso en la Mochila!        reconocer lo nuevo (el desafío 1 es el original: manzana, pelota, carro + oso).
 *   2 ¿Quién se Escondió?                la servilleta mágica esconde uno; tocar la tarjeta del que falta.
 *   3 ¡Los Objetos Cambiaron de Lugar!   la mariposa los lleva a burbujas; arrastrar (o tocar y tocar) a su círculo.
 *   4 ¡Recuerda el Orden del Picnic!     llegan uno a uno a la cesta; ponerlos en las ranuras en el mismo orden.
 * Errores amables (sin perder nada); a los 2 errores, ayuda visual. Entre actividades se pasa sola a la siguiente.
 *
 * Aquí no se dibuja (EscenaPicnic, escena.js) ni se decide (ReglasPicnic): se enlazan voces, Zoe y Zeus en 3D, botones,
 * insignias y el cierre. Pruebas: ?actividad=N, ?desafio=N, ?sindemo=1, ?final=1 y window.__picnic.
 */"use strict";

var cfg = null;
var introCfg = null;
var turno = 0;
var jugando = false;
var vozEnCurso = null;
var audioFondo = null;
var audioListo = false;
var volumenIniciado = false;
var escenaLista = null;
var finalizando = false;
var fase = "nada";            // nada | presentacion | memoria | ocultar | revelar | elegir | acierto | final
var retoN = 0, insigniasGanadas = 0;
var retoActual = null;
var esperarAcierto = null;
var avisoAyuda = 0;

function leer(ruta) {
    var x = new XMLHttpRequest();
    x.open("GET", ruta, false);
    x.send(null);
    return x.status >= 200 && x.status < 300 ? x.responseText : "";
}
function pausa(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function E() { return window.EscenaPicnic && window.EscenaPicnic.listo && window.EscenaPicnic.listo() ? window.EscenaPicnic : null; }
function txt() { return cfg.textos || {}; }
function acc() { return cfg.accesibilidad || {}; }
function ajustes() { return cfg.juego || {}; }
function retos() { return cfg.retos || []; }
function sigue(tk) { return tk === turno; }
function $(id) { return document.getElementById(id); }
function snd() { return window.SonidosPicnic || null; }
function barajar(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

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
/** Baja la música de fondo mientras suena el suspenso de la mochila (y la vuelve a subir). */
var nivelMusica = null;
function musicaBaja(on) {
    if (!audioFondo) return;
    if (on) { if (nivelMusica == null) nivelMusica = audioFondo.volume; audioFondo.volume = nivelMusica * 0.35; }
    else if (nivelMusica != null) { audioFondo.volume = nivelMusica; nivelMusica = null; }
}

// ------------------------------------------------------------------ elementos sobre el mundo (personajes y globo)

var MUNDO_W = 1600, MUNDO_H = 900;

/*
 * Zoe y Zeus (personajes-3d.js). x = centro de los pies en el mundo; SUELO_PJ = suelo (césped junto al mantel).
 * Zoe se pone junto a la mochila para presentarla y luego se aparta a la izquierda; Zeus acompaña a la derecha.
 */
var ALTO_PJ = 330, ANCHO_PJ = 204, SUELO_PJ = 812;
var LUGAR = {
    fuera: { zoe: -170, zeus: 1770 },
    mochila: { zoe: 520, zeus: 1350 },
    lado: { zoe: 250, zeus: 1350 },
    escondido: { zoe: 240, zeus: 1380 },
    lugares: { zoe: 240, zeus: 1390 },
    orden: { zoe: 220, zeus: 1380 },
    final: { zoe: 460, zeus: 1140 }
};
var MIRA = { izq: 0.4, der: -0.4 };
var PJ = { zoe: { x: LUGAR.fuera.zoe, mira: MIRA.izq }, zeus: { x: LUGAR.fuera.zeus, mira: MIRA.der } };
var quienHabla = "zoe";
var GLOBO_ANCHO = 420;
var CENTRO_LIBRE = [640, 960];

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
    var g = window.PjPicnic && window.PjPicnic[quien];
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
    // el globo nunca tapa el centro (la mochila y la fila de juguetes): se corre al lado de quien habla
    if (izq + GLOBO_ANCHO > CENTRO_LIBRE[0] && izq < CENTRO_LIBRE[1]) izq = x < MUNDO_W / 2 ? CENTRO_LIBRE[0] - GLOBO_ANCHO : CENTRO_LIBRE[1];
    izq = Math.max(10, Math.min(MUNDO_W - GLOBO_ANCHO - 10, izq));
    var base = SUELO_PJ - ALTO_PJ + 20;
    if (!enEscena) { var z = e.zonaGlobo ? e.zonaGlobo() : { x: 20, base: 330 }; izq = z.x; base = z.base; }
    var g = $("globo");
    if (g && g.classList.contains("sin-cola") !== !enEscena) g.classList.toggle("sin-cola", !enEscena);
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
    // aunque el modelo aún esté cargando: así, si termina a mitad del recorrido, entra caminando
    var g = window.PjPicnic && window.PjPicnic[quien];
    if (g) { g.mirar(x > x0 ? 1 : -1); g.caminar(true, Math.abs(x - x0) / (dur / 1000)); }
    var t0 = performance.now();
    return new Promise(function (resolve) {
        var hecho = false;
        var fin = function () {
            if (hecho) return;
            hecho = true;
            p.x = x;
            var gg = window.PjPicnic && window.PjPicnic[quien];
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
/** Zoe y Zeus se despiden y salen de la escena (solo explican el primer desafío de cada nivel). */
function salirPjs(tk) {
    if (PJ.zoe.x < -90 && PJ.zeus.x > MUNDO_W + 90) return Promise.resolve();
    gestoPj("zoe", "saluda"); gestoPj("zeus", "saluda");
    return pausa(500).then(function () { return sigue(tk) ? irA("fuera", 1500) : null; });
}
function gestoPj(quien, nombre) { var g = pj3d(quien); if (g) g.gesto(nombre); }
function celebrarPjs() { gestoPj("zoe", "celebra"); gestoPj("zeus", "celebra"); }

// ------------------------------------------------------------------ voces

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
    if (cfg.mostrarFeedBack === false || !window.TextoVoz || !TextoVoz.hablar) { setTimeout(limpiar, 2400); return pausa(Math.min(3200, 700 + plano(texto).length * 45)); }
    var g = pj3d(quien);
    if (g) g.hablar(true);
    if (snd()) snd().agachar(true);
    var p = Promise.resolve(TextoVoz.hablar(texto, quien)).then(limpiar, limpiar);
    vozEnCurso = p;
    p.then(function () { if (vozEnCurso === p) vozEnCurso = null; });
    return p;
}
/** Habla cuando termine la voz anterior (nunca se superponen), con tope de tiempo. */
function decir(texto, quien, tope) {
    var tk = turno;
    var antes = vozEnCurso ? Promise.race([vozEnCurso, pausa(900)]) : Promise.resolve();
    return antes.then(function () {
        if (!sigue(tk)) return;
        vozEnCurso = null;
        return Promise.race([hablar(texto, quien), pausa(tope || 4500)]);
    });
}
/** Corta lo que se esté diciendo y habla ya (respuestas al toque). */
function decirYa(texto, quien) {
    callar();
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
        VolumenPolimotor.iniciar({ sonidos: window.SonidosPicnic, fondoPorDefecto: acc().volumenFondo || 20, efectosPorDefecto: 85 });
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
    on("btn-nombres", escucharNombres);
    on("btn-ayuda", function () { if ($("btn-ayuda").classList.contains("apagado")) { negar("btn-ayuda"); return; } ayudaVisual(false); });
    var ops = $("menu-acc-ops");
    if (!ops) return;
    [
        { k: "mostrarFeedBack", l: "Voces y mensajes" },
        { k: "altoContraste", l: "Alto contraste" },
        { k: "ayudaAutomatica", l: "Ayuda automática" }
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

/** Cambia de fase y deja el botón de repetir activo solo cuando hay una instrucción que repetir. */
function ponerFase(f) {
    fase = f;
    ["btn-repetir", "btn-nombres", "btn-ayuda"].forEach(function (id) {
        var b = $(id);
        if (!b) return;
        var activo = f === "elegir" || (id === "btn-repetir" && f === "presentacion");
        b.classList.toggle("apagado", !activo);
        b.setAttribute("aria-disabled", activo ? "false" : "true");
    });
}
function pulsar(id) { var b = $(id); if (b) { b.classList.remove("pulsa"); void b.offsetWidth; b.classList.add("pulsa"); } }
function negar(id) { var b = $(id); if (b) { b.classList.remove("niega"); void b.offsetWidth; b.classList.add("niega"); } }
function latir(id) { var b = $(id); if (b) { b.classList.remove("late"); void b.offsetWidth; b.classList.add("late"); setTimeout(function () { b.classList.remove("late"); }, 3200); } }
function bloquear(on) { document.body.classList.toggle("demo-lock", !!on); }

function repetir() {
    var b = $("btn-repetir"), V = (retoActual && retoActual.voces) || {};
    if (!b || b.classList.contains("apagado")) { negar("btn-repetir"); return; }
    pulsar("btn-repetir");
    if (fase === "presentacion") { gestoPj("zoe", "senala"); decirYa(V.presentacion, "zoe"); }
    else if (fase === "elegir") {
        var p = preguntaActual || { texto: V.pregunta, quien: "zoe" };
        gestoPj(p.quien, "senala"); decirYa(p.texto, p.quien);
        if (E()) E().recordar();
    }
}

// ------------------------------------------------------------------ partida: 4 actividades × 4 desafíos

/** Registro: id de config.retos → función que juega UN desafío ya sorteado (resuelve true al resolverlo). */
var RETOS = {
    intruso: desafioIntruso,
    escondido: desafioEscondido,
    lugares: desafioLugares,
    orden: desafioOrden
};
var DEMOS = { intruso: demoIntruso, escondido: demoEscondido, lugares: demoLugares, orden: demoOrden };
var desafio = null, desafioN = 0, erroresDesafio = 0, erroresPorId = {}, colocados = 0, preguntaActual = null;

// ---- textos con el nombre del objeto
function catObj(id) { return ((ajustes().catalogo || {})[id]) || { nombre: id, art: "el" }; }
function conArt(id) { var c = catObj(id); return c.art + " " + c.nombre; }
function frase(t, id, extra) {
    if (!t) return "";
    if (id) {
        var o = conArt(id);
        t = t.split("{Obj}").join(o.charAt(0).toUpperCase() + o.slice(1)).split("{obj}").join(o).split("{lo}").join(catObj(id).art === "la" ? "la" : "lo");
    }
    Object.keys(extra || {}).forEach(function (k) { t = t.split("{" + k + "}").join(extra[k]); });
    return t;
}
function lista(ids) {
    var n = ids.map(conArt);
    return n.length > 1 ? n.slice(0, -1).join(", ") + " y " + n[n.length - 1] : (n[0] || "");
}
function catalogoIds() { var c = ajustes().catalogo || {}; return Object.keys(c).filter(function (id) { return !c[id].practica; }); }
function preguntar(texto, quien) { preguntaActual = { texto: texto, quien: quien || "zoe" }; gestoPj(quien || "zoe", "senala"); return decirYa(texto, quien || "zoe"); }
function params() { try { return new URLSearchParams(location.search); } catch (e) { return { get: function () { return null; } }; } }

async function arrancar() {
    var tk = ++turno;
    await escenaLista;
    var e = E();
    if (!e) { console.warn("[Picnic] la escena no está lista; no se puede arrancar"); return; }
    if (!sigue(tk)) return;
    jugando = true;
    insigniasGanadas = 0;
    var desde = Math.max(0, Math.min(3, (Number(params().get("actividad")) || 1) - 1));
    e.insignias(desde);
    insigniasGanadas = desde;
    for (var i = 0; i < 4; i++) e.puntosDesafio(i, i < desde ? 4 : 0);
    ponerEn("fuera");
    if (params().get("final") === "1") { e.insignias(4); escenaFinal(tk); return; }
    await jugarRetos(tk, desde);
}

async function jugarRetos(tk, desde) {
    for (var i = desde; i < retos().length; i++) {
        var r = retos()[i], fn = r && !r.pendiente ? RETOS[r.id] : null;
        if (!fn) break;                     // actividad sin función: se cierra aquí
        retoN = i;
        retoActual = r;
        var ok = await jugarActividad(tk, r, i, fn);
        if (!ok || !sigue(tk)) return;
        await ganarInsignia(tk, i);
        if (!sigue(tk)) return;
        if (i < retos().length - 1) { await pasarDeNivel(tk); if (!sigue(tk)) return; }
    }
    escenaFinal(tk);
}

/** Una actividad: decorado, letrero, demo automática y sus 4 desafíos sorteados. */
async function jugarActividad(tk, r, i, fn) {
    var e = E();
    ponerFase("presentacion");
    bloquear(true);
    e.entrada(false);
    e.decorado(r.id);
    await Promise.all([letrero(r, 2400), irA(r.id === "intruso" ? "lado" : r.id, 1600)]);
    if (!sigue(tk)) return false;
    if (acc().mostrarIntro !== false && params().get("sindemo") !== "1" && DEMOS[r.id]) await correrDemo(tk, DEMOS[r.id]);
    if (!sigue(tk)) return false;
    var previo = null, des = r.desafios || [];
    var desdeK = Math.max(0, Math.min(3, (Number(params().get("desafio")) || 1) - 1));
    if (i !== Math.max(0, (Number(params().get("actividad")) || 1) - 1)) desdeK = 0;
    if (desdeK > 0) await salirPjs(tk);
    for (var k = desdeK; k < des.length; k++) {
        desafioN = k;
        desafio = window.ReglasPicnic.sortear(r.id, des[k], k, previo, Math.random, catalogoIds());
        desafio.d = des[k];
        erroresDesafio = 0; erroresPorId = {}; colocados = 0; preguntaActual = null;
        var ok = await fn(tk, r, desafio, k);
        if (!ok || !sigue(tk)) return false;
        e.puntosDesafio(i, k + 1, true);
        previo = desafio;
        await pausa(500);
        if (k < des.length - 1) { await e.despejar(); if (!sigue(tk)) return false; }
    }
    return true;
}

/** Entre niveles: Zoe celebra la insignia y el juego pasa solo al siguiente (sin botón que esperar). */
async function pasarDeNivel(tk) {
    ponerFase("continuar");
    bloquear(true);
    await Promise.race([decir(txt().insignia, "zoe", 4500), pausa(4500)]);
    if (!sigue(tk)) return;
    await pausa(600);
    if (sigue(tk) && E()) await E().despejar();
}

async function ganarInsignia(tk, i) {
    var e = E();
    if (!e || i >= (Number(ajustes().espaciosProgreso) || 4)) return;
    ponerFase("insignia");
    bloquear(true);
    e.entrada(false);
    await e.insignia(i);
    if (!sigue(tk)) return;
    insigniasGanadas = i + 1;
    celebrarPjs();
    await pausa(500);
}

function letrero(r, ms) {
    var c = $("letrero");
    if (!c) return pausa(0);
    $("letrero-etq").textContent = r.etiqueta || "";
    $("letrero-titulo").textContent = r.nombre || "";
    c.style.setProperty("--color-reto", r.color || "#e8590c");
    c.hidden = false;
    c.classList.remove("entra"); void c.offsetWidth; c.classList.add("entra");
    decir(r.nombre, "zoe", 3500);
    return pausa(ms || 2400).then(function () { c.hidden = true; });
}

/** Deja al niño jugar el desafío hasta que se resuelva. */
function turnoDelNino() {
    var e = E();
    ponerFase("elegir");
    e.fase("elegir");
    e.entrada(true);
    bloquear(false);
    return new Promise(function (res) { esperarAcierto = res; });
}
function resolver() { var r = esperarAcierto; esperarAcierto = null; if (r) r(true); }

// ------------------------------------------------------------------ actividad 1: ¡El Intruso en la Mochila!

async function desafioIntruso(tk, r, s, k) {
    var e = E(), V = r.voces || {}, g = s.guardados;
    ponerFase("presentacion");
    bloquear(true);
    e.entrada(false);
    e.prepararIntruso(g);
    if (k === 0) { await irA("mochila", 1400); if (!sigue(tk)) return false; }
    if (k === 0) { gestoPj("zoe", "saluda"); gestoPj("zeus", "saluda"); }
    var vz = decirYa(k === 0 ? V.presentacion : V.presentacionOtra, "zoe");
    await pausa(1300);
    if (!sigue(tk)) return false;
    gestoPj("zoe", "senala");
    e.senalarMochila();
    await e.abrir(false);
    await Promise.race([vz, pausa(8000)]);
    if (!sigue(tk)) return false;
    if (k === 0) { await salirPjs(tk); if (!sigue(tk)) return false; }

    // memoria: entran uno a uno y Zoe los nombra; nada se oculta antes de nombrarlos todos
    ponerFase("memoria");
    var t0 = Date.now(), memoria = Number(r.memoriaMs) || 7000;
    for (var j = 0; j < g.length; j++) {
        var t = j === 0 ? V.guardarPrimero : (j === g.length - 1 ? V.guardarUltimo : V.guardarMedio);
        gestoPj("zoe", "senala");
        await Promise.all([e.guardar(g[j], j), nombrarLuego(frase(t, g[j]), 450)]);
        if (!sigue(tk)) return false;
    }
    if (vozEnCurso) await Promise.race([vozEnCurso, pausa(2500)]);
    await pausa(Math.max(Number(ajustes().margenMemoriaMs) || 1500, memoria - (Date.now() - t0)));
    if (!sigue(tk)) return false;

    // ocultamiento
    ponerFase("ocultar");
    await e.cerrar();
    if (!sigue(tk)) return false;
    musicaBaja(true);
    gestoPj("zeus", "espera");
    await e.saltitos(Math.max(1, Number(ajustes().saltitos) || 2));
    musicaBaja(false);
    if (!sigue(tk)) return false;

    // revelación
    ponerFase("revelar");
    var rev = e.revelar(s.fila, s.intruso);
    setTimeout(function () { if (sigue(tk)) { gestoPj("zoe", "sorpresa"); gestoPj("zeus", "sorpresa"); } }, 2600);
    await rev;
    if (!sigue(tk)) return false;
    gestoPj("zeus", "duda");
    await Promise.race([preguntar(V.pregunta, "zoe"), pausa(11000)]);
    if (!sigue(tk)) return false;
    return turnoDelNino();
}

/** Zoe nombra el juguete que entra (sin pisar la voz anterior). */
function nombrarLuego(texto, ms) { return pausa(ms).then(function () { return decir(texto, "zoe", 3200); }); }

// ------------------------------------------------------------------ actividad 2: ¿Quién se Escondió?

async function desafioEscondido(tk, r, s, k) {
    var e = E(), V = r.voces || {};
    ponerFase("presentacion");
    bloquear(true);
    e.entrada(false);
    e.prepararEscondido(s.mesa.length);
    await e.ponerEnMesa(s.mesa);
    if (!sigue(tk)) return false;
    var t0 = Date.now();
    gestoPj("zoe", "senala");
    await Promise.race([decirYa(V.presentacion, "zoe"), pausa(5000)]);
    if (!sigue(tk)) return false;
    if (k === 0) { await salirPjs(tk); if (!sigue(tk)) return false; }
    // Zeus pasa la lupa y nombra cada objeto despacio
    for (var j = 0; j < s.mesa.length; j++) {
        gestoPj("zeus", "senala");
        await Promise.all([e.lupaSobre(j), decir(frase(V.nombrar, s.mesa[j]), "zeus", 3000)]);
        if (!sigue(tk)) return false;
    }
    e.lupaACasa();
    await pausa(Math.max(Number(ajustes().margenMemoriaMs) || 1500, (Number(r.memoriaMs) || 6000) - (Date.now() - t0)));
    if (!sigue(tk)) return false;
    if (s.d && s.d.parpadeo) {
        decirYa(V.parpadeo, "zoe");
        await e.parpadeo();
        await pausa(600);
        if (!sigue(tk)) return false;
    }
    // la servilleta mágica esconde uno
    ponerFase("ocultar");
    gestoPj("zeus", "sorpresa");
    decirYa(V.servilleta, "zoe");
    musicaBaja(true);
    await e.servilleta(s.hueco);
    musicaBaja(false);
    if (!sigue(tk)) return false;
    gestoPj("zoe", "sorpresa");
    await Promise.race([preguntar(V.pregunta, "zoe"), pausa(8000)]);
    if (!sigue(tk)) return false;
    await e.mostrarOpciones(s.opciones);
    if (!sigue(tk)) return false;
    return turnoDelNino();
}

// ------------------------------------------------------------------ actividad 3: ¡Los Objetos Cambiaron de Lugar!

function siguienteSinLugar() {
    var e = E(), sc = e && e.probar ? e.probar.escena() : null;
    if (!sc || !desafio) return null;
    var ids = desafio.espera.filter(function (id) { return sc.obj[id] && sc.obj[id].estado === "suelto"; });
    return ids[0] || null;
}
async function desafioLugares(tk, r, s, k) {
    var e = E(), V = r.voces || {}, donde = (r.donde || {})[s.forma] || [];
    ponerFase("presentacion");
    bloquear(true);
    e.entrada(false);
    e.prepararLugares(s.forma, s.objetos.length);
    await e.ponerEnLugares(s.objetos);
    if (!sigue(tk)) return false;
    var t0 = Date.now();
    gestoPj("zoe", "senala");
    await Promise.race([decirYa(V.presentacion, "zoe"), pausa(5000)]);
    if (!sigue(tk)) return false;
    if (k === 0) { await salirPjs(tk); if (!sigue(tk)) return false; }
    for (var j = 0; j < s.objetos.length; j++) {
        gestoPj("zeus", "senala");
        await Promise.all([e.senalarLugar(j), decir(frase(V.nombrar, s.objetos[j], { donde: donde[j] || "aquí" }), "zeus", 3200)]);
        if (!sigue(tk)) return false;
    }
    await pausa(Math.max(Number(ajustes().margenMemoriaMs) || 1500, (Number(r.memoriaMs) || 6000) - (Date.now() - t0)));
    if (!sigue(tk)) return false;
    ponerFase("ocultar");
    gestoPj("zoe", "sorpresa");
    decirYa(V.cambio, "zoe");
    await e.mariposaCambio(s.espera);
    if (!sigue(tk)) return false;
    var primero = siguienteSinLugar() || s.espera[0];
    await Promise.race([preguntar(frase(V.pregunta, primero), "zeus"), pausa(7000)]);
    if (!sigue(tk)) return false;
    return turnoDelNino();
}

// ------------------------------------------------------------------ actividad 4: ¡Recuerda el Orden del Picnic!

async function desafioOrden(tk, r, s, k) {
    var e = E(), V = r.voces || {}, n = s.secuencia.length;
    var ms = s.rapido ? (Number(ajustes().secuenciaRapidaMs) || 2400) : (Number(ajustes().secuenciaMs) || 3000);
    ponerFase("presentacion");
    bloquear(true);
    e.entrada(false);
    e.prepararOrden(n);
    gestoPj("zoe", "senala");
    await Promise.race([decirYa(V.presentacion, "zoe"), pausa(5000)]);
    if (!sigue(tk)) return false;
    if (k === 0) { await salirPjs(tk); if (!sigue(tk)) return false; }
    ponerFase("memoria");
    for (var j = 0; j < n; j++) {
        var id = s.secuencia[j], t = j === 0 ? V.primero : (j === n - 1 ? V.final : V.despues);
        await e.llegar(id, j);
        if (!sigue(tk)) return false;
        var t0 = Date.now();
        await decir(frase(t, id), "zoe", 3500);
        await pausa(Math.max(300, ms - (Date.now() - t0)));
        if (!sigue(tk)) return false;
        await e.aCesta(id);
        if (!sigue(tk)) return false;
    }
    ponerFase("ocultar");
    await e.cerrarCesta();
    gestoPj("zeus", "sorpresa");
    await Promise.race([decirYa(V.ocultar, "zoe"), pausa(5000)]);
    if (!sigue(tk)) return false;
    await e.sacarABandeja(s.bandeja);
    if (!sigue(tk)) return false;
    preguntaActual = { texto: V.ocultar, quien: "zoe" };
    return turnoDelNino();
}

// ------------------------------------------------------------------ respuestas del niño

function contarError(id) {
    erroresDesafio++;
    erroresPorId[id] = (erroresPorId[id] || 0) + 1;
    return erroresPorId[id];
}

/** Actividades 1 y 2: el niño tocó un objeto o una tarjeta. */
function alElegido(d) {
    var e = E(), r = retoActual || {}, V = r.voces || {}, s = desafio;
    if (!jugando || fase !== "elegir" || !e || !d || !s) return;
    var tk = turno;
    if (window.ReglasPicnic.validar(s, { id: d.id }) === "acierto") {
        ponerFase("acierto");
        e.entrada(false);
        bloquear(true);
        celebrarPjs();
        var vz = decirYa(frase(V.acierto, d.id), "zoe");
        var anim = s.actividad === "escondido" ? e.aciertoEscondido(d.id, s.hueco) : e.acierto(d.id);
        Promise.all([anim, Promise.race([vz, pausa(6000)])]).then(function () { if (sigue(tk)) resolver(); });
        return;
    }
    gestoPj("zoe", "duda");
    if (s.actividad === "escondido") gestoPj("zoe", "senala");
    decirYa(frase(V.error, d.id), "zoe");
    e.error(d.id);
    if (contarError(d.id) === 1 && erroresDesafio >= (Number(ajustes().erroresAyuda) || 2)) ayudaVisual(true);
}

/** Actividades 3 y 4: el niño soltó un objeto en un lugar. */
function alColocar(d) {
    var e = E(), r = retoActual || {}, V = r.voces || {}, s = desafio;
    if (!jugando || fase !== "elegir" || !e || !d || !s) { if (e && d) e.rebotar(d.id, false); return; }
    var tk = turno;
    if (window.ReglasPicnic.validar(s, d) === "acierto") {
        colocados++;
        var total = (s.objetos || s.secuencia).length, fin = colocados >= total;
        gestoPj("zoe", "celebra");
        var t;
        if (s.actividad === "orden") t = d.ranura === 0 ? V.aciertoPrimero : (d.ranura === total - 1 ? V.aciertoFinal : V.aciertoDespues);
        else t = V.acierto;
        if (fin) { ponerFase("acierto"); e.entrada(false); bloquear(true); }
        var vz = decirYa(frase(t, d.id), "zoe");
        e.encajar(d.id, d.destino).then(async function () {
            if (!sigue(tk)) return;
            if (!fin) {
                if (s.actividad === "lugares") { var sig = siguienteSinLugar(); if (sig) { await Promise.race([vz, pausa(4000)]); if (sigue(tk) && fase === "elegir") preguntar(frase(V.pregunta, sig), "zeus"); } }
                return;
            }
            await Promise.race([vz, pausa(4000)]);
            celebrarPjs();
            if (s.actividad === "orden") await e.completarOrden();
            await Promise.race([decirYa(V.fin, "zoe"), pausa(4000)]);
            if (sigue(tk)) resolver();
        });
        return;
    }
    gestoPj("zoe", "duda");
    decirYa(frase(V.error, d.id), s.actividad === "lugares" ? "zeus" : "zoe");
    e.rebotar(d.id, true);
    var n = contarError(d.id);
    if (n >= (Number(ajustes().erroresAyuda) || 2)) {
        var bien = s.actividad === "orden" ? s.secuencia.indexOf(d.id) : s.objetos.indexOf(d.id);
        setTimeout(function () { if (E()) E().pista(bien); }, 700);
    }
    if (s.actividad === "orden" && erroresDesafio === 1) latir("btn-ayuda");
}

/** Ayuda visual de cada actividad (botón de la bombilla o tras varios errores). */
async function ayudaVisual(auto) {
    var e = E(), r = retoActual || {}, V = r.voces || {}, s = desafio;
    if (!e || !s || fase !== "elegir") return;
    if (!auto) pulsar("btn-ayuda");
    gestoPj("zeus", "senala");
    decirYa(V.ayuda, "zoe");
    if (s.actividad === "intruso") await e.fantasmas(e.sitiosAyuda(s.guardados), 1800);
    else if (s.actividad === "escondido") await e.fantasmas(e.sitiosAyuda(s.mesa), 1500);
    else if (s.actividad === "lugares") await e.fantasmas(e.sitiosAyuda(s.objetos), 1500, 400);
    else await e.verOtraVez(s.secuencia);
}

/** Zoe nombra otra vez lo que está en pantalla y cada objeto da un saltito. */
function escucharNombres() {
    var e = E(), s = desafio;
    if (!e || !s || fase !== "elegir") { negar("btn-nombres"); return; }
    pulsar("btn-nombres");
    var sc = e.probar.escena(), ids = Object.keys(sc.obj).filter(function (id) { return sc.obj[id].toca; });
    if (!ids.length) return;
    gestoPj("zoe", "senala");
    decirYa(frase(txt().nombres || "Mira: {lista}.", null, { lista: lista(ids) }), "zoe");
    e.recordar();
}

function alAyuda() {
    if (!jugando || fase !== "elegir") return;
    if (Date.now() - avisoAyuda < 15000 || vozEnCurso) return;
    avisoAyuda = Date.now();
    repetir();
}

// ------------------------------------------------------------------ demos automáticas (objetos de práctica)

async function correrDemo(tk, fn) {
    var e = E(), omit = false, alOmitir, pOmit = new Promise(function (r) { alOmitir = r; });
    bloquear(true);
    e.entrada(false);
    ponerFase("demo");
    var c = window.PedniaOmitirDemo ? PedniaOmitirDemo.mostrar(function () { omit = true; callar(); alOmitir(); }) : null;
    var paso = function (p) { return Promise.race([Promise.resolve(p), pOmit]).then(function () { if (omit || !sigue(tk)) throw "omitida"; }); };
    try { await paso(decirYa(txt().demo, "zoe")); await fn(e, paso); await paso(pausa(500)); }
    catch (err) { if (err !== "omitida") console.warn("[Picnic] demo", err); }
    if (c) c.ocultar();
    e.manoOcultar();
    if (omit) await pausa(1300);
    await e.despejar();
}
async function demoIntruso(e, paso) {
    e.prepararIntruso(["gorra", "cuchara"]);
    await paso(e.abrir(false));
    await paso(e.guardar("gorra", 0));
    await paso(e.guardar("cuchara", 1));
    await paso(e.cerrar());
    await paso(e.saltitos(1));
    await paso(e.revelar(["gorra", "zapato", "cuchara"], "zapato"));
    await paso(e.demoTocar("gorra"));
    await paso(e.error("gorra"));
    await paso(e.demoTocar("zapato"));
    e.manoOcultar();
    await paso(e.acierto("zapato"));
}
async function demoEscondido(e, paso) {
    e.prepararEscondido(3);
    await paso(e.ponerEnMesa(["gorra", "cuchara", "zapato"]));
    await paso(pausa(900));
    await paso(e.servilleta(1));
    await paso(e.mostrarOpciones(["tambor", "cuchara", "cometa"]));
    await paso(e.demoTocar("tambor"));
    await paso(e.error("tambor"));
    await paso(e.demoTocar("cuchara"));
    e.manoOcultar();
    await paso(e.aciertoEscondido("cuchara", 1));
}
async function demoLugares(e, paso) {
    e.prepararLugares("linea2", 2);
    await paso(e.ponerEnLugares(["gorra", "zapato"]));
    await paso(pausa(900));
    await paso(e.mariposaCambio(["zapato", "gorra"]));
    await paso(e.demoLlevar("gorra", 1));
    await paso(e.rebotar("gorra", true));
    await paso(e.demoLlevar("gorra", 0));
    await paso(e.encajar("gorra", 0));
    await paso(e.demoLlevar("zapato", 1));
    await paso(e.encajar("zapato", 1));
}
async function demoOrden(e, paso) {
    e.prepararOrden(2);
    await paso(e.llegar("gorra", 0)); await paso(pausa(900)); await paso(e.aCesta("gorra"));
    await paso(e.llegar("zapato", 1)); await paso(pausa(900)); await paso(e.aCesta("zapato"));
    await paso(e.cerrarCesta());
    await paso(e.sacarABandeja(["zapato", "gorra"]));
    await paso(e.demoLlevar("zapato", 0));
    await paso(e.rebotar("zapato", true));
    await paso(e.demoLlevar("gorra", 0));
    await paso(e.encajar("gorra", 0));
    await paso(e.demoLlevar("zapato", 1));
    await paso(e.encajar("zapato", 1));
    await paso(e.completarOrden());
}

// ------------------------------------------------------------------ cierre (escena breve, sin resumen, y cortinilla)

async function escenaFinal(tk) {
    if (finalizando) return;
    finalizando = true;
    jugando = false;
    ponerFase("final");
    var e = E(), nv = (cfg.niveles || [])[0] || {};
    bloquear(true);
    document.body.classList.add("en-cinematica");
    if (e) e.entrada(false);
    globo("");
    if (e) await Promise.race([Promise.resolve(e.despejar()), pausa(2500)]);
    await irA("final", 1400);
    if (!sigue(tk)) return;
    celebrarPjs();
    var cine = e ? Promise.resolve(e.celebrarFinal()).catch(function () { /* nada */ }) : Promise.resolve();
    var ci = nv.cierre || {};
    await decir(ci.texto, ci.voz === "zeus" ? "zeus" : "zoe", 9000);
    if (!sigue(tk)) return;
    await cine;
    if (!sigue(tk)) return;
    gestoPj("zoe", "final");
    gestoPj("zeus", "final");
    await pausa(900);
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
    cfg = JSON.parse(leer("config.json?v=20261210c"));
    var crudo = leer("../../../intro.json");
    introCfg = crudo ? JSON.parse(crudo) : { personajes: [] };
    introCfg.conversacion = txt().conversacion || [];
    if (!cfg.accesibilidad) cfg.accesibilidad = {};
    dialogoIntro();
    if (window.TextoVoz && TextoVoz.iniciar) TextoVoz.iniciar(cfg, introCfg, { obtenerAudioFondo: function () { return audioFondo; }, volumenFondo: volMusica() });
    menus();
    aplicarAcc();
    ponerFase("nada");

    var Esc = window.EscenaPicnic;
    if (Esc) {
        Esc.al("elegido", alElegido);
        Esc.al("ayuda", alAyuda);
        Esc.al("colocar", alColocar);
        escenaLista = Esc.montar($("escenario"), cfg).then(function (ok) {
            if (!ok) console.warn("[Picnic] la escena no se pudo montar");
            if (ok) Esc.ayudaAutomatica(acc().ayudaAutomatica !== false);
            return ok;
        });
    } else {
        console.warn("[Picnic] falta escena.js (EscenaPicnic)");
        escenaLista = Promise.resolve(false);
    }
    requestAnimationFrame(colocarEnMundo);

    // gestos de espera de vez en cuando mientras el niño piensa
    setInterval(function () { if (fase === "elegir" && !vozEnCurso) gestoPj(Math.random() < 0.5 ? "zoe" : "zeus", "espera"); }, 9000);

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

    // pruebas: empezar sin portada ni intro, tocar un juguete y ver el estado
    window.__picnic = {
        estado: function () { var e = E(); return { fase: fase, actividad: retoN + 1, desafio: desafioN + 1, sorteo: desafio, insignias: insigniasGanadas, jugando: jugando, escena: e && e.probar ? e.probar.info() : null }; },
        colocar: function (id, i) { alColocar({ id: id, destino: i, lugar: i, ranura: i }); },
        tocar: function (id) { var e = E(); return e && e.probar ? e.probar.tocar(id) : false; },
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
