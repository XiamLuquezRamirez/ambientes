# ¿Qué objeto falta? (Identificación del objeto faltante) — 5 a 6 años

Temática **Observa y recuerda** · Memoria de trabajo visual: evocación del elemento ausente.
Rediseño (2026-12): el cuestionario de «elige el faltante entre 4 tarjetas» pasó a ser un juego con **verbo físico
(arrastrar y encajar)**, **mundo propio**, **4 niveles** y **contenido sorteado en cada partida**.

## Idea del juego

El niño es el **guardián de un lugar** (museo, tienda, cocina o jardín: se sortea). Observa los objetos de la repisa;
se apaga la luz y un **travieso** (fantasma, ratón, cuervo o viento) se lleva uno o dos objetos. Al volver la luz
aparecen huecos con un «?» brillante y, abajo, un **montón de piezas** (8 a 12) entre las que está lo que se llevaron.
El niño **arrastra la pieza que faltaba hasta su hueco**: encaja, el hueco brilla y se enciende una bombilla de la
guirnalda. No hay modal de pregunta ni opciones A/B/C/D.

- **Un error no reinicia nada**: la pieza rebota a su sitio con un «boing», el hueco tiembla y se puede intentar otra
  vez. Tras 3 fallos seguidos, o 11 s sin tocar, el hueco brilla y la pieza correcta salta; la ayuda siguiente muestra
  una mano que lleva la pieza hasta el hueco. Nunca se resuelve sola.
- **El azar no decide la victoria**: lo que falta sale de lo que el niño vio; se gana por atención.
- En la primera ronda, si «Mostrar intro (demostración)» está activo, una mano enseña el gesto (no consume la ronda).

## Niveles (todos en el mismo mundo)

| Nivel | Objetos | Qué pasa | Montón | Parecidos | Rondas |
|---|---|---|---|---|---|
| 1 · Pequeño recuerdo | 3 | falta 1 | 8 | — | 2 |
| 2 · Cuidado con los parecidos | 5 | falta 1 | 10 | 3 (comparten forma, color o uso con lo que falta) | 2 |
| 3 · Se llevó dos | 5 | faltan 2 | 10 | 3 | 2 |
| 4 · Todo cambió | 6 | faltan 2 **y** un cambio: dos objetos intercambian lugar (se arrastran para devolverlos) o uno cambia de color (se pone encima la pieza de su color original) | 12 | 4 | 2 |

Los parámetros viven en `config.json` → `niveles[0].etapas` (id de nivel `"5"`, resoluble por `PedniaEdad`).

**Recompensa visible**: cada ronda ganada enciende una bombilla de la guirnalda (8 en total) y los objetos celebran;
cada nivel completado hace «despertar» el lugar (baja la penumbra inicial, llegan mariposas del diseño, más brillo,
más animación de fondo: globos, vapor, nubes, focos). Al final hay una **gran inauguración** con las 12 piezas
recuperadas en sus peanas, foco, confeti, fuegos artificiales y cartel («¡MUSEO ABIERTO!», «¡TIENDA ABIERTA!»,
«¡A LA MESA!», «¡JARDÍN EN FLOR!»). Luego la victoria compartida con la insignia «Conservador Máster».

## Qué se sortea en cada partida

Todo sale de una **semilla** (`logica.js`, `crearRng`), así que se puede repetir una partida exacta.

| Elemento | Opciones |
|---|---|
| Escenario (fondo, paleta, peanas, bandeja, vida del fondo) | museo, tienda, cocina, jardín (nunca el mismo dos partidas seguidas) |
| Objetos | pool de 24 (22 reconocibles + 2 solo de relleno: lija y vaso de vidrio); se prefiere lo que no estaba en la ronda anterior |
| Cantidad y posiciones | según el nivel; disposición `fila`, `escalera`, `arco` o `dosFilas` (distinta a la ronda anterior) |
| Cuál(es) falta(n) | nunca el de la ronda anterior; en lo posible ninguno repetido en toda la partida ni de la partida anterior (el primero faltante jamás coincide con los de la partida anterior) |
| Travieso y cómo actúa | fantasma (flota), ratón (corre y salta), cuervo (pica en picada), viento (ráfaga); distinto al de la ronda anterior |
| Observación | `foco` (un foco recorre los objetos y muestra su nombre), `reloj` (aro que se vacía), `estrellas` (3 estrellas que se apagan); duración 3,4 s + 0,75 s por objeto + 0–1,2 s |
| Cambio del nivel 4 | `lugar` o `color`, alternando dentro del nivel |
| Montón | orden y posición de las piezas, e inclinación |

### Parámetros por URL (para probar)

`index.html?edad=5&escenario=museo|tienda|cocina|jardin&nivel=1..4&semilla=<texto o número>`

`nivel` es el nivel desde el que se empieza (continúa hasta el 4). Sin `semilla` se sortea una.

## Voces (Zoe y Zeus) y accesibilidad

- Las frases salen de `config.json` → `textos` y `traviesos`. Subtítulo siempre visible arriba (se oculta con «Mostrar feedback» apagado).
- Menú de accesibilidad estándar: **Animar objetos** (tweens reducidos), **Efectos de sonido**, **Mostrar nombres**
  (etiqueta al agarrar y durante el foco), **Mostrar progreso** (escalera de niveles), **Barra de tiempo** (reloj y estrellas
  de observación), alto contraste, demostración, espaciado y velocidad de voz.
- Pantalla horizontal; la escena se escala a cualquier tamaño (referencia 1280 × 720).

## Archivos

| Archivo | Rol |
|---|---|
| `index.html` | Inicio, intro 3D compartida, contenedor Phaser, subtítulo, menús, victoria compartida |
| `script.js` | Cáscara: arranque, intro, edad/nivel, voz, parámetros de URL, cierre e insignia |
| `logica.js` | Reglas puras: azar con semilla, generación de partidas y rondas, validación de intentos, `validarConfig` |
| `museo.js` | Motor Phaser: repisa, travieso, montón, arrastrar y soltar, ayudas, premios y escena final |
| `escenarios.js` | Arte por código: 4 fondos animados, peanas, bandejas y los 4 traviesos |
| `sfx.js` | Efectos sintetizados (sin archivos) |
| `img/*.svg` | 24 objetos (10 originales + 14 nuevos), 2 insignias, mariposas del diseño (`mariposa1-5.svg`, de QueSuena) |
| `config.json` | Etapas, textos, escenarios, traviesos, elementos, audios |

Prueba de lógica: `node scripts/probar-observa-faltante.js` (600 partidas: rondas válidas, resolubles, sin repetir
faltante entre rondas ni con la partida anterior, escenario distinto, todos los traviesos y cambios).

## Cambios respecto del requerimiento original

- El documento original (Reto 2 de 5-6 años, «Identificación del Objeto Faltante») pedía **4 opciones en tarjetas**
  y, en el título, «entre 4 distractores»: eran 4 opciones en total (1 correcta + **3** distractores), no 4 distractores.
  Ahora no hay tarjetas de opción: es un montón de 8 a 12 piezas (de ellas 1 a 2 correctas).
- Ya no hay «cortina de niebla» fija ni pedestal con «?» único: el apagón y el travieso son sorteados.
- La frase de error «Ese objeto no estaba en nuestra exposición original…» pasó a frases cortas según el motivo
  (objeto ajeno / objeto que iba en otro hueco), siempre con tono amable y sin reiniciar.
- Los retos de intruso y de cambio de posición de este documento original viven en sus propios juegos hermanos
  (`DeteccionDelObjetoIntruso`, `DeteccionDeCambioDePosicionNovedad`); aquí el cambio de lugar/color aparece solo como
  complicación del nivel 4.
