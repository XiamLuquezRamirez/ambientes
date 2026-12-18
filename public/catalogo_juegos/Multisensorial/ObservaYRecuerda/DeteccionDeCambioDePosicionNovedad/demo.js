/**
 * DemoCarrusel — micro-tutorial automático antes de jugar (window.DemoCarrusel.correr(api)).
 *
 * Se hace sobre la escena real con la entrada bloqueada (body.demo-lock) y no cuenta como jugada. De PedniaTutorial solo se usa la mano:
 *   1. Tres obras aparecen en sus puestos del carrusel que gira.
 *   2. El telón/apagón/niebla las tapa y, sin que se vea, dos obras se cruzan (aquí se ven como fantasmas para que se entienda).
 *   3. Al abrirse, la mano toma una obra que cambió de lugar, la arrastra por el aire (siguiendo el giro) y la suelta en su puesto.
 * `api` lo arma script.js (decir, preparar, mostrarObras, ocultar, cambiar, revelar, puntoObra, puntoPuesto, tomar, llevar, soltar, cancelado…).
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

    /** La mano sigue a la obra (que gira) hasta quedar justo encima. */
    async function ir(api, id) {
        var t = T();
        for (var i = 0; i < 40; i++) {
            var p = api.puntoObra(id);
            if (!p || api.cancelado()) return false;
            if (t && mano) { mano.style.transition = "transform 160ms linear"; t.puntaManoEn(mano, p.x, p.y); }
            await sleep(60);
            if (i >= 8) break;
        }
        return true;
    }

    /** Arrastra la obra `id` hasta el puesto `pu`: la mano y la obra siguen al puesto aunque el carrusel gire. */
    async function arrastrar(api, id, pu) {
        var t = T(), dur = reducido ? 300 : 1700;
        var a = api.puntoObra(id);
        if (!a) return false;
        api.tomar(id);
        var t0 = Date.now();
        while (Date.now() - t0 < dur + 200) {
            if (api.cancelado()) return false;
            var d = api.puntoPuesto(pu);
            if (!d) return false;
            var f = Math.min(1, (Date.now() - t0) / dur), e = f * f * (3 - 2 * f);
            var x = a.x + (d.x - a.x) * e, y = a.y + (d.y - a.y) * e - Math.sin(Math.PI * f) * 40;
            api.llevar(x, y);
            if (t && mano) { mano.style.transition = "transform 60ms linear"; t.puntaManoEn(mano, x, y); }
            if (f >= 1) break;
            await sleep(40);
        }
        return true;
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
            var voz = api.decir(api.textos.demoCambio, "zoe");
            await api.cambiar();
            await sleep(500);
            await voz;
            if (api.cancelado()) return;
            await api.revelar();
            await sleep(400);
            var d = api.cambio();     // { id, puestoOriginal }
            if (!d) return;
            api.decir(api.textos.demoRevision, "zoe");
            await manoA(api.puntoObra(d.id), 0);
            await sleep(500);
            if (api.cancelado()) return;
            await ir(api, d.id);
            fase("presionar");
            await sleep(260);
            var ok = await arrastrar(api, d.id, d.puestoOriginal);
            if (!ok || api.cancelado()) return;
            fase("viajar");
            await api.soltar(d.id, d.puestoOriginal);
            await sleep(600);
        } finally {
            quitar();
        }
    }

    global.DemoCarrusel = { correr: correr };
})(window);
