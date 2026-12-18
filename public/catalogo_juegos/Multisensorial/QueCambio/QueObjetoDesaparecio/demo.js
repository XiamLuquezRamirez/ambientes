/**
 * DemoMago — micro-tutorial automático antes de jugar (window.DemoMago.correr(api)).
 *
 * Se hace sobre la escena real con la entrada bloqueada (body.demo-lock) y no cuenta como jugada. De PedniaTutorial solo se usa la mano:
 *   1. Tres objetos salen de la chistera y se posan en sus pedestales mientras corre la barra.
 *   2. Se apagan las luces: el mago hace desaparecer uno y queda un «?».
 *   3. De la chistera salen objetos: la mano toca uno que no estaba (se sacude) y luego el que desapareció (vuela a su lugar).
 * `api` lo arma script.js (decir, preparar, mostrarObras, ocultar, elegir, punto, plan, terminar, cancelado…).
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

    /** La mano se pega a un punto que se mueve (el objeto que se lanza) hasta que se pida soltar. */
    function seguir(api, id) {
        var t = T();
        sigue = true;
        if (vigia) clearInterval(vigia);
        vigia = setInterval(function () {
            if (!sigue || api.cancelado()) return;
            var q = api.punto(id);
            if (!q) return;
            asegurarMano(q);
            if (t && mano) { mano.style.transition = "transform 60ms linear"; t.puntaManoEn(mano, q.x, q.y); }
        }, 40);
    }
    /** Espera a que el candidato esté a la vista y se pueda tocar. */
    async function aparece(api, id) {
        for (var i = 0; i < 100 && !api.cancelado(); i++) { if (api.punto(id)) return true; await sleep(100); }
        return false;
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
            // primero un objeto que no estaba: se sacude sin castigo
            await aparece(api, "cand:" + pl.ajeno);
            seguir(api, "cand:" + pl.ajeno);
            await sleep(900);
            if (api.cancelado()) return;
            fase("presionar");
            await sleep(300);
            await api.elegir(pl.ajeno);
            api.decir(api.textos.demoNo, "zeus");
            fase("viajar");
            await sleep(900);
            // ahora el que desapareció: vuela a su hueco
            await aparece(api, "cand:" + pl.falta);
            seguir(api, "cand:" + pl.falta);
            await sleep(900);
            if (api.cancelado()) return;
            fase("presionar");
            await sleep(300);
            sigue = false;
            api.decir(api.textos.demoGesto, "zoe");
            await api.elegir(pl.falta);
            fase("viajar");
            await sleep(900);
        } finally {
            quitar();
        }
    }

    global.DemoMago = { correr: correr };
})(window);
