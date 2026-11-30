/**
 * Encuentra la textura — flujo del juego (Multisensorial, eje Percepción táctil, 3-4 años).
 *
 * inicio → intro 3D → PedniaEdad → presentación (la mesa y el marco luminoso se encienden, Zoe y Zeus entran con sus
 * lupas y quien guía el reto hace la pregunta; la mano frota las muestras que no son, sin contar) → «¡Comenzar a
 * jugar!» → el niño frota para explorar y da un toquecito para elegir → error: se dice y se reintenta (sin castigo) →
 * acierto: la celebración del reto (nube feliz, pulir la madera o tobogán y coco) → mensaje final → victoria
 * compartida.
 *
 * Aquí no se decide si una muestra es la correcta (ReglasTextura, desde la escena) ni se dibuja (EscenarioTextura):
 * solo se enlazan pantallas, voces, gestos de Zoe y Zeus, ayudas y el cierre. Todo el contenido sale de config.json.
 */
"use strict";

var gameConfig = null;
var introConfig = null;
var token = 0;
var partidaIniciada = false;
var jugando = false;
var errores = 0;
var vozActiva = null;
var vozLibreDesde = 0;
var tPista = null;
var tGesto = 0;
var comentados = {};
var turnoVoz = 0;
var volumenListo = false;
var escenaLista = null;
var audioFondo = null;
var audioIniciado = false;
var finalHecho = false;
var nivelActual = null;
var nivelIdx = 0;
var nivelesHechos = 0;
var turnoFrase = 0;

function readText(ruta) {
    var x = new XMLHttpRequest();
    x.open("GET", ruta, false);
    x.send();
    return x.status === 200 ? x.responseText : null;
}

function sleep(ms) {
    return new Promise(function (r) { setTimeout(r, ms); });
}

function esc() { return window.EscenarioTextura && window.EscenarioTextura.listo() ? window.EscenarioTextura : null; }
function sfx(nombre) {
    var s = window.SonidosTextura;
    if (!s || !nombre) return;
    if (nombre.indexOf("material:") === 0) { s.material(nombre.slice(9)); return; }
    if (typeof s[nombre] === "function") s[nombre].apply(null, [].slice.call(arguments, 1));
}
function acc() { return gameConfig.accesibilidad || {}; }
function textos() { return gameConfig.textos || {}; }
function juego() { return gameConfig.juego || {}; }
function material(id) { return (gameConfig.materiales || {})[id] || {}; }
function vivo(tk) { return tk === token; }
function frase(lista, i) {
    if (!Array.isArray(lista)) return lista || "";
    return lista.length ? lista[i % lista.length] : "";
}
function otroDe(pj) { return pj === "zeus" ? "zoe" : "zeus"; }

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

// ------------------------------------------------------------------ demostración

/** La mano del tutorial frota las muestras que no son (no cuenta y no elige ninguna). */
function demoConMano(e, tk) {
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
    return e.demo(mover).then(quitar, quitar);
}

// ------------------------------------------------------------------ voces

function guiaDe(pj) {
    var g = pj === "zeus" ? window.Guia3DZeus : window.Guia3D;
    return g && g.listo && g.listo() ? g : null;
}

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

function hablar(texto, pj, gesto) {
    var quien = pj === "zeus" ? "zeus" : "zoe";
    var finalVisible = !document.getElementById("mensaje-final").hidden;
    var zoeEn = document.body.classList.contains("zoe-en");
    var zeusEn = document.body.classList.contains("zeus-en");
    nube("zoe-nube", "zoe-nube-texto", quien === "zoe" ? texto : "", !finalVisible && zoeEn);
    nube("zeus-nube", "zeus-nube-texto", quien === "zeus" ? texto : "", !finalVisible && zeusEn);
    var enPantalla = quien === "zoe" ? zoeEn : zeusEn;
    if (texto && !finalVisible && !enPantalla) mostrarPista(texto, quien, 3600);
    var guia = guiaDe(quien);
    if (gesto && guia) guia.gesto(gesto);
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
function decir(texto, pj, gesto, tope) {
    var tk = token;
    var espera = vozActiva ? Promise.race([vozActiva, sleep(900)]) : Promise.resolve();
    return espera.then(function () {
        if (!vivo(tk)) return;
        vozActiva = null;
        return Promise.race([hablar(texto, pj, gesto), sleep(tope || 4000)]);
    });
}

/** Comentario breve en la partida: se omite si ya suena otra voz. */
function decirRapido(texto, pj, gesto) {
    var ahora = Date.now();
    if (vozActiva || ahora < vozLibreDesde) return false;
    vozLibreDesde = ahora + (Number(juego().vozPausaMs) || 2600);
    hablar(texto, pj, gesto);
    return true;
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

/** Zoe y Zeus entran y salen caminando (MARCHA_MS = transición de style.css). */
var MARCHA_MS = 1500;
var marcha = { zoe: null, zeus: null };

function caminarGuia(pj, haciaDerecha) {
    clearTimeout(marcha[pj]);
    var g = guiaDe(pj);
    if (g) {
        g.mirar(haciaDerecha ? "derecha" : "izquierda");
        g.caminar(true);
    }
    return new Promise(function (resolve) {
        marcha[pj] = setTimeout(function () {
            marcha[pj] = null;
            var gg = guiaDe(pj);
            if (gg) {
                gg.caminar(false);
                gg.mirar("frente");
            }
            resolve();
        }, MARCHA_MS);
    });
}

function moverGuia(pj, on) {
    var clase = pj === "zoe" ? "zoe-en" : "zeus-en";
    var estaba = document.body.classList.contains(clase);
    document.body.classList.toggle(clase, !!on);
    if (!on) nube(pj + "-nube", pj + "-nube-texto", "", false);
    if (estaba === !!on) return Promise.resolve();
    return caminarGuia(pj, (pj === "zoe") === !!on);
}

function zoe(on) { return moverGuia("zoe", on); }
function zeus(on) { return moverGuia("zeus", on); }

/** Lleva a Zoe y/o Zeus a otra posición (clase del body) caminando. */
function llevar(clase, on, quienes) {
    var cambia = document.body.classList.contains(clase) !== !!on;
    document.body.classList.toggle(clase, !!on);
    if (!cambia) return Promise.resolve();
    return Promise.all(quienes.map(function (pj) {
        var haciaDerecha = (pj === "zoe") === !!on;
        return caminarGuia(pj, haciaDerecha);
    }));
}

function gestoAmbos(g) {
    var a = guiaDe("zoe"), b = guiaDe("zeus");
    if (a) a.gesto(g);
    if (b) b.gesto(g);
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
                if (!input.checked) esc().ayudaVisual(false);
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

// ------------------------------------------------------------------ partida: 4 niveles

function rondas() { return gameConfig.rondas || []; }
var rondaActual = null;
var variantePrevia = {};
function ronda() { return rondaActual || rondas()[nivelIdx] || {}; }
function totalNiveles() { return Math.max(1, rondas().length); }
function vozDe(r) { return (r && r.voz) === "zeus" ? "zeus" : "zoe"; }

/** La última variante jugada de cada nivel (solo para no repetirla; si el navegador no guarda, no pasa nada). */
function leerVariante(i) {
    try {
        var v = JSON.parse(localStorage.getItem("pednia_textura_" + (gameConfig.nombre || "") + "_" + i));
        return typeof v === "number" ? v : variantePrevia[i];
    } catch (e) { return variantePrevia[i]; }
}
function guardarVariante(i, idx) {
    variantePrevia[i] = idx;
    try { localStorage.setItem("pednia_textura_" + (gameConfig.nombre || "") + "_" + i, JSON.stringify(idx)); } catch (e) { /* sin almacenamiento */ }
}

/** Reemplaza {nombre}, {art} y {Art} con los datos del material. */
function conMaterial(texto, mat) {
    var nombre = ((mat && mat.nombre) || "").toLowerCase();
    var art = (mat && mat.articulo) || "la";
    return (texto || "").split("{Art}").join(art.charAt(0).toUpperCase() + art.slice(1)).split("{art}").join(art).split("{nombre}").join(nombre);
}

function prepararNivel(i) {
    var R = window.ReglasTextura;
    var r = rondaActual || rondas()[i] || {};
    var avisos = R.validarRonda(rondas()[i] || {}, gameConfig.materiales);
    if (avisos.length) console.warn("[Textura] el nivel " + (i + 1) + " tiene avisos", avisos);
    return R.prepararNivel(r, gameConfig.materiales, juego(), Math.random);
}

/** Indicador de arriba: nivel, cuatro estrellas (hechos / actual) y el avance dentro del nivel. */
function pintarNivel() {
    var num = document.getElementById("nivel-num");
    if (num) num.textContent = String(nivelIdx + 1);
    var est = document.querySelectorAll("#nivel-ind .nivel-estrella");
    est.forEach(function (s, i) {
        s.classList.toggle("hecha", i < nivelesHechos);
        s.classList.toggle("actual", i === nivelIdx && i >= nivelesHechos);
    });
    var nom = document.getElementById("titulo-nivel");
    if (nom) nom.textContent = ronda().nombre || "";
}

function pintarAvance(hechos, total) {
    var caja = document.getElementById("avance");
    if (!caja) return;
    if (!total) { caja.innerHTML = ""; return; }
    if (caja.children.length !== total) {
        caja.innerHTML = "";
        for (var i = 0; i < total; i++) {
            var b = document.createElement("i");
            b.className = "fa-solid fa-hand-sparkles avance-punto";
            caja.appendChild(b);
        }
    }
    [].forEach.call(caja.children, function (b, i) { b.classList.toggle("lleno", i < hechos); });
}

/**
 * Entrar al nivel i (0..3). El nivel 1 tiene la presentación completa (título, Zoe y Zeus entran, la pregunta del
 * enunciado, la demo con la mano y «¡Comenzar a jugar!»); los demás, un cartel, la instrucción y una demo corta.
 */
async function entrar(i) {
    var tk = ++token;
    if (escenaLista) await escenaLista;
    var e = esc();
    if (!e || !vivo(tk)) return;
    nivelIdx = Math.max(0, Math.min(totalNiveles() - 1, i | 0));
    // cada nivel trae varias versiones: se elige una al azar (distinta de la última vez)
    rondaActual = window.ReglasTextura.elegirVariante(rondas()[nivelIdx] || {}, Math.random, leerVariante(nivelIdx));
    guardarVariante(nivelIdx, rondaActual.varianteIdx);
    var r = ronda();
    var voz = vozDe(r);
    var primero = nivelIdx === 0;
    jugando = false;
    errores = 0;
    comentados = {};
    vozLibreDesde = 0;
    ocultarFinal();
    ocultarCartel();
    nivelActual = prepararNivel(nivelIdx);
    e.entrada(false);
    document.body.classList.remove("abrazo", "nivel-1", "nivel-2", "nivel-3", "nivel-4", "modo-elegir", "modo-misterio", "modo-clasificar", "modo-almohada", "modo-pulir", "modo-tobogan");
    document.body.classList.add("demo-lock", "nivel-" + (nivelIdx + 1), "modo-" + (r.tipo || "elegir"));
    if (r.tipo !== "tobogan") await llevar("zoe-mesa", false, ["zoe"]);
    e.cargar(nivelActual, r, nivelIdx);
    e.ayudaAutomatica(acc().ayudaAutomatica !== false);
    aplicarAccesibilidad();
    pintarNivel();
    pintarAvance(0, nivelActual.total && r.tipo !== "elegir" && r.tipo !== "misterio" ? nivelActual.total : 0);
    if (window.Guia3D) window.Guia3D.coco(!!juego().zoeConCoco && (r.tipo !== "tobogan" || (r.fruto || "coco") === "coco"));
    var demoOn = acc().mostrarIntro !== false;
    try {
        if (primero) {
            document.body.classList.add("presentando");
            await e.presentar();
            if (!vivo(tk)) return;
            await Promise.all([zoe(true), zeus(true)]);
            if (!vivo(tk)) return;
            await decir(r.presentacion, voz, juego().zoeConCoco ? "senala" : "saluda", 15000);
        } else {
            mostrarCartel(r.cartel || { etiqueta: "Nivel " + (nivelIdx + 1), titulo: r.nombre || "" });
            sfx("aparece");
            if (r.tipo === "tobogan") await llevar("zoe-mesa", true, ["zoe"]);
            await Promise.all([e.presentar(), sleep(1700), zoe(true), zeus(true)]);
            if (!vivo(tk)) return;
            ocultarCartel();
            if (r.tipo === "tobogan") {
                await sleep(200);
                await e.prepararTobogan(manoDeZoe("R") || { x: 520, y: 600 });
            }
            await decir(r.presentacion, voz, "senala", 12000);
        }
        if (!vivo(tk)) return;
        if (demoOn) {
            var hablaDemo = decir(r.demoTexto || (gameConfig.demo || {}).texto, otroDe(voz), "senala", 9000);
            var demo = Promise.all([demoConMano(e, tk), hablaDemo]);
            await (window.PedniaOmitirDemo ? window.PedniaOmitirDemo.esperar(demo) : demo);
            if (!vivo(tk)) return;
        }
    } catch (err) {
        console.warn("[Textura] presentación del nivel", err);
    }
    document.body.classList.remove("demo-lock");
    if (!vivo(tk)) return;
    if (primero) {
        var sigue = await esperarBoton(tk, textos().botonComenzar || "¡Comenzar a jugar!");
        if (!vivo(tk) || !sigue) return;
        document.body.classList.remove("presentando");
    }
    document.body.classList.add("jugando");
    jugando = true;
    e.entrada(true);
    if (primero) decir(textos().demoFin || "¡Ahora te toca a ti!", voz, "senala", 3000);
    else if (r.vamos) decir(r.vamos, voz, "senala", 3000);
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

async function iniciarJuego() {
    if (partidaIniciada) return;
    partidaIniciada = true;
    nivelesHechos = 0;
    aplicarAccesibilidad();
    await entrar(0);
}

// ------------------------------------------------------------------ eventos de la escena

/** El niño frota: Zoe y Zeus reaccionan con su lupa; la primera vez comentan cómo se siente (no en las bolsas). */
function alFrote(info) {
    if (!info) return;
    var ahora = Date.now();
    var r = ronda();
    var gestos = (r.gestos || {})[info.id] || {};
    var mat = info.material || material(info.id);
    if (ahora - tGesto > (Number(juego().gestoGuiaMs) || 1600)) {
        tGesto = ahora;
        var a = guiaDe("zoe"), b = guiaDe("zeus");
        if (a) a.gesto(gestos.zoe || mat.gesto || "acariciar");
        if (b) b.gesto(gestos.zeus || mat.gesto || "acariciar");
    }
    if (!jugando || info.oculta || comentados[info.id] || r.tipo === "clasificar") return;
    var pj = gestos.voz || (turnoVoz++ % 2 ? "zeus" : "zoe");
    if (mat.comentario && decirRapido(mat.comentario, pj, null)) comentados[info.id] = true;
}

/** Eligió una que no es: se dice por qué (con su sensación) y se vuelve a buscar. Sin castigo. */
async function alError(info) {
    if (!jugando) return;
    var tk = token;
    var e = esc();
    var r = ronda();
    errores++;
    callar();
    var voz = r.vozError || vozDe(r);
    var texto = (r.errores || {})[info.id] || r.ayuda;
    var otro = guiaDe(otroDe(voz));
    if (otro) otro.gesto("duda");
    var esperas = [decir(texto, voz, "no", 6500), e ? e.reaccionError(info.id) : sleep(1200)];
    if (info.oculta && e) esperas.push(e.revelar(info.id, 1700));
    await Promise.all(esperas);
    if (!vivo(tk) || !jugando) return;
    if (errores >= (Number(juego().erroresParaBrillo) || 2) && acc().ayudaAutomatica !== false && e) {
        e.ayudaVisual(true);
        decir(r.brillo, voz, "senala", 4000);
    }
    if (e) e.reanudar();
}

/** Acertó al elegir (niveles 1 y 2): se abre la bolsa si la hay, la muestra celebra y pasa al siguiente nivel. */
async function alAcierto(info) {
    if (!jugando) return;
    jugando = false;
    var tk = token;
    var e = esc();
    var r = ronda();
    callar();
    document.body.classList.add("demo-lock");
    if (e) e.ayudaVisual(false);
    gestoAmbos("celebra");
    if (info && info.oculta && e) await e.revelar(info.id);
    if (!vivo(tk)) return;
    await Promise.all([e ? e.celebrarElegido(info.id) : sleep(1200), decir(r.acierto, vozDe(r), "celebra", 7000)]);
    if (!vivo(tk)) return;
    completarNivel(tk);
}

/** Clasificar: soltó un objeto en el contenedor. */
function alDeja(info) {
    if (!jugando || !info) return;
    var r = ronda();
    if (info.ok) {
        pintarAvance(info.hechos, info.total);
        var g = guiaDe(turnoVoz % 2 ? "zeus" : "zoe");
        if (g) g.gesto("celebra");
        if (info.hechos < info.total) decirRapido(frase(r.bien, turnoFrase++), turnoVoz++ % 2 ? "zeus" : "zoe", "celebra");
    } else {
        var texto = conMaterial(r.errorItem, info.material);
        var otro = guiaDe("zeus");
        if (otro) otro.gesto("duda");
        vozLibreDesde = 0;
        decirRapido(texto, vozDe(r), "no");
    }
}

/** Parejas: abrió dos regalos. */
function alPareja(info) {
    if (!jugando || !info) return;
    var r = ronda();
    if (info.ok) {
        pintarAvance(info.hechos, info.total);
        gestoAmbos("celebra");
        if (info.hechos < info.total) decirRapido(conMaterial(frase(r.bien, turnoFrase++), info.material), turnoVoz++ % 2 ? "zeus" : "zoe", "celebra");
    } else {
        vozLibreDesde = 0;
        decirRapido(r.errorPar || "¡Esas no se sienten igual! Busca otra.", vozDe(r), "duda");
    }
}

/** Cruzar el río: la rana saltó (o no) a una piedra. */
function alSalta(info) {
    if (!jugando || !info) return;
    var r = ronda();
    var mat = info.material || {};
    if (info.ok) {
        pintarAvance(info.hechos, info.total);
        var g = guiaDe("zoe");
        if (g) g.gesto("celebra");
        if (info.hechos < info.total) decirRapido(frase(r.bien, turnoFrase++), turnoVoz++ % 2 ? "zeus" : "zoe", "celebra");
    } else {
        var blando = ["hundir", "comprimir", "peinar", "ondear"].indexOf(mat.tacto) >= 0;
        vozLibreDesde = 0;
        decirRapido(conMaterial(blando ? r.errorBlando : r.errorRugoso, mat), vozDe(r), "no");
    }
}

/** Almohada: tocó algo que cae. */
function alAtrapa(info) {
    if (!jugando || !info) return;
    var r = ronda();
    if (info.ok) {
        pintarAvance(info.hechos, info.total);
        gestoAmbos("acariciar");
        if (info.hechos < info.total && info.hechos % 2 === 0) decirRapido(frase(r.bien, turnoFrase++), turnoVoz++ % 2 ? "zeus" : "zoe", "celebra");
    } else {
        decirRapido(conMaterial(r.errorItem, info.material), vozDe(r), "no");
    }
}

/** Pulir: una mancha áspera quedó suave. */
function alPule(info) {
    if (!jugando || !info) return;
    var r = ronda();
    pintarAvance(info.hechos, info.total);
    var g = guiaDe("zeus");
    if (g) g.gesto(info.hechos % 2 ? "rascar" : "celebra");
    if (info.hechos < info.total && info.hechos % 2 === 1) decirRapido(frase(r.bien, turnoFrase++), turnoVoz++ % 2 ? "zeus" : "zoe", "celebra");
}

/** Tobogán: la piedra va bajando. */
function alDesliza(info) {
    if (!jugando || !info) return;
    if (info.u > 0.45 && !comentados.mitad) {
        comentados.mitad = true;
        decirRapido(ronda().bien ? frase(ronda().bien, 0) : "", "zeus", "celebra");
    }
}

/** El nivel de arrastrar, atrapar o pulir quedó completo. */
async function alNivelCompleto() {
    if (!jugando) return;
    jugando = false;
    var tk = token;
    var e = esc();
    var r = ronda();
    callar();
    document.body.classList.add("demo-lock");
    if (e) { e.entrada(false); e.ayudaVisual(false); }
    gestoAmbos("celebra");
    try {
        if (r.tipo === "almohada") {
            // la almohada está llena: la nube feliz abraza la pantalla y Zoe y Zeus abrazan la almohada
            var nube = e ? e.celebrarNube() : sleep(2000);
            await sleep(900);
            if (!vivo(tk)) return;
            await llevar("abrazo", true, ["zoe", "zeus"]);
            if (!vivo(tk)) return;
            gestoAmbos("abrazo");
            await Promise.all([nube, decir(r.acierto, vozDe(r), "abrazo", 7000)]);
        } else if (r.tipo === "pulir") {
            await Promise.all([e ? e.celebrarPulido() : sleep(1500), sleep(400)]);
            if (!vivo(tk)) return;
            await decir(r.acierto, vozDe(r), "celebra", 7000);
        } else {
            if (e) e.ambiente("fiesta");
            await decir(r.acierto, vozDe(r), "celebra", 6000);
        }
    } catch (err) {
        console.warn("[Textura] cierre del nivel", err);
    }
    if (!vivo(tk)) return;
    completarNivel(tk);
}

/** Un rato sin jugar: Zoe o Zeus recuerdan qué hacer y la escena muestra una pista. */
function alAyuda(info) {
    if (!jugando || acc().ayudaAutomatica === false) return;
    var r = ronda();
    vozLibreDesde = 0;
    decirRapido(r.ayuda, vozDe(r), "senala");
    // en el tobogán, tras dos ayudas, la piedra baja sola un poquito para mostrar el camino
    if (r.tipo === "tobogan" && info && info.veces >= 2 && esc()) esc().empujarPiedra();
}

/** Dónde quedan las manos de Zoe en el mundo de la escena (para el tobogán). */
function manoDeZoe(lado) {
    var e = esc();
    var g = guiaDe("zoe");
    var p = g && g.puntoMano ? g.puntoMano(lado || "R") : null;
    if (!p || !e) {
        var caja = document.querySelector("#guia .guia-pj");
        if (!caja || !e) return null;
        var rc = caja.getBoundingClientRect();
        p = { x: rc.left + rc.width * 0.75, y: rc.top + rc.height * 0.55 };
    }
    return e.aMundo(p.x, p.y);
}

/** Tobogán: la piedra llegó a las manos de Zoe; ahora a partir el coco (el niño ayuda si tiene 4 años). */
async function alLlega() {
    if (!jugando) return;
    jugando = false;
    var tk = token;
    var e = esc();
    var r = ronda();
    var j = juego();
    var t = textos();
    callar();
    var gz = guiaDe("zoe");
    if (gz) { gz.coco(false); gz.gesto("senala"); }
    var edad = window.PedniaEdad && PedniaEdad.edadSesion ? PedniaEdad.edadSesion() : null;
    var interactivo = edad == null || edad >= (Number(j.edadGolpesCoco) || 4);
    var mano = manoDeZoe("R") || { x: 520, y: 600 };
    var punto = { x: Math.min(1180, mano.x + 230), y: 585 };
    var partir = e ? e.partirCoco({ punto: punto, fruto: r.fruto || "coco", interactivo: interactivo, golpes: j.golpesCoco, ayudaMs: j.ayudaCocoMs }) : sleep(2000);
    if (interactivo) {
        document.body.classList.remove("demo-lock");
        decir(r.cocoInvita || t.cocoInvita, "zoe", "senala", 6000);
    } else {
        document.body.classList.add("demo-lock");
        decir(r.cocoZoe || t.cocoZoe, "zoe", "golpear", 6000);
    }
    await partir;
    if (!vivo(tk)) return;
    document.body.classList.add("demo-lock");
    callar();
    gestoAmbos("celebra");
    await decir(r.acierto, vozDe(r), "celebra", 7000);
    if (!vivo(tk)) return;
    completarNivel(tk);
}

function alGolpeCoco(info) {
    var gz = guiaDe("zoe");
    if (gz) gz.gesto("golpear");
    var bien = ronda().cocoBien || textos().cocoBien;
    if (info && info.golpes === 1 && bien) decirRapido(bien, "zeus", "celebra");
}

function alAyudaCoco() {
    vozLibreDesde = 0;
    decirRapido(ronda().cocoAyuda || textos().cocoAyuda || "", "zoe", "senala");
}

/** Nivel superado: el jardín hace fiesta, el cartel felicita y se pasa al siguiente (o al gran final). */
async function completarNivel(tk) {
    var e = esc();
    var r = ronda();
    nivelesHechos = Math.max(nivelesHechos, nivelIdx + 1);
    pintarNivel();
    if (nivelIdx + 1 >= totalNiveles()) { completar(tk); return; }
    sfx("victoria");
    if (e) e.ambiente("fiesta");
    gestoAmbos("celebra");
    mostrarCartel({ etiqueta: "Nivel " + (nivelIdx + 1), titulo: textos().nivelBien || "¡MUY BIEN!", sub: r.logro || "" });
    await Promise.all([decir(r.logro, otroDe(vozDe(r)), "celebra", 4500), sleep(2200)]);
    if (!vivo(tk)) return;
    ocultarCartel();
    await llevar("abrazo", false, ["zoe", "zeus"]);
    if (!vivo(tk)) return;
    entrar(nivelIdx + 1);
}

/** El gran final después del nivel 4: mensaje, fiesta del jardín y la victoria compartida. */
async function completar(tk) {
    if (finalHecho) return;
    finalHecho = true;
    var e = esc();
    var voz = vozDe(rondas()[0]);
    document.body.classList.add("demo-lock", "celebrando");
    callar();
    try {
        await sleep(400);
        sfx("fanfarria");
        if (e) e.fiesta(true);
        gestoAmbos("final");
        mostrarMensajeFinal(true);
        await decir(textos().cierre, voz, "final", 9000);
        if (!vivo(tk)) return;
        await decir(textos().finalZeus, otroDe(voz), "celebra", 5000);
        if (!vivo(tk)) return;
        await sleep(1800);
    } catch (err) {
        console.warn("[Textura] final", err);
    }
    mostrarMensajeFinal(false);
    if (e) e.fiesta(false);
    document.body.classList.remove("demo-lock");
    mostrarVictoria();
}

/** texto: una frase o { etiqueta, titulo, sub }. */
function mostrarCartel(texto) {
    var c = document.getElementById("cartel");
    var o = texto && typeof texto === "object" ? texto : { titulo: texto || "" };
    var poner = function (id, v) { var el = document.getElementById(id); if (el) el.textContent = v || ""; };
    poner("cartel-etiqueta", o.etiqueta);
    poner("cartel-titulo", o.titulo);
    poner("cartel-sub", o.sub);
    if (!c) return;
    c.hidden = false;
    c.classList.remove("entra");
    void c.offsetWidth;
    c.classList.add("entra");
}

function ocultarCartel() {
    var c = document.getElementById("cartel");
    if (c) c.hidden = true;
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
    if (texto) texto.textContent = textos().victoria || "¡EXPLORADOR DE TEXTURAS!";
    zoe(false);
    zeus(false);
    if (caja) {
        caja.hidden = false;
        caja.style.display = "block";
    }
    if (typeof iniciarSecuenciaVictoria === "function") iniciarSecuenciaVictoria();
}

function ocultarFinal() {
    if (typeof cancelarSecuenciaVictoria === "function") cancelarSecuenciaVictoria();
    mostrarMensajeFinal(false);
    var caja = document.getElementById("final");
    if (caja) {
        caja.hidden = true;
        caja.style.display = "none";
        caja.classList.remove("final-cerrando");
    }
    var principal = document.getElementById("principal");
    if (principal) principal.style.display = "";
    document.body.classList.remove("final-3d-activa");
    if (window.Final3d && window.Final3d.dispose) {
        try { window.Final3d.dispose(); } catch (e) { /* el cierre puede no haber montado el 3D */ }
    }
}

// ------------------------------------------------------------------ arranque

document.addEventListener("DOMContentLoaded", function () {
    gameConfig = JSON.parse(readText("config.json?v=20261128a"));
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
    var poner = function (id, v) { var el = document.getElementById(id); if (el && v) el.textContent = v; };
    poner("titulo-juego-kicker", t.tituloJuego);
    poner("titulo-juego-nombre", t.tituloIntro);
    enlazarMenus();
    aplicarAccesibilidad();

    var E = window.EscenarioTextura;
    if (E) {
        E.al("frote", alFrote);
        E.al("error", alError);
        E.al("acierto", alAcierto);
        E.al("ayuda", alAyuda);
        E.al("deja", alDeja);
        E.al("pareja", alPareja);
        E.al("salta", alSalta);
        E.al("atrapa", alAtrapa);
        E.al("pule", alPule);
        E.al("desliza", alDesliza);
        E.al("llega", alLlega);
        E.al("nivelCompleto", alNivelCompleto);
        E.al("golpeCoco", alGolpeCoco);
        E.al("ayudaCoco", alAyudaCoco);
        E.al("sonido", function (n) { sfx(n); });
        escenaLista = E.montar(document.getElementById("escenario"), gameConfig).then(function (ok) {
            if (!ok) console.warn("[Textura] la escena no se pudo montar");
            return ok;
        });
    }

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
    // pruebas: ver el reto generado y el estado
    window.__textura = {
        entrar: entrar,
        nivel: function () { return nivelActual; },
        estado: function () { return { nivel: nivelIdx + 1, jugando: jugando, errores: errores, hechos: nivelesHechos, finalHecho: finalHecho }; }
    };
});
