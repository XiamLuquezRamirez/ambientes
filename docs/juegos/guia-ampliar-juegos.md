# Guía para ampliar un juego existente a 4 niveles

Pautas generales para cuando se pide **armar o editar un juego existente** a partir de un documento de estructura (por ejemplo `docs/juegos/polimotor/estructura.md`) y **sumarle niveles**. Salen de cómo se hizo «Identificación de la Textura Muelle (algodón)» (§ 14 de `estructura.md`). Sirven para cualquier ambiente.

## 1. Punto de partida

- **El documento de estructura es la base.** Primero se escribe o amplía la sección del juego en ese documento (mecánicas, reglas, textos, objetos, cierre, comprobación). Después se programa siguiendo lo escrito.
- **Se edita el paquete que ya existe** en `public/catalogo_juegos/<Ambiente>/<Temática>/<Juego>/`. No se crea un juego aparte.
- **Si hay un juego hermano reciente**, se copia su motor como cascarón (`index.html`, `script.js`, `style.css`, `personajes-3d.js`, sonidos, gráficos, escena y reglas) y se adapta. No se empieza de cero.
- **Los archivos viejos** que el nuevo motor deja sin uso (`logica.js`, `sfx.js`, `img/`, …) se borran solo cuando el juego nuevo ya funciona.

## 2. Niveles

- **El nivel actual se conserva en su contenido y se rehace en su escena.** Se mantienen el modelo, las opciones, los textos y las voces que dio el usuario, y las reacciones que pidió (por ejemplo luz verde o amarilla). Cambian el dibujo y la animación.
- **Se suman 3 niveles nuevos**, para un total de **4 niveles** que el niño juega en orden.
- **Cada nivel tiene una mecánica distinta**:
  - distinta de los otros niveles del juego;
  - distinta de los juegos hermanos de la misma serie.

  Ejemplos de mecánicas: arrastrar, jalar y soltar, rodear con un trazo, deslizar. No basta con cambiar el tema o el escenario.
- **Cada nivel tiene su propio escenario** con fondo vivo (ver § 6). Entre un nivel y otro hay un barrido y un letrero «NIVEL n».
- **En la interfaz se dice «NIVEL»**, no «ACTIVIDAD».

## 3. Ítems de cada nivel

- **Cada nivel, incluido el original, tiene 4 ítems (retos).**
- **Los ítems se sortean al azar al empezar**, con un motor de reglas puro que se pueda probar en Node (`reglas.js` y `docs/reglas.test.js`).
  - El primer ítem del nivel original puede quedar fijo si es el reto que el usuario escribió. Aun así, sus opciones se barajan.
  - Dentro de un nivel no se repiten objetos mientras queden objetos libres.
  - Un ítem no repite el conjunto de opciones del ítem anterior.
  - La respuesta correcta no cae en la misma posición que en el ítem anterior.
  - Cada ítem tiene un `respaldo` fijo por si el sorteo falla.
- **Se mantiene el número de opciones del reto original** (por ejemplo, 5) en todos los ítems.
- **Los distractores visuales que pidió el usuario** (objetos del mismo color pero de otra textura, por ejemplo) se repiten en todos los niveles y tienen su propia respuesta, como la luz amarilla.

## 4. Personajes y voces

- **Zoe y Zeus siempre en 3D**, nunca en GIF ni en imagen.
- **Solo entran a la escena en el primer ítem de cada nivel**: se asoman, presentan el reto señalando y salen. En los ítems 2 a 4 la instrucción va solo en el globo de texto, sin que entren.
- Si el nivel tiene demo, quien la hace se queda y presenta el primer ítem, para no entrar y salir dos veces seguidas.
- **La demo usa objetos de práctica** que no salen en la partida, prueba primero opciones incorrectas y **nunca revela la respuesta**.
- El globo de texto, cuando los personajes están fuera, se coloca donde no tape el equipo de cada nivel.

## 5. Dibujos

- **Todo objeto tiene que reconocerse a primera vista** a la escala en que aparece en el juego. Una mancha de color con un detalle suelto no sirve: hay que dibujar la forma típica del objeto (por ejemplo, la plastilina como una barra segmentada con una bolita, no como un bulto rosado).
- **Los halos, partículas o efectos de un grupo** tienen que leerse como la textura del grupo (fibras, escarcha, granitos, contorno blando). Si parecen puntos sueltos sin sentido, se cambian.
- Se reutiliza el inventario común del ambiente cuando lo tiene (en Multisensorial, `SuaveOAspero/comun/inventario-texturas.js`). Solo se dibujan aparte los objetos que falten.
- Antes de cerrar, se revisa cada objeto nuevo en una captura del navegador.

## 6. Escenarios y fondo vivo

Un escenario que solo tiene pared, piso y el equipo del juego se ve **plano y vacío**. Cada nivel necesita las tres capas siguientes.

### 6.1 Fondo pintado con profundidad

- **Planos:** techo o cielo arriba, pared con zócalo o molduras, piso con perspectiva y, si el lugar lo permite, planos lejanos (dunas, montañas, ciudad, carpa).
- **Luz:** haces de luz, viñeta suave, sombras de contacto bajo cada mueble y objeto.
- **Utilería del tema del nivel** (no adornos genéricos): por ejemplo carteles, máquinas, relojes, manómetros, plantas, carritos, cajas de herramientas, telones, letreros, farolitos.
  - Al menos 4 o 5 piezas por escenario, que cuenten dónde estamos (laboratorio, taller, desierto, feria…).
  - Algunas piezas se relacionan con el contenido del juego. En la lija, por ejemplo, hay un cartel de la escala de granos, rollos de lija y aserrín.
- **Sin tapar nada:** la utilería no tapa el equipo del juego, los objetos que se eligen, el marcador de progreso, los botones comunes ni el lugar del globo de texto.

### 6.2 Capa viva que se mueve sola

El escenario tiene movimiento aunque el niño no haga nada, lento y tranquilo. Por ejemplo:
- aspas que giran o una banda que corre;
- agujas que tiemblan;
- estrellas que titilan o partículas que flotan;
- focos que corren o globos que suben.

### 6.3 Reacción a lo que hace el niño

- **Al tocar o arrastrar**, el fondo se acelera o se dirige al dedo: sube la aguja, gira más rápido el extractor, un reflector sigue el dedo, una baliza se enciende.
- **Con cada resultado**, el escenario toma el color de la respuesta durante 2 a 3 s:
  - **acierto:** verde, más fiesta (chispas, estrella fugaz, globos);
  - **distractor visual:** amarillo;
  - **otro error:** naranja suave.
- **En los cierres** (fin de nivel, escena final) todo el fondo se acelera.

### 6.4 Cómo se programa

- El fondo pintado va en Canvas 2D, una vez por nivel.
- La capa viva es un `Graphics` propio entre el fondo y el equipo, que se redibuja en cada cuadro.
- La capa viva lee el estado que ya existe: el resultado (`M.lamp`: color y tiempo), el dedo (`puntero`), si la máquina trabaja (`ocupado`) y la fiesta (`M.fiesta`). No se le agregan eventos nuevos.
- Se limpia al cambiar de nivel.
- Ejemplo completo: `fondoFrotar`, `fondoPinza`, `fondoCortar`, `fondoLanzador`, y `P.ambiente` con `AMB[mecánica]` en `IdentificacionDeLaTexturaAbrasivaLija/escena.js` (§ 15 de `polimotor/estructura.md`).

## 7. Final del juego

- **Al terminar no hay resumen**: nada de tablas, murales ni repasos de las parejas o aciertos, y tampoco diploma ni medalla con recapitulación.
- **Solo hay una escena de finalización** breve y animada: el escenario celebra, cae confeti, los personajes celebran y suena una voz corta de cierre.
- **Después vienen las cortinas** de la cortinilla final compartida (`final/final.js`, `iniciarSecuenciaVictoria`), con «¿Quieres jugar nuevamente?».

## 8. Lo que no se cambia

- Los botones e íconos comunes de reiniciar, salir, accesibilidad y volumen, y sus estilos (`Polimotor/comun/interfaz.css`).
- La portada «¡Empecemos!», la intro 3D, la elección de edad (`niveles[]` sigue siendo solo el contrato de edad) y los módulos comunes de volumen y de omitir demo.

## 9. Base de datos

- Si la fila del juego en `juegos` ya existe, se hace un `UPDATE` de `descripcion` e `imagen` en la BD local y en la misma línea de `database/ambientes.sql`. La descripción menciona los 4 niveles y sus mecánicas, y la imagen es el ícono SVG nuevo del paquete.
- Si no existe, se inserta la fila. Editar solo `ambientes.sql` no basta.

## 10. Comprobación antes de entregar

- Pasa la prueba de reglas en Node: miles de sorteos sin opciones repetidas, con distractores de grupos distintos y con respaldos válidos.
- En el navegador, con la pestaña visible (si está oculta, la escena se pausa):
  - los 4 niveles completos;
  - en cada nivel, un acierto y los errores de cada tipo;
  - las demos de los 4 niveles;
  - que los personajes solo entren en el primer ítem;
  - el final (escena de finalización y cortinas).
- Capturas de cada nivel:
  - en reposo: el escenario no se ve plano ni vacío y la utilería no tapa nada;
  - durante un acierto y un error: el fondo cambia de color y se mueve.
- La consola no muestra errores (los 404 de `/juegos/tts` en un servidor estático son normales).
- Se suben los `?v=` de los archivos tocados.
- Se deja una línea de estado en la sección del documento de estructura.
