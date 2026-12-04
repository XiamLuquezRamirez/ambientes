/**
 * El clasificador mágico: ¿suave o áspero? — flujo del juego (Multisensorial, Suave o áspero, 3-4 años).
 * El Laboratorio Mágico de Texturas de Zoe y Zeus, en 4 retos (config.json → retos). Cada reto trae una ronda de
 * objetos (su protagonista y luego suaves y ásperos mezclados) que se exploran con la misma mecánica:
 *   1. rascar:    la hoja de lija; se rasca con el dedo y se arrastra a la trampilla áspera (pule un bloque de madera).
 *   2. presionar: la almohada de nube; se hunde con el dedo y se inclina el balancín hacia el tobogán.
 *   3. lupa:      el tronco; la lupa descubre grietas, nudo, hormiga y granos; se toca un contenedor y la grúa lo lleva.
 *   4. estirar:   la bufanda de lana; se estira del pompón, se enrolla y se lanza deslizando el dedo; abriga a Zoe.
 *
 * inicio → intro 3D → PedniaEdad → apertura (Zeus baja la palanca y el laboratorio se enciende; se puede omitir)
 * → reto 1 (llega la lija, Zeus la presenta, demo sin respuesta) → «¡Comenzar a jugar!» → retos 2-4 (cartel,
 * llegada, demo, a jugar) → cinemática final (desfile, cuatro indicadores, ✓ rosa y ✓ verde, Zoe y Zeus bailan)
 * → «¿Quieres jugar nuevamente?».
 *
 * Aquí no se decide (ReglasLaboratorio, desde la escena) ni se dibuja (EscenaLaboratorio): se enlazan pantallas,
 * voces, Zoe y Zeus 3D (su caja .guia-pj se coloca según el mundo de la escena), el progreso y el cierre. Las voces,
 * la intro 3D y los menús son los del clasificador del peluche (ElPelucheEsponjoso/script.js).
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
var nivelCerrado = false;
var turnoVoz = 0;
var turnoFrase = 0;
var dichos = {};

var PJ = {
    zoe: { x: -9999, y: 502, dy: 0, sel: "#guia .guia-pj" },
    zeus: { x: 99999, y: 502, dy: 0, sel: "#guia-zeus .guia-pj" }
};
var ALTO_PJ = 300;

function readText(ruta) {
    var x = new XMLHttpRequest();
    x.open("GET", ruta, false);
    x.send(null);
    return x.status >= 200 && x.status < 300 ? x.responseText : "";
}
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function esc() { return window.EscenaLaboratorio && window.EscenaLaboratorio.listo() ? window.EscenaLaboratorio : null; }
function sfx(nombre) {
    var s = window.SonidosTextura;
    if (s && typeof s[nombre] === "function") s[nombre]();
}
function acc() { return gameConfig.accesibilidad || {}; }
function textos() { return gameConfig.textos || {}; }
function juego() { return gameConfig.juego || {}; }
function reto() { var n = esc() ? esc().nivel() : null; return n ? n.reto : ((gameConfig.retos || [])[0] || {}); }
function mecanica() { return reto().mecanica || "rascar"; }
function nivelActual() { var n = esc() ? esc().nivel() : null; return n ? n.nivel : 0; }
function totalNiveles() { return (gameConfig.retos || []).length || 1; }
function vivo(tk) { return tk === token; }
function frase(lista, i) {
    if (!lista) return "";
    if (typeof lista === "string") return lista;
    return lista[i % lista.length] || "";
}

// ------------------------------------------------------------------ música de fondo

function volumenMusica() {
    var n = Number(acc().volumenFondo);
    return isFinite(n) ? Math.max(0, Math.min(100, n)) / 100 : 0.2;
}

function musicaFondo(on) {
    if (!audioFondo) {
        var ruta = gameConfig.audios && gameConfig.audios.fondo;
        if (!ruta) return;
        audioFondo = new Audio(ruta);
        audioFondo.loop = true;
        audioFondo.volume = volumenMusica();
    }
    if (!on) { audioFondo.pause(); return; }
    var p = audioFondo.play();
    if (p && p.catch) p.catch(function () { /* sin gesto todavía o sin archivo */ });
}

// ------------------------------------------------------------------ Zoe y Zeus 3D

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
    if (g) { g.mirar(x > x0 ? 1 : -1); g.caminar(true); }
    var t0 = performance.now();
    return new Promise(function (resolve) {
        var listo = false;
        var fin = function () {
            if (listo) return;
            listo = true;
            p.x = x;
            var gg = guiaDe(pj);
            if (gg) { gg.caminar(false); gg.mirar(mirarFin != null ? mirarFin : 0); }
            resolve();
        };
        var paso = function () {
            if (listo) return;
            var k = Math.min(1, (performance.now() - t0) / dur);
            p.x = x0 + (x - x0) * (1 - Math.pow(1 - k, 2));
            if (k >= 1) fin(); else requestAnimationFrame(paso);
        };
        requestAnimationFrame(paso);
        setTimeout(fin, dur + 500);
    });
}

/** Saltito (en el mundo): para celebrar. */
function rebotar(pj, alto, ms) {
    var p = PJ[pj];
    var t0 = performance.now();
    return new Promise(function (resolve) {
        var paso = function () {
            var k = Math.min(1, (performance.now() - t0) / ms);
            p.dy = -Math.sin(k * Math.PI) * alto;
            if (k < 1) requestAnimationFrame(paso); else { p.dy = 0; resolve(); }
        };
        requestAnimationFrame(paso);
        setTimeout(function () { p.dy = 0; resolve(); }, ms + 400);
    });
}

function gesto(pj, g) { var guia = guiaDe(pj); if (guia) guia.gesto(g); }
function gestoAmbos(g) { gesto("zoe", g); gesto("zeus", g); }
function mirar(pj, v) { var g = guiaDe(pj); if (g) g.mirar(v); }

// ------------------------------------------------------------------ voces

function plano(texto) { return (window.TextoVoz && TextoVoz.textoPlano) ? TextoVoz.textoPlano(texto) : texto; }

function nube(idCaja, idTexto, texto, visible) {
    var caja = document.getElementById(idCaja);
    var span = document.getElementById(idTexto);
    if (!caja || !span) return;
    if (texto) span.textContent = plano(texto);
    caja.hidden = !visible || !texto;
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
    var finalVisible = document.body.classList.contains("en-cinematica");
    var visible = enPantalla(quien);
    nube("zoe-nube", "zoe-nube-texto", quien === "zoe" ? texto : "", !finalVisible && enPantalla("zoe"));
    nube("zeus-nube", "zeus-nube-texto", quien === "zeus" ? texto : "", !finalVisible && enPantalla("zeus"));
    if (texto && !visible) mostrarPista(texto, quien, 3600);
    var guia = guiaDe(quien);
    if (gestoNombre && guia) guia.gesto(gestoNombre);
    var id = quien === "zoe" ? "zoe-nube" : "zeus-nube";
    var quitarNube = function () {
        var span = document.getElementById(id + "-texto");
        if (span && span.textContent === plano(texto)) {
            setTimeout(function () { if (span.textContent === plano(texto)) nube(id, id + "-texto", "", false); }, 1200);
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
        return { personaje: id, nombre: id === "zoe" ? "Zoe" : "Zeus", color: cols[id] || (id === "zoe" ? "#8ec5ff" : "#f0c14d"), texto: plano(linea.texto) };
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
        VolumenPolimotor.iniciar({ sonidos: window.SonidosTextura, fondoPorDefecto: acc().volumenFondo || 20, efectosPorDefecto: 85 });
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
    pantalla.addEventListener("animationend", function (ev) { if (ev.animationName === "inicioDisuelve") ocultar(); });
    setTimeout(ocultar, 1250);
}

function iniciarPartida() {
    if (window.PedniaEdad) {
        PedniaEdad.iniciarNivel({ niveles: gameConfig.niveles || [], elegirManual: elegirNivel, onElegido: function () { iniciarJuego(); } });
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
        Swal.fire({ title: titulo, html: '<hr><div class="row justify-content-center">' + botones + "</div><hr>", showConfirmButton: false, allowOutsideClick: false, allowEscapeKey: false, heightAuto: false, scrollbarPadding: false, width: 420 });
    } else iniciarJuego();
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
    [
        { key: "mostrarFeedBack", label: "Voces y mensajes" },
        { key: "altoContraste", label: "Alto contraste" },
        { key: "mostrarIntro", label: "Mostrar demostración" },
        { key: "ayudaAutomatica", label: "Ayuda visual" }
    ].forEach(function (op) {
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
    var on = function (id, fn) { var b = document.getElementById(id); if (b) b.addEventListener("click", fn); };
    on("btn-menu-acc", function () { setPanel("menu-acc", document.getElementById("menu-acc-panel").hidden); setPanel("menu-vol", false); });
    on("btn-cerrar-menu-acc", function () { setPanel("menu-acc", false); });
    on("btn-menu-vol", function () { setPanel("menu-vol", document.getElementById("menu-vol-panel").hidden); setPanel("menu-acc", false); });
    on("btn-cerrar-menu-vol", function () { setPanel("menu-vol", false); });
    pintarMenuAcc();
}

// ------------------------------------------------------------------ la mano de la demo

function demoConMano(e, tk) {
    var T = window.PedniaTutorial;
    var mano = null;
    var mover = function (x, y, fase) {
        if (!vivo(tk) || !T) return;
        if (!mano || !mano.isConnected) { mano = T.crearMano(); mano.style.transition = "none"; }
        var p = e.aPantalla(x, y);
        T.faseMano(mano, fase === "presiona" ? "presionar" : "viajar");
        mano.style.transition = fase === "aparece" ? "none" : "transform 160ms ease-out";
        T.puntaManoEn(mano, p.x, p.y);
    };
    var quitar = function () { if (T && T.quitarManos) T.quitarManos(); mano = null; };
    return e.demo(mover).then(quitar, quitar);
}

/** Demo con su voz; se puede omitir con el botón común. Si la demo está apagada, solo se dice el texto. */
async function correrDemo(tk, texto, pj) {
    var e = esc();
    if (acc().mostrarIntro === false) { await decir(texto, pj, "senala", 9000); return; }
    document.body.classList.add("demo-lock");
    var habla = decir(texto, pj, "senala", 9000);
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
    document.body.classList.remove("demo-lock");
}

// ------------------------------------------------------------------ barra de retos (arriba): una insignia por reto

function iconoReto(r) {
    var ic = window.DibujosLaboratorio && DibujosLaboratorio.iconos ? DibujosLaboratorio.iconos() : {};
    return ic[r.icono || r.objeto] || "";
}

function armarBarraRetos() {
    var caja = document.getElementById("estante-retos");
    if (!caja) return;
    caja.innerHTML = "";
    (gameConfig.retos || []).forEach(function (r, i) {
        var s = document.createElement("span");
        s.className = "reto-slot";
        s.title = r.nombre || "";
        s.innerHTML = '<img alt="" src="' + iconoReto(r) + '"><i class="fa-solid fa-star"></i>';
        s.dataset.reto = r.id || String(i);
        caja.appendChild(s);
    });
}

/** Pinta una casilla por objeto del reto y las insignias de los retos (solo cuentan las clasificaciones correctas). */
function pintarProgreso(nuevoId, objetoNuevo) {
    var e = esc();
    var pr = e ? e.progreso() : { n: 0, total: 0, clases: [], hechos: {} };
    var n = nivelActual();
    var caja = document.getElementById("estante-slots");
    if (caja) {
        if (caja.children.length !== pr.total) {
            caja.innerHTML = "";
            for (var i = 0; i < pr.total; i++) {
                var sl = document.createElement("span");
                sl.className = "slot";
                caja.appendChild(sl);
            }
        }
        Array.prototype.forEach.call(caja.children, function (sl, k) {
            var hecho = k < pr.n;
            sl.classList.toggle("hecho", hecho);
            sl.classList.toggle("nuevo", !!objetoNuevo && k === pr.n - 1);
            sl.dataset.clase = hecho ? (pr.clases[k] || "") : "";
        });
    }
    document.querySelectorAll("#estante-retos .reto-slot").forEach(function (s, k) {
        var hecho = !!pr.hechos[s.dataset.reto];
        s.classList.toggle("hecho", hecho);
        s.classList.toggle("actual", !hecho && k === n && jugando);
        s.classList.toggle("nuevo", !!nuevoId && s.dataset.reto === nuevoId);
    });
}

function pintarNivel() {
    var r = reto();
    var poner = function (id, v) { var el = document.getElementById(id); if (el && v != null) el.textContent = v; };
    poner("estante-etq", (r.etiqueta || "RETO") + " / " + totalNiveles());
    poner("estante-nombre", r.nombre || "");
    document.body.classList.remove("nivel-1", "nivel-2", "nivel-3", "nivel-4");
    document.body.classList.add("nivel-" + (nivelActual() + 1));
    pintarProgreso();
}

/** La bufanda aparece puesta en el cuello de Zoe (reto 4). */
function ponerBufandaZoe() {
    var caja = document.getElementById("bufanda-zoe");
    if (!caja) return;
    var im = caja.querySelector("img");
    var ic = window.DibujosLaboratorio ? DibujosLaboratorio.iconos() : {};
    if (im && ic.bufandaCuello) im.src = ic.bufandaCuello;
    caja.hidden = false;
    caja.classList.remove("entra");
    void caja.offsetWidth;
    caja.classList.add("entra");
}

// ------------------------------------------------------------------ cinemática de apertura: el laboratorio se enciende

async function apertura(tk) {
    var e = esc();
    var L = e.layout();
    var t = textos();
    PJ.zoe.x = -180;
    PJ.zeus.x = L.W + 180;
    var cine = e.apertura(function (paso) {
        if (paso === "palanca") { mirar("zeus", -0.3); gesto("zeus", "senala"); }
        if (paso === "contenedores") { gesto("zoe", "celebra"); gesto("zeus", "risa"); }
    });
    // Zoe y Zeus llegan en la oscuridad; Zeus baja la palanca
    caminarA("zoe", L.zoeX, 1500, 0.5);
    await caminarA("zeus", L.zeusX, 1500, -0.5);
    if (!vivo(tk)) return;
    await cine;
    if (!vivo(tk)) return;
    document.body.classList.add("sin-titulo");
    gesto("zeus", "celebra");
    await decir(t.aperturaZeus, "zeus", "celebra", 6000);
    if (!vivo(tk)) return;
    await decir(t.aperturaZoe, "zoe", "senala", 8000);
}

/** La apertura se puede omitir con el mismo botón de la demo. */
async function correrApertura(tk) {
    var e = esc();
    var L = e.layout();
    if (!window.PedniaOmitirDemo) { await apertura(tk); return; }
    var omitida = null;
    var alOmitir = new Promise(function (r) { omitida = r; });
    var corre = apertura(tk);
    await window.PedniaOmitirDemo.esperar(Promise.race([corre, alOmitir]), function () {
        callar();
        e.terminarApertura();
        PJ.zoe.x = L.zoeX;
        PJ.zeus.x = L.zeusX;
        omitida();
    });
    e.terminarApertura();
}

// ------------------------------------------------------------------ flujo de los retos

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
        await e.cargarNivel(0);
        pintarNivel();
        await correrApertura(tk);
        if (!vivo(tk)) return;
        PJ.zoe.x = e.layout().zoeX;
        PJ.zeus.x = e.layout().zeusX;
        document.body.classList.remove("presentando");
        document.body.classList.add("sin-titulo");
        await presentarReto(tk, true);
    } catch (err) {
        console.warn("[Laboratorio] presentación", err);
    }
    document.body.classList.remove("demo-lock", "presentando");
    var sigue = await esperarBoton(tk, textos().botonComenzar || "¡Comenzar a jugar!");
    if (!vivo(tk) || !sigue) return;
    empezarAJugar();
}

/** Llega el objeto del reto, Zoe o Zeus lo presenta y corre la demo (sin completar nada). */
async function presentarReto(tk, primero) {
    var e = esc();
    var r = reto();
    nivelCerrado = false;
    dichos = {};
    e.entrada(false);
    document.body.classList.add("demo-lock");
    await e.iniciarNivel();
    if (!vivo(tk)) return;
    var pj = r.presentaPj || "zoe";
    mirar(pj === "zoe" ? "zoe" : "zeus", pj === "zoe" ? 0.5 : -0.5);
    gesto(pj, "senala");
    await decir(r.presenta, pj, "senala", 7000);
    if (!vivo(tk)) return;
    e.estado("demo");
    await correrDemo(tk, r.demo, "zoe");
    if (!vivo(tk)) return;
    if (primero && acc().mostrarIntro !== false) await decir(textos().demoFin, "zoe", "celebra", 3000);
}

function empezarAJugar() {
    var e = esc();
    document.body.classList.remove("demo-lock");
    jugando = true;
    document.body.classList.add("jugando");
    e.aExplorar();
    e.entrada(true);
    pintarProgreso();
}

/** Paso al reto n: cartel, el laboratorio cambia, llega el objeto, demo y a jugar. */
async function pasarAReto(tk, n) {
    var e = esc();
    jugando = false;
    e.entrada(false);
    document.body.classList.add("demo-lock");
    await e.cerrarReto();
    await e.cargarNivel(n);
    if (!vivo(tk)) return;
    pintarNivel();
    var r = reto();
    sfx("aparece");
    await mostrarCartel((r.etiqueta || "RETO") + " DE " + totalNiveles(), r.nombre, r.sub, 2300);
    if (!vivo(tk)) return;
    await presentarReto(tk, false);
    if (!vivo(tk)) return;
    if (acc().mostrarIntro !== false) await decir(textos().demoFin, "zoe", "celebra", 2500);
    if (!vivo(tk)) return;
    empezarAJugar();
}

/** Cartel grande «RETO n DE 4» con el nombre del reto. */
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

function alExplora(info) {
    if (!jugando || !info) return;
    var r = reto();
    var pj = info.prota ? (r.exploraPj || "zoe") : (info.clase === "suave" ? "zoe" : "zeus");
    var g = info.prota ? (r.exploraGesto || "risa") : (info.clase === "suave" ? "timido" : "risa");
    mirar(pj, pj === "zoe" ? 0.6 : -0.6);
    if (info.tipo === "zona") return; // la lupa habla con alZona
    var lista = info.prota ? r.exploraFrases : (info.clase === "suave" ? r.exploraSuave : r.exploraAspero);
    var texto = frase(lista, Math.max(0, info.cuenta - 1));
    if (!decirRapido(texto, pj, g)) gesto(pj, g);
}

function alZona(info) {
    if (!jugando || !info) return;
    var r = reto();
    var t = info.prota ? (r.zonas || {})[info.id] : frase(info.clase === "suave" ? r.zonasSuave : r.zonasAspero, Math.max(0, (info.cuenta || 1) - 1));
    var pj = info.prota || info.clase === "aspero" ? "zeus" : "zoe";
    gesto(pj, info.clase === "suave" ? "timido" : "susto");
    vozLibreDesde = 0;
    decirRapido(t, pj, info.clase === "suave" ? "timido" : "susto");
}

function alPunto() {
    if (!jugando || dichos.punto) return;
    dichos.punto = true;
    decirRapido(reto().puntoFrase, "zoe", "celebra");
}

function alExplorado(info) {
    if (!jugando) return;
    var r = reto();
    gestoAmbos("celebra");
    var texto = !info || info.prota ? r.explorado : (info.clase === "suave" ? r.exploradoSuave : r.exploradoAspero);
    decirYa(texto, "zoe", "senala");
    pintarProgreso();
}

function alCorrecto(info) {
    if (!info) return;
    var tk = token;
    var r = reto();
    jugando = false;
    document.body.classList.remove("jugando");
    esc().entrada(false);
    var pj = info.prota ? (r.aciertoPj || "zoe") : (info.clase === "suave" ? "zoe" : "zeus");
    var obj = (gameConfig.objetos || {})[info.id] || {};
    gestoAmbos("celebra");
    rebotar(pj, 30, 450);
    decirYa(info.prota ? r.acierto : frase(textos().animo, turnoFrase++) + " " + (obj.frase || ""), pj, "celebra");
    setTimeout(function () { if (vivo(tk)) pintarProgreso(info.quedan ? null : r.id, true); }, 400);
    Promise.resolve(info.anim).then(function () {
        if (!vivo(tk)) return;
        if (info.quedan > 0) siguienteObjeto(tk);
        else cerrarReto(tk);
    });
}

/** Llega el siguiente objeto de la ronda y el niño vuelve a explorar. */
async function siguienteObjeto(tk) {
    var e = esc();
    var r = reto();
    dichos = {};
    await e.siguiente();
    if (!vivo(tk)) return;
    await decir(r.pregunta, "zoe", "senala", 5000);
    if (!vivo(tk)) return;
    empezarAJugar();
}

function alIncorrecto(info) {
    if (!info || !jugando) return;
    var r = reto();
    var t = textos();
    var prota = !!(esc().actual() || {}).prota;
    var pj = prota ? (r.errorPj || "zeus") : "zeus";
    gesto(pj, "risa");
    rebotar(pj, 18, 380);
    decirYa(prota ? r.error : (info.clase === "suave" ? r.errorSuave : r.errorAspero), pj, "risa");
    var tras = Number(juego().errorPistaTras) || 2;
    if (info.errores >= tras) {
        setTimeout(function () {
            if (!jugando) return;
            esc().pista(info.clase);
            decir(info.clase === "suave" ? t.pistaSuave : t.pistaAspero, "zoe", "senala", 5000);
        }, 2800);
    }
}

function alAyuda(info) {
    if (!jugando || acc().ayudaAutomatica === false || !info) return;
    vozLibreDesde = 0;
    var r = reto();
    var prota = !!(esc().actual() || {}).prota;
    decirRapido(info.estado === "exploracion" ? (prota ? r.ayuda : r.ayudaOtro) : r.ayudaClasificar, "zoe", "senala");
}

function alToqueVacio(info) {
    if (!jugando || dichos.vacio || !info) return;
    dichos.vacio = true;
    vozLibreDesde = 0;
    var r = reto();
    var prota = !!(esc().actual() || {}).prota;
    decirRapido(info.estado === "exploracion" ? (prota ? r.ayuda : r.ayudaOtro) : r.ayudaClasificar, "zoe", "senala");
}

function alToqueObjeto() {
    if (!jugando || dichos.toqueObjeto) return;
    dichos.toqueObjeto = true;
    vozLibreDesde = 0;
    decirRapido(reto().toqueObjeto, "zeus", "senala");
}

function alDebil() {
    if (!jugando) return;
    vozLibreDesde = 0;
    decirRapido(reto().debil, "zoe", "senala");
}

/** El reto se completó (una sola vez): celebra y pasa al siguiente o a la cinemática final. */
async function cerrarReto(tk) {
    if (nivelCerrado) return;
    nivelCerrado = true;
    var e = esc();
    var r = reto();
    e.pista(null);
    var n = nivelActual();
    var ultimo = n >= totalNiveles() - 1;
    try {
        await sleep(400);
        gestoAmbos("celebra");
        rebotar("zoe", 30, 450);
        rebotar("zeus", 30, 450);
        var fiesta = e.celebrarReto();
        await decir(r.fin, "zoe", "celebra", 6000);
        await fiesta;
        if (!vivo(tk)) return;
        if (!ultimo) {
            if (r.siguiente) await decir(r.siguiente, "zeus", "mira", 5000);
            if (!vivo(tk)) return;
            await pasarAReto(tk, n + 1);
            return;
        }
        await cinematicaFinal(tk);
    } catch (err) {
        console.warn("[Laboratorio] fin de reto", err);
    }
}

// ------------------------------------------------------------------ cinemática final

async function cinematicaFinal(tk) {
    var e = esc();
    var t = textos();
    var L = e.layout();
    jugando = false;
    document.body.classList.add("demo-lock", "en-cinematica");
    nube("zoe-nube", "zoe-nube-texto", "", false);
    nube("zeus-nube", "zeus-nube-texto", "", false);
    var cine = e.cinematica(function (paso) {
        if (paso === "indicador") { gestoAmbos("aplaude"); }
        if (paso === "fiesta") {
            // Zoe y Zeus salen al frente a bailar
            caminarA("zoe", L.cx - 200, 1100, 0.3).then(function () { gesto("zoe", "final"); });
            caminarA("zeus", L.cx + 200, 1100, -0.3).then(function () { gesto("zeus", "final"); });
        }
    });
    gesto("zoe", "mira");
    gesto("zeus", "mira");
    await cine;
    if (!vivo(tk)) return;
    rebotar("zoe", 36, 500);
    rebotar("zeus", 36, 500);
    await decir(t.cierre, "zoe", "final", 8000);
    if (!vivo(tk)) return;
    gestoAmbos("final");
    await decir(t.finalZeus, "zeus", "final", 6000);
    if (!vivo(tk)) return;
    e.fiesta(true);
    await sleep(500);
    mostrarOtraVez();
}

function mostrarOtraVez() {
    var caja = document.getElementById("otra-vez");
    if (!caja) return;
    var p = caja.querySelector(".otra-vez-pregunta");
    if (p) p.textContent = textos().otraVez || "¿Quieres jugar nuevamente?";
    caja.hidden = false;
    decir(textos().otraVez, "zoe", "saluda", 4000);
}

// ------------------------------------------------------------------ arranque

document.addEventListener("DOMContentLoaded", function () {
    gameConfig = JSON.parse(readText("config.json?v=20261202inv2"));
    var introCrudo = readText("../../../intro.json");
    introConfig = introCrudo ? JSON.parse(introCrudo) : { personajes: [] };
    introConfig.conversacion = textos().conversacion || [];
    if (!gameConfig.accesibilidad) gameConfig.accesibilidad = {};
    sincronizarDialogoIntro3d();
    if (typeof TextoVoz !== "undefined" && TextoVoz.iniciar) {
        TextoVoz.iniciar(gameConfig, introConfig, { obtenerAudioFondo: function () { return audioFondo; }, volumenFondo: volumenMusica() });
    }
    var t = textos();
    var r = (gameConfig.retos || [])[0] || {};
    var poner = function (id, v) { var el = document.getElementById(id); if (el && v) el.textContent = v; };
    poner("titulo-juego-kicker", t.tituloJuego);
    poner("titulo-juego-nombre", t.tituloIntro);
    poner("estante-etq", (r.etiqueta || "RETO 1") + " / " + totalNiveles());
    poner("estante-nombre", r.nombre);
    armarBarraRetos();
    enlazarMenus();
    aplicarAccesibilidad();

    var E = window.EscenaLaboratorio;
    if (E) {
        E.al("explora", alExplora);
        E.al("zona", alZona);
        E.al("punto", alPunto);
        E.al("explorado", alExplorado);
        E.al("correcto", alCorrecto);
        E.al("incorrecto", alIncorrecto);
        E.al("ayuda", alAyuda);
        E.al("toqueVacio", alToqueVacio);
        E.al("toqueObjeto", alToqueObjeto);
        E.al("debil", alDebil);
        E.al("bufandaZoe", ponerBufandaZoe);
        E.al("elige", function (info) { if (info) mirar(info.destino === "suave" ? "zoe" : "zeus", info.destino === "suave" ? 0.2 : -0.2); });
        E.al("cerca", function (info) { if (jugando && info) mirar(info.destino === "suave" ? "zoe" : "zeus", info.destino === "suave" ? 0.2 : -0.2); });
        escenaLista = E.montar(document.getElementById("escenario"), gameConfig).then(function (ok) {
            if (!ok) console.warn("[Laboratorio] la escena no se pudo montar");
            else E.apagar();
            return ok;
        });
    }
    requestAnimationFrame(colocarPersonajes);

    var on = function (id, fn) { var b = document.getElementById(id); if (b) b.addEventListener("click", fn); };
    on("btn-empecemos", empecemosJuego);
    on("btn-omitir-intro3d", omitirIntro3d);
    on("btn-continuar-intro3d", function (ev) { ev.preventDefault(); empezarJuegoTrasIntro(); });
    window.addEventListener("victory-continue", empezarJuegoTrasIntro);
    window.addEventListener("resize", function () {
        var e = esc();
        if (!e) return;
        var antes = e.layout();
        var W0 = antes.W;
        e.reacomodar();
        var L = e.layout();
        ["zoe", "zeus"].forEach(function (n) {
            var p = PJ[n];
            if (p.x > -40 && p.x < W0 + 40) p.x = (n === "zoe" ? L.zoeX : L.zeusX) + (p.x - (n === "zoe" ? antes.zoeX : antes.zeusX));
        });
    });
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
    // pruebas: estado y salto a un reto (sin apertura ni demo, salvo que se pida)
    window.__laboratorio = {
        PJ: PJ,
        estado: function () {
            var e = esc();
            var n = e ? e.nivel() : null;
            return { reto: n ? n.nivel + 1 : null, mecanica: n ? n.mecanica : null, estado: e ? e.estado() : null, progreso: e ? e.progreso() : null, actual: e ? e.actual() : null, jugando: jugando };
        },
        entrar: async function (n, conDemo) {
            var tk = ++token;
            partidaIniciada = true;
            await escenaLista;
            var e = esc();
            var L = e.layout();
            document.body.classList.remove("esperando-inicio", "presentando", "demo-lock");
            document.body.classList.add("sin-titulo");
            var ini = document.getElementById("pantalla-inicio");
            if (ini) ini.hidden = true;
            destruirIntro3d();
            e.terminarApertura();
            PJ.zoe.x = L.zoeX; PJ.zeus.x = L.zeusX;
            await e.cargarNivel(n || 0);
            if (!vivo(tk)) return;
            pintarNivel();
            if (!conDemo) gameConfig.accesibilidad.mostrarIntro = false;
            await presentarReto(tk, false);
            if (!vivo(tk)) return;
            empezarAJugar();
        },
        cinematica: function () { return cinematicaFinal(token); }
    };
});
