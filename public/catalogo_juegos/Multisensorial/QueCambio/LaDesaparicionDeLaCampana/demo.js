/**
 * DemoFotografo — micro-tutorial automático antes de jugar (window.DemoFotografo.correr(api)).
 *
 * Se hace sobre la escena real con la entrada bloqueada (body.demo-lock) y no cuenta como jugada. De PedniaTutorial solo se usa la mano:
 *   1. Tres objetos aparecen sobre sus podios y la cámara se guía sola y toma la foto 1.
 *   2. Un destello cubre el estudio y uno de los objetos desaparece («puf»), dejando un hueco con «?».
 *   3. La mano lleva el visor hasta el hueco y dispara la foto 2: la foto se revela y el objeto vuelve.
 * `api` lo arma script.js (textos, decir, preparar, mostrarObras, destello, desaparecer, revision, puntoVisor, puntoHueco, moverVisor, disparar, cancelado…).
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

    /** La mano lleva el visor (sigue su posición) hasta el hueco. */
    async function arrastrar(api, hacia) {
        var t = T(), dur = reducido ? 300 : 1500, a = api.puntoVisor();
        if (!a || !hacia) return false;
        var t0 = Date.now();
        while (Date.now() - t0 < dur + 200) {
            if (api.cancelado()) return false;
            var f = Math.min(1, (Date.now() - t0) / dur), e = f * f * (3 - 2 * f);
            var x = a.x + (hacia.x - a.x) * e, y = a.y + (hacia.y - a.y) * e;
            api.moverVisor(x, y);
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
            await api.decir(api.textos.demoTexto, api.voces.demo);
            await api.mostrarObras();                 // la cámara se guía sola y toma la foto 1
            if (api.cancelado()) return;
            await api.decir(api.textos.demoFoto, api.voces.demo);
            var voz = api.decir(api.textos.demoDestello, api.voces.demo);
            await api.destello();
            if (api.cancelado()) return;
            await api.desaparecer();
            await voz;
            if (api.cancelado()) return;
            await api.decir(api.textos.demoDesaparece, api.voces.demo);
            if (api.cancelado()) return;
            api.revision();
            var voz2 = api.decir(api.textos.demoRevision, api.voces.demoPregunta);
            var h = api.puntoHueco();
            await manoA(api.puntoVisor(), 0);
            await sleep(500);
            if (api.cancelado() || !h) return;
            fase("presionar");
            await sleep(260);
            var ok = await arrastrar(api, api.puntoHueco());
            if (!ok || api.cancelado()) return;
            await voz2;
            await sleep(300);
            await api.disparar();
            await sleep(600);
        } finally {
            quitar();
        }
    }

    global.DemoFotografo = { correr: correr };
})(window);
