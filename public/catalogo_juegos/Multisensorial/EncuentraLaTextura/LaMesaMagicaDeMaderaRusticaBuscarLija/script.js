/**
 * ¡La mesa mágica de madera rústica! — flujo del juego (Multisensorial, Encuentra la textura, 5-6 años).
 * Misión: El taller de restauración y texturas. Reto 2 (los datos del reto están en config.json → retos[0]).
 *
 * inicio → intro 3D → PedniaEdad → presentación (el taller y el cartel de carpintería se encienden; Zoe entra, pasa
 * la mano por la mesa, ¡ay, astillas!, prueba con un paño y no sale; Zeus llega y señala la pintura opaca; Zoe pide
 * una herramienta áspera y rugosa mientras se destacan las cinco muestras) → demo automática (no cuenta) →
 * «¡Comenzar a jugar!» → explorar las muestras → llevar una a la mesa (las que no sirven rebotan, con pista) →
 * la lija se queda en la mesa → frotar de lado a lado: sale la pintura y aparece el mapa → última pasada, ¡ding!,
 * el mapa brilla → celebración (una sola vez) → victoria compartida.
 *
 * Aquí no se decide (ReglasTaller, desde la escena) ni se dibuja (EscenaTaller): se enlazan pantallas, voces,
 * Zoe y Zeus (caminan por el taller: su caja .guia-pj se coloca según el mundo de la escena), el estante y el cierre.
 */
"use strict";

var gameConfig = null;
var introConfig = null;
var token = 0;
var partidaIniciada = false;
var jugando = false;
var vozActiva = null;
var vozLibreDesde = 0;
var tPista = null;
var volumenListo = false;
var escenaLista = null;
var audioFondo = null;
var audioIniciado = false;
var finalHecho = false;
var rechazos = 0;
var generalDicha = false;
var invitoLija = false;
var turnoVoz = 0;
var turnoFrase = 0;
var comentados = {};
var etapasDichas = {};
var ultimoAnimo = 0;

function readText(ruta) {
    var x = new XMLHttpRequest();
    x.open("GET", ruta, false);
    x.send();
    return x.status === 200 ? x.responseText : null;
}

function sleep(ms) {
    return new Promise(function (r) { setTimeout(r, ms); });
}

function esc() { return window.EscenaTaller && window.EscenaTaller.listo() ? window.EscenaTaller : null; }
function sfx(nombre) {
    var s = window.SonidosTextura;
    if (!s || !nombre) return;
    if (nombre.indexOf("material:") === 0) { s.material(nombre.slice(9)); return; }
    if (nombre.indexOf("rasc:") === 0) { s.rasc(parseFloat(nombre.slice(5))); return; }
    if (typeof s[nombre] === "function") s[nombre]();
}
function acc() { return gameConfig.accesibilidad || {}; }
function textos() { return gameConfig.textos || {}; }
function juego() { return gameConfig.juego || {}; }
/** El nivel que se juega (config.retos[n]) y lo que pide su fase actual (necesita, dirección, textos…). */
function reto() { var n = esc() ? esc().nivel() : null; return n ? n.reto : ((gameConfig.retos || [])[0] || {}); }
function req() { var n = esc() ? esc().nivel() : null; return n ? n.req : reto(); }
function nivelActual() { var n = esc() ? esc().nivel() : null; return n ? n.nivel : 0; }
function totalNiveles() { return (gameConfig.retos || []).length || 1; }
function material(id) { return (gameConfig.materiales || {})[id] || {}; }
function correcto() { return window.ReglasTaller.correcto(req(), gameConfig.materiales); }
function vivo(tk) { return tk === token; }
function frase(lista, i) {
    if (!Array.isArray(lista)) return lista || "";
    return lista.length ? lista[i % lista.length] : "";
}

// ------------------------------------------------------------------ música de fondo

function volumenMusica() {
    var n = Number(acc().volumenFondo);
    return Math.max(0, Math.min(100, isFinite(n) ? n : 20)) / 100;
}

function musicaFondo(on) {
    if (!on) {
        if (audioFondo) audioFondo.pause();
        return;
    }
    var ruta = gameConfig.audios && gameConfig.audios.fondo;
    if (!ruta) return;
    if (!audioFondo) {
        try {
            audioFondo = new Audio(ruta);
            audioFondo.loop = true;
            audioFondo.volume = volumenMusica();
        } catch (e) {
            audioFondo = null;
            return;
        }
    }
    var p = audioFondo.play();
    if (p && p.catch) p.catch(function () { /* sin gesto todavía o sin archivo */ });
}

// ------------------------------------------------------------------ Zoe y Zeus en el taller

/** Cada personaje vive en el mundo de la escena (x, y = pies); su caja .guia-pj se coloca en cada cuadro. */
var PJ = {
    zoe: { x: -220, y: 566, dy: 0, sel: "#guia .guia-pj" },
    zeus: { x: 99999, y: 566, dy: 0, sel: "#guia-zeus .guia-pj" }
};
var ALTO_PJ = 400;

function guiaDe(pj) {
    var g = pj === "zeus" ? window.Guia3DZeus : window.Guia3D;
    return g && g.listo && g.listo() ? g : null;
}

function colocarPersonajes() {
    var e = esc();
    if (e) {
        var r = e.aPantalla(0, 0), r2 = e.aPantalla(0, 720);
        var escala = (r2.y - r.y) / 720;
        ["zoe", "zeus"].forEach(function (n) {
            var p = PJ[n];
            var caja = document.querySelector(p.sel);
            if (!caja) return;
            var hpx = ALTO_PJ * escala, wpx = hpx * 0.64;
            var pie = e.aPantalla(p.x, p.y + p.dy);
            caja.style.width = Math.round(wpx) + "px";
            caja.style.height = Math.round(hpx) + "px";
            caja.style.left = Math.round(pie.x - wpx / 2) + "px";
            caja.style.top = Math.round(pie.y - hpx) + "px";
        });
    }
    requestAnimationFrame(colocarPersonajes);
}

/** Camina hasta x (mundo) en ms; mira hacia donde va y al llegar mira al frente (o `mirarFin`). */
function caminarA(pj, x, ms, mirarFin) {
    var p = PJ[pj];
    var x0 = p.x;
    var dur = ms || 1500;
    var g = guiaDe(pj);
    if (g) { g.mirar(x > x0 ? "derecha" : "izquierda"); g.caminar(true); }
    var t0 = performance.now();
    return new Promise(function (resolve) {
        var paso = function () {
            var u = Math.min(1, (performance.now() - t0) / dur);
            var k = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
            p.x = x0 + (x - x0) * (0.15 * u + 0.85 * k);
            if (u < 1) { requestAnimationFrame(paso); return; }
            p.x = x;
            var gg = guiaDe(pj);
            if (gg) { gg.caminar(false); gg.mirar(mirarFin == null ? "frente" : mirarFin); }
            resolve();
        };
        requestAnimationFrame(paso);
        setTimeout(function () {
            p.x = x;
            var gg = guiaDe(pj);
            if (gg) { gg.caminar(false); gg.mirar(mirarFin == null ? "frente" : mirarFin); }
            resolve();
        }, dur + 600);
    });
}

/** Saltito vertical (mundo): sube `alto` y vuelve en `ms`. */
function rebotar(pj, alto, ms) {
    var p = PJ[pj];
    var t0 = performance.now();
    return new Promise(function (resolve) {
        var paso = function () {
            var u = Math.min(1, (performance.now() - t0) / ms);
            p.dy = -Math.sin(u * Math.PI) * alto;
            if (u < 1) requestAnimationFrame(paso); else { p.dy = 0; resolve(); }
        };
        requestAnimationFrame(paso);
        setTimeout(function () { p.dy = 0; resolve(); }, ms + 400);
    });
}

function gesto(pj, g) {
    var guia = guiaDe(pj);
    if (guia) guia.gesto(g);
}

function gestoAmbos(g) { gesto("zoe", g); gesto("zeus", g); }

function inclinar(pj, v, ms) {
    var g = guiaDe(pj);
    return g ? g.inclinar(v, ms) : Promise.resolve();
}

// ------------------------------------------------------------------ voces

function plano(texto) {
    return (window.TextoVoz && TextoVoz.textoPlano) ? TextoVoz.textoPlano(texto) : texto;
}

function nube(idCaja, idTexto, texto, visible) {
    var caja = document.getElementById(idCaja);
    var span = document.getElementById(idTexto);
    if (!caja || !span) return;
    if (!texto || !visible) { caja.hidden = true; return; }
    span.textContent = plano(texto);
    caja.hidden = false;
}

function enPantalla(pj) {
    var e = esc();
    var p = PJ[pj];
    if (!e) return false;
    var L = e.layout();
    return p.x > -40 && p.x < L.W + 40;
}

function hablar(texto, pj, gestoNombre) {
    var quien = pj === "zeus" ? "zeus" : "zoe";
    var finalVisible = !document.getElementById("mensaje-final").hidden;
    var visible = enPantalla(quien);
    nube("zoe-nube", "zoe-nube-texto", quien === "zoe" ? texto : "", !finalVisible && enPantalla("zoe"));
    nube("zeus-nube", "zeus-nube-texto", quien === "zeus" ? texto : "", !finalVisible && enPantalla("zeus"));
    if (texto && !finalVisible && !visible) mostrarPista(texto, quien, 3600);
    var guia = guiaDe(quien);
    if (gestoNombre && guia) guia.gesto(gestoNombre);
    var id = quien === "zoe" ? "zoe-nube" : "zeus-nube";
    var quitarNube = function () {
        var span = document.getElementById(id + "-texto");
        if (span && span.textContent === plano(texto)) {
            setTimeout(function () {
                if (span.textContent === plano(texto)) nube(id, id + "-texto", "", false);
            }, 1200);
        }
    };
    if (!texto || gameConfig.mostrarFeedBack === false || typeof TextoVoz === "undefined" || !TextoVoz.hablar) {
        setTimeout(quitarNube, 2600);
        return Promise.resolve();
    }
    if (window.SonidosTextura) window.SonidosTextura.agachar(true);
    if (guia) guia.hablar(true);
    var fin = function () {
        if (guia) guia.hablar(false);
        if (window.SonidosTextura) window.SonidosTextura.agachar(false);
        quitarNube();
    };
    var p = Promise.resolve(TextoVoz.hablar(texto, quien)).then(fin, fin);
    vozActiva = p;
    p.then(function () { if (vozActiva === p) vozActiva = null; });
    return p;
}

/** Espera la voz que suena y luego habla, con tope por si el servidor de voz no responde. */
function decir(texto, pj, gestoNombre, tope) {
    var tk = token;
    var espera = vozActiva ? Promise.race([vozActiva, sleep(900)]) : Promise.resolve();
    return espera.then(function () {
        if (!vivo(tk)) return;
        vozActiva = null;
        return Promise.race([hablar(texto, pj, gestoNombre), sleep(tope || 4000)]);
    });
}

/** Comentario breve en la partida: se omite si ya suena otra voz. */
function decirRapido(texto, pj, gestoNombre) {
    var ahora = Date.now();
    if (!texto || vozActiva || ahora < vozLibreDesde) return false;
    vozLibreDesde = ahora + (Number(juego().vozPausaMs) || 2400);
    hablar(texto, pj, gestoNombre);
    return true;
}

/** Frase importante: corta lo que suene y habla ya. */
function decirYa(texto, pj, gestoNombre) {
    callar();
    vozLibreDesde = Date.now() + (Number(juego().vozPausaMs) || 2400);
    return hablar(texto, pj, gestoNombre);
}

function callar() {
    vozActiva = null;
    if (typeof TextoVoz !== "undefined") {
        if (TextoVoz.vaciar) TextoVoz.vaciar();
        if (TextoVoz.detener) TextoVoz.detener();
    }
    if (window.SonidosTextura) window.SonidosTextura.agachar(false);
}

function mostrarPista(texto, pj, ms) {
    var caja = document.getElementById("pista");
    var p = document.getElementById("pista-texto");
    var im = document.getElementById("pista-cara");
    var nombre = document.getElementById("pista-nombre");
    if (!caja || !p) return;
    p.textContent = plano(texto);
    if (im) im.src = pj === "zeus" ? "../../../img/zeus_normal.gif" : "../../../img/zoe_normal.gif";
    if (nombre) nombre.textContent = pj === "zeus" ? "Zeus" : "Zoe";
    caja.classList.toggle("es-zeus", pj === "zeus");
    caja.hidden = false;
    caja.classList.remove("sale");
    void caja.offsetWidth;
    caja.classList.add("sale");
    clearTimeout(tPista);
    tPista = setTimeout(function () { caja.hidden = true; }, ms || 2600);
}

// ------------------------------------------------------------------ intro 3D

function sincronizarDialogoIntro3d() {
    if (!window.INTRO_CONFIG) return;
    if (!window.INTRO_CONFIG.dialogo) window.INTRO_CONFIG.dialogo = {};
    var conversacion = textos().conversacion || [];
    var personajesCfg = window.INTRO_CONFIG.personajes || [];
    var cols = window.INTRO_CONFIG.dialogo.colores || {};
    window.INTRO_CONFIG.dialogo.lineas = conversacion.map(function (linea) {
        var indice = Number(linea.personaje);
        var def = personajesCfg[isFinite(indice) ? indice : 0] || {};
        var id = def.id || (indice === 1 ? "zoe" : "zeus");
        return {
            personaje: id,
            nombre: id === "zoe" ? "Zoe" : "Zeus",
            color: cols[id] || (id === "zoe" ? "#8ec5ff" : "#f0c14d"),
            texto: plano(linea.texto)
        };
    });
}

function mostrarIntro3d() {
    var root = document.getElementById("intro3d-root");
    if (!root) { setTimeout(empezarJuegoTrasIntro, 400); return; }
    root.hidden = false;
    document.body.classList.add("intro3d-activa");
    window.dispatchEvent(new CustomEvent("intro3d-start"));
}

function destruirIntro3d() {
    document.body.classList.remove("intro3d-activa");
    var root = document.getElementById("intro3d-root");
    if (!root) return;
    root.hidden = true;
    if (window.__introPhaser) {
        try { window.__introPhaser.destroy(true); } catch (e) { /* noop */ }
        window.__introPhaser = null;
    }
    if (typeof window.__intro3dDispose === "function") window.__intro3dDispose();
}

function omitirIntro3d() {
    if (introCerrada) return;
    var root = document.getElementById("intro3d-root");
    if (!root || root.hidden) { empezarJuegoTrasIntro(); return; }
    window.dispatchEvent(new CustomEvent("intro3d-omitir"));
}

var introCerrada = false;
function empezarJuegoTrasIntro() {
    if (introCerrada) return;
    introCerrada = true;
    if (typeof TextoVoz !== "undefined" && TextoVoz.detener) TextoVoz.detener();
    destruirIntro3d();
    if (esc()) esc().reacomodar();
    iniciarPartida();
}

function empecemosJuego() {
    var pantalla = document.getElementById("pantalla-inicio");
    if (!pantalla || pantalla.hidden) return;
    if (typeof TextoVoz !== "undefined" && TextoVoz.desbloquear) TextoVoz.desbloquear();
    if (window.SonidosTextura) window.SonidosTextura.desbloquear();
    audioIniciado = true;
    musicaFondo(true);
    if (!volumenListo && window.VolumenPolimotor && VolumenPolimotor.iniciar) {
        volumenListo = true;
        VolumenPolimotor.iniciar({
            sonidos: window.SonidosTextura,
            fondoPorDefecto: acc().volumenFondo || 20,
            efectosPorDefecto: 85
        });
    }
    sincronizarDialogoIntro3d();
    if (typeof TextoVoz !== "undefined" && TextoVoz.precargar) TextoVoz.precargar();
    pantalla.classList.add("is-out");
    mostrarIntro3d();
    var oculto = false;
    var ocultar = function () {
        if (oculto) return;
        oculto = true;
        pantalla.hidden = true;
        document.body.classList.remove("esperando-inicio");
    };
    pantalla.addEventListener("animationend", function (ev) {
        if (ev.animationName === "inicioDisuelve") ocultar();
    });
    setTimeout(ocultar, 1250);
}

function iniciarPartida() {
    if (window.PedniaEdad) {
        PedniaEdad.iniciarNivel({
            niveles: gameConfig.niveles || [],
            elegirManual: elegirNivel,
            onElegido: function () { iniciarJuego(); }
        });
        return;
    }
    iniciarJuego();
}

function elegirNivel() {
    var botones = "";
    (gameConfig.niveles || []).forEach(function (n) {
        botones += '<div class="col-12 text-center mb-2"><button type="button" class="btn btn-success btn-eleccion" onclick="confirmarNivel(\'' + n.id + '\')">' +
            "<strong>" + n.edad + "</strong><br><small>" + n.titulo + "</small></button></div>";
    });
    var titulo = textos().eligeNivel || "Elige tu edad";
    if (typeof TextoVoz !== "undefined") TextoVoz.hablar(titulo, "zoe");
    if (window.Swal) {
        Swal.fire({
            title: titulo,
            html: '<hr><div class="row justify-content-center">' + botones + "</div><hr>",
            showConfirmButton: false,
            allowOutsideClick: false,
            allowEscapeKey: false,
            heightAuto: false,
            scrollbarPadding: false,
            width: 420
        });
    } else {
        iniciarJuego();
    }
}

function confirmarNivel() {
    if (window.Swal) Swal.close();
    iniciarJuego();
}
window.confirmarNivel = confirmarNivel;

// ------------------------------------------------------------------ accesibilidad y menús

function aplicarAccesibilidad() {
    document.body.classList.toggle("alto-contraste", !!acc().altoContraste);
    document.body.classList.toggle("sin-progreso", acc().mostrarProgreso === false);
    var esp = Number(acc().letterSpacing);
    document.documentElement.style.setProperty("--letter-spacing", (isFinite(esp) ? esp : 1) + "px");
}

function setPanel(id, abierto) {
    var panel = document.getElementById(id + "-panel");
    var btn = document.getElementById("btn-" + id);
    if (!panel || !btn) return;
    panel.hidden = !abierto;
    btn.setAttribute("aria-expanded", abierto ? "true" : "false");
}

function pintarMenuAcc() {
    var ops = document.getElementById("menu-acc-ops");
    if (!ops) return;
    ops.innerHTML = "";
    var opciones = [
        { key: "mostrarFeedBack", label: "Voces y mensajes" },
        { key: "altoContraste", label: "Alto contraste" },
        { key: "mostrarIntro", label: "Mostrar demostración" },
        { key: "ayudaAutomatica", label: "Ayuda visual" }
    ];
    opciones.forEach(function (op) {
        var lab = document.createElement("label");
        lab.className = "panel-op";
        lab.innerHTML = "<input type=\"checkbox\"> <span>" + op.label + "</span>";
        var input = lab.querySelector("input");
        input.checked = op.key === "mostrarFeedBack" ? gameConfig.mostrarFeedBack !== false : !!acc()[op.key];
        input.addEventListener("change", function () {
            if (op.key === "mostrarFeedBack") gameConfig.mostrarFeedBack = input.checked;
            else gameConfig.accesibilidad[op.key] = input.checked;
            if (!input.checked && op.key === "mostrarFeedBack") callar();
            if (op.key === "ayudaAutomatica" && esc()) {
                esc().ayudaAutomatica(input.checked);
                if (!input.checked) esc().pista(null);
            }
            aplicarAccesibilidad();
        });
        ops.appendChild(lab);
    });
}

function enlazarMenus() {
    var on = function (id, fn) {
        var b = document.getElementById(id);
        if (b) b.addEventListener("click", fn);
    };
    on("btn-menu-acc", function () { setPanel("menu-acc", document.getElementById("menu-acc-panel").hidden); setPanel("menu-vol", false); });
    on("btn-cerrar-menu-acc", function () { setPanel("menu-acc", false); });
    on("btn-menu-vol", function () { setPanel("menu-vol", document.getElementById("menu-vol-panel").hidden); setPanel("menu-acc", false); });
    on("btn-cerrar-menu-vol", function () { setPanel("menu-vol", false); });
    pintarMenuAcc();
}

// ------------------------------------------------------------------ estante: reto, etapa, herramienta y mapa

var ETAPAS = ["Observa", "Explora las herramientas", "¡Herramienta lista!", "Lijando…", "¡Restaurado!"];

function pintarEtapa(estado) {
    var R = window.ReglasTaller;
    var i = R.etapa(estado);
    var info = esc() ? esc().lijado() : null;
    var n = esc() ? esc().nivel() : null;
    // en la segunda fase (la lija fina) el estante no vuelve atrás: sigue en «lijando»
    if (n && n.fase > 0 && i > 0 && i < 3) i = 3;
    // al lijar, la barra avanza con lo que se quita en todo el nivel (nunca retrocede)
    var extra = i === 3 && info ? Math.min(1, info.total) : 0;
    var lleno = document.getElementById("estante-relleno");
    if (lleno) lleno.style.width = Math.min(100, (i + extra) / 4 * 100) + "%";
    document.querySelectorAll("#estante .etapa").forEach(function (el, k) {
        el.classList.toggle("hecha", k < i || (k === 4 && i === 4));
        el.classList.toggle("actual", k === i && i < 4);
    });
    var txt = document.getElementById("estante-etapa");
    if (txt) txt.textContent = ETAPAS[i] || "";
    var vit = document.getElementById("estante-vitrina");
    if (vit) vit.classList.toggle("restaurado", i === 4);
    document.body.dataset.estado = estado;
}

/** Icono de la herramienta seleccionada (arriba): color y nombre de la última muestra tocada. */
function pintarHerramienta(id, lista) {
    var caja = document.getElementById("estante-herramienta");
    if (!caja) return;
    var m = material(id);
    var mues = caja.querySelector(".herr-muestra");
    var nom = caja.querySelector(".herr-nombre");
    caja.dataset.material = id || "";
    if (mues) mues.style.background = id ? (m.color || "#fff") : "";
    if (nom) nom.textContent = id ? (m.nombre || id) : "?";
    caja.classList.toggle("lista", !!lista);
    caja.classList.remove("pop");
    void caja.offsetWidth;
    caja.classList.add("pop");
}

// ------------------------------------------------------------------ la mano de la demo

function demoConMano(e, tk, tipo) {
    var T = window.PedniaTutorial;
    var mano = null;
    var mover = function (x, y, fase) {
        if (!vivo(tk) || !T) return;
        if (!mano || !mano.isConnected) {
            mano = T.crearMano();
            mano.style.transition = "none";
        }
        var p = e.aPantalla(x, y);
        T.faseMano(mano, fase === "presiona" ? "presionar" : "viajar");
        mano.style.transition = fase === "aparece" ? "none" : "transform 220ms ease-out";
        T.puntaManoEn(mano, p.x, p.y);
    };
    var quitar = function () {
        if (T && T.quitarManos) T.quitarManos();
        mano = null;
    };
    return (tipo === "direccion" ? e.demoDireccion(mover) : e.demo(mover)).then(quitar, quitar);
}

// ------------------------------------------------------------------ presentación narrativa

/** El taller se enciende, Zoe examina la mesa (astillas, paño), Zeus la observa y Zoe pide la herramienta. */
async function presentar(tk) {
    var e = esc();
    var L = e.layout();
    var M = L.mesa;
    var r = reto();
    e.estado("presentacion-taller");
    PJ.zeus.x = L.W + 160;
    PJ.zoe.x = -180;
    await e.presentarTaller();
    if (!vivo(tk)) return;
    document.body.classList.add("sin-titulo");
    // Zoe entra caminando y se acerca a la mesa
    e.estado("entrada-zoe");
    await caminarA("zoe", M.xf0 - 40, 2200, 0.75);
    if (!vivo(tk)) return;
    // pasa la mano por la superficie… ¡ay!
    e.estado("presentacion-mesa");
    inclinar("zoe", 0.9, 500);
    await e.manoEnMesa();
    if (!vivo(tk)) return;
    inclinar("zoe", 0, 300);
    gesto("zoe", "susto");
    rebotar("zoe", 26, 420);
    await decir(r.zoeAy, "zoe", null, 3500);
    if (!vivo(tk)) return;
    await e.senalarDeterioro();
    if (!vivo(tk)) return;
    // intenta limpiarla con un paño: la pintura vieja no sale
    inclinar("zoe", 0.7, 400);
    await e.pano();
    if (!vivo(tk)) return;
    inclinar("zoe", 0, 300);
    gesto("zoe", "triste");
    await decir(r.zoePano, "zoe", null, 3500);
    if (!vivo(tk)) return;
    // Zeus llega, observa la mesa y señala la pintura opaca
    await caminarA("zeus", L.zeusX, 1900, -0.6);
    if (!vivo(tk)) return;
    e.destacar(true, "mesa");
    await decir(r.zeusObserva, "zeus", "senala", 6000);
    e.destacar(false);
    if (!vivo(tk)) return;
    // Zoe mira las herramientas: la cámara destaca las cinco muestras
    e.estado("explicacion");
    await caminarA("zoe", L.zoeX, 1500, 0.42);
    if (!vivo(tk)) return;
    gesto("zoe", "mira");
    e.destacar(true, "bandejas");
    await decir(r.zoePresenta, "zoe", "senala", 12000);
    e.destacar(false);
    if (!vivo(tk)) return;
    var gz = guiaDe("zeus");
    if (gz) gz.mirar(-0.42);
}

async function iniciarJuego() {
    if (partidaIniciada) return;
    partidaIniciada = true;
    aplicarAccesibilidad();
    var tk = ++token;
    if (escenaLista) await escenaLista;
    var e = esc();
    if (!e || !vivo(tk)) return;
    document.body.classList.add("demo-lock", "presentando");
    e.entrada(false);
    e.ayudaAutomatica(acc().ayudaAutomatica !== false);
    try {
        await presentar(tk);
        if (!vivo(tk)) return;
        document.body.classList.remove("presentando");
        pintarEtapa("explicacion");
        if (acc().mostrarIntro !== false) {
            var habla = decir(textos().demoTexto, "zoe", "senala", 9000);
            var demoMano = demoConMano(e, tk);
            var demo = Promise.all([demoMano, habla]);
            if (window.PedniaOmitirDemo) {
                var omitida = null;
                var alOmitir = new Promise(function (r) { omitida = r; });
                await window.PedniaOmitirDemo.esperar(Promise.race([demo, alOmitir.then(function () { return demoMano; })]), function () {
                    e.cancelarDemo();
                    callar();
                    omitida();
                });
            } else await demo;
            if (!vivo(tk)) return;
        }
    } catch (err) {
        console.warn("[Taller] presentación", err);
    }
    document.body.classList.remove("demo-lock", "presentando");
    var sigue = await esperarBoton(tk, textos().botonComenzar || "¡Comenzar a jugar!");
    if (!vivo(tk) || !sigue) return;
    empezarExploracion();
}

function empezarExploracion() {
    var e = esc();
    jugando = true;
    document.body.classList.add("jugando");
    e.estado("exploracion");
    pintarEtapa("exploracion");
    e.entrada(true);
    decir(req().zoePregunta, "zoe", "senala", 7000);
}

/** Lo que se reinicia al empezar un nivel o una fase (voces dichas, pistas, invitación). */
function reiniciarRonda() {
    finalHecho = false;
    generalDicha = false;
    invitoLija = false;
    rechazos = 0;
    etapasDichas = {};
    ultimoAnimo = Date.now();
    pintarHerramienta(null, false);
}

/** Estante: etiqueta, nombre e indicador del nivel. */
function pintarNivel() {
    var r = reto();
    var poner = function (id, v) { var el = document.getElementById(id); if (el && v) el.textContent = v; };
    poner("estante-etq", (r.etiqueta || "NIVEL") + " / " + totalNiveles());
    poner("estante-nombre", r.nombre);
    poner("estante-indicador", r.indicador);
}

/** Cartel grande «¡NIVEL n!» con el nombre del nivel. */
function mostrarCartel(etiqueta, titulo, sub, ms) {
    var c = document.getElementById("cartel");
    if (!c) return sleep(ms || 2200);
    document.getElementById("cartel-etiqueta").textContent = etiqueta || "";
    document.getElementById("cartel-titulo").textContent = titulo || "";
    document.getElementById("cartel-sub").textContent = sub || "";
    c.hidden = false;
    c.classList.remove("entra");
    void c.offsetWidth;
    c.classList.add("entra");
    return sleep(ms || 2200).then(function () { c.hidden = true; });
}

/** Paso al nivel n (2, 3 o 4): cartel, objeto nuevo, Zoe y Zeus lo presentan, demo de la dirección y a jugar. */
async function presentarNivel(tk, n) {
    var e = esc();
    document.body.classList.add("demo-lock");
    jugando = false;
    e.entrada(false);
    await e.cargarNivel(n);
    if (!vivo(tk)) return;
    reiniciarRonda();
    pintarNivel();
    pintarEtapa("presentacion-mesa");
    var r = reto();
    sfx("aparece");
    await mostrarCartel((r.etiqueta || "NIVEL") + " DE " + totalNiveles(), r.nombre, r.herramienta, 2300);
    if (!vivo(tk)) return;
    e.destacar(true, "mesa");
    gesto("zoe", "senala");
    await decir(r.zoePresenta, "zoe", "senala", 9000);
    e.destacar(false);
    if (!vivo(tk)) return;
    var habla = decir(r.zeusExplica, "zeus", "senala", 9000);
    if (acc().mostrarIntro !== false) {
        var demo = Promise.all([demoConMano(e, tk, "direccion"), habla]);
        if (window.PedniaOmitirDemo) {
            await window.PedniaOmitirDemo.esperar(demo, function () { e.cancelarDemo(); callar(); });
        } else await demo;
    } else await habla;
    if (!vivo(tk)) return;
    document.body.classList.remove("demo-lock", "celebrando");
    gesto("zoe", "mira");
    e.destacar(true, "bandejas");
    setTimeout(function () { if (esc()) esc().destacar(false); }, 1800);
    empezarExploracion();
}

/** El botón único (#comenzar-wrap): «¡Comenzar a jugar!». */
function esperarBoton(tk, texto) {
    return new Promise(function (resolve) {
        var wrap = document.getElementById("comenzar-wrap");
        var btn = document.getElementById("btn-comenzar");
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
        var alClick = function () { sfx("boton"); cerrar(vivo(tk)); };
        btn.addEventListener("click", alClick);
        var vigia = setInterval(function () { if (!vivo(tk)) cerrar(false); }, 200);
    });
}

// ------------------------------------------------------------------ eventos de la escena

var tMirar = null;
/** Zeus mira con curiosidad la muestra (gira hacia la cinta) y vuelve. */
function zeusCurioso(primera) {
    var g = guiaDe("zeus");
    if (!g) return;
    g.mirar(-0.95);
    if (primera) g.gesto("piensa");
    clearTimeout(tMirar);
    tMirar = setTimeout(function () { var gg = guiaDe("zeus"); if (gg) gg.mirar(-0.42); }, 1600);
}

function alExplora(info) {
    if (!jugando || !info) return;
    zeusCurioso(info.primera);
    var lj = esc() ? esc().lijado() : null;
    if (!lj || !lj.descubierto) pintarHerramienta(info.id, false);
    if (info.correcta && lj && !lj.descubierto) {
        // la lija: primero su comentario (granitos) y luego la invitación a llevarla a la mesa
        if (!comentados[info.id] && info.primera) {
            comentados[info.id] = true;
            vozLibreDesde = 0;
            decirRapido(material(info.id).comentario, "zoe", "risa");
            setTimeout(invitarLija, 3400);
        } else invitarLija();
        return;
    }
    if (info.primera && !comentados[info.id]) {
        var pj = turnoVoz++ % 2 ? "zeus" : "zoe";
        if (decirRapido(material(info.id).comentario, pj, "piensa")) comentados[info.id] = true;
    }
}

function invitarLija() {
    var lj = esc() ? esc().lijado() : null;
    if (invitoLija || !jugando || (lj && lj.descubierto)) return;
    invitoLija = true;
    gesto("zoe", "celebra");
    decirYa(req().zoeInvita, "zoe", "senala");
}

function alRechazo(info) {
    if (!jugando || !info) return;
    var pista = window.ReglasTaller.pista(req(), generalDicha, info.id, gameConfig.materiales);
    if (pista.general) generalDicha = true;
    rechazos++;
    gesto("zeus", "no");
    decirYa(pista.texto, "zoe", "piensa");
    var tras = Number(juego().pistaBrilloTras) || 2;
    var lj = esc() ? esc().lijado() : null;
    if (rechazos >= tras && acc().ayudaAutomatica !== false && esc() && lj && !lj.descubierto) esc().pista(correcto());
}

function alDescubierto(info) {
    if (!jugando) return;
    invitoLija = true;
    pintarHerramienta(info && info.id, true);
    gestoAmbos("celebra");
    pintarEtapa("herramienta-preparada");
    decirYa(req().zeusLijar, "zeus", "senala");
}

/** Cada avance del lijado: estante, voces de las etapas del mapa y ánimo de Zoe y Zeus. */
function alLijado(info) {
    if (!info) return;
    pintarEtapa(info.estado);
    if (!jugando) return;
    var etapas = req().etapasMapa || [];
    for (var i = 0; i < etapas.length; i++) {
        var et = etapas[i];
        if (info.p >= et.desde && !etapasDichas[i]) {
            etapasDichas[i] = true;
            vozLibreDesde = 0;
            if (!decirRapido(et.texto, et.pj, et.pj === "zoe" ? "senala" : "aplaude")) etapasDichas[i] = false;
            return;
        }
    }
    var ahora = Date.now();
    if (ahora - ultimoAnimo > 9000) {
        ultimoAnimo = ahora;
        var pj = turnoVoz++ % 2 ? "zeus" : "zoe";
        decirRapido(frase(textos().lijadoBien, turnoFrase++), pj, "aplaude");
    } else if (Math.random() < 0.3) gesto(Math.random() < 0.5 ? "zeus" : "zoe", "si");
}

/** Frota en el eje que no es (cofre: de arriba abajo; mesa y puerta: de lado a lado). */
function alDireccion(info) {
    if (!jugando) return;
    vozLibreDesde = 0;
    var t = req().ayudaDireccion || (info && info.direccion === "v" ? "¡De arriba abajo!" : textos().ayudaDireccionH);
    decirRapido(t, "zeus", "senala");
}

function alFuera() {
    if (!jugando) return;
    decirRapido(textos().ayudaLijarFuera, "zeus", "senala");
}

function alToqueVacio() {
    if (!jugando) return;
    vozLibreDesde = 0;
    var lj = esc() ? esc().lijado() : null;
    decirRapido(lj && lj.descubierto ? textos().ayudaLijar : textos().ayudaSinMaterial, "zoe", "senala");
}

function alAyuda(info) {
    if (!jugando || acc().ayudaAutomatica === false) return;
    vozLibreDesde = 0;
    var t = textos();
    var texto = info && info.descubierto ? (info.manchas && reto().ayudaMancha ? reto().ayudaMancha : t.ayudaLijar) : (comentados[correcto()] ? t.ayudaArrastrar : t.ayudaExplorar);
    decirRapido(texto, info && info.descubierto ? "zeus" : "zoe", "senala");
}

function alEstado(estado) {
    pintarEtapa(estado);
}

/**
 * El lijado llegó al umbral (una sola vez por nivel y fase). Si al nivel le queda otra fase (la puerta), la lija
 * gruesa vuelve a su bandeja y se busca la fina. Si no: última pasada, ¡ding!, el grabado brilla, Zeus y Zoe
 * celebran y se pasa al nivel siguiente; después del último, la victoria.
 */
async function alCompleto(info) {
    if (!jugando || finalHecho) return;
    finalHecho = true;
    jugando = false;
    var tk = token;
    var e = esc();
    var r = reto();
    var L = e.layout();
    var M = L.sup || L.mesa;
    callar();
    document.body.classList.add("demo-lock", "celebrando");
    e.entrada(false);
    e.pista(null);
    if (info && info.ultima === false) {
        try {
            gestoAmbos("aplaude");
            await e.lijadoFinal();
            if (!vivo(tk)) return;
            await decir(req().finFase || "", "zoe", "senala", 6000);
            if (!vivo(tk)) return;
            await e.siguienteFase();
            if (!vivo(tk)) return;
            reiniciarRonda();
        } catch (err) {
            console.warn("[Taller] fase", err);
        }
        document.body.classList.remove("demo-lock", "celebrando");
        jugando = true;
        e.entrada(true);
        pintarEtapa("exploracion");
        e.destacar(true, "bandejas");
        setTimeout(function () { if (esc()) esc().destacar(false); }, 1800);
        decir(req().zoePregunta, "zoe", "senala", 7000);
        return;
    }
    var ultimoNivel = nivelActual() >= totalNiveles() - 1;
    try {
        gestoAmbos("aplaude");
        await e.lijadoFinal();
        if (!vivo(tk)) return;
        pintarEtapa("revelado-final");
        await e.revelarMapa();
        if (!vivo(tk)) return;
        pintarEtapa("revelado-final");
        gesto("zeus", "celebra");
        await decir(r.zeusFinal, "zeus", "celebra", 8000);
        if (!vivo(tk)) return;
        // Zoe se acerca, se sorprende y señala el grabado
        await caminarA("zoe", Math.max(L.zoeX, Math.min(M.xf0, M.xb0) - 50), 1300, 0.8);
        if (!vivo(tk)) return;
        gesto("zoe", "susto");
        await rebotar("zoe", 40, 500);
        gesto("zoe", "senala");
        await decir(r.zoeMapa, "zoe", "senala", 7000);
        if (!vivo(tk)) return;
        if (!ultimoNivel) {
            // fiesta corta y al nivel siguiente
            e.fiesta(true);
            sfx("acierto");
            gestoAmbos("celebra");
            await decir(r.zeusSiguiente, "zeus", "celebra", 5000);
            if (!vivo(tk)) return;
            await sleep(600);
            e.fiesta(false);
            await caminarA("zoe", L.zoeX, 1000, 0.42);
            if (!vivo(tk)) return;
            await presentarNivel(tk, nivelActual() + 1);
            return;
        }
        e.estado("celebracion");
        e.fiesta(true);
        sfx("acierto");
        gestoAmbos("celebra");
        await sleep(1400);
        if (!vivo(tk)) return;
        e.estado("reto-completado");
        sfx("fanfarria");
        mostrarMensajeFinal(true);
        gesto("zoe", "final");
        await decir(textos().cierre, "zoe", "final", 8000);
        if (!vivo(tk)) return;
        await decir(textos().finalZeus, "zeus", "risa", 5000);
        await sleep(1500);
    } catch (err) {
        console.warn("[Taller] final", err);
    }
    if (!vivo(tk)) return;
    mostrarMensajeFinal(false);
    document.body.classList.remove("demo-lock");
    mostrarVictoria();
}

function mostrarMensajeFinal(on) {
    var caja = document.getElementById("mensaje-final");
    if (!caja) return;
    if (on) {
        document.getElementById("mensaje-final-titulo").textContent = textos().finalTitulo || "¡MUY BIEN!";
        document.getElementById("mensaje-final-sub").textContent = textos().finalSub || "";
        nube("zoe-nube", "zoe-nube-texto", "", false);
        nube("zeus-nube", "zeus-nube-texto", "", false);
    }
    caja.hidden = !on;
}

function mostrarVictoria() {
    var caja = document.getElementById("final");
    var texto = document.getElementById("texto_final");
    if (texto) texto.textContent = textos().victoria || "¡RESTAURADOR MÁGICO!";
    if (esc()) esc().fiesta(false);
    if (caja) {
        caja.hidden = false;
        caja.style.display = "block";
    }
    if (typeof iniciarSecuenciaVictoria === "function") iniciarSecuenciaVictoria();
}

// ------------------------------------------------------------------ arranque

document.addEventListener("DOMContentLoaded", function () {
    gameConfig = JSON.parse(readText("config.json?v=20261130r"));
    var introCrudo = readText("../../../intro.json");
    introConfig = introCrudo ? JSON.parse(introCrudo) : { personajes: [] };
    introConfig.conversacion = textos().conversacion || [];
    if (!gameConfig.accesibilidad) gameConfig.accesibilidad = {};
    sincronizarDialogoIntro3d();
    if (typeof TextoVoz !== "undefined" && TextoVoz.iniciar) {
        TextoVoz.iniciar(gameConfig, introConfig, {
            obtenerAudioFondo: function () { return audioFondo; },
            volumenFondo: volumenMusica()
        });
    }
    var t = textos();
    var r = reto();
    var poner = function (id, v) { var el = document.getElementById(id); if (el && v) el.textContent = v; };
    poner("titulo-juego-kicker", t.tituloJuego);
    poner("titulo-juego-nombre", t.tituloIntro);
    poner("estante-etq", (r.etiqueta || "NIVEL 1") + " / " + ((gameConfig.retos || []).length || 1));
    poner("estante-nombre", r.nombre);
    poner("estante-indicador", r.indicador);
    enlazarMenus();
    aplicarAccesibilidad();

    var E = window.EscenaTaller;
    if (E) {
        E.al("explora", alExplora);
        E.al("rechazo", alRechazo);
        E.al("descubierto", alDescubierto);
        E.al("lijado", alLijado);
        E.al("completo", alCompleto);
        E.al("fuera", alFuera);
        E.al("direccion", alDireccion);
        E.al("toqueVacio", alToqueVacio);
        E.al("ayuda", alAyuda);
        E.al("estado", alEstado);
        E.al("arrastre", function () { var g = guiaDe("zeus"); if (g) g.mirar(-0.9); });
        E.al("sonido", function (n) { sfx(n); });
        escenaLista = E.montar(document.getElementById("escenario"), gameConfig).then(function (ok) {
            if (!ok) console.warn("[Taller] la escena no se pudo montar");
            return ok;
        });
    }
    requestAnimationFrame(colocarPersonajes);

    var on = function (id, fn) {
        var b = document.getElementById(id);
        if (b) b.addEventListener("click", fn);
    };
    on("btn-empecemos", empecemosJuego);
    on("btn-omitir-intro3d", omitirIntro3d);
    on("btn-continuar-intro3d", function (ev) { ev.preventDefault(); empezarJuegoTrasIntro(); });
    window.addEventListener("victory-continue", empezarJuegoTrasIntro);
    window.addEventListener("resize", function () { if (esc()) esc().reacomodar(); });
    window.addEventListener("pagehide", function () {
        if (window.SonidosTextura) window.SonidosTextura.detenerTodo();
        if (typeof TextoVoz !== "undefined" && TextoVoz.vaciar) TextoVoz.vaciar();
    });
    window.__PEDNIA_PARAR_AUDIO__ = function () {
        callar();
        if (window.SonidosTextura) window.SonidosTextura.detenerTodo();
        musicaFondo(false);
    };
    document.addEventListener("visibilitychange", function () {
        var e = esc();
        if (document.visibilityState !== "visible") { if (e) e.pausar(true); return; }
        if (e) e.pausar(false);
        if (!audioIniciado) return;
        if (window.SonidosTextura && window.SonidosTextura.reanudar) window.SonidosTextura.reanudar();
        if (window.VolumenPolimotor && VolumenPolimotor.refrescar) VolumenPolimotor.refrescar();
        musicaFondo(true);
    });
    // pruebas: estado del reto
    window.__taller = {
        PJ: PJ,
        iniciar: iniciarJuego,
        estado: function () {
            var e = esc();
            var n = e ? e.nivel() : null;
            return { nivel: n ? n.nivel + 1 : null, fase: n ? n.fase : null, estado: e ? e.estado() : null, lijado: e ? e.lijado() : null, jugando: jugando, rechazos: rechazos, finalHecho: finalHecho };
        }
    };
});
