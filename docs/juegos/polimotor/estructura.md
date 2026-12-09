# Estructura general — un juego de Polimotor

Un juego de Polimotor es un paquete estático con un cascarón fijo y una mecánica intercambiable. El cascarón (pantallas, menús, datos mínimos, bibliotecas) es el mismo en los 26 paquetes de `public/catalogo_juegos/Polimotor/`. Los archivos que dibujan y deciden la partida no lo son: tratarlos como una lista única produce un paquete que no arranca.

Esto no es la plantilla para generar un juego nuevo. Esa está en [`docs/juegos-escenas-animadas.md`](../../juegos-escenas-animadas.md). Currículo, edades y claves que el perfil de inclusión puede pisar están en [`parametros-generales.md`](parametros-generales.md).

## 1. Dónde vive

```
public/catalogo_juegos/Polimotor/<Carpeta>/
  index.html          página del paquete
  config.json         datos
  style.css           estilo de este juego
  script.js           flujo
  <icono>             imagen de inicio y de catálogo (juegos.imagen)
  …mecánica…          hueco: ver § 5
```

- No hay categoría ni subjuego. La carpeta cuelga directo de `Polimotor/`.
- La fila de `juegos` abre el paquete con `ruta` = `catalogo_juegos/Polimotor/<Carpeta>` (relativa a `public/`). Sin esa ruta el catálogo no lee el `config.json`.
- Carpeta, slug y nombre visible no tienen por qué coincidir. El slug es kebab-case y único. La edad no va en la base: va en `config.json`.

Al lado, y fuera del paquete:

| Ruta | Papel |
|---|---|
| `Polimotor/comun/` | Fondo de inicio e `interfaz.css`. Lo cargan los 26. `partes-cuerpo.js` no: solo unos pocos. Tocar `comun/` afecta a otros ambientes. |
| `catalogo_juegos/shared/` | Edad, audio, perfil de inclusión, PIN de accesibilidad, efectos. |
| `catalogo_juegos/intro3d/` | Intro compartida (Zeus / Zoe). |
| `catalogo_juegos/final/` | Victoria compartida. |
| `catalogo_juegos/tutorial/` | Mano de la demo. |

## 2. Cascarón de la página

Estas piezas están en los 26 `index.html`.

```
body.esperando-inicio
├── fondo decorativo          fijo, sin puntero; el body usa el mismo color para que no se vea un hueco
├── #pantalla-inicio          icono, título, #btn-empecemos («¡Empecemos!»), volver
├── #intro3d-root             #three-container, #phaser-container, Omitir, CONTINUAR
├── #principal                cabecera (Inicio, reiniciar, edad, título) + zona de juego
├── #menu-pantalla            pantalla completa
├── #menu-acc                 accesibilidad (el panel lo llena el JS compartido)
└── #menu-vol                 volumen de fondo
```

Casi el mismo cascarón, con dos huecos que no están en todos:

| Pieza | En cuántos | Qué es |
|---|---|---|
| `#final` + `final/final.js` | 24 | Victoria compartida: cierre, trofeo, «¿Quieres jugar nuevamente?». `CaminoCoheteZeus` y `ViajePezLaberintoBurbujas` no lo montan. |
| `#comenzar-wrap` | 15 | El botón único de arranque después de la demo. |
| `#guia` | 10 | Hueco de Zoe 3D (presentación y cierre). Durante la partida las voces suenan sin el modelo, salvo que la escena lo pida. |
| `#escenario-phaser` | 8 | El lienzo con ese id. Phaser está en los 26; el contenedor no se llama igual. |

Orden de capas cuando el juego sigue la plantilla nueva: fondo `z-index: 0`, `#principal` en 1, `#guia` en 20, botones redondos en 1500, `#comenzar-wrap` en 1200, `#final` en 2000.

## 3. Bibliotecas que carga el cascarón

En este orden aproximado, todas relativas al `index.html` del juego:

1. jQuery, SweetAlert, Bootstrap, Font Awesome, `fonts.css` — chrome.
2. `../comun/inicio-fondo.css`, `../comun/interfaz.css`, `../comun/inicio-fondo.js`.
3. `../../intro3d/css/intro.css`, `../../tutorial/tutorial.css`, `../../final/final.css`.
4. `../../texto_voz.js` — voces contra `/juegos/tts`.
5. `../../shared/edad-nivel.js` — elige `niveles[]` según la edad.
6. `phaser.min.js` (4.2.1, un solo build) y GSAP.
7. Intro 3D: `intro3d/js/config.js`, `ambientes-tema.js`, `three-scene.js`, `intro.js`. El aula de Polimotor es `models/aulas/polimotor.glb`.
8. `../../final/final.js` — salvo los dos recorridos del § 2.
9. `../../shared/aplicar-perfil-juego.js` y `pin-accesibilidad.js`.
10. Howler + `../../shared/pednia-audio.js`. El tema entra solo si `audios.tema` es `"polimotor"`.
11. `../../shared/pednia-fx.js`.
12. Scripts del propio juego. Llevan `?v=AAAAMMDDx`. Apache los trata como no-cache; la tableta no.

`tutorial.js` falta en un paquete. No cuentes con él como si fuera el cascarón.

## 4. Flujo de pantallas

```
#pantalla-inicio  «¡Empecemos!»
  → intro 3D      diálogo de textos.conversacion; Omitir / CONTINUAR
  → PedniaEdad    elige un nivel de config.niveles; si no hay ?edad= ni perfil, cae en 3 años
  → presentación  cartel, Zoe entra si el juego tiene #guia, se muestra la mecánica
  → demo          automática si accesibilidad.mostrarIntro; no cuenta, no gasta tiempo,
                  bloquea el input (body.demo-lock). Apagarla no quita el botón de arranque
  → un botón      «¡Comenzar a jugar!» (el texto sale de textos.botonComenzar)
  → partida       solo la escena; voces sin personajes en pantalla
  → cierre        la escena celebra
  → #final        victoria compartida; Sí recarga, No hace history.back()
```

Conducta del cascarón, no de una mecánica concreta: sin vidas y sin puntaje negativo. El error se dice y el mismo ítem se puede reintentar. La respuesta correcta vive en datos (`id`, pareja, categoría), no en el nombre visible del dibujo. Solo tableta y computador.

## 5. Cuatro papeles

El cascarón no juega. La partida son cuatro papeles. El primero y el segundo tienen nombre fijo. El tercero y el cuarto son el hueco.

| Papel | Dónde | Qué hace | Qué no hace |
|---|---|---|---|
| Datos | `config.json` | Textos, edad, audio, accesibilidad y el contenido de la mecánica | No tiene lógica |
| Flujo | `script.js` | Enlaza las pantallas del § 4, voces, ayuda, progreso, cierre | No decide si un toque es correcto y no dibuja el tablero |
| Dibujo | escena | Phaser (y a veces DOM/GSAP) anima y devuelve Promises | No valida |
| Decisión | reglas | Dice si el gesto es acierto, error o fin, por identificadores | No toca el DOM |

Cómo se llena el hueco, sin convertir esto en un catálogo:

- Paquete reciente: `reglas.js` (puro, exportable a Node), `escenario-phaser.js` (o un `*-phaser.js`), `demo.js`, y a menudo `iconos.js` (SVG 120×120 rasterizado a textura) más un módulo de entrada (`conexiones.js` o `arrastre.js`). Una instancia de partida (`__pedniaPhaserGame`). La intro es otra (`__introPhaser`) y se destruye antes.
- Paquete anterior: la decisión y el dibujo viven en `script.js` más un `*-anim.js` (GSAP). A veces hay un `phaser-juego.js`. No tienen `reglas.js`.

Un juego nuevo copia el hueco de una mecánica parecida (unir, secuencia o recorrido), no el paquete de al lado por ser más nuevo. Mezclar los dos rellenos en un solo `index.html` rompe el orden de scripts.

Cada animación que el flujo espera resuelve una Promise con respaldo por tiempo: con la pestaña oculta los tweens de Phaser no corren. Antes de leer un toque, `scale.updateBounds()`. El contenedor lleva `touch-action: none`.

## 6. Contrato de `config.json`

Cuatro claves están en los 26. El resto es contenido de la mecánica y no forma parte de la estructura.

```json
{
  "nombre": "…",
  "mostrarFeedBack": true,
  "accesibilidad": {
    "altoContraste": false,
    "mostrarIntro": true,
    "ayudaAutomatica": true,
    "mostrarProgreso": true,
    "letterSpacing": 2,
    "volumenFondo": 20,
    "rate": 5
  },
  "audios": {
    "tema": "polimotor",
    "acierto": "../../sounds/ok.mp3",
    "fondo": "../../sounds/fondo.mp3"
  },
  "textos": {
    "tituloIntro": "…",
    "botonComenzar": "¡Comenzar a jugar!",
    "cierre": "…",
    "conversacion": [
      { "personaje": 1, "texto": "…" },
      { "personaje": 0, "texto": "…" }
    ]
  },
  "niveles": [
    { "id": "1", "edad": "3-4 años", "titulo": "…" }
  ]
}
```

- `accesibilidad`, `audios`, `textos`, `niveles`: los 26.
- `mostrarFeedBack`: en la raíz. Enciende la voz. No va dentro de `accesibilidad`.
- `nombre`: el título del paquete. Unos pocos no la traen; un juego nuevo sí.
- `niveles[].edad` es la única edad que entiende el catálogo (`3 años`, `4 años`, `3-4 años`, `5-6 años`). `niveles[].id` identifica el nivel. No es la edad.
- `audios.tema` tiene que ser `"polimotor"` para entrar al sprite de `pednia-audio.js`. `sonarEvento` solo acepta eventos de ese tema (`acierto`, `enRed`, `error`, `regreso`, `agarrar`, `soltar`, `bote`, `victoria`, `encaje`, `tic`, `correcto`, `aparece`), no nombres internos del sprite.
- En `conversacion`, `personaje` `1` es Zoe y `0` es Zeus.
- `juego`, `rondas`, `demo` y cualquier lista de piezas (`pares`, `objetos`, `posturas`…) son de esa mecánica. Van en el JSON, no en `script.js`. Los números de la regla no van dentro de `accesibilidad`: el perfil de inclusión escribe ahí y los cambiaría sin que el juego lo sepa.

## 7. Qué queda fuera de esta estructura

- El dibujo concreto, los textos de voz y las rondas. Eso es el contenido del hueco.
- `Polimotor/img/`: cromos compartidos del ambiente (accesibilidad, progreso, portada), no del paquete.
- El registro SQL (`ambiente_id` 7, `modulo_id` 9, eje y temática). Ver `parametros-generales.md`.
- Teléfono. No hay layout para eso.

## 8. Ampliación: ¡Deslizamiento en el Módulo Liso! (4 actividades)

Este paquete no cuelga de `Polimotor/`. Vive en `public/catalogo_juegos/Multisensorial/ClasificaPorTextura/DeslizamientoEnElModuloLiso/` y su fila de `juegos` ya existe (`deslizamiento-en-el-modulo-liso`). Usa el mismo cascarón de los § 2 a § 6, con tres diferencias del ambiente: no carga `Polimotor/comun/`, el fondo sonoro es `sounds/fondo_multisensorial.wav` (no hay `audios.tema: "polimotor"`) y los objetos salen del inventario común `Multisensorial/SuaveOAspero/comun/inventario-texturas.js`, como en sus hermanos de la Estación de Materiales.

La actividad original se conserva como la primera. Se le suman tres actividades con mecánicas propias. No son niveles: el niño pasa por las cuatro en orden, cada una con su escenario, su gesto y su cierre. `niveles[]` sigue siendo solo el contrato de edad del § 6.

### 8.1 Por qué estas mecánicas y no las del pedido

El pedido proponía un escáner, dos cajas y un camino de segmentos. Esas tres ideas ya están en juegos vecinos del mismo tema. Repetirlas haría que el niño jugara lo mismo con otro dibujo:

| Idea del pedido | Dónde ya existe | Qué se propone en su lugar | Qué se conserva |
|---|---|---|---|
| Escáner de texturas (luz que recorre el objeto) | Linterna-escáner de `¡El Copo De Algodón!` y cápsulas con lupa del Módulo Suave | **Frotar** el objeto con el dedo: el dedo es el escáner | Luz continua para lo liso y pulsos para lo rugoso; reconocer y después clasificar |
| Dos cajas (lisas / rugosas) | Cestas Nube y Roca, Módulo Suave nivel 1, Tolva Áspera nivel 1 | **Construir** un tobogán y una pared de escalar con los objetos | Clasificación espacial en dos zonas, arrastre, rebote sin castigo |
| Camino de segmentos para llegar a la estrella | Disco que se desliza en `¡El Copo De Algodón!` (superficie) | **Equipar** al personaje (patines o botas) en cada tramo y verlo avanzar | Recorrido hasta la estrella, 4 tramos al azar, avance suave en lo liso y fricción en lo rugoso |

La esencia que une las cuatro: **lo liso deja deslizar y brilla; lo rugoso frena, se agarra y hace ruido.** Cada actividad pide reconocer esa diferencia con un gesto distinto:

| # | Actividad | Gesto del niño | Cómo explora | Cómo decide | Qué pasa con la pareja |
|---|---|---|---|---|---|
| 1 | ¡Buscando la Pareja Delicada de la Seda! — el Espejo de los Hilos de Luz | **Trazar** con el dedo un hilo de luz entre la seda del marco y una opción (en cualquier sentido) | Tocar una opción sin trazar la hace «susurrar» su textura | El hilo que llega a una opción la elige | El hilo se tensa, las dos viajan al espejo, se trenzan y quedan en una insignia |
| 2 | ¡El Jardín de las Telas Susurrantes! | Tocar una opción que flota para detenerla; tocarla otra vez **o** arrastrarla hasta la tela modelo | La opción se detiene, «susurra» su textura y mueve a sus vecinas | Segundo toque o soltarla sobre el modelo | Viaja a la tela modelo y las dos forman un banderín de la guirnalda |
| 3 | ¡Los Ovillos Misteriosos! | **Girar** el dedo en círculos sobre un ovillo para desenrollarlo; después **deslizar** (o empujar de un golpe) el objeto hasta la cesta de la seda | El ovillo se desenrolla y el objeto que guardaba aparece y hace su gesto | Soltar el objeto en la cesta o lanzarlo hacia ella | El hilo del ovillo los envuelve juntos y la pareja sube a la repisa |
| 4 | ¡El Telar Giratorio de los Hilos Gemelos! | **Girar** la rueda de bobinas (o tocar una bobina para traerla) hasta dejar una bajo la aguja y **mantener pisado** el pedal 0,7 s | La bobina que llega a la aguja hace su gesto | Pedal mantenido: la aguja baja y un hilo de luz compara | La lanzadera teje una franja nueva en la tela con las dos bordadas |

Por qué son distintas, y no cuatro veces «tocar la correcta»:

- **Espejo ≠ Jardín.** En el espejo las opciones están quietas en pedestales y se elige **dibujando un trazo** continuo desde el modelo; tocar no decide. En el jardín las opciones **vuelan en ocho**; hay que **detener** una y decidir con un segundo gesto. Es la única donde tocar una opción **mueve a las demás**.
- **Jardín ≠ Ovillos.** En el jardín todo está a la vista. En los ovillos las opciones están **escondidas** y el gesto para descubrirlas es **circular y sostenido** (dar vueltas con el dedo), no un toque; elegir es un **deslizamiento** con dirección (soltar en la cesta o un empujón rápido hacia ella).
- **Ovillos ≠ Telar.** En el telar nada se arrastra: las opciones giran en una **rueda** que el niño mueve (con inercia y encaje suave) y la decisión es una **presión sostenida** en otro lugar (el pedal), separada de la opción. Es la única actividad con dos manos posibles: una gira, la otra pisa.
- Distintas también de los § 10 y § 11: ninguna usa el toque-elige del espejo, los cajones del baúl, las huellas ni el arrastre a la máquina de la fábrica.

### 12.3 Reglas comunes a las cuatro

- **4 retos por actividad, 16 en total.**
  - Actividades 2, 3 y 4: retos 1 y 2 con **3 opciones**, retos 3 y 4 con **4 opciones**.
  - Actividad 1: el reto 1 es **el original con 4 opciones** (lo pide el enunciado: es su seña). Es fácil a pesar de las cuatro, porque sus tres distractores son del mismo grupo lejano (`rasposo`) y ninguno se parece a una tela. Los retos 2, 3 y 4 siguen la progresión: **3, 4 y 4** opciones. Total de la actividad 1: 4, 3, 4, 4.
- **Modelos por reto** (igual en las cuatro actividades):
  - Reto 1: **manta de seda** (la protagonista abre cada actividad). En la actividad 1 la pareja es la **tela suave** (fija, el original); en las demás, la pareja se sortea dentro de `delicado`.
  - Retos 2 y 3: modelo sorteado de `delicado`, distinto de la seda (pañuelo, tela aterciopelada, algodón, pluma, peluche…).
  - Reto 4, **reto fino**: modelo de `delicado` **que tenga gemelo** (§ 12.9). El gemelo siempre aparece como distractor.
- **Siempre una sola respuesta correcta**: la única opción de `delicado`. Ningún distractor es delicado y ninguno es ambiguo (§ 12.9, «Quedan fuera»).
- **Retos 1 y 2 (fáciles):** distractores **lejanos**: un `rasposo` y un `duro`. Nunca `blando` (la esponja y la espuma también se sienten blanditas). La **brisa** es la pista evidente: en reposo, solo lo flexible ondula con el viento del escenario; lo rígido flota entero sin doblarse. El reto 1 de la actividad 1 es la excepción fija del original: tres `rasposo`.
- **Retos 3 y 4 (de observación):** un distractor de cada grupo no delicado (`rasposo`, `duro`, `blando`), y uno de ellos es el **gemelo** del modelo cuando existe (obligatorio en el reto 4). La brisa deja de ser pista: el gemelo de tela (saco de yute, felpudo) también ondula, y los objetos que no son de tela flotan igual que el modelo. Hay que mirar la textura (fibras finas y brillo frente a tramado grueso, granitos, huequitos o reflejo duro).
- Sin vidas, sin puntos, sin temporizador, sin «game over». Un error se explica, todo vuelve a su sitio y se reintenta **con las mismas opciones**. La opción equivocada **sigue disponible**.
- La voz que **nombra** la semejanza («Seda y tela suave tienen texturas semejantes») suena **después** del gesto del niño. La exploración muestra la evidencia (ondula, susurra, raspa, rebota, brilla duro) sin decir cuál es la pareja.
- Entre retos, transición corta (≈1,2 s) propia del escenario. Al cuarto reto, cierre de la actividad y transición automática a la siguiente.
- Datos en `config.json`; reglas en `reglas.js`; dibujo y animación en `escena.js` y `graficos.js` (§ 5). Una mecánica solo pregunta a `reglas.js` «¿esta opción es del grupo del modelo?».

### 12.4 Personajes y escenario común

- **Zoe y Zeus** siempre en 3D (`personajes-3d.js`). Se eliminan los GIF del paquete actual. **Zoe** es la anfitriona del taller de telas: presenta las actividades 1 y 2 (aparece con una pequeña animación de bienvenida, **señala la seda** con el brazo y luego gira la cabeza hacia las opciones) y da los aciertos de las actividades 1, 2 y 3 y las pistas de error de la 4. **Zeus** presenta las actividades 3 y 4, da las pistas de error de las actividades 1, 2 y 3 y el acierto de la 4. Así cada voz repite el reparto del pedido. Durante el reto, los dos quedan pequeños en las esquinas inferiores (Zoe a la izquierda, Zeus a la derecha, ≈160 px de alto) con animación de reposo, y **reaccionan**: aplauden y saltan en el acierto, ladean la cabeza en el error. Si el equipo no da para dos modelos 3D en vivo (tableta), se ocultan durante el reto y solo aparecen en presentaciones, aciertos y cierres, como en el § 10 (§ 4).
- **Sedita, la gusanita de seda:** mascota guía nueva dibujada en Phaser 2D (como Mota en el § 10 y Rasqui en el § 11). Gusanita color crema con mejillas rosadas, antenitas con bolitas de luz y un capullo de hilo dorado a la espalda como mochila. Vive sobre una hoja de morera en el borde de cada escenario. Mira hacia la opción que el niño toca, se enrolla avergonzada en su hoja con los errores (sin señalar nada) y en los aciertos teje un corazoncito de hilo dorado en el aire. No va al SQL.
- **Paleta común:** violeta del juego (`#a855f7`) con lavanda, rosa perla y dorado mágico; maderas claras. El color de acento de `delicado` (rosa perla) solo aparece **después** de acertar, para no delatar.
- **Instrucción visual superior** en las cuatro actividades: una cinta de seda con tres íconos grandes, sin texto que leer: el modelo en miniatura, un signo «=» de dos manos que se juntan y un signo «?» que late. Así el niño de 3 años entiende «busca el que es igual a este».
- **Fondo reactivo:** tres capas de paralaje (fondo, medio, primer plano); elementos en reposo lentos y de bajo contraste; reacción fuerte solo a un gesto o a un cierre (§ 12.13). Los elementos decorativos reaccionan al puntero o al dedo: una tela colgada, una flor o una bobina tocadas fuera de la zona de juego se mecen y suenan suave (no cuenta como jugada).
- **Progreso y contador de parejas:** si `mostrarProgreso`, arriba a la derecha cuatro gemas con forma de **carrete de hilo dorado** (una por actividad) y bajo la gema en curso cuatro **ranuras de insignia** (una por reto). Cada acierto lanza una insignia (medallón con las dos miniaturas unidas por un hilo) que vuela a su ranura.

### 12.5 Actividad 1 — ¡Buscando la Pareja Delicada de la Seda! (original, conservada)

**Foco:** asociación suave / lisa / delicada. **Mecánica (`hilo`):** poner el dedo en la seda del marco y llevarlo hasta la opción semejante; un hilo de luz dorado sigue al dedo. También vale al revés (de la opción al marco). La opción bajo la punta del hilo se ilumina (radio `trazoPx`, 120 px). Tocar una opción sin trazar solo la hace susurrar su textura; nunca elige.

**Escenario: «El Espejo de los Hilos de Luz»**, un taller mágico de telas, en capas:
- **Fondo:** pared de madera clara con arcos; **estanterías** altas con rollos de tela de colores, bobinas de hilo, frascos de botones y cristales; telas largas que cuelgan del techo y **ondulan** despacio; una ventana grande con cortinas de gasa por donde entra luz dorada; **cristales** colgados que proyectan arcoíris lentos sobre la pared.
- **Medio:** **telas flotantes** (pañuelos de colores) que cruzan el taller muy despacio con la brisa; **cintas de seda** que se enroscan en el aire; **hilos luminosos** que van de una bobina a otra como una tela de araña dorada; una rueca de hilar que gira sola; motas de luz en el rayo de la ventana.
- **Izquierda:** el **marco iluminado** dorado con volutas, de pie sobre una peana. Dentro, la **manta de seda** (§ 12.9): tela fina color lavanda perla, superficie lisa con un **reflejo** que la recorre de un lado al otro cada pocos segundos, **ondulaciones** naturales que viajan de un borde al otro como si la empujara una brisa, bordes ligeramente curvos y un dobladillo que se levanta. Debe leerse sin duda como tela delicada, nunca como una lámina rígida.
- **Centro:** el **espejo mágico** grande, ovalado, de **marco dorado** con hojas y flores talladas; superficie de azogue que ondula como agua; dos hilos de luz giran a su alrededor en sentidos opuestos. Un camino de luz tenue lo une con el marco.
- **Derecha:** las **opciones**, cada una sobre su **pedestal de cristal flotante** (disco con sombra en el suelo) que sube y baja a ritmo distinto, en arco para que todas queden a la misma distancia del espejo. 4 pedestales en el reto 1, 3 en el reto 2 y 4 en los retos 3 y 4. Cada opción tiene volumen, tamaño ≥110 px en tableta y su animación de reposo (§ 12.9).
- **Primer plano:** borde de una mesa de costura con un costurero abierto, un alfiletero con forma de tomate, tijeras de juguete de punta redonda y una cinta métrica que cuelga y se mece; se mueven un poco con el puntero (paralaje).
- **Arriba:** la cinta de instrucción (§ 12.4). Sedita asoma en su hoja junto al marco.

**Presentación de la actividad (pedido, en orden):**
1. Las lámparas se encienden, las telas del techo ondulan más fuerte un instante y el espejo despierta con una onda.
2. **Zoe 3D** aparece junto al marco con una pequeña animación de bienvenida (saluda con la mano y da un saltito).
3. Zoe **señala la manta de seda**.
4. La tela **se mueve suavemente** (una ola recorre la manta).
5. Un **brillo recorre su superficie** de un borde al otro.
6. Las cuatro opciones **se iluminan brevemente** una tras otra (blanco, nunca dorado), para invitar a observarlas. Zoe se retira a su esquina.
- Audio de Zoe (reto 1, automático): «¡Subimos de nivel! Mira qué lisa y delicada es la seda. Encuentra el objeto que tiene una textura parecida a la seda.»

**Retos:**

| Reto | Modelo | Opciones | Cómo se arma |
|---|---|---|---|
| 1 | Manta de seda (fija) | 4 | Pareja: **tela suave**. Distractores: **piedra rugosa**, **corteza de árbol** y **hoja de lija** (los del original). Las cuatro fijas, **posición al azar** (ya no siempre en el tercer lugar). |
| 2 | Sorteado de `delicado` (no seda) | 3 | Pareja `delicado`; distractores 1 `rasposo` + 1 `duro` sorteados (§ 12.10). |
| 3 | Sorteado de `delicado` | 4 | Pareja `delicado`; 1 `rasposo`, 1 `duro`, 1 `blando`; uno es el gemelo del modelo si existe. |
| 4 | `delicado` con gemelo | 4 | Igual que el 3, con el gemelo obligatorio. |

Presentación de los retos 2 a 4 (voz corta de Zoe): «¡Mira {el modelo}! Es suave y delicad{a|o}. ¿Cuál se siente parecido?».

**Interacción:**
- Pasar el puntero (PC) sobre una opción la levanta un poco y la ilumina en blanco (el dorado es del acierto). En la tableta no hay hover.
- La seda del marco late con un aro de luz suave: de ahí sale el hilo.
- **Trazar es la elección.** El hilo sigue al dedo con chispitas; al soltar sobre una opción (tras un trazo de más de 40 px) el hilo **se tensa** en línea recta, la opción hace su **animación de selección** y después se evalúa. Soltar en el aire no es error: el hilo se enrolla de vuelta.
- Mientras se evalúa una opción, nada más responde (se evita el doble trazo).

**Respuesta correcta (seda + tela suave en el reto 1), en el orden del pedido:**
1. La tela suave se ilumina con **contorno dorado** pulsante.
2. La manta de seda y la tela suave **comienzan a flotar** fuera del marco y del pedestal.
3. Las dos se **acercan lentamente al espejo** mágico, ondulando en el camino.
4. Aparecen **pequeños hilos luminosos** que salen de los bordes de cada tela y se buscan.
5. Las dos telas **se entrelazan** de forma delicada: se cruzan en una trenza suave de dos colores frente al espejo.
6. Una **corriente mágica** (luz que viaja como una ola) **recorre las fibras** de la trenza.
7. El espejo emite una **onda de luz** (anillo que se expande por toda la escena y empuja un poco las telas flotantes del fondo).
8. **Destellos dorados y partículas suaves** (motas y pétalos de luz) caen despacio.
9. Las dos telas quedan unidas dentro de una **insignia de pareja encontrada** (medallón dorado con la trenza dentro) que sale del espejo y vuela a su ranura del contador.
10. Audio de Zoe: «¡Muy bien! Seda y tela suave tienen texturas semejantes.» (en los demás retos: «¡Muy bien! {Modelo} y {pareja} tienen texturas semejantes.»). **Después del audio**, melodía corta de éxito (`armonia` + `estrellitas`).
11. **Celebración:** Zoe celebra con una animación alegre (salta y gira); el espejo se ilumina por completo; las dos telas hacen una **pequeña danza flotante** (dos giros en espiral) antes de entrar en la insignia; el taller reacciona: lámparas más brillantes, telas del techo que ondulan en ola, bobinas que giran, arcoíris más intensos; Sedita teje su corazoncito.
12. Avance automático al siguiente reto tras ≈1,2 s.

**Respuesta incorrecta — piedra rugosa o lija** (y, en general, cualquier `rasposo` o `duro` de la actividad 1):
- El objeto **se ilumina brevemente** (blanco cálido, no rojo).
- El espejo produce una **pequeña vibración visual** (±4 px, 0,3 s) y su **luz se interrumpe** un instante (parpadeo suave a media intensidad).
- Aparecen **pequeñas ondas** concéntricas en el azogue que no llegan a formar el anillo del acierto: la textura no coincide.
- El hilo **se afloja** y se enrolla de vuelta hacia el marco; el objeto **vuelve suavemente** a su pedestal.
- **Pista visual:** en el espejo se ve la **seda moviéndose suavemente** (reflejo de la manta que ondula), para recordar que se busca algo delicado. Nunca señala una opción.
- Audio de Zeus: «¡Ese objeto raspa o es muy duro! Busca otra tela que se sienta suave.»

**Respuesta incorrecta — corteza de árbol** (y, en general, cualquier `rasposo` rugoso: corteza, roca, coco, piña):
- La corteza hace su **animación de textura rugosa**: tiembla en pasos cortos, sus **grietas se marcan** con líneas oscuras y suelta **pequeñas partículas** de corteza que caen.
- El espejo se ilumina de **ámbar** durante un instante (≈0,5 s) y vuelve a su luz normal.
- La corteza **vuelve** a su pedestal.
- Audio de Zeus: «¡La corteza es rugosita! La seda es lisa y delicada. Busca una tela suave.»

**Respuesta incorrecta — `duro`** (retos 2 a 4): el objeto da un **«toc»** seco y suave, no se dobla nada (gira entero como un bloque), suelta un destello duro y vuelve. Zeus: plantilla `duro` (§ 12.11).
**Respuesta incorrecta — `blando`** (retos 3 y 4): el objeto **se aplasta** (escala vertical 0,6), suelta burbujitas, recupera su forma con rebote y vuelve. Zeus: plantilla `blando` (§ 12.11).

En todos los errores: sonido suave de campanita que sube (`ups`, nunca un zumbido), Sedita se enrolla en su hoja, Zoe y Zeus ladean la cabeza. **Nuevo intento inmediato**, sin restar nada.

**Transición entre retos:** el espejo absorbe la insignia con un remolino de hilos; el marco se oscurece y presenta el modelo nuevo con su halo y su ola; los pedestales bajan y suben con las opciones nuevas (4 → 3 en el reto 2: un pedestal se va por la derecha; 3 → 4 en el reto 3: entra uno nuevo).

**Cierre de la actividad:** el espejo se abre del todo y teje en el aire las cuatro trenzas del recorrido, que se unen en un tapiz pequeño y brillante; lluvia de pétalos de luz; todas las telas del taller ondulan a la vez; Sedita da una voltereta. Zoe: «¡Qué bien! ¡Encontraste las parejas del Espejo Mágico!». Transición: el azogue se vuelve una cortina de seda, la brisa la abre y aparece el jardín.

### 12.6 Actividad 2 — ¡El Jardín de las Telas Susurrantes!

**Foco:** encontrar la textura semejante entre opciones que **se mueven**. **Mecánica:** detener una opción que flota con un toque (explorar) y elegirla con un segundo toque **o** arrastrándola hasta la tela modelo. Las dos formas valen; el niño usa la que le salga.

**Escenario: el jardín mágico de las telas.**
- **Fondo:** cielo de tarde rosado con nubes lentas; colinas suaves; **árboles grandes con cintas de tela colgando** de las ramas (de colores, que ondean con la brisa); un arco de flores a lo lejos.
- **Medio:** **flores grandes** con pétalos suaves que se abren y cierran despacio; **pequeños puentes de hilo** entre dos árboles por los que cruza de vez en cuando una ardillita; **rocas y troncos con corteza** visibles en el suelo (contraste de texturas a propósito, como decorado); **hilos mágicos** dorados que recorren el escenario de árbol en árbol; **mariposas luminosas**; **pequeñas criaturas**: un conejito que asoma entre las flores y un pajarito en una rama que gira la cabeza hacia lo que el niño toca.
- **Partículas** brillantes (polen y semillas de diente de león) que flotan con la brisa.
- **Izquierda, en una rama baja:** la **tela modelo** colgada de un cordel de guirnalda que cruza la parte alta del escenario, con un pequeño halo. El cordel tiene **4 ganchitos vacíos** (uno por reto) donde irán los banderines.
- **Zona de vuelo:** la mitad derecha y central del jardín. Las **opciones** (3 o 4) flotan en **trayectorias suaves en forma de ocho**, cada una a su ritmo, a velocidad lenta (≈40 px/s), entre las flores y los árboles, sin salir de un área segura y sin taparse entre sí (separación mínima de 160 px).
- **Primer plano:** flores desenfocadas que se mecen con el puntero (paralaje). Sedita en una hoja de morera.

**Presentación de la actividad:** la brisa sopla fuerte un instante: las cintas de los árboles ondean, las flores se abren y las opciones **entran volando** una a una desde detrás de los árboles. **Zoe 3D** aparece en el camino del jardín, **presenta la tela modelo** (la señala y la tela se mece) y se retira a su esquina.
- Audio de Zoe (reto 1): «¡Bienvenido al jardín de las telas! Mira la seda y encuentra la tela que se siente parecida.»
- Retos 2 a 4: «¡Escucha cómo susurran! ¿Cuál se siente como {el modelo}?».

**Modelos:** reto 1 manta de seda; retos 2 y 3 de `delicado`; reto 4 de `delicado` con gemelo (§ 12.3).

**Interacción:**
1. **Detener y explorar:** tocar una opción que vuela. Se **detiene** en el aire con una sacudida suave, crece un poco y hace su **animación de textura** («susurra» lo que es): lo delicado ondula y suena `fsss` (susurro de tela); lo rasposo vibra y suelta polvillo con `rasc`; lo duro gira entero con `toc`; lo blando se aprieta con `squish`. **Las opciones cercanas se apartan** un poco, meciéndose como telas en el viento (reacción del pedido), y las flores bajo ella se abren.
2. La opción detenida queda quieta **4 s** (con un anillo blanco que se va llenando, solo visual) y luego retoma su vuelo. Tocar otra opción detiene esa y suelta la anterior.
3. **Elegir:** tocar **otra vez** la opción detenida, **o** arrastrarla (con el dedo o el mouse) hasta la tela modelo; a menos de 140 px del modelo, el imán la atrae. Soltarla lejos del modelo no es error: vuelve a volar.
4. El primer toque sobre una opción en vuelo nunca elige.

**Respuesta correcta:**
- La opción se ilumina con contorno dorado y **se desplaza volando hacia la tela modelo**, ondulando.
- Las dos **flotan juntas** un instante, giran y **se entrelazan formando una pequeña guirnalda mágica**: un banderín de dos telas trenzadas que se cuelga en su ganchito del cordel.
- **Las flores se abren** todas a la vez; **los hilos mágicos se iluminan** en cadena de árbol en árbol; **partículas suaves** (polen dorado) suben; las mariposas vuelan en círculo; el conejito salta.
- Insignia al contador. Melodía `guirnalda` (arpa con campanitas).
- Audio de Zoe: «¡Encontraste la tela delicada! ¡Las dos son suaves!»

**Respuesta incorrecta:**
- La opción **se balancea** de lado a lado (como diciendo «no» con el cuerpo), hace la animación de error de su grupo y **regresa a su posición** en la trayectoria, retomando el vuelo.
- Pista amable: la tela modelo ondula sola un instante (recuerda «suave y delicada»), sin señalar ninguna opción. El pajarito ladea la cabeza; Sedita se enrolla en su hoja.
- Sonido `duda` (dos notas suaves).
- Audio de Zeus: «¡Esa textura es diferente! Busca otra tela que sea suave y delicada.» seguido de la frase corta del grupo del objeto (§ 12.11).

**Transición entre retos:** las opciones que quedan salen volando hacia el cielo como cometas; el cordel corre un poco y presenta una tela modelo nueva colgada de la rama; las opciones nuevas entran desde detrás de los árboles (3 → 4 en el reto 3).

**Cierre de la actividad:** la guirnalda completa (4 banderines) se ilumina y ondea; todas las flores del jardín se abren, las cintas de los árboles bailan, las mariposas forman un corazón y caen pétalos. Zoe: «¡Qué bonito! ¡La guirnalda del jardín tiene todas sus parejas!». Transición: una cinta larga de seda cruza la pantalla, la cámara la sigue y entra en el taller del cofre.

### 12.7 Actividad 3 — ¡Los Ovillos Misteriosos!

**Foco:** reconocer texturas semejantes **descubriendo** lo escondido. **Mecánica (`ovillos`):** girar el dedo en círculos sobre un ovillo hasta desenrollarlo (`vueltas`: 1,5 vueltas) y deslizar el objeto que aparece hasta la cesta de la seda. Un toque sobre el objeto descubierto lo explora; no elige.

**Escenario: «El cuarto de las hilanderas».**
- **Fondo:** papel tapiz rosado con florecitas, ventana redonda con gasa, estante con ovillos de colores, suelo de tablones con alfombra trenzada e hilos sueltos.
- **Arriba:** la **repisa de las parejas**, vacía al empezar (4 lugares, uno por reto).
- **Izquierda:** la **cesta de mimbre** con la seda (o el modelo del reto) reposando dentro con un halo suave. Vibra diciendo «no» con los errores.
- **Centro y derecha:** 3 o 4 **ovillos** grandes (radio 80 px) de colores sorteados que no delatan nada; cada uno tiene una punta de hilo que se mece.
- **Vida:** una rueca que gira en el rincón, un **gatito** que pasea con un ovillito y salta con los aciertos, pelusitas que flotan y, cada ≈3 s, un ovillo cerrado al azar **tiembla** (algo se mueve dentro: invita, nunca delata). Sedita junto a la cesta.

**Presentación:** los ovillos llegan rodando desde la derecha y la seda aparece en la cesta. **Zeus 3D** presenta.
- Audio de Zeus (reto 1): «¡Mira la seda! Gira el dedo sobre los ovillos para desenrollarlos y encuentra el material que se siente parecido.»
- Retos 2 a 4: «¡Más ovillos! ¿Cuál esconde algo como {el modelo}?».

**Modelos:** reto 1 manta de seda; retos 2 y 3 de `delicado`; reto 4 de `delicado` con gemelo (§ 12.3).

**Interacción:**
1. **Desenrollar:** girar el dedo sobre un ovillo. El ovillo gira con el dedo, suelta hilo al suelo y se achica; al completar las vueltas se desenrolla del todo con un `fiuuu`, el objeto aparece con estrellitas y hace su gesto de textura. Los movimientos bruscos (saltos de ángulo grandes) no cuentan. Los ovillos abiertos quedan abiertos.
2. **Explorar:** tocar el objeto descubierto repite su gesto.
3. **Elegir:** arrastrar el objeto hasta la cesta (imán de `imanPx`, 150 px, con aro dorado) **o** darle un **empujón** rápido en dirección a la cesta (más de 700 px/s y apuntando a ella). Soltarlo en otro lado lo devuelve a su lugar; no es error.

**Respuesta correcta:** el objeto entra a la cesta, la seda y él suben juntos, **el hilo de su ovillo los envuelve** en vueltas de su color, chispas y `guirnalda`; insignia; la pareja vuela en arco a su lugar de la repisa. El gatito salta; Sedita teje su corazoncito. Audio de Zoe: «¡Qué bien! ¡Encontraste otro material delicado y suave!»

**Respuesta incorrecta:** la cesta vibra («no»), el objeto hace la animación de error de su grupo y **vuelve sobre su hilo** a donde estaba (sigue disponible). Pista: la seda de la cesta ondula y suelta su brillo, sin señalar ninguna opción. El gatito ladea la cabeza. Sonido `ups`. Audio de Zeus: «¡Ese material es diferente! Busca algo que se sienta suave como {el modelo}.» más la frase corta del grupo (§ 12.11).

**Transición entre retos:** lo que no fue pareja se va rodando por la derecha; llegan ovillos nuevos (3 → 4 en el reto 3).

**Cierre de la actividad:** las parejas de la repisa bailan, la rueca gira rápido, lluvia de burbujas de colores, el gatito da saltos y los ovillos que quedaban se van rodando. Zeus: «¡Qué gran descubrimiento! ¡Desenrollaste todos los ovillos misteriosos!».

### 12.8 Actividad 4 — ¡El Telar Giratorio de los Hilos Gemelos!

**Foco:** reconocer texturas semejantes **eligiendo con dos gestos separados**. **Mecánica (`telar`):** girar la rueda de bobinas hasta dejar una bajo la aguja y mantener pisado el pedal `pedalMs` (700 ms). Nada se arrastra.

**Escenario: «El taller del telar mágico».**
- **Fondo:** muro de piedra azulada, viga con madejas de colores colgadas, suelo de tablones.
- **Izquierda:** el **telar** de madera con la urdimbre blanca; arriba, la seda (modelo) colgada del travesaño, unida a la aguja por un hilo crema; abajo, la **tela tejida**, que crece una franja por cada pareja con las dos miniaturas bordadas; una lanzadera que va y viene. Debajo, el **pedal** con una huellita de pie que se ilumina cuando hay una bobina lista; una barra dorada se llena mientras se mantiene pisado.
- **Centro-derecha:** la **rueda** grande (radio 205 px) con 3 o 4 **bobinas** (discos de color con el objeto encima, ≥110 px) y, arriba, la **aguja**.
- Sedita abajo a la derecha.

**Presentación:** la seda baja rebotando al telar y la rueda entra girando mientras las bobinas aparecen una a una. **Zeus 3D** presenta.
- Audio de Zeus (reto 1): «¡El telar mágico necesita tu ayuda! Gira la rueda hasta el material que se siente como la seda y pisa el pedal.»
- Retos 2 a 4: «¡Otra vuelta al telar! Mira {el modelo}.»

**Modelos:** reto 1 manta de seda; retos 2 y 3 de `delicado`; reto 4 de `delicado` con gemelo (§ 12.3).

**Interacción:**
1. **Girar:** arrastrar el dedo alrededor del aro. La rueda sigue al dedo, conserva la inercia al soltar y **encaja suave** con la bobina más cercana bajo la aguja. Un toque (sin girar) sobre una bobina la trae hasta la aguja.
2. **Explorar:** cada bobina que queda bajo la aguja suena su nota (`hiloTenso`) y hace su gesto de textura; un aro dorado la marca y el pedal se ilumina.
3. **Elegir:** mantener pisado el pedal 0,7 s. Soltar antes no es error (la barra se vacía). Si la rueda se está moviendo, el pedal no hace nada.
4. Al cumplirse el tiempo: la aguja baja, una **luz recorre el hilo** de la bobina a la seda (`escaneoMs`, 1 s) y se evalúa.

**Respuesta correcta:** la bobina vuela en arco junto a la seda, se trenzan con chispas (`entrelazar`), la lanzadera cruza rápido y **teje una franja nueva** del color de la pareja con las dos miniaturas bordadas; insignia. Audio de Zeus: «¡Excelente! ¡El telar tejió dos texturas semejantes!»

**Respuesta incorrecta:** la aguja rebota, el hilo **se afloja** y se ondula, la bobina hace la animación de error de su grupo y **la rueda se desliza** sola a otra posición (el niño no repite el mismo pedal sin mirar). Pista: la seda ondula y suelta su brillo. Sonido `desacuerdo`. Audio de Zoe: «¡Ese material no es tan delicado! Busca uno que sea suave como {el modelo}.» más la frase corta del grupo (§ 12.11).

**Transición entre retos:** las bobinas que quedan se recogen hacia el eje y la rueda trae las nuevas (3 → 4 en el reto 3).

**Cierre de la actividad:** la rueda gira veloz, la lanzadera baila, las miniaturas de la tela saltan y cae confeti. Zeus: «¡Lo lograste! ¡El telar tejió la gran tela de las parejas!». Después, el **cierre global** (§ 12.14).

### 12.9 Catálogo de objetos y texturas

**Grupos de textura** (solo este juego). Dos cosas son pareja si y solo si son del mismo grupo.

| Grupo | Qué se siente | Color de acento (solo tras acertar) | Animación de reposo con brisa (retos 1-2) |
|---|---|---|---|
| `delicado` | suave, liso y fino; se dobla, se mueve con el aire, acaricia | rosa perla | ondula (tela) o se mece con pelusa (algodón, pluma, peluche) |
| `rasposo` | áspero o rugoso: granitos, grietas, bultos, tramado grueso que raspa | ámbar | flota entero; las telas rasposas (yute, felpudo) se mecen tiesas |
| `duro` | duro y rígido; puede ser liso y brillar, pero no se dobla | azul cristal | flota entero con un destello |
| `blando` | blando y con huequitos: se aplasta y vuelve | amarillo | flota entero y «respira» un poco |

**Lejanos y vecinos.** Para un modelo `delicado`, `rasposo` y `duro` son **lejanos** (retos 1 y 2). `blando` es **vecino** (la esponja y la espuma también son blanditas al tacto) y solo entra en los retos 3 y 4. El reto 1 de la actividad 1 usa solo `rasposo` porque es el original.

**Objetos.** Dibujo del inventario común salvo los marcados «propio» (dibujo en `graficos.js`, portado del SVG de `img/` actual o copiado del motor de la lija, § 11):

| Grupo | Objetos (id) | Origen |
|---|---|---|
| `delicado` | manta de seda (`mantaSeda`), tela suave (`telaSuave`), pañuelo delicado (`panuelo`), tela aterciopelada (`terciopelo`), copo de algodón (`algodon`), pluma de ave (`pluma`), osito de peluche (`peluche`), conejito de peluche (`conejo`), pollito de peluche (`pollito`), pompón (`pompon`), cobija (`cobija`), tela de algodón (`telaAlgodon`), ovejita (`oveja`) | inventario; `panuelo` = ficha `seda` del inventario («Pañuelo de seda») con nombre «Pañuelo delicado»; **propios:** `mantaSeda` (de `img/seda.svg`, ampliado: manta grande lavanda perla con ondas y reflejo animable por capas), `telaSuave` (ya en el motor de la lija), `terciopelo` (tela doblada color vino con brillo aterciopelado que cambia de tono según el ángulo) |
| `rasposo` | hoja de lija (`lija`), corteza de árbol (`corteza`), piedra rugosa (`piedra`), roca irregular (`roca`), estropajo (`estropajo`), ladrillo (`ladrillo`), felpudo (`felpudo`), piedra pómez (`piedraPomez`), saco de yute (`sacoYute`), coco (`coco`), piña (`pina`) | inventario; `roca` propio (motor de la lija); `sacoYute` propio (de `img/saco_yute.svg`: tela doblada color paja con tramado grueso y fibras sueltas) |
| `duro` | piedra lisa (`piedraLisa`), piedra de río (`cantoBlanco`), bloque de madera (`madera`), vidrio (`vidrio`), azulejo (`azulejo`), canica (`canica`), taza (`taza`), plato (`plato`), botón (`boton`), huevo (`huevo`) | inventario; **propios:** `piedraLisa` (de `img/piedra_lisa.svg`: canto ovalado gris lavanda **con reflejo brillante**, el gemelo de la seda), `madera` (de `img/madera.svg`, con vetas), `vidrio` y `azulejo` (motor de la lija) |
| `blando` | esponja (`esponja`), bloque de espuma (`espuma`), esponja de baño (`esponjaBano`), malvavisco (`malvavisco`), tajada de pan (`pan`), ponqué (`ponque`) | inventario; `espuma` y `esponjaBano` propios (motor de la lija) |

Cada grupo tiene al menos 6 objetos. Por actividad se gastan, como máximo, 8 `delicado` (4 modelos y 4 parejas), 5 `rasposo` (3 en el reto 1 de la actividad 1, uno por reto en las demás), 4 `duro` y 2 `blando`, así que dentro de una actividad nunca hace falta repetir un objeto. Entre actividades se reutilizan de forma controlada (§ 12.10).

**Gemelos visuales** (distractor sutil de los retos 3 y 4; `ficha.gemelo`):

| Modelo | Gemelo | Por qué confunde |
|---|---|---|
| `mantaSeda`, `panuelo` | `piedraLisa` (duro) | lisa, lavanda y con el mismo reflejo brillante |
| `telaSuave`, `telaAlgodon` | `sacoYute` (rasposo) | misma tela doblada, mismo tamaño |
| `terciopelo`, `cobija` | `felpudo` (rasposo) | rectángulo con pelito, color parecido |
| `algodon`, `oveja` | `malvavisco` (blando) | blanco, redondeado, esponjado |
| `pompon` | `esponjaBano` (blando) | bola de color con superficie irregular |
`pluma`, `peluche`, `conejo` y `pollito` no tienen gemelo: ningún objeto no delicado se les parece lo bastante sin volverse ambiguo.

Si el modelo no tiene gemelo, los distractores del reto 3 se sortean normal. El reto 4 solo usa modelos con gemelo (sin contar `mantaSeda`, que ya es el reto 1): `panuelo`, `telaSuave`, `telaAlgodon`, `terciopelo`, `cobija`, `algodon`, `oveja`, `pompon`. Son 8, así que alcanzan para las cuatro actividades sin repetir modelo.

**Excepción del reto 1 de la actividad 1.** Es el único reto con tres distractores del mismo grupo (piedra rugosa, corteza, lija, todos `rasposo`). `validarReto` lo acepta porque la actividad lo declara con `fijas` (§ 12.15).

**Quedan fuera** (para que nunca haya dos respuestas correctas ni combinaciones ambiguas):
- `almohada`, `colchon`, `cojin`: son blandos, pero un niño de 3 años los siente delicados (misma decisión que la almohada del § 11).
- `lana`, `gorro`, `guante`, `pantuflas`, `musgo`, `toalla`: suaves, pero con pelo largo o rizo que algunos niños sienten «picoso»; confunden con el saco de yute.
- `papelBond`, `papel_periodico`: ¿liso o delicado? ambiguo.
- `bola_nieve`, `hielo`: frío, no textura. `plastico_burbujas`, `malla_metalica`, `hoja_seca`, `esponja_alambre`: ambiguos para 3 años.
- `manzana`, `banano`, `globo`, `cuchara`: lisos pero no aportan; `globo` y `cuchara` quedan para la demo.
- `cepillo` (cerdas: ¿suave o áspero?), `rallador` y `lima` (filo).
- `retazoSeda` (reservado para la demo, § 12.12).

**Ficha de cada objeto** (en `config.json`, mismo formato del § 11.9):

```json
"mantaSeda": {
  "nombre": "Manta de seda",
  "corto": "Seda",
  "articulo": "la",
  "demostrativo": "esa",
  "genero": "a",
  "grupo": "delicado",
  "descripcion": "Tela fina color lavanda perla, lisa, con ondulaciones que viajan de un borde al otro y un reflejo de luz que la recorre; bordes curvos y un dobladillo levantado.",
  "rasgos": ["suave", "lisa", "delicada", "se mueve con el aire"],
  "dibujo": "mantaSeda",
  "gemelo": "piedraLisa",
  "pareja": "telaSuave",
  "sonido": "fsss",
  "animaciones": { "reposo": "ondular", "seleccion": "ola", "acierto": "entrelazar", "error": "ondular" }
}
```

- `id` (la clave), `nombre`, `corto`, `articulo`, `demostrativo`, `genero` (concordancia `{a|o}`), como en el § 11.
- `grupo`: **única clave que decide** el acierto. El nombre nunca decide (§ 4).
- `descripcion`: cómo se dibuja su textura (guía para `graficos.js` y para revisar el dibujo).
- `rasgos`: alimentan las frases de error; no deciden.
- `dibujo`: `InventarioTexturas.dibujos()` o dibujo propio (los propios mandan). Se rasteriza a textura de Phaser con volumen. Las telas `delicado` se dibujan en **3 franjas** (malla de 3 tiras) para poder ondularlas sin shaders.
- `gemelo` (opcional): id de otro grupo; `validarConfig` comprueba que exista y que su grupo sea distinto.
- `pareja` (opcional): respuesta preferida cuando el objeto es modelo. Solo la seda la usa, y solo en el reto 1 de la actividad 1.
- `sonido` (opcional) y `animaciones` (opcionales: si falta alguna, la del grupo).

**Animaciones por grupo** (las fichas pueden sobrescribirlas):

| Grupo | Reposo | Selección | Acierto | Error |
|---|---|---|---|---|
| `delicado` | ondula con la brisa / se mece con pelusa | ola que la recorre, se eleva, `fsss` | se entrelaza con el modelo; pétalos de luz | ondula y vuelve despacio (solo en la demo: nunca es error en la partida) |
| `rasposo` | flota entero; tela rasposa tiesa | vibra rápido (±3 px), polvillo, `rasc` / `croc` | — (nunca es pareja) | grietas o granitos marcados, partículas que caen, vuelve |
| `duro` | flota entero con destello | gira entero como bloque, `toc` / `ting` | — | «toc», destello duro, gira sin doblarse, vuelve |
| `blando` | flota y «respira» | se aprieta y recupera, `squish` | — | se aplasta (0,6), burbujitas, rebote, vuelve |

**Sonido opcional por objeto:** `fsss` (telas), `fluff` (algodón, pluma, peluches), `rasc` (lija, estropajo, felpudo, yute), `croc` (corteza, roca, piedra, coco, piña), `toc` (piedras lisas, madera, botón), `ting` (vidrio, azulejo, canica, taza, plato), `squish` (blandos).

### 12.10 Selección aleatoria

`reglas.js` (`ReglasPareja`, copiado del motor de la lija y ajustado) sortea **al comenzar cada reto**, antes de su presentación; el resultado no cambia hasta que el reto se resuelve.

1. **Modelo.** Según `reto.modelo`: `"mantaSeda"` (fijo) en el reto 1; `"grupo:delicado"` en los retos 2 y 3 (prefiere objetos que no fueron modelo en la partida); `"grupo:delicado+gemelo"` en el reto 4 (solo modelos con `gemelo`, sin la seda).
2. **Pareja.** `ficha.pareja` si existe y es el reto 1 de la actividad 1; si no, otro objeto `delicado` distinto del modelo, no usado en la actividad. Se prefiere una pareja que **no** sea el mismo tipo de objeto que el modelo cuando haya opción (algodón → pluma mejor que algodón → oveja), para que el niño asocie por textura y no por forma.
3. **Distractores.**
   - Actividad 1, reto 1: `piedra`, `corteza`, `lija` (fijos).
   - Retos 1 y 2 (3 opciones): un `rasposo` y un `duro`.
   - Retos 3 y 4 (4 opciones): uno de `rasposo`, uno de `duro` y uno de `blando`. Si el modelo tiene `gemelo`, el distractor de ese grupo es el gemelo (en el reto 4, siempre).
   - Ningún distractor es `delicado`; fuera del reto fijo, nunca dos del mismo grupo; nunca dos correctas.
4. **Sin repetidos.** Ningún objeto dos veces en un reto; nunca repite un objeto dentro de la misma actividad. Entre actividades se prefieren objetos no vistos; si se agotan, se reutilizan primero los vistos hace más tiempo (reutilización controlada).
5. **No repetir el conjunto.** Si el conjunto de opciones es igual al del reto anterior (en cualquier actividad), se vuelve a sortear.
6. **Posiciones.** Se barajan (en el jardín: la trayectoria; en el cofre: el compartimento; en la máquina: el lugar en la cinta). La correcta **no** repite la posición del reto anterior y no cae más de dos veces en la misma posición dentro de una actividad. En el reto 1 de la actividad 1 la tela suave **nunca** va en el tercer lugar en la primera partida (el paquete viejo la ponía siempre ahí). Así nadie resuelve por memoria de posición.
7. **Firma** en `sessionStorage` (`pednia-pareja-seda-<actividad>`); si se repite la de la última partida, se vuelve a sortear (hasta 5 intentos).
8. **Validación** y **respaldo** como en los § 10.10 y § 11.10: número de opciones (3/4, y 4 en el reto fijo), exactamente una correcta, distractores conformes a la regla del reto, todos con ficha y dibujo; si algo falla, `reto.respaldo` y `console.warn`. Nunca un reto imposible.
9. Reiniciar vuelve a sortear el reto en curso. `rng` como parámetro para probar con semilla.

Funciones (las del § 11.10): `sortearReto`, `validarReto`, `evaluar`, `fraseError`, `progreso`, `validarConfig`. Cambia `sortearReto`: acepta `"grupo:delicado+gemelo"`, distractores lejanos `rasposo` + `duro` y sin contraste.

Ejemplos válidos:
- Actividad 1, reto 1: modelo `mantaSeda`; opciones `lija`, `telaSuave`, `corteza`, `piedra` (orden al azar, tela no en el tercer lugar la primera vez).
- Actividad 2, reto 2: modelo `algodon`; opciones `pluma` (correcta), `ladrillo`, `taza`.
- Actividad 3, reto 3: modelo `peluche` (sin gemelo); opciones `terciopelo` (correcta; se prefiere a `conejo` por ser de otro tipo), `coco`, `madera`, `ponque`.
- Actividad 4, reto 4: modelo `telaSuave`; opciones `panuelo` (correcta), `sacoYute` (gemelo, `rasposo`), `cantoBlanco`, `esponja`.

### 12.11 Voces de Zoe y Zeus

Todas en `config.json`, ninguna en el código; suenan con `texto_voz.js` (TTS).

| Momento | Quién | Texto |
|---|---|---|
| Presentación act. 1 | Zoe | «¡Subimos de nivel! Mira qué lisa y delicada es la seda. Encuentra el objeto que tiene una textura parecida a la seda.» |
| Acierto act. 1 | Zoe | «¡Muy bien! {Modelo} y {pareja} tienen texturas semejantes.» (reto 1: «¡Muy bien! Seda y tela suave tienen texturas semejantes.») |
| Error act. 1 — piedra rugosa, lija | Zeus | «¡Ese objeto raspa o es muy duro! Busca otra tela que se sienta suave.» |
| Error act. 1 — corteza | Zeus | «¡La corteza es rugosita! La seda es lisa y delicada. Busca una tela suave.» |
| Error act. 1 — otros | Zeus | plantilla completa del grupo del objeto elegido (abajo) |
| Cierre act. 1 | Zoe | «¡Qué bien! ¡Encontraste las parejas del Espejo Mágico!» |
| Presentación act. 2 | Zoe | «¡Bienvenido al jardín de las telas! Mira la seda y encuentra la tela que se siente parecida.» |
| Acierto act. 2 | Zoe | «¡Encontraste la tela delicada! ¡Las dos son suaves!» |
| Error act. 2 | Zeus | «¡Esa textura es diferente! Busca otra tela que sea suave y delicada.» |
| Cierre act. 2 | Zoe | «¡Qué bonito! ¡La guirnalda del jardín tiene todas sus parejas!» |
| Presentación act. 3 | Zeus | «¡Mira la seda! Abre los compartimentos del cofre y encuentra el material que se siente parecido.» |
| Acierto act. 3 | Zoe | «¡Qué bien! ¡Encontraste otro material delicado y suave!» |
| Error act. 3 | Zeus | «¡Ese material es diferente! Busca algo que se sienta suave como la seda.» |
| Cierre act. 3 | Zeus | «¡Qué gran descubrimiento! ¡Encontraste todos los materiales delicados del cofre!» |
| Presentación act. 4 | Zeus | «¡La máquina de los hilos necesita tu ayuda! Lleva a la plataforma el objeto que se siente como la seda.» |
| Acierto act. 4 | Zeus | «¡Excelente! ¡La máquina encontró dos texturas semejantes!» |
| Error act. 4 | Zoe | «¡Ese material no es tan delicado! Busca uno que sea suave como la seda.» |
| Cierre act. 4 | Zeus | «¡Lo lograste! ¡La máquina de los hilos gemelos está reparada!» |

En las actividades 2 a 4, cuando el modelo no es la seda, «la seda» de la presentación y del error se cambia por `{el modelo}` (plantilla `{el modelo}` del § 11). «Busca otra tela» solo se dice si el modelo es de tela (`ficha.tela: true`); si no, «busca algo».

**Error adaptado al objeto.** En la actividad 1 la frase completa sale de la plantilla del grupo del objeto elegido (salvo la piedra rugosa, la lija y la corteza del reto 1, que dicen el texto exacto del pedido). En las actividades 2 a 4 se añade, tras la frase del pedido, una frase corta:

| Grupo del objeto elegido | Frase completa (act. 1) | Frase añadida (act. 2 a 4) |
|---|---|---|
| `rasposo` | «¡{Demostrativo} {nombre} raspa! {El modelo} es suave y delicad{a\|o}. ¡Inténtalo otra vez!» | «{Demostrativo} {nombre} raspa.» |
| `duro` | «¡{Demostrativo} {nombre} es muy dur{a\|o}! {El modelo} es suave y se mueve con el aire. Busca algo delicado.» | «{Demostrativo} {nombre} es dur{a\|o}.» |
| `duro` + `liso` en `rasgos` (piedra lisa, vidrio) | «¡{Demostrativo} {nombre} es lisit{a\|o}, pero muy dur{a\|o}! {El modelo} es lis{a\|o} y delicad{a\|o}. Busca algo suave.» | «{Demostrativo} {nombre} es lisit{a\|o}, pero dur{a\|o}.» |
| `blando` | «¡{Demostrativo} {nombre} es blandit{a\|o} y tiene huequitos! {El modelo} es fin{a\|o} y delicad{a\|o}. Busca algo suave.» | «{Demostrativo} {nombre} tiene huequitos.» |

`intro3d` (`textos.conversacion`) se actualiza para anunciar los cuatro lugares: Zoe «¡Hola! Soy Zoe. ¡Hoy la seda busca a sus parejas delicadas!»; Zeus «¡Yo soy Zeus! Vamos al espejo, al jardín, a los ovillos y al telar giratorio.»; Zoe «Mira, toca y compara. ¡Tú puedes!».

### 12.12 Demo automática

Una demo al comienzo de cada actividad, si `accesibilidad.mostrarIntro`. Bloquea el input (`body.demo-lock`), no cuenta y se omite con el botón común (`PedniaOmitirDemo`).

**Aviso: se aparta del pedido en un punto.** El enunciado pide que Zoe señale la tela suave y haga la asociación seda + tela suave. Esa es la respuesta del reto 1 y la regla del proyecto es que **la demo no revela la respuesta** (el niño solo la copiaría). La demo conserva todo lo demás del pedido, pero con **objetos de práctica que no salen en la partida**:

1. Zoe 3D **presenta la manta de seda** en el marco (la señala; la tela ondula y el brillo la recorre).
2. Zoe **explica**: «Mira, la seda es lisa y delicada. Se mueve con el aire.»
3. Entran **cuatro opciones de práctica**: un **retazo de la misma seda** (`retazoSeda`, propio: trozo pequeño lavanda con borde deshilachado), un **cepillo**, una **cuchara** y un **globo**. Se iluminan una por una.
4. Zoe mira las opciones y **señala el retazo**: «¡Este pedacito también es suave y delicado, igual que la seda!»
5. La mano pone el dedo en la seda y **traza el hilo de luz** hasta el retazo; se hace **la asociación completa** con todos los efectos (contorno dorado, flotar al espejo, hilos luminosos, **entrelazado**, corriente por las fibras, onda del espejo, destellos, insignia de práctica que se desvanece).
6. Zoe explica: «¡Así se juega! Busca el objeto que tiene una textura semejante a la seda.»
7. Luego, el botón único **«¡Comenzar a jugar!»** (§ 4) y el reto 1 real con piedra rugosa, corteza, tela suave y lija.

| Actividad | Qué muestra la demo (mismos objetos de práctica) |
|---|---|
| 1 | Lo de arriba. |
| 2 | Tres de práctica vuelan por el jardín; la mano toca el cepillo (se detiene, vibra, las vecinas se apartan), toca el retazo (ondula con `fsss`) y lo toca otra vez; se forma un banderín de práctica que se desvanece. |
| 3 | Dos ovillos de práctica: la mano gira sobre uno (sale el cepillo), luego sobre el otro (sale el retazo) y desliza el retazo hasta la cesta; el hilo los envuelve. |
| 4 | La rueda trae cepillo, retazo y cuchara; la mano gira el aro hasta dejar el retazo bajo la aguja y mantiene pisado el pedal; la lanzadera teje una franja de práctica que no queda. |

En las actividades 2 a 4 la partida sigue sola tras la demo. Apagar la demo no quita el botón de la actividad 1.

### 12.13 Animación, sonido y reacción del escenario

| Actividad | Movimiento en reposo | Reacción al explorar | Acierto | Error | Cierre |
|---|---|---|---|---|---|
| 1 Espejo | telas del techo que ondulan, telas flotantes, cintas de seda, hilos luminosos, rueca, arcoíris, pedestales que flotan | opción que se eleva y hace su gesto | contorno dorado, telas al espejo, hilos, entrelazado, corriente, onda de luz, danza, taller iluminado | vibración y luz interrumpida del espejo, ondas, ámbar con la corteza, seda reflejada como pista | tapiz de cuatro trenzas en el aire |
| 2 Jardín | cintas en los árboles, flores que respiran, mariposas, ardillita en el puente, polen, opciones en vuelo | opción que se detiene; vecinas que se apartan; flores que se abren debajo | guirnalda nueva, flores abiertas, hilos encendidos en cadena, partículas | balanceo y regreso a su vuelo; tela modelo que ondula; pajarito que ladea la cabeza | guirnalda completa, flores y cintas bailando |
| 3 Ovillos | rueca, gatito con su ovillito, pelusitas, ovillos que tiemblan por turno, puntas de hilo que se mecen | ovillo que gira y se desenrolla; objeto que aparece con estrellitas; aro dorado de la cesta | hilo que envuelve a la pareja, gatito que salta, pareja a la repisa | cesta que dice «no», objeto que vuelve sobre su hilo, seda que ondula | parejas que bailan en la repisa, lluvia de burbujas |
| 4 Telar | lanzadera, madejas, urdimbre, rueda con inercia | bobina que suena al llegar a la aguja; pedal que se ilumina y se llena | luz por el hilo, trenzado, franja tejida con la pareja bordada | aguja que rebota, hilo flojo, rueda que se desliza | rueda veloz, tela que baila, confeti |

**Volumen en los objetos (las cuatro):** sombra proyectada en su pedestal, cojín o cinta; luz arriba a la izquierda; borde inferior más oscuro; **reflejo suave que viaja** en las telas delicadas; brillo especular **duro y quieto** en los duros (es la diferencia visible entre la seda y la piedra lisa); pelusa de borde en algodón, pluma y peluches; tramado y fibras sueltas en el yute; granitos y grietas con sombreado de relieve en los rasposos; huequitos con sombra interior en los blandos. Fondo lento y de bajo contraste; reacciones fuertes solo a un gesto o a un cierre.

**Transiciones entre actividades:** un barrido de luz cruza la pantalla bajo un velo blanco y cambia de escenario (≈1,1 s, sin voz).

**Sonidos.** `sonidos.js` del motor de la lija (Web Audio, sin archivos nuevos): de textura `rasc`, `croc`, `fluff`, `squish`, `ting`, `toc`; de evento `armonia`, `estrellitas`, `polvillo`, `portal`, `fusion`, `baulAbre`, `baulCierra`, `duda`, `escaneo`, `engranajes`, `ensamble`, `desacuerdo`, `campanadas`, `ups`, `bip`. Se añaden: `fsss` (susurro de tela: ruido filtrado pasa-alto con envolvente suave), `entrelazar` (arpegio de arpa con brillo), `guirnalda` (arpa con campanitas), `melodiaCofre` (cajita de música), `cofreCierra` (madera suave), `hiloTenso` (pizzicato ascendente: un hilo reparado) y `vibraSuave` (zumbido grave y corto, sin aspereza). Nada agresivo: volumen de efectos bajo el bus de efectos común y el fondo `fondo_multisensorial.wav`.

### 12.14 Cierre global

Al terminar la actividad 4:
- **El Gran Mural de las Parejas** (`cierreEscena` del `config.json` actual): pantalla en 4 cuadrantes (espejo, jardín, ovillos, telar). En cada uno, las 4 parejas encontradas hacen un baile coordinado; en el centro, la manta de seda ondeando como bandera y Sedita tejiendo un corazón grande.
- Zoe y Zeus 3D entran a celebrar. Zoe: «¡Excelente! Relacionaste objetos con texturas semejantes.» (`niveles[0].cierre`, se conserva).
- Medalla **«Maestro de las Semejanzas Sensoriales»** (`premio`, se conserva), entregada por Zoe y Zeus.
- Luego `#final` (victoria compartida).

### 12.15 Datos en `config.json`

Contrato del § 6. `niveles[0]` conserva `id`, `edad: "3-4 años"`, `titulo`, `cierreEscena`, `cierre` y `premio`, y deja de traer `escenario`, `retos` e `iOrigen`. `materiales` se reemplaza por `objetos` (fichas del § 12.9). `demo` pasa a `{ "modelo": "mantaSeda", "pareja": "retazoSeda", "opciones": ["retazoSeda","cepillo","cuchara","globo"] }`. La mecánica añade:

```json
"grupos": {
  "delicado": { "nombre": "suave y delicado", "lejanos": ["rasposo","duro"], "vecinos": ["blando"], "acento": "#f8c8dc", "union": "trenza" },
  "rasposo":  { "nombre": "rasposo", "acento": "#f59f00" },
  "duro":     { "nombre": "duro", "acento": "#74c0fc" },
  "blando":   { "nombre": "blandito con huequitos", "acento": "#ffe066" }
},
"brisa": { "retos": [1, 2], "amplitud": 0.12 },
"objetos": { "mantaSeda": { "…": "ficha del § 12.9" } },
"frasesError": {
  "rasposo": { "completa": "¡{Demostrativo} {nombre} raspa! {El modelo} es suave y delicad{a|o}. ¡Inténtalo otra vez!", "extra": "{Demostrativo} {nombre} raspa." },
  "duro":    { "completa": "…", "extra": "…", "liso": { "completa": "…", "extra": "…" } },
  "blando":  { "completa": "…", "extra": "…" }
},
"actividades": [
  { "id": "espejo", "mecanica": "hilo", "nombre": "¡Buscando la Pareja Delicada de la Seda!",
    "escenario": "El Espejo de los Hilos de Luz", "trazoPx": 120,
    "retos": [
      { "opciones": 4, "modelo": "mantaSeda", "pareja": "telaSuave", "fijas": ["piedra","corteza","lija"],
        "evitarPosicion": 2,
        "erroresFijos": {
          "piedra":  { "voz": "zeus", "texto": "¡Ese objeto raspa o es muy duro! Busca otra tela que se sienta suave.", "efecto": "vibraEspejo" },
          "lija":    { "voz": "zeus", "texto": "¡Ese objeto raspa o es muy duro! Busca otra tela que se sienta suave.", "efecto": "vibraEspejo" },
          "corteza": { "voz": "zeus", "texto": "¡La corteza es rugosita! La seda es lisa y delicada. Busca una tela suave.", "efecto": "ambar" } },
        "presentacion": { "voz": "zoe", "texto": "¡Subimos de nivel! Mira qué lisa y delicada es la seda. Encuentra el objeto que tiene una textura parecida a la seda.", "zoeSenala": true },
        "acierto": { "voz": "zoe", "texto": "¡Muy bien! Seda y tela suave tienen texturas semejantes." },
        "respaldo": { "modelo": "mantaSeda", "opciones": ["telaSuave","piedra","corteza","lija"] } },
      { "opciones": 3, "modelo": "grupo:delicado", "distractores": ["rasposo","duro"], "respaldo": { "modelo": "algodon", "opciones": ["pluma","ladrillo","taza"] } },
      { "opciones": 4, "modelo": "grupo:delicado", "distractores": "otros+gemelo", "respaldo": { "modelo": "peluche", "opciones": ["terciopelo","coco","madera","ponque"] } },
      { "opciones": 4, "modelo": "grupo:delicado+gemelo", "distractores": "otros+gemelo", "respaldo": { "modelo": "telaSuave", "opciones": ["panuelo","sacoYute","cantoBlanco","esponja"] } }
    ],
    "acierto":  { "voz": "zoe",  "texto": "¡Muy bien! {Modelo} y {pareja} tienen texturas semejantes.", "sonido": "armonia" },
    "error":    { "voz": "zeus", "plantilla": "completa", "sonido": "ups" },
    "completo": { "voz": "zoe",  "texto": "¡Qué bien! ¡Encontraste las parejas del Espejo Mágico!" } },
  { "id": "jardin",  "mecanica": "vuelo",    "nombre": "¡El Jardín de las Telas Susurrantes!", "vueloPxS": 40, "pausaMs": 4000, "separacionPx": 160, "imanPx": 140, "retos": ["… 3, 3, 4, 4 …"], "…": "…" },
  { "id": "ovillos", "mecanica": "ovillos", "nombre": "¡Los Ovillos Misteriosos!", "vueltas": 1.5, "imanPx": 150, "retos": ["…"], "…": "…" },
  { "id": "telar",   "mecanica": "telar",   "nombre": "¡El Telar Giratorio de los Hilos Gemelos!", "pedalMs": 700, "escaneoMs": 1000, "retos": ["…"], "…": "…" }
]
```

- `actividades[]` con 4 `retos` cada una (4, 3, 4, 4 en el espejo; 3, 3, 4, 4 en las demás), `modelo` del reto y `respaldo` válido.
- `fijas` permite distractores del mismo grupo solo en ese reto; `validarReto` lo comprueba.
- Las fichas de tela llevan `"tela": true` (para «busca otra tela» frente a «busca algo»).
- Los números de la mecánica van en la actividad o en `juego`, nunca en `accesibilidad` (§ 6).

### 12.16 Integración con el paquete existente

- **Rehacer en su sitio** copiando el motor de la lija (`BuscandoLaParejaRasposaDeLaLija/`: `escena.js`, `graficos.js`, `reglas.js`, `sonidos.js`, `personajes-3d.js`, `script.js`, `style.css`, `docs/reglas.test.js`), que ya tiene el espejo por toque, el baúl con pedestal, la fábrica con arrastre directo a la máquina, la demo con objetos de práctica, el Gran Mural, las gemas, las insignias y el omitir común. Copiar el motor por paquete es la convención del catálogo; no se crea un sistema nuevo ni se mueve código a una carpeta común.
- Cambios sobre la copia:
  - `reglas.js`: grupos del § 12.9; `"grupo:delicado+gemelo"`; lejanos `rasposo` + `duro`; sin contraste; `fijas` con distractores del mismo grupo; `evitarPosicion`; preferencia de pareja de otro tipo.
  - `escena.js`: el espejo conserva `montarPortal`/`dibujarPortal` con el gesto nuevo `GESTOS.hilo` (`tensarHilo`, `recogerHilo`, `M.hilo`), el taller de telas y el entrelazado en el espejo; **`montarVuelo`** (trayectorias en ocho, detener con toque, vecinas que se apartan, segundo toque o arrastre con imán, guirnalda); **`montarOvillos`** (girar para desenrollar, deslizar o empujar a la cesta, repisa); **`montarTelar`** (rueda con inercia y encaje, pedal sostenido, franjas tejidas). Mapas `MONTAR`/`PONER`/`DIBUJAR`/`CELEBRAR`/`SALIDA` por mecánica. Sin baúl, huellas, cofre ni máquina. Rasqui se reemplaza por **Sedita**.
  - `graficos.js`: telas en 3 franjas ondulables; dibujos propios nuevos `mantaSeda`, `terciopelo`, `sacoYute`, `piedraLisa`, `madera`, `retazoSeda`, Sedita, trenza, símbolo de pareja, banderín y carrete (los fondos del taller, el jardín, los ovillos y el telar se pintan en Canvas 2D dentro de `escena.js`); se conservan `telaSuave`, `roca`, `vidrio`, `azulejo`, `espuma`, `esponjaBano`.
  - `sonidos.js`: los siete sonidos nuevos del § 12.13.
  - `script.js`: encadenado de actividades igual que el § 11.16, con la mecánica `vuelo` en el lugar de `huellas`.
- `index.html`: quitar los GIF de Zoe y Zeus, `logica.js` y `sfx.js`; cargar el motor con `?v=AAAAMMDDx` nuevo. Se mantienen cascarón, `texto_voz.js`, `edad-nivel.js`, intro 3D, `final.js`, accesibilidad y PIN.
- Cuando el motor cargue sin errores, borrar `logica.js`, `sfx.js` e `img/` (los SVG útiles ya pasaron a `graficos.js`).
- Animaciones del flujo con Promises y respaldo por tiempo. `scale.updateBounds()` antes de leer un toque. Contenedor con `touch-action: none`. Trazos, giros y arrastres con `pointerdown/move/up`, `pointerupoutside` y liberación en `blur`/`visibilitychange` (el hilo se recoge, el objeto vuelve a su vuelo o a su ovillo y el pedal se suelta).
- **Base de datos:** la fila `buscando-la-pareja-delicada-de-la-seda` ya existe. Solo se actualiza su `descripcion` (hoy `NULL`) y su imagen (ícono nuevo, p. ej. `pareja-seda.svg`) con un `UPDATE` en la BD local y el mismo cambio en su línea de `database/ambientes.sql`. No se crea otro SQL, no se reimporta la base y no van personajes SVG al SQL.
- No se tocan los paquetes hermanos (algodón, lija, vidrio) ni la versión 5-6 años (`IdentificacionDeLaTexturaSedosaSeda`). `docs/requerimientos.md` del paquete queda como está: este § 12 es la referencia de la ampliación.

### 12.17 Requisitos técnicos y visuales

- HTML, CSS y JavaScript vanilla con Phaser 4 (el `phaser.min.js` del cascarón) y GSAP. Sin React, Vue ni frameworks nuevos.
- Solo **PC** y **tableta horizontal**. Mundo 1280×720 con `Scale.FIT`. Opciones, compartimentos y objetos de la cinta de al menos 110 px en tableta; plataforma de unión 180 px; opciones del jardín con zona de toque de 140 px aunque el dibujo sea menor. Sin layout vertical de teléfono.
- Gestos para 3-4 años: trazo libre con radio generoso (120 px) en la actividad 1; toque para detener y segundo toque o arrastre en la 2 (las opciones vuelan lento y se detienen); giro circular tolerante (1,5 vueltas) y deslizamiento con imán de 150 px en la 3; giro de rueda con encaje automático (o toque en la bobina) y pedal sostenido 0,7 s en la 4. Sin precisión fina ni tiempo límite. Clic y toque en todo; trazo, giro y arrastre con mouse y dedo.
- Ayuda automática (`ayudaAutomatica`): tras `juego.ayudaMs` sin actividad, Sedita señala la **zona** del gesto (marco y pedestales, jardín, ovillos que tiemblan, rueda y pedal) y una mano repite el gesto sobre una opción cualquiera, **sin indicar la respuesta**.
- Interfaz: botones comunes (inicio, reiniciar, accesibilidad, volumen) sin cambiar sus íconos; la cinta de instrucción y, si `mostrarProgreso`, las gemas y las ranuras de insignia.
- Ninguna escena es un fondo plano con un objeto a la izquierda y cuatro a la derecha.

### 12.18 Comprobación

| Actividad | Gesto | Retos | Opciones | Modelos | Distinta porque… |
|---|---|---|---|---|---|
| 1 Espejo (original) | trazar un hilo de luz del modelo a la opción | 4 | 4, 3, 4, 4 | seda (pareja tela suave; piedra rugosa, corteza, lija), delicado, delicado, delicado con gemelo | todo a la vista y quieto; decide un trazo, no un toque; entrelazado en el espejo |
| 2 Jardín | tocar para detener; tocar o arrastrar para elegir | 4 | 3, 3, 4, 4 en vuelo | seda, delicado, delicado, delicado con gemelo | opciones que vuelan; las vecinas reaccionan; guirnalda |
| 3 Ovillos | girar para desenrollar; deslizar o empujar a la cesta | 4 | 3, 3, 4, 4 ovillos | seda, delicado, delicado, delicado con gemelo | opciones escondidas; gesto circular sostenido; elegir es lanzar |
| 4 Telar | girar la rueda; mantener el pedal | 4 | 3, 3, 4, 4 bobinas | seda, delicado, delicado, delicado con gemelo | nada se arrastra; rueda con inercia y decisión separada de la opción |

- Exactamente 4 actividades; la primera conserva marco, espejo, seda, tela suave, piedra rugosa, corteza, lija y las voces del pedido, con la correcta en posición al azar.
- Cada reto tiene exactamente una opción `delicado`; retos 1 y 2 con distractores `rasposo` + `duro` (salvo el reto fijo); retos 3 y 4 con un distractor por grupo y el gemelo cuando existe (siempre en el reto 4).
- La brisa solo es pista en los retos 1 y 2.
- Sorteo al comenzar cada reto, sin repetidos en la actividad, sin conjunto igual al del reto anterior, posiciones barajadas; respaldo si falla.
- Los errores nombran el objeto elegido, con animación de su grupo, y nunca restan nada; la piedra lisa recibe la frase «lisita, pero dura».
- La demo no muestra la tela suave ni ninguna respuesta de la partida.
- Cada escenario tiene capas, movimiento en reposo, reacción a cada gesto, transición entre retos y cierre; el juego termina con el Gran Mural y la medalla.

Prueba en Node: `node public/catalogo_juegos/Multisensorial/RelacionaIguales/BuscandoLaParejaDelicadaDeLaSeda/docs/reglas.test.js` (copia adaptada de la del § 11) sortea 1 000 veces cada reto de cada actividad y comprueba: opciones 4/3/4/4 y 3/3/4/4, una sola correcta, sin repetidos, distractores conformes (rasposo + duro en retos 1-2; uno de cada grupo en 3-4, con gemelo si existe y obligatorio en el 4), modelo seda en los retos 1, delicado en el resto y con gemelo en el 4, actividad 1 reto 1 = seda/tela suave/piedra rugosa/corteza/lija con la tela fuera del tercer lugar en la primera partida, la correcta fuera de la posición del reto anterior, conjuntos distintos entre retos seguidos y que `evaluar` acepte solo la correcta.

**Estado (2026-12-03): implementado y probado** en el navegador (PC 1280×800 y tableta 1024×768): las 4 actividades con sus 16 retos, las 4 demos con objetos de práctica y el Gran Mural, sin errores de consola. `node docs/reglas.test.js` → 16 000 retos sorteados sin errores. Se borraron `logica.js`, `sfx.js` e `img/` del paquete.

## 13. Ampliación: ¡Buscando la Pareja Pulida del Vidrio! (4 actividades, 3-4 años)

Este paquete tampoco cuelga de `Polimotor/`. Vive en `public/catalogo_juegos/Multisensorial/RelacionaIguales/BuscandoLaParejaPulidaDelVidrio/` y su fila de `juegos` ya existe (`buscando-la-pareja-pulida-del-vidrio`, con `descripcion` e `imagen` en `NULL`). Es el cuarto hermano de la serie «Buscando la Pareja…» (§ 10 Algodón, § 11 Lija, § 12 Seda) y usa el mismo cascarón y las mismas diferencias del ambiente que el § 8: fondo `sounds/fondo_multisensorial.wav`, sin `Polimotor/comun/`, objetos del inventario común `Multisensorial/SuaveOAspero/comun/inventario-texturas.js` más dibujos propios.

Hoy el paquete es el «Espejo Mágico» viejo: un solo reto (`niveles[0].retos[0]`) con modelo vidrio y opciones peluche, piedra lisa, algodón y lija, y los archivos `logica.js`, `sfx.js` e `img/`. Ese reto se conserva **en su contenido** (modelo, cuatro opciones, voces, efectos de acierto y de error) como reto 1 de la actividad 1, pero **cambia su mecánica**: ya no se elige tocando una opción frente al espejo, sino que se **prueba** la opción en un tobogán de cristal (§ 13.5). Se le suman tres actividades más. No son niveles: el niño pasa por las cuatro en orden. `niveles[]` sigue siendo solo el contrato de edad del § 6.

**Foco pedagógico.** Reconocer y asociar superficies **lisas, pulidas, duras y deslizantes** (y transparentes cuando el objeto es de cristal), y diferenciarlas de las **blandas** (se hunden) y de las **ásperas** (raspan y frenan). Habilidades:
- discriminación visual y táctil;
- diferencia entre liso y rugoso;
- asociación de rasgos semejantes;
- atención y observación;
- exploración de materiales;
- coordinación óculo-manual;
- comprensión de instrucciones sencillas;
- resolución de pequeños desafíos;
- diferencia entre blando, duro, liso y áspero.

Se juega como una aventura en **El Laboratorio Mágico de las Superficies**, no como una prueba.

### 13.1 Por qué estas mecánicas (gestos que ya usan los hermanos)

La regla de la serie es que un hermano no repite los gestos de los anteriores; cambiar el tema no basta. Estos gestos ya están en uso:

| Juego | Actividad 1 | Actividad 2 | Actividad 3 | Actividad 4 |
|---|---|---|---|---|
| § 10 Algodón / § 11 Lija | tocar la opción frente al espejo-portal | abrir cajones del baúl | comparar placas de huellas | arrastrar de la cinta a la máquina |
| § 12 Seda | trazar un hilo de luz | detener lo que vuela y tocar o arrastrar | girar el dedo sobre un ovillo y deslizar a la cesta | girar una rueda y mantener un pedal |
| § 8 Módulo Liso (5-6) | arrastrar a la rampa y clasificar | frotar con el guante | tobogán o pared de escalar | patines o botas |

El pedido trae cuatro ideas y se conservan las cuatro (tobogán, rayo de luz, taller de pulido, galería de vitrinas). Pero tres de sus gestos literales ya existen, así que se cambia el **gesto** y no el tema:

| Idea del pedido | Gesto literal | Dónde ya existe | Gesto que se propone | Qué se conserva |
|---|---|---|---|---|
| 1 Tobogán | elegir un objeto y verlo deslizar | arrastrar a la rampa (§ 8) | **tocar** un objeto para que el **ascensor de burbuja** lo suba y **bajar la palanca** con el dedo; el vidrio y el objeto bajan **a la vez** por dos carriles (carrera gemela) | la pista, el deslizamiento como evidencia, el medidor y el «se mueve diferente» |
| 2 Rayo de luz | tocar el cristal y elegir un objeto para iluminarlo | linterna-escáner del Copo de Algodón | **deslizar un prisma por un riel** para apuntar el rayo (explorar, en un solo eje) y **tocar el cristal emisor** para lanzar el rayo fuerte (decidir) | el cristal que se activa, el reflejo de la piedra lisa y la reacción distinta de lo blando y lo áspero |
| 3 Taller de pulido | arrastrar a la estación; la máquina escanea | arrastrar a la máquina (§ 10 y § 11) | **dar golpecitos** sobre el disco pulidor de cada objeto (tres pasadas que van mostrando la superficie) y **arrastrar** el objeto pulido a la **bandeja gemela** del vidrio | la máquina, el escaneo visual, las marcas, la compresión y el reflejo |
| 4 Galería de vitrinas | tocar una vitrina para revelar | cajones del baúl (§ 10, § 11), ovillos (§ 12) | **subir la persiana** de cristal deslizando el dedo hacia arriba; cae una **gota** de agua sobre el objeto (prueba de la gota); para elegir, **llevar la llave de luz** del vidrio a la vitrina | las vitrinas, el revelado, la comparación, el haz que une las vitrinas y el portal de salida |

Lo que une las cuatro: **lo pulido es duro y liso. Se desliza, refleja la luz, brilla al pulirlo y deja resbalar el agua. Lo blando se hunde, frena y absorbe; lo áspero raspa, frena y atrapa.** Cada actividad muestra esa evidencia con un gesto distinto:

| # | Actividad | Gesto del niño | Cómo explora | Cómo decide | Qué pasa con la pareja |
|---|---|---|---|---|---|
| 1 | ¡El Tobogán de las Superficies Pulidas! (su reto 1 es el original) | **Tocar** un objeto (sube en el ascensor) y **bajar la palanca** | En la carrera gemela el vidrio baja por el carril testigo y el objeto por el carril de prueba | La prueba es la elección: si baja igual que el vidrio, es la pareja | Llegan juntos a la meta, flotan hasta el portal central y quedan en una insignia |
| 2 | ¡El Rayo de Luz Revelador! | **Deslizar** el prisma por el riel y **tocar** el cristal emisor | El rayo suave ilumina el objeto que queda sobre el prisma y muestra cómo responde su superficie | Tocar el emisor lanza el rayo fuerte al objeto apuntado | El rayo rebota de la piedra al vidrio y un puente de destellos los une |
| 3 | ¡El Taller de Pulido Mágico! | **Golpecitos** al disco (3 pasadas) y **arrastrar** a la bandeja gemela | Con cada golpecito (una pasada) el objeto brilla, se marca o se hunde | Soltar el objeto en la bandeja gemela, junto al vidrio | El brazo amigable los pone juntos en la repisa y los discos giran |
| 4 | ¡La Galería de los Cristales Gemelos! | **Subir** la persiana y **llevar** la llave de luz | Al subir la persiana cae una gota que resbala, se absorbe o se queda atrapada | Soltar la llave de luz del vidrio sobre una vitrina abierta | Las vitrinas se deslizan hasta quedar contiguas y un haz las une |

Por qué no son cuatro veces «tocar la correcta»:

- **Tobogán ≠ Rayo.** En el tobogán la evidencia es el **movimiento** del objeto, que se compara **lado a lado** con el vidrio, y el gesto es bajar una palanca. En el rayo los objetos **no se mueven**: se mueve la luz, con un deslizamiento en un solo eje, y para decidir se toca otro sitio (el emisor).
- **Rayo ≠ Taller.** En el taller la evidencia **aparece por pasos**: tres golpecitos, y cada uno muestra un poco más. Para decidir se arrastra a un lugar fijo.
- **Taller ≠ Galería.** En la galería los objetos están **escondidos** y se descubren con un gesto vertical. El agua prueba la superficie por sí sola, y lo que se arrastra no es el objeto sino **la llave de luz** del modelo.
- Tampoco se parecen a los § 10, § 11 y § 12: ninguna usa el toque que elige frente al espejo, los cajones, las huellas, la cinta con arrastre a la máquina, el hilo trazado, el vuelo, el ovillo ni la rueda con pedal.

### 13.2 Escenario común: El Laboratorio Mágico de las Superficies

Un laboratorio de cristal y luz. Cada actividad tiene su propia sala, pero todas comparten estos elementos:

- **Grandes ventanas transparentes** al fondo, con marcos de metal claro por donde entra luz de mañana; reflejos diagonales que se desplazan muy despacio por los vidrios.
- **Tubos de vidrio mágico** que cruzan las paredes, con burbujas de luz que suben.
- **Prismas luminosos** colgados que proyectan arcoíris lentos sobre el piso.
- **Pedestales de exploración** de cristal esmerilado y **mesas** de laboratorio con frascos y materiales.
- **Gotas de agua** que resbalan por los vidrios de las ventanas y dejan un rastro brillante.
- **Cristales flotantes** (pequeños octaedros transparentes) que giran en el aire, con sombra suave en el piso.
- **Rayos de luz** que atraviesan los objetos transparentes del decorado y se abren en colores.
- **Estanterías** con materiales de texturas distintas (un ovillo, una piedra rugosa, una esponja, una lija enrollada). Son decorado y nunca son opciones.
- **El portal de vidrio**, en el centro del laboratorio o al final de la pista según la actividad: un aro grande de cristal tallado con un velo de luz que ondula como agua. Se activa con cada pareja y se abre del todo al terminar cada actividad.
- **Piso pulido** que refleja a los personajes y a los objetos (reflejo invertido al 25 % que se desvanece).

**Capas.** Fondo (ventanas, tubos, estanterías), medio (mesas, prismas, cristales flotantes), zona de juego y primer plano (borde de mesa con matraces, una lupa de juguete, gotas en un cristal delantero), con paralaje suave al puntero. Luz ambiental fría (azul hielo) con toques dorados y sombras suaves bajo cada objeto. En reposo todo se mueve lento y con poco contraste; las reacciones fuertes solo llegan con un gesto o un cierre (§ 13.13).

**Personajes.**
- **Zoe y Zeus**, siempre en 3D (`personajes-3d.js`), nunca en GIF. **Zeus** es el científico anfitrión. Abre cada actividad saliendo de un **portal luminoso** (un óvalo de luz que se abre a su lado, como pedía el original) y presenta el bloque de vidrio. Da los aciertos de las actividades 1, 3 y 4 y las pistas de error de la lija y de la actividad 2. **Zoe** da las pistas de error de lo blando y de las actividades 1, 3 y 4, y el acierto de la actividad 2. Durante el reto quedan pequeños (≈160 px) en las esquinas inferiores, Zoe a la izquierda y Zeus a la derecha, con animación de reposo. Aplauden y saltan con el acierto y ladean la cabeza con el error. Si la tableta no aguanta dos modelos 3D en vivo, se ocultan durante el reto y solo aparecen en presentaciones, aciertos y cierres (§ 12.4).
- **Pulín, el pingüino patinador.** Mascota guía nueva, dibujada en Phaser 2D como Mota, Rasqui y Sedita. Es un pingüino pequeño azul hielo, con bufanda dorada y gafas de laboratorio en la frente. Vive en el piso pulido y **patina** por él. Mira hacia lo que el niño toca y patina en círculo con los aciertos, dejando una estela brillante. Con los errores resbala suave y se sienta sorprendido, sin una caída fea y sin señalar nada. No va al SQL.

**Paleta.** Azul cristal (`#7dd3fc`) y blanco hielo, con lavanda pálida, dorado y metal claro. El acento del grupo `pulido` (dorado-blanco) solo aparece **después** de acertar.

**Instrucción visual superior** en las cuatro actividades: una tira de cristal con tres íconos grandes y sin texto. Son el bloque de vidrio en miniatura, el signo «=» de dos manos que se juntan y un «?» que late.

**Contador de parejas.** Si `mostrarProgreso`, arriba a la derecha hay cuatro gemas con forma de **prisma** (una por actividad) y, bajo la gema en curso, cuatro **ranuras de insignia**. Cada acierto lanza una insignia (medallón de cristal con las dos miniaturas dentro) que vuela a su ranura con una estela.

### 13.3 Reglas comunes a las cuatro

- **4 retos por actividad, 16 en total.**
  - Actividades 2, 3 y 4: retos 1 y 2 con **3 opciones**, retos 3 y 4 con **4 opciones**.
  - Actividad 1: el reto 1 es **el original, con 4 opciones** (peluche, piedra lisa, algodón y lija), porque el pedido pide conservarlas. Es fácil a pesar de las cuatro: dos distractores son blandos, uno es áspero y ninguno se parece a una piedra. Los retos 2, 3 y 4 siguen la progresión con **3, 4 y 4** opciones. Total de la actividad 1: 4, 3, 4, 4.
- **Modelos por reto** (igual en las cuatro actividades):
  - Reto 1: el **bloque de vidrio transparente** (`bloqueVidrio`, la protagonista) con su pareja de siempre, la **piedra lisa** (`piedraLisa`), como dice el pedido en cada actividad.
  - Retos 2 y 3: un modelo sorteado de `pulido` que no sea el vidrio (canica de cristal, azulejo, lámina de cristal, piedra pulida, cubo de plástico liso…).
  - Reto 4, el **reto fino**: un modelo de `pulido` **que tenga gemelo** (§ 13.9). El gemelo siempre aparece como distractor.
- **Siempre hay una sola respuesta correcta**: la única opción de `pulido`. Ningún distractor es pulido ni ambiguo (§ 13.9, «Quedan fuera»).
- **Retos 1 y 2 (fáciles):** un `blando` y un `aspero` con forma claramente distinta a la del modelo. El reto 1 de la actividad 1 es la excepción fija del original: dos `blando` (peluche y algodón) y un `aspero` (lija).
- **Retos 3 y 4 (de observación):** tres distractores: un `blando`, un `aspero` y el **gemelo** del modelo si existe (obligatorio en el reto 4). Si no hay gemelo, el tercero se sortea del grupo que menos haya salido en la actividad. Nunca hay más de dos del mismo grupo. Aquí las diferencias son más sutiles: la gelatina es transparente como el vidrio pero tiembla, y la piedra rugosa tiene la forma de la piedra lisa pero está llena de granitos.
- No hay vidas, puntos, temporizador, «game over» ni bloqueos. Un error se explica con una animación amable, todo vuelve a su sitio y se reintenta **con las mismas opciones**. La opción equivocada sigue disponible.
- La voz que **nombra** la semejanza («Vidrio y piedra lisa tienen texturas semejantes») suena **después** del gesto. Al explorar se ve la evidencia (se desliza, refleja, brilla, deja resbalar el agua), pero nada dice cuál es la pareja.
- Entre retos hay una transición corta (≈1,2 s), propia de cada escenario. Tras el cuarto reto vienen el cierre de la actividad y el paso automático a la siguiente.
- Los datos van en `config.json`, las reglas en `reglas.js`, y el dibujo y la animación en `escena.js` y `graficos.js` (§ 5). Una mecánica solo pregunta a `reglas.js` «¿esta opción es del grupo del modelo?». La **conducta** visible (cuánto se desliza, cómo refleja) sale del grupo del objeto y nunca de si es la respuesta; así el acierto no depende del dibujo.

### 13.4 Presentación del bloque de vidrio (abre cada actividad)

El modelo de los retos 1 es un **bloque de vidrio transparente** propio (`bloqueVidrio`, dibujado en `graficos.js`). Es un prisma rectangular grueso y macizo, de aristas redondeadas (sin filos ni astillas), con:
- **bordes visibles** en azul verdoso, más intensos en las aristas, como el canto de un vidrio grueso;
- **transparencia** real: se dibuja con relleno al 35 % y deja ver el fondo, un poco desplazado. La refracción se simula copiando el trozo de fondo que queda detrás con un corrimiento de 6 px;
- **reflejos suaves** fijos en la cara superior y un **brillo** diagonal que la recorre cada ≈3 s;
- **pequeñas refracciones**: chispas de arcoíris en dos aristas;
- un **giro lento** en reposo, para ver sus caras: una oscilación de ±25° en Y, simulada con tres caras que cambian de ancho y de luz;
- aspecto **duro y pulido**: brillo especular duro y quieto, y sombra nítida en el pedestal.

Es un objeto **ilustrado y mágico** que flota a un dedo del pedestal con un aura suave. Nada sugiere manipular vidrio de verdad: en todo el juego no hay trozos, golpes ni sonido de rotura.

Secuencia completa en la actividad 1 (en el orden del original) y abreviada en las demás:
1. **Zeus aparece desde un portal luminoso**: un óvalo de luz se abre con destellos junto al pedestal del modelo.
2. Zeus **presenta el bloque de vidrio**: lo señala y el bloque sube flotando.
3. El bloque **gira lentamente** una vuelta completa.
4. **Un rayo de luz lo atraviesa** desde una ventana: entra blanco por una cara y sale por la otra, abierto en un abanico de colores sobre el piso.
5. **Efecto de transparencia y superficie lisa**: una gota de agua cae sobre el bloque y **resbala** sin dejar rastro, y Pulín patina un instante sobre la cara de arriba (el bloque es tan liso que resbala).
6. **Las opciones aparecen** en escena; cada actividad las hace entrar a su manera.

Audio de Zeus (reto 1 de la actividad 1): «¡Último reto de las parejas! El vidrio es duro, frío y muy liso. Encuentra el objeto que tiene una textura parecida al vidrio.»

### 13.5 Actividad 1 — ¡El Tobogán de las Superficies Pulidas! (reto original con mecánica nueva)

**Foco:** reconocer lo liso y duro **por cómo se desliza**. **Mecánica (`tobogan`):** el niño toca un objeto de la plataforma de espera y el ascensor de burbuja lo sube a la cima. Después baja la palanca deslizando el dedo hacia abajo. La compuerta se abre y el **modelo** (carril testigo) y el **objeto** (carril de prueba) bajan **a la vez**. Si el objeto baja como el modelo, llegan juntos a la meta: es la pareja. **La prueba es la elección**: no hay otro toque para elegir, y equivocarse solo significa ver que el objeto se mueve distinto.

**Qué cambió respecto al original.** Antes, el niño tocaba una opción frente a un espejo y el espejo respondía. Ahora no hay espejo ni toque que elige. En su lugar hay:
- una **prueba física**: la carrera gemela;
- un **gesto en dos tiempos**: tocar para subir y bajar la palanca para soltar;
- una **comparación lado a lado** con el vidrio en movimiento.

El contenido del original se mantiene: vidrio, peluche, piedra lisa, algodón y lija; las voces; los efectos de acierto (onda en el portal, destellos, insignia) y los de error (rebote blando, partículas ásperas).

**Escenario: «La pista de pruebas de superficies».**
- **Fondo:** la pared alta del laboratorio con dos **ventanas transparentes** grandes y sus reflejos, estanterías con materiales y prismas colgados. Por la pared suben **tubos luminosos** cuyas burbujas de luz se aceleran cuando algo baja por la pista.
- **Medio:** el **tobogán de cristal mágico**. Es una losa ancha y transparente, con grosor y barandas, dibujada en perspectiva con su cara lateral como el tobogán del § 8. Baja en curva suave desde arriba a la izquierda hasta abajo a la derecha y tiene **dos carriles**, separados por una baranda baja:
  - **carril testigo**, el de arriba (más cerca del fondo): siempre baja el modelo;
  - **carril de prueba**, el de adelante: baja el objeto elegido.

  Bajo el cristal hay una fila de **luces** que se encienden al paso de cada objeto. Al final está la **meta**: dos cuencos de cristal con el **portal de vidrio** entre ellos.
- **Arriba a la izquierda:** la **plataforma de lanzamiento** con su compuerta de cristal. A su lado está la **palanca**: un mango redondo rojo y dorado de 90 px sobre un riel vertical de 180 px, con una flecha que late hacia abajo cuando hay un objeto listo. El modelo espera en su carril, sobre la plataforma.
- **Abajo a la izquierda:** la **plataforma de espera**, con 3 o 4 objetos sobre cojines de cristal esmerilado. Junto a ella, el **ascensor de burbuja**: un tubo transparente con una burbuja que sube y baja.
- **Medidor de deslizamiento**, pegado a la pista: un tubo transparente horizontal con 5 marcas (una por tramo de la pista). Se llena de luz azul según hasta dónde llega el objeto de prueba. Una segunda línea, fina y dorada, marca hasta dónde llegó el modelo (siempre al final) para comparar. No muestra números.
- **Partículas** que siguen a los objetos: estela brillante para lo que se desliza, motas de pelusa o granitos para lo que frena. En reposo, cada ≈4 s baja una **gota de agua** por la pista y muestra cómo resbala lo liso.
- **Primer plano:** el borde de una mesa con matraces de colores y un reloj de arena de juguete (decorado: no mide tiempo). Pulín patina en el piso pulido junto a la meta.

**Presentación:** § 13.4, con el bloque sobre la plataforma de lanzamiento. Después viene una **demostración breve del vidrio** (paso 2 del pedido): la compuerta se abre sola y el vidrio baja **solo** por su carril, suave y con su estela. Enciende las luces, llena la línea dorada del medidor, llega a la meta y el ascensor lo devuelve a la cima. Luego los objetos entran uno a uno a la plataforma de espera y rebotan suave en su cojín.

**Retos:**

| Reto | Modelo | Opciones | Cómo se arma |
|---|---|---|---|
| 1 | Bloque de vidrio (fijo) | 4 | **El original:** peluche, **piedra lisa**, copo de algodón y lija, fijos. Su **posición es al azar**: la piedra lisa no cae siempre en el mismo cojín. |
| 2 | Sorteado de `pulido` (no vidrio) | 3 | Pareja `pulido`; 1 `blando` + 1 `aspero` (§ 13.10). |
| 3 | Sorteado de `pulido` | 4 | Pareja `pulido`; 1 `blando`, 1 `aspero` y el gemelo si existe. |
| 4 | `pulido` con gemelo | 4 | Igual que el 3, con el gemelo obligatorio. |

En los retos 2 a 4 el modelo nuevo ocupa el lugar del vidrio en el carril testigo (la canica rueda; el azulejo y la lámina resbalan planos). Siempre se compara con el modelo del reto.

Presentación de los retos 2 a 4 (voz corta de Zeus): «¡Ahora baja {el modelo}! ¿Cuál se desliza igual?».

**Interacción:**
1. **Subir:** el niño toca un objeto de la plataforma de espera. La burbuja del ascensor lo envuelve, sube con un `blup` y lo deja en el carril de prueba, al lado del modelo; los dos quedan quietos tras la compuerta. El objeto hace su **animación de selección**: se ilumina en blanco y gira una vez. Si toca otro objeto, lo cambia y el primero baja en la burbuja a su cojín.
2. **Soltar:** el niño baja la palanca arrastrando el mango hacia abajo más de 90 px, con el dedo o con el mouse. Un toque sin bajarla no hace nada. Pasada la mitad, la palanca **encaja sola** hasta abajo con un `clac`.
3. **Carrera gemela:** la compuerta se abre y los dos bajan a la vez (el modelo tarda ≈2,2 s). El objeto de prueba se mueve **según su grupo** (tabla siguiente). Las luces del carril y el medidor siguen a cada uno.
4. Mientras dura la carrera, nada más responde. Al terminar, la palanca sube sola.

**Cómo se mueve cada grupo** (representaciones simples, no mediciones):

| Grupo | Ejemplo | Movimiento en el carril de prueba | Medidor |
|---|---|---|---|
| `pulido` | piedra lisa | se desliza **suave** y **a la par** del modelo, con estela brillante y su reflejo en el cristal; llega a la meta al mismo tiempo | se llena entero, igual que la línea dorada |
| `blando` (peluche, tela) | peluche | arranca, **se frena** pronto, **se comprime** un poco contra la pista y se queda sentado en el tramo 2 | 2 de 5 |
| `blando` (algodón, esponja) | copo de algodón | avanza **muy lento**, se **aplasta** y se estira como masa, suelta pelusitas y se queda en el tramo 1 o 2 | 1 o 2 de 5 |
| `aspero` | lija | avanza a **saltitos cortos**, con chispitas de **fricción** (granitos dorados) y un `rasc` suave; se detiene en el tramo 2 | 2 de 5 |
| `aspero` (piedra rugosa, corteza) | piedra rugosa | rueda torpe con golpecitos (`croc`) y se queda trabada en el tramo 2 o 3 | 2 o 3 de 5 |

La diferencia se ve sin explicaciones: el modelo llega y el otro objeto no.

**Respuesta correcta** (vidrio + piedra lisa en el reto 1), en el orden del pedido:
1. La piedra lisa se desliza a la par del vidrio. El **carril de prueba se vuelve un carril luminoso** (las luces quedan encendidas en dorado-blanco) y el medidor **se llena** entero.
2. Llegan **juntos** a la meta. El **bloque de vidrio se ilumina** y la **piedra lisa emite un reflejo**: un destello que recorre su superficie.
3. Los dos **empiezan a flotar** y **se acercan al portal central**.
4. Una **onda luminosa recorre sus superficies**: la misma ola de luz pasa por los dos a la vez.
5. **Brillan al mismo tiempo** y aparecen **destellos blancos, azules y dorados**.
6. El portal muestra la **insignia de pareja encontrada** (medallón de cristal con las dos miniaturas), que vuela a su ranura del contador.
7. Audio de Zeus: «¡Lo descubriste! ¡La piedra lisa se desliza como el vidrio!» (pedido de la actividad). En el reto 1 sigue la frase del original: «¡Muy bien! Vidrio y piedra lisa tienen texturas semejantes.» En los retos 2 a 4: «¡Muy bien! {Modelo} y {pareja} se deslizan igual.»
8. **Después del audio**, una melodía corta de éxito (`armonia` más `deslizar` en arpegio).
9. **Celebración:** Zeus celebra saltando con los brazos arriba. El laboratorio **sube su iluminación** y los **cristales flotantes se activan** (giran rápido y destellan). Las luces de la pista hacen una ola de arriba abajo, los tubos burbujean y Pulín patina en círculo.
10. Paso automático al siguiente reto tras ≈1,2 s.

**Respuesta incorrecta: peluche o algodón** (y, en general, cualquier `blando`):
- Hace el movimiento de su grupo: se frena, **se comprime** o se aplasta y **rebota suavemente** sobre la pista, sin deslizar ni reflejar.
- El portal muestra una **onda breve de diferencia**: un anillo pequeño que no llega a cerrarse.
- **Pista visual:** el modelo, en la meta, deja escapar su brillo y una gota resbala por su cara (recuerda «duro y liso»). Nunca señala una opción.
- La burbuja del ascensor recoge el objeto y lo **devuelve a su cojín**.
- Audio de Zoe: «¡Ese objeto se hunde! El vidrio es duro y súper liso. ¡Inténtalo otra vez!» (pedido). En los retos 2 a 4: «¡Ese material se mueve diferente! Busca una superficie lisa y dura.» (pedido de la actividad), seguido de la frase corta del grupo (§ 13.11).

**Respuesta incorrecta: lija** (y, en general, cualquier `aspero`):
- Se ve su **superficie rugosa**: avanza a saltitos, los granitos se marcan con sombra y saltan **pequeñas partículas ásperas**.
- El **reflejo del portal se interrumpe suavemente**: parpadea a media luz y vuelve.
- La burbuja la recoge y la lija **vuelve a su sitio**.
- Audio de Zeus: «¡La lija es rasposa! Busca algo duro y liso como el vidrio.» (pedido). Con otros ásperos suena la plantilla del grupo (§ 13.11).

En todos los errores suena una campanita suave que sube (`ups`, nunca un zumbido). Pulín resbala y se sienta sorprendido, y Zoe y Zeus ladean la cabeza. El niño **vuelve a intentar al momento**, sin perder nada.

**Transición entre retos:** la insignia entra en el portal y el ascensor trae el modelo nuevo a la plataforma de lanzamiento. Los cojines de la plataforma de espera giran como un tiovivo y traen las opciones nuevas: en el reto 2 un cojín se esconde (de 4 a 3) y en el reto 3 aparece uno (de 3 a 4).

**Cierre de la actividad:** las cuatro parejas bajan juntas por la pista, en fila y con una ola de luz. El portal se activa del todo (el velo de luz gira y lanza destellos) y caen cristalitos. Zeus: «¡Qué buena pista! ¡Todas las parejas pulidas se deslizaron!». Transición: la cámara sube por un tubo de luz hasta la sala óptica.

### 13.6 Actividad 2 — ¡El Rayo de Luz Revelador!

**Foco:** reconocer lo liso y pulido **por cómo responde a la luz**. **Mecánica (`rayo`):**
1. Encender el emisor tocándolo.
2. Explorar: deslizar el **prisma** por un **riel** que corre bajo los pedestales para apuntar el rayo suave a un objeto.
3. Decidir: tocar otra vez el **cristal emisor** para lanzar el **rayo fuerte** al objeto apuntado.

**Escenario: «La sala óptica».**
- **Fondo:** una sala en penumbra azulada, con **ventanas de cristal** emplomadas, **paneles reflectantes** en las paredes que devuelven destellos al pasar la luz, estanterías con lentes y lupas y **espejos mágicos** de marco plateado.
- **Medio:** **prismas flotantes** que giran despacio; **rayos de colores** finos que cruzan la sala y se cortan en los prismas; **partículas luminosas** (polvo de luz) que solo se ven dentro de los haces.
- **Izquierda:** el **gran emisor de luz**, un cristal facetado de 140 px sobre una columna, apagado al empezar y latiendo suave. Encima, en un pedestal alto, está el **modelo** (el bloque de vidrio en el reto 1) bajo su propio haz tenue.
- **Centro-derecha:** 3 o 4 **pedestales** de cristal en arco con los objetos (≥110 px). Bajo ellos corre el **riel** de luz con el **prisma**, un tetraedro transparente de 100 px con asa que va de lado a lado y **encaja** suave bajo el pedestal más cercano.
- **Iluminación:** la sala cambia con lo que hace el niño. Está en penumbra al empezar, se aclara al encender el emisor, se tiñe del color del reflejo de cada objeto explorado y se llena de luz con el acierto. El rayo proyecta las sombras de los objetos en la pared.
- Pulín está junto al emisor, con unas gafas oscuras de juguete.

**Presentación:** § 13.4, en penumbra: el rayo del paso 4 es lo único que ilumina. Zeus señala el emisor y dice: «¡Vamos a encender la luz! Toca el cristal.» Con ese primer toque el emisor se enciende con un arpegio, **los cristales del fondo brillan** en cadena y los pedestales salen de la penumbra uno a uno.

**Modelos:** en el reto 1, el bloque de vidrio (pareja: piedra lisa); en los retos 2 y 3, un `pulido`; en el reto 4, un `pulido` con gemelo (§ 13.3).

**Interacción:**
1. **Apuntar y explorar:** el niño arrastra el prisma por el riel. Es un solo eje: el dedo puede ir a cualquier altura y solo cuenta el movimiento horizontal. El rayo suave del emisor pasa por el prisma y sube hasta el objeto que queda encima. Cuando el prisma encaja bajo un pedestal, el objeto muestra **su reacción a la luz** (tabla siguiente) y suena su nota. Tocar un pedestal también trae el prisma hasta él.
2. **Decidir:** con el prisma encajado, el niño toca el **cristal emisor**, que late con un aro dorado cuando hay un objeto apuntado. El rayo fuerte sale, pasa por el prisma y golpea el objeto.
3. Si el prisma está entre dos pedestales, tocar el emisor no lanza nada: el prisma encaja primero.

**Reacción a la luz por grupo:**

| Grupo | Rayo suave (explorar) | Rayo fuerte (decidir) |
|---|---|---|
| `pulido` | refleja el haz de forma **suave y uniforme**: una mancha de luz limpia sube a la pared. Si es transparente (canica, lámina), la luz lo atraviesa y sale en colores | el rayo **rebota** limpio hacia el modelo |
| `blando` | la luz **se apaga** en su superficie: se ve mate, con la pelusa del borde iluminada y sin reflejo | el objeto se infla un poco y la luz se queda dentro (brillo difuso que se apaga) |
| `aspero` | la luz **se rompe** en muchos puntitos sobre los granitos o las grietas, con pequeñas sombras por todas partes | el rayo se dispersa en chispitas que caen al piso |

**Respuesta correcta:**
- El rayo **se divide en pequeños destellos** al rebotar en la piedra lisa, y **la piedra se ilumina** entera.
- El reflejo viaja hasta el pedestal del modelo y **el bloque de vidrio aparece junto a la piedra**: baja flotando y se pone a su lado. La luz los une en un **puente de destellos**.
- **Efecto de pareja encontrada:** los dos giran juntos y brillan a la vez. Los paneles reflectantes de la sala se encienden en ola y los prismas flotantes proyectan arcoíris por toda la sala.
- La insignia va al contador. Suena la melodía `prisma` (arpegio cristalino).
- Audio de Zoe: «¡Muy bien! ¡La piedra lisa y el vidrio tienen superficies parecidas!» En los retos 2 a 4: «¡Muy bien! ¡{Pareja} y {el modelo} tienen superficies parecidas!».

**Respuesta incorrecta:**
- El objeto hace la reacción al rayo fuerte de su grupo, y **la luz muestra la diferencia**: el modelo, en su pedestal, devuelve **su** reflejo limpio a la pared, al lado de la luz rota o apagada del objeto. Las dos manchas se ven una junto a otra.
- El emisor se atenúa un momento y vuelve. El prisma se queda donde estaba, así que se puede probar otro objeto.
- Suena `duda`. Pulín se quita las gafas, sorprendido.
- Audio de Zeus: «¡Mira cómo cambia la luz! Busca algo que sea duro y liso.», seguido de la frase corta del grupo (§ 13.11).

**Transición entre retos:** la sala vuelve a una penumbra suave y los pedestales giran para traer los objetos nuevos (de 3 a 4 en el reto 3). El modelo nuevo baja a su pedestal alto con un haz.

**Cierre de la actividad:** las cuatro parejas quedan en los pedestales. El emisor lanza un rayo que rebota de pareja en pareja hasta formar una **estrella de luz** en el techo, y caen arcoíris. Zoe: «¡Qué brillante! ¡La luz encontró todas las superficies pulidas!». Transición: la estrella se vuelve un engranaje de luz y la cámara entra al taller.

### 13.7 Actividad 3 — ¡El Taller de Pulido Mágico!

**Foco:** reconocer lo liso y duro **puliéndolo paso a paso**. **Mecánica (`pulido`):** cada objeto está sobre su propio **disco pulidor**. Cada **golpecito** sobre el disco es una pasada, y tres pasadas muestran del todo la superficie. Para elegir, el niño **arrastra** el objeto pulido hasta la **bandeja gemela**, junto al modelo. Puede arrastrarlo en cualquier momento, aunque no lo haya pulido.

**Escenario: «El taller de la gran máquina pulidora».**
- **Fondo:** paredes de ladrillo claro con **ventanas de observación** redondas por donde se ven otras máquinas girando, **tubos transparentes** por donde pasan burbujas de brillo, estanterías de materiales y luces **azules y doradas** que parpadean despacio.
- **Arriba:** la **gran máquina pulidora**, fantástica y de cuerpo redondeado. Tiene **engranajes** a la vista que giran lento, una cara amable (dos pilotos redondos como ojos y una rejilla sonriente) y dos **brazos mecánicos amigables** con pinzas redondeadas.
- **Centro:** una **cinta transportadora** decorativa que lleva en fila los discos pulidores (3 o 4). Cada disco tiene su objeto encima (≥110 px) y, en el borde, un botón grande de 120 px donde se dan los golpecitos.
- **Izquierda:** el **pedestal del modelo** (el bloque de vidrio en el reto 1) y, a su lado, la **bandeja gemela**: un molde iluminado y vacío con aro dorado e imán de 150 px.
- **Partículas de brillo** que flotan y chispas suaves cuando un disco gira.
- Pulín, sentado en una caja de herramientas.

**Presentación:** § 13.4, junto a la máquina; los brazos mecánicos traen los discos uno a uno a la cinta. Presenta Zeus 3D.
- Audio de Zeus (reto 1): «¡La máquina pulidora necesita tu ayuda! Pule los objetos con golpecitos y lleva junto al vidrio el que es liso como él.»
- Retos 2 a 4: «¡Más objetos para pulir! ¿Cuál es liso como {el modelo}?».

**Modelos:** en el reto 1, el bloque de vidrio (pareja: piedra lisa); en los retos 2 y 3, un `pulido`; en el reto 4, un `pulido` con gemelo (§ 13.3).

**Interacción:**
1. **Pulir (explorar):** el niño toca el botón de un disco. El disco gira una vuelta con un `fshh` y la máquina **escanea**: un abanico de luz azul baja sobre el objeto. Cada pasada muestra un poco más (tabla siguiente). Cada objeto tiene tres pasadas; las siguientes repiten la tercera. Los golpecitos pueden ser rápidos: se guardan en cola hasta tres.
2. **Elegir:** el niño arrastra el objeto desde su disco hasta la bandeja gemela, y a menos de 150 px el imán lo atrae. Si lo suelta en otro lado, vuelve a su disco; no cuenta como error.
3. Mientras se evalúa, nada más responde.

**Qué muestra cada pasada:**

| Grupo | Pasada 1 | Pasada 2 | Pasada 3 |
|---|---|---|---|
| `pulido` | aparece un **reflejo** pequeño | el reflejo crece y en él se ve la luz de la ventana | **reflejo luminoso** completo: Pulín se ve reflejado en el objeto |
| `blando` | el objeto **se comprime** suave bajo el disco | se comprime más y suelta pelusas o burbujitas | sigue mate y blandito, y recupera su forma con un rebote |
| `aspero` | aparecen **pequeñas marcas** (rayitas) | saltan granitos o astillitas | sigue rugoso y sin brillo; el disco vibra con un `rasc` suave |

**Respuesta correcta:**
- **Todos los discos de la máquina giran** a la vez y hay un **destello** en la bandeja.
- **La piedra lisa y el vidrio se iluminan** juntos.
- Un **brazo mecánico** toma la pareja con cuidado y **la pone junto al bloque de vidrio** en la repisa de las parejas pulidas (paso 9 del pedido).
- Aparece la **insignia de pareja**. Los engranajes aceleran y los pilotos de la máquina guiñan.
- Suena la melodía `pulir` (cascada de campanitas) y Pulín patina en círculo.
- Audio de Zeus: «¡Excelente! ¡La piedra lisa tiene una superficie parecida al vidrio!» En los retos 2 a 4: «¡Excelente! ¡{Pareja} tiene una superficie parecida a {el modelo}!».

**Respuesta incorrecta:**
- La máquina hace una **animación de exploración**: el abanico de luz pasa otra vez sobre el objeto en la bandeja y muestra su rasgo (marcas o compresión) al lado del modelo, que brilla. Esa diferencia lado a lado es la **pista visual**.
- La máquina ladea la cara y un brazo **devuelve el objeto a su disco**.
- Suena un `desacuerdo` suave. Pulín se rasca la cabeza.
- Audio de Zoe: «¡Esa superficie es diferente! Busca una que sea lisa y dura.», seguido de la frase corta del grupo (§ 13.11).

**Transición entre retos:** la cinta avanza y se lleva los discos, y llegan discos nuevos (de 3 a 4 en el reto 3). El brazo pone el modelo nuevo en su pedestal.

**Cierre de la actividad:** la repisa de parejas se ilumina y la máquina «baila»: los engranajes giran rápido, los brazos saludan y cae una lluvia de brillos. Zeus: «¡Qué gran taller! ¡Pulimos todas las parejas lisas!». Transición: una burbuja de brillo sale por un tubo y lleva la cámara a la galería.

### 13.8 Actividad 4 — ¡La Galería de los Cristales Gemelos!

**Foco:** reconocer lo liso **descubriendo y probando con agua**. **Mecánica (`galeria`):**
1. Revelar: subir la **persiana de cristal** de una vitrina deslizando el dedo hacia arriba.
2. Probar: al abrirse la vitrina, cae una **gota de agua** sobre el objeto (la prueba de la gota).
3. Elegir: **arrastrar la llave de luz** que flota junto al modelo hasta una vitrina abierta.

**Escenario: «La galería de cristal».**
- **Fondo:** una galería alta con **columnas de cristal** que brillan por dentro, arcos, **grandes vitrinas** transparentes en las paredes con materiales decorativos (una corteza, un ovillo, una concha) y una claraboya de la que caen **pequeñas gotas** que brillan al cruzar la luz.
- **Piso pulido** que lo refleja todo: columnas, vitrinas y personajes.
- **Izquierda:** la **vitrina del modelo**, abierta, con el bloque de vidrio. Delante flota la **llave de luz**, una gema-llave de cristal de 90 px que late con aro dorado.
- **Centro-derecha:** 3 o 4 **vitrinas cerradas** sobre pedestales. Cada una tiene una **persiana de cristal esmerilado**, opaca y color hielo, con una flecha arriba que late. Sobre cada vitrina hay una pequeña regadera con forma de nube de cristal que suelta la gota.
- **Al fondo:** el **portal de salida**, apagado, que se enciende un cuarto con cada pareja.
- **Rayos luminosos** que entran por la claraboya y se mueven despacio por el piso.
- Pulín patina entre las columnas.

**Presentación:** § 13.4, en la vitrina del modelo; las vitrinas cerradas entran deslizándose por el piso pulido. Presenta Zeus 3D.
- Audio de Zeus (reto 1): «¡Bienvenido a la galería! Sube las persianas, mira caer la gota y lleva la llave de luz al objeto liso como el vidrio.»
- Retos 2 a 4: «¡Nuevas vitrinas! ¿Cuál es lisa como {el modelo}?».

**Modelos:** en el reto 1, el bloque de vidrio (pareja: piedra lisa); en los retos 2 y 3, un `pulido`; en el reto 4, un `pulido` con gemelo (§ 13.3).

**Interacción:**
1. **Revelar:** el niño pone el dedo en la persiana y lo desliza hacia arriba más de 60 px. Si no le sale el deslizamiento, también vale un toque largo de 0,5 s, y la persiana sube sola. La persiana sube con un `fiuu`, el objeto se ilumina y hace su **animación de textura**. El niño puede abrir todas antes de elegir; las abiertas se quedan abiertas.
2. **Prueba de la gota:** al abrirse cada vitrina, la nube suelta una gota sobre el objeto, y otra cada vez que se toca el objeto ya abierto:
   - `pulido`: la gota **resbala** entera por la superficie, deja un brillo y cae al piso con un `plip`;
   - `blando`: la gota **se absorbe** y deja una mancha oscura que se va secando;
   - `aspero`: la gota **se queda atrapada** en los granitos o las grietas y se reparte en gotitas.
3. **Elegir:** el niño arrastra la llave de luz hasta una vitrina **abierta**; a menos de 140 px el imán la atrae. Sobre una vitrina cerrada, la llave rebota suave y vuelve: no es error, primero hay que abrirla. Si la suelta en el aire, vuelve a su sitio.

**Respuesta correcta:**
- **Las dos vitrinas se iluminan** y la vitrina elegida **se desliza** por el piso pulido hasta quedar **contigua** a la del modelo.
- Un **haz de luz une** a los dos objetos y **los cristales de la galería emiten destellos**: las columnas se encienden en cadena.
- Cae una gota sobre los dos a la vez y resbala igual en ambos.
- El **portal** de salida se enciende un cuarto más.
- Insignia y melodía `cristalGemelo` (dos campanitas en terceras).
- Audio de Zeus: «¡Pareja encontrada! ¡El vidrio y la piedra lisa tienen superficies semejantes!». En los retos 2 a 4, con `{modelo}` y `{pareja}`.

**Respuesta incorrecta:**
- **La vitrina se ilumina un momento** en blanco cálido **y vuelve a su estado inicial** (abierta), y la llave vuelve flotando al modelo.
- Pista visual: cae una gota en el modelo y otra en el objeto al mismo tiempo. En uno se ve resbalar y en el otro absorberse o atascarse.
- Suena `ups`. Pulín resbala y se sienta.
- Audio de Zoe: «¡Ese material es diferente! Busca algo duro y liso.», seguido de la frase corta del grupo (§ 13.11).

**Transición entre retos:** las vitrinas que no fueron pareja se cierran y salen deslizándose, y la pareja se va a la pared del fondo como exhibición. Entran vitrinas nuevas (de 3 a 4 en el reto 3).

**Cierre de la actividad:** las cuatro vitrinas de parejas se encienden en la pared del fondo y el **portal se activa** del todo: el velo de cristal se abre en espiral. Cae una lluvia de gotas brillantes que no moja nada. Zeus: «¡Lo lograste! ¡La galería tiene todos sus cristales gemelos!». Después viene el **cierre global** (§ 13.14).

### 13.9 Catálogo de objetos y texturas

**Grupos de textura** (solo para este juego). Dos objetos son pareja si y solo si son del mismo grupo.

| Grupo | Qué se siente | Acento (solo tras acertar) | Conducta común (tobogán / luz / pulido / gota) |
|---|---|---|---|
| `pulido` | liso, duro y pulido; se desliza; algunos son transparentes | dorado-blanco | se desliza a la par / refleja limpio / reflejo que crece / la gota resbala |
| `blando` | suave; se hunde y se comprime | rosa | se frena y se comprime / luz apagada y mate / se comprime / la gota se absorbe |
| `aspero` | áspero o rugoso: granitos, grietas, bultos | ámbar | avanza a saltitos con fricción / luz rota en puntitos / marcas y granitos / la gota se atasca |

**Objetos.** Salen del inventario común salvo los marcados como «propio», que se dibujan en `graficos.js` (portados de `img/` del paquete o copiados del motor de la Seda):

| Grupo | Objetos (id) | Origen |
|---|---|---|
| `pulido` | bloque de vidrio transparente (`bloqueVidrio`), piedra lisa (`piedraLisa`), piedra pulida (`piedraPulida`), lámina de cristal (`cristal`), cubo de plástico liso (`plasticoLiso`), canica de cristal (`canica`), piedra de río (`cantoBlanco`), azulejo (`azulejo`), espejo de mano (`espejo`), plato (`plato`), taza (`taza`) | inventario. **Propios:** `bloqueVidrio` (§ 13.4, nuevo a partir de `img/vidrio.svg`); `piedraLisa` (ya está en el motor de la Seda); `piedraPulida` (canto negro brillante con vetas blancas y reflejo duro); `cristal` (lámina cuadrada transparente de bordes redondeados con marco de luz); `plasticoLiso` (cubo de juguete azul con esquinas redondas y brillo de plástico); `azulejo` (motor de la Seda) |
| `blando` | osito de peluche (`peluche`), copo de algodón (`algodon`), esponja suave (`esponja`), tela suave (`telaSuave`), pompón (`pompon`), malvavisco (`malvavisco`), bloque de espuma (`espuma`), cobija (`cobija`), gelatina (`gelatina`) | inventario. **Propios:** `telaSuave` y `espuma` (motor de la Seda); `gelatina` (cubo transparente verde limón que tiembla: el gemelo del vidrio) |
| `aspero` | hoja de lija (`lija`), corteza de árbol (`corteza`), piedra rugosa (`piedra`), roca irregular (`roca`), ladrillo (`ladrillo`), piedra pómez (`piedraPomez`), estropajo (`estropajo`), coco (`coco`), felpudo (`felpudo`) | inventario; `roca` es propia (motor de la Seda) |

Cada grupo tiene al menos 9 objetos. Una actividad gasta como máximo 8 `pulido` (4 modelos y 4 parejas) y unos 4 `blando` y 4 `aspero` contando los gemelos (el reto 1 de la actividad 1 lleva 2 blandos y la lija). Así, dentro de una actividad nunca hace falta repetir un objeto. Entre actividades se reutilizan de forma controlada (§ 13.10). `bloqueVidrio` y `piedraLisa` se repiten a propósito en el reto 1 de cada actividad, porque son la pareja del pedido.

**Gemelos visuales** (el distractor sutil de los retos 3 y 4; campo `ficha.gemelo`):

| Modelo | Gemelo | Por qué confunde |
|---|---|---|
| `cristal`, `canica` | `gelatina` (blando) | es transparente y brillante, pero tiembla y se hunde |
| `piedraLisa`, `piedraPulida` | `piedra` (aspero) | tiene la misma forma de canto, pero con granitos |
| `cantoBlanco` | `piedraPomez` (aspero) | es una piedra clara del mismo tamaño, pero con huequitos ásperos |
| `plasticoLiso` | `esponja` (blando) | es un cubo de color del mismo tamaño |
| `azulejo` | `ladrillo` (aspero) | es un bloque plano y rectangular |

`espejo`, `plato` y `taza` no tienen gemelo. Modelos válidos para el reto 4: `cristal`, `canica`, `piedraPulida`, `cantoBlanco`, `plasticoLiso`, `azulejo` y `piedraLisa` (en el reto 4 nunca es la pareja, porque el reto 1 la usa). Son 7, así que alcanzan para las cuatro actividades sin repetir modelo.

**Excepción del reto 1 de la actividad 1.** Sus opciones son las fijas del original (`peluche`, `piedraLisa`, `algodon`, `lija`), con dos objetos del mismo grupo (`blando`). `validarReto` lo acepta porque la actividad lo declara con `fijas` (§ 13.15).

**Quedan fuera**, para que nunca haya dos respuestas correctas ni combinaciones confusas:
- `seda`, `globo`, `papelBond`: son lisos pero blandos o flexibles. Para un niño de 3 años, ¿son lisos o blandos? Es ambiguo.
- `hielo`, `bola_nieve`: lo que los distingue es el frío, no la textura. La voz del pedido dice que el vidrio es «frío», pero el juego no compara temperaturas.
- `madera`, `boton`, `huevo`, `manzana`, `banano`: su lisura depende del dibujo, son frágiles o son comida.
- `cuchara`, `pluma`, `cemento`: reservados para la demo (§ 13.12).
- `rallador`, `lima`, `malla_metalica`, `esponja_alambre`: tienen filo o son de metal; no se muestran a niños como algo para tocar.
- `plastico_burbujas`, `hoja_seca`, `cepillo`: ambiguos.
- Cualquier dibujo de vidrio roto, astillas o filos.

**Ficha de cada objeto** (en `config.json`, con el mismo formato del § 12.9):

```json
"bloqueVidrio": {
  "nombre": "Bloque de vidrio transparente",
  "corto": "Vidrio",
  "articulo": "el",
  "demostrativo": "ese",
  "genero": "o",
  "grupo": "pulido",
  "descripcion": "Prisma macizo transparente de aristas redondeadas; bordes azul verdoso, reflejos fijos arriba, un brillo diagonal que lo recorre, chispas de arcoíris en dos aristas y el fondo visto a través con un leve corrimiento.",
  "rasgos": ["duro", "liso", "pulido", "deslizante", "transparente"],
  "dibujo": "bloqueVidrio",
  "transparente": true,
  "pareja": "piedraLisa",
  "sonido": "ting",
  "deslizar": { "tramos": 5, "estilo": "resbala" },
  "animaciones": { "reposo": "girarLento", "seleccion": "destello", "acierto": "ondaLuz", "error": "brilloPista" }
}
```

- `id` (la clave), `nombre`, `corto`, `articulo`, `demostrativo` y `genero` (concordancia `{a|o}`) funcionan como en el § 12.
- `grupo` es la **única clave que decide** el acierto. El nombre nunca decide (§ 4).
- `descripcion` dice cómo se dibuja su superficie; sirve de guía para `graficos.js` y para revisar el dibujo.
- `rasgos` alimenta las frases de error; no decide.
- `dibujo` viene del inventario o es propio (el propio manda). Se rasteriza a textura de Phaser con volumen.
- `transparente` (opcional): el dibujo se pinta al 35 % con corrimiento del fondo, y en el rayo la luz lo atraviesa en colores.
- `deslizar` (opcional): cómo baja por el tobogán. `tramos` va de 0 a 5 y `estilo` es uno de `resbala`, `rueda`, `frena`, `aplasta`, `saltitos` o `traba`. Si falta, se usa el del grupo. Es dibujo, no decisión.
- `gemelo`, `pareja`, `sonido` y `animaciones` funcionan como en el § 12.9; si falta alguna animación, se usa la del grupo.

**Animaciones por grupo** (las fichas pueden reemplazarlas):

| Grupo | Reposo | Selección | Acierto | Error |
|---|---|---|---|---|
| `pulido` | un brillo lo recorre cada pocos segundos; los transparentes giran lento | destello blanco y giro, `ting` / `toc` | onda de luz, flota junto al modelo, destellos blancos, azules y dorados | (solo en la demo) |
| `blando` | «respira» y suelta una pelusa | se aprieta y se recupera, `squish` / `fluff` | (nunca es pareja) | se comprime o se aplasta, rebota suave y vuelve |
| `aspero` | quieto, con sombra de relieve | vibra (±3 px) y suelta polvillo, `rasc` / `croc` | (nunca es pareja) | se marcan granitos y rayas, saltan partículas ásperas y vuelve |

**Sonido de cada objeto:**
- `ting`: vidrio, cristal, canica, azulejo, espejo, plato, taza.
- `toc`: piedras lisas, plástico.
- `fluff`: peluche, algodón, pompón, cobija, tela.
- `squish`: esponja, espuma, malvavisco, gelatina.
- `rasc`: lija, estropajo, felpudo.
- `croc`: corteza, piedras rugosas, roca, ladrillo, coco.

### 13.10 Selección aleatoria

`reglas.js` (`ReglasPareja`, copiado del motor de la Seda y ajustado) sortea **al comenzar cada reto**, y el resultado no cambia hasta que el reto se resuelve.

1. **Modelo.** Según `reto.modelo`: `"bloqueVidrio"` (fijo) en el reto 1 de cada actividad; `"grupo:pulido"` en los retos 2 y 3, prefiriendo objetos que aún no fueron modelo en la partida; `"grupo:pulido+gemelo"` en el reto 4.
2. **Pareja.** En el reto 1 de cada actividad es `ficha.pareja` (`piedraLisa`). En los demás retos es otro `pulido`, distinto del modelo y no usado en la actividad. Se prefiere uno de **otro tipo** (para la canica, mejor el azulejo que el cristal), para que el niño asocie por la superficie y no por la forma.
3. **Distractores.**
   - Actividad 1, reto 1: `peluche`, `algodon` y `lija`, fijos.
   - Retos 1 de las actividades 2 a 4 y retos 2 (3 opciones): un `blando` y un `aspero`, sin gemelos.
   - Retos 3 y 4 (4 opciones): un `blando`, un `aspero` y el gemelo del modelo (en el reto 4, siempre). Si no hay gemelo, el tercero sale del grupo menos usado en la actividad. Nunca hay más de dos del mismo grupo.
   - Ningún distractor es `pulido`; nunca hay dos correctas.
4. **Sin repetidos.** Ningún objeto sale dos veces en un reto, y ninguno se repite dentro de una actividad (salvo `bloqueVidrio` y `piedraLisa`, por el reto 1). Entre actividades se prefieren objetos no vistos; si se agotan, se reutilizan primero los que se vieron hace más tiempo.
5. **No repetir el conjunto.** Si el conjunto de opciones es igual al del reto anterior (en cualquier actividad), se vuelve a sortear. Como el reto 1 de cada actividad repite vidrio y piedra lisa, sus distractores deben ser distintos de los del reto 1 de la actividad anterior.
6. **Posiciones.** Se barajan: el cojín en el tobogán, el pedestal en el rayo, el disco en el taller y la vitrina en la galería. La correcta **no** repite la posición del reto anterior y no cae más de dos veces en la misma posición dentro de una actividad. En el reto 1 de la actividad 1, la piedra lisa **no** va en el segundo lugar en la primera partida, porque el paquete viejo la ponía siempre ahí (`opciones[1]`).
7. **Firma** en `sessionStorage` (`pednia-pareja-vidrio-<actividad>`). Si coincide con la de la última partida, se vuelve a sortear (hasta 5 intentos).
8. **Validación** y **respaldo** como en el § 12.10. Se comprueban el número de opciones (3 o 4, y 4 en el reto fijo), que haya exactamente una correcta, que los distractores cumplan la regla y que todos tengan ficha y dibujo. Si algo falla, se usa `reto.respaldo` y se registra un `console.warn`. Nunca queda un reto imposible.
9. Reiniciar vuelve a sortear el reto en curso. `rng` va como parámetro para probar con semilla.

Funciones (las del § 12.10): `sortearReto`, `validarReto`, `evaluar`, `fraseError`, `progreso`, `validarConfig`. Cambia `sortearReto`: grupos `pulido`, `blando` y `aspero`; `"grupo:pulido+gemelo"`; tres distractores con a lo sumo dos del mismo grupo; y `ficha.pareja` en el reto 1 de todas las actividades.

Ejemplos válidos:
- Actividad 1, reto 1: modelo `bloqueVidrio`; opciones `algodon`, `lija`, `piedraLisa`, `peluche` (orden al azar y, la primera vez, la piedra fuera del segundo lugar).
- Actividad 2, reto 1: modelo `bloqueVidrio`; opciones `piedraLisa` (correcta), `cobija`, `coco`.
- Actividad 3, reto 3: modelo `taza` (sin gemelo); opciones `piedraPulida` (correcta), `pompon`, `corteza`, `roca`.
- Actividad 4, reto 4: modelo `cristal`; opciones `azulejo` (correcta), `gelatina` (gemelo, `blando`), `estropajo`, `malvavisco`.

### 13.11 Voces de Zoe y Zeus

Todas van en `config.json`, ninguna en el código, y suenan con `texto_voz.js` (TTS).

| Momento | Quién | Texto |
|---|---|---|
| Presentación act. 1, reto 1 | Zeus | «¡Último reto de las parejas! El vidrio es duro, frío y muy liso. Encuentra el objeto que tiene una textura parecida al vidrio.» |
| Guía del gesto act. 1 (tras la demostración del vidrio) | Zeus | «Toca un objeto para subirlo y baja la palanca. ¿Cuál se desliza como el vidrio?» |
| Acierto act. 1 | Zeus | «¡Lo descubriste! ¡La piedra lisa se desliza como el vidrio!» y, en el reto 1, «¡Muy bien! Vidrio y piedra lisa tienen texturas semejantes.» |
| Error act. 1 — peluche, algodón | Zoe | «¡Ese objeto se hunde! El vidrio es duro y súper liso. ¡Inténtalo otra vez!» |
| Error act. 1 — lija | Zeus | «¡La lija es rasposa! Busca algo duro y liso como el vidrio.» |
| Error act. 1 — retos 2 a 4 | Zoe | «¡Ese material se mueve diferente! Busca una superficie lisa y dura.» + frase corta del grupo |
| Cierre act. 1 | Zeus | «¡Qué buena pista! ¡Todas las parejas pulidas se deslizaron!» |
| Presentación act. 2 | Zeus | «¡Vamos a encender la luz! Toca el cristal.» y después «Mueve el prisma para mirar cada objeto con la luz. Cuando quieras, toca el cristal.» |
| Acierto act. 2 | Zoe | «¡Muy bien! ¡La piedra lisa y el vidrio tienen superficies parecidas!» |
| Error act. 2 | Zeus | «¡Mira cómo cambia la luz! Busca algo que sea duro y liso.» + frase corta |
| Cierre act. 2 | Zoe | «¡Qué brillante! ¡La luz encontró todas las superficies pulidas!» |
| Presentación act. 3 | Zeus | «¡La máquina pulidora necesita tu ayuda! Pule los objetos con golpecitos y lleva junto al vidrio el que es liso como él.» |
| Acierto act. 3 | Zeus | «¡Excelente! ¡La piedra lisa tiene una superficie parecida al vidrio!» |
| Error act. 3 | Zoe | «¡Esa superficie es diferente! Busca una que sea lisa y dura.» + frase corta |
| Cierre act. 3 | Zeus | «¡Qué gran taller! ¡Pulimos todas las parejas lisas!» |
| Presentación act. 4 | Zeus | «¡Bienvenido a la galería! Sube las persianas, mira caer la gota y lleva la llave de luz al objeto liso como el vidrio.» |
| Acierto act. 4 | Zeus | «¡Pareja encontrada! ¡El vidrio y la piedra lisa tienen superficies semejantes!» |
| Error act. 4 | Zoe | «¡Ese material es diferente! Busca algo duro y liso.» + frase corta |
| Cierre act. 4 | Zeus | «¡Lo lograste! ¡La galería tiene todos sus cristales gemelos!» |

En los retos 2 a 4, «el vidrio» se cambia por `{el modelo}` y «la piedra lisa» por `{la pareja}` (plantillas del § 11). Frase corta por grupo:

| Grupo del objeto elegido | Frase corta |
|---|---|
| `blando` | «{Demostrativo} {nombre} es blandit{a\|o} y se hunde.» |
| `aspero` | «{Demostrativo} {nombre} raspa y frena.» |
| `blando` + `transparente` (gelatina) | «{Demostrativo} {nombre} brilla, pero tiembla y se hunde.» |
| `aspero` con forma de canto (piedra rugosa, pómez) | «{Demostrativo} {nombre} es dur{a\|o}, pero tiene granitos.» |

`intro3d` (`textos.conversacion`) se actualiza así: Zoe dice «¡Hola! Soy Zoe. ¡Hoy el vidrio busca a sus parejas pulidas!»; Zeus, «¡Yo soy Zeus! Vamos a la pista, a la sala de luz, al taller y a la galería.»; y Zoe, «Prueba, mira y compara. ¡Tú puedes!».

### 13.12 Demo automática

Hay una demo al comienzo de cada actividad, si `accesibilidad.mostrarIntro` está activo. Bloquea el input (`body.demo-lock`), no cuenta y se puede omitir con el botón común (`PedniaOmitirDemo`).

**Aviso: aquí se aparta del pedido.** El pedido quiere que la demo presente la **piedra lisa** como ejemplo de superficie semejante. Pero la piedra lisa es la respuesta del reto 1 de las cuatro actividades, y la regla del proyecto es que **la demo no revela la respuesta**. La demo conserva todo lo demás del pedido, pero con **objetos de práctica que no salen en la partida**. El modelo es el mismo bloque de vidrio y las opciones son:
- una **cuchara**: lisa y dura, la correcta de la práctica;
- una **pluma**: blanda;
- un **bloque de cemento**: áspero.

Actividad 1, en el orden del pedido:
1. Zeus sale del portal y **presenta el bloque de vidrio**.
2. **Explica** que es duro y liso: «Mira, el vidrio es duro y muy liso. ¡Se desliza!»
3. **Muestra la mecánica nueva**: la mano toca la pluma, el ascensor la sube y la mano baja la palanca.
4. En la carrera gemela, el vidrio **se desliza** hasta la meta.
5. **Una opción incorrecta y su comportamiento:** la pluma se frena y se queda flotando en el tramo 1, el medidor apenas se llena y la burbuja la devuelve. Lo mismo pasa, más rápido, con el cemento (saltitos y granitos).
6. **Ejemplo de superficie semejante:** la mano sube la **cuchara** y baja la palanca, y la cuchara baja a la par del vidrio. Zeus: «¡La cuchara también es lisa y dura, igual que el vidrio!»
7. **Animación de éxito** completa: luces, portal, destellos y una insignia de práctica que se desvanece.
8. Zeus **explica qué hacer**: «¡Así se juega! Toca un objeto, baja la palanca y busca el que se desliza como el vidrio.»
9. Luego aparece el botón único **«¡Comenzar a jugar!»** (§ 4) y empieza el reto 1 real, con peluche, piedra lisa, algodón y lija.

| Actividad | Qué muestra la demo (con los mismos objetos de práctica) |
|---|---|
| 1 | Lo descrito arriba. |
| 2 | La mano toca el emisor y se enciende. Desliza el prisma bajo la pluma (luz apagada), bajo el cemento (luz rota) y bajo la cuchara (reflejo limpio). Toca el emisor y el rayo rebota de la cuchara al vidrio. |
| 3 | La mano da tres golpecitos al disco del cemento (aparecen marcas), uno al de la pluma (se comprime) y tres al de la cuchara (el reflejo crece). Arrastra la cuchara a la bandeja gemela y el brazo la pone junto al vidrio. |
| 4 | La mano sube dos persianas: en la pluma la gota se absorbe y en la cuchara resbala. Lleva la llave de luz a la cuchara y las vitrinas se juntan. |

En las actividades 2 a 4 la partida sigue sola después de la demo. Apagar la demo no quita el botón de la actividad 1.

### 13.13 Animación, sonido y reacción del escenario

| Actividad | Movimiento en reposo | Reacción al explorar | Acierto | Error | Cierre |
|---|---|---|---|---|---|
| 1 Tobogán | gotas que bajan por la pista, burbujas en los tubos, prismas y cristales que giran, reflejos en las ventanas, ascensor que «respira» | burbuja que sube el objeto, palanca que encaja, **luces que recorren la pista** a su paso, medidor que se llena, estela o pelusa | carril luminoso, onda por los dos objetos, portal con insignia, laboratorio más iluminado, cristales activados | frenado o saltitos, onda breve de diferencia, reflejo del portal interrumpido, gota en el modelo como pista | las cuatro parejas bajan en fila; portal activado |
| 2 Rayo | penumbra con polvo de luz en los haces, prismas que giran, rayos de colores finos | **los cristales del fondo brillan** al encender; la sala se tiñe con cada reacción; la sombra del objeto en la pared | rayo que se divide en destellos, puente de luz, paneles en ola, arcoíris | dos manchas de luz lado a lado, emisor que se atenúa | estrella de luz en el techo |
| 3 Taller | engranajes, cinta, tubos con burbujas de brillo, pilotos que parpadean | disco que gira, abanico de escaneo, reflejo que crece o marcas que aparecen | discos que giran juntos, destello, brazo que coloca la pareja, engranajes rápidos | escaneo repetido junto al modelo, cara de la máquina ladeada, brazo que devuelve | la máquina baila; lluvia de brillos |
| 4 Galería | gotas desde la claraboya, rayos que se mueven por el piso, columnas que brillan, reflejos | persiana que sube; gota que resbala, se absorbe o se atasca | vitrinas que se juntan, haz que las une, columnas en cadena, portal un cuarto más | vitrina que se ilumina y vuelve; gotas lado a lado | portal que se abre en espiral, lluvia de gotas brillantes |

**Volumen en los objetos:**
- sombra nítida en su pedestal, cojín o disco, con la luz arriba a la izquierda;
- **reflejo duro y quieto** en lo pulido, más un brillo que lo recorre cada pocos segundos;
- transparencia con corrimiento del fondo en el vidrio, el cristal, la canica y la gelatina;
- pelusa en el borde de lo blando;
- granitos y grietas con sombreado de relieve en lo áspero;
- reflejo invertido en el piso pulido.

El fondo se mueve lento y con poco contraste.

**Transiciones entre actividades:** un barrido de luz cruza la pantalla bajo un velo de cristal y cambia el escenario (≈1,1 s, sin voz).

**Sonidos.** Se usa `sonidos.js` del motor de la Seda (Web Audio, sin archivos nuevos). Ya trae los sonidos de textura `rasc`, `croc`, `fluff`, `squish`, `ting` y `toc`, y los de evento `armonia`, `estrellitas`, `polvillo`, `portal`, `fusion`, `duda`, `escaneo`, `engranajes`, `desacuerdo`, `campanadas`, `ups` y `bip`. Se añaden:
- `deslizar`: glissando suave hacia abajo;
- `friccion`: ruido filtrado muy corto, a saltitos y sin aspereza;
- `ascensor`: el `blup` de la burbuja;
- `palanca`: un `clac` de madera blanda;
- `rayo`: un barrido brillante;
- `prisma`: un arpegio cristalino;
- `pulir`: un `fshh` rotatorio, y una cascada de campanitas en el acierto;
- `gota`: un `plip`;
- `persiana`: un `fiuu`;
- `cristalGemelo`: dos campanitas en terceras.

Ninguno imita vidrio que se rompe. Los efectos suenan bajo el bus de efectos común, por debajo del fondo `fondo_multisensorial.wav`.

### 13.14 Cierre global

Al terminar la actividad 4:
- **El Gran Mural de las Parejas** (`cierreEscena` del `config.json` actual): la pantalla se divide en 4 cuadrantes (pista, sala de luz, taller y galería). En cada uno, las 4 parejas encontradas brillan y bailan. En el centro, el bloque de vidrio gira y proyecta un arcoíris sobre los cuatro cuadrantes mientras Pulín patina alrededor.
- Zoe y Zeus 3D entran a celebrar. Zoe: «¡Excelente! Relacionaste objetos con texturas semejantes.» (se conserva `niveles[0].cierre`).
- Zoe y Zeus entregan la medalla **«Maestro de las Semejanzas Sensoriales»** (se conserva `premio`).
- Luego viene `#final` (victoria compartida).

### 13.15 Datos en `config.json`

Sigue el contrato del § 6. Cambios sobre el `config.json` actual:
- `niveles[0]` conserva `id`, `edad: "3-4 años"`, `titulo`, `cierreEscena`, `cierre` y `premio`, y deja de traer `escenario`, `retos` e `iOrigen`.
- `materiales` se reemplaza por `objetos` (fichas del § 13.9).
- `demo` pasa a `{ "modelo": "bloqueVidrio", "pareja": "cuchara", "opciones": ["cuchara","pluma","cemento"] }`.
- Se añaden `mostrarFeedBack` en la raíz y las claves del § 6 que faltan en `accesibilidad`.

La mecánica añade:

```json
"grupos": {
  "pulido": { "nombre": "liso y duro", "acento": "#fff3bf", "union": "onda" },
  "blando": { "nombre": "blandito", "acento": "#ffc9de" },
  "aspero": { "nombre": "rasposo", "acento": "#f59f00" }
},
"juego": { "ayudaMs": 9000 },
"objetos": { "bloqueVidrio": { "…": "ficha del § 13.9" } },
"frasesError": {
  "blando": { "extra": "{Demostrativo} {nombre} es blandit{a|o} y se hunde.", "transparente": "{Demostrativo} {nombre} brilla, pero tiembla y se hunde." },
  "aspero": { "extra": "{Demostrativo} {nombre} raspa y frena.", "canto": "{Demostrativo} {nombre} es dur{a|o}, pero tiene granitos." }
},
"actividades": [
  { "id": "tobogan", "mecanica": "tobogan", "nombre": "¡El Tobogán de las Superficies Pulidas!",
    "escenario": "La pista de pruebas de superficies", "palancaPx": 90, "carreraMs": 2200, "tramos": 5,
    "retos": [
      { "opciones": 4, "modelo": "bloqueVidrio", "pareja": "piedraLisa", "fijas": ["peluche","algodon","lija"],
        "evitarPosicion": 1,
        "presentacion": { "voz": "zeus", "texto": "¡Último reto de las parejas! El vidrio es duro, frío y muy liso. Encuentra el objeto que tiene una textura parecida al vidrio.", "portalZeus": true, "demoVidrio": true },
        "erroresFijos": {
          "peluche": { "voz": "zoe",  "texto": "¡Ese objeto se hunde! El vidrio es duro y súper liso. ¡Inténtalo otra vez!", "efecto": "rebotaSinDeslizar" },
          "algodon": { "voz": "zoe",  "texto": "¡Ese objeto se hunde! El vidrio es duro y súper liso. ¡Inténtalo otra vez!", "efecto": "rebotaSinDeslizar" },
          "lija":    { "voz": "zeus", "texto": "¡La lija es rasposa! Busca algo duro y liso como el vidrio.", "efecto": "particulasAsperas" } },
        "acierto": { "voz": "zeus", "texto": "¡Lo descubriste! ¡La piedra lisa se desliza como el vidrio! ¡Muy bien! Vidrio y piedra lisa tienen texturas semejantes." },
        "respaldo": { "modelo": "bloqueVidrio", "opciones": ["piedraLisa","peluche","algodon","lija"] } },
      { "opciones": 3, "modelo": "grupo:pulido", "distractores": ["blando","aspero"], "respaldo": { "modelo": "canica", "opciones": ["azulejo","pompon","corteza"] } },
      { "opciones": 4, "modelo": "grupo:pulido", "distractores": "otros+gemelo", "respaldo": { "modelo": "taza", "opciones": ["piedraPulida","esponja","ladrillo","roca"] } },
      { "opciones": 4, "modelo": "grupo:pulido+gemelo", "distractores": "otros+gemelo", "respaldo": { "modelo": "cristal", "opciones": ["cantoBlanco","gelatina","lija","peluche"] } }
    ],
    "acierto":  { "voz": "zeus", "texto": "¡Muy bien! {Modelo} y {pareja} se deslizan igual.", "sonido": "armonia" },
    "error":    { "voz": "zoe",  "texto": "¡Ese material se mueve diferente! Busca una superficie lisa y dura.", "plantilla": "extra", "sonido": "ups" },
    "completo": { "voz": "zeus", "texto": "¡Qué buena pista! ¡Todas las parejas pulidas se deslizaron!" } },
  { "id": "rayo",    "mecanica": "rayo",    "nombre": "¡El Rayo de Luz Revelador!", "rielEncajePx": 80, "retos": ["… 3, 3, 4, 4 …"], "…": "…" },
  { "id": "taller",  "mecanica": "pulido",  "nombre": "¡El Taller de Pulido Mágico!", "pasadas": 3, "imanPx": 150, "retos": ["…"], "…": "…" },
  { "id": "galeria", "mecanica": "galeria", "nombre": "¡La Galería de los Cristales Gemelos!", "persianaPx": 60, "toqueLargoMs": 500, "imanPx": 140, "retos": ["…"], "…": "…" }
]
```

- `actividades[]` tiene 4 `retos` en cada actividad: 4, 3, 4, 4 en el tobogán y 3, 3, 4, 4 en las demás. El reto 1 de las actividades 2 a 4 lleva `"modelo": "bloqueVidrio", "pareja": "piedraLisa"`, sin `fijas`.
- `fijas` permite distractores del mismo grupo solo en ese reto, y `validarReto` lo comprueba.
- Los números de la mecánica van en la actividad o en `juego`, nunca en `accesibilidad` (§ 6).

### 13.16 Integración con el paquete existente

- **Se rehace en su sitio** copiando el motor de la Seda (`BuscandoLaParejaDelicadaDeLaSeda/`: `escena.js`, `graficos.js`, `reglas.js`, `sonidos.js`, `personajes-3d.js`, `script.js`, `style.css`, `docs/reglas.test.js`). Ese motor ya trae el encadenado de 4 actividades × 4 retos, el sorteo con gemelos, `fijas` y `evitarPosicion`, la demo con objetos de práctica, el Gran Mural, las gemas, las insignias, la mascota 2D y el omitir común. Copiar el motor en cada paquete es la convención del catálogo: no se crea un sistema nuevo ni se mueve código a una carpeta común.
- Cambios sobre la copia:
  - `reglas.js`: grupos del § 13.9; `"grupo:pulido+gemelo"`; `ficha.pareja` en el reto 1 de cada actividad; tres distractores con a lo sumo dos del mismo grupo; preferencia por una pareja de otro tipo.
  - `escena.js`: se quitan `hilo`, `vuelo`, `ovillos` y `telar` con sus fondos, y se añaden cuatro montajes. Los mapas `MONTAR`/`PONER`/`DIBUJAR`/`CELEBRAR`/`SALIDA` y `GESTOS.*` van por mecánica. Sedita se reemplaza por **Pulín**.
    - **`montarTobogan`**: pista de dos carriles, ascensor, palanca con encaje, carrera gemela con `deslizar` por grupo, medidor y portal.
    - **`montarRayo`**: penumbra, emisor con dos estados, prisma en riel con encaje, reacción a la luz por grupo y rebote al modelo.
    - **`montarPulido`**: discos con cola de hasta 3 pasadas, escaneo, bandeja gemela con imán y brazo mecánico.
    - **`montarGaleria`**: persianas por deslizamiento o toque largo, gota por grupo, llave de luz con imán, vitrinas que se juntan y portal por cuartos.
  - `graficos.js`:
    - dibujos propios nuevos: `bloqueVidrio` (con capa de refracción), `cristal`, `piedraPulida`, `plasticoLiso`, `gelatina`, Pulín, prisma, llave de luz, insignia de cristal y gema-prisma;
    - se conservan `piedraLisa`, `telaSuave`, `roca`, `azulejo` y `espuma`;
    - se quitan los dibujos de tela ondulable, que aquí no hacen falta.

    Los fondos se pintan en Canvas 2D dentro de `escena.js`, con el volumen del § 8: losa del tobogán con grosor y barandas, sombras y reflejo del piso.
  - `sonidos.js`: los diez sonidos nuevos del § 13.13.
  - `script.js`: el encadenado es igual que en el § 12.16, con las mecánicas `tobogan`, `rayo`, `pulido` y `galeria`.
- `index.html`: se quitan `logica.js`, `sfx.js` y cualquier GIF de personajes, y se carga el motor con un `?v=AAAAMMDDx` nuevo. Se mantienen el cascarón, `texto_voz.js`, `edad-nivel.js`, la intro 3D, `final.js`, la accesibilidad, el PIN e `inventario-texturas.js`.
- Cuando el motor cargue sin errores, se borran `logica.js`, `sfx.js` e `img/` (los SVG útiles pasan a `graficos.js`).
- Las animaciones del flujo usan Promises con respaldo por tiempo. Antes de leer un toque se llama a `scale.updateBounds()`, y el contenedor lleva `touch-action: none`. La palanca, el prisma, los arrastres y las persianas usan `pointerdown/move/up` y `pointerupoutside`, y se liberan con `blur`/`visibilitychange`: la palanca sube, el prisma encaja, el objeto vuelve a su disco, la llave vuelve al modelo y la persiana termina de subir o baja.
- **Base de datos:** la fila `buscando-la-pareja-pulida-del-vidrio` ya existe. Solo se actualizan su `descripcion` (hoy `NULL`) y su `imagen` (un ícono nuevo, p. ej. `pareja-vidrio.svg`), con un `UPDATE` en la BD local y el mismo cambio en su línea de `database/ambientes.sql`. No se crea otro SQL, no se reimporta la base y no se meten personajes SVG en el SQL.
- No se tocan los paquetes hermanos (algodón, lija, seda) ni la versión de 5-6 años (`IdentificacionDeLaTexturaPulidaYLisaVidrio`). El `docs/requerimientos.md` del paquete queda como está: la referencia de la ampliación es este § 13.

### 13.17 Requisitos técnicos y visuales

- HTML, CSS y JavaScript vanilla con Phaser 4 (el `phaser.min.js` del cascarón) y GSAP. Sin React, Vue ni frameworks nuevos.
- Solo **PC** y **tableta horizontal**, sin layout vertical de teléfono. Mundo de 1280×720 con `Scale.FIT`. Tamaños mínimos en tableta:
  - objetos: 110 px;
  - palanca: 90 px, con riel de 180 px;
  - prisma: 100 px;
  - botón del disco: 120 px;
  - persiana: toda la vitrina;
  - llave de luz: 90 px.
- Gestos pensados para 3-4 años, sin precisión fina ni tiempo límite, y con mouse o dedo en todo:
  - actividad 1: toque, y palanca que encaja sola a mitad de recorrido;
  - actividad 2: deslizamiento en un solo eje con encaje, y toque;
  - actividad 3: golpecitos (se guardan en cola; no hace falta ritmo) y arrastre con imán de 150 px;
  - actividad 4: deslizamiento corto hacia arriba (o toque largo) y arrastre con imán de 140 px.
- Ayuda automática (`ayudaAutomatica`): tras `juego.ayudaMs` sin actividad, Pulín patina hasta la **zona** del gesto (plataforma y palanca, prisma, discos, persianas) y una mano repite el gesto sobre una opción cualquiera, **sin indicar la respuesta**.
- Interfaz: los botones comunes (inicio, reiniciar, accesibilidad, volumen) sin cambiar sus íconos; la tira de instrucción y, si `mostrarProgreso`, las gemas y las ranuras de insignia.
- Rendimiento en tableta: la transparencia del vidrio se hace copiando el trozo de fondo (sin shaders), y el reflejo del piso se limita a los objetos en juego y a los personajes 2D.
- Ninguna escena es un fondo plano con un objeto a la izquierda y cuatro a la derecha.

### 13.18 Comprobación

| Actividad | Gesto | Retos | Opciones | Modelos | Por qué es distinta |
|---|---|---|---|---|---|
| 1 Tobogán (original) | tocar para subir; bajar la palanca | 4 | 4, 3, 4, 4 | vidrio (piedra lisa; peluche, algodón, lija), pulido, pulido, pulido con gemelo | la prueba es la elección; carrera lado a lado con el modelo |
| 2 Rayo | deslizar el prisma por el riel; tocar el emisor | 4 | 3, 3, 4, 4 | vidrio (piedra lisa), pulido, pulido, pulido con gemelo | se mueve la luz, no el objeto; se decide tocando otro sitio |
| 3 Taller | golpecitos al disco; arrastrar a la bandeja gemela | 4 | 3, 3, 4, 4 | vidrio (piedra lisa), pulido, pulido, pulido con gemelo | la evidencia aparece por pasos; un brazo coloca la pareja |
| 4 Galería | subir la persiana; llevar la llave de luz | 4 | 3, 3, 4, 4 | vidrio (piedra lisa), pulido, pulido, pulido con gemelo | opciones escondidas; prueba de la gota; se arrastra la llave, no el objeto |

Lista de verificación:
- Hay exactamente 4 actividades. La primera conserva vidrio, peluche, piedra lisa, algodón, lija y las voces del pedido, con la correcta en posición al azar, pero **sin** espejo ni toque que elige.
- Cada reto tiene exactamente una opción `pulido`. Los retos de 3 opciones llevan un `blando` y un `aspero`; los de 4, un `blando`, un `aspero` y el gemelo cuando existe (siempre en el reto 4). Nunca hay más de dos del mismo grupo, salvo el reto fijo, con dos blandos.
- El sorteo se hace al comenzar cada reto, sin repetidos en la actividad (salvo el vidrio y la piedra lisa del reto 1), sin repetir el conjunto del reto anterior y con posiciones barajadas; si falla, entra el respaldo.
- La conducta visible (deslizar, reflejar, pulir, gota) sale del grupo del objeto; el acierto sale de `evaluar`.
- Los errores nombran el objeto elegido, con una animación amable de su grupo, y nunca restan nada.
- La demo no muestra la piedra lisa ni ninguna otra respuesta de la partida.
- Cada escenario tiene capas, movimiento en reposo, reacción a cada gesto, transición entre retos y cierre. El juego termina con el Gran Mural y la medalla.

Prueba en Node: `node public/catalogo_juegos/Multisensorial/RelacionaIguales/BuscandoLaParejaPulidaDelVidrio/docs/reglas.test.js` (copia adaptada de la del § 12). Sortea 1 000 veces cada reto de cada actividad y comprueba que:
- las opciones son 4/3/4/4 y 3/3/4/4;
- hay una sola correcta y ningún repetido;
- los distractores cumplen la regla del reto;
- el modelo es el vidrio con pareja piedra lisa en los retos 1, un `pulido` en el resto y uno con gemelo en el reto 4;
- el reto 1 de la actividad 1 es vidrio/peluche/piedra lisa/algodón/lija, con la piedra fuera del segundo lugar en la primera partida;
- la correcta no repite la posición del reto anterior;
- dos retos seguidos no tienen el mismo conjunto;
- `evaluar` solo acepta la correcta.

**Estado (2026-12-04): implementado y probado** en el navegador (PC 1280×800 y tableta 1024×768): las 4 actividades con sus 16 retos, las demos con objetos de práctica, las 4 celebraciones y el Gran Mural, sin errores de consola. `node docs/reglas.test.js` → 16 000 retos sorteados sin errores. Motor copiado de la Seda (`escena.js`, `reglas.js`, `graficos.js`, `sonidos.js`). Cambio respecto a lo especificado: en la Galería las vitrinas no se deslizan (taparían a las otras vitrinas abiertas); el modelo viaja por el haz de luz hasta la vitrina elegida. Se borraron `logica.js`, `sfx.js` e `img/` del paquete. `UPDATE` de `descripcion` e `imagen` (`pareja-vidrio.svg`) en la BD local y en la misma línea de `database/ambientes.sql`.

## 14. Ampliación: Identificación de la Textura Muelle (algodón) — El Laboratorio de Texturas (4 niveles, 5-6 años)

> **Estado (2026-12-04):** implementado y probado en el navegador: los 4 niveles completos (acierto, error con gemelo y sin gemelo), las 4 demos y la cinemática final. Se borraron `logica.js`, `sfx.js` e `img/`. La fila de `juegos` ya tiene `descripcion` e `imagen` (`textura-muelle.svg`) en la BD local y en `database/ambientes.sql`.

Vive en `public/catalogo_juegos/Multisensorial/RelacionaIguales/IdentificacionDeLaTexturaMuelleAlgodon/` y su fila de `juegos` ya existe (`identificacion-de-la-textura-muelle-algodon`, `descripcion` e `imagen` en `NULL`). Mismo cascarón y mismas diferencias del ambiente que el § 8 (fondo `sounds/fondo_multisensorial.wav`, sin `Polimotor/comun/` salvo inicio, volumen y omitir, objetos del inventario común más dibujos propios). Es el primero de la serie «Identificación de la Textura…» de 5-6 años; sus hermanos de 3-4 años son los § 10 a § 13.

Hoy el paquete es el laboratorio viejo con **un solo reto** (`niveles[0].retos[0]`: algodón frente a peluche, bola de nieve, piedra blanca, lija y malla metálica) y los archivos `logica.js`, `sfx.js` e `img/`. Ese reto se **conserva en su contenido** (modelo, 5 opciones, voces, luz verde/amarilla) y se **rehace su escena** como nivel 1. Se suman **tres niveles con mecánicas distintas**. Cada uno de los cuatro niveles tiene **4 ítems (retos)** que se **sortean al azar** al empezarlos. `niveles[]` sigue siendo solo el contrato de edad del § 6 (`5-6 años`); los cuatro niveles del juego van en `actividades[]` y el niño pasa por ellos en orden.

**Foco pedagógico.** Abstraer la propiedad táctil **muelle** (suave, esponjoso, mullido: se hunde y vuelve) sin guiarse por el color o la forma. Por eso cada reto mete **gemelos visuales**: objetos que se parecen al modelo (blancos y redondos como el algodón, peludos y cafés como el peluche) pero se sienten distinto (fríos, duros, densos y maleables, ásperos o de alambre).

### 14.1 Gestos de los hermanos y gestos nuevos

Gestos que ya usa la serie y que este juego **no** repite: tocar para elegir (espejo, § 10), abrir cajones (baúl), huellas, cinta con arrastre a la máquina (fábrica), trazar un hilo de un punto a otro (§ 12), detener lo que vuela, girar el dedo para desenrollar, rueda + pedal mantenido (telar), palanca de carrera (§ 13), prisma en riel, golpecitos al disco, persiana + llave.

| # | Nivel | Gesto que elige | Cómo se explora | Qué muestra la textura |
|---|---|---|---|---|
| 1 | **El Escáner Táctil** (original) | **Arrastrar** un objeto de la bandeja a la placa vacía del escáner | Tocar un objeto de la bandeja: hace su gesto y suena | El escáner barre las dos placas y el monitor dibuja las dos **ondas** y las **partículas e hilachas** del material |
| 2 | **Los Resortes Saltarines** | **Tirar hacia abajo** el objeto sobre su resorte (≥ 60 px) y **soltar**: salta a la nube-colchón del algodón | Tocar: da un saltito sobre su resorte | Al caer en la nube: lo muelle se hunde y rebota suave al mismo ritmo que el algodón; lo duro rebota seco; lo frío moja y resbala; lo áspero arranca pelusas; el alambre suena «clin»; la masa cae «plof» y se queda aplastada |
| 3 | **El Lazo del Microscopio** | **Dibujar un círculo** cerrado alrededor de un objeto que flota en el campo del microscopio | Tocar un objeto: la lente lo agranda y muestra su halo de partículas | La burbuja del lazo lleva el objeto al portaobjetos junto al algodón y el microscopio compara sus fibras |
| 4 | **El Tubo de Envíos** | **Deslizar rápido hacia arriba** la cápsula de la ventanilla: sube por el tubo a la bóveda del algodón | Tocar la cápsula: se entreabre y el objeto hace su gesto. Deslizar a un lado la manda al final de la fila y llega la siguiente | En la bóveda: el aire del tubo esponja lo muelle (sube pelusa) y rebota lo demás |

Por qué son distintas: en el 1 se **lleva** el objeto a un lugar; en el 2 se **tensa y suelta** (la fuerza la pone el niño y la prueba es la elección); en el 3 se **rodea** sin tocar el objeto; en el 4 se **lanza con dirección** y las opciones llegan **de una en una**, así que hay que recordar las que ya pasaron.

### 14.2 Reglas comunes

- **4 niveles × 4 retos = 16 retos, 5 opciones en todos** (la bandeja de 5 es la seña del laboratorio de 5-6 años).
- **Modelos:** el reto 1 de cada nivel es el **copo de algodón** (la protagonista). Los retos 2, 3 y 4 sortean un modelo `muelle` distinto del algodón (peluche, pompón, ovejita, conejito, almohada…).
- **Reto 1 del nivel 1 = el original, fijo:** algodón; pareja **peluche**; distractores **bola de nieve, piedra blanca, lija y malla metálica**. Solo se barajan las posiciones.
- Demás retos: **pareja** sorteada de `muelle` (de otro tipo que el modelo si se puede) y **4 distractores de 4 grupos distintos** entre `frio`, `duro`, `aspero`, `alambre` y `masa`. Entran primero los **gemelos visuales** del modelo (§ 14.8; hasta dos), luego se completa con grupos que no estén. Siempre **una sola** respuesta `muelle`.
- Sin repetir objetos dentro de un nivel mientras queden libres en su grupo (los gemelos visuales sí pueden volver: son la prueba del nivel), sin repetir el conjunto del reto anterior, y la correcta no repite la posición del reto anterior. Si el sorteo falla 30 veces entra el `respaldo` del reto.
- **Respuesta del sistema** (igual en los cuatro niveles, cada uno con su escenario):
  - **Acierto:** luz **verde**, ondas de frecuencia **suaves** que se igualan, pelusas, la pareja se une en una **insignia** que va a su frasco; voz de Zoe «¡Muy bien! {Modelo} y {pareja} tienen texturas semejantes.».
  - **Error con un gemelo visual:** luz **amarilla**; Zeus: «¡Atención! Se parecen en el color, pero su textura táctil es distinta. Observa nuevamente. ¡Inténtalo otra vez!».
  - **Otro error:** luz **naranja** suave (nunca roja ni zumbido); Zeus nombra lo que eligió y su textura («Esa lija raspa: tiene granitos.») y pide buscar algo suave y esponjoso.
  - El objeto equivocado vuelve a su sitio y **sigue disponible**. Sin vidas, puntos ni tiempo límite.
- La voz que nombra la semejanza suena **después** del gesto. La exploración muestra la evidencia sin decir cuál es la pareja.
- Datos en `config.json`, decisión en `reglas.js` (`evaluar` por `id`), dibujo en `escena.js` y `graficos.js` (§ 5).

### 14.3 Escenario común: El Laboratorio de Texturas

- Paleta: verde menta de laboratorio, blanco y azul cielo, con acentos dorados. El verde del acierto y el amarillo del gemelo son luces del equipo, no del fondo.
- **Copito**, el ayudante: una nubecita de algodón con gafas de laboratorio (mascota 2D, clave `mota`). Mira lo que toca el niño, salta en los aciertos y se encoge con los errores.
- **Fondo vivo:** burbujas que suben por tubos, frascos que destellan, pelusas que flotan; todo lento en reposo y más rápido en los aciertos y cierres.
- Zoe y Zeus en 3D (`personajes-3d.js`) entran por los lados **solo en el primer ítem de cada nivel** para presentarlo, y luego salen. En los ítems 2 a 4 la instrucción se dice desde el globo, sin que entren a la escena.
- Progreso arriba a la izquierda: «NIVEL n · aciertos/4», 4 corazones y 4 gemas (una por nivel).

### 14.4 Nivel 1 — El Escáner Táctil (original rehecho)

- **Escena:** sala blanca con estanterías de frascos. Al centro, el **Panel de Análisis**: dos placas de vidrio iluminadas bajo un arco escáner; en la placa izquierda el **modelo**; la derecha vacía con un «?» que late. Arriba, el **monitor** con dos canales de onda. Abajo, la **bandeja de selección** con 5 huecos. A la derecha, la repisa con **4 frascos de muestras** (uno por reto).
- **Presentación del reto:** el arco baja, barre el modelo con una luz azul, el monitor dibuja su onda suave y suelta **hilachas** (pelusas) en pantalla. Audio de Zoe (reto 1): «¡Hola, Científico Sensorial! Escaneamos el algodón: es suave y esponjoso. ¿Cuál de estos 5 objetos se siente con una textura semejante?». Retos 2-4: «Escaneamos {el modelo}. ¿Cuál de estos 5 objetos se siente parecido?».
- **Gesto:** arrastrar un objeto a la placa vacía (imán de 140 px). Soltarlo lejos lo devuelve sin error.
- **Análisis:** el arco barre las dos placas (1,4 s); el monitor dibuja la onda del objeto según su grupo (muelle: ondas suaves y anchas; frío: onda con cristalitos; duro: línea plana con picos secos; áspero: dientes de sierra; alambre: onda cuadrada; masa: onda baja y pesada) y suelta sus partículas.
- **Acierto:** luz verde, las dos ondas se igualan, el modelo y la pareja suben, se juntan entre pelusas y la insignia entra en su frasco.
- **Error:** luz amarilla (gemelo) o naranja; el monitor muestra las dos ondas distintas; el objeto vuelve a la bandeja.

### 14.5 Nivel 2 — Los Resortes Saltarines

- **Escena:** el patio del laboratorio, cielo claro. Arriba al centro, la **nube-colchón** del algodón con el modelo encima. Abajo, **5 resortes** de colores, cada uno con un objeto encima.
- **Presentación:** el modelo rebota en la nube tres veces, suave («boing» bajo), para mostrar el ritmo muelle.
- **Gesto:** tirar el objeto hacia abajo (el resorte se estira y una flecha punteada marca la nube); al soltar con ≥ 60 px, salta en arco a la nube. Con menos, vuelve sin saltar. Tocar = saltito de exploración.
- **Caída:** muelle se hunde y rebota en fase con el modelo (acierto); duro rebota seco y cae; frío deja gotitas y resbala; áspero arranca pelusas de la nube; alambre suena metálico; masa cae plana y se queda.
- **Acierto:** la nube se ilumina verde, las dos rebotan juntas y se funden en una insignia. **Error:** luz amarilla/naranja, el objeto vuelve a su resorte.

### 14.6 Nivel 3 — El Lazo del Microscopio

- **Escena:** la lente gigante del microscopio (círculo grande) con 5 objetos que flotan lento, cada uno con su **halo de partículas**: fibras para muelle, escarcha para frío, granitos para áspero, cuadrícula para alambre, brillo para duro, gotitas densas para masa. A la izquierda, el **portaobjetos** con el modelo bajo su lente.
- **Gesto:** rodear un objeto con un trazo cerrado (el final a menos de 90 px del inicio y un recorrido ≥ 260 px). El hilo de luz se cierra en una burbuja que lleva el objeto al portaobjetos. Si el lazo no rodea nada, se deshace sin error; si rodea varios, cuenta el más cercano al centro del lazo.
- **Exploración:** tocar un objeto: la lente lo agranda un instante y su halo se hace más visible.
- **Acierto:** las fibras de los dos se entrelazan con luz verde. **Error:** luz amarilla/naranja, la burbuja revienta y el objeto vuelve a flotar.

### 14.7 Nivel 4 — El Tubo de Envíos

- **Escena:** estación de tubos neumáticos. Arriba, la **bóveda** de cristal con el modelo. Al centro abajo, la **ventanilla** con la cápsula transparente del objeto en turno. A los lados, la **fila** de las otras cuatro cápsulas a la vista.
- **Gesto:** deslizar rápido hacia arriba la cápsula (≥ 80 px hacia arriba) la manda a la bóveda: es la elección. Deslizarla a un lado la manda al final de la fila. Tocar una cápsula de la fila la trae a la ventanilla. Tocar la cápsula de la ventanilla la entreabre (exploración).
- **Acierto:** la cápsula sube, la bóveda se abre, el aire esponja los dos y suben pelusas; luz verde. **Error:** luz amarilla/naranja, un soplido devuelve la cápsula por el tubo al final de la fila.

### 14.8 Grupos, objetos y gemelos

| Grupo | Se siente | Objetos |
|---|---|---|
| `muelle` | suave y esponjoso: se hunde y vuelve | algodón (protagonista), peluche, pompón, ovejita, conejito, pollito, almohada, cojín, ovillo de lana, pantuflas, gorro de lana, toalla |
| `frio` | frío y húmedo | bola de nieve, cubito de hielo, paleta de hielo, muñeco de nieve |
| `duro` | duro y rígido | piedra blanca, bloque de madera, canica, taza, huevo, botón |
| `aspero` | áspero, rasposo | lija, corteza, estropajo, piedra pómez, coco, felpudo |
| `alambre` | duro, con alambres o huecos | malla metálica, esponja de alambre, colador, resorte de metal |
| `masa` | denso y maleable: se aplasta y no vuelve | bola de masa blanca, plastilina (barra rosada segmentada con una bolita amasada), arcilla |

Gemelos visuales (`ficha.gemelos`): algodón → bola de nieve, piedra blanca, masa blanca; peluche, conejito → coco, felpudo; pompón → plastilina, canica; ovejita → bola de nieve, esponja de alambre; almohada, cojín → piedra blanca, bloque de madera; ovillo, gorro → esponja de alambre, estropajo; pollito → huevo, plastilina; toalla, pantuflas → felpudo, arcilla.

**Demo** con objetos de práctica que no salen en la partida (pluma como modelo, plumero, cuchara y cemento): la mano prueba la cuchara y el cemento y al final el plumero: la demo nunca muestra una respuesta de la partida.

### 14.9 Cierre

Tras el nivel 4: **La Tabla Periódica de Texturas** (cuadrícula con las 16 parejas encontradas que bailan, Copito en el centro) y el **Diploma de «Especialista en Análisis de Materiales»**. Luego la cortinilla compartida.

### 14.10 Comprobación

- 4 niveles, 4 retos cada uno, 5 opciones siempre y una sola `muelle`.
- El reto 1 del nivel 1 es el original con las posiciones al azar.
- `node public/catalogo_juegos/Multisensorial/RelacionaIguales/IdentificacionDeLaTexturaMuelleAlgodon/docs/reglas.test.js` sortea cada reto 1 000 veces y valida las reglas del § 14.2.
- Prueba en el navegador (PC y tableta horizontal): los 4 niveles con sus gestos, aciertos y errores (gemelo y no gemelo), demo, cierre, sin errores de consola.
- **Base de datos:** solo `UPDATE` de `descripcion` e `imagen` (`textura-muelle.svg`) en la BD local y en la misma línea de `database/ambientes.sql`.

## 15. Ampliación: Identificación de la Textura Abrasiva (lija) — El Laboratorio de la Lija (4 niveles, 5-6 años)

> **Estado (2026-12-04):** implementado y probado en el navegador con gestos reales en los 4 niveles: en cada uno, un acierto (luz verde), un error con gemelo visual (amarilla) y otro error (naranja). También se probaron las 4 demos con objetos de práctica, la entrada de Zoe y Zeus solo en el ítem 1, la escena final con las cortinas y la consola sin errores (solo los 404 de `/juegos/tts`). `node docs/reglas.test.js` → 16 000 retos sorteados sin errores. Se borraron `logica.js`, `sfx.js` e `img/`. Se hizo el `UPDATE` de `descripcion` e `imagen` (`textura-abrasiva.svg`) en la BD local y en la misma línea de `database/ambientes.sql`.

Vive en `public/catalogo_juegos/Multisensorial/RelacionaIguales/IdentificacionDeLaTexturaAbrasivaLija/`; la fila de `juegos` es `identificacion-de-la-textura-abrasiva-lija`. Es el segundo de la serie «Identificación de la Textura…» de 5-6 años. Copia el motor del § 14 (Muelle): `index.html`, `script.js`, `style.css`, `personajes-3d.js`, `sonidos.js`, `graficos.js`, `reglas.js` y el `escena.js` nuevo. Sigue `docs/juegos/guia-ampliar-juegos.md`.

**Foco pedagógico.** Abstraer la propiedad táctil **abrasiva** (áspera, rugosa, con granitos que rascan) sin guiarse por el color. Los **gemelos visuales** son del color de la lija pero no raspan: papel kraft, papel bond, pan, ponqué…

### 15.1 Gestos

Gestos que este juego **no** repite, porque ya los usan los hermanos:
- los de los § 10 a § 13;
- los del § 14 (Muelle): arrastrar a la placa, jalar el resorte, rodear con un lazo y deslizar la cápsula.

| # | Nivel | Gesto que elige | Exploración | Qué muestra la textura |
|---|---|---|---|---|
| 1 | **El Escáner de Crestas** (original) | **Frotar** un objeto de la bandeja de un lado a otro: 4 vaivenes (`vueltasFrote`) llenan el anillo | Tocar: el objeto hace su gesto y suena | El monitor dibuja la onda del modelo arriba y la del objeto abajo |
| 2 | **La Pinza de Muestras** | **Mantener presionado** un objeto 1,1 s (`sostenerMs`): la pinza baja por el riel, lo atrapa y lo pone en la mesa junto a la lija | Toque corto (menos de 260 ms) | La lijadora pasa por los dos y salen granitos solo de lo áspero |
| 3 | **Las Muestras Colgantes** | **Cortar el hilo** con un trazo rápido (más de 42 px a más de 0,25 px/ms): el objeto cae en la rampa de lija | Tocar: el objeto se mece en su hilo | Lo áspero se frena en la rampa como el modelo; lo demás resbala y se sale |
| 4 | **El Lanzador de Granos** | **Jalar la honda** hacia atrás (70 px o más, `tironPx`), apuntar y soltar: la bola de granos vuela al objeto | Tocar: el objeto hace su gesto | Los granitos se pegan solo a lo áspero; la mira resalta el blanco mientras se apunta |

En los cuatro niveles está el mismo **monitor de crestas**. Arriba muestra la onda del modelo; abajo, la del objeto elegido, según su grupo:

| Grupo | Onda del objeto |
|---|---|
| áspero | crestas en diente de sierra |
| liso | línea plana |
| suave | onda suave |
| blando | burbujas |
| pulido | onda pulida |

Al acertar, las dos ondas se vuelven crestas verdes.

### 15.1 bis Escenarios y fondo vivo

Cada nivel tiene su escenario, con profundidad (techo o cielo, zócalo, planos lejanos) y utilería del tema. El equipo del juego queda en las mismas coordenadas.

| Nivel | Escenario | Qué se mueve y cómo reacciona |
|---|---|---|
| 1 | Laboratorio menta: extractor, tablero de manómetros, cartel «Escala de granos» (40/80/120/240), cables, planta, carrito con rollos de lija | Las aspas giran más rápido al frotar y se ponen verdes al acertar. Las agujas tiemblan, suben con el dedo y saltan con cada resultado. Hay foquitos en el tablero y el panel resplandece del color del resultado. |
| 2 | Taller azul: lijadora de banda en la pared, reloj, tablero de herramientas, caja roja, aserrín, franja de seguridad | La banda corre y se acelera cuando trabaja la pinza; al acertar suelta chispas de granos. El reloj camina. La baliza del riel gira mientras se sostiene un objeto y toma el color del resultado. |
| 3 | Desierto de noche: nebulosa, luna, dunas en tres planos, torre del observatorio, cactus, farolitos en la barra | Las estrellas titilan y la luna respira. Hay una estrella fugaz de vez en cuando y otra con cada acierto. El viento de arena sopla más fuerte al cortar. Los farolitos toman el color del resultado y un reflector sigue al dedo. |
| 4 | Carpa de feria: rayas, cenefa con focos, telones, letrero «¡PUNTERÍA!», mostrador de premios, piso de madera y alfombra roja | Los focos corren y con un resultado se encienden todos de su color. Un foco ilumina el blanco mientras se apunta. Suben globos de vez en cuando y varios con cada acierto. |

La capa viva es `gAmb` (profundidad 1), dibujada por `P.ambiente` y `AMB[mecánica]` en `escena.js`. Lee `M.lamp` (color y tiempo del resultado), `puntero` y `M.fiesta`.

### 15.2 Reglas

- **4 niveles × 4 ítems = 16 retos**, con 5 opciones en todos.
- Cada reto tiene una sola respuesta `aspero`. Hay hasta 2 gemelos visuales del modelo, y el resto de los distractores es de grupos distintos (`liso`, `suave`, `blando`, `pulido`).
- **El ítem 1 del nivel 1 es el original y queda fijo:**
  - modelo: **hoja de lija**;
  - pareja: **corteza de árbol**;
  - distractores: **papel bond** (gemelo visual: plano pero liso), **almohadilla de seda** (opuesto), **plástico de burbujas** (irregular y blando) y **manzana** (pulida).

  Solo se barajan las posiciones. Usa los textos del usuario:
  - Zeus, al presentar: «La lija tiene una superficie llena de diminutos granos que rascan. Encuentra el objeto que tiene una textura rugosa parecida a lija.»
  - Al acertar, el escáner traza crestas rugosas con «¡Crack-zizz!» (`crackZizz`) y Zeus dice «¡Muy bien! Lija y Corteza tienen texturas semejantes.».
  - Con cualquier otra elección, Zoe dice «¡Inténtalo otra vez!» (`errorFijo`).
- **Demás retos:**
  - Se sortean el modelo y la pareja del grupo `aspero`.
  - El sorteo no repite objetos dentro de un nivel mientras queden libres.
  - Un reto no repite el conjunto de opciones del anterior, y la correcta no cae en la misma posición que en el anterior.
  - Cada reto tiene un `respaldo` fijo.
- **Respuestas:**
  - **Acierto:** luz verde, crestas verdes, «¡Crack-zizz!», insignia (frasco de granos) y Zeus dice «¡Muy bien! {Modelo} y {pareja} tienen texturas semejantes.».
  - **Gemelo visual:** luz amarilla; Zoe dice «Se parece por fuera, pero no raspa. ¡Inténtalo otra vez!».
  - **Otro error:** luz naranja; Zoe nombra la textura y repite la frase, por ejemplo «Esa esponja es blanda: se hunde. ¡Inténtalo otra vez!».
  - El objeto vuelve a su sitio y sigue disponible. No hay vidas, puntos ni tiempo.
- **Personajes:** Zoe y Zeus en 3D entran solo en el ítem 1 de cada nivel. En los ítems 2 a 4 hablan desde el globo, que se coloca en un hueco de cada nivel (`GLOBO_FUERA` en `script.js`) y nunca tapa el marcador.

### 15.3 Objetos (inventario común + dibujos propios)

| Grupo | Objetos (gemelos visuales entre corchetes) |
|---|---|
| `aspero` | lija [papel kraft, papel bond, pan], corteza [papel kraft, ponqué], piedra pómez [canto blanco, esponja], estropajo [esponja, toalla], ladrillo [ponqué, papel kraft], coco [peluche, huevo], felpudo [toalla, papel kraft], rallador [espejo, taza], piña [banano, pollito] |
| `liso` | papel bond, papel kraft, plato, espejo |
| `suave` | almohadilla de seda, seda, peluche, algodón, toalla, pollito, pompón |
| `blando` | plástico de burbujas, esponja, malvavisco, pan, ponqué, pelota de espuma |
| `pulido` | manzana, canica, huevo, taza, banano, canto blanco, patito |

- **Dibujos propios** (`graficos.js`): papel bond, sobre de papel kraft, almohadilla de seda, plástico de burbujas, **Granito** (la mascota: un cuadrito de lija con gafas, clave `mota`) y la insignia (frasco de granos). Lo demás sale de `SuaveOAspero/comun/inventario-texturas.js`.
- **Demo:** usa objetos de práctica que no salen en la partida. El modelo es el **cemento**, la pareja es la **lima** y los distractores son el **plumero** y la **cuchara**. La mano toca uno, prueba un distractor (luz naranja) y al final la lima. Zeus dice «¡La lima también raspa, como el cemento!».

### 15.4 Cierre

Al terminar el nivel 4 hay una escena breve, de unos 5 s, sin resumen:
- un velo cálido cubre el escenario;
- el monitor gigante muestra crestas verdes;
- Granito salta y aparecen 4 insignias;
- caen confeti y granitos;
- Zoe y Zeus entran y celebran, y Zeus dice «¡Excelente! Encontraste todas las texturas ásperas, como la lija.».

Después vienen las cortinas compartidas (`iniciarSecuenciaVictoria`) con «¿Quieres jugar nuevamente?».

### 15.5 Comprobación

- `node public/catalogo_juegos/Multisensorial/RelacionaIguales/IdentificacionDeLaTexturaAbrasivaLija/docs/reglas.test.js`
- Ganchos de prueba:
  - `window.__pareja`: `entrar(n, sinDemo)` con n de 0 a 3, `demo(n)`, `resolver()`, `errar(gemelo)`, `final()` y `estado()`.
  - `EscenaPareja.probar`.
  - `entrar(n, true)` apaga la demo hasta recargar la página.
- Correcciones hechas durante la prueba:
  - El lanzador solo disparaba con un tirón hacia arriba. Ahora dispara al jalar hacia abajo y soltar.
  - El globo de los ítems 2 a 4 tapaba el marcador. Ahora tiene un lugar propio en cada nivel.
  - El tope de la demo subió a 24 s, porque la de la pinza llegaba justo a 18 s.

## 16. Ampliación: Identificación de la Textura Sedosa (seda) — El Taller de la Seda (4 niveles, 5-6 años)

> **Estado (2026-12-04):** implementado y probado en el navegador en los 4 niveles completos. En cada nivel se probaron 4 aciertos (luz verde y voz de Zoe), un error con gemelo visual (luz amarilla y «Se parece por fuera, pero no es sedoso.») y otro error (luz naranja); los errores los dice Zeus. También se probaron las 4 demos (doble toque, tirones, río y lupa), la escena final con las cortinas y la consola, sin errores salvo los 404 de `/juegos/tts`. `node docs/reglas.test.js` → 16 000 retos sorteados sin errores. Se borraron `logica.js`, `sfx.js` e `img/`. Se hizo el `UPDATE` de `descripcion` e `imagen` (`textura-sedosa.svg`) en la BD local y en la misma línea de `database/ambientes.sql`.

Vive en `public/catalogo_juegos/Multisensorial/RelacionaIguales/IdentificacionDeLaTexturaSedosaSeda/`; la fila de `juegos` es `identificacion-de-la-textura-sedosa-seda` (`descripcion` e `imagen` en `NULL`). Es el tercero de la serie «Identificación de la Textura…» de 5-6 años. Copia el motor del § 15 (Lija) y sigue `docs/juegos/guia-ampliar-juegos.md`, incluida la § 6 (escenarios con fondo vivo).

**Foco pedagógico.** Abstraer la propiedad táctil **sedosa** (delicada, fluida: se desliza sin raspar) sin guiarse por la forma. Los **gemelos visuales** tienen forma de tela u hoja delgada pero no son sedosos: el saco de yute (tela áspera) y el papel periódico (hoja delgada).

### 16.1 Gestos

Este juego no repite ningún gesto de los hermanos:
- los de los § 10 a § 13;
- los del Muelle: arrastrar a la placa, jalar el resorte, rodear con un lazo y deslizar la cápsula;
- los de la Lija: frotar, mantener presionado, cortar el hilo y la honda.

| # | Nivel | Gesto que elige | Exploración | Qué muestra la textura |
|---|---|---|---|---|
| 1 | **El Escáner de Ondas** (original) | **Doble toque** sobre un objeto de la bandeja: dos toques en menos de 0,45 s; el objeto vuela a la placa del escáner | Un toque: el objeto hace su gesto y sale un aro «1» que espera el segundo toque | El escáner barre y el monitor dibuja la onda del objeto: fluida y larga en lo sedoso, crestas en lo áspero, línea quebrada en el papel, picos en lo punzante, un brillo en lo pulido |
| 2 | **Las Banderas del Viento** | **Izar con la cuerda a tirones:** jalar hacia abajo la cuerda del mástil varias veces (cada tirón sube a lo sumo 0,45 del mástil; 3 tirones lo llevan arriba). Si se deja de jalar 2,5 s, el objeto baja solo | Tocar el objeto: hace su gesto | Arriba, el viento lo mueve junto a la bandera de seda del modelo: lo sedoso ondea fluido, el papel aletea y cruje, lo áspero cuelga tieso, lo punzante tintinea |
| 3 | **El Río de Seda** | **Conducir el barquito** con el dedo por el río, de la laguna al pabellón, sin salirse del agua. Si el dedo se aleja más de 70 px del cauce, el barco vuelve a su muelle sin error | Tocar un barquito: el objeto hace su gesto | En el pabellón, la corriente pasa por los dos: la seda se desliza y brilla; lo demás frena el agua |
| 4 | **La Lupa de Ondas** | **Llevar la lupa** encima de un objeto y **soltarla** allí | Mientras la lupa pasa sobre un objeto, el monitor muestra su onda en vivo | Al soltar, la lupa se posa y compara la onda con la del modelo |

En los cuatro niveles está el mismo **monitor de ondas**. Arriba muestra la onda del modelo y abajo la del objeto. Al acertar, las dos se vuelven ondas verdes que fluyen juntas.

### 16.2 Reglas

- **4 niveles × 4 ítems**, 5 opciones siempre y una sola respuesta `sedoso`.
- **Ítem 1 del nivel 1 = el original, fijo** (solo se barajan las posiciones):
  - El escáner analiza la **manta de seda**.
  - Opciones:

    | Objeto | Papel en el reto |
    |---|---|
    | tela suave (raso o microfibra) | **correcta** |
    | saco de yute | gemelo visual: tela, pero áspera |
    | papel periódico | gemelo visual: hoja delgada, pero no sedosa |
    | corteza | distractor áspero |
    | esponja de alambre | distractor punzante |

  - Al presentar, Zoe dice: «La seda se desliza suavemente sin raspar. Encuentra el objeto que tiene una textura parecida a seda.»
  - Al acertar, las telas se deslizan y Zoe dice: «¡Muy bien! Seda y Tela suave tienen texturas semejantes.»
  - Con cualquier otra elección, Zeus dice: «¡Inténtalo otra vez!» (`errorFijo`).
- **Demás ítems:**
  - Se sortean el modelo y la pareja del grupo `sedoso`.
  - Los distractores son hasta 2 gemelos visuales y el resto de grupos distintos (`aspero`, `papel`, `punzante`, `pulido`).
  - No se repiten objetos ni el conjunto de opciones del ítem anterior, y la correcta no cae en la misma posición que en el anterior.
  - Cada ítem tiene un `respaldo`.
- **Voces en todos los niveles:** el acierto lo dice **Zoe** («¡Muy bien! {Modelo} y {pareja} tienen texturas semejantes.») y el error lo dice **Zeus**.
- **Respuestas:**
  - **Acierto:** luz verde y las telas se deslizan una sobre otra entre destellos. La insignia es un carrete de hilo de seda.
  - **Gemelo visual:** luz amarilla y Zeus dice «Se parece por fuera, pero no es sedoso. ¡Inténtalo otra vez!».
  - **Otro error:** luz naranja, Zeus nombra la textura y repite la frase.
  - En el ítem original, cualquier error es solo «¡Inténtalo otra vez!».
- **Personajes:** Zoe y Zeus en 3D entran solo en el ítem 1 de cada nivel. El globo de los ítems 2 a 4 va en un hueco propio de cada nivel.

### 16.3 Escenarios y fondo vivo (guía § 6)

| Nivel | Escenario | Qué se mueve y cómo reacciona |
|---|---|---|
| 1 | Laboratorio de telas: rollos de tela en repisas, máquina de coser, maniquí, carretes, cortinas de seda colgando del techo | Las cortinas ondean y se agitan con cada toque. La aguja de la máquina cose cuando el escáner trabaja. Los carretes giran. El color del resultado tiñe el panel |
| 2 | Terraza en el cielo: nubes, colinas, baranda, macetas, molinete y cometas | Las nubes corren y el molinete gira; se aceleran con cada tirón. Las cometas se mecen. Al acertar salen cintas de colores |
| 3 | Jardín del río al atardecer: pabellón, puente, faroles, cerezos | Caen pétalos y más con el acierto. Ondas en el agua y peces koi que siguen al barquito. Luciérnagas. Los faroles toman el color del resultado |
| 4 | Taller de la modista: repisas de telas, ventana con cortinas, maniquí, cinta métrica, tijeras, lámparas colgantes | Las cortinas se mecen y las lámparas se balancean. Un haz de luz sigue a la lupa y flotan motas en la luz. Las lámparas toman el color del resultado |

### 16.4 Objetos

| Grupo | Objetos (gemelos visuales entre corchetes) |
|---|---|
| `sedoso` | manta de seda [saco de yute, papel periódico], tela suave [saco de yute, papel bond], cinta de raso [papel bond, saco de yute], pañuelo de seda [papel periódico, saco de yute], almohadilla de seda [saco de yute, estropajo], seda [papel kraft, saco de yute], corbata de seda [papel kraft, papel periódico] |
| `aspero` | saco de yute, corteza, lija, estropajo, felpudo |
| `papel` | papel periódico, papel bond, papel kraft |
| `punzante` | esponja de alambre, malla metálica, rallador, colador |
| `pulido` | canica, taza, manzana, espejo, cuchara |

- **Dibujos propios:**
  - objetos: manta de seda, tela suave, cinta de raso, pañuelo, corbata, saco de yute y papel periódico; se copian de los hermanos el papel bond, el papel kraft, la almohadilla de seda, la esponja de alambre, la malla metálica y el colador;
  - otros: la mascota **Sedita** (un gusano de seda con gafas) y la insignia (carrete de hilo).
- **Demo:** usa objetos de práctica que no salen en la partida. El modelo es la **pluma**; la pareja es el **guante de seda**; el **cepillo** y el **plato** son distractores. Primero prueba uno incorrecto.

### 16.5 Cierre y comprobación

- **Cierre:** escena breve sin resumen:
  - un cielo cálido;
  - cintas de seda que ondean de lado a lado;
  - el monitor gigante con ondas verdes;
  - Sedita salta y caen pétalos y confeti;
  - Zoe y Zeus celebran y Zeus dice «¡Excelente! Encontraste todas las texturas sedosas.».

  Después vienen las cortinas compartidas.
- **Comprobación:** las de la guía § 10, que incluyen las capturas en reposo, con acierto y con error de cada escenario.

## 17. Ampliación: Identificación de la Textura Pulida y Lisa (vidrio) — El Taller del Cristal (4 niveles, 5-6 años)

> **Estado (2026-12-05):** implementado y probado en el navegador en los 4 niveles completos. En cada nivel se probaron 4 aciertos (luz verde, destello de prisma y voz de Zeus), un error con gemelo visual (luz amarilla y voz de Zoe) y otro error (luz naranja). También se probaron las 4 demos: en la grúa, la demo para justo sobre su objeto (`M.meta`), porque mantener la flecha un tiempo fijo hacía que el carro se pasara. Se probaron además la escena final y la consola, sin errores salvo los 404 de `/juegos/tts`. `node docs/reglas.test.js` → 16 000 retos sorteados sin errores. Se borraron `logica.js`, `sfx.js` e `img/`. Se hizo el `UPDATE` de `descripcion` e `imagen` (`textura-pulida.svg`) en la BD local y en la misma línea de `database/ambientes.sql`.

Vive en `public/catalogo_juegos/Multisensorial/RelacionaIguales/IdentificacionDeLaTexturaPulidaYLisaVidrio/`; la fila de `juegos` es `identificacion-de-la-textura-pulida-y-lisa-vidrio` (`descripcion` e `imagen` en `NULL`). Es el cuarto de la serie «Identificación de la Textura…» de 5-6 años. Copia el motor del § 16 (Seda) y sigue `docs/juegos/guia-ampliar-juegos.md`, incluida la § 6 (escenarios con fondo vivo).

**Foco pedagógico.** Abstraer la propiedad táctil **pulida y rígida** (plana, firme y lisa, que brilla y no se deforma) sin guiarse por el brillo o la transparencia. Los **gemelos visuales** brillan o son transparentes como el vidrio, pero no son firmes: el cubito de hielo (liso, pero húmedo y se derrite) y la gelatina (brilla, pero se hunde). En las piedras, el gemelo es la piedra rugosa, de la misma forma pero áspera.

### 17.1 Gestos

Este juego no repite ningún gesto de los hermanos:
- los de los § 10 a § 13;
- los del Muelle: arrastrar a la placa, jalar el resorte, rodear con un lazo y deslizar la cápsula;
- los de la Lija: frotar, mantener presionado, cortar el hilo y la honda;
- los de la Seda: doble toque, izar a tirones, conducir el barquito y soltar la lupa.

| # | Nivel | Gesto que elige | Exploración | Qué muestra la textura |
|---|---|---|---|---|
| 1 | **El Escáner de Prisma** (original) | **Trazar un visto ✓** encima de un objeto de la bandeja: un trazo que baja y vuelve a subir más alto hacia la derecha. El objeto vuela a la placa del escáner | Un toque: el objeto hace su gesto y suena | El escáner barre y el monitor de reflejos dibuja la onda del objeto |
| 2 | **La Grúa de Cristal** | **Manejar la grúa con botones**: ◀ y ▶ (se mantienen) llevan el carro por el riel; ⬇ baja la ventosa. Si está sobre un objeto, lo levanta y lo lleva a la caja de luz del modelo. Si no, sube vacía, sin error. En PC también sirven ← → y la barra espaciadora | Tocar un objeto: hace su gesto | En la caja de luz, un rayo atraviesa los dos: lo pulido lo refleja recto, lo frío gotea, lo blando se hunde, lo crujiente se quiebra y lo áspero raspa |
| 3 | **El Carrusel de Vitrinas** | **Girar el carrusel arrastrando de lado** (con inercia; se detiene con una vitrina al frente) y **tocar la campana de cristal** para comparar la vitrina del frente | Tocar el objeto del frente: hace su gesto | La campana baja sobre la vitrina y la compara con el pedestal del modelo |
| 4 | **El Hockey de Cristal** | **Golpear un disco con el mazo**: arrastrar el mazo y chocar con fuerza el disco de un objeto. El disco se desliza por la mesa de cristal hasta la portería del modelo | Tocar un disco: el objeto hace su gesto | En la portería, la luz pasa por los dos y se comparan |

En los cuatro niveles está el mismo **monitor de reflejos**. Arriba muestra la onda del modelo y abajo la del objeto:

| Grupo | Onda del objeto |
|---|---|
| pulido | línea recta con un destello que la recorre |
| frío | onda que baja y gotea |
| blando | onda suave que se hunde |
| crujiente | línea quebrada |
| áspero | crestas en diente de sierra |

Al acertar, las dos ondas se vuelven verdes y rectas, y el escenario lanza un **destello de prisma** con arcoíris y el sonido cristalino «¡Chime-glimmer!» (`chimeGlimmer`).

### 17.2 Reglas

- **4 niveles × 4 ítems**, 5 opciones siempre y una sola respuesta `pulido`.
- **Ítem 1 del nivel 1 = el original, fijo** (solo se barajan las posiciones):
  - El escáner analiza el **panel de vidrio**.
  - Opciones:

    | Objeto | Papel en el reto |
    |---|---|
    | piedra lisa de río | **correcta** (rígida y pulida) |
    | cubito de hielo | gemelo visual: liso, pero húmedo y se derrite |
    | copo de algodón | distractor blando |
    | hoja seca | distractor crujiente e irregular |
    | lija | distractor abrasivo |

  - Al presentar, Zeus dice: «El vidrio es totalmente plano, firme y deslumbrante. Encuentra el objeto que tiene una textura parecida a vidrio.»
  - Al acertar, el escáner lanza el destello de prisma con «¡Chime-glimmer!» y Zeus dice: «¡Muy bien! Vidrio y Piedra lisa tienen texturas semejantes.»
  - Con cualquier otra elección, Zoe dice: «Buscamos algo firme y pulido como el vidrio. ¡Inténtalo otra vez!» (`errorFijo`).
- **Demás ítems:**
  - Se sortean el modelo y la pareja del grupo `pulido`.
  - Los distractores son hasta 2 gemelos visuales y el resto de grupos distintos (`frio`, `blando`, `crujiente`, `aspero`).
  - No se repiten objetos ni el conjunto de opciones del ítem anterior, y la correcta no cae en la misma posición que en el anterior.
  - Cada ítem tiene un `respaldo`.
- **Voces en todos los niveles:** presenta y acierta **Zeus** («¡Muy bien! {Modelo} y {pareja} tienen texturas semejantes.»); el error lo dice **Zoe**.
- **Respuestas:**
  - **Acierto:** luz verde, destello de prisma con arcoíris y «¡Chime-glimmer!»; los dos objetos brillan juntos. La insignia es un prisma de cristal.
  - **Gemelo visual:** luz amarilla y Zoe dice «Se parece por fuera, pero no es firme y pulido/a. Buscamos algo firme y pulido como {el modelo}. ¡Inténtalo otra vez!» (el género sigue al objeto elegido).
  - **Otro error:** luz naranja; Zoe nombra la textura («Ese algodón es blando: se hunde.») y dice «Buscamos algo firme y pulido como {el modelo}. ¡Inténtalo otra vez!».
  - En el ítem original, cualquier error es solo la frase de Zoe del usuario.
  - El objeto vuelve a su sitio y sigue disponible. No hay vidas, puntos ni tiempo.
- **Personajes:** Zoe y Zeus en 3D entran solo en el ítem 1 de cada nivel. El globo de los ítems 2 a 4 va en un hueco propio de cada nivel.

### 17.3 Escenarios y fondo vivo (guía § 6)

| Nivel | Escenario | Qué se mueve y cómo reacciona |
|---|---|---|
| 1 | Laboratorio de óptica: pared azul noche, lentes y espejos colgados, cartel «ESPECTRO», repisa de prismas, telescopio, matraces | Arcoíris que barren la pared; el haz del prisma de la repisa sigue al dedo; burbujas en los matraces. El color del resultado tiñe el panel |
| 2 | Taller del vidriero: horno con fuego, cañas de soplar, repisas con botellas de colores, vitral en la ventana | El fuego crepita y se aviva cuando la grúa se mueve; las botellas destellan; una burbuja de vidrio se infla en la caña. Chispas al acertar |
| 3 | Galería de cristal: ventanal de vitral, columnas, cortinas de terciopelo, lámpara de araña, alfombra | Rayos de color del vitral que se mueven; la lámpara destella y sus prismas se mecen; el polvo flota en la luz y gira con el carrusel |
| 4 | Palacio de cristal de noche: aurora boreal, estrellas, torres de cristal al fondo, guirnaldas de luces | La aurora ondea; las estrellas titilan; las luces de la guirnalda corren más rápido al mover el mazo; caen destellos al acertar |

### 17.4 Objetos

| Grupo | Objetos (gemelos visuales entre corchetes) |
|---|---|
| `pulido` | panel de vidrio [cubito de hielo, gelatina], piedra lisa de río [piedra rugosa, nuez], bloque de vidrio [cubito de hielo, gelatina], canica [bola de nieve, pelota de espuma], espejo [paleta de hielo, gelatina], canto blanco [bola de nieve, malvavisco], piedra pulida [piedra pómez, nuez], taza y plato (solo como pareja) |
| `frio` | cubito de hielo, paleta de hielo, bola de nieve, muñeco de nieve |
| `blando` | copo de algodón, gelatina, malvavisco, pelota de espuma, pan |
| `crujiente` | hoja seca, ramita, nuez, papel periódico |
| `aspero` | lija, corteza, estropajo, piedra pómez, ladrillo, piedra rugosa |

- **Dibujos propios:** se copian de los hermanos el panel de vidrio, la piedra lisa, la piedra pulida, el bloque de vidrio y la gelatina (Pareja Pulida del Vidrio), el cubito de hielo, la paleta de hielo, la bola de nieve y el muñeco de nieve (Muelle), la hoja seca (Pareja Suave del Algodón) y el papel periódico (Seda). Lo demás sale del inventario común. Nuevos: la mascota **Prismita** (una gema de cristal con gafas, clave `mota`) y la insignia (un prisma con arcoíris).
- **Demo:** usa objetos de práctica que no salen en la partida. El modelo es la **cuchara**, la pareja es el **botón**, y la **esponja** y el **cepillo** son distractores. Primero prueba uno incorrecto.

### 17.5 Cierre y comprobación

- **Cierre:** escena breve sin resumen:
  - un cielo nocturno con aurora;
  - prismas que giran y lanzan arcoíris de lado a lado;
  - el monitor gigante con ondas verdes;
  - Prismita salta y caen destellos y confeti;
  - Zoe y Zeus celebran y Zeus dice «¡Excelente! Encontraste todas las texturas pulidas, como el vidrio.».

  Después vienen las cortinas compartidas.
- **Comprobación:** las de la guía § 10, que incluyen las capturas en reposo, con acierto y con error de cada escenario.

## 18. Ampliación: Identificación de la Textura Porosa y Flexible (esponja) — El Taller de las Burbujas (4 niveles, 5-6 años)

> **Estado (2026-12-05):** implementado y probado en el navegador. En los 4 niveles se probaron aciertos (luz verde, «¡Squeeze-bounce!» y voz de Zoe), errores con gemelo visual (luz amarilla, voz de Zeus) y otros errores (luz naranja); el nivel 1 se jugó completo hasta pasar al columpio. Las 4 demos prueban primero un objeto que no es y después aciertan. Se probaron la escena final y la consola, sin errores salvo los 404 de `/juegos/tts`. `node docs/reglas.test.js` → 16 000 retos sorteados sin errores. Se borraron `logica.js`, `sfx.js` e `img/`. Se hizo el `UPDATE` de `descripcion` e `imagen` (`textura-porosa.svg`) en la BD local y en la misma línea de `database/ambientes.sql`.

Vive en `public/catalogo_juegos/Multisensorial/RelacionaIguales/IdentificacionDeLaTexturaPorosaYFlexibleEsponja/`; la fila de `juegos` es `identificacion-de-la-textura-porosa-y-flexible-esponja`. Es el quinto y último de la serie «Identificación de la Textura…» de 5-6 años. Copia el motor del § 17 (Vidrio) con gestos nuevos y sigue `docs/juegos/guia-ampliar-juegos.md`, incluida la § 6.

**Foco pedagógico.** Abstraer la **porosidad flexible**: blando, lleno de huequitos y que recupera su forma al apretarlo. Los **gemelos visuales** tienen poros o el color de la esponja, pero son duros y no se aprietan: el bloque de madera, la piedra pómez, el ladrillo, el cemento, el coco o la canica.

### 18.1 Gestos

No repite ningún gesto de los hermanos (§ 10 a § 17).

| # | Nivel | Gesto que elige | Exploración | Qué muestra la textura |
|---|---|---|---|---|
| 1 | **El Escáner de Esponjas** (original) | **Reventar las 3 pompas** que flotan encima de un objeto de la bandeja. Si se revienta una de otro objeto, las del primero vuelven a crecer. El objeto sube en una pompa grande a la placa del escáner | Tocar el objeto: hace su gesto | La prensa del arco lo aprieta: lo poroso se hunde y rebota; lo duro no cede y tiembla |
| 2 | **El Cubo Columpio** | **Tocar en el momento justo** (o la barra espaciadora): el cubo que se columpia sobre la piscina baja y pesca el objeto que tiene debajo; si no hay ninguno, chapotea y sube vacío, sin error | — | El objeto vuela junto al modelo de la torre del salvavidas y la prensa lo aprieta |
| 3 | **La Ducha de Burbujas** | Los objetos caen de las regaderas uno a uno: **arrastrar la tina** (o ← →) y atrapar el que se parece. Lo que no se atrapa se va por el desagüe y vuelve a su regadera. La tina empieza apartada, para que no atrape nada sola | Tocar un objeto en su pompa | En la repisa del modelo, la prensa lo aprieta |
| 4 | **El Estanque de los Nenúfares** | **Tocar nenúfares seguidos**: cada uno en la fila siguiente y a lo sumo una columna al lado. Esponjín salta por ellos y, al llegar a la tercera fila, cruza al objeto de la orilla de enfrente. Tocar uno ya pisado recorta el camino; uno que no está delante solo se sacude | Tocar un objeto de la orilla | En el muelle del modelo, la prensa lo aprieta |

En los cuatro niveles está el mismo **monitor de rebotes**:

| Grupo | Onda |
|---|---|
| poroso | baja y rebota |
| rígido | escalones planos |
| áspero | crestas en diente de sierra |
| liso | línea recta con un destello |
| ligero | ondita leve que flota |

Al acertar, las dos ondas se vuelven verdes y los dos objetos se aprietan y rebotan juntos tres veces al ritmo de una pulsación azul, con «¡Squeeze-bounce!» (`squeezeBounce`).

### 18.2 Reglas

- **4 niveles × 4 ítems**, 5 opciones y una sola respuesta `poroso`.
- **Ítem 1 del nivel 1 = el original, fijo** (solo se barajan las posiciones): la **esponja de baño** como modelo; opciones bloque de espuma (**correcta**), bloque de madera (gemelo: poros visibles pero rígido), piedra pómez (gemelo: porosa pero dura), vidrio y pluma.
  - Zoe presenta: «Llegamos al último análisis. La esponja es blanda, llena de diminutos orificios y recupera su forma. Encuentra el objeto que tiene una textura parecida a esponja.»
  - Al acertar, Zoe: «¡Muy bien! Esponja y Espuma tienen texturas semejantes.»
  - Con cualquier error, Zeus: «La esponja se puede apretar y es blanda. observa nuevamente. ¡Inténtalo otra vez!» (`errorFijo`).
- **Demás ítems:** modelo y pareja sorteados del grupo `poroso`; hasta 2 gemelos visuales y el resto de grupos distintos; sin repetir objetos, conjunto ni posición del ítem anterior; cada ítem tiene `respaldo`.
- **Voces en todos los niveles:** presenta y acierta **Zoe**; el error lo dice **Zeus** («{El modelo} se puede apretar y es bland{a|o}. Observa nuevamente. ¡Inténtalo otra vez!»).
- **Respuestas:** acierto con luz verde e insignia (pompa con esponjita); gemelo visual con luz amarilla y «Se parece por fuera, pero es dur{a|o}: no se aprieta.»; otro error con luz naranja y la frase del grupo. El objeto vuelve a su sitio. No hay vidas, puntos ni tiempo.
- **Personajes:** Zoe y Zeus en 3D solo en el ítem 1 de cada nivel; el globo de los ítems 2 a 4 va en un hueco propio de cada nivel (`GLOBO_FUERA` de `script.js`).

### 18.3 Escenarios y fondo vivo (guía § 6)

| Nivel | Escenario | Qué se mueve y cómo reacciona |
|---|---|---|
| 1 | Laboratorio de burbujas: azulejos verde agua, cartel «POROS», repisa de jabones, máquina de burbujas, mesa del escáner | La máquina echa pompas que se dejan llevar hacia el dedo y revientan al tocarlas; la espuma crece en los frascos; un brillo recorre los azulejos |
| 2 | Parque acuático: toboganes, palmeras, pórtico del columpio, piscina, torre del salvavidas | El sol gira; las palmeras se mecen; olas en la piscina; el chorro de la fuente salta más alto al tocar; una gaviota cruza |
| 3 | Baño gigante: azulejos, cortina, tubo con cinco regaderas, repisa con jabón y patito | Chorritos de agua (más fuertes en la regadera que suelta); vapor que sube y se agita al mover la tina; el patito se mece |
| 4 | Estanque del jardín al atardecer: sauce, juncos, otra orilla de césped, muelle | Ondas en el agua y donde toca el dedo; dos libélulas siguen al dedo; un pez salta; luciérnagas; croar de ranas |

### 18.4 Objetos

| Grupo | Objetos (gemelos visuales entre corchetes) |
|---|---|
| `poroso` | esponja de baño [bloque de madera, piedra pómez], bloque de espuma [cemento, ladrillo], pelota de espuma [canica, coco], colchón de espuma [bloque de madera, ladrillo], esponja de mar [piedra pómez, coco], esponja de maquillaje [ladrillo, cemento], ponqué (solo como pareja) |
| `rigido` | bloque de madera, bloque de cemento, coco, nuez |
| `aspero` | piedra pómez, lija, ladrillo, corteza, piedra rugosa |
| `liso` | vidrio, canica, espejo, plato, taza, piedra lisa, canto blanco |
| `ligero` | pluma, hoja seca, papel periódico, pañuelo de seda |

- **Dibujos propios** en `graficos.js` (esponja, espuma, esponja de mar, esponja de maquillaje, bloque de madera, vidrio, piedra lisa, hoja seca, papel periódico); lo demás sale del inventario común. Nuevos: la mascota **Esponjín** (una esponja amarilla con gafas, clave `mota`) y la insignia.
- **Demo:** objetos de práctica que no salen en la partida: modelo **cojín**, pareja **almohada**, distractores **cuchara** y **ramita**. Primero prueba uno incorrecto.

### 18.5 Cierre y comprobación

- **Cierre:** escena breve sin resumen: fiesta de burbujas con pompas gigantes, el monitor gigante con ondas verdes que rebotan, Esponjín rebotando y apretándose, las insignias y lluvia de pompas y confeti; Zoe dice «¡Excelente! Encontraste todas las texturas porosas y flexibles, como la esponja.». Después vienen las cortinas compartidas.
- **Comprobación:** las de la guía § 10.

## 22. Ampliación: Descifrando la Pista del Oso de Peluche — El Radar del Detective Sensorial (4 niveles, 5-6 años, escena 3D)

> **Estado (2026-12-09):** implementado. Probado en el navegador a 1280×720: los 4 niveles montan sin errores de consola (solo los 404 de `/juegos/tts`); nivel 1 con gestos reales (lanzar el algodón → «¡Cerca!…» de Zeus; lanzar el oso → 3 luces verdes, abrazo a la pantalla y voz de Zoe); niveles 2-4 resueltos y con errores vía `EscenaRadar.probar`; demo del nivel 4 (Rastro sigue primero un camino que no es); escena final. `node docs/reglas.test.js` → 48 000 retos sin fallos. Globales `ReglasRadar`, `EscenaRadar`, `SonidosRadar`, `PjRadar`; pruebas con `?nivel=N`, `?sindemo=1`, `?final=1`. Se borraron `logica.js`, `sfx.js`, `img/` y `docs/requerimientos.md`. `UPDATE` de `descripcion` e `imagen` (`radar-detective.svg`) en la BD local y en `database/ambientes.sql`. **Falta probar** en tableta real (tacto y rendimiento WebGL), la perilla, la garra y las huellas con el dedo, las demos de los niveles 1-3 y una partida completa de 16 casos.

Vive en `public/catalogo_juegos/Multisensorial/DescubreElObjeto/DescifrandoLaPistaDelOsoDePeluche/` (fila `descifrando-la-pista-del-oso-de-peluche`). Cuarto de la serie «Descubre el objeto». Copia el cascarón three.js del Cofre de Cristal (`DescubreElObjetoEscondidoVidrio`: `escena3d.js`, `mundos3d.js`, `modelos3d.js`, `objetos3d.js`, kit low-poly de `public/assets/modelos`), pero **no hay cofre**: el centro es un **radar de detective** con 3 luces. El usuario pidió que «parezca juego real», que simule 3D, sea divertido y no se parezca a los cofres. Sigue `docs/juegos/guia-ampliar-juegos.md`.

**Foco pedagógico.** Descomponer una pista en 3 partes (textura + propiedad/origen + uso/función) y **verificar la pista completa** antes de responder.

### 22.1 Lo común a los 4 niveles

- **Radar de Pistas (3D por código):** consola con pantalla redonda verde (barrido, anillos, ecos), antena pequeña que gira y **3 domos-luz** con pictograma (mano, hoja, engranaje) y rótulo del valor dicho. Cada luz se enciende cuando se lee su trozo de la pista (`EscenaRadar.pista(k)`).
- **Opciones:** 4 objetos 3D (`objetos3d.js`) con nombre; tocar solo explora.
- **Voces:** presenta y acierta Zoe; errores Zeus. Zoe y Zeus en 3D solo en el ítem 1 de cada nivel.
- **Resultados:** acierto → 3 luces verdes, estrellas verdes, el objeto abraza la pantalla, tono triunfal, «¡Excelente! Descubriste {el oso de peluche}.»; casi → 2 verdes y 1 amarilla, «¡Cerca! {Es suave y esponjoso}, pero recuerda la {primera|segunda|última} pista: ¡{…}! Escucha u observa nuevamente. ¡Inténtalo otra vez!»; otro → naranja, estática y «bip-bup», «Este no parece ser {suave} y {esponjoso}, sigue buscando.» (o «…ser {áspero}, ni es una fruta…» si la parte 2 no es adjetivo). La escena se tiñe 2-3 s.
- **Mascota:** Rastro, perrito robot detective con sombrero y lupa.

### 22.2 Gestos (nuevos en la serie)

| # | Clave | Nivel | Gesto |
|---|---|---|---|
| 1 | `lanzar` | La Central del Detective (original) | Deslizar rápido hacia arriba sobre una tarjeta la lanza al radar |
| 2 | `perilla` | La Azotea de la Antena | Girar la perilla en círculo apunta la antena gigante; ESCANEAR atrae el objeto apuntado |
| 3 | `garra` | La Sala de Pruebas | Botones ◀ ▶ y BAJAR de una máquina de garra; bajar vacía no es error |
| 4 | `huellas` | El Parque de las Huellas | Seguir con el dedo un camino de huellas de color hasta el objeto (≥ 75 % de huellas) |

Demos con objetos de práctica (cojín; cuchara, cepillo, nuez), primero uno que no es, sin revelar.

### 22.3 Reglas

- 4 niveles × 4 ítems, 4 opciones: correcta + 1 «casi» (cumple 2 de 3) + 2 lejanos, en todos los ítems. Sorteo en `reglas.js` + `docs/reglas.test.js`.
- Ítem 1 del nivel 1 fijo: oso de peluche; copo de algodón (casi), piedra y lija, con los textos exactos del enunciado.
- Pista: «¡Atención, Detective! {Primera|Segunda|Tercera|Cuarta} pista: Es {p1}, {p2} y {p3}. ¿Qué objeto es?»

### 22.4 Escenarios

Central del Detective de noche (corcho con hilo rojo, archivadores, perchero, ventana con lluvia y ciudad, ventilador); Azotea de la antena (antena parabólica gigante, ciudad, luna, faros); Sala de pruebas (vitrina de garra con bombillos de feria, estanterías, lupas gigantes, tubo neumático); Parque de las huellas al atardecer (árboles, farolas, fuente, banca, luciérnagas). Capa viva y reacción al dedo y al resultado (guía § 6).

### 22.5 Objetos

21 escondidos en `config.json` → `catalogo` (oso, oveja, gorro, pantuflas, pluma, pollito, almohada, esponja, lija, ladrillo, piña, tortuga, sapo, brócoli, vidrio, taza, manzana, patito, canica, globo, huevo), cada uno con su lista de «casi» validada por la prueba.

### 22.6 Cierre

Cámara alrededor del radar con 3 luces verdes, surtidor de estrellas y confeti, Rastro baila. Zoe: «¡Excelente, Detective! Usaste las tres pistas para descubrir todos los objetos.» Después, cortinas compartidas.
