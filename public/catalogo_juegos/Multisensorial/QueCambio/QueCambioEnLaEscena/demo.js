/**
 * DemoCambio — micro-tutorial automático antes de jugar (window.DemoCambio.correr(api)).
 *
 * Se hace sobre la escena real con la entrada bloqueada (body.demo-lock) y no cuenta como jugada. De PedniaTutorial solo se usa la mano:
 *   1. Cuatro objetos aparecen en la escena y «respiran» mientras corre la barra.
 *   2. Todo se oculta: el duende travieso cambia el tamaño de uno.
 *   3. La mano toca un objeto que NO cambió: aparece la palomita «igual».
 *   4. La mano toca el que sí cambió (se enciende con su ícono) y lo encoge con el dedo hasta dejarlo como estaba.
 * `api` lo arma script.js (decir, preparar, mostrarObras, ocultar, tocar, resolver, punto, plan, terminar, cancelado…).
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
            var pl = api.plan();
            // primero un objeto que no cambió: aparece la palomita «igual»
            await irA(api.punto("obj:" + pl.sinCambio), 900);
            if (api.cancelado()) return;
            api.decir(api.textos.demoToca, "zoe");
            fase("presionar");
            await sleep(450);
            await api.tocar(pl.sinCambio);
            api.decir(api.textos.demoNo, "zeus");
            fase("viajar");
            await sleep(1200);
            // ahora el que sí cambió: se enciende y la mano lo devuelve a su tamaño
            await irA(api.punto("borde:" + pl.cambiado), 900);
            if (api.cancelado()) return;
            fase("presionar");
            await sleep(300);
            await api.tocar(pl.cambiado);
            api.decir(api.textos.demoGesto, "zoe");
            await sleep(900);
            seguir(api, "borde:" + pl.cambiado);
            await api.resolver(pl.cambiado);
            sigue = false;
            fase("viajar");
            await sleep(700);
        } finally {
            quitar();
        }
    }

    global.DemoCambio = { correr: correr };
})(window);
