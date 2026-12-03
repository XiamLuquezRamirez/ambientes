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
