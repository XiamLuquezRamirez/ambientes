/**
 * DemoEstrella — micro-tutorial automático antes de jugar (window.DemoEstrella.correr(api)).
 *
 * Se hace sobre la escena real con la entrada bloqueada (body.demo-lock) y no cuenta como jugada. De PedniaTutorial solo se usa la mano:
 *   1. Tres objetos aparecen en la foto y se «respiran» mientras corre la barra.
 *   2. La cámara dispara: llega un visitante y la foto se cubre de niebla.
 *   3. La mano frota la niebla en zigzag hasta ver la foto nueva.
 *   4. La mano arrastra el sello hasta un objeto que ya estaba (vuelve) y luego hasta el visitante (¡NUEVO!).
 * `api` lo arma script.js (decir, preparar, mostrarFoto, tomarFoto, revelar, frotar, sellar, punto, ids, terminar, cancelado…).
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
    /** La mano se pega a un punto que se mueve (el sello que se arrastra) hasta que se pida soltar. */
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
    function soltar() { sigue = false; if (vigia) { clearInterval(vigia); vigia = null; } }

    /** Zigzag sobre la foto: cuatro filas de lado a lado. */
    var RUTA = [[0.08, 0.14], [0.92, 0.14], [0.92, 0.38], [0.08, 0.38], [0.08, 0.62], [0.92, 0.62], [0.92, 0.86], [0.08, 0.86]];

    async function correr(api) {
        mano = null;
        try {
            api.preparar();
            await api.decir(api.textos.demoTexto, "zoe");
            await api.mostrarFoto();
            if (api.cancelado()) return;
            api.decir(api.textos.demoFlash, "zoe");
            await api.tomarFoto();
            if (api.cancelado()) return;
            // frotar la niebla
            var rev = api.revelar();
            api.decir(api.textos.demoFrota, "zoe");
            await irA(api.punto("niebla:" + RUTA[0].join(",")), 600);
            if (api.cancelado()) return;
            fase("presionar");
            await sleep(250);
            var seg = 420, frote = api.frotar(RUTA, seg * (RUTA.length - 1));
            for (var i = 1; i < RUTA.length; i++) { await irA(api.punto("niebla:" + RUTA[i].join(",")), seg - 60); if (api.cancelado()) return; }
            await frote;
            fase("viajar");
            await Promise.race([rev, sleep(2500)]);
            if (api.cancelado()) return;
            await sleep(500);
            // el sello: primero a un objeto que ya estaba, luego al visitante
            var ids = api.ids();
            api.decir(api.textos.demoSella, "zoe");
            await irA(api.punto("sello"), 800);
            if (api.cancelado()) return;
            fase("presionar");
            await sleep(300);
            seguir(api, "sello");
            await api.sellar(ids.obra);
            soltar();
            fase("viajar");
            api.decir(api.textos.demoNo, "zeus");
            await sleep(900);
            if (api.cancelado()) return;
            await irA(api.punto("sello"), 600);
            fase("presionar");
            await sleep(300);
            seguir(api, "sello");
            await api.sellar(ids.visitante);
            soltar();
            fase("viajar");
            await sleep(700);
        } finally {
            quitar();
        }
    }

    global.DemoEstrella = { correr: correr };
})(window);
