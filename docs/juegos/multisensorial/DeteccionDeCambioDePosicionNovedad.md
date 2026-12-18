# Multisensorial / Observa y recuerda / Detección de Cambio de Posición (rediseño)

Carpeta: `public/catalogo_juegos/Multisensorial/ObservaYRecuerda/DeteccionDeCambioDePosicionNovedad/`. Mismo ambiente y estilo que `DeteccionDelObjetoIntruso`.

## Pedido del usuario (2026-12-16)

Rehacer el juego (era un cuestionario con cambios fijos) para que sea un juego real y **distinto en cada partida**. Concepto elegido: **«Carrusel del museo»**. Solo tableta y computador en horizontal (no se prueba vertical).

## Qué se ve

Sala de museo vista en tres cuartos con una **plataforma giratoria elíptica** en el centro y 4 a 7 **puestos** (plintos) con obras. El carrusel **no se detiene**. Arte 100 % canvas 2D horneado (`graficos.js`) más los SVG de `img/`; sin imágenes de fondo.

Ciclo de una ronda (4 por partida):

1. **Memoria**: las obras giran sobre sus puestos; reloj circular (tiempo por ronda en `config.json`).
2. **Ocultamiento** sorteado: **apagón** (una linterna vaga), **telón circular** (cae con flecos, con bultos señuelo) o **niebla**. Las obras se esconden.
3. **Cambio**: bajo la cobertura se intercambian obras de puesto (parejas).
4. **Revisión**: se destapa; el niño **arrastra** una obra al puesto donde estaba (o la toca y toca el puesto). Acierto: encaja con brillo y la obra que estaba allí viaja al sitio que la otra dejó (ambas quedan bien). Error: la obra vuelve suave, sin castigo. Marcadores «?» abajo se llenan con la obra.
5. **Ayudas escalonadas** (`ReglasCarrusel.ayuda`): frenar el giro, destacar puestos, señalar una obra.

Final con Zoe celebrando, galería con fuegos, insignia `img/insignia_conservador.svg` y victoria compartida `../../../final`.
Flujo: portada → intro 3D → presentación (Zoe y Zeus) → demo con mano de `PedniaTutorial` (Omitir con `omitir-demo.js`) → «¡Comenzar a jugar!» → partida → final.

## Variación por partida

Obras (catálogo de 24), número de obras por ronda (4-5-6-7 puestos según ronda), qué obras se intercambian, ocultamiento por ronda (bolsa barajada), sentido de giro, lado de entrada, sala (clásica / ciencias / juguetes) y señuelos parecidos en la ronda 4 (`reglas.js`, semilla opcional).

## Archivos

| Archivo | Global | Qué hace |
|---|---|---|
| `index.html`, `style.css` | — | Portada, intro, escenario, personajes 3D (solo presentación y final), globo compacto, cartel, botón comenzar, victoria, aviso si el museo no abre. Scripts con `?v=20261217b`. |
| `config.json` | — | Datos, textos, rondas, catálogo, insignia. |
| `reglas.js` | `ReglasCarrusel` | Puro (también `module.exports`): partida, rondas, validar colocación, ayuda. |
| `graficos.js` | `GraficosCarrusel` | Salas, plataforma, plintos, telón, niebla, linterna, etc. |
| `escena.js` | `EscenaCarrusel` | Phaser 4 con `Scale.RESIZE`, mundo 1600×900, arrastre, vuelos, ocultamientos. |
| `sonidos.js` | `ObservaCarruselSonidos` | Web Audio sintetizado. |
| `personajes-3d.js` | `PjCarrusel` | Zoe y Zeus 3D de presentación y final. |
| `demo.js` | `DemoCarrusel` | Demo con la mano. |
| `script.js` | — | Flujo, voces, ayudas, rondas, final; enlaza el menú compartido y el aviso de error de escena. |

Retirados: `logica.js` y `sfx.js` anteriores y `img/insignia_superobservador.svg` (sin referencias). `docs/requerimientos.md` se conserva. El juego no tiene `img/fondo.png`: la victoria usa el compartido `../../../img/fondo.png`.

## Alineación con los demás juegos (2026-12-17)

- **Menú de accesibilidad estándar** (`shared/menu-accesibilidad.js` + `.css`): feedback, alto contraste, intro, botón repetir, animar objetos, efectos de sonido, nombres, progreso, espaciado de letras y velocidad de la voz, más «Ayuda automática» (propia, añadida al panel en `script.js`). Convive con el volumen de `Polimotor/comun/volumen.js`. `sin-efectos` se respeta en `sonidos.js`; `sin-progreso` oculta también el marcador de cambios del canvas (`Escena.estrellas`). Ya no hay `accesibilidad.barraTiempo` ni `mostrarFeedBack` en la raíz: ahora es `accesibilidad.mostrarFeedBack` (apagado = solo texto, sin voz).
- **Globo compacto** como `DeteccionDelObjetoIntruso` (avatar GIF, etiqueta, verde en aciertos con `es-acierto`); sin personajes 3D en partida.
- **Voces** según `docs/requerimientos.md` (Reto 3): «¡Fantástico!» (acierto completo) lo dice Zeus; «Ese objeto sigue en su lugar…» (error) lo dice Zoe.
- **Textos en `config.json`**: `textos.progreso` («RONDA {n} / {t}»), `faltaUna`, `faltanVarias`, `ayudaAutomaticaOpcion`, `errorEscena`. Claves muertas retiradas (`pausaCorreccionMs`, `velocidades`, `tituloIntro`, `saludoCorto`, `rondas[].titulo`, `salas[].paleta`).
- Sin jQuery (ningún script lo usa; se conserva SweetAlert2). Cartel con token (un cartel viejo no oculta uno nuevo). Si Phaser/WebGL no arranca se muestra un mensaje con botón «Volver». No se adoptó `runtime/pednia-phaser-host.js` (INTRUSO tampoco; cambio de más riesgo que beneficio).

## Parámetros por URL

`?semilla=7&sala=0|1|2&oculta=apagon|cortina|niebla&sentido=horario|antihorario&lado=izq|der&n=1..4&sindemo=1&final=1`

Consola: `__carrusel.estado()`, `__carrusel.ronda()`, `__carrusel.partida()`, `__carrusel.empezar()`, `EscenaCarrusel.probar.{info,escena,colocar}`.

## Trampas

- Con Chrome headless nuevo (`--headless=new`, swiftshader) el juego corre y se pueden hacer capturas; con versiones antiguas se detenía `requestAnimationFrame`.
- Nada importante depende de rAF; las Promises tienen respaldo por tiempo.
- La pareja de intercambio se marca completa al acertar una de las dos.
- Rutas relativas (el sitio vive en subcarpeta); Phaser se carga con Scale.RESIZE y cámara con zoom.

## Cómo probar

- `node scripts/probar-cambio-posicion.js`: reglas (200 partidas), variación de ocultamientos, sentidos, lados, salas y parecido; rutas de `index.html`, `?v=` coherente, ausencia de jQuery y que cada `sonar("...")`/`snd().x()` exista en `sonidos.js`.
- Navegador: servir `public` y abrir `.../DeteccionDeCambioDePosicionNovedad/index.html?semilla=3&sindemo=1`, luego `__carrusel.empezar()`.

## Pendientes

- No probado en táctil real ni con las voces reales del servidor (404 de `/juegos/tts` es normal).
- A 1024×768 y 1280×720 (Chrome headless) no hay barras de desplazamiento; la que se vio antes era de la ventana de prueba.
