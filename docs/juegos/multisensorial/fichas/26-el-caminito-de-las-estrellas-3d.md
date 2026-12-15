# 26 · El Caminito de las Estrellas 3D (Multisensorial, Memoria visual, 3-4 años)

Paquete: `public/catalogo_juegos/Multisensorial/MemoriaVisual/ElCaminitoDeLasEstrellas/` (fila `el-caminito-de-las-estrellas`, id 390, ambiente 9, eje 12, temática 13, módulo 10). El paquete viejo (PNG, mochila, globos, una sola ronda de «¿qué cambió?») **se rehace desde cero en su sitio**: se conservan la carpeta y el slug. El nombre visible pasa a ser «El Caminito de las Estrellas 3D».

Las reglas comunes están en `docs/juegos/polimotor/estructura.md`. Esta ficha dice solo lo propio del juego. El enunciado del usuario (2026-12-10) se tituló «Polimotor». El juego vive en Multisensorial porque ahí están su fila de la BD y la temática Memoria visual. De Polimotor se toman los módulos comunes (`Polimotor/comun/`) y el motor three.js de referencia.

## 1. Qué trabaja

- **Habilidad:** memoria de trabajo secuencial básica. El niño observa una secuencia de **exactamente dos** elementos, la retiene unos segundos y la reproduce **en el mismo orden**.
- **Historia:** Zeus quiere llegar al picnic y necesita ayuda para cruzar el caminito mágico. Cada paso acertado lo acerca al mantel.
- **Edad y gestos:** 3-4 años, solo PC y tableta horizontal. Solo se toca: nada de arrastrar ni de gestos precisos (pedido del enunciado). Cada objeto que se toca mide como mínimo unos 150 px en el mundo y se detecta con una caja de toque más grande que el dibujo (§ 16 de la estructura).
- **Ritmo:** sin tiempo límite, sin velocidad creciente y sin vidas. La dificultad sube con cambios pequeños en los estímulos y en los escenarios.

## 2. Referencia técnica (three.js)

| Referencia | Qué se toma |
|---|---|
| **El Toque Mágico 3D** (`Multisensorial/MemoriaVisual/ElToqueMagicoQueCambio/`, ficha 25), hermano directo | Cascarón (`index.html`) y orden de bibliotecas. Partida en una sola escena three.js (`escena3d.js` + `modelos3d.js`) con Zoe y Zeus GLB dentro de la escena, de modo que hay un solo renderer. Bus de eventos `emitir`/`oyentes`. Mini-motor de tweens con Promise y respaldo por tiempo (`animar`, `elastico`, `suave`). Vectores, matrices y colores temporales compartidos (`V1`, `M4`, `COL`…). Texturas horneadas en canvas (`texCielo`, `texPasto`, `texMadera`). Reservas fijas de partículas y de confeti (`CONF` de 240). Respeto de `prefers-reduced-motion`. Ganchos de prueba (`?nivel=N&sindemo=1`, `?final=1`, `window.__…`, `Escena….probar.diag()`). |
| **El Tren de Colores** (`Polimotor/TrenColoresViasMagicas/escena-tren.js`) | Calidad adaptable: pixel ratio ≤ 1,5 en PC y ≤ 1,25 en tableta, sin antialias en tableta, y bajada sola si faltan cuadros. Kit low-poly de `public/assets/modelos` cargado una vez y dibujado con `InstancedMesh` por material. `setAnimationLoop` con respaldo por `setInterval`. Rayo de la cámara para el puntero. |
| **El Cofre de Cristal** | Flujo de `script.js`, voces en cola, demo con `PedniaOmitirDemo` y mano de `PedniaTutorial`. |

Archivos del paquete:

```
index.html             cascarón copiado del Toque Mágico (botones comunes intactos)
config.json            textos, voces, catálogo de dibujos, niveles, tiempos y respaldos
style.css              globo, progreso, zona de ayuda, letrero de nivel (color sólido)
script.js              flujo: niveles, ítems, voces, ayuda, progreso, final
reglas.js              ReglasCaminito: sorteo y validación del orden (sin DOM, se carga en Node)
escena3d.js            EscenaCaminito: renderer, cámara, 4 mundos, rayo, partículas, animaciones
modelos3d.js           piedras, dibujos en relieve, huellas, bosque, picnic, cesta y medalla
sonidos.js             SonidosCaminito: dings, saltos, pum-pum y fanfarria con Web Audio
caminito-estrellas.svg ícono (§ 17)
docs/reglas.test.js    miles de partidas: 2 pasos, sin repeticiones, todos los ítems varían
```

Los archivos viejos (`retos.js`, `sfx.js`, `img/`, `docs/requerimientos.md`) no vuelven. Ya están borrados en el árbol de trabajo.

## 3. Mundo 3D y ambientación

Toda la partida es un pequeño mundo 3D vivo y cálido. Nunca es una pantalla vacía con tres objetos flotando. La cámara es fija, con un FOV bajo (unos 34°) y algo elevada para que el camino se lea de izquierda a derecha: Zeus empieza a la izquierda y el mantel está a la derecha. Al pasar de un nivel a otro, la cámara viaja con suavidad al mundo siguiente, de modo que se ve un solo jardín que crece.

**Elementos fijos del jardín** (se reutilizan con `InstancedMesh`): césped estilizado (plano con textura horneada y matas instanciadas que se mecen), árboles redondeados, arbustos, flores pequeñas, piedritas, hongos de fantasía y mariposas. Al fondo, en el extremo derecho, están el **mantel de picnic** (doblado al principio) y la **cesta con frutas**.

**Personajes:**
- **Zeus** (`assets/modelos/nino.glb`) es la pieza del juego: espera al inicio del camino, mira el objeto que se ilumina (gira la cabeza o el torso hacia él) y salta de piedra en piedra. Por eso **se queda en escena en los 4 ítems de cada nivel** (ver § 11).
- **Zoe** (`assets/modelos/nina.glb`) es la guía. Entra en el ítem 1 de cada nivel, se ubica en el lateral izquierdo delante, gesticula mientras habla y sale caminando. En los ítems 2 a 4, su voz y el globo de texto bastan.
- El salto de Zeus es un arco por código (altura de unos 0,6 m y 0,55 s) con agachada antes y rebote al caer. Si el GLB trae un clip de salto, se usa y se apagan los demás clips. Si no, el arco se hace sobre «Quieto». Para caminar se usa el clip «Caminar», con un solo clip activo a la vez (§ 9).

**Reacciones del entorno** (todas suaves y sacadas de las reservas fijas):

| Momento | Reacción |
|---|---|
| Se ilumina una piedra u objeto | aro de luz dorada (un sprite aditivo, no una luz real), el objeto sube unos 8 cm y late, y salen de 10 a 14 chispas doradas |
| Zeus salta | el césped cercano se inclina (onda que recorre las matas por distancia) y sale una nubecita de polvo mágico al caer |
| Secuencia correcta | las flores cercanas se abren, el fondo toma luz verde de 2 a 3 s y las mariposas se desvían hacia Zeus |
| Error | la piedra tocada hace un rebote elástico, el fondo toma un naranja suave de 2 s y Zeus queda tranquilo |
| Cierre de nivel | todo el fondo se acelera (mariposas, nubes, luces) y se ilumina la insignia del nivel |
| Final | el mantel se despliega, la cesta brilla, las estrellas del jardín parpadean y cae confeti |

## 4. Estructura de la experiencia

```
portada «¡Empecemos!» → intro 3D (Zoe: «¡Zeus quiere llegar al picnic! Ayúdalo a recordar el caminito mágico.»)
  → edad (3-4 años)
  → por cada nivel:
      letrero «NIVEL n» (color sólido) + viaje de cámara al mundo
      Zoe y Zeus entran; demo automática con objetos de práctica (botón Omitir)
      por cada ítem (4):
        1. preparación      se acomodan las piedras u objetos sorteados; Zeus al inicio
        2. muestra          paso 1 se ilumina → pausa → paso 2 se ilumina (Zeus mira cada uno)
        3. observación      breve calma con todo apagado (≈1 s)
        4. luces apagadas   todo vuelve a su aspecto normal
        5. turno del niño   «¡Ahora es tu turno!»; se activa el toque
        6. avance           cada acierto: Zeus salta; al segundo llega a la meta del ítem
        7. refuerzo         voz de acierto + reacción del jardín
      cierre del nivel (insignia y voz corta) y paso automático al siguiente
  → celebración final (mantel, cesta, medalla 3D) → cortinas «¿Quieres jugar nuevamente?»
```

- **Hay dos cosas distintas que no se deben confundir:**
  - La **demo** enseña *cómo se juega*. Es automática, va al empezar cada nivel y usa objetos de práctica.
  - La **muestra** es el estímulo de cada ítem: la secuencia que el niño debe recordar.
- Durante la muestra y la observación, el toque está bloqueado y **no se habla encima de los dings**. La voz va antes de la muestra («¡Mira con atención!») o después («¡Ahora es tu turno!»), nunca a la vez.
- Tiempos de partida (en `config.json`, `juego.tiempos`): cada elemento brilla 1300 ms; entre el paso 1 y el paso 2 hay 600 ms; la observación final dura 900 ms. No cambian dentro del juego: no hay aceleración.

## 5. Niveles

### Mecánica distinta sin dejar de tocar

El enunciado limita la interacción a tocar, porque es para 3-4 años y no admite arrastre ni precisión. Pero la § 7 de la estructura pide una mecánica distinta en cada nivel y en cada hermano de la serie.

Gestos que ya usan los hermanos de Memoria visual:
- **Picnic:** tocar una tarjeta, levantar la servilleta, arrastrar a círculos, ordenar en ranuras.
- **¿Quién se escondió?:** tocar la hoja, sacudir el arbusto, llevar por el caminito, trazar una cinta.
- **Toque Mágico:** tocar, mantener, frotar, deslizar.

Por eso cada nivel cambia **qué se recuerda y cómo se muestra** la secuencia, y el nivel 2 cambia además el gesto por uno que la serie no usa (doble toque):

| Nivel | Qué se recuerda | Cómo se muestra | Gesto |
|---|---|---|---|
| 1 · El Caminito Mágico (original) | qué **dibujos** y en qué orden, con las piedras en fila | la piedra se ilumina y el dibujo crece | **tocar** la piedra |
| 2 · Las Huellas de Zeus | qué **huellas** pisó un animalito y en qué orden | un animalito de luz pasa saltando y deja su huella brillando | **doble toque** («¡pum, pum!»): pisar la piedra como Zeus |
| 3 · Las Luces del Bosque | **dónde** se encendieron dos luces, con los objetos repartidos por el bosque en distintas profundidades | solo un destello y un ding, sin voz que nombre | **tocar** el objeto que guarda la luz |
| 4 · El Picnic de los Recuerdos | **qué objetos** mostró Zoe, que después aparecen **en otro lugar** del mantel entre distractores | Zoe levanta cada objeto sobre la cesta y luego todo se mezcla | **tocar** el objeto; Zeus lo lleva al mantel |

Así la serie cubre cuatro caras de la memoria secuencial: dibujo en un lugar fijo, rastro de un movimiento, posición en el espacio e identidad sin pista de lugar. Tocar se repite en los niveles 1, 3 y 4 por pedido expreso del enunciado. Ver § 11.

### Nivel 1 — El Caminito Mágico (mecánica original)

- **Escenario:** jardín de picnic. Camino corto de **3 baldosas grandes de piedra** separadas, con el mantel doblado y la cesta al otro extremo, árboles redondeados a los lados, flores, arbustos, mariposas, piedritas y hongos.
- **Piedras:** cada una lleva un dibujo grande en relieve (modelo 3D plano y extruido, con contorno oscuro y colores contrastantes). Catálogo del nivel: **flor, estrella, manzana**, luna, corazón y sol. En cada ítem se sortean 3 dibujos.
- **Muestra:** la piedra del paso 1 se eleva, se enciende un aro dorado, el dibujo crece un 15 %, salen chispas, suena el ding 1 y Zeus mira hacia ella. Después ocurre lo mismo con el paso 2 y el ding 2, que suena una quinta más alto. En los ítems 1 y 2, cuando termina la muestra y antes del turno, Zoe dice: «¡Para ayudar a Zeus, toca primero {el paso1} y luego {el paso2}!». La voz nombra los dos pasos como parte del estímulo (doble codificación, adecuada a 3-4 años). En los ítems 3 y 4 solo dice «¡Mira con atención!» antes de la muestra, sin nombrar.
- **Turno:** las luces se apagan. Al tocar el paso 1 correcto: brillo dorado, el dibujo se abre (la flor despliega pétalos, la estrella destella, la manzana gira), Zeus salta a esa piedra, salen partículas y suena la confirmación. Al tocar el paso 2: la piedra se ilumina y Zeus da un segundo salto y **llega al extremo del camino**, con una pequeña animación de éxito.
- **Acierto:** Zoe dice «¡Muy bien! ¡Recordaste el caminito!» y Zeus, «¡Llegué al picnic!». La tercera piedra (el distractor) nunca reacciona mal.
- **Entre ítems:** Zeus vuelve saltando al inicio y las piedras cambian de dibujo con un giro (no hay pantalla nueva).
- **Respaldo** (ejemplos del enunciado): Flor → Estrella · Manzana → Flor · Estrella → Manzana · Flor → Manzana, siempre con flor, estrella y manzana en escena.

### Nivel 2 — Las Huellas de Zeus

- **Escenario:** el jardín se vuelve un sendero mágico más dinámico: césped con florecitas, mariposas que rodean el sendero, un **árbol mágico** que brilla cada vez que Zeus avanza y un **puentecito** decorativo al fondo. El camino tiene 3 piedras con huellas de animales grabadas.
- **Catálogo de huellas:** **conejo, pato, oso**, gato, gallina y perro. Cada huella es una forma clara y distinta: el conejo con dos óvalos largos, el pato con tres dedos palmeados, el oso con almohadilla grande y cinco dedos, el gato con almohadilla y cuatro dedos, la gallina con tres rayas y el perro con almohadilla y uñas. Junto a cada huella aparece la carita del animal, para nombrarlo.
- **Muestra:** un animalito de luz (del mismo animal que la huella) entra por la izquierda y salta a la piedra del paso 1. La huella se enciende con un «pum» suave y polvo dorado. Luego salta a la del paso 2, que se enciende igual, y el animalito se va por el puente. Zeus mira cada pisada.
- **Turno:** el niño **pisa con doble toque** cada piedra en el orden visto. El primer toque ilumina media huella y deja un aro que espera; el segundo, dentro de 700 ms (ventana generosa), completa la pisada. Con un solo toque, la huella queda medio encendida y, a los 2 s, el globo dice «¡Pisa dos veces, pum, pum!» sin contarlo como error. Primer paso correcto: Zeus hace un salto pequeño. Segundo paso: Zeus avanza a una zona nueva del jardín (la cámara lo sigue un poco y el árbol mágico brilla).
- **Respaldo:** Conejo → Pato · Oso → Conejo · Pato → Oso · Conejo → Oso.

### Nivel 3 — Las Luces del Bosque

- **Escenario:** bosque mágico nocturno, alegre y seguro: cielo azul profundo con estrellas, luna sonriente, troncos redondeados, hongos que brillan apenas y luciérnagas lentas. No hay sombras duras ni nada que asuste.
- **Objetos que guardan luz:** **seta luminosa, flor azul brillante, farol con luciérnaga, piedra mágica**, campanita de cristal y caracola. En cada ítem hay **4 objetos repartidos** en 6 lugares posibles a distintas alturas y profundidades (no en fila). En reposo, todos brillan igual de poco, para que el brillo no delate cuál fue.
- **Muestra:** el objeto del paso 1 hace un destello intenso y breve, con ding y su animación propia: la seta se esponja, la flor se abre, la luciérnaga revolotea en el farol y la piedra flota. Le siguen un intervalo y el paso 2. **Sin voz que nombre**: es memoria visual de posición. El globo solo dice «¡Mira dónde se encienden!».
- **Turno:** se toca cada objeto en orden. Con la secuencia completa, un **sendero de partículas doradas** une las dos luces y Zeus lo recorre; el bosque enciende lucecitas decorativas (guirnaldas en los árboles).
- **Respaldo:** Seta → Flor azul · Farol → Piedra mágica · Flor azul → Farol · Piedra mágica → Seta.

### Nivel 4 — El Picnic de los Recuerdos

- **Escenario:** el picnic mágico al final del camino: el mantel grande extendido a medias, la cesta abierta, flores, frutas y una mesita baja.
- **Objetos:** **manzana, pera, estrella decorativa, flor, taza de picnic**, banano, galleta y jarrita. En cada ítem hay **5 objetos** en el mantel.
- **Muestra:** Zoe saca de la cesta el objeto del paso 1 y lo sostiene en alto con un brillo dorado. Lo guarda y saca el del paso 2. Después los 5 objetos aparecen sobre el mantel en **lugares sorteados que no coinciden** con la cesta. El niño debe recordar *cuáles* y *en qué orden*, no dónde estaban. Los ítems 2 a 4 sin Zoe: los objetos salen solos de la cesta, flotando.
- **Turno:** al tocar el objeto correcto, Zeus lo lleva al **plato de Zeus** en el centro del mantel, el mantel se ilumina y salen partículas festivas. El segundo objeto completa la merienda y Zoe anima: «¡Muy bien! ¡Lo recordaste!».
- **Respaldo:** Manzana → Taza · Flor → Pera · Estrella → Manzana · Taza → Flor.
- El ítem 4 de este nivel termina con la **celebración final** (§ 8).

## 6. Sorteo (`reglas.js`, `ReglasCaminito`)

Ningún ítem es fijo. Los 16 ejemplos del enunciado son el `respaldo` de cada ítem en `config.json` (§ 8 de la estructura).

- Cada ítem produce `{ opciones: [ids…], lugares: […], secuencia: [paso1, paso2] }` con **`secuencia.length === 2` siempre** y `paso1 !== paso2`.
- Las opciones salen del catálogo del nivel: 3 en los niveles 1 y 2, 4 en el 3 y 5 en el 4. Las dos de la secuencia están siempre entre ellas.
- Dentro de un nivel, el par ordenado no se repite, y dos ítems seguidos no empiezan por el mismo objeto ni ponen el paso 1 en el mismo lugar.
- Dentro de un nivel, los objetos de la secuencia no se repiten mientras queden libres en el catálogo.
- Los lugares se sortean en cada ítem: en los niveles 1 y 2, el orden de las 3 piedras en el camino; en el 3, 4 de los 6 puntos del bosque; en el 4, 5 de 7 puntos del mantel. Los lugares nunca dejan los dos pasos de la secuencia en orden de lectura en más de 2 de los 4 ítems, para que el niño no aprenda «izquierda y luego derecha».
- **Dificultad suave dentro del nivel** (un solo factor a la vez):
  - ítems 1 y 2: la voz nombra los pasos en la muestra (solo en los niveles 1 y 2);
  - ítem 3: muestra sin nombres;
  - ítem 4: un distractor parecido al paso 1 (otra flor o un oso más pequeño), dentro del catálogo.
  - Nunca más de 2 pasos ni menos tiempo.
- Los objetos de práctica de la demo **no salen nunca** en la partida.
- `validar(item, tocados)` devuelve `acierto` si el toque coincide con `secuencia[tocados.length]` y `completo` al segundo paso. Si no coincide, devuelve `error`.
- **Prueba:** `node docs/reglas.test.js`, con 5000 partidas y 0 fallos. Comprueba los 2 pasos, que no se repiten pares, el primer objeto ni el lugar del paso 1 en ítems seguidos, que hay al menos 8 pares ordenados distintos por ítem en 500 sorteos, que los objetos de práctica no salen en la partida y que los respaldos son válidos.

## 7. Errores y ayuda

- **Error en el paso 1:** la piedra u objeto tocado hace un rebote elástico, no hay sonido agresivo (un «bup» grave y suave) y Zeus queda quieto, sonriendo. Zoe da una pista amable: «¡Vamos a recordar! Primero una piedra y después la otra.».
- **Error en el paso 2:** el paso 1 **se conserva**: Zeus se queda sobre la primera piedra y solo se reintenta el segundo paso. Es la forma de no perder el progreso de golpe.
- **Dos errores en el mismo ítem:** Zoe dice «¡Vamos a mirar otra vez!», Zeus vuelve saltando al inicio y la **muestra se repite** completa, con el mismo par. Luego el niño reintenta desde el paso 1.
- **Inactividad** (`juego.ayudaMs` = 12000, si `ayudaAutomatica`): las piedras laten todas a la vez, sin señalar cuál es la correcta, y el globo repite «¡Ahora es tu turno!».
- **Zona de ayuda** (abajo a la izquierda, § 10 de la estructura):
  - **oreja:** repite la instrucción;
  - **ojo, «ver otra vez»:** repite la muestra del ítem. Se puede usar sin castigo: no cuenta como error y la regla de «dos errores» vuelve a cero.
- No hay pantalla de fracaso, no se reinicia el nivel y no hay temporizador.

## 8. Celebración final

Tras los 16 ítems:
1. Zeus llega al mantel. Zoe entra caminando y ambos van al centro.
2. Entre los dos **despliegan el mantel**: una animación de un plano subdividido que se desdobla.
3. La **cesta se abre** y salen frutas de colores que saltan al mantel.
4. Suena una música festiva breve (unos 4 s, con Web Audio o el `audios.cierre` del ambiente) y caen confeti y estrellas (reserva `CONF`).
5. **Medalla 3D** grande y dorada: un disco con bisel, cinta y textura horneada con el texto **«SUPERDETECTIVE DE LA MEMORIA»**. Aparece desde el centro de la pantalla (escala de 0 a 1 con rebote), gira 1,5 vueltas, emite un brillo dorado (sprite aditivo) y **se detiene de frente** para que el texto se lea.
6. Zoe dice «¡Lo lograste! ¡Recordaste todos los caminos mágicos!» y Zeus, «¡Eres un superdetective de la memoria!».
7. Después, las cortinas de `final/final.js`.

La medalla es una recompensa y no un resumen: no repasa aciertos ni muestra puntajes (§ 13 de la estructura).

## 9. Voces (`config.json`)

| Clave | Voz | Texto |
|---|---|---|
| `intro` | Zoe | ¡Zeus quiere llegar al picnic! Ayúdalo a recordar el caminito mágico. |
| `muestraNombrada` (niveles 1 y 2, ítems 1 y 2) | Zoe | ¡Para ayudar a Zeus, toca primero {el paso1} y luego {el paso2}! |
| `muestra` | Zoe | ¡Mira con atención! |
| `muestraBosque` | Zoe | ¡Mira dónde se encienden! |
| `turno` | Zoe | ¡Ahora es tu turno! |
| `paso1` | Zoe | ¡Eso es! ¿Y después? |
| `acierto` | Zoe | ¡Muy bien! ¡Lo recordaste! |
| `aciertoN1` | Zoe + Zeus | ¡Muy bien! ¡Recordaste el caminito! / ¡Llegué al picnic! |
| `avance` (al pasar al ítem siguiente) | Zoe | ¡Zeus está más cerca! |
| `error` | Zoe | ¡Vamos a recordar! Primero una piedra y después la otra. |
| `ayuda` | Zoe | ¡Vamos a mirar otra vez! |
| `dobleToque` | Zoe | ¡Pisa dos veces, pum, pum! |
| `final` | Zoe + Zeus | ¡Lo lograste! ¡Recordaste todos los caminos mágicos! / ¡Eres un superdetective de la memoria! |

- Las plantillas `{paso1}`, `{el paso1}` y `{Paso1}` usan el artículo correcto del catálogo (`la flor`, `el oso`…).
- La voz **nunca suena durante la muestra** ni encima de un ding: la cola de voces espera al fin de la muestra, con un tope.
- La música de fondo baja mientras se habla (`comun/volumen.js`).
- `audios.tema` es `"multisensorial"` y el fondo es `sounds/fondo_multisensorial.wav`.

**Sonidos** (`sonidos.js`, Web Audio, sin archivos nuevos):
- ding 1 y ding 2 (el segundo una quinta más alto, para que el oído también recuerde el orden);
- confirmación cálida, salto (un «boing» corto) y «pum» de pisada;
- «bup» suave de error, campanitas del bosque y fanfarria breve del final.

## 10. Demo automática (al empezar cada nivel)

Siempre automática, con el botón Omitir común (`PedniaOmitirDemo`) y la entrada del niño bloqueada (§ 10 de la estructura). Usa **objetos de práctica que no salen en la partida**:

| Nivel | Práctica |
|---|---|
| 1 | piedras con **hoja, nube y caracol** |
| 2 | huellas de **ratón, rana y pollito** |
| 3 | **luna de papel, cristal rosado y semilla brillante** |
| 4 | **cuchara, servilleta y uvas** |

La demo hace su propia muestra con los objetos de práctica. Luego la mano de `PedniaTutorial` **se equivoca una vez**: toca el distractor, que hace el rebote amable, y Zoe da la pista. Después toca los dos pasos en orden (en el nivel 2, con el doble toque marcado por dos círculos) y Zeus salta. Nunca toca ni señala objetos de la partida.

## 11. Decisiones frente a las reglas generales

El enunciado pide algunas cosas que chocan con reglas que el usuario ya fijó (`estructura.md` § 21). Quedan así:

| Enunciado | Regla | Decisión |
|---|---|---|
| Escribir la especificación en `estructura.md` | § 18 y § 21.10: ese archivo es general y lo propio va en la ficha | Va en esta ficha 26, enlazada desde el README de fichas. `estructura.md` no cambia. |
| 16 secuencias fijas | § 8 y § 21.3: todos los ítems son variables | Las 16 secuencias quedan como `respaldo`. En la partida se sortean con su **forma** (2 pasos, mismo catálogo). |
| Tocar en los 4 niveles | § 7: mecánica distinta por nivel y por hermano | Cada nivel cambia qué se recuerda y cómo se muestra, y el nivel 2 usa el doble toque. No se pasa a arrastrar porque el enunciado lo prohíbe para esta edad. **Aceptado por el usuario el 2026-12-10.** |
| Zoe en una esquina durante toda la partida y Zeus en todos los retos | § 9 y § 21.4: los personajes solo entran en el ítem 1 | **Zeus se queda**, porque es la pieza que avanza por el camino y sin él no hay mecánica. **Zoe** sigue la regla: entra en el ítem 1 y en el final; en los ítems 2 a 4 solo hay voz y globo. |
| La voz nombra la secuencia («primero la Flor y luego la Estrella») | § 9: la voz no dice la respuesta antes del gesto | Se nombra solo **durante la muestra** (que es el estímulo) en los ítems 1 y 2 de los niveles 1 y 2. El turno nunca la repite. |
| Barra de progreso de 4 indicadores arriba | § 10: progreso por insignias | Son 4 insignias (piedra, huella, farol y cesta) arriba al centro, con 4 puntitos por ítem debajo, y la carita de Zeus avanza sobre la barra. |
| Botón «repetir demostración» | § 10: zona de ayuda | Es el botón «ver otra vez» (ojo), que repite la **muestra** del ítem. La demo de práctica no se repite. |

## 12. Interfaz

- **Arriba:** la barra de progreso al centro (4 insignias, puntitos y carita de Zeus), sin números ni textos. Los botones comunes de reiniciar y salir quedan arriba a la derecha y no se tocan (§ 14).
- **Centro:** la escena 3D a pantalla completa, con el camino y los objetos en la franja media. Nada los tapa: el globo va arriba a la izquierda, sin cola cuando Zoe no está.
- **Abajo:** a la izquierda, oreja y ojo, grandes y separados; a la derecha, accesibilidad y volumen (comunes). La cámara deja una franja de suelo libre bajo el camino para que los botones no tapen objetos tocables.
- Letrero «NIVEL n» en color sólido (sin degradado) y nubes pequeñas.

## 13. Optimización para tableta

Se aplican las prácticas del Tren de Colores y del Toque Mágico, más estas propias:

- **Un solo `WebGLRenderer`** para todo: partida, personajes y final. La intro 3D compartida libera el suyo antes de que empiece la partida.
- **Pixel ratio:** como máximo 1,5 en PC y 1,25 en tableta. Sin antialias en tableta.
- **Calidad adaptable** con 3 escalones según el promedio de cuadros. El primer escalón reduce las matas de césped instanciadas y las partículas a la mitad. El segundo baja el pixel ratio a 1 y apaga el balanceo de las matas lejanas. Nunca se quitan objetos tocables ni la reacción al niño.
- **Luces:** una hemisférica y una direccional, sin luces dinámicas extra. Los brillos dorados son **sprites aditivos** con textura horneada, no `PointLight`. Las sombras son **simuladas** con discos de sombra bajo cada objeto y personaje, sin shadow maps.
- **Geometrías y materiales compartidos:** una geometría de piedra para las 3 baldosas, con el dibujo como malla aparte. La vegetación, las flores, los hongos y las piedritas van en `InstancedMesh` por material. Los dibujos y las huellas se extruyen una vez al cargar y se guardan en caché por id.
- **Polígonos:** objetos de menos de 1500 triángulos y personajes livianos (`nina.glb` y `nino.glb`). Presupuesto total de la escena: menos de 150 000 triángulos y menos de 120 llamadas de dibujo.
- **Partículas:** reservas fijas de 160 chispas y 240 confeti, que se reciclan sin crear objetos nuevos.
- **Transparencias:** solo los sprites aditivos y el confeti. Las demás superficies son opacas, sin capas transparentes superpuestas.
- **Bucle de animación:** sin `new` dentro del bucle (se usan los vectores temporales compartidos). El rayo se lanza solo al tocar, nunca en cada cuadro. Las cajas de toque son mallas invisibles grandes en una lista aparte.
- **Al cambiar de mundo** se llama a `dispose()` sobre las geometrías, materiales y texturas propias del mundo anterior. Lo compartido (césped, kit y personajes) se conserva.
- `setAnimationLoop` con respaldo por `setInterval`, y toda animación que el flujo espera devuelve una Promise con respaldo por tiempo, porque con la pestaña oculta no hay cuadros.

## 14. Ícono y base de datos

- Ícono `caminito-estrellas.svg`: tres piedras con flor, estrella y manzana que llevan a un mantel, sobre un fondo violeta (`#a855f7`, el color de la fila).
- La fila ya existe (id 390), así que solo hace falta un `UPDATE` de `nombre` («El Caminito de las Estrellas 3D»), `descripcion` e `imagen`. Se hace en la BD local con `php artisan tinker` y en la misma línea de `database/ambientes.sql`. No se crea otro archivo SQL ni se reintegra la base.
- Descripción propuesta: «3-4 años. Memoria secuencial en 3D: recuerda dos piedras y tócalas en orden para que Zeus cruce el caminito, pisa las huellas que dejó el animalito, encuentra dónde se encendieron las luces del bosque y elige los objetos que Zoe mostró para el picnic.»
- No se guardan personajes ni SVG en la BD: Zoe y Zeus son GLB.
- Se avisa al usuario del nombre nuevo: el juego aparece en Multisensorial → Memoria visual, edad 3-4 años (§ 21.8).

## 15. Comprobación

- `node docs/reglas.test.js` sin fallos.
- Con la pestaña visible, a 1280×720 y en modo tableta (1024×768 horizontal):
  - los 4 niveles completos;
  - en cada nivel: un acierto, un error en el paso 1, un error en el paso 2 (el paso 1 se conserva) y dos errores (se repite la muestra);
  - el doble toque y el aviso de un solo toque del nivel 2;
  - el botón «ver otra vez»;
  - las 4 demos y el Omitir;
  - que Zoe entre solo en el ítem 1 y camine sin deslizarse;
  - el cambio de nivel automático, la celebración final con la medalla de frente y las cortinas.
- Capturas de cada mundo en reposo (escenario vivo, nada tapado), durante la muestra, en un acierto y en un error.
- Rendimiento: el diagnóstico (`EscenaCaminito.probar.diag()`) informa de triángulos, llamadas, escalón de calidad y cuadros por segundo. Meta: al menos 45 cuadros por segundo con calidad de tableta.
- Ganchos de prueba: `?nivel=N&item=N&sindemo=1`, `?final=1` y `window.__caminito` con `estado()`, `tocar(id)` y `resolver()`.
- `?v=` subidos, ícono enlazado, BD y `ambientes.sql` al día, y la línea de **Estado** al final de esta ficha.

## Estado

Especificación escrita el 2026-12-10. El mismo día el usuario aceptó los gestos (tocar en los niveles 1, 3 y 4 y doble toque en el 2) y pidió programarla.

**Programado el 2026-12-10**, rehecho en su sitio (`ElCaminitoDeLasEstrellas/`, mismo slug). Se borraron las imágenes y el `docs/requerimientos.md` del juego anterior. Archivos: `config.json`, `reglas.js` (sorteo y validación puros) con `docs/reglas.test.js` (5000 partidas, 0 fallos, 0 respaldos), `modelos3d.js` (piedras, huellas, objetos, mantel, cesta, guirnaldas, medalla), `escena3d.js` (motor del Toque Mágico: un renderer, calidad por tramos, kit low-poly, Zoe y Zeus GLB), `sonidos.js` (Web Audio), `script.js`, `style.css`, `index.html` y `caminito-estrellas.svg`.

Probado en el navegador (servidor estático `juegos-caminito`, puerto 8081, a 1280 × 800):
- **Nivel 1:** demo con objetos de práctica (la mano erra primero en la que no se encendió), Zoe solo en el ítem 1 y sale al acertar, los 4 ítems seguidos y Zeus en la meta.
- **Nivel 2:** el animalito de luz salta a las dos lajas. El doble toque funciona; con un solo toque, a los 2 s suena «¡Pisa dos veces, pum, pum!» y no cuenta como error.
- **Nivel 3:** sendero dorado entre las dos luces y guirnaldas que se encienden.
- **Nivel 4:** salen dos objetos de la cesta y Zeus los lleva a su plato. Con dos errores, lo del plato vuelve a la cesta y se repite la muestra.
- **Botón del ojo:** repite la muestra y vuelve a abrir el turno, sin contar como error.
- **Final:** mantel, cesta y frutas, medalla 3D legible, voces de Zoe y Zeus y cortinilla.
- **Consola:** sin errores propios; solo los 404 de `/juegos/tts`, que el servidor estático no tiene.

Cambios respecto a la ficha:
- **Zoe:** se para adelante a la derecha. A la izquierda la cámara la dejaba fuera de cuadro.
- **Progreso:** el avatar es una estrella y no una carita de Zeus, porque los personajes van siempre en 3D.
- **Árbol mágico:** más bajo, para que la copa entre en cuadro.
- **Bosque nocturno:** más claro, con objetos más grandes y un brillo suave permanente.
- **Picnic:** la cesta queda más cerca y el objeto que sale es más grande.

BD: `UPDATE` hecho en local (nombre, descripción e imagen) y en la misma línea de `database/ambientes.sql`.

**Escenarios rehechos el 2026-12-10.** El usuario dijo que el escenario se parecía mucho al del Toque Mágico 3D. Era cierto: el cielo, el pasto, los árboles (ceiba, mango, girasol) y hasta las coordenadas eran los del parque del Toque. Ahora cada mundo es un paisaje propio:
- **Nivel 1, valle al atardecer:** cielo violeta y naranja con el sol bajo, cordillera, pasto dorado, palmas, cañaguates amarillos, cardones, vaca y burro.
- **Nivel 2, orilla del río:** arena con conchitas, río ancho con peces que saltan y salpican, garza, pato, iguana, palmas, el puentecito y un cañaguate mágico que brilla.
- **Nivel 3, noche en el cerro:** luna sonriente, estrellas fugaces y una constelación que se va uniendo con cada acierto. Las guirnaldas cuelgan de farolas, y hay cardones y cañaguates en sombra.
- **Nivel 4, picnic junto al lago:** mantel azul, patos, peces, una cometa de colores y palmas.
- **Final:** el mismo lago al anochecer, con la medalla.

**Marca propia del juego:** los farolitos de estrella a los lados del caminito. Empiezan apagados, cada acierto enciende dos y al ganar el nivel se encienden todos. Reemplazan las flores que se abrían, que venían del Toque.

**Encuadre:** la cámara de los niveles 1 y 3 se inclinó menos para que se vea el cielo. Las flores que se abrían y la utilería del parque del Toque se quitaron.

**Salto corregido (2026-12-10):** Zeus caía a 0,30, pero la piedra encendida subía hasta 0,42, así que se hundía en ella. Ahora la piedra sube como máximo 0,06 y Zeus cae justo sobre su cara (`TOPE_PIEDRA`), delante del dibujo y no dentro de él. Para comprobarlo: `EscenaCaminito.probar.medir()`.
