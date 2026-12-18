/**
 * DemoCazador — micro-tutorial automático antes de jugar (window.DemoCazador.correr(api)).
 *
 * Se hace sobre la escena real con la entrada bloqueada (body.demo-lock) y no cuenta como jugada. De PedniaTutorial solo se usa la mano:
 *   1. Dos objetos aparecen con luz y se «respiran» mientras corre la barra.
 *   2. Se apagan las luces: llega un intruso y todo se reacomoda a oscuras.
 *   3. La mano mueve la linterna: un objeto que ya estaba se alegra.
 *   4. La mano lleva la luz hasta el intruso: tiembla y, al mantener la luz, queda atrapado en un frasco.
 * `api` lo arma script.js (decir, preparar, mostrarObras, ocultar, explorar, luzA, puntoLuz, esperarCapturas, ids, terminar, cancelado…).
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

    /** La mano se queda pegada al centro de la linterna mientras dura la demostración. */
    function pegarMano(api) {
        var t = T();
        sigue = true;
        var p = api.puntoLuz();
        asegurarMano(p);
        if (vigia) clearInterval(vigia);
        vigia = setInterval(function () {
            if (!sigue || api.cancelado()) return;
            var q = api.puntoLuz();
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
            api.explorar(true);
            pegarMano(api);
            fase("viajar");
            await sleep(500);
            api.decir(api.textos.demoLinterna, "zoe");
            await api.luzA(api.ids().viejo);
            if (api.cancelado()) return;
            await sleep(1100);
            api.decir(api.textos.demoAtrapa, "zoe");
            await api.luzA(api.ids().intruso);
            if (api.cancelado()) return;
            fase("presionar");
            await api.esperarCapturas();
            fase("viajar");
            await sleep(500);
        } finally {
            quitar();
        }
    }

    global.DemoCazador = { correr: correr };
})(window);
