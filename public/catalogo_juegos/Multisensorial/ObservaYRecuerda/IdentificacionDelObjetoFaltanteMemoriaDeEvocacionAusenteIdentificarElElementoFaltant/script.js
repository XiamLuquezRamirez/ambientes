/* ¿Qué objeto falta? — Observa y recuerda (5-6 años). Cáscara del juego: inicio, intro 3D, edad, voz, menús y cierre.
   El juego en sí vive en museo.js (Phaser), las reglas y el azar en logica.js y el arte en escenarios.js. */
(function () {
    "use strict";

    const L = window.ObservaRecuerdaLogica;

    const CLAVE_PREVIA = "pednia_ofalta_previa";

    let introConfig = null;
    let gameConfig = null;
    let conversacionCancelada = false;
    let cerrado = false;
    let introTimers = [];
    let audioFondo = null;
    let nivelElegido = null;
    let partida = null;
    let partidaIniciada = false;
    let audioCache = Object.create(null);

    function readText(ruta) {
        const xhr = new XMLHttpRequest();
        xhr.open("GET", ruta, false);
        xhr.send();
        return xhr.status === 200 ? xhr.responseText : null;
    }
    function $id(id) { return document.getElementById(id); }
    function textos() { return (gameConfig && gameConfig.textos) || {}; }
    function acc() { return (gameConfig && gameConfig.accesibilidad) || {}; }

    /* ── Parámetros de prueba por URL: ?escenario= ?nivel= ?semilla= ── */

    function parametros() {
        const q = new URLSearchParams(window.location.search);
        const esc = q.get("escenario");
        const niv = parseInt(q.get("nivel"), 10);
        return {
            escenario: L.ESCENARIOS.indexOf(esc) >= 0 ? esc : null,
            nivel: niv >= 1 && niv <= 4 ? niv : 1,
            semilla: q.get("semilla")
        };
    }

    function leerPrevia() {
        try { return JSON.parse(localStorage.getItem(CLAVE_PREVIA)) || {}; } catch (e) { return {}; }
    }
    function guardarPrevia(p) {
        try { localStorage.setItem(CLAVE_PREVIA, JSON.stringify({ faltantes: p.faltantes, escenario: p.escenario })); } catch (e) { /* noop */ }
    }

    /* ── Volumen y accesibilidad ── */

    function volumenFondoPct() {
        const n = Number(acc().volumenFondo);
        return isFinite(n) ? Math.max(0, Math.min(100, n)) : 20;
    }

    function aplicarVolumenCalibrado(pct) {
        const n = Math.max(0, Math.min(100, Number(pct) || 0));
        if (!gameConfig.accesibilidad) gameConfig.accesibilidad = {};
        gameConfig.accesibilidad.volumenFondo = n;
        const vol = n / 100;
        if (typeof TextoVoz !== "undefined" && typeof TextoVoz.definirVolumenFondo === "function") TextoVoz.definirVolumenFondo(vol);
        else if (audioFondo) audioFondo.volume = vol;
        const icono = document.querySelector("#btn-menu-vol i");
        if (icono) icono.className = n <= 0 ? "fa-solid fa-volume-xmark" : (n < 40 ? "fa-solid fa-volume-low" : "fa-solid fa-volume-high");
    }

    function setMenuVol(abierto) {
        const panel = $id("menu-vol-panel");
        const btn = $id("btn-menu-vol");
        if (!panel || !btn) return;
        panel.hidden = !abierto;
        btn.setAttribute("aria-expanded", abierto ? "true" : "false");
    }

    function enlazarMenuVol() {
        const btn = $id("btn-menu-vol");
        const cerrar = $id("btn-cerrar-vol");
        const slider = $id("rango-volumen");
        if (btn) {
            btn.addEventListener("click", function (ev) {
                ev.stopPropagation();
                const panel = $id("menu-vol-panel");
                setMenuVol(panel && panel.hidden);
            });
        }
        if (cerrar) cerrar.addEventListener("click", function () { setMenuVol(false); });
        if (slider) {
            slider.addEventListener("input", function () {
                const n = Number(slider.value);
                const val = $id("vol-val");
                if (val) val.textContent = String(n);
                aplicarVolumenCalibrado(n);
            });
        }
        document.addEventListener("pointerdown", function (ev) {
            const menu = $id("menu-vol");
            if (!menu || menu.contains(ev.target)) return;
            setMenuVol(false);
        });
        const pct = volumenFondoPct();
        if (slider) slider.value = String(pct);
        const val = $id("vol-val");
        if (val) val.textContent = String(pct);
        aplicarVolumenCalibrado(pct);
    }

    function aplicarLetterSpacing() {
        const n = Number(acc().letterSpacing);
        document.documentElement.style.setProperty("--mc-letter-spacing", (isFinite(n) && n >= 0 ? n : 2) + "px");
    }

    /* ── Audio ── */

    function reproducirAudio(ruta, volumen, loop) {
        if (!ruta) return null;
        try {
            let audio = audioCache[ruta];
            if (!audio) {
                audio = new Audio(ruta);
                audioCache[ruta] = audio;
            } else {
                try { audio.pause(); audio.currentTime = 0; } catch (e) { /* noop */ }
            }
            audio.loop = !!loop;
            audio.volume = volumen != null ? volumen : 0.8;
            const p = audio.play();
            if (p && p.catch) p.catch(function () {});
            if (loop) audioFondo = audio;
            return audio;
        } catch (e) { return null; }
    }

    function asegurarAudioFondo() {
        if (audioFondo) {
            const p = audioFondo.play();
            if (p && p.catch) p.catch(function () {});
            return audioFondo;
        }
        return reproducirAudio(gameConfig.audios && gameConfig.audios.fondo, TextoVoz.VOLUMEN_FONDO, true);
    }

    function sfx(nombre) {
        if (!nombre) return;
        const efectos = (gameConfig.audios && gameConfig.audios.efectos) || {};
        if (efectos[nombre]) {
            const a = reproducirAudio(efectos[nombre], 0.85, false);
            if (a) setTimeout(function () { try { a.pause(); } catch (e) { /* noop */ } }, 3000);
            return;
        }
        if (window.ObservaRecuerdaSfx) {
            try { ObservaRecuerdaSfx.sonar(nombre); } catch (e) { /* noop */ }
        }
    }

    /* ── Diálogo (subtítulo con quien habla) ── */

    function pj(estado) {
        try { if (window.ObservaFaltante && ObservaFaltante.presentador) ObservaFaltante.presentador(estado); } catch (e) { /* noop */ }
    }

    function pintarDialogo(voz, texto) {
        const dialogo = $id("dialogo");
        if (!dialogo) return;
        dialogo.dataset.voz = voz;
        $id("enunciado").textContent = texto;
        dialogo.classList.remove("pop");
        void dialogo.offsetWidth;
        dialogo.classList.add("pop");
        pj("habla");
    }

    /* Cola de voz con 1 hueco: la frase en curso NUNCA se corta. Importantes ("alta") esperan su turno
       (la última reemplaza a la pendiente); las suaves se descartan si ya hay voz. El subtítulo se pinta
       solo cuando la frase se dice de verdad. */
    let hablando = false;
    let pendiente = null;
    let colaViva = true;

    function hablarYa(texto, voz) {
        hablando = true;
        pintarDialogo(voz, texto);
        let terminado = false;
        let vozLista = false;
        let minLista = false;
        let seguridad = null;
        const terminar = function () {
            if (terminado) return;
            terminado = true;
            clearTimeout(seguridad);
            hablando = false;
            pj("calla");
            if (colaViva && pendiente) {
                const p = pendiente;
                pendiente = null;
                hablarYa(p.texto, p.voz);
            }
        };
        const revisar = function () { if (vozLista && minLista) terminar(); };
        seguridad = setTimeout(terminar, 15000);
        // Tiempo mínimo para poder leer el subtítulo aunque la voz no suene o falle al instante.
        setTimeout(function () { minLista = true; revisar(); }, Math.min(4000, 900 + texto.length * 45));
        let p;
        try { p = TextoVoz.hablar(texto, voz); } catch (e) { p = null; }
        Promise.resolve(p).catch(function () {}).then(function () { vozLista = true; revisar(); });
    }

    /** prioridad: "alta" espera turno; cualquier otra (suave) se descarta si hay voz sonando. */
    function decir(texto, voz, prioridad) {
        if (!texto || !colaViva) return Promise.resolve();
        voz = voz === "zeus" ? "zeus" : "zoe";
        if (hablando) {
            if (prioridad === "alta") pendiente = { texto: texto, voz: voz };
            return Promise.resolve();
        }
        hablarYa(texto, voz);
        return Promise.resolve();
    }

    function detenerCola() {
        colaViva = false;
        pendiente = null;
        hablando = false;
        try { TextoVoz.detener(); } catch (e) { /* noop */ }
    }

    function frasesFijasTts() {
        const t = textos();
        const lista = [t.eligeNivel, t.demoMano, t.busca1, t.busca2, t.cambioLugar, t.cambioColor, t.finalEscena];
        ["observa", "acierto", "aciertoParcial", "errorAjeno", "errorOtroHueco", "pista", "rondaLista", "nivelLista"].forEach(function (k) {
            (t[k] || []).forEach(function (x) { lista.push(x); });
        });
        Object.keys(gameConfig.traviesos || {}).forEach(function (k) { lista.push(gameConfig.traviesos[k].texto); });
        return lista.filter(Boolean);
    }

    /* ── Intro 3D y arranque ── */

    function nivelDeSesion() {
        if (!window.PedniaEdad || PedniaEdad.esPreviewCatalogo()) return null;
        const edad = PedniaEdad.edadSesion();
        return edad != null ? PedniaEdad.resolverNivel(gameConfig.niveles || [], edad) : null;
    }

    function conversacionInicial() {
        const nivel = nivelDeSesion();
        return (nivel && nivel.bienvenida) || textos().conversacion || [];
    }

    function cancelarIntroPendiente() {
        introTimers.forEach(function (id) { clearTimeout(id); clearInterval(id); });
        introTimers = [];
    }

    function sincronizarDialogoIntro3d() {
        if (introConfig) introConfig.conversacion = conversacionInicial();
        if (!window.INTRO_CONFIG) return;
        if (!window.INTRO_CONFIG.dialogo) window.INTRO_CONFIG.dialogo = {};
        const conversacion = conversacionInicial();
        const personajesCfg = window.INTRO_CONFIG.personajes || [];
        const colores = (window.INTRO_CONFIG.dialogo.colores) || {};
        window.INTRO_CONFIG.dialogo.lineas = conversacion.map(function (l) {
            const indice = Number(l.personaje);
            const def = personajesCfg[isFinite(indice) ? indice : 0] || personajesCfg[0] || {};
            const id = def.id || (indice === 1 ? "zoe" : "zeus");
            const nombre = (introConfig && introConfig.personajes && introConfig.personajes[indice] && introConfig.personajes[indice].nombre)
                || (id === "zoe" ? "Zoe" : "Zeus");
            return {
                personaje: id,
                nombre: nombre,
                color: colores[id] || (id === "zoe" ? "#8ec5ff" : "#f0c14d"),
                texto: TextoVoz.textoPlano(l.texto)
            };
        });
    }

    function mostrarIntro3d() {
        const root = $id("intro3d-root");
        if (root) root.hidden = false;
        document.body.classList.add("intro3d-activa");
        window.dispatchEvent(new CustomEvent("intro3d-start"));
    }

    function destruirIntro3d() {
        document.body.classList.remove("intro3d-activa");
        const root = $id("intro3d-root");
        if (root) {
            root.classList.add("is-closing");
            setTimeout(function () {
                root.hidden = true;
                if (window.__introPhaser) {
                    try { window.__introPhaser.destroy(true); } catch (e) { /* noop */ }
                    window.__introPhaser = null;
                }
                if (typeof window.__intro3dDispose === "function") window.__intro3dDispose();
                root.remove();
            }, 450);
        }
    }

    function omitirIntro3d() {
        if (cerrado) return;
        const root = $id("intro3d-root");
        if (!root || root.hidden) { empezarJuegoTrasIntro(); return; }
        window.dispatchEvent(new CustomEvent("intro3d-omitir"));
    }

    function empezarJuegoTrasIntro() {
        if (cerrado) return;
        cerrado = true;
        conversacionCancelada = true;
        cancelarIntroPendiente();
        TextoVoz.detener();
        asegurarAudioFondo();
        TextoVoz.volumenFondo(TextoVoz.VOLUMEN_FONDO);
        $("#fondo_blanco").stop(true, true).hide();
        destruirIntro3d();
        document.body.classList.remove("esperando-inicio");
        $("#principal").css("display", "block").hide().fadeIn(800);
        PedniaEdad.iniciarNivel({
            niveles: (gameConfig && gameConfig.niveles) || [],
            elegirManual: elegirNivel,
            onElegido: function (nivel) { if (nivel) window.confirmarNivel(nivel.id); }
        });
    }

    function empecemosJuego() {
        const pantalla = $id("pantalla-inicio");
        const btn = $id("btn-empecemos");
        if (!pantalla || pantalla.hidden || pantalla.classList.contains("is-out")) return;
        if (btn) btn.disabled = true;
        TextoVoz.desbloquear();
        asegurarAudioFondo();
        sincronizarDialogoIntro3d();
        TextoVoz.precargar();
        pantalla.classList.add("is-out");
        mostrarIntro3d();
        let oculto = false;
        const ocultarPantalla = function () {
            if (oculto) return;
            oculto = true;
            pantalla.hidden = true;
            document.body.classList.remove("esperando-inicio");
        };
        pantalla.addEventListener("animationend", function (ev) { if (ev.animationName === "inicioDisuelve") ocultarPantalla(); });
        setTimeout(ocultarPantalla, 1250);
    }

    window.cerrar_anuncio = function cerrar_anuncio() { empezarJuegoTrasIntro(); };

    /* ── Edad / nivel ── */

    function elegirNivel() {
        let botones = "";
        gameConfig.niveles.forEach(function (nivel, i) {
            const color = i === 0 ? "success" : "primary";
            botones +=
                '<div class="col-12 text-center mb-2">' +
                '<button type="button" class="btn btn-' + color + ' btn-eleccion" onclick="confirmarNivel(\'' + nivel.id + '\')">' +
                "<strong>" + nivel.edad + "</strong><br><small>" + nivel.titulo + "</small></button></div>";
        });
        TextoVoz.hablar(textos().eligeNivel || "Elige tu edad", "zoe");
        Swal.fire({
            title: textos().eligeNivel || "Elige tu edad",
            html: '<hr><div class="row justify-content-center">' + botones + "</div><hr>",
            showConfirmButton: false, allowOutsideClick: false, allowEscapeKey: false,
            heightAuto: false, scrollbarPadding: false, width: 420
        });
    }

    window.confirmarNivel = function confirmarNivel(id) {
        nivelElegido = gameConfig.niveles.find(function (n) { return String(n.id) === String(id); });
        Swal.close();
        if (!nivelElegido || partidaIniciada) return;
        partidaIniciada = true;
        iniciarPartida();
    };

    /* ── La partida ── */

    function nuevaPartida() {
        const par = parametros();
        const previa = leerPrevia();
        return L.generarPartida({
            semilla: par.semilla,
            escenario: par.escenario,
            nivelInicial: par.nivel,
            etapas: nivelElegido.etapas,
            evitarFaltantes: previa.faltantes || [],
            evitarEscenario: previa.escenario
        });
    }

    function iniciarPartida() {
        document.body.classList.add("personajes-3d");
        partida = nuevaPartida();
        guardarPrevia(partida);
        window.__partidaObservaFaltante = partida;
        if (typeof TextoVoz.encolarFrases === "function") {
            TextoVoz.encolarFrases(frasesFijasTts().map(function (t) { return { texto: t, personaje: "zoe" }; }));
        }
        const fuentes = (document.fonts && document.fonts.load) ? document.fonts.load("700 30px Fredoka") : Promise.resolve();
        Promise.race([Promise.resolve(fuentes).catch(function () {}), new Promise(function (r) { setTimeout(r, 1500); })]).then(function () {
            return ObservaFaltante.montar({
                parent: $id("phaser-juego"),
                config: gameConfig,
                partida: partida,
                hooks: {
                    decir: decir,
                    sfx: sfx,
                    acc: acc,
                    ronda: function (r) {
                        if (r.numero === 1) {
                            const e = (gameConfig.escenarios || {})[partida.escenario];
                            if (e && e.presentacion) decir(e.presentacion, "zoe", "alta");
                        }
                    },
                    fin: granCierre
                }
            });
        }).catch(function (e) {
            console.error("[ObservaYRecuerda] no se pudo montar el juego:", e);
            decir("Ups, algo salió mal. Toca reiniciar.", "zoe");
        });
    }

    /* ── Cierre e insignia ── */

    function prepararInsignia() {
        const ins = nivelElegido.insignia;
        const trofeo = document.querySelector("#victoria img.trofeo");
        if (!ins || !trofeo) return;
        trofeo.src = ins.img;
        trofeo.alt = ins.nombre || "Insignia";
        trofeo.classList.add("insignia");
        trofeo.addEventListener("click", function () {
            trofeo.classList.add("quieta");
            trofeo.classList.remove("gira");
            void trofeo.offsetWidth;
            trofeo.classList.add("gira");
            sfx("shineBloom");
        });
    }

    function hablarCierre(lineas) {
        return lineas.reduce(function (p, l) {
            return p.then(function () {
                return Promise.resolve(TextoVoz.hablar(l.texto, l.voz === "zeus" ? "zeus" : "zoe")).catch(function () {});
            });
        }, Promise.resolve());
    }

    function granCierre() {
        const cierre = (nivelElegido.cierre && nivelElegido.cierre.length) ? nivelElegido.cierre : [{ voz: "zoe", texto: "¡Excelente!" }];
        const texto = $id("texto_final");
        if (texto) texto.textContent = cierre.map(function (l) { return l.texto; }).join(" ");
        prepararInsignia();
        reproducirAudio(gameConfig.audios && gameConfig.audios.cierre, 0.9, false);
        hablarCierre(cierre);
        setTimeout(function () {
            const cajaFinal = $id("final");
            if (cajaFinal) { cajaFinal.hidden = false; cajaFinal.style.display = "block"; }
            if (typeof iniciarSecuenciaVictoria === "function") iniciarSecuenciaVictoria();
            else if (typeof iniciarVictoria === "function") iniciarVictoria();
        }, 400);
    }

    /* ── Boot ── */

    $(document).ready(function () {
        gameConfig = JSON.parse(readText("config.json"));
        introConfig = JSON.parse(readText("../../../intro.json"));
        introConfig.conversacion = conversacionInicial();
        aplicarLetterSpacing();

        const errores = L.validarConfig(gameConfig);
        if (errores && errores.length) console.warn("[ObservaYRecuerda] config:", errores);

        TextoVoz.iniciar(gameConfig, introConfig, {
            obtenerAudioFondo: function () { return audioFondo; },
            volumenFondo: volumenFondoPct() / 100,
            frasesExtra: frasesFijasTts()
        });
        enlazarMenuVol();
        if (window.PedniaMenuAcc) PedniaMenuAcc.iniciar(gameConfig, aplicarLetterSpacing);
        window.addEventListener("pagehide", function () { detenerCola(); TextoVoz.vaciar(); if (window.ObservaFaltante) ObservaFaltante.destruir(); });

        sincronizarDialogoIntro3d();
        $id("btn-empecemos").addEventListener("click", empecemosJuego);
        const btnOmitirIntro = $id("btn-omitir-intro3d");
        if (btnOmitirIntro) btnOmitirIntro.addEventListener("click", omitirIntro3d);
        const btnContinuarIntro = $id("btn-continuar-intro3d");
        if (btnContinuarIntro) {
            btnContinuarIntro.addEventListener("click", function (ev) { ev.preventDefault(); empezarJuegoTrasIntro(); });
        }
        window.addEventListener("victory-continue", empezarJuegoTrasIntro);

        window.addEventListener("message", function (ev) {
            if (ev.origin !== window.location.origin) return;
            if (ev.data && ev.data.type === "pednia:perfil") window.__PEDNIA_PERFIL__ = ev.data.perfil;
        });
    });
})();
