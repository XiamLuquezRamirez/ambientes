/**
 * EscenaTaller — reto 3 del Taller de restauración y texturas: «¡Frotado artístico de la naturaleza!» (Phaser 4).
 *
 * Misma base que los retos 1 y 2 (mundo de 720 de alto con ancho 960..1700, cinta de 5 bandejas abajo, lupa que
 * vuela a la muestra tocada, robots ayudantes, `animar` con respaldo por tiempo y las mismas coordenadas para que
 * script.js coloque a Zoe y Zeus). Lo propio es la estación de arte y naturaleza: ventana con paisaje vivo, árbol
 * dentro del taller, galería de marcos en la pared, panel de texturas, estante con libros, frascos, macetas,
 * crayones, la mesa de arte con su hoja y el libro de texturas de Zeus.
 *
 * Este archivo es el núcleo (taller, bandejas, lupa, entrada, piezas que viajan, fondo vivo). La hoja y las cuatro
 * mecánicas (frotar, estampar, emparejar, portada), el enmarcado y las demos están en escena-obra.js, que añade
 * métodos al mismo prototipo usando EscenaTallerInterno.
 *
 * Eventos (EscenaTaller.al): explora {id, primera, correcta}, rechazo {id, huella, zona, liso}, descubierto {id},
 * preparado, trabajo {p, estado}, tinta {tinta}, sello {i, lista, sinTinta}, encaje {huella, id, quedan},
 * zona {zona, id}, liso, completo, toqueVacio, fuera, ayuda {veces}, arrastre {id}, estado, sonido (nombre).
 */
(function (global) {
    "use strict";

    var Phaser = global.Phaser;
    var R = global.ReglasTaller;
    var A = global.ArteDibujos;
    var H = 720;
    var W = 1280;
    var FUENTE = "Fredoka, 'Arial Rounded MT Bold', Arial, sans-serif";

    /** Estado compartido con escena-obra.js. */
    var S = { cfg: null, retos: [], nivel: 0, reto: {}, materiales: {} };
    var el = null, juego = null, escena = null, espera = null;
    var escalaPantalla = 1;
    var cb = {};

    function emitir(n, d) {
        if (!cb[n]) return;
        try { cb[n](d); } catch (e) { console.error("[Taller] evento " + n, e); }
    }
    function sonar(n) { emitir("sonido", n); }

    function ponerNivel(n) {
        S.nivel = Math.max(0, Math.min(S.retos.length - 1, n || 0));
        S.reto = S.retos[S.nivel] || {};
    }
    function mecanica() { return S.reto.mecanica || "frotar"; }

    var tVibra = 0;
    /** Vibración háptica breve, solo si el navegador la admite y no muy seguida. */
    function vibrar(patron) {
        if (!S.cfg || (S.cfg.juego && S.cfg.juego.vibracion === false)) return false;
        var nav = global.navigator;
        if (!nav || typeof nav.vibrate !== "function" || !patron) return false;
        if (nav.userActivation && !nav.userActivation.hasBeenActive) return false;
        var ahora = Date.now();
        if (ahora - tVibra < 260) return false;
        tVibra = ahora;
        try { return nav.vibrate(patron); } catch (e) { return false; }
    }

    function lerp(a, b, t) { return a + (b - a) * t; }
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function hex(s) { var n = parseInt(String(s).replace("#", ""), 16); return isFinite(n) ? n : 0xffffff; }

    // ------------------------------------------------------------------ horno: dibujos fijos en una textura

    var contadorHorno = 0;
    function lapiz(scene) {
        if (!scene.__lapiz) scene.__lapiz = scene.make.graphics({ x: 0, y: 0 }, false);
        return scene.__lapiz;
    }

    /**
     * Phaser 4 vuelve a teselar cada Graphics en cada cuadro: lo que cambia poco (el fondo, la hoja con su
     * dibujo) se pinta una vez en una DynamicTexture y se muestra como imagen. Región (x0, y0, w, h) del mundo.
     */
    function Horno(scene, x0, y0, w, h, prof) {
        this.scene = scene;
        this.key = "horno-arte-" + (contadorHorno++);
        this.x0 = Math.floor(x0); this.y0 = Math.floor(y0);
        this.w = Math.max(2, Math.ceil(w)); this.h = Math.max(2, Math.ceil(h));
        this.dt = scene.textures.addDynamicTexture(this.key, this.w, this.h);
        this.img = scene.add.image(this.x0, this.y0, this.key).setOrigin(0, 0);
        if (prof != null) this.img.setDepth(prof);
    }
    /** fn(g) dibuja en coordenadas del mundo (o locales con `local`); reemplaza el contenido. */
    Horno.prototype.pintar = function (fn, local) {
        var g = lapiz(this.scene);
        g.clear();
        fn(g);
        this.dt.clear();
        this.dt.draw(g, local ? 0 : -this.x0, local ? 0 : -this.y0);
        if (this.dt.render) this.dt.render();
        g.clear();
        return this.img;
    };
    Horno.prototype.vaciar = function () { this.dt.clear(); if (this.dt.render) this.dt.render(); };
    Horno.prototype.destruir = function () {
        this.img.destroy();
        if (this.scene.textures.exists(this.key)) this.scene.textures.remove(this.key);
    };

    // ------------------------------------------------------------------ distribución

    function calcularLayout(w) {
        var L = { W: w, H: H, piso: 566 };
        L.zoeX = clamp(w * 0.075, 72, 120);
        L.zeusX = w - clamp(w * 0.075, 72, 120);
        var izq = L.zoeX + 132, der = L.zeusX - 132;
        L.izq = izq; L.der = der;
        var cx = w / 2;
        var pw = Math.round(clamp((der - izq) * 0.8, 420, 620));
        var ph = Math.round(Math.min(262, pw * 0.56));
        var P = { x0: Math.round(cx - pw / 2), y0: 204, w: pw, h: ph };
        P.x1 = P.x0 + pw; P.y1 = P.y0 + ph; P.cx = P.x0 + pw / 2; P.cy = P.y0 + ph / 2;
        L.papel = P;
        L.mesa = { xb0: P.x0 - 62, xb1: P.x1 + 62, xf0: P.x0 - 92, xf1: P.x1 + 92, y0: 186, y1: 516, faldon: 24 };
        L.tampon = { x: P.x0 + 92, y: P.y1 + 25, w: 150, h: 40 };
        L.reposo = { x: P.x1 - 64, y: P.y1 + 22 };
        L.caja = [];
        for (var c = 0; c < 4; c++) L.caja.push({ x: P.cx + (c - 1.5) * 96, y: P.y1 + 25 });
        var sp = clamp((der - izq) / 4.1, 118, 168);
        L.galeria = [];
        for (var i = 0; i < 4; i++) L.galeria.push({ x: cx + (i - 1.5) * sp, y: 120, w: 104, h: 72 });
        L.lamparas = [{ x: cx - sp, y: 58 }, { x: cx + sp, y: 58 }];
        var izqGal = L.galeria[0].x - 62, derGal = L.galeria[3].x + 62;
        L.ventana = { x0: 22, x1: Math.max(140, Math.min(izqGal - 110, izq - 60)), y0: 56, y1: 178 };
        L.arbol = { x: (L.ventana.x1 + izqGal) / 2, y: 118, r: clamp((izqGal - L.ventana.x1) / 2.2, 32, 66) };
        L.corcho = { x0: derGal + 22, x1: w - 24, y0: 54, y1: 132 };
        L.repisa = { x0: derGal + 10, x1: w - 14, y: 186 };
        L.atril = { x: Math.min(P.x1 + 66, L.zeusX - 110), y: 250 };
        L.robots = [{ x: P.x0 - 40, y: P.y1 + 48, cerca: P.x0 + 20 }, { x: L.repisa.x0 + 28, y: L.repisa.y, cerca: L.repisa.x0 + 8 }];
        var x0 = 22, x1 = w - clamp(168 / escalaPantalla, 168, 340);
        var slot = (x1 - x0) / 5;
        var tw = Math.min(176, slot - 14);
        L.bandejas = [];
        for (var b = 0; b < 5; b++) L.bandejas.push({ x: x0 + slot * (b + 0.5), y: 648, w: tw, h: 118 });
        return L;
    }

    // ------------------------------------------------------------------ la escena

    function hacerTexturas(s) {
        var g = s.make.graphics({ x: 0, y: 0 }, false);
        g.fillStyle(0xffffff, 0.35); g.fillCircle(16, 16, 15);
        g.fillStyle(0xffffff, 0.7); g.fillCircle(16, 16, 10);
        g.fillStyle(0xffffff, 1); g.fillCircle(16, 16, 6);
        g.generateTexture("mota", 32, 32);
        g.clear();
        g.fillStyle(0xffffff, 1);
        g.fillTriangle(16, 0, 19, 13, 13, 13); g.fillTriangle(16, 32, 19, 19, 13, 19);
        g.fillTriangle(0, 16, 13, 13, 13, 19); g.fillTriangle(32, 16, 19, 13, 19, 19);
        g.fillCircle(16, 16, 4);
        g.generateTexture("chispa", 32, 32);
        g.clear();
        g.fillStyle(0xffffff, 1); g.fillCircle(6, 6, 5);
        g.generateTexture("punto", 12, 12);
        g.clear();
        g.fillStyle(0xffffff, 1);
        g.fillTriangle(0, 6, 22, 2, 22, 9);
        g.generateTexture("astilla", 24, 12);
        g.clear();
        // hojita que cae (se tiñe)
        g.fillStyle(0xffffff, 1);
        g.fillPoints([{ x: 2, y: 10 }, { x: 8, y: 2 }, { x: 18, y: 1 }, { x: 14, y: 9 }, { x: 6, y: 13 }], true);
        g.generateTexture("hojita", 20, 14);
        g.clear();
        // miga de cera del crayón
        g.fillStyle(0xffffff, 1);
        g.fillPoints([{ x: 1, y: 3 }, { x: 6, y: 0 }, { x: 9, y: 4 }, { x: 5, y: 8 }], true);
        g.generateTexture("cera", 10, 9);
        g.destroy();
    }

    var EscenaTaller = function () { Phaser.Scene.call(this, { key: "EscenaTaller" }); };
    EscenaTaller.prototype = Object.create(Phaser.Scene.prototype);
    EscenaTaller.prototype.constructor = EscenaTaller;
    var P = EscenaTaller.prototype;

    P.create = function () {
        escena = this;
        this.t = 0;
        this.L = calcularLayout(W);
        this.estado = "presentacion-taller";
        this.entradaOn = false;
        this.tQuieto = 0;
        this.ayudas = 0;
        this.ayudaAuto = true;
        this.pausado = false;
        this.amb = {
            lampara: [0, 0], lamparaBase: 0, robotMira: null, robotSalto: 0, robotCerca: 0, robotCercaObj: 0,
            trabajo: 0, pulso: 0, fiesta: false, luces: 0, calido: 0, calidoObj: 0, viento: 0.3, vientoObj: 0.3,
            panel: null, panelT: 0, estacion: 0, estacionObj: 0, libroLuz: 0, pajaro: -1
        };
        this.lupaObj = { x: 0, y: 0, id: null, hasta: 0, zoom: 0, paseo: 0 };
        this.particulas = [];
        this.foco = { on: 0, obj: 0, tipo: "papel" };
        this.puntero = null;
        this.hover = null;
        this.bandejas = [];
        this.obrasPared = [];
        this.libro = { x: -300, y: 380, s: 0.6, abierto: 0, visible: false, pegado: false, senala: 0, brillo: 0, paginas: 0, caract: 0 };
        hacerTexturas(this);

        this.capas = {
            ventana: this.add.graphics().setDepth(1),
            deco: this.add.graphics().setDepth(3),
            galeria: this.add.graphics().setDepth(4),
            lamparas: this.add.graphics().setDepth(5),
            robots: this.add.graphics().setDepth(7),
            bajoPapel: this.add.graphics().setDepth(11),
            papelFx: this.add.graphics().setDepth(14),
            utiles: this.add.graphics().setDepth(15),
            cinta: this.add.graphics().setDepth(20),
            herramienta: this.add.graphics().setDepth(30),
            libro: this.add.graphics().setDepth(35),
            efectos: this.add.graphics().setDepth(40),
            lupa: this.add.graphics().setDepth(47),
            viaje: this.add.graphics().setDepth(56),
            foco: this.add.graphics().setDepth(60)
        };
        var self = this;
        this.textoIndicador = this.add.text(0, 0, "", { fontFamily: FUENTE, fontSize: "13px", fontStyle: "bold", color: "#fff3bf" }).setOrigin(0, 0.5).setDepth(16);
        this.textoAy = this.add.text(0, 0, "", { fontFamily: FUENTE, fontSize: "34px", fontStyle: "bold", color: "#ff922b", stroke: "#ffffff", strokeThickness: 8 }).setOrigin(0.5).setDepth(50).setAlpha(0);
        this.textosCaract = ["GRIETAS", "RELIEVES", "VETAS"].map(function (s) {
            return self.add.text(0, 0, s, { fontFamily: FUENTE, fontSize: "15px", fontStyle: "bold", color: "#5c3a1a" }).setOrigin(0.5).setDepth(41).setAlpha(0);
        });
        this.textoPanel = this.add.text(0, 0, "", { fontFamily: FUENTE, fontSize: "11px", fontStyle: "bold", color: "#5c3a1a" }).setOrigin(0.5).setDepth(4.5);

        this.input.on("pointerdown", this.alBajar, this);
        this.input.on("pointermove", this.alMover, this);
        this.input.on("pointerup", this.alSubir, this);
        this.input.on("pointerupoutside", this.alSubir, this);
        this.input.on("gameout", function () { self.hover = null; });
        if (this.game.canvas) this.game.canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });

        this.fondo = null;
        this.prepararNivel();
        this.acomodar(W);
        this.cameras.main.setZoom(1.12);
        this.cameras.main.setAlpha(0);
        if (espera) { var r = espera; espera = null; r(true); }
    };

    /** Estado limpio del nivel actual: bandejas nuevas y la obra del nivel (escena-obra.js). */
    P.prepararNivel = function () {
        var self = this;
        this.descubierto = false;
        this.seleccion = null;
        this.vistos = {};
        this.pistaId = null;
        this.lupaObj.id = null;
        this.bandejas.forEach(function (b) { b.g.destroy(); b.nombre.destroy(); b.chip.destroy(); });
        var ids = (S.reto.muestras || Object.keys(S.materiales)).slice(0, 5);
        if (S.reto.barajar) ids = R.barajar(ids, Math.random);
        this.bandejas = ids.map(function (id, i) {
            var b = {
                id: id, i: i, mat: S.materiales[id] || {},
                g: self.add.graphics().setDepth(22),
                brillo: 0, brilloObj: 0, alza: 0, alzaObj: 0,
                p: { apretar: 0, separar: 0, temblor: 0, reflejo: -2, ondear: 0, astillas: 0, luz: -1 },
                apretarObj: 0, crecer: 1, chipT: 0, vacia: false
            };
            b.nombre = self.add.text(0, 0, (b.mat.nombre || id).toUpperCase(), { fontFamily: FUENTE, fontSize: "17px", fontStyle: "bold", color: "#2b2a5c" }).setOrigin(0.5).setDepth(23);
            b.chip = self.add.text(0, 0, b.mat.etiqueta || "", { fontFamily: FUENTE, fontSize: "17px", fontStyle: "bold", color: "#ffffff", backgroundColor: "#0c8599", padding: { x: 12, y: 6 } }).setOrigin(0.5).setDepth(45).setAlpha(0);
            return b;
        });
        this.textoIndicador.setText(S.reto.indicador || "DESCUBRIENDO LA TEXTURA");
        this.L = calcularLayout(this.L ? this.L.W : W);
        this.prepararObra();
    };

    /** Vuelve a colocar todo para un ancho de mundo nuevo. */
    P.acomodar = function (w) {
        this.L = calcularLayout(w);
        var L = this.L;
        this.cameras.main.setSize(w, H);
        this.cameras.main.centerOn(w / 2, H / 2);
        this.dibujarFondo();
        this.bandejas.forEach(function (b, i) {
            var c = L.bandejas[i];
            b.x = c.x; b.y = c.y; b.w = c.w; b.h = c.h;
            b.nombre.setFontSize(c.w < 150 ? "14px" : "17px");
        });
        var casa = this.casaLupa();
        if (!this.lupaObj.x) { this.lupaObj.x = casa.x; this.lupaObj.y = casa.y; }
        this.acomodarObra();
        this.colgarObras();
        if (this.libro.enAtril) { this.libro.x = L.atril.x; this.libro.y = L.atril.y; }
    };

    P.casaLupa = function () {
        var L = this.L;
        return { x: L.papel.x1 + 30 + 10 * Math.sin(this.t / 2200), y: L.papel.y1 + 14 };
    };

    // ------------------------------------------------------------------ fondo fijo (horneado)

    P.dibujarFondo = function () {
        var L = this.L, w = L.W;
        if (this.fondo && this.fondo.w !== w) { this.fondo.destruir(); this.fondo = null; }
        if (!this.fondo) this.fondo = new Horno(this, 0, 0, w, H, 0);
        var self = this;
        this.fondo.pintar(function (g) { self.pintarFondo(g); });
    };

    P.pintarFondo = function (g) {
        var L = this.L, w = L.W, M = L.mesa, V = L.ventana, k, x;
        // pared con papel tapiz cálido a rayas y hojitas
        g.fillStyle(0xfbecd3, 1); g.fillRect(0, 0, w, L.piso);
        for (x = 0, k = 0; x < w; x += 36, k++) {
            g.fillStyle(k % 2 ? 0xf6e2c2 : 0xfbecd3, 1);
            g.fillRect(x, 0, 36, 420);
            if (k % 2 === 0) for (var yy = 30 + (k % 4) * 9; yy < 400; yy += 74) {
                g.fillStyle(0xb2d8a2, 0.7);
                g.fillEllipse(x + 18, yy, 9, 5);
                g.fillEllipse(x + 22, yy + 6, 9, 5);
            }
        }
        // zócalo de madera
        g.fillStyle(0xc98b4f, 1); g.fillRect(0, 420, w, L.piso - 420);
        g.fillStyle(0xa8692f, 1); g.fillRect(0, 416, w, 8);
        for (x = 0; x < w; x += 72) { g.lineStyle(2, 0xa8692f, 0.6); g.lineBetween(x, 424, x, L.piso); }
        // techo con viga
        g.fillStyle(0xa8692f, 1); g.fillRect(0, 0, w, 22);
        g.fillStyle(0x8d5a2b, 1); g.fillRect(0, 20, w, 5);
        // piso
        g.fillStyle(0xb07a45, 1); g.fillRect(0, L.piso, w, H - L.piso);
        // marco de la ventana (el paisaje se anima en su capa, por detrás)
        g.fillStyle(0xffffff, 0); g.fillRect(V.x0, V.y0, V.x1 - V.x0, V.y1 - V.y0);
        // corcho del panel de texturas
        var C = L.corcho;
        if (C.x1 - C.x0 > 80) {
            g.fillStyle(0x8d5a2b, 0.3); g.fillRoundedRect(C.x0 + 5, C.y0 + 5, C.x1 - C.x0, C.y1 - C.y0, 8);
            g.fillStyle(0xd9a066, 1); g.fillRoundedRect(C.x0, C.y0, C.x1 - C.x0, C.y1 - C.y0, 8);
            g.fillStyle(0xe8b77a, 1); g.fillRoundedRect(C.x0 + 6, C.y0 + 6, C.x1 - C.x0 - 12, C.y1 - C.y0 - 12, 5);
            var rnd = A.prng(5);
            for (k = 0; k < 60; k++) { g.fillStyle(0xc98b4f, 0.8); g.fillCircle(C.x0 + 8 + rnd() * (C.x1 - C.x0 - 16), C.y0 + 8 + rnd() * (C.y1 - C.y0 - 16), 1.2); }
        }
        // repisa con libros de texturas
        var Rr = L.repisa;
        if (Rr.x1 - Rr.x0 > 80) {
            g.fillStyle(0x8d5a2b, 0.3); g.fillRect(Rr.x0 + 5, Rr.y + 9, Rr.x1 - Rr.x0, 9);
            g.fillStyle(0xc98b4f, 1); g.fillRoundedRect(Rr.x0, Rr.y, Rr.x1 - Rr.x0, 12, 4);
            g.fillStyle(0x8d5a2b, 1);
            g.fillTriangle(Rr.x0 + 18, Rr.y + 12, Rr.x0 + 18, Rr.y + 34, Rr.x0 + 38, Rr.y + 12);
            g.fillTriangle(Rr.x1 - 18, Rr.y + 12, Rr.x1 - 18, Rr.y + 34, Rr.x1 - 38, Rr.y + 12);
            var colores = [0xe03131, 0x1971c2, 0x2f9e44, 0xf08c00, 0x9c36b5, 0x0c8599, 0xd6336c];
            var bx = Rr.x0 + 70;
            for (k = 0; bx < Rr.x1 - 30 && k < 9; k++) {
                var bw = 12 + (k % 3) * 3, bh = 34 + (k * 7) % 14;
                if (k === 4) { // libro inclinado
                    g.fillStyle(colores[k % colores.length], 1);
                    g.fillPoints([{ x: bx, y: Rr.y }, { x: bx + 14, y: Rr.y }, { x: bx + 28, y: Rr.y - bh + 4 }, { x: bx + 14, y: Rr.y - bh + 4 }], true);
                    bx += 30; continue;
                }
                g.fillStyle(colores[k % colores.length], 1); g.fillRect(bx, Rr.y - bh, bw, bh);
                g.fillStyle(0xffffff, 0.6); g.fillRect(bx + 2, Rr.y - bh + 6, bw - 4, 3); g.fillRect(bx + 2, Rr.y - 10, bw - 4, 3);
                bx += bw + 2;
            }
        }
        // tronco del árbol decorativo (la copa se mueve en su capa)
        var T = L.arbol;
        g.fillStyle(0x8b5a2b, 1);
        g.fillPoints([{ x: T.x - 12, y: L.piso - 30 }, { x: T.x + 12, y: L.piso - 30 }, { x: T.x + 8, y: T.y + 10 }, { x: T.x - 8, y: T.y + 10 }], true);
        g.lineStyle(2, 0x5c3a1a, 0.8);
        for (k = 0; k < 5; k++) g.lineBetween(T.x - 6 + k * 3, L.piso - 40, T.x - 4 + k * 2, T.y + 30);
        g.fillStyle(0x8b5a2b, 1);
        g.fillTriangle(T.x, T.y + 60, T.x - 34, T.y + 20, T.x - 26, T.y + 14);
        g.fillTriangle(T.x, T.y + 46, T.x + 30, T.y + 10, T.x + 22, T.y + 4);
        // maceta del árbol
        g.fillStyle(0xd9480f, 1); g.fillPoints([{ x: T.x - 34, y: L.piso - 44 }, { x: T.x + 34, y: L.piso - 44 }, { x: T.x + 26, y: L.piso }, { x: T.x - 26, y: L.piso }], true);
        g.fillStyle(0xe8590c, 1); g.fillRect(T.x - 38, L.piso - 50, 76, 10);
        // la mesa de arte: tablero en perspectiva, faldón y patas
        g.fillStyle(0x6b4f2a, 0.25); g.fillEllipse((M.xf0 + M.xf1) / 2, L.piso + 4, M.xf1 - M.xf0 + 40, 20);
        [M.xf0 + 26, M.xf1 - 26].forEach(function (px) {
            g.fillStyle(0x7a4a22, 1); g.fillRoundedRect(px - 12, M.y1 + M.faldon - 4, 24, L.piso - M.y1 - M.faldon + 4, 6);
        });
        g.fillStyle(0x8a5a2b, 1); g.fillRoundedRect(M.xf0 + 4, M.y1, M.xf1 - M.xf0 - 8, M.faldon, { tl: 0, tr: 0, bl: 10, br: 10 });
        g.lineStyle(3, 0x5c3a1a, 1); g.strokeRoundedRect(M.xf0 + 4, M.y1, M.xf1 - M.xf0 - 8, M.faldon, { tl: 0, tr: 0, bl: 10, br: 10 });
        var top = [{ x: M.xb0, y: M.y0 }, { x: M.xb1, y: M.y0 }, { x: M.xf1, y: M.y1 }, { x: M.xf0, y: M.y1 }];
        g.fillStyle(0xd9a066, 1); g.fillPoints(top, true);
        for (k = 0; k < 9; k++) {
            var v = (k + 0.5) / 9, yv = lerp(M.y0, M.y1, v);
            g.lineStyle(k % 3 ? 1.4 : 2.2, k % 2 ? 0xb07a45 : 0xc98b4f, 0.7);
            g.beginPath();
            for (var s = 0; s <= 20; s++) {
                var xl = lerp(M.xb0, M.xf0, v), xr = lerp(M.xb1, M.xf1, v);
                var xx = lerp(xl, xr, s / 20), yy2 = yv + Math.sin(s * 0.7 + k) * 2;
                if (s === 0) g.moveTo(xx, yy2); else g.lineTo(xx, yy2);
            }
            g.strokePath();
        }
        g.lineStyle(3, 0x8a5a2b, 1); g.strokePoints(top, true);
        // manchitas de pintura de otros trabajos sobre la mesa
        [[0.06, 0.2, 0x4dabf7], [0.94, 0.3, 0xf06595], [0.9, 0.85, 0x51cf66], [0.04, 0.7, 0xffd43b]].forEach(function (m) {
            var yy3 = lerp(M.y0, M.y1, m[1]), xx3 = lerp(lerp(M.xb0, M.xf0, m[1]), lerp(M.xb1, M.xf1, m[1]), m[0]);
            g.fillStyle(m[2], 0.5); g.fillEllipse(xx3, yy3, 16, 8); g.fillCircle(xx3 + 10, yy3 + 3, 2.5);
        });
        // cinta de materiales
        var cy0 = 578;
        g.fillStyle(0x0c8599, 1); g.fillRect(0, cy0, w, H - cy0);
        g.fillStyle(0x99e9f2, 1); g.fillRect(0, cy0, w, 12);
        g.fillStyle(0x3bc9db, 1); g.fillRect(0, cy0 + 12, w, 8);
        g.fillStyle(0x15aabf, 1);
        for (var bx2 = 18; bx2 < w; bx2 += 64) g.fillCircle(bx2, H - 14, 4);
        // rodajas de madera y piedritas en el piso, junto a la mesa
        [[M.xf0 - 40, 0], [M.xf1 + 34, 1]].forEach(function (q) {
            if (q[0] < 10 || q[0] > w - 10) return;
            g.fillStyle(0x8b5a2b, 1); g.fillEllipse(q[0], L.piso - 6, 46, 16);
            g.fillStyle(0xe8b77a, 1); g.fillEllipse(q[0], L.piso - 10, 42, 13);
            g.lineStyle(1.5, 0xb07a45, 1); g.strokeEllipse(q[0], L.piso - 10, 28, 8); g.strokeEllipse(q[0], L.piso - 10, 14, 4);
            g.fillStyle(0x868e96, 1); g.fillEllipse(q[0] + (q[1] ? -32 : 30), L.piso - 4, 16, 10);
            g.fillStyle(0xadb5bd, 1); g.fillEllipse(q[0] + (q[1] ? -20 : 18), L.piso - 3, 10, 7);
        });
    };

    // ------------------------------------------------------------------ partículas propias

    P.particula = function (tex, x, y, o) {
        o = o || {};
        if (this.particulas.length > 170) return null;
        var im = this.add.image(x, y, tex).setDepth(o.depth || 42);
        if (o.tint != null) im.setTint(o.tint);
        im.setAlpha(o.alfa == null ? 1 : o.alfa);
        var p = {
            im: im, vx: o.vx || 0, vy: o.vy || 0, g: o.g || 0, vida: o.vida || 1000, edad: 0,
            s0: o.s0 == null ? 0.5 : o.s0, s1: o.s1 == null ? 0.1 : o.s1, a0: o.alfa == null ? 1 : o.alfa,
            giro: o.giro || 0, flotar: o.flotar || 0, suelo: o.suelo || 0
        };
        if (o.rot) im.rotation = o.rot;
        im.setScale(p.s0);
        this.particulas.push(p);
        return p;
    };

    P.motas = function (x, y, n, o) {
        o = o || {};
        for (var i = 0; i < n; i++) {
            var a = Math.random() * Math.PI * 2, v = (o.v || 60) * (0.4 + Math.random());
            this.particula(o.tex || "mota", x + (Math.random() - 0.5) * (o.dx || 20), y + (Math.random() - 0.5) * (o.dy || 14), {
                vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.sube || 30), g: o.g == null ? -10 : o.g,
                vida: (o.vida || 1100) * (0.7 + Math.random() * 0.6), s0: o.s0 || 0.45, s1: o.s1 == null ? 0.1 : o.s1,
                tint: o.tint, alfa: o.alfa, giro: o.giro || 0, flotar: o.flotar || 0, depth: o.depth, rot: Math.random() * 6, suelo: o.suelo
            });
        }
    };

    P.actualizarParticulas = function (dt) {
        var vivas = [];
        for (var i = 0; i < this.particulas.length; i++) {
            var p = this.particulas[i];
            p.edad += dt * 1000;
            var u = p.edad / p.vida;
            if (u >= 1) { p.im.destroy(); continue; }
            p.vy += p.g * dt;
            p.im.x += (p.vx + Math.sin(p.edad / 300) * p.flotar) * dt;
            p.im.y += p.vy * dt;
            if (p.suelo && p.im.y > p.suelo) { p.im.y = p.suelo; p.vy = 0; p.vx *= 0.8; p.giro *= 0.8; }
            p.im.setScale(lerp(p.s0, p.s1, u));
            p.im.setAlpha(p.a0 * (u < 0.12 ? u / 0.12 : 1 - (u - 0.12) / 0.88));
            if (p.giro) p.im.rotation += p.giro * dt;
            vivas.push(p);
        }
        this.particulas = vivas;
    };

    /** Hojitas que caen desde el árbol del taller (al elegir la muestra y al celebrar). */
    P.lluviaHojas = function (n) {
        var T = this.L.arbol;
        for (var i = 0; i < n; i++) {
            var self = this;
            (function (k) {
                setTimeout(function () {
                    self.particula("hojita", T.x + (Math.random() - 0.5) * T.r * 2, T.y + (Math.random() - 0.5) * T.r, {
                        vx: 20 + Math.random() * 40, vy: 30 + Math.random() * 30, vida: 3200, s0: 1, s1: 0.8, flotar: 40, giro: 2,
                        tint: [0x82c91e, 0xfab005, 0xe8590c, 0x40c057][k % 4], depth: 39
                    });
                }, k * 90);
            })(i);
        }
    };

    // ------------------------------------------------------------------ bucle

    P.update = function (time, delta) {
        if (this.pausado) return;
        var dt = Math.min(0.05, delta / 1000);
        this.t += delta;
        this.dtReal = Math.min(250, delta);
        var t = this.t;
        if (this.entradaOn && !this.puntero && this.ayudaAuto) {
            this.tQuieto += delta;
            var ms = Number((S.cfg.juego || {}).ayudaQuietoMs) || 10000;
            if (this.tQuieto > ms) {
                this.tQuieto = 0;
                this.ayudas++;
                this.ayudaObra(this.ayudas);
                emitir("ayuda", { veces: this.ayudas, estado: this.estado, descubierto: this.descubierto, mecanica: mecanica() });
            }
        } else if (this.puntero) this.tQuieto = 0;

        this.actualizarAmbiente(dt, t);
        this.actualizarBandejas(dt, t);
        this.actualizarArrastre(dt, t);
        this.actualizarObra(dt, t);
        this.actualizarLibro(dt, t);
        this.actualizarLupa(dt, t);
        this.actualizarParticulas(dt);
        this.dibujarFoco(dt);
    };

    // ------------------------------------------------------------------ ambiente vivo (reacciona a los eventos)

    P.actualizarAmbiente = function (dt, t) {
        var a = this.amb, L = this.L, g;
        a.pulso = Math.max(0, a.pulso - dt * 0.8);
        a.robotSalto = Math.max(0, a.robotSalto - dt);
        a.trabajo = Math.max(0, a.trabajo - dt * 1.5);
        a.calido += (a.calidoObj - a.calido) * Math.min(1, dt * 1.5);
        a.viento += (a.vientoObj + a.trabajo * 0.3 - a.viento) * Math.min(1, dt * 2);
        a.estacion += (a.estacionObj - a.estacion) * Math.min(1, dt * 3);
        a.libroLuz = Math.max(0, a.libroLuz - dt * 0.3);
        var base = a.lamparaBase + (a.fiesta ? 0.5 + 0.3 * Math.sin(t / 180) : 0);
        for (var i = 0; i < 2; i++) a.lampara[i] = Math.max(base, a.lampara[i] - dt * 1.2);

        // paisaje de la ventana: cielo, sol, nubes que pasan, colinas, un pájaro de vez en cuando
        var V = L.ventana;
        g = this.capas.ventana;
        g.clear();
        var vw = V.x1 - V.x0, vh = V.y1 - V.y0;
        g.fillStyle(a.calido > 0.3 ? 0xffd8a8 : 0xa5d8ff, 1); g.fillRect(V.x0, V.y0, vw, vh);
        g.fillStyle(0xd0ebff, 0.6); g.fillRect(V.x0, V.y0 + vh * 0.45, vw, vh * 0.2);
        g.fillStyle(0xffe066, 1); g.fillCircle(V.x0 + vw * 0.78, V.y0 + vh * 0.28, 13);
        g.fillStyle(0xfff3bf, 0.4); g.fillCircle(V.x0 + vw * 0.78, V.y0 + vh * 0.28, 19 + 2 * Math.sin(t / 400));
        for (var n = 0; n < 3; n++) {
            var nx = V.x0 + ((t / (90 + n * 30) + n * 70) % (vw + 80)) - 40, ny = V.y0 + 20 + n * 16;
            g.fillStyle(0xffffff, 0.9);
            g.fillEllipse(nx, ny, 34, 12); g.fillEllipse(nx + 12, ny - 5, 22, 12);
        }
        g.fillStyle(0x69db7c, 1); g.fillEllipse(V.x0 + vw * 0.3, V.y1, vw * 0.9, vh * 0.55);
        g.fillStyle(0x40c057, 1); g.fillEllipse(V.x0 + vw * 0.85, V.y1 + 4, vw * 0.9, vh * 0.45);
        for (var p = 0; p < 3; p++) {
            var px = V.x0 + vw * (0.15 + p * 0.3), py = V.y1 - vh * 0.22 + (p % 2) * 6;
            g.fillStyle(0x5c3a1a, 1); g.fillRect(px - 2, py, 4, 14);
            g.fillStyle(0x2f9e44, 1); g.fillCircle(px + Math.sin(t / 500 + p) * a.viento * 2, py - 4, 10);
        }
        if (a.pajaro < 0 && Math.random() < dt * 0.06) a.pajaro = 0;
        if (a.pajaro >= 0) {
            a.pajaro += dt * 0.25;
            var bxp = V.x0 + a.pajaro * vw, byp = V.y0 + 30 + Math.sin(a.pajaro * 9) * 8, ala = Math.sin(t / 70) * 5;
            g.lineStyle(2, 0x343a40, 1);
            g.lineBetween(bxp - 7, byp - ala, bxp, byp); g.lineBetween(bxp, byp, bxp + 7, byp - ala);
            if (a.pajaro > 1) a.pajaro = -1;
        }
        // marco y cruz de la ventana
        g.lineStyle(9, 0xffffff, 1); g.strokeRect(V.x0, V.y0, vw, vh);
        g.lineStyle(5, 0xffffff, 1); g.lineBetween(V.x0 + vw / 2, V.y0, V.x0 + vw / 2, V.y1); g.lineBetween(V.x0, V.y0 + vh / 2, V.x1, V.y0 + vh / 2);
        g.lineStyle(3, 0xc98b4f, 1); g.strokeRect(V.x0 - 5, V.y0 - 5, vw + 10, vh + 10);
        g.fillStyle(0xc98b4f, 1); g.fillRect(V.x0 - 12, V.y1 + 4, vw + 24, 10);
        // macetas en el alféizar
        [[0.22, 0xe8590c], [0.72, 0x1c7ed6]].forEach(function (m, k) {
            var mx2 = V.x0 + vw * m[0], my2 = V.y1 + 4;
            g.fillStyle(0x2f9e44, 1);
            for (var h = 0; h < 4; h++) { var an = -Math.PI / 2 + (h - 1.5) * 0.45 + Math.sin(t / 600 + h + k) * 0.06 * a.viento * 3; g.fillEllipse(mx2 + Math.cos(an) * 12, my2 - 12 + Math.sin(an) * 12, 8, 14); }
            g.fillStyle(m[1], 1); g.fillPoints([{ x: mx2 - 11, y: my2 - 14 }, { x: mx2 + 11, y: my2 - 14 }, { x: mx2 + 8, y: my2 }, { x: mx2 - 8, y: my2 }], true);
        });

        // copa del árbol del taller: se mece con el viento y brilla en la fiesta
        g = this.capas.deco;
        g.clear();
        var T = L.arbol, tono = [0x40c057, 0x51cf66, 0x2f9e44, 0x69db7c];
        for (var c = 0; c < 9; c++) {
            var an2 = c / 9 * Math.PI * 2;
            var cxp = T.x + Math.cos(an2) * T.r * 0.62 + Math.sin(t / 700 + c) * 3 * a.viento;
            var cyp = T.y + Math.sin(an2) * T.r * 0.45 + Math.cos(t / 800 + c) * 2 * a.viento;
            g.fillStyle(tono[c % 4], 1); g.fillCircle(cxp, cyp, T.r * 0.5);
        }
        g.fillStyle(0x69db7c, 1); g.fillCircle(T.x, T.y - 6, T.r * 0.55);
        if (a.fiesta || a.calido > 0.3) for (var f = 0; f < 6; f++) {
            var on = (Math.floor(t / 200) + f) % 2;
            g.fillStyle(on ? 0xffe066 : 0xffa94d, 0.9); g.fillCircle(T.x + Math.cos(f) * T.r * 0.7, T.y + Math.sin(f * 1.7) * T.r * 0.4, 3.5);
        }
        // frasco de crayones y pinceles en la repisa (se balancean) y frascos con materiales
        var Rr = L.repisa;
        if (Rr.x1 - Rr.x0 > 80) {
            var fx = Rr.x0 + 36, fy = Rr.y;
            var colCr = [0xe03131, 0xf59f00, 0x2f9e44, 0x1c7ed6, 0x9c36b5];
            for (var cr = 0; cr < 5; cr++) {
                var ang = (cr - 2) * 0.18 + Math.sin(t / 500 + cr) * (0.03 + a.trabajo * 0.08);
                var tx = fx + Math.sin(ang) * 34, ty = fy - 18 - Math.cos(ang) * 34;
                g.lineStyle(6, colCr[cr], 1); g.lineBetween(fx + (cr - 2) * 3, fy - 18, tx, ty);
                g.fillStyle(colCr[cr], 1); g.fillTriangle(tx - 3, ty, tx + 3, ty, tx + Math.sin(ang) * 8, ty - Math.cos(ang) * 8);
            }
            g.fillStyle(0xe7f5ff, 0.85); g.fillRoundedRect(fx - 16, fy - 30, 32, 30, 6);
            g.lineStyle(2, 0x74c0fc, 1); g.strokeRoundedRect(fx - 16, fy - 30, 32, 30, 6);
        }
        // frasco con hojas secas y piedras sobre la mesa (esquina izquierda)
        var M = L.mesa;
        var jx = M.xb0 + 30, jy = M.y0 + 46;
        if (jx > L.izq - 30) {
            g.fillStyle(0xe7f5ff, 0.8); g.fillRoundedRect(jx - 15, jy - 34, 30, 34, 7);
            g.fillStyle(0x868e96, 1); g.fillCircle(jx - 6, jy - 6, 5); g.fillCircle(jx + 5, jy - 7, 4);
            g.fillStyle(0xfab005, 1); g.fillEllipse(jx - 3, jy - 18 + Math.sin(t / 600) * 1.5, 12, 6);
            g.fillStyle(0x82c91e, 1); g.fillEllipse(jx + 5, jy - 24 + Math.cos(t / 700) * 1.5, 10, 5);
            g.lineStyle(2, 0x74c0fc, 1); g.strokeRoundedRect(jx - 15, jy - 34, 30, 34, 7);
            g.fillStyle(0xc98b4f, 1); g.fillRoundedRect(jx - 13, jy - 40, 26, 7, 2);
        }

        // panel de texturas en el corcho: dibujitos clavados; al explorar muestra la muestra tocada
        var C = L.corcho;
        g = this.capas.galeria;
        g.clear();
        if (C.x1 - C.x0 > 80) {
            var nDib = Math.max(2, Math.min(4, Math.floor((C.x1 - C.x0 - 10) / 48)));
            var paso = (C.x1 - C.x0 - 10) / nDib;
            for (var d = 0; d < nDib; d++) {
                var dx = C.x0 + 5 + paso * (d + 0.5), dy = (C.y0 + C.y1) / 2;
                var mostrar = a.panel && d === nDib - 1 && t < a.panelT;
                var ladeo = Math.sin(d * 2.3) * 0.08 + (mostrar ? Math.sin(t / 120) * 0.05 : 0);
                g.save(); g.translateCanvas(dx, dy); g.rotateCanvas(ladeo);
                g.fillStyle(0xfffdf6, 1); g.fillRect(-paso * 0.4, -26, paso * 0.8, 50);
                if (mostrar) {
                    g.save(); g.scaleCanvas(0.36, 0.36);
                    var dib = A.DIBUJO[(S.materiales[a.panel] || {}).dibujo || a.panel];
                    if (dib) dib(g, 110, 90, t, { alfa: 1 });
                    g.restore();
                } else {
                    var col = [0x8b5a2b, 0x2f9e44, 0x868e96, 0xe8590c][d % 4];
                    g.lineStyle(1.5, col, 0.85);
                    for (var lz = 0; lz < 7; lz++) {
                        var yl = -20 + lz * 6;
                        if (d % 2) g.lineBetween(-paso * 0.32, yl, paso * 0.32, yl + Math.sin(lz) * 3);
                        else g.lineBetween(-paso * 0.3 + lz * 5, -20, -paso * 0.3 + lz * 5 + 4, 18);
                    }
                }
                g.restore();
                g.fillStyle(0xe03131, 1); g.fillCircle(dx, dy - 24, 3);
            }
        }
        // galería de la pared: los marcos vacíos esperan su obra; los llenos tienen luces
        this.dibujarGaleria(g, t);

        // lámparas colgantes: se encienden al empezar y reaccionan a la estación y al frotado
        g = this.capas.lamparas;
        g.clear();
        var luzObra = clamp(a.estacion * 0.6 + this.progresoObra() * 0.6 + a.trabajo * 0.4, 0, 1.4);
        for (var l = 0; l < L.lamparas.length; l++) {
            var lp = L.lamparas[l], e = clamp(a.lampara[l] + luzObra * 0.4, 0, 1.6);
            g.lineStyle(2, 0x495057, 1); g.lineBetween(lp.x, 24, lp.x, lp.y - 18);
            if (e > 0.02) {
                var dirx = (L.papel.cx - lp.x) / 600;
                g.fillStyle(a.calido > 0.3 ? 0xffd8a8 : 0xffe8a3, 0.14 * Math.min(1, e));
                g.fillTriangle(lp.x - 16, lp.y, lp.x + 16, lp.y, lp.x + dirx * 300 + 90 * Math.min(1.2, 0.6 + e), L.papel.y0 + 40);
                g.fillTriangle(lp.x - 16, lp.y, lp.x + dirx * 300 - 90 * Math.min(1.2, 0.6 + e), L.papel.y0 + 40, lp.x + dirx * 300 + 90 * Math.min(1.2, 0.6 + e), L.papel.y0 + 40);
                g.fillStyle(0xfff3bf, 0.35 * Math.min(1, e)); g.fillCircle(lp.x, lp.y + 2, 22 + 8 * e);
            }
            g.fillStyle(l ? 0x20c997 : 0xf08c00, 1); g.fillEllipse(lp.x, lp.y - 6, 52, 26);
            g.fillStyle(0xffffff, 0.3); g.fillEllipse(lp.x - 10, lp.y - 12, 18, 6);
            g.fillStyle(e > 0.05 ? 0xfff3bf : 0xe9ecef, 1); g.fillCircle(lp.x, lp.y + 4, 8);
        }

        // robots ayudantes: miran lo que se toca, se acercan a la hoja, trabajan con el niño y celebran
        g = this.capas.robots;
        g.clear();
        a.robotCerca += ((a.robotCercaObj || 0) - a.robotCerca) * Math.min(1, dt * 1.6);
        var colores = [0x74c0fc, 0xffa8a8];
        L.robots.forEach(function (rb, k) {
            if (k === 1 && Rr.x1 - Rr.x0 < 120) return;
            var x = lerp(rb.x, rb.cerca, a.robotCerca);
            var salto = a.fiesta ? Math.abs(Math.sin(t / 220 + k)) * 14 : a.robotSalto * 12 * Math.abs(Math.sin(t / 90));
            var y = rb.y - salto, esc2 = k === 1 ? 0.8 : 1;
            var mira = a.robotMira != null ? clamp((a.robotMira - x) / 300, -1, 1) : Math.sin(t / 1500 + k) * 0.4;
            g.save(); g.translateCanvas(x, y); g.scaleCanvas(esc2, esc2);
            g.fillStyle(0x495057, 1); g.fillRect(-10, -8, 6, 8); g.fillRect(4, -8, 6, 8);
            g.fillStyle(colores[k], 1); g.fillRoundedRect(-16, -34, 32, 28, 8);
            g.fillStyle(0xffffff, 0.9); g.fillCircle(0, -20, 6);
            g.fillStyle(0xdee2e6, 1); g.fillRoundedRect(-18, -62, 36, 28, 10);
            g.fillStyle(0x212529, 1); g.fillRoundedRect(-14, -58, 28, 20, 7);
            g.fillStyle(0x69db7c, 1); g.fillCircle(-6 + mira * 4, -49, 3.2); g.fillCircle(6 + mira * 4, -49, 3.2);
            if (a.fiesta || a.robotSalto > 0.2 || a.trabajo > 0.3) { g.lineStyle(2, 0x69db7c, 1); g.beginPath(); g.arc(mira * 4, -45, 6, 0.2, Math.PI - 0.2, false); g.strokePath(); }
            g.lineStyle(2, 0x495057, 1); g.lineBetween(0, -62, 0, -72);
            var parp = (Math.floor(t / 400) + k) % 2 === 0 || a.pulso > 0.2 || a.trabajo > 0.2;
            g.fillStyle(parp ? 0xff6b6b : 0x868e96, 1); g.fillCircle(0, -74, 4);
            g.lineStyle(4, colores[k], 1);
            if (a.fiesta || a.robotSalto > 0.2) { g.lineBetween(-16, -28, -26, -46); g.lineBetween(16, -28, 26, -46); }
            else if (a.robotCerca > 0.5 && k === 0) {
                // sostiene la esquina de la hoja
                g.lineBetween(16, -28, 30, -36); g.lineBetween(-16, -28, -24, -16);
            } else { g.lineBetween(-16, -28, -26, -14); g.lineBetween(16, -28, 26, -14); }
            g.restore();
        });

        // efectos: luz cálida al terminar y confeti de hojas y chispas en la fiesta
        g = this.capas.efectos;
        g.clear();
        if (a.calido > 0.02) { g.fillStyle(0xffa94d, 0.07 * a.calido); g.fillRect(0, 0, L.W, H); }
        this.dibujarCaracteristicas(g, t);
        if (a.fiesta && Math.random() < dt * 12) {
            this.particula("hojita", Math.random() * L.W, -10, { vx: (Math.random() - 0.5) * 40, vy: 60 + Math.random() * 50, vida: 5000, s0: 1, s1: 0.8, flotar: 30, alfa: 0.95, giro: 2, tint: [0xffd43b, 0xffa94d, 0x82c91e, 0xf783ac][Math.floor(Math.random() * 4)] });
            if (Math.random() < 0.4) this.particula("chispa", Math.random() * L.W, Math.random() * 400, { vida: 900, s0: 0.1, s1: 0.6, tint: [0xffd43b, 0xf783ac, 0x3bc9db][Math.floor(Math.random() * 3)], giro: 3 });
        }
    };

    /** Marcos de la galería: vacíos (línea punteada) o con la obra colgada y sus lucecitas. */
    P.dibujarGaleria = function (g, t) {
        var L = this.L, a = this.amb, self = this;
        L.galeria.forEach(function (s, i) {
            var obra = self.obrasPared[i];
            if (!obra) {
                g.lineStyle(2, 0xc98b4f, 0.55);
                for (var k = 0; k < 16; k++) {
                    var u = k / 16, u2 = (k + 0.5) / 16;
                    var per = function (q) {
                        var p = q * 2 * (s.w + s.h);
                        if (p < s.w) return { x: s.x - s.w / 2 + p, y: s.y - s.h / 2 };
                        p -= s.w; if (p < s.h) return { x: s.x + s.w / 2, y: s.y - s.h / 2 + p };
                        p -= s.h; if (p < s.w) return { x: s.x + s.w / 2 - p, y: s.y + s.h / 2 };
                        p -= s.w; return { x: s.x - s.w / 2, y: s.y + s.h / 2 - p };
                    };
                    var p1 = per(u), p2 = per(u2);
                    g.lineBetween(p1.x, p1.y, p2.x, p2.y);
                }
                g.fillStyle(0xc98b4f, 0.6); g.fillCircle(s.x, s.y - s.h / 2 - 10, 3);
                return;
            }
            if (obra.viajando) return;
            var iw = obra.iw || s.w, ih = obra.ih || s.h;
            obra.luz = Math.max(0, (obra.luz || 0) - 0.004);
            self.marcoEn(g, s.x, s.y, iw, ih, 1);
            var luz = Math.max(a.calido, obra.luz || 0, a.fiesta ? 1 : 0.35);
            for (var q = 0; q < 10; q++) {
                var an = q / 10 * Math.PI * 2;
                var on = (Math.floor(t / 180) + q) % 3 !== 0;
                var lx = s.x + Math.cos(an) * (iw / 2 + 18), ly = s.y + Math.sin(an) * (ih / 2 + 16);
                g.fillStyle(0xffd43b, (on ? 0.9 : 0.35) * luz); g.fillCircle(lx, ly, 3.5);
            }
        });
    };

    /**
     * Marco de madera natural alrededor de un rectángulo (centro x, y; interior w × h). Solo el borde: la obra
     * se ve por dentro. b = grosor del listón; colgador = cordel y clavo.
     */
    P.marcoEn = function (g, x, y, w, h, a, b, sinColgador) {
        b = b || 10;
        var x0 = x - w / 2, y0 = y - h / 2;
        if (!sinColgador) {
            g.lineStyle(2, 0x495057, a); g.lineBetween(x, y0 - b - 14, x - 18, y0 - b); g.lineBetween(x, y0 - b - 14, x + 18, y0 - b);
            g.fillStyle(0x495057, a); g.fillCircle(x, y0 - b - 14, 3);
        }
        g.fillStyle(0x3d2512, 0.25 * a);
        g.fillRect(x0 + w + b, y0 - b + 6, 5, h + 2 * b); g.fillRect(x0 - b + 5, y0 + h + b, w + 2 * b, 5);
        g.fillStyle(0xa8692f, a);
        g.fillRect(x0 - b, y0 - b, w + 2 * b, b); g.fillRect(x0 - b, y0 + h, w + 2 * b, b);
        g.fillRect(x0 - b, y0, b, h); g.fillRect(x0 + w, y0, b, h);
        g.fillStyle(0xc98b4f, a);
        g.fillRect(x0 - b + 2, y0 - b + 2, w + 2 * b - 4, Math.max(2, b * 0.3)); g.fillRect(x0 - b + 2, y0 - b + 2, Math.max(2, b * 0.3), h + 2 * b - 4);
        g.lineStyle(1.2, 0x8a5a2b, 0.8 * a);
        for (var k = 1; k < 3; k++) {
            g.lineBetween(x0 - b + 2, y0 - b + k * b / 3, x0 + w + b - 2, y0 - b + k * b / 3 + 1);
            g.lineBetween(x0 - b + 2, y0 + h + k * b / 3, x0 + w + b - 2, y0 + h + k * b / 3 + 1);
        }
        g.lineStyle(2, 0x5c3a1a, a); g.strokeRect(x0 - b, y0 - b, w + 2 * b, h + 2 * b);
        g.strokeRect(x0 - 1, y0 - 1, w + 2, h + 2);
    };

    /** Nube de Zeus con lo que busca: grietas, relieves y vetas (sin mostrar el material). */
    P.dibujarCaracteristicas = function (g, t) {
        var lb = this.libro, k = lb.caract;
        var self = this;
        this.textosCaract.forEach(function (tx) { tx.setAlpha(k); });
        if (k < 0.02) return;
        var cx = this.L.papel.cx, cy = 150, w = 330, h = 100;
        g.fillStyle(0xffffff, 0.95 * k); g.fillRoundedRect(cx - w / 2, cy - h / 2, w, h, 26);
        g.lineStyle(4, 0xfab005, k); g.strokeRoundedRect(cx - w / 2, cy - h / 2, w, h, 26);
        g.fillStyle(0xffffff, 0.95 * k); g.fillTriangle(cx + w / 2 - 70, cy + h / 2 - 2, cx + w / 2 - 30, cy + h / 2 - 2, cx + w / 2 - 10, cy + h / 2 + 26);
        [0, 1, 2].forEach(function (i) {
            var x = cx - 110 + i * 110, y = cy - 12;
            g.fillStyle(0xf8f1e4, k); g.fillRoundedRect(x - 40, y - 26, 80, 46, 8);
            g.lineStyle(2.2, 0x5c3a1a, k);
            if (i === 0) for (var q = 0; q < 3; q++) {
                var gx = x - 22 + q * 22, pts = [];
                for (var s = 0; s <= 5; s++) pts.push({ x: gx + (s % 2 ? 4 : -3), y: y - 22 + s * 8 });
                g.strokePoints(pts, false);
            } else if (i === 1) for (var b = 0; b < 6; b++) {
                var bx = x - 28 + (b % 3) * 28, by = y - 12 + Math.floor(b / 3) * 18;
                g.fillStyle(0x8a5a2b, 0.5 * k); g.fillEllipse(bx, by + 2, 20, 10);
                g.fillStyle(0xd9a066, k); g.fillEllipse(bx - 1, by, 18, 9);
            } else for (var v = 0; v < 5; v++) {
                var vx = x - 28 + v * 14, pv = [];
                for (var s2 = 0; s2 <= 8; s2++) pv.push({ x: vx + Math.sin(s2 * 0.8 + v) * 3, y: y - 22 + s2 * 5.2 });
                g.strokePoints(pv, false);
            }
            var pulso = 1 + 0.06 * Math.sin(t / 200 + i);
            self.textosCaract[i].setPosition(x, y + 32).setScale(pulso);
        });
    };

    /** Reacción del taller a un evento del juego. */
    P.ambiente = function (evento, id) {
        var a = this.amb, L = this.L;
        if (evento === "explora") {
            var b = this.bandeja(id);
            a.robotMira = b ? b.x : null;
            var cerca = b && b.x > L.W / 2 ? 1 : 0;
            a.lampara[cerca] = Math.max(a.lampara[cerca], 0.8);
            a.vientoObj = 0.5;
            a.panel = id;
            a.panelT = this.t + 3500;
            a.pulso = Math.max(a.pulso, 0.3);
        } else if (evento === "arrastre") {
            a.pulso = Math.max(a.pulso, 0.4);
        } else if (evento === "elegida") {
            a.estacionObj = 1;
            a.robotCercaObj = 1;
            a.robotSalto = 0.5;
            a.lampara[0] = a.lampara[1] = 1.2;
            this.lluviaHojas(12);
            sonar("robot");
        } else if (evento === "trabajar") {
            a.trabajo = Math.min(1, a.trabajo + 0.25);
            a.robotMira = L.papel.cx;
        } else if (evento === "rechazo") {
            a.robotMira = L.papel.cx;
            a.pulso = Math.max(a.pulso, 0.5);
        } else if (evento === "completo") {
            a.calidoObj = 1;
            a.lamparaBase = 0.9;
            a.libroLuz = 1;
        } else if (evento === "calma") {
            a.vientoObj = 0.3;
            a.robotCercaObj = 0;
            a.estacionObj = 0;
            a.calidoObj = 0;
            a.robotMira = null;
            a.panel = null;
        }
    };

    // ------------------------------------------------------------------ el libro de texturas de Zeus

    /** El libro: cerrado (tapa verde con hoja dorada) o abierto con la colección y la página vacía. */
    P.actualizarLibro = function (dt, t) {
        var lb = this.libro, g = this.capas.libro;
        g.clear();
        if (!lb.visible) return;
        lb.brillo = Math.max(lb.brillo, this.amb.libroLuz);
        var s = lb.s, x = lb.x, y = lb.y, ab = clamp(lb.abierto, 0, 1);
        var bw = 120 * s, bh = 84 * s;
        g.fillStyle(0x3d2512, 0.25); g.fillEllipse(x + 6, y + bh / 2 + 8, bw * (1 + ab) * 1.05, 16 * s);
        if (lb.brillo > 0.02) { g.fillStyle(0xffe066, 0.3 * lb.brillo); g.fillCircle(x, y, (bw * (0.7 + ab * 0.6)) * (1 + 0.05 * Math.sin(t / 150))); }
        if (ab < 0.5) {
            // tapa
            var k = 1 - ab * 2;
            g.fillStyle(0x2b8a3e, 1); g.fillRoundedRect(x - bw / 2 * k - 4, y - bh / 2, bw * k + 8, bh, 8 * s);
            g.fillStyle(0x37b24d, 1); g.fillRoundedRect(x - bw / 2 * k, y - bh / 2 + 4, bw * k, bh - 8, 6 * s);
            g.fillStyle(0xfab005, 1);
            A.contornoHoja && g.fillPoints(A.contornoHoja(x, y, 46 * s * k + 1, 0.5, 0.34).pts, true);
            g.fillStyle(0x8a5a2b, 1); g.fillRect(x - bw / 2 * k - 6, y - bh / 2, 10 * s, bh);
            return;
        }
        var ap = (ab - 0.5) * 2;
        var pw = bw * ap;
        g.fillStyle(0x2b8a3e, 1); g.fillRoundedRect(x - pw - 6, y - bh / 2 - 4, pw * 2 + 12, bh + 8, 8 * s);
        g.fillStyle(0xfffaf0, 1); g.fillRect(x - pw, y - bh / 2, pw, bh); g.fillRect(x, y - bh / 2, pw, bh);
        g.fillStyle(0xe9dcc3, 1); g.fillRect(x - 3, y - bh / 2, 6, bh);
        if (ap < 0.6) return;
        // página izquierda: la colección (texturas ya dibujadas)
        var col = [0x868e96, 0x2f9e44, 0xe8590c, 0x1c7ed6];
        for (var i = 0; i < 4; i++) {
            var px = x - pw + pw * (0.27 + (i % 2) * 0.46), py = y - bh / 2 + bh * (0.28 + Math.floor(i / 2) * 0.44);
            g.fillStyle(0xf1e3c8, 1); g.fillRect(px - pw * 0.19, py - bh * 0.17, pw * 0.38, bh * 0.34);
            g.lineStyle(1.2 * s, col[i], 0.9);
            for (var q = 0; q < 5; q++) {
                var yq = py - bh * 0.13 + q * bh * 0.065;
                if (i % 2) g.lineBetween(px - pw * 0.15, yq, px + pw * 0.15, yq + Math.sin(q + i) * 2 * s);
                else g.lineBetween(px - pw * 0.15 + q * pw * 0.07, py - bh * 0.13, px - pw * 0.14 + q * pw * 0.07, py + bh * 0.13);
            }
        }
        // página derecha: lo que falta (punteado y «?») o el dibujo nuevo
        var rx = x + pw / 2, ry = y;
        var hechas = lb.paginas;
        if (hechas > 0) {
            g.fillStyle(0xf1e3c8, 1); g.fillRect(rx - pw * 0.38, ry - bh * 0.38, pw * 0.76, bh * 0.76);
            g.lineStyle(2 * s, 0x7b4a24, 0.9);
            for (var v = 0; v < 6; v++) {
                var vx = rx - pw * 0.32 + v * pw * 0.13, pts = [];
                for (var z = 0; z <= 6; z++) pts.push({ x: vx + Math.sin(z * 1.3 + v) * 2 * s, y: ry - bh * 0.34 + z * bh * 0.113 });
                g.strokePoints(pts, false);
            }
        } else {
            var senal = lb.senala > 0.02 ? 0.5 + 0.5 * Math.sin(t / 140) : 0;
            g.lineStyle(2.4 * s, senal > 0 ? 0xff922b : 0xc9b48f, 1);
            g.strokeRect(rx - pw * 0.36, ry - bh * 0.36, pw * 0.72, bh * 0.72);
            g.fillStyle(senal > 0 ? 0xff922b : 0xc9b48f, 1);
            g.fillCircle(rx, ry + bh * 0.2, 3 * s);
            g.lineStyle(4 * s, senal > 0 ? 0xff922b : 0xc9b48f, 1);
            g.beginPath(); g.arc(rx, ry - bh * 0.08, 9 * s, Math.PI, Math.PI * 2.4, false); g.strokePath();
            g.lineBetween(rx + 4 * s, ry + bh * 0.02, rx, ry + bh * 0.1);
            if (lb.senala > 0.02) { g.lineStyle(5, 0xff922b, 0.5 + 0.4 * senal); g.strokeCircle(rx, ry, pw * 0.55 + 6 * senal); }
        }
    };

    // ------------------------------------------------------------------ bandejas

    P.bandeja = function (id) {
        for (var i = 0; i < this.bandejas.length; i++) if (this.bandejas[i].id === id) return this.bandejas[i];
        return null;
    };

    P.bandejaEn = function (x, y) {
        for (var i = 0; i < this.bandejas.length; i++) {
            var b = this.bandejas[i];
            if (Math.abs(x - b.x) <= b.w / 2 + 6 && Math.abs(y - b.y) <= b.h / 2 + 12) return b;
        }
        return null;
    };

    P.actualizarBandejas = function (dt, t) {
        var self = this;
        var gc = this.capas.cinta;
        gc.clear();
        var rod = (this.t / 1000) * (1 + this.amb.trabajo * 3);
        for (var rx = 10; rx < this.L.W; rx += 36) {
            gc.fillStyle(0x0b7285, 1); gc.fillCircle(rx, 584, 5);
            gc.lineStyle(1.5, 0xc5f6fa, 0.9);
            gc.lineBetween(rx - Math.cos(rod) * 4, 584 - Math.sin(rod) * 4, rx + Math.cos(rod) * 4, 584 + Math.sin(rod) * 4);
        }
        this.bandejas.forEach(function (b) {
            var g = b.g, p = b.p, mat = b.mat;
            var esHover = self.hover === b && !self.puntero;
            var sel = self.seleccion === b.id && !b.vacia;
            b.brilloObj = sel ? 1 : (esHover ? 0.8 : 0);
            if (self.pistaId === b.id) b.brilloObj = Math.max(b.brilloObj, 0.55 + 0.45 * Math.sin(t / 200));
            b.brillo += (b.brilloObj - b.brillo) * Math.min(1, dt * 8);
            b.alzaObj = sel ? 1 : (esHover ? 0.5 : 0);
            b.alza += (b.alzaObj - b.alza) * Math.min(1, dt * 10);
            p.apretar += (b.apretarObj - p.apretar) * Math.min(1, dt * (b.apretarObj > p.apretar ? 4 : 9));
            p.separar = Math.max(p.separar - dt * 1.2, b.apretarObj * 0.9);
            p.temblor = Math.max(0, p.temblor - dt * 6);
            p.ondear = Math.max(0, p.ondear - dt * 0.7);
            p.astillas = Math.max(0, p.astillas - dt * 1.5);
            if (p.luz >= 0) { p.luz += dt * 0.9; if (p.luz > 1.3) p.luz = -1; }
            if (p.reflejo > -1.6) p.reflejo += dt * 2.4;
            if (p.reflejo > 1.6) p.reflejo = -2;
            if ((mat.reaccion === "cristal" || mat.reaccion === "tela" || mat.reaccion === "pulida") && p.reflejo <= -1.6 && Math.random() < dt * 0.25) p.reflejo = -1.5;
            b.crecer += (1 - b.crecer) * Math.min(1, dt * 5);
            var x = b.x, y = b.y - b.alza * 10;
            g.clear();
            if (b.brillo > 0.02) {
                g.fillStyle(0xfff3bf, 0.55 * b.brillo);
                g.fillRoundedRect(x - b.w / 2 - 10, y - b.h / 2 - 10, b.w + 20, b.h + 20, 26);
                g.lineStyle(4, 0xffd43b, b.brillo);
                g.strokeRoundedRect(x - b.w / 2 - 6, y - b.h / 2 - 6, b.w + 12, b.h + 12, 24);
            }
            g.fillStyle(0x0b7285, 0.35); g.fillRoundedRect(x - b.w / 2 + 4, b.y - b.h / 2 + 8, b.w, b.h, 20);
            g.fillStyle(0xe3fafc, 1); g.fillRoundedRect(x - b.w / 2, y - b.h / 2, b.w, b.h, 20);
            g.lineStyle(4, 0x22b8cf, 1); g.strokeRoundedRect(x - b.w / 2, y - b.h / 2, b.w, b.h, 20);
            g.fillStyle(0xfffdf6, 1); g.fillRoundedRect(x - b.w / 2 + 8, y - b.h / 2 + 8, b.w - 16, b.h - 44, 14);
            g.fillStyle(0xffd43b, 1); g.fillRoundedRect(x - b.w / 2 + 12, y + b.h / 2 - 32, b.w - 24, 26, 13);
            if (b.vacia) {
                g.lineStyle(2, 0xc08a4b, 0.6);
                g.strokeRoundedRect(x - (b.w - 30) * 0.42, y - 16 - (b.h - 46) * 0.33, (b.w - 30) * 0.84, (b.h - 46) * 0.66, 6);
            } else {
                g.save(); g.translateCanvas(x, y - 16); g.scaleCanvas(b.crecer, b.crecer);
                var dib = A.DIBUJO[mat.dibujo || b.id];
                if (dib) dib(g, b.w - 30, b.h - 46, t, p);
                g.restore();
            }
            if (sel && !b.vacia) {
                g.lineStyle(3, 0xffffff, 0.6 + 0.4 * Math.sin(t / 150));
                g.strokeRoundedRect(x - b.w / 2 + 6, y - b.h / 2 + 6, b.w - 12, b.h - 40, 14);
            }
            b.nombre.setPosition(x, y + b.h / 2 - 19);
            if (b.chipT > 0) {
                b.chipT -= self.dtReal || dt * 1000;
                var mitadChip = b.chip.width / 2 + 8;
                b.chip.setPosition(clamp(x, mitadChip, self.L.W - mitadChip), y - b.h / 2 - 24 - (b.chipT > 1900 ? (b.chipT - 1900) / 10 : 0));
                b.chip.setAlpha(b.chipT > 300 ? 1 : Math.max(0, b.chipT / 300));
            } else if (b.chip.alpha) b.chip.setAlpha(0);
            if (b.vacia) return;
            if (mat.reaccion === "esponjoso" && Math.random() < dt * 1.4) self.particula("mota", x + (Math.random() - 0.5) * b.w * 0.6, y - 30, { vy: -18, vx: (Math.random() - 0.5) * 10, vida: 1800, s0: 0.22, s1: 0.05, flotar: 12, alfa: 0.8, depth: 24 });
            if (mat.reaccion === "cristal" && Math.random() < dt * 0.4) self.particula("chispa", x + (Math.random() - 0.5) * b.w * 0.5, y - 26 + (Math.random() - 0.5) * 20, { vida: 600, s0: 0.05, s1: 0.4, tint: 0xd0ebff, giro: 2, depth: 24 });
        });
    };

    /**
     * Explorar una muestra: la bandeja se ilumina, la muestra reacciona a su manera, suena, vibra (si se puede),
     * aparece la etiqueta con su propiedad y la lupa vuela a verla de cerca. fuerte = toque; si no, el cursor.
     */
    P.reaccionMuestra = function (b, fuerte, silencioso) {
        var p = b.p, mat = b.mat, x = b.x, y = b.y - 16;
        var k = fuerte ? 1 : 0.55;
        switch (mat.reaccion) {
            case "esponjoso":
                if (fuerte) b.apretarObj = 0;
                p.apretar = Math.max(p.apretar, 0.7 * k);
                p.separar = Math.max(p.separar, 0.6 * k);
                this.motas(x, y - 10, fuerte ? 10 : 4, { v: 50, sube: 40, s0: 0.4, vida: 1300, flotar: 14, depth: 26 });
                if (fuerte) for (var i = 0; i < 6; i++) {
                    var an = i / 6 * Math.PI * 2;
                    this.particula("mota", x + Math.cos(an) * 10, y - 26 + Math.sin(an) * 6, { vx: Math.cos(an) * 40, vy: Math.sin(an) * 26 - 20, vida: 900, s0: 0.9, s1: 0.3, alfa: 0.85, depth: 26 });
                }
                break;
            case "corteza":
                p.temblor = 2.5 * k;
                p.astillas = 1;
                p.luz = 0;
                this.motas(x, y, fuerte ? 10 : 3, { tex: "astilla", v: 80, sube: 50, g: 260, s0: 0.45, s1: 0.3, tint: 0xb07a45, vida: 800, giro: 6, depth: 26 });
                this.motas(x, y + 6, fuerte ? 8 : 3, { tex: "punto", v: 50, sube: 10, g: 220, s0: 0.25, s1: 0.12, tint: 0x5c3a1a, vida: 700, depth: 26 });
                break;
            case "hoja":
                p.luz = 0;
                p.temblor = 2 * k;
                this.motas(x, y, fuerte ? 5 : 2, { tex: "hojita", v: 50, sube: 40, g: 80, s0: 0.6, s1: 0.4, tint: 0xb5a33c, vida: 1100, giro: 4, flotar: 20, depth: 26 });
                break;
            case "pulida":
                p.reflejo = -1.5;
                p.luz = 0;
                this.particula("chispa", x + 22, y - 12, { vida: 800, s0: 0.1, s1: 0.9, tint: 0xfff3bf, giro: 3, depth: 26 });
                break;
            case "rugoso":
                p.temblor = 3 * k;
                this.motas(x, y + 6, fuerte ? 12 : 4, { tex: "punto", v: 70, sube: 10, g: 220, s0: 0.35, s1: 0.15, tint: 0x868e96, vida: 700, depth: 26 });
                break;
            case "tela":
                p.ondear = 1;
                p.reflejo = -1.5;
                this.particula("chispa", x - 10, y - 10, { vida: 700, s0: 0.1, s1: 0.7, tint: 0xffffff, giro: 2, depth: 26 });
                break;
            case "papel":
                p.ondear = 1;
                break;
            case "cristal":
                p.reflejo = -1.5;
                this.particula("chispa", x + 18, y - 16, { vida: 800, s0: 0.1, s1: 1.1, tint: 0xffffff, giro: 3, depth: 26 });
                this.particula("chispa", x - 22, y + 4, { vida: 600, s0: 0.1, s1: 0.6, tint: 0xa5d8ff, giro: -3, depth: 26 });
                break;
        }
        if (!silencioso) sonar("material:" + (mat.sonido || ""));
        b.chip.setText(mat.etiqueta || "");
        b.chipT = 2200;
        if (fuerte) this.mirarConLupa(b.id);
    };

    // ------------------------------------------------------------------ lupa de exploración

    P.mirarConLupa = function (id) {
        var lo = this.lupaObj;
        lo.id = id;
        var esCorteza = (S.materiales[id] || {}).reaccion === "corteza";
        lo.hasta = this.t + (esCorteza ? 3200 : 2200);
        sonar("lupa");
        // la corteza: la cámara se acerca un poquito para ver sus surcos
        if (esCorteza && !this.demoActiva) {
            var cam = this.cameras.main, self = this;
            this.animar({ targets: cam, zoom: 1.05, duration: 400, ease: "Sine.easeOut" });
            setTimeout(function () { self.animar({ targets: cam, zoom: 1, duration: 500, ease: "Sine.easeInOut" }); }, 1800);
        }
    };

    P.actualizarLupa = function (dt, t) {
        var lo = this.lupaObj, g = this.capas.lupa;
        var b = lo.id ? this.bandeja(lo.id) : null;
        var activa = b && !b.vacia && t < lo.hasta;
        if (!activa && lo.id && t >= lo.hasta) lo.id = null;
        var casa = this.casaLupa();
        var tx = activa ? b.x : casa.x, ty = activa ? b.y - 80 : casa.y;
        var k = Math.min(1, (this.dtReal || 16) / 1000 * 7);
        lo.x += (tx - lo.x) * k;
        lo.y += (ty - lo.y) * k;
        var grande = activa && (S.materiales[lo.id] || {}).reaccion === "corteza";
        lo.zoom += ((activa ? (grande ? 1.5 : 1) : 0) - lo.zoom) * Math.min(1, dt * 6);
        g.clear();
        var r = 16 + 30 * lo.zoom;
        g.lineStyle(9, 0x8d5a2b, 1);
        g.lineBetween(lo.x + r * 0.7, lo.y + r * 0.7, lo.x + r * 0.7 + 24, lo.y + r * 0.7 + 20);
        g.save(); g.translateCanvas(lo.x, lo.y);
        var dib = lo.id && A.LUPA[(S.materiales[lo.id] || {}).dibujo || lo.id];
        if (lo.zoom > 0.15 && dib) dib(g, r, t);
        else { g.fillStyle(0xe7f5ff, 0.7); g.fillCircle(0, 0, r); }
        g.restore();
        g.lineStyle(7, 0xfab005, 1); g.strokeCircle(lo.x, lo.y, r + 2);
        g.fillStyle(0xffffff, 0.4); g.fillEllipse(lo.x - r * 0.4, lo.y - r * 0.45, r * 0.5, r * 0.28);
    };

    // ------------------------------------------------------------------ animar (tween con respaldo por tiempo)

    var RESERVADAS = { targets: 1, duration: 1, ease: 1, delay: 1, yoyo: 1, repeat: 1, hold: 1, repeatDelay: 1, onUpdate: 1, onComplete: 1, onStart: 1 };

    /**
     * Tween con respaldo por tiempo: si el navegador casi no da cuadros (pestaña o panel en segundo plano), al
     * vencer el plazo deja los valores finales (o los iniciales si es yoyo) y llama onComplete una sola vez.
     */
    P.animar = function (cfgT) {
        var self = this;
        var objetivos = Array.isArray(cfgT.targets) ? cfgT.targets : [cfgT.targets];
        var inicio = objetivos.map(function (o) {
            var copia = {};
            Object.keys(cfgT).forEach(function (k) { if (!RESERVADAS[k] && o) copia[k] = o[k]; });
            return copia;
        });
        var alTerminar = cfgT.onComplete, alActualizar = cfgT.onUpdate;
        var hecho = false;
        return new Promise(function (resolve) {
            var terminar = function () {
                if (hecho) return;
                hecho = true;
                if (alTerminar) { try { alTerminar(); } catch (e) { console.error("[Taller] tween", e); } }
                resolve();
            };
            cfgT.onComplete = terminar;
            var tw = self.tweens.add(cfgT);
            var plazo = (Number(cfgT.duration) || 0) * (cfgT.yoyo ? 2 : 1) + (Number(cfgT.delay) || 0) + 450;
            setTimeout(function () {
                if (hecho) return;
                try { if (tw && tw.remove) tw.remove(); else if (tw && tw.stop) tw.stop(); } catch (e) { /* ya terminó */ }
                objetivos.forEach(function (o, i) {
                    if (!o) return;
                    Object.keys(cfgT).forEach(function (k) {
                        if (RESERVADAS[k]) return;
                        if (cfgT.yoyo) o[k] = inicio[i][k];
                        else if (typeof cfgT[k] === "number") o[k] = cfgT[k];
                    });
                });
                if (alActualizar) { try { alActualizar(); } catch (e) { /* noop */ } }
                terminar();
            }, plazo);
        });
    };

    P.puede = function (accion) { return R.puede(this.estado, accion); };

    P.cambiarEstado = function (nuevo) {
        if (this.estado === nuevo) return;
        this.estado = nuevo;
        emitir("estado", nuevo);
    };

    // ------------------------------------------------------------------ entrada: tocar, arrastrar y trabajar

    P.alBajar = function (pointer) {
        this.tQuieto = 0;
        if (this.demoActiva || !this.entradaOn || this.puntero) return;
        this.scale.updateBounds();
        this.hover = null;
        var x = pointer.worldX, y = pointer.worldY;
        var b = this.bandejaEn(x, y);
        if (b) {
            if (!this.puede("explorar")) return;
            if (b.vacia) { this.pista(null); sonar("boton"); return; }
            this.puntero = { id: pointer.id, b: b, x0: x, y0: y, x: x, y: y, arrastra: false, t0: this.t, modo: "bandeja" };
            this.explorar(b, true);
            if (b.mat.reaccion === "esponjoso") b.apretarObj = 1;
            return;
        }
        var modo = this.bajarObra(x, y, pointer.id);
        if (modo) { this.puntero = { id: pointer.id, x0: x, y0: y, x: x, y: y, t0: this.t, modo: modo }; return; }
        if (this.enEstacion(x, y, 20)) this.tocarEstacion(x, y);
    };

    P.alMover = function (pointer) {
        var x = pointer.worldX, y = pointer.worldY;
        var pt = this.puntero;
        if (!pt) {
            if (pointer.wasTouch || this.demoActiva || !this.entradaOn) { this.hover = null; return; }
            var b = this.bandejaEn(x, y);
            if (b && b.vacia) b = null;
            if (b !== this.hover) {
                this.hover = b;
                if (b && this.puede("explorar")) { this.reaccionMuestra(b, false); this.ambiente("explora", b.id); }
            }
            if (this.game.canvas) this.game.canvas.style.cursor = b || this.cursorObra(x, y) ? "grab" : "default";
            return;
        }
        if (pointer.id !== pt.id) return;
        pt.x = x; pt.y = y;
        this.tQuieto = 0;
        if (pt.modo !== "bandeja") { this.moverObra(pt, x, y); return; }
        if (!pt.arrastra && Math.hypot(x - pt.x0, y - pt.y0) > 14 && this.puede("arrastrar")) {
            pt.arrastra = true;
            pt.b.apretarObj = 0;
            this.empezarArrastre(pt.b);
        }
    };

    P.alSubir = function (pointer) {
        var pt = this.puntero;
        if (!pt || pointer.id !== pt.id) return;
        this.puntero = null;
        if (pt.modo !== "bandeja") { this.subirObra(pt); return; }
        pt.b.apretarObj = 0;
        if (pt.arrastra) this.soltarArrastre(pointer.worldX, pointer.worldY);
    };

    /** Tocar una muestra: explorarla y seleccionarla (la elegida se levanta con un contorno luminoso). */
    P.explorar = function (b, fuerte) {
        var primera = !this.vistos[b.id];
        this.vistos[b.id] = true;
        this.seleccion = b.id;
        this.pistaId = this.pistaId === b.id ? null : this.pistaId;
        this.reaccionMuestra(b, fuerte);
        if (fuerte) vibrar(b.mat.vibracion);
        this.ambiente("explora", b.id);
        var ok = this.esCorrecta(b.id);
        if (!this.descubierto && (this.estado === "exploracion" || this.estado === "seleccion-muestra")) this.cambiarEstado("seleccion-muestra");
        emitir("explora", { id: b.id, primera: primera, material: b.mat, correcta: ok });
    };

    // ------------------------------------------------------------------ piezas que viajan

    P.crearPieza = function (id, x, y) {
        var mat = S.materiales[id] || {};
        var g = this.add.graphics().setDepth(48);
        var pieza = { id: id, mat: mat, g: g, x: x, y: y, s: 1, p: { apretar: 0, separar: 0.3, temblor: 0, reflejo: -2, ondear: 0.5, astillas: 0, luz: -1 }, rot: 0 };
        this.dibujarPieza(pieza);
        return pieza;
    };

    P.dibujarPieza = function (pz) {
        var g = pz.g;
        g.clear();
        g.save(); g.translateCanvas(pz.x, pz.y); g.rotateCanvas(pz.rot || 0); g.scaleCanvas(pz.s, pz.s);
        var dib = A.DIBUJO[pz.mat.dibujo || pz.id];
        if (dib) dib(g, 120, 78, this.t, pz.p);
        g.restore();
    };

    P.empezarArrastre = function (b) {
        this.arrastre = this.crearPieza(b.id, b.x, b.y - 16);
        this.arrastre.desde = b;
        sonar("agarrar");
        b.crecer = 0.75;
        this.ambiente("arrastre", b.id);
        emitir("arrastre", { id: b.id });
    };

    P.actualizarArrastre = function (dt) {
        var pz = this.arrastre;
        this.objetivoArrastre = null;
        if (pz && this.puntero && this.puntero.modo === "bandeja") {
            var tx = this.puntero.x, ty = this.puntero.y - 24;
            pz.x += (tx - pz.x) * Math.min(1, dt * 18);
            pz.y += (ty - pz.y) * Math.min(1, dt * 18);
            pz.rot = clamp((tx - pz.x) / 400, -0.3, 0.3);
            if (pz.mat.reaccion === "tela" || pz.mat.reaccion === "papel") pz.p.ondear = 0.8;
            this.dibujarPieza(pz);
            this.objetivoArrastre = this.objetivoEn(this.puntero.x, this.puntero.y - 10);
        }
    };

    P.soltarArrastre = function (x, y) {
        var pz = this.arrastre;
        this.arrastre = null;
        this.objetivoArrastre = null;
        if (!pz) return;
        var obj = this.objetivoEn(x, y - 10) || this.objetivoEn(pz.x, pz.y + 20);
        if (obj) this.aplicar(pz, obj);
        else { this.devolver(pz); this.estadoLibre(); }
    };

    P.devolver = function (pz, ms) {
        var self = this;
        var b = this.bandeja(pz.id);
        sonar("soltar");
        return new Promise(function (resolve) {
            self.animar({
                targets: pz, x: b ? b.x : pz.x, y: b ? b.y - 16 : pz.y, s: 0.7, rot: 0, duration: ms || 420, ease: "Cubic.easeInOut",
                onUpdate: function () { self.dibujarPieza(pz); },
                onComplete: function () { pz.g.destroy(); if (b) b.crecer = 1.12; resolve(); }
            });
        });
    };

    P.volarPieza = function (id, hx, hy, ms) {
        var b = this.bandeja(id);
        var pz = this.crearPieza(id, b ? b.x : hx, b ? b.y - 16 : hy);
        var self = this;
        var x0 = pz.x, y0 = pz.y;
        var o = { u: 0 };
        return this.animar({
            targets: o, u: 1, duration: ms || 520, ease: "Sine.easeInOut",
            onUpdate: function () {
                pz.x = lerp(x0, hx, o.u);
                pz.y = lerp(y0, hy, o.u) - Math.sin(o.u * Math.PI) * 80;
                self.dibujarPieza(pz);
            }
        }).then(function () { return pz; });
    };

    /** La muestra que no sirve: se acerca, se detiene, rebota y vuelve a su bandeja (sin cruces ni castigos). */
    P.rechazar = function (pz, x, y, info) {
        var self = this;
        this.ambiente("rechazo", pz.id);
        this.animar({
            targets: pz, x: x, y: y, s: 0.9, duration: 220, ease: "Cubic.easeOut",
            onUpdate: function () { self.dibujarPieza(pz); },
            onComplete: function () {
                sonar("rebote");
                self.motas(x, y - 30, 4, { tex: "chispa", v: 60, sube: 30, tint: 0xffd43b, s0: 0.35, vida: 700, giro: 3 });
                self.animar({
                    targets: pz, y: y + 50, rot: 0.25, duration: 260, ease: "Quad.easeOut",
                    onUpdate: function () { self.dibujarPieza(pz); },
                    onComplete: function () { self.devolver(pz, 520).then(function () { self.estadoLibre(); }); }
                });
            }
        });
        var d = { id: pz.id, material: pz.mat };
        Object.keys(info || {}).forEach(function (k) { d[k] = info[k]; });
        emitir("rechazo", d);
    };

    // ------------------------------------------------------------------ foco y pistas

    P.dibujarFoco = function (dt) {
        var f = this.foco;
        f.on += (f.obj - f.on) * Math.min(1, dt * 5);
        var g = this.capas.foco;
        g.clear();
        if (f.on < 0.01) return;
        var L = this.L, Pp = L.papel;
        var cx, cy, rx, ry;
        if (f.tipo === "bandejas") {
            var b0 = L.bandejas[0], b4 = L.bandejas[4];
            cx = (b0.x + b4.x) / 2; cy = b0.y; rx = (b4.x - b0.x) / 2 + b0.w * 0.75; ry = 92;
        } else if (f.tipo === "libro") {
            cx = this.libro.x; cy = this.libro.y; rx = 150 * this.libro.s + 40; ry = 70 * this.libro.s + 40;
        } else if (f.tipo === "pared") {
            cx = L.W / 2; cy = L.galeria[0].y; rx = (L.galeria[3].x - L.galeria[0].x) / 2 + 100; ry = 80;
        } else {
            cx = Pp.cx; cy = Pp.cy + 14; rx = Pp.w / 2 + 70; ry = Pp.h / 2 + 64;
        }
        for (var k = 0; k < 3; k++) {
            var e = k * 16;
            var pts = [{ x: -10, y: -10 }, { x: L.W + 10, y: -10 }, { x: L.W + 10, y: H + 10 }, { x: -10, y: H + 10 }, { x: -10, y: -10 }];
            for (var i = 0; i <= 56; i++) {
                var an = -Math.PI / 2 - i / 56 * Math.PI * 2;
                pts.push({ x: cx + Math.cos(an) * (rx + e), y: cy + Math.sin(an) * (ry + e) });
            }
            g.fillStyle(0x1c1440, 0.16 * f.on);
            g.fillPoints(pts, true);
        }
        g.lineStyle(5, 0xffd43b, 0.85 * f.on);
        g.strokeEllipse(cx, cy, (rx - 6) * 2, (ry - 6) * 2);
    };

    P.destacar = function (on, tipo) { this.foco.obj = on ? 1 : 0; if (tipo) this.foco.tipo = tipo; };

    P.destacarUnRato = function (ms, tipo) {
        var self = this;
        this.destacar(true, tipo || "papel");
        clearTimeout(this.tFoco);
        this.tFoco = setTimeout(function () { self.destacar(false); }, ms || 1500);
    };

    P.pista = function (id) { this.pistaId = id || null; };

    // ------------------------------------------------------------------ presentación

    P.presentarTaller = function () {
        var self = this;
        var cam = this.cameras.main;
        cam.setAlpha(1);
        cam.fadeIn(500, 255, 255, 255);
        setTimeout(function () { try { cam.resetFX(); } catch (e) { /* noop */ } }, 900);
        this.animar({ targets: cam, zoom: 1, duration: 1800, ease: "Sine.easeInOut" });
        setTimeout(function () { self.amb.lampara[0] = 1.2; sonar("aparece"); }, 400);
        setTimeout(function () { self.amb.lampara[1] = 1.2; self.amb.lamparaBase = 0.3; }, 750);
        setTimeout(function () { self.amb.vientoObj = 0.9; self.lluviaHojas(6); }, 1000);
        setTimeout(function () { self.amb.robotSalto = 0.6; self.amb.pulso = 0.6; self.amb.robotMira = self.libro.x; sonar("robot"); }, 1500);
        setTimeout(function () { self.amb.vientoObj = 0.3; }, 2600);
        return sleep(2100);
    };

    /** Mueve el libro de Zeus (x, y, s, abierto, senala, caract) en ms; devuelve una promesa. */
    P.moverLibro = function (o, ms) {
        var lb = this.libro, self = this;
        lb.visible = mecanica() !== "emparejar";
        if (o.pegado != null) lb.pegado = !!o.pegado;
        if (o.atril) { o.x = this.L.atril.x; o.y = this.L.atril.y; lb.enAtril = true; }
        else if (o.x != null) lb.enAtril = false;
        var objetivo = { targets: lb, duration: ms || 600, ease: "Sine.easeInOut" };
        ["x", "y", "s", "abierto", "senala", "caract"].forEach(function (k) { if (o[k] != null) objetivo[k] = o[k]; });
        if (o.abierto != null && o.abierto > lb.abierto) setTimeout(function () { sonar("pagina"); }, (ms || 600) * 0.4);
        if (o.caract) sonar("aparece");
        return this.animar(objetivo).then(function () { self.amb.robotMira = lb.x; });
    };

    P.fiesta = function (on) {
        this.amb.fiesta = !!on;
        this.amb.vientoObj = on ? 1.2 : 0.3;
        this.amb.lamparaBase = on ? 0.9 : 0.6;
        if (on) { sonar("robot"); this.amb.robotSalto = 1; this.lluviaHojas(10); }
    };

    /** Cambia de nivel: fundido, bandejas y obra nuevas (las obras de la pared se quedan). */
    P.cargarNivel = function (n) {
        var self = this;
        var cam = this.cameras.main;
        cam.fadeOut(350, 255, 248, 235);
        return sleep(420).then(function () {
            ponerNivel(n);
            self.amb.fiesta = false;
            self.amb.lamparaBase = 0.4;
            self.ambiente("calma");
            self.prepararNivel();
            self.acomodar(self.L.W);
            self.cambiarEstado("explicacion");
            cam.fadeIn(500, 255, 248, 235);
            setTimeout(function () { try { cam.resetFX(); } catch (e) { /* noop */ } }, 900);
            sonar("aparece");
            return sleep(550);
        });
    };

    // ------------------------------------------------------------------ coordenadas y Phaser

    function lienzoRect() {
        var c = juego && juego.canvas;
        return c ? c.getBoundingClientRect() : null;
    }

    function aPantalla(x, y) {
        var r = lienzoRect();
        var w = escena ? escena.L.W : W;
        if (!r) return { x: x, y: y };
        var cam = escena && escena.cameras.main;
        if (cam && cam.zoom !== 1) {
            x = (x - cam.midPoint.x) * cam.zoom + w / 2;
            y = (y - cam.midPoint.y) * cam.zoom + H / 2;
        }
        return { x: r.left + x * r.width / w, y: r.top + y * r.height / H };
    }

    function aMundo(x, y) {
        var r = lienzoRect();
        var w = escena ? escena.L.W : W;
        if (!r) return { x: x, y: y };
        return { x: (x - r.left) * w / r.width, y: (y - r.top) * H / r.height };
    }

    function anchoPara(elem) {
        var w = elem.clientWidth || global.innerWidth || 1280;
        var h = elem.clientHeight || global.innerHeight || 720;
        var ancho = Math.round(clamp(H * w / Math.max(1, h), 960, 1700));
        escalaPantalla = Math.max(0.2, Math.min(w / ancho, h / H));
        return ancho;
    }

    function reacomodar() {
        if (!juego || !escena || !el) return;
        var antes = escalaPantalla;
        var w = anchoPara(el);
        if (w !== escena.L.W) {
            juego.scale.setGameSize(w, H);
            escena.acomodar(w);
        } else if (Math.abs(antes - escalaPantalla) > 0.01) escena.acomodar(w);
        juego.scale.refresh();
    }

    function fuentesListas() {
        if (!document.fonts || !document.fonts.load) return Promise.resolve();
        return Promise.race([
            Promise.all([document.fonts.load("700 20px Fredoka"), document.fonts.load("600 20px Fredoka")]),
            sleep(1500)
        ]).catch(function () { /* sin fuente: Arial */ });
    }

    function crearJuego() {
        W = anchoPara(el);
        juego = new Phaser.Game({
            type: Phaser.AUTO,
            parent: el,
            backgroundColor: "#fbecd3",
            banner: false,
            scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: W, height: H },
            input: { activePointers: 2 },
            render: { antialias: true },
            scene: [EscenaTaller]
        });
        global.__pedniaPhaserGame = juego;
    }

    function conEscena(fn) {
        return function () {
            if (!escena) return Promise.resolve();
            return fn.apply(null, arguments);
        };
    }

    /** Lo que escena-obra.js necesita del núcleo. */
    global.EscenaTallerInterno = {
        P: P, S: S, H: H, FUENTE: FUENTE, R: R, A: A, Horno: Horno,
        emitir: emitir, sonar: sonar, vibrar: vibrar, lerp: lerp, clamp: clamp, sleep: sleep, hex: hex,
        mecanica: mecanica, calcularLayout: calcularLayout,
        escena: function () { return escena; }
    };

    global.EscenaTaller = {
        montar: function (contenedor, config) {
            el = contenedor;
            S.cfg = config;
            S.materiales = config.materiales || {};
            S.retos = config.retos || [];
            ponerNivel(0);
            S.retos.forEach(function (r) {
                var avisos = R.revisarReto(r, S.materiales);
                if (avisos.length) console.warn("[Taller] avisos del nivel " + (r.id || ""), avisos);
            });
            if (!Phaser || !el) return Promise.resolve(false);
            return fuentesListas().then(function () {
                return new Promise(function (resolve) {
                    espera = resolve;
                    crearJuego();
                    setTimeout(function () { if (espera === resolve) { espera = null; resolve(!!escena); } }, 8000);
                });
            });
        },
        listo: function () { return !!escena; },
        al: function (nombre, fn) { cb[nombre] = fn; },
        reacomodar: reacomodar,
        estado: function (n) {
            if (n && escena && R.esEstado(n)) escena.cambiarEstado(n);
            return escena ? escena.estado : null;
        },
        entrada: function (on) { if (escena) { escena.entradaOn = !!on; escena.tQuieto = 0; if (!on) escena.hover = null; } },
        ayudaAutomatica: function (on) { if (escena) escena.ayudaAuto = !!on; },
        pista: function (id) { if (escena) escena.pista(id); },
        presentarTaller: conEscena(function () { return escena.presentarTaller(); }),
        moverLibro: conEscena(function (o, ms) { return escena.moverLibro(o, ms); }),
        /** Mientras el libro va «pegado» a Zeus, script.js le pasa la x de Zeus en cada cuadro. */
        libroSigue: function (x, y) { if (escena && escena.libro.pegado) { escena.libro.x = x - 70; if (y != null) escena.libro.y = y; } },
        destacar: function (on, tipo) { if (escena) escena.destacar(on, tipo); },
        demo: conEscena(function (mano) { return escena.demo(mano); }),
        cancelarDemo: function () { if (escena) escena.cancelarDemo(); },
        finalizar: conEscena(function () { return escena.finalizar(); }),
        enmarcar: conEscena(function () { return escena.enmarcar(); }),
        cargarNivel: conEscena(function (n) { return escena.cargarNivel(n); }),
        fiesta: function (on) { if (escena) escena.fiesta(on); },
        ambiente: function (ev, id) { if (escena) escena.ambiente(ev, id); },
        pausar: function (on) {
            if (!escena) return;
            escena.pausado = !!on;
            if (on) escena.tweens.pauseAll(); else escena.tweens.resumeAll();
        },
        nivel: function () { return { nivel: S.nivel, total: S.retos.length, reto: S.reto, mecanica: mecanica() }; },
        layout: function () { return escena ? escena.L : calcularLayout(W); },
        progreso: function () { return escena ? escena.infoObra() : null; },
        aPantalla: aPantalla,
        aMundo: aMundo,
        probar: {}
    };
})(typeof window !== "undefined" ? window : globalThis);
