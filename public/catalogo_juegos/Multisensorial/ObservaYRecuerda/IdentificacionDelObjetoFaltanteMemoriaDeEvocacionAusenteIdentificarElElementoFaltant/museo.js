/**
 * «¿Qué objeto falta?» — motor propio (Phaser 4) del guardián de los recuerdos.
 *
 * El niño cuida un lugar (museo, tienda, cocina o jardín, sorteado). Observa los objetos de la repisa; se apaga
 * la luz y un travieso (fantasma, ratón, cuervo o viento) se lleva uno o dos. Al volver la luz hay un MONTÓN de
 * piezas: el niño ARRASTRA hasta el hueco la que falta. Encaja, el hueco brilla y se enciende una luz del lugar.
 * Un error nunca reinicia nada: la pieza rebota y se intenta otra vez.
 *
 * Niveles (config.niveles[].etapas): 3 objetos / 5 con parecidos / faltan 2 / faltan 2 y además algo cambia de
 * lugar o de color. Cada ronda ganada enciende una bombilla de la guirnalda; cada nivel hace «despertar» el lugar
 * (menos penumbra, mariposas, brillos) y al terminar hay una gran inauguración con todo lo recuperado.
 *
 * Reglas y azar: logica.js (ObservaRecuerdaLogica). Dibujo de fondos y traviesos: escenarios.js.
 */
(function (global) {
    "use strict";

    var L = global.ObservaRecuerdaLogica;
    var ES = global.ObservaEscenarios;
    var FUENTE = "Fredoka, sans-serif";
    var SHELF = { x: 150, y: 168, w: 980, h: 290 };
    var TRAY = { x: 150, y: 526, w: 980, h: 182 };
    var D = { bg: 0, pen: 3, slot: 10, obj: 20, tray: 28, pila: 32, mar: 12, oscuro: 50, bomb: 54, trav: 56, hud: 60, fx: 90, drag: 100 };
    var TAM_SVG = { baul: [256, 179] };
    var PENUMBRA = [0.34, 0.24, 0.14, 0.06, 0];
    var NOMBRES_FINAL = { museo: "¡MUSEO ABIERTO!", tienda: "¡TIENDA ABIERTA!", cocina: "¡A LA MESA!", jardin: "¡JARDÍN EN FLOR!" };

    var inst = null;   // instancia viva

    function clase(c) { return document.body.classList.contains(c); }
    function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
    function rnd(a, b) { return a + Math.random() * (b - a); }
    function tamObj(n, layout) {
        var b = { 3: 140, 4: 124, 5: 112, 6: 100 }[n] || 100;
        return layout === "dosFilas" ? Math.round(b * 0.82) : b;
    }

    /* ───────────────────────────── Escena ───────────────────────────── */

    class Escena extends Phaser.Scene {
        constructor() { super({ key: "observaFaltante" }); }

        create() {
            var I = inst;
            this.I = I;
            this.cfg = I.config;
            this.partida = I.partida;
            this.esc = I.partida.escenario;
            this.muerto = false;
            this.vida = { nivel: 0 };
            this.objs = [];       // objetos en el estante
            this.piezas = [];     // piezas del montón
            this.slots = [];
            this.drag = null;
            this.fase = "inicio";
            this.ultima = 0;
            this.hallados = [];
            this.mariposas = [];
            this.errores = 0;
            this.cola = Promise.resolve();
            this.rondasGanadas = {};
            this.nivelesHechos = 0;
            this.demoHecha = false;
            this.cameras.main.setBackgroundColor("#101626");
            this.crearHalo();
            this.fondoC = this.add.container(0, 0).setDepth(D.bg);
            this.vivo = ES.fondo(this, this.esc, this.fondoC);
            this.pen = this.add.rectangle(640, 360, 4200, 2600, 0x0a0f2a, PENUMBRA[0]).setDepth(D.pen);
            this.oscuro = this.add.rectangle(640, 360, 4200, 2600, 0x050818, 1).setAlpha(0).setDepth(D.oscuro);
            this.crearGuirnalda();
            this.crearHud();
            this.reloj = this.add.graphics().setDepth(D.hud);
            this.relojDatos = null;
            this.nombreTag = this.crearEtiqueta();
            this.sombraDrag = this.add.ellipse(0, 0, 80, 20, 0x000000, 0.28).setDepth(D.drag - 1).setVisible(false);
            this.scale.on("resize", this.reacomodar, this);
            this.crearPresentador();
            this.reacomodar();
            this.input.on("pointerdown", this.alBajar, this);
            this.input.on("pointermove", this.alMover, this);
            this.input.on("pointerup", this.alSoltar, this);
            this.input.on("pointerupoutside", this.alSoltar, this);
            this.events.once("shutdown", function () { this.muerto = true; if (this.pres) { try { this.pres.destruir(); } catch (e) { /* noop */ } this.pres = null; } }, this);
            I.listo(this);
            this.flujo();
        }

        reacomodar() {
            var w = this.scale.width, h = this.scale.height;
            var s = Math.min(w / 1280, h / 720);
            var cam = this.cameras.main;
            cam.setZoom(s);
            cam.centerOn(640, 360);
            this.s = s;
            this.ubicarPresentador();
        }

        /* ── Presentador 3D (Zeus, nino.glb), de pie en la escena abajo a la derecha ── */

        crearPresentador() {
            var self = this;
            var hacer = function () {
                if (self.muerto || self.pres || !global.AsociaPj3D) return;
                self.pres = global.AsociaPj3D.crear("nino", { alto: 170, clip: "Saludar", giro: 0.35 });
                self.pjHabla = false;
                self.pjHasta = 0;
                self.ubicarPresentador();
                self.reaccion("Saludar", 2400);
            };
            if (global.AsociaPj3D) hacer();
            else global.addEventListener("asocia-pj3d-listo", hacer, { once: true });
        }
        ubicarPresentador() {
            if (!this.pres) return;
            var alto = 170 * this.s;
            var p = this.aPantalla(1212, 626);
            this.pres.escala(alto / 170);
            this.pres.ubicar(p.x, p.y - alto / 2);
        }
        /** Clip puntual (celebrar, decir no) y luego vuelve a hablar o a quieto. */
        reaccion(clip, ms) {
            if (!this.pres) return;
            var self = this;
            this.pjClip = clip;
            this.pjHasta = Date.now() + ms;
            this.pres.clip(clip);
            setTimeout(function () { self.pjActualizar(); }, ms + 30);
        }
        pjActualizar() {
            if (!this.pres || this.muerto) return;
            if (this.pjFijo) { this.pres.clip(this.pjFijo); return; }
            if (Date.now() < this.pjHasta) { this.pres.clip(this.pjClip); return; }
            this.pres.clip(this.pjHabla ? "Hablar" : "Quieto");
        }
        /** Estado que manda la cola de voz: "habla" mientras suena una frase, "calla" cuando termina. */
        presentador(estado) {
            this.pjHabla = estado === "habla";
            this.pjActualizar();
        }

        /** Pantalla -> coordenadas lógicas (1280 x 720). */
        aMundo(p) {
            return { x: (p.x - this.scale.width / 2) / this.s + 640, y: (p.y - this.scale.height / 2) / this.s + 360 };
        }
        /** Coordenadas lógicas -> pantalla (px de la ventana), para la mano de la demo y las pruebas. */
        aPantalla(x, y) {
            var r = this.game.canvas.getBoundingClientRect();
            return { x: r.left + (x - 640) * this.s + this.scale.width / 2, y: r.top + (y - 360) * this.s + this.scale.height / 2 };
        }

        /* ── utilidades ── */

        T(ms) {
            var self = this;
            return new Promise(function (res, rej) { setTimeout(function () { if (self.muerto) rej("abort"); else res(); }, ms); });
        }
        tw(cfg) {
            var self = this;
            return new Promise(function (res) {
                var hecho = false;
                var fin = function () { if (!hecho) { hecho = true; res(); } };
                cfg.onComplete = fin;
                self.tweens.add(cfg);
                setTimeout(fin, (cfg.duration || 0) * (1 + (cfg.repeat > 0 ? cfg.repeat : 0)) * (cfg.yoyo ? 2 : 1) + (cfg.delay || 0) + 350);
            }).then(function () { if (self.muerto) throw "abort"; });
        }
        voz(texto, voz, prio) { try { if (texto) this.I.hooks.decir(texto, voz || "zoe", prio); } catch (e) { /* noop */ } }
        sfx(n) { try { this.I.hooks.sfx(n); } catch (e) { /* noop */ } }
        pick(lista) { return lista[Math.floor(Math.random() * lista.length)]; }
        textos() { return this.cfg.textos || {}; }

        crearHalo() {
            if (this.textures.exists("halo")) return;
            var cv = this.textures.createCanvas("halo", 256, 256);
            var c = cv.getContext();
            var g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
            g.addColorStop(0, "rgba(255,255,255,1)");
            g.addColorStop(0.35, "rgba(255,255,255,0.55)");
            g.addColorStop(1, "rgba(255,255,255,0)");
            c.fillStyle = g;
            c.fillRect(0, 0, 256, 256);
            cv.refresh();
        }

        txt(x, y, s, size, color, trazo) {
            return this.add.text(x, y, s, {
                fontFamily: FUENTE, fontSize: size + "px", fontStyle: "700", color: color || "#ffffff",
                stroke: trazo || "#2b2140", strokeThickness: Math.max(3, Math.round(size / 7))
            }).setOrigin(0.5);
        }

        crearEtiqueta() {
            var c = this.add.container(0, 0).setDepth(D.drag + 5).setVisible(false);
            var fondo = this.add.graphics();
            var t = this.txt(0, 0, "", 26, "#ffffff", "#7048e8");
            c.add([fondo, t]);
            c.fondo = fondo; c.t = t;
            return c;
        }
        mostrarEtiqueta(texto, x, y) {
            if (clase("sin-nombres") || !texto) return;
            var c = this.nombreTag;
            c.t.setText(texto);
            var w = c.t.width + 28;
            c.fondo.clear();
            c.fondo.fillStyle(0x7048e8, 0.95); c.fondo.fillRoundedRect(-w / 2, -22, w, 44, 16);
            c.fondo.fillStyle(0xffffff, 0.25); c.fondo.fillRoundedRect(-w / 2 + 4, -19, w - 8, 14, 10);
            c.setPosition(x, y).setVisible(true);
        }
        ocultarEtiqueta() { this.nombreTag.setVisible(false); }

        /* ── texturas de los objetos ── */

        urlDe(id) { var e = (this.cfg.elementos || {})[id]; return e && e.img ? e.img : "img/" + id + ".svg"; }

        cargar(ids) {
            var self = this;
            var faltan = ids.filter(function (id, i) { return ids.indexOf(id) === i && !self.textures.exists("o_" + id); });
            var trozos = [];
            for (var i = 0; i < faltan.length; i += 9) trozos.push(faltan.slice(i, i + 9));
            trozos.forEach(function (tr) {
                self.cola = self.cola.then(function () {
                    return new Promise(function (res) {
                        var hecho = false;
                        var fin = function () {
                            if (hecho) return;
                            hecho = true;
                            tr.forEach(function (id) { self.asegurar(id); });
                            res();
                        };
                        tr.forEach(function (id) {
                            var d = TAM_SVG[id] || [256, 256];
                            self.load.svg("o_" + id, self.urlDe(id), { width: d[0], height: d[1] });
                        });
                        self.load.once("complete", fin);
                        setTimeout(fin, 6000);
                        self.load.start();
                    });
                });
            });
            return this.cola;
        }

        /** Si la imagen no cargó, una ficha de color con la inicial: el juego sigue sin fallos. */
        asegurar(id) {
            var k = "o_" + id;
            if (this.textures.exists(k)) return;
            var cv = this.textures.createCanvas(k, 256, 256);
            var c = cv.getContext();
            var h = 0;
            for (var i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 360;
            c.fillStyle = "hsl(" + h + ",70%,62%)";
            c.beginPath(); c.arc(128, 128, 112, 0, Math.PI * 2); c.fill();
            c.lineWidth = 10; c.strokeStyle = "rgba(0,0,0,0.25)"; c.stroke();
            c.fillStyle = "#fff"; c.font = "bold 120px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
            c.fillText(id.charAt(0).toUpperCase(), 128, 136);
            cv.refresh();
        }

        variante(id, tono) {
            var k = "v_" + id + "_" + tono;
            if (this.textures.exists(k)) return k;
            this.asegurar(id);
            var src = this.textures.get("o_" + id).getSourceImage();
            var cv = this.textures.createCanvas(k, src.width || 256, src.height || 256);
            var c = cv.getContext();
            if ("filter" in c) c.filter = "hue-rotate(" + tono + "deg) saturate(1.2)";
            c.drawImage(src, 0, 0, cv.width, cv.height);
            cv.refresh();
            return k;
        }

        crearImg(key, size, x, y, depth) {
            var im = this.add.image(x, y, key).setDepth(depth);
            var m = Math.max(im.width, im.height) || 256;
            im.k = size / m;
            im.setScale(im.k);
            return im;
        }

        cargarMariposas() {
            var self = this;
            this.cola = this.cola.then(function () {
                return new Promise(function (res) {
                    var n = 0;
                    for (var i = 1; i <= 5; i++) if (!self.textures.exists("mar" + i)) { self.load.svg("mar" + i, "img/mariposa" + i + ".svg", { width: 160, height: 160 }); n++; }
                    if (!n) { res(); return; }
                    var hecho = false, fin = function () { if (!hecho) { hecho = true; res(); } };
                    self.load.once("complete", fin);
                    setTimeout(fin, 5000);
                    self.load.start();
                });
            });
        }

        /* ── HUD: escalera de niveles y guirnalda de rondas ── */

        crearHud() {
            var etapas = this.etapas();
            this.estrellas = [];
            var rotulo = this.txt(62, 168, "NIVEL", 20, "#ffffff", "#3b2a6b").setDepth(D.hud);
            this.estrellas.push(rotulo);
            for (var i = 0; i < etapas.length; i++) {
                var y = 222 + i * 78;
                var c = this.add.container(62, y).setDepth(D.hud);
                var g = this.add.graphics();
                var num = this.txt(0, 0, String(i + 1), 30, "#ffffff", "#3b2a6b");
                c.add([g, num]);
                c.g = g; c.num = num; c.idx = i;
                this.estrellas.push(c);
            }
            this.pintarHud();
        }
        etapas() { return ((this.cfg.niveles && this.cfg.niveles[0] && this.cfg.niveles[0].etapas) || L.ETAPAS_DEFECTO); }
        pintarHud() {
            var self = this;
            var actual = this.rondaActual ? this.rondaActual.nivel : this.partida.nivelInicial;
            var etapas = this.etapas();
            this.estrellas.forEach(function (c) {
                if (c.idx == null) return;
                var n = c.idx + 1;
                var hecho = n < actual || (n < self.partida.nivelInicial) || !!self.nivelFinal;
                var rondasHechas = self.rondasGanadas || {};
                var parcial = (rondasHechas[n] || 0) / ((etapas[c.idx] && etapas[c.idx].rondas) || 2);
                c.g.clear();
                c.g.fillStyle(0x000000, 0.22); c.g.fillCircle(2, 4, 30);
                c.g.fillStyle(hecho ? 0xffc53d : (n === actual ? 0x7048e8 : 0x4a3d78), 1); c.g.fillCircle(0, 0, 30);
                c.g.lineStyle(5, 0xffffff, n === actual ? 1 : 0.5); c.g.strokeCircle(0, 0, 30);
                if (!hecho && parcial > 0) { c.g.fillStyle(0xffc53d, 1); c.g.fillRect(-26, 26 - 52 * parcial, 52, 52 * parcial); c.g.lineStyle(5, 0xffffff, 1); c.g.strokeCircle(0, 0, 30); }
                c.num.setText(hecho ? "★" : String(n));
                if (n === actual && !c.pulsa) { c.pulsa = true; self.tweens.add({ targets: c, scale: 1.12, duration: 650, yoyo: true, repeat: -1, ease: "Sine.easeInOut" }); }
                if (n !== actual && c.pulsa) { c.pulsa = false; self.tweens.killTweensOf(c); c.setScale(1); }
            });
        }

        crearGuirnalda() {
            var total = this.partida.rondas.length;
            this.guirnalda = this.add.container(0, 0).setDepth(D.bomb);
            var g = this.add.graphics();
            this.guirnalda.add(g);
            g.lineStyle(4, 0x3b2a1c, 0.85);
            g.beginPath();
            var x0 = 200, x1 = 1080, i;
            for (i = 0; i <= 40; i++) { var u = i / 40; var x = x0 + (x1 - x0) * u, y = 124 + 26 * Math.sin(Math.PI * u); if (!i) g.moveTo(x, y); else g.lineTo(x, y); }
            g.strokePath();
            this.bombillas = [];
            var cols = [0xff6b6b, 0xffd43b, 0x51cf66, 0x4dabf7, 0xcc5de8, 0xff922b, 0x20c997, 0xf783ac];
            for (i = 0; i < total; i++) {
                var uu = (i + 0.5) / total;
                var bx = x0 + (x1 - x0) * uu, by = 124 + 26 * Math.sin(Math.PI * uu) + 12;
                var col = cols[i % cols.length];
                var glow = this.add.image(bx, by + 6, "halo").setScale(0.7).setTint(col).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
                var bulbo = this.add.graphics();
                bulbo.fillStyle(0x3b2a1c, 1); bulbo.fillRect(bx - 4, by - 10, 8, 8);
                bulbo.fillStyle(0x6b6270, 1); bulbo.fillEllipse(bx, by + 8, 20, 26);
                this.guirnalda.add([glow, bulbo]);
                this.bombillas.push({ g: bulbo, glow: glow, x: bx, y: by, col: col, on: false });
            }
        }
        encender(i) {
            var b = this.bombillas[i];
            if (!b || b.on) return;
            b.on = true;
            b.g.clear();
            b.g.fillStyle(0x3b2a1c, 1); b.g.fillRect(b.x - 4, b.y - 10, 8, 8);
            b.g.fillStyle(b.col, 1); b.g.fillEllipse(b.x, b.y + 8, 22, 28);
            b.g.fillStyle(0xffffff, 0.7); b.g.fillEllipse(b.x - 4, b.y + 2, 6, 10);
            b.glow.setAlpha(0.55);
            this.tweens.add({ targets: b.glow, scale: { from: 1.1, to: 0.5 }, duration: 500, ease: "Back.easeOut" });
            this.chispas(b.x, b.y + 8, 8, b.col, 60);
            this.sfx("bombilla");
        }

        /* ── efectos ── */

        chispas(x, y, n, col, dist0, depth) {
            for (var i = 0; i < n; i++) {
                var a = (i / n) * Math.PI * 2 + Math.random() * 0.5, d = (dist0 || 90) * (0.6 + Math.random() * 0.7);
                var c = col != null ? col : [0xffd43b, 0xff6b6b, 0x4dabf7, 0x51cf66, 0xf783ac][i % 5];
                const st = this.add.star(x, y, 5, 4, 10, c).setDepth(depth || D.fx).setScale(0.2);
                this.tweens.add({
                    targets: st, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d + 18, scale: 1 + Math.random() * 0.5,
                    rotation: Math.random() * 3, alpha: 0, duration: 650 + Math.random() * 250, ease: "Cubic.easeOut",
                    onComplete: function () { st.destroy(); }
                });
            }
        }
        anillo(x, y, col, r1) {
            var a = this.add.image(x, y, "halo").setTint(col || 0xffffff).setBlendMode(Phaser.BlendModes.ADD).setDepth(D.fx).setScale(0.2).setAlpha(0.9);
            this.tweens.add({ targets: a, scale: r1 || 1.8, alpha: 0, duration: 650, ease: "Quad.easeOut", onComplete: function () { a.destroy(); } });
        }
        destello(x, y, col) { this.anillo(x, y, col || 0xfff0a0, 2.2); this.chispas(x, y, 12, null, 110); }

        /* ── bucle principal ── */

        async flujo() {
            var self = this;
            try {
                var rondas = this.partida.rondas;
                await this.cargar(this.idsDeRonda(rondas[0]));
                this.cargarMariposas();
                for (var i = 0; i < rondas.length; i++) {
                    var r = rondas[i];
                    this.cargar(this.idsDeRonda(rondas[Math.min(i + 1, rondas.length - 1)]));
                    await this.cargar(this.idsDeRonda(r));
                    await this.jugarRonda(r);
                    var sig = rondas[i + 1];
                    if (!sig || sig.nivel !== r.nivel) await this.subeNivel(r.nivel, !!sig);
                }
                await this.escenaFinal();
                if (this.pres) this.pres.visible(false);
                this.I.hooks.fin();
            } catch (e) {
                if (e !== "abort") console.error("[ObservaFaltante]", e);
            }
            void self;
        }

        idsDeRonda(r) {
            var ids = r.slots.map(function (s) { return s.id; });
            return ids.concat(r.pila);
        }

        async jugarRonda(r) {
            var self = this, t = this.textos();
            this.rondaActual = r;
            this.estado = L.estadoInicial(r);
            this.erroresSeguidos = 0;
            this.ayudas = 0;
            this.pintarHud();
            this.I.hooks.ronda(r);
            this.crearSlots(r);
            this.fase = "observa";
            await this.entranObjetos(r);
            this.voz(this.pick(t.observa || ["¡Observa bien!"]), "zoe", "alta");
            await this.observar(r);
            this.fase = "oscuro";
            var completada = new Promise(function (res) { self.alCompletar = res; });
            await this.travieso(r);
            await this.mostrarPila(r);
            this.fase = "busca";
            this.ultima = performance.now();
            var dicho = r.faltan.length > 1 ? t.busca2 : t.busca1;
            if (r.cambio) dicho += " " + (r.cambio.tipo === "lugar" ? t.cambioLugar : t.cambioColor);
            this.voz(dicho, "zoe", "alta");
            var acc = (this.I.hooks.acc && this.I.hooks.acc()) || {};
            if (!this.demoHecha && r.nivel === this.partida.nivelInicial && r.rondaDelNivel === 1 && acc.mostrarIntro !== false) {
                this.demoHecha = true;
                this.demostrar();
            }
            await completada;
            this.fase = "premio";
            await this.celebrarRonda(r);
        }

        /** Primera ronda: una mano enseña a arrastrar la pieza hasta el hueco. */
        async demostrar() {
            try {
                await this.T(2200);
                if (this.fase !== "busca" || this.drag) return;
                var sl = this.pendienteSlots()[0];
                var pieza = sl && this.piezas.filter(function (p) { return p.id === sl.id; })[0];
                if (pieza) { this.voz(this.textos().demoMano, "zoe", "alta"); await this.manoDemo(pieza, sl); }
            } catch (e) { /* abort */ }
        }

        /* ── la repisa ── */

        crearSlots(r) {
            var self = this;
            var S = tamObj(r.n, r.layout);
            this.S = S;
            this.slots = r.slots.map(function (s, i) {
                var x = SHELF.x + s.u * SHELF.w, y = SHELF.y + s.v * SHELF.h;
                var cont = self.add.container(x, y + S / 2 - 6).setDepth(D.slot).setAlpha(0);
                var g = self.add.graphics();
                ES.peana(g, self.esc, S * 1.08);
                cont.add(g);
                var hueco = self.add.container(x, y).setDepth(D.slot + 5).setAlpha(0);
                var halo = self.add.image(0, 0, "halo").setScale(S / 90).setTint(0xfff0a0).setBlendMode(Phaser.BlendModes.ADD);
                var aro = self.add.graphics();
                aro.lineStyle(5, 0xffe066, 0.95);
                for (var a = 0; a < 12; a++) { aro.beginPath(); aro.arc(0, 0, S * 0.5, a * 0.52, a * 0.52 + 0.3); aro.strokePath(); }
                var q = self.txt(0, 2, "?", Math.round(S * 0.62), "#fff3b0", "#a86b00");
                hueco.add([halo, aro, q]);
                hueco.aro = aro; hueco.q = q; hueco.halo = halo;
                var ring = self.add.graphics().setDepth(D.slot + 6).setAlpha(0);
                ring.lineStyle(7, 0xffffff, 1); ring.strokeCircle(x, y, S * 0.62);
                ring.lineStyle(3, 0x7048e8, 1); ring.strokeCircle(x, y, S * 0.69);
                return { i: i, x: x, y: y, S: S, cont: cont, hueco: hueco, ring: ring, id: s.id, obj: null };
            });
        }

        async entranObjetos(r) {
            var self = this;
            this.objs = [];
            this.slots.forEach(function (sl, i) {
                self.tweens.add({ targets: sl.cont, alpha: 1, duration: 350, delay: i * 110 });
                var im = self.crearImg("o_" + sl.id, sl.S, sl.x, sl.y - 70, D.obj).setAlpha(0).setScale(0.1);
                var it = { img: im, id: sl.id, enPila: false, slotIdx: sl.i, variante: false, size: sl.S, idle: false, f: Math.random() * 6 };
                sl.obj = it;
                self.objs.push(it);
                self.tweens.add({
                    targets: im, y: sl.y, alpha: 1, scale: im.k, duration: 520, delay: 200 + i * 140, ease: "Bounce.easeOut",
                    onStart: function () { self.sfx("pop"); },
                    onComplete: function () { self.destello(sl.x, sl.y + sl.S * 0.3, 0xfff0a0); it.bx = sl.x; it.by = sl.y; it.idle = true; }
                });
            });
            await this.T(300 + r.n * 140 + 700);
        }

        /* ── observación (tres estilos) ── */

        async observar(r) {
            var ms = r.observacion.ms, est = r.observacion.estilo, self = this;
            if (est === "foco") {
                var foco = this.add.image(0, 0, "halo").setTint(0xfff2a8).setBlendMode(Phaser.BlendModes.ADD).setDepth(D.obj + 1).setAlpha(0.75);
                var cono = this.add.graphics().setDepth(D.obj - 1).setBlendMode(Phaser.BlendModes.ADD);
                var por = ms / r.n;
                for (var i = 0; i < r.n; i++) {
                    var sl = this.slots[i];
                    var ob = sl.obj;
                    foco.setPosition(sl.x, sl.y).setScale(sl.S / 55);
                    cono.clear(); cono.fillStyle(0xfff2a8, 0.16); cono.fillTriangle(sl.x - 14, -10, sl.x + 14, -10, sl.x + sl.S * 0.75, sl.y + sl.S), cono.fillTriangle(sl.x - 14, -10, sl.x - sl.S * 0.75, sl.y + sl.S, sl.x + sl.S * 0.75, sl.y + sl.S);
                    this.tweens.add({ targets: ob.img, scale: ob.img.k * 1.16, duration: 260, yoyo: true, repeat: 1, ease: "Sine.easeInOut" });
                    this.mostrarEtiqueta(this.nombreDe(sl.id), sl.x, sl.y - sl.S * 0.8);
                    this.chispas(sl.x, sl.y, 6, 0xfff0a0, 50);
                    await this.T(por);
                }
                this.ocultarEtiqueta();
                foco.destroy(); cono.destroy();
            } else if (est === "reloj") {
                var t0 = performance.now();
                this.relojDatos = { t0: t0, ms: ms, x: 1204, y: 310 };
                this.sfx("tic");
                await this.T(ms);
                this.relojDatos = null; this.reloj.clear();
            } else {
                var estr = [];
                for (var k = 0; k < 3; k++) {
                    var st = this.add.star(640 + (k - 1) * 90, 506, 5, 16, 34, 0xffd43b).setDepth(D.hud).setAlpha(clase("sin-barra-tiempo") ? 0 : 1);
                    st.setStrokeStyle(5, 0xb36b00);
                    estr.push(st);
                    this.tweens.add({ targets: st, rotation: 0.15, duration: 700, yoyo: true, repeat: -1, ease: "Sine.easeInOut", delay: k * 150 });
                }
                for (var j = 0; j < 3; j++) {
                    await this.T(ms / 3);
                    this.tweens.killTweensOf(estr[j]);
                    this.tweens.add({ targets: estr[j], scale: 0, alpha: 0, duration: 380, ease: "Back.easeIn" });
                    this.sfx("tic");
                }
                estr.forEach(function (s) { s.destroy(); });
            }
            void self;
        }
        nombreDe(id) { var e = (this.cfg.elementos || {})[id]; return e ? e.nombre : id; }

        /* ── el travieso: se apaga la luz y se lleva lo que falta ── */

        async travieso(r) {
            var self = this, t = this.textos();
            var def = (this.cfg.traviesos || {})[r.travieso] || {};
            var tr = ES.travieso(this, r.travieso);
            var c = tr.cont.setDepth(D.trav).setAlpha(0);
            this.sfx("apagon");
            this.tweens.add({ targets: this.oscuro, alpha: 1, duration: 600 });
            // las peanas se ocultan también (nada delata qué falta)
            await this.T(850);
            this.voz(def.texto, "zoe", "alta");
            this.sfx(r.travieso);
            var objetivos = r.faltan.map(function (i) { return self.slots[i]; }).sort(function (a, b) { return a.x - b.x; });
            var desdeIzq = Math.random() < 0.5;
            var xIni = desdeIzq ? -190 : 1470, piso = 506;
            var yIni = { fantasma: 130, raton: piso, cuervo: -130, viento: 240 }[r.travieso];
            c.setPosition(xIni, yIni).setAlpha(1);
            if (r.travieso === "cuervo") c.x = rnd(300, 900);
            var bolsa = tr.bolsa, llevados = 0;
            this.vaTravieso = tr;
            for (var i = 0; i < objetivos.length; i++) {
                var sl = objetivos[i];
                var dir = sl.x >= c.x ? 1 : -1;
                tr.cuerpo.scaleX = dir; bolsa.x = tr.bolsaX * dir;
                if (r.travieso === "raton") {
                    await this.moverCurva(c, sl.x - 10 * dir, piso, 820, 0, 0);
                    await this.moverCurva(c, sl.x, sl.y + 10, 480, 0, -150);
                } else if (r.travieso === "cuervo") {
                    await this.moverCurva(c, sl.x, sl.y - 30, 900, dir * -180, -190);
                } else if (r.travieso === "viento") {
                    await this.moverCurva(c, sl.x, sl.y, 950, 0, -130);
                } else {
                    await this.moverCurva(c, sl.x, sl.y - 40, 1000, dir * 140, -120);
                }
                // se lo lleva
                var ob = sl.obj;
                this.chispas(sl.x, sl.y, 10, 0xffffff, 80, D.trav + 1);
                this.sfx("pop");
                if (ob) { this.objs.splice(this.objs.indexOf(ob), 1); ob.img.destroy(); sl.obj = null; }
                llevados++;
                if (r.travieso !== "viento") { bolsa.setScale(0.5 + llevados * 0.22); this.tweens.add({ targets: bolsa, scaleY: bolsa.scaleX * 1.25, duration: 160, yoyo: true }); }
                else this.anillo(sl.x, sl.y, 0xcdf2ff, 2.6);
                await this.T(260);
                if (r.travieso === "raton") await this.moverCurva(c, sl.x + 40 * dir, piso, 380, 0, -80);
            }
            // el cambio (de lugar o de color) ocurre en la oscuridad
            if (r.cambio) {
                await this.aplicarCambio(r);
                await this.T(300);
            }
            // vuelve la luz mientras el travieso escapa
            this.sfx("luz");
            this.tweens.add({ targets: this.oscuro, alpha: 0, duration: 800 });
            this.slots.forEach(function (sl2) { if (!sl2.obj) self.mostrarHueco(sl2); });
            var dirOut = desdeIzq ? 1 : -1;
            tr.cuerpo.scaleX = dirOut; bolsa.x = tr.bolsaX * dirOut;
            var salida = { fantasma: [dirOut > 0 ? 1500 : -240, 40], raton: [dirOut > 0 ? 1500 : -240, piso], cuervo: [dirOut > 0 ? 1500 : -240, -170], viento: [dirOut > 0 ? 1500 : -260, 200] }[r.travieso];
            var out = this.moverCurva(c, salida[0], salida[1], 1500, 0, -120);
            this.destruirAlTerminar(out, c, tr);
            await this.T(900);
        }

        destruirAlTerminar(p, c, tr) {
            var self = this;
            p.then(function () { if (c.active) c.destroy(); if (self.vaTravieso === tr) self.vaTravieso = null; }).catch(function () { /* noop */ });
        }

        moverCurva(c, x1, y1, ms, cdx, cdy) {
            var self = this, x0 = c.x, y0 = c.y;
            var cx = (x0 + x1) / 2 + (cdx || 0), cy = (y0 + y1) / 2 + (cdy || 0);
            var o = { p: 0 };
            return this.tw({
                targets: o, p: 1, duration: ms, ease: "Sine.easeInOut",
                onUpdate: function () {
                    var p = o.p, q = 1 - p;
                    c.x = q * q * x0 + 2 * q * p * cx + p * p * x1;
                    c.y = q * q * y0 + 2 * q * p * cy + p * p * y1;
                }
            }).then(function () { c.x = x1; c.y = y1; void self; });
        }

        async aplicarCambio(r) {
            var ca = r.cambio;
            if (ca.tipo === "lugar") {
                var A = this.slots[ca.a], B = this.slots[ca.b];
                var oa = A.obj, ob = B.obj;
                A.obj = ob; B.obj = oa;
                oa.slotIdx = ca.b; ob.slotIdx = ca.a;
                oa.img.setPosition(B.x, B.y); ob.img.setPosition(A.x, A.y);
                oa.bx = B.x; oa.by = B.y; ob.bx = A.x; ob.by = A.y;
            } else {
                var sl = this.slots[ca.slot], o = sl.obj;
                var key = this.variante(o.id, ca.tono);
                o.img.setTexture(key);
                if (!("filter" in document.createElement("canvas").getContext("2d"))) o.img.setTint(0x8fb4ff);
                o.variante = true;
            }
        }

        mostrarHueco(sl) {
            var h = sl.hueco;
            h.setAlpha(0).setScale(0.3);
            this.tweens.add({ targets: h, alpha: 1, scale: 1, duration: 500, ease: "Back.easeOut" });
            this.tweens.add({ targets: h.halo, alpha: { from: 0.4, to: 1 }, duration: 800, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
            this.tweens.add({ targets: h.q, scale: { from: 0.9, to: 1.12 }, duration: 700, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
            h.aro.rotation = 0;
            this.tweens.add({ targets: h.aro, rotation: Math.PI * 2, duration: 9000, repeat: -1 });
        }
        quitarHueco(sl) {
            var h = sl.hueco;
            this.tweens.killTweensOf([h, h.halo, h.q, h.aro]);
            this.tweens.add({ targets: h, alpha: 0, scale: 1.4, duration: 300 });
        }

        /* ── el montón de piezas ── */

        async mostrarPila(r) {
            var self = this;
            var m = r.pila.length;
            this.bandeja = this.add.container(TRAY.x, TRAY.y + 280).setDepth(D.tray);
            var g = this.add.graphics();
            ES.bandeja(g, this.esc, TRAY.w, TRAY.h);
            this.bandeja.add(g);
            this.tweens.add({ targets: this.bandeja, y: TRAY.y, duration: 520, ease: "Back.easeOut" });
            this.sfx("swooshSwitch");
            await this.T(380);
            var cols = Math.ceil(m / 2), paso = Math.min(150, (TRAY.w - 140) / cols);
            var size = m <= 8 ? 88 : (m <= 10 ? 82 : 76);
            this.piezas = [];
            r.pila.forEach(function (id, k) {
                var fila = k % 2, col = Math.floor(k / 2);
                var x = TRAY.x + TRAY.w / 2 + (col - (cols - 1) / 2) * paso + (fila ? paso * 0.3 : -paso * 0.2) + rnd(-10, 10);
                var y = TRAY.y + 64 + fila * 70 + rnd(-5, 5);
                var rot = rnd(-0.16, 0.16);
                var im = self.crearImg("o_" + id, size, x, -100, D.pila + k * 0.01).setRotation(rot).setAlpha(0);
                var sh = { img: im, id: id, enPila: true, slotIdx: -1, variante: false, size: size, idle: false, f: Math.random() * 6, ox: x, oy: y, orot: rot };
                self.piezas.push(sh);
                self.tweens.add({
                    targets: im, y: y, alpha: 1, duration: 520, delay: 120 + k * 85, ease: "Bounce.easeOut",
                    onStart: function () { if (k % 2 === 0) self.sfx("pop"); },
                    onComplete: function () { sh.bx = x; sh.by = y; sh.idle = true; }
                });
            });
            await this.T(300 + m * 85 + 450);
        }

        /* ── arrastrar y soltar ── */

        buscar(x, y) {
            var mejor = null, md = 1e9;
            var lista = this.piezas.concat(this.objs);
            lista.forEach(function (it) {
                if (!it.img || !it.img.active || it.fijo) return;
                var d = dist(x, y, it.img.x, it.img.y);
                if (d <= it.size * 0.58 && d < md) { md = d; mejor = it; }
            });
            return mejor;
        }

        alBajar(p) {
            if (this.fase !== "busca" || this.drag || this.muerto) return;
            var w = this.aMundo(p);
            var it = this.buscar(w.x, w.y);
            if (!it) return;
            this.ultima = performance.now();
            this.tweens.killTweensOf(it.img);
            it.idle = false;
            this.drag = { it: it, dx: it.img.x - w.x, dy: it.img.y - w.y, ox: it.img.x, oy: it.img.y, orot: it.img.rotation || 0, cand: null, vx: 0 };
            it.img.setDepth(D.drag).setRotation(0);
            this.tweens.add({ targets: it.img, scale: it.img.k * 1.14, duration: 120, ease: "Back.easeOut" });
            this.sombraDrag.setVisible(true).setPosition(it.img.x + 6, it.img.y + it.size * 0.45).setScale(it.size / 100);
            this.mostrarEtiqueta(this.nombreDe(it.id), it.img.x, it.img.y - it.size * 0.85);
            this.sfx("agarrar");
        }

        alMover(p) {
            if (!this.drag) return;
            var w = this.aMundo(p), d = this.drag, im = d.it.img;
            var nx = w.x + d.dx, ny = w.y + d.dy;
            d.vx = nx - im.x;
            im.setPosition(nx, ny);
            im.rotation += ((Phaser.Math.Clamp(d.vx * 0.012, -0.3, 0.3)) - im.rotation) * 0.3;
            this.sombraDrag.setPosition(nx + 6, ny + d.it.size * 0.45);
            this.nombreTag.setPosition(nx, ny - d.it.size * 0.85);
            var cand = this.slotCercano(nx, ny, d.it);
            if (cand !== d.cand) {
                if (d.cand) this.tweens.add({ targets: d.cand.ring, alpha: 0, duration: 120 });
                if (cand) this.tweens.add({ targets: cand.ring, alpha: 1, duration: 120 });
                d.cand = cand;
            }
        }

        slotCercano(x, y, it) {
            var mejor = null, md = 1e9, self = this;
            this.slots.forEach(function (sl) {
                if (it.slotIdx === sl.i) return;
                var d = dist(x, y, sl.x, sl.y);
                if (d < sl.S * 0.8 && d < md) { md = d; mejor = sl; }
            });
            void self;
            return mejor;
        }

        alSoltar() {
            if (!this.drag) return;
            var d = this.drag;
            this.drag = null;
            this.sombraDrag.setVisible(false);
            this.ocultarEtiqueta();
            this.slots.forEach(function (sl) { sl.ring.setAlpha(0); });
            var it = d.it, im = it.img;
            this.ultima = performance.now();
            var cand = this.slotCercano(im.x, im.y, it);
            if (!cand) { this.volver(it, d, false); return; }
            var estaBien = !it.enPila && this.rondaActual.slots[it.slotIdx] && this.rondaActual.slots[it.slotIdx].id === it.id && !this.estado.slots[it.slotIdx].variante;
            if (estaBien) { this.volver(it, d, false); return; }
            var res = L.intentar(this.rondaActual, this.estado, { de: it.enPila ? "pila" : "slot", id: it.id, desde: it.slotIdx, hacia: cand.i });
            if (res.tipo === "no") { this.fallo(it, d, cand, res.razon); return; }
            this.erroresSeguidos = 0;
            this.acierto(it, cand, res);
        }

        /** La pieza regresa donde estaba (sin castigo). */
        volver(it, d, rebote) {
            var im = it.img;
            var self = this;
            var depth = it.enPila ? D.pila : D.obj;
            this.tweens.add({
                targets: im, x: d.ox, y: d.oy, rotation: d.orot, scale: im.k, duration: rebote ? 480 : 300, ease: rebote ? "Back.easeOut" : "Cubic.easeOut",
                onComplete: function () { if (!im.active) return; im.setDepth(depth); it.bx = d.ox; it.by = d.oy; it.idle = true; self.ultima = performance.now(); }
            });
        }

        fallo(it, d, sl, razon) {
            var t = this.textos(), self = this;
            this.errores++;
            this.erroresSeguidos++;
            this.sfx("boing");
            this.reaccion("Decir_no", 1400);
            this.volver(it, d, true);
            this.tweens.add({ targets: sl.cont, x: sl.x + 7, duration: 55, yoyo: true, repeat: 3, onComplete: function () { sl.cont.x = sl.x; } });
            this.tweens.add({ targets: sl.ring, alpha: { from: 0.9, to: 0 }, duration: 300 });
            var lista = razon === "otroHueco" ? t.errorOtroHueco : (razon === "ajeno" ? t.errorAjeno : null);
            var ahora = performance.now();
            if (lista && ahora - (this.ultimoErrorVoz || 0) > 4500) { this.ultimoErrorVoz = ahora; this.voz(this.pick(lista), "zeus"); }
            if (this.erroresSeguidos >= 3) { this.erroresSeguidos = 0; this.ayudar(true); }
            void self;
        }

        acierto(it, sl, res) {
            var self = this, t = this.textos(), im = it.img;
            var ob = sl.obj;
            this.sfx("encaja");
            this.reaccion("Celebrar", 1800);
            if (res.tipo === "encaja") {
                this.quitarHueco(sl);
                this.piezas.splice(this.piezas.indexOf(it), 1);
                this.objs.push(it);
                it.enPila = false; it.slotIdx = sl.i; it.size = sl.S; sl.obj = it;
                var nk = sl.S / (Math.max(im.width, im.height) || 256);
                this.tweens.add({
                    targets: im, x: sl.x, y: sl.y, rotation: 0, scale: nk, duration: 260, ease: "Back.easeOut",
                    onComplete: function () { im.setDepth(D.obj); it.bx = sl.x; it.by = sl.y; it.idle = true; }
                });
                this.rescalar(it, sl.S);
                this.hallados.push(it.id);
            } else if (res.tipo === "restaura") {
                this.piezas.splice(this.piezas.indexOf(it), 1);
                this.objs.splice(this.objs.indexOf(ob), 1);
                this.tweens.add({ targets: ob.img, x: ob.img.x + 120, y: ob.img.y - 160, rotation: 2, alpha: 0, scale: 0.2, duration: 500, ease: "Cubic.easeIn", onComplete: function () { ob.img.destroy(); } });
                this.objs.push(it);
                it.enPila = false; it.slotIdx = sl.i; it.size = sl.S; sl.obj = it;
                this.rescalar(it, sl.S);
                this.tweens.add({ targets: im, x: sl.x, y: sl.y, rotation: 0, scale: it.img.k, duration: 280, ease: "Back.easeOut", onComplete: function () { im.setDepth(D.obj); it.bx = sl.x; it.by = sl.y; it.idle = true; } });
            } else {
                // intercambia: el objeto soltado y el que estaba en el destino cambian de puesto
                var origen = this.slots[it.slotIdx];
                var otro = sl.obj;
                origen.obj = otro; sl.obj = it;
                otro.slotIdx = origen.i; it.slotIdx = sl.i;
                this.tweens.killTweensOf(otro.img);
                otro.idle = false;
                this.tweens.add({ targets: otro.img, x: origen.x, y: origen.y, duration: 380, ease: "Sine.easeInOut", onComplete: function () { otro.bx = origen.x; otro.by = origen.y; otro.idle = true; } });
                this.tweens.add({ targets: im, x: sl.x, y: sl.y, rotation: 0, scale: im.k, duration: 300, ease: "Back.easeOut", onComplete: function () { im.setDepth(D.obj); it.bx = sl.x; it.by = sl.y; it.idle = true; } });
            }
            this.destello(sl.x, sl.y, 0xfff0a0);
            this.tweens.add({ targets: sl.cont, scaleY: 0.9, duration: 90, yoyo: true });
            this.vivo.reaccion && this.vivo.reaccion(sl.x, sl.y);
            this.sfx("shineBloom");
            var quedan = L.pendientes(this.rondaActual, this.estado);
            if (res.completo) { if (this.alCompletar) { var f = this.alCompletar; this.alCompletar = null; setTimeout(f, 700); this.fase = "premio"; } }
            else this.voz(this.pick(quedan > 0 && res.tipo === "encaja" ? (t.aciertoParcial || t.acierto) : t.acierto));
        }

        rescalar(it, size) {
            it.size = size;
            it.img.k = size / (Math.max(it.img.width, it.img.height) || 256);
        }

        /* ── ayudas ── */

        pendienteSlots() {
            var self = this;
            return this.slots.filter(function (sl) { var a = self.estado.slots[sl.i]; return a.actual !== sl.id || a.variante; });
        }

        ayudar(fuerte) {
            var pend = this.pendienteSlots();
            if (!pend.length) return;
            this.ayudas++;
            var sl = pend[0], t = this.textos();
            this.voz(this.pick(t.pista || ["¡Mira cómo brilla!"]));
            this.sfx("tic");
            var lugarCambio = this.rondaActual.cambio && this.rondaActual.cambio.tipo === "lugar" && this.estado.slots[sl.i].actual !== null && this.estado.slots[sl.i].actual !== sl.id;
            if (lugarCambio) {
                [sl, this.slots[this.rondaActual.cambio.b === sl.i ? this.rondaActual.cambio.a : this.rondaActual.cambio.b]].forEach(function (s, k) {
                    if (s && s.obj) { this.tweens.add({ targets: s.obj.img, angle: { from: -10, to: 10 }, duration: 140, yoyo: true, repeat: 3, onComplete: function () { s.obj.img.angle = 0; } }); }
                }, this);
                return;
            }
            this.anillo(sl.x, sl.y, 0xffe066, 2.8);
            this.tweens.add({ targets: sl.hueco, scale: 1.3, duration: 260, yoyo: true, repeat: 2 });
            var pieza = this.piezas.filter(function (p) { return p.id === sl.id; })[0];
            if (pieza && pieza.img.active) {
                this.tweens.killTweensOf(pieza.img);
                pieza.idle = false;
                this.tweens.add({ targets: pieza.img, y: pieza.oy - 26, duration: 220, yoyo: true, repeat: 2, ease: "Quad.easeOut", onComplete: function () { pieza.idle = true; } });
                this.anillo(pieza.img.x, pieza.img.y, 0xffffff, 1.6);
                if (fuerte || this.ayudas >= 2) this.manoDemo(pieza, sl);
            }
        }

        /** Mano que enseña el gesto: sale de la pieza y la lleva hasta el hueco. */
        async manoDemo(pieza, sl) {
            if (this.mano || !pieza || !pieza.img.active) return;
            var self = this;
            var mano = this.add.container(pieza.img.x + 14, pieza.img.y + 12).setDepth(D.drag + 20).setAlpha(0);
            var g = this.add.graphics();
            g.fillStyle(0x000000, 0.25); g.fillCircle(3, 5, 26);
            g.fillStyle(0xffffff, 0.92); g.fillCircle(0, 0, 26);
            g.lineStyle(6, 0x4dabf7, 1); g.strokeCircle(0, 0, 26);
            g.fillStyle(0x4dabf7, 1); g.fillCircle(0, 0, 8);
            mano.add(g);
            var copia = this.crearImg(pieza.img.texture.key, pieza.size, pieza.img.x, pieza.img.y, D.drag + 15).setAlpha(0);
            this.mano = mano;
            try {
                await this.tw({ targets: mano, alpha: 1, duration: 250 });
                await this.tw({ targets: mano, scale: 0.8, duration: 150 });
                copia.setAlpha(0.8);
                var o = { p: 0 }, x0 = pieza.img.x, y0 = pieza.img.y;
                await this.tw({
                    targets: o, p: 1, duration: 1300, ease: "Sine.easeInOut",
                    onUpdate: function () {
                        var q = 1 - o.p;
                        var cx = (x0 + sl.x) / 2, cy = Math.min(y0, sl.y) - 70;
                        var x = q * q * x0 + 2 * q * o.p * cx + o.p * o.p * sl.x, y = q * q * y0 + 2 * q * o.p * cy + o.p * o.p * sl.y;
                        mano.setPosition(x + 14, y + 12); copia.setPosition(x, y);
                    }
                });
                this.anillo(sl.x, sl.y, 0x4dabf7, 1.8);
                await this.tw({ targets: [mano, copia], alpha: 0, duration: 350 });
            } catch (e) { /* abort */ }
            mano.destroy(); copia.destroy(); this.mano = null;
            void self;
        }

        /* ── fin de ronda y de nivel ── */

        async celebrarRonda(r) {
            var self = this, t = this.textos();
            this.rondasGanadas = this.rondasGanadas || {};
            this.rondasGanadas[r.nivel] = (this.rondasGanadas[r.nivel] || 0) + 1;
            this.encender(r.numero - 1);
            this.sfx("tadaaZip");
            this.voz(this.pick(t.rondaLista || ["¡Ronda lista!"]), "zoe", "alta");
            this.objs.forEach(function (it, i) {
                self.tweens.add({ targets: it.img, y: it.img.y - 34, duration: 220, yoyo: true, delay: i * 90, ease: "Quad.easeOut" });
                self.chispas(it.img.x, it.img.y, 6, null, 70);
            });
            this.slots.forEach(function (sl) { self.anillo(sl.x, sl.y, 0xfff0a0, 2); });
            this.pen.setFillStyle(0x0a0f2a, Math.max(PENUMBRA[Math.min(this.nivelesHechos + 1, 4)] || 0, this.pen.fillAlpha - 0.03));
            this.pintarHud();
            await this.T(1300);
            // la repisa y el montón se retiran
            this.objs.forEach(function (it, i) { self.tweens.add({ targets: it.img, y: it.img.y - 60, alpha: 0, scale: 0.1, duration: 420, delay: i * 70, ease: "Back.easeIn" }); });
            this.slots.forEach(function (sl) { self.tweens.add({ targets: [sl.cont], alpha: 0, duration: 400 }); });
            this.piezas.forEach(function (p, i) { self.tweens.add({ targets: p.img, y: p.img.y + 220, alpha: 0, duration: 380, delay: i * 25 }); });
            this.tweens.add({ targets: this.bandeja, y: TRAY.y + 300, duration: 450, ease: "Back.easeIn" });
            this.sfx("swooshSwitch");
            await this.T(850);
            this.limpiarRonda();
        }

        limpiarRonda() {
            this.objs.forEach(function (it) { if (it.img && it.img.active) it.img.destroy(); });
            this.piezas.forEach(function (it) { if (it.img && it.img.active) it.img.destroy(); });
            this.slots.forEach(function (sl) { [sl.cont, sl.hueco, sl.ring].forEach(function (o) { if (o && o.active) o.destroy(); }); });
            if (this.bandeja && this.bandeja.active) this.bandeja.destroy();
            this.objs = []; this.piezas = []; this.slots = [];
            this.oscuro.setAlpha(0);
        }

        async subeNivel(nivel, hayMas) {
            var self = this, t = this.textos();
            this.nivelesHechos = nivel;
            this.vida.nivel = Math.min(4, nivel);
            this.pintarHud();
            this.sfx("recompensa");
            this.voz(this.pick(t.nivelLista || ["¡Nivel completado!"]), "zoe", "alta");
            if (!hayMas) return;
            var ban = this.add.container(640, 330).setDepth(D.fx + 10).setScale(0.2).setAlpha(0);
            var g = this.add.graphics();
            g.fillStyle(0x000000, 0.25); g.fillRoundedRect(-260, -66, 520, 150, 28);
            g.fillStyle(0x7048e8, 1); g.fillRoundedRect(-260, -76, 520, 150, 28);
            g.fillStyle(0xffffff, 0.2); g.fillRoundedRect(-250, -70, 500, 42, 20);
            g.lineStyle(6, 0xffd43b, 1); g.strokeRoundedRect(-260, -76, 520, 150, 28);
            var et = this.etapas()[nivel] || {};
            ban.add([g, this.txt(0, -34, "¡NIVEL " + nivel + " LISTO!", 46, "#ffffff", "#3b2a6b"), this.txt(0, 24, et.recompensa || "", 26, "#ffe066", "#3b2a6b")]);
            this.tweens.add({ targets: ban, scale: 1, alpha: 1, duration: 450, ease: "Back.easeOut" });
            var est = this.add.star(640, 250, 5, 28, 62, 0xffd43b).setStrokeStyle(6, 0xb36b00).setDepth(D.fx + 9).setScale(0.1);
            this.tweens.add({ targets: est, scale: 1, rotation: Math.PI * 2, duration: 700, ease: "Back.easeOut" });
            this.destello(640, 330, 0xfff0a0);
            // el lugar "despierta"
            this.tweens.add({ targets: this.pen, fillAlpha: PENUMBRA[Math.min(nivel, 4)], duration: 1200 });
            this.agregarMariposas(nivel === 1 ? 2 : (nivel === 2 ? 3 : 4));
            for (var i = 0; i < 12; i++) setTimeout(function () { if (!self.muerto) self.destello(rnd(200, 1080), rnd(170, 420), null); }, i * 160);
            await this.T(2600);
            this.tweens.add({ targets: [ban, est], alpha: 0, scale: 0.4, duration: 350, onComplete: function () { ban.destroy(); est.destroy(); } });
            await this.T(450);
        }

        agregarMariposas(n) {
            for (var i = 0; i < n; i++) {
                var k = "mar" + (1 + ((this.mariposas.length + i) % 5));
                if (!this.textures.exists(k)) continue;
                var im = this.add.image(rnd(-60, 1340), rnd(160, 520), k).setDepth(D.mar);
                var tam = rnd(36, 54);
                im.base = tam / 160;
                im.setScale(im.base);
                im.d = { cx: rnd(140, 1140), cy: rnd(190, 500), ax: rnd(120, 340), ay: rnd(40, 110), fx: rnd(0.0003, 0.0006), fy: rnd(0.0004, 0.0008), ph: rnd(0, 6), fl: rnd(0, 6) };
                this.mariposas.push(im);
            }
        }

        /* ── escena final: la gran inauguración ── */

        async escenaFinal() {
            var self = this, t = this.textos();
            this.fase = "final";
            this.pjFijo = "Celebrar";
            this.pjActualizar();
            this.nivelFinal = true;
            this.pintarHud();
            this.limpiarRonda();
            this.vida.nivel = 4;
            this.tweens.add({ targets: this.pen, fillAlpha: 0, duration: 1000 });
            this.agregarMariposas(6);
            for (var b = 0; b < this.bombillas.length; b++) this.encender(b);
            this.sfx("fanfarria");
            this.voz(t.finalEscena, "zoe", "alta");
            var ids = this.hallados.slice(0, 12);
            await this.cargar(ids);
            var filas = ids.length > 6 ? 2 : 1, porFila = Math.ceil(ids.length / filas);
            var S = ids.length > 8 ? 84 : 100, paso = Math.min(150, (SHELF.w - 40) / porFila);
            var items = [];
            ids.forEach(function (id, k) {
                var f = Math.floor(k / porFila), c = k % porFila, enFila = Math.min(porFila, ids.length - f * porFila);
                var x = 640 + (c - (enFila - 1) / 2) * paso, y = (filas === 1 ? 300 : 236 + f * 160);
                var cont = self.add.container(x, y + S / 2 - 6).setDepth(D.slot);
                var g = self.add.graphics(); ES.peana(g, self.esc, S * 1.1); cont.add(g);
                var im = self.crearImg("o_" + id, S, x, y - 120, D.obj).setAlpha(0).setScale(0.1);
                items.push({ im: im, x: x, y: y, cont: cont, S: S });
                self.tweens.add({
                    targets: im, y: y, alpha: 1, scale: im.k, duration: 520, delay: 300 + k * 160, ease: "Bounce.easeOut",
                    onStart: function () { self.sfx("pop"); }, onComplete: function () { self.destello(x, y, null); }
                });
            });
            await this.T(500 + ids.length * 160);
            // foco giratorio, cartel y fuegos artificiales
            var cartel = this.add.container(640, 584).setDepth(D.fx + 5).setScale(0.2).setAlpha(0);
            var cg = this.add.graphics();
            cg.fillStyle(0x000000, 0.25); cg.fillRoundedRect(-380, -50, 760, 120, 26);
            cg.fillStyle(0xe03131, 1); cg.fillRoundedRect(-380, -60, 760, 120, 26);
            cg.fillStyle(0xffffff, 0.2); cg.fillRoundedRect(-370, -54, 740, 34, 18);
            cg.lineStyle(7, 0xffd43b, 1); cg.strokeRoundedRect(-380, -60, 760, 120, 26);
            cartel.add([cg, this.txt(0, 0, NOMBRES_FINAL[this.esc] || "¡INAUGURADO!", 64, "#ffffff", "#7d0c0c")]);
            this.tweens.add({ targets: cartel, scale: 1, alpha: 1, duration: 600, ease: "Back.easeOut" });
            this.sfx("recompensa");
            this.confeti();
            for (var f2 = 0; f2 < 9; f2++) (function (n) {
                setTimeout(function () { if (!self.muerto) self.fuego(rnd(200, 1080), rnd(150, 330)); }, 300 + n * 520);
            })(f2);
            items.forEach(function (o, k) {
                self.tweens.add({ targets: o.im, y: o.y - 22, duration: 420, yoyo: true, repeat: -1, delay: k * 110, ease: "Sine.easeInOut" });
            });
            await this.T(5600);
        }

        fuego(x, y) {
            var col = this.pick([0xffd43b, 0xff6b6b, 0x4dabf7, 0x51cf66, 0xf783ac, 0xffffff]);
            this.sfx("pop");
            this.anillo(x, y, col, 3.4);
            for (var i = 0; i < 22; i++) {
                var a = (i / 22) * Math.PI * 2, d = rnd(90, 160);
                const s = this.add.image(x, y, "halo").setTint(col).setBlendMode(Phaser.BlendModes.ADD).setScale(0.22).setDepth(D.fx);
                this.tweens.add({ targets: s, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d + 60, alpha: 0, scale: 0.05, duration: 1100, ease: "Cubic.easeOut", onComplete: function () { s.destroy(); } });
            }
        }

        confeti() {
            var cols = [0xff6b6b, 0xffd43b, 0x51cf66, 0x4dabf7, 0xcc5de8, 0xff922b];
            for (var i = 0; i < 70; i++) {
                const r = this.add.rectangle(rnd(40, 1240), rnd(-200, -20), rnd(10, 18), rnd(6, 11), cols[i % cols.length]).setDepth(D.fx + 2).setRotation(rnd(0, 3));
                this.tweens.add({
                    targets: r, y: 760, x: r.x + rnd(-120, 120), rotation: r.rotation + rnd(4, 9), duration: rnd(2600, 4600), delay: rnd(0, 1800),
                    onComplete: function () { r.destroy(); }
                });
            }
        }

        /* ── cada cuadro ── */

        update(time, delta) {
            if (this.muerto) return;
            if (this.vivo) this.vivo.animar(time, delta, this.vida);
            // idle de los objetos del estante y del montón
            var ocultas = clase("sin-animaciones");
            var animar = function (it) {
                if (!it.idle || !it.img.active || ocultas) return;
                it.img.y = it.by + Math.sin(time / 650 + it.f) * 3;
                it.img.rotation = (it.orot || 0) + Math.sin(time / 900 + it.f) * 0.03;
            };
            this.objs.forEach(animar);
            this.piezas.forEach(animar);
            // travieso: animación propia
            if (this.vaTravieso) this.vaTravieso.animar(time);
            // reloj del estilo de observación
            if (this.relojDatos) this.pintarReloj(time);
            // mariposas
            for (var i = 0; i < this.mariposas.length; i++) {
                var m = this.mariposas[i], d = m.d;
                var x = d.cx + Math.sin(time * d.fx + d.ph) * d.ax, y = d.cy + Math.sin(time * d.fy + d.ph * 1.7) * d.ay;
                m.rotation = Math.sin(time * d.fx * 2 + d.ph) * 0.3;
                m.setPosition(x, y);
                m.scaleX = m.base * (0.35 + 0.65 * Math.abs(Math.sin(time / 70 + d.fl)));
                m.scaleY = m.base;
            }
            // ayuda si el niño se queda quieto
            if (this.fase === "busca" && !this.drag && !this.mano) {
                var espera = this.ayudas === 0 ? 11000 : 9000;
                if (performance.now() - this.ultima > espera) { this.ultima = performance.now(); this.ayudar(false); }
            }
        }

        pintarReloj(time) {
            var d = this.relojDatos, g = this.reloj;
            g.clear();
            if (clase("sin-barra-tiempo")) return;
            var p = Math.min(1, (performance.now() - d.t0) / d.ms);
            g.fillStyle(0x000000, 0.25); g.fillCircle(d.x + 3, d.y + 5, 46);
            g.fillStyle(0xffffff, 1); g.fillCircle(d.x, d.y, 44);
            g.lineStyle(8, 0xdee2e6, 1); g.strokeCircle(d.x, d.y, 38);
            var ini = -Math.PI / 2, fin = ini + Math.PI * 2 * (1 - p);
            g.lineStyle(10, p > 0.75 ? 0xff6b6b : 0x51cf66, 1);
            g.beginPath();
            for (var a = ini; a <= fin; a += 0.08) { var x = d.x + Math.cos(a) * 38, y = d.y + Math.sin(a) * 38; if (a === ini) g.moveTo(x, y); else g.lineTo(x, y); }
            g.strokePath();
            g.fillStyle(0x495057, 1); g.fillCircle(d.x, d.y, 6);
            void time;
        }

        destroyAll() { this.muerto = true; }
    }

    /* ───────────────────────────── API pública ───────────────────────────── */

    var Juego = {
        /**
         * @param o {parent, config, partida, hooks:{decir(texto, voz), sfx(nombre), ronda(r), fin()}}
         */
        montar: function (o) {
            this.destruir();
            return new Promise(function (resolve, reject) {
                if (!global.Phaser) { reject(new Error("Phaser no está cargado")); return; }
                inst = { config: o.config, partida: o.partida, hooks: o.hooks, scene: null, game: null };
                inst.listo = function (sc) { inst.scene = sc; resolve(sc); };
                try {
                    var host = global.PedniaPhaserHost;
                    var cfg = {
                        type: Phaser.AUTO,
                        parent: o.parent,
                        width: Math.max(320, o.parent.clientWidth || global.innerWidth || 1280),
                        height: Math.max(240, o.parent.clientHeight || global.innerHeight || 720),
                        backgroundColor: "#101626",
                        audio: { noAudio: true },
                        scene: [Escena],
                        scale: { mode: Phaser.Scale.RESIZE, autoCenter: Phaser.Scale.CENTER_BOTH },
                        render: { antialias: true }
                    };
                    inst.game = host ? host.crear(cfg) : new Phaser.Game(cfg);
                    if (!inst.game) reject(new Error("No se pudo crear Phaser.Game"));
                } catch (e) { reject(e); }
            });
        },
        destruir: function () {
            if (!inst) return;
            try { if (inst.scene) inst.scene.muerto = true; } catch (e) { /* noop */ }
            try { if (global.PedniaPhaserHost) global.PedniaPhaserHost.destruirJuego(); else if (inst.game) inst.game.destroy(true); } catch (e) { /* noop */ }
            inst = null;
        },
        /** Estado legible para pruebas: fase, ronda, y coordenadas de pantalla de lo que hay que arrastrar. */
        presentador: function (estado) {
            var sc = inst && inst.scene;
            if (sc && sc.presentador) sc.presentador(estado);
        },
        info: function () {
            var sc = inst && inst.scene;
            if (!sc) return null;
            var r = sc.rondaActual;
            var out = { fase: sc.fase, escenario: sc.esc, ronda: r ? r.numero : 0, nivel: r ? r.nivel : 0, travieso: r ? r.travieso : null, observacion: r ? r.observacion : null, cambio: r ? r.cambio : null, errores: sc.errores, hallados: sc.hallados.slice() };
            if (r && sc.estado) {
                out.pendientes = L.pendientes(r, sc.estado);
                out.tareas = [];
                sc.slots.forEach(function (sl) {
                    var a = sc.estado.slots[sl.i];
                    if (a.actual === sl.id && !a.variante) return;
                    var origen = null;
                    var pieza = sc.piezas.filter(function (p) { return p.id === sl.id && p.img.active; })[0];
                    if (a.actual === null || a.variante) origen = pieza ? sc.aPantalla(pieza.img.x, pieza.img.y) : null;
                    else { var s2 = sc.slots.filter(function (z) { return z.obj && z.obj.id === sl.id; })[0]; origen = s2 ? sc.aPantalla(s2.x, s2.y) : null; }
                    out.tareas.push({ id: sl.id, slot: sl.i, desde: origen, hacia: sc.aPantalla(sl.x, sl.y), tipo: a.actual === null ? "falta" : (a.variante ? "color" : "lugar") });
                });
                out.pila = r.pila.slice();
                out.faltan = r.faltan.map(function (i) { return r.slots[i].id; });
                out.mostrados = r.slots.map(function (s) { return s.id; });
            }
            return out;
        }
    };

    global.ObservaFaltante = Juego;
})(window);
