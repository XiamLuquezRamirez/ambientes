/**
 * PedniaTaller — «El taller de instrumentos de la tierra» (El objeto musical ruidoso, 3-4 años).
 *
 * Un patio de artesanos con banderines. El niño CONSTRUYE tres instrumentos con sus manos y los prueba:
 *   · El tambor     cuero sobre el tronco → afinar las cuñas → pintar → GOLPEAR (centro = grave, borde = agudo).
 *   · Las maracas   llenar los totumos de semillas → ponerles mango → SACUDIR.
 *   · Raspar o chocar  guacharaca (tallar las rayitas y RASPAR) o claves (cortar, pintar y CHOCAR).
 *   · El desfile    los tres instrumentos, grandes en el banco, tocan la cumbia completa: el aro salta al que
 *                   suena en el siguiente golpe fuerte y el niño lo toca a tiempo, mientras Zeus y Zoe bailan.
 * El orden de los tres instrumentos, los colores, los materiales y el ritmo cambian en cada partida.
 * Todo se oye: la música es sintetizada en el navegador (tambor, maracas, guacharaca y claves).
 */
(function (global) {
    'use strict';

    var B = global.PedniaParejaBase;
    var U = B.util;
    var L = function () { return global.PedniaLab; };
    var A = function () { return global.PedniaArte; };

    function rg(i) { var x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); }
    function lim(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function azar(l) { return l[Math.floor(Math.random() * l.length)]; }
    function barajar(l) { var o = l.slice(); for (var i = o.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = o[i]; o[i] = o[j]; o[j] = t; } return o; }

    var MADERAS = [{ a: '#c98a4a', b: '#8a5326', c: '#5e3714' }, { a: '#d9a05a', b: '#a8702f', c: '#6f4519' }, { a: '#b5703d', b: '#7a4521', c: '#4a2a12' }];
    var CUEROS = [{ a: '#f7e8c8', b: '#e0c690' }, { a: '#e9b98a', b: '#c98a55' }, { a: '#fff6e6', b: '#e7d7b5' }];
    var PINTURAS = [0xe03131, 0xfcc419, 0x228be6, 0x40c057, 0xcc5de8, 0xff922b];
    var SEMILLAS = [{ n: 'rojas', c: 0xd62828, f: 5200 }, { n: 'negras', c: 0x2a2a35, f: 4300 }, { n: 'blancas', c: 0xf4f1e6, f: 6000 }];
    var BANDERAS = [0xff6b6b, 0xffd43b, 0x4dabf7, 0x69db7c, 0xcc5de8, 0xff922b, 0xf783ac];
    var Mus = global.PedniaTallerMusica, RITMOS = Mus.RITMOS;


    /* ── Dibujos: viven en taller-arte.js (PedniaTallerArte) ───── */

    var Arte = global.PedniaTallerArte, HORAS_IDS = ['manana', 'tarde', 'noche'];
    var PIE_TAMBOR = 482;   // y (en la textura del tambor) del centro del pie: es lo que se apoya en el banco
    var CUERDA_Y0 = 150, CUERDA_Y1 = 360;   // recorrido del asa de las cuerdas del tambor (unidades de textura desde la boca)
    var BAILE_X = [0.1, 0.885], BAILE_PIE = 0.665;   // bailarines 3D del desfile: x (fracción del ancho) y pies sobre el patio

    /* ── Compás de «Toca con la banda» ──────────────────────────────
     * Lleva la cuenta del pulso al que apunta el aro y decide si un toque es acierto.
     * `reloj` = { ahora(), siguiente(cada), periodo(cada), activo() } en segundos de audio; sin reloj
     * (o con el audio detenido) cada toque cuenta. Todo se mide con el tiempo de audio, no con cuadros,
     * así que funciona aunque el navegador deje de dibujar.
     * Opcional `opc.proximo(desde, motivo)`: pulsos irregulares (el desfile). Devuelve la hora del próximo pulso
     * ≥ `desde`; motivo = 'inicio' | 'perdido' | 'acierto'. Entre dos pulsos pasa al menos un periodo de `cada`.
     * En ese modo `c.desde` guarda cuándo se fijó el pulso actual (para dibujar el aro). */
    var VENTANA_COMPAS = 0.22, CADA_INICIO = 8, CADA_RAPIDA = 4, BAJAR_TRAS = 4, PERDIDOS_REGALO = 3;

    function crearCompas(reloj, opc) {
        opc = opc || {};
        var c = { cada: opc.cada || CADA_INICIO, objetivo: 0, perdidos: 0, aciertos: 0, iniciado: false };
        var rapida = opc.cadaRapida || CADA_RAPIDA, bajarTras = opc.bajarTras || BAJAR_TRAS, proximo = opc.proximo || null;
        c.conAudio = function () { return !!(reloj && (!reloj.activo || reloj.activo())); };
        c.periodo = function () { return reloj.periodo(c.cada); };
        /** Pasa al pulso que toca a la hora `t`: cada pulso que se fue sin acierto suma un perdido. */
        c.alDia = function (t) {
            if (!c.conAudio()) return;
            if (proximo) {
                if (!c.iniciado) { c.iniciado = true; c.desde = t; c.objetivo = proximo(t + c.periodo() / 2, 'inicio'); return; }
                while (t > c.objetivo + VENTANA_COMPAS) { c.perdidos += 1; c.desde = c.objetivo; c.objetivo = proximo(c.objetivo + c.periodo(), 'perdido'); }
                return;
            }
            if (!c.iniciado) { c.iniciado = true; c.objetivo = reloj.siguiente(c.cada); return; }
            var per = c.periodo();
            if (!(per > 0)) return;
            while (t > c.objetivo + VENTANA_COMPAS) { c.perdidos += 1; c.objetivo += per; }
        };
        /** Un toque ahora: 'acierto' (en compás), 'regalo' (cuenta tras 3 pulsos perdidos) o 'fuera'. */
        c.toque = function () {
            if (!c.conAudio()) { c.aciertos += 1; return 'acierto'; }
            var t = reloj.ahora();
            c.alDia(t);
            var P = c.objetivo, per = c.periodo(), res;
            if (Math.abs(t - P) <= VENTANA_COMPAS) res = 'acierto';
            else if (c.perdidos >= PERDIDOS_REGALO) res = 'regalo';
            else return 'fuera';
            c.aciertos += 1; c.perdidos = 0;
            if (proximo) {
                // El pulso queda usado; el siguiente llega al menos un periodo después (tiempo para cambiar de instrumento).
                c.desde = t;
                c.objetivo = proximo((res === 'acierto' ? Math.max(t, P) : t) + c.periodo(), 'acierto');
                while (c.objetivo <= t + VENTANA_COMPAS) c.objetivo += c.periodo();
                return res;
            }
            // El pulso más cercano queda usado: un solo acierto por pulso.
            var usado = (res === 'acierto' || t > P - per / 2) ? P : P - per;
            if (c.aciertos === bajarTras && c.cada > rapida) c.cada = rapida;   // sube la velocidad
            c.objetivo = usado + c.periodo();
            while (c.objetivo <= t + VENTANA_COMPAS) c.objetivo += c.periodo();
            return res;
        };
        return c;
    }

    /* ── Piezas del tambor (las usan la construcción y el atajo ?prueba=desfile) ──
     * Coordenadas locales del contenedor del tambor: origen en el centro de la boca, `esc` = escala de la textura. */

    /** Medio ancho del tronco a `ry` unidades de textura bajo la boca. */
    function anchoTambor(ry, esc) { return (188 - Math.max(0, ry) * 0.09) * esc; }

    /** Las 4 cuerdas, con el asa arriba (`ty` = Y0) y sin tensar. */
    function cuerdasTambor(Y0) {
        return [-118, -42, 42, 118].map(function (dx) {
            return { dx: dx, ay: 46 * Math.sqrt(1 - Math.pow(dx / 194, 2)) + 16, ty: Y0, k: 0, hecho: false };
        });
    }

    /** Las tres franjas de pintura (k = 0 sin pintar … 1 pintada). */
    function franjasTambor(v) { return [0, 1, 2].map(function (i) { return { col: v.pinturas[i], y: 140 + i * 80, k: 0 }; }); }

    function dibujaCuerdasTambor(g, cuerdas, esc, s, Y1) {
        g.clear(); s = s || 0;
        cuerdas.forEach(function (c, i) {
            var ax = c.dx * esc, ay = c.ay * esc, tx = c.dx * 0.94 * esc, ty = c.ty * esc;
            var floja = c.hecho ? 0 : 1 - c.k, mx = (ax + tx) / 2 + (c.dx < 0 ? -1 : 1) * 26 * esc * floja, my = (ay + ty) / 2;
            [[10 * esc + 3, 0x6b4a24], [6 * esc + 2, 0xf3e3bd]].forEach(function (q) {
                g.lineStyle(q[0], q[1], 1); g.beginPath(); g.moveTo(ax, ay);
                for (var j = 1; j <= 12; j++) { var t = j / 12, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, d = t * t; g.lineTo(a * ax + b * mx + d * tx, a * ay + b * my + d * ty); }
                g.strokePath();
            });
            var lat = 0.5 + 0.5 * Math.sin(s * 6 + i);
            if (!c.hecho) {
                // Flechas hacia el aro de abajo: hasta ahí se tira.
                g.fillStyle(0xfff3b0, 0.35 + 0.45 * lat);
                for (var fl = 0; fl < 4; fl++) { var fy = ty + (34 + fl * 30) * esc; if (fy > (Y1 - 10) * esc) break; g.fillTriangle(tx - 13 * esc, fy, tx + 13 * esc, fy, tx, fy + 15 * esc); }
                g.lineStyle(3, 0xfff3b0, 0.5 + 0.4 * lat); g.strokeCircle(tx, Y1 * esc, 15 * esc);
            }
            g.fillStyle(0x000000, 0.25); g.fillRoundedRect(tx - 17 * esc + 2, ty - 12 * esc + 3, 34 * esc, 28 * esc, 8 * esc);
            g.fillStyle(c.hecho ? 0x8a5a26 : 0xf2c14e, 1); g.fillRoundedRect(tx - 17 * esc, ty - 12 * esc, 34 * esc, 28 * esc, 8 * esc);
            g.fillStyle(0xffffff, 0.4); g.fillRect(tx - 12 * esc, ty - 8 * esc, 5 * esc, 18 * esc);
            if (!c.hecho) { g.lineStyle(4, 0xfff3b0, 0.55 + 0.4 * lat); g.strokeRoundedRect(tx - 21 * esc, ty - 16 * esc, 42 * esc, 36 * esc, 10 * esc); }
        });
    }

    function pintaFranjasTambor(g, franjas, manchas, esc) {
        g.clear();
        franjas.forEach(function (f) {
            if (f.k <= 0) return;
            var w2 = (anchoTambor(f.y + 22, esc) - 6 * esc) * f.k, y = f.y * esc;
            g.fillStyle(f.col, 0.9); g.fillRect(-w2, y, w2 * 2, 44 * esc);
            g.fillStyle(0xffffff, 0.28); g.fillRect(-w2, y + 5 * esc, w2 * 2, 7 * esc);
            g.fillStyle(0x000000, 0.12); g.fillRect(-w2, y + 36 * esc, w2 * 2, 8 * esc);
        });
        (manchas || []).forEach(function (q) { g.fillStyle(q.col, 0.85); g.fillCircle(q.x, q.y, q.r); });
    }

    /** Rayita ya tallada de la guacharaca (en `y`, centrada en `cx`). */
    function rayaTallada(g, cx, y, ancho, u) {
        g.lineStyle(Math.max(3, 6 * u), 0x3a4a10, 1); g.lineBetween(cx - ancho / 2, y, cx + ancho / 2, y);
        g.lineStyle(Math.max(1, 2 * u), 0xfff6c8, 0.5); g.lineBetween(cx - ancho / 2, y + 3 * u, cx + ancho / 2, y + 3 * u);
    }

    /* ── Escena ─────────────────────────────────────────────────── */

    var escena = {
        create: function () {
            var scene = this;
            var Q = {};
            try { var qs = new URLSearchParams(global.location.search); ['orden', 'tercero', 'hora', 'ritmo', 'semilla', 'prueba'].forEach(function (k) { if (qs.get(k) !== null) Q[k] = qs.get(k); }); } catch (e) { /* sin parámetros */ }
            this.Q = Q;
            // Parámetros de prueba validados: un valor raro en la URL nunca cuelga el juego ni enciende otra capa.
            var TERCEROS = ['guacha', 'claves'];
            var tercero = TERCEROS.indexOf(Q.tercero) >= 0 ? Q.tercero
                : (Q.orden && Q.orden.indexOf('claves') >= 0 ? 'claves' : (Q.orden && Q.orden.indexOf('guacha') >= 0 ? 'guacha' : azar(TERCEROS)));
            // El orden solo vale si es una permutación exacta de tambor, maracas y el tercero.
            var orden = Q.orden ? Q.orden.split(',') : null;
            if (orden && !(orden.length === 3 && ['tambor', 'maracas', tercero].every(function (k) { return orden.indexOf(k) >= 0; }))) orden = null;
            var iRitmo = Q.ritmo !== undefined && RITMOS[+Q.ritmo] ? +Q.ritmo : Math.floor(Math.random() * RITMOS.length);
            this.v = {
                hora: HORAS_IDS.indexOf(Q.hora) >= 0 ? Q.hora : azar(HORAS_IDS), madera: azar(MADERAS), cuero: azar(CUEROS),
                semilla: SEMILLAS.filter(function (p) { return p.n === Q.semilla; })[0] || azar(SEMILLAS),
                tercero: tercero, ritmo: RITMOS[iRitmo],
                banderas: barajar(BANDERAS), pinturas: barajar(PINTURAS)
            };
            this.v.orden = orden || barajar(['tambor', 'maracas', tercero]);
            this.modo = ''; this.paso = ''; this.objetivoFn = null; this.frote = null; this.enTarima = {}; this.tick = null; this.slots = []; this.medallas = []; this.bailarines = []; this.fila = null; this.pulso = 0;
            this.banda = null; this.aciertos = 0; this.medidor = 0; this.medMeta = 8; this.medVis = 0; this.medAlfa = 0; this.luces = 0; this.salto = 0;
            this.fondo = this.add.image(0, 0, Arte.fondo(this, this.scale.width, this.scale.height, this.v)).setOrigin(0).setDepth(0);
            this.capas = Arte.capasVivas(this, this.v);
            this.medG = this.add.graphics().setDepth(33);    // medidor vertical (izquierda)
            this.aroG = this.add.graphics().setDepth(33);    // aro de luz que se cierra al compás
            this.fxG = this.add.graphics().setDepth(36);
            this.flash = this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0xffffff, 0).setOrigin(0).setDepth(35);
            for (var q = 0; q < 4; q++) {
                var sl = this.add.container(0, 0).setDepth(34), sg = this.add.graphics();
                sg.fillStyle(0x3a2412, 0.5); sg.fillCircle(0, 0, 28); sg.lineStyle(3, 0xffffff, 0.5); sg.strokeCircle(0, 0, 28);
                sl.add(sg); sl.lleno = false; this.slots.push(sl);
            }
            Mus.iniciar(); Mus.fMaraca = this.v.semilla.f;
            // Salir a mitad: sin audio ni bailarines 3D a la vista.
            function ocultarBailarines() { scene.bailarines.forEach(function (b) { if (b.pj) b.pj.visible(false); }); }
            // `viva` = false al salir: los setTimeout pendientes ya no encienden capas y `ubicar` no hace nada.
            this.viva = true;
            function alRedimensionar() { scene.ubicar(); }
            function apagar() { scene.viva = false; scene.scale.off('resize', alRedimensionar); Mus.parar(); ocultarBailarines(); }
            this.events.once('shutdown', function () { apagar(); if (scene.capas) scene.capas.destruir(); });
            this.events.once('destroy', apagar);
            // Diagnóstico de entrada (estado().entrada): Phaser 4 solo emite 'pointerdown' si el evento cae sobre el
            // canvas del juego; si lo tapa otro elemento llega como 'pointerdownoutside' y ningún gesto lo ve.
            var diag = this.diagEntrada = { down: 0, fuera: 0, up: 0, upFuera: 0, mov: 0, ultimo: null };
            function anota(tipo) {
                return function (p) {
                    diag[tipo] += 1;
                    var el = (p && p.event && p.event.target) || null, nom = '';
                    if (el && el.tagName) nom = el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.split(' ')[0] : '');
                    diag.ultimo = { tipo: tipo, x: Math.round(p.x), y: Math.round(p.y), el: nom };
                };
            }
            this.input.on('pointerdown', anota('down')); this.input.on('pointerdownoutside', anota('fuera'));
            this.input.on('pointerup', anota('up')); this.input.on('pointerupoutside', anota('upFuera'));
            this.input.on('pointermove', function () { diag.mov += 1; });
            this.ubicar();
            this.scale.on('resize', alRedimensionar);
        },

        m: function () {
            var w = this.scale.width, h = this.scale.height, u = h / 768;
            var G = Arte.geometria(w, h), T = Arte.TAMBOR;
            var cx = w * 0.5, esc = u * 0.82;
            // Medidor vertical a la izquierda, entre los banderines y el banco.
            var medidor = { x: Math.max(30, 40 * u), ancho: 22 * u, y0: h * 0.24, y1: G.bancoTop - 14 * u };
            // Costado izquierdo del banco (cuero suelto, piezas): entre el medidor y el instrumento, sin solaparse.
            var izq = medidor.x + medidor.ancho / 2 + 18 * u, der = cx - T.w / 2 * esc - 14 * u;
            var escLado = lim((der - izq) / 400, esc * 0.45, esc * 0.95);
            return {
                w: w, h: h, u: u, mesaY: G.bancoY, cx: cx, cy: h * 0.5, geo: G,
                escTambor: esc,
                tamborY: G.bancoY - (PIE_TAMBOR - T.bocaY) * esc,   // boca del tambor con el pie sobre el banco
                lado: { x: izq + 200 * escLado, y: G.bancoY - 40 * escLado, esc: escLado },
                medidor: medidor
            };
        },

        ubicar: function () {
            if (!this.viva) return;
            var m = this.m(), w = m.w, h = m.h, u = m.u, old = this.fondo.texture.key;
            var nueva = Arte.fondo(this, Math.round(w), Math.round(h), this.v);
            if (nueva !== old) { this.fondo.setTexture(nueva); if (this.textures.exists(old)) this.textures.remove(old); }
            this.fondo.setDisplaySize(w, h);
            this.flash.setSize(w, h);
            // Álbum: fila horizontal arriba al centro, a la altura de debajo de la barra de estrellas
            // (lejos de la tarima, del presentador 3D abajo a la derecha y del globo de diálogo).
            var tEst = Math.max(28, Math.min(38, Math.round(h * 0.05)));   // tamaño de estrella de extras.js
            var gap = Math.max(62, 66 * u), sy = 23 + tEst + 12 + 30;      // borde inferior de la barra + margen + radio
            this.slots.forEach(function (sl, i) { sl.setPosition(w / 2 + (i - 1.5) * gap, sy); });
            var scene = this;
            Object.keys(this.enTarima || {}).forEach(function (k) { var hz = scene.enTarima[k]; if (!hz.listo || hz.desfile || !hz.obj.active) return; var d = scene.huecoTarima(hz); hz.obj.setPosition(d.x, d.y).setScale(d.esc); });
            if (this.fila && this.fila.lista) this.colocarFila();   // desfile: la fila de instrumentos sobre el banco
            this.medallas.forEach(function (md, i) { if (md && scene.slots[i].lleno) md.setPosition(scene.slots[i].x, scene.slots[i].y); });
        },

        /** Medidor vertical (izquierda) y aro de luz del tramo «Toca con la banda». */
        dibujaBanda: function (s, dt) {
            var m = this.m(), u = m.u, md = m.medidor, b = this.banda;
            var meta = this.medMeta || 8;
            this.medVis += (this.medidor / meta - this.medVis) * Math.min(1, dt * 8);
            this.medAlfa += ((b ? 1 : 0) - this.medAlfa) * Math.min(1, dt * 6);
            var g = this.medG; g.clear();
            if (this.medAlfa > 0.02) {
                var a = this.medAlfa, x = md.x - md.ancho / 2, alto = md.y1 - md.y0, rr = md.ancho / 2;
                g.fillStyle(0x000000, 0.25 * a); g.fillRoundedRect(x + 3 * u, md.y0 + 4 * u, md.ancho, alto, rr);
                g.fillStyle(0x3a2412, 0.85 * a); g.fillRoundedRect(x, md.y0, md.ancho, alto, rr);
                var lleno = alto * lim(this.medVis, 0, 1);
                if (lleno > 1) {
                    g.fillStyle(0xffd43b, a); g.fillRoundedRect(x + 3 * u, md.y1 - lleno + 3 * u, md.ancho - 6 * u, Math.max(2, lleno - 6 * u), rr * 0.8);
                    g.fillStyle(0xffffff, 0.35 * a); g.fillRect(x + 6 * u, md.y1 - lleno + 6 * u, 3 * u, Math.max(0, lleno - 14 * u));
                }
                g.lineStyle(2, 0xfff3b0, 0.5 * a);
                for (var k = 1; k < meta; k++) { var yk = md.y1 - alto * k / meta; g.lineBetween(x + 4 * u, yk, x + md.ancho - 4 * u, yk); }
                g.lineStyle(3, 0xffffff, 0.8 * a); g.strokeRoundedRect(x, md.y0, md.ancho, alto, rr);
                g.fillStyle(0xffd43b, a); g.fillCircle(md.x, md.y0 - 16 * u, 13 * u); g.fillStyle(0x3a2412, a); g.fillCircle(md.x - 3 * u, md.y0 - 13 * u, 4 * u);
                g.fillRect(md.x + 1 * u, md.y0 - 30 * u, 2.5 * u, 17 * u);
            }
            var ga = this.aroG; ga.clear();
            if (!b || b.listo) return;
            var inst = b.inst.activo ? b.inst.activo() : b.inst, r = inst.r, c = b.compas, k2, enVentana = false, regalo = false;
            if (c.conAudio()) {
                var t = Mus.ctx.currentTime;
                c.alDia(t);
                // Pulsos irregulares (desfile): el aro se cierra entre el pulso anterior y el siguiente.
                var per = c.desde != null ? Math.max(0.4, c.objetivo - c.desde) : c.periodo();
                k2 = lim((c.objetivo - t) / per, 0, 1);
                enVentana = Math.abs(t - c.objetivo) <= VENTANA_COMPAS;
                regalo = c.perdidos >= PERDIDOS_REGALO;
            } else k2 = 1 - (s % 2) / 2;
            // Meta: el borde del instrumento. Si ya se perdieron 3 pulsos, la meta late para invitar a tocar.
            // Con inst.aros (p. ej. las dos maracas) hay un aro por pieza y todos se cierran a la vez.
            var lat = regalo ? 0.5 + 0.5 * Math.sin(s * 8) : 0, col = enVentana ? 0xfff3b0 : 0xffd43b;
            (inst.aros || [{ x: inst.x, y: inst.y, r: r }]).forEach(function (a) {
                ga.lineStyle(4 * u, 0xffffff, 0.45 + 0.4 * lat); ga.strokeCircle(a.x, a.y, a.r);
                ga.lineStyle((enVentana ? 12 : 8) * u, col, enVentana ? 0.95 : 0.75); ga.strokeCircle(a.x, a.y, a.r * (1 + 1.2 * k2));
                if (enVentana) { ga.fillStyle(0xfff3b0, 0.18); ga.fillCircle(a.x, a.y, a.r); }
            });
        },

        /* ── Dibujo por cuadro ───────────────────────────────────── */

        update: function (time, delta) {
            var scene = this, dt = Math.min(delta || 16, 50) / 1000, s = time / 1000, m = this.m(), w = m.w, h = m.h;
            if (!this.capas) return;
            var fase = Mus.fase(), pulso = Mus.timer ? 1 - (fase % 1) : 0, activas = 0;
            ['tambor', 'maraca', 'guacha', 'clave'].forEach(function (k) { if (Mus.capas[k]) activas += 1; });
            this.pulso += (pulso * (0.3 + activas * 0.25) - this.pulso) * Math.min(1, dt * 12);
            this.salto = Math.max(0, this.salto - dt * 2.5);   // los banderines saltan con cada acierto
            // Capas vivas del patio: banderines, nubes, pájaros, farolitos y luces de la tarima.
            this.capas.update(s, this.pulso + this.salto);
            this.dibujaBanda(s, dt);
            if (this.tick) this.tick(dt, s);
            // Instrumentos en la tarima: laten al pulso mientras su capa suena en la cumbia.
            if (this.enTarima) Object.keys(this.enTarima).forEach(function (k) {
                var hz = scene.enTarima[k]; if (!hz.listo || hz.desfile || !hz.obj.active) return;
                hz.obj.setScale(scene.huecoTarima(hz).esc * (Mus.capas[hz.capa] ? 1 + 0.07 * lim(scene.pulso, 0, 1) : 1));
            });
            // Bailarines 3D: se ubican y bailan con el ritmo.
            this.bailarines.forEach(function (b) {
                if (!b.pj) return;
                b.pj.ubicar(b.x * w, b.y * h - b.alto / 2 - Math.abs(Math.sin(fase * Math.PI / 2)) * scene.pulso * 10);
            });
        },

        /* ── Piezas básicas ──────────────────────────────────────── */

        pista: function (ms, fn) { return U.crearPista(this, ms, fn); },

        /** Paso actual de la construcción (para estado() y el bot): nombre y una función que da el objetivo vivo. */
        fijarPaso: function (nombre, objetivo) { this.paso = nombre || ''; this.objetivoFn = objetivo || null; },

        /** Voz corta que no frena el juego (sin esperar a que termine). */
        decirSuelto: function (linea) {
            var p = this.ctx.decir(linea, { minMs: 300 });
            if (p && p.catch) p.catch(function () {});
        },

        /** Toque que no cae sobre nada: una chispa y un «toc». Nunca castiga. */
        toqueLibre: function (p) {
            this.brillo(p.x, p.y, 34 * this.m().u);
            U.sfx('toc');
        },

        /** Arrastra `obj` hasta `destino` (a menos de `radio`): lo imanta ahí. Si se suelta lejos, vuelve a su sitio. */
        arrastrar: function (obj, destino, radio) {
            var scene = this;
            obj.casa = obj.casa || { x: obj.x, y: obj.y };
            return new Promise(function (resolver) {
                var arr = false, dx = 0, dy = 0;
                var pista = scene.pista(6500, function (cancelado) {
                    return scene.ctx.mano({ punto: { x: obj.x, y: obj.y }, holdMs: 300, cancelado: cancelado, arrastre: { dx: destino.x - obj.x, dy: destino.y - obj.y, durMs: 1300 } });
                });
                pista.reiniciar(2500);
                function abajo(p) { if (Phaser.Math.Distance.Between(p.x, p.y, obj.x, obj.y) > (obj.rad || 70)) { scene.toqueLibre(p); return; } arr = true; dx = obj.x - p.x; dy = obj.y - p.y; scene.tweens.killTweensOf(obj); obj.setAlpha(1).setDepth(40); pista.reiniciar(); scene.ctx.quitarMano(); U.sfx('pop'); }
                function mueve(p) { if (arr) obj.setPosition(p.x + dx, p.y + dy); }
                function arriba() {
                    if (!arr) return; arr = false;
                    if (Phaser.Math.Distance.Between(obj.x, obj.y, destino.x, destino.y) < radio) {
                        scene.input.off('pointerdown', abajo); scene.input.off('pointermove', mueve); scene.input.off('pointerup', arriba); scene.input.off('pointerupoutside', arriba);
                        pista.parar();
                        scene.tweens.add({ targets: obj, x: destino.x, y: destino.y, duration: 180, ease: 'Quad.easeOut', onComplete: function () { obj.setDepth(obj.prof || 12); U.sfx('toc'); resolver(); } });
                    } else scene.tweens.add({ targets: obj, x: obj.casa.x, y: obj.casa.y, duration: 380, ease: 'Back.easeOut', onComplete: function () { obj.setDepth(obj.prof || 12); } });
                }
                scene.input.on('pointerdown', abajo); scene.input.on('pointermove', mueve); scene.input.on('pointerup', arriba); scene.input.on('pointerupoutside', arriba);
            });
        },

        /** Espera `n` toques sobre alguno de los `objetivos` ({x,y,r}); `alToque(obj, i, p)` se llama en cada uno. */
        tocar: function (objetivos, n, alToque, hint) {
            var scene = this;
            return new Promise(function (resolver) {
                var cuenta = 0;
                var pista = scene.pista(6000, function (cancelado) {
                    var o = objetivos.find(function (q) { return !q.hecho; }) || objetivos[0];
                    return scene.ctx.mano({ punto: { x: o.x, y: o.y }, holdMs: 500, cancelado: cancelado });
                });
                pista.reiniciar(2500);
                function toca(p) {
                    var o = null, d0 = 9999;
                    objetivos.forEach(function (q) { if (q.uno && q.hecho) return; var d = Phaser.Math.Distance.Between(p.x, p.y, q.x, q.y) / q.r; if (d < 1 && d < d0) { d0 = d; o = q; } });
                    if (!o) { scene.toqueLibre(p); return; }
                    pista.reiniciar(); scene.ctx.quitarMano();
                    cuenta += 1;
                    if (o.uno) o.hecho = true;
                    alToque(o, cuenta, p);
                    if (cuenta >= n) { scene.input.off('pointerdown', toca); pista.parar(); scene.time.delayedCall(hint || 500, resolver); }
                }
                scene.input.on('pointerdown', toca);
            });
        },

        /**
         * Frotar: acumula la distancia que el dedo recorre dentro de `zona` ({x,y,w,h}) y se resuelve al llegar a `total` px.
         * `alPaso(k, p, tramo)`: k = avance 0..1; p = punto del dedo; tramo = true al apoyar el dedo y cada ~28 px (para sonar).
         * La mano-pista aparece a los 2,5 s, a lo largo del lado más largo de la zona.
         */
        frotar: function (zona, total, alPaso) {
            var scene = this, u = this.m().u, paso = 28 * u, salto = 80 * u;
            var f = this.frote = { zona: zona, total: total, hecho: 0 };
            return new Promise(function (resolver) {
                var arr = null, acum = 0, listo = false, largo = zona.h > zona.w;
                var pista = scene.pista(6000, function (cancelado) {
                    var ini = largo ? { x: zona.x + zona.w / 2, y: zona.y + zona.h * 0.25 } : { x: zona.x + zona.w * 0.25, y: zona.y + zona.h / 2 };
                    return scene.ctx.mano({ punto: ini, holdMs: 200, cancelado: cancelado, arrastre: largo ? { dx: 0, dy: zona.h * 0.5, durMs: 900 } : { dx: zona.w * 0.5, dy: 0, durMs: 900 } });
                });
                pista.reiniciar(2500);
                function dentro(p) { return p.x >= zona.x && p.x <= zona.x + zona.w && p.y >= zona.y && p.y <= zona.y + zona.h; }
                function abajo(p) {
                    if (listo) return;
                    if (!dentro(p)) { scene.toqueLibre(p); return; }
                    arr = { x: p.x, y: p.y }; pista.reiniciar(); scene.ctx.quitarMano();
                    alPaso(lim(f.hecho / total, 0, 1), p, true);
                }
                function mueve(p) {
                    if (!arr || listo) return;
                    var d = Math.min(salto, Phaser.Math.Distance.Between(p.x, p.y, arr.x, arr.y));
                    arr.x = p.x; arr.y = p.y;
                    if (!dentro(p) || !(d > 0)) return;
                    f.hecho += d; acum += d;
                    var tramo = acum >= paso;
                    if (tramo) { acum = 0; pista.reiniciar(); }
                    alPaso(lim(f.hecho / total, 0, 1), p, tramo);
                    if (f.hecho >= total) fin();
                }
                function arriba() { arr = null; }
                function fin() {
                    listo = true;
                    scene.input.off('pointerdown', abajo); scene.input.off('pointermove', mueve); scene.input.off('pointerup', arriba); scene.input.off('pointerupoutside', arriba);
                    pista.parar(); scene.ctx.quitarMano();
                    global.setTimeout(resolver, 250);
                }
                scene.input.on('pointerdown', abajo); scene.input.on('pointermove', mueve); scene.input.on('pointerup', arriba); scene.input.on('pointerupoutside', arriba);
            });
        },

        brillo: function (x, y, r) {
            var g = this.add.image(x, y, Arte.glow(this, 'ta_glow', 'rgba(255,240,150,A)')).setDisplaySize(r * 2, r * 2).setBlendMode(Phaser.BlendModes.ADD).setDepth(39).setAlpha(0);
            this.tweens.add({ targets: g, alpha: { from: 0.9, to: 0 }, scale: g.scale * 1.5, duration: 450, onComplete: function () { g.destroy(); } });
        },

        notas: function (x, y, n) {
            U.estallido(this, x, y, { n: n || 6, dist: 90, tex: 'nota', depth: 45, ms: 1000, tam: 30, colores: [0xff6b6b, 0xfcc419, 0x4dabf7, 0x69db7c] });
        },

        presentador: function (clip, ms) {
            var ex = this.extras;
            if (ex && ex.reaccion) ex.reaccion(clip, ms || 1600);
        },

        /** Virutas o polvo que saltan desde (x, y) y caen al banco. */
        virutas: function (x, y, n, col, tam) {
            var m = this.m(), u = m.u;
            for (var j = 0; j < n; j++) {
                var s = this.add.rectangle(x + (Math.random() - 0.5) * 10 * u, y, (tam || 10) * u, (tam || 10) * 0.4 * u, col).setDepth(14).setAngle(Math.random() * 180);
                this.tweens.add({ targets: s, x: s.x + (Math.random() - 0.5) * 80 * u, y: m.mesaY + (Math.random() - 0.5) * 12 * u, angle: s.angle + 200 + Math.random() * 200, alpha: { from: 1, to: 0 }, duration: 650 + Math.random() * 250, ease: 'Quad.easeIn', onComplete: function (tw, obj) { obj[0].destroy(); } });
            }
        },

        /**
         * El instrumento terminado vuela encogido a su hueco de la tarima (hasta 3, repartidos a lo ancho) y se queda,
         * apoyado en el piso, latiendo al pulso mientras su capa suene. `base` = punto de apoyo (abajo al centro) en pantalla;
         * `alto`/`ancho` = tamaño actual en px. Queda en scene.enTarima[clave] = { obj, capa, i, alto, ancho, listo }.
         */
        aLaTarima: function (clave, capa, objetos, base, alto, ancho) {
            var scene = this;
            this.enTarima = this.enTarima || {};
            var hz = { clave: clave, capa: capa, i: Object.keys(this.enTarima).length, alto: alto, ancho: ancho, listo: false };
            var cont = this.add.container(base.x, base.y).setDepth(5);
            objetos.forEach(function (o) { scene.tweens.killTweensOf(o); o.setAlpha(1); o.x -= base.x; o.y -= base.y; cont.add(o); });
            hz.obj = cont; this.enTarima[clave] = hz;
            var d = this.huecoTarima(hz), alto0 = 0.12 * this.scale.height;
            // Vuelo: sube rápido (Quad.easeOut) mientras se desliza y se encoge hasta su hueco.
            this.tweens.add({ targets: cont, y: d.y, ease: 'Quad.easeOut', duration: 900 });
            return U.tween(this, { targets: cont, x: d.x, scale: d.esc, duration: 900, ease: 'Cubic.easeInOut' }).then(function () {
                cont.setPosition(d.x, d.y); hz.listo = true;
                scene.brillo(d.x, d.y - alto0 / 2, alto0); U.sfx('ding');
            });
        },

        /** Hueco i (0..2) en el piso de la tarima y escala para que el instrumento mida ≈ 0,12·h (sin pisar al vecino). */
        huecoTarima: function (hz) {
            var w = this.scale.width, h = this.scale.height, g = Arte.geometria(w, h), t = g.tarima;
            var esc = Math.min(0.12 * h / hz.alto, t.w * 0.28 / hz.ancho);
            return { x: t.x + t.w * (0.25 + 0.25 * hz.i), y: t.y + t.h - 7 * g.u, esc: esc };
        },

        /* ── Tambor ─────────────────────────────────────────────────
         * 1 arrastrar el cuero a la boca → 2 estirar 4 cuerdas tirando hacia abajo (el cuero se templa y suena más agudo)
         * → 3 pintar frotando la madera (aparecen las franjas) → 4 la banda (golpe). */

        construirTambor: async function () {
            var scene = this, m = this.m(), u = m.u, v = this.v, esc = m.escTambor, cx = m.cx;
            this.decirSuelto({ voz: 'zoe', texto: '¡Un tambor! Pon el cuero arriba.' });
            var tam = this.add.container(cx, m.tamborY).setDepth(10).setAlpha(0);   // el origen es el centro de la boca
            var cuerpo = this.add.image(0, (Arte.TAMBOR.h / 2 - Arte.TAMBOR.bocaY) * esc, Arte.tambor(this, v)).setScale(esc);
            var pintura = this.add.graphics(), cuerdasG = this.add.graphics();
            var parche = this.add.image(0, 0, Arte.parche(this, v.cuero)).setScale(esc).setAlpha(0);
            tam.add([cuerpo, pintura, parche, cuerdasG]);
            this.tweens.add({ targets: tam, alpha: 1, duration: 300 });
            var boca = { x: cx, y: tam.y };
            function anchoEn(ry) { return anchoTambor(ry, esc); }
            function enTambor(p) { var ry = (p.y - tam.y) / esc; return ry > -50 && ry < 415 && Math.abs(p.x - cx) < anchoEn(ry) + 8 * esc; }

            // 1 · El cuero, suelto en el costado del banco.
            var cuero = this.add.image(m.lado.x, m.lado.y, Arte.parche(this, v.cuero)).setScale(m.lado.esc).setDepth(12); cuero.rad = 100 * u;
            this.tweens.add({ targets: cuero, y: cuero.y - 8, yoyo: true, repeat: -1, duration: 900 });
            this.fijarPaso('tambor-cuero', function () { return { gesto: 'arrastrar', desde: { x: cuero.x, y: cuero.y }, hasta: { x: boca.x, y: boca.y } }; });
            await this.arrastrar(cuero, boca, 90 * u);
            cuero.destroy();
            var tension = 0;
            function templar(t) {   // 0 = cuero flojo (abombado), 1 = templado
                tension = lim(t, 0, 1);
                parche.setScale(esc * (1.03 - 0.06 * tension), esc * (1.14 - 0.24 * tension));
                parche.y = (1 - tension) * 6 * esc;
            }
            parche.setAlpha(1); templar(0);
            Mus.tambor(0.6, 0, false); this.brillo(boca.x, boca.y, 120 * u);

            // 2 · Estirar las cuerdas: cada asa se tira hacia abajo hasta el aro de abajo.
            this.decirSuelto({ voz: 'zeus', texto: '¡Tira las cuerdas hacia abajo!' });
            var Y0 = CUERDA_Y0, Y1 = CUERDA_Y1, hechas = 0;
            var cuerdas = cuerdasTambor(Y0);
            function asa(c) { return { x: cx + c.dx * 0.94 * esc, y: tam.y + c.ty * esc }; }
            function dibujaCuerdas(s) { dibujaCuerdasTambor(cuerdasG, cuerdas, esc, s, Y1); }
            dibujaCuerdas(0);
            this.fijarPaso('tambor-cuerdas', function () {
                return { gesto: 'tirar', cuerdas: cuerdas.map(function (c) { var a = asa(c); return { x: a.x, y: a.y, hasta: { x: a.x, y: tam.y + Y1 * esc }, hecho: c.hecho }; }) };
            });
            scene.tick = function (dt, s) { dibujaCuerdas(s); };
            await new Promise(function (resolver) {
                var sel = null, oy = 0, ultK = 0;
                var pista = scene.pista(6000, function (cancelado) {
                    var c = cuerdas.find(function (q) { return !q.hecho; }); if (!c) return Promise.resolve();
                    return scene.ctx.mano({ punto: asa(c), holdMs: 300, cancelado: cancelado, arrastre: { dx: 0, dy: (Y1 - c.ty) * esc, durMs: 1100 } });
                });
                pista.reiniciar(2500);
                function abajo(p) {
                    var c = null, d0 = 64 * u;
                    cuerdas.forEach(function (q) { if (q.hecho) return; var a = asa(q), d = Phaser.Math.Distance.Between(p.x, p.y, a.x, a.y); if (d < d0) { d0 = d; c = q; } });
                    if (!c) {
                        // Golpe al tambor a medio templar: suena flojo, más agudo cuantas más cuerdas.
                        if (enTambor(p)) { Mus.tambor(0.45, tension, false); scene.tweens.killTweensOf(tam); tam.setAlpha(1).setScale(1); scene.tweens.add({ targets: tam, scaleY: 0.985, duration: 70, yoyo: true }); }
                        else scene.toqueLibre(p);
                        return;
                    }
                    scene.tweens.killTweensOf(c);
                    sel = c; oy = p.y - asa(c).y; ultK = c.k;
                    pista.reiniciar(); scene.ctx.quitarMano(); Mus.estirar(c.k);
                }
                function mueve(p) {
                    if (!sel) return;
                    var c = sel;
                    c.ty = lim((p.y - oy - tam.y) / esc, Y0, Y1); c.k = (c.ty - Y0) / (Y1 - Y0);
                    templar((hechas + c.k * 0.7) / 4);
                    if (Math.abs(c.k - ultK) >= 0.16) { ultK = c.k; Mus.estirar(c.k); }
                    if (c.k < 0.999) return;
                    c.hecho = true; c.k = 1; c.ty = Y1; sel = null; hechas += 1;
                    templar(hechas / 4); Mus.estirar(1); Mus.tambor(0.8, hechas / 4, false);
                    var a = asa(c); scene.brillo(a.x, a.y, 70 * u); U.sfx('toc');
                    pista.reiniciar();
                    if (hechas >= 4) fin();
                }
                function arriba() {
                    if (!sel) return;
                    var c = sel; sel = null;
                    Mus.estirar(c.k * 0.5);
                    scene.tweens.add({ targets: c, ty: Y0, k: 0, duration: 320, ease: 'Back.easeOut' });
                    templar(hechas / 4);
                }
                function fin() {
                    scene.input.off('pointerdown', abajo); scene.input.off('pointermove', mueve); scene.input.off('pointerup', arriba); scene.input.off('pointerupoutside', arriba);
                    pista.parar(); scene.ctx.quitarMano();
                    global.setTimeout(resolver, 350);
                }
                scene.input.on('pointerdown', abajo); scene.input.on('pointermove', mueve); scene.input.on('pointerup', arriba); scene.input.on('pointerupoutside', arriba);
            });
            scene.tick = null; dibujaCuerdas(0); templar(1);
            this.brillo(boca.x, boca.y, 140 * u); U.sfx('recompensa');

            // 3 · Pintar frotando la madera: las franjas crecen y quedan manchas de color bajo el dedo.
            this.decirSuelto({ voz: 'zoe', texto: '¡Frota la madera para pintarla!' });
            var franjas = franjasTambor(v);
            var manchas = [], listas = 0;
            function pintaFranjas() { pintaFranjasTambor(pintura, franjas, manchas, esc); }
            var zonaP = { x: cx - 175 * esc, y: tam.y + 110 * esc, w: 350 * esc, h: 290 * esc }, totalP = 900 * u;
            this.fijarPaso('tambor-pintar', function () { return { gesto: 'frotar', zona: zonaP, total: totalP, hecho: scene.frote ? scene.frote.hecho : 0 }; });
            await this.frotar(zonaP, totalP, function (k, p, tramo) {
                franjas.forEach(function (f, i) { f.k = Math.max(f.k, lim(k * 3 - i, 0, 1)); });
                if (tramo) {
                    var ry = lim((p.y - tam.y) / esc, 130, 370), f = franjas[0];
                    franjas.forEach(function (q) { if (Math.abs(q.y + 22 - ry) < Math.abs(f.y + 22 - ry)) f = q; });
                    var hw = anchoEn(ry) - 14 * esc;
                    manchas.push({ x: lim(p.x - cx, -hw, hw), y: ry * esc, r: (10 + Math.random() * 8) * esc, col: f.col });
                    if (manchas.length > 80) manchas.shift();
                    Mus.lija(); scene.brillo(p.x, p.y, 30 * u);
                }
                pintaFranjas();
                var n = franjas.filter(function (q) { return q.k >= 1; }).length;
                if (n > listas) { listas = n; U.sfx('pop'); Mus.tambor(0.5, 1, true); scene.brillo(cx, tam.y + (franjas[n - 1].y + 22) * esc, 90 * u); }
            });

            // 4 · ¡A tocar con la banda!
            this.decirSuelto({ voz: 'zeus', texto: '¡Golpéalo cuando llegue la luz!' });
            var inst = {
                x: cx, y: tam.y + 30 * esc, r: 150 * u, gesto: 'golpe', capa: 'tambor',
                sonar: function (vel) { Mus.tambor(vel, 0.8, false); },
                animar: function () {
                    scene.tweens.killTweensOf(parche); templar(1);
                    scene.tweens.add({ targets: parche, scaleY: parche.scaleY * 0.86, duration: 60, yoyo: true });
                    scene.tweens.killTweensOf(tam); tam.setAlpha(1).setScale(1);
                    scene.tweens.add({ targets: tam, scaleY: 0.97, duration: 80, yoyo: true });
                }
            };
            this.fijarPaso('tambor-banda', function () { return { gesto: 'golpe', x: inst.x, y: inst.y, r: inst.r }; });
            await this.tocarConBanda(inst);   // fin() ya suma la capa a la banda
            this.fijarPaso('', null);
            await U.esperar(this, 300);
            this.tweens.killTweensOf(parche); templar(1); tam.setScale(1);
            await this.aLaTarima('tambor', 'tambor', [tam], { x: cx, y: tam.y + 442 * esc }, 488 * esc, 420 * esc);
        },

        /* ── Maracas ────────────────────────────────────────────────
         * 1 arrastrar 3 puñados de semillas de la bolsa a los totumos (tintinean y se ven llenarse)
         * → 2 arrastrar el mango a cada totumo (se encaja y la maraca da la vuelta) → 3 la banda (sacudir). */

        construirMaracas: async function () {
            var scene = this, m = this.m(), u = m.u, v = this.v, sem = v.semilla, e = 1.3 * u, piso = m.mesaY;
            var sep = Math.max(m.w * 0.12, 118 * e);
            this.decirSuelto({ voz: 'zoe', texto: '¡Maracas! Echa semillas en los totumos.' });
            // Cada totumo: contenedor `c` (posición, sacudidas) con un contenedor interior `giro` que da la vuelta.
            var tot = [-1, 1].map(function (lado, i) {
                var c = scene.add.container(m.cx + lado * sep, piso - 74 * e).setDepth(10).setAlpha(0);
                var giro = scene.add.container(0, 0);
                var cuerpo = scene.add.image(0, -17 * e, Arte.totumo(scene)).setScale(e);   // el origen es el centro del cuerpo
                var semG = scene.add.graphics();
                giro.add([cuerpo, semG]); c.add(giro);
                c.giro = giro; c.cuerpo = cuerpo; c.semG = semG; c.n = 0; c.nivel = 0; c.i = i; c.casaX = c.x; c.casaY = c.y;
                scene.tweens.add({ targets: c, alpha: 1, duration: 300, delay: i * 120 });
                return c;
            });
            function boca(c) { return { x: c.x, y: c.y - 60 * e }; }
            function pintaSem(c) {
                var g = c.semG; g.clear();
                for (var k = 0, n = Math.round(c.nivel * 16); k < n; k++) {
                    var a = rg(k + c.i * 31) * Math.PI * 2, rr = Math.sqrt(rg(k + 7 + c.i * 17));
                    var sx = Math.cos(a) * 28 * e * rr, sy = -60 * e + Math.sin(a) * 7 * e * rr - (k > 10 ? 3 * e : 0);
                    g.fillStyle(sem.c, 1); g.fillEllipse(sx, sy, 9 * e, 7 * e);
                    g.fillStyle(0xffffff, 0.45); g.fillEllipse(sx - 1.5 * e, sy - 1.5 * e, 3 * e, 2 * e);
                }
            }
            function sacudon(c) { scene.tweens.killTweensOf(c); c.setAlpha(1).setAngle(0).setPosition(c.casaX, c.casaY); }

            // 1 · Cuatro puñados (2 por totumo) desde la bolsa del banco (pintada en el fondo, en x = 0,2·w).
            var CASA = { x: m.w * 0.2, y: piso - 122 * u }, punado = null, echados = 0;
            function nuevoPunado() {
                var c = scene.add.container(CASA.x, CASA.y + 18 * u).setDepth(14).setScale(0.2), g = scene.add.graphics();
                g.fillStyle(0x000000, 0.18); g.fillEllipse(2 * u, 6 * u, 70 * u, 26 * u);
                for (var k = 0; k < 11; k++) {
                    var sx = (rg(k + 60) - 0.5) * 52 * u, sy = (rg(k + 80) - 0.5) * 22 * u - (k > 6 ? 8 * u : 0);
                    g.fillStyle(sem.c, 1); g.fillEllipse(sx, sy, 13 * u, 10 * u);
                    g.lineStyle(1.5, 0xffffff, 0.5); g.strokeEllipse(sx, sy, 13 * u, 10 * u);
                    g.fillStyle(0xffffff, 0.5); g.fillEllipse(sx - 2 * u, sy - 2 * u, 4 * u, 3 * u);
                }
                c.add(g); c.rad = 75 * u;
                scene.tweens.add({ targets: c, scale: 1, y: CASA.y, duration: 320, ease: 'Back.easeOut' });
                Mus.semilla(sem.f);
                return c;
            }
            function destino() { return tot[0].n <= tot[1].n ? tot[0] : tot[1]; }
            punado = nuevoPunado();
            this.fijarPaso('maracas-semillas', function () { return { gesto: 'arrastrar', desde: punado ? { x: punado.x, y: punado.y } : { x: CASA.x, y: CASA.y }, hasta: boca(destino()), echados: echados, total: 4 }; });
            await new Promise(function (resolver) {
                var arr = false, dx = 0, dy = 0, mov = 0, lx = 0, ly = 0;
                var pista = scene.pista(6500, function (cancelado) {
                    if (!punado || arr) return Promise.resolve();
                    var d = boca(destino());
                    return scene.ctx.mano({ punto: { x: punado.x, y: punado.y }, holdMs: 300, cancelado: cancelado, arrastre: { dx: d.x - punado.x, dy: d.y - punado.y, durMs: 1300 } });
                });
                pista.reiniciar(2500);
                function abajo(p) {
                    if (punado && Phaser.Math.Distance.Between(p.x, p.y, punado.x, punado.y) <= punado.rad) {
                        arr = true; dx = punado.x - p.x; dy = punado.y - p.y; lx = p.x; ly = p.y; mov = 0;
                        scene.tweens.killTweensOf(punado); punado.setScale(1.1);
                        pista.reiniciar(); scene.ctx.quitarMano(); Mus.semilla(sem.f);
                        return;
                    }
                    var t = tot.find(function (q) { return Phaser.Math.Distance.Between(p.x, p.y, q.x, q.y) < 95 * e; });
                    if (t) { Mus.maraca(0.35, sem.f); sacudon(t); scene.tweens.add({ targets: t, angle: 6, duration: 70, yoyo: true, repeat: 1 }); return; }
                    scene.toqueLibre(p);
                }
                function mueve(p) {
                    if (!arr) return;
                    punado.setPosition(p.x + dx, p.y + dy);
                    mov += Phaser.Math.Distance.Between(p.x, p.y, lx, ly); lx = p.x; ly = p.y;
                    if (mov > 45 * u) { mov = 0; Mus.semilla(sem.f * (0.9 + Math.random() * 0.2)); }
                }
                function arriba() {
                    if (!arr) return; arr = false;
                    var t = null, d0 = 120 * u;
                    tot.forEach(function (q) { var b = boca(q), d = Phaser.Math.Distance.Between(punado.x, punado.y, b.x, b.y); if (d < d0) { d0 = d; t = q; } });
                    if (!t) { Mus.semilla(sem.f); scene.tweens.add({ targets: punado, x: CASA.x, y: CASA.y, scale: 1, duration: 380, ease: 'Back.easeOut' }); return; }
                    if (t.n >= 2) t = tot[1 - t.i];     // ese ya está lleno: las semillas van al otro totumo
                    echar(t);
                }
                function echar(t) {
                    var pu = punado, b = boca(t); punado = null; echados += 1; t.n += 1; pista.reiniciar();
                    scene.tweens.add({ targets: pu, x: b.x, y: b.y - 34 * u, scale: 0.8, duration: 160, onComplete: function () {
                        pu.destroy();
                        for (var j = 0; j < 9; j++) {
                            (function (j) {
                                var s = scene.add.ellipse(b.x + (Math.random() - 0.5) * 36 * u, b.y - 34 * u, 11 * u, 9 * u, sem.c).setDepth(15);
                                scene.tweens.add({ targets: s, x: b.x + (Math.random() - 0.5) * 30 * e, y: b.y, duration: 200 + j * 45, ease: 'Quad.easeIn', onComplete: function () { s.destroy(); Mus.semilla(sem.f * (0.85 + Math.random() * 0.3)); } });
                            })(j);
                        }
                    } });
                    scene.time.delayedCall(560, function () {
                        t.nivel = t.n >= 2 ? 1 : 0.6; pintaSem(t);
                        sacudon(t); scene.tweens.add({ targets: t, y: t.casaY + 6 * u, duration: 90, yoyo: true });
                        scene.brillo(b.x, b.y, 70 * u);
                    });
                    if (echados >= 4) {
                        scene.input.off('pointerdown', abajo); scene.input.off('pointermove', mueve); scene.input.off('pointerup', arriba); scene.input.off('pointerupoutside', arriba);
                        pista.parar(); scene.ctx.quitarMano();
                        global.setTimeout(resolver, 900);
                    } else scene.time.delayedCall(420, function () { punado = nuevoPunado(); });
                }
                scene.input.on('pointerdown', abajo); scene.input.on('pointermove', mueve); scene.input.on('pointerup', arriba); scene.input.on('pointerupoutside', arriba);
            });

            // 2 · El mango: se arrastra a la boca de cada totumo, se encaja y la maraca da la vuelta.
            this.decirSuelto({ voz: 'zeus', texto: '¡Ahora ponle el mango!' });
            var halfL = 75 * e, xm = Math.min(m.cx + sep + 80 * e + 24 * u + halfL, m.w - halfL - 12 * u);
            var mangos = tot.map(function (t, i) {
                var s = scene.add.image(xm, piso - 12 * u + i * 48 * u, Arte.mango(scene, v)).setScale(e).setDepth(12).setAlpha(0); s.rad = 90 * u;
                scene.tweens.add({ targets: s, alpha: 1, duration: 300, delay: i * 120 });
                return s;
            });
            for (var i = 0; i < 2; i++) {
                var t = tot[i], mg = mangos[i], b = boca(t), meta = { x: b.x, y: b.y - 40 * u };
                this.tweens.add({ targets: mg, angle: { from: -4, to: 4 }, yoyo: true, repeat: -1, duration: 500 });
                this.fijarPaso('maracas-mango', (function (mg, meta, i) { return function () { return { gesto: 'arrastrar', desde: { x: mg.x, y: mg.y }, hasta: meta, mango: i }; }; })(mg, meta, i));
                await this.arrastrar(mg, meta, 110 * u);
                this.tweens.killTweensOf(mg);
                await U.tween(this, { targets: mg, angle: -90, x: t.x, y: t.y - 119 * e, duration: 260, ease: 'Back.easeOut' });
                t.giro.add(mg); mg.setPosition(0, -119 * e);
                Mus.tallar(); Mus.maraca(0.8, sem.f); this.brillo(b.x, b.y, 80 * u);
                t.casaY = piso - 194 * e;
                this.tweens.add({ targets: t, y: t.casaY, duration: 520, ease: 'Quad.easeOut' });
                await U.tween(this, { targets: t.giro, angle: 180, duration: 520, ease: 'Back.easeOut' });
                // Ya de pie: el totumo sin boca (tapada por el anillo del mango) y con el brillo arriba a la izquierda.
                t.semG.clear(); t.giro.setAngle(0);
                t.cuerpo.setTexture(Arte.totumo(this, true));
                mg.setAngle(90).setPosition(0, 119 * e);
                Mus.maraca(1, sem.f); U.sfx('pop'); this.brillo(t.x, t.y, 110 * u);
            }

            // 3 · ¡A sacudir con la banda!
            this.decirSuelto({ voz: 'zoe', texto: '¡Sacúdelas cuando llegue la luz!' });
            var inst = {
                x: m.cx, y: piso - 194 * e, r: 90 * e, gesto: 'sacudir', capa: 'maraca',
                aros: tot.map(function (t) { return { x: t.casaX, y: t.casaY, r: 90 * e }; }),   // un aro por totumo (radio ≈ 78e × 1,15)
                pistaArrastre: { dx: 80 * u, dy: 0 },
                sonar: function (vel) { Mus.maraca(vel, sem.f * (0.95 + Math.random() * 0.1)); },
                animar: function () {
                    tot.forEach(function (t, i) {
                        var x = t.x; sacudon(t); t.x = x;
                        scene.tweens.add({ targets: t, angle: i ? -16 : 16, y: t.casaY - 10 * u, duration: 70, yoyo: true });
                    });
                },
                seguir: function (p) { tot.forEach(function (t) { t.x = p ? t.casaX + lim((p.x - inst.x) * 0.3, -40 * u, 40 * u) : t.casaX; }); }
            };
            this.fijarPaso('maracas-banda', function () { return { gesto: 'sacudir', x: inst.aros[0].x, y: inst.aros[0].y, r: inst.aros[0].r, aros: inst.aros }; });
            await this.tocarConBanda(inst);   // fin() ya suma la capa a la banda
            this.fijarPaso('', null);
            await U.esperar(this, 300);
            tot.forEach(sacudon);
            await this.aLaTarima('maracas', 'maraca', tot, { x: m.cx, y: piso }, 268 * e, 2 * sep + 160 * e);
        },

        /* ── Guacharaca ─────────────────────────────────────────────
         * La caña de pie sobre el banco. 1 frotar a lo largo para tallar las rayitas (aparecen bajo el dedo)
         * → 2 la banda (raspar: el trinche sigue al dedo). */

        construirGuacha: async function () {
            var scene = this, m = this.m(), u = m.u, cx = m.cx, L = Math.round(m.h * 0.5), T = L * 0.3, top = m.mesaY - L - 4 * u, cy = top + L / 2;
            this.decirSuelto({ voz: 'zoe', texto: '¡Guacharaca! Frota la caña para tallarla.' });
            var sombra = this.add.ellipse(cx + 6 * u, m.mesaY, T * 1.7, 14 * u, 0x28140a, 0.35).setDepth(9).setAlpha(0);
            var cana = this.add.image(cx, cy, Arte.cana(this)).setDisplaySize(L, T).setAngle(90).setDepth(10).setAlpha(0);   // boca arriba
            var rayas = this.add.graphics().setDepth(11);
            this.tweens.add({ targets: [cana, sombra], alpha: 1, duration: 300 });
            var N = 14, y0 = top + L * 0.14, y1 = top + L * 0.86, ancho = T * 0.62, paso = (y1 - y0) / (N - 1), talladas = 0;
            var surcos = []; for (var i = 0; i < N; i++) surcos.push({ y: y0 + paso * i, hecho: false });
            function dibujaRayas() {
                rayas.clear();
                surcos.forEach(function (r) {
                    if (r.hecho) rayaTallada(rayas, cx, r.y, ancho, u);
                    else {
                        rayas.lineStyle(Math.max(1, 2 * u), 0x8a7a28, 0.45);
                        for (var x = -ancho / 2; x < ancho / 2; x += 8 * u) rayas.lineBetween(cx + x, r.y, cx + Math.min(x + 4 * u, ancho / 2), r.y);
                    }
                });
            }
            function tallar(r) {
                r.hecho = true; talladas += 1; Mus.tallar(); dibujaRayas();
                scene.tweens.killTweensOf(cana); cana.setAlpha(1); cana.x = cx;
                scene.tweens.add({ targets: cana, x: cx + 3 * u, duration: 40, yoyo: true });
                scene.virutas(cx + (Math.random() - 0.5) * ancho, r.y, 3, 0xe8d690, 10);
            }
            function masCercano(y) { var o = null, d0 = Infinity; surcos.forEach(function (r) { if (r.hecho) return; var d = Math.abs(r.y - y); if (d < d0) { d0 = d; o = r; } }); return o; }
            dibujaRayas();
            var zona = { x: cx - T / 2 - 34 * u, y: top + L * 0.06, w: T + 68 * u, h: L * 0.88 }, total = L * 2.2;
            this.fijarPaso('guacha-tallar', function () { return { gesto: 'frotar', zona: zona, total: total, hecho: scene.frote ? scene.frote.hecho : 0, talladas: talladas }; });
            await this.frotar(zona, total, function (k, p, tramo) {
                var r = masCercano(p.y), tallo = false;
                if (r && Math.abs(r.y - p.y) < paso * 0.8) { tallar(r); tallo = true; }
                while (talladas < Math.floor(k * N)) { var r2 = masCercano(p.y); if (!r2) break; tallar(r2); tallo = true; }
                if (tramo && !tallo) Mus.lija();
            });
            surcos.forEach(function (r) { if (!r.hecho) tallar(r); });
            this.brillo(cx, cy, L * 0.4); U.sfx('recompensa');

            // 2 · ¡A raspar con la banda! El trinche cruza la caña y sigue al dedo.
            this.decirSuelto({ voz: 'zeus', texto: '¡Ráspala cuando llegue la luz!' });
            var s = 1.15 * u;
            var trinche = this.add.image(cx - T * 0.3 + 85 * s, cy, Arte.trinche(this)).setScale(s).setDepth(13).setAlpha(0);
            this.tweens.add({ targets: trinche, alpha: 1, duration: 300 });
            var inst = {
                x: cx, y: cy, r: L * 0.5, gesto: 'raspar', capa: 'guacha',
                pistaArrastre: { dx: 0, dy: L * 0.3 },
                sonar: function (vel) { Mus.guacha(vel); },
                animar: function () {
                    scene.tweens.killTweensOf(cana); cana.setAlpha(1); cana.x = cx;
                    scene.tweens.add({ targets: cana, x: cx + 4 * u, duration: 35, yoyo: true, repeat: 2 });
                    scene.virutas(cx, trinche.y, 2, 0xfff3b0, 6);
                },
                seguir: function (p) { if (p) { trinche.setAlpha(1); trinche.y = lim(p.y, y0, y1); } }
            };
            this.fijarPaso('guacha-banda', function () { return { gesto: 'raspar', x: inst.x, y: inst.y, r: inst.r }; });
            await this.tocarConBanda(inst);   // fin() ya suma la capa a la banda
            this.fijarPaso('', null);
            await U.esperar(this, 300);
            scene.tweens.killTweensOf(cana); cana.x = cx;
            scene.tweens.add({ targets: sombra, alpha: 0, duration: 300, onComplete: function () { sombra.destroy(); } });
            await this.aLaTarima('guacha', 'guacha', [cana, rayas, trinche], { x: cx, y: m.mesaY - 4 * u }, L, T + 120 * u);
        },

        /* ── Claves ─────────────────────────────────────────────────
         * Dos palitos de pie con la corteza áspera. 1 frotar para lijarlos (la corteza se va bajo el dedo
         * y cae el polvo) → 2 la banda (chocar). */

        construirClaves: async function () {
            var scene = this, m = this.m(), u = m.u, v = this.v, cx = m.cx, L = Math.round(m.h * 0.46), e = L / 230, T = 34 * e;
            var cy = m.mesaY - L / 2 - 4 * u, gap = T / 2 + 16 * u;
            this.decirSuelto({ voz: 'zoe', texto: '¡Claves! Frota los palitos para lijarlos.' });
            var palos = [-1, 1].map(function (lado, i) {
                var s = scene.add.image(cx + lado * gap, cy, Arte.clave(scene, v)).setScale(e).setAngle(-90 + lado * 4).setDepth(10).setAlpha(0);   // el corte arriba
                s.casaX = s.x; s.casaAng = s.angle; s.lado = lado;
                scene.tweens.add({ targets: s, alpha: 1, duration: 300, delay: i * 100 });
                return s;
            });
            var sombra = this.add.ellipse(cx + 6 * u, m.mesaY, gap * 2 + T * 2, 14 * u, 0x28140a, 0.35).setDepth(9);
            // Corteza: manchas ásperas a lo largo de cada palito.
            var corteza = this.add.graphics().setDepth(11), parches = [], quitados = 0;
            palos.forEach(function (s, i) {
                var a = Phaser.Math.DegToRad(s.angle), ca = Math.cos(a), sa = Math.sin(a);
                for (var j = 0; j < 10; j++) {
                    var lx = (-98 + j * 21) * e, ly = (rg(j + i * 20) - 0.5) * 16 * e;
                    parches.push({ x: s.x + lx * ca - ly * sa, y: s.y + lx * sa + ly * ca, rx: (9 + rg(j + 50 + i * 9) * 6) * e, ry: (6 + rg(j + 70 + i) * 4) * e, fuera: false, palo: s });
                }
            });
            function dibujaCorteza() {
                corteza.clear();
                parches.forEach(function (q) {
                    if (q.fuera) return;
                    corteza.fillStyle(0x4a2e14, 0.92); corteza.fillEllipse(q.x, q.y, q.ry * 2, q.rx * 2);
                    corteza.fillStyle(0x8a6a3a, 0.8); corteza.fillEllipse(q.x - q.ry * 0.3, q.y - q.rx * 0.3, q.ry * 0.8, q.rx * 0.7);
                    corteza.lineStyle(2, 0x3a2410, 0.9); corteza.lineBetween(q.x + q.ry * 0.6, q.y, q.x + q.ry * 0.6 + 7 * e, q.y - 5 * e);
                });
            }
            function lijar(q) { q.fuera = true; quitados += 1; scene.virutas(q.x, q.y, 3, 0xf5e6c4, 5); }
            function masCercano(p) { var o = null, d0 = Infinity; parches.forEach(function (q) { if (q.fuera) return; var d = Phaser.Math.Distance.Between(p.x, p.y, q.x, q.y); if (d < d0) { d0 = d; o = q; } }); return o; }
            dibujaCorteza();
            var zona = { x: cx - gap - T - 30 * u, y: cy - L / 2, w: 2 * (gap + T + 30 * u), h: L }, total = L * 2.4;
            this.fijarPaso('claves-lijar', function () { return { gesto: 'frotar', zona: zona, total: total, hecho: scene.frote ? scene.frote.hecho : 0, quitados: quitados }; });
            await this.frotar(zona, total, function (k, p, tramo) {
                var hubo = false;
                parches.forEach(function (q) { if (!q.fuera && Phaser.Math.Distance.Between(p.x, p.y, q.x, q.y) < 46 * u) { lijar(q); hubo = true; } });
                while (quitados < Math.floor(k * parches.length)) { var q2 = masCercano(p); if (!q2) break; lijar(q2); hubo = true; }
                if (hubo) dibujaCorteza();
                if (tramo) {
                    Mus.lija();
                    var pc = palos[p.x < cx ? 0 : 1];
                    scene.tweens.killTweensOf(pc); pc.setAlpha(1).setAngle(pc.casaAng);
                    scene.tweens.add({ targets: pc, angle: pc.casaAng + 1.5, duration: 50, yoyo: true });
                }
            });
            parches.forEach(function (q) { if (!q.fuera) lijar(q); });
            dibujaCorteza();
            palos.forEach(function (s) { scene.brillo(s.x, s.y, L * 0.3); });
            Mus.clave(0.6, true); U.sfx('recompensa');

            // 2 · ¡A chocar con la banda!
            this.decirSuelto({ voz: 'zeus', texto: '¡Chócalos cuando llegue la luz!' });
            var alta = false;
            var inst = {
                x: cx, y: cy, r: L * 0.5, gesto: 'chocar', capa: 'clave',
                sonar: function (vel) { alta = !alta; Mus.clave(vel, alta); },
                animar: function () {
                    palos.forEach(function (s) {
                        scene.tweens.killTweensOf(s); s.setAlpha(1).setPosition(s.casaX, cy).setAngle(s.casaAng);
                        scene.tweens.add({ targets: s, x: s.casaX - s.lado * (gap - T / 2 - 2 * u), angle: -90 - s.lado * 3, duration: 60, yoyo: true, ease: 'Quad.easeIn' });
                    });
                    scene.brillo(cx, cy - L * 0.3, 60 * u);
                }
            };
            this.fijarPaso('claves-banda', function () { return { gesto: 'chocar', x: inst.x, y: inst.y, r: inst.r }; });
            await this.tocarConBanda(inst);   // fin() ya suma la capa a la banda
            this.fijarPaso('', null);
            await U.esperar(this, 300);
            [corteza, sombra].forEach(function (o) { scene.tweens.add({ targets: o, alpha: 0, duration: 300, onComplete: function () { o.destroy(); } }); });
            palos.forEach(function (s) { scene.tweens.killTweensOf(s); s.setAlpha(1).setPosition(s.casaX, cy).setAngle(s.casaAng); });
            await this.aLaTarima('claves', 'clave', palos, { x: cx, y: m.mesaY - 4 * u }, L, 2 * gap + 2 * T);
        },

        /* ── Desfile final (nivel 4) ──────────────────────────────────
         * Los tres instrumentos bajan de la tarima y quedan grandes en fila sobre el banco; suena toda la banda.
         * El aro salta al instrumento que toca en el siguiente golpe fuerte del ritmo: tocarlo a tiempo es un acierto
         * (12, con la misma tolerancia de la banda). Zeus y Zoe bailan a los lados y la tarima se ilumina. */

        desfile: async function () {
            var scene = this, v = this.v, u = this.m().u;
            this.modo = 'desfile'; this.fijarPaso('', null);
            // Toda la banda suena: el bajo y los tres instrumentos.
            Mus.fMaraca = v.semilla.f;
            Mus.capas.bajo = true; Mus.capas.tambor = true; Mus.capas.maraca = true; Mus.capas[v.tercero === 'claves' ? 'clave' : 'guacha'] = true;
            if (!Mus.timer) Mus.empezar(v.ritmo);
            this.decirSuelto({ voz: 'zeus', texto: '¡Toquemos juntos la cumbia!' });
            this.crearBailarines(); this.bailar(3);

            // 1 · Los instrumentos bajan de la tarima a la fila del banco (en el orden en que se construyeron).
            var piezas = v.orden.filter(function (k) { return scene.enTarima[k] && scene.enTarima[k].obj.active; })
                .map(function (k) { return scene.piezaDesfile(scene.enTarima[k]); });
            if (!piezas.length) return;
            this.fila = { piezas: piezas, lista: false };
            var pos = this.filaDesfile();
            await Promise.all(piezas.map(function (pz, i) {
                var cont = pz.hz.obj, d = pos[i];
                pz.hz.desfile = true; scene.tweens.killTweensOf(cont); cont.setDepth(12);
                pz.hijos.forEach(function (o) { scene.tweens.add({ targets: o, x: o.x0, duration: 900, delay: i * 150, ease: 'Cubic.easeInOut' }); });
                scene.tweens.add({ targets: cont, y: d.y, duration: 900, delay: i * 150, ease: 'Quad.easeIn' });
                return U.tween(scene, { targets: cont, x: d.x, scale: d.esc, duration: 900, delay: i * 150, ease: 'Cubic.easeInOut' })
                    .then(function () { scene.brillo(d.cx, d.y - d.alto / 2, d.alto * 0.6); U.sfx('pop'); });
            }));
            if (!this.ctx.vivo()) return;
            this.fila.lista = true; this.colocarFila();
            // Cada instrumento late con su capa y responde al golpe (pz.g decae de 1 a 0).
            this.tick = function (dt, s) {
                var pl = lim(scene.pulso, 0, 1);
                piezas.forEach(function (pz) {
                    var cont = pz.hz.obj, d = pz.d; if (!cont.active || !d) return;
                    pz.g = Math.max(0, pz.g - dt * 5);
                    var e = d.esc * (Mus.capas[pz.capa] ? 1 + 0.04 * pl : 1), g = pz.g;
                    if (pz.clave === 'tambor') cont.setScale(e * (1 + 0.04 * g), e * (1 - 0.08 * g));
                    else cont.setScale(e);
                    cont.x = d.x + (pz.clave === 'guacha' ? Math.sin(s * 90) * 4 * u * g : 0);
                    if (pz.clave === 'maracas') pz.hijos.forEach(function (o, i) { o.angle = (i ? -1 : 1) * 18 * g; });
                    if (pz.clave === 'claves') pz.hijos.forEach(function (o) { o.x = o.x0 * (1 - 0.4 * g); });
                });
            };

            // 2 · El aro salta al instrumento del siguiente golpe fuerte del patrón.
            var turno = 0, pendiente = -1, usado = piezas.map(function () { return -1; }), nUso = 0, l0 = this.luces;
            function fuerte(capa, paso) {
                var pat = (Mus.ritmo || v.ritmo)[capa], mx = Math.max.apply(null, pat);
                return pat[paso] > 0 && pat[paso] >= mx * 0.95;
            }
            function menosUsado(lista) { return lista.slice().sort(function (a, b) { return usado[a] - usado[b]; })[0]; }
            function tomar(i) { turno = i; nUso += 1; usado[i] = nUso; }
            // Próximo golpe fuerte de cada instrumento desde `desde`. inicio: el que suene antes; perdido: el mismo
            // instrumento; acierto: otro, el que lleva más tiempo sin el aro (así rotan los tres), en su golpe fuerte.
            function proximo(desde, motivo) {
                var R = Mus.ritmo || v.ritmo, dur = 60 / R.bpm / 2, k0 = Math.max(0, Math.ceil((desde - Mus.t0) / dur - 1e-6));
                var mejor = null;
                piezas.forEach(function (pz, i) {
                    if (motivo === 'acierto' && i === turno && piezas.length > 1) return;
                    if (motivo === 'perdido' && i !== turno) return;
                    for (var j = 0; j < 16; j++) {
                        if (!fuerte(pz.capa, (k0 + j) % 8)) continue;
                        var c = { i: i, j: j };
                        if (!mejor) mejor = c;
                        else if (motivo === 'acierto' ? (usado[i] < usado[mejor.i] || (usado[i] === usado[mejor.i] && j < mejor.j))
                                                      : (j < mejor.j || (j === mejor.j && usado[i] < usado[mejor.i]))) mejor = c;
                        break;
                    }
                });
                if (!mejor) return desde + dur;
                if (motivo === 'acierto') pendiente = mejor.i; else if (motivo === 'inicio') tomar(mejor.i);
                return Mus.t0 + (k0 + mejor.j) * dur;
            }
            function alAcierto(n) {
                var otros = piezas.map(function (pz, i) { return i; }).filter(function (i) { return i !== turno || piezas.length === 1; });
                tomar(pendiente >= 0 ? pendiente : menosUsado(otros));   // sin audio cada toque cuenta: se rota igual
                pendiente = -1;
                // Las luces de la tarima se completan con el último acierto.
                scene.luces = Math.min(12, Math.max(scene.luces, l0 + Math.ceil((12 - l0) * n / 12)));
                scene.capas.encender(scene.luces);
            }
            turno = 0;
            var inst = { gesto: 'golpe', todos: piezas, activo: function () { return piezas[turno]; } };
            this.fijarPaso('desfile', function () {
                var pz = piezas[turno], b = scene.banda, c = b && b.compas;
                return {
                    gesto: 'golpe', instrumento: pz.clave, x: pz.x, y: pz.y, r: pz.r, aciertos: scene.medidor, meta: 12,
                    faltan: c && c.iniciado && c.conAudio() ? c.objetivo - Mus.ctx.currentTime : null,
                    regalo: !!(c && c.perdidos >= PERDIDOS_REGALO),
                    instrumentos: piezas.map(function (q) { return { instrumento: q.clave, x: q.x, y: q.y, r: q.r }; })
                };
            });
            await this.tocarConBanda(inst, { cada: CADA_RAPIDA, meta: 12, modo: 'desfile', proximo: proximo, alAcierto: alAcierto });
            this.fijarPaso('', null);
            if (!this.ctx.vivo()) return;

            // 3 · ¡La cumbia completa! Cuarta medalla del álbum.
            this.flash.setAlpha(0.5); this.tweens.add({ targets: this.flash, alpha: 0, duration: 400 });
            U.sfx('celebracion'); U.confeti(this, 80);
            this.descubrirFinal();
            if (v.tercero === 'claves') await this.ctx.decir({ voz: 'zoe', texto: '¡Descubriste la cumbia! El tambor se golpea, las maracas se sacuden y las claves se chocan. ¡Todos juntos hacen música!' }, { estado: 'acierto' });
            else await this.ctx.decir({ voz: 'zoe', texto: '¡Descubriste la cumbia! El tambor se golpea, las maracas se sacuden y la guacharaca se raspa. ¡Todos juntos hacen música!' }, { estado: 'acierto' });
        },

        /**
         * Un instrumento de la tarima listo para el desfile: { hz, clave, capa, alto, izq, der, hijos, sonar, animar,
         * x, y, r (aro, en pantalla), d (posición en la fila) }. izq/der = bordes respecto al punto de apoyo, a escala 1.
         * Las maracas se juntan (los totumos casi se tocan) para que la fila quepa con los tres grandes.
         */
        piezaDesfile: function (hz) {
            var v = this.v, cont = hz.obj, alto = hz.alto, k = hz.clave, izq = -hz.ancho / 2, der = hz.ancho / 2, alta = false;
            var hijos = cont.list.slice();
            hijos.forEach(function (o) { o.x0 = o.x; });
            if (k === 'maracas') {
                var e = alto / 268;   // la maraca armada mide 268e (totumo de radio 78e + mango)
                hijos.forEach(function (o) { o.x0 = (o.x < 0 ? -1 : 1) * 82 * e; });
                izq = -162 * e; der = 162 * e;
            } else if (k === 'guacha') {
                var T = alto * 0.3, s = 1.15 * alto / 384;   // caña de grosor T y trinche a la derecha (escala 1,15u, u ≈ L/384)
                izq = -T / 2; der = -T * 0.3 + 180 * s;
            }
            var pz = { hz: hz, clave: k, capa: hz.capa, alto: alto, izq: izq, der: der, hijos: hijos, g: 0, x: 0, y: 0, r: 0, d: null };
            pz.animar = function () { pz.g = 1; };
            pz.sonar = function (vel) {
                if (k === 'tambor') Mus.tambor(vel, 0.8, false);
                else if (k === 'maracas') Mus.maraca(vel, v.semilla.f * (0.95 + Math.random() * 0.1));
                else if (k === 'guacha') Mus.guacha(vel);
                else { alta = !alta; Mus.clave(vel, alta); }
            };
            return pz;
        },

        /**
         * Fila del desfile sobre el banco, entre el medidor (o el bailarín de la izquierda) y el bailarín de la derecha
         * (o el presentador 3D, abajo a la derecha). Todos con el mismo alto: 0,34·h si caben (≥ 0,3·h en 4:3 y 16:9).
         * Para cada pieza: { x, y (punto de apoyo), esc, cx (centro visible), alto, ancho } en px.
         */
        filaDesfile: function () {
            var m = this.m(), w = m.w, h = m.h, u = m.u, md = m.medidor, piezas = this.fila.piezas, gap = 18 * u;
            var x0 = md.x + md.ancho / 2 + 22 * u, x1 = w - 175;
            var b3d = this.bailarines.filter(function (b) { return b.pj; })[0];
            if (b3d) { var mb = b3d.alto * 0.27 + 10 * u; x0 = Math.max(x0, BAILE_X[0] * w + mb); x1 = Math.min(x1, BAILE_X[1] * w - mb); }
            var prop = 0;
            piezas.forEach(function (pz) { prop += (pz.der - pz.izq) / pz.alto; });
            var H = Math.min(0.34 * h, (x1 - x0 - gap * (piezas.length - 1)) / prop);
            var x = (x0 + x1) / 2 - (H * prop + gap * (piezas.length - 1)) / 2;
            return piezas.map(function (pz) {
                var esc = H / pz.alto, W = (pz.der - pz.izq) * esc, r = { x: x - pz.izq * esc, y: m.mesaY, esc: esc, cx: x + W / 2, alto: H, ancho: W };
                x += W + gap;
                return r;
            });
        },

        /** Coloca la fila (al empezar y al redimensionar) y actualiza el aro de cada instrumento. */
        colocarFila: function () {
            var pos = this.filaDesfile(), u = this.m().u;
            this.fila.piezas.forEach(function (pz, i) {
                var d = pos[i]; pz.d = d;
                pz.x = d.cx; pz.y = d.y - d.alto / 2; pz.r = 0.46 * Math.max(d.ancho, d.alto) + 8 * u;
                if (pz.hz.obj.active) pz.hz.obj.setPosition(d.x, d.y).setScale(d.esc);
            });
        },

        /** Zeus y Zoe a los costados, sobre el piso del patio (sin tapar la fila ni el aro). Solo con pantalla ancha. */
        crearBailarines: function () {
            var scene = this, m = this.m();
            if (this.bailarines.length || !global.AsociaPj3D || m.w < 900) return;
            var alto = Math.min(m.h * 0.3, 220);
            [['nino', BAILE_X[0]], ['nina', BAILE_X[1]]].forEach(function (q, i) {
                var pj = global.AsociaPj3D.crear(q[0], { alto: alto, clip: 'Quieto', giro: i ? -0.3 : 0.3 });
                pj.visible(false);
                scene.bailarines.push({ pj: pj, x: q[1], y: BAILE_PIE, alto: alto });
            });
        },

        bailar: function (n) {
            this.bailarines.forEach(function (b) {
                if (!b.pj) return;
                b.pj.visible(n >= 1);
                b.pj.clip(n >= 2 ? 'Bailar' : 'Quieto');
            });
            if (n >= 2) this.presentador('Bailar', 2500);
        },

        /** Atajo de prueba (?prueba=desfile): los 3 instrumentos ya terminados en la tarima y el desfile. */
        pruebaDesfile: async function () {
            var scene = this, m = this.m(), u = m.u, v = this.v, cx = m.cx, piso = m.mesaY;
            var arma = {
                tambor: function () {
                    var esc = m.escTambor, tam = scene.add.container(cx, m.tamborY).setDepth(10);
                    var pintura = scene.add.graphics(), cuerdasG = scene.add.graphics(), franjas = franjasTambor(v), cuerdas = cuerdasTambor(CUERDA_Y1);
                    franjas.forEach(function (f) { f.k = 1; }); pintaFranjasTambor(pintura, franjas, [], esc);
                    cuerdas.forEach(function (c) { c.hecho = true; c.k = 1; }); dibujaCuerdasTambor(cuerdasG, cuerdas, esc, 0, CUERDA_Y1);
                    tam.add([scene.add.image(0, (Arte.TAMBOR.h / 2 - Arte.TAMBOR.bocaY) * esc, Arte.tambor(scene, v)).setScale(esc), pintura,
                        scene.add.image(0, 0, Arte.parche(scene, v.cuero)).setScale(esc * 0.97, esc * 0.9), cuerdasG]);
                    return scene.aLaTarima('tambor', 'tambor', [tam], { x: cx, y: tam.y + 442 * esc }, 488 * esc, 420 * esc);
                },
                maracas: function () {
                    var e = 1.3 * u, sep = Math.max(m.w * 0.12, 118 * e);
                    var tot = [-1, 1].map(function (lado) {
                        var c = scene.add.container(cx + lado * sep, piso - 194 * e).setDepth(10), giro = scene.add.container(0, 0);
                        giro.add([scene.add.image(0, -17 * e, Arte.totumo(scene, true)).setScale(e), scene.add.image(0, 119 * e, Arte.mango(scene, v)).setScale(e).setAngle(90)]);
                        c.add(giro);
                        return c;
                    });
                    return scene.aLaTarima('maracas', 'maraca', tot, { x: cx, y: piso }, 268 * e, 2 * sep + 160 * e);
                },
                guacha: function () {
                    var L = Math.round(m.h * 0.5), T = L * 0.3, top = piso - L - 4 * u, cy = top + L / 2, s = 1.15 * u;
                    var cana = scene.add.image(cx, cy, Arte.cana(scene)).setDisplaySize(L, T).setAngle(90).setDepth(10), rayas = scene.add.graphics().setDepth(11);
                    for (var i = 0; i < 14; i++) rayaTallada(rayas, cx, top + L * (0.14 + 0.72 * i / 13), T * 0.62, u);
                    var trinche = scene.add.image(cx - T * 0.3 + 85 * s, cy, Arte.trinche(scene)).setScale(s).setDepth(13);
                    return scene.aLaTarima('guacha', 'guacha', [cana, rayas, trinche], { x: cx, y: piso - 4 * u }, L, T + 120 * u);
                },
                claves: function () {
                    var L = Math.round(m.h * 0.46), e = L / 230, T = 34 * e, cy = piso - L / 2 - 4 * u, gap = T / 2 + 16 * u;
                    var palos = [-1, 1].map(function (lado) { return scene.add.image(cx + lado * gap, cy, Arte.clave(scene, v)).setScale(e).setAngle(-90 + lado * 4).setDepth(10); });
                    return scene.aLaTarima('claves', 'clave', palos, { x: cx, y: piso - 4 * u }, L, 2 * gap + 2 * T);
                }
            };
            await Promise.all(v.orden.map(function (k) { return arma[k](); }));
            await U.esperar(this, 400);
            await this.desfile();
        },

        /* ── Toca con la banda ───────────────────────────────────── */

        /**
         * El instrumento terminado toca con la cumbia: un aro de luz se cierra sobre él y llega justo en el pulso.
         * inst = { x, y, r, gesto: 'golpe'|'sacudir'|'raspar'|'chocar', sonar(vel), animar(), capa }.
         * Opcionales: inst.aros [{x,y,r}] (un aro por pieza; cualquiera cuenta), inst.seguir(p|null) (el instrumento acompaña al dedo; null al soltar) e inst.pistaArrastre {dx,dy}.
         * opc = { cada } (corcheas entre pulsos al empezar; por defecto 8). Se resuelve con el medidor lleno (8 aciertos).
         * Varios objetivos (desfile): inst.activo() da el instrumento con el aro ({x,y,r,sonar,animar}) y inst.todos la lista;
         * tocar otro que no tiene el aro lo hace sonar sin contar. Opciones extra: opc.meta (aciertos; 8),
         * opc.modo ('banda'), opc.proximo (pulsos irregulares, ver crearCompas) y opc.alAcierto(n, p) (sustituye
         * la regla «una luz cada 3 aciertos»). Sin estos campos el contrato es el de siempre.
         */
        tocarConBanda: function (inst, opc) {
            var scene = this, m = this.m(), u = m.u, v = this.v;
            opc = opc || {};
            this.modo = opc.modo || 'banda';
            Mus.fMaraca = v.semilla.f;
            Mus.capas.bajo = true;            // el bajo marca el pulso aunque la banda aún esté vacía
            if (!Mus.timer) Mus.empezar(v.ritmo);
            var reloj = Mus.ctx ? {
                ahora: function () { return Mus.ctx.currentTime; },
                siguiente: function (cada) { return Mus.pulsoSiguiente(cada); },
                periodo: function (cada) { return 60 / (Mus.ritmo || v.ritmo).bpm / 2 * cada; },
                activo: function () { return Mus.ctx.state === 'running' && !!Mus.timer && !!Mus.ritmo; }
            } : null;
            var compas = crearCompas(reloj, { cada: opc.cada || CADA_INICIO, proximo: opc.proximo });
            if (reloj) compas.alDia(Mus.ctx.currentTime);
            var b = this.banda = { inst: inst, compas: compas, listo: false };
            this.medidor = 0; this.medMeta = opc.meta || 8;
            var meta = this.medMeta;
            function act() { return inst.activo ? inst.activo() : inst; }
            var arrastre = inst.gesto === 'sacudir' || inst.gesto === 'raspar', paso = 40 * u;
            return new Promise(function (resolver) {
                var arr = null;
                var pista = scene.pista(6000, function (cancelado) {
                    var ia = act(), a0 = ia.aros ? ia.aros[0] : ia, o = { punto: { x: a0.x, y: a0.y }, holdMs: arrastre ? 200 : 500, cancelado: cancelado };
                    var pa = inst.pistaArrastre || { dx: 70 * u, dy: 0 };
                    if (arrastre) o.arrastre = { dx: pa.dx, dy: pa.dy, durMs: 700 };
                    return scene.ctx.mano(o);
                });
                pista.reiniciar(2500);
                function toca(q, p) { return (q.aros || [q]).some(function (a) { return Phaser.Math.Distance.Between(p.x, p.y, a.x, a.y) <= a.r; }); }
                function dentro(p) { return toca(act(), p); }
                // Golpe que no cuenta (fuera de compás, otro instrumento o un toque sin sacudir): suena y reacciona igual,
                // y los banderines saltan más suave.
                function suave(ia) { ia.sonar(0.6); if (ia.animar) ia.animar(); scene.salto = Math.max(scene.salto, 0.5); }
                function golpe(p) {
                    if (b.listo) return;
                    var ia = act();   // el instrumento tocado (antes de que el aro salte al siguiente)
                    var res = compas.toque();
                    if (res === 'fuera') { suave(ia); return; }
                    scene.medidor += 1; scene.aciertos += 1;
                    ia.sonar(1); if (ia.animar) ia.animar();
                    scene.notas(p.x, p.y - 20 * u, 5); scene.brillo(ia.x, ia.y, ia.r * 1.2);
                    scene.flash.setAlpha(0.22); scene.tweens.add({ targets: scene.flash, alpha: 0, duration: 260 });
                    scene.salto = 1;
                    if (opc.alAcierto) opc.alAcierto(scene.medidor, p);
                    else if (scene.aciertos % 3 === 0) { scene.luces = Math.min(12, scene.luces + 1); scene.capas.encender(scene.luces); }
                    if (scene.medidor >= meta) fin();
                }
                function abajo(p) {
                    if (b.listo) return;
                    if (!dentro(p)) {
                        // Desfile: otro instrumento suena igual, pero no cuenta (nunca castiga).
                        var otro = (inst.todos || []).filter(function (q) { return toca(q, p); })[0];
                        if (otro) { suave(otro); return; }
                        scene.toqueLibre(p); return;
                    }
                    pista.reiniciar(); scene.ctx.quitarMano();
                    if (inst.seguir) inst.seguir(p);
                    if (arrastre) arr = { x: p.x, y: p.y, d: 0, hasta: 0, total: 0, golpes: 0 };
                    else golpe(p);
                }
                // Sacudir/raspar: tras contar un golpe, el resto del trazo no cuenta hasta levantar el dedo o pasar 0,25 s.
                function mueve(p) {
                    if (!arr) return;
                    if (inst.seguir) inst.seguir(p);
                    var ahora = Date.now();
                    if (!dentro(p) || ahora < arr.hasta) { arr.x = p.x; arr.y = p.y; arr.d = 0; return; }
                    var dd = Phaser.Math.Distance.Between(p.x, p.y, arr.x, arr.y);
                    arr.d += dd; arr.total += dd; arr.x = p.x; arr.y = p.y;
                    if (arr.d >= paso) { arr.d = 0; arr.hasta = ahora + 250; arr.golpes += 1; pista.reiniciar(); golpe(p); }
                }
                function arriba() {
                    // Sacudir/raspar con un toque sin arrastrar: suena y reacciona, sin sumar acierto.
                    if (arr && !b.listo && arr.golpes === 0 && arr.total < paso) suave(act());
                    arr = null; if (inst.seguir) inst.seguir(null);
                }
                function fin() {
                    b.listo = true;
                    scene.input.off('pointerdown', abajo); scene.input.off('pointermove', mueve); scene.input.off('pointerup', arriba); scene.input.off('pointerupoutside', arriba);
                    pista.parar(); scene.ctx.quitarMano();
                    if (inst.capa && scene.viva) Mus.capas[inst.capa] = true;     // el instrumento pasa a la banda
                    U.sfx('recompensa');
                    // setTimeout y no un temporizador de Phaser: así se resuelve aunque el panel esté oculto.
                    global.setTimeout(function () { if (scene.banda === b) scene.banda = null; resolver(); }, 600);
                }
                scene.input.on('pointerdown', abajo); scene.input.on('pointermove', mueve); scene.input.on('pointerup', arriba); scene.input.on('pointerupoutside', arriba);
            });
        },

        /** Atajo de prueba (?prueba=banda): un tambor ya construido sobre el banco y el tramo de la banda. */
        pruebaBanda: async function () {
            var scene = this, m = this.m(), u = m.u, esc = m.escTambor, v = this.v;
            var tam = this.add.container(m.cx, m.tamborY).setDepth(10);
            tam.add(this.add.image(0, (Arte.TAMBOR.h / 2 - Arte.TAMBOR.bocaY) * esc, Arte.tambor(this, v)).setScale(esc));
            var parche = this.add.image(0, 0, Arte.parche(this, v.cuero)).setScale(esc * 0.97, esc * 0.9);
            tam.add(parche);
            await this.tocarConBanda({
                x: tam.x, y: tam.y + 30 * esc, r: 150 * u, gesto: 'golpe', capa: 'tambor',
                sonar: function (vel) { Mus.tambor(vel, 0.8, false); },
                animar: function () { scene.tweens.killTweensOf(parche); parche.setScale(esc * 0.97, esc * 0.9); scene.tweens.add({ targets: parche, scaleY: esc * 0.8, duration: 60, yoyo: true }); }
            });
            this.tweens.add({ targets: tam, alpha: 0, duration: 400, onComplete: function () { tam.destroy(); } });
            await U.esperar(this, 450);
        },

        /* ── Álbum de descubrimientos ─────────────────────────────── */

        medalla: function (clave) {
            var c = this.add.container(0, 0).setDepth(50), g = this.add.graphics();
            g.fillStyle(0x000000, 0.28); g.fillCircle(2, 4, 28); g.fillStyle(0xffd43b, 1); g.fillCircle(0, 0, 28); g.fillStyle(0xfff3b0, 1); g.fillCircle(0, 0, 23);
            g.lineStyle(3, 0xf08c00, 1); g.strokeCircle(0, 0, 28);
            c.add(g);
            c.add(this.add.image(0, 0, A().textura(this, clave, 128)).setDisplaySize(34, 34));
            return c;
        },

        descubrir: function (i, clave, x, y) {
            var scene = this, slot = this.slots[i], med = this.medalla(clave);
            med.setPosition(x, y).setScale(0); U.sfx('recompensa');
            U.estallido(this, x, y, { n: 14, dist: 110, tex: 'estrella', depth: 49, sinTinte: true, ms: 900, tam: 28 });
            this.medallas[i] = med;
            return U.tween(this, { targets: med, scale: 2.4, duration: 500, ease: 'Back.easeOut' })
                .then(function () { return U.esperar(scene, 700); })
                .then(function () { return U.tween(scene, { targets: med, x: slot.x, y: slot.y, scale: 1, duration: 700, ease: 'Sine.easeInOut' }); })
                .then(function () { med.setDepth(35); slot.lleno = true; U.sfx('ding'); });
        },

        descubrirFinal: function () { return this.descubrir(3, 'nota', this.m().w * 0.5, this.m().h * 0.3); },

        albumFinal: async function () {
            var scene = this, m = this.m(), v = this.v, nombres = [];
            var N = { tambor: 'El tambor', maracas: 'Las maracas', guacha: 'La guacharaca', claves: 'Las claves' };
            v.orden.forEach(function (k) { nombres.push(N[k]); }); nombres.push('La cumbia');
            // Panel entre la barra de estrellas y la fila del desfile (sin tapar instrumentos ni bailarines de los lados).
            var tEst = Math.max(28, Math.min(38, Math.round(m.h * 0.05))), y0 = 23 + tEst + 10;
            var techo = this.fila && this.fila.lista ? Math.min.apply(null, this.fila.piezas.map(function (pz) { return pz.d.y - pz.d.alto * 1.05; })) : m.h * 0.62;
            var ph = Math.min(300, Math.max(160, techo - 10 * m.u - y0)), pw = Math.min(m.w * 0.64, 780), cx = m.w * 0.5, cy = y0 + ph / 2;
            var escMed = Math.min(2.3, ph * 0.2 / 28);   // medalla de radio 28
            var panel = this.add.graphics().setDepth(45).setAlpha(0);
            panel.fillStyle(0x3a2412, 0.82); panel.fillRoundedRect(cx - pw / 2, cy - ph / 2, pw, ph, 26); panel.lineStyle(5, 0xffd43b, 1); panel.strokeRoundedRect(cx - pw / 2, cy - ph / 2, pw, ph, 26);
            var estilo = { fontFamily: 'Fredoka, Arial, sans-serif', fontSize: Math.round(Math.max(16, m.h * 0.028)) + 'px', color: '#ffffff', fontStyle: 'bold', stroke: '#3a2412', strokeThickness: 5 };
            var titulo = this.add.text(cx, y0 + ph * 0.14, '¡Mis instrumentos!', Object.assign({}, estilo, { fontSize: Math.round(Math.max(22, m.h * 0.045)) + 'px', color: '#ffe066' })).setOrigin(0.5).setDepth(51).setAlpha(0);
            this.tweens.add({ targets: [panel, titulo], alpha: 1, duration: 500 });
            this.slots.forEach(function (sl) { scene.tweens.add({ targets: sl, alpha: 0, duration: 400 }); });
            var paso = pw / 4;
            for (var i = 0; i < 4; i++) {
                var med = this.medallas[i]; if (!med) continue;
                var tx = cx - pw / 2 + paso * (i + 0.5), ty = y0 + ph * 0.52;
                med.setDepth(52); this.tweens.add({ targets: med, x: tx, y: ty, scale: escMed, duration: 700, delay: 300 + i * 200, ease: 'Back.easeOut' });
                var t = this.add.text(tx, y0 + ph * 0.86, nombres[i], estilo).setOrigin(0.5).setDepth(51).setAlpha(0);
                this.tweens.add({ targets: t, alpha: 1, duration: 400, delay: 700 + i * 200 });
            }
            U.sfx('celebracion');
            await this.ctx.decir({ voz: 'zoe', texto: '¡Mira tu álbum! Construiste un tambor, unas maracas, y un instrumento para raspar o chocar. ¡Hiciste una cumbia!' });
            await U.esperar(this, 600);
        },

        /* ── API ───────────────────────────────────────────────── */

        demo: async function () {
            var scene = this, m = this.m(), ctx = this.ctx, t = ctx.textos || {}, u = m.u;
            this.modo = 'demo';
            var esc = m.escTambor, v = this.v;
            var tam = this.add.container(m.cx, m.tamborY).setDepth(10).setAlpha(0);
            tam.add([this.add.image(0, (Arte.TAMBOR.h / 2 - Arte.TAMBOR.bocaY) * esc, Arte.tambor(this, v)).setScale(esc)]);
            var parche = this.add.image(0, 0, Arte.parche(this, v.cuero)).setScale(esc * 0.95).setAlpha(0); tam.add(parche);
            var cuero = this.add.image(m.lado.x, m.lado.y, Arte.parche(this, v.cuero)).setScale(m.lado.esc).setDepth(12);
            var limpiar = function () { ctx.quitarMano(); [tam, cuero].forEach(function (o) { if (!o.active) return; scene.tweens.add({ targets: o, alpha: 0, duration: 300, onComplete: function () { o.destroy(); } }); }); scene.modo = ''; };
            // Demo corta (el primer toque del niño debe llegar en menos de 8 s): poner el cuero y golpear una vez.
            this.tweens.add({ targets: tam, alpha: 1, duration: 300 });
            this.decirSuelto({ voz: 'zoe', texto: t.demostracion || '¡Mira! Pongo el cuero y lo golpeo.' });
            await U.esperar(this, 350);
            if (!ctx.vivo() || !ctx.enDemo()) return limpiar();
            await ctx.mano({ punto: { x: cuero.x, y: cuero.y }, holdMs: 300, arrastre: { dx: tam.x - cuero.x, dy: tam.y - cuero.y, durMs: 1000, soltarEnDestino: true }, onDuranteArrastre: function () { scene.tweens.add({ targets: cuero, x: tam.x, y: tam.y, duration: 1000, ease: 'Sine.easeInOut' }); } });
            cuero.destroy(); parche.setAlpha(1); U.sfx('pop'); Mus.tambor(0.6, 0.3, false);
            if (!ctx.vivo() || !ctx.enDemo()) return limpiar();
            await ctx.mano({ punto: { x: tam.x, y: tam.y }, holdMs: 400, onPresionar: function () { Mus.tambor(1, 0.8, false); scene.tweens.add({ targets: parche, scaleY: esc * 0.8, duration: 60, yoyo: true }); scene.notas(tam.x, tam.y, 4); } });
            if (ctx.vivo() && ctx.enDemo()) await ctx.decir({ voz: 'zoe', texto: t.demostracionFin || '¡Ahora te toca a ti!' }, { minMs: 900 });
            limpiar();
            await U.esperar(this, 350);
        },

        jugar: async function () {
            var scene = this, m = this.m(), v = this.v;
            var pasos = {
                tambor: { f: 'construirTambor', icono: 'tambor', frase: { voz: 'zeus', texto: '¡Descubriste el tambor! Se golpea y hace música.' } },
                maracas: { f: 'construirMaracas', icono: 'maraca', frase: { voz: 'zoe', texto: '¡Descubriste las maracas! Se sacuden y hacen música.' } },
                guacha: { f: 'construirGuacha', icono: 'baqueta', frase: { voz: 'zeus', texto: '¡Descubriste la guacharaca! Se raspa y hace música.' } },
                claves: { f: 'construirClaves', icono: 'baqueta', frase: { voz: 'zoe', texto: '¡Descubriste las claves! Se chocan y hacen música.' } }
            };
            // Desde el nivel 1 la cumbia no se apaga: el bajo marca el pulso y cada instrumento terminado se suma.
            Mus.fMaraca = v.semilla.f; Mus.capas.bajo = true;
            if (!Mus.timer) Mus.empezar(v.ritmo);
            if (this.Q && this.Q.prueba === 'banda') { await this.pruebaBanda(); if (!this.ctx.vivo()) return; }
            if (this.Q && this.Q.prueba === 'desfile') {
                await this.pruebaDesfile();
                if (!this.ctx.vivo()) return;
                if (this.ganarNivel) await this.ganarNivel(3);
                return;
            }
            // Bienvenida de una frase, sin esperarla: el primer objetivo aparece enseguida.
            this.decirSuelto((this.reto && this.reto.presentacion) || { voz: 'zeus', texto: '¡A construir instrumentos!' });
            for (var i = 0; i < 3; i++) {
                var p = pasos[v.orden[i]];
                this.modo = v.orden[i];
                await this[p.f]();
                if (!this.ctx.vivo()) return;
                this.descubrir(i, p.icono, m.w * 0.5, m.h * 0.3);
                await this.ctx.decir(p.frase, { estado: 'acierto' });
                if (this.ganarNivel) await this.ganarNivel(i);
            }
            // Nivel 4: el desfile con los tres instrumentos.
            await this.desfile();
            if (!this.ctx.vivo()) return;
            if (this.ganarNivel) await this.ganarNivel(3);
        },

        /** Cierre: la cumbia sigue sonando con los instrumentos en el banco, fuegos artificiales y el álbum. */
        fiestaFinal: async function () {
            var scene = this, m = this.m();
            this.modo = 'final';
            if (this.extras) this.extras.fin = true;
            this.bailar(3);
            Mus.capas = { bajo: true, tambor: true, maraca: true, guacha: this.v.tercero === 'guacha', clave: this.v.tercero === 'claves' };
            if (!Mus.timer) Mus.empezar(this.v.ritmo);
            this.ctx.decir({ voz: 'zoe', texto: '¡Excelente! Usaste tus oídos para explorar y descubrir la música.' });
            var cols = [[0xff6b6b, 0xffd43b], [0x4dabf7, 0xffffff], [0x69db7c, 0xffd43b], [0xcc5de8, 0xff8787]];
            for (var i = 0; i < 4; i++) {
                (function (i) {
                    var x = m.w * (0.15 + Math.random() * 0.6), y = m.h * (0.16 + Math.random() * 0.22);
                    var cohete = scene.add.circle(x, m.h * 0.6, 5, 0xffffff).setDepth(40);
                    scene.tweens.add({ targets: cohete, y: y, duration: 600, ease: 'Quad.easeOut', onComplete: function () { cohete.destroy(); U.sfx('explota'); U.estallido(scene, x, y, { n: 24, dist: m.h * 0.18, tex: 'chispa', depth: 40, colores: cols[i], ms: 1200, tam: 30, gravedad: 40 }); } });
                })(i);
                await U.esperar(this, 500);
            }
            U.confeti(this, 100);
            await this.albumFinal();
            var tt = L().titulo(this, '¡Músico de la tierra!', { y: m.h - 46, x: (m.w - 140) / 2, ancho: m.w - 190 });
            await U.esperar(this, 4200);
            void tt;
            Mus.parar();
            this.bailarines.forEach(function (b) { if (b.pj) b.pj.visible(false); });
        },

        estado: function () {
            var obj = null;
            try { obj = this.objetivoFn ? this.objetivoFn() : null; } catch (e) { obj = null; }
            return { modo: this.modo, paso: this.paso || '', objetivo: obj, entrada: this.diagEntrada, tercero: this.v.tercero, orden: this.v.orden, hora: this.v.hora, aciertos: this.aciertos, medidor: this.medidor, capas: Mus.capas };
        }
    };

    global.PedniaTaller = B.crearMotor({ id: 'taller', fondo: '#f6c58f', extras: true, escena: escena });
})(typeof window !== 'undefined' ? window : this);
