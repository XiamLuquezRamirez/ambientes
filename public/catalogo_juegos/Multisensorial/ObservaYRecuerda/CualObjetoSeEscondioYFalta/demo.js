/**
 * DemoEscondite — micro-tutorial automático antes de jugar (window.DemoEscondite.correr(api)).
 *
 * Se hace sobre la escena real con la entrada bloqueada (body.demo-lock) y no cuenta como jugada. De PedniaTutorial solo se usa la mano:
 *   1. Tres objetos aparecen en el estante y se «respiran» mientras corre la barra.
 *   2. Todo se cubre: uno se escapa y aparecen tres escondites.
 *   3. La mano abre un escondite: sale un objeto que NO estaba y vuelve a esconderse.
 *   4. La mano abre otro: sale el que faltaba y lo lleva (arrastrando) hasta su hueco con el «?».
 * `api` lo arma script.js (decir, preparar, mostrarObras, ocultar, abrir, rechazar, llevar, punto, indices, terminar, cancelado…).
 */
(function (global) {
    "use strict";

    var T = function () { return global.PedniaTutorial || null; };
    var reducido = !!(global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches);
    var mano = null, sigue = false, vigia = null;

    function sleep(ms) { return new Promise(function (r) { setTimeout(r, reducido ? Math.min(ms, 150) : ms); }); }

    function asegurarMano(p) {
        var t = T();
        if (!t) return null;
        if (!mano || !mano.isConnected) {
            mano = t.crearMano();
            mano.style.transition = "none";
            if (p) t.puntaManoEn(mano, p.x, p.y);
            void mano.offsetWidth;
        }
        return mano;
    }
    function fase(nombre) { var t = T(); if (t && mano) t.faseMano(mano, nombre); }
    function quitar() { sigue = false; if (vigia) { clearInterval(vigia); vigia = null; } var t = T(); if (t && t.quitarManos) t.quitarManos(); mano = null; }

    /** Lleva la mano hasta un punto de pantalla con un viaje suave. */
    async function irA(p, ms) {
        var t = T();
        if (!p) return;
        asegurarMano(p);
        if (t && mano) { mano.style.transition = "transform " + (ms || 700) + "ms cubic-bezier(.4,0,.2,1)"; t.puntaManoEn(mano, p.x, p.y); }
        await sleep((ms || 700) + 60);
    }
    /** La mano se pega a un punto que se mueve (el objeto que se arrastra) hasta que se pida soltar. */
    function seguir(api, id) {
        var t = T();
        sigue = true;
        if (vigia) clearInterval(vigia);
        vigia = setInterval(function () {
            if (!sigue || api.cancelado()) return;
            var q = api.punto(id);
            if (t && mano && q) { mano.style.transition = "transform 60ms linear"; t.puntaManoEn(mano, q.x, q.y); }
        }, 40);
    }

    async function correr(api) {
        mano = null;
        try {
            api.preparar();
            await api.decir(api.textos.demoTexto, "zoe");
            await api.mostrarObras();
            if (api.cancelado()) return;
            await api.decir(api.textos.demoOculta, "zoe");
            await api.ocultar();
            if (api.cancelado()) return;
            var ix = api.indices();
            // un escondite con un objeto que no estaba
            await irA(api.punto("esc:" + ix.senuelo));
            if (api.cancelado()) return;
            fase("presionar");
            await sleep(250);
            api.decir(api.textos.demoAbre, "zoe");
            await api.abrir(ix.senuelo);
            await sleep(1500);
            fase("viajar");
            api.decir(api.textos.demoNo, "zeus");
            await api.rechazar(ix.senuelo);
            if (api.cancelado()) return;
            await sleep(500);
            // el que sí faltaba: se abre y se arrastra hasta el hueco del «?»
            await irA(api.punto("esc:" + ix.faltante));
            if (api.cancelado()) return;
            fase("presionar");
            await sleep(250);
            await api.abrir(ix.faltante);
            if (api.cancelado()) return;
            api.decir(api.textos.demoLleva, "zoe");
            await irA(api.punto("cand:" + ix.faltante), 500);
            fase("presionar");
            await sleep(300);
            seguir(api, "cand:" + ix.faltante);
            await sleep(250);
            await api.llevar(ix.faltante);
            fase("viajar");
            await sleep(700);
        } finally {
            quitar();
        }
    }

    global.DemoEscondite = { correr: correr };
})(window);
