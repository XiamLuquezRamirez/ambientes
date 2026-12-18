# La Desaparición de la Campana — «El fotógrafo mágico» (Multisensorial · Qué cambió · 3-4 años)

Carpeta: `public/catalogo_juegos/Multisensorial/QueCambio/LaDesaparicionDeLaCampana/`. Requisitos del cliente: `docs/requerimientos.md` de esa carpeta (Reto 2). Prueba de reglas: `node scripts/probar-fotografo.js`.

## Concepto

Un estudio fotográfico (Phaser 4, mundo 1600×900, `Scale.RESIZE`). Cada ronda:

1. **Memoria**: los objetos flotan sobre podios (con vaivén desde la ronda 3). Una **cámara con visor grande** sigue el dedo o el ratón; al soltar se dispara la **foto 1 («Antes»)**, que sale como polaroid y se guarda en el álbum de abajo. En la ronda 1 (`fotoAuto`) la cámara se guía sola y dispara sola tras `fotoAutoMs`. En las demás solo vale disparar dentro de `ronda.areaFoto`; si no dispara, lo hace sola al terminar `observacionMs`.
2. **Destello**: `flash` (blanco con rayos), `estrellas` (lluvia de estrellas) o `humo` (nubes de colores), durante `destelloMs`.
3. **Desaparición**: los objetos de `ronda.desaparecidos` hacen «puf» y dejan un hueco con «?» y brillo.
4. **Revisión**: el niño apunta el visor al hueco y dispara la **foto 2**. `ReglasFotografo.validarDisparo` → acierto (la polaroid se revela, el objeto vuelve con celebración y la foto va al álbum), casi («¡Casi!», el visor se acerca, sin penalizar) o fallo (foto borrosa que se desvanece, sin castigo). Con 2 huecos el álbum tiene 2 marcos «FOTO 2».
5. **Cierre**: fuegos, cartel «¡RONDA n LISTA!»; 4 rondas (3, 3, 4 y 5 objetos; 1, 1, 1 y 2 desapariciones). Final: **Álbum Mágico** con las fotos 1 de las rondas colgadas de una cuerda, insignia (`img/insignia_fotografo.svg`, nombre en `config.insignia`), Zoe y Zeus 3D y la cortinilla compartida `../../../final`.

Ayudas escalonadas (`ReglasFotografo.ayuda`, por fallos o inactividad): 1 brillo en el hueco · 2 visor más grande (`factorRadio`) · 3 visor imantado y flecha. «Ayuda automática» del menú las apaga.

## Archivos

| Archivo | Qué hace |
|---|---|
| `reglas.js` | `window.ReglasFotografo`: sortea la partida y valida disparos (puro, sin dibujo). |
| `config.json` | Catálogo, rondas, estudios (paletas), destellos, textos, voces. |
| `escena.js` | `EscenaFotografo`: estudio, objetos, visor, destellos, huecos, polaroids, álbum, galería, insignia. Las animaciones que espera el flujo devuelven Promise con respaldo por tiempo. |
| `graficos.js` | `GraficosFotografo`: arte en canvas 2D horneado (estudio ×3, podio, softbox, trípode, visor, polaroid, hueco, estrella, humo, rayos, flecha, pinza). |
| `sonidos.js` | `QueCambioFotoSonidos`: efectos Web Audio con buses para `comun/volumen.js`; respeta `sin-efectos`. |
| `script.js` | Flujo, voces (cola sin pisarse), globo de diálogo, cartel con token, menús, errores de escena, final. |
| `demo.js` | `DemoFotografo`: tutorial sobre la escena real con la mano de `PedniaTutorial` y «Omitir». |
| `personajes-3d.js` | Zoe/Zeus 3D (`nina.glb`/`nino.glb`) solo en presentación y final. |
| `index.html`, `style.css` | Portada, escenario, globo, cartel, botón «¡Comenzar a jugar!», menú de accesibilidad y volumen. |

Se borraron `logica.js` y `sfx.js` del diseño anterior.

## Qué varía por partida

Estudio (3 paletas y decorados), conjunto de objetos y su sitio, cuál desaparece (nunca el mismo dos veces en la partida; la campana solo sale a veces), tipo de destello (rota sin repetir seguido), lado de la luz (softbox y trípode se cambian de sitio), patrón de vaivén (flota/mece/orbita) y fase. 200 semillas dan 190 conjuntos distintos en la ronda 1 (ver la prueba).

## Parámetros por URL

`?semilla=7&sala=0|1|2&flash=flash|estrellas|humo&lado=izq|der&n=1..4&objetos=a,b,c&sindemo=1&final=1`

Consola: `__fotografo.estado()`, `.partida()`, `.ronda()`, `.empezar()`, `.final()`; `EscenaFotografo.probar.{info,escena,disparar(x,y)}`.

## Alineación con los demás juegos

- Menú estándar `shared/menu-accesibilidad.js` + «Ayuda automática»; `sin-efectos` (sonidos), `sin-progreso` (la escena expone el getter `estrellas` con el álbum), espaciado de letras (`--mc-letter-spacing`), velocidad de voz, alto contraste y `mostrarFeedBack` (apagado = solo texto).
- Globo compacto con avatar GIF, etiqueta y verde `es-acierto`; sin personajes 3D en partida.
- Voces desde `config.voces` (Reto 2: Zeus memoriza, Zoe pregunta y acierta, Zeus corrige). La bienvenida de Zoe usa `voces.demo`.
- Todo texto sale de `config.json`; sin jQuery; rutas relativas; si no hay Phaser/WebGL se muestra `#error-escena` con «Volver».

## Trampas

- En Chrome headless la intro 3D (`rAF`) no avanza sin capturas de pantalla; el juego en sí no depende de `rAF` para el flujo.
- No mezclar GSAP con Phaser.Tweens: aquí solo hay Phaser.Tweens.
- `mezcla()` de `graficos.js` acepta `#hex` y `rgb(...)`; antes un color `rgb` daba negro.
- El botón «Omitir» (compartido) cae abajo al centro y tapa el álbum durante la demo.
- Probado solo en horizontal (1280×720 y 1024×768); no se diseñó para vertical.
