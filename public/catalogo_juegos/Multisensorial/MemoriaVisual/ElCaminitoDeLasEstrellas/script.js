/**
 * El Caminito de las Estrellas 3D (Multisensorial, Memoria visual, 3-4 años). Ficha: docs/juegos/multisensorial/fichas/26-…
 *
 * Memoria de trabajo secuencial básica: dos cosas se iluminan una tras otra y el niño las toca en el mismo orden para
 * que Zeus avance saltando. Cuatro niveles de 4 ítems (todos sorteados por ReglasCaminito):
 *   1 camino   El Caminito Mágico        piedras con dibujos; tocar en orden
 *   2 huellas  Las Huellas de Zeus       un animalito de luz pisa dos lajas; pisar dos veces cada una («pum, pum»)
 *   3 luces    Las Luces del Bosque      cosas que guardan luz en el bosque de noche; tocar en orden
 *   4 picnic   El Picnic de los Recuerdos dos objetos salen de la cesta; Zeus los lleva a su plato en orden
 * Portada → intro 3D → edad → por nivel: letrero, Zoe y Zeus entran caminando, demo con objetos de práctica (botón
 * Omitir común), ítem 1 con Zoe (sale al acertar), ítems 2 a 4 solo con Zeus; insignia y paso automático al nivel
 * siguiente. Dos errores en un ítem: todo vuelve al inicio y se repite la muestra. Botón del ojo: «ver otra vez».
 * Final: picnic en 3D con la medalla «SUPERDETECTIVE DE LA MEMORIA» y la cortinilla compartida.
 *
 * Aquí no se decide (ReglasCaminito) ni se dibuja (EscenaCaminito, escena3d.js): se enlazan voces, personajes,
 * progreso, botones y cierre. Pruebas: ?nivel=N, ?item=N, ?sindemo=1, ?final=1 y window.__caminito.
 */
"use strict";

var cfg = null, introCfg = null;
var turno = 0, jugando = false, finalizando = false;
var vozEnCurso = null, vozLibre = 0;
var audioFondo = null, audioListo = false, volumenIniciado = false;
var escenaLista = null;
var nivelN = 0, itemN = 0, erroresItem = 0, memoria = null, itemActual = null;
var enDemo = false, cerrandoItem = false, repitiendo = false, aciertosZeus = 0;

function leer(ruta) { var x = new XMLHttpRequest(); x.open("GET", ruta, false); x.send(null); return x.status >= 200 && x.status < 300 ? x.responseText : ""; }
function pausa(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function E() { return window.EscenaCaminito && window.EscenaCaminito.listo() ? window.EscenaCaminito : null; }
function R() { return window.ReglasCaminito; }
function SON() { return window.SonidosCaminito; }
function esperarEscena() {
    return new Promise(function (resolve) {
        var t0 = Date.now();
        (function mirar() {
            if (window.EscenaCaminito) { resolve(window.EscenaCaminito); return; }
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
function frase(k, item) { return R().frase(cfg, reto(), k, item || itemActual); }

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

// ------------------------------------------------------------------ globo de diálogo (sobre la cabeza o arriba a la izquierda)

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
        var w = g.offsetWidth || 400, h = g.offsetHeight || 90, W = window.innerWidth;
        var x, y, cola = null;
        var p = e && e.pj.dentro(quienHabla) ? e.pj.pantalla(quienHabla) : null;
        if (p && p.y > h + 110) {
            x = Math.max(10, Math.min(W - w - 10, p.x - (p.x < W / 2 ? 50 : w - 50)));
            y = Math.max(96, p.y - h - 26);
            cola = Math.max(24, Math.min(w - 24, p.x - x)) + "px";
        } else {
            // arriba a la izquierda: el progreso va al centro y los botones a la derecha; no tapa el caminito
            x = 14;
            y = 14;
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
        if (SON()) SON().agachar(false);
        setTimeout(function () { if ($("globo-texto").textContent === plano(texto)) globo(""); }, 1500);
    };
    if (cfg.mostrarFeedBack === false || !window.TextoVoz || !TextoVoz.hablar) { var p0 = pausa(Math.min(5000, 1200 + texto.length * 45)); p0.then(limpiar); return p0; }
    if (e) e.pj.hablar(quien, true);
    if (SON()) SON().agachar(true);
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
    if (SON()) SON().agachar(false);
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
    if (SON()) SON().desbloquear();
    audioListo = true;
    musica(true);
    if (!volumenIniciado && window.VolumenPolimotor && VolumenPolimotor.iniciar) {
        volumenIniciado = true;
        VolumenPolimotor.iniciar({ sonidos: SON(), fondoPorDefecto: acc().volumenFondo || 20, efectosPorDefecto: 85 });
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

// ------------------------------------------------------------------ progreso (arriba al centro): insignias por nivel y puntitos por ítem

var ICONOS = {
    piedra: '<svg viewBox="0 0 40 40"><ellipse cx="20" cy="27" rx="16" ry="8" fill="#a39a8c"/><ellipse cx="20" cy="24" rx="16" ry="8" fill="#d6cfc2"/><path d="M20 14l2.4 5 5.4.6-4 3.6 1.1 5.3-4.9-2.7-4.9 2.7 1.1-5.3-4-3.6 5.4-.6z" fill="#fcc419" stroke="#e67700" stroke-width="1"/></svg>',
    huella: '<svg viewBox="0 0 40 40"><g fill="#d9480f"><ellipse cx="20" cy="27" rx="9" ry="8"/><circle cx="9" cy="17" r="4"/><circle cx="15" cy="10" r="4"/><circle cx="25" cy="10" r="4"/><circle cx="31" cy="17" r="4"/></g></svg>',
    farol: '<svg viewBox="0 0 40 40"><circle cx="20" cy="22" r="13" fill="#ffe066" opacity=".45"/><rect x="13" y="12" width="14" height="18" rx="4" fill="#ffd43b" stroke="#7048e8" stroke-width="2.5"/><rect x="15" y="8" width="10" height="4" rx="2" fill="#7048e8"/><circle cx="20" cy="21" r="4" fill="#fff9db"/></svg>',
    cesta: '<svg viewBox="0 0 40 40"><path d="M10 18q10-14 20 0" stroke="#a0522d" stroke-width="3" fill="none"/><path d="M6 18h28l-4 16H10z" fill="#d9a066" stroke="#8b5a2b" stroke-width="2"/><path d="M10 24h20M11 29h18" stroke="#8b5a2b" stroke-width="1.6"/><circle cx="16" cy="16" r="4" fill="#fa5252"/><circle cx="24" cy="16" r="4" fill="#94d82d"/></svg>'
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
        retos().forEach(function (r) { var d = document.createElement("span"); d.className = "insignia"; d.innerHTML = ICONOS[r.insignia] || ICONOS.piedra; ins.appendChild(d); });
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
    var vz = decir(frase("demo", item), 9000);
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

/** Un nivel: su mundo y su letrero; Zoe y Zeus entran caminando, la demo y el ítem 1 (con Zoe). */
async function jugarNivel(tk, n, desdeItem) {
    var e = E();
    nivelN = n;
    memoria = R().nuevaMemoria();
    e.entrada(false);
    botones(false);
    document.body.classList.add("demo-lock");
    pintarProgreso(desdeItem || 0);
    await Promise.all([e.mundo(reto().id), letrero(reto(), 2800)]);
    if (!sigue(tk)) return;
    var conZoe = !desdeItem;
    await Promise.all([conZoe ? e.pj.entrar("zoe", 2.6) : null, e.pj.entrar("zeus", 2.6)]);
    if (!sigue(tk)) return;
    if (conZoe) e.pj.gesto("zoe", "saluda");
    e.pj.gesto("zeus", "saluda");
    if (n === 0 && conZoe) await decir({ voz: "zoe", texto: txt().saludo }, 6000);
    if (!sigue(tk)) return;
    if (!desdeItem) await demoNivel(tk);
    if (!sigue(tk)) return;
    await jugarItem(tk, desdeItem || 0);
}

/** Un ítem: las piezas aparecen, la muestra (paso 1 y paso 2 se iluminan), y el turno del niño. */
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
    await mostrarYEsperar(tk, true);
}
/** Muestra del ítem actual y apertura del turno (también tras dos errores y con el botón del ojo). */
async function mostrarYEsperar(tk, primera) {
    var e = E(), item = itemActual;
    e.entrada(false);
    botones(false);
    document.body.classList.add("demo-lock");
    var v = frase("muestra", item);
    if (primera && itemN === 0 && e.pj.dentro("zoe")) e.pj.gesto("zoe", "senala");
    var vm = decirYa(v);
    await pausa(700);
    if (!sigue(tk)) return;
    await e.muestra(item);
    if (!sigue(tk)) return;
    await Promise.race([vm, pausa(2500)]);
    if (!sigue(tk)) return;
    // solo en los ítems 1 y 2 de los niveles 1 y 2 la voz nombra los pasos; luego la memoria es solo visual
    var vt = decirYa(item.nombrar ? frase("muestraNombrada", item) : { voz: "zoe", texto: txt().turno });
    await pausa(500);
    if (!sigue(tk)) return;
    document.body.classList.remove("demo-lock");
    e.entrada(true);
    botones(true);
    await vt;
}

// ------------------------------------------------------------------ eventos de la escena

function alPaso1() {
    if (!jugando || cerrandoItem || enDemo) return;
    var v = frase("paso1");
    callar();
    vozLibre = 0;
    comentar(v);
}
function alCorrecto(d) {
    if (!jugando || cerrandoItem || enDemo) return;
    var tk = turno, e = E();
    cerrandoItem = true;
    e.entrada(false);
    botones(false);
    pintarProgreso(itemN + 1, true);
    // Zoe felicita si está; si no, a veces lo dice Zeus mismo
    var zoeAqui = e.pj.dentro("zoe");
    var v = !zoeAqui && (aciertosZeus++ % 2 === 1) ? frase("aciertoZeus") : frase("acierto");
    var vz = decirYa(v);
    if (zoeAqui) e.pj.gesto("zoe", "celebra");
    Promise.all([Promise.resolve(d.anim), Promise.race([vz, pausa(6000)])]).then(async function () {
        if (!sigue(tk)) return;
        if (zoeAqui) { e.pj.gesto("zoe", "saluda"); await pausa(500); e.pj.salir("zoe", 2.6); }
        if (itemN < 3) {
            comentar({ voz: "zoe", texto: txt().avance });
            await e.retirar();
            if (sigue(tk)) jugarItem(tk, itemN + 1);
        } else finNivel(tk);
    });
}
function alIncorrecto() {
    if (!jugando || enDemo || cerrandoItem || repitiendo) return;
    erroresItem++;
    var tk = turno, e = E();
    var limite = Number(ajustes().erroresParaRepetir) || 2;
    var v = decirYa(frase("error"));
    if (erroresItem < limite) return;
    // dos errores: todo se apaga, Zeus vuelve al inicio y se repite la muestra (sin castigo)
    erroresItem = 0;
    repitiendo = true;
    e.entrada(false);
    botones(false);
    Promise.race([v, pausa(4000)]).then(async function () {
        if (!sigue(tk)) { repitiendo = false; return; }
        await e.volverInicio();
        if (sigue(tk)) await decirYa({ voz: "zoe", texto: txt().ayuda });
        repitiendo = false;
        if (sigue(tk)) await mostrarYEsperar(tk, false);
    });
}
function alUnToque() { if (jugando && !enDemo && !cerrandoItem) comentar(frase("dobleToque")); }
function alAyudaAuto() { if (jugando && !enDemo && !cerrandoItem) comentar({ voz: "zoe", texto: txt().inactivo }); }
function alDemoAcierto() { if (enDemo && !vozEnCurso) comentar({ voz: "zoe", texto: txt().demoAcierto }); }

function alRepetir() {
    var b = $("btn-repetir");
    if (!b || b.classList.contains("apagado") || !itemActual) return;
    b.classList.remove("pulsa"); void b.offsetWidth; b.classList.add("pulsa");
    decirYa(itemActual.nombrar ? frase("muestraNombrada") : { voz: "zoe", texto: txt().inactivo });
}
/** Botón del ojo: «ver otra vez». Vuelve a mostrar el caminito sin contar como error. */
async function alVerOtraVez() {
    var b = $("btn-ayuda"), e = E();
    if (!b || b.classList.contains("apagado") || !e || cerrandoItem || repitiendo || e.ocupado()) return;
    b.classList.remove("pulsa"); void b.offsetWidth; b.classList.add("pulsa");
    var tk = turno;
    repitiendo = true;
    e.entrada(false);
    botones(false);
    decirYa({ voz: "zoe", texto: txt().ayuda });
    await e.volverInicio();
    repitiendo = false;
    if (sigue(tk)) await mostrarYEsperar(tk, false);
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
    await pausa(5200);
    if (!sigue(tk)) return;
    await decir({ voz: "zoe", texto: txt().finalZoe }, 6500);
    if (!sigue(tk)) return;
    var ci = nv.cierre || {};
    await decir({ voz: ci.voz, texto: ci.texto }, 6000);
    if (!sigue(tk)) return;
    await cine;
    e.pj.gesto("zoe", "final"); e.pj.gesto("zeus", "final");
    await pausa(2200);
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
    cfg = JSON.parse(leer("config.json?v=20261210c"));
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
        if (!Esc) { console.warn("[Caminito] escena3d.js no definió EscenaCaminito"); return false; }
        Esc.al("paso1", alPaso1);
        Esc.al("correcto", alCorrecto);
        Esc.al("incorrecto", alIncorrecto);
        Esc.al("unToque", alUnToque);
        Esc.al("ayuda", alAyudaAuto);
        Esc.al("demoAcierto", alDemoAcierto);
        return Promise.resolve(Esc.montar($("escenario"), cfg)).then(function (ok) {
            if (!ok) console.warn("[Caminito] la escena no se pudo montar");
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
    on("btn-ayuda", alVerOtraVez);
    window.addEventListener("victory-continue", trasIntro);
    window.addEventListener("resize", function () { if (E()) E().reacomodar(); });
    document.addEventListener("touchmove", function (ev) { if (!ev.target.closest(".panel-flotante")) ev.preventDefault(); }, { passive: false });
    window.addEventListener("pagehide", function () { if (SON()) SON().detenerTodo(); if (window.TextoVoz && TextoVoz.vaciar) TextoVoz.vaciar(); });
    window.__PEDNIA_PARAR_AUDIO__ = function () { callar(); if (SON()) SON().detenerTodo(); musica(false); };
    document.addEventListener("visibilitychange", function () {
        var e = E();
        if (document.visibilityState !== "visible") { if (e) e.pausar(true); return; }
        if (e) e.pausar(false);
        if (!audioListo) return;
        if (SON()) SON().reanudar();
        if (window.VolumenPolimotor && VolumenPolimotor.refrescar) VolumenPolimotor.refrescar();
        musica(true);
    });

    // pruebas por URL: ?nivel=N (salta al nivel N), ?item=N (y al ítem N, sin Zoe ni demo), ?sindemo=1, ?final=1
    var q = new URLSearchParams(location.search);
    if (q.get("nivel") || q.get("final")) {
        setTimeout(function () {
            if (q.get("final")) { window.__caminito.final(); return; }
            window.__caminito.entrar(Math.max(0, Math.min(3, Number(q.get("nivel")) - 1 || 0)), q.get("sindemo") === "1", Math.max(0, Math.min(3, Number(q.get("item")) - 1 || 0)));
        }, 300);
    }

    window.__caminito = {
        estado: function () { var e = E(); return { nivel: nivelN + 1, item: itemN + 1, errores: erroresItem, sorteo: itemActual, paso: e ? e.paso() : null, ocupado: e ? e.ocupado() : null, jugando: jugando, diag: e ? e.probar.diag() : null }; },
        entrar: async function (n, sinDemo, item) {
            var tk = ++turno;
            await escenaLista;
            document.body.classList.remove("esperando-inicio", "demo-lock");
            $("pantalla-inicio").hidden = true;
            cerrarIntro3d();
            jugando = true;
            insigniasGanadas = n || 0;
            if (sinDemo) cfg.accesibilidad.mostrarIntro = false;
            await jugarNivel(tk, n || 0, item || 0);
        },
        /** Toca el paso que toca (resuelve un paso del ítem). */
        resolver: function () { var e = E(); return e.probar.tocar(itemActual.secuencia[e.paso()]); },
        /** Toca una pieza que no es la esperada. */
        errar: function () { var e = E(), bueno = itemActual.secuencia[e.paso()]; return e.probar.tocar(itemActual.opciones.find(function (x) { return x !== bueno; })); },
        final: async function () {
            await escenaLista;
            document.body.classList.remove("esperando-inicio");
            $("pantalla-inicio").hidden = true;
            cerrarIntro3d();
            return escenaFinal(++turno);
        }
    };
});
