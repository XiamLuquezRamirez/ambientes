/**
 * DemoMuseo — micro-tutorial automático antes de jugar (window.DemoMuseo.correr(api)).
 *
 * Se hace sobre la escena real con la entrada bloqueada (body.demo-lock) y no cuenta como jugada. De PedniaTutorial solo se usa la mano:
 *   1. Dos obras aparecen en sus pedestales bajo el haz de linterna.
 *   2. Las luces se apagan (ocultamiento) y la cinta se pone en marcha.
 *   3. La mano lleva la pinza hasta una obra que ya estaba: vibra y vuelve a la cinta.
 *   4. Luego la lleva hasta el intruso: la pinza lo sube y el dron lo saca del museo.
 * `api` lo arma script.js (decir, preparar, mostrarObras, ocultar, iniciarCinta, xPieza, puntoPieza, apuntar, xPinza, bajar, acierto,
 * error, terminar, cancelado…).
 */
(function (global) {
    "use strict";

    var T = function () { return global.PedniaTutorial || null; };
    var reducido = !!(global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches);
    var mano = null;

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
    function manoA(p, ms) {
        var t = T(), m = asegurarMano(p);
        if (!t || !m || !p) return sleep(ms || 0);
        m.style.transition = ms > 0 ? "transform " + ms + "ms cubic-bezier(0.4, 0, 0.2, 1)" : "none";
        t.puntaManoEn(m, p.x, p.y);
        return sleep((ms || 0) + 40);
    }
    function fase(nombre) { var t = T(); if (t && mano) t.faseMano(mano, nombre); }
    function quitar() { var t = T(); if (t && t.quitarManos) t.quitarManos(); mano = null; }

    /** La pinza y la mano siguen a la pieza hasta quedar justo encima. */
    async function seguir(api, uid) {
        var t0 = Date.now(), t = T();
        while (Date.now() - t0 < 6000) {
            if (api.cancelado()) return false;
            var x = api.xPieza(uid), p = api.puntoPieza(uid);
            if (x == null || !p) return false;
            api.apuntar(x);
            if (t && mano) { mano.style.transition = "transform 70ms linear"; t.puntaManoEn(mano, p.x, p.y); }
            if (Math.abs(api.xPinza() - x) < 16) return true;
            await sleep(35);
        }
        return true;
    }

    async function agarrar(api, uid, esIntruso) {
        fase("viajar");
        var ok = await seguir(api, uid);
        if (!ok || api.cancelado()) return;
        fase("presionar");
        await sleep(240);
        var p = await api.bajar();
        fase("viajar");
        if (!p) return;
        if (esIntruso) { await api.acierto(p.uid); }
        else { await api.error(p.uid); }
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
            await sleep(300);
            api.iniciarCinta();
            await sleep(600);
            api.decir(api.textos.demoCinta, "zoe");
            await sleep(500);
            var f = api.pieza("obra"), i = api.pieza("intruso");
            await manoA(api.puntoPinza(), 0);
            await sleep(500);
            if (f != null) { await agarrar(api, f, false); await sleep(500); }
            if (api.cancelado()) return;
            if (i != null) { await agarrar(api, i, true); }
            await sleep(400);
        } finally {
            quitar();
        }
    }

    global.DemoMuseo = { correr: correr };
})(window);
