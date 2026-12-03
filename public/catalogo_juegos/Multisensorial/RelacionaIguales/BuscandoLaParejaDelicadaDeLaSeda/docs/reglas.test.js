/* Prueba de ReglasPareja (Seda, § 12): node docs/reglas.test.js (desde la carpeta del paquete o con la ruta completa). */
"use strict";
var path = require("path"), fs = require("fs");
var R = require(path.join(__dirname, "..", "reglas.js"));
var cfg = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "config.json"), "utf8"));
var F = cfg.objetos, G = cfg.grupos, fallos = 0;
function ok(c, m) { if (!c) { fallos++; if (fallos < 30) console.error("FALLA:", m); } }
function semilla(s) { return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

var av = R.validarConfig(cfg);
ok(av.length === 0, "config: " + av.join(" | "));

var rng = semilla(12345), tercera = 0, reto1 = 0, repetidosAct = 0;
for (var vuelta = 0; vuelta < 1000; vuelta++) {
    var modelosPartida = [], conjuntoAnterior = null;
    cfg.actividades.forEach(function (a) {
        var objsUsados = [], posAnterior = -1, posCuentas = {}, vistosAct = {};
        for (var i = 0; i < 4; i++) {
            var ctx = { objsUsados: objsUsados, modelosPartida: modelosPartida, posAnterior: posAnterior, posCuentas: posCuentas, primeraVez: vuelta === 0, conjuntoAnterior: conjuntoAnterior };
            var r = R.sortearReto(a, i, F, G, rng, ctx);
            var t = a.id + " reto " + (i + 1);
            var esperadas = a.id === "espejo" ? [4, 3, 4, 4][i] : [3, 3, 4, 4][i];
            ok(!r.respaldo, t + ": usó respaldo " + r.avisos.join(","));
            ok(r.opciones.length === esperadas, t + ": opciones " + r.opciones.length);
            ok(R.validarReto(r, a, i, F, G).length === 0, t + ": " + R.validarReto(r, a, i, F, G).join(","));
            ok(r.opciones.indexOf(r.pareja) !== -1 && r.pareja !== r.modelo, t + ": pareja");
            ok(R.evaluar(r, r.pareja, F).resultado === "acierto", t + ": la pareja no es acierto");
            r.opciones.forEach(function (id) { if (id !== r.pareja) ok(R.evaluar(r, id, F).resultado === "error", t + ": " + id + " debería ser error"); });
            ok(r.opciones.filter(function (id) { return F[id].grupo === "delicado"; }).length === 1, t + ": una sola delicada");
            var gd = r.opciones.filter(function (id) { return id !== r.pareja; }).map(function (id) { return F[id].grupo; });
            ok(F[r.modelo].grupo === "delicado", t + ": modelo delicado");
            if (i === 0) ok(r.modelo === "mantaSeda", t + ": el reto 1 es la seda");
            else ok(r.modelo !== "mantaSeda", t + ": la seda solo abre la actividad");
            if (i === 3) ok(!!F[r.modelo].gemelo, t + ": el reto 4 tiene modelo con gemelo");
            if (a.id === "espejo" && i === 0) {
                reto1++;
                ok(r.pareja === "telaSuave" && r.opciones.slice().sort().join() === "corteza,lija,piedra,telaSuave", "espejo reto 1: seda / tela suave, piedra rugosa, corteza, lija");
                if (r.pos === 2) tercera++;
                if (vuelta === 0) ok(r.pos !== 2, "primera vez: la tela no va en el tercer lugar");
            } else if (i < 2) ok(gd.sort().join() === "duro,rasposo", t + ": distractores rasposo + duro: " + gd);
            else ok(gd.slice().sort().join() === "blando,duro,rasposo", t + ": un distractor por grupo: " + gd);
            if (i >= 2 && F[r.modelo].gemelo) ok(r.opciones.indexOf(F[r.modelo].gemelo) !== -1, t + ": falta el gemelo");
            if (i > 0) ok(r.pos !== posAnterior, t + ": la correcta repite posición");
            if (conjuntoAnterior) ok(R.conjunto(r) !== conjuntoAnterior, t + ": conjunto repetido");
            r.opciones.concat([r.modelo]).forEach(function (id) { if (vistosAct[id]) repetidosAct++; vistosAct[id] = 1; });
            var e = R.textoError(a, i, r.opciones.filter(function (id) { return id !== r.pareja; })[0], F, G, cfg.frasesError, r.modelo);
            ok(e.texto && e.texto.indexOf("{") === -1, t + ": frase de error sin rellenar: " + e.texto);
            ok(R.textoAcierto(a, F[r.modelo], F[r.pareja], i).indexOf("{") === -1, t + ": frase de acierto sin rellenar");
            ok(R.textoPresentacion(a, i, r.modelo, F).texto.indexOf("{") === -1, t + ": presentación sin rellenar");
            objsUsados = objsUsados.concat(r.opciones, [r.modelo]);
            modelosPartida.push(r.modelo);
            posCuentas[r.pos] = (posCuentas[r.pos] || 0) + 1;
            posAnterior = r.pos;
            conjuntoAnterior = R.conjunto(r);
        }
    });
}
ok(tercera < reto1 * 0.5, "la tela cae demasiado en el tercer lugar: " + tercera + "/" + reto1);
ok(repetidosAct === 0, "objetos repetidos dentro de una actividad: " + repetidosAct);
// variedad: el reto 2 del espejo no siempre sale igual
var vistos = {};
for (var k = 0; k < 200; k++) vistos[R.sortearReto(cfg.actividades[0], 1, F, G, rng, {}).firma] = 1;
ok(Object.keys(vistos).length > 50, "poca variedad: " + Object.keys(vistos).length);

// frases del enunciado
var esp = cfg.actividades[0], fr = cfg.frasesError;
function err(a, i, id, m) { return R.textoError(a, i, id, F, G, fr, m).texto; }
ok(err(esp, 0, "piedra", "mantaSeda") === "¡Ese objeto raspa o es muy duro! Busca otra tela que se sienta suave.", "error de la piedra rugosa");
ok(err(esp, 0, "lija", "mantaSeda") === "¡Ese objeto raspa o es muy duro! Busca otra tela que se sienta suave.", "error de la lija");
ok(err(esp, 0, "corteza", "mantaSeda") === "¡La corteza es rugosita! La seda es lisa y delicada. Busca una tela suave.", "error de la corteza");
ok(R.textoAcierto(esp, F.mantaSeda, F.telaSuave, 0) === "¡Muy bien! Seda y tela suave tienen texturas semejantes.", "acierto original: " + R.textoAcierto(esp, F.mantaSeda, F.telaSuave, 0));
ok(R.textoAcierto(esp, F.algodon, F.pluma, 1) === "¡Muy bien! Algodón y pluma tienen texturas semejantes.", "acierto plantilla: " + R.textoAcierto(esp, F.algodon, F.pluma, 1));
ok(err(esp, 2, "piedraLisa", "panuelo") === "¡Esa piedra lisa es lisita, pero muy dura! El pañuelo es liso y delicado. Busca algo suave.", "error liso pero duro: " + err(esp, 2, "piedraLisa", "panuelo"));
ok(err(esp, 1, "ladrillo", "pluma") === "¡Ese ladrillo raspa! La pluma es suave y delicada. ¡Inténtalo otra vez!", "error rasposo: " + err(esp, 1, "ladrillo", "pluma"));
ok(err(esp, 2, "esponja", "terciopelo") === "¡Esa esponja es blandita y tiene huequitos! El terciopelo es fino y delicado. Busca algo suave.", "error blando: " + err(esp, 2, "esponja", "terciopelo"));
ok(err(cfg.actividades[1], 0, "vidrio", "mantaSeda") === "¡Esa textura es diferente! Busca otra tela que sea suave y delicada. Ese vidrio es lisito, pero duro.", "error del jardín: " + err(cfg.actividades[1], 0, "vidrio", "mantaSeda"));
ok(err(cfg.actividades[1], 1, "taza", "algodon") === "¡Esa textura es diferente! Busca algo que sea suave y delicado. Esa taza es dura.", "error del jardín sin tela: " + err(cfg.actividades[1], 1, "taza", "algodon"));
ok(err(cfg.actividades[2], 0, "lija", "mantaSeda") === "¡Ese material es diferente! Busca algo que se sienta suave como la seda. Esa lija raspa.", "error del cofre: " + err(cfg.actividades[2], 0, "lija", "mantaSeda"));
ok(err(cfg.actividades[3], 1, "pan", "oveja") === "¡Ese material no es tan delicado! Busca uno que sea suave como la ovejita. Ese pan tiene huequitos.", "error de la máquina: " + err(cfg.actividades[3], 1, "pan", "oveja"));
ok(R.textoPresentacion(esp, 0, "mantaSeda", F).texto === "¡Subimos de nivel! Mira qué lisa y delicada es la seda. Encuentra el objeto que tiene una textura parecida a la seda.", "presentación original");
ok(R.textoPresentacion(esp, 2, "algodon", F).texto === "¡Mira el algodón! Es suave y delicado. ¿Cuál se siente parecido?", "concordancia: " + R.textoPresentacion(esp, 2, "algodon", F).texto);

console.log(fallos ? "FALLARON " + fallos + " comprobaciones" : "OK: config válida y 16 000 retos sorteados sin errores");
process.exit(fallos ? 1 : 0);
