/**
 * ¿Quién se Escondió? El Parque de los Objetos Mágicos — Multisensorial, Percepción visual, Memoria visual, 3-4 años.
 *
 * Un parque mágico con Zoe y Zeus. Arriba, la guirnalda con cuatro insignias (una por actividad) y bajo cada una, cuatro
 * puntitos (sus desafíos). Cuatro actividades de memoria visual, cada una con 4 desafíos sorteados por ReglasParque
 * (reglas.js) y una demo automática con objetos de práctica (cometa, gorra, cuchara, zapato):
 *   1 ¿Quién se escondió?               una hoja gigante tapa a un juguete; tocar la tarjeta del que se escondió.
 *   2 ¡El Arbusto Misterioso!            la nube del arbusto se lleva un objeto de la manta; sacudir su arbustito.
 *   3 ¡Las Casitas de los Juguetes!      una ráfaga los saca a la plaza; llevarlos por su caminito a su casita.
 *   4 ¡La Danza de los Juguetes!         llegan uno a uno a las tarimas; unirlos con la cinta mágica en ese orden.
 * Errores amables (sin perder nada); a los 2 errores, ayuda visual. Con 2 errores en un desafío el siguiente no sube de
 * dificultad y se mira un poco más (apoyo adaptativo). Entre actividades se pasa sola a la siguiente.
 *
 * Aquí no se dibuja (EscenaParque, escena.js) ni se decide (ReglasParque): se enlazan voces, Zoe y Zeus en 3D, botones,
 * insignias y el cierre. Pruebas: ?actividad=N, ?desafio=N, ?sindemo=1, ?final=1 y window.__parque.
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
var fase = "nada";            // nada | presentacion | memoria | ocultar | elegir | acierto | insignia | continuar | demo | final
var retoN = 0, insigniasGanadas = 0;
var retoActual = null;
var esperarAcierto = null;
var avisoAyuda = 0, avisoSacude = 0;
var vistos = [];              // juguetes que salieron en la partida (se reúnen en la escena final)

function leer(ruta) {
    var x = new XMLHttpRequest();
    x.open("GET", ruta, false);
    x.send(null);
    return x.status >= 200 && x.status < 300 ? x.responseText : "";
}
function pausa(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function E() { return window.EscenaParque && window.EscenaParque.listo && window.EscenaParque.listo() ? window.EscenaParque : null; }
function txt() { return cfg.textos || {}; }
function acc() { return cfg.accesibilidad || {}; }
function ajustes() { return cfg.juego || {}; }
function retos() { return cfg.retos || []; }
function sigue(tk) { return tk === turno; }
function $(id) { return document.getElementById(id); }
function snd() { return window.SonidosParque || null; }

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
/** Baja la música mientras pasa algo misterioso (la hoja, la nube, la ráfaga, la cortina) y la vuelve a subir. */
var nivelMusica = null;
function musicaBaja(on) {
    if (!audioFondo) return;
    if (on) { if (nivelMusica == null) nivelMusica = audioFondo.volume; audioFondo.volume = nivelMusica * 0.35; }
    else if (nivelMusica != null) { audioFondo.volume = nivelMusica; nivelMusica = null; }
}

// ------------------------------------------------------------------ elementos sobre el mundo (personajes y globo)

var MUNDO_W = 1600, MUNDO_H = 900;

/*
 * Zoe y Zeus (personajes-3d.js). x = centro de los pies en el mundo; SUELO_PJ = suelo del césped.
 * Solo explican el primer desafío de cada actividad, a los lados del rincón, y luego se van caminando.
 */
var ALTO_PJ = 330, ANCHO_PJ = 204, SUELO_PJ = 812;
var LUGAR = {
    fuera: { zoe: -170, zeus: 1770 },
    hoja: { zoe: 250, zeus: 1360 },
    arbusto: { zoe: 230, zeus: 1380 },
    casitas: { zoe: 150, zeus: 1450 },
    danza: { zoe: 200, zeus: 1400 },
    final: { zoe: 260, zeus: 1340 }
};
var MIRA = { izq: 0.4, der: -0.4 };
var PJ = { zoe: { x: LUGAR.fuera.zoe, mira: MIRA.izq }, zeus: { x: LUGAR.fuera.zeus, mira: MIRA.der } };
var quienHabla = "zoe";
var GLOBO_ANCHO = 420;
var CENTRO_LIBRE = [560, 1040];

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
    var g = window.PjParque && window.PjParque[quien];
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
    // el globo nunca tapa el centro del rincón: se corre al lado de quien habla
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
    var g = window.PjParque && window.PjParque[quien];
    if (g) { g.mirar(x > x0 ? 1 : -1); g.caminar(true, Math.abs(x - x0) / (dur / 1000)); }
    var t0 = performance.now();
    return new Promise(function (resolve) {
        var hecho = false;
        var fin = function () {
            if (hecho) return;
            hecho = true;
            p.x = x;
            var gg = window.PjParque && window.PjParque[quien];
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
    var L = LUGAR[lugar] || LUGAR.hoja;
    return Promise.all([caminarA("zoe", L.zoe, ms, MIRA.izq), caminarA("zeus", L.zeus, ms, MIRA.der)]);
}
function ponerEn(lugar) {
    PJ.zoe.x = LUGAR[lugar].zoe; PJ.zeus.x = LUGAR[lugar].zeus;
    PJ.zoe.mira = MIRA.izq; PJ.zeus.mira = MIRA.der;
    ["zoe", "zeus"].forEach(function (n) { var g = pj3d(n); if (g) { g.caminar(false); g.mirar(PJ[n].mira); } });
}
/** Zoe y Zeus se despiden y salen caminando (solo explican el primer desafío de cada actividad). */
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
        VolumenPolimotor.iniciar({ sonidos: window.SonidosParque, fondoPorDefecto: acc().volumenFondo || 20, efectosPorDefecto: 85 });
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

// ------------------------------------------------------------------ menús, accesibilidad y botones de ayuda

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

/** Cambia de fase y deja los botones de ayuda activos solo cuando el niño juega. */
function ponerFase(f) {
    fase = f;
    ["btn-repetir", "btn-nombres", "btn-ayuda"].forEach(function (id) {
        var b = $(id);
        if (!b) return;
        var activo = f === "elegir" || (id === "btn-repetir" && f === "presentacion");
        // bajo la hoja gigante, escuchar los nombres daría la respuesta: el botón se ve apagado
        if (id === "btn-nombres" && desafio && desafio.actividad === "hoja") activo = false;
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
    }
}

// ------------------------------------------------------------------ partida: 4 actividades × 4 desafíos

/** Registro: id de config.retos → función que juega UN desafío ya sorteado (resuelve true al resolverlo). */
var RETOS = { hoja: desafioHoja, arbusto: desafioArbusto, casitas: desafioCasitas, danza: desafioDanza };
var DEMOS = { hoja: demoHoja, arbusto: demoArbusto, casitas: demoCasitas, danza: demoDanza };
var desafio = null, desafioN = 0, erroresDesafio = 0, erroresPorId = {}, colocados = 0, pasoActual = 0, preguntaActual = null, apoyo = false;

// ---- textos con el nombre del objeto
function catObj(id) { return ((ajustes().catalogo || {})[id]) || { nombre: id, art: "el" }; }
function conArt(id) { var c = catObj(id); return c.art + " " + (c.corto || c.nombre); }
function frase(t, id, extra) {
    if (!t) return "";
    if (id) {
        var o = conArt(id);
        t = t.split("{Obj}").join(o.charAt(0).toUpperCase() + o.slice(1)).split("{obj}").join(o);
    }
    Object.keys(extra || {}).forEach(function (k) { t = t.split("{" + k + "}").join(extra[k]); });
    return t;
}
function lista(ids) {
    var n = ids.map(conArt);
    return n.length > 1 ? n.slice(0, -1).join(", ") + " y " + n[n.length - 1] : (n[0] || "");
}
function nombreCasa(col) { var c = (ajustes().casas || {})[col]; return (c && c.nombre) || col; }
function catalogoIds() { var c = ajustes().catalogo || {}; return Object.keys(c).filter(function (id) { return !c[id].practica; }); }
function preguntar(texto, quien) { preguntaActual = { texto: texto, quien: quien || "zoe" }; gestoPj(quien || "zoe", "senala"); return decirYa(texto, quien || "zoe"); }
function params() { try { return new URLSearchParams(location.search); } catch (e) { return { get: function () { return null; } }; } }
function anotar(ids) { (ids || []).forEach(function (id) { if (vistos.indexOf(id) < 0) vistos.push(id); }); }
/** Tiempo de observación: al menos observacionMs desde que empezó a mirar y margenMs después de la última voz. */
async function observar(t0) {
    var A = ajustes(), base = (Number(A.observacionMs) || 7000) * (apoyo ? Number((A.apoyo || {}).extraObservacion) || 1.3 : 1);
    if (vozEnCurso) await Promise.race([vozEnCurso, pausa(3000)]);
    await pausa(Math.max(Number(A.margenMs) || 1000, base - (Date.now() - t0)));
}

async function arrancar() {
    var tk = ++turno;
    await escenaLista;
    var e = E();
    if (!e) { console.warn("[Parque] la escena no está lista; no se puede arrancar"); return; }
    if (!sigue(tk)) return;
    jugando = true;
    vistos = [];
    var desde = Math.max(0, Math.min(3, (Number(params().get("actividad")) || 1) - 1));
    e.insignias(desde);
    insigniasGanadas = desde;
    for (var i = 0; i < 4; i++) e.puntosDesafio(i, i < desde ? 4 : 0);
    ponerEn("fuera");
    if (params().get("final") === "1") { e.insignias(4); anotar(["pato", "dinosaurio", "tambor", "oso", "tren", "flor"]); escenaFinal(tk); return; }
    await jugarRetos(tk, desde);
}

async function jugarRetos(tk, desde) {
    for (var i = desde; i < retos().length; i++) {
        var r = retos()[i], fn = r && !r.pendiente ? RETOS[r.id] : null;
        if (!fn) break;
        retoN = i;
        retoActual = r;
        var ok = await jugarActividad(tk, r, i, fn);
        if (!ok || !sigue(tk)) return;
        await ganarInsignia(tk, i);
        if (!sigue(tk)) return;
        if (i < retos().length - 1) { await pasarDeNivel(tk, r); if (!sigue(tk)) return; }
    }
    escenaFinal(tk);
}

/** Una actividad: rincón del parque, letrero, demo automática y sus 4 desafíos sorteados. */
async function jugarActividad(tk, r, i, fn) {
    var e = E();
    desafio = null;
    ponerFase("presentacion");
    bloquear(true);
    e.entrada(false);
    e.decorado(r.id);
    await Promise.all([letrero(r, 2400), irA(r.id, 1600)]);
    if (!sigue(tk)) return false;
    if (acc().mostrarIntro !== false && params().get("sindemo") !== "1" && DEMOS[r.id]) await correrDemo(tk, DEMOS[r.id]);
    if (!sigue(tk)) return false;
    var previo = null, dPrevio = null, des = r.desafios || [], usados = [];
    var desdeK = Math.max(0, Math.min(3, (Number(params().get("desafio")) || 1) - 1));
    if (i !== Math.max(0, (Number(params().get("actividad")) || 1) - 1)) desdeK = 0;
    if (desdeK > 0) await salirPjs(tk);
    apoyo = false;
    for (var k = desdeK; k < des.length; k++) {
        desafioN = k;
        // apoyo adaptativo: tras un desafío con 2 errores el siguiente no sube de dificultad
        var d = des[k];
        if (apoyo && dPrevio && ((d.n || 0) > (dPrevio.n || 0) || (d.opciones || 0) > (dPrevio.opciones || 0) || d.nubeLarga || d.pausaLarga)) d = dPrevio;
        desafio = window.ReglasParque.sortear(r.id, d, k, previo, Math.random, catalogoIds(), usados);
        desafio.d = d;
        usados = usados.concat(window.ReglasParque.principales(r.id, desafio));
        anotar(window.ReglasParque.principales(r.id, desafio));
        erroresDesafio = 0; erroresPorId = {}; colocados = 0; pasoActual = 0; preguntaActual = null;
        var ok = await fn(tk, r, desafio, k);
        if (!ok || !sigue(tk)) return false;
        e.puntosDesafio(i, k + 1, true);
        apoyo = erroresDesafio >= (Number((ajustes().apoyo || {}).erroresParaApoyo) || 2);
        previo = desafio; dPrevio = d;
        await pausa(500);
        if (k < des.length - 1) { await e.despejar(); if (!sigue(tk)) return false; }
    }
    return true;
}

/** Entre niveles: Zoe celebra la insignia y el juego pasa solo al siguiente (sin botón que esperar). */
async function pasarDeNivel(tk, r) {
    ponerFase("continuar");
    bloquear(true);
    await Promise.race([decir(((r || {}).voces || {}).insignia, "zoe", 4500), pausa(4500)]);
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

/** Los personajes presentan el primer desafío y luego se van. */
async function presentar(tk, V, k, otra) {
    gestoPj("zoe", "saluda"); gestoPj("zeus", "saluda");
    var vz = decirYa(k > 0 && otra ? otra : V.presentacion, "zoe");
    await Promise.race([vz, pausa(5500)]);
    if (!sigue(tk)) return false;
    if (k === 0) { await salirPjs(tk); if (!sigue(tk)) return false; }
    return true;
}
/** Nombra uno a uno los juguetes visibles, cada uno con su animación propia. */
async function nombrarTodos(tk, ids, V) {
    var e = E();
    for (var j = 0; j < ids.length; j++) {
        await Promise.all([e.gracia(ids[j]), decir(frase(V.nombrar, ids[j]), j % 2 ? "zeus" : "zoe", 2600)]);
        if (!sigue(tk)) return false;
    }
    return true;
}

// ------------------------------------------------------------------ actividad 1: ¿Quién se escondió? (la hoja gigante)

async function desafioHoja(tk, r, s, k) {
    var e = E(), V = r.voces || {};
    ponerFase("presentacion");
    bloquear(true);
    e.entrada(false);
    e.prepararHoja(s);
    var t0 = Date.now();
    var ll = e.llegarJuguetes(s.juguetes);
    if (!(await presentar(tk, V, k, V.presentacionOtra))) return false;
    await ll;
    if (!sigue(tk)) return false;
    ponerFase("memoria");
    if (!(await nombrarTodos(tk, s.juguetes, V))) return false;
    await observar(t0);
    if (!sigue(tk)) return false;
    // la hoja gigante cae y tapa a uno
    ponerFase("ocultar");
    musicaBaja(true);
    decirYa(V.hoja, "zoe");
    await e.caerHoja(s.pos);
    musicaBaja(false);
    if (!sigue(tk)) return false;
    await Promise.race([preguntar(V.pregunta, "zoe"), pausa(7000)]);
    if (!sigue(tk)) return false;
    await e.mostrarTarjetas(s.opciones);
    if (!sigue(tk)) return false;
    return turnoDelNino();
}

// ------------------------------------------------------------------ actividad 2: ¡El Arbusto Misterioso!

async function desafioArbusto(tk, r, s, k) {
    var e = E(), V = r.voces || {}, A = ajustes();
    ponerFase("presentacion");
    bloquear(true);
    e.entrada(false);
    e.prepararArbusto(s.manta.length);
    var t0 = Date.now();
    var ll = e.ponerEnManta(s.manta);
    if (!(await presentar(tk, V, k))) return false;
    await ll;
    if (!sigue(tk)) return false;
    ponerFase("memoria");
    if (!(await nombrarTodos(tk, s.manta, V))) return false;
    await observar(t0);
    if (!sigue(tk)) return false;
    ponerFase("ocultar");
    musicaBaja(true);
    decirYa(V.nube, "zoe");
    await e.nubeArbusto(s.hueco, s.nubeLarga ? Number(A.nubeLargaMs) || 2500 : Number(A.nubeMs) || 1200);
    musicaBaja(false);
    if (!sigue(tk)) return false;
    await e.mostrarArbustitos(s.opciones);
    if (!sigue(tk)) return false;
    await Promise.race([preguntar(V.pregunta, "zoe"), pausa(8000)]);
    if (!sigue(tk)) return false;
    return turnoDelNino();
}

// ------------------------------------------------------------------ actividad 3: ¡Las Casitas de los Juguetes!

function siguienteEnPlaza() {
    var e = E(), sc = e && e.probar ? e.probar.escena() : null;
    if (!sc || !desafio || !desafio.plaza) return null;
    return desafio.plaza.filter(function (id) { return sc.obj[id] && sc.obj[id].estado === "plaza"; })[0] || null;
}
function preguntaCasa(V, id) { return frase(catObj(id).art === "la" ? (V.preguntaLa || V.pregunta) : V.pregunta, id); }
async function desafioCasitas(tk, r, s, k) {
    var e = E(), V = r.voces || {};
    ponerFase("presentacion");
    bloquear(true);
    e.entrada(false);
    e.prepararCasitas(s.casas);
    if (!(await presentar(tk, V, k))) return false;
    var t0 = Date.now();
    ponerFase("memoria");
    for (var j = 0; j < s.juguetes.length; j++) {
        await Promise.all([e.irACasa(s.juguetes[j], j), decir(frase(V.vive, s.juguetes[j], { casa: nombreCasa(s.casas[j]) }), j % 2 ? "zeus" : "zoe", 3600)]);
        if (!sigue(tk)) return false;
    }
    await e.mostrarEnCasas(s.juguetes);
    if (!sigue(tk)) return false;
    await observar(t0);
    if (!sigue(tk)) return false;
    ponerFase("ocultar");
    musicaBaja(true);
    decirYa(V.cambio, "zoe");
    await e.rafaga(s.plaza);
    musicaBaja(false);
    if (!sigue(tk)) return false;
    var primero = siguienteEnPlaza() || s.plaza[0];
    await Promise.race([preguntar(preguntaCasa(V, primero), "zoe"), pausa(7000)]);
    if (!sigue(tk)) return false;
    return turnoDelNino();
}

// ------------------------------------------------------------------ actividad 4: ¡La Danza de los Juguetes!

async function desafioDanza(tk, r, s, k) {
    var e = E(), V = r.voces || {}, A = ajustes(), n = s.secuencia.length, ms = Number(A.secuenciaMs) || 3000;
    ponerFase("presentacion");
    bloquear(true);
    e.entrada(false);
    e.prepararDanza(n);
    if (!(await presentar(tk, V, k))) return false;
    ponerFase("memoria");
    for (var j = 0; j < n; j++) {
        var id = s.secuencia[j], t = j === 0 ? V.primero : (j === n - 1 ? V.final : V.despues);
        await e.llegarDanza(id, j);
        if (!sigue(tk)) return false;
        var t0 = Date.now();
        await decir(frase(t, id), "zoe", 3500);
        await pausa(Math.max(300, ms * (apoyo ? 1.3 : 1) - (Date.now() - t0)));
        if (!sigue(tk)) return false;
        await e.aTarima(id, j);
        if (!sigue(tk)) return false;
    }
    ponerFase("ocultar");
    musicaBaja(true);
    decirYa(V.cortina, "zoe");
    await e.ocultarDanza(s.pausaLarga ? Number(A.pausaLargaMs) || 3000 : Number(A.pausaSecuenciaMs) || 1500);
    musicaBaja(false);
    if (!sigue(tk)) return false;
    await e.aFlores(s.flores);
    if (!sigue(tk)) return false;
    await Promise.race([preguntar(V.pregunta, "zoe"), pausa(7000)]);
    if (!sigue(tk)) return false;
    return turnoDelNino();
}

// ------------------------------------------------------------------ respuestas del niño

function contarError(id) {
    erroresDesafio++;
    erroresPorId[id] = (erroresPorId[id] || 0) + 1;
    return erroresPorId[id];
}
function puedeJugar() { return jugando && fase === "elegir" && E() && desafio; }

/** Actividad 1: tocó una tarjeta. */
function alElegido(d) {
    var e = E(), V = (retoActual || {}).voces || {}, s = desafio;
    if (!puedeJugar() || !d) { if (e) e.ocupado(false); return; }
    var tk = turno;
    if (window.ReglasParque.validar(s, { id: d.id }) === "acierto") {
        ponerFase("acierto");
        e.entrada(false);
        bloquear(true);
        var vz = decirYa(frase(V.acierto, d.id), "zoe");
        Promise.all([e.aciertoHoja(d.id), Promise.race([vz, pausa(6000)])]).then(function () { if (sigue(tk)) resolver(); });
        return;
    }
    decirYa(V.error, "zoe");
    e.errorHoja(d.id);
    if (contarError(d.id) === 1 && erroresDesafio >= (Number(ajustes().erroresAyuda) || 2)) ayudaVisual(true);
}

/** Actividad 2: sacudió un arbustito (o lo mantuvo pulsado). */
function alSacudido(d) {
    var e = E(), V = (retoActual || {}).voces || {}, s = desafio;
    if (!puedeJugar() || !d) { if (e) e.ocupado(false); return; }
    var tk = turno;
    if (window.ReglasParque.validar(s, { id: d.id }) === "acierto") {
        ponerFase("acierto");
        e.entrada(false);
        bloquear(true);
        var vz = decirYa(frase(V.acierto, d.id), "zoe");
        Promise.all([e.aciertoArbusto(d.id), Promise.race([vz, pausa(6000)])]).then(function () { if (sigue(tk)) resolver(); });
        return;
    }
    decirYa(V.error, "zoe");
    e.errorArbusto(d.id);
    if (contarError(d.id) === 1 && erroresDesafio >= (Number(ajustes().erroresAyuda) || 2)) ayudaVisual(true);
}
/** Un toque corto en un arbustito: tiembla y Zoe recuerda el gesto (no cuenta como respuesta). */
function alToqueCorto() {
    var V = (retoActual || {}).voces || {};
    if (!puedeJugar() || Date.now() - avisoSacude < 4000) return;
    avisoSacude = Date.now();
    decirYa(V.sacude, "zoe");
}

/** Actividad 3: un juguete llegó a la puerta de una casita. */
function alColocar(d) {
    var e = E(), V = (retoActual || {}).voces || {}, s = desafio;
    if (!puedeJugar() || !d) { if (e && d && desafio) { var sc = e.probar.escena(); if (sc && sc.obj[d.id]) e.volverAPlaza(sc.obj[d.id], false); } return; }
    var tk = turno;
    if (window.ReglasParque.validar(s, { id: d.id, casa: d.casa }) === "acierto") {
        colocados++;
        var fin = colocados >= s.juguetes.length;
        gestoPj("zoe", "celebra");
        if (fin) { ponerFase("acierto"); e.entrada(false); bloquear(true); }
        var vz = decirYa(frase(V.acierto, d.id, { casa: nombreCasa(s.casas[d.casa]) }), "zoe");
        e.entrarCasa(d.id, d.casa).then(async function () {
            if (!sigue(tk)) return;
            if (!fin) {
                var sig = siguienteEnPlaza();
                if (sig) { await Promise.race([vz, pausa(4000)]); if (sigue(tk) && fase === "elegir") preguntar(preguntaCasa(V, sig), "zoe"); }
                return;
            }
            await Promise.race([vz, pausa(4000)]);
            await Promise.race([decirYa(V.fin, "zoe"), pausa(4000)]);
            if (sigue(tk)) resolver();
        });
        return;
    }
    decirYa(V.error, "zoe");
    e.tocarPuertaMal(d.id, d.casa);
    if (contarError(d.id) >= (Number(ajustes().erroresAyuda) || 2)) {
        var bien = s.juguetes.indexOf(d.id);
        setTimeout(function () { if (E()) E().pistaCasa(bien); }, 1600);
    }
    if (erroresDesafio === 2) latir("btn-ayuda");
}

/** Actividad 4: la cinta (o un toque) llegó a un juguete. */
function alCinta(d) {
    var e = E(), V = (retoActual || {}).voces || {}, s = desafio;
    if (!puedeJugar() || !d) return;
    var tk = turno, paso = pasoActual;
    if (window.ReglasParque.validar(s, { id: d.id, paso: paso }) === "acierto") {
        pasoActual++;
        var fin = pasoActual >= s.secuencia.length;
        if (fin) { ponerFase("acierto"); e.entrada(false); bloquear(true); }
        else decirYa(frase(V.aciertoPaso, d.id), "zoe");
        e.pasoDanza(d.id, paso).then(async function () {
            if (!fin || !sigue(tk)) return;
            celebrarPjs();
            var vz = decirYa(V.acierto, "zoe");
            await e.completarDanza();
            await Promise.race([vz, pausa(5000)]);
            if (sigue(tk)) resolver();
        });
        return;
    }
    decirYa(V.error, "zoe");
    e.errorDanza(d.id);
    if (contarError(d.id) === 1 && erroresDesafio >= (Number(ajustes().erroresAyuda) || 2)) ayudaVisual(true);
}

/** Ayuda visual de cada actividad (botón de la bombilla o tras varios errores). */
async function ayudaVisual(auto) {
    var e = E(), V = (retoActual || {}).voces || {}, s = desafio;
    if (!e || !s || fase !== "elegir") return;
    if (!auto) pulsar("btn-ayuda");
    decirYa(V.ayuda, "zoe");
    if (s.actividad === "hoja") await e.ayudaHoja();
    else if (s.actividad === "arbusto") await e.ayudaArbusto();
    else if (s.actividad === "casitas") await e.ayudaCasitas(s.juguetes);
    else await e.ayudaDanza(s.secuencia, pasoActual);
}

/** Zoe nombra lo que el niño puede elegir y cada objeto da un saltito (bajo la hoja no: sería la respuesta). */
function escucharNombres() {
    var e = E(), s = desafio;
    if (!e || !s || fase !== "elegir") { negar("btn-nombres"); return; }
    if (s.actividad === "hoja") { negar("btn-nombres"); decirYa(txt().nombresApagado, "zoe"); return; }
    pulsar("btn-nombres");
    var sc = e.probar.escena(), ids;
    if (s.actividad === "arbusto") ids = s.opciones.slice();
    else if (s.actividad === "casitas") ids = s.plaza.filter(function (id) { return sc.obj[id] && sc.obj[id].estado === "plaza"; });
    else ids = s.flores.filter(function (id) { return sc.obj[id] && sc.obj[id].estado === "flor"; });
    if (!ids.length) return;
    decirYa(frase(txt().nombres || "Mira: {lista}.", null, { lista: lista(ids) }), "zoe");
    ids.forEach(function (id, k) { setTimeout(function () { if (E()) E().saltito(id); }, k * 500); });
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
    try { await paso(decirYa(txt().demo, "zoe")); await fn(e, paso); await paso(pausa(400)); await paso(decir(txt().demoFin, "zoe", 3000)); }
    catch (err) { if (err !== "omitida") console.warn("[Parque] demo", err); }
    if (c) c.ocultar();
    e.manoOcultar();
    if (omit) await pausa(1300);
    await e.despejar();
}
/* La mano primero se equivoca (sin mostrar cuál es la buena de entrada) y después acierta. */
async function demoHoja(e, paso) {
    e.prepararHoja({ juguetes: ["gorra", "cuchara", "zapato"], hoja: { color: "verde", forma: "roble" } });
    await paso(e.llegarJuguetes(["gorra", "cuchara", "zapato"]));
    await paso(pausa(900));
    await paso(e.caerHoja(1));
    await paso(e.mostrarTarjetas(["cometa", "zapato", "cuchara"]));
    await paso(e.demoTarjeta("cometa"));
    await paso(e.errorHoja("cometa"));
    await paso(e.demoTarjeta("cuchara"));
    e.manoOcultar();
    await paso(e.aciertoHoja("cuchara"));
}
async function demoArbusto(e, paso) {
    e.prepararArbusto(3);
    await paso(e.ponerEnManta(["gorra", "cuchara", "zapato"]));
    await paso(pausa(900));
    await paso(e.nubeArbusto(1, 1200));
    await paso(e.mostrarArbustitos(["cometa", "cuchara", "tambor"]));
    await paso(e.demoSacudir("cometa"));
    await paso(e.errorArbusto("cometa"));
    await paso(e.demoSacudir("cuchara"));
    e.manoOcultar();
    await paso(e.aciertoArbusto("cuchara"));
}
async function demoCasitas(e, paso) {
    e.prepararCasitas(["roja", "azul"]);
    await paso(e.irACasa("gorra", 0));
    await paso(e.irACasa("zapato", 1));
    await paso(e.rafaga(["zapato", "gorra"]));
    await paso(e.demoLlevar("gorra", 1));
    await paso(e.tocarPuertaMal("gorra", 1));
    await paso(e.demoLlevar("gorra", 0));
    await paso(e.entrarCasa("gorra", 0));
    await paso(e.demoLlevar("zapato", 1));
    e.manoOcultar();
    await paso(e.entrarCasa("zapato", 1));
}
async function demoDanza(e, paso) {
    e.prepararDanza(2);
    await paso(e.llegarDanza("gorra", 0)); await paso(pausa(700)); await paso(e.aTarima("gorra", 0));
    await paso(e.llegarDanza("zapato", 1)); await paso(pausa(700)); await paso(e.aTarima("zapato", 1));
    await paso(e.ocultarDanza(1000));
    await paso(e.aFlores(["zapato", "gorra"]));
    await paso(e.demoCinta(["zapato"]));
    await paso(e.errorDanza("zapato"));
    e.demoFinCinta();
    await paso(e.demoCinta(["gorra", "zapato"]));
    e.demoFinCinta();
    e.manoOcultar();
    await paso(e.pasoDanza("gorra", 0));
    await paso(e.pasoDanza("zapato", 1));
    await paso(e.completarDanza());
}

// ------------------------------------------------------------------ cierre (escena breve, sin resumen, y cortinilla)

async function escenaFinal(tk) {
    if (finalizando) return;
    finalizando = true;
    jugando = false;
    desafio = null;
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
    var elegidos = vistos.slice().sort(function () { return Math.random() - 0.5; }).slice(0, 6);
    var cine = e ? Promise.resolve(e.celebrarFinal(elegidos)).catch(function (err) { console.warn("[Parque] final", err); }) : Promise.resolve();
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
    cfg = JSON.parse(leer("config.json?v=20261210n"));
    var crudo = leer("../../../intro.json");
    introCfg = crudo ? JSON.parse(crudo) : { personajes: [] };
    introCfg.conversacion = txt().conversacion || [];
    if (!cfg.accesibilidad) cfg.accesibilidad = {};
    dialogoIntro();
    if (window.TextoVoz && TextoVoz.iniciar) TextoVoz.iniciar(cfg, introCfg, { obtenerAudioFondo: function () { return audioFondo; }, volumenFondo: volMusica() });
    menus();
    aplicarAcc();
    ponerFase("nada");

    var Esc = window.EscenaParque;
    if (Esc) {
        Esc.al("elegido", alElegido);
        Esc.al("sacudido", alSacudido);
        Esc.al("toqueCorto", alToqueCorto);
        Esc.al("colocar", alColocar);
        Esc.al("cinta", alCinta);
        Esc.al("ayuda", alAyuda);
        escenaLista = Esc.montar($("escenario"), cfg).then(function (ok) {
            if (!ok) console.warn("[Parque] la escena no se pudo montar");
            if (ok) Esc.ayudaAutomatica(acc().ayudaAutomatica !== false);
            return ok;
        });
    } else {
        console.warn("[Parque] falta escena.js (EscenaParque)");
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

    // pruebas: empezar sin portada ni intro, jugar con los mismos manejadores y ver el estado
    var P = function () { var e = E(); return e && e.probar ? e.probar : null; };
    window.__parque = {
        estado: function () { var p = P(); return { fase: fase, actividad: retoN + 1, desafio: desafioN + 1, sorteo: desafio, insignias: insigniasGanadas, jugando: jugando, apoyo: apoyo, paso: pasoActual, escena: p ? p.info() : null }; },
        tocar: function (id) { var p = P(); return p ? p.tocar(id) : false; },
        sacudir: function (id) { var p = P(); return p ? p.sacudir(id) : false; },
        llevar: function (id, casa) { var p = P(); return p ? p.llevar(id, casa) : false; },
        trazar: function (ids) { var p = P(); return p ? p.trazar(ids) : false; },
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
