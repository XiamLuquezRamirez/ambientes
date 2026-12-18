/**
 * DemoNuevo — micro-tutorial automático antes de jugar (window.DemoNuevo.correr(api)).
 *
 * Se hace sobre la escena real con la entrada bloqueada (body.demo-lock) y no cuenta como jugada. De PedniaTutorial solo se usa la mano:
 *   1. Cuatro objetos aparecen en la repisa y «respiran» mientras corre la barra.
 *   2. Todo se oculta: se cuela la estrella.
 *   3. La mano dibuja un círculo alrededor de un objeto que ya estaba: palomita «igual».
 *   4. La mano rodea a la estrella con otro círculo: se enciende «¡NUEVO!».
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
            await irA(api.punto("obj:" + pl.viejo), 900);
            if (api.cancelado()) return;
            api.decir(api.textos.demoToca, "zoe");
            fase("presionar");
            await sleep(450);
            seguir(api, "lazo");
            await api.lazo(pl.viejo);
            sigue = false;
            api.decir(api.textos.demoNo, "zeus");
            fase("viajar");
            await sleep(1500);
            await irA(api.punto("obj:" + pl.nuevo), 900);
            if (api.cancelado()) return;
            fase("presionar");
            api.decir(api.textos.demoLazo, "zoe");
            await sleep(700);
            seguir(api, "lazo");
            await api.lazo(pl.nuevo);
            sigue = false;
            fase("viajar");
            await sleep(700);
        } finally {
            quitar();
        }
    }

    global.DemoNuevo = { correr: correr };
})(window);
