/**
 * ¡El sillón incómodo de Zeus! — flujo del juego (Multisensorial, Encuentra la textura, 5-6 años).
 * Misión: El taller de restauración y texturas, en 4 niveles (config.json → retos): el sillón (rellenar con
 * algodón), la mesa rústica (frotar con la lija), el tobogán de canicas (trazar con metal) y el puente de juguete
 * (martillar tablas de madera). Cada nivel: explorar las 5 muestras, probarlas, elegir la que sirve y usarla.
 *
 * inicio → intro 3D → PedniaEdad → presentación narrativa (el taller se enciende, Zeus entra, se sienta en el
 * sillón duro, rebota y se queja; Zoe entra y la cámara destaca la funda abierta) → demo automática (no cuenta) →
 * «¡Comenzar a jugar!» → exploración (tocar, presionar, arrastrar al panel de prueba) → aplicar al cojín (lo que no
 * sirve rebota; el algodón entra) → rellenar arrastrando porciones o tocando el cojín → costura mágica →
 * restauración → Zeus prueba el sillón y se sienta → celebración → victoria compartida.
 *
 * Aquí no se decide si un material sirve (ReglasTaller, desde la escena) ni se dibuja (EscenaTaller): se enlazan
 * pantallas, voces, Zoe y Zeus (que caminan por el taller: su caja .guia-pj se coloca según el mundo de la escena),
 * el estante de progreso y el cierre.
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
var invitoAlgodon = false;
var turnoVoz = 0;
var turnoFrase = 0;
var comentados = {};
var nivelIdx = 0;
var nivelesHechos = 0;
var nivelTerminado = false;
var demoTrabajoHecha = false;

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
    if (typeof s[nombre] === "function") s[nombre]();
}
function acc() { return gameConfig.accesibilidad || {}; }
function textos() { return gameConfig.textos || {}; }
function juego() { return gameConfig.juego || {}; }
function reto() { return (gameConfig.retos || [])[nivelIdx] || {}; }
function material(id) { return (gameConfig.materiales || {})[id] || {}; }
function correcto() { return window.ReglasTaller.correcto(reto(), gameConfig.materiales); }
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

/**
 * Cada personaje vive en el mundo de la escena (x, y = pies) y su caja .guia-pj se coloca en la pantalla en cada
 * cuadro. dy: salto o ajuste vertical (mundo). sentado: si está sentado en el sillón (sigue la altura del cojín).
 */
var PJ = {
    zoe: { x: -220, y: 566, dy: 0, sentado: false, sel: "#guia .guia-pj" },
    zeus: { x: 99999, y: 566, dy: 0, sentado: false, sel: "#guia-zeus .guia-pj" }
};
/** Alto de la caja de cada personaje (mundo) y altura de la cadera sentado sobre los pies (medida en el modelo). */
var ALTO_PJ = 400;
var CADERA_SENTADO = 0.255 * ALTO_PJ;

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
            var dy = p.dy;
            var g = guiaDe(n);
            if (p.sentado && g) {
                var s = g.sentado();
                dy += (e.alturaAsiento() - (p.y - CADERA_SENTADO)) * s;
            }
            var hpx = ALTO_PJ * escala, wpx = hpx * 0.64;
            var pie = e.aPantalla(p.x, p.y + dy);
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
        setTimeout(function () { p.x = x; resolve(); }, dur + 600);
    });
}

/** Salto o rebote vertical (mundo): sube `alto` y vuelve en `ms`. */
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

// ------------------------------------------------------------------ estante: reto, niveles, etapa y vitrina

function etapas() {
    var r = reto();
    return ["Observa el objeto", "Explora las muestras", "Prueba el material", r.etapaTrabajo || "Rellena el cojín", r.etapaFin || "¡Restaurado!"];
}

/** Nombre del reto, las cuatro estrellas de nivel, el icono de la etapa de trabajo y la vitrina de objetos. */
function pintarEstante() {
    var r = reto();
    var poner = function (id, v) { var el = document.getElementById(id); if (el) el.textContent = v || ""; };
    poner("estante-etq", r.etiqueta || ("RETO " + (nivelIdx + 1)));
    poner("estante-nombre", r.nombre);
    var est = document.getElementById("estante-niveles");
    var lista = gameConfig.retos || [];
    if (est) {
        if (est.children.length !== lista.length) {
            est.innerHTML = "";
            lista.forEach(function () { var s = document.createElement("i"); s.className = "fa-solid fa-star nivel-estrella"; est.appendChild(s); });
        }
        [].forEach.call(est.children, function (s, i) {
            s.classList.toggle("hecha", i < nivelesHechos);
            s.classList.toggle("actual", i === nivelIdx && i >= nivelesHechos);
        });
    }
    var iconos = document.querySelectorAll("#estante .etapa");
    if (iconos[3]) iconos[3].className = "fa-solid " + (r.iconoEtapa || "fa-cloud") + " etapa";
    var vit = document.getElementById("estante-vitrina");
    if (vit) {
        if (vit.children.length !== lista.length) {
            vit.innerHTML = "";
            lista.forEach(function (x) { var i = document.createElement("i"); i.className = "fa-solid " + (x.iconoObjeto || "fa-star"); vit.appendChild(i); });
        }
        [].forEach.call(vit.children, function (i, k) {
            i.classList.toggle("hecho", k < nivelesHechos);
            i.classList.toggle("actual", k === nivelIdx);
        });
    }
}

function pintarEtapa(estado) {
    var R = window.ReglasTaller;
    var i = R.etapa(estado);
    var info = esc() ? esc().relleno() : null;
    // dentro de la etapa de trabajo, la barra avanza con cada unidad hecha
    var extra = i === 3 && info ? info.hechos / info.total : 0;
    var lleno = document.getElementById("estante-relleno");
    if (lleno) lleno.style.width = Math.min(100, (i + extra) / 4 * 100) + "%";
    document.querySelectorAll("#estante .etapa").forEach(function (el, k) {
        el.classList.toggle("hecha", k < i || (k === 4 && i === 4));
        el.classList.toggle("actual", k === i && i < 4);
    });
    var txt = document.getElementById("estante-etapa");
    if (txt) txt.textContent = etapas()[i] || "";
    var vit = document.getElementById("estante-vitrina");
    if (vit) vit.classList.toggle("restaurado", i === 4);
    if (i === 4 && vit && vit.children[nivelIdx]) vit.children[nivelIdx].classList.add("hecho");
    document.body.dataset.estado = estado;
}

// ------------------------------------------------------------------ la mano de la demo

/** Mano del tutorial: devuelve la función mover(x, y, fase) en coordenadas del mundo y la de quitar. */
function manoTutorial(e, tk) {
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
    return { mover: mover, quitar: quitar };
}

function demoConMano(e, tk) {
    var m = manoTutorial(e, tk);
    return e.demo(m.mover).then(m.quitar, m.quitar);
}

/** Corre una demo con el botón «Omitir» común: al omitir no se espera la frase, solo el paso en curso. */
async function conOmitir(e, demoMano, habla) {
    var demo = Promise.all([demoMano, habla]);
    if (!window.PedniaOmitirDemo) { await demo; return; }
    var omitida = null;
    var alOmitir = new Promise(function (r) { omitida = r; });
    await window.PedniaOmitirDemo.esperar(Promise.race([demo, alOmitir.then(function () { return demoMano; })]), function () {
        e.cancelarDemo();
        callar();
        omitida();
    });
}

// ------------------------------------------------------------------ presentaciones

/** Nivel 1: el taller se enciende, Zeus se sienta en el sillón duro y se queja, Zoe presenta el reto. */
async function presentar(tk) {
    var e = esc();
    var L = e.layout();
    var r = reto();
    var gz = guiaDe("zeus");
    e.estado("presentacion-taller");
    PJ.zeus.x = L.W + 160;
    PJ.zoe.x = -180;
    await e.presentarTaller();
    if (!vivo(tk)) return;
    // el título solo acompaña la entrada al taller (después lo tapaba el globo de Zeus)
    document.body.classList.add("sin-titulo");
    // Zeus entra caminando y se acerca al sillón
    e.estado("introduccion-zeus");
    await caminarA("zeus", L.sillon.x + 6, 2300, 0.12);
    if (!vivo(tk)) return;
    // se sienta despacio… ¡TOC!
    e.estado("presentacion-sillon");
    PJ.zeus.sentado = true;
    gz = guiaDe("zeus");
    if (gz) await gz.sentar(1, 1100); else await sleep(1100);
    if (!vivo(tk)) return;
    await Promise.all([e.golpeDuro(), sleep(120)]);
    gesto("zeus", "susto");
    var g2 = guiaDe("zeus");
    if (g2) g2.sentar(0, 280);
    await rebotar("zeus", 70, 560);
    PJ.zeus.sentado = false;
    if (!vivo(tk)) return;
    // se toca la espalda y mira el asiento con cara de incomodidad
    await sleep(500);
    gesto("zeus", "piensa");
    var g3 = guiaDe("zeus");
    if (g3) { g3.mirar(-0.9); g3.inclinar(0.6, 500); }
    await sleep(900);
    if (g3) { g3.inclinar(0, 400); g3.mirar("frente"); }
    if (!vivo(tk)) return;
    e.estado("explicacion");
    await decir(r.zeusQueja, "zeus", "no", 9000);
    if (!vivo(tk)) return;
    // Zoe entra, observa el sillón y la cámara destaca la funda abierta
    await caminarA("zoe", L.zoeX, 1900, 0.6);
    if (!vivo(tk)) return;
    e.destacar(true);
    gesto("zoe", "senala");
    await decir(r.zoePresenta, "zoe", "senala", 12000);
    e.destacar(false);
    if (!vivo(tk)) return;
    await caminarA("zeus", L.zeusX, 1300, -0.42);
}

/**
 * Niveles 2 a 4: quien tiene el problema se acerca al objeto, el objeto muestra lo que le pasa (la astilla, la
 * canica atascada, el carrito que cae), lo cuenta, vuelve a su sitio y el otro presenta el reto con el foco.
 */
async function presentarNivel(tk) {
    var e = esc();
    var L = e.layout();
    var r = reto();
    var quien = r.quienProblema === "zeus" ? "zeus" : "zoe";
    var otro = quien === "zoe" ? "zeus" : "zoe";
    var casa = quien === "zoe" ? L.zoeX : L.zeusX;
    e.estado("presentacion-sillon");
    await caminarA(quien, L.sillon.x + (quien === "zoe" ? -250 : 250), 1400, quien === "zoe" ? 0.9 : -0.9);
    if (!vivo(tk)) return;
    gesto(quien, r.gestoProblema || "susto");
    await e.introObjeto();
    if (!vivo(tk)) return;
    e.estado("explicacion");
    await decir(r.problema, quien, "no", 9000);
    if (!vivo(tk)) return;
    await caminarA(quien, casa, 1300, quien === "zoe" ? 0.42 : -0.42);
    if (!vivo(tk)) return;
    e.destacar(true);
    await decir(r.presenta, otro, "senala", 11000);
    e.destacar(false);
}

// ------------------------------------------------------------------ niveles

function reiniciarNivel() {
    rechazos = 0;
    invitoAlgodon = false;
    comentados = {};
    turnoFrase = 0;
    nivelTerminado = false;
    demoTrabajoHecha = false;
}

async function iniciarJuego() {
    if (partidaIniciada) return;
    partidaIniciada = true;
    aplicarAccesibilidad();
    if (escenaLista) await escenaLista;
    var e = esc();
    if (!e) return;
    e.ayudaAutomatica(acc().ayudaAutomatica !== false);
    await entrar(0);
}

/** Entrar al nivel i (0..3): el 1 tiene la presentación completa, la demo y el botón; los demás, cartel e historia. */
async function entrar(i) {
    var tk = ++token;
    var e = esc();
    if (!e) return;
    nivelIdx = i;
    reiniciarNivel();
    jugando = false;
    document.body.classList.add("demo-lock");
    document.body.classList.remove("jugando", "celebrando");
    e.entrada(false);
    e.pista(null);
    var r = reto();
    if (i === 0) {
        document.body.classList.add("presentando");
        await e.cargarReto(0);
        pintarEstante();
        try {
            await presentar(tk);
            if (!vivo(tk)) return;
            document.body.classList.remove("presentando");
            pintarEtapa("explicacion");
            if (acc().mostrarIntro !== false) {
                await conOmitir(e, demoConMano(e, tk), decir(textos().demoTexto, "zoe", "senala", 9000));
                if (!vivo(tk)) return;
            }
        } catch (err) {
            console.warn("[Taller] presentación", err);
        }
        document.body.classList.remove("demo-lock", "presentando");
        var sigue = await esperarBoton(tk, textos().botonComenzar || "¡Comenzar a jugar!");
        if (!vivo(tk) || !sigue) return;
        empezarExploracion(textos().demoFin);
        return;
    }
    mostrarCartel({ etiqueta: "Nivel " + (i + 1), titulo: r.nombre, sub: r.herramienta });
    sfx("aparece");
    await Promise.all([e.cargarReto(i), sleep(1600)]);
    if (!vivo(tk)) return;
    ocultarCartel();
    pintarEstante();
    pintarEtapa("presentacion-sillon");
    try {
        await presentarNivel(tk);
    } catch (err) {
        console.warn("[Taller] presentación del nivel", err);
    }
    if (!vivo(tk)) return;
    document.body.classList.remove("demo-lock");
    empezarExploracion(r.vamos);
}

function empezarExploracion(frase0) {
    var e = esc();
    jugando = true;
    document.body.classList.add("jugando");
    e.estado("exploracion");
    pintarEtapa("exploracion");
    e.entrada(true);
    decir(frase0 || textos().demoFin, "zoe", "senala", 5000);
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
    if (!g || PJ.zeus.sentado) return;
    g.mirar(-0.95);
    if (primera) g.gesto("piensa");
    clearTimeout(tMirar);
    tMirar = setTimeout(function () { var gg = guiaDe("zeus"); if (gg) gg.mirar(-0.42); }, 1600);
}

/** Zoe anima a usar el material correcto (una vez por nivel, cuando el niño ya lo exploró o probó). */
function invitarAlgodon() {
    if (invitoAlgodon) return;
    var info = esc() ? esc().relleno() : null;
    if (info && info.descubierto) return;
    invitoAlgodon = true;
    decirYa(reto().zoeInvita, "zoe", "senala");
}

function alExplora(info) {
    if (!jugando || !info) return;
    zeusCurioso(info.primera);
    if (info.id === correcto() && (comentados["prueba:" + info.id] || comentados[info.id])) { invitarAlgodon(); return; }
    if (info.primera && !comentados[info.id]) {
        var pj = turnoVoz++ % 2 ? "zeus" : "zoe";
        if (decirRapido(material(info.id).comentario, pj, info.id === correcto() ? "risa" : "piensa")) comentados[info.id] = true;
    }
}

function alPrueba(info) {
    if (!jugando || !info) return;
    gesto("zoe", "mira");
    if (info.id === correcto()) {
        comentados["prueba:" + info.id] = true;
        if (info.primera) {
            vozLibreDesde = 0;
            decirRapido(material(info.id).prueba, "zoe", "risa");
            setTimeout(invitarAlgodon, 3600);
        } else invitarAlgodon();
        return;
    }
    if (info.primera) { vozLibreDesde = 0; decirRapido(material(info.id).prueba, "zeus", "no"); }
}

function alRechazo(info) {
    if (!jugando) return;
    var r = reto();
    var texto = window.ReglasTaller.pista(r, rechazos);
    rechazos++;
    gesto("zeus", "no");
    decirYa(texto, "zoe", "piensa");
    var tras = Number(juego().pistaBrilloTras) || 2;
    if (rechazos >= tras && acc().ayudaAutomatica !== false && esc()) esc().pista(correcto());
}

/** El material correcto llegó al objeto. En los niveles de trabajo, la mano enseña una vez cómo se usa. */
async function alDescubierto() {
    if (!jugando) return;
    var tk = token;
    var e = esc();
    var r = reto();
    invitoAlgodon = true;
    gestoAmbos("celebra");
    if (r.objeto === "sillon" || nivelIdx === 0) { decirYa(r.primeraPorcion, "zoe", "celebra"); return; }
    var habla = decirYa(r.primeraPorcion, "zoe", "celebra");
    if (acc().mostrarIntro === false || demoTrabajoHecha) return;
    demoTrabajoHecha = true;
    document.body.classList.add("demo-lock");
    e.entrada(false);
    var m = manoTutorial(e, tk);
    try {
        await conOmitir(e, Promise.resolve(e.demoTrabajo(m.mover)).then(m.quitar, m.quitar), Promise.race([habla, sleep(6000)]));
    } catch (err) {
        console.warn("[Taller] demo del trabajo", err);
    }
    m.quitar();
    if (!vivo(tk)) return;
    document.body.classList.remove("demo-lock");
    if (jugando) {
        e.entrada(true);
        decir(r.ayudaTrabajo, "zoe", "senala", 5000);
    }
}

function alPorcion(info) {
    if (!jugando || !info) return;
    pintarEtapa(esc().estado());
    if (info.hechos >= info.total) return;
    if (info.hechos > 1 && info.hechos % 2 === 0) {
        var pj = turnoVoz++ % 2 ? "zeus" : "zoe";
        decirRapido(frase(reto().bien || textos().rellenoBien, turnoFrase++), pj, "aplaude");
    } else gesto("zeus", "si");
}

function alToqueVacio() {
    if (!jugando) return;
    vozLibreDesde = 0;
    decirRapido(textos().ayudaSinMaterial, "zoe", "senala");
}

function alAyuda(info) {
    if (!jugando || acc().ayudaAutomatica === false) return;
    vozLibreDesde = 0;
    var t = textos(), r = reto();
    var texto;
    if (info && info.descubierto) texto = r.ayudaTrabajo || t.ayudaRellenar;
    else if (comentados[correcto()] || comentados["prueba:" + correcto()]) texto = r.ayudaArrastrar || t.ayudaArrastrar;
    else texto = r.ayudaExplorar || t.ayudaExplorar;
    decirRapido(texto, "zoe", "senala");
}

function alEstado(estado) {
    pintarEtapa(estado);
}

/** El sillón: costura, restauración, Zeus prueba el sillón y se sienta. */
async function finalSillon(tk) {
    var e = esc();
    var r = reto();
    var L = e.layout();
    gestoAmbos("celebra");
    await e.cojinCompleto();
    if (!vivo(tk)) return;
    e.estado("cierre-funda");
    decir(textos().costura, "zoe", "senala", 5000);
    await e.coser();
    if (!vivo(tk)) return;
    e.estado("restauracion-terminada");
    await e.restaurar();
    if (!vivo(tk)) return;
    e.estado("zeus-prueba");
    await caminarA("zeus", L.sillon.x + 6, 1500, -0.2);
    if (!vivo(tk)) return;
    gesto("zeus", "piensa");
    await sleep(800);
    var gz = guiaDe("zeus");
    if (gz) gz.inclinar(1, 500);
    await sleep(350);
    await e.hundir(L.sillon.x - 60, 800);
    if (gz) gz.inclinar(0, 400);
    if (gz) gz.mirar(0.12);
    await sleep(300);
    if (!vivo(tk)) return;
    // se sienta: baja suavemente, el cojín se comprime y recupera parte de su forma alrededor
    PJ.zeus.sentado = true;
    var bajar = gz ? gz.sentar(1, 1300) : sleep(1300);
    await sleep(700);
    sfx("fuushBoing");
    await Promise.all([e.sentarCojin(0.7, 600), bajar]);
    await e.sentarCojin(0.5, 500);
    if (!vivo(tk)) return;
    gesto("zeus", "timido");
    await sleep(500);
    sfx("suspiro");
    await decir(r.zeusComodo, "zeus", "risa", 6000);
    if (!vivo(tk)) return;
    e.estado("celebracion");
    e.fiesta(true);
    sfx("acierto");
    gesto("zoe", "celebra");
    await decir(r.zoeFelicita, "zoe", "celebra", 8000);
}

/** Mesa, tobogán y puente: el objeto queda restaurado y se luce (el mapa, la canica, el carrito). */
async function finalObjeto(tk) {
    var e = esc();
    var r = reto();
    gestoAmbos("celebra");
    sfx("inflar");
    e.estado("restauracion-terminada");
    await e.restaurar();
    if (!vivo(tk)) return;
    e.estado("zeus-prueba");
    await e.finalObjeto();
    if (!vivo(tk)) return;
    e.estado("celebracion");
    e.fiesta(true);
    gestoAmbos("celebra");
    var quien = r.quienProblema === "zeus" ? "zeus" : "zoe";
    await decir(r.acierto, quien, "celebra", 7000);
    if (!vivo(tk)) return;
    await decir(r.felicita, quien === "zoe" ? "zeus" : "zoe", "aplaude", 7000);
}

/** El objeto quedó listo: su cierre (una sola vez por nivel) y el paso al siguiente nivel o al gran final. */
async function alLleno() {
    if (!jugando || nivelTerminado) return;
    nivelTerminado = true;
    jugando = false;
    var tk = token;
    var e = esc();
    var r = reto();
    callar();
    document.body.classList.add("demo-lock", "celebrando");
    e.entrada(false);
    e.pista(null);
    try {
        e.estado("cojin-completo");
        if (r.objeto === "sillon") await finalSillon(tk);
        else await finalObjeto(tk);
    } catch (err) {
        console.warn("[Taller] cierre del nivel", err);
    }
    if (!vivo(tk)) return;
    nivelesHechos = Math.max(nivelesHechos, nivelIdx + 1);
    pintarEstante();
    var total = (gameConfig.retos || []).length;
    if (nivelIdx + 1 < total) {
        sfx("victoria");
        mostrarCartel({ etiqueta: "Nivel " + (nivelIdx + 1), titulo: textos().nivelBien || "¡MUY BIEN!", sub: r.logro || "" });
        await sleep(2400);
        if (!vivo(tk)) return;
        ocultarCartel();
        e.fiesta(false);
        // Zeus se levanta si estaba sentado y vuelve a su sitio
        var gz = guiaDe("zeus");
        if (PJ.zeus.sentado) {
            if (gz) await gz.sentar(0, 500);
            PJ.zeus.sentado = false;
        }
        var L = e.layout();
        await Promise.all([caminarA("zeus", L.zeusX, 1200, -0.42), caminarA("zoe", L.zoeX, 600, 0.42)]);
        if (!vivo(tk)) return;
        entrar(nivelIdx + 1);
        return;
    }
    await completar(tk);
}

/** El gran final después del último reto: mensaje, fiesta y la victoria compartida. */
async function completar(tk) {
    if (finalHecho) return;
    finalHecho = true;
    var e = esc();
    try {
        e.estado("reto-completado");
        sfx("fanfarria");
        e.fiesta(true);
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

/** texto: { etiqueta, titulo, sub }. */
function mostrarCartel(texto) {
    var c = document.getElementById("cartel");
    var o = texto || {};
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
    gameConfig = JSON.parse(readText("config.json?v=20261130j"));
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
    poner("estante-etq", r.etiqueta);
    poner("estante-nombre", r.nombre);
    pintarEstante();
    enlazarMenus();
    aplicarAccesibilidad();

    var E = window.EscenaTaller;
    if (E) {
        E.al("explora", alExplora);
        E.al("prueba", alPrueba);
        E.al("rechazo", alRechazo);
        E.al("descubierto", alDescubierto);
        E.al("porcion", alPorcion);
        E.al("lleno", alLleno);
        E.al("toqueVacio", alToqueVacio);
        E.al("ayuda", alAyuda);
        E.al("estado", alEstado);
        E.al("arrastre", function () { var g = guiaDe("zeus"); if (g && !PJ.zeus.sentado) g.mirar(-0.9); });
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
        entrar: entrar,
        estado: function () {
            var e = esc();
            return { nivel: nivelIdx + 1, hechos: nivelesHechos, estado: e ? e.estado() : null, relleno: e ? e.relleno() : null, jugando: jugando, rechazos: rechazos, finalHecho: finalHecho };
        }
    };
});
