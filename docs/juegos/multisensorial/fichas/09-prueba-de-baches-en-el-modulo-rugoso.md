# ¡Prueba de Baches en el Módulo Rugoso! (4 actividades)

> Ficha recuperada de `docs/juegos/polimotor/estructura.md` § 9 en el commit bebe4ca2 (2026-12-03); después se había borrado de ese archivo. La estructura común está en `docs/juegos/polimotor/estructura.md`.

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
