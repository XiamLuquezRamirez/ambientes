# Multisensorial / Observa y recuerda / Detección del Objeto Intruso (rediseño)

Carpeta: `public/catalogo_juegos/Multisensorial/ObservaYRecuerda/DeteccionDelObjetoIntruso/`. Edad **5-6 años**
(`niveles[0] = { id: "5", titulo: "El museo sensorial de recuerdos" }`). Reto 1 del requerimiento
(`docs/requerimientos.md`, sección 5-6 años). Ya estaba registrado en la base de datos: no se tocó `database/`.

## Pedido del usuario (2026-12-16)

Rehacer el juego: era un cuestionario DOM (5 obras fijas, intruso fijo —el tambor—, ocultamiento fijo) y el niño terminaba
aprendiéndoselo. Debe ser un juego real, de acción continua, con mundo propio y **distinto en cada partida**. Diseño elegido de
entre las propuestas: **«Cinta del museo»**. Solo tableta y computador en horizontal (no se prueba vertical).

## Qué se ve

Sala de museo (pared con molduras, friso, pilastras, parquet, luces de riel) con una **galería de pedestales** arriba y una
**cinta transportadora de bodega** abajo; una **pinza colgante** corre por un riel y sigue el dedo en horizontal.
Arte 100 % canvas 2D horneado una vez (`graficos.js`) + los SVG de `img/` (24 objetos). Fondo vivo: motas de polvo en el haz,
luces de riel que parpadean suave, rodillos y flechas de la cinta que giran hacia donde se mueve.

Ciclo de una **ronda** (4 por partida):

1. **Memoriza**: las obras aparecen en pedestales iluminados, un haz de linterna las recorre y un reloj circular cuenta
   (6 / 5 / 4,5 / 4,5 s). Voz de Zoe del requerimiento («¡Memoriza con atención, Guardián! Tienes X segundos…»).
2. **Ocultamiento** (sorteado): **apagón** (click-shhh), **cortina de terciopelo** o **niebla nocturna**. La galería no se vuelve a ver.
3. **Inspección**: la cinta desfila en bucle con obras que sí estaban y las intrusas. Un toque baja la pinza (radio generoso, 96 px
   de diseño) y agarra la pieza de abajo. Intruso → sube y un **dron** se la lleva volando (ratataplan-fly), voz de Zoe. Obra que sí
   estaba → vibra con tono amarillo, la pinza la suelta, la cinta sigue (voz de Zeus con *throttle*). Sin vidas, sin reinicios.
4. La ronda termina al sacar **todos** los intrusos. Ayudas: tras ~11 s sin acierto la cinta se alenta y un destello apunta a un
   intruso; tras 3 errores seguidos, **una «asomada»** por ronda (1,2 s, obras semitransparentes) con voz de Zoe, sin dar la respuesta.

| Ronda | Obras | Intrusos | Cinta (px/s) | Piezas | Notas |
|---|---|---|---|---|---|
| 1 | 3 | 1 | 95 | 8 | observación 6 s |
| 2 | 4 | 1 | 130 | 9 | 5 s |
| 3 | 5 | 2 | 170 | 10 | 4,5 s |
| 4 | 5 | 3 | 210 | 12 | intrusos **parecidos** (misma categoría/color/forma, por datos de `config.json`) |

Final **«Galería de los Recuerdos»**: las obras de la última ronda giran en una repisa dorada entre fuegos de luz propios (no se usa
`PedniaFx`), cartel «¡LO LOGRASTE!», voces del requerimiento, insignia `img/insignia_conservador.svg` («Conservador Máster del Museo») y la
victoria compartida (`../../../final`).

**Globo y presentador (ajuste 2026-12-16, igual que Aroma Dulce / Encuentra la pareja):** el globo de diálogo es compacto, arriba a la izquierda (`.cabecera` / `.dialogo`
copiados de `EncuentraLaPareja/comun/hud.css` dentro de `style.css`), con etiqueta «Zoe»/«Zeus», avatar GIF `_normal`/`_hablando`, rosa para Zoe, amarillo para Zeus y verde en
aciertos; se esconde cuando nadie habla. En la **partida** hay un único presentador 3D, Zeus (`AsociaPj3D` de `AsociaSonidoEImagen/comun/personajes3d.js`), abajo a la derecha sobre
el suelo, a la izquierda de los botones redondos (no tapa la cinta): `Saludar` al empezar, `Celebrar` en acierto y ronda lista, `Decir_no` en error, `Quieto` por defecto; se oculta en el final.
La presentación, la demo y el final siguen con Zoe y Zeus 3D (`personajes-3d.js`).

Flujo (plantilla § 2): portada → intro 3D → presentación (cartel, Zoe y Zeus entran) → **demo automática** con la mano de
`PedniaTutorial` (2 obras, apagón, una obra que ya estaba y el intruso; botón «Omitir» de `omitir-demo.js`) → Zoe y Zeus salen →
botón único «¡Comenzar a jugar!» → partida (solo voces, sin personajes) → final. Respeta `accesibilidad.mostrarIntro`.

## Variación por partida (`reglas.js`, `Math.random`)

(a) Obras e intrusos de un **catálogo de 24 objetos** con categoría/color/forma (todos los SVG: 10 que había —incluido el baúl— y 14
copiados de `IdentificacionDelObjetoFaltante…/img/`); **ningún id se repite entre rondas** de una partida (4+5+7+8 = 20 ids de 24).
(b) Orden y pedestales usados (de 7 posibles). (c) Ocultamiento: por ronda, de una bolsa barajada (en 4 rondas salen los 3). (d) Sentido
de la cinta (con las flechas orientadas) y lado de entrada del dron. (e) **Sala**: clásica (burdeos, marcos dorados, columnas), ciencias
(azul, paneles con átomos/planetas/ADN, tuberías) o juguetes (ocre, banderines, bloques con letras). (f) Posición y momento de entrada de
cada intruso en la cinta (fase aleatoria del bucle, intrusos separados, sin dos piezas iguales seguidas). (g) El gesto de la pinza no cambia.

## Archivos

| Archivo | Global | Qué hace |
|---|---|---|
| `index.html`, `style.css` | — | Portada, intro 3D, `#escenario`, Zoe/Zeus (`#pj-zoe/#pj-zeus`), globo, cartel, marcador de rondas, botón comenzar, repetir pregunta, victoria. Scripts/estilos con `?v=20261216a`. |
| `config.json` | — | Todo dato: `juego` (pinza, salas, pedestales, ayudas), `catalogo`, `rondas`, `demo`, `textos`, `niveles`, `insignia`. |
| `reglas.js` | `ReglasMuseo` | Puro (también `module.exports`): `crearPartida`, `crearRonda`, `rondaDemo`, `validar`, `revisar`, `similitud`, `frase`. |
| `graficos.js` | `GraficosMuseo` | Arte canvas 2D horneado (sala ×3 temas, pedestal, cinta, pinza, dron, cortina, niebla, repisa, marcos). |
| `escena.js` | `EscenaMuseo` | Phaser 4, `Scale.RESIZE` con cámara que encaja el mundo de 1600 × 900 (la sala sobrepasa el mundo). Promises con respaldo por tiempo; hit-test manual por distancia; `puntoDe(id)`. |
| `sonidos.js` | `SonidosMuseo` | Web Audio sintetizado (sin archivos): click-shhh, cortina, niebla, cinta, pinza, dron, ratataplan, fuegos… |
| `personajes-3d.js` | `PjMuseo` | Zoe y Zeus 3D de la presentación y el final (copia del modelo `ElIntrusoEnLaMochila`). El presentador de la partida es `AsociaPj3D` (módulo externo cargado en `index.html`). |
| `demo.js` | `DemoMuseo` | Demo con la mano; recibe el `api` de `script.js`. |
| `script.js` | — | Flujo, voces (*throttle*), ayudas, rondas, final y victoria. |

Retirados: `script.js`, `logica.js`, `sfx.js` y `style.css` anteriores. `docs/requerimientos.md` se conserva.

## Parámetros por URL (para probar)

`?obras=manzana,campana,flor&intrusos=tambor&oculta=apagon|cortina|niebla&dir=izq|der&lado=izq|der&sala=0|1|2&n=1..4&final=1&sindemo=1`

`dir` = hacia dónde se mueve la cinta; `lado` = de dónde entra el dron; `n>1` y `sindemo=1` saltan presentación, demo y botón; `final=1` va a la galería.
Las obras/intrusos forzados valen para la ronda 1. Consola: `__museo.estado()`, `__museo.partida()`, `__museo.empezar()`, `EscenaMuseo.probar.info()`.

## Cómo probar

- `node scripts/probar-deteccion-intruso.js`: reglas (3000 partidas), config, imágenes, textos del requerimiento, `index.html` sin referencias muertas, sintaxis.
- Navegador (`http://localhost:8010/catalogo_juegos/Multisensorial/ObservaYRecuerda/DeteccionDelObjetoIntruso/index.html?n=1`): saltar portada/intro
  con `cfg.mostrarFeedBack=false; __museo.empezar()`. Se juega con `MouseEvent` (mover y pulsar sobre el lienzo; coordenadas de
  `EscenaMuseo.aPantalla(x, y)`; la cinta va en y = 592). Sin servidor de voces `/juegos/tts` da 404: es normal.

## Pendientes

- No probado en táctil real ni con las voces reales del servidor (solo con 404 de `/juegos/tts`).
- Pulido posible: la pinza se queda tapando una obra durante la «asomada» si está justo delante; el dron se anima con rotores simples.
