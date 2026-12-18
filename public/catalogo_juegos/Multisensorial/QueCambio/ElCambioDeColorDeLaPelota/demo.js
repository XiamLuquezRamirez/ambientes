/**
 * DemoPintor — micro-tutorial automático antes de jugar (window.DemoPintor.correr(api)).
 *
 * Se hace sobre la escena real con la entrada bloqueada (body.demo-lock) y no cuenta como jugada. De PedniaTutorial solo se usa la mano:
 *   1. Tres objetos de colores aparecen en la foto y «respiran» mientras corre la barra.
 *   2. Todo se cubre: el pintor travieso cambia el color de uno y aparecen los botes de pintura.
 *   3. La mano toma un bote y pinta un objeto que NO había cambiado: la pintura resbala.
 *   4. La mano toma el bote del color que tenía el objeto que sí cambió y lo pinta: el color vuelve.
 * `api` lo arma script.js (decir, preparar, mostrarObras, ocultar, tomar, pintar, punto, plan, terminar, cancelado…).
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
            // primero un bote cualquiera sobre un objeto que no cambió: la pintura resbala
            await irA(api.punto("pote:" + pl.malBote));
            if (api.cancelado()) return;
            fase("presionar");
            await sleep(250);
            api.decir(api.textos.demoElige, "zoe");
            await api.tomar(pl.malBote);
            await sleep(500);
            fase("viajar");
            await irA(api.punto("obj:" + pl.sinCambio), 800);
            if (api.cancelado()) return;
            fase("presionar");
            await sleep(200);
            api.decir(api.textos.demoNo, "zeus");
            await api.pintar(pl.sinCambio, pl.malBote);
            fase("viajar");
            await sleep(500);
            // el bote correcto sobre el objeto que sí cambió
            await irA(api.punto("pote:" + pl.bote));
            if (api.cancelado()) return;
            fase("presionar");
            await sleep(250);
            await api.tomar(pl.bote);
            api.decir(api.textos.demoPinta, "zoe");
            await sleep(500);
            fase("viajar");
            await irA(api.punto("obj:" + pl.cambiado), 800);
            if (api.cancelado()) return;
            fase("presionar");
            await sleep(200);
            await api.pintar(pl.cambiado, pl.bote);
            fase("viajar");
            await sleep(700);
        } finally {
            quitar();
        }
    }

    global.DemoPintor = { correr: correr };
})(window);
