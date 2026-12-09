# ¡Deslizamiento en el Módulo Liso! (4 actividades)

> Ficha recuperada de `docs/juegos/polimotor/estructura.md` § 8 en el commit bebe4ca2 (2026-12-03); después se había borrado de ese archivo. La estructura común está en `docs/juegos/polimotor/estructura.md`.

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

