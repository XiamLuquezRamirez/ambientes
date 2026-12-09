# ¡Buscando la Pareja Pulida del Vidrio! (4 actividades, 3-4 años)

> Ficha movida desde `docs/juegos/polimotor/estructura.md` § 13 (2026-12-10). La estructura común de todos los juegos está en ese archivo; aquí solo va lo propio de este juego. Las referencias «§ N» del texto apuntan a la numeración vieja.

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

