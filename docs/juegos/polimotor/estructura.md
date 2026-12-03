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

| # | Actividad | Gesto del niño | Qué decide el niño | Destino del objeto |
|---|---|---|---|---|
| 1 | ¡Deslizamiento en el Módulo Liso! | Arrastrar a una rampa | Qué objetos son lisos | Colector al pie de la rampa |
| 2 | El Guante Escáner de Zoe | Tocar, frotar y luego tocar un sello | Si cada objeto es liso o rugoso | Se queda en su sitio, marcado con un sello |
| 3 | El Parque del Tobogán y la Pared de Escalar | Arrastrar a un hueco de construcción | Qué pieza sirve para deslizar y cuál para agarrarse | Pasa a ser parte de una estructura |
| 4 | El Viaje de Lumi hasta la Estrella | Tocar el calzado para cada tramo | Con qué se cruza cada superficie | El tramo se enciende y Lumi avanza |

### 8.2 Personajes y escenario común

- **Zoe y Zeus** siempre en 3D (`personajes-3d.js` del motor de la Estación). Nunca GIF ni imagen. Presentan cada actividad, dan las voces y celebran el cierre desde un lado. Durante la partida las voces suenan sin el modelo, salvo en la presentación y el cierre de cada actividad (§ 4).
- **Lumi, la gota patinadora**: asistente nuevo dibujado en Phaser (gota de agua con brillo, ojos y patines). No es Zoe ni Zeus, así que puede ser 2D. Aparece en las actividades 3 y 4 y como mascota del Módulo Liso en las demás. No va al SQL.
- **Laboratorio de texturas**: las cuatro escenas comparten paleta (azul cristal para lo liso, naranja tierra para lo rugoso, fondo índigo profundo), el mismo suelo de baldosas de laboratorio y un letrero del Módulo Liso. Cada actividad cambia el decorado del fondo para que se sienta otro lugar.
- **Fondo reactivo** en todas: lo liso deja luz o estela que se queda; lo rugoso genera ondas de fricción, polvo o vibración breve. Ninguna reacción del fondo delata la respuesta antes del gesto del niño.

### 8.3 Actividad 1 — ¡Deslizamiento en el Módulo Liso!

**Foco:** plano y sin relieve frente a texturas rugosas o ásperas. **Mecánica:** arrastrar a la Rampa de Cristal y comprobar si el objeto se desliza.

**Escenario:** laboratorio con la Rampa de Cristal en diagonal (de arriba a la izquierda a abajo a la derecha) con rieles de luz, un colector brillante al pie con tantos zócalos como objetos lisos se sortearon, y una mesa de objetos abajo. Al fondo, ventanales con reflejos que se mueven despacio.

**Objetos por partida:** 4, sorteados del banco liso/rugoso (§ 8.7). Mezcla permitida: 3 lisos + 1 rugoso, o 2 lisos + 2 rugosos (sorteo 50/50). El niño debe llevar a la rampa todos los lisos que salieron, no necesariamente vidrio, piedra lisa y seda.

**Presentación:** los 4 objetos entran a la mesa uno por uno, rebotando. La rampa se enciende de abajo hacia arriba.

- Audio de Zoe: «¡Atención! Buscamos objetos sin poros ni bultos. Selecciona y lleva al grupo de objetos lisos todos los objetos lisos».

**Interacción:** tocar un objeto lo hace temblar con su sonido de textura (exploración libre, no cuenta). Arrastrarlo sobre la boca de la rampa y soltarlo es la jugada.

**Respuesta correcta (objeto liso):**
- El objeto baja la rampa a gran velocidad con reflejos brillantes que lo siguen.
- Sonido fluido «¡Fiiiiuuu-ding!».
- La rampa se ilumina entera un instante y el ventanal del fondo devuelve un destello.
- El objeto cae en su zócalo del colector, que queda encendido: clasificado.

**Respuesta incorrecta (objeto rugoso):**
- La rampa se frena: el objeto avanza un poco, se traba y vibra (resistencia).
- Sonido «¡Scratch!» y ondas de fricción naranjas desde el punto de freno.
- Zeus: «¡Ese objeto tiene grumos o hendiduras! No se desliza de forma lisa. ¡Inténtalo otra vez!».
- El objeto vuelve a su lugar de la mesa. No se pierde nada.

**Cierre automático:** cuando todos los lisos están en el colector, los zócalos se encienden en cadena, los objetos lisos dan una última pasada por la rampa juntos y salen chispas de cristal.
- Zoe: «¡Muy bien! Clasificaste los objetos lisos».
- Transición automática a la actividad 2 (barrido de luz de izquierda a derecha).

### 8.4 Actividad 2 — El Guante Escáner de Zoe

**Foco:** reconocer la superficie por exploración táctil simulada. **Mecánica:** frotar el objeto con el dedo y luego elegir el sello que describe lo que se sintió.

**Escenario:** mesa de exploración redonda bajo una lámpara de laboratorio. Atrás, una vitrina con dos repisas vacías: la de arriba con borde de cristal azul (lisos) y la de abajo con borde de piedra naranja (rugosos). En el centro, el atril de exploración, un cojín de luz donde el objeto se ve en grande. A la derecha, dos sellos grandes: **Sello Gota** (gota brillante, liso) y **Sello Piedrita** (piedra con bultos, rugoso).

**Objetos por partida:** 4, siempre 2 lisos + 2 rugosos. Al empezar se ven en gris y sin brillo (apariencia neutra): ni el reflejo ni el relieve se dibujan todavía.

**Presentación:** Zoe se pone un guante de luz que se convierte en el puntero.
- Audio de Zoe: «¡Mi guante escáner siente las superficies! Toca un objeto, frótalo con tu dedo y después elige su sello: gota si es liso, piedrita si es rugoso».

**Interacción:**
1. Tocar un objeto de la mesa: sube al atril, más grande.
2. Frotar con el dedo sobre él. El guante sigue al dedo y escanea:
   - **Liso:** el guante patina un poco por delante del dedo (inercia), deja una cinta de luz continua y suave y suena un «fiuuu» sostenido. Al frotar aparecen el color y los reflejos del objeto.
   - **Rugoso:** el guante da saltitos, la estela se corta en pulsos de luz, suena «trrr-tac» a golpes y aparecen sombras de relieve.
3. Cuando el dedo recorrió lo suficiente (unos 350 px, alrededor de un segundo) el objeto queda «escaneado»: termina de colorearse y los dos sellos laten.
4. Tocar un sello.

Las voces que describen la textura suenan **después** de elegir, para que el sello no sea un regalo.

**Respuesta correcta:** el sello cae sobre el objeto con un «¡pum!» y el objeto vuela a su repisa de la vitrina, que se enciende.
- Liso: brillo de cristal en la repisa. Zoe: «¡Qué superficie tan suave y lisa!».
- Rugoso: polvito naranja y la repisa vibra. Zeus: «¡Mira! Tiene pequeños relieves y asperezas».

**Respuesta incorrecta:** el sello rebota sin marcar, el objeto se queda en el atril y el guante parpadea invitando a frotar otra vez.
- Zoe: «¡Observa bien su superficie! ¿Es lisa o rugosa?».
- Puede frotar de nuevo o elegir el otro sello. Lo ya clasificado se queda.

**Cierre automático:** los 4 objetos se iluminan en la vitrina con su sello. La lámpara barre la vitrina de lado a lado.
- Zoe: «¡Excelente! ¡Descubriste las texturas con tu escáner mágico!».
- Transición a la actividad 3.

### 8.5 Actividad 3 — El Parque del Tobogán y la Pared de Escalar

**Foco:** diferenciar superficies lisas y rugosas por lo que sirven: lo liso para deslizar, lo rugoso para agarrarse. **Mecánica:** clasificación espacial construyendo dos estructuras de un parque.

**Escenario:** un parque mágico dentro del laboratorio, con césped de luz y faroles. A la izquierda, el **Tobogán de Zoe** (azul cristal) con 2 huecos de tramo sin terminar. A la derecha, la **Pared de Escalar de Zeus** (naranja tierra) con 2 huecos de agarre. Arriba, una plataforma entre las dos. Abajo, la mesa de trabajo con los 4 objetos. Lumi espera al pie de la pared.

**Objetos por partida:** 4, siempre 2 lisos + 2 rugosos (uno por hueco). Banco del pedido: vidrio, seda, piedra lisa, plástico liso (patito de hule, globo, taza) frente a esponja de fregar (estropajo), corteza, lija, piedra áspera, felpudo (en lugar de tela rugosa) y piña. El cartón queda fuera: en la Tolva Áspera cuenta como liso y aquí confundiría.

**Presentación:** las dos estructuras se arman a medias con un tintineo y sus huecos laten con la silueta neutra de una pieza.
- Audio de Zeus: «¡Construyamos el parque! Las piezas lisas van en el tobogán para deslizarse. Las rugosas van en la pared para agarrarse».

**Interacción:** arrastrar un objeto hacia un hueco.
- Al acercarlo (menos de unos 90 px) el hueco brilla y lo atrae un poco (imán suave); el objeto se estira hacia él.
- Al soltarlo dentro, se prueba la pieza.

**Respuesta correcta:**
- **Liso en el tobogán:** el objeto se funde en un tramo brillante del tobogán. Una canica de prueba baja por él con estela («¡Fiiiu!»). Partículas de cristal.
- **Rugoso en la pared:** el objeto se vuelve un agarre con relieve. Lumi sube, lo agarra firme y vuelve a bajar («¡Toc, firme!»). Polvito dorado.
- Zoe o Zeus felicitan (Zoe en el tobogán, Zeus en la pared).

**Respuesta incorrecta:**
- **Liso en la pared:** Lumi intenta agarrarse, resbala («¡Ziuuu!») y cae en un cojín de aire. El hueco se cierra suave y el objeto rebota a la mesa.
- **Rugoso en el tobogán:** la canica se traba («¡Trrr!»), el tramo vibra y el objeto rebota a la mesa.
- Animación de duda: el objeto se inclina y aparece un signo de pregunta de luz.
- Zoe: «¡Observa bien su superficie! ¿Es lisa o rugosa?».
- Un objeto rebotado vuelve a su lugar de la mesa, nunca desaparece.

**Cierre automático:** las dos estructuras se iluminan. Lumi trepa la pared usando los 2 agarres, cruza la plataforma y baja por el tobogán sobre los 2 tramos lisos con estela, hasta caer en una lluvia de chispas. Los faroles se encienden en cadena.
- Zeus: «¡Magnífico! ¡Organizaste todas las superficies correctamente!».
- Transición a la actividad 4.

### 8.6 Actividad 4 — El Viaje de Lumi hasta la Estrella

**Foco:** experimentar qué pasa al moverse sobre cada superficie y resolver un recorrido. **Mecánica:** antes de cada tramo, elegir el calzado de Lumi; Lumi avanza solo y la superficie responde.

**Escenario:** un camino que cruza el cielo nocturno del laboratorio, de izquierda a derecha, hasta una estrella grande apagada. El camino tiene 4 tramos. Cada tramo muestra la superficie dibujada como textura (hielo, seda, losa pulida, corteza, lija, empedrado…) y, sobre su inicio, el ícono del objeto de inventario que la representa. Abajo, dos botones grandes: **Patines** (para deslizar) y **Botas de agarre** (con tacos, para no resbalar).

**Tramos por partida:** 4, sorteados del banco de superficies (§ 8.7). Mezcla: 2 + 2 o 3 lisos + 1 rugoso, siempre con al menos uno de cada clase. El orden se baraja. No hay más de dos tramos seguidos de la misma clase.

**Presentación:** la cámara recorre el camino de Lumi a la estrella y vuelve.
- Audio de Zoe: «¡Lumi quiere llegar a la estrella! Mira el camino y elige: patines para lo liso, botas para lo rugoso».

**Interacción:** el tramo siguiente late. El niño toca Patines o Botas. Lumi se los pone y cruza el tramo sin que el niño tenga que guiarlo.

**Respuesta correcta:**
- **Patines en un tramo liso:** Lumi se desliza suave, deja una estela brillante que se queda en el cielo y las estrellas pequeñas del fondo parpadean a su paso. Partículas luminosas. Zoe: «¡Qué fácil se desliza por aquí!».
- **Botas en un tramo rugoso:** Lumi cruza con pasos firmes («toc, toc, toc»), sin resbalar, y a cada paso brota una florecita de luz en el borde. Zeus: «¡Con botas de agarre no se resbala!».
- La estrella se enciende un cuarto más.

**Respuesta incorrecta:**
- **Patines en un tramo rugoso:** Lumi intenta avanzar y se detiene suave, sonido de fricción («¡Crrr!»), el tramo vibra y sale polvo. Zeus: «¡Esta superficie tiene muchos relieves! Con patines no se puede».
- **Botas en un tramo liso:** Lumi da un resbalón cómico, gira y vuelve al inicio del tramo. Zoe: «¡Uy, es muy lisa! Con patines se desliza mejor».
- Lumi se queda al inicio del mismo tramo. Los tramos ya cruzados siguen encendidos.

**Cierre automático:** Lumi llega a la estrella, que se enciende entera. Explosión suave de partículas y luces; las estelas del camino se encienden a la vez.
- Zoe: «¡Lo lograste! ¡Encontraste el camino hasta la estrella!».
- Después, cierre global del juego: el confeti con texturas brillantes y el diploma «Ingeniero Junior de Discriminación Táctil» que ya están en `config.json` (`celebracion`, `premio`), con el mensaje «¡Excelente! Clasificaste los objetos según su textura.» y luego `#final`.

### 8.7 Objetos, superficies y sorteo

**Clases.** El juego es binario: `liso` o `rugoso`. Del inventario común se toma la cualidad del objeto. `liso` queda igual; `rugoso` y `aspero` cuentan como `rugoso`. Se excluyen `suave` y `esponjoso`, salvo las dos excepciones de abajo.

**Banco de objetos (actividades 1, 2 y 3):**

| Clase | Objetos | Origen |
|---|---|---|
| liso | vidrio, piedra lisa, seda, espejo, canica, plato, taza, cuchara, patito de hule, globo, botón, huevo | inventario (`cantoBlanco` = piedra lisa); `vidrio` con dibujo propio en `graficos.js`; `seda` con `clase: "liso"` en la ficha del juego (en el inventario es suave) |
| rugoso | corteza, lija, piedra rugosa, estropajo (esponja de fregar), piedra pómez, ladrillo, felpudo, piña, coco, nuez | inventario (`piedra`, `estropajo`, `piedraPomez`, …) |

Cada actividad puede acotar su banco (`banco`), pero nunca por debajo de 4 lisos y 4 rugosos. Quedan fuera cartón (liso en la Tolva) y rallador (filo).

**Banco de superficies (actividad 4):**

| Clase | Superficies | Ícono de inventario |
|---|---|---|
| liso | hielo de cristal, seda, losa de piedra pulida, madera barnizada, espejo, tobogán de plástico | vidrio, seda, cantoBlanco, (propio), espejo, globo |
| rugoso | corteza, lija, empedrado, arena áspera, grava, felpudo | corteza, lija, piedra, (propio), piedraPomez, felpudo |

Cada superficie es una textura de tramo dibujada en `graficos.js` (franja con reflejos o con relieve).

**Ficha de cada objeto o superficie** (datos en `config.json`, separados de la lógica):

```json
"vidrio": {
  "nombre": "Vidrio",
  "clase": "liso",
  "dibujo": "vidrio",
  "sonido": "ting",
  "friccion": 0
}
```

- `clase` decide el acierto. El nombre visible nunca decide nada (§ 4).
- `dibujo` apunta a `InventarioTexturas.dibujos()` o a un dibujo propio del juego (los propios mandan).
- `sonido` y `friccion` solo cambian la respuesta animada, no la regla.

**Sorteo (`reglas.js`, puro, probable en Node):**

1. Corre **al empezar cada actividad**, antes de su presentación. Nunca durante una interacción.
2. Elige una mezcla de `actividad.mezclas` (p. ej. `[[3,1],[2,2]]` = lisos, rugosos).
3. Toma lisos y rugosos sin reemplazo de `actividad.banco` y baraja posiciones. Sin repetidos dentro de la actividad.
4. Prefiere objetos que no salieron en la actividad anterior de la misma partida (si alcanza el banco).
5. Guarda la firma de la combinación (ids ordenados) en `sessionStorage`; si al volver a jugar sale la misma firma de la última vez, vuelve a sortear (hasta 5 intentos).
6. Valida: 4 elementos, ninguno repetido, todos con ficha y dibujo, al menos un liso (y al menos un rugoso donde la mecánica compara). En la actividad 4, no más de dos tramos seguidos de la misma clase.
7. Si el banco no alcanza o algo no valida, usa `actividad.respaldo` (4 ids fijos válidos) y avisa con `console.warn`. Nunca entrega una partida imposible.
8. El botón de reiniciar vuelve a sortear la actividad en curso.

Funciones (`ReglasLiso` en `reglas.js`): `sortear(reto, fichas, rng, { previos, firmaAnterior })`, `validarSorteo(ids, reto, fichas)`, `nuevoEstado(reto, ids, fichas)`, `evaluar(estado, id, destino)` (devuelve `acierto`, `rechazo`, `repetido` o `ajeno`, con `completo`), `progreso` y `pendientes`. `rng` se pasa como parámetro para poder probar con semilla. La firma de la última combinación se guarda en `sessionStorage` (`pednia-liso-<id>`).

### 8.8 Datos en `config.json`

Se mantiene el contrato del § 6 (`nombre`, `mostrarFeedBack`, `accesibilidad`, `audios`, `textos`, `niveles`). La mecánica añade:

```json
"objetos": { "…": "fichas del § 8.7" },
"superficies": { "…": "fichas de tramos de la actividad 4" },
"retos": [
  { "id": "rampa",  "mecanica": "rampa",  "nombre": "¡Deslizamiento en el Módulo Liso!",
    "mezclas": [[3,1],[2,2]], "banco": ["…"], "respaldo": ["vidrio","cantoBlanco","seda","corteza"],
    "presentacion": { "voz": "zoe", "texto": "…" }, "acierto": { "sonido": "fiuuding", "onomatopeya": "¡Fiiiiuuu-ding!" },
    "rechazo": { "sonido": "scratch", "onomatopeya": "¡Scratch!", "voz": "zeus", "texto": "…" },
    "completo": { "voz": "zoe", "texto": "¡Muy bien! Clasificaste los objetos lisos." } },
  { "id": "guante", "mecanica": "guante", "mezclas": [[2,2]], "frotarPx": 350, "…": "…" },
  { "id": "parque", "mecanica": "parque", "mezclas": [[2,2]], "imanPx": 90, "…": "…" },
  { "id": "viaje",  "mecanica": "viaje",  "mezclas": [[2,2],[3,1]], "maxSeguidos": 2, "…": "…" }
]
```

- La clave es `retos[]` con `mecanica`, igual que en el Módulo Suave y la Tolva Áspera, para reutilizar su `script.js`. Son actividades, no niveles: no tienen `edad` ni cambian con la edad.
- Todas las voces (presentación, acierto por clase, error por caso, cierre) van en el reto, no en el código.
- Los números de la mecánica (`frotarPx`, `imanPx`, `maxSeguidos`) van en el reto, nunca dentro de `accesibilidad`.
- `retos[0]` deja de tener `objetos` y `correctos` fijos: salen del sorteo.

### 8.9 Demo automática

Una sola demo al comienzo de cada actividad, si `accesibilidad.mostrarIntro`. Bloquea el input (`body.demo-lock`), no cuenta y se puede omitir con el botón común. La mano del tutorial muestra el gesto **sin revelar respuestas**: usa un objeto de demo ajeno a la partida (pluma o pompón, que no son lisos ni rugosos) o la jugada equivocada.

| Actividad | Qué muestra la demo |
|---|---|
| 1 | La mano arrastra la pluma a la rampa: baja despacio y se queda flotando. «¡Mira cómo se prueba!» |
| 2 | La mano toca el pompón, lo frota (estela de prueba gris) y señala los dos sellos sin tocarlos. |
| 3 | La mano acerca el pompón a un hueco: el hueco brilla y lo atrae; lo suelta y el pompón vuelve a la mesa. |
| 4 | La mano señala un tramo de prueba gris, luego los dos botones, sin elegir. |

Después, el botón único «¡Comenzar a jugar!» (§ 4). Apagar la demo no quita el botón.

### 8.10 Integración con el paquete existente

- **Rehacer en su sitio**, como sus hermanos: copiar el motor de la Tolva Áspera (`escena.js`, `graficos.js`, `reglas.js`, `sonidos.js`, `personajes-3d.js`, `script.js`) y adaptar. Cuando el motor nuevo cargue sin errores, borrar `logica.js`, `sfx.js` e `img/` (salvo el ícono de catálogo, que se mueve a la raíz).
- `escena.js` (Phaser 4, mundo 1280×720) gana cuatro montajes, uno por `mecanica`: `montarRampa`, `montarGuante`, `montarParque`, `montarViaje`. Comparten fondo de laboratorio, partículas, Lumi y el desmontaje entre actividades. Una sola instancia de juego para la partida (§ 5).
- `script.js` encadena las cuatro: sortear → presentación (Zoe/Zeus 3D) → demo → partida → cierre de la actividad → transición. Después de la cuarta, cierre global y `#final`.
- `sonidos.js` añade: `fiuuding`, `scratch`, `frote` (continuo, liso), `pulsoRugoso`, `sello`, `encajeTramo`, `agarre`, `resbalon`, `pasoFirme`, `friccion`, `estrella`. Todos Web Audio, sin archivos nuevos.
- Las animaciones que el flujo espera devuelven Promises con respaldo por tiempo; antes de leer un toque, `scale.updateBounds()`; el contenedor lleva `touch-action: none`. Agarre con `pointerupoutside` y liberación en `blur`/`visibilitychange`, como el arreglo de la Tolva.
- **Base de datos:** la fila `deslizamiento-en-el-modulo-liso` ya existe. Solo se actualiza su `descripcion` (y la imagen si cambia el ícono) en `database/ambientes.sql` y en la BD local. No se crea base ni se reimporta. Lumi no va al SQL.
- **Edad:** `niveles[0].edad` sigue en `5-6 años`, como la fila actual. Los gestos se diseñan al alcance de 3-4 años: objetivos grandes, imán en los huecos, sin tiempo límite, sin precisión fina.
- `?v=AAAAMMDDx` nuevo en cada script tocado.

### 8.11 Requisitos técnicos y visuales

- HTML, CSS y JavaScript vanilla con Phaser 4.2.1 y GSAP del cascarón. Sin React, Vue ni frameworks.
- Solo PC y tableta horizontal. La escena escala con `Scale.FIT` sobre 1280×720; botones y objetos de al menos 96 px en la tableta. Sin layout de teléfono vertical.
- Objetos con volumen: sombra proyectada, luz arriba a la izquierda, brillo especular en los lisos y sombreado de relieve en los rugosos.
- Cada actividad tiene entrada (los elementos aparecen con rebote) y salida (barrido de luz) animadas.
- Sin vidas, sin puntaje negativo, sin tiempo límite. El error dice qué pasó y deja reintentar el mismo objeto.
- Interfaz mínima: botones comunes (inicio, reiniciar, accesibilidad, volumen) sin cambiar sus íconos y, si `mostrarProgreso`, cuatro gemas de progreso (una por actividad).

### 8.12 Comprobación

| Actividad | Gesto | Elementos interactivos | Sorteo | Distinta de las otras porque… |
|---|---|---|---|---|
| 1 Rampa | arrastrar a un destino único | 4 objetos | 3+1 o 2+2 del banco de objetos | prueba física: el objeto baja o se frena |
| 2 Guante | tocar, frotar, elegir sello | 4 objetos | 2+2 del banco de objetos | explora sin mover el objeto y responde con un símbolo |
| 3 Parque | arrastrar a huecos de dos estructuras | 4 objetos | 2+2 del banco de objetos | clasifica por uso (deslizar o agarrar) y construye |
| 4 Viaje | tocar el calzado por tramo | 4 tramos | 2+2 o 3+1 del banco de superficies | el niño no mueve objetos: decide cómo cruzar y ve la consecuencia |

Prueba en Node: `node public/catalogo_juegos/Multisensorial/ClasificaPorTextura/DeslizamientoEnElModuloLiso/docs/reglas.test.js` corre `sortear` 1 000 veces por actividad y comprueba 4 elementos, sin repetidos, mezcla permitida, al menos uno de cada clase donde se compara, el tope de tramos seguidos de la actividad 4 y que cada partida se pueda completar.

**Estado (2026-12-03): implementado.** Pruebas en el navegador sin portada: `__liso.entrar(n)` (n = 0 a 3), `__liso.resolver()` resuelve la actividad en curso, `__liso.final()`. Servidor estático `juegos-liso` (puerto 8074) en `.claude/launch.json`.

## 9. Ampliación: ¡Prueba de Baches en el Módulo Rugoso! (4 actividades)

Este paquete tampoco cuelga de `Polimotor/`. Vive en `public/catalogo_juegos/Multisensorial/ClasificaPorTextura/PruebaDeBachesEnElModuloRugoso/` y su fila de `juegos` ya existe (`prueba-de-baches-en-el-modulo-rugoso`). Tiene las mismas tres diferencias de ambiente del § 8: no carga `Polimotor/comun/` para la mecánica, el fondo sonoro es `sounds/fondo_multisensorial.wav` y los objetos salen del inventario común `Multisensorial/SuaveOAspero/comun/inventario-texturas.js`.

**Qué hay hoy.** El paquete está en el motor anterior: `logica.js`, `sfx.js`, un `script.js` de unos 73 KB e `img/` con 14 SVG sueltos. Juega un solo reto fijo dentro de `niveles[0].retos`: 5 objetos siempre iguales (corteza, lija, piedra rugosa, vidrio, seda), 3 correctos fijos, edad `5-6 años`. No hay sorteo.

**Qué cambia.** La actividad original se conserva como la primera, con sus voces y su sonido «¡Clack-croc-ding!», pero sortea sus objetos. Se le suman tres actividades con mecánicas propias. Igual que en el § 8, no son niveles: el niño pasa por las cuatro en orden, cada una con su escenario, su gesto, su demo y su cierre. `niveles[]` sigue siendo solo el contrato de edad del § 6.

**Edad.** El pedido es para 3-4 años: `niveles[0].edad` pasa de `5-6 años` a `3-4 años`. La fila de `juegos` no guarda edad (§ 1), así que no hay que tocar la base por esto. Es la única diferencia de edad con sus hermanos de la Estación (Módulo Suave, Tolva Áspera, Módulo Liso), que siguen en 5-6.

### 9.1 Cuatro mecánicas distintas

La idea que une las cuatro: **lo rugoso tiene bultos, grietas y granitos. Atrapa la luz en sombras, vibra, frena y suena a golpes. Lo liso es uniforme. Refleja la luz entera, se desliza y suena limpio.** Cada actividad pide reconocer esa diferencia con un gesto que no se repite:

| # | Actividad | Gesto del niño | Cómo explora | Cómo decide | Qué pasa con el elemento |
|---|---|---|---|---|---|
| 1 | ¡Prueba de Baches en el Módulo Rugoso! | Arrastrar a un destino único | Al acercar el objeto, los sensores del módulo lo escanean | Solo lleva los rugosos; los lisos se quedan en la mesa | El rugoso encaja en una ranura del módulo |
| 2 | El Detector de Relieves y Grietas | Elegir un objeto, arrastrar la herramienta encima, tocar una insignia | La lupa escanea y la pantalla holográfica muestra la textura ampliada | Insignia Piedrita (rugoso) o Insignia Gota (liso) | Se queda en su pedestal, marcado con la insignia |
| 3 | La Montaña de las Texturas Irregulares | Tocar el tramo del sendero, mirar al explorador, tocar una señal | El explorador Pipo camina sobre el tramo y el terreno responde | Señal Escalón (rugoso) o Señal Brillo (liso) | El tramo se transforma (escalones o puente de cristal) y Pipo sube |
| 4 | El Taller de Reparación de Superficies Rugosas | Tocar la pieza para dar martillazos y luego tocar una palanca | Cada toque es un golpe del martillo explorador; la pieza vibra o suena «ting» | Palanca Piedrita (rugosa) o Palanca Gota (lisa) | La pieza se monta en la máquina y la repara |

Distintas también de las del Módulo Liso, para que el niño no juegue lo mismo con otro dibujo:

- **Detector ≠ Guante Escáner.** En el guante, el dedo frota el objeto. Aquí el niño mueve una herramienta sobre un objeto quieto y la textura se lee en otra pantalla, ampliada y con profundidad.
- **Montaña ≠ Viaje de Lumi.** En el viaje, el niño elige el calzado antes de cruzar y ve la consecuencia. Aquí el explorador prueba primero el tramo, el niño observa y después lo nombra con una señal que construye el sendero.
- **Taller.** Es la única actividad de golpes rítmicos (tres toques). El niño oye la textura (golpe sordo y vibración frente a «ting» limpio) además de verla.

### 9.2 Reglas comunes a las cuatro

- Exactamente **4 elementos interactivos** por actividad (objetos, tramos o piezas), sorteados al empezar la actividad (§ 9.9) y fijos hasta que termina.
- Sin repetidos dentro de una actividad. Mezcla siempre con al menos un rugoso y un liso.
- Instrucción inicial con la voz de Zoe o Zeus. Retroalimentación visual, sonora y animada en cada gesto.
- Sin vidas, sin puntaje negativo, sin tiempo límite. Un error dice qué pasó, devuelve el elemento a su sitio y deja reintentar. Lo ya resuelto se queda resuelto.
- Cierre automático de cada actividad al cumplir su objetivo, con transición animada a la siguiente.
- Las voces que **nombran** la textura («¡tiene muchos relieves!», «¡es lisa!») suenan **después** de que el niño elige en las actividades 2, 3 y 4, como en el § 8.4. La exploración muestra la evidencia (luz, sombras, vibración, sonido) pero no dice la respuesta. Así la decisión es del niño.
- Datos de los elementos en `config.json`; reglas en `reglas.js`; dibujo y animación en `escena.js` y `graficos.js` (§ 5).

### 9.3 Personajes y escenario común

- **Zoe y Zeus** siempre en 3D (`personajes-3d.js` del motor de la Estación). Nunca GIF ni imagen. Presentan cada actividad, dan las voces y celebran cada cierre desde un lado. Durante la partida las voces suenan sin el modelo (§ 4).
- **Pipo, el ratoncito explorador:** asistente nuevo dibujado en Phaser (casco con linterna, mochila, cola enroscada). No es Zoe ni Zeus, así que puede ser 2D, como Lumi en el § 8.2. Protagoniza la actividad 3 y asoma como mascota en las otras (mira desde una esquina y aplaude en los cierres). No va al SQL.
- **Bip y Bop, robots exploradores:** decorado de la actividad 2 (2D, Phaser). Ruedan por la estantería, se asoman cuando el detector encuentra algo y bailan en el cierre.
- **Paleta común:** naranja tierra y ocre para lo rugoso, azul cristal para lo liso, fondo de laboratorio cobre y verde petróleo (distinto del índigo del Módulo Liso). Letrero del Módulo Rugoso en las cuatro escenas.
- **Fondo reactivo** en todas: lo rugoso produce polvo, vibración corta y sombras que se marcan; lo liso deja reflejos y estelas que se quedan un momento. Ninguna reacción delata la respuesta antes del gesto del niño.
- **Progreso:** si `mostrarProgreso`, cuatro gemas (una por actividad) con forma de piedrita facetada que se enciende al cerrar cada actividad.

### 9.4 Actividad 1 — ¡Prueba de Baches en el Módulo Rugoso! (original, conservada)

**Foco:** reconocer superficies con relieves, bultos, grietas, irregularidades y granos ásperos frente a superficies lisas y uniformes. **Mecánica:** arrastrar cada objeto rugoso al Módulo Rugoso; el módulo lo escanea al acercarse.

**Escenario:** laboratorio mágico de texturas en tres capas.
- Fondo: estanterías con frascos de muestras (arena, piedritas, cortezas) que tintinean, un ventanal con nubes lentas y un tubo de vapor que suelta bocanadas cada pocos segundos.
- Centro: el **Módulo Rugoso**, máquina grande con volumen (cara frontal, lateral en perspectiva y sombra en el suelo). Tiene:
  - una **placa de inspección** con relieve de hexágonos, donde se apoya el objeto;
  - **tres sensores luminosos** en el arco superior, como ojos que se abren;
  - **engranajes visibles** a los lados (dos grandes y uno pequeño) que giran despacio en reposo;
  - **tubos transparentes** con burbujas que suben;
  - un **indicador de textura**: dial con aguja que va de una gota (liso) a una piedrita (rugoso);
  - una **boca de recepción** con compuerta y tantas **ranuras** como rugosos salieron en el sorteo;
  - una **línea de escaneo** que barre la placa cada 4 s mientras espera.
- Abajo: la mesa con los 4 objetos, cada uno sobre su sombra.

**Objetos por partida:** 4, sorteados del banco de la actividad (§ 9.8). Mezcla: 2 rugosos + 2 lisos o 3 rugosos + 1 liso. El niño lleva al módulo **todos los rugosos que salieron**, no una lista fija.

**Presentación:** el módulo se arma: los engranajes arrancan, los tubos se llenan y los sensores se encienden de abajo arriba. Los objetos entran a la mesa uno por uno, rebotando.
- Audio de Zeus: «¡Desafío final de precisión! Buscamos objetos con grietas y bordes desiguales. Selecciona y lleva al grupo de objetos rugosos todos los objetos rugosos».

**Interacción:**
- Tocar un objeto lo hace temblar con su sonido de textura. Es exploración libre y no cuenta.
- Arrastrarlo hacia el módulo. A menos de 120 px de la placa de inspección:
  - los tres sensores se encienden;
  - una luz recorre la superficie del objeto de arriba abajo;
  - el objeto gira lento (±15°) para mostrar su textura;
  - se dibujan sus relieves según la ficha: bultos y grietas con sombra si es rugoso, una superficie limpia con reflejo si es liso.
- Soltarlo sobre la placa es la jugada.

**Respuesta correcta (objeto rugoso):**
- El módulo escanea sus hendiduras en 3D: el objeto se divide en tres capas que se separan un instante (efecto de profundidad) y vuelven a unirse.
- Los relieves se iluminan brevemente en naranja.
- Se activan los engranajes internos (giro rápido) y la aguja del dial salta hacia la piedrita.
- El objeto encaja en su ranura con la compuerta.
- Sonido «¡Clack-croc-ding!».
- Partículas mecánicas (tuercas y resortes pequeños) y chispas mágicas.
- El escenario responde: los frascos del fondo tintinean y el tubo de vapor suelta una bocanada.
- Zeus: «¡Excelente! ¡Detecté muchos relieves y pequeñas irregularidades!».

**Respuesta incorrecta (objeto liso):**
- El sensor no detecta relieve: la placa se ilumina con una luz uniforme azul y la aguja no se mueve.
- El objeto rebota suavemente (aplastamiento y estiramiento) sin desaparecer. Sonido «boing» suave.
- Animación de rechazo amigable: los sensores parpadean como si negaran con la cabeza.
- Zoe: «¡Esa superficie es uniforme y plana! Observa nuevamente. ¡Inténtalo otra vez!».
- El objeto vuelve a su posición inicial en la mesa.

**Cierre automático** (todos los rugosos en sus ranuras):
- El módulo se activa por completo: los engranajes giran a la vez, las luces recorren la estructura de abajo arriba y los tubos burbujean.
- Celebración de partículas (piedritas de luz y chispas) y los objetos rugosos asoman en sus ranuras con un brillo.
- Pipo aplaude desde la esquina.
- Zeus: «¡Muy bien! ¡Clasificaste los objetos rugosos!».
- Transición automática a la actividad 2: la línea de escaneo del módulo barre toda la pantalla.

### 9.5 Actividad 2 — El Detector de Relieves y Grietas

**Foco:** reconocer irregularidades, hendiduras y relieves mediante exploración visual y táctil simulada. **Mecánica:** exploración con una herramienta. Nada se lleva a un recipiente.

**Escenario:** laboratorio de exploración con profundidad.
- Fondo: estantería con Bip y Bop rodando, y dos pantallas holográficas pequeñas que muestran rejillas vacías.
- Atrás, en el centro: la **máquina de materiales**, una cúpula con antena y luces que laten despacio.
- Arriba: la **pantalla holográfica grande** (marco cian con líneas de escaneo horizontales que suben en bucle).
- A los lados: dos **paneles de profundidad**, columnas de barras que reaccionan al escaneo.
- Delante: la **mesa de análisis** en perspectiva (borde frontal grueso, sombra) con 4 pedestales. Cada pedestal tiene su propio cono de luz.
- A la derecha: el **Detector de Relieves**, una lupa tecnológica grande con aro de LEDs y mango, en su base.

**Objetos por partida:** 4, siempre 2 rugosos + 2 lisos, en pedestales barajados. Se ven con su textura normal; el detector la amplía.

**Presentación:** los focos se encienden uno por uno sobre cada objeto. El detector se eleva de su base y gira.
- Audio de Zoe: «¡Vamos a investigar! Busca los objetos que tienen bultos, grietas o pequeños relieves. ¡Usa tu detector mágico!».

**Interacción:**
1. **Elegir:** tocar un objeto. Su foco se intensifica y el objeto sube un poco. Tocar otro cambia la elección.
2. **Escanear:** arrastrar el detector desde su base hasta el objeto elegido. A menos de 100 px se engancha encima (imán suave) y escanea solo durante unos 1,6 s: el aro de LEDs gira y una línea de luz baja por el objeto. Si se suelta lejos, el detector vuelve a su base sin efecto. Arrastrarlo sobre un objeto no elegido lo elige y lo escanea.
3. **Ver ampliado:** la pantalla holográfica muestra el objeto a ×3 dentro de un círculo:
   - **Rugoso:** los relieves se iluminan, aparecen sombras pequeñas en las grietas y la imagen se separa en tres capas (animación de profundidad). Los paneles laterales suben en zigzag. Sonido de descubrimiento «¡Bip-bup-tiii!». Bip y Bop se asoman.
   - **Liso:** la luz recorre la superficie de forma uniforme, pasa un reflejo diagonal suave y los paneles muestran una línea plana. Sonido «ting» claro.
4. **Marcar:** bajo la pantalla aparecen dos insignias grandes (al menos 120 px): **Insignia Piedrita** (piedra con bultos, naranja) para rugoso e **Insignia Gota** (gota brillante, azul) para liso. El niño toca una.

**Respuesta correcta:**
- La insignia vuela al pedestal y se pega con un «¡clic!». El objeto queda con un halo de su color.
- La máquina de materiales lanza un pulso y una de las pantallas pequeñas guarda la miniatura de la textura.
- Rugoso: Zeus: «¡Lo encontré! ¡Esta superficie tiene muchos relieves!».
- Liso: Zoe: «¡Mira qué superficie tan uniforme! No tiene bultos ni grietas».

**Respuesta incorrecta:**
- La insignia rebota y vuelve a su sitio; el objeto sigue elegido.
- La pantalla repite la vista ampliada para que la mire otra vez.
- Zoe: «¡Mira otra vez la pantalla! ¿Tiene bultos y grietas, o es uniforme?».
- Puede volver a escanear o tocar la otra insignia.

**Cierre automático** (los 4 marcados):
- El detector genera una gran onda luminosa circular que recorre el laboratorio.
- Las pantallas muestran juntas las 4 texturas descubiertas en mosaico (rugosas a la izquierda, lisas a la derecha).
- Bip y Bop bailan, Zoe celebra el resultado.
- Zoe: «¡Fantástico! ¡Descubriste todos los relieves y superficies lisas!».
- Transición a la actividad 3: la pantalla grande se abre como una ventana y deja ver la montaña.

### 9.6 Actividad 3 — La Montaña de las Texturas Irregulares

**Foco:** distinguir superficies rugosas y lisas por cómo se comportan al recorrerlas. **Mecánica:** recorrido. El niño activa cada tramo para que Pipo lo pruebe y después lo nombra. No arrastra objetos ni usa el detector.

**Escenario:** montaña mágica en capas de paralaje.
- Cielo con nubes animadas que pasan despacio.
- Montañas lejanas en azul claro.
- La montaña principal con un sendero curvo en zigzag, desde abajo a la izquierda hasta la cima a la derecha.
- Rocas de varios tamaños, pinos y árboles que se mecen.
- Dos cascadas pequeñas con partículas de agua.
- Un puente de madera colgante decorativo entre dos rocas.
- Cristales brillantes incrustados en la roca que titilan.
- En la cima, un cofre con una **estrella** apagada.
- Pipo espera al pie del sendero.

**Tramos por partida:** 4 segmentos del sendero, sorteados del banco de superficies (§ 9.8). Mezcla: 2 rugosos + 2 lisos, en orden barajado, sin más de dos seguidos de la misma clase. Cada tramo es una franja gruesa en perspectiva con su textura dibujada y una plaquita con el ícono del objeto que la representa. Los tramos se recorren de abajo arriba: solo el siguiente está activo y late.

**Presentación:** la cámara sube por el sendero hasta la estrella y vuelve a Pipo.
- Audio de Zeus: «¡Ayuda a nuestro explorador! Busca las superficies rugosas que tienen muchos relieves y pequeñas irregularidades».

**Interacción:**
1. **Explorar:** tocar el tramo que late. Pipo camina hasta él y lo prueba:
   - **Rugoso:** Pipo da pasitos cortos y se detiene un momento. La cámara se acerca al tramo (zoom de 1,4 en 0,6 s). Las grietas y los relieves se iluminan y el suelo vibra un poco con polvo. Sonido «crunch-crunch».
   - **Liso:** Pipo se desliza suave hasta la mitad del tramo con una estela luminosa. La superficie refleja la luz. Sonido «fiuuu».
   - Pipo vuelve al inicio del tramo y la cámara regresa.
2. **Nombrar:** junto al tramo aparecen dos señales del sendero: **Señal Escalón** (piedrita con bultos, naranja) para rugoso y **Señal Brillo** (gota, azul) para liso. El niño toca una. Puede tocar el tramo otra vez para que Pipo lo pruebe de nuevo.

**Respuesta correcta:**
- **Rugoso:** el tramo se convierte en escalones con agarres. Pipo sube con pasos firmes («toc, toc»). Los cristales cercanos se encienden. Zeus: «¡Esta superficie tiene muchos baches y relieves!».
- **Liso:** el tramo se convierte en un puente de cristal con barandas de luz. Pipo se desliza hacia arriba dejando estela. Zoe: «¡Qué superficie tan uniforme y suave!».
- La estrella de la cima se enciende un cuarto. La cascada más cercana lanza destellos.

**Respuesta incorrecta:**
- La señal cae y rebota suave. Pipo se rasca la cabeza y aparece un signo de pregunta de luz.
- El tramo vuelve a latir.
- Zoe: «¡Mira cómo camina Pipo! ¿Tiene baches o es uniforme?».
- Los tramos ya resueltos siguen transformados.

**Cierre automático** (los 4 tramos nombrados):
- Pipo llega a la cima, abre el cofre y la estrella sube y brilla entera.
- La montaña se ilumina de abajo arriba, las cascadas sueltan partículas de colores y las nubes se tiñen de dorado.
- Celebración: Pipo salta y los cristales titilan a la vez.
- Zeus: «¡Excelente! ¡Reconociste todas las superficies de la montaña!».
- Transición a la actividad 4: la estrella baja como un cometa y abre la puerta del taller.

### 9.7 Actividad 4 — El Taller de Reparación de Superficies Rugosas

**Foco:** identificar irregularidades y diferenciar superficies rugosas y lisas interviniendo en ellas. **Mecánica:** inspeccionar con un martillo explorador y reparar una máquina. No hay arrastre a recipientes.

**Escenario:** taller mecánico mágico.
- Pared del fondo con tablero de herramientas: martillos mágicos, rodillos, llaves de colores. Se balancean cuando el niño actúa.
- Tubos luminosos con líquido que sube y baja, engranajes en la pared y paneles de textura de muestra.
- En el centro, la **Rodadora**, máquina mágica apagada. Tiene **2 ruedas sin banda de agarre** (necesitan piezas rugosas para no resbalar) y **2 ventanas vacías** (necesitan piezas lisas para dejar pasar la luz).
- En primer plano, el **banco de trabajo** de madera (vetas, sombras) con la prensa de inspección en el centro y las 4 piezas a los lados.
- El **martillo explorador** flota junto a la prensa. A un lado, un vibrómetro con aguja.
- Dos palancas grandes en la Rodadora: **Palanca Piedrita** (naranja) y **Palanca Gota** (azul).
- Zoe y Zeus son los asistentes del taller en la presentación y el cierre.

**Piezas por partida:** 4, siempre 2 rugosas + 2 lisas (una por hueco de la Rodadora). Cada pieza es una placa atornillada con la textura de su objeto y un estado de inspección: sin revisar (tornillos grises), en revisión (tornillos que giran) y revisada (tornillos dorados).

**Presentación:** la Rodadora intenta arrancar, tose humo y se apaga. Los huecos de ruedas y ventanas laten.
- Audio de Zoe: «¡Bienvenido al taller! Vamos a revisar las superficies. Busca las que tienen bultos, grietas y relieves para comprobar cuáles son rugosas».

**Interacción:**
1. **Elegir:** tocar una pieza del banco. Sube a la prensa de inspección y queda sujeta.
2. **Inspeccionar:** tocar la pieza. Cada toque es un golpe del martillo explorador. Con tres golpes la inspección termina (un medidor de tres luces se llena).
   - **Rugosa:** los relieves saltan y vibran, los granitos rebotan, la aguja del vibrómetro oscila mucho y un engranaje del banco da un brinco. Sonido «toc-trrr» grave.
   - **Lisa:** el martillo resbala un poco, salen ondas de luz circulares, la superficie refleja la luz y la aguja se queda quieta. Sonido «ting» limpio.
3. **Decidir:** las dos palancas se iluminan. Tocar una la baja.

**Respuesta correcta:**
- **Rugosa:** la pieza viaja por un tubo hasta una rueda y se monta como banda de agarre. Tres bombillas indicadoras se encienden. Zeus: «¡Muy bien! ¡Esta pieza tiene relieves y pequeñas irregularidades!».
- **Lisa:** la pieza viaja a una ventana. La luz la atraviesa con un reflejo. Zoe: «¡Esta pieza es lisa! No necesita una revisión de relieves».
- Las herramientas del tablero se balancean y un tubo luminoso sube un nivel.

**Respuesta incorrecta:**
- La palanca vuelve arriba con un resorte («boing»). La pieza se queda en la prensa.
- El martillo late, invitando a golpear otra vez.
- Zoe: «¡Escucha el martillo otra vez! ¿Hace toc-trrr o ting?».

**Cierre automático** (4 piezas montadas):
- La Rodadora se activa: los engranajes giran, las ruedas agarran el suelo y la máquina da una vuelta por el taller sin resbalar.
- Los tubos se llenan, el taller se ilumina y hay una celebración con luces y partículas (tuercas doradas y chispas).
- Zoe y Zeus entran a celebrar.
- Zoe: «¡Lo lograste! ¡Nuestro taller ya reconoce todas las texturas!».
- Después, el cierre global del juego: el confeti de texturas y el diploma «Ingeniero Junior de Discriminación Táctil» que ya están en `config.json` (`celebracion`, `premio`), con el mensaje «¡Excelente! Clasificaste los objetos según su textura.» y luego `#final`.

### 9.8 Catálogos de objetos, superficies y piezas

**Clases.** El juego es binario: `rugoso` o `liso`. Del inventario común se toma la cualidad. `rugoso` y `aspero` cuentan como `rugoso`; `liso` queda igual. Se excluyen `suave` y `esponjoso`, con estas excepciones y aclaraciones:
- `seda` es `suave` en el inventario. Aquí lleva `clase: "liso"` en la ficha del juego, como en el § 8.7.
- La **esponja áspera** es el `estropajo` del inventario, con nombre visible «Esponja áspera». La `esponja` del inventario es `esponjoso` y no entra.
- El **cartón corrugado** es una ficha nueva (`cartonCorrugado`) con las ondas visibles en el canto. No es el `carton` liso de la Tolva, que no se usa aquí.
- **Madera sin pulir** (`maderaSinPulir`, astillas y vetas en relieve) y **madera pulida** (`maderaPulida`, barnizada con reflejo) son dibujos propios en `graficos.js`. `vidrio` reutiliza el dibujo propio del Módulo Liso.
- La pluma y el pompón quedan solo para la demo (§ 9.11).

**Actividad 1 — banco del Módulo Rugoso** (incluye toda la colección del pedido):

| Clase | Objetos | Origen |
|---|---|---|
| rugoso | corteza, lija, piedra rugosa, madera sin pulir, esponja áspera, cartón corrugado, cemento irregular | inventario (`corteza`, `lija`, `piedra`, `estropajo`, `cemento`) y propios (`maderaSinPulir`, `cartonCorrugado`) |
| liso | vidrio, seda, piedra lisa, espejo, canica, taza | `vidrio` propio; `seda` con clase propia; inventario (`cantoBlanco` = piedra lisa, `espejo`, `canica`, `taza`) |

Espejo, canica y taza se suman a los tres lisos del pedido para que la parte lisa del sorteo cambie de una partida a otra.

**Actividad 2 — banco del detector:**

| Clase | Objetos |
|---|---|
| rugoso | corteza, lija, piedra rugosa, cemento, ladrillo, piedra pómez, piña, nuez, coco, madera sin pulir, cartón corrugado |
| liso | vidrio, piedra lisa, espejo, canica, plato, huevo, taza, cuchara, globo, botón |

**Actividad 3 — banco de superficies de la montaña:**

| Clase | Superficies | Ícono |
|---|---|---|
| rugoso | corteza rugosa, piedra irregular, lija, cemento áspero, empedrado, grava | `corteza`, `piedra`, `lija`, `cemento`, `piedra`, `ladrillo` |
| liso | cristal liso, madera pulida, seda, piedra lisa, espejo, hielo | `vidrio`, `maderaPulida`, `seda`, `cantoBlanco`, `espejo`, `vidrio` |

Las texturas de tramo `cortezaTramo`, `lijaTramo`, `empedrado`, `grava`, `sedaTramo`, `losa`, `espejoTramo` y `hielo` se copian del Módulo Liso. Son nuevas `piedraIrregular`, `cementoTramo`, `cristalTramo` y `maderaPulidaTramo`.

**Actividad 4 — banco de piezas del taller** (placa atornillada con la textura del objeto):

| Clase | Piezas | Ícono |
|---|---|---|
| rugoso | placa de lija, bloque de cemento, ladrillo, placa de corteza, tapete de agarre, piedra pómez, tabla sin pulir | `lija`, `cemento`, `ladrillo`, `corteza`, `felpudo`, `piedraPomez`, `maderaSinPulir` |
| liso | ventana de vidrio, espejo, esfera de canica, disco de plato, botón, placa de piedra lisa | `vidrio`, `espejo`, `canica`, `plato`, `boton`, `cantoBlanco` |

Cada banco tiene al menos 4 rugosos y 4 lisos. Quedan fuera el rallador (filo) y todo lo `suave` o `esponjoso` salvo la seda.

**Ficha de cada elemento** (datos en `config.json`, separados de la lógica). Lleva nombre, clase, dibujo, comportamiento y sonido:

```json
"corteza": {
  "nombre": "Corteza de árbol",
  "clase": "rugoso",
  "dibujo": "corteza",
  "sonido": "croc",
  "comportamiento": { "relieve": 0.9, "grietas": 0.8, "brillo": 0.1, "friccion": 0.85 }
}
```

- `clase` decide el acierto. El nombre visible nunca decide nada (§ 4).
- `dibujo` apunta a `InventarioTexturas.dibujos()` o a un dibujo propio del juego (los propios mandan).
- `comportamiento` (0 a 1) solo dibuja la respuesta: altura de los relieves en el escaneo, cuántas grietas se iluminan, fuerza del reflejo, cuánto frena o vibra. `sonido` elige el efecto de textura. Ninguno de los dos cambia la regla.
- Para sumar un objeto nuevo basta su ficha y su id en el `banco` de la actividad. Las mecánicas no se tocan.

### 9.9 Sistema de aleatoriedad

Mismo sorteo del § 8.7, copiado de `ReglasLiso` a `ReglasRugoso` en `reglas.js` (puro, probable en Node). Las mezclas se escriben como allí, `[lisos, rugosos]`.

| Actividad | `mezclas` | Meta | Tope de seguidos |
|---|---|---|---|
| 1 Módulo | `[[2,2],[1,3]]` | los rugosos sorteados | — |
| 2 Detector | `[[2,2]]` | los 4 | — |
| 3 Montaña | `[[2,2]]` | los 4, en orden de sendero | 2 |
| 4 Taller | `[[2,2]]` | los 4 (2 ruedas + 2 ventanas) | — |

1. Corre **al empezar cada actividad**, antes de su presentación. Nunca durante una interacción. El resultado no cambia hasta el cierre.
2. Elige una mezcla de `actividad.mezclas` al azar.
3. Toma rugosos y lisos sin reemplazo de `actividad.banco` y baraja las posiciones. Sin repetidos.
4. Prefiere elementos que no salieron en la actividad anterior de la misma partida, si el banco alcanza. Así la combinación no es la misma en las cuatro.
5. Guarda la firma (ids ordenados) en `sessionStorage` (`pednia-rugoso-<id>`). Si al volver a jugar sale la misma firma que la última vez, vuelve a sortear (hasta 5 intentos).
6. Valida: 4 elementos, ninguno repetido, todos con ficha y dibujo, al menos un rugoso y un liso, la mezcla está permitida y, en la actividad 1, al menos un rugoso que llevar al módulo. En la actividad 3, no más de dos tramos seguidos de la misma clase. En la actividad 4, exactamente 2 y 2 para llenar los huecos.
7. Si el banco no alcanza o algo no valida, usa `actividad.respaldo` (4 ids fijos válidos) y avisa con `console.warn`. Nunca entrega una partida imposible.
8. El botón de reiniciar vuelve a sortear la actividad en curso.

Funciones: `sortear(reto, fichas, rng, { previos, firmaAnterior })`, `validarSorteo(ids, reto, fichas)`, `nuevoEstado(reto, ids, fichas)`, `evaluar(estado, id, eleccion)` (devuelve `acierto`, `rechazo`, `repetido` o `ajeno`, con `completo`), `progreso` y `pendientes`. En la actividad 1 la `meta` son los rugosos y `eleccion` es soltar en el módulo. En las otras tres la meta son los 4 y `eleccion` es `"rugoso"` o `"liso"` (insignia, señal o palanca). En la actividad 3 `evaluar` además exige que el tramo sea el siguiente del sendero. `rng` se pasa como parámetro para probar con semilla.

Ejemplos de partidas válidas: actividad 1 `cartonCorrugado, cemento, seda, canica` (2+2) o `corteza, lija, estropajo, espejo` (3+1); actividad 3 en el orden `lijaTramo, cristalTramo, empedrado, sedaTramo`.

### 9.10 Datos en `config.json`

Se mantiene el contrato del § 6 (`nombre`, `mostrarFeedBack`, `accesibilidad`, `audios`, `textos`, `niveles`). `niveles[0].edad` sigue en `"5-6 años"` (el catálogo lista el juego por esa edad; con 3-4 dejaba de salir en la lista de 5-6) y `niveles[0]` deja de traer `retos`, `grupos` y la lista fija de objetos. `materiales` y las rutas a `img/` se reemplazan por fichas. La mecánica añade:

```json
"objetos":     { "…": "fichas de las actividades 1 y 2 (§ 9.8)" },
"superficies": { "…": "fichas de tramos de la actividad 3" },
"piezas":      { "…": "fichas de piezas de la actividad 4" },
"retos": [
  { "id": "modulo",   "mecanica": "modulo",   "nombre": "¡Prueba de Baches en el Módulo Rugoso!",
    "mezclas": [[2,2],[1,3]], "imanPx": 120, "banco": ["…"], "respaldo": ["corteza","lija","vidrio","seda"],
    "presentacion": { "voz": "zeus", "texto": "¡Desafío final de precisión! …" },
    "acierto": { "sonido": "clackcrocding", "onomatopeya": "¡Clack-croc-ding!", "voz": "zeus", "texto": "¡Excelente! ¡Detecté muchos relieves y pequeñas irregularidades!" },
    "rechazo": { "sonido": "boing", "voz": "zoe", "texto": "¡Esa superficie es uniforme y plana! Observa nuevamente. ¡Inténtalo otra vez!" },
    "completo": { "voz": "zeus", "texto": "¡Muy bien! ¡Clasificaste los objetos rugosos!" } },
  { "id": "detector", "mecanica": "detector", "nombre": "El Detector de Relieves y Grietas",
    "mezclas": [[2,2]], "imanPx": 100, "escaneoMs": 1600, "respaldo": ["piedra","cemento","espejo","canica"], "…": "…" },
  { "id": "montana",  "mecanica": "montana",  "nombre": "La Montaña de las Texturas Irregulares",
    "mezclas": [[2,2]], "maxSeguidos": 2, "respaldo": ["lijaTramo","cristalTramo","empedrado","sedaTramo"], "…": "…" },
  { "id": "taller",   "mecanica": "taller",   "nombre": "El Taller de Reparación de Superficies Rugosas",
    "mezclas": [[2,2]], "golpes": 3, "respaldo": ["placaLija","bloqueCemento","ventanaVidrio","esferaCanica"], "…": "…" }
]
```

- La clave es `retos[]` con `mecanica`, igual que en el Módulo Liso, para reutilizar su `script.js`. Son actividades, no niveles: no tienen `edad`.
- Todas las voces van en el reto: presentación, acierto por clase (`acierto.rugoso`, `acierto.liso` en las actividades 2 a 4), error, cierre. Ninguna en el código.
- Los números de la mecánica (`imanPx`, `escaneoMs`, `maxSeguidos`, `golpes`) van en el reto, nunca dentro de `accesibilidad`.
- `textos.conversacion` de la intro 3D se actualiza para anunciar las cuatro actividades: el módulo, el detector, la montaña y el taller.

### 9.11 Demo automática

Una sola demo al comienzo de cada actividad, si `accesibilidad.mostrarIntro`. Bloquea el input (`body.demo-lock`), no cuenta y se puede omitir con el botón común. La mano del tutorial muestra el gesto **sin revelar respuestas**: usa un objeto ajeno a la partida (pluma o pompón, que no son rugosos ni lisos) o se queda antes de decidir.

| Actividad | Qué muestra la demo |
|---|---|
| 1 | La mano arrastra la pluma hacia el módulo: los sensores se encienden y la luz la recorre. La suelta y la pluma flota de vuelta a la mesa. «¡Mira cómo se prueba!» |
| 2 | La mano toca el pompón, arrastra el detector encima y la pantalla muestra el escaneo. Señala las dos insignias sin tocarlas. |
| 3 | La mano toca un tramo de prueba gris; Pipo camina sobre él. Señala las dos señales sin elegir. |
| 4 | La mano toca la pieza de prueba (pompón en una placa) tres veces con el martillo y señala las dos palancas sin bajarlas. |

Después, el botón único «¡Comenzar a jugar!» (§ 4). Apagar la demo no quita el botón.

### 9.12 Animación, sonido y reacción del escenario

| Actividad | Capas de fondo y movimiento en reposo | Reacción a un rugoso | Reacción a un liso | Cierre |
|---|---|---|---|---|
| 1 Módulo | estanterías con frascos, ventanal con nubes, vapor, engranajes lentos, burbujas | capas 3D, engranajes rápidos, aguja a la piedrita, tuercas y chispas, frascos que tintinean | luz uniforme, aguja quieta, rebote suave | módulo completo encendido, lluvia de piedritas de luz |
| 2 Detector | robots rodando, líneas de escaneo, cúpula que late, focos | relieves iluminados, sombras en grietas, paneles en zigzag, robots que se asoman | reflejo diagonal, paneles planos | onda luminosa, mosaico de texturas, robots bailando |
| 3 Montaña | nubes, árboles que se mecen, cascadas, cristales que titilan | zoom, vibración y polvo, escalones, cristales encendidos | estela luminosa, reflejo, puente de cristal | estrella entera, montaña iluminada, cascadas de color |
| 4 Taller | herramientas que se balancean, tubos que suben y bajan, engranajes de pared | vibración de relieves, vibrómetro, banda de agarre en la rueda, bombillas | ondas de luz, reflejo, ventana iluminada | la Rodadora arranca y da una vuelta, taller iluminado |

`sonidos.js` (Web Audio, sin archivos nuevos) añade: `clackcrocding`, `boing`, `sensor`, `descubrimiento` (bip-bup-tiii), `tingLiso`, `crunch`, `fiuuu`, `pasoFirme`, `martilloRugoso` (toc-trrr), `martilloLiso` (ting), `palanca`, `insignia`, `estrellaCuarto` y `motor`. Se reutilizan de los hermanos los de textura por objeto (`croc`, `rasc`, `ting`, `toc`).

Objetos con volumen en las cuatro: sombra proyectada, luz arriba a la izquierda, sombreado de relieve en los rugosos y brillo especular en los lisos. Cada actividad tiene entrada (elementos que aparecen con rebote) y salida (transición propia) animadas. Las animaciones de fondo son lentas y de bajo contraste; las fuertes solo aparecen como respuesta a un gesto o en el cierre.

### 9.13 Integración con el paquete existente

- **Rehacer en su sitio**, como sus hermanos: copiar el motor del Módulo Liso (`escena.js`, `graficos.js`, `reglas.js`, `sonidos.js`, `personajes-3d.js`, `script.js`, `style.css`) y adaptar. Es el único motor con cuatro actividades encadenadas, sorteo por mezclas y firma. Cuando el motor nuevo cargue sin errores, borrar `logica.js`, `sfx.js` e `img/`. El ícono de catálogo nuevo (`modulo-rugoso.svg`) va en la raíz del paquete.
- `escena.js` (Phaser 4, mundo 1280×720) tiene cuatro montajes, uno por `mecanica`: `montarModulo`, `montarDetector`, `montarMontana`, `montarTaller`. Comparten partículas, Pipo y el desmontaje entre actividades. Una sola instancia de juego para la partida (§ 5).
- `graficos.js` suma los dibujos propios (`maderaSinPulir`, `maderaPulida`, `cartonCorrugado`, Pipo, Bip y Bop, el Módulo Rugoso, la Rodadora) y las texturas de tramo nuevas. El resto sale del inventario común.
- `script.js` encadena las cuatro: sortear → presentación (Zoe o Zeus 3D) → demo → partida → cierre de la actividad → transición. Después de la cuarta, cierre global y `#final`.
- Las animaciones que el flujo espera devuelven Promises con respaldo por tiempo. Antes de leer un toque, `scale.updateBounds()`. El contenedor lleva `touch-action: none`. Agarre con `pointerupoutside` y liberación en `blur`/`visibilitychange`, como en la Tolva.
- **Base de datos:** la fila `prueba-de-baches-en-el-modulo-rugoso` ya existe. Solo se actualizan su `descripcion` y su imagen (el ícono nuevo) en `database/ambientes.sql` y en la BD local con un `UPDATE`. No se genera un SQL nuevo ni se reimporta la base. Pipo, Bip y Bop no van al SQL.
- `docs/requerimientos.md` del paquete describe el tema entero (las dos edades). No se crea otra documentación: este § 9 es la referencia de la ampliación.
- `?v=AAAAMMDDx` nuevo en cada script tocado.

### 9.14 Requisitos técnicos y visuales

- HTML, CSS y JavaScript vanilla con Phaser 4.2.1 y GSAP del cascarón. Sin React, Vue ni frameworks.
- Solo PC y tableta horizontal. La escena escala con `Scale.FIT` sobre 1280×720. Objetos, insignias, señales y palancas de al menos 96 px en la tableta (120 px para insignias y palancas). Sin layout de teléfono vertical.
- Gestos sencillos (pensados también para los más pequeños): objetivos grandes, imán en el módulo y en el detector, sin tiempo límite, sin precisión fina. En la actividad 3 Pipo camina solo. En la actividad 4 basta tocar.
- Ayuda automática (`ayudaAutomatica`): tras `juego.ayudaMs` sin actividad, el elemento siguiente o la herramienta late y la mano señala el gesto, sin indicar la respuesta.
- Interfaz mínima: botones comunes (inicio, reiniciar, accesibilidad, volumen) sin cambiar sus íconos y, si `mostrarProgreso`, las cuatro gemas del § 9.3.

### 9.15 Comprobación

| Actividad | Gesto | Elementos | Sorteo | Distinta de las otras porque… |
|---|---|---|---|---|
| 1 Módulo | arrastrar a un destino único | 4 objetos | 2+2 o 3+1 del banco del módulo | solo se mueven los rugosos; la máquina prueba el objeto al acercarse |
| 2 Detector | elegir, arrastrar la herramienta, tocar insignia | 4 objetos | 2+2 del banco del detector | el objeto no se mueve; la textura se lee ampliada en otra pantalla |
| 3 Montaña | tocar tramo, mirar, tocar señal | 4 tramos | 2+2 del banco de superficies, máx. 2 seguidos | el niño observa a un personaje recorrer la superficie y construye el sendero |
| 4 Taller | tocar tres veces (martillo) y tocar palanca | 4 piezas | 2+2 del banco de piezas | la textura se oye además de verse; cada pieza repara una parte de la máquina |

- Hay exactamente 4 actividades, la primera es la original con su voz, su sonido y su lógica de llevar los rugosos al módulo.
- Cada actividad muestra exactamente 4 elementos sorteados de un banco mayor, sin repetidos, con al menos un rugoso y un liso, y siempre se puede completar (respaldo fijo si el sorteo falla).
- Los gestos son distintos entre sí y distintos de los del Módulo Liso (§ 9.1).
- Ninguna escena es un fondo liso con cuatro objetos: cada una tiene sus capas, su decorado en movimiento y su reacción a lo rugoso y a lo liso (§ 9.12).

Prueba en Node: `node public/catalogo_juegos/Multisensorial/ClasificaPorTextura/PruebaDeBachesEnElModuloRugoso/docs/reglas.test.js` corre `sortear` 1 000 veces por actividad y comprueba: 4 elementos, sin repetidos, mezcla permitida, al menos uno de cada clase, al menos un rugoso en la actividad 1, el tope de tramos seguidos de la actividad 3, 2+2 en la actividad 4, firmas distintas entre sorteos seguidos y que cada partida se pueda completar con `evaluar`.

**Estado (2026-12-03): implementado.** Motor copiado del Módulo Liso (§ 8): `escena.js` (`EscenaRugoso`), `reglas.js` (`ReglasRugoso`, la montaña exige el orden de los tramos), `graficos.js` (`GraficosRugoso`: Pipo, robots, lupa, martillo, insignias), `sonidos.js`. Se borraron `logica.js`, `sfx.js`, `img/` y `docs/requerimientos.md`. Pruebas en el navegador sin portada: `__rugoso.entrar(n)` (n = 0 a 3), `__rugoso.resolver()` resuelve la actividad en curso, `__rugoso.final()`; reglas en Node con `node docs/reglas.test.js`. Servidor estático `juegos-rugoso` (puerto 8075) en `.claude/launch.json`. Fila de `juegos` actualizada solo con `UPDATE` (descripción, `modulo-rugoso.svg`, color).
