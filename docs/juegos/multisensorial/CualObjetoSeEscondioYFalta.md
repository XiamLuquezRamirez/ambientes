# Multisensorial / Observa y recuerda / ¿Cuál Objeto se Escondió y Falta? (rediseño «El gran escondite»)

Carpeta: `public/catalogo_juegos/Multisensorial/ObservaYRecuerda/CualObjetoSeEscondioYFalta/`. Edades 3-4 y 5-6 (`niveles` "3" y "5"). Reto 2 del
requerimiento (`docs/requerimientos.md`). Ya estaba registrado en la base de datos: no se tocó `database/`. Prueba de node: `node scripts/probar-escondite.js`.

## Pedido del usuario (2026-12-18)

Rehacer el juego (era un cuestionario DOM: siempre baúl + manzana/campana/flor/pelota, falta la flor, tarjetas Flor/Helado/Lija) y que **no sea siempre
lo mismo**: el niño terminaría aprendiéndoselo. Solo horizontal (tableta y computador). Hermano de `CualObjetoEsElIntrusoQueNoEstabaAntes` (linterna),
`DeteccionDelObjetoIntruso` (pinza) y `DeteccionDeCambioDePosicionNovedad` (carrusel): este usa un verbo distinto, **buscar en escondites y devolver**.

## Qué se ve y cómo se juega

Un **estante** con 3-6 objetos que «respiran» mientras corre una barra de observación (8 s … 4,5 s). Luego **se cubre todo** (cortina de terciopelo, humo
mágico o niebla): uno o dos objetos se escapan a esconderse y el estante queda con huecos marcados con un «?» dorado. Al descubrirse aparecen los
**escondites** del escenario (3-6). El niño **toca un escondite** para abrirlo (cada uno se abre distinto: se parte, se levanta, puerta, tapa o se desliza);
lo que hay dentro sale a flotar encima. Si **era el que faltaba**, lo arrastra (o lo toca) hasta el estante y encaja en su hueco (campanitas, chispas,
el «?» desaparece). Si **no estaba**, sacude la cabeza y vuelve a esconderse; el escondite queda con un ojito azul («ya miré aquí»). Escondites vacíos
(ronda 3) dicen «¡aquí no hay nada!». Sin vidas ni reinicios. Solo un escondite abierto a la vez (el niño juzga un objeto por vez, no elige entre tarjetas).
Al terminar la ronda salen 1-3 estrellitas (según errores) y fuegos de luz.

| Nivel | Rondas (objetos · faltan · escondites) | Notas |
|---|---|---|
| 3-4 | 3·1·3 · 4·1·4 · 4·1·4 (+1 vacío) · 4·2·5 | señuelos de otra categoría; 8–7 s |
| 5-6 | 4·1·4 · 5·1·5 · 5·1·5 (+1 vacío, **señuelos parecidos**) · 6·2·6 (parecidos) | 6–4,5 s |

Escenarios (se sortea uno por partida, el fondo se hornea una vez): **el jardín** (arbusto, maceta, caseta, canasta), **el desván de los juguetes**
(baúl, caja, biombo, sombrero de mago) y **la playa** (cubo, concha, toalla, barca). Arte 100 % canvas 2D en `graficos.js` + los 26 SVG de `img/`.
Fondo vivo: nubes, mariposas, gaviotas, olas, rayo de sol con polvo.

Ayudas: tras ~14 s sin acierto (10 s a 3-4) o 2-3 errores, el escondite que guarda un faltante **tiembla**; la segunda ayuda además hace brillar lo que
tiene dentro. Nunca resuelve solo. Zeus nombra a los vecinos del hueco («recuerda qué había junto a la campana y la manzana»).

## Variación por partida (`reglas.js`)

(a) Escenario (3). (b) Objetos del **catálogo de 24**: obras, cuáles faltan y señuelos; ningún objeto de una ronda repite el de la anterior y se empuja a
no repetir en la partida. (c) Qué hay en cada escondite (faltante / señuelo / vacío) y **qué tipo** de escondite es, sin repetir vecino. (d) Posición y
altura de los escondites. (e) Ocultamiento (cortina / humo / niebla, distinto al de la ronda anterior) y, en la cortina, entrada por los lados o por arriba.
(f) Disposición del estante: fila (con balda), arco o zigzag. (g) Hueco que se vacía. Comprobado: 400 de 400 semillas dan partidas distintas en ambos niveles
y los 24 objetos salen como faltante.

Opciones de URL para probar: `?semilla=7&escenario=0|1|2&oculta=cortina|humo|niebla&disp=fila|arco|zigzag&obras=a,b,c&faltantes=x&n=1..4&sindemo=1&final=1`
y `window.__escondite` (estado, empezar(nivel)), `EscenaEscondite.probar.{info,abrir(i),llevar(i)}`.

## Archivos

`reglas.js` (puro) · `graficos.js` (arte) · `escena.js` (Phaser) · `sonidos.js` (Web Audio) · `demo.js` (mano de PedniaTutorial: abre un escondite con un
señuelo, lo devuelve, abre el correcto y lo arrastra al «?») · `personajes-3d.js` · `script.js` (flujo, voces, Zoe/Zeus, cierre) · `config.json`.
Voces del requerimiento adaptadas a «estante» (el baúl ya no es fijo): «¡Atención de nuevo! Recuerda dónde está cada uno…», «¡Oh no, un objeto se
escapó…! ¿Cuál objeto falta?», «¡Excelente! Recordaste el objeto que faltaba», «Ese objeto no estaba en el estante. Recuerda qué había junto a…».

## Pendiente

No probado en tableta táctil real ni con la pestaña oculta. La insignia «Conservador Máster del Museo» (5-6) conserva el nombre del requerimiento.
No se probó el 5-6 completo con bot; sí el 3-4 hasta la victoria y las rondas 4 de los tres escenarios.
