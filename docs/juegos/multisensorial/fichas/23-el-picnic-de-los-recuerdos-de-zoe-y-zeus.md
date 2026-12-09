# ¡El Picnic de los Recuerdos de Zoe y Zeus! — Memoria visual (4 actividades × 4 desafíos, 3-4 años)

> Ficha movida desde `docs/juegos/polimotor/estructura.md` § 23 (2026-12-10). La estructura común de todos los juegos está en ese archivo; aquí solo va lo propio de este juego. Las referencias «§ N» del texto apuntan a la numeración vieja.

> **Estado (2026-12-10):** implementado y probado en el navegador. Las 4 actividades se jugaron completas, cada una con sus 4 desafíos sorteados: el desafío 1 del intruso es el original fijo (manzana, pelota y carro + oso) y el 4 guarda 4 objetos con una fila de 5. Se probaron:
> - errores y aciertos (por toque en las actividades 1 y 2; por arrastre real con el ratón y por «tocar y tocar» en la 3);
> - la bombilla de ayuda con las siluetas;
> - la demo del orden con la mano y el botón Omitir;
> - la flecha de continuar después de cada insignia;
> - los puntitos de avance;
> - la escena final con el álbum y las 4 insignias.
>
> La consola no tiene errores salvo los 404 de `/juegos/tts`. `node docs/reglas.test.js` → 10 000 partidas (160 000 desafíos) sin fallos. Diferencias con lo especificado abajo:
> - La mano de la demo se dibuja en la escena Phaser; no sale de `tutorial/`.
> - Los ids de las actividades son `intruso`, `escondido`, `lugares` y `orden`.
> - Las voces usan `{obj}`, `{Obj}`, `{lo}` y `{donde}`.
> - **2026-12-10:** ningún desafío es fijo (pedido del usuario): el desafío 1 del intruso también se sortea (manzana, pelota, carro + oso quedó solo como `respaldo`) y en «Cambiaron de lugar» los desafíos 2 y 3 sortean la disposición entre línea y triángulo, sin repetir la anterior. El cambio de actividad es automático (se quitó la flecha verde de continuar). Zoe y Zeus caminan de verdad al entrar y salir (antes quedaba el clip «Quieto» sumado al de caminar y se deslizaban).
> - El tamaño de los objetos se mide en el mundo de 1600×900 (~150 px).
> - Zoe y Zeus entran al empezar cada actividad (letrero y demo), explican el desafío 1 y salen (`salirPjs`); en los desafíos 2 a 4 la instrucción va solo en el globo de texto (guía de ampliar juegos). Vuelven a entrar en la escena final.
>
> Pruebas: `?actividad=N`, `?desafio=N`, `?sindemo=1`, `?final=1` y `window.__picnic` (`estado()`, `tocar(id)`, `colocar(id, i)`). **Falta probar** en una tableta real (tacto y arrastre con el dedo) y las demos de las actividades 1 a 3 de principio a fin.

Vive en `public/catalogo_juegos/Multisensorial/MemoriaVisual/ElIntrusoEnLaMochila/` (fila `el-intruso-en-la-mochila`, nombre visible «El Picnic de los Recuerdos»). Ambiente Multisensorial, eje Percepción visual, tema Memoria visual. Usa el cascarón de los § 2 a § 6 con las diferencias del ambiente (§ 8): no carga `Polimotor/comun/`, `audios.tema` es `"multisensorial"` y el fondo es `sounds/fondo_multisensorial.wav`. No hay SQL nuevo: la fila ya existe; si cambia `descripcion` o `imagen`, `UPDATE` en la BD local y en la misma línea de `database/ambientes.sql`.

**Foco pedagógico.** Memoria visual a corto plazo en cuatro formas distintas: **reconocer lo nuevo** (intruso), **evocar lo ausente** (quién falta), **recordar dónde** (memoria espacial) y **recordar en qué orden** (memoria secuencial). Sin lectura, sin tiempo que corra en contra, sin vidas ni puntos.

### 23.1 Lo que ya existe y se reutiliza

No se crea un motor paralelo. Las cuatro actividades corren sobre el paquete actual:

| Pieza | Archivo | Qué aporta | Qué se le agrega |
|---|---|---|---|
| Flujo | `script.js` | Intro 3D, `PedniaEdad`, voces (`decir`, `decirYa`, `callar`, `globo`), turnos (`turno`/`sigue(tk)`), música (`musica`, `musicaBaja`), `jugarRetos`, `ganarInsignia`, `escenaFinal`, registro `RETOS` (id → función) | `jugarEscondido`, `jugarLugares`, `jugarOrden`; bucle de 4 desafíos por actividad; botones inferiores nuevos |
| Escena | `escena.js` (`EscenaPicnic`, Phaser 4, mundo fijo 1600 × 900) | Parque por capas, mantel, cesta, mochila por piezas, guirnalda con 4 ranuras, `insignia(i)`, `celebrarFinal()`, eventos `elegido`/`ayuda`, Promises con respaldo por tiempo | Decorados y métodos por actividad (§ 23.3 a § 23.7) |
| Dibujos | `graficos.js` (`GraficosPicnic`, texturas horneadas en canvas) | Fondo, flores, mariposas, mantel, mochila, `obj_manzana`, `obj_pelota`, `obj_carro`, `obj_oso`, globo, medalla | Los objetos nuevos del § 23.2, servilleta, lupa, círculos de lugar, mesa baja, ranuras de secuencia, 3 insignias nuevas |
| Sonidos | `sonidos.js` (`SonidosPicnic`, Web Audio) | `acierto`, `neutro`, `zip`, `saltito`, `suspenso`, `misterio`, `pop`, `puf`, `encaja`, `fiesta`, `medalla`, `brillo`, `rebote`, `pirueta`, `globo`… | Un sonido corto propio por objeto nuevo (§ 23.2) y `aleteo`, `servilleta`, `campanita` |
| Personajes | `personajes-3d.js` (`PjPicnic.zoe/zeus`: `caminar`, `mirar`, `hablar`, `gesto`) | Zoe y Zeus del GLB, siempre en 3D | Gestos `duda`, `sorpresa`, `aplaude`, `señala` por código si el GLB no los trae |
| Comunes | `texto_voz.js`, `shared/edad-nivel.js`, `pednia-audio.js`, `pednia-fx.js`, `aplicar-perfil-juego.js`, `pin-accesibilidad.js`, `final/final.js`, intro 3D | Lo de siempre | Nada |

Reglas fijas del proyecto que aplican: Zoe y Zeus **nunca** en GIF ni imagen; los botones de reiniciar, salir, accesibilidad y volumen no cambian de ícono ni de sitio; Phaser 4, JS vanilla, sin frameworks; solo PC y tableta horizontal.

**Archivo nuevo:** `reglas.js` (puro, exportable a Node, global `ReglasPicnic`) con el sorteo y la validación de las cuatro actividades, y `docs/reglas.test.js` que sortea miles de partidas y comprueba las condiciones del § 23.8.

### 23.2 Catálogo de objetos

13 objetos de la partida (los 12 del enunciado más el plátano como fruta alternativa), todos en `config.json` → `juego.catalogo` con `id`, `nombre`, artículo (`el`/`la`), `color` dominante, `forma` y `sonido`. Cada uno se dibuja en `graficos.js` con volumen (degradado radial, contorno grueso, brillo) a ~150 px en el mundo; nunca por debajo de 120 px en pantalla de tableta.

| id | Nombre | Forma / color dominante | Sonido al entrar o tocarlo | Estado del dibujo |
|---|---|---|---|---|
| `manzana` | la manzana | redonda / rojo | mordisco «crunch» | existe |
| `pelota` | la pelota | redonda / azul-amarillo a gajos | bote | existe |
| `carro` | el carro | alargado / rojo-azul | «brum» | existe |
| `oso` | el oso | figura / café | abrazo «mmm» | existe |
| `platano` | el plátano | curvo / amarillo | «flip» | nuevo |
| `muneca` | la muñeca | figura / rosado | risita | nuevo |
| `pato` | el pato de goma | figura / amarillo | «cuac» | nuevo |
| `galleta` | la galleta | redonda plana / beige con chispas | «crac» | nuevo |
| `flor` | la flor | radial / morado | campanita | nuevo |
| `taza` | la taza | cilindro con asa / blanco-celeste | «tin» | nuevo |
| `bloque` | el bloque | cubo / verde con letra-dibujo de estrella | «toc» | nuevo |
| `cometa` | la cometa | rombo con cola / naranja | viento | nuevo |
| `tambor` | el tambor | cilindro / rojo con baquetas | «pom-pom» | nuevo |

**Pares que no van juntos** en los desafíos 1-2 de cada actividad (`juego.parecidos`): manzana–pelota (redondas), pato–plátano (amarillos), galleta–pelota (redondas), taza–tambor (cilindros), muñeca–oso (figuras). Desde el desafío 3 pueden convivir, pero nunca como las **dos** únicas opciones de una pregunta. Única excepción: el desafío 1 fijo de la actividad 1 (manzana y pelota juntas), que es el original del enunciado.

**Objetos de práctica** (solo en las demos, nunca en la partida): gorra, cuchara y zapato.

### 23.3 Pantalla y lo común a las 4 actividades

**Zona superior — guirnalda de progreso** (ya existe, `G.RANURAS`): 4 ranuras vacías al empezar, una por actividad. Al completar una actividad la insignia sale de su objeto protagonista, vuela a su ranura, brilla, gira y suelta chispas (`insignia(i)`); las mariposas del fondo vuelan a posarse junto a ella 3 s. Las ranuras ganadas quedan con un destello lento. Insignias:

| Actividad | Insignia | Sale de |
|---|---|---|
| 1 | Mochila dorada | la mochila |
| 2 | Lupa de estrella | la lupa de Zeus |
| 3 | Flor-brújula | la manta de lugares |
| 4 | Cesta con estrella | la cesta especial |

Dentro de cada actividad, bajo su ranura, 4 puntitos marcan los desafíos hechos (se llenan con un «pop»); el niño ve cuánto lleva sin leer.

**Guía.** El «avatar» del enunciado son **Zoe y Zeus en 3D** dentro de la escena (no hay retrato aparte). Expresiones por gesto: `alegria` (salto corto), `sorpresa` (manos a la cara), `curiosidad`/`duda` (cabeza ladeada, mano al mentón), `celebra` (brazos arriba), `aplaude`, `señala` (hacia un hueco o un círculo). Presenta y acierta Zoe salvo donde se indica Zeus; el error lo dice **Zoe** con tono amable (actividades 1, 2 y 4) o Zeus (actividad 3, que es «su» mapa).

**Zona inferior — botones grandes** (≥ 88 px, ícono claro, rebote suave al tocar, `title`/`aria-label`). Van a la derecha de los botones comunes, que no se mueven:

| Botón | Ícono | Qué hace | Cuándo está activo |
|---|---|---|---|
| Repetir instrucción | oreja / altavoz (ya existe `#btn-repetir`) | Repite la última pregunta | Fase de elegir |
| Escuchar los nombres | burbuja con objetos | Zoe nombra de nuevo los objetos **que están en pantalla**, cada uno da un saltito al nombrarlo | Actividades 1 y 4 en la fase de elegir; actividad 2 solo nombra las opciones de abajo; actividad 3 nombra los objetos sueltos |
| Ayuda visual | bombilla | La ayuda propia de cada actividad (§ 23.4 a § 23.7) | Fase de elegir |
| Continuar | flecha grande verde | Pasa a la siguiente actividad tras la insignia | Solo después de ganar una insignia |

Los botones apagados se ven atenuados y no responden; nunca se esconden (el niño no los busca).

**Ritmo.** No hay temporizador visible. Las fases de memoria duran lo que tarda la voz en nombrar todos los objetos **más** un margen (`juego.margenMemoriaMs`, 1500), con un mínimo por actividad (§ 23.8). Nada se oculta antes de que Zoe termine de nombrar. Si el niño no toca nada en `juego.ayudaMs` (12 000), la escena da una pista suave del tipo de cada actividad (no la respuesta) y Zoe repite la pregunta.

**Feedback común.**

- **Acierto:** animación del objeto, brillo, partículas de colores (`pednia-fx`), sonido alegre, gesto de Zoe/Zeus, frase positiva y un puntito de desafío. Duración total ≤ 3 s; la insignia de fin de actividad suma ~3 s más.
- **Error:** nunca rojo, nunca sonido agresivo; sonido `neutro`, el objeto se mece o rebota, Zoe hace `duda` y dice una frase amable. No se pierde nada, no se reinicia el desafío ni la memoria, el niño sigue tocando. A los 2 errores en el mismo desafío se activa sola la ayuda visual de esa actividad.

**Fondo vivo y reactivo** (común, ya en la escena): nubes lentas, copas que se mecen, flores que cabecean, mariposas, pájaros, hojas que caen, motas de luz, riachuelo con destellos en el fondo y sombras suaves. Reacciones comunes: al acertar, las flores más cercanas se abren y sueltan pétalos; al tocar el césped vacío salen 2-3 motas que siguen el dedo; cada acierto acerca una mariposa a la guirnalda.

**Entrada de cada actividad.** Transición de 1,5 s dentro del mismo parque (la cámara se desliza y aparecen los decorados propios), letrero breve con el nombre (solo adorno, se oye en voz de Zoe), **demo automática** (§ 23.9) si `accesibilidad.mostrarIntro`, y sus 4 desafíos.

### 23.4 Actividad 1 — ¡El Intruso en la Mochila! (reconocer lo nuevo)

Es la mecánica original ya implementada; se conserva tal cual y se le suman los desafíos 2-4.

**Escenario.** Parque verde con mantel de cuadros, la mochila grande y colorida en el centro, Zoe al lado de la mochila abierta y Zeus sentado al borde del mantel mirando. Reacciones propias: la mochila respira (escala 1 → 1,02) mientras espera; al acertar suelta un brillo dorado y las flores de alrededor se abren.

**Fases** (las de `jugarIntruso`):

1. **Presentación.** La mochila se abre. Zoe: «¡Hola! Vamos a guardar nuestras cosas en la mochila. ¡Mira bien!» (solo en el desafío 1; en los demás: «¡Vamos a guardar otras cosas! ¡Mira bien!»).
2. **Memoria.** Los objetos entran volando uno a uno, cada uno con **trayectoria distinta** (curva, rebotes, rodando, en espiral, planeando, saltitos), su sonido, un destello al cruzar la boca y su nombre en voz de Zoe: «Guardamos la manzana… la pelota… ¡y el carro!». Antes de entrar, cada objeto se queda **1,2 s quieto y grande** sobre la boca para que se vea bien.
3. **Ocultamiento.** Cremallera (`zip`), dos saltitos, partículas de misterio, acercamiento de cámara de 6 % y música de suspenso juguetona (`musicaBaja` + `suspenso`).
4. **Revelación.** La mochila se abre, los guardados salen saltando a la fila sobre el mantel y luego aparece el intruso con un «puf». Orden en la fila al azar (`ordenAlAzar`). Zoe: «¡Oh no! Un intruso se metió en la mochila. ¿Cuál de estos objetos NO habíamos guardado?»
5. **Elegir.** Tocar un objeto de la fila.

**Acierto** (intruso): pirueta, globo atado, sale flotando de la pantalla; Zoe y Zeus saltan; brillo dorado en la mochila. Zoe: «¡Fantástico! ¡{El intruso} no estaba en la mochila!». Al 4.º desafío, insignia 1.

**Error** (uno guardado): vibra, sonido neutro, Zoe `duda`: «Mmm, {la pelota} sí {la} guardamos. ¡Busca el objeto nuevo!» (artículo y pronombre desde el catálogo). Reintento libre.

**Ayuda visual:** la mochila se entreabre 2 s y por la boca asoman, translúcidos, los objetos guardados (no el intruso).

| Desafío | Guardados | En la fila | Condición |
|---|---|---|---|
| 1 | manzana, pelota, carro (**fijo**, el original) | + oso | Textos exactos del enunciado |
| 2 | 3 al azar | 4 | Sin pares parecidos; ninguno del desafío 1 |
| 3 | 3 al azar | 4 | Puede repetir 1 objeto del desafío anterior, no el intruso |
| 4 | 4 al azar | 5 | Misma velocidad que antes (solo sube la cantidad) |

### 23.5 Actividad 2 — ¿Quién se Escondió? (evocar lo ausente)

No hay intruso: falta algo que sí estaba.

**Escenario.** El mismo parque visto más cerca del árbol grande: el mantel ahora cubre una **mesa baja** de madera, con la cesta de picnic a un lado. Zeus está junto a la mesa con una **lupa mágica**; Zoe al otro lado. Cada objeto descansa sobre un **plato** de color (el plato se queda aunque el objeto se vaya: así el hueco se ve). Reacciones propias: la lupa de Zeus sigue al dedo cuando el niño mueve el puntero sobre la mesa y agranda lo que pasa por debajo; una ardillita se asoma desde el árbol en cada ocultamiento.

**Fases:**

1. **Observación.** Los objetos aparecen en los platos con un saltito. Zoe: «¡Mira muy bien lo que tenemos en nuestro picnic!». Zeus pasa la lupa sobre cada uno y lo nombra despacio («El plátano… el tambor… el pato de goma.»); el objeto bajo la lupa se agranda un momento y suena.
2. **Ocultamiento.** Una **servilleta mágica** de cuadros baja volando y cubre la mesa entera (`servilleta`), se infla y se mueve como si algo se escabullera debajo; se oye un «ji ji» juguetón. 2 s.
3. **Desaparición.** La servilleta se levanta y se va volando; un plato queda **vacío** con un brillito tenue. Zoe: «¡Oh! ¡Algo se escondió! ¿Qué objeto estaba aquí antes?» y señala el plato vacío.
4. **Elegir.** Abajo, sobre el césped, aparecen **3 tarjetas grandes** (marco redondeado de madera, objeto dibujado, sin texto): el objeto que falta y 2 que **no** estuvieron en la mesa. El niño toca una.

**Acierto:** la tarjeta vuela hasta el plato vacío, el objeto aparece con un «puf» de estrellas y vuelve a su lugar; lluvia de estrellitas sobre la mesa; Zoe celebra y Zeus agita la lupa. Zoe: «¡Muy bien! ¡{El tambor} estaba aquí!».

**Error:** la tarjeta da un saltito y vuelve; Zoe señala el plato vacío. Zoe: «¡Vamos a recordar! ¿Qué objeto estaba en el mantel?». No se reinicia.

**Ayuda visual:** los objetos originales reaparecen **translúcidos** en sus platos durante 1,5 s (el que falta incluido) y vuelven a desvanecerse.

| Desafío | En la mesa | Falta | Opciones | Detalle |
|---|---|---|---|---|
| 1 | 3 | 1 | 3 | Ocultamiento normal |
| 2 | 3 nuevos | 1 | 3 | El hueco no está en la misma posición que en el desafío 1 |
| 3 | 4 | 1 | 3 | Observación con el mismo tiempo que en 3 |
| 4 | 4 | 1 | 3 | Antes de la servilleta, la escena **parpadea** (los objetos se ocultan 0,6 s y reaparecen) para un segundo vistazo breve; nada más cambia |

### 23.6 Actividad 3 — ¡Los Objetos Cambiaron de Lugar! (memoria espacial)

No se pregunta qué objeto es nuevo ni cuál falta: todos están, pero no en su sitio.

**Escenario.** Un **jardín de organización mágica** junto al riachuelo: una manta verde clara con **círculos de colores** dibujados (rojo, azul, amarillo, morado), cada uno rodeado de florecitas que se encienden. Zeus sostiene un **mapa mágico** (pergamino) en el que, al acertar, se enciende el mismo círculo. Zoe anima desde el borde. Reacciones propias: el riachuelo hace ondas donde el niño suelta algo; las florecitas del círculo sobre el que pasa un objeto arrastrado se inclinan hacia él.

**Fases:**

1. **Observación.** Cada objeto está sobre su círculo. Zoe: «¡Mira dónde está cada cosa! ¡Vamos a recordarlo!». Zeus nombra la posición con palabras de la edad, señalando: «La manzana, aquí… la pelota, en el medio… el carro, allá.» Cada círculo late al nombrarlo.
2. **Cambio.** Los objetos giran sobre sí (0,5 s); una **mariposa mágica** grande cruza la manta (`aleteo`) dejando polvo brillante; los objetos flotan despacio (1,2 s cada uno, de uno en uno, nunca todos a la vez) a una **fila de espera** sobre el césped, abajo, en un orden distinto al original. La mariposa se aleja. Los círculos quedan **vacíos y luminosos**.
3. **Reconstrucción.** Zeus: «¿Dónde estaba {la manzana}? ¡Ayúdala a volver a su lugar!» (nombra el primero de la fila, que brilla). El niño puede mover **cualquier** objeto, en cualquier orden:
   - **Arrastrar** el objeto a un círculo (lo toma `arrastre` con `scale.updateBounds()` antes de leer el toque).
   - **O tocar y tocar:** tocar el objeto (se levanta con halo) y luego el círculo.

**Acierto:** encaja con suavidad (`encaja`), el círculo se ilumina, sus flores se abren, partículas mágicas, la manta brilla un instante y se enciende ese círculo en el mapa de Zeus; Zoe aplaude. Zoe: «¡Muy bien! ¡{La manzana} volvió a su lugar!». Si quedan objetos, Zeus nombra el siguiente que espera.

**Error:** el objeto rebota suavemente a la fila de espera. Zeus: «¡Casi! Vamos a recordar dónde estaba.». Al 2.º error con ese objeto, su círculo correcto late una vez, sutil (ayuda automática). No se pierde lo ya colocado.

**Ayuda visual:** el mapa de Zeus se agranda 2 s y muestra la silueta del objeto que brilla en su círculo.

| Desafío | Objetos | Círculos | Disposición en la manta |
|---|---|---|---|
| 1 | 2 | 2 | izquierda – derecha, muy separados |
| 2 | 3 | 3 | izquierda – centro – derecha |
| 3 | 3 | 3 | **triángulo** (arriba izquierda, abajo centro, arriba derecha): más diferenciados, no en línea |
| 4 | 4 | 4 | las 4 esquinas de la manta (2 × 2) |

Distancia mínima entre centros de círculos: 260 px del mundo. El orden de la fila de espera nunca coincide con el original (permutación sin puntos fijos).

### 23.7 Actividad 4 — ¡Recuerda el Orden del Picnic! (memoria secuencial)

No se busca intruso, ni ausente, ni lugar: importa **qué llegó primero, después y al final**.

**Escenario.** Una **preparación mágica** junto a la mesa de picnic grande: Zoe con una **cesta especial** de mimbre con tapa, Zeus junto a la mesa; en el fondo frutas que saltan en un frutero, platos, guirnaldas de banderines. Sobre el mantel, **ranuras de secuencia** grandes (240 px) unidas por un caminito de flechas de izquierda a derecha; cada ranura lleva arriba **1, 2 o 3 puntitos** (sin números escritos). Reacciones propias: la cesta se ilumina por dentro cada vez que un objeto entra o sale; los banderines ondean más fuerte con cada acierto; al completar la secuencia sale un surtidor de estrellas de la cesta.

**Fases:**

1. **Presentación.** Zoe: «¡Mira lo que llega primero, después y al final!». Los objetos llegan **de uno en uno** al centro, se quedan grandes `juego.secuenciaMs` (3000) y Zoe los nombra con la palabra de orden: «Primero… la manzana. Después… la pelota. Y al final… ¡la galleta!». Cada uno llega con un efecto distinto (cae del cielo con paracaídas de hoja, rueda, sale de una flor) pero termina quieto y entero antes de nombrarlo.
2. **Ocultamiento.** Cada objeto entra en la cesta en el mismo orden; la cesta se cierra con su tapa (`tapa`); aparecen las ranuras vacías; Zeus hace `sorpresa`. Zoe: «¡Ahora vamos a recordar qué apareció primero!».
3. **Reconstrucción.** Los mismos objetos salen de la cesta a una **bandeja** abajo, en orden distinto al original. El niño los coloca en las ranuras: arrastrar, o tocar objeto y luego ranura. Se valida **por ranura**: el objeto debe ser el de esa posición. El niño puede empezar por cualquier ranura.

**Acierto por objeto:** encaja, la ranura se enciende con el color del objeto. Zoe: «¡Lo recordaste! ¡{La manzana} fue primero!» / «¡{La pelota} fue después!» / «¡Y {la galleta} al final!». **Secuencia completa:** las ranuras se encienden de izquierda a derecha con una melodía de 3 notas (`campanita`), Zoe y Zeus celebran, la cesta se abre y salen estrellas.

**Error:** el objeto vuelve suavemente a la bandeja; lo ya colocado se queda. Zoe: «¡Vamos a mirar otra vez! ¡Podemos hacerlo juntos!» y se enciende el botón de ayuda con un latido (no se repite solo).

**Ayuda visual = ver otra vez:** la cesta se abre y la secuencia se repite completa, con la misma voz, sobre las ranuras (los ya colocados se quedan); luego vuelve la bandeja.

| Desafío | Largo | Tiempo por objeto | Condición |
|---|---|---|---|
| 1 | 2 | 3000 ms | Objetos muy distintos |
| 2 | 2 | 3000 ms | Imágenes nuevas, ninguna del desafío 1 |
| 3 | 3 | 3000 ms | — |
| 4 | 3 | 2400 ms (`juego.secuenciaRapidaMs`) | Solo baja el tiempo; el largo no sube |

### 23.8 Aleatoriedad (`reglas.js`)

`ReglasPicnic.sortear(actividad, desafio, previo)` devuelve el desafío listo para la escena (`objetos`, `respuesta`, `opciones`, `posiciones`, `orden`) y `ReglasPicnic.validar(desafio, gesto)` dice `acierto | error | fin` por **ids**, nunca por nombres visibles. Condiciones que comprueba `docs/reglas.test.js` (10 000 partidas):

- La respuesta correcta siempre pertenece al conjunto mostrado (actividades 2, 3 y 4) o es el único objeto nuevo (actividad 1); el intruso nunca estuvo guardado.
- No se repite el mismo conjunto de objetos en dos desafíos seguidos, ni la misma respuesta.
- Desafíos 1-2: ningún par de `juego.parecidos` en pantalla a la vez (salvo el desafío 1 fijo de la actividad 1). Desde el 3: nunca dos parecidos como únicas opciones.
- Actividad 2: las 2 opciones falsas no estuvieron en la mesa; el hueco cambia de posición respecto al desafío anterior.
- Actividad 3: la fila de espera es una permutación sin puntos fijos; los círculos respetan la distancia mínima y caben en el área visible.
- Actividad 4: la bandeja nunca muestra el orden correcto; largo ≤ 3.
- Todos los objetos y opciones caen dentro del rectángulo visible del mundo con el tamaño mínimo del § 23.2.
- Desafío 1 de la actividad 1 es siempre el original (manzana, pelota, carro + oso); solo se baraja el orden de la fila.

Cada desafío lleva un `respaldo` fijo en `config.json` por si el sorteo no encuentra combinación en 50 intentos.

Tiempos mínimos de memoria (`juego.memoriaMs`): actividad 1 = 7000 (como el original), actividad 2 = 6000, actividad 3 = 6000, actividad 4 = largo × `secuenciaMs`. En todos se alarga hasta que termina la voz + `margenMemoriaMs`. El perfil de inclusión no los toca (van en `juego`, no en `accesibilidad`).

### 23.9 Demos

Una demo automática al empezar **cada** actividad, con la mano de `tutorial/` y los objetos de práctica (gorra, cuchara, zapato). Bloquea el input (`body.demo-lock`), dura ≤ 15 s, tiene botón Omitir con el mismo aspecto que el de la intro, y **no revela respuestas de la partida** (otros objetos). La mano primero se equivoca una vez y luego acierta, para mostrar que equivocarse no castiga.

| Actividad | Demo |
|---|---|
| 1 | Gorra y cuchara entran a la mochila; se cierra y salta; sale con el zapato; la mano toca la gorra (vibra), luego el zapato (se va en globo) |
| 2 | Gorra, cuchara y zapato en los platos; servilleta; falta la cuchara; la mano toca la tarjeta del zapato (vuelve) y luego la de la cuchara (vuelve a su plato) |
| 3 | Gorra a la izquierda y zapato a la derecha; la mariposa los mueve; la mano arrastra la gorra al círculo de la derecha (rebota) y luego al de la izquierda (encaja) |
| 4 | Llegan gorra y luego zapato; entran a la cesta; la mano pone el zapato en la ranura 1 (vuelve) y luego la gorra en la 1 y el zapato en la 2 |

### 23.10 Escena final

Al completar las cuatro actividades (no antes; si una actividad queda sin función en `RETOS`, la serie se corta y no se llenan insignias de más, como hoy):

1. El parque se ilumina (luz dorada de tarde, motas de luz más densas, las flores de toda la pantalla se abren a la vez).
2. Zoe y Zeus caminan al centro, junto al mantel.
3. Las 4 insignias bajan de la guirnalda y se colocan sobre un **álbum mágico** abierto en el mantel, una por página, con un «pop» cada una.
4. La mochila se abre y salen estrellas, flores y globos de colores.
5. Zoe y Zeus celebran (saltan, aplauden, bailan) 4 s.
6. Zoe: «¡Lo hiciste genial! ¡Recordaste todos los objetos de nuestro picnic!»
7. Después, `#final` compartido con el botón grande de volver a jugar (Sí recarga, No vuelve).

`niveles[0].cierre.texto` pasa a ser esa frase.

### 23.11 Cambios en `config.json`

- `retos` sigue siendo la lista de actividades (4 entradas, ids `intruso`, `quien-se-escondio`, `cambiaron-de-lugar`, `orden-del-picnic`), cada una con `etiqueta`, `nombre`, `foco`, `color`, `insignia`, `voces` (plantillas con `{objeto}`, `{articulo}`, `{pronombre}`) y `desafios` (4 entradas con cantidad, tiempos y `respaldo`). El desafío 1 de `intruso` conserva `guardados`/`intruso` y las voces exactas.
- `juego` suma `catalogo`, `parecidos`, `practica`, `margenMemoriaMs`, `secuenciaMs`, `secuenciaRapidaMs` y `memoriaMs` por actividad.
- Se quita `pendiente: true` de `quien-se-escondio` al implementarla.

### 23.12 Comprobación

- `node docs/reglas.test.js` sin fallos.
- En el navegador, 1280 × 720 y tableta horizontal (1024 × 768): las 4 demos; los 16 desafíos completos; en cada actividad al menos un error, la ayuda visual, «escuchar los nombres» y «repetir»; arrastre **y** tocar-tocar en actividades 3 y 4; insignias y puntitos; escena final; consola sin errores (salvo los 404 de `/juegos/tts`).
- Pruebas rápidas: `?actividad=N`, `?desafio=N`, `?sindemo=1`, `?final=1` y el gancho `window.__picnic`. Si el panel del navegador baja a 2 fps, bombear `__pedniaPhaserGame.loop.step` con `setInterval`.
- Ningún objeto menor de 120 px ni fuera del área visible; nada se oculta antes de que termine la voz.
