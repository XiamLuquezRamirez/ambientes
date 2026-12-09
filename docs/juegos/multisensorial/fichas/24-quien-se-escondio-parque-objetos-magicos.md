# ¿Quién se Escondió? — El Parque de los Objetos Mágicos (Memoria visual, 4 actividades × 4 desafíos, 3-4 años)

> **Estado (2026-12-09):** programado y probado en el navegador (las 4 actividades, error y acierto, demo, cambio automático de actividad y escena final). Interfaz propia pedida por el usuario: no reutiliza el parque del Picnic; cada rincón tiene su fondo completo (claro del gran árbol al atardecer, jardín de setos, villa del arcoíris, teatro del bosque de noche), árboles de piruleta rosados y turquesa, rama con cuatro esferas de cristal como barra de insignias e insignias de flor con gema. BD local y `ambientes.sql` al día.

Vive en el paquete que ya existe: `public/catalogo_juegos/Multisensorial/MemoriaVisual/QuienSeEscondio/` (fila `quien-se-escondio` de `juegos`, ambiente 9, Multisensorial; eje Percepción visual, tema Memoria visual). **Se rehace en su sitio** (estructura § 1): se conservan la carpeta y el slug y cambia el nombre visible a «¿Quién se Escondió? El Parque de los Objetos Mágicos». Al entregar, se avisa al usuario del nombre nuevo y de dónde aparece (Multisensorial → Memoria visual → 3-4 años).

El paquete actual (`retos.js`, `script.js`, `sfx.js`, `style.css` e `img/*.png`) es el motor viejo de cinco mecánicas sueltas. Su mecánica central (objetos que se ocultan y el niño dice cuál falta) se conserva como actividad 1. Como motor se copia el de su hermano más reciente, **El Picnic de los Recuerdos** (`ElIntrusoEnLaMochila`: Phaser 4, mundo 1600 × 900, `graficos.js`, `escena.js`, `sonidos.js`, `personajes-3d.js`, `reglas.js`), y se adapta (estructura § 6). Cuando el juego nuevo funcione, se borran `retos.js`, `sfx.js` y las imágenes de `img/` que queden sin uso.

## 1. Foco pedagógico

Memoria visual a corto plazo para 3-4 años, en cuatro caras distintas (una por actividad):

| Actividad | Cara de la memoria | Pregunta para el niño |
|---|---|---|
| 1. ¿Quién se Escondió? | Evocación de lo ausente y permanencia del objeto: el juguete sigue ahí, debajo de la hoja | ¿Quién está debajo de la hoja? |
| 2. ¡El Arbusto Misterioso! | Recuerdo de un objeto que **ya no está** (desapareció del todo) | ¿Cuál estaba aquí antes? |
| 3. ¡Las Casitas de los Juguetes! | Memoria espacial: dónde estaba cada uno | ¿Dónde vivía el pato? |
| 4. ¡La Danza de los Juguetes! | Memoria secuencial: en qué orden llegaron | ¿Quién llegó primero? |

Además: atención visual, reconocimiento de imágenes y retención durante intervalos breves. Sin lectura, sin tiempo que corra en contra, sin vidas ni puntos.

## 2. Ajustes al enunciado

El enunciado se respeta en todo lo que no choca con las reglas que el usuario ya fijó para todos los juegos. Estos son los cambios:

| Enunciado | En este juego | Regla |
|---|---|---|
| Botón «Continuar» en la zona inferior | No hay. Al ganar la insignia se celebra y el juego pasa solo a la actividad siguiente | estructura § 5 y § 21.6 |
| Desafíos de ejemplo fijos (Pato, Dino y Tambor; se oculta el Dino…) | Todos los desafíos se sortean en cada partida. Los ejemplos quedan como `respaldo` en `config.json` | § 8 y § 21.3 |
| Zoe y Zeus presentes en todos los desafíos | Entran con el letrero y la demo, presentan el desafío 1 y salen caminando. En los desafíos 2 a 4 la voz va en el globo. Vuelven en la escena final | § 9 y § 21.4 |
| Actividad 2: elegir el objeto ausente entre 3 tarjetas | El niño **sacude** el arbusto donde se esconde el objeto que falta (tocar una tarjeta ya lo hace la actividad 1 y la actividad 2 del Picnic) | § 7 (mecánica distinta) |
| Actividad 3: tocar juguete y casita, o arrastrar | El juguete se **lleva por el caminito de piedras** hasta la puerta (arrastre guiado por el camino). Se conserva «tocar el juguete y luego la casita» como alternativa | § 7: el Picnic ya usa arrastre libre a círculos |
| Actividad 4: llevar cada juguete a su espacio | El niño **traza una cinta de luz** que une los juguetes en el orden en que llegaron; cada juguete que la cinta toca salta solo al siguiente espacio libre. Tocarlos uno por uno queda como alternativa accesible | § 7: el Picnic ya usa arrastre a ranuras y los otros 5 hermanos ya usan tocar en orden (Simón) |
| Demo con la mecánica real | La demo usa objetos de práctica, se equivoca una vez y nunca muestra la respuesta de la partida | § 10 y § 21.9 |

**Gestos que ya usa el hermano «El Picnic de los Recuerdos»** (por eso no se repiten aquí en las actividades 2 a 4): tocar un objeto de una fila (intruso), tocar una tarjeta (quién falta, con servilleta), arrastrar o tocar-tocar a un círculo (lugares), arrastrar o tocar-tocar a una ranura (orden). Los otros cinco juegos de `MemoriaVisual/` (`ElCaminitoDeLasEstrellas`, `ElIntrusoEnLaVitrinaDelMuseo`, `ElMisterioDelTesoroDesaparecido`, `ElToqueMagicoQueCambio`, `LasPosicionesCambiadasTrampaEspacial`) comparten el motor viejo y solo usan **tocar**: tocar una opción o un objeto del tablero, y tocar baldosas en el orden en que se encendieron (mecánica `secuencia`, tipo Simón). Ninguno sacude ni arrastra por un camino (revisado el 2026-12-09).

Gestos de este juego, todos distintos entre sí: **tocar tarjeta** (1), **sacudir** (2), **llevar por un camino** (3), **trazar una cinta** (4).

## 3. Piezas que se reutilizan

| Pieza | De dónde sale | Qué se le agrega |
|---|---|---|
| Cascarón, intro 3D, edad, botones comunes, final con cortinas | Como en todos los juegos (estructura § 3 a § 5) | Nada |
| Motor | `ElIntrusoEnLaMochila` (copiado y renombrado: `EscenaParque`, `GraficosParque`, `SonidosParque`, `PjParque`, `ReglasParque`) | Escenarios y métodos de las 4 actividades |
| Dibujos de objetos | `graficos.js` del Picnic: `manzana`, `pelota`, `carro`, `oso`, `pato`, `tambor`, `muneca`, `flor`, `cometa`, `gorra`, `cuchara`, `zapato`… | Los objetos nuevos del § 4 |
| Personajes | `personajes-3d.js` (Zoe y Zeus en 3D, clips del GLB, caminar de verdad) | Gestos por código si el GLB no los trae: `sorpresa`, `aplaude`, `baila`, `dirige` |
| Sonidos | `sonidos.js` del Picnic (Web Audio, sin archivos) | `cuac`, `rugido`, `tamborazo`, `viento`, `hojarasca`, `sacudir`, `tocToc`, `puerta`, `notas` (escala de 5 notas para la danza) |
| Voces | `texto_voz.js` con plantillas `{obj}`, `{Obj}`, `{casa}` | Nada |
| Volumen y omitir demo | `Polimotor/comun/volumen.js` y `omitir-demo.js` | Nada |

Zoe y Zeus siempre en 3D, nunca GIF ni imagen (el `config.json` viejo apunta a `zoe_normal.gif`: se quita). Phaser 4, JavaScript vanilla, sin frameworks. Solo PC y tableta horizontal.

## 4. Catálogo de objetos

En `config.json` → `juego.catalogo`, con `nombre`, artículo (`art`), `color` dominante, `forma`, `grupo` (`juguete`, `animal`, `fruta`, `instrumento`, `vehiculo`) y `sonido`. Se dibujan en `graficos.js` con volumen (degradado, contorno grueso, brillo y sombra de contacto) a unos 150 px del mundo y nunca por debajo de 110 px en pantalla de tableta.

| id | Nombre | Forma y color | Sonido | Dibujo |
|---|---|---|---|---|
| `pato` | el pato de goma | figura amarilla, pico naranja | «cuac» | existe en el Picnic |
| `dinosaurio` | el dinosaurio | figura verde, crestas naranjas, sonrisa | rugido suave | nuevo |
| `tambor` | el tambor | cilindro rojo con aros blancos y baquetas | «pum-pum» | existe en el Picnic |
| `pelota` | la pelota | redonda a gajos azul y amarilla | bote | existe |
| `carro` | el carro | alargado rojo, ruedas negras | «brum» | existe |
| `oso` | el oso | figura café, moño rojo | «mmm» | existe |
| `conejo` | el conejo | figura blanca, orejas largas rosadas | saltito | nuevo |
| `guitarra` | la guitarra | cuerpo de ocho naranja, mástil café | rasgueo | nuevo |
| `tren` | el tren | locomotora azul con chimenea y humo | «chu-chu» | nuevo |
| `avion` | el avión | alas anchas, blanco con franja roja | zumbido | nuevo |
| `tortuga` | la tortuga | caparazón verde oscuro con hexágonos | «plop» lento | nuevo |
| `muneca` | la muñeca | figura con vestido rosado y trenzas | risita | existe |
| `manzana` | la manzana | redonda roja con hoja | mordisco | existe |
| `flor` | la flor | radial morada | campanita | existe |

**Objetos de práctica** (solo en las demos, nunca en la partida): `cometa`, `gorra`, `cuchara`, `zapato` (ya dibujados en el Picnic).

**Pares que nunca salen juntos** (se parecen demasiado a esta edad): `pato`–`conejo` (dos figuras pequeñas de un color claro) y `carro`–`tren` (dos vehículos con ruedas). La lista va en `PARECIDOS` de `reglas.js`. `manzana`–`pelota` sí pueden salir juntas: la pelota es azul y amarilla, y el ejemplo del enunciado las pone juntas.

## 5. Pantalla y lo común a las 4 actividades

**Zona superior.** Una guirnalda de ramas cruza la parte de arriba con **4 huecos de insignia**, cada uno con la silueta de la suya: hoja dorada (actividad 1), flor del arbusto (2), casita (3) y nota musical (4). Debajo, 4 puntitos por actividad marcan los desafíos. Al ganar una insignia: vuela desde la escena hasta su hueco, gira, encaja con brillo y una lluvia corta de partículas; la guirnalda se mece. No tapa la escena ni los botones comunes.

**Guía.** Zoe y Zeus en 3D dentro de la escena (no hay retrato aparte). Presentan el desafío 1 de cada actividad y salen; en los demás desafíos la voz va en el globo, ubicado donde no tape el equipo.

**Zona central: el parque.** Un solo parque que cambia de rincón en cada actividad (barrido de cámara de 1 s entre actividades), siempre en las tres capas de estructura § 11:

1. **Fondo pintado** (Canvas 2D, una vez por actividad): cielo con degradado, colinas lejanas, árboles volumétricos con copa en tres tonos y tronco con textura, césped con manchas de dos verdes y sombras de contacto. Utilería del picnic a los lados: mantel, cesta, banderines, cometa enredada en una rama. Cada rincón suma la suya (§ 6 a § 9).
2. **Capa viva** (`Graphics` entre el fondo y el equipo): nubes que pasan, mariposas, hojas que caen girando, rayos de luz entre las ramas que respiran, flores que se mecen, motas mágicas doradas. Lento y tranquilo.
3. **Reacción al niño:** el dedo deja una estela de motas; las mariposas se apartan del dedo; con cada resultado el ambiente toma color 2 a 3 s (verde dorado en el acierto, naranja suave en el error); en los cierres de actividad todo se acelera (nubes rápidas, flores que se abren, hojas en remolino).

Las decoraciones se sortean: cada partida elige 3 de 6 piezas de utilería por rincón y su lado (izquierda o derecha), sin tocar las zonas del equipo.

**Zona inferior** (abajo a la izquierda, en `.zona-ayuda`, mismos botones redondos que el Picnic):

| Botón | Ícono | Qué hace |
|---|---|---|
| Repetir instrucción | oreja | Repite la voz del desafío actual |
| Escuchar los nombres | burbuja de voz violeta | Nombra los objetos visibles o las opciones (se ve apagado cuando nombrarlos daría la respuesta, por ejemplo con la hoja ya puesta en la actividad 1) |
| Ayuda visual | bombilla | La pista propia de cada actividad (§ 6 a § 9) |

Los botones comunes de reiniciar, salir, accesibilidad y volumen no se tocan (estructura § 14). No hay botón de continuar.

**Lo común en todas las actividades:**

- **Acierto:** animación del objeto, sonido alegre, partículas, brillo del ambiente, puntito de desafío y voz positiva. En el desafío 1 celebran Zoe y Zeus en 3D; en los demás, la escena celebra sola. Total ≤ 3 s.
- **Error:** animación suave, sonido neutro, voz amable con pista. Nada se pierde y nada se reinicia. Reintento libre.
- **Ayuda automática:** después de 2 errores en el mismo desafío, o de `juego.ayudaMs` (12 000 ms) sin tocar nada, la bombilla late y se muestra su pista una vez.
- **Apoyo adaptativo:** si en un desafío hubo 2 errores o más, el desafío siguiente **no sube la dificultad** (repite la forma del actual con objetos nuevos) y su observación dura un 30 % más (`juego.apoyo.extraObservacion = 1.3`). Nunca se combinan dos subidas de dificultad en el mismo desafío.
- **Tiempos de observación:** nunca menos de `juego.observacionMs` (7000 ms) y nunca antes de que terminen las voces de esa fase más 1 s (`max(observacionMs, finVoces + 1000)`).
- **Voces:** de `config.json`, con plantillas; nunca se superponen y nunca dicen la respuesta antes del gesto.

## 6. Actividad 1 — ¿Quién se Escondió? (la hoja gigante)

**Mecánica original del usuario, que se conserva tal cual:** tres juguetes alineados, se observan, una hoja gigante cubre por completo a uno y el niño toca la tarjeta del que quedó escondido. No es un intruso: siempre es uno de los que estaban.

**Escenario: bajo el gran árbol.** El árbol ocupa el fondo izquierdo y su copa cruza la parte de arriba: tronco ancho con corteza en relieve, raíces que salen del pasto, copa frondosa en tres tonos con hojas que se mecen, sombra de la copa sobre el césped, hongos rojos con puntos y flores al pie. Dos pájaros en las ramas mueven la cabeza y a veces cambian de rama. Al fondo, una banca de madera con una cesta de juguetes. Los tres juguetes descansan sobre el pasto, en una fila con sombra propia. Reacción propia: al acertar el árbol sacude las ramas y suelta una lluvia de hojitas.

**Fases:**

1. **Observación (≥ 7 s, ajustada al audio).** Los juguetes entran con un saltito y cada uno hace su animación, sin tapar su forma: el pato mueve la cabeza («cuac»), el dinosaurio abre la boca y ruge suave, el tambor se sacude y suena «pum-pum» (cada juguete del catálogo tiene la suya). Zeus: «¡Mira a nuestros amigos juguetes! ¡Míralos muy bien!». Después Zoe los nombra despacio («El pato… el dinosaurio… el tambor») y cada uno recibe un brillo al nombrarlo.
2. **Ocultamiento (unos 2,5 s).** Una hoja gigante se suelta de la copa: cae girando despacio, se mece de lado a lado como si la llevara el viento (suena `viento`) y se posa sobre uno de los juguetes. La hoja tiene volumen (degradado), nervaduras, borde dentado y sombra en el pasto, y es **más grande que el juguete en todas las direcciones** (margen mínimo de 30 px del mundo): no asoma ni una punta del escondido. Los otros dos quedan a la vista. La hoja se queda quieta, respirando apenas.
3. **Desafío.** Abajo sube una barra de madera con las tarjetas (marco redondeado, objeto grande, sin texto), quietas en su lugar. Zoe: «¡Uy! Una hoja tapó a un amigo. ¿Quién se escondió debajo de la hoja?». El niño toca una tarjeta; la tarjeta responde al toque con un saltito.

**Acierto:** una ráfaga de viento levanta la hoja, que sale volando girando fuera de la pantalla, con hojitas alrededor; el juguete aparece celebrando (pirueta y su sonido: el dinosaurio ruge amistoso); el árbol mueve las ramas y suelta hojitas; partículas de luz; Zoe y Zeus celebran (desafío 1). Voz: «¡Lo encontraste! ¡Era {el dinosaurio}!».

**Error:** la tarjeta tocada se agita suave, la hoja se sacude un poco sin destapar nada, el juguete sigue oculto. Zoe: «¡Ese no es! Recuerda quién estaba jugando ahí.». Reintento libre.

**Ayuda visual:** la hoja se vuelve translúcida 1,5 s y deja ver una **silueta gris** del juguete escondido (forma, sin color), y vuelve a cerrarse. Los nombres (burbuja violeta) están apagados mientras la hoja cubre, porque nombrar los tres daría la respuesta.

**Desafíos** (los juguetes, el escondido, su posición, la forma de la hoja y los distractores se sortean siempre):

| Desafío | Juguetes | Tarjetas | Lo que sube | Respaldo (enunciado) |
|---|---|---|---|---|
| 1 | 3 en fila recta | 3: el escondido + 2 que no estaban | — | pato, dinosaurio, tambor; se oculta el dinosaurio; tarjetas dinosaurio, carro, oso |
| 2 | 3 nuevos, fila en arco suave | 3: el escondido + 2 que no estaban | El escondido no está en la misma posición que en el desafío 1 | pelota, carro, oso; se oculta la pelota |
| 3 | 3 | 3: el escondido + **1 que sigue visible** + 1 que no estaba | Hay que distinguir al que está tapado del que se ve | conejo, guitarra, tren; se oculta el conejo |
| 4 | 3 | **4**: el escondido + 1 visible + 2 que no estaban | Una opción más | avión, tortuga, muñeca; se oculta la tortuga |

Hojas: verde (1), verde amarilla (2), naranja de otoño (3) y roja (4), con forma de roble, arce o alargada al azar; siempre cubren del todo.

## 7. Actividad 2 — ¡El Arbusto Misterioso! (lo que desapareció)

Aquí no hay nada tapado: el objeto **se va del todo** y el niño lo trae de vuelta sacudiendo el arbusto donde se escondió.

**Escenario: el rincón de los arbustos mágicos.** Un sendero de tierra serpentea hacia el fondo; a los lados, arbustos redondos con hojas que se mecen y flores que se abren y se cierran despacio. En el centro, una manta de colores (rombos) sobre el pasto con los objetos. Zoe con una lupa grande al lado de la manta; Zeus asomado detrás de un arbusto, con cara de sorpresa. Una cesta de juguetes al borde del sendero. Reacción propia: los arbustos se inclinan hacia el dedo cuando pasa cerca.

**Fases:**

1. **Observación (≥ 7 s).** Los objetos aparecen sobre la manta con un saltito y suenan. Zoe: «¡Mira todos los objetos que tenemos aquí!». Zoe pasa la lupa sobre cada uno y lo nombra; el objeto se agranda un momento.
2. **Desaparición (unos 2 s).** El arbusto grande del fondo se sacude (`sacudir`) y lanza una nube de polvo brillante que cubre la manta entera 1,2 s. Mientras la nube tapa, un objeto se va. La nube se desvanece despacio y quedan los demás, en su sitio; donde estaba el que se fue quedan solo unas motas que se apagan. Ningún contorno ni sombra delata cuál era.
3. **Desafío.** Delante de la manta brotan **3 arbustos pequeños**, y de cada uno asoma la mitad de arriba de un objeto (bien reconocible): el que se fue y 2 que **no** estuvieron en la manta. Zoe: «¡Un objeto se fue a jugar! ¿Cuál estaba aquí antes? ¡Sacude su arbusto!». El niño **sacude** el arbusto que elige: desliza el dedo de lado a lado sobre él (2 cambios de dirección de al menos 40 px del mundo). Alternativa accesible: mantener pulsado el arbusto 1 s. Un toque corto solo lo hace temblar y muestra la mano que sacude (no cuenta como respuesta).

**Acierto:** el objeto salta del arbusto, vuela en curva hasta su lugar en la manta y aterriza con un «puf» de partículas de colores; el arbusto se abre como una flor grande; Zoe celebra con la lupa y Zeus hace una sorpresa feliz detrás de su arbusto. Voz: «¡Muy bien! ¡{El tren} estaba aquí!».

**Error:** el objeto de ese arbusto se balancea y vuelve a esconderse a medias; el arbusto suelta un destello pequeño; los objetos que siguen en la manta se iluminan uno por uno. Zoe: «¡Vamos a recordar qué había aquí!». Reintento libre.

**Ayuda visual:** la manta se llena de huecos en fila (uno por cada objeto que hubo), los que siguen ahí brillan y el hueco del que falta late con un signo de pregunta. Señala **dónde** faltó algo, no **qué**.

**Desafíos:**

| Desafío | En la manta | Se va | Arbustos | Lo que sube | Respaldo |
|---|---|---|---|---|---|
| 1 | 3 | 1 | 3 | — | manzana, tren, pelota; se va el tren; opciones tren, pato, tambor |
| 2 | 3 nuevos | 1 | 3 | Ningún objeto del desafío 1; el hueco cambia de posición | oso, guitarra, flor; se va la guitarra |
| 3 | 4 (fila de 4) | 1 | 3 | Un objeto más | conejo, carro, tambor, manzana; se va el carro |
| 4 | 4 | 1 | 3 | La nube tapa **2,5 s** en vez de 1,2 (intervalo breve de memoria) | pato, avión, muñeca, pelota; se va el avión |

## 8. Actividad 3 — ¡Las Casitas de los Juguetes! (dónde vivía cada uno)

No se pregunta qué falta: todos los juguetes están, pero salieron de sus casas y hay que devolver cada uno a la suya, llevándolo por el caminito.

**Escenario: la villa de juguetes.** Casitas grandes (unos 260 px de ancho) que se distinguen por **color y forma a la vez**: roja con techo redondo, azul con techo de pico, amarilla con techo de hongo, morada con techo de flor. Puertas grandes en arco, ventanas con luz cálida, chimeneas con humito. Una plaza de piedra abajo, en el centro, con una fuente pequeña; desde la plaza sale un **caminito de piedras** hasta la puerta de cada casita (anchos, de 120 px, sin cruzarse). Un buzón mágico en la plaza que abre la tapa cuando un juguete llega a casa. Arbolitos y flores entre las casas. Zoe y Zeus ayudan desde la plaza (desafío 1). Reacción propia: las piedras del camino se encienden bajo el dedo.

**Fases:**

1. **Observación (≥ 7 s).** Cada juguete camina desde la plaza por su caminito hasta su casita; la puerta se abre, el juguete saluda desde la puerta, entra, y la puerta se cierra. Zeus: «¡Mira dónde vive cada juguete! ¡Vamos a recordarlo!» y luego, señalando: «El pato vive en la casita roja…». Al final todas las puertas se abren **una vez** a la vez, mostrando a cada juguete en la suya, y se cierran.
2. **Cambio (unos 3 s).** Las casitas dan un saltito; una ráfaga de hojas cruza la villa (`hojarasca`); las puertas se abren, los juguetes salen y caminan despacio, de uno en uno, hasta la plaza, donde quedan en una fila **en un orden distinto** al de sus casitas. Las puertas se cierran.
3. **Desafío.** Zoe: «¿Dónde estaba {el pato}? ¡Ayúdalo a volver a su casita!» (el juguete nombrado brilla, pero el niño puede llevar a cualquiera). Gesto: **llevar el juguete por el caminito**. El niño arrastra el juguete desde la plaza; el juguete sigue al dedo **pegado al camino** más cercano (proyección sobre el trazado, con imán de 120 px), y al llegar a la puerta se valida. Alternativa: tocar el juguete (se levanta con halo) y tocar la casita; el juguete camina solo por su camino. Todo funciona con mouse y con el dedo (`scale.updateBounds()` antes de leer el toque).

**Acierto:** la puerta se abre, el juguete entra saludando, las ventanas se iluminan, salen estrellitas por la chimenea, el buzón abre la tapa y Zoe aplaude (desafío 1). Voz: «¡Muy bien! ¡{El pato} estaba en la casita {roja}!». Si quedan juguetes en la plaza, la voz nombra al siguiente.

**Error:** el juguete toca la puerta («toc, toc»), la puerta no se abre, el juguete hace un gesto de «aquí no es» y vuelve rebotando suave por el camino a la plaza. Desde el 2.º error con ese juguete, la ventana de su casita correcta parpadea una vez, sutil. Zoe: «¡Casi! Vamos a recordar dónde vivía.». Lo ya colocado se queda; nada se bloquea.

**Ayuda visual:** las puertas se vuelven translúcidas 1,5 s y se ven, como sombras grises, los juguetes que **ya volvieron** y la silueta del que brilla en su casita.

**Desafíos** (los juguetes, qué casita le toca a cada uno, el orden de las casitas en la villa y el de la fila de la plaza se sortean):

| Desafío | Casitas | Juguetes | Lo que sube | Respaldo |
|---|---|---|---|---|
| 1 | 2 (izquierda y derecha, muy separadas) | 2 | — | pato → roja, dinosaurio → azul |
| 2 | 3 | 3 | Una casita más | pato → roja, dinosaurio → azul, tambor → amarilla |
| 3 | 3 | 3 nuevos | Ningún juguete del desafío 2; la casita de cada color cambia de sitio | conejo → azul, tren → amarilla, oso → roja |
| 4 | 4 | 4 | Una casita más | pelota → morada, tortuga → roja, avión → azul, muñeca → amarilla |

El orden de la fila en la plaza nunca coincide con el de las casitas (permutación sin puntos fijos).

## 9. Actividad 4 — ¡La Danza de los Juguetes! (en qué orden llegaron)

No se busca lo ausente ni el lugar: importa **quién llegó primero, después y al final**. El niño los llama al escenario tocándolos en ese orden.

**Escenario: el escenario musical del picnic.** El mantel grande se convierte en escenario, con un arco de flores que se iluminan al ritmo y una **cortina mágica** de estrellas a los lados. Árboles que se balancean al compás, tambores decorativos en las esquinas, mariposas que vuelan hasta el juguete que llega. Zoe con una batuta de directora; Zeus con una pandereta. Sobre el escenario, los **espacios de la danza**: tarimas redondas grandes (220 px) unidas por un caminito de notas, con 1, 2 o 3 puntitos encima (sin números ni letras). Reacción propia: las flores del arco se encienden con cada toque del niño.

**Fases:**

1. **Presentación.** Zoe: «¡Mira cómo llegan nuestros juguetes! ¡Recuerda su orden!». Los juguetes llegan **de uno en uno** al centro del escenario, cada uno con su entrada (salta, rueda, baja de una nube, sale de una flor) y su nota musical; se quedan grandes `juego.secuenciaMs` (3000 ms), una mariposa los rodea y Zoe dice la palabra de orden: «Primero… el pato. Después… la pelota. Y al final… ¡el tambor!». Cada uno se sube a su tarima.
2. **Ocultamiento.** La cortina mágica se cierra sobre las tarimas (suena una campanita), sale una nube de estrellas y las tarimas quedan vacías e iluminadas. Pausa con la cortina cerrada: 1,5 s (`juego.pausaSecuenciaMs`).
3. **Desafío.** La cortina se abre y los mismos juguetes aparecen **desordenados**, cada uno sobre una flor grande alrededor del escenario. Zoe: «¿Quién llegó primero? ¡Únelos con la cinta mágica!». Gesto: **trazar la cinta**. El niño apoya el dedo y lo pasa por encima de los juguetes en el orden en que llegaron; detrás del dedo queda una cinta de colores. Cada juguete que la cinta toca en el turno correcto (radio de 110 px del mundo) salta a la siguiente tarima libre (de izquierda a derecha) y baila con su nota. Si el niño levanta el dedo, puede seguir en otro trazo desde donde iba: lo ya colocado se queda. Alternativa accesible: tocar los juguetes uno por uno en orden cuenta igual.

**Acierto por juguete:** encaja en su tarima, la tarima se ilumina con su color y suena su nota. **Secuencia completa:** las tarimas se encienden en orden con una melodía corta hecha con las notas de los juguetes, Zoe dirige y Zeus toca la pandereta (bailan los dos en el desafío 1), las flores del arco bailan y caen partículas de colores. Voz: «¡Genial! ¡Recordaste el orden de los juguetes!».

**Error:** si la cinta (o el toque) llega a un juguete que no es el siguiente, la cinta se deshace en chispitas suaves, ese juguete se sacude en su flor y se queda ahí; lo ya colocado no se mueve. Zoe: «¡Vamos a mirar otra vez! ¡Recuerda quién llegó primero!». Reintento libre.

**Ayuda visual = ver otra vez:** la cortina se cierra un momento, los que faltan repiten su llegada con la misma voz sobre sus tarimas (los ya colocados se quedan) y la cortina se abre de nuevo. Se ofrece sola después de 2 errores.

**Desafíos:**

| Desafío | Largo | Pausa con cortina | Lo que sube | Respaldo |
|---|---|---|---|---|
| 1 | 2 | 1,5 s | — | pato, pelota |
| 2 | 2 | 1,5 s | Juguetes nuevos, ninguno del desafío 1 | tambor, conejo |
| 3 | 3 | 1,5 s | Un juguete más | pato, pelota, tambor |
| 4 | 3 | **3 s** (`juego.pausaLargaMs`) | Solo sube la espera; el largo no | dinosaurio, guitarra, tren |

## 10. Aleatoriedad (`reglas.js`)

`ReglasParque.sortear(actividad, desafio, previo, rng)` devuelve el desafío listo para la escena (`objetos`, `respuesta`, `opciones`, `posiciones`, `casas`, `orden`, `hoja`, `decorado`) y `ReglasParque.validar(desafio, gesto)` responde `acierto`, `error` o `fin` comparando **ids**, nunca nombres ni dibujos. Se puede cargar en Node.

Condiciones (las comprueba `docs/reglas.test.js` con 10 000 partidas y 0 fallos):

- La respuesta correcta está siempre entre las opciones, y una sola opción es correcta.
- Actividad 1: el escondido es uno de los juguetes presentados; los distractores «que no estaban» nunca estuvieron en ese desafío; en el desafío 3 y 4 el distractor visible es uno de los que siguen a la vista.
- Actividad 2: el que se va estaba en la manta; los otros arbustos traen objetos que no estuvieron.
- Actividad 3: cada juguete tiene una sola casita y cada casita un solo juguete; la fila de la plaza no repite el orden de las casitas; distancia entre puertas ≥ 260 px del mundo; los caminos no se cruzan.
- Actividad 4: la secuencia no tiene repetidos y el desorden de las flores no coincide con el orden original.
- No salen juntos los pares de `juego.parecidos`.
- Dentro de una actividad no se repiten objetos mientras queden libres; un desafío no repite el conjunto ni la posición de la respuesta del anterior.
- La dificultad sube según las tablas, una sola cosa por vez, y el apoyo adaptativo (§ 5) la congela cuando hace falta.
- **Cada desafío de cada actividad varía:** en cientos de sorteos sale con muchos conjuntos distintos (ninguno fijo, tampoco el desafío 1 de la hoja).
- Si el sorteo no encuentra solución en 50 intentos, usa el `respaldo` del desafío.

## 11. Demos

Automáticas al empezar cada actividad si `accesibilidad.mostrarIntro`, con el botón Omitir común (`PedniaOmitirDemo`). Bloquean la entrada del niño. Usan los **objetos de práctica** (cometa, gorra, cuchara, zapato), primero se equivocan una vez y después hacen el gesto completo. Nunca muestran la respuesta de la partida. Sin texto largo: voz corta y una mano dibujada en la escena.

| Actividad | Lo que muestra |
|---|---|
| 1 | Cometa, gorra y cuchara; la hoja cubre la gorra; la mano toca primero la tarjeta del zapato (la hoja se sacude) y luego la de la gorra (la hoja sale volando). |
| 2 | Cometa, cuchara y zapato en la manta; la nube se lleva el zapato; la mano sacude el arbusto equivocado (se balancea) y luego el del zapato (vuelve a la manta). |
| 3 | La gorra en la casita roja y la cometa en la azul; salen a la plaza; la mano lleva la gorra por el camino a la azul (toc, toc, vuelve) y luego a la roja (entra). |
| 4 | Llegan cuchara y zapato; la cortina se cierra y se abre; la mano traza la cinta primero hacia el zapato (la cinta se deshace) y luego une cuchara y zapato en orden (bailan). |

Voz de la demo, igual en las cuatro: «¡Mira cómo se juega!» al empezar y «¡Ahora te toca a ti!» al terminar.

## 12. Insignias

| Actividad | Insignia | Animación al ganarla |
|---|---|---|
| 1 | Hoja dorada | Sale de la copa del árbol girando y vuela a su hueco |
| 2 | Flor del arbusto | Brota del arbusto grande y se abre en el aire |
| 3 | Casita dorada | Sale por la chimenea con humito de estrellas |
| 4 | Nota musical | Salta desde la última tarima con la melodía de la danza |

Al encajar en la guirnalda: brillo, partículas, sonido `medalla` y una voz corta («¡Ganaste la hoja dorada!»). Después, barrido de escenario y la actividad siguiente empieza sola.

## 13. Escena final

Antes de empezar se despeja lo que quede del último desafío. Luego, en el claro grande del parque:

- El parque se ilumina (rayos de sol más fuertes, motas doradas, mariposas por todas partes).
- Las cuatro insignias bajan de la guirnalda y forman una **corona mágica** que gira despacio en el cielo.
- Zoe y Zeus entran caminando y celebran (saltan, aplauden, bailan).
- Todos los juguetes de la partida se reúnen sobre el mantel, cada uno con su sonido.
- Al fondo, las casitas encienden las ventanas, el arbusto florece, las flores se abren y suben globos y estrellas.
- Zoe: «¡Lo hiciste genial! ¡Recordaste todos los juguetes del parque!» (`niveles[0].cierre`).

Sin resumen, sin tablas ni diplomas. Después, las cortinas de `final/final.js` con el botón grande «¿Quieres jugar nuevamente?».

## 14. `config.json`

Se rehace sobre el contrato de estructura § 15:

- `nombre`: «¿Quién se Escondió? El Parque de los Objetos Mágicos»; `mostrarFeedBack: true` en la raíz.
- `audios.tema: "multisensorial"`, fondo `sounds/fondo_multisensorial.wav`.
- `niveles: [{ "id": "3", "edad": "3-4 años", "titulo": "…", "cierre": { "voz": "zoe", "texto": "¡Lo hiciste genial! ¡Recordaste todos los juguetes del parque!" } }]`.
- `textos.conversacion` de la intro 3D: Zeus y Zoe invitan al parque de los objetos mágicos («personaje: 0» es Zeus, «1» es Zoe).
- `retos`: `hoja`, `arbusto`, `casitas`, `danza`, cada uno con `nombre`, `insignia`, `voces` (presentación, desafío, acierto, error, ayuda) y 4 `desafios` con su forma (cantidad de objetos, opciones, tiempos) y su `respaldo`.
- `juego`: `catalogo`, `practica`, `parecidos`, `observacionMs: 7000`, `secuenciaMs: 3000`, `pausaSecuenciaMs: 1500`, `pausaLargaMs: 3000`, `nubeMs: 1200`, `nubeLargaMs: 2500`, `ayudaMs: 12000`, `erroresAyuda: 2`, `apoyo: { "erroresParaApoyo": 2, "extraObservacion": 1.3 }`.
- Se quitan las claves viejas que el motor nuevo no lee (`guias` con GIF, `objetos` con PNG, `barraTiempo`…). Nada de la mecánica va en `accesibilidad`.

## 15. Base de datos e ícono

- Ícono nuevo `parque-objetos-magicos.svg` en el paquete: la hoja gigante sobre el pasto con la cabeza del dinosaurio asomando a un lado y estrellitas, en verdes y dorados. Es el mismo de la portada.
- La fila `quien-se-escondio` ya existe: `UPDATE` de `nombre`, `descripcion` e `imagen` en la BD local (`php artisan tinker --execute`) y en la misma línea de `database/ambientes.sql`. Sin SQL incremental.
- Descripción: «3-4 años. Memoria visual en el parque: descubre quién se escondió bajo la hoja gigante, sacude el arbusto donde se fue el objeto, lleva cada juguete por el caminito a su casita y une con una cinta de luz los juguetes en el orden de su danza.»
- Verificación: `/juegos-catalogo?edad=3` trae el juego en Memoria visual con `imagen_url`.

## 16. Comprobación

- `node docs/reglas.test.js` sin fallos (10 000 partidas, 160 000 desafíos) y con variación en cada desafío.
- Ganchos: `?actividad=N`, `?desafio=N`, `?sindemo=1`, `?final=1` y `window.__parque` con `estado()`, `tocar(id)`, `sacudir(id)`, `llevar(id, casa)` y `trazar([ids])`.
- En el navegador, con la pestaña visible (si el panel va lento, avanzar con `__pedniaPhaserGame.loop.step`):
  - las 4 actividades completas, con aciertos y errores de cada tipo;
  - en la actividad 1, que ninguna hoja deje asomar al escondido (captura de cerca en los 4 desafíos);
  - en la actividad 2, el sacudido con mouse, el mantener pulsado y que el toque corto no cuente;
  - en la actividad 3, el arrastre por el camino y la alternativa de tocar y tocar;
  - el apoyo adaptativo (2 errores → el siguiente desafío no sube);
  - las demos con Omitir; que Zoe y Zeus solo entren en el desafío 1 y caminen al entrar y salir; el paso automático de actividad; la escena final y las cortinas.
- Capturas de cada rincón en reposo, en un acierto y en un error. Consola sin errores (los 404 de `/juegos/tts` en servidor estático son normales).
- Prueba en tableta horizontal real (tacto y sacudido con el dedo).
- `?v=` subidos, ícono enlazado, BD y `ambientes.sql` al día, archivos viejos borrados y línea de **Estado** de esta ficha actualizada.
