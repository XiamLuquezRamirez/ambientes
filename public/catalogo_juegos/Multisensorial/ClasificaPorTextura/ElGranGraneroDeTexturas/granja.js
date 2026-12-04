/**
 * EscenaGranja — las granjas abiertas de «¡El Gran Granero De Texturas!» (Phaser 4, mundo de 3000 × 1900).
 *
 *   Un MUNDO por nivel (config.retos[].mundo), siempre con el granero rojo al centro y la Cesta Nube en su puerta:
 *     pradera — estanque con patos, corral de ovejas, maizal, girasoles, molino y manzanos.
 *     rio     — un río cruza la granja: solo se pasa por los dos puentes; calabazas, naranjos, patos y peces.
 *     nieve   — todo nevado: estanque HELADO donde la carretilla resbala, pinos, muñecos de nieve, huellas y copos.
 *   Los objetos caen en paracaídas en puntos al azar (la cámara muestra cada caída). El niño AGARRA la carretilla con
 *   el dedo y la arrastra: al pasar sobre un objeto se sube solo; llevarlo a la puerta del granero lo entrega (lo suave
 *   salta a la Cesta Nube; lo que raspa hace traquetear la carretilla y cae en la caja). Tocar la carretilla cargada
 *   baja el objeto. Arrastrar hacia el borde de la pantalla desplaza la granja.
 *   MINIMAPA abajo a la izquierda (dentro de lo visible) y FLECHA que apunta al objeto más cercano o, con carga, al
 *   granero, rodeando lo que estorba (y por un puente si hay que cruzar el río). No dice cuál es el correcto.
 *
 * Todo lo fijo se dibuja una vez con Canvas 2D (Phaser 4 re-tesela los Graphics en cada cuadro); lo vivo son imágenes.
 * Las decisiones son de ReglasCestas sobre el estado del reto de EscenaCestas; los eventos salen por el mismo canal.
 */
(function (global) {
    "use strict";

    var Phaser = global.Phaser;
    if (!Phaser) return;
    var MW = 3000, MH = 1900, W = 1280, H = 720;
    var FUENTE = "Fredoka, 'Arial Rounded MT Bold', Arial, sans-serif";

    // ------------------------------------------------------------------ lo que no cambia entre granjas

    var GRANERO = { x: 1500, base: 800, ancho: 640, alto: 620 };
    var CESTA = { x: 1500, base: 792, s: 0.5 };                 // la Cesta Nube asomada a la puerta
    var ENTREGA = { x: 1500, y: 905, r: 175 };                  // se entrega al entrar en este círculo con carga
    var INICIO = { x: 1360, y: 1030 };
    var CAJA = { x: 1800, y: 830 };                             // caja de lo que raspa
    var SILO = { x: 1890, y: 700 };
    var PLAZA = { x: 1500, y: 905, rx: 340, ry: 136 };
    var RAD = 42;                                               // radio de la carretilla
    var MAPA = { x: 24, y: 500, w: 250, h: 158 };               // minimapa (pantalla); se recoloca según lo visible
    var VEL = 420;

    // ------------------------------------------------------------------ las granjas

    var MUNDOS = {
        pradera: {
            nombre: "pradera",
            pasto: ["#9ad873", "#7cc35a"], manchas: ["rgba(255,255,220,0.10)", "rgba(40,110,30,0.09)"], briznas: ["#5fa83f", "#6fbb4a"],
            camino: ["#c99a62", "#e2bf8a"], piedritas: ["#b68250", "#f1d6a8"], seto: ["#51a83a", "#5cb544", "#469a33"], suelaCorral: "#b5d98a",
            flores: 320, arbol: "manzano", campo: "maiz", nubes: 0x2b5a1a,
            estanque: { x: 620, y: 1450, rx: 300, ry: 170 },
            corral: { x0: 230, x1: 820, y0: 300, y1: 740 },
            zonaCampo: { x0: 2160, x1: 2830, y0: 230, y1: 720 },
            zonaFlores: { x0: 1960, x1: 2440, y0: 1540, y1: 1790 },
            huerto: { x0: 960, x1: 1200, y0: 600, y1: 790 },
            molino: { x: 2660, y: 1470 },
            arboles: [[1010, 420], [1060, 1100], [1190, 1720], [2050, 1190], [2480, 990], [2900, 380], [150, 1030],
                [2880, 1180], [1740, 1570], [420, 1800], [700, 980], [2100, 300], [130, 200], [2900, 1820], [1950, 1000]],
            gallinas: [[1150, 1000], [1250, 1120], [1820, 1060], [1700, 1180], [900, 860], [2100, 1050]],
            caminos: [
                [[1500, 940], [1460, 1400], [1520, 1900]],
                [[1420, 980], [1100, 1250], [790, 1250]],
                [[1600, 980], [2150, 1080], [2580, 1430]],
                [[1300, 920], [900, 930], [560, 750]],
                [[1700, 920], [2150, 900], [2320, 730]],
                [[2130, 1140], [2230, 1340], [2200, 1530]],
                [[1460, 1500], [1100, 1620], [800, 1580]]
            ]
        },
        rio: {
            nombre: "rio",
            pasto: ["#93d97c", "#6fc06a"], manchas: ["rgba(255,255,220,0.10)", "rgba(30,100,50,0.10)"], briznas: ["#4f9f3a", "#66b84a"],
            camino: ["#c99a62", "#e2bf8a"], piedritas: ["#b68250", "#f1d6a8"], seto: ["#4a9e3c", "#58b046", "#3f8f33"], suelaCorral: "#b9dd8f",
            flores: 420, arbol: "naranjo", campo: "calabaza", nubes: 0x1d4f2a,
            rio: { y: 1300, amp: 90, k: 1 / 480, fase: 0.6, ancho: 180, puentes: [800, 2260] },
            corral: { x0: 2260, x1: 2820, y0: 260, y1: 700 },
            zonaCampo: { x0: 260, x1: 860, y0: 300, y1: 720 },
            zonaFlores: { x0: 1480, x1: 2020, y0: 1580, y1: 1800 },
            huerto: { x0: 960, x1: 1200, y0: 600, y1: 790 },
            molino: { x: 520, y: 1720 },
            arboles: [[1010, 420], [2100, 300], [130, 200], [2900, 960], [700, 960], [1950, 980], [2600, 950], [150, 960],
                [1150, 1720], [2500, 1700], [2880, 1580], [300, 1840], [1300, 1840], [2100, 1840]],
            gallinas: [[1150, 1000], [1250, 1060], [1820, 1040], [900, 860], [2100, 1000], [1600, 1660]],
            caminos: null                                   // se arman con la forma del río
        },
        nieve: {
            nombre: "nieve",
            pasto: ["#f8fbff", "#e2edf9"], manchas: ["rgba(255,255,255,0.55)", "rgba(150,180,220,0.13)"], briznas: null,
            camino: ["#b9c8dc", "#d5e0ee"], piedritas: ["#c3d0e2", "#ffffff"], seto: ["#e9f1fb", "#d7e5f5", "#ffffff"], suelaCorral: "#eef3fa",
            flores: 0, arbol: "pino", campo: null, nubes: 0x5b6f8f, nevado: true,
            estanque: { x: 2350, y: 1420, rx: 330, ry: 190, hielo: true },
            corral: { x0: 260, x1: 820, y0: 1180, y1: 1620 },
            zonaCampo: null, zonaFlores: null, huerto: null,
            molino: { x: 2660, y: 640 },
            munecos: [[760, 620], [1850, 1180], [1150, 1560], [2850, 1080]],
            arboles: [[1010, 420], [2100, 330], [130, 220], [2900, 300], [600, 960], [2450, 960], [150, 1000], [1300, 1800],
                [2000, 1800], [2900, 1780], [950, 1300], [1700, 1520], [400, 1850], [2250, 300]],
            gallinas: [[1150, 1000], [1820, 1060], [900, 860]],
            caminos: [
                [[1500, 940], [1460, 1400], [1520, 1900]],
                [[1350, 960], [900, 1020], [560, 1180]],
                [[1600, 980], [1950, 1100], [2120, 1260]],
                [[1700, 920], [2300, 850], [2600, 680]],
                [[1300, 920], [900, 700], [300, 600]],
                [[1460, 1480], [1100, 1700], [700, 1700]]
            ]
        }
    };

    // capa activa (usarMundo la arma con la granja del nivel)
    var MU = null, ESTANQUE = null, RIO = null, CORRAL = null, CAMPO = null, FLORES = null, HUERTO = null, MOLINO = null;
    var ARBOLES = [], MUNECOS = [], CAMINOS = [], CIRC = [], RECT = [], BLOQUES = [];

    function rioY(x) { return RIO ? RIO.y + RIO.amp * Math.sin(x * RIO.k + RIO.fase) : 0; }
    function semiRio() { return RIO ? RIO.ancho / 2 : 0; }

    function usarMundo(id) {
        MU = MUNDOS[id] || MUNDOS.pradera;
        ESTANQUE = MU.estanque || null; RIO = MU.rio || null; CORRAL = MU.corral; CAMPO = MU.zonaCampo; FLORES = MU.zonaFlores;
        HUERTO = MU.huerto; MOLINO = MU.molino || null; ARBOLES = MU.arboles; MUNECOS = MU.munecos || [];
        if (RIO) {
            // caminos del río: de la explanada a cada puente, y del otro lado a los lugares de la orilla sur
            var p0 = RIO.puentes[0], p1 = RIO.puentes[1], hw = semiRio() + 40;
            var n0 = rioY(p0) - hw, s0 = rioY(p0) + hw, n1 = rioY(p1) - hw, s1 = rioY(p1) + hw;
            CAMINOS = [
                [[1420, 980], [1000, 1050], [p0, n0]], [[p0, n0], [p0, rioY(p0)], [p0, s0]],
                [[1600, 980], [2050, 1000], [p1, n1]], [[p1, n1], [p1, rioY(p1)], [p1, s1]],
                [[p0, s0], [1500, 1560], [p1, s1]],
                [[p0, s0], [680, 1600], [MOLINO.x + 40, MOLINO.y - 30]],
                [[p1, s1], [2150, 1520], [1900, 1600]],
                [[1700, 920], [2150, 860], [2450, CORRAL.y1 + 5]],
                [[1300, 920], [950, 820], [700, CAMPO.y1 + 5]]
            ];
        } else CAMINOS = MU.caminos;
        CIRC = [{ x: SILO.x, y: SILO.y - 20, r: 95 }];
        if (MOLINO) CIRC.push({ x: MOLINO.x, y: MOLINO.y - 20, r: 80 });
        ARBOLES.forEach(function (a) { CIRC.push({ x: a[0], y: a[1] - 10, r: 34 }); });
        MUNECOS.forEach(function (m) { CIRC.push({ x: m[0], y: m[1] - 10, r: 44 }); });
        RECT = [
            { x0: GRANERO.x - 260, x1: GRANERO.x + 260, y0: 330, y1: GRANERO.base },
            { x0: CORRAL.x0, x1: CORRAL.x1, y0: CORRAL.y0, y1: CORRAL.y1 },
            { x0: CAJA.x - 58, x1: CAJA.x + 58, y0: CAJA.y - 50, y1: CAJA.y + 6 }
        ];
        // bloques grandes para buscar el rodeo
        BLOQUES = [
            { x0: GRANERO.x - 260, x1: SILO.x + 95, y0: 330, y1: CAJA.y + 6 },
            { x0: CORRAL.x0, x1: CORRAL.x1, y0: CORRAL.y0, y1: CORRAL.y1 }
        ];
        if (ESTANQUE && !ESTANQUE.hielo) BLOQUES.push({ x0: ESTANQUE.x - ESTANQUE.rx, x1: ESTANQUE.x + ESTANQUE.rx, y0: ESTANQUE.y - ESTANQUE.ry, y1: ESTANQUE.y + ESTANQUE.ry });
        if (MOLINO) BLOQUES.push({ x0: MOLINO.x - 80, x1: MOLINO.x + 80, y0: MOLINO.y - 100, y1: MOLINO.y + 60 });
    }
    usarMundo("pradera");

    /** ¿El segmento cruza el rectángulo agrandado m? (Liang–Barsky) */
    function cruza(x0, y0, x1, y1, r, m) {
        var dx = x1 - x0, dy = y1 - y0, t0 = 0, t1 = 1;
        var ps = [-dx, dx, -dy, dy], qs = [x0 - (r.x0 - m), (r.x1 + m) - x0, y0 - (r.y0 - m), (r.y1 + m) - y0];
        for (var i = 0; i < 4; i++) {
            if (ps[i] === 0) { if (qs[i] < 0) return false; continue; }
            var t = qs[i] / ps[i];
            if (ps[i] < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; }
        }
        return t1 - t0 > 0.0001;
    }

    function ladoRio(x, y) { return y >= rioY(x) ? 1 : -1; }
    function puenteEn(x) { if (!RIO) return null; for (var i = 0; i < RIO.puentes.length; i++) if (Math.abs(x - RIO.puentes[i]) < 70) return RIO.puentes[i]; return null; }

    /** Para cruzar el río: la entrada del puente más corto (o, ya en el puente, la salida del otro lado). */
    function viaRio(x, y, mx, my) {
        if (!RIO) return null;
        var hw = semiRio(), dentro = Math.abs(y - rioY(x)) < hw + RAD + 6, lb = ladoRio(mx, my);
        var pb = puenteEn(x);
        if (dentro && pb != null) return { x: pb, y: rioY(pb) + lb * (hw + RAD + 70) };
        var la = ladoRio(x, y);
        if (la === lb) return null;
        var mejor = null, md = 1e9;
        RIO.puentes.forEach(function (b) { var d = Math.abs(x - b) + Math.abs(mx - b); if (d < md) { md = d; mejor = b; } });
        var ent = { x: mejor, y: rioY(mejor) + la * (hw + RAD + 50) };
        if (dist(x, y, ent.x, ent.y) < 40) return { x: mejor, y: rioY(mejor) - la * (hw + RAD + 70) };
        return ent;
    }

    /** Punto al que conviene ir para llegar a (mx, my): por un puente si hay río, y por la esquina del bloque que estorba. */
    function rodear(x, y, mx, my) {
        var vr = viaRio(x, y, mx, my);
        if (vr) { mx = vr.x; my = vr.y; }
        var mejor = null, md = 1e9;
        BLOQUES.forEach(function (b) {
            if (!cruza(x, y, mx, my, b, RAD - 4)) return;
            var m = RAD + 50;
            [[b.x0 - m, b.y0 - m], [b.x1 + m, b.y0 - m], [b.x0 - m, b.y1 + m], [b.x1 + m, b.y1 + m]].forEach(function (c) {
                if (dist(x, y, c[0], c[1]) < 30) return;
                var libre = !cruza(x, y, c[0], c[1], b, RAD - 4);
                var d = dist(x, y, c[0], c[1]) + dist(c[0], c[1], mx, my) + (libre ? 0 : 5000);
                if (d < md) { md = d; mejor = { x: c[0], y: c[1] }; }
            });
        });
        return mejor || { x: mx, y: my };
    }

    var int = null;                                             // interior de EscenaCestas (S, R, emitir, sonar…)
    var granja = null, listoR = null;

    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    function lerp(a, b, t) { return a + (b - a) * t; }
    function dist(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function azar(a, b) { return a + Math.random() * (b - a); }
    function barajar(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    function colorNum(hex) { var n = parseInt(String(hex || "#ffffff").replace("#", ""), 16); return isFinite(n) ? n : 0xffffff; }
    function sonar(n, a) { if (int) int.sonar(n, a); }
    function emitir(n, d) { if (int) int.emitir(n, d); }
    function kz(key) { var c = int && int.G.lienzo(key); return c && c.__escala ? c.__escala : 1; }
    function enHielo(x, y) {
        if (!ESTANQUE || !ESTANQUE.hielo) return false;
        var ex = (x - ESTANQUE.x) / ESTANQUE.rx, ey = (y - ESTANQUE.y) / ESTANQUE.ry;
        return ex * ex + ey * ey < 1;
    }

    // ------------------------------------------------------------------ dibujos fijos (Canvas 2D)

    function lienzo(w, h, fn) {
        var c = document.createElement("canvas");
        c.width = Math.ceil(w); c.height = Math.ceil(h);
        var x = c.getContext("2d");
        x.lineJoin = "round"; x.lineCap = "round";
        fn(x, w, h);
        return c;
    }
    function rrect(x, x0, y0, w, h, r) {
        x.beginPath();
        x.moveTo(x0 + r, y0); x.lineTo(x0 + w - r, y0); x.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r);
        x.lineTo(x0 + w, y0 + h - r); x.quadraticCurveTo(x0 + w, y0 + h, x0 + w - r, y0 + h);
        x.lineTo(x0 + r, y0 + h); x.quadraticCurveTo(x0, y0 + h, x0, y0 + h - r);
        x.lineTo(x0, y0 + r); x.quadraticCurveTo(x0, y0, x0 + r, y0); x.closePath();
    }
    function circ(x, cx, cy, r, color) { x.fillStyle = color; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill(); }
    function elip(x, cx, cy, rx, ry, color) { x.fillStyle = color; x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); x.fill(); }

    /** Toda la red en dos pasadas (primero los bordes, luego el centro): los cruces quedan continuos. */
    function trazarCaminos(x, borde, ancho, colBorde, col) {
        [[ancho + borde, colBorde], [ancho, col]].forEach(function (capa) {
            x.strokeStyle = capa[1]; x.fillStyle = capa[1]; x.lineWidth = capa[0];
            CAMINOS.forEach(function (c) { x.beginPath(); x.moveTo(c[0][0], c[0][1]); x.quadraticCurveTo(c[1][0], c[1][1], c[2][0], c[2][1]); x.stroke(); });
            x.beginPath(); x.ellipse(PLAZA.x, PLAZA.y, PLAZA.rx + (capa[0] - ancho) / 2, PLAZA.ry + (capa[0] - ancho) / 2, 0, 0, Math.PI * 2); x.fill();
        });
    }

    /** El río: agua con orillas de arena y juncos (los puentes se dibujan encima). */
    function trazarRio(x, escala) {
        var hw = semiRio();
        var capa = function (ancho, color) {
            x.strokeStyle = color; x.lineWidth = ancho;
            x.beginPath();
            for (var px = -40; px <= MW + 40; px += 20) { var py = rioY(px); if (px === -40) x.moveTo(px, py); else x.lineTo(px, py); }
            x.stroke();
        };
        capa(hw * 2 + 60, "#d9c38f"); capa(hw * 2 + 36, "#eddcae"); capa(hw * 2, "#1c7ed6"); capa(hw * 1.3, "#339af0"); capa(hw * 0.5, "#74c0fc");
        if (escala) return;
        x.lineWidth = 5;
        for (var i = 0; i < 90; i++) {
            var rx = Math.random() * MW, lado = i % 2 ? 1 : -1, ry = rioY(rx) + lado * (hw + 22);
            x.strokeStyle = "#2b8a3e"; x.beginPath(); x.moveTo(rx, ry); x.lineTo(rx + azar(-6, 6), ry - azar(30, 52)); x.stroke();
            if (i % 4 === 0) elip(x, rx, ry - 46, 5, 11, "#8d5a32");
        }
    }

    function trazarPuente(x, bx) {
        var hw = semiRio(), y0 = rioY(bx) - hw - 40, y1 = rioY(bx) + hw + 40;
        elip(x, bx + 8, (y0 + y1) / 2 + 10, 90, (y1 - y0) / 2 + 10, "rgba(0,0,0,0.18)");
        rrect(x, bx - 72, y0, 144, y1 - y0, 14); x.fillStyle = "#8d5a32"; x.fill();
        for (var y = y0 + 8; y < y1 - 6; y += 22) { rrect(x, bx - 66, y, 132, 18, 5); x.fillStyle = (y / 22) % 2 < 1 ? "#c68a52" : "#b97c45"; x.fill(); }
        [-72, 72].forEach(function (dx) {
            x.fillStyle = "#6b3f22"; x.fillRect(bx + dx - 7, y0 - 4, 14, y1 - y0 + 8);
            for (var p = y0; p <= y1; p += 60) circ(x, bx + dx, p, 10, "#5c3d1e");
        });
    }

    function dibujarSuelo(x) {
        var g = x.createLinearGradient(0, 0, 0, MH);
        g.addColorStop(0, MU.pasto[0]); g.addColorStop(1, MU.pasto[1]);
        x.fillStyle = g; x.fillRect(0, 0, MW, MH);
        var i;
        for (i = 0; i < 420; i++) elip(x, Math.random() * MW, Math.random() * MH, azar(40, 140), azar(20, 70), MU.manchas[i % 2]);
        if (MU.nevado) {
            // montoncitos de nieve con su sombra azul y destellos
            for (i = 0; i < 160; i++) { var nx = Math.random() * MW, ny = Math.random() * MH, nr = azar(30, 80); elip(x, nx, ny + nr * 0.25, nr, nr * 0.35, "rgba(140,170,215,0.18)"); elip(x, nx, ny, nr, nr * 0.35, "#ffffff"); }
            for (i = 0; i < 700; i++) circ(x, Math.random() * MW, Math.random() * MH, azar(1, 2.6), Math.random() < 0.5 ? "#ffffff" : "#d0e3ff");
        }
        if (RIO) trazarRio(x, false);
        // la explanada frente al granero y los caminos (una sola red continua)
        trazarCaminos(x, 26, 108, MU.camino[0], MU.camino[1]);
        for (i = 0; i < 260; i++) {
            var c = CAMINOS[i % CAMINOS.length], t = Math.random(), u = 1 - t;
            var px = u * u * c[0][0] + 2 * u * t * c[1][0] + t * t * c[2][0], py = u * u * c[0][1] + 2 * u * t * c[1][1] + t * t * c[2][1];
            if (RIO && Math.abs(py - rioY(px)) < semiRio() + 50) continue;
            if (MU.nevado) {
                // huellas de botas en la nieve pisada
                elip(x, px + azar(-30, 30), py + azar(-24, 24), 6, 9, "rgba(120,150,190,0.35)");
            } else elip(x, px + azar(-40, 40), py + azar(-30, 30), azar(3, 7), azar(2, 5), Math.random() < 0.5 ? MU.piedritas[0] : MU.piedritas[1]);
        }
        if (RIO) RIO.puentes.forEach(function (b) { trazarPuente(x, b); });
        // briznas y flores del pasto
        if (MU.briznas) {
            x.lineWidth = 3;
            for (i = 0; i < 1300; i++) {
                var bx = Math.random() * MW, by = Math.random() * MH;
                if (RIO && Math.abs(by - rioY(bx)) < semiRio() + 30) continue;
                x.strokeStyle = MU.briznas[i % 2];
                x.beginPath(); x.moveTo(bx - 5, by - 9); x.lineTo(bx, by); x.lineTo(bx + 5, by - 10); x.stroke();
            }
        }
        var flores = ["#ffffff", "#ffe066", "#ffa8c5", "#d0bfff", "#ffc078"];
        for (i = 0; i < MU.flores; i++) {
            var fx = Math.random() * MW, fy = Math.random() * MH, col = flores[i % flores.length];
            if (RIO && Math.abs(fy - rioY(fx)) < semiRio() + 30) continue;
            for (var p = 0; p < 5; p++) circ(x, fx + Math.cos(p * 1.256) * 5, fy + Math.sin(p * 1.256) * 5, 4, col);
            circ(x, fx, fy, 3, "#f08c00");
        }
        // estanque (de agua o helado)
        if (ESTANQUE) {
            var E = ESTANQUE;
            elip(x, E.x, E.y + 8, E.rx + 34, E.ry + 28, E.hielo ? "#c9d9ee" : "#d9c38f");
            elip(x, E.x, E.y, E.rx + 22, E.ry + 18, E.hielo ? "#ffffff" : "#eddcae");
            var ga = x.createRadialGradient(E.x - 60, E.y - 40, 20, E.x, E.y, E.rx);
            if (E.hielo) { ga.addColorStop(0, "#e7f5ff"); ga.addColorStop(1, "#a5d8ff"); } else { ga.addColorStop(0, "#74c0fc"); ga.addColorStop(1, "#1c7ed6"); }
            x.fillStyle = ga; x.beginPath(); x.ellipse(E.x, E.y, E.rx, E.ry, 0, 0, Math.PI * 2); x.fill();
            if (E.hielo) {
                // rayas de patinar y brillos del hielo
                x.strokeStyle = "rgba(255,255,255,0.8)"; x.lineWidth = 3;
                for (i = 0; i < 14; i++) { var a0 = Math.random() * Math.PI * 2, rr = azar(0.2, 0.75); x.beginPath(); x.ellipse(E.x, E.y, E.rx * rr, E.ry * rr, 0, a0, a0 + azar(0.6, 1.6)); x.stroke(); }
                x.strokeStyle = "rgba(116,192,252,0.5)"; x.lineWidth = 2;
                for (i = 0; i < 8; i++) { var cx0 = E.x + azar(-E.rx * 0.6, E.rx * 0.6), cy0 = E.y + azar(-E.ry * 0.5, E.ry * 0.5); x.beginPath(); x.moveTo(cx0, cy0); x.lineTo(cx0 + azar(-50, 50), cy0 + azar(-30, 30)); x.lineTo(cx0 + azar(-80, 80), cy0 + azar(-40, 40)); x.stroke(); }
            } else {
                [[-200, -30], [160, 70], [80, -90], [-100, 90]].forEach(function (n) {
                    var lx = E.x + n[0], ly = E.y + n[1];
                    elip(x, lx, ly, 30, 18, "#51cf66");
                    x.fillStyle = "#1c7ed6"; x.beginPath(); x.moveTo(lx, ly); x.lineTo(lx + 30, ly - 8); x.lineTo(lx + 30, ly + 6); x.fill();
                    circ(x, lx - 10, ly - 4, 6, "#ffa8c5");
                });
                x.lineWidth = 5;
                for (i = 0; i < 26; i++) {
                    var an = Math.PI * (0.05 + i / 26 * 0.9) + Math.PI, jx = E.x + Math.cos(an) * (E.rx + 14), jy = E.y + Math.sin(an) * (E.ry + 10);
                    x.strokeStyle = "#2b8a3e"; x.beginPath(); x.moveTo(jx, jy); x.lineTo(jx + azar(-6, 6), jy - azar(36, 60)); x.stroke();
                    if (i % 3 === 0) elip(x, jx, jy - 50, 5, 12, "#8d5a32");
                }
            }
        }
        // corral: suelo, abrevadero, heno y cerca de atrás
        var C = CORRAL;
        x.fillStyle = MU.suelaCorral; x.fillRect(C.x0, C.y0, C.x1 - C.x0, C.y1 - C.y0);
        for (i = 0; i < 90; i++) elip(x, azar(C.x0 + 20, C.x1 - 20), azar(C.y0 + 20, C.y1 - 20), azar(8, 24), azar(4, 10), MU.nevado ? "rgba(150,175,210,0.18)" : "rgba(140,100,50,0.18)");
        rrect(x, C.x1 - 180, C.y0 + 60, 140, 40, 10); x.fillStyle = "#8d5a32"; x.fill(); rrect(x, C.x1 - 170, C.y0 + 66, 120, 24, 8); x.fillStyle = MU.nevado ? "#d0ebff" : "#74c0fc"; x.fill();
        elip(x, C.x0 + 100, C.y0 + 100, 70, 40, "#f2c94c"); elip(x, C.x0 + 100, C.y0 + 92, 56, 28, MU.nevado ? "#ffffff" : "#ffd43b");
        cerca(x, C.x0, C.y0, C.x1, C.y0);
        cerca(x, C.x0, C.y0, C.x0, C.y1);
        cerca(x, C.x1, C.y0, C.x1, C.y1);
        // tierra arada del campo, de las flores y del huerto
        [CAMPO, FLORES, HUERTO].forEach(function (z) {
            if (!z) return;
            rrect(x, z.x0 - 14, z.y0 - 14, z.x1 - z.x0 + 28, z.y1 - z.y0 + 28, 22); x.fillStyle = "#a9713f"; x.fill();
            x.strokeStyle = "#8b5a2b"; x.lineWidth = 6;
            for (var yy = z.y0 + 10; yy < z.y1; yy += 34) { x.beginPath(); x.moveTo(z.x0, yy); x.lineTo(z.x1, yy); x.stroke(); }
        });
        if (HUERTO) for (i = 0; i < 12; i++) {
            var hx = HUERTO.x0 + 30 + (i % 4) * 58, hy = HUERTO.y0 + 30 + Math.floor(i / 4) * 64;
            circ(x, hx, hy, 24, "#69db7c"); circ(x, hx - 6, hy - 6, 14, "#b2f2bb"); circ(x, hx + 4, hy + 2, 8, "#40c057");
        }
        // sombras del granero, del silo y del molino
        var sombra = MU.nevado ? "rgba(90,120,170,0.25)" : "rgba(40,60,20,0.25)";
        elip(x, GRANERO.x, GRANERO.base + 6, 300, 40, sombra);
        elip(x, SILO.x, SILO.y + 4, 100, 26, sombra);
        if (MOLINO) elip(x, MOLINO.x, MOLINO.y + 4, 90, 24, sombra);
        // seto del borde: la granja termina ahí
        for (i = 0; i < 140; i++) {
            var lado = i % 4, s = (i >> 2) / 35;
            var sx = lado === 0 ? s * MW : lado === 1 ? s * MW : lado === 2 ? 0 : MW, sy = lado === 0 ? 0 : lado === 1 ? MH : s * MH;
            var r0 = azar(40, 66);
            if (MU.nevado) { circ(x, sx, sy, r0, "#2f9e44"); circ(x, sx, sy - r0 * 0.3, r0 * 0.8, MU.seto[i % 3]); }
            else circ(x, sx + azar(-20, 20), sy + azar(-20, 20), r0, MU.seto[i % 3]);
        }
    }

    function cerca(x, x0, y0, x1, y1) {
        var largo = dist(x0, y0, x1, y1), n = Math.max(1, Math.round(largo / 70));
        x.lineWidth = 9; x.strokeStyle = "#8d5a32";
        [-34, -16].forEach(function (oy) { x.beginPath(); x.moveTo(x0, y0 + oy); x.lineTo(x1, y1 + oy); x.stroke(); });
        x.lineWidth = 3; x.strokeStyle = MU.nevado ? "#ffffff" : "#c69c72";
        x.beginPath(); x.moveTo(x0, y0 - 37); x.lineTo(x1, y1 - 37); x.stroke();
        for (var i = 0; i <= n; i++) {
            var px = lerp(x0, x1, i / n), py = lerp(y0, y1, i / n);
            rrect(x, px - 7, py - 52, 14, 56, 4); x.fillStyle = "#7c4f2a"; x.fill();
            x.fillStyle = "#a47148"; x.fillRect(px - 5, py - 50, 4, 50);
            if (MU.nevado) elip(x, px, py - 54, 10, 5, "#ffffff");
        }
    }

    function nieveSobre(x, puntos, grosor) {
        x.strokeStyle = "#ffffff"; x.lineWidth = grosor;
        x.beginPath(); puntos.forEach(function (p, i) { if (i) x.lineTo(p[0], p[1]); else x.moveTo(p[0], p[1]); }); x.stroke();
        x.strokeStyle = "rgba(165,216,255,0.6)"; x.lineWidth = 3;
        x.beginPath(); puntos.forEach(function (p, i) { if (i) x.lineTo(p[0], p[1] + grosor / 2 - 1); else x.moveTo(p[0], p[1] + grosor / 2 - 1); }); x.stroke();
    }

    function dibujarGranero(x, w, h) {
        var cx = w / 2, base = h - 4, m0 = cx - 260, m1 = cx + 260, muro = 250;
        var g = x.createLinearGradient(0, muro, 0, base);
        g.addColorStop(0, "#d63c2a"); g.addColorStop(1, "#b02a1c");
        x.fillStyle = g; x.fillRect(m0, muro, 520, base - muro);
        x.strokeStyle = "rgba(90,15,10,0.35)"; x.lineWidth = 3;
        for (var px = m0 + 26; px < m1; px += 26) { x.beginPath(); x.moveTo(px, muro); x.lineTo(px, base); x.stroke(); }
        x.fillStyle = "#c92a2a";
        x.beginPath(); x.moveTo(m0, muro); x.lineTo(cx, 60); x.lineTo(m1, muro); x.closePath(); x.fill();
        x.save(); x.clip();
        x.strokeStyle = "rgba(90,15,10,0.35)";
        for (px = m0 + 26; px < m1; px += 26) { x.beginPath(); x.moveTo(px, 40); x.lineTo(px, muro); x.stroke(); }
        x.restore();
        x.lineWidth = 34; x.strokeStyle = "#5c2610";
        x.beginPath(); x.moveTo(m0 - 40, muro + 30); x.lineTo(cx, 40); x.lineTo(m1 + 40, muro + 30); x.stroke();
        x.lineWidth = 12; x.strokeStyle = "#fff4e6";
        x.beginPath(); x.moveTo(m0 - 40, muro + 30); x.lineTo(cx, 40); x.lineTo(m1 + 40, muro + 30); x.stroke();
        if (MU.nevado) nieveSobre(x, [[m0 - 46, muro + 22], [cx, 28], [m1 + 46, muro + 22]], 22);
        rrect(x, cx - 62, 128, 124, 96, 8); x.fillStyle = "#fff4e6"; x.fill();
        rrect(x, cx - 52, 138, 104, 76, 6); x.fillStyle = "#4a2511"; x.fill();
        elip(x, cx, 210, 50, 24, "#f2c94c"); elip(x, cx - 14, 200, 30, 16, "#ffd43b");
        x.strokeStyle = "#fff4e6"; x.lineWidth = 6;
        x.beginPath(); x.moveTo(cx - 52, 138); x.lineTo(cx + 52, 214); x.moveTo(cx + 52, 138); x.lineTo(cx - 52, 214); x.stroke();
        x.fillStyle = "#fff4e6"; x.fillRect(m0 - 6, muro - 4, 16, base - muro + 4); x.fillRect(m1 - 10, muro - 4, 16, base - muro + 4);
        x.fillRect(m0 - 6, base - 18, 532, 18);
        var p0 = cx - 108, p1 = cx + 108, pt = 330;
        var gi = x.createLinearGradient(0, pt, 0, base);
        gi.addColorStop(0, "#3a1c0c"); gi.addColorStop(1, "#7a4420");
        x.fillStyle = gi; x.fillRect(p0, pt, p1 - p0, base - pt);
        var luz = x.createRadialGradient(cx, base - 40, 10, cx, base - 40, 170);
        luz.addColorStop(0, "rgba(255,224,120,0.75)"); luz.addColorStop(1, "rgba(255,224,120,0)");
        x.fillStyle = luz; x.fillRect(p0, pt, p1 - p0, base - pt);
        for (var i = 0; i < 40; i++) { x.strokeStyle = i % 2 ? "#ffd43b" : "#f2c94c"; x.lineWidth = 3; var hx = p0 + Math.random() * (p1 - p0); x.beginPath(); x.moveTo(hx, base - 4); x.lineTo(hx + azar(-12, 12), base - azar(8, 22)); x.stroke(); }
        x.lineWidth = 10; x.strokeStyle = "#fff4e6"; x.strokeRect(p0, pt, p1 - p0, base - pt + 6);
        [[p0 - 84, -1], [p1, 1]].forEach(function (h0) {
            var hx0 = h0[0];
            x.fillStyle = "#c92a2a"; x.fillRect(hx0, pt + 8, 84, base - pt - 8);
            x.strokeStyle = "#fff4e6"; x.lineWidth = 7; x.strokeRect(hx0 + 4, pt + 12, 76, base - pt - 18);
            x.beginPath(); x.moveTo(hx0 + 6, pt + 14); x.lineTo(hx0 + 78, base - 8); x.moveTo(hx0 + 78, pt + 14); x.lineTo(hx0 + 6, base - 8); x.stroke();
        });
        rrect(x, cx - 112, 268, 224, 50, 12); x.fillStyle = "#8d5a32"; x.fill();
        rrect(x, cx - 104, 274, 208, 38, 9); x.fillStyle = "#c68a52"; x.fill();
        if (MU.nevado) nieveSobre(x, [[cx - 110, 266], [cx + 110, 266]], 10);
        [p0 - 110, p1 + 110].forEach(function (fx) {
            x.strokeStyle = "#343a40"; x.lineWidth = 5; x.beginPath(); x.moveTo(fx, 360); x.lineTo(fx, 380); x.stroke();
            rrect(x, fx - 16, 380, 32, 44, 8); x.fillStyle = "#343a40"; x.fill();
            rrect(x, fx - 11, 386, 22, 32, 6); x.fillStyle = "#ffe066"; x.fill();
        });
        if (MU.nevado) { [[m0 - 10, base], [m1 + 10, base]].forEach(function (p) { elip(x, p[0], p[1] - 10, 60, 16, "#ffffff"); }); }
    }

    function dibujarArbol(x, w, h, fruta, verdes) {
        var cx = w / 2;
        elip(x, cx, h - 10, 70, 16, "rgba(30,60,20,0.28)");
        x.fillStyle = "#8d5a32"; x.beginPath(); x.moveTo(cx - 18, h - 10); x.lineTo(cx - 10, h - 120); x.lineTo(cx + 10, h - 120); x.lineTo(cx + 18, h - 10); x.fill();
        x.strokeStyle = "#6b3f22"; x.lineWidth = 3; x.beginPath(); x.moveTo(cx - 4, h - 20); x.lineTo(cx - 2, h - 100); x.stroke();
        [[0, -190, 86, 0], [-56, -160, 60, 1], [56, -160, 60, 1], [-30, -220, 58, 2], [32, -214, 56, 3], [0, -170, 50, 2]].forEach(function (b) {
            circ(x, cx + b[0], h + b[1], b[2], verdes[b[3]]);
        });
        circ(x, cx - 30, h - 236, 26, "rgba(255,255,255,0.18)");
        [[-40, -170], [30, -200], [52, -150], [-10, -230], [-62, -140], [14, -150]].forEach(function (m) { circ(x, cx + m[0], h + m[1], 9, fruta); circ(x, cx + m[0] - 3, h + m[1] - 3, 3, "rgba(255,255,255,0.6)"); });
    }

    function dibujarPino(x, w, h) {
        var cx = w / 2;
        elip(x, cx, h - 10, 66, 15, "rgba(90,120,170,0.3)");
        x.fillStyle = "#7c4f2a"; x.fillRect(cx - 12, h - 60, 24, 52);
        [[h - 50, 100, 90], [h - 120, 82, 84], [h - 185, 62, 76], [h - 240, 40, 64]].forEach(function (c) {
            x.fillStyle = "#2b8a3e"; x.beginPath(); x.moveTo(cx - c[1], c[0]); x.lineTo(cx, c[0] - c[2]); x.lineTo(cx + c[1], c[0]); x.closePath(); x.fill();
            x.fillStyle = "#ffffff"; x.beginPath(); x.moveTo(cx - c[1] * 0.55, c[0] - c[2] * 0.45); x.lineTo(cx, c[0] - c[2]); x.lineTo(cx + c[1] * 0.55, c[0] - c[2] * 0.45);
            x.quadraticCurveTo(cx + c[1] * 0.2, c[0] - c[2] * 0.3, cx, c[0] - c[2] * 0.42); x.quadraticCurveTo(cx - c[1] * 0.2, c[0] - c[2] * 0.3, cx - c[1] * 0.55, c[0] - c[2] * 0.45); x.fill();
            elip(x, cx - c[1] * 0.7, c[0] - 4, c[1] * 0.25, 6, "#ffffff"); elip(x, cx + c[1] * 0.7, c[0] - 4, c[1] * 0.25, 6, "#ffffff");
        });
    }

    function dibujarSilo(x, w, h) {
        var cx = w / 2, base = h - 6;
        var g = x.createLinearGradient(cx - 80, 0, cx + 80, 0);
        g.addColorStop(0, "#adb5bd"); g.addColorStop(0.45, "#e9ecef"); g.addColorStop(1, "#868e96");
        x.fillStyle = g; x.fillRect(cx - 80, 110, 160, base - 110);
        elip(x, cx, base, 80, 18, "#868e96");
        x.strokeStyle = "#868e96"; x.lineWidth = 4;
        for (var y = 150; y < base; y += 46) { x.beginPath(); x.ellipse(cx, y, 80, 14, 0, 0, Math.PI); x.stroke(); }
        x.fillStyle = "#c92a2a"; x.beginPath(); x.ellipse(cx, 112, 86, 90, 0, Math.PI, 0); x.fill();
        elip(x, cx, 112, 86, 16, "#a61e1e");
        if (MU.nevado) { x.fillStyle = "#ffffff"; x.beginPath(); x.ellipse(cx, 104, 82, 70, 0, Math.PI, 0); x.fill(); elip(x, cx, 106, 84, 12, "#ffffff"); }
        circ(x, cx - 30, 70, 20, "rgba(255,255,255,0.25)");
        x.fillStyle = "#495057"; x.fillRect(cx + 40, 150, 10, base - 160);
        for (y = 160; y < base - 10; y += 22) { x.fillRect(cx + 34, y, 22, 4); }
    }

    function dibujarCercaFrente(x, w) { cerca(x, 10, 74, w - 10, 74); }

    function dibujarOveja(x) {
        elip(x, 55, 72, 38, 8, "rgba(0,0,0,0.18)");
        x.fillStyle = "#495057"; [30, 44, 66, 80].forEach(function (px) { x.fillRect(px - 3, 52, 6, 20); });
        [[40, 40, 22], [58, 34, 24], [74, 42, 20], [50, 52, 20], [68, 52, 20], [30, 48, 16]].forEach(function (b) { circ(x, b[0], b[1], b[2], "#f8f9fa"); });
        circ(x, 52, 30, 12, "#ffffff");
        elip(x, 92, 42, 15, 18, "#343a40");
        circ(x, 96, 38, 3, "#ffffff"); circ(x, 97, 38, 1.5, "#000000");
        elip(x, 80, 34, 8, 4, "#343a40");
        elip(x, 98, 52, 4, 2.5, "#ffa8a8");
    }

    function dibujarOvejaBufanda(x) {
        dibujarOveja(x);
        x.fillStyle = "#e03131"; rrect(x, 76, 48, 22, 9, 4); x.fill();
        x.fillStyle = "#e03131"; x.fillRect(80, 54, 7, 16);
        x.fillStyle = "#ffffff"; x.fillRect(80, 64, 7, 3);
    }

    function dibujarGallina(x) {
        elip(x, 34, 58, 22, 5, "rgba(0,0,0,0.18)");
        x.strokeStyle = "#f08c00"; x.lineWidth = 3; x.beginPath(); x.moveTo(30, 46); x.lineTo(28, 58); x.moveTo(38, 46); x.lineTo(40, 58); x.stroke();
        elip(x, 32, 36, 22, 16, "#fff9db");
        x.fillStyle = "#fff9db"; x.beginPath(); x.moveTo(12, 30); x.lineTo(4, 16); x.lineTo(18, 26); x.fill();
        elip(x, 28, 38, 12, 8, "#ffe8cc");
        circ(x, 50, 22, 11, "#fff9db");
        circ(x, 48, 10, 5, "#fa5252"); circ(x, 54, 11, 4, "#fa5252");
        x.fillStyle = "#f59f00"; x.beginPath(); x.moveTo(60, 20); x.lineTo(68, 24); x.lineTo(60, 27); x.fill();
        circ(x, 53, 20, 2.5, "#212529");
        elip(x, 56, 30, 3, 5, "#fa5252");
    }

    function dibujarPato(x) {
        elip(x, 34, 34, 30, 12, "#f8f9fa");
        elip(x, 30, 30, 26, 14, "#ffe066");
        circ(x, 50, 16, 11, "#ffe066");
        x.fillStyle = "#f76707"; x.beginPath(); x.moveTo(58, 14); x.lineTo(68, 18); x.lineTo(58, 21); x.fill();
        circ(x, 52, 13, 2.5, "#212529");
        elip(x, 24, 28, 12, 7, "#fcc419");
    }

    function dibujarPez(x) {
        x.fillStyle = "#ff922b"; x.beginPath(); x.moveTo(8, 18); x.lineTo(0, 6); x.lineTo(0, 30); x.closePath(); x.fill();
        elip(x, 30, 18, 24, 13, "#ff922b"); elip(x, 32, 22, 18, 7, "#ffc078");
        circ(x, 44, 14, 3, "#212529"); circ(x, 45, 13, 1, "#ffffff");
        x.strokeStyle = "#e8590c"; x.lineWidth = 2; x.beginPath(); x.moveTo(26, 8); x.lineTo(30, 28); x.stroke();
    }

    function dibujarMariposa(x) {
        [-1, 1].forEach(function (a) {
            elip(x, 20 + a * 10, 11, 10, 9, "#ff8787");
            elip(x, 20 + a * 8, 22, 7, 6, "#ffc078");
            circ(x, 20 + a * 11, 10, 3, "#ffffff");
        });
        x.fillStyle = "#343a40"; x.fillRect(18.5, 6, 3, 20);
    }

    function dibujarMaiz(x, w, h) {
        var cx = w / 2;
        x.strokeStyle = "#5c940d"; x.lineWidth = 6; x.beginPath(); x.moveTo(cx, h); x.lineTo(cx, 20); x.stroke();
        [[-1, 120], [1, 96], [-1, 70], [1, 48]].forEach(function (hj) {
            x.fillStyle = "#74b816"; x.beginPath(); x.moveTo(cx, hj[1]); x.quadraticCurveTo(cx + hj[0] * 30, hj[1] - 30, cx + hj[0] * 34, hj[1] - 4); x.quadraticCurveTo(cx + hj[0] * 18, hj[1] - 10, cx, hj[1] + 8); x.fill();
        });
        elip(x, cx + 8, 78, 7, 18, "#ffd43b"); x.fillStyle = "#94d82d"; x.beginPath(); x.moveTo(cx + 2, 98); x.lineTo(cx + 8, 60); x.lineTo(cx + 15, 98); x.fill();
        x.strokeStyle = "#e8c07d"; x.lineWidth = 3; x.beginPath(); x.moveTo(cx, 22); x.lineTo(cx - 6, 6); x.moveTo(cx, 22); x.lineTo(cx + 6, 8); x.stroke();
    }

    function dibujarCalabaza(x, w, h) {
        var cx = w / 2;
        elip(x, cx, h - 8, 36, 8, "rgba(0,0,0,0.18)");
        [[-22, 18], [22, 18], [-10, 26], [10, 26], [0, 30]].forEach(function (s, i) { elip(x, cx + s[0], h - 34, s[1], 26, ["#e8590c", "#e8590c", "#fd7e14", "#fd7e14", "#ff922b"][i]); });
        x.strokeStyle = "rgba(160,60,0,0.4)"; x.lineWidth = 2;
        [-14, 0, 14].forEach(function (dx) { x.beginPath(); x.moveTo(cx + dx, h - 58); x.quadraticCurveTo(cx + dx * 1.3, h - 34, cx + dx, h - 10); x.stroke(); });
        x.fillStyle = "#5c940d"; x.fillRect(cx - 4, h - 70, 8, 14);
        elip(x, cx + 16, h - 62, 14, 7, "#74b816");
        x.strokeStyle = "#74b816"; x.lineWidth = 2; x.beginPath(); x.arc(cx - 12, h - 66, 7, 0, Math.PI * 1.5); x.stroke();
    }

    function dibujarGirasol(x, w, h) {
        var cx = w / 2;
        x.strokeStyle = "#5c940d"; x.lineWidth = 5; x.beginPath(); x.moveTo(cx, h); x.lineTo(cx, 40); x.stroke();
        elip(x, cx - 12, 90, 14, 6, "#74b816"); elip(x, cx + 12, 70, 14, 6, "#74b816");
        for (var i = 0; i < 12; i++) { var a = i / 12 * Math.PI * 2; x.save(); x.translate(cx + Math.cos(a) * 18, 32 + Math.sin(a) * 18); x.rotate(a); elip(x, 0, 0, 12, 6, "#fcc419"); x.restore(); }
        circ(x, cx, 32, 13, "#8d5a32"); circ(x, cx - 3, 29, 5, "#a47148");
    }

    function dibujarMuneco(x, w, h) {
        var cx = w / 2;
        elip(x, cx, h - 8, 50, 12, "rgba(90,120,170,0.3)");
        circ(x, cx, h - 46, 44, "#ffffff"); circ(x, cx - 14, h - 58, 16, "rgba(220,235,255,0.8)");
        circ(x, cx, h - 112, 32, "#ffffff");
        circ(x, cx, h - 160, 24, "#ffffff");
        [h - 120, h - 100].forEach(function (y) { circ(x, cx, y, 4, "#343a40"); });
        circ(x, cx - 8, h - 166, 3.5, "#343a40"); circ(x, cx + 8, h - 166, 3.5, "#343a40");
        x.fillStyle = "#f76707"; x.beginPath(); x.moveTo(cx, h - 160); x.lineTo(cx + 22, h - 156); x.lineTo(cx, h - 154); x.fill();
        x.strokeStyle = "#343a40"; x.lineWidth = 2.5; x.beginPath(); x.arc(cx, h - 156, 9, 0.3, Math.PI - 0.3); x.stroke();
        x.fillStyle = "#e03131"; rrect(x, cx - 26, h - 142, 52, 11, 5); x.fill(); x.fillRect(cx + 10, h - 136, 10, 24);
        x.fillStyle = "#212529"; x.fillRect(cx - 24, h - 186, 48, 7); x.fillRect(cx - 16, h - 214, 32, 30);
        x.fillStyle = "#e03131"; x.fillRect(cx - 16, h - 192, 32, 6);
        x.strokeStyle = "#7c4f2a"; x.lineWidth = 5;
        x.beginPath(); x.moveTo(cx - 30, h - 112); x.lineTo(cx - 62, h - 140); x.moveTo(cx - 50, h - 130); x.lineTo(cx - 58, h - 150); x.stroke();
        x.beginPath(); x.moveTo(cx + 30, h - 112); x.lineTo(cx + 62, h - 136); x.stroke();
    }

    function dibujarMolinoTorre(x, w, h) {
        var cx = w / 2;
        x.fillStyle = "#f1e3c6"; x.beginPath(); x.moveTo(cx - 60, h - 4); x.lineTo(cx - 34, 70); x.lineTo(cx + 34, 70); x.lineTo(cx + 60, h - 4); x.fill();
        x.strokeStyle = "rgba(120,80,40,0.25)"; x.lineWidth = 3;
        for (var y = 100; y < h; y += 30) { x.beginPath(); x.moveTo(cx - 56, y); x.lineTo(cx + 56, y); x.stroke(); }
        x.fillStyle = "#c92a2a"; x.beginPath(); x.moveTo(cx - 46, 76); x.lineTo(cx, 20); x.lineTo(cx + 46, 76); x.fill();
        if (MU.nevado) nieveSobre(x, [[cx - 44, 70], [cx, 18], [cx + 44, 70]], 12);
        rrect(x, cx - 18, h - 70, 36, 66, 14); x.fillStyle = "#8d5a32"; x.fill();
        rrect(x, cx - 14, 120, 28, 30, 8); x.fillStyle = "#74c0fc"; x.fill();
    }

    function dibujarAspas(x, w) {
        var c = w / 2;
        for (var i = 0; i < 4; i++) {
            x.save(); x.translate(c, c); x.rotate(i * Math.PI / 2);
            x.fillStyle = "#8d5a32"; x.fillRect(-4, -c + 6, 8, c - 6);
            rrect(x, 4, -c + 10, 34, c - 40, 4); x.fillStyle = "#fff4e6"; x.fill();
            x.strokeStyle = "#c69c72"; x.lineWidth = 2;
            for (var y = -c + 22; y < -30; y += 16) { x.beginPath(); x.moveTo(4, y); x.lineTo(38, y); x.stroke(); }
            x.restore();
        }
        circ(x, c, c, 12, "#5c2610"); circ(x, c, c, 5, "#ffd43b");
    }

    function dibujarCaja(x, w, h) {
        elip(x, w / 2, h - 8, w / 2 - 4, 10, "rgba(0,0,0,0.2)");
        rrect(x, 8, 30, w - 16, h - 40, 8); x.fillStyle = "#8d5a32"; x.fill();
        x.strokeStyle = "#5c3d1e"; x.lineWidth = 4;
        [52, 78].forEach(function (y) { x.beginPath(); x.moveTo(12, y); x.lineTo(w - 12, y); x.stroke(); });
        x.strokeRect(10, 32, w - 20, h - 44);
        elip(x, w / 2, 32, w / 2 - 10, 10, "#5c3d1e");
        [[0.3, "#868e96"], [0.55, "#a47148"], [0.75, "#adb5bd"]].forEach(function (p) { circ(x, w * p[0], 28, 10, p[1]); });
    }

    function dibujarCarro(x) {
        // misma carretilla del interior (rueda en ox, oy)
        var ox = 220, oy = 150;
        x.save(); x.translate(ox, oy);
        x.strokeStyle = "#7c4f2a"; x.lineWidth = 9; x.beginPath(); x.moveTo(-118, -34); x.lineTo(-124, 24); x.stroke();
        x.strokeStyle = "#8d5a32"; x.lineWidth = 11; x.beginPath(); x.moveTo(0, -4); x.lineTo(-178, -46); x.stroke();
        x.strokeStyle = "#c69c72"; x.lineWidth = 4; x.beginPath(); x.moveTo(-8, -8); x.lineTo(-170, -48); x.stroke();
        rrect(x, -212, -58, 40, 20, 10); x.fillStyle = "#ffd43b"; x.fill(); x.strokeStyle = "#e67700"; x.lineWidth = 3; x.stroke();
        var cub = [[-168, -132], [14, -124], [-18, -34], [-134, -38]];
        x.fillStyle = "#f76707"; x.beginPath(); cub.forEach(function (p, i) { if (i) x.lineTo(p[0], p[1]); else x.moveTo(p[0], p[1]); }); x.closePath(); x.fill();
        x.strokeStyle = "#862e0f"; x.lineWidth = 5; x.stroke();
        x.strokeStyle = "#d9480f"; x.lineWidth = 3;
        for (var i = 1; i < 4; i++) { var ty = -124 + i * 22; x.beginPath(); x.moveTo(-164 + i * 9, ty); x.lineTo(8 - i * 7, ty + 2); x.stroke(); }
        rrect(x, -176, -140, 196, 16, 8); x.fillStyle = "#ffa94d"; x.fill(); x.strokeStyle = "#862e0f"; x.lineWidth = 4; x.stroke();
        circ(x, -96, -86, 5, "#3b1b0a"); circ(x, -62, -84, 5, "#3b1b0a"); circ(x, -94, -88, 1.8, "#ffffff"); circ(x, -60, -86, 1.8, "#ffffff");
        x.strokeStyle = "#3b1b0a"; x.lineWidth = 3.5; x.beginPath(); x.arc(-79, -76, 10, 0.2, Math.PI - 0.2, false); x.stroke();
        circ(x, -112, -74, 6, "rgba(255,168,168,0.8)"); circ(x, -46, -72, 6, "rgba(255,168,168,0.8)");
        x.strokeStyle = "#495057"; x.lineWidth = 7; x.beginPath(); x.moveTo(-30, -44); x.lineTo(0, 0); x.stroke();
        x.restore();
    }

    function dibujarRueda(x) {
        var c = 30, r = 26;
        circ(x, c, c, r, "#343a40"); circ(x, c, c, r - 7, "#adb5bd");
        x.strokeStyle = "#495057"; x.lineWidth = 4;
        for (var i = 0; i < 6; i++) { var a = i * Math.PI / 3; x.beginPath(); x.moveTo(c, c); x.lineTo(c + Math.cos(a) * (r - 7), c + Math.sin(a) * (r - 7)); x.stroke(); }
        circ(x, c, c, 6, "#ffd43b");
    }

    function dibujarFlecha(x) {
        x.fillStyle = "rgba(0,0,0,0.18)";
        x.beginPath(); x.moveTo(10, 32); x.lineTo(70, 32); x.lineTo(70, 14); x.lineTo(112, 46); x.lineTo(70, 78); x.lineTo(70, 60); x.lineTo(10, 60); x.closePath(); x.fill();
        x.beginPath(); x.moveTo(6, 26); x.lineTo(66, 26); x.lineTo(66, 8); x.lineTo(108, 40); x.lineTo(66, 72); x.lineTo(66, 54); x.lineTo(6, 54); x.closePath();
        x.fillStyle = "#ffd43b"; x.fill(); x.strokeStyle = "#e8590c"; x.lineWidth = 6; x.stroke();
        x.fillStyle = "rgba(255,255,255,0.6)"; x.fillRect(14, 31, 46, 6);
    }

    function dibujarDedo(x) {
        // círculo del agarre: dónde está el dedo mientras arrastra
        circ(x, 40, 40, 36, "rgba(255,255,255,0.35)");
        x.strokeStyle = "#ffffff"; x.lineWidth = 5; x.beginPath(); x.arc(40, 40, 32, 0, Math.PI * 2); x.stroke();
        x.strokeStyle = "#ff922b"; x.lineWidth = 3; x.beginPath(); x.arc(40, 40, 24, 0, Math.PI * 2); x.stroke();
    }

    function dibujarParacaidas(x, w) {
        var cx = w / 2, cols = ["#ff6b6b", "#ffffff", "#4dabf7", "#ffffff", "#ffd43b", "#ffffff"];
        for (var i = 0; i < 6; i++) {
            x.fillStyle = cols[i]; x.beginPath(); x.moveTo(cx, 54);
            x.arc(cx, 54, 52, Math.PI + i * Math.PI / 6, Math.PI + (i + 1) * Math.PI / 6); x.closePath(); x.fill();
        }
        x.strokeStyle = "#495057"; x.lineWidth = 2;
        [-50, -24, 0, 24, 50].forEach(function (dx) { x.beginPath(); x.moveTo(cx + dx, 54); x.lineTo(cx, 108); x.stroke(); });
    }

    function dibujarMinimapa(x, w, h) {
        rrect(x, 0, 0, w, h, 18); x.fillStyle = "#8d5a32"; x.fill();
        rrect(x, 4, 4, w - 8, h - 8, 15); x.fillStyle = "#c68a52"; x.fill();
        var m = 12, sx = (w - 2 * m) / MW, sy = (h - 2 * m) / MH;
        x.save(); rrect(x, m, m, w - 2 * m, h - 2 * m, 10); x.clip();
        x.fillStyle = MU.nevado ? "#eef4fc" : "#8fd16a"; x.fillRect(m, m, w - 2 * m, h - 2 * m);
        var P = function (px, py) { return [m + px * sx, m + py * sy]; };
        x.save(); x.translate(m, m); x.scale(sx, sy);
        if (RIO) trazarRio(x, true);
        trazarCaminos(x, 0, 90, MU.camino[1], MU.camino[1]);
        if (RIO) RIO.puentes.forEach(function (b) { x.fillStyle = "#8d5a32"; x.fillRect(b - 90, rioY(b) - semiRio() - 60, 180, semiRio() * 2 + 120); });
        x.restore();
        if (ESTANQUE) { var e = P(ESTANQUE.x, ESTANQUE.y); elip(x, e[0], e[1], ESTANQUE.rx * sx, ESTANQUE.ry * sy, ESTANQUE.hielo ? "#a5d8ff" : "#4dabf7"); }
        [CAMPO, FLORES].forEach(function (z, k) { if (!z) return; var a = P(z.x0, z.y0); x.fillStyle = k ? "#fcc419" : (MU.campo === "calabaza" ? "#fd7e14" : "#c0a050"); x.fillRect(a[0], a[1], (z.x1 - z.x0) * sx, (z.y1 - z.y0) * sy); });
        var c0 = P(CORRAL.x0, CORRAL.y0); x.strokeStyle = "#8d5a32"; x.lineWidth = 3; x.strokeRect(c0[0], c0[1], (CORRAL.x1 - CORRAL.x0) * sx, (CORRAL.y1 - CORRAL.y0) * sy);
        ARBOLES.forEach(function (a) { var p = P(a[0], a[1]); circ(x, p[0], p[1] - 3, 5, "#2f9e44"); });
        MUNECOS.forEach(function (a) { var p = P(a[0], a[1]); circ(x, p[0], p[1] - 3, 4, "#ffffff"); x.strokeStyle = "#adb5bd"; x.lineWidth = 1; x.beginPath(); x.arc(p[0], p[1] - 3, 4, 0, Math.PI * 2); x.stroke(); });
        if (MOLINO) { var mo = P(MOLINO.x, MOLINO.y); circ(x, mo[0], mo[1] - 4, 6, "#f1e3c6"); }
        var si = P(SILO.x, SILO.y); circ(x, si[0], si[1] - 6, 6, "#adb5bd");
        var gr = P(GRANERO.x, GRANERO.base);
        x.fillStyle = "#c92a2a"; x.fillRect(gr[0] - 22, gr[1] - 34, 44, 34);
        x.beginPath(); x.moveTo(gr[0] - 28, gr[1] - 32); x.lineTo(gr[0], gr[1] - 52); x.lineTo(gr[0] + 28, gr[1] - 32); x.fill();
        x.fillStyle = "#4a2511"; x.fillRect(gr[0] - 8, gr[1] - 18, 16, 18);
        x.restore();
        x.strokeStyle = "#5c3d1e"; x.lineWidth = 3; rrect(x, m, m, w - 2 * m, h - 2 * m, 10); x.stroke();
    }

    /** Texturas comunes (una vez) y las de la granja activa (una vez por granja). */
    function texturas(esc) {
        var T = esc.textures, mu = MU.nombre;
        var poner = function (k, w, h, fn) { if (!T.exists(k)) T.addCanvas(k, lienzo(w, h, fn)); };
        poner("gr-oveja", 112, 82, dibujarOveja);
        poner("gr-oveja-bufanda", 112, 82, dibujarOvejaBufanda);
        poner("gr-gallina", 72, 64, dibujarGallina);
        poner("gr-pato", 72, 50, dibujarPato);
        poner("gr-pez", 64, 36, dibujarPez);
        poner("gr-mariposa", 40, 32, dibujarMariposa);
        poner("gr-maiz", 80, 170, dibujarMaiz);
        poner("gr-calabaza", 90, 84, dibujarCalabaza);
        poner("gr-girasol", 70, 150, dibujarGirasol);
        poner("gr-muneco", 140, 230, dibujarMuneco);
        poner("gr-aspas", 340, 340, dibujarAspas);
        poner("gr-caja", 130, 110, dibujarCaja);
        poner("gr-carro", 256, 186, dibujarCarro);
        poner("gr-rueda", 60, 60, dibujarRueda);
        poner("gr-flecha", 120, 84, dibujarFlecha);
        poner("gr-dedo", 80, 80, dibujarDedo);
        poner("gr-paracaidas", 120, 112, dibujarParacaidas);
        poner("gr-manzano", 240, 330, function (x, w, h) { dibujarArbol(x, w, h, "#fa5252", ["#2f9e44", "#37b24d", "#40c057", "#51cf66"]); });
        poner("gr-naranjo", 240, 330, function (x, w, h) { dibujarArbol(x, w, h, "#fd7e14", ["#2b8a3e", "#2f9e44", "#37b24d", "#40c057"]); });
        poner("gr-pino", 240, 330, dibujarPino);
        // las que cambian con la granja (nieve en los tejados, el suelo y el mapa)
        poner("gr-granero-" + mu, GRANERO.ancho, GRANERO.alto, dibujarGranero);
        poner("gr-silo-" + mu, 200, 440, dibujarSilo);
        poner("gr-molino-" + mu, 200, 380, dibujarMolinoTorre);
        poner("gr-cerca-" + mu, CORRAL.x1 - CORRAL.x0 + 20, 90, dibujarCercaFrente);
        poner("gr-mapa-" + mu, MAPA.w, MAPA.h, dibujarMinimapa);
        // el suelo va en mosaicos (algunas tabletas no admiten texturas de 3000 px)
        if (!T.exists("gr-suelo-" + mu + "-0")) {
            var todo = lienzo(MW, MH, dibujarSuelo), n = 0;
            for (var ty = 0; ty < MH; ty += 950) for (var tx = 0; tx < MW; tx += 1000) {
                var tw = Math.min(1000, MW - tx), th = Math.min(950, MH - ty);
                var c = lienzo(tw, th, function (x) { x.drawImage(todo, tx, ty, tw, th, 0, 0, tw, th); });
                T.addCanvas("gr-suelo-" + mu + "-" + n, c);
                n++;
            }
        }
    }

    // ------------------------------------------------------------------ escena

    function Granja() { Phaser.Scene.call(this, { key: "granja" }); }
    Granja.prototype = Object.create(Phaser.Scene.prototype);
    Granja.prototype.constructor = Granja;
    var P = Granja.prototype;

    P.img = function (key, x, y, s) { var im = this.add.image(x, y, key); im.setScale((s == null ? 1 : s) / kz(key)); return im; };

    P.create = function () {
        granja = this;
        var self = this;
        texturas(this);
        this.t = 0;
        this.modo = "nada";
        this.pausado = false;
        this.parts = [];
        this.objs = [];
        this.tQuieto = 0;
        this.ayudaPulso = 0;
        this.fiesta = 0;
        this.dedo = { on: false, id: null, sx: 0, sy: 0, t0: 0, x0: 0, y0: 0, toqueCarro: false, arrastre: false, offX: 0, offY: 0 };
        this.dedoDemo = null;
        this.camModo = "seguir";
        this.vis = { x0: 0, y0: 0, x1: W, y1: H };
        this.mundoId = null;
        this.mundoObjs = [];

        // lo que no cambia entre granjas: caja, cesta, carretilla, guías, mapa
        this.caja = this.add.image(CAJA.x, CAJA.y + 8, "gr-caja").setOrigin(0.5, 1).setDepth(CAJA.y);
        this.cajaBump = 0;
        this.cestaAtras = this.img("cestaNubeAtras", CESTA.x, CESTA.base, CESTA.s).setOrigin(0.5, 1).setDepth(GRANERO.base + 1);
        this.cestaFrente = this.img("cestaNubeFrente", CESTA.x, CESTA.base, CESTA.s).setOrigin(0.5, 1).setDepth(GRANERO.base + 3);
        this.cesta = { golpe: 0, sacude: 0, contenido: [] };
        this.cara = this.add.graphics().setDepth(GRANERO.base + 4);
        this.estrellas = [];

        var k = this.carro = { x: INICIO.x, y: INICIO.y, vx: 0, vy: 0, dir: 1, dirVis: 1, carga: null, estado: "libre", objetivo: null, paso: 0, sacude: 0, salto: 0, quieto: 0, tRueda: 0, agarre: 0, lado: 1, huella: 0 };
        k.sombra = this.img("sombra", k.x, k.y, 1.1).setAlpha(0.45);
        k.cont = this.add.container(k.x, k.y);
        k.cuerpo = this.add.image(0, 0, "gr-carro").setOrigin(220 / 256, 150 / 186);
        k.rueda = this.add.image(0, 0, "gr-rueda");
        k.cont.add([k.cuerpo, k.rueda]);
        k.cont.setScale(0.66);
        k.aro = this.img("aro", k.x, k.y, 1).setDepth(5).setTint(0xffa94d).setAlpha(0);
        k.llamar = 0;
        this.marcaDedo = this.add.image(0, 0, "gr-dedo").setDepth(4500).setAlpha(0);
        this.flecha = this.add.image(0, 0, "gr-flecha").setDepth(6).setAlpha(0);
        this.marcaMeta = this.img("aro", 0, 0, 1).setDepth(6).setAlpha(0).setTint(0xffd43b);
        this.huellas = [];

        this.mapa = this.add.image(MAPA.x, MAPA.y, "gr-mapa-" + MU.nombre).setOrigin(0, 0).setScrollFactor(0).setDepth(9000);
        this.mapaG = this.add.graphics().setScrollFactor(0).setDepth(9001);
        this.mapaTxt = this.add.text(MAPA.x + MAPA.w / 2, MAPA.y - 4, "MAPA", { fontFamily: FUENTE, fontSize: "22px", fontStyle: "bold", color: "#ffffff", stroke: "#5c3d1e", strokeThickness: 6 }).setOrigin(0.5, 1).setScrollFactor(0).setDepth(9002);
        this.mapaFlash = 0;
        this.tMapa = 0;
        this.colocarMapa();
        this.velo = this.add.rectangle(W / 2, H / 2, W, H, 0x2b1408).setScrollFactor(0).setDepth(9999).setAlpha(0);

        var cam = this.cameras.main;
        cam.setBounds(0, 0, MW, MH);
        cam.centerOn(k.x, k.y - 60);
        this.construirMundo();

        this.input.on("pointerdown", function (p) { self.bajar(p); });
        this.input.on("pointermove", function (p) { var d = self.dedo; if (d.on && (d.id == null || p.id === d.id)) { d.sx = p.x; d.sy = p.y; } });
        this.input.on("pointerup", function (p) { self.subir(p); });
        this.input.on("pointerupoutside", function (p) { self.subir(p); });
        this.input.on("gameout", function () { if (self.dedo.on) self.subir({ id: self.dedo.id, x: self.dedo.sx, y: self.dedo.sy }); });

        if (listoR) { var r = listoR; listoR = null; r(); }
    };

    /** Arma (o vuelve a armar) la granja activa: suelo, edificios, árboles, campo, animales y adornos vivos. */
    P.construirMundo = function () {
        var self = this, mu = MU.nombre, add = function (o) { self.mundoObjs.push(o); return o; };
        this.mundoObjs.forEach(function (o) { try { o.destroy(); } catch (e) { /* ya */ } });
        this.mundoObjs = [];
        texturas(this);
        this.mundoId = mu;
        var n = 0;
        for (var ty = 0; ty < MH; ty += 950) for (var tx = 0; tx < MW; tx += 1000) { add(this.add.image(tx, ty, "gr-suelo-" + mu + "-" + n).setOrigin(0, 0).setDepth(0)); n++; }

        this.tapan = [];
        this.tapan.push({ im: add(this.add.image(GRANERO.x, GRANERO.base + 4, "gr-granero-" + mu).setOrigin(0.5, 1).setDepth(GRANERO.base)), x: GRANERO.x, y: GRANERO.base, ancho: 330, alto: 620 });
        this.tapan.push({ im: add(this.add.image(SILO.x, SILO.y + 6, "gr-silo-" + mu).setOrigin(0.5, 1).setDepth(SILO.y)), x: SILO.x, y: SILO.y, ancho: 110, alto: 440 });
        add(this.add.image((CORRAL.x0 + CORRAL.x1) / 2, CORRAL.y1 + 16, "gr-cerca-" + mu).setOrigin(0.5, 1).setDepth(CORRAL.y1 + 8));
        this.aspas = null; this.molinoIm = null;
        if (MOLINO) {
            this.molinoIm = add(this.add.image(MOLINO.x, MOLINO.y + 4, "gr-molino-" + mu).setOrigin(0.5, 1).setDepth(MOLINO.y));
            this.tapan.push({ im: this.molinoIm, x: MOLINO.x, y: MOLINO.y, ancho: 170, alto: 420 });
            this.aspas = add(this.add.image(MOLINO.x, MOLINO.y - 250, "gr-aspas").setDepth(MOLINO.y + 1));
        }
        this.velAspas = 0.6;
        var arbolKey = "gr-" + MU.arbol;
        this.arboles = ARBOLES.map(function (a, i) { return { im: add(self.add.image(a[0], a[1] + 8, arbolKey).setOrigin(0.5, 1).setDepth(a[1])), fase: i * 1.7, sacude: 0 }; });
        this.arboles.forEach(function (a, i) { self.tapan.push({ im: a.im, x: ARBOLES[i][0], y: ARBOLES[i][1], ancho: 120, alto: 320 }); });
        this.munecos = MUNECOS.map(function (m, i) {
            var im = add(self.add.image(m[0], m[1] + 8, "gr-muneco").setOrigin(0.5, 1).setDepth(m[1]));
            self.tapan.push({ im: im, x: m[0], y: m[1], ancho: 70, alto: 230 });
            return { im: im, x: m[0], y: m[1], saludo: 0, fase: i };
        });
        // campo (maíz alto o calabazas bajitas) y flores: se apartan al pasar
        this.plantas = [];
        if (CAMPO && MU.campo === "maiz") {
            for (var my = CAMPO.y0 + 40; my <= CAMPO.y1; my += 66) for (var mx = CAMPO.x0 + 20; mx <= CAMPO.x1 - 10; mx += 46)
                this.plantas.push({ im: add(this.add.image(mx + azar(-6, 6), my, "gr-maiz").setOrigin(0.5, 1).setDepth(my)), x: mx, y: my, lean: 0, amp: 0.55, fase: Math.random() * 6 });
        }
        if (CAMPO && MU.campo === "calabaza") {
            for (var cy = CAMPO.y0 + 50; cy <= CAMPO.y1; cy += 74) for (var cx = CAMPO.x0 + 40; cx <= CAMPO.x1 - 20; cx += 86)
                this.plantas.push({ im: add(this.add.image(cx + azar(-10, 10), cy, "gr-calabaza").setOrigin(0.5, 1).setDepth(cy).setScale(azar(0.8, 1.15))), x: cx, y: cy, lean: 0, amp: 0.25, fase: Math.random() * 6 });
        }
        if (FLORES) {
            for (var gy = FLORES.y0 + 40; gy <= FLORES.y1; gy += 60) for (var gx = FLORES.x0 + 24; gx <= FLORES.x1 - 10; gx += 52)
                this.plantas.push({ im: add(this.add.image(gx + azar(-6, 6), gy, "gr-girasol").setOrigin(0.5, 1).setDepth(gy)), x: gx, y: gy, lean: 0, amp: 0.55, fase: Math.random() * 6 });
        }
        // animales
        var C = CORRAL, ovejaKey = MU.nevado ? "gr-oveja-bufanda" : "gr-oveja";
        this.ovejas = [[0.25, 0.5], [0.5, 0.75], [0.75, 0.6], [0.4, 0.35]].map(function (f, i) {
            var px = lerp(C.x0 + 60, C.x1 - 60, f[0]), py = lerp(C.y0 + 90, C.y1 - 30, f[1]);
            return { im: add(self.add.image(px, py, ovejaKey).setOrigin(0.5, 0.9).setDepth(py)), x: px, y: py, hx: px, hy: py, salto: 0, fase: i, dir: i % 2 ? -1 : 1, quieto: azar(1, 4) };
        });
        this.gallinas = MU.gallinas.map(function (p, i) {
            return { im: add(self.add.image(p[0], p[1], "gr-gallina").setOrigin(0.5, 0.9).setDepth(p[1])), x: p[0], y: p[1], hx: p[0], hy: p[1], vx: 0, vy: 0, salto: 0, fase: i, quieto: azar(0.5, 3), susto: 0 };
        });
        this.patos = [];
        if (ESTANQUE && !ESTANQUE.hielo) this.patos = [0, 2.1, 4.2].map(function (f, i) { return { im: add(self.add.image(ESTANQUE.x, ESTANQUE.y, "gr-pato").setDepth(ESTANQUE.y - 100)), a: f, r: 0.55 + i * 0.13, v: 0.25 + i * 0.05, rio: false }; });
        if (RIO) this.patos = [400, 1400, 2500].map(function (x0, i) { return { im: add(self.add.image(x0, rioY(x0), "gr-pato").setDepth(rioY(x0))), x: x0, v: (i % 2 ? -1 : 1) * azar(40, 70), off: azar(-40, 40), rio: true }; });
        this.peces = []; this.tPez = 2;
        this.brillosRio = [];
        if (RIO) for (var b = 0; b < 36; b++) { var bxr = Math.random() * MW; this.brillosRio.push({ im: add(this.img("mota", bxr, rioY(bxr), azar(0.3, 0.55)).setDepth(2).setAlpha(0.7)), x: bxr, off: azar(-semiRio() * 0.7, semiRio() * 0.7), v: azar(50, 90) }); }
        this.mariposas = [];
        if (!MU.nevado) for (b = 0; b < 8; b++) this.mariposas.push({ im: add(this.add.image(0, 0, "gr-mariposa").setDepth(1500).setTint([0xffffff, 0xd0bfff, 0xa5d8ff, 0xffec99][b % 4])), cx: azar(200, MW - 200), cy: azar(200, MH - 200), fase: Math.random() * 6, v: azar(0.3, 0.6) });
        this.nubes = [0, 1, 2, 3].map(function () {
            var g = add(self.add.image(azar(0, MW), azar(0, MH), "nubecita").setDepth(3000).setTint(MU.nubes).setAlpha(0.10));
            g.setScale(azar(5, 8) / kz("nubecita"), azar(3, 4.5) / kz("nubecita"));
            return { im: g, v: azar(20, 40) };
        });
        // copos de nieve (fijos en la pantalla)
        this.copos = [];
        if (MU.nevado) for (b = 0; b < 60; b++) this.copos.push({ im: add(this.img("mota", azar(0, W), azar(0, H), azar(0.25, 0.6)).setScrollFactor(0).setDepth(3500).setAlpha(azar(0.6, 1))), v: azar(40, 90), fase: Math.random() * 6 });
        this.huellas.forEach(function (h) { h.im.destroy(); });
        this.huellas = [];
        this.mapa.setTexture("gr-mapa-" + mu);
    };

    /** Lo que de verdad se ve del lienzo (en coordenadas del juego): ahí van el minimapa y los bordes que desplazan. */
    P.colocarMapa = function () {
        var c = this.game.canvas, r = c ? c.getBoundingClientRect() : null;
        var v = { x0: 0, y0: 0, x1: W, y1: H };
        if (r && r.width > 0) {
            var k = W / r.width;
            v.x0 = Math.max(0, (0 - r.left) * k); v.y0 = Math.max(0, (0 - r.top) * k);
            v.x1 = Math.min(W, (window.innerWidth - r.left) * k); v.y1 = Math.min(H, (window.innerHeight - r.top) * k);
        }
        this.vis = v;
        MAPA.x = Math.round(v.x0 + 24);
        MAPA.y = Math.round(Math.max(120, v.y1 - MAPA.h - 22));
        if (this.mapa) { this.mapa.setPosition(MAPA.x, MAPA.y); this.mapaTxt.setPosition(MAPA.x + MAPA.w / 2, MAPA.y - 4); }
    };

    // ------------------------------------------------------------------ preparar la granja para la demo o el reto

    P.preparar = function (modo, mundo) {
        var self = this;
        this.objs.slice().forEach(function (o) { self.quitarObjeto(o); });
        this.objs = [];
        usarMundo(mundo || "pradera");
        if (this.mundoId !== MU.nombre) this.construirMundo();
        this.cesta.contenido.forEach(function (im) { im.destroy(); });
        this.cesta.contenido = [];
        // una estrella del letrero por cada objeto suave del nivel
        this.estrellas.forEach(function (s) { s.destroy(); });
        var e = int.escena(), total = modo === "reto" && e && e.estadoReto ? int.R.progreso(e.estadoReto).total : 3;
        this.estrellas = [];
        for (var i = 0; i < total; i++) this.estrellas.push(this.img("estrella", GRANERO.x + (i - (total - 1) / 2) * 50, GRANERO.base - 307, 0.38).setDepth(GRANERO.base + 2).setTint(0x8d5a32));
        var k = this.carro;
        k.x = INICIO.x; k.y = INICIO.y; k.vx = k.vy = 0; k.dir = 1; k.dirVis = 1; k.carga = null; k.estado = "libre"; k.objetivo = null; k.sacude = 0; k.agarre = 0; k.lado = 1;
        this.dedo.on = false; this.dedo.arrastre = false;
        this.dedoDemo = null;
        this.modo = modo;
        this.fiesta = 0;
        this.tQuieto = 0;
        this.camModo = "seguir";
        this.cameras.main.centerOn(k.x, k.y - 60);
        this.cameras.main.setZoom(1);
        this.mapa.setVisible(true); this.mapaTxt.setVisible(true);
    };

    function enObstaculo(x, y, m) {
        var i;
        for (i = 0; i < CIRC.length; i++) if (dist(x, y, CIRC[i].x, CIRC[i].y) < CIRC[i].r + m) return true;
        for (i = 0; i < RECT.length; i++) { var r = RECT[i]; if (x > r.x0 - m && x < r.x1 + m && y > r.y0 - m && y < r.y1 + m) return true; }
        if (ESTANQUE) { var ex = (x - ESTANQUE.x) / (ESTANQUE.rx + m), ey = (y - ESTANQUE.y) / (ESTANQUE.ry + m); if (ex * ex + ey * ey < 1) return true; }
        if (RIO && Math.abs(y - rioY(x)) < semiRio() + m) return true;
        return false;
    }
    function enZona(z, x, y, m) { return !!z && x > z.x0 - m && x < z.x1 + m && y > z.y0 - m && y < z.y1 + m; }

    /** Puntos de caída al azar: lejos del granero, separados entre sí, fuera de edificios, agua, campo y flores.
     *  Con río, la mitad cae del otro lado (hay que cruzar un puente). */
    function puntosCaida(n) {
        var pts = [], intentos = 0;
        var cuadrantes = barajar([[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0], [0.5, 1]]);
        while (pts.length < n && intentos < 4000) {
            intentos++;
            var q = cuadrantes[pts.length % cuadrantes.length];
            var x = intentos < 1500 ? azar(180 + q[0] * (MW / 2 - 300), 180 + q[0] * (MW / 2 - 300) + MW / 2 - 60) : azar(180, MW - 180);
            var y = intentos < 1500 ? azar(200 + q[1] * (MH / 2 - 250), 200 + q[1] * (MH / 2 - 250) + MH / 2 - 120) : azar(200, MH - 160);
            x = clamp(x, 180, MW - 180); y = clamp(y, 220, MH - 160);
            if (enObstaculo(x, y, 110) || enZona(CAMPO, x, y, 60) || enZona(FLORES, x, y, 60) || enZona(HUERTO, x, y, 20)) continue;
            if (dist(x, y, ENTREGA.x, ENTREGA.y) < 620) continue;
            // detrás del granero o del silo no se vería
            if (Math.abs(x - GRANERO.x) < 380 && y < GRANERO.base + 40) continue;
            if (Math.abs(x - SILO.x) < 160 && y < SILO.y + 40) continue;
            if (RIO && intentos < 3000 && ladoRio(x, y) !== (pts.length % 2 ? -1 : 1)) continue;
            var lejos = pts.every(function (p) { return dist(p.x, p.y, x, y) > (intentos < 2500 ? 650 : 450); });
            if (!lejos) continue;
            pts.push({ x: x, y: y });
        }
        var fijos = [{ x: 420, y: 1060 }, { x: 2600, y: 1150 }, { x: 1150, y: 1500 }, { x: 2500, y: 820 }, { x: 600, y: 300 }, { x: 2400, y: 1750 }];
        while (pts.length < n) {
            var f = fijos[pts.length % fijos.length];
            if (enObstaculo(f.x, f.y, 60)) f = { x: clamp(f.x + 200, 200, MW - 200), y: clamp(f.y - 200, 220, MH - 160) };
            pts.push(f);
        }
        return pts;
    }

    // ------------------------------------------------------------------ objetos en el mundo

    P.crearObjeto = function (id, x, y) {
        var inf = int.S.objetos[id] || {};
        var key = "obj-" + id;
        if (!this.textures.exists(key)) { console.warn("[Granja] sin dibujo para", id); return null; }
        var o = { id: id, clase: inf.clase, nombre: inf.nombre || id, reaccion: inf.reaccion || (inf.clase === "aspero" ? "lija" : "algodon"),
            color: colorNum(inf.color), x: x, y: y, alto: 0, estado: "cayendo", fase: Math.random() * 6, salto: 0, aplasta: 0, raspa: 0, ping: 0, bloqueo: false, avisado: false, vivo: true };
        o.aro = this.img("aro", x, y, 0.5).setDepth(5).setTint(0xffe066).setAlpha(0);
        o.sombra = this.img("sombra", x, y, 0.6).setDepth(4).setAlpha(0);
        o.im = this.img(key, x, y, 0.46).setOrigin(0.5, 0.85);
        o.para = this.img("gr-paracaidas", x, y, 1).setOrigin(0.5, 1).setAlpha(0);
        this.objs.push(o);
        return o;
    };

    P.quitarObjeto = function (o) {
        if (!o) return;
        o.vivo = false;
        [o.aro, o.sombra, o.im, o.para].forEach(function (im) { try { im.destroy(); } catch (e) { /* ya */ } });
        var i = this.objs.indexOf(o);
        if (i >= 0) this.objs.splice(i, 1);
        if (this.carro && this.carro.carga === o) this.carro.carga = null;
    };

    function info(o, extra) {
        var d = { id: o.id, clase: o.clase, nombre: o.nombre, reaccion: o.reaccion };
        Object.keys(extra || {}).forEach(function (k) { d[k] = extra[k]; });
        return d;
    }

    /** Un objeto baja en paracaídas hasta (x, y); al tocar el suelo rebota, levanta polvo (o nieve) y aparece en el mapa. */
    P.caerObjeto = function (o) {
        var self = this, alto0 = 620;
        o.alto = alto0;
        o.para.setAlpha(1);
        sonar("aparece");
        return this.anim(1150, function (p) {
            o.alto = alto0 * (1 - p);
            o.mece = Math.sin(p * Math.PI * 3) * 0.18 * (1 - p);
        }, "Sine.easeIn").then(function () {
            if (!o.vivo) return;
            o.alto = 0; o.mece = 0;
            o.estado = "suelo";
            o.salto = 1; o.aplasta = 0.35;
            o.ping = 1;
            self.mapaFlash = Math.max(self.mapaFlash, 0.6);
            sonar("cojin");
            self.polvo(o.x, o.y, 10);
            self.onomato("¡Plop!", o.x, o.y - 140, "#ffffff", "#1971c2");
            var pa = o.para, x0 = pa.x, y0 = pa.y;
            o.para = self.add.image(0, 0, "gr-paracaidas").setVisible(false);
            self.anim(1600, function (q) { pa.x = x0 + q * 160; pa.y = y0 - q * 380; pa.rotation = Math.sin(q * 8) * 0.3; pa.setAlpha(1 - q); }, "Sine.easeOut").then(function () { pa.destroy(); });
        });
    };

    P.anim = function (ms, paso, ease) {
        var self = this, o = { p: 0 };
        return new Promise(function (r) {
            self.tweens.add({ targets: o, p: 1, duration: ms, ease: ease || "Sine.easeInOut", onUpdate: function () { paso(o.p); }, onComplete: function () { paso(1); r(); } });
        });
    };

    P.tw = function (c) {
        var self = this;
        return new Promise(function (r) { c.onComplete = r; self.tweens.add(c); });
    };

    /** La caída de los objetos del nivel: la cámara visita cada punto y vuelve a la carretilla. */
    P.lluvia = async function (ids, conCamara) {
        var pts = puntosCaida(ids.length);
        var orden = barajar(ids);
        this.camModo = "fijo";
        for (var i = 0; i < orden.length; i++) {
            var o = this.crearObjeto(orden[i], pts[i].x, pts[i].y);
            if (!o) continue;
            if (conCamara) await this.irCamara(o.x, o.y - 120, 750);
            await this.caerObjeto(o);
            await sleep(conCamara ? 380 : 120);
        }
        if (conCamara) await this.irCamara(this.carro.x, this.carro.y - 60, 900);
        this.camModo = "seguir";
    };

    P.irCamara = function (x, y, ms) {
        var cam = this.cameras.main;
        var sx = clamp(x - W / 2, 0, MW - W), sy = clamp(y - H / 2, 0, MH - H);
        return this.tw({ targets: cam, scrollX: sx, scrollY: sy, duration: ms, ease: "Sine.easeInOut" });
    };

    // ------------------------------------------------------------------ dedo: agarrar y arrastrar la carretilla

    P.mundoDe = function (sx, sy) { var c = this.cameras.main; return { x: sx + c.scrollX, y: sy + c.scrollY }; };

    P.puedeJugar = function () {
        var e = int.escena();
        return this.modo === "reto" && e && e.entradaOn && !e.demoActiva && !this.pausado;
    };

    /** ¿El dedo toca la carretilla? Tolerancia amplia (cubeta, mango, rueda o lo que lleva encima). */
    P.tocaCarro = function (wx, wy) {
        var k = this.carro;
        if (dist(wx, wy, k.x - k.dir * 45, k.y - 45) < 150) return true;
        if (dist(wx, wy, k.x - k.dir * 120, k.y - 30) < 80) return true;
        if (k.carga && dist(wx, wy, k.carga.x, k.carga.y - 50) < 90) return true;
        return false;
    };

    P.bajar = function (p) {
        if (!this.puedeJugar()) return;
        this.tQuieto = 0;
        var d = this.dedo, k = this.carro;
        if (d.on || k.estado !== "libre") return;               // un solo dedo arrastra
        if (p.x >= MAPA.x && p.x <= MAPA.x + MAPA.w && p.y >= MAPA.y && p.y <= MAPA.y + MAPA.h) { this.mapaFlash = 1; return; }
        var w = this.mundoDe(p.x, p.y);
        if (!this.tocaCarro(w.x, w.y)) {
            // tocó el suelo: la carretilla salta y brilla para que la agarren
            k.llamar = 1.2; k.salto = 1;
            emitir("vuelve", {});
            return;
        }
        d.on = true; d.id = p.id; d.sx = p.x; d.sy = p.y; d.x0 = p.x; d.y0 = p.y; d.t0 = this.t;
        d.arrastre = true; d.offX = k.x - w.x; d.offY = k.y - w.y;
        d.toqueCarro = !!k.carga;
        k.objetivo = null;
        k.salto = 0.5;
        sonar("agarrar");
    };

    P.subir = function (p) {
        var d = this.dedo;
        if (!d.on || (d.id != null && p && p.id != null && p.id !== d.id)) return;
        d.on = false;
        d.arrastre = false;
        d.id = null;
        if (!this.puedeJugar()) return;
        var corto = this.t - d.t0 < 0.35 && dist(p.x, p.y, d.x0, d.y0) < 24;
        if (d.toqueCarro && corto) { this.descargar(); return; }
        d.toqueCarro = false;
        sonar("soltar");
    };

    /** Destino automático (pruebas y demo); si cae dentro del granero, va a la puerta. */
    P.fijarObjetivo = function (x, y) {
        var r = RECT[0];
        if (x > r.x0 - 30 && x < r.x1 + 30 && y > r.y0 - 30 && y < r.y1 + 30) { x = ENTREGA.x; y = ENTREGA.y; }
        this.carro.objetivo = { x: x, y: y };
        this.carro.quieto = 0;
    };

    // ------------------------------------------------------------------ carretilla

    P.empujarFuera = function (k) {
        var i, c, d;
        for (i = 0; i < CIRC.length; i++) {
            c = CIRC[i]; d = dist(k.x, k.y, c.x, c.y);
            if (d < c.r + RAD && d > 0.01) { k.x = c.x + (k.x - c.x) / d * (c.r + RAD); k.y = c.y + (k.y - c.y) / d * (c.r + RAD); }
        }
        for (i = 0; i < RECT.length; i++) {
            var r = RECT[i];
            if (k.x > r.x0 - RAD && k.x < r.x1 + RAD && k.y > r.y0 - RAD && k.y < r.y1 + RAD) {
                var dl = k.x - (r.x0 - RAD), dr = (r.x1 + RAD) - k.x, du = k.y - (r.y0 - RAD), dd = (r.y1 + RAD) - k.y, mn = Math.min(dl, dr, du, dd);
                if (mn === dl) k.x = r.x0 - RAD; else if (mn === dr) k.x = r.x1 + RAD; else if (mn === du) k.y = r.y0 - RAD; else k.y = r.y1 + RAD;
            }
        }
        if (ESTANQUE && !ESTANQUE.hielo) {
            var ex = (k.x - ESTANQUE.x) / (ESTANQUE.rx + RAD), ey = (k.y - ESTANQUE.y) / (ESTANQUE.ry + RAD), e = ex * ex + ey * ey;
            if (e < 1 && e > 0.0001) { var f = 1 / Math.sqrt(e); k.x = ESTANQUE.x + (k.x - ESTANQUE.x) * f; k.y = ESTANQUE.y + (k.y - ESTANQUE.y) * f; }
        }
        if (RIO) {
            // el río solo se cruza por los puentes (con barandas a los lados)
            var hw = semiRio(), ry = rioY(k.x), dy = k.y - ry;
            if (Math.abs(dy) < hw + RAD) {
                var pb = puenteEn(k.x);
                if (pb != null) k.x = clamp(k.x, pb - 52, pb + 52);
                else { var lado = k.lado || (dy >= 0 ? 1 : -1); k.y = ry + lado * (hw + RAD); }
            } else if (k.lado != null) k.lado = dy >= 0 ? 1 : -1;
        }
        k.x = clamp(k.x, 70, MW - 70); k.y = clamp(k.y, 140, MH - 50);
    };

    P.actualizarCarro = function (dt) {
        var k = this.carro, t = this.t, d = this.dedo, cam = this.cameras.main;
        var hielo = enHielo(k.x, k.y);
        var arrastra = k.estado === "libre" && d.on && d.arrastre && this.puedeJugar();
        var meta = null;
        if (k.estado === "libre") {
            if (this.dedoDemo && this.dedoDemo.on) meta = { x: this.dedoDemo.x, y: this.dedoDemo.y };
            else if (arrastra) { var w = this.mundoDe(d.sx, d.sy); meta = { x: w.x + d.offX, y: w.y + d.offY }; }
            else if (k.objetivo) meta = k.objetivo;
            if (d.on && d.toqueCarro && (this.t - d.t0 > 0.35 || dist(d.sx, d.sy, d.x0, d.y0) > 24)) d.toqueCarro = false;
        }
        var dvx = 0, dvy = 0, rigidez;
        if (meta) {
            var dx = meta.x - k.x, dy = meta.y - k.y, dd = Math.sqrt(dx * dx + dy * dy);
            if (arrastra) {
                // pegada al dedo: resorte rápido y sin rodeos (el niño la guía); en el hielo resbala
                var v = Math.min(1200, dd * 12);
                if (dd > 2) { dvx = dx / dd * v; dvy = dy / dd * v; }
                rigidez = hielo ? 3 : 24;
            } else if (dd < 14) { k.objetivo = null; rigidez = 6; }
            else {
                var va = Math.min(VEL, dd * 3.2);
                var via = rodear(k.x, k.y, meta.x, meta.y), vx2 = via.x - k.x, vy2 = via.y - k.y, vd = Math.sqrt(vx2 * vx2 + vy2 * vy2) || 1;
                var ux = vx2 / vd, uy = vy2 / vd;
                if (k.rodeo > 0) { var an = k.rodeoLado * 1.25, ca = Math.cos(an), sa = Math.sin(an), rx = ux * ca - uy * sa; uy = ux * sa + uy * ca; ux = rx; }
                dvx = ux * va; dvy = uy * va;
                rigidez = hielo ? 2.5 : 7;
            }
        } else rigidez = hielo ? 0.6 : 4;                    // al soltarla sigue rodando un poquito (en el hielo, mucho)
        if (k.estado === "libre" || k.estado === "auto") {
            var f = 1 - Math.exp(-dt * rigidez);
            k.vx = lerp(k.vx, dvx, f); k.vy = lerp(k.vy, dvy, f);
            var x0 = k.x, y0 = k.y;
            k.x += k.vx * dt; k.y += k.vy * dt;
            this.empujarFuera(k);
            var avance = dist(x0, y0, k.x, k.y);
            // si choca, la velocidad se ajusta a lo que de verdad avanzó (se desliza por el borde, no se pega)
            if (dt > 0) { var rvx = (k.x - x0) / dt, rvy = (k.y - y0) / dt; k.vx = lerp(k.vx, rvx, 0.5); k.vy = lerp(k.vy, rvy, 0.5); }
            k.rodeo = Math.max(0, (k.rodeo || 0) - dt);
            if (meta && !arrastra && avance < 40 * dt) {
                k.quieto += dt;
                if (k.quieto > 0.3 && k.rodeo <= 0) { k.rodeo = 0.7; k.rodeoLado = k.rodeoLado === 1 ? -1 : 1; }
                if (k.quieto > 2.2 && !(this.dedoDemo && this.dedoDemo.on)) { k.objetivo = null; k.quieto = 0; }
            } else if (k.rodeo <= 0) k.quieto = 0;
            k.vel = avance / Math.max(dt, 0.0001);
        } else k.vel = 0;
        // gira de lado con calma (sin parpadeo al moverse en vertical)
        if (k.vx > 70) k.dir = 1; else if (k.vx < -70) k.dir = -1;
        k.dirVis = lerp(k.dirVis, k.dir, 1 - Math.exp(-dt * 10));
        var vel = k.vel || 0;
        k.paso += vel * dt * 0.045;
        k.rueda.rotation += vel * dt / 17 * k.dir;
        if (vel > 60) {
            k.tRueda -= dt;
            if (k.tRueda <= 0) { k.tRueda = hielo ? 0.6 : 0.32; sonar("rueda"); if (!hielo) this.polvo(k.x - k.dir * 30, k.y + 4, 1); }
            this.tQuieto = 0;
        }
        // huellas de la rueda en la nieve
        if (MU.nevado && vel > 30 && !hielo) {
            k.huella += vel * dt;
            if (k.huella > 16) { k.huella = 0; this.huella(k.x, k.y + 2); }
        }
        k.sacude = Math.max(0, k.sacude - dt * 0.9);
        k.salto = Math.max(0, k.salto - dt * 2.2);
        k.agarre = lerp(k.agarre, arrastra || (this.dedoDemo && this.dedoDemo.on) ? 1 : 0, 1 - Math.exp(-dt * 12));
        var bote = Math.abs(Math.sin(k.paso)) * Math.min(1, vel / 200) * 5;
        var sx = (Math.random() - 0.5) * 18 * k.sacude, sy = (Math.random() - 0.5) * 10 * k.sacude;
        var salto = Math.sin(k.salto * Math.PI) * 26;
        var dv = Math.abs(k.dirVis) < 0.12 ? (k.dirVis < 0 ? -0.12 : 0.12) : k.dirVis;
        k.cont.setPosition(k.x + sx, k.y - 17 * 0.66 - bote - salto + sy - k.agarre * 8);
        k.cont.scaleX = 0.66 * dv * (1 + k.agarre * 0.05);
        k.cont.scaleY = 0.66 * (1 + k.agarre * 0.05);
        // agarrada: los mangos se levantan, como cuando se empuja de verdad
        k.cont.rotation = (Math.random() - 0.5) * 0.16 * k.sacude + Math.sin(k.paso * 2) * 0.02 * Math.min(1, vel / 200) + k.agarre * 0.06 * dv + (hielo ? Math.sin(t * 3) * 0.04 : 0);
        k.cont.setDepth(k.y);
        k.llamar = Math.max(0, (k.llamar || 0) - dt);
        var pulC = 0.5 + 0.5 * Math.sin(t * 5), invita = this.puedeJugarODemo() && k.estado === "libre";
        var aroA = invita ? (k.agarre > 0.5 ? 0.75 : 0.3 + 0.35 * pulC + k.llamar * 0.3) : 0;
        k.aro.setPosition(k.x - dv * 45, k.y + 4).setAlpha(aroA).setTint(k.agarre > 0.5 ? 0xffd43b : 0xffa94d)
            .setScale((1.3 + 0.2 * pulC + k.llamar * 0.6) / kz("aro"), (0.55 + 0.08 * pulC + k.llamar * 0.25) / kz("aro"));
        k.sombra.setPosition(k.x - dv * 40, k.y + 2).setScale(1.5 / kz("sombra"), 0.6 / kz("sombra")).setDepth(3).setAlpha(0.45 - k.agarre * 0.12);
        // círculo bajo el dedo mientras arrastra
        if (arrastra) { var wd = this.mundoDe(d.sx, d.sy); this.marcaDedo.setPosition(wd.x, wd.y).setAlpha(0.9).setScale(0.9 + Math.sin(t * 10) * 0.05); }
        else this.marcaDedo.setAlpha(Math.max(0, this.marcaDedo.alpha - dt * 4));
        // la carga viaja en la cubeta
        if (k.carga && k.carga.estado === "carro") {
            var o = k.carga;
            o.x = k.cont.x - dv * 52; o.y = k.cont.y - 50;
            o.alto = 0;
        }
        void cam;
        if (k.estado !== "libre" || !this.puedeJugarODemo()) return;
        // pasar sobre un objeto lo sube; con carga avisa que ya va llena
        for (var i = 0; i < this.objs.length; i++) {
            var ob = this.objs[i];
            if (ob.estado !== "suelo") continue;
            var dd2 = dist(k.x - k.dir * 30, k.y, ob.x, ob.y);
            if (ob.bloqueo) { if (dd2 > 200 || this.t > ob.bloqueoT) ob.bloqueo = false; else continue; }
            if (dd2 < 100) {
                if (!k.carga) { this.cargar(ob); break; }
                if (!ob.avisado) { ob.avisado = true; ob.salto = 1; if (this.modo === "reto") emitir("carroOcupado", info(ob)); }
            } else if (dd2 > 220) ob.avisado = false;
        }
        if (k.carga && k.carga.estado === "carro" && dist(k.x, k.y, ENTREGA.x, ENTREGA.y) < ENTREGA.r) this.entregar();
    };

    P.huella = function (x, y) {
        var im = this.img("mota", x, y, 0.42).setTint(0xa9bfdc).setDepth(2).setAlpha(0.75);
        this.huellas.push({ im: im, t: 0 });
        if (this.huellas.length > 180) { var h = this.huellas.shift(); h.im.destroy(); }
    };

    P.puedeJugarODemo = function () { return this.puedeJugar() || this.modo === "demo"; };

    /** El objeto salta a la cubeta y muestra su textura (se aplasta, raspa…). */
    P.cargar = function (o) {
        var k = this.carro, self = this;
        o.estado = "subiendo";
        k.carga = o;
        k.objetivo = null;
        sonar("agarrar");
        var x0 = o.x, y0 = o.y;
        return this.anim(420, function (p) {
            var tx = k.cont.x - k.dir * 52, ty = k.cont.y - 50;
            o.x = lerp(x0, tx, p); o.y = lerp(y0, ty, p) - Math.sin(p * Math.PI) * 90;
        }).then(function () {
            if (!o.vivo) return;
            o.estado = "carro";
            k.salto = 1;
            if (o.clase === "aspero") { o.raspa = 1; self.granos(o.x, o.y - 40, 8); }
            else { o.aplasta = 0.4; self.motas(o.x, o.y - 40, 6); }
            sonar(o.reaccion, 0.9);
            if (self.modo === "reto") { emitir("toca", info(o)); emitir("carga", info(o)); }
        });
    };

    /** Tocar la carretilla cargada: el objeto se baja a un lado (para elegir otro). */
    P.descargar = function () {
        var k = this.carro, o = k.carga;
        if (!o || o.estado !== "carro" || k.estado !== "libre") return;
        k.carga = null;
        o.estado = "bajando";
        o.bloqueo = true;
        o.bloqueoT = this.t + 2.5;
        sonar("soltar");
        var x0 = o.x, y0 = o.y, x1 = clamp(k.x - k.dir * 150, 120, MW - 120), y1 = clamp(k.y + 30, 200, MH - 120), self = this;
        if (enObstaculo(x1, y1, 30)) { x1 = k.x; y1 = clamp(k.y + 120, 200, MH - 120); }
        if (enObstaculo(x1, y1, 10)) { x1 = k.x; y1 = k.y; }
        this.anim(520, function (p) { o.x = lerp(x0, x1, p); o.y = lerp(y0, y1, p) - Math.sin(p * Math.PI) * 80; }).then(function () {
            if (!o.vivo) return;
            o.estado = "suelo"; o.salto = 1;
            self.polvo(o.x, o.y, 5);
            sonar("cojin");
        });
        emitir("descarga", info(o));
    };

    /** Con carga en la puerta: lo suave salta a la Cesta Nube; lo que raspa sacude la carretilla y cae en la caja. */
    P.entregar = async function () {
        var k = this.carro, o = k.carga;
        if (!o) return;
        k.estado = "entregando";
        k.objetivo = null;
        this.dedo.on = false; this.dedo.arrastre = false; this.dedo.id = null;
        if (this.dedoDemo) this.dedoDemo.on = false;
        var x0 = k.x, y0 = k.y;
        k.dir = ENTREGA.x >= k.x ? 1 : -1;
        k.vx = k.vy = 0;
        await this.anim(420, function (p) { k.x = lerp(x0, ENTREGA.x - k.dir * 20, p); k.y = lerp(y0, ENTREGA.y, p); k.vel = 200; });
        k.vel = 0;
        var demo = this.modo === "demo", e = int.escena();
        var est = demo ? e.estadoDemo : e.estadoReto;
        var r = est ? int.R.evaluar(est, o.id) : { tipo: "ajeno" }, anim;
        if (r.tipo === "acierto") {
            anim = this.aceptar(o, demo);
            if (!demo) emitir("correcto", info(o, { n: r.n, total: r.total, completo: r.completo, anim: anim }));
            await anim;
            if (r.completo && !demo) { this.carro.estado = "fin"; return; }
        } else if (r.tipo === "rechazo") {
            if (demo && this.alRechazoDemo) this.alRechazoDemo();
            anim = this.rechazar(o, demo);
            if (!demo) emitir("incorrecto", info(o, { veces: r.veces, rechazos: r.rechazos, anim: anim }));
            await anim;
        } else {
            k.estado = "libre";
            this.descargar();
        }
        // retrocede un poco para dejar libre la puerta
        k.estado = "auto";
        var bx = k.x, by = k.y;
        await this.anim(500, function (p) { k.x = lerp(bx, bx - 60, p); k.y = lerp(by, by + 150, p); k.vel = 140; });
        k.vel = 0;
        k.estado = "libre";
    };

    P.aceptar = async function (o, demo) {
        var c = this.cesta, x0 = o.x, y0 = o.y;
        var boca = { x: CESTA.x, y: CESTA.base - 94 };
        o.estado = "entrando";
        this.carro.carga = null;
        this.carro.salto = 1;
        await this.anim(700, function (p) {
            var u = 1 - p, ax = (x0 + boca.x) / 2, ay = Math.min(y0, boca.y) - 170;
            o.x = u * u * x0 + 2 * u * p * ax + p * p * boca.x;
            o.y = u * u * y0 + 2 * u * p * ay + p * p * (boca.y + 30);
            o.giro = Math.sin(p * Math.PI) * 0.6;
            if (p > 0.75) o.im.setDepth(GRANERO.base + 2);
        });
        o.giro = 0;
        var dentro = this.img("obj-" + o.id, boca.x, boca.y + 34, 0.28).setOrigin(0.5, 0.85).setDepth(GRANERO.base + 2);
        c.contenido.push(dentro);
        this.quitarObjeto(o);
        c.golpe = 1;
        sonar(demo ? "dingFluff" : "puffYay");
        var ac = (int.S.reto && int.S.reto.acierto) || {};
        this.onomato(demo ? "¡Ding-fluff!" : (ac.onomatopeya || "¡Puff-yay!"), boca.x, boca.y - 150, "#ffffff", "#e8590c");
        this.estrellitas(boca.x, boca.y, 16);
        var st = this.estrellas[Math.min(this.estrellas.length - 1, c.contenido.length - 1)];
        if (st && !demo) { st.setTint(0xffd43b); this.tw({ targets: st, scale: 0.62 / kz("estrella"), duration: 220, yoyo: true, ease: "Back.easeOut" }); this.estrellitas(st.x, st.y, 8); }
        this.festejar(0.8);
        await sleep(650);
    };

    P.rechazar = async function (o, demo) {
        var k = this.carro, c = this.cesta;
        var re = (int.S.reto && int.S.reto.rechazo) || {};
        k.sacude = 1;
        c.sacude = 1;
        c.uy = 1.6;
        sonar("vibrar");
        var tq = setInterval(function () { sonar("traqueteo"); }, 120);
        this.granos(o.x, o.y - 30, 14);
        this.onomato(demo ? "¡Brrr!" : (re.onomatopeya || "¡Brrr!"), k.x, k.y - 190, "#ffffff", "#c2255c");
        this.cameras.main.shake(260, 0.004);
        await sleep(900);
        clearInterval(tq);
        o.estado = "volando";
        k.carga = null;
        var x0 = o.x, y0 = o.y, x1 = CAJA.x + azar(-20, 20), y1 = CAJA.y - 40;
        await this.anim(800, function (p) { o.x = lerp(x0, x1, p); o.y = lerp(y0, y1, p) - Math.sin(p * Math.PI) * 180; o.giro = Math.sin(p * Math.PI) * 1.2; });
        o.giro = 0;
        o.estado = "caja";
        this.cajaBump = 1;
        sonar("cojin");
        this.polvo(CAJA.x, CAJA.y - 20, 6);
        await sleep(250);
    };

    /** La granja entera responde: animales saltan, árboles se sacuden, el molino gira rápido, los muñecos saludan. */
    P.festejar = function (f) {
        this.fiesta = Math.max(this.fiesta, f);
        this.velAspas = 4;
        this.ovejas.forEach(function (s, i) { s.salto = 1 + i * 0.15; });
        this.gallinas.forEach(function (g, i) { g.salto = 1 + i * 0.1; });
        this.arboles.forEach(function (a) { a.sacude = 0.6; });
        this.munecos.forEach(function (m) { m.saludo = 1.5; });
    };

    // ------------------------------------------------------------------ partículas y textos

    P.particula = function (key, x, y, op) {
        var im = this.img(key, x, y, op.s || 0.5).setDepth(op.depth || 2500);
        if (op.tinte != null) im.setTint(op.tinte);
        this.parts.push({ im: im, vx: op.vx || 0, vy: op.vy || 0, g: op.g || 0, t: 0, vida: op.vida || 1, giro: op.giro || 0 });
    };
    P.polvo = function (x, y, n) {
        var col = MU.nevado ? 0xffffff : 0xe2bf8a;
        for (var i = 0; i < n; i++) this.particula("mota", x + azar(-20, 20), y, { s: azar(0.4, 0.8), tinte: col, vx: azar(-90, 90), vy: azar(-70, -20), g: 40, vida: azar(0.5, 0.9), depth: y + 1 });
    };
    P.motas = function (x, y, n) {
        for (var i = 0; i < n; i++) this.particula("mota", x, y, { s: azar(0.3, 0.55), tinte: 0xffffff, vx: azar(-120, 120), vy: azar(-150, -40), g: -20, vida: 1 });
    };
    P.granos = function (x, y, n) {
        for (var i = 0; i < n; i++) this.particula("grano", x, y, { s: 0.7, tinte: [0x8a5a2b, 0x5c3d1e, 0xa47148][i % 3], vx: azar(-180, 180), vy: azar(-220, -60), g: 700, vida: 0.9, giro: azar(-6, 6) });
    };
    P.estrellitas = function (x, y, n) {
        var cols = [0xff6b6b, 0xffd43b, 0x69db7c, 0x4dabf7, 0xb197fc, 0xf783ac];
        for (var i = 0; i < n; i++) this.particula(i % 2 ? "estrella" : "chispa", x, y, { s: azar(0.3, 0.5), tinte: cols[i % cols.length], vx: azar(-260, 260), vy: azar(-320, -80), g: 260, vida: 1.3, giro: azar(-5, 5) });
    };
    P.onomato = function (texto, x, y, color, borde) {
        var tx = this.add.text(x, y, texto, { fontFamily: FUENTE, fontSize: "44px", fontStyle: "bold", color: color, stroke: borde, strokeThickness: 9 }).setOrigin(0.5).setDepth(4000).setScale(0.3);
        var self = this;
        this.tw({ targets: tx, scale: 1, duration: 300, ease: "Back.easeOut" }).then(function () {
            return self.tw({ targets: tx, y: y - 60, alpha: 0, duration: 900, delay: 500 });
        }).then(function () { tx.destroy(); });
    };

    /** Un pez salta del río cerca de la cámara (y vuelve a caer con un chapuzón). */
    P.saltaPez = function () {
        var cam = this.cameras.main, x0 = clamp(cam.scrollX + azar(100, W - 100), 60, MW - 60), y0 = rioY(x0) + azar(-30, 30), dir = Math.random() < 0.5 ? -1 : 1, self = this;
        var pez = this.add.image(x0, y0, "gr-pez").setDepth(y0 + 1).setFlipX(dir < 0);
        this.particula("aro", x0, y0, { s: 0.3, tinte: 0xffffff, vida: 0.7, depth: y0 });
        this.anim(900, function (p) { pez.x = x0 + dir * p * 120; pez.y = y0 - Math.sin(p * Math.PI) * 110; pez.rotation = dir * (p - 0.5) * 1.6; }, "Linear").then(function () {
            for (var i = 0; i < 5; i++) self.particula("mota", pez.x, pez.y, { s: 0.3, tinte: 0xd0ebff, vx: azar(-80, 80), vy: azar(-140, -60), g: 400, vida: 0.6, depth: pez.y + 1 });
            self.particula("aro", pez.x, pez.y, { s: 0.35, tinte: 0xffffff, vida: 0.7, depth: pez.y });
            pez.destroy();
        });
    };

    // ------------------------------------------------------------------ cuadro a cuadro

    P.update = function (time, deltaMs) {
        if (this.pausado) return;
        var dt = Math.min(0.05, deltaMs / 1000), self = this;
        this.t += dt;
        var t = this.t, k = this.carro, cam = this.cameras.main, d = this.dedo;
        if (this.modo === "reto" && !this.puedeJugar()) { d.on = false; d.arrastre = false; }
        this.actualizarCarro(dt);

        // cámara
        if (this.camModo === "seguir") {
            var v = this.vis;
            if (d.on && d.arrastre && this.puedeJugar()) {
                // arrastrando: la granja se desplaza cuando el dedo se acerca al borde de lo que se ve
                var bx = 170, by = 130, ex = 0, ey = 0;
                if (d.sx < v.x0 + bx) ex = -(1 - (d.sx - v.x0) / bx); else if (d.sx > v.x1 - bx) ex = 1 - (v.x1 - d.sx) / bx;
                if (d.sy < v.y0 + by) ey = -(1 - (d.sy - v.y0) / by); else if (d.sy > v.y1 - by) ey = 1 - (v.y1 - d.sy) / by;
                cam.scrollX = clamp(cam.scrollX + clamp(ex, -1, 1) * 720 * dt, 0, MW - W);
                cam.scrollY = clamp(cam.scrollY + clamp(ey, -1, 1) * 560 * dt, 0, MH - H);
            } else {
                // suelta: zona muerta; la cámara acompaña cuando la carretilla se acerca al borde
                var fz = 1 - Math.exp(-dt * 4), mx = 360, myA = 230, myB = 200;
                var tx = cam.scrollX, ty = cam.scrollY, px = k.x - cam.scrollX, py = k.y - 50 - cam.scrollY;
                if (px < v.x0 + mx) tx = k.x - v.x0 - mx; else if (px > v.x1 - mx) tx = k.x - (v.x1 - mx);
                if (py < v.y0 + myA) ty = k.y - 50 - v.y0 - myA; else if (py > v.y1 - myB) ty = k.y - 50 - (v.y1 - myB);
                cam.scrollX = lerp(cam.scrollX, clamp(tx, 0, MW - W), fz);
                cam.scrollY = lerp(cam.scrollY, clamp(ty, 0, MH - H), fz);
            }
        }

        // objetos: aro que late, salto, textura
        this.objs.forEach(function (o) {
            o.salto = Math.max(0, o.salto - dt * 1.8);
            o.aplasta = Math.max(0, o.aplasta - dt * 0.8);
            o.raspa = Math.max(0, o.raspa - dt * 1.2);
            o.ping = Math.max(0, o.ping - dt * 0.6);
            var hop = Math.abs(Math.sin(o.salto * Math.PI * 2)) * 30 * o.salto;
            var sq = Math.sin(t * 22) * o.aplasta * 0.5;
            var rs = (Math.random() - 0.5) * 10 * o.raspa;
            var base = o.estado === "caja" || o.estado === "carro" ? 0.34 : 0.46;
            var s = base / kz("obj-" + o.id);
            var resp = o.estado === "suelo" ? Math.sin(t * 2.4 + o.fase) * 0.03 : 0;
            o.im.setPosition(o.x + rs, o.y - o.alto - hop);
            o.im.setScale(s * (1 + sq), s * (1 - sq + resp));
            o.im.rotation = (o.giro || 0) + (o.mece || 0) + (o.estado === "suelo" ? Math.sin(t * 1.6 + o.fase) * 0.05 : 0);
            if (o.estado === "carro") o.im.setDepth(k.y + 2);
            else if (o.estado === "caja") o.im.setDepth(CAJA.y + 1);
            else if (o.estado !== "entrando") o.im.setDepth(o.y + 1);
            o.para.setPosition(o.x, o.y - o.alto - 70).setRotation(o.mece || 0);
            o.para.setDepth(o.y + 2);
            var enSuelo = o.estado === "suelo" || o.estado === "cayendo";
            o.sombra.setPosition(o.x, o.y + 2).setAlpha(enSuelo ? 0.45 * (1 - Math.min(1, o.alto / 700) * 0.7) : 0).setScale((0.8 - Math.min(1, o.alto / 700) * 0.5) / kz("sombra"));
            var pul = 0.5 + 0.5 * Math.sin(t * 4 + o.fase);
            o.aro.setPosition(o.x, o.y + 4).setAlpha(o.estado === "suelo" ? 0.35 + 0.4 * pul : 0).setScale((0.55 + 0.15 * pul + o.ping * 1.2) / kz("aro"), (0.3 + 0.08 * pul + o.ping * 0.6) / kz("aro"));
            if (o.estado === "suelo" && Math.random() < dt * 1.5) self.particula("chispa", o.x + azar(-40, 40), o.y - azar(40, 110), { s: 0.3, tinte: 0xffe066, vy: -40, vida: 0.8, depth: o.y + 3 });
        });

        // la cesta de la puerta: golpe al recibir, tiembla al rechazar, carita
        var c = this.cesta;
        c.golpe = Math.max(0, c.golpe - dt * 2.5);
        c.sacude = Math.max(0, c.sacude - dt * 1.1);
        c.uy = Math.max(0, (c.uy || 0) - dt);
        var sxC = 1 + Math.sin(c.golpe * Math.PI * 3) * 0.08 * c.golpe, syC = 1 - Math.sin(c.golpe * Math.PI * 3) * 0.1 * c.golpe;
        var shC = (Math.random() - 0.5) * 12 * c.sacude;
        var ks = CESTA.s / kz("cestaNubeAtras");
        [this.cestaAtras, this.cestaFrente].forEach(function (im) { im.setScale(ks * sxC, ks * syC).setPosition(CESTA.x + shC, CESTA.base); });
        var nC = c.contenido.length;
        c.contenido.forEach(function (im, i) { im.x = CESTA.x + (i - (nC - 1) / 2) * 42 + shC; im.y = CESTA.base - 60 + Math.sin(t * 2.2 + i) * 2; });
        var cg = this.cara, fy = CESTA.base - 40 * syC;
        cg.clear();
        cg.fillStyle(0x4c2a85, 1); cg.fillCircle(CESTA.x - 26 + shC, fy, 5); cg.fillCircle(CESTA.x + 26 + shC, fy, 5);
        cg.fillStyle(0xffa8c5, 0.8); cg.fillCircle(CESTA.x - 44 + shC, fy + 10, 7); cg.fillCircle(CESTA.x + 44 + shC, fy + 10, 7);
        cg.lineStyle(4, 0x4c2a85, 1); cg.beginPath();
        if (c.uy > 0) cg.arc(CESTA.x + shC, fy + 22, 9, Math.PI + 0.3, -0.3, false); else cg.arc(CESTA.x + shC, fy + 8, 10, 0.2, Math.PI - 0.2, false);
        cg.strokePath();

        this.dibujarGuia(dt);

        this.cajaBump = Math.max(0, this.cajaBump - dt * 2);
        this.caja.setScale(1 + Math.sin(this.cajaBump * Math.PI * 3) * 0.06 * this.cajaBump, 1 - Math.sin(this.cajaBump * Math.PI * 3) * 0.08 * this.cajaBump);

        // lo que tapa a la carretilla (o a un objeto caído) se vuelve transparente
        this.tapan.forEach(function (q) {
            var tapa = k.y < q.y && k.y > q.y - q.alto && Math.abs(k.x - q.x) < q.ancho;
            if (!tapa) self.objs.forEach(function (o) { if (o.estado === "suelo" && o.y < q.y && o.y > q.y - q.alto && Math.abs(o.x - q.x) < q.ancho) tapa = true; });
            q.im.setAlpha(lerp(q.im.alpha, tapa ? 0.45 : 1, 1 - Math.exp(-dt * 8)));
        });
        if (this.aspas && this.molinoIm) {
            this.aspas.setAlpha(this.molinoIm.alpha);
            this.velAspas = lerp(this.velAspas, 0.6, 1 - Math.exp(-dt * 0.6));
            this.aspas.rotation += this.velAspas * dt;
        }

        // fondo vivo
        this.fiesta = Math.max(0, this.fiesta - dt * 0.4);
        this.arboles.forEach(function (a) { a.sacude = Math.max(0, a.sacude - dt); a.im.rotation = Math.sin(t * 1.1 + a.fase) * 0.025 + Math.sin(t * 14) * 0.04 * a.sacude; });
        this.plantas.forEach(function (m) {
            var dx = m.x - k.x, dd = Math.abs(dx) + Math.abs(m.y - k.y) * 0.8;
            var obj = dd < 110 ? (dx >= 0 ? m.amp : -m.amp) * (1 - dd / 110) : 0;
            m.lean = lerp(m.lean, obj, 1 - Math.exp(-dt * 8));
            m.im.rotation = m.lean + Math.sin(t * 1.8 + m.fase + m.x * 0.004) * 0.05 * (m.amp / 0.55);
        });
        this.munecos.forEach(function (m) {
            if (dist(m.x, m.y, k.x, k.y) < 260 && (k.vel || 0) > 40 && m.saludo <= 0) { m.saludo = 1.4; self.particula("chispa", m.x, m.y - 200, { s: 0.4, tinte: 0xa5d8ff, vy: -60, vida: 0.9, depth: m.y + 2 }); }
            m.saludo = Math.max(0, m.saludo - dt);
            m.im.rotation = Math.sin(t * 9 + m.fase) * 0.08 * Math.min(1, m.saludo);
        });
        this.ovejas.forEach(function (s) {
            var cercaC = dist(s.x, s.y, k.x, k.y) < 380 && (k.vel || 0) > 60;
            if (cercaC && s.salto <= 0 && Math.random() < dt * 1.2) s.salto = 1;
            s.salto = Math.max(0, s.salto - dt * 1.6);
            s.quieto -= dt;
            if (s.quieto <= 0) { s.quieto = azar(2, 5); s.hx = clamp(s.x + azar(-120, 120), CORRAL.x0 + 60, CORRAL.x1 - 60); s.hy = clamp(s.y + azar(-80, 80), CORRAL.y0 + 90, CORRAL.y1 - 30); }
            var dx2 = s.hx - s.x; s.x += clamp(dx2, -30 * dt, 30 * dt); s.y += clamp(s.hy - s.y, -20 * dt, 20 * dt);
            if (Math.abs(dx2) > 2) s.dir = dx2 > 0 ? 1 : -1;
            var hp = Math.abs(Math.sin(Math.min(1, s.salto) * Math.PI * 2)) * 26 * Math.min(1, s.salto);
            s.im.setPosition(s.x, s.y - hp - Math.abs(Math.sin(t * 3 + s.fase)) * 2).setDepth(s.y).setFlipX(s.dir < 0);
        });
        this.gallinas.forEach(function (g) {
            var dk = dist(g.x, g.y, k.x, k.y);
            if (dk < 170 && (k.vel || 0) > 40) { var ux = (g.x - k.x) / (dk || 1), uy = (g.y - k.y) / (dk || 1); g.vx = ux * 260; g.vy = uy * 200; if (g.susto <= 0) { g.susto = 1.2; g.salto = 1; } }
            g.susto = Math.max(0, g.susto - dt);
            g.quieto -= dt;
            if (g.quieto <= 0 && g.susto <= 0) { g.quieto = azar(1, 3); var a = Math.random() * Math.PI * 2; g.vx = Math.cos(a) * 50; g.vy = Math.sin(a) * 35; if (dist(g.x, g.y, g.hx, g.hy) > 220) { g.vx = (g.hx - g.x) * 0.3; g.vy = (g.hy - g.y) * 0.3; } }
            g.x += g.vx * dt; g.y += g.vy * dt;
            g.vx *= Math.exp(-dt * (g.susto > 0 ? 1.5 : 2.5)); g.vy *= Math.exp(-dt * (g.susto > 0 ? 1.5 : 2.5));
            var tmp = { x: g.x, y: g.y }; self.empujarFuera(tmp); g.x = tmp.x; g.y = tmp.y;
            g.salto = Math.max(0, g.salto - dt * 2);
            if (Math.abs(g.vx) > 5) g.im.setFlipX(g.vx < 0);
            var picoteo = Math.abs(g.vx) + Math.abs(g.vy) < 8 ? Math.max(0, Math.sin(t * 5 + g.fase)) * 0.25 : 0;
            var hp2 = Math.abs(Math.sin(g.salto * Math.PI * 2)) * 22 * g.salto;
            g.im.setPosition(g.x, g.y - hp2 - Math.abs(Math.sin(t * 12 + g.fase)) * Math.min(1, (Math.abs(g.vx) + Math.abs(g.vy)) / 60) * 4).setDepth(g.y);
            g.im.rotation = (g.im.flipX ? -1 : 1) * picoteo;
        });
        this.patos.forEach(function (p) {
            var px, py;
            if (p.rio) {
                if (dist(p.x, rioY(p.x), k.x, k.y) < 260) p.x += p.v * 2 * dt;
                p.x += p.v * dt;
                if (p.x > MW + 60) p.x = -60; if (p.x < -60) p.x = MW + 60;
                px = p.x; py = rioY(p.x) + p.off;
                p.im.setFlipX(p.v < 0);
            } else {
                var dk = dist(ESTANQUE.x + Math.cos(p.a) * ESTANQUE.rx * p.r, ESTANQUE.y + Math.sin(p.a) * ESTANQUE.ry * p.r, k.x, k.y);
                p.a += dt * p.v * (dk < 300 ? 3 : 1);
                px = ESTANQUE.x + Math.cos(p.a) * ESTANQUE.rx * p.r; py = ESTANQUE.y + Math.sin(p.a) * ESTANQUE.ry * p.r;
                p.im.setFlipX(Math.sin(p.a) > 0);
            }
            p.im.setPosition(px, py + Math.sin(t * 3 + px * 0.01) * 2).setDepth(py);
            if (Math.random() < dt * 0.8) self.particula("aro", px, py + 8, { s: 0.2, tinte: 0xffffff, vida: 0.8, depth: py - 1 });
        });
        if (RIO) {
            this.brillosRio.forEach(function (b) { b.x += b.v * dt; if (b.x > MW + 20) b.x = -20; b.im.setPosition(b.x, rioY(b.x) + b.off).setAlpha(0.35 + 0.35 * Math.sin(t * 3 + b.off)); });
            this.tPez -= dt;
            if (this.tPez <= 0) { this.tPez = azar(1.6, 3.2); this.saltaPez(); }
        }
        this.mariposas.forEach(function (m) {
            m.fase += dt * m.v;
            var mx = m.cx + Math.sin(m.fase * 1.3) * 160, my = m.cy + Math.sin(m.fase * 2.1) * 90;
            if (dist(mx, my, k.x, k.y - 60) < 150) { m.cx += (m.cx - k.x) * dt; m.cy += (m.cy - k.y) * dt; }
            m.im.setPosition(mx, my - 80).setScale(Math.abs(Math.sin(t * 14 + m.fase)) * 0.9 + 0.2, 1);
        });
        this.copos.forEach(function (cp) {
            cp.im.y += cp.v * dt; cp.im.x += Math.sin(t * 1.5 + cp.fase) * 20 * dt;
            if (cp.im.y > H + 10) { cp.im.y = -10; cp.im.x = azar(0, W); }
        });
        for (var hh = this.huellas.length - 1; hh >= 0; hh--) {
            var hu = this.huellas[hh]; hu.t += dt;
            if (hu.t > 8) { hu.im.destroy(); this.huellas.splice(hh, 1); } else hu.im.setAlpha(0.75 * (1 - hu.t / 8));
        }
        this.nubes.forEach(function (n) { n.im.x += n.v * dt; if (n.im.x > MW + 500) { n.im.x = -500; n.im.y = azar(0, MH); } });
        if (this.fiesta > 0.05 && Math.random() < dt * 14 * this.fiesta) {
            var cols = [0xff6b6b, 0xffd43b, 0x69db7c, 0x4dabf7, 0xb197fc];
            this.particula("confeti", GRANERO.x + azar(-60, 60), GRANERO.base - 420, { s: azar(0.6, 1), tinte: cols[Math.floor(Math.random() * cols.length)], vx: azar(-220, 220), vy: azar(-300, -100), g: 300, vida: 1.8, giro: azar(-8, 8) });
        }

        // ayuda automática: la flecha, el mapa y la carretilla llaman la atención; los objetos saltan
        if (this.puedeJugar() && k.estado === "libre" && !d.on) {
            this.tQuieto += dt;
            var e = int.escena();
            if (e.ayudaAuto && this.tQuieto * 1000 > (Number(int.S.juego.ayudaMs) || 9000)) {
                this.tQuieto = 0;
                this.ayudaPulso = 1.5;
                this.mapaFlash = 1.5;
                this.objs.forEach(function (o) { if (o.estado === "suelo") { o.salto = 1; o.ping = 1; } });
                k.salto = 1; k.llamar = 1.5;
                emitir("ayuda", { progreso: e.estadoReto ? int.R.progreso(e.estadoReto) : null });
            }
        } else this.tQuieto = 0;
        this.ayudaPulso = Math.max(0, this.ayudaPulso - dt);

        for (var i = this.parts.length - 1; i >= 0; i--) {
            var p = this.parts[i];
            p.t += dt;
            if (p.t >= p.vida) { p.im.destroy(); this.parts.splice(i, 1); continue; }
            p.vy += p.g * dt; p.im.x += p.vx * dt; p.im.y += p.vy * dt; p.im.rotation += p.giro * dt;
            p.im.setAlpha(1 - p.t / p.vida);
        }

        this.tMapa -= dt;
        if (this.tMapa <= 0) { this.tMapa = 0.5; this.colocarMapa(); }
        this.dibujarMapa(dt);
    };

    /** Meta actual: con carga, el granero; sin carga, el objeto más cercano (cualquiera: no dice cuál es el correcto). */
    P.meta = function () {
        var k = this.carro;
        if (k.carga) return { x: ENTREGA.x, y: ENTREGA.y, granero: true };
        var mejor = null, md = 1e9;
        this.objs.forEach(function (o) { if (o.estado !== "suelo") return; var d = dist(k.x, k.y, o.x, o.y); if (d < md) { md = d; mejor = o; } });
        return mejor ? { x: mejor.x, y: mejor.y } : null;
    };

    P.dibujarGuia = function () {
        var k = this.carro, m = this.meta(), t = this.t;
        var activo = (this.modo === "reto" || this.modo === "demo") && k.estado === "libre" && m;
        if (!activo) { this.flecha.setAlpha(0); this.marcaMeta.setAlpha(0); return; }
        var d = dist(k.x, k.y, m.x, m.y);
        // la flecha señala por dónde ir: rodeando lo que estorba (y hacia un puente si hay que cruzar el río)
        var via = rodear(k.x, k.y, m.x, m.y), dx = via.x - k.x, dy = via.y - k.y, dv = Math.sqrt(dx * dx + dy * dy) || 1;
        var pul = 0.5 + 0.5 * Math.sin(t * 6), extra = this.ayudaPulso > 0 ? 0.4 * Math.sin(t * 16) : 0;
        if (d > 210) {
            var ux = dx / dv, uy = dy / dv, r = 135 + pul * 14;
            var ang = Math.atan2(uy, ux), prev = this.flecha.rotation, delta = Math.atan2(Math.sin(ang - prev), Math.cos(ang - prev));
            this.flecha.setPosition(k.x + ux * r, k.y + uy * r * 0.8 - 6).setRotation(prev + delta * 0.25).setAlpha(0.95).setScale(0.8 + pul * 0.1 + extra).setDepth(6);
        } else this.flecha.setAlpha(0);
        if (m.granero) this.marcaMeta.setPosition(ENTREGA.x, ENTREGA.y).setAlpha(0.35 + 0.4 * pul).setScale((2.4 + pul * 0.4) / kz("aro"), (1 + pul * 0.2) / kz("aro"));
        else this.marcaMeta.setAlpha(0);
    };

    P.dibujarMapa = function (dt) {
        var g = this.mapaG, m = 12, sx = (MAPA.w - 2 * m) / MW, sy = (MAPA.h - 2 * m) / MH, t = this.t, k = this.carro, cam = this.cameras.main;
        var X = function (x) { return MAPA.x + m + x * sx; }, Y = function (y) { return MAPA.y + m + y * sy; };
        g.clear();
        this.mapaFlash = Math.max(0, this.mapaFlash - dt);
        if (this.mapaFlash > 0) { g.lineStyle(6, 0xffe066, Math.min(1, this.mapaFlash) * (0.5 + 0.5 * Math.sin(t * 14))); g.strokeRoundedRect(MAPA.x - 3, MAPA.y - 3, MAPA.w + 6, MAPA.h + 6, 20); }
        g.lineStyle(2, MU.nevado ? 0x5c7cfa : 0xffffff, 0.8); g.strokeRect(X(cam.scrollX), Y(cam.scrollY), W * sx, H * sy);
        if (k.carga) { g.lineStyle(3, 0xffd43b, 0.5 + 0.5 * Math.sin(t * 6)); g.strokeCircle(X(GRANERO.x), Y(GRANERO.base - 30), 22); }
        this.objs.forEach(function (o) {
            if (o.estado !== "suelo" && o.estado !== "bajando") return;
            var pul = 0.5 + 0.5 * Math.sin(t * 5 + o.fase);
            g.fillStyle(0xffffff, 1); g.fillCircle(X(o.x), Y(o.y), 7);
            g.lineStyle(1.5, 0x495057, 1); g.strokeCircle(X(o.x), Y(o.y), 7);
            g.fillStyle(o.color, 1); g.fillCircle(X(o.x), Y(o.y), 5);
            g.lineStyle(2, 0xe8590c, 0.4 + 0.6 * pul); g.strokeCircle(X(o.x), Y(o.y), 8 + pul * 2 + o.ping * 5);
        });
        g.fillStyle(0x5c3d1e, 1); g.fillCircle(X(k.x), Y(k.y), 8);
        g.fillStyle(0xff922b, 1); g.fillCircle(X(k.x), Y(k.y), 6);
        if (k.carga) { g.fillStyle(k.carga.color || 0xffffff, 1); g.fillCircle(X(k.x), Y(k.y) - 1, 3); }
    };

    // ------------------------------------------------------------------ demo (con la mano del tutorial)

    P.esperaDemo = function (ms) {
        var e = int.escena(), t0 = Date.now();
        return new Promise(function (r) { var tic = function () { if (e.demoCancel || Date.now() - t0 >= ms) r(); else setTimeout(tic, 60); }; tic(); });
    };

    /** La mano se posa sobre la carretilla y la arrastra hacia (x, y) del mundo hasta que se cumpla `hasta()`. */
    P.dedoHasta = async function (mano, x, y, hasta, tope) {
        var cam = this.cameras.main, e = int.escena(), t0 = Date.now(), k = this.carro;
        mano(k.x - k.dir * 45 - cam.scrollX, k.y - 55 - cam.scrollY, "viaja");
        await this.esperaDemo(500);
        this.dedoDemo = { on: true, x: x, y: y };
        while (!e.demoCancel && !hasta() && Date.now() - t0 < tope) {
            mano(k.x - k.dirVis * 45 - cam.scrollX, k.y - 55 - cam.scrollY, "presiona");
            await sleep(50);
        }
        if (this.dedoDemo) this.dedoDemo.on = false;
    };

    P.demo = async function (mano, op, D) {
        var self = this, e = int.escena(), k = this.carro, cam = this.cameras.main;
        this.alRechazoDemo = function () { if (op && op.alRechazo) op.alRechazo(); };
        var ids = [(D.suaves || [])[0], D.aspero].filter(Boolean);
        var pts = [{ x: INICIO.x - 360, y: INICIO.y + 70 }, { x: INICIO.x + 420, y: INICIO.y + 90 }];
        var objs = ids.map(function (id, i) { return self.crearObjeto(id, pts[i].x, pts[i].y); }).filter(Boolean);
        this.camModo = "seguir";
        for (var i = 0; i < objs.length && !e.demoCancel; i++) { this.caerObjeto(objs[i]); await this.esperaDemo(500); }
        await this.esperaDemo(1100);
        for (i = 0; i < objs.length && !e.demoCancel; i++) {
            var o = objs[i];
            if (!o.vivo) continue;
            o.salto = 1; o.ping = 1;
            await this.esperaDemo(500);
            await this.dedoHasta(mano, o.x, o.y - 10, function () { return k.carga === o; }, 6000);
            await this.esperaDemo(900);
            if (e.demoCancel) break;
            await this.dedoHasta(mano, ENTREGA.x, ENTREGA.y, function () { return k.estado !== "libre"; }, 6000);
            mano(ENTREGA.x - cam.scrollX, ENTREGA.y - 120 - cam.scrollY, "viaja");
            var t0 = Date.now();
            while (!e.demoCancel && k.estado !== "libre" && Date.now() - t0 < 6000) await sleep(80);
            await this.esperaDemo(500);
        }
        if (!e.demoCancel) { this.mapaFlash = 2; mano(MAPA.x + MAPA.w / 2, MAPA.y + MAPA.h / 2, "viaja"); await this.esperaDemo(1800); }
        this.alRechazoDemo = null;
        this.dedoDemo = null;
    };

    // ------------------------------------------------------------------ transiciones entre el interior y la granja

    function velo(esc, a, ms) {
        if (!esc.__velo) esc.__velo = esc.add.rectangle(W / 2, H / 2, W, H, 0x2b1408).setScrollFactor(0).setDepth(9999).setAlpha(0);
        return new Promise(function (r) { esc.tweens.add({ targets: esc.__velo, alpha: a, duration: ms, onComplete: r }); });
    }

    function asegurarGranja(juego) {
        if (granja) return Promise.resolve(granja);
        return new Promise(function (r) {
            listoR = function () { r(granja); };
            juego.scene.run("granja");
        });
    }

    var API = {
        Escena: Granja,
        mundos: Object.keys(MUNDOS),
        conectar: function (i) { int = i; },
        escena: function () { return granja; },
        /** Sale del interior a la granja `mundo` (la cámara sale por la puerta del granero). */
        abrir: async function (modo, mundo) {
            var e = int.escena(), juego = int.juego();
            await velo(e, 1, 380);
            usarMundo(mundo || "pradera");
            var g = await asegurarGranja(juego);
            juego.scene.run("granja");
            juego.scene.sleep(int.claveEscena);
            g.preparar(modo, mundo);
            g.velo.setAlpha(1);
            var cam = g.cameras.main;
            cam.setZoom(1.7);
            cam.centerOn(ENTREGA.x, GRANERO.base - 120);
            g.camModo = "fijo";
            sonar("abrir");
            g.tweens.add({ targets: g.velo, alpha: 0, duration: 420 });
            await g.tw({ targets: cam, zoom: 1, duration: 1100, ease: "Sine.easeInOut" });
            await g.irCamara(g.carro.x, g.carro.y - 60, 600);
            g.camModo = "seguir";
            e.__velo.setAlpha(0);
            return g;
        },
        /** Vuelve al interior: la cámara entra por la puerta del granero. */
        cerrar: async function () {
            var g = granja, juego = int.juego(), e = int.escena();
            if (!g || !juego.scene.isActive("granja")) return;
            g.camModo = "fijo";
            g.mapa.setVisible(false); g.mapaTxt.setVisible(false); g.mapaG.clear();
            var cam = g.cameras.main;
            await g.irCamara(ENTREGA.x, GRANERO.base - 120, 600);
            g.tweens.add({ targets: g.velo, alpha: 1, duration: 500 });
            await g.tw({ targets: cam, zoom: 1.8, duration: 650, ease: "Sine.easeIn" });
            g.modo = "nada";
            juego.scene.run(int.claveEscena);
            juego.scene.sleep("granja");
            cam.setZoom(1);
            if (e.__velo) e.__velo.setAlpha(1);
            await velo(e, 0, 450);
        },
        lluvia: function (ids) { return granja ? granja.lluvia(ids, true) : Promise.resolve(); },
        pausar: function (on) { if (!granja) return; granja.pausado = !!on; if (on) granja.tweens.pauseAll(); else granja.tweens.resumeAll(); },
        activa: function () { return !!(granja && int && int.juego().scene.isActive("granja")); },
        /** Pruebas: lleva la carretilla hasta el objeto `id` y luego al granero (con destino automático). */
        probar: {
            objetos: function () { return granja ? granja.objs.map(function (o) { return { id: o.id, estado: o.estado, x: Math.round(o.x), y: Math.round(o.y) }; }) : []; },
            carro: function () { var k = granja.carro; return { x: Math.round(k.x), y: Math.round(k.y), estado: k.estado, carga: k.carga ? k.carga.id : null, mundo: MU.nombre }; },
            ir: function (x, y) { granja.fijarObjetivo(x, y); },
            recoger: async function (id) {
                var o = granja.objs.filter(function (q) { return q.id === id && q.estado === "suelo"; })[0];
                if (!o) return false;
                var t0 = Date.now();
                while (granja.carro.carga !== o && Date.now() - t0 < 25000) { if (granja.carro.estado === "libre") granja.fijarObjetivo(o.x, o.y); await sleep(100); }
                await sleep(600);
                return granja.carro.carga === o;
            },
            entregar: async function () {
                var k = granja.carro, t0 = Date.now();
                while (k.estado === "libre" && k.carga && Date.now() - t0 < 25000) { granja.fijarObjetivo(ENTREGA.x, ENTREGA.y); await sleep(100); }
                while (k.estado !== "libre" && k.estado !== "fin" && Date.now() - t0 < 30000) await sleep(100);
            },
            llevar: async function (id) { var ok = await API.probar.recoger(id); if (ok) await API.probar.entregar(); return ok; },
            tocarCarro: function () { granja.dedo.toqueCarro = true; granja.descargar(); }
        }
    };
    global.EscenaGranja = API;
})(typeof window !== "undefined" ? window : globalThis);
