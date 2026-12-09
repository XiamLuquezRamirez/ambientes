# Identificación de la Textura Muelle (algodón) — El Laboratorio de Texturas (4 niveles, 5-6 años)

> Ficha movida desde `docs/juegos/polimotor/estructura.md` § 14 (2026-12-10). La estructura común de todos los juegos está en ese archivo; aquí solo va lo propio de este juego. Las referencias «§ N» del texto apuntan a la numeración vieja.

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

