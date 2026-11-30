/**
 * Obra de la estación de arte (se carga después de escena-taller.js y añade métodos a su prototipo).
 *
 * La hoja es un rectángulo frontal sobre la mesa (L.papel). Su dibujo vive en dos texturas horneadas: la base
 * (papel, páginas del libro o el contorno del árbol) y las marcas (crayón, huellas de hoja, impresiones). Al
 * terminar el nivel esas dos imágenes se enmarcan y viajan a su marco de la pared, donde se quedan.
 *
 * Mecánicas (config.retos[n].mecanica):
 *  - frotar: elegir la corteza → se pone en la mesa, el papel encima, el crayón al lado → frotar en cualquier
 *    dirección revela las marcas solo donde se frotó (cuadrícula de ReglasTaller, umbral sin exigir el 100 %).
 *  - estampar: elegir la hoja seca → mojarla con toquecitos en la almohadilla → llevarla a cada círculo y
 *    mantenerla apretada hasta llenar el anillo (soltar antes deja una huella suave que se puede reforzar).
 *  - emparejar: el libro abierto con 4 impresiones; cada material se arrastra hasta la suya.
 *  - portada: cada zona del árbol (copa, tronco, suelo) necesita su material debajo; luego se frota con el
 *    crayón del color que se quiera. Una zona sin material está lisa: el crayón no deja nada.
 */
(function (global) {
    "use strict";

    var I = global.EscenaTallerInterno;
    if (!I) return;
    var P = I.P, S = I.S, R = I.R, A = I.A, Horno = I.Horno;
    var emitir = I.emitir, sonar = I.sonar, vibrar = I.vibrar, lerp = I.lerp, clamp = I.clamp, sleep = I.sleep, hex = I.hex;
    var mecanica = I.mecanica;

    function juegoCfg(k) { return ((S.cfg && S.cfg.juego) || {})[k] || {}; }

    /** Zona de la portada para (u, v) en 0..1: 0 copa, 1 tronco, 2 suelo, -1 fuera. */
    function zonaUV(u, v) {
        if (Math.pow((u - 0.5) / 0.3, 2) + Math.pow((v - 0.34) / 0.31, 2) <= 1) return 0;
        if (Math.abs(u - 0.5) <= 0.08 && v >= 0.5 && v <= 0.86) return 1;
        if (v >= 0.86 && v <= 0.985 && u >= 0.03 && u <= 0.97) return 2;
        return -1;
    }

    // ------------------------------------------------------------------ preparar la obra del nivel

    P.prepararObra = function () {
        var self = this, Pp = this.L.papel, mec = mecanica();
        // la obra anterior se queda en la pared; la que no se colgó se borra
        if (this.obra && !this.obra.colgada) { this.obra.base.destruir(); this.obra.marcas.destruir(); }
        this.obra = {
            base: new Horno(this, Pp.x0, Pp.y0, Pp.w, Pp.h, 12),
            marcas: new Horno(this, Pp.x0, Pp.y0, Pp.w, Pp.h, 13),
            w: Pp.w, h: Pp.h, colgada: false, nivel: S.nivel
        };
        (this.textosHuella || []).forEach(function (t) { t.destroy(); });
        this.textosHuella = [];
        this.herr = null;
        this.prog = 0;
        this.progVisto = -1;
        this.completo = false;
        this.listoTrabajo = false;
        this.tFrag = [];
        this.papelFx = { brillo: 0, brilloObj: 0, temblor: 0, marca: null, estacion: 1, cerca: 0, oro: 0, liso: null };
        this.papelVisible = mec !== "frotar";
        this.papelCae = 0;
        this.bajo = { id: null, a: 0 };
        this.tallo = 0;
        this.avisoLiso = 0;
        this.marcasSucias = true;
        this.tBake = -1000;
        var fr = juegoCfg("frotado");
        this.umbral = clamp(Number(fr.umbral) || 0.8, 0.5, 0.95);
        var cols = clamp(Math.round(fr.columnas) || 22, 8, 40), filas = clamp(Math.round(fr.filas) || 12, 4, 24);
        this.grid = null;
        if (mec === "frotar" || mec === "portada") {
            var zonaDe = null, bloq = null;
            if (mec === "portada") {
                zonaDe = [];
                for (var f = 0; f < filas; f++) for (var c = 0; c < cols; c++) zonaDe.push(zonaUV((c + 0.5) / cols, (f + 0.5) / filas));
                bloq = { 0: true, 1: true, 2: true };
            }
            this.grid = R.crearFrotado(cols, filas, {
                zonaDe: zonaDe, bloqueadas: bloq, fuerza: Number(fr.fuerza) || undefined,
                topePasada: Number(fr.topePasada) || undefined, vecinas: fr.vecinas == null ? undefined : Number(fr.vecinas)
            });
            this.colorCelda = this.grid.pintura.map(function () { return -1; });
        }
        if (mec === "portada") {
            this.zonas = (S.reto.zonas || []).map(function (z) { return { def: z, colocado: false, lista: false, p: 0 }; });
            this.crayones = (S.reto.crayones || []).map(function (c) { return { id: c.id, color: hex(c.color), alza: 0 }; });
            this.colorSel = 0;
        }
        if (mec === "estampar") {
            var sc = juegoCfg("sello");
            this.sellosDef = S.reto.sellos || [];
            this.sellos = R.crearSellos(this.sellosDef.length, Number(sc.listo) || 0.85);
            this.msLleno = Number(sc.msLleno) || 1400;
            this.tintaToque = Number(sc.tintaPorToque) || 0.34;
            this.tampon = { golpe: 0 };
        }
        if (mec === "emparejar") {
            var orden = R.barajar(S.reto.huellas || [], Math.random);
            this.huellas = orden.map(function (id) { return { id: id, hecha: false, material: null, brillo: 0 }; });
            this.libro.visible = false;
        } else if (S.nivel > 0) {
            this.libro.visible = true;
        }
        this.generarMarcas();
        this.pintarBase();
        this.obra.base.img.setVisible(this.papelVisible);
        this.obra.marcas.img.setVisible(this.papelVisible);
    };

    /** Si cambia el tamaño de la hoja (otro ancho de pantalla), se rehacen las texturas con el mismo progreso. */
    P.acomodarObra = function () {
        var Pp = this.L.papel, o = this.obra;
        if (!o) return;
        if (o.w !== Pp.w || o.h !== Pp.h || o.base.x0 !== Pp.x0) {
            var visible = o.base.img.visible;
            o.base.destruir(); o.marcas.destruir();
            o.base = new Horno(this, Pp.x0, Pp.y0, Pp.w, Pp.h, 12);
            o.marcas = new Horno(this, Pp.x0, Pp.y0, Pp.w, Pp.h, 13);
            o.w = Pp.w; o.h = Pp.h;
            o.base.img.setVisible(visible); o.marcas.img.setVisible(visible);
            this.generarMarcas();
            this.pintarBase();
            this.marcasSucias = true;
        }
        if (this.herr) this.limitarHerr(this.herr);
    };

    /** Las obras de la pared se recolocan en su marco (al cambiar el ancho). */
    P.colgarObras = function () {
        var L = this.L;
        this.obrasPared.forEach(function (o, i) {
            if (!o || o.viajando) return;
            var s = L.galeria[i];
            [o.base.img, o.marcas.img].forEach(function (im) {
                im.setScale(o.sc).setPosition(s.x - o.iw / 2, s.y - o.ih / 2).setDepth(3.9);
            });
        });
    };

    /** Los trazos del crayón (frotar y portada) y las impresiones del libro (emparejar), en coordenadas locales. */
    P.generarMarcas = function () {
        var mec = mecanica(), w = this.L.papel.w, h = this.L.papel.h, l = this.grid, self = this;
        this.marcasLista = [];
        this.grietas = [];
        var celda = function (x, y) {
            var c = clamp(Math.floor(x / w * l.cols), 0, l.cols - 1), f = clamp(Math.floor(y / h * l.filas), 0, l.filas - 1);
            return f * l.cols + c;
        };
        if (mec === "frotar") {
            var lista = A.marcas(A.RELIEVE.corteza, 0, 0, w, h, { densidad: 15, semilla: 31, vetas: true, largo: [3, 6] });
            var rnd = A.prng(77);
            lista.forEach(function (m) { m.celda = celda((m.x1 + m.x2) / 2, (m.y1 + m.y2) / 2); m.tono = rnd() < 0.16 ? 1 : 0; });
            this.marcasLista = lista;
            for (var y = 6; y < h - 6; y += 9) for (var x = 4; x < w - 4; x += 3) {
                if (A.RELIEVE.corteza(x, y) === 0 && A.RELIEVE.corteza(x, y - 4) === 0 && (x + y) % 5 === 0) this.grietas.push({ x: x, y: y });
            }
        } else if (mec === "portada") {
            var tipos = (S.reto.zonas || []).map(function (z) { return A.RELIEVE[z.relieve] || A.RELIEVE.corteza; });
            tipos.forEach(function (rel, z) {
                var lz = A.marcas(rel, 0, 0, w, h, { densidad: 18, semilla: 50 + z, vetas: z === 1, dentro: function (x, y) { return zonaUV(x / w, y / h) === z; } });
                lz.forEach(function (m) { m.celda = celda((m.x1 + m.x2) / 2, (m.y1 + m.y2) / 2); m.zona = z; });
                self.marcasLista = self.marcasLista.concat(lz);
            });
        } else if (mec === "emparejar") {
            this.cajasHuella();
            this.huellas.forEach(function (hu, i) {
                var c = hu.caja;
                var rel = A.PIEZA[hu.id] || A.PIEZA.corteza;
                hu.marcas = A.marcas(function (x, y) { return rel(x, y, c.w, c.h); }, c.x, c.y, c.w, c.h, { densidad: 9, semilla: 90 + i, vetas: hu.id === "corteza" });
            });
        }
    };

    /** Cajas de las 4 impresiones (local): dos en cada página del libro. */
    P.cajasHuella = function () {
        var w = this.L.papel.w, h = this.L.papel.h;
        var pagina = (w - 36) / 2;
        var cw = Math.min(140, pagina / 2 - 18), ch = h - 86;
        this.huellas.forEach(function (hu, i) {
            var pg = i < 2 ? 0 : 1, k = i % 2;
            var x0 = 18 + pg * (pagina + 0) + pagina * (k ? 0.75 : 0.25) - cw / 2 + (pg ? 8 : -8) * 0;
            hu.caja = { x: x0, y: 26, w: cw, h: ch };
        });
    };

    // ------------------------------------------------------------------ pintar la base y las marcas

    P.pintarBase = function () {
        var self = this, mec = mecanica(), w = this.L.papel.w, h = this.L.papel.h;
        this.obra.base.pintar(function (g) {
            if (mec === "emparejar") {
                g.fillStyle(0x2b8a3e, 1); g.fillRoundedRect(0, 0, w, h, 14);
                g.fillStyle(0xfffaf0, 1); g.fillRect(10, 10, w / 2 - 12, h - 20); g.fillRect(w / 2 + 2, 10, w / 2 - 12, h - 20);
                g.fillStyle(0xe9dcc3, 1); g.fillRect(w / 2 - 4, 10, 8, h - 20);
                g.lineStyle(1, 0xe9dcc3, 1);
                for (var r = 30; r < h - 20; r += 22) { g.lineBetween(18, r, w / 2 - 12, r); g.lineBetween(w / 2 + 12, r, w - 18, r); }
                self.huellas.forEach(function (hu) {
                    var c = hu.caja;
                    g.fillStyle(0xf8f1e4, 1); g.fillRect(c.x - 4, c.y - 4, c.w + 8, c.h + 8);
                    g.lineStyle(1.5, 0xd9c49c, 1); g.strokeRect(c.x - 4, c.y - 4, c.w + 8, c.h + 8);
                    g.lineStyle(2, 0xc9b48f, 1); g.lineBetween(c.x + 10, c.y + c.h + 30, c.x + c.w - 10, c.y + c.h + 30);
                });
                return;
            }
            g.fillStyle(0xfffdf6, 1); g.fillRect(0, 0, w, h);
            var rnd = A.prng(12);
            for (var k = 0; k < w * h / 260; k++) { g.fillStyle(0xe9e2d0, 0.6); g.fillCircle(rnd() * w, rnd() * h, 0.7 + rnd() * 0.6); }
            // el papel apoyado sobre el relieve: se adivinan (muy suave) los bultos de lo que hay debajo
            if (mec === "frotar" && self.bajo.id) {
                for (var y = 2; y < h; y += 6) for (var x = 2; x < w; x += 6) {
                    if (A.RELIEVE.corteza(x, y) === 0) { g.fillStyle(0xd8cfbd, 0.22); g.fillRect(x - 1, y - 1, 3, 3); }
                }
            }
            if (mec === "portada") {
                g.lineStyle(1.6, 0xadb5bd, 0.9);
                var cop = [];
                for (var a = 0; a <= 48; a++) { var an = a / 48 * Math.PI * 2; cop.push({ x: w * (0.5 + Math.cos(an) * 0.3), y: h * (0.34 + Math.sin(an) * 0.31) }); }
                g.strokePoints(cop, true);
                g.strokeRect(w * 0.42, h * 0.5, w * 0.16, h * 0.36);
                g.strokeRect(w * 0.03, h * 0.86, w * 0.94, h * 0.125);
                // el sol y unos pajaritos dibujados a lápiz
                g.strokeCircle(w * 0.88, h * 0.16, 16);
                for (var s2 = 0; s2 < 8; s2++) { var as = s2 / 8 * Math.PI * 2; g.lineBetween(w * 0.88 + Math.cos(as) * 20, h * 0.16 + Math.sin(as) * 20, w * 0.88 + Math.cos(as) * 27, h * 0.16 + Math.sin(as) * 27); }
                [[0.12, 0.2], [0.18, 0.28]].forEach(function (q) { g.lineBetween(w * q[0] - 8, h * q[1] - 3, w * q[0], h * q[1]); g.lineBetween(w * q[0], h * q[1], w * q[0] + 8, h * q[1] - 3); });
            }
            g.lineStyle(2, 0xe3d9c3, 1); g.strokeRect(1, 1, w - 2, h - 2);
        }, true);
    };

    P.pintarMarcas = function () {
        var self = this, mec = mecanica(), w = this.L.papel.w, h = this.L.papel.h;
        this.obra.marcas.pintar(function (g) {
            if (mec === "frotar" || mec === "portada") self.trazosCrayon(g);
            else if (mec === "estampar") {
                var color = hex(S.reto.crayon || "#2f9e44");
                if (self.tallo > 0.01) {
                    var base = { x: w * 0.08, y: h * 0.92 };
                    var pts = [base, { x: w * 0.3, y: h * 0.78 }, { x: w * 0.55, y: h * 0.7 }, { x: w * 0.85, y: h * 0.66 }];
                    var n = Math.max(2, Math.round(pts.length * self.tallo));
                    g.lineStyle(7, 0x8b5a2b, 0.9); g.strokePoints(pts.slice(0, n), false);
                    self.sellosDef.forEach(function (sd, i) {
                        var sx = sd.u * w, sy = sd.v * h, s = h * 0.5;
                        var tx = sx - Math.sin(sd.ang) * s * 0.55, ty = sy + Math.cos(sd.ang) * s * 0.55;
                        var cerca = pts[Math.min(3, i + 1)];
                        if (self.tallo > 0.4 + i * 0.15) { g.lineStyle(4, 0x8b5a2b, 0.9); g.lineBetween(tx, ty, cerca.x, cerca.y); }
                    });
                }
                self.sellosDef.forEach(function (sd, i) {
                    A.huellaHoja(g, sd.u * w, sd.v * h, h * 0.5, sd.ang, self.sellos.intensidad[i], color);
                });
            } else if (mec === "emparejar") {
                var colores = { corteza: 0x8b5a2b, hoja: 0x5c940d, concha: 0xe8590c, pina: 0xa0522d };
                self.huellas.forEach(function (hu) {
                    var col = hu.hecha ? (colores[hu.id] || 0x7b4a24) : 0x6c6560;
                    var porA = {};
                    hu.marcas.forEach(function (m) {
                        var q = Math.max(0.2, Math.round(m.a * 4) / 4);
                        (porA[q] || (porA[q] = [])).push(m);
                    });
                    Object.keys(porA).forEach(function (q) {
                        g.lineStyle(1.8, col, Number(q));
                        porA[q].forEach(function (m) { g.lineBetween(m.x1, m.y1, m.x2, m.y2); });
                    });
                    if (hu.hecha && hu.material) {
                        var dib = A.DIBUJO[(S.materiales[hu.material] || {}).dibujo || hu.material];
                        var c = hu.caja;
                        g.fillStyle(0xffffff, 0.9); g.fillCircle(c.x + c.w - 4, c.y + c.h - 4, 24);
                        g.lineStyle(2.5, 0x51cf66, 1); g.strokeCircle(c.x + c.w - 4, c.y + c.h - 4, 24);
                        if (dib) { g.save(); g.translateCanvas(c.x + c.w - 4, c.y + c.h - 2); g.scaleCanvas(0.42, 0.42); dib(g, 100, 80, 0, { alfa: 1 }); g.restore(); }
                    }
                });
            }
        }, true);
        this.marcasSucias = false;
        this.tBake = this.t;
    };

    /** Trazos de crayón agrupados por color e intensidad (un lineStyle por grupo). */
    P.trazosCrayon = function (g) {
        var l = this.grid, mec = mecanica(), self = this;
        var base = hex(S.reto.crayon || "#7b4a24");
        var claro = 0xc0763a;
        var grupos = {};
        this.marcasLista.forEach(function (m) {
            var rv = 1 - l.pintura[m.celda];
            if (rv <= m.umbral) return;
            var a = Math.min(1, (rv - m.umbral) / 0.22) * m.a;
            if (a < 0.08) return;
            var q = Math.ceil(a * 5) / 5;
            var col;
            if (mec === "portada") {
                var ci = self.colorCelda[m.celda];
                col = self.crayones[ci < 0 ? 0 : ci].color;
            } else col = m.tono ? claro : base;
            var gr = m.ancho > 2.2 ? 1 : 0;
            var k = col + "|" + q + "|" + gr;
            (grupos[k] || (grupos[k] = { col: col, a: q, ancho: gr ? 2.8 : 1.8, lista: [] })).lista.push(m);
        });
        Object.keys(grupos).forEach(function (k) {
            var gr = grupos[k];
            g.lineStyle(gr.ancho, gr.col, gr.a);
            gr.lista.forEach(function (m) { g.lineBetween(m.x1, m.y1, m.x2, m.y2); });
        });
    };

    // ------------------------------------------------------------------ información y progreso

    P.progresoObra = function () { return this.prog || 0; };

    P.infoObra = function () {
        return {
            p: this.prog || 0, umbral: this.umbral, mecanica: mecanica(), descubierto: this.descubierto, completo: this.completo,
            tinta: this.sellos ? this.sellos.tinta : null, estado: this.estado, listo: this.listoTrabajo,
            zonas: this.zonas ? this.zonas.map(function (z) { return { id: z.def.id, colocado: z.colocado, p: z.p }; }) : null,
            huellas: this.huellas ? this.huellas.map(function (h) { return { id: h.id, hecha: h.hecha }; }) : null
        };
    };

    /** ¿Es la muestra que el nivel busca? (para el brillo de pista y la voz). */
    P.esCorrecta = function (id) {
        var mec = mecanica();
        if (mec === "frotar" || mec === "estampar") return R.validar(S.reto, id, S.materiales).ok;
        if (mec === "emparejar") return (this.huellas || []).some(function (h) { return !h.hecha && R.emparejar(h.id, id, S.materiales).ok; });
        if (mec === "portada") return (this.zonas || []).some(function (z) { return !z.colocado && z.def.material === id; });
        return false;
    };

    P.estadoLibre = function () {
        if (this.completo) return;
        if (this.listoTrabajo) this.cambiarEstado(this.prog > 0.001 ? R.estadoTrabajo(this.prog, this.umbral) : "seleccion-crayon");
        else this.cambiarEstado(this.seleccion ? "seleccion-muestra" : "exploracion");
    };

    P.actualizarProgreso = function () {
        var mec = mecanica(), p = 0, self = this;
        if (mec === "frotar") p = R.progreso(this.grid);
        else if (mec === "portada") {
            var listas = 0;
            this.zonas.forEach(function (z, i) {
                z.p = R.progreso(self.grid, i);
                if (!z.lista && z.p >= self.umbral) {
                    z.lista = true;
                    self.zonaLista(i);
                }
                if (z.lista) listas++;
            });
            p = this.zonas.reduce(function (s, z) { return s + Math.min(1, z.p / self.umbral); }, 0) / Math.max(1, this.zonas.length) * this.umbral;
            if (listas === this.zonas.length) p = Math.max(p, this.umbral);
        } else if (mec === "estampar") p = R.progresoSellos(this.sellos) * this.umbral;
        else if (mec === "emparejar") p = this.huellas.filter(function (h) { return h.hecha; }).length / this.huellas.length * this.umbral;
        this.prog = p;
        var frag = Math.floor(Math.min(1, p / this.umbral) * 6 + 0.0001);
        for (var q = 0; q < frag; q++) if (!this.tFrag[q]) { this.tFrag[q] = this.t; sonar("brillo"); }
        if (p >= this.umbral - 1e-6) {
            if (!this.completo) {
                this.completo = true;
                this.entradaOn = false;
                this.puntero = null;
                if (this.herr) this.herr.enMano = false;
                this.seleccion = null;
                this.hover = null;
                this.pistaId = null;
                this.lupaObj.id = null;
                this.papelFx.marca = null;
                this.bandejas.forEach(function (b) { b.chipT = 0; });
                this.cambiarEstado("textura-completa");
                emitir("trabajo", { p: 1, estado: this.estado });
                emitir("completo", { nivel: S.nivel, mecanica: mec });
            }
            return;
        }
        if (this.listoTrabajo) this.cambiarEstado(R.estadoTrabajo(p, this.umbral));
        if (Math.abs(p - this.progVisto) >= 0.01) {
            this.progVisto = p;
            emitir("trabajo", { p: p / this.umbral, estado: this.estado });
        }
    };

    /** Una zona de la portada quedó lista: destello sobre ella. */
    P.zonaLista = function (i) {
        var Pp = this.L.papel, self = this;
        sonar("ding");
        for (var k = 0; k < 14; k++) {
            var u, v, n = 0;
            do { u = Math.random(); v = Math.random(); n++; } while (zonaUV(u, v) !== i && n < 40);
            (function (x, y, d) {
                setTimeout(function () { self.particula("chispa", x, y, { vida: 800, s0: 0.1, s1: 0.7, tint: 0xffd43b, giro: 3, depth: 31 }); }, d);
            })(Pp.x0 + u * Pp.w, Pp.y0 + v * Pp.h, k * 50);
        }
        emitir("zonaLista", { zona: (this.zonas[i] || {}).def });
    };

    // ------------------------------------------------------------------ dónde cae lo que se suelta

    P.enPapel = function (x, y, m) {
        var Pp = this.L.papel, mm = m || 0;
        return x >= Pp.x0 - mm && x <= Pp.x1 + mm && y >= Pp.y0 - mm && y <= Pp.y1 + mm;
    };
    P.enEstacion = function (x, y, m) { return this.enPapel(x, y, m); };

    P.uv = function (x, y) { var Pp = this.L.papel; return { u: (x - Pp.x0) / Pp.w, v: (y - Pp.y0) / Pp.h }; };

    /** Objetivo de una muestra que se arrastra: la hoja, una impresión del libro o una zona del árbol. */
    P.objetivoEn = function (x, y) {
        var mec = mecanica();
        if (!this.enPapel(x, y, 34)) return null;
        if (mec === "frotar" || mec === "estampar") return { tipo: "papel" };
        var q = this.uv(x, y), Pp = this.L.papel;
        if (mec === "emparejar") {
            var mejor = -1, md = 1e9;
            this.huellas.forEach(function (h, i) {
                var c = h.caja, cx = (c.x + c.w / 2) / Pp.w, cy = (c.y + c.h / 2) / Pp.h;
                var d = Math.abs(q.u - cx) * Pp.w + Math.abs(q.v - cy) * Pp.h * 0.5;
                if (d < md) { md = d; mejor = i; }
            });
            return mejor >= 0 ? { tipo: "huella", i: mejor } : null;
        }
        if (mec === "portada") {
            var z = zonaUV(clamp(q.u, 0, 1), clamp(q.v, 0, 1));
            if (z < 0) {
                var centros = [[0.5, 0.34], [0.5, 0.68], [0.5, 0.93]], md2 = 1e9;
                centros.forEach(function (c, i) { var d = Math.hypot((q.u - c[0]) * Pp.w, (q.v - c[1]) * Pp.h); if (d < md2) { md2 = d; z = i; } });
            }
            return { tipo: "zona", i: z };
        }
        return null;
    };

    /** Soltar una muestra sobre su objetivo. */
    P.aplicar = function (pz, obj) {
        var mec = mecanica(), Pp = this.L.papel;
        if (!this.puede("aplicar")) { this.devolver(pz); return; }
        if (mec === "frotar" || mec === "estampar") {
            if (this.descubierto) { this.devolver(pz); return; }
            this.cambiarEstado("validacion");
            if (!R.validar(S.reto, pz.id, S.materiales).ok) { this.rechazar(pz, clamp(pz.x, Pp.x0 + 60, Pp.x1 - 60), Pp.y1 - 20, {}); return; }
            this.prepararEstacion(pz);
            return;
        }
        if (mec === "emparejar") {
            var h = this.huellas[obj.i];
            var c = h.caja, cx = Pp.x0 + c.x + c.w / 2, cy = Pp.y0 + c.y + c.h / 2;
            if (h.hecha) { this.devolver(pz); return; }
            var r = R.emparejar(h.id, pz.id, S.materiales);
            if (!r.ok) { this.rechazar(pz, cx, cy + 20, { huella: h.id, liso: r.liso }); return; }
            this.encajar(h, pz);
            return;
        }
        if (mec === "portada") {
            var z = this.zonas[obj.i];
            var cen = [[0.5, 0.3], [0.5, 0.68], [0.5, 0.92]][obj.i];
            var zx = Pp.x0 + cen[0] * Pp.w, zy = Pp.y0 + cen[1] * Pp.h;
            if (z.colocado) { this.devolver(pz); return; }
            if (z.def.material !== pz.id) { this.rechazar(pz, zx, zy, { zona: z.def.id, pistaZona: z.def.pista }); return; }
            this.colocarZona(obj.i, pz, zx, zy);
        }
    };

    /** Tocar la hoja con una muestra seleccionada: la muestra vuela y se aplica ahí. */
    P.tocarEstacion = function (x, y) {
        var self = this;
        if (this.seleccion && this.puede("aplicar")) {
            var b = this.bandeja(this.seleccion);
            if (!b || b.vacia) return;
            var obj = this.objetivoEn(x, y);
            if (!obj) return;
            var sel = this.seleccion;
            this.volarPieza(sel, x, y, 480).then(function (pz) { self.aplicar(pz, obj); });
            return;
        }
        if (!this.listoTrabajo) emitir("toqueVacio", {});
    };

    // ------------------------------------------------------------------ nivel 1 y 2: la muestra correcta prepara la estación

    P.prepararEstacion = function (pz) {
        var self = this, Pp = this.L.papel, mec = mecanica();
        this.descubierto = true;
        this.pistaId = null;
        this.seleccion = pz.id;
        var b = this.bandeja(pz.id);
        if (b) b.vacia = true;
        this.entradaOn = false;
        this.cambiarEstado("preparacion-estacion");
        this.ambiente("elegida", pz.id);
        this.destacar(true, "papel");
        sonar("acierto");
        this.motas(pz.x, pz.y, 12, { tex: "chispa", v: 80, sube: 20, tint: 0xffd43b, s0: 0.35, vida: 800, giro: 3 });
        emitir("descubierto", { id: pz.id });
        if (mec === "estampar") {
            var rp = this.reposoHoja();
            return this.animar({ targets: pz, x: rp.x, y: rp.y, s: 0.75, rot: -1.1, duration: 700, ease: "Sine.easeInOut", onUpdate: function () { self.dibujarPieza(pz); } }).then(function () {
                pz.g.destroy();
                self.herr = { tipo: "hoja", x: rp.x, y: rp.y, rot: -1.1, enMano: false, presion: 0, spot: -1, salto: 1, lev: 0 };
                self.cambiarEstado("seleccion-crayon");
                self.listoTrabajo = true;
                self.destacar(false);
                self.entradaOn = true;
                emitir("preparado", { mecanica: mec });
            });
        }
        // la corteza baja a la mesa, el papel cae encima y aparece el crayón
        return sleep(500).then(function () {
            self.cambiarEstado("colocacion-material");
            return self.animar({ targets: pz, x: Pp.cx, y: Pp.cy, s: 2.6, rot: 0, duration: 800, ease: "Sine.easeInOut", onUpdate: function () { self.dibujarPieza(pz); } });
        }).then(function () {
            sonar("material:" + (pz.mat.sonido || "madera"));
            self.bajo.id = pz.id;
            self.bajo.a = 0;
            self.pintarBase();
            self.animar({ targets: self.bajo, a: 1, duration: 400 });
            return self.animar({ targets: pz, s: 2.9, duration: 400, onUpdate: function () { pz.g.setAlpha(1 - self.bajo.a); self.dibujarPieza(pz); } });
        }).then(function () {
            pz.g.destroy();
            self.cambiarEstado("colocacion-papel");
            sonar("papel");
            self.papelVisible = true;
            self.papelCae = 1;
            self.obra.base.img.setVisible(true);
            self.obra.marcas.img.setVisible(true);
            return self.animar({ targets: self, papelCae: 0, duration: 700, ease: "Bounce.easeOut" });
        }).then(function () {
            self.cambiarEstado("seleccion-crayon");
            var rp = self.L.reposo;
            self.herr = { tipo: "crayon", x: rp.x, y: rp.y, rot: 0, enMano: false, tomado: false, salto: 1, lev: 0 };
            sonar("aparece");
            self.listoTrabajo = true;
            self.destacar(false);
            self.entradaOn = true;
            emitir("preparado", { mecanica: mec });
        });
    };

    P.reposoHoja = function () { var T = this.L.tampon; return { x: T.x + T.w / 2 + 130, y: T.y - 4 }; };

    // ------------------------------------------------------------------ nivel 3: encajar en su huella

    P.encajar = function (h, pz) {
        var self = this, Pp = this.L.papel, c = h.caja;
        var tx = Pp.x0 + c.x + c.w - 4, ty = Pp.y0 + c.y + c.h - 4;
        h.hecha = true;
        h.material = pz.id;
        var b = this.bandeja(pz.id);
        if (b) b.vacia = true;
        this.seleccion = null;
        this.pistaId = null;
        this.listoTrabajo = true;
        vibrar([10, 30, 10]);
        sonar("encaje");
        this.animar({ targets: pz, x: tx, y: ty, s: 0.42, rot: 0, duration: 380, ease: "Back.easeIn", onUpdate: function () { self.dibujarPieza(pz); } }).then(function () {
            pz.g.destroy();
            self.marcasSucias = true;
            h.brillo = 1;
            for (var k = 0; k < 12; k++) self.particula("chispa", Pp.x0 + c.x + Math.random() * c.w, Pp.y0 + c.y + Math.random() * c.h, { vida: 800, s0: 0.1, s1: 0.7, tint: [0xffd43b, 0xffffff, 0x69db7c][k % 3], giro: 3, depth: 31 });
            self.ambiente("trabajar");
            var nombre = self.add.text(Pp.x0 + c.x + c.w / 2, Pp.y0 + c.y + c.h + 22, ((S.materiales[pz.id] || {}).nombre || pz.id).toUpperCase(), {
                fontFamily: I.FUENTE, fontSize: "13px", fontStyle: "bold", color: "#2b8a3e"
            }).setOrigin(0.5).setDepth(14.5);
            self.textosHuella.push(nombre);
            var quedan = self.huellas.filter(function (x) { return !x.hecha; }).length;
            emitir("encaje", { huella: h.id, id: pz.id, quedan: quedan });
            self.actualizarProgreso();
        });
    };

    // ------------------------------------------------------------------ nivel 4: poner el material debajo de su zona

    P.colocarZona = function (i, pz, zx, zy) {
        var self = this, z = this.zonas[i];
        z.colocado = true;
        var b = this.bandeja(pz.id);
        if (b) b.vacia = true;
        this.seleccion = null;
        this.pistaId = null;
        R.desbloquear(this.grid, i);
        vibrar([12, 25, 12]);
        sonar("encaje");
        this.animar({ targets: pz, x: zx, y: zy, s: 1.3, rot: 0, duration: 380, ease: "Sine.easeOut", onUpdate: function () { self.dibujarPieza(pz); } }).then(function () {
            sonar("papel");
            return self.animar({ targets: pz, s: 1.6, duration: 300, onUpdate: function () { pz.g.setAlpha(Math.max(0, 1 - (pz.s - 1.3) / 0.3)); self.dibujarPieza(pz); } });
        }).then(function () {
            pz.g.destroy();
            self.papelFx.temblor = 1;
            if (!self.herr) {
                var c = self.L.caja[self.colorSel];
                self.herr = { tipo: "crayon", x: c.x, y: c.y, rot: 0, enMano: false, tomado: false, salto: 1, lev: 0 };
            }
            if (!self.listoTrabajo) { self.listoTrabajo = true; self.cambiarEstado("seleccion-crayon"); }
            self.ambiente("elegida", pz.id);
            emitir("zona", { zona: z.def, id: pz.id, quedan: self.zonas.filter(function (q) { return !q.colocado; }).length });
        });
    };

    // ------------------------------------------------------------------ trabajar: frotar, entintar, sellar, elegir color

    P.cursorObra = function (x, y) {
        if (!this.herr || !this.puede("trabajar")) return false;
        return this.enPapel(x, y, 20) || Math.hypot(x - this.herr.x, y - this.herr.y) < 60;
    };

    /** Toque fuera de las bandejas: devuelve el modo del puntero si la obra lo toma. */
    P.bajarObra = function (x, y) {
        var h = this.herr, mec = mecanica();
        if (!this.puede("trabajar")) return null;
        if (mec === "portada") {
            for (var c = 0; c < this.crayones.length; c++) {
                var cc = this.L.caja[c];
                if (Math.abs(x - cc.x) < 46 && Math.abs(y - cc.y) < 24) { this.elegirColor(c); return "toque"; }
            }
        }
        if (mec === "estampar" && h) {
            var T = this.L.tampon;
            if (Math.abs(x - T.x) < T.w / 2 + 20 && Math.abs(y - T.y) < T.h / 2 + 26) { this.entintar(); return "toque"; }
            if (Math.hypot(x - h.x, y - h.y) < 70 || (this.enPapel(x, y, 0) && this.sellos.tinta > 0.02)) {
                h.enMano = true;
                h.presion = 0;
                h.spot = -1;
                sonar("agarrar");
                this.moverHoja(x, y);
                return "hoja";
            }
            return null;
        }
        if ((mec === "frotar" || mec === "portada") && h) {
            var sobreCrayon = Math.hypot(x - h.x, y - h.y) < 64;
            if (sobreCrayon || this.enPapel(x, y, 30)) {
                h.enMano = true;
                h.tomado = true;
                h.ultX = null;
                sonar("agarrar");
                this.acumSonido = 0;
                if (this.estado === "seleccion-crayon") this.cambiarEstado("inicio-frotado");
                this.moverCrayon(x, y, true);
                return "frotar";
            }
        }
        return null;
    };

    P.moverObra = function (pt, x, y) {
        if (pt.modo === "frotar") this.moverCrayon(x, y);
        else if (pt.modo === "hoja") this.moverHoja(x, y);
    };

    P.subirObra = function (pt) {
        var h = this.herr;
        if (pt.modo === "frotar" && h) { h.enMano = false; h.salto = 0.4; }
        if (pt.modo === "hoja" && h) this.soltarHoja(pt);
        if (this.game.canvas) this.game.canvas.style.cursor = "default";
    };

    P.limitarHerr = function (h) {
        var Pp = this.L.papel;
        if (h.enMano && h.tipo === "crayon") { h.x = clamp(h.x, Pp.x0 + 4, Pp.x1 - 4); h.y = clamp(h.y, Pp.y0 + 4, Pp.y1 - 4); }
    };

    /** El crayón va con el dedo; dentro de la hoja revela lo que hay debajo (cualquier dirección vale). */
    P.moverCrayon = function (x, y, inicio) {
        var h = this.herr, Pp = this.L.papel, l = this.grid;
        if (!h) return;
        var dentro = this.enPapel(x, y, 50);
        if (!dentro) {
            if (!this.avisoFuera) { this.avisoFuera = true; emitir("fuera", {}); }
            h.ultX = null;
            return;
        }
        this.avisoFuera = false;
        var tx = clamp(x, Pp.x0 + 4, Pp.x1 - 4), ty = clamp(y, Pp.y0 + 4, Pp.y1 - 4);
        var dx = h.ultX == null ? 0 : tx - h.ultX, dy = h.ultY == null ? 0 : ty - h.ultY;
        h.rot += (clamp(dx / 60, -0.25, 0.25) - h.rot) * 0.3;
        h.x = tx; h.y = ty; h.ultX = tx; h.ultY = ty;
        if (inicio || Math.abs(dx) + Math.abs(dy) < 0.5) return;
        var celW = Pp.w / l.cols, celH = Pp.h / l.filas;
        var q = this.uv(tx, ty);
        var antes = mecanica() === "portada" ? l.pintura.slice() : null;
        var r = R.frotar(l, q.u * l.cols, q.v * l.filas, 30 / celW, 30 / celH, dx / celW, dy / celH);
        if (antes) {
            for (var i = 0; i < l.pintura.length; i++) if (this.colorCelda[i] < 0 && l.pintura[i] < antes[i]) this.colorCelda[i] = this.colorSel;
        }
        this.papelFx.temblor = Math.min(1, this.papelFx.temblor + 0.08);
        this.acumSonido = (this.acumSonido || 0) + Math.abs(dx) + Math.abs(dy);
        if (this.acumSonido > 34) { this.acumSonido = 0; sonar("crayon"); vibrar([5]); }
        if (Math.random() < 0.25) this.particula("cera", tx + (Math.random() - 0.5) * 16, ty + 4, { vx: (Math.random() - 0.5) * 60, vy: -20 - Math.random() * 30, g: 300, vida: 700, s0: 0.8, s1: 0.5, tint: this.colorCrayon(), giro: 4, suelo: Pp.y1 + 30 });
        if (r.quitado > 0.0005) {
            this.marcasSucias = true;
            this.ambiente("trabajar");
            if (Math.random() < 0.06) this.particula("chispa", tx + (Math.random() - 0.5) * 50, ty + (Math.random() - 0.5) * 40, { vida: 500, s0: 0.1, s1: 0.5, tint: 0xffe066, giro: 3, depth: 31 });
            this.actualizarProgreso();
        } else if (r.bloqueado && this.t - this.avisoLiso > 3500) {
            this.avisoLiso = this.t;
            var z = l.zona[clamp(Math.floor(q.v * l.filas), 0, l.filas - 1) * l.cols + clamp(Math.floor(q.u * l.cols), 0, l.cols - 1)];
            this.papelFx.liso = { zona: z, hasta: this.t + 2500 };
            emitir("liso", { zona: this.zonas && this.zonas[z] ? this.zonas[z].def : null });
        }
    };

    P.colorCrayon = function () {
        if (mecanica() === "portada") return this.crayones[this.colorSel].color;
        return hex(S.reto.crayon || "#7b4a24");
    };

    P.elegirColor = function (i) {
        this.colorSel = i;
        this.crayones.forEach(function (c, k) { c.alza = k === i ? 1 : 0; });
        var c = this.L.caja[i];
        if (this.herr && !this.herr.enMano) { this.herr.x = c.x; this.herr.y = c.y; this.herr.salto = 1; }
        sonar("boton");
        vibrar([6]);
        this.motas(c.x, c.y - 10, 6, { tex: "cera", v: 50, sube: 30, g: 200, tint: this.crayones[i].color, s0: 0.9, vida: 700 });
        emitir("color", { id: this.crayones[i].id });
    };

    /** Mojar la hoja en la almohadilla: la hoja salta a la almohadilla, se tiñe y salpica. */
    P.entintar = function () {
        var h = this.herr, T = this.L.tampon, self = this;
        if (!h || h.enMano) return;
        var t = R.entintar(this.sellos, Math.max(0.5, this.tintaToque));
        this.tampon.golpe = 1;
        sonar("tampon");
        vibrar([10]);
        var rp = this.reposoHoja();
        h.x = T.x; h.y = T.y - 10;
        this.animar({ targets: h, x: rp.x, y: rp.y, duration: 380, delay: 160, ease: "Sine.easeOut" });
        this.motas(T.x, T.y - 6, 7, { tex: "punto", v: 70, sube: 60, g: 300, tint: hex(S.reto.crayon || "#2f9e44"), s0: 0.45, vida: 600 });
        emitir("tinta", { tinta: t });
        setTimeout(function () { if (self.herr) self.herr.salto = 0.6; }, 520);
    };

    /** Un toque a la hoja seca: ella sola va a la pintura, se moja dos veces y vuelve (así se ve qué hay que hacer). */
    P.mojarSola = function () {
        var h = this.herr, T = this.L.tampon, self = this, rp = this.reposoHoja();
        if (!h || h.ocupada) return;
        h.ocupada = true;
        var bajar = function () {
            self.tampon.golpe = 1;
            sonar("tampon");
            vibrar([10]);
            R.entintar(self.sellos, 0.5);
            self.motas(T.x, T.y - 6, 6, { tex: "punto", v: 70, sube: 60, g: 300, tint: hex(S.reto.crayon || "#2f9e44"), s0: 0.45, vida: 600 });
        };
        this.animar({ targets: h, x: T.x, y: T.y - 6, rot: -0.25, duration: 420, ease: "Sine.easeInOut" })
            .then(function () { bajar(); return self.animar({ targets: h, y: T.y - 30, duration: 200, yoyo: true }); })
            .then(function () { bajar(); return sleep(250); })
            .then(function () {
                self.motas(h.x, h.y - 10, 8, { tex: "chispa", v: 50, tint: 0xffd43b, s0: 0.3, vida: 600, giro: 3 });
                sonar("brillo");
                emitir("tinta", { tinta: self.sellos.tinta });
                return self.animar({ targets: h, x: rp.x, y: rp.y, rot: -1.1, duration: 420, ease: "Sine.easeInOut" });
            })
            .then(function () { h.ocupada = false; h.salto = 0.6; });
    };

    /** Mientras la hoja está apretada sobre la pintura, se va empapando (cerca de 1 s para llenarse). */
    P.empapar = function (dms) {
        var h = this.herr, T = this.L.tampon;
        var antes = this.sellos.tinta;
        R.entintar(this.sellos, dms / 950);
        this.tampon.golpe = Math.max(this.tampon.golpe, 0.5 + 0.5 * Math.abs(Math.sin(this.t / 90)));
        h.y = T.y - 6 + Math.sin(this.t / 70) * 2;
        if ((this.tSquish || 0) < this.t) { this.tSquish = this.t + 260; sonar("tampon"); vibrar([6]); }
        if (Math.random() < 0.3) this.particula("punto", T.x + (Math.random() - 0.5) * T.w * 0.8, T.y - 8, { vx: (Math.random() - 0.5) * 60, vy: -40 - Math.random() * 40, g: 300, vida: 500, s0: 0.35, s1: 0.2, tint: hex(S.reto.crayon || "#2f9e44"), depth: 31 });
        if (antes < 0.99 && this.sellos.tinta >= 0.99) {
            sonar("brillo");
            this.motas(T.x, T.y - 20, 10, { tex: "chispa", v: 60, tint: 0xffd43b, s0: 0.3, vida: 700, giro: 3 });
            emitir("tinta", { tinta: 1 });
        }
    };

    /** La hoja va con el dedo; sobre un círculo libre se posa y el anillo se llena mientras se aprieta. */
    P.moverHoja = function (x, y) {
        var h = this.herr, Pp = this.L.papel;
        if (!h) return;
        var T = this.L.tampon;
        h.enTampon = Math.abs(x - T.x) < T.w / 2 + 24 && Math.abs(y - T.y) < T.h / 2 + 30;
        if (h.enTampon) {
            h.spot = -1;
            h.presion = 0;
            h.x = T.x; h.y = T.y - 6; h.rot = -0.25;
            return;
        }
        var q = this.uv(x, y);
        var i = this.enPapel(x, y, 10) ? R.selloCerca(this.sellosDef, this.sellos, q.u, q.v, 0.16, Pp.h / Pp.w) : -1;
        if (i >= 0) {
            var sd = this.sellosDef[i];
            var sx = Pp.x0 + sd.u * Pp.w, sy = Pp.y0 + sd.v * Pp.h;
            if (h.spot !== i) { h.spot = i; h.presion = 0; sonar("agarrar"); }
            h.x = sx; h.y = sy; h.rot = sd.ang;
        } else {
            h.spot = -1;
            h.presion = 0;
            h.x = x; h.y = y - 10; h.rot = -0.8;
        }
    };

    P.soltarHoja = function (pt) {
        var h = this.herr, self = this;
        if (!h) return;
        h.enMano = false;
        var toque = pt && pt.x0 != null && Math.hypot(pt.x - pt.x0, pt.y - pt.y0) < 14 && h.spot < 0;
        h.enTampon = false;
        if (toque && this.sellos.tinta < 0.85) { this.mojarSola(); return; }
        if (h.spot >= 0 && h.presion > 0.08) this.sellar(h.spot, h.presion);
        h.spot = -1;
        h.presion = 0;
        var rp = this.reposoHoja();
        this.animar({ targets: h, x: rp.x, y: rp.y, rot: -1.1, duration: 450, ease: "Sine.easeInOut" }).then(function () { if (self.herr) self.herr.salto = 0.5; });
    };

    P.sellar = function (i, k) {
        var Pp = this.L.papel, sd = this.sellosDef[i];
        var r = R.sellar(this.sellos, i, k);
        var sx = Pp.x0 + sd.u * Pp.w, sy = Pp.y0 + sd.v * Pp.h;
        if (r.sinTinta) {
            sonar("rebote");
            if (this.herr) this.herr.salto = 1;
            emitir("sello", { i: i, sinTinta: true });
            return;
        }
        sonar("sello");
        vibrar([18]);
        this.papelFx.temblor = 1;
        this.marcasSucias = true;
        this.ambiente("trabajar");
        this.motas(sx, sy, r.lista ? 12 : 5, { tex: r.lista ? "chispa" : "punto", v: 70, sube: 20, tint: r.lista ? 0xffd43b : hex(S.reto.crayon), s0: 0.35, vida: 700, giro: 3 });
        if (r.lista && r.antes < this.sellos.listo) for (var q = 0; q < 6; q++) this.particula("hojita", sx, sy, { vx: (Math.random() - 0.5) * 120, vy: -60 - Math.random() * 60, g: 120, vida: 1400, s0: 0.8, s1: 0.5, tint: 0x82c91e, giro: 3, depth: 31 });
        emitir("sello", { i: i, lista: r.lista, debil: !r.lista, sinTinta: false, tinta: this.sellos.tinta });
        this.actualizarProgreso();
    };

    // ------------------------------------------------------------------ cada cuadro: hoja, efectos, herramienta e indicador

    P.actualizarObra = function (dt, t) {
        var L = this.L, Pp = L.papel, fx = this.papelFx, mec = mecanica(), self = this;
        if (!this.obra) return;
        fx.temblor = Math.max(0, fx.temblor - dt * 3);
        if (this.marcasSucias && t - this.tBake > 70) this.pintarMarcas();
        // la hoja se mueve un poquito al frotar y cae desde arriba al colocarla
        var dyCae = -this.papelCae * 220;
        var jx = fx.temblor * Math.sin(t / 20) * 1.2;
        if (!this.obra.colgada && !this.obra.viajando) {
            this.obra.base.img.setPosition(Pp.x0 + jx, Pp.y0 + dyCae).setAlpha(this.papelCae > 0.01 ? 1 - this.papelCae * 0.6 : 1);
            this.obra.marcas.img.setPosition(Pp.x0 + jx, Pp.y0 + dyCae);
        }

        // debajo del papel: la corteza (asoma por los bordes) o las pestañas de los materiales de la portada
        var gb = this.capas.bajoPapel;
        gb.clear();
        if (this.bajo.id && this.bajo.a > 0.01) {
            gb.save(); gb.translateCanvas(Pp.cx, Pp.cy);
            A.DIBUJO.corteza(gb, (Pp.w + 48) / 0.86, Pp.h * 0.86 / 0.78, t, { alfa: this.bajo.a });
            gb.restore();
        }
        if (mec === "portada") this.zonas.forEach(function (z, i) {
            if (!z.colocado) return;
            var tab = [[Pp.x0 + Pp.w * 0.2, Pp.y0 - 16], [Pp.cx + 54, Pp.y1 + 12], [Pp.x0 - 18, Pp.y1 - 12]][i];
            gb.save(); gb.translateCanvas(tab[0], tab[1]); gb.scaleCanvas(0.5, 0.5);
            var dib = A.DIBUJO[(S.materiales[z.def.material] || {}).dibujo || z.def.material];
            if (dib) dib(gb, 120, 78, t, { alfa: 1 });
            gb.restore();
        });

        // sobre el papel: zona de la estación, círculos para estampar, zonas del árbol, brillo y marcas de ayuda
        var g = this.capas.papelFx;
        g.clear();
        if (this.obra.viajando || this.obra.colgada) { this.capas.utiles.clear(); this.capas.herramienta.clear(); this.textoIndicador.setAlpha(0); return; }
        fx.brillo += (Math.max(fx.brilloObj, fx.cerca) - fx.brillo) * Math.min(1, dt * 6);
        var obj = this.objetivoArrastre;
        if (!this.papelVisible) {
            // estación vacía: un rectángulo punteado con «?» espera la textura
            var pul = 0.6 + 0.4 * Math.sin(t / 300), ok = obj && obj.tipo === "papel";
            g.fillStyle(ok ? 0x69db7c : 0xfff3bf, ok ? 0.3 : 0.18);
            g.fillRoundedRect(Pp.x0, Pp.y0, Pp.w, Pp.h, 16);
            g.lineStyle(4, ok ? 0x2f9e44 : 0xc98b4f, ok ? 1 : 0.5 + 0.3 * pul);
            for (var d = 0; d < 40; d++) {
                var per = function (q) {
                    var p = q * 2 * (Pp.w + Pp.h);
                    if (p < Pp.w) return { x: Pp.x0 + p, y: Pp.y0 };
                    p -= Pp.w; if (p < Pp.h) return { x: Pp.x1, y: Pp.y0 + p };
                    p -= Pp.h; if (p < Pp.w) return { x: Pp.x1 - p, y: Pp.y1 };
                    p -= Pp.w; return { x: Pp.x0, y: Pp.y1 - p };
                };
                var p1 = per(d / 40), p2 = per((d + 0.5) / 40);
                g.lineBetween(p1.x, p1.y, p2.x, p2.y);
            }
            g.lineStyle(8, 0xc98b4f, 0.35 + 0.25 * pul);
            g.beginPath(); g.arc(Pp.cx, Pp.cy - 14, 26, Math.PI, Math.PI * 2.4, false); g.strokePath();
            g.lineBetween(Pp.cx + 10, Pp.cy + 6, Pp.cx, Pp.cy + 18);
            g.fillStyle(0xc98b4f, 0.35 + 0.25 * pul); g.fillCircle(Pp.cx, Pp.cy + 38, 6);
        } else if (obj && obj.tipo === "papel") {
            g.lineStyle(8, 0x69db7c, 0.8); g.strokeRect(Pp.x0 - 4, Pp.y0 - 4, Pp.w + 8, Pp.h + 8);
        }
        if (mec === "estampar") {
            var hh = this.herr;
            this.sellosDef.forEach(function (sd, i) {
                var it = self.sellos.intensidad[i];
                if (it >= self.sellos.listo) return;
                var sx = Pp.x0 + sd.u * Pp.w, sy = Pp.y0 + sd.v * Pp.h, r = Pp.h * 0.26;
                var activo = hh && hh.spot === i;
                g.lineStyle(3, activo ? 0x2f9e44 : 0x94d82d, activo ? 1 : 0.55 + 0.3 * Math.sin(t / 260 + i));
                for (var k = 0; k < 18; k++) { var a0 = k / 18 * Math.PI * 2; g.beginPath(); g.arc(sx, sy, r, a0, a0 + 0.2, false); g.strokePath(); }
                if (activo && hh.presion > 0) {
                    g.lineStyle(9, 0xffd43b, 0.95);
                    g.beginPath(); g.arc(sx, sy, r + 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(hh.presion, 0, 1), false); g.strokePath();
                }
            });
        }
        if (mec === "emparejar") {
            this.huellas.forEach(function (h, i) {
                var c = h.caja;
                h.brillo = Math.max(0, h.brillo - dt * 0.8);
                var hov = obj && obj.tipo === "huella" && obj.i === i && !h.hecha;
                var marca = fx.marca && fx.marca.i === i && t < fx.marca.hasta;
                if (hov || h.brillo > 0.02 || marca) {
                    g.lineStyle(hov ? 6 : 5, hov ? 0x69db7c : 0xffd43b, hov ? 1 : Math.max(h.brillo, marca ? 0.6 + 0.4 * Math.sin(t / 140) : 0));
                    g.strokeRect(Pp.x0 + c.x - 8, Pp.y0 + c.y - 8, c.w + 16, c.h + 16);
                }
                if (!h.hecha) {
                    g.fillStyle(0xc9b48f, 0.9);
                    g.fillCircle(Pp.x0 + c.x + c.w / 2, Pp.y0 + c.y + c.h + 22, 4);
                }
            });
        }
        if (mec === "portada") {
            this.zonas.forEach(function (z, i) {
                var hov = obj && obj.tipo === "zona" && obj.i === i && !z.colocado;
                var liso = fx.liso && fx.liso.zona === i && t < fx.liso.hasta;
                var marca = fx.marca && fx.marca.i === i && t < fx.marca.hasta;
                if (z.colocado && !liso && !marca) return;
                var col = hov ? 0x69db7c : (liso || marca ? 0xff922b : 0xc98b4f);
                var a = hov ? 1 : (liso || marca ? 0.6 + 0.4 * Math.sin(t / 120) : 0.45 + 0.2 * Math.sin(t / 300 + i));
                g.lineStyle(hov ? 5 : 3.5, col, a);
                if (i === 0) g.strokeEllipse(Pp.x0 + Pp.w * 0.5, Pp.y0 + Pp.h * 0.34, Pp.w * 0.6, Pp.h * 0.62);
                else if (i === 1) g.strokeRect(Pp.x0 + Pp.w * 0.42, Pp.y0 + Pp.h * 0.5, Pp.w * 0.16, Pp.h * 0.36);
                else g.strokeRect(Pp.x0 + Pp.w * 0.03, Pp.y0 + Pp.h * 0.86, Pp.w * 0.94, Pp.h * 0.125);
                if (!z.colocado) {
                    var cen = [[0.5, 0.3], [0.5, 0.68], [0.75, 0.925]][i];
                    var qx = Pp.x0 + cen[0] * Pp.w, qy = Pp.y0 + cen[1] * Pp.h;
                    g.fillStyle(0xffffff, 0.85); g.fillCircle(qx, qy, 15);
                    g.lineStyle(3, col, 1); g.strokeCircle(qx, qy, 15);
                    g.beginPath(); g.arc(qx, qy - 3, 5, Math.PI, Math.PI * 2.4, false); g.strokePath();
                    g.fillStyle(col, 1); g.fillCircle(qx, qy + 8, 2);
                }
            });
        }
        if (mec === "frotar" && fx.marca && t < fx.marca.hasta) {
            g.lineStyle(5, 0xff922b, 0.9); g.strokeCircle(fx.marca.x, fx.marca.y, 34 + 8 * Math.sin(t / 140));
        }
        if (fx.brillo > 0.02) {
            g.lineStyle(10, 0xffd43b, 0.35 * fx.brillo); g.strokeRect(Pp.x0 - 6, Pp.y0 - 6, Pp.w + 12, Pp.h + 12);
        }
        if (fx.oro > 0.02) {
            (this.grietas || []).forEach(function (q, k) {
                if (k % 3) return;
                var on = Math.sin(t / 90 + k) > 0;
                g.fillStyle(0xffe066, (on ? 0.9 : 0.4) * fx.oro); g.fillCircle(Pp.x0 + q.x, Pp.y0 + q.y, 2.2);
            });
        }
        this.dibujarUtiles(dt, t);
        this.dibujarHerramienta(dt, t);
    };

    /** Lo que hay en la mesa: almohadilla de pintura, caja de crayones y el indicador del faldón. */
    P.dibujarUtiles = function (dt, t) {
        var g = this.capas.utiles, L = this.L, M = L.mesa, mec = mecanica(), self = this;
        g.clear();
        if (mec === "estampar") {
            var T = L.tampon;
            this.tampon.golpe = Math.max(0, this.tampon.golpe - dt * 3);
            var ap = this.tampon.golpe * 4;
            var color = hex(S.reto.crayon || "#2f9e44");
            g.fillStyle(0x3d2512, 0.25); g.fillRoundedRect(T.x - T.w / 2 + 4, T.y - T.h / 2 + 6, T.w, T.h, 8);
            g.fillStyle(0x495057, 1); g.fillRoundedRect(T.x - T.w / 2, T.y - T.h / 2, T.w, T.h, 8);
            g.fillStyle(color, 1); g.fillRoundedRect(T.x - T.w / 2 + 6, T.y - T.h / 2 + 5 + ap, T.w - 12, T.h - 12 - ap, 6);
            g.fillStyle(0xffffff, 0.3); g.fillEllipse(T.x - T.w / 4, T.y - 6 + ap, T.w * 0.3, 5);
            // charquitos de pintura que brillan y el frasco volcado al lado
            g.fillStyle(0x8ce99a, 0.8); g.fillEllipse(T.x + T.w / 4, T.y + 2 + ap, T.w * 0.22, 6);
            g.fillStyle(0xffffff, 0.5); g.fillCircle(T.x - T.w / 3 + Math.sin(t / 500) * 4, T.y - 4 + ap, 2.5);
            g.fillStyle(0xe7f5ff, 1); g.fillRoundedRect(T.x - T.w / 2 - 30, T.y - 18, 24, 30, 6);
            g.fillStyle(color, 1); g.fillRoundedRect(T.x - T.w / 2 - 28, T.y - 4, 20, 14, 4);
            g.lineStyle(2, 0x495057, 0.8); g.strokeRoundedRect(T.x - T.w / 2 - 30, T.y - 18, 24, 30, 6);
            var hh = this.herr;
            var guiar = hh && this.listoTrabajo && !this.completo && !this.demoActiva && !hh.ocupada;
            var seca = this.sellos.tinta < 0.3;
            if ((guiar && seca && !hh.enTampon) || this.demoPintura) {
                var pul = 0.5 + 0.5 * Math.sin(t / 150);
                g.lineStyle(5, 0xffd43b, 0.5 + 0.4 * pul); g.strokeRoundedRect(T.x - T.w / 2 - 7, T.y - T.h / 2 - 7, T.w + 14, T.h + 14, 12);
                // flecha grande que sube y baja sobre la pintura
                var fy = T.y - T.h / 2 - 40 + Math.sin(t / 180) * 8;
                var flecha = [{ x: T.x - 9, y: fy - 22 }, { x: T.x + 9, y: fy - 22 }, { x: T.x + 9, y: fy - 4 }, { x: T.x + 18, y: fy - 4 }, { x: T.x, y: fy + 14 }, { x: T.x - 18, y: fy - 4 }, { x: T.x - 9, y: fy - 4 }];
                g.fillStyle(0xffd43b, 1); g.fillPoints(flecha, true);
                g.lineStyle(3, 0x8d5a2b, 1); g.strokePoints(flecha, true);
                if (hh && !hh.enMano && !this.demoPintura) this.flechaGuia(g, hh.x, hh.y - 24, T.x + 24, T.y - T.h / 2 - 6, t, color);
            } else if (guiar && !seca && !hh.enMano) {
                var sig = -1;
                for (var si = 0; si < this.sellosDef.length; si++) if (this.sellos.intensidad[si] < this.sellos.listo) { sig = si; break; }
                if (sig >= 0) {
                    var Pp = L.papel, sd = this.sellosDef[sig];
                    this.flechaGuia(g, hh.x, hh.y - 30, Pp.x0 + sd.u * Pp.w, Pp.y0 + sd.v * Pp.h + Pp.h * 0.2, t, 0xffd43b);
                }
            }
            // medidor de pintura de la hoja: 3 gotas grandes que se llenan
            var tintaVer = this.demoPintura ? this.demoTinta || 0 : this.sellos.tinta;
            for (var k = 0; k < 3; k++) {
                var nivel = clamp((tintaVer - k * 0.33) / 0.33, 0, 1);
                var gx = T.x + T.w / 2 + 18, gy = T.y + 10 - k * 0;
                gx = T.x + T.w / 2 + 16 + k * 22; gy = T.y - 2;
                g.fillStyle(0xffffff, 1); g.fillCircle(gx, gy, 9); g.fillTriangle(gx - 8, gy - 3, gx + 8, gy - 3, gx, gy - 17);
                if (nivel > 0.02) { g.fillStyle(color, 1); g.fillCircle(gx, gy + (1 - nivel) * 4, 8 * Math.max(0.4, nivel)); if (nivel > 0.8) g.fillTriangle(gx - 7, gy - 3, gx + 7, gy - 3, gx, gy - 15); }
                g.lineStyle(2, 0x2b8a3e, 0.9); g.strokeCircle(gx, gy, 9);
            }
        }
        if (mec === "portada") {
            var c0 = L.caja[0], c3 = L.caja[3];
            g.fillStyle(0x1971c2, 1); g.fillRoundedRect(c0.x - 54, c0.y - 18, c3.x - c0.x + 108, 38, 8);
            g.fillStyle(0xffd43b, 1); g.fillRect(c0.x - 54, c0.y + 6, c3.x - c0.x + 108, 6);
            this.crayones.forEach(function (c, i) {
                if (self.herr && self.herr.enMano && i === self.colorSel) return;
                var p = L.caja[i], sel = i === self.colorSel;
                var lev = sel ? 6 + 2 * Math.sin(t / 250) : 0;
                self.crayonEn(g, p.x - 40, p.y - lev, 0, c.color, 0.8, sel);
            });
        }
        // indicador integrado en el faldón de la mesa: placa y 6 trazos de crayón
        var y = M.y1 + M.faldon / 2 + 1;
        var x0 = L.papel.cx - 170, x1 = L.papel.cx + 170;
        if (!this.listoTrabajo && !this.completo) { this.textoIndicador.setAlpha(0); return; }
        this.textoIndicador.setAlpha(1);
        g.fillStyle(0x5c3a1a, 1); g.fillRoundedRect(x0 - 8, y - 13, x1 - x0 + 16, 26, 12);
        g.lineStyle(2, 0xfab005, 1); g.strokeRoundedRect(x0 - 8, y - 13, x1 - x0 + 16, 26, 12);
        this.textoIndicador.setPosition(x0, y + 1);
        var frag = 6, prog = Math.min(1, this.prog / this.umbral);
        var fx0 = x0 + this.textoIndicador.width + 14;
        var paso = (x1 - fx0) / frag;
        var col = this.colorCrayon();
        for (var q = 0; q < frag; q++) {
            var lleno2 = prog >= (q + 1) / frag - 0.001;
            var parcial = clamp((prog - q / frag) * frag, 0, 1);
            var px = fx0 + paso * (q + 0.5);
            var pop = lleno2 && this.tFrag[q] ? 1 + 0.3 * Math.max(0, Math.sin(Math.min(1, (this.t - this.tFrag[q]) / 400) * Math.PI)) : 1;
            g.fillStyle(0xfffdf6, 1); g.fillRect(px - 9 * pop, y - 8 * pop, 18 * pop, 16 * pop);
            if (lleno2 || parcial > 0.05) {
                g.lineStyle(2, col, lleno2 ? 1 : 0.35 + 0.4 * parcial);
                for (var r = 0; r < 4; r++) g.lineBetween(px - 7 * pop + r * 4, y + 6 * pop, px - 3 * pop + r * 4, y - 6 * pop);
            }
        }
    };

    /** Flecha punteada en arco de (x0, y0) a (x1, y1), con puntos que avanzan (guía de qué hacer). */
    P.flechaGuia = function (g, x0, y0, x1, y1, t, color) {
        var cx = (x0 + x1) / 2, cy = Math.min(y0, y1) - 60;
        var punto = function (u) { var a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u; return { x: a * x0 + b * cx + c * x1, y: a * y0 + b * cy + c * y1 }; };
        var corre = (t / 900) % 1;
        for (var k = 0; k < 14; k++) {
            var u = (k + corre) / 14;
            if (u > 0.9) continue;
            var p = punto(u);
            g.fillStyle(0xffffff, 0.9); g.fillCircle(p.x, p.y, 6);
            g.fillStyle(color, 0.9); g.fillCircle(p.x, p.y, 4);
        }
        var pa = punto(0.9), pb = punto(1);
        var an = Math.atan2(pb.y - pa.y, pb.x - pa.x);
        var tri = [0, 2.5, -2.5].map(function (d) { return { x: pb.x + Math.cos(an + d) * 16, y: pb.y + Math.sin(an + d) * 16 }; });
        g.fillStyle(color, 1); g.fillPoints(tri, true);
        g.lineStyle(3, 0xffffff, 1); g.strokePoints(tri, true);
    };

    /** Un crayón grande: punta en (x, y) si `vertical` es falso lo dibuja acostado desde x hacia la derecha. */
    P.crayonEn = function (g, x, y, ang, color, s, brillo) {
        g.save(); g.translateCanvas(x, y); g.rotateCanvas(ang); g.scaleCanvas(s, s);
        g.fillStyle(0x3d2512, 0.25); g.fillRoundedRect(6, -8, 104, 26, 10);
        g.fillStyle(color, 1); g.fillTriangle(0, 0, 20, -12, 20, 12);
        g.fillRoundedRect(18, -13, 92, 26, { tl: 2, bl: 2, tr: 9, br: 9 });
        g.fillStyle(0xffffff, 0.85); g.fillRect(34, -13, 56, 26);
        g.fillStyle(color, 1); g.fillRect(40, -6, 44, 3); g.fillRect(40, 3, 44, 3);
        g.fillStyle(0xffffff, 0.35); g.fillRect(20, -10, 88, 5);
        g.lineStyle(2, 0x343a40, 0.5); g.strokeRoundedRect(18, -13, 92, 26, { tl: 2, bl: 2, tr: 9, br: 9 });
        if (brillo) { g.lineStyle(4, 0xffd43b, 0.5 + 0.4 * Math.sin(this.t / 160)); g.strokeRoundedRect(-6, -19, 122, 38, 14); }
        g.restore();
    };

    /** El crayón (frotar y portada) o la hoja con pintura (estampar). */
    P.dibujarHerramienta = function (dt, t) {
        var g = this.capas.herramienta, h = this.herr;
        g.clear();
        if (!h || h.oculto) return;
        h.salto = Math.max(0, (h.salto || 0) - dt * 2);
        if (h.tipo === "hoja") {
            var tinta = this.sellos.tinta;
            var lev = h.enMano ? (h.spot >= 0 ? -2 * clamp(h.presion, 0, 1) : 12) : 4 + Math.sin(t / 300) * 2 + h.salto * 14 * Math.abs(Math.sin(t / 80));
            var sz = h.enMano && h.spot >= 0 ? this.L.papel.h * 0.5 : 74;
            g.fillStyle(0x3d2512, 0.2); g.fillEllipse(h.x + 6, h.y + 8, sz * 0.7, sz * 0.3);
            A.hojaHerramienta(g, h.x, h.y - lev, sz, h.rot || 0, tinta, hex(S.reto.crayon || "#2f9e44"), h.enMano && h.spot >= 0 ? 0.85 : 1);
            if (!h.enMano && this.listoTrabajo && !this.completo) { g.lineStyle(4, 0xffd43b, 0.4 + 0.3 * Math.sin(t / 160)); g.strokeCircle(h.x, h.y - lev, 46); }
            if (tinta > 0.3 && Math.random() < 0.05) this.particula("punto", h.x + (Math.random() - 0.5) * 30, h.y - lev + 20, { vy: 60, g: 200, vida: 500, s0: 0.3, s1: 0.2, tint: hex(S.reto.crayon || "#2f9e44"), depth: 31 });
            if (h.enMano && h.enTampon && this.puntero) this.empapar(this.dtReal || 16);
            if (h.enMano && h.spot >= 0 && this.puntero) {
                h.presion = Math.min(1, h.presion + (this.dtReal || 16) / this.msLleno);
                if (Math.random() < 0.2) this.particula("punto", h.x + (Math.random() - 0.5) * 60, h.y + (Math.random() - 0.5) * 60, { vida: 400, s0: 0.3, s1: 0.1, tint: hex(S.reto.crayon), depth: 31 });
                if (h.presion >= 1) {
                    var spot = h.spot;
                    this.puntero = null;
                    this.sellar(spot, 1);
                    h.spot = -1;
                    this.soltarHoja();
                }
            }
            return;
        }
        var color = this.colorCrayon();
        if (h.enMano || h.auto) {
            g.fillStyle(0x3d2512, 0.2); g.fillEllipse(h.x + 30, h.y + 14, 90, 16);
            this.crayonEn(g, h.x, h.y, -0.72 + (h.rot || 0), color, 1, false);
            return;
        }
        if (mecanica() === "portada") return;   // descansa en su caja (dibujarUtiles)
        var lev2 = 6 + Math.sin(t / 300) * 2 + h.salto * 14 * Math.abs(Math.sin(t / 80));
        this.crayonEn(g, h.x - 52, h.y - lev2, 0, color, 1, !h.tomado);
    };

    // ------------------------------------------------------------------ ayuda

    P.ayudaObra = function (veces) {
        var mec = mecanica(), Pp = this.L.papel, l = this.grid, self = this;
        if ((mec === "frotar" || mec === "estampar") && !this.descubierto) {
            if (veces >= 2) this.pista(R.correcto(S.reto, S.materiales));
            return;
        }
        if (mec === "frotar" && this.listoTrabajo) {
            var mejor = -1, mv = 0.3;
            for (var i = 0; i < l.pintura.length; i++) if (l.activa[i] && l.pintura[i] > mv) { mv = l.pintura[i]; mejor = i; }
            if (mejor >= 0) {
                var u = ((mejor % l.cols) + 0.5) / l.cols, v = (Math.floor(mejor / l.cols) + 0.5) / l.filas;
                this.papelFx.marca = { x: Pp.x0 + u * Pp.w, y: Pp.y0 + v * Pp.h, hasta: this.t + 3500 };
            }
            return;
        }
        if (mec === "emparejar") {
            var k = -1;
            this.huellas.forEach(function (h, i) { if (k < 0 && !h.hecha) k = i; });
            if (k >= 0) {
                this.papelFx.marca = { i: k, hasta: this.t + 4000 };
                if (veces >= 2) {
                    var hu = this.huellas[k];
                    var id = (S.reto.muestras || []).filter(function (m) { return R.emparejar(hu.id, m, S.materiales).ok; })[0];
                    this.pista(id);
                }
            }
            return;
        }
        if (mec === "portada") {
            var z = -1;
            this.zonas.forEach(function (q, i) { if (z < 0 && !q.colocado) z = i; });
            if (z < 0) this.zonas.forEach(function (q, i) { if (z < 0 && !q.lista) z = i; });
            if (z >= 0) {
                this.papelFx.marca = { i: z, hasta: this.t + 4000 };
                if (!this.zonas[z].colocado && veces >= 2) this.pista(this.zonas[z].def.material);
            }
            self.marcasSucias = true;
        }
    };

    // ------------------------------------------------------------------ final del nivel: revelar, enmarcar y colgar

    /** Última pasada, el dibujo completo y el destello de las grietas (o de las hojas e impresiones). */
    P.finalizar = function () {
        var self = this, Pp = this.L.papel, mec = mecanica(), h = this.herr;
        this.ambiente("completo");
        if (mec === "frotar" || mec === "portada") {
            var l = this.grid, inicial = R.copiar(l);
            if (h) { h.auto = true; h.enMano = false; }
            var o = { u: 0 };
            return this.animar({
                targets: o, u: 1, duration: 1500, ease: "Sine.easeInOut",
                onUpdate: function () {
                    if (h) { h.x = Pp.x0 + 20 + (Pp.w - 40) * o.u; h.y = Pp.cy + Math.sin(o.u * Math.PI * 6) * Pp.h * 0.36; }
                    for (var f = 0; f < l.filas; f++) for (var c = 0; c < l.cols; c++) {
                        var i = f * l.cols + c;
                        if (l.bloqueo[i]) continue;
                        if (mec === "portada" && self.colorCelda[i] < 0 && inicial[i] > 0) self.colorCelda[i] = self.colorSel;
                        l.pintura[i] = inicial[i] * (1 - clamp(o.u * 1.25 - c / l.cols, 0, 1));
                    }
                    self.marcasSucias = true;
                    self.amb.trabajo = 1;
                    if (Math.random() < 0.3) sonar("crayon");
                }
            }).then(function () {
                R.revelarTodo(l);
                self.pintarMarcas();
                sonar("ding");
                if (h) { h.auto = false; h.oculto = true; self.motas(h.x, h.y, 8, { tex: "chispa", v: 60, tint: 0xffd43b, s0: 0.3, vida: 600, giro: 3 }); }
                self.destello();
                return sleep(1600);
            });
        }
        if (mec === "estampar") {
            if (h) h.oculto = true;
            return this.animar({ targets: this, tallo: 1, duration: 1200, ease: "Sine.easeOut", onUpdate: function () { self.marcasSucias = true; } }).then(function () {
                sonar("ding");
                self.destello();
                return sleep(1400);
            });
        }
        sonar("ding");
        this.huellas.forEach(function (hh) { hh.brillo = 1; });
        this.destello();
        return sleep(1600);
    };

    /** Destello dorado sobre las grietas y chispas por toda la hoja. */
    P.destello = function () {
        var self = this, Pp = this.L.papel, fx = this.papelFx;
        sonar("mapa");
        var o = { v: 0 };
        this.animar({ targets: o, v: 1, duration: 1800, onUpdate: function () { fx.oro = Math.sin(o.v * Math.PI); }, onComplete: function () { fx.oro = 0; } });
        fx.brilloObj = 1;
        for (var i = 0; i < 24; i++) {
            (function (k) {
                setTimeout(function () {
                    var q = self.grietas && self.grietas.length ? self.grietas[Math.floor(Math.random() * self.grietas.length)] : { x: Math.random() * Pp.w, y: Math.random() * Pp.h };
                    self.particula("chispa", Pp.x0 + q.x, Pp.y0 + q.y, { vida: 900, s0: 0.1, s1: 0.8, tint: [0xffd43b, 0xffffff, 0xffa94d][k % 3], giro: 3, depth: 31 });
                }, k * 60);
            })(i);
        }
        setTimeout(function () { fx.brilloObj = 0; }, 1800);
    };

    /**
     * Enmarcado automático (una sola vez por nivel): la cámara se acerca al dibujo, aparece el marco de madera,
     * la obra se eleva y viaja a su marco de la pared; al llegar, lucecitas, sonido de colgar y el libro de Zeus
     * se ilumina.
     */
    P.enmarcar = function () {
        var self = this, L = this.L, Pp = L.papel, o = this.obra, cam = this.cameras.main;
        if (!o || o.colgada || o.viajando) return Promise.resolve();
        var n = Math.min(S.nivel, L.galeria.length - 1);
        var s = L.galeria[n];
        var sc = Math.min(s.w / Pp.w, s.h / Pp.h) * 1.0;
        o.sc = sc; o.iw = Pp.w * sc; o.ih = Pp.h * sc;
        o.viajando = true;
        this.cambiarEstado("enmarcado");
        this.papelFx.brilloObj = 0;
        (this.textosHuella || []).forEach(function (tx) { tx.setVisible(false); });
        if (this.herr) this.herr.oculto = true;
        var vista = { cx: L.W / 2, cy: I.H / 2, z: 1 };
        var aplicarVista = function () { cam.setZoom(vista.z); cam.centerOn(vista.cx, vista.cy); };
        var marco = { a: 0, x: Pp.cx, y: Pp.cy, w: Pp.w, h: Pp.h, b: 16 };
        var dibujarViaje = function () {
            var g = self.capas.viaje;
            g.clear();
            if (marco.a < 0.01) return;
            if (marco.brillo) { g.fillStyle(0xffe066, 0.25 * marco.brillo); g.fillCircle(marco.x, marco.y, marco.w * 0.7); }
            self.marcoEn(g, marco.x, marco.y, marco.w, marco.h, marco.a, marco.b, true);
        };
        var moverObra = function () {
            var k = marco.w / Pp.w;
            [o.base.img, o.marcas.img].forEach(function (im) { im.setScale(k).setPosition(marco.x - marco.w / 2, marco.y - marco.h / 2).setDepth(55); });
            dibujarViaje();
        };
        sonar("marco");
        return this.animar({ targets: vista, cx: Pp.cx, cy: Pp.cy, z: 1.18, duration: 700, ease: "Sine.easeInOut", onUpdate: aplicarVista }).then(function () {
            self.cambiarEstado("enmarcado");
            return self.animar({ targets: marco, a: 1, duration: 500, ease: "Sine.easeOut", onUpdate: dibujarViaje });
        }).then(function () {
            marco.brillo = 1;
            for (var i = 0; i < 16; i++) self.particula("chispa", Pp.x0 + Math.random() * Pp.w, Pp.y0 - 10 + (i % 2) * (Pp.h + 20), { vida: 800, s0: 0.1, s1: 0.7, tint: 0xffd43b, giro: 3, depth: 57 });
            return self.animar({ targets: marco, y: Pp.cy - 26, duration: 500, ease: "Sine.easeOut", onUpdate: moverObra });
        }).then(function () {
            self.cambiarEstado("colocacion-pared");
            sonar("vuelo");
            var x0 = marco.x, y0 = marco.y, w0 = marco.w, h0 = marco.h, b0 = marco.b;
            var t = { u: 0 };
            self.animar({ targets: vista, cx: L.W / 2, cy: I.H / 2, z: 1, duration: 1300, ease: "Sine.easeInOut", onUpdate: aplicarVista });
            return self.animar({
                targets: t, u: 1, duration: 1300, ease: "Sine.easeInOut",
                onUpdate: function () {
                    marco.x = lerp(x0, s.x, t.u);
                    marco.y = lerp(y0, s.y, t.u) - Math.sin(t.u * Math.PI) * 60;
                    marco.w = lerp(w0, o.iw, t.u); marco.h = lerp(h0, o.ih, t.u);
                    marco.b = lerp(b0, 10, t.u);
                    marco.brillo = 1 - t.u * 0.6;
                    moverObra();
                }
            });
        }).then(function () {
            cam.setZoom(1); cam.centerOn(L.W / 2, I.H / 2);
            self.capas.viaje.clear();
            o.viajando = false;
            o.colgada = true;
            o.luz = 1;
            self.obrasPared[n] = o;
            self.colgarObras();
            sonar("colgar");
            vibrar([20]);
            for (var k = 0; k < 14; k++) {
                var an = k / 14 * Math.PI * 2;
                self.particula("chispa", s.x + Math.cos(an) * (o.iw / 2 + 18), s.y + Math.sin(an) * (o.ih / 2 + 16), { vida: 900, s0: 0.1, s1: 0.8, tint: 0xffd43b, giro: 3, depth: 41 });
            }
            // lo que estaba debajo del papel vuelve a su bandeja
            if (self.bajo.id) {
                var bb = self.bandeja(self.bajo.id);
                self.animar({ targets: self.bajo, a: 0, duration: 500 }).then(function () { if (bb) { bb.vacia = false; bb.crecer = 1.2; } self.bajo.id = null; });
            }
            self.amb.libroLuz = 1;
            self.libro.paginas = S.nivel + 1;
            self.libro.brillo = 1;
            self.cambiarEstado("celebracion");
            emitir("colgada", { nivel: S.nivel });
            return sleep(700);
        });
    };

    // ------------------------------------------------------------------ demostraciones (no cuentan y no revelan la respuesta)

    P.demo = function (mano) {
        var self = this, Pp = this.L.papel, mec = mecanica();
        this.demoActiva = true;
        this.demoCancelada = false;
        this.copiaDemo = this.grid ? R.copiar(this.grid) : null;
        var vivo = function () { return !self.demoCancelada; };
        var esperar = function (ms) { return vivo() ? sleep(ms) : Promise.resolve(); };
        var ir = function (x, y, ms) { if (!vivo()) return Promise.resolve(); mano(x, y, "viaja"); return esperar(ms || 600); };
        var buenas = this.bandejas.filter(function (b) { return self.esCorrecta(b.id); }).map(function (b) { return b.id; });
        var otras = R.barajar(this.bandejas.filter(function (b) { return buenas.indexOf(b.id) < 0; }), Math.random);
        if (!otras.length) otras = this.bandejas.slice();
        if (!otras[1]) otras[1] = otras[0];
        var tocar = function (b) {
            if (!vivo() || !b) return Promise.resolve();
            mano(b.x, b.y - 10, "presiona");
            self.reaccionMuestra(b, true);
            self.ambiente("explora", b.id);
            return esperar(1000);
        };
        /** Una muestra que no sirve viaja hasta el objetivo, se detiene, rebota y vuelve. */
        var probar = function (b, hx, hy) {
            if (!vivo() || !b) return Promise.resolve();
            mano(b.x, b.y - 10, "presiona");
            var pz = self.crearPieza(b.id, b.x, b.y - 16);
            b.crecer = 0.75;
            var o = { u: 0 }, x0 = pz.x, y0 = pz.y;
            return self.animar({
                targets: o, u: 1, duration: 1000, ease: "Sine.easeInOut",
                onUpdate: function () { pz.x = lerp(x0, hx, o.u); pz.y = lerp(y0, hy, o.u) - Math.sin(o.u * Math.PI) * 50; self.dibujarPieza(pz); if (vivo()) mano(pz.x, pz.y + 20, "presiona"); }
            }).then(function () {
                sonar("rebote");
                self.motas(hx, hy - 30, 4, { tex: "chispa", v: 60, sube: 30, tint: 0xffd43b, s0: 0.35, vida: 700, giro: 3 });
                return self.animar({ targets: pz, y: hy + 50, rot: 0.25, duration: 260, ease: "Quad.easeOut", onUpdate: function () { self.dibujarPieza(pz); } });
            }).then(function () { if (vivo()) mano(b.x, b.y - 40, "viaja"); return self.devolver(pz, 520); });
        };
        /** La mano frota con un crayón sobre papel sin nada debajo: la hoja queda en blanco. */
        var frotarEnBlanco = function (x0, y0, ancho, alto) {
            if (!vivo()) return Promise.resolve();
            var h = self.herr;
            var propio = !h;
            if (propio) h = self.herr = { tipo: "crayon", x: self.L.reposo.x, y: self.L.reposo.y, enMano: false, tomado: true, salto: 0, rot: 0, demo: true };
            mano(h.x - 30, h.y, "presiona");
            return esperar(600).then(function () {
                if (!vivo()) return;
                h.enMano = true;
                var o = { u: 0 };
                return self.animar({
                    targets: o, u: 1, duration: 2600, ease: "Linear",
                    onUpdate: function () {
                        if (!vivo()) return;
                        h.x = x0 + ancho * (0.5 - 0.5 * Math.cos(o.u * Math.PI * 6));
                        h.y = y0 + alto * o.u;
                        mano(h.x + 6, h.y + 8, "presiona");
                        if (Math.random() < 0.2) sonar("crayon");
                        if (Math.random() < 0.2) self.particula("cera", h.x, h.y + 4, { vx: (Math.random() - 0.5) * 60, vy: -30, g: 300, vida: 600, s0: 0.7, s1: 0.5, tint: self.colorCrayon(), giro: 4 });
                    }
                });
            }).then(function () {
                h.enMano = false;
                if (propio) self.herr = null;
                if (!vivo()) return;
                self.textoAy.setText("?").setPosition(Pp.cx, Pp.cy - 40).setAlpha(1).setScale(0.3).setAngle(0);
                self.tweens.add({ targets: self.textoAy, scale: 1.4, duration: 260, ease: "Back.easeOut" });
                self.tweens.add({ targets: self.textoAy, alpha: 0, delay: 900, duration: 400 });
                return esperar(1200);
            });
        };
        var pasos = Promise.resolve().then(function () { mano(Pp.cx, Pp.y0 + 40, "aparece"); return esperar(400); })
            .then(function () { self.destacar(true, "bandejas"); return ir(otras[0].x, otras[0].y - 60, 800); })
            .then(function () { self.destacar(false); return tocar(otras[0]); })
            .then(function () { return ir(otras[1].x, otras[1].y - 10, 500); })
            .then(function () { return tocar(otras[1]); });
        if (mec === "frotar") {
            pasos = pasos.then(function () { return probar(otras[1], Pp.cx, Pp.y1 - 10); })
                .then(function () {
                    // papel en blanco sobre la mesa (sin corteza debajo) y el crayón: no aparece nada
                    self.papelVisible = true;
                    self.obra.base.img.setVisible(true);
                    return esperar(300);
                })
                .then(function () { return frotarEnBlanco(Pp.x0 + 60, Pp.y0 + 50, Pp.w - 120, Pp.h - 100); });
        } else if (mec === "estampar") {
            pasos = pasos.then(function () { return probar(otras[1], Pp.cx, Pp.y1 - 10); })
                .then(function () {
                    var T = self.L.tampon;
                    if (!vivo()) return;
                    self.demoPintura = true;
                    self.demoTinta = 0;
                    mano(T.x, T.y, "presiona");
                    var o = { u: 0 };
                    return self.animar({ targets: o, u: 1, duration: 1300, onUpdate: function () {
                        if (!vivo()) return;
                        self.demoTinta = o.u;
                        self.tampon.golpe = 0.5 + 0.5 * Math.abs(Math.sin(o.u * 12));
                        if (Math.random() < 0.15) sonar("tampon");
                    } }).then(function () { self.demoPintura = false; });
                })
                .then(function () {
                    var sd = self.sellosDef[0];
                    if (!vivo() || !sd) return;
                    var sx = Pp.x0 + sd.u * Pp.w, sy = Pp.y0 + sd.v * Pp.h;
                    mano(sx, sy, "presiona");
                    self.herr = self.herr || { tipo: "hoja", x: sx, y: sy, rot: sd.ang, enMano: true, presion: 0, spot: 0, demo: true, oculto: true };
                    var o = { u: 0 };
                    return self.animar({ targets: o, u: 1, duration: 1400, onUpdate: function () { if (self.herr && self.herr.demo) self.herr.presion = o.u; } });
                })
                .then(function () { if (self.herr && self.herr.demo) self.herr = null; return esperar(400); });
        } else if (mec === "emparejar") {
            var c = this.huellas[0].caja;
            pasos = pasos.then(function () { return probar(otras[0], Pp.x0 + c.x + c.w / 2, Pp.y0 + c.y + c.h / 2); });
        } else if (mec === "portada") {
            pasos = pasos.then(function () {
                var cj = self.L.caja[1];
                if (!vivo()) return;
                mano(cj.x, cj.y, "presiona");
                self.colorSel = 1;
                self.crayones.forEach(function (cc, k) { cc.alza = k === 1 ? 1 : 0; });
                sonar("boton");
                return esperar(700);
            }).then(function () {
                if (!vivo()) return;
                self.papelFx.liso = { zona: 0, hasta: self.t + 3000 };
                return frotarEnBlanco(Pp.x0 + Pp.w * 0.32, Pp.y0 + Pp.h * 0.14, Pp.w * 0.36, Pp.h * 0.36);
            }).then(function () { return probar(otras[0], Pp.cx, Pp.y0 + Pp.h * 0.3); });
        }
        return pasos.then(function () { self.limpiarDemo(); }, function (e) { self.limpiarDemo(); throw e; });
    };

    P.cancelarDemo = function () { this.demoCancelada = true; };

    /** Deja todo como antes de la demo. */
    P.limpiarDemo = function () {
        this.demoActiva = false;
        if (this.copiaDemo && this.grid) R.restaurar(this.grid, this.copiaDemo);
        this.copiaDemo = null;
        if (this.herr && this.herr.demo) this.herr = null;
        if (mecanica() === "frotar" && !this.descubierto) {
            this.papelVisible = false;
            this.obra.base.img.setVisible(false);
            this.obra.marcas.img.setVisible(false);
        }
        if (mecanica() === "portada") { this.colorSel = 0; this.crayones.forEach(function (c) { c.alza = 0; }); }
        if (this.sellos) { this.sellos.tinta = 0; }
        this.demoPintura = false;
        this.tFrag = [];
        this.prog = 0;
        this.progVisto = -1;
        this.seleccion = null;
        this.vistos = {};
        this.foco.obj = 0;
        this.papelFx.liso = null;
        this.lupaObj.id = null;
        this.marcasSucias = true;
        this.bandejas.forEach(function (b) { b.apretarObj = 0; b.crecer = 1; b.chipT = 0; b.vacia = false; });
        this.ambiente("calma");
    };

    // ------------------------------------------------------------------ pruebas sin dedo real

    var E = global.EscenaTaller;
    var esc = I.escena;
    E.probar = {
        escena: function () { return esc(); },
        tocar: function (id) {
            var e = esc(), b = e && e.bandeja(id);
            if (!b || !e.entradaOn || !e.puede("explorar") || b.vacia) return false;
            e.explorar(b, true);
            return true;
        },
        /** Lleva la muestra id a la hoja (o a la huella / zona i). */
        arrastrar: function (id, i) {
            var e = esc(), b = e && e.bandeja(id);
            if (!b || !e.entradaOn || !e.puede("arrastrar") || b.vacia) return false;
            e.explorar(b, true);
            var mec = mecanica(), Pp = e.L.papel, x = Pp.cx, y = Pp.cy;
            if (mec === "emparejar" && i != null) { var c = e.huellas[i].caja; x = Pp.x0 + c.x + c.w / 2; y = Pp.y0 + c.y + c.h / 2; }
            if (mec === "portada" && i != null) { var cen = [[0.5, 0.3], [0.5, 0.68], [0.5, 0.92]][i]; x = Pp.x0 + cen[0] * Pp.w; y = Pp.y0 + cen[1] * Pp.h; }
            e.empezarArrastre(b);
            e.arrastre.x = x; e.arrastre.y = y;
            e.soltarArrastre(x, y + 10);
            return true;
        },
        /** n pasadas de crayón en zigzag por la hoja (o por la franja v0..v1 de alto). */
        frotar: function (n, v0, v1, u0, u1) {
            var e = esc();
            if (!e || !e.herr || !e.entradaOn) return Promise.resolve(false);
            var Pp = e.L.papel;
            var a = u0 == null ? 0.05 : u0, b = u1 == null ? 0.95 : u1, c = v0 == null ? 0.05 : v0, d = v1 == null ? 0.95 : v1;
            var total = (n || 4) * 40, k = 0;
            var x = Pp.x0 + Pp.w * a, y = Pp.y0 + Pp.h * c;
            if (!e.bajarObra(x, y)) return Promise.resolve(false);
            e.puntero = { id: -9, modo: "frotar", x: x, y: y };
            return new Promise(function (resolve) {
                var tic = function () {
                    if (!e.puntero || e.puntero.id !== -9 || k >= total) {
                        if (e.puntero && e.puntero.id === -9) { e.puntero = null; e.subirObra({ modo: "frotar" }); }
                        resolve(e.infoObra());
                        return;
                    }
                    var s = 0.5 - 0.5 * Math.cos(k / 20 * Math.PI);
                    var px = Pp.x0 + Pp.w * (a + (b - a) * s), py = Pp.y0 + Pp.h * (c + (d - c) * k / total);
                    e.moverCrayon(px, py);
                    k++;
                    setTimeout(tic, 8);
                };
                tic();
            });
        },
        entintar: function () { var e = esc(); if (!e || !e.herr) return false; e.entintar(); return e.sellos.tinta; },
        /** Aprieta la hoja sobre el círculo i durante la fracción k del tiempo completo. */
        sellar: function (i, k) {
            var e = esc();
            if (!e || !e.herr || !e.puede("trabajar")) return false;
            e.sellar(i, k == null ? 1 : k);
            return e.sellos.intensidad.slice();
        },
        color: function (i) { var e = esc(); if (!e || !e.crayones) return false; e.elegirColor(i); return true; },
        /** Revela todo lo que falta (para llegar rápido al final del nivel). */
        completar: function () {
            var e = esc(), mec = mecanica();
            if (!e) return false;
            if (e.grid) {
                if (mec === "portada") e.zonas.forEach(function (z, i) { if (z.colocado) R.revelarTodo(e.grid, i); });
                else R.revelarTodo(e.grid);
                e.marcasSucias = true;
            }
            if (e.sellos) e.sellos.intensidad = e.sellos.intensidad.map(function () { return 1; });
            e.actualizarProgreso();
            return e.infoObra();
        },
        vibrar: vibrar
    };
})(typeof window !== "undefined" ? window : globalThis);
