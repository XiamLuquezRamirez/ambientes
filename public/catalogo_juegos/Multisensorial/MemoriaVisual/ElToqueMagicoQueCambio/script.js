/**
 * El Toque Mágico 3D — ¿Qué Cambió? (Multisensorial, Memoria visual, 3-4 años). Ficha: docs/juegos/multisensorial/fichas/25-…
 *
 * Cuatro niveles de 4 ítems (todos sorteados por ReglasToque): observar → la magia tapa → uno cambia → encontrarlo.
 *   1 globos    Los Globos Mágicos de Zeus          tocar el globo que cambió de color (el reto original)
 *   2 flores    El Jardín de las Flores Cambiantes  mantener el dedo sobre la flor que cambió (la regadera la riega)
 *   3 animales  Los Animalitos Transformados        frotar al animalito que cambió (se le quita la magia)
 *   4 formas    La Máquina de las Formas Mágicas    deslizar hacia la máquina el objeto que cambió
 * Portada → intro 3D → edad → por nivel: letrero, Zoe y Zeus entran caminando, demo con objetos de práctica (botón
 * Omitir común), ítem 1 presentado por ellos (señalan y se despiden), ítems 2 a 4 solo con el globo; insignia y paso
 * automático al nivel siguiente. Final: escena breve de celebración en 3D y la cortinilla compartida.
 *
 * Aquí no se decide (ReglasToque) ni se dibuja (EscenaToque, escena3d.js, módulo three.js): se enlazan voces,
 * personajes, progreso, botones y cierre. Pruebas: ?nivel=N, ?sindemo=1, ?final=1 y window.__toque.
 */
"use strict";

var cfg = null, introCfg = null;
var turno = 0, jugando = false, finalizando = false;
var vozEnCurso = null, vozLibre = 0;
var audioFondo = null, audioListo = false, volumenIniciado = false;
var escenaLista = null;
var nivelN = 0, itemN = 0, erroresItem = 0, memoria = null, itemActual = null;
var enDemo = false, cerrandoItem = false, preguntaActual = null;

function leer(ruta) { var x = new XMLHttpRequest(); x.open("GET", ruta, false); x.send(null); return x.status >= 200 && x.status < 300 ? x.responseText : ""; }
function pausa(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function E() { return window.EscenaToque && window.EscenaToque.listo() ? window.EscenaToque : null; }
function R() { return window.ReglasToque; }
function esperarEscena() {
    return new Promise(function (resolve) {
        var t0 = Date.now();
        (function mirar() {
            if (window.EscenaToque) { resolve(window.EscenaToque); return; }
            if (Date.now() - t0 > 10000) { resolve(null); return; }
            setTimeout(mirar, 40);
        })();
    });
}
function txt() { return cfg.textos || {}; }
function acc() { return cfg.accesibilidad || {}; }
function ajustes() { return cfg.juego || {}; }
function retos() { return cfg.retos || []; }
function reto() { return retos()[nivelN] || retos()[0]; }
function sigue(tk) { return tk === turno; }
function $(id) { return document.getElementById(id); }
function frase(k, item, puesto) { return R().frase(cfg, reto(), k, item, puesto); }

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

// ------------------------------------------------------------------ globo de diálogo (sobre la cabeza o abajo al centro)

var quienHabla = "zoe";
function plano(t) { return window.TextoVoz && TextoVoz.textoPlano ? TextoVoz.textoPlano(t) : t; }
function globo(texto, quien) {
    var g = $("globo");
    if (!g) return;
    if (!texto) { g.hidden = true; return; }
    quienHabla = quien === "zeus" ? "zeus" : "zoe";
    $("globo-nombre").textContent = quien === "zeus" ? "Zeus" : "Zoe";
    $("globo-texto").textContent = plano(texto);
    g.classList.toggle("es-zeus", quien === "zeus");
    var nuevo = g.hidden;
    g.hidden = false;
    if (nuevo) { g.classList.remove("entra"); void g.offsetWidth; g.classList.add("entra"); }
}
function colocarGlobo() {
    var g = $("globo"), e = E();
    if (g && !g.hidden) {
        var w = g.offsetWidth || 400, h = g.offsetHeight || 90, W = window.innerWidth, H = window.innerHeight;
        var x, y, cola = null;
        var p = e && e.pj.dentro(quienHabla) ? e.pj.pantalla(quienHabla) : null;
        if (p) {
            x = Math.max(10, Math.min(W - w - 10, p.x - (p.x < W / 2 ? 50 : w - 50)));
            y = Math.max(96, p.y - h - 26);
            cola = Math.max(24, Math.min(w - 24, p.x - x)) + "px";
        } else {
            // abajo al centro, entre los botones de ayuda y los de accesibilidad: no tapa los objetos ni el progreso
            x = (W - w) / 2;
            y = H - h - 22;
        }
        var tr = "translate(" + Math.round(x) + "px," + Math.round(y) + "px)";
        if (g.style.transform !== tr) g.style.transform = tr;
        g.classList.toggle("sin-cola", !cola);
        if (cola) g.style.setProperty("--cola", cola);
    }
    requestAnimationFrame(colocarGlobo);
}

// ------------------------------------------------------------------ voces

function hablar(texto, quien) {
    quien = quien === "zeus" ? "zeus" : "zoe";
    if (!texto) return Promise.resolve();
    globo(texto, quien);
    var e = E();
    var limpiar = function () {
        if (e) e.pj.hablar(quien, false);
        if (window.SonidosToque) SonidosToque.agachar(false);
        setTimeout(function () { if ($("globo-texto").textContent === plano(texto)) globo(""); }, 1500);
    };
    if (cfg.mostrarFeedBack === false || !window.TextoVoz || !TextoVoz.hablar) { var p0 = pausa(Math.min(5000, 1200 + texto.length * 45)); p0.then(limpiar); return p0; }
    if (e) e.pj.hablar(quien, true);
    if (window.SonidosToque) SonidosToque.agachar(true);
    var p = Promise.resolve(TextoVoz.hablar(texto, quien)).then(limpiar, limpiar);
    vozEnCurso = p;
    p.then(function () { if (vozEnCurso === p) vozEnCurso = null; });
    return p;
}
function decir(v, tope) {
    if (!v || !v.texto) return Promise.resolve();
    var tk = turno;
    var antes = vozEnCurso ? Promise.race([vozEnCurso, pausa(900)]) : Promise.resolve();
    return antes.then(function () {
        if (!sigue(tk)) return;
        vozEnCurso = null;
        return Promise.race([hablar(v.texto, v.voz), pausa(tope || 6500)]);
    });
}
function decirYa(v) { if (!v || !v.texto) return Promise.resolve(); callar(); vozLibre = Date.now() + (Number(ajustes().vozPausaMs) || 2200); return Promise.race([hablar(v.texto, v.voz), pausa(8000)]); }
function comentar(v) {
    var t = Date.now();
    if (!v || !v.texto || vozEnCurso || t < vozLibre) return false;
    vozLibre = t + (Number(ajustes().vozPausaMs) || 2200);
    hablar(v.texto, v.voz);
    return true;
}
function callar() {
    vozEnCurso = null;
    if (window.TextoVoz) { if (TextoVoz.vaciar) TextoVoz.vaciar(); if (TextoVoz.detener) TextoVoz.detener(); }
    if (window.SonidosToque) SonidosToque.agachar(false);
    var e = E();
    if (e) { e.pj.hablar("zoe", false); e.pj.hablar("zeus", false); }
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
    if (window.SonidosToque) SonidosToque.desbloquear();
    audioListo = true;
    musica(true);
    if (!volumenIniciado && window.VolumenPolimotor && VolumenPolimotor.iniciar) {
        volumenIniciado = true;
        VolumenPolimotor.iniciar({ sonidos: window.SonidosToque, fondoPorDefecto: acc().volumenFondo || 20, efectosPorDefecto: 85 });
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
        { k: "ayudaAutomatica", l: "Ayuda visual" },
        { k: "mostrarProgreso", l: "Mostrar progreso" }
    ].forEach(function (op) {
        var lab = document.createElement("label");
        lab.className = "panel-op";
        lab.innerHTML = '<input type="checkbox"> <span>' + op.l + "</span>";
        var inp = lab.querySelector("input");
        inp.checked = op.k === "mostrarFeedBack" ? cfg.mostrarFeedBack !== false : acc()[op.k] !== false;
        inp.addEventListener("change", function () {
            if (op.k === "mostrarFeedBack") { cfg.mostrarFeedBack = inp.checked; if (!inp.checked) callar(); }
            else cfg.accesibilidad[op.k] = inp.checked;
            if (op.k === "ayudaAutomatica" && E()) E().ayudaAutomatica(inp.checked);
            aplicarAcc();
        });
        ops.appendChild(lab);
    });
}

// ------------------------------------------------------------------ progreso: insignias por nivel y puntitos por ítem

var ICONOS = {
    globo: '<svg viewBox="0 0 40 40"><ellipse cx="20" cy="16" rx="11" ry="13" fill="#ff5c7a"/><ellipse cx="16" cy="11" rx="3" ry="4.5" fill="#fff" opacity=".7"/><path d="M18 29l2 3 2-3z" fill="#e03159"/><path d="M20 32q-3 4 0 7" stroke="#7048e8" stroke-width="1.6" fill="none"/></svg>',
    flor: '<svg viewBox="0 0 40 40"><path d="M20 22v16" stroke="#2f9e44" stroke-width="3"/><path d="M20 32q-7-1-9-6 6 0 9 6z" fill="#51cf66"/><g fill="#f06595"><circle cx="20" cy="9" r="6"/><circle cx="28" cy="15" r="6"/><circle cx="25" cy="24" r="6"/><circle cx="15" cy="24" r="6"/><circle cx="12" cy="15" r="6"/></g><circle cx="20" cy="17" r="5" fill="#ffd43b"/></svg>',
    huella: '<svg viewBox="0 0 40 40"><g fill="#a86b3c"><ellipse cx="20" cy="27" rx="9" ry="8"/><circle cx="9" cy="17" r="4"/><circle cx="15" cy="10" r="4"/><circle cx="25" cy="10" r="4"/><circle cx="31" cy="17" r="4"/></g></svg>',
    engranaje: '<svg viewBox="0 0 40 40"><g fill="#7048e8" transform="translate(20 20)"><circle r="11"/><rect x="-3.5" y="-17" width="7" height="8" rx="1.5"/><rect x="-3.5" y="9" width="7" height="8" rx="1.5"/><rect x="-17" y="-3.5" width="8" height="7" rx="1.5"/><rect x="9" y="-3.5" width="8" height="7" rx="1.5"/><rect x="-3.5" y="-17" width="7" height="8" rx="1.5" transform="rotate(45)"/><rect x="-3.5" y="9" width="7" height="8" rx="1.5" transform="rotate(45)"/><rect x="-17" y="-3.5" width="8" height="7" rx="1.5" transform="rotate(45)"/><rect x="9" y="-3.5" width="8" height="7" rx="1.5" transform="rotate(45)"/></g><circle cx="20" cy="20" r="4.5" fill="#ffd43b"/></svg>'
};
var insigniasGanadas = 0;
function pintarProgreso(hechos, nuevo) {
    $("progreso-etq").textContent = (reto().etiqueta || "NIVEL") + "";
    var pts = $("progreso-puntos");
    if (pts.children.length !== 4) { pts.innerHTML = ""; for (var i = 0; i < 4; i++) pts.appendChild(document.createElement("i")); }
    Array.prototype.forEach.call(pts.children, function (p, k) { p.classList.toggle("hecho", k < hechos); p.classList.toggle("nuevo", !!nuevo && k === hechos - 1); });
    var ins = $("progreso-insignias");
    if (ins.children.length !== retos().length) {
        ins.innerHTML = "";
        retos().forEach(function (r) { var d = document.createElement("span"); d.className = "insignia"; d.innerHTML = ICONOS[r.insignia] || ICONOS.globo; ins.appendChild(d); });
    }
    Array.prototype.forEach.call(ins.children, function (d, k) {
        d.classList.toggle("ganada", k < insigniasGanadas);
        d.classList.toggle("actual", k === nivelN && k >= insigniasGanadas);
    });
}
function ganarInsignia() {
    insigniasGanadas = Math.max(insigniasGanadas, nivelN + 1);
    pintarProgreso(4);
    var d = $("progreso-insignias").children[nivelN];
    if (d) { d.classList.remove("nueva"); void d.offsetWidth; d.classList.add("nueva"); }
}

function letrero(r, ms) {
    var c = $("letrero");
    if (!c) return pausa(0);
    $("letrero-etq").textContent = r.etiqueta || "";
    $("letrero-titulo").textContent = r.nombre || "";
    $("letrero-sub").textContent = r.sub || "";
    c.style.setProperty("--color-reto", r.color || "#7048e8");
    c.hidden = false;
    c.classList.remove("entra"); void c.offsetWidth; c.classList.add("entra");
    return pausa(ms || 2600).then(function () { c.hidden = true; });
}

function botones(on) {
    ["btn-repetir", "btn-ayuda"].forEach(function (id) {
        var b = $(id);
        if (!b) return;
        b.classList.toggle("apagado", !on);
        b.setAttribute("aria-disabled", on ? "false" : "true");
    });
}

// ------------------------------------------------------------------ demo con la mano del tutorial

/** mano(x, y, fase) en píxeles de la ventana; mano(null) la quita. */
function crearMano() {
    var T = window.PedniaTutorial, el = null;
    return function (x, y, fase) {
        if (!T) return;
        if (x == null) { if (T.quitarManos) T.quitarManos(); el = null; return; }
        if (!el || !el.isConnected) { el = T.crearMano(); el.style.transition = "none"; }
        T.faseMano(el, fase === "presiona" ? "presionar" : "viajar");
        el.style.transition = fase === "aparece" ? "none" : "transform 90ms linear";
        T.puntaManoEn(el, x, y);
    };
}
async function demoNivel(tk) {
    var e = E();
    if (acc().mostrarIntro === false) return;
    document.body.classList.add("demo-lock");
    enDemo = true;
    var r = reto(), item = R().itemDemo(cfg, r);
    e.pj.gesto("zoe", "senala");
    var vz = decir(frase("demo"), 9000);
    var corre = e.demo(item, crearMano());
    var todo = Promise.all([corre, vz]);
    if (window.PedniaOmitirDemo && PedniaOmitirDemo.esperar) {
        var omitir = null, alOmitir = new Promise(function (res) { omitir = res; });
        await PedniaOmitirDemo.esperar(Promise.race([todo, alOmitir.then(function () { return corre; })]), function () { e.cancelarDemo(); callar(); omitir(); });
    } else await todo;
    if (vozEnCurso) await Promise.race([vozEnCurso, pausa(5000)]);
    enDemo = false;
    if (!sigue(tk)) return;
    await decir({ voz: "zoe", texto: txt().demoFin }, 4000);
}

// ------------------------------------------------------------------ partida

async function arrancar() {
    var tk = ++turno;
    await escenaLista;
    if (!E() || !sigue(tk)) return;
    jugando = true;
    insigniasGanadas = 0;
    jugarNivel(tk, 0);
}

/** Un nivel: su mundo y su letrero; Zoe y Zeus entran caminando, la demo, y el ítem 1 (lo presentan ellos). */
async function jugarNivel(tk, n) {
    var e = E();
    nivelN = n;
    memoria = R().nuevaMemoria();
    e.entrada(false);
    botones(false);
    document.body.classList.add("demo-lock");
    pintarProgreso(0);
    await Promise.all([e.mundo(reto().id), letrero(reto(), 2800)]);
    if (!sigue(tk)) return;
    await Promise.all([e.pj.entrar("zoe", 2.6), e.pj.entrar("zeus", 2.6)]);
    if (!sigue(tk)) return;
    e.pj.gesto("zoe", "saluda"); e.pj.gesto("zeus", "saluda");
    if (n === 0) await decir({ voz: "zoe", texto: txt().saludo }, 6000);
    if (!sigue(tk)) return;
    await demoNivel(tk);
    if (!sigue(tk)) return;
    await jugarItem(tk, 0);
}

/**
 * Un ítem: presentación (la voz nombra los objetos y cada uno salta al nombrarlo), observación, la magia y la
 * pregunta. Solo en el ítem 1 Zoe y Zeus están en escena: presentan señalando, se despiden y salen mientras el niño
 * observa. En los ítems 2 a 4 la voz va solo en el globo.
 */
async function jugarItem(tk, i) {
    var e = E();
    itemN = i;
    erroresItem = 0;
    cerrandoItem = false;
    e.entrada(false);
    botones(false);
    document.body.classList.add("demo-lock");
    var item = R().sortearItem(cfg, reto(), i, memoria);
    itemActual = item;
    pintarProgreso(i);
    await e.presentar(item);
    if (!sigue(tk)) return;
    var t0 = Date.now();
    var conPjs = i === 0 && e.pj.dentro("zoe");
    var pres = frase(i === 0 ? "presenta" : "presentaCorta", item);
    if (conPjs) e.pj.gesto(pres.voz, "senala");
    var vz = decirYa(pres);
    await pausa(900);
    for (var k = 0; k < item.cantidad && sigue(tk); k++) { e.resaltar(k); await pausa(820); }
    if (conPjs) e.pj.gesto(pres.voz === "zoe" ? "zeus" : "zoe", "senala");
    await Promise.race([vz, pausa(7000)]);
    if (!sigue(tk)) return;
    if (conPjs) {
        // se despiden y salen caminando mientras el niño sigue mirando
        e.pj.gesto("zoe", "saluda"); e.pj.gesto("zeus", "saluda");
        await pausa(700);
        e.pj.salir("zoe", 2.6); e.pj.salir("zeus", 2.6);
    } else comentar({ voz: "zoe", texto: txt().observa });
    var resta = item.observarMs - (Date.now() - t0);
    await pausa(Math.max(conPjs ? 3000 : 1500, resta));
    if (!sigue(tk)) return;
    var vm = decirYa(frase("magia", item));
    await e.magia(item);
    if (!sigue(tk)) return;
    await Promise.race([vm, pausa(1500)]);
    preguntaActual = frase(i === 0 ? "pregunta" : "preguntaCorta", item);
    var vp = decirYa(preguntaActual);
    // la entrada se abre enseguida: el niño puede contestar mientras escucha
    await pausa(600);
    if (!sigue(tk)) return;
    document.body.classList.remove("demo-lock");
    e.entrada(true);
    botones(true);
    await vp;
}

// ------------------------------------------------------------------ eventos de la escena

function alCorrecto(d) {
    if (!jugando || cerrandoItem || enDemo) return;
    var tk = turno, e = E();
    cerrandoItem = true;
    e.entrada(false);
    botones(false);
    pintarProgreso(itemN + 1, true);
    var v = decirYa(frase("acierto", itemActual));
    e.pj.gesto("zoe", "celebra");
    Promise.all([Promise.resolve(d.anim), Promise.race([v, pausa(6000)])]).then(async function () {
        if (!sigue(tk)) return;
        if (itemN < 3) { await e.retirar(); if (sigue(tk)) jugarItem(tk, itemN + 1); }
        else finNivel(tk);
    });
}
function alIncorrecto(d) {
    if (!jugando || enDemo || cerrandoItem) return;
    erroresItem++;
    var n = erroresItem, e = E();
    var v = frase("error", itemActual, d.puesto);
    decirYa(v).then(function () {
        var tras = Number(ajustes().pistaTras) || 2;
        if (n >= tras && n % tras === 0 && jugando && !cerrandoItem) { e.ayuda(); comentar({ voz: v.voz === "zoe" ? "zeus" : "zoe", texto: txt().pista }); }
    });
}
function alPista() { if (jugando && !enDemo && !cerrandoItem) comentar(frase("gesto")); }
function alAyudaAuto() { if (jugando && !enDemo && !cerrandoItem) comentar(frase("ayuda")); }
function alDemoAcierto() { if (enDemo && !vozEnCurso) comentar({ voz: "zoe", texto: txt().demoAcierto }); }

function alRepetir() {
    var b = $("btn-repetir");
    if (!b || b.classList.contains("apagado") || !preguntaActual) return;
    b.classList.remove("pulsa"); void b.offsetWidth; b.classList.add("pulsa");
    decirYa(preguntaActual);
}
function alBotonAyuda() {
    var b = $("btn-ayuda"), e = E();
    if (!b || b.classList.contains("apagado") || !e) return;
    b.classList.remove("pulsa"); void b.offsetWidth; b.classList.add("pulsa");
    e.ayuda();
    decirYa(frase("ayuda"));
}

/** Cierre del nivel: insignia, celebración del mundo y paso automático al siguiente (sin botón de continuar). */
async function finNivel(tk) {
    var e = E();
    e.entrada(false);
    botones(false);
    document.body.classList.add("demo-lock");
    ganarInsignia();
    var vz = decirYa(frase("completo"));
    await Promise.all([e.celebrarNivel(), Promise.race([vz, pausa(7000)])]);
    if (!sigue(tk)) return;
    await e.retirar();
    if (!sigue(tk)) return;
    if (nivelN < retos().length - 1) jugarNivel(tk, nivelN + 1);
    else escenaFinal(tk);
}

// ------------------------------------------------------------------ cierre del juego (sin resumen)

async function escenaFinal(tk) {
    if (finalizando) return;
    finalizando = true;
    jugando = false;
    var e = E(), nv = (cfg.niveles || [])[0] || {};
    botones(false);
    document.body.classList.add("demo-lock", "en-cinematica");
    insigniasGanadas = retos().length;
    nivelN = retos().length - 1;
    pintarProgreso(4);
    var cine = e.final();
    await pausa(3200);
    if (!sigue(tk)) return;
    var ci = nv.cierre || {};
    await decir({ voz: ci.voz, texto: ci.texto }, 7000);
    if (!sigue(tk)) return;
    await cine;
    e.pj.gesto("zoe", "final"); e.pj.gesto("zeus", "final");
    await pausa(1200);
    victoria();
}
function victoria() {
    var caja = $("final"), texto = $("texto_final");
    if (texto) texto.textContent = txt().victoria || "¡EXCELENTE!";
    globo("");
    if (caja) { caja.hidden = false; caja.style.display = "block"; }
    if (typeof window.iniciarSecuenciaVictoria === "function") window.iniciarSecuenciaVictoria();
    setTimeout(function () { decir({ voz: "zoe", texto: txt().otraVez }, 4000); }, 2600);
}

// ------------------------------------------------------------------ arranque de la página

document.addEventListener("DOMContentLoaded", function () {
    cfg = JSON.parse(leer("config.json?v=20261210a"));
    var crudo = leer("../../../intro.json");
    introCfg = crudo ? JSON.parse(crudo) : { personajes: [] };
    introCfg.conversacion = txt().conversacion || [];
    if (!cfg.accesibilidad) cfg.accesibilidad = {};
    dialogoIntro();
    if (window.TextoVoz && TextoVoz.iniciar) TextoVoz.iniciar(cfg, introCfg, { obtenerAudioFondo: function () { return audioFondo; }, volumenFondo: volMusica() });
    menus();
    aplicarAcc();
    pintarProgreso(0);

    escenaLista = esperarEscena().then(function (Esc) {
        if (!Esc) { console.warn("[Toque] escena3d.js no definió EscenaToque"); return false; }
        Esc.al("correcto", alCorrecto);
        Esc.al("incorrecto", alIncorrecto);
        Esc.al("pista", alPista);
        Esc.al("ayuda", alAyudaAuto);
        Esc.al("demoAcierto", alDemoAcierto);
        return Promise.resolve(Esc.montar($("escenario"), cfg)).then(function (ok) {
            if (!ok) console.warn("[Toque] la escena no se pudo montar");
            else Esc.ayudaAutomatica(acc().ayudaAutomatica !== false);
            return ok;
        });
    });
    requestAnimationFrame(colocarGlobo);

    var on = function (id, fn) { var b = $(id); if (b) b.addEventListener("click", fn); };
    on("btn-empecemos", empecemos);
    on("btn-omitir-intro3d", omitirIntro);
    on("btn-continuar-intro3d", function (ev) { ev.preventDefault(); trasIntro(); });
    on("btn-repetir", alRepetir);
    on("btn-ayuda", alBotonAyuda);
    window.addEventListener("victory-continue", trasIntro);
    window.addEventListener("resize", function () { if (E()) E().reacomodar(); });
    document.addEventListener("touchmove", function (ev) { if (!ev.target.closest(".panel-flotante")) ev.preventDefault(); }, { passive: false });
    window.addEventListener("pagehide", function () { if (window.SonidosToque) SonidosToque.detenerTodo(); if (window.TextoVoz && TextoVoz.vaciar) TextoVoz.vaciar(); });
    window.__PEDNIA_PARAR_AUDIO__ = function () { callar(); if (window.SonidosToque) SonidosToque.detenerTodo(); musica(false); };
    document.addEventListener("visibilitychange", function () {
        var e = E();
        if (document.visibilityState !== "visible") { if (e) e.pausar(true); return; }
        if (e) e.pausar(false);
        if (!audioListo) return;
        if (window.SonidosToque) SonidosToque.reanudar();
        if (window.VolumenPolimotor && VolumenPolimotor.refrescar) VolumenPolimotor.refrescar();
        musica(true);
    });

    // pruebas por URL: ?nivel=N (salta al nivel N), ?sindemo=1, ?final=1
    var q = new URLSearchParams(location.search);
    if (q.get("nivel") || q.get("final")) {
        setTimeout(function () {
            if (q.get("final")) { window.__toque.final(); return; }
            window.__toque.entrar(Math.max(0, Math.min(3, Number(q.get("nivel")) - 1 || 0)), q.get("sindemo") === "1");
        }, 300);
    }

    window.__toque = {
        estado: function () { var e = E(); return { nivel: nivelN + 1, item: itemN + 1, sorteo: itemActual, ocupado: e ? e.ocupado() : null, jugando: jugando, calidad: e ? e.calidad() : null }; },
        entrar: async function (n, sinDemo) {
            var tk = ++turno;
            await escenaLista;
            document.body.classList.remove("esperando-inicio", "demo-lock");
            $("pantalla-inicio").hidden = true;
            cerrarIntro3d();
            jugando = true;
            insigniasGanadas = n || 0;
            if (sinDemo) cfg.accesibilidad.mostrarIntro = false;
            await jugarNivel(tk, n || 0);
        },
        resolver: function () { return E().probar.resolver(); },
        errar: function () { return E().probar.errar(); },
        final: async function () {
            await escenaLista;
            document.body.classList.remove("esperando-inicio");
            $("pantalla-inicio").hidden = true;
            cerrarIntro3d();
            return escenaFinal(++turno);
        }
    };
});
