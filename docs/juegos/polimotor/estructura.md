# Estructura general de un juego del catálogo (todos los ambientes)

Este documento reúne en un solo lugar cómo se arma **cualquier** juego del kiosco. Nació con Polimotor y ahora vale igual en los cinco ambientes: Polimotor, Multisensorial, Multisaberes, Expresión Artística y Tecnología. Cuando se crea un juego, se rehace o se le suman niveles, se sigue esto; lo que no esté aquí es propio de ese juego.

**Aquí no van juegos uno por uno.** Lo propio de cada juego (sus mecánicas, objetos, textos y estado) va en su ficha:

```
docs/juegos/<ambiente en minúsculas>/<CarpetaDelJuego>.md
docs/juegos/multisensorial/fichas/NN-<juego>.md      ← fichas que antes eran secciones de este archivo
```

Documentos relacionados:

| Documento | Para qué |
|---|---|
| [`docs/juegos-escenas-animadas.md`](../../juegos-escenas-animadas.md) | Plantilla de archivos y flujo para escribir el código (modelo `Polimotor/DondeLoUso`). |
| [`parametros-generales.md`](parametros-generales.md) | Qué hay de verdad en los `config.json` de Polimotor y su registro SQL. |
| [`docs/juegos/guia-ampliar-juegos.md`](../guia-ampliar-juegos.md) | Atajo con el orden de trabajo para ampliar un juego existente; las reglas están aquí. |

---

## 1. Dónde vive un juego

```
public/catalogo_juegos/<Ambiente>/[<Temática>/]<Carpeta>/
  index.html          cascarón (§ 3)
  config.json         datos (§ 15)
  style.css           estilo propio
  script.js           flujo (§ 6)
  reglas.js           decisión, pura y probable en Node
  escena.js           dibujo y animación (Phaser 4)
  graficos.js         texturas horneadas en canvas (si dibuja por código)
  sonidos.js          efectos con Web Audio (si no usa archivos)
  personajes-3d.js    Zoe y Zeus en 3D dentro de la partida
  <icono>.svg         ícono del catálogo y de la portada (§ 17)
  docs/reglas.test.js prueba del sorteo y de la validación
```

- **Polimotor:** la carpeta cuelga directo de `Polimotor/`, sin temática.
- **Los demás ambientes:** la carpeta va dentro de la temática, por ejemplo `Multisensorial/MemoriaVisual/ElIntrusoEnLaMochila/`.
- La fila de `juegos` abre el paquete con `ruta` = `catalogo_juegos/<Ambiente>/…/<Carpeta>` (relativa a `public/`). Sin esa ruta, el catálogo no lee el `config.json`.
- Carpeta, slug y nombre visible pueden ser distintos. El slug es kebab-case y único. Si un juego se rehace con otro nombre, **se edita el paquete que ya existe**: se conservan la carpeta y el slug y cambia solo el nombre.

Fuera del paquete, y compartido por todos:

| Ruta | Papel |
|---|---|
| `Polimotor/comun/` | Módulos comunes que cargan también los otros ambientes: fondo y portada (`inicio-fondo`, `inicio-puertas`), `interfaz.css` (botones redondos), `volumen.js` (canales de fondo y efectos) y `omitir-demo.js`. Tocarlo afecta a todos los juegos. |
| `catalogo_juegos/shared/` | Edad (`edad-nivel.js`), perfil de inclusión, PIN de accesibilidad, audio y efectos. |
| `catalogo_juegos/intro3d/` | Intro 3D compartida, aulas por ambiente (`models/aulas/<ambiente>.glb`) y modelos de Zoe y Zeus. |
| `catalogo_juegos/final/` | Cortinas y «¿Quieres jugar nuevamente?». |
| `catalogo_juegos/texto_voz.js` | Voces contra `/juegos/tts`. |
| `<Ambiente>/…/comun/` | Inventarios del ambiente, por ejemplo `Multisensorial/SuaveOAspero/comun/inventario-texturas.js`. Antes de dibujar un objeto, se busca aquí. |

## 2. Lo que cambia según el ambiente

El cascarón y las reglas son los mismos en todos los ambientes. Solo cambian estos datos:

| | Polimotor | Multisensorial | Otros ambientes |
|---|---|---|---|
| Carpeta | `Polimotor/<Carpeta>` | `Multisensorial/<Temática>/<Carpeta>` | `<Ambiente>/<Temática>/<Carpeta>` |
| `audios.tema` | `"polimotor"` (sprite de `pednia-audio.js`) | `"multisensorial"`, fondo `sounds/fondo_multisensorial.wav` | el del ambiente |
| Aula de la intro 3D | `polimotor.glb` | `multisensorial.glb` | `<ambiente>.glb` |
| `ambiente_id` en `juegos` | 7 | 9 | el de la tabla `ambientes` |
| Inventario común | partes del cuerpo (`comun/partes-cuerpo.js`) | texturas (`SuaveOAspero/comun/inventario-texturas.js`) | se crea con el primer juego que lo necesite |

## 3. Cascarón de la página

Lo trae el `index.html` de cada juego:

```
body.esperando-inicio
├── fondo decorativo          fijo, sin puntero
├── #pantalla-inicio          ícono, título, «¡Empecemos!», volver
├── #intro3d-root             intro 3D: Omitir y CONTINUAR
├── #principal                zona de juego (lienzo Phaser + personajes 3D + globo de texto)
├── botones comunes           reiniciar y salir (arriba a la derecha); accesibilidad y volumen (abajo a la derecha)
├── .zona-ayuda               abajo a la izquierda: repetir la instrucción y, si el juego los usa, ayuda y nombres
└── #final                    escena de victoria compartida (cortinas)
```

Orden de capas: fondo en 0, `#principal` en 1, personajes en 20, botones redondos en 1500 y `#final` en 2000.

## 4. Bibliotecas, en orden

1. jQuery, SweetAlert, Bootstrap y Font Awesome.
2. `Polimotor/comun/`: `inicio-fondo.css/js`, `inicio-puertas.js` (`data-transicion="acercamiento"`), `volumen.js`, `omitir-demo.js`, `interfaz.css` e `inicio-puertas.css`.
3. `intro3d/css/intro.css`, `tutorial/tutorial.css` y `final/final.css`.
4. `texto_voz.js` y `shared/edad-nivel.js`.
5. `phaser.min.js` (Phaser 4, un solo build).
6. La intro 3D (`config.js`, `ambientes-tema.js`, `three-scene.js`, `final-scene.js`, `intro.js`) y el `personajes-3d.js` del juego.
7. `shared/aplicar-perfil-juego.js` y `pin-accesibilidad.js`.
8. Los scripts del juego: `sonidos.js`, `reglas.js`, `graficos.js`, `escena.js` y `final/final.js`, con `script.js` al final.

Cada archivo propio lleva `?v=AAAAMMDDx`, que **se sube cada vez que se toca**, porque la tableta guarda en caché.

## 5. Flujo de pantallas

```
portada «¡Empecemos!»   la cámara se acerca al aula 3D ya cargada (inicio-puertas, transición «acercamiento»)
  → intro 3D            diálogo de textos.conversacion; Omitir / CONTINUAR
  → edad                PedniaEdad elige niveles[] (perfil, ?edad= o 3 años por defecto)
  → por cada nivel:
      letrero «NIVEL n» + barrido de escenario
      Zoe y Zeus entran; demo automática con botón Omitir
      ítem 1: los personajes lo presentan señalando y salen
      ítems 2 a 4: la instrucción va solo en el globo de texto
      cierre del nivel (insignia o gema) y paso automático al siguiente
  → escena final        breve y animada, sin resumen; los personajes vuelven a celebrar
  → #final              cortinas y «¿Quieres jugar nuevamente?»
```

- No hay vidas, puntos negativos, temporizador ni «game over». Después de un error se reintenta el mismo ítem.
- La respuesta correcta vive en los datos (`id`, grupo, pareja), nunca en el nombre visible ni en el dibujo.
- **El cambio de nivel es automático:** al terminar un nivel, se celebra (insignia o gema y una voz corta) y el juego pasa solo al siguiente. No hay botón de «continuar» ni flecha que esperar.

## 6. Papeles de los archivos

| Papel | Archivo | Qué hace | Qué no hace |
|---|---|---|---|
| Datos | `config.json` | textos, voces, edad, audio, niveles, objetos y tiempos | no tiene lógica |
| Flujo | `script.js` | enlaza pantallas, voces, personajes, botones, progreso, ayuda y cierre | no dibuja y no decide si un gesto es correcto |
| Decisión | `reglas.js` | sortea los ítems y dice `acierto` o `error` por identificadores | no toca el DOM; se puede cargar en Node |
| Dibujo | `escena.js` (+ `graficos.js`) | Phaser anima, emite eventos (`elegido`, `colocar`…) y devuelve Promises | no valida |

- Cada mecánica se registra en una tabla de `script.js` (`RETOS` o `NIVELES`, del id a la función). Un nivel sin función no se juega.
- Toda animación que el flujo espera devuelve una Promise **con respaldo por tiempo**: con la pestaña oculta, los tweens de Phaser no corren.
- Mundo fijo (por ejemplo 1600×900 o 1280×720) con `Scale.FIT`. Antes de leer un toque, `scale.updateBounds()`; el contenedor lleva `touch-action: none`.
- Si hay un juego hermano reciente, se copia su motor como cascarón y se adapta; no se empieza de cero. Cuando el juego nuevo ya funciona, se borran los archivos viejos que quedaron sin uso (`logica.js`, `sfx.js`, `img/`…).

## 7. Niveles

- **Mínimo 4 niveles** que el niño juega en orden (en la interfaz se dicen «NIVEL»). Si el juego ya tenía un nivel, se conservan su mecánica, textos y voces, y se rehacen su escena y su animación; sus ítems pasan a sortearse como los demás (§ 8).
- **Cada nivel tiene una mecánica distinta**:
  - distinta de los otros niveles del mismo juego;
  - distinta de los juegos hermanos de la serie. Antes de proponer, se hace la lista de gestos que ya usan los hermanos.

  Ejemplos de gestos: tocar, arrastrar, trazar, girar, deslizar, jalar y soltar, mantener pulsado, rodear. Cambiar solo el tema o el dibujo no cuenta como mecánica nueva.
- **Cada nivel tiene su propio escenario**, con fondo vivo (§ 11).
- Los niveles se proponen pensando en la habilidad del juego (memoria visual, lateralidad, textura…): cada uno trabaja una cara distinta de esa habilidad.

## 8. Ítems y sorteo

- **4 ítems por nivel, todos variables.** Ningún ítem es fijo, ni siquiera el primero ni el del reto original: en cada partida cambian los objetos, la respuesta, las posiciones y, si la mecánica lo permite, la disposición. Así el niño no se aprende el juego de memoria. El reto que escribió el usuario se conserva como **forma** del ítem (cuántos objetos, qué se pide) y como `respaldo`, no como contenido fijo.
- El sorteo lo hace `reglas.js` al empezar cada ítem:
  - dentro de un nivel no se repiten objetos mientras queden libres;
  - un ítem no repite el conjunto ni la posición de la respuesta del ítem anterior;
  - la dificultad sube dentro del nivel (más opciones o más objetos, menos tiempo, distractores más parecidos);
  - cada ítem trae un `respaldo` fijo en `config.json` por si el sorteo no encuentra solución.
- Si el usuario pidió distractores parecidos (el mismo color con otra textura, por ejemplo), aparecen en todos los niveles y tienen su propia respuesta, como una luz amarilla o un «casi».
- **Prueba obligatoria:** `docs/reglas.test.js` sortea miles de partidas en Node y comprueba las reglas anteriores, con 0 fallos. También comprueba que **cada ítem de cada nivel varía** (en cientos de sorteos sale con muchos conjuntos distintos).

## 9. Personajes y voces

- **Zoe y Zeus siempre en 3D**, nunca en GIF ni en imagen.
- **Solo entran en el ítem 1 de cada nivel**: se asoman con el letrero y la demo, presentan el ítem señalando, se despiden y salen. En los ítems 2 a 4 no entran y la instrucción va solo en el globo. Vuelven a entrar en la escena final.
- **Caminan de verdad, nunca se deslizan.** Al entrar y salir suena el clip «Caminar» del GLB mientras la caja se desplaza, con el ritmo de los pasos ajustado a la velocidad. En el módulo de personajes:
  - al cambiar de clip se apagan **todos** los demás (si «Quieto» queda sumado a «Caminar», las piernas no se mueven y el personaje se desliza);
  - el mezclador de animación se actualiza aunque el personaje esté fuera de pantalla (si no, vuelve a entrar con dos clips mezclados);
  - la orden de caminar se da aunque el modelo todavía esté cargando.
- Con los personajes fuera, el globo se ubica donde no tape el equipo del nivel y se dibuja sin cola.
- Las voces salen de `config.json`, con plantillas para los nombres de los objetos (`{obj}`, `{Obj}` y el artículo correcto). Nunca se superponen: la siguiente espera a la anterior, con un tope de tiempo.
- El acierto nombra lo que se logró y el error explica con amabilidad. Las voces no dicen la respuesta antes del gesto.
- En `textos.conversacion`, `personaje: 1` es Zoe y `personaje: 0` es Zeus.

## 10. Demo, errores y ayuda

- **Demo automática** al empezar cada nivel, si `accesibilidad.mostrarIntro`:
  - bloquea la entrada del niño y tiene el botón Omitir común (`PedniaOmitirDemo`);
  - usa **objetos de práctica** que no salen en la partida;
  - primero se equivoca una vez y después hace el gesto completo, y **nunca revela la respuesta** de la partida.
- **Errores:** el objeto vuelve a su lugar con una animación amable y la voz explica; no se pierde nada.
- **Ayuda:** después de unos errores, o de un tiempo sin actividad (`juego.ayudaMs`, si `ayudaAutomatica`), se muestra una pista visual (silueta, brillo, mano que repite el gesto) que no señala la respuesta directamente.
- **Botones de la zona inferior izquierda:** repetir la instrucción (oreja) siempre; el juego puede sumar ayuda (bombilla) y escuchar los nombres. Se ven apagados cuando no aplican.
- **Progreso:** si `mostrarProgreso`, insignias o gemas por nivel y puntitos por ítem, sin tapar la escena.

## 11. Dibujos y escenario

**Dibujos:**
- Todo objeto se reconoce a primera vista a su tamaño real en el juego: se dibuja la forma típica, con volumen (degradado, contorno, brillo, sombra), no una mancha con un detalle suelto.
- Si hay inventario común del ambiente, se usa; solo se dibuja aparte lo que falte.
- Cada objeto nuevo se revisa en una captura del navegador.

**Escenario de cada nivel**, en tres capas:
1. **Fondo pintado con profundidad:** planos (cielo o techo, pared, piso en perspectiva, lejanos), luz y sombras de contacto, y al menos 4 o 5 piezas de utilería del tema del nivel. Nada tapa el equipo del juego, los objetos, el progreso, los botones ni el globo.
2. **Capa viva:** se mueve sola, lenta y tranquila (aspas, partículas, nubes, mariposas, luces).
3. **Reacción al niño:** al tocar o arrastrar, el fondo responde; con cada resultado toma el color de la respuesta durante 2 a 3 s (verde en el acierto, amarillo en el distractor parecido, naranja suave en otro error); en los cierres todo el fondo se acelera.

Programación: el fondo pintado se hace en Canvas 2D una vez por nivel; la capa viva es un `Graphics` entre el fondo y el equipo, que lee el estado existente (resultado, dedo, ocupado, fiesta) y se limpia al cambiar de nivel.

## 12. Animación y sonido

- Mucha animación con sentido: entradas, rebotes, brillos y transiciones de cerca de 1 s entre ítems y niveles.
- Efectos con Web Audio en `sonidos.js` (sin archivos nuevos) o el sprite del tema. Música de fondo y efectos van en canales separados (`comun/volumen.js`); la música baja mientras hablan los personajes.
- Respetar `prefers-reduced-motion` en las animaciones CSS.

## 13. Final del juego

- **Sin resumen:** ni tablas, ni murales de aciertos, ni diplomas con repaso.
- **Escena de finalización** breve y animada: el escenario celebra, cae confeti, Zoe y Zeus celebran y suena una voz corta de cierre (`niveles[0].cierre`). Antes de empezarla, se despeja lo que quede del último ítem.
- Después, las **cortinas** de `final/final.js` con «¿Quieres jugar nuevamente?».

## 14. Lo que no se cambia

- Los botones e íconos comunes de reiniciar, salir, accesibilidad y volumen, su lugar y su estilo (`comun/interfaz.css`).
- La portada «¡Empecemos!», la intro 3D, la elección de edad y los módulos comunes de volumen y de omitir demo.

## 15. Contrato de `config.json`

```json
{
  "nombre": "…",
  "mostrarFeedBack": true,
  "accesibilidad": {
    "altoContraste": false, "mostrarIntro": true, "ayudaAutomatica": true,
    "mostrarProgreso": true, "letterSpacing": 2, "volumenFondo": 20, "rate": 5
  },
  "audios": { "tema": "<ambiente>", "fondo": "…", "cierre": "…" },
  "niveles": [
    { "id": "3", "edad": "3-4 años", "titulo": "…", "cierre": { "voz": "zoe", "texto": "…" } }
  ],
  "textos": { "tituloJuego": "…", "conversacion": [ { "personaje": 1, "texto": "…" } ], "…": "…" },
  "juego": { "catalogo": { "…": { "nombre": "…", "art": "el" } }, "ayudaMs": 12000 },
  "retos": [ { "id": "…", "nombre": "…", "voces": { "…": "…" }, "desafios": [ { "…": "…", "respaldo": { } } ] } ]
}
```

- `niveles[].edad` es **la única edad que lee el catálogo** (`3-4 años`, `5-6 años`…). La edad no va en la base de datos. `niveles[].id` no es la edad.
- `niveles[]` es solo el contrato de edad. Los niveles jugables van en `retos[]` (o la lista de la mecánica).
- `mostrarFeedBack` va en la raíz y enciende la voz.
- El contenido de la mecánica (`juego`, `retos`, objetos, tiempos, respaldos) va en el JSON, no en `script.js`. No se meten números de la mecánica en `accesibilidad`: el perfil de inclusión escribe ahí.

## 16. Requisitos técnicos

- HTML, CSS y JavaScript vanilla con Phaser 4. Sin React, Vue ni frameworks nuevos; no se duplican sistemas que ya existan en `comun/` o `shared/`.
- Solo **PC y tableta horizontal**; no hay diseño para teléfono.
- Gestos según la edad:
  - **3-4 años:** objetivos grandes (unos 150 px en el mundo, nunca menos de 110 px en pantalla de tableta), imán generoso al soltar, sin precisión fina ni tiempo límite;
  - **5-6 años:** puede haber precisión y secuencia, pero sin castigo.
- Todo funciona con mouse y con el dedo. Si se puede arrastrar, también se puede tocar el objeto y luego su destino.

## 17. Base de datos e ícono

- **Siempre se hace el ícono** del juego: un SVG cuadrado con los colores y el tema del juego, en la carpeta del paquete. Es el mismo que se ve en la portada.
- **Juego que ya tiene fila en `juegos`:** `UPDATE` de `nombre` (si cambió), `descripcion` e `imagen` en la BD local (con `php artisan tinker`) y en la misma línea de `database/ambientes.sql`. La descripción empieza por la edad y nombra los niveles y sus mecánicas.
- **Juego nuevo:** además de editar `ambientes.sql`, se inserta la fila en la BD local, con `ambiente_id`, `eje_id`, `tematica_id`, `modulo_id`, `ruta` y `activo`. Editar solo el `.sql` no lo hace aparecer.
- No se escriben scripts SQL incrementales aparte, salvo que se pidan.
- **Verificación:** el catálogo del kiosco (`/juegos-catalogo?edad=N`, y en local `&nodo_ip=<IP del nodo>` para elegir el ambiente) debe traer el juego dentro de su temática y con `imagen_url`.

## 18. Documentación de cada juego

- Antes de programar, la ficha del juego (`docs/juegos/<ambiente>/…`) describe: mecánica de cada nivel y por qué es distinta de los hermanos, reglas del sorteo, objetos, voces, demo, escenario, cierre y comprobación.
- Al terminar, la ficha lleva una línea de **Estado** con la fecha, qué se probó, qué cambió respecto a lo escrito y qué falta probar.
- Este archivo no se edita por un juego concreto; solo cuando cambia una regla que vale para todos.

## 19. Comprobación antes de entregar

- `node docs/reglas.test.js` sin fallos.
- En el navegador, con la pestaña visible (si está oculta, la escena se pausa; en el panel del navegador se puede avanzar el juego a mano llamando a `__pedniaPhaserGame.loop.step`):
  - todos los niveles completos, con un acierto y los errores de cada tipo;
  - las demos y el botón Omitir;
  - que los personajes solo entren en el ítem 1 de cada nivel y que caminen (no se deslicen) al entrar y salir;
  - que el cambio de nivel sea automático;
  - la escena final y las cortinas.
- Capturas de cada nivel en reposo (escenario vivo, nada tapado) y durante un acierto y un error.
- La consola sin errores (los 404 de `/juegos/tts` en un servidor estático son normales).
- Ganchos de prueba recomendados: `?nivel=N` (o `?actividad=N`), `?desafio=N`, `?sindemo=1`, `?final=1` y un objeto global `window.__<juego>` con `estado()` y acciones para resolver ítems.
- `?v=` subidos, ícono enlazado, BD y `ambientes.sql` al día, y la línea de estado en la ficha.

## 20. Qué queda fuera

- Lo propio de cada juego: dibujos, textos, objetos, rondas y escenarios concretos. Va en su ficha.
- Teléfono y orientación vertical.
- El currículo (módulo, eje, temática) de cada ambiente: está en la base de datos y, para Polimotor, en `parametros-generales.md`.

## 21. Pedidos del usuario que ya son regla

Lo que el usuario ya pidió una vez y no tiene que repetir. Cada punto se cumple siempre, en cualquier ambiente:

1. **Un juego con una sola ronda está incompleto.** Se arregla a 4 niveles como mínimo, con 4 ítems cada uno (§ 7 y § 8).
2. **Si se pide «proponer niveles», también se programan.** Se proponen de acuerdo con la habilidad del juego (memoria visual, textura, lateralidad…), con mecánicas distintas entre sí y de los juegos hermanos, y se implementan y prueban en la misma tarea (§ 7).
3. **Cada ítem de cada nivel es variable** en cada partida, incluido el reto original, para que el niño no aprenda el juego (§ 8).
4. **Zoe y Zeus explican cada nivel y salen**: entran en el ítem 1, presentan, se despiden y se van caminando (§ 9).
5. **Caminan, no se deslizan** (§ 9).
6. **El cambio de nivel es automático**, sin botón de continuar (§ 5).
7. **Siempre se hace el ícono** del juego y se enlaza en la BD y en `ambientes.sql` (§ 17).
8. **Si cambia el nombre de un juego, se avisa** con el nombre nuevo y dónde aparece (temática y edad en el catálogo), porque el usuario lo busca por el nombre anterior (§ 1 y § 17).
9. **Los botones comunes no se tocan** (§ 14) y **la demo no revela la respuesta** (§ 10).
10. **Este archivo es general**: lo propio de cada juego va en su ficha, nunca aquí (§ 18).
