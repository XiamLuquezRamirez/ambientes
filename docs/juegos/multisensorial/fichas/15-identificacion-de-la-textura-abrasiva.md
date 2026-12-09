# Identificación de la Textura Abrasiva (lija) — El Laboratorio de la Lija (4 niveles, 5-6 años)

> Ficha movida desde `docs/juegos/polimotor/estructura.md` § 15 (2026-12-10). La estructura común de todos los juegos está en ese archivo; aquí solo va lo propio de este juego. Las referencias «§ N» del texto apuntan a la numeración vieja.

> **Estado (2026-12-04):** implementado y probado en el navegador con gestos reales en los 4 niveles: en cada uno, un acierto (luz verde), un error con gemelo visual (amarilla) y otro error (naranja). También se probaron las 4 demos con objetos de práctica, la entrada de Zoe y Zeus solo en el ítem 1, la escena final con las cortinas y la consola sin errores (solo los 404 de `/juegos/tts`). `node docs/reglas.test.js` → 16 000 retos sorteados sin errores. Se borraron `logica.js`, `sfx.js` e `img/`. Se hizo el `UPDATE` de `descripcion` e `imagen` (`textura-abrasiva.svg`) en la BD local y en la misma línea de `database/ambientes.sql`.

Vive en `public/catalogo_juegos/Multisensorial/RelacionaIguales/IdentificacionDeLaTexturaAbrasivaLija/`; la fila de `juegos` es `identificacion-de-la-textura-abrasiva-lija`. Es el segundo de la serie «Identificación de la Textura…» de 5-6 años. Copia el motor del § 14 (Muelle): `index.html`, `script.js`, `style.css`, `personajes-3d.js`, `sonidos.js`, `graficos.js`, `reglas.js` y el `escena.js` nuevo. Sigue `docs/juegos/guia-ampliar-juegos.md`.

**Foco pedagógico.** Abstraer la propiedad táctil **abrasiva** (áspera, rugosa, con granitos que rascan) sin guiarse por el color. Los **gemelos visuales** son del color de la lija pero no raspan: papel kraft, papel bond, pan, ponqué…

### 15.1 Gestos

Gestos que este juego **no** repite, porque ya los usan los hermanos:
- los de los § 10 a § 13;
- los del § 14 (Muelle): arrastrar a la placa, jalar el resorte, rodear con un lazo y deslizar la cápsula.

| # | Nivel | Gesto que elige | Exploración | Qué muestra la textura |
|---|---|---|---|---|
| 1 | **El Escáner de Crestas** (original) | **Frotar** un objeto de la bandeja de un lado a otro: 4 vaivenes (`vueltasFrote`) llenan el anillo | Tocar: el objeto hace su gesto y suena | El monitor dibuja la onda del modelo arriba y la del objeto abajo |
| 2 | **La Pinza de Muestras** | **Mantener presionado** un objeto 1,1 s (`sostenerMs`): la pinza baja por el riel, lo atrapa y lo pone en la mesa junto a la lija | Toque corto (menos de 260 ms) | La lijadora pasa por los dos y salen granitos solo de lo áspero |
| 3 | **Las Muestras Colgantes** | **Cortar el hilo** con un trazo rápido (más de 42 px a más de 0,25 px/ms): el objeto cae en la rampa de lija | Tocar: el objeto se mece en su hilo | Lo áspero se frena en la rampa como el modelo; lo demás resbala y se sale |
| 4 | **El Lanzador de Granos** | **Jalar la honda** hacia atrás (70 px o más, `tironPx`), apuntar y soltar: la bola de granos vuela al objeto | Tocar: el objeto hace su gesto | Los granitos se pegan solo a lo áspero; la mira resalta el blanco mientras se apunta |

En los cuatro niveles está el mismo **monitor de crestas**. Arriba muestra la onda del modelo; abajo, la del objeto elegido, según su grupo:

| Grupo | Onda del objeto |
|---|---|
| áspero | crestas en diente de sierra |
| liso | línea plana |
| suave | onda suave |
| blando | burbujas |
| pulido | onda pulida |

Al acertar, las dos ondas se vuelven crestas verdes.

### 15.1 bis Escenarios y fondo vivo

Cada nivel tiene su escenario, con profundidad (techo o cielo, zócalo, planos lejanos) y utilería del tema. El equipo del juego queda en las mismas coordenadas.

| Nivel | Escenario | Qué se mueve y cómo reacciona |
|---|---|---|
| 1 | Laboratorio menta: extractor, tablero de manómetros, cartel «Escala de granos» (40/80/120/240), cables, planta, carrito con rollos de lija | Las aspas giran más rápido al frotar y se ponen verdes al acertar. Las agujas tiemblan, suben con el dedo y saltan con cada resultado. Hay foquitos en el tablero y el panel resplandece del color del resultado. |
| 2 | Taller azul: lijadora de banda en la pared, reloj, tablero de herramientas, caja roja, aserrín, franja de seguridad | La banda corre y se acelera cuando trabaja la pinza; al acertar suelta chispas de granos. El reloj camina. La baliza del riel gira mientras se sostiene un objeto y toma el color del resultado. |
| 3 | Desierto de noche: nebulosa, luna, dunas en tres planos, torre del observatorio, cactus, farolitos en la barra | Las estrellas titilan y la luna respira. Hay una estrella fugaz de vez en cuando y otra con cada acierto. El viento de arena sopla más fuerte al cortar. Los farolitos toman el color del resultado y un reflector sigue al dedo. |
| 4 | Carpa de feria: rayas, cenefa con focos, telones, letrero «¡PUNTERÍA!», mostrador de premios, piso de madera y alfombra roja | Los focos corren y con un resultado se encienden todos de su color. Un foco ilumina el blanco mientras se apunta. Suben globos de vez en cuando y varios con cada acierto. |

La capa viva es `gAmb` (profundidad 1), dibujada por `P.ambiente` y `AMB[mecánica]` en `escena.js`. Lee `M.lamp` (color y tiempo del resultado), `puntero` y `M.fiesta`.

### 15.2 Reglas

- **4 niveles × 4 ítems = 16 retos**, con 5 opciones en todos.
- Cada reto tiene una sola respuesta `aspero`. Hay hasta 2 gemelos visuales del modelo, y el resto de los distractores es de grupos distintos (`liso`, `suave`, `blando`, `pulido`).
- **El ítem 1 del nivel 1 es el original y queda fijo:**
  - modelo: **hoja de lija**;
  - pareja: **corteza de árbol**;
  - distractores: **papel bond** (gemelo visual: plano pero liso), **almohadilla de seda** (opuesto), **plástico de burbujas** (irregular y blando) y **manzana** (pulida).

  Solo se barajan las posiciones. Usa los textos del usuario:
  - Zeus, al presentar: «La lija tiene una superficie llena de diminutos granos que rascan. Encuentra el objeto que tiene una textura rugosa parecida a lija.»
  - Al acertar, el escáner traza crestas rugosas con «¡Crack-zizz!» (`crackZizz`) y Zeus dice «¡Muy bien! Lija y Corteza tienen texturas semejantes.».
  - Con cualquier otra elección, Zoe dice «¡Inténtalo otra vez!» (`errorFijo`).
- **Demás retos:**
  - Se sortean el modelo y la pareja del grupo `aspero`.
  - El sorteo no repite objetos dentro de un nivel mientras queden libres.
  - Un reto no repite el conjunto de opciones del anterior, y la correcta no cae en la misma posición que en el anterior.
  - Cada reto tiene un `respaldo` fijo.
- **Respuestas:**
  - **Acierto:** luz verde, crestas verdes, «¡Crack-zizz!», insignia (frasco de granos) y Zeus dice «¡Muy bien! {Modelo} y {pareja} tienen texturas semejantes.».
  - **Gemelo visual:** luz amarilla; Zoe dice «Se parece por fuera, pero no raspa. ¡Inténtalo otra vez!».
  - **Otro error:** luz naranja; Zoe nombra la textura y repite la frase, por ejemplo «Esa esponja es blanda: se hunde. ¡Inténtalo otra vez!».
  - El objeto vuelve a su sitio y sigue disponible. No hay vidas, puntos ni tiempo.
- **Personajes:** Zoe y Zeus en 3D entran solo en el ítem 1 de cada nivel. En los ítems 2 a 4 hablan desde el globo, que se coloca en un hueco de cada nivel (`GLOBO_FUERA` en `script.js`) y nunca tapa el marcador.

### 15.3 Objetos (inventario común + dibujos propios)

| Grupo | Objetos (gemelos visuales entre corchetes) |
|---|---|
| `aspero` | lija [papel kraft, papel bond, pan], corteza [papel kraft, ponqué], piedra pómez [canto blanco, esponja], estropajo [esponja, toalla], ladrillo [ponqué, papel kraft], coco [peluche, huevo], felpudo [toalla, papel kraft], rallador [espejo, taza], piña [banano, pollito] |
| `liso` | papel bond, papel kraft, plato, espejo |
| `suave` | almohadilla de seda, seda, peluche, algodón, toalla, pollito, pompón |
| `blando` | plástico de burbujas, esponja, malvavisco, pan, ponqué, pelota de espuma |
| `pulido` | manzana, canica, huevo, taza, banano, canto blanco, patito |

- **Dibujos propios** (`graficos.js`): papel bond, sobre de papel kraft, almohadilla de seda, plástico de burbujas, **Granito** (la mascota: un cuadrito de lija con gafas, clave `mota`) y la insignia (frasco de granos). Lo demás sale de `SuaveOAspero/comun/inventario-texturas.js`.
- **Demo:** usa objetos de práctica que no salen en la partida. El modelo es el **cemento**, la pareja es la **lima** y los distractores son el **plumero** y la **cuchara**. La mano toca uno, prueba un distractor (luz naranja) y al final la lima. Zeus dice «¡La lima también raspa, como el cemento!».

### 15.4 Cierre

Al terminar el nivel 4 hay una escena breve, de unos 5 s, sin resumen:
- un velo cálido cubre el escenario;
- el monitor gigante muestra crestas verdes;
- Granito salta y aparecen 4 insignias;
- caen confeti y granitos;
- Zoe y Zeus entran y celebran, y Zeus dice «¡Excelente! Encontraste todas las texturas ásperas, como la lija.».

Después vienen las cortinas compartidas (`iniciarSecuenciaVictoria`) con «¿Quieres jugar nuevamente?».

### 15.5 Comprobación

- `node public/catalogo_juegos/Multisensorial/RelacionaIguales/IdentificacionDeLaTexturaAbrasivaLija/docs/reglas.test.js`
- Ganchos de prueba:
  - `window.__pareja`: `entrar(n, sinDemo)` con n de 0 a 3, `demo(n)`, `resolver()`, `errar(gemelo)`, `final()` y `estado()`.
  - `EscenaPareja.probar`.
  - `entrar(n, true)` apaga la demo hasta recargar la página.
- Correcciones hechas durante la prueba:
  - El lanzador solo disparaba con un tirón hacia arriba. Ahora dispara al jalar hacia abajo y soltar.
  - El globo de los ítems 2 a 4 tapaba el marcador. Ahora tiene un lugar propio en cada nivel.
  - El tope de la demo subió a 24 s, porque la de la pinza llegaba justo a 18 s.

