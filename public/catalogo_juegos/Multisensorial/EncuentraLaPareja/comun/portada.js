/**
 * Encuentra la Pareja — portada propia de cada juego.
 *
 * Las tarjetas de la pantalla de inicio eran iguales en los 8 juegos (campana, flor y helado planos).
 * Aquí cada juego muestra sus propios protagonistas con las ilustraciones de PedniaArte: el objeto
 * del reto, el sentido que lo percibe y algo de su escenario. Se carga después de script.js.
 */
(function () {
    'use strict';

    var ITEMS = {
        ConQueSentidoSentimosLaCampana: ['campana', 'oreja', 'tambor', 'maraca'],
        ConQueSentidoSentimosLaFlor: ['flor', 'nariz', 'flor_amarilla', 'maceta'],
        ConQueSentidoSentimosElHelado: ['helado', 'boca', 'galleta', 'manzana'],
        ConQueSentidoSentimosElSol: ['sol_completo', 'ojo_completo', 'nube', 'estrella'],
        ConectandoLaCampanaAudicion: ['campana', 'oreja', 'pandereta', 'tambor'],
        ConectandoLaFlorOlfato: ['flor_morada', 'nariz', 'maceta', 'flor'],
        ConectandoElHeladoGusto: ['helado', 'boca', 'fresa', 'bola_choco'],
        ConectandoElSolVista: ['sol_completo', 'ojo_completo', 'estrella', 'farol'],
        ElObjetoMusicalRuidoso: ['tambor', 'maraca', 'pandereta', 'campana'],
        ElObjetoDeColoresEnElCielo: ['sol_completo', 'nube', 'flor_amarilla', 'estrella']
    };

    // Hasta cambiar la imagen la casilla queda oculta (si no, se ve un instante la ilustración vieja del HTML).
    var ocultas = [];
    Array.prototype.forEach.call(document.querySelectorAll('.inicio-elementos .inicio-el img'), function (im) { im.style.visibility = 'hidden'; ocultas.push(im); });
    function verTodas() { ocultas.forEach(function (im) { im.style.visibility = 'visible'; }); }
    setTimeout(verTodas, 4000);

    function aplicar() {
        if (!window.PedniaArte) { verTodas(); return; }
        var partes = window.location.pathname.split('/');
        var carpeta = partes[partes.length - 2] || '';
        var lista = ITEMS[carpeta];
        if (!lista) { verTodas(); return; }
        var spans = document.querySelectorAll('.inicio-elementos .inicio-el');
        Array.prototype.forEach.call(spans, function (s, i) {
            var img = s.querySelector('img');
            var nombre = lista[i];
            if (!img || !nombre || img.hasAttribute('data-fija')) return;   // data-fija: el juego trae su propia imagen
            var url = window.PedniaArte.dataURL(nombre, 220);
            if (!url) return;
            img.removeAttribute('data-laboratorio');
            img.src = url;
        });
        verTodas();
    }

    if (window.jQuery) window.jQuery(aplicar);
    else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', aplicar);
    else aplicar();
})();
