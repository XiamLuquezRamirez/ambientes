/**
 * EscenarioTextura — la Mesa de Exploración Sensorial de "Encuentra la textura" (Phaser 4, window.EscenarioTextura).
 *
 * Un jardín vivo (sol con cara, nubes, árboles, flores, banderines, mariposas y pájaros) que REACCIONA a lo que hace
 * el niño: lo suave infla las nubes y suelta corazones, lo áspero sacude los árboles y caen hojas, lo duro hace saltar
 * los banderines y tiembla el suelo, lo liso hace brillar el sol y la esponja suelta burbujas. Acertar hace sonreír al
 * sol, florecer el jardín y pasar pájaros; un error le pone cara de "uy". Cada nivel cambia la luz del cielo.
 *
 * Modos de nivel (ronda.tipo):
 *   elegir      frotar las 3 muestras para explorarlas y dar un toquecito a la que se busca;
 *   misterio    las muestras están dentro de bolsas: solo el dedo (sonido, polvo, burbujas) dice qué hay;
 *   clasificar  arrastrar a la canasta/caja/cubeta todo lo que tiene la textura pedida;
 *   almohada    atrapar los copos de algodón que caen para rellenar la almohada gigante;
 *   pulir       frotar con la lija las manchas ásperas del juguete de madera hasta dejarlo brillante;
 *   tobogan     deslizar la piedra lisa por el tobogán de agua hasta Zoe y partir el coco a golpecitos.
 * ReglasTextura decide (acierto, objetivo, gesto). Aquí solo se dibuja, se anima y se avisa a script.js.
 * Las animaciones que el flujo espera devuelven Promises con respaldo por tiempo.
 */
(function (global) {
    "use strict";

    var Phaser = global.Phaser;
    var W = 1600, H = 900;
    var MUESTRA_Y = 548;
    var MUESTRA_K = 1.02;
    var RADIO_TOQUE = 128;
    var CONTENEDOR = { x: 800, y: 292, radio: 200 };

    var D = function () { return global.DibujosTextura; };
    var R = function () { return global.ReglasTextura; };

    var juego = null, escena = null, el = null, cfg = null, espera = null;
    var cb = {};

    function avisar(nombre, a) {
        var f = cb[nombre];
        if (typeof f === "function") {
            try { f(a); } catch (e) { console.warn("[EscenarioTextura]", nombre, e); }
        }
    }
    function sonar(n) { avisar("sonido", n); }

    function lerp(a, b, u) { return a + (b - a) * u; }
    function saleSuave(u) { return 1 - Math.pow(1 - u, 3); }
    function suave(u) { return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; }
    function rebote(u) { var c = 1.70158 * 1.3; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); }
    function azarEn(a, b) { return a + Math.random() * (b - a); }
    function num(v, d) { var n = Number(v); return isFinite(n) ? n : d; }
    function jcfg() { return (cfg && cfg.juego) || {}; }
    function mats() { return (cfg && cfg.materiales) || {}; }

    /** Qué le pasa al jardín según cómo se siente el material. */
    var AMBIENTE_TACTO = { hundir: "suave", peinar: "suave", ondear: "suave", polvo: "aspero", firme: "duro", resbalar: "liso", comprimir: "blando" };
    /** Luz del cielo por nivel: mañana, media mañana, tarde dorada y atardecer mágico. */
    var CIELOS = [0xffffff, 0xffeef6, 0xfff1d0, 0xe4d8ff];
    var COLORES_FLOR = [0xff8fab, 0xffd43b, 0xb197fc, 0xff922b, 0x74c0fc, 0xffffff];

    // ------------------------------------------------------------------ animador con respaldo por tiempo (y pausa)

    function Animador() { this.lista = []; this.pausado = false; }

    Animador.prototype.agregar = function (dur, fn) {
        var self = this;
        return new Promise(function (resolve) {
            var a = { t: 0, dur: Math.max(1, dur), fn: fn, resolve: resolve, hecho: false };
            var respaldo = function () {
                if (a.hecho) return;
                if (self.pausado) { a.timer = setTimeout(respaldo, 400); return; }
                self.fin(a);
            };
            a.timer = setTimeout(respaldo, dur + 700);
            self.lista.push(a);
        });
    };

    Animador.prototype.fin = function (a) {
        if (a.hecho) return;
        a.hecho = true;
        clearTimeout(a.timer);
        try { a.fn(1); } catch (e) { console.warn("[EscenarioTextura] anim", e); }
        a.resolve();
    };

    Animador.prototype.update = function (dt) {
        var vivos = [];
        for (var i = 0; i < this.lista.length; i++) {
            var a = this.lista[i];
            if (a.hecho) continue;
            a.t += dt;
            var u = Math.min(1, a.t / a.dur);
            if (u >= 1) { this.fin(a); continue; }
            try { a.fn(u); } catch (e) { /* noop */ }
            vivos.push(a);
        }
        this.lista = vivos;
    };

    Animador.prototype.vaciar = function () {
        var l = this.lista;
        this.lista = [];
        var self = this;
        l.forEach(function (a) { self.fin(a); });
    };

    function esperar(anim, ms) { return anim.agregar(ms, function () {}); }

    // ------------------------------------------------------------------ partículas (reserva fija)

    function Particulas(scene, n, prof) {
        this.lista = [];
        for (var i = 0; i < n; i++) {
            var im = scene.add.image(-100, -100, "chispa").setVisible(false).setDepth(prof || 40);
            this.lista.push({ img: im, vivo: false, prof: prof || 40 });
        }
        this.i = 0;
    }

    /** o: { tipo, n, tinte(s), vel:[min,max], ang:[min,max] (rad), grav, vida:[min,max], escala:[min,max], giro, alfa, add, crece, flota, prof } */
    Particulas.prototype.emitir = function (x, y, o) {
        var tintes = o.tintes || [o.tinte != null ? o.tinte : 0xffffff];
        for (var k = 0; k < (o.n || 6); k++) {
            var p = this.lista[this.i];
            this.i = (this.i + 1) % this.lista.length;
            var ang = azarEn(o.ang ? o.ang[0] : 0, o.ang ? o.ang[1] : Math.PI * 2);
            var v = azarEn(o.vel ? o.vel[0] : 60, o.vel ? o.vel[1] : 200);
            p.vivo = true;
            p.x = x + azarEn(-(o.dispersion || 0), o.dispersion || 0);
            p.y = y + azarEn(-(o.dispersion || 0), o.dispersion || 0) * 0.6;
            p.vx = Math.cos(ang) * v;
            p.vy = Math.sin(ang) * v;
            p.grav = o.grav || 0;
            p.roce = o.roce != null ? o.roce : 0.985;
            p.vida = azarEn(o.vida ? o.vida[0] : 500, o.vida ? o.vida[1] : 900);
            p.t = 0;
            p.k = azarEn(o.escala ? o.escala[0] : 0.3, o.escala ? o.escala[1] : 0.6);
            p.crece = o.crece || 0;
            p.giro = azarEn(-(o.giro || 0), o.giro || 0);
            p.alfa = o.alfa != null ? o.alfa : 1;
            p.flota = o.flota || 0;
            p.fase = Math.random() * 6;
            p.img.setTexture(o.tipo || "chispa");
            p.img.setTint(tintes[k % tintes.length]);
            p.img.setBlendMode(o.add ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL);
            p.img.setDepth(o.prof || p.prof);
            p.img.setVisible(true).setPosition(p.x, p.y).setScale(p.k).setAlpha(p.alfa).setRotation(Math.random() * 6);
        }
    };

    Particulas.prototype.update = function (dt) {
        var s = dt / 1000;
        for (var i = 0; i < this.lista.length; i++) {
            var p = this.lista[i];
            if (!p.vivo) continue;
            p.t += dt;
            if (p.t >= p.vida) { p.vivo = false; p.img.setVisible(false); continue; }
            p.vy += p.grav * s;
            p.vx *= p.roce;
            p.vy *= p.roce;
            p.x += p.vx * s + (p.flota ? Math.sin(p.t / 260 + p.fase) * p.flota * s : 0);
            p.y += p.vy * s;
            var u = p.t / p.vida;
            p.img.setPosition(p.x, p.y);
            p.img.setRotation(p.img.rotation + p.giro * s);
            p.img.setScale(p.k * (1 + p.crece * u));
            p.img.setAlpha(p.alfa * (u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3));
        }
    };

    Particulas.prototype.apagar = function () {
        this.lista.forEach(function (p) { p.vivo = false; p.img.setVisible(false); });
    };

    // ------------------------------------------------------------------ utilidades de imagen

    function tex(scene, key) {
        if (!scene.textures.exists(key) && D().lienzo(key)) scene.textures.addCanvas(key, D().lienzo(key));
    }

    /** Imagen a su tamaño de diseño (compensa la resolución del SVG rasterizado). */
    function img(scene, x, y, key, k) {
        var i = scene.add.image(x, y, key);
        i.base = (k || 1) / D().res(key);
        i.setScale(i.base);
        return i;
    }

    /** Escala relativa a la de diseño (una imagen creada con k = 1). */
    function ponerEscala(i, k) { i.setScale(i.base * k); }

    /** Colores del config ("#rrggbb") a números de Phaser; si no hay, los de respaldo. */
    function colores(lista, defecto) {
        if (!Array.isArray(lista) || !lista.length) return defecto;
        return lista.map(function (c) { return parseInt(String(c).replace("#", ""), 16); });
    }

    // ------------------------------------------------------------------ escena

    var EscenaMesa = Phaser ? class extends Phaser.Scene {
        constructor() { super({ key: "MesaSensorial" }); }

        create() {
            var self = this;
            D().claves().forEach(function (k) { tex(self, k); });
            this.anim = new Animador();
            this.t = 0;
            this.pausado = false;
            this.entradaOn = false;
            this.ayudaAuto = true;
            this.brilloAyuda = false;
            this.tQuieto = 0;
            this.ayudaDada = 0;
            this.muestras = [];
            this.modo = null;
            this.ronda = {};
            this.reto = null;
            this.gesto = null;
            this.extra = [];
            this.bordeNubes = [];
            this.onoUltimo = {};
            this.ambUltimo = {};
            this.tobogan = null;
            this.coco = null;
            this.fiestaOn = false;
            this.tFiesta = 0;
            this.mision = null;

            // el escenario de este juego (escenario-*.js) instala sus métodos; sin él queda el jardín de siempre
            var F = global.EscenarioFondo || null;
            this.plug = F;
            if (F) {
                Object.keys(F.metodos).forEach(function (k) { self[k] = F.metodos[k]; });
                this.crearFondo();
            } else {
                this.crearJardin();
            }
            this.mesa = img(this, W / 2, F ? (F.mesaY || 640) : 648, F ? F.mesa : "mesa").setOrigin(0.5, 0).setDepth(2);
            if (F && F.mesaK) ponerEscala(this.mesa, F.mesaK);
            this.luz = img(this, W / 2, 520, "marcoLuz", 1).setDepth(3).setTint(F && F.luzMarco != null ? F.luzMarco : 0x66e3ff).setBlendMode(Phaser.BlendModes.ADD);
            this.marco = img(this, W / 2, 520, F ? F.bandeja : "marco").setDepth(4);
            this.marcoVis = 1;

            this.part = new Particulas(this, 200, 40);
            this.partFondo = new Particulas(this, 60, 1.5);

            this.input.on("pointerdown", function (p) {
                self.scale.updateBounds();
                self.alBajar(p);
            });
            this.input.on("pointermove", function (p) { self.alMover(p); });
            this.input.on("pointerup", function (p) { self.alSubir(p); });
            this.input.on("pointerupoutside", function (p) { self.alSubir(p); });
            var lienzo = this.game.canvas;
            if (lienzo) lienzo.addEventListener("contextmenu", function (ev) { ev.preventDefault(); });

            escena = this;
            if (espera) { var r = espera; espera = null; r(true); }
        }

        // ============================================================== el jardín vivo

        crearJardin() {
            var self = this;
            this.cielo = img(this, W / 2, H / 2, "fondo").setDepth(0);
            this.sol = img(this, 1370, 140, "sol", 0.9).setDepth(0.5);
            this.sol.caraHasta = 0;
            this.sol.pulso = 0;
            this.nubes = [[200, 110, 1], [640, 70, 0.8], [1020, 150, 0.95], [1500, 90, 0.75]].map(function (n) {
                var i = img(self, n[0], n[1], "nubeCielo", n[2]).setDepth(0.6).setAlpha(0.95);
                i.k0 = n[2];
                i.vx = azarEn(6, 14);
                i.puff = 0;
                i.oscuro = 0;
                return i;
            });
            this.arboles = [[110, 610, 1.0], [330, 575, 0.72], [1270, 585, 0.82], [1490, 620, 1.05]].map(function (a) {
                var i = img(self, a[0], a[1], "arbol", a[2]).setOrigin(0.5, 1).setDepth(1);
                i.k0 = a[2];
                i.temblor = 0;
                i.fase = Math.random() * 6;
                return i;
            });
            this.flores = [];
            for (var f = 0; f < 18; f++) {
                var x = f < 9 ? azarEn(20, 420) : azarEn(1180, 1590);
                var fl = img(this, x, azarEn(612, 640), "flor", azarEn(0.55, 0.8)).setOrigin(0.5, 1).setDepth(1.2);
                fl.setTint(COLORES_FLOR[f % COLORES_FLOR.length]);
                fl.k0 = fl.base;
                fl.y0 = fl.y;
                fl.abre = 0;
                fl.salto = 0;
                fl.fase = Math.random() * 6;
                this.flores.push(fl);
            }
            this.banderines = this.add.graphics().setDepth(1.4);
            this.banderExcita = 0;
            this.mariposas = [0xff8fab, 0xffd43b].map(function (c, i) {
                var m = img(self, 300 + i * 900, 260, "mariposa", 0.7).setDepth(1.6).setTint(c);
                m.fase = Math.random() * 6;
                m.cx = m.x;
                m.cy = m.y;
                return m;
            });
            this.pajaros = [];
            for (var p = 0; p < 4; p++) {
                var b = img(this, -100, 100, "pajaro", 0.6).setDepth(1.6).setVisible(false);
                b.vivo = false;
                this.pajaros.push(b);
            }
        }

        /** Cambia la luz del cielo según el nivel (0..3). */
        luzNivel(i) {
            if (this.plug) { this.luzFondo(i); return; }
            var c = CIELOS[Math.max(0, Math.min(CIELOS.length - 1, i | 0))];
            this.cielo.setTint(c);
            this.arboles.forEach(function (a) { a.setTint(c); });
        }

        caraSol(cara, ms) {
            this.sol.setTexture(cara === "feliz" ? "sol_feliz" : (cara === "uy" ? "sol_uy" : "sol"));
            this.sol.caraHasta = this.t + (ms || 1500);
        }

        volarPajaros(n) {
            var libres = this.pajaros.filter(function (b) { return !b.vivo; }).slice(0, n || 3);
            libres.forEach(function (b, i) {
                b.vivo = true;
                b.dir = Math.random() < 0.5 ? 1 : -1;
                b.x = b.dir > 0 ? -60 - i * 70 : W + 60 + i * 70;
                b.y0 = azarEn(120, 260);
                b.vx = b.dir * azarEn(220, 300);
                b.fase = Math.random() * 6;
                b.setFlipX(b.dir < 0);
                b.setVisible(true);
            });
            if (libres.length) sonar("pio");
        }

        florecer() {
            var self = this;
            this.flores.forEach(function (fl, i) {
                setTimeout(function () { fl.abre = 1; }, i * 45);
                self.partFondo.emitir(fl.x, fl.y - 40, { tipo: "chispa", n: 1, tintes: [0xffffff, 0xfff3bf], vel: [30, 90], vida: [500, 800], escala: [0.2, 0.35], add: true, prof: 1.5 });
            });
        }

        /**
         * El jardín reacciona: "suave", "aspero", "duro", "liso", "blando", "acierto", "error", "fiesta".
         * Cada tipo tiene un respiro corto para no amontonar efectos mientras el niño frota.
         */
        ambiente(tipo) {
            var t = this.t;
            if (this.ambUltimo[tipo] && t - this.ambUltimo[tipo] < 650 && tipo !== "acierto" && tipo !== "fiesta") return;
            this.ambUltimo[tipo] = t;
            var self = this;
            if (this.plug) { this.ambienteFondo(tipo); return; }
            if (tipo === "suave") {
                var n = this.nubes[Math.floor(Math.random() * this.nubes.length)];
                n.puff = 1;
                this.partFondo.emitir(n.x, n.y + 20, { tipo: "corazon", n: 3, tintes: [0xffa8c5, 0xffc9de, 0xffffff], vel: [30, 80], ang: [Math.PI * 0.3, Math.PI * 0.7], grav: 30, vida: [1400, 2000], escala: [0.3, 0.5], flota: 30, prof: 1.5 });
                this.caraSol("feliz", 1200);
            } else if (tipo === "aspero") {
                this.arboles.forEach(function (a) {
                    a.temblor = 1;
                    self.partFondo.emitir(a.x, a.y - 200 * a.k0, { tipo: "hoja", n: 3, tintes: [0x40c057, 0x94d82d, 0xfab005], vel: [20, 80], ang: [Math.PI * 0.2, Math.PI * 0.8], grav: 60, vida: [1600, 2400], escala: [0.4, 0.7], giro: 3, flota: 40, roce: 0.99, prof: 1.5 });
                });
            } else if (tipo === "duro") {
                this.banderExcita = 1;
                this.cameras.main.shake(140, 0.0025);
                this.flores.forEach(function (fl) { fl.salto = 1; });
            } else if (tipo === "liso") {
                this.sol.pulso = 1;
                this.partFondo.emitir(this.sol.x, this.sol.y, { tipo: "chispa", n: 6, tintes: [0xffffff, 0xfff3bf], vel: [80, 220], vida: [600, 1000], escala: [0.25, 0.5], add: true, giro: 4, prof: 1.5 });
            } else if (tipo === "blando") {
                for (var b = 0; b < 4; b++) {
                    this.partFondo.emitir(azarEn(80, 1520), 620, { tipo: "burbuja", n: 1, tinte: 0xffffff, vel: [40, 90], ang: [-Math.PI * 0.6, -Math.PI * 0.4], grav: -20, vida: [2200, 3200], escala: [0.4, 0.8], alfa: 0.8, flota: 40, prof: 1.5 });
                }
            } else if (tipo === "acierto" || tipo === "fiesta") {
                this.caraSol("feliz", tipo === "fiesta" ? 6000 : 2800);
                this.sol.pulso = 1;
                this.banderExcita = 1;
                this.florecer();
                this.volarPajaros(tipo === "fiesta" ? 4 : 3);
                this.nubes.forEach(function (nn) { nn.puff = 1; });
            } else if (tipo === "error") {
                this.caraSol("uy", 1800);
                this.nubes.forEach(function (nn) { nn.oscuro = 1; });
            }
        }

        actualizarJardin(dt, t) {
            var s = dt / 1000;
            var self = this;
            if (this.sol.caraHasta && t > this.sol.caraHasta) { this.sol.setTexture("sol"); this.sol.caraHasta = 0; }
            this.sol.pulso = Math.max(0, this.sol.pulso - s * 1.4);
            ponerEscala(this.sol, 0.9 * (1 + Math.sin(t / 900) * 0.03 + this.sol.pulso * 0.18));
            this.sol.setRotation(Math.sin(t / 2600) * 0.08);
            this.nubes.forEach(function (n) {
                n.x += n.vx * s;
                if (n.x > W + 160) n.x = -160;
                n.puff = Math.max(0, n.puff - s * 1.2);
                n.oscuro = Math.max(0, n.oscuro - s * 0.8);
                ponerEscala(n, n.k0 * (1 + n.puff * 0.25 + Math.sin(t / 1300 + n.k0 * 9) * 0.02));
                var g = Math.round(255 - n.oscuro * 70);
                n.setTint((g << 16) | (g << 8) | Math.min(255, g + 15));
            });
            this.arboles.forEach(function (a) {
                a.temblor = Math.max(0, a.temblor - s * 1.3);
                a.setRotation(Math.sin(t / 1400 + a.fase) * 0.015 + Math.sin(t / 45) * 0.06 * a.temblor);
            });
            this.flores.forEach(function (fl) {
                fl.abre = Math.max(0, fl.abre - s * 0.5);
                fl.salto = Math.max(0, fl.salto - s * 2.5);
                fl.setRotation(Math.sin(t / 700 + fl.fase) * 0.08);
                fl.setScale(fl.k0 * (1 + fl.abre * 0.6));
                fl.y = fl.y0 - Math.abs(Math.sin(fl.salto * Math.PI * 2)) * 18 * fl.salto;
            });
            // banderines: ondean; saltan con lo duro y con los aciertos
            this.banderExcita = Math.max(0, this.banderExcita - s * 0.9);
            var g = this.banderines;
            g.clear();
            g.lineStyle(4, 0x8d6e63, 1);
            g.beginPath();
            var puntos = [];
            for (var i = 0; i <= 30; i++) {
                var u = i / 30;
                var px = 60 + u * 1480;
                var py = 40 + Math.sin(u * Math.PI) * 98 + Math.sin(t / 500 + u * 6) * 4 * (1 + this.banderExcita * 3);
                puntos.push([px, py]);
                if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
            }
            g.strokePath();
            var colores = [0xff6b6b, 0xffd43b, 0x4dabf7, 0x69db7c, 0xf783ac];
            for (var b = 0; b < 15; b++) {
                var q = puntos[b * 2 + 1];
                var ang = Math.sin(t / 380 + b * 0.9) * (0.12 + this.banderExcita * 0.5);
                var ax = q[0], ay = q[1] + 2;
                var tipX = ax + Math.sin(ang) * 44, tipY = ay + Math.cos(ang) * 44;
                g.fillStyle(colores[b % 5], 1);
                g.fillTriangle(ax - 22 * Math.cos(ang), ay + 22 * Math.sin(ang), ax + 22 * Math.cos(ang), ay - 22 * Math.sin(ang), tipX, tipY);
            }
            this.mariposas.forEach(function (m, k) {
                m.cx += Math.sin(t / 3000 + k * 3) * 0.6;
                m.x = m.cx + Math.sin(t / 1700 + m.fase) * 160;
                m.y = m.cy + Math.sin(t / 900 + m.fase) * 50;
                m.setScale(m.base * (0.15 + Math.abs(Math.sin(t / 90 + k)) * 0.85), m.base);
            });
            this.pajaros.forEach(function (bb) {
                if (!bb.vivo) return;
                bb.x += bb.vx * s;
                bb.y = bb.y0 + Math.sin(t / 300 + bb.fase) * 14;
                bb.setScale(bb.base, bb.base * (0.6 + Math.abs(Math.sin(t / 110 + bb.fase)) * 0.6));
                if (bb.x < -200 || bb.x > W + 200) { bb.vivo = false; bb.setVisible(false); }
            });
            // el marco luminoso respira (y se apaga en las misiones)
            this.luz.setAlpha((0.3 + Math.sin(t / 620) * 0.12) * this.marcoVis);
            ponerEscala(this.luz, 1 + Math.sin(t / 620) * 0.012);
            if (!this.marcoAnim) this.marco.setAlpha(this.marcoVis);
            if (this.fiestaOn) {
                this.tFiesta += dt;
                if (this.tFiesta > 160) {
                    this.tFiesta = 0;
                    var vis = visibleMundo();
                    self.part.emitir(azarEn(vis.x0 + 80, vis.x1 - 80), vis.y0 - 10, { tipo: Math.random() < 0.5 ? "chispa" : "corazon", n: 2, tintes: [0xffd43b, 0xff8fab, 0x74c0fc, 0x8ce99a, 0xb197fc], vel: [40, 120], ang: [Math.PI * 0.35, Math.PI * 0.65], grav: 120, vida: [2400, 3200], escala: [0.3, 0.6], giro: 3, prof: 58 });
                }
            }
        }

        /** Lo común a todos los escenarios propios: el marco respira y la lluvia de la fiesta final. */
        actualizarComun(dt, t) {
            this.luz.setAlpha((0.3 + Math.sin(t / 620) * 0.12) * this.marcoVis);
            ponerEscala(this.luz, 1 + Math.sin(t / 620) * 0.012);
            if (!this.marcoAnim) this.marco.setAlpha(this.marcoVis);
            if (!this.fiestaOn) return;
            this.tFiesta += dt;
            if (this.tFiesta < 200) return;
            this.tFiesta = 0;
            var vis = visibleMundo();
            var tipos = (this.plug && this.plug.fiesta) || ["chispa", "corazon"];
            this.part.emitir(azarEn(vis.x0 + 80, vis.x1 - 80), vis.y0 - 10, { tipo: tipos[Math.floor(Math.random() * tipos.length)], n: 2, tintes: [0xffd43b, 0xffe0b2, 0x74c0fc, 0x8ce99a, 0xff8fab], vel: [40, 120], ang: [Math.PI * 0.35, Math.PI * 0.65], grav: 120, vida: [2400, 3200], escala: [0.35, 0.7], giro: 3, prof: 58 });
        }

        // ============================================================== cargar un nivel

        /** nivel: lo que preparó ReglasTextura para la ronda; ronda: la ronda del config; idx: 0..3. */
        cargar(nivel, ronda, idx) {
            var self = this;
            this.anim.vaciar();
            this.part.apagar();
            this.limpiarExtra();
            this.muestras.forEach(function (m) { self.borrarMuestra(m); });
            this.muestras = [];
            this.reto = nivel;
            this.ronda = ronda || {};
            this.modo = this.ronda.tipo || "elegir";
            this.brilloAyuda = false;
            this.tQuieto = 0;
            this.ayudaDada = 0;
            this.gesto = null;
            this.mision = null;
            this.luzNivel(idx);
            this.marcoVis = (this.modo === "almohada" || this.modo === "tobogan" || this.modo === "cruzar" || this.modo === "pescar") ? 0 : 1;
            this.aguaOn = this.modo === "cruzar" || this.modo === "pescar";
            if (this.aguaOn && !this.aguaG) this.aguaG = this.add.graphics().setDepth(1.9);
            if (this.aguaG) this.aguaG.clear();
            if (this.modo === "elegir" || this.modo === "misterio") {
                (nivel.muestras || []).forEach(function (d, i) {
                    var m = self.crearMuestra(d, MUESTRA_K);
                    if (self.modo === "misterio") self.taparMuestra(m, i);
                    self.muestras.push(m);
                });
            } else if (this.modo === "clasificar") {
                var cont = img(this, CONTENEDOR.x, CONTENEDOR.y, this.ronda.contenedor || (this.plug ? this.plug.contenedor : "nubeCesta"), 1).setDepth(8);
                cont.salto = 0;
                cont.no = 0;
                cont.cerca = 0;
                cont.entra = true;
                cont.entraK = 1;
                ponerEscala(cont, 0.01);
                this.extra.push(cont);
                this.contenedor = cont;
                var claveFrente = (this.ronda.contenedor || (this.plug ? this.plug.contenedor : "nubeCesta")) + "Frente";
                if (this.textures.exists(claveFrente)) {
                    var fr = img(this, CONTENEDOR.x, CONTENEDOR.y, claveFrente, 1).setDepth(11);
                    fr.entra = true;
                    fr.entraK = 1;
                    ponerEscala(fr, 0.01);
                    this.extra.push(fr);
                    cont.frente = fr;
                }
                this.dentro = [];
                (nivel.items || []).forEach(function (d) {
                    var m = self.crearMuestra(d, 0.62);
                    m.ox = d.x; m.oy = d.y;
                    self.muestras.push(m);
                });
            } else if (this.modo === "parejas") {
                this.crearParejas(nivel);
            } else if (this.modo === "ordenar") {
                this.crearOrdenar(nivel);
            } else if (this.modo === "cruzar") {
                this.crearCruzar(nivel);
            } else if (this.modo === "almohada" || this.modo === "pescar") {
                this.crearAlmohada(nivel);
            } else if (this.modo === "pulir") {
                this.crearPulir(nivel);
            } else if (this.modo === "tobogan") {
                this.crearToboganBase(nivel);
            }
        }

        crearMuestra(d, k) {
            var y = d.y || MUESTRA_Y;
            var m = { d: d, mat: mats()[d.id] || {}, x: d.x, y: y, yMesa: y, k: k || MUESTRA_K, hund: 0, temblor: 0, salto: 0, giro: 0, alfa: 1,
                visible: 0, glow: 0, peine: { x: 0, y: 0 }, rieMs: 0, brilloU: -1, brilloDir: 1, desliz: 0, deslizDir: 1, fuera: false, oculta: false, tapa: 0 };
            m.sombra = img(this, m.x, m.y + 112, "sombra", 1.1).setDepth(5).setAlpha(0.8);
            m.halo = img(this, m.x, m.y, "halo", 1.25 * (m.k / MUESTRA_K)).setDepth(6).setTint(0xffe066).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
            m.img = img(this, m.x, m.y, d.id, 1).setDepth(10);
            if (m.mat.tacto === "peinar") m.pelo = this.add.graphics().setDepth(11);
            if (m.mat.tacto === "resbalar") {
                m.brillo = img(this, m.x, m.y, "brillo", 0.62).setDepth(11).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setRotation(0.35);
            }
            m.img.setVisible(false);
            m.sombra.setVisible(false);
            return m;
        }

        taparMuestra(m, i) {
            m.oculta = true;
            m.tapa = 1;
            m.bolsa = img(this, m.x, m.y, (this.plug ? this.plug.tapa : "bolsa") + (i % 3), 1).setDepth(12).setVisible(false);
        }

        borrarMuestra(m) {
            [m.img, m.sombra, m.halo, m.pelo, m.brillo, m.bolsa].forEach(function (o) { if (o) o.destroy(); });
        }

        limpiarExtra() {
            if (this.mision && this.mision.caidas) this.mision.caidas.forEach(function (c) { if (c.halo) c.halo.destroy(); c.destroy(); });
            this.extra.forEach(function (o) { if (o && o.destroy) o.destroy(); });
            this.extra = [];
            this.bordeNubes = [];
            this.almohada = null;
            this.contenedor = null;
            this.dentro = [];
            if (this.tobogan) { this.tobogan.g.destroy(); this.tobogan = null; }
            this.coco = null;
            this.piedraEnMano = null;
            this.ranuras = [];
            this.ranitaC = null;
            this.saltando = false;
            this.abiertas = [];
            this.fiestaOn = false;
        }

        muestra(id) {
            for (var i = 0; i < this.muestras.length; i++) {
                var m = this.muestras[i];
                if (m.d.uid === id) return m;
            }
            for (var j = 0; j < this.muestras.length; j++) {
                if (this.muestras[j].d.id === id) return this.muestras[j];
            }
            return null;
        }

        /** Las piezas del nivel entran con un rebote (y el marco luminoso se enciende si el nivel lo usa). */
        presentar() {
            var self = this;
            sonar("aparece");
            var promesas = [];
            if (this.marcoVis) {
                this.marcoAnim = true;
                this.marco.setAlpha(0);
                promesas.push(this.anim.agregar(620, function (u) {
                    self.marco.setAlpha(Math.min(1, u * 1.6));
                    ponerEscala(self.marco, lerp(0.86, 1, rebote(u)));
                }).then(function () { self.marcoAnim = false; }));
            }
            this.muestras.forEach(function (m, i) {
                m.img.setVisible(true);
                if (m.bolsa) m.bolsa.setVisible(true);
                m.sombra.setVisible(true);
                m.visible = 0;
                promesas.push(esperar(self.anim, 220 + i * 170).then(function () {
                    return self.anim.agregar(520, function (u) { m.visible = rebote(u); });
                }));
            });
            this.extra.forEach(function (o) {
                if (!o.entra) return;
                promesas.push(self.anim.agregar(700, function (u) { ponerEscala(o, o.entraK * Math.max(0.01, rebote(u))); }).then(function () { o.entra = false; }));
            });
            return Promise.all(promesas).then(function () {
                self.muestras.forEach(function (m) { m.visible = 1; });
            });
        }

        // ============================================================== entrada

        bajo(x, y, radio) {
            var mejor = null;
            var base = radio || RADIO_TOQUE;
            this.muestras.forEach(function (m) {
                if (m.fuera || m.visible < 0.9 || m.dentro) return;
                var r = base * (m.k / MUESTRA_K);
                var d = Math.hypot(x - m.x, (y - m.y) * 1.05);
                if (d < r && (!mejor || d < mejor.d)) mejor = { m: m, d: d };
            });
            return mejor ? mejor.m : null;
        }

        alBajar(p) {
            if (this.pausado) return;
            var x = p.worldX, y = p.worldY;
            if (this.coco && this.coco.esperando) { this.golpeCocoToque(x, y); return; }
            if (!this.entradaOn) return;
            this.tQuieto = 0;
            if (this.modo === "almohada" || this.modo === "pescar") { this.tocarCaida(x, y); return; }
            if (this.modo === "pulir") { this.gesto = { x: x, y: y, pulir: true }; this.lijaA(x, y, true); return; }
            if (this.modo === "tobogan") {
                var ms = this.mision;
                if (ms && ms.piedra && this.tobogan && Math.hypot(x - ms.piedra.x, y - ms.piedra.y) < 140) this.gesto = { x: x, y: y, tobogan: true };
                return;
            }
            var m = this.bajo(x, y);
            this.gesto = { t0: performance.now(), x0: x, y0: y, x: x, y: y, recorrido: 0, inicio: m, ultEmite: 0 };
            if (m) {
                this.tocarSuave(m);
                if ((this.modo === "clasificar" || this.modo === "ordenar") && !m.dentro) {
                    m.arrastre = true;
                    m.dx = m.x - x;
                    m.dy = m.y - y;
                    sonar("agarrar");
                }
            }
        }

        alMover(p) {
            var g = this.gesto;
            if (!g || !this.entradaOn || this.pausado || !p.isDown) return;
            var x = p.worldX, y = p.worldY;
            var dx = x - g.x, dy = y - g.y;
            var paso = Math.hypot(dx, dy);
            if (paso < 1) return;
            g.x = x; g.y = y;
            this.tQuieto = 0;
            if (g.pulir) { this.pulirEn(x, y, paso, dx); return; }
            if (g.tobogan) { this.moverPorTobogan(x, y); return; }
            g.recorrido += paso;
            if (this.modo === "clasificar" || this.modo === "ordenar") {
                var a = g.inicio;
                if (!a || !a.arrastre) return;
                a.x = x + a.dx;
                a.y = y + a.dy;
                if (this.t - g.ultEmite > 160) {
                    g.ultEmite = this.t;
                    this.frotar(a, a.x, a.y, dx, dy, true, true);
                }
                if (this.contenedor) this.contenedor.cerca = Math.hypot(a.x - CONTENEDOR.x, a.y - CONTENEDOR.y) < CONTENEDOR.radio ? 1 : 0;
                return;
            }
            var m = this.bajo(x, y);
            if (m && g.recorrido > 12) this.frotar(m, x, y, dx, dy, true);
        }

        alSubir(p) {
            var g = this.gesto;
            this.gesto = null;
            if (!g) return;
            if (g.pulir) { this.lijaA(null, null, false); return; }
            if (g.tobogan) return;
            if (this.modo === "clasificar" || this.modo === "ordenar") { if (g.inicio && g.inicio.arrastre) this.soltarItem(g.inicio); return; }
            if (!this.entradaOn || this.pausado) return;
            var tipo = R().clasificarGesto({
                durMs: performance.now() - g.t0,
                distPx: Math.hypot(p.worldX - g.x0, p.worldY - g.y0),
                recorridoPx: g.recorrido
            }, jcfg());
            if (tipo !== "toque" || !g.inicio) return;
            this.elegirMuestra(g.inicio);
        }

        /** Al apoyar el dedo: el material responde a la presión (sin elegir todavía). */
        tocarSuave(m) {
            var t = m.mat.tacto;
            if (t === "hundir") m.hund = Math.max(m.hund, 0.45);
            else if (t === "comprimir") m.hund = Math.max(m.hund, 0.5);
            else if (t === "firme") m.temblor = Math.max(m.temblor, 0.15);
            else if (t === "resbalar") sonar("tac");
            if (m.oculta) m.temblor = Math.max(m.temblor, 0.3);
        }

        /** Explorar por frotado: cada material reacciona a su manera, y el jardín con él. real=false en la demo. */
        frotar(m, x, y, dx, dy, real, bajito) {
            var t = m.mat.tacto;
            var largo = Math.max(1, Math.hypot(dx, dy));
            var ux = dx / largo, uy = dy / largo;
            var k = m.k / MUESTRA_K;
            if (!m.tEmite || this.t - m.tEmite > 70) {
                m.tEmite = this.t;
                if (t === "hundir") {
                    m.hund = Math.min(1, m.hund + 0.4);
                    this.part.emitir(x, y - 10, { tipo: "mota", n: 2, vel: [30, 80], ang: [-Math.PI * 0.95, -Math.PI * 0.05], grav: -30, vida: [1100, 1700], escala: [0.35 * k, 0.7 * k], crece: 0.6, alfa: 0.95, flota: 30, roce: 0.97, prof: 42 });
                } else if (t === "firme") {
                    m.temblor = Math.max(m.temblor, 0.12);
                    this.part.emitir(x, y, { tipo: "polvo", n: 1, tinte: 0xadb5bd, vel: [20, 60], grav: 200, vida: [300, 500], escala: [0.15, 0.25] });
                } else if (t === "polvo") {
                    m.temblor = Math.min(1, m.temblor + 0.5);
                    this.part.emitir(x, y, { tipo: "polvo", n: 4, tintes: colores(m.mat.colores, [0xc08552, 0x8d5a2b, 0xe0b07a]), vel: [60, 200], ang: [Math.atan2(uy, ux) - 0.9, Math.atan2(uy, ux) + 0.9], grav: 420, vida: [500, 900], escala: [0.12, 0.3], roce: 0.96, prof: 42 });
                } else if (t === "peinar") {
                    m.peine.x = Math.max(-1, Math.min(1, m.peine.x + ux * 0.45));
                    m.peine.y = Math.max(-1, Math.min(1, m.peine.y + uy * 0.3));
                    m.rieMs = 900;
                    m.salto = Math.max(m.salto, 0.6);
                    sonar("roce");
                } else if (t === "resbalar") {
                    if (m.brilloU < 0 || m.brilloU > 0.7) { m.brilloU = 0; m.brilloDir = ux >= 0 ? 1 : -1; }
                    m.desliz = Math.min(1, m.desliz + 0.35);
                    m.deslizDir = ux >= 0 ? 1 : -1;
                    this.part.emitir(x, y - 20, { tipo: "chispa", n: 1, tinte: 0xffffff, vel: [40, 120], vida: [300, 500], escala: [0.2, 0.35], add: true, prof: 42 });
                } else if (t === "ondear") {
                    m.ondea = 1;
                    m.ondeaDir = ux >= 0 ? 1 : -1;
                    this.part.emitir(x, y - 20, { tipo: "chispa", n: 2, tintes: colores(m.mat.colores, [0xffc9de, 0xffffff]), vel: [30, 90], ang: [-Math.PI * 0.9, -Math.PI * 0.1], grav: -10, vida: [700, 1100], escala: [0.2, 0.35], add: true, flota: 25, prof: 42 });
                } else if (t === "comprimir") {
                    m.hund = Math.min(1, m.hund + 0.45);
                    this.part.emitir(x, y - 20, { tipo: "burbuja", n: 2, tinte: 0xffffff, vel: [40, 110], ang: [-Math.PI * 0.85, -Math.PI * 0.15], grav: -60, vida: [900, 1400], escala: [0.25 * k, 0.55 * k], alfa: 0.9, flota: 40, prof: 42 });
                }
                if (m.oculta) m.temblor = Math.max(m.temblor, 0.35);
            }
            if (!bajito || Math.random() < 0.5) sonar("material:" + (m.mat.sonidoFrote || ""));
            if (t === "peinar") sonar("material:jeje");
            this.onomatopeya(m);
            this.ambiente(AMBIENTE_TACTO[t] || "suave");
            if (real !== false) avisar("frote", { id: m.d.id, material: m.mat, oculta: m.oculta });
        }

        onomatopeya(m) {
            var txt = (this.ronda.onomatopeyas && this.ronda.onomatopeyas[m.d.id]) || m.mat.onomatopeya;
            if (!txt) return;
            var clave = m.d.uid || m.d.id;
            var ult = this.onoUltimo[clave] || -9999;
            if (this.t - ult < 1300) return;
            this.onoUltimo[clave] = this.t;
            this.textoFlotante(m.x + azarEn(-30, 30), m.y - 150 * (m.k / MUESTRA_K), txt, m.mat.colorOno || "#ffffff", m.k < 0.8 ? 36 : 46);
        }

        textoFlotante(x, y, txt, color, tam) {
            var tx = this.add.text(x, y, txt, {
                fontFamily: "Fredoka, 'Arial Rounded MT Bold', Arial, sans-serif",
                fontSize: (tam || 46) + "px",
                fontStyle: "bold",
                color: color || "#ffffff",
                stroke: "#3b2a6b",
                strokeThickness: 10
            }).setOrigin(0.5).setDepth(60).setAlpha(0);
            var giro = azarEn(-0.12, 0.12);
            this.anim.agregar(1100, function (u) {
                tx.setAlpha(u < 0.15 ? u / 0.15 : (u > 0.75 ? (1 - u) / 0.25 : 1));
                tx.setScale(lerp(0.5, 1.05, saleSuave(Math.min(1, u * 2.4))));
                tx.setRotation(giro);
                tx.y = y - u * 40;
            }).then(function () { tx.destroy(); });
        }

        // ============================================================== elegir y bolsas misteriosas

        elegirMuestra(m) {
            if (!this.entradaOn || !this.reto) return;
            if (this.modo === "parejas") { this.tocarCarta(m); return; }
            if (this.modo === "cruzar") { this.pisarPiedra(m); return; }
            sonar("elige");
            var res = R().elegir(this.reto, m.d.id);
            if (res.resultado === "nada") return;
            this.entradaOn = false;
            this.tQuieto = 0;
            avisar(res.resultado, { id: m.d.id, material: m.mat, oculta: m.oculta });
        }

        /** Abre la bolsa (y si `ms`, la vuelve a cerrar después: así el niño ve qué tocó). */
        revelar(id, ms) {
            var m = this.muestra(id);
            if (!m || !m.bolsa) return Promise.resolve();
            var self = this;
            sonar("aparece");
            var p = this.anim.agregar(500, function (u) { m.tapa = 1 - saleSuave(u); }).then(function () { m.oculta = false; });
            if (!ms) return p;
            return p.then(function () { return esperar(self.anim, ms); }).then(function () {
                m.oculta = true;
                return self.anim.agregar(450, function (u) { m.tapa = suave(u); });
            });
        }

        /** Error: la muestra enseña cómo es (la piedra no se hunde, la lija raspa…) y dice "no" con un vaivén. */
        reaccionError(id) {
            var m = this.muestra(id);
            if (!m) return Promise.resolve();
            var self = this;
            var t = m.mat.tacto;
            sonar("error");
            this.ambiente("error");
            var dedo = img(this, m.x + 40, m.y - 170, "halo", 0.32).setDepth(55).setTint(0xffffff).setAlpha(0);
            this.extra.push(dedo);
            return this.anim.agregar(1500, function (u) {
                var ciclo = (u * 3) % 1;
                var abajo = ciclo < 0.5 ? suave(ciclo * 2) : 1 - suave((ciclo - 0.5) * 2);
                dedo.setAlpha(u < 0.1 ? u * 10 : (u > 0.9 ? (1 - u) * 10 : 0.9));
                dedo.y = lerp(m.y - 170, m.y - 70, abajo);
                if (abajo > 0.9 && !m.presTick) {
                    m.presTick = true;
                    if (t === "hundir" || t === "comprimir") m.hund = 0.9;
                    else if (t === "firme" || t === "resbalar") { m.temblor = 0.25; sonar(t === "firme" ? "material:toc" : "tac"); }
                    else if (t === "polvo") self.frotar(m, m.x, m.y - 40, 10, 0, false);
                    else if (t === "peinar") self.frotar(m, m.x, m.y, 12, 0, false);
                }
                if (abajo < 0.5) m.presTick = false;
                m.giro = Math.sin(u * Math.PI * 6) * 0.08 * (1 - u);
            }).then(function () {
                m.giro = 0;
                dedo.destroy();
            });
        }

        /** Acierto al elegir: la muestra salta, gira y brilla; el jardín hace fiesta. */
        celebrarElegido(id) {
            var m = this.muestra(id);
            if (!m) return Promise.resolve();
            var self = this;
            sonar("acierto");
            this.ambiente("acierto");
            this.brilloAyuda = false;
            var y0 = m.y;
            this.part.emitir(m.x, m.y, { tipo: "chispa", n: 20, tintes: [0xffffff, 0xffe066, 0xfff3bf], vel: [140, 360], vida: [700, 1100], escala: [0.3, 0.7], giro: 5, add: true, roce: 0.95, prof: 45 });
            this.apartarOtras(m.d.id);
            return this.anim.agregar(1300, function (u) {
                m.y = y0 - Math.sin(u * Math.PI) * 120;
                m.giro = u * Math.PI * 2;
                m.extraK = 1 + Math.sin(u * Math.PI) * 0.3;
                m.glow = 1;
            }).then(function () {
                m.y = y0;
                m.giro = 0;
                m.extraK = 1;
                self.part.emitir(m.x, m.y, { tipo: "corazon", n: 6, tintes: [0xff8fab, 0xffc9de], vel: [60, 160], ang: [-Math.PI * 0.9, -Math.PI * 0.1], grav: -30, vida: [1000, 1500], escala: [0.35, 0.6], prof: 45 });
            });
        }

        reanudar() {
            this.tQuieto = 0;
            this.entradaOn = true;
        }

        ayudaVisual(on) { this.brilloAyuda = !!on; }

        /** Por inactividad: las piezas se mecen invitando a tocarlas. */
        invitar() {
            this.muestras.forEach(function (m, i) {
                if (m.dentro) return;
                setTimeout(function () { m.salto = 1; }, i * 160);
            });
            if (this.contenedor) this.contenedor.salto = 1;
        }

        apartarOtras(id) {
            var otras = this.muestras.filter(function (m) { return m.d.id !== id; });
            otras.forEach(function (m) { m.fuera = true; });
            return this.anim.agregar(500, function (u) {
                otras.forEach(function (m) { m.alfa = 1 - u * 0.88; });
            });
        }

        // ============================================================== clasificar (arrastrar)

        soltarItem(m) {
            if (this.modo === "ordenar") { this.soltarOrden(m); return; }
            m.arrastre = false;
            var self = this;
            if (this.contenedor) this.contenedor.cerca = 0;
            var dentro = Math.hypot(m.x - CONTENEDOR.x, m.y - CONTENEDOR.y) < CONTENEDOR.radio;
            if (!dentro || !this.entradaOn) { this.volverItem(m); return; }
            var res = R().dejar(this.reto, m.d.uid);
            if (res.resultado === "ok") {
                m.dentro = true;
                this.dentro.push(m);
                var n = this.dentro.length;
                var lugar = [0, -78, 78, -130, 130, -40, 40][(n - 1) % 7];
                var x0 = m.x, y0 = m.y;
                var xDest = CONTENEDOR.x + lugar, yArriba = CONTENEDOR.y - 150, yDentro = CONTENEDOR.y - 16 + (n % 2) * 6;
                m.volando = true;
                m.yCaja = yDentro;
                sonar("soltar");
                this.anim.agregar(320, function (u) {
                    m.x = lerp(x0, xDest, saleSuave(u));
                    m.y = lerp(y0, yArriba, saleSuave(u));
                    m.extraK = lerp(1, 0.78, u);
                }).then(function () {
                    m.volando = false;   // desde aquí queda detrás de la pared delantera
                    return self.anim.agregar(300, function (u) {
                        m.y = lerp(yArriba, yDentro, u * u);
                        m.giro = Math.sin(u * Math.PI) * 0.15;
                    });
                }).then(function () {
                    m.giro = 0;
                    self.part.emitir(xDest, CONTENEDOR.y - 20, { tipo: "polvo", n: 6, tintes: [0xe8c592, 0xf6dcb0], vel: [60, 160], ang: [-Math.PI * 0.9, -Math.PI * 0.1], grav: 300, vida: [400, 700], escala: [0.12, 0.24], prof: 42 });
                    if (self.contenedor) self.contenedor.salto = 1;
                    sonar("acierto");
                    self.ambiente("acierto");
                    self.part.emitir(CONTENEDOR.x, CONTENEDOR.y - 30, { tipo: "chispa", n: 12, tintes: [0xffffff, 0xffe066], vel: [100, 260], vida: [500, 900], escala: [0.25, 0.55], add: true, prof: 45 });
                    avisar("deja", { ok: true, id: m.d.id, material: m.mat, hechos: res.hechos, total: res.total });
                    if (res.completo) avisar("nivelCompleto");
                });
            } else {
                if (this.contenedor) this.contenedor.no = 1;
                sonar("error");
                this.ambiente("error");
                avisar("deja", { ok: false, id: m.d.id, material: m.mat });
                this.volverItem(m, true);
            }
        }

        volverItem(m, rebotar) {
            var x0 = m.x, y0 = m.y;
            this.anim.agregar(rebotar ? 620 : 380, function (u) {
                var v = saleSuave(u);
                m.x = lerp(x0, m.ox, v);
                m.y = lerp(y0, m.oy, v) - (rebotar ? Math.sin(u * Math.PI) * 70 : 0);
                m.giro = rebotar ? Math.sin(u * Math.PI * 4) * 0.2 * (1 - u) : 0;
            });
        }

        // ============================================================== parejas táctiles (regalos que se abren de dos en dos)

        crearParejas(nivel) {
            var self = this;
            this.abiertas = [];
            this.bloqueoParejas = false;
            (nivel.cartas || []).forEach(function (d, i) {
                var m = self.crearMuestra(d, 0.5);
                self.taparMuestra(m, i % 3);
                self.muestras.push(m);
            });
        }

        tocarCarta(m) {
            if (m.par || !m.oculta || this.bloqueoParejas || this.abiertas.indexOf(m) >= 0) return;
            var self = this;
            sonar("elige");
            this.abiertas.push(m);
            this.revelar(m.d.uid);
            if (this.abiertas.length < 2) return;
            this.bloqueoParejas = true;
            var a = this.abiertas[0], b = this.abiertas[1];
            esperar(this.anim, 750).then(function () {
                var res = R().compararPareja(self.reto, a.d.uid, b.d.uid);
                if (res.resultado === "ok") {
                    a.par = b.par = true;
                    a.glow = b.glow = 1;
                    a.salto = b.salto = 1;
                    sonar("acierto");
                    self.ambiente("acierto");
                    [a, b].forEach(function (m2) { self.part.emitir(m2.x, m2.y, { tipo: "chispa", n: 10, tintes: [0xffffff, 0xffe066], vel: [100, 240], vida: [500, 900], escala: [0.25, 0.5], add: true, prof: 45 }); });
                    self.abiertas = [];
                    self.bloqueoParejas = false;
                    avisar("pareja", { ok: true, id: a.d.id, material: a.mat, hechos: res.hechos, total: res.total });
                    if (res.completo) avisar("nivelCompleto");
                } else {
                    sonar("error");
                    self.ambiente("error");
                    a.temblor = b.temblor = 0.6;
                    avisar("pareja", { ok: false, a: a.mat, b: b.mat });
                    esperar(self.anim, 900).then(function () {
                        [a, b].forEach(function (m2) { m2.oculta = true; });
                        return self.anim.agregar(420, function (u) { a.tapa = b.tapa = suave(u); });
                    }).then(function () {
                        self.abiertas = [];
                        self.bloqueoParejas = false;
                    });
                }
            });
        }

        // ============================================================== ordenar: muy suave, blandito o duro

        crearOrdenar(nivel) {
            var self = this;
            this.ranuras = (nivel.ranuras || []).map(function (r, i) {
                var x = (nivel.ranurasX || [560, 800, 1040])[i], y = 612;
                var g = self.add.graphics().setDepth(7);
                var col = r.color || 0xffffff;
                g.fillStyle(0x000000, 0.12); g.fillRoundedRect(x - 104, y - 34, 208, 86, 30);
                g.fillStyle(col, 1); g.fillRoundedRect(x - 100, y - 40, 200, 80, 28);
                g.lineStyle(5, 0xffffff, 0.9); g.strokeRoundedRect(x - 100, y - 40, 200, 80, 28);
                g.lineStyle(3, 0xffffff, 0.6);
                for (var k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(x + k * 60, y - 34); g.lineTo(x + k * 60, y + 34); g.strokePath(); }
                var ic = img(self, x - 62, y - 62, r.icono, 1).setDepth(7.5);
                ponerEscala(ic, 0.3);
                var tx = self.add.text(x + 14, y - 64, r.texto, { fontFamily: "Fredoka, 'Arial Rounded MT Bold', Arial, sans-serif", fontSize: "26px", fontStyle: "bold", color: "#ffffff", stroke: "#5f3dc4", strokeThickness: 7 }).setOrigin(0.5).setDepth(7.6);
                self.extra.push(g, ic, tx);
                return { x: x, y: y, cat: r.cat, g: g, ocupada: false };
            });
            (nivel.items || []).forEach(function (d) {
                var m = self.crearMuestra(d, 0.55);
                m.ox = d.x; m.oy = d.y;
                self.muestras.push(m);
            });
        }

        soltarOrden(m) {
            m.arrastre = false;
            var self = this;
            var mejor = -1, dm = 140;
            this.ranuras.forEach(function (r, i) {
                var d = Math.hypot(m.x - r.x, m.y - (r.y - 20));
                if (d < dm && !r.ocupada) { dm = d; mejor = i; }
            });
            if (mejor < 0 || !this.entradaOn) { this.volverItem(m); return; }
            var res = R().colocar(this.reto, m.d.uid, mejor);
            if (res.resultado === "ok") {
                var r = this.ranuras[mejor];
                r.ocupada = true;
                m.dentro = true;
                var x0 = m.x, y0 = m.y;
                sonar("soltar");
                this.anim.agregar(320, function (u) { m.x = lerp(x0, r.x, saleSuave(u)); m.y = lerp(y0, r.y - 26, saleSuave(u)); }).then(function () {
                    m.yMesa = m.y;
                    m.salto = 1;
                    sonar("acierto");
                    self.ambiente("acierto");
                    self.part.emitir(r.x, r.y - 30, { tipo: "chispa", n: 10, tintes: [0xffffff, 0xffe066], vel: [100, 240], vida: [500, 900], escala: [0.25, 0.5], add: true, prof: 45 });
                    avisar("deja", { ok: true, id: m.d.id, material: m.mat, hechos: res.hechos, total: res.total });
                    if (res.completo) avisar("nivelCompleto");
                });
            } else {
                sonar("error");
                this.ambiente("error");
                avisar("deja", { ok: false, id: m.d.id, material: m.mat, ranura: this.ranuras[mejor].cat });
                this.volverItem(m, true);
            }
        }

        // ============================================================== cruzar el río: la rana salta solo a las piedras lisas

        crearCruzar(nivel) {
            var self = this;
            this.filaY = [584, 490, 398];
            (nivel.filas || []).forEach(function (fila, f) {
                fila.forEach(function (d) {
                    d.y = self.filaY[f];
                    var m = self.crearMuestra(d, 0.42);
                    m.flota = true;
                    self.muestras.push(m);
                });
            });
            var rn = img(this, W / 2, 668, this.textures.exists("ranita") ? "ranita" : "rana", 1).setOrigin(0.5, 0.92).setDepth(32);
            ponerEscala(rn, 0.55);
            rn.casa = { x: W / 2, y: 668 };
            this.extra.push(rn);
            this.ranitaC = rn;
        }

        saltoRana(x, y, ms) {
            var rn = this.ranitaC;
            var x0 = rn.x, y0 = rn.y;
            sonar("bote");
            return this.anim.agregar(ms || 460, function (u) {
                rn.x = lerp(x0, x, u);
                rn.y = lerp(y0, y, u) - Math.sin(u * Math.PI) * 90;
                ponerEscala(rn, 0.55 * (1 + Math.sin(u * Math.PI) * 0.15));
            });
        }

        pisarPiedra(m) {
            var self = this;
            if (this.saltando) return;
            var res = R().pisar(this.reto, m.d.uid);
            if (res.resultado === "otraFila") { m.salto = 1; return; }
            if (res.resultado === "ok") {
                this.saltando = true;
                m.glow = 0.6;
                this.saltoRana(m.x, m.y + 10).then(function () {
                    sonar("chapoteo");
                    self.ambiente("liso");
                    self.part.emitir(m.x, m.y + 30, { tipo: "gota", n: 8, tintes: [0xd0ebff, 0xffffff], vel: [60, 160], ang: [-Math.PI * 0.9, -Math.PI * 0.1], grav: 500, vida: [400, 700], escala: [0.2, 0.35], prof: 43 });
                    m.hund = 0.4;
                    avisar("salta", { ok: true, id: m.d.id, material: m.mat, hechos: res.hechos, total: res.total });
                    if (!res.completo) { self.saltando = false; return; }
                    return self.saltoRana(m.x, 330, 520).then(function () {
                        self.ambiente("acierto");
                        self.saltando = false;
                        avisar("nivelCompleto");
                    });
                });
            } else {
                // blandito: se hunde; rugoso: le pica las patitas; la rana no salta
                var t = m.mat.tacto;
                sonar("error");
                this.ambiente("error");
                if (t === "hundir" || t === "comprimir" || t === "peinar" || t === "ondear") {
                    m.hund = 1;
                    this.part.emitir(m.x, m.y + 20, { tipo: "gota", n: 6, tintes: [0xd0ebff, 0xffffff], vel: [40, 140], ang: [-Math.PI * 0.9, -Math.PI * 0.1], grav: 500, vida: [400, 700], escala: [0.2, 0.3], prof: 43 });
                } else {
                    m.temblor = 0.8;
                }
                var rn = this.ranitaC;
                var y0 = rn.y;
                this.anim.agregar(500, function (u) { rn.y = y0 - Math.abs(Math.sin(u * Math.PI * 3)) * 14 * (1 - u); rn.setRotation(Math.sin(u * Math.PI * 6) * 0.15 * (1 - u)); });
                avisar("salta", { ok: false, id: m.d.id, material: m.mat });
            }
        }

        /** Agua del río en primer plano (cruzar y pescar). */
        pintarAgua(t) {
            var g = this.aguaG;
            g.clear();
            if (!this.aguaOn) return;
            // un solo río: en "pescar" el agua sube hasta unirse con el río del fondo; en "cruzar" la orilla de enfrente
            // tapa el río del fondo y queda un único río entre el muelle y esa orilla
            var arriba = 362;
            if (this.modo === "cruzar") {
                g.fillStyle(0x82c91e, 1); g.fillRect(0, 226, W, 120);
                g.fillStyle(0x94d82d, 1); g.fillRect(0, 226, W, 60);
                g.fillStyle(0xffe8a3, 1); g.fillRect(0, 340, W, 22);
                g.fillStyle(0xffffff, 0.9);
                for (var f = 0; f < 26; f++) g.fillCircle((f * 137) % W, 250 + (f * 53) % 80, 4);
            } else {
                arriba = 236;
            }
            g.fillStyle(0x3d9be9, 1); g.fillRect(0, arriba, W, 660 - arriba);
            g.fillStyle(0x4dabf7, 1); g.fillRect(0, arriba, W, Math.max(60, 480 - arriba));
            g.fillStyle(0x1c7ed6, 0.5); g.fillRect(0, 560, W, 100);
            g.lineStyle(4, 0xe7f5ff, 0.6);
            var alto = 640 - arriba - 20;
            for (var i = 0; i < 40; i++) {
                var y = arriba + 18 + (i * 47) % alto;
                var x = ((i * 233 + t * (0.04 + (i % 3) * 0.015)) % (W + 160)) - 80;
                g.beginPath(); g.moveTo(x, y); g.lineTo(x + 30, y - 5); g.lineTo(x + 60, y); g.strokePath();
            }
        }

        // ============================================================== almohada (atrapar copos que caen)

        crearAlmohada(nivel) {
            var flota = !!nivel.flota;
            var alm = img(this, flota ? 1170 : W / 2, flota ? 612 : 668, nivel.receptor || "almohada", 1).setDepth(9);
            alm.entra = true;
            alm.entraK = 0.72;
            alm.k = 0.72;
            alm.kVis = 0.72;
            alm.puff = 0;
            ponerEscala(alm, 0.01);
            this.extra.push(alm);
            this.almohada = alm;
            this.mision = { tipo: "almohada", flota: flota, caidas: [], tCaida: 600, hechos: 0, total: nivel.total, objetivo: nivel.objetivo, distractores: nivel.distractores, prob: nivel.probObjetivo, terminado: false };
            if (flota) { alm.entraK = 0.75; alm.k = 0.75; alm.kVis = 0.75; alm.fijo = true; }
        }

        lanzarCaida(forzarObjetivo) {
            var ms = this.mision;
            var objetivo = !!forzarObjetivo || Math.random() < ms.prob;
            var id = objetivo ? (ms.objetivo instanceof Array ? ms.objetivo[0] : ms.objetivo) : ms.distractores[Math.floor(Math.random() * ms.distractores.length)];
            var x = azarEn(470, 1130);
            if (ms.flota) {
                var objs = ms.objetivo instanceof Array ? ms.objetivo : [ms.objetivo];
                if (objetivo) id = objs[Math.floor(Math.random() * objs.length)];
                x = visibleMundo().x0 - 90;
            }
            var c = img(this, x, -70, id, 1).setDepth(30);
            if (ms.flota) { c.y = azarEn(450, 560); c.y0 = c.y; c.vx = objetivo ? azarEn(48, 66) : azarEn(56, 80); }
            c.kk = objetivo ? 0.5 : 0.42;
            ponerEscala(c, c.kk);
            c.id = id;
            c.objetivo = objetivo;
            c.mat = mats()[id] || {};
            c.vy = objetivo ? azarEn(58, 78) : azarEn(95, 125);
            c.fase = Math.random() * 6;
            c.x0 = x;
            c.estado = "cae";
            c.halo = img(this, x, -70, "halo", 0.7).setDepth(29).setTint(0xffe066).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
            ms.caidas.push(c);
            return c;
        }

        tocarCaida(x, y) {
            var ms = this.mision;
            if (!ms || ms.terminado) return;
            var mejor = null, dm = 110;
            ms.caidas.forEach(function (c) {
                if (c.estado !== "cae") return;
                var d = Math.hypot(x - c.x, y - c.y);
                if (d < dm) { dm = d; mejor = c; }
            });
            if (!mejor) return;
            var self = this;
            var c = mejor;
            if (c.objetivo) {
                c.estado = "vuela";
                sonar("material:" + (c.mat.sonidoFrote || "fluff"));
                this.ambiente(AMBIENTE_TACTO[c.mat.tacto] || "suave");
                this.textoFlotante(c.x, c.y - 70, c.mat.onomatopeya || "¡Fluff!", "#ffffff", 38);
                var x0 = c.x, y0 = c.y;
                var alm = this.almohada;
                this.anim.agregar(520, function (u) {
                    var v = suave(u);
                    c.x = lerp(x0, alm.x, v);
                    c.y = lerp(y0, alm.y - 30, v) - Math.sin(u * Math.PI) * 80;
                    ponerEscala(c, lerp(c.kk, 0.25, u));
                }).then(function () {
                    c.estado = "fuera";
                    if (c.halo) c.halo.destroy();
                    c.destroy();
                    ms.hechos++;
                    if (!alm.fijo) alm.k = lerp(0.72, 1.15, ms.hechos / ms.total);
                    else self.part.emitir(alm.x, alm.y - 50, { tipo: "gota", n: 8, tintes: [0xd0ebff, 0xffffff], vel: [60, 160], ang: [-Math.PI * 0.9, -Math.PI * 0.1], grav: 500, vida: [400, 700], escala: [0.2, 0.35], prof: 43 });
                    alm.puff = 1;
                    self.part.emitir(alm.x, alm.y - 40, { tipo: "mota", n: 6, vel: [60, 160], ang: [-Math.PI, 0], grav: -20, vida: [900, 1300], escala: [0.4, 0.8], crece: 0.5, alfa: 0.95, prof: 43 });
                    sonar("acierto");
                    avisar("atrapa", { ok: true, hechos: ms.hechos, total: ms.total });
                    if (ms.hechos >= ms.total && !ms.terminado) {
                        ms.terminado = true;
                        ms.caidas.forEach(function (o) { if (o.estado === "cae") o.estado = "se-va"; });
                        avisar("nivelCompleto");
                    }
                });
            } else if (ms.flota) {
                // lo que no es liso se hunde un poquito, salpica y sigue flotando
                if (c.rechazo > 0.2) return;
                c.rechazo = 1;
                this.part.emitir(c.x, c.y + 20, { tipo: "gota", n: 8, tintes: [0xd0ebff, 0xffffff], vel: [60, 180], ang: [-Math.PI * 0.9, -Math.PI * 0.1], grav: 500, vida: [400, 700], escala: [0.2, 0.35], prof: 43 });
                sonar("material:" + (c.mat.sonidoFrote || "toc"));
                this.ambiente(AMBIENTE_TACTO[c.mat.tacto] || "duro");
                this.textoFlotante(c.x, c.y - 60, c.mat.onomatopeya || "¡Plop!", c.mat.colorOno || "#dee2e6", 36);
                avisar("atrapa", { ok: false, id: c.id, material: c.mat });
            } else {
                c.estado = "rebota";
                c.vy = -260;
                c.vx = (c.x < W / 2 ? -1 : 1) * 220;
                sonar("material:" + (c.mat.sonidoFrote || "toc"));
                this.ambiente(AMBIENTE_TACTO[c.mat.tacto] || "duro");
                this.textoFlotante(c.x, c.y - 60, c.mat.onomatopeya || "¡Toc!", c.mat.colorOno || "#dee2e6", 36);
                avisar("atrapa", { ok: false, id: c.id, material: c.mat });
            }
        }

        actualizarAlmohada(dt, t) {
            var ms = this.mision;
            var s = dt / 1000;
            var alm = this.almohada;
            if (alm && !alm.entra) {
                alm.puff = Math.max(0, alm.puff - s * 2);
                alm.kVis = lerp(alm.kVis, alm.k, Math.min(1, s * 5));
                ponerEscala(alm, alm.kVis * (1 + alm.puff * 0.08 + Math.sin(t / 600) * 0.01));
            }
            if (this.entradaOn && !ms.terminado) {
                ms.tCaida -= dt;
                var cayendo = ms.caidas.filter(function (c) { return c.estado === "cae"; });
                var hayObjetivo = cayendo.some(function (c) { return c.objetivo; });
                if (ms.tCaida <= 0 && cayendo.length < 5) {
                    ms.tCaida = azarEn(950, 1400);
                    this.lanzarCaida(!hayObjetivo); // nunca falta un copo para atrapar
                }
            }
            var guia = null;
            ms.caidas.forEach(function (c) {
                if (ms.flota && (c.estado === "cae" || c.estado === "se-va")) {
                    c.rechazo = Math.max(0, (c.rechazo || 0) - s * 1.2);
                    c.x += c.vx * s * (c.estado === "se-va" ? 3 : 1);
                    c.y = c.y0 + Math.sin(t / 500 + c.fase) * 6 + c.rechazo * 26;
                    c.setRotation(Math.sin(t / 700 + c.fase) * 0.12);
                    if (c.x > W + 120) c.estado = "fuera-caido";
                    if (c.objetivo && c.estado === "cae" && c.x > 200 && (!guia || c.x > guia.x)) guia = c;
                } else if (c.estado === "cae" || c.estado === "se-va") {
                    c.y += c.vy * s * (c.estado === "se-va" ? 3 : 1);
                    c.x = c.x0 + (c.objetivo ? Math.sin(t / 700 + c.fase) * 40 : 0);
                    c.setRotation(c.objetivo ? Math.sin(t / 500 + c.fase) * 0.2 : c.rotation + s * 0.8);
                    if (c.y > H + 90) c.estado = "fuera-caido";
                    if (c.objetivo && c.estado === "cae" && c.y > 100 && (!guia || c.y > guia.y)) guia = c;
                } else if (c.estado === "rebota") {
                    c.vy += 900 * s;
                    c.x += c.vx * s;
                    c.y += c.vy * s;
                    c.setRotation(c.rotation + s * 8);
                    if (c.y > H + 90) c.estado = "fuera-caido";
                }
                if (c.halo && c.halo.scene) { c.halo.setPosition(c.x, c.y); c.halo.setAlpha(0); }
            });
            if (guia && this.brilloAyuda && guia.halo && guia.halo.scene) guia.halo.setAlpha(0.55 + Math.sin(t / 200) * 0.3);
            ms.caidas = ms.caidas.filter(function (c) {
                if (c.estado === "fuera-caido") { if (c.halo && c.halo.scene) c.halo.destroy(); c.destroy(); return false; }
                return c.estado !== "fuera";
            });
        }

        /** Fin del nivel de la almohada: la nube feliz crece y abraza la pantalla. */
        async celebrarNube() {
            var self = this;
            var alm = this.almohada;
            sonar("nube");
            var nube = img(this, W / 2, 285, "nubeFeliz", 1).setDepth(50).setAlpha(0);
            ponerEscala(nube, 0.3);
            this.extra.push(nube);
            await this.anim.agregar(900, function (u) {
                nube.setAlpha(Math.min(1, u * 2));
                ponerEscala(nube, lerp(0.3, 0.78, rebote(u)));
                if (Math.random() < 0.5) self.part.emitir(W / 2 + azarEn(-200, 200), 285 + azarEn(-100, 100), { tipo: "mota", n: 1, vel: [60, 180], vida: [900, 1400], escala: [0.5, 1], crece: 0.8, alfa: 0.95, prof: 49 });
            });
            var vis = visibleMundo();
            var puntos = [];
            var nx = 9, ny = 5;
            for (var i = 0; i <= nx; i++) {
                var x = lerp(vis.x0, vis.x1, i / nx);
                puntos.push([x, vis.y0 - 10, 0, -1]);
                puntos.push([x, vis.y1 + 20, 0, 1]);
            }
            for (var j = 1; j < ny; j++) {
                var y = lerp(vis.y0, vis.y1, j / ny);
                puntos.push([vis.x0 - 10, y, -1, 0]);
                puntos.push([vis.x1 + 10, y, 1, 0]);
            }
            var nubes = puntos.map(function (p) {
                var n = img(self, p[0] + p[2] * 260, p[1] + p[3] * 260, "mota", azarEn(3.4, 4.6)).setDepth(48).setAlpha(0.96);
                n.dest = { x: p[0], y: p[1] };
                n.ori = { x: n.x, y: n.y };
                n.fase = Math.random() * 6;
                self.extra.push(n);
                self.bordeNubes.push(n);
                return n;
            });
            this.ambiente("fiesta");
            await this.anim.agregar(1100, function (u) {
                var v = saleSuave(u);
                nubes.forEach(function (n) { n.x = lerp(n.ori.x, n.dest.x, v); n.y = lerp(n.ori.y, n.dest.y, v); });
                ponerEscala(nube, 0.78 + 0.08 * v + Math.sin(u * 9) * 0.03);
            });
            if (alm) alm.k = 1.2;
            this.part.emitir(W / 2, 640, { tipo: "corazon", n: 12, tintes: [0xff8fab, 0xffc9de, 0xf06595], vel: [80, 220], ang: [-Math.PI * 0.95, -Math.PI * 0.05], grav: -40, vida: [1200, 1800], escala: [0.45, 0.8], prof: 53 });
            await esperar(this.anim, 500);
        }

        // ============================================================== pulir (frotar con la lija)

        crearPulir(nivel) {
            var CX = W / 2, CY = 520, K = 1.5;
            var jg = nivel.juguete || "madera";
            var rug = img(this, CX, CY, jg, 1).setDepth(8);
            var pul = img(this, CX, CY, jg === "madera" ? "maderaPulida" : jg + "Pulido", 1).setDepth(9).setAlpha(0);
            rug.entra = true; rug.entraK = K;
            ponerEscala(rug, 0.01);
            ponerEscala(pul, K);
            var g = this.add.graphics().setDepth(10);
            var lija = img(this, 1170, 600, "lija", 1).setDepth(35);
            lija.reposo = { x: 1170, y: 600 };
            lija.entra = true; lija.entraK = 0.55;
            ponerEscala(lija, 0.01);
            this.extra.push(rug, pul, g, lija);
            var manchas = (nivel.manchas || []).map(function (p) {
                return { x: CX + p[0] * K, y: CY + p[1] * K, aspereza: 1, hecha: false, r: 50, fase: Math.random() * 6 };
            });
            this.mision = { tipo: "pulir", rug: rug, pul: pul, g: g, lija: lija, manchas: manchas, hechos: 0, total: manchas.length, terminado: false, k: K };
        }

        lijaA(x, y, on) {
            var ms = this.mision;
            if (!ms || ms.tipo !== "pulir") return;
            if (on) { ms.lija.objetivo = { x: x, y: y - 6 }; sonar("agarrar"); }
            else ms.lija.objetivo = null;
        }

        pulirEn(x, y, paso, dx, demo) {
            var ms = this.mision;
            if (!ms || ms.tipo !== "pulir" || ms.terminado) return;
            ms.lija.objetivo = { x: x, y: y - 6 };
            ms.lija.mueve = Math.min(1, (ms.lija.mueve || 0) + paso / 40);
            ms.lija.dir = dx >= 0 ? 1 : -1;
            var self = this;
            var tocando = false;
            ms.manchas.forEach(function (m, i) {
                if (m.hecha || Math.hypot(x - m.x, y - m.y) > m.r + 34) return;
                tocando = true;
                if (demo) return;
                m.aspereza = Math.max(0, m.aspereza - paso * num(jcfg().pulirPorPx, 0.0042));
                if (m.aspereza > 0) return;
                m.hecha = true;
                ms.hechos++;
                sonar("brillo");
                self.part.emitir(m.x, m.y, { tipo: "chispa", n: 10, tintes: [0xffffff, 0xffe066, 0xfff3bf], vel: [80, 220], vida: [500, 900], escala: [0.25, 0.55], giro: 5, add: true, prof: 45 });
                self.textoFlotante(m.x, m.y - 60, "¡Suavecito!", "#fff3bf", 34);
                ms.pul.setAlpha(ms.hechos / ms.total);
                avisar("pule", { hechos: ms.hechos, total: ms.total, indice: i });
                if (ms.hechos >= ms.total) {
                    ms.terminado = true;
                    avisar("nivelCompleto");
                }
            });
            if (!tocando && !demo) return;
            sonar("material:rasp");
            this.ambiente("aspero");
            if (!ms.tPolvo || this.t - ms.tPolvo > 60) {
                ms.tPolvo = this.t;
                this.part.emitir(x, y + 20, { tipo: "polvo", n: 3, tintes: [0xc08552, 0xe0b07a, 0x8d5a2b], vel: [60, 200], ang: [Math.PI * 0.1, Math.PI * 0.9], grav: 500, vida: [500, 800], escala: [0.12, 0.28], prof: 42 });
            }
            if (!ms.tOno || this.t - ms.tOno > 1400) {
                ms.tOno = this.t;
                this.textoFlotante(x, y - 90, (this.ronda.onomatopeyas && this.ronda.onomatopeyas.lija) || "¡Rasc-rasc!", "#ffc078", 38);
            }
        }

        actualizarPulir(dt, t) {
            var ms = this.mision;
            var s = dt / 1000;
            var lija = ms.lija;
            if (!lija.entra) {
                var obj = lija.objetivo || lija.reposo;
                var vel = lija.objetivo ? 18 : 6;
                lija.x += (obj.x - lija.x) * Math.min(1, s * vel);
                lija.y += (obj.y - lija.y) * Math.min(1, s * vel);
                lija.mueve = Math.max(0, (lija.mueve || 0) - s * 3);
                lija.setRotation(-0.25 + Math.sin(t / 50) * 0.12 * lija.mueve * (lija.dir || 1));
                ponerEscala(lija, lija.objetivo ? 0.62 : 0.55 + Math.sin(t / 500) * 0.02);
            }
            var g = ms.g;
            g.clear();
            var self = this;
            ms.manchas.forEach(function (m) {
                if (m.aspereza <= 0) return;
                var a = m.aspereza;
                var late = self.brilloAyuda ? 1 + Math.sin(t / 180 + m.fase) * 0.15 : 1 + Math.sin(t / 600 + m.fase) * 0.05;
                g.fillStyle(0x5a3f22, 0.3 * a);
                g.fillCircle(m.x, m.y, m.r * late * (0.5 + a * 0.5));
                g.lineStyle(4, 0x4a2f15, 0.9 * a);
                for (var k = 0; k < 7; k++) {
                    var ang = m.fase + k * 0.9;
                    var rr = (k % 3) * 12 + 8;
                    var x1 = m.x + Math.cos(ang) * rr, y1 = m.y + Math.sin(ang) * rr * 0.7;
                    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 + 16 * a, y1 - 6 * a); g.strokePath();
                }
                if (self.brilloAyuda) {
                    g.lineStyle(4, 0xffe066, 0.6 + Math.sin(t / 180) * 0.3);
                    g.strokeCircle(m.x, m.y, m.r * late + 10);
                }
            });
        }

        /** Fin del nivel de pulir: brillo que recorre el juguete y chispas de luz. */
        async celebrarPulido() {
            var ms = this.mision;
            var self = this;
            if (!ms || ms.tipo !== "pulir") return;
            ms.pul.setAlpha(1);
            ms.rug.setVisible(false);
            ms.lija.objetivo = null;
            var brillo = img(this, W / 2 - 200, 520, "brillo", 1.4).setDepth(23).setBlendMode(Phaser.BlendModes.ADD).setRotation(0.4).setAlpha(0);
            this.extra.push(brillo);
            this.ambiente("fiesta");
            sonar("victoria");
            await this.anim.agregar(1300, function (u) {
                brillo.x = lerp(W / 2 - 240, W / 2 + 240, u);
                brillo.setAlpha(Math.sin(u * Math.PI) * 0.9);
                ponerEscala(ms.pul, ms.k * (1 + Math.sin(u * Math.PI) * 0.08));
                if (Math.random() < 0.35) {
                    sonar("brillo");
                    self.part.emitir(W / 2 + azarEn(-200, 200), 520 + azarEn(-110, 90), { tipo: "chispa", n: 2, tintes: [0xffffff, 0xfff3bf, 0xffd43b], vel: [40, 160], vida: [500, 900], escala: [0.25, 0.6], giro: 4, add: true, prof: 45 });
                }
            });
            this.part.emitir(W / 2, 520, { tipo: "chispa", n: 26, tintes: [0xffffff, 0xffe066, 0xfff3bf], vel: [140, 380], vida: [700, 1200], escala: [0.3, 0.8], giro: 5, add: true, roce: 0.95, prof: 45 });
            await esperar(this.anim, 600);
        }

        // ============================================================== tobogán de agua y coco

        crearToboganBase(nivel) {
            var p0 = { x: 1180, y: 330 };
            var piedra = img(this, p0.x, p0.y - 26, nivel.piedra || "piedraLisa", 1).setDepth(36);
            piedra.entra = true; piedra.entraK = 0.55;
            ponerEscala(piedra, 0.01);
            var anillo = this.add.graphics().setDepth(35);
            this.extra.push(piedra, anillo);
            this.mision = { tipo: "tobogan", p0: p0, piedra: piedra, anillo: anillo, u: 0, llego: false };
        }

        /**
         * Recorrido del tobogán: siempre baja desde lo alto hasta las manos de Zoe, pero cada partida tiene otra forma:
         * de 2 a 4 curvas en zigzag, lado de arranque, ancho y altura de cada curva al azar.
         */
        trazadoTobogan(p0, p3) {
            // cuántas curvas caben sin que los tramos se toquen (el tobogán mide ~58 de ancho): al menos 85 de bajada por tramo
            var caben = Math.max(1, Math.floor((p3.y - p0.y) / 85) - 1);
            var n = Math.min(caben, 2 + Math.floor(Math.random() * 3));
            var izq = Math.max(380, p3.x + 140), der = 1300;
            var lado = Math.random() < 0.5;
            var pts = [p0];
            for (var i = 1; i <= n; i++) {
                var v = i / (n + 1);
                var y = lerp(p0.y, p3.y, v) + azarEn(-8, 8);
                var x = lado ? azarEn(der - 140, der) : azarEn(izq, izq + 180);
                pts.push({ x: x, y: y });
                lado = !lado;
            }
            pts.push(p3);
            return pts;
        }

        /** Dibuja el tobogán desde lo alto de la mesa hasta las manos de Zoe (destino, en el mundo). */
        prepararTobogan(destino) {
            var ms = this.mision;
            if (!ms || ms.tipo !== "tobogan") return Promise.resolve();
            var self = this;
            var p0 = ms.p0;
            var p3 = { x: destino.x, y: destino.y - 20 };
            var curva = new Phaser.Curves.Spline(this.trazadoTobogan(p0, p3).map(function (p) { return new Phaser.Math.Vector2(p.x, p.y); }));
            var g = this.add.graphics().setDepth(30);
            // puntos a igual distancia: así "u" avanza parejo por todo el tobogán aunque tenga curvas
            this.tobogan = { g: g, curva: curva, puntos: curva.getSpacedPoints(160), alfa: 0, flujo: 0, destino: p3 };
            sonar("aparece");
            return this.anim.agregar(600, function (u) { self.tobogan.alfa = u; }).then(function () { self.colocarPiedra(); });
        }

        moverPorTobogan(x, y) {
            var tb = this.tobogan, ms = this.mision;
            if (!tb || !ms || ms.llego) return;
            var pts = tb.puntos;
            var mejor = ms.u, dm = 1e9;
            for (var i = 0; i < pts.length; i++) {
                var u = i / (pts.length - 1);
                if (u < ms.u - 0.05 || u > ms.u + 0.14) continue;
                var d = Math.hypot(x - pts[i].x, y - pts[i].y);
                if (d < dm) { dm = d; mejor = u; }
            }
            if (dm > 170 || mejor <= ms.u) return;
            var avance = mejor - ms.u;
            ms.u = mejor;
            this.colocarPiedra();
            if (Math.random() < 0.6) this.part.emitir(ms.piedra.x, ms.piedra.y + 16, { tipo: "gota", n: 2, tintes: [0xa5d8ff, 0xd0ebff, 0x74c0fc], vel: [80, 220], ang: [-Math.PI * 0.95, -Math.PI * 0.05], grav: 700, vida: [400, 700], escala: [0.22, 0.4], prof: 44 });
            ms.piedra.setRotation(ms.piedra.rotation - avance * 30);
            sonar("material:fiu");
            this.ambiente("liso");
            avisar("desliza", { u: ms.u });
            if (ms.u >= 0.94) this.llegarAZoe();
        }

        colocarPiedra() {
            var ms = this.mision, tb = this.tobogan;
            if (!ms || !tb) return;
            var pt = tb.curva.getPointAt(Math.min(1, ms.u));
            ms.piedra.x = pt.x;
            ms.piedra.y = pt.y - 26;
        }

        async llegarAZoe() {
            var ms = this.mision;
            if (!ms || ms.llego) return;
            ms.llego = true;
            this.gesto = null;
            this.entradaOn = false;
            var self = this;
            var u0 = ms.u;
            sonar("agua");
            await this.anim.agregar(500, function (u) { ms.u = lerp(u0, 1, u); self.colocarPiedra(); ms.piedra.setRotation(ms.piedra.rotation - 0.2); });
            var p3 = this.tobogan.destino;
            sonar("chapoteo");
            this.part.emitir(p3.x, p3.y, { tipo: "gota", n: 16, tintes: [0xa5d8ff, 0xd0ebff, 0xffffff], vel: [120, 320], ang: [-Math.PI * 0.95, -Math.PI * 0.05], grav: 800, vida: [500, 900], escala: [0.3, 0.55], prof: 44 });
            this.ambiente("acierto");
            this.piedraEnMano = { img: ms.piedra };
            ms.anillo.clear();
            avisar("llega");
            this.anim.agregar(500, function (u) { if (self.tobogan) self.tobogan.alfa = 1 - u; });
        }

        /** La piedra baja sola (ayuda por inactividad o pruebas). */
        empujarPiedra() {
            var ms = this.mision;
            if (!ms || ms.tipo !== "tobogan" || ms.llego || !this.tobogan) return;
            var self = this;
            var u0 = ms.u;
            this.anim.agregar(900, function (u) {
                ms.u = lerp(u0, 0.95, u);
                self.colocarPiedra();
                ms.piedra.setRotation(ms.piedra.rotation - 0.15);
            }).then(function () { self.llegarAZoe(); });
        }

        pintarTobogan(dt) {
            var tb = this.tobogan;
            var g = tb.g;
            tb.flujo += dt * 0.25;
            g.clear();
            if (tb.alfa <= 0.01) return;
            var pts = tb.puntos;
            var a = tb.alfa;
            for (var i = 8; i < pts.length - 6; i += 22) {
                g.lineStyle(14, 0xf08c00, a);
                g.beginPath(); g.moveTo(pts[i].x, pts[i].y + 18); g.lineTo(pts[i].x, Math.min(870, pts[i].y + 260)); g.strokePath();
            }
            var trazo = function (ancho, color, alfa) {
                g.lineStyle(ancho, color, alfa);
                g.beginPath();
                g.moveTo(pts[0].x, pts[0].y);
                for (var k = 1; k < pts.length; k++) g.lineTo(pts[k].x, pts[k].y);
                g.strokePath();
            };
            trazo(58, 0xe8590c, a);
            trazo(44, 0xff922b, a);
            trazo(26, 0x74c0fc, a * 0.95);
            trazo(12, 0xd0ebff, a * 0.8);
            var total = pts.length;
            for (var j = 0; j < 10; j++) {
                var u = ((tb.flujo / 100 + j / 10) % 1);
                var idx = Math.floor(u * (total - 2));
                var p = pts[idx], q = pts[idx + 1];
                g.lineStyle(5, 0xffffff, a * 0.9);
                g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(lerp(p.x, q.x, 3), lerp(p.y, q.y, 3)); g.strokePath();
            }
            // flechitas: muestran hacia dónde arrastrar la piedra
            var ms = this.mision;
            if (ms && ms.tipo === "tobogan" && !ms.llego && this.entradaOn) {
                for (var f = 0; f < 3; f++) {
                    var uu = Math.min(0.98, ms.u + 0.08 + ((this.t / 900 + f / 3) % 1) * 0.3);
                    var c0 = tb.curva.getPointAt(uu), c1 = tb.curva.getPointAt(Math.min(1, uu + 0.02));
                    var ang = Math.atan2(c1.y - c0.y, c1.x - c0.x);
                    var yy = c0.y - 46;
                    g.fillStyle(0xffe066, a * (this.brilloAyuda ? 1 : 0.7));
                    g.fillTriangle(c0.x + Math.cos(ang) * 18, yy + Math.sin(ang) * 18, c0.x + Math.cos(ang + 2.4) * 16, yy + Math.sin(ang + 2.4) * 16, c0.x + Math.cos(ang - 2.4) * 16, yy + Math.sin(ang - 2.4) * 16);
                }
                ms.anillo.clear();
                ms.anillo.lineStyle(6, 0xffe066, 0.8);
                ms.anillo.strokeCircle(ms.piedra.x, ms.piedra.y, 70 + Math.sin(this.t / 180) * 8);
            }
        }

        /**
         * Partir el coco con golpecitos de la piedra lisa. o: { punto (mundo), interactivo, golpes, ayudaMs }.
         * Interactivo (4 años): cada toque sobre el coco es un golpe; si no, la piedra golpea sola (Zoe lo hace).
         */
        partirCoco(o) {
            var self = this;
            var golpes = Math.max(1, num(o.golpes, 3));
            var pt = o.punto || { x: 360, y: 620 };
            var fruto = o.fruto || "coco";
            var coco = img(this, pt.x, pt.y, fruto, 1).setDepth(46);
            var grietas = this.add.graphics().setDepth(46.5);
            this.extra.push(grietas);
            ponerEscala(coco, 0.2);
            var anillo = this.add.graphics().setDepth(45);
            this.extra.push(coco, anillo);
            var piedra = this.piedraEnMano ? this.piedraEnMano.img : null;
            if (!piedra) {
                piedra = img(this, pt.x + 120, pt.y - 130, "piedraLisa", 1);
                ponerEscala(piedra, 0.55);
                this.extra.push(piedra);
            }
            piedra.setDepth(47);
            var reposo = { x: pt.x + 120, y: pt.y - 130 };
            this.coco = { fruto: fruto, grietas: grietas, img: coco, anillo: anillo, golpes: 0, total: golpes, esperando: false, interactivo: !!o.interactivo, golpeando: false, pt: pt, reposo: reposo, quieto: 0, ayudaMs: num(o.ayudaMs, 6000), piedra: piedra };
            var c = this.coco;
            var x0 = piedra.x, y0 = piedra.y, r0 = piedra.rotation;
            return this.anim.agregar(600, function (u) {
                ponerEscala(coco, lerp(0.2, 0.95, rebote(u)));
                piedra.x = lerp(x0, reposo.x, suave(u));
                piedra.y = lerp(y0, reposo.y, suave(u));
                piedra.setRotation(lerp(r0, 0, u));
            }).then(function () {
                return new Promise(function (resolve) {
                    c.resolver = resolve;
                    c.esperando = true;
                    if (!c.interactivo) {
                        var auto = function () {
                            if (!self.coco || self.coco !== c || c.golpes >= c.total) return;
                            self.golpearCoco();
                            setTimeout(auto, 820);
                        };
                        setTimeout(auto, 500);
                    }
                });
            });
        }

        /** Grietas que crecen con cada golpe (para frutos sin dibujos de grieta propios). */
        dibujarGrietas(c) {
            var g = c.grietas;
            var k = c.img.scaleX * D().res(c.fruto);
            var x0 = c.pt.x - 6, y0 = c.pt.y - 46 * k;
            g.clear();
            g.lineStyle(5, 0xfff3d6, 1);
            var pts = [[0, 0], [-18, 26], [-6, 48], [-26, 76], [-8, 100], [-20, 126]];
            var n = Math.min(pts.length, 2 + c.golpes * 2);
            g.beginPath();
            g.moveTo(x0 + pts[0][0] * k, y0 + pts[0][1] * k);
            for (var i = 1; i < n; i++) g.lineTo(x0 + pts[i][0] * k, y0 + pts[i][1] * k);
            g.strokePath();
            if (c.golpes >= 2) {
                g.beginPath();
                g.moveTo(x0 + pts[2][0] * k, y0 + pts[2][1] * k);
                g.lineTo(x0 + 22 * k, y0 + 64 * k);
                g.lineTo(x0 + 14 * k, y0 + 88 * k);
                g.strokePath();
            }
        }

        golpeCocoToque(x, y) {
            var c = this.coco;
            if (!c || !c.interactivo || c.golpeando) return;
            var d = Math.hypot(x - c.pt.x, y - c.pt.y);
            var dp = Math.hypot(x - c.piedra.x, y - c.piedra.y);
            if (d > 170 && dp > 120) return;
            this.golpearCoco();
        }

        async golpearCoco() {
            var c = this.coco;
            if (!c || c.golpeando || c.golpes >= c.total) return;
            c.golpeando = true;
            c.quieto = 0;
            var p = c.piedra;
            var golpe = { x: c.pt.x + 36, y: c.pt.y - 62 };
            await this.anim.agregar(130, function (u) {
                p.x = lerp(c.reposo.x, golpe.x, u * u);
                p.y = lerp(c.reposo.y, golpe.y, u * u);
                p.setRotation(-0.6 * u);
            });
            c.golpes++;
            sonar("golpeCoco");
            this.ambiente("duro");
            avisar("golpeCoco", { golpes: c.golpes, total: c.total });
            this.textoFlotante(golpe.x, golpe.y - 60, "¡Toc!", "#ffe066", 40);
            this.part.emitir(golpe.x - 10, golpe.y + 20, { tipo: "polvo", n: 6, tintes: [0x7d5232, 0xa5714a, 0xfff3d6], vel: [80, 220], ang: [-Math.PI, 0], grav: 600, vida: [400, 700], escala: [0.15, 0.3], prof: 47 });
            this.part.emitir(golpe.x, golpe.y, { tipo: "chispa", n: 4, tinte: 0xffffff, vel: [80, 180], vida: [300, 500], escala: [0.25, 0.45], add: true, prof: 47 });
            if (c.golpes < c.total) {
                sonar("crack");
                var etapa = c.fruto + (c.golpes >= c.total - 1 ? "2" : "1");
                if (this.textures.exists(etapa)) c.img.setTexture(etapa);
                else this.dibujarGrietas(c);
            }
            var temblor = this.anim.agregar(260, function (u) { c.img.x = c.pt.x + Math.sin(u * Math.PI * 6) * 7 * (1 - u); });
            await this.anim.agregar(200, function (u) {
                p.x = lerp(golpe.x, c.reposo.x, saleSuave(u));
                p.y = lerp(golpe.y, c.reposo.y, saleSuave(u));
                p.setRotation(-0.6 * (1 - u));
            });
            await temblor;
            c.golpeando = false;
            if (c.golpes >= c.total) await this.cocoPartido();
        }

        async cocoPartido() {
            var c = this.coco;
            if (!c) return;
            c.esperando = false;
            c.anillo.clear();
            sonar("partir");
            this.ambiente("fiesta");
            c.img.setVisible(false);
            c.grietas.clear();
            var mi = img(this, c.pt.x, c.pt.y + 10, c.fruto + "MitadI", 0.95).setDepth(46);
            var md = img(this, c.pt.x, c.pt.y + 10, c.fruto + "MitadD", 0.95).setDepth(46);
            this.extra.push(mi, md);
            this.part.emitir(c.pt.x, c.pt.y - 20, { tipo: "gota", n: 18, tintes: [0xffffff, 0xe3f6ff, 0xd0ebff], vel: [140, 360], ang: [-Math.PI * 0.85, -Math.PI * 0.15], grav: 800, vida: [600, 1000], escala: [0.3, 0.55], prof: 47 });
            this.part.emitir(c.pt.x, c.pt.y - 20, { tipo: "chispa", n: 16, tintes: [0xffffff, 0xfff3bf, 0xffd43b], vel: [120, 300], vida: [600, 1000], escala: [0.3, 0.7], giro: 5, add: true, prof: 48 });
            await this.anim.agregar(800, function (u) {
                var v = saleSuave(u);
                mi.x = c.pt.x - 70 * v; mi.setRotation(-0.45 * v);
                md.x = c.pt.x + 70 * v; md.setRotation(0.45 * v);
                mi.y = md.y = c.pt.y + 10 - Math.sin(u * Math.PI) * 40;
            });
            var r = c.resolver;
            c.resolver = null;
            if (r) r();
        }

        // ============================================================== demo de cada nivel (no cuenta)

        /** La mano muestra el gesto del nivel. mover(x, y, fase). */
        demo(mover) {
            var self = this;
            var paso = function (ms) { return esperar(self.anim, ms); };
            var fin = function () { mover(W / 2, 860, "suelta"); return paso(300); };
            if (this.modo === "elegir" || this.modo === "misterio") {
                var ids = ((this.ronda.demo && this.ronda.demo.frotar) || []).filter(function (id) { return id !== self.reto.correcta && self.muestra(id); });
                if (!ids.length) ids = this.muestras.filter(function (m) { return m.d.id !== self.reto.correcta; }).map(function (m) { return m.d.id; }).slice(0, 1);
                var cadena = Promise.resolve();
                ids.forEach(function (id) {
                    cadena = cadena.then(async function () {
                        var m = self.muestra(id);
                        if (!m) return;
                        mover(m.x - 70, m.y - 10, "aparece");
                        await paso(500);
                        for (var k = 0; k < 6; k++) {
                            var dir = k % 2 ? -1 : 1;
                            var x = m.x + dir * 60;
                            mover(x, m.y - 10 + (k % 3) * 8, "presiona");
                            self.frotar(m, x, m.y - 10, dir * 30, 0, false);
                            await paso(240);
                        }
                        await paso(300);
                    });
                });
                return cadena.then(fin);
            }
            if (this.modo === "clasificar") {
                var obj = this.muestras.filter(function (m) { return m.d.objetivo; })[0];
                if (!obj) return Promise.resolve();
                return (async function () {
                    mover(obj.x, obj.y, "aparece");
                    await paso(500);
                    mover(obj.x, obj.y, "presiona");
                    await paso(300);
                    var x0 = obj.x, y0 = obj.y;
                    obj.arrastre = true;
                    await self.anim.agregar(1100, function (u) {
                        var v = suave(u);
                        obj.x = lerp(x0, CONTENEDOR.x, v);
                        obj.y = lerp(y0, CONTENEDOR.y, v);
                        mover(obj.x, obj.y, "presiona");
                    });
                    if (self.contenedor) self.contenedor.salto = 1;
                    await paso(400);
                    obj.arrastre = false;
                    await self.anim.agregar(500, function (u) { obj.x = lerp(CONTENEDOR.x, x0, u); obj.y = lerp(CONTENEDOR.y, y0, u); });
                    return fin();
                })();
            }
            if (this.modo === "parejas" || this.modo === "cruzar") {
                var cand = this.muestras.filter(function (m) { return self.modo === "parejas" || m.d.fila === 0; })[0];
                if (!cand) return Promise.resolve();
                return (async function () {
                    mover(cand.x - 50, cand.y, "aparece");
                    await paso(450);
                    for (var k = 0; k < 6; k++) {
                        var x = cand.x + (k % 2 ? -45 : 45);
                        mover(x, cand.y, "presiona");
                        self.frotar(cand, x, cand.y, k % 2 ? -25 : 25, 0, false);
                        await paso(230);
                    }
                    mover(cand.x, cand.y, "presiona");
                    await paso(400);
                    return fin();
                })();
            }
            if (this.modo === "ordenar") {
                var it = this.muestras[0], rr = (this.ranuras || []).filter(function (r) { return r.cat === it.d.cat; })[0];
                if (!it || !rr) return Promise.resolve();
                return (async function () {
                    mover(it.x, it.y, "aparece");
                    await paso(500);
                    var x0 = it.x, y0 = it.y;
                    it.arrastre = true;
                    await self.anim.agregar(1000, function (u) { var v = suave(u); it.x = lerp(x0, rr.x, v); it.y = lerp(y0, rr.y - 26, v); mover(it.x, it.y, "presiona"); });
                    await paso(400);
                    it.arrastre = false;
                    await self.anim.agregar(500, function (u) { it.x = lerp(rr.x, x0, u); it.y = lerp(rr.y - 26, y0, u); });
                    return fin();
                })();
            }
            if (this.modo === "pescar") {
                var cp = this.lanzarCaida(true);
                cp.x = W / 2; cp.y0 = cp.y = 500; cp.vx = 0; cp.estado = "demo";
                return (async function () {
                    mover(W / 2 + 80, 560, "aparece");
                    await paso(600);
                    mover(cp.x, cp.y, "presiona");
                    await paso(350);
                    var a0 = self.almohada;
                    await self.anim.agregar(520, function (u) { cp.x = lerp(W / 2, a0.x, u); cp.y = lerp(500, a0.y - 30, u) - Math.sin(u * Math.PI) * 80; ponerEscala(cp, lerp(cp.kk, 0.25, u)); });
                    cp.estado = "fuera";
                    if (cp.halo) cp.halo.destroy();
                    cp.destroy();
                    self.mision.caidas = self.mision.caidas.filter(function (o) { return o !== cp; });
                    return fin();
                })();
            }
            if (this.modo === "almohada") {
                var c = this.lanzarCaida(true);
                c.x0 = W / 2; c.x = W / 2; c.y = 260; c.vy = 0; c.estado = "demo";
                return (async function () {
                    mover(W / 2 + 80, 360, "aparece");
                    await paso(600);
                    mover(c.x, c.y, "presiona");
                    await paso(350);
                    sonar("material:fluff");
                    var y0 = c.y;
                    await self.anim.agregar(520, function (u) { c.y = lerp(y0, self.almohada.y - 30, u) - Math.sin(u * Math.PI) * 80; ponerEscala(c, lerp(c.kk, 0.25, u)); });
                    self.almohada.puff = 1;
                    c.estado = "fuera";
                    if (c.halo) c.halo.destroy();
                    c.destroy();
                    self.mision.caidas = self.mision.caidas.filter(function (o) { return o !== c; });
                    return fin();
                })();
            }
            if (this.modo === "pulir") {
                var m0 = this.mision.manchas[0];
                return (async function () {
                    mover(m0.x - 60, m0.y, "aparece");
                    await paso(500);
                    for (var k = 0; k < 8; k++) {
                        var x = m0.x + (k % 2 ? -60 : 60);
                        mover(x, m0.y, "presiona");
                        self.pulirEn(x, m0.y, 60, k % 2 ? -1 : 1, true);
                        await paso(220);
                    }
                    self.mision.lija.objetivo = null;
                    return fin();
                })();
            }
            if (this.modo === "tobogan" && this.tobogan) {
                var tb = this.tobogan;
                return (async function () {
                    var p = tb.curva.getPointAt(0);
                    mover(p.x, p.y - 26, "aparece");
                    await paso(500);
                    await self.anim.agregar(1400, function (u) {
                        var q = tb.curva.getPointAt(u * 0.45);
                        mover(q.x, q.y - 26, "presiona");
                    });
                    return fin();
                })();
            }
            return Promise.resolve();
        }

        fiesta(on) { this.fiestaOn = !!on; if (on) this.ambiente("fiesta"); }

        // ============================================================== cuadro a cuadro

        update(time, delta) {
            var dt = Math.min(50, delta || 16);
            if (this.pausado) return;
            this.t += dt;
            this.anim.update(dt);
            this.part.update(dt);
            this.partFondo.update(dt);
            var self = this;
            var t = this.t;
            if (this.plug) { this.actualizarFondo(dt, t); this.actualizarComun(dt, t); } else this.actualizarJardin(dt, t);
            this.muestras.forEach(function (m) { self.pintarMuestra(m, dt, t); });
            if (this.contenedor && !this.contenedor.entra) {
                var c = this.contenedor;
                c.salto = Math.max(0, c.salto - dt / 700);
                c.no = Math.max(0, c.no - dt / 600);
                var cerca = c.cerca ? 1.08 : 1;
                ponerEscala(c, cerca * (1 + Math.sin(c.salto * Math.PI * 2) * 0.08 * c.salto + Math.sin(t / 900) * 0.015));
                c.setRotation(Math.sin(c.no * Math.PI * 5) * 0.08 * c.no);
                if (c.frente && !c.frente.entra) { c.frente.setScale(c.scaleX, c.scaleY); c.frente.setRotation(c.rotation); }
                // lo que ya está adentro rebota con la caja
                var dy = Math.sin(c.salto * Math.PI * 2) * 10 * c.salto;
                (this.dentro || []).forEach(function (o) { if (!o.volando) o.y = o.yCaja - dy; });
            }
            if (this.aguaOn && this.aguaG) this.pintarAgua(t);
            if (this.mision && this.mision.tipo === "almohada") this.actualizarAlmohada(dt, t);
            if (this.mision && this.mision.tipo === "pulir") this.actualizarPulir(dt, t);
            if (this.tobogan) this.pintarTobogan(dt);
            if (this.coco && this.coco.esperando) {
                var co = this.coco;
                co.anillo.clear();
                if (co.interactivo) {
                    var r = 112 + Math.sin(t / 160) * 10;
                    co.anillo.lineStyle(8, 0xffe066, 0.85);
                    co.anillo.strokeCircle(co.pt.x, co.pt.y, r);
                    co.anillo.lineStyle(3, 0xffffff, 0.9);
                    co.anillo.strokeCircle(co.pt.x, co.pt.y, r + 10);
                    co.quieto += dt;
                    if (co.quieto > co.ayudaMs && !co.golpeando) {
                        co.quieto = 0;
                        avisar("ayudaCoco");
                        this.golpearCoco();
                    }
                }
                if (!co.golpeando) co.piedra.y = co.reposo.y + Math.sin(t / 300) * 5;
            }
            this.bordeNubes.forEach(function (n, i) {
                n.setRotation(Math.sin(t / 900 + n.fase) * 0.05);
                n.y = n.dest.y + Math.sin(t / 700 + i) * 4;
            });

            // ayuda por inactividad
            if (this.entradaOn && this.ayudaAuto && !this.gesto) {
                this.tQuieto += dt;
                var primera = num(jcfg().ayudaMs, 11000);
                var repetir = num(jcfg().ayudaRepetirMs, 13000);
                if (this.tQuieto > (this.ayudaDada ? repetir : primera)) {
                    this.tQuieto = 0;
                    this.ayudaDada++;
                    this.invitar();
                    if (this.modo !== "elegir" && this.modo !== "misterio") this.brilloAyuda = true;
                    avisar("ayuda", { veces: this.ayudaDada, modo: this.modo });
                }
            }
        }

        pintarMuestra(m, dt, t) {
            var k = dt / 1000;
            m.hund = Math.max(0, m.hund - k * (m.mat.tacto === "comprimir" ? 1.6 : 1.1));
            m.temblor = Math.max(0, m.temblor - k * 2.6);
            m.salto = Math.max(0, m.salto - k * 1.8);
            m.desliz = Math.max(0, m.desliz - k * 2.2);
            m.rieMs = Math.max(0, m.rieMs - dt);
            m.ondea = Math.max(0, (m.ondea || 0) - k * 1.2);
            m.peine.x *= Math.pow(0.6, k);
            m.peine.y *= Math.pow(0.6, k);
            var hundir = m.mat.tacto === "comprimir" ? 0.24 : 0.14;
            var vis = m.visible;
            var kk = m.k * (m.arrastre ? 1.12 : 1);
            var ek = (m.extraK || 1) * Math.max(0.01, vis);
            var sx = (1 + m.hund * hundir * 0.55) * ek;
            var sy = (1 - m.hund * hundir) * ek;
            var bote = Math.sin(m.salto * Math.PI * 2) * 10 * m.salto;
            var tx = (Math.random() - 0.5) * 8 * m.temblor + m.desliz * m.deslizDir * 10;
            var ty = (Math.random() - 0.5) * 4 * m.temblor;
            var flot = m.flota ? Math.sin(t / 600 + m.x * 0.01) * 6 + m.hund * 20 : (m.mat.tacto === "hundir" && !m.arrastre ? Math.sin(t / 700 + m.x) * 3 : 0);
            var yBase = m.y + (1 - Math.min(1, vis)) * -60;
            var px = m.x + tx, py = yBase + ty + m.hund * hundir * 50 * (kk / MUESTRA_K) - bote + flot;
            var fase = m.x * 0.013;
            var respira = 1 + Math.sin(t / 900 + fase) * 0.018;
            sx *= respira; sy *= 2 - respira;
            var rot = m.giro + Math.sin(m.salto * Math.PI * 3) * 0.06 + (m.arrastre ? Math.sin(t / 120) * 0.08 : 0) +
                Math.sin(t / 110) * 0.22 * (m.ondea || 0) * (m.ondeaDir || 1) + (m.mat.tacto === "ondear" ? Math.sin(t / 700 + fase) * 0.05 : 0);
            m.img.setPosition(px, py);
            m.img.setScale(m.img.base * kk * sx, m.img.base * kk * sy);
            m.img.setRotation(rot);
            m.img.setDepth(m.arrastre || m.volando ? 38 : (m.dentro ? 9 : 10));
            var tapada = m.bolsa ? m.tapa : 0;
            m.img.setAlpha(Math.min(1, vis) * m.alfa * (1 - tapada));
            if (m.bolsa) {
                m.bolsa.setPosition(px, py - (1 - tapada) * 140);
                m.bolsa.setScale(m.bolsa.base * kk * sx * (1 + m.temblor * 0.04), m.bolsa.base * kk * sy);
                m.bolsa.setRotation(rot + Math.sin(t / 45) * 0.05 * m.temblor);
                m.bolsa.setAlpha(Math.min(1, vis) * m.alfa * tapada);
            }
            if (m.mat.tacto === "peinar") m.img.setTexture(m.rieMs > 0 ? "peluche_rie" : "peluche");
            var enMesa = !m.arrastre && !m.dentro && Math.abs(m.y - m.yMesa) < 30;
            var ks = m.k / MUESTRA_K;
            m.sombra.setPosition(m.x, m.yMesa + 112 * ks);
            m.sombra.setAlpha(0.8 * Math.min(1, vis) * m.alfa * (enMesa ? 1 : 0));
            m.sombra.setScale(m.sombra.base * (1.1 + m.hund * 0.1) * Math.max(0.01, vis) * ks);
            var quiere = this.brilloAyuda && m.d.correcta && !m.fuera && !m.dentro ? 1 : 0;
            if (this.modo === "clasificar") quiere = this.brilloAyuda && m.d.objetivo && !m.dentro ? 1 : 0;
            if (this.modo === "cruzar") quiere = this.brilloAyuda && m.d.objetivo && m.d.fila === (this.reto.actual || 0) ? 1 : 0;
            if (this.modo === "ordenar" || this.modo === "parejas") quiere = m.par ? 0.6 : 0;
            m.glow += (quiere - m.glow) * Math.min(1, k * 3);
            m.halo.setPosition(px, py);
            m.halo.setAlpha(m.glow * (0.55 + Math.sin(t / 260) * 0.25));
            if (m.pelo) {
                if (tapada > 0.5) m.pelo.clear();
                else this.pintarPelo(m, t, 1 - tapada);
            }
            if (m.brillo) {
                if (m.brilloU >= 0) {
                    m.brilloU += k * 2.4;
                    if (m.brilloU > 1) m.brilloU = -1;
                }
                var u = Math.max(0, m.brilloU);
                m.brillo.setPosition(px + lerp(-80, 80, m.brilloDir > 0 ? u : 1 - u) * ks, py + 6 * ks);
                var aBase = m.brilloU >= 0 ? Math.sin(u * Math.PI) * 0.95 : 0.12 * (0.5 + Math.sin(t / 900) * 0.5);
                m.brillo.setAlpha(aBase * Math.min(1, vis) * m.alfa * (1 - tapada));
                m.brillo.setScale(m.brillo.base * (m.extraK || 1) * ks);
                m.brillo.setDepth(m.arrastre || m.volando ? 39 : (m.dentro ? 9.5 : 11));
            }
        }

        /** El pelito largo de la panza del oso: se peina hacia donde va el dedo y vuelve despacio. */
        pintarPelo(m, t, visAlfa) {
            var g = m.pelo;
            g.clear();
            var a = Math.min(1, m.visible) * m.alfa * (visAlfa == null ? 1 : visAlfa);
            if (a < 0.05) return;
            var ek = (m.extraK || 1) * m.k * (m.arrastre ? 1.12 : 1);
            var cx = m.img.x, cy = m.img.y + 44 * ek;
            var n = 26;
            for (var i = 0; i < n; i++) {
                var ang = Math.PI * 0.08 + (i / (n - 1)) * Math.PI * 0.84;
                var bx = cx + Math.cos(ang) * 66 * ek * (i % 2 ? 1 : 0.96);
                var by = cy - 40 * ek + Math.sin(ang) * 58 * ek;
                var nx = Math.cos(ang), ny = Math.sin(ang);
                var largo = 20 * ek;
                var mec = Math.sin(t / 500 + i) * 2;
                var ex = bx + nx * largo + m.peine.x * 18 * ek + mec;
                var ey = by + ny * largo + m.peine.y * 10 * ek;
                g.lineStyle(6 * ek, 0xb9824a, a);
                g.beginPath(); g.moveTo(bx, by); g.lineTo(ex, ey); g.strokePath();
                g.lineStyle(3 * ek, 0xe8b981, a);
                g.beginPath(); g.moveTo(lerp(bx, ex, 0.3), lerp(by, ey, 0.3)); g.lineTo(ex, ey); g.strokePath();
            }
            for (var j = 0; j < 7; j++) {
                var hx = cx - 30 * ek + j * 10 * ek;
                var hy = m.img.y - 92 * ek;
                g.lineStyle(5 * ek, 0xb9824a, a);
                g.beginPath(); g.moveTo(hx, hy + 8 * ek); g.lineTo(hx + m.peine.x * 12 * ek + Math.sin(t / 400 + j) * 2, hy - 8 * ek); g.strokePath();
            }
            g.setDepth(m.arrastre || m.volando ? 39 : (m.dentro ? 9.5 : 11));
        }
    } : null;

    // ------------------------------------------------------------------ coordenadas mundo ↔ pantalla

    function lienzoRect() {
        var c = juego && juego.canvas;
        return c ? c.getBoundingClientRect() : null;
    }

    function aPantalla(x, y) {
        var r = lienzoRect();
        if (!r) return { x: x, y: y };
        return { x: r.left + x * r.width / W, y: r.top + y * r.height / H };
    }

    function aMundo(x, y) {
        var r = lienzoRect();
        if (!r) return { x: x, y: y };
        return { x: (x - r.left) * W / r.width, y: (y - r.top) * H / r.height };
    }

    /** El rectángulo del mundo que se ve en la ventana (ENVELOP recorta los bordes). */
    function visibleMundo() {
        var a = aMundo(0, 0);
        var b = aMundo(global.innerWidth || W, global.innerHeight || H);
        return { x0: Math.max(0, a.x), y0: Math.max(0, a.y), x1: Math.min(W, b.x), y1: Math.min(H, b.y) };
    }

    function crearJuego() {
        juego = new Phaser.Game({
            type: Phaser.AUTO,
            parent: el,
            transparent: false,
            backgroundColor: "#c4ecff",
            banner: false,
            scale: { mode: Phaser.Scale.ENVELOP, autoCenter: Phaser.Scale.CENTER_BOTH, width: W, height: H },
            input: { activePointers: 2 },
            render: { antialias: true },
            scene: [EscenaMesa]
        });
        global.__escenarioTextura = juego;
        global.__pedniaPhaserGame = juego;
    }

    // ------------------------------------------------------------------ API pública

    function conEscena(fn) {
        return function () {
            if (!escena) return Promise.resolve();
            return fn.apply(null, arguments);
        };
    }

    /** Utilidades que usan los escenarios (escenario-*.js). */
    global.EscenarioTexturaUtil = { img: img, ponerEscala: ponerEscala, sonar: sonar, visibleMundo: visibleMundo, colores: colores, W: W, H: H };

    global.EscenarioTextura = {
        W: W,
        H: H,
        montar: function (contenedor, config) {
            el = contenedor;
            cfg = config;
            if (!Phaser || !el) return Promise.resolve(false);
            return D().preparar(config).then(function () {
                return new Promise(function (resolve) {
                    espera = resolve;
                    crearJuego();
                    setTimeout(function () {
                        if (espera === resolve) { espera = null; resolve(!!escena); }
                    }, 8000);
                });
            });
        },
        listo: function () { return !!escena; },
        al: function (nombre, fn) { cb[nombre] = fn; },
        reacomodar: function () { if (juego) juego.scale.refresh(); },
        cargar: function (nivel, ronda, idx) { if (escena) escena.cargar(nivel, ronda, idx); },
        presentar: conEscena(function () { return escena.presentar(); }),
        demo: conEscena(function (mano) { return escena.demo(mano); }),
        entrada: function (on) { if (escena) { escena.entradaOn = !!on; if (on) escena.tQuieto = 0; } },
        ayudaAutomatica: function (on) { if (escena) escena.ayudaAuto = !!on; },
        ayudaVisual: function (on) { if (escena) escena.ayudaVisual(on); },
        reaccionError: conEscena(function (id) { return escena.reaccionError(id); }),
        revelar: conEscena(function (id, ms) { return escena.revelar(id, ms); }),
        celebrarElegido: conEscena(function (id) { return escena.celebrarElegido(id); }),
        celebrarNube: conEscena(function () { return escena.celebrarNube(); }),
        celebrarPulido: conEscena(function () { return escena.celebrarPulido(); }),
        prepararTobogan: conEscena(function (d) { return escena.prepararTobogan(d); }),
        empujarPiedra: function () { if (escena) escena.empujarPiedra(); },
        reanudar: function () { if (escena) escena.reanudar(); },
        partirCoco: conEscena(function (o) { return escena.partirCoco(o); }),
        ambiente: function (tipo) { if (escena) escena.ambiente(tipo); },
        fiesta: function (on) { if (escena) escena.fiesta(on); },
        pausar: function (on) {
            if (!escena) return;
            escena.pausado = !!on;
            escena.anim.pausado = !!on;
        },
        aPantalla: aPantalla,
        aMundo: aMundo,
        visibleMundo: visibleMundo,
        /** Pruebas: frotar, tocar, arrastrar, atrapar, pulir y deslizar sin dedo real. */
        probar: {
            frotar: function (id, veces) {
                var m = escena && escena.muestra(id);
                if (!m) return false;
                for (var i = 0; i < (veces || 4); i++) { m.tEmite = -999; escena.frotar(m, m.x + (i % 2 ? 40 : -40), m.y, i % 2 ? -20 : 20, 0, true); }
                return true;
            },
            tocar: function (id) {
                var m = escena && escena.muestra(id);
                if (!m || !escena.entradaOn) return false;
                escena.elegirMuestra(m);
                return true;
            },
            carta: function (uid) { var m = escena && escena.muestra(uid); if (!m || !escena.entradaOn) return false; escena.tocarCarta(m); return true; },
            pisar: function (uid) { var m = escena && escena.muestra(uid); if (!m || !escena.entradaOn) return false; escena.pisarPiedra(m); return true; },
            ordenar: function (uid, i) {
                var m = escena && escena.muestra(uid);
                if (!m || !escena.entradaOn || !escena.ranuras[i]) return false;
                m.arrastre = true; m.x = escena.ranuras[i].x; m.y = escena.ranuras[i].y - 20;
                escena.soltarOrden(m);
                return true;
            },
            dejar: function (uid) {
                var m = escena && escena.muestra(uid);
                if (!m || !escena.entradaOn || m.dentro) return false;
                m.arrastre = true;
                m.x = CONTENEDOR.x; m.y = CONTENEDOR.y;
                escena.soltarItem(m);
                return true;
            },
            atrapar: function (objetivo) {
                var ms = escena && escena.mision;
                if (!ms || ms.tipo !== "almohada" || !escena.entradaOn) return false;
                var quiere = objetivo !== false;
                var c = ms.caidas.filter(function (o) { return o.estado === "cae" && o.objetivo === quiere; })[0];
                if (!c && quiere) c = escena.lanzarCaida(true);
                if (!c) return false;
                c.y = Math.max(c.y, 200);
                c.x = c.x0;
                escena.tocarCaida(c.x, c.y);
                return true;
            },
            pulirTodo: function () {
                var ms = escena && escena.mision;
                if (!ms || ms.tipo !== "pulir") return false;
                ms.manchas.forEach(function (m) { for (var i = 0; i < 60 && !m.hecha; i++) escena.pulirEn(m.x + (i % 2 ? 20 : -20), m.y, 40, 1); });
                return true;
            },
            deslizar: function () { if (escena) escena.empujarPiedra(); },
            golpe: function () { if (escena) escena.golpearCoco(); },
            paso: function (ms) { if (escena) escena.update(0, ms || 16); }
        },
        estado: function () {
            if (!escena || !escena.reto) return null;
            var ms = escena.mision;
            return {
                modo: escena.modo,
                correcta: escena.reto.correcta,
                entrada: escena.entradaOn,
                pausado: escena.pausado,
                ayudaVisual: escena.brilloAyuda,
                ayudas: escena.ayudaDada,
                muestras: escena.muestras.map(function (m) { return { id: m.d.id, uid: m.d.uid, x: Math.round(m.x), y: Math.round(m.y), objetivo: !!m.d.objetivo, dentro: !!m.dentro, oculta: m.oculta, fila: m.d.fila, cat: m.d.cat, par: !!m.par }; }),
                mision: ms ? { tipo: ms.tipo, hechos: ms.hechos, total: ms.total, u: ms.u, llego: ms.llego, caidas: ms.caidas ? ms.caidas.length : undefined } : null,
                coco: escena.coco ? { golpes: escena.coco.golpes, total: escena.coco.total, esperando: escena.coco.esperando, interactivo: escena.coco.interactivo } : null
            };
        }
    };
})(typeof window !== "undefined" ? window : global);
